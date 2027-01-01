"""Charging cost placed on the days its energy was charged, for unit prices only.

Spending stays on the accounting date. A charge that crosses midnight stores its energy on both
days, so dividing the whole cost by one day's energy gave prices many times too high."""
import json


def cost_by_day(db,vehicle,time_zone,start,end):
    """Cost per day in the range; each charging expense is split by its sessions' energy per day."""
    result={}
    rows=db.execute('''SELECT e.record_id,e.accounting_date,COALESCE(e.actual_krw,e.estimated_krw) FROM expenses e
        JOIN records r ON r.vehicle_id=e.vehicle_id AND r.id=e.record_id
        WHERE e.vehicle_id=? AND e.category='charging' AND r.status='active'
        AND COALESCE(e.actual_krw,e.estimated_krw) IS NOT NULL AND (e.accounting_date BETWEEN ? AND ?
        OR EXISTS (SELECT 1 FROM expense_members x JOIN day_parts p ON p.vehicle_id=x.vehicle_id AND p.record_id=x.charge_id
            WHERE x.vehicle_id=e.vehicle_id AND x.expense_id=e.record_id AND p.accounting_timezone=? AND p.day BETWEEN ? AND ?)
        OR EXISTS (SELECT 1 FROM day_parts p WHERE p.vehicle_id=e.vehicle_id AND p.record_id=e.record_id
            AND p.accounting_timezone=? AND p.day BETWEEN ? AND ?))''',
        (vehicle,start,end,time_zone,start,end,time_zone,start,end)).fetchall()
    for key,accounting_date,cost in rows:
        energy={}
        for day,metrics in db.execute('''SELECT p.day,p.metrics_json FROM day_parts p JOIN records r
            ON r.vehicle_id=p.vehicle_id AND r.id=p.record_id WHERE p.vehicle_id=? AND p.accounting_timezone=?
            AND r.status='active' AND (p.record_id=? OR p.record_id IN
                (SELECT charge_id FROM expense_members WHERE vehicle_id=? AND expense_id=?))''',
            (vehicle,time_zone,key,vehicle,key)):
            metrics=json.loads(metrics);kwh=metrics.get('battery_charge_kwh') or metrics.get('billed_charge_kwh') or 0
            if kwh>0:energy[day]=energy.get(day,0)+kwh
        total=sum(energy.values())
        for day,share in ({day:kwh/total for day,kwh in energy.items()} if total else {accounting_date:1}).items():
            if day is not None and start<=day<=end:result[day]=result.get(day,0)+cost*share
    return result
