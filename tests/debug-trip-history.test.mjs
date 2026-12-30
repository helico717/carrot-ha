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

test('Carrot HA Debug Dashboard: Trip History & 30-min Merge enhancements', async (t) => {
  const debugCard = Object.create(CarrotDashboardDebugCard.prototype);
  debugCard.state = { lang: 'ko', theme: 'dark', mode: 'parked' };
  
  // Create mock card structure
  const card = {
    state: debugCard.state,
    v: { soc_percent: 80, odometer_km: 15400, soc_capacity_kwh: 78.0 },
    tab: 'trips',
    tripDay: null,
    selected: null,
    _tripPage: 1,
    render: () => {},
    vehicleStatus: () => ({ key: 'parked', label: '주차됨' })
  };

  debugCard.patchDashCard(card);

  // 1. Verify card.trips initialization
  assert(Array.isArray(card.trips), 'card.trips should be an array');
  assert(card.trips.length > 0, 'card.trips should have mock trips');
  assert(card._mergeTripsEnabled === true, 'Merge should be enabled by default');
  assert(Array.isArray(card._rawTrips), 'card._rawTrips should be an array');
  assert(Array.isArray(card._mergedTrips), 'card._mergedTrips should be an array');
  assert(card._mergedTrips.length < card._rawTrips.length, 'Merged trips count should be less than raw trips count');

  // 2. Verify 30-minute merge on today's trips
  const todayMergedTrips = card.trips.filter(t => t.data?.id?.startsWith('t0-'));
  assert(todayMergedTrips.length > 0, 'Today should have trips');
  
  // Find the lunch merged trip
  const lunchTrip = todayMergedTrips.find(t => t.data?.merged && t.data?.merge_count === 4);
  assert(lunchTrip, 'Today should have a merged trip consolidated from 4 sub-trips');
  assert.equal(lunchTrip.data.merge_count, 4, 'Lunch trip should merge exactly 4 sub-trips');
  assert.equal(lunchTrip.data.start_soc_percent, 83.0, 'Start SoC should be 83%');
  assert.equal(lunchTrip.data.end_soc_percent, 78.0, 'End SoC should be 78%');
  assert(lunchTrip.data.distance_m >= 19000, 'Distance should be sum of 4 trips (~19.08km)');
  assert(Array.isArray(lunchTrip.data.route) && lunchTrip.data.route.length >= 20, 'Merged route should combine points');
  assert(lunchTrip.data.route.every(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Number.isFinite(p.speedMps)), 'All route points should have valid coordinates and speedMps');

  // 3. The production card draws the list; the debug page adds no layout of its own
  assert.equal(card.tripHistory, undefined);

  console.log('✔ All debug dashboard trip history enhancements verified successfully!');
});
