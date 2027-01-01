"""Authenticated Home Assistant HTTP views for parked camera NVR recording."""
from __future__ import annotations

import logging
from pathlib import Path
import zipfile

from aiohttp import web
from homeassistant.components.http import HomeAssistantView

from . import parking_storage

_LOGGER = logging.getLogger(__name__)


def _resolve_recorder(hass, entry_id: str):
    runtimes = hass.data.get("carrot_ha", {})
    runtime = runtimes.get(entry_id)
    if isinstance(runtime, dict) and runtime.get("parking_recorder") is not None:
        return runtime["parking_recorder"]
    for item in runtimes.values():
        if isinstance(item, dict) and item.get("entry") and item["entry"].data.get("device_id") == entry_id:
            if item.get("parking_recorder") is not None:
                return item["parking_recorder"]
    raise web.HTTPNotFound(text="Parking recorder not available for this entry")


class ParkingRecordingsStateView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}"
    name = "api:carrot_ha:parking_recordings_state"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        return web.json_response(recorder.get_state())


class ParkingRecordingsStartView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/start"
    name = "api:carrot_ha:parking_recordings_start"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        preset_seconds = None
        if request.can_read_body:
            try:
                body = await request.json()
                if isinstance(body, dict) and "preset_seconds" in body:
                    preset_seconds = int(body["preset_seconds"])
            except Exception:
                pass
        try:
            state = await recorder.start(preset_seconds=preset_seconds)
            return web.json_response(state)
        except (RuntimeError, ValueError, OSError) as err:
            return web.json_response({"error": str(err)}, status=400)


class ParkingRecordingsStopView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/stop"
    name = "api:carrot_ha:parking_recordings_stop"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        state = await recorder.stop("manual")
        return web.json_response(state)


class ParkingRecordingsSettingsView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/settings"
    name = "api:carrot_ha:parking_recordings_settings"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        try:
            body = await request.json()
            settings = await self.hass.async_add_executor_job(recorder.update_settings, body)
            return web.json_response({"settings": settings, "state": recorder.get_state()})
        except (ValueError, OSError) as err:
            return web.json_response({"error": str(err)}, status=400)


class ParkingRecordingClipView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/clips/{clip_id}"
    name = "api:carrot_ha:parking_recordings_clip"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def delete(self, request, entry_id, clip_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        try:
            await self.hass.async_add_executor_job(recorder.delete_clip, clip_id)
            return web.json_response(recorder.get_state())
        except FileNotFoundError as err:
            return web.json_response({"error": str(err)}, status=404)
        except (PermissionError, RuntimeError, ValueError) as err:
            return web.json_response({"error": str(err)}, status=400)


class ParkingRecordingLockView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/clips/{clip_id}/lock"
    name = "api:carrot_ha:parking_recordings_clip_lock"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id, clip_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        locked = None
        if request.can_read_body:
            try:
                body = await request.json()
                if isinstance(body, dict) and "locked" in body:
                    locked = bool(body["locked"])
            except Exception:
                pass
        try:
            result = await self.hass.async_add_executor_job(recorder.toggle_lock, clip_id, locked)
            return web.json_response(result)
        except FileNotFoundError as err:
            return web.json_response({"error": str(err)}, status=404)
        except ValueError as err:
            return web.json_response({"error": str(err)}, status=400)


class ParkingRecordingMediaView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/clips/{clip_id}/media/{camera}/{part_index}"
    name = "api:carrot_ha:parking_recordings_media"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id, clip_id, camera, part_index):
        recorder = _resolve_recorder(self.hass, entry_id)
        try:
            idx = int(part_index)
            path = recorder.resolve_segment_file(clip_id, camera, idx)
        except (ValueError, FileNotFoundError):
            raise web.HTTPNotFound()
        return web.FileResponse(path, headers={"Content-Type": "video/mp4", "Cache-Control": "private, max-age=3600"})


class ParkingRecordingThumbnailView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/clips/{clip_id}/thumbnail"
    name = "api:carrot_ha:parking_recordings_thumbnail"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id, clip_id):
        recorder = _resolve_recorder(self.hass, entry_id)
        try:
            path = await recorder.ensure_thumbnail(clip_id)
        except (ValueError, FileNotFoundError, OSError):
            raise web.HTTPNotFound()
        return web.FileResponse(path, headers={"Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400"})


class ParkingRecordingDownloadView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/clips/{clip_id}/download/{camera}"
    name = "api:carrot_ha:parking_recordings_download"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id, clip_id, camera):
        recorder = _resolve_recorder(self.hass, entry_id)
        try:
            files = recorder.list_camera_files(clip_id, camera)
        except (ValueError, FileNotFoundError):
            raise web.HTTPNotFound()

        if len(files) == 1:
            filename = f"{clip_id}_{camera}.mp4"
            return web.FileResponse(
                files[0],
                headers={
                    "Content-Type": "video/mp4",
                    "Content-Disposition": f'attachment; filename="{filename}"',
                },
            )

        # Hours of video are several GB: they pass through in small pieces and are never held in memory.
        response = web.StreamResponse(headers={
            "Content-Type": "application/zip",
            "Content-Disposition": f'attachment; filename="{clip_id}_{camera}.zip"',
        })
        await response.prepare(request)
        chunks = _zip_chunks(files)
        try:
            while chunk := await self.hass.async_add_executor_job(next, chunks, None):
                await response.write(chunk)
        finally:
            await self.hass.async_add_executor_job(chunks.close)
        await response.write_eof()
        return response


class _ZipSink:
    """What zipfile has written and nobody has taken yet."""

    def __init__(self):
        self.data = bytearray()

    def write(self, data):
        self.data += data
        return len(data)

    def flush(self):
        pass

    def take(self):
        data, self.data = bytes(self.data), bytearray()
        return data


def _zip_chunks(files: list[Path], size: int = 1024 * 1024):
    """An uncompressed ZIP of the files, a piece at a time."""
    sink = _ZipSink()
    with zipfile.ZipFile(sink, mode="w", compression=zipfile.ZIP_STORED) as archive:
        for path in files:
            with path.open("rb") as source, archive.open(zipfile.ZipInfo.from_file(path, path.name), "w", force_zip64=True) as target:
                while data := source.read(size):
                    target.write(data)
                    yield sink.take()
    yield sink.take()


def _require_admin(request) -> None:
    user = request.get("hass_user")
    if user is None or not user.is_admin:
        raise web.HTTPForbidden(text="Administrator access required")


class ParkingStorageRootsView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/storage/roots"
    name = "api:carrot_ha:parking_recordings_storage_roots"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id):
        _require_admin(request)
        _resolve_recorder(self.hass, entry_id)
        try:
            result = await self.hass.async_add_executor_job(parking_storage.roots, request.query.get("target", "local"))
        except (ValueError, OSError) as err:
            return web.json_response({"error": str(err)}, status=400)
        return web.json_response({"roots": result})


class ParkingStorageBrowseView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/storage/browse"
    name = "api:carrot_ha:parking_recordings_storage_browse"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id):
        _require_admin(request)
        _resolve_recorder(self.hass, entry_id)
        try:
            result = await self.hass.async_add_executor_job(
                parking_storage.browse, request.query.get("target", "local"), request.query.get("path", ""))
        except (ValueError, OSError) as err:
            return web.json_response({"error": str(err) if isinstance(err, ValueError) else "폴더를 읽지 못했습니다."}, status=400)
        return web.json_response(result)


class ParkingStorageMkdirView(HomeAssistantView):
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/storage/mkdir"
    name = "api:carrot_ha:parking_recordings_storage_mkdir"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        _require_admin(request)
        _resolve_recorder(self.hass, entry_id)
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("잘못된 요청입니다.")
            result = await self.hass.async_add_executor_job(
                parking_storage.mkdir, body.get("target", "local"), body.get("path", ""), body.get("name", ""))
        except ValueError as err:
            return web.json_response({"error": str(err)}, status=400)
        except OSError:
            return web.json_response({"error": "폴더를 만들지 못했습니다."}, status=400)
        return web.json_response(result)


class ParkingStorageDiscoverView(HomeAssistantView):
    """NAS discovery and mounting are not built yet; the explorer hides that section."""
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/storage/discover"
    name = "api:carrot_ha:parking_recordings_storage_discover"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, entry_id):
        return web.json_response({"found": [], "supported": False})


class ParkingRecordingsMoveView(HomeAssistantView):
    """Move ended clips into the current save folder (copy, verify, switch, remove the original)."""
    url = "/api/carrot_ha/v1/parking_recordings/{entry_id}/move"
    name = "api:carrot_ha:parking_recordings_move"
    requires_auth = True

    def __init__(self, hass):
        self.hass = hass

    async def post(self, request, entry_id):
        _require_admin(request)
        recorder = _resolve_recorder(self.hass, entry_id)
        try:
            body = await request.json()
            action = body.get("action", "start") if isinstance(body, dict) else "start"
            if action == "cancel":
                return web.json_response(recorder.cancel_move())
            if action == "dismiss":
                return web.json_response(recorder.dismiss_move())
            return web.json_response(recorder.start_move(body.get("clip_ids") if isinstance(body, dict) else None))
        except FileNotFoundError as err:
            return web.json_response({"error": str(err)}, status=404)
        except (RuntimeError, ValueError, OSError) as err:
            return web.json_response({"error": str(err)}, status=400)


def register_parking_recorder_views(hass) -> None:
    hass.http.register_view(ParkingRecordingsStateView(hass))
    hass.http.register_view(ParkingRecordingsStartView(hass))
    hass.http.register_view(ParkingRecordingsStopView(hass))
    hass.http.register_view(ParkingRecordingsSettingsView(hass))
    hass.http.register_view(ParkingRecordingClipView(hass))
    hass.http.register_view(ParkingRecordingLockView(hass))
    hass.http.register_view(ParkingRecordingMediaView(hass))
    hass.http.register_view(ParkingRecordingThumbnailView(hass))
    hass.http.register_view(ParkingRecordingDownloadView(hass))
    hass.http.register_view(ParkingStorageRootsView(hass))
    hass.http.register_view(ParkingStorageBrowseView(hass))
    hass.http.register_view(ParkingStorageMkdirView(hass))
    hass.http.register_view(ParkingStorageDiscoverView(hass))
    hass.http.register_view(ParkingRecordingsMoveView(hass))
