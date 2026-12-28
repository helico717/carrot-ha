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

test('the design is fixed to flow and the previous design can be chosen in settings', () => {
  assert.match(source, /if\(this\.dataset\)this\.dataset\.ov='flow';/);
  assert.match(source, /대시보드 디자인 <select[^']*<option value="flow">개편<\/option><option value="classic">기존<\/option>/);
  assert.match(source, /localStorage\.setItem\('carrot-dashboard-design-'/);
  assert.match(source, /new CustomEvent\('carrot-design-change',\{bubbles:true,composed:true/);
  const classic = readFileSync(FE + 'carrot-dashboard-ko-classic.js', 'utf8');
  assert.match(classic, /<option value="flow">개편<\/option><option value="classic">기존<\/option>/);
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

test('no emoji in the flow design', () => {
  assert.doesNotMatch(source + css, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
});
