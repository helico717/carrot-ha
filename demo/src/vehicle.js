// Made-up data for the demo: no real vehicle, trip, charge or address is in here.
import {ROUTES} from './routes.js';
import {LAP} from './drive.js';

export const CITY_HALL = {
  address: '서울특별시 중구 세종대로 110',
  lat: 37.566535,
  lng: 126.977969,
};

const ENTRY_ID = 'demo-entry';
const DEVICE_ID = 'demo-car';
const TZ = 'Asia/Seoul';

function dateKeyOffset(daysAgo) {
  const d = new Date(Date.now() - daysAgo * 86400000);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(d)
      .filter(p => p.type !== 'literal')
      .map(p => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function isoAtKst(daysAgo, hour, minute = 0) {
  const key = dateKeyOffset(daysAgo);
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return new Date(`${key}T${hh}:${mm}:00+09:00`).toISOString();
}

// Points every few seconds along a street route, slower at both ends.
function makeRoute(key, startIso, seconds, metres) {
  const {pts} = ROUTES[key], start = Date.parse(startIso), step = 1 / (pts.length - 1);
  return pts.map(([latitude, longitude], i) => {
    const k = i * step, end = Math.min(1, k * 12 + .15, (1 - k) * 12 + .15);
    return {latitude, longitude, speed_mps: +(metres / seconds * 1.15 * end * (.72 + .5 * Math.abs(Math.sin(i * .37)))).toFixed(2), t: new Date(start + k * seconds * 1000).toISOString()};
  });
}

function buildSyntheticTrips() {
  // days ago, hour, minute, seconds, first SoC, last SoC, kWh, route
  const specs = [
    [0, 16, 10, 300, 73, 72, .82, 'b'], [0, 12, 55, 980, 62, 60, 1.36, 'c'], [0, 12, 21, 760, 64, 62, 1.12, 'e'], [0, 8, 12, 1560, 90, 87, 2.02, 'a'],
    [1, 18, 30, 1740, 68, 65, 2.21, 'a'], [1, 9, 5, 840, 76, 74, 1.18, 'd'],
    [2, 17, 40, 910, 82, 80, 1.19, 'e'], [2, 8, 50, 1100, 88, 86, 1.5, 'c'],
    [3, 19, 15, 1680, 58, 55, 2.13, 'a'], [4, 14, 10, 800, 71, 69, 1.08, 'd'], [5, 11, 20, 720, 76, 75, .93, 'b'], [6, 16, 45, 1220, 85, 83, 1.55, 'c'],
    [8, 9, 20, 1500, 66, 63, 2.05, 'a'], [9, 18, 5, 900, 79, 77, 1.17, 'd'], [11, 13, 30, 1180, 70, 68, 1.52, 'c'],
  ];
  return specs.map(([days, h, m, seconds, from, to, kwh, key], i) => {
    const started_at = isoAtKst(days, h, m), ended_at = new Date(Date.parse(started_at) + seconds * 1000).toISOString(), distance_m = i ? ROUTES[key].m : Math.round(LAP * seconds / 60);
    return {id: `demo-trip-${i + 1}`, event_id: `demo-trip-${i + 1}`, kind: 'trip', observed_at: ended_at, data: {started_at, ended_at, duration_s: seconds, distance_m, energy_wh: Math.round(kwh * 1000),
      start_soc_percent: from, end_soc_percent: to, efficiency_km_kwh: +(distance_m / 1000 / kwh).toFixed(2), route: makeRoute(key, started_at, seconds, distance_m)}};
  });
}

function buildSyntheticCharges() {
  return [
    // Newest charge first (today afternoon, DC fast charge, long station name for 375px test, 4,859원)
    {
      id: 'demo-chg-1',
      kind: 'charge',
      observed_at: isoAtKst(0, 15, 38),
      data: {
        payment_id: 'pay-demo-01',
        payment_version: 1,
        source_event_ids: ['demo-chg-1'],
        started_at: isoAtKst(0, 15, 10),
        ended_at: isoAtKst(0, 15, 38),
        duration_s: 1680,
        can_mode: 6,
        energy_kwh: 14.0,
        billed_charge_kwh: 14.0,
        start_soc_percent: 60,
        end_soc_percent: 78,
        unit_price_krw: 347,
        configured_unit_price: 347,
        estimated_cost_krw: 4480,
        actual_cost_krw: 4859,
        effective_cost_krw: 4859,
        cost_source: 'actual',
        location: {
          name: '시청 지하주차장 급속충전소',
          address: CITY_HALL.address,
          latitude: CITY_HALL.lat,
          longitude: CITY_HALL.lng,
        },
      },
    },
    // Earlier today (AC slow charge, estimated cost, needs-input pill)
    {
      id: 'demo-chg-2',
      kind: 'charge',
      observed_at: isoAtKst(0, 7, 45),
      data: {
        payment_id: 'pay-demo-02',
        payment_version: 1,
        source_event_ids: ['demo-chg-2'],
        started_at: isoAtKst(0, 5, 30),
        ended_at: isoAtKst(0, 7, 45),
        duration_s: 8100,
        can_mode: 5,
        energy_kwh: 21.0,
        start_soc_percent: 58,
        end_soc_percent: 86,
        unit_price_krw: 295,
        cost_krw: 6195,
        estimated_cost_krw: 6195,
        actual_cost_krw: null,
        effective_cost_krw: 6195,
        cost_source: 'estimated',
        location: {
          name: '광장 앞 공영주차장 완속충전소',
          address: CITY_HALL.address,
          latitude: CITY_HALL.lat,
          longitude: CITY_HALL.lng,
        },
      },
    },
    // 2 days ago (DC fast charge)
    {
      id: 'demo-chg-3',
      kind: 'charge',
      observed_at: isoAtKst(2, 13, 20),
      data: {
        payment_id: 'pay-demo-03',
        payment_version: 1,
        source_event_ids: ['demo-chg-3'],
        started_at: isoAtKst(2, 12, 42),
        ended_at: isoAtKst(2, 13, 20),
        duration_s: 2280,
        can_mode: 6,
        energy_kwh: 35.96,
        billed_charge_kwh: 36.0,
        start_soc_percent: 38,
        end_soc_percent: 88,
        unit_price_krw: 347,
        configured_unit_price: 347,
        estimated_cost_krw: 11507,
        actual_cost_krw: 12480,
        effective_cost_krw: 12480,
        cost_source: 'actual',
        location: {
          name: '강변 초급속 충전소',
          address: CITY_HALL.address,
          latitude: CITY_HALL.lat,
          longitude: CITY_HALL.lng,
        },
      },
    },
    // 4 days ago (AC slow charge)
    {
      id: 'demo-chg-4',
      kind: 'charge',
      observed_at: isoAtKst(4, 22, 10),
      data: {
        payment_id: 'pay-demo-04',
        payment_version: 1,
        source_event_ids: ['demo-chg-4'],
        started_at: isoAtKst(4, 18, 40),
        ended_at: isoAtKst(4, 22, 10),
        duration_s: 12600,
        can_mode: 5,
        energy_kwh: 31.66,
        start_soc_percent: 32,
        end_soc_percent: 76,
        unit_price_krw: 295,
        cost_krw: 9340,
        estimated_cost_krw: 9340,
        actual_cost_krw: null,
        effective_cost_krw: 9340,
        cost_source: 'estimated',
        location: {
          name: '역 앞 공영주차장 완속충전소',
          address: CITY_HALL.address,
          latitude: CITY_HALL.lat,
          longitude: CITY_HALL.lng,
        },
      },
    },
  ];
}

function buildSyntheticBatteryHistory() {
  const days = [];
  for (let offset = 13; offset >= 0; offset--) {
    const date = dateKeyOffset(offset);
    const hours = [];
    const charge_hours = [];
    let soc = 58 + ((offset * 7) % 18);
    const isToday = offset === 0;
    const maxSlot = isToday ? 74 : 96;
    for (let s = 0; s < 96; s++) {
      if (s >= maxSlot) {
        hours.push(null);
        charge_hours.push(false);
        continue;
      }
      let charging = false;
      let driving = false;
      if ((offset === 0 && s >= 22 && s <= 31) || (offset % 2 === 0 && s >= 24 && s <= 32)) {
        charging = true;
        soc = Math.min(86, soc + 2.8);
      } else if (offset === 0 && s >= 60 && s <= 62) {
        charging = true;
        soc = Math.min(78, soc + 6.0);
      } else if ((s >= 33 && s <= 36) || (s >= 64 && s <= 69)) {
        driving = true;
        soc = Math.max(24, soc - 1.6);
      }
      hours.push({ soc: +soc.toFixed(1), driving, charging });
      charge_hours.push(charging);
    }
    const used = +(12 + ((13 - offset) * 9.4) % 42).toFixed(1);
    days.push({
      date,
      used,
      drive_s: 3600 + (offset % 4) * 900,
      charge_s: offset % 2 === 0 ? 5400 : 0,
      interval_minutes: 15,
      hours,
      charge_hours,
    });
  }
  return days;
}

function buildSyntheticAssist() {
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const key = dateKeyOffset(i);
    if (i === 5 || i === 10) continue;
    const total = 18000 + ((i * 6317) % 24000);
    const ratio = +(0.64 + ((i * 19) % 24) / 100).toFixed(3);
    const assist = Math.round(total * ratio);
    days.push({
      date: key,
      assist_m: assist,
      manual_m: total - assist,
      ratio,
      active: assist >= 1000,
    });
  }
  const now = new Date();
  const months = [];
  for (let m = 5; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const assist = 320000 + (5 - m) * 48000;
    months.push({ month: ym, assist_m: assist, ratio: 0.74 + m * 0.01 });
  }
  const totalAssist = months.reduce((a, b) => a + b.assist_m, 0);
  const totalManual = Math.round(totalAssist * 0.31);
  return {
    measured: true,
    since: dateKeyOffset(90),
    trips: 142,
    total: {
      assist_m: totalAssist,
      manual_m: totalManual,
      ratio: +(totalAssist / (totalAssist + totalManual)).toFixed(4),
    },
    current_streak_days: 5,
    best_streak_days: 12,
    disengagements: 4,
    longest_streak: {
      distance_m: 42800,
      start_at: isoAtKst(2, 10, 15),
      end_at: isoAtKst(2, 10, 52),
      broken_by_gap: false,
    },
    days,
    months,
  };
}

export function createSyntheticStore() {
  const trips = buildSyntheticTrips();
  let charges = buildSyntheticCharges();
  const batteryHistory = buildSyntheticBatteryHistory();
  const assistAll = buildSyntheticAssist();
  let favorites = [
    {
      id: 'fav-demo-01',
      name: '시청 지하주차장 급속충전소',
      address: CITY_HALL.address,
      latitude: CITY_HALL.lat,
      longitude: CITY_HALL.lng,
    },
  ];

  const baseLive = {
    vehicle_model: 'ID.4 PRO',
    soc_percent: 72,
    battery_kwh: 46.1,
    soc_capacity_kwh: 64,
    range_km: 318,
    estimated_range_km: 318,
    odometer_km: 34302,
    month_distance_km: 682.1,
    month_trip_count: 34,
    month_charge_kwh: 148.7,
    month_slow_kwh: 103.4,
    month_fast_kwh: 45.3,
    month_charge_cost: 48920,
    charge_cost_totals: {
      effective_cost_krw: 48920,
      cost_source: 'mixed',
    },
    aux_voltage: 12.6,
    aux_level: 'ok',
    aux_level_reason: 'ok',
    aux_age_s: 45,
    doors_locked: true,
    door_driver_open: false,
    door_passenger_open: false,
    door_rear_driver_open: false,
    door_rear_passenger_open: false,
    trunk_open: false,
    ac_on: false,
    charging: false,
    driving: false,
    onroad: false,
    speed_kph: 0,
    charge_mode: 'unknown',
    charge_power_kw: 0,
    charge_power_w: 0,
    battery_temperature_c: 21.5,
    battery_charge_temperature_status: 'optimal',
    latitude: CITY_HALL.lat,
    longitude: CITY_HALL.lng,
    parking_latitude: CITY_HALL.lat,
    parking_longitude: CITY_HALL.lng,
    parking_at: isoAtKst(0, 16, 15),
    parking_estimated: false,
    measured_at: new Date(Date.now() - 35 * 1000).toISOString(),
    live_checked_at: new Date().toISOString(),
    last_sync: new Date().toISOString(),
    live_status: 'ok',
    cloud_status: 'ok',
    entity_ids: {
      comma_online: 'binary_sensor.demo_online',
      charging: 'binary_sensor.demo_charging',
      emergency_charging: 'binary_sensor.demo_emergency_charging',
      enabled: 'switch.demo_enabled',
    },
  };

  function recomputeChargeTotals() {
    let total = 0;
    let hasActual = false;
    let hasEst = false;
    for (const c of charges) {
      const d = c.data || {};
      total += Number(d.effective_cost_krw ?? d.actual_cost_krw ?? d.estimated_cost_krw ?? d.cost_krw ?? 0);
      if (d.actual_cost_krw != null) hasActual = true;
      else hasEst = true;
    }
    const baseOffset = 12665; // Prior sessions earlier in the month
    baseLive.month_charge_cost = Math.round(total + baseOffset);
    baseLive.charge_cost_totals = {
      effective_cost_krw: baseLive.month_charge_cost,
      cost_source: hasActual && hasEst ? 'mixed' : hasActual ? 'actual' : 'estimated',
    };
  }
  recomputeChargeTotals();

  function applyVehicleState(simState) {
    const v = JSON.parse(JSON.stringify(baseLive));
    const now = new Date();
    v.measured_at = new Date(now.getTime() - 25 * 1000).toISOString();
    v.live_checked_at = now.toISOString();

    if (simState === 'parked') {
      return v;
    }
    if (simState === 'ac' || simState === 'dc') {
      const dc = simState === 'dc';
      const soc = dc ? 54 : 62;
      const cap = 64;
      const t80 = dc ? 16 * 60 : 108 * 60;
      const t100 = dc ? 42 * 60 : 210 * 60;
      Object.assign(v, {
        soc_percent: soc,
        battery_kwh: +(cap * soc / 100).toFixed(1),
        range_km: dc ? 238 : 274,
        estimated_range_km: dc ? 238 : 274,
        charging: true,
        driving: false,
        onroad: false,
        charge_mode: dc ? 'dc_charging' : 'ac_charging',
        charge_power_kw: dc ? 92 : 10.8,
        charge_power_w: dc ? 92000 : 10800,
        actual_charge_power_w: dc ? 92000 : 10800,
        time_to_80_s: t80,
        time_to_100_s: t100,
        eta_80: new Date(now.getTime() + t80 * 1000).toISOString(),
        eta_100: new Date(now.getTime() + t100 * 1000).toISOString(),
        battery_temperature_c: dc ? 26.5 : 11.2,
        battery_charge_temperature_status: dc ? 'optimal' : 'below_optimal',
        session_charge_kwh: dc ? 14.0 : 8.4,
        session_charge_cost: dc ? 4859 : 2478,
        session_charge_price: dc ? 347 : 295,
      });
      return v;
    }
    if (simState === 'driving') {
      Object.assign(v, {
        soc_percent: 68,
        battery_kwh: 43.5,
        range_km: 300,
        estimated_range_km: 300,
        charging: false,
        driving: true,
        onroad: true,
        speed_kph: 64,
        ac_on: true,
        gps_fresh: true,
        gps_measured_at: now.toISOString(),
        latitude: CITY_HALL.lat,
        longitude: CITY_HALL.lng,
      });
      return v;
    }
    if (simState === 'offline') {
      Object.assign(v, {
        live_status: 'offline',
        cloud_status: 'offline',
        measured_at: new Date(now.getTime() - 4 * 3600 * 1000).toISOString(),
        aux_age_s: 14400,
      });
      return v;
    }
    return v;
  }

  function makeHass(sim) {
    const ids = baseLive.entity_ids;
    const isOffline = sim.state === 'offline';
    const isCharging = sim.state === 'ac' || sim.state === 'dc';
    const clone = o => JSON.parse(JSON.stringify(o));

    return {
      states: {
        [ids.comma_online]: { state: isOffline ? 'off' : 'on' },
        [ids.charging]: { state: isCharging ? 'on' : 'off' },
        [ids.emergency_charging]: { state: 'off' },
        [ids.enabled]: { state: 'on' },
      },
      themes: { darkMode: sim.theme === 'dark' },
      user: { is_admin: true, name: 'Demo' },
      language: 'ko',
      locale: { language: 'ko' },
      config: { time_zone: TZ, currency: 'KRW', unit_system: { length: 'km' } },
      async callApi(method, path, body) {
        if (method === 'GET' && path === 'carrot_ha/v1/devices') {
          return {
            devices: [
              {
                entry_id: ENTRY_ID,
                device_id: DEVICE_ID,
                vehicle_name: 'ID.4 PRO',
              },
            ],
          };
        }
        if (path.startsWith(`carrot_ha/v1/dashboard/${ENTRY_ID}`)) {
          const vals = applyVehicleState(sim.state);
          if (!path.includes('live=1')) {
            vals.battery_history = clone(batteryHistory);
          }
          return { values: vals };
        }
        if (path.includes('kind=trip')) {
          const ev = clone(trips);
          return { events: path.includes('limit=1&') ? ev.slice(0, 1) : ev, offset: 0, limit: 100 };
        }
        if (path.includes('kind=charge')) {
          return { events: clone(charges), charge_costs_grouped: true, offset: 0, limit: 100 };
        }
        return { ok: true };
      },
      async callWS(msg) {
        const t = msg?.type;
        if (t === 'carrot_ha/assist/summary') {
          if (msg.period === 'day' && msg.date) {
            const found = assistAll.days.find(d => d.date === msg.date);
            return clone({
              date: msg.date,
              disengagements: found ? 1 : 0,
              longest_streak: found
                ? {
                    distance_m: Math.round(found.assist_m * 0.45),
                    start_at: `${msg.date}T08:20:00+09:00`,
                    end_at: `${msg.date}T08:42:00+09:00`,
                    broken_by_gap: false,
                  }
                : null,
            });
          }
          return clone(assistAll);
        }
        if (t === 'carrot_ha/vehicle/parking_address') {
          return { address: CITY_HALL.address, provider: 'synthetic' };
        }
        if (t === 'carrot_ha/journal/charge/compare') {
          const list = charges.map(c => c.data).sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
          const i = list.findIndex(d => d.payment_id === msg.payment_id), c = list[i], p = msg.payload;
          const mode = d => (d.can_mode === 6 ? 'fast' : 'slow'), day = d => new Date(d.started_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
          const same = list.slice(0, i).filter(d => mode(d) === mode(c)).pop(), last = list[i - 1];
          return {
            current: { date: day(c), mode: mode(c), cost_krw: p.actual_krw, estimated_krw: c.estimated_cost_krw, unit_price_krw: p.unit_price_krw, billed_kwh: p.billed_charge_kwh ?? c.billed_charge_kwh ?? null, battery_kwh: c.energy_kwh, odometer_km: 34302 },
            previous: same ? { date: day(same), unit_price_krw: same.unit_price_krw + 13 } : null,
            since: last ? { date: day(last), days: Math.round((Date.parse(day(c)) - Date.parse(day(last))) / 864e5), distance_km: 138, odometer_km: 34164, km_per_kwh: 5.4 } : null,
            before: { km_per_kwh: 5.0 },
          };
        }
        if (t === 'carrot_ha/charge_payment/save') {
          const target = charges.find(c => c.data?.payment_id === msg.payment_id);
          if (target) {
            target.data.actual_cost_krw = msg.actual_cost_krw;
            target.data.effective_cost_krw = msg.actual_cost_krw;
            target.data.cost_source = 'actual';
            if (msg.billed_charge_kwh != null) target.data.billed_charge_kwh = msg.billed_charge_kwh;
            if (msg.unit_price_krw != null) {
              target.data.unit_price_krw = msg.unit_price_krw;
              target.data.configured_unit_price = msg.unit_price_krw;
            }
            if (msg.location) target.data.location = msg.location;
            if (msg.memo != null) target.data.memo = msg.memo;
            target.data.payment_version = (target.data.payment_version || 1) + 1;
            recomputeChargeTotals();
          }
          return { ok: true };
        }
        if (t === 'carrot_ha/charge_payment/delete') {
          const target = charges.find(c => c.data?.payment_id === msg.payment_id);
          if (target) {
            target.data.actual_cost_krw = null;
            target.data.effective_cost_krw = target.data.estimated_cost_krw ?? target.data.cost_krw ?? 0;
            target.data.cost_source = 'estimated';
            delete target.data.billed_charge_kwh;
            delete target.data.configured_unit_price;
            target.data.payment_version = (target.data.payment_version || 1) + 1;
            recomputeChargeTotals();
          }
          return { ok: true };
        }
        if (t === 'carrot_ha/charge_record/delete') {
          charges = charges.filter(c => c.data?.payment_id !== msg.payment_id);
          recomputeChargeTotals();
          return { ok: true };
        }
        if (t === 'carrot_ha/journal/charge_memo') {
          return { memo: charges.find(c => c.data?.payment_id === msg.payment_id)?.data.memo || null };
        }
        if (t === 'carrot_ha/journal/settings') {
          return { kakao_rest_configured: true, kakao_rest_key: '' };
        }
        if (t === 'carrot_ha/journal/map/config') {
          return { key: '', rest_configured: true };
        }
        if (t === 'carrot_ha/journal/favorite/list') {
          return { favorites: clone(favorites) };
        }
        if (t === 'carrot_ha/journal/favorite/save' && msg.location?.name) {
          const fav = { id: `fav-demo-${Date.now()}`, ...msg.location };
          favorites = [fav, ...favorites.filter(f => f.name !== fav.name)];
          return { ok: true, favorite: fav };
        }
        if (t === 'carrot_ha/journal/favorite/delete') {
          favorites = favorites.filter(f => f.id !== msg.favorite_id);
          return { ok: true };
        }
        if (t === 'carrot_ha/journal/location/hint') {
          return {
            location: {
              name: '광장 앞 충전소',
              address: CITY_HALL.address,
              latitude: CITY_HALL.lat,
              longitude: CITY_HALL.lng,
            },
          };
        }
        return {};
      },
      callService: async () => {},
      connection: {
        subscribeMessage: async () => () => {},
        subscribeEvents: async () => () => {},
      },
    };
  }

  return { ENTRY_ID, DEVICE_ID, makeHass };
}
