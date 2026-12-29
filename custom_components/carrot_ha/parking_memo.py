"""Temporary parking memo: a note and one photo for where the car is parked.

The memo lives only in Home Assistant (``/config/carrot_ha/parking-memo/<entry_id>/``) and
is removed with its photos once the vehicle has moved farther than ``CLEAR_DISTANCE_M``
from the place where the memo was written. Nothing is sent to the vehicle receiver.
"""
from __future__ import annotations

import json
import math
import secrets
import threading
from datetime import datetime, timezone
from pathlib import Path

CLEAR_DISTANCE_M = 300
MAX_PHOTOS = 1
MAX_PHOTO_BYTES = 3 * 1024 * 1024
MAX_TEXT = 200
_PHOTO_TYPES = {b'\xff\xd8\xff': ('jpg', 'image/jpeg'), b'\x89PNG': ('png', 'image/png'), b'RIFF': ('webp', 'image/webp')}


def distance_m(lat1, lon1, lat2, lon2):
    """Great-circle distance in metres."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 6371000 * 2 * math.asin(min(1.0, math.sqrt(a)))


def _coord(lat, lon):
    try:
        lat, lon = float(lat), float(lon)
    except (TypeError, ValueError):
        return None
    if not (math.isfinite(lat) and math.isfinite(lon)) or abs(lat) > 90 or abs(lon) > 180 or (lat == 0 and lon == 0):
        return None
    return lat, lon


def _photo_kind(content: bytes):
    for magic, kind in _PHOTO_TYPES.items():
        if content.startswith(magic) and (magic != b'RIFF' or content[8:12] == b'WEBP'):
            return kind
    return None


class ParkingMemo:
    """File-backed memo for one vehicle. Methods block on disk: call them from the executor."""

    def __init__(self, root):
        self.root = Path(root)
        self._lock = threading.Lock()
        self._memo = self._load()

    @property
    def _file(self):
        return self.root / 'memo.json'

    def _load(self):
        try:
            memo = json.loads(self._file.read_text(encoding='utf-8'))
            return memo if isinstance(memo, dict) else None
        except (OSError, ValueError):
            return None

    def _write(self):
        self.root.mkdir(parents=True, exist_ok=True)
        tmp = self._file.with_suffix('.tmp')
        tmp.write_text(json.dumps(self._memo, ensure_ascii=False), encoding='utf-8')
        tmp.replace(self._file)

    @property
    def active(self):
        return self._memo is not None

    def public(self):
        """What the dashboard shows. Coordinates stay in HA."""
        memo = self._memo
        if not memo:
            return None
        return {'text': memo.get('text', ''), 'photos': [p['id'] for p in memo.get('photos', [])],
                'created_at': memo.get('created_at'), 'updated_at': memo.get('updated_at'),
                'has_location': memo.get('latitude') is not None, 'clear_distance_m': CLEAR_DISTANCE_M}

    def _ensure(self, latitude, longitude, now):
        if self._memo is None:
            coord = _coord(latitude, longitude)
            self._memo = {'text': '', 'photos': [], 'created_at': now, 'updated_at': now,
                          'latitude': coord[0] if coord else None, 'longitude': coord[1] if coord else None}
        elif self._memo.get('latitude') is None and (coord := _coord(latitude, longitude)):
            self._memo['latitude'], self._memo['longitude'] = coord
        self._memo['updated_at'] = now

    def set_text(self, text, latitude=None, longitude=None, now=None):
        text = '\n'.join(' '.join(line.split()) for line in str(text or '').splitlines()).strip()[:MAX_TEXT]
        now = now or datetime.now(timezone.utc).isoformat()
        with self._lock:
            if not text and (self._memo is None or not self._memo.get('photos')):
                self._clear_locked()
                return None
            self._ensure(latitude, longitude, now)
            self._memo['text'] = text
            self._write()
            return self.public()

    def add_photo(self, content: bytes, latitude=None, longitude=None, now=None):
        if not content or len(content) > MAX_PHOTO_BYTES:
            raise ValueError('photo_size')
        kind = _photo_kind(content)
        if not kind:
            raise ValueError('photo_type')
        now = now or datetime.now(timezone.utc).isoformat()
        with self._lock:
            self._ensure(latitude, longitude, now)
            # A new photo replaces the oldest once the limit is reached.
            while len(self._memo.get('photos', [])) >= MAX_PHOTOS:
                old = self._memo['photos'].pop(0)
                (self.root / f"{old['id']}.{old['ext']}").unlink(missing_ok=True)
            photo_id = secrets.token_hex(8)
            self.root.mkdir(parents=True, exist_ok=True)
            (self.root / f'{photo_id}.{kind[0]}').write_bytes(content)
            self._memo.setdefault('photos', []).append({'id': photo_id, 'ext': kind[0]})
            self._write()
            return self.public()

    def _photo(self, photo_id):
        if not self._memo:
            return None
        return next((p for p in self._memo.get('photos', []) if p['id'] == photo_id), None)

    def load_photo(self, photo_id):
        with self._lock:
            photo = self._photo(photo_id)
            if not photo:
                raise FileNotFoundError(photo_id)
            ext = photo['ext']
        mime = {'jpg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}[ext]
        return (self.root / f'{photo_id}.{ext}').read_bytes(), mime

    def delete_photo(self, photo_id):
        with self._lock:
            photo = self._photo(photo_id)
            if not photo:
                raise FileNotFoundError(photo_id)
            self._memo['photos'].remove(photo)
            (self.root / f"{photo_id}.{photo['ext']}").unlink(missing_ok=True)
            if not self._memo['photos'] and not self._memo.get('text'):
                self._clear_locked()
                return None
            self._memo['updated_at'] = datetime.now(timezone.utc).isoformat()
            self._write()
            return self.public()

    def _clear_locked(self):
        for photo in (self._memo or {}).get('photos', []):
            (self.root / f"{photo['id']}.{photo['ext']}").unlink(missing_ok=True)
        self._file.unlink(missing_ok=True)
        # Photos a crash left behind without memo.json.
        if self.root.is_dir():
            for stray in self.root.iterdir():
                if stray.suffix in ('.jpg', '.png', '.webp', '.tmp'):
                    stray.unlink(missing_ok=True)
        self._memo = None

    def clear(self):
        with self._lock:
            self._clear_locked()

    def should_clear(self, latitude, longitude):
        """True once the vehicle is farther than CLEAR_DISTANCE_M from where the memo was written."""
        memo = self._memo
        if not memo or memo.get('latitude') is None:
            return False
        here = _coord(latitude, longitude)
        if not here:
            return False
        return distance_m(memo['latitude'], memo['longitude'], here[0], here[1]) > CLEAR_DISTANCE_M
