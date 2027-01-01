// Stable bootstrap: keep this file small. Deploy screen changes in the runtime.
// The previous screen is kept in the *-classic.js files and opens with ?design=classic.
// HA registers this URL at startup; fetch the current disk version on each mount.
class CarrotJournalPanel extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});}
  connectedCallback(){
    for(const key of ['hass','panel','narrow'])if(Object.prototype.hasOwnProperty.call(this,key)){const value=this[key];delete this[key];this[key]=value;}
    this.mount();
  }
  disconnectedCallback(){this.cleanup?.();this.cleanup=null;this.generation=(this.generation||0)+1;}
  set hass(value){this._hass=value;if(this.card)this.card.hass=value;this.onTheme?.();}
  get hass(){return this._hass;}
  set panel(value){this._panel=value;}
  set narrow(value){this._narrow=value;}
  async mount(){
    if(this.card){this.cleanup?.();this.cleanup=this.startMonitor?.();return;}
    const generation=this.generation=(this.generation||0)+1;
    let mode='';try{mode=new URLSearchParams(location.search).get('design')==='classic'?'':localStorage.getItem('carrot-journal-theme')||'';}catch{}
    const dark=mode==='device'?matchMedia('(prefers-color-scheme: dark)').matches:mode==='light'||mode==='dark'?mode==='dark':this._hass?.themes?.darkMode!==false;
    const splash=`<style>:host{display:block;min-height:100dvh;background:${dark?'#0a0a0b':'#f3f3f1'};color:${dark?'#f3f4f6':'#101114'};font-family:Pretendard,"Noto Sans KR",system-ui,sans-serif}.s{min-height:100dvh;display:grid;place-content:center;justify-items:center;gap:22px;font-size:16px;font-weight:600;letter-spacing:-.02em}.r{width:190px;height:54px;position:relative;overflow:hidden}.r svg{position:absolute;left:50%;bottom:9px;width:64px;margin-left:-32px;fill:none;stroke:#3d84ff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;animation:b .5s ease-in-out infinite alternate}.r i{position:absolute;bottom:4px;left:0;width:200%;height:3px;border-radius:3px;background:repeating-linear-gradient(90deg,currentColor 0 22px,transparent 22px 38px);opacity:.28;animation:m .55s linear infinite}@keyframes m{to{transform:translateX(-38px)}}@keyframes b{to{transform:translateY(-1.5px)}}button{font:inherit;font-size:15px;border:0;border-radius:999px;padding:12px 22px;background:#3d84ff;color:#fff;cursor:pointer}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style><div class="s"><div class="r"><svg viewBox="0 0 64 28" aria-hidden="true"><path d="M19 21h24m10 0h6v-6.500c0-1.800-1.300-3.200-3-3.600l-9-1.900-7.500-5.400A8 8 0 0 0 35 2H22.500a8 8 0 0 0-6.600 3.500L12 11l-5 1.800a4 4 0 0 0-2.600 3.700v3a1.500 1.500 0 0 0 1.500 1.500H9"/><circle cx="14" cy="21" r="4.600"/><circle cx="48" cy="21" r="4.600"/></svg><i></i></div><span role="status">차계부를 펼치고 있어요</span></div>`;
    this.shadowRoot.innerHTML=splash;
    try{
      const response=await fetch('/api/carrot_ha/frontend-version',{cache:'no-store'});
      if(!response.ok)throw new Error('화면 버전을 확인하지 못했어요.');
      const {version}=await response.json();
      if(typeof version!=='string'||!/^\d+\.\d+\.\d+[\w.-]*$/.test(version))throw new Error('화면 버전이 올바르지 않아요.');
      const url=new URL(new URLSearchParams(location.search).get('design')==='classic'?'./carrot-journal-panel-runtime-classic.js':'./carrot-journal-panel-runtime.js',import.meta.url);url.searchParams.set('v',version);
      const {mountJournalPanel}=await import(url.href);
      if(!this.isConnected||generation!==this.generation)return;
      this.cleanup=await mountJournalPanel(this,version);
    }catch(error){
      if(!this.isConnected||generation!==this.generation)return;
      const text=this.shadowRoot.querySelector('.s span');this.shadowRoot.querySelector('.r')?.remove();
      if(text)text.textContent=error.message||'차계부 화면을 불러오지 못했어요.';
      const retry=document.createElement('button');retry.textContent='다시 시도';retry.onclick=()=>this.mount();(this.shadowRoot.querySelector('.s')||this.shadowRoot).append(retry);
    }
  }
}
if(!customElements.get('carrot-journal-panel'))customElements.define('carrot-journal-panel',CarrotJournalPanel);
