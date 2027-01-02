// 데모의 소모품. 계산은 vehicle_journal/parts.py와 같다.
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,DAY=864e5,at=s=>Date.parse(s+'T00:00:00Z');
const addMonths=(s,n)=>{const d=new Date(s+'T00:00:00Z'),k=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);d.setUTCDate(Math.min(k,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d.toISOString().slice(0,10);};
export function makeParts(db,today){
  const T=iso(today),ago=n=>iso(new Date(today.getTime()-n*DAY)),P=(id,name,interval_km,interval_months,start_date=null,start_odometer_km=null)=>({id,name,interval_km,interval_months,start_date,start_odometer_km});
  const store={ev:[P('cabin_filter','에어컨필터(항균필터)',15000,12),P('wiper','와이퍼',null,12),P('brake_fluid','브레이크 오일',null,24),P('tires','타이어',30000,null,ago(715),8100),P('aux_battery','12V 배터리',null,48,ago(900))],
    ice:[P('engine_oil','엔진오일 및 오일필터',10000,12),P('fuel_filter','연료필터',30000,24),P('mission_oil','미션오일',60000,48),P('front_pad','브레이크 패드(앞)',40000,null,ago(600),63000)]},gone={};
  const view=v=>{const rec=(db[v]?.records||[]).filter(r=>r.status==='active'),odo=Math.max(0,...rec.map(r=>r.odometer_km||0))||null;
    return {odometer:{km:odo,live:v==='ev'},retired:gone[v]||[],parts:(store[v]||[]).map(p=>{
      const h=rec.filter(r=>r.category==='maintenance'&&r.input?.consumable_tags?.includes(p.id)).map(r=>({date:r.accounting_date,odometer_km:r.odometer_km??null,record_id:r.id,title:r.subcategory,place:r.location?.name,source:'record'}));
      if(p.start_date&&!h.some(x=>x.date===p.start_date))h.push({date:p.start_date,odometer_km:p.start_odometer_km,source:'start'});h.sort((a,b)=>b.date.localeCompare(a.date));
      h.forEach((x,i)=>{const o=h[i+1];if(o&&x.odometer_km!=null&&o.odometer_km!=null&&x.odometer_km>=o.odometer_km)x.ran_km=x.odometer_km-o.odometer_km;});
      const last=h[0]||null,r={...p,last,history:h,used_km:last?.odometer_km!=null&&odo!=null?Math.max(0,Math.round(odo-last.odometer_km)):null,days_left:null};
      if(last&&p.interval_months){const due=addMonths(last.date,p.interval_months);r.days_left=Math.round((at(due)-at(T))/DAY);r.days_total=Math.round((at(due)-at(last.date))/DAY);let m=0;while(addMonths(last.date,m+1)<=T)m++;r.used_months=m;}
      return r;})};};
  const drop=(v,id)=>{const a=store[v]||[],i=a.findIndex(x=>x.id===id);if(i>=0)(gone[v]??=[]).push(...a.splice(i,1));};
  return {view,save(v,list,remove=[]){const a=store[v]??=[];for(const id of remove)drop(v,id);
      for(const p of list){const o=p.id&&a.find(x=>x.id===p.id);if(o){Object.assign(o,p);continue;}const g=gone[v]||[],k=g.findIndex(x=>x.name===p.name),old=k>=0?g.splice(k,1)[0]:null;a.push({start_date:null,start_odometer_km:null,id:'p'+Date.now()+a.length,...old,...Object.fromEntries(Object.entries(p).filter(([k,x])=>!old||x!=null||!k.startsWith('start_')))});}return view(v);},
    remove(v,id){drop(v,id);return view(v);}};
}
