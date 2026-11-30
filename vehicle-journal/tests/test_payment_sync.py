"""Synthetic bidirectional payment and interrupted-write regression checks."""
import json
from unittest.mock import patch
import unittest
import test_journal as fixtures
from custom_components.carrot_ha.vehicle_journal.store import Journal,Conflict
from custom_components.carrot_ha.vehicle_journal.source import sync


class PaymentSyncTests(unittest.TestCase):
    setUp=fixtures.JournalTests.setUp
    tearDown=fixtures.JournalTests.tearDown
    event=fixtures.JournalTests.event
    charge=fixtures.JournalTests.charge
    def record(self):
        self.archive.put(self.charge());sync(self.archive,self.journal)
        return self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]

    def edit(self,row,amount):
        return self.journal.save_manual(row['id'],row['version'],{'kind':'expense','date':row['accounting_date'],'category':'charging','actual_krw':amount,'memo':'synthetic'})

    def test_charge_edit_context_and_corrections_survive_sync(self):
        self.archive.put(self.event('state','odo',{'odometer_km':45678,'charging':True,'field_measured_at':{'odometer_km':'2026-09-01T15:30:00Z'}}))
        row=self.record()
        self.assertEqual(row['odometer_km'],45678)
        self.assertEqual(row['battery_charge_kwh'],12)
        self.assertIsNone(row['billed_charge_kwh'])
        self.assertEqual(row['unit_price'],{'krw':300,'unit':'kWh','approximate':True})
        payload={'kind':'expense','date':row['accounting_date'],'category':'charging','actual_krw':12345,'odometer_km':45680,'billed_charge_kwh':36.5,'unit_price_krw':338}
        self.journal.save_manual(row['id'],row['version'],payload)
        sync(self.archive,self.journal,True)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertEqual(current['odometer_km'],45680)
        self.assertEqual(current['billed_charge_kwh'],36.5)
        self.assertEqual(current['unit_price']['krw'],338)
        self.assertEqual(current['automatic_charge']['odometer_km'],45678)
        self.assertEqual(current['automatic_charge']['battery_charge_kwh'],12)
        self.assertEqual(self.archive.charge_history('car')[0]['data']['actual_cost_krw'],12345)
        # Retention must not erase the previously preserved odometer.
        with self.archive.connect() as db:db.execute("DELETE FROM events WHERE kind='state'")
        sync(self.archive,self.journal,True)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertEqual(current['automatic_charge']['odometer_km'],45678)
        self.assertEqual(current['input']['unit_price_krw'],338)

    def test_group_context_preserves_missing_and_zero_quantities(self):
        row=self.record()
        with self.journal.connect() as db:
            db.execute('UPDATE mobility SET billed_charge_kwh=0,odometer_km=0 WHERE vehicle_id=?',(self.journal.vehicle,))
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertEqual(current['billed_charge_kwh'],0)
        self.assertEqual(current['odometer_km'],0)
        payload={'kind':'expense','date':row['accounting_date'],'category':'charging','actual_krw':0,'odometer_km':None}
        self.journal.save_manual(row['id'],row['version'],payload)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertIsNone(current['odometer_km'])
        self.assertEqual(current['automatic_charge']['odometer_km'],0)

    def test_distant_and_foreign_measurements_are_not_used(self):
        self.archive.put(self.event('state','distant',{'odometer_km':99999}))
        foreign=self.event('state','foreign',{'odometer_km':12345});foreign['device_id']='other'
        self.archive.put(foreign)
        event=self.charge();event['data'].update(started_at='2026-09-02T14:30:00Z',ended_at='2026-09-02T15:30:00Z')
        self.archive.put(event);sync(self.archive,self.journal)
        row=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertIsNone(row['odometer_km'])

    def test_missing_charge_odometer_remains_unknown(self):
        row=self.record()
        self.assertIsNone(row['odometer_km'])
        self.assertIsNone(row['automatic_charge']['odometer_km'])
        self.assertIsNone(row['billed_charge_kwh'])

    def test_both_directions_and_stale_editor(self):
        row=self.record();self.edit(row,8455);sync(self.archive,self.journal)
        group=self.archive.charge_history('car')[0]['data']
        self.assertEqual(group['actual_cost_krw'],8455)
        self.assertEqual(group['cost_source'],'actual')
        self.archive.set_charge_payment('car',group['payment_id'],group['source_event_ids'],group['payment_version'],4231)
        sync(self.archive,self.journal)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertEqual(current['actual_krw'],4231)
        self.assertEqual(current['input']['actual_krw'],4231)
        self.assertEqual(current['memo'],'synthetic')
        with self.assertRaises(Conflict):self.edit(row,9999)

    def test_restart_after_archive_write_before_queue_ack(self):
        row=self.record();self.edit(row,0)
        from custom_components.carrot_ha.vehicle_journal.payment_sync import reconcile
        original=self.archive.set_charge_payment
        def interrupted(*args):
            original(*args)
            raise OSError('synthetic interruption')
        with patch.object(self.archive,'set_charge_payment',side_effect=interrupted):
            with self.assertRaises(OSError):reconcile(self.archive,self.journal)
        restarted=Journal(self.journal.path,'entry','car','Asia/Seoul')
        sync(self.archive,restarted)
        group=self.archive.charge_history('car')[0]['data']
        self.assertEqual(group['actual_cost_krw'],0);self.assertEqual(group['payment_version'],1)
        with restarted.connect() as db:self.assertEqual(db.execute('SELECT COUNT(*) FROM payment_outbox').fetchone()[0],0)

    def test_legacy_override_recovers_once_and_later_dashboard_wins(self):
        row=self.record()
        with self.journal.connect() as db:
            extra={'journal_override':True,'input':{'kind':'expense','date':row['accounting_date'],'category':'charging','actual_krw':8455,'memo':'legacy'}}
            db.execute('UPDATE records SET extra_json=? WHERE id=?',(json.dumps(extra),row['id']))
            db.execute("UPDATE expenses SET actual_krw=8455,payment_owner='journal',payment_id=NULL,payment_version=NULL WHERE record_id=?",(row['id'],))
        sync(self.archive,self.journal)
        group=self.archive.charge_history('car')[0]['data'];self.assertEqual(group['actual_cost_krw'],8455)
        self.archive.set_charge_payment('car',group['payment_id'],group['source_event_ids'],group['payment_version'],999)
        sync(self.archive,self.journal)
        self.assertEqual(self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]['actual_krw'],999)

    def test_delete_actual_reverts_both_to_estimate(self):
        row=self.record();self.edit(row,8455);sync(self.archive,self.journal)
        group=self.archive.charge_history('car')[0]['data']
        self.archive.set_charge_payment('car',group['payment_id'],group['source_event_ids'],group['payment_version'],None)
        sync(self.archive,self.journal)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertIsNone(current['actual_krw']);self.assertIsNone(current['input']['actual_krw'])


    def test_older_legacy_override_cannot_replace_newer_dashboard_payment(self):
        row=self.record();group=self.archive.charge_history('car')[0]['data']
        self.archive.set_charge_payment('car',group['payment_id'],group['source_event_ids'],group['payment_version'],4231)
        with self.journal.connect() as db:
            extra={'journal_override':True,'input':{'kind':'expense','date':row['accounting_date'],'category':'charging','actual_krw':8455}}
            db.execute("UPDATE records SET extra_json=?,updated_at='2020-01-01T00:00:00+00:00' WHERE id=?",(json.dumps(extra),row['id']))
        sync(self.archive,self.journal)
        self.assertEqual(self.archive.charge_history('car')[0]['data']['actual_cost_krw'],4231)
        self.assertEqual(self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]['actual_krw'],4231)

    def test_queue_survives_failure_before_archive_write(self):
        row=self.record();self.edit(row,8455)
        with patch.object(self.archive,'set_charge_payment',side_effect=OSError('synthetic unavailable')):
            with self.assertRaises(OSError):sync(self.archive,self.journal)
        restarted=Journal(self.journal.path,'entry','car','Asia/Seoul');sync(self.archive,restarted)
        self.assertEqual(self.archive.charge_history('car')[0]['data']['actual_cost_krw'],8455)

    def test_legacy_reclassified_expense_is_not_changed_back_to_charging(self):
        row=self.record()
        with self.journal.connect() as db:
            extra={'journal_override':True,'input':{'kind':'expense','date':row['accounting_date'],'category':'parking','actual_krw':100}}
            db.execute('UPDATE records SET extra_json=? WHERE id=?',(json.dumps(extra),row['id']))
            db.execute("UPDATE expenses SET category='parking',actual_krw=100,payment_owner='journal',payment_id=NULL,payment_version=NULL WHERE record_id=?",(row['id'],))
        sync(self.archive,self.journal)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertEqual(current['category'],'parking');self.assertEqual(current['actual_krw'],100)

    def test_bidirectional_details_sync_between_dashboard_and_journal(self):
        row=self.record()
        group=self.archive.charge_history('car')[0]['data']
        loc1={'name':'이마트 성수점 충전소','address':'서울 성동구 뚝섬로 379','latitude':37.5401,'longitude':127.0562,'provider':'kakao','station_id':'st-1','selection_source':'manual'}
        # 1. Dashboard -> Journal
        self.archive.set_charge_payment('car',group['payment_id'],group['source_event_ids'],group['payment_version'],13000,
                                        details={'billed_charge_kwh':40.15,'unit_price_krw':324,'location':loc1})
        sync(self.archive,self.journal,True)
        current=self.journal.query('2026-09-01','2026-09-30')['recent_records'][0]
        self.assertEqual(current['actual_krw'],13000)
        self.assertEqual(current['billed_charge_kwh'],40.15)
        self.assertEqual(current['input']['unit_price_krw'],324)
        self.assertEqual(current['location']['name'],'이마트 성수점 충전소')
        # 2. Journal -> Dashboard
        loc2={'name':'잠실 롯데타워 충전소','address':'서울 송파구 올림픽로 300','latitude':37.5125,'longitude':127.1025,'provider':'kakao','station_id':'st-2','selection_source':'manual'}
        self.journal.save_manual(current['id'],current['version'],{
            'kind':'expense','date':current['accounting_date'],'category':'charging',
            'actual_krw':14850,'billed_charge_kwh':41.25,'unit_price_krw':360,'location':loc2,'memo':''
        })
        sync(self.archive,self.journal,True)
        updated=self.archive.charge_history('car')[0]['data']
        self.assertEqual(updated['actual_cost_krw'],14850)
        self.assertEqual(updated['billed_charge_kwh'],41.25)
        self.assertEqual(updated['unit_price_krw'],360)
        self.assertEqual(updated['location']['name'],'잠실 롯데타워 충전소')
