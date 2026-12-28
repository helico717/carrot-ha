"""Parking address lookup for the dashboard: reuses the journal's Kakao lookup, never browser coordinates."""
import ast
import asyncio
from pathlib import Path
from types import SimpleNamespace
import unittest

SOURCE = Path('custom_components/carrot_ha/parking_ws.py').read_text(encoding='utf-8')


def load():
    tree = ast.parse(SOURCE)
    tree.body = [n for n in tree.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name in ('parking_point', 'resolve')]
    ns = {'math': __import__('math')}
    exec(compile(tree, 'parking_ws.py', 'exec'), ns)
    return ns


class ProviderError(ValueError):
    pass


class Stations:
    def __init__(self, answer=None, error=None):
        self.answer, self.error, self.calls = answer, error, []

    async def address_lookup(self, lat, lon):
        self.calls.append((lat, lon))
        if self.error:
            raise self.error
        return self.answer


class ParkingAddressTest(unittest.TestCase):
    def setUp(self):
        self.ns = load()

    def run_resolve(self, data, manager):
        return asyncio.run(self.ns['resolve'](data, manager, ProviderError))

    def test_returns_road_address_from_vehicle_parking_position(self):
        stations = Stations(({'address': '서울특별시 중구 세종대로 110'}, None, {}))
        manager = SimpleNamespace(kakao_rest_key='a' * 32, stations=stations)
        result = self.run_resolve({'parking_latitude': 37.566535, 'parking_longitude': 126.977969}, manager)
        self.assertEqual(result['address'], '서울특별시 중구 세종대로 110')
        self.assertIsNone(result['reason'])
        self.assertEqual(stations.calls, [(37.566535, 126.977969)])

    def test_reports_missing_key_without_calling_kakao(self):
        stations = Stations()
        result = self.run_resolve({'parking_latitude': 37.3, 'parking_longitude': 126.9}, SimpleNamespace(kakao_rest_key='', stations=stations))
        self.assertEqual(result['reason'], 'not_configured')
        self.assertEqual(stations.calls, [])
        self.assertEqual(self.run_resolve({'parking_latitude': 37.3, 'parking_longitude': 126.9}, None)['reason'], 'not_configured')

    def test_no_location_and_invalid_coordinates(self):
        manager = SimpleNamespace(kakao_rest_key='a' * 32, stations=Stations())
        for data in ({}, {'parking_latitude': None, 'parking_longitude': 1}, {'parking_latitude': 91.0, 'parking_longitude': 1.0},
                     {'parking_latitude': float('nan'), 'parking_longitude': 1.0}):
            self.assertEqual(self.run_resolve(data, manager)['reason'], 'no_location')
        self.assertEqual(manager.stations.calls, [])

    def test_lookup_failures_keep_coordinates_and_explain(self):
        data = {'parking_latitude': 37.3, 'parking_longitude': 126.9}
        far = SimpleNamespace(kakao_rest_key='a' * 32, stations=Stations((None, 'geocode_far', {'geocode_distance_m': 900})))
        self.assertEqual(self.run_resolve(data, far)['reason'], 'geocode_far')
        down = SimpleNamespace(kakao_rest_key='a' * 32, stations=Stations(error=ProviderError('x')))
        result = self.run_resolve(data, down)
        self.assertEqual((result['reason'], result['address'], result['latitude']), ('provider_error', None, 37.3))

    def test_endpoint_takes_no_browser_coordinates(self):
        schema = SOURCE[SOURCE.index("'carrot_ha/vehicle/parking_address'"):SOURCE.index('@websocket_api.async_response')]
        self.assertNotIn('latitude', schema)
        self.assertNotIn('longitude', schema)
        self.assertIn('async_register_parking_ws(hass)', Path('custom_components/carrot_ha/__init__.py').read_text(encoding='utf-8'))


if __name__ == '__main__':
    unittest.main()
