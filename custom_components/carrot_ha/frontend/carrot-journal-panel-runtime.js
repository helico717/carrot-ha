const version=new URL(import.meta.url).searchParams.get('v');
const moduleURL=name=>{const url=new URL(name,import.meta.url);url.searchParams.set('v',version);return url.href;};
const {VehicleJournal}=await import(moduleURL('./carrot-vehicle-journal.js'));
// Temporary debugging UI: remove monitor/apply/view storage after user validation.
// Keep the stable bootstrap and versioned runtime/dependencies.
const viewKey='carrot-journal-update-view';
function ancestors(card){const nodes=[];for(let node=card;node;node=node.assignedSlot||node.parentNode||node.host)if(node.nodeType===1)nodes.push(node);return nodes;}
export async function mountJournalPanel(panel,loadedVersion){
  panel.shadowRoot.innerHTML='<style>:host{display:block;min-height:100vh;min-height:calc(100dvh - var(--safe-area-inset-top,env(safe-area-inset-top,0px)));margin-bottom:calc(-1 * var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)));--bg:#0a0a0b;--ink:#f3f4f6;--sub:#9096a0;--fill:#1a1b1f;--ac:#3d84ff;background:var(--bg);color:var(--ink);font-family:Pretendard,"Noto Sans KR",Inter,system-ui,sans-serif;transition:background-color .3s}:host([data-theme="light"]){--bg:#f3f3f1;--ink:#101114;--sub:#666c76;--fill:#fff;--ac:#1f6bf0}header{display:flex;align-items:center;gap:12px;max-width:1480px;margin:0 auto;padding:22px 36px 0;box-sizing:border-box}header h2{font-size:22px;font-weight:700;margin:0;white-space:nowrap;letter-spacing:-.03em}button{font:inherit;font-size:14px;font-weight:600;color:inherit;background:transparent;border:0;border-radius:999px;min-height:40px;cursor:pointer;transition:background-color .2s,transform .2s cubic-bezier(.3,1.4,.5,1)}button:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}button:active{transform:scale(.96)}button:focus-visible{outline:2px solid var(--ac);outline-offset:2px}svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}[hidden]{display:none!important}#menu{width:40px;padding:0;display:inline-grid;place-items:center;margin-left:-10px}#settings{margin-left:auto;padding:0 16px 0 12px;display:inline-flex;align-items:center;gap:8px;background:var(--fill)}#update{display:flex;align-items:center;gap:12px;position:sticky;top:10px;z-index:10;width:fit-content;max-width:calc(100% - 32px);margin:12px auto 0;padding:8px 8px 8px 18px;border-radius:999px;background:var(--fill);box-shadow:0 12px 32px rgba(0,0,0,.22);font-size:14px;box-sizing:border-box;animation:in .4s cubic-bezier(.2,1,.3,1)}#apply{background:var(--ac);color:#fff;padding:0 16px;white-space:nowrap}@keyframes in{from{opacity:0;transform:translateY(-12px)}}main{width:100%;box-sizing:border-box;margin:0}@media(max-width:600px){header{padding:12px 16px 0}header h2{font-size:20px}}:host([data-fit]) header{zoom:var(--z,1);max-width:1600px;padding:14px 36px 0}:host([data-fit=short]) header{padding:6px 24px 0}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style><header><button id="menu" type="button" aria-label="HA 메뉴 열기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button><h2>차계부</h2><button id="settings" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/></svg>설정</button></header><div id="update" hidden role="status"><span>새 화면 버전이 있어요. </span><button id="apply" type="button">새 화면 버전 적용</button><span id="updateMessage"></span></div><main></main>';
  // A distinct class/tag prevents a previously loaded Lovelace card definition
  // from winning registration of this version in the current document.
  const tag='carrot-journal-screen-'+loadedVersion.replace(/[^a-z0-9]/gi,'-').toLowerCase();
  if(!customElements.get(tag))customElements.define(tag,class extends VehicleJournal{});
  const card=panel.card=document.createElement(tag);card.setConfig({panel:true});
  let saved;
  try{saved=JSON.parse(sessionStorage.getItem(viewKey)||'null');sessionStorage.removeItem(viewKey);}catch{}
  if(saved&&Date.now()-saved.time<120000&&saved.path===location.pathname){
    if(['month','year'].includes(saved.scope))card.setScope(saved.scope);
    if(typeof saved.month==='string'&&card.$('month')){card.$('month').value=saved.month;}
    if(typeof saved.entry==='string')card.entry=saved.entry;
    if(Number.isInteger(saved.offset)&&saved.offset>=0)card.offset=saved.offset;
    if(Number.isInteger(saved.tab)&&saved.tab>=0&&saved.tab<4)card.selectTab(saved.tab);
    if(['distance_km','drive_energy_kwh','battery_charge_kwh','drive_soc_used_pp','charge_effective_krw','efficiency'].includes(saved.metric)){card.metric=saved.metric;if(card.$('metric'))card.$('metric').value=saved.metric;}
    if(['day','week','month'].includes(saved.period)){card.period=saved.period;if(card.$('period'))card.$('period').value=saved.period;}
    if(['charging','maintenance','washing','tuning','other'].includes(saved.comparisonCategory))card.comparisonCategory=saved.comparisonCategory;
    const restore=()=>{card.removeEventListener('journal-rendered',restore);requestAnimationFrame(()=>requestAnimationFrame(()=>{
      ancestors(card).forEach((node,i)=>{const position=saved.scroll?.[i];if(position){node.scrollLeft=position[0];node.scrollTop=position[1];}});
      for(const [id,x,y] of saved.inside||[]){const node=card.$(id);if(node){node.scrollLeft=x;node.scrollTop=y;}}
    }));};card.addEventListener('journal-rendered',restore);
  }
  panel.shadowRoot.querySelector('main').append(card);if(panel._hass)card.hass=panel._hass;panel.onTheme=()=>panel.dataset.theme=card.dataset.theme||'dark';card.addEventListener('journal-theme',panel.onTheme);panel.onTheme();
  panel.shadowRoot.getElementById('settings').onclick=()=>card.openVehicleManagement();
  panel.shadowRoot.getElementById('menu').onclick=()=>panel.dispatchEvent(new CustomEvent('hass-toggle-menu',{bubbles:true,composed:true}));
  panel.shadowRoot.getElementById('apply').onclick=()=>{
    // Closing a dialog does not necessarily discard the entered draft or photos.
    if(card.hasPendingInput()){
      panel.shadowRoot.getElementById('updateMessage').textContent=' 작성 중인 기록·사진 또는 비교 기준을 먼저 저장하거나 취소해 주세요.';return;
    }
    const view={path:location.pathname,time:Date.now(),scope:card.scope,month:card.$('month')?.value,entry:card.entry,tab:card.tab,offset:card.offset,metric:card.metric,period:card.period,comparisonCategory:card.comparisonCategory,
      scroll:ancestors(card).map(node=>[node.scrollLeft,node.scrollTop]),inside:[...card.shadowRoot.querySelectorAll('[id]')].filter(node=>node.scrollLeft||node.scrollTop).map(node=>[node.id,node.scrollLeft,node.scrollTop])};
    try{sessionStorage.setItem(viewKey,JSON.stringify(view));}catch{panel.shadowRoot.getElementById('updateMessage').textContent=' 화면 위치를 보존하지 못했어요. 브라우저 저장 공간을 확인해 주세요.';return;}
    location.reload();
  };
  let pending=false;
  const check=async()=>{
    if(document.hidden||!panel.isConnected||pending)return;pending=true;
    try{const response=await fetch('/api/carrot_ha/frontend-version',{cache:'no-store'});if(response.ok){const result=await response.json();if(panel.isConnected&&!document.hidden&&typeof result.version==='string'&&result.version!==loadedVersion)panel.shadowRoot.getElementById('update').hidden=false;}}
    catch{/* Keep the usable local screen on transient network failure. */}finally{pending=false;}
  };
  panel.startMonitor=()=>{const timer=setInterval(check,60000);const visible=()=>{if(!document.hidden)check();};document.addEventListener('visibilitychange',visible);check();return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible);};};
  return panel.startMonitor();
}
