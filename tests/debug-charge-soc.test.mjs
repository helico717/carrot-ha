import assert from 'node:assert/strict';
import { test } from 'node:test';

// Polyfill minimal browser DOM if running under Node
if (typeof customElements === 'undefined') {
  globalThis.customElements = {
    get: () => null,
    define: () => {}
  };
}
if (typeof HTMLElement === 'undefined') {
  globalThis.HTMLElement = class {
    attachShadow() {
      return {
        appendChild: () => {},
        querySelector: () => null,
        querySelectorAll: () => []
      };
    }
    setAttribute() {}
    getAttribute() { return null; }
  };
}

// Import debug dashboard
const { default: CarrotDashboardDebugCard } = await import('../custom_components/carrot_ha/frontend/carrot-dashboard-debug.js');

test('Carrot HA Debug Dashboard: Integrated Charge SoC Pill Badges & Retroactive Fallback', async () => {
  const debugCard = Object.create(CarrotDashboardDebugCard.prototype);
  debugCard.state = { lang: 'ko', theme: 'dark', mode: 'charging' };

  // Create mock card structure
  const card = {
    state: debugCard.state,
    v: { soc_percent: 80, odometer_km: 15400, soc_capacity_kwh: 78.0 },
    tab: 'charge',
    chargeDay: null,
    selected: null,
    render: () => {},
    vehicleStatus: () => ({ key: 'charging', label: '충전 중' })
  };

  debugCard.patchDashCard(card);

  // 1. Verify card.charges initialization with mock SoC data
  assert(Array.isArray(card.charges), 'card.charges should be an array');
  assert(card.charges.length > 0, 'card.charges should have mock charges');

  const todayCharge = card.charges.find(c => c.id === 'sim-charge-today-pm');
  assert(todayCharge, 'Should have today mock charge');
  assert.equal(todayCharge.data.start_soc_percent, 24);
  assert.equal(todayCharge.data.end_soc_percent, 80);
  assert.equal(todayCharge.data.soc_charged_percent, 56);

  // 2. A session whose SOC was worked out later keeps its mark
  const retro = card.charges.find(c => c.data.soc_retroactive_estimated);
  assert.equal(retro?.data.soc_charged_percent, 21);

  // 3. The production card draws the list; the debug page adds no layout of its own
  assert.equal(card.chargeHistory, undefined);

  console.log('✔ Carrot HA Debug Dashboard charge SoC badges validated successfully!');
});
