"""Options kept on one Home Assistant: off without the file, limited to one vehicle, never erasing saved items."""
import json
from pathlib import Path
from uuid import uuid4
import unittest
import test_journal as fixtures
from custom_components.carrot_ha.vehicle_journal.local_options import FILE,load


class LocalOptionsTests(unittest.TestCase):
    setUp=fixtures.JournalTests.setUp
    tearDown=fixtures.JournalTests.tearDown

    def write(self,value):
        path=Path(self.journal.path).with_name(FILE)
        path.write_text(value if isinstance(value,str) else json.dumps(value),encoding='utf-8')

    def trip(self,source):
        key=str(uuid4())
        self.journal.save_manual(key,0,{'kind':'trip','date':'2026-09-03','distance_km':10,'memo':''})
        if source:
            with self.journal.connect() as db:
                db.execute("UPDATE records SET origin='automatic',source_kind='trip',source_id=?,quality_json=? WHERE id=?",(key,json.dumps({'source':source}),key));db.commit()
        return key

    def ledger(self,**extra):
        return {r['id'] for r in self.journal.query('2026-09-01','2026-09-30',manual_records=True,**extra)['records']}

    def test_nothing_without_the_file(self):
        manual,automatic=self.trip(None),self.trip('other_source')
        self.assertEqual(self.ledger(),{manual})
        self.assertEqual(self.journal.query('2026-09-01','2026-09-30')['vehicle_options'],{'maintenance_items':[],'ledger_trip_sources':[]})

    def test_only_the_named_vehicle(self):
        manual,automatic=self.trip(None),self.trip('other_source')
        options={'maintenance_items':[{'id':'oil','label':'Oil'}],'ledger_trip_sources':['other_source']}
        self.write({'another-vehicle':options});self.assertEqual(self.ledger(),{manual})
        self.write({Path(self.journal.path).stem:options})
        self.assertEqual(self.ledger(),{manual,automatic})
        self.assertEqual(self.ledger(record_categories=['trip']),{manual,automatic})
        self.assertEqual(self.ledger(record_categories=['maintenance']),set())
        self.assertEqual(self.journal.query('2026-09-01','2026-09-30')['vehicle_options'],options)

    def test_a_broken_file_is_ignored(self):
        key=Path(self.journal.path).stem
        for bad in ('{','[]',{key:{'maintenance_items':[{'id':'x'}]}},{key:{'maintenance_items':'oil'}},{key:{'ledger_trip_sources':'other_source'}},{key:[1]}):
            self.write(bad)
            with self.assertLogs('custom_components.carrot_ha.vehicle_journal.local_options','WARNING'):
                self.assertEqual(load(self.journal.path),{'maintenance_items':[],'ledger_trip_sources':[]})

    def test_saved_items_stay_readable_without_the_file(self):
        key=str(uuid4())
        self.journal.save_manual(key,0,{'kind':'expense','date':'2026-09-03','category':'maintenance','actual_krw':1000,'memo':'','consumable_tags':['oil']})
        self.assertEqual(self.journal.query('2026-09-01','2026-09-30')['records'][0]['input']['consumable_tags'],['oil'])


if __name__=='__main__':unittest.main()
