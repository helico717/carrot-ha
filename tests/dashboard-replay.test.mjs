import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const F=new URL('../custom_components/carrot_ha/frontend/',import.meta.url),read=n=>readFileSync(new URL(n,F),'utf8');
globalThis.HTMLElement=class{};globalThis.customElements={get(){},define(){}};
const {EN,CarrotReplay,NerdReplay,alerts,demand,brakeTint,brakeAhead,sideCars,opSpans}=await import(new URL('carrot-replay.js',F));

test('each drive has a play button that opens its own replay page, with no menu entry',()=>{
  for(const lang of ['ko','en']){
    const s=read(`carrot-dashboard-${lang}.js`);
    assert.ok(!s.includes('replay-host'));
    assert.ok(s.includes('this._replayModule?.hasReplay(this,ed)?`<button type="button" class="o-play" data-replay-trip="${i}"'));
    assert.ok(s.includes(`e.stopPropagation();this._replayModule?.openReplay(this,'${lang}',this.device.entry_id,`));
    assert.ok(s.includes("if(this.tab==='trips')this.mountReplay();"));
    assert.ok(!/OV_TABS=[^\n]*(리플레이|Replay)/.test(s));
    assert.ok(s.includes('this._closeReplay?.()'));
  }
});
test('a lane change shows one readable message and not the one-frame wrong side',()=>{
  const row=(t,text)=>{const r=[t];r[17]=text?{alertText1:text,alertText2:''}:{alertText1:''};return r},H=[];
  for(let n=0;n<200;n++){const t=n/20;H.push(row(t,t===1?'우측 차선이 안전한지 확인하세요':t>1&&t<=7?'차선을 변경합니다':t>=8&&t<8.5?'짧은 알림':''))}
  const A=alerts(H);assert.deepEqual(A.map(a=>a.text),['차선을 변경합니다','짧은 알림']);
  assert.ok(A[0].to-A[0].from>5.9);assert.equal(A[1].to-A[1].from,2);
});
test('gauges glide to the new value and then stop repainting',()=>{
  const r=Object.create(CarrotReplay.prototype);r.k=.5;assert.equal(r.ease('a',1),.5);assert.ok(r.dirty);
  for(let i=0;i<20;i++)r.ease('a',1);r.dirty=false;assert.equal(r.ease('a',1),1);assert.equal(r.dirty,false);
  r.still=true;assert.equal(r.ease('a',.2),.2);
});
test('every Korean text of the replay has English',()=>{
  const s=read('carrot-replay.js'),code=s.slice(s.indexOf('export class'));
  for(const [,x] of code.matchAll(/this\.t\('([^']+)'\)/g))assert.ok(x in EN,x);
});
test('position maps to the right minute, also across a missing one',()=>{
  const r=Object.create(CarrotReplay.prototype);r.trip={parts:[{off:0,started_ms:0},{off:60,started_ms:60000},{off:120,started_ms:300000}]};
  assert.deepEqual([0,59.9,60,119,121].map(s=>r.part(s)),[0,0,1,1,2]);
  r.minute=2;r.sec=130;assert.equal(r.wall(),310000);
});
test('ten second efficiency uses distance and energy and shows regeneration',()=>{
  const make=kw=>{const r=Object.create(CarrotReplay.prototype),rows=Array.from({length:300},(_,i)=>[i/5,kw]);r.trip={parts:[{name:'a',started_ms:0,duration_s:60,route:Array.from({length:60},(_,t)=>[t,0,0,60])}]};r.minute=0;r.cache=new Map([['a',{pt:{rows}}]]);r.data=()=>r.cache.get('a');return r};
  assert.ok(Math.abs(make(12).efficiency(30)-5)<1e-9);assert.equal(make(-5).efficiency(30),'regen');assert.equal(make(12).efficiency(3),null);
});
test('missing minutes break the driven line and are counted',()=>{
  const r=Object.create(CarrotReplay.prototype),p=n=>({name:'a--'+n,started_ms:n*60000,duration_s:60,route:[[0,37+n,127,30],[59,37.5+n,127,30]]});
  r.trip={parts:[p(0),p(1),p(9)]};assert.equal(r.missing(),7);assert.deepEqual(r.lines().map(l=>l.length),[4,2]);
  r.trip={parts:[p(0),p(1),p(2)]};assert.equal(r.missing(),0);assert.equal(r.lines().length,1);
});

test('vehicles beside us: steady tracks only, standing and far ones left out',()=>{
  const at=(t,side,kph=36)=>{const r=Array(18).fill(null);r[0]=t;r[1]=kph;r[17]=side?{side}:{};return r},T=(a,b)=>Array.from({length:Math.round((b-a)*20)+1},(_,i)=>+(a+i*.05).toFixed(2));
  assert.deepEqual(sideCars(T(0,2).map(t=>at(t))),[]); // recorded before the lanes were kept
  const run=(from,to,row)=>sideCars(T(0,4).map(t=>at(t,t>=from&&t<=to?[row]:[])));
  const [a]=run(1,3,[-1,5,20,3,2]);assert.deepEqual([a[0][0],a.at(-1)[0],Math.round(a[0][3])],[1,3,43]);
  assert.equal(run(1,1.3,[-1,5,20,3,2]).length,0);   // too brief
  assert.equal(run(1,3,[1,5,20,-3,-10]).length,0);   // standing
  assert.equal(run(1,3,[1,5,75,-3,0]).length,0);     // too far to tell the lane
  const gap=lost=>sideCars(T(0,4).map(t=>at(t,t>2&&t<2+lost?[]:[[1,5,20,-3,0]]))).length;
  assert.deepEqual([gap(.5),gap(1.5)],[1,2]);
});

test('openpilot demand: the recorded number, only while it controls the speed',()=>{
  const at=(active,accel)=>{const r=Array(18).fill(null);r[7]=active;r[8]=accel;r[17]={enabled:true,accel:[1,1]};return demand(r)};
  assert.deepEqual([at(1,.6),at(1,-.3),at(1,-3),at(1,9),at(1,null),at(0,.6),demand(null)],[.5,-.25,-1,1,0,0,0]);
});

test('path colour: blue unless openpilot plans to brake, at the place where it does',()=>{
  assert.deepEqual([.5,0,-.17,-.2,-1,-3].map(brakeTint),[[47,123,255],[47,123,255],[47,123,255],[255,173,31],[255,77,79],[255,77,79]]);
  // a stand-in camera: every metre ahead is 10 px higher, the bottom of the picture is 5 m ahead
  const pr={H:1.3,at:x=>x<.5?null:[0,650-10*x]},line=Array.from({length:17},(_,i)=>[i*500,0,0]).flat();
  const at=(active,accel)=>{const r=Array(18).fill(null);r[7]=active;r[13]=line;r[17]={accel};return brakeAhead(r,pr,600,0)};
  const plan=[0,0,0,0,-.2,-.6,-1,-1,-1];
  assert.equal(at(0,plan),null);assert.equal(at(1,[0,0,.4]),null);assert.equal(at(1,[]),null);
  const a=at(1,plan);assert.equal(a.length,33);assert.equal(a[0],0);assert.ok(Math.abs(a[8]+.2)<1e-9,a[8]);assert.ok(Math.abs(a[12]+.8)<1e-9,a[12]);assert.equal(a[32],-1);
});
test('dragging over a long drive cancels the passed minutes and loads only the chosen one',async()=>{
  const make=()=>{const r=Object.create(CarrotReplay.prototype);r.cache=new Map();r.entry='e';r.trip={parts:Array.from({length:60},(_,i)=>({name:'m'+i}))};return r},wait=ms=>new Promise(f=>setTimeout(f,ms));
  const r=make(),asked=[];let open=0;
  Object.defineProperty(r,'hass',{value:{fetchWithAuth:(path,o)=>{asked.push(path);open++;return new Promise((ok,no)=>{let done;const t=setTimeout(()=>{done=true;open--;ok({ok:true,json:async()=>({rows:[]})})},30);o.signal.addEventListener('abort',()=>{if(done)return;clearTimeout(t);open--;no(new Error('aborted'))})})}}});
  r.drag=true;for(let i=0;i<50;i++){r.minute=i;r.data(i);r.data(i+1)}r.drag=false;
  await wait(170);assert.deepEqual([...new Set(asked.map(p=>p.match(/m\d+/)[0]))].sort(),['m48','m49','m50']);
  await wait(60);assert.equal(open,0);assert.ok(r.data(49).hud&&r.data(49).pt);
  r.minute=10;r.data(10);await wait(1);assert.equal(open,2);r.minute=30;r.data(30);await wait(1);assert.equal(open,2);assert.ok(!r.cache.has('m10'));
  r.forget();await wait(1);assert.equal(open,0);
});
test('a failed download is tried again after a pause, not on every frame',async()=>{
  const r=Object.create(CarrotReplay.prototype);r.cache=new Map();r.entry='e';r.minute=0;r.trip={parts:[{name:'a'}]};let calls=0;Object.defineProperty(r,'hass',{value:{fetchWithAuth:async()=>{calls++;return {ok:false,status:503}}}});
  for(let i=0;i<20;i++){r.data(0);await new Promise(f=>setTimeout(f,5))}assert.equal(calls,2);
  await new Promise(f=>setTimeout(f,2050));r.data(0);await 0;assert.equal(calls,4);r.forget();
});

test('nerd mode: English for every text, and only columns the converter writes',()=>{
  const s=read('carrot-replay.js'),table=s.slice(s.indexOf('const NERD=['),s.indexOf('const BY=')),rows=[...table.matchAll(/\['?(\w+)'?,'(\w+)','([^']+)'(?:,[^,\]]+){3}(?:,-?\d+,-?\d+(?:,'([^']*)')?)?/g)];
  assert.equal(rows.length,41);assert.equal(new Set(rows.map(x=>x[1])).size,41);
  for(const x of rows)for(const text of [x[3],x[4]])if(text&&!/^[\w ]+$/.test(text))assert.ok(text in EN,text);
  for(const [,x] of s.matchAll(/sec\('([^']+)'/g))assert.ok(x in EN,x);
  const nerd=s.slice(s.indexOf('const NERD_CSS'));for(const [,x] of nerd.matchAll(/\bt\('([^']*[가-힣][^']*)'\)/g))assert.ok(x in EN,x);
  for(const x of ['코드','준비 중','작동','꺼짐','ABS 개입','TCS 개입','ESC 개입','출력 제한','제동'])assert.ok(x in EN,x);
  for(const [,x] of nerd.matchAll(/img\('(\w+)'/g))assert.ok(readFileSync(new URL(`carrot-assets/replay/${x}.webp`,F)).length>1000,x);
  for(const x of ['x_wheels','x_shell'])assert.ok(readFileSync(new URL(`carrot-assets/replay/${x}.webp`,F)).length>1000,x);
});
test('nerd mode values: read by column name, a dash for older recordings',()=>{
  const r=Object.create(NerdReplay.prototype),cols=['t','soc','outside_c','torque_nm','brake_rl','brake_rr','brake_fl','brake_fr'],c={pt:{cols,rows:[[0,70,5,26,1,null,12,3],[.2,70,5,0,null,null,null,null]]}},v=(key,n,x=c)=>r.cellAt({key},x,n);
  assert.deepEqual([v('torque_nm',0),v('torque_nm',1),v('brake_fl',0),v('brake_fl',1),v('soc',0),v('torque_nm',5)],[26,0,12,null,70,null]);
  const old={pt:{cols:cols.slice(0,3),rows:[[0,70,5]]}};assert.deepEqual([v('torque_nm',0,old),v('brake_fl',0,old),v('soc',0,old),v('soc',0,null)],[null,null,70,null]);
});
test('the car picture names the wheel ABS, TCS or ESC works on, and no wheel when the record does not show it',()=>{
  const cols=['t','abs','asr','brake_pct','brake_fl','brake_fr','brake_rl','brake_rr','wheel_fl_kph','wheel_fr_kph','wheel_rl_kph','wheel_rr_kph'],r=Object.create(NerdReplay.prototype);r.lang='ko';
  const held=(...rows)=>r.control({pt:{rows:rows.map((x,n)=>[n/5,...x])},at:Object.fromEntries(cols.map((k,n)=>[k,n]))},rows.length-1);
  // Real rows of 2026-12-27 and 12-31.
  assert.deepEqual(held([1,0,5.3,6,6,0,3,6.34,6.79,1.43,6.56]),{rl:'ABS 개입'});
  assert.deepEqual(held([1,0,20,16,16,46,46,9.1,10.4,10.43,10.33]),{},'front and rear pressure differ in any hard stop');
  assert.deepEqual(held([0,1,0,0,0,0,15,6.04,6.03,6.19,11.37]),{rr:'TCS 개입',motor:true});
  assert.deepEqual(held([0,1,0,0,0,0,0,45.04,45.18,48.3,48.71]),{rl:'TCS 개입',rr:'TCS 개입',motor:true});
  assert.deepEqual(held([0,0,0,0,0,0,20,16.69,14.63,17.1,15.21]),{rr:'ESC 개입'});
  assert.deepEqual(held([0,1,0,20,0,0,18,13.9,17.7,15.5,19]),{fl:'ESC 개입',rr:'ESC 개입',rl:'TCS 개입',motor:true},'a front wheel has no motor');
  assert.deepEqual(held([0,0,12,12,12,8,8,40,40,40,40]),{});
  assert.deepEqual(r.control({pt:{rows:[[0,1]]},at:{t:0,abs:1}},0),{},'older recording');assert.deepEqual(r.control(null,0),{});
});
test('the light runs the way the wheel turns: off behind while driving, in from ahead while the motor brakes',()=>{
  const draw=(go,back,at=0,g=.5)=>{
    const el=()=>({a:{},style:{},setAttribute(k,v){this.a[k]=v},classList:{toggle(k,v){this[k]=v}}}),q={};
    const r=Object.create(NerdReplay.prototype);r.sweeps=[];r.playing=false;r.headAt=at;r.drive={go,g};r.nerdBox={querySelectorAll:s=>q[s]||=[el(),el()]};r.track(1,go,g,50,back);
    const d=k=>q['.trk '+k][0].a.d,pts=k=>d(k).match(/-?[\d.]+ -?[\d.]+/g).map(x=>x.split(' ').map(Number)),mean=(k,i)=>pts(k).reduce((n,x)=>n+x[i],0)/pts(k).length;
    return {green:q['.trk'][0].classList.re,road:mean('.lg',1),band:mean('.trd',0),heads:d('.lg').split('M').length-1,tip:pts('.lg')[3],tail:pts('.lg')[0],all:pts('.lg')};
  };
  // On the road the second number is cm behind the wheel. On the tyre x grows towards the back of the car.
  const drive=draw(1,false),brake=draw(-1,false),reverse=draw(1,true);
  assert.ok(!drive.green&&drive.road>0&&drive.band<0,'from the top over the front, then out behind');
  assert.ok(brake.green&&brake.road<0&&brake.band>10,'in from ahead, then up the back');
  assert.ok(reverse.road<0&&reverse.band>10,'backing up turns it around');
  for(const x of [drive,brake])assert.ok(x.tip[1]>=x.tail[1],'arrow heads point to the back on the road');assert.ok(reverse.tip[1]<=reverse.tail[1]);
  const mid=x=>x.all[x.all.length-15][1];assert.ok(mid(draw(1,false,4))>mid(draw(1,false,2)));assert.ok(mid(draw(-1,false,4))>mid(draw(-1,false,2)),'both run to the back');
  assert.ok(draw(1,false,0,1).heads>draw(1,false,0,.05).heads,'more power, longer trail');
});
test('power gauge limits: the recorded ones of this moment, none for older recordings',()=>{
  const r=Object.create(CarrotReplay.prototype);r.minute=0;let pt={cols:['t','discharge_limit_kw','charge_limit_kw'],rows:[[0,200,100],[.2,150,22]]};r.data=()=>({pt});
  assert.deepEqual([r.limits(0),r.limits(.2),r.limits(59)],[[200,100],[150,22],[150,22]]);pt={cols:['t'],rows:[[0]]};assert.deepEqual(r.limits(0),[]);pt=undefined;assert.deepEqual(r.limits(0),[]);
  const parts={},el=id=>parts[id]||={style:{},setAttribute(k,v){this[k]=v}},bars=[{style:{}},{style:{}}];
  r.shown={};r.still=true;r.lang='ko';r.$=el;Object.defineProperty(r,'shadowRoot',{value:{querySelectorAll:s=>[bars[s.endsWith('lo')?0:1]]}});
  pt={cols:['t','discharge_limit_kw','charge_limit_kw'],rows:[[0,240,55.5]]};r.limit(0);
  assert.equal(bars[0].style.width,'25%');assert.equal(bars[1].style.width,'0%');assert.equal(parts['#kwL'].d.match(/M/g).length,1);assert.match(parts['#pw'].title,/회생 56 kW · 배터리 사용 155 kW/);
  pt={cols:['t'],rows:[[0]]};r.limit(0);assert.equal(parts['#kwL'].d,'');assert.equal(parts['#pw'].title,'');
});
test('both layouts keep clear of the phone clock and the home bar',()=>{
  const s=read('carrot-replay.js'),nerd=s.slice(s.indexOf('const NERD_CSS'));
  for(const css of [s.slice(0,s.indexOf('const NERD_CSS')),nerd])assert.match(css,/\.top\{[^}]*padding:calc\([^}]*env\(safe-area-inset-top\)/);
  assert.match(nerd,/\.wrap\.lab\{[^}]*env\(safe-area-inset-bottom\)/);assert.match(nerd,/\.lcol\{position:sticky;top:calc\(64px \+ env\(safe-area-inset-top\)\)/);
});
test('signals converted again on HA are not hidden by a copy the browser kept',async()=>{
  const r=Object.create(CarrotReplay.prototype),seen={};r.entry='e';Object.defineProperty(r,'hass',{value:{fetchWithAuth:async(p,o)=>{seen[p.split('/').pop()]=o.cache;return {ok:true,json:async()=>({})}}}});
  await r.get('file/a/pt.json.gz');await r.get('file/a/hud.json.gz');assert.deepEqual(seen,{'pt.json.gz':'no-cache','hud.json.gz':'default'});
});
test('nerd mode draws at the rate of the video, the plain page at the rate of the screen',()=>{
  const real=[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame,performance.now];let now=1000,next;
  globalThis.requestAnimationFrame=f=>{next=f;return 1};globalThis.cancelAnimationFrame=()=>{};performance.now=()=>now;
  const second=(hz,nerd)=>{const r=Object.create(NerdReplay.prototype);let n=0;Object.assign(r,{live:true,trip:{},playing:true,nerd});r.paint=()=>{n++;r.at=now};r.loop();for(let i=1;i<hz;i++){now+=1000/hz;next()}return n};
  try{for(const hz of [60,90,120]){const n=second(hz,true);assert.ok(n>=18&&n<=20,`${hz} Hz: ${n}`);assert.equal(second(hz,false),hz)}
    const r=Object.create(NerdReplay.prototype);let n=0;Object.assign(r,{live:true,trip:{},playing:false,dirty:true,nerd:true,at:now});r.paint=()=>{n++;r.at=now};
    r.loop();assert.equal(n,0);assert.ok(r.dirty);now+=50;next();assert.equal(n,1); // a change while paused is late, never lost
  }finally{[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame,performance.now]=real}
});

test('the side classes of the HUD icons are not used by any layout rule', () => {
  const s = readFileSync(new URL('../custom_components/carrot_ha/frontend/carrot-replay.js', import.meta.url), 'utf8');
  assert.match(s, /class="side \$\{k\}"/);
  // A bare .left or .right rule would move one turn signal and blind spot icon but not the other.
  assert.doesNotMatch(s, /(^|[},\s])\.(left|right)(?=[{ ,])/m);
});

test('the speed graph marks where openpilot was on, also when the drive began or ended with it on',()=>{
  const parts=[{off:0},{off:60},{off:120}];
  assert.deepEqual(opSpans([[0,5,'on'],[0,30,'lane','left'],[1,10,'off'],[2,0,'on']],parts,180),[[5,70],[120,180]]);
  assert.deepEqual(opSpans([[1,10,'off'],[1,40,'off']],parts,180),[[0,70]]);
  assert.deepEqual(opSpans([[0,5,'on'],[0,9,'on'],[0,20,'off'],[0,25,'off']],parts,180),[[5,20]]);
  assert.deepEqual(opSpans([[0,30,'alert','x']],parts,180),[]);
});

test('every label on the replay page has an English name',()=>{
  const s=read('carrot-replay.js'),used=[...s.matchAll(/this\.t\('([^']*[가-힣][^']*)'\)/g)].map(m=>m[1]);
  assert.deepEqual([...new Set(used)].filter(k=>!(k in EN)),[]);
});

test('a removed map does not draw again',()=>{
  const r=Object.create(CarrotReplay.prototype),canvas={_clear(){throw Error('no canvas')},_draw(){throw Error('no canvas')}};let gone=0;
  r.map={eachLayer:f=>[canvas,{}].forEach(f),remove(){gone++}};r.wipe();
  canvas._clear();canvas._draw();assert.equal(gone,1);assert.equal(r.map,null);r.wipe();assert.equal(gone,1);
});
