"""HTTP views and runtime hook for the parking memo (see parking_memo.py)."""
from __future__ import annotations

import logging

from aiohttp import web
from homeassistant.components.http import HomeAssistantView
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .parking_memo import MAX_PHOTO_BYTES, ParkingMemo

_LOGGER = logging.getLogger(__name__)
DOMAIN = 'carrot_ha'


def _position(runtime):
    """Where the memo is written: the parking position, else the last GPS position."""
    from .vehicle import values
    v = values(runtime)
    lat, lon = v.get('parking_latitude'), v.get('parking_longitude')
    if lat is None or lon is None:
        lat, lon = v.get('latitude'), v.get('longitude')
    return lat, lon


async def async_setup_memo(hass, entry, runtime):
    memo = await hass.async_add_executor_job(ParkingMemo, hass.config.path('carrot_ha', 'parking-memo', entry.entry_id))
    runtime['parking_memo'] = memo
    state = {'clearing': False}

    async def clear():
        try:
            await hass.async_add_executor_job(memo.clear)
            _LOGGER.info('Parking memo removed: the vehicle left the parking spot')
        except OSError:
            _LOGGER.warning('Parking memo could not be removed', exc_info=True)
        finally:
            state['clearing'] = False

    @callback
    def check(*_):
        # Every vehicle update: remove the memo once the car is beyond the distance limit.
        if not memo.active or state['clearing']:
            return
        from .vehicle import values
        v = values(runtime)
        if memo.should_clear(v.get('latitude'), v.get('longitude')):
            state['clearing'] = True
            hass.async_create_task(clear())

    entry.async_on_unload(async_dispatcher_connect(hass, DOMAIN + entry.entry_id, check))
    check()


def _runtime(hass, request, entry_id):
    user = request.get('hass_user')
    if not user or not user.is_admin:
        raise web.HTTPForbidden()
    runtime = hass.data.get(DOMAIN, {}).get(entry_id)
    if not isinstance(runtime, dict) or runtime.get('parking_memo') is None:
        raise web.HTTPNotFound()
    return runtime


_HEADERS = {'Cache-Control': 'no-store'}


class ParkingMemoView(HomeAssistantView):
    url = '/api/carrot_ha/v1/parking_memo/{entry_id}'
    name = 'api:carrot_ha:parking_memo'
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id):
        runtime = _runtime(self.hass, request, entry_id)
        return web.json_response({'memo': runtime['parking_memo'].public()}, headers=_HEADERS)

    async def post(self, request, entry_id):
        runtime = _runtime(self.hass, request, entry_id)
        try:
            body = await request.json()
            text = body.get('text', '') if isinstance(body, dict) else ''
            if not isinstance(text, str):
                raise ValueError
        except ValueError:
            return web.json_response({'error': 'invalid_memo'}, status=400)
        lat, lon = _position(runtime)
        memo = await self.hass.async_add_executor_job(runtime['parking_memo'].set_text, text, lat, lon)
        return web.json_response({'memo': memo}, headers=_HEADERS)

    async def delete(self, request, entry_id):
        runtime = _runtime(self.hass, request, entry_id)
        await self.hass.async_add_executor_job(runtime['parking_memo'].clear)
        return web.json_response({'memo': None}, headers=_HEADERS)


class ParkingMemoPhotoUpload(HomeAssistantView):
    url = '/api/carrot_ha/v1/parking_memo/{entry_id}/photos'
    name = 'api:carrot_ha:parking_memo_photos'
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        runtime = _runtime(self.hass, request, entry_id)
        try:
            reader = await request.multipart()
            content = None
            async for part in reader:
                if part.name != 'file':
                    raise ValueError('photo_field')
                chunks, size = [], 0
                while chunk := await part.read_chunk():
                    size += len(chunk)
                    if size > MAX_PHOTO_BYTES:
                        raise ValueError('photo_size')
                    chunks.append(chunk)
                content = b''.join(chunks)
            if not content:
                raise ValueError('photo_missing')
            lat, lon = _position(runtime)
            memo = await self.hass.async_add_executor_job(runtime['parking_memo'].add_photo, content, lat, lon)
            return web.json_response({'memo': memo}, headers=_HEADERS)
        except ValueError as err:
            return web.json_response({'error': str(err) or 'invalid_photo'}, status=400)
        except OSError:
            _LOGGER.warning('Parking memo photo could not be saved', exc_info=True)
            return web.json_response({'error': 'photo_save_failed'}, status=500)


class ParkingMemoPhoto(HomeAssistantView):
    url = '/api/carrot_ha/v1/parking_memo/{entry_id}/photos/{photo_id}'
    name = 'api:carrot_ha:parking_memo_photo'
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id, photo_id):
        runtime = _runtime(self.hass, request, entry_id)
        try:
            content, mime = await self.hass.async_add_executor_job(runtime['parking_memo'].load_photo, photo_id)
        except (FileNotFoundError, KeyError):
            raise web.HTTPNotFound()
        return web.Response(body=content, content_type=mime,
                            headers={'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'})

    async def delete(self, request, entry_id, photo_id):
        runtime = _runtime(self.hass, request, entry_id)
        try:
            memo = await self.hass.async_add_executor_job(runtime['parking_memo'].delete_photo, photo_id)
        except FileNotFoundError:
            raise web.HTTPNotFound()
        return web.json_response({'memo': memo}, headers=_HEADERS)


def register(hass):
    hass.http.register_view(ParkingMemoView(hass))
    hass.http.register_view(ParkingMemoPhotoUpload(hass))
    hass.http.register_view(ParkingMemoPhoto(hass))
