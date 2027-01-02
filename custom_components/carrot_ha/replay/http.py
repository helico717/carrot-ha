"""Device upload and signed-in dashboard access for drive replays."""
import asyncio
import hashlib
import hmac
import logging
import math
from pathlib import Path

from aiohttp import web
from homeassistant.components.http import HomeAssistantView

from .policy import load, save
from .store import CHUNK, KEEP_DAYS, ReplayStore

_LOGGER = logging.getLogger(__name__)
ROOT = '/media/carrot_ha/replay'
NO_STORE = {'Cache-Control': 'no-store'}


def upload_token(terminal_token):
    return hmac.new(terminal_token.encode(), b'carrot-driving-logs-v1', hashlib.sha256).hexdigest()


def runtime_for(hass, entry_id):
    runtime = hass.data.get('carrot_ha', {}).get(entry_id)
    if not isinstance(runtime, dict) or 'entry' not in runtime:
        raise web.HTTPNotFound()
    return runtime


def policy_path(hass, runtime):
    return Path(hass.config.path('carrot_ha', 'replay', runtime['entry'].entry_id + '.json'))


async def policy_for(hass, runtime):
    """Off until the switch is turned on."""
    if 'replay_policy' not in runtime:
        runtime['replay_policy'] = await hass.async_add_executor_job(load, policy_path(hass, runtime))
    return runtime['replay_policy']


async def set_enabled(hass, runtime, enabled):
    import time
    import uuid
    async with runtime.setdefault('replay_lock', asyncio.Lock()):
        if (await policy_for(hass, runtime))['enabled'] != enabled:
            policy = {'enabled': enabled, 'generation': uuid.uuid4().hex, 'since': time.time() if enabled else None}
            await hass.async_add_executor_job(save, policy_path(hass, runtime), policy)
            runtime['replay_policy'] = policy


async def store_for(hass, runtime):
    """Call with replay_lock held."""
    if 'replay_store' not in runtime:
        runtime['replay_store'] = await hass.async_add_executor_job(ReplayStore, Path(runtime.get('replay_root', ROOT)) / runtime['entry'].entry_id)
    return runtime['replay_store']


class ReplayDeviceView(HomeAssistantView):
    url = '/api/carrot_ha/v1/replay_upload/{device_id}/{action}'
    extra_urls = ['/api/carrot_ha/v1/replay_upload/{device_id}/{action}/{segment}/{filename}']
    name = 'api:carrot_ha:replay_upload'
    requires_auth = False  # a credential made from the terminal key

    def __init__(self, hass):
        self.hass = hass

    def runtime(self, request, device_id):
        for runtime in self.hass.data.get('carrot_ha', {}).values():
            if isinstance(runtime, dict) and 'entry' in runtime and runtime['entry'].data['device_id'] == device_id:
                options = runtime['entry'].options
                token = options.get('terminal_token', '')
                if (options.get('terminal_enabled') and len(token) >= 32 and
                        hmac.compare_digest(request.headers.get('Authorization', '').encode(), ('Bearer ' + upload_token(token)).encode())):
                    return runtime
        raise web.HTTPUnauthorized()

    async def post(self, request, device_id, action, segment=None, filename=None):
        runtime = self.runtime(request, device_id)
        if action not in ('state', 'check', 'commit') or segment is not None:
            raise web.HTTPNotFound()
        if request.content_length is None or request.content_length > 128 * 1024:
            raise web.HTTPRequestEntityTooLarge(max_size=128 * 1024, actual_size=request.content_length or 0)
        try:
            data = await request.json()
        except ValueError:
            raise web.HTTPBadRequest() from None
        if not isinstance(data, dict):
            raise web.HTTPBadRequest()
        async with runtime.setdefault('replay_lock', asyncio.Lock()):
            policy = await policy_for(self.hass, runtime)
            try:
                if action == 'state':
                    store = await store_for(self.hass, runtime)
                    runtime['replay_device'] = await self.hass.async_add_executor_job(store.report, data)
                    return web.json_response(policy, headers=NO_STORE)
                if not policy['enabled']:
                    raise web.HTTPForbidden(text='Replay transfer is off')
                store = await store_for(self.hass, runtime)
                if action == 'check':
                    return web.json_response({'missing': store.missing(data.get('segments'))}, headers=NO_STORE)
                value = await self.hass.async_add_executor_job(store.commit, data)
            except (ValueError, KeyError, TypeError, FileNotFoundError):
                raise web.HTTPConflict(text='Replay segment rejected') from None
            except OSError:
                _LOGGER.warning('Replay storage failed', exc_info=True)
                raise web.HTTPInsufficientStorage() from None
        return web.json_response(value, headers=NO_STORE)

    async def put(self, request, device_id, action, segment=None, filename=None):
        runtime = self.runtime(request, device_id)
        if action != 'chunk' or not segment or not filename:
            raise web.HTTPNotFound()
        if not (await policy_for(self.hass, runtime))['enabled']:
            raise web.HTTPForbidden(text='Replay transfer is off')
        if request.content_length is None or not 0 < request.content_length <= CHUNK:
            raise web.HTTPRequestEntityTooLarge(max_size=CHUNK, actual_size=request.content_length or 0)
        try:
            offset = int(request.headers.get('X-Upload-Offset', ''))
            if offset < 0:
                raise ValueError
        except ValueError:
            raise web.HTTPBadRequest() from None
        data = await request.read()
        async with runtime.setdefault('replay_lock', asyncio.Lock()):
            store = await store_for(self.hass, runtime)
            try:
                return web.json_response(await self.hass.async_add_executor_job(store.chunk, segment, filename, offset, data))
            except ValueError:
                raise web.HTTPConflict(text='Replay file rejected') from None
            except OSError:
                _LOGGER.warning('Replay storage failed', exc_info=True)
                raise web.HTTPInsufficientStorage() from None


class ReplayView(HomeAssistantView):
    """index, drive?from=&to= (ms), and file/<segment>/<name>. Video tags use a signed path."""
    url = '/api/carrot_ha/v1/replay/{entry_id}/{action}'
    extra_urls = ['/api/carrot_ha/v1/replay/{entry_id}/{action}/{segment}/{filename}']
    name = 'api:carrot_ha:replay'
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id, action, segment=None, filename=None):
        runtime = runtime_for(self.hass, entry_id)
        try:
            async with runtime.setdefault('replay_lock', asyncio.Lock()):
                store = await store_for(self.hass, runtime)
                if action == 'index' and segment is None:
                    policy = await policy_for(self.hass, runtime)
                    listing = await self.hass.async_add_executor_job(store.listing)  # also deletes drives that are too old
                    return web.json_response({'segments': listing, 'enabled': policy['enabled'], 'device': runtime.get('replay_device'),
                                              'keep_days': KEEP_DAYS, 'bytes': sum(row[4] for row in store.index.values())}, headers=NO_STORE)
                if action == 'drive' and segment is None:
                    start, end = (float(request.query.get(key, 'nan')) for key in ('from', 'to'))
                    if not (math.isfinite(start) and math.isfinite(end) and 0 < end - start <= 48 * 3600 * 1000):
                        raise web.HTTPBadRequest()
                    return web.json_response(await self.hass.async_add_executor_job(store.drive, start, end), headers=NO_STORE)
                if action != 'file' or segment is None:
                    raise web.HTTPNotFound()
                path = store.file(segment, filename)
            headers = {'Cache-Control': 'private, max-age=86400', 'Referrer-Policy': 'no-referrer'}
            if filename.endswith('.gz'):
                body = await self.hass.async_add_executor_job(path.read_bytes)
                return web.Response(body=body, content_type='application/json', headers={**headers, 'Content-Encoding': 'gzip'})
            return web.FileResponse(path, headers={**headers, 'Content-Type': 'video/mp4'})
        except (KeyError, ValueError, FileNotFoundError):
            raise web.HTTPNotFound() from None
        except OSError:
            _LOGGER.warning('Replay storage failed', exc_info=True)
            raise web.HTTPServiceUnavailable() from None

    async def post(self, request, entry_id, action, segment=None, filename=None):
        """The transfer switch of the log card; the switch entity shows the same setting."""
        runtime = runtime_for(self.hass, entry_id)
        if action != 'policy' or segment is not None:
            raise web.HTTPNotFound()
        if not request['hass_user'].is_admin:
            raise web.HTTPForbidden()
        if request.content_length is None or request.content_length > 1024:
            raise web.HTTPBadRequest()
        try:
            enabled = (await request.json()).get('enabled')
        except (ValueError, AttributeError):
            raise web.HTTPBadRequest() from None
        if type(enabled) is not bool:
            raise web.HTTPBadRequest()
        await set_enabled(self.hass, runtime, enabled)
        from homeassistant.helpers.dispatcher import async_dispatcher_send
        async_dispatcher_send(self.hass, 'carrot_ha' + entry_id)
        return web.json_response({'enabled': enabled}, headers=NO_STORE)


class RetiredUploadView(HomeAssistantView):
    """The detailed log transfer is gone. Device software that still asks for its switch is told it is off, so it stays quiet."""
    url = '/api/carrot_ha/v1/driving_logs_upload/{device_id}/state'
    name = 'api:carrot_ha:driving_logs_upload_retired'
    requires_auth = False  # answers the same to everyone and reads nothing

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, device_id):
        return web.json_response({'transfer': {'enabled': False, 'generation': 'disabled', 'since': None}, 'floor': 0, 'complete': {}}, headers=NO_STORE)


def register(hass):
    for view in (ReplayDeviceView, ReplayView, RetiredUploadView):
        hass.http.register_view(view(hass))
