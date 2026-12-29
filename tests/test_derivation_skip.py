"""Trip derivation runs only when its inputs changed (HA start and every state upload)."""
import json
import unittest
from unittest import mock
import test_trip_energy as fixtures
from custom_components.carrot_ha import trip_repair


class DerivationSkipTests(unittest.TestCase):
    # Fixture helpers only; inheriting the class would rerun its tests here.
    _make_state = fixtures.TestTripEnergy._make_state
    _make_trip = fixtures.TestTripEnergy._make_trip
    tearDown = fixtures.TestTripEnergy.tearDown

    def setUp(self):
        fixtures.TestTripEnergy.setUp(self)
        self.archive.put(self._make_state('a', 0, 50000))
        self.archive.put(self._make_state('b', 900, 47000))
        self.archive.put_cloud(self._make_trip('cloud-t1', 0, 900, 12000))
        self.archive._ensure_derivations(self.device)

    def derivations(self):
        with self.archive.connect() as db:
            return dict(db.execute('SELECT id,body FROM trip_derivations WHERE device=?', (self.device,)))

    def refreshes(self, prepare):
        """Run prepare(), then a derivation request; count full derivations."""
        prepare()
        self.archive._derived_ready.discard(self.device)
        with mock.patch.object(trip_repair, 'refresh', wraps=trip_repair.refresh) as refresh:
            self.archive._ensure_derivations(self.device)
        return refresh.call_count

    def test_restart_with_unchanged_inputs_skips(self):
        before = self.derivations()
        restarted = type(self.archive)(self.db_path)
        with mock.patch.object(trip_repair, 'refresh', wraps=trip_repair.refresh) as refresh:
            restarted._ensure_derivations(self.device)
        self.assertEqual(refresh.call_count, 0)
        self.assertEqual(self.derivations(), before)

    def test_state_far_from_trips_skips(self):
        self.assertEqual(self.refreshes(lambda: self.archive.put(self._make_state('parked', 7200, 47000))), 0)

    def test_state_near_a_trip_refreshes(self):
        self.assertEqual(self.refreshes(lambda: self.archive.put(self._make_state('late', 1200, 46900))), 1)

    def test_new_or_changed_trip_refreshes(self):
        self.assertEqual(self.refreshes(lambda: self.archive.put_cloud(self._make_trip('cloud-t2', 9000, 9900, 5000))), 1)
        changed = self._make_trip('cloud-t2', 9000, 9900, 5200)
        self.assertEqual(self.refreshes(lambda: self.archive.put_cloud(changed)), 1)

    def test_deleted_nearby_state_refreshes(self):
        def purge():
            with self.archive.connect() as db:
                db.execute("DELETE FROM events WHERE device=? AND id='a'", (self.device,))
        self.assertEqual(self.refreshes(purge), 1)

    def test_changed_energy_cache_refreshes(self):
        def cache():
            with self.archive.connect() as db:
                db.execute('INSERT OR REPLACE INTO trip_energy VALUES (?,?,?,?,?)',
                           (self.device, 'cloud-t1', json.dumps([None] * 4), 12.0, 3.0))
        self.assertEqual(self.refreshes(cache), 1)

    def test_old_derivation_refreshes_daily(self):
        def age():
            with self.archive.connect() as db:
                db.execute('UPDATE trip_derivation_inputs SET refreshed=refreshed-?', (self.archive.DERIVATION_MAX_AGE_S + 1,))
        self.assertEqual(self.refreshes(age), 1)

    def test_explicit_repair_always_refreshes(self):
        with mock.patch.object(trip_repair, 'refresh', wraps=trip_repair.refresh) as refresh:
            self.archive.repair_trips(self.device)
        self.assertEqual(refresh.call_count, 1)

    def test_unchanged_refresh_writes_nothing(self):
        with self.archive.connect() as db:
            generation = db.execute('SELECT generation FROM journal_outbox WHERE device=?', (self.device,)).fetchone()[0]
            trip_repair.refresh(db, self.device)
            after = db.execute('SELECT generation FROM journal_outbox WHERE device=?', (self.device,)).fetchone()[0]
        self.assertEqual(after, generation)


if __name__ == '__main__':
    unittest.main()
