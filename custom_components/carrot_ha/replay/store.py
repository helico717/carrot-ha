"""Replay segments on disk: root/segments/<segment>/{hud,pt,info}.json.gz, qcamera.mp4, summary.json.

Kept outside /config so Home Assistant backups do not grow with video. Not thread safe: callers hold one lock.
"""
from __future__ import annotations

from datetime import datetime
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import time

SEGMENT = re.compile(r'^[A-Za-z0-9_|.-]{1,96}--[0-9]{1,6}$')
CHUNK = 256 * 1024
JSON_FILES = ('hud.json.gz', 'pt.json.gz', 'info.json.gz')
FILES = (*JSON_FILES, 'qcamera.mp4')
MAX_FILE = {'hud.json.gz': 16 << 20, 'pt.json.gz': 4 << 20, 'info.json.gz': 4 << 20, 'qcamera.mp4': 64 << 20}
MAX_JSON = 96 << 20
KEEP_DAYS = 14  # the device sends no older ones either
LIMIT_BYTES = 20 << 30  # about 130 hours
MIN_FREE_BYTES = 10 << 30
STEP_S = 5  # resolution of the speed overview
VERSION = 1


def segment_name(value):
    if not isinstance(value, str) or not SEGMENT.fullmatch(value) or '..' in value:
        raise ValueError('Invalid segment name')
    return value


def route_of(name):
    return name.rsplit('--', 1)[0]


def read_json(path):
    with gzip.open(path) as stream:
        data = stream.read(MAX_JSON + 1)
    if len(data) > MAX_JSON:
        raise ValueError('Converted file is too large')
    return json.loads(data)


def summarize(hud, pt, info, recorded):
    """What the page needs before opening a segment: overview, route and events."""
    rows = pt['rows']
    if not hud or not isinstance(rows, list) or len(hud[0]) < 18:
        raise ValueError('Empty or unknown conversion')
    duration = round(hud[-1][0] + .05, 2)
    if not 0 < duration <= 120:
        raise ValueError('Unexpected segment length')
    started = info.get('started_ms')
    if not isinstance(started, (int, float)) or not math.isfinite(started):
        started = (recorded - duration) * 1000
    steps = math.ceil(duration / STEP_S)
    speed, events, previous, ends = [None] * steps, [], None, []
    for row in hud:
        meta, at = row[17], row[0]
        index = min(steps - 1, max(0, int(at // STEP_S)))
        if row[1] is not None:
            speed[index] = max(speed[index] or 0, row[1])
        now = {'on': bool(meta['enabled']), 'alert': meta['alertText1'] if meta['alertSize'] else '',
               'lane': meta['laneChangeDirection'] if meta['laneChangeState'] == 'laneChangeStarting' else ''}
        if previous is None:
            ends.append(now)
        else:
            events += changes(previous, now, at)
        previous = now
    ends.append(previous)
    route, distance, last = [], 0., None
    for at, latitude, longitude, kph in info['route']:
        if last and (kph or 0) > 1.8:
            distance += math.hypot((latitude - last[0]) * 111320, (longitude - last[1]) * 111320 * math.cos(math.radians(latitude)))
        last = (latitude, longitude)
        route.append([at, round(latitude, 6), round(longitude, 6), kph])
    return {'version': VERSION, 'started_ms': round(started), 'duration_s': duration, 'km': round(distance / 1000, 3),
            'max_kph': max((v for v in speed if v is not None), default=0), 'speed': speed, 'events': events, 'ends': ends, 'route': route}


def changes(before, now, at):
    result = []
    if before['on'] != now['on']:
        result.append([round(at, 2), 'on' if now['on'] else 'off', ''])
    if now['lane'] and not before['lane']:
        result.append([round(at, 2), 'lane', now['lane']])
    if now['alert'] and now['alert'] != before['alert']:
        result.append([round(at, 2), 'alert', now['alert']])
    return result


class ReplayStore:
    def __init__(self, root, limit=LIMIT_BYTES, min_free=MIN_FREE_BYTES):
        self.root, self.limit, self.min_free = Path(root), limit, min_free
        self.segments, self.partial = self.root / 'segments', self.root / 'partial'
        self.segments.mkdir(parents=True, exist_ok=True)
        shutil.rmtree(self.partial, ignore_errors=True)  # an unfinished file starts again from zero
        self.partial.mkdir()
        try:
            saved = json.loads((self.root / 'index.json').read_text(encoding='utf-8'))
            saved = saved if isinstance(saved, dict) else {}
        except (OSError, ValueError):
            saved = {}
        self.index = {}
        for directory in self.segments.iterdir():
            if not SEGMENT.fullmatch(directory.name) or directory.is_symlink() or not directory.is_dir():
                continue
            try:
                self.index[directory.name] = saved.get(directory.name) or self.row(directory)
            except (OSError, ValueError, KeyError):
                continue  # incomplete: the device sends it again
        self.expire()
        if self.index != saved:
            self.save()

    @staticmethod
    def row(directory):
        summary = json.loads((directory / 'summary.json').read_text(encoding='utf-8'))
        size = sum((directory / name).stat().st_size for name in FILES)
        return [summary['started_ms'], summary['duration_s'], summary['km'], summary['max_kph'], size]

    def save(self):
        temporary = self.root / 'index.json.tmp'
        temporary.write_text(json.dumps(self.index, separators=(',', ':')), encoding='utf-8')
        temporary.replace(self.root / 'index.json')

    def missing(self, names):
        if not isinstance(names, list) or len(names) > 1000:
            raise ValueError('Invalid segment list')
        return [name for name in map(segment_name, names) if name not in self.index]

    def chunk(self, segment, filename, offset, data):
        if filename not in FILES or not 0 < len(data) <= CHUNK:
            raise ValueError('Invalid upload')
        if offset + len(data) > MAX_FILE[filename]:
            raise ValueError('File is too large')
        directory = self.partial / segment_name(segment)
        path = directory / filename
        if offset == 0:
            if shutil.disk_usage(self.root).free < self.min_free:
                raise OSError('Not enough free space')
            for other in self.partial.iterdir():  # one device sends one segment at a time
                if other != directory:
                    shutil.rmtree(other, ignore_errors=True)
            directory.mkdir(exist_ok=True)
        elif not path.is_file() or path.stat().st_size != offset:
            raise ValueError('Offset does not continue the file')
        with path.open('ab' if offset else 'wb') as stream:
            stream.write(data)
        return {'offset': offset + len(data)}

    def commit(self, data):
        name = segment_name(data['segment'])
        if name in self.index:
            shutil.rmtree(self.partial / name, ignore_errors=True)
            return {'complete': True}
        directory, recorded = self.partial / name, float(data['recorded'])
        if not math.isfinite(recorded) or set(data['files']) != set(FILES):
            raise ValueError('Invalid commit')
        for filename, expected in data['files'].items():
            digest = hashlib.sha256()
            with (directory / filename).open('rb') as stream:
                while block := stream.read(1 << 20):
                    digest.update(block)
            if (directory / filename).stat().st_size != expected['size'] or digest.hexdigest() != expected['sha256']:
                raise ValueError('File verification failed')
        self.add(directory, name, recorded)
        return {'complete': True}

    def add(self, directory, name, recorded):
        """Move a verified directory in; the summary is written first so a segment is never half known."""
        with (directory / 'qcamera.mp4').open('rb') as stream:
            if stream.read(12)[4:8] != b'ftyp':
                raise ValueError('Not an MP4 file')
        try:
            summary = summarize(*(read_json(directory / item) for item in JSON_FILES), recorded)
        except (TypeError, IndexError, KeyError, EOFError, gzip.BadGzipFile) as error:
            raise ValueError('Unreadable conversion') from error
        (directory / 'summary.json').write_text(json.dumps(summary, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
        target = self.segments / name
        shutil.rmtree(target, ignore_errors=True)
        directory.replace(target)
        self.index[name] = self.row(target)
        self.expire()
        self.retain()
        self.save()

    def expire(self):
        """Remove whole drives whose last minute is too old, so none loses only its beginning."""
        oldest, ends = (time.time() - KEEP_DAYS * 86400) * 1000, {}
        for name, row in self.index.items():
            ends[route_of(name)] = max(ends.get(route_of(name), 0), row[0] + row[1] * 1000)
        names = [name for name in self.index if ends[route_of(name)] < oldest]
        for name in names:
            del self.index[name]
            shutil.rmtree(self.segments / name, ignore_errors=True)
        return bool(names)

    def retain(self):
        """Remove whole drives, oldest first."""
        total = sum(row[4] for row in self.index.values())
        if total <= self.limit:
            return
        routes = {}
        for name, row in self.index.items():
            item = routes.setdefault(route_of(name), [0, []])
            item[0] = max(item[0], row[0])
            item[1].append(name)
        for _, names in sorted(routes.values()):
            for name in names:
                total -= self.index.pop(name)[4]
                shutil.rmtree(self.segments / name, ignore_errors=True)
            if total <= self.limit:
                return

    def listing(self):
        if self.expire():
            self.save()
        return sorted([name, *row[:4]] for name, row in self.index.items())

    def drive(self, start_ms, end_ms):
        """Everything recorded between two moments, in order. A gap in the recording is simply skipped."""
        names = sorted((row[0], name) for name, row in self.index.items()
                       if min(end_ms, row[0] + row[1] * 1000) - max(start_ms, row[0]) > 2000)[:1500]
        parts, events, before = [], [], None
        for number, (_, name) in enumerate(names):
            try:
                summary = json.loads((self.segments / name / 'summary.json').read_text(encoding='utf-8'))
            except (OSError, ValueError):
                continue
            number = len(parts)
            if before:
                events += [[number, *event] for event in changes(before, summary['ends'][0], 0)]
            events += [[number, *event] for event in summary['events']]
            before = summary['ends'][1]
            parts.append({'name': name, **{key: summary[key] for key in ('started_ms', 'duration_s', 'km', 'max_kph', 'speed', 'route')}})
        return {'parts': parts, 'events': events}

    def file(self, segment, filename):
        if segment_name(segment) not in self.index or filename not in ('hud.json.gz', 'pt.json.gz', 'qcamera.mp4'):
            raise KeyError(segment)
        return self.segments / segment / filename

    def report(self, data):
        """Last state the device reported, also kept in a file for diagnosis."""
        numbers = lambda value: {key: value[key] for key in ('recorded', 'converted', 'sent', 'failed') if type(value.get(key)) is int} if isinstance(value, dict) else None
        last = data.get('last') if isinstance(data.get('last'), dict) and len(json.dumps(data['last'])) < 2000 else None
        value = {'at': datetime.now().astimezone().isoformat(timespec='seconds'), 'waiting': data['waiting'] if type(data.get('waiting')) is int else None,
                 'limited': data.get('limited') is True, 'total': numbers(data.get('total')), 'last': last}
        (self.root / 'device.json').write_text(json.dumps(value), encoding='utf-8')
        return value
