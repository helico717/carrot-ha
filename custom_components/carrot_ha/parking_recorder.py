"""Crash-proof HA-side parked camera recorder (5-min rolling fMP4 chunks).

Subscribes directly to CameraRelay.session (`wide` + `driver`) without writing
anything to Comma storage. Internally rolls over every 5 minutes into
keyframe-flushed fMP4 files so sudden Comma power-off, LTE drops, or HA restarts
never corrupt prior footage or the last flushed GOP (~1-2 seconds before stop).
"""
from __future__ import annotations

import asyncio
from contextlib import suppress
from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import time

from .camera_session import (
    FRAME_DRIVER,
    FRAME_WIDE,
    HEADER_SIZE,
    MAX_RECORDING_SECONDS,
    decode_frame_header,
)
from .fmp4_muxer import Fmp4Writer
from . import parking_storage

_LOGGER = logging.getLogger(__name__)

CHUNK_DURATION_SECONDS = 300        # Internal 5-minute rollover
RECONNECT_GRACE_SECONDS = 180       # Wait 3 min on disconnect before marking poweroff
DEFAULT_PRESET_SECONDS = 72000      # Manual stop up to 20h safety cap
MIN_PRESET_SECONDS = 1800           # 30 minutes
CLIP_ID_RE = re.compile(r"^rec_[0-9]{8}_[0-9]{6}(?:_[0-9]+)?$")
DEFAULT_LOCAL_DIR = "/media/carrot_ha/parking_recordings"
THUMBNAIL_NAME = "thumb.jpg"
THUMBNAIL_WIDTH = 320
THUMBNAIL_TIMEOUT_SECONDS = 20
THUMBNAIL_CONCURRENCY = 2
MOVE_CHUNK_BYTES = 4 * 1024 * 1024
MOVE_SUFFIX = ".moving"


class _MoveCancelled(Exception):
    """The user cancelled a clip move."""


def _atomic_write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))
        handle.flush()
        os.fsync(handle.fileno())
    tmp.replace(path)


def validate_nas_path(value: str) -> Path:
    """Validate a NAS mount path under /media or /share (no traversal or symlinks)."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError("NAS 경로를 입력하세요.")
    raw = value.strip()
    posix = PurePosixPath(raw)
    if not raw.startswith("/") or ".." in posix.parts:
        raise ValueError("올바른 절대 경로를 입력하세요.")
    if not any(posix.is_relative_to(root) and posix != PurePosixPath(root) for root in ("/media", "/share")):
        raise ValueError("NAS 경로는 HAOS 마운트 경로(/media 또는 /share 하위)여야 합니다.")
    path = Path(raw)
    if path.is_symlink() or (path.parent.exists() and path.parent.is_symlink()):
        raise ValueError("심볼릭 링크 경로는 사용할 수 없습니다.")
    return path


def _disk_free_info(path: Path) -> dict:
    probe = path
    while not probe.exists() and probe.parent != probe:
        probe = probe.parent
    try:
        usage = shutil.disk_usage(probe)
        return {"available": True, "free_bytes": usage.free, "total_bytes": usage.total}
    except OSError:
        return {"available": False, "free_bytes": 0, "total_bytes": 0}


class ParkingRecorder:
    """Manages manual long-duration parked recordings and clip library for one entry."""

    def __init__(
        self,
        entry_id: str,
        relay,
        config_dir: str | Path,
        *,
        default_local_root: str | Path = DEFAULT_LOCAL_DIR,
        clock=time.monotonic,
        wall_clock=time.time,
        chunk_seconds: int = CHUNK_DURATION_SECONDS,
        reconnect_grace_seconds: int = RECONNECT_GRACE_SECONDS,
        ffmpeg_command: list[str] | None = None,
    ):
        self.entry_id = str(entry_id)
        self.relay = relay
        self.config_dir = Path(config_dir)
        self.clock = clock
        self.wall_clock = wall_clock
        self.chunk_seconds = max(5, int(chunk_seconds))
        self.reconnect_grace_seconds = max(1, int(reconnect_grace_seconds))

        self._settings_path = self.config_dir / f"parking_recorder_settings_{self.entry_id}.json"
        self._index_path = self.config_dir / f"parking_recordings_index_{self.entry_id}.json"

        self.settings = {
            "preset_seconds": DEFAULT_PRESET_SECONDS,
            "storage_target": "local",
            "local_path": str(default_local_root),
            "nas_path": "",
            "fifo_enabled": False,
            "fifo_limit_gb": 50,
        }
        self._load_settings()
        self.clips: list[dict] = []
        self._load_and_reconcile_index()

        # Active recording runtime state
        self.status = "idle"  # 'idle' | 'recording' | 'reconnecting'
        self._lock = asyncio.Lock()
        self._task: asyncio.Task | None = None
        self._stop_requested = False
        self._active_clip: dict | None = None
        self._active_dir: Path | None = None
        self._active_started_mono: float = 0.0
        self._active_preset_seconds: int = DEFAULT_PRESET_SECONDS
        self._last_flush_mono: float = 0.0
        self._reconnect_started_mono: float = 0.0
        self._bytes_written_live: int = 0

        # Clip thumbnails (lazy, generated once per clip with ffmpeg and stored in the clip folder)
        self._ffmpeg_command = list(ffmpeg_command) if ffmpeg_command else None
        self._thumb_sem = asyncio.Semaphore(THUMBNAIL_CONCURRENCY)
        self._thumb_locks: dict[str, asyncio.Lock] = {}
        self._thumb_failed: set[str] = set()

        # Moving ended clips to the current save folder (copy, verify, switch, then remove the original)
        self._move: dict | None = None
        self._move_task: asyncio.Task | None = None
        self._move_cancel = False

    def _load_settings(self) -> None:
        if not self._settings_path.exists():
            return
        try:
            saved = json.loads(self._settings_path.read_text(encoding="utf-8"))
            if isinstance(saved, dict):
                for key in self.settings:
                    if key in saved:
                        self.settings[key] = saved[key]
        except Exception as err:
            _LOGGER.warning("Failed to load parking recorder settings: %s", err)

    def _save_settings(self) -> None:
        _atomic_write_json(self._settings_path, self.settings)

    def _load_and_reconcile_index(self) -> None:
        if not self._index_path.exists():
            self.clips = []
            return
        try:
            data = json.loads(self._index_path.read_text(encoding="utf-8"))
            items = data.get("clips", []) if isinstance(data, dict) else []
        except Exception as err:
            _LOGGER.warning("Failed to load parking recordings index: %s", err)
            items = []

        reconciled: list[dict] = []
        dirty = False
        for item in items:
            if not isinstance(item, dict) or not item.get("id"):
                dirty = True
                continue
            clip_dir = Path(item.get("root_path", "")) / item["id"]
            if not clip_dir.is_dir():
                dirty = True
                continue
            # Crash recovery: finalize any session left recording/reconnecting before HA restart
            if item.get("state") in ("recording", "reconnecting"):
                item["state"] = "ended"
                item["end_reason"] = "ha_restart"
                item["ended_at"] = item.get("ended_at") or datetime.now(timezone.utc).isoformat()
                item["segments"] = self._scan_segments(clip_dir, item.get("segments", []))
                item["size_bytes"] = self._dir_size(clip_dir)
                item["duration_s"] = round(sum(s.get("duration_s", 0.0) for s in item["segments"]), 2)
                dirty = True
            reconciled.append(item)

        self.clips = reconciled
        if dirty:
            self._save_index()
        self._cleanup_interrupted_moves()

    def _cleanup_interrupted_moves(self) -> None:
        """Tidy what a move cut short by an HA restart or crash can leave behind.

        Only folders named after a clip in the index are touched, and only in the save
        folders this recorder uses. The folder the index points at is the one kept.
        A leftover `<id>.moving` copy is always partial, so it goes. A second `<id>`
        folder elsewhere goes only when it is not larger than the indexed one (a
        finished copy whose index save was cut short, or an original whose removal
        was cut short); anything else is left for the user.
        """
        roots: set[Path] = set()
        for raw in (self.settings.get("local_path"), self.settings.get("nas_path")):
            if raw:
                roots.add(Path(raw))
        for clip in self.clips:
            if clip.get("root_path"):
                roots.add(Path(clip["root_path"]))
        for clip in self.clips:
            clip_id = clip["id"]
            home = Path(clip.get("root_path", ""))
            kept = home / clip_id
            for root in roots:
                try:
                    partial = root / (clip_id + MOVE_SUFFIX)
                    if partial.is_dir():
                        _LOGGER.info("Removing an unfinished copy of parking clip %s in %s", clip_id, root)
                        shutil.rmtree(partial, ignore_errors=True)
                    if root == home:
                        continue
                    other = root / clip_id
                    if other.is_dir() and kept.is_dir() and self._dir_size(other) <= self._dir_size(kept):
                        _LOGGER.info("Removing a leftover duplicate of parking clip %s in %s", clip_id, root)
                        shutil.rmtree(other, ignore_errors=True)
                except OSError as err:
                    _LOGGER.warning("Could not check %s for an interrupted move: %s", root, err)

    def _save_index(self) -> None:
        _atomic_write_json(self._index_path, {"version": 1, "clips": self.clips})

    @staticmethod
    def _dir_size(path: Path) -> int:
        if not path.is_dir():
            return 0
        return sum(p.stat().st_size for p in path.rglob("*") if p.is_file())

    @staticmethod
    def _scan_segments(clip_dir: Path, existing: list[dict]) -> list[dict]:
        """Verify segment files on disk during crash recovery."""
        by_idx = {s.get("index"): dict(s) for s in existing if isinstance(s, dict)}
        found_indices = set()
        for f in sorted(clip_dir.glob("part_*_*.mp4")):
            parts = f.stem.split("_")
            if len(parts) >= 3 and parts[1].isdigit():
                found_indices.add(int(parts[1]))
        result = []
        for idx in sorted(found_indices):
            wide = clip_dir / f"part_{idx:04d}_wide.mp4"
            driver = clip_dir / f"part_{idx:04d}_driver.mp4"
            w_size = wide.stat().st_size if wide.is_file() else 0
            d_size = driver.stat().st_size if driver.is_file() else 0
            if w_size == 0 and d_size == 0:
                continue
            meta = by_idx.get(idx, {})
            result.append({
                "index": idx,
                "wide_file": wide.name if w_size > 0 else None,
                "driver_file": driver.name if d_size > 0 else None,
                "size_bytes": w_size + d_size,
                "duration_s": float(meta.get("duration_s", 0.0)),
                "started_at": meta.get("started_at"),
                "ended_at": meta.get("ended_at"),
            })
        return result

    def active_storage_root(self) -> Path:
        if self.settings.get("storage_target") == "nas" and self.settings.get("nas_path"):
            return validate_nas_path(self.settings["nas_path"])
        return Path(self.settings.get("local_path") or DEFAULT_LOCAL_DIR)

    def update_settings(self, payload: dict) -> dict:
        if not isinstance(payload, dict):
            raise ValueError("Invalid settings payload")
        if "preset_seconds" in payload:
            val = payload["preset_seconds"]
            if isinstance(val, bool) or not isinstance(val, int) or not MIN_PRESET_SECONDS <= val <= MAX_RECORDING_SECONDS:
                raise ValueError(f"녹화 시간 상한은 {MIN_PRESET_SECONDS}~{MAX_RECORDING_SECONDS}초 범위여야 합니다.")
            self.settings["preset_seconds"] = val
        if "storage_target" in payload:
            target = payload["storage_target"]
            if target not in ("local", "nas"):
                raise ValueError("저장 위치는 local 또는 nas여야 합니다.")
            self.settings["storage_target"] = target
        if "nas_path" in payload:
            raw = str(payload["nas_path"] or "").strip()
            if raw:
                nas = validate_nas_path(raw)
                nas.mkdir(parents=True, exist_ok=True)
                self.settings["nas_path"] = str(nas)
            else:
                self.settings["nas_path"] = ""
        if "local_path" in payload and payload["local_path"]:
            lp = Path(str(payload["local_path"]).strip())
            if not lp.is_absolute() or ".." in lp.parts:
                raise ValueError("올바른 로컬 경로를 입력하세요.")
            self.settings["local_path"] = str(lp)
        if "fifo_enabled" in payload:
            self.settings["fifo_enabled"] = bool(payload["fifo_enabled"])
        if "fifo_limit_gb" in payload:
            gb = payload["fifo_limit_gb"]
            if isinstance(gb, bool) or not isinstance(gb, (int, float)) or not 1 <= gb <= 10000:
                raise ValueError("FIFO 용량 상한은 1~10,000 GB 범위여야 합니다.")
            self.settings["fifo_limit_gb"] = int(gb)
        self._save_settings()
        return dict(self.settings)

    @staticmethod
    def _storage_kind(root, mounts: list[str] | None = None) -> str:
        """'nas' when the folder sits on a network share HA mounted, else 'local'."""
        if mounts is None:
            mounts = [m["path"] for m in parking_storage.network_mounts()]
        pp = PurePosixPath(str(root))
        return "nas" if any(pp == PurePosixPath(m) or pp.is_relative_to(m) for m in mounts) else "local"

    def _move_state(self) -> dict | None:
        if not self._move:
            return None
        return {**self._move, "queue": list(self._move.get("queue", []))}

    def get_state(self) -> dict:
        mounts = [m["path"] for m in parking_storage.network_mounts()]
        current_root = str(self.active_storage_root())
        local_root = Path(self.settings.get("local_path") or DEFAULT_LOCAL_DIR)
        nas_raw = self.settings.get("nas_path") or ""
        nas_info = {"available": False, "free_bytes": 0, "total_bytes": 0}
        if nas_raw:
            try:
                nas_info = _disk_free_info(validate_nas_path(nas_raw))
            except ValueError:
                pass

        now_mono = self.clock()
        elapsed_s = 0
        last_flush_ago_s = None
        reconnect_elapsed_s = 0
        if self.status in ("recording", "reconnecting") and self._active_clip:
            elapsed_s = max(0, int(now_mono - self._active_started_mono))
            if self._last_flush_mono > 0:
                last_flush_ago_s = max(0, int(now_mono - self._last_flush_mono))
            if self.status == "reconnecting" and self._reconnect_started_mono > 0:
                reconnect_elapsed_s = max(0, int(now_mono - self._reconnect_started_mono))

        return {
            "status": self.status,
            "camera_ready": bool(self.relay and self.relay.ready),
            "active_session": {
                "id": self._active_clip["id"],
                "elapsed_s": elapsed_s,
                "preset_seconds": self._active_preset_seconds,
                "size_bytes": self._bytes_written_live,
                "last_flush_ago_s": last_flush_ago_s,
                "reconnect_elapsed_s": reconnect_elapsed_s,
                "gaps": len(self._active_clip.get("gaps", [])),
            } if self._active_clip and self.status != "idle" else None,
            "settings": dict(self.settings),
            "current_root": current_root,
            "move": self._move_state(),
            "storage": {
                "local": _disk_free_info(local_root),
                "nas": nas_info,
            },
            "clips": [
                {
                    "id": c["id"],
                    "started_at": c.get("started_at"),
                    "ended_at": c.get("ended_at"),
                    "duration_s": round(float(c.get("duration_s", 0.0)), 1),
                    "size_bytes": int(c.get("size_bytes", 0)),
                    "storage": self._storage_kind(c.get("root_path", ""), mounts),
                    "root_path": c.get("root_path", ""),
                    "end_reason": c.get("end_reason", "manual"),
                    "locked": bool(c.get("locked", False)),
                    "gaps": c.get("gaps", []),
                    "segments": [
                        {
                            "index": s["index"],
                            "duration_s": round(float(s.get("duration_s", 0.0)), 2),
                            "has_wide": bool(s.get("wide_file")),
                            "has_driver": bool(s.get("driver_file")),
                        }
                        for s in c.get("segments", [])
                    ],
                }
                for c in self.clips
                if c.get("state") == "ended"
            ],
        }

    async def start(self, *, preset_seconds: int | None = None) -> dict:
        async with self._lock:
            if self.status != "idle":
                raise RuntimeError("이미 주차 녹화가 진행 중입니다.")
            if not self.relay or not self.relay.ready:
                raise RuntimeError("콤마 주차 카메라가 대기 상태(주차/충전)가 아닙니다.")

            target_seconds = int(preset_seconds or self.settings.get("preset_seconds") or DEFAULT_PRESET_SECONDS)
            target_seconds = max(MIN_PRESET_SECONDS, min(target_seconds, MAX_RECORDING_SECONDS))

            storage_root = self.active_storage_root()
            storage_root.mkdir(parents=True, exist_ok=True)

            now_dt = datetime.fromtimestamp(self.wall_clock(), tz=timezone.utc)
            clip_id = now_dt.strftime("rec_%Y%m%d_%H%M%S")
            if any(c["id"] == clip_id for c in self.clips):
                clip_id = f"{clip_id}_{int(self.wall_clock()) % 1000}"

            clip_dir = storage_root / clip_id
            clip_dir.mkdir(parents=True, exist_ok=True)

            clip = {
                "id": clip_id,
                "state": "recording",
                "started_at": now_dt.isoformat(),
                "ended_at": None,
                "duration_s": 0.0,
                "size_bytes": 0,
                "storage": self._storage_kind(storage_root),
                "root_path": str(storage_root),
                "end_reason": None,
                "locked": False,
                "gaps": [],
                "segments": [],
            }
            self.clips.insert(0, clip)
            self._save_index()

            self._active_clip = clip
            self._active_dir = clip_dir
            self._active_started_mono = self.clock()
            self._active_preset_seconds = target_seconds
            self._last_flush_mono = self.clock()
            self._bytes_written_live = 0
            self._stop_requested = False
            self.status = "recording"

            self._task = asyncio.create_task(self._record_loop(), name=f"carrot-parking-recorder-{self.entry_id}")
            return self.get_state()

    async def stop(self, reason: str = "manual") -> dict:
        async with self._lock:
            if self.status == "idle":
                return self.get_state()
            self._stop_requested = True
            task = self._task
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
        return self.get_state()

    async def _record_loop(self) -> None:
        clip = self._active_clip
        clip_dir = self._active_dir
        assert clip is not None and clip_dir is not None

        end_reason = "manual"
        part_index = 0
        total_duration_s = 0.0
        total_bytes = 0

        try:
            while not self._stop_requested:
                remaining = int(self._active_preset_seconds - (self.clock() - self._active_started_mono))
                if remaining <= 0:
                    end_reason = "limit_reached"
                    break

                # Wait for reconnect if we dropped previously
                if not self.relay.ready:
                    self.status = "reconnecting"
                    clip["state"] = "reconnecting"
                    self._reconnect_started_mono = self.clock()
                    gap_start_offset = total_duration_s
                    self._save_index()
                    reconnected = False
                    while not self._stop_requested and (self.clock() - self._reconnect_started_mono) < self.reconnect_grace_seconds:
                        await asyncio.sleep(1.0)
                        if self.relay.ready:
                            reconnected = True
                            break
                    if self._stop_requested:
                        end_reason = "manual"
                        break
                    if not reconnected:
                        end_reason = "poweroff"
                        break
                    gap_dur = round(self.clock() - self._reconnect_started_mono, 1)
                    clip["gaps"].append({"at_s": round(gap_start_offset, 1), "duration_s": gap_dur})
                    self.status = "recording"
                    clip["state"] = "recording"
                    self._save_index()

                # Subscribe to relay (2 channels: wide + driver, with full remaining duration)
                try:
                    reader, commands = self.relay.session.subscribe(
                        "all",
                        max_seconds=max(30, remaining),
                        cameras=["wide", "driver"],
                        no_ir=True,
                    )
                    await self.relay.commands(commands)
                except (RuntimeError, ValueError):
                    await asyncio.sleep(1.0)
                    continue

                part_index += 1
                part_started_mono = self.clock()
                part_started_iso = datetime.fromtimestamp(self.wall_clock(), tz=timezone.utc).isoformat()
                wide_writer = Fmp4Writer(clip_dir / f"part_{part_index:04d}_wide.mp4")
                driver_writer = Fmp4Writer(clip_dir / f"part_{part_index:04d}_driver.mp4")

                def close_part() -> None:
                    nonlocal total_duration_s, total_bytes
                    w_bytes = wide_writer.close()
                    d_bytes = driver_writer.close()
                    part_dur = max(wide_writer.duration_seconds, driver_writer.duration_seconds)
                    if w_bytes > 0 or d_bytes > 0:
                        seg = {
                            "index": part_index,
                            "wide_file": wide_writer.path.name if w_bytes > 0 else None,
                            "driver_file": driver_writer.path.name if d_bytes > 0 else None,
                            "size_bytes": w_bytes + d_bytes,
                            "duration_s": round(part_dur, 2),
                            "started_at": part_started_iso,
                            "ended_at": datetime.fromtimestamp(self.wall_clock(), tz=timezone.utc).isoformat(),
                        }
                        clip["segments"].append(seg)
                        total_duration_s += part_dur
                        total_bytes += w_bytes + d_bytes
                        clip["duration_s"] = round(total_duration_s, 2)
                        clip["size_bytes"] = total_bytes
                        self._bytes_written_live = total_bytes
                        self._save_index()

                try:
                    while not self._stop_requested and not reader.closed:
                        if self.clock() - self._active_started_mono >= self._active_preset_seconds:
                            end_reason = "limit_reached"
                            self._stop_requested = True
                            break
                        try:
                            packet = await asyncio.wait_for(reader.queue.get(), timeout=2.0)
                        except TimeoutError:
                            continue
                        if packet is None:
                            break
                        try:
                            frame_type, _, is_key, timestamp_us, payload_size = decode_frame_header(packet)
                        except ValueError:
                            continue
                        payload = packet[HEADER_SIZE : HEADER_SIZE + payload_size]

                        # Seamless internal 5-min rollover on keyframe boundary
                        if (self.clock() - part_started_mono) >= self.chunk_seconds and is_key:
                            close_part()
                            part_index += 1
                            part_started_mono = self.clock()
                            part_started_iso = datetime.fromtimestamp(self.wall_clock(), tz=timezone.utc).isoformat()
                            wide_writer = Fmp4Writer(clip_dir / f"part_{part_index:04d}_wide.mp4")
                            driver_writer = Fmp4Writer(clip_dir / f"part_{part_index:04d}_driver.mp4")

                        flushed = False
                        if frame_type == FRAME_WIDE:
                            flushed = wide_writer.write_frame(payload, timestamp_us, is_key=is_key)
                        elif frame_type == FRAME_DRIVER:
                            flushed = driver_writer.write_frame(payload, timestamp_us, is_key=is_key)
                        if flushed:
                            self._last_flush_mono = self.clock()
                            self._bytes_written_live = total_bytes + wide_writer.bytes_written + driver_writer.bytes_written
                finally:
                    close_part()
                    await self.relay.commands(self.relay.session.unsubscribe(reader, reason="recorder_stopped"))

                # Driving safety interlock: NEVER auto-reconnect when vehicle starts driving!
                if reader.reason == "device_not_offroad":
                    end_reason = "driving"
                    break
                if self._stop_requested:
                    break
                # Otherwise (device_disconnected / device_ended), loop back to reconnect grace window!

        except asyncio.CancelledError:
            end_reason = "manual"
        finally:
            clip["state"] = "ended"
            clip["end_reason"] = end_reason
            clip["ended_at"] = datetime.fromtimestamp(self.wall_clock(), tz=timezone.utc).isoformat()
            clip["size_bytes"] = self._dir_size(clip_dir)
            clip["duration_s"] = round(sum(s.get("duration_s", 0.0) for s in clip.get("segments", [])), 2)
            # If recording stopped due to power-off, auto-lock so FIFO (if ever enabled) protects it
            if end_reason == "poweroff":
                clip["locked"] = True
            # Remove completely empty clip directories (0 bytes written)
            if not clip["segments"] and clip["size_bytes"] == 0:
                shutil.rmtree(clip_dir, ignore_errors=True)
                self.clips = [c for c in self.clips if c["id"] != clip["id"]]
            self._enforce_fifo_if_enabled()
            self._save_index()

            self.status = "idle"
            self._active_clip = None
            self._active_dir = None
            self._task = None
            self._stop_requested = False

    def _enforce_fifo_if_enabled(self) -> None:
        if not self.settings.get("fifo_enabled"):
            return
        limit_bytes = int(self.settings.get("fifo_limit_gb", 50)) * 1024 * 1024 * 1024
        ended = [c for c in self.clips if c.get("state") == "ended"]
        total = sum(int(c.get("size_bytes", 0)) for c in ended)
        # Delete oldest unlocked clips first
        for clip in reversed(ended):
            if total <= limit_bytes:
                break
            if clip.get("locked"):
                continue
            if self._move and self._move.get("state") == "running" and clip["id"] in self._move.get("queue", []):
                continue
            clip_dir = Path(clip.get("root_path", "")) / clip["id"]
            shutil.rmtree(clip_dir, ignore_errors=True)
            total -= int(clip.get("size_bytes", 0))
            self.clips = [c for c in self.clips if c["id"] != clip["id"]]

    def _find_clip(self, clip_id: str) -> dict:
        if not CLIP_ID_RE.fullmatch(str(clip_id or "")):
            raise ValueError("Invalid clip ID")
        for c in self.clips:
            if c["id"] == clip_id:
                return c
        raise FileNotFoundError("Clip not found")

    def toggle_lock(self, clip_id: str, locked: bool | None = None) -> dict:
        clip = self._find_clip(clip_id)
        clip["locked"] = (not clip.get("locked", False)) if locked is None else bool(locked)
        self._save_index()
        return {"id": clip["id"], "locked": clip["locked"]}

    def delete_clip(self, clip_id: str) -> None:
        clip = self._find_clip(clip_id)
        if clip.get("state") != "ended":
            raise RuntimeError("녹화 중인 클립은 삭제할 수 없습니다.")
        if clip.get("locked"):
            raise PermissionError("잠금된 클립입니다. 먼저 잠금을 해제하세요.")
        if self._move and self._move.get("state") == "running" and clip_id in self._move.get("queue", []):
            raise RuntimeError("옮기는 중인 영상은 삭제할 수 없습니다.")
        clip_dir = Path(clip.get("root_path", "")) / clip["id"]
        shutil.rmtree(clip_dir, ignore_errors=True)
        self.clips = [c for c in self.clips if c["id"] != clip_id]
        self._thumb_locks.pop(clip_id, None)
        self._thumb_failed.discard(clip_id)
        self._save_index()

    def resolve_segment_file(self, clip_id: str, camera: str, part_index: int) -> Path:
        if camera not in ("wide", "driver"):
            raise ValueError("Invalid camera")
        clip = self._find_clip(clip_id)
        key = "wide_file" if camera == "wide" else "driver_file"
        for seg in clip.get("segments", []):
            if seg.get("index") == part_index and seg.get(key):
                path = Path(clip["root_path"]) / clip["id"] / seg[key]
                if path.is_file():
                    return path
        raise FileNotFoundError("Segment file not found")

    def list_camera_files(self, clip_id: str, camera: str) -> list[Path]:
        if camera not in ("wide", "driver"):
            raise ValueError("Invalid camera")
        clip = self._find_clip(clip_id)
        key = "wide_file" if camera == "wide" else "driver_file"
        files: list[Path] = []
        for seg in clip.get("segments", []):
            if seg.get(key):
                path = Path(clip["root_path"]) / clip["id"] / seg[key]
                if path.is_file():
                    files.append(path)
        if not files:
            raise FileNotFoundError("No media files found for camera")
        return files

    def thumbnail_paths(self, clip_id: str) -> tuple[Path, Path | None, float]:
        """Return (thumbnail path, source video, seek seconds) for an ended clip.

        The frame is taken at the middle of the whole clip, not the start: parked
        cameras begin dark and adjust exposure during the first seconds. The front
        (wide) camera is preferred; the cabin camera is used when the front has no file.
        """
        clip = self._find_clip(clip_id)
        if clip.get("state") != "ended":
            raise FileNotFoundError("Clip is still recording")
        clip_dir = Path(clip.get("root_path", "")) / clip["id"]
        thumb = clip_dir / THUMBNAIL_NAME
        segments = sorted((s for s in clip.get("segments", []) if isinstance(s, dict)), key=lambda s: s.get("index", 0))
        spans = []
        start = 0.0
        for seg in segments:
            dur = max(0.0, float(seg.get("duration_s") or 0.0))
            spans.append((seg, start, dur))
            start += dur
        middle = start / 2
        for key in ("wide_file", "driver_file"):
            usable = [(seg, s0, dur) for seg, s0, dur in spans if seg.get(key) and (clip_dir / seg[key]).is_file()]
            if not usable:
                continue
            # The part that contains the middle, or the part whose centre is closest to it.
            seg, s0, dur = min(usable, key=lambda item: 0.0 if item[1] <= middle < item[1] + item[2] else abs(item[1] + item[2] / 2 - middle))
            local = middle - s0 if s0 <= middle < s0 + dur else dur / 2
            return thumb, clip_dir / seg[key], round(max(0.0, local), 2)
        return thumb, None, 0.0

    def _resolve_ffmpeg(self) -> list[str] | None:
        if self._ffmpeg_command:
            return list(self._ffmpeg_command)
        binary = shutil.which("ffmpeg")
        return [binary] if binary else None

    async def _run_ffmpeg_frame(self, ffmpeg: list[str], src: Path, out: Path, seek_s: float) -> bool:
        cmd = [
            *ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
            "-ss", f"{seek_s:.2f}", "-i", str(src),
            "-frames:v", "1", "-vf", f"scale={THUMBNAIL_WIDTH}:-2", "-q:v", "5",
            str(out),
        ]
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE
            )
        except OSError as err:
            _LOGGER.warning("Parking thumbnail: cannot start ffmpeg: %s", err)
            return False
        try:
            _, stderr = await asyncio.wait_for(proc.communicate(), timeout=THUMBNAIL_TIMEOUT_SECONDS)
        except TimeoutError:
            with suppress(ProcessLookupError):
                proc.kill()
            await proc.wait()
            _LOGGER.warning("Parking thumbnail: ffmpeg timed out for %s", src)
            return False
        ok = proc.returncode == 0 and await asyncio.to_thread(lambda: out.is_file() and out.stat().st_size > 0)
        if not ok and stderr:
            _LOGGER.debug("Parking thumbnail ffmpeg error for %s: %s", src, stderr.decode(errors="replace")[-400:])
        return ok

    async def ensure_thumbnail(self, clip_id: str) -> Path:
        """Return the clip's JPEG thumbnail, creating it on first request.

        Raises FileNotFoundError when no thumbnail can be produced (no media, no ffmpeg,
        decode failure). Failures are remembered so repeated requests do not re-run ffmpeg.
        """
        thumb, src, seek_s = await asyncio.to_thread(self.thumbnail_paths, clip_id)
        if await asyncio.to_thread(thumb.is_file):
            return thumb
        if src is None or clip_id in self._thumb_failed:
            raise FileNotFoundError("Thumbnail not available")
        ffmpeg = self._resolve_ffmpeg()
        if not ffmpeg:
            raise FileNotFoundError("ffmpeg is not available")
        lock = self._thumb_locks.setdefault(clip_id, asyncio.Lock())
        async with lock:
            if await asyncio.to_thread(thumb.is_file):
                return thumb
            tmp = thumb.with_name(f".{THUMBNAIL_NAME}.tmp.jpg")
            async with self._thumb_sem:
                ok = await self._run_ffmpeg_frame(ffmpeg, src, tmp, seek_s)
                if not ok and seek_s > 0:
                    ok = await self._run_ffmpeg_frame(ffmpeg, src, tmp, 0.0)
            if not ok:
                with suppress(OSError):
                    await asyncio.to_thread(tmp.unlink, True)
                self._thumb_failed.add(clip_id)
                raise FileNotFoundError("Thumbnail generation failed")
            await asyncio.to_thread(tmp.replace, thumb)
            return thumb


    # ----- Moving clips to the current save folder -----
    def start_move(self, clip_ids) -> dict:
        """Queue ended clips to move into the current save folder. Runs in the background."""
        if self._move and self._move.get("state") == "running":
            raise RuntimeError("이미 영상을 옮기는 중입니다.")
        if not isinstance(clip_ids, list) or not clip_ids:
            raise ValueError("옮길 영상을 고르세요.")
        target = self.active_storage_root()
        queue, total = [], 0
        for clip_id in clip_ids:
            clip = self._find_clip(str(clip_id))
            if clip.get("state") != "ended":
                raise RuntimeError("녹화 중인 영상은 옮길 수 없습니다.")
            if Path(clip.get("root_path", "")) == target or clip["id"] in queue:
                continue
            queue.append(clip["id"])
            total += self._dir_size(Path(clip.get("root_path", "")) / clip["id"])
        if not queue:
            raise ValueError("이미 지금 저장 위치에 있는 영상입니다.")
        target.mkdir(parents=True, exist_ok=True)
        free = shutil.disk_usage(target).free
        if free < total + 256 * 1024 * 1024:
            raise ValueError("새 저장 위치의 남은 공간이 부족합니다.")
        self._move = {
            "state": "running", "target_path": str(target), "target_storage": self._storage_kind(target),
            "total": len(queue), "done": 0, "failed": [], "total_bytes": total, "done_bytes": 0,
            "current": queue[0], "error": "", "queue": queue,
        }
        self._move_cancel = False
        self._move_task = asyncio.get_running_loop().create_task(self._run_move())
        return self.get_state()

    def cancel_move(self) -> dict:
        if self._move and self._move.get("state") == "running":
            self._move_cancel = True
        return self.get_state()

    def dismiss_move(self) -> dict:
        if self._move and self._move.get("state") != "running":
            self._move = None
        return self.get_state()

    def _copy_clip(self, src: Path, dest_tmp: Path) -> None:
        if dest_tmp.exists():
            shutil.rmtree(dest_tmp)
        dest_tmp.mkdir(parents=True)
        for f in sorted(src.rglob("*")):
            rel = f.relative_to(src)
            if f.is_dir():
                (dest_tmp / rel).mkdir(parents=True, exist_ok=True)
                continue
            out = dest_tmp / rel
            out.parent.mkdir(parents=True, exist_ok=True)
            with f.open("rb") as r, out.open("wb") as w:
                while True:
                    if self._move_cancel:
                        raise _MoveCancelled()
                    chunk = r.read(MOVE_CHUNK_BYTES)
                    if not chunk:
                        break
                    w.write(chunk)
                    self._move["done_bytes"] += len(chunk)
                w.flush()
                os.fsync(w.fileno())
            if out.stat().st_size != f.stat().st_size:
                raise OSError(f"크기가 맞지 않습니다: {rel}")

    async def _run_move(self) -> None:
        loop = asyncio.get_running_loop()
        move = self._move
        target = Path(move["target_path"])
        for clip_id in list(move["queue"]):
            if self._move_cancel:
                break
            move["current"] = clip_id
            try:
                clip = self._find_clip(clip_id)
            except (ValueError, FileNotFoundError):
                move["failed"].append(clip_id)
                continue
            src = Path(clip.get("root_path", "")) / clip_id
            dest = target / clip_id
            dest_tmp = target / (clip_id + MOVE_SUFFIX)
            base_done = move["done_bytes"]
            try:
                if dest.exists():
                    raise OSError("새 위치에 같은 이름의 폴더가 있습니다.")
                await loop.run_in_executor(None, self._copy_clip, src, dest_tmp)
                await loop.run_in_executor(None, dest_tmp.rename, dest)
                clip["root_path"] = str(target)
                clip["storage"] = move["target_storage"]
                await loop.run_in_executor(None, self._save_index)
                await loop.run_in_executor(None, lambda: shutil.rmtree(src, ignore_errors=True))
                move["done"] += 1
            except _MoveCancelled:
                await loop.run_in_executor(None, lambda: shutil.rmtree(dest_tmp, ignore_errors=True))
                move["done_bytes"] = base_done
                break
            except Exception as err:  # keep the original; report and go on with the next clip
                _LOGGER.warning("Moving parking clip %s failed: %s", clip_id, err)
                await loop.run_in_executor(None, lambda: shutil.rmtree(dest_tmp, ignore_errors=True))
                move["failed"].append(clip_id)
                move["error"] = str(err)
        move["current"] = None
        move["state"] = "cancelled" if self._move_cancel else ("failed" if move["failed"] and not move["done"] else "done")
        self._move_task = None

    async def close(self) -> None:
        if self._move_task:
            self._move_cancel = True
            with suppress(Exception):
                await self._move_task
        await self.stop("integration_unloaded")
