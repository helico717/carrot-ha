import gc
from pathlib import Path
import sys
import tempfile
import types
import unittest

pkg=types.ModuleType('custom_components.carrot_ha')
pkg.__path__=['custom_components/carrot_ha']
sys.modules.setdefault('custom_components',types.ModuleType('custom_components'))
sys.modules.setdefault('custom_components.carrot_ha',pkg)
from custom_components.carrot_ha.storage import Archive
from custom_components.carrot_ha.vehicle_journal.store import Journal
from custom_components.carrot_ha.vehicle_journal.source import sync
from custom_components.carrot_ha.vehicle_journal.charge_compare import compare_journal


class ChargeCompareTests(unittest.TestCase):
    """Synthetic charges and trips only."""
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.archive=Archive(Path(self.tmp.name)/'a.sqlite3')
        self.journal=Journal(Path(self.tmp.name)/'j.sqlite3','entry','car','Asia/Seoul')

    def tearDown(self):
        gc.collect();self.tmp.cleanup()

    def charge(self,name,day,kwh,odometer=None,fast=False,**extra):
        self.archive.put(dict(schema=1,device_id='car',event_id=name,kind='charge',observed_at=f'2026-09-{day}T11:00:00Z',
            data=dict(started_at=f'2026-09-{day}T10:00:00Z',ended_at=f'2026-09-{day}T11:00:00Z',duration_s=3600,energy_kwh=kwh,
                      can_mode=6 if fast else 4,source='can_actual',**extra)))
        if odometer:
            at=f'2026-09-{day}T10:00:00Z'
            self.archive.put(dict(schema=1,device_id='car',event_id='state-'+name,kind='state',observed_at=at,
                data=dict(odometer_km=odometer,measured_at=at,charging=True,driving=False,field_measured_at=dict(odometer_km=at))))

    def trip(self,name,day,km,kwh):
        self.archive.put(dict(schema=1,device_id='car',event_id=name,kind='trip',observed_at=f'2026-09-{day}T02:00:00Z',
            data=dict(started_at=f'2026-09-{day}T01:00:00Z',ended_at=f'2026-09-{day}T02:00:00Z',duration_s=3600,distance_m=km*1000,
                      energy_wh=kwh*1000,energy_verified_for_summary=True)))

    def pay(self,name,amount,**details):
        group=next(g['data'] for g in self.archive.charge_history('car') if name in g['data']['source_event_ids'])
        self.archive.set_charge_payment('car',group['payment_id'],group['source_event_ids'],group['payment_version'],amount,None,details or None)

    def compare(self,name,amount,**payload):
        sync(self.archive,self.journal)
        group=next(g['data'] for g in self.archive.charge_history('car') if name in g['data']['source_event_ids'])
        by_payment=compare_journal(self.journal,{'actual_krw':amount,**payload},payment_id=group['payment_id'])
        by_record=compare_journal(self.journal,{'actual_krw':amount,**payload},record_id=self.journal.identity('expense',group['payment_id']))
        self.assertEqual(by_payment,by_record)
        return by_payment

    def test_price_distance_efficiency_and_loss(self):
        self.charge('a','10',20,1000);self.trip('t1','12',100,20)
        self.charge('fast','13',30,1100,fast=True);self.trip('t2','15',120,20)
        self.charge('now','16',21,1221)
        self.pay('a',6600,billed_charge_kwh=22.0);self.pay('fast',11000,billed_charge_kwh=31.0)
        r=self.compare('now',6900,billed_charge_kwh=23.0)
        # Slow is compared with slow, although a fast charge came in between.
        self.assertEqual((r['previous']['date'],r['previous']['unit_price_krw'],r['current']['unit_price_krw']),('2026-09-10',300,300))
        self.assertEqual((r['since']['date'],r['since']['days'],r['since']['distance_km'],r['since']['odometer_km']),('2026-09-13',3,121,1100))
        self.assertAlmostEqual(r['since']['km_per_kwh'],6);self.assertAlmostEqual(r['before']['km_per_kwh'],5)
        self.assertEqual((r['current']['battery_kwh'],r['current']['billed_kwh']),(21,23))

    def test_points_do_not_hide_the_entered_price(self):
        self.charge('free','10',20);self.charge('tariff','11',20);self.charge('now','12',20)
        self.pay('free',0);self.assertIsNone(self.compare('now',0)['previous'])
        self.assertIsNone(self.compare('now',0)['current']['unit_price_krw'])
        self.pay('tariff',0,unit_price_krw=295,billed_charge_kwh=22.0)
        r=self.compare('now',3000,unit_price_krw=310,billed_charge_kwh=22.0)
        self.assertEqual((r['previous']['unit_price_krw'],r['current']['unit_price_krw']),(295,310))

    def test_estimated_first_partial_and_short_drives_are_left_out(self):
        self.charge('first','10',20,1000)
        r=self.compare('first',6000)
        self.assertEqual((r['previous'],r['since'],r['before']),(None,None,None))
        self.trip('t','11',3,1);self.charge('now','12',10,partial=True)
        r=self.compare('now',6000,billed_charge_kwh=11.0)
        self.assertIsNone(r['previous']);self.assertIsNone(r['current']['battery_kwh'])
        self.assertEqual((r['since']['distance_km'],r['since']['odometer_km'],r['since']['km_per_kwh']),(3,None,None))
        # A loss this large means the battery side was not fully recorded.
        self.assertIsNone(self.compare('first',6000,billed_charge_kwh=40.0)['current']['battery_kwh'])

    def test_unknown_charge_and_bad_values_are_refused(self):
        self.charge('now','10',20);sync(self.archive,self.journal)
        with self.assertRaises(ValueError):compare_journal(self.journal,{'actual_krw':1},payment_id='none')
        for bad in (None,-1,True,float('nan')):
            with self.assertRaises(ValueError):self.compare('now',bad)


if __name__=='__main__':unittest.main()
