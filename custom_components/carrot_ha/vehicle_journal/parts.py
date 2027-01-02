"""Consumables the user tracks per vehicle: replacement interval, last replacement and what is left.

The journal database is the only place these are kept. Another integration that shows or alerts on them reads
`view` and writes through `save`, so its screens can never disagree with the journal.
"""
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
import json
import math
from uuid import uuid4

LIMIT = 50
COLUMNS = ('id', 'name', 'icon', 'interval_months', 'interval_km', 'start_date', 'start_odometer_km')


def add_months(value, months):
    index = value.year*12+value.month-1+months
    year, month = divmod(index, 12)
    return date(year, month+1, min(value.day, monthrange(year, month+1)[1]))


def _whole(value, limit, message):
    if value is None:
        return None
    if type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= limit:
        raise ValueError(message)
    return round(value) or None


def clean(part, today):
    """Validated column values of one consumable; the id is checked by the caller."""
    if not isinstance(part, dict) or set(part)-set(COLUMNS):
        raise ValueError('소모품 항목을 확인해 주세요.')
    name = part.get('name')
    if not isinstance(name, str) or not 0 < len(name.strip()) <= 40:
        raise ValueError('소모품 이름을 1~40자로 적어 주세요.')
    icon = part.get('icon')
    if icon is not None and (not isinstance(icon, str) or not icon.isascii() or not icon.isalnum() or len(icon) > 20):
        raise ValueError('아이콘을 확인해 주세요.')
    months = _whole(part.get('interval_months'), 600, '교체 기간을 확인해 주세요.')
    distance = _whole(part.get('interval_km'), 1000000, '교체 거리를 확인해 주세요.')
    if not months and not distance:
        raise ValueError('기간이나 거리 중 하나는 적어 주세요.')
    started = part.get('start_date') or None
    if started is not None:
        try:
            valid = date.fromisoformat(started).isoformat() == started
        except (TypeError, ValueError):
            valid = False
        if not valid:
            raise ValueError('날짜 형식을 확인해 주세요.')
        if started > today.isoformat():
            raise ValueError('바꾼 날짜는 오늘까지만 적을 수 있어요.')
    odometer = part.get('start_odometer_km')
    if odometer is not None and (type(odometer) not in (int, float) or not math.isfinite(odometer) or not 0 <= odometer <= 10000000):
        raise ValueError('누적거리를 확인해 주세요.')
    return dict(name=name.strip(), icon=icon, interval_months=months, interval_km=distance,
                start_date=started, start_odometer_km=odometer)


def _rows(db, vehicle, status):
    return [dict(zip(COLUMNS, row)) for row in db.execute(
        'SELECT '+','.join(COLUMNS)+' FROM consumable_parts WHERE vehicle_id=? AND status=? ORDER BY position,created_at,id',
        (vehicle, status))]


def latest_odometer(db, vehicle):
    """Odometer written on the latest dated record; a wrong older entry cannot win."""
    from .importers import numeric
    newest = None
    found = []
    for day, value in db.execute('''SELECT COALESCE(e.accounting_date,json_extract(r.extra_json,'$.input.date'),substr(m.started_at,1,10)) AS day,
            COALESCE(json_extract(r.extra_json,'$.input.odometer_km'),m.odometer_km,json_extract(r.extra_json,'$.import_source.fields."누적주행거리"')) AS odometer
            FROM records r LEFT JOIN expenses e ON e.vehicle_id=r.vehicle_id AND e.record_id=r.id
            LEFT JOIN mobility m ON m.vehicle_id=r.vehicle_id AND m.record_id=r.id
            WHERE r.vehicle_id=? AND r.status='active' AND odometer IS NOT NULL AND odometer!='' ORDER BY day DESC LIMIT 100''', (vehicle,)):
        try:
            value = numeric(value)
        except ValueError:
            continue
        if value is None or value <= 0:
            continue
        if newest is not None and day != newest:
            break
        newest = day
        found.append(value)
    return max(found) if found else None


def _replacements(db, vehicle):
    """{consumable id: replacements, newest first} from active maintenance records."""
    found = {}
    for key, day, title, memo, text, mobility in db.execute('''SELECT r.id,e.accounting_date,e.subcategory,e.memo,r.extra_json,m.odometer_km
            FROM expenses e JOIN records r ON r.vehicle_id=e.vehicle_id AND r.id=e.record_id
            LEFT JOIN mobility m ON m.vehicle_id=e.vehicle_id AND m.record_id=e.record_id
            WHERE e.vehicle_id=? AND r.status='active' AND e.category IN ('maintenance','tuning')
            ORDER BY e.accounting_date DESC,r.created_at DESC''', (vehicle,)):
        extra = json.loads(text)
        data = extra.get('input') or {}
        tags = data.get('consumable_tags')
        if not isinstance(tags, list):
            continue
        place = (extra.get('location') if 'location' in extra else data.get('location')) or {}
        odometer = data.get('odometer_km', mobility)
        for tag in dict.fromkeys(tags):
            found.setdefault(tag, []).append(dict(date=day, odometer_km=odometer, record_id=key, title=title or '',
                                                  memo=memo or '', place=place.get('name') or '', source='record'))
    return found


def describe(part, history, odometer, today):
    """What is left by distance and by time. Unknown stays None and is never counted as zero."""
    history = [dict(item) for item in history]
    started, distance = part['start_date'], part['start_odometer_km']
    same = next((item for item in history if started and item['date'] == started), None)
    if same:
        # The odometer entered for that replacement completes or corrects the record of the same day.
        if distance is not None:
            same.update(recorded_km=same['odometer_km'], odometer_km=distance)
    elif started or (distance is not None and not history):
        history.append(dict(date=started, odometer_km=distance, source='start'))
    history.sort(key=lambda item: item['date'] or '', reverse=True)
    for newer, older in zip(history, history[1:]):
        a, b = newer['odometer_km'], older['odometer_km']
        if a is not None and b is not None and a >= b:
            newer['ran_km'] = a-b
    last = history[0] if history else None
    result = dict(part, last=last, history=history, used_km=None, days_left=None, days_total=None, used_months=None, ratio=None)
    ratios = []
    if last and last['odometer_km'] is not None and odometer is not None:
        result['used_km'] = max(0, round(odometer-last['odometer_km']))
        if part['interval_km']:
            ratios.append(result['used_km']/part['interval_km'])
    if last and last['date']:
        began = date.fromisoformat(last['date'])
        months = (today.year-began.year)*12+today.month-began.month
        if add_months(began, months) > today:
            months -= 1
        result['used_months'] = max(0, months)
        if part['interval_months']:
            due = add_months(began, part['interval_months'])
            result.update(days_left=(due-today).days, days_total=(due-began).days)
            ratios.append(1-result['days_left']/result['days_total'])
    # Whichever limit is reached first decides.
    result['ratio'] = max(ratios) if ratios else None
    return result


def today_of(journal):
    return datetime.now(journal.tz).date()


def view(journal, live_odometer=None):
    with journal.lock, journal.connect() as db:
        parts = _rows(db, journal.vehicle, 'active')
        retired = _rows(db, journal.vehicle, 'deleted')
        history = _replacements(db, journal.vehicle) if parts or retired else {}
        odometer = live_odometer if live_odometer is not None else latest_odometer(db, journal.vehicle) if parts or retired else None
    today = today_of(journal)
    return {'odometer': {'km': odometer, 'live': live_odometer is not None},
            'parts': [describe(part, history.get(part['id'], []), odometer, today) for part in parts],
            'retired': retired}


def save(journal, parts, remove=(), create_ids=False):
    """Add, change and remove in one transaction. Removing keeps the values, so adding the same name continues it.

    `create_ids` lets a local integration bring consumables whose ids are already used in saved records."""
    if not isinstance(parts, list) or not isinstance(remove, (list, tuple)) or len(parts) > LIMIT or len(remove) > LIMIT:
        raise ValueError('소모품 목록을 확인해 주세요.')
    from .store import Conflict, now
    today = today_of(journal)
    with journal.lock, journal.connect() as db:
        for key in remove:
            db.execute("UPDATE consumable_parts SET status='deleted',updated_at=? WHERE vehicle_id=? AND id=?", (now(), journal.vehicle, key))
        for part in parts:
            value = clean(part, today)
            key = part.get('id')
            old = db.execute('SELECT status FROM consumable_parts WHERE vehicle_id=? AND id=?', (journal.vehicle, key)).fetchone() if key else None
            if key and not old and not (create_ids and isinstance(key, str) and len(key) <= 60):
                raise Conflict('소모품이 바뀌었어요. 새로고침해 주세요.')
            if not key:
                again = db.execute("SELECT id,start_date,start_odometer_km FROM consumable_parts WHERE vehicle_id=? AND name=? AND status='deleted' ORDER BY updated_at DESC",
                                   (journal.vehicle, value['name'])).fetchone()
                if again:
                    key, old = again[0], ('deleted',)
                    if value['start_date'] is None and value['start_odometer_km'] is None:
                        value.update(start_date=again[1], start_odometer_km=again[2])
            if db.execute("SELECT 1 FROM consumable_parts WHERE vehicle_id=? AND name=? AND status='active' AND id!=?",
                          (journal.vehicle, value['name'], key or '')).fetchone():
                raise ValueError('이미 등록한 이름이에요.')
            if old:
                db.execute('UPDATE consumable_parts SET '+','.join(k+'=?' for k in value)+",status='active',updated_at=? WHERE vehicle_id=? AND id=?",
                           (*value.values(), now(), journal.vehicle, key))
            else:
                position = db.execute('SELECT COALESCE(MAX(position),0)+1 FROM consumable_parts WHERE vehicle_id=?', (journal.vehicle,)).fetchone()[0]
                db.execute('INSERT INTO consumable_parts (vehicle_id,id,position,'+','.join(value)+',status,created_at,updated_at) VALUES ('+','.join('?'*(len(value)+6))+')',
                           (journal.vehicle, key or str(uuid4()), position, *value.values(), 'active', now(), now()))
        if db.execute("SELECT COUNT(*) FROM consumable_parts WHERE vehicle_id=? AND status='active'", (journal.vehicle,)).fetchone()[0] > LIMIT:
            raise ValueError(f'소모품은 {LIMIT}개까지 등록할 수 있어요.')


def offered(options, parts):
    """Items a maintenance record can name: the vehicle's consumables, then the items set in the options file."""
    known = {part['id'] for part in parts['parts']+parts['retired']}
    return [{'id': part['id'], 'label': part['name']} for part in parts['parts']]+[item for item in options if item['id'] not in known]


def left_text(part):
    """Short Korean wording of the limit that is reached first."""
    choices = []
    if part['interval_km'] and part['used_km'] is not None:
        left = part['interval_km']-part['used_km']
        choices.append((part['used_km']/part['interval_km'], f'{left:,}km 남음' if left > 0 else f'{-left:,}km 지남' if left < 0 else '교체할 때예요'))
    if part['interval_months'] and part['days_left'] is not None:
        left = abs(part['days_left'])
        text = f'{left}일' if left < 60 else f'{math.floor((left+1)/30.44)}개월'
        choices.append((1-part['days_left']/part['days_total'], text+(' 남음' if part['days_left'] > 0 else ' 지남') if left else '교체할 때예요'))
    return max(choices)[1] if choices else ''


def live_odometer(hass, runtime):
    """Odometer of the connected vehicle, or the one another integration reported for a manual vehicle."""
    if runtime.get('manual_vehicle'):
        value = runtime.get('reported_odometer_km')
    else:
        from ..vehicle import values
        value = values(runtime).get('odometer_km')
    return value if type(value) in (int, float) and math.isfinite(value) and value > 0 else None


def changed(hass, entry_id):
    from homeassistant.helpers.dispatcher import async_dispatcher_send
    async_dispatcher_send(hass, 'carrot_ha_parts_'+entry_id)
