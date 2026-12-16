from pathlib import Path
import sys
import tempfile
import types
import unittest
from uuid import uuid4

pkg=types.ModuleType('custom_components.carrot_ha');pkg.__path__=['custom_components/carrot_ha']
cc=sys.modules.setdefault('custom_components',types.ModuleType('custom_components'))
pkg=sys.modules.setdefault('custom_components.carrot_ha',pkg)
setattr(cc,'carrot_ha',pkg)
from custom_components.carrot_ha.vehicle_journal.store import Journal
from custom_components.carrot_ha.vehicle_journal.refuel_compare import compare_journal


class RefuelCompareTests(unittest.TestCase):
    """Synthetic refuel records only; compares a draft with the previous refuel."""
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.j=Journal(Path(self.temp.name)/'journal.db','entry','car','Asia/Seoul')
    def tearDown(self):self.temp.cleanup()
    def fuel(self,d,odo,liters,price,full=True,time=None,key=None):
        p={'kind':'expense','date':d,'category':'refueling','actual_krw':int(liters*price),'fuel_liters':liters,'unit_price_krw':price,'full_tank':full,'fuel_type':'gasoline'}
        if odo is not None:p['odometer_km']=odo
        if time:p['time']=time
        return self.j.save_manual(key or str(uuid4()),0,p)
    def draft(self,d,odo,liters,price,full=True,**extra):
        p={'date':d,'fuel_liters':liters,'unit_price_krw':price,'full_tank':full,'fuel_type':'gasoline'}
        if odo is not None:p['odometer_km']=odo
        p.update(extra);return p

    def test_price_distance_and_efficiency_against_previous_full_fill(self):
        self.fuel('2026-11-14',44780,45.2,1702);self.fuel('2026-12-01',45262,38.0,1689)
        r=compare_journal(self.j,self.draft('2026-12-16',45731,36.21,1657))
        self.assertEqual(r['previous']['date'],'2026-12-01');self.assertEqual(r['previous']['unit_price_krw'],1689)
        self.assertEqual(r['distance_km'],469);self.assertEqual(r['days'],15)
        self.assertEqual(r['previous_interval']['distance_km'],482);self.assertAlmostEqual(r['previous_interval']['efficiency_km_l'],482/38.0)
        self.assertEqual(r['current_interval']['distance_km'],469);self.assertAlmostEqual(r['current_interval']['efficiency_km_l'],469/36.21)

    def test_partial_draft_has_no_efficiency_and_partials_count_toward_next_interval(self):
        self.fuel('2026-11-14',44780,45.2,1702);self.fuel('2026-12-01',45262,38.0,1689)
        r=compare_journal(self.j,self.draft('2026-12-10',45518,18.1,1657,full=False))
        self.assertEqual(r['distance_km'],256);self.assertIsNone(r['current_interval']);self.assertIsNone(r['previous_interval'])
        self.fuel('2026-12-10',45518,18.1,1657,full=False)
        r=compare_journal(self.j,self.draft('2026-12-16',45731,20.0,1650))
        self.assertEqual(r['previous']['date'],'2026-12-10');self.assertEqual(r['distance_km'],213)
        self.assertEqual(r['current_interval']['fuel_liters'],38.1);self.assertEqual(r['current_interval']['partial_count'],1)
        self.assertEqual(r['previous_interval']['to'],'2026-12-01')

    def test_first_record_and_missing_odometer(self):
        r=compare_journal(self.j,self.draft('2026-12-16',45731,36.2,1657))
        self.assertIsNone(r['previous']);self.assertIsNone(r['distance_km']);self.assertIsNone(r['current_interval'])
        self.fuel('2026-12-01',45262,38.0,1689)
        r=compare_journal(self.j,self.draft('2026-12-16',None,36.2,1657))
        self.assertEqual(r['previous']['unit_price_krw'],1689);self.assertIsNone(r['distance_km']);self.assertIsNone(r['current_interval'])

    def test_record_being_saved_is_excluded_and_later_same_day_ignored(self):
        self.fuel('2026-11-14',44780,45.2,1702);self.fuel('2026-12-01',45262,38.0,1689)
        key=str(uuid4());self.fuel('2026-12-16',45731,36.21,1657,key=key)
        r=compare_journal(self.j,self.draft('2026-12-16',45731,36.21,1657),key)
        self.assertEqual(r['previous']['date'],'2026-12-01');self.assertEqual(r['distance_km'],469)
        self.fuel('2026-12-10',45400,10.0,1600,time='18:00');self.fuel('2026-12-10',45401,5.0,1600,full=False,time='20:00')
        r=compare_journal(self.j,self.draft('2026-12-10',45399,12.0,1610,time='19:00'),'unused')
        self.assertEqual(r['previous']['odometer_km'],45400)

    def test_invalid_draft_values_are_rejected(self):
        with self.assertRaises(ValueError):compare_journal(self.j,{'date':'2026-13-40'})
        with self.assertRaises(ValueError):compare_journal(self.j,self.draft('2026-12-16',-5,10,1600))


if __name__=='__main__':unittest.main()
