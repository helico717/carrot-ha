// Interactive 3D vehicle for the dashboard hero card.
//
// The card keeps rendering its normal PNG. When a local model file exists and WebGL works,
// this module mounts the viewer on top of it and feeds it the vehicle state the card already
// holds (doors, trunk, low beam, speed, driving state). It never issues its own cloud or HA
// requests for vehicle data, so it cannot add query load (see docs/modular-ev-dashboard-architecture.md).
//
// The shared viewer owns gestures on its canvas: swipes and wheel input stay there,
// while scrolling outside the vehicle remains available in production and debug cards.
// Shared models may be tracked in this repository (see docs/VEHICLE_3D_MODEL.md).
// Without an available model the card silently keeps the PNG.
const version = new URL(import.meta.url).searchParams.get('v');
const versioned = name => {
  const url = new URL(name, import.meta.url);
  if (version) url.searchParams.set('v', version);
  return url.href;
};

// Bump only when vehicle.glb changes (SHA-256 prefix); UI releases keep this cache.
export const MODEL_REVISION = '61914d356a99';
const defaultModelUrl = new URL('./carrot-assets/models/vehicle.glb', import.meta.url);
defaultModelUrl.searchParams.set('model', MODEL_REVISION);
export const DEFAULT_MODEL_URL = defaultModelUrl.href;

let viewerModule = null;
let webglBroken = false;

// ---- model download with a persistent local copy -------------------------------------------
// The first visit downloads the file; later visits start from the copy kept in this browser's
// IndexedDB (localStorage is too small for a binary model) and only revalidate it in the
// background with its ETag, so a changed model is picked up on the following visit.
const DB_NAME = 'carrot-ha-vehicle-3d';
const modelLoads = new Map();
const modelReads = new Map();
function readModel(url) {
  if (!modelReads.has(url)) modelReads.set(url, storedModel(url).catch(() => null));
  return modelReads.get(url);
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('indexeddb-unavailable')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('models');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storedModel(url, value) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('models', value ? 'readwrite' : 'readonly');
      const request = value ? tx.objectStore('models').put(value, url) : tx.objectStore('models').get(url);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function download(url, headers) {
  const response = await fetch(url, headers ? {headers, cache: 'no-cache'} : undefined);
  if (response.status === 304) return {notModified: true};
  if (!response.ok) return null;
  return {buffer: await response.arrayBuffer(), etag: response.headers.get('ETag')};
}

async function revalidate(url, cached) {
  try {
    const fresh = await download(url, cached.etag ? {'If-None-Match': cached.etag} : undefined);
    if (fresh?.buffer) await storedModel(url, {buffer: fresh.buffer, etag: fresh.etag});
  } catch (error) { /* offline or slow: keep using the stored copy */ }
}

// Resolves with the model bytes, or null when there is no model file. Memoised per page load.
export function loadModel(url) {
  if (!modelLoads.has(url)) {
    modelLoads.set(url, (async () => {
      const cached = await readModel(url);
      if (cached?.buffer) {
        revalidate(url, cached);
        return {buffer: cached.buffer, source: 'local'};
      }
      const fresh = await download(url);
      if (!fresh?.buffer) return null;
      storedModel(url, {buffer: fresh.buffer, etag: fresh.etag}).catch(() => {});
      return {buffer: fresh.buffer, source: 'network'};
    })().catch(() => null));
  }
  return modelLoads.get(url);
}

const loadViewerModule = () => (viewerModule ||= import(versioned('./carrot-assets/vehicle-3d.js')));

// Paint: this browser's own pick (the card's colour picker, kept in localStorage) wins over the
// card option, so each device can show its own colour without changing the shared dashboard config.
export const DEFAULT_BODY_COLOR = '#333234';
export function bodyColorOf(card) {
  return card?.vehicleColor || card?.config?.vehicle_3d_color || DEFAULT_BODY_COLOR;
}

function modelUrlOf(config) {
  return config?.vehicle_3d_model || DEFAULT_MODEL_URL;
}

// Prime only the local read during data loading: no network, revalidation or viewer import.
export function primeVehicle3d(config) {
  if (config?.vehicle_3d === false || webglBroken) return;
  readModel(modelUrlOf(config));
}

// Full warm-up for callers that have already displayed their initial data.
export function warmVehicle3d(config) {
  if (config?.vehicle_3d === false || webglBroken) return;
  loadModel(modelUrlOf(config));
  loadViewerModule().catch(() => {});
}

// openpilot engaged: the card's `enabled` entity (binary_sensor.<vehicle>_enabled, or `openpilot_entity`
// in the card config) when HA has it, otherwise the same `enabled` value in the card data.
export function openpilotEngaged(v, hass, config) {
  const id = config?.openpilot_entity || v?.entity_ids?.enabled;
  const state = id ? hass?.states?.[id]?.state : undefined;
  if (state === 'on') return true;
  if (state === 'off') return false;
  return v?.enabled === true;
}

export function vehicleViewState(v, status, dark, openpilot = false) {
  const open = key => v?.[key] === true;
  return {
    doors: {
      fl: open('door_driver_open'),
      fr: open('door_passenger_open'),
      rl: open('door_rear_driver_open'),
      rr: open('door_rear_passenger_open'),
    },
    trunk: open('trunk_open'),
    lowBeam: v?.light_low_beam_requested === true,
    driving: status?.key === 'driving',
    // null = unknown (the viewer then animates at a nominal speed); 0 = stopped.
    speedKph: Number.isFinite(v?.speed_kph) ? v.speed_kph : null,
    dark: Boolean(dark),
    // Charging scene: only while the card itself shows the vehicle as charging.
    charging: status?.key === 'charging',
    // Parked with doors and tailgate shut: the viewer shows the side profile instead of the front.
    parked: status?.key === 'parked',
    chargeKind: v?.charge_mode === 'dc_charging' ? 'dc' : 'ac',
    chargePowerKw: Number.isFinite(v?.charge_power_kw) ? v.charge_power_kw : (Number.isFinite(v?.charge_power_w) ? v.charge_power_w / 1000 : null),
    soc: Number.isFinite(v?.soc_percent) ? v.soc_percent : null,
    // Lane colour while driving.
    openpilot: Boolean(openpilot),
  };
}

// Pixels from the top of the 3D stage to the bottom of the card heading (0 when it is not above it).
export function headingBottom(box, stage) {
  const heading = box?.parentElement?.querySelector('.hero-copy');
  if (!heading || !stage) return 0;
  return Math.max(0, heading.getBoundingClientRect().bottom - stage.getBoundingClientRect().top);
}

export function disposeVehicle3d(card) {
  const holder = card._v3d;
  if (holder?.viewer) {
    try { holder.viewer.dispose(); } catch (error) { /* already gone with its container */ }
  }
  holder?.stage?.remove();
  card._v3d = null;
}

// Called after every render. Cheap when the viewer already exists: it only pushes the new state.
// Other tabs have no .vehicle3d container: the viewer is then parked (its stage taken out of the page,
// where the viewer stops drawing because it is no longer visible) and put back when the container
// returns, so switching tabs does not rebuild the scene. Leaving the page still disposes it.
export async function syncVehicle3d(card, {v, status, dark}) {
  const box = card.shadowRoot?.querySelector('.vehicle3d');
  let holder = card._v3d;
  if (card.config?.vehicle_3d === false) {
    if (holder) disposeVehicle3d(card);
    return;
  }
  if (!box) {
    if (holder) { holder.stage?.remove(); holder.box = null; }
    return;
  }
  const next = {...vehicleViewState(v, status, dark, openpilotEngaged(v, card._hass, card.config)), bodyColor: bodyColorOf(card)};
  if (holder && (holder.box === box || holder.box === null)) {
    holder.pending = next;
    if (holder.box !== box) {
      holder.box = box;
      if (holder.stage) box.appendChild(holder.stage);
    }
    if (holder.viewer) {
      box.classList?.add('v3d-ready');
      holder.viewer.setState(next);
      holder.viewer.refreshFrame?.();
    }
    return;
  }
  if (holder) disposeVehicle3d(card);
  if (webglBroken) { box.classList?.add('v3d-failed'); return; }
  holder = card._v3d = {box, pending: next, viewer: null, stage: null};
  const url = modelUrlOf(card.config);
  const started = performance.now();
  try {
    const [model, module] = await Promise.all([loadModel(url), loadViewerModule()]);
    if (!model) { (holder.box || box).classList?.add('v3d-failed'); return; } // no model file: show the image
    holder.timing = {downloadMs: Math.round(performance.now() - started), source: model.source};
    if (card._v3d !== holder) return;
    const stage = document.createElement('div');
    stage.className = 'v3d-stage';
    holder.stage = stage;
    // The user may have switched tabs while the model loaded: build into the current container, or park.
    if (holder.box) holder.box.appendChild(stage);
    const viewer = await module.createVehicleViewer(stage, {
      modelUrl: url,
      modelBuffer: model.buffer.slice(0),
      bodyColor: bodyColorOf(card),
      label: card.config?.vehicle_name || 'Carrot HA',
      // The stage spans the whole hero, heading included: frame the car in the space below it.
      frameTop: () => headingBottom(box, stage),
    });
    if (card._v3d !== holder) {
      viewer.dispose();
      return;
    }
    holder.viewer = viewer;
    holder.timing.totalMs = Math.round(performance.now() - started);
    viewer.setState(holder.pending);
    const current = holder.box;
    if (current) {
      current.classList?.add('v3d-ready');
      const fallback = current.querySelector('.v3d-fallback');
      if (fallback) fallback.style.visibility = 'hidden';
    }
  } catch (error) {
    // No WebGL, a corrupt model or a network error: keep the PNG and do not retry on every render.
    if (error?.message === 'webgl-unavailable') webglBroken = true;
    console.warn('Carrot HA: 3D vehicle disabled', error);
    holder.stage?.remove();
    holder.stage = null;
    (holder.box || box).classList?.add('v3d-failed');
  }
}
