"""Estimate the unrecorded start of a trip from the previous arrival.

GPS can take minutes to get a fix after departure, so a recorded route may begin
well away from where the car was parked. This only adds a separate, clearly
labelled estimate: measured distance, duration, energy and route never change.
"""
import bisect
import math

from .trip_repair import finite, haversine, route_points, timestamp

MIN_GAP_M = 50          # below this it is GPS noise / the same parking lot
MAX_GAP_M = 5000
MAX_FIX_DELAY_S = 600   # a later first fix is an outage, not a departure
MAX_SPEED_MPS = 35      # straight-line speed bound while GPS was missing
PREBOOT_M = 500         # what may have been driven before recording started
ARRIVAL_FIX_S = 60      # previous last fix must really be the arrival
MAX_ACCURACY_M = 100
NEAR_M = 60             # an earlier drive must pass this close to both ends
MAX_HOP_M = 400         # an earlier drive must itself be recorded densely
ODOMETER_WINDOW_S = 900
ESTIMATE_VERSION = 1


def valid(point):
    if not isinstance(point, dict):
        return False
    lat, lon, accuracy = point.get('latitude'), point.get('longitude'), point.get('accuracyM')
    return (finite(lat) and finite(lon) and abs(lat) <= 90 and abs(lon) <= 180
            and (accuracy is None or finite(accuracy) and 0 <= accuracy <= MAX_ACCURACY_M))


def length(points):
    return sum(haversine(a, b) for a, b in zip(points, points[1:]))


def nearest(route, target, begin=0):
    """Index of the closest point within NEAR_M, or None."""
    margin = NEAR_M / 110000  # cheap latitude filter before the exact distance
    best = None
    for i in range(begin, len(route)):
        if abs(route[i]['latitude']-target['latitude']) > margin:
            continue
        distance = haversine(route[i], target)
        if distance <= NEAR_M and (best is None or distance < best[0]):
            best = distance, i
    return best[1] if best else None


def past_path(origin, first, covered, gap, history):
    """Road shape from an earlier recorded drive over the same stretch, or None.

    Uses only this car's own archive; no position is sent to a routing service.
    """
    best = None
    for route in history:
        i = nearest(route, origin)
        j = nearest(route, first, i+1) if i is not None else None
        if j is None or j-i < 2:
            continue
        part = [origin, *route[i+1:j], first]
        metres = length(part)
        if metres > max(gap*3, covered+PREBOOT_M) or any(haversine(a, b) > MAX_HOP_M for a, b in zip(part, part[1:])):
            continue
        if best is None or abs(metres-covered) < abs(best[0]-covered):
            best = metres, part
    return best


def infer(previous, trip, odometer=(None, None)):
    """Return (estimate | None, reason, measured metres the route does not show)."""
    before, route = route_points(previous or {}), route_points(trip)
    if not before or not route or not valid(before[-1]) or not valid(route[0]):
        return None, 'no_position', 0
    origin, first = before[-1], route[0]
    start, ended = timestamp(trip.get('started_at')), timestamp(previous.get('ended_at'))
    arrival, fix = (timestamp(p.get('t') or p.get('time')) for p in (origin, first))
    if None in (start, ended, arrival, fix) or ended > start:
        return None, 'bad_time', 0
    if abs(ended-arrival) > ARRIVAL_FIX_S:
        return None, 'arrival_unknown', 0
    gap, delay = haversine(origin, first), max(0, fix-start)
    if gap < MIN_GAP_M:
        return None, 'small_gap', 0
    if gap > MAX_GAP_M or delay > MAX_FIX_DELAY_S or gap > delay*MAX_SPEED_MPS + PREBOOT_M:
        return None, 'implausible_gap', 0
    total = trip.get('distance_m')
    covered = max(0, total-length([p for p in route if valid(p)])) if finite(total) else 0
    if gap > covered + PREBOOT_M:
        return None, 'distance_mismatch', 0
    estimate = {'latitude': origin['latitude'], 'longitude': origin['longitude'],
                'gap_m': round(gap), 'fix_delay_s': round(delay), 'source': 'previous_arrival'}
    # An unrecorded trip, towing or transport shows up on the odometer (1 km steps).
    a, b = odometer
    if not finite(a) or not finite(b):
        return None, 'odometer_unknown', covered
    if not 0 <= b-a <= 1 + math.ceil(gap*1.6/1000):
        return None, 'odometer_mismatch', covered
    return estimate, 'ok', covered


def boundary_odometer(samples, ended, start):
    """Last reading around the arrival and first reading after the departure."""
    times, fields = samples.times['odometer_km'], samples.fields['odometer_km']
    i, j = bisect.bisect_right(times, ended+90)-1, bisect.bisect_left(times, start)
    return (fields[times[i]][0] if i >= 0 and times[i] > ended-ODOMETER_WINDOW_S else None,
            fields[times[j]][0] if j < len(times) and times[j] < start+ODOMETER_WINDOW_S else None)


def update(trips, results, samples, old):
    """Set results[id]['start_estimate'] for {id: data}; reuse unchanged work."""
    order = sorted((timestamp(data.get('started_at')), key) for key, data in trips.items()
                   if timestamp(data.get('started_at')) is not None)
    routes = None
    for index, (start, key) in enumerate(order):
        results[key].pop('start_estimate', None)
        if not index:
            continue
        previous = order[index-1][1]
        ended = timestamp(trips[previous].get('ended_at'))
        if ended is None:
            continue
        estimate, reason, covered = infer(trips[previous], trips[key], boundary_odometer(samples, ended, start))
        source = [ESTIMATE_VERSION, previous, results[previous].get('route_digest'),
                  results[key].get('route_digest'), results[key]['fingerprint']]
        cached = (old.get(key) or {}).get('start_estimate')
        if cached and cached.get('source') == source and reason in ('ok', 'odometer_unknown'):
            # Raw state expires before the route does; keep the validated estimate.
            results[key]['start_estimate'] = cached
            continue
        if not estimate:
            continue
        if routes is None:
            routes = [(timestamp(trips[k].get('ended_at')), [p for p in route_points(trips[k]) if valid(p)]) for _, k in order]
        known = past_path(route_points(trips[previous])[-1], route_points(trips[key])[0], covered, estimate['gap_m'],
                          [route for end, route in routes[:index] if route and end is not None and end < start])
        if known:
            estimate['path'] = [{'latitude': p['latitude'], 'longitude': p['longitude']} for p in known[1]]
            estimate['path_m'] = round(known[0])
        results[key]['start_estimate'] = {'source': source, 'value': estimate}
