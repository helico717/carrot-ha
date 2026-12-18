"""Unit tests for pure-Python fMP4 muxer and crash-proof ParkingRecorder."""
import asyncio
import importlib.util
import json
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


if __name__ == "__main__":
    unittest.main()
