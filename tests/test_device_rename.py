"""One vehicle under two names: the receiver option and the Home Assistant rename tool."""
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import sqlite3
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

from aiohttp.test_utils import TestClient, TestServer

sys.path.insert(0, str(Path('addons/carrot_receiver').resolve()))


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, Path(path))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


receiver = load('receiver_rename', 'addons/carrot_receiver/receiver.py')
sys.path.insert(0, str(Path('scripts').resolve()))  # Worker processes import the tool by name.
import rename_device_id as tool  # noqa: E402


class ReceiverRenameTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.store = receiver.Store(Path(self.directory.name) / 'receiver.sqlite3')
        for device in ('old', 'other'):
            self.store.receive('telemetry', device, self.telemetry(device))
            self.store.receive('trips', device, self.trip(device))
        self.other = self.store.history('trips', 'other', 0, 10)
        self.item = {'device_id': 'new', 'previous_id': 'old', 'upload_token': 'u' * 32, 'view_token': 'v' * 32, 'provision_token': 'p' * 32}
        self.config = {'public_url': 'https://ha.example/carrot-receiver', 'devices': [self.item]}
        self.client = TestClient(TestServer(receiver.create_app(self.config, self.store)))
        await self.client.start_server()

    async def asyncTearDown(self):
        await self.client.close()
        self.directory.cleanup()

    def telemetry(self, device, at='2026-10-14T10:00:00Z'):
        return {'deviceId': device, 'updatedAt': at, 'gps': {}, 'onroad': 0, 'vehicle': {}}

    def trip(self, device):
        return {'deviceId': device, 'id': 'trip', 'startedAt': '2026-10-14T10:00:00Z', 'endedAt': '2026-10-14T10:10:00Z', 'route': []}

    async def ask(self, path, body=None, token=None):
        token = token or ('u' if body is not None else 'v') * 32
        response = await self.client.request('GET' if body is None else 'POST', path, json=body, headers={'Authorization': 'Bearer ' + token})
        return response.status, await response.json()

    async def test_each_caller_gets_the_name_it_used(self):
        for name in ('old', 'new'):
            state = (await self.ask('/api/latest-state?device_id=' + name))[1]['state']
            self.assertEqual((state['device_id'], state['raw_json']['deviceId']), (name, name))
            event, = (await self.ask('/api/telemetry-history?device_id=' + name))[1]['events']
            self.assertEqual((event['sequence'], event['device_id'], json.loads(event['raw_json'])['deviceId']), (1, name, name))
            trip, = (await self.ask('/api/trip-changes?device_id=' + name))[1]['trips']
            self.assertEqual((trip['sync_sequence'], trip['device_id']), (1, name))
            self.assertEqual((await self.ask('/api/source?device_id=' + name))[1]['device_id'], name)
            self.assertEqual((await self.ask('/api/provision', {'device_id': name}, 'p' * 32))[1]['config']['device'], name)
        self.assertEqual((await self.ask('/api/latest-state?device_id=other'))[0], 403)
        self.assertEqual(self.store.history('trips', 'other', 0, 10), self.other)

    async def test_queued_records_under_the_old_name_are_not_duplicated(self):
        for name in ('old', 'new'):
            self.assertEqual((await self.ask('/api/telemetry', self.telemetry(name)))[0], 200)
            self.assertEqual((await self.ask('/api/trips', self.trip(name)))[0], 200)
        self.assertEqual((await self.ask('/api/telemetry', self.telemetry('old', '2026-10-14T10:01:00Z')))[0], 200)
        self.assertEqual(len(self.store.history('telemetry', 'new', 0, 10)['events']), 2)
        self.assertEqual([item['sync_sequence'] for item in self.store.history('trips', 'new', 0, 10)['trips']], [1])

    async def test_comma_learns_the_name_ha_published(self):
        path, config = '/api/terminal/bootstrap?device_id=', {'ha_url': 'https://ha.example', 'terminal_token': 't' * 32}
        for name in ('old', 'new'):
            self.assertEqual((await self.ask(path + name, config))[0], 200)
            found = (await self.ask(path + 'old', token='u' * 32))[1]
            self.assertEqual((found['config']['device'], found['receiver_device']), (name, 'new'))

    async def test_old_name_disappears_and_the_option_can_be_removed(self):
        self.assertEqual((await self.ask('/api/telemetry', self.telemetry('old', '2026-10-14T10:01:00Z')))[0], 200)
        while self.store.rename_bodies(1):
            pass
        self.assertFalse(self.store.rename_bodies())
        with self.store.connect() as db:
            for table in ('telemetry', 'latest', 'trips'):
                for row in db.execute(f'SELECT device,raw FROM {table}'):
                    self.assertEqual(receiver.unpacked(row['raw'])['deviceId'], row['device'])
            self.assertEqual(db.execute("SELECT COUNT(*) FROM meta WHERE value LIKE '%old%' OR key LIKE '%old%'").fetchone()[0], 0)
        self.assertEqual(self.store.history('trips', 'other', 0, 10), self.other)
        await self.client.close()
        item = {key: value for key, value in self.item.items() if key != 'previous_id'}
        self.client = TestClient(TestServer(receiver.create_app({**self.config, 'devices': [item]}, self.store)))
        await self.client.start_server()
        self.assertEqual((await self.ask('/api/telemetry', self.telemetry('new')))[0], 200)
        self.assertEqual((await self.ask('/api/trips', self.trip('new')))[0], 200)
        self.assertEqual((await self.ask('/api/telemetry', self.telemetry('old')))[0], 403)
        self.assertEqual((await self.ask('/api/latest-state?device_id=old'))[0], 403)
        self.assertEqual([item['sequence'] for item in self.store.history('telemetry', 'new', 0, 10)['events']], [1, 3])
        self.assertEqual([item['sync_sequence'] for item in self.store.history('trips', 'new', 0, 10)['trips']], [1])

    async def test_restart_reversal_and_conflicts(self):
        self.assertEqual(self.store.rename_device('old', 'new'), 0)
        before = self.store.history('telemetry', 'new', 0, 10)
        with self.assertRaises(RuntimeError):
            self.store.rename_device('other', 'new')
        self.assertEqual(self.store.history('telemetry', 'new', 0, 10), before)
        self.assertEqual(self.store.history('trips', 'other', 0, 10), self.other)
        self.assertGreater(self.store.rename_device('new', 'old'), 0)
        self.assertEqual(self.store.latest('old')['state']['device_id'], 'old')
        for previous in ('new', 'x' * 129, 5):
            with self.assertRaises(ValueError):
                receiver.create_app({'devices': [{**self.item, 'previous_id': previous}]}, self.store)


class ToolTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        self.config = self.root / 'config'
        installed = self.config / 'custom_components/carrot_ha'
        shutil.copytree('custom_components/carrot_ha', installed, ignore=lambda folder, names: [
            name for name in names if not name.endswith('.py')], copy_function=shutil.copyfile)
        with patch.dict(sys.modules):
            _, Archive, _ = tool.integration(self.config)
            from custom_components.carrot_ha.cloud_feed import envelope
            archive = Archive(self.config / 'carrot_ha/entry.sqlite3')
            for number in range(3):
                at = f'2026-10-14T10:0{number}:00+00:00'
                archive.put_cloud(envelope('old', 'state', at, at, {'soc_percent': 50 + number}))
        journal = self.config / 'carrot_ha/vehicle_journal/entry.sqlite3'
        journal.parent.mkdir()
        db = sqlite3.connect(journal)
        with db:
            db.execute('CREATE TABLE vehicles(id TEXT,device_id TEXT)')
            db.execute('CREATE TABLE records(id TEXT,kind TEXT,source_kind TEXT,source_id TEXT,note TEXT)')
            db.execute("INSERT INTO vehicles VALUES ('car','old')")
            db.execute("INSERT INTO records VALUES ('memo','memo',NULL,NULL,'the old tyre, old.png')")
        db.close()
        self.nas = self.root / 'nas'
        folder = self.nas / hashlib.sha256(b'old').hexdigest()
        folder.mkdir(parents=True)
        (folder / 'device.json').write_text(json.dumps({'device_id': 'old', 'version': 1}))
        entity = {'platform': 'carrot_ha', 'config_entry_id': 'entry', 'unique_id': 'old_soc', 'entity_id': 'sensor.car_soc'}
        self.stored = {
            '.storage/core.entity_registry': {'data': {'entities': [entity], 'deleted_entities': []}},
            '.storage/core.device_registry': {'data': {'devices': [{'identifiers': [['carrot_ha', 'old'], ['zha', 'old-1']]}], 'deleted_devices': []}},
            '.storage/core.config_entries': {'data': {'entries': [{'entry_id': 'entry', 'unique_id': 'old', 'data': {'device_id': 'old'}},
                                                                  {'entry_id': 'second', 'unique_id': 'x', 'data': {'device_id': 'x'}}]}},
            '.storage/lovelace.car': {'cards': [{'type': 'custom:carrot-dashboard-card', 'device_id': 'old', 'image': '/local/old.png'}]},
            'carrot_ha/driving-logs-settings.json': {'devices': {'old': {'nas_path': str(self.nas)}}}}
        for name, value in self.stored.items():
            path = self.config / name
            path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps(value))

    def tearDown(self):
        self.directory.cleanup()

    def run_tool(self, action, work, old='old', new='new', stopped=True):
        with patch.dict(sys.modules), patch.object(tool, 'core_is_stopped', return_value=stopped), patch('builtins.print'):
            tool.main([action, '--config', str(self.config), '--entry', 'entry', '--old', old, '--new', new, '--work', str(self.root / work)])

    def read(self, name):
        return json.loads((self.config / name).read_text(encoding='utf-8'))

    def rows(self, name, query):
        db = sqlite3.connect(self.config / 'carrot_ha' / name)
        try:
            return db.execute(query).fetchall()
        finally:
            db.close()

    def test_running_core_or_check_changes_nothing(self):
        with self.assertRaises(SystemExit):
            self.run_tool('apply', 'work', stopped=False)
        self.run_tool('check', 'work', stopped=False)
        self.assertEqual({name: self.read(name) for name in self.stored}, self.stored)
        self.assertEqual({row[0] for row in self.rows('entry.sqlite3', 'SELECT device FROM events')}, {'old'})

    def test_apply_changes_only_the_name_and_restore_returns_it(self):
        events = self.rows('entry.sqlite3', 'SELECT id FROM events ORDER BY observed')
        self.run_tool('apply', 'work')
        self.assertEqual(self.read('.storage/core.entity_registry')['data']['entities'][0]['unique_id'], 'new_soc')
        self.assertEqual(self.read('.storage/core.device_registry')['data']['devices'][0]['identifiers'], [['carrot_ha', 'new'], ['zha', 'old-1']])
        self.assertEqual(self.read('.storage/core.config_entries')['data']['entries'][1], self.stored['.storage/core.config_entries']['data']['entries'][1])
        self.assertEqual(self.read('.storage/lovelace.car')['cards'][0], {'type': 'custom:carrot-dashboard-card', 'device_id': 'new', 'image': '/local/old.png'})
        self.assertEqual(self.rows('entry.sqlite3', 'SELECT id FROM events ORDER BY observed'),
                         [(tool.event_id('new', 'state', f'2026-10-14T10:0{number}:00+00:00'),) for number in range(3)])
        self.assertEqual(self.rows('vehicle_journal/entry.sqlite3', 'SELECT note FROM records'), [('the old tyre, old.png',)])
        self.assertTrue((self.nas / hashlib.sha256(b'new').hexdigest()).is_dir())
        self.run_tool('restore', 'work')
        self.assertEqual({name: self.read(name) for name in self.stored}, self.stored)
        self.assertEqual(self.rows('entry.sqlite3', 'SELECT id FROM events ORDER BY observed'), events)
        self.assertEqual(json.loads((self.nas / hashlib.sha256(b'old').hexdigest() / 'device.json').read_text())['device_id'], 'old')

    def test_failure_while_swapping_puts_everything_back(self):
        original = tool.put

        def fail_late(source, target):
            if 'after' in source.parts and target.name == 'lovelace.car':
                raise OSError('disk')
            original(source, target)
        with patch.object(tool, 'put', fail_late), self.assertRaises(OSError):
            self.run_tool('apply', 'work')
        self.assertEqual({name: self.read(name) for name in self.stored}, self.stored)
        self.assertEqual({row[0] for row in self.rows('entry.sqlite3', 'SELECT device FROM events')}, {'old'})

    def test_another_integration_with_the_same_name_stops_the_rename(self):
        path = '.storage/core.entity_registry'
        value = json.loads(json.dumps(self.stored[path]))
        value['data']['entities'].append({'platform': 'zha', 'config_entry_id': 'z', 'unique_id': 'old_1'})
        (self.config / path).write_text(json.dumps(value))
        with self.assertRaises(SystemExit):
            self.run_tool('apply', 'work')
        self.assertEqual(self.read(path), value)


if __name__ == '__main__':
    unittest.main()
