"""Unit tests for pure-Python fMP4 muxer and crash-proof ParkingRecorder."""
import asyncio
import importlib.util
import json
import shutil
from pathlib import Path
import struct
import sys
import tempfile
import types
import unittest

_COMP_DIR = Path(__file__).parents[1] / "custom_components" / "carrot_ha"


def _load_pkg_module(mod_name: str, file_name: str):
    if "_carrot_ha_test_pkg" not in sys.modules:
        pkg = types.ModuleType("_carrot_ha_test_pkg")
        pkg.__path__ = [str(_COMP_DIR)]
        sys.modules["_carrot_ha_test_pkg"] = pkg
    full = f"_carrot_ha_test_pkg.{mod_name}"
    if full in sys.modules:
        return sys.modules[full]
    spec = importlib.util.spec_from_file_location(full, _COMP_DIR / file_name)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[full] = mod
    spec.loader.exec_module(mod)
    return mod


_cs = _load_pkg_module("camera_session", "camera_session.py")
_fmp4 = _load_pkg_module("fmp4_muxer", "fmp4_muxer.py")
_pr = _load_pkg_module("parking_recorder", "parking_recorder.py")

CameraSession = _cs.CameraSession
FLAG_KEY = _cs.FLAG_KEY
FRAME_DRIVER = _cs.FRAME_DRIVER
FRAME_WIDE = _cs.FRAME_WIDE
HEADER = _cs.HEADER
MAGIC_WLV1 = _cs.MAGIC_WLV1
MAX_RECORDING_SECONDS = _cs.MAX_RECORDING_SECONDS
Fmp4Writer = _fmp4.Fmp4Writer
parse_annexb_nals = _fmp4.parse_annexb_nals
ParkingRecorder = _pr.ParkingRecorder
validate_nas_path = _pr.validate_nas_path


def _wlv1_frame(frame_type: int, payload: bytes, ts_us: int, is_key: bool = False) -> bytes:
    flags = FLAG_KEY if is_key else 0
    return HEADER.pack(MAGIC_WLV1, frame_type, flags, b"\x00" * 6, ts_us, len(payload)) + payload


# Minimal synthetic H.264 Annex-B NAL units: SPS (7), PPS (8), IDR (5), non-IDR slice (1)
SPS_NAL = b"\x00\x00\x00\x01\x67\x42\x00\x28\xda\x02\x80\xf6\x80"
PPS_NAL = b"\x00\x00\x00\x01\x68\xce\x38\x80"
IDR_NAL = b"\x00\x00\x00\x01\x65\x88\x84\x21\xa0\x01\x02\x03"
SLICE_NAL = b"\x00\x00\x00\x01\x41\x9a\x22\x33\x44"


def _top_level_boxes(data: bytes) -> list[bytes]:
    boxes = []
    pos = 0
    while pos + 8 <= len(data):
        size, btype = struct.unpack_from(">I4s", data, pos)
        assert size >= 8 and pos + size <= len(data), f"Invalid box at {pos}: size={size}"
        boxes.append(btype)
        pos += size
    assert pos == len(data)
    return boxes


class FakeRelay:
    def __init__(self, clock):
        self.clock = clock
        self.session = CameraSession(clock)
        self.sent_commands = []
        self.gen = self.session.connect()
        self.session.device_status(self.gen, offroad=True)

    @property
    def ready(self):
        return self.session.ready

    async def commands(self, cmds):
        self.sent_commands.extend(cmds)


class Fmp4MuxerTests(unittest.TestCase):
    def test_parse_annexb_nals(self):
        nals = parse_annexb_nals(SPS_NAL + PPS_NAL + IDR_NAL)
        self.assertEqual(len(nals), 3)
        self.assertEqual(nals[0][0] & 0x1F, 7)
        self.assertEqual(nals[1][0] & 0x1F, 8)
        self.assertEqual(nals[2][0] & 0x1F, 5)

    def test_crash_proof_gop_flush_produces_valid_fmp4_without_close(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "wide.mp4"
            writer = Fmp4Writer(out)
            # First GOP (keyframe + delta)
            self.assertFalse(writer.write_frame(SPS_NAL + PPS_NAL + IDR_NAL, 1_000_000, is_key=True))
            self.assertFalse(writer.write_frame(SLICE_NAL, 1_050_000, is_key=False))
            # Next keyframe triggers immediate flush of GOP 1 to disk
            self.assertTrue(writer.write_frame(SPS_NAL + PPS_NAL + IDR_NAL, 1_100_000, is_key=True))

            # Simulate abrupt power-off BEFORE close(): disk file must ALREADY be valid fMP4!
            raw_before_close = out.read_bytes()
            boxes = _top_level_boxes(raw_before_close)
            self.assertEqual(boxes, [b"ftyp", b"moov", b"moof", b"mdat"])
            self.assertAlmostEqual(writer.duration_seconds, 0.1, places=2)

            # Normal close flushes GOP 2
            writer.close()
            boxes_after = _top_level_boxes(out.read_bytes())
            self.assertEqual(boxes_after, [b"ftyp", b"moov", b"moof", b"mdat", b"moof", b"mdat"])


class ParkingRecorderTests(unittest.IsolatedAsyncioTestCase):
    async def test_start_2ch_20h_and_driving_interlock_stops_without_reconnect(self):
        now = [100.0]
        relay = FakeRelay(lambda: now[0])
        with tempfile.TemporaryDirectory() as tmp:
            cfg = Path(tmp) / "cfg"
            media = Path(tmp) / "media"
            rec = ParkingRecorder(
                "entry1", relay, cfg,
                default_local_root=media,
                clock=lambda: now[0],
                reconnect_grace_seconds=5,
            )
            await rec.start(preset_seconds=MAX_RECORDING_SECONDS)
            await asyncio.sleep(0.05)

            # Verify start command asked for wide+driver and 72000s (20h)
            start_cmds = [c for c in relay.sent_commands if c.get("type") == "start"]
            self.assertEqual(len(start_cmds), 1)
            self.assertEqual(start_cmds[0]["cameras"], ["wide", "driver"])
            self.assertEqual(start_cmds[0]["max_seconds"], 72000)
            self.assertTrue(start_cmds[0].get("no_ir"))

            # Feed frames on both cameras
            relay.session.accept_media(relay.gen, _wlv1_frame(FRAME_WIDE, SPS_NAL + PPS_NAL + IDR_NAL, 1_000_000, True))
            relay.session.accept_media(relay.gen, _wlv1_frame(FRAME_DRIVER, SPS_NAL + PPS_NAL + IDR_NAL, 1_000_000, True))
            relay.session.accept_media(relay.gen, _wlv1_frame(FRAME_WIDE, SLICE_NAL, 1_050_000, False))
            relay.session.accept_media(relay.gen, _wlv1_frame(FRAME_DRIVER, SLICE_NAL, 1_050_000, False))
            await asyncio.sleep(0.05)

            # Simulate user starting to drive (offroad=False)
            await relay.commands(relay.session.device_status(relay.gen, offroad=False))
            await asyncio.sleep(0.1)

            state = rec.get_state()
            self.assertEqual(state["status"], "idle")
            self.assertEqual(len(state["clips"]), 1)
            clip = state["clips"][0]
            self.assertEqual(clip["end_reason"], "driving")
            self.assertGreater(clip["size_bytes"], 0)
            self.assertTrue(clip["segments"][0]["has_wide"])
            self.assertTrue(clip["segments"][0]["has_driver"])

    async def test_poweroff_preserves_recorded_footage_and_locks_clip(self):
        now = [200.0]
        relay = FakeRelay(lambda: now[0])
        with tempfile.TemporaryDirectory() as tmp:
            cfg = Path(tmp) / "cfg"
            media = Path(tmp) / "media"
            rec = ParkingRecorder(
                "entry2", relay, cfg,
                default_local_root=media,
                clock=lambda: now[0],
                reconnect_grace_seconds=1,
            )
            await rec.start(preset_seconds=3600)
            await asyncio.sleep(0.05)

            relay.session.accept_media(relay.gen, _wlv1_frame(FRAME_WIDE, SPS_NAL + PPS_NAL + IDR_NAL, 2_000_000, True))
            relay.session.accept_media(relay.gen, _wlv1_frame(FRAME_WIDE, SPS_NAL + PPS_NAL + IDR_NAL, 2_100_000, True))
            await asyncio.sleep(0.05)

            # Simulate sudden Comma power-off (disconnect)
            await relay.commands(relay.session.disconnect(relay.gen))
            await asyncio.sleep(0.05)
            # Advance clock past reconnect grace window
            now[0] += 5.0
            await asyncio.sleep(1.2)

            state = rec.get_state()
            self.assertEqual(state["status"], "idle")
            self.assertEqual(len(state["clips"]), 1)
            clip = state["clips"][0]
            self.assertEqual(clip["end_reason"], "poweroff")
            self.assertTrue(clip["locked"])
            wide_path = rec.resolve_segment_file(clip["id"], "wide", 1)
            self.assertIn(b"moof", _top_level_boxes(wide_path.read_bytes()))

            # Locked clip cannot be deleted until unlocked
            with self.assertRaises(PermissionError):
                rec.delete_clip(clip["id"])
            rec.toggle_lock(clip["id"], False)
            rec.delete_clip(clip["id"])
            self.assertEqual(len(rec.get_state()["clips"]), 0)

    def test_startup_crash_recovery_reconciles_interrupted_recording(self):
        with tempfile.TemporaryDirectory() as tmp:
            cfg = Path(tmp) / "cfg"
            media = Path(tmp) / "media"
            clip_id = "rec_20261218_230000"
            clip_dir = media / clip_id
            clip_dir.mkdir(parents=True)
            writer = Fmp4Writer(clip_dir / "part_0001_wide.mp4")
            writer.write_frame(SPS_NAL + PPS_NAL + IDR_NAL, 1_000_000, True)
            writer.write_frame(SPS_NAL + PPS_NAL + IDR_NAL, 1_200_000, True)
            # Intentionally do NOT close writer (simulate HAOS crash)
            writer._file.close()
            writer._file = None

            cfg.mkdir(parents=True)
            (cfg / "parking_recordings_index_entry3.json").write_text(json.dumps({
                "version": 1,
                "clips": [{
                    "id": clip_id,
                    "state": "recording",
                    "started_at": "2026-12-18T14:00:00+00:00",
                    "root_path": str(media),
                    "storage": "local",
                    "segments": [{"index": 1, "duration_s": 0.2}],
                }],
            }), encoding="utf-8")

            rec = ParkingRecorder("entry3", None, cfg, default_local_root=media)
            state = rec.get_state()
            self.assertEqual(len(state["clips"]), 1)
            self.assertEqual(state["clips"][0]["end_reason"], "ha_restart")
            self.assertGreater(state["clips"][0]["size_bytes"], 0)

    def test_nas_path_validation(self):
        self.assertEqual(validate_nas_path("/media/nas/parking"), Path("/media/nas/parking"))
        self.assertEqual(validate_nas_path("/share/carrot_parking"), Path("/share/carrot_parking"))
        for bad in ("", "relative/path", "/etc/passwd", "/media/../etc", "/media", "/share"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validate_nas_path(bad)


FAKE_FFMPEG = r'''
import pathlib, sys
args = sys.argv[1:]
log = pathlib.Path(__file__).with_suffix(".log")
log.open("a", encoding="utf-8").write(" ".join(args) + "\n")
src = args[args.index("-i") + 1]
if "corrupt" in src:
    sys.exit(1)
seek = float(args[args.index("-ss") + 1])
if "seekfail" in src and seek > 0:
    sys.exit(1)
pathlib.Path(args[-1]).write_bytes(b"\xff\xd8\xff\xe0fakejpeg")
'''


class ParkingThumbnailTests(unittest.IsolatedAsyncioTestCase):
    def _make(self, tmp, clips, wide_name="part_0001_wide.mp4"):
        cfg = Path(tmp) / "cfg"
        media = Path(tmp) / "media"
        cfg.mkdir(parents=True)
        for c in clips:
            d = media / c["id"]
            d.mkdir(parents=True)
            for seg in c.get("segments", []):
                for key in ("wide_file", "driver_file"):
                    if seg.get(key):
                        (d / seg[key]).write_bytes(b"\x00\x00\x00\x18ftypmp42")
            c.setdefault("root_path", str(media))
        (cfg / "parking_recordings_index_t1.json").write_text(json.dumps({"version": 1, "clips": clips}), encoding="utf-8")
        script = Path(tmp) / "fake_ffmpeg.py"
        script.write_text(FAKE_FFMPEG, encoding="utf-8")
        rec = ParkingRecorder("t1", None, cfg, default_local_root=media, ffmpeg_command=[sys.executable, str(script)])
        return rec, media, script.with_suffix(".log")

    @staticmethod
    def _clip(cid, segments, state="ended"):
        return {"id": cid, "state": state, "started_at": "2026-12-19T00:00:00+00:00", "storage": "local", "end_reason": "manual", "segments": segments}

    async def test_generates_once_from_front_camera_and_caches(self):
        with tempfile.TemporaryDirectory() as tmp:
            seg = {"index": 1, "wide_file": "part_0001_wide.mp4", "driver_file": "part_0001_driver.mp4", "duration_s": 300}
            rec, media, log = self._make(tmp, [self._clip("rec_20261219_000000", [seg])])
            path = await rec.ensure_thumbnail("rec_20261219_000000")
            self.assertEqual(path, media / "rec_20261219_000000" / "thumb.jpg")
            self.assertTrue(path.read_bytes().startswith(b"\xff\xd8"))
            calls = log.read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(calls), 1)
            self.assertIn("part_0001_wide.mp4", calls[0])
            self.assertIn("-ss 150.00", calls[0])  # middle of a 300 s clip
            self.assertIn("scale=320:-2", calls[0])
            # cached: no second ffmpeg run, and the thumbnail is not mistaken for a segment
            await rec.ensure_thumbnail("rec_20261219_000000")
            self.assertEqual(len(log.read_text(encoding="utf-8").splitlines()), 1)
            self.assertEqual(len(rec._scan_segments(media / "rec_20261219_000000", [seg])), 1)
            self.assertFalse(list((media / "rec_20261219_000000").glob(".*tmp*")))

    async def test_falls_back_to_cabin_and_to_first_frame(self):
        with tempfile.TemporaryDirectory() as tmp:
            seg = {"index": 1, "wide_file": None, "driver_file": "part_0001_driver_seekfail.mp4", "duration_s": 2}
            rec, media, log = self._make(tmp, [self._clip("rec_20261219_000001", [seg])])
            await rec.ensure_thumbnail("rec_20261219_000001")
            calls = log.read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(calls), 2)
            self.assertIn("-ss 1.00", calls[0])  # middle of a 2 s clip
            self.assertIn("-ss 0.00", calls[1])
            self.assertIn("driver", calls[1])

    async def test_unavailable_cases_raise_not_found_and_failures_are_remembered(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = {"index": 1, "wide_file": "part_0001_wide_corrupt.mp4", "duration_s": 0}
            rec, media, log = self._make(tmp, [
                self._clip("rec_20261219_000002", [bad]),
                self._clip("rec_20261219_000003", []),
                self._clip("rec_20261219_000004", [{"index": 1, "wide_file": "part_0001_wide.mp4", "duration_s": 5}], state="recording"),
            ])
            for _ in range(2):
                with self.assertRaises(FileNotFoundError):
                    await rec.ensure_thumbnail("rec_20261219_000002")
            self.assertEqual(len(log.read_text(encoding="utf-8").splitlines()), 1)
            self.assertFalse((media / "rec_20261219_000002" / "thumb.jpg").exists())
            self.assertFalse(list((media / "rec_20261219_000002").glob(".*tmp*")))
            with self.assertRaises(FileNotFoundError):
                await rec.ensure_thumbnail("rec_20261219_000003")
            with self.assertRaises(ValueError):
                await rec.ensure_thumbnail("../etc")
            with self.assertRaises(FileNotFoundError):
                await rec.ensure_thumbnail("rec_20991231_000000")

    async def test_frame_comes_from_the_middle_of_a_multi_part_clip(self):
        with tempfile.TemporaryDirectory() as tmp:
            segs = [
                {"index": 1, "wide_file": "part_0001_wide.mp4", "duration_s": 300},
                {"index": 2, "wide_file": "part_0002_wide.mp4", "duration_s": 300},
                {"index": 3, "wide_file": "part_0003_wide.mp4", "duration_s": 120},
            ]
            rec, media, log = self._make(tmp, [self._clip("rec_20261219_000007", segs)])
            # total 720 s -> middle 360 s -> 60 s into part 2
            thumb, src, seek = rec.thumbnail_paths("rec_20261219_000007")
            self.assertEqual((src.name, seek), ("part_0002_wide.mp4", 60.0))
            await rec.ensure_thumbnail("rec_20261219_000007")
            self.assertIn("part_0002_wide.mp4", log.read_text(encoding="utf-8"))
            self.assertIn("-ss 60.00", log.read_text(encoding="utf-8"))

    def test_middle_part_without_front_file_uses_nearest_front_part(self):
        with tempfile.TemporaryDirectory() as tmp:
            segs = [
                {"index": 1, "wide_file": "part_0001_wide.mp4", "driver_file": "part_0001_driver.mp4", "duration_s": 100},
                {"index": 2, "wide_file": None, "driver_file": "part_0002_driver.mp4", "duration_s": 300},
                {"index": 3, "wide_file": "part_0003_wide.mp4", "driver_file": "part_0003_driver.mp4", "duration_s": 300},
            ]
            rec, media, log = self._make(tmp, [self._clip("rec_20261219_000008", segs)])
            # total 700 s, middle 350 s falls in part 2 (no front file);
            # part 3 centre (550 s) is closer than part 1 centre (50 s) -> middle of part 3
            thumb, src, seek = rec.thumbnail_paths("rec_20261219_000008")
            self.assertEqual((src.name, seek), ("part_0003_wide.mp4", 150.0))

    async def test_no_ffmpeg_binary_raises_not_found(self):
        with tempfile.TemporaryDirectory() as tmp:
            seg = {"index": 1, "wide_file": "part_0001_wide.mp4", "duration_s": 300}
            rec, media, log = self._make(tmp, [self._clip("rec_20261219_000005", [seg])])
            rec._ffmpeg_command = None
            original = _pr.shutil.which
            _pr.shutil.which = lambda name: None
            try:
                with self.assertRaises(FileNotFoundError):
                    await rec.ensure_thumbnail("rec_20261219_000005")
            finally:
                _pr.shutil.which = original

    async def test_concurrent_requests_run_ffmpeg_once_and_delete_removes_thumbnail(self):
        with tempfile.TemporaryDirectory() as tmp:
            seg = {"index": 1, "wide_file": "part_0001_wide.mp4", "duration_s": 300}
            rec, media, log = self._make(tmp, [self._clip("rec_20261219_000006", [seg])])
            await asyncio.gather(*(rec.ensure_thumbnail("rec_20261219_000006") for _ in range(4)))
            self.assertEqual(len(log.read_text(encoding="utf-8").splitlines()), 1)
            rec.delete_clip("rec_20261219_000006")
            self.assertFalse((media / "rec_20261219_000006").exists())


if __name__ == "__main__":
    unittest.main()


class ParkingMoveTests(unittest.IsolatedAsyncioTestCase):
    def _make(self, tmp, ids, size=3 * 1024 * 1024):
        cfg, old, new = Path(tmp) / "cfg", Path(tmp) / "old", Path(tmp) / "new"
        cfg.mkdir()
        clips = []
        for cid in ids:
            d = old / cid
            d.mkdir(parents=True)
            (d / "part_0001_wide.mp4").write_bytes(b"w" * size)
            (d / "part_0001_driver.mp4").write_bytes(b"d" * (size // 3))
            clips.append({"id": cid, "state": "ended", "root_path": str(old), "storage": "local",
                          "segments": [{"index": 1, "duration_s": 1.0, "wide_file": "part_0001_wide.mp4"}]})
        (cfg / "parking_recordings_index_m1.json").write_text(json.dumps({"version": 1, "clips": clips}), encoding="utf-8")
        rec = ParkingRecorder("m1", None, cfg, default_local_root=old)
        rec.update_settings({"local_path": str(new)})
        return rec, old, new

    async def test_moves_selected_clips_with_progress_and_removes_originals(self):
        with tempfile.TemporaryDirectory() as tmp:
            rec, old, new = self._make(tmp, ["rec_20261218_100000", "rec_20261218_110000"])
            state = rec.start_move(["rec_20261218_100000"])
            self.assertEqual(state["move"]["state"], "running")
            self.assertEqual(state["move"]["total"], 1)
            await rec._move_task
            move = rec.get_state()["move"]
            self.assertEqual((move["state"], move["done"], move["done_bytes"]), ("done", 1, move["total_bytes"]))
            self.assertTrue((new / "rec_20261218_100000" / "part_0001_wide.mp4").is_file())
            self.assertFalse((old / "rec_20261218_100000").exists())
            self.assertTrue((old / "rec_20261218_110000").exists())
            roots = {c["id"]: c["root_path"] for c in rec.get_state()["clips"]}
            self.assertEqual(roots, {"rec_20261218_100000": str(new), "rec_20261218_110000": str(old)})
            self.assertEqual(rec.resolve_segment_file("rec_20261218_100000", "wide", 1), new / "rec_20261218_100000" / "part_0001_wide.mp4")
            # The index on disk follows, so a restart keeps the new location.
            again = ParkingRecorder("m1", None, Path(tmp) / "cfg", default_local_root=old)
            self.assertEqual({c["id"]: c["root_path"] for c in again.clips}["rec_20261218_100000"], str(new))
            self.assertEqual(rec.dismiss_move()["move"], None)
            with self.assertRaises(ValueError):
                rec.start_move(["rec_20261218_100000"])

    def test_restart_cleans_what_an_interrupted_move_left(self):
        with tempfile.TemporaryDirectory() as tmp:
            ids = ["rec_20261218_100000", "rec_20261218_110000", "rec_20261218_120000"]
            rec, old, new = self._make(tmp, ids, size=1024)
            new.mkdir(parents=True, exist_ok=True)
            # 1) killed mid-copy: a partial .moving folder
            (new / (ids[0] + ".moving")).mkdir()
            (new / (ids[0] + ".moving") / "part_0001_wide.mp4").write_bytes(b"w" * 10)
            # 2) killed after the rename, before the index was saved: a full second copy
            shutil.copytree(old / ids[1], new / ids[1])
            # 3) a folder that is larger than the indexed one is not ours to judge
            shutil.copytree(old / ids[2], new / ids[2])
            (new / ids[2] / "extra.bin").write_bytes(b"x" * 4096)
            again = ParkingRecorder("m1", None, Path(tmp) / "cfg", default_local_root=old)
            self.assertFalse((new / (ids[0] + ".moving")).exists())
            self.assertFalse((new / ids[1]).exists())
            self.assertTrue((new / ids[2] / "extra.bin").exists())
            for cid in ids:
                self.assertTrue((old / cid / "part_0001_wide.mp4").is_file())
            self.assertEqual({c["root_path"] for c in again.clips}, {str(old)})

    async def test_cancel_keeps_the_original_and_leaves_no_partial_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            rec, old, new = self._make(tmp, ["rec_20261218_100000"], size=40 * 1024 * 1024)
            rec.start_move(["rec_20261218_100000"])
            with self.assertRaises(RuntimeError):
                rec.delete_clip("rec_20261218_100000")
            rec.cancel_move()
            await rec._move_task
            self.assertEqual(rec.get_state()["move"]["state"], "cancelled")
            self.assertTrue((old / "rec_20261218_100000" / "part_0001_wide.mp4").is_file())
            self.assertEqual(list(new.iterdir()) if new.exists() else [], [])
            self.assertEqual(rec.clips[0]["root_path"], str(old))
