"""Exercise authorization before any data access without importing HA."""
import ast
from pathlib import Path
from types import SimpleNamespace
import unittest


class AuthorizationTests(unittest.TestCase):
    def setUp(self):
        tree=ast.parse(Path('custom_components/carrot_ha/vehicle_journal/api.py').read_text())
        tree.body=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name=='runtime']
        self.namespace={}
        exec(compile(tree,'api.py','exec'),self.namespace)
        self.errors=[]
        self.connection=SimpleNamespace(user=None,send_error=lambda *args:self.errors.append(args))
        self.hass=SimpleNamespace(data={'carrot_ha':{'entry':{'journal':object()}}})

    def test_anonymous_and_nonadmin_blocked(self):
        for user in (None,SimpleNamespace(is_admin=False)):
            self.connection.user=user
            self.assertIsNone(self.namespace['runtime'](self.hass,self.connection,{'id':1,'entry_id':'entry'}))
            self.assertEqual(self.errors[-1][1],'unauthorized')

    def test_input_error_shows_validation_reason_not_parser_internals(self):
        tree=ast.parse(Path('custom_components/carrot_ha/vehicle_journal/api.py').read_text(encoding='utf-8'))
        tree.body=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name=='input_error']
        namespace={};exec(compile(tree,'api.py','exec'),namespace)
        # A rejected location must not be reported as an amount problem.
        self.assertEqual(namespace['input_error'](ValueError('위치 항목을 확인해 주세요.'),'fallback'),'위치 항목을 확인해 주세요.')
        self.assertEqual(namespace['input_error'](ValueError('badly formed hexadecimal UUID string'),'fallback'),'fallback')

    def test_missing_entry_blocked_admin_entry_allowed(self):
        self.connection.user=SimpleNamespace(is_admin=True)
        self.assertIsNone(self.namespace['runtime'](self.hass,self.connection,{'id':1,'entry_id':'other'}))
        self.assertEqual(self.errors[-1][1],'not_found')
        self.assertIs(self.namespace['runtime'](self.hass,self.connection,{'id':2,'entry_id':'entry'}),self.hass.data['carrot_ha']['entry'])


if __name__=='__main__':unittest.main()


class FuelUnitsTests(unittest.TestCase):
    def test_won_only_allowed_for_verified_fuel_integration(self):
        tree=ast.parse(Path('custom_components/carrot_ha/vehicle_journal/api.py').read_text())
        tree.body=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name=='fuel_sensor_supported']
        namespace={}
        exec(compile(tree,'api.py','exec'),namespace)
        supported=namespace['fuel_sensor_supported']
        sensor=lambda unit:SimpleNamespace(attributes={'unit_of_measurement':unit})
        self.assertTrue(supported(sensor('원'),'gas_station_korea'))
        self.assertFalse(supported(sensor('원'),'other'))
        self.assertFalse(supported(sensor('원'),None))
        self.assertTrue(supported(sensor('KRW/L'),None))
        self.assertFalse(supported(sensor('원/kWh'),'gas_station_korea'))


class NewWriteAuthorizationTests(unittest.IsolatedAsyncioTestCase):
    async def test_new_apis_reject_before_imports_or_access(self):
        tree=ast.parse(Path('custom_components/carrot_ha/vehicle_journal/api.py').read_text())
        runtime_methods={'record_location','purge','location_edit_hint','nearby_chargers','refuel_compare','charge_compare'}
        methods=runtime_methods|{'vehicle_delete','vehicle_create','vehicle_update','settings','map_config','location_search','station_lookup','nas_config','nas_action'}
        functions=[n for n in tree.body if (
            isinstance(n,ast.AsyncFunctionDef) and n.name in methods
        ) or (isinstance(n,ast.FunctionDef) and n.name=='runtime')]
        for function in functions:function.decorator_list=[]
        namespace={}
        exec(compile(ast.Module(body=functions,type_ignores=[]),'api.py','exec'),namespace)
        for name in methods:
            errors=[]
            for user in (None,SimpleNamespace(is_admin=False)):
                connection=SimpleNamespace(user=user,send_error=lambda *args:errors.append(args))
                await namespace[name](SimpleNamespace(),connection,{'id':1})
                self.assertEqual(errors[-1][1],'unauthorized')
