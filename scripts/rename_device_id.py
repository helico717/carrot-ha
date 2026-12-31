"""Rename a vehicle's device ID in Home Assistant, with every record ID derived from it.

HA Core must be stopped. All work happens on copies, which are checked and only then swapped in.
  check    build and verify the renamed copies in --work, change nothing
  apply    back up to --work/before, then check, then swap
  restore  put --work/before back (records saved after the swap are lost; to keep them, apply with the names exchanged)
The receiver and Comma are renamed by the receiver option `previous_id`, not by this tool.
"""
import argparse
import hashlib
import json
import multiprocessing
import os
import re
import shutil
import socket
import sqlite3
import sys
import time
import types
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

DOMAIN = 'carrot_ha'
sys.dont_write_bytecode = True  # Leave the installed integration as it is.
ID = re.compile(r'cloud-[0-9a-f]{64}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
COSTS = ('manual_charge_cost', 'refueling_wash_cost', 'trip', 'charge', 'expense')


def integration(config):
    """Use the installed archive code without importing Home Assistant."""
    for name in ('custom_components', 'custom_components.' + DOMAIN):
        module = types.ModuleType(name)
        module.__path__ = [str(config / name.replace('.', '/'))]
        sys.modules[name] = module
    from custom_components.carrot_ha import archive_codec
    from custom_components.carrot_ha.charge_costs import identity
    from custom_components.carrot_ha.storage import Archive
    return archive_codec, Archive, identity


def tables(db):
    return [name for name, in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]


def event_id(device, kind, identity):
    return 'cloud-' + hashlib.sha256(json.dumps([device, kind, identity], separators=(',', ':')).encode()).hexdigest()


SHARED = {}


def share(config, old, new, ids=None):
    """Prepare one worker process."""
    SHARED.update(codec=integration(Path(config))[0], old=old, new=new, ids=ids,
                  # Only a whole value, never part of a memo or a file name; also inside JSON kept as text.
                  name=re.compile(r'(?<=")' + re.escape(old) + r'(?=\\*")'))


def workers(config, old, new, ids=None):
    """The server is slow, and all of its processors are free while Home Assistant is stopped."""
    return multiprocessing.Pool(min(4, os.cpu_count() or 1), share, (str(config), old, new, ids))


def new_event_id(row):
    key, device, kind, body = row
    if device != SHARED['old']:
        return 'vehicle', kind
    event = SHARED['codec'].loads(body)
    data = event['data']
    candidates = ([event['observed_at'], (data.get('cloud_raw_state') or {}).get('updated_at')] if kind == 'state'
                  else [data.get('id'), (data.get('cloud_raw_trip') or {}).get('id')])
    source = next((value for value in candidates if value and event_id(device, kind, value) == key), None)
    if source is None:
        return ('unknown', kind) if key.startswith('cloud-') else None
    return key, event_id(SHARED['new'], kind, source)


def renamed_row(item):
    """The row with new names, or None when nothing changes. Raises when an old name would remain."""
    rowid, row = item
    codec, ids, old, name = (SHARED[key] for key in ('codec', 'ids', 'old', 'name'))
    result = []
    for value in row:
        if isinstance(value, str):
            compressed = codec.MARKER in value
            text = codec.unpack(value) if compressed else value
            changed = SHARED['new'] if text == old else name.sub(SHARED['new'], ID.sub(lambda match: ids.get(match[0], match[0]), text))
            if name.search(changed):
                raise ValueError('old name left')
            if changed != text:
                value = codec.pack(changed) if compressed else changed
                if compressed and codec.unpack(value) != changed:
                    raise ValueError('compression')
        result.append(value)
    return rowid, tuple(result), tuple(result) != row


def derived_ids(archive, journal, old, new, code, pool):
    """Every stored ID that was calculated from the old name, with its new value."""
    _, Archive, payment_id = code
    ids = {}
    db = sqlite3.connect(archive)
    events = db.execute('SELECT id,device,kind,body FROM events')
    while part := events.fetchmany(2000):
        for found in pool.map(new_event_id, part, 50):
            if found and found[0] == 'vehicle':
                raise SystemExit('The archive holds another vehicle; nothing was changed.')
            if found and found[0] == 'unknown':
                raise SystemExit(f'A {found[1]} record ID cannot be recalculated; nothing was changed.')
            if found:
                ids[found[0]] = found[1]
    for key, body in db.execute('SELECT id,body FROM charge_summaries'):
        source = json.loads(body).get('id')
        if key not in ids and source and event_id(old, 'charge', source) == key:
            ids[key] = event_id(new, 'charge', source)
    members = {}
    for event, payment in db.execute('SELECT event_id,payment_id FROM charge_payment_parts'):
        members.setdefault(payment, []).append(event)
    members.update({group['event_id']: group['data']['source_event_ids'] for group in Archive.__new__(Archive)._charge_groups(db, old)})
    for payment, events in members.items():
        if payment_id(old, events) == payment:
            ids[payment] = payment_id(new, [ids.get(event, event) for event in events])
    if any(payment not in ids for payment, in db.execute('SELECT id FROM charge_payments')):
        raise SystemExit('A payment ID cannot be recalculated; nothing was changed.')
    db.close()
    db = sqlite3.connect(journal)
    vehicle, = db.execute('SELECT id FROM vehicles').fetchone()
    rows = db.execute('SELECT id,kind,source_kind,source_id FROM records').fetchall()
    db.close()

    def record_id(kind, source):
        return str(uuid5(NAMESPACE_URL, json.dumps([vehicle, kind, source], sort_keys=True, ensure_ascii=False,
                                                   allow_nan=False, separators=(',', ':'))))
    for key, kind, source_kind, source in rows:
        if source in ids:
            for name in {kind, source_kind} - {None}:
                if record_id(name, source) == key:
                    ids[key] = record_id(name, ids[source])
    children = {record_id(kind, row[0]): (kind, row[0]) for row in rows for kind in COSTS}
    for key, *_ in rows:  # A cost that hangs on a renamed record.
        kind, parent = children.get(key, (None, None))
        if parent in ids and key not in ids:
            ids[key] = record_id(kind, ids[parent])
    if len(set(ids.values())) != len(ids):
        raise SystemExit('Two records would get one ID; nothing was changed.')
    return ids


def fingerprint(row):
    return hashlib.sha256(repr(row).encode()).digest()


def rename_database(path, pool):
    db = sqlite3.connect(path)
    db.execute('PRAGMA foreign_keys=OFF')
    triggers = db.execute("SELECT name,sql FROM sqlite_master WHERE type='trigger'").fetchall()
    expected = {}
    with db:
        db.execute('BEGIN IMMEDIATE')
        for trigger, _ in triggers:
            db.execute(f'DROP TRIGGER "{trigger}"')
        for table in tables(db):
            columns = [row[1] for row in db.execute(f'PRAGMA table_info("{table}")')]
            update = f'UPDATE "{table}" SET ' + ','.join(f'"{column}"=?' for column in columns) + ' WHERE rowid=?'
            expected[table] = {}
            last = None
            while True:  # Read a part, then write it: never write below an open reader.
                part = db.execute(f'SELECT rowid,* FROM "{table}" WHERE ? IS NULL OR rowid>? ORDER BY rowid LIMIT 2000', (last, last)).fetchall()
                if not part:
                    break
                last = part[-1][0]
                for rowid, row, changed in pool.map(renamed_row, [(item[0], item[1:]) for item in part], 50):
                    expected[table][rowid] = fingerprint(row)
                    if changed:
                        db.execute(update, (*row, rowid))
        for _, sql in triggers:
            db.execute(sql)
        if db.execute('PRAGMA foreign_key_check').fetchone():
            raise SystemExit('Record links do not match; nothing was changed.')
    if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
        raise SystemExit('The renamed database is damaged; nothing was changed.')
    for table, rows in expected.items():
        if {row[0]: fingerprint(row[1:]) for row in db.execute(f'SELECT rowid,* FROM "{table}"')} != rows:
            raise SystemExit(f'{table} was not stored as calculated; nothing was changed.')
    db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    db.close()
    return {table: len(rows) for table, rows in expected.items()}


def rename_settings(name, data, entry, old, new):
    """Change only the fields that hold this vehicle's name."""
    def prefixed(value):
        return new + value[len(old):] if value == old or isinstance(value, str) and value.startswith(old + '_') else value
    if name == 'core.entity_registry':
        for key in ('entities', 'deleted_entities'):
            for item in data['data'][key]:
                if item['platform'] == DOMAIN and item.get('config_entry_id') in (entry, None):
                    item['unique_id'] = prefixed(item['unique_id'])
                    if item.get('previous_unique_id'):
                        item['previous_unique_id'] = prefixed(item['previous_unique_id'])
    elif name == 'core.device_registry':
        for key in ('devices', 'deleted_devices'):
            for item in data['data'][key]:
                item['identifiers'] = [[part[0], prefixed(part[1])] if part[0] == DOMAIN else part for part in item['identifiers']]
    elif name == 'core.config_entries':
        for item in data['data']['entries']:
            if item['entry_id'] == entry:
                item['data']['device_id'], item['unique_id'] = new, new
    elif name.startswith('lovelace'):
        def walk(node):
            if isinstance(node, dict):
                if str(node.get('type', '')).startswith('custom:carrot-') and node.get('device_id') == old:
                    node['device_id'] = new
                node = list(node.values())
            for child in node if isinstance(node, list) else ():
                walk(child)
        walk(data)
    elif name == 'direct-receiver-setup.json':
        for item in data:
            if item['entry_id'] == entry:
                item['device_id'] = prefixed(item['device_id'])
    elif name == 'driving-logs-settings.json' and old in data.get('devices', {}):
        data['devices'] = {prefixed(key): value for key, value in data['devices'].items()}
    elif name in ('nas-catalog.json', 'device.json') and data.get('device_id') == old:
        data['device_id'] = new
    return data


def core_is_stopped(host):
    try:
        with socket.create_connection((host, 8123), timeout=3):
            return False
    except OSError:
        return True


def copy(source, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    if source.suffix == '.sqlite3':
        # Online backup also carries rows that are still in the WAL file.
        origin, copied = sqlite3.connect(source, timeout=5), sqlite3.connect(target)
        try:
            origin.backup(copied)
            if copied.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                raise SystemExit('The backup copy is damaged; nothing was changed.')
        finally:
            origin.close()
            copied.close()
    else:
        shutil.copyfile(source, target)
    info = source.stat()
    os.chmod(target, info.st_mode & 0o777)
    if hasattr(os, 'chown'):
        os.chown(target, info.st_uid, info.st_gid)


def put(source, target):
    """Swap one file in; a WAL file of the previous database must never meet the new one."""
    staged = target.with_name(target.name + '.renamed')
    shutil.copyfile(source, staged)
    with staged.open('rb+') as handle:
        os.fsync(handle.fileno())
    info = target.stat()
    os.chmod(staged, info.st_mode & 0o777)
    if hasattr(os, 'chown'):
        os.chown(staged, info.st_uid, info.st_gid)
    if target.suffix == '.sqlite3':
        for suffix in ('-wal', '-shm'):
            Path(str(target) + suffix).unlink(missing_ok=True)
    os.replace(staged, target)


def nas_directory(config, device):
    path = config / DOMAIN / 'driving-logs-settings.json'
    settings = json.loads(path.read_text(encoding='utf-8')).get('devices', {}).get(device, {}) if path.is_file() else {}
    return Path(settings['nas_path']) / hashlib.sha256(device.encode()).hexdigest() if settings.get('nas_path') else None


def files(config, entry):
    archive = config / DOMAIN / f'{entry}.sqlite3'
    journal = config / DOMAIN / 'vehicle_journal' / f'{entry}.sqlite3'
    found = [path for path in (
        *(config / '.storage' / name for name in ('core.entity_registry', 'core.device_registry', 'core.config_entries')),
        *sorted((config / '.storage').glob('lovelace.*')),
        config / DOMAIN / 'direct-receiver-setup.json', config / DOMAIN / 'driving-logs-settings.json',
        config / DOMAIN / 'driving-logs' / entry / 'nas-catalog.json') if path.is_file()]
    return archive, journal, found


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def move_nas(nas, target, name):
    """Rename the archive folder on the NAS, then the name written inside it."""
    if nas == target or not nas or not nas.is_dir():
        return False
    nas.rename(target)
    identity = target / 'device.json'
    staged = identity.with_suffix('.tmp')
    write_json(staged, {**json.loads(identity.read_text(encoding='utf-8')), 'device_id': name})
    staged.replace(identity)
    return True


def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('action', choices=('check', 'apply', 'restore'))
    parser.add_argument('--config', type=Path, default=Path('/config'))
    parser.add_argument('--entry', required=True)
    parser.add_argument('--old', required=True)
    parser.add_argument('--new', required=True)
    parser.add_argument('--work', type=Path, required=True, help='new, empty folder for the backup and the renamed copies')
    parser.add_argument('--core-host', default='homeassistant')
    args = parser.parse_args(arguments)
    started = time.time()

    def say(*words):
        print(f'{time.time() - started:6.1f}s', *words, flush=True)
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,63}', args.new) or args.new == args.old:
        raise SystemExit('Use a new name of letters, digits and hyphens.')
    if args.action != 'check' and not core_is_stopped(args.core_host):
        raise SystemExit('Home Assistant is still running. Stop it first; nothing was changed.')
    archive, journal, settings = files(args.config, args.entry)
    before, after, manifest = args.work / 'before', args.work / 'after', args.work / 'files.json'

    def put_back(done):
        for relative in done:
            put(before / relative, args.config / relative)
    if args.action == 'restore':
        listed = json.loads(manifest.read_text(encoding='utf-8'))
        for relative, digest in listed['before'].items():
            if hashlib.sha256((before / relative).read_bytes()).hexdigest() != digest:
                raise SystemExit('The backup does not match its checksum; nothing was changed.')
        if listed['nas']:
            move_nas(Path(listed['nas'][1]), Path(listed['nas'][0]), args.old)
        put_back(listed['before'])
        say('restored', len(listed['before']), 'files')
        return
    if args.work.exists() and any(args.work.iterdir()):
        raise SystemExit('The work folder is not empty.')
    size = sum(path.stat().st_size for path in (archive, journal))
    args.work.mkdir(parents=True, exist_ok=True)
    args.work.chmod(0o700)  # The backup contains credentials.
    if shutil.disk_usage(args.work).free < 5 * size:
        raise SystemExit('Not enough free space; nothing was changed.')
    code = integration(args.config)
    everything = [path.relative_to(args.config) for path in (archive, journal, *settings)]
    for relative in everything:
        copy(args.config / relative, before / relative)
        copy(before / relative, after / relative)
    say('copied', len(everything), 'files')
    with workers(args.config, args.old, args.new) as pool:
        ids = derived_ids(after / everything[0], after / everything[1], args.old, args.new, code, pool)
    say('recalculated', len(ids), 'record IDs')
    with workers(args.config, args.old, args.new, ids) as pool:
        for relative in everything[:2]:
            say('checked', relative.name, sum(rename_database(after / relative, pool).values()), 'rows')
    changed = list(everything[:2])
    for relative in everything[2:]:
        original = json.loads((before / relative).read_text(encoding='utf-8'))
        renamed = rename_settings(relative.name, json.loads(json.dumps(original)), args.entry, args.old, args.new)
        if re.search('"' + re.escape(args.old) + '["_]', json.dumps(renamed)):
            raise SystemExit(f'The old name is still in {relative.name}; nothing was changed.')
        if renamed != original:
            write_json(after / relative, renamed)
            changed.append(relative)
    say('settings to change:', ', '.join(relative.name for relative in changed[2:]))
    nas = nas_directory(args.config, args.old)
    target = nas.with_name(hashlib.sha256(args.new.encode()).hexdigest()) if nas else None
    if nas and target.exists():
        raise SystemExit('The NAS already has a folder for the new name; nothing was changed.')
    if nas and not nas.parent.is_dir():
        raise SystemExit('The NAS is not reachable; nothing was changed.')
    write_json(manifest, {'before': {relative.as_posix(): hashlib.sha256((before / relative).read_bytes()).hexdigest() for relative in changed},
                          'nas': [str(nas), str(target)] if nas and nas.is_dir() else None})
    if args.action == 'check':
        say('check passed; nothing was changed')
        return
    if not core_is_stopped(args.core_host):
        raise SystemExit('Home Assistant started meanwhile; nothing was changed.')
    done = []
    try:
        for relative in changed:
            done.append(relative)
            put(after / relative, args.config / relative)
        move_nas(nas, target, args.new)
    except BaseException:
        if target and target.is_dir():
            move_nas(target, nas, args.old)
        put_back(done)
        say('failed; the previous files are back')
        raise
    say('renamed', len(changed), 'files; backup in', before)


if __name__ == '__main__':
    main()
