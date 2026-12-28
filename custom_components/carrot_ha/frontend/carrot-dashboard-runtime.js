const version=new URL(import.meta.url).searchParams.get('v');
if(!version)throw new Error('Carrot HA: load carrot-dashboard.js, not the runtime directly.');
const moduleURL=name=>{const url=new URL(name,import.meta.url);url.searchParams.set('v',version);return url.href;};
const preloaded=new Set();
function preloadDashboard(filename){
  if(!/^\.\/carrot-dashboard-(ko|ko-classic|en|en-classic)\.js$/.test(filename)||!document.head)return;
  const extra=filename==='./carrot-dashboard-ko.js'||filename==='./carrot-dashboard-en.js'?['./carrot-flow-base-css.js','./carrot-flow-css.js']:[];
  for(const name of ['./carrot-charge-payment.js','./carrot-view-state.js','./carrot-assist-stats.js','./carrot-trip-days.js',...extra]){
    const href=moduleURL(name);if(preloaded.has(href))continue;
    preloaded.add(href);
    const link=document.createElement('link');link.rel='modulepreload';link.href=href;
    document.head.appendChild(link);
  }
}
// The Korean and English dashboards have two designs: the flow design (default) and the previous one,
// kept as carrot-dashboard-ko-classic.js and carrot-dashboard-en-classic.js. A card's `design: classic|flow` fixes it; otherwise the choice made
// in the dashboard settings is remembered per device in this browser.
const CLASSIC={'carrot-dashboard-ko':'./carrot-dashboard-ko-classic.js','carrot-dashboard-en':'./carrot-dashboard-en-classic.js'};
function designFile(tag,filename,config){
  if(!CLASSIC[tag])return filename;
  let design=config?.design;
  if(design!=='classic'&&design!=='flow'){try{design=localStorage.getItem('carrot-dashboard-design-'+(config?.device_id||'default'));}catch{design=null;}}
  return design==='classic'?CLASSIC[tag]:filename;
}
// Register lightweight shells synchronously; load only cards actually mounted.
function lazyCard(tag, filename) {
  if(customElements.get(tag))return;
  customElements.define(tag,class extends HTMLElement {
    static getStubConfig(){return {device_id:''};}
    connectedCallback(){
      this.style.display='block';
      // The design selector in the dashboard settings asks its shell to load the other design.
      if(!this.designListener&&this.addEventListener){this.designListener=event=>{event.stopPropagation();if(!this.card)return;this.card.remove();this.card=null;this.mount();};this.addEventListener('carrot-design-change',this.designListener);}
      this.mount();
    }
    setConfig(config){this.config=config;if(this.card)this.card.setConfig(config);else this.mount();}
    set hass(hass){this._hass=hass;if(this.card)this.card.hass=hass;else this.mount();}
    getCardSize(){return this.card?.getCardSize?.()??8;}
    getGridOptions(){return this.card?.getGridOptions?.()??{columns:36,rows:'auto',min_columns:6};}
    async mount(){
      if(this.loading||this.card||!this.config||!this.isConnected)return;
      this.loading=true;
      const file=designFile(tag,filename,this.config);
      preloadDashboard(file);
      try{
        const {default:Card}=await import(moduleURL(file));
        if(!this.isConnected)return;
        const implementation=tag+(file===CLASSIC[tag]?'-classic':'')+'-implementation';
        if(!customElements.get(implementation))customElements.define(implementation,Card);
        this.card=document.createElement(implementation);
        this.card.setConfig(this.config);
        this.replaceChildren(this.card);
        if(this._hass)this.card.hass=this._hass;
      }catch(error){
        this.textContent='Carrot HA: '+error.message;
      }finally{this.loading=false;}
    }
  });
}
lazyCard('carrot-dashboard-ko','./carrot-dashboard-ko.js');
lazyCard('carrot-dashboard-en','./carrot-dashboard-en.js');
lazyCard('carrot-dashboard-debug-card','./carrot-dashboard-debug.js');
lazyCard('carrot-dashboard-debug','./carrot-dashboard-debug.js');
lazyCard('carrot-debug-dashboard','./carrot-dashboard-debug.js');
lazyCard('carrot-parameter-tuning-card','./carrot-parameter-tuning-card.js');
lazyCard('carrot-params-card','./carrot-params-card.js');
lazyCard('carrot-logs-card','./carrot-logs-card.js');
class LocalizedDashboard extends HTMLElement {
  constructor(){super();}
  connectedCallback(){this.style.display='block';}
  setConfig(config){this.config=config;this.updateLanguage();}
  set hass(hass){this._hass=hass;this.updateLanguage();}
  getCardSize(){return this.card?.getCardSize()??8;}
  getGridOptions(){return {columns:36,rows:'auto',min_columns:6};}
  updateLanguage(){
    if(!this.config)return;
    const requested=this.config.language;
    if((!requested||requested==='auto')&&!this._hass)return;
    const language=(!requested||requested==='auto')?(this._hass?.locale?.language||this._hass?.language||this.lang||navigator.language):requested;
    const lang=String(language).toLowerCase().startsWith('ko')?'ko':'en';
    if(this.lang!==lang){
      this.card?.remove();this.lang=lang;
      this.card=document.createElement('carrot-dashboard-'+lang);
      this.replaceChildren(this.card);
    }
    if(this.appliedConfig!==this.config||this.configuredCard!==this.card){this.card.setConfig(this.config);this.appliedConfig=this.config;this.configuredCard=this.card;}
    if(this._hass)this.card.hass=this._hass;
  }
}
if(!customElements.get('carrot-history-card'))customElements.define('carrot-history-card',LocalizedDashboard);
if(!customElements.get('carrot-dashboard-card'))customElements.define('carrot-dashboard-card',class extends LocalizedDashboard{});
window.customCards=window.customCards||[];
window.customCards.push({type:'carrot-dashboard-card',name:'Carrot HA — MEB',description:'Vehicle, trips, charging and battery history / 차량·주행·충전'});
if (!window.customCards.some(card => card.type === 'carrot-logs-card')) window.customCards.push({type:'carrot-logs-card',name:'Carrot HA — 당근웹 로그',description:'HA에 보관된 최신 주행 로그와 영상 조회'});
window.customCards.push({type:'carrot-dashboard-debug-card',name:'Carrot HA — 실시간 UI 디버깅 대시보드',description:'슬라이더와 토글로 충전/배터리 상태를 실시간 시뮬레이션하는 개발자 디버거 카드'});


if (!window.customCards.some(card => card.type === 'carrot-parameter-tuning-card')) window.customCards.push({type:'carrot-parameter-tuning-card',name:'Carrot HA — 파라미터 설정',description:'차량 파라미터 조회·변경 및 적용 확인'});
