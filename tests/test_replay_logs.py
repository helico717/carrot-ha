"""The stored replays as the Modern Carrot Web log page asks for them, without Home Assistant installed."""
import asyncio
import gzip
import importlib
import json
from pathlib import Path
import struct
import sys
import tempfile
import time
import types
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer
from yarl import URL

ROOT = Path(__file__).parents[1] / 'custom_components/carrot_ha'


def load():
    names = ('homeassistant', 'homeassistant.components', 'homeassistant.components.http')
    saved = {name: sys.modules.get(name) for name in names}
    for name in names:
        sys.modules[name] = types.ModuleType(name)
    sys.modules[names[2]].HomeAssistantView = type('HomeAssistantView', (), {})
    package = types.ModuleType('replay_logs_test')
    package.__path__ = [str(ROOT)]
    sys.modules['replay_logs_test'] = package
    try:
        return [importlib.import_module('replay_logs_test.replay.' + name) for name in ('store', 'http', 'logs', 'weblog')]
    finally:
        for name, module in saved.items():
            sys.modules.pop(name) if module is None else sys.modules.__setitem__(name, module)


store, http, logs, weblog = load()
START = int(time.time() - 3 * 86400) * 1000
BASE = '/api/carrot_ha/v1/carrot_web/logs/'
SESSION = '/api/carrot_ha/v1/replay_logs/one/session'
ROUTE = '00000315--4742c01c35'
LINE = [0, 0, 0, 1000, 10, 0]
META = {'enabled': True, 'state': 'enabled', 'alertText1': '', 'alertSize': 0, 'laneChangeState': 'off', 'laneChangeDirection': 'none',
        'outer': [LINE, LINE], 'edges': [LINE, LINE], 'edgeStd': [.1, .2], 'laneLineProbs': [.1, .9, .9, .1], 'clusterKph': 72, 'vCruise': 80,
        'side': [[-1, 7, 12., 3., -1.]], 'cam': {'rawLimitKph': 60, 'distM': 300}}


def hud(rows=40):
    return [[i / 20, 72., 4.5, .5, False, False, True, True, 0, None, 31.5, -2., [0., 0., 0., 1.2], LINE, LINE, LINE, .3, META] for i in range(rows)]


def pack(value):
    return gzip.compress(json.dumps(value).encode())


def events(data):
    """[(time, which, value of a data word or None)] of a log: enough of the format to read numbers back."""
    result, at = [], 0
    while at < len(data):
        count, words = struct.unpack_from('<II', data, at)
        assert count == 0
        base = at + 8

        def follow(position):
            low, high = struct.unpack_from('<iI', data, position)
            return position + 8 + (low >> 2) * 8, high & 0xffff
        root, size = follow(base)
        payload, words_of = follow(root + size * 8)
        result.append((struct.unpack_from('<Q', data, root)[0], struct.unpack_from('<H', data, root + 8)[0], payload, words_of))
        at = base + words * 8
    return result


class LogTest(unittest.TestCase):
    def test_values_reach_their_fields(self):
        rows = hud()
        rows[3][1] = None  # one unread value must not break the minute
        data = weblog.build(rows, {'hz': 5, 'cols': ['t', 'new', 'gear'], 'rows': [[i / 5, 1, 'B'] for i in range(10)]},
                            {'started_ms': START, 'route': [[0, 37, 127, 40.]]}, 2)
        found = events(data)
        times = [item[0] for item in found]
        self.assertEqual(times, sorted(times))
        kinds = {which: [item for item in found if item[1] == which] for which in {item[1] for item in found}}
        self.assertEqual((found[0][1], len(kinds[21]), len(kinds[73])), (0, 40, 40))
        self.assertEqual(struct.unpack_from('<Q', data, kinds[0][0][2] + 8)[0], START * 1_000_000)
        car = kinds[21][0][2]
        self.assertAlmostEqual(struct.unpack_from('<f', data, car)[0], 20., places=4)
        self.assertAlmostEqual(struct.unpack_from('<f', data, car + 16)[0], 4.5, places=4)
        self.assertEqual(struct.unpack_from('<H', data, car + 10)[0], 7, 'gear B')
        self.assertEqual(struct.unpack_from('<iii', data, kinds[105][0][2] + 8), (1, 60, 300))
        self.assertTrue(data[kinds[128][0][2] + 2] & 1, 'driving assistance is on')


class PageTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.store = store.ReplayStore(self.root / 'store', min_free=0)
        for number in (0, 1):
            folder = self.root / f'new{number}'
            folder.mkdir()
            for name, value in (('hud', hud()), ('pt', {'hz': 5, 'cols': ['t', 'gear'], 'rows': [[0, 'D']]}),
                                ('info', {'started_ms': START + number * 60000, 'route': []})):
                (folder / f'{name}.json.gz').write_bytes(pack(value))
            (folder / 'qcamera.mp4').write_bytes(b'\0\0\0\x18ftypisom' + b'v' * 100)
            self.store.add(folder, f'{ROUTE}--{number}', START / 1000)
        for name, value in (('LOGS', self.root / 'logs'), ):
            patcher = patch.object(logs, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

        async def executor(function, *args):
            return await asyncio.to_thread(function, *args)
        self.runtime = {'entry': types.SimpleNamespace(entry_id='one', data={'device_id': 'dev'}, options={}), 'replay_store': self.store,
                        'log_page_pictures': logs.Thumbnails(self.root / 'pictures')}
        self.hass = types.SimpleNamespace(data={'carrot_ha': {'one': self.runtime}}, async_add_executor_job=executor,
                                          config=types.SimpleNamespace(path=lambda *parts: str(self.root.joinpath('config', *parts))))

        @web.middleware
        async def user(request, handler):
            request['hass_user'] = types.SimpleNamespace(is_admin=request.headers.get('X-Test-Admin') == 'yes')
            return await handler(request)
        app = web.Application(middlewares=[user])

        def bind(method):
            async def call(request):
                return await method(request, **request.match_info)
            return call
        for view in (logs.SessionView(self.hass), logs.PageView(self.hass), http.ReplayView(self.hass), http.RetiredUploadView(self.hass)):
            for method in ('get', 'post', 'patch'):
                if hasattr(view, method):
                    app.router.add_route(method, view.url, bind(getattr(view, method)))
        self.client = TestClient(TestServer(app))
        await self.client.start_server()
        self.addAsyncCleanup(self.client.close)

    async def open(self):
        response = await self.client.post(SESSION, headers={'X-Test-Admin': 'yes'})
        cookie = response.cookies['carrot_web_logs']
        self.assertEqual((response.status, cookie['path'], cookie['httponly'], cookie['samesite']), (200, '/api/carrot_ha/v1/carrot_web', True, 'Strict'))

    async def get(self, path, expected=200, **options):
        response = await self.client.get(BASE + path, **options)
        self.assertEqual(response.status, expected, path)
        return await response.json() if response.content_type == 'application/json' else (response.headers, await response.read())

    async def test_needs_a_session_that_only_an_administrator_gets(self):
        await self.get('routes', 403)
        self.assertEqual((await self.client.post(SESSION)).status, 403)
        await self.open()
        await self.get('routes')
        for key in self.runtime['log_page_sessions']:
            self.runtime['log_page_sessions'][key] = time.monotonic() - 1
        await self.get('routes', 403)

    async def test_lists_and_files_in_the_page_format(self):
        await self.open()
        routes = await self.get('routes?offset=0&limit=40&order=desc')
        self.assertEqual((routes['total'], routes['items'][0]['route'], routes['items'][0]['count']), (1, ROUTE, 2))
        segments = await self.get(f'routes/{ROUTE}/segments?offset=0&limit=1&order=desc')
        self.assertEqual((segments['total'], [item['index'] for item in segments['items']]), (2, [1]))
        sources = {item['kind']: item for item in (await self.get(f'segments/{ROUTE}--1/sources'))['files']}
        # The page offers a transfer to its author's server for an rlog, so the made log is not called one.
        self.assertEqual(sorted(sources), ['qlog', 'video'])
        headers, data = await self.get(f'segments/{ROUTE}--1/sources/qlog')
        self.assertEqual((headers['Content-Type'], int(headers['Content-Length'])), ('application/octet-stream', sources['qlog']['size']))
        self.assertEqual(sources['qlog']['format'], 'zstd' if weblog.zstd else 'raw')
        self.assertEqual(events(weblog.zstd.decompress(data) if weblog.zstd else data)[0][1], 0)
        _, data = await self.get(f'segments/{ROUTE}--0/sources/video', 206, headers={'Range': 'bytes=4-7'})
        self.assertEqual(data, b'ftyp')
        for path in ('segments/other--0/sources', 'segments/other--0/sources/qlog', 'routes/11111111--1111111111/segments',
                     f'segments/{ROUTE}--0/sources/rlog', 'segments/..%2F..%2Fsecret--0/sources', 'recordings'):
            self.assertIn((await self.client.get(URL(BASE + path, encoded=True))).status, (400, 404), path)

    async def test_the_log_follows_replaced_values_and_old_ones_are_dropped(self):
        name = f'{ROUTE}--0'
        first = logs.drive_log(self.store, name, self.root / 'logs')
        self.assertEqual(logs.drive_log(self.store, name, self.root / 'logs'), first)
        path = self.store.file(name, 'pt.json.gz')
        path.write_bytes(pack({'hz': 5, 'cols': ['t', 'gear'], 'rows': [[0, 'R']]}))
        __import__('os').utime(path, ns=(time.time_ns() + 10 ** 9,) * 2)
        second = logs.drive_log(self.store, name, self.root / 'logs', limit=1)
        self.assertNotEqual(first.read_bytes() if first.exists() else b'', second.read_bytes())
        self.assertEqual(len(list((self.root / 'logs').iterdir())), 1)

    async def test_a_damaged_record_still_plays_its_video(self):
        await self.open()
        self.store.file(f'{ROUTE}--0', 'hud.json.gz').write_bytes(b'broken')
        sources = await self.get(f'segments/{ROUTE}--0/sources')
        self.assertEqual([item['kind'] for item in sources['files']], ['video'])

    async def test_recent_segment(self):
        await self.open()
        self.assertEqual((await self.client.patch(BASE + 'recent', json={'segment': f'{ROUTE}--1'})).status, 200)
        self.assertEqual((await self.client.patch(BASE + 'recent', json={'segment': '../x'})).status, 400)
        self.assertEqual(await self.get('recent'), {'segment': f'{ROUTE}--1'})

    async def test_pictures_are_made_once_and_failures_leave_nothing(self):
        await self.open()
        calls = []

        class Process:
            returncode = 0
            async def wait(self): return self.returncode

        async def run(*arguments, **_):
            calls.append(arguments)
            Path(arguments[-1]).write_bytes(b'made')
            return Process()
        with patch.object(logs.shutil, 'which', return_value='ffmpeg'), patch.object(logs.asyncio, 'create_subprocess_exec', run):
            results = await asyncio.gather(*(self.get(f'thumbnail/{ROUTE}--0') for _ in range(3)))
            self.assertEqual((len(calls), results[0][0]['Content-Type'], results[0][1]), (1, 'image/jpeg', b'made'))
            Process.returncode = 1
            await self.get(f'thumbnail/{ROUTE}--1', 404)
        pictures = self.runtime['log_page_pictures']
        self.assertEqual((len(list(pictures.root.iterdir())), pictures.locks), (1, {}))

    async def test_switch_in_the_card_and_storage_facts(self):
        address, admin = '/api/carrot_ha/v1/replay/one/', {'X-Test-Admin': 'yes'}
        dispatcher = types.ModuleType('homeassistant.helpers.dispatcher')
        dispatcher.async_dispatcher_send = lambda *_: None
        with patch.dict(sys.modules, {'homeassistant': types.ModuleType('homeassistant'), 'homeassistant.helpers': types.ModuleType('homeassistant.helpers'),
                                      'homeassistant.helpers.dispatcher': dispatcher}):
            self.assertEqual((await self.client.post(address + 'policy', json={'enabled': True})).status, 403)
            self.assertEqual((await self.client.post(address + 'policy', json={'enabled': 'yes'}, headers=admin)).status, 400)
            self.assertEqual((await self.client.post(address + 'other', json={'enabled': True}, headers=admin)).status, 404)
            self.assertEqual(await (await self.client.post(address + 'policy', json={'enabled': True}, headers=admin)).json(), {'enabled': True})
        index = await (await self.client.get(address + 'index')).json()
        self.assertEqual((index['enabled'], index['keep_days'], index['bytes']), (True, 14, sum(row[4] for row in self.store.index.values())))

    async def test_older_device_software_is_told_the_detailed_transfer_is_off(self):
        answer = await (await self.client.get('/api/carrot_ha/v1/driving_logs_upload/dev/state')).json()
        self.assertEqual((answer['transfer']['enabled'], answer['floor'], answer['complete']), (False, 0, {}))


if __name__ == '__main__':
    unittest.main()
