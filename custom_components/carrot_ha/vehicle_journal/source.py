"""Project HA-local archive facts into the journal; never fetch remote history."""
from datetime import timedelta
import json
from .store import number, stamp
from .. import trip_repair, archive_codec, display_soc
from ..charge_costs import is_fast_charge
from ..battery import DEFAULT_SOC_CAPACITY_KWH


def soc_basis(journal):
    return getattr(journal,'soc_capacity_kwh',DEFAULT_SOC_CAPACITY_KWH)


def snapshot(archive, journal):
    trips=[]; charges=[]
    capacity=soc_basis(journal)
    with journal.connect() as journal_db:
        saved_odometers=dict(journal_db.execute("SELECT r.source_id,m.odometer_km FROM records r JOIN mobility m ON m.vehicle_id=r.vehicle_id AND m.record_id=r.id WHERE r.vehicle_id=? AND r.kind='charge'",(journal.vehicle,)))
    with archive.connect() as db:
        db.execute('BEGIN')
        generation=(db.execute('SELECT generation FROM journal_outbox WHERE device=?',(journal.device,)).fetchone()
                    if db.execute("SELECT 1 FROM sqlite_master WHERE name='journal_outbox'").fetchone() else None)
        generation=generation[0] if generation else 0
        derived={key:json.loads(body) for key,body in db.execute('SELECT id,body FROM trip_derivations WHERE device=?',(journal.device,))}
        energy={key:(distance,kwh) for key,distance,kwh in db.execute('SELECT id,distance_km,energy_kwh FROM trip_energy WHERE device=?',(journal.device,))}
        rows=db.execute('''SELECT id,json_remove(
                CASE WHEN instr(body,'_carrot_archive_v1')>0 THEN carrot_unpack(body) ELSE body END,
                '$.data.route','$.data.cloud_raw_trip.route')
            FROM events WHERE device=? AND kind='trip' ORDER BY observed,id''',(journal.device,))
        for source,body in rows:
            event=json.loads(body);data=event['data']
            trip_repair.apply(event,derived.get(source))
            # Boundary SOC from Wh exactly as the dashboard trip tab shows it.
            archive._format_trip_energy(data,capacity)
            try:
                start=stamp(data['started_at'])
                end=stamp(data['ended_at']) if data.get('ended_at') else start+timedelta(seconds=data.get('duration_s',0))
                if end<start:continue
            except (KeyError,ValueError,TypeError,OverflowError):continue
            distance=number(data.get('distance_m'))
            distance=distance/1000 if distance is not None else None
            kwh=None
            if not data.get('energy_rejected'):
                if data.get('energy_verified_for_summary'):
                    wh=number(data.get('energy_wh'));kwh=wh/1000 if wh is not None else None
                elif source in energy and not data.get('partial'):
                    distance,kwh=energy[source]
                    kwh=number(kwh)
            a,b=data.get('start_soc_percent'),data.get('end_soc_percent')
            valid_soc=(number(a) is not None and number(b) is not None and a<=100 and b<=100
                       and data.get('start_soc_source') == data.get('end_soc_source'))
            quality={'origin':'automatic','energy':'measured' if kwh is not None else 'missing',
                     'distance':'estimated' if data.get('distance_estimated') else 'measured',
                     'soc':'boundary' if valid_soc else 'missing',
                     'soc_source':data.get('start_soc_source') if data.get('start_soc_source') == data.get('end_soc_source') else 'mixed','partial':bool(data.get('partial'))}
            value=dict(started_at=start.isoformat(),ended_at=end.isoformat(),distance_km=distance,
                       drive_energy_kwh=kwh,drive_soc_used_pp=max(0,a-b) if valid_soc else None,
                       soc_start_percent=a if valid_soc else None,soc_end_percent=b if valid_soc else None)
            trips.append((source,value,quality))
        excluded={key for key, in db.execute('SELECT event_id FROM charge_exclusions WHERE device=? AND excluded=1',(journal.device,))}
        deleted=[key for key, in db.execute('SELECT event_id FROM charge_deletions WHERE device=?',(journal.device,))]
        charge_rows = list(db.execute('SELECT id,body FROM charge_summaries WHERE device=? ORDER BY started,id',(journal.device,)))
        # Backfill once, then inspect state only for newly discovered charge sessions.
        backfill=journal.synced_charge_edit_version()!=1
        pending=[json.loads(body) for key,body in charge_rows if backfill or key not in saved_odometers]
        samples=None
        if pending:
            lower=min(stamp(d['started_at']) for d in pending)-timedelta(seconds=90)
            upper=max(stamp(d['ended_at']) for d in pending)+timedelta(seconds=90)
            samples=trip_repair.Samples(db.execute("""SELECT observed,
                json_extract(body,'$.data.odometer_km'),json_extract(body,'$.data.field_measured_at.odometer_km'),
                NULL,NULL,json_extract(body,'$.data.measured_at'),json_extract(body,'$.data.stale'),
                json_extract(body,'$.data.charging'),json_extract(body,'$.data.driving')
                FROM events WHERE device=? AND kind='state' AND observed>=? AND observed<=? ORDER BY observed""",
                (journal.device,lower.isoformat(),upper.isoformat())))
        enriched = archive.enrich_charges_soc(journal.device, [{'data':json.loads(body)} for _,body in charge_rows], capacity)
        for (source,_), charge in zip(charge_rows, enriched):
            data=charge['data']
            mode='fast' if data.get('can_mode')==6 else 'slow' if data.get('can_mode')==4 else (
                ('fast' if is_fast_charge(data) else 'slow') if data.get('duration_s',0)>0 and number(data.get('energy_kwh')) is not None else 'unknown')
            value=dict(started_at=data['started_at'],ended_at=data['ended_at'],battery_charge_kwh=number(data.get('energy_kwh')),
                       charge_mode=mode,charged_soc_pp=number(data.get('soc_charged_percent')) if not data.get('soc_retroactive_estimated') else None)
            odo=number(data.get('odometer_km'))
            if odo is None:odo=saved_odometers.get(source)
            if odo is None and samples and (backfill or source not in saved_odometers):
                point=samples.nearest('odometer_km',stamp(data['started_at']).timestamp()) or samples.nearest('odometer_km',stamp(data['ended_at']).timestamp())
                odo=point['value'] if point else saved_odometers.get(source)
            value.update(odometer_km=odo,billed_charge_kwh=number(data.get('billed_charge_kwh')))
            quality={'origin':'automatic','charge_mode':'measured' if data.get('can_mode') in (4,6) else 'estimated',
                     'energy':data.get('source','estimated'),'partial':bool(data.get('partial'))}
            charges.append((source,value,quality,'excluded' if source in excluded else 'active'))
        groups=archive._charge_groups(db,journal.device)
    return trips,charges,groups,deleted,generation


def sync(archive, journal, force=False):
    """ACK only after facts AND daily summary are committed. Replay is safe."""
    with journal.lock:
        from .payment_sync import reconcile
        reconcile(archive,journal)
        with archive.connect() as db:
            row=db.execute('SELECT generation,acknowledged FROM journal_outbox WHERE device=?',(journal.device,)).fetchone()
        if not force and row and row[0]==row[1] and journal.synced_soc_basis()==soc_basis(journal) and journal.synced_display_soc_version()==display_soc.VERSION and journal.synced_charge_edit_version()==1:return False
        archive._ensure_derivations(journal.device)
        facts=snapshot(archive,journal)
        journal.import_snapshot(*facts)
        # Bypass Archive.connect tracking for queue acknowledgement itself.
        from contextlib import closing
        import sqlite3
        with closing(sqlite3.connect(archive.path,timeout=15)) as db, db:
            db.execute('UPDATE journal_outbox SET acknowledged=? WHERE device=? AND generation=?',
                       (facts[-1],journal.device,facts[-1]))
        return True


def outbox_pending(archive, device):
    """True when archive changes are waiting for the background journal sync (one indexed row)."""
    with archive.connect() as db:
        row = db.execute('SELECT generation,acknowledged FROM journal_outbox WHERE device=?', (device,)).fetchone()
    return bool(row and row[0] != row[1])


def sync_payment_group(archive, journal, payment_id, acknowledge=True):
    """Project one updated payment group without rescanning all historical trips.

    acknowledge=False when other archive changes were already pending before this edit: the group is
    projected at once, and the queue stays open so the regular background sync projects the rest.
    """
    with journal.lock:
        from .payment_sync import reconcile
        reconcile(archive, journal)
        with archive.connect() as db:
            row = db.execute('SELECT generation,acknowledged FROM journal_outbox WHERE device=?',
                             (journal.device,)).fetchone()
            generation = row[0] if row else 0
            groups = archive._charge_groups(db, journal.device)
        group = next((g for g in groups if g['event_id'] == payment_id), None)
        if (group is None
                or journal.synced_soc_basis() != soc_basis(journal)
                or journal.synced_display_soc_version() != display_soc.VERSION
                or journal.synced_charge_edit_version() != 1):
            return sync(archive, journal, True)
        if not acknowledge:
            journal.project_payment_group(group)
            return True
        journal.project_payment_group(group, generation)
        from contextlib import closing
        import sqlite3
        with closing(sqlite3.connect(archive.path, timeout=15)) as db, db:
            db.execute('UPDATE journal_outbox SET acknowledged=? WHERE device=? AND generation=?',
                       (generation, journal.device, generation))
        return True
