// The editor lives outside the card tree so periodic renders preserve typing.
// A parent's query string is not inherited by relative imports.
const compareModule = () => {
  const url = new URL('./carrot-charge-compare.js', import.meta.url), version = new URL(import.meta.url).searchParams.get('v');
  if (version) url.searchParams.set('v', version);
  return import(url.href);
};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PIN_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg>';
const STAR_SVG = '<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" aria-hidden="true" style="flex:none"><path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.2Z"/></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><polyline points="20 6 9 17 4 12"/></svg>';
// Play the closing animation (class "is-closing", styled per design) before the dialog leaves the page.
const closeAnimated = (dialog, done) => {
  if (dialog.classList.contains('is-closing')) return;
  const animated = !matchMedia('(prefers-reduced-motion: reduce)').matches && getComputedStyle(dialog).getPropertyValue('--d-close-ms').trim();
  if (!animated) { done(); return; }
  dialog.classList.add('is-closing');
  setTimeout(done, parseInt(animated, 10) || 180);
};
const CHEVRON_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;flex:none"><polyline points="6 9 12 15 18 9"/></svg>';

export function chargeCostLabel(totals, en=false) {
  const source=totals?.cost_source||'estimated';
  return source==='actual'?(en?'(actual)':'(실제)'):source==='mixed'?(en?'(actual + est.)':'(실제+추정)'):(en?'(est.)':'(추정)');
}
export function parseChargeAmount(value) {
  const text=String(value).trim();
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text))throw Error('invalid');
  const amount=Number(text.replaceAll(',',''));
  if(!Number.isSafeInteger(amount)||amount>999999999)throw Error('invalid');
  return amount;
}
export function bindChargeLocationMarquee(card) {
  const root = card.shadowRoot;
  if (!root) return;
  requestAnimationFrame(() => {
    root.querySelectorAll('.charge-loc-chip').forEach(chip => {
      const vp = chip.querySelector('.charge-loc-viewport');
      const txt = chip.querySelector('.charge-loc-text');
      if (!vp || !txt) return;
      txt.getAnimations?.().forEach(a => a.cancel());
      const overflow = txt.scrollWidth - vp.clientWidth;
      if (overflow > 2 && typeof txt.animate === 'function') {
        const speedPxPerSec = 28;
        const pauseMs = 1300;
        const travelMs = Math.max(800, (overflow / speedPxPerSec) * 1000);
        const totalMs = pauseMs * 2 + travelMs * 2;
        const p1 = pauseMs / totalMs;
        const p2 = (pauseMs + travelMs) / totalMs;
        const p3 = (pauseMs * 2 + travelMs) / totalMs;
        txt.animate([
          { transform: 'translateX(0px)', offset: 0 },
          { transform: 'translateX(0px)', offset: p1 },
          { transform: `translateX(-${overflow}px)`, offset: p2 },
          { transform: `translateX(-${overflow}px)`, offset: p3 },
          { transform: 'translateX(0px)', offset: 1 }
        ], { duration: totalMs, iterations: Infinity, easing: 'linear' });
      }
    });
  });
}
export function bindChargePayments(card, en=false) {
  bindChargeDeletion(card,en);
  bindChargeLocationMarquee(card);
  card.shadowRoot.querySelectorAll('[data-charge-payment]').forEach(button=>button.onclick=()=>{
    button.closest('details')?.removeAttribute('open');
    const charge=card.charges[Number(button.dataset.chargePayment)];
    if(charge?.data?.payment_id)openChargePayment(card,charge,en);
  });
}
export async function refreshChargeCosts(card, refreshGraph=false) {
  const epoch=(card._chargeCostEpoch||0)+1;card._chargeCostEpoch=epoch;
  const id=encodeURIComponent(card.device.entry_id);
  const [history,dash]=await Promise.all([
    card._hass.callApi('GET',`carrot_ha/v1/history/${id}?kind=charge&limit=100&offset=0`),
    card._hass.callApi('GET',`carrot_ha/v1/dashboard/${id}?live=1`)
  ]);
  if(card._chargeCostEpoch!==epoch)return;
  card.charges=history.events;
  card.v={...card.v,...Object.fromEntries(['charge_cost_totals','month_charge_kwh','month_slow_kwh','month_fast_kwh'].filter(k=>k in dash.values).map(k=>[k,dash.values[k]]))};
  card.saveCache();card.render();
  if(refreshGraph){
    const graph=await card._hass.callApi('GET',`carrot_ha/v1/dashboard/${id}`);
    if(card._chargeCostEpoch!==epoch)return;
    card.v={...card.v,battery_history:graph.values.battery_history};
    card.saveCache();card.render();
  }
}

async function loadKakaoMaps(hass, en=false) {
  const config = await hass.callWS({type:'carrot_ha/journal/map/config'});
  if(!config?.key) throw Error(en?'Register a Kakao JavaScript key in Vehicle Journal Settings.':'차량 관리 → 지도 설정에 카카오 JavaScript 키를 등록해 주세요.');
  if(window.__journalKakaoKey && window.__journalKakaoKey!==config.key) throw Error(en?'Map key changed; refresh the page.':'지도 키가 변경됐어요. 화면을 새로고침해 주세요.');
  if(!window.__journalKakao){
    window.__journalKakaoKey=config.key;
    window.__journalKakao=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(config.key)}&autoload=false&libraries=services`;
      const timer=setTimeout(()=>reject(Error(en?'Could not load Kakao Map.':'지도를 불러오지 못했어요. 키와 허용 도메인을 확인해 주세요.')),10000);
      script.onload=()=>{
        if(!window.kakao?.maps){clearTimeout(timer);reject(Error(en?'Check Kakao Map configuration.':'카카오 지도 설정을 확인해 주세요.'));return;}
        window.kakao.maps.load(()=>{clearTimeout(timer);resolve(window.kakao.maps);});
      };
      script.onerror=()=>{clearTimeout(timer);reject(Error(en?'Could not load Kakao Map.':'지도를 불러오지 못했어요.'));};
      document.head.append(script);
    }).catch(e=>{window.__journalKakao=null;window.__journalKakaoKey=null;throw e;});
  }
  return window.__journalKakao;
}

async function searchMapPlaces(maps, map, draftLoc, query, en=false) {
  const bounds = map.getBounds();
  const sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
  const within = (lat, lon) => lat >= sw.getLat() && lat <= ne.getLat() && lon >= sw.getLng() && lon <= ne.getLng();
  const hasPin = Number.isFinite(draftLoc?.latitude) && Number.isFinite(draftLoc?.longitude);
  const origin = hasPin && within(draftLoc.latitude, draftLoc.longitude)
    ? new maps.LatLng(draftLoc.latitude, draftLoc.longitude) : map.getCenter();
  const chargersOnly = /^(?:주변|근처)?(?:전기차|전기자동차|충전소|전기차충전소|전기자동차충전소)$/.test(query.replace(/\s+/g,''));
  const service = new maps.services.Places();
  const candidates = new Map();
  const rad = v => v * Math.PI / 180;
  const oLat = origin.getLat(), oLon = origin.getLng();
  const add = (name, address, x, y, stationId) => {
    const lat = Number(y), lon = Number(x);
    if (!name || !within(lat, lon)) return;
    const north = Math.sin(rad(lat - oLat) / 2), east = Math.sin(rad(lon - oLon) / 2);
    const h = north ** 2 + Math.cos(rad(oLat)) * Math.cos(rad(lat)) * east ** 2;
    const distance = 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
    const place = {name: name.slice(0,200), address: (address||'').slice(0,300), latitude: lat, longitude: lon, provider: 'kakao'};
    if (stationId) place.station_id = String(stationId).slice(0,100);
    candidates.set(stationId || `${name}:${x}:${y}`, {place, distance});
  };
  let hasMore = false;
  for (let page = 1; page <= 3; page++) {
    const [rows, status, pagination] = await new Promise(resolve => service.keywordSearch(
      chargersOnly ? '전기차 충전소' : query,
      (...resp) => resolve(resp),
      {bounds, location: origin, sort: maps.services.SortBy.DISTANCE, size: 15, page}
    ));
    hasMore = !!pagination?.hasNextPage;
    if (status === maps.services.Status.ZERO_RESULT) break;
    if (status !== maps.services.Status.OK) throw Error(en ? 'Place search failed.' : '장소를 불러오지 못했어요. 다시 검색해 주세요.');
    for (const r of rows) {
      const cat = (r.category_name || '').replace(/\s+/g,'');
      if (chargersOnly && !/(전기차|전기자동차)충전소/.test(cat)) continue;
      add(r.place_name, r.road_address_name || r.address_name, r.x, r.y, r.id);
    }
    if (!hasMore) break;
  }
  if (!candidates.size && !chargersOnly) {
    const [rows, status] = await new Promise(resolve => new maps.services.Geocoder().addressSearch(query, (...resp) => resolve(resp)));
    if (status === maps.services.Status.OK) {
      for (const r of rows) {
        const addr = r.road_address?.address_name || r.address_name || r.address?.address_name;
        add(r.road_address?.building_name || addr, addr, r.x, r.y);
      }
    }
  }
  return {candidates: [...candidates.values()].sort((a,b) => a.distance - b.distance), truncated: hasMore};
}

export function openChargePayment(card, charge, en=false) {
  if(card._chargePaymentEditor||!card.device?.entry_id)return; // the simulator has no vehicle to save to
  const data=charge.data, entryId=card.device.entry_id;
  const dialog=document.createElement('dialog');card._chargePaymentEditor=dialog;
  if(card.getAttribute('data-theme')==='light')dialog.setAttribute('data-theme','light');
  const numFmt=value=>Number(value).toLocaleString(en?'en-US':'ko-KR');
  const fast=data.can_mode!=null?data.can_mode===6:Boolean(data.energy_kwh&&data.duration_s&&(data.energy_kwh/(data.duration_s/3600)>11));
  const timeFmt=new Intl.DateTimeFormat(en?'en-US':'ko-KR',{month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:card._hass?.config?.time_zone});
  const formatChargeStamp=ts=>{
    const d=new Date(ts);
    if(Number.isNaN(d.getTime()))return '—';
    if(en)return timeFmt.format(d);
    const p=Object.fromEntries(timeFmt.formatToParts(d).map(x=>[x.type,x.value]));
    return `${p.month}월 ${p.day}일 (${p.weekday}) ${p.hour}:${p.minute}`;
  };
  const durMins=Math.round((data.duration_s||0)/60);
  const durStr=durMins>=60?`${Math.floor(durMins/60)}${en?'h ':'시간 '}${durMins%60}${en?'m':'분'}`:`${durMins}${en?'m':'분'}`;
  const startTimeText=formatChargeStamp(data.started_at);
  const endTimeText=formatChargeStamp(data.ended_at);
  const startSoc=data.start_soc_percent!=null?Math.round(data.start_soc_percent):null;
  const endSoc=data.end_soc_percent!=null?Math.round(data.end_soc_percent):null;
  const hasSoc=startSoc!=null&&endSoc!=null;
  const startPct=hasSoc?Math.max(0,Math.min(100,startSoc)):0;
  const endPct=hasSoc?Math.max(startPct,Math.min(100,endSoc)):0;
  const addedPct=hasSoc?Math.max(0,endPct-startPct):(data.soc_charged_percent!=null?Math.round(data.soc_charged_percent):null);
  const initPrice=data.configured_unit_price!=null?Math.round(data.configured_unit_price):(data.unit_price_krw!=null&&data.actual_cost_krw!=null?Math.round(data.unit_price_krw):'');
  const initKwh=data.billed_charge_kwh!=null?data.billed_charge_kwh:(data.energy_kwh!=null?Number(data.energy_kwh).toFixed(2):'');

  dialog.className='carrot-charge-dialog';
  dialog.dataset.ov=card.dataset?.ov||'base';
  dialog.setAttribute('aria-label',en?'Edit charging record':'충전 기록 수정');
  dialog.innerHTML=`
    <style>
      .carrot-charge-dialog{--d-bg:#131618;--d-surface:#181b1d;--d-raised:#202528;--d-border:#2b2e30;--d-ink:#f3f4f4;--d-muted:#959b9e;--d-blue:#3b82f6;--d-blue-soft:rgba(59,130,246,0.16);--d-green:#72df9b;--d-green-soft:rgba(16,185,129,0.14);--d-red:#e87171;box-sizing:border-box;width:min(920px,calc(100vw - 24px));max-height:92dvh;padding:0;border:1px solid var(--d-border);border-radius:22px;background:var(--d-bg);color:var(--d-ink);font-family:Inter,Pretendard,'Noto Sans KR',system-ui,sans-serif;font-size:13.5px;box-shadow:0 24px 72px rgba(0,0,0,0.65);overflow:hidden}
      .carrot-charge-dialog[data-theme="light"]{--d-bg:#ffffff;--d-surface:#f4f6f8;--d-raised:#e9eef2;--d-border:#d6dfe2;--d-ink:#1b292f;--d-muted:#5b686e;--d-blue:#2563eb;--d-blue-soft:#dbeafe;--d-green:#187845;--d-green-soft:#dcfce7;--d-red:#b91c1c;box-shadow:0 20px 56px rgba(15,23,42,0.2)}
      .carrot-charge-dialog::backdrop{background:rgba(6,8,10,0.72);backdrop-filter:blur(4px)}
      .carrot-charge-dialog *{box-sizing:border-box}
      .carrot-charge-dialog [hidden]{display:none!important}
      .ccd-form{display:flex;flex-direction:column;max-height:92dvh}
      .ccd-head{padding:16px 20px 12px;border-bottom:1px solid var(--d-border);display:flex;align-items:center;justify-content:space-between;gap:12px}
      .ccd-head h2{margin:0;font-size:17px;font-weight:750;letter-spacing:-0.3px}
      .ccd-close{border:1px solid var(--d-border);background:var(--d-surface);color:var(--d-muted);border-radius:999px;padding:5px 12px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;transition:color .15s,border-color .15s,opacity .15s}
      .ccd-close:hover:not(:disabled){color:var(--d-ink);border-color:var(--d-blue)}
      .ccd-close:disabled{opacity:.45;cursor:not-allowed}
      .ccd-body{padding:16px 20px;overflow-y:auto;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:16px;align-items:start}
      @media(max-width:759px){.ccd-body{grid-template-columns:1fr;gap:12px;padding:14px 16px}}
      .ccd-col{display:flex;flex-direction:column;gap:12px;min-width:0}
      .ccd-summary{display:flex;flex-direction:column;gap:10px}
      .ccd-soc-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .ccd-soc-title{display:flex;align-items:baseline;gap:7px;font-size:21px;font-weight:800;letter-spacing:-0.5px;color:var(--d-ink)}
      .ccd-soc-arrow{color:var(--d-muted);font-size:15px;font-weight:600}
      .ccd-soc-delta{font-size:12px;font-weight:700;color:var(--d-green);background:var(--d-green-soft);padding:2px 7px;border-radius:6px;margin-left:2px}
      .ccd-badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;background:var(--d-blue-soft);color:var(--d-blue);flex-shrink:0}
      .ccd-soc-track-wrap{position:relative;padding:3px 0}
      .ccd-soc-track{position:relative;height:16px;border-radius:7px;background:var(--d-raised);overflow:hidden}
      .ccd-soc-base{position:absolute;left:0;top:0;bottom:0;background:repeating-linear-gradient(-45deg,rgba(59,130,246,0.34),rgba(59,130,246,0.34) 4px,rgba(59,130,246,0.12) 4px,rgba(59,130,246,0.12) 8px)}
      .ccd-soc-added{position:absolute;top:0;bottom:0;border-radius:0 7px 7px 0;background:linear-gradient(90deg,#3b82f6,#2563eb)}
      .ccd-soc-divider{position:absolute;top:0;bottom:0;width:3px;transform:translateX(-50%);border-radius:2px;background:#3b82f6;box-shadow:0 0 0 2.5px var(--d-bg);z-index:2;pointer-events:none}
      .carrot-charge-dialog:not([data-theme="light"]) .ccd-soc-divider{background:#60a5fa}
      .ccd-kv-card{background:var(--d-surface);border:1px solid var(--d-border);border-radius:13px;padding:11px 14px;display:flex;flex-direction:column;gap:7px}
      .ccd-kv-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px}
      .ccd-kv-row span{color:var(--d-muted);white-space:nowrap}
      .ccd-kv-row b{color:var(--d-ink);font-weight:650;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .ccd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .ccd-field{display:flex;flex-direction:column;gap:5px;min-width:0}
      .ccd-label{font-size:11.5px;font-weight:650;color:var(--d-muted);display:flex;align-items:center;justify-content:space-between;gap:4px;white-space:nowrap}
      .ccd-label small{font-weight:500;color:var(--d-muted);font-size:10px}
      .ccd-input-wrap{position:relative;display:flex;align-items:center}
      .ccd-input{width:100%;min-width:0;padding:9px 26px 9px 10px;border:1px solid var(--d-border);border-radius:10px;background:var(--d-surface);color:var(--d-ink);font:inherit;font-size:13.5px;font-weight:650;font-variant-numeric:tabular-nums;transition:border-color .15s}
      .ccd-input.plain{padding-right:10px;font-size:13px;font-weight:500}
      .ccd-unit{position:absolute;right:8px;font-size:11px;color:var(--d-muted);pointer-events:none}
      @media(max-width:440px){.ccd-grid{gap:6px}.ccd-label{font-size:11px}.ccd-label small{display:none}.ccd-input{padding:8px 22px 8px 8px;font-size:12.5px}.ccd-unit{right:6px;font-size:10px}}
      .ccd-input:focus{outline:none;border-color:var(--d-blue)}
      .ccd-input:disabled{opacity:.65;cursor:not-allowed}
      .ccd-loc-box{background:var(--d-surface);border:1px solid var(--d-border);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:9px}
      .ccd-loc-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .ccd-loc-head strong{font-size:13px;font-weight:700}
      .ccd-pill-btn{border:1px solid var(--d-border);background:var(--d-raised);color:var(--d-ink);border-radius:999px;padding:5px 10px;font:inherit;font-size:11.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px;transition:border-color .15s,opacity .15s}
      .ccd-pill-btn:hover:not(:disabled){border-color:var(--d-blue)}
      .ccd-pill-btn:disabled{opacity:.45;cursor:not-allowed}
      .ccd-pill-btn.blue{background:var(--d-blue-soft);border-color:rgba(59,130,246,0.35);color:var(--d-blue)}
      .ccd-search-row{display:flex;gap:6px}
      .ccd-search-row .ccd-input{flex:1;padding:8px 11px;font-size:13px;font-weight:500}
      .ccd-map-wrap{position:relative;container-type:inline-size}
      .ccd-map{width:100%;height:195px;border-radius:11px;overflow:hidden;border:1px solid var(--d-border);background:var(--d-raised)}
      .ccd-map-wrap.no-map .ccd-fav-dropdown{position:static;max-width:100%}
      .ccd-map-wrap.no-map .ccd-fav-chips{position:static;margin-top:6px;width:100%}
      .ccd-memo{display:block;resize:vertical;min-height:58px;padding:9px 10px;font-weight:500;line-height:1.45}
      .ccd-memo-field{display:grid;gap:5px}
      .ccd-hint{font-size:11px;color:var(--d-muted);line-height:1.45;margin:0}
      .ccd-results{display:flex;flex-direction:column;gap:4px;max-height:140px;overflow-y:auto}
      .ccd-result-item{text-align:left;padding:8px 10px;border-radius:9px;border:1px solid var(--d-border);background:var(--d-bg);color:var(--d-ink);cursor:pointer;display:flex;flex-direction:column;gap:2px}
      .ccd-result-item:hover{border-color:var(--d-blue)}
      .ccd-result-item b{font-size:12.5px}
      .ccd-result-item span{font-size:11px;color:var(--d-muted)}
      .ccd-fav-dropdown{position:absolute;top:8px;left:8px;z-index:5;width:max-content;max-width:calc(100% - 16px);user-select:none;-webkit-user-select:none}
      .ccd-fav-dropdown summary{list-style:none;display:flex;align-items:center;gap:4.5px;padding:3px 8px;border-radius:999px;border:1px solid rgba(255,255,255,0.14);background:rgba(19,22,24,0.8);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:11px;line-height:1.35;font-weight:700;color:#f3f4f4;cursor:pointer;user-select:none;-webkit-user-select:none;box-shadow:0 3px 10px rgba(0,0,0,0.3)}
      .carrot-charge-dialog[data-theme="light"] .ccd-fav-dropdown summary{background:rgba(255,255,255,0.9);color:#1b292f;border-color:rgba(15,23,42,0.12);box-shadow:0 3px 10px rgba(15,23,42,0.14)}
      .ccd-fav-dropdown summary::-webkit-details-marker{display:none}
      .ccd-fav-dropdown summary:focus-visible{outline:2px solid var(--d-blue);outline-offset:2px}
      .ccd-fav-star{color:#f59e0b;display:inline-flex;align-items:center}
      .ccd-fav-count{font-size:10px;font-weight:700;padding:0 4.5px;border-radius:999px;background:var(--d-blue-soft);color:var(--d-blue)}
      .ccd-fav-chevron{margin-left:auto;color:var(--d-muted);display:inline-flex;align-items:center;justify-content:center;width:12px;height:12px;flex:none;transform-origin:center;transition:transform .18s ease}
      .ccd-fav-dropdown[open] .ccd-fav-chevron{transform:rotate(180deg)}
      .ccd-fav-chips{position:absolute;top:calc(100% + 4px);left:0;width:min(215px,calc(100cqi - 16px));max-height:128px;overflow-y:auto;overscroll-behavior:contain;padding:3px;border-radius:10px;border:1px solid var(--d-border);background:var(--d-bg);box-shadow:0 8px 24px rgba(0,0,0,0.38)}
      .carrot-charge-dialog[data-theme="light"] .ccd-fav-chips{box-shadow:0 8px 24px rgba(15,23,42,0.18)}
      .ccd-fav-chip{display:flex;align-items:stretch;width:100%;border-radius:7px;overflow:hidden}
      .ccd-fav-chip+.ccd-fav-chip{border-top:1px solid var(--d-border);border-radius:0}
      .ccd-fav-chip:hover{background:var(--d-raised)}
      .ccd-fav-pick{flex:1;min-width:0;border:0;background:transparent;color:var(--d-ink);padding:5px 8px;font:inherit;font-size:11.5px;font-weight:600;line-height:1.35;text-align:left;word-break:keep-all;overflow-wrap:anywhere;cursor:pointer;user-select:none;-webkit-user-select:none}
      .ccd-fav-remove{flex:0 0 26px;border:0;border-left:1px solid var(--d-border);background:transparent;color:var(--d-muted);padding:3px;font:inherit;font-size:13px;line-height:1;cursor:pointer;user-select:none;-webkit-user-select:none}
      .ccd-fav-remove:hover{color:var(--d-red)}
      .ccd-fav-remove[aria-busy=true]{font-size:0}.ccd-fav-remove[aria-busy=true]::after{content:"";display:block;box-sizing:border-box;width:13px;height:13px;margin:auto;border:2px solid color-mix(in srgb,var(--d-muted) 35%,transparent);border-top-color:var(--d-ink);border-radius:50%;animation:ccd-spin .7s linear infinite}
      .ccd-fav-check{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--d-ink);cursor:pointer;padding-top:2px}
      .ccd-error{color:var(--d-red);font-size:12px;min-height:16px;margin:0;padding:0 20px}
      .ccd-foot{padding:12px 20px 15px;border-top:1px solid var(--d-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .ccd-foot-right{display:flex;gap:8px;margin-left:auto}
      .ccd-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--d-border);background:var(--d-raised);color:var(--d-ink);border-radius:999px;padding:8px 16px;font:inherit;font-size:13px;font-weight:650;cursor:pointer;transition:background .15s,border-color .15s,color .15s,opacity .15s}
      .ccd-btn:disabled:not(.loading):not(.done){opacity:.45;cursor:not-allowed}
      .ccd-btn.primary{background:#2563eb;border-color:#2563eb;color:#fff}
      .ccd-btn.primary:hover:not(:disabled){background:#1d4ed8}
      .ccd-btn.primary.loading{background:rgba(37,99,235,0.16);border-color:rgba(59,130,246,0.55);color:#93c5fd;cursor:wait;opacity:1}
      .carrot-charge-dialog[data-theme="light"] .ccd-btn.primary.loading{background:#eff6ff;border-color:rgba(37,99,235,0.45);color:#1d4ed8}
      .ccd-btn.primary.done{background:rgba(16,185,129,0.16);border-color:rgba(114,223,155,0.55);color:var(--d-green);cursor:wait;opacity:1}
      .carrot-charge-dialog[data-theme="light"] .ccd-btn.primary.done{background:var(--d-green-soft);border-color:rgba(24,120,69,0.45);color:var(--d-green)}
      .ccd-btn.danger{color:var(--d-red);background:transparent}
      .ccd-btn.danger.loading{background:rgba(232,113,113,0.12);border-color:rgba(232,113,113,0.5);color:var(--d-red);cursor:wait;opacity:1}
      .ccd-btn.danger.done{background:rgba(16,185,129,0.16);border-color:rgba(114,223,155,0.55);color:var(--d-green);cursor:wait;opacity:1}
      .ccd-progress-fill{position:absolute;top:0;left:0;bottom:0;width:0%;background:linear-gradient(90deg,rgba(59,130,246,0.22),rgba(59,130,246,0.46));transition:width .25s ease-out;pointer-events:none}
      .carrot-charge-dialog[data-theme="light"] .ccd-progress-fill{background:linear-gradient(90deg,rgba(37,99,235,0.14),rgba(37,99,235,0.28))}
      .ccd-btn.primary.done .ccd-progress-fill,.ccd-btn.danger.done .ccd-progress-fill{background:linear-gradient(90deg,rgba(16,185,129,0.18),rgba(16,185,129,0.34))}
      .ccd-btn.danger.loading .ccd-progress-fill{background:linear-gradient(90deg,rgba(232,113,113,0.16),rgba(232,113,113,0.34))}
      .ccd-btn-content{position:relative;z-index:2;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
      .ccd-spinner{display:none;width:13px;height:13px;border:2px solid rgba(147,197,253,0.3);border-top-color:currentColor;border-radius:50%;animation:ccd-spin .75s linear infinite;flex:none}
      .carrot-charge-dialog[data-theme="light"] .ccd-spinner{border-color:rgba(37,99,235,0.25);border-top-color:currentColor}
      .ccd-btn.danger .ccd-spinner{border-color:rgba(232,113,113,0.28);border-top-color:currentColor}
      .ccd-btn-progress.loading .ccd-spinner{display:inline-block}
      .ccd-check-icon{display:none;align-items:center;justify-content:center;flex:none}
      .ccd-btn-progress.done .ccd-check-icon{display:inline-flex}
      @keyframes ccd-spin{100%{transform:rotate(360deg)}}
    </style>
    <form class="ccd-form">
      <div class="ccd-head">
        <h2>${en?'Edit charging record':'충전 기록 수정'}</h2>
        <button type="button" class="ccd-close" id="ccdClose">${en?'Close':'닫기'}</button>
      </div>
      <div class="ccd-body">
        <div class="ccd-col">
          <div class="ccd-summary">
            <div class="ccd-soc-head">
              <div class="ccd-soc-title">
                ${hasSoc
                  ?`<span>${startPct}%</span><span class="ccd-soc-arrow">→</span><span>${endPct}%</span>${addedPct!=null?`<span class="ccd-soc-delta">+${addedPct}%</span>`:''}`
                  :`<span>${addedPct!=null?`+${addedPct}%`:`${numFmt(data.energy_kwh)} kWh`}</span>`}
              </div>
              <span class="ccd-badge">${fast?(en?'Fast':'급속'):(en?'Slow':'완속')}</span>
            </div>
            ${hasSoc?`
            <div class="ccd-soc-track-wrap" aria-hidden="true">
              <div class="ccd-soc-track">
                <div class="ccd-soc-base" style="width:${startPct}%"></div>
                <div class="ccd-soc-added" style="left:${startPct}%;width:${Math.max(2,endPct-startPct)}%${startPct===0?';border-radius:7px':''}"></div>
              </div>
              ${startPct>0&&startPct<100?`<div class="ccd-soc-divider" style="left:${startPct}%"></div>`:''}
            </div>`:''}
            <div class="ccd-kv-card">
              <div class="ccd-kv-row"><span>${en?'Charge start':'충전 시작 시간'}</span><b>${esc(startTimeText)}</b></div>
              <div class="ccd-kv-row"><span>${en?'Charge end':'충전 종료 시간'}</span><b>${esc(endTimeText)}</b></div>
              <div class="ccd-kv-row"><span>${en?'Duration':'충전 소요시간'}</span><b>${esc(durStr)}</b></div>
            </div>
          </div>
          <div class="ccd-grid">
            <div class="ccd-field">
              <label class="ccd-label" for="ccdAmount"><span>${en?'Amount':'충전금액'}</span><small>${en?'0+ KRW':'0원 가능'}</small></label>
              <div class="ccd-input-wrap">
                <input class="ccd-input" id="ccdAmount" type="text" inputmode="numeric" autocomplete="off"
                  value="${data.actual_cost_krw!=null?numFmt(data.actual_cost_krw):''}"
                  placeholder="${numFmt(data.estimated_cost_krw)}">
                <span class="ccd-unit">${en?'₩':'원'}</span>
              </div>
            </div>
            <div class="ccd-field">
              <label class="ccd-label" for="ccdBilledKwh"><span>${en?'Energy':'충전량'}</span><small>${Number(data.energy_kwh||0).toFixed(1)}</small></label>
              <div class="ccd-input-wrap">
                <input class="ccd-input" id="ccdBilledKwh" type="text" inputmode="decimal" autocomplete="off" value="${esc(initKwh)}">
                <span class="ccd-unit">kWh</span>
              </div>
            </div>
            <div class="ccd-field">
              <label class="ccd-label" for="ccdUnitPrice"><span>${en?'Rate':'충전단가'}</span><small id="ccdUnitPriceState">${en?'Auto':'자동'}</small></label>
              <div class="ccd-input-wrap">
                <input class="ccd-input" id="ccdUnitPrice" type="text" inputmode="numeric" autocomplete="off"
                  value="${initPrice!==''?numFmt(initPrice):''}" placeholder="0">
                <span class="ccd-unit">${en?'₩':'원'}</span>
              </div>
            </div>
          </div>
          <label class="ccd-field ccd-memo-field" for="ccdMemo"><span class="ccd-label"><span>${en?'Memo':'메모'}</span></span>
            <textarea class="ccd-input ccd-memo" id="ccdMemo" maxlength="4000" rows="2"></textarea>
          </label>
        </div>
        <div class="ccd-col">
          <div class="ccd-loc-box">
            <div class="ccd-loc-head">
              <strong>${en?'Charging location':'충전 위치'}</strong>
              <button type="button" class="ccd-pill-btn" id="ccdClearLoc" ${data.location?'':'hidden'}>${en?'Remove':'위치 지우기'}</button>
            </div>
            <div class="ccd-search-row">
              <input class="ccd-input plain" id="ccdPlaceQuery" type="text" placeholder="${en?'Charger or address in map area':'충전소 또는 상호명·주소'}">
              <button type="button" class="ccd-pill-btn" id="ccdPlaceSearch">${en?'Search':'검색'}</button>
            </div>
            <div id="ccdResults" class="ccd-results"></div>
            <div class="ccd-map-wrap" id="ccdMapWrap">
              <div id="ccdMap" class="ccd-map"></div>
              <details class="ccd-fav-dropdown" id="ccdFavBox" hidden>
                <summary>
                  <span class="ccd-fav-star">${STAR_SVG}</span>
                  <span>${en?'Favorite chargers':'자주 가는 충전소'}</span>
                  <span class="ccd-fav-count" id="ccdFavCount">0</span>
                  <span class="ccd-fav-chevron" aria-hidden="true">${CHEVRON_SVG}</span>
                </summary>
                <div class="ccd-fav-chips" id="ccdFavChips"></div>
              </details>
            </div>
            <p id="ccdLocHint" class="ccd-hint"></p>
            <div class="ccd-field">
              <label class="ccd-label" for="ccdLocName">
                <span>${en?'Location name':'충전소 이름'}</span>
                <small id="ccdLocAddr">${esc(data.location?.address||(en?'No address selected':'선택된 주소 없음'))}</small>
              </label>
              <input class="ccd-input plain" id="ccdLocName" type="text" maxlength="200"
                value="${esc(data.location?.name||'')}" placeholder="${en?'e.g. Home slow charger':'예: 공영주차장 급속충전소'}">
            </div>
            <label class="ccd-fav-check" id="ccdFavRow" hidden>
              <input type="checkbox" id="ccdFavCheck">
              <span>${en?'Save as favorite charger':'자주 가는 충전소로 등록'}</span>
            </label>
          </div>
        </div>
      </div>
      <p class="ccd-error" id="ccdError" role="alert"></p>
      <div class="ccd-foot">
        <button type="button" class="ccd-btn danger ccd-btn-progress" id="ccdDelete" ${data.actual_cost_krw==null?'hidden':''}>
          <span class="ccd-progress-fill" aria-hidden="true"></span>
          <span class="ccd-btn-content">
            <span class="ccd-spinner" aria-hidden="true"></span>
            <span class="ccd-check-icon">${CHECK_SVG}</span>
            <span class="ccd-btn-label">${en?'Remove entry':'입력 삭제'}</span>
          </span>
        </button>
        <div class="ccd-foot-right">
          <button type="button" class="ccd-btn" id="ccdCancel">${en?'Cancel':'취소'}</button>
          <button type="submit" class="ccd-btn primary ccd-btn-progress" id="ccdSave">
            <span class="ccd-progress-fill" aria-hidden="true"></span>
            <span class="ccd-btn-content">
              <span class="ccd-spinner" aria-hidden="true"></span>
              <span class="ccd-check-icon">${CHECK_SVG}</span>
              <span class="ccd-btn-label" aria-live="polite">${en?'Save':'저장'}</span>
            </span>
          </button>
        </div>
      </div>
    </form>
  `;

  const $ = id => dialog.querySelector('#'+id);
  const amountEl=$('ccdAmount'), kwhEl=$('ccdBilledKwh'), priceEl=$('ccdUnitPrice');
  const locNameEl=$('ccdLocName'), locAddrEl=$('ccdLocAddr'), locHintEl=$('ccdLocHint');
  const queryEl=$('ccdPlaceQuery'), resultsEl=$('ccdResults'), errorEl=$('ccdError');
  const saveBtn=$('ccdSave'), cancelBtn=$('ccdCancel'), closeBtn=$('ccdClose'), removeBtn=$('ccdDelete');

  let draftLoc = data.location ? {...data.location} : null;
  let mapObj = null, markerObj = null, kakaoMaps = null, favorites = [], pending = false;

  const touched = { amount: false, kwh: false, price: false };
  const formatCommaInput = el => {
    const raw = String(el.value || '');
    const start = el.selectionStart ?? raw.length;
    const digitsBefore = raw.slice(0, start).replace(/[^\d]/g, '').length;
    const digits = raw.replace(/[^\d]/g, '');
    const formatted = digits ? Number(digits).toLocaleString(en ? 'en-US' : 'ko-KR') : '';
    if (el.value !== formatted) {
      el.value = formatted;
      if (document.activeElement === el && typeof el.setSelectionRange === 'function') {
        let seen = 0, pos = formatted.length;
        for (let i = 0; i < formatted.length; i++) {
          if (/\d/.test(formatted[i])) seen++;
          if (seen >= digitsBefore) { pos = digitsBefore === 0 ? 0 : i + 1; break; }
        }
        el.setSelectionRange(pos, pos);
      }
    }
  };
  const parseNum = el => {
    const raw = String(el.value || '').replace(/[^\d.]/g, '');
    if (!raw) return null;
    const val = Number(raw);
    return Number.isFinite(val) ? val : null;
  };
  const recalcFields = source => {
    const amt = parseNum(amountEl), kwh = parseNum(kwhEl), price = parseNum(priceEl);
    const stateEl = $('ccdUnitPriceState');
    if (source === 'amount' || source === 'kwh') {
      if (!touched.price && amt != null && amt > 0 && kwh != null && kwh > 0) {
        priceEl.value = numFmt(Math.round(amt / kwh));
        if (stateEl) stateEl.textContent = en ? 'Auto-updated' : '자동 계산됨';
      } else if (source === 'amount' && !touched.kwh && amt != null && amt > 0 && price != null && price > 0) {
        kwhEl.value = (amt / price).toFixed(2);
      } else if (source === 'kwh' && !touched.amount && kwh != null && kwh > 0 && price != null && price > 0) {
        amountEl.value = numFmt(Math.round(kwh * price));
      }
    } else if (source === 'price') {
      if (!touched.amount && kwh != null && kwh > 0 && price != null && price > 0) {
        amountEl.value = numFmt(Math.round(kwh * price));
      } else if (!touched.kwh && amt != null && amt > 0 && price != null && price > 0) {
        kwhEl.value = (amt / price).toFixed(2);
      }
    }
    priceEl.placeholder = amt > 0 && kwh > 0 ? numFmt(Math.round(amt / kwh)) : '0';
  };
  amountEl.addEventListener('input', () => { formatCommaInput(amountEl); touched.amount = amountEl.value.trim() !== ''; recalcFields('amount'); });
  kwhEl.addEventListener('input', () => {
    // Digits and one decimal point only (the keypad allows pasting other text).
    const clean = kwhEl.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    if (clean !== kwhEl.value) kwhEl.value = clean;
    touched.kwh = kwhEl.value.trim() !== ''; recalcFields('kwh');
  });
  // Same memo as the vehicle journal record of this charge.
  const memoEl = $('ccdMemo');
  let memoLoaded = null, memoTouched = false;
  memoEl.addEventListener('input', () => { memoTouched = true; });
  // Locked until the saved memo is here, so typing early can never replace a memo that was not shown yet.
  memoEl.disabled = true; memoEl.placeholder = en ? 'Loading' : '불러오는 중';
  card._hass.callWS({type:'carrot_ha/journal/charge_memo', entry_id:entryId, payment_id:data.payment_id})
    .then(r => { memoLoaded = r?.memo ?? null; if (!memoTouched && memoLoaded) memoEl.value = memoLoaded; memoEl.disabled = false; memoEl.placeholder = ''; })
    .catch(() => { memoEl.placeholder = en ? 'Could not load the memo' : '메모를 불러오지 못했습니다'; });
  priceEl.addEventListener('input', () => {
    formatCommaInput(priceEl);
    touched.price = priceEl.value.trim() !== '';
    const stateEl = $('ccdUnitPriceState');
    if (stateEl) stateEl.textContent = touched.price ? (en ? 'Manual' : '직접 입력') : (en ? 'Auto-calc' : '자동계산');
    recalcFields('price');
  });
  recalcFields('init');

  const syncLocUI = () => {
    $('ccdClearLoc').hidden = !(draftLoc && (draftLoc.name || draftLoc.latitude != null));
    const placed = Boolean(draftLoc && (draftLoc.address || draftLoc.latitude != null));
    $('ccdFavRow').hidden = !placed;
    if (placed) {
      const name = (locNameEl.value || draftLoc.name || '').trim();
      const isFav = favorites.some(f => {
        const l = f.location || {};
        return (draftLoc.station_id || l.station_id)
          ? (draftLoc.station_id === l.station_id && (draftLoc.provider || '') === (l.provider || ''))
          : (l.name === name && (l.address || '') === (draftLoc.address || ''));
      });
      $('ccdFavCheck').checked = isFav;
    }
    locAddrEl.textContent = draftLoc?.address || (draftLoc?.latitude != null ? (en ? 'Pinned on map' : '지도에서 직접 지정한 위치') : (en ? 'No address selected' : '선택된 주소 없음'));
  };

  const setLoc = place => {
    draftLoc = {...place, selection_source: 'manual'};
    locNameEl.value = place.name || '';
    if (mapObj && markerObj && kakaoMaps && place.latitude != null && place.longitude != null) {
      const pos = new kakaoMaps.LatLng(place.latitude, place.longitude);
      markerObj.setPosition(pos);
      markerObj.setMap(mapObj);
      mapObj.setCenter(pos);
    }
    locHintEl.textContent = en ? 'Click the map to adjust the pin.' : '핀 위치가 다르면 지도를 눌러 옮길 수 있어요.';
    resultsEl.replaceChildren();
    syncLocUI();
  };

  $('ccdClearLoc').onclick = () => {
    if (pending) return;
    draftLoc = null; locNameEl.value = '';
    if (markerObj) markerObj.setMap(null);
    syncLocUI();
  };
  const renderFavorites = () => {
    const box = $('ccdFavBox'), chips = $('ccdFavChips'), countEl = $('ccdFavCount');
    if (!box || !chips) return;
    box.hidden = !favorites.length;
    if (countEl) countEl.textContent = String(favorites.length);
    chips.innerHTML = favorites.map((f, idx) =>
      `<span class="ccd-fav-chip"><button type="button" class="ccd-fav-pick" data-fav-idx="${idx}">${esc(f.location.name)}</button><button type="button" class="ccd-fav-remove" data-fav-remove="${idx}" aria-label="${esc(f.location.name)} ${en?'Remove favorite':'즐겨찾기 삭제'}">×</button></span>`
    ).join('');
    if (!favorites.length) box.open = false;
  };
  $('ccdFavChips').onclick = async e => {
    if (pending) return;
    const btn = e.target.closest('[data-fav-idx]');
    if (btn) {
      $('ccdFavBox').open = false;
      setLoc({...favorites[Number(btn.dataset.favIdx)].location});
      return;
    }
    const rm = e.target.closest('[data-fav-remove]');
    if (!rm) return;
    const fav = favorites[Number(rm.dataset.favRemove)];
    if (!fav || !confirm(en ? `Remove '${fav.location.name}' from favorites?` : `'${fav.location.name}'을(를) 자주 가는 충전소에서 뺄까요? 이미 기록된 위치 이름은 그대로 둬요.`)) return;
    rm.disabled = true; rm.setAttribute('aria-busy', 'true');
    try {
      await card._hass.callWS({type:'carrot_ha/journal/favorite/delete', entry_id:entryId, favorite_id:fav.id});
      favorites = favorites.filter(f => f.id !== fav.id);
      renderFavorites();
      syncLocUI();
    } catch (err) {
      rm.disabled = false; rm.removeAttribute('aria-busy');
      errorEl.textContent = err?.message || (en ? 'Could not remove favorite.' : '즐겨찾기를 삭제하지 못했어요.');
    }
  };

  // Load favorites and map asynchronously
  Promise.resolve().then(async () => {
    try {
      const list = await card._hass.callWS({type:'carrot_ha/journal/favorite/list', entry_id:entryId});
      favorites = Array.isArray(list) ? list : [];
      renderFavorites();
      syncLocUI();
    } catch {}
  });

  Promise.resolve().then(async () => {
    try {
      kakaoMaps = await loadKakaoMaps(card._hass, en);
      if (!dialog.isConnected) return;
      const lat = draftLoc?.latitude ?? 37.5665, lon = draftLoc?.longitude ?? 126.978;
      mapObj = new kakaoMaps.Map($('ccdMap'), {center: new kakaoMaps.LatLng(lat, lon), level: 4});
      markerObj = new kakaoMaps.Marker({position: new kakaoMaps.LatLng(lat, lon)});
      if (draftLoc?.latitude != null) {
        markerObj.setMap(mapObj);
        locHintEl.textContent = en ? 'Click the map to adjust the pin.' : '핀 위치가 다르면 지도를 눌러 옮길 수 있어요.';
      } else {
        locHintEl.textContent = draftLoc?.name || draftLoc?.address
          ? (en ? 'Name-only location. Search to add map pin.' : '장소명만 보존된 기록이에요. 검색해서 맞는 장소를 고르면 핀이 기록돼요.')
          : (en ? 'Search or click the map to pin.' : '검색하거나 지도를 눌러 핀을 꽂아 주세요.');
        let hinted = false;
        try {
          const hint = await card._hass.callWS({type:'carrot_ha/journal/location/edit_hint', entry_id:entryId, record_id:data.payment_id});
          if (hint && Number.isFinite(hint.latitude) && Number.isFinite(hint.longitude) && !draftLoc?.latitude && dialog.isConnected) {
            hinted = true;
            draftLoc = {
              name: locNameEl.value.trim() || data.location?.name || '',
              address: hint.address || data.location?.address || '',
              latitude: hint.latitude,
              longitude: hint.longitude,
              selection_source: 'manual'
            };
            const pos = new kakaoMaps.LatLng(hint.latitude, hint.longitude);
            mapObj.setCenter(pos); markerObj.setPosition(pos); markerObj.setMap(mapObj);
            locHintEl.textContent = en
              ? (hint.address ? 'Last vehicle GPS hint. Search or click to confirm.' : 'Last vehicle GPS hint (address not found).')
              : (hint.address ? '마지막 차량 GPS 위치입니다. 충전소를 검색하거나 지도를 눌러 확정하세요.' : '마지막 차량 GPS 위치입니다. 이 좌표의 주소를 찾지 못했어요.');
            syncLocUI();
          }
        } catch {}
        if (!hinted && !draftLoc?.latitude && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(pt => {
            if (!draftLoc?.latitude && mapObj && kakaoMaps && dialog.isConnected) {
              mapObj.setCenter(new kakaoMaps.LatLng(pt.coords.latitude, pt.coords.longitude));
            }
          }, () => {}, {enableHighAccuracy:false, maximumAge:300000, timeout:6000});
        }
      }
      kakaoMaps.event.addListener(mapObj, 'click', e => {
        if (pending) return;
        setLoc({name: locNameEl.value.trim() || (en ? 'Pinned location' : '직접 지정한 위치'), address: '', latitude: e.latLng.getLat(), longitude: e.latLng.getLng()});
      });
    } catch (err) {
      $('ccdMap').style.display = 'none';
      $('ccdMapWrap')?.classList.add('no-map');
      locHintEl.textContent = err?.message || (en ? 'Map unavailable.' : '지도를 표시할 수 없습니다.');
    }
  });

  const doSearch = async () => {
    if (pending) return;
    const q = queryEl.value.trim();
    if (!q || !mapObj || !kakaoMaps) return;
    resultsEl.innerHTML = `<span class="ccd-hint">${en ? 'Searching in map area...' : '지도 범위에서 검색 중...'}</span>`;
    try {
      const {candidates} = await searchMapPlaces(kakaoMaps, mapObj, draftLoc, q, en);
      resultsEl.replaceChildren();
      if (!candidates.length) {
        resultsEl.innerHTML = `<span class="ccd-hint">${en ? 'No results in current map bounds.' : '현재 지도 범위에 결과가 없어요. 지도를 이동하거나 검색어를 바꿔 보세요.'}</span>`;
        return;
      }
      for (const {place, distance} of candidates.slice(0, 12)) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'ccd-result-item';
        const distText = distance < 1000 ? `${Math.round(distance)}m` : `${(distance/1000).toFixed(1)}km`;
        btn.innerHTML = `<b>${esc(place.name)}</b><span>${esc([distText, place.address].filter(Boolean).join(' · '))}</span>`;
        btn.onclick = () => setLoc(place);
        resultsEl.append(btn);
      }
    } catch (err) {
      resultsEl.innerHTML = `<span class="ccd-hint">${esc(err?.message || (en ? 'Search failed.' : '검색에 실패했어요.'))}</span>`;
    }
  };
  $('ccdPlaceSearch').onclick = doSearch;
  queryEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });

  const close = () => {
    if (pending) return;
    closeAnimated(dialog, () => { dialog.close(); dialog.remove(); });
    card._chargePaymentEditor = null;
    card.shadowRoot.querySelector(`[data-charge-payment="${card.charges.findIndex(e=>e.data?.payment_id===data.payment_id)}"]`)?.focus({preventScroll:true});
  };
  dialog.addEventListener('click', e => {
    const box = $('ccdFavBox');
    if (box?.open && !box.contains(e.target)) box.open = false;
  });
  dialog.addEventListener('keydown', e => {
    const box = $('ccdFavBox');
    if (e.key === 'Escape' && box?.open) {
      e.preventDefault(); e.stopPropagation();
      box.open = false;
      box.querySelector('summary')?.focus();
    }
  }, true);
  $('ccdFavBox').querySelector('summary').onclick = e => { if (pending) e.preventDefault(); };
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
  cancelBtn.onclick = close; closeBtn.onclick = close;

  const defaultSaveText = en ? 'Save' : '저장';
  const defaultDeleteText = en ? 'Remove entry' : '입력 삭제';
  const setBtnProgress = (btn, mode, text, pct) => {
    if (!btn) return;
    btn.classList.toggle('loading', mode === 'loading');
    btn.classList.toggle('done', mode === 'done');
    if (mode === 'loading') btn.setAttribute('aria-busy', 'true');
    else btn.removeAttribute('aria-busy');
    const fill = btn.querySelector('.ccd-progress-fill');
    const lbl = btn.querySelector('.ccd-btn-label');
    if (fill) fill.style.width = `${pct}%`;
    if (lbl) lbl.textContent = text;
  };
  const resetButtons = () => {
    setBtnProgress(saveBtn, 'idle', defaultSaveText, 0);
    setBtnProgress(removeBtn, 'idle', defaultDeleteText, 0);
  };

  // The first real amount of an automatic charge opens the comparison while it is being saved.
  const comparison = data.actual_cost_krw == null ? compareModule().catch(() => null) : null;
  let flow = null;
  const submit = async deleting => {
    if (pending) return;
    let amount;
    if (!deleting) {
      try { amount = parseChargeAmount(amountEl.value); }
      catch { errorEl.textContent = en ? 'Enter a whole KRW amount from 0 to 999,999,999.' : '0~999,999,999원 사이의 정수를 입력하세요.'; amountEl.focus(); return; }
    }
    const rawKwh = kwhEl.value.trim();
    const kwh = !deleting && rawKwh !== '' ? Number(rawKwh) : null;
    if (!deleting && kwh != null && (!Number.isFinite(kwh) || kwh < 0 || kwh > 100000)) {
      errorEl.textContent = en ? 'Check the billed energy value.' : '충전량(kWh)을 확인해 주세요.'; kwhEl.focus(); return;
    }
    const rawPrice = priceEl.value.replace(/[^\d]/g, '');
    const unitPrice = !deleting && rawPrice !== '' ? Number(rawPrice) : (!deleting && amount > 0 && kwh > 0 ? Math.round(amount / kwh) : null);
    const locName = locNameEl.value.trim();
    const finalLoc = !deleting && (draftLoc && (locName || draftLoc.latitude != null)
      ? {...draftLoc, name: locName || draftLoc.name || draftLoc.address || (en ? 'Pinned location' : '직접 지정한 위치')}
      : (locName ? {name: locName, address: '', selection_source: 'manual'} : null));

    const activeBtn = deleting ? removeBtn : saveBtn;
    const lockedControls = [saveBtn, cancelBtn, closeBtn, removeBtn, $('ccdPlaceSearch'), $('ccdClearLoc'), amountEl, kwhEl, priceEl, locNameEl, queryEl, $('ccdFavCheck')];
    if (!deleting && !flow && comparison && data.actual_cost_krw == null) {
      pending = true; saveBtn.disabled = true;
      const module = await comparison;
      pending = false; saveBtn.disabled = false;
      if (module) {
        errorEl.textContent = '';
        dialog.classList.add('flow-mode');
        flow = {};
        flow = module.openChargeCompare({
          host: dialog, en, css: module.chargeDialogCss, close, save: () => submit(false),
          compare: () => card._hass.callWS({type:'carrot_ha/journal/charge/compare', entry_id:entryId, payment_id:data.payment_id,
            payload:{actual_krw:amount, billed_charge_kwh:kwh, unit_price_krw:unitPrice}}),
          back: text => { flow.el.remove(); flow = null; dialog.classList.remove('flow-mode'); errorEl.textContent = text; }
        });
        return;
      }
    }
    pending = true;
    for (const el of lockedControls) if (el) el.disabled = true;
    errorEl.textContent = '';
    try {
      if (!deleting) {
        const willSaveFav = $('ccdFavCheck').checked && finalLoc?.name && (finalLoc.address || finalLoc.latitude != null);
        if (willSaveFav) {
          setBtnProgress(saveBtn, 'loading', en ? 'Saving favorite...' : '즐겨찾기 저장 중...', 35);
          try { await card._hass.callWS({type:'carrot_ha/journal/favorite/save', entry_id:entryId, location:finalLoc}); } catch {}
        }
        setBtnProgress(saveBtn, 'loading', en ? 'Saving record...' : '기록 저장 중...', willSaveFav ? 75 : 65);
      } else {
        setBtnProgress(removeBtn, 'loading', en ? 'Removing...' : '삭제 중...', 65);
      }
      await card._hass.callWS({
        type: `carrot_ha/charge_payment/${deleting?'delete':'save'}`,
        entry_id: entryId,
        payment_id: data.payment_id,
        source_event_ids: data.source_event_ids,
        expected_version: data.payment_version,
        ...(!deleting ? {
          actual_cost_krw: amount,
          billed_charge_kwh: kwh,
          unit_price_krw: unitPrice,
          location: finalLoc,
          ...(memoTouched && memoEl.value !== (memoLoaded || '') ? {memo: memoEl.value} : {})
        } : {})
      });
      data.actual_cost_krw = deleting ? null : amount;
      data.effective_cost_krw = deleting ? data.estimated_cost_krw : amount;
      data.cost_source = deleting ? 'estimated' : 'actual';
      if (deleting) {
        delete data.billed_charge_kwh; delete data.configured_unit_price; delete data.location;
      } else {
        if (kwh != null) data.billed_charge_kwh = kwh;
        if (unitPrice != null) { data.unit_price_krw = unitPrice; data.configured_unit_price = unitPrice; }
        data.location = finalLoc;
      }
      data.payment_version++;
      // The dialog stays until the card behind it shows the new value.
      setBtnProgress(activeBtn, 'loading', en ? 'Updating...' : '화면에 반영하는 중...', 90);
      const shown = await refreshChargeCosts(card).then(() => true, () => false);
      setBtnProgress(activeBtn, 'done', deleting ? (en ? 'Removed' : '삭제 완료') : (en ? 'Saved' : '저장 완료'), 100);
      if (!flow) { await new Promise(r => setTimeout(r, 450)); pending = false; close(); }
      if (!shown) { card.error = en ? 'Saved. Refresh to update totals.' : '저장되었습니다. 합계 갱신을 위해 새로고침하세요.'; card.render(); }
    } catch (failure) {
      resetButtons();
      errorEl.textContent = failure?.code === 'conflict'
        ? (en ? 'Record changed. Cancel, refresh and try again.' : '기록이 변경되었습니다. 취소 후 새로고침하고 다시 입력하세요.')
        : (en ? 'Could not save. Your input is preserved; please retry.' : '저장하지 못했습니다. 입력값을 유지했습니다. 다시 시도하세요.');
      if (flow) throw Error(errorEl.textContent);
    } finally {
      pending = false;
      for (const el of lockedControls) if (el) el.disabled = false;
      if (dialog.isConnected && !dialog.classList.contains('is-closing')) resetButtons();
    }
  };
  dialog.querySelector('form').onsubmit = e => { e.preventDefault(); submit(false); };
  removeBtn.onclick = () => submit(true);
  syncLocUI();
  document.body.appendChild(dialog);
  dialog.showModal();globalThis.carrotBack?.dialog(dialog);
  $('ccdFavBox').addEventListener('toggle', e => globalThis.carrotBack?.set(e.target, e.target.open, () => { e.target.open = false; }));
  amountEl.focus();
}

function bindChargeDeletion(card,en) {
  card.shadowRoot.querySelectorAll('[data-charge-record]').forEach(row=>{
    const button=row.querySelector('[data-charge-delete]');
    const reveal=()=>{row.classList.add('charge-swipe-open');button.hidden=false;};
    row.setAttribute('aria-label',en?'Swipe left or use the menu to delete this charge':'왼쪽으로 밀거나 메뉴에서 충전 기록 삭제');
    let origin=null;
    row.onpointerdown=e=>{if(e.target.closest('button, summary, .charge-menu'))return;origin={x:e.clientX,y:e.clientY};row.setPointerCapture(e.pointerId);};
    row.onpointerup=e=>{
      if(!origin)return;
      const dx=e.clientX-origin.x,dy=e.clientY-origin.y;origin=null;
      if(dx < -60 && -dx>Math.abs(dy)*1.5)reveal();
      else if(dx > 40){row.classList.remove('charge-swipe-open');button.hidden=true;}
      // A plain tap on the row opens the charge editor, like tapping a trip row selects it.
      else if(row.classList.contains('o-crow')&&Math.abs(dx)<8&&Math.abs(dy)<8&&!row.classList.contains('charge-swipe-open'))row.querySelector('[data-charge-payment]')?.click();
    };
    row.onpointercancel=()=>{origin=null;};
    row.oncontextmenu=e=>{e.preventDefault();reveal();button.focus({preventScroll:true});};
    row.onkeydown=e=>{if(e.key==='Enter'&&e.target===row&&row.classList.contains('o-crow')){e.preventDefault();row.querySelector('[data-charge-payment]')?.click();return;}if(e.key==='Delete'){e.preventDefault();reveal();button.focus({preventScroll:true});}};
    const menuButton=row.querySelector('[data-charge-menu-delete]');
    if(menuButton)menuButton.onclick=()=>{row.querySelector('.charge-menu').open=false;confirmChargeDeletion(card,card.charges[Number(menuButton.dataset.chargeMenuDelete)],en);};
    button.onclick=()=>confirmChargeDeletion(card,card.charges[Number(button.dataset.chargeDelete)],en);
  });
}
export function confirmChargeDeletion(card,charge,en=false) {
  if(card._chargeDeleteDialog||!charge?.data?.payment_id)return;
  const data=charge.data,dialog=document.createElement('dialog');card._chargeDeleteDialog=dialog;dialog.className='carrot-ov-delete';dialog.dataset.ov=card.dataset?.ov||'base';
  dialog.style.cssText='box-sizing:border-box;width:min(420px,calc(100vw - 32px));border:1px solid #888;border-radius:18px;padding:24px;background:var(--card-background-color,#202528);color:var(--primary-text-color,#eee);font:14px system-ui';
  dialog.innerHTML='<h2></h2><p class="summary"></p><p class="warning"></p><p class="error" role="alert"></p><button class="cancel" type="button"></button> <button class="confirm" type="button"></button>';
  dialog.querySelector('h2').textContent=en?'Permanently delete this charge?':'이 충전 기록을 영구적으로 삭제할까요?';
  dialog.querySelector('.summary').textContent=`${new Date(data.started_at).toLocaleString(en?'en-US':'ko-KR',{timeZone:card._hass.config.time_zone})} · ${data.energy_kwh} kWh`;
  dialog.querySelector('.warning').textContent=en?'This removes the record, payment, charging graph marker and totals. It cannot be restored. A merged record is deleted as a whole. Battery measurements remain.':'충전 기록·입력한 요금·그래프의 충전 표시·합계에서 제거됩니다. 복원이 불가합니다. 병합 기록은 전체가 삭제됩니다. 배터리 잔량 측정값은 유지됩니다.';
  const cancel=dialog.querySelector('.cancel'),confirm=dialog.querySelector('.confirm'),error=dialog.querySelector('.error');
  cancel.textContent=en?'Cancel':'취소';confirm.textContent=en?'Confirm deletion':'삭제 확인';
  let pending=false;
  const close=()=>{if(pending)return;closeAnimated(dialog,()=>{dialog.close();dialog.remove();});card._chargeDeleteDialog=null;};
  cancel.onclick=close;dialog.oncancel=e=>{e.preventDefault();close();};
  confirm.onclick=async()=>{
    if(pending)return;pending=true;cancel.disabled=confirm.disabled=true;confirm.textContent=en?'Deleting...':'삭제 중...';error.textContent='';
    try{
      await card._hass.callWS({type:'carrot_ha/charge_record/delete',entry_id:card.device.entry_id,
        payment_id:data.payment_id,source_event_ids:data.source_event_ids,expected_version:data.payment_version});
      card.charges=card.charges.filter(e=>e.data?.payment_id!==data.payment_id);
      card.saveCache();card.render();confirm.textContent=en?'Updating...':'화면에 반영하는 중...';
      const shown=await refreshChargeCosts(card,true).then(()=>true,()=>false);
      pending=false;close();
      if(!shown){card.error=en?'Deleted. Refresh to update graphs and totals.':'삭제되었습니다. 그래프·합계 갱신을 위해 새로고침하세요.';card.render();}
    }catch(failure){error.textContent=failure?.code==='conflict'?(en?'Record changed. Refresh before deleting.':'기록이 변경되었습니다. 새로고침 후 삭제하세요.'):(en?'Deletion failed. Please retry.':'삭제하지 못했습니다. 다시 시도하세요.');}
    finally{pending=false;cancel.disabled=confirm.disabled=false;if(dialog.isConnected)confirm.textContent=en?'Confirm deletion':'삭제 확인';}
  };
  document.body.appendChild(dialog);dialog.showModal();globalThis.carrotBack?.dialog(dialog);cancel.focus();
}
