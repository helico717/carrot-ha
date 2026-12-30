"""Conservative, reproducible historical trip derivation; never rewrites events."""
from .battery import MEB_INVALID_ENERGY_WH
import bisect
import hashlib
import json
from . import archive_codec, display_soc
import math
from datetime import datetime, timezone

VERSION = 7


def timestamp(value):
    try:
        dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
        return dt.timestamp() if dt.tzinfo else None
    except (AttributeError, TypeError, ValueError, OverflowError):
        return None


def finite(value):
    return type(value) in (int, float) and math.isfinite(value)


def fingerprint(data):
    return json.dumps([data.get(k) for k in ('started_at', 'ended_at', 'distance_m', 'duration_s', 'partial')])


def route_points(data):
    route = data.get('route') or (data.get('cloud_raw_trip') or {}).get('route') or []
    if isinstance(route, str):
        try:
            route = json.loads(route)
        except (ValueError, TypeError):
            return []
    return route if isinstance(route, list) else []


def route_digest(route):
    return hashlib.sha256(json.dumps(route, sort_keys=True).encode()).hexdigest() if route else None


def haversine(a, b):
    p, q = math.radians(a['latitude']), math.radians(b['latitude'])
    h = math.sin((q-p)/2)**2 + math.cos(p)*math.cos(q)*math.sin(math.radians(b['longitude']-a['longitude'])/2)**2
    return 12742000 * math.asin(min(1, math.sqrt(max(0, h))))


def route_summary(route, start, end):
    """Only use chronological, plausible points; never bridge arbitrary jumps."""
    if len(route) < 2:
        return None
    total = 0.0
    gaps = 0
    previous = None
    for point in route:
        if not isinstance(point, dict):
            return None
        lat, lon = point.get('latitude'), point.get('longitude')
        t = timestamp(point.get('t') or point.get('time'))
        accuracy = point.get('accuracyM')
        if (not finite(lat) or not finite(lon) or abs(lat) > 90 or abs(lon) > 180
                or t is None or not start-5 <= t <= end+5
                or (accuracy is not None and (not finite(accuracy) or not 0 <= accuracy <= 100))):
            return None
        if previous:
            pt, pp = previous
            dt = t-pt
            d = haversine(pp, point)
            if dt <= 0 or d > max(100, dt*60):
                return None
            total += d
            gaps += dt > 20
        previous = t, point
    return {'distance_m': round(total, 1), 'gap_count': gaps,
            'first_at': route[0].get('t') or route[0].get('time'),
            'last_at': route[-1].get('t') or route[-1].get('time')}


class Samples:
    def __init__(self, rows):
        self.fields = {'odometer_km': {}, 'battery_wh': {}, 'soc_percent': {}, display_soc.KEY: {}}
        self.invalid = {key: set() for key in self.fields}
        for row in rows:
            observed, odo, odo_at, wh, wh_at, measured, stale, charging, driving = row[:9]
            soc, soc_at = row[9:11] if len(row) > 9 else (None, None)
            candidate, candidate_at = row[11:13] if len(row) >= 13 else (None, None)
            for key, value, at in [('odometer_km', odo, odo_at), ('battery_wh', wh, wh_at), ('soc_percent', soc, soc_at), (display_soc.KEY, candidate, candidate_at)]:
                if key == display_soc.KEY and (not at or not display_soc.valid(value)):
                    continue
                t = timestamp(at or measured or observed)
                if t is None:
                    continue
                observed_t = timestamp(observed)
                if key == display_soc.KEY and observed_t is not None and t > observed_t+5:
                    continue
                if not finite(value) or value < 0 or stale:
                    if value is not None:
                        self.invalid[key].add(t)
                    continue
                if key == 'battery_wh' and value in MEB_INVALID_ENERGY_WH:
                    self.invalid[key].add(t)
                    continue
                if (key == 'battery_wh' and value > 150000) or (key == 'soc_percent' and value > 100):
                    continue
                # A repeated field measurement is one sample, not new evidence.
                self.fields[key].setdefault(t, (value, bool(charging), driving))
        self.times = {k: sorted(v) for k, v in self.fields.items()}
        self.invalid = {k: sorted(v-self.fields[k].keys()) for k,v in self.invalid.items()}

    def has_invalid(self, key, start, end):
        times = self.invalid[key]
        i = bisect.bisect_left(times, start)
        return i < len(times) and times[i] <= end

    def nearest(self, key, target, maximum=90):
        times = self.times[key]
        i = bisect.bisect_left(times, target)
        candidates = times[max(0, i-1):i+1]
        if not candidates:
            return None
        t = min(candidates, key=lambda x: abs(x-target))
        if abs(t-target) > maximum:
            return None
        value, charging, driving = self.fields[key][t]
        return {'at': t, 'value': value, 'gap_s': round(abs(t-target), 3),
                'charging': charging, 'driving': driving}

    def window(self, key, start, end):
        times = self.times[key]
        return [(t, self.fields[key][t]) for t in times[bisect.bisect_left(times,start):bisect.bisect_right(times,end)]]


def source_fingerprint(data):
    return json.dumps([data.get('distance_source'), data.get('distance_quality'), data.get('trip_measurements')], sort_keys=True)


def compatible_source(old_fp, new_fp):
    try:
        previous, current = json.loads(old_fp), json.loads(new_fp)
        if len(previous) == 2:
            previous.append(None)
        return previous == current
    except (TypeError, ValueError):
        return False


def derive(data, samples, old=None):
    fp = fingerprint(data)
    route = route_points(data)
    digest = route_digest(route)
    source_fp = source_fingerprint(data)
    start, end = timestamp(data.get('started_at')), timestamp(data.get('ended_at'))
    result = {'version': VERSION, 'fingerprint': fp, 'route_digest': digest,
              'source_fingerprint': source_fp, 'status': 'unchanged',
              'reason': 'insufficient_evidence', 'distance_m': None}
    if start is None or end is None or not 0 < end-start <= 86400:
        return result
    # Algorithm upgrades do not erase the last validated result. Source changes
    # and changed available routes do invalidate it. Version-1 records had no
    # source fingerprint, so migrate them only for the legacy GPS source.
    compatible = (old and old.get('fingerprint') == fp
                  and compatible_source(old.get('source_fingerprint', json.dumps([None, None, None])), source_fp)
                  and (not digest or old.get('route_digest') == digest))
    if compatible:
        result.update(old)
        result.update(version=VERSION, source_fingerprint=source_fp)
        if old.get('distance_m') is not None:
            result['distance_version'] = old.get('distance_version', old.get('version', 1))
        if old.get('energy'):
            result['energy_version'] = old.get('energy_version', old.get('version', 1))

    # Recover boundary SOC independently from distance/energy eligibility. This
    # is persisted so it survives raw-state retention and is never live SOC.
    for boundary, target in (('start', start), ('end', end)):
        key = boundary + '_measurement'
        wh = samples.nearest('battery_wh', target, maximum=30)
        soc = samples.nearest('soc_percent', target, maximum=30)
        if wh or soc:
            result[key] = {'battery_wh': wh['value'] if wh else None,
                           'soc_percent': soc['value'] if soc else None,
                           'at': wh['at'] if wh else soc['at']}
        elif samples.has_invalid('battery_wh', target-30, target+30):
            result.pop(key, None)
    measured = data.get('trip_measurements') or {}
    for boundary, target in (('start', start), ('end', end)):
        point = measured.get(boundary) or {}
        at = timestamp(point.get('at'))
        if at is not None and abs(at-target) <= 30:
            wh, soc = point.get('battery_wh'), point.get('soc_percent')
            if (finite(wh) and 0 <= wh <= 150000) or (finite(soc) and 0 <= soc <= 100):
                result[boundary+'_measurement'] = {'battery_wh':wh if finite(wh) and 0 <= wh <= 150000 else None,
                    'soc_percent':soc if finite(soc) and 0 <= soc <= 100 else None, 'at':at}

    # Display-only boundaries never affect the independently derived Wh energy.
    for boundary, target in (('start', start), ('end', end)):
        candidate = samples.nearest(display_soc.KEY, target, maximum=30)
        point = measured.get(boundary) or {}
        candidate_at = timestamp(point.get('display_soc_candidate_measured_at'))
        if display_soc.valid(point.get(display_soc.KEY)) and candidate_at is not None and abs(candidate_at-target) <= 30:
            candidate = {'value': point[display_soc.KEY], 'at': candidate_at}
        if candidate:
            result[boundary+'_display_soc'] = {'value': candidate['value'], 'at': candidate['at']}

    # Distance-only revisions do not change the battery measurement window.
    # Preserve its endpoints separately from the distance fingerprint.
    if old and old.get('energy'):
        try:
            same_window = json.loads(old['fingerprint'])[:2] == json.loads(fp)[:2]
        except (KeyError, ValueError, TypeError):
            same_window = False
        if same_window:
            result['energy'] = old['energy']
            result['energy_version'] = old.get('energy_version', old.get('version', 1))

    quality = data.get('distance_quality') or {}
    source = data.get('distance_source')
    incomplete_can = source == 'can_speed' and quality.get('complete') is False
    trusted_distance = ((source == 'can_speed' and quality.get('complete') is True)
                        or (source == 'odometer_gap_recovery' and quality.get('estimated') is True))
    summary = route_summary(route, start, end)
    # The retained geometric summary can be checked against late odometer data
    # after route thinning. An available but invalid route cannot use this path.
    if not route and compatible:
        summary = old.get('gps')
    if summary:
        result['gps'] = summary
    a, b = samples.nearest('odometer_km', start), samples.nearest('odometer_km', end)
    has_odometer = a is not None and b is not None
    if has_odometer:
        odo_m = (b['value']-a['value'])*1000
        window = samples.window('odometer_km', a['at'], b['at'])
        monotonic = all(y[1][0] >= x[1][0] for x,y in zip(window,window[1:]))
        result['odometer'] = {'start': a, 'end': b, 'distance_m': odo_m}
        result['route_verified'] = bool(summary and a['at'] < b['at'] and monotonic
            and 0 <= odo_m <= (end-start)*60
            and abs(summary['distance_m']-odo_m) <= max(2000, odo_m*0.03)
            and timestamp(summary['first_at'])-start <= 90
            and end-timestamp(summary['last_at']) <= 90)
    invalid_route = bool(route) and summary is None
    contradicted = (invalid_route or (has_odometer and not result.get('route_verified'))
                    or samples.has_invalid('odometer_km', start, end))
    if contradicted:
        result.update(distance_m=None, status='unchanged', reason='evidence_conflict', route_verified=False)
        result.pop('estimated', None)
        result.pop('distance_version', None)
    elif summary and has_odometer and result.get('route_verified'):
        raw = data.get('distance_m')
        gps_m = summary['distance_m']
        repairable_source = source in (None, 'legacy_gps') or incomplete_can
        if (not trusted_distance and repairable_source and (summary['gap_count'] or incomplete_can)
                and finite(raw) and raw >= 0 and gps_m-raw > max(200, raw*0.01) and gps_m >= 1000):
            result.update(distance_m=gps_m, status='corrected', estimated=True, distance_version=VERSION,
                          reason='gps_gap_reconstruction_odometer_checked')
        elif has_odometer and route:
            result.update(distance_m=None, status='unchanged', reason='no_supported_distance_loss')
            result.pop('estimated', None)
            result.pop('distance_version', None)

    # A corroborated route/odometer window validates existing CAN distance
    # even when no distance correction was necessary.
    result['distance_incomplete'] = (incomplete_can and result.get('distance_m') is None
                                     and not result.get('route_verified', False))
    result['efficiency_estimated'] = incomplete_can and result.get('route_verified', False)
    energy_eligible = (not result['distance_incomplete']
                       and (not data.get('partial') or trusted_distance or result.get('route_verified', False)))
    a, b = samples.nearest('battery_wh', start), samples.nearest('battery_wh', end)
    window = samples.window('battery_wh', min(start,a['at']) if a else start,
                            max(end,b['at']) if b else end)
    contaminated = any(v[1] for _,v in window) or samples.has_invalid('battery_wh', start, end)
    # Missing raw samples preserve prior evidence. Present conflicting evidence
    # clears it explicitly, including summary caches and legacy UI enrichment.
    result['energy_charging'] = any(v[1] for _,v in window)
    result['energy_rejected'] = not energy_eligible or contaminated
    if a and b:
        result.pop('energy', None)
        boundary_gap = a['gap_s']+b['gap_s']
        energy = a['value']-b['value']
        implausible_power = (end > start) and (abs(energy)*3600/(end-start) > 250000)
        if implausible_power:
            result['energy_rejected'] = True
        valid = (energy_eligible and not contaminated and not implausible_power and a['at'] < b['at']
                 and (boundary_gap <= min(90, max(45, (end-start)*0.1))
                      or (a['gap_s'] <= 35 and b['gap_s'] <= 35 and boundary_gap <= (end-start)*0.5)))
        if valid:
            result['energy'] = {'start': a, 'end': b, 'energy_wh': round(energy,1),
                               'summary_eligible': a['at'] >= start and b['at'] <= end}
            result['energy_version'] = VERSION
    # The daemon records high-cadence boundaries outside the telemetry cadence.
    ma, mb = measured.get('start') or {}, measured.get('end') or {}
    ta, tb = timestamp(ma.get('at')), timestamp(mb.get('at'))
    wa, wb = ma.get('battery_wh'), mb.get('battery_wh')
    if (measured.get('complete') is True and energy_eligible and not contaminated
            and finite(wa) and finite(wb) and wa not in MEB_INVALID_ENERGY_WH and wb not in MEB_INVALID_ENERGY_WH
            and 0 <= wa <= 150000 and 0 <= wb <= 150000
            and ta is not None and tb is not None and ta < tb
            and abs(ta-start) <= 35 and abs(tb-end) <= 35
            and abs(wa-wb)*3600/(tb-ta) <= 250000):
        result['energy'] = {'start':{'value':wa,'at':ta}, 'end':{'value':wb,'at':tb},
                           'energy_wh':round(wa-wb,1),'summary_eligible':True}
        result['energy_version'] = VERSION
    # An incomplete daemon sequence does not invalidate independently verified
    # archive boundaries. Keep its endpoints for SOC, but require archive
    # evidence (or a complete daemon sequence) to establish trip energy.
    if result['energy_rejected']:
        result.pop('energy', None)
        result.pop('energy_version', None)
    return result


# Telemetry cadence often puts the nearest battery sample a few seconds outside
# the trip (October 2026: at most 15 s). Such energy is still this trip's when
# no neighbouring trip shares that slack and no charging was seen (checked in derive).
# Samples 30 s outside stay excluded (test_monthly_energy).
SUMMARY_BOUNDARY_SLACK_S = 20


def summary_eligible(energy, start, end, previous_end=None, next_start=None):
    a, b = (energy.get('start') or {}).get('at'), (energy.get('end') or {}).get('at')
    if not finite(a) or not finite(b):
        return False
    if a >= start and b <= end:
        return True
    return (start-a <= SUMMARY_BOUNDARY_SLACK_S and b-end <= SUMMARY_BOUNDARY_SLACK_S
            and (previous_end is None or a >= previous_end)
            and (next_start is None or b <= next_start))


def relax_summary_boundaries(windows, results):
    """Allow near-boundary energy in summaries when it cannot belong to a neighbouring trip."""
    ordered = sorted(windows, key=lambda item: (item[1], item[2]))
    latest_end = None
    for index, (key, start, end) in enumerate(ordered):
        energy = results[key].get('energy')
        if energy and not energy.get('summary_eligible'):
            next_start = ordered[index+1][1] if index+1 < len(ordered) else None
            if summary_eligible(energy, start, end, latest_end, next_start):
                results[key]['energy'] = {**energy, 'summary_eligible': True}
        latest_end = end if latest_end is None else max(latest_end, end)


# State evidence a trip can use lies within this distance of its start/end:
# nearest() 90 s, has_invalid() 30 s, trip_start odometer 900 s (+90 s).
INPUT_MARGIN_S = 1800


def inputs_signature(db, device):
    """Digest of everything refresh() reads for this device, without decoding states.

    The trip bodies, plus the state rows (identity only) observed near each trip.
    New states while parked, far from any trip, leave it unchanged, so a refresh
    can be skipped: refresh() is a fixed point for unchanged inputs.
    """
    from . import trip_start
    digest = hashlib.sha256(json.dumps([VERSION, trip_start.ESTIMATE_VERSION, INPUT_MARGIN_S]).encode())
    states = db.execute("SELECT observed,rowid FROM events WHERE device=? AND kind='state' ORDER BY observed", (device,)).fetchall()
    times, prefix = [], [(0, 0)]
    for observed, rowid in states:
        t = timestamp(observed)
        times.append(t if t is not None else float('-inf'))
        count, total = prefix[-1]
        prefix.append((count + 1, total + rowid))
    for key, body, started, ended in db.execute(
            "SELECT id,body,json_extract(body,'$.data.started_at'),json_extract(body,'$.data.ended_at') "
            "FROM events WHERE device=? AND kind='trip' ORDER BY id", (device,)):
        digest.update(json.dumps([key, hashlib.sha256(body.encode()).hexdigest()]).encode())
        start = timestamp(started) if isinstance(started, str) else None
        end = timestamp(ended) if isinstance(ended, str) else None
        if start is None:
            continue
        end = end if end is not None and end >= start else start
        lo = bisect.bisect_left(times, start - INPUT_MARGIN_S)
        hi = bisect.bisect_right(times, end + INPUT_MARGIN_S)
        digest.update(json.dumps([prefix[hi][0] - prefix[lo][0], prefix[hi][1] - prefix[lo][1]]).encode())
    return digest.hexdigest()


def state_windows(trips):
    """Merged observed ranges around the trips: the same states inputs_signature() covers."""
    ranges = []
    for _, body in trips:
        data = archive_codec.loads(body)['data']
        start, end = timestamp(data.get('started_at')), timestamp(data.get('ended_at'))
        if start is None:
            continue
        end = end if end is not None and end >= start else start
        ranges.append((start - INPUT_MARGIN_S, end + INPUT_MARGIN_S))
    merged = []
    for lower, upper in sorted(ranges):
        if merged and lower <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], upper)
        else:
            merged.append([lower, upper])
    return [tuple(datetime.fromtimestamp(t, timezone.utc).isoformat() for t in pair) for pair in merged]


def refresh(db, device):
    trips = db.execute("SELECT id,body FROM events WHERE device=? AND kind='trip'", (device,)).fetchall()
    if not trips:
        return
    rows = []
    for lower, upper in state_windows(trips):
        rows += db.execute("""SELECT observed,
        json_extract(body,'$.data.odometer_km'), json_extract(body,'$.data.field_measured_at.odometer_km'),
        json_extract(body,'$.data.battery_wh'), json_extract(body,'$.data.field_measured_at.battery_wh'),
        json_extract(body,'$.data.measured_at'), json_extract(body,'$.data.stale'),
        json_extract(body,'$.data.charging'), json_extract(body,'$.data.driving'),
        json_extract(body,'$.data.soc_percent'), json_extract(body,'$.data.field_measured_at.soc_percent'),
        json_extract(body,'$.data.display_soc_candidate_percent'), json_extract(body,'$.data.field_measured_at.display_soc_candidate_percent')
        FROM events WHERE device=? AND kind='state' AND observed>=? AND observed<=? ORDER BY observed""",
        (device, lower, upper)).fetchall()
    samples = Samples(rows)
    stored = dict(db.execute('SELECT id,body FROM trip_derivations WHERE device=?',(device,)))
    old = {key: json.loads(body) for key,body in stored.items()}
    results, windows, sources = {}, [], {}
    for key, body in trips:
        data = archive_codec.loads(body)['data']
        sources[key] = data
        results[key] = derive(data, samples, old.get(key))
        start, end = timestamp(data.get('started_at')), timestamp(data.get('ended_at'))
        if start is not None and end is not None:
            windows.append((key, start, end))
    relax_summary_boundaries(windows, results)
    from . import trip_start  # imports this module's helpers
    trip_start.update(sources, results, samples, old)
    for key, result in results.items():
        if key in stored and old[key] == result:
            continue  # an identical rewrite (key order aside) would only wake the journal queue
        db.execute('INSERT INTO trip_derivations VALUES (?,?,?) ON CONFLICT(device,id) DO UPDATE SET body=excluded.body',
                   (device,key,json.dumps(result,allow_nan=False)))


def apply(event, derived):
    data = event['data']
    quality = data.get('distance_quality') or {}
    if quality.get('estimated') is True:
        data['distance_estimated'] = True
    if (not derived or derived.get('fingerprint') != fingerprint(data)
            or derived.get('source_fingerprint', source_fingerprint(data)) != source_fingerprint(data)):
        return event
    # Display-only; meaningless once retention has removed the route itself.
    if derived.get('start_estimate') and route_points(data):
        data['estimated_start'] = derived['start_estimate']['value']
    for boundary in ('start', 'end'):
        point = derived.get(boundary+'_display_soc')
        if point and display_soc.valid(point.get('value')):
            data[boundary+'_display_soc_percent'] = point['value']
            data[boundary+'_display_soc_measured_at'] = datetime.fromtimestamp(point['at'], timezone.utc).isoformat()
    data['energy_charging'] = derived.get('energy_charging', False)
    data['energy_rejected'] = derived.get('energy_rejected', False)
    data['distance_incomplete'] = derived.get('distance_incomplete', False)
    data['efficiency_estimated'] = derived.get('efficiency_estimated', False)
    if derived.get('distance_m') is not None:
        data['distance_raw_m'] = data['distance_m']
        data['distance_m'] = derived['distance_m']
        data['distance_source'] = derived['reason']
        data['distance_estimated'] = True
        data['distance_correction_version'] = derived.get('distance_version', derived['version'])
    for boundary in ('start', 'end'):
        point = derived.get(boundary+'_measurement')
        if point:
            data[boundary+'_battery_wh'] = point.get('battery_wh')
            data[boundary+'_soc_percent'] = point.get('soc_percent')
            data[boundary+'_measured_at'] = datetime.fromtimestamp(point['at'], timezone.utc).isoformat()
    if data['energy_rejected']:
        data.pop('energy_wh', None)
        data.pop('energy_kwh', None)
        data.pop('efficiency_km_kwh', None)
    if derived.get('energy'):
        energy = derived['energy']
        data['start_battery_wh'] = energy['start']['value']
        data['end_battery_wh'] = energy['end']['value']
        data['energy_wh'] = energy['energy_wh']
        data['energy_verified'] = True
        data['energy_verified_for_summary'] = energy.get('summary_eligible', False)
    return event
