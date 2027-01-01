// Pull down at the top of the dashboard to load the page again, as the iOS app does by itself.
// Android only: desktops have a refresh key and iOS would refresh twice. A reload is enough to get new code,
// because every module address carries the version that HA reports for the installed files.
const START=64,MAX=104,BUSY='.map,.mini-map,.vehicle3d,.parking-nvr-host,.hours,.trends-map-wrapper,.jx-pop,input,select,textarea,dialog,[contenteditable]';
export const pullSupported=()=>/Android/i.test(navigator.userAgent)&&matchMedia('(pointer:coarse)').matches;
const up=node=>node.assignedSlot||node.parentNode||node.host;
const atTop=node=>{for(;node;node=up(node))if(node.nodeType===1&&node.scrollTop>0)return false;return !(window.scrollY>0)};
export function enablePull(card){
  if(!pullSupported())return ()=>{};
  let from=null,pull=0,on=false,busy=false,el=null,arc=null,timer=0;
  const show=()=>{
    if(el)return;
    const cs=getComputedStyle(card),c=k=>cs.getPropertyValue(k).trim(),top=Math.max(0,card.getBoundingClientRect().top);
    el=document.createElement('div');el.setAttribute('role','status');el.setAttribute('aria-label',card.pullLabel||'새로고침');
    el.style.cssText=`position:fixed;z-index:9;left:50%;top:${top-46}px;width:40px;height:40px;margin-left:-20px;border-radius:50%;display:grid;place-items:center;pointer-events:none;background:${c('--o-surface-2')||'#181b20'};box-shadow:0 6px 20px rgba(0,0,0,.28);color:${c('--o-muted')||'#8b919a'};--go:${c('--o-accent')||'#2f7bff'}`;
    el.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="8" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 12 12)"/></svg>';
    arc=el.querySelector('circle');document.body.append(el);
  };
  const place=(y,ms=0)=>{el.style.transition=ms?`transform ${ms}ms cubic-bezier(.2,1,.3,1),opacity ${ms}ms`:'none';el.style.transform=`translateY(${y}px)`;el.style.opacity=Math.min(1,y/30)};
  const hide=()=>{if(!el)return;const old=el;place(0,240);el=arc=null;setTimeout(()=>old.remove(),260)};
  const reset=()=>{from=null;on=false;pull=0};
  const start=e=>{
    reset();if(busy||e.touches.length!==1||!atTop(card))return;
    const path=e.composedPath();if(path.some(n=>n.nodeType===1&&n!==card&&n.matches(BUSY)))return;
    if([...card.shadowRoot.querySelectorAll('details[open],dialog[open]')].some(e=>e.checkVisibility())||card.shadowRoot.activeElement?.matches('input,select,textarea'))return;
    // A list that is scrolled inside the card keeps its own gesture.
    if(path.some(n=>n.nodeType===1&&n.scrollTop>0))return;
    from=[e.touches[0].clientX,e.touches[0].clientY];
  };
  const move=e=>{
    if(!from)return;if(e.touches.length!==1){hide();return reset()}
    const dx=e.touches[0].clientX-from[0],dy=e.touches[0].clientY-from[1];
    if(!on){if(Math.abs(dx)<6&&Math.abs(dy)<6)return;if(dy<=0||Math.abs(dx)>dy*.7)return reset();on=true;show()}
    if(e.cancelable)e.preventDefault();
    pull=MAX*(1-Math.exp(-Math.max(0,dy)/130));const k=Math.min(1,pull/START),ready=k===1;
    place(pull);arc.setAttribute('stroke-dasharray',`${k*82} 100`);arc.setAttribute('transform',`rotate(${-90+pull*2.4} 12 12)`);
    if(ready!==(el.dataset.ready==='1')){el.dataset.ready=ready?'1':'';el.style.color=ready?'var(--go)':'';if(!ready)el.style.color=getComputedStyle(card).getPropertyValue('--o-muted');else try{navigator.vibrate?.(8)}catch{}}
  };
  const end=async e=>{
    if(!on){reset();return}const go=e.type==='touchend'&&pull>=START;reset();if(!go)return hide();
    busy=true;place(START,200);arc.setAttribute('stroke-dasharray','62 100');
    const spin=el.firstChild.animate([{transform:'rotate(0)'},{transform:'rotate(360deg)'}],{duration:800,iterations:Infinity});
    // Without a connection a reload would replace a usable screen with an error page.
    let ok=false;const stop=new AbortController();timer=setTimeout(()=>stop.abort(),5000);
    try{ok=(await fetch('/api/carrot_ha/frontend-version',{cache:'no-store',signal:stop.signal})).ok}catch{}
    clearTimeout(timer);
    if(!card.isConnected||!ok){spin.cancel();busy=false;return hide()}
    card.saveViewState?.();setTimeout(()=>{(globalThis.__carrotReload||(()=>location.reload()))()},250);
  };
  card.addEventListener('touchstart',start,{passive:true});card.addEventListener('touchmove',move,{passive:false});
  card.addEventListener('touchend',end);card.addEventListener('touchcancel',end);
  return ()=>{clearTimeout(timer);card.removeEventListener('touchstart',start);card.removeEventListener('touchmove',move);card.removeEventListener('touchend',end);card.removeEventListener('touchcancel',end);el?.remove();el=null;reset();busy=false};
}
