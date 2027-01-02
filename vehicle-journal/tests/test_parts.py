"""Consumables: which limit comes first, unknown stays unknown, and one list shared by every screen."""
from datetime import date,timedelta
from pathlib import Path
import tempfile
from uuid import uuid4
import unittest
import test_journal as fixtures
from custom_components.carrot_ha.vehicle_journal import parts
from custom_components.carrot_ha.vehicle_journal.snapshots import export_snapshot,snapshot_preview,restore_snapshot
from custom_components.carrot_ha.vehicle_journal.store import Conflict,Journal

TODAY=date(2026,12,10)


class PartsTests(unittest.TestCase):
    setUp=fixtures.JournalTests.setUp
    tearDown=fixtures.JournalTests.tearDown

    def add(self,name='엔진오일',months=12,km=10000,**extra):
        parts.save(self.journal,[dict(name=name,interval_months=months,interval_km=km,**extra)])
        return next(p for p in self.read()['parts'] if p['name']==name)['id']

    def read(self,odometer=None):
        original=parts.today_of;parts.today_of=lambda _:TODAY
        try:return parts.view(self.journal,odometer)
        finally:parts.today_of=original

    def record(self,day,tags,odometer=None,category='maintenance',**extra):
        payload=dict(kind='expense',date=day,category=category,actual_krw=1000,memo='',consumable_tags=tags,**extra)
        if odometer is not None:payload['odometer_km']=odometer
        return self.journal.save_manual(str(uuid4()),0,payload)

    def test_no_replacement_is_unknown_not_zero(self):
        self.add();part=self.read(50000)['parts'][0]
        self.assertEqual([part[k] for k in ('last','used_km','days_left','ratio')],[None]*4)
        self.assertEqual(parts.left_text(part),'')

    def test_the_limit_reached_first_decides(self):
        key=self.add()
        self.record('2026-01-15',[key],40000)
        by_time=self.read(41000)['parts'][0]
        self.assertEqual((by_time['used_km'],by_time['used_months'],by_time['days_left']),(1000,10,36))
        self.assertGreater(by_time['ratio'],.9);self.assertEqual(parts.left_text(by_time),'36일 남음')
        by_distance=self.read(52000)['parts'][0]
        self.assertEqual(by_distance['ratio'],1.2);self.assertEqual(parts.left_text(by_distance),'2,000km 지남')

    def test_record_without_odometer_still_counts_time(self):
        key=self.add();self.record('2025-12-09',[key])
        part=self.read(52000)['parts'][0]
        self.assertIsNone(part['used_km']);self.assertEqual(part['days_left'],-1);self.assertGreater(part['ratio'],1)

    def test_entered_start_then_a_newer_record_takes_over(self):
        key=self.add(start_date='2026-02-01',start_odometer_km=30000)
        self.assertEqual(self.read(35000)['parts'][0]['used_km'],5000)
        self.record('2026-08-01',[key],38000,location={'name':'한마음정비소'})
        part=self.read(40000)['parts'][0]
        self.assertEqual(part['used_km'],2000);self.assertEqual(part['last']['place'],'한마음정비소')
        self.assertEqual(part['history'][0]['ran_km'],8000);self.assertEqual(part['history'][1]['source'],'start')

    def test_start_completes_the_record_of_the_same_day(self):
        key=self.add(start_date='2026-02-01',start_odometer_km=30000);self.record('2026-02-01',[key])
        part=self.read(31000)['parts'][0]
        self.assertEqual((len(part['history']),part['used_km']),(1,1000))

    def test_start_odometer_without_a_date(self):
        self.add(start_odometer_km=30000);part=self.read(31000)['parts'][0]
        self.assertEqual((part['used_km'],part['days_left'],part['last']['date']),(1000,None,None))

    def test_deleting_the_record_returns_to_the_previous_replacement(self):
        key=self.add();self.record('2026-01-01',[key],1000);new=self.record('2026-06-01',[key],5000)
        self.assertEqual(self.read(6000)['parts'][0]['used_km'],1000)
        self.journal.change_status(new['id'],new['version'],'deleted')
        self.assertEqual(self.read(6000)['parts'][0]['used_km'],5000)

    def test_odometer_comes_from_the_latest_record_when_nothing_is_live(self):
        self.add();self.record('2026-03-01',[],99999);self.record('2026-09-01',[],42000)
        self.journal.save_manual(str(uuid4()),0,{'kind':'trip','date':'2026-09-02','odometer_km':42100,'memo':''})
        self.assertEqual(self.read()['odometer'],{'km':42100,'live':False})
        self.assertEqual(self.read(43000)['odometer'],{'km':43000,'live':True})

    def test_remove_keeps_names_and_adding_again_continues(self):
        key=self.add(start_date='2026-02-01',start_odometer_km=30000);self.record('2026-08-01',[key],38000)
        parts.save(self.journal,[],[key]);view=self.read(40000)
        self.assertEqual(view['parts'],[]);self.assertEqual(view['retired'][0]['name'],'엔진오일')
        self.assertEqual(self.add(months=6),key);part=self.read(40000)['parts'][0]
        self.assertEqual((part['interval_months'],part['start_odometer_km'],len(part['history'])),(6,30000,2))

    def test_wrong_input_changes_nothing(self):
        key=self.add()
        later=(parts.today_of(self.journal)+timedelta(days=1)).isoformat()
        for bad in (dict(name=' ',interval_km=1),dict(name='a'),dict(name='a',interval_km=0),dict(name='a',interval_km=-5),dict(name='a',interval_km=True),
                    dict(name='a',interval_km=1,start_date=later),dict(name='a',interval_km=1,start_date='2026-2-1'),dict(name='a',interval_km=1,icon='<svg>'),
                    dict(name='엔진오일',interval_km=1),dict(name='a',interval_km=1,other=1)):
            with self.assertRaises(ValueError,msg=bad):parts.save(self.journal,[dict(name='함께 온 항목',interval_km=5),bad])
        with self.assertRaises(Conflict):parts.save(self.journal,[dict(id='missing',name='a',interval_km=1)])
        self.assertEqual([p['id'] for p in self.read()['parts']],[key])

    def test_ids_already_used_in_records_can_be_brought_in(self):
        self.record('2026-06-01',['engine_oil'],5000)
        parts.save(self.journal,[dict(id='engine_oil',name='엔진오일',interval_km=10000)],create_ids=True)
        self.assertEqual(self.read(6000)['parts'][0]['used_km'],1000)
        offered=parts.offered([{'id':'engine_oil','label':'예전 이름'},{'id':'belt','label':'벨트'}],self.read())
        self.assertEqual(offered,[{'id':'engine_oil','label':'엔진오일'},{'id':'belt','label':'벨트'}])
        parts.save(self.journal,[],['engine_oil'])
        self.assertEqual(parts.offered([{'id':'engine_oil','label':'예전 이름'}],self.read()),[])

    def test_month_ends(self):
        self.assertEqual(parts.add_months(date(2026,1,31),1),date(2026,2,28))
        self.assertEqual(parts.add_months(date(2026,11,30),14),date(2028,1,30))

    def test_snapshot_keeps_them_and_an_older_snapshot_still_restores(self):
        key=self.add();meta={'vehicle_id':self.journal.vehicle,'device_id':'car','timezone':'Asia/Seoul'}
        plan=snapshot_preview(export_snapshot(self.journal,meta))
        with tempfile.TemporaryDirectory() as folder:
            new=Journal(Path(folder)/'new.sqlite3','other','car2','Asia/Seoul');restore_snapshot(new,plan,'other','car2')
            self.assertEqual(parts.view(new)['parts'][0]['id'],key)
            del plan['tables']['consumable_parts']
            old=Journal(Path(folder)/'old.sqlite3','other','car2','Asia/Seoul');restore_snapshot(old,plan,'other','car2')
            self.assertEqual(parts.view(old)['parts'],[])


if __name__=='__main__':unittest.main()
