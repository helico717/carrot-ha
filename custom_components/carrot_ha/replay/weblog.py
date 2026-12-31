"""A drive log for Modern Carrot Web's own player, written from the stored replay of one minute.

The page draws its HUD, speed and events from an openpilot log. HA keeps no raw logs, so this writes a small one
(Cap'n Proto, packed with zstd where Python has it) with the values the replay has. Values it lacks stay at the schema's default.
Field positions come from openpilot's log schema, which only ever appends fields.
"""
from array import array
import gzip
import json
import struct
import sys

try:
    from compression import zstd  # Python 3.14
except ImportError:
    zstd = None

BASE_NS = 10 ** 12  # the log's clock; only differences matter
FRAME_NS = 50_000_000
GEARS = {name: index for index, name in enumerate('?PDNRSLBEM')}
STATES = ('disabled', 'preEnabled', 'enabled', 'softDisabling', 'overriding')
LANE_CHANGES = ('off', 'preLaneChange', 'laneChangeStarting', 'laneChangeFinishing')
DIRECTIONS = ('none', 'left', 'right')
SETTINGS = {'ShowDeviceState': b'0', 'ShowTpms': b'0'}  # not in the replay: hide memory, temperatures and tyres instead of showing 0


class Message:
    """One log event in one segment. Positions are in words of 8 bytes."""

    def __init__(self, which, at_ns):
        self.data = bytearray(8)
        self.root = self.struct(0, 2, 1)
        self.set('<Q', self.root, 0, at_ns)
        self.set('<H', self.root, 4, which)

    def set(self, form, at, index, value):
        struct.pack_into(form, self.data, at * 8 + index * struct.calcsize(form), value)

    def bit(self, at, index, value):
        if value:
            self.data[at * 8 + (index >> 3)] |= 1 << (index & 7)

    def room(self, words):
        at = len(self.data) // 8
        self.data += bytes(words * 8)
        return at

    def point(self, pointer, target, kind, high):
        struct.pack_into('<II', self.data, pointer * 8, (target - pointer - 1) << 2 | kind, high)

    def struct(self, pointer, words, pointers):
        at = self.room(words + pointers)
        self.point(pointer, at, 0, words | pointers << 16)
        return at

    def structs(self, pointer, count, words, pointers):
        """Positions of a list's structs."""
        size = words + pointers
        at = self.room(1 + count * size)
        self.point(pointer, at, 1, 7 | count * size << 3)
        struct.pack_into('<II', self.data, at * 8, count << 2, words | pointers << 16)
        return [at + 1 + i * size for i in range(count)]

    def floats(self, pointer, values):
        values = array('f', values)
        if sys.byteorder == 'big':
            values.byteswap()
        raw = values.tobytes()
        at = self.room((len(raw) + 7) // 8)
        self.data[at * 8:at * 8 + len(raw)] = raw
        self.point(pointer, at, 1, 4 | len(values) << 3)

    def text(self, pointer, value):
        if value:
            raw = str(value).encode() + b'\0'
            at = self.room((len(raw) + 7) // 8)
            self.data[at * 8:at * 8 + len(raw)] = raw
            self.point(pointer, at, 1, 2 | len(raw) << 3)

    def blob(self, pointer, raw):
        at = self.room((len(raw) + 7) // 8)
        self.data[at * 8:at * 8 + len(raw)] = raw
        self.point(pointer, at, 1, 2 | len(raw) << 3)

    def payload(self, words, pointers):
        return self.struct(self.root + 2, words, pointers)

    def done(self):
        return struct.pack('<II', 0, len(self.data) // 8) + self.data


def known(value, default=0.):
    return default if value is None else value


def index_of(names, value):
    return names.index(value) if value in names else 0


def init_data(at, wall_ns):
    m = Message(0, at)
    p = m.payload(2, 21)
    m.set('<H', p, 0, 7)  # mici: the page then shows the comma four's screen
    m.set('<Q', p, 1, wall_ns)
    entries = m.structs(m.struct(p + 2 + 14, 0, 1), len(SETTINGS), 0, 2)
    for entry, (key, value) in zip(entries, SETTINGS.items()):
        m.text(entry, key)
        m.blob(entry + 1, value)
    return m.done()


def camera_index(at, frame, segment):
    m = Message(88, at)
    p = m.payload(6, 0)
    m.set('<I', p, 0, frame)
    m.set('<H', p, 2, 6)
    m.set('<i', p, 3, segment)
    m.set('<I', p, 4, frame)
    m.set('<Q', p, 3, at)
    m.set('<Q', p, 4, at)
    return m.done()


def device_state(at):
    m = Message(5, at)
    p = m.payload(15, 10)
    m.bit(p, 192, True)  # started: recordings exist only then
    m.set('<f', p, 4, float('nan'))  # free space is not known
    return m.done()


def panda_states(at):
    m = Message(79, at)
    p = m.structs(m.root + 2, 1, 9, 5)[0]
    m.bit(p, 64, True)
    m.set('<H', p, 5, 10)
    return m.done()


def driver_monitoring(at):
    m = Message(149, at)
    m.bit(m.payload(5, 3), 80, True)  # not in the replay: shown as off, not as waiting for the camera
    return m.done()


def gps(at, fix):
    m = Message(47, at)
    m.bit(m.payload(8, 1), 480, fix)
    return m.done()


def car_state(at, row, gear):
    meta = row[17]
    m = Message(21, at)
    p = m.payload(33, 14)
    speed = known(row[1]) / 3.6
    m.set('<f', p, 0, speed)
    m.set('<f', p, 4, known(row[2]))
    m.set('<f', p, 7, known(row[3]))
    m.set('<f', p, 14, known(meta.get('clusterKph')) / 3.6 or speed)
    m.set('<f', p, 18, known(meta.get('vCruise')))
    m.set('<f', p, 19, known(meta.get('vCruiseCluster')))
    m.set('<H', p, 5, GEARS.get(gear, 0))
    for index, value in ((64, row[4]), (65, row[5]), (67, meta.get('standstill')), (69, meta.get('leftBlinker')), (70, meta.get('rightBlinker')),
                         (74, True), (352, meta.get('leftBlindspot')), (353, meta.get('rightBlindspot'))):
        m.bit(p, index, value)
    return m.done()


def car_control(at, row):
    m = Message(22, at)
    p = m.payload(4, 7)
    m.bit(p, 0, row[17].get('enabled'))
    m.bit(p, 2, row[6])
    m.bit(p, 3, row[7])
    return m.done()


def selfdrive_state(at, meta):
    m = Message(128, at)
    p = m.payload(4, 3)
    m.set('<H', p, 0, index_of(STATES, meta.get('state')))
    m.bit(p, 16, meta.get('enabled'))
    m.bit(p, 17, meta.get('enabled') and meta.get('state') != 'preEnabled')
    m.set('<H', p, 2, known(meta.get('alertStatus'), 0))
    m.set('<H', p, 3, known(meta.get('alertSize'), 0))
    for pointer, key in enumerate(('alertText1', 'alertText2', 'alertType')):
        m.text(p + 4 + pointer, meta.get(key))
    return m.done()


def lead_data(m, p, distance, relative, left, speed, track=None):
    for index, value in ((0, distance), (1, left), (2, relative), (4, speed + known(relative)), (8, speed + known(relative))):
        m.set('<f', p, index, known(value))
    m.bit(p, 321, True)
    m.bit(p, 322, track is not None and track >= 0)
    m.set('<i', p, 13, (-1 if track is None else track) ^ -1)  # the schema's default is -1


def radar_state(at, row):
    meta, speed = row[17], known(row[1]) / 3.6
    m = Message(12, at)
    p = m.payload(5, 15)
    side = [item for item in meta.get('side') or [] if item[2] is not None and item[3] is not None]
    if row[10] is not None:
        lead_data(m, m.struct(p + 5 + 1, 9, 0), row[10], row[11], row[16], speed)
    if meta.get('leadTwo') and meta['leadTwo'][0] is not None:
        lead_data(m, m.struct(p + 5 + 2, 9, 0), meta['leadTwo'][0], meta['leadTwo'][1], meta['leadTwo'][2], speed)
    for pointer, which in ((8, -1), (9, 1)):
        items = [item for item in side if item[0] == which]
        for at_, (_, track, distance, left, relative) in zip(m.structs(p + 5 + pointer, len(items), 9, 0), items) if items else ():
            lead_data(m, at_, distance, relative, left, speed, track)
    return m.done()


def calibration(at, camera):
    m = Message(18, at)
    p = m.payload(2, 8)
    m.set('<H', p, 1, 1)
    m.floats(p + 2 + 4, camera[:3])
    m.floats(p + 2 + 7, camera[3:4])
    return m.done()


def carrot_man(at, sign):
    m = Message(105, at)
    p = m.payload(15, 10)
    if sign:
        m.set('<i', p, 2, 4 if sign.get('isSection') else 1)
        m.set('<i', p, 3, int(known(sign.get('rawLimitKph'), 0)))
        m.set('<i', p, 4, int(known(sign.get('distM'), 0)))
    return m.done()


def model(at, frame, row):
    meta = row[17]
    m = Message(73, at)
    p = m.payload(6, 22)
    m.set('<I', p, 0, frame)
    m.set('<Q', p, 2, at)

    def line(pointers, points):
        # The same as m.floats for each axis, written in one go: a minute holds about 8,000 of these lines.
        values = array('f', [value / 100 for value in points])
        if sys.byteorder == 'big':
            values.byteswap()
        for axis in range(3):
            raw = values[axis::3].tobytes()
            struct.pack_into('<II', m.data, (pointers + axis) * 8, (len(m.data) // 8 - pointers - axis - 1) << 2 | 1, 4 | len(raw) << 1)
            m.data += raw + bytes(-len(raw) % 8)

    line(m.struct(p + 6, 0, 7), row[13])
    outer = meta.get('outer') or [[], []]
    for at_, points in zip(m.structs(p + 6 + 4, 4, 0, 7), (outer[0], row[14], row[15], outer[1])):
        line(at_, points)
    m.floats(p + 6 + 5, [known(v) for v in meta.get('laneLineProbs') or []])
    edges = meta.get('edges') or []
    for at_, points in zip(m.structs(p + 6 + 6, len(edges), 0, 7), edges):
        line(at_, points)
    m.floats(p + 6 + 10, [known(v, 1.) for v in meta.get('edgeStd') or []])
    change = m.struct(p + 6 + 8, 12, 8)
    m.set('<H', change, 9, index_of(LANE_CHANGES, meta.get('laneChangeState')))
    m.set('<H', change, 10, index_of(DIRECTIONS, meta.get('laneChangeDirection')))
    return m.done()


def build(hud, vehicle, info, segment):
    """The log of one minute as bytes."""
    gear_at, rows, hz = vehicle['cols'].index('gear'), vehicle['rows'], vehicle['hz']
    out = [init_data(BASE_NS, (info.get('started_ms') or 0) * 1_000_000)]
    frames = {round(row[0] * 20): row for row in hud}
    for frame in range(max(frames) + 1):
        at, row = BASE_NS + frame * FRAME_NS, frames.get(frame)
        out.append(camera_index(at, frame, segment))
        if frame % 10 == 0:
            out.append(device_state(at))
            out.append(gps(at, any(abs(point[0] - frame / 20) < 2 for point in info.get('route') or [])))
        if frame % 2 == 0:
            out.append(panda_states(at))
            out.append(driver_monitoring(at))
        if row is None:
            continue
        gear = rows[min(len(rows) - 1, int(row[0] * hz))][gear_at] if rows else None
        out += car_state(at, row, gear), car_control(at, row), selfdrive_state(at, row[17]), radar_state(at, row)
        if frame % 5 == 0 or frame == min(frames):
            if row[12] and None not in row[12][:3]:
                out.append(calibration(at, row[12]))
            out.append(carrot_man(at, row[17].get('cam')))
        out.append(model(at, frame, row))
    return b''.join(out)


def write(folder, segment, target):
    """Write the log of a stored minute. info.json.gz and the others are the replay's own files."""
    hud, vehicle, info = (json.loads(gzip.decompress((folder / f'{name}.json.gz').read_bytes())) for name in ('hud', 'pt', 'info'))
    partial = target.with_name(target.name + '.tmp')
    data = build(hud, vehicle, info, segment)
    partial.write_bytes(zstd.compress(data, 1) if zstd else data)  # 4 MB becomes 0.7 MB
    partial.replace(target)
    return target
