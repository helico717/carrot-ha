"""The log page of Modern Carrot Web, reading the drive replays HA keeps for the last days.

The page asks fixed addresses without credentials, so a short-lived cookie names the signed-in admin's vehicle.
"""
import asyncio
from contextlib import suppress
import hashlib
from pathlib import Path
import secrets
import shutil
import tempfile
import time

from aiohttp import web
from homeassistant.components.http import HomeAssistantView

from .http import NO_STORE, runtime_for, store_for
from .store import route_of, segment_name
from . import weblog

MODERN = '/api/carrot_ha/v1/carrot_web'
SESSION_S = 3600
LOGS = Path(tempfile.gettempdir()) / 'carrot-web-logs'


def page(items, offset, limit):
    revision = hashlib.sha256(repr(items).encode()).hexdigest()[:16]
    return {'revision': revision, 'total': len(items), 'items': items[offset:offset + limit]}


def recordings(store):
    """{route: [(number, name, start, end)]} in seconds, in order within a drive."""
    result = {}
    for name, (started, duration, *_) in store.index.items():
        result.setdefault(route_of(name), []).append((int(name.rsplit('--', 1)[1]), name, started / 1000, started / 1000 + duration))
    for items in result.values():
        items.sort()
    return result


def routes(store, offset, limit, order='desc'):
    items = [{'route': route, 'count': len(parts), 'start': parts[0][2], 'end': parts[-1][3], 'cover': parts[0][1], 'video': True}
             for route, parts in recordings(store).items()]
    items.sort(key=lambda item: item['start'], reverse=order != 'asc')
    return page(items, offset, limit)


def segments(store, route, offset, limit, order='asc'):
    items = [{'segment': name, 'index': number, 'start': start, 'end': end, 'video': True}
             for number, name, start, end in recordings(store)[route]]
    if order == 'desc':
        items.reverse()
    return page(items, offset, limit)


def sources(store, segment, root):
    path, index = store.file(segment, 'qcamera.mp4'), int(segment.rsplit('--', 1)[1])
    files = [{'kind': 'video', 'format': 'mp4', 'name': 'qcamera.mp4', 'size': path.stat().st_size}]
    try:
        files.append({'kind': 'qlog', 'format': 'zstd' if weblog.zstd else 'raw', 'name': 'qlog', 'size': drive_log(store, segment, root).stat().st_size})
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        pass  # a damaged record still has its video
    return {'segment': segment, 'index': index, 'files': files}


def drive_log(store, segment, root, limit=300_000_000):
    """The log the page's own player reads, made from the replay when it is asked for."""
    source = store.file(segment, 'hud.json.gz')
    root.mkdir(parents=True, exist_ok=True)
    form = 'zst' if weblog.zstd else 'raw'
    target = root / f'{segment}-{max(path.stat().st_mtime_ns for path in (source, store.file(segment, 'pt.json.gz')))}.{form}.qlog'
    if not target.is_file():
        weblog.write(source.parent, int(segment.rsplit('--', 1)[1]), target)
        used = 0
        for path in sorted(root.glob('*.qlog'), key=lambda p: p.stat().st_mtime, reverse=True):
            used += path.stat().st_size
            if used > limit and path != target:
                with suppress(OSError):
                    path.unlink()
    return target


class Thumbnails:
    """Small pictures made from the stored videos, kept outside the replays."""

    def __init__(self, root=None, keep=2500):
        self.root, self.keep = Path(root or Path(tempfile.gettempdir()) / 'carrot-web-media'), keep
        self.busy, self.locks = asyncio.Semaphore(2), {}

    def _target(self, source):
        stat = source.stat()
        self.root.mkdir(parents=True, exist_ok=True)
        return self.root / (hashlib.sha256(f'{source}|{stat.st_size}|{stat.st_mtime_ns}'.encode()).hexdigest()[:32] + '.jpg')

    def _trim(self):
        files = sorted((p for p in self.root.glob('*.jpg') if not p.name.startswith('.')), key=lambda p: p.stat().st_mtime, reverse=True)
        for old in files[self.keep:]:
            with suppress(OSError):
                old.unlink()

    async def get(self, source):
        target = await asyncio.to_thread(self._target, source)
        async with self.locks.setdefault(target.name, asyncio.Lock()):
            try:
                if await asyncio.to_thread(target.is_file):
                    return target
                binary = shutil.which('ffmpeg')
                if not binary:
                    raise FileNotFoundError('ffmpeg')
                partial = target.with_name('.' + target.name)
                async with self.busy:
                    process = await asyncio.create_subprocess_exec(
                        binary, '-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-i', str(source),
                        '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', str(partial),
                        stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL)
                    try:
                        await asyncio.wait_for(process.wait(), 40)
                    except BaseException as error:
                        with suppress(ProcessLookupError):
                            process.kill()
                        await process.wait()
                        with suppress(OSError):
                            partial.unlink()
                        if isinstance(error, TimeoutError):
                            raise FileNotFoundError(source.name) from error
                        raise
                if process.returncode or not partial.is_file() or not partial.stat().st_size:
                    with suppress(OSError):
                        partial.unlink()
                    raise FileNotFoundError(source.name)
                await asyncio.to_thread(partial.replace, target)
                await asyncio.to_thread(self._trim)
                return target
            finally:
                self.locks.pop(target.name, None)


class SessionView(HomeAssistantView):
    url = '/api/carrot_ha/v1/replay_logs/{entry_id}/session'
    name = 'api:carrot_ha:replay_logs_session'

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        runtime = runtime_for(self.hass, entry_id)
        if not request['hass_user'].is_admin:
            raise web.HTTPForbidden()
        sessions, now = runtime.setdefault('log_page_sessions', {}), time.monotonic()
        for key, expiry in list(sessions.items()):
            if expiry <= now:
                del sessions[key]
        sessions.pop(request.cookies.get('carrot_web_logs'), None)
        if len(sessions) >= 32:
            raise web.HTTPTooManyRequests()
        key = secrets.token_urlsafe(32)
        sessions[key] = now + SESSION_S
        response = web.json_response({'expires_in': SESSION_S}, headers=NO_STORE)
        response.set_cookie('carrot_web_logs', key, path=MODERN, httponly=True, samesite='Strict', max_age=SESSION_S,
                            secure=request.secure or request.headers.get('X-Forwarded-Proto') == 'https')
        return response


class PageView(HomeAssistantView):
    url = MODERN + '/logs/{tail:.+}'
    name = 'api:carrot_ha:carrot_web_logs'
    requires_auth = False

    def __init__(self, hass):
        self.hass = hass

    def runtime(self, request):
        key = request.cookies.get('carrot_web_logs', '')
        for runtime in self.hass.data.get('carrot_ha', {}).values():
            if isinstance(runtime, dict) and 'entry' in runtime and runtime.get('log_page_sessions', {}).get(key, 0) > time.monotonic():
                return runtime
        # Not 401: HA counts that as a failed login, and an expired page would then warn or block the user.
        raise web.HTTPForbidden()

    async def get(self, request, tail):
        runtime = self.runtime(request)
        parts, job, source = tail.split('/'), self.hass.async_add_executor_job, None
        private = {'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer'}
        try:
            offset = max(0, min(100000, int(request.query.get('offset', 0))))
            limit = max(1, min(2000, int(request.query.get('limit', 40))))
            order = request.query.get('order')
            async with runtime.setdefault('replay_lock', asyncio.Lock()):
                store = await store_for(self.hass, runtime)
                if parts == ['routes']:
                    value = await job(routes, store, offset, limit, order or 'desc')
                elif len(parts) == 3 and parts[0] == 'routes' and parts[2] == 'segments':
                    value = await job(segments, store, parts[1], offset, limit, order or 'asc')
                elif parts == ['recent']:
                    value = {'segment': runtime.get('log_page_recent', '')}
                elif parts[0] == 'segments' and parts[2:] in (['sources'], ['sources', 'qlog']):
                    store.file(parts[1], 'hud.json.gz')
                    value = None
                elif (len(parts) == 2 and parts[0] == 'thumbnail') or (parts[0] == 'segments' and parts[2:] in (['video'], ['sources', 'video'])):
                    source = store.file(parts[1], 'qcamera.mp4')
                else:
                    raise web.HTTPNotFound()
            if parts[0] == 'segments' and parts[2:] in (['sources'], ['sources', 'qlog']):
                # Making a log takes a moment: one at a time, without holding up the car's upload or the replay page.
                async with runtime.setdefault('log_page_lock', asyncio.Lock()):
                    if len(parts) == 3:
                        value = await job(sources, store, parts[1], LOGS)
                    else:
                        source = await job(drive_log, store, parts[1], LOGS)
            if source is None:
                return web.json_response(value, headers=NO_STORE)
            if parts[0] == 'thumbnail':
                pictures = runtime.setdefault('log_page_pictures', Thumbnails())
                return web.FileResponse(await pictures.get(source), headers={**private, 'Content-Type': 'image/jpeg'})
            return web.FileResponse(source, headers={**private, 'Content-Type': 'application/octet-stream' if source.suffix != '.mp4' else 'video/mp4'})
        except (KeyError, FileNotFoundError):
            raise web.HTTPNotFound() from None
        except ValueError:
            raise web.HTTPBadRequest() from None
        except OSError:
            raise web.HTTPServiceUnavailable() from None

    async def patch(self, request, tail):
        runtime = self.runtime(request)
        if tail != 'recent':
            raise web.HTTPNotFound()
        if request.content_type != 'application/json' or (request.content_length or 0) > 1024:
            raise web.HTTPBadRequest()
        try:
            segment = segment_name((await request.json()).get('segment'))
        except (ValueError, AttributeError):
            raise web.HTTPBadRequest() from None
        runtime['log_page_recent'] = segment
        return web.json_response({'segment': segment}, headers=NO_STORE)


def register(hass):
    for view in (SessionView, PageView):
        hass.http.register_view(view(hass))
