// Comparison shown while the billed amount of a charge is being saved. Used by the vehicle dashboards
// and the vehicle journal; the journal's refuel comparison shares the styles.
const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I={close:svg('<path d="M6 6l12 12M18 6 6 18"/>'),check:svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>'),warn:svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5h.01"/>'),
  bolt:svg('<path d="M13 2 5 13.5h6L10 22l9-12.5h-6z"/>'),road:svg('<path d="M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>'),gauge:svg('<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="m12 13 4-4"/><circle cx="12" cy="13" r="1.3"/>'),
  battery:svg('<rect x="2.5" y="7" width="16.5" height="10" rx="2.5"/><path d="M21.5 10.5v3M6 10v4M9.5 10v4"/>'),car:svg('<path d="M5 16h14v-4l-2-5H7l-2 5z"/><circle cx="8" cy="16.5" r="1.6"/><circle cx="16" cy="16.5" r="1.6"/><path d="M5 12h14"/>')};
const TEXT={
  ko:{fast:'급속',slow:'완속',per:'원/kWh',won:'원',money:v=>v+'원',close:'닫기',prev:'이전',next:'다음',done:'완료',finishing:'저장 마치는 중…',retry:'다시 저장',back:'입력으로 돌아가기',
    saving:'충전 기록을 저장하고 있어요…',saved:'충전 기록을 저장했어요',saveFailed:'충전 기록을 저장하지 못했어요.',compareFailed:'비교 정보를 불러오지 못했어요',none:'아직 비교할 충전 기록이 없어요',
    price:t=>`${t} 충전 단가`,priceOld:t=>`이전 ${t} 충전`,priceNew:'이번 충전',priceSame:t=>`이전 ${t} 충전과<br><em class="same">같은 단가</em>로 충전했어요`,priceDiff:(t,c,v,less)=>`이전 ${t} 충전보다 kWh당<br><em class="${c}">${v}원 ${less?'저렴하게':'비싸게'}</em> 충전했어요`,
    billed:'청구 금액',estimated:'예상 금액',gap:'차이',distance:'주행거리',driven:v=>`이전 충전 이후<br><em class="acc">${v}km</em>를 달렸어요`,period:'기간',days:v=>v?v+'일':'당일',daily:'하루 평균',perKm:'km당 비용',
    economy:'전비',ecoOld:'지난 충전까지',ecoNew:'이번 충전까지',ecoSame:'지난번과<br><em class="same">비슷한 전비</em>로 달렸어요',ecoDiff:(c,v,more)=>`지난번보다 전비가<br><em class="${c}">${v}km/kWh ${more?'좋아졌어요':'낮아졌어요'}</em>`,
    loss:'충전 손실',lost:v=>`충전하면서<br><em class="up">${v}%</em>가 손실됐어요`,lossWon:'손실 금액',billedKwh:'청구 충전량',batteryKwh:'배터리 충전량',lossKwh:'손실',
    day:(y,m,d)=>`${m}월 ${d}일 (${'일월화수목금토'[new Date(y,m-1,d).getDay()]})`},
  en:{fast:'DC',slow:'AC',per:'₩/kWh',won:'',money:v=>v.replace(/^([+−]?)/,'$1₩'),close:'Close',prev:'Back',next:'Next',done:'Done',finishing:'Finishing…',retry:'Save again',back:'Back to the form',
    saving:'Saving the charge…',saved:'Charge saved',saveFailed:'Could not save the charge.',compareFailed:'Could not load the comparison',none:'No earlier charge to compare yet',
    price:t=>`${t} charging price`,priceOld:t=>`Last ${t} charge`,priceNew:'This charge',priceSame:t=>`<em class="same">Same price</em><br>as your last ${t} charge`,priceDiff:(t,c,v,less)=>`<em class="${c}">₩${v} ${less?'cheaper':'more'}</em> per kWh<br>than your last ${t} charge`,
    billed:'Billed',estimated:'Estimated',gap:'Difference',distance:'Distance',driven:v=>`<em class="acc">${v} km</em><br>since your last charge`,period:'Period',days:v=>v?`${v} ${v==='1'?'day':'days'}`:'Same day',daily:'Per day',perKm:'Cost per km',
    economy:'Efficiency',ecoOld:'Previous drive',ecoNew:'This drive',ecoSame:'<em class="same">About the same</em><br>efficiency as before',ecoDiff:(c,v,more)=>`Efficiency<br><em class="${c}">${more?'up':'down'} ${v} km/kWh</em>`,
    loss:'Charging loss',lost:v=>`<em class="up">${v}%</em> was lost<br>while charging`,lossWon:'Cost of the loss',billedKwh:'Billed energy',batteryKwh:'Battery energy',lossKwh:'Loss',
    day:(y,m,d)=>new Date(y,m-1,d).toLocaleDateString('en-US',{month:'short',day:'numeric',weekday:'short'})}
};
function bars({f,won,a,b,va,vb,unit,digits,lower}){
  const lo=Math.min(va,vb),hi=Math.max(va,vb),base=Math.max(0,lo-Math.max((hi-lo)*3,lo*.08)),W=300,H=180,top=50,bw=34,xs=[90,210];
  const y=v=>H-Math.max(10,(v-base)/(hi-base||1)*(H-top)),d=vb-va,dir=Math.abs(d)<(digits?.05:.5)?'same':(lower===(d<0)?'down':'up'),color=dir==='up'?'var(--j-red)':'var(--j-accent)',y1=y(va),y2=y(vb);
  const lab=(l,v)=>`<div><strong>${f(v,digits)}<small>${unit}</small></strong><b>${l[0]}</b>${l[1]||''}</div>`;
  return {dir,html:`<div class="sf-chart"><div class="sf-plot"><span class="sf-delta ${dir}" style="left:50%;top:${(y1+y2)/2/H*100}%">${d>0?'+':d<0?'−':'±'}${f(Math.abs(d),digits)}${won?won:''}</span><svg class="plot" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="rect" x="${xs[0]-bw/2}" y="${y1}" width="${bw}" height="${H-y1}" rx="8" fill="color-mix(in srgb,var(--j-ink) 20%,transparent)"/><rect class="rect" x="${xs[1]-bw/2}" y="${y2}" width="${bw}" height="${H-y2}" rx="8" fill="${color}"/><line class="link" x1="${xs[0]}" y1="${y1}" x2="${xs[1]}" y2="${y2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round" style="--len:${Math.hypot(120,y2-y1).toFixed(1)}"/><circle class="knot" cx="${xs[0]}" cy="${y1}" r="5" fill="var(--j-surface)" stroke="${color}" stroke-width="2.5"/><circle class="knot" cx="${xs[1]}" cy="${y2}" r="5" fill="var(--j-surface)" stroke="${color}" stroke-width="2.5"/></svg></div><div class="sf-labels">${lab(a,va)}${lab(b,vb)}</div></div>`};
}
const stats=list=>`<div class="sf-stats">${list.map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>`;
const positive=v=>Number.isFinite(v)&&v>0;
// Only what was really measured gets a page; a missing value is never shown as zero.
export function comparePages(r){
  const c=r?.current,p=[];if(!c)return p;
  if(positive(r.previous?.unit_price_krw)&&positive(c.unit_price_krw))p.push('price');
  if(positive(r.since?.distance_km))p.push('distance');
  if(positive(r.since?.km_per_kwh)&&positive(r.before?.km_per_kwh))p.push('economy');
  if(positive(c.battery_kwh)&&c.billed_kwh>c.battery_kwh*1.005)p.push('loss');
  return p;
}
export function comparePage(kind,r,en=false){
  const t=TEXT[en?'en':'ko'],c=r.current,type=c.mode==='fast'?t.fast:t.slow;
  const f=(v,d=0)=>Number(v).toLocaleString(en?'en-US':'ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
  const day=s=>{const [y,m,d]=String(s||'').split('-').map(Number);return y&&m&&d?t.day(y,m,d):'';};
  const sign=v=>v>0?'+':v<0?'−':'';
  if(kind==='price'){
    const v=r.previous,old=Math.round(v.unit_price_krw),now=Math.round(c.unit_price_krw),d=now-old;
    const b=bars({f,won:t.won,a:[t.priceOld(type),day(v.date)],b:[t.priceNew,day(c.date)],va:old,vb:now,unit:t.per,digits:0,lower:true}),gap=c.cost_krw-c.estimated_krw;
    return `<p class="sf-kicker">${I.bolt}${t.price(type)}</p><h3 class="sf-title">${d?t.priceDiff(type,b.dir,f(Math.abs(d)),d<0):t.priceSame(type)}</h3>${b.html}${positive(c.estimated_krw)?stats([[t.billed,t.money(f(c.cost_krw))],[t.estimated,t.money(f(c.estimated_krw))],[t.gap,t.money(sign(gap)+f(Math.abs(gap)))]]):''}`;
  }
  if(kind==='distance'){
    const s=r.since,n=Math.max(s.days||0,1),known=positive(s.odometer_km)&&positive(c.odometer_km);
    // The price is per billed kWh and the efficiency per battery kWh, so the charging loss belongs in between.
    const price=positive(c.battery_kwh)&&c.billed_kwh>c.battery_kwh?c.unit_price_krw*c.billed_kwh/c.battery_kwh:c.unit_price_krw;
    const end=(odo,date)=>`<div>${known?`<b>${f(odo)}km</b>`:''}${day(date)}</div>`;
    return `<p class="sf-kicker">${I.road}${t.distance}</p><h3 class="sf-title">${t.driven(f(s.distance_km))}</h3><div class="sf-track"><div class="sf-road"><span class="fill"></span><span class="start"></span><span class="car">${I.car}</span></div><div class="sf-ends">${end(s.odometer_km,s.date)}${end(c.odometer_km,c.date)}</div></div>${stats([[t.period,t.days(s.days?f(n):'')],[t.daily,f(s.distance_km/n)+'km'],[t.perKm,positive(s.km_per_kwh)&&positive(price)?t.money(f(price/s.km_per_kwh)):'—']])}`;
  }
  if(kind==='economy'){
    const a=Math.round(r.before.km_per_kwh*10)/10,v=Math.round(r.since.km_per_kwh*10)/10,d=v-a,b=bars({f,a:[t.ecoOld],b:[t.ecoNew],va:a,vb:v,unit:'km/kWh',digits:1,lower:false});
    return `<p class="sf-kicker">${I.gauge}${t.economy}</p><h3 class="sf-title">${b.dir==='same'?t.ecoSame:t.ecoDiff(b.dir,f(Math.abs(d),1),d>0)}</h3>${b.html}`;
  }
  const lost=c.billed_kwh-c.battery_kwh,rate=lost/c.billed_kwh*100;
  return `<p class="sf-kicker">${I.bolt}${t.loss}</p><h3 class="sf-title">${t.lost(f(rate,1))}</h3><div class="sf-split"><div class="all"><span>${t.billedKwh}</span><b>${f(c.billed_kwh,1)}kWh</b></div><div class="bar"><i class="ok" style="flex:${c.battery_kwh}"></i><i class="bad" style="flex:${lost}"></i></div><div class="parts"><div class="ok"><span>${t.batteryKwh}</span><b>${f(c.battery_kwh,1)}kWh</b></div><div class="bad"><span>${t.lossKwh}</span><b>${f(lost,1)}kWh</b></div></div></div>${positive(c.unit_price_krw)?`<div class="sf-stats one"><div>${t.lossWon}<b>${t.money(f(lost*c.unit_price_krw))}</b></div></div>`:''}`;
}
// `host` is the open dialog. Saving and comparing start together; the screen cannot be closed before the save ends.
export function openChargeCompare({host,en=false,css='',compare,save,close,back}){
  const t=TEXT[en?'en':'ko'],el=document.createElement('section');el.className='save-flow';el.setAttribute('aria-live','polite');
  el.innerHTML=`${css?`<style>${css}</style>`:''}<div class="sf-top"><span class="sf-status"></span><button type="button" class="sf-close" data-flow="close" aria-label="${t.close}" hidden>${I.close}</button></div><div class="sf-steps-slot"></div><div class="sf-body"></div><div class="sf-foot"></div>`;
  const s={el,i:0,list:[],loading:true,state:'saving',error:''},q=c=>el.querySelector(c);
  const chrome=()=>{const last=s.i>=s.list.length-1,st=q('.sf-status');st.className='sf-status'+(s.state==='done'?' done':s.state==='error'?' error':'');
    st.innerHTML=s.state==='saving'?'<span class="sf-spin"></span>'+t.saving:s.state==='done'?I.check+t.saved:I.warn+'<span></span>';if(s.state==='error')st.lastChild.textContent=s.error;
    q('.sf-close').hidden=s.state!=='done';
    q('.sf-foot').innerHTML=s.state==='error'?`<button type="button" class="prev" data-flow="back">${t.back}</button><button type="button" class="retry" data-flow="retry">${t.retry}</button>`:`${s.i>0?`<button type="button" class="prev" data-flow="prev">${t.prev}</button>`:''}${last?`<button type="button" class="next" data-flow="close" ${s.state!=='done'?'disabled':''}>${s.state==='done'?t.done:t.finishing}</button>`:`<button type="button" class="next" data-flow="next">${t.next}</button>`}`;};
  const body=()=>{const n=s.list.length;q('.sf-steps-slot').innerHTML=n>1?`<div class="sf-steps">${s.list.map((_,i)=>`<i class="${i<=s.i?'on':''}${i===s.i?' cur':''}"></i>`).join('')}</div>`:'';
    q('.sf-body').innerHTML=`<div class="sf-page">${s.loading?'<div class="sf-empty"><span class="sf-spin" style="width:22px;height:22px;margin:0 auto"></span></div>':n?comparePage(s.list[s.i],s.result,en):`<div class="sf-empty"><span class="ico">${I.bolt}</span><h3 class="sf-title">${s.failed?t.compareFailed:t.none}</h3></div>`}</div>`;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{el.querySelectorAll('.sf-chart,.sf-split').forEach(c=>c.classList.add('show'));if(q('.sf-road .fill')){q('.sf-road .fill').style.width='100%';q('.sf-road .car').style.left='100%';}}));};
  const run=async()=>{s.state='saving';chrome();try{await save();s.state='done';}catch(e){s.state='error';s.error=e?.message||t.saveFailed;}if(el.isConnected)chrome();};
  el.addEventListener('click',e=>{const a=e.target.closest('[data-flow]')?.dataset.flow;if(a==='next')s.i++;else if(a==='prev')s.i--;else if(a==='close'){if(s.state==='done')close();return;}else if(a==='retry'){run();return;}else if(a==='back'){back(s.error);return;}else return;body();chrome();});
  host.append(el);body();chrome();
  Promise.resolve().then(compare).then(r=>{s.result=r;s.list=comparePages(r);},()=>{s.failed=true;}).then(()=>{s.loading=false;if(el.isConnected){body();chrome();}});
  run();return s;
}
export const flowCss=String.raw`
.save-flow{display:flex;flex-direction:column;flex:1;min-height:0;box-sizing:border-box;color:var(--j-ink)}
.sf-top{position:relative;display:flex;align-items:center;justify-content:center;min-height:40px;padding:14px 56px 0}
.sf-status{transition:color .25s,background-color .25s,border-color .25s;display:inline-flex;align-items:center;gap:7px;min-height:28px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:650;color:var(--j-sub);background:color-mix(in srgb,var(--j-ink) 5%,transparent);border:1px solid var(--j-border);max-width:100%;box-sizing:border-box;white-space:nowrap}
.sf-status svg{width:14px;height:14px;flex:none}
.sf-status.done{color:var(--j-accent);border-color:color-mix(in srgb,var(--j-accent) 35%,transparent);background:color-mix(in srgb,var(--j-accent) 8%,transparent)}
.sf-status.error{color:var(--j-red);border-color:color-mix(in srgb,var(--j-red) 40%,transparent);background:color-mix(in srgb,var(--j-red) 8%,transparent);white-space:normal}
.sf-spin{width:12px;height:12px;border-radius:50%;border:2px solid color-mix(in srgb,var(--j-sub) 30%,transparent);border-top-color:var(--j-sub);animation:sfSpin .8s linear infinite;flex:none}
@keyframes sfSpin{to{transform:rotate(360deg)}}
.save-flow button.sf-close{position:absolute;top:12px;right:14px;box-sizing:border-box;width:36px;min-width:36px;max-width:36px;height:36px;min-height:36px;padding:0;margin:0;border-radius:50%;border:0;background:transparent;color:var(--j-sub);display:grid;place-items:center;cursor:pointer;line-height:0;transition:background .15s,color .15s,opacity .2s}
.save-flow button.sf-close svg{width:20px;height:20px;stroke-width:2.2}
.save-flow button.sf-close:hover{background:color-mix(in srgb,var(--j-ink) 8%,transparent);color:var(--j-ink)}
.save-flow button.sf-close:focus-visible{outline:2px solid var(--j-accent);outline-offset:2px}
.save-flow button.sf-close[hidden]{display:grid;visibility:hidden;opacity:0}
.sf-steps{display:flex;justify-content:center;gap:6px;padding:14px 0 0}
.sf-steps i{width:22px;height:4px;border-radius:4px;background:var(--j-raised);transition:background .2s,width .2s}
.sf-steps i.on{background:var(--j-accent)}
.sf-steps i.cur{width:34px}
.sf-body{flex:1;overflow:hidden auto;padding:8px 24px;display:flex;flex-direction:column}
.sf-page{margin:auto 0;width:100%;text-align:center;animation:sfIn .32s ease both}
@keyframes sfIn{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
.sf-kicker{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:var(--j-sub);margin:0 0 10px}
.sf-kicker svg{width:16px;height:16px;color:var(--j-accent)}
.sf-title{font-size:23px;line-height:1.38;font-weight:800;margin:0 0 22px;letter-spacing:-.01em}
.sf-title em{font-style:normal}
.sf-title .up{color:var(--j-red)}.sf-title .down{color:var(--j-accent)}.sf-title .same{color:var(--j-ink)}
.sf-sub{font-size:13.5px;color:var(--j-sub);margin:-12px 0 22px;line-height:1.5}
.sf-chart{position:relative;max-width:340px;margin:0 auto;background:var(--j-surface);border:1px solid var(--j-border);border-radius:18px;padding:16px 12px 12px;overflow:hidden}
.sf-chart svg.plot{display:block;width:100%;height:auto;overflow:visible}
.sf-chart .rect{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(0);transition:transform .7s cubic-bezier(.2,.8,.2,1)}
.sf-chart .link{stroke-dasharray:var(--len);stroke-dashoffset:var(--len);transition:stroke-dashoffset .5s .65s ease-out}
.sf-chart .knot,.sf-chart .vtxt{opacity:0;transition:opacity .3s .6s}
.sf-chart.show .rect{transform:none}.sf-chart.show .link{stroke-dashoffset:0}.sf-chart.show .knot,.sf-chart.show .vtxt{opacity:1}
.sf-chart .vtxt{font-size:15px;font-weight:800;fill:var(--j-ink)}
.sf-chart .vtxt tspan.u{font-size:10.5px;font-weight:600;fill:var(--j-sub)}
.sf-labels{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--j-border);margin:0 -12px;padding:10px 12px 0;font-size:11.5px;color:var(--j-sub);line-height:1.45}
.sf-labels strong{display:block;color:var(--j-ink);font-size:17px;font-weight:800;margin-bottom:2px}.sf-labels strong small{font-size:11px;font-weight:600;color:var(--j-sub);margin-left:2px}.sf-labels b{display:block;color:var(--j-sub);font-size:12.5px;font-weight:650}
.sf-plot{position:relative}
.sf-delta{position:absolute;z-index:1;transform:translate(-50%,calc(-100% - 12px));display:inline-flex;align-items:center;font-size:12.5px;font-weight:800;padding:4px 10px;border-radius:999px;background:var(--j-raised);border:1px solid var(--j-border);white-space:nowrap;opacity:0;transition:opacity .3s 1s}
.sf-chart.show .sf-delta{opacity:1}
.sf-delta.down{color:var(--j-accent)}.sf-delta.up{color:var(--j-red)}.sf-delta.same{color:var(--j-sub)}
.sf-note{display:inline-flex;gap:7px;align-items:flex-start;margin:18px auto 0;max-width:340px;font-size:12.5px;color:var(--j-sub);line-height:1.5;text-align:left}
.sf-note svg{width:15px;height:15px;flex:none;margin-top:1px}
.sf-track{max-width:340px;margin:0 auto;background:var(--j-surface);border:1px solid var(--j-border);border-radius:18px;padding:26px 20px 16px;overflow:hidden}
.sf-road{position:relative;height:36px;margin:0 16px 14px}
.sf-road::before{content:"";position:absolute;left:0;right:0;top:16px;height:4px;border-radius:4px;background:var(--j-raised)}
.sf-road .fill{position:absolute;left:0;top:16px;height:4px;border-radius:4px;background:var(--j-accent);width:0;transition:width 1s cubic-bezier(.2,.8,.2,1)}
.sf-road .start{position:absolute;left:0;top:11px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--j-surface);border:3px solid var(--j-sub);box-sizing:border-box}
.sf-road .car{position:absolute;left:0;top:0;width:36px;height:36px;margin-left:-18px;border-radius:50%;background:var(--j-accent);color:var(--j-on);display:grid;place-items:center;box-shadow:0 0 0 5px var(--j-surface);transition:left 1s cubic-bezier(.2,.8,.2,1)}
.sf-road .car svg{width:20px;height:20px}
.sf-ends{display:flex;justify-content:space-between;font-size:12px;color:var(--j-sub);gap:10px}
.sf-ends b{display:block;color:var(--j-ink);font-size:13.5px}
.sf-ends div:first-child{text-align:left}.sf-ends div:last-child{text-align:right}
.sf-stats{display:grid;grid-template-columns:repeat(3,1fr);max-width:340px;margin:12px auto 0;background:var(--j-surface);border:1px solid var(--j-border);border-radius:14px;overflow:hidden}
.sf-stats div{padding:11px 6px;font-size:11.5px;color:var(--j-sub);min-width:0}
.sf-stats div+div{border-left:1px solid var(--j-border)}
.sf-stats b{display:block;color:var(--j-ink);font-size:15px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sf-empty .ico{width:64px;height:64px;border-radius:20px;display:grid;place-items:center;background:color-mix(in srgb,var(--j-accent) 10%,transparent);color:var(--j-accent);margin:0 auto 16px}
.sf-empty .ico svg{width:30px;height:30px}
.sf-empty .sf-sub{margin:-12px 0 0}
.sf-foot{display:flex;gap:8px;padding:12px 18px calc(16px + env(safe-area-inset-bottom,0px));background:var(--j-bg)}
.sf-foot button{min-height:48px;border-radius:14px;font-size:15px;font-weight:750;cursor:pointer;border:0}
.sf-foot .prev{flex:0 0 auto;padding:0 20px;background:color-mix(in srgb,var(--j-ink) 7%,transparent);color:var(--j-ink);border:1px solid color-mix(in srgb,var(--j-ink) 12%,transparent)}
.sf-foot .next{flex:1;background:var(--j-accent);color:var(--j-on)}
.sf-foot .next:disabled{background:var(--j-raised);color:var(--j-sub);cursor:default}
.sf-foot .retry{flex:1;background:var(--j-red);color:var(--j-on)}
.sf-chart,.sf-track,.sf-stats{border:0;border-radius:24px;background:color-mix(in srgb,var(--j-ink) 5%,transparent)}.sf-status{border:0;min-height:34px;padding:0 15px;font-size:13.5px}.sf-title{font-size:26px;font-weight:700;letter-spacing:-.04em}.sf-title .up,.sf-delta.up{color:var(--j-red)}.sf-title .down,.sf-delta.down{color:var(--j-good)}.sf-foot{background:transparent}.sf-foot button{border:0;border-radius:999px;min-height:54px;font-size:16px}.sf-foot .retry{background:var(--j-red);color:#fff}.sf-delta,.sf-labels{border:0}.sf-steps i{width:8px;height:8px}.sf-steps i.cur{width:26px}
.sf-stats.one{grid-template-columns:1fr}
.sf-stats.one div{display:flex;justify-content:space-between;align-items:center;padding:15px 20px;font-size:12.5px}
.sf-stats.one b{margin:0;font-size:17px}
.sf-empty>.sf-spin{display:block}
.sf-title .acc{color:var(--j-accent)}
.sf-split,.sf-split{padding:22px 20px}
.sf-split span{font-size:12.5px;color:var(--j-sub)}
.sf-split b{font-size:17px;font-weight:800;color:var(--j-ink);font-variant-numeric:tabular-nums}
.sf-split .all{display:flex;justify-content:space-between;align-items:baseline}
.sf-split .bar{display:flex;gap:4px;height:44px;margin:12px 0 14px;clip-path:inset(0 100% 0 0 round 12px);transition:clip-path .9s cubic-bezier(.2,.8,.2,1)}
.sf-split.show .bar{clip-path:inset(0 0 0 0 round 12px)}
.sf-split .bar i{min-width:6px;border-radius:4px}
.sf-split i.ok{background:var(--j-accent)}
.sf-split i.bad{background:var(--j-red)}
.sf-split .parts{display:flex;justify-content:space-between}
.sf-split .parts>div{display:grid;gap:2px;text-align:left}
.sf-split .parts>.bad{text-align:right}
.sf-split .parts span::before{content:"";display:inline-block;width:8px;height:8px;margin-right:6px;border-radius:50%;background:var(--j-accent)}
.sf-split .parts .bad span::before{background:var(--j-red)}
@media(prefers-reduced-motion:reduce){.sf-split .bar,}
@media (prefers-reduced-motion:reduce){.sf-page{animation:none}.sf-chart .sf-delta,.sf-chart .rect,.sf-chart .link,.sf-chart .knot,.sf-chart .vtxt,.sf-road .fill,.sf-road .car{transition:none}.sf-spin{animation-duration:2s}}
`;
// The dashboards' charge dialog hangs on document.body, so the journal's colour names are filled in from its own.
export const chargeDialogCss=`.carrot-charge-dialog.flow-mode{--j-bg:var(--d-bg);--j-surface:var(--d-surface);--j-raised:var(--d-raised);--j-border:var(--d-border);--j-ink:var(--d-ink);--j-sub:var(--d-muted);--j-accent:var(--d-blue);--j-good:var(--d-blue);--j-on:#fff;--j-red:var(--d-red);width:min(520px,calc(100vw - 24px));height:min(660px,calc(100dvh - 32px));padding:0;overflow:hidden}
.carrot-charge-dialog.flow-mode[open]{display:flex;flex-direction:column}
.carrot-charge-dialog.flow-mode>.ccd-form{display:none}
${flowCss}`;
