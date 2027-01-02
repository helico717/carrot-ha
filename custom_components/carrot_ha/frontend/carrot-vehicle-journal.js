const CONSUMABLE_TAG_CSS=`
#consumableTagsField{grid-column:1 / -1 !important;width:100% !important;display:grid;gap:6px;margin-top:2px}#consumableTagsField[hidden]{display:none !important}
#consumableTagsField .field-label{font-size:12px;font-weight:700;color:var(--muted,var(--j-sub))}
.con-tag-grid{display:flex;flex-wrap:wrap;gap:6px}
.con-tag-chip{display:inline-flex !important;flex-direction:row !important;align-items:center !important;gap:4px !important;width:auto !important;min-width:0 !important;min-height:0 !important;padding:4px 8px !important;border-radius:999px !important;border:1px solid color-mix(in srgb,var(--j-sub) 35%,transparent) !important;background:color-mix(in srgb,var(--j-sub) 8%,transparent) !important;font-size:11px !important;font-weight:600 !important;line-height:1.2 !important;white-space:nowrap !important;cursor:pointer;user-select:none;transition:.14s}
.con-tag-chip input{margin:0 !important;padding:0 !important;accent-color:var(--j-accent);width:14px !important;height:14px !important;flex:0 0 auto}
.con-tag-chip:has(input:checked){background:color-mix(in srgb,var(--j-accent) 16%,transparent);border-color:var(--j-accent);color:var(--j-accent)}
.con-ledger-tags{display:inline-flex;flex-wrap:wrap;gap:4px;margin-left:6px;vertical-align:middle}
.con-ledger-tag{font-size:10.5px;font-weight:600;padding:1px 7px;border-radius:999px;background:color-mix(in srgb,var(--j-accent) 12%,transparent);color:var(--j-accent);border:1px solid color-mix(in srgb,var(--j-accent) 22%,transparent)}
`;
const journalVersion=new URL(import.meta.url).searchParams.get('v')||'journal-20261026-unit-price-1';
const journalModuleURL=name=>{const url=new URL(name,import.meta.url);url.searchParams.set('v',journalVersion);return url.href;};
const {partsCss,partsCard,partsDialog,installParts}=await import(journalModuleURL('./carrot-journal-parts.js'));
const {journalDesign}=await import(journalModuleURL('./carrot-journal-design.js'));
const {comparePages,openChargeCompare,flowCss}=await import(journalModuleURL('./carrot-charge-compare.js'));
const {installChargeTariffs}=await import(journalModuleURL('./carrot-charge-tariffs.js'));
// Time of day a record happened, or '' when unknown. Never invents 00:00 for date-only records.
const recordClock=(r,tz)=>{
  const fmt=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleTimeString('ko-KR',{timeZone:tz||'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false});};
  if(r?.occurred_at)return fmt(r.occurred_at);
  if(/^\d{2}:\d{2}$/.test(r?.input?.time||''))return r.input.time;
  if(r?.input?.started_at)return fmt(r.input.started_at);
  if(r?.origin==='automatic'&&r?.started_at)return fmt(r.started_at);
  return '';
};
// Local accounting day; started_at is UTC, so slicing it shows the previous day for early-morning KST.
const recordDay=(r,tz)=>r?.accounting_date||(r?.started_at?new Date(r.started_at).toLocaleDateString('sv-SE',{timeZone:tz||'Asia/Seoul'}):'');
// Display: "11월 10일" and "오후 7:05" (on the hour: "오후 7:00").
const dayLabel=v=>{const m=/^\d{4}-(\d{2})-(\d{2})/.exec(v||'');return m?`${Number(m[1])}월 ${Number(m[2])}일`:(v||'');};
const clockLabel=v=>{const m=/^(\d{2}):(\d{2})$/.exec(v||'');if(!m)return '';const h=Number(m[1]),min=Number(m[2]);return `${h<12?'오전':'오후'} ${h%12||12}:${m[2]}`;};
const {installJournalSkin,journalSkin}=await import(journalModuleURL('./carrot-journal-skin.js'));
const {preserveView}=await import(journalModuleURL('./carrot-view-state.js'));
const {enablePull}=await import(journalModuleURL('./carrot-pull-refresh.js'));
const {watchLayers}=await import(journalModuleURL('./carrot-back-close.js'));
const {parseFuelReceipt,runReceiptOcr,preloadReceiptOcr,onReceiptOcrLoad,matchStationFromReceipt,useReceiptOcrWorker}=await import(journalModuleURL('./carrot-receipt-ocr.js'));
useReceiptOcrWorker?.(journalModuleURL('./carrot-receipt-ocr-worker.js'));
const assetBase=new URL('./carrot-assets/',import.meta.url).href;
const JOURNAL_ICONS={
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  car:'<path d="M3 17v-4l2-6h14l2 6v4z"/><path d="M3 13h18"/><circle cx="7.5" cy="17" r="1.6"/><circle cx="16.5" cy="17" r="1.6"/>',
  plug:'<path d="M9 2v5M15 2v5"/><path d="M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
  card:'<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  battery:'<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3M6 10.5v3M10 10.5v3"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5v11"/><path d="M15 9.5c-.5-.9-1.5-1.3-3-1.3-1.7 0-2.8.8-2.8 2s1 1.7 2.8 2 2.8.8 2.8 2-1.1 2-2.8 2c-1.5 0-2.5-.4-3-1.3"/>',
  wallet:'<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H19v14H5.5A2.5 2.5 0 0 1 3 16.5z"/><path d="M19 10h-4a2 2 0 0 0 0 4h4"/>',
  road:'<path d="M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>',
  fuel:'<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12M6 8h6"/><path d="M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  pin:'<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  pointer:'<path d="M5 3l14 7-6 2-2 6z"/>',
  folder:'<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',nas:'<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M9.500 7v8M14.500 7v8M8 18h.01"/>',
  receipt:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  warn:'<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  star:'<path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8L6.6 20l1-6-4.4-4.4 6.1-.9z"/>',left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',plus:'<path d="M12 5v14M5 12h14"/>',up:'<path d="M12 19V5M6 11l6-6 6 6"/>',down:'<path d="M12 5v14M6 13l6 6 6-6"/>',
  pencil:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'
};
const TAB_ICONS=['M13,3V9H21V3M13,21H21V11H13M3,21H11V15H3M3,13H11V3H3V13Z','M16,11.78L20.24,4.45L21.97,5.45L16.74,14.5L10.23,10.75L5.46,19H22V21H2V3H4V17.54L9.5,8L16,11.78Z','M12,3C10.73,3 9.6,3.8 9.18,5H3V7H4.95L2,14C1.53,16 3,17 5.5,17C8,17 9.56,16 9,14L6.05,7H9.17C9.5,7.85 10.15,8.5 11,8.83V20H2V22H22V20H13V8.82C13.85,8.5 14.5,7.85 14.82,7H17.95L15,14C14.53,16 16,17 18.5,17C21,17 22.56,16 22,14L19.05,7H21V5H14.83C14.4,3.8 13.27,3 12,3M12,5A1,1 0 0,1 13,6A1,1 0 0,1 12,7A1,1 0 0,1 11,6A1,1 0 0,1 12,5M5.5,10.25L7,14H4L5.5,10.25M18.5,10.25L20,14H17L18.5,10.25Z','M7,5H21V7H7V5M7,13V11H21V13H7M4,4.5A1.5,1.5 0 0,1 5.5,6A1.5,1.5 0 0,1 4,7.5A1.5,1.5 0 0,1 2.5,6A1.5,1.5 0 0,1 4,4.5M4,10.5A1.5,1.5 0 0,1 5.5,12A1.5,1.5 0 0,1 4,13.5A1.5,1.5 0 0,1 2.5,12A1.5,1.5 0 0,1 4,10.5M7,19V17H21V19H7M4,16.5A1.5,1.5 0 0,1 5.5,18A1.5,1.5 0 0,1 4,19.5A1.5,1.5 0 0,1 2.5,18A1.5,1.5 0 0,1 4,16.5Z','M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z'].map(d=>`<svg class="tab-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`);
const haloText=text=>text.replace('class="','aria-hidden="true" class="trend-halo ')+text;
const jIcon=name=>`<svg class="j-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${JOURNAL_ICONS[name]}</svg>`;

// 주유 저장 후 비교 화면: 인라인 SVG 아이콘과 표시 도우미.
const FLOW_SVG=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const FLOW_ICONS={
  close:FLOW_SVG('<path d="M6 6l12 12M18 6 6 18"/>'),
  check:FLOW_SVG(JOURNAL_ICONS.check),warn:FLOW_SVG(JOURNAL_ICONS.warn),info:FLOW_SVG(JOURNAL_ICONS.info),
  fuel:FLOW_SVG(JOURNAL_ICONS.fuel),road:FLOW_SVG(JOURNAL_ICONS.road),
  gauge:FLOW_SVG('<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="m12 13 4-4"/><circle cx="12" cy="13" r="1.3"/>'),
  car:FLOW_SVG('<path d="M5 16h14v-4l-2-5H7l-2 5z"/><circle cx="8" cy="16.5" r="1.6"/><circle cx="16" cy="16.5" r="1.6"/><path d="M5 12h14"/>')
};
const flowNumber=(v,d=0)=>Number(v).toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
const flowDay=s=>{const [y,m,d]=String(s||'').split('-').map(Number);const dt=new Date(y,(m||1)-1,d||1);return y&&m&&d&&!Number.isNaN(dt.getTime())?`${m}월 ${d}일 (${'일월화수목금토'[dt.getDay()]})`:esc(s);};
// 두 값 막대 그래프. 작은 차이도 보이도록 축을 0이 아닌 값에서 시작하고, 막대 꼭대기를 직선으로 잇는다.
function refuelFlowBars({prevLabel,curLabel,prevVal,curVal,unit,digits,better}){
  const lo=Math.min(prevVal,curVal),hi=Math.max(prevVal,curVal),diff=hi-lo;
  const base=Math.max(0,lo-Math.max(diff*3,lo*0.08));
  const W=300,H=180,floor=H,top=50,bw=34,xs=[90,210];
  const y=v=>floor-Math.max(10,((v-base)/(hi-base||1))*(floor-top));
  const d=curVal-prevVal,dir=Math.abs(d)<(digits?0.05:0.5)?'same':((better==='lower')===(d<0)?'down':'up');
  const color=dir==='up'?'var(--j-red)':'var(--j-accent)';
  const y1=y(prevVal),y2=y(curVal),len=Math.hypot(xs[1]-xs[0],y2-y1).toFixed(1);
  const sign=d>0?'+':d<0?'−':'±',mx=(xs[0]+xs[1])/2/W*100,my=(y1+y2)/2/H*100;
  const lab=(l,v)=>`<div><strong>${flowNumber(v,digits)}<small>${unit}</small></strong><b>${l[0]}</b>${l[1]||''}</div>`;
  return {dir,html:`<div class="sf-chart"><div class="sf-plot"><span class="sf-delta ${dir}" style="left:${mx}%;top:${my}%">${sign}${flowNumber(Math.abs(d),digits)}${unit}</span><svg class="plot" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="rect" x="${xs[0]-bw/2}" y="${y1}" width="${bw}" height="${floor-y1}" rx="8" fill="color-mix(in srgb,var(--j-ink) 20%,transparent)"/><rect class="rect" x="${xs[1]-bw/2}" y="${y2}" width="${bw}" height="${floor-y2}" rx="8" fill="${color}"/><line class="link" x1="${xs[0]}" y1="${y1}" x2="${xs[1]}" y2="${y2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round" style="--len:${len}"/><circle class="knot" cx="${xs[0]}" cy="${y1}" r="5" fill="var(--j-surface)" stroke="var(--j-sub)" stroke-width="2.5"/><circle class="knot" cx="${xs[1]}" cy="${y2}" r="5" fill="var(--j-surface)" stroke="${color}" stroke-width="2.5"/></svg></div><div class="sf-labels">${lab(prevLabel,prevVal)}${lab(curLabel,curVal)}</div></div>`};
}
// 서버 비교 결과로 보여 줄 페이지를 고른다: 단가 → 주행거리 → 실연비(가득→가득 구간이 둘 다 있을 때).
export function refuelFlowPages(result){
  if(!result)return [];
  const prev=result.previous,cur=result.current||{},pages=[];
  if(prev?.unit_price_krw>0&&cur.unit_price_krw>0)pages.push('price');
  if(result.distance_km!=null&&prev?.odometer_km!=null&&cur.odometer_km!=null)pages.push('distance');
  if(result.current_interval?.efficiency_km_l>0&&result.previous_interval?.efficiency_km_l>0)pages.push('efficiency');
  return pages;
}
export function refuelFlowPageHtml(kind,result){
  const prev=result.previous,cur=result.current;
  if(kind==='price'){
    const d=cur.unit_price_krw-prev.unit_price_krw,b=refuelFlowBars({prevLabel:['이전 주유',flowDay(prev.date)],curLabel:['이번 주유',flowDay(cur.date)],prevVal:prev.unit_price_krw,curVal:cur.unit_price_krw,unit:'원/L',digits:0,better:'lower'});
    const title=b.dir==='same'?'이전 주유와<br><em class="same">같은 단가</em>로 주유했어요':`이전 주유보다 리터당<br><em class="${b.dir}">${flowNumber(Math.abs(d))}원 ${d<0?'낮게':'높게'}</em> 주유했어요`;
    return `<p class="sf-kicker">${FLOW_ICONS.fuel}주유 단가</p><h3 class="sf-title">${title}</h3>${b.html}`;
  }
  if(kind==='distance'){
    const km=result.distance_km,n=Math.max(result.days||0,1),eff=result.current_interval?.efficiency_km_l;
    const cost=eff>0&&cur.unit_price_krw>0?`${flowNumber(cur.unit_price_krw/eff)}원`:'—';
    return `<p class="sf-kicker">${FLOW_ICONS.road}주행거리</p><h3 class="sf-title">이전 주유 이후<br><em class="down">${flowNumber(km)}km</em>를 달렸어요</h3><div class="sf-track"><div class="sf-road"><span class="fill"></span><span class="start"></span><span class="car">${FLOW_ICONS.car}</span></div><div class="sf-ends"><div><b>${flowNumber(prev.odometer_km)}km</b>${flowDay(prev.date)}</div><div><b>${flowNumber(cur.odometer_km)}km</b>${flowDay(cur.date)}</div></div></div><div class="sf-stats"><div>기간<b>${flowNumber(n)}일</b></div><div>하루 평균<b>${flowNumber(km/n)}km</b></div><div>km당 비용<b>${cost}</b></div></div>`;
  }
  if(kind==='efficiency'){
    const a=result.previous_interval.efficiency_km_l,c=result.current_interval.efficiency_km_l,d=c-a,b=refuelFlowBars({prevLabel:['지난 주유'],curLabel:['이번 주유'],prevVal:a,curVal:c,unit:'km/L',digits:1,better:'higher'});
    const title=b.dir==='same'?'지난 주유와<br><em class="same">비슷한 연비</em>로 달렸어요':`지난 주유보다 연비가<br><em class="${b.dir}">${flowNumber(Math.abs(d),1)}km/L ${d>0?'좋아졌어요':'낮아졌어요'}</em>`;
    return `<p class="sf-kicker">${FLOW_ICONS.gauge}실연비 · 가득 주유 기준</p><h3 class="sf-title">${title}</h3>${b.html}`;
  }
  return '';
}
export function refuelFlowHint(result){
  if(!result?.previous)return '';
  if(result.current?.odometer_km==null)return '누적거리를 입력하면 주행거리와 연비도 비교해 드려요.';
  if(result.current?.full_tank===false)return '가득 주유로 기록하면 연비도 비교해 드려요.';
  return '';
}

function leaflet(){
  if(!window.__carrotLeaflet)window.__carrotLeaflet=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=assetBase+'leaflet.js';
    script.onload=()=>resolve(window.L.noConflict());script.onerror=()=>{window.__carrotLeaflet=null;reject(Error('지도 라이브러리를 읽을 수 없습니다. carrot-assets 폴더를 확인하세요.'));};document.head.append(script);
  });
  return window.__carrotLeaflet;
}
// HA-local EV journal. No remote polling, browser token or localStorage records.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const numeric=(value,digits=1)=>Number.isFinite(value)?value.toLocaleString('ko-KR',{maximumFractionDigits:digits}):'—';
const money=value=>Number.isFinite(value)?numeric(value,0)+'원':'미확인';
// Search results carry extra fields (phone, category_name) the record API rejects; send only stored location keys.
// Phone-width record dialogs pick places in a full-screen map sheet; wider ones keep the map beside the form.
const compactRecord=()=>matchMedia('(max-width:760px)').matches;
const emptyLocation=()=>({name:'',address:'',latitude:null,longitude:null});
const hasPlace=place=>!!(place&&(place.name||place.address||place.latitude!=null));
const recordLocation=place=>{const result={};for(const key of ['name','address','latitude','longitude','provider','station_id','station_type','selection_source'])if(place[key]!=null&&place[key]!=='')result[key]=place[key];if(result.selection_source&&!['automatic','automatic_address','manual','favorite'].includes(result.selection_source))result.selection_source='manual';return result;};

const isWonUnit=unit=>unit==='원'||unit==='원/km'||unit==='원/kWh'||unit==='원/L';
const trendValue=(value,unit)=>isWonUnit(unit)?numeric(value,0):String(value);
const categories={refueling:'주유비',charging:'충전비',maintenance:'정비 / 소모품',washing:'세차비',tuning:'튜닝',insurance:'보험',tax:'세금',parking:'주차비',toll:'통행료',accident:'사고',other:'기타'};
// 자동 기록 메모에 섞인 프로그램 내부 코드(notification_hook 등)는 화면에 보이지 않게 한다. 저장값은 그대로다.
const memoText=r=>{const memo=String(r?.memo||'');if(r?.origin!=='automatic')return memo;return memo.replace(/\(([^)]*)\)/g,(all,body)=>{const keep=body.split(' · ').filter(part=>!/^[a-z]+(?:_[a-z]+)+$/.test(part.trim()));return keep.length?keep.join(' · '):'';}).replace(/^자동 (?:세차|주유|충전) 기록\s*(?:·\s*)?/,'').trim();};
const recordTypeIcons={
  charging:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
  refueling:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="15" y2="22"/><line x1="4" y1="9" x2="14" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>',
  maintenance:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  washing:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
  trip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  accident:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  receipt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/></svg>'
};
const recordTypeDescs={
  charging:'충전 금액 · 충전량(kWh) · 단가 · 충전소 위치',
  refueling:'주유 금액 · 주유량(L) · 단가 · 주유소 위치',
  maintenance:'소모품 교체 · 튜닝 · 보험 · 세금 · 통행료 등',
  washing:'세차비 · 계기판 누적거리 · 세차장 위치',
  trip:'날짜 · 계기판 누적거리 · 사진 1장',
  accident:'사고 수리비 · 현장 및 수리 사진 최대 10장',
  receipt:'카메라로 영수증 촬영 및 자동 입력'
};
const uuid=()=>{if(crypto.randomUUID)return crypto.randomUUID();const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;};
// Normalize locally before upload; camera originals never leave this browser.
async function prepareJournalPhoto(file){
  const maxInput=20*1024*1024,maxStored=2*1024*1024;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>maxInput)
    throw new Error('사진당 20MiB 이하 JPG·PNG·WEBP 사진을 골라 주세요.');
  const url=URL.createObjectURL(file),image=new Image();
  try{
    image.src=url;await image.decode();
    if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>80000000)
      throw new Error('사진 해상도가 너무 커요. 8000만 픽셀 이하 사진을 골라 주세요.');
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    if(!context)throw new Error('이 브라우저에서 사진을 압축하지 못했어요.');
    let edge=2560;
    while(edge>=1024){
      const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.92,.85,.78,.70]){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
        if(blob&&blob.size<=maxStored){
          return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
        }
      }
      edge=Math.floor(edge*.8);
    }
    throw new Error('사진을 저장 크기로 압축하지 못했어요. 다른 사진을 골라 주세요.');
  }catch(error){
    if(error.name==='EncodingError')throw new Error('사진을 읽지 못했어요. JPG·PNG·WEBP 사진을 골라 주세요.');
    throw error;
  }finally{URL.revokeObjectURL(url);}
}
const kindNames={trip:'주행',charge:'충전',expense:'지출'};
const styles=`
:host{display:block;color:var(--j-ink);font:15px/1.65 system-ui,-apple-system,sans-serif}
*{box-sizing:border-box}button,input,select,textarea{font:inherit;color:inherit}button{background:var(--j-raised);border:1px solid var(--j-border);border-radius:12px;padding:10px 15px;min-height:44px;cursor:pointer}button:disabled{opacity:.5;cursor:wait}input,select,textarea{background:var(--j-bg);border:1px solid var(--j-border);border-radius:10px;padding:10px;width:100%;min-width:0}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--j-blue);outline-offset:3px}h1,h2,h3,p{margin:0}h1{font-size:clamp(28px,4vw,44px);line-height:1.25;letter-spacing:-1px}h2{font-size:20px}small,.muted{color:var(--j-sub)}.shell{isolation:isolate;background:var(--j-bg);border-radius:24px;max-width:none;width:100%;margin:0;padding:24px 16px;min-width:0;box-sizing:border-box}.mast,.row{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.mast{justify-content:space-between;margin-bottom:24px}.brand{color:var(--j-sub);font-size:12px;letter-spacing:2px}.mast h2{font-size:26px}.controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.controls input,.controls select{width:auto;max-width:100%}.tabs{display:flex;background:var(--j-surface);padding:6px;gap:5px;border-radius:15px;margin:24px 0;width:100%;border:2px solid transparent;position:relative;transition:border-color 0.2s ease,box-shadow 0.2s ease}.tabs>*{position:relative!important;z-index:2!important}.tabs button{flex:1 1 0px;min-width:0;background:transparent;color:var(--j-sub);border:0;white-space:nowrap}.tabs button[aria-selected=true]{background:var(--j-raised);color:var(--j-ink)}.grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:18px}.panel{background:var(--j-surface);border:1px solid var(--j-border);border-radius:23px;padding:25px;min-width:0}.wide{grid-column:span 8}.narrow{grid-column:span 4}.half{grid-column:span 6}.full{grid-column:span 12}.hero{padding:35px;background:linear-gradient(130deg,var(--j-hero),var(--j-surface))}.accent{color:var(--j-accent)}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:25px 0}.stat small:first-child{min-height:28px;display:flex;align-items:flex-end;margin-bottom:4px}.stat strong{display:block;font-size:21px;font-variant-numeric:tabular-nums;white-space:nowrap}.stat-unit{font-size:12.5px;font-weight:normal;margin-left:2px}.stat-empty{color:var(--j-sub);font-size:15px;font-weight:normal}.kicker{font-size:12px;letter-spacing:2px;color:var(--j-sub);margin-bottom:15px}.primary{background:var(--j-accent);color:var(--j-on);border:0}.spaced{justify-content:space-between}.list-row{display:flex;justify-content:space-between;gap:16px;padding:14px 0;border-bottom:1px solid var(--j-border)}.list-row small{display:block}.note{color:var(--j-sub);font-size:13px;margin-top:16px}.status{border:1px solid var(--j-border);border-radius:12px;padding:12px;margin-bottom:18px}.error{color:var(--j-red)}.cost-layout{display:flex;align-items:center;gap:24px;flex-wrap:wrap}.donut{width:150px;height:150px;flex-shrink:0}.cost-list{flex:1;min-width:160px}.chart{width:100%;height:240px;display:block;margin-top:20px}.chart text{fill:var(--j-sub);font-size:12px}.chart-controls{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}.chart-controls select{max-width:210px}.table-wrap{overflow:auto}.table{width:100%;border-collapse:collapse;font-size:13px;margin-top:15px}.table th,.table td{text-align:left;border-bottom:1px solid var(--j-border);padding:12px 6px}.table td:last-child{white-space:nowrap}.table small{display:block}.table button{padding:6px 9px}.fields{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:20px 0}.fields label{font-size:13px}.fields input,.fields select,.fields textarea{margin-top:7px}.fullfield{grid-column:1/-1}.fieldhelp{font-size:12px;color:var(--j-sub)}dialog{color:var(--j-ink);background:var(--j-surface);border:1px solid var(--j-border);border-radius:24px;width:min(620px,calc(100% - 24px));padding:25px;max-height:90dvh;overflow:auto}dialog::backdrop{background:var(--j-veil)}.badge{display:inline-block;background:var(--j-raised);border-radius:30px;padding:4px 10px;font-size:12px}.footer{font-size:12px;color:var(--j-sub);margin-top:24px}.preview img{max-width:110px;max-height:90px;border-radius:10px}.compare-value{font-size:34px;color:var(--j-accent);margin:20px 0}[hidden]{display:none!important}
@media(max-width:850px){.wide,.narrow,.half{grid-column:span 12}.shell{padding:24px 20px}}@media(max-width:600px){.shell{padding:10px 8px 32px}.panel,.hero{padding:16px 12px}.stats{grid-template-columns:1fr 1fr}.fields{grid-template-columns:1fr}.controls{width:100%}.controls label{flex:1}.controls input{width:100%}.mast h2{font-size:23px}.table th,.table td{padding:10px 4px}.cost-layout{justify-content:center}.stat strong{font-size:18px}.stat-unit{font-size:11.5px}.stat-empty{font-size:13.5px}.stat small:first-child{min-height:26px}}
`;

export class VehicleJournal extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.tab=0;this.offset=0;this.metric='distance_km';this.period='day';this.scope='month';this.trendChartMode=this.getTrendChartMode();this.comparisonCategory=null;this.recordCategories=new Set();this.recordSort='time';this.entries=[];this.request=0;this.thumbnailCache=new Map();this.lightboxRecord=null;this.lightboxIndex=0;}
  setConfig(config){this.config=config||{};if(!this.ready)this.build();if(this.$('cardSettingsTop'))this.$('cardSettingsTop').hidden=!!this.config.panel;if(this.config.entry_id&&this.entry!==this.config.entry_id){this.entry=this.config.entry_id;this.data=null;this.offset=0;}this.load();}
  // 화면 테마는 기기마다 따로 기억한다: HA 테마(기본) · 기기 설정 · 라이트 · 다크.
  applyTheme(){
    let mode='auto';try{mode=localStorage.getItem('carrot-journal-theme')||'auto';}catch{}
    if(!this.themeMedia){this.themeMedia=matchMedia('(prefers-color-scheme: dark)');this.themeMedia.onchange=()=>this.applyTheme();}
    const dark=mode==='device'?this.themeMedia.matches:['light','dark'].includes(mode)?mode==='dark':this._hass?.themes?.darkMode!==false,next=dark?'dark':'light';
    this.themeMode=['device','light','dark'].includes(mode)?mode:'auto';
    for(const button of this.shadowRoot?.querySelectorAll('[data-theme-mode]')||[])button.setAttribute('aria-pressed',String(button.dataset.themeMode===this.themeMode));
    if(this.dataset.theme!==next){this.dataset.theme=next;this.dispatchEvent(new Event('journal-theme'));}
  }
  set hass(hass){this._hass=hass;this.applyTheme();if(!this.ready)this.build();this.load();}
  getCardSize(){return 12;}
  getGridOptions(){return {columns:36,rows:'auto',min_columns:6};}
  static getStubConfig(){return {entry_id:''};}
  connectedCallback(){if(!this.ready)this.build();this.pullLabel='새로고침';this._pullOff?.();this._pullOff=enablePull(this);this._layers?.stop();this._layers=watchLayers(this.shadowRoot,{menus:'.ledger-dropdown[open],.favorite-dropdown[open]',steps:()=>this.backSteps()});this.restoreViewState();this.setupTabsObserver();this.visibility=()=>{if(!document.hidden)this.load(true);};document.addEventListener('visibilitychange',this.visibility);this.timer=setInterval(()=>{if(!document.hidden&&!this.$('recordDialog').open&&!this.$('photoViewerDialog')?.open)this.load(true);},60000);this.load();}
  // 당겨서 새로고침한 뒤에도 보던 차량·기간·탭으로 돌아온다. 한 번만 쓰고 지운다.
  saveViewState(){try{sessionStorage.setItem('carrot-journal-view',JSON.stringify({at:Date.now(),entry:this.entry,scope:this.scope,month:this.$('month')?.value,tab:this.tab}));}catch{}}
  restoreViewState(){
    let view=null;try{view=JSON.parse(sessionStorage.getItem('carrot-journal-view')||'null');sessionStorage.removeItem('carrot-journal-view');}catch{}
    if(!view||this.data||!(Date.now()-view.at<60000))return;
    if(!this.config?.entry_id)this.restoredEntry=view.entry;
    if(view.scope==='year')this.setScope('year');
    if((view.scope==='year'?/^\d{4}$/:/^\d{4}-\d{2}$/).test(view.month||''))this.$('month').value=view.month;
    if([1,2,3].includes(view.tab))this.selectTab(view.tab);
  }
  disconnectedCallback(){this._pullOff?.();this._pullOff=null;this._layers?.stop();this._layers=null;this._tabsObserver?.disconnect();this._tabsObserver=null;if(this._boundScrollSync){window.removeEventListener('scroll',this._boundScrollSync);this._boundScrollSync=null;}if(this._onTrendScroll){window.removeEventListener('scroll',this._onTrendScroll,{capture:true});window.removeEventListener('resize',this._onTrendScroll);}if(this._trendScrollRaf){cancelAnimationFrame(this._trendScrollRaf);this._trendScrollRaf=0;}for(const url of this.photoURLs||[])URL.revokeObjectURL(url);for(const url of this.thumbnailCache.values())URL.revokeObjectURL(url);this.thumbnailCache.clear();this.resize?.disconnect();clearInterval(this.timer);document.removeEventListener('visibilitychange',this.visibility);this.request++;}
  setupTabsObserver(){
    this._tabsObserver?.disconnect();
    this._tabsObserver=null;
    const target=this.shadowRoot?.querySelector('.tabs');
    if(!target)return;
    const check=()=>{
      const rect=target.getBoundingClientRect();
      if(rect.height===0&&rect.width===0)return;
      const outOfView=rect.bottom<=10;
      if(outOfView)this.setAttribute('data-tabs-scrolled-out','true');
      else this.removeAttribute('data-tabs-scrolled-out');
    };
    if(typeof IntersectionObserver!=='undefined'){
      this._tabsObserver=new IntersectionObserver((entries)=>{
        for(const entry of entries)check();
      },{threshold:[0,0.1,0.5,1.0]});
      this._tabsObserver.observe(target);
    }
    if(!this._boundScrollSync){
      this._boundScrollSync=()=>check();
      window.addEventListener('scroll',this._boundScrollSync,{passive:true});
    }
    requestAnimationFrame(check);
  }
  $(id){return this.shadowRoot.getElementById(id);}
  build(){
    this.ready=true;
    this.shadowRoot.innerHTML=`<link rel="stylesheet" href="${assetBase}leaflet.css"><style>${styles}${journalDesign}${flowCss}${CONSUMABLE_TAG_CSS}${journalSkin}${partsCss}</style><div class="shell">
    <div class="jx-load" role="status"><i aria-hidden="true"></i><span>기록을 불러오는 중이에요</span></div>
    <div class="card-settings-top" id="cardSettingsTop"><h2>차계부</h2><button type="button" id="journalSettings" class="compact">설정</button></div><header class="mast"><div class="mast-left"><div class="title-controls-row"><select class="select-pill" id="entry" aria-label="차량"></select><button id="pinDefault" type="button" class="btn-pin-default" title="내 기본 차량으로 지정" aria-label="기본 차량 지정">${jIcon('star')}</button><div class="date-navigation" role="group" aria-label="기록 기간 이동"><button class="date-step" id="periodPrev" type="button" aria-label="이전 달" title="이전 달">${jIcon('left')}</button><input class="date-pill" id="month" type="month" aria-label="기록 기간"><button class="date-step" id="periodNext" type="button" aria-label="다음 달" title="다음 달">${jIcon('right')}</button><button class="date-current" id="periodCurrent" type="button" title="현재 기간으로 돌아가기">이번 달</button></div></div></div><div class="mast-right"><button id="add" class="btn-record-primary">${jIcon('plus')}기록 남기기</button><div class="period-segmented" role="group" aria-label="집계 기간 선택">${[['month','월별'],['year','연도별']].map(([key,label])=>`<button class="period-tab-btn ${key==='month'?'active':''}" data-scope="${key}" aria-pressed="${key==='month'}">${label}</button>`).join('')}</div></div></header>
    <nav class="tabs" role="tablist" aria-label="차계부 메뉴">${['대시보드','추세','절약 비교','상세 기록'].map((n,i)=>`<button type="button" role="tab" id="tab${i}" aria-controls="page${i}" aria-selected="${i===0}">${TAB_ICONS[i]}<span>${n}</span></button>`).join('')}<button type="button" class="tab-add" id="tabAdd" aria-haspopup="dialog" aria-label="기록 남기기">${TAB_ICONS[4]}<span>기록</span></button></nav>
    <section id="page0" role="tabpanel" aria-labelledby="tab0">
          <div class="grid">

            <!-- 1. 영웅 카드 (클린 3단 큼직한 타이포그래피 문장형) -->
            <article class="panel wide hero" id="heroCard">
              <h1 id="headline">기록을 불러오고 있어요.</h1>
              <div class="stats" id="briefStats"></div>
              <div class="hero-btn-wrap">
                <button id="gotoCompare" class="btn-hero-action" type="button">상세 기록 보기${jIcon('right')}</button>
              </div>
            </article>

            ${partsCard}
            <!-- 2. 스택형 전월/전년 대비 지출 비교 카드 -->
            <article class="panel narrow comparison-panel is-more" id="targetCard">
              <div class="card-header-row">
                <div>
                  <h2 id="cardTitle">지난달 지출과 비교</h2>
                </div>
                <span id="trendPill" class="trend-badge">비교 중</span>
              </div>

              <div class="spend-headline">
                <div class="spend-statement" id="spendStatement"></div>
              </div>

              <div class="chart-container" id="chartBox">
                <div class="chart-tooltip" id="chartTooltip" aria-hidden="true">
                  <span class="tooltip-dot" id="tooltipDot"></span>
                  <strong id="tooltipCat">충전비</strong>: <span id="tooltipAmount">0원</span> (<span id="tooltipPct">0%</span>)
                </div>

                <svg class="bar-chart-svg" id="barChartSvg" viewBox="20 8 280 162">
                  <!-- 동적 SVG 바 렌더링 -->
                </svg>

                <div class="legend-row" id="legendRow">
                  <button type="button" class="legend-item" data-cat="charging" aria-pressed="false">
                    <span class="legend-dot" style="background:var(--cat-charging);"></span>충전비
                  </button>
                  <button type="button" class="legend-item" data-cat="maintenance" aria-pressed="false">
                    <span class="legend-dot" style="background:var(--cat-maintenance);"></span>정비/소모품
                  </button>
                  <button type="button" class="legend-item" data-cat="washing" aria-pressed="false">
                    <span class="legend-dot" style="background:var(--cat-washing);"></span>세차
                  </button>
                  <button type="button" class="legend-item" data-cat="tuning" aria-pressed="false">
                    <span class="legend-dot" style="background:var(--cat-tuning);"></span>튜닝
                  </button>
                  <button type="button" class="legend-item" data-cat="other" aria-pressed="false">
                    <span class="legend-dot" style="background:var(--cat-other);"></span>기타
                  </button>
                </div>
              </div>
            </article>

            <!-- 3. [사용자 요청 반영] 어디에 썼을까요? (고정 높이 & 상하 중앙 정렬) -->
            <article class="panel half donut-panel" id="donutPanel">
              <h2 id="donutTitle">어디에 썼을까요?</h2>
              <div class="cost-layout">
                <svg class="donut" id="donut" viewBox="0 0 160 160" role="img" aria-label="차량 지출 분류">
                  <!-- 동적 도넛 SVG 렌더링 -->
                </svg>
                <div class="cost-list" id="costs">
                  <!-- 동적 카테고리 목록 (1개든 3개든 중앙 정렬) -->
                </div>
              </div>
            </article>

            <!-- 4. [사용자 요청 반영] 최근 기록이에요 (지출만 표시 & 카테고리별 색상 하이라이트 & +기록 버튼 스타일 일치) -->
            <article class="panel half recent-panel" id="recentPanel">
              <div class="recent-panel-header">
                <h2 id="recentTitle">최근 기록이에요.</h2>
                <button class="btn-recent-record" id="addRecent">
                  ${jIcon('plus')}기록
                </button>
              </div>
              <div class="recent-list-wrap" id="recent">
                <!-- 동적 최근 지출 내역 렌더링 -->
              </div>
            </article>

          </div>
        </section>
    <section id="page1" role="tabpanel" aria-labelledby="tab1" hidden><div class="trends-container"><div class="trends-header"><h2 class="trends-main-title">추세</h2></div><section class="panel trends-map-panel" id="trendsMapSection"><div class="trends-map-header"><h3 id="trendsMapTitle">방문한 충전소</h3><p id="placeStatisticsBasis" class="note"></p></div><div class="trends-map-wrapper"><div id="trendsMap" class="trends-map-canvas"></div><button type="button" id="trendsMapReset" class="trends-map-reset-btn" title="한반도 전체 지도 보기">전체 보기</button><div id="trendsMapNotice" class="note" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;padding:16px;background:color-mix(in srgb,var(--j-surface) 90%,transparent);border-radius:12px;z-index:5;" hidden></div><div id="trendsPlaceCard" class="trends-place-card" hidden></div></div></section><div class="trends-section" id="changingTrendsSection"><div class="trends-section-head"><h3 class="trends-section-title">변동 있는 추세</h3><div class="period-segmented" role="group" aria-label="차트 표시 방식">${[['line','꺾은선'],['bar','막대']].map(([key,label])=>`<button type="button" class="period-tab-btn ${this.trendChartMode===key?'active':''}" data-trend-chart="${key}" aria-pressed="${this.trendChartMode===key}">${label}</button>`).join('')}</div></div><div class="trends-grid" id="changingTrendsGrid"></div></div><div class="trends-section" id="stableTrendsSection"><h3 class="trends-section-title">변동 없는 추세</h3><div class="trends-grid" id="stableTrendsGrid"></div></div></div></section>
    <section id="page2" role="tabpanel" aria-labelledby="tab2" hidden><p id="compareBasis" class="note"></p><div class="grid savings-layout"><article class="panel wide hero savings-hero"><h2>같은 거리를 다른 차로 달렸다면요.</h2><div class="compare-value" id="saving"></div><div id="compareDetail" class="savings-bars"></div></article><article class="panel narrow savings-controls"><div class="controls-content"><div class="row spaced"><label><strong class="slider-title">주행거리</strong> <b id="distanceValue"></b></label><button id="recordedDistance" class="compact">기록된 거리</button></div><input id="compareDistance" aria-label="주행거리" type="range" min="0" max="5000" step="0.1"><small id="distanceStatus"></small><hr><div class="fuel-topline"><label><strong class="slider-title">비교 유종</strong> · <span id="priceValue"></span></label><div class="fuel-switch">${[['gasoline','휘발유'],['premium','고급유'],['diesel','경유']].map(([key,label])=>`<button class="compact" data-compare-fuel="${key}">${label}</button>`).join('')}</div></div><input id="comparePrice" aria-label="유가" type="range" min="1" max="5000" step="1"><div class="row spaced"><small id="priceStatus"></small><button id="averagePrice" class="compact">전국 평균으로 돌아가기</button></div><hr><label><strong class="slider-title">비교 차량 연비</strong> <b id="economyValue"></b></label><input id="economy" aria-label="비교 차량 연비" type="range" min="1" max="50" step="0.1" value="15"><details class="settings"><summary>유가 연결 기준</summary><input id="fuel" type="hidden" value="gasoline"><div id="fuelConnections"></div><form id="compareForm" hidden><input id="editFuel" type="hidden"><label>HA 유가 센서<input id="fuelEntity" placeholder="sensor.average_gasoline" required></label><div class="row"><button class="compact" type="submit">저장</button><button class="compact" id="cancelFuelEdit" type="button">취소</button></div><p id="compareMessage" class="note" role="status"></p></form></details></div></article></div><p class="note">같은 거리의 충전비·주유비만 비교해요. 정비비 같은 유지비는 빠져 있어요.</p></section>
    <section id="page3" role="tabpanel" aria-labelledby="tab3" hidden><article class="panel"><div class="ledger-panel-header"><h2>차량 지출 내역이에요.</h2></div><div class="ledger-filters" id="ledgerFilters"><details class="ledger-dropdown" id="ledgerDropdown"><summary>분류 선택 <span id="ledgerFilterSummary">전체</span></summary><div class="ledger-category-filters" role="group" aria-label="기록 분류 선택 (복수 선택)"><label class="ledger-filter-option"><input type="checkbox" id="ledgerAll" checked>전체</label>${Object.entries(categories).filter(([key])=>['charging','refueling','maintenance','washing','tuning','other'].includes(key)).map(([key,label])=>`<label class="ledger-filter-option" style="--category-color:${this.categoryColor(key)}"><input type="checkbox" data-ledger-category="${key}">${esc(label)}</label>`).join('')}</div></details></div><div class="table-wrap"><table class="table ledger-table"><colgroup><col class="ledger-date-col"><col class="ledger-memo-col"><col class="ledger-value-col"><col class="ledger-actions-col"></colgroup><thead><tr><th>날짜 / 출처</th><th>기록 / 메모</th><th id="ledgerAmountHeader" aria-sort="none"><button id="ledgerSort" type="button" aria-label="금액 정렬 변경">금액 · 시간순</button></th><th>관리</th></tr></thead><tbody id="records"></tbody></table></div><div class="row" style="margin-top:16px"><button id="previous">이전 기록</button><button id="next">다음 기록</button><span id="pageLabel" class="muted"></span></div></article></section>
    <p class="status" id="message" role="status" aria-live="polite"></p>
    <p class="footer" id="footer"></p>
    ${partsDialog}<dialog id="vehicleDialog" aria-labelledby="vehicleDialogTitle"><form id="vehicleForm"><div class="row spaced"><h2 id="vehicleDialogTitle">새 차량을 추가해요.</h2><button type="button" id="closeVehicle">닫기</button></div><div class="fields"><label>차량 이름<input id="newVehicleTitle" maxlength="80" required placeholder="예시) 아테온"></label><label>차량 유종<select id="newVehicleFuel"><option value="gasoline">휘발유</option><option value="diesel">경유</option><option value="hybrid">하이브리드</option><option value="electric">전기</option></select></label></div><div class="row vehicle-import-actions"><button type="button" id="importSnapshot">이전에 기록되어 있는 스냅샷에서 불러오기</button><button type="button" id="importMichael">마이클 데이터에서 불러오기</button></div><p class="note">마이클 XLS/XLSX는 20MiB, 차량별 스냅샷 ZIP은 128MiB까지 지원해요. 미리보기 확인 후 저장합니다.</p><input type="file" id="vehicleImportFile" hidden><section id="importPreview" hidden></section><p id="vehicleError" class="error" role="alert"></p><button type="submit" id="createVehicle" class="btn-record-primary">지금부터 기록할게요</button></form></dialog><dialog id="nasPicker" aria-labelledby="nasPickerTitle"><div class="nas-pick-head"><button type="button" id="nasPickBack" aria-label="뒤로">${jIcon('left')}</button><h2 id="nasPickerTitle"></h2><button type="button" id="closeNasPicker" aria-label="닫기">닫기</button></div><div id="nasPickBody"></div></dialog><dialog id="vehicleManageDialog" aria-labelledby="vehicleManageTitle"><header class="settings-dialog-header"><div><h2 id="vehicleManageTitle">차계부 설정</h2><p class="note">차량과 기록, 백업, 연결 설정을 관리해요.</p></div><button type="button" id="closeVehicleManage" aria-label="설정 닫기">닫기</button></header><div class="settings-layout"><nav id="settingsNav" class="settings-nav" aria-label="설정 분류"><button type="button" data-settings-nav="vehicles"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg><span>차량 관리</span></button><button type="button" data-settings-nav="backup"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg><span>백업 · 복구</span></button><button type="button" data-settings-nav="api"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg><span>API 연결</span></button><button type="button" data-settings-nav="status"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg><span>백업 상태</span></button><button type="button" data-settings-nav="display"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg><span>화면</span></button></nav><main class="settings-content"><section data-settings-pane="vehicles"><div class="settings-pane-head"><h3>등록 차량 · 휴지통</h3><button type="button" id="settingsAddVehicle" class="btn-mint">${jIcon('plus')}새 차량 추가</button></div><p class="note">차량 이름과 유종을 수정하거나, 기록을 보관한 채 휴지통으로 이동할 수 있어요.</p><div id="vehicleManageList"></div></section><section data-settings-pane="backup" hidden><h3>스냅샷 백업 · 복구</h3><p class="note">차량별 스냅샷에는 기록·사진·위치가 포함돼요. 같은 차량이 있으면 덮어쓰지 않아요.</p><div class="j-card"><div class="j-card-head"><div><h4 class="j-card-title"><span class="j-icon-box"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg></span>차량별 스냅샷</h4><p class="j-card-sub">ZIP 파일로 차량별 전체 기록을 내보내거나 복구할 수 있어요.</p></div><button type="button" id="settingsRestore" class="btn-accent-soft"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>스냅샷에서 차량 복구</button></div><div id="snapshotVehicleList"></div></div><div class="j-card"><div class="j-card-head" style="margin-bottom:10px"><div><h4 class="j-card-title"><span class="j-icon-box"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg></span>NAS 자동 백업</h4><p class="j-card-sub">매일 03:00 (KST) 자동 백업 · 일 7 · 주 4 · 월 12세대 보관</p></div><label class="j-switch" aria-label="NAS 자동 백업"><input id="nasEnabled" type="checkbox"><span class="j-slider"></span></label></div><div class="j-status-banner" id="nasStatusBanner" data-phase="idle"><span id="nasStatus" role="status" style="font-weight:700">아직 NAS 백업을 실행하지 않았어요.</span><span id="nasStatusMeta" style="color:var(--j-sub);font-variant-numeric:tabular-nums"></span></div><input id="nasPath" type="hidden" value="/share/CarrotJournalBackup/vehicle-journal"><div class="nas-loc"><span class="j-icon-box">${jIcon('nas')}</span><span class="nas-loc-text"><b id="nasLocName"></b><small id="nasLocPath"></small></span><button type="button" id="nasPick">${jIcon('folder')}폴더 변경</button></div><div class="settings-actions" style="margin-top:14px"><button id="nasSave" type="button" class="btn-mint">설정 저장</button><button id="nasRun" type="button">지금 백업</button><button id="nasList" type="button">백업 목록</button></div><div id="nasFilesDrawer" hidden><div class="j-filter-row"><div id="nasFilterPills" style="display:flex;gap:5px;flex-wrap:wrap"></div><button type="button" id="nasFilesCollapse">접기</button></div><div id="nasFiles" class="j-nas-scroll"></div></div></div></section><section data-settings-pane="api" hidden><h3>API 키 설정</h3><p class="note">저장된 키를 확인·수정할 수 있어요. 변경 내용은 저장 확인 후 적용돼요.</p><div class="j-card"><div class="j-card-head" style="margin-bottom:4px"><div><h4 class="j-card-title"><span class="j-icon-box"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg></span>카카오 지도 <span class="j-pill j-pill-muted" id="kakaoMapBadge">확인 중</span></h4><p class="j-card-sub">카카오맵 활성화와 실제 HA 접속 도메인 등록이 필요해요.</p></div></div><div class="j-key-box"><div class="j-key-box-head"><strong style="font-size:13.5px">JavaScript 키 (Default JS Key)</strong><span class="j-pill j-pill-muted" id="kakaoJsBadge">미설정</span></div><div class="j-key-row"><div class="j-key-wrap"><input type="password" id="kakaoKey" maxlength="32" autocomplete="off"><button type="button" class="j-eye-btn" data-key-toggle="kakaoKey" aria-label="JavaScript 키 보기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><button type="button" id="saveMapKey" class="btn-mint">저장</button><button type="button" id="clearMapKey" class="vehicle-delete">제거</button></div><small class="settings-key-help">카카오 개발자 콘솔의 플랫폼 키에 있는 JavaScript 키. 지도 표시용이며 JS SDK 도메인에 HA 주소를 등록해야 해요.</small></div><div class="j-key-box"><div class="j-key-box-head"><strong style="font-size:13.5px">REST API 키 (Default Rest API Key)</strong><span class="j-pill j-pill-muted" id="kakaoRestBadge">미설정</span></div><div class="j-key-row"><div class="j-key-wrap"><input type="password" id="kakaoRestKey" maxlength="32" autocomplete="off"><button type="button" class="j-eye-btn" data-key-toggle="kakaoRestKey" aria-label="REST API 키 보기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><button type="button" id="saveKakaoRestKey" class="btn-mint">저장</button><button type="button" id="clearKakaoRestKey" class="vehicle-delete">제거</button></div><small class="settings-key-help">카카오 개발자 콘솔의 플랫폼 키에 있는 REST API 키. 장소 검색용이며 클라이언트 시크릿을 넣는 칸이 아니에요.</small></div><div class="j-info-box"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg><span>Default Native AppKey (네이티브 앱 키)는 웹 차계부에서 사용하지 않아요.</span></div></div><div class="j-card"><div class="j-card-head" style="margin-bottom:4px"><div><h4 class="j-card-title"><span class="j-icon-box" style="color:var(--j-amber)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="15" y2="22"/><line x1="4" y1="9" x2="14" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg></span>오피넷 일반 API <span class="j-pill j-pill-warn" id="opinetOverallBadge">미설정</span></h4><p class="j-card-sub">오피넷에서 발급받은 일반 API 인증키를 입력해요. (자동 주유 단가 입력은 후속 기능이에요)</p></div></div><div class="j-key-box"><div class="j-key-box-head"><strong style="font-size:13.5px">일반 API 인증키</strong><span class="j-pill j-pill-muted" id="opinetKeyBadge">입력 안 됨</span></div><div class="j-key-row"><div class="j-key-wrap"><input type="password" id="opinetKey" maxlength="100" autocomplete="off"><button type="button" class="j-eye-btn" data-key-toggle="opinetKey" aria-label="오피넷 API 키 보기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><button type="button" id="saveOpinetKey" class="btn-mint">저장</button><button type="button" id="clearOpinetKey" class="vehicle-delete">제거</button></div></div></div></section><section data-settings-pane="display" hidden><h3>화면 테마</h3><div class="theme-choices" role="group" aria-label="화면 테마">${[['auto','HA 테마'],['device','기기 설정'],['light','라이트'],['dark','다크']].map(([key,label])=>`<button type="button" class="theme-choice" data-theme-mode="${key}" aria-pressed="false"><span class="theme-swatch" aria-hidden="true"><i></i><i></i></span><span>${label}</span></button>`).join('')}</div></section><section data-settings-pane="status" hidden><h3>HA 백업 상태</h3><div id="backupStatus"></div><p class="note" hidden>기존 HA 백업 상태를 표시해요. NAS 사본 검증과 차계부 전용 자동전송은 아직 제공하지 않아요.</p></section></main></div><p id="vehicleManageError" class="settings-message" role="status"></p></dialog>    <dialog id="recordTypeDialog" aria-labelledby="recordTypeTitle"><div class="row spaced"><h2 id="recordTypeTitle">어떤 기록을 남길까요?</h2><button id="closeRecordType" type="button">닫기</button></div><div id="recordTypeChoices" class="record-type-choices"></div></dialog><dialog id="receiptSourceDialog" aria-labelledby="receiptSourceTitle"><div class="row spaced modal-header-row"><h2 id="receiptSourceTitle">주유 영수증을 어떻게 올리시겠어요?</h2><button id="closeReceiptSource" type="button" class="modal-close-btn" aria-label="닫기">닫기</button></div><div class="receipt-source-grid"><button type="button" class="receipt-source-card" id="receiptSourceCamera"><div class="type-icon-box tint-receipt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></div><div class="receipt-source-text"><strong class="receipt-source-title">직접 촬영할게요</strong><small class="receipt-source-desc">카메라로 바로 촬영</small></div></button><button type="button" class="receipt-source-card" id="receiptSourceAlbum"><div class="type-icon-box tint-energy"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div><div class="receipt-source-text"><strong class="receipt-source-title">앨범에서 선택할게요</strong><small class="receipt-source-desc">사진 보관함에서 선택</small></div></button></div><div class="receipt-source-footer"><button type="button" id="cancelReceiptSource" class="btn-source-cancel">취소</button></div></dialog><dialog id="receiptWaitingDialog" aria-labelledby="receiptWaitingTitle" class="receipt-waiting-dialog"><div class="receipt-waiting-card"><div class="ocr-graphic-wrap"><div class="ocr-pulse-ring"></div><div class="ocr-icon-box type-icon-box tint-receipt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></div></div><h3 id="receiptWaitingTitle" class="receipt-waiting-title">사진 업로드를 기다리고 있어요...</h3><p class="receipt-waiting-desc">영수증 사진을 촬영하거나 앨범에서 선택해 주세요.</p><div class="receipt-waiting-actions"><button type="button" id="cancelReceiptWaiting" class="btn-waiting-cancel">취소</button></div></div></dialog><dialog id="recordDialog" aria-labelledby="dialogTitle"><div id="receiptOcrOverlay" class="receipt-ocr-overlay" hidden><div class="ocr-overlay-card"><div class="ocr-graphic-wrap"><div class="ocr-pulse-ring"></div><div class="ocr-icon-box type-icon-box tint-receipt" id="ocrGraphicBox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/></svg><div class="ocr-scan-beam" id="ocrScanBeam"></div></div></div><div class="ocr-step-dots"><span class="ocr-step-dot active" id="ocrDot1"></span><span class="ocr-step-line"></span><span class="ocr-step-dot" id="ocrDot2"></span><span class="ocr-step-line"></span><span class="ocr-step-dot" id="ocrDot3"></span></div><p class="ocr-status-text" id="ocrStatusText">영수증을 읽는 중이에요.</p><div class="ocr-progress" id="ocrProgress" hidden><div class="ocr-progress-track" role="progressbar" aria-label="인식 모델 내려받기" aria-valuemin="0" aria-valuemax="100" id="ocrProgressBar"><span class="ocr-progress-fill" id="ocrProgressFill"></span></div><p class="ocr-progress-text" id="ocrProgressText"></p></div><button type="button" id="cancelOcr" class="ocr-cancel-btn">취소</button></div></div><form id="recordForm"><div class="row spaced modal-header-row"><h2 id="dialogTitle">놓친 기록을 남겨요.</h2><div class="modal-header-actions"><button id="save" class="btn-record-primary btn-save-progress" type="submit"><span class="progress-fill"></span><span class="btn-content"><span class="spinner"></span><span class="btn-label">저장</span></span></button><button id="close" class="modal-close-btn" type="button" aria-label="닫기">닫기</button></div></div><div class="modal-scroll-body"><div id="receiptNotice" class="receipt-notice-banner" hidden><span>${jIcon('check')} 영수증에서 인식된 정보예요. 내용을 확인하고 [저장]을 눌러주세요.</span></div><p class="error" id="recordError" role="alert"></p><div class="entry-split"><div class="fields"><input type="hidden" name="kind" id="kind" value="expense"><label id="dateField">기록 날짜<input name="date" type="date" required></label><label id="timeField">시각 (선택)<div class="input-unit-wrap time-input-wrap"><input name="time" type="time" step="60"><button type="button" id="clearTime" class="input-clear-btn" aria-label="입력한 시각 지우기" hidden>${jIcon('x')}</button></div></label><label id="categoryField">비용 분류<select name="category">${Object.entries(categories).filter(([k])=>['maintenance','tuning','insurance','tax','parking','toll','other'].includes(k)).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label><label id="subcategoryField">세부 작업<input name="subcategory" placeholder="예: 타이어 교체" maxlength="100"></label><div id="consumableTagsField" class="fullfield" hidden><span class="field-label">교체한 소모품</span><div class="con-tag-grid" id="maintenanceItems"></div></div><label id="amountField">실제 금액 · 원<div class="input-unit-wrap"><input name="actual_krw" id="actualKrw" type="text" inputmode="numeric" placeholder="0" required><span class="input-unit-suffix">원</span></div></label><label id="odometerField" hidden>계기판 누적거리 · km (선택)<div class="input-unit-wrap"><input name="odometer_km" type="text" inputmode="numeric" placeholder="0"><span class="input-unit-suffix">km</span></div></label><label id="fuelTypeField" hidden>유종<select name="fuel_type"><option value="">유종 선택</option><option value="gasoline">휘발유</option><option value="diesel">경유(디젤)</option><option value="premium">고급휘발유</option></select></label><label id="unitPriceField" hidden>단가 · 원<div class="input-unit-wrap"><input name="unit_price_krw" type="text" inputmode="numeric" placeholder="0"><span class="input-unit-suffix">원</span></div></label><label id="fuelLitersField" hidden>주유량 · L<div class="input-unit-wrap"><input name="fuel_liters" type="number" inputmode="decimal" min="0" step="0.001" placeholder="0"><span class="input-unit-suffix">L</span></div><small>금액 ÷ 단가로 추정되며 실제 리터로 수정할 수 있어요.</small></label><label id="billedField" hidden>충전량 · kWh<div class="input-unit-wrap"><input name="billed_charge_kwh" type="number" inputmode="decimal" min="0" step="0.001"><span class="input-unit-suffix">kWh</span></div><span class="charge-type" id="chargeType" role="group" aria-label="충전 종류" hidden><button type="button" data-type="slow" aria-pressed="false">완속</button><button type="button" data-type="fast" aria-pressed="false">급속</button></span></label><div id="tankModeField" class="fullfield" hidden><span class="tank-title" id="tankTitle">주유 방식</span><div class="tank-switch" role="radiogroup" aria-labelledby="tankTitle"><label><input type="radio" name="tank_mode" value="full" checked>가득 주유</label><label><input type="radio" name="tank_mode" value="partial">부분 주유</label></div></div><label id="washCostField" hidden>세차비 · 원<div class="input-unit-wrap"><input name="wash_cost_krw" type="text" inputmode="numeric" placeholder="0"><span class="input-unit-suffix">원</span></div><small>세차비는 별도 세차 기록으로 함께 저장돼요.</small></label><div id="driveModeField" class="fullfield" hidden><label><input type="radio" name="distance_mode" value="odometer" checked>누적주행거리</label><label><input type="radio" name="distance_mode" value="distance">구간주행거리</label></div><label id="distanceField" hidden>주행거리 · km<div class="input-unit-wrap"><input name="distance_km" type="text" inputmode="decimal" placeholder="0"><span class="input-unit-suffix">km</span></div></label><label id="chargeField" hidden>배터리 충전량 · kWh<input name="battery_charge_kwh" type="number" inputmode="decimal" min="0" step="0.001"></label><label id="modeField" hidden>충전 종류<select name="charge_mode"><option value="unknown">미확인</option><option value="slow">완속</option><option value="fast">급속</option></select></label><label id="startField" hidden>시작 시각 (선택)<input name="started_at" type="datetime-local"></label><label id="endField" hidden>종료 시각 (선택)<input name="ended_at" type="datetime-local"></label><label id="socStartField" hidden>시작 SOC · % (선택)<input name="soc_start_percent" type="number" inputmode="decimal" min="0" max="100" step="0.1"></label><label id="socEndField" hidden>종료 SOC · % (선택)<input name="soc_end_percent" type="number" inputmode="decimal" min="0" max="100" step="0.1"></label><label id="energyField" hidden>주행 소비 · kWh (선택)<input name="drive_energy_kwh" type="number" inputmode="decimal" min="0" step="0.001"></label><input id="receiptCameraInput" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden><input id="receiptAlbumInput" type="file" accept="image/jpeg,image/png,image/webp" hidden><label id="memoField" class="fullfield">메모<textarea name="memo" maxlength="4000" rows="3"></textarea></label><label id="recordPhotoField" class="fullfield">사진 · JPG / PNG / WEBP<button id="photoPick" type="button" class="photo-pick-tile" aria-label="사진 촬영 또는 앨범에서 선택">${jIcon('camera')}<span id="photoCount">0/5</span></button><input id="photos" hidden type="file" accept="image/jpeg,image/png,image/webp" multiple><small>사진당 20MiB 이하, 최대 <span id="photoMax">5</span>장. 저장할 때 자동으로 축소·압축해요.</small><button id="clearPhotos" type="button" hidden>사진 선택 모두 취소</button><div class="preview" id="photoPreview"></div></label><details id="importSourceDetails" class="fullfield" hidden><summary>마이클 이관 원본 정보</summary><div id="importSourceFields"></div></details></div><section id="recordLocationField" class="fullfield journal-location"><div class="loc-header-row"><div class="loc-header-title-wrap"><h3>위치 기록</h3><span id="locationSummary" class="loc-summary-pill" hidden></span></div><div class="loc-head-actions"><button type="button" id="locEdit" class="btn-loc-edit" hidden>변경</button><button type="button" id="removeLocation" class="btn-loc-remove" hidden>위치 제거</button></div></div><button type="button" id="addLocation" class="btn-loc-add">${jIcon('pin')} 위치 추가하기</button><div id="locationMiniMap" hidden></div><div id="locationEditor" hidden><div class="loc-sheet-bar"><button type="button" id="locSheetBack" aria-label="위치 기록 닫기">${jIcon('left')}</button><b>위치 기록</b><button type="button" id="locSheetDone">완료</button></div><div class="loc-step loc-search-step"><div class="loc-step-head"><span class="loc-step-no">1</span>장소 찾기</div><div id="locSearchPanel" class="loc-search-box"><div class="loc-search-row"><input id="placeQuery" aria-label="장소 검색" placeholder="상호명 또는 도로명 주소"><button type="button" id="placeSearch" class="btn-loc-search">검색</button></div><small class="loc-step-hint">상호명으로 안 나오면 <b>도로명 주소</b>로 검색해 보세요. 예: 세종대로 110</small><div id="placeResults" class="place-results-list"></div></div><button type="button" id="locationPin" class="btn-loc-pin-link">${jIcon('pin')} 검색이 안 되면 지도에서 직접 찍기</button></div><div class="loc-step loc-map-container"><div class="loc-step-head"><span class="loc-step-no">2</span>지도 핀 확인</div><div id="locationMap" style="height:220px;border-radius:12px;overflow:hidden"></div><div id="favoritePlaces" class="favorite-places" hidden><details class="favorite-dropdown"><summary><span><span class="favorite-star" aria-hidden="true">${jIcon('star')}</span> 자주 가는 충전소</span><span id="favoriteCount" class="favorite-count"></span><span class="favorite-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none"><polyline points="6 9 12 15 18 9"/></svg></span></summary><div id="favoriteList" class="favorite-list" aria-label="자주 가는 충전소 목록"></div></details></div><small id="locationHint" class="loc-map-hint">장소를 고르면 핀이 표시돼요. 핀 위치가 다르면 지도를 눌러 옮길 수 있어요.</small></div><div id="selectedLocSection" class="selected-loc-section loc-step"><div class="loc-step-head"><span class="loc-step-no">3</span>장소 이름 정하기</div><div class="selected-loc-badge">주소</div><div id="selectedLocAddress" class="selected-loc-addr-text empty">장소를 찾거나 지도를 눌러 주세요.</div><label class="selected-loc-name-field"><span class="selected-loc-name-title">기록에 표시할 이름</span><input id="locationName" maxlength="200" placeholder="예: 구리제일주유소, 집 앞 세차장 등"><div class="loc-name-state-row"><span id="locNameState" class="loc-name-state" data-state="empty">이름을 입력해 주세요.</span><button type="button" id="locNameReset" class="btn-loc-name-reset" hidden>검색된 이름으로 되돌리기</button></div></label><button id="useGpsSuggestion" type="button" style="grid-column:1/-1;justify-self:start;align-self:start" hidden>이 위치 사용</button><label id="favoriteRow" class="loc-favorite-row" hidden><input type="checkbox" id="favoritePlace"><span class="loc-favorite-star" aria-hidden="true">${jIcon('star')}</span><span class="loc-favorite-text"><b id="favoriteTitle">자주 가는 충전소로 등록</b><small id="favoriteHint">여기서 다시 충전하면 이 이름으로 자동 기록해요.</small></span></label><label id="favoritePastRow" class="loc-favorite-past" hidden><input type="checkbox" id="favoritePast"><span>주소만 기록된 이전 충전에도 이 이름 적용</span></label></div</div></section></div></div></form></dialog><dialog id="photoViewerDialog" aria-labelledby="lightboxTitle"><div class="lightbox-header"><div class="lightbox-title-wrap"><h2 id="lightboxTitle">사진</h2><small id="lightboxMeta" class="muted"></small></div><button id="closeLightbox" class="modal-close-btn" type="button" aria-label="닫기">닫기</button></div><div class="lightbox-body"><button id="lightboxPrev" class="lightbox-nav-btn prev" type="button" aria-label="이전 사진">${jIcon('left')}</button><div class="lightbox-stage"><img id="lightboxImg" alt="기록 사진" /><div id="lightboxSpinner" class="lightbox-spinner" hidden>사진을 불러오고 있어요...</div></div><button id="lightboxNext" class="lightbox-nav-btn next" type="button" aria-label="다음 사진">${jIcon('right')}</button></div><div class="lightbox-footer"><p id="lightboxCaption" class="lightbox-caption"></p></div></dialog></div>`;
    if(this.$('month'))this.$('month').value=this.currentPeriodDate().slice(0,7);
    this.updatePeriodNavigation();
    this.$('closeVehicle').onclick=()=>this.$('vehicleDialog').close();
    this.$('journalSettings').onclick=()=>this.openVehicleManagement();
    this.$('nasSave').onclick=()=>this.saveNasSettings();this.$('nasRun').onclick=()=>this.nasAction('run');this.$('nasList').onclick=()=>this.nasAction('list');
    this.$('nasFilesCollapse').onclick=()=>{this.$('nasFilesDrawer').hidden=true;};
    this.$('nasPick').onclick=()=>this.openNasPicker();this.$('closeNasPicker').onclick=()=>this.$('nasPicker').close();this.$('nasPickBack').onclick=()=>this.nasPickBack();
    this.$('nasPickBody').onclick=event=>this.nasPickClick(event);this.$('nasPickBody').onkeydown=event=>{if(event.key==='Enter'&&event.target.id==='nasNewFolder'){event.preventDefault();this.nasMakeFolder();}};this.showNasPath();
    this.$('settingsAddVehicle').onclick=()=>{this.settingsSection='vehicles';this.$('vehicleManageDialog').close();this.openVehicle();};
    this.$('settingsRestore').onclick=()=>{this.$('vehicleManageDialog').close();this.openVehicle();this.chooseVehicleFile('snapshot');};
    this.$('saveKakaoRestKey').onclick=()=>{if(this.$('kakaoRestKey').value.trim())this.saveJournalSettings({kakao_rest_key:this.$('kakaoRestKey').value.trim()});};
    this.$('clearKakaoRestKey').onclick=()=>this.saveJournalSettings({kakao_rest_key:''});
    this.$('clearMapKey').onclick=()=>this.saveJournalSettings({map_key:''});
    this.$('saveOpinetKey').onclick=()=>{if(this.$('opinetKey').value.trim())this.saveJournalSettings({opinet_key:this.$('opinetKey').value.trim()});};
    this.$('clearOpinetKey').onclick=()=>this.saveJournalSettings({opinet_key:''});
    this.$('closeVehicleManage').onclick=()=>this.$('vehicleManageDialog').close();
    this.$('importMichael').onclick=()=>this.chooseVehicleFile('michael');
    this.$('importSnapshot').onclick=()=>this.chooseVehicleFile('snapshot');
    this.$('vehicleImportFile').onchange=()=>this.previewVehicleFile();
    this.$('newVehicleFuel').onchange=()=>this.resetVehiclePreview();
    this.$('vehicleForm').onsubmit=e=>this.createVehicle(e);
    this.$('vehicleManageList').onclick=e=>this.manageVehicleAction(e);
    this.$('snapshotVehicleList').onclick=e=>this.manageVehicleAction(e);
    this.renderChargeTariffs=installChargeTariffs(this);
    this.$('settingsNav').onclick=e=>{const button=e.target.closest('[data-settings-nav]');if(button)this.selectSettingsSection(button.dataset.settingsNav);};
    this.$('vehicleManageDialog').addEventListener('click',e=>{if(e.target===this.$('vehicleManageDialog'))this.$('vehicleManageDialog').close();const button=e.target.closest('[data-key-toggle]');if(button){const input=this.$(button.dataset.keyToggle);const show=input.type==='password';input.type=show?'text':'password';button.innerHTML=show?'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>':'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';}});
    this.$('saveMapKey').onclick=()=>this.saveJournalSettings({map_key:this.$('kakaoKey').value.trim()});
    this.$('addLocation').onclick=()=>{this.draftLocation={name:'',address:'',latitude:null,longitude:null};this.setDraftDirty(true);this.renderLocation();if(compactRecord())this.openLocationSheet();};
    // Kakao maps keep their old size until relayout; the panel resizes with the window and the mobile sheet.
    if(window.ResizeObserver)new ResizeObserver(()=>{const m=this.locationMap;if(m?.relayout&&m.getCenter){const c=m.getCenter();m.relayout();m.setCenter(c);}}).observe(this.$('locationMap'));
    this.$('locEdit').onclick=()=>this.openLocationSheet();this.$('locSheetDone').onclick=()=>this.closeLocationSheet();this.$('locSheetBack').onclick=()=>this.closeLocationSheet();
    this.$('locationName').addEventListener('input',()=>this.renderLocationSummary());
    this.$('locationPin').onclick=()=>this.openLocationPicker();this.$('locNameReset').onclick=()=>{const n=this.locNameSuggested||'';this.$('locationName').value=n;if(this.draftLocation){this.draftLocation.name=n;this.setDraftDirty(true);}this.updateNameState();};
    this.$('favoritePlace').onchange=()=>{this.favoriteTouched=true;this.setDraftDirty(true);this.renderFavorite();};this.$('favoritePast').onchange=()=>this.setDraftDirty(true);this.$('favoritePlaces').onclick=e=>this.pickFavorite(e);
    this.$('recordDialog').addEventListener('click',e=>{if(!e.composedPath().includes(this.$('favoritePlaces')))this.closeFavoriteDropdown();});
    this.$('recordDialog').addEventListener('keydown',e=>{if(e.key==='Escape'&&this.$('favoritePlaces').querySelector('details[open]')){e.preventDefault();e.stopPropagation();this.closeFavoriteDropdown();this.$('favoritePlaces').querySelector('summary').focus();}},true);
    // 비교 화면은 Esc로 닫지 않는다(브라우저가 cancel을 취소 불가로 보낼 때도 막도록 keydown에서 먼저 차단).
    this.$('recordDialog').addEventListener('keydown',e=>{if(e.key==='Escape'&&this.refuelFlow){e.preventDefault();e.stopPropagation();}},true);
    this.$('recordDialog').addEventListener('cancel',e=>{if(e.target!==this.$('recordDialog'))return;if(this.refuelFlow)e.preventDefault();else if(this.hasUnsavedRecord()){e.preventDefault();this.closeRecord();}});
    this.$('recordDialog').addEventListener('close',()=>{
      this.endRefuelFlow();
      this.closeFavoriteDropdown();
      this.clearPlaceSearchResults();
    });
    this.$('removeLocation').onclick=()=>{this.locationGeneration=(this.locationGeneration||0)+1;this.draftLocation=null;this.setDraftDirty(true);this.$('recordDialog').classList.remove('loc-sheet-open');if(!compactRecord()&&this.recordMode!=='trip')this.draftLocation=emptyLocation();this.renderLocation();};
    for(const button of this.shadowRoot.querySelectorAll('[data-theme-mode]'))button.onclick=()=>{try{localStorage.setItem('carrot-journal-theme',button.dataset.themeMode);}catch{}this.applyTheme();};this.applyTheme();
    this.$('locationName').oninput=()=>{if(this.draftLocation){this.draftLocation.name=this.$('locationName').value;this.setDraftDirty(true);}this.updateNameState();};
    this.$('placeSearch').onclick=()=>this.searchLocation();
    this.$('useGpsSuggestion').onclick=()=>this.useChargeEditHint();
    this.$('placeQuery').oninput=()=>this.clearPlaceSearchResults();
    this.$('placeQuery').onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();this.searchLocation();}
    };
    this.$('locSearchPanel').addEventListener('keydown',e=>{
      if(e.key!=='Escape'||(!this.$('placeQuery').value&&!this.$('placeResults').childElementCount))return;
      e.preventDefault();
      e.stopPropagation();
      this.$('placeQuery').value='';
      this.clearPlaceSearchResults();
      this.$('placeQuery').focus();
    });
    if(this.$('entry'))this.$('entry').onchange=()=>{const key=this.$('entry').value;if(!key)return;this.entry=key;this.offset=0;this.placeFilter=null;this.updateDefaultVehicleButton();this.load(true);};
    if(this.$('pinDefault'))this.$('pinDefault').onclick=()=>{if(!this.entry)return;const cur=this.getFavoriteVehicle();if(cur===this.entry){this.setFavoriteVehicle(null);}else{this.setFavoriteVehicle(this.entry);}this.$('entry').innerHTML=this.vehicleOptions();this.$('entry').value=this.entry;this.updateDefaultVehicleButton();this._hass?.callWS({type:'carrot_ha/journal/user_default/set',entry_id:this.entry}).catch(()=>{});};
    if(this.$('trendsMapReset'))this.$('trendsMapReset').onclick=()=>this.resetTrendsMap();
    if(this.$('month'))this.$('month').onchange=()=>{this.offset=0;this.load(true);};
    this.$('periodPrev').onclick=()=>this.stepPeriod(-1);
    this.$('periodNext').onclick=()=>this.stepPeriod(1);
    this.$('periodCurrent').onclick=()=>this.selectCurrentPeriod();
    for(const button of this.shadowRoot.querySelectorAll('[data-scope]'))button.onclick=()=>this.setScope(button.dataset.scope);
    for(const button of this.shadowRoot.querySelectorAll('[data-trend-chart]'))button.onclick=()=>this.setTrendChartMode(button.dataset.trendChart);
    this.$('ledgerSort').onclick=()=>{this.recordSort={time:'amount_desc',amount_desc:'amount_asc',amount_asc:'time'}[this.recordSort];this.changeLedgerFilters();};
    this.$('ledgerAll').onclick=()=>{this.recordCategories.clear();this.changeLedgerFilters();};
    for(const button of this.shadowRoot.querySelectorAll('[data-ledger-category]'))button.onclick=()=>{const key=button.dataset.ledgerCategory;if(this.recordCategories.has(key))this.recordCategories.delete(key);else{this.recordCategories.add(key);}this.changeLedgerFilters();};
    this.$('legendRow').onclick=event=>{const button=event.target.closest('[data-cat]');if(button){this.comparisonCategory=this.comparisonCategory===button.dataset.cat?null:button.dataset.cat;this.renderSpendingComparison();}};
    for(let i=0;i<4;i++)if(this.$('tab'+i))this.$('tab'+i).onclick=()=>this.selectTab(i);
    for(const id of ['add','addRecent'])if(this.$(id))this.$(id).onclick=()=>this.chooseRecordType();
    if(this.$('close'))this.$('close').onclick=()=>this.closeRecord();
    if(this.$('recordDialog')){
      const dialog=this.$('recordDialog');
      let backdropStart=null,backdropClick=false;
      const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
      dialog.addEventListener('pointerdown',e=>{backdropClick=false;backdropStart=e.isPrimary&&e.button===0&&outside(e)?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;});
      dialog.addEventListener('pointerup',e=>{backdropClick=!!backdropStart&&e.pointerId===backdropStart.id&&outside(e)&&Math.hypot(e.clientX-backdropStart.x,e.clientY-backdropStart.y)<=5;backdropStart=null;});
      dialog.addEventListener('pointercancel',()=>{backdropStart=null;backdropClick=false;});
      dialog.onclick=e=>{const close=backdropClick&&outside(e);backdropClick=false;if(close)this.closeRecord();};
      dialog.addEventListener('close',()=>{backdropStart=null;backdropClick=false;});
      this.$('recordDialog').addEventListener('close',()=>{if(this.isReceiptMode)this.cancelReceiptOcr();});
    }
    if(this.$('closeRecordType'))this.$('closeRecordType').onclick=()=>this.$('recordTypeDialog').close();
    if(this.$('recordTypeDialog'))this.$('recordTypeDialog').onclick=e=>{if(e.target===this.$('recordTypeDialog'))this.$('recordTypeDialog').close();};
    if(this.$('closeLightbox'))this.$('closeLightbox').onclick=()=>this.$('photoViewerDialog')?.close();
    if(this.$('lightboxPrev'))this.$('lightboxPrev').onclick=()=>this.stepLightbox(-1);
    if(this.$('lightboxNext'))this.$('lightboxNext').onclick=()=>this.stepLightbox(1);
    if(this.$('photoViewerDialog'))this.$('photoViewerDialog').onclick=e=>{if(e.target===this.$('photoViewerDialog'))this.$('photoViewerDialog').close();};
    this.setupTrendTooltip();
    this.shadowRoot.addEventListener('keydown',e=>{if(!this.$('photoViewerDialog')?.open)return;if(e.key==='ArrowLeft'){e.preventDefault();this.stepLightbox(-1);}if(e.key==='ArrowRight'){e.preventDefault();this.stepLightbox(1);}});
    if(this.$('gotoCompare'))this.$('gotoCompare').onclick=()=>this.selectTab(3);
    if(this.$('recordForm')){this.$('recordForm').onsubmit=event=>this.saveRecord(event);this.$('recordForm').addEventListener('invalid',event=>{this.$('recordError').textContent=event.target.validationMessage||'입력값을 확인해 주세요.';},true);}
    const actualInput=this.$('actualKrw');
    if(actualInput)actualInput.oninput=e=>{const raw=e.target.value.replace(/[^\d]/g,'');e.target.value=raw?Number(raw).toLocaleString('ko-KR'):'';};
    if(this.$('previous'))this.$('previous').onclick=()=>{this.offset=Math.max(0,this.offset-100);this.load(true);};
    if(this.$('next'))this.$('next').onclick=()=>{this.offset+=100;this.load(true);};
    const openRecent=e=>{const row=e.target.closest('[data-recent-record]');if(!row)return;const d=this.data||{},id=row.dataset.recentRecord,record=[d.recent_records,d.records,d.previous?.recent_records,d.previous?.records].flatMap(list=>list||[]).find(x=>x.id===id);if(record)this.pickRow?this.pickRow(row,id,()=>this.openRecord(record)):this.openRecord(record);};
    this.$('recent').onclick=openRecent;
    this.$('recent').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openRecent(e);}};
    if(this.$('records'))this.$('records').onclick=e=>{const button=e.target.closest('button[data-record]');if(!button)return;const record=this.data?.records?.find(r=>r.id===button.dataset.record);if(!record)return;if(button.dataset.action==='photos'){this.showPhotos(record);return;}if(button.dataset.action==='edit')this.openRecord(record);else this.changeStatus(record,button.dataset.action);};
    this.$('closeRecordType').onclick=()=>this.$('recordTypeDialog').close();
    this.$('recordTypeChoices').onclick=e=>{
      const button=e.target.closest('[data-record-type]');
      if(!button)return;
      const type=button.dataset.recordType;
      this.$('recordTypeDialog').close();
      if(type==='receipt'){
        // Fetch the OCR models while the photo is being taken or picked.
        preloadReceiptOcr(assetBase).catch(()=>{});
        this.$('receiptSourceDialog').showModal();
        return;
      }
      this.openRecord(null,type);
    };
    if(this.$('closeReceiptSource'))this.$('closeReceiptSource').onclick=()=>this.$('receiptSourceDialog').close();
    if(this.$('cancelReceiptSource'))this.$('cancelReceiptSource').onclick=()=>this.$('receiptSourceDialog').close();
    if(this.$('receiptSourceDialog'))this.$('receiptSourceDialog').onclick=e=>{if(e.target===this.$('receiptSourceDialog'))this.$('receiptSourceDialog').close();};

    if(this.$('cancelReceiptWaiting'))this.$('cancelReceiptWaiting').onclick=()=>this.closeReceiptWaiting();
    if(this.$('receiptWaitingDialog'))this.$('receiptWaitingDialog').onclick=e=>{if(e.target===this.$('receiptWaitingDialog'))this.closeReceiptWaiting();};

    if(this.$('receiptSourceCamera'))this.$('receiptSourceCamera').onclick=()=>{
      this.$('receiptSourceDialog').close();
      this.$('receiptWaitingDialog').showModal();
      const input=this.$('receiptCameraInput');
      if(input){input.value='';input.click();}
    };
    if(this.$('receiptSourceAlbum'))this.$('receiptSourceAlbum').onclick=()=>{
      this.$('receiptSourceDialog').close();
      this.$('receiptWaitingDialog').showModal();
      const input=this.$('receiptAlbumInput');
      if(input){input.value='';input.click();}
    };
    const onReceiptSelected=input=>{
      if(input.files?.length){
        const file=input.files[0];
        input.value='';
        this.$('receiptWaitingDialog')?.close();
        this.openRecord(null,'refueling',true);
        this.selectedPhotos=[file];
        this.setDraftDirty(true);
        this.renderSelectedPhotos();
        this.handleReceiptPhoto(file);
      }
    };
    if(this.$('receiptCameraInput'))this.$('receiptCameraInput').onchange=e=>onReceiptSelected(e.target);
    if(this.$('receiptAlbumInput'))this.$('receiptAlbumInput').onchange=e=>onReceiptSelected(e.target);
    if(this.$('cancelOcr'))this.$('cancelOcr').onclick=()=>this.cancelReceiptOcr();
    const formatComma=e=>{
      const el=e.target,raw=String(el.value||''),start=el.selectionStart??raw.length;
      const digitsBefore=raw.slice(0,start).replace(/[^\d]/g,'').length;
      const parts=raw.replace(/[^\d.]/g,'').split('.');
      parts[0]=parts[0]?Number(parts[0]).toLocaleString('ko-KR'):'';
      const next=parts.length>1?`${parts[0]}.${parts.slice(1).join('').slice(0,1)}`:parts[0];
      if(el.value!==next){
        el.value=next;
        if(document.activeElement===el&&typeof el.setSelectionRange==='function'){
          let seen=0,pos=next.length;
          for(let i=0;i<next.length;i++){if(/\d/.test(next[i]))seen++;if(seen>=digitsBefore){pos=digitsBefore===0?0:i+1;break;}}
          el.setSelectionRange(pos,pos);
        }
      }
    };
    for(const field of ['unit_price_krw','wash_cost_krw'])this.$('recordForm').elements[field].oninput=e=>{this.unmarkAutoFilled('unitPriceField',e.target);formatComma(e);this.estimateFuelLiters();if(field==='unit_price_krw'&&this.recordMode==='charging'){this.chargeTouched=this.chargeTouched||{amount:false,kwh:false,price:false};this.chargeTouched.price=e.target.value.trim()!=='';this.recalcChargeFields('price');}};
    if(this.$('recordForm').elements.odometer_km)this.$('recordForm').elements.odometer_km.oninput=formatComma;
    if(this.$('recordForm').elements.distance_km)this.$('recordForm').elements.distance_km.oninput=formatComma;
    if(this.$('recordForm').elements.category)this.$('recordForm').elements.category.onchange=()=>{this.renderSelectedPhotos();const tf=this.$('consumableTagsField');if(tf)tf.hidden=this.$('recordForm').elements.category.value!=='maintenance';};if(this.$('consumableTagsField'))this.$('consumableTagsField').onchange=()=>{const form=this.$('recordForm');const sub=form?.elements?.subcategory;if(!sub)return;const labels=[...form.querySelectorAll('input[name="consumable_tag"]:checked')].map(el=>this.maintenanceLabel(el.value)).filter(Boolean);if(!sub.value.trim()||sub.dataset.autoTag==='1'){sub.value=labels.join(' · ');sub.dataset.autoTag=labels.length?'1':'';}};
    this.$('recordForm').elements.fuel_liters.oninput=e=>{this.unmarkAutoFilled('fuelLitersField',e.target);this.fuelLitersEdited=true;this.fuelQuantitySource='reported';};
    this.$('recordForm').elements.unit_price_krw.addEventListener('input',e=>{this.unmarkAutoFilled('unitPriceField',e.target);this.unitPriceEdited=true;this.unitPriceSource='manual';});
    this.$('recordForm').elements.fuel_type.onchange=e=>{this.unmarkAutoFilled('fuelTypeField',e.target);this.unitPriceEdited=false;this.refreshStationPrice();};
    this.$('recordForm').elements.date.onchange=e=>{this.unmarkAutoFilled('dateField',e.target);this.locationGeneration=(this.locationGeneration||0)+1;};
    this.$('actualKrw').addEventListener('input',e=>{this.unmarkAutoFilled('amountField',e.target);formatComma(e);this.estimateFuelLiters();if(this.recordMode==='charging'){this.chargeTouched=this.chargeTouched||{amount:false,kwh:false,price:false};this.chargeTouched.amount=e.target.value.trim()!=='';this.recalcChargeFields('amount');}else{this.estimateChargeUnitPrice();}});
    this.$('recordForm').elements.billed_charge_kwh.addEventListener('input',e=>{if(this.recordMode==='charging'){this.chargeTouched=this.chargeTouched||{amount:false,kwh:false,price:false};this.chargeTouched.kwh=e.target.value.trim()!=='';this.recalcChargeFields('kwh');}else{this.estimateChargeUnitPrice();}});
    this.$('chargeType').onclick=e=>{const type=e.target.closest('button')?.dataset.type;if(!type)return;e.preventDefault();this.setChargeType(this.chargeType===type?'':type);this.setDraftDirty(true);};
    this.$('driveModeField').onchange=()=>{this.setDraftDirty(true);this.formFields();};
    const timeInput=this.$('recordForm').elements.time;for(const type of ['input','change'])timeInput.addEventListener(type,()=>this.syncTimeClear());
    this.$('clearTime').onclick=event=>{event.preventDefault();timeInput.value='';timeInput.dispatchEvent(new Event('input',{bubbles:true}));timeInput.blur();};
    this.$('recordForm').addEventListener('input',()=>{this.setDraftDirty(true);});
    this.$('recordForm').addEventListener('change',()=>{this.setDraftDirty(true);});
    for(const id of ['compareDistance','comparePrice','economy'])this.$(id).oninput=()=>{this.compareAdjusted=true;this.renderSavings();};
    this.$('recordedDistance').onclick=()=>{this.$('compareDistance').value=this.recordedDistance()??0;this.renderSavings();};
    this.$('averagePrice').onclick=()=>{this.useAveragePrice();this.renderSavings();};
    for(const button of this.shadowRoot.querySelectorAll('[data-compare-fuel]'))button.onclick=()=>{this.$('fuel').value=button.dataset.compareFuel;this.compareAdjusted=true;this.useAveragePrice();this.renderSavings();};
    this.$('cancelFuelEdit').onclick=()=>{this.comparisonDirty=false;this.$('compareForm').hidden=true;};
    this.$('fuelConnections').onclick=e=>{const button=e.target.closest('[data-edit-fuel]');if(!button)return;const fuel=button.dataset.editFuel;this.$('editFuel').value=fuel;this.$('fuelEntity').value=this.selectedFuelPrice(fuel).entity;this.$('compareMessage').textContent='';this.$('compareForm').hidden=false;this.comparisonDirty=true;this.$('fuelEntity').focus();};
    this.$('compareForm').addEventListener('input',()=>{this.comparisonDirty=true;});
    this.$('recordDialog').addEventListener('close',()=>{this.cancelReceiptOcr();this.locationGeneration=(this.locationGeneration||0)+1;if(!this.$('save').disabled){this.setDraftDirty(false);this.selectedPhotos=[];this.$('photos').value='';if(this.$('receiptCameraInput'))this.$('receiptCameraInput').value='';if(this.$('receiptAlbumInput'))this.$('receiptAlbumInput').value='';this.renderSelectedPhotos();}});
    if(this.$('compareForm'))this.$('compareForm').onsubmit=async event=>{event.preventDefault();try{await this.waiting(this.$('compareForm').querySelector('[type=submit]'),()=>this.call('comparison/save',{fuel:this.$('editFuel').value,economy_km_l:Number(this.$('economy').value),entity_id:this.$('fuelEntity').value}));this.comparisonDirty=false;this.$('compareForm').hidden=true;await this.applySaved();this.useAveragePrice();this.renderSavings();}catch(e){this.$('compareMessage').textContent=e.message||'저장하지 못했어요.';}};
    this.$('photoPick').onclick=()=>this.$('photos').click();
    if(this.$('photos'))this.$('photos').onchange=()=>{this.selectedPhotos=[...this.$('photos').files];this.setDraftDirty(true);this.renderSelectedPhotos();};
    this.$('clearPhotos').onclick=e=>{e.preventDefault();this.selectedPhotos=[];this.$('photos').value='';this.renderSelectedPhotos();};
    if(this.$('fuel'))this.$('fuel').onchange=()=>{const entity=this.data?.fuel_sensors?.[this.$('fuel').value];if(entity)this.$('fuelEntity').value=entity;};
    this.setupTabsObserver();installJournalSkin(this);installParts(this);
  }
  selectTab(index){this.tab=index;for(let i=0;i<4;i++){const page=this.$('page'+i);if(page)page.hidden=i!==index;const tab=this.$('tab'+i);if(tab)tab.setAttribute('aria-selected',String(i===index));}if(index===1){this.renderTrendsDashboard();this.initTrendsMap();}}
  hasPendingInput(){return !!(this.$('partsDialog')?.open||this.$('recordTypeDialog')?.open||this.$('receiptSourceDialog')?.open||this.$('vehicleDialog')?.open||this.$('vehicleManageDialog')?.open||this.$('recordDialog')?.open||this.$('save')?.disabled||this.draftDirty||this.comparisonDirty||this.pendingWrites||this.selectedPhotos?.length);}
  async call(type,params={}){const write=['record/save','record/status','record/purge','record/location','comparison/save'].includes(type);if(write)this.pendingWrites=(this.pendingWrites||0)+1;try{return await this._hass.callWS({type:'carrot_ha/journal/'+type,...(['query','record/save','record/status','record/purge','record/location','comparison/save','refuel/compare','charge/compare'].includes(type)?{entry_id:this.entry}:{}),...params});}finally{if(write)this.pendingWrites--;}}
  // 정비 항목은 HA의 vehicle-options.json에 적힌 차량에만 보여요. 저장소에는 목록을 두지 않아요.
  // 등록한 소모품이 먼저, 설정 파일로 정한 항목은 아직 등록하지 않은 것만 뒤에 붙인다.
  maintenanceItems(){const p=this.data?.parts,known=new Set([...(p?.parts||[]),...(p?.retired||[])].map(x=>x.id));return [...(p?.parts||[]).map(x=>({id:x.id,label:x.name})),...(this.data?.vehicle_options?.maintenance_items||[]).filter(x=>!known.has(x.id))];}
  maintenanceLabel(id){return this.maintenanceItems().find(item=>item.id===id)?.label||(this.data?.parts?.retired||[]).find(p=>p.id===id)?.name;}
  // 방금 저장한 내용이 화면에 나올 때까지 불러오는 중으로 표시해요.
  // 저장이 끝날 때까지 누른 버튼에 도는 표시를 보여 줘요.
  async waiting(button,work){button?.setAttribute('aria-busy','true');if(button)button.disabled=true;try{return await work();}finally{if(button){button.removeAttribute('aria-busy');button.disabled=false;}}}
  applySaved(){this.setAttribute('data-applying','');return this.load(true);}
  async load(force=false){
    if(!this._hass?.callWS||!this.isConnected)return;
    this.updatePeriodNavigation();
    if(this.loading){if(force)this.reloadPending=true;return;}
    if(!force&&this.data)return;
    this.loading=true;this.setAttribute('data-loading','true');const generation=++this.request;
    try{
      if(!this.entries.length){
        this.entries=await this._hass.callWS({type:'carrot_ha/journal/entries'});
        if(this.$('entry'))this.$('entry').innerHTML=this.vehicleOptions();
        const userDefault=this.entries.find(e=>e.is_default)?.entry_id;
        this.entry=this.entry||this.entries.find(e=>e.entry_id===this.restoredEntry)?.entry_id||userDefault||this.entries[0]?.entry_id;
        if(this.$('entry'))this.$('entry').value=this.entry||'';
        this.updateDefaultVehicleButton();
      }
      if(this.entries.find(e=>e.entry_id===this.entry)?.unavailable){this.$('headline').textContent='기록을 불러오지 못했어요.';throw Error(this.entries.find(e=>e.entry_id===this.entry).error||'차계부 DB 초기화에 실패했어요.');}
      if(!this.entry){this.$('message').textContent='설정의 차량 관리에서 새 차량을 추가해 주세요.';return;}
      const month=this.$('month')?.value;const range=this.range();if(!range)throw new Error('기록 기간을 골라 주세요.');const scope=this.scope;
      const selectedEntry=this.entry,selectedOffset=this.offset,selectedFilters=this.ledgerFilterKey();
      const manualVehicle=this.entries.find(e=>e.entry_id===this.entry)?.linked===false;
      const filterParams=this.recordFiltersSupported?{include_trips:manualVehicle,expenses_only:!manualVehicle,record_sort:this.recordSort,record_categories:[...this.recordCategories],...(this.placeFilter?{place:this.placeFilter.id}:{}),...(this.manualTripRecordsSupported?{include_manual_trips:true}:{})}:{};
      const [data,previous]=await Promise.all([this.call('query',{from:range.from,to:range.to,offset:selectedOffset,...filterParams}),this.call('query',{from:range.previousFrom,to:range.previousTo,offset:0}).catch(()=>null)]);
      data.previous=previous;data.trendsKey=`${selectedEntry}|${range.from}|${range.to}`;
      if(generation!==this.request||!this.isConnected||this.entry!==selectedEntry||this.offset!==selectedOffset||this.$('month')?.value!==month||this.scope!==scope||this.ledgerFilterKey()!==selectedFilters)return;
      if(data.expense_category_groups_supported&&!this.recordFiltersSupported){this.recordFiltersSupported=true;this.reloadPending=true;}
      if(data.manual_trip_records_supported&&!this.manualTripRecordsSupported){this.manualTripRecordsSupported=true;this.reloadPending=true;}
      this.data=data;preserveView(this,()=>this.renderData());this.dispatchEvent(new Event('journal-rendered'));
    }catch(error){
      if(this.$('message')){
        this.$('message').textContent=error.message||'HA 차계부에 연결하지 못했어요.';
        this.$('message').classList.add('error');
      }
    }
    finally{this.loading=false;this.removeAttribute('data-loading');if(this.reloadPending){this.reloadPending=false;this.load(true);}else this.removeAttribute('data-applying');}
  }
  setScope(scope){
    if(!['month','year'].includes(scope)||scope===this.scope)return;
    const today=this.currentPeriodDate();
    this.scope=scope;this.offset=0;
    const input=this.$('month');input.type=scope==='year'?'number':'month';
    if(scope==='year'){input.min='1900';input.value=today.slice(0,4);}else{input.removeAttribute('min');input.value=today.slice(0,7);}
    for(const button of this.shadowRoot.querySelectorAll('[data-scope]')){const active=button.dataset.scope===scope;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}
    this.updatePeriodNavigation();
    this.load(true);
  }
  currentPeriodDate(){return new Date().toLocaleDateString('sv-SE',{timeZone:this._hass?.config?.time_zone||undefined});}
  currentPeriodValue(){return this.currentPeriodDate().slice(0,this.scope==='year'?4:7);}
  updatePeriodNavigation(){
    const input=this.$('month'),current=this.currentPeriodValue();
    input.max=current;
    if(input.value>current)input.value=current;
    this.$('periodNext').disabled=!input.value||input.value>=current;
    const unit=this.scope==='year'?'해':'달';
    for(const [id,label] of [['periodPrev',`이전 ${unit}`],['periodNext',`다음 ${unit}`]]){this.$(id).setAttribute('aria-label',label);this.$(id).title=label;}
    this.$('periodCurrent').textContent=this.scope==='year'?'올해':'이번 달';
  }
  selectCurrentPeriod(){
    const today=this.currentPeriodDate();
    this.$('month').value=today.slice(0,this.scope==='year'?4:7);
    this.updatePeriodNavigation();
    this.offset=0;this.load(true);
  }
  stepPeriod(direction){
    const range=this.range();if(!range)return;
    const date=new Date(range.from+'T00:00:00Z');
    if(this.scope==='year')date.setUTCFullYear(date.getUTCFullYear()+direction);else date.setUTCMonth(date.getUTCMonth()+direction);
    const year=date.getUTCFullYear();if(year<1||year>9999||(this.scope==='year'&&year<1900))return;
    const value=date.toISOString().slice(0,this.scope==='year'?4:7);
    if(value>this.currentPeriodValue())return;
    this.$('month').value=value;
    this.updatePeriodNavigation();
    this.offset=0;this.load(true);
  }
  range(){
    const value=this.$('month')?.value;
    if(!value||!({month:/^\d{4}-\d{2}$/,year:/^\d{4}$/}[this.scope]).test(value))return null;
    if(value>this.currentPeriodValue())return null;
    const [year,month=1]=value.split('-').map(Number),date=new Date(Date.UTC(year,month-1,1));
    if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1)return null;
    const iso=d=>d.toISOString().slice(0,10),end=new Date(date),previous=new Date(date),previousEnd=new Date(date);
    if(this.scope==='month'){end.setUTCMonth(month,0);previous.setUTCMonth(month-2,1);previousEnd.setUTCDate(0);}
    if(this.scope==='year'){end.setUTCMonth(11,31);previous.setUTCFullYear(year-1);previousEnd.setUTCFullYear(year-1);previousEnd.setUTCMonth(11,31);}
    return {from:iso(date),to:iso(end),previousFrom:iso(previous),previousTo:iso(previousEnd)};
  }
  ledgerFilterKey(){return JSON.stringify([this.recordSort,[...this.recordCategories].sort(),this.placeFilter?.id||'']);}
  recordCategory(record){return record.kind==='trip'?'trip':record.kind==='charge'?'charging':['charging','refueling','maintenance','washing','tuning','accident'].includes(record.category)?record.category:'other';}
  changeLedgerFilters(){this.offset=0;this.updateLedgerFilters();this.load(true);}
  updateLedgerFilters(){
    this.$('ledgerSort').textContent='금액 · '+({time:'시간순',amount_desc:'높은 순',amount_asc:'낮은 순'}[this.recordSort]);
    this.$('ledgerAmountHeader').setAttribute('aria-sort',{time:'none',amount_desc:'descending',amount_asc:'ascending'}[this.recordSort]);
    this.$('ledgerAll').checked=this.recordCategories.size===0;
    this.$('ledgerFilterSummary').textContent=this.recordCategories.size?`${this.recordCategories.size}개 선택`:'전체';
    for(const button of this.shadowRoot.querySelectorAll('[data-ledger-category]'))button.checked=this.recordCategories.has(button.dataset.ledgerCategory);
    let chip=this.$('placeFilterChip');
    if(!this.placeFilter){chip?.remove();return;}
    if(!chip){chip=document.createElement('span');chip.id='placeFilterChip';chip.className='ledger-place-chip';this.$('ledgerFilters').append(chip);}
    const label=document.createElement('span'),kind=document.createElement('span'),value=document.createElement('span'),clear=document.createElement('button');
    label.className='ledger-place-chip-label';value.className='ledger-place-chip-value';kind.textContent='장소';value.textContent=this.placeFilter.name;label.append(kind,value);
    clear.type='button';clear.innerHTML=jIcon('x');clear.setAttribute('aria-label','장소 필터 해제');
    clear.onclick=()=>{this.placeFilter=null;this.offset=0;this.updateLedgerFilters();this.load(true);};
    chip.replaceChildren(label,clear);
  }
  showPlaceRecords(place,name){this.placeFilter={id:place.id,name};this.recordCategories.clear();this.offset=0;this.selectTab(3);this.updateLedgerFilters();this.load(true);}
  recordedDistance(){return this.isCombustion()?(this.data?.odometer_facts?.distance_km??this.data?.totals?.distance_km??null):this.data?.totals?.distance_km??null;}
  isCombustion(){return ['gasoline','diesel','hybrid'].includes(this.entries.find(e=>e.entry_id===this.entry)?.fuel);}
  categoryColor(key){return ['trip','accident','refueling','charging','maintenance','washing','tuning'].includes(key)?`var(--cat-${key})`:'var(--cat-other)';}
  costCategories(totals){
    const result={};for(const [category,cost] of Object.entries(totals?.categories||{})){
      const key=['charging','refueling','maintenance','washing','tuning'].includes(category)?category:'other';
      const target=result[key]||(result[key]={actual_krw:0,estimated_krw:0,effective_krw:0,count:0});
      for(const field of ['actual_krw','estimated_krw','effective_krw','count'])target[field]+=(cost[field]||0);
    }return result;
  }
  renderRecentExpenses(){
    const isCost=record=>record.status==='active'&&record.kind==='expense',expenses=(this.data.recent_records||this.data.records).filter(isCost);
    // 최근 목록 바로 다음에 이어지는 기록이 상세 기록에 이미 있으면 이어서 보여준다.
    if(this.data.recent_records?.length&&this.offset===0&&this.recordSort==='time'&&!this.recordCategories.size&&!this.placeFilter){
      const list=(this.data.records||[]).filter(isCost),at=list.findIndex(r=>r.id===expenses[expenses.length-1]?.id);
      if(at>=0)expenses.push(...list.slice(at+1,at+13));
    }
    const expenseRow=record=>{
      const key=['charging','refueling','maintenance','washing','tuning','accident'].includes(record.category)?record.category:'other',color=this.categoryColor(key),label=categories[record.category]||'기타';
      const place=record.location?.name?.trim()||record.location?.address?.trim()||'',input=record.input||{},imported=Number(String(record.import_source?.fields?.['충전량']??'').replaceAll(',',''));
      const memo=memoText(record),title=record.subcategory||place||memo||label;
      const amount=key==='charging'?[input.billed_charge_kwh,record.billed_charge_kwh,imported,record.battery_charge_kwh].find(v=>Number.isFinite(v)&&v>0):key==='refueling'?Number(input.fuel_liters):null;
      const clock=clockLabel(recordClock(record,this.data?.timezone));
      const meta=[amount>0?`${numeric(amount,1)}${key==='charging'?'kWh':'L'}`:'',title!==place?esc(place):'',record.odometer_km!=null?`${numeric(record.odometer_km,0)}km`:'',title!==memo?esc(memo):''].filter(Boolean).join(' · ');
      return `<div class="recent-expense-row" role="button" tabindex="0" data-recent-record="${esc(record.id)}" aria-label="${esc(title)} 기록 수정"><span class="recent-ico" style="--c:${color}" title="${esc(label)}">${recordTypeIcons[key]||jIcon(key==='tuning'?'bolt':'card')}</span><div class="recent-left"><span class="recent-item-title">${esc(title)}</span>${meta?`<small class="recent-meta">${meta}</small>`:''}<small class="recent-date-sub">${record.accounting_date?esc(dayLabel(record.accounting_date)):'날짜 미확인'}${clock?` ${clock}`:''}</small></div><div class="recent-right"><strong class="recent-amount">${money(record.actual_krw??record.estimated_krw)}</strong>${record.unit_price?`<small>${record.unit_price.approximate?'약 ':''}${numeric(record.unit_price.krw,0)}원/${esc(record.unit_price.unit)}</small>`:''}</div></div>`;
    };
    // 기록이 적은 기간에는 바로 앞 기간의 기록을 구분선 아래에 이어서 보여준다.
    const earlier=expenses.length<8?(this.data.previous?.recent_records||this.data.previous?.records||[]).filter(isCost).slice(0,12-expenses.length):[];
    const range=this.range(),earlierName=this.scope==='year'?`${range.previousFrom.slice(0,4)}년 기록`:`${Number(range.previousFrom.slice(5,7))}월 기록`;
    this.$('recent').innerHTML=(expenses.map(expenseRow).join('')||`<p class="muted note recent-none">${this.scope==='year'?`${range.from.slice(0,4)}년`:`${Number(range.from.slice(5,7))}월`} 지출 기록은 아직 없어요.</p>`)+(earlier.length?`<h3 class="recent-earlier">${earlierName}</h3>${earlier.map(expenseRow).join('')}`:'');
  }
  renderSpendingComparison(){
    if(!this.data)return;
    const previous=this.costCategories(this.data.previous?.totals),current=this.costCategories(this.data.totals),key=this.comparisonCategory;
    const sum=data=>Object.values(data).reduce((total,item)=>total+item.effective_krw,0);
    const oldValue=key?(previous[key]?.effective_krw||0):sum(previous),newValue=key?(current[key]?.effective_krw||0):sum(current),diff=newValue-oldValue;
    const observed=Boolean(this.data.previous?.daily?.length);
    const prevName=this.scope==='year'?'지난해':'지난달';
    this.$('cardTitle').textContent=this.scope==='year'?'지난해 지출과 비교':'지난달 지출과 비교';
    const range=this.range();
    const color=diff>0?'var(--j-red)':diff<0?'var(--j-good)':'var(--j-sub)';
    this.$('targetCard').classList.toggle('is-more',observed&&diff>0);this.$('targetCard').classList.toggle('is-less',observed&&diff<0);
    this.$('trendPill').className='trend-badge '+(observed?(diff>0?'more':diff<0?'less':''): '');
    this.$('trendPill').innerHTML=observed&&oldValue>0?`${diff?jIcon(diff>0?'up':'down'):''}${numeric(Math.abs(diff/oldValue*100),0)}%`:'비교할 기록 없음';
    this.$('spendStatement').innerHTML=observed?`${prevName}에 비해 <span class="domain-tag" style="color:${key?this.categoryColor(key):'var(--j-accent)'}">${esc(key?categories[key]:'전체 지출')}</span>에서<br><span class="amount-highlight">${money(Math.abs(diff))}</span>을 <span style="color:${color}">${diff>0?'더 소비':diff<0?'덜 소비':'동일하게 소비'}</span>했어요.`:`${prevName} 기록이 없어서 아직 비교할 수 없어요.`;
    for(const button of this.$('legendRow').querySelectorAll('[data-cat]')){button.classList.toggle('active',button.dataset.cat===key);button.setAttribute('aria-pressed',String(button.dataset.cat===key));}
    const amounts=data=>Object.fromEntries(Object.entries(data).map(([category,cost])=>[category,cost.effective_krw]));
    this.$('barChartSvg').setAttribute('aria-label',observed?`${this.scope==='year'?'지난해와':'지난달과'} ${this.scope==='year'?'올해':'이번달'}의 지출 비교`:'이전 기간 기록 없음 · 이번달 지출');
    const prevLabel=observed?(this.scope==='year'?range.previousFrom.slice(0,4)+'년':Number(range.previousFrom.slice(5,7))+'월'):'기록 없음';
    const currLabel=this.scope==='year'?range.from.slice(0,4)+'년':Number(range.from.slice(5,7))+'월';
    this.drawStackedChart(amounts(previous),amounts(current),sum(previous),sum(current),sum(current)-sum(previous),prevLabel,currLabel);
  }
  drawStackedChart(prevData, currData, prevTotal, currTotal, diff, prevLabel, currLabel) {
      const svg=this.$('barChartSvg'),hoveredCategory=this.comparisonCategory;
      const CATEGORIES=Object.fromEntries(['charging','refueling','maintenance','washing','tuning','other'].map(key=>[key,{label:categories[key],rawColor:this.categoryColor(key)}]));
      const won=money;
      const box=svg.getBoundingClientRect(),viewH=Math.round(Math.min(420,Math.max(112,box.width>60?280*box.height/box.width:162)));
      svg.setAttribute('viewBox',`20 8 280 ${viewH}`);svg.style.setProperty('--base',`${viewH-17}px`);
      const bottomY = viewH-17;
      const topLimitY = 38;
      const maxDrawHeight = bottomY - topLimitY; // 107px

      const maxVal = Math.max(prevTotal, currTotal, 1000) * 1.18;
      const hPrev = Math.max(8, (prevTotal / maxVal) * maxDrawHeight);
      const hCurr = Math.max(8, (currTotal / maxVal) * maxDrawHeight);
      const yPrev = bottomY - hPrev;
      const yCurr = bottomY - hCurr;

      const xPrev = 82;
      const xCurr = 238;
      const barW = 54;

      const isMore = diff > 0;
      const isLess = diff < 0;
      const known = Boolean(this.data.previous?.daily?.length);
      const trendColor = !known ? 'var(--j-sub)' : isMore ? 'var(--j-red)' : isLess ? 'var(--j-good)' : 'var(--j-sub)';

      function generateSegments(dataObj, totalVal, barX, barHeight, monthKey) {
        let segs = [];
        let currY = bottomY;
        const catKeys = Object.keys(CATEGORIES);

        for (const cat of catKeys) {
          const val = dataObj[cat] || 0;
          if (val <= 0) continue;

          const segH = Math.max(2, (val / totalVal) * barHeight);
          const segY = currY - segH;

          segs.push({
            cat,
            val,
            pct: ((val / totalVal) * 100).toFixed(1),
            x: barX - barW / 2,
            y: segY,
            width: barW,
            height: segH,
            color: CATEGORIES[cat].rawColor,
            label: CATEGORIES[cat].label,
            monthKey
          });

          currY = segY;
        }
        return segs;
      }

      const prevSegs = generateSegments(prevData, prevTotal, xPrev, hPrev, prevLabel);
      const currSegs = generateSegments(currData, currTotal, xCurr, hCurr, currLabel);

      const midX = (xPrev + xCurr) / 2;
      const midY = (yPrev + yCurr) / 2;

      // 연결선이 가파르면 금액을 선 반대쪽으로 비켜 적는다.
      const slope=known?(yCurr-yPrev)/(xCurr-xPrev):0,textW=text=>text.length*8.4,clash=text=>Math.abs(slope)*textW(text)/2>9;
      const currX=slope>0&&clash(won(currTotal))?Math.min(xCurr+textW(won(currTotal))/2+2,298-textW(won(currTotal))/2):xCurr;
      const prevX=slope<0&&clash(won(prevTotal))?Math.max(xPrev-textW(won(prevTotal))/2-2,22+textW(won(prevTotal))/2):xPrev;
      svg.innerHTML = `
        <defs>
          <clipPath id="clipPrev">
            <rect x="${xPrev - barW/2}" y="${yPrev}" width="${barW}" height="${hPrev}" rx="8" />
          </clipPath>
          <clipPath id="clipCurr">
            <rect x="${xCurr - barW/2}" y="${yCurr}" width="${barW}" height="${hCurr}" rx="8" />
          </clipPath>
          <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${trendColor}" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="${trendColor}" stop-opacity="0.0"/>
          </linearGradient>
        </defs>

        <line x1="30" y1="${bottomY}" x2="290" y2="${bottomY}" stroke="var(--j-border)" stroke-width="1.5" stroke-linecap="round"/>
        ${known?`<polygon points="${xPrev},${yPrev} ${xCurr},${yCurr} ${xCurr},${bottomY} ${xPrev},${bottomY}" fill="url(#trendAreaGrad)"/>`:''}

        <!-- 이전 기간 스택 바 -->
        <g clip-path="url(#clipPrev)">
          ${prevSegs.map(s => `
            <rect class="bar-segment ${hoveredCategory === s.cat ? 'highlighted' : ''}"
                  data-cat="${s.cat}" data-val="${s.val}" data-pct="${s.pct}" data-label="${s.label}" data-month="${prevLabel}"
                  x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" fill="${s.color}">
            <title>${esc(s.label)} · ${won(s.val)} (${s.pct}%)</title></rect>
          `).join('')}
        </g>
        <rect x="${xPrev - barW/2}" y="${yPrev}" width="${barW}" height="${hPrev}" rx="8"
              fill="none" stroke="color-mix(in srgb,var(--j-ink) 15%,transparent)" stroke-width="1.2" pointer-events="none"/>

        <!-- 현재 기간 스택 바 -->
        <g clip-path="url(#clipCurr)">
          ${currSegs.map(s => `
            <rect class="bar-segment ${hoveredCategory === s.cat ? 'highlighted' : ''}"
                  data-cat="${s.cat}" data-val="${s.val}" data-pct="${s.pct}" data-label="${s.label}" data-month="${currLabel}"
                  x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" fill="${s.color}">
            <title>${esc(s.label)} · ${won(s.val)} (${s.pct}%)</title></rect>
          `).join('')}
        </g>
        <rect x="${xCurr - barW/2}" y="${yCurr}" width="${barW}" height="${hCurr}" rx="8"
              fill="none" stroke="${trendColor}" stroke-width="1.5" pointer-events="none"/>

        <!-- 추세 연결선 & 마커 -->
        ${known?`<line x1="${xPrev}" y1="${yPrev}" x2="${xCurr}" y2="${yCurr}" stroke="${trendColor}" stroke-width="3" stroke-linecap="round"/>
        `:''}<circle visibility="${known?'visible':'hidden'}" cx="${xPrev}" cy="${yPrev}" r="5" fill="#fff" stroke="var(--j-sub)" stroke-width="2.5"/>
        <circle visibility="${known?'visible':'hidden'}" cx="${xCurr}" cy="${yCurr}" r="6" fill="#fff" stroke="${trendColor}" stroke-width="3"/>

        <!-- 상단 금액 -->
        <text visibility="${known?'visible':'hidden'}" x="${prevX}" y="${yPrev - 11}" text-anchor="middle" fill="var(--j-sub)" font-size="13" font-weight="600">${won(prevTotal)}</text>
        <text x="${currX}" y="${yCurr - 11}" text-anchor="middle" fill="${trendColor}" font-size="14.5" font-weight="750">${won(currTotal)}</text>

        <!-- 연결선 뱃지 -->
        <g visibility="${known?'visible':'hidden'}" transform="translate(${midX}, ${midY - 14})">
          <rect x="-32" y="-11" width="64" height="22" rx="11" fill="var(--j-surface)" stroke="${trendColor}" stroke-width="1.2"/>
          <text x="0" y="4" text-anchor="middle" fill="${trendColor}" font-size="11" font-weight="700">
            ${isMore ? '더 썼어요' : isLess ? '덜 썼어요' : '같아요'}
          </text>
        </g>

        <!-- X축 라벨 -->
        <text x="${xPrev}" y="${bottomY + 22}" text-anchor="middle" fill="var(--j-sub)" font-size="12" font-weight="500">${prevLabel}</text>
        <text x="${xCurr}" y="${bottomY + 22}" text-anchor="middle" fill="var(--j-ink)" font-size="12.5" font-weight="700">${currLabel}</text>
      `;
      svg.onclick=event=>{const segment=event.target.closest('[data-cat]');if(segment){this.comparisonCategory=this.comparisonCategory===segment.dataset.cat?null:segment.dataset.cat;this.renderSpendingComparison();}};
    }

  stat(label,value,note=''){return `<div class="stat"><small>${esc(label)}</small><strong>${value}</strong>${note?`<small>${esc(note)}</small>`:''}</div>`;}
  renderData(){
    const d=this.data,t=d.totals,latest=d.latest||{},ice=this.isCombustion(),fuel=d.fuel_facts?.totals||{},odo=d.odometer_facts;this.renderPlaceStatistics();
    const displayDistance=ice?(odo?.distance_km??t.distance_km):t.distance_km;
    const energyLegend=this.$('legendRow').querySelector('[data-cat="charging"],[data-cat="refueling"]');if(energyLegend){energyLegend.dataset.cat=ice?'refueling':'charging';energyLegend.innerHTML=`<span class="legend-dot" style="background:${this.categoryColor(ice?'refueling':'charging')}"></span>${ice?'주유비':'충전비'}`;}
    this.$('footer').textContent='';
    this.$('message').classList.remove('error');this.$('message').textContent=d.sync_error||(d.status.phase==='complete'?'':'이전 기록을 가져오고 있어요.');
    const monthVal=this.$('month')?.value||new Date().toLocaleDateString('sv-SE').slice(0,7);
    const monthNum=Number(monthVal.slice(5,7));
    const yearNum=monthVal.slice(0,4);
    const todayStr=new Date().toLocaleDateString('sv-SE');
    const isThisMonth=monthVal===todayStr.slice(0,7);
    const isThisYear=yearNum===todayStr.slice(0,4);
    const periodHeadline=this.scope==='year'?`${yearNum}년에는`:`${monthNum}월에는`;
    this.$('headline').innerHTML=`<span class="h-phrase">${periodHeadline}</span><br><span class="h-phrase">${numeric(displayDistance)}km를 달리고,</span><br><span class="h-phrase"><span class="accent">${money(t.total_cost_krw)}</span>을 소비했어요.</span>`;

    const effLabel=this.scope==='year'?(isThisYear?'올해 전비':`${yearNum}년 전비`):(isThisMonth?'이번달 전비':`${monthNum}월 전비`);
    const chargeLabel=this.scope==='year'?(isThisYear?'올해 충전량':`${yearNum}년 충전량`):(isThisMonth?'이번달 충전량':`${monthNum}월 충전량`);

    const chargeKwhStr=(Number.isFinite(t.battery_charge_kwh)&&t.battery_charge_kwh>0)
      ?`${numeric(t.battery_charge_kwh)}<span class="stat-unit">kWh</span>`
      :`<span class="stat-empty">기록 없음</span>`;

    const effStr=(Number.isFinite(t.efficiency_km_kwh)&&t.efficiency_km_kwh>0)
      ?`${numeric(t.efficiency_km_kwh)}<span class="stat-unit">km/kWh</span>`
      :`<span class="stat-empty">기록 없음</span>`;

    const rateCost=t.charge_rate_krw??t.charge_effective_krw;
    const avgRate=(Number.isFinite(t.battery_charge_kwh)&&t.battery_charge_kwh>0&&Number.isFinite(rateCost)&&rateCost>0)
      ?`${numeric(Math.round(rateCost/t.battery_charge_kwh),0)}<span class="stat-unit">원</span>`
      :`<span class="stat-empty">기록 없음</span>`;

    this.$('briefStats').innerHTML=ice?this.stat('주유량',fuel.fuel_liters==null?'<span class="stat-empty">기록 없음</span>':`${numeric(fuel.fuel_liters)}<span class="stat-unit">L</span>`)+this.stat('주유 횟수',`${numeric(fuel.fuel_count,0)}<span class="stat-unit">회</span>`)+this.stat('L당 평균 주유금액',fuel.fuel_price_krw_l==null?'<span class="stat-empty">기록 없음</span>':`${numeric(fuel.fuel_price_krw_l,0)}<span class="stat-unit">원</span>`):
      this.stat(chargeLabel,chargeKwhStr)+
      this.stat(effLabel,effStr)+
      this.stat('kWh당 평균 충전요금',avgRate);

    if(this.$('stateStats')){
      const state=this.stat('배터리 SOC',numeric(Number.isFinite(latest.soc_percent)?Math.round(Math.max(0,Math.min(100,latest.soc_percent))):null,0)+'%')+this.stat('주행가능거리',numeric(latest.range_km??latest.estimated_range_km)+' km')+this.stat('차량 상태',latest.driving||latest.onroad?'주행 중':latest.charging?'충전 중':'마지막 수신 상태');
      this.$('stateStats').innerHTML=state+this.stat('도어 잠금',latest.doors_locked===true?'잠겨 있어요':latest.doors_locked===false?'열려 있어요':'미확인')+this.stat('계기판 누적거리',numeric(latest.odometer_km)+' km')+this.stat('외기 온도',numeric(latest.outside_temp_c)+' °C');
      if(this.$('stateNote'))this.$('stateNote').textContent=`마지막 수신 ${latest.last_received||latest.measured_at||'미확인'} · 실시간 카드와 같은 HA 최신 기록을 사용해요. 수신 공백 동안 값은 새 측정이 아니에요.`;
    }
    const amounts=Object.entries(this.costCategories(t)).filter(([,v])=>v.effective_krw>0);
    const colors=amounts.map(([key])=>this.categoryColor(key));
    const total=amounts.reduce((sum,[,v])=>sum+v.effective_krw,0);let offset=0;
    const catRows=amounts.map(([k,v],i)=>{
      const count=v.count||(this.data.records||[]).filter(r=>r.kind==='expense'&&r.status==='active'&&this.recordCategory(r)===k).length;
      const isLast=i===amounts.length-1;
      return `<div class="list-row cost-row${isLast?' cost-row-last':''}"><div class="cost-cat-wrap"><span class="cost-cat-name"><span class="cost-dot" style="background:${colors[i]}"></span>${esc(categories[k]||k)}</span><span class="cost-cat-count">${count}건</span></div><strong class="cost-amount">${money(v.effective_krw)}</strong></div>`;
    }).join('');
    const totalRow=amounts.length?`<div class="list-row cost-total-row"><div class="cost-cat-wrap"><span class="cost-total-name">전체</span></div><strong class="cost-total-amount">${money(total)}</strong></div>`:'';
    const before=amounts.length?[]:Object.entries(this.costCategories(d.previous?.totals)).filter(([,v])=>v.effective_krw>0).sort((a,b)=>b[1].effective_krw-a[1].effective_krw);
    const beforeRows=before.map(([k,v])=>`<div class="list-row cost-row"><div class="cost-cat-wrap"><span class="cost-cat-name"><span class="cost-dot" style="background:${this.categoryColor(k)}"></span>${esc(categories[k]||k)}</span>${v.count?`<span class="cost-cat-count">${v.count}건</span>`:''}</div><strong class="cost-amount">${money(v.effective_krw)}</strong></div>`).join('');
    this.$('donutPanel').classList.toggle('is-before',before.length>0);
    this.$('costs').innerHTML=(catRows+totalRow)||(before.length?`<p class="cost-before">${this.scope==='year'?'지난해':'지난달'}에는 이렇게 썼어요.</p>${beforeRows}`:'<p class="note">지출 기록이 아직 없어요.</p>');
    const donutLabel=this.scope==='year'?(isThisYear?'올해 지출':`${yearNum}년 지출`):(isThisMonth?'이번 달 지출':`${monthNum}월 지출`);
    const manwonVal=Math.round(total/10000);
    const manwonText=`${numeric(manwonVal,0)}만원`;
    this.$('donut').innerHTML=`<title>${donutLabel} ${money(total)} (${manwonText})</title><circle cx="80" cy="80" r="59" fill="none" stroke="var(--j-raised)" stroke-width="19"/>`+[...amounts].sort((a,b)=>a[1].effective_krw-b[1].effective_krw).map(([key,value])=>{
      const color=this.categoryColor(key);
      const fraction=value.effective_krw/total;
      const start=offset;offset+=fraction;
      // Filled annular sectors have radial boundaries; dashed thick circles overlap at joins.
      const point=(radius,turn)=>{const angle=turn*2*Math.PI-Math.PI/2;return `${80+radius*Math.cos(angle)} ${80+radius*Math.sin(angle)}`;};
      const title=`<title>${esc(categories[key])} ${money(value.effective_krw)}</title>`;
      if(fraction>=1)return `<circle cx="80" cy="80" r="59" fill="none" stroke="${color}" stroke-width="19">${title}</circle>`;
      const large=fraction>0.5?1:0,outer=68.5,inner=49.5;
      return `<path fill="${color}" d="M ${point(outer,start)} A ${outer} ${outer} 0 ${large} 1 ${point(outer,offset)} L ${point(inner,offset)} A ${inner} ${inner} 0 ${large} 0 ${point(inner,start)} Z">${title}</path>`;
    }).join('')+`<text x="80" y="74" text-anchor="middle" fill="var(--j-sub)" font-size="13" font-weight="600" letter-spacing="-0.2">${donutLabel}</text><text x="80" y="96" text-anchor="middle" fill="var(--j-ink)" font-size="${Math.min(19,82/(manwonText.length*0.7)).toFixed(1)}" font-weight="850" letter-spacing="-0.5">${manwonText}</text>`;
    this.renderRecentExpenses();
    this.renderSpendingComparison();
    this.updateLedgerFilters();
    const manualVehicle=this.entries.find(e=>e.entry_id===this.entry)?.linked===false;
    const visibleRecords=d.records.filter(r=>(r.kind==='expense'||(r.kind==='trip'&&(r.origin==='manual'||(d.vehicle_options?.ledger_trip_sources||[]).includes(r.quality?.source))))&&(!this.recordCategories.size||this.recordCategories.has(this.recordCategory(r))));
    if(this.recordSort!=='time')visibleRecords.sort((a,b)=>{const av=a.actual_krw??a.estimated_krw,bv=b.actual_krw??b.estimated_krw;return av==null?(bv==null?0:1):bv==null?-1:(av-bv)*(this.recordSort==='amount_desc'?-1:1);});
    this.$('records').innerHTML=visibleRecords.map(r=>{
      const hasPhotos=r.status==='active'&&r.attachments?.length>0;
      const photoBtn=hasPhotos?`<button class="btn-table-action btn-photo" data-record="${r.id}" data-action="photos">사진 ${r.attachments.length}장</button>`:'';
      let actionButtons='';
      if(r.kind==='expense'||r.origin==='manual'){
        if(r.status==='deleted'){
          actionButtons=`${photoBtn}<button class="btn-table-action" data-record="${r.id}" data-action="restore">복원</button><button class="btn-table-action btn-record-purge" data-record="${r.id}" data-action="purge">영구 삭제</button>`;
        }else{
          actionButtons=`${photoBtn}<button class="btn-table-action" data-record="${r.id}" data-action="edit">수정</button><button class="btn-table-action" data-record="${r.id}" data-action="delete">삭제</button>`;
        }
      }else{
        actionButtons=hasPhotos?photoBtn:'';
      }

      const placeName=r.location?.name?.trim()||r.location?.address?.trim()||'';
      let mainTitle='',subTitle='',addressLine='',mainIsPlace=!r.subcategory&&!!placeName,subIsPlace=!!r.subcategory&&!!placeName,chargePlace=false;
      if(r.kind==='expense'&&r.category==='charging'){
        // Charging rows: place name, its address, then charged energy · odometer.
        const imported=Number(String(r.import_source?.fields?.['충전량']??'').replaceAll(',',''));
        const kwh=[r.input?.billed_charge_kwh,r.billed_charge_kwh,imported,r.battery_charge_kwh].find(v=>Number.isFinite(v)&&v>0);
        const meta=[r.subcategory?esc(r.subcategory):'',kwh!=null?`${kwh.toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1})}kWh`:'',r.odometer_km!=null?`<span class="ledger-odometer">${numeric(r.odometer_km,0)}km</span>`:''].filter(Boolean).join(' · ');
        const address=r.location?.address?.trim()||'';
        mainIsPlace=chargePlace=!!placeName;subIsPlace=false;
        if(placeName){mainTitle=esc(placeName);if(address&&address!==placeName)addressLine=esc(address);subTitle=meta;}
        else{mainTitle='충전소 정보 없음';subTitle=meta;}
      }else if(r.subcategory){
        const rtags=(Array.isArray(r.input?.consumable_tags)?r.input.consumable_tags:[]).map(id=>this.maintenanceLabel(id)).filter(Boolean);
        mainTitle=esc(r.subcategory)+(rtags.length?`<span class="con-ledger-tags">${rtags.map(t=>`<span class="con-ledger-tag">${esc(t)}</span>`).join('')}</span>`:'');
        const subParts=[];
        if(placeName)subParts.push(esc(placeName));
        if(r.odometer_km!=null&&r.kind!=='trip')subParts.push(`<span class="ledger-odometer">${numeric(r.odometer_km,0)}km</span>`);
        subTitle=subParts.join(' · ');
      }else if(placeName){
        mainTitle=esc(placeName);
        if(r.odometer_km!=null&&r.kind!=='trip')subTitle=`<span class="ledger-odometer">${numeric(r.odometer_km,0)}km</span>`;
      }else if(r.odometer_km!=null&&r.kind!=='trip'){
        mainTitle=`<span class="ledger-odometer">${numeric(r.odometer_km,0)}km</span>`;
      }
      const pillHtml=`<div class="ledger-pill-wrap"><span class="cat-highlight-pill" style="color:${this.categoryColor(this.recordCategory(r))};background:color-mix(in srgb,${this.categoryColor(this.recordCategory(r))} 14%,transparent);border:0">${esc(categories[this.recordCategory(r)]||kindNames[r.kind])}</span></div>`;
      const memoHtml=`<div class="memo-cell-wrap"><div class="memo-text-col">${pillHtml}${mainTitle?`<span class="ledger-main-title ${mainIsPlace?'ledger-place-name':''}${chargePlace?' ledger-charge-place':''}">${mainTitle}</span>`:''}${addressLine?`<span class="ledger-place-address">${addressLine}</span>`:''}${subTitle?`<span class="ledger-sub-title ${subIsPlace?'ledger-place-name':''}">${subTitle}</span>`:''}${memoText(r)?`<small class="memo-desc">${esc(memoText(r))}</small>`:''}${r.duplicate_candidates?.length?'<small class="error">같은 날 자동 기록이 있어요. 중복 여부를 확인해 주세요.</small>':''}</div>${hasPhotos?`<button class="memo-thumb-btn" type="button" data-record="${r.id}" data-action="photos" aria-label="사진 보기 (${r.attachments.length}장)"><div class="thumb-box" data-thumb-record="${r.id}"><span class="thumb-spinner">${jIcon('camera')}</span></div>${r.attachments.length>1?`<span class="thumb-badge">+${r.attachments.length}</span>`:''}</button>`:''}</div>`;

      const clock=clockLabel(recordClock(r,d.timezone));
      return `<tr${r.status==='deleted'?' class="is-deleted"':''}><td><b class="ledger-day">${esc(dayLabel(recordDay(r,d.timezone)))}</b>${clock?`<span class="ledger-time">${clock}</span>`:''}<small>${r.import_source?'마이클 이관':r.origin==='manual'?'직접 기록':'자동 기록'}${r.status==='excluded'?' · 제외됨':''}</small></td><td>${memoHtml}</td><td class="ledger-amount-col">${r.kind==='trip'&&r.odometer_km!=null?`<span class="ledger-odometer">${numeric(r.odometer_km,1)}km</span><small class="ledger-unit-price">누적</small>`:money(r.actual_krw??r.estimated_krw)}${r.unit_price?`<small class="ledger-unit-price">${r.unit_price.approximate?'약 ':''}${numeric(r.unit_price.krw,0)}원/${esc(r.unit_price.unit)}</small>`:''}</td><td>${actionButtons}</td></tr>`;
    }).join('')||'<tr><td colspan="4">이 기간의 기록이 없어요. 누락 기록을 직접 남겨 보세요.</td></tr>';
    this.$('previous').disabled=this.offset===0;this.$('next').disabled=!d.has_more;this.$('pageLabel').textContent=visibleRecords.length?`${this.offset+1}~${this.offset+visibleRecords.length}번째 기록`:'표시할 기록이 없어요.';
    if(!this.recordFiltersSupported)this.$('pageLabel').textContent+=' · 전체 기간 필터 적용을 위해 HA 재시작이 필요해요.';
    const comparisonKey=JSON.stringify([this.entry,this.$('month').value,this.scope]);
    if(this.savingsKey!==comparisonKey){this.savingsKey=comparisonKey;this.compareAdjusted=false;this.manualCompareDistance=false;this.$('fuel').value=d.comparison?.fuel||'gasoline';this.$('economy').value=d.comparison?.economy_km_l||15;this.$('compareDistance').max=Math.max(5000,this.recordedDistance()||0);this.$('compareDistance').value=this.recordedDistance()??0;this.useAveragePrice();}
    if(!this.compareAdjusted){this.$('compareDistance').value=this.recordedDistance()??0;this.useAveragePrice();}
    this.renderSavings();
    this.renderTrendsDashboard();
    this.loadThumbnails();
  }
  selectedFuelPrice(fuel=this.$('fuel').value){
    const defaults={gasoline:'sensor.average_gasoline',premium:'sensor.average_premium_gasoline',diesel:'sensor.average_diesel'};
    let configured={};try{configured=JSON.parse(this.data?.comparison?.sensor_entities_json||'{}');}catch{}
    const entity=configured[fuel]||this.data?.fuel_sensors?.[fuel]||defaults[fuel],sensor=this._hass?.states?.[entity],unit=sensor?.attributes?.unit_of_measurement;
    const valid=['원/L','KRW/L','원/ℓ'].includes(unit)||(unit==='원'&&this.data?.fuel_sensors?.[fuel]===entity);
    const value=sensor&&valid?Number(sensor.state):null;
    const fallback=this.data?.comparison?.fuel===fuel?this.data?.fuel_price?.price:null;
    return {entity,price:Number.isFinite(value)&&value>0?value:(Number.isFinite(fallback)&&fallback>0?fallback:null)};
  }
  useAveragePrice(){const current=this.selectedFuelPrice();this.averageMissing=current.price==null;if(current.price!=null){this.$('comparePrice').max=Math.max(5000,Math.ceil(current.price));this.$('comparePrice').value=current.price;}this.priceManual=false;}
  renderSavings(){
    const fmt=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:1});

    if(!this.data)return;
    if(!this.$('distanceChoices')){

     const slider=this.$('compareDistance');slider.type='hidden';
     const choices=document.createElement('div');choices.id='distanceChoices';choices.className='distance-choices';
     const recorded=this.$('recordedDistance');choices.append(recorded);
     for(const n of [1000,5000,10000,100000]){const btn=document.createElement('button');btn.type='button';btn.className='compact';btn.dataset.distance=String(n);btn.textContent=fmt(n)+'km';choices.append(btn);btn.onclick=()=>{this.manualCompareDistance=false;this.compareAdjusted=true;slider.value=n;this.renderSavings();};}
     const custom=document.createElement('button');custom.id='customDistance';custom.type='button';custom.className='compact';custom.textContent='직접 입력';choices.append(custom);
     slider.after(choices);
     const manual=document.createElement('div');manual.className='manual-distance';manual.id='manualDistance';manual.hidden=true;manual.innerHTML='<input id="distanceInput" type="text" inputmode="decimal" aria-label="직접 입력 주행거리" placeholder="예: 12,345.6"><span>km</span><button type="button" class="compact" id="applyDistance">적용</button>';choices.after(manual);
     const apply=()=>{const input=this.$('distanceInput');const text=input.value.replaceAll(',','').trim();const value=Number(text);if(!text||!Number.isFinite(value)||value<0){input.setCustomValidity('0 이상의 주행거리를 입력해 주세요.');input.reportValidity();return;}input.setCustomValidity('');this.compareAdjusted=true;slider.value=value;input.value=fmt(value);this.renderSavings();};
     this.$('applyDistance').onclick=apply;
     this.$('distanceInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply();}};
     this.$('distanceInput').oninput=e=>{e.target.setCustomValidity('');const pos=e.target.selectionStart;const prefix=e.target.value.slice(0,pos).replaceAll(',','').length;const raw=e.target.value.replaceAll(',','');if(!/^\d*(\.\d*)?$/.test(raw))return;const [whole,decimal]=raw.split('.');e.target.value=whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(decimal!==undefined?'.'+decimal:'');let seen=0,cursor=0;while(cursor<e.target.value.length&&seen<prefix){if(e.target.value[cursor]!==',')seen++;cursor++;}e.target.setSelectionRange(cursor,cursor);};
     custom.onclick=()=>{this.manualCompareDistance=true;manual.hidden=false;this.$('distanceInput').value=fmt(slider.value);this.renderSavings();this.$('distanceInput').focus();};
     recorded.onclick=()=>{this.manualCompareDistance=false;this.compareAdjusted=true;slider.value=this.recordedDistance()??0;this.renderSavings();};
     const result=document.createElement('div');result.className='savings-result';this.$('saving').before(result);
     const line=document.createElement('p');line.id='comparisonContext';result.append(line,this.$('saving'));
    }
    this.renderSavingsValues();
    const costNote=this.$('compareDetail').querySelector('.note');
    if(costNote&&!/필요한 값/.test(costNote.textContent))costNote.textContent='유류비만 비교한 금액이며, 전체 차량 유지비는 포함하지 않아요.';
    this.shadowRoot.querySelector('.savings-hero h2').textContent='같은 거리를 다른 차로 달렸다면요.';
    const fuel={gasoline:'휘발유',premium:'고급유',diesel:'경유'}[this.$('fuel').value];
    this.$('comparisonContext').textContent=`연비 ${fmt(this.$('economy').value)}km/L인 ${fuel} 차량으로 달렸다면`;
    for(const [id,unit] of [['comparePrice','원/L'],['economy','km/L']]){
     const slider=this.$(id);let limits=this.$(id+'Limits');
     if(!limits){limits=document.createElement('div');limits.id=id+'Limits';limits.className='slider-limits';limits.setAttribute('aria-hidden','true');limits.innerHTML='<span></span><span></span>';slider.before(limits);}
     limits.firstElementChild.textContent=fmt(slider.min)+unit;
     limits.lastElementChild.textContent=fmt(slider.max)+unit;
    }
    // Highlight fuel name and won amount; other controls highlight numbers only.
    for(const id of ['distanceValue','priceValue','economyValue']){
     const el=this.$(id);const text=el.textContent;
     el.replaceChildren();let cursor=0;
     const highlights=id==='priceValue'?/휘발유|고급유|경유|\d[\d,]*(?:\.\d+)?원/g:/\d[\d,]*(?:\.\d+)?/g;
     for(const match of text.matchAll(highlights)){
      el.append(document.createTextNode(text.slice(cursor,match.index)));
      const number=document.createElement('span');number.className='selected-number';number.textContent=match[0];el.append(number);cursor=match.index+match[0].length;
     }
     el.append(document.createTextNode(text.slice(cursor)));
    }
    const distance=Number(this.$('compareDistance').value);
    this.$('manualDistance').hidden=!this.manualCompareDistance;
    this.$('recordedDistance').setAttribute('aria-pressed',String(!this.manualCompareDistance&&distance===this.recordedDistance()));
    for(const btn of this.$('distanceChoices').querySelectorAll('[data-distance]'))btn.setAttribute('aria-pressed',String(!this.manualCompareDistance&&distance!==this.recordedDistance()&&Number(btn.dataset.distance)===distance));
    this.$('customDistance').setAttribute('aria-pressed',String(!!this.manualCompareDistance));
  }
  renderSavingsValues(){
    if(!this.data)return;const t=this.data.totals||{},distance=Number(this.$('compareDistance').value),economy=Number(this.$('economy').value),fuel=this.$('fuel').value,labels={gasoline:'휘발유',premium:'고급유',diesel:'경유'};
    const average=this.selectedFuelPrice();const price=Number(this.$('comparePrice').value),priceKnown=!this.averageMissing||this.compareAdjusted&&this.shadowRoot.activeElement===this.$('comparePrice');
    if(this.shadowRoot.activeElement===this.$('comparePrice')){this.averageMissing=false;this.priceManual=true;}
    const title=this.entries.find(e=>e.entry_id===this.entry)?.title||'선택 차량';
    this.$('compareBasis').textContent=`${this.$('month').value.replace(/^(\d{4})-?0?(\d*)$/,(_,y,m)=>y+'년'+(m?' '+m+'월':''))} · ${title} · ${numeric(distance)}km 기준`;
    this.$('distanceValue').textContent=numeric(distance)+'km';this.$('distanceStatus').textContent=distance===this.recordedDistance()?'선택 기간에 기록된 주행거리':'직접 조정한 거리';
    this.$('priceValue').textContent=labels[fuel]+' 유가 '+(priceKnown?money(price)+'/L':'미확인');this.$('priceStatus').textContent=this.averageMissing?'전국 평균 유가 센서를 확인해 주세요.':this.priceManual?'직접 조정한 유가':'전국 평균 기준';
    this.$('fuelConnections').innerHTML=Object.entries(labels).map(([key,label])=>{const item=this.selectedFuelPrice(key);return `<div class="fuel-connection-row"><div><b>${label}</b><small>${item.price!=null?'연결됨 · '+money(item.price)+'/L':'연결 확인 필요'}</small></div><button class="compact" type="button" data-edit-fuel="${key}">수정</button></div>`;}).join('');
    this.$('averagePrice').disabled=average.price==null;this.$('economyValue').textContent=numeric(economy)+'km/L';
    for(const b of this.shadowRoot.querySelectorAll('[data-compare-fuel]')){b.classList.toggle('active',b.dataset.compareFuel===fuel);b.setAttribute('aria-pressed',String(b.dataset.compareFuel===fuel));}
    if(this.isCombustion()){
      const basisDistance=this.recordedDistance(),cost=this.data.fuel_facts?.totals?.fuel_cost_krw;
      if(!priceKnown||!(economy>0)||!(basisDistance>0)||cost==null||!(this.data.fuel_facts?.totals?.fuel_count>0)){this.$('saving').textContent='아직 비교할 수 없어요';this.$('compareDetail').innerHTML=`<p class="note">필요한 값: ${[!priceKnown&&labels[fuel]+' 유가',!(basisDistance>0)&&'주행거리',(cost==null||!(this.data.fuel_facts?.totals?.fuel_count>0))&&'주유 기록'].filter(Boolean).join(', ')}</p>`;return;}
      const current=distance*cost/basisDistance,other=distance/economy*price,diff=other-current,max=Math.max(1,current,other);
      this.$('saving').textContent=money(Math.abs(diff))+(diff>=0?' 더 들어요':' 덜 들어요');
      this.$('compareDetail').innerHTML='<p class="note">주유 지출 기준 추정 · 실제 연비 계산이 아니며 주유·주행 기간 차이로 오차가 있어요.</p>'+[[title,current,'mint'],['비교 차량',other,'orange']].map(([label,value,color])=>`<div class="row spaced"><span>${esc(label)}</span><b class="${color}">${money(value)}</b></div><div class="cost-bar ${color}"><span style="width:${value/max*100}%"></span></div>`).join('');return;
    }
    const kwh=t.billed_charge_kwh||t.battery_charge_kwh,rateCost=t.charge_rate_krw??t.charge_effective_krw,rate=kwh>0&&rateCost!=null?rateCost/kwh:null,eff=t.efficiency_km_kwh;
    if(!priceKnown||rate==null||!(eff>0)||t.distance_km==null){this.$('saving').textContent='아직 비교할 수 없어요';this.$('compareDetail').innerHTML=`<p class="note">필요한 값: ${[!priceKnown&&labels[fuel]+' 유가',t.distance_km==null&&'주행거리',!(eff>0)&&'전비',rate==null&&'충전 기록'].filter(Boolean).join(', ')}</p>`;return;}
    const ev=distance/eff*rate,ice=distance/economy*price,diff=ice-ev,max=Math.max(1,ev,ice);
    this.$('saving').textContent=money(Math.abs(diff))+(diff>=0?' 더 들어요':' 덜 들어요');
    this.$('compareDetail').innerHTML=[[title,ev,'mint'],['비교 차량',ice,'orange']].map(([label,value,color])=>`<div class="row spaced"><span>${esc(label)}</span><b class="${color}">${money(value)}</b></div><div class="cost-bar ${color}"><span style="width:${value/max*100}%"></span></div>`).join('');
  }
  renderTrendsDashboard(){
    const changingContainer=this.$('changingTrendsGrid');
    const stableContainer=this.$('stableTrendsGrid');
    if(!changingContainer||!stableContainer||!this.data)return;
    // Bars are re-rendered; drop the old hover target and cached period records.
    this.hideTrendTip();this.trendMetrics=new Map();this.trendTipCache?.clear();

    const daily=this.data.daily||[];
    const prevDaily=this.data.previous?.daily||[];
    const totals=this.data.totals||{};
    const prevTotals=this.data.previous?.totals||{};
    const isYear=this.scope==='year';
    const monthVal=this.$('month')?.value||new Date().toLocaleDateString('sv-SE').slice(0,7);
    const yearStr=monthVal.slice(0,4);
    const monthNum=Number(monthVal.slice(5,7));
    const periodName=isYear?`${yearStr}년`:`${monthNum}월`;
    const prevPeriodName=isYear?'지난해':'지난달';

    if(daily.length===0){
      changingContainer.classList.remove('single-item');
      changingContainer.innerHTML='<div class="trends-empty-pill" style="grid-column: 1 / -1;">이 기간에 기록된 주행 및 충전 데이터가 아직 없어요.</div>';
      stableContainer.innerHTML='';
      this.updateTrendCounts();
      return;
    }

    let numBins=16;
    let daysInMonth=31;
    if(!isYear){
      const yr=Number(yearStr),mo=monthNum;
      daysInMonth=new Date(yr,mo,0).getDate();
      numBins=Math.ceil(daysInMonth/2);
    }else{
      numBins=12;
    }

    // Only distance with measured SOC divides SOC use; older summaries lack the field.
    const socDistance=row=>row.quality?.soc_distance_km!==undefined?row.quality.soc_distance_km:(row.drive_soc_used_pp!=null?row.distance_km:null);
    const socDistanceTotal=rows=>rows.reduce((sum,row)=>{const km=socDistance(row);return km==null?sum:(sum||0)+km;},null);
    const bins=Array.from({length:numBins},()=>({
      distance_km:0,energy_distance_km:0,drive_energy_kwh:0,
      battery_charge_kwh:0,billed_charge_kwh:0,charge_effective_krw:0,charge_rate_krw:0,
      drive_soc_used_pp:0,soc_distance_km:0,slow_count:0,fast_count:0,unknown_count:0,day_count:0
    }));

    for(const row of daily){
      const dayStr=row.day;
      let binIdx=0;
      if(!isYear){
        const d=Number(dayStr.slice(8,10));
        binIdx=Math.min(numBins-1,Math.floor((d-1)/2));
      }else{
        const m=Number(dayStr.slice(5,7));
        binIdx=Math.min(11,m-1);
      }
      const b=bins[binIdx];
      b.distance_km+=row.distance_km||0;
      b.energy_distance_km+=row.energy_distance_km||0;
      b.drive_energy_kwh+=row.drive_energy_kwh||0;
      b.battery_charge_kwh+=row.battery_charge_kwh||0;
      b.billed_charge_kwh+=row.billed_charge_kwh||0;
      b.charge_effective_krw+=row.charge_effective_krw||0;
      b.charge_rate_krw+=(Object.hasOwn(row,'charge_rate_krw')?row.charge_rate_krw:row.charge_effective_krw)||0;
      b.drive_soc_used_pp+=row.drive_soc_used_pp||0;
      b.soc_distance_km+=socDistance(row)||0;
      b.slow_count+=row.slow_count||0;
      b.fast_count+=row.fast_count||0;
      b.unknown_count+=row.unknown_count||0;
      b.day_count++;
    }

    const currEff=totals.efficiency_km_kwh!=null&&totals.efficiency_km_kwh>0?+totals.efficiency_km_kwh.toFixed(1):(totals.drive_energy_kwh?+(totals.energy_distance_km/totals.drive_energy_kwh).toFixed(1):null);
    const pastEff=prevTotals.efficiency_km_kwh!=null&&prevTotals.efficiency_km_kwh>0?+prevTotals.efficiency_km_kwh.toFixed(1):(prevTotals.drive_energy_kwh?+(prevTotals.energy_distance_km/prevTotals.drive_energy_kwh).toFixed(1):null);
    const effBars=bins.map(b=>b.drive_energy_kwh>0?+(b.energy_distance_km/b.drive_energy_kwh).toFixed(1):0);

    const observedDays=(rows,key)=>Math.max(1,rows.filter(r=>r[key]!=null).length);
    const currDist=daily.length&&totals.distance_km!=null?+totals.distance_km.toFixed(1):null;
    const prevDist=prevDaily.length&&prevTotals.distance_km!=null?+prevTotals.distance_km.toFixed(1):null;
    const distBars=bins.map(b=>b.day_count?+b.distance_km.toFixed(1):null);

    const currCharge=totals.battery_charge_kwh!=null?+(totals.battery_charge_kwh/observedDays(daily,'battery_charge_kwh')).toFixed(1):null;
    const prevCharge=prevTotals.battery_charge_kwh!=null?+(prevTotals.battery_charge_kwh/observedDays(prevDaily,'battery_charge_kwh')).toFixed(1):null;
    const chargeBars=bins.map(b=>+(b.battery_charge_kwh/Math.max(1,b.day_count)).toFixed(1));

    const currChargeKwhTotal=totals.billed_charge_kwh||totals.battery_charge_kwh||0;
    const rateOf=x=>x.charge_rate_krw??x.charge_effective_krw;
    const currRate=(rateOf(totals)&&currChargeKwhTotal>0)?Math.round(rateOf(totals)/currChargeKwhTotal):null;
    const prevChargeKwhTotal=prevTotals.billed_charge_kwh||prevTotals.battery_charge_kwh||0;
    const prevRate=(rateOf(prevTotals)&&prevChargeKwhTotal>0)?Math.round(rateOf(prevTotals)/prevChargeKwhTotal):null;
    const rateBars=bins.map(b=>{const kwh=b.billed_charge_kwh||b.battery_charge_kwh||0;return (b.charge_rate_krw&&kwh>0)?Math.round(b.charge_rate_krw/kwh):0;});

    const currDriveSoc=totals.drive_soc_used_pp!=null?+(totals.drive_soc_used_pp/observedDays(daily,'drive_soc_used_pp')).toFixed(1):null;
    const prevDriveSoc=prevTotals.drive_soc_used_pp!=null?+(prevTotals.drive_soc_used_pp/observedDays(prevDaily,'drive_soc_used_pp')).toFixed(1):null;
    const driveSocBars=bins.map(b=>+(b.drive_soc_used_pp/Math.max(1,b.day_count)).toFixed(1));

    const currSlowFast=(totals.slow_count||0)+(totals.fast_count||0);
    const currFastRatio=currSlowFast>0?Math.round(((totals.fast_count||0)/currSlowFast)*100):null;
    const prevSlowFast=(prevTotals.slow_count||0)+(prevTotals.fast_count||0);
    const prevFastRatio=prevSlowFast>0?Math.round(((prevTotals.fast_count||0)/prevSlowFast)*100):null;
    const fastRatioBars=bins.map(b=>{const tot=(b.slow_count||0)+(b.fast_count||0);return tot>0?Math.round((b.fast_count/tot)*100):0;});

    const createMetric=(id,name,icon,color,unit,currVal,pastVal,bars,options={})=>{
      const hasCurrent=currVal!=null&&Number.isFinite(currVal)&&currVal>=0;
      const hasPast=pastVal!=null&&Number.isFinite(pastVal)&&pastVal>=0;
      let isChanging=false;
      let trendStatus='consistent';
      let headline=`${periodName} 동안 일관된 추세`;
      let subDesc='현재 관측된 패턴을 안정적으로 유지하고 있어요.';
      let changeText='';

      if(hasCurrent&&hasPast){
        const diff=currVal-pastVal;
        const diffPct=pastVal>0?(diff/pastVal)*100:(currVal>0?100:0);
        if(Math.abs(diffPct)>=5.0){
          isChanging=true;
          const changeValue=isWonUnit(unit)?Math.round(Math.abs(diff)):Number(Math.abs(diff).toFixed(1));
          // A difference between two percentages is percentage points, not a ratio.
          changeText=`${changeValue.toLocaleString('ko-KR')}${unit==='%'?'%p':unit} ${diff>0?'증가':'감소'}`;
          const pastText=`${trendValue(pastVal,unit)}${unit==='%'?'':' '}${unit}`;
          if(diff>0){
            trendStatus='up';
            headline=`${periodName} 동안 증가 추세`;
            subDesc=`${prevPeriodName} 평균 ${pastText} 대비 ${changeText}했어요.`;
          }else{
            trendStatus='down';
            headline=`${periodName} 동안 감소 추세`;
            subDesc=`${prevPeriodName} 평균 ${pastText} 대비 ${changeText}했어요.`;
          }
        }else{
          trendStatus='consistent';
          headline=`${periodName} 동안 일관된 추세`;
          subDesc=`${prevPeriodName}${prevPeriodName==='지난해'?'와':'과'} 비슷한 일관된 추세예요.`;
        }
      }else if(hasCurrent){
        headline='이전 기간 비교 데이터 수집 중';
        subDesc='현재 기록을 표시하고 있어요.';
      }else{
        headline='데이터 수집 중';
        subDesc='이 지표를 계산할 기록이 아직 없어요.';
      }

      if(options.total){
        subDesc=subDesc.replace(' 평균 ',' 합계 ');
      }

      return {
        id,name,icon,color,unit,isChanging,trendStatus,headline,subDesc,changeText,
        pastAvg:hasPast?pastVal:null,avg:hasCurrent?currVal:null,
        pastPeriodLabel:`${isYear?`${Number(yearStr)-1}년`:prevPeriodName} ${options.total?'합계':'평균'}`,
        currPeriodLabel:`${isYear?`${yearStr}년`:`${monthNum}월`} ${options.total?'합계':'평균'}`,
        isTotal:!!options.total,
        startLabel:isYear?'1월':'1일',
        endLabel:isYear?'12월':`${daysInMonth}일`,
        bars:bars||[]
      };
    };

    const metrics=[
      createMetric('efficiency','평균 전비',jIcon('bolt'),'var(--j-accent)','km/kWh',currEff,pastEff,effBars),
      createMetric('distance','주행거리',jIcon('car'),'var(--j-amber)','km',currDist,prevDist,distBars,{total:true}),
      createMetric('charge_kwh','일일 충전량',jIcon('plug'),'var(--j-sky)','kWh',currCharge,prevCharge,chargeBars),
      createMetric('charge_rate','충전 단가',jIcon('card'),'var(--j-gold)','원/kWh',currRate,prevRate,rateBars),
      createMetric('drive_soc','일일 배터리 소모',jIcon('battery'),'var(--j-tuning)','%',currDriveSoc,prevDriveSoc,driveSocBars),
      createMetric('fast_ratio','급속 충전 비중',jIcon('bolt'),'var(--j-sky)','%',currFastRatio,prevFastRatio,fastRatioBars)
    ];

    const round=value=>value==null?null:Number(value.toFixed(1));
    const chargeCount=t=>(t.slow_count||0)+(t.fast_count||0)+(t.unknown_count||0);
    const costPerKm=(t,eff)=>{
      const kwh=t.billed_charge_kwh>0?t.billed_charge_kwh:t.battery_charge_kwh;
      eff=t.efficiency_km_kwh??eff;
      return eff>0&&kwh>0&&rateOf(t)!=null?Math.round(rateOf(t)/kwh/eff):null;
    };
    const soc100=(t,km)=>t.drive_soc_used_pp!=null&&km>0?round(t.drive_soc_used_pp/km*100):null;
    const perCharge=t=>chargeCount(t)>0&&t.battery_charge_kwh!=null?round(t.battery_charge_kwh/chargeCount(t)):null;
    const spending=row=>Object.values(row.cost_categories||{}).reduce((sum,v)=>sum+(v.effective_krw||0),0);
    const extraBins=bins.map(()=>[]);
    for(const row of daily){
      const i=isYear?Number(row.day.slice(5,7))-1:Math.floor((Number(row.day.slice(8,10))-1)/2);
      if(extraBins[i])extraBins[i].push(row);
    }
    const observed=(fn)=>bins.map((b,i)=>extraBins[i].length?fn(b,i):null);
    metrics.push(
      createMetric('cost_per_km','km당 평균 주행요금',jIcon('coin'),'var(--j-sky)','원/km',costPerKm(totals,currEff),costPerKm(prevTotals,pastEff),observed(b=>costPerKm(b,b.drive_energy_kwh>0?b.energy_distance_km/b.drive_energy_kwh:null)),{}),
      createMetric('total_cost','총 차량 지출',jIcon('wallet'),'var(--j-amber)','원',totals.total_cost_krw??null,prevDaily.length?prevTotals.total_cost_krw??null:null,observed((b,i)=>extraBins[i].reduce((sum,r)=>sum+spending(r),0)),{total:true}),
      createMetric('charge_count','총 충전 횟수',jIcon('plug'),'var(--j-sky)','회',daily.length?chargeCount(totals):null,prevDaily.length?chargeCount(prevTotals):null,observed(b=>chargeCount(b)),{total:true}),
      createMetric('per_charge','1회 평균 충전량',jIcon('battery'),'var(--j-accent)','kWh',perCharge(totals),perCharge(prevTotals),observed(b=>perCharge(b))),
      createMetric('soc100','100km당 배터리 소모',jIcon('car'),'var(--j-tuning)','%',soc100(totals,socDistanceTotal(daily)),soc100(prevTotals,socDistanceTotal(prevDaily)),observed(b=>soc100(b,b.soc_distance_km)),{})
    );
    for(const [category,label] of Object.entries(categories)){
      const current=totals.categories?.[category],past=prevTotals.categories?.[category];
      if(!current&&!past)continue;
      metrics.push(createMetric(`cost_${category}`,`${label} 지출`,jIcon('card'),this.categoryColor(category),'원',daily.length?current?.effective_krw??0:null,prevDaily.length?past?.effective_krw??0:null,observed((b,i)=>extraBins[i].reduce((sum,r)=>sum+(r.cost_categories?.[category]?.effective_krw||0),0)),{total:true}));
    }

    if(this.isCombustion()){
      metrics.length=0;
      const f=this.data.fuel_facts||{},pf=this.data.previous?.fuel_facts||{},o=this.data.odometer_facts||{},po=this.data.previous?.odometer_facts||{};
      const ef=this.data.efficiency_facts||{},pef=this.data.previous?.efficiency_facts||{};
      const fuelBins=fn=>bins.map((_,i)=>{const rows=(f.daily||[]).filter(r=>(isYear?Number(r.day.slice(5,7))-1:Math.floor((Number(r.day.slice(8,10))-1)/2))===i);return rows.length?fn(rows):null;});
      const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]||0),0);
      const distanceBars=bins.map((_,i)=>{const rows=(o.daily||[]).filter(r=>(isYear?Number(r.day.slice(5,7))-1:Math.floor((Number(r.day.slice(8,10))-1)/2))===i);return rows.length?sum(rows,'distance_km'):null;});
      const iceCurrEff=ef.selected?.efficiency_km_l!=null&&ef.selected.efficiency_km_l>0?Number(ef.selected.efficiency_km_l.toFixed(1)):null;
      const icePastEff=pef.selected?.efficiency_km_l!=null&&pef.selected.efficiency_km_l>0?Number(pef.selected.efficiency_km_l.toFixed(1)):null;
      const iceEffBars=bins.map((_,i)=>{
        const rows=(ef.intervals||[]).filter(iv=>iv.to&&(isYear?Number(iv.to.slice(5,7))-1:Math.floor((Number(iv.to.slice(8,10))-1)/2))===i);
        const l=sum(rows,'fuel_liters'),d=sum(rows,'distance_km');
        return l>0&&d>0?Number((d/l).toFixed(1)):null;
      });
      const fuelPriceBars=fuelBins(rows=>sum(rows,'priced_liters')>0?Math.round(sum(rows,'priced_cost_krw')/sum(rows,'priced_liters')):null);
      const iceFuelPrice=f.totals?.fuel_price_krw_l;
      const prevIceFuelPrice=pf.totals?.fuel_price_krw_l;
      const iceCostPerKm=(iceFuelPrice!=null&&ef.selected?.efficiency_km_l>0)?Math.round(iceFuelPrice/ef.selected.efficiency_km_l):null;
      const prevIceCostPerKm=(prevIceFuelPrice!=null&&pef.selected?.efficiency_km_l>0)?Math.round(prevIceFuelPrice/pef.selected.efficiency_km_l):null;
      const iceCostPerKmBars=iceEffBars.map((eff,i)=>{
        const p=fuelPriceBars[i]??iceFuelPrice;
        return eff>0&&p!=null?Math.round(p/eff):null;
      });
      const effMetric=createMetric('fuel_efficiency','평균 연비',jIcon('fuel'),'var(--j-accent)','km/L',iceCurrEff,icePastEff,iceEffBars);
      if(iceCurrEff==null&&ef.warnings?.length){
        effMetric.subDesc=ef.warnings[0].reason;
      }else if(iceCurrEff!=null){
        const overallNote=ef.overall?.efficiency_km_l!=null?` · 누적 ${ef.overall.efficiency_km_l.toFixed(1)} km/L`:'';
        const basisNote=`가득 주유 ${ef.selected?.interval_count||0}구간${overallNote}`;
        effMetric.subDesc=effMetric.changeText?`${effMetric.subDesc} (${basisNote})`:`${effMetric.subDesc} · ${basisNote}`;
      }
      const costKmMetric=createMetric('cost_per_km','km당 평균 주행요금',jIcon('coin'),'var(--j-sky)','원/km',iceCostPerKm,prevIceCostPerKm,iceCostPerKmBars);
      if(iceCostPerKm==null&&ef.warnings?.length){
        costKmMetric.subDesc=`연비 구간 부족으로 계산할 수 없어요. (${ef.warnings[0].reason})`;
      }
      const distanceMetric=createMetric('observed_distance','계기판 총 주행거리',jIcon('car'),'var(--j-accent)','km',o.distance_km??null,po.distance_km??null,distanceBars,{total:true});
      distanceMetric.subDesc=`관측 구간 ${o.from||'기준 없음'} ~ ${o.to||'기록 없음'} · ${o.warning||'월 경계 밖 주행이 포함될 수 있어요.'}`;distanceMetric.changeText='';
      const hasManualDistance=(totals.distance_km!=null&&totals.distance_km>0)||(prevTotals.distance_km!=null&&prevTotals.distance_km>0);
      metrics.push(
        effMetric,
        costKmMetric,
        distanceMetric,
        ...(hasManualDistance?[createMetric('manual_distance','수동 구간 주행거리',jIcon('road'),'var(--j-accent)','km',totals.distance_km??null,prevTotals.distance_km??null,bins.map(b=>b.day_count?b.distance_km:null),{total:true})]:[]),
        createMetric('fuel_liters','총 주유량',jIcon('fuel'),'var(--j-accent)','L',f.totals?.fuel_liters??null,pf.totals?.fuel_liters??null,fuelBins(rows=>rows.some(r=>r.fuel_liters!=null)?sum(rows,'fuel_liters'):null),{total:true}),
        createMetric('fuel_price','주유 단가',jIcon('card'),'var(--j-gold)','원/L',f.totals?.fuel_price_krw_l==null?null:Math.round(f.totals.fuel_price_krw_l),pf.totals?.fuel_price_krw_l==null?null:Math.round(pf.totals.fuel_price_krw_l),fuelPriceBars),
        createMetric('fuel_count','총 주유 횟수',jIcon('fuel'),'var(--j-accent)','회',f.totals?.fuel_count??null,pf.totals?.fuel_count??null,fuelBins(rows=>sum(rows,'fuel_count')),{total:true}),
        createMetric('total_cost','총 차량 지출',jIcon('wallet'),'var(--j-amber)','원',totals.total_cost_krw??null,prevDaily.length?prevTotals.total_cost_krw??null:null,observed((b,i)=>extraBins[i].reduce((n,r)=>n+spending(r),0)),{total:true})
      );
      for(const [key,label] of Object.entries(categories)){if(key==='charging')continue;const current=totals.categories?.[key],past=prevTotals.categories?.[key];if(!current&&!past)continue;metrics.push(createMetric(`cost_${key}`,`${label} 지출`,jIcon('card'),this.categoryColor(key),'원',current?.effective_krw??null,past?.effective_krw??null,observed((b,i)=>extraBins[i].reduce((n,r)=>n+(r.cost_categories?.[key]?.effective_krw||0),0)),{total:true}));}
    }
    const yearlyCats=isYear?this.data.yearly_categories:null;
    if(yearlyCats){
      for(const m of metrics){
        if(m.id!=='cost_insurance'&&m.id!=='cost_tax')continue;
        const cat=m.id.slice(5);
        const yrs=Object.keys(yearlyCats).filter(y=>yearlyCats[y]?.[cat]!=null).sort();
        if(!yrs.length)continue;
        m.axisMode='yearly';m.years=yrs;m.bars=yrs.map(y=>yearlyCats[y][cat]);m.pastAvg=null;
      }
    }
    const changingItems=metrics.filter(m=>m.isChanging);
    const stableItems=metrics.filter(m=>!m.isChanging);

    changingContainer.classList.toggle('single-item',changingItems.length===1);

    if(changingItems.length===0){
      changingContainer.innerHTML='<div class="trends-empty-pill" style="grid-column: 1 / -1;">최근 감지된 유의미한 변동이 없어요.</div>';
    }else{
      changingContainer.innerHTML=changingItems.map(m=>this.renderTrendCard(m)).join('');
    }

    stableContainer.innerHTML=stableItems.map(m=>this.renderTrendCard(m)).join('');
    this.updateTrendCounts();
  }
  // Trend chart: chronological periods (left to right). Line+area (default) or chronological bars. Each point/bar is a hover/tap target.
  generateTrendLineChartHtml(m){
    if(m.avg==null)return '<div class="trends-empty-pill">데이터 수집 중</div>';
    this.trendMetrics??=new Map();this.trendMetrics.set(m.id,m);
    const bars=m.bars||[],pts=[];
    bars.forEach((v,i)=>{if(v!=null&&Number.isFinite(v))pts.push({i,v});});
    if(!pts.length)return '<div class="trends-empty-pill">데이터 수집 중</div>';
    const past=this.trendBaseline(m),top=22,base=88,height=109;
    const vals=pts.map(p=>p.v);
    const rawMin=Math.min(...vals,past??Infinity),rawMax=Math.max(...vals,past??-Infinity);
    const span=Math.max(1e-6,rawMax-rawMin);
    const minY=Math.max(0,rawMin-span*0.35),maxY=rawMax+span*0.25;
    const y=v=>base-(base-top)*(v-minY)/Math.max(1e-9,maxY-minY);
    let topPt=pts[0];
    for(const p of pts)if(p.v>topPt.v)topPt=p;
    const padX=8,usableW=100-padX*2;
    const coords=pts.map((p,idx)=>({...p,x:pts.length===1?50:padX+(idx/(pts.length-1))*usableW,y:y(p.v)}));
    const linePts=coords.map(c=>`${c.x.toFixed(2)},${c.y.toFixed(2)}`).join(' ');
    const areaPts=coords.length>1?`${coords[0].x.toFixed(2)},${base} ${linePts} ${coords[coords.length-1].x.toFixed(2)},${base}`:'';
    const gradId=`tg-${m.id}-${Math.random().toString(36).slice(2,7)}`;
    const pastLine=past==null?'':`<line x1="0" x2="100%" y1="${y(past).toFixed(1)}" y2="${y(past).toFixed(1)}" stroke="var(--j-sub)" stroke-dasharray="3 4" opacity=".75"/>${haloText(`<text ${topPt.i/Math.max(1,bars.length-1)>.55?'x="0" dx="2" text-anchor="start"':'x="100%" dx="-2" text-anchor="end"'} y="11" class="trend-rank-note">${esc(this.trendBaselineName(m))} ${this.trendFormat(past,m.unit)}</text>`)}`;
    const areaEl=areaPts?`<polygon points="${areaPts}" fill="url(#${gradId})"/>`:'';
    const lineEl=coords.length>1?`<polyline points="${linePts}" fill="none" stroke="${m.color}" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`:'';
    let dots='',labels='',hits='';
    const every=coords.length>9?2:1;
    coords.forEach((c,idx)=>{
      const isTop=c.i===topPt.i;
      dots+=`<circle cx="${c.x.toFixed(2)}%" cy="${c.y.toFixed(1)}" r="${isTop?4.2:3.1}" fill="${isTop?m.color:'var(--j-surface)'}" stroke="${m.color}" stroke-width="2"/>`;
      if((idx%every===0)&&!(idx!==coords.length-1&&coords[coords.length-1].x-c.x<11)||idx===coords.length-1)labels+=`<text x="${c.x.toFixed(2)}%" y="${base+13}" text-anchor="middle" class="trend-rank-label"${isTop?` fill="${m.color}"`:''}>${this.trendPeriodShortFor(m,c.i)}</text>`;
      if(isTop){
        const align=c.x>78?'end':c.x<22?'start':'middle';
        labels+=haloText(`<text x="${c.x.toFixed(2)}%" y="${Math.max(11,c.y-8).toFixed(1)}" text-anchor="${align}" class="trend-rank-top" fill="${m.color}">최고 ${this.trendFormat(c.v,m.unit)}</text>`);
      }
      const slotW=coords.length===1?40:Math.min(24,usableW/Math.max(1,coords.length-1));
      hits+=`<rect class="trend-hit" data-index="${c.i}" tabindex="0" role="button" aria-label="${esc(`${this.trendPeriodFor(m,c.i).label} ${this.trendFormat(c.v,m.unit)}${m.unit}`)}" x="${Math.max(0,c.x-slotW/2).toFixed(2)}%" y="0" width="${slotW.toFixed(2)}%" height="${height}" rx="6" fill="transparent"/>`;
    });
    const firstLabel=this.trendPeriodShortFor(m,coords[0].i),lastLabel=this.trendPeriodShortFor(m,coords[coords.length-1].i);
    return `
      <div class="trend-rank">
        <svg class="trend-rank-svg" viewBox="0 0 100 ${height}" preserveAspectRatio="none" width="100%" height="${height}" role="img" aria-label="${esc(m.name)} 기간별 추세" style="overflow:visible">
          <defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${m.color}" stop-opacity="0.28"/><stop offset="100%" stop-color="${m.color}" stop-opacity="0.02"/></linearGradient></defs>
          <line x1="0" x2="100" y1="${base}" y2="${base}" stroke="var(--j-border)" vector-effect="non-scaling-stroke"/>
          ${areaEl}${lineEl}
        </svg>
        <svg class="trend-rank-svg" width="100%" height="${height}" style="margin-top:-${height}px;display:block;position:relative;z-index:2;" aria-hidden="true">
          ${pastLine.replace(/<text.*$/,'')}${dots}${(pastLine.match(/<text.*$/)||[''])[0]}${labels}${hits}
        </svg>
      </div>
    `;
  }
  generateTrendCardChartHtml(m){
    if(this.trendChartMode!=='bar')return this.generateTrendLineChartHtml(m);
    if(m.avg==null)return '<div class="trends-empty-pill">데이터 수집 중</div>';
    this.trendMetrics??=new Map();this.trendMetrics.set(m.id,m);
    const bars=m.bars||[],n=Math.max(1,bars.length),values=bars.filter(v=>v!=null);
    const past=this.trendBaseline(m),top=18,base=90,height=109;
    const max=Math.max(1e-9,...values,past??0)*1.12,y=v=>base-(base-top)*v/max;
    let topIdx=-1,topVal=-Infinity;
    bars.forEach((v,i)=>{if(v!=null&&v>topVal){topVal=v;topIdx=i;}});
    const slot=100/n,width=slot*.62,every=n>12?2:1,pct=v=>`${v.toFixed(3)}%`;
    let marks='',labels='',hits='';
    bars.forEach((v,i)=>{
      const cx=(i+.5)*slot,isTop=i===topIdx&&v!=null;
      marks+=v==null
        ?`<line x1="${pct(cx-width/2)}" x2="${pct(cx+width/2)}" y1="${base}" y2="${base}" stroke="var(--j-sub)" stroke-dasharray="2 2" opacity=".55"/>`
        :`<rect x="${pct(cx-width/2)}" y="${y(v).toFixed(1)}" width="${pct(width)}" height="${(base-y(v)).toFixed(1)}" rx="3" fill="${m.color}" opacity="${isTop?1:0.65}"/>`;
      if(i%every===0)labels+=`<text x="${pct(cx)}" y="${base+13}" text-anchor="middle" class="trend-rank-label"${isTop?` fill="${m.color}"`:''}>${this.trendPeriodShortFor(m,i)}</text>`;
      if(isTop){
        const align=i>=n-3?'end':i<=2?'start':'middle';
        const tx=align==='end'?pct(cx+width/2):align==='start'?pct(cx-width/2):pct(cx);
        labels+=haloText(`<text x="${tx}" y="${Math.max(11,y(v)-5).toFixed(1)}" text-anchor="${align}" class="trend-rank-top" fill="${m.color}">최고 ${this.trendFormat(v,m.unit)}</text>`);
      }
      hits+=`<rect class="trend-hit" data-index="${i}" tabindex="0" role="button" aria-label="${esc(`${this.trendPeriodFor(m,i).label} ${this.trendFormat(v,m.unit)}${v==null?'':m.unit}`)}" x="${pct(i*slot)}" y="0" width="${pct(slot)}" height="${height}" rx="6" fill="transparent"/>`;
    });
    const pastLine=past==null?'':`<line x1="0" x2="100%" y1="${y(past).toFixed(1)}" y2="${y(past).toFixed(1)}" stroke="var(--j-sub)" stroke-dasharray="3 4" opacity=".75"/>${haloText(`<text ${topIdx/Math.max(1,bars.length-1)>.55?'x="0" dx="2" text-anchor="start"':'x="100%" dx="-2" text-anchor="end"'} y="11" class="trend-rank-note">${esc(this.trendBaselineName(m))} ${this.trendFormat(past,m.unit)}</text>`)}`;
    return `
      <div class="trend-rank">
        <svg class="trend-rank-svg" width="100%" height="${height}" role="img" aria-label="${esc(m.name)} 기간별 추세">
          <line x1="0" x2="100%" y1="${base}" y2="${base}" stroke="var(--j-border)"/>${pastLine}${marks}${labels}${hits}
        </svg>
      </div>
    `;
  }
  // Totals are period sums, so bins are compared with the previous period's per-bin average.
  trendBaseline(m){return m.pastAvg==null?null:m.isTotal?m.pastAvg/Math.max(1,(m.bars||[]).length):m.pastAvg;}
  trendBaselineName(m){return m.isTotal?(this.scope==='year'?'지난해 월 평균':'지난달 2일 평균'):m.pastPeriodLabel;}
  trendFormat(value,unit){return value==null?'미관측':isWonUnit(unit)?numeric(value,0):numeric(value,1);}
  trendPeriodShort(i){return this.scope==='year'?`${i+1}월`:`${i*2+1}일`;}
  trendPeriodShortFor(m,i){return m?.axisMode==='yearly'&&m.years?.[i]?`${m.years[i]}년`:this.trendPeriodShort(i);}
  trendPeriodFor(m,i){
    if(m?.axisMode==='yearly'&&m.years?.[i]){const yr=m.years[i];return {label:`${yr}년`,unit:'연간 집계',from:`${yr}-01-01`,to:`${yr}-12-31`};}
    return this.trendPeriod(i);
  }
  // Matches the bins built in renderTrendsDashboard: two-day bins (the last may be one day) or calendar months.
  trendPeriod(i){
    const start=this.range()?.from;if(!start)return {label:'',from:'',to:''};
    const year=Number(start.slice(0,4)),pad=v=>String(v).padStart(2,'0');
    if(this.scope==='year'){const last=new Date(year,i+1,0).getDate();return {label:`${year}년 ${i+1}월`,unit:'월 집계',from:`${year}-${pad(i+1)}-01`,to:`${year}-${pad(i+1)}-${pad(last)}`};}
    const month=Number(start.slice(5,7)),days=new Date(year,month,0).getDate(),bins=Math.ceil(days/2);
    const first=i*2+1,last=i===bins-1?days:Math.min(days,first+1),ym=`${year}-${pad(month)}`;
    return {label:`${year}년 ${month}월 ${first}${last!==first?`–${last}`:''}일`,unit:last!==first?'2일 집계':'1일 집계',from:`${ym}-${pad(first)}`,to:`${ym}-${pad(last)}`};
  }
  setupTrendTooltip(){
    const root=this.shadowRoot;if(!root||this.trendTip)return;
    this.trendTip=document.createElement('div');this.trendTip.className='trend-tip';this.trendTip.setAttribute('role','tooltip');this.trendTip.hidden=true;root.append(this.trendTip);
    this.trendTipCache=new Map();
    root.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')this.showTrendTip(e);});
    root.addEventListener('focusin',e=>{if(e.target.closest?.('.trend-hit'))this.showTrendTip(e);});
    root.addEventListener('focusout',e=>{if(e.target.closest?.('.trend-hit')&&!e.relatedTarget?.closest?.('.trend-hit'))this.hideTrendTip();});
    root.addEventListener('click',e=>{
      const hit=e.target.closest?.('.trend-hit');
      if(!hit){if(!this.trendTip.hidden)this.hideTrendTip();return;}
      if(e.pointerType==='touch'&&hit===this.trendTipHit&&!this.trendTip.hidden){this.hideTrendTip();return;}
      this.showTrendTip(e);
    });
    root.addEventListener('keydown',e=>{if(e.key==='Escape')this.hideTrendTip();});
    this.addEventListener('pointerleave',()=>this.hideTrendTip());
    this._trendScrollRaf=0;
    this._onTrendScroll=()=>{
      if(this._trendScrollRaf||!this.trendTip||this.trendTip.hidden||!this.trendTipHit)return;
      this._trendScrollRaf=requestAnimationFrame(()=>{
        this._trendScrollRaf=0;
        if(!this.trendTip||this.trendTip.hidden||!this.trendTipHit)return;
        if(!this.trendTipHit.isConnected){this.hideTrendTip();return;}
        const box=this.trendTipHit.getBoundingClientRect();
        if((box.width===0&&box.height===0)||box.bottom<0||box.top>innerHeight||box.right<0||box.left>innerWidth){this.hideTrendTip();return;}
        this.placeTrendTip(this.trendTipHit);
      });
    };
    window.addEventListener('scroll',this._onTrendScroll,{capture:true,passive:true});
    window.addEventListener('resize',this._onTrendScroll,{passive:true});
    root.addEventListener('scroll',this._onTrendScroll,{capture:true,passive:true});
  }
  hideTrendTip(){if(!this.trendTip)return;this.trendTip.hidden=true;this.trendTipHit?.classList.remove('active');this.trendTipHit=null;clearTimeout(this.trendTipTimer);}
  showTrendTip(e){
    const hit=e.target.closest?.('.trend-hit');
    if(!hit){if(e.type==='pointermove'&&this.trendTipHit)this.hideTrendTip();return;}
    const m=this.trendMetrics?.get(hit.closest('[data-trend]')?.dataset.trend),i=Number(hit.dataset.index);if(!m)return;
    if(this.trendTipHit!==hit){this.trendTipHit?.classList.remove('active');this.trendTipHit=hit;hit.classList.add('active');}
    const period=this.trendPeriodFor(m,i),key=`${this.entry}|${period.from}|${period.to}`;
    if(this.trendTip.dataset.key!==`${key}|${m.id}`||this.trendTip.hidden){
      this.trendTip.dataset.key=`${key}|${m.id}`;
      this.trendTip.innerHTML=this.trendTipHead(m,i,period)+this.trendTipBody(m,this.trendTipCache.get(key));
      if(!this.trendTipCache.has(key)){
        // Loaded only for the period being inspected, debounced and cached, so sweeping the chart stays cheap.
        clearTimeout(this.trendTipTimer);
        this.trendTipTimer=setTimeout(async()=>{
          try{
            const data=await this.call('query',{from:period.from,to:period.to});
            if(this.trendTipCache.size>60)this.trendTipCache.clear();
            this.trendTipCache.set(key,data);
          }catch{this.trendTipCache.set(key,{error:true});}
          if(this.trendTip.dataset.key===`${key}|${m.id}`&&!this.trendTip.hidden){this.trendTip.innerHTML=this.trendTipHead(m,i,period)+this.trendTipBody(m,this.trendTipCache.get(key));this.placeTrendTip(hit);}
        },140);
      }
    }
    this.trendTip.hidden=false;
    this.placeTrendTip(hit,e);
  }
  placeTrendTip(hit,e){
    const tip=this.trendTip,box=hit.getBoundingClientRect(),touch=!e||e.pointerType==='touch'||innerWidth<600||e.clientX==null||e.type==='focusin';
    const x=touch?box.left+box.width/2:e.clientX,y=touch?box.bottom:e.clientY,w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=`${Math.max(8,Math.min(innerWidth-w-8,touch?x-w/2:x+14))}px`;
    let top=y+14;if(top+h>innerHeight-8)top=Math.max(8,box.top-h-10);
    tip.style.top=`${top}px`;
  }
  trendTipHead(m,i,period){
    const value=m.bars?.[i];
    let compare='';
    if(m.isTotal){if(value!=null&&m.avg>0)compare=`<em>${esc(m.currPeriodLabel)}의 ${Math.round(value/m.avg*100)}%</em>`;}
    else if(value!=null&&m.pastAvg!=null){const diff=value-m.pastAvg;compare=`<em class="${diff>=0?'up':'down'}">${esc(m.pastPeriodLabel)} 대비 ${diff>=0?'+':'−'}${this.trendFormat(Math.abs(diff),m.unit)}${m.unit==='%'?'%p':` ${esc(m.unit)}`}</em>`;}
    return `<small>${esc(period.label)} · ${esc(period.unit||'')}</small><strong><span style="color:${m.color}">${this.trendFormat(value,m.unit)}</span> ${value==null?'':esc(m.unit)} <span class="trend-tip-name">${esc(m.name)}</span></strong>${compare}`;
  }
  trendTipBody(m,data){
    if(!data)return '<p class="trend-tip-sec">기록을 불러오는 중…</p>';
    if(data.error)return '<p class="trend-tip-sec">기록을 불러오지 못했어요.</p>';
    const t=data.totals||{},ice=this.isCombustion(),tz=data.timezone||'Asia/Seoul';
    const chargeCount=(t.slow_count||0)+(t.fast_count||0)+(t.unknown_count||0);
    const energy=ice
      ?`<div><dt>주유</dt><dd>${numeric(data.fuel_facts?.totals?.fuel_count??0,0)}회 · ${numeric(data.fuel_facts?.totals?.fuel_liters??0,1)} L</dd></div>`
      :`<div><dt>충전</dt><dd>${numeric(chargeCount,0)}회 · ${numeric(t.battery_charge_kwh??0,1)} kWh</dd></div>`;
    const distance=ice?(data.odometer_facts?.distance_km??t.distance_km):t.distance_km;
    const summary=`<dl><div><dt>주행</dt><dd>${distance==null?'미관측':`${numeric(distance,1)} km`}</dd></div>${energy}<div><dt>지출</dt><dd>${numeric(t.total_cost_krw??0,0)}원</dd></div></dl>`;
    const records=this.trendRelatedRecords(m,data.records||[]);
    const day=r=>r.accounting_date||(r.started_at?new Date(r.started_at).toLocaleDateString('sv-SE',{timeZone:tz}):'');
    const time=r=>r.started_at?new Date(r.started_at).toLocaleTimeString('ko-KR',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false}):'';
    const name=r=>r.memo||(r.kind==='trip'?'주행':r.kind==='charge'?(r.charge_mode==='fast'?'급속 충전':r.charge_mode==='slow'?'완속 충전':'충전'):(r.subcategory&&r.subcategory!==r.category?r.subcategory:categories[r.category]||'지출'));
    const amount=r=>r.actual_krw??r.estimated_krw;
    const value=r=>r.kind==='trip'?`${numeric(r.distance_km,1)} km`:r.kind==='charge'?`${numeric(r.battery_charge_kwh,1)} kWh`:
      `${r.category==='refueling'&&r.input?.fuel_liters!=null?`${numeric(Number(r.input.fuel_liters),1)} L · `:''}${numeric(amount(r),0)}원${r.actual_krw==null&&r.estimated_krw!=null?' 추정':''}`;
    // Newest first: a long period returns only its latest page of records.
    const sorted=records.sort((a,b)=>(day(b)+(b.started_at||'')).localeCompare(day(a)+(a.started_at||'')));
    const rows=sorted.length?sorted.slice(0,4).map(r=>`<li><span>${esc(day(r).slice(5).replace('-','/'))}</span><b>${esc(name(r))}${time(r)?` <u>${time(r)}</u>`:''}</b><i>${esc(value(r))}</i></li>`).join(''):'<li class="none">이 지표에 연결된 기록이 없어요.</li>';
    const more=sorted.length>4?`<small>외 ${sorted.length-4}건${data.has_more?' 이상':''} · 상세 기록에서 전체 보기</small>`:'';
    return `${summary}<p class="trend-tip-sec">관련 기록 ${sorted.length}건${data.has_more?' 이상':''} · 최근순</p><ul>${rows}</ul>${more}`;
  }
  trendRelatedRecords(m,records){
    const expense=r=>r.kind==='expense';
    if(m.id==='cost_per_km')return this.isCombustion()?records.filter(r=>expense(r)&&r.category==='refueling'):records.filter(r=>expense(r)&&r.category==='charging');
    if(m.id.startsWith('cost_')&&m.id!=='cost100')return records.filter(r=>expense(r)&&r.category===m.id.slice(5));
    if(m.id==='total_cost')return records.filter(expense);
    if(m.id==='charge_rate')return records.filter(r=>expense(r)&&r.category==='charging');
    if(/^fuel_/.test(m.id))return records.filter(r=>expense(r)&&r.category==='refueling');
    if(/charge|fast_ratio|per_charge/.test(m.id))return records.filter(r=>r.kind==='charge');
    return records.filter(r=>r.kind==='trip');
  }
  // Count badges next to the "변동 있는 추세" / "변동 없는 추세" headings.
  updateTrendCounts(){
    for(const [section,grid,word,muted] of [['changingTrendsSection','changingTrendsGrid','감지',false],['stableTrendsSection','stableTrendsGrid','유지',true]]){
      const title=this.$(section)?.querySelector('.trends-section-title');if(!title)continue;
      const count=this.$(grid)?.querySelectorAll('.trend-card').length||0;
      let badge=title.querySelector('.trends-section-count');
      if(!count){badge?.remove();continue;}
      if(!badge){badge=document.createElement('span');badge.className=`trends-section-count${muted?' muted':''}`;title.append(badge);}
      badge.textContent=`${count}개 ${word}`;
    }
  }
  trendArrowGraphic(status){
    if(status==='up'){
      return `<span class="trend-arrow-badge up" aria-label="증가 추세" title="증가 추세"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19L19 5"/><path d="M10 5h9v9"/></svg></span>`;
    }
    if(status==='down'){
      return `<span class="trend-arrow-badge down" aria-label="감소 추세" title="감소 추세"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5l14 14"/><path d="M19 10v9h-9"/></svg></span>`;
    }
    return `<span class="trend-arrow-badge consistent" aria-label="일관된 추세" title="일관된 추세"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></span>`;
  }
  formatTrendKpi(value,unit){
    if(value==null||!Number.isFinite(value))return '';
    if(isWonUnit(unit)||unit==='회')return Math.round(value).toLocaleString('ko-KR');
    return Number(value.toFixed(1)).toLocaleString('ko-KR',{maximumFractionDigits:1});
  }
  renderTrendCard(m){
    const chartHtml=this.generateTrendCardChartHtml(m);
    const periodLabel=m.currPeriodLabel?m.currPeriodLabel.replace(/\s*(평균|합계)$/,'')+' 동안':'';
    const hasVal=m.avg!=null&&Number.isFinite(m.avg);
    const rightHtml=hasVal
      ?`<div class="trend-kpi-inline"><span class="trend-period-tag">${esc(periodLabel)}</span><div class="trend-kpi-value">${m.pastAvg!=null?this.trendArrowGraphic(m.trendStatus):''}<span class="trend-kpi-num">${esc(this.formatTrendKpi(m.avg,m.unit))}<span class="trend-kpi-unit">${esc(m.unit)}</span></span></div></div>`
      :`<div class="trend-kpi-inline"><span class="trend-period-tag">${esc(m.headline||'데이터 수집 중')}</span></div>`;
    const emptyNote=!hasVal&&m.subDesc?`<p class="trend-card-summary">${esc(m.subDesc)}</p>`:'';
    return `
      <article class="trend-card" data-trend="${esc(m.id)}" style="--trend-color:${m.color};">
        <div class="trend-card-top">
          <div class="trend-title-group">
            <span class="trend-badge-icon">${m.icon}</span>
            <span class="trend-metric-name" style="color:${m.color};">${esc(m.name)}</span>
          </div>
          ${rightHtml}
        </div>
        ${emptyNote}
        <div class="trend-divider"></div>
        ${chartHtml}
      </article>
    `;
  }
  async loadThumbnails(){
    if(!this.data?.records?.length||!this._hass?.fetchWithAuth)return;
    const recordsWithPhotos=this.data.records.filter(r=>r.attachments?.length);
    for(const r of recordsWithPhotos){
      const thumbBox=this.shadowRoot?.querySelector(`.thumb-box[data-thumb-record="${r.id}"]`);
      if(!thumbBox)continue;
      const photo=r.attachments[0];
      if(!photo?.id)continue;
      let url=this.thumbnailCache.get(photo.id);
      if(!url){
        try{
          const res=await this._hass.fetchWithAuth(`/api/carrot_ha/v1/journal/${encodeURIComponent(this.entry)}/attachments/${encodeURIComponent(photo.id)}`);
          if(res.ok){
            const blob=await res.blob();
            url=URL.createObjectURL(blob);
            this.thumbnailCache.set(photo.id,url);
          }
        }catch(e){
          console.warn('[carrot-vehicle-journal] Thumbnail load failed:',photo.id,e);
        }
      }
      if(url){
        thumbBox.innerHTML=`<img src="${url}" alt="${esc(photo.name||'사진 썸네일')}" loading="lazy" />`;
      }
    }
  }
  openPhotoViewer(record,initialIndex=0){
    if(!record?.attachments?.length)return;
    this.lightboxRecord=record;
    this.lightboxIndex=Math.max(0,Math.min(initialIndex,record.attachments.length-1));
    this.renderLightboxPhoto();
    this.$('photoViewerDialog')?.showModal();
  }
  stepLightbox(delta){
    if(!this.lightboxRecord?.attachments?.length)return;
    const len=this.lightboxRecord.attachments.length;
    this.lightboxIndex=(this.lightboxIndex+delta+len)%len;
    this.renderLightboxPhoto();
  }
  async renderLightboxPhoto(){
    if(!this.lightboxRecord?.attachments?.length)return;
    const photos=this.lightboxRecord.attachments;
    const photo=photos[this.lightboxIndex];
    if(!photo)return;

    const countStr=photos.length>1?` (${this.lightboxIndex+1} / ${photos.length})`:'';
    if(this.$('lightboxTitle'))this.$('lightboxTitle').textContent=`사진${countStr}`;
    if(this.$('lightboxMeta'))this.$('lightboxMeta').textContent=photo.name||'';

    const caption=this.lightboxRecord.memo||this.lightboxRecord.subcategory||'';
    if(this.$('lightboxCaption')){
      this.$('lightboxCaption').textContent=caption?`메모: ${caption}`:'';
      this.$('lightboxCaption').hidden=!caption;
    }

    const hasMultiple=photos.length>1;
    if(this.$('lightboxPrev'))this.$('lightboxPrev').hidden=!hasMultiple;
    if(this.$('lightboxNext'))this.$('lightboxNext').hidden=!hasMultiple;

    const img=this.$('lightboxImg');
    const spinner=this.$('lightboxSpinner');
    if(!img)return;

    let url=this.thumbnailCache.get(photo.id);
    if(url){
      img.src=url;
      img.hidden=false;
      if(spinner)spinner.hidden=true;
      return;
    }

    img.hidden=true;
    if(spinner){spinner.hidden=false;spinner.classList.remove('bad');spinner.textContent='사진을 불러오는 중이에요';}
    try{
      const res=await this._hass.fetchWithAuth(`/api/carrot_ha/v1/journal/${encodeURIComponent(this.entry)}/attachments/${encodeURIComponent(photo.id)}`);
      if(!res.ok)throw new Error('사진을 불러오지 못했어요.');
      const blob=await res.blob();
      url=URL.createObjectURL(blob);
      this.thumbnailCache.set(photo.id,url);
      img.src=url;
      img.hidden=false;
      if(spinner)spinner.hidden=true;
    }catch(e){
      if(spinner){spinner.hidden=false;spinner.classList.add('bad');spinner.textContent=e.message||'사진을 불러오지 못했어요.';}
    }
  }
  showPhotos(record){
    this.openPhotoViewer(record);
  }
  getFavoriteVehicle(){try{return localStorage.getItem('carrot_journal_favorite_vehicle');}catch{return null;}}
  setFavoriteVehicle(entryId){try{if(entryId)localStorage.setItem('carrot_journal_favorite_vehicle',entryId);else localStorage.removeItem('carrot_journal_favorite_vehicle');}catch{}}
  getTrendChartMode(){try{const mode=localStorage.getItem('carrot_journal_trend_chart_mode');return mode==='bar'||mode==='line'?mode:'line';}catch{return 'line';}}
  setTrendChartMode(mode){if(mode!=='bar'&&mode!=='line'||mode===this.trendChartMode)return;this.trendChartMode=mode;try{localStorage.setItem('carrot_journal_trend_chart_mode',mode);}catch{}this.updateTrendChartToggle();this.renderTrendsDashboard();}
  updateTrendChartToggle(){for(const button of this.shadowRoot?.querySelectorAll('[data-trend-chart]')||[]){const active=button.dataset.trendChart===this.trendChartMode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}}
  vehicleOptions(){const fav=this.getFavoriteVehicle();return this.entries.map(e=>`<option value="${esc(e.entry_id)}">${esc(e.title)}</option>`).join('')||'<option value="">차량 없음</option>';}
  updateDefaultVehicleButton(){const btn=this.$('pinDefault');if(!btn)return;const fav=this.getFavoriteVehicle();const isFav=!!(this.entry&&this.entry===fav);btn.classList.toggle('active',isFav);btn.innerHTML=jIcon('star');btn.title=isFav?'즐겨찾기 기본 차량으로 설정되어 있어요':'현재 차량을 즐겨찾기 기본 차량으로 지정';btn.setAttribute('aria-label',btn.title);}
  async refreshVehicles(selected){this.entries=await this._hass.callWS({type:'carrot_ha/journal/entries'});const fav=this.getFavoriteVehicle();const favExists=fav&&this.entries.some(e=>e.entry_id===fav);this.entry=selected||this.entries.find(e=>e.entry_id===this.entry)?.entry_id||(favExists?fav:null)||this.entries.find(e=>e.is_default)?.entry_id||this.entries[0]?.entry_id;this.$('entry').innerHTML=this.vehicleOptions();this.$('entry').value=this.entry||'';this.updateDefaultVehicleButton();this.offset=0;await this.applySaved();}
  resetVehiclePreview(){this.vehiclePreview=null;this.$('importPreview').hidden=true;this.$('importPreview').replaceChildren();this.$('createVehicle').textContent='지금부터 기록할게요';this.$('vehicleImportFile').value='';}
  openVehicle(){this.$('vehicleForm').reset();this.resetVehiclePreview();this.$('vehicleError').textContent='';this.$('vehicleDialog').showModal();}
  chooseVehicleFile(kind){this.importKind=kind;this.$('vehicleImportFile').accept=kind==='michael'?'.xlsx,.xls':'.zip';this.$('vehicleImportFile').value='';this.$('vehicleImportFile').click();}
  async previewVehicleFile(){const file=this.$('vehicleImportFile').files[0];if(!file)return;this.resetVehiclePreview();const body=new FormData();body.append('kind',this.importKind);body.append('fuel',this.$('newVehicleFuel').value);body.append('file',file);this.$('createVehicle').disabled=true;this.$('vehicleError').textContent='파일을 분석하고 있어요.';try{const response=await this._hass.fetchWithAuth('/api/carrot_ha/v1/journal/import-preview',{method:'POST',body});const result=await response.json();if(!response.ok)throw Error(result.error||'파일을 읽지 못했어요.');if(!this.$('vehicleDialog').open)return;this.vehiclePreview=result;if(result.vehicle?.fuel!==undefined&&result.vehicle.fuel!==this.$('newVehicleFuel').value)throw Error('스냅샷 유종과 선택한 유종이 달라요. 유종을 바꾸고 다시 선택해 주세요.');const summary=result.summary;this.$('importPreview').hidden=false;this.$('importPreview').innerHTML=`<h3>이관 미리보기</h3><p>${numeric(summary.count,0)}건 · ${esc(summary.from||'날짜 없음')} ~ ${esc(summary.to||'날짜 없음')} · ${money(summary.total_krw)}</p><p class="note">${(result.warnings||[]).map(esc).join('<br>')}</p>${(result.sample||[]).map(r=>`<div class="list-row"><span>${esc(r.date)} · ${esc(categories[r.category]||'누적주행거리')} · ${esc(r.subcategory)}${r.location?`<small>${esc(r.location)}</small>`:''}</span><strong>${money(r.actual_krw)}</strong></div>`).join('')}`;this.$('createVehicle').textContent='이관 시작 · 차량 추가';this.$('vehicleError').textContent='';}catch(e){this.resetVehiclePreview();this.$('vehicleError').textContent=e.message;}finally{this.$('createVehicle').disabled=false;}}
  async createVehicle(event){event.preventDefault();this.$('vehicleError').textContent=this.vehiclePreview?'기록을 옮기는 중이에요.':'';await this.waiting(this.$('createVehicle'),async()=>{try{const result=await this._hass.callWS({type:'carrot_ha/journal/vehicle/create',title:this.$('newVehicleTitle').value.trim(),fuel:this.$('newVehicleFuel').value,preview_token:this.vehiclePreview?.token||''});this.$('vehicleDialog').close();await this.refreshVehicles(result.entry_id);this.$('message').textContent=result.imported?`${numeric(result.imported,0)}건을 이관했어요.`:'차량을 추가했어요.';}catch(e){this.$('vehicleError').textContent=e.message||'차량을 추가하지 못했어요.';}});}
  fuelIconMeta(fuel){
    const icons={
      electric:{label:'전기',cls:'fuel-electric',svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'},
      diesel:{label:'경유',cls:'fuel-diesel',svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="15" y2="22"/><line x1="4" y1="9" x2="14" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>'},
      gasoline:{label:'휘발유',cls:'fuel-gasoline',svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="15" y2="22"/><line x1="4" y1="9" x2="14" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>'},
      hybrid:{label:'하이브리드',cls:'fuel-hybrid',svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2"/><path d="M6 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h1"/><path d="m11 7-3 5h4l-3 5"/><line x1="22" y1="11" x2="22" y2="13"/></svg>'},
    };
    return icons[fuel]||icons.electric;
  }
  async openVehicleManagement(){this.$('vehicleManageError').textContent='';this.$('vehicleManageDialog').showModal();this.selectSettingsSection(this.settingsSection||'vehicles');try{this.managedVehicles=await this._hass.callWS({type:'carrot_ha/journal/entries',include_deleted:true});const starFilled='<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';const starOutline='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';const renderVehicle=v=>{const fm=this.fuelIconMeta(v.fuel);return `<section class="v-card-new ${v.deleted?'vehicle-trashed':''}" data-vehicle="${esc(v.entry_id)}"><div class="v-top"><div class="v-id-wrap"><div class="fuel-badge ${fm.cls}">${fm.svg}</div><div><div class="v-name-title">${esc(v.title)}</div><div class="v-fuel-sub">${v.unavailable?'기록 DB 초기화 오류':`${fm.label}${v.deleted?' · 휴지통':''}`}</div></div></div>${!v.deleted?`<button type="button" class="${v.is_default?'btn-gold-pill':'btn-star-pill'}" data-vehicle-action="default" ${v.unavailable?'disabled':''}>${v.is_default?starFilled:starOutline} 기본</button>`:''}</div><div class="v-actions-row">${!v.deleted?`<button type="button" data-vehicle-action="toggle-edit">이름 · 유종 수정</button><button type="button" data-vehicle-action="status">휴지통</button>`:`<button type="button" data-vehicle-action="status">차량 복원</button>${!v.linked?'<button type="button" class="vehicle-delete" data-vehicle-action="delete">영구 삭제</button>':''}`}</div><div class="v-edit-box" hidden><label>차량 이름<input data-title value="${esc(v.title)}" maxlength="80"></label><label>유종<select data-fuel>${Object.entries({gasoline:'휘발유',diesel:'경유',hybrid:'하이브리드',electric:'전기'}).map(([k,n])=>`<option value="${k}" ${k===(v.fuel||'electric')?'selected':''}>${n}</option>`).join('')}</select></label><div class="v-edit-actions"><button type="button" data-vehicle-action="cancel-edit">취소</button><button type="button" class="btn-mint" data-vehicle-action="save">변경 저장</button></div></div></section>`;};const active=this.managedVehicles.filter(v=>!v.deleted),trashed=this.managedVehicles.filter(v=>v.deleted);this.$('vehicleManageList').innerHTML=(active.length?`<div class="v-grid-2">${active.map(renderVehicle).join('')}</div>`:'<p>등록된 차량이 없어요.</p>')+(trashed.length?`<div class="v-trash-heading">휴지통 (${trashed.length})</div><div class="v-grid-2">${trashed.map(renderVehicle).join('')}</div>`:'');const dlSvg='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';this.$('snapshotVehicleList').innerHTML=this.managedVehicles.map(v=>{const fm=this.fuelIconMeta(v.fuel);return `<div class="j-backup-item ${v.deleted?'vehicle-trashed':''}" data-vehicle="${esc(v.entry_id)}"><div style="display:flex;align-items:center;gap:10px;min-width:0"><div class="fuel-badge ${fm.cls}" style="width:32px;height:32px">${fm.svg}</div><div><div style="font-weight:750;font-size:14px">${esc(v.title)}</div><div style="font-size:12px;color:var(--j-sub)">${fm.label}${v.deleted?' · 휴지통':''}</div></div></div><button type="button" data-vehicle-action="snapshot" ${v.unavailable?'disabled':''} style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0">${dlSvg}스냅샷 다운로드</button></div>`;}).join('');await this.loadJournalSettings();}catch(e){this.$('vehicleManageError').textContent=e.message;}}
  async manageVehicleAction(event){const button=event.target.closest('[data-vehicle-action]');if(!button)return;const item=button.closest('[data-vehicle]'),key=item.dataset.vehicle,v=this.managedVehicles.find(x=>x.entry_id===key),action=button.dataset.vehicleAction;if(action==='toggle-edit'||action==='cancel-edit'){const box=item.querySelector('.v-edit-box');if(box)box.hidden=action==='cancel-edit'?true:!box.hidden;return;}button.disabled=true;if(action!=='delete')button.setAttribute('aria-busy','true');try{if(action==='snapshot'){const response=await this._hass.fetchWithAuth(`/api/carrot_ha/v1/journal/${encodeURIComponent(key)}/snapshot`);if(!response.ok)throw Error('스냅샷을 만들지 못했어요.');const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download='carrot-journal-snapshot.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}else if(action==='default'){await this._hass.callWS({type:'carrot_ha/journal/user_default/set',entry_id:key});await this.refreshVehicles(key);await this.openVehicleManagement();}else if(action==='delete'){if(!v.deleted||v.linked)throw Error('휴지통의 수동 등록 차량만 영구 삭제할 수 있어요.');if(!await this.ask(`${v.title} 차량을 영구 삭제할까요?\n차량·기록·사진이 모두 지워지고 되돌릴 수 없어요. 기존 백업에는 남아 있을 수 있어요.`))return;button.setAttribute('aria-busy','true');await this._hass.callWS({type:'carrot_ha/journal/vehicle/delete',entry_id:key,confirm:true});await this.refreshVehicles();await this.openVehicleManagement();}else{await this._hass.callWS({type:'carrot_ha/journal/vehicle/update',entry_id:key,title:item.querySelector('[data-title]').value,fuel:item.querySelector('[data-fuel]').value,deleted:action==='status'?!v.deleted:!!v.deleted});await this.refreshVehicles();await this.openVehicleManagement();}}catch(e){this.$('vehicleManageError').textContent=e.message;}finally{button.disabled=false;button.removeAttribute('aria-busy');}}
  selectSettingsSection(section){const fuelOnly=!!this.entry&&this.isCombustion();this.shadowRoot.querySelector('[data-settings-nav=tariffs]').hidden=fuelOnly;if(fuelOnly&&section==='tariffs')section='vehicles';this.settingsSection=section;for(const button of this.shadowRoot.querySelectorAll('[data-settings-nav]')){const selected=button.dataset.settingsNav===section;button.classList.toggle('active',selected);button.setAttribute('aria-current',selected?'page':'false');}for(const pane of this.shadowRoot.querySelectorAll('[data-settings-pane]'))pane.hidden=pane.dataset.settingsPane!==section;if(section==='tariffs')this.renderChargeTariffs();}
  async loadJournalSettings(){const result=await this.call('settings');this.$('kakaoKey').value=result.map_key||'';this.savedKeySettings={map_key:result.map_key||'',kakao_rest_key:result.kakao_rest_key||'',opinet_key:result.opinet_key||''};this.$('opinetKey').value=this.savedKeySettings.opinet_key;this.$('kakaoRestKey').value=this.savedKeySettings.kakao_rest_key;const jsOk=Boolean(result.map_key),restOk=Boolean(result.kakao_rest_configured),opOk=Boolean(result.opinet_configured);const setPill=(el,ok,yesText,noText,warn=false)=>{if(!el)return;el.className=`j-pill ${ok?'j-pill-ok':warn?'j-pill-warn':'j-pill-muted'}`;el.textContent=ok?yesText:noText;};setPill(this.$('kakaoJsBadge'),jsOk,'저장됨','미설정');setPill(this.$('kakaoRestBadge'),restOk,'저장됨','미설정');setPill(this.$('kakaoMapBadge'),jsOk&&restOk,'2/2 연결됨',jsOk||restOk?'1/2 연결됨':'미설정',jsOk!==restOk);setPill(this.$('opinetOverallBadge'),opOk,'연결됨','미설정',true);setPill(this.$('opinetKeyBadge'),opOk,'저장됨','입력 안 됨');this.automaticLocations=result.automatic_locations!==false;if(this.$('automaticLocations'))this.$('automaticLocations').checked=this.automaticLocations;this.$('nasEnabled').checked=!!result.backup_config?.enabled;this.$('nasPath').value=result.backup_config?.path||'/share/CarrotJournalBackup/vehicle-journal';this.showNasPath();this.renderNasStatus(result.backup_state);this.renderBackupStatus(result.backup_entities);}
  async saveJournalSettings(params){if(Object.entries(params).every(([key,value])=>value===this.savedKeySettings?.[key])){this.$('vehicleManageError').textContent='변경된 내용이 없어요.';return;}if(!await this.ask(Object.values(params).every(value=>value==='')?'등록된 API 키를 제거할까요?':'변경한 API 키를 저장할까요?'))return;const [key,value]=Object.entries(params)[0],button=this.$((value?'save':'clear')+{map_key:'MapKey',kakao_rest_key:'KakaoRestKey',opinet_key:'OpinetKey'}[key]);this.$('vehicleManageError').textContent='저장하는 중이에요.';try{await this.waiting(button,async()=>{await this.call('settings',params);await this.loadJournalSettings();});this.$('vehicleManageError').textContent='설정을 저장했어요. 지도 키 변경 후에는 화면을 새로고침해 주세요.';}catch(e){this.$('vehicleManageError').textContent=e.message;}}
  async kakaoMaps(){const config=await this.call('map/config');this.kakaoRestConfigured=!!config.rest_configured;if(!config.key)throw Error('지도를 보려면 설정의 API 연결에서 카카오 JavaScript 키를 넣어 주세요.');if(window.__journalKakaoKey&&window.__journalKakaoKey!==config.key)throw Error('지도 키가 변경됐어요. 화면을 새로고침해 주세요.');if(!window.__journalKakao){window.__journalKakaoKey=config.key;window.__journalKakao=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(config.key)}&autoload=false&libraries=services`;const timer=setTimeout(()=>reject(Error('지도를 불러오지 못했어요. 키와 허용 도메인을 확인해 주세요.')),10000);script.onload=()=>{if(!window.kakao?.maps){clearTimeout(timer);reject(Error('카카오 지도 설정을 확인해 주세요.'));return;}window.kakao.maps.load(()=>{clearTimeout(timer);resolve(window.kakao.maps);});};script.onerror=()=>{clearTimeout(timer);reject(Error('지도를 불러오지 못했어요.'));};document.head.append(script);}).catch(e=>{window.__journalKakao=null;window.__journalKakaoKey=null;throw e;});}return window.__journalKakao;}
  updateNameState(){const el=this.$('locNameState');if(!el)return;const name=this.$('locationName').value.trim(),sug=this.locNameSuggested||'',addr=this.draftLocation?.address||'';let st,msg,ic;if(!this.draftLocation||!name){st='empty';ic='info';msg='이름을 입력해 주세요.';}else if(name===addr){st='warn';ic='warn';msg='주소가 이름으로 저장돼요. 기억하기 쉬운 이름으로 바꿔 보세요.';}else if(name==='직접 지정한 위치'){st='warn';ic='warn';msg='임시 이름이에요. 원하는 이름으로 바꿔 주세요.';}else if(sug&&name!==sug){st='manual';ic='pencil';msg='직접 입력한 이름으로 저장돼요.';}else{st='auto';ic='check';msg='검색된 이름이에요. 바꾸려면 직접 수정하세요.';}el.dataset.state=st;el.innerHTML=jIcon(ic)+' '+msg;this.$('locNameReset').hidden=!(this.draftLocation&&sug&&name!==sug&&st==='manual');}
  setLocMode(){}
  hasPinnedLocation(){
    return Number.isFinite(this.draftLocation?.latitude)&&Number.isFinite(this.draftLocation?.longitude);
  }
  syncChargeEditHint(){
    const hint=this.editLocationHint;
    const proposed=!!hint&&this.draftLocation===hint;
    this.$('useGpsSuggestion').hidden=!proposed;
    this.$('placeQuery').placeholder=this.editing&&this.recordMode==='charging'&&this.hasPinnedLocation()
      ?'충전소 또는 상호명·주소':'상호명 또는 도로명 주소';
    if(proposed){
      const time=new Intl.DateTimeFormat('ko-KR',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Seoul'}).format(new Date(hint.measuredAt));
      this.$('locationHint').textContent=`마지막 차량 GPS · ${time}. 실제 충전소를 확인해 주세요.`;
      if(!hint.address)this.$('selectedLocAddress').textContent='이 좌표의 주소를 찾지 못했어요.';
    }
  }
  async loadChargeEditHint(record){
    const generation=this.locationGeneration;
    const entry=this.entry;
    try{
      const point=await this.call('location/edit_hint',{entry_id:entry,record_id:record.id});
      if(!point||entry!==this.entry||generation!==this.locationGeneration||this.editing!==record||
        !this.$('recordDialog').open||this.$('placeQuery').value.trim()||
        !Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)||!Number.isFinite(Date.parse(point.measured_at)))return;
      this.editLocationHint={name:record.location?.name||'',address:point.address||record.location?.address||'',latitude:point.latitude,longitude:point.longitude,measuredAt:point.measured_at};
      this.draftLocation=this.editLocationHint;
      this.renderLocation();
    }catch{
      // The editor remains usable when HA has no hint or is awaiting a backend restart.
    }
  }
  useChargeEditHint(){
    if(!this.editLocationHint||this.draftLocation!==this.editLocationHint)return;
    const {latitude,longitude,address}=this.editLocationHint;
    const name=this.$('locationName').value.trim()||address||'직접 지정한 위치';
    this.setLocation({name,address,latitude,longitude});
  }
  clearPlaceSearchResults(){
    this.placeSearchRequest=(this.placeSearchRequest||0)+1;
    this.$('placeResults').replaceChildren();
    this.$('placeSearch').disabled=false;
  }
  renderLocationSummary(name=this.$('locationName').value.trim()||this.draftLocation?.name||''){const d=this.draftLocation,text=[name,d?.address].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · ')||(d?.latitude!=null?'지도에서 직접 지정한 위치':'');this.$('locationSummary').textContent=text;this.$('locationSummary').hidden=!text;const placed=hasPlace(d);this.$('removeLocation').hidden=!placed;this.$('locEdit').hidden=!placed;}
  // The entering device's location is only a map starting point; it never becomes the record's pin by itself.
  recentDevicePosition(){const p=this.devicePosition;return p&&Date.now()-p.at<300000?p:null;}
  rememberDevicePosition(point){this.devicePosition={latitude:point.coords.latitude,longitude:point.coords.longitude,at:Date.now()};return this.devicePosition;}
  centerOnDevice(maps,generation){if(this.locatingDevice||!navigator.geolocation)return;this.locatingDevice=true;navigator.geolocation.getCurrentPosition(point=>{this.locatingDevice=false;const p=this.rememberDevicePosition(point);if(generation===this.locationGeneration&&this.locationMap&&this.draftLocation&&this.draftLocation.latitude==null&&this.$('recordDialog').open)this.locationMap.setCenter(new maps.LatLng(p.latitude,p.longitude));},()=>{this.locatingDevice=false;},{enableHighAccuracy:false,maximumAge:300000,timeout:8000});}
  openLocationSheet(){if(!this.draftLocation){this.draftLocation=emptyLocation();this.renderLocation();}this.sheetScroll=this.$('recordDialog').querySelector('.modal-scroll-body').scrollTop;this.$('recordDialog').classList.add('loc-sheet-open');this.showLocationMap();setTimeout(()=>this.$('placeQuery').focus(),50);}
  closeLocationSheet(){this.clearPlaceSearchResults();this.$('recordDialog').classList.remove('loc-sheet-open');this.$('recordDialog').querySelector('.modal-scroll-body').scrollTop=this.sheetScroll||0;if(!hasPlace(this.draftLocation)){this.locationGeneration=(this.locationGeneration||0)+1;this.draftLocation=null;this.renderLocation();}else{this.renderLocationSummary();this.showLocationMiniMap();}}
  syncTimeClear(){const input=this.$('recordForm')?.elements.time,button=this.$('clearTime');if(input&&button)button.hidden=!input.value;}
  syncLocState(){const sec=this.$('selectedLocSection');if(sec)sec.classList.toggle('has-loc',!!(this.draftLocation&&(this.draftLocation.address||this.draftLocation.latitude!=null)));this.updateNameState();this.renderFavorite();this.syncChargeEditHint();}
  // Favorite chargers (EV only): the charger the user usually uses at a spot names later automatic charges there.
  favoriteEligible(){return this.favoritesSupported!==false&&this.recordMode==='charging'&&this.entries.find(e=>e.entry_id===this.entry)?.fuel==='electric';}
  async loadFavorites(){if(this.favoriteEligible()){const entry=this.entry;try{const list=await this.call('favorite/list',{entry_id:entry});if(entry!==this.entry)return;this.favorites=Array.isArray(list)?list:[];this.favoritesSupported=true;}catch{this.favorites=[];this.favoritesSupported=false;}}this.renderFavorite();}
  favoriteFor(place){if(!place)return null;const name=(this.$('locationName').value||place.name||'').trim();return (this.favorites||[]).find(f=>{const l=f.location;return place.station_id||l.station_id?place.station_id===l.station_id&&(place.provider||'')===(l.provider||''):l.name===name&&(l.address||'')===(place.address||'');})||null;}
  renderFavorite(){
    const row=this.$('favoriteRow');if(!row)return;
    const eligible=this.favoriteEligible(),d=this.draftLocation,placed=!!(d&&(d.address||d.latitude!=null)),existing=eligible&&placed?this.favoriteFor(d):null,box=this.$('favoritePlace');
    row.hidden=!(eligible&&placed);
    if(!this.favoriteTouched)box.checked=!!existing;
    row.classList.toggle('on',box.checked);
    this.$('favoriteTitle').textContent=existing?(box.checked?'자주 가는 충전소로 등록돼 있어요':'저장하면 즐겨찾기에서 빼요'):'자주 가는 충전소로 등록';
    this.$('favoriteHint').textContent=existing&&!box.checked?'이미 기록된 위치 이름은 그대로 둬요.':'여기서 다시 충전하면 이 이름으로 자동 기록해요.';
    this.$('favoritePastRow').hidden=row.hidden||!box.checked;
    const list=this.$('favoritePlaces'),items=eligible?(this.favorites||[]):[];list.hidden=!items.length;
    this.$('favoriteCount').textContent=String(items.length);
    const body=this.$('favoriteList'),markup=items.map((f,i)=>`<span class="favorite-chip"><button type="button" class="favorite-chip-pick" data-favorite="${i}">${esc(f.location.name)}</button><button type="button" class="favorite-chip-remove" data-favorite-remove="${i}" aria-label="${esc(f.location.name)} 즐겨찾기 삭제">${jIcon('x')}</button></span>`).join('');
    if(body.innerHTML!==markup)body.innerHTML=markup;
    if(!items.length)this.closeFavoriteDropdown();
  }
  closeFavoriteDropdown(){this.$('favoritePlaces')?.querySelector('details')?.removeAttribute('open');}
  async pickFavorite(event){
    const pick=event.target.closest('[data-favorite]'),remove=event.target.closest('[data-favorite-remove]');
    if(pick){this.closeFavoriteDropdown();const place={...this.favorites[Number(pick.dataset.favorite)].location};this.favoriteTouched=false;if(!this.draftLocation)this.draftLocation=emptyLocation();let maps=null;try{maps=await this.kakaoMaps();}catch{}this.setLocation(place,maps);return;}
    if(!remove)return;const favorite=this.favorites[Number(remove.dataset.favoriteRemove)];
    if(!favorite||!await this.ask(`${favorite.location.name} 즐겨찾기를 삭제할까요? 이미 기록된 위치 이름은 그대로 둬요.`))return;
    try{await this.waiting(remove,()=>this.call('favorite/delete',{entry_id:this.entry,favorite_id:favorite.id}));}catch(e){this.$('recordError').textContent=e.message||'즐겨찾기를 삭제하지 못했어요.';}
    this.favoriteTouched=false;await this.loadFavorites();
  }
  async syncFavorite(recordId,location){
    if(!this.favoriteEligible()||!location||!(location.address||location.latitude!=null))return;
    const existing=this.favoriteFor(location),wanted=this.$('favoritePlace').checked;
    try{
      // Saving again at a favorite also learns this record's charge-start position.
      if(wanted&&location.name)await this.call('favorite/save',{entry_id:this.entry,location,record_id:recordId,apply_past:this.$('favoritePast').checked});
      else if(!wanted&&existing&&this.favoriteTouched)await this.call('favorite/delete',{entry_id:this.entry,favorite_id:existing.id});
    }catch(e){throw new Error('기록은 저장했지만 즐겨찾기를 반영하지 못했어요. '+(e.message||''));}
  }
  renderLocation(){this.locationGeneration=(this.locationGeneration||0)+1;const hasLoc=!!this.draftLocation;this.$('addLocation').hidden=hasLoc;this.$('locationEditor').hidden=!hasLoc;this.clearPlaceSearchResults();const addr=this.draftLocation?.address||'',name=this.draftLocation?.name||'';this.renderLocationSummary(name);if(this.$('selectedLocAddress')){if(addr){this.$('selectedLocAddress').textContent=addr;this.$('selectedLocAddress').classList.remove('empty');}else if(this.draftLocation?.latitude!=null){this.$('selectedLocAddress').textContent='지도에서 직접 지정한 위치';this.$('selectedLocAddress').classList.remove('empty');}else{this.$('selectedLocAddress').textContent='장소를 찾거나 지도를 눌러 주세요.';this.$('selectedLocAddress').classList.add('empty');}}if(!this.draftLocation){this.locationMap=null;this.locationMarker=null;this.locNameSuggested='';this.$('locationMap').replaceChildren();this.showLocationMiniMap();this.syncLocState();return;}this.locNameSuggested=name;this.$('locationName').value=name;if(!this.$('placeQuery').value.trim()){this.$('placeQuery').value=name;}this.syncLocState();this.showLocationMap();this.showLocationMiniMap();}
  async showLocationMiniMap(){
    const el=this.$('locationMiniMap');if(!el)return;
    const d=this.draftLocation;
    if(!compactRecord()||!d||!Number.isFinite(d.latitude)||!Number.isFinite(d.longitude)||!this.$('recordDialog').open){el.hidden=true;el.replaceChildren();return;}
    const generation=this.locationGeneration;
    el.hidden=false;
    try{
      const maps=await this.kakaoMaps();
      if(generation!==this.locationGeneration||!this.$('recordDialog').open||!compactRecord())return;
      const pos=new maps.LatLng(d.latitude,d.longitude);
      el.replaceChildren();
      const map=new maps.Map(el,{center:pos,level:4,draggable:false,scrollwheel:false});
      const marker=new maps.Marker({position:pos});
      marker.setMap(map);
    }catch{el.hidden=true;el.replaceChildren();}
  }
  async showLocationMap(){const generation=this.locationGeneration;try{const maps=await this.kakaoMaps();if(generation!==this.locationGeneration||!this.draftLocation||!this.$('recordDialog').open)return;const here=this.recentDevicePosition(),lat=this.draftLocation.latitude??here?.latitude??37.5665,lon=this.draftLocation.longitude??here?.longitude??126.978;this.$('locationMap').replaceChildren();this.$('locationMap').style.display='block';this.locationMap=new maps.Map(this.$('locationMap'),{center:new maps.LatLng(lat,lon),level:4});this.locationMarker=new maps.Marker({position:new maps.LatLng(lat,lon)});if(this.draftLocation.latitude!=null)this.locationMarker.setMap(this.locationMap);maps.event.addListener(this.locationMap,'click',e=>{if(!this.draftLocation)return;this.setLocation({name:this.$('locationName').value||'직접 지정한 위치',address:'',latitude:e.latLng.getLat(),longitude:e.latLng.getLng()},maps);});const d=this.draftLocation;this.$('locationHint').textContent=d.latitude!=null?'핀 위치가 다르면 지도를 눌러 옮길 수 있어요.':d.name||d.address?'장소명만 보존된 기록이에요. 검색해서 맞는 장소를 고르면 핀이 기록돼요.':'검색하거나 지도를 눌러 핀을 꽂아요.';if(d.latitude==null&&!here)this.centerOnDevice(maps,generation);this.syncChargeEditHint();}catch(e){this.$('locationMap').replaceChildren();this.$('locationMap').style.display='none';this.$('locationHint').textContent=e.message;}}
  setLocation(place,maps){this.clearPlaceSearchResults();this.editLocationHint=null;this.locationGeneration=(this.locationGeneration||0)+1;this.draftLocation={...place,selection_source:'manual'};this.setDraftDirty(true);if(!place.address||!this.locNameKeep)this.locNameSuggested=place.name;this.$('locationName').value=place.name;if(place.latitude!=null)this.$('locationHint').textContent='핀 위치가 다르면 지도를 눌러 옮길 수 있어요.';this.renderLocationSummary(place.name);if(this.$('selectedLocAddress')){if(place.address){this.$('selectedLocAddress').textContent=place.address;this.$('selectedLocAddress').classList.remove('empty');}else if(place.latitude!=null){this.$('selectedLocAddress').textContent='지도에서 직접 지정한 위치';this.$('selectedLocAddress').classList.remove('empty');}else{this.$('selectedLocAddress').textContent='장소를 찾거나 지도를 눌러 주세요.';this.$('selectedLocAddress').classList.add('empty');}}if(this.locationMap&&this.locationMarker&&maps&&place.latitude!=null&&place.longitude!=null){const pos=new maps.LatLng(place.latitude,place.longitude);this.locationMarker.setPosition(pos);this.locationMarker.setMap(this.locationMap);this.locationMap.setCenter(pos);}this.syncLocState();this.refreshStationPrice();}
  async openLocationPicker(){try{const maps=await this.kakaoMaps();if(!this.draftLocation||!this.$('recordDialog').open)return;this.$('locationMap').style.display='block';if(!this.locationMap){this.locationMap=new maps.Map(this.$('locationMap'),{center:new maps.LatLng(37.5665,126.978),level:4});this.locationMarker=new maps.Marker({position:new maps.LatLng(37.5665,126.978)});maps.event.addListener(this.locationMap,'click',e=>this.setLocation({name:this.$('locationName').value||'직접 지정한 위치',address:'',latitude:e.latLng.getLat(),longitude:e.latLng.getLng()},maps));}this.$('locationHint').textContent='지도를 눌러 핀을 꽂아 주세요. 다시 누르면 옮겨져요.';}catch(e){this.$('locationHint').textContent=e.message;}}
  async searchLocation(){
    const input=this.$('placeQuery');
    const query=input.value.trim();
    if(!query){this.clearPlaceSearchResults();return;}
    const search=this.$('placeSearch');
    if(search.disabled)return;
    this.clearPlaceSearchResults();
    const request=this.placeSearchRequest;
    const generation=this.locationGeneration;
    const entry=this.entry;
    const current=()=>request===this.placeSearchRequest&&this.$('recordDialog').open&&
      generation===this.locationGeneration&&entry===this.entry&&input.value.trim()===query;
    const results=this.$('placeResults');
    const header=document.createElement('div');
    header.className='viewport-results-header';
    const count=document.createElement('span');
    count.setAttribute('role','status');
    count.textContent='지도 범위에서 검색 중';
    const close=document.createElement('button');
    close.type='button';close.className='viewport-results-close';close.textContent='닫기';
    close.onclick=()=>{this.clearPlaceSearchResults();input.focus();};
    header.append(count,close);
    const items=document.createElement('div');
    items.className='viewport-results-items';items.tabIndex=0;
    items.setAttribute('aria-label','장소 검색 결과');
    const more=document.createElement('button');
    more.type='button';more.className='viewport-results-more';more.textContent='더 보기';more.hidden=true;
    results.append(header,items,more);
    const showMessage=text=>{
      const notice=document.createElement('span');
      notice.className='viewport-results-message';notice.textContent=text;
      items.replaceChildren(notice);
    };
    search.disabled=true;
    try{
      const maps=await this.kakaoMaps();
      if(!current())return;
      if(!this.locationMap)await this.showLocationMap();
      if(!current())return;
      const map=this.locationMap;
      if(!map?.getBounds)throw new Error('지도 범위를 확인하지 못했어요.');
      const bounds=map.getBounds(),sw=bounds.getSouthWest(),ne=bounds.getNorthEast();
      const within=(lat,lon)=>lat>=sw.getLat()&&lat<=ne.getLat()&&lon>=sw.getLng()&&lon<=ne.getLng();
      const pin=this.draftLocation;
      const origin=this.hasPinnedLocation()&&within(pin.latitude,pin.longitude)
        ?new maps.LatLng(pin.latitude,pin.longitude):map.getCenter();
      if(this.placeSearchMap!==map){
        this.placeSearchMap=map;
        maps.event.addListener(map,'bounds_changed',()=>{
          if(this.locationMap===map&&results.childElementCount)this.clearPlaceSearchResults();
        });
      }
      const chargersOnly=this.recordMode==='charging'&&
        /^(?:주변|근처)?(?:전기차|전기자동차|충전소|전기차충전소|전기자동차충전소)$/.test(query.replace(/\s+/g,''));
      const {candidates,truncated}=await this.mapPlaceCandidates(maps,bounds,origin,within,query,chargersOnly,current);
      if(!current())return;
      count.textContent=`이 지도 영역 · ${candidates.length.toLocaleString('ko-KR')}곳${truncated?' 표시':''}`;
      if(!candidates.length){
        showMessage('현재 지도 범위에 결과가 없어요. 지도를 이동하거나 검색어를 바꿔 보세요.');
        return;
      }
      let shown=0;
      more.onclick=()=>{
        if(!current())return;
        const next=candidates.slice(shown,shown+8);
        const firstNewItem=items.children.length;
        for(const {place,distance} of next){
          const button=document.createElement('button');
          button.type='button';button.className='place-result-item';
          const name=document.createElement('span');
          name.className='place-result-name';name.textContent=place.name;
          const detail=document.createElement('span');
          detail.className='place-result-addr';
          const formatted=distance<1000?`${Math.round(distance).toLocaleString('ko-KR')}m`:`${(distance/1000).toFixed(1)}km`;
          detail.textContent=[formatted,place.address].filter(Boolean).join(' · ');
          button.append(name,detail);
          button.onclick=()=>{if(current())this.setLocation(place,maps);};
          items.append(button);
        }
        shown+=next.length;
        more.hidden=shown>=candidates.length;
        if(firstNewItem)items.children[firstNewItem].focus();
      };
      more.onclick();
    }catch(e){
      if(current()){count.textContent='장소 검색';showMessage(e.message||'검색에 실패했어요. 다시 시도해 주세요.');}
    }finally{
      if(request===this.placeSearchRequest){
        search.disabled=false;
        if(!current())results.replaceChildren();
      }
    }
  }
  async mapPlaceCandidates(maps,bounds,origin,within,query,chargersOnly,current){
    const service=new maps.services.Places();
    const candidates=new Map();
    const radians=value=>value*Math.PI/180;
    const latitude=origin.getLat(),longitude=origin.getLng();
    const add=(name,address,x,y,stationId)=>{
      const lat=Number(y),lon=Number(x);
      if(!name||!within(lat,lon))return;
      const north=Math.sin(radians(lat-latitude)/2),east=Math.sin(radians(lon-longitude)/2);
      const h=north**2+Math.cos(radians(latitude))*Math.cos(radians(lat))*east**2;
      const distance=12742000*Math.asin(Math.min(1,Math.sqrt(h)));
      const place={name:name.slice(0,200),address:(address||'').slice(0,300),latitude:lat,longitude:lon,provider:'kakao'};
      if(stationId)place.station_id=String(stationId).slice(0,100);
      candidates.set(stationId||`${name}:${x}:${y}`,{place,distance});
    };
    let hasMore=false;
    for(let page=1;page<=3&&current();page++){
      const [data,status,pagination]=await new Promise(resolve=>service.keywordSearch(
        chargersOnly?'전기차 충전소':query,(...response)=>resolve(response),
        {bounds,location:origin,sort:maps.services.SortBy.DISTANCE,size:15,page}
      ));
      if(!current())break;
      hasMore=!!pagination?.hasNextPage;
      if(status===maps.services.Status.ZERO_RESULT)break;
      if(status!==maps.services.Status.OK)throw new Error('장소를 불러오지 못했어요. 다시 검색해 주세요.');
      for(const row of data){
        const category=(row.category_name||'').replace(/\s+/g,'');
        if(chargersOnly&&!/(전기차|전기자동차)충전소/.test(category))continue;
        add(row.place_name,row.road_address_name||row.address_name,row.x,row.y,row.id);
      }
      if(!hasMore)break;
    }
    if(!candidates.size&&!chargersOnly&&current()){
      const [kwData,kwStatus]=await new Promise(resolve=>service.keywordSearch(query,(...response)=>resolve(response),{size:15,page:1}));
      if(kwStatus===maps.services.Status.OK&&current()){
        for(const row of kwData){
          const lat=Number(row.y),lon=Number(row.x);
          if(!row.place_name||!Number.isFinite(lat)||!Number.isFinite(lon))continue;
          const north=Math.sin(radians(lat-latitude)/2),east=Math.sin(radians(lon-longitude)/2);
          const h=north**2+Math.cos(radians(latitude))*Math.cos(radians(lat))*east**2;
          const distance=12742000*Math.asin(Math.min(1,Math.sqrt(h)));
          const place={name:row.place_name.slice(0,200),address:(row.road_address_name||row.address_name||'').slice(0,300),latitude:lat,longitude:lon,provider:'kakao'};
          if(row.id)place.station_id=String(row.id).slice(0,100);
          candidates.set(row.id||`${row.place_name}:${row.x}:${row.y}`,{place,distance});
        }
      }
    }
    if(!candidates.size&&!chargersOnly&&current()){
      const [data,status]=await new Promise(resolve=>new maps.services.Geocoder().addressSearch(query,(...response)=>resolve(response)));
      if(status===maps.services.Status.OK&&current()){
        for(const row of data){
          const address=row.road_address?.address_name||row.address_name||row.address?.address_name;
          add(row.road_address?.building_name||address,address,row.x,row.y);
        }
      }
    }
    return {candidates:[...candidates.values()].sort((a,b)=>a.distance-b.distance),truncated:hasMore};
  }
  setDraftDirty(dirty){
    this.draftDirty=dirty;
    this.updateSaveButtonVisibility();
  }
  updateSaveButtonVisibility(){
    const btn=this.$('save');
    if(!btn)return;
    if(this.editing){
      btn.hidden=!this.draftDirty;
    }else{
      btn.hidden=false;
    }
  }
  formFields(){const mode=this.recordMode||'maintenance',kind=this.$('kind').value||'expense',form=this.$('recordForm'),dedicated=mode!=='maintenance';
    const visible=new Set(['dateField','memoField','recordPhotoField',...(this.editing?.import_source?['importSourceDetails']:[])]);
    if(!dedicated){for(const id of ['categoryField','subcategoryField','amountField','odometerField','recordLocationField'])visible.add(id);if((this.$('recordForm')?.elements?.category?.value||'maintenance')==='maintenance')visible.add('consumableTagsField');}
    if(['washing','refueling','charging'].includes(mode)){visible.add('amountField');visible.add('recordLocationField');}
    if(mode==='accident'){visible.add('amountField');}
    if(mode==='washing')visible.add('odometerField');
    if(mode==='refueling')for(const id of ['odometerField','fuelTypeField','unitPriceField','fuelLitersField','tankModeField','washCostField'])visible.add(id);
    if(mode==='charging')for(const id of ['odometerField','billedField','unitPriceField'])visible.add(id);
    if(mode==='trip'){visible.clear();for(const id of ['dateField','timeField','odometerField','recordPhotoField'])visible.add(id);}
    if(kind==='charge')for(const id of ['chargeField','modeField','billedField','startField','endField','socStartField','socEndField'])visible.add(id);
    visible.add('timeField');for(const id of ['timeField','memoField','recordPhotoField','importSourceDetails','categoryField','subcategoryField','amountField','recordLocationField','odometerField','distanceField','energyField','chargeField','modeField','billedField','startField','endField','socStartField','socEndField','driveModeField','fuelTypeField','unitPriceField','fuelLitersField','tankModeField','washCostField']){const field=this.$(id);field.hidden=!visible.has(id);for(const control of field.querySelectorAll('input:not([type=file]),select,textarea'))control.disabled=field.hidden;}
    form.elements.odometer_km.required=mode==='trip';this.$('odometerField').childNodes[0].textContent=mode==='trip'?'계기판 누적거리 · km':'계기판 누적거리 · km (선택)';
    form.elements.fuel_type.required=mode==='refueling';this.$('actualKrw').required=!['trip','accident'].includes(mode);this.$('amountField').childNodes[0].textContent={refueling:'주유금액 · 원',charging:'충전금액 · 원',washing:'세차비 · 원',accident:'사고 처리 금액 · 원 (선택)'}[mode]||'실제 금액 · 원';
    this.$('billedField').childNodes[0].textContent='충전량 · kWh';this.estimateChargeUnitPrice();
    const container=form.querySelector('.fields');this.originalFieldOrder=this.originalFieldOrder||[...container.children];for(const node of this.originalFieldOrder)container.append(node);
    if(dedicated){const order=mode==='refueling'?['dateField','odometerField','fuelTypeField','unitPriceField','amountField','fuelLitersField','tankModeField','washCostField','driveModeField','distanceField',...(mode==='accident'?['recordPhotoField']:[]),'memoField',...(mode!=='accident'?['recordPhotoField']:[]),'importSourceDetails']:['dateField','odometerField','amountField','billedField','unitPriceField','fuelTypeField','fuelLitersField','tankModeField','washCostField','driveModeField','distanceField',...(mode==='accident'?['recordPhotoField']:[]),'memoField',...(mode!=='accident'?['recordPhotoField']:[]),'importSourceDetails'];for(const id of order){const node=this.$(id);if(node)container.append(node);}}
    if(mode==='trip'){container.append(this.$('memoField'),this.$('recordPhotoField'));}
    this.$('recordPhotoField').querySelector('small').textContent=`사진당 20MiB 이하, 최대 ${this.getPhotoLimit()}장. 저장할 때 축소·압축해요.`;
    this.updateSaveButtonVisibility();
  }
  getPhotoLimit(){
    if(this.recordMode==='trip')return 1;
    if(this.recordMode==='accident')return 10;
    const cat=this.recordMode==='refueling'?'refueling':this.recordMode==='charging'?'charging':this.recordMode==='washing'?'washing':this.recordMode==='accident'?'accident':this.$('recordForm')?.elements?.category?.value;
    if(this.recordMode==='maintenance'||cat==='maintenance'||cat==='tuning')return 25;
    return 5;
  }
  renderSelectedPhotos(){
    for(const url of this.photoURLs||[])URL.revokeObjectURL(url);
    this.photoURLs=[];this.$('photoPreview').replaceChildren();const generation=this.photoPreviewGeneration=(this.photoPreviewGeneration||0)+1;
    const existing=(this.editing?.attachments||[]).filter(p=>!this.removedPhotoIds?.has(p.id));
    const photoNote=this.$('recordPhotoField')?.querySelector('small');if(photoNote)photoNote.textContent=`사진당 20MiB 이하, 최대 ${this.getPhotoLimit()}장. 저장할 때 축소·압축해요.`;
    this.$('photoCount').textContent=`${(this.selectedPhotos?.length||0)+existing.length}/${this.getPhotoLimit()}`;
    this.$('clearPhotos').hidden=!this.selectedPhotos?.length;
    this.$('recordError').textContent='';
    for(const photo of existing){
      const item=document.createElement('div'),img=document.createElement('img'),button=document.createElement('button');
      item.className='photo-thumb-wrapper';img.alt=photo.name||'저장된 사진';
      button.type='button';button.className='btn-thumb-remove';button.innerHTML=jIcon('x');button.setAttribute('aria-label',(photo.name||'저장된')+' 사진 삭제');
      button.onclick=e=>{e.preventDefault();this.removedPhotoIds.add(photo.id);this.setDraftDirty(true);this.renderSelectedPhotos();};
      item.append(img,button);this.$('photoPreview').append(item);
      Promise.resolve().then(()=>this._hass.fetchWithAuth(`/api/carrot_ha/v1/journal/${encodeURIComponent(this.entry)}/attachments/${encodeURIComponent(photo.id)}`)).then(async response=>{
        if(!response.ok)throw Error('사진을 불러오지 못했어요.');const blob=await response.blob();
        if(generation!==this.photoPreviewGeneration||!this.$('recordDialog').open||!this.isConnected)return;
        const url=URL.createObjectURL(blob);this.photoURLs.push(url);img.src=url;
      }).catch(()=>{if(generation===this.photoPreviewGeneration)img.alt='불러오지 못한 사진 · '+(photo.name||'');});
    }
    for(const [index,file] of (this.selectedPhotos||[]).entries()){
      const item=document.createElement('div'),img=document.createElement('img'),button=document.createElement('button');
      item.className='photo-thumb-wrapper';
      const url=URL.createObjectURL(file);this.photoURLs.push(url);img.src=url;img.alt=file.name;
      button.type='button';button.className='btn-thumb-remove';button.innerHTML=jIcon('x');button.setAttribute('aria-label',file.name+' 사진 선택 취소');
      button.onclick=e=>{e.preventDefault();this.selectedPhotos.splice(index,1);this.$('photos').value='';this.renderSelectedPhotos();this.setDraftDirty(true);};
      item.append(img,button);this.$('photoPreview').append(item);
    }
  }
  chooseRecordType(){const ice=this.isCombustion();const choices=[[ice?'refueling':'charging',ice?'주유 기록':'충전 기록'],['maintenance','정비/기타 기록'],['washing','세차 기록'],['trip','주행 기록'],['accident','사고 기록'],...(ice?[['receipt','주유 영수증 촬영']]:[])];this.$('recordTypeChoices').innerHTML=choices.map(([key,label])=>`<button type="button" class="type-card" data-record-type="${key}"><div class="type-icon-box tint-${key==='refueling'?'energy':key}">${recordTypeIcons[key]||''}</div><div class="type-text-wrap"><span class="type-main-title">${esc(label)}</span><span class="type-sub-title">${esc(recordTypeDescs[key]||'')}</span></div><span class="type-chevron">${jIcon('right')}</span></button>`).join('');this.$('recordTypeDialog').showModal();}
  estimateFuelLiters(){if(this.recordMode!=='refueling'||this.fuelLitersEdited||this.suppressFuelEstimation)return;const f=this.$('recordForm').elements,amount=Number(f.actual_krw.value.replaceAll(',','')),price=Number(f.unit_price_krw.value.replaceAll(',',''));if(amount>0&&price>0){f.fuel_liters.value=(amount/price).toFixed(3);this.fuelQuantitySource='estimated';}}
  // Gray placeholder only: the saved record keeps no derived price, the ledger computes the same whole-won value.
  // 직접 추가한 충전에만 쓴다. 자동 기록은 차가 측정한 종류를 그대로 쓴다.
  setChargeType(type){this.chargeType=['slow','fast'].includes(type)?type:'';for(const b of this.$('chargeType').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.type===this.chargeType);}
  estimateChargeUnitPrice(){const f=this.$('recordForm').elements,amount=Number(f.actual_krw.value.replace(/[^\d]/g,'')),kwh=Number(f.billed_charge_kwh.value);f.unit_price_krw.placeholder=this.recordMode==='charging'&&amount>0&&kwh>0?Math.round(amount/kwh).toLocaleString('ko-KR'):'0';}
  recalcChargeFields(source){
    if(this.recordMode!=='charging')return;
    const f=this.$('recordForm').elements,t=this.chargeTouched||{amount:false,kwh:false,price:false};
    const parseVal=el=>{const r=String(el?.value||'').replace(/[^\d.]/g,'');if(!r)return null;const n=Number(r);return Number.isFinite(n)?n:null;};
    const amt=parseVal(f.actual_krw),kwh=parseVal(f.billed_charge_kwh),price=parseVal(f.unit_price_krw);
    if(source==='amount'||source==='kwh'){
      if(!t.price&&amt>0&&kwh>0)f.unit_price_krw.value=Math.round(amt/kwh).toLocaleString('ko-KR');
      else if(source==='amount'&&!t.kwh&&amt>0&&price>0)f.billed_charge_kwh.value=(amt/price).toFixed(2);
      else if(source==='kwh'&&!t.amount&&kwh>0&&price>0)f.actual_krw.value=Math.round(kwh*price).toLocaleString('ko-KR');
    }else if(source==='price'){
      if(!t.amount&&kwh>0&&price>0)f.actual_krw.value=Math.round(kwh*price).toLocaleString('ko-KR');
      else if(!t.kwh&&amt>0&&price>0)f.billed_charge_kwh.value=(amt/price).toFixed(2);
    }
    this.estimateChargeUnitPrice();
  }
  markAutoFilled(labelId,inputElem){
    if(inputElem)inputElem.classList.add('auto-filled');
    const label=this.$(labelId);
    if(label&&!label.querySelector('.auto-filled-badge')){
      const badge=document.createElement('span');
      badge.className='auto-filled-badge';badge.textContent='자동입력';
      label.append(badge);
    }
  }
  unmarkAutoFilled(labelId,inputElem){
    if(inputElem)inputElem.classList.remove('auto-filled');
    const label=this.$(labelId);
    if(label){const b=label.querySelector('.auto-filled-badge');if(b)b.remove();}
  }
  markAutoFilledLocation(){
    const sec=this.$('selectedLocSection');
    if(sec){
      sec.classList.add('loc-auto-filled');
      if(!sec.querySelector('.auto-filled-badge')){
        const badge=document.createElement('span');
        badge.className='auto-filled-badge';badge.textContent='영수증 위치 자동인식';
        sec.querySelector('.selected-loc-badge')?.append(badge);
      }
    }
  }
  clearAutoFilledStyles(){
    for(const el of this.shadowRoot.querySelectorAll('.auto-filled'))el.classList.remove('auto-filled');
    for(const el of this.shadowRoot.querySelectorAll('.loc-auto-filled'))el.classList.remove('loc-auto-filled');
    for(const b of this.shadowRoot.querySelectorAll('.auto-filled-badge'))b.remove();
  }
  closeReceiptWaiting(){
    this.$('receiptWaitingDialog')?.close();
    const cam=this.$('receiptCameraInput');if(cam)cam.value='';
    const alb=this.$('receiptAlbumInput');if(alb)alb.value='';
  }
  cancelReceiptOcr(){
    this.ocrGeneration=(this.ocrGeneration||0)+1;
    if(this.ocrCloseTimer){clearTimeout(this.ocrCloseTimer);this.ocrCloseTimer=null;}
    if(this.ocrAbortController){this.ocrAbortController.abort();this.ocrAbortController=null;}
    const overlay=this.$('receiptOcrOverlay');if(overlay)overlay.hidden=true;
    if(this.isReceiptMode){
      this.isReceiptMode=false;
      this.$('recordDialog')?.close();
    }
  }
  async handleReceiptPhoto(file){
    if(!file)return;
    this.ocrGeneration=(this.ocrGeneration||0)+1;
    const currentGen=this.ocrGeneration;
    if(this.ocrCloseTimer){clearTimeout(this.ocrCloseTimer);this.ocrCloseTimer=null;}
    if(this.ocrAbortController)this.ocrAbortController.abort();
    this.ocrAbortController=new AbortController();
    const signal=this.ocrAbortController.signal;
    const overlay=this.$('receiptOcrOverlay'),statusText=this.$('ocrStatusText');
    const dot1=this.$('ocrDot1'),dot2=this.$('ocrDot2'),dot3=this.$('ocrDot3');
    if(overlay){overlay.hidden=false;overlay.style.opacity='1';}
    if(dot1)dot1.classList.add('active');if(dot2)dot2.classList.remove('active');if(dot3)dot3.classList.remove('active');
    if(statusText)statusText.textContent='영수증을 읽는 중이에요.';
    this.clearAutoFilledStyles();
    const f=this.$('recordForm').elements;
    if(!this.userEditedFields?.has('date'))f.date.value='';
    if(!this.userEditedFields?.has('fuel_type'))f.fuel_type.value='';
    if(!this.userEditedFields?.has('actual_krw'))f.actual_krw.value='';
    if(!this.unitPriceEdited)f.unit_price_krw.value='';
    if(!this.fuelLitersEdited)f.fuel_liters.value='';
    // Byte progress arrives per network chunk; paint at most once per frame.
    let pendingLoad=null,loadFrame=0;
    const stopLoadProgress=onReceiptOcrLoad(state=>{
      pendingLoad=state;
      if(loadFrame)return;
      loadFrame=requestAnimationFrame(()=>{
        loadFrame=0;
        if(signal.aborted||this.ocrGeneration!==currentGen)return;
        this.showOcrLoadProgress(pendingLoad);
      });
    });
    try{
      const onProgress=m=>{
        if(signal.aborted||this.ocrGeneration!==currentGen)return;
        if(m.status==='recognizing text'){
          this.showOcrLoadProgress(null);
          if(statusText)statusText.textContent='영수증을 읽는 중이에요.';
        }
      };
      const result=await runReceiptOcr(file,assetBase,onProgress,signal);
      stopLoadProgress();cancelAnimationFrame(loadFrame);
      if(signal.aborted||this.ocrGeneration!==currentGen||!this.$('recordDialog')?.open)return;

      if(dot2)dot2.classList.add('active');
      if(statusText)statusText.textContent='인식한 정보를 자동으로 입력하는 중이에요.';

      const parsed=result.parsed;
      this.suppressFuelEstimation=true;
      if(parsed.date&&!this.userEditedFields?.has('date')){f.date.value=parsed.date;this.markAutoFilled('dateField',f.date);}
      if(parsed.fuel_type&&!this.userEditedFields?.has('fuel_type')){f.fuel_type.value=parsed.fuel_type;this.markAutoFilled('fuelTypeField',f.fuel_type);}
      if(parsed.actual_krw&&!this.userEditedFields?.has('actual_krw')){f.actual_krw.value=Number(parsed.actual_krw).toLocaleString('ko-KR');this.markAutoFilled('amountField',f.actual_krw);}
      if(parsed.unit_price_krw&&!this.unitPriceEdited){
        f.unit_price_krw.value=Number(parsed.unit_price_krw).toLocaleString('ko-KR');
        this.unitPriceSource='receipt';
        this.markAutoFilled('unitPriceField',f.unit_price_krw);
      }
      if(parsed.fuel_liters&&!this.fuelLitersEdited){
        f.fuel_liters.value=parsed.fuel_liters;
        this.fuelQuantitySource='reported';
        this.markAutoFilled('fuelLitersField',f.fuel_liters);
      }
      if(parsed.station_name||parsed.station_address||parsed.station_phone){
        await this.matchAndApplyReceiptStation(parsed,signal);
      }
      this.suppressFuelEstimation=false;

      if(dot3)dot3.classList.add('active');
      if(statusText)statusText.textContent='자동 입력이 완료됐어요.';

      await new Promise(r=>setTimeout(r,450));
      if(signal.aborted||this.ocrGeneration!==currentGen||!this.$('recordDialog')?.open)return;
      if(overlay){
        overlay.style.opacity='0';
        this.ocrCloseTimer=setTimeout(()=>{
          if(this.ocrGeneration!==currentGen)return;
          overlay.hidden=true;this.ocrCloseTimer=null;
        },300);
      }
      if(this.$('receiptNotice')){
        const notice=this.$('receiptNotice');
        notice.hidden=false;
        const matchedCount=parsed?.confidence?.matched_fields?.length||0;
        if(matchedCount>0){
          notice.innerHTML=`<span>${jIcon('check')} 영수증에서 인식된 정보예요. 내용을 확인하고 [저장]을 눌러주세요.</span>`;
        }else{
          notice.innerHTML=`<span>${jIcon('info')} 영수증에서 명확한 정보를 찾지 못했어요. 직접 확인 후 입력해 주세요.</span>`;
        }
      }
    }catch(err){
      stopLoadProgress();cancelAnimationFrame(loadFrame);
      if(signal.aborted||this.ocrGeneration!==currentGen)return;
      this.showOcrLoadProgress(null);
      console.warn('[carrot-vehicle-journal] OCR processing failed:',err);
      if(overlay)overlay.hidden=true;
      if(this.$('receiptNotice')){
        const notice=this.$('receiptNotice');
        notice.hidden=false;
        notice.innerHTML=`<span>${jIcon('warn')} 영수증 정보를 인식하지 못했어요. 직접 입력해 주세요.</span>`;
      }
    }
  }
  // First use downloads the OCR models (about 29 MB); show bytes so a slow mobile link does not look stuck.
  showOcrLoadProgress(state){
    const box=this.$('ocrProgress'),statusText=this.$('ocrStatusText');
    if(!box)return;
    const downloading=state?.phase==='downloading',preparing=state?.phase==='preparing';
    box.hidden=!(downloading||preparing);
    if(box.hidden)return;
    const mb=n=>(n/1048576).toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1});
    const percent=downloading&&state.total?Math.min(100,Math.floor(state.loaded/state.total*100)):100;
    this.$('ocrProgressFill').style.width=`${percent}%`;
    this.$('ocrProgressBar').setAttribute('aria-valuenow',String(percent));
    if(statusText)statusText.textContent=downloading?'인식 모델을 내려받는 중이에요.':'인식 엔진을 준비하는 중이에요.';
    this.$('ocrProgressText').textContent=downloading?`${mb(state.loaded)} / ${mb(state.total)}MB · ${percent}% · 처음 한 번만 받아요`:'곧 인식을 시작해요';
  }
  async matchAndApplyReceiptStation(parsed,signal){
    try{
      const maps=await this.kakaoMaps();
      if(signal.aborted||!this.$('recordDialog')?.open)return;
      // Phone identifies the business, then address, then name; stop at the first confident match.
      const queries=[...new Set([parsed.station_phone,parsed.station_address,parsed.station_name].filter(q=>q&&q.length>=2).map(q=>q.slice(0,60)))];
      const info={station_name:parsed.station_name,station_address:parsed.station_address,station_phone:parsed.station_phone};
      let matched=null;
      for(const [index,query] of queries.entries()){
        let places=[];
        if(this.kakaoRestConfigured){
          // The HA search endpoint accepts one query per second
          if(index)await new Promise(r=>setTimeout(r,1100));
          if(signal.aborted||!this.$('recordDialog')?.open)return;
          places=await this.call('location/search',{query}).catch(()=>[]);
        }else if(maps?.services?.Places){
          places=await new Promise(resolve=>{
            new maps.services.Places().keywordSearch(query,(data,status)=>{resolve(status===maps.services.Status.OK?data:[]);});
          });
        }
        if(signal.aborted||!this.$('recordDialog')?.open)return;
        matched=matchStationFromReceipt(info,places||[]);
        if(matched)break;
      }
      if(matched){
        this.draftLocation={
          name:matched.name,
          address:matched.address,
          latitude:matched.latitude,
          longitude:matched.longitude,
          station_id:matched.station_id||null,
          selection_source:'receipt'
        };
        this.setDraftDirty(true);
        this.renderLocation();
        this.markAutoFilledLocation();
      }
    }catch(e){
      console.warn('[carrot-vehicle-journal] Station matching failed:',e);
    }
  }
  draftContent(){
    const place=this.draftLocation||{},text=value=>String(value??'').trim();
    // HA의 폼 elements는 이름으로만 읽을 수 있고 나열하면 오류가 나요.
    const fields=[...this.$('recordForm').querySelectorAll('input,select,textarea')].filter(el=>el.name&&!['file','button','submit'].includes(el.type)).map(el=>[el.name,['checkbox','radio'].includes(el.type)?el.checked:text(el.value).replaceAll(',','')]);
    return JSON.stringify([fields,text(place.name),text(place.address),place.latitude??null,place.longitude??null,(this.selectedPhotos||[]).map(f=>[f.name,f.size]),[...(this.removedPhotoIds||[])],!!this.favoriteTouched,this.chargeType||'']);
  }
  hasUnsavedRecord(){return this.$('recordDialog').open&&!this.$('save').disabled&&!this.refuelFlow&&!!this.draftDirty&&this.draftContent()!==this.openedDraft;}
  // 저장하지 않은 내용이 있으면 먼저 물어봐요.
  async closeRecord(){
    const dialog=this.$('recordDialog');
    if(!this.hasUnsavedRecord()){dialog.close();return;}
    if(this.askingClose)return;
    this.askingClose=true;
    const answer=await this.ask(this.editing?'수정한 내용을 저장할까요?':'작성한 내용을 저장할까요?',{yes:'저장',alt:'저장 안 함',no:'계속 작성'});
    this.askingClose=false;
    if(answer==='alt')dialog.close();
    else if(answer){dialog.classList.remove('loc-sheet-open');this.$('recordForm').requestSubmit();}
  }
  openRecord(record,mode,isReceipt=false){
    this.endRefuelFlow();
    this.closeFavoriteDropdown();
    this.isReceiptMode=isReceipt;
    this.clearAutoFilledStyles();
    if(this.$('receiptNotice'))this.$('receiptNotice').hidden=true;
    if(this.$('receiptOcrOverlay'))this.$('receiptOcrOverlay').hidden=true;
    this.editing=record||null;this.editLocationHint=null;this.pendingId=record?.id||uuid();this.$('recordForm').reset();this.recordMode=mode||(record?.kind==='trip'?'trip':['washing','accident','refueling','charging'].includes(record?.category)?record.category:'maintenance');this.fuelLitersEdited=!!record;this.fuelQuantitySource=record?.input?.fuel_quantity_source||'reported';this.unitPriceEdited=!!record;this.unitPriceSource=record?.input?.unit_price_source||'manual';this.unitPriceObserved=record?.input?.unit_price_observed_at;this.$('recordDialog').dataset.mode=this.recordMode;this.$('chargeType').hidden=this.recordMode!=='charging'||record?.origin==='automatic'||record?.kind==='charge';this.setChargeType(record?.input?.charge_mode);this.draftLocation=record?.location?{...record.location}:null;this.selectedPhotos=[];this.removedPhotoIds=new Set();this.renderSelectedPhotos();this.setDraftDirty(false);
    this.favoriteTouched=false;this.$('favoritePast').checked=false;this.loadFavorites();
    const form=this.$('recordForm');form.elements.date.value=isReceipt?'':new Date().toLocaleDateString('sv-SE');
    const input=record&&{...(record.input||{}),kind:record.input?.kind||record.kind,date:record.input?.date||record.accounting_date,category:record.input?.category||record.category,subcategory:record.input?.subcategory||record.subcategory,memo:record.input?.memo||record.memo,odometer_km:record.input&&Object.hasOwn(record.input,'odometer_km')?record.input.odometer_km:record.odometer_km??'',billed_charge_kwh:record.input&&Object.hasOwn(record.input,'billed_charge_kwh')?record.input.billed_charge_kwh:record.billed_charge_kwh??'',actual_krw:record.input?.actual_krw??(record.actual_krw??record.estimated_krw)};
    if(input)for(const [key,value] of Object.entries(input))if(form.elements[key]){let text=value??'';if(value&&['started_at','ended_at'].includes(key)){const time=new Date(value);text=new Date(time.getTime()-time.getTimezoneOffset()*60000).toISOString().slice(0,16);}if(['actual_krw','unit_price_krw','wash_cost_krw','odometer_km','distance_km'].includes(key)&&value!=null&&value!==''){text=Number(value).toLocaleString('ko-KR');}form.elements[key].value=text;}
    form.elements.time.value=record?(/^\d{2}:\d{2}$/.test(record.input?.time||'')?record.input.time:record.origin==='manual'&&record.input?.started_at?recordClock({input:{started_at:record.input.started_at}},this.data?.timezone):''):'';this.syncTimeClear();
    if(!record){form.elements.kind.value=this.recordMode==='trip'?'trip':'expense';form.elements.category.value=this.recordMode==='trip'?'maintenance':this.recordMode;}this.renderPartChips([]);const savedTags=new Set(Array.isArray(record?.input?.consumable_tags)?record.input.consumable_tags:(Array.isArray(record?.consumable_tags)?record.consumable_tags:[]));form.querySelectorAll('input[name="consumable_tag"]').forEach(cb=>{cb.checked=savedTags.has(cb.value);});if(form.elements.subcategory)form.elements.subcategory.dataset.autoTag='';const ctf=this.$('consumableTagsField');if(ctf)ctf.hidden=(['washing','refueling','charging','accident','trip'].includes(this.recordMode)||form.elements.category.value!=='maintenance');
    this.chargeAutoDefaults={};
    this.chargeTouched={amount:false,kwh:false,price:false};
    const fields=record?.import_source?.fields||{};for(const [source,target] of Object.entries({'주유량':'fuel_liters','단가':'unit_price_krw','누적주행거리':'odometer_km','충전량':'billed_charge_kwh'})){if(fields[source]!==undefined&&!form.elements[target].value){const val=String(fields[source]).replaceAll(',','');form.elements[target].value=target==='odometer_km'&&val!==''?Number(val).toLocaleString('ko-KR'):val;}}
    if(record?.input?.full_tank===false||String(fields['구분']||'').includes('부분'))form.elements.tank_mode.value='partial';
    const vehicleFuel=this.entries.find(e=>e.entry_id===this.entry)?.fuel;form.elements.fuel_type.value=record?.input?.fuel_type||(!isReceipt&&['gasoline','diesel'].includes(vehicleFuel)?vehicleFuel:'');

    if(record&&this.recordMode==='charging'){
      const fields=form.elements,correction=record.input||{},facts=record.automatic_charge||{};
      if(!fields.billed_charge_kwh.value&&!Object.hasOwn(correction,'billed_charge_kwh')){const quantity=record.billed_charge_kwh??facts.billed_charge_kwh??record.battery_charge_kwh??facts.battery_charge_kwh;if(quantity!=null){const shown=Number(Number(quantity).toFixed(1));fields.billed_charge_kwh.value=shown.toFixed(1);this.chargeAutoDefaults.billed_charge_kwh=shown;}}
      if(!fields.unit_price_krw.value&&!Object.hasOwn(correction,'unit_price_krw')&&record.unit_price?.krw!=null){fields.unit_price_krw.value=Number(record.unit_price.krw).toLocaleString('ko-KR');this.chargeAutoDefaults.unit_price_krw=Number(record.unit_price.krw);}
    }
    this.estimateChargeUnitPrice();
    this.$('dialogTitle').textContent={washing:'세차 기록',accident:'사고 기록',trip:'주행 기록',refueling:'주유 기록',charging:'충전 기록',maintenance:'정비/기타 기록'}[this.recordMode];
    this.$('importSourceDetails').hidden=!record?.import_source;this.$('importSourceFields').innerHTML=Object.entries(record?.import_source?.fields||{}).map(([key,value])=>`<div class="list-row"><span>${esc(key)}</span><span>${['금액','단가'].includes(key)&&value!==''?money(Number(String(value).replaceAll(',',''))):esc(value===''?'미입력':value)}</span></div>`).join('');this.formFields();this.renderSelectedPhotos();this.$('recordDialog').classList.remove('loc-sheet-open');const hasLocation=!['trip','accident'].includes(this.recordMode);if(hasLocation&&!this.draftLocation&&!compactRecord())this.draftLocation=emptyLocation();this.$('recordDialog').showModal();if(hasLocation)this.renderLocation();
    this.openedDraft=this.draftContent();
    if(record?.origin==='automatic'&&this.recordMode==='charging'&&record.location?.latitude==null)void this.loadChargeEditHint(record);
    if(!record&&['refueling','charging'].includes(this.recordMode)&&this.automaticLocations!==false&&!this.isReceiptMode)this.autoSelectStation();
  }
  async saveRecord(event){
    event.preventDefault();
    const name=this.$('locationName').value.trim();
    if(this.editLocationHint&&this.draftLocation===this.editLocationHint&&name)this.useChargeEditHint();
    const draft=this.draftLocation&&this.draftLocation!==this.editLocationHint?{...this.draftLocation,name}:null;
    const form=this.$('recordForm'),payload={kind:this.$('kind').value||'expense',date:form.elements.date.value,memo:form.elements.memo.value,location:draft&&(draft.name||draft.latitude!=null)?recordLocation(draft):null};
    if(!this.$('odometerField').hidden){const rawOdo=String(form.elements.odometer_km.value||'').replaceAll(',','');payload.odometer_km=rawOdo!==''?Number(rawOdo):null;}
    if(payload.kind==='expense'){payload.category=['refueling','charging','washing','accident'].includes(this.recordMode)?this.recordMode:form.elements.category.value;const ctags=[...form.querySelectorAll('input[name="consumable_tag"]:checked')].map(el=>el.value);if(payload.category==='maintenance'){const shown=this.maintenanceItems().map(item=>item.id),kept=(this.editing?.input?.consumable_tags||[]).filter(id=>!shown.includes(id));if(shown.length||kept.length)payload.consumable_tags=[...kept,...ctags];if(!form.elements.subcategory.value.trim()&&ctags.length)form.elements.subcategory.value=ctags.map(id=>this.maintenanceLabel(id)).filter(Boolean).join(' · ');}payload.subcategory=form.elements.subcategory.value;}
    if(this.recordMode==='refueling'){for(const key of ['fuel_liters','unit_price_krw','wash_cost_krw']){const raw=form.elements[key].value.replaceAll(',','');if(raw!=='')payload[key]=Number(raw);}payload.fuel_quantity_source=this.fuelQuantitySource||'reported';payload.unit_price_source=this.unitPriceSource||'manual';if(this.unitPriceSource==='opinet'&&this.unitPriceObserved)payload.unit_price_observed_at=this.unitPriceObserved;payload.full_tank=form.elements.tank_mode.value==='full';payload.fuel_type=form.elements.fuel_type.value;}
    if(this.recordMode==='charging'){for(const key of ['billed_charge_kwh','unit_price_krw']){const raw=form.elements[key].value.replaceAll(',','');if(raw!==''&&(!Object.hasOwn(this.chargeAutoDefaults||{},key)||Number(raw)!==this.chargeAutoDefaults[key]))payload[key]=Number(raw);}}
    if(!this.$('chargeType').hidden&&this.chargeType)payload.charge_mode=this.chargeType;
    const clockValue=form.elements.time.value;
    if(clockValue){if(payload.kind==='expense')payload.time=clockValue;else if(payload.kind==='trip')payload.started_at=new Date(`${payload.date}T${clockValue}`).toISOString();}
    if(this.recordMode==='trip'){delete payload.distance_km;delete payload.location;delete payload.memo;}
    if(this.recordMode==='accident'){delete payload.location;}
    const rawAmt=form.elements.actual_krw?.value?.replace(/[^\d]/g,'');
    if(rawAmt)payload.actual_krw=Number(rawAmt);
    if(payload.kind!=='expense')for(const field of ['distance_km','drive_energy_kwh','battery_charge_kwh','billed_charge_kwh','odometer_km','soc_start_percent','soc_end_percent','started_at','ended_at','charge_mode']){const value=form.elements[field]?.value;if(value!==undefined&&value!==''&&!form.elements[field].closest('[hidden]'))payload[field]=['started_at','ended_at','charge_mode'].includes(field)?(field==='charge_mode'?value:new Date(value).toISOString()):Number(String(value).replaceAll(',',''));}
    if(this.removedPhotoIds?.size)payload.remove_attachment_ids=[...this.removedPhotoIds];
    const photos=[...(this.selectedPhotos||[])],photoLimit=this.getPhotoLimit();if(photos.length+((this.editing?.attachments||[]).filter(p=>!this.removedPhotoIds?.has(p.id)).length)>photoLimit||photos.some(f=>!f.size||f.size>20*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))){this.$('recordError').textContent=`20MiB 이하 JPG·PNG·WEBP 사진을 최대 ${photoLimit}장 골라 주세요.`;return;}
    if(this.recordMode==='refueling'&&payload.kind==='expense'&&!this.editing?.id){this.$('recordError').textContent='';this.startRefuelFlow(payload,photos);return;}
    if(this.recordMode==='charging'&&payload.kind==='expense'&&this.editing?.origin==='automatic'&&this.editing.actual_krw==null&&payload.actual_krw!=null){this.startChargeFlow(payload,photos);return;}
    const saveBtn=this.$('save'),fill=saveBtn.querySelector('.progress-fill'),label=saveBtn.querySelector('.btn-label')||saveBtn;
    saveBtn.disabled=true;saveBtn.classList.add('loading');
    const updateProgress=(text,pct)=>{
      if(label)label.textContent=text;
      if(fill)fill.style.width=pct+'%';
    };
    this.$('photos').disabled=true;this.$('clearPhotos').disabled=true;for(const button of this.$('photoPreview').querySelectorAll('button'))button.disabled=true;
    try{
      if(this.recordMode==='charging'&&payload.kind==='expense'&&!this.editing?.id&&payload.actual_krw!=null){
        // 비교할 내용이 있을 때만 팝업을 연다. 비교하지 못해도 저장은 그대로 한다.
        const result=await this.call('charge/compare',{payload:this.chargeDraft(payload),record_id:this.pendingId}).catch(()=>null);
        if(comparePages(result).length&&this.$('recordDialog').open){this.startChargeFlow(payload,photos,result);return;}
      }
      await this.persistRecord(payload,photos,updateProgress);
      updateProgress('저장했어요',100);
      await new Promise(r=>setTimeout(r,300));
      this.setDraftDirty(false);this.selectedPhotos=[];this.$('photos').value='';this.renderSelectedPhotos();this.$('recordDialog').close();this.offset=0;await this.applySaved();
    }catch(error){
      this.$('recordError').textContent=error.message||'기록을 저장하지 못했어요.';this.$('recordError').scrollIntoView({block:'nearest'});
    }finally{
      saveBtn.disabled=false;saveBtn.classList.remove('loading');
      if(fill)fill.style.width='0%';
      if(label)label.textContent='저장';
      this.$('photos').disabled=false;this.$('clearPhotos').disabled=false;for(const button of this.$('photoPreview').querySelectorAll('button'))button.disabled=false;
    }
  }
  // 새 주유 기록: 저장을 백그라운드로 진행하면서 같은 대화상자에서 이전 주유와의 비교를 한 페이지씩 보여 준다.
  // 저장이 끝나도 자동으로 닫지 않고, 완료 후 X 또는 [완료]로만 닫는다.
  startRefuelFlow(payload,photos){
    const dialog=this.$('recordDialog');this.endRefuelFlow();
    const el=document.createElement('section');el.className='save-flow';el.setAttribute('aria-live','polite');
    el.innerHTML=`<div class="sf-top"><span class="sf-status"></span><button type="button" class="sf-close" data-flow="close" aria-label="닫기" hidden>${FLOW_ICONS.close}</button></div><div class="sf-steps-slot"></div><div class="sf-body"></div><div class="sf-foot"></div>`;
    const flow=this.refuelFlow={el,payload,photos,pages:[],i:0,result:null,loading:true,state:'saving',error:''};
    el.addEventListener('click',event=>{const act=event.target.closest('[data-flow]')?.dataset.flow;if(!act||this.refuelFlow!==flow)return;
      if(act==='next'&&flow.i<flow.pages.length-1){flow.i++;this.renderRefuelPage();this.renderRefuelChrome();}
      else if(act==='prev'&&flow.i>0){flow.i--;this.renderRefuelPage();this.renderRefuelChrome();}
      else if(act==='close'&&flow.state==='done')this.$('recordDialog').close();
      else if(act==='retry')this.runRefuelSave();
      else if(act==='back'){this.$('recordError').textContent=flow.error;this.endRefuelFlow();}});
    dialog.append(el);dialog.classList.add('flow-mode');
    this.renderRefuelPage();this.renderRefuelChrome();
    const draft={...payload};delete draft.location;delete draft.memo;
    this.call('refuel/compare',{payload:draft,record_id:this.pendingId}).then(result=>{if(this.refuelFlow!==flow)return;flow.result=result;flow.pages=refuelFlowPages(result);flow.loading=false;this.renderRefuelPage();this.renderRefuelChrome();})
      .catch(()=>{if(this.refuelFlow!==flow)return;flow.loading=false;flow.compareFailed=true;this.renderRefuelPage();this.renderRefuelChrome();});
    this.runRefuelSave();
  }
  // 자동 충전 기록에 실제 청구 금액을 처음 넣을 때: 저장하는 동안 이전 충전과 비교해 보여 준다.
  chargeDraft(payload){
    const keys=['actual_krw','billed_charge_kwh','unit_price_krw','odometer_km',...(this.editing?.id?[]:['date','time','charge_mode'])];
    return Object.fromEntries(keys.filter(k=>payload[k]!=null).map(k=>[k,payload[k]]));
  }
  startChargeFlow(payload,photos,result){
    const dialog=this.$('recordDialog');this.endRefuelFlow();this.$('recordError').textContent='';dialog.classList.add('flow-mode');
    const flow=this.refuelFlow=openChargeCompare({host:dialog,
      compare:()=>result||this.call('charge/compare',{payload:this.chargeDraft(payload),record_id:this.pendingId}),
      save:async()=>{await this.persistRecord(payload,photos);if(this.refuelFlow&&this.refuelFlow!==flow)return;this.setDraftDirty(false);this.selectedPhotos=[];this.$('photos').value='';this.renderSelectedPhotos();this.offset=0;void this.applySaved();},
      close:()=>dialog.close(),back:text=>{this.$('recordError').textContent=text;this.endRefuelFlow();}});
  }
  async runRefuelSave(){
    const flow=this.refuelFlow;if(!flow)return;
    flow.state='saving';flow.error='';this.renderRefuelChrome();
    try{
      await this.persistRecord(flow.payload,flow.photos);
      if(this.refuelFlow!==flow)return;
      flow.state='done';flow.photos=[];
      this.setDraftDirty(false);this.selectedPhotos=[];this.$('photos').value='';this.renderSelectedPhotos();
      this.offset=0;void this.applySaved();
    }catch(error){
      if(this.refuelFlow!==flow)return;
      flow.state='error';flow.error=error.message||'기록을 저장하지 못했어요.';
    }
    this.renderRefuelChrome();
  }
  // 저장 상태가 바뀌면 상단 상태·닫기·하단 버튼만 고친다(그래프를 다시 그리지 않음).
  renderRefuelChrome(){
    const f=this.refuelFlow;if(!f)return;
    const el=f.el,status=el.querySelector('.sf-status'),last=f.i>=f.pages.length-1;
    status.className='sf-status'+(f.state==='done'?' done':f.state==='error'?' error':'');
    status.innerHTML=f.state==='saving'?'<span class="sf-spin"></span>주유 기록을 저장하고 있어요…':f.state==='done'?`${FLOW_ICONS.check}주유 기록을 저장했어요`:`${FLOW_ICONS.warn}${esc(f.error)}`;
    el.querySelector('.sf-close').hidden=f.state!=='done';
    el.querySelector('.sf-foot').innerHTML=f.state==='error'?'<button type="button" class="prev" data-flow="back">입력으로 돌아가기</button><button type="button" class="retry" data-flow="retry">다시 저장</button>'
      :`${f.i>0?'<button type="button" class="prev" data-flow="prev">이전</button>':''}${last?`<button type="button" class="next" data-flow="close" ${f.state!=='done'?'disabled':''}>${f.state==='done'?'완료':'저장 마치는 중…'}</button>`:'<button type="button" class="next" data-flow="next">다음</button>'}`;
  }
  renderRefuelPage(){
    const f=this.refuelFlow;if(!f)return;
    const el=f.el,total=f.pages.length,kind=f.pages[f.i];
    el.querySelector('.sf-steps-slot').innerHTML=total>1?`<div class="sf-steps">${f.pages.map((_,i)=>`<i class="${i<=f.i?'on':''}${i===f.i?' cur':''}"></i>`).join('')}</div>`:'';
    let body;
    if(f.loading)body='<div class="sf-empty"><span class="sf-spin" style="width:22px;height:22px;margin:0 auto"></span></div>';
    else if(kind)body=refuelFlowPageHtml(kind,f.result);
    else{
      const title=f.compareFailed?'비교 정보를 불러오지 못했어요':f.result?.previous?'비교할 수 있는 항목이 없어요':'첫 주유 기록이에요';
      const sub=f.compareFailed?'기록 저장은 계속 진행돼요.':f.result?.previous?'이전 기록에 단가·누적거리가 없어요.':'다음 주유부터 이번 기록과 비교해 드려요.';
      body=`<div class="sf-empty"><span class="ico">${FLOW_ICONS.fuel}</span><h3 class="sf-title">${title}</h3><p class="sf-sub">${sub}</p></div>`;
    }
    const hint=!f.loading&&(f.i>=total-1)&&refuelFlowHint(f.result);
    el.querySelector('.sf-body').innerHTML=`<div class="sf-page">${body}${hint?`<p class="sf-note">${FLOW_ICONS.info}<span>${hint}</span></p>`:''}</div>`;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      el.querySelectorAll('.sf-chart').forEach(c=>c.classList.add('show'));
      const fill=el.querySelector('.sf-road .fill'),car=el.querySelector('.sf-road .car');if(fill){fill.style.width='100%';car.style.left='100%';}
    }));
  }
  endRefuelFlow(){
    const f=this.refuelFlow;this.refuelFlow=null;
    f?.el.remove();this.$('recordDialog')?.classList.remove('flow-mode');
  }
  // 사진 준비 → 기록 저장 → 사진 업로드 → 즐겨찾기 반영. 실패하면 예외를 던진다.
  async persistRecord(payload,photos,progress=()=>{}){
    const preparedPhotos=[];
    for(let i=0;i<photos.length;i++){
      progress(`사진 압축 중 (${i+1}/${photos.length})`,Math.round(((i+1)/(photos.length+1))*65));
      preparedPhotos.push(await prepareJournalPhoto(photos[i]));
    }
    progress('기록 저장 중...',80);
    const result=await this.call('record/save',{record_id:this.pendingId,expected_version:this.editing?.version||0,payload});
    this.editing={...this.editing,id:result.id,version:result.version,input:payload,attachments:(this.editing?.attachments||[]).filter(p=>!this.removedPhotoIds?.has(p.id))};this.removedPhotoIds=new Set();
    delete payload.remove_attachment_ids;
    for(let i=0;i<preparedPhotos.length;i++){
      progress(`사진 업로드 중 (${i+1}/${preparedPhotos.length})`,80+Math.round(((i+1)/preparedPhotos.length)*15));
      const body=new FormData();body.append('record_id',result.id);body.append('file',preparedPhotos[i]);
      const response=await this._hass.fetchWithAuth(`/api/carrot_ha/v1/journal/${encodeURIComponent(this.entry)}/attachments`,{method:'POST',body});
      if(!response.ok)throw new Error('기록은 저장했지만 사진을 저장하지 못했어요. 사진을 다시 골라 주세요.');
      photos.shift(); // 다시 저장할 때 이미 올린 사진은 건너뛴다.
    }
    await this.syncFavorite(result.id,payload.location);
    return result;
  }
  todayKst(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());}
  // 넓은 화면은 지도 위 안내만, 폰은 위치 칸의 알약만 보인다(알약은 넓은 화면에서 숨김).
  setLocationStatus(text,name=''){this.$('locationHint').textContent=text;this.$('locationSummary').textContent=name||text;this.$('locationSummary').hidden=false;}
  async autoSelectStation(){
    const generation=this.locationGeneration,date=this.$('recordForm').elements.date.value;
    if(date!==this.todayKst()||!navigator.geolocation)return;
    this.setLocationStatus('현재 위치에서 가까운 장소를 찾고 있어요.');
    try{
      const point=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(Error('현재 위치를 확인하지 못했어요.')),{enableHighAccuracy:true,maximumAge:60000,timeout:10000}));this.rememberDevicePosition(point);
      if(generation!==this.locationGeneration||!this.$('recordDialog').open||hasPlace(this.draftLocation)||date!==this.$('recordForm').elements.date.value)return;
      if(this.recordMode==='refueling'&&!this.$('recordForm').elements.fuel_type.value)throw Error('실제 주유 유종을 먼저 선택해 주세요.');const result=await this.call('stations/lookup',{kind:this.recordMode,latitude:point.coords.latitude,longitude:point.coords.longitude,date,fuel:this.$('recordForm').elements.fuel_type.value||'gasoline'});
      if(generation!==this.locationGeneration||!this.$('recordDialog').open||hasPlace(this.draftLocation)||date!==this.$('recordForm').elements.date.value)return;
      if(result.selected){this.draftLocation=result.selected.location;this.draftDirty=true;this.renderLocation();this.applyStationPrice(result.selected);}
      this.setLocationStatus(result.reason==='ambiguous'?'가까운 충전소가 여러 곳이에요. 이용한 곳을 골라 주세요.':result.message,this.draftLocation?.name);
    }catch(e){if(generation===this.locationGeneration)this.setLocationStatus(e.message||'위치 권한을 확인하거나 장소를 직접 지정해 주세요.');}
  }
  applyStationPrice(selected){if(this.recordMode!=='refueling'||this.unitPriceEdited||this.unitPriceSource==='receipt')return;const f=this.$('recordForm').elements;if(selected?.unit_price_krw>0){f.unit_price_krw.value=Number(selected.unit_price_krw).toLocaleString('ko-KR');this.unitPriceSource='opinet';this.unitPriceObserved=selected.price_observed_at;}else{f.unit_price_krw.value='';this.unitPriceSource='manual';this.unitPriceObserved=null;}this.estimateFuelLiters();}
  async refreshStationPrice(){const p=this.draftLocation,f=this.$('recordForm').elements,generation=this.locationGeneration,date=f.date.value,fuel=f.fuel_type.value;if(this.editing||this.recordMode!=='refueling'||this.unitPriceSource==='receipt'||this.unitPriceEdited||date!==this.todayKst()||p?.latitude==null||!fuel)return;try{const result=await this.call('stations/lookup',{kind:'refueling',latitude:p.latitude,longitude:p.longitude,date,fuel,price_only:true});if(generation!==this.locationGeneration||date!==f.date.value||fuel!==f.fuel_type.value||!this.$('recordDialog').open)return;this.unitPriceEdited=false;this.applyStationPrice(result.selected);this.$('locationHint').textContent=result.message;}catch(e){f.unit_price_krw.value='';this.estimateFuelLiters();this.$('locationHint').textContent=e.message;}}
  renderPlaceStatistics(){
    this.initTrendsMap();
  }
  resetTrendsMap(){
    if(!this.trendsMapInstance)return;
    this.trendsMapInstance.setView([36.2683,127.6358],6.5);
  }
  fitTrendsMap(L){
    const map=this.trendsMapInstance,points=(this.trendsPlaces||[]).map(p=>[p.location.latitude,p.location.longitude]);
    map.stop();map.invalidateSize({pan:false});
    if(points.length)map.fitBounds(L.latLngBounds(points),{padding:[52,52],maxZoom:12,animate:false});
    else map.setView([36.2683,127.6358],6.5,{animate:false});
  }
  showTrendsPlaceCard(p,placeName,totalKrw,visits,color){
    const card=this.$('trendsPlaceCard');
    if(!card)return;
    card.hidden=false;
    const kindLabel=p.address_only?'주소 기준':p.kind==='refueling'?'주유소':p.kind==='charging'?'충전소':(categories[p.kind]||'방문 장소');
    card.innerHTML=`<div class="trends-place-card-inner"><div class="trends-place-card-head"><div class="trends-place-title-wrap"><span class="trends-place-dot" style="background:${color}"></span><strong class="trends-place-title">${esc(placeName)}</strong><small class="trends-place-kind">${kindLabel}</small></div><button type="button" class="trends-place-close-btn" aria-label="닫기">${jIcon('x')}</button></div><div class="trends-place-stats-grid"><span class="trends-place-stat-line">누적 <b>${money(totalKrw)}</b> · 방문 <b>${numeric(visits,0)}회</b></span><button type="button" class="trends-place-ledger-btn" aria-label="상세 기록에서 보기">기록 보기${jIcon('right')}</button></div></div>`;
    const ledgerBtn=card.querySelector('.trends-place-ledger-btn');
    if(ledgerBtn)ledgerBtn.onclick=e=>{e.stopPropagation();this.showPlaceRecords(p,placeName);};
    const closeBtn=card.querySelector('.trends-place-close-btn');
    if(closeBtn)closeBtn.onclick=e=>{
      e.stopPropagation();
      card.hidden=true;
      this.trendsPicked=null;
      if(this.$('trendsMap')){
        for(const wrap of this.$('trendsMap').querySelectorAll('.trends-map-dot-wrap')){
          wrap.classList.remove('active');
        }
      }
    };
  }
  // 가까운 곳은 한 점으로 묶고, 누르면 묶인 곳이 모두 보이게 확대해요.
  drawTrendsDots(L){
    const map=this.trendsMapInstance,mapBox=this.$('trendsMap'),zoom=map.getZoom(),color='var(--j-accent)',groups=[],same=p=>!!p&&!!this.trendsPicked&&p.kind===this.trendsPicked.kind&&p.id===this.trendsPicked.id;
    for(const m of this.trendsMapMarkers||[])m.remove();this.trendsMapMarkers=[];
    for(const p of this.trendsPlaces||[]){
      const at=map.project([p.location.latitude,p.location.longitude],zoom),near=zoom<16&&groups.find(g=>Math.hypot(g.x-at.x,g.y-at.y)<22);
      if(near){const n=near.list.push(p);near.x+=(at.x-near.x)/n;near.y+=(at.y-near.y)/n;}else groups.push({x:at.x,y:at.y,list:[p]});
    }
    for(const g of groups){
      const many=g.list.length>1,p=g.list[0],kind=this.isCombustion()?'주유소':'충전소',placeName=p.location.name||p.location.address||(p.kind==='refueling'?'주유소':'충전소');
      const icon=L.divIcon({className:'trends-map-leaflet-marker',html:`<div class="trends-map-dot-wrap${!many&&same(p)?' active':''}"><div class="trends-map-dot${many?' many':''}" style="--c:${color}" title="${esc(many?`${kind} ${g.list.length}곳`:placeName)}">${many?g.list.length:''}</div></div>`,iconSize:[30,30],iconAnchor:[15,15]});
      const marker=L.marker(map.unproject([g.x,g.y],zoom),{icon,zIndexOffset:many?1000:0}).addTo(map);this.trendsMapMarkers.push(marker);
      marker.on('click',e=>{
        if(e?.originalEvent)e.originalEvent.stopPropagation();
        for(const wrap of mapBox.querySelectorAll('.trends-map-dot-wrap'))wrap.classList.remove('active');
        if(many){
          this.trendsPicked=null;if(this.$('trendsPlaceCard'))this.$('trendsPlaceCard').hidden=true;
          map.flyToBounds(L.latLngBounds(g.list.map(x=>[x.location.latitude,x.location.longitude])),{padding:[56,56],maxZoom:17,duration:0.7});
          return;
        }
        this.trendsPicked=p;marker.getElement()?.querySelector('.trends-map-dot-wrap')?.classList.add('active');
        this.showTrendsPlaceCard(p,placeName,p.effective_krw??((p.actual_krw!=null&&p.actual_krw>0)?p.actual_krw:(p.estimated_krw??0)),p.visits||1,color);
        // Zoom in on the pin; never zoom back out when the user is already closer.
        map.flyTo([p.location.latitude,p.location.longitude],Math.max(map.getZoom(),15),{duration:0.7});
      });
    }
  }
  async initTrendsMap(){
    const mapBox=this.$('trendsMap');
    if(!mapBox||!this.data)return;
    if(this.tab!==1)return;
    try{
      const L=await leaflet();
      if(this.$('trendsMapNotice'))this.$('trendsMapNotice').hidden=true;
      const centerPos=[36.2683,127.6358];
      if(!this.trendsMapInstance){
        mapBox.replaceChildren();
        this.trendsMapInstance=L.map(mapBox,{
          center:centerPos,
          zoom:6.5,
          zoomSnap:0.5,
          scrollWheelZoom:false,
          zoomControl:true
        });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
          maxZoom:19,
          referrerPolicy:'strict-origin-when-cross-origin',
          attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
        }).addTo(this.trendsMapInstance);
        this.trendsMapInstance.on('click',()=>{
          this.trendsPicked=null;
          if(this.$('trendsPlaceCard'))this.$('trendsPlaceCard').hidden=true;
          for(const wrap of mapBox.querySelectorAll('.trends-map-dot-wrap')){
            wrap.classList.remove('active');
          }
        });
      }else{
        setTimeout(()=>{if(this.trendsMapInstance)this.trendsMapInstance.invalidateSize();},60);
      }
      const places=this.data?.station_stats?.places||[];
      const locatedPlaces=places.filter(p=>p.location?.latitude!=null&&p.location?.longitude!=null);
      if(this.$('placeStatisticsBasis')){
        this.$('trendsMapTitle').textContent=this.isCombustion()?'방문한 주유소':'방문한 충전소';
        this.$('placeStatisticsBasis').textContent=locatedPlaces.length?`방문한 장소 ${locatedPlaces.length}곳`:`이 기간에 방문한 ${this.isCombustion()?'주유소':'충전소'}가 없어요.`;
      }
      this.trendsPlaces=locatedPlaces;
      // 차량이나 기간이 바뀔 때만 점에 맞춰요. 자동 갱신 때는 보던 위치를 그대로 둬요.
      const fitKey=`${this.data.trendsKey}`;
      if(this.trendsFitKey!==fitKey){this.trendsFitKey=fitKey;this.trendsPicked=null;if(this.$('trendsPlaceCard'))this.$('trendsPlaceCard').hidden=true;this.fitTrendsMap(L);}
      this.drawTrendsDots(L);
      if(!this.trendsZoomBound){this.trendsZoomBound=true;this.trendsMapInstance.on('zoomend',()=>this.drawTrendsDots(L));}
    }catch(e){
      if(this.$('trendsMapNotice')){
        this.$('trendsMapNotice').hidden=false;
        this.$('trendsMapNotice').textContent=e.message||'지도를 불러오지 못했어요. 라이브러리 설정을 확인해 주세요.';
      }
    }
  }
  formatNasTime(iso){
    if(!iso)return '';
    const d=new Date(iso);
    if(Number.isNaN(d.getTime()))return String(iso).slice(0,16).replace('T',' ');
    const p=n=>String(n).padStart(2,'0');
    return `${d.getFullYear()}. ${p(d.getMonth()+1)}. ${p(d.getDate())}. ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  renderNasStatus(state){
    const banner=this.$('nasStatusBanner'),meta=this.$('nasStatusMeta'),status=this.$('nasStatus');
    const phase=state?.phase||'idle';
    if(banner)banner.dataset.phase=phase;
    if(phase==='complete'){
      status.innerHTML='<span style="display:inline-flex;align-items:center;gap:6px;color:var(--j-accent)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>복원 가능</span>';
      if(meta)meta.textContent=`${this.formatNasTime(state.last_success)} · 차량 ${state.vehicles}대`;
    }else if(phase==='failed'){
      status.textContent='백업 실패: '+(state.message||'오류');
      if(meta)meta.textContent='';
    }else if(phase==='running'){
      status.textContent='백업하고 복원되는지 확인하는 중이에요.';
      if(meta)meta.textContent='';
    }else{
      status.textContent='아직 NAS 백업을 실행하지 않았어요.';
      if(meta)meta.textContent='';
    }
  }
  renderBackupStatus(backupEntities){
    const container=this.$('backupStatus');
    if(!container)return;
    if(!backupEntities||!backupEntities.length){
      container.innerHTML='<div class="backup-empty-card"><div class="backup-empty-icon"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg></div><h4>HA 백업 상태 엔티티가 없어요</h4><p class="note">Home Assistant의 백업(Backup) 통합이 활성화되어 있는지 확인해 주세요.</p></div>';
      return;
    }
    const icons={
      shield:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      calendar:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
      check:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      rotate:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
      zap:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
      info:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };
    const parseState=s=>{
      const str=String(s??'').toLowerCase().trim();
      if(str==='blocked')return{label:'차단됨 (대기 중)',pillClass:'pill-warning',badgeText:'일시 대기',desc:'다른 작업 진행 또는 시스템 잠금으로 인해 백업이 일시 대기 중입니다.'};
      if(str==='idle')return{label:'대기 중 (정상)',pillClass:'pill-success',badgeText:'정상 대기',desc:'지금 진행 중인 백업이 없어요.'};
      if(str==='in_progress'||str==='running')return{label:'백업 진행 중',pillClass:'pill-info',badgeText:'진행 중',desc:'현재 백업 작업이 실행 중입니다.'};
      if(str==='completed')return{label:'완료됨',pillClass:'pill-success',badgeText:'성공',desc:'최근 백업 작업이 성공적으로 완료되었습니다.'};
      if(str==='failed'||str==='error')return{label:'실패',pillClass:'pill-error',badgeText:'오류',desc:'최근 백업 작업 중 오류가 발생했습니다.'};
      if(str==='on'||str==='true')return{label:'활성화됨',pillClass:'pill-success',badgeText:'활성',desc:'자동 백업이 활성화되어 있습니다.'};
      if(str==='off'||str==='false')return{label:'비활성화됨',pillClass:'pill-neutral',badgeText:'비활성',desc:'자동 백업이 비활성화되어 있습니다.'};
      return null;
    };
    const formatTimestamp=val=>{
      if(!val)return{formatted:'—',relative:'',isDate:false};
      const str=String(val).trim();
      const curY=(new Date()).getFullYear();
      if(!str.includes('T')&&!str.includes(':')&&/^\d{4}-\d{2}-\d{2}$/.test(str)){
        const parts=str.split('-');
        const y=Number(parts[0]),m=Number(parts[1]),day=Number(parts[2]);
        const yPrefix=y!==curY?`${y}년 `:'';
        return{formatted:`${yPrefix}${m}월 ${day}일`,relative:'',isDate:true};
      }
      if(/^\d{4}-\d{2}-\d{2}/.test(str)){
        const d=new Date(str);
        if(!isNaN(d.getTime())){
          const pad=n=>String(n).padStart(2,'0');
          const hasTime=str.includes('T')||str.includes(':');
          const yPrefix=d.getFullYear()!==curY?`${d.getFullYear()}년 `:'';
          const formatted=yPrefix+`${d.getMonth()+1}월 ${d.getDate()}일`+(hasTime?` ${pad(d.getHours())}시 ${pad(d.getMinutes())}분`:'');
          const diffSec=Math.round((d.getTime()-Date.now())/1000);
          const absSec=Math.abs(diffSec);
          const isFuture=diffSec>0;
          let relative='';
          if(absSec<90)relative=isFuture?'곧 실행':'방금 전';
          else if(absSec<3600)relative=isFuture?`약 ${Math.round(absSec/60)}분 후`:`${Math.round(absSec/60)}분 전`;
          else if(absSec<86400)relative=isFuture?`약 ${Math.round(absSec/3600)}시간 후`:`${Math.round(absSec/3600)}시간 전`;
          else relative=isFuture?`약 ${Math.round(absSec/86400)}일 후`:`약 ${Math.round(absSec/86400)}일 전`;
          return{formatted,relative,isDate:true};
        }
      }
      return{formatted:str,relative:'',isDate:false};
    };

    const items=backupEntities.map(e=>{
      const rawName=String(e.name||'');
      const id=String(e.entity_id||'').toLowerCase();
      const rawState=String(e.state||'');
      let cleanName=rawName.replace(/^Backup\s+/i,'').trim().replace(/^State$/i,'백업 여부');
      cleanName=cleanName
        .replace(/마지막으로\s*성공적으로\s*완료된/g,'마지막 성공')
        .replace(/마지막으로\s*성공한/g,'마지막 성공')
        .replace(/다음\s*예약된/g,'다음 예약');
      let kind='generic',icon=icons.calendar;
      if(id.includes('manager_state')||id.includes('backup_state')||rawName.includes('관리자')||['blocked','idle','in_progress'].includes(rawState.toLowerCase())){
        kind='manager';icon=icons.shield;
      }else if(id.includes('next')||rawName.includes('다음')||rawName.includes('예약')){
        kind='next';icon=icons.calendar;
      }else if(id.includes('last_success')||id.includes('last_completed')||rawName.includes('성공')||rawName.includes('완료')||rawName==='마지막 백업'){
        kind='last_success';icon=icons.check;
      }else if(id.includes('last_attempt')||rawName.includes('시도')){
        kind='last_attempt';icon=icons.rotate;
      }else if(id.includes('automatic')||rawName.includes('자동 백업')){
        kind='automatic';icon=icons.zap;
      }
      const stateMeta=parseState(rawState);
      const ts=formatTimestamp(rawState);
      return{...e,rawName,cleanName,kind,icon,stateMeta,ts};
    });

    const manager=items.find(i=>i.kind==='manager')||null;

    let overviewHtml='';
    if(manager){
      const meta=manager.stateMeta||{label:manager.state,pillClass:'pill-neutral',desc:'백업 관리자 상태입니다.',badgeText:manager.state};
      overviewHtml=`<div class="backup-overview-banner"><div class="backup-overview-left"><div class="backup-overview-icon-wrap ${meta.pillClass}">${icons.shield}</div><div class="backup-overview-info"><div class="backup-overview-title-row"><span class="backup-overview-title">${esc(manager.cleanName)}</span><span class="backup-status-badge ${meta.pillClass}">${esc(meta.label)}</span></div><p class="backup-overview-desc">${esc(meta.desc)}</p></div></div></div>`;
    }

    const cardsHtml=items.filter(item=>item!==manager).map(item=>{
      let valueHtml='',badgeHtml='';
      if(item.stateMeta){
        valueHtml=`<div class="backup-card-value">${esc(item.stateMeta.label)}</div>`;
        badgeHtml=`<span class="backup-status-badge ${item.stateMeta.pillClass}">${esc(item.stateMeta.badgeText)}</span>`;
      }else if(item.ts.isDate){
        valueHtml=`<div class="backup-card-value">${esc(item.ts.formatted)}</div>`;
        if(item.ts.relative){
          badgeHtml=`<span class="backup-status-badge pill-info">${esc(item.ts.relative)}</span>`;
        }
      }else{
        const size=/size|크기/i.test(item.entity_id+item.rawName)&&Number.isFinite(+item.state)?(+item.state>=1024?numeric(+item.state/1024)+'GB':numeric(+item.state)+'MB'):null;valueHtml=`<div class="backup-card-value">${esc(size||({backed_up:'백업됨',not_backed_up:'백업 안 됨',unknown:'미확인',unavailable:'연결 안 됨'})[item.state]||item.state)}</div>`;
      }
      return `<div class="backup-card"><div class="backup-card-head"><div class="backup-card-title-wrap"><span class="backup-card-icon">${item.icon}</span><span class="backup-card-title">${esc(item.cleanName)}</span></div>${badgeHtml}</div><div class="backup-card-body">${valueHtml}</div>${item.entity_id?`<div class="backup-card-footer"><span class="backup-card-entity">${esc(item.entity_id)}</span></div>`:''}</div>`;
    }).join('');

    const guideHtml=`<div class="backup-guide-card"><div class="backup-guide-header"><div class="backup-guide-title-wrap"><span class="backup-guide-icon">${icons.info}</span><span class="backup-guide-title">NAS 백업 안내</span></div><button type="button" class="backup-guide-btn" data-jump-settings="backup">백업 · 복구 설정으로 가기${jIcon('right')}</button></div><p class="backup-guide-text">여기는 HA 전체 백업 상태예요. 차계부만 따로 보관하는 백업은 <strong>백업 · 복구</strong>에서 설정해요.</p></div>`;

    container.innerHTML=`<div class="backup-status-wrap">${overviewHtml}<div class="backup-grid">${cardsHtml}</div>${guideHtml}</div>`;
    container.onclick=e=>{
      const btn=e.target.closest('[data-jump-settings]');
      if(btn)this.selectSettingsSection(btn.dataset.jumpSettings);
    };
  }
  // 백업 폴더 고르기: 주차 녹화와 같은 HA 폴더 탐색 기능을 쓴다. 고른 폴더 안의 vehicle-journal 전용 폴더에 저장한다.
  showNasPath(){const path=this.$('nasPath').value,base=path.replace(/\/vehicle-journal\/?$/,'');this.$('nasLocName').textContent=base.split('/').filter(Boolean).at(-1)||'폴더를 고르지 않았어요';this.$('nasLocPath').textContent=path;}
  async nasFolders(method,route,body){
    let last;for(const entry of this.entries.filter(e=>e.linked!==false)){
      try{return await this._hass.callApi(method,`carrot_ha/v1/parking_recordings/${encodeURIComponent(entry.entry_id)}/storage/${route}`,body);}
      catch(error){last=error;if((error?.status_code||error?.status)!==404)break;}
    }
    throw Error(last?.body?.error||(last?'폴더를 읽지 못했어요.':'HA에 연결된 차량이 있어야 폴더를 고를 수 있어요.'));
  }
  openNasPicker(){
    const base=this.$('nasPath').value.replace(/\/vehicle-journal\/?$/,'');
    this.nasPicker={};this.$('nasPicker').showModal();this.nasPickLoad(base||null,true);
  }
  async nasPickLoad(path,first=false){
    const pick=this.nasPicker,turn=pick.turn=(pick.turn||0)+1;Object.assign(pick,{loading:true,error:'',creating:false});this.renderNasPicker();
    try{
      if(path)Object.assign(pick,await this.nasFolders('GET',`browse?target=nas&path=${encodeURIComponent(path)}`));
      else Object.assign(pick,{path:'',roots:(await this.nasFolders('GET','roots?target=nas')).roots||[]});
    }catch(error){if(pick!==this.nasPicker||turn!==pick.turn)return;if(path&&first)return this.nasPickLoad(null);pick.error=error.message;}
    if(pick!==this.nasPicker||turn!==pick.turn)return;
    pick.loading=false;this.renderNasPicker();
  }
  renderNasPicker(){
    const pick=this.nasPicker,size=bytes=>bytes>=1e12?`${numeric(bytes/1e12)}TB`:`${numeric(bytes/1e9,0)}GB`;
    this.$('nasPickerTitle').textContent=pick.path?'백업할 폴더':'NAS 선택';this.$('nasPickBack').hidden=!pick.path;
    const error=pick.error?`<p class="error" role="alert">${esc(pick.error)}</p>`:'';
    const row=(attr,icon,name,sub='',end='')=>`<button type="button" class="nas-row" ${attr}><span class="j-icon-box">${jIcon(icon)}</span><span class="nas-loc-text"><b>${esc(name)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${end?`<em>${esc(end)}</em>`:''}${jIcon('right')}</button>`;
    let html;
    if(pick.loading)html='<p class="nas-none" role="status"><span class="nas-spin" aria-hidden="true"></span>폴더를 불러오는 중이에요.</p>';
    else if(!pick.path)html=`<div class="nas-rows">${(pick.roots||[]).map(r=>row(`data-nas-go="${esc(r.path)}"`,'nas',r.name,`${r.server||''}${r.share?` · ${r.share}`:''}`,r.free_bytes!=null?`${size(r.free_bytes)} 남음`:'')).join('')||(pick.error?'':'<p class="nas-none">HA에 연결된 NAS가 없어요. HA 설정 › 시스템 › 저장소에서 추가해 주세요.</p>')}</div>`;
    else html=`<div class="nas-crumbs">${(pick.crumbs||[]).map((c,i,all)=>`${i?jIcon('right'):''}<button type="button" data-nas-go="${esc(c.path)}" ${i===all.length-1?'aria-current="true"':''}>${esc(c.name)}</button>`).join('')}</div><div class="nas-rows">${(pick.dirs||[]).filter(d=>d.name!=='vehicle-journal').map(d=>row(`data-nas-go="${esc(d.path)}"`,'folder',d.name)).join('')||'<p class="nas-none">하위 폴더가 없어요.</p>'}${pick.creating?`<div class="nas-row nas-new"><input id="nasNewFolder" maxlength="64" placeholder="새 폴더 이름" aria-label="새 폴더 이름"><button type="button" data-nas-make class="btn-mint">만들기</button></div>`:`<button type="button" class="nas-row nas-add" data-nas-new><span class="j-icon-box">${jIcon('plus')}</span><span class="nas-loc-text"><b>새 폴더</b></span></button>`}</div><div class="nas-pick-foot"><button type="button" class="btn-mint" data-nas-use ${pick.saving?'disabled':''}>${pick.saving?'저장하는 중':'이 폴더에 백업'}</button></div>`;
    this.$('nasPickBody').innerHTML=error+html;this._layers?.note();
  }
  // 뒤로 가기가 한 단계씩 되돌릴 화면 안의 단계: 위치 찾기, NAS 폴더.
  backSteps(){
    const steps=[],pick=this.nasPicker;
    if(this.$('recordDialog').open&&this.$('recordDialog').classList.contains('loc-sheet-open'))steps.push(['journal-location',()=>this.closeLocationSheet()]);
    if(this.$('nasPicker').open&&pick){
      (pick.trail||[]).forEach((path,i)=>steps.push([`journal-nas-${i}`,()=>{pick.trail.length=i;this.nasPickLoad(path);}]));
      if(pick.creating)steps.push(['journal-nas-new',()=>{pick.creating=false;this.renderNasPicker();}]);
    }
    return steps;
  }
  nasPickBack(){this.nasPicker?.trail?.pop();const crumbs=this.nasPicker?.crumbs||[];this.nasPickLoad(crumbs.length>1?crumbs.at(-2).path:null);}
  nasPickClick(event){
    const button=event.target.closest('button');if(!button||this.nasPicker?.loading||this.nasPicker?.saving)return;
    if(button.dataset.nasGo){(this.nasPicker.trail||=[]).push(this.nasPicker.path||null);this.nasPickLoad(button.dataset.nasGo);}
    else if('nasNew' in button.dataset){this.nasPicker.creating=true;this.renderNasPicker();this.$('nasNewFolder').focus();}
    else if('nasMake' in button.dataset)this.nasMakeFolder();
    else if('nasUse' in button.dataset)this.useNasFolder();
  }
  async nasMakeFolder(){
    const pick=this.nasPicker,input=this.$('nasNewFolder'),name=input?.value.trim();if(!name||pick.making)return input?.focus();pick.making=true;
    try{const made=await this.waiting(this.$('nasPickBody').querySelector('[data-nas-make]'),()=>this.nasFolders('POST','mkdir',{target:'nas',path:pick.path,name}));pick.making=false;if(pick===this.nasPicker)this.nasPickLoad(made.path);}
    catch(error){pick.making=false;if(pick!==this.nasPicker)return;pick.error=error.message;this.renderNasPicker();if(this.$('nasNewFolder'))this.$('nasNewFolder').value=name;}
  }
  async useNasFolder(){
    const pick=this.nasPicker,before=this.$('nasPath').value,path=/\/vehicle-journal$/.test(pick.path)?pick.path:`${pick.path}/vehicle-journal`;
    if(path===before){this.$('nasPicker').close();return;}
    pick.saving=true;pick.error='';this.renderNasPicker();
    try{
      await this.call('nas/config',{enabled:this.$('nasEnabled').checked,path,automatic_locations:this.$('automaticLocations')?this.$('automaticLocations').checked:this.automaticLocations!==false});
      this.$('nasPath').value=path;this.showNasPath();this.$('nasFilesDrawer').hidden=true;this.$('nasPicker').close();this.$('vehicleManageError').textContent='백업 폴더를 바꿨어요. 이전 폴더의 백업은 그대로 남아 있어요.';
    }catch(error){pick.error=error.message||'백업 폴더를 바꾸지 못했어요.';pick.saving=false;if(pick===this.nasPicker)this.renderNasPicker();}
  }
  async saveNasSettings(){if(!await this.ask('백업 설정을 저장할까요?'))return;this.$('vehicleManageError').textContent='저장하는 중이에요.';try{await this.waiting(this.$('nasSave'),async()=>{await this.call('nas/config',{enabled:this.$('nasEnabled').checked,path:this.$('nasPath').value.trim(),automatic_locations:this.$('automaticLocations')?this.$('automaticLocations').checked:this.automaticLocations!==false});await this.loadJournalSettings();});this.$('vehicleManageError').textContent='NAS 백업 설정을 저장했어요.';}catch(e){this.$('vehicleManageError').textContent='';this.$('nasStatusBanner').dataset.phase='failed';this.$('nasStatus').textContent=e.message;this.$('nasStatusMeta').textContent='';}}
  renderNasFilesList(){
    const filter=this.nasFileFilter||'all';
    const sorted=(this.nasObjects||[]).slice().sort((a,b)=>b.created_at.localeCompare(a.created_at));
    const items=filter==='all'?sorted:sorted.filter(p=>p.title===filter);
    const dlSvg='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    this.$('nasFiles').innerHTML=items.map(p=>{
      const v=this.managedVehicles?.find(x=>x.title===p.title);
      const fm=this.fuelIconMeta(v?.fuel||'electric');
      return `<div class="j-backup-item nas-file" style="margin-bottom:0"><div style="display:flex;align-items:center;gap:10px;min-width:0"><div class="fuel-badge ${fm.cls}" style="width:30px;height:30px">${fm.svg}</div><div><div style="font-weight:750;font-size:13.5px">${esc(p.title)}</div><div style="font-size:12px;color:var(--j-sub);display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span>${esc(this.formatNasTime(p.created_at))}</span><span>·</span><span class="j-pill j-pill-ok" style="padding:1px 6px;font-size:10.5px">복원 가능</span></div></div></div><button type="button" data-nas-file="${esc(p.name)}" style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0">${dlSvg}다운로드</button>${this.nasCanDelete?`<button type="button" class="nas-delete" data-nas-delete="${esc(p.name)}">삭제</button>`:''}</div>`;
    }).join('')||'<p class="note">해당 차량의 백업 파일이 없어요.</p>';
  }
  async nasAction(action){this.$('nasRun').disabled=true;this.$('nasList').disabled=true;this.$('nasStatus').textContent=action==='run'?'백업하고 복원되는지 확인하는 중이에요.':'목록을 불러오고 있어요.';try{const result=await this.call('nas/action',{action});this.renderNasStatus(action==='run'?result:result.status);if(action==='list'){this.nasObjects=result.objects||[];this.nasCanDelete=!!result.can_delete;this.nasFileFilter='all';const titles=[...new Set(this.nasObjects.map(o=>o.title))];this.$('nasFilterPills').innerHTML=`<button type="button" class="j-filter-pill active" data-nas-filter="all">전체 (${this.nasObjects.length})</button>`+titles.map(t=>`<button type="button" class="j-filter-pill" data-nas-filter="${esc(t)}">${esc(t)}</button>`).join('');this.$('nasFilterPills').onclick=e=>{const btn=e.target.closest('[data-nas-filter]');if(!btn)return;this.nasFileFilter=btn.dataset.nasFilter;for(const b of this.$('nasFilterPills').querySelectorAll('[data-nas-filter]'))b.classList.toggle('active',b===btn);this.renderNasFilesList();};this.renderNasFilesList();this.$('nasFilesDrawer').hidden=false;this.$('nasFiles').onclick=e=>{const b=e.target.closest('[data-nas-file]');if(b)this.waiting(b,()=>this.downloadNas(b.dataset.nasFile));const gone=e.target.closest('[data-nas-delete]');if(gone&&!gone.disabled)this.deleteNas(gone);};}}catch(e){this.$('nasStatusBanner').dataset.phase='failed';this.$('nasStatus').textContent=e.message;this.$('nasStatusMeta').textContent='';}finally{this.$('nasRun').disabled=false;this.$('nasList').disabled=false;}}
  async deleteNas(button){
    const name=button.dataset.nasDelete,item=this.nasObjects?.find(o=>o.name===name);if(!item)return;
    const label=`${item.title} · ${this.formatNasTime(item.created_at)} 백업`;
    if(!await this.ask(`${label}을 삭제할까요?\nNAS에서 완전히 지워지고 되돌릴 수 없어요. 차계부 기록은 그대로예요.`))return;
    if(this.nasObjects.filter(o=>o.vehicle_id===item.vehicle_id).length===1&&!await this.ask(`${item.title}의 마지막 백업이에요. 그래도 삭제할까요?\n삭제하면 NAS에 이 차량의 백업이 하나도 남지 않아요.`))return;
    button.disabled=true;button.textContent='삭제하는 중';
    try{
      const result=await this.call('nas/action',{action:'delete',name});this.nasObjects=result.objects||[];
      if(this.nasFileFilter!=='all'&&!this.nasObjects.some(o=>o.title===this.nasFileFilter))this.nasFileFilter='all';
      for(const pill of this.$('nasFilterPills').querySelectorAll('[data-nas-filter]')){const key=pill.dataset.nasFilter;if(key==='all')pill.textContent=`전체 (${this.nasObjects.length})`;else pill.hidden=!this.nasObjects.some(o=>o.title===key);pill.classList.toggle('active',key===this.nasFileFilter);}
      this.renderNasFilesList();this.$('vehicleManageError').textContent=`${label}을 삭제했어요.`;
    }catch(error){button.disabled=false;button.textContent='삭제';this.$('vehicleManageError').textContent=error.message||'백업을 삭제하지 못했어요.';}
  }
  async downloadNas(name){try{const response=await this._hass.fetchWithAuth('/api/carrot_ha/v1/journal/nas/'+encodeURIComponent(name));if(!response.ok)throw Error('백업 검증·다운로드에 실패했어요.');const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download='carrot-journal-snapshot.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(e){this.$('nasStatusBanner').dataset.phase='failed';this.$('nasStatus').textContent=e.message;this.$('nasStatusMeta').textContent='';}}
  async changeStatus(record,action){try{if(action==='purge'){if(record.status!=='deleted')throw Error('삭제된 기록만 영구 삭제할 수 있어요.');if(!await this.ask(`${record.accounting_date||record.started_at?.slice(0,10)||''} 기록을 영구 삭제할까요?\n금액·메모·위치·첨부 사진이 삭제되며 되돌릴 수 없어요. 기존 백업에는 남아 있을 수 있어요.`))return;this.setAttribute('data-applying','');const result=await this.call('record/purge',{record_id:record.id,expected_version:record.version,confirm:true});await this.applySaved();if(result.photo_cleanup_pending)this.$('message').textContent='기록은 영구 삭제했어요. 사진 파일 정리는 재시도 중이에요.';return;}this.setAttribute('data-applying','');await this.call('record/status',{record_id:record.id,expected_version:record.version,status:action==='restore'?'active':'deleted'});await this.applySaved();}catch(error){this.removeAttribute('data-applying');this.$('message').textContent=error.message||'기록을 변경하지 못했어요.';}}
}
if(!customElements.get('carrot-vehicle-journal'))customElements.define('carrot-vehicle-journal',VehicleJournal);
window.customCards=window.customCards||[];
if(!window.customCards.some(c=>c.type==='carrot-vehicle-journal'))window.customCards.push({type:'carrot-vehicle-journal',name:'Carrot HA 차계부',description:'HA 로컬 장기 기록과 수동 누락 기록을 함께 살펴봐요.'});
export default VehicleJournal;
