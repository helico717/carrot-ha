"""A long read must not make a save fail, and trip repair reads only states near trips."""
import sqlite3
import unittest
from unittest import mock
import test_trip_energy as fixtures
from custom_components.carrot_ha import trip_repair


class ArchiveLockingTests(unittest.TestCase):
    _make_state = fixtures.TestTripEnergy._make_state
    _make_trip = fixtures.TestTripEnergy._make_trip
    setUp = fixtures.TestTripEnergy.setUp
    tearDown = fixtures.TestTripEnergy.tearDown

    def test_save_succeeds_while_a_read_is_open(self):
        self.archive.put(self._make_state('a', 0, 50000))
        self.archive.put(self._make_state('b', 60, 49900))
        reader = sqlite3.connect(self.db_path)
        writer = sqlite3.connect(self.db_path, timeout=0.2)
        try:
            rows = reader.execute('SELECT id FROM events ORDER BY id')
            rows.fetchone()
            writer.execute("DELETE FROM events WHERE id='b'")
            writer.commit()
            self.assertEqual(len(rows.fetchall()), 1)  # the open read keeps its own view
        finally:
            reader.close()
            writer.close()

    def test_busy_file_still_opens(self):
        with mock.patch.object(type(self.archive), 'connect', wraps=self.archive.connect):
            db = sqlite3.connect(self.db_path)
            db.execute('PRAGMA journal_mode=DELETE')
            db.execute('BEGIN')
            db.execute('SELECT * FROM events').fetchall()
            real = sqlite3.connect
            try:
                with mock.patch('custom_components.carrot_ha.storage.sqlite3.connect', lambda path, timeout: real(path, timeout=0.1)):
                    with self.assertLogs('custom_components.carrot_ha.storage', 'WARNING'):
                        self.archive._enable_wal()
            finally:
                db.close()

    def test_repair_reads_only_states_near_trips(self):
        for name, offset in (('before', -7200), ('start', 0), ('end', 900), ('after', 9000)):
            self.archive.put(self._make_state(name, offset, 50000 - offset // 10))
        self.archive.put_cloud(self._make_trip('cloud-t1', 0, 900, 12000))
        seen = []
        original = trip_repair.Samples.__init__

        def record(samples, rows):
            seen.append(len(rows))
            original(samples, rows)
        with mock.patch.object(trip_repair.Samples, '__init__', record):
            result = self.archive.repair_trips(self.device)
        self.assertEqual(seen, [2])
        self.assertEqual(result[0]['energy']['energy_wh'], 90)

    def test_windows_of_close_trips_merge_without_duplicates(self):
        trips = [(str(n), '{"data":{"started_at":"2026-12-01T%02d:00:00Z","ended_at":"2026-12-01T%02d:30:00Z"}}' % (h, h))
                 for n, h in enumerate((5, 1, 2))]
        self.assertEqual(trip_repair.state_windows(trips), [
            ('2026-12-01T00:30:00+00:00', '2026-12-01T03:00:00+00:00'),
            ('2026-12-01T04:30:00+00:00', '2026-12-01T06:00:00+00:00')])


if __name__ == '__main__':
    unittest.main()
