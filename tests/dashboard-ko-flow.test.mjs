// Korean dashboard, flow design (carrot-dashboard-ko.js). The previous design stays in
// carrot-dashboard-ko-classic.js and keeps its own markup tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

globalThis.HTMLElement = class {attachShadow() { return {}; }};
globalThis.customElements = {get() {}, define() {}};
const FE = 'custom_components/carrot_ha/frontend/';
const source = readFileSync(FE + 'carrot-dashboard-ko.js', 'utf8');
const css = readFileSync(FE + 'carrot-flow-base-css.js', 'utf8') + readFileSync(FE + 'carrot-flow-css.js', 'utf8');
const {default: Card} = await import('../' + FE + 'carrot-dashboard-ko.js');
const card = () => { const c = new Card(); c._hass = {config: {time_zone: 'Asia/Seoul'}, states: {}}; return c; };

test('flow keeps every functional hook of the previous design', () => {
  for (const hook of ['data-tab=', 'camera360Trigger', 'vehicle3d', 'class="map"', 'mini-map', 'parking-mini', 'trip-mini',
    'data-trip=', 'sleek-trip-card', 'data-trip-day', 'data-nav-page', 'btnToggleTripMerge', 'data-day=', 'data-charge-day',
    'data-battery-page', 'data-charge-record', 'data-charge-payment', 'primeVehicle3d(config)'])
    assert.ok(source.includes(hook), hook);
  assert.match(css, /\.o-hero-car \.vehicle3d \.v3d-stage\{[^}]*pointer-events:auto/);
});

test('the design is fixed to flow; the previous design is archived and not offered in settings', () => {
  assert.match(source, /if\(this\.dataset\)this\.dataset\.ov='flow';/);
  assert.doesNotMatch(source, /대시보드 디자인 <select/);
  assert.doesNotMatch(source, /carrot-dashboard-design-/);
  const runtime = readFileSync(FE + 'carrot-dashboard-runtime.js', 'utf8');
  assert.match(runtime, /return config\?\.design==='classic'\?CLASSIC\[tag\]:filename;/);
  assert.doesNotMatch(runtime, /localStorage\.getItem\('carrot-dashboard-design-'/);
  assert.ok(readFileSync(FE + 'carrot-dashboard-ko-classic.js', 'utf8').length > 0);
});

test('charging: low-power DC is still fast, completion clocks sit under the SOC ticks, battery temperature gauge', () => {
  const c = card();
  for (const [mode, power, fast] of [['ac_charging', 6.48, false], ['dc_charging', 71.48, true], ['dc_charging', 6.48, true]]) {
    const html = c.overview({charging: true, driving: false, charge_mode: mode, charge_power_kw: power, soc_percent: 62});
    assert.ok(html.includes(`charge-power-tag ${fast ? 'fast' : 'slow'}`), `${mode} ${power}`);
  }
  const later = new Date(Date.now() + 3 * 86400000).toISOString();
  const html = c.overview({charging: true, driving: false, charge_mode: 'ac_charging', charge_power_kw: 10.8, soc_percent: 62,
    seconds_to_80: 5400, seconds_to_100: 12540, eta_80: later, eta_100: later,
    battery_temperature_c: 10.5, battery_charge_temperature_status: 'below_optimal'});
  assert.match(html, /class="o-temp-cell"|o-temp-cell/);
  assert.match(html, /온도 <em class="o-ct below_optimal">적정 미만<\/em>/);
  assert.doesNotMatch(html, /셀 \d/);
  const hot = c.overview({charging: true, driving: false, charge_mode: 'ac_charging', soc_percent: 62, battery_temperature_c: 80});
  assert.match(hot, /o-temp-dot" style="left:100%/, 'gauge clamps to 50 C');
});

test('parking address comes from HA without sending coordinates', () => {
  assert.match(source, /callWS\(\{type:'carrot_ha\/vehicle\/parking_address',entry_id:this\.device\.entry_id\}\)/);
});

for (const lang of ['ko', 'en']) test(`parking address is asked again only after a temporary failure (${lang})`, async () => {
  const text = readFileSync(FE + `carrot-dashboard-${lang}.js`, 'utf8').replace(/\r\n/g, '\n');
  const start = text.indexOf('  parkingKey(v){'), end = text.indexOf('  scheduleMiniMaps(v){', start);
  const removed = text.match(/  disconnectedCallback\(\)\{this\._disposed=true;(if\(this\._parkAddrTimer\)\{[^}]*\})/)[1];
  const timers = new Map(), page = { hidden: false }; let id = 0;
  const Card = Function('document', 'setTimeout', 'clearTimeout', `return class{${text.slice(start, end)}\nremove(){this._disposed=true;${removed}}}`)(
    page, (fn, ms) => { timers.set(++id, { fn, ms }); return id; }, t => timers.delete(t));
  const settle = () => new Promise(r => setImmediate(r));
  const fire = async () => { assert.equal(timers.size, 1); const [[t, { fn, ms }]] = timers; timers.delete(t); fn(); await settle(); return ms; };
  const make = answers => { const c = new Card(); Object.assign(c, { v: { parking_latitude: 37.3, parking_longitude: 126.9 }, device: { entry_id: 'e' }, calls: 0, render() {},
    _hass: { callWS: async () => { const a = answers[Math.min(c.calls++, answers.length - 1)]; if (a instanceof Error) throw a; return a; } } }); return c; };

  let card = make([new Error('not_found'), { reason: 'provider_error' }, { address: 'A' }]);
  card.ensureParkingAddress(card.v); await settle();
  card.ensureParkingAddress(card.v); await settle(); assert.equal(card.calls, 1, 'a render does not ask again');
  assert.equal(await fire(), 10000);
  page.hidden = true; assert.equal(await fire(), 30000); assert.equal(card.calls, 2, 'a hidden page does not ask');
  page.hidden = false; assert.equal(await fire(), 30000);
  assert.equal(card.parkingAddress(card.v), 'A'); assert.equal(timers.size, 0);

  for (const reason of ['no_result', 'not_configured']) { card = make([{ reason }]); card.ensureParkingAddress(card.v); await settle(); assert.equal(timers.size, 0, reason); }

  card = make([new Error('down')]); card.ensureParkingAddress(card.v); await settle();
  const waits = []; for (let i = 0; i < 6; i++) waits.push(await fire() / 1000);
  assert.deepEqual(waits, [10, 30, 60, 120, 300, 300]);
  card.remove(); assert.equal(timers.size, 0, 'a removed card stops asking');
  const before = card.calls; card._disposed = false; card.ensureParkingAddress(card.v); await settle(); assert.equal(card.calls, before + 1, 'and asks when shown again');
});

test('no emoji in the flow design', () => {
  assert.doesNotMatch(source + css, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
});

test('the card fills a panel view, the 3D model replaces the image, and both map captions are equally wide', () => {
  assert.match(css, /:host\(\[data-fill\]\) ha-card\.ov3\{min-height:calc\(100dvh - var\(--header-height,56px\)\)/);
  assert.match(source, /updateFill\(\)\{[^\n]*HUI-PANEL-VIEW/);
  assert.match(source, /fill_height/);
  assert.match(css, /\.vehicle3d \.v3d-fallback\{[^}]*visibility:hidden/);
  assert.match(css, /\.vehicle3d\.v3d-failed \.v3d-fallback\{visibility:visible\}/);
  const v3d = readFileSync(FE + 'carrot-vehicle-3d.js', 'utf8');
  assert.equal((v3d.match(/classList\?\.add\('v3d-failed'\)/g) || []).length, 3, 'no model, no WebGL and load errors all show the image');
  assert.match(css, /\.o-tile-cap\{[^}]*width:min\(380px,62%\)/);
  assert.doesNotMatch(css, /\.o-tile-cap\{[^}]*max-content/, 'caption width must not follow the text length');
});

test('English flow design: same structure, English text and formats', async () => {
  const en = readFileSync(FE + 'carrot-dashboard-en.js', 'utf8');
  const ui = en.split('\n').filter(l => !l.trim().startsWith('//') && !l.includes('특별자치도')).join('\n');
  assert.doesNotMatch(ui, /[\uac00-\ud7a3]/, 'no Korean text in the English UI (the Korean address pattern excepted)');
  assert.doesNotMatch(en, /'ko-KR'/);
  assert.match(en, /assistPanelHtml\(this,'en'\)/);
  assert.match(en, /chargeCostLabel\(v\.charge_cost_totals,true\)/);
  assert.match(en, /carrot-flow-css\.js/);
  for (const hook of ['camera360Trigger', 'vehicle3d', 'parking-mini', 'trip-mini', 'data-charge-payment', 'btnToggleTripMerge', 'updateFill'])
    assert.ok(en.includes(hook), hook);
  const {default: En} = await import('../' + FE + 'carrot-dashboard-en.js');
  const c = new En(); c._hass = {config: {time_zone: 'Asia/Seoul'}, states: {}};
  assert.equal(typeof c.overview, 'function');
});

test('charge rows are vertically centred and the newest charge of a day comes first', async () => {
  assert.match(css, /\.o-charge-row\{[^}]*align-items:center/);
  for (const lang of ['ko', 'en']) {
    const {default: C} = await import('../' + FE + `carrot-dashboard-${lang}.js`);
    const c = new C(); c._hass = {config: {time_zone: 'Asia/Seoul'}, states: {}};
    c.charges = [
      {data: {started_at: '2026-12-28T01:00:00Z', ended_at: '2026-12-28T02:00:00Z', energy_kwh: 10, duration_s: 3600, location: {name: 'early'}}},
      {data: {started_at: '2026-12-28T09:00:00Z', ended_at: '2026-12-28T10:00:00Z', energy_kwh: 10, duration_s: 3600, location: {name: 'late'}}},
    ];
    c.chargeDay = '2026-12-28';
    c.batteryChargeDays = () => [{key: '2026-12-28', date: new Date(Date.UTC(2026, 11, 28)), today: true, indices: [0, 1]}];
    const html = c.chargeHistory();
    assert.ok(html.indexOf('data-charge-record="1"') < html.indexOf('data-charge-record="0"'), lang + ': newest first');
  }
});

test('charging times hang under their ticks, right-aligned, and narrow bars shorten the clock instead of shifting', async () => {
  const later = new Date(Date.now() + 3 * 86400000).toISOString();
  for (const lang of ['ko', 'en']) {
    const {default: C} = await import('../' + FE + `carrot-dashboard-${lang}.js`);
    const c = new C(); c._hass = {config: {time_zone: 'Asia/Seoul'}, states: {}};
    const base = {charging: true, driving: false, charge_mode: 'ac_charging', charge_power_kw: 10.8,
      time_to_80_s: 5400, time_to_100_s: 12540, eta_80: later, eta_100: later};
    const low = c.overview({...base, soc_percent: 62});
    assert.equal((low.match(/class="o-mk"/g) || []).length, 2, lang);
    assert.match(low, lang === 'ko'
      ? /<span class="o-mark" style="left:80%"><em>80%<\/em><span class="o-mk"><b>1시간 30분<\/b><small data-full="\([^)]+\) 오전 \d\d:\d\d|<span class="o-mark" style="left:80%"><em>80%<\/em><span class="o-mk"><b>1시간 30분<\/b><small data-full="\([^)]+\) 오후 \d\d:\d\d/
      : /<span class="o-mark" style="left:80%"><em>80%<\/em><span class="o-mk"><b>[^<]+<\/b><small>\([^)]+\) \d\d:\d\d<\/small>/, lang);
    if (lang === 'ko') assert.match(low, /data-short="\([^)]+\) \d\d:\d\d">\([^)]+\) 오[전후] \d\d:\d\d<\/small>/);
    assert.doesNotMatch(low, /o-eta-col|o-mark-eta|까지<|완료<|done /, lang);
    const high = c.overview({...base, soc_percent: 86});
    assert.equal((high.match(/class="o-mk"/g) || []).length, 1, `${lang}: only the 100% block above 80%`);
    const src = readFileSync(FE + `carrot-dashboard-${lang}.js`, 'utf8');
    assert.match(src, /clocks\.forEach\(c=>\{if\(c\.dataset\.short\)c\.textContent=c\.dataset\.short;\}\);\n\s*if\(hit\(\)\)track\.classList\.add\('stack'\);/, lang);
    assert.doesNotMatch(src, /style\.translate=/, `${lang}: labels are never shifted sideways`);
  }
  assert.match(css, /\.o-mk\{position:absolute;top:32px;right:6px;display:grid;justify-items:end/);
  assert.match(css, /\.o-mark\.end \.o-mk\{right:0\}/);
  assert.match(css, /\.o-track\.stack \.o-mark\.end \.o-mk\{top:54px\}/);
});

test('battery temperature gauge turns green from about 25 C (scale -5..50 C)', () => {
  assert.match(css, /\.o-temp-track\{[^}]*#4f8dff 27\.3%,#1fcf78 54\.5%,#1fcf78 72\.7%,#ffad1f 81\.8%,#ff4d4f 100%/);
});

test('desktop and tablet tabs use a soft rounded fill, not a small accent bar', () => {
  const block = css.slice(css.indexOf('@container (min-width:641px)'));
  assert.match(block, /@V \.o-tabs button\{padding:8px 16px;border-radius:999px/);
  assert.match(block, /@V \.o-tabs button\.active\{background:color-mix\(in srgb,var\(--o-ink\) 8%,transparent\)\}/);
  assert.match(block, /@V \.o-tabs button\.active::after\{display:none\}/);
  assert.doesNotMatch(css, /width:16px;right:auto;border-radius:4px;background:var\(--o-accent\)/);
});

test('the Kakao key status waits for hass instead of keeping a startup error', async () => {
  for (const lang of ['ko', 'en']) {
    const src = readFileSync(FE + `carrot-dashboard-${lang}.js`, 'utf8');
    assert.match(src, /const check=\(\)=>\{if\(!this\._hass\?\.callWS\)\{this\._kakaoPending=check;return;\}/, lang);
    assert.match(src, /this\._hass=hass;if\(this\._kakaoPending\)\{const f=this\._kakaoPending;this\._kakaoPending=null;f\(\);\}/, lang);
  }
});

test('wide screens keep the content within 1280px and the overview figures have dividers', () => {
  assert.match(css, /@container \(min-width:1200px\)\{\n\s*@V \.o-top,@V \.o-main\{padding-left:max\(36px,calc\(\(100% - 1280px\) \/ 2\)\)/);
  assert.match(css, /:host\(\[data-ov="flow"\]\[data-fill\]\) \.o-overview\{grid-template-rows:auto auto minmax\(170px,1fr\) auto\}/);
  assert.match(css, /@V \.o-strip \.o-cell\+\.o-cell\{border-left:1px solid color-mix\(in srgb,var\(--o-ink\) 9%,transparent\)!important/);
});

test('card roots start their own stacking layer so map overlays never rise above the HA header', async () => {
  const { readFile } = await import('node:fs/promises');
  const dir = new URL('../custom_components/carrot_ha/frontend/', import.meta.url);
  const read = (f) => readFile(new URL(f, dir), 'utf8');
  assert.match(await read('carrot-flow-base-css.js'), /ha-card\.ov3\{position:relative;isolation:isolate;/);
  assert.match(await read('carrot-flow-base-css.js'), /\.carrot-floating-bubble\{position:absolute;[^}]*z-index:1\}/);
  for (const f of ['carrot-dashboard-ko-classic.js', 'carrot-dashboard-en-classic.js']) assert.match(await read(f), /\}ha-card\{display:block;isolation:isolate;/);
  assert.match(await read('carrot-vehicle-journal.js'), /\.shell\{isolation:isolate;/);
});

test('map tiles overlap without a brightening blend so no line shows between them', () => {
  assert.match(css, /\.leaflet-container img\.leaflet-tile\{width:257px!important;height:257px!important;mix-blend-mode:normal\}/);
});

test('the chart box holds the charging bolt while it draws, without a negative top clip', () => {
  assert.match(css, /\[data-enter\]\) \.hours\.hours-line-mode\{[^}]*margin-top:-24px;border-top:24px solid transparent;[^}]*animation:oWipeTall/);
  assert.doesNotMatch(css, /oWipeTall\{from\{clip-path:inset\(-/);
});

test('the parking address label stays inside its card so the settings menu covers them', () => {
  assert.match(css, /\.o-loc\{isolation:isolate\}/);
});
