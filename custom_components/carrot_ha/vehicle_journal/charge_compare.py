"""Read-only comparison of a charge with the earlier ones, shown once its billed amount is saved.

A charge added by hand is compared from the request alone: a payload with a date is such a draft.

Runs while the amount is being stored, so the billed values come from the request and never from
the record being saved. Everything is read from the HA-local journal; nothing is fetched."""
from datetime import UTC, date as Date, datetime, time as Time
import json
from zoneinfo import ZoneInfo

from .store import stamp

MIN_KM = 5          # Shorter stretches say little about efficiency.
MIN_COVERAGE = 0.8  # Share of the distance that needs a measured energy.
MAX_LOSS = 0.3      # Above this the battery energy was not fully recorded.

_CHARGES = '''SELECT e.record_id,e.payment_id,e.accounting_date,e.actual_krw,e.estimated_krw,r.extra_json,
    m.started_at,m.ended_at,m.battery_charge_kwh,m.billed_charge_kwh,m.odometer_km,m.charge_mode,c.quality_json
    FROM expenses e JOIN records r ON r.vehicle_id=e.vehicle_id AND r.id=e.record_id
    LEFT JOIN expense_members x ON x.vehicle_id=e.vehicle_id AND x.expense_id=e.record_id
    LEFT JOIN records c ON c.vehicle_id=x.vehicle_id AND c.id=x.charge_id AND c.status='active'
    LEFT JOIN mobility m ON m.vehicle_id=c.vehicle_id AND m.record_id=c.id
    WHERE e.vehicle_id=? AND e.category='charging' AND (r.status='active' OR e.record_id=?)
    ORDER BY e.record_id,m.started_at'''


def _number(raw):
    if raw is None or raw == '':
        return None
    if isinstance(raw, bool):
        raise ValueError('충전 기록 값을 확인해 주세요.')
    value = float(raw)
    if not 0 <= value < float('inf'):
        raise ValueError('충전 기록 값을 확인해 주세요.')
    return value


def _total(values):
    return sum(values) if values and all(v is not None for v in values) else None


def _day_end(day, zone):
    """Without a time of day a charge counts as the last thing of its day."""
    return datetime.combine(Date.fromisoformat(day), Time.max, zone).astimezone(UTC)


def _charges(db, vehicle, key, zone):
    """Charging costs with the facts of their sessions; a cost without any time is placed by its date."""
    grouped = {}
    for row in db.execute(_CHARGES, (vehicle, key)):
        item = grouped.setdefault(row[0], {'id': row[0], 'payment_id': row[1], 'date': row[2], 'actual': row[3],
                                           'estimated': row[4], 'extra': json.loads(row[5]), 'sessions': []})
        if row[6]:
            item['sessions'].append(row[6:])
    result = []
    for item in grouped.values():
        sessions, extra = item.pop('sessions'), item.pop('extra')
        entered = extra.get('input') or {}
        modes = {s[5] for s in sessions}
        began = sessions[0][0] if sessions else extra.get('occurred_at') or _day_end(item['date'], zone).isoformat()
        item.update(
            start=stamp(began),
            end=max(stamp(s[1]) for s in sessions) if sessions else stamp(began),
            battery=_total([s[2] for s in sessions]),
            complete=bool(sessions) and not any(json.loads(s[6]).get('partial') for s in sessions),
            billed=entered.get('billed_charge_kwh', _total([s[3] for s in sessions])),
            odometer=entered.get('odometer_km') or next((s[4] for s in reversed(sessions) if s[4] is not None), None),
            mode=modes.pop() if len(modes) == 1 else entered.get('charge_mode') or 'unknown',
            price=entered.get('unit_price_krw') or extra.get('configured_unit_price'))
        result.append(item)
    return result


def _price(entered, cost, billed, battery):
    """An entered price first: points can lower the billed amount without changing the price."""
    if entered:
        return entered
    quantity = billed or battery
    return cost / quantity if cost and quantity else None


def _drive(db, vehicle, start, end):
    """Distance and km/kWh of the recorded trips between two charges."""
    rows = db.execute('''SELECT m.distance_km,m.drive_energy_kwh FROM mobility m
        JOIN records r ON r.vehicle_id=m.vehicle_id AND r.id=m.record_id
        WHERE m.vehicle_id=? AND r.kind='trip' AND r.origin='automatic' AND r.status='active'
        AND julianday(m.started_at)>=julianday(?) AND julianday(m.started_at)<julianday(?)
        AND m.distance_km IS NOT NULL''', (vehicle, start.isoformat(), end.isoformat())).fetchall()
    total = sum(km for km, _ in rows)
    known = sum(km for km, kwh in rows if kwh is not None)
    energy = sum(kwh for _, kwh in rows if kwh is not None)
    good = total >= MIN_KM and known >= total * MIN_COVERAGE and energy > 0
    return total or None, known / energy if good else None


def _draft(payload, zone):
    day, clock, mode = payload.get('date'), payload.get('time'), payload.get('charge_mode')
    try:
        last = _day_end(day, zone)
        # Written down today without a time: everything up to this moment came before it.
        start = datetime.combine(Date.fromisoformat(day), Time.fromisoformat(clock), zone).astimezone(UTC) if clock else last
        now = datetime.now(UTC)
        if not clock and datetime.combine(Date.fromisoformat(day), Time.min, zone) <= now < last:
            start = now
    except (TypeError, ValueError):
        raise ValueError('충전 날짜를 확인해 주세요.') from None
    return {'id': None, 'date': day, 'start': start, 'estimated': None, 'battery': None, 'complete': False,
            'billed': None, 'odometer': None, 'mode': mode if mode in ('slow', 'fast') else 'unknown'}


def compare(db, vehicle, payload, record_id=None, payment_id=None):
    cost = _number(payload.get('actual_krw'))
    if cost is None:
        raise ValueError('충전 금액을 확인해 주세요.')
    zone = ZoneInfo(db.execute('SELECT accounting_timezone FROM vehicles WHERE id=?', (vehicle,)).fetchone()[0])
    charges = _charges(db, vehicle, record_id or '', zone)
    if payload.get('date'):
        current = _draft(payload, zone)
    else:
        current = next((c for c in charges if (c['id'] == record_id if record_id else c['payment_id'] == payment_id)), None)
    if current is None:
        raise ValueError('충전 기록을 찾을 수 없어요.')
    billed = _number(payload.get('billed_charge_kwh')) or current['billed']
    odometer = _number(payload.get('odometer_km')) or current['odometer']
    price = _price(_number(payload.get('unit_price_krw')), cost, billed, current['battery'])
    battery = current['battery'] if current['complete'] and current['battery'] else None
    if battery and billed and not 0 < 1 - battery / billed <= MAX_LOSS:
        battery = None
    earlier = sorted((c for c in charges if c['id'] not in (current['id'], record_id) and c['start'] < current['start']),
                     key=lambda c: c['start'])
    result = {'current': {'date': current['date'], 'mode': current['mode'], 'cost_krw': cost,
                          'estimated_krw': current['estimated'], 'unit_price_krw': price, 'billed_kwh': billed,
                          'battery_kwh': battery, 'odometer_km': odometer},
              'previous': None, 'since': None, 'before': None}
    for old in reversed(earlier):
        # Estimated amounts are not a comparison; a free charge counts only with its entered price.
        old_price = _price(old['price'], old['actual'], old['billed'], old['battery']) if old['actual'] is not None else None
        if old['mode'] == current['mode'] and current['mode'] != 'unknown' and old_price:
            result['previous'] = {'date': old['date'], 'unit_price_krw': old_price}
            break
    if earlier:
        last = earlier[-1]
        driven, rate = _drive(db, vehicle, last['end'], current['start'])
        if odometer and last['odometer'] and odometer > last['odometer']:
            distance, start_odometer = odometer - last['odometer'], last['odometer']
        else:
            distance, start_odometer = driven, None
        days = (current['start'].astimezone(zone).date() - last['end'].astimezone(zone).date()).days
        result['since'] = {'date': last['date'], 'days': max(days, 0), 'distance_km': distance,
                           'odometer_km': start_odometer, 'km_per_kwh': rate}
        if len(earlier) > 1:
            result['before'] = {'km_per_kwh': _drive(db, vehicle, earlier[-2]['end'], last['start'])[1]}
    return result


def compare_journal(journal, payload, record_id=None, payment_id=None):
    with journal.connect() as db:
        return compare(db, journal.vehicle, payload, record_id, payment_id)
