"""Estimated trip starts are display-only and never guess across missing trips."""
import json
import math
import unittest
from datetime import timedelta
import test_trip_energy as fixtures
from custom_components.carrot_ha import trip_start

M = 1/111194.93  # degrees of latitude per metre


class TripStartTests(fixtures.TestTripEnergy):
    def at(self, seconds):
        return (self.now+timedelta(seconds=seconds)).isoformat()

    def drive(self, key, begin, path, skip=0, distance=None, end_gap=0, slim=False):
        """path: metres north per 5 s step; skip hides the first seconds of GPS."""
        route = [{'latitude': m*M, 'longitude': (30*M if 200 < m < 600 else 0), 't': self.at(begin+5*i), 'accuracyM': 3.0}
                 for i, m in enumerate(path) if 5*i >= skip]
        seconds = 5*(len(path)-1)
        trip = self._make_trip('cloud-'+key, begin, begin+seconds+end_gap, abs(path[-1]-path[0]) if distance is None else distance)
        trip['data']['route'] = [] if slim else route
        self.archive.put_cloud(trip)
        return trip

    def odometer(self, key, seconds, km):
        event = self._make_state(key, seconds, 50000)
        event['data']['odometer_km'] = km
        event['data']['field_measured_at'] = {'odometer_km': self.at(seconds)}
        self.archive.put(event)

    def estimate(self, key):
        return next(e for e in self.archive.history(self.device, 'trip') if e['event_id'] == 'cloud-'+key)['data'].get('estimated_start')

    def pair(self, **late):
        self.drive('arrive', 0, range(2000, -1, -50))
        self.odometer('o1', 200, 1000)
        self.drive('late', 3600, range(0, 2001, 50), **{'skip': 60, **late})
        self.odometer('o2', 3602, 1000)

    def test_straight_line_from_previous_arrival_without_changing_measurements(self):
        self.pair()
        found = self.estimate('late')
        self.assertEqual((found['latitude'], found['longitude']), (0, 0))
        self.assertAlmostEqual(found['gap_m'], 600, delta=2)
        self.assertEqual(found['fix_delay_s'], 60)
        self.assertNotIn('path', found)
        data = self.archive.history(self.device, 'trip', 1)[0]['data']
        self.assertEqual((data['distance_m'], data['duration_s'], len(data['route'])), (2000, 200, 29))
        self.assertIsNone(self.estimate('arrive'))

    def test_earlier_drive_supplies_road_shape(self):
        self.drive('known', -7200, range(0, 2001, 50))
        self.pair()
        found = self.estimate('late')
        self.assertGreater(len(found['path']), 5)
        self.assertGreater(found['path_m'], found['gap_m'])
        self.assertTrue(any(p['longitude'] for p in found['path'][1:-1]))

    def test_opposite_direction_is_not_used_as_a_path(self):
        # 'arrive' covers the same road southbound only.
        self.pair()
        self.assertNotIn('path', self.estimate('late'))

    def test_rejected_when_evidence_disagrees(self):
        cases = {'small gap': dict(skip=0), 'arrival fix lost': dict(arrive_gap=120),
                 'odometer jumped': dict(odo=1009), 'odometer missing': dict(odo=None),
                 'gap not driven': dict(distance=1000, skip=120), 'route retired': dict(slim=True)}
        for name, case in cases.items():
            with self.subTest(name):
                self.setUp()
                self.drive('arrive', 0, range(2000, -1, -50), end_gap=case.pop('arrive_gap', 0))
                self.odometer('o1', 200, 1000)
                odo = case.pop('odo', 1000)
                self.drive('late', 3600, range(0, 2001, 50), **{'skip': 60, **case})
                if odo is not None:
                    self.odometer('o2', 3602, odo)
                self.assertIsNone(self.estimate('late'))

    def test_unchanged_estimate_is_reused_and_survives_state_retention(self):
        self.drive('known', -7200, range(0, 2001, 50))
        self.pair()
        before = self.estimate('late')
        with self.archive.connect() as db:
            db.execute("DELETE FROM events WHERE kind='state'")
        calls, original = [], trip_start.past_path
        trip_start.past_path = lambda *a: calls.append(1) or original(*a)
        try:
            self.archive.repair_trips(self.device)
        finally:
            trip_start.past_path = original
        self.assertEqual(calls, [])
        self.assertEqual(self.estimate('late'), before)

    def test_new_trip_in_between_replaces_the_estimate(self):
        self.pair()
        self.assertIsNotNone(self.estimate('late'))
        self.drive('between', 1800, range(0, 5001, 50))
        self.assertIsNone(self.estimate('late'))


for name in dir(fixtures.TestTripEnergy):
    if name.startswith('test_'):
        setattr(TripStartTests, name, None)

if __name__ == '__main__':
    unittest.main()
