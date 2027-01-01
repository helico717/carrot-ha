import asyncio
from datetime import datetime,timedelta
from pathlib import Path
import json
import sys
import tempfile
import types
import unittest
from unittest.mock import patch
from uuid import uuid4
from zoneinfo import ZoneInfo
pkg=types.ModuleType('custom_components.carrot_ha');pkg.__path__=['custom_components/carrot_ha']
cc=sys.modules.setdefault('custom_components',types.ModuleType('custom_components'))
pkg=sys.modules.setdefault('custom_components.carrot_ha',pkg)
setattr(cc,'carrot_ha',pkg)
from custom_components.carrot_ha.vehicle_journal.store import Journal
from custom_components.carrot_ha.vehicle_journal.snapshots import export_snapshot
from custom_components.carrot_ha.vehicle_journal.nas_backup import ManagedStore,verify,network_path
from custom_components.carrot_ha.vehicle_journal.stations import Stations
from custom_components.carrot_ha.vehicle_journal import automatic_locations as auto
from custom_components.carrot_ha.storage import Archive
from custom_components.carrot_ha.vehicle_journal.source import sync

class FactsTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.j=Journal(Path(self.temp.name)/'journal.db','entry','car','Asia/Seoul')
    def tearDown(self):self.temp.cleanup()
    def fuel(self,d,odo,liters,full=True,estimated=False):
        p={'kind':'expense','date':d,'category':'refueling','actual_krw':int((liters or 0)*1800),'odometer_km':odo,'full_tank':full,'fuel_quantity_source':'estimated' if estimated else 'reported','location':{'name':'Station A','provider':'opinet','station_id':'A','latitude':37.5,'longitude':127.0}}
        if liters is not None:p['fuel_liters']=liters
        return self.j.save_manual(str(uuid4()),0,p)
    def test_full_intervals_partial_and_weighted_average(self):
        self.fuel('2026-01-01',1000,60);self.fuel('2026-01-05',1200,10,False);self.fuel('2026-01-10',2000,40);self.fuel('2026-01-20',2300,30,estimated=True)
        q=self.j.query('2026-01-01','2026-01-31');e=q['efficiency_facts'];self.assertEqual(e['selected']['distance_km'],1300);self.assertEqual(e['selected']['fuel_liters'],80);self.assertEqual(e['selected']['efficiency_km_l'],16.25);self.assertTrue(e['overall']['estimated']);self.assertEqual(e['intervals'][0]['partial_count'],1)
        g=q['station_stats']['places'][0];self.assertEqual(g['visits'],4);self.assertEqual(g['fuel_liters'],140);self.assertEqual(g['fuel_average_krw'],1800)
    def test_incomplete_and_same_day_full_not_fabricated(self):
        self.fuel('2026-02-01',1000,50);self.fuel('2026-02-05',1100,None,False);self.fuel('2026-02-10',1500,30);self.fuel('2026-02-10',1600,10)
        q=self.j.query('2026-02-01','2026-02-28');self.assertIsNone(q['efficiency_facts']['selected']['efficiency_km_l']);self.assertTrue(q['efficiency_facts']['warnings'])
    def test_same_day_split_full_fill_and_partial_plus_full(self):
        self.fuel('2026-03-01',10000,50)
        self.fuel('2026-03-10',10800,45)
        self.fuel('2026-03-10',10801,5)
        self.fuel('2026-03-20',11200,10,False)
        self.fuel('2026-03-20',11500,30,True)
        q=self.j.query('2026-03-01','2026-03-31');e=q['efficiency_facts']
        self.assertEqual(e['warnings'],[])
        self.assertEqual(e['selected']['interval_count'],2)
        self.assertEqual(e['selected']['distance_km'],1500)
        self.assertEqual(e['selected']['fuel_liters'],90)
        self.assertAlmostEqual(e['selected']['efficiency_km_l'],1500/90,places=4)
    def test_station_effective_krw_combines_actual_and_estimated(self):
        loc={'name':'Home Charger','provider':'kakao','station_id':'H1','latitude':37.37,'longitude':126.97}
        self.j.save_manual(str(uuid4()),0,{'kind':'expense','date':'2026-04-01','category':'charging','actual_krw':10000,'billed_charge_kwh':30,'location':loc})
        r2=self.j.save_manual(str(uuid4()),0,{'kind':'expense','date':'2026-04-02','category':'charging','billed_charge_kwh':25,'location':loc})
        with self.j.connect() as db:
            db.execute('UPDATE expenses SET estimated_krw=8000 WHERE vehicle_id=? AND record_id=?',(self.j.vehicle,r2['id']))
        q=self.j.query('2026-04-01','2026-04-30')
        g=q['station_stats']['places'][0]
        self.assertEqual(g['visits'],2)
        self.assertEqual(g['actual_krw'],10000)
        self.assertEqual(g['estimated_krw'],8000)
        self.assertEqual(g['effective_krw'],18000)
    def test_snapshot_roundtrip_location_and_quantities(self):
        self.fuel('2026-01-01',1000,40);meta={'vehicle_id':self.j.vehicle,'device_id':'car','title':'Synthetic','fuel':'diesel','timezone':'Asia/Seoul'}
        self.content=export_snapshot(self.j,meta);self.assertTrue(verify(self.content)['restored'])
        directory=Path(self.temp.name)/'vehicle-journal';store=ManagedStore(directory);clock=datetime(2026,1,1,3,tzinfo=ZoneInfo('Asia/Seoul'))
        result=store.write_run([('entry',self.content)],clock);self.assertTrue(result['restore_verified']);name=next(iter(store.load()['objects']));self.assertEqual(store.read(name),self.content)
        (directory/name).write_bytes(b'corrupt')
        with self.assertRaises(ValueError):store.read(name)
    def test_gfs_and_failed_run_keep_existing_index(self):
        self.fuel('2026-01-01',1000,40);content=export_snapshot(self.j,{'vehicle_id':self.j.vehicle,'device_id':'car','title':'Synthetic','fuel':'diesel','timezone':'Asia/Seoul'})
        directory=Path(self.temp.name)/'vehicle-journal';store=ManagedStore(directory)
        # Retention logic uses real verified first snapshot, then synthetic repetition of that proof.
        proof=verify(content)
        with patch('custom_components.carrot_ha.vehicle_journal.nas_backup.verify',return_value=proof):
            for day in range(0,400,3):store.write_run([('entry',content)],datetime(2025,1,1,3,tzinfo=ZoneInfo('Asia/Seoul'))+timedelta(days=day))
        index=store.load();self.assertEqual([len(index['generations'][k]) for k in ('daily','weekly','monthly')],[7,4,12]);before=(directory/'index.json').read_bytes()
        with self.assertRaises(ValueError):store.write_run([('entry',b'bad')],datetime.now(ZoneInfo('Asia/Seoul')))
        self.assertEqual((directory/'index.json').read_bytes(),before)
        unrelated=directory/'ha-backup.tar';unrelated.write_bytes(b'keep')
        with patch('custom_components.carrot_ha.vehicle_journal.nas_backup.verify',return_value=proof):store.write_run([('entry',content)],datetime(2027,1,1,3,tzinfo=ZoneInfo('Asia/Seoul')))
        self.assertEqual(unrelated.read_bytes(),b'keep')
    def test_delete_removes_only_the_chosen_owned_snapshot(self):
        self.fuel('2026-01-01',1000,40);content=export_snapshot(self.j,{'vehicle_id':self.j.vehicle,'device_id':'car','title':'Synthetic','fuel':'diesel','timezone':'Asia/Seoul'})
        directory=Path(self.temp.name)/'vehicle-journal';store=ManagedStore(directory);start=datetime(2026,1,1,3,tzinfo=ZoneInfo('Asia/Seoul'))
        for day in (0,1):store.write_run([('entry',content)],start+timedelta(days=day))
        names=sorted(store.load()['objects'],key=lambda n:store.load()['objects'][n]['created_at']);keep=directory/'HA.tar';keep.write_bytes(b'keep')
        for bad in ('HA.tar','index.json','../x','snapshot-'+'0'*36+'-'+'0'*32+'.zip'):
            with self.assertRaises(ValueError):store.delete(bad)
        unlink=Path.unlink
        def busy(path,missing_ok=False):
            if path.name==names[1]:raise PermissionError
            return unlink(path,missing_ok=missing_ok)
        with patch.object(Path,'unlink',busy):
            with self.assertRaises(ValueError):store.delete(names[1])
        self.assertTrue((directory/names[1]).exists())
        self.assertIn(names[1],store.load()['objects'])
        index=store.delete(names[1]);self.assertEqual(list(index['objects']),[names[0]]);self.assertEqual(store.load(),index)
        self.assertFalse((directory/names[1]).exists());self.assertEqual(keep.read_bytes(),b'keep');self.assertEqual(store.read(names[0]),content)
        self.assertNotIn(names[1],json.dumps(index['generations']))
        store.delete(names[0]);self.assertEqual(store.load()['objects'],{});self.assertTrue(store.write_run([('entry',content)],start+timedelta(days=3))['restore_verified'])
    def test_path_rejects_local_and_unowned_directory(self):
        with self.assertRaises(ValueError):network_path('/tmp/vehicle-journal')
        directory=Path(self.temp.name)/'occupied';directory.mkdir();(directory/'HA.tar').write_bytes(b'keep')
        with self.assertRaises(ValueError):ManagedStore(directory).load()
    def test_automatic_position_fee_unchanged_and_user_override(self):
        archive=Archive(Path(self.temp.name)/'archive.db')
        archive.put({'schema':1,'device_id':'car','event_id':'state1','kind':'state','observed_at':'2026-01-01T01:00:00+00:00','data':{'gps':{'latitude':37.5,'longitude':127.0,'accuracyM':5,'measured_at':'2026-01-01T01:00:00+00:00','speedMps':0}}})
        archive.put({'schema':1,'device_id':'car','event_id':'charge1','kind':'charge','observed_at':'2026-01-01T02:00:00+00:00','data':{'started_at':'2026-01-01T01:00:00+00:00','ended_at':'2026-01-01T02:00:00+00:00','duration_s':3600,'energy_kwh':10,'cost_krw':3000,'can_mode':4}})
        sync(archive,self.j);before=self.j.query('2026-01-01','2026-01-31')['totals']['charge_effective_krw'];item=auto.pending(self.j)[0];point=auto.position(archive,self.j,item[3]);self.assertIsNotNone(point)
        location={'name':'Charger','latitude':37.5,'longitude':127.0,'provider':'kakao','station_id':'42','station_type':'charging','selection_source':'automatic'}
        self.assertTrue(auto.save(self.j,item,point,location,'ok'));auto.propagate(self.j)
        after=self.j.query('2026-01-01','2026-01-31');self.assertEqual(after['totals']['charge_effective_krw'],before);self.assertEqual(after['recent_records'][0]['location']['name'],'Charger');self.assertEqual(after['station_stats']['places'][0]['battery_kwh'],10)
        rid,ver=item[:2];self.j.change_location(rid,ver+1,None);self.assertEqual(auto.pending(self.j),[])

    def test_mixed_places_keep_session_volumes_without_invented_price(self):
        charges=[]
        for number,place in enumerate(('A','B')):
            key=str(uuid4());self.j.save_manual(key,0,{'kind':'charge','date':'2026-01-01','battery_charge_kwh':10,'actual_krw':3000,'location':{'name':place,'latitude':37.5,'longitude':127,'provider':'kakao','station_id':place,'selection_source':'automatic'}});charges.append(key)
        with self.j.connect() as db:
            expenses=[r[0] for r in db.execute('SELECT record_id FROM expenses')];target=expenses[0]
            db.execute('DELETE FROM expense_members');db.executemany('INSERT INTO expense_members VALUES (?,?,?)',[(self.j.vehicle,target,key) for key in charges]);db.execute('UPDATE expenses SET actual_krw=6000 WHERE record_id=?',(target,));db.execute("UPDATE records SET status='deleted' WHERE kind='expense' AND id<>?",(target,))
            db.execute('UPDATE records SET extra_json=? WHERE id=?',(json.dumps({'location':{'name':'A','provider':'kakao','station_id':'A','selection_source':'automatic'}}),target))
        auto.propagate(self.j)
        from custom_components.carrot_ha.vehicle_journal.station_stats import facts
        with self.j.connect() as db:result=facts(db,self.j.vehicle,'2026-01-01','2026-01-31')
        self.assertEqual(len(result['places']),2);self.assertEqual(sum(p['battery_kwh'] for p in result['places']),20);self.assertTrue(all(p['battery_average_krw'] is None for p in result['places']))

class ProviderTests(unittest.IsolatedAsyncioTestCase):
    async def test_ev_nearest_and_no_station_tariff(self):
        station=Stations(types.SimpleNamespace())
        async def cached(*args,**kw):return {'documents':[{'category_name':'교통 > 전기차 충전소','id':'far','place_name':'Far','x':'127','y':'37.51','distance':'1000'},{'category_name':'교통 > 전기차 충전소','id':'near','place_name':'Near','x':'127','y':'37.5','distance':'10'}]}
        station.cached=cached;r=await station.nearby('charging',37.5,127);self.assertEqual(r['selected']['location']['station_id'],'near');self.assertIsNone(r['selected']['unit_price_krw']);self.assertEqual(r['selected']['price_basis'],'existing_ev_tariff')

    async def test_duplicate_coordinates_do_not_pick_first_station(self):
        station=Stations(types.SimpleNamespace())
        async def cached(*args,**kw):return {'documents':[{'category_name':'교통 > 전기차 충전소','id':key,'place_name':key,'x':'127','y':'37.5'} for key in ['A','B']]}
        station.cached=cached
        result=await station.nearby('charging',37.5,127)
        self.assertIsNone(result['selected']);self.assertEqual(len(result['candidates']),2)
        self.assertIn('여러 충전소',result['message'])

    async def test_remote_station_is_not_selected(self):
        station=Stations(types.SimpleNamespace())
        async def cached(*args,**kw):return {'documents':[{'category_name':'교통 > 전기차 충전소','id':'A','place_name':'A','x':'127','y':'37.51'}]}
        station.cached=cached
        result=await station.nearby('charging',37.5,127)
        self.assertIsNone(result['selected'])
