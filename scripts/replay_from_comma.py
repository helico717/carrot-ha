#!/usr/bin/env python3
"""Copy recordings from the comma over the home network, convert them on this PC and put them into HA.

The comma is only read. HA keeps every replaced segment in <replay folder>-replaced/<time>.
Needs Python with PyAV here (py -3.13) and WSL with the openpilot checkout and its Python packages.
Every step can be repeated: finished segments are skipped.

  py -3.13 scripts/replay_from_comma.py list    --comma 192.168.0.x
  py -3.13 scripts/replay_from_comma.py copy    --comma 192.168.0.x
  py -3.13 scripts/replay_from_comma.py convert
  py -3.13 scripts/replay_from_comma.py send --ha hassio@192.168.0.x --entry ENTRY_ID    (compare only; add --write to store)
With --web, list and copy use the downloads of Carrot Web instead of SSH; no key is needed on the comma.
With --new they leave out what HA already has; this also needs --ha and --entry.
Afterwards reload the Carrot HA integration or restart HA: it lists its folder only when starting.
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import tarfile
import threading
import time
from urllib.request import urlopen

REPO = Path(__file__).resolve().parents[1]
SEGMENT = re.compile(r'^[A-Za-z0-9_.-]{1,96}--[0-9]{1,6}$')
RAW = {'rlog.zst', 'rlog.bz2', 'rlog', 'qcamera.ts', 'qcamera.mp4'}
FILES = ('hud.json.gz', 'pt.json.gz', 'info.json.gz', 'qcamera.mp4', 'summary.json')
DAYS = 14
FREE = 15 << 30

# Runs on the comma. Same rules as driving_logs.completed; reads names and sizes only.
LIST = r'''
import json,os,sys,time
root=sys.argv[1];out=[]
for name in os.listdir(root):
    d=os.path.join(root,name)
    if os.path.islink(d) or not os.path.isdir(d): continue
    files=os.listdir(d)
    if any(f.endswith('.lock') for f in files): continue
    log=next((f for f in ('rlog.zst','rlog.bz2','rlog') if f in files),None)
    video=next((f for f in ('qcamera.ts','qcamera.mp4') if f in files),None)
    if not log or not video: continue
    a,b=os.stat(d+'/'+log),os.stat(d+'/'+video)
    if a.st_size and b.st_size and time.time()-max(a.st_mtime,b.st_mtime)>10 and b.st_mtime>time.time()-float(sys.argv[2])*86400:
        out.append([name,b.st_mtime,{log:a.st_size,video:b.st_size}])
print(json.dumps(sorted(out,key=lambda x:-x[1])))
'''

# Runs in WSL: the unchanged converter of openpilot, without the limits that protect the comma while driving.
CONVERT = r'''
import json,os,sys
from concurrent.futures import ProcessPoolExecutor,as_completed
from pathlib import Path
from openpilot.selfdrive.carrot.ha import replay_extract as R
class Free:
    def check(self,start=False): pass
    def rest(self): pass
    def watch(self,events): return iter(events)
def one(job):
    source,target=map(Path,job)
    try:
        target.mkdir(parents=True,exist_ok=True)
        R.convert(next(p for p in (source/n for n in ('rlog.zst','rlog.bz2','rlog')) if p.is_file()),target,Free())
        return source.name,None
    except Exception as error:
        return source.name,(type(error).__name__+': '+str(error))[:200]
jobs=json.load(sys.stdin)
with ProcessPoolExecutor(int(sys.argv[1])) as pool:
    for future in as_completed([pool.submit(one,job) for job in jobs]):
        print(json.dumps(future.result()),flush=True)
'''

# Run on the HA server.
STATE = r'''
import hashlib,json,os,shutil,sys
root=sys.argv[1];segments=root+'/segments';out={}
for name in os.listdir(segments):
    try: out[name]=[hashlib.sha256(open(f'{segments}/{name}/hud.json.gz','rb').read()).hexdigest(),{k:json.load(open(f'{segments}/{name}/summary.json'))[k] for k in ('started_ms','duration_s')}]
    except OSError: pass
try: enabled=json.load(open(sys.argv[2]))['enabled']
except (OSError,ValueError,KeyError): enabled=False
print(json.dumps({'segments':out,'enabled':enabled,'free':shutil.disk_usage(root).free}))
'''
STORE = r'''
import hashlib,json,os,re,shutil,sys,tarfile
root,stamp=sys.argv[1:3];work=f'{root}-incoming';kept=f'{root}-replaced/{stamp}'
shutil.rmtree(work,ignore_errors=True);os.makedirs(work)
tar=tarfile.open(fileobj=sys.stdin.buffer,mode='r|');manifest=None
for item in tar:
    data=tar.extractfile(item).read()
    if manifest is None:
        manifest=json.loads(data);continue
    name,file=item.name.split('/')
    if hashlib.sha256(data).hexdigest()!=manifest[name][file]: raise SystemExit('damaged on the way: '+item.name)
    os.makedirs(f'{work}/{name}',exist_ok=True)
    with open(f'{work}/{name}/{file}','wb') as stream: stream.write(data)
for name,files in manifest.items():
    if sorted(os.listdir(f'{work}/{name}'))!=sorted(files): raise SystemExit('incomplete: '+name)
new=replaced=0
for name in manifest:
    target=f'{root}/segments/{name}'
    if os.path.isdir(target):
        os.makedirs(kept,exist_ok=True);os.rename(target,f'{kept}/{name}');replaced+=1
    else: new+=1
    os.rename(f'{work}/{name}',target)
os.rmdir(work)
print(json.dumps({'new':new,'replaced':replaced}))
'''


def remote(prefix, code, *arguments, python='python3'):
    text = base64.b64encode(code.encode()).decode()
    return [*prefix, f'{python} -c "exec(__import__(\'base64\').b64decode(\'{text}\'))" ' + ' '.join(map(shlex.quote, map(str, arguments)))]


def answer(command, **options):
    result = subprocess.run(command, capture_output=True, **options)
    if result.returncode:
        raise SystemExit('Failed: ' + result.stderr.decode(errors='replace').strip()[-400:])
    return json.loads(result.stdout)


def store_module():
    spec = importlib.util.spec_from_file_location('replay_store', REPO / 'custom_components/carrot_ha/replay/store.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def minutes(count):
    return f'{count}분'


def web(options, path):
    return urlopen(f'http://{options.comma}:7000/api/v1/logs/{path}', timeout=60)


def web_list(options, known):
    """The same rows as LIST, from the read-only recording pages of Carrot Web."""
    def pages(path):
        offset = 0
        while True:
            page = json.load(web(options, f'{path}?offset={offset}&limit=100'))
            yield from page['items']
            offset += len(page['items'])
            if not page['items'] or offset >= page['total']:
                return

    def files(item):
        found = {file['name']: file['size'] for file in json.load(web(options, f'segments/{item["segment"]}/sources'))['files']}
        log = next((name for name in ('rlog.zst', 'rlog.bz2', 'rlog') if found.get(name)), None)
        video = next((name for name in ('qcamera.ts', 'qcamera.mp4') if found.get(name)), None)
        return [item['segment'], item['end'], {log: found[log], video: found[video]}] if log and video else None
    oldest = time.time() - options.days * 86400
    routes = [route['route'] for route in pages('routes') if route['end'] > oldest]
    with ThreadPoolExecutor(4) as pool:
        items = [item for part in pool.map(lambda route: list(pages(f'routes/{route}/segments')), routes) for item in part
                 if oldest < item['end'] < time.time() - 10 and item['segment'] not in known]
        return sorted(filter(None, pool.map(files, items)), key=lambda item: -item[1])


def listing(options):
    known = answer(remote(options.ha_command, STATE, options.ha_root, options.ha_policy, python=options.ha_python))['segments'] if options.new else {}
    items = web_list(options, known) if options.web else answer(remote(options.comma_command, LIST, options.realdata, options.days))
    items = [item for item in items if item[0] not in known]
    return [item for item in items if SEGMENT.fullmatch(item[0]) and set(item[2]) <= RAW]


def have(raw, item):
    return all((raw / item[0] / name).is_file() and (raw / item[0] / name).stat().st_size == size for name, size in item[2].items())


def show_list(options):
    items = listing(options)
    days = {}
    for name, recorded, sizes in items:
        day = days.setdefault(time.strftime('%Y-%m-%d', time.localtime(recorded)), [0, 0, 0])
        day[0] += 1
        day[1] += sum(sizes.values())
        day[2] += have(options.work / 'raw', (name, recorded, sizes))
    for day, (count, size, copied) in sorted(days.items()):
        print(f'{day}  {minutes(count)}  {size / 1e9:.1f} GB  복사됨 {copied}')
    print(f'합계  {minutes(len(items))}  {sum(sum(i[2].values()) for i in items) / 1e9:.1f} GB')


def web_copy(options, raw, todo, size):
    def fetch(item):
        name, recorded, sizes = item
        (raw / name).mkdir(exist_ok=True)
        for file, expected in sizes.items():
            target = raw / name / file
            if target.is_file() and target.stat().st_size == expected:
                continue
            part = raw / name / (file + '.part')
            for attempt in range(3):
                try:
                    with web(options, f'segments/{name}/sources/{"rlog" if file.startswith("rlog") else "video"}') as source, part.open('wb') as stream:
                        shutil.copyfileobj(source, stream, 1 << 20)
                    if part.stat().st_size == expected:
                        break
                except OSError:
                    pass
                time.sleep(2 * (attempt + 1))
            else:
                return False
            os.utime(part, (recorded, recorded))
            part.replace(target)
        return True
    start, done, copied, missing = time.monotonic(), 0, 0, 0
    with ThreadPoolExecutor(4) as pool:
        for count, (item, good) in enumerate(zip(todo, pool.map(fetch, todo)), 1):
            copied += good
            missing += not good
            done += sum(item[2].values()) if good else 0
            if count % 20 == 0 or count == len(todo):
                speed = done / max(time.monotonic() - start, .1)
                print(f'{copied}/{len(todo)}  {done / 1e9:.1f} GB  {speed / 1e6:.1f} MB/s  남은 시간 약 {(size - done) / max(speed, 1) / 60:.0f}분', flush=True)
    if missing:
        raise SystemExit(f'복사하지 못한 구간 {missing}분. 같은 명령을 다시 실행하면 이어서 복사합니다.')


def copy(options):
    raw = options.work / 'raw'
    raw.mkdir(parents=True, exist_ok=True)
    todo = [item for item in listing(options) if not have(raw, item)][:options.limit]
    size = sum(sum(item[2].values()) for item in todo)
    print(f'복사할 구간 {minutes(len(todo))}, {size / 1e9:.1f} GB', flush=True)
    if shutil.disk_usage(raw).free < size + FREE:
        raise SystemExit('PC 저장 공간이 부족합니다.')
    if options.web:
        return web_copy(options, raw, todo, size)
    start, done, copied = time.monotonic(), 0, 0
    for index in range(0, len(todo), 20):
        batch = {item[0]: item for item in todo[index:index + 20]}
        names = ''.join(f'{name}/{file}\n' for name, item in batch.items() for file in item[2])
        # Lowest priority: openpilot may be running.
        command = [*options.comma_command, f'nice -n 19 tar -C {shlex.quote(options.realdata)} -cf - -T -']
        process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        errors = []
        reader = threading.Thread(target=lambda: errors.append(process.stderr.read()))
        reader.start()
        process.stdin.write(names.encode())
        process.stdin.close()
        broken = False
        try:
            with tarfile.open(fileobj=process.stdout, mode='r|') as tar:
                for member in tar:
                    name, _, file = member.name.partition('/')
                    if not member.isreg() or name not in batch or file not in batch[name][2]:
                        raise SystemExit('Unexpected file from the comma')
                    folder = raw / name
                    folder.mkdir(exist_ok=True)
                    with (folder / (file + '.part')).open('wb') as stream:
                        shutil.copyfileobj(tar.extractfile(member), stream, 1 << 20)
                    if (folder / (file + '.part')).stat().st_size != member.size:
                        raise tarfile.ReadError('short file')
                    os.utime(folder / (file + '.part'), (member.mtime, member.mtime))
                    (folder / (file + '.part')).replace(folder / file)
                    done += member.size
        except (tarfile.TarError, OSError):
            broken = True
            process.kill()
        process.wait()
        reader.join()
        copied += sum(have(raw, item) for item in batch.values())
        speed = done / max(time.monotonic() - start, .1)
        print(f'{copied}/{len(todo)}  {done / 1e9:.1f} GB  {speed / 1e6:.0f} MB/s  남은 시간 약 {(size - done) / max(speed, 1) / 60:.0f}분', flush=True)
        if broken:
            raise SystemExit('연결이 끊겼습니다. 같은 명령을 다시 실행하면 이어서 복사합니다. ' + b''.join(errors).decode(errors='replace').strip()[-200:])
    if copied < len(todo):  # the comma deletes the oldest to free space
        print(f'복사하지 못한 구간 {len(todo) - copied}분: 그사이 콤마에서 지워졌을 수 있습니다.')


def linux(path):
    path = Path(path).resolve()
    return f'/mnt/{path.drive[0].lower()}' + path.as_posix()[2:]


def remux(source, target):
    import av
    temporary = target.with_suffix('.tmp')
    with av.open(str(source)) as reader, av.open(str(temporary), 'w', format='mp4', options={'movflags': '+faststart'}) as writer:
        video = reader.streams.video[0]
        stream = writer.add_stream_from_template(video)
        first = None  # recordings keep the drive's clock; a player would show that lead-in as black
        for packet in reader.demux(video):
            if packet.dts is not None:
                first = packet.dts if first is None else first
                packet.pts, packet.dts = packet.pts - first, packet.dts - first
                packet.stream = stream
                writer.mux(packet)
    temporary.replace(target)


def convert(options):
    raw, half = options.work / 'raw', options.work / 'converting'
    module = store_module()
    module.KEEP_DAYS = 36500  # age is checked when sending
    store = module.ReplayStore(options.work / 'store', limit=1 << 50)
    failed = json.loads((options.work / 'failed.json').read_text()) if (options.work / 'failed.json').exists() and not options.retry else {}
    todo = [p for p in sorted(raw.iterdir()) if SEGMENT.fullmatch(p.name) and p.name not in store.index and p.name not in failed
            and {f.name for f in p.iterdir()} & {'qcamera.ts', 'qcamera.mp4'} and any(f.name.startswith('rlog') and f.suffix != '.part' for f in p.iterdir())]
    print(f'변환할 구간 {minutes(len(todo))}', flush=True)
    if not todo:
        return
    shutil.rmtree(half, ignore_errors=True)
    half.mkdir()
    openpilot = linux(options.openpilot)
    code = base64.b64encode(CONVERT.encode()).decode()
    path = f'{linux(options.pylib)}:{openpilot}:{openpilot}/opendbc_repo'
    process = subprocess.Popen(['wsl.exe', '-d', options.distribution, '--', 'bash', '-c',
                                f'cd {shlex.quote(openpilot)} && PYTHONDONTWRITEBYTECODE=1 PYTHONPATH={shlex.quote(path)} '
                                f'nice -n 10 python3 -c "exec(__import__(\'base64\').b64decode(\'{code}\'))" {options.jobs}'],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    process.stdin.write(json.dumps([[linux(p), linux(half / p.name)] for p in todo]).encode())
    process.stdin.close()

    def finish(name, error):
        if error is None:
            video = next(raw / name / n for n in ('qcamera.ts', 'qcamera.mp4') if (raw / name / n).is_file())
            recorded = video.stat().st_mtime
            if video.suffix == '.mp4':
                shutil.copy2(video, half / name / 'qcamera.mp4')
            else:
                remux(video, half / name / 'qcamera.mp4')
            return recorded
    done, start = 0, time.monotonic()
    with ThreadPoolExecutor(4) as pool:
        results = []
        for line in process.stdout:
            name, error = json.loads(line)
            results.append((name, error, pool.submit(finish, name, error)))
        for name, error, future in results:
            try:
                recorded = future.result()
                if error is None:
                    store.add(half / name, name, recorded)
                    done += 1
            except Exception as problem:  # one damaged recording must not stop the others
                error = f'{type(problem).__name__}: {problem}'[:200]
            if error:
                failed[name] = error
                print(f'변환 실패 {name}: {error}', flush=True)
    process.wait()
    (options.work / 'failed.json').write_text(json.dumps(failed, indent=1))
    shutil.rmtree(half, ignore_errors=True)
    print(f'변환 완료 {minutes(done)}, 실패 {len(failed)}, {time.monotonic() - start:.0f}초', flush=True)
    if process.returncode:
        raise SystemExit('변환기가 중간에 끝났습니다. 다시 실행하면 이어서 합니다.')


def send(options):
    segments = options.work / 'store' / 'segments'
    state = answer(remote(options.ha_command, STATE, options.ha_root, options.ha_policy, python=options.ha_python))
    known, new, better, different, same = state['segments'], [], [], [], 0
    oldest = (time.time() - options.days * 86400) * 1000
    for folder in sorted(segments.iterdir()):
        if not all((folder / name).is_file() for name in FILES):
            continue
        summary = json.loads((folder / 'summary.json').read_text(encoding='utf-8'))
        if summary['started_ms'] + summary['duration_s'] * 1000 < oldest:
            continue
        if folder.name not in known:
            new.append(folder.name)
            continue
        digest, before = known[folder.name]
        if digest == hashlib.sha256((folder / 'hud.json.gz').read_bytes()).hexdigest():
            same += 1
        elif abs(before['started_ms'] - summary['started_ms']) > 2000 or abs(before['duration_s'] - summary['duration_s']) > 1:
            different.append(folder.name)
        else:
            better.append(folder.name)
    todo = (new + better)[:options.limit]
    size = sum((segments / name / file).stat().st_size for name in todo for file in FILES)
    print(f'HA에 있음 {len(known)}분 · 새로 넣기 {len(new)} · 옆 차 정보로 바꾸기 {len(better)} · 같음 {same} · 시각이 달라 그대로 둠 {len(different)}')
    print(f'보낼 양 {size / 1e9:.2f} GB, HA 여유 {state["free"] / 1e9:.0f} GB', flush=True)
    if not options.write or not todo:
        return
    if state['enabled']:
        raise SystemExit('HA의 리플레이 자동 전송이 켜져 있습니다. 끄고 다시 실행하세요.')
    if state['free'] < size + (20 << 30):
        raise SystemExit('HA 저장 공간이 부족합니다.')
    stamp, start, sent, total = time.strftime('%Y%m%d-%H%M%S'), time.monotonic(), 0, {'new': 0, 'replaced': 0}
    for index in range(0, len(todo), 25):
        batch = todo[index:index + 25]
        content = {name: {file: (segments / name / file).read_bytes() for file in FILES} for name in batch}
        manifest = json.dumps({name: {file: hashlib.sha256(data).hexdigest() for file, data in files.items()} for name, files in content.items()}).encode()
        buffer = io.BytesIO()
        with tarfile.open(fileobj=buffer, mode='w') as tar:
            for name, data in [('manifest.json', manifest), *((f'{name}/{file}', data) for name, files in content.items() for file, data in files.items())]:
                item = tarfile.TarInfo(name)
                item.size = len(data)
                tar.addfile(item, io.BytesIO(data))
        result = answer(remote(options.ha_command, STORE, options.ha_root, stamp, python=options.ha_python), input=buffer.getvalue())
        total = {key: total[key] + result[key] for key in total}
        sent += len(batch)
        print(f'{sent}/{len(todo)}  {time.monotonic() - start:.0f}초', flush=True)
    print(f'HA에 넣음: 새 구간 {total["new"]}, 교체 {total["replaced"]} (이전 파일은 {options.ha_root}-replaced/{stamp})')
    print('Carrot HA 통합을 다시 불러오거나 HA를 재시작하면 목록에 나옵니다.')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    key = Path.home() / '.ssh/id_ed25519'
    ssh = ['ssh', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=15', '-i', str(key)]
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('step', choices=('list', 'copy', 'convert', 'send'))
    parser.add_argument('--comma', help='address of the comma on the home network')
    parser.add_argument('--ha', help='SSH address of HA, such as hassio@192.168.0.x')
    parser.add_argument('--entry', help='entry ID of the Carrot HA integration')
    parser.add_argument('--web', action='store_true', help='list and copy: over Carrot Web instead of SSH')
    parser.add_argument('--new', action='store_true', help='list and copy: only what HA does not have')
    parser.add_argument('--write', action='store_true', help='send: really store in HA')
    parser.add_argument('--retry', action='store_true', help='convert: also try failed ones again')
    parser.add_argument('--limit', type=int, help='only this many segments')
    parser.add_argument('--days', type=float, default=DAYS, help='HA keeps no older ones')
    parser.add_argument('--jobs', type=int, default=8)
    parser.add_argument('--work', type=Path, default=Path.home() / 'carrot-replay-history/_comma')
    parser.add_argument('--openpilot', type=Path, default=REPO.parent / 'openpilot')
    parser.add_argument('--pylib', type=Path, default=REPO / '.preview/id4-replay/pylib', help='Linux packages capnp and zstandard')
    parser.add_argument('--distribution', default='Ubuntu')
    parser.add_argument('--realdata', default='/data/media/0/realdata')
    parser.add_argument('--ha-root', help='default: made from --entry')
    parser.add_argument('--ha-policy', help='default: made from --entry')
    parser.add_argument('--ha-python', default='sudo python3')
    parser.add_argument('--comma-command', type=shlex.split, help='tests: command that runs its last argument in a shell')
    parser.add_argument('--ha-command', type=shlex.split, help='tests: command used in place of SSH to HA')
    options = parser.parse_args()
    needs_ha = options.step == 'send' or options.new
    if needs_ha and not options.ha_command and not options.ha:
        parser.error('--ha is needed')
    if needs_ha and not (options.ha_root and options.ha_policy) and not options.entry:
        parser.error('--entry is needed')
    options.ha_command = options.ha_command or [*ssh, options.ha]
    options.ha_root = options.ha_root or f'/media/carrot_ha/replay/{options.entry}'
    options.ha_policy = options.ha_policy or f'/config/carrot_ha/replay/{options.entry}.json'
    if options.step in ('list', 'copy') and not options.comma_command:
        if not options.comma:
            parser.error('--comma is needed')
        options.comma_command = [*ssh, 'comma@' + options.comma]
    {'list': show_list, 'copy': copy, 'convert': convert, 'send': send}[options.step](options)


if __name__ == '__main__':
    main()
