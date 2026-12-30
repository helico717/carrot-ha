"""Save correctness when unchanged archives skip historical reprojection."""
from pathlib import Path
import sys
import tempfile
from time import perf_counter
import types
import unittest
from unittest.mock import patch
from uuid import uuid4

pkg = types.ModuleType('custom_components.carrot_ha')
pkg.__path__ = ['custom_components/carrot_ha']
sys.modules.setdefault('custom_components', types.ModuleType('custom_components'))
sys.modules.setdefault('custom_components.carrot_ha', pkg)
from custom_components.carrot_ha.storage import Archive
from custom_components.carrot_ha.vehicle_journal.store import Journal, Conflict
from custom_components.carrot_ha.vehicle_journal import source
from custom_components.carrot_ha.vehicle_journal.save import save_linked, SaveTimings


class SaveTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.archive = Archive(Path(self.temp.name)/'archive.sqlite3')
        self.journal = Journal(Path(self.temp.name)/'journal.sqlite3', 'entry', 'car', 'Asia/Seoul')
        self.journal.soc_capacity_kwh = 64.0
        self.archive.put({'schema': 1, 'device_id': 'car', 'event_id': 'charge', 'kind': 'charge',
            'observed_at': '2026-09-01T15:30:00Z', 'data': {
            'started_at': '2026-09-01T14:30:00Z', 'ended_at': '2026-09-01T15:30:00Z',
            'duration_s': 3600, 'energy_kwh': 12, 'cost_krw': 3600, 'can_mode': 6}})
        source.sync(self.archive, self.journal)
        with self.journal.connect() as db:
            self.key, self.version = db.execute("SELECT id,version FROM records WHERE kind='expense'").fetchone()
        self.payload = {'kind': 'expense', 'date': '2026-09-02', 'category': 'charging', 'actual_krw': 1234, 'memo': 'edited'}

    def save(self, key=None, version=None, payload=None):
        return save_linked(self.archive, self.journal, key or self.key,
            self.version if version is None else version, payload or self.payload, SaveTimings(), perf_counter())

    def test_payment_persisted_projected_and_reloads_with_one_snapshot(self):
        with patch.object(source, 'snapshot', wraps=source.snapshot) as snapshot:
            saved = self.save()
            self.assertEqual(snapshot.call_count, 1)
        group = self.archive.charge_history('car')[0]['data']
        self.assertEqual(group['actual_cost_krw'], 1234)
        row = next(r for r in self.journal.query('2026-09-01', '2026-09-30')['records'] if r['id'] == self.key)
        self.assertEqual(row['actual_krw'], 1234)
        self.assertEqual(row['memo'], 'edited')
        self.assertEqual(row['version'], saved['version'])
        self.assertEqual(self.journal.query('2026-09-02', '2026-09-02')['totals']['categories']['charging']['actual_krw'], 1234)
        self.assertFalse(source.sync(self.archive, self.journal))
        with self.journal.connect() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM payment_outbox').fetchone()[0], 0)
        with self.assertRaises(Conflict):
            self.save()  # Old browser version must still be rejected.

    def test_dashboard_charge_memo_is_the_journal_memo(self):
        group = self.archive.charge_history('car')[0]['data']
        payment = group['payment_id']
        self.assertEqual(self.journal.payment_memo(payment), '')
        self.assertTrue(self.journal.set_payment_memo(payment, 'B2 charger'))
        self.assertEqual(self.journal.payment_memo(payment), 'B2 charger')
        row = next(r for r in self.journal.query('2026-09-01', '2026-09-30')['records'] if r['id'] == self.key)
        self.assertEqual(row['memo'], 'B2 charger')
        self.assertGreater(row['version'], self.version)
        # A later payment edit and re-projection keeps the memo.
        self.archive.set_charge_payment('car', payment, group['source_event_ids'], group['payment_version'], 5000)
        source.sync_payment_group(self.archive, self.journal, payment)
        self.assertEqual(self.journal.payment_memo(payment), 'B2 charger')
        self.assertIsNone(self.journal.payment_memo('missing'))
        with self.assertRaises(ValueError):
            self.journal.set_payment_memo(payment, 'x' * 4001)

    def test_manual_expense_skips_both_full_snapshots(self):
        with patch.object(source, 'snapshot', wraps=source.snapshot) as snapshot:
            key = str(uuid4())
            self.save(key, 0, {'kind': 'expense', 'date': '2026-09-02', 'category': 'washing', 'actual_krw': 500})
            self.assertEqual(snapshot.call_count, 0)
        self.assertEqual(self.journal.query('2026-09-02', '2026-09-02')['totals']['categories']['washing']['actual_krw'], 500)

    def test_new_archive_data_still_syncs_before_save(self):
        self.archive.put({'schema': 1, 'device_id': 'car', 'event_id': 'trip', 'kind': 'trip',
            'observed_at': '2026-09-02T01:00:00Z', 'data': {
            'started_at': '2026-09-02T00:00:00Z', 'ended_at': '2026-09-02T01:00:00Z', 'distance_m': 10000}})
        with patch.object(source, 'snapshot', wraps=source.snapshot) as snapshot:
            self.save()
            self.assertEqual(snapshot.call_count, 2)
        self.assertEqual(self.journal.query('2026-09-01', '2026-09-30')['totals']['distance_km'], 10)

    def test_failed_payment_write_remains_durable_and_replays(self):
        with patch.object(self.archive, 'set_charge_payment', side_effect=OSError('synthetic failure')):
            with self.assertRaises(OSError):
                self.save()
        with self.journal.connect() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM payment_outbox').fetchone()[0], 1)
        source.sync(self.archive, self.journal)
        self.assertEqual(self.archive.charge_history('car')[0]['data']['actual_cost_krw'], 1234)
        with self.journal.connect() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM payment_outbox').fetchone()[0], 0)

    def test_failed_projection_retries_after_payment_committed(self):
        with patch.object(self.journal, 'import_snapshot', side_effect=OSError('synthetic failure')):
            with self.assertRaises(OSError):
                self.save()
        self.assertEqual(self.archive.charge_history('car')[0]['data']['actual_cost_krw'], 1234)
        self.assertTrue(source.sync(self.archive, self.journal))
        row = next(r for r in self.journal.query('2026-09-01', '2026-09-30')['records'] if r['id'] == self.key)
        self.assertEqual(row['actual_krw'], 1234)

    def test_capacity_change_does_not_skip_reprojection(self):
        self.journal.soc_capacity_kwh = 70
        with patch.object(source, 'snapshot', wraps=source.snapshot) as snapshot:
            self.save(str(uuid4()), 0, {'kind': 'expense', 'date': '2026-09-02', 'category': 'washing', 'actual_krw': 500})
            self.assertEqual(snapshot.call_count, 1)
        self.assertEqual(self.journal.synced_soc_basis(), 70)

    def test_payment_save_with_pending_events_projects_group_and_leaves_queue_open(self):
        group = self.archive.charge_history('car')[0]['data']
        # A newer vehicle event arrives before the edit: the journal queue is pending.
        self.archive.put({'schema': 1, 'device_id': 'car', 'event_id': 'later-state', 'kind': 'state',
            'observed_at': '2026-09-03T01:00:00Z', 'data': {'soc_percent': 50}})
        self.assertTrue(source.outbox_pending(self.archive, 'car'))
        self.archive.set_charge_payment('car', group['payment_id'], group['source_event_ids'], group['payment_version'], 5555)
        with patch.object(source, 'snapshot', wraps=source.snapshot) as snapshot:
            self.assertTrue(source.sync_payment_group(self.archive, self.journal, group['payment_id'], False))
            self.assertEqual(snapshot.call_count, 0)
        row = next(r for r in self.journal.query('2026-09-01', '2026-09-30')['records'] if r['id'] == self.key)
        self.assertEqual(row['actual_krw'], 5555)
        # Still pending, so the background sync projects the newer event instead of it being skipped.
        self.assertTrue(source.outbox_pending(self.archive, 'car'))
        self.assertTrue(source.sync(self.archive, self.journal))
        self.assertFalse(source.outbox_pending(self.archive, 'car'))

    def test_dashboard_payment_group_sync_skips_full_snapshot(self):
        group = self.archive.charge_history('car')[0]['data']
        loc = {'name': '테스트 충전소', 'address': '서울시 중구', 'latitude': 37.56, 'longitude': 126.97, 'provider': 'kakao', 'selection_source': 'manual'}
        self.archive.set_charge_payment(
            'car', group['payment_id'], group['source_event_ids'], group['payment_version'],
            9876, details={'billed_charge_kwh': 31.5, 'unit_price_krw': 314, 'location': loc}
        )
        with patch.object(source, 'snapshot', wraps=source.snapshot) as snapshot:
            self.assertTrue(source.sync_payment_group(self.archive, self.journal, group['payment_id']))
            self.assertEqual(snapshot.call_count, 0)
        row = next(r for r in self.journal.query('2026-09-01', '2026-09-30')['records'] if r['id'] == self.key)
        self.assertEqual(row['actual_krw'], 9876)
        self.assertEqual(row['billed_charge_kwh'], 31.5)
        self.assertEqual(row['location']['name'], '테스트 충전소')
        self.assertEqual(self.journal.query('2026-09-01', '2026-09-01')['totals']['categories']['charging']['actual_krw'], 9876)
        self.assertFalse(source.sync(self.archive, self.journal))


class TimingPrivacyTests(unittest.TestCase):
    def test_slow_save_logs_only_stage_durations(self):
        from custom_components.carrot_ha.vehicle_journal import save
        with patch.object(save, 'perf_counter', return_value=10.0) as clock:
            timing = SaveTimings()
            clock.return_value = 10.5
            timing.since('runtime_lock_wait', 10.0)
            clock.return_value = 12.5
            with self.assertLogs(save.__name__, level='WARNING') as captured:
                timing.log('ok')
        self.assertIn('total_ms=2500.0', captured.output[0])
        self.assertIn("'runtime_lock_wait': 500.0", captured.output[0])
        self.assertNotIn('record_id', captured.output[0])
        self.assertNotIn('payload', captured.output[0])
