"""The stored logs as the Modern Carrot Web log page asks for them, over real sockets."""
import asyncio
import importlib.util
from pathlib import Path
import sys
import tempfile
import time
import types
import unittest
from unittest.mock import patch

from aiohttp import ClientSession, CookieJar, web
from aiohttp.test_utils import TestServer

ROOT = Path(__file__).parents[1]
pkg = types.ModuleType('driving_logs_modern')
pkg.__path__ = [str(ROOT / 'custom_components/carrot_ha/driving_logs')]
sys.modules[pkg.__name__] = pkg
http_stub = types.ModuleType('homeassistant.components.http')
http_stub.HomeAssistantView = object
sys.modules.setdefault('homeassistant.components.http', http_stub)
from driving_logs_modern import modern
from driving_logs_modern.http import ModernView, SessionView
from driving_logs_modern.store import LogStore

BASE = '/api/carrot_ha/v1/carrot_web/logs/'
ROUTE = '00000315--4742c01c35'


class ModernTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp = tempfile.TemporaryDirectory()
        store = LogStore(Path(self.temp.name) / 'store')
        for number in (0, 1):
            files = {'qcamera.ts': b'video' * 20, 'rlog.zst': b'log' * 10}
            name = f'{ROUTE}--{number}'
            store.state['segments'][name] = {'recorded': 1000 + 60 * number, 'duration': 60, 'complete': True,
                                             'files': {k: len(v) for k, v in files.items()}}
            store.directory(name).mkdir(parents=True, exist_ok=True)
            for filename, data in files.items():
                (store.directory(name) / filename).write_bytes(data)
        self.runtime = {'entry': types.SimpleNamespace(entry_id='entry', data={'device_id': 'comma'}, options={}),
                        'driving_log_store': store, 'driving_log_media': modern.MediaCache(Path(self.temp.name) / 'media')}

        async def executor(function, *args):
            return await asyncio.to_thread(function, *args)
        hass = types.SimpleNamespace(data={'carrot_ha': {'entry': self.runtime}}, async_add_executor_job=executor)

        @web.middleware
        async def user(request, handler):
            request['hass_user'] = types.SimpleNamespace(is_admin=request.headers.get('X-Test-Admin') == 'yes')
            return await handler(request)
        app = web.Application(middlewares=[user])
        session, view = SessionView(hass), ModernView(hass)

        def wrap(method):
            async def call(request):
                return await method(request, **request.match_info)
            return call
        app.router.add_post(session.url, wrap(session.post))
        app.router.add_get(view.url, wrap(view.get))
        app.router.add_patch(view.url, wrap(view.patch))
        self.server = TestServer(app)
        await self.server.start_server()
        self.client = ClientSession(cookie_jar=CookieJar(unsafe=True))

    async def asyncTearDown(self):
        await self.client.close()
        await self.server.close()
        self.temp.cleanup()

    async def open(self):
        url = self.server.make_url('/api/carrot_ha/v1/driving_logs/entry/session')
        async with self.client.post(url, headers={'X-Test-Admin': 'yes'}) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual({name: cookie['path'] for name, cookie in response.cookies.items()}, {
                'carrot_logs': '/api/carrot_ha/v1/driving_logs/entry', 'carrot_web_logs': '/api/carrot_ha/v1/carrot_web'})

    async def get(self, path, expected=200, **options):
        async with self.client.get(self.server.make_url(BASE + path), **options) as response:
            self.assertEqual(response.status, expected, path)
            return await response.json() if response.content_type == 'application/json' else (dict(response.headers), await response.read())

    async def test_needs_a_session_that_only_an_administrator_gets(self):
        await self.get('routes', 403)
        async with self.client.post(self.server.make_url('/api/carrot_ha/v1/driving_logs/entry/session')) as response:
            self.assertIn(response.status, (401, 403))
        await self.get('routes', 403)
        await self.open()
        await self.get('routes')
        for key in self.runtime['driving_log_sessions']:
            self.runtime['driving_log_sessions'][key] = time.monotonic() - 1
        await self.get('routes', 403)

    async def test_lists_in_the_page_format(self):
        await self.open()
        routes = await self.get('routes?offset=0&limit=40&order=desc')
        self.assertEqual(routes['total'], 1)
        self.assertEqual({k: routes['items'][0][k] for k in ('route', 'count', 'cover', 'video')},
                         {'route': ROUTE, 'count': 2, 'cover': ROUTE + '--0', 'video': True})
        self.assertLess(routes['items'][0]['start'], routes['items'][0]['end'])
        segments = await self.get(f'routes/{ROUTE}/segments?offset=0&limit=1&order=asc')
        self.assertEqual((segments['total'], [s['index'] for s in segments['items']]), (2, [0]))
        sources = await self.get(f'segments/{ROUTE}--1/sources')
        self.assertEqual([(f['kind'], f['format'], f['name']) for f in sources['files']],
                         [('video', 'mpegts', 'qcamera.ts'), ('rlog', 'zstd', 'rlog.zst')])

    async def test_files_ranges_and_unknown_addresses(self):
        await self.open()
        _, data = await self.get(f'segments/{ROUTE}--0/sources/rlog')
        self.assertEqual(data, b'log' * 10)
        _, data = await self.get(f'segments/{ROUTE}--0/sources/video', 206, headers={'Range': 'bytes=0-4'})
        self.assertEqual(data, b'video')
        for path in ('segments/other--0/sources', f'routes/11111111--1111111111/segments', f'segments/{ROUTE}--0/sources/fcamera',
                     'segments/..%2F..%2Fsecret--0/sources', 'recordings'):
            async with self.client.get(self.server.make_url(BASE) .join(__import__('yarl').URL(path, encoded=True))) as response:
                self.assertIn(response.status, (400, 404), path)

    async def test_recent_segment_is_checked_and_remembered(self):
        await self.open()
        self.assertEqual(await self.get('recent'), {'segment': ''})
        url = self.server.make_url(BASE + 'recent')
        async with self.client.patch(url, json={'segment': f'{ROUTE}--1'}) as response:
            self.assertEqual(response.status, 200)
        async with self.client.patch(url, json={'segment': '../x'}) as response:
            self.assertEqual(response.status, 400)
        self.assertEqual(await self.get('recent'), {'segment': f'{ROUTE}--1'})

    async def test_picture_and_video_are_made_once_and_failures_leave_nothing(self):
        await self.open()
        calls = []

        class Process:
            returncode = 0
            async def wait(self): return self.returncode

        async def run(*arguments, **_):
            calls.append(arguments)
            Path(arguments[-1]).write_bytes(b'made')
            return Process()
        with patch.object(modern.shutil, 'which', return_value='ffmpeg'), patch.object(modern.asyncio, 'create_subprocess_exec', run):
            results = await asyncio.gather(*(self.get(f'thumbnail/{ROUTE}--0') for _ in range(3)))
            self.assertEqual((len(calls), results[0][0]['Content-Type'], results[0][1]), (1, 'image/jpeg', b'made'))
            headers, _ = await self.get(f'segments/{ROUTE}--0/video')
            self.assertEqual((headers['Content-Type'], headers['Content-Length']), ('video/mp4', '4'))
            Process.returncode = 1
            await self.get(f'segments/{ROUTE}--1/video', 404)
        media = self.runtime['driving_log_media']
        self.assertEqual(sorted(p.suffix for p in media.root.iterdir()), ['.jpg', '.mp4'])
        self.assertEqual(media.locks, {})


if __name__ == '__main__':
    unittest.main()
