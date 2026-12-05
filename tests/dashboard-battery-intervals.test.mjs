import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.HTMLElement=class {attachShadow(){}};
for(const lang of ['ko','en']){
 const Card=(await import(`../custom_components/carrot_ha/frontend/carrot-dashboard-${lang}.js`)).default;
 test(`${lang}: quarter-hour detail keeps weekly summary and separates charging runs`,()=>{
  const c=new Card();c._hass={config:{time_zone:'UTC'}};
  const days=Array.from({length:14},(_,i)=>({date:`2026-11-${String(i+3).padStart(2,'0')}`,used:25,interval_minutes:15,hours:Array.from({length:96},()=>({soc:60,driving:true})),charge_hours:Array(96).fill(false)}));
  days[13].charge_hours[36]=days[13].charge_hours[38]=true;c.v={battery_history:days};
  const html=c.batteryHistory();assert.equal((html.match(/class="hour /g)||[]).length,96);assert.equal((html.match(/class="charge-run-wrap"/g)||[]).length,2);assert.match(html,/09:15–09:30/);assert.match(html,/23:45–24:00/);assert.match(html,/hours quarter-hour/);
  const weekly=html.match(/<div class="week-bars">(.*?)<div class="axis">/s)[1];
  c.v.battery_history=days.map(d=>({...d,interval_minutes:undefined,hours:d.hours.slice(0,24),charge_hours:Array(24).fill(false)}));
  const legacy=c.batteryHistory();assert.equal((legacy.match(/class="hour /g)||[]).length,24);assert.match(legacy,/23:00–24:00/);assert.equal(legacy.match(/<div class="week-bars">(.*?)<div class="axis">/s)[1],weekly);
 });
 test(`${lang}: batteryHistory renders SVG line+area paths with state classes and null gaps`,()=>{
  const c=new Card();c._hass={config:{time_zone:'UTC'}};
  const hours=Array(96).fill(null);
  const charge_hours=Array(96).fill(false);
  hours[0]={soc:80,last_known:true};
  hours[1]={soc:80,last_known:true};
  hours[2]={soc:78,driving:true};
  hours[3]={soc:26,driving:true};
  hours[4]={soc:12,driving:true};
  hours[5]={soc:35,charging:true};charge_hours[5]=true;
  hours[10]={soc:50};
  c.v={battery_history:[{date:'2026-12-04',used:45,interval_minutes:15,hours,charge_hours}]};
  const html=c.batteryHistory();
  assert.match(html,/class="hours quarter-hour hours-line-mode"/);
  assert.match(html,/class="hours-line-svg"/);
  assert.match(html,/hours-line-stroke state-park/);
  assert.match(html,/hours-line-stroke state-drive/);
  assert.match(html,/hours-line-stroke state-low/);
  assert.match(html,/hours-line-stroke state-crit/);
  assert.match(html,/hours-line-stroke state-charge/);
  assert.doesNotMatch(html,/state-last|line-key last/);
  assert.match(html,lang==='ko'?/주차중/:/>Parked</);
  assert.match(html,/class="hours-end-dot"/);
  assert.match(html,/class="hours-iso-dot"/);
  assert.match(html,/class="hours-scrubber"/);
  assert.equal(c._batteryHoverSlots.length,96);
  assert.equal(c._batteryHoverSlots[0].state,'park');
  assert.equal(c._batteryHoverSlots[0].label,lang==='ko'?'주차중':'Parked');
  assert.equal(c._batteryHoverSlots[6].soc,null);
 });
}
