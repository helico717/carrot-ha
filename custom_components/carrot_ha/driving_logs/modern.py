"""Stored drive logs in the format of the Modern Carrot Web log page (/api/v1/logs)."""
import asyncio
from contextlib import suppress
import hashlib
from pathlib import Path
import shutil
import tempfile

FORMATS = {'mp4': 'mp4', 'ts': 'mpegts', 'zst': 'zstd', 'bz2': 'bzip2'}
KINDS = {'qcamera': 'video', 'rlog': 'rlog', 'qlog': 'qlog'}


def revision(value):
    return hashlib.sha256(repr(value).encode()).hexdigest()[:16]


def page(items, offset, limit):
    return {'revision': revision(items), 'total': len(items), 'items': items[offset:offset + limit]}


def _span(route, segment):
    times = route['segmentTimes'][segment]
    end = times['endEpoch']
    return (times['startEpoch'] if times['startEpoch'] is not None else end - 60), end


def routes(store, offset, limit, order='desc'):
    items = []
    for route in store.routes(0, 100000, 'asc')['routes']:
        names = route['segmentFolders']
        items.append({'route': route['route'], 'count': len(names), 'start': _span(route, names[0])[0],
                      'end': _span(route, names[-1])[1], 'cover': names[0], 'video': True})
    if order == 'asc':
        items.reverse()
    return page(items, offset, limit)


def segments(store, name, offset, limit, order='asc'):
    route = next((r for r in store.routes(0, 100000, 'asc')['routes'] if r['route'] == name), None)
    if route is None:
        raise KeyError(name)
    items = []
    for segment in route['segmentFolders']:
        start, end = _span(route, segment)
        items.append({'segment': segment, 'index': int(segment.rsplit('--', 1)[1]), 'start': start, 'end': end, 'video': True})
    if order == 'desc':
        items.reverse()
    return page(items, offset, limit)


def sources(store, segment):
    info = store.segment_info(segment)
    if not info['complete']:
        raise KeyError(segment)
    files, seen = [], set()
    for name, size in sorted(info['files'].items(), key=lambda pair: (pair[0] != 'qcamera.mp4', pair[0])):
        kind = KINDS.get(name.split('.')[0])
        if kind and kind not in seen:
            seen.add(kind)
            files.append({'kind': kind, 'format': FORMATS.get(name.rpartition('.')[2], 'raw'), 'name': name, 'size': size})
    return {'segment': segment, 'index': int(segment.rsplit('--', 1)[1]), 'files': files}


class MediaCache:
    """Pictures and browser-playable copies made from the stored camera file, outside the log archive."""

    def __init__(self, root=None, videos=12, thumbnails=1500):
        self.root = Path(root or Path(tempfile.gettempdir()) / 'carrot-web-media')
        self.keep = {'.mp4': videos, '.jpg': thumbnails}
        self.busy = asyncio.Semaphore(2)
        self.locks = {}

    def _target(self, source, suffix):
        stat = source.stat()
        self.root.mkdir(parents=True, exist_ok=True)
        return self.root / (hashlib.sha256(f'{source}|{stat.st_size}|{stat.st_mtime_ns}'.encode()).hexdigest()[:32] + suffix)

    def _trim(self, suffix):
        files = sorted((p for p in self.root.glob('*' + suffix) if not p.name.startswith('.')),
                       key=lambda p: p.stat().st_mtime, reverse=True)
        for old in files[self.keep[suffix]:]:
            with suppress(OSError):
                old.unlink()

    async def make(self, source, suffix, arguments):
        target = await asyncio.to_thread(self._target, source, suffix)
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
                        binary, '-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-i', str(source), *arguments, str(partial),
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
                await asyncio.to_thread(self._trim, suffix)
                return target
            finally:
                self.locks.pop(target.name, None)

    async def video(self, source):
        if source.suffix == '.mp4':
            return source
        return await self.make(source, '.mp4', ('-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart'))

    async def thumbnail(self, source):
        return await self.make(source, '.jpg', ('-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5'))
