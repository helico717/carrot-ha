"""An unchanged vehicle must not add recorder rows.

Home Assistant stores a row whenever a written state or attribute differs, so these tests
compare what consecutive writes contain.
"""
import asyncio
import importlib
import sys
import types
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).parents[1] / 'custom_components/carrot_ha'
AGES = {'measurement_age_s', 'telemetry_age_seconds', 'hold_age_s'}


def modules():
    """Minimal Home Assistant stand-ins; the tracker keeps the real forced-write default."""
    names = {name: types.ModuleType(name) for name in (
        'homeassistant', 'homeassistant.components', 'homeassistant.components.sensor',
        'homeassistant.components.binary_sensor', 'homeassistant.components.device_tracker',
        'homeassistant.const', 'homeassistant.core', 'homeassistant.helpers',
        'homeassistant.helpers.dispatcher', 'homeassistant.helpers.event',
        'homeassistant.helpers.aiohttp_client', 'aiohttp', 'recorder_rows')}
    names['homeassistant.components.sensor'].SensorEntity = type('SensorEntity', (), {})
    names['homeassistant.components.binary_sensor'].BinarySensorEntity = type('BinarySensorEntity', (), {})
    tracker = names['homeassistant.components.device_tracker']
    tracker.TrackerEntity = type('TrackerEntity', (), {'force_update': property(lambda self: True)})
    tracker.SourceType = types.SimpleNamespace(GPS='gps')
    names['homeassistant.const'].EntityCategory = types.SimpleNamespace(DIAGNOSTIC='diagnostic')
    names['homeassistant.core'].callback = lambda function: function
    names['homeassistant.helpers.event'].async_track_time_interval = lambda *args: None
    names['homeassistant.helpers.dispatcher'].async_dispatcher_connect = lambda *args: None
    names['homeassistant.helpers.dispatcher'].async_dispatcher_send = lambda *args: None
    names['homeassistant.helpers.aiohttp_client'].async_get_clientsession = lambda hass: None
    names['aiohttp'].ClientTimeout = lambda **kwargs: None
    names['recorder_rows'].__path__ = [str(ROOT)]
    return names


class RecorderRowTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        patcher = patch.dict(sys.modules, modules())
        patcher.start()
        self.addCleanup(patcher.stop)

    def load(self, name):
        return importlib.import_module('recorder_rows.' + name)

    def entities(self, data):
        sensors, flags, tracker = (self.load(n) for n in ('sensors_v3', 'binary_sensor', 'device_tracker'))
        now = datetime.now(timezone.utc)
        entry = types.SimpleNamespace(entry_id='x', title='Car', options={}, data={'device_id': 'car'})
        runtime = {'entry': entry, 'summary': {}, 'latest': {'observed_at': now.isoformat(), 'data': data},
                   'cloud_status': 'ok', 'cloud_last_sync': now.isoformat()}
        found = [sensors.VehicleSensor(entry, key, *spec) for key, spec in sensors.FIELDS.items()]
        found += [getattr(sensors, name)(entry) for name in (
            'LastTripSensor', 'ChargingSessionSensor', 'ChargingModeSensor', 'TodayDrivingSensor')]
        found += [flags.CommaConnection(entry), flags.Flag(entry, 'charging', 'c', 'i'),
                  tracker.Position(entry, False), tracker.Position(entry, True)]
        for entity in found:
            entity.hass = types.SimpleNamespace(data={'carrot_ha': {'x': runtime}})
        return found

    def test_no_elapsed_time_and_equal_attributes_on_consecutive_writes(self):
        now = datetime.now(timezone.utc)
        for age in (20, 100, 4000):  # fresh, delayed, parked for a while
            stamp = (now - timedelta(seconds=age)).isoformat()
            measured = {key: stamp for key in (
                'battery_wh', 'display_soc_candidate_percent', 'bms_actual_mode_bus1', 'bms_power_w_bus1',
                'bms_voltage_v_bus1', 'battery_temperature_c', 'battery_min_temperature_c')}
            data = dict(battery_wh=55000, display_soc_candidate_percent=70.0, bms_actual_mode_bus1=1,
                        bms_power_w_bus1=0, bms_voltage_v_bus1=380.0, battery_temperature_c=20,
                        battery_min_temperature_c=19, measured_at=stamp, field_measured_at=measured,
                        gps={'latitude': 37.0, 'longitude': 127.0})
            entities = self.entities(data)
            first = [dict(entity.extra_state_attributes) for entity in entities]
            second = [dict(entity.extra_state_attributes) for entity in entities]
            for entity, before, after in zip(entities, first, second):
                with self.subTest(age=age, key=entity.key):
                    self.assertEqual(before, after)
                    self.assertFalse(AGES & set(before))

    def test_measurement_times_and_delay_flag_stay_available(self):
        stamp = (datetime.now(timezone.utc) - timedelta(seconds=100)).isoformat()
        data = dict(display_soc_candidate_percent=70.0, bms_actual_mode_bus1=4, measured_at=stamp,
                    field_measured_at={'display_soc_candidate_percent': stamp, 'bms_actual_mode_bus1': stamp})
        entities = {entity.key: entity for entity in self.entities(data)}
        self.assertEqual(entities['soc_percent'].extra_state_attributes['measured_at'], stamp)
        mode = entities['charge_mode'].extra_state_attributes
        self.assertEqual((mode['mode'], mode['delayed'], mode['measured_at']), ('ac_charging', True, stamp))
        # The dashboards read this through the API, not through entity attributes.
        evidence = entities['charge_mode'].data['charge_mode_evidence']
        self.assertGreaterEqual(evidence['measurement_age_s'], 100)
        self.assertIsNotNone(entities['comma_online'].extra_state_attributes['last_telemetry_at'])

    def test_parked_tracker_is_not_forced(self):
        trackers = [e for e in self.entities({}) if e.key in ('vehicle_position', 'parking_position')]
        self.assertEqual([entity.force_update for entity in trackers], [False, False])

    async def sync(self, sessions, broken_charge=False):
        cloud = self.load('cloud')
        sent, stored = [], []
        stamp = '2026-12-31T00:00:00+00:00'
        state = {'device_id': 'car', 'updated_at': stamp, 'raw_json': {'deviceId': 'car', 'vehicle': {
            'charge_sessions': [{'id': str(i), 'ended_at': stamp} for i in range(sessions)]}}}

        class Response:
            def __init__(self, url):
                self.status = 200 if '/api/latest-state' in url or '/api/trip-changes' in url else 404
                self.body = ({'state': state} if '/api/latest-state' in url else
                             {'schema': 'carrot-trip-changes-v1', 'trips': [], 'next_cursor': 0, 'has_more': False})
            async def __aenter__(self): return self
            async def __aexit__(self, *args): pass
            async def json(self): return self.body

        def put(event):
            if broken_charge and event['kind'] == 'charge':
                raise OSError('disk')
            stored.append(event['kind'])

        async def job(function, *args): return function(*args)
        async def costs(hass, runtime): pass
        runtime = {'entry': types.SimpleNamespace(entry_id='x', data={'device_id': 'car'}, options={
                       'cloud_url': 'https://example.test', 'cloud_view_token': 't'}),
                   'lock': asyncio.Lock(), 'latest': None,
                   'archive': types.SimpleNamespace(put_cloud=put, cursor=lambda *args: 0, overview=lambda device: {})}
        with patch.multiple(cloud, refresh_runtime_costs=costs,
                            async_get_clientsession=lambda hass: types.SimpleNamespace(get=lambda url, **kw: Response(url)),
                            async_dispatcher_send=lambda *args: sent.append((len(stored), runtime['latest'] is not None))):
            await cloud.sync(types.SimpleNamespace(async_add_executor_job=job), runtime)
        return sent, stored

    async def test_past_charges_do_not_multiply_notifications(self):
        for sessions in (0, 34):
            sent, stored = await self.sync(sessions)
            self.assertEqual(stored, ['state'] + ['charge'] * sessions)
            # The new state is published before the charges are stored, then once at the end.
            self.assertEqual(sent, [(1, True), (1 + sessions, True)])

    async def test_failed_sync_still_publishes_state_and_end(self):
        with self.assertLogs('recorder_rows.cloud', 'WARNING'):
            sent, _ = await self.sync(3, broken_charge=True)
        self.assertEqual(sent, [(1, True), (1, True)])


if __name__ == '__main__':
    unittest.main()
