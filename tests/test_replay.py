"""Replay store and views, without Home Assistant installed."""
import asyncio
import gzip
import hashlib
import importlib
import json
from pathlib import Path
import sys
import tempfile
import threading
import time
import types
import unittest
import unittest.mock

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

ROOT = Path(__file__).parents[1] / 'custom_components/carrot_ha'


def load():
    saved = {name: sys.modules.get(name) for name in ('homeassistant', 'homeassistant.components', 'homeassistant.components.http')}
    for name in saved:
        sys.modules[name] = types.ModuleType(name)
    sys.modules['homeassistant.components.http'].HomeAssistantView = type('HomeAssistantView', (), {})
    package = types.ModuleType('replay_under_test')
    package.__path__ = [str(ROOT)]
    sys.modules['replay_under_test'] = package
    try:
        return importlib.import_module('replay_under_test.replay.store'), importlib.import_module('replay_under_test.replay.http')
    finally:
        for name, module in saved.items():
            if module is None:
                sys.modules.pop(name, None)
            else:
                sys.modules[name] = module


store, http = load()
START = int(time.time() - 3 * 86400) * 1000
TOKEN = 't' * 40


def files(minute, on=True, started=True, alert=''):
    meta = {'enabled': on, 'alertText1': alert, 'alertSize': int(bool(alert)), 'laneChangeState': 'off', 'laneChangeDirection': 'none'}
    hud = [[i / 20, 50 + i / 100, *[0] * 15, meta] for i in range(1200)]
    pt = {'hz': 5, 'cols': ['t', 'torque_nm', 'charge_limit_kw'], 'rows': [[i / 5, -i, None] for i in range(300)]}
    info = {'format': 1, 'started_ms': START + minute * 60000 if started else None, 'route': [[t, 37 + t / 1e4, 127, 40.] for t in range(60)]}
    pack = lambda value: gzip.compress(json.dumps(value).encode())
    return {'hud.json.gz': pack(hud), 'pt.json.gz': pack(pt), 'info.json.gz': pack(info), 'qcamera.mp4': b'\0\0\0\x18ftypisom' + b'v' * 300_000}


def manifest(name, content, recorded=START / 1000 + 60):
    return {'segment': name, 'recorded': recorded, 'files': {key: {'size': len(value), 'sha256': hashlib.sha256(value).hexdigest()} for key, value in content.items()}}


class StoreTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.store = store.ReplayStore(self.root, min_free=0)

    def put(self, name, content, target=None):
        target = target or self.store
        for key, value in content.items():
            for at in range(0, len(value), store.CHUNK):
                target.chunk(name, key, at, value[at:at + store.CHUNK])
        return target.commit(manifest(name, content))

    def test_received_segments_form_one_drive_and_survive_a_restart(self):
        self.put('r--0', files(0))
        self.put('r--1', files(1, on=False, alert='Take over'))
        self.put('r--3', files(3, on=False))
        for target in (self.store, store.ReplayStore(self.root, min_free=0)):
            self.assertEqual(target.missing(['r--0', 'r--2']), ['r--2'])
            drive = target.drive(START + 30_000, START + 200_000)
            self.assertEqual([part['name'] for part in drive['parts']], ['r--0', 'r--1', 'r--3'])
            self.assertEqual(drive['events'], [[1, 0, 'off', ''], [1, 0, 'alert', 'Take over']])
            self.assertEqual(len(drive['parts'][0]['speed']), 12)
        self.assertEqual([p['name'] for p in self.store.drive(START + 61_000, START + 90_000)['parts']], ['r--1'])

    def test_wrong_or_damaged_uploads_are_not_kept(self):
        content = files(0)
        with self.assertRaises(ValueError):
            self.store.chunk('r--0', 'hud.json.gz', 5, b'x')
        for name in ('../r--0', 'r', 'a/b--1', 'a..b--1'):
            with self.assertRaises(ValueError):
                self.store.chunk(name, 'hud.json.gz', 0, b'x')
        with self.assertRaises(ValueError):
            self.store.chunk('r--0', 'other.txt', 0, b'x')
        for key, value in content.items():
            self.store.chunk('r--0', key, 0, value[:store.CHUNK])
        with self.assertRaises(ValueError):
            self.store.commit(manifest('r--0', content))
        broken = {**content, 'hud.json.gz': gzip.compress(b'[]')}
        with self.assertRaises(ValueError):
            self.put('r--0', broken)
        with self.assertRaises(ValueError):
            self.put('r--0', {**content, 'hud.json.gz': b'not gzip'})
        self.assertEqual(self.store.index, {})
        self.put('r--0', content)
        self.assertEqual(self.store.missing(['r--0']), [])

    def test_missing_clock_uses_the_recording_time(self):
        self.put('r--0', files(0, started=False))
        self.assertAlmostEqual(self.store.index['r--0'][0], START, delta=100)

    def test_oldest_drive_is_removed_first_when_full(self):
        for name, minute in (('old--0', 0), ('old--1', 1), ('new--0', 90)):
            self.put(name, files(minute))
        self.store.limit = sum(row[4] for row in self.store.index.values())
        self.put('newer--0', files(200))
        self.assertEqual(sorted(self.store.index), ['new--0', 'newer--0'])
        self.assertFalse((self.root / 'segments/old--0').exists())

    def test_only_two_weeks_are_kept(self):
        day = 24 * 60
        self.put('past--0', files(-12 * day))
        self.assertEqual(self.store.index, {})
        self.assertFalse((self.root / 'segments/past--0').exists())
        self.put('r--0', files(-10 * day))
        self.assertEqual([row[0] for row in self.store.listing()], ['r--0'])
        with unittest.mock.patch.object(store.time, 'time', return_value=time.time() + 2 * 86400):
            self.assertEqual(self.store.listing(), [])
        self.assertEqual(store.ReplayStore(self.root).index, {})

    def test_a_drive_across_the_limit_is_kept_whole(self):
        now, day = time.time() * 1000, 86400e3
        self.store.index = {name: [now + at, 60, 1, 1, 1] for name, at in {
            'a--0': -14 * day - 1.8e6, 'a--1': -14 * day + 60e3, 'b--0': -15 * day, 'c--0': -day}.items()}
        self.store.expire()
        self.assertEqual(sorted(self.store.index), ['a--0', 'a--1', 'c--0'])

    def test_no_space(self):
        self.store.min_free = 1 << 60
        with self.assertRaises(OSError):
            self.store.chunk('r--0', 'hud.json.gz', 0, b'x')


class ViewTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)

        async def executor(function, *args):  # a worker thread, as in Home Assistant
            return await asyncio.to_thread(function, *args)
        entry = types.SimpleNamespace(entry_id='one', data={'device_id': 'dev'}, options={'terminal_enabled': True, 'terminal_token': TOKEN})
        self.runtime = {'entry': entry, 'replay_root': temp.name}
        self.hass = types.SimpleNamespace(data={'carrot_ha': {'one': self.runtime}}, async_add_executor_job=executor,
                                          config=types.SimpleNamespace(path=lambda *parts: str(Path(temp.name).joinpath('config', *parts))))
        app = web.Application()

        def bind(view, method):
            async def handler(request):
                return await getattr(view, method)(request, **request.match_info)
            return handler
        self.assertTrue(http.ReplayView.requires_auth)
        for view in (http.ReplayDeviceView(self.hass), http.ReplayView(self.hass)):
            for url in (view.url, *view.extra_urls):
                for method in ('get', 'post', 'put'):
                    if hasattr(view, method):
                        app.router.add_route(method, url, bind(view, method))
        self.client = TestClient(TestServer(app))
        await self.client.start_server()
        self.addAsyncCleanup(self.client.close)
        self.headers = {'Authorization': 'Bearer ' + http.upload_token(TOKEN)}
        self.device, self.browser = '/api/carrot_ha/v1/replay_upload/dev', '/api/carrot_ha/v1/replay/one'

    async def test_off_by_default_and_only_for_the_device(self):
        self.assertEqual((await self.client.post(self.device + '/state', json={})).status, 401)
        policy = await (await self.client.post(self.device + '/state', json={'waiting': 3}, headers=self.headers)).json()
        self.assertFalse(policy['enabled'])
        self.assertEqual((await self.client.post(self.device + '/check', json={'segments': []}, headers=self.headers)).status, 403)
        self.assertEqual((await self.client.put(self.device + '/chunk/r--0/hud.json.gz', data=b'x', headers=self.headers)).status, 403)

    async def test_upload_and_playback(self):
        await http.set_enabled(self.hass, self.runtime, True)
        content = files(0)
        for name, value in content.items():
            for at in range(0, len(value), store.CHUNK):
                response = await self.client.put(f'{self.device}/chunk/r--0/{name}', data=value[at:at + store.CHUNK], headers={**self.headers, 'X-Upload-Offset': str(at)})
                self.assertEqual(response.status, 200)
        self.assertEqual((await self.client.post(self.device + '/commit', json=manifest('r--0', content), headers=self.headers)).status, 200)
        index = await (await self.client.get(self.browser + '/index')).json()
        self.assertEqual((index['enabled'], [row[0] for row in index['segments']]), (True, ['r--0']))
        drive = await (await self.client.get(f'{self.browser}/drive?from={START}&to={START + 60000}')).json()
        self.assertEqual(len(drive['parts']), 1)
        self.assertEqual((await self.client.get(self.browser + '/drive?from=nan&to=1')).status, 400)
        self.assertEqual(len(await (await self.client.get(self.browser + '/file/r--0/hud.json.gz')).json()), 1200)
        # The page finds the car's values by column name, so columns added by a newer converter must arrive unchanged.
        self.assertEqual(await (await self.client.get(self.browser + '/file/r--0/pt.json.gz')).json(), json.loads(gzip.decompress(content['pt.json.gz'])))
        video = await self.client.get(self.browser + '/file/r--0/qcamera.mp4', headers={'Range': 'bytes=4-7'})
        self.assertEqual((video.status, await video.read()), (206, b'ftyp'))
        for path in ('/file/r--0/summary.json', '/file/r--9/hud.json.gz', '/other'):
            self.assertEqual((await self.client.get(self.browser + path)).status, 404)

    async def test_opening_the_list_deletes_old_drives_outside_the_event_loop(self):
        async with self.runtime.setdefault('replay_lock', asyncio.Lock()):
            kept = await http.store_for(self.hass, self.runtime)
        old = kept.segments / 'old--0'
        old.mkdir()
        kept.index['old--0'] = [(time.time() - 30 * 86400) * 1000, 60, 1, 1, 1]
        threads, rmtree, save = [], store.shutil.rmtree, kept.save

        def watch(function):
            return lambda *args, **options: (threads.append(threading.current_thread()), function(*args, **options))[1]
        with unittest.mock.patch.object(store.shutil, 'rmtree', watch(rmtree)), unittest.mock.patch.object(kept, 'save', watch(save)):
            index = await (await self.client.get(self.browser + '/index')).json()
        self.assertEqual((index['segments'], index['bytes'], old.exists()), ([], 0, False))
        self.assertEqual(len(threads), 2)
        self.assertNotIn(threading.current_thread(), threads)

    def test_a_damaged_switch_file_is_no_permission(self):
        path = Path(self.runtime['replay_root']) / 'policy.json'
        path.write_text(json.dumps({'enabled': 'false', 'generation': 'old'}))
        with self.assertRaises(ValueError):
            http.load(path)

    async def test_switch_is_kept(self):
        await http.set_enabled(self.hass, self.runtime, True)
        generation = self.runtime.pop('replay_policy')['generation']
        self.assertEqual((await http.policy_for(self.hass, self.runtime))['generation'], generation)


if __name__ == '__main__':
    unittest.main()
