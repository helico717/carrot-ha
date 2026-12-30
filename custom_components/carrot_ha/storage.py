from .battery import DEFAULT_SOC_CAPACITY_KWH
from contextlib import contextmanager
"""SQLite archive with durable acknowledgements and persistent deduplication."""
import bisect
import math
import sqlite3
import threading
import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from .protocol import validate
from . import archive_codec, display_soc
import logging
import shutil

_LOGGER = logging.getLogger(__name__)
from . import trip_repair
from . import assist_stats

from .charge_costs import ChargeCosts

class Archive(ChargeCosts):
    def __init__(self, path, charge_timezone="Asia/Seoul"):
        self.journal_guard = None
        self.charge_timezone = charge_timezone
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.path = str(path)
        self._derived_ready = set()
        self.revision = 0
        self._derived_lock = threading.RLock()
        self._compression_write_lock = threading.RLock()
        self.assist_revision = 0
        self._assist_cache = {}
        self._enable_wal()
        with self.connect() as db:
            db.execute('CREATE TABLE IF NOT EXISTS events (device TEXT, id TEXT, observed TEXT, kind TEXT, body TEXT, PRIMARY KEY(device,id))')
            db.execute('CREATE TABLE IF NOT EXISTS trip_derivations (device TEXT, id TEXT, body TEXT, PRIMARY KEY(device,id))')
            db.execute('CREATE TABLE IF NOT EXISTS trip_energy (device TEXT, id TEXT, fingerprint TEXT, distance_km REAL, energy_kwh REAL, PRIMARY KEY(device,id))')
            # Inputs of the last trip derivation; outside the journal queue triggers.
            db.execute('CREATE TABLE IF NOT EXISTS trip_derivation_inputs (device TEXT PRIMARY KEY, signature TEXT NOT NULL, refreshed REAL NOT NULL)')
            db.execute('CREATE INDEX IF NOT EXISTS history ON events(device,observed)')
            db.execute('CREATE INDEX IF NOT EXISTS idx_events_kind_observed ON events(kind,observed)')
            db.execute('CREATE INDEX IF NOT EXISTS events_device_kind_observed ON events(device,kind,observed DESC)')
            db.execute("CREATE INDEX IF NOT EXISTS events_started ON events(device,kind,julianday(COALESCE(json_extract(body,'$.data.started_at'),observed)) DESC)")

            from .state_projection import initialize
            initialize(db)
            self.init_charge_costs(db)
            # Permanent assist statistics; purge_expired never touches these tables.
            assist_stats.init(db)
            db.execute('CREATE TABLE IF NOT EXISTS journal_outbox (device TEXT PRIMARY KEY, generation INTEGER NOT NULL, acknowledged INTEGER NOT NULL DEFAULT 0)')
            db.execute('INSERT OR IGNORE INTO journal_outbox(device,generation) SELECT DISTINCT device,1 FROM events')
            # Device-specific queue triggers avoid scanning all history per mutation.
            for table in ('events','trip_derivations','trip_energy','charge_summaries',
                          'charge_payments','charge_payment_parts','charge_exclusions','charge_deletions'):
                for operation, row in (('INSERT','NEW'),('UPDATE','NEW'),('DELETE','OLD')):
                    db.execute(f"""CREATE TRIGGER IF NOT EXISTS journal_{table}_{operation.lower()}
                        AFTER {operation} ON {table} BEGIN
                        INSERT INTO journal_outbox(device,generation) VALUES ({row}.device,1)
                        ON CONFLICT(device) DO UPDATE SET generation=generation+1;
                        END""")

    def _enable_wal(self):
        """Let saves commit while a long read runs; the mode is stored in the file."""
        db = sqlite3.connect(self.path, timeout=15)
        try:
            db.execute('PRAGMA journal_mode=WAL').fetchone()
        except sqlite3.OperationalError as error:
            _LOGGER.warning('Archive stays in its current journal mode until the next start: %s', error)
        finally:
            db.close()

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.create_function("carrot_unpack", 1, archive_codec.unpack, deterministic=True)
        try:
            with db:
                yield db
        finally:
            db.close()

    @property
    def compression_enabled(self):
        return Path(self.path + '.compression-enabled').exists()

    def _stored_body(self, body):
        return archive_codec.pack(body) if self.compression_enabled else body

    def set_compression(self, enabled):
        with self._compression_write_lock:
            self._set_compression(enabled)

    def _set_compression(self, enabled):
        marker = Path(self.path + '.compression-enabled')
        if enabled:
            marker.touch()
        else:
            marker.unlink(missing_ok=True)

    def compression_status(self, phase, **details):
        status = {'phase': phase, 'updated_at': datetime.now(timezone.utc).isoformat(),
                  'compression_enabled': self.compression_enabled, **details}
        path = Path(self.path + '.compression-status.json')
        temporary = Path(str(path) + '.partial')
        temporary.write_text(json.dumps(status, sort_keys=True), encoding='utf-8')
        temporary.replace(path)
        _LOGGER.info('Archive compression %s: %s', phase, details)

    def compact_lossless(self):
        """Explicit opt-in: durable backup, bounded transactions, then enable writes.

        Conditional updates preserve newer cloud records and never invalidate
        logical caches. This operation does not change retention or event rowids.
        """
        self.compression_status('backing_up')
        backup = Path(self.path + '.before-compression.sqlite3')
        required = Path(self.path).stat().st_size * (2 if backup.exists() else 3)
        if shutil.disk_usage(Path(self.path).parent).free < required:
            raise OSError('Insufficient free disk space for archive backup and compaction')
        if backup.exists():
            with sqlite3.connect(backup.resolve().as_uri() + '?mode=ro', uri=True) as existing:
                if existing.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                    raise ValueError('Existing archive backup failed integrity check')
        else:
            temporary = Path(str(backup) + '.partial')
            try:
                with self.connect() as source:
                    target = sqlite3.connect(temporary)
                    try:
                        source.backup(target, pages=256)
                        target.execute('PRAGMA journal_mode=DELETE')  # one self-contained file
                        if target.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                            raise ValueError('Archive backup integrity check failed')
                    finally:
                        target.close()
                temporary.replace(backup)
            finally:
                temporary.unlink(missing_ok=True)
        self.compression_status('compressing', backup=str(backup))
        changed = 0
        after = 0
        with self.connect() as db:
            upper = db.execute("SELECT COALESCE(MAX(rowid),0) FROM events").fetchone()[0]
        while True:
            with self.connect() as db:
                rows = db.execute("SELECT rowid,body FROM events WHERE kind='state' AND rowid>? AND rowid<=? ORDER BY rowid LIMIT 200", (after, upper)).fetchall()
            if not rows:
                break
            updates = []
            for rowid, body in rows:
                packed = archive_codec.pack(body)
                if packed != body:
                    if archive_codec.unpack(packed) != body:
                        raise ValueError('Archive compression roundtrip failed')
                    updates.append((packed, rowid, body))
            with self.connect() as db:
                for packed, rowid, body in updates:
                    changed += db.execute('UPDATE events SET body=? WHERE rowid=? AND body=?', (packed, rowid, body)).rowcount
            after = rows[-1][0]
            if changed and changed % 1000 == 0:
                self.compression_status('compressing', compressed_rows=changed, last_rowid=after)
        # Mixed text/wrapper storage is supported if interrupted before this point.
        self.set_compression(True)
        _LOGGER.info('Lossless archive compression complete: %s rows; backup=%s', changed, backup)
        return {'compressed_rows': changed, 'backup': str(backup)}

    def restore_lossless(self):
        """Exclude concurrent compressed inserts while returning to legacy storage."""
        with self._compression_write_lock:
            return self._restore_lossless()

    def _restore_lossless(self):
        self.set_compression(False)
        self.compression_status('restoring')
        with self.connect() as db:
            original_bytes = db.execute('SELECT COALESCE(SUM(length(CAST(carrot_unpack(body) AS BLOB))),0) FROM events').fetchone()[0]
        if shutil.disk_usage(Path(self.path).parent).free < original_bytes * 2:
            raise OSError('Insufficient free disk space to restore and vacuum archive')
        after = 0
        changed = 0
        while True:
            with self.connect() as db:
                rows = db.execute('SELECT rowid,body FROM events WHERE rowid>? ORDER BY rowid LIMIT 200', (after,)).fetchall()
            if not rows:
                break
            with self.connect() as db:
                for rowid, body in rows:
                    original = archive_codec.unpack(body)
                    if original != body:
                        changed += db.execute('UPDATE events SET body=? WHERE rowid=? AND body=?', (original, rowid, body)).rowcount
            after = rows[-1][0]
        _LOGGER.info('Archive restored to plain JSON: %s rows', changed)
        return {'restored_rows': changed}

    def put(self, event):
        body = validate(event)
        with self._compression_write_lock, self.connect() as db:
            if self.is_charge_deleted(db, event):
                return False
            existing = db.execute('SELECT body FROM events WHERE device=? AND id=?', (event['device_id'], event['event_id'])).fetchone()
            if existing:
                if archive_codec.unpack(existing[0]) != body:
                    raise ValueError('Event ID reused with different content')
                return False
            observed = datetime.fromisoformat(event['observed_at'].replace('Z', '+00:00')).astimezone(timezone.utc).isoformat()
            db.execute('INSERT INTO events VALUES (?,?,?,?,?)', (event['device_id'], event['event_id'], observed, event['kind'], self._stored_body(body)))
            self.capture_charge(db, event)
        if event['kind'] == 'charge':
            self.invalidate_charge_costs()
        with self._derived_lock:
            self.revision += 1
            self._derived_ready.discard(event['device_id'])
        return True

    # Bound on any input the signature does not see (e.g. a late state carrying an
    # old field timestamp); a full derivation also runs at least this often.
    DERIVATION_MAX_AGE_S = 86400

    @staticmethod
    def _trip_energy_signature(db, device):
        return json.dumps(db.execute('SELECT count(*),total(rowid),total(distance_km),total(energy_kwh),group_concat(fingerprint) '
                                     'FROM (SELECT rowid,* FROM trip_energy WHERE device=? ORDER BY id)', (device,)).fetchone())

    def _ensure_derivations(self, device):
        with self._derived_lock:
            if device not in self._derived_ready:
                with self.connect() as db:
                    inputs = trip_repair.inputs_signature(db, device)
                    previous = db.execute('SELECT signature,refreshed FROM trip_derivation_inputs WHERE device=?', (device,)).fetchone()
                    now = datetime.now(timezone.utc).timestamp()
                    if (previous and previous[0] == inputs + self._trip_energy_signature(db, device)
                            and 0 <= now - previous[1] < self.DERIVATION_MAX_AGE_S):
                        # Same trips, same nearby states, same caches: the derivation
                        # below would reproduce every stored row exactly.
                        self._derived_ready.add(device)
                        return
                    trip_repair.refresh(db, device)
                    # Update retained caches across month boundaries, not just the
                    # currently displayed month. Missing evidence preserves kWh.
                    cached_rows = db.execute("""SELECT te.id,te.fingerprint,te.energy_kwh,te.distance_km,e.body,d.body
                        FROM trip_energy te JOIN events e ON e.device=te.device AND e.id=te.id
                        JOIN trip_derivations d ON d.device=te.device AND d.id=te.id
                        WHERE te.device=?""", (device,)).fetchall()
                    for key, cached_fp, kwh, distance_km, event_body, derived_body in cached_rows:
                        energy_kwh = kwh
                        data = archive_codec.loads(event_body)['data']
                        derived = json.loads(derived_body)
                        old_fp = json.loads(cached_fp)
                        new_fp = [data.get(k) for k in ('started_at','ended_at','distance_m','partial')]
                        energy = derived.get('energy')
                        if (old_fp[:2] != new_fp[:2] or old_fp[3:] != new_fp[3:]
                                or derived.get('energy_rejected')
                                or (energy and not energy.get('summary_eligible'))):
                            db.execute('DELETE FROM trip_energy WHERE device=? AND id=?',(device,key))
                            continue
                        km = (derived['distance_m'] if derived.get('distance_m') is not None else data.get('distance_m',0))/1000
                        if energy:
                            kwh = energy['energy_wh']/1000
                        if (cached_fp, distance_km, energy_kwh) != (json.dumps(new_fp), km, kwh):
                            db.execute('UPDATE trip_energy SET fingerprint=?,distance_km=?,energy_kwh=? WHERE device=? AND id=?',
                                       (json.dumps(new_fp),km,kwh,device,key))
                    db.execute('INSERT INTO trip_derivation_inputs VALUES (?,?,?) ON CONFLICT(device) DO UPDATE '
                               'SET signature=excluded.signature,refreshed=excluded.refreshed',
                               (device, inputs + self._trip_energy_signature(db, device), now))
                self._derived_ready.add(device)

    def repair_trips(self, device):
        """Explicit backfill; source events remain byte-for-byte unchanged."""
        with self.connect() as db:
            db.execute('DELETE FROM trip_derivation_inputs WHERE device=?', (device,))
        self._derived_ready.discard(device)
        self._ensure_derivations(device)
        with self.connect() as db:
            return [dict(id=key, **json.loads(body)) for key,body in db.execute(
                'SELECT id,body FROM trip_derivations WHERE device=?', (device,))]

    def latest(self, device):
        with self.connect() as db:
            row = db.execute("SELECT body FROM events WHERE device=? AND kind='state' ORDER BY observed DESC, rowid DESC LIMIT 1", (device,)).fetchone()
        return archive_codec.loads(row[0]) if row else {}

    def put_cloud(self, event):
        """Cloud trip IDs represent mutable records; direct upload remains immutable."""
        if not event['event_id'].startswith('cloud-'):
            raise ValueError('Not a cloud event')
        body = validate(event)
        observed = datetime.fromisoformat(event['observed_at'].replace('Z', '+00:00')).astimezone(timezone.utc).isoformat()
        with self._compression_write_lock, self.connect() as db:
            if self.is_charge_deleted(db, event):
                return False
            changed = db.execute('INSERT INTO events VALUES (?,?,?,?,?) ON CONFLICT(device,id) DO UPDATE SET observed=excluded.observed, kind=excluded.kind, body=excluded.body WHERE carrot_unpack(events.body) != carrot_unpack(excluded.body)',
                       (event['device_id'], event['event_id'], observed, event['kind'], self._stored_body(body))).rowcount
            if changed:
                self.capture_charge(db, event)
            # Same transaction as the trip itself: a failed page is retried whole
            # and re-storing is idempotent, so each trip is counted once.
            assist_changed = event['kind'] == 'trip' and assist_stats.store_trip(
                db, event['device_id'], event['event_id'], event['data'])
        if assist_changed:
            self._assist_changed()
        if changed:
            if event['kind'] == 'charge':
                self.invalidate_charge_costs()
            with self._derived_lock:
                self.revision += 1
                self._derived_ready.discard(event['device_id'])
        return bool(changed)

    def _assist_changed(self):
        with self._derived_lock:
            self.assist_revision += 1
            self._assist_cache.clear()

    def assist_backfill(self, device):
        """Store assist already archived inside raw trips (synced before this version)."""
        with self._compression_write_lock, self.connect() as db:
            changed = assist_stats.backfill(db, device)
        if changed:
            self._assist_changed()
        return changed

    def assist_summary(self, device, period='all', date=None, now=None, ttl=60):
        """Shared by every card/client: one computation per revision and minute."""
        now = now or datetime.now(timezone.utc)
        key = (device, period, date, self.charge_timezone)
        with self._derived_lock:
            cached = self._assist_cache.get(key)
            if cached and cached[0] == self.assist_revision and (now - cached[1]).total_seconds() < ttl:
                return cached[2]
            revision = self.assist_revision
        with self.connect() as db:
            result = assist_stats.summary(db, device, self.charge_timezone, now=now, period=period, date=date)
        with self._derived_lock:
            if revision == self.assist_revision:
                self._assist_cache[key] = (revision, now, result)
        return result

    def history(self, device, kind, limit=100, offset=0, since=None):
        if kind not in ('state', 'trip', 'charge') or not 1 <= limit <= 500 or offset < 0:
            raise ValueError('Invalid history query')
        if since is not None:
            since = datetime.fromisoformat(since.replace('Z', '+00:00'))
            if since.tzinfo is None:
                raise ValueError('History boundary must include a timezone')
            since = since.astimezone(timezone.utc).isoformat()
        with self.connect() as db:
            if since is None:
                rows = db.execute('SELECT body FROM events WHERE device=? AND kind=? ORDER BY observed DESC, rowid DESC LIMIT ? OFFSET ?', (device, kind, limit, offset)).fetchall()
            else:
                rows = db.execute("SELECT body FROM events WHERE device=? AND kind=? AND julianday(COALESCE(json_extract(body, '$.data.started_at'), observed)) >= julianday(?) ORDER BY julianday(COALESCE(json_extract(body, '$.data.started_at'), observed)) DESC, rowid DESC LIMIT ? OFFSET ?", (device, kind, since, limit, offset)).fetchall()
        events = [archive_codec.loads(row[0]) for row in rows]
        if kind == 'trip':
            self._ensure_derivations(device)
            with self.connect() as db:
                derived = {key:json.loads(body) for key,body in db.execute('SELECT id,body FROM trip_derivations WHERE device=?',(device,))}
            events = [trip_repair.apply(event, derived.get(event['event_id'])) for event in events]
        return events

    def overview(self, device, now=None):
        self._ensure_derivations(device)
        try:
            from zoneinfo import ZoneInfo
            kst = ZoneInfo('Asia/Seoul')
        except Exception:
            kst = timezone(timedelta(hours=9))
        now = now or datetime.now(timezone.utc)
        month = now.astimezone(kst).strftime('%Y-%m')
        today_str = now.astimezone(kst).strftime('%Y-%m-%d')
        with self.connect() as db:
            rows = db.execute("SELECT e.observed,COALESCE(json_extract(d.body,'$.distance_m'),json_extract(e.body,'$.data.distance_m')) FROM events e LEFT JOIN trip_derivations d ON e.device=d.device AND e.id=d.id WHERE e.device=? AND e.kind='trip'",(device,)).fetchall()
        def _to_kst(ts):
            try: return datetime.fromisoformat(ts).astimezone(kst).strftime('%Y-%m')
            except Exception: return ''
        def _to_kst_day(ts):
            try: return datetime.fromisoformat(ts).astimezone(kst).strftime('%Y-%m-%d')
            except Exception: return ''
        current = [r for r in rows if _to_kst(r[0])==month]
        today_trips = [r for r in rows if _to_kst_day(r[0]) == today_str]
        summary = {
            'trip_count': len(rows),
            'recorded_distance_km': round(sum(r[1] or 0 for r in rows)/1000, 2),
            'month_trip_count': len(current),
            'month_distance_km': round(sum(r[1] or 0 for r in current)/1000, 2),
            'today_trip_count': len(today_trips),
            'today_distance_km': round(sum(r[1] or 0 for r in today_trips)/1000, 2),
        }
        summary.update(self.driving_energy_summary(device, month, kst, summary['month_distance_km']))
        since = now - timedelta(days=30)
        rolling = [r for r in rows if since <= datetime.fromisoformat(r[0].replace('Z', '+00:00')) <= now]
        rolling_distance = round(sum(r[1] or 0 for r in rolling)/1000, 3)
        summary.update(rolling30_trip_count=len(rolling), rolling30_distance_km=rolling_distance)
        summary.update(self.driving_energy_summary(
            device, month, kst, rolling_distance, since=since, until=now, prefix='rolling30'))
        summary.update(self._recent_efficiency(device))
        summary.update(self._window_efficiency(device, now))

        # Query today energy consumption from trip_energy cache
        with self.connect() as db:
            energy_rows = db.execute(
                """SELECT e.observed, te.distance_km, te.energy_kwh
                   FROM trip_energy te
                   JOIN events e ON te.device = e.device AND te.id = e.id
                   WHERE te.device = ? AND te.energy_kwh > 0""",
                (device,)
            ).fetchall()
        today_e_rows = [r for r in energy_rows if _to_kst_day(r[0]) == today_str]
        today_e_km = sum(r[1] for r in today_e_rows)
        today_e_kwh = sum(r[2] for r in today_e_rows)
        summary['today_energy_kwh'] = round(today_e_kwh, 2) if today_e_kwh > 0 else None
        summary['today_efficiency_kpl'] = round(today_e_km / today_e_kwh, 2) if today_e_kwh >= 0.5 and today_e_km >= 1 else None

        trips = self.history(device,'trip',1)
        if trips:
            self.enrich_trips_energy(device, trips)
            trip = trips[0]['data']
            summary.update(
                last_trip_distance_km=round((trip.get('distance_m') or 0)/1000,2),
                last_trip_duration_s=int(round(trip['duration_s'])) if trip.get('duration_s') is not None else None,
                last_trip_at=trips[0]['observed_at'],
                last_trip_energy_kwh=round((trip.get('energy_wh') or 0)/1000, 2) if trip.get('energy_wh') else None,
                last_trip_efficiency_kpl=trip.get('efficiency_km_kwh'),
                last_trip_start_soc=trip.get('start_soc_percent'),
                last_trip_end_soc=trip.get('end_soc_percent'),
                last_trip_consumed_soc=trip.get('soc_used_percent'),
            )
            route = trip.get('route') or []
            if route: summary['last_trip_parking'] = dict(route[-1],gps_measured_at=route[-1].get('t') or route[-1].get('measured_at'),measured_at=trip.get('ended_at'))
            summary['last_trip_avg_kph'] = round(trip['distance_m']/trip['duration_s']*3.6,1) if trip.get('duration_s') and trip.get('distance_m') is not None else None
            speeds = [p.get('speedMps',p.get('speed_mps')) for p in route]
            speeds = [v for v in speeds if isinstance(v,(int,float))]
            summary['last_trip_max_kph'] = round(max(speeds)*3.6,1) if speeds else None
        # Shared, cached assist numbers for the two assist entities and the last trip.
        # Isolated: an assist failure must never break the sensors fed by this summary.
        try:
            summary.update(assist_stats.entity_values(
                self.assist_summary(device, now=now), self.assist_summary(device, 'month', now=now),
                self.assist_summary(device, 'day', now=now)))
            with self.connect() as db:
                summary.update(assist_stats.trip_values(db, device, trips[0]['event_id'] if trips else None))
        except Exception:
            _LOGGER.warning('Assist statistics summary failed; other vehicle values are unaffected', exc_info=True)
        return summary

    def _recent_efficiency(self, device, max_trips=20, min_distance_km=5):
        """Compute efficiency from the most recent trips with measured energy.

        Uses the trip_energy cache table which persists across months.
        Returns efficiency only when at least min_distance_km of measured data exists.
        """
        with self.connect() as db:
            # Join trip_energy with events to get ordering by observed time.
            # trip_energy rows are keyed by (device, event_id) matching events.
            rows = db.execute(
                """SELECT te.distance_km, te.energy_kwh
                   FROM trip_energy te
                   JOIN events e ON te.device = e.device AND te.id = e.id
                   WHERE te.device = ? AND te.energy_kwh > 0 AND te.distance_km >= 1
                   ORDER BY e.observed DESC
                   LIMIT ?""",
                (device, max_trips)
            ).fetchall()
        if not rows:
            return {}
        total_km = sum(r[0] for r in rows)
        total_kwh = sum(r[1] for r in rows)
        if total_km < min_distance_km or total_kwh < 0.5:
            return {}
        return {
            'recent_efficiency_kpl': round(total_km / total_kwh, 2),
            'recent_efficiency_trip_count': len(rows),
            'recent_efficiency_distance_km': round(total_km, 1),
        }

    def _window_efficiency(self, device, now, window_km=50, min_wh=300, max_rows=3000, page=500):
        """Efficiency over the most recent window_km of driving, like the cluster.

        Whenever that driving happened: state history is walked backwards first
        (it includes the trip in progress), then persisted trip energy covers
        what raw state retention no longer holds. Less than window_km of total
        driving is used as it is. Charging/stale intervals and odometer/energy
        jumps are skipped; parked drain is excluded, regeneration is kept as
        signed energy.
        """
        states = self._window_from_states(device, window_km, max_rows, page)
        if states[0] < window_km:
            trips = self._window_from_trips(device, window_km)
            best = trips if trips[0] > states[0] else states
            source = 'trips' if best is trips else 'states'
        else:
            best, source = states, 'states'
        km, wh = best
        if km < 1 or wh < min_wh:
            return {}
        result = {'window_efficiency_kpl': round(min(10.0, max(1.0, km/(wh/1000))), 2),
                  'window_efficiency_distance_km': round(km, 1),
                  'window_efficiency_source': source}
        # Separate bounded baseline. Never sum overlapping states and trips.
        since = (now - timedelta(days=30)).isoformat()
        baseline_states = self._window_from_states(device, 300, max_rows, page, since=since)
        baseline_trips = self._window_from_trips(device, 300, since=since, until=now.isoformat())
        baseline, baseline_source = ((baseline_trips, 'trips') if baseline_trips[0] > baseline_states[0]
                                     else (baseline_states, 'states'))
        base_km, base_wh = baseline
        if base_km >= 1 and base_wh >= min_wh:
            result.update(baseline_efficiency_kpl=round(min(10.0, max(1.0, base_km/(base_wh/1000))), 4),
                          baseline_efficiency_distance_km=round(base_km, 1),
                          baseline_efficiency_source=baseline_source)
        return result

    def _window_from_states(self, device, window_km, max_rows, page, since=None):
        km = wh = 0.0
        newer = None
        scanned = 0
        with self.connect() as db:
            while scanned < max_rows and km < window_km:
                rows = db.execute(
                    "SELECT body FROM events WHERE device=? AND kind='state' "
                    "AND (? IS NULL OR observed>=?) ORDER BY observed DESC LIMIT ? OFFSET ?",
                    (device, since, since, page, scanned)).fetchall()
                if not rows:
                    break
                scanned += len(rows)
                for (body,) in rows:
                    state = archive_codec.calculation_event(body)['data']
                    point = (state.get('battery_wh'), state.get('odometer_km'),
                             state.get('charging') is True or state.get('stale') is True,
                             bool(state.get('driving') or state.get('onroad')))
                    if newer is not None:
                        (new_wh, new_km, new_bad, new_driving), (old_wh, old_km, old_bad, old_driving) = newer, point
                        if (all(type(v) in (int, float) and math.isfinite(v) for v in (new_wh, new_km, old_wh, old_km))
                                and not new_bad and not old_bad):
                            moved, used = new_km - old_km, old_wh - new_wh
                            if 0 <= moved <= 30 and abs(used) <= 15000 and (moved > 0 or new_driving or old_driving):
                                share = min(1.0, (window_km-km)/moved) if moved else 1.0
                                km += moved*share
                                wh += used*share
                    newer = point
                    if km >= window_km:
                        break
        return km, wh

    def _window_from_trips(self, device, window_km, since=None, until=None):
        """Newest trips first until window_km; the last trip counts proportionally."""
        with self.connect() as db:
            rows = db.execute(
                """SELECT te.distance_km, te.energy_kwh FROM trip_energy te
                   JOIN events e ON te.device = e.device AND te.id = e.id
                   WHERE te.device = ? AND te.energy_kwh > 0 AND te.distance_km >= 1
                   AND (? IS NULL OR e.observed>=?) AND (? IS NULL OR e.observed<=?)
                   ORDER BY e.observed DESC""", (device, since, since, until, until)).fetchall()
        km = kwh = 0.0
        for trip_km, trip_kwh in rows:
            if not (math.isfinite(trip_km) and math.isfinite(trip_kwh)):
                continue
            share = min(1.0, (window_km - km)/trip_km)
            km += trip_km*share
            kwh += trip_kwh*share
            if km >= window_km:
                break
        return km, kwh*1000

    def driving_energy_summary(self, device, month, tz, total_distance, *, since=None, until=None, prefix='month'):
        """Persist matched trip energy independently of the 14-day raw state retention.

        Only measured Wh within a trip are used (not SOC calibration or charging).
        Keep signed depletion: downhill recovery must offset other trips' consumption.
        Missing/partial/short trips reduce coverage instead of inventing consumption.
        """
        def timestamp(value):
            dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
            if dt.tzinfo is None:
                raise ValueError('Timezone required')
            return dt.timestamp()

        self._ensure_derivations(device)
        distance = energy = 0.0
        count = 0
        with self.connect() as db:
            rows = db.execute("SELECT id, observed, body FROM events WHERE device=? AND kind='trip'", (device,)).fetchall()
            for event_id, observed, body in rows:
                observed_time = datetime.fromisoformat(observed.replace('Z', '+00:00'))
                if since is not None:
                    if not since <= observed_time <= until:
                        continue
                elif observed_time.astimezone(tz).strftime('%Y-%m') != month:
                    continue
                trip = archive_codec.loads(body)['data']
                fingerprint = json.dumps([trip.get(k) for k in ('started_at', 'ended_at', 'distance_m', 'partial')])
                derived_row = db.execute('SELECT body FROM trip_derivations WHERE device=? AND id=?',(device,event_id)).fetchone()
                derived = json.loads(derived_row[0]) if derived_row else None
                trip_repair.apply({'data':trip}, derived)
                if trip.get('energy_rejected') or (trip.get('energy_verified') and not trip.get('energy_verified_for_summary')):
                    db.execute('DELETE FROM trip_energy WHERE device=? AND id=?',(device,event_id))
                    continue
                cached = db.execute('SELECT fingerprint,distance_km,energy_kwh FROM trip_energy WHERE device=? AND id=?', (device, event_id)).fetchone()
                if cached and cached[0] != fingerprint:
                    # A distance-only revision must not destroy retained measured kWh.
                    before, after = json.loads(cached[0]), json.loads(fingerprint)
                    if before[:2] == after[:2] and before[3:] == after[3:]:
                        cached = (fingerprint, float(trip.get('distance_m') or 0)/1000, cached[2])
                        db.execute('UPDATE trip_energy SET fingerprint=?,distance_km=? WHERE device=? AND id=?',
                                   (fingerprint,cached[1],device,event_id))
                    else:
                        db.execute('DELETE FROM trip_energy WHERE device=? AND id=?', (device, event_id))
                        cached = None
                if cached:
                    effective_km = float(trip.get('distance_m') or 0)/1000
                    if cached[1] != effective_km:
                        db.execute('UPDATE trip_energy SET distance_km=? WHERE device=? AND id=?',(effective_km,device,event_id))
                    cached = (cached[0], effective_km, cached[2])
                    distance += cached[1]
                    energy += cached[2]
                    count += 1
                    continue
                try:
                    start, end = timestamp(trip['started_at']), timestamp(trip['ended_at'])
                    km = float(trip['distance_m']) / 1000
                except (KeyError, ValueError, TypeError, OverflowError):
                    continue
                if trip.get('energy_verified_for_summary') and end-start >= 300 and math.isfinite(km) and km >= 1:
                    used = trip['energy_wh']/1000
                    db.execute('INSERT OR REPLACE INTO trip_energy VALUES (?,?,?,?,?)',(device,event_id,fingerprint,km,used))
                    distance += km
                    energy += used
                    count += 1
                    continue
                if trip.get('partial') or end-start < 300 or not math.isfinite(km) or km < 1:
                    continue
                # Indexed receive-time range; actual field timestamp determines eligibility.
                lo = datetime.fromtimestamp(start, timezone.utc).isoformat()
                hi = datetime.fromtimestamp(end+180, timezone.utc).isoformat()
                states = db.execute("SELECT body FROM events WHERE device=? AND kind='state' AND observed>=? AND observed<=? ORDER BY observed", (device, lo, hi)).fetchall()
                samples = {}
                contaminated = False
                for (state_body,) in states:
                    state_event = archive_codec.calculation_event(state_body)
                    state = state_event['data']
                    try:
                        t = timestamp((state.get('field_measured_at') or {}).get('battery_wh') or state.get('measured_at') or state_event['observed_at'])
                        wh = state.get('battery_wh')
                        if type(wh) not in (int, float) or not math.isfinite(wh) or not 0 <= wh <= 150000:
                            continue
                        if start <= t <= end:
                            if state.get('charging') is True or state.get('stale') is True:
                                contaminated = True
                            samples[t] = wh
                    except (ValueError, TypeError, AttributeError, OverflowError):
                        continue
                if contaminated or len(samples) < 2:
                    continue
                first, last = min(samples), max(samples)
                gaps = (first-start) + (end-last)
                if first-start > 90 or end-last > 90 or gaps > (end-start)*0.1:
                    continue
                used = (samples[first]-samples[last])/1000
                db.execute('INSERT OR REPLACE INTO trip_energy VALUES (?,?,?,?,?)', (device, event_id, fingerprint, km, used))
                distance += km
                energy += used
                count += 1
        return {f'{prefix}_energy_distance_km': round(distance, 3),
                f'{prefix}_drive_energy_kwh': round(energy, 3) if count else None,
                f'{prefix}_energy_trip_count': count,
                f'{prefix}_energy_coverage_percent': round(min(100, distance/total_distance*100), 1) if total_distance > 0 else None}

    def cursor(self, name, value=None):
        with self.connect() as db:
            db.execute('CREATE TABLE IF NOT EXISTS cursors (name TEXT PRIMARY KEY,value INTEGER)')
            if value is not None: db.execute('INSERT INTO cursors VALUES (?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value',(name,value))
            row = db.execute('SELECT value FROM cursors WHERE name=?',(name,)).fetchone()
        return row[0] if row else 0

    def purge_expired(self, state_days=14, trip_days=90, charge_days=90, slim_trip_days=14):
        """Purge expired records while maintaining dashboard and sensor integrity.
        - state: 14 days (covers 7-day battery chart with safety margin)
        - trip: 90 days (covers current and previous month distance/count totals)
        - charge: 90 days (covers history view)
        - slim trips older than slim_trip_days: clears route points to save 95% space while keeping summary stats.
        """
        # Preserve derivations and energy for every retained month before raw purge.
        with self.connect() as db:
            devices = [r[0] for r in db.execute('SELECT DISTINCT device FROM events')]
        for device in devices:
            self._ensure_derivations(device)
            try:
                from zoneinfo import ZoneInfo
                tz = ZoneInfo('Asia/Seoul')
            except Exception:
                from datetime import timezone, timedelta
                tz = timezone(timedelta(hours=9))
            with self.connect() as db:
                dates = db.execute("SELECT observed FROM events WHERE device=? AND kind='trip'",(device,)).fetchall()
            for month in {datetime.fromisoformat(r[0]).astimezone(tz).strftime('%Y-%m') for r in dates}:
                self.driving_energy_summary(device, month, tz, 0)
        counts = {'purged_state': 0, 'purged_trip': 0, 'purged_charge': 0, 'slimmed_trip': 0}
        if self.journal_guard is not None:
            # Abort retention if durable journal replication cannot complete.
            self.journal_guard()
        with self.connect() as db:
            if self.journal_guard is not None:
                db.execute('BEGIN IMMEDIATE')
                pending = db.execute('SELECT COUNT(*) FROM journal_outbox WHERE generation>acknowledged').fetchone()[0]
                if pending:
                    return dict(counts, journal_deferred=True)
            cur = db.execute(
                "DELETE FROM events WHERE kind='state' AND julianday('now') - julianday(observed) > ?",
                (state_days,)
            )
            counts['purged_state'] = cur.rowcount

            cur = db.execute(
                "DELETE FROM events WHERE kind='charge' AND julianday('now') - julianday(observed) > ?",
                (charge_days,)
            )
            counts['purged_charge'] = cur.rowcount

            cur = db.execute(
                "DELETE FROM events WHERE kind='trip' AND julianday('now') - julianday(observed) > ?",
                (trip_days,)
            )
            counts['purged_trip'] = cur.rowcount
            db.execute("DELETE FROM trip_energy WHERE NOT EXISTS (SELECT 1 FROM events WHERE events.device=trip_energy.device AND events.id=trip_energy.id AND events.kind='trip')")

            db.execute("DELETE FROM trip_derivations WHERE NOT EXISTS (SELECT 1 FROM events e WHERE e.device=trip_derivations.device AND e.id=trip_derivations.id AND e.kind='trip')")

            if slim_trip_days is not None and slim_trip_days < trip_days:
                cur = db.execute(
                    """
                    UPDATE events
                    SET body = json_set(body, '$.data.route', json('[]'))
                    WHERE kind='trip'
                      AND julianday('now') - julianday(observed) > ?
                      AND json_extract(body, '$.data.route') IS NOT NULL
                      AND json_extract(body, '$.data.route') != '[]'
                    """,
                    (slim_trip_days,)
                )
                counts['slimmed_trip'] = cur.rowcount
        if any(counts.values()):
            with self._derived_lock:
                self.revision += 1
                self._derived_ready.clear()
        return counts

    def vacuum(self):
        """Reclaim freed database pages from the filesystem."""
        conn = sqlite3.connect(self.path, timeout=30)
        try:
            conn.isolation_level = None
            conn.execute('VACUUM')
        finally:
            conn.close()

    def enrich_trips_energy(self, device, trips, capacity_kwh=DEFAULT_SOC_CAPACITY_KWH):
        """Format persisted trip measurements; never fill history from live state."""
        if not trips:
            return trips
        self._ensure_derivations(device)
        with self.connect() as db:
            derived = {key: json.loads(body) for key, body in db.execute(
                'SELECT id,body FROM trip_derivations WHERE device=?', (device,))}
        for trip in trips:
            trip_repair.apply(trip, derived.get(trip.get('event_id') or trip.get('id')))
            self._format_trip_energy(trip.get('data', {}), capacity_kwh)
        return trips

    @staticmethod
    def _format_trip_energy(data, capacity_kwh):
        for boundary in ('start', 'end'):
            wh = data.get(boundary+'_battery_wh')
            if trip_repair.finite(wh) and 0 <= wh <= capacity_kwh*1000:
                data[boundary+'_soc_percent'] = round(wh/(capacity_kwh*1000)*100, 1)
            elif trip_repair.finite(wh):
                # Out-of-range Wh must not silently clamp a historical trip to 100%.
                data[boundary+'_soc_percent'] = None
                data[boundary+'_battery_wh'] = None
        use_can = all(display_soc.valid(data.get(boundary+'_display_soc_percent')) for boundary in ('start', 'end'))
        for boundary in ('start', 'end'):
            candidate = data.get(boundary+'_display_soc_percent')
            if use_can:
                data.setdefault(boundary+'_energy_soc_percent', data.get(boundary+'_soc_percent'))
                data[boundary+'_soc_percent'] = candidate
                data[boundary+'_soc_source'] = display_soc.SOURCE
            else:
                data[boundary+'_soc_source'] = 'legacy_energy_calibration'
        a, b = data.get('start_soc_percent'), data.get('end_soc_percent')
        if trip_repair.finite(a) and trip_repair.finite(b) and data.get('start_soc_source') == data.get('end_soc_source'):
            data['soc_used_percent'] = round(a-b, 1)
        else:
            data.pop('soc_used_percent', None)
        if data.get('energy_rejected'):
            data.pop('energy_wh', None)
            data.pop('efficiency_km_kwh', None)
            return
        wh = data.get('energy_wh')
        if trip_repair.finite(wh):
            data.pop('efficiency_km_kwh', None)
            if wh > 0 and data.get('distance_m', 0) > 0:
                data['efficiency_km_kwh'] = round(data['distance_m']/wh, 1)

    def enrich_charges_soc(self, device, charges, capacity_kwh=DEFAULT_SOC_CAPACITY_KWH):
        """Enrich charge events with start/end SoC and charged percentage.

        For each charge, finds the nearest state events within +/- 5 minutes
        around started_at and ended_at. If state events are unavailable (e.g. past 14 days),
        estimates charged percentage from energy_kwh and vehicle capacity.
        """
        if not charges:
            return charges

        boundaries = []
        for charge in charges:
            data = charge.get('data', {}) if isinstance(charge, dict) else {}
            for key in ('started_at', 'ended_at'):
                ts = data.get(key)
                if ts:
                    boundaries.append(ts)

        def _parse_ts(ts):
            return datetime.fromisoformat(ts.replace('Z', '+00:00')).astimezone(timezone.utc)

        parsed = []
        for b in boundaries:
            try:
                parsed.append(_parse_ts(b))
            except (ValueError, TypeError):
                continue

        samples = []
        sample_times = []
        can_samples = []
        can_sample_times = []
        if parsed:
            from datetime import timedelta
            pad = timedelta(minutes=6)

            with self.connect() as db:
                from .state_projection import samples as state_samples
                span = db.execute(
                    'SELECT MIN(observed), MAX(observed) FROM events_state_projection WHERE device=?',
                    (device,),
                ).fetchone()
                rows = []
                if span and span[0] and span[1]:
                    try:
                        span_lo = _parse_ts(span[0]) - pad
                        span_hi = _parse_ts(span[1]) + pad
                    except (ValueError, TypeError):
                        span_lo = span_hi = None
                    intervals = sorted(
                        (t - pad, t + pad)
                        for t in parsed
                        if span_lo is None or (t + pad >= span_lo and t - pad <= span_hi)
                    )
                    merged = []
                    for lo, hi in intervals:
                        if merged and lo <= merged[-1][1]:
                            merged[-1] = (merged[-1][0], max(merged[-1][1], hi))
                        else:
                            merged.append((lo, hi))
                    for lo, hi in merged:
                        lo_s, hi_s = lo.isoformat(), hi.isoformat()
                        for observed, event in state_samples(db, device, lo_s, hi_s, (lo_s, hi_s)):
                            v=event['data']; measured=v['field_measured_at']; wh=v.get('battery_wh'); soc=v.get('soc_percent')
                            candidate=v.get(display_soc.KEY)
                            if soc is None and wh is None and candidate is None:
                                continue
                            ts=(measured.get('battery_wh') if wh is not None else measured.get('soc_percent'))
                            ts=ts if ts is not None else v.get('measured_at')
                            ts=ts if ts is not None else observed
                            rows.append((ts,soc,wh,candidate,measured.get(display_soc.KEY),observed))

            for ts_str, soc, wh, candidate, candidate_at, observed in rows:
                if soc is None and wh is None and candidate is None:
                    continue
                try:
                    point = display_soc.measurement({display_soc.KEY:candidate, 'field_measured_at':{display_soc.KEY:candidate_at}}, observed, max_age=180)
                    if point:
                        can_samples.append((_parse_ts(point['at']).timestamp(), point['value'], display_soc.SOURCE))
                    if soc is None and wh is None:
                        continue
                    t = _parse_ts(ts_str).timestamp()
                    if wh is not None:
                        wh_val = float(wh)
                        soc_val = min(100.0, max(0.0, wh_val / (capacity_kwh * 1000) * 100))
                    else:
                        soc_val = float(soc)
                    samples.append((t, soc_val, 'legacy_energy_calibration'))
                except (ValueError, TypeError):
                    continue

            samples.sort(key=lambda s: s[0])
            sample_times = [s[0] for s in samples]
            can_samples.sort(key=lambda s: s[0])
            can_sample_times = [s[0] for s in can_samples]

        def _nearest_soc(target_ts, max_gap_s=300, can=False):
            points = can_samples if can else samples
            times = can_sample_times if can else sample_times
            if not points:
                return None
            try:
                t = _parse_ts(target_ts).timestamp()
            except (ValueError, TypeError):
                return None
            idx = bisect.bisect_left(times, t)
            best_soc = None
            best_gap = max_gap_s + 1
            for i in (idx - 1, idx):
                if 0 <= i < len(points):
                    gap = abs(points[i][0] - t)
                    if gap < best_gap:
                        best_soc = (points[i][1], points[i][2])
                        best_gap = gap
            return best_soc if best_gap <= max_gap_s else None

        for charge in charges:
            data = charge.get('data', {}) if isinstance(charge, dict) else {}
            started = data.get('started_at')
            ended = data.get('ended_at')

            start_soc = _nearest_soc(started, can=True) if started else None
            end_soc = _nearest_soc(ended, can=True) if ended else None
            if start_soc is None or end_soc is None:
                start_soc = _nearest_soc(started) if started else None
                end_soc = _nearest_soc(ended) if ended else None

            if start_soc is not None and end_soc is not None:
                data['start_soc_source'], data['end_soc_source'] = start_soc[1], end_soc[1]
                start_soc, end_soc = start_soc[0], end_soc[0]
                data['start_soc_percent'] = round(min(100.0, max(0.0, start_soc)), 1)
                data['end_soc_percent'] = round(min(100.0, max(0.0, end_soc)), 1)
                data['soc_charged_percent'] = round(max(0.0, data['end_soc_percent'] - data['start_soc_percent']), 1)
                if data.get('start_soc_source') != data.get('end_soc_source'):
                    data['soc_charged_percent'] = None
                data['soc_retroactive_estimated'] = False
            elif data.get('energy_kwh'):
                try:
                    kwh = float(data['energy_kwh'])
                    if capacity_kwh > 0:
                        est_gain = round((kwh / capacity_kwh) * 100, 1)
                        data['soc_charged_percent'] = est_gain
                        data['soc_retroactive_estimated'] = True
                except (ValueError, TypeError):
                    pass

        return charges
