// A parent's query string is not inherited by relative imports.
// Version every dependency so browser caches cannot mix different releases.
const dependencyURL = name => {
  const url = new URL(name, import.meta.url);
  const version = new URL(import.meta.url).searchParams.get('v');
  if (version) url.searchParams.set('v', version);
  return url.href;
};
const [
  {bindChargePayments, chargeCostLabel},
  {preserveView, updateView, formatApiError, retryTransient, settleWithRetry},
  {assistPanelHtml, ensureAssist, bindAssist, animateAssist},
  {tripDisplayEnergyWh, tripDisplayEfficiency, tripDisplayEstimated, tripEnergyWh, tripEfficiency, tripEnergyLabel, tripSoc, DEFAULT_SOC_CAPACITY_KWH, tripDays, tripDateKey, loadRecentTrips, loadOlderTrips, joinTrips, mergeConsecutiveCharges, mergeConsecutiveTrips, tripTimeline},
  {BATTERY_LINE_CHART_CSS, renderBatteryHoursSection, bindBatteryHoursScrubber},
] = await Promise.all([
  import(dependencyURL('./carrot-charge-payment.js')),
  import(dependencyURL('./carrot-view-state.js')),
  import(dependencyURL('./carrot-assist-stats.js')),
  import(dependencyURL('./carrot-trip-days.js')),
  import(dependencyURL('./carrot-battery-chart.js')),
]);
const assetBase = new URL('./carrot-assets/', import.meta.url).href;
const OV3_CSS = (await import(dependencyURL('./carrot-flow-base-css.js'))).default;
const {enablePull} = await import(dependencyURL('./carrot-pull-refresh.js'));
const {back} = await import(dependencyURL('./carrot-back-close.js'));
const {VARIANTS_CSS: OV_VARIANTS_CSS, DIALOGS_CSS: OV_DIALOGS_CSS} = await import(dependencyURL('./carrot-flow-css.js'));
function ensureOvDialogStyle(){let st=document.getElementById('carrot-ov-dialogs');if(!st){st=document.createElement('style');st.id='carrot-ov-dialogs';document.head.append(st);}if(st.textContent!==OV_DIALOGS_CSS)st.textContent=OV_DIALOGS_CSS;}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 3D body colour choices for the vehicle colour picker. The pick lives only in this browser's localStorage.
const VEHICLE_COLORS=[['#333234','Graphite Grey'],['#18191b','Mystic Black'],['#e8e9ea','Glacier White'],['#9a9ea1','Moonstone Grey'],['#4d5155','Manganese Grey'],['#8e1b22','Kings Red'],['#2c3b57','Dusk Blue'],['#2f6290','Aurora Blue']];
// 'YYYY-MM-DD' -> 'Wed, Dec 16'; falls back to the raw value when it cannot be parsed.
const dayTitle = k => { const [y,m,d]=String(k??'').split('-').map(Number); const dt=new Date(y,(m||1)-1,d||1); return y&&m&&d&&!Number.isNaN(dt.getTime())?dt.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}):String(k??''); };
const AUX_STALE_S=600; // No colour when the 12V reading is older than this
const n = (v, digits=1) => typeof v==='number' && Number.isFinite(v) ? v.toLocaleString('en-GB',{maximumFractionDigits:digits}) : '—';
const time = (v, tz) => v && !Number.isNaN(new Date(v).getTime()) ? new Date(v).toLocaleString('en-GB',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:tz||undefined}) : 'No records';
const timeOnly = (v, tz) => v && !Number.isNaN(new Date(v).getTime()) ? new Date(v).toLocaleString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:tz||undefined}) : 'No records';
const duration = v => typeof v==='number' ? [Math.floor(v/3600),Math.floor(v/60)%60,Math.floor(v)%60].map(x=>String(x).padStart(2,'0')).join(':') : '—';
const shortDuration = v => typeof v==='number' ? (Math.floor(v/3600)?Math.floor(v/3600)+' h ':'')+Math.floor(v/60)%60+' min' : '—';
const formatDuration = s => { if(typeof s !== 'number' || !Number.isFinite(s)) return '—'; const h = Math.floor(s/3600), m = Math.floor((s%3600)/60); if(h > 0 && m > 0) return `${h}h ${m}m elapsed`; if(h > 0) return `${h}h elapsed`; return `${m}m elapsed`; };
const chargeDuration = s => { if(typeof s !== 'number' || !Number.isFinite(s)) return '—'; if(s <= 0) return 'Done'; if(s < 60) return '< 1 min'; const totalMins = Math.round(s/60); const h = Math.floor(totalMins/60); const m = totalMins%60; if(h === 0) return `${m}m`; return m === 0 ? `${h}h` : `${h}h ${m}m`; };
const formatEtaCompletionEn = (val, tz) => {
  if (!val) return 'Calculating';
  const targetDate = new Date(val);
  if (Number.isNaN(targetDate.getTime())) return '—';
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
  const dayDiff = Math.round((targetMidnight - todayMidnight) / 86400000);
  const timeStr = targetDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz || undefined });
  let dayPrefix = '';
  if (dayDiff === 1) dayPrefix = 'Tomorrow ';
  else if (dayDiff === 2) dayPrefix = 'In 2 days ';
  else if (dayDiff > 2) dayPrefix = `${targetDate.toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: tz || undefined })} `;
  return `${dayPrefix}Done at ${timeStr}`;
};
// Completion clock: '21:19', or '(Tue) 02:10' when it falls on another day (HA time zone).
const etaClock = (val, tz) => {
  const d = new Date(val); if (Number.isNaN(d.getTime())) return '';
  const opt = tz ? {timeZone: tz} : {};
  const day = x => x.toLocaleDateString('en-CA', opt);
  const t = d.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit', ...opt});
  return day(d) === day(new Date()) ? t : `(${d.toLocaleDateString('en-GB', {weekday: 'short', ...opt})}) ${t}`;
};
const tripDurationEn = s => {
  if(typeof s !== 'number' || !Number.isFinite(s) || s < 0) return '';
  const totalSec = Math.round(s);
  if(totalSec < 60) return '< 1 min';
  const h = Math.floor(totalSec / 3600), m = Math.floor((totalSec % 3600) / 60);
  if(h > 0 && m > 0) return `${h}h ${m}m`;
  if(h > 0) return `${h}h`;
  return `${m}m`;
};
// Integer SOC display rounds to nearest integer (99.6 -> 100); stored values keep the decimal.
const socDisplay = soc => typeof soc === 'number' && Number.isFinite(soc) ? Math.round(Math.max(0, Math.min(100, soc))) : null;
const batteryIconName = soc => {
  if(typeof soc !== 'number' || !Number.isFinite(soc)) return 'battery';
  const level = socDisplay(soc);
  if(level >= 95) return 'battery';
  if(level <= 5) return 'battery-outline';
  return `battery-${Math.round(level / 10) * 10}`;
};
const parkingDuration = (parkingAt, refTime) => {
  if (!parkingAt) return '—';
  const pTime = new Date(parkingAt).getTime();
  const now = refTime ? new Date(refTime).getTime() : Date.now();
  const diffMs = Math.max(0, now - pTime);
  const diffMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(diffMinutes / (60 * 24));
  const hours = Math.floor((diffMinutes % (60 * 24)) / 60);
  const mins = diffMinutes % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  parts.push(`${mins}m`);
  return parts.join(' ');
};
const icon = name => {
  if(name==='flash-double')return `<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,20px);height:var(--mdc-icon-size,20px);display:inline-block" fill="currentColor" aria-hidden="true"><path d="M3.2,4V12.8H5.6V20L11.2,10.4H8L11.2,4Z"/><path d="M12.8,4V12.8H15.2V20L20.8,10.4H17.6L20.8,4Z"/></svg>`;
  return `<ha-icon icon="mdi:${name}"></ha-icon>`;
};
const metric = (label,value,unit,ico,sub='',cls='') => `<div class="metric ${cls}">${icon(ico)}<span class="label">${label}</span><strong>${esc(value)}<small>${esc(unit)}</small></strong>${sub?`<span class="hint">${esc(sub)}</span>`:''}</div>`;
// --- rebuilt view primitives ---
const OV_TABS=[['overview','My car','car-electric'],['trips','Trips','map-marker-path'],['parking','Location','map-marker-radius'],['charge','Charging','ev-station'],['vehicle','Parking Rec','cctv']];
const cell=(label,value,unit='',sub='',cls='')=>`<div class="o-cell ${cls}"><span class="o-label">${label}</span><strong>${esc(value)}${unit?`<small>${esc(unit)}</small>`:''}</strong>${sub?`<span class="o-hint">${esc(sub)}</span>`:''}</div>`;
// Trip row icons: duration, battery (fill = level the trip ended at), efficiency.
const TRIP_IC_CLOCK='<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.4"/></svg>';
const TRIP_IC_EFF='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 11.5a5.5 5.5 0 1 1 11 0"/><path d="M8 11.5l2.6-3.4"/></svg>';
const tripBatteryIcon=end=>{const w=end==null?0:Math.max(0.6,Math.min(8.1,8.1*end/100));return `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="4.5" width="11.5" height="7" rx="1.6"/><path d="M14.5 6.8v2.4"/><rect class="f${end!=null&&end<=15?' low':''}" x="3.2" y="6.2" width="${w.toFixed(2)}" height="3.6" rx=".6"/></svg>`;};
const MEMO_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10l4 4v12H5z"/><path d="M14 4v5h5M8.5 13h7M8.5 16.5h4.5"/></svg>';
const MEMO_EDIT_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
const MEMO_PLUS_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const MEMO_CAMERA_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
// A photo is resized in the browser (long side 1600px, JPEG) before it is sent, so phone pictures stay small.
async function shrinkPhoto(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=fail;i.src=url;});
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return await new Promise(ok=>c.toBlob(ok,'image/jpeg',0.82));
  }finally{URL.revokeObjectURL(url);}
}
const MEMO_DIALOG_CSS=`dialog.carrot-memo-dlg{width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 48px);padding:0;border:0;border-radius:22px;background:var(--o-surface);color:var(--o-ink);box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:var(--ha-font-family-body,system-ui,sans-serif)}
dialog.carrot-memo-dlg::backdrop{background:rgba(0,0,0,.5)}
.carrot-memo-dlg form{display:flex;flex-direction:column;gap:14px;padding:22px}
.carrot-memo-dlg h2{margin:0;font-size:19px;font-weight:700;letter-spacing:-.02em}
.carrot-memo-dlg .sub{margin:-8px 0 0;font-size:12.5px;color:var(--o-muted);line-height:1.5}
.carrot-memo-dlg textarea{box-sizing:border-box;width:100%;min-height:88px;padding:12px 14px;border:1px solid var(--o-line);border-radius:14px;background:color-mix(in srgb,var(--o-ink) 4%,transparent);color:var(--o-ink);font:inherit;font-size:15px;line-height:1.45;resize:vertical}
.carrot-memo-dlg textarea:focus{outline:2px solid color-mix(in srgb,var(--o-accent) 55%,transparent);outline-offset:1px}
.carrot-memo-dlg svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.carrot-memo-dlg input[type=file]{display:none}
.carrot-memo-dlg .add{display:flex;align-items:center;justify-content:center;gap:8px;height:64px;border:1px dashed color-mix(in srgb,var(--o-ink) 22%,transparent);border-radius:14px;color:var(--o-muted);font-size:13.5px;font-weight:600;cursor:pointer}
.carrot-memo-dlg .add svg{width:20px;height:20px}
.carrot-memo-dlg .shot{position:relative;aspect-ratio:4/3;border-radius:14px;overflow:hidden;background:color-mix(in srgb,var(--o-ink) 7%,transparent)}
.carrot-memo-dlg .shot img{width:100%;height:100%;object-fit:cover;display:block}
.carrot-memo-dlg .shot.busy{display:grid;place-items:center;aspect-ratio:auto;height:64px;color:var(--o-muted);font-size:13px}
.carrot-memo-dlg .shot-acts{position:absolute;right:10px;bottom:10px;display:flex;gap:6px}
.carrot-memo-dlg .shot-acts>*{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 12px;border:0;border-radius:999px;background:rgba(0,0,0,.62);color:#fff;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;backdrop-filter:blur(6px)}
.carrot-memo-dlg .err{margin:0;font-size:12.5px;color:#ef4444}
.carrot-memo-dlg .err:empty{display:none}
.carrot-memo-dlg .acts{display:flex;align-items:center;gap:8px;margin-top:4px}
.carrot-memo-dlg .acts button{height:40px;padding:0 18px;border:0;border-radius:999px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.carrot-memo-dlg .del{margin-right:auto;background:color-mix(in srgb,#ef4444 14%,transparent);color:#ef4444}
.carrot-memo-dlg .cancel{background:color-mix(in srgb,var(--o-ink) 8%,transparent);color:var(--o-ink)}
.carrot-memo-dlg .save{background:var(--o-accent);color:#fff}
.carrot-memo-dlg button:disabled{opacity:.5;cursor:default}
@keyframes oDlgIn{from{opacity:0;transform:translateY(28px) scale(.94)}to{opacity:1;transform:none}}
@keyframes oDlgOut{to{opacity:0;transform:translateY(18px) scale(.96)}}
@keyframes oBackIn{from{opacity:0}to{opacity:1}}
@keyframes oZoomIn{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes oZoomOut{to{opacity:0;transform:scale(.8)}}
dialog.carrot-memo-dlg[open],dialog.carrot-charge-dialog[open]{animation:oDlgIn .42s cubic-bezier(.2,1.25,.4,1) both}
dialog.carrot-memo-dlg[open]::backdrop,dialog.carrot-memo-view[open]::backdrop,dialog.carrot-charge-dialog[open]::backdrop{animation:oBackIn .3s ease both}
dialog.carrot-memo-dlg.closing{animation:oDlgOut .22s ease-in both}
dialog.carrot-memo-dlg.closing::backdrop,dialog.carrot-memo-view.closing::backdrop{animation:oBackIn .22s ease reverse both}
dialog.carrot-memo-view[open] img{animation:oZoomIn .45s cubic-bezier(.2,1.3,.4,1) both}
dialog.carrot-memo-view.closing img{animation:oZoomOut .22s ease-in both}
.carrot-memo-dlg .shot img,.carrot-memo-dlg .add{animation:oZoomIn .35s cubic-bezier(.2,1.3,.4,1) both}
.carrot-memo-dlg button,.carrot-memo-dlg .add,.carrot-memo-dlg .shot-acts>*{transition:transform .16s,background-color .2s,opacity .2s}
.carrot-memo-dlg button:active,.carrot-memo-dlg .add:active,.carrot-memo-dlg .shot-acts>*:active{transform:scale(.94)}
.carrot-memo-dlg .err:not(:empty){animation:oShake .4s}
@keyframes oShake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.carrot-memo-dlg .shot.busy span{animation:oPulseTxt 1s ease-in-out infinite}
@keyframes oPulseTxt{50%{opacity:.4}}
@media (prefers-reduced-motion:reduce){dialog.carrot-memo-dlg,dialog.carrot-memo-view,dialog.carrot-memo-view img,dialog.carrot-charge-dialog,.carrot-memo-dlg *{animation:none!important;transition:none!important}}
dialog.carrot-memo-view{padding:0;border:0;background:transparent;max-width:100vw;max-height:100vh}
dialog.carrot-memo-view::backdrop{background:rgba(0,0,0,.88)}
dialog.carrot-memo-view img{display:block;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);border-radius:12px}`;
const chevron=dir=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${({left:'m14 6-6 6 6 6',up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6'})[dir]||'m10 6 6 6-6 6'}"/></svg>`;
const arrowSvg='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const cogSvg='<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z"/></svg>';
const boltSvgFor=fast=>fast?'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.2,4V12.8H5.6V20L11.2,10.4H8L11.2,4Z"/><path d="M12.8,4V12.8H15.2V20L20.8,10.4H17.6L20.8,4Z"/></svg>':'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7,2V13H10V22L17,10H13L17,2H7Z"/></svg>';
function leaflet() {
  if (!window.__carrotLeaflet) window.__carrotLeaflet = new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=assetBase+'leaflet.js';
    script.onload=()=>resolve(window.L.noConflict());script.onerror=()=>{window.__carrotLeaflet=null;reject(Error('Unable to load the map library. carrot-assets Check the folder.'));};document.head.append(script);
  });
  return window.__carrotLeaflet;
}

class CarrotDashboard extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.tab='overview';this.trips=[];this.charges=[];this.v={};this.offset=0;this.busy=false;this.isFromCache=false;this.selected=null;this.tripDay=null;this.chargeDay=null;this.batteryDay=null;this.batteryPage=0;this.tripWeek=0;this._mergeTripsEnabled=true;this._tripPage=1;this._maxTripPages=1;this._rawTrips=[];this._mergedTrips=[];this.cameraModal=null;this._disposed=false;this._retryWaiters=new Set();}
  get viewKey(){return 'carrot-view-'+(globalThis.location?.pathname||'')+'-'+JSON.stringify([this.config?.device_id||'default',this.config?.entity||'',this.config?.title||'']);}
  saveViewState(){
    try{sessionStorage.setItem(this.viewKey,JSON.stringify({tab:this.tab,chargeDay:this.chargeDay,tripDay:this.tripDay,batteryPage:this.batteryPage,tripWeek:this.tripWeek}));}catch{}
  }
  restoreViewState(){
    if(this._viewKey===this.viewKey)return;
    this._viewKey=this.viewKey;
    try{
      const saved=JSON.parse(sessionStorage.getItem(this.viewKey)||'null');
      if(!saved||!['overview','trips','parking','charge','vehicle'].includes(saved.tab))return;
      this.tab=saved.tab;
      for(const field of ['chargeDay','tripDay'])if(/^\d{4}-\d{2}-\d{2}$/.test(saved[field]))this[field]=saved[field];
      if(Number.isInteger(saved.batteryPage)&&saved.batteryPage>=0&&saved.batteryPage<=1)this.batteryPage=saved.batteryPage;
      if(saved.tripWeek===1)this.tripWeek=1;
    }catch{}
  }
  get cacheKey(){return 'carrot-cache-'+(this.config?.device_id||'default');}
  loadCache(){
    try{
      const raw=localStorage.getItem(this.cacheKey);
      if(!raw)return false;
      const cached=JSON.parse(raw);
      if(cached&&cached.v&&typeof cached.v==='object'&&Object.keys(cached.v).length){
        this.v=cached.v;
        if(Array.isArray(cached.trips)&&cached.trips.length){
          this._rawTrips=cached.trips;
          this._mergedTrips=mergeConsecutiveTrips(this._rawTrips,this._hass?.config?.time_zone,1800);
          this.trips=this._mergeTripsEnabled!==false?this._mergedTrips:this._rawTrips;
        }
        if(Array.isArray(cached.charges)&&cached.charges.length)this.charges=cached.charges;
        this.isFromCache=true;
        return true;
      }
    }catch(e){console.warn('Carrot HA cache load failed',e);}
    return false;
  }
  saveCache(){
    try{
      if(!this.v||!Object.keys(this.v).length)return;
      const cachedTrips=(this._rawTrips?.length?this._rawTrips:(this.trips||[])).slice(0,60);
      const cachedCharges=(this.charges||[]).slice(0,30);
      localStorage.setItem(this.cacheKey,JSON.stringify({v:this.v,trips:cachedTrips,charges:cachedCharges,cachedAt:Date.now()}));
    }catch(e){console.warn('Carrot HA cache save failed',e);}
  }
  setConfig(config){this.config=config;if(config.vehicle_3d!==false)import(dependencyURL('./carrot-vehicle-3d.js')).then(m=>m.primeVehicle3d(config)).catch(()=>{});this.restoreViewState();this.themeMode=config.color_mode||'auto';try{this.themeMode=localStorage.getItem('carrot-theme-'+(config.device_id||'default'))||this.themeMode;}catch{}this.vehicleColor=null;try{this.vehicleColor=localStorage.getItem('carrot-vehicle-color-'+(config.device_id||'default'))||null;}catch{}if(this._colorControl)this.paintColorControl();this.applyTheme();if(!this.v||!Object.keys(this.v).length)this.loadCache();this.render();}
  applyTheme(){
    if(!['auto','light','dark'].includes(this.themeMode))this.themeMode='auto';
    const dark=this.themeMode==='auto'?(this._hass?.themes?.darkMode??window.matchMedia('(prefers-color-scheme: dark)').matches):this.themeMode==='dark';
    this.setAttribute('data-theme',dark?'dark':'light');
    if(this.cameraModal)this.cameraModal.setTheme(dark?'dark':'light');
  }
  set hass(hass){const oldCharging=this._hass?.states?.[this.config?.charging_entity||this.v?.entity_ids?.charging]?.state;const previous=this._hass?.states?.[this.config?.online_entity||this.v?.entity_ids?.comma_online]?.state;this._hass=hass;if(this._kakaoPending){const f=this._kakaoPending;this._kakaoPending=null;f();}this.applyTheme();if(!this.initialized){this.initialized=true;if(!this.v||!Object.keys(this.v).length)this.loadCache();this.load();}else if(oldCharging!==hass.states?.[this.config?.charging_entity||this.v?.entity_ids?.charging]?.state||previous!==hass.states?.[this.config?.online_entity||this.v?.entity_ids?.comma_online]?.state){this.render();}}
  connectedCallback(){
    this._disposed=false;
    clearInterval(this.timer);clearInterval(this.liveTimer);
    this.timer=setInterval(()=>{if(this._hass&&!document.hidden&&this.getClientRects?.().length!==0)this.load(true);},60000);
    this.liveTimer=setInterval(()=>{if(this._hass&&!document.hidden&&this.getClientRects?.().length!==0)this.loadLive();},15000);
    this._onVisible=()=>{if(!document.hidden&&this._hass){this.loadLive();this.load(true);}};
    document.addEventListener('visibilitychange',this._onVisible);
    if(this.initialized)this._onVisible();
    this.updateFill();
    this.setupTabsObserver();
    this.pullLabel='Refresh';this._pullOff?.();this._pullOff=enablePull(this);
    // Drop-down panels (<details>) play a short closing animation instead of vanishing.
    if(!this._detailsCloseBound&&this.shadowRoot){this._detailsCloseBound=true;this.shadowRoot.addEventListener('click',e=>{
      const s=e.target.closest?.('summary'),d=s?.parentElement;
      if(!d||d.tagName!=='DETAILS'||!d.open||this.dataset.ov!=='flow'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      e.preventDefault();if(d.classList.contains('is-closing'))return;
      d.classList.add('is-closing');setTimeout(()=>{d.open=false;d.classList.remove('is-closing');},170);
    });}
  }
  disconnectedCallback(){this._disposed=true;if(this._parkAddrTimer){clearTimeout(this._parkAddrTimer);this._parkAddrTimer=null;this._parkAddrReq='';}if(this._retryWaiters)for(const cancel of Array.from(this._retryWaiters))cancel();this.saveViewState();this._closeColorControl?.();if(this._v3d)import(dependencyURL('./carrot-vehicle-3d.js')).then(m=>m.disposeVehicle3d(this)).catch(()=>{});this._tabsObserver?.disconnect();this._tabsObserver=null;if(this._boundScrollSync){window.removeEventListener('scroll',this._boundScrollSync);this._boundScrollSync=null;}this._chargePaymentEditor?.remove();this._chargePaymentEditor=null;this.clearMiniMaps();clearInterval(this.timer);clearInterval(this.liveTimer);document.removeEventListener('visibilitychange',this._onVisible);if(this.map){this.map.remove();this.map=null;}if(this.cameraModal){try{this.cameraModal.destroy();}catch(e){}this.cameraModal=null;}if(this._parkingNvr){try{this._parkingNvr.destroy();}catch(e){}this._parkingNvr=null;}this._closeReplay?.();this._pullOff?.();this._pullOff=null;}
  // Panel view: fill the screen height. config.fill_height true/false overrides the detection.
  updateFill(){const f=this.config?.fill_height;let on=f===true;if(f==null){let n=this;for(let i=0;i<60&&n;i++){if(n.tagName==='HUI-PANEL-VIEW'){on=true;break;}n=n.assignedSlot||n.parentNode||n.host;}}if(this.toggleAttribute&&this.hasAttribute?.('data-fill')!==on)this.toggleAttribute('data-fill',on);}
  setupTabsObserver(){
    this._tabsObserver?.disconnect();
    this._tabsObserver=null;
    const target=this.shadowRoot?.querySelector('.nav');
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
  getCardSize(){return 8;}
  getGridOptions(){return {columns:36,rows:"auto",min_columns:6};}
  _waitRetry(ms){
    if(this._disposed)return Promise.resolve(false);
    if(!ms||ms<=0)return Promise.resolve(!this._disposed);
    return new Promise(resolve=>{
      const cancel=()=>{clearTimeout(timer);this._retryWaiters?.delete(cancel);resolve(false);};
      const timer=setTimeout(()=>{this._retryWaiters?.delete(cancel);resolve(!this._disposed);},ms);
      (this._retryWaiters=this._retryWaiters||new Set()).add(cancel);
    });
  }
  async loadLive(){
    if(this.liveBusy||!this.device)return;
    this.liveBusy=true;
    const id=encodeURIComponent(this.device.entry_id);
    const costEpoch=this._chargeCostEpoch||0;
    const apply=dash=>{
      const next={...dash.values,battery_history:this.v.battery_history};
      if(costEpoch!==(this._chargeCostEpoch||0))next.charge_cost_totals=this.v.charge_cost_totals;
      // Timestamps are displayed to the minute; avoid rebuilding maps for
      // an unchanged sample merely because its age increased by 15 seconds.
      const signature=value=>JSON.stringify(value,(key,item)=>key==='measurement_age_s'?undefined:key==='live_checked_at'&&item?String(item).slice(0,16):item);
      const changed=!this._vehicleDataReady||this.liveError||this.isFromCache||signature(next)!==signature(this.v);
      this.liveError='';
      this.v=next;this.isFromCache=false;this._vehicleDataReady=true;
      if(changed){this.saveCache();this.render();}
    };
    try{
      // Publish HA's in-memory state before waiting on the cloud network.
      await retryTransient(async()=>{
        if(!this._liveLoaded){
          apply(await this._hass.callApi('GET',`carrot_ha/v1/dashboard/${id}?live=1`));
          this._liveLoaded=true;
        }
        apply(await this._hass.callApi('GET',`carrot_ha/v1/dashboard/${id}?live=1&refresh=1`));
      },{delays:this._retryDelays??[1500],wait:ms=>this._waitRetry(ms)});
    }catch(e){this.liveError=formatApiError(e,'en');this.render();}
    finally{this.liveBusy=false;if(this.tab==='trips')ensureAssist(this);}
  }
  async load(quiet=false){
    if(this.busy){this.loadLive();return;}this.busy=true;if(this.setAttribute)this.setAttribute('data-loading','true');this.error='';
    const refBtn=this.shadowRoot?.querySelector('.refresh');if(refBtn)refBtn.textContent='Refreshing…';
    try{
      if(!this.v||!Object.keys(this.v).length){
        this.loadCache();
        if(!this.v||!Object.keys(this.v).length)this.render();
      }
      const delays=this._retryDelays??[1500,3000];
      const wait=ms=>this._waitRetry(ms);
      const devices=await retryTransient(()=>this._hass.callApi('GET','carrot_ha/v1/devices'),{delays,wait});
      const requested=this.config?.device_id;
      this.device=devices.devices.find(d=>d.device_id===requested)||(!requested?devices.devices[0]:null);
      if(!this.device)throw Error('Carrot HA device not found. Check the device_id in card configuration.');
      const id=encodeURIComponent(this.device.entry_id);
      this.loadLive();
      const costEpoch=this._chargeCostEpoch||0;
      // Publish each independent resource immediately, including on a cold start.
      // Settle every request before releasing busy so retries cannot overlap history.
      const publish=()=>{this.saveCache();this.render();};
      await settleWithRetry([
        ()=>this._hass.callApi('GET',`carrot_ha/v1/dashboard/${id}`).then(dash=>{
          this.v={...this.v,battery_history:dash.values.battery_history,...(costEpoch===(this._chargeCostEpoch||0)?{charge_cost_totals:dash.values.charge_cost_totals}:{})};
          publish();
        }),
        ()=>loadRecentTrips(this._hass.callApi.bind(this._hass),id).then(tripsRes=>{
          this._recentTrips=tripsRes.events||[];this._tripsLoaded=true;
          this.applyTrips();
          publish();
          if(this.tripWeek)this.loadOlder();
        }),
        ()=>this._hass.callApi('GET',`carrot_ha/v1/history/${id}?kind=charge&limit=100&offset=0`).then(chargesRes=>{
          if(costEpoch===(this._chargeCostEpoch||0)){
            this._chargesLoaded=true;this.charges=chargesRes.charge_costs_grouped?chargesRes.events:mergeConsecutiveCharges(chargesRes.events);
            publish();
          }
        })
      ],{delays,wait});
    }catch(e){this.error=formatApiError(e,'en');}
    finally{this._initialDataSettled=true;this.busy=false;if(this.removeAttribute)this.removeAttribute('data-loading');this.render();}
  }
  // What to say where a value is missing: still on its way, could not be fetched, or really empty.
  // A value the vehicle has not reported yet must never read as a fact such as "locked" or "no trips".
  loadState(kind){
    const have=kind==='vehicle'?Object.keys(this.v||{}).some(k=>k!=='battery_history'&&k!=='charge_cost_totals')
      :kind==='battery'?Boolean(this.v?.battery_history):kind==='trips'?Boolean(this._tripsLoaded||this.trips?.length):Boolean(this._chargesLoaded||this.charges?.length);
    if(have)return 'ready';
    if(this.busy||(kind==='vehicle'&&this.liveBusy))return 'wait';
    return this._initialDataSettled?'failed':'ready';
  }
  orLoading(kind,text){const state=this.loadState(kind);return state==='wait'?'Loading':state==='failed'?'Could not load':text;}
  // Same cell, but with the loading text in place of a figure that has not arrived.
  cellOf(kind,label,...rest){const state=this.loadState(kind);return state==='ready'?cell(label,...rest):cell(label,state==='wait'?'Loading':'—','','',state==='wait'?'is-wait':'');}
  // The trip list is the regular seven-day load plus the older week once that has been opened.
  applyTrips(){
    const selectedStart=this.selected!==null?this.trips[this.selected]?.data?.started_at:null;
    this._rawTrips=joinTrips(this._recentTrips||this._rawTrips,this._older?.events);
    this._mergedTrips=mergeConsecutiveTrips(this._rawTrips,this._hass?.config?.time_zone,1800);
    this.trips=this._mergeTripsEnabled!==false?this._mergedTrips:this._rawTrips;
    const idx=selectedStart!=null?this.trips.findIndex(e=>e.data?.started_at===selectedStart):-1;
    this.selected=idx!==-1?idx:null;
    if(this.selected!==null)this._pageSelection=this.selected;
  }
  // Trips of 8-14 days ago no longer change, so they are read once a day and only when that week is opened.
  async loadOlder(){
    const day=tripDateKey(new Date(),this._hass?.config?.time_zone);
    if(!this.device||this._olderBusy||this._older?.day===day)return;
    this._olderBusy=true;this._olderError=false;
    try{
      const events=await loadOlderTrips(this._hass.callApi.bind(this._hass),encodeURIComponent(this.device.entry_id));
      this._older={day,events};this.applyTrips();
    }catch(e){this._olderError=true;console.warn('Carrot HA: older trips failed to load',e);}
    finally{this._olderBusy=false;if(!this._disposed)this.render();}
  }
  tripWeekDays(events=this.trips){return tripDays(events,this._hass?.config?.time_zone,new Date(),this.tripWeek);}
  moveTripWeek(delta){
    const week=Math.min(1,Math.max(0,this.tripWeek+delta));
    if(week===this.tripWeek)return;
    this.tripWeek=week;this.tripDay=this.tripWeekDays().at(-1).key;this.selected=null;this._tripPage=1;this._tripsOpen=false;
    this.render();this.saveViewState();
    if(week)this.loadOlder();
  }
  clearMiniMaps(dispose=true){
    if(this._mapResizeObserver){try{this._mapResizeObserver.disconnect();}catch(e){}}
    if(this._resizeRaf){cancelAnimationFrame(this._resizeRaf);this._resizeRaf=null;}
    if(!dispose)return;
    const maps=new Set([...(this.miniMaps||[]),...Array.from(this._miniMapHolders?.values()||[],holder=>holder.map)]);
    this._miniMapHolders?.clear();this.miniMaps=[];
    for(const map of maps){try{map.remove();}catch(e){console.warn("Carrot HA: map cleanup failed",e);}}
  }
  render(){const snapRoot=this.shadowRoot;if(snapRoot)this._numSnap={tab:this.tab,vals:[...snapRoot.querySelectorAll('.o-soc>b, .o-strip .o-cell>strong')].map(n=>n.firstChild?.nodeType===3?n.firstChild.nodeValue:null),words:[...snapRoot.querySelectorAll('.o-soc>b, .o-strip .o-cell>strong')].map(n=>n.textContent)};const toTop=this._renderedTab!==undefined&&this._renderedTab!==this.tab;this._renderedTab=this.tab;const out=preserveView(this,()=>this.renderContent(),{toTop});bindAssist(this);if(this.tab==='trips'){animateAssist(this);ensureAssist(this);}if(this.tab==='vehicle'){const h=this.shadowRoot?.querySelector('.parking-nvr-host');if(h&&this._parkingNvr)this._parkingNvr.mount(h);else this.mountParkingNvr();}if(this.tab==='trips')this.mountReplay();this.animateAfterRender();return out;}
  // Play buttons in the trip list; the replay itself is a page of its own.
  async mountReplay(){
    try{
      const m=this._replayModule=await import(dependencyURL('./carrot-replay.js'));if(this._disposed||!this.device)return;m.themeReplay(this);
      if(this.tab==='trips'&&await m.replayIndex(this,this.device.entry_id)&&!this._disposed&&this.tab==='trips')this.render();
    }catch(e){console.warn('Carrot HA: replay load failed',e);}
  }
  async mountParkingNvr(){
    const host=this.shadowRoot?.querySelector('.parking-nvr-host');
    if(!host)return;
    try{
      const mod=await import(dependencyURL('./carrot-parking-nvr.js'));
      if(this._disposed||this.tab!=='vehicle')return;
      if(this.shadowRoot&&!this.shadowRoot.querySelector('#carrot-parking-nvr-style')){
        const st=document.createElement('style');
        st.id='carrot-parking-nvr-style';
        st.textContent=mod.PARKING_NVR_CSS;
        this.shadowRoot.appendChild(st);
      }
      if(!this._parkingNvr)this._parkingNvr=new mod.ParkingNvrController(this,'en');
      const liveHost=this.shadowRoot?.querySelector('.parking-nvr-host');
      if(liveHost)this._parkingNvr.mount(liveHost);
    }catch(e){console.warn('Carrot HA: parking NVR load failed',e);}
  }
  renderContent(){
    ensureOvDialogStyle();if(this.dataset)this.dataset.ov='flow';
    this._renderId=(this._renderId||0)+1;
    const mapContext=JSON.stringify([this.tab,this.tripDay,this.selected===null?null:this.trips[this.selected]?.data?.started_at]);
    if(this.map&&this._mapContext===mapContext){this._mapView={center:this.map.getCenter(),zoom:this.map.getZoom()};}
    else if(this._mapContext!==mapContext){this._mapView=null;}
    this._mapContext=mapContext;
    this.clearMiniMaps(this.tab!=='overview');
    // Keep the interactive map alive until drawMap decides whether its data changed.
    if(this.tab==='trips'){
      const days=this.tripWeekDays();
      if(!this.tripDay||!days.some(d=>d.key===this.tripDay)){
        const today=days.find(d=>d.today)||days[days.length-1];
        this.tripDay=today?today.key:null;
        this.selected=null;
      }
      if(this.selected!==null){
        const curTrip=this.trips[this.selected];
        const dayObj=days.find(d=>d.key===this.tripDay);
        if(!curTrip||!dayObj||!dayObj.indices.includes(this.selected)){
          this.selected=null;
        }
      }
    }
    if(this.tab==='charge'){
      const days=this.batteryChargeDays();
      if(!this.chargeDay||!days.some(d=>d.key===this.chargeDay)){
        const today=days.find(d=>d.today)||days[days.length-1];
        this.chargeDay=today?today.key:null;
      }
      const bDays=this.v?.battery_history;
      if(Array.isArray(bDays)&&this.chargeDay){
        const bIdx=bDays.findIndex(x=>x.date===this.chargeDay);
        if(bIdx!==-1)this.batteryDay=bIdx;
      }
    }
    const v=this.v;
    const isTrip=this.tab==='trips';
    const isSpecificTrip=isTrip&&this.selected!==null&&Boolean(this.trips[this.selected]);
    const trip=isSpecificTrip?(this.trips[this.selected]?.data||{}):{};
    const route=trip.route||[];
    const state=this.vehicleStatus(v),badge=state.label;
    updateView(this.shadowRoot,`<link rel="stylesheet" href="${assetBase}leaflet.css"><style>${BATTERY_LINE_CHART_CSS}${OV3_CSS}${OV_VARIANTS_CSS}</style><div class="carrot-floating-bubble" aria-hidden="true"><span class="bubble-dot"></span><span class="bubble-dot"></span><span class="bubble-dot"></span></div><ha-card class="ov3"><header class="o-top"><div class="o-id"><h1>${esc(this.config?.vehicle_name||this.v?.vehicle_model||'Volkswagen MEB')}</h1><span class="o-state ${state.key}"><i></i>${badge}</span></div><div class="o-tools"><span class="o-conn ${(v.live_status||v.cloud_status)==='ok'?'ok':''}" title="Vehicle data received ${esc(time(v.measured_at))}"><i></i><span>Receiver${(v.live_status||v.cloud_status)==='ok'?'':` ${esc(v.live_status||v.cloud_status||'checking')}`}</span></span><details class="o-settings"><summary aria-label="Display settings">${cogSvg}</summary><div class="o-settings-pop"><b>Display settings</b></div></details></div></header><nav class="nav o-tabs" aria-label="Dashboard tabs"><span class="o-tab-ink" aria-hidden="true"></span>${OV_TABS.map(([key,label,ic])=>`<button data-tab="${key}" class="${this.tab===key?'active':''}" aria-current="${this.tab===key?'page':'false'}"><ha-icon icon="mdi:${ic}" aria-hidden="true"></ha-icon><span>${label}</span></button>`).join('')}</nav><main class="main o-main">${this.error||this.liveError?`<div class="error">${esc(this.error||this.liveError)}</div>`:''}${this.body(v,trip,isTrip)}</main></ha-card>`);
    this.shadowRoot.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.tab==='trips'&&this.tab!=='trips'){this.selected=null;this.tripDay=null;this.tripWeek=0;}if(b.dataset.tab==='charge'&&this.tab!=='charge'){this.chargeDay=null;this.batteryDay=null;}this.tab=b.dataset.tab;this.render();this.saveViewState();});
    this.setupTabsObserver();
    this.updateFill();
    this.fitMarkLabels();
    try{for(const an of this.shadowRoot.getAnimations?.()||[])if(an.animationName==='oSweep'&&an.startTime!==0)an.startTime=0;}catch(_){}
    /* previous theme stylesheet removed: the design system lives in carrot-ov3-css.js */
    if(this.cameraModal?.wrapper&&!this.shadowRoot.contains(this.cameraModal.wrapper)){
      this.shadowRoot.appendChild(this.cameraModal.wrapper);
    }
    const isDrivingState=state.key==='driving'||v.onroad===true;
    if(isDrivingState&&this.cameraModal&&this.cameraModal.isOpen){
      this.cameraModal.setState('stopped','Driving detected: camera monitoring automatically stopped for safety.');
      this.cameraModal.cleanupSession();
    }
    this.syncVehicle3d(v,state);
    const camBtn=this.shadowRoot.querySelector('#camera360Trigger');
    if(camBtn){
      camBtn.onclick=(e)=>{
        e.preventDefault();
        e.stopPropagation();
        this.openCamera360(camBtn);
      };
    }
    this.shadowRoot.querySelectorAll('[data-trip-week]').forEach(b=>b.onclick=()=>this.moveTripWeek(Number(b.dataset.tripWeek)));
    this.shadowRoot.querySelectorAll('[data-battery-page]').forEach(b=>b.onclick=()=>this.moveBatteryPage(Number(b.dataset.batteryPage)));
    this.shadowRoot.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{
      const idx=Number(b.dataset.day);
      this.batteryDay=idx;
      const bDate=b.dataset.date||this.v?.battery_history?.[idx]?.date;
      if(bDate)this.chargeDay=bDate;
      this.render();
    });
    bindBatteryHoursScrubber(this.shadowRoot,this._batteryHoverSlots,'en');

    const themeControl=document.createElement('label');themeControl.className='theme-control';
    themeControl.innerHTML='Theme <select aria-label="Theme"><option value="auto">Auto · HA theme</option><option value="light">Light</option><option value="dark">Dark</option></select>';
    const select=themeControl.querySelector('select');select.value=this.themeMode||'auto';
    select.onchange=()=>{this.themeMode=select.value;try{localStorage.setItem('carrot-theme-'+(this.config?.device_id||'default'),this.themeMode);}catch{}this.applyTheme();};
    const displayControls=document.createElement('div');displayControls.className='display-controls';if(this.config?.vehicle_3d!==false)displayControls.append(this.vehicleColorControl());displayControls.append(themeControl);displayControls.append(this._kakaoCtl||=this.kakaoKeyControl());(this.shadowRoot.querySelector('.o-settings-pop')||this.shadowRoot.querySelector('main')).append(displayControls);
    const refreshBtn=this.shadowRoot.querySelector('.refresh');if(refreshBtn)refreshBtn.onclick=()=>this.load();
    this.shadowRoot.querySelectorAll('[data-trip-day]').forEach(b=>b.onclick=(e)=>{if(e){e.preventDefault();e.stopPropagation();}this.tripDay=b.dataset.tripDay;this.selected=null;this._tripPage=1;this._tripsOpen=false;this.render();});
    const mergeBtn=this.shadowRoot.querySelector('#btnToggleTripMerge');
    if(mergeBtn){
      mergeBtn.onclick=(e)=>{
        e.preventDefault();e.stopPropagation();
        this._mergeTripsEnabled=!(this._mergeTripsEnabled!==false);
        this.trips=this._mergeTripsEnabled?this._mergedTrips:this._rawTrips;
        this.selected=null;
        this._tripPage=1;
        this._tripsOpen=false;
        this.render();
      };
    }
    const moreBtn=this.shadowRoot.querySelector('[data-trips-more]');
    if(moreBtn)moreBtn.onclick=(e)=>{e.preventDefault();e.stopPropagation();this._tripsOpen=!this._tripsOpen;this._fxNext=this._tripsOpen?'expand':'collapse';this.resizeTripsAnimated(()=>this.render());};
    this.fitTripList();
    this.bindMemo();
    this.fitLocationMap();
    this.shadowRoot.querySelectorAll('[data-nav-page]').forEach(b=>b.onclick=(e)=>{
      e.stopPropagation();
      const dir=b.dataset.navPage;
      if(dir==='prev'){
        this._tripPage=Math.max(1,(this._tripPage||1)-1);
      }else if(dir==='next'){
        this._tripPage=Math.min(this._maxTripPages||1,(this._tripPage||1)+1);
      }
      this.render();
    });
    bindChargePayments(this,true);
    this.shadowRoot.querySelectorAll('[data-charge-day]').forEach(b=>b.onclick=()=>{
      this.chargeDay=b.dataset.chargeDay;
      const bDays=this.v?.battery_history;
      if(Array.isArray(bDays)){
        const bIdx=bDays.findIndex(x=>x.date===this.chargeDay);
        if(bIdx!==-1)this.batteryDay=bIdx;
      }
      this.render();
    });
    this.shadowRoot.querySelectorAll('[data-replay-trip]').forEach(b=>b.onclick=e=>{e.stopPropagation();this._replayModule?.openReplay(this,'en',this.device.entry_id,this.trips[Number(b.dataset.replayTrip)]?.data);});
    this.shadowRoot.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>{const clicked=Number(b.dataset.trip);this.selected=this.selected===clicked?null:clicked;this.tab='trips';this.render();});
    this.shadowRoot.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{this.offset=Math.max(0,this.offset+Number(b.dataset.page)*20);this.selected=null;this.load();});
    const copyBtn=this.shadowRoot.querySelector('.copy-raw-btn');
    if(copyBtn)copyBtn.onclick=async(e)=>{
      e.preventDefault();e.stopPropagation();
      const raw=JSON.stringify(v,null,2);
      try{
        if(navigator.clipboard&&window.isSecureContext){
          await navigator.clipboard.writeText(raw);
        }else{
          const ta=document.createElement('textarea');
          ta.value=raw;ta.style.position='fixed';ta.style.opacity='0';
          document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();
        }
        copyBtn.classList.add('copied');
        copyBtn.innerHTML=`${icon('check')} <span>Copied!</span>`;
        setTimeout(()=>{if(copyBtn.isConnected){copyBtn.classList.remove('copied');copyBtn.innerHTML=`${icon('content-copy')} <span>Copy all</span>`;}},2000);
      }catch(err){
        copyBtn.innerHTML=`${icon('alert-circle-outline')} <span>Copy failed</span>`;
        setTimeout(()=>{if(copyBtn.isConnected){copyBtn.classList.remove('copied');copyBtn.innerHTML=`${icon('content-copy')} <span>Copy all</span>`;}},2000);
      }
    };
    if(this.tab==='overview')this.scheduleMiniMaps(v);
    if (typeof window !== 'undefined' && window.ResizeObserver) {
      this._mapResizeObserver = new ResizeObserver(() => {
        if (!this._resizeRaf) {
          this._resizeRaf = requestAnimationFrame(() => {
            this._resizeRaf = null;
            if (this.miniMaps && this.miniMaps.length) {
              this.miniMaps.forEach(m => {
                try { m.invalidateSize(); } catch (e) {}
              });
            }
          });
        }
      });
      this.shadowRoot?.querySelectorAll('.mini-map').forEach(el => {
        this._mapResizeObserver.observe(el);
      });
    }
    if(!this.shadowRoot.querySelector('.map')&&this.map){this.map.remove();this.map=null;}
    if(this.shadowRoot.querySelector('.map')){
      const dayObj=isTrip?this.tripWeekDays().find(d=>d.key===this.tripDay):null;
      const dayTrips=(dayObj?.indices||[]).map(i=>this.trips[i]?.data).filter(Boolean);
      this.drawMap(isSpecificTrip?route:[],v,(!isSpecificTrip&&isTrip)?dayTrips:[],isSpecificTrip?trip:null);
    }
  }
  body(v,trip,isTrip){
    if(this.tab==='overview')return this.overview(v);
    if(this.tab==='parking'){
      const isDriving=this.vehicleStatus(v).key==='driving';
      const parkDur=parkingDuration(v.parking_at);
      let auxStatus='Normal · No discharge risk';
      if(typeof v.aux_voltage==='number'){
        if(v.aux_voltage<12.0)auxStatus='Warning · Low voltage';
        else if(v.aux_voltage<12.4)auxStatus='Normal · Stable voltage';
      }
      const tiles=`
        ${cell('Battery level',n(socDisplay(v.soc_percent),0),'%',`${n(v.battery_kwh,1)} kWh stored`)}
        ${cell('Odometer',n(v.odometer_km,0),'km','Odometer reading')}
        ${isDriving?cell('Current speed',n(v.speed_kph,0),'km/h','Live cluster speed'):cell('12V battery',n(v.aux_voltage,1),'V',auxStatus)}
      `;
      if(!isDriving)this.ensureParkingAddress(v);
      const lat=isDriving?(v.latitude??v.parking_latitude):v.parking_latitude;
      const lng=isDriving?(v.longitude??v.parking_longitude):v.parking_longitude;
      const timeStr=this.loadState('vehicle')!=='ready'?this.orLoading('vehicle',''):isDriving?`Live update ${time(v.measured_at, this._hass?.config?.time_zone)}`:`Recorded ${time(v.parking_at, this._hass?.config?.time_zone)}`;
      const chipHtml=this.loadState('vehicle')!=='ready'?'':isDriving
        ?`<span class="o-chip drive"><i></i>Driving (live)</span>`
        :`<span class="o-chip"><i></i>Parked${parkDur&&parkDur!=='—'?` · ${esc(parkDur)} ago`:''}</span>`;
      const captionSub=isDriving
        ?'Live vehicle location'
        :v.parking_estimated?`Estimated parking · Last GPS fix (GPS measured ${time(v.parking_gps_at, this._hass?.config?.time_zone)})`:'';
      return `<section class="o-loc"><div class="map"></div><div class="o-loc-over">${chipHtml}${isDriving?'<h2>Vehicle location</h2>':`<h2 class="o-loc-addr" title="${esc(this.parkingAddress(v))}">${esc(this.parkingAddress(v)||'Parking location')}</h2>`}<p>${timeStr}</p></div><div class="o-loc-foot">${lat==null&&this.loadState('vehicle')!=='ready'?'':lat==null?'<b>'+this.orLoading('vehicle','Waiting for location')+'</b>':isDriving?`<b>${n(lat,5)}, ${n(lng,5)}</b>`:''}<span class="o-loc-me" data-me-distance>${esc(this._meDistance||'')}</span>${captionSub?`<span>${esc(captionSub)}</span>`:''}</div>${isDriving?'':this.memoBlockHtml(v)}</section>`;
    }
    if(this.tab==='vehicle')return this.vehicleStatusView(v);
    if(this.tab==='charge'){
      let slowKwh = v.month_slow_kwh;
      let fastKwh = v.month_fast_kwh;
      let totalKwh = v.month_charge_kwh;
      const costKrw = v.charge_cost_totals?.effective_cost_krw ?? v.month_charge_cost ?? 0;
      if (slowKwh == null || fastKwh == null) {
        let sSum = 0, fSum = 0, hasCharges = false;
        const now = new Date();
        const curY = now.getFullYear(), curM = now.getMonth();
        for (const e of (this.charges || []).filter(e=>!e?.data?.excluded)) {
          const ed = e?.data || e || {};
          if (!ed.started_at || ed.energy_kwh == null) continue;
          const d = new Date(ed.started_at);
          if (d.getFullYear() === curY && d.getMonth() === curM) {
            hasCharges = true;
            const fast = (ed.can_mode != null ? ed.can_mode === 6 : Boolean(ed.duration_s && (ed.energy_kwh / (ed.duration_s / 3600) > 11)));
            if (fast) fSum += ed.energy_kwh;
            else sSum += ed.energy_kwh;
          }
        }
        if (slowKwh == null) slowKwh = hasCharges ? Math.round(sSum * 10) / 10 : 0.0;
        if (fastKwh == null) fastKwh = hasCharges ? Math.round(fSum * 10) / 10 : 0.0;
        if (totalKwh == null) totalKwh = hasCharges ? Math.round((sSum + fSum) * 10) / 10 : 0.0;
      }
      const splitTotal=(slowKwh||0)+(fastKwh||0);const slowPct=splitTotal>0?(slowKwh||0)/splitTotal*100:0;
      return `<div class="o-charge-grid">${this.batteryHistory()}${this.chargeHistory()}</div><section class="o-strip o-mini">${this.cellOf('vehicle','Charged this month',n(totalKwh),'kWh')}${this.cellOf(v.charge_cost_totals?'vehicle':'battery','Cost this month',n(costKrw,0),'KRW')}${this.cellOf('vehicle','Slow charging',n(slowKwh),'kWh')}${this.cellOf('vehicle','Fast charging',n(fastKwh),'kWh')}</section>`;
    }
    const isSpecificTrip=isTrip&&this.selected!==null&&Boolean(this.trips[this.selected]);
    const curTrip=isSpecificTrip?(this.trips[this.selected]?.data||{}):{};
    // API trips already contain distance repairs. Display merging must not
    // change which measured trips contribute to the daily totals.
    const summaryTrips=this._rawTrips?.length?this._rawTrips:this.trips.flatMap(e=>
      e.data?.merge_parts?.length?e.data.merge_parts.map(data=>({...e,data})):[e]);
    const days=isTrip?this.tripWeekDays(summaryTrips):[];
    const curDayObj=isTrip?days.find(d=>d.key===this.tripDay):null;
    const dayIndices=curDayObj?.indices||[];
    const dayTrips=dayIndices.map(i=>summaryTrips[i]?.data).filter(Boolean);

    let tiles='';
    if(isTrip){
      const capacity = v?.soc_capacity_kwh || DEFAULT_SOC_CAPACITY_KWH;
      if(isSpecificTrip){
        const distVal=curTrip.distance_m!=null?(curTrip.distance_estimated?'≈ ':'')+n(curTrip.distance_m/1000,2):'—';
        const durVal=curTrip.duration_s!=null?duration(curTrip.duration_s):'—';
        const eff = tripDisplayEfficiency(curTrip, capacity);
        const effVal=eff!=null&&Number.isFinite(eff)?n(eff,1):'—';
        const spdVal=curTrip.route?.length?n(this.maxSpeed(curTrip.route),0):'—';
        tiles=cell('Distance',distVal,'km')+cell('Duration',durVal)+cell('Efficiency',effVal,'km/kWh')+cell('Top speed',spdVal,'km/h');
      }else{
        const totalDistM=dayTrips.reduce((acc,t)=>acc+(t.distance_m||0),0);
        const totalDurS=dayTrips.reduce((acc,t)=>acc+(t.duration_s||0),0);
        let distWithEnergyM=0,energyWhSum=0;
        for(const t of dayTrips){
          if(tripEnergyWh(t) != null&&t.distance_m>0){
            energyWhSum+=tripEnergyWh(t);
            distWithEnergyM+=t.distance_m;
          }
        }
        const dayAvgEff=energyWhSum>0&&distWithEnergyM>0?(distWithEnergyM/1000)/(energyWhSum/1000):null;
        const dayAvgSpeed=totalDurS>0&&totalDistM>0?(totalDistM/totalDurS)*3.6:null;

        const distVal=dayTrips.length?(dayTrips.some(t=>t.distance_estimated)?'≈ ':'')+n(totalDistM/1000,2):'—';
        const durVal=dayTrips.length?duration(totalDurS):'—';
        let effVal=dayAvgEff!=null?n(dayAvgEff,1):'—';
        const spdVal=dayAvgSpeed!=null?n(dayAvgSpeed,0):'—';

        tiles=this.cellOf('trips','Distance',distVal,'km')+this.cellOf('trips','Duration',durVal)+this.cellOf('trips','Avg efficiency',effVal,'km/kWh',distWithEnergyM < totalDistM ? 'Measured trips only' : '')+this.cellOf('trips','Avg speed',spdVal,'km/h');
      }
    }else{
      tiles=cell('Battery level',n(socDisplay(v.soc_percent),0),'%',`${n(v.battery_kwh)} / ${n(v.soc_capacity_kwh)} kWh`)+cell('Odometer',n(v.odometer_km,0),'km',v.stale?'Last measured':'Vehicle display')+cell('Distance this month',n(v.month_distance_km),'km',`${n(v.month_trip_count,0)} trips`)+cell('Charging power',n(v.charge_power_kw??(v.charge_power_w==null?null:v.charge_power_w/1000),v.charge_mode==='dc_charging'?0:1),'kW',v.charging?'Vehicle CAN reading':'Based on observations');
    }

    const panelTitle=isTrip
      ?(isSpecificTrip?'Trip details':(this.tripDay?`${dayTitle(this.tripDay)} trip summary`:'Trip summary'))
      :'Parking location';
    const panelTime=isTrip
      ?(isSpecificTrip?time(curTrip.started_at):(dayTrips.length?`${dayTrips.length} trips total`:this.orLoading('trips','No records')))
      :time(v.parking_at);

    const estimates=isTrip?(isSpecificTrip?[curTrip]:dayTrips).flatMap(t=>this.estimatedStarts(t)):[];
    const estKey='<svg class="est-key" viewBox="0 0 26 8" aria-hidden="true"><path d="M2 4H24"/></svg>';
    const estHow=estimates.every(e=>e.known)?'along a road driven before':estimates.some(e=>e.known)?'along a road driven before or a straight line':'as a straight line';
    // One more legend entry on the same line; the explanation stays in the tooltip.
    const estNote=estimates.length?` · <span class="est-note" title="Drawn from the previous arrival point ${estHow}. Not added to the distance.">${estKey}Estimated</span>`:'';
    const routeCaption=isTrip
      ?(isSpecificTrip
          ?`<div class="sub"><span class="legend-dot start"></span>Start · <span class="legend-dot end"></span>Arrival · <span class="legend-dot both"></span>Same location${estNote}</div>`
          :`<div class="sub">${dayTrips.length?'<span class="legend-dot start"></span>Start · <span class="legend-dot end"></span>Arrival · <span class="legend-dot both"></span>Same location'+estNote:this.loadState('trips')==='ready'?'No trips recorded for this date':''}</div>`
        )
      :`<b>${v.parking_latitude!=null?`${n(v.parking_latitude,5)}, ${n(v.parking_longitude,5)}`:'Waiting for location'}</b><div class="sub">Last parking location or trip destination</div>`;

    return `<div class="o-trips-grid"><section class="o-mapcard"><div class="o-map-head"><h2>${panelTitle}</h2><span>${panelTime}</span></div><div class="map"></div><div class="o-map-cap">${routeCaption}</div>${tiles?`<section class="o-strip o-mini">${tiles}</section>`:''}</section>${this.tripHistory(isTrip)}</div>${isTrip?assistPanelHtml(this,'en'):''}`;
  }
  // Parking recording tab: the NVR module renders into this host (see mountParkingNvr).
  vehicleStatusView(){
    return `<div class="parking-nvr-host" data-nvr-host="1"></div>`;
  }
  batteryWindow(){
    const all=this.v?.battery_history||[];
    const maxPage=Math.max(0,Math.ceil(all.length/7)-1);
    this.batteryPage=Math.min(Math.max(this.batteryPage||0,0),maxPage);
    const end=all.length-this.batteryPage*7;
    return {all,start:Math.max(0,end-7),end,maxPage,days:all.slice(Math.max(0,end-7),end)};
  }
  moveBatteryPage(delta){
    const {maxPage}=this.batteryWindow();
    this.batteryPage=Math.min(maxPage,Math.max(0,this.batteryPage+delta));
    const {days,end}=this.batteryWindow();
    this.batteryDay=end-1;
    this.chargeDay=days.at(-1)?.date||null;
    this.render();
  }
  batteryChargeDays(){
    const {days}=this.batteryWindow();
    const zone=this._hass?.config?.time_zone;
    if(!days.length)return tripDays(this.charges,zone);
    const today=tripDateKey(new Date(),zone);
    return days.map(d=>({key:d.date,date:new Date(d.date+'T12:00:00Z'),today:d.date===today,
      indices:this.charges.flatMap((e,i)=>tripDateKey(e?.data?.started_at||e?.started_at||e?.observed_at,zone)===d.date?[i]:[])}));
  }
  chargeHistory(){
    const days=this.batteryChargeDays();
    if(!this.chargeDay||!days.some(d=>d.key===this.chargeDay)){
      const today=days.find(d=>d.today)||days[days.length-1];
      this.chargeDay=today?today.key:null;
    }
    const selected=days.find(d=>d.key===this.chargeDay);
    const labels=d=>d.date.toLocaleDateString('en-US',{day:'numeric',weekday:'short',timeZone:'UTC'});
    const wd = d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.date.getUTCDay()];
    const daysHtml = days.map(d => `<button type="button" class="o-day charge-day" data-charge-day="${d.key}" aria-pressed="${d.key===this.chargeDay}" aria-label="${d.key}, ${d.indices.length} charges"><small>${d.today?'Today':wd(d)}</small><b>${d.date.getUTCDate()}</b><span>${this.loadState('charges')==='ready'?d.indices.length:'—'}</span>${d.today?'<em>Today</em>':''}</button>`).join('');
    // Newest charge first: the most recent session sits at the top of the day.
    const chargeStart=i=>{const e=this.charges[i],ed=e?.data||e||{};const t=new Date(ed.started_at||ed.ended_at||e?.observed_at||0).getTime();return Number.isFinite(t)?t:0;};
    const rows = selected ? (selected.indices.length ? [...selected.indices].sort((a,b)=>chargeStart(b)-chargeStart(a)||b-a).map(i => { const e=this.charges[i],ed=e?.data||e||{};
      const fast=(ed.can_mode!=null?ed.can_mode===6:Boolean(ed.energy_kwh&&ed.duration_s&&(ed.energy_kwh/(ed.duration_s/3600)>11)));const boltSvg=fast?`<svg viewBox="0 0 24 24" class="charge-bolt" fill="currentColor" aria-hidden="true"><path d="M3.2,4V12.8H5.6V20L11.2,10.4H8L11.2,4Z"/><path d="M12.8,4V12.8H15.2V20L20.8,10.4H17.6L20.8,4Z"/></svg>`:`<svg viewBox="0 0 24 24" class="charge-bolt" fill="currentColor" aria-hidden="true"><path d="M7,2V13H10V22L17,10H13L17,2H7Z"/></svg>`;const startSoc=ed.start_soc_percent!=null?socDisplay(ed.start_soc_percent):null;const endSoc=ed.end_soc_percent!=null?socDisplay(ed.end_soc_percent):null;const chargedSoc=(startSoc!=null&&endSoc!=null)?Math.max(0,endSoc-startSoc):(ed.soc_charged_percent!=null?socDisplay(ed.soc_charged_percent):null);const isRetro=Boolean(ed.soc_retroactive_estimated);const batterySocIcon = soc => `<ha-icon class="charge-soc-icon" icon="mdi:${batteryIconName(soc)}" aria-hidden="true"></ha-icon>`;const batterySvg=`<svg class="charge-soc-icon" viewBox="0 0 24 24"><path d="M16 4h-2V2h-4v2H8C6.9 4 6 4.9 6 6v14c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H8V6h8v14z"/></svg>`;const socBadgeHtml=startSoc!=null&&endSoc!=null?`<span class="charge-soc">${batterySocIcon(startSoc)} ${startSoc}% → ${batterySocIcon(endSoc)} ${endSoc}% (+${chargedSoc!=null?chargedSoc:endSoc-startSoc}%)</span>`:(chargedSoc!=null?`<span class="charge-soc ${isRetro?'retro-mode':''}">${batterySvg} +${chargedSoc}%${isRetro?' <small class="retro-tag">(retro estimate)</small>':''}</span>`:'');const chargeEnd=ed.ended_at||(ed.started_at&&ed.duration_s?new Date(new Date(ed.started_at).getTime()+(ed.duration_s*1000)).toISOString():null);const timeRangeStr=chargeEnd?`<span>${timeOnly(ed.started_at,this._hass?.config?.time_zone)}</span> ~ <span>${timeOnly(chargeEnd,this._hass?.config?.time_zone)}</span>`:timeOnly(ed.started_at,this._hass?.config?.time_zone);const displayKwh=ed.billed_charge_kwh??ed.energy_kwh;const unitPrice=ed.configured_unit_price!=null?Math.round(ed.configured_unit_price):ed.actual_cost_krw!=null?(displayKwh>0?Math.round(ed.actual_cost_krw/displayKwh):null):ed.unit_price_krw!=null?Math.round(ed.unit_price_krw):(ed.cost_krw!=null&&displayKwh>0?Math.round(ed.cost_krw/displayKwh):(fast?320:280));const cost=ed.effective_cost_krw??(ed.cost_krw!=null?Math.round(ed.cost_krw):Math.round((ed.energy_kwh||0)*unitPrice));
      const durText = ed.unknown_duration_s>0?`Confirmed ${formatDuration(ed.confirmed_duration_s??ed.duration_s).replace(/ elapsed$/,'')} · signal gap ${formatDuration(ed.unknown_duration_s).replace(/ elapsed$/,'')}`:formatDuration(ed.duration_s);
      const socText = startSoc!=null&&endSoc!=null?`${startSoc}% → ${endSoc}% (+${chargedSoc!=null?chargedSoc:endSoc-startSoc}%)`:(chargedSoc!=null?`+${chargedSoc}%${isRetro?' (retro estimate)':''}`:'');
      const socStat = startSoc!=null&&endSoc!=null?`<span class="o-rc-stat" title="${startSoc}% → ${endSoc}% (+${chargedSoc!=null?chargedSoc:endSoc-startSoc}%)">${tripBatteryIcon(endSoc)}<b>${startSoc} → ${endSoc}%</b></span>`:(chargedSoc!=null?`<span class="o-rc-stat" title="retro estimate">${tripBatteryIcon(null)}<b>+${chargedSoc}%</b></span>`:'');
      return `<div class="o-charge-row row charge-row o-crow${ed.actual_cost_krw==null?' is-auto':''}" data-charge-record="${i}" tabindex="0" title="${esc(timeRangeStr.replace(/<[^>]+>/g,''))}"><button class="charge-delete-action" data-charge-delete="${i}" hidden>Delete</button><span class="o-cicon ${fast?'fast':''}">${boltSvgFor(fast)}</span><div class="o-cmain">${ed.location?.name?`<b class="charge-loc-title">${esc(ed.location.name)}</b>`:`<b class="charge-date">${timeRangeStr}</b>`}<div class="o-crow-meta"><span class="o-speed ${fast?'fast':''}">${fast?'Fast':'Slow'}</span><span class="o-rc-stat">${TRIP_IC_CLOCK}<b>${esc(durText.replace(/ elapsed$/,''))}</b></span>${socStat}<span class="o-crow-auto">Auto</span>${ed.gap_corrected?`<span class="o-badge">Gap corrected ${n(ed.corrected_energy_kwh,2)} kWh</span>`:''}${ed.merged?`<span class="o-badge">${ed.merge_count} merged</span>`:''}</div></div><div class="o-crow-val"><b class="o-crow-cost${ed.actual_cost_krw==null?' est':''}">₩${n(cost,0)}</b><b class="o-crow-kwh" title="${ed.merged?(ed.merge_parts||[]).map(p=>`${n(p.energy_kwh,1)} kWh`).join(' + '):''}">${n(displayKwh,2)}<small>kWh</small></b><span>₩${n(unitPrice,0)}/kWh</span></div><details class="charge-menu"><summary aria-label="Charge record menu"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></summary><div class="o-cmenu">${ed.payment_id?`<button data-charge-payment="${i}" type="button">${ed.actual_cost_krw!=null?'Edit':'Enter amount'}</button>`:''}<button data-charge-menu-delete="${i}" type="button">Delete</button></div></details></div>`;
    }).join('') : `<div class="empty">${this.orLoading('charges','No charges recorded.')}</div>`) : '';
    return `<section class="o-panel o-charges charge-history"><div class="o-panel-head"><h2>Charging records</h2>${selected&&this.loadState('charges')==='ready'?`<span>${dayTitle(selected.key)} · ${selected.indices.length} charges</span>`:''}</div><div class="o-days">${daysHtml}</div>${selected?`<div class="o-list scroll">${rows}</div>`:'<div class="empty">Select a date to see its charging records.</div>'}</section>`;
  }
  // Desktop: the trip list ends where the map card ends; the rest fades out behind an expand button.
  // Narrow (one column): the first four trips show. Expanded: everything shows and the map grows with it.
  fitTripList(){
    const sr=this.shadowRoot,list=sr.querySelector('.o-trips .o-list'),more=sr.querySelector('[data-trips-more]');
    if(!list||!more)return;
    if(!this._tripListRO&&window.ResizeObserver){this._tripListRO=new ResizeObserver(()=>{if(!this._tripListRaf)this._tripListRaf=requestAnimationFrame(()=>{this._tripListRaf=null;if(this.tab==='trips')this.fitTripList();});});this._tripListRO.observe(this);}
    list.style.maxHeight='';list.classList.remove('is-clamped');
    if(this._tripsOpen){more.hidden=false;return;}
    more.hidden=false;
    const rows=[...list.children].filter(r=>r.classList.contains('o-row'));
    const card=sr.querySelector('.o-trips-grid>.o-mapcard'),panel=sr.querySelector('.o-trips');
    const sideBySide=card&&panel&&Math.abs(card.getBoundingClientRect().top-panel.getBoundingClientRect().top)<4;
    let limit;
    if(sideBySide){limit=list.getBoundingClientRect().height-(panel.getBoundingClientRect().bottom-card.getBoundingClientRect().bottom);limit=Math.max(limit,rows[1]?rows[1].offsetTop+rows[1].offsetHeight:0);}
    else limit=rows.length>4?rows[4].offsetTop:Infinity;
    const selected=list.querySelector('.o-row.selected');
    const needed=list.scrollHeight;
    if(needed<=limit+2||(selected&&selected.offsetTop+selected.offsetHeight>limit)){more.hidden=!(needed>limit+2);if(!more.hidden){this._tripsOpen=true;list.classList.add('is-open');more.setAttribute('aria-expanded','true');more.innerHTML=`<span>Collapse</span>${chevron('up')}`;setTimeout(()=>this._mapFit?.(),80);}return;}
    list.style.maxHeight=Math.round(limit)+'px';list.classList.add('is-clamped');
  }
  tripHistory(isTrip){
    const v = this.v || {};
    const currentTz = this._hass?.config?.time_zone;
    const hour = t => new Date(t).toLocaleTimeString('en-GB', {timeZone: currentTz, hour: '2-digit', minute: '2-digit'});
    const days = this.tripWeekDays(), mmdd = d => d.key.slice(5).replace('-', '/');
    const older = this.tripWeek > 0 && !this._older, waiting = older || this.loadState('trips') !== 'ready';
    if (this.tripDay && !days.some(d => d.key === this.tripDay)) {
      this.tripDay = null;
    }
    if (!this.tripDay) {
      const todayObj = days.find(d => d.today) || days[days.length - 1];
      this.tripDay = todayObj ? todayObj.key : null;
    }
    const selected = days.find(d => d.key === this.tripDay);
    const dayIndices = selected ? selected.indices : [];
    const labels = d => d.date.toLocaleDateString('en-US', {day:'numeric', weekday:'short', timeZone:'UTC'});
    const capacity = v.soc_capacity_kwh || DEFAULT_SOC_CAPACITY_KWH;

    const wd = d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.date.getUTCDay()];
    const daysHtml = days.map(d => `<button type="button" class="o-day trip-day ${d.key === this.tripDay ? 'active' : ''}" data-trip-day="${d.key}" aria-pressed="${d.key === this.tripDay}" aria-label="${d.key}${waiting ? '' : `, ${d.indices.length} trips`}"><small>${d.today ? 'Today' : wd(d)}</small><b>${d.date.getUTCDate()}</b><span>${waiting ? '—' : d.indices.length}</span>${d.today ? '<em>Today</em>' : ''}</button>`).join('');
    const timelineSegmentsHtml = dayIndices.map(i => {
      const e = this.trips[i];
      const ed = e?.data || {};
      const {leftPct, widthPct} = tripTimeline(e, currentTz);
      const isSel = isTrip && i === this.selected;
      const startSoc = ed.start_soc_percent != null ? socDisplay(ed.start_soc_percent) : (ed.start_battery_wh != null ? socDisplay(ed.start_battery_wh / (capacity * 1000) * 100) : null);
      const endSoc = ed.end_soc_percent != null ? socDisplay(ed.end_soc_percent) : (ed.end_battery_wh != null ? socDisplay(ed.end_battery_wh / (capacity * 1000) * 100) : null);
      const drain = (startSoc != null && endSoc != null) ? (startSoc - endSoc) : null;
      const usedStr = drain > 0 ? `${drain}% used` : (drain < 0 ? `+${Math.abs(drain)}% regen` : '0% used');
      const segTitle = `${timeOnly(ed.started_at || e.observed_at, currentTz)} ~ ${timeOnly(ed.ended_at || e.observed_at, currentTz)} · ${n((ed.distance_m || 0) / 1000, 2)}km · battery ${startSoc ?? '—'}%→${endSoc ?? '—'}% (${usedStr}) · ${n(ed.efficiency_km_kwh, 1)} km/kWh${ed.merged ? ` (${ed.merge_count} merged)` : ''}`;
      return `<div class="timeline-trip-segment ${isSel ? 'selected' : ''}" style="left:${leftPct.toFixed(2)}%; width:${widthPct.toFixed(2)}%;" data-trip="${i}" title="${esc(segTitle)}"></div>`;
    }).join('');
    // 2x4 Grid & Pagination (2 columns x max 4 rows = max 8 per page)
    const ITEMS_PER_PAGE = 8;
    const totalItems = dayIndices.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

    if (this.selected !== null && this.selected !== this._pageSelection) {
      const selPos = dayIndices.indexOf(this.selected);
      if (selPos !== -1) {
        this._tripPage = Math.floor(selPos / ITEMS_PER_PAGE) + 1;
      }
    }

    this._pageSelection = this.selected;
    if (!this._tripPage || this._tripPage < 1) this._tripPage = 1;
    if (this._tripPage > totalPages) this._tripPage = totalPages;
    this._maxTripPages = totalPages;

    const startIdx = (this._tripPage - 1) * ITEMS_PER_PAGE;
    // The whole day is listed; on desktop the list is cut at the map's bottom edge and expands on request.
    const visibleIndices = dayIndices;

    let cardsHtml = '';
    if (visibleIndices.length === 0) {
      cardsHtml = `<div class="empty">${older ? (this._olderError ? 'The earlier 7 days could not be loaded. Trying again within a minute.' : 'Loading the earlier 7 days.') : this.orLoading('trips','No trips recorded.')}</div>`;
    } else {
      cardsHtml = visibleIndices.map(i => {
        const e = this.trips[i];
        const ed = e?.data || {};
        const durText = tripDurationEn(ed.duration_s);
        const startValue = tripSoc(ed, 'start', capacity), endValue = tripSoc(ed, 'end', capacity);
        const startSoc = startValue == null ? null : socDisplay(startValue);
        const endSoc = endValue == null ? null : socDisplay(endValue);
        const drain = startSoc == null || endSoc == null ? null : startSoc - endSoc;
        const usedStr = drain > 0 ? `${drain}% used` : (drain < 0 ? `+${Math.abs(drain)}% regen` : '0% used');
        const isSel = isTrip && i === this.selected;
        const eff = tripDisplayEfficiency(ed, capacity);
        const merged = (ed.merged && ed.merge_count > 1) ? `<span class="o-merge">${ed.merge_count} merged</span>` : '';
        const clock = timeOnly(ed.started_at || e.observed_at, currentTz);
        const battTitle = drain == null ? 'No battery record' : `Battery ${startSoc}% → ${endSoc}% (${usedStr})`;
        return `<div class="o-row sleek-trip-card o-trip ${isSel ? 'selected' : ''}" data-trip="${i}" role="button" tabindex="0" aria-pressed="${isSel}" title="Start ${esc(clock)}"><span class="o-rail" aria-hidden="true"><i></i></span>`
          + `<div class="o-rc-left"><b class="o-rv-dist">${n((ed.distance_m || 0) / 1000, 2)}<small>km</small>${merged}</b><span class="o-rc-dur">${esc(hour(ed.started_at || e.observed_at))} – ${esc(hour(ed.ended_at || e.observed_at))} · ${esc(durText || '—')}</span></div>`
          + `<div class="o-rc-right"><span class="o-rc-stat${drain == null ? ' trip-soc trip-missing' : drain < 0 ? ' gain' : ''}" title="${esc(battTitle)}">${tripBatteryIcon(endSoc)}<b>${drain == null ? 'No record' : `${startSoc} → ${endSoc}%`}</b></span>`
          + `<span class="o-rc-stat" title="Trip efficiency">${TRIP_IC_EFF}<b>${eff == null ? '—' : n(eff, 1)}</b><small>km/kWh</small></span></div>${this._replayModule?.hasReplay(this,ed)?`<button type="button" class="o-play" data-replay-trip="${i}" aria-label="Play the replay of the ${esc(clock)} drive" title="Replay"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M8.6 5.6v12.8L18.8 12z"/></svg></button>`:''}</div>`;
      }).join('');
    }
    const paginationHtml = totalItems ? `<button type="button" class="o-more" data-trips-more aria-expanded="${this._tripsOpen ? 'true' : 'false'}" ${this._tripsOpen ? '' : 'hidden'}><span>${this._tripsOpen ? 'Collapse' : `Show all · ${totalItems} trips`}</span>${chevron(this._tripsOpen ? 'up' : 'down')}</button>` : '';
    const legacyPagerHtml = `<div class="o-pager"><button data-nav-page="prev" ${this._tripPage <= 1 ? 'disabled' : ''} aria-label="Previous page">${chevron('left')}Previous</button><span>${this._tripPage} / ${totalPages} · ${totalItems} total</span><button data-nav-page="next" ${this._tripPage >= totalPages ? 'disabled' : ''} aria-label="Next page">Next${chevron('right')}</button></div>`;
    const isMergeActive = this._mergeTripsEnabled !== false;
    const hasMergedTrips = dayIndices.some(i => this.trips[i]?.data?.merged);
    const mergeSubText = isMergeActive ? (hasMergedTrips ? 'Trips within 30 min merged' : '') : 'Showing each trip';
    return `<section class="o-panel o-trips"><div class="o-panel-head"><h2>Recent trips</h2><div class="o-week-nav"><span>${mmdd(days[0])} ~ ${mmdd(days[6])}</span><div class="battery-page-controls"><button type="button" data-trip-week="1" aria-label="Previous 7 days" title="Previous 7 days" ${this.tripWeek>=1?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><button type="button" data-trip-week="-1" aria-label="Next 7 days" title="Next 7 days" ${this.tripWeek===0?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></div></div></div><div class="o-days">${daysHtml}</div>${selected ? `<div class="o-tl"><div class="o-tl-head"><div>${mergeSubText ? `<small>${mergeSubText}</small>` : ''}</div><button class="o-toggle ${isMergeActive ? '' : 'off'}" id="btnToggleTripMerge" title="Merge trips within 30 minutes on/off">${isMergeActive ? 'Merge ≤30 min' : 'Split'}</button></div><div class="o-tl-rail">${timelineSegmentsHtml}</div><div class="o-tl-scale"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div><div class="o-list ${this._tripsOpen ? 'is-open' : ''}">${cardsHtml}</div>${paginationHtml}` : `<div class="empty">Select a date to see its trips.</div>`}</section>`;
  }
  overview(v){
    const tz = this._hass?.config?.time_zone;
    const displayState=this.vehicleStatus(v);
    const charging=displayState.key==='charging';
    const isDriving=displayState.key==='driving';
    const latest=this.trips[0]?.data;
    const soc=Number.isFinite(v.soc_percent)?Math.max(0,Math.min(100,v.soc_percent)):null;
    const status=displayState.label;
    const powerKw=v.charge_power_kw??(v.charge_power_w==null?null:v.charge_power_w/1000);
    const isEmergency=Boolean(v.emergency_charging);
    const isFast=v.charge_mode==='dc_charging';
    const chargeLabel=isEmergency?(powerKw?`Emergency Charging (${n(powerKw,isFast?0:1)}kW)...`:'Emergency Charging...'):(isFast?'Fast Charging...':'Slow Charging...');
    const sweepSpeedClass=isFast?'fast':'slow';

    const openDoors=[];
    if(v.door_driver_open)openDoors.push('Driver door');
    if(v.door_rear_driver_open)openDoors.push('Rear driver door');
    if(v.door_passenger_open)openDoors.push('Passenger door');
    if(v.door_rear_passenger_open)openDoors.push('Rear passenger door');
    if(v.trunk_open)openDoors.push('Trunk');
    const isLocked=v.doors_locked!==false&&openDoors.length===0;

    // Card 2: ETA to 80% / 100%
    const isUnder80 = soc == null || socDisplay(soc) < 80;
    const targetPercent = isUnder80 ? 80 : 100;
    const etaCardTitle = `Time to ${targetPercent}%`;
    const targetSec = isUnder80 ? v.time_to_80_s : v.time_to_100_s;
    const targetEta = isUnder80 ? v.eta_80 : v.eta_100;

    let etaCardMainVal = 'Calculating';
    let etaCardSubText = `${targetPercent}% target`;
    if (typeof targetSec === 'number' && Number.isFinite(targetSec)) {
      if (targetSec <= 0) {
        etaCardMainVal = 'Done';
        etaCardSubText = 'Charging complete';
      } else {
        etaCardMainVal = chargeDuration(targetSec);
        etaCardSubText = formatEtaCompletionEn(targetEta, tz);
      }
    }

    // Card 3: Real-time Charging Session Cost (no phantom 18.2kWh fallback)
    const sessionKwh = typeof v.session_charge_kwh === 'number'
      ? v.session_charge_kwh
      : (typeof v.charge_energy_kwh === 'number' ? v.charge_energy_kwh : 0.0);
    const sessionUnitPrice = v.session_charge_price ?? (isFast ? 320 : 280);
    const sessionCost = typeof v.session_charge_cost === 'number'
      ? v.session_charge_cost
      : Math.round(sessionKwh * sessionUnitPrice);
    const sessionCostSub = `+${n(sessionKwh, 1)} kWh (est.)`;

    const lockCell=this.loadState('vehicle')!=='ready'?this.cellOf('vehicle','Vehicle lock'):(()=>{const hint=isLocked?'All doors closed and locked':(!openDoors.length?'Door open':openDoors.length===1?`${openDoors[0]} open`:`${openDoors[0]} and ${openDoors.length-1} more open`);
      return `<div class="o-cell o-lock ${isLocked?'is-locked':'is-open'}"><span class="o-label">Vehicle lock</span><strong><ha-icon icon="${isLocked?'mdi:lock':'mdi:lock-open-variant'}"></ha-icon>${isLocked?'Locked':'Unlocked'}</strong><span class="o-hint">${hint}</span></div>`;})();
    const tMin=-5,tMax=50,bt=Number.isFinite(v.battery_temperature_c)?v.battery_temperature_c:null;
    const tPos=t=>Math.max(0,Math.min(100,(t-tMin)/(tMax-tMin)*100));
    const ctStatus=v.battery_charge_temperature_status,ctText={below_optimal:'Below optimal',optimal:'Optimal',above_optimal:'Above optimal'}[ctStatus]||'';
    const tempCell=`<div class="o-cell o-temp-cell"><span class="o-label">Battery temperature</span><strong>${bt==null?'—':esc(n(bt,1))}<small>°C</small></strong><div class="o-temp-gauge" role="img" aria-label="Battery temperature ${bt==null?'no data':n(bt,1)+'°C'} (−5 ~ 50°C)"><div class="o-temp-track">${bt==null?'':`<b class="o-temp-dot" style="left:${tPos(bt)}%"></b>`}</div><div class="o-temp-scale"><span>−5</span><span>50°C</span></div></div><span class="o-hint">Temperature ${ctText?`<em class="o-ct ${esc(ctStatus)}">${ctText}</em>`:'—'}</span></div>`;
    const cells = charging
      ? lockCell + tempCell + cell('Real-time Charge Cost', n(sessionCost, 0), 'KRW', sessionCostSub) + cell('Charged this month', n(v.month_charge_kwh), 'kWh')
      : lockCell + this.cellOf('vehicle','Odometer', n(v.odometer_km, 0), 'km') + this.cellOf('vehicle','Charged this month', n(v.month_charge_kwh), 'kWh') + this.cellOf('vehicle','Charging cost this month', n(v.charge_cost_totals?.effective_cost_krw ?? v.month_charge_cost, 0), 'KRW', chargeCostLabel(v.charge_cost_totals,true));
    const rangeSource = [v.range_km, v.estimated_range_km].find(x => typeof x === 'number' && Number.isFinite(x));
    const rangeKm = rangeSource ?? null;
    const rangeText = rangeKm != null ? `${rangeKm} km` : '—';

    const socState=!charging&&soc!==null?(soc<15?'soc-critical':soc<30?'soc-low':''):'';
    // Each tick carries its percent, time to reach it and finish clock, right-aligned to the tick; fitMarkLabels()
    // keeps the two blocks apart on narrow bars without shifting them (see there).
    const show80=charging&&(soc==null||socDisplay(soc)<80);
    const markLabel=(pct,sec,eta)=>{const c=(typeof sec==='number'&&sec>0&&eta)?etaClock(eta,tz):'';return `<em>${pct}%</em><span class="o-mk"><b>${sec==null?'Calculating':esc(chargeDuration(sec))}</b>${c?`<small>${esc(c)}</small>`:''}</span>`;};
    const marks=charging?`${show80?`<span class="o-mark" style="left:80%">${markLabel(80,v.time_to_80_s,v.eta_80)}</span>`:''}<span class="o-mark end" style="left:100%">${markLabel(100,v.time_to_100_s,v.eta_100)}</span>`:'';
    let cameraConditionSlotHtml='';
    if(isDriving||v.onroad===true||displayState.key==='driving'){
      cameraConditionSlotHtml=`<span>Climate <b>${v.ac_on==null?'—':v.ac_on?'ON':'OFF'}</b></span>`;
    }else if(displayState.key==='parked'||displayState.key==='charging'){
      cameraConditionSlotHtml=`
        <button type="button" class="mini-condition-camera-btn" id="camera360Trigger" aria-label="View 360° Camera">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
            <circle cx="12" cy="13" r="4"></circle>
          </svg>
          <span>View Camera</span>
        </button>${this.memoPillHtml(v)}`;
    }else if(displayState.key==='stale'){
      cameraConditionSlotHtml=`
        <span class="mini-condition-camera-disabled" title="Data delayed. Camera disabled.">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          <span>Data Delayed</span>
        </span>`;
    }else if(displayState.key==='offline'){
      cameraConditionSlotHtml=`
        <span class="mini-condition-camera-disabled" title="Device offline. Camera unavailable.">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"></path><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>
          <span>Camera Offline</span>
        </span>`;
    }else{
      cameraConditionSlotHtml=`
        <span class="mini-condition-camera-disabled" title="Checking vehicle status...">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" opacity="0.6"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
          <span>Checking Status</span>
        </span>`;
    }

    const key=displayState.key;
    const condBottom=true;
    const sub=key==='driving'?(Number.isFinite(v.speed_kph)?`Now ${n(v.speed_kph,0)} km/h`:'Receiving live driving data'):key==='parked'?(v.parking_at?`Parked ${parkingDuration(v.parking_at)} ago`:'Waiting for parking location'):key==='offline'?`Last received ${time(v.measured_at,tz)}`:'Checking vehicle status';
    const rangeLine=charging
      ?`<div class="o-range">${esc(chargeLabel.replace(/\.\.\.$/,''))}${powerKw!=null?`<span class="o-power charge-power-tag ${isFast?'fast':'slow'}">${n(powerKw,isFast?0:1)} kW</span>`:''}</div><div class="o-range">Estimated range<b>${rangeText}</b></div>`
      :`<div class="o-range">Range<b>${rangeText}</b></div>`;
    const below=charging?'':`<div class="o-sub">${esc(sub)}</div>`;
    return `<div class="o-overview o-st-${key}">`
      +`<section class="o-hero"><div class="o-hero-info"><span class="o-kicker">${esc(status).replace('\n',' ')}</span><div class="o-soc"><b>${soc==null?'—':socDisplay(soc)}</b><span>%</span></div>${rangeLine}<div class="o-track ${charging?'is-charging':''} ${charging&&(()=>{const kw=v.actual_charge_power_w!=null&&Number.isFinite(+v.actual_charge_power_w)?v.actual_charge_power_w/1000:(v.charge_power_kw??null);return kw!=null&&Number.isFinite(+kw)?+kw>11:isFast;})()?'fast':''} ${socState}" style="--soc:${soc??0}%"><i></i>${marks}</div>${below}</div>`
      +`<div class="o-hero-car">${this.vehicleImage()}</div>`
      +(condBottom?'':`<div class="o-cond mini-condition">${this.auxBatterySpan(v)}${cameraConditionSlotHtml}</div>`)+`</section>`
      +`<section class="o-strip">${cells}</section>`
      +`<div class="o-media"><button class="o-tile shortcut" data-tab="parking"><div class="mini-map parking-mini"></div><div class="o-tile-cap"><span class="o-kicker"><ha-icon icon="mdi:map-marker-radius-outline"></ha-icon>Parking location</span>${v.parking_latitude==null?'<b>'+this.orLoading('vehicle','Waiting for location')+'</b>':this.parkingAddressHtml(v)}<small>${v.parking_latitude==null?'':esc(time(v.parking_at, tz))+' parked'}${v.parking_latitude!=null&&this._parkAddr?.reason==='not_configured'?' · add a Kakao API key in settings to show the address':''}</small></div>${this.memoTileHtml(v)}<span class="o-go">${arrowSvg}</span></button>`
      +`<button class="o-tile shortcut" data-tab="trips"><div class="mini-map trip-mini"></div><div class="o-tile-cap"><span class="o-kicker"><ha-icon icon="mdi:map-marker-path"></ha-icon>Recent trip</span><b>${latest?n(latest.distance_m==null?null:latest.distance_m/1000,2)+' km':this.orLoading('trips','No records')}</b><small>${this.loadState('trips')!=='ready'?'':latest?shortDuration(latest.duration_s):'Waiting for a new trip'}</small></div><span class="o-go">${arrowSvg}</span></button></div>`
      +(condBottom?`<section class="o-cond o-cond-bottom mini-condition">${this.auxBatterySpan(v).replace('>Battery <b','>12V battery <b')}${cameraConditionSlotHtml}</section>`:'')+`</div>`;
  }
  // Vehicle colour picker: the same node is re-attached on every render so a refresh does not close it.
  vehicleColorControl(){
    if(this._colorControl)return this._colorControl;
    const wrap=document.createElement('div');wrap.className='vehicle-color-control';
    wrap.innerHTML=`<span>Vehicle colour</span><button type="button" class="vc-trigger" aria-haspopup="dialog" aria-expanded="false"><i class="vc-dot"></i><span class="vc-name"></span></button><div class="vc-pop" role="dialog" aria-label="Vehicle colour" hidden><div class="vc-swatches">${VEHICLE_COLORS.map(([hex,name])=>`<button type="button" class="vc-swatch" data-color="${hex}" title="${name}" aria-label="${name}" aria-pressed="false" style="--c:${hex}"></button>`).join('')}<label class="vc-swatch vc-custom" title="Custom"><input type="color" aria-label="Custom"></label></div><div class="vc-foot"><small>Saved on this device only</small><button type="button" class="vc-reset">Default</button></div></div>`;
    const trigger=wrap.querySelector('.vc-trigger'),pop=wrap.querySelector('.vc-pop'),picker=wrap.querySelector('input[type=color]');
    const outside=e=>{if(!e.composedPath().includes(wrap))toggle(false);};
    const toggle=open=>{back.set(pop,open,()=>toggle(false));clearTimeout(pop._t);pop.classList.remove('is-closing');if(!open&&!pop.hidden&&this.dataset.ov==='flow'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){pop.classList.add('is-closing');pop._t=setTimeout(()=>{pop.hidden=true;pop.classList.remove('is-closing');},160);}else pop.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open)document.addEventListener('pointerdown',outside,true);else document.removeEventListener('pointerdown',outside,true);};
    trigger.onclick=()=>toggle(pop.hidden);
    wrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.stopPropagation();toggle(false);trigger.focus();}});
    wrap.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>this.setVehicleColor(b.dataset.color));
    picker.oninput=()=>this.setVehicleColor(picker.value);
    wrap.querySelector('.vc-reset').onclick=()=>this.setVehicleColor(null);
    this._colorControl=wrap;this._closeColorControl=()=>toggle(false);this.paintColorControl();
    return wrap;
  }
  vehicleColorValue(){return (this.vehicleColor||this.config?.vehicle_3d_color||'#333234').toLowerCase();}
  paintColorControl(){
    const wrap=this._colorControl;if(!wrap)return;
    const color=this.vehicleColorValue(),preset=VEHICLE_COLORS.find(([hex])=>hex===color);
    wrap.querySelector('.vc-trigger').style.setProperty('--c',color);
    wrap.querySelector('.vc-name').textContent=preset?preset[1]:color.toUpperCase();
    wrap.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===color)));
    const custom=wrap.querySelector('.vc-custom');custom.setAttribute('aria-pressed',String(!preset));if(preset)custom.style.removeProperty('--c');else custom.style.setProperty('--c',color);
    wrap.querySelector('input[type=color]').value=/^#[0-9a-f]{6}$/.test(color)?color:'#333234';
  }
  // null clears this device's pick and falls back to the card option (vehicle_3d_color) or the default.
  setVehicleColor(color){
    const key='carrot-vehicle-color-'+(this.config?.device_id||'default');
    this.vehicleColor=color?String(color).toLowerCase():null;
    try{if(this.vehicleColor)localStorage.setItem(key,this.vehicleColor);else localStorage.removeItem(key);}catch{}
    this.paintColorControl();
    const bodyColor=this.vehicleColorValue(),viewer=this._v3d?.viewer;
    if(this._v3d)this._v3d.pending={...this._v3d.pending,bodyColor};
    if(viewer){viewer.setState({bodyColor});viewer.refreshFrame?.();}
  }
  vehicleImage(){
    const src=this.config?.vehicle_image||assetBase+'carrot.png';
    const alt=esc(this.config?.vehicle_name||'Carrot HA');
    // Legacy artwork contains large transparent margins; crop only for an explicit preset.
    const legacy=this.config?.vehicle_image_layout==='legacy_id4';
    const legacySvg=cls=>`<svg class="${cls}" viewBox="1000 552 2120 1680" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(this.config?.vehicle_name||'Vehicle')}"><image href="${esc(src)}" width="4096" height="2729"/></svg>`;
    // 3D disabled: the original image markup, unchanged.
    if(this.config?.vehicle_3d===false)return legacy?legacySvg('car-image'):`<img class="car-image" src="${esc(src)}" alt="${alt}" style="object-fit:contain">`;
    // The configured image (legacy crop included) stays inside the 3D container as the fallback used
    // when there is no model file, no WebGL, or the model fails to load.
    const fallback=legacy?legacySvg('v3d-fallback'):`<img class="v3d-fallback" src="${esc(src)}" alt="${alt}">`;
    // Shown until the viewer is ready (.v3d-ready) or gives up (.v3d-failed); it fades in late so a quick load never flashes it.
    return `<div class="car-image vehicle3d">${fallback}<div class="v3d-loading" role="status"><i aria-hidden="true"></i><span>Loading 3D model</span></div></div>`;
  }
  // Interactive 3D vehicle: lazy-loaded, fed with the state this card already holds.
  syncVehicle3d(v,state){
    if(!this._vehicleDataReady&&!this._initialDataSettled)return;
    if(!this.shadowRoot.querySelector('.vehicle3d')&&!this._v3d)return;
    this._vehicle3dNext={v,status:state,dark:this.getAttribute('data-theme')==='dark'};
    const sync=()=>{if(this.isConnected)import(dependencyURL('./carrot-vehicle-3d.js')).then(m=>m.syncVehicle3d(this,this._vehicle3dNext)).catch(()=>{this.shadowRoot.querySelector('.vehicle3d')?.classList.add('v3d-failed');});};
    if(this._v3d){sync();return;}
    if(this._vehicle3dScheduled)return;
    this._vehicle3dScheduled=true;
    // Give the first state a paint before parsing the model or preparing WebGL.
    requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{this._vehicle3dScheduled=false;sync();},0)));
  }
  auxBatteryView(v){
    const volt=v?.aux_voltage,known=typeof volt==='number'&&Number.isFinite(volt),key=this.vehicleStatus(v).key,age=v?.aux_age_s;
    const view={text:known?volt.toFixed(1)+'V':'--',level:'unknown',reason:'state',age};
    if(key==='driving'||key==='charging'){view.level='none';view.reason='active';}
    else if(key!=='parked'){view.reason='state';}
    else if(!known){view.reason='no-data';}
    else if(!(typeof age==='number'&&age>=0&&age<=AUX_STALE_S)){view.reason='stale';}
    else if(['ok','caution','warn'].includes(v.aux_level)){view.level=v.aux_level;view.reason=v.aux_level_reason||v.aux_level;}
    else{view.reason=v.aux_level_reason==='dcdc'?'dcdc':'state';}
    return view;
  }
  auxBatterySpan(v){
    const a=this.auxBatteryView(v),titles={"ok": "Normal", "caution": "Caution · lower than usual", "low-pending": "Caution · checking a low reading (may be a brief dip)", "warn": "Warning · low voltage is continuing", "active": "Not judged while driving or charging", "stale": "Not judged: the measurement is old", "dcdc": "Not judged: the car is charging the 12V battery", "state": "Not judged: vehicle state unavailable", "no-data": "No voltage value"};
    const ago=a.reason==='stale'&&a.age>=60?`<small class="aux-age">${a.age>=3600?Math.floor(a.age/3600)+'h ago':Math.floor(a.age/60)+'m ago'}</small>`:'';
    return `<span class="aux-battery" title="${esc(titles[a.reason]||'')}">Battery <b data-aux="${a.level}">${a.text}</b>${ago}</span>`;
  }
  vehicleStatus(v){
    const online=this._hass?.states?.[this.config?.online_entity||this.v?.entity_ids?.comma_online]?.state;
    if(online==='off')return {key:'offline',label:'Offline'};
    const driving=Object.prototype.hasOwnProperty.call(v||{},'driving')?v?.driving:v?.onroad;
    const gpsAge=(Date.now()-Date.parse(v?.gps_measured_at||v?.gps?.measured_at))/1000;
    const isMoving=(gpsAge>=0&&gpsAge<=30&&v?.gps_fresh!==false&&v?.speed_kph>3);
    const isCharging=(Boolean(v?.charging)||this._hass?.states?.[this.config?.charging_entity||this.v?.entity_ids?.charging]?.state==='on')&&!isMoving&&!driving;
    if(isCharging)return {key:'charging',label:'Charging'};
    if(driving)return {key:'driving',label:'Driving'};
    if(driving===false)return {key:'parked',label:'Parked'};
    if(online!=='on'&&!this.isFromCache&&(!v||!Object.keys(v).length))return {key:'unknown',label:'Checking connection'};
    return {key:'unknown',label:online==='on'?'Checking status':'Checking connection'};
  }
  async openCamera360(triggerBtn){
    if(!this.cameraModal){
      let CarrotCamera360Modal;
      try{({CarrotCamera360Modal}=await import(dependencyURL('./carrot-camera-360.js')));}
      catch(error){this.error=error.message;this.render();return;}
      // The vehicle may start driving while the camera code is downloading.
      if(!this.isConnected||this.vehicleStatus(this.v).key==='driving')return;
      if(this.cameraModal)return this.openCamera360(triggerBtn);
      this.cameraModal=new CarrotCamera360Modal({
        container:this.shadowRoot,
        lang:'en',
        theme:this.getAttribute('data-theme')||'dark'
      });
    }else{
      this.cameraModal.setTheme(this.getAttribute('data-theme')||'dark');
      this.cameraModal.setLanguage('en');
    }
    const deviceId=this.device?.device_id||this.config?.device_id||'comma';
    this.cameraModal.open({
      mode:'real',
      hass:this._hass,
      deviceId,
      returnFocusElem:triggerBtn
    });
  }
  // Under each tick: time to reach it and finish clock, right-aligned to the tick. The ticks are a fifth of the
  // bar apart, so on narrow bars the clocks first switch to their 24-hour form (data-short); only if the blocks
  // still collide does each become one line, the 100% one under the 80% one. Nothing is ever shifted sideways.
  fitMarkLabels(){
    const run=()=>{
      const track=this.shadowRoot?.querySelector('.o-track');if(!track)return;
      const clocks=[...track.querySelectorAll('.o-mk small')];
      track.classList.remove('stack');clocks.forEach(c=>{if(c.dataset.full!=null)c.textContent=c.dataset.full;});
      const end=track.querySelector('.o-mark.end .o-mk'),mid=track.querySelector('.o-mark:not(.end) .o-mk');if(!end||!mid)return;
      const hit=()=>{const ra=mid.getBoundingClientRect(),rb=end.getBoundingClientRect();return ra.width&&rb.width&&ra.right+8>rb.left;};
      if(!hit())return;
      clocks.forEach(c=>{if(c.dataset.short)c.textContent=c.dataset.short;});
      if(hit())track.classList.add('stack');
    };
    run();requestAnimationFrame(run);
    if(!this._markRO&&window.ResizeObserver){this._markRO=new ResizeObserver(()=>run());this._markRO.observe(this);}
  }
  kakaoKeyControl(){
    const box=document.createElement('div');box.className='kakao-control';
    const admin=this._hass?.user?.is_admin!==false;
    box.innerHTML=`<div class="kc-head"><span>Kakao Map REST API</span><em class="kc-state">Checking</em></div><p class="kc-help">Shows the parking location as a street address.</p>${admin?`<div class="kc-row"><input type="password" autocomplete="off" spellcheck="false" placeholder="32-character REST API key" aria-label="Kakao REST API key"><button type="button" class="kc-save">Save</button></div><button type="button" class="kc-clear" hidden>Remove key</button>`:'<p class="kc-help">Only an administrator can change this.</p>'}<p class="kc-msg" role="status"></p>`;
    const state=box.querySelector('.kc-state'),msg=box.querySelector('.kc-msg'),input=box.querySelector('input'),save=box.querySelector('.kc-save'),clear=box.querySelector('.kc-clear');
    const show=r=>{const on=!!r?.kakao_rest_configured;state.textContent=on?'Configured':'Not set';state.dataset.on=on?'1':'0';if(clear)clear.hidden=!on;};
    const call=async body=>{try{if(!this._hass?.callWS)throw new Error('Waiting for the Home Assistant connection.');const r=await this._hass.callWS({type:'carrot_ha/journal/settings',...body});show(r);return r;}catch(e){msg.textContent=e?.message||'Could not save the setting.';throw e;}};
    if(this._kakaoState)show(this._kakaoState);
    // The control can be built before Home Assistant hands the card its hass object (setConfig renders first);
    // the status check then waits for hass instead of failing once and leaving that error on screen.
    const check=()=>{if(!this._hass?.callWS){this._kakaoPending=check;return;}msg.textContent='';call({}).then(r=>{this._kakaoState=r;}).catch(()=>{state.textContent='Unavailable';});};
    if(admin)check();else state.textContent='-';
    const apply=async key=>{if(key&&!/^[0-9a-fA-F]{32}$/.test(key)){msg.textContent='Check the key format (32 letters and digits).';return;}msg.textContent='Saving…';try{this._kakaoState=await call({kakao_rest_key:key});msg.textContent=key?'Saved.':'Removed.';if(input)input.value='';this.ensureParkingAddress(this.v,true);}catch(_){}};
    save&&(save.onclick=()=>apply(input.value.trim()));
    input&&(input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply(input.value.trim());}});
    clear&&(clear.onclick=()=>apply(''));
    return box;
  }
  // Long addresses: the province/metropolitan prefix is dropped on narrow cards, the rest wraps
  // between words (balanced, so a lone house number never sits on its own line) and is clamped to
  // two lines with an ellipsis. The full address stays in the title and accessible name.
  // ---- Motion: every move on the card animates. The host carries the cue (data-enter / data-fx) because view
  // patching rewrites the attributes of elements inside the card but never the host's own. ----
  animateAfterRender(){
    this.ensureMemoStyle();
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){this.moveTabInk();return;}
    const ready=!!(this.v&&(this.v.measured_at||this.v.soc_percent!=null));
    const order=OV_TABS.map(t=>t[0]);
    const day=this.tab==='trips'?this.tripDay:this.tab==='charge'?this.chargeDay:'';
    if(ready&&!this._animReady){this._animReady=true;this._animTab=this.tab;this._animDay=day;this.playMotion('data-enter','first',1600);this.countUp();}
    else if(this._animTab!==this.tab){const dir=order.indexOf(this.tab)>=order.indexOf(this._animTab)?'next':'prev';this._animTab=this.tab;this._animDay=day;this.playMotion('data-enter',dir,1300);this.countUp();}
    else{if(this._animDay!==day){this._animDay=day;this.playMotion('data-enter','day',1400);}this.tweenChangedNumbers();}
    if(this._fxNext){this.playMotion('data-fx',this._fxNext,900);this._fxNext=null;}
    this.moveTabInk();
  }
  playMotion(attr,value,ms){
    clearTimeout(this._motionTimers?.[attr]);this._motionTimers=this._motionTimers||{};
    this.removeAttribute(attr);void this.offsetWidth;this.setAttribute(attr,value);
    this._motionTimers[attr]=setTimeout(()=>this.removeAttribute(attr),ms);
  }
  // The pill behind the active tab slides to the newly chosen tab.
  moveTabInk(){
    const nav=this.shadowRoot?.querySelector('.o-tabs'),btn=nav?.querySelector('button.active');
    if(!btn)return;
    const set=(k,v)=>this.style.setProperty(k,v+'px');
    set('--ink-x',btn.offsetLeft);set('--ink-y',btn.offsetTop);set('--ink-w',btn.offsetWidth);set('--ink-h',btn.offsetHeight);
    if(!this.hasAttribute('data-ink'))requestAnimationFrame(()=>requestAnimationFrame(()=>this.setAttribute('data-ink','')));
    if(!this._inkResize&&window.ResizeObserver){this._inkResize=new ResizeObserver(()=>this.moveTabInk());this._inkResize.observe(nav);}
  }
  // Expanding or folding the trip list: the list and the map grow or shrink together, then the map refits the routes.
  resizeTripsAnimated(change){
    const sr=this.shadowRoot,q=()=>({list:sr.querySelector('.o-trips .o-list'),map:sr.querySelector('.o-trips-grid>.o-mapcard .map')});
    let {list,map}=q();const h0={list:list?.getBoundingClientRect().height,map:map?.getBoundingClientRect().height};
    change();({list,map}=q());
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!list||!map){setTimeout(()=>this._mapFit?.(),80);return;}
    const h1={list:list.getBoundingClientRect().height,map:map.getBoundingClientRect().height};
    const opt={duration:560,easing:'cubic-bezier(.3,1,.35,1)'};
    if(Math.abs(h1.list-h0.list)>1)list.animate([{maxHeight:h0.list+'px',overflow:'hidden'},{maxHeight:h1.list+'px',overflow:'hidden'}],opt);
    let an=null;if(Math.abs(h1.map-h0.map)>1)an=map.animate([{height:h0.map+'px',minHeight:0},{height:h1.map+'px',minHeight:0}],opt);
    const done=()=>this._mapFit?.(true);if(an)an.onfinish=done;else setTimeout(done,80);
  }
  // Numbers that changed since the last render roll from the old value to the new one (unchanged ones stay still).
  tweenChangedNumbers(){
    const snap=this._numSnap;if(!snap||snap.tab!==this.tab)return;
    [...this.shadowRoot.querySelectorAll('.o-soc>b, .o-strip .o-cell>strong')].forEach((node,i)=>{
      const text=node.firstChild,old=snap.vals[i];
      if(text&&text.nodeType!==3&&snap.words[i]!=null&&snap.words[i]!==node.textContent)node.animate([{transform:'translateY(10px)',opacity:.25},{transform:'none',opacity:1}],{duration:520,easing:'cubic-bezier(.2,1.2,.4,1)'});
      if(!text||text.nodeType!==3||old==null||old===text.nodeValue)return;
      const re=/^(\D*?)(-?[\d,]+(?:\.\d+)?)(.*)$/s,mo=old.match(re),mn=text.nodeValue.match(re);
      node.animate([{transform:'translateY(10px)',opacity:.25,filter:'blur(3px)'},{transform:'none',opacity:1,filter:'none'}],{duration:520,easing:'cubic-bezier(.2,1.2,.4,1)'});
      if(mo&&mn&&mo[1]===mn[1]&&!/^:/.test(mn[3])&&!/^:/.test(mo[3]))this.rollNumber(node,text,mn,Number(mo[2].replace(/,/g,'')),650);
    });
  }
  rollNumber(node,text,m,from,dur){
    const target=Number(m[2].replace(/,/g,''));if(!Number.isFinite(target)||!Number.isFinite(from)||from===target)return;
    const dec=(m[2].split('.')[1]||'').length,comma=m[2].includes(','),t0=performance.now(),final=text.nodeValue;
    const fmt=x=>comma?Number(x.toFixed(dec)).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec}):x.toFixed(dec);
    const step=now=>{if(text.parentNode!==node)return;const p=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-p,4);
      if(p<1){text.nodeValue=m[1]+fmt(from+(target-from)*e)+m[3];requestAnimationFrame(step);}else if(text.nodeValue.startsWith(m[1]))text.nodeValue=final;};
    requestAnimationFrame(step);
  }
  // Big figures count up from zero when a tab appears.
  countUp(){
    const nodes=[...this.shadowRoot.querySelectorAll('.o-soc>b, .o-cell>strong, .o-row-dist, .o-memo-text')].filter(n=>!n.closest('.o-memo'));
    for(const node of nodes){
      const text=node.firstChild;if(!text||text.nodeType!==3)continue;
      const m=text.nodeValue.match(/^(\D*?)(-?[\d,]+(?:\.\d+)?)(.*)$/s);if(!m||/^:/.test(m[3]))continue;
      const target=Number(m[2].replace(/,/g,''));if(!Number.isFinite(target)||target===0)continue;
      const dec=(m[2].split('.')[1]||'').length,comma=m[2].includes(','),t0=performance.now(),dur=900+Math.random()*300;
      const fmt=x=>{const v=x.toFixed(dec);return comma?Number(v).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec}):v;};
      const final=text.nodeValue;
      const step=now=>{if(text.parentNode!==node)return;const p=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-p,4);
        if(p<1){text.nodeValue=m[1]+fmt(target*e)+m[3];requestAnimationFrame(step);}else if(text.nodeValue!==final&&text.nodeValue.startsWith(m[1]))text.nodeValue=final;};
      requestAnimationFrame(step);
    }
  }
  // Closing a dialog plays its exit before it is removed.
  closeAnimated(dlg){if(!dlg?.open||dlg.classList.contains('closing'))return;if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){dlg.close();return;}dlg.classList.add('closing');setTimeout(()=>dlg.close(),220);}
  // Location tab: the map takes whatever height the screen has left, so the address box, the map and the
  // parking memo (or its button) all fit on the first screen, on a phone or a desktop. Recomputed on resize.
  fitLocationMap(){
    const sr=this.shadowRoot,map=sr.querySelector('.o-loc .map');
    if(!map){return;}
    if(!this._locResize){this._locResize=()=>{cancelAnimationFrame(this._locRaf);this._locRaf=requestAnimationFrame(()=>{if(this.tab==='parking')this.fitLocationMap();});};window.addEventListener('resize',this._locResize);window.visualViewport?.addEventListener('resize',this._locResize);}
    // Page position of the map's top: its on-screen top plus how far every scrolling ancestor has scrolled.
    let scrolled=window.scrollY||0;
    for(let n=this;n;n=n.assignedSlot||n.parentNode||n.host){if(n.nodeType===1&&n!==document.documentElement)scrolled+=n.scrollTop||0;}
    const top=map.getBoundingClientRect().top+scrolled;
    // Everything under the map inside the location section (address line, memo) stays visible below it.
    // (On wide cards the memo is a column beside the map and does not count.)
    const loc=sr.querySelector('.o-loc'),mapBottom=map.getBoundingClientRect().bottom;
    const under=[...loc.children].filter(el=>el!==map&&!el.classList.contains('o-loc-over')&&el.getBoundingClientRect().top>=mapBottom-1);
    const below=Math.max(0,...under.map(el=>el.getBoundingClientRect().bottom-mapBottom));
    // A bar pinned to the bottom (the phone tab bar) covers the end of the screen.
    let bar=0;const tabs=sr.querySelector('.o-tabs');
    if(tabs){const cs=getComputedStyle(tabs);if((cs.position==='sticky'||cs.position==='fixed')&&cs.bottom!=='auto')bar=tabs.getBoundingClientRect().height+(parseFloat(cs.bottom)||0)+8;}
    const screen=window.visualViewport?.height||window.innerHeight;
    const wide=this.getBoundingClientRect().width>640;
    const h=Math.round(Math.min(wide?760:560,Math.max(wide?360:240,screen-top-below-bar-(wide?28:12))));
    if(this._locMapH!==h){this._locMapH=h;this.style.setProperty('--o-loc-map-h',h+'px');}
  }
  // ---- Parking memo: a note and up to three photos, kept in HA and removed 300 m after leaving ----
  memoBlockHtml(v){
    const memo=v.parking_memo;
    // An existing memo may still be on its way; offering a new one could replace it.
    if(!memo&&this.loadState('vehicle')!=='ready')return '';
    if(!memo)return `<button type="button" class="o-memo o-memo-new" data-memo-open><span class="o-memo-ic">${MEMO_PLUS_ICON}</span><span class="o-memo-body"><b>Parking note</b><small>Pillar number or a photo</small></span></button>`;
    const id=memo.photos?.[0],url=id&&this._memoUrls?.[id];
    const photo=id?`<button type="button" class="o-memo-ph" data-memo-photo="${esc(id)}" ${url?'':'disabled data-wait'} aria-label="View note photo">${url?`<img src="${url}" alt="">`:''}</button>`:'';
    return `<div class="o-memo"><div class="o-memo-body"><small>Parking note</small>${memo.text?`<p class="o-memo-text">${esc(memo.text)}</p>`:'<p class="o-memo-text muted">Photo note</p>'}</div>${photo}<div class="o-memo-acts"><button type="button" data-memo-open>Edit</button><button type="button" data-memo-delete>Delete</button></div></div>`;
  }
  memoTileHtml(v){
    if(v.parking_latitude==null||this.vehicleStatus(v).key==='driving')return '';
    const memo=v.parking_memo;
    return `<span class="o-tile-memo ${memo?'has':''}" role="button" tabindex="0" data-memo-${memo?'goto':'open'} aria-label="${memo?'View parking note':'Add a parking note'}">${MEMO_ICON}</span>`;
  }
  memoPillHtml(v){
    const memo=v.parking_memo;
    const label=memo?(memo.text?memo.text.split('\n')[0]:'Photo note'):'Parking note';
    return `<button type="button" class="o-memo-pill ${memo?'has':''}" data-memo-${memo?'goto':'open'} aria-label="${memo?'View parking note':'Add parking note'}">${MEMO_ICON}<span>${esc(label)}</span></button>`;
  }
  bindMemo(){
    const sr=this.shadowRoot;
    sr.querySelectorAll('[data-memo-open]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();this.openMemoDialog();});
    sr.querySelectorAll('[data-memo-goto]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();this.tab='parking';this.render();});
    sr.querySelectorAll('span[role="button"][data-memo-open],span[role="button"][data-memo-goto]').forEach(b=>b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();b.click();}});
    sr.querySelectorAll('[data-memo-delete]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();this.deleteMemo(b);});
    sr.querySelectorAll('[data-memo-photo]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();this.viewMemoPhoto(b.dataset.memoPhoto);});
    this.loadMemoPhotos();
  }
  async deleteMemo(btn){
    if(!this.device?.entry_id||!window.confirm('Delete the parking note?'))return;
    const label=btn?.textContent;if(btn){btn.disabled=true;btn.textContent='Deleting…';}
    try{await this._hass.callApi('DELETE',`carrot_ha/v1/parking_memo/${encodeURIComponent(this.device.entry_id)}`);this.setMemo(null);}
    catch{if(btn){btn.disabled=false;btn.textContent=label;}window.alert('Could not delete the note. Please try again shortly.');}
  }
  memoUrl(path=''){return `/api/carrot_ha/v1/parking_memo/${encodeURIComponent(this.device?.entry_id||'')}${path}`;}
  // Photos need HA's sign-in, so they are fetched once and kept as blob URLs while the memo lasts.
  async loadMemoPhotos(){
    const ids=this.v?.parking_memo?.photos||[];this._memoUrls=this._memoUrls||{};
    for(const id of Object.keys(this._memoUrls))if(!ids.includes(id)){URL.revokeObjectURL(this._memoUrls[id]);delete this._memoUrls[id];}
    if(!this._hass?.fetchWithAuth)return;
    this._memoLoading=this._memoLoading||new Map();
    let added=false;
    const load=id=>{
      if(!this._memoLoading.has(id))this._memoLoading.set(id,(async()=>{try{const r=await this._hass.fetchWithAuth(this.memoUrl(`/photos/${encodeURIComponent(id)}`));if(r.ok&&!this._memoUrls[id]){this._memoUrls[id]=URL.createObjectURL(await r.blob());added=true;}}catch{}finally{this._memoLoading.delete(id);}})());
      return this._memoLoading.get(id);
    };
    // Waits for photos already on their way too, so a caller always gets the finished URLs.
    await Promise.all(ids.filter(id=>!this._memoUrls[id]).map(load));
    if(added)this.render();
  }
  setMemo(memo){this.v={...(this.v||{}),parking_memo:memo};this.render();}
  memoTheme(dlg){
    const src=this.shadowRoot.querySelector('ha-card')||this;const cs=getComputedStyle(src);
    for(const k of ['--o-ink','--o-surface','--o-muted','--o-line','--o-accent'])dlg.style.setProperty(k,cs.getPropertyValue(k).trim());
    if(!cs.getPropertyValue('--o-surface').trim())dlg.style.setProperty('--o-surface',cs.backgroundColor);
  }
  ensureMemoStyle(){let st=document.getElementById('carrot-memo-dialog');if(!st){st=document.createElement('style');st.id='carrot-memo-dialog';document.head.append(st);}if(st.textContent!==MEMO_DIALOG_CSS)st.textContent=MEMO_DIALOG_CSS;}
  viewMemoPhoto(id){
    const url=this._memoUrls?.[id];if(!url)return;this.ensureMemoStyle();
    const dlg=document.createElement('dialog');dlg.className='carrot-memo-view';dlg.innerHTML=`<img alt="Parking note photo" src="${url}">`;
    dlg.onclick=()=>this.closeAnimated(dlg);dlg.onclose=()=>dlg.remove();dlg.oncancel=e=>{e.preventDefault();this.closeAnimated(dlg);};document.body.append(dlg);dlg.showModal();back.dialog(dlg);
  }
  openMemoDialog(){
    if(!this.device?.entry_id)return;this.ensureMemoStyle();
    const memo=this.v?.parking_memo,MAXLEN=200;
    const dlg=document.createElement('dialog');dlg.className='carrot-memo-dlg';this.memoTheme(dlg);
    dlg.innerHTML=`<form method="dialog"><h2>Parking note</h2><textarea maxlength="${MAXLEN}" rows="3" placeholder="e.g. B2 · pillar C-14, left of the lifts"></textarea><div class="photos"></div><p class="err" role="alert"></p><div class="acts">${memo?'<button type="button" class="del">Delete note</button>':'<span style="margin-right:auto"></span>'}<button type="button" class="cancel">Cancel</button><button type="submit" class="save">Save</button></div></form>`;
    const ta=dlg.querySelector('textarea'),grid=dlg.querySelector('.photos'),err=dlg.querySelector('.err'),save=dlg.querySelector('.save');
    ta.value=memo?.text||'';
    const fail=(text)=>{err.textContent=text;};
    const drawPhotos=(busy=false)=>{
      const id=this.v?.parking_memo?.photos?.[0],url=id&&this._memoUrls?.[id];
      grid.innerHTML=busy?'<div class="shot busy"><span>Uploading photo</span></div>'
        :id?`<div class="shot">${url?`<img alt="" src="${url}">`:''}<div class="shot-acts"><label>${MEMO_CAMERA_ICON}<span>Replace</span><input type="file" accept="image/*"></label><button type="button" data-del="${esc(id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg><span>Remove</span></button></div></div>`
        :`<label class="add">${MEMO_CAMERA_ICON}<span>Add photo</span><input type="file" accept="image/*"></label>`;
      grid.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{
        const label=b.querySelector('span');b.disabled=true;label.textContent='Deleting…';fail('');
        try{const r=await this._hass.callApi('DELETE',`carrot_ha/v1/parking_memo/${encodeURIComponent(this.device.entry_id)}/photos/${encodeURIComponent(b.dataset.del)}`);this.setMemo(r?.memo??null);drawPhotos();}
        catch{fail('Could not remove the photo. Please try again shortly.');b.disabled=false;label.textContent='Remove';}
      });
      const input=grid.querySelector('input[type=file]');
      if(input)input.onchange=async()=>{
        const file=input.files?.[0];if(!file)return;fail('');drawPhotos(true);save.disabled=true;
        // Text typed so far is sent first, so a photo never creates a memo without it.
        if(ta.value.trim()&&ta.value.trim()!==(this.v?.parking_memo?.text||'')){try{const r=await this._hass.callApi('POST',`carrot_ha/v1/parking_memo/${encodeURIComponent(this.device.entry_id)}`,{text:ta.value});this.setMemo(r?.memo??null);}catch{}}
        try{
          const body=new FormData();body.append('file',await shrinkPhoto(file),'photo.jpg');
          const r=await this._hass.fetchWithAuth(this.memoUrl('/photos'),{method:'POST',body});
          const out=await r.json().catch(()=>({}));
          if(!r.ok)throw new Error(out.error||'upload');
          this.setMemo(out.memo??null);await this.loadMemoPhotos();
        }catch{fail('Could not upload the photo. Please try again shortly.');}
        save.disabled=false;drawPhotos();
      };
    };
    drawPhotos();this.loadMemoPhotos().then(()=>{if(dlg.open)drawPhotos();});
    dlg.querySelector('.cancel').onclick=()=>this.closeAnimated(dlg);
    dlg.oncancel=e=>{e.preventDefault();this.closeAnimated(dlg);};
    dlg.addEventListener('click',e=>{if(e.target===dlg)this.closeAnimated(dlg);});
    const del=dlg.querySelector('.del');
    if(del)del.onclick=async()=>{
      if(!window.confirm('Delete the parking note and its photo?'))return;
      del.disabled=true;del.textContent='Deleting…';
      try{await this._hass.callApi('DELETE',`carrot_ha/v1/parking_memo/${encodeURIComponent(this.device.entry_id)}`);this.setMemo(null);this.closeAnimated(dlg);}
      catch{fail('Could not delete the note. Please try again shortly.');del.disabled=false;del.textContent='Delete note';}
    };
    dlg.querySelector('form').onsubmit=async e=>{
      e.preventDefault();save.disabled=true;save.textContent='Saving…';fail('');
      try{const r=await this._hass.callApi('POST',`carrot_ha/v1/parking_memo/${encodeURIComponent(this.device.entry_id)}`,{text:ta.value});this.setMemo(r?.memo??null);this.closeAnimated(dlg);}
      catch{fail('Could not save the note. Please try again shortly.');save.disabled=false;save.textContent='Save';}
    };
    dlg.onclose=()=>dlg.remove();
    document.body.append(dlg);dlg.showModal();back.dialog(dlg);if(!memo)ta.focus();
  }
  parkingAddressHtml(v){
    const full=this.parkingAddress(v);
    if(!full)return `<b class="o-addr">${esc(`${n(v.parking_latitude,5)}, ${n(v.parking_longitude,5)}`)}</b>`;
    const m=full.match(/^(\S+(?:특별자치도|특별자치시|특별시|광역시|도))\s+(.+)$/);
    return `<b class="o-addr" title="${esc(full)}" aria-label="${esc(full)}">${m?`<span class="o-addr-region">${esc(m[1])} </span>${esc(m[2])}`:esc(full)}</b>`;
  }
  parkingKey(v){return Number.isFinite(v?.parking_latitude)&&Number.isFinite(v?.parking_longitude)?`${v.parking_latitude.toFixed(5)},${v.parking_longitude.toFixed(5)}`:'';}
  parkingAddress(v){const key=this.parkingKey(v);return key&&this._parkAddr?.key===key?this._parkAddr.address||'':'';}
  // One HA lookup per parking spot: HA reads its own parking position and asks Kakao (coord2address)
  // with the journal's REST key, cached for a day. The browser never sends coordinates.
  ensureParkingAddress(v,force=false){
    const key=this.parkingKey(v);if(!key||!this._hass?.callWS||!this.device?.entry_id)return;
    if(!force&&this._parkAddrReq===key)return;
    if(force||this._parkAddrTryKey!==key){this._parkAddrTryKey=key;this._parkAddrTries=0;}
    clearTimeout(this._parkAddrTimer);this._parkAddrTimer=null;this._parkAddrReq=key;
    this._hass.callWS({type:'carrot_ha/vehicle/parking_address',entry_id:this.device.entry_id})
      .then(res=>{if(this._parkAddrReq!==key)return;const next={key,address:res?.address||'',reason:res?.reason||''};if(JSON.stringify(next)!==JSON.stringify(this._parkAddr)){this._parkAddr=next;this.render();}if(['provider_error','no_location'].includes(next.reason))this.retryParkingAddress(key);})
      .catch(()=>{if(this._parkAddrReq!==key)return;this._parkAddr={key,address:'',reason:'failed'};this.retryParkingAddress(key);});
  }
  // Only temporary failures are asked again (HA still starting, Kakao unreachable), less and less often.
  // A hidden page waits without asking; a removed card asks again when it is shown again.
  retryParkingAddress(key){
    clearTimeout(this._parkAddrTimer);this._parkAddrTimer=null;
    if(this._disposed){this._parkAddrReq='';return;}
    const wait=[10,30,60,120,300][Math.min(this._parkAddrTries||0,4)]*1000;
    this._parkAddrTimer=setTimeout(()=>{
      if(this._parkAddrReq!==key)return;
      if(document.hidden){this.retryParkingAddress(key);return;}
      this._parkAddrTries=(this._parkAddrTries||0)+1;this._parkAddrReq='';this.ensureParkingAddress(this.v);
    },wait);
  }
  scheduleMiniMaps(v){
    this.ensureParkingAddress(v);
    if(!this._vehicleDataReady&&!this._initialDataSettled)return;
    this._miniMapsNext=v;
    if(this._miniMapsScheduled)return;
    this._miniMapsScheduled=true;
    // Start alongside 3D after the first live state has had a chance to paint.
    requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{
      this._miniMapsScheduled=false;
      if(!this.isConnected||this.tab!=='overview')return;
      this.drawMiniMaps(this._miniMapsNext).catch(()=>{
        this.shadowRoot.querySelectorAll('.mini-map:not(.leaflet-container)').forEach(node=>{node.textContent='Unable to load map';});
      });
    },0)));
  }
  async drawMiniMaps(v){
    const currentRenderId=this._renderId;
    const nodes=[this.shadowRoot.querySelector('.parking-mini'),this.shadowRoot.querySelector('.trip-mini')];
    const holders=this._miniMapHolders||=new Map();
    for(const [node,holder] of holders){
      if(!nodes.includes(node)||!node.isConnected){holder.map.remove();holders.delete(node);}
    }
    const route=(this.trips[0]?.data?.route||[]).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
    const parking=Number.isFinite(v.parking_latitude)&&Number.isFinite(v.parking_longitude)?[v.parking_latitude,v.parking_longitude]:null;
    const estimates=route.length?this.estimatedStarts(this.trips[0]?.data):[];const joins=new Set(estimates.map(e=>e.at));
    const data=[parking,route.length?route:null];
    const signatures=data.map((item,i)=>JSON.stringify(i?[item,estimates]:item));
    // Do not load Leaflet or request tiles for a map whose coordinates have not arrived.
    const needsMap=nodes.some((node,i)=>node?.isConnected&&data[i]&&holders.get(node)?.signature!==signatures[i]);
    const L=needsMap?await leaflet():null;
    if(this._renderId!==currentRenderId||!this.isConnected||this.tab!=='overview')return;
    nodes.forEach((node,i)=>{
      if(!node?.isConnected)return;
      const previous=holders.get(node);
      if(previous&&previous.signature===signatures[i])return;
      if(previous){previous.map.remove();holders.delete(node);}
      if(!data[i]){
        if(this.loadState(i?'trips':'vehicle')==='ready')node.textContent='No location data';
        return;
      }
      node.textContent='';
      const coverOf=()=>{const cap=node.closest('.o-tile')?.querySelector('.o-tile-cap');const w=map?.getSize?.().x||0;const c=cap&&getComputedStyle(cap).position==='absolute'?Math.round(cap.offsetWidth*.82):0;return w>0&&c<w*.75?c:0;};
      const map=L.map(node,{zoomControl:false,attributionControl:true,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false});
      const holder={map,signature:signatures[i],fit:null};holders.set(node,holder);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
      const dot=(p,c)=>L.circleMarker(p,{radius:5,color:'#fff',weight:2,fillColor:c,fillOpacity:1}).addTo(map);
      if(i){const coords=route.map(p=>[p.latitude,p.longitude]);const max=Math.max(...route.map(p=>p.speedMps??p.speed_mps??0),1);for(let j=1;j<route.length;j++){if(joins.has(route[j].t))continue;let t=(route[j].speedMps??route[j].speed_mps??0)/max;L.polyline([coords[j-1],coords[j]],{color:`hsl(${18+118*t},95%,40%)`,weight:4,opacity:1}).addTo(map)}for(const e of estimates)this.drawEstimate(L,map,e.line,3);const lead=estimates.find(e=>e.at===route[0].t);if(lead)coords.unshift(lead.line[0]);const fitCoords=[...coords,...estimates.flatMap(e=>e.line)];holder.fit=()=>{const c=coverOf();if(!map.getSize().x){map.setView(coords[Math.floor(coords.length/2)],13,{animate:false});return;}map.fitBounds(fitCoords,c?{paddingTopLeft:[c+18,24],paddingBottomRight:[24,24],maxZoom:15}:{padding:[16,16],maxZoom:14});};holder.fit();dot(coords[0],'#10b981');dot(coords.at(-1),'#f97316');}
      else{holder.fit=()=>{const c=coverOf();map.setView(parking,c?15:14,{animate:false});if(c)map.panBy([-Math.round(c/2),0],{animate:false});};holder.fit();dot(parking,'#2563eb');}
    });
    this.miniMaps=nodes.map(node=>holders.get(node)?.map).filter(Boolean);
    setTimeout(()=>{
      if(this._renderId===currentRenderId)for(const h of holders.values()){try{h.map.invalidateSize();h.fit?.();}catch(e){}}
    },100);
  }

  batteryHistory(){
    const {days,start,maxPage}=this.batteryWindow();
    if(this.loadState('battery')!=='ready')return `<section class="battery-history"><h2>Battery usage</h2><p>${this.orLoading('battery','')}</p></section>`;
    if(!days?.length)return '<section class="battery-history"><h2>Battery usage</h2><p>Cannot load hourly history. Update the Carrot HA integration too.</p></section>';
    let idx=-1;
    if(this.chargeDay){
      idx=days.findIndex(x=>x.date===this.chargeDay);
    }
    if(idx===-1){
      idx=typeof this.batteryDay==='number'?Math.min(Math.max(this.batteryDay-start,0),days.length-1):days.length-1;
    }
    if(idx<0)idx=0;
    this.batteryDay=start+idx;
    const d=days[idx],max=Math.max(100,Math.ceil(Math.max(...days.map(x=>x.used??0))/50)*50),color=d.used>100?'#ffc247':'#479cff';
    const bars=days.map((x,i)=>`<button data-day="${start+i}" data-date="${x.date}" aria-label="${x.date} Usage ${x.used??'No records'}" aria-pressed="${idx===i}" style="--bar-end:${x.used>100?'#ffe480':'#65c4ff'};--bar:${idx===i?(x.used>100?'#ffc247':'#479cff'):'#626267'}"><i style="height:${(x.used??0)/max*100}%"></i><span>${new Date(x.date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short'})}<small>${x.date.slice(5).replace('-','/')}</small></span></button>`).join('');
    const {html:hoursSectionHtml,hoverSlots}=renderBatteryHoursSection(d,{lang:'en',socDisplay,shortDuration});
    this._batteryHoverSlots=hoverSlots;
    return `<section class="battery-history"><div class="battery-history-heading"><h2>Battery usage</h2><div class="battery-page-controls"><button type="button" data-battery-page="1" aria-label="Previous 7 days" title="Previous 7 days" ${this.batteryPage>=maxPage?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><button type="button" data-battery-page="-1" aria-label="Next 7 days" title="Next 7 days" ${this.batteryPage===0?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></div></div><div class="usage-total" style="color:${color}"><strong>${d.used==null?'—':n(d.used,1)+'%'}${d.used==null?'':'<small class="usage-caption">used</small>'}</strong><span>${esc(d.date)}</span></div><div class="history-plot"><div class="week-bars">${bars}</div><div class="axis"><span>${max}%</span><span>${max/2}%</span><span>0%</span></div></div><p class="chart-key">${esc(days[0].date)} ~ ${esc(days.at(-1).date)}</p>${hoursSectionHtml}</section>`;
  }
  maxSpeed(route){const speeds=(route||[]).map(p=>p.speedMps??p.speed_mps).filter(Number.isFinite);return speeds.length?Math.max(...speeds)*3.6:null;}
  // Viewer's own position on the location tab. It stays in this browser (never sent to HA). Once the
  // user allows it, a local flag lets later visits start it again without a button press; the
  // browser itself keeps the permission, so no new prompt appears.
  stopClientLocation(){if(this._geoWatch!=null){try{navigator.geolocation.clearWatch(this._geoWatch);}catch(_){}this._geoWatch=null;}}
  attachClientLocation(L,vehiclePos){
    const map=this.map;if(!map||!navigator.geolocation)return;
    const KEY='carrot-geo-allowed';
    const remembered=()=>{try{return localStorage.getItem(KEY)==='1';}catch(_){return false;}};
    const ctl=L.control({position:'bottomright'});
    ctl.onAdd=()=>{const b=L.DomUtil.create('button','resetmap o-me-btn');b.type='button';b.setAttribute('aria-label','Show my location');b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="currentColor"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>My location</span>';L.DomEvent.disableClickPropagation(b);b.onclick=()=>start(true);return b;};
    ctl.addTo(map);
    const btn=()=>map.getContainer().querySelector('.o-me-btn');
    const label=t=>{this._meDistance=t;const el=this.shadowRoot.querySelector('[data-me-distance]');if(el)el.textContent=t;};
    const show=(fit)=>{
      const g=this._geo;if(!g||this.map!==map)return;
      const ll=[g.lat,g.lng];
      if(!this._geoLayer||this._geoLayer.map!==map){
        const dot=L.marker(ll,{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:'<div class="pin-me"><span></span></div>',iconSize:[18,18],iconAnchor:[9,9]})}).addTo(map);
        const ring=L.circle(ll,{radius:g.acc||30,stroke:false,fillColor:'#2f7bff',fillOpacity:.12,interactive:false}).addTo(map);
        this._geoLayer={map,dot,ring};
      }else{this._geoLayer.dot.setLatLng(ll);this._geoLayer.ring.setLatLng(ll).setRadius(g.acc||30);}
      btn()?.classList.add('on');
      if(vehiclePos){const d=map.distance(ll,vehiclePos);label(`From my location ${d<1000?Math.round(d/10)*10+' m':n(d/1000,1)+' km'}`);
        if(fit&&!this._mapView)map.fitBounds(L.latLngBounds([ll,vehiclePos]),{padding:[56,56],maxZoom:17,animate:false});}
    };
    const start=(byUser)=>{
      if(this._geoWatch!=null){show(byUser);return;}
      let first=true;
      this._geoWatch=navigator.geolocation.watchPosition(p=>{
        if(!this.isConnected||this.tab!=='parking'){this.stopClientLocation();return;}
        try{localStorage.setItem(KEY,'1');}catch(_){}
        this._geo={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};
        show(first);first=false;
      },err=>{
        this.stopClientLocation();
        if(err?.code===1){try{localStorage.removeItem(KEY);}catch(_){}label(byUser?'Location permission denied; cannot show your location':'');}
      },{enableHighAccuracy:true,maximumAge:30000,timeout:20000});
    };
    if(this._geo)show(false);
    if(remembered())start(false);
    else navigator.permissions?.query?.({name:'geolocation'}).then(st=>{if(st.state==='granted'&&this.map===map)start(false);}).catch(()=>{});
  }
  estimatedStarts(trip){
    if(!trip)return [];
    const ok=p=>Number.isFinite(p?.latitude)&&Number.isFinite(p?.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
    return (trip.merge_parts?.length?trip.merge_parts:[trip]).flatMap(part=>{
      const est=part.estimated_start,first=(part.route||[]).find(ok);
      if(!ok(est)||!first)return [];
      const known=est.path?.length>1&&est.path.every(ok);
      const pts=known?est.path:[est,first];
      return [{line:pts.map(p=>[p.latitude,p.longitude]),at:first.t,gap_m:known&&Number.isFinite(est.path_m)?est.path_m:est.gap_m,fix_delay_s:est.fix_delay_s,known}];
    });
  }
  drawEstimate(L,map,line,weight=4){
    // Colours come from CSS so a theme change never rebuilds the map.
    L.polyline(line,{weight:weight+3,opacity:.85,interactive:false,className:'est-case'}).addTo(map);
    L.polyline(line,{weight,opacity:1,dashArray:'2 8',lineCap:'round',className:'est-line'}).bindTooltip('Estimated section (no GPS record)').addTo(map);
  }
  async drawMap(route,v,dayTrips=[],trip=null){
    const node=this.shadowRoot.querySelector('.map');
    const mapVehicle=this.tab==='trips'?{}:v;
    const estimates=this.estimatedStarts(trip);
    const signature=JSON.stringify([this._mapContext,route,dayTrips,mapVehicle.latitude,mapVehicle.longitude,mapVehicle.parking_latitude,mapVehicle.parking_longitude,this.tab==='trips'?null:this.vehicleStatus(v).key,...(estimates.length?[estimates]:[])]);
    if(this.map&&this._mapSignature===signature){node.replaceWith(this.map.getContainer());return;}
    // Trips tab: keep one map and swap only the route layer, so picking a day or trip never reloads the tiles.
    const contextChanged=this._drawnContext!==this._mapContext;
    const reuse=!!(this.map&&this._routeLayer&&this.tab==='trips'&&this._mapTab==='trips');
    if(this.map&&!reuse){try{this.map.remove();}catch{}this.map=null;this._routeLayer=null;}
    this._mapSignature=signature;
    if(this.tab==='trips' && ![route,...dayTrips.map(t=>t.route||[])].some(points=>points.some(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180))){
      if(this.map){try{this.map.remove();}catch{}this.map=null;this._routeLayer=null;}
      node.innerHTML='<div class="empty">'+(dayTrips.length||this.selected!==null?'No location recorded for this trip.':this.tripWeek&&!this._older?'Loading the earlier 7 days.':this.orLoading('trips','No trips recorded for this date.'))+'</div>';return;
    }
    try{
      const L=await leaflet();if(!node.isConnected||this._mapSignature!==signature||(reuse?!this.map:this.map))return;
      const points=route.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180);
      const isDriving=this.vehicleStatus(v).key==='driving';
      const liveCoord=(isDriving&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude)&&Math.abs(v.latitude)<=90&&Math.abs(v.longitude)<=180)?[v.latitude,v.longitude]:null;
      const parkingCoord=(Number.isFinite(v.parking_latitude)&&Number.isFinite(v.parking_longitude)&&Math.abs(v.parking_latitude)<=90&&Math.abs(v.parking_longitude)<=180)?[v.parking_latitude,v.parking_longitude]:null;
      const targetPos=this.tab!=='trips' ? liveCoord||parkingCoord : null;
      const hasDayRoutes=!points.length&&dayTrips.length>0&&dayTrips.some(t=>(t.route||[]).some(p=>Number.isFinite(p.latitude)));
      if(!points.length&&!hasDayRoutes&&!targetPos){node.innerHTML='<div class="empty">'+(this.loadState('vehicle')==='ready'?'Waiting for valid coordinates.':'')+'</div>';return;}
      if(reuse){const box=this.map.getContainer();if(node!==box)node.replaceWith(box);}else{
      node.querySelector(':scope>.empty')?.remove();
      this.map=L.map(node,{scrollWheelZoom:false,zoomControl:true});
      // Touch screens: one finger scrolls the page, two fingers move and zoom the map.
      if(window.matchMedia?.('(pointer:coarse)').matches){
        this.map.dragging.disable();
        const box=this.map.getContainer(),hint=L.DomUtil.create('div','o-map-hint',box);hint.textContent='Use two fingers to move the map';hint.setAttribute('aria-hidden','true');
        let hintTimer;
        box.addEventListener('touchmove',e=>{if(e.touches.length!==1)return;hint.classList.add('show');clearTimeout(hintTimer);hintTimer=setTimeout(()=>hint.classList.remove('show'),1400);},{passive:true});
        box.addEventListener('touchstart',e=>{if(e.touches.length>1){clearTimeout(hintTimer);hint.classList.remove('show');}},{passive:true});
      }
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(this.map);
      }
      const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const animate=contextChanged&&!reduced;
      const prevLayer=reuse?this._routeLayer:null;
      const ov=L.layerGroup().addTo(this.map);this._routeLayer=ov;this._mapTab=this.tab;
      const fit=b=>{if(!contextChanged&&this._mapView)return;if(reuse&&animate)this.map.flyToBounds(b,{padding:[32,32],maxZoom:16,duration:.9});else this.map.fitBounds(b,{padding:[32,32],maxZoom:16,animate:false});};
      const areCoordsClose=(c1,c2,thresholdDeg=0.00035)=>{
        if(!c1||!c2)return false;
        return Math.hypot(Number(c1[0])-Number(c2[0]),Number(c1[1])-Number(c2[1]))<thresholdDeg;
      };
      const dotMarker=(pos,type,title='')=>{
        const isBoth=type==='both';
        const size=isBoth?18:14;
        const anchor=size/2;
        const inner=isBoth?'<span class="pin-core"></span>':'';
        return L.marker(pos,{
          title,
          icon:L.divIcon({
            className:'',
            html:`<div class="pin-dot ${type}" title="${esc(title)}">${inner}</div>`,
            iconSize:[size,size],
            iconAnchor:[anchor,anchor]
          })
        }).addTo(ov);
      };
      const vehicleMarker=(pos,isDriving,title='')=>{
        const iconHtml=isDriving
          ?`<div class="pin-vehicle driving" title="${esc(title)}"><span class="pin-pulse"></span><svg viewBox="0 0 24 24" width="13" height="13" fill="#ffffff"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/></svg></div>`
          :`<div class="pin-vehicle parked" title="${esc(title)}"><b>P</b></div>`;
        return L.marker(pos,{
          title,
          icon:L.divIcon({
            className:'',
            html:iconHtml,
            iconSize:[24,24],
            iconAnchor:[12,12]
          })
        }).addTo(ov);
      };
      let bounds;
      if(points.length){
        const max=Math.max(this.maxSpeed(points)||0,1)/3.6;
        const joins=new Set(estimates.map(e=>e.at));
        for(let i=1;i<points.length;i++){
          const p=points[i],a=points[i-1],speed=p.speedMps??p.speed_mps;if(joins.has(p.t))continue; // drawn as an estimate
          const t=Number.isFinite(speed)?Math.max(0,Math.min(1,speed/max)):0;
          const stops=[[0,244,81,30],[.35,255,179,0],[.65,146,205,0],[1,0,168,67]];
          const j=t<.35?0:t<.65?1:2,lo=stops[j],hi=stops[j+1],u=(t-lo[0])/(hi[0]-lo[0]);
          const color=Number.isFinite(speed)?`rgb(${lo.slice(1).map((c,k)=>Math.round(c+(hi[k+1]-c)*u)).join(',')})`:'#92989c';
          L.polyline([[a.latitude,a.longitude],[p.latitude,p.longitude]],{color,weight:6,opacity:1}).addTo(ov);
        }
        for(const e of estimates)this.drawEstimate(L,ov,e.line);
        const coords=points.map(p=>[p.latitude,p.longitude]);const lead=estimates.find(e=>e.at===points[0].t);if(lead)coords.unshift(lead.line[0]);bounds=L.latLngBounds([...coords,...estimates.flatMap(e=>e.line)]);fit(bounds);
        const startCoord=coords[0];const endCoord=coords.at(-1);
        if(areCoordsClose(startCoord,endCoord)){
          dotMarker(startCoord,'both','Trip start & arrival');
        }else{
          dotMarker(startCoord,lead?'start est':'start',lead?'Start (estimated)':'Start');
          dotMarker(endCoord,'end','End');
        }
      }else if(hasDayRoutes){
        const validTrips=dayTrips
          .map(dt=>({dt,pts:(dt.route||[]).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180)}))
          .filter(t=>t.pts.length>0);
        const getTime=t=>new Date(t.dt?.started_at||t.dt?.observed_at||0).getTime();
        validTrips.sort((a,b)=>getTime(a)-getTime(b));

        const allDayCoords=[];
        validTrips.forEach(vt=>{
          const coords=vt.pts.map(p=>[p.latitude,p.longitude]);
          allDayCoords.push(...coords);
          L.polyline(coords,{color:'#3b82f6',weight:5,opacity:0.85}).addTo(ov);
          for(const e of this.estimatedStarts(vt.dt)){this.drawEstimate(L,ov,e.line);allDayCoords.push(...e.line);}
        });
        if(allDayCoords.length&&validTrips.length){
          bounds=L.latLngBounds(allDayCoords);
          fit(bounds);
          const lead=this.estimatedStarts(validTrips[0].dt)[0];
          const startPt=lead?{latitude:lead.line[0][0],longitude:lead.line[0][1]}:validTrips[0].pts[0];
          const endPt=validTrips.at(-1).pts.at(-1);
          const startCoord=[startPt.latitude,startPt.longitude];
          const endCoord=[endPt.latitude,endPt.longitude];
          if(areCoordsClose(startCoord,endCoord)){
            dotMarker(startCoord,'both','Day start & arrival');
          }else{
            dotMarker(startCoord,lead?'start est':'start',lead?'Day start (estimated)':'Day start');
            dotMarker(endCoord,'end','Day arrival');
          }
        }else if(targetPos){
          this.map.setView(targetPos,16);vehicleMarker(targetPos,isDriving,isDriving?'Live vehicle location':'Parking location');bounds=L.latLngBounds([targetPos]);
        }
      }else{
        this.map.setView(targetPos,16);vehicleMarker(targetPos,isDriving,isDriving?'Live vehicle location':'Parking location');bounds=L.latLngBounds([targetPos]);
      }
      this._mapBounds=bounds;this._drawnContext=this._mapContext;
      if(!reuse){
        const reset=L.control({position:'bottomright'});reset.onAdd=()=>{const b=L.DomUtil.create('button','resetmap');b.textContent='⌖ Fit view';b.setAttribute('aria-label','Fit the entire route');L.DomEvent.disableClickPropagation(b);b.onclick=()=>{if(this._mapBounds)this.map.flyToBounds(this._mapBounds,{padding:[32,32],maxZoom:16,duration:.7});};return b;};reset.addTo(this.map);
        const fitMap=this.map;this._mapFit=smooth=>{if(this.map!==fitMap)return;try{fitMap.invalidateSize({pan:false});const fb=this._mapBounds;if(fb){if(smooth)fitMap.flyToBounds(fb,{padding:[32,32],maxZoom:16,duration:.7});else fitMap.fitBounds(fb,{padding:[32,32],maxZoom:16,animate:false});}}catch{}};
        this._mainMapRO?.disconnect();if(window.ResizeObserver){this._mainMapRO=new ResizeObserver(()=>{if(this.map===fitMap)fitMap.invalidateSize({pan:false});});this._mainMapRO.observe(fitMap.getContainer());}
      }
      if(prevLayer){const gone=prevLayer;if(reduced)gone.remove();else{gone.eachLayer(l=>{const el=l._path||l.getElement?.();el?.animate([{opacity:1},{opacity:0}],{duration:260,fill:'forwards'});});setTimeout(()=>gone.remove(),280);}}
      if(animate)this.animateRoute(ov,reuse?260:380);
      if(this.tab==='parking')this.attachClientLocation(L,targetPos);else this.stopClientLocation();
      if(!reuse&&this._mapView)this.map.setView(this._mapView.center,this._mapView.zoom,{animate:false});
      const renderedMap=this.map;requestAnimationFrame(()=>{if(this.map===renderedMap)renderedMap.invalidateSize({pan:false});});
    }catch(e){if(node.isConnected)node.innerHTML=`<div class="empty">${esc(e.message)}</div>`;}
  }
  // The route draws itself from the start to the end; the start pin pops first, the end pin when the line arrives.
  animateRoute(ov,delay=300,total=1200){
    const lines=[],ests=[],pins=[];
    ov.eachLayer(l=>{if(l.getLatLngs)(/est-/.test(l.options.className||'')?ests:lines).push(l);else if(l.getElement)pins.push(l);});
    const lens=lines.map(l=>{const ll=l.getLatLngs().flat(3);let d=0;for(let i=1;i<ll.length;i++)d+=ll[i-1].distanceTo(ll[i]);return d;});
    const sum=lens.reduce((x,y)=>x+y,0)||1,ease=x=>1-Math.pow(1-x,2.2);let acc=0;
    lines.forEach((l,i)=>{
      const st=ease(acc/sum),en=ease((acc+lens[i])/sum);acc+=lens[i];const p=l._path;if(!p)return;
      p.setAttribute('pathLength','1');p.style.strokeDasharray='1px 1px';
      const an=p.animate([{strokeDashoffset:'1px'},{strokeDashoffset:'0px'}],{duration:Math.max(16,(en-st)*total),delay:delay+st*total,easing:'linear',fill:'backwards'});
      an.onfinish=an.oncancel=()=>{p.style.strokeDasharray='';p.removeAttribute('pathLength');};
    });
    ests.forEach(l=>l._path?.animate([{opacity:0},{opacity:1}],{duration:500,delay,fill:'backwards'}));
    pins.forEach((m,i)=>{const el=m.getElement()?.firstElementChild;if(!el)return;const last=pins.length>1&&i===pins.length-1;
      el.animate([{transform:'scale(0)',opacity:0},{transform:'scale(1.4)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:520,delay:last?delay+total-80:delay,easing:'cubic-bezier(.2,1.3,.4,1)',fill:'backwards'});});
  }
}

export default CarrotDashboard;
