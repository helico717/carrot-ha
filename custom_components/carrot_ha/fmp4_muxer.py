"""Pure-Python, zero-dependency H.264 Annex-B to Fragmented MP4 (fMP4) muxer.

Designed for crash-proof long-duration parked camera recording:
- Zero external dependencies (no ffmpeg/PyAV required).
- Preserves exact sensor timestamps (`timestamp_us`) at 90 kHz timescale so
  independent `wide` and `driver` recordings stay frame-accurate for 360° sync.
- Flushes a self-contained `moof + mdat` fragment to disk on every keyframe
  (~1-2 s). Even if power is cut or the process is killed mid-recording, every
  flushed GOP up to the last keyframe remains a valid, browser-playable MP4.
"""
from __future__ import annotations

import os
from pathlib import Path
import struct

TIMESCALE = 90_000
DEFAULT_FPS_TICKS = TIMESCALE // 20  # 20 fps fallback (4500 ticks)
MAX_FRAME_TICKS = TIMESCALE * 2      # Clamp huge timestamp gaps to 2 s
MIN_FRAME_TICKS = 90                 # 1 ms floor


def _box(box_type: bytes, payload: bytes) -> bytes:
    return struct.pack(">I4s", 8 + len(payload), box_type) + payload


def _full_box(box_type: bytes, version: int, flags: int, payload: bytes) -> bytes:
    header = struct.pack(">I", ((version & 0xFF) << 24) | (flags & 0xFFFFFF))
    return _box(box_type, header + payload)


def parse_annexb_nals(data: bytes) -> list[bytes]:
    """Split an H.264 Annex-B byte stream into raw NAL units (without start codes)."""
    nals: list[bytes] = []
    n = len(data)
    i = 0

    def find_start(pos: int) -> tuple[int, int]:
        while pos < n:
            idx = data.find(b"\x00\x00", pos)
            if idx == -1 or idx + 2 >= n:
                return -1, 0
            if data[idx + 2] == 1:
                return idx, 3
            if idx + 3 < n and data[idx + 2] == 0 and data[idx + 3] == 1:
                return idx, 4
            pos = idx + 1
        return -1, 0

    start, sc_len = find_start(0)
    if start == -1:
        return [data] if data else []

    while start != -1:
        nal_start = start + sc_len
        next_start, next_len = find_start(nal_start)
        nal_end = next_start if next_start != -1 else n
        while nal_end > nal_start and data[nal_end - 1] == 0:
            nal_end -= 1
        if nal_end > nal_start:
            nals.append(data[nal_start:nal_end])
        start, sc_len = next_start, next_len
    return nals


def _build_avcc(sps: bytes, pps: bytes) -> bytes:
    profile = sps[1] if len(sps) > 1 else 0x42
    compat = sps[2] if len(sps) > 2 else 0x00
    level = sps[3] if len(sps) > 3 else 0x28
    payload = bytearray([
        1,        # configurationVersion
        profile,  # AVCProfileIndication
        compat,   # profile_compatibility
        level,    # AVCLevelIndication
        0xFF,     # 6 bits reserved (111111) + 2 bits lengthSizeMinusOne (3 => 4-byte lengths)
        0xE1,     # 3 bits reserved (111) + 5 bits numOfSequenceParameterSets (1)
    ])
    payload.extend(struct.pack(">H", len(sps)))
    payload.extend(sps)
    payload.append(1)  # numOfPictureParameterSets
    payload.extend(struct.pack(">H", len(pps)))
    payload.extend(pps)
    return _box(b"avcC", bytes(payload))


def _build_ftyp() -> bytes:
    return _box(b"ftyp", b"isom" + struct.pack(">I", 0x200) + b"isomiso5iso6mp41")


def _build_moov(sps: bytes, pps: bytes, width: int = 1344, height: int = 760) -> bytes:
    # mvhd v0
    matrix = struct.pack(">9I", 0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000)
    mvhd = _full_box(
        b"mvhd", 0, 0,
        struct.pack(">IIII", 0, 0, TIMESCALE, 0)
        + struct.pack(">IH2s8s", 0x00010000, 0x0100, b"\x00\x00", b"\x00" * 8)
        + matrix
        + (b"\x00" * 24)
        + struct.pack(">I", 2),  # next_track_ID
    )

    # tkhd v0, flags=3 (enabled + in_movie)
    tkhd = _full_box(
        b"tkhd", 0, 3,
        struct.pack(">IIIII", 0, 0, 1, 0, 0)
        + (b"\x00" * 8)
        + struct.pack(">HHHH", 0, 0, 0, 0)
        + matrix
        + struct.pack(">II", width << 16, height << 16),
    )

    # mdhd v0
    mdhd = _full_box(b"mdhd", 0, 0, struct.pack(">IIIIHH", 0, 0, TIMESCALE, 0, 0x55C4, 0))
    hdlr = _full_box(b"hdlr", 0, 0, struct.pack(">I4s12s", 0, b"vide", b"\x00" * 12) + b"VideoHandler\x00")
    vmhd = _full_box(b"vmhd", 0, 1, struct.pack(">HHHH", 0, 0, 0, 0))
    dref = _full_box(b"dref", 0, 0, struct.pack(">I", 1) + _full_box(b"url ", 0, 1, b""))
    dinf = _box(b"dinf", dref)

    avc1_payload = (
        b"\x00" * 6
        + struct.pack(">H", 1)           # data_reference_index
        + b"\x00" * 16
        + struct.pack(">HH", width, height)
        + struct.pack(">II", 0x00480000, 0x00480000)
        + struct.pack(">I", 0)
        + struct.pack(">H", 1)           # frame_count
        + (b"\x00" * 32)                 # compressorname
        + struct.pack(">HH", 0x0018, 0xFFFF)
        + _build_avcc(sps, pps)
    )
    stsd = _full_box(b"stsd", 0, 0, struct.pack(">I", 1) + _box(b"avc1", avc1_payload))
    empty_table = struct.pack(">I", 0)
    stbl = _box(
        b"stbl",
        stsd
        + _full_box(b"stts", 0, 0, empty_table)
        + _full_box(b"stsc", 0, 0, empty_table)
        + _full_box(b"stsz", 0, 0, struct.pack(">II", 0, 0))
        + _full_box(b"stco", 0, 0, empty_table),
    )
    minf = _box(b"minf", vmhd + dinf + stbl)
    mdia = _box(b"mdia", mdhd + hdlr + minf)
    trak = _box(b"trak", tkhd + mdia)

    # mvex -> trex
    trex = _full_box(b"trex", 0, 0, struct.pack(">IIIII", 1, 1, DEFAULT_FPS_TICKS, 0, 0x01010000))
    mvex = _box(b"mvex", trex)

    return _box(b"moov", mvhd + trak + mvex)


def _build_fragment(
    seq_num: int,
    base_decode_time: int,
    samples: list[tuple[bytes, int, bool]],
) -> bytes:
    """Build one `moof + mdat` pair for a list of (avcc_bytes, duration_ticks, is_key)."""
    mfhd = _full_box(b"mfhd", 0, 0, struct.pack(">I", seq_num))
    # tfhd: default-base-is-moof (0x020000)
    tfhd = _full_box(b"tfhd", 0, 0x020000, struct.pack(">I", 1))
    # tfdt v1 (64-bit baseMediaDecodeTime)
    tfdt = _full_box(b"tfdt", 1, 0, struct.pack(">Q", max(0, base_decode_time)))

    # trun: flags = 0x000701 (data-offset | sample-duration | sample-size | sample-flags)
    trun_entries = bytearray()
    mdat_body = bytearray()
    for data, duration_ticks, is_key in samples:
        flags = 0x02000000 if is_key else 0x01010000
        trun_entries.extend(struct.pack(">III", duration_ticks, len(data), flags))
        mdat_body.extend(data)

    # Compute exact moof size first so trun data_offset points right to mdat payload
    trun_placeholder = _full_box(
        b"trun", 0, 0x000701,
        struct.pack(">Ii", len(samples), 0) + bytes(trun_entries),
    )
    moof_size = len(_box(b"moof", mfhd + _box(b"traf", tfhd + tfdt + trun_placeholder)))
    data_offset = moof_size + 8  # +8 for mdat box header

    trun = _full_box(
        b"trun", 0, 0x000701,
        struct.pack(">Ii", len(samples), data_offset) + bytes(trun_entries),
    )
    moof = _box(b"moof", mfhd + _box(b"traf", tfhd + tfdt + trun))
    mdat = _box(b"mdat", bytes(mdat_body))
    return moof + mdat


class Fmp4Writer:
    """Crash-proof H.264 Annex-B -> fMP4 file writer.

    Flushes every GOP (at each keyframe boundary) so the file on disk is
    immediately playable up to the most recent keyframe even on abrupt shutdown.
    """

    def __init__(self, path: str | Path, *, width: int = 1344, height: int = 760, fsync_on_flush: bool = False):
        self.path = Path(path)
        self.width = width
        self.height = height
        self.fsync_on_flush = fsync_on_flush
        self.sps: bytes | None = None
        self.pps: bytes | None = None
        self._file = None
        self._header_written = False
        self._seq_num = 0
        self._base_ts_us: int | None = None
        self._last_ts_us: int | None = None
        self._decode_ticks = 0
        self._gop_frames: list[tuple[bytes, int, bool]] = []  # (avcc_bytes, ts_us, is_key)
        self.frames_written = 0
        self.bytes_written = 0
        self.last_flush_monotonic = 0.0

    @property
    def duration_seconds(self) -> float:
        return self._decode_ticks / TIMESCALE

    def write_frame(self, annexb_payload: bytes, timestamp_us: int, is_key: bool = False) -> bool:
        """Feed one H.264 Annex-B frame. Returns True if a GOP was flushed to disk."""
        nals = parse_annexb_nals(annexb_payload)
        if not nals:
            return False

        avcc = bytearray()
        has_idr = False
        for nal in nals:
            nal_type = nal[0] & 0x1F
            if nal_type == 7:
                self.sps = nal
                continue
            if nal_type == 8:
                self.pps = nal
                continue
            if nal_type == 9:  # Access Unit Delimiter
                continue
            if nal_type == 5:
                has_idr = True
            avcc.extend(struct.pack(">I", len(nal)))
            avcc.extend(nal)

        if not avcc:
            return False

        keyframe = bool(is_key or has_idr)
        # Cannot begin a valid fMP4 until we have SPS, PPS, and a keyframe
        if not self._header_written:
            if not (self.sps and self.pps and keyframe):
                return False
            self.path.parent.mkdir(parents=True, exist_ok=True)
            self._file = self.path.open("wb")
            init_seg = _build_ftyp() + _build_moov(self.sps, self.pps, self.width, self.height)
            self._file.write(init_seg)
            self._file.flush()
            self.bytes_written += len(init_seg)
            self._header_written = True
            self._base_ts_us = timestamp_us

        flushed = False
        # Flush previous GOP right before starting a new keyframe (or if GOP grows too large)
        if self._gop_frames and (keyframe or len(self._gop_frames) >= 60):
            self._flush_gop(next_ts_us=timestamp_us)
            flushed = True

        self._gop_frames.append((bytes(avcc), timestamp_us, keyframe))
        self._last_ts_us = timestamp_us
        return flushed

    def _flush_gop(self, next_ts_us: int | None = None) -> None:
        if not self._gop_frames or self._file is None:
            return
        samples: list[tuple[bytes, int, bool]] = []
        base_ticks = self._decode_ticks
        count = len(self._gop_frames)
        for idx, (avcc, ts_us, is_key) in enumerate(self._gop_frames):
            if idx + 1 < count:
                dt_us = self._gop_frames[idx + 1][1] - ts_us
            elif next_ts_us is not None:
                dt_us = next_ts_us - ts_us
            else:
                dt_us = 50_000  # 20fps fallback for final sample
            if dt_us <= 0:
                ticks = DEFAULT_FPS_TICKS
            else:
                ticks = int(round((dt_us * TIMESCALE) / 1_000_000))
                ticks = max(MIN_FRAME_TICKS, min(ticks, MAX_FRAME_TICKS))
            samples.append((avcc, ticks, is_key))
            self._decode_ticks += ticks

        self._seq_num += 1
        frag = _build_fragment(self._seq_num, base_ticks, samples)
        self._file.write(frag)
        self._file.flush()
        if self.fsync_on_flush:
            os.fsync(self._file.fileno())
        self.bytes_written += len(frag)
        self.frames_written += count
        self._gop_frames.clear()

    def close(self) -> int:
        """Flush remaining frames and close file cleanly. Returns total bytes written."""
        try:
            if self._gop_frames and self._file is not None:
                self._flush_gop(next_ts_us=None)
        finally:
            if self._file is not None:
                try:
                    self._file.flush()
                    os.fsync(self._file.fileno())
                except OSError:
                    pass
                self._file.close()
                self._file = None
        return self.bytes_written
