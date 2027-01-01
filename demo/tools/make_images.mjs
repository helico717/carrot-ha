// Makes the README pictures from the demo: node demo/build.mjs && node demo/tools/make_images.mjs [name…]
// Stills are WebP. Moving pictures are animated WebP: each frame keeps only the part that changed.
import fs from 'node:fs'; import path from 'node:path'; import {launch, serve, sleep} from './browser.mjs';
const OUT = 'docs/images/demo', only = process.argv.slice(2), site = await serve('.preview/demo-site'); fs.mkdirSync(OUT, {recursive: true});
const ROOT = `const find=n=>{const r=n.shadowRoot;if(r?.querySelector('[data-tab],#tab0'))return r;for(const e of [...(r?.querySelectorAll('*')||[]),...(n.querySelectorAll?.('*')||[])])if(e.shadowRoot){const k=find(e);if(k)return k}};const R=find(demoCard)||demoCard.shadowRoot;const $=s=>R.querySelector(s);const wait=ms=>new Promise(r=>setTimeout(r,ms));`;
const PHONE = {width: 390, height: 844, mobile: true}, tab = t => `[...R.querySelectorAll('[data-tab="${t}"]')].at(-1).click()`, glide = (y, ms = 900) => `await new Promise(done=>{const a=scrollY,t=performance.now(),f=n=>{const k=Math.min(1,(n-t)/${ms});scrollTo(0,a+(${y}-a)*(k<.5?2*k*k:1-2*(1-k)*(1-k)));k<1?requestAnimationFrame(f):done()};requestAnimationFrame(f)})`;
const ready3d = `R.querySelector('.v3d-ready')`;

// name: {q: page query, size, steps}; a step is a number (wait), a string (code), 'rec'/'stop' or {shot: name}
const phone = (q, steps) => ({q, size: {...PHONE, scale: 2}, steps});
const desk = (q, steps, size = {}) => ({q, size: {width: 1360, height: 850, scale: 1.25, ...size}, steps});
const car = lang => [{until: ready3d}, tab('trips'), 2600, {shot: 'trips'}, tab('parking'), 2300, {shot: 'parking'}, tab('charge'), 2300, {shot: 'charge'}];
const jobs = {
  'car-ko': phone('page=car', car('ko')), 'car-en': phone('page=car&lang=en', car('en')),
  'nvr-ko': phone('page=car', [{until: ready3d}, tab('vehicle'), 3500, {shot: 'nvr'}]), 'nvr-en': phone('page=car&lang=en', [{until: ready3d}, tab('vehicle'), 3500, {shot: 'nvr'}]),
  'journal-phone': phone('page=journal', [`$('#tab1').click()`, 2200, {shot: '1'}, `$('#tab2').click()`, 2200, {shot: '2'}]),
  'car-wide-ko': desk('page=car', [{until: ready3d}, 2000, {shot: ''}]), 'car-wide-ko-light': desk('page=car&theme=light', [{until: ready3d}, 2000, {shot: ''}]),
  'car-wide-en': desk('page=car&lang=en', [{until: ready3d}, 2000, {shot: ''}]), 'car-wide-en-light': desk('page=car&lang=en&theme=light', [{until: ready3d}, 2000, {shot: ''}]),
  'journal-wide': desk('page=journal', [2500, {shot: ''}]), 'journal-wide-light': desk('page=journal&theme=light', [2500, {shot: ''}]),
  'params': desk('page=params', [2500, {shot: ''}]), 'logs': desk('page=logs', [2500, {shot: ''}]), 'terminal': desk('page=terminal', [1500, `[...R.querySelectorAll('button')].find(b=>/연결/.test(b.textContent)&&!/해제/.test(b.textContent))?.click()`, 2500, {shot: ''}]), 'debug': desk('page=debug', [5000, {shot: ''}]),
};
for (const lang of ['ko', 'en']) {
  const l = lang === 'en' ? '&lang=en' : '';
  jobs['tour-' + lang] = {q: 'page=car' + l, size: {...PHONE, scale: 1}, steps: [{until: ready3d}, 1500, 'rec', 900, glide(420), 500, glide(0, 600), 300, tab('trips'), 1900, glide(430), 700, glide(0, 500), 200, tab('parking'), 1800, tab('charge'), 1500, glide(430), 900, glide(0, 500), 200, tab('overview'), 1100, 'stop']};
  jobs['charging-' + lang] = {q: 'page=car&state=dc' + l, size: {...PHONE, height: 560, scale: 1}, steps: [{until: ready3d}, 1800, 'rec', 4200, 'stop']};
}
const FIRST = `(R.querySelector('[data-replay-trip]')||[...R.querySelectorAll('button')].find(b=>/리플레이|Replay/i.test(b.getAttribute('aria-label')||'')))`;
for (const lang of ['ko', 'en']) {
  const l = lang === 'en' ? '&lang=en' : '', drag = (x0, x1, ms) => `{const v=$('#nvrViewport'),b=v.getBoundingClientRect(),at=k=>({bubbles:true,composed:true,pointerId:1,button:0,buttons:1,clientX:b.left+b.width*(${x0}+(${x1}-${x0})*k),clientY:b.top+b.height/2});v.setPointerCapture=()=>{};v.dispatchEvent(new PointerEvent('pointerdown',at(0)));for(let t=performance.now(),k=0;k<1;){await new Promise(r=>requestAnimationFrame(r));k=Math.min(1,(performance.now()-t)/${ms});v.dispatchEvent(new PointerEvent('pointermove',at(k)))}v.dispatchEvent(new PointerEvent('pointerup',at(1)))}`;
  jobs['parking-360-' + lang] = {q: 'page=car' + l, size: {width: 1120, height: 700, scale: 1}, steps: [tab('vehicle'), 2500, `[...R.querySelectorAll('.nvr-view')].at(-1).click()`, 1500, `$('[data-nvr="play-toggle"]').click()`, 900, 'rec', 700, drag(.3, .75, 2200), 400, drag(.75, .25, 2600), 500, 'stop']};
  jobs['replay-' + lang] = {q: 'page=car' + l, size: {width: 1120, height: 700, scale: 1}, steps: [tab('trips'), {until: FIRST}, 800, FIRST + '.click()', 4000, `const P=[...document.body.querySelectorAll('dialog *')].find(e=>e.shadowRoot?.querySelector('#play'));if(!P.playing)P.shadowRoot.querySelector('#play').click()`, 800, {shot: 'still'}, 'rec', 6500, 'stop']};
}
const FLOW = `const fl=r=>{for(const e of r.querySelectorAll('*')){if(e.matches('.save-flow'))return e;if(e.shadowRoot){const x=fl(e.shadowRoot);if(x)return x}}},F=fl(document);`;
for (const lang of ['ko', 'en']) {
  const l = lang === 'en' ? '&lang=en' : '';
  // Paused while the left rear wheel slips, so the picture shows traction control at work.
  jobs['nerd-' + lang] = {q: 'page=car' + l, size: {width: 1600, height: 900, scale: 1}, steps: [tab('trips'), {until: FIRST}, 800, FIRST + '.click()', 4000, `const P=[...document.body.querySelectorAll('dialog *')].find(e=>e.shadowRoot?.querySelector('#play')),q=s=>P.shadowRoot.querySelector(s);if(!P.playing)q('#play').click();q('#nerd').click();await new Promise(r=>setTimeout(r,2500));P.seek(8);await new Promise(r=>{const f=()=>P.sec>=8.9&&P.sec<9.6?r():requestAnimationFrame(f);f()});q('#play').click()`, 1500, {shot: ''}]};
  jobs['compare-' + lang] = phone('page=car' + l, [tab('charge'), 2000, `R.querySelector('[data-charge-payment="'+R.host.charges.findIndex(c=>c.data.payment_id==='pay-demo-02')+'"]').click();await new Promise(r=>setTimeout(r,2500));const A=document.querySelectorAll('.carrot-charge-dialog .ccd-grid input');[A[0].value,A[1].value]=['6,730','23.2'];for(const e of [A[0],A[1]])e.dispatchEvent(new Event('input',{bubbles:true}))`, 300, `document.querySelector('.carrot-charge-dialog form').requestSubmit()`, {until: `(()=>{${FLOW}return F?.querySelector('.sf-status.done')})()`}, 2500, {shot: ''}]);
}
jobs['receipt'] = phone('page=journal', [1500, `const c=document.createElement('canvas');c.width=900;c.height=1300;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,900,1300);x.fillStyle='#111';x.font='44px Malgun Gothic,sans-serif';['새빛주유소','경기 구리시 가온로 24','거래일시 2026-12-23 14:20','유종 경유','단가 1,500','수량 30.000 L','합계금액 45,000원'].forEach((s,i)=>x.fillText(s,70,140+i*120));const f=await new Promise(r=>c.toBlob(r,'image/jpeg',.95)),e=$('#entry');e.value='ice';e.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,1500));const t=new DataTransfer();t.items.add(new File([f],'r.jpg',{type:'image/jpeg'}));const i=$('#receiptAlbumInput');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))`, {until: `R.querySelector('#recordForm').elements.actual_krw?.value`}, 2500, {shot: ''}]);
jobs['tour-journal'] = {q: 'page=journal', size: {...PHONE, scale: 1}, steps: [1800, 'rec', 700, glide(560), 1000, glide(0, 600), 200, `$('#tab1').click()`, 1300, glide(560), 900, glide(0, 500), 200, `$('#tab2').click()`, 1900, `$('#tab3').click()`, 1500, `$('#tab0').click()`, 900, 'stop']};

const pages = {};
async function run(name) {
  const job = jobs[name], chrome = await launch(); // one browser each: a page in a background tab does not draw
  try {
    const page = await chrome.open(site.url + '?bare&' + job.q, job.size); await page.until('window.demoReady'); await sleep(900);
    let frames = null, loop = null; const tool = async () => pages[name] ||= await (async () => { const c = await launch(), p = await c.open('about:blank'); await p.run(ENCODER); return {p, c}; })();
    for (const step of job.steps) {
      if (typeof step === 'number') await sleep(step);
      else if (step === 'rec') { frames = []; console.log(name, 'rec'); page.on['Page.screencastFrame'] = f => { page.send('Page.screencastFrameAck', {sessionId: f.sessionId}); frames?.push([f.metadata.timestamp * 1000, f.data]); }; await page.send('Page.startScreencast', {format: 'png', everyNthFrame: 3}); }
      else if (step === 'stop') { const end = Date.now(); await page.send('Page.stopScreencast'); const {p} = await tool(); let last = -1e9; const keep = frames.filter(f => f[0] - last >= 74 && (last = f[0])); frames = null; await p.run(`window.enc=new Encoder(${job.size.width},${job.size.height},.72)`);
        for (let i = 0; i < keep.length; i++) await p.run(`await enc.add('${keep[i][1]}',${Math.round(Math.min(3000, (keep[i + 1]?.[0] ?? end) - keep[i][0]))})`); save(name, await p.run('return enc.end()'), keep.length + '장'); }
      else if (step.until) await page.until(`(()=>{${ROOT}return ${step.until}})()`, 30000);
      else if (step.shot !== undefined) { const png = (await page.shot('png')).toString('base64'), {p} = await tool(); save(name + (step.shot ? '-' + step.shot : ''), await p.run(`return still('${png}',.86)`)); }
      else await page.run(ROOT + step);
    }
    if (page.errors.length) console.log(name, page.errors.slice(0, 3));
  } catch (e) { console.log(name, '실패', e.message); } finally { await pages[name]?.c.close(); await chrome.close(); }
}
function save(name, b64, note = '') { const data = Buffer.from(b64, 'base64'); fs.writeFileSync(path.join(OUT, name + '.webp'), data); console.log(name, Math.round(data.length / 1024) + 'KB', note); }
const ENCODER = `
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};const load=async d=>createImageBitmap(await(await fetch('data:image/png;base64,'+d)).blob());
const webp=async(c,q)=>new Uint8Array(await(await c.convertToBlob({type:'image/webp',quality:q})).arrayBuffer());
window.still=async(d,q)=>{const i=await load(d),c=new OffscreenCanvas(i.width,i.height);c.getContext('2d').drawImage(i,0,0);return b64(await webp(c,q))};
const u24=(a,o,v)=>{a[o]=v;a[o+1]=v>>8;a[o+2]=v>>16};const chunk=(t,d)=>{const o=new Uint8Array(8+d.length+(d.length&1));for(let i=0;i<4;i++)o[i]=t.charCodeAt(i);new DataView(o.buffer).setUint32(4,d.length,true);o.set(d,8);return o};
window.Encoder=class{constructor(w,h,q){this.w=w;this.h=h;this.q=q;this.out=[];this.c=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})}
 async add(d,ms){const{w,h,c}=this;c.drawImage(await load(d),0,0,w,h);const n=new Uint32Array(c.getImageData(0,0,w,h).data.buffer);let x0=0,y0=0,x1=w,y1=h;
  if(this.p){const p=this.p,far=(a,b)=>Math.abs((a&255)-(b&255))+Math.abs((a>>8&255)-(b>>8&255))+Math.abs((a>>16&255)-(b>>16&255))>9;x0=w;y0=h;x1=0;y1=0;for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++)if(n[i]!==p[i]&&far(n[i],p[i])){if(x<x0)x0=x;if(x>=x1)x1=x+1;if(y<y0)y0=y;y1=y+1}if(x1<=x0){this.out.at(-1).ms+=ms;return}x0&=~1;y0&=~1}
  const s=new OffscreenCanvas(x1-x0,y1-y0);s.getContext('2d').drawImage(c.canvas,-x0,-y0);const f=await webp(s,this.q);let o=12,body=null;while(o<f.length){const z=new DataView(f.buffer).getUint32(o+4,true),t=String.fromCharCode(...f.subarray(o,o+4));if(t==='VP8 '||t==='VP8L')body=f.slice(o,o+8+z+(z&1));o+=8+z+(z&1)}
  this.out.push({x:x0,y:y0,w:x1-x0,h:y1-y0,ms,body});
  // What the viewer sees is the previous picture plus this rectangle.
  if(!this.p)this.p=n;else for(let y=y0;y<y1;y++)this.p.set(n.subarray(y*w+x0,y*w+x1),y*w+x0)}
 end(){const v=new Uint8Array(10);v[0]=2;u24(v,4,this.w-1);u24(v,7,this.h-1);const parts=[chunk('VP8X',v),chunk('ANIM',new Uint8Array(6))];for(const f of this.out){const d=new Uint8Array(16+f.body.length);u24(d,0,f.x/2);u24(d,3,f.y/2);u24(d,6,f.w-1);u24(d,9,f.h-1);u24(d,12,Math.max(20,f.ms));d[15]=2;d.set(f.body,16);parts.push(chunk('ANMF',d))}
  const n=parts.reduce((a,p)=>a+p.length,4),o=new Uint8Array(8+n);o.set([82,73,70,70]);new DataView(o.buffer).setUint32(4,n,true);o.set([87,69,66,80],8);let at=12;for(const p of parts){o.set(p,at);at+=p.length}return b64(o)}};`;
const list = only.length ? Object.keys(jobs).filter(n => only.includes(n)) : Object.keys(jobs), workers = Array.from({length: 4}, async () => { while (list.length) await run(list.shift()); });
await Promise.all(workers); site.close(); process.exit(0);
