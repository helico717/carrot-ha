"""Infer a favorite from one continuously observed parking visit, not GPS age."""
from datetime import timedelta
import json
import math

from ..archive_codec import loads
from .stations import coordinates, distance_m
from .store import stamp

# A work budget, not an elapsed-time cutoff. Incomplete visits never qualify.
MAX_SAMPLES = 20000
MAX_GAP_S = 90
ANCHOR_M = 50


def valid_fix(data, observed):
    gps = data.get('gps') or {}
    try:
        coordinates(gps.get('latitude'), gps.get('longitude'))
        measured = stamp(gps.get('measured_at') or (data.get('field_measured_at') or {}).get('gps'))
        accuracy = gps.get('accuracyM')
        speed = gps.get('speedMps')
        if gps.get('fresh') is False or not 0 <= (observed - measured).total_seconds() <= 60:
            return None
        if type(accuracy) not in (int, float) or not math.isfinite(accuracy) or not 0 <= accuracy <= 50:
            return None
        if type(speed) not in (int, float) or not math.isfinite(speed) or speed < 0:
            return None
    except (ValueError, TypeError, AttributeError):
        return None
    return measured, gps


def _source_position_hint(db, vehicle, record_id, kind):
    """Return stored source_position from the record or its single linked charge."""
    targets = [record_id]
    if kind == 'expense':
        charge_row = db.execute(
            "SELECT charge_id FROM expense_members WHERE vehicle_id=? AND expense_id=?",
            (vehicle, record_id),
        ).fetchone()
        if charge_row:
            targets.append(charge_row[0])
    for target in targets:
        row = db.execute(
            "SELECT extra_json FROM records WHERE vehicle_id=? AND id=?",
            (vehicle, target),
        ).fetchone()
        if not row:
            continue
        pos = json.loads(row[0]).get('source_position') or {}
        lat, lon = pos.get('latitude'), pos.get('longitude')
        measured_at = pos.get('gps_measured_at') or pos.get('observed_at')
        try:
            coordinates(lat, lon)
            if measured_at:
                stamp(measured_at)
                return {'latitude': lat, 'longitude': lon, 'measured_at': measured_at}
        except (ValueError, TypeError, AttributeError):
            continue
    return None


def charge_edit_position(archive, journal, record_id):
    """Return the last valid fix as an editor hint for one automatic charge."""
    with journal.connect() as db:
        record = db.execute(
            "SELECT id,kind,extra_json FROM records WHERE vehicle_id=? AND id=? "
            "AND origin='automatic' AND status='active' AND kind IN ('charge','expense')",
            (journal.vehicle, record_id),
        ).fetchone()
        if not record:
            record = db.execute(
                "SELECT r.id,r.kind,r.extra_json FROM expenses e "
                "JOIN records r ON r.vehicle_id=e.vehicle_id AND r.id=e.record_id "
                "WHERE e.vehicle_id=? AND e.payment_id=? AND r.origin='automatic' AND r.status='active'",
                (journal.vehicle, record_id),
            ).fetchone()
        if not record:
            return None
        record_id, kind, raw = record
        loc = json.loads(raw).get('location')
        if loc and loc.get('latitude') is not None:
            return None
        if kind == 'expense':
            rows = db.execute("""
                SELECT m.started_at FROM expenses e
                JOIN expense_members x ON x.vehicle_id=e.vehicle_id AND x.expense_id=e.record_id
                JOIN records r ON r.vehicle_id=x.vehicle_id AND r.id=x.charge_id
                JOIN mobility m ON m.vehicle_id=r.vehicle_id AND m.record_id=r.id
                WHERE e.vehicle_id=? AND e.record_id=? AND e.category='charging'
                  AND e.payment_owner='ha_charge_payment' AND r.kind='charge'
                  AND r.origin='automatic' AND r.status='active'
                  AND (SELECT count(*) FROM expense_members
                       WHERE vehicle_id=e.vehicle_id AND expense_id=e.record_id)=1
            """, (journal.vehicle, record_id)).fetchall()
        else:
            rows = db.execute(
                "SELECT started_at FROM mobility WHERE vehicle_id=? AND record_id=?",
                (journal.vehicle, record_id),
            ).fetchall()
        fallback = _source_position_hint(db, journal.vehicle, record_id, kind) if len(rows) == 1 else None
    if len(rows) != 1:
        return None

    start = stamp(rows[0][0])
    low = start - timedelta(hours=24)
    best = None
    with archive.connect() as db:
        for observed, body in db.execute(
            "SELECT observed,body FROM events WHERE device=? AND kind='state' "
            "AND observed BETWEEN ? AND ? ORDER BY observed DESC LIMIT 5000",
            (journal.device, low.isoformat(), start.isoformat()),
        ):
            observed = stamp(observed)
            if best and observed <= best[0]:
                break
            fix = valid_fix(loads(body).get('data', {}), observed)
            if fix and low <= fix[0] <= start and (best is None or fix[0] > best[0]):
                best = fix
    if best is None:
        return fallback
    measured, gps = best
    return {'latitude': gps['latitude'], 'longitude': gps['longitude'], 'measured_at': measured.isoformat()}


def _verified_parked_point(samples, start, fix):
    """Verify continuous parking from the last valid GPS fix up to charge start."""
    measured, gps = fix
    parked_at = None
    last_parked = None
    for observed, data in reversed(samples):
        if observed < measured:
            continue
        wheel = (data.get('vehicle') or {}).get('wheel_speed_mps')
        if wheel is not None and (type(wheel) not in (int, float) or not math.isfinite(wheel) or wheel < 0):
            return None
        onroad = data.get('onroad')
        moving = onroad is True or data.get('driving') is True or (wheel is not None and wheel > 1)
        if last_parked is not None and (
            moving or (observed - last_parked).total_seconds() > MAX_GAP_S
        ):
            return None
        if onroad is False and not moving:
            if parked_at is None:
                parked_at = observed
            last_parked = observed
    if parked_at is None or parked_at > start or (start - last_parked).total_seconds() > MAX_GAP_S:
        return None
    # A newly measured moving fix while already parked contradicts continuity.
    if gps['speedMps'] > 1 and measured >= parked_at:
        return None
    return {
        'latitude': gps['latitude'], 'longitude': gps['longitude'],
        'gps_measured_at': measured.isoformat(), 'accuracy_m': gps['accuracyM'],
        'observed_at': samples[0][0].isoformat(),
        'parked_since': parked_at.isoformat(),
        'basis': 'charge_start_continuous_parking_gps',
    }


def select_visit(samples, start, fix, favorites):
    """Allow brief unknown onroad samples within an otherwise observed parking visit."""
    measured, gps = fix
    matches = [f for f in favorites if any(
        distance_m(gps['latitude'], gps['longitude'], a['latitude'], a['longitude']) <= ANCHOR_M
        for a in f.get('anchors') or [])]
    if len(matches) != 1:
        return None
    point = _verified_parked_point(samples, start, fix)
    if not point:
        return None
    point['basis'] = 'charge_start_continuous_parking_favorite'
    return matches[0], point


def continuous_parking_position(archive, journal, started):
    """Return a verified parked GPS point before charge start even if parked >10 minutes."""
    start = stamp(started)
    high = (start + timedelta(seconds=60)).isoformat()
    samples = []
    fix = None
    with archive.connect() as db:
        rows = db.execute("SELECT observed,body FROM events WHERE device=? AND kind='state' AND observed<=? ORDER BY observed DESC LIMIT ?",
                          (journal.device, high, MAX_SAMPLES))
        for observed, body in rows:
            observed = stamp(observed)
            if not samples:
                if abs((observed - start).total_seconds()) > MAX_GAP_S:
                    return None
            elif (samples[-1][0] - observed).total_seconds() > MAX_GAP_S:
                return None
            data = loads(body).get('data', {})
            samples.append((observed, data))
            if fix is None:
                candidate = valid_fix(data, observed)
                if candidate and candidate[0] <= start:
                    fix = candidate
            if fix and observed <= fix[0]:
                return _verified_parked_point(samples, start, fix)
    return None


def parking_favorite(archive, journal, started, favorites):
    """Only an existing automatic charge calls this path. Never geocode an old fix.

    Read backwards through this device's indexed telemetry until the last normal
    GPS fix. Missing coverage, a later drive, ambiguous favorites or exhausted
    work budget leave the record unassigned. No fixed GPS-age limit applies.
    """
    if not favorites or not any(f.get('anchors') for f in favorites):
        return None
    start = stamp(started)
    high = (start + timedelta(seconds=60)).isoformat()
    samples = []
    fix = None
    with archive.connect() as db:
        rows = db.execute("SELECT observed,body FROM events WHERE device=? AND kind='state' AND observed<=? ORDER BY observed DESC LIMIT ?",
                          (journal.device, high, MAX_SAMPLES))
        for observed, body in rows:
            observed = stamp(observed)
            if not samples:
                if abs((observed - start).total_seconds()) > MAX_GAP_S:
                    return None
            elif (samples[-1][0] - observed).total_seconds() > MAX_GAP_S:
                return None
            data = loads(body).get('data', {})
            samples.append((observed, data))
            if fix is None:
                candidate = valid_fix(data, observed)
                if candidate and candidate[0] <= start:
                    fix = candidate
            if fix and observed <= fix[0]:
                return select_visit(samples, start, fix, favorites)
    return None
