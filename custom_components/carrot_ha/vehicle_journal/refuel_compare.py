"""Read-only comparison of a refuel draft with the previous refuel, shown after saving.

The draft is compared before (or while) it is stored, so the record being saved is
excluded by id. Intervals use the same full-to-full rule as efficiency.calculate.
"""
from datetime import date as Date
import re
from .efficiency import load, walk

DRAFT_ID = '__draft__'
CLOCK = re.compile(r'^\d{2}:\d{2}$')


def _number(payload, key):
    raw = payload.get(key)
    if raw is None or raw == '':
        return None
    if isinstance(raw, bool):
        raise ValueError('주유 기록 값을 확인해 주세요.')
    value = float(raw)
    if value != value or value < 0:
        raise ValueError('주유 기록 값을 확인해 주세요.')
    return value


def draft_row(payload):
    day = str(payload.get('date') or '')
    try:
        Date.fromisoformat(day)
    except ValueError:
        raise ValueError('주유 날짜를 확인해 주세요.') from None
    full = payload.get('full_tank')
    clock = payload.get('time')
    return {'id': DRAFT_ID, 'date': day, 'full': full if isinstance(full, bool) else None,
            'odometer': _number(payload, 'odometer_km'), 'liters': _number(payload, 'fuel_liters'),
            'price': _number(payload, 'unit_price_krw'),
            'estimated': payload.get('fuel_quantity_source') == 'estimated',
            'fuel': payload.get('fuel_type') or None,
            'time': clock if isinstance(clock, str) and CLOCK.match(clock) else None}


def _after_draft(row, draft):
    """Same-day rows clearly later than the draft are not 'previous'."""
    return bool(draft['time'] and isinstance(row.get('time'), str) and CLOCK.match(row['time']) and row['time'] > draft['time'])


def _record(row):
    return {'date': row['date'], 'unit_price_krw': row['price'], 'odometer_km': row['odometer'],
            'fuel_liters': row['liters'], 'full_tank': row['full']}


def _interval(item):
    return {'from': item['from'], 'to': item['to'], 'distance_km': item['distance_km'],
            'fuel_liters': item['fuel_liters'], 'efficiency_km_l': item['efficiency_km_l'],
            'partial_count': item['partial_count'], 'estimated': item['estimated']}


def compare(db, vehicle, payload, exclude=None):
    draft = draft_row(payload)
    by_day = load(db, vehicle, draft['date'])
    for day in list(by_day):
        rows = [r for r in by_day[day] if r['id'] != exclude and not (day == draft['date'] and _after_draft(r, draft))]
        if rows:
            by_day[day] = rows
        else:
            del by_day[day]
    earlier = [r for day in sorted(by_day) for r in by_day[day]]
    previous = earlier[-1] if earlier else None
    by_day.setdefault(draft['date'], []).append(draft)
    intervals, _, _ = walk(by_day, draft['date'], draft['date'])
    current = intervals[-1] if intervals and DRAFT_ID in intervals[-1]['record_ids'] else None
    prior = None
    if current:
        before = [i for i in intervals[:-1] if DRAFT_ID not in i['record_ids']]
        prior = before[-1] if before else None
    distance = None
    if previous and previous['odometer'] is not None and draft['odometer'] is not None and draft['odometer'] > previous['odometer']:
        distance = draft['odometer'] - previous['odometer']
    days = (Date.fromisoformat(draft['date']) - Date.fromisoformat(previous['date'])).days if previous else None
    return {'previous': _record(previous) if previous else None,
            'current': _record(draft),
            'distance_km': distance,
            'days': days,
            'current_interval': _interval(current) if current else None,
            'previous_interval': _interval(prior) if prior and current else None}


def compare_journal(journal, payload, exclude=None):
    with journal.connect() as db:
        return compare(db, journal.vehicle, payload, exclude)
