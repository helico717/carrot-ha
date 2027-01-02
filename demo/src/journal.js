import {makeParts} from './parts.js';
// 합성 데이터만 사용하는 차계부 mockHass. 실제 기록·위치·식별자는 들어 있지 않다.
const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const PLACES={
  charging:[['시청 지하주차장 충전소','서울 중구 세종대로 110',37.5663,126.9779],['한빛휴게소 급속충전소','대전 유성구 가온로 12',36.3622,127.3561],['행궁 공영주차장 충전소','경기 수원시 팔달구 효원로 1',37.2636,127.0286]],
  refueling:[['새빛주유소','경기 구리시 가온로 24',37.5943,127.1296],['바다셀프주유소','강원 강릉시 해안로 8',37.7519,128.8761]],
  washing:[['맑은손세차','서울 성동구 물빛길 3',37.5634,127.0369]]
};
const loc=(k,i)=>{const p=PLACES[k][i%PLACES[k].length];return {name:p[0],address:p[1],latitude:p[2],longitude:p[3],provider:'kakao',station_id:k+i%PLACES[k].length,selection_source:'manual'};};
export function makeJournal({today=new Date()}={}){
  const vehicles=[
    {entry_id:'ev',title:'ID.4 PRO',fuel:'electric',linked:true,is_default:true},
    {entry_id:'ice',title:'디젤 차',fuel:'diesel',linked:false},
    {entry_id:'old',title:'예전 차',fuel:'gasoline',linked:false,deleted:true}];
  const db={ev:{records:[],daily:{}},ice:{records:[],daily:{}},old:{records:[],daily:{}}};
  let id=0;const todayIso=iso(today);
  const add=(v,day,category,krw,extra={})=>{const r={id:`r${++id}`,version:1,origin:'manual',status:'active',kind:'expense',accounting_date:day,category,actual_krw:krw,estimated_krw:null,memo:'',attachments:[],quality:{},input:{kind:'expense',date:day,category,actual_krw:krw,time:`${pad(8+id%12)}:${pad(id*7%60)}`},...extra};r.input={...r.input,...(extra.input||{})};db[v].records.push(r);return r;};
  const start=new Date(today.getFullYear()-1,0,1);let odoEv=8000,odoIce=61000;
  for(let d=new Date(start),n=0;iso(d)<=todayIso;d.setDate(d.getDate()+1),n++){
    const day=iso(d),km=n%6===5?0:Math.round((18+rnd()*52)*10)/10,cold=Math.cos(n/365*2*Math.PI),eff=5.6-cold*0.9+rnd()*0.4;
    const e={day,distance_km:km,energy_distance_km:km,drive_energy_kwh:+(km/eff).toFixed(2),battery_charge_kwh:null,billed_charge_kwh:null,charge_effective_krw:null,drive_soc_used_pp:+(km/eff/0.64).toFixed(1),slow_count:0,fast_count:0,unknown_count:0,quality:{soc_distance_km:km}};
    odoEv+=km;
    if(n%5===2){const fast=n%15===2,kwh=+(22+rnd()*24).toFixed(1),rate=fast?347:(n>200?292:268),krw=Math.round(kwh*rate),i=fast?1:n%2?0:2;
      e.battery_charge_kwh=kwh;e.billed_charge_kwh=+(kwh*1.06).toFixed(1);e.charge_effective_krw=krw;e[fast?'fast_count':'slow_count']=1;
      const r=add('ev',day,'charging',n%10===2?krw:null,{origin:'automatic',estimated_krw:krw,charge_mode:fast?'fast':'slow',battery_charge_kwh:kwh,billed_charge_kwh:e.billed_charge_kwh,odometer_km:Math.round(odoEv),occurred_at:`${day}T${pad(10+n%10)}:2${n%10}:00+09:00`,location:n%25===22?null:loc('charging',i),unit_price:{krw:rate,unit:'kWh',approximate:n%10!==2}});r.input=null;}
    db.ev.daily[day]=e;
    if(n%24===6)add('ev',day,'washing',n%48===6?15000:22000,{subcategory:'손세차',location:loc('washing',0),odometer_km:Math.round(odoEv)});
    if(n===40||n===334)add('ev',day,'maintenance',n===40?38000:184000,{subcategory:n===40?'에어컨 필터 (항균)':'와이퍼 블레이드 · 브레이크 오일',memo:n===40?'':'앞·뒤 모두 교체, 다음 점검은 2만km',odometer_km:Math.round(odoEv),input:{consumable_tags:n===40?['cabin_filter']:['wiper','brake_fluid']},attachments:n===40?[]:[{id:'ph1',name:'정비 명세서.jpg'},{id:'ph2',name:'와이퍼.jpg'}]});
    if(n===344)add('ev',day,'tuning',96000,{subcategory:'콘솔 정리함'});
    if(n===347)add('ev',day,'toll',7200,{memo:'왕복'});
    if(n===20)add('ev',day,'insurance',812000,{subcategory:'자동차보험 갱신'});
    if(n===170)add('ev',day,'tax',65000,{subcategory:'자동차세 상반기'});
    const extra={'11-08':['washing',15000,{subcategory:'손세차',location:loc('washing',0)}],'11-21':['toll',4800,{memo:'왕복'}],'12-06':['washing',22000,{subcategory:'손세차',location:loc('washing',0)}],'12-12':['maintenance',38000,{subcategory:'와이퍼 블레이드',input:{consumable_tags:['wiper']}}],'12-17':['tuning',24000,{subcategory:'콘솔 정리함'}],'12-20':['toll',7200,{memo:'왕복'}]}[day.slice(0,5)==='2026-'?day.slice(5):''];
    if(extra)add('ev',day,extra[0],extra[1],{odometer_km:Math.round(odoEv),...extra[2]});
    const k2=n%7===6?Math.round(60+rnd()*160):Math.round(rnd()*18);odoIce+=k2;
    db.ice.daily[day]={day,distance_km:null,energy_distance_km:null,drive_energy_kwh:null,battery_charge_kwh:null,charge_effective_krw:null,drive_soc_used_pp:null,slow_count:0,fast_count:0,unknown_count:0,quality:{}};
    if(n%17===9){const L=+(44+rnd()*12).toFixed(2),price=Math.round(1480+rnd()*120),full=n%51!==9;add('ice',day,'refueling',Math.round(L*price),{subcategory:'',odometer_km:odoIce,location:loc('refueling',n%3===0?1:0),unit_price:{krw:price,unit:'L'},input:{fuel_liters:L,unit_price_krw:price,fuel_type:'diesel',full_tank:full,odometer_km:odoIce}});}
    if(n===351)add('ice',day,'maintenance',128000,{subcategory:'엔진오일 교환 · 연료필터',odometer_km:odoIce,location:{name:'한마음정비소',address:'경기 구리시 가온로 50'},input:{consumable_tags:['engine_oil','fuel_filter']},import_source:{fields:{'날짜':day,'항목':'엔진오일','금액':'128000','누적주행거리':String(odoIce),'메모':''}}});
    if(n===349)add('ice',day,'washing',12000,{subcategory:'자동세차'});
    if(n===358){const r=add('ice',day,'other',null,{kind:'trip',category:null,odometer_km:odoIce});r.input={kind:'trip',date:day,odometer_km:odoIce};}
  }
  const last=db.ev.records.filter(r=>r.category==='washing').pop();last.status='deleted';
  const parts=makeParts(db,today);
  const P=new URLSearchParams(globalThis.location?.search||'');
  const query=(v,m)=>{
    const s=db[v],inR=r=>r.accounting_date>=m.from&&r.accounting_date<=m.to,act=s.records.filter(r=>inR(r)&&r.status==='active');
    const days={};for(const d of Object.values(s.daily))if(d.day>=m.from&&d.day<=m.to)days[d.day]={...d,cost_categories:{}};
    const cats={};for(const r of act)if(r.kind==='expense'){const k=r.actual_krw??r.estimated_krw??0;for(const t of [cats,days[r.accounting_date]?.cost_categories||{}]){const c=t[r.category]??={actual_krw:0,estimated_krw:0,effective_krw:0,count:0};c.effective_krw+=k;c[r.actual_krw!=null?'actual_krw':'estimated_krw']+=k;c.count++;}}
    const daily=Object.values(days),sum=k=>daily.some(d=>d[k]!=null)?daily.reduce((n,d)=>n+(d[k]||0),0):null,totals={};
    for(const k of ['distance_km','energy_distance_km','drive_energy_kwh','battery_charge_kwh','billed_charge_kwh','charge_effective_krw','drive_soc_used_pp','slow_count','fast_count','unknown_count'])totals[k]=sum(k);
    totals.efficiency_km_kwh=totals.drive_energy_kwh?totals.energy_distance_km/totals.drive_energy_kwh:null;totals.categories=cats;totals.total_cost_krw=Object.values(cats).reduce((n,c)=>n+c.effective_krw,0);
    const cat=r=>r.kind==='trip'?'trip':['charging','refueling','maintenance','washing','tuning'].includes(r.category)?r.category:'other';
    let list=s.records.filter(r=>inR(r)&&(!m.record_categories?.length||m.record_categories.includes(cat(r)))&&(!m.place||r.location?.station_id===m.place.split(':')[1]));
    const amt=r=>r.actual_krw??r.estimated_krw;list.sort((a,b)=>b.accounting_date.localeCompare(a.accounting_date));
    if(m.record_sort&&m.record_sort!=='time')list.sort((a,b)=>(amt(a)==null)-(amt(b)==null)||(amt(a)-amt(b))*(m.record_sort==='amount_desc'?-1:1));
    const off=m.offset||0,fuel=act.filter(r=>r.category==='refueling'),fq=rows=>{const l=rows.reduce((n,r)=>n+r.input.fuel_liters,0),c=rows.reduce((n,r)=>n+r.actual_krw,0);return {fuel_liters:rows.length?+l.toFixed(2):null,fuel_count:rows.length,fuel_cost_krw:c,priced_liters:l,priced_cost_krw:c,fuel_price_krw_l:l?c/l:null};};
    const odo=s.records.filter(r=>r.odometer_km!=null).sort((a,b)=>a.accounting_date.localeCompare(b.accounting_date)),before=odo.filter(r=>r.accounting_date<m.from).pop(),ins=odo.filter(r=>r.accounting_date>=m.from&&r.accounting_date<=m.to);
    const fullAll=s.records.filter(r=>r.category==='refueling'&&r.input.full_tank),ivs=[];for(let i=1;i<fullAll.length;i++){const a=fullAll[i-1],b=fullAll[i];if(b.accounting_date>=m.from&&b.accounting_date<=m.to)ivs.push({from:a.accounting_date,to:b.accounting_date,distance_km:b.odometer_km-a.odometer_km,fuel_liters:b.input.fuel_liters*((b.odometer_km-a.odometer_km)/(b.input.fuel_liters*15.6)>1.3?1.6:1)});}
    const w=x=>{const d=x.reduce((n,i)=>n+i.distance_km,0),l=x.reduce((n,i)=>n+i.fuel_liters,0);return {efficiency_km_l:l?d/l:null,interval_count:x.length,distance_km:d,fuel_liters:l};};
    const pl={};for(const r of act)if(r.location?.station_id&&['charging','refueling'].includes(r.category)){const k='kakao:'+r.location.station_id,p=pl[k]??={id:k,kind:r.category,location:r.location,effective_krw:0,visits:0};p.effective_krw+=amt(r);p.visits++;}
    const ice=v!=='ev',dist=ins.length&&before?ins.at(-1).odometer_km-before.odometer_km:null;
    return {parts:parts.view(v),daily,totals,records:list.slice(off,off+100).map(r=>structuredClone(r)),has_more:list.length>off+100,recent_records:act.filter(r=>r.kind==='expense').sort((a,b)=>b.accounting_date.localeCompare(a.accounting_date)),record_count:s.records.length,timezone:'Asia/Seoul',status:{phase:'complete'},
      manual_trip_records_supported:true,expense_category_groups_supported:true,record_filters_supported:true,yearly_categories:v==='ev'?{2025:{insurance:845000,tax:130000},2026:{insurance:812000,tax:65000}}:{},
      fuel_facts:ice?{totals:fq(fuel),daily:fuel.map(r=>({day:r.accounting_date,...fq([r])}))}:{},odometer_facts:ice?{distance_km:dist,from:before?.accounting_date,to:ins.at(-1)?.accounting_date,daily:ins.slice(1).map((r,i)=>({day:r.accounting_date,distance_km:r.odometer_km-ins[i].odometer_km})),warning:dist==null?'이전 기간 기준 누적거리 또는 선택 기간 누적거리 기록이 없어요.':null}:{},
      efficiency_facts:ice?{selected:w(ivs),overall:{efficiency_km_l:15.2},intervals:ivs,warnings:ivs.length?[]:[{reason:'가득 주유 시점의 누적거리가 없어 제외했어요.'}]}:{},station_stats:{places:Object.values(pl)},comparison:comparisons[v]||{fuel:'gasoline',economy_km_l:13},fuel_sensors:{gasoline:'sensor.average_gasoline',premium:'sensor.average_premium_gasoline',diesel:'sensor.average_diesel'},latest:{soc_percent:70,range_km:320}};
  };
  const settings={map_key:'',opinet_key:'synthetic-key',opinet_configured:true,kakao_rest_key:'',kakao_rest_configured:false,automatic_locations:true,backup_config:{enabled:true,path:'/share/CarrotJournalBackup/vehicle-journal'},backup_state:{phase:'complete',last_success:todayIso+'T03:00:12+09:00',vehicles:2},
    backup_entities:[{entity_id:'sensor.backup_backup_manager_state',name:'Backup 백업 관리자 상태',state:'idle'},{entity_id:'sensor.backup_next_scheduled_automatic_backup',name:'Backup 다음 예약된 자동 백업',state:new Date(today.getTime()+9e7).toISOString()},{entity_id:'sensor.backup_last_successful_automatic_backup',name:'Backup 마지막으로 성공한 자동 백업',state:new Date(today.getTime()-3e7).toISOString()},{entity_id:'sensor.backup_last_attempted_automatic_backup',name:'Backup 마지막으로 시도한 자동 백업',state:new Date(today.getTime()-3e7).toISOString()}]};
  let favorites=[{id:'f1',location:loc('charging',0),unit_price_krw:292},{id:'f2',location:loc('charging',2),unit_price_krw:null}],rates={fast:347,slow:292};
  const calls=[],comparisons={},uploads=new Map();
  const callWS=async m=>{const t=m.type.replace('carrot_ha/journal/','');calls.push(m);await new Promise(r=>setTimeout(r,40));
    if(t==='entries')return vehicles.filter(v=>m.include_deleted||!v.deleted).map(v=>({...v}));
    if(t==='query')return query(m.entry_id,m);
    if(t==='parts/save'){await new Promise(r=>setTimeout(r,350));return structuredClone(parts.save(m.entry_id,m.parts,m.remove));}
    if(t==='parts/delete')return structuredClone(parts.remove(m.entry_id,m.part_id));
    if(t==='settings'){for(const k of ['map_key','opinet_key','kakao_rest_key'])if(k in m)settings[k]=m[k];settings.opinet_configured=!!settings.opinet_key;settings.kakao_rest_configured=!!settings.kakao_rest_key;return structuredClone(settings);}
    if(t==='map/config')return {key:'',rest_configured:false};
    if(t==='comparison/save'){comparisons[m.entry_id]={fuel:m.fuel,economy_km_l:m.economy_km_l};return {};}
    if(t==='location/search'){const q=m.query.replace(/\s/g,''),all=new Map(Object.values(db).flatMap(s=>s.records).filter(r=>r.location?.latitude).map(r=>[r.location.name,r.location]));
      return [...all.values()].filter(l=>{const n=l.name.replace(/\s/g,'');return (n+l.address.replace(/\s/g,'')).includes(q)||q.includes(n);}).map(l=>({id:l.station_id,place_name:l.name,road_address_name:l.address,address_name:l.address,category_name:'',x:String(l.longitude),y:String(l.latitude)}));}
    if(t==='location/edit_hint'){const r=db[m.entry_id]?.records.find(x=>x.id===m.record_id);if(r?.category!=='charging'||r.location)return null;const l=loc('charging',0);return {latitude:l.latitude,longitude:l.longitude,address:l.address,measured_at:r.occurred_at};}
    if(t==='favorite/list')return m.entry_id==='ev'?structuredClone(favorites):[];
    if(t==='favorite/rate'){favorites.find(f=>f.id===m.favorite_id).unit_price_krw=m.unit_price_krw;return {};}
    if(t==='favorite/delete'){favorites=favorites.filter(f=>f.id!==m.favorite_id);return {};}
    if(t==='favorite/save'){favorites.push({id:'f'+Date.now(),location:m.location,unit_price_krw:null});return {};}
    if(t==='charge/rates'){if(m.entry_id!=='ev')return null;if(m.rates)rates=m.rates;return {...rates};}
    if(t==='nas/config'){settings.backup_config={enabled:m.enabled,path:m.path};settings.automatic_locations=m.automatic_locations;return {};}
    if(t==='nas/action')return m.action==='run'?settings.backup_state:{status:settings.backup_state,objects:['ID.4 PRO','디젤 차'].flatMap((title,i)=>[0,1,2].map(n=>({name:`b${i}${n}.zip`,title,created_at:iso(new Date(today.getTime()-n*864e5))+'T03:00:12+09:00'})))};
    if(t==='refuel/compare'){const prev=db[m.entry_id].records.filter(r=>r.category==='refueling').pop(),p=m.payload;return {previous:{date:prev.accounting_date,unit_price_krw:prev.input.unit_price_krw,odometer_km:prev.odometer_km},current:{date:p.date,unit_price_krw:p.unit_price_krw??null,odometer_km:p.odometer_km??null,full_tank:p.full_tank},distance_km:p.odometer_km>prev.odometer_km?p.odometer_km-prev.odometer_km:null,days:14,current_interval:{efficiency_km_l:16.1},previous_interval:{efficiency_km_l:15.2}};}
    if(t==='charge/compare'){const all=db[m.entry_id],p=m.payload,draft=p.date&&{id:m.record_id,category:'charging',accounting_date:p.date,charge_mode:p.charge_mode||'unknown',odometer_km:p.odometer_km},list=[...all.records.filter(r=>r.id!==m.record_id||!draft),...(draft?[draft]:[])].filter(r=>r.category==='charging'&&r.status!=='deleted').sort((a,b)=>a.accounting_date<b.accounting_date?-1:1),i=list.findIndex(r=>r.id===m.record_id),c=list[i],last=list[i-1],older=list[i-2],same=list.slice(0,i).filter(r=>c.charge_mode!=='unknown'&&r.charge_mode===c.charge_mode).pop(),billed=p.billed_charge_kwh??c.billed_charge_kwh;
      const rate=(a,b)=>{let km=0,kwh=0;if(a&&b)for(const e of Object.values(all.daily))if(e.day>a.accounting_date&&e.day<=b.accounting_date){km+=e.distance_km||0;kwh+=e.drive_energy_kwh||0;}return kwh?km/kwh:null;};
      return {current:{date:c.accounting_date,mode:c.charge_mode,cost_krw:p.actual_krw,estimated_krw:c.estimated_krw,unit_price_krw:p.unit_price_krw??(billed?p.actual_krw/billed:null),billed_kwh:billed,battery_kwh:c.battery_charge_kwh,odometer_km:c.odometer_km},previous:same?.unit_price?{date:same.accounting_date,unit_price_krw:same.unit_price.krw}:null,since:last?{date:last.accounting_date,days:Math.round((Date.parse(c.accounting_date)-Date.parse(last.accounting_date))/864e5),distance_km:c.odometer_km>last.odometer_km?c.odometer_km-last.odometer_km:null,odometer_km:last.odometer_km,km_per_kwh:rate(last,c)}:null,before:{km_per_kwh:rate(older,last)}};}
    if(t==='record/save'){await new Promise(r=>setTimeout(r,900));const s=db[m.entry_id];let r=s.records.find(x=>x.id===m.record_id);if(!r){r={id:m.record_id,version:0,origin:'manual',status:'active',attachments:[],quality:{}};s.records.push(r);}const p=m.payload;Object.assign(r,{version:r.version+1,kind:p.kind,accounting_date:p.date,category:p.category,subcategory:p.subcategory,memo:p.memo||'',attachments:r.attachments.filter(a=>!p.remove_attachment_ids?.includes(a.id)),odometer_km:p.odometer_km??r.odometer_km,actual_krw:p.actual_krw??r.actual_krw??null,location:p.location,input:p});return {id:r.id,version:r.version};}
    if(t==='record/status'){const r=db[m.entry_id].records.find(x=>x.id===m.record_id);r.status=m.status;r.version++;return {};}
    if(t==='record/purge'){db[m.entry_id].records=db[m.entry_id].records.filter(x=>x.id!==m.record_id);return {};}
    if(t==='vehicle/create'){const e={entry_id:'n'+Date.now(),title:m.title,fuel:m.fuel,linked:false};vehicles.push(e);db[e.entry_id]={records:[],daily:{}};return e;}
    if(t==='vehicle/update'){Object.assign(vehicles.find(v=>v.entry_id===m.entry_id),{title:m.title,fuel:m.fuel,deleted:m.deleted});return {};}
    if(t==='vehicle/delete'){vehicles.splice(vehicles.findIndex(v=>v.entry_id===m.entry_id),1);return {};}
    if(t==='user_default/set'){for(const v of vehicles)v.is_default=v.entry_id===m.entry_id;return {};}
    if(t==='stations/lookup')return {selected:null,message:'150m 이내 충전소 후보가 없어 자동 지정하지 않았어요. 실제 충전소를 검색해 선택해 주세요.'};
    return null;};
  const photo=async()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d');x.fillStyle='#d9d4c8';x.fillRect(0,0,900,1200);x.fillStyle='#555';x.font='48px sans-serif';x.fillText('합성 사진',330,600);return new Promise(r=>c.toBlob(b=>r(new Response(b,{status:200})),'image/jpeg'));};
  const hass={callWS,fetchWithAuth:async(u,init={})=>{const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}}),[,v,key]=/journal\/([^/]+)\/attachments\/?([^/]*)$/.exec(u)||[];
    if(v&&init.method==='POST'){const r=db[v]?.records.find(x=>x.id===init.body.get('record_id')),file=init.body.get('file'),id='up'+Date.now()+uploads.size;if(!r)return json({},404);uploads.set(id,file);r.attachments.push({id,name:file.name});return json({id});}
    if(uploads.has(key))return new Response(uploads.get(key));if(/^ph/.test(key||''))return photo();
    // The reader of these files is part of the integration, so there is nothing here to read them with.
    if(u.includes('/import-preview'))return json({error:'데모에서는 파일을 읽지 않아요.'},400);if(u.includes('/journal/nas/'))return json({},404);
    return json({});},config:{time_zone:'Asia/Seoul'},themes:{darkMode:P.get('theme')!=='light'},states:{'sensor.average_gasoline':{state:'1642',attributes:{unit_of_measurement:'원/L'}},'sensor.average_premium_gasoline':{state:'1885',attributes:{unit_of_measurement:'원/L'}},'sensor.average_diesel':{state:'1527',attributes:{unit_of_measurement:'원/L'}}}};
  return {hass,calls,db,vehicles};
}
