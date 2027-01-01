// A parent's query string is not inherited by relative imports.
// Version every dependency so browser caches cannot mix different releases.
const dependencyURL = name => {
  const url = new URL(name, import.meta.url);
  const version = new URL(import.meta.url).searchParams.get('v');
  if (version) url.searchParams.set('v', version);
  return url.href;
};
const {DEFAULT_SOC_CAPACITY_KWH, mergeConsecutiveTrips} = await import(dependencyURL('./carrot-trip-days.js'));
const { CarrotCamera360Modal } = await import(dependencyURL('./carrot-camera-360.js'));
const {enablePull} = await import(dependencyURL('./carrot-pull-refresh.js'));
const {default: KoreanDashboard} = await import(dependencyURL('./carrot-dashboard-ko.js'));
const {default: EnglishDashboard} = await import(dependencyURL('./carrot-dashboard-en.js'));

if (typeof customElements !== 'undefined') {
  if (!customElements.get('carrot-dashboard-ko-debug-embed')) {
    customElements.define('carrot-dashboard-ko-debug-embed', class extends KoreanDashboard {});
  }
  if (!customElements.get('carrot-dashboard-en-debug-embed')) {
    customElements.define('carrot-dashboard-en-debug-embed', class extends EnglishDashboard {});
  }
}
// Carrot HA Live Debug Dashboard Card
// Clones the official Carrot Dashboard and provides a real-time UI controller underneath.

const {simulatorMarkup, installSimulator} = await import(dependencyURL('./carrot-debug-3d.js'));

const BMS_CAPACITY = DEFAULT_SOC_CAPACITY_KWH; // Shared display calibration, not nominal pack capacity

// 2023 VW ID.4 Pro S AWD Theoretical Charging Curve (1% - 100% in kW)
const ID4_CHARGING_CURVE_KW = [
  181.3, // 0% fallback
  181.3, 183.4, 183.3, 185.0, 187.1, 187.2, 187.2, 188.3, 189.1, 189.2, // 1-10%
  190.2, 190.3, 190.2, 191.3, 191.3, 191.3, 191.3, 191.3, 192.3, 192.4, // 11-20%
  189.2, 187.1, 184.4, 181.2, 179.2, 176.2, 170.2, 165.0, 160.2, 155.0, // 21-30%
  150.2, 146.0, 144.0, 141.2, 138.2, 136.0, 132.9, 131.2, 129.1, 127.0, // 31-40%
  124.0, 122.9, 120.1, 119.1, 117.0, 114.0, 112.9, 110.1, 109.1, 107.0, // 41-50%
  107.0, 104.9, 103.8, 101.8, 101.9, 100.7, 100.1,  99.1,  98.0,  96.9, // 51-60%
   96.0,  95.0,  93.9,  92.8,  91.8,  91.8,  91.8,  91.8,  91.8,  91.8, // 61-70%
   91.8,  91.8,  91.9,  91.8,  92.9,  92.8,  92.8,  92.8,  91.8,  90.8, // 71-80%
   90.0,  88.9,  85.9,  81.8,  79.1,  76.0,  72.8,  69.7,  66.9,  62.8, // 81-90%
   59.7,  57.0,  52.7,  49.7,  46.8,  43.7,  40.6,  37.6,  34.8,  31.7  // 91-100%
];

// 3-Stage Hybrid Smoothing Configuration (Option D)
const SMOOTH_CONFIG = {
  alpha: 0.25,        // EMA power smoothing factor
  slewMaxSec: 180,    // Maximum allowed ETA jump per update (3 minutes)
  deadbandSec: 120,   // Deadband window: if ETA change is within +/- 2 min, maintain natural countdown
  jumpResetKw: 25.0   // Reset EMA if power changes abruptly (e.g. unplugged or switched AC <-> DC)
};

function estimateChargingTimesWithCurve(currentSoc, powerKw, capacityKwh = BMS_CAPACITY, baseTimeMs = Date.now(), calcModel = 'curve', smoothState = null) {
  if (typeof powerKw !== 'number' || powerKw < 0.3 || typeof currentSoc !== 'number') {
    return {
      sec80: null, eta80: null, sec100: null, eta100: null,
      simpleSec80: null, simpleSec100: null, effectiveKw: null,
      rawSec80: null, rawEta80: null, rawSec100: null, rawEta100: null,
      powerSmooth: null, smoothState: null
    };
  }

  const soc = Math.max(0, Math.min(100, currentSoc));
  const currentKwh = (soc / 100) * capacityKwh;
  const currentCurveKw = ID4_CHARGING_CURVE_KW[Math.min(100, Math.max(1, Math.round(soc)))];
  const effectiveKw = soc >= 100 ? 0 : Math.min(powerKw, currentCurveKw);

  // 1. Simple linear benchmark calculation based on current intake power
  const target80Kwh = capacityKwh * 0.8;
  const need80Kwh = Math.max(0, target80Kwh - currentKwh);
  const simplePower = Math.max(0.3, effectiveKw > 0 ? effectiveKw : powerKw);
  const simpleSec80 = Math.round((need80Kwh / simplePower) * 3600);

  const target100Kwh = capacityKwh * 1.0;
  const need100Kwh = Math.max(0, target100Kwh - currentKwh);
  const simpleSec100 = Math.round((need100Kwh / simplePower) * 3600);

  if (calcModel === 'simple') {
    const sEta80 = new Date(baseTimeMs + simpleSec80 * 1000).toISOString();
    const sEta100 = new Date(baseTimeMs + simpleSec100 * 1000).toISOString();
    return {
      sec80: simpleSec80,
      eta80: sEta80,
      sec100: simpleSec100,
      eta100: sEta100,
      simpleSec80,
      simpleSec100,
      effectiveKw,
      rawSec80: simpleSec80,
      rawEta80: sEta80,
      rawSec100: simpleSec100,
      rawEta100: sEta100,
      powerSmooth: powerKw,
      smoothState: null
    };
  }

  // Helper for numerical integration with ID.4 charging curve
  const calcTimeToSoc = (targetSoc, inputPower) => {
    if (soc >= targetSoc) return 0;
    let totalSec = 0;
    const startInt = Math.floor(soc);
    const targetInt = Math.floor(targetSoc);

    for (let s = startInt; s < targetInt; s++) {
      const curveVal = ID4_CHARGING_CURVE_KW[Math.min(100, s + 1)];
      const stepKw = Math.max(0.3, Math.min(inputPower, curveVal));
      let stepFraction = 1.0;
      if (s === startInt) {
        stepFraction = (startInt + 1) - soc;
      }
      const stepKwh = capacityKwh * 0.01 * stepFraction;
      totalSec += (stepKwh / stepKw) * 3600;
    }

    if (targetSoc > targetInt) {
      const curveVal = ID4_CHARGING_CURVE_KW[Math.min(100, targetInt + 1)];
      const stepKw = Math.max(0.3, Math.min(inputPower, curveVal));
      const stepKwh = capacityKwh * 0.01 * (targetSoc - targetInt);
      totalSec += (stepKwh / stepKw) * 3600;
    }

    return Math.round(totalSec);
  };

  // Option 1: Bottleneck Model (Raw instantaneous calculation)
  const rawSec80 = calcTimeToSoc(80, powerKw);
  const rawSec100 = calcTimeToSoc(100, powerKw);
  const rawEta80 = new Date(baseTimeMs + rawSec80 * 1000).toISOString();
  const rawEta100 = new Date(baseTimeMs + rawSec100 * 1000).toISOString();

  if (calcModel === 'curve') {
    return {
      sec80: rawSec80,
      eta80: rawEta80,
      sec100: rawSec100,
      eta100: rawEta100,
      simpleSec80,
      simpleSec100,
      effectiveKw,
      rawSec80,
      rawEta80,
      rawSec100,
      rawEta100,
      powerSmooth: powerKw,
      smoothState: null
    };
  }

  // Option D: 3-Stage Hybrid Smoothing (calcModel === 'smooth')
  // Stage 1: Power EMA Filter
  let powerSmooth = powerKw;
  if (smoothState && typeof smoothState.powerSmooth === 'number' && smoothState.powerSmooth > 0) {
    const powerJump = Math.abs(powerKw - smoothState.powerSmooth);
    if (powerJump > SMOOTH_CONFIG.jumpResetKw) {
      powerSmooth = powerKw; // Step reset on abrupt change
      smoothState = null;
    } else {
      powerSmooth = SMOOTH_CONFIG.alpha * powerKw + (1 - SMOOTH_CONFIG.alpha) * smoothState.powerSmooth;
    }
  }

  // Stage 2: Curve integration using EMA smoothed power
  const smoothedRawSec80 = calcTimeToSoc(80, powerSmooth);
  const smoothedRawSec100 = calcTimeToSoc(100, powerSmooth);

  // Stage 3: Slew-rate limiter & countdown deadband
  const applySlewRateAndDeadband = (targetSec, prevEtaMs, prevSec, lastCalcAt) => {
    const newEtaMs = baseTimeMs + targetSec * 1000;
    if (!prevEtaMs || !lastCalcAt || prevSec == null) {
      return { smoothSec: targetSec, smoothEtaMs: newEtaMs };
    }

    const elapsedSec = Math.max(0, Math.round((baseTimeMs - lastCalcAt) / 1000));
    const naturalSec = Math.max(0, prevSec - elapsedSec);
    const deltaEtaSec = (newEtaMs - prevEtaMs) / 1000;

    // Deadband check: if within +/- 120s, preserve existing ETA and natural countdown
    if (Math.abs(deltaEtaSec) <= SMOOTH_CONFIG.deadbandSec) {
      return {
        smoothSec: naturalSec,
        smoothEtaMs: prevEtaMs
      };
    }

    // Slew-rate clamp: limit drift to +/- slewMaxSec per calculation step
    const allowedShiftSec = Math.sign(deltaEtaSec) * Math.min(Math.abs(deltaEtaSec), SMOOTH_CONFIG.slewMaxSec);
    const smoothEtaMs = prevEtaMs + allowedShiftSec * 1000;
    const smoothSec = Math.max(0, Math.round((smoothEtaMs - baseTimeMs) / 1000));

    return { smoothSec, smoothEtaMs };
  };

  const smooth80 = applySlewRateAndDeadband(
    smoothedRawSec80,
    smoothState?.eta80Ms,
    smoothState?.sec80,
    smoothState?.lastCalcAt
  );

  const smooth100 = applySlewRateAndDeadband(
    smoothedRawSec100,
    smoothState?.eta100Ms,
    smoothState?.sec100,
    smoothState?.lastCalcAt
  );

  const updatedSmoothState = {
    powerSmooth,
    lastCalcAt: baseTimeMs,
    eta80Ms: smooth80.smoothEtaMs,
    eta100Ms: smooth100.smoothEtaMs,
    sec80: smooth80.smoothSec,
    sec100: smooth100.smoothSec
  };

  return {
    sec80: smooth80.smoothSec,
    eta80: new Date(smooth80.smoothEtaMs).toISOString(),
    sec100: smooth100.smoothSec,
    eta100: new Date(smooth100.smoothEtaMs).toISOString(),
    simpleSec80,
    simpleSec100,
    effectiveKw,
    rawSec80,
    rawEta80,
    rawSec100,
    rawEta100,
    powerSmooth,
    smoothState: updatedSmoothState
  };
}

function generateMockBatteryHistory(currentSoc = 74, isCharging = false, isDriving = false, nowMs = Date.now()) {
  const now = new Date(nowMs);
  const currentHour = now.getHours();
  const days = [];

  for (let i = 6; i >= 0; i--) {
    const targetDate = new Date(nowMs);
    targetDate.setDate(targetDate.getDate() - i);
    const yyyy = targetDate.getFullYear();
    const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
    const dd = String(targetDate.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const isToday = (i === 0);
    const hours = new Array(24).fill(null);
    const charge_hours = new Array(24).fill(false);

    let used = 0;
    let drive_s = 0;
    let charge_s = 0;
    let valid_samples = 0;

    if (!isToday) {
      const patterns = [
        { chargeStart: 1, chargeEnd: 5, chargeFrom: 45, chargeTo: 85, drive1Start: 8, drive1End: 9, soc1: 72, drive2Start: 18, drive2End: 19, soc2: 60, used: 25.0, drive_s: 5400, charge_s: 14400 },
        { chargeStart: 13, chargeEnd: 14, chargeFrom: 20, chargeTo: 80, drive1Start: 9, drive1End: 12, soc1: 20, drive2Start: 15, drive2End: 18, soc2: 35, used: 105.0, drive_s: 18000, charge_s: 3600 },
        { chargeStart: null, drive1Start: 12, drive1End: 13, soc1: 70, used: 10.0, drive_s: 2400, charge_s: 0 },
        { chargeStart: 2, chargeEnd: 6, chargeFrom: 35, chargeTo: 90, drive1Start: 8, drive1End: 9, soc1: 78, drive2Start: 19, drive2End: 20, soc2: 65, used: 38.0, drive_s: 6000, charge_s: 14400 },
        { chargeStart: 20, chargeEnd: 23, chargeFrom: 40, chargeTo: 80, drive1Start: 9, drive1End: 10, soc1: 68, drive2Start: 18, drive2End: 19, soc2: 52, used: 32.0, drive_s: 5800, charge_s: 10800 },
        { chargeStart: 1, chargeEnd: 4, chargeFrom: 50, chargeTo: 85, drive1Start: 8, drive1End: 9, soc1: 74, drive2Start: 18, drive2End: 19, soc2: 62, used: 28.5, drive_s: 5400, charge_s: 10800 }
      ];

      const p = patterns[i - 1] || patterns[0];
      used = p.used;
      drive_s = p.drive_s;
      charge_s = p.charge_s;

      let currentSimSoc = p.chargeFrom || 60;
      for (let h = 0; h < 24; h++) {
        let charging = false;
        let driving = false;

        if (p.chargeStart != null && h >= p.chargeStart && h <= p.chargeEnd) {
          charging = true;
          charge_hours[h] = true;
          const progress = (h - p.chargeStart + 1) / (p.chargeEnd - p.chargeStart + 1);
          currentSimSoc = Math.min(100, Math.round(p.chargeFrom + (p.chargeTo - p.chargeFrom) * progress));
        } else if (h === p.drive1Start || (p.drive1End && h === p.drive1End)) {
          driving = true;
          currentSimSoc = p.soc1;
        } else if (p.drive2Start && (h === p.drive2Start || (p.drive2End && h === p.drive2End))) {
          driving = true;
          currentSimSoc = p.soc2;
        }

        hours[h] = {
          soc: currentSimSoc,
          charging,
          driving,
          last_known: !charging && !driving
        };
      }
      valid_samples = 280;
    } else {
      let runningSoc = Math.min(100, Math.max(10, currentSoc + (isDriving ? 8 : isCharging ? -15 : 4)));
      for (let h = 0; h <= currentHour; h++) {
        if (h === currentHour) {
          hours[h] = {
            soc: currentSoc,
            charging: isCharging,
            driving: isDriving,
            last_known: !isCharging && !isDriving
          };
          if (isCharging) charge_hours[h] = true;
        } else {
          const isMorningCommute = (h === 8 || h === 9);
          const wasOvernightCharge = (h >= 1 && h <= 4);
          let ch = wasOvernightCharge;
          let dr = isMorningCommute;
          if (ch) {
            charge_hours[h] = true;
            runningSoc = Math.min(95, runningSoc + 8);
          } else if (dr) {
            runningSoc = Math.max(20, runningSoc - 6);
          }
          hours[h] = {
            soc: Math.round(runningSoc),
            charging: ch,
            driving: dr,
            last_known: !ch && !dr
          };
        }
      }
      used = Math.round(Math.max(5, (100 - currentSoc) * 0.6) * 10) / 10;
      drive_s = isDriving ? 3200 : 2100;
      charge_s = isCharging ? 5400 : 1800;
      valid_samples = Math.max(12, currentHour * 14);
    }

    days.push({
      date: dateStr,
      used,
      drive_s,
      charge_s,
      covered_s: drive_s + charge_s + (isToday ? currentHour * 900 : 3600 * 8),
      received_samples: valid_samples + 8,
      valid_samples,
      stale_samples: 1,
      hours,
      charge_hours
    });
  }

  return days;
}

// Display-only policy; raw input is retained separately and never written to HA.
export const DEBUG_FRESHNESS = { measurement: 180, telemetry: 300, sync: 180 };
export const DEBUG_MODES = [
  {mode:'charging', key:'charging', ko:'충전중', en:'Charging'},
  {mode:'driving', key:'driving', ko:'주행 중', en:'Driving'},
  {mode:'parked', key:'parked', ko:'주차중', en:'Parked'},
  {mode:'stale', key:'stale', ko:'차량 데이터 지연', en:'Vehicle data delayed'},
  {mode:'offline', key:'offline', ko:'통신 지연', en:'Communication delayed'},
  {mode:'cloud_error', key:'connection_unknown', ko:'연결 확인 불가', en:'Connection unavailable'},
  {mode:'unknown', key:'unknown', ko:'상태 확인 불가', en:'Status unavailable'}
];
export function debugDisplay(raw, now = Date.now(), lastGood = null) {
  const age = value => {
    const t = typeof value === 'string' ? Date.parse(value) : NaN;
    return Number.isFinite(t) && t <= now ? (now-t)/1000 : null;
  };
  const measured = age(raw.measured_at), telemetry = age(raw.last_received), sync = age(raw.last_sync);
  const connection = raw.cloud_status === 'error' || sync === null || sync > DEBUG_FRESHNESS.sync
    ? 'unknown' : telemetry === null ? 'unknown' : telemetry >= DEBUG_FRESHNESS.telemetry ? 'offline' : 'online';
  const stale = raw.stale === true || (measured !== null && measured > DEBUG_FRESHNESS.measurement);
  const key = measured === null ? 'unknown' : connection === 'offline' ? 'offline' : stale ? 'stale'
    : connection !== 'online' ? 'connection_unknown' : raw.onroad ? 'driving' : raw.charging ? 'charging'
    : raw.onroad === false ? 'parked' : 'unknown';
  const live = ['driving','charging','parked'].includes(key);
  // Keep the last healthy card contents, including power/ETA and visual mode.
  // Freshness changes only the status label, never the recorded measurements.
  const recorded = !live && lastGood ? lastGood : raw;
  const values = {...recorded, simulated:true, display_state:key, stale,
    doors_locked: recorded.doors_locked,
    open_doors: recorded.open_doors,
    estimated_range_km: recorded.estimated_range_km,
    measurement_age_s:measured, last_confirmed_state:raw.last_confirmed_state, last_confirmed_at:raw.last_confirmed_at, connection_state:connection,
    telemetry_age_s:telemetry, sync_age_s:sync};
  return values;
}

// Feature picker of the control panel: [section id, label]. 'always' groups stay visible.
export const DEBUG_SECTIONS = [
  ['all', '전체 보기'],
  ['3d', '3D 차량 (문·주행·오픈파일럿·충전 장면)'],
  ['doors', '잠금·도어'],
  ['battery', '배터리 잔량 (SOC)'],
  ['charger', '충전기·충전 계산'],
  ['display', '테마·언어'],
];
const DEBUG_SECTION_KEY = 'carrot-debug-section';
function storedDebugSection() {
  try {
    const saved = localStorage.getItem(DEBUG_SECTION_KEY);
    if (DEBUG_SECTIONS.some(([id]) => id === saved)) return saved;
  } catch {}
  return 'all';
}

export default class CarrotDebugDashboard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    this.state = {
      mode: 'charging', // 'charging' | 'parked' | 'driving'
      soc: 74,
      powerKw: 11,
      calcModel: 'smooth', // 'smooth' (3-Stage Hybrid Smoothing) | 'curve' (Option 1: Bottleneck) | 'simple' (Linear)
      noiseEnabled: false, // BMS quantization jitter simulation
      lang: 'ko',
      theme: 'auto',
      doors_locked: true, // true (잠김) | false (열림/미잠김)
      doors: {
        driver: false,         // 운전석 도어
        passenger: false,      // 조수석 도어
        rear_driver: false,    // 운전석 뒤 도어
        rear_passenger: false, // 조수석 뒤 도어
        trunk: false           // 트렁크
      },
      debugSection: storedDebugSection(), // control group shown in the panel (DEBUG_SECTIONS)
      cameraMode: 'auto',      // 'auto' (real if entities exist, fallback mock) | 'real' | 'mock'
      simStreamStatus: 'ok',   // 'ok' | 'front_only' | 'rear_only' | 'both_wait' | 'sync_drift' | 'dropped'
      selectedCameraDevice: '',
      simConnectDelayMs: 600,
      simPtsOffsetMs: 0,
      simMissingStream: 'none',
      simFailOnRetry: false
    };
    this.smoothState = null;
    this._noiseTimer = null;
    this._userThemeSelected = false;
    this.cameraModal = null;
  }

  getEffectiveTheme(theme = this.state.theme) {
    if (theme === 'light' || theme === 'dark') return theme;
    const isDark = this._hass?.themes?.darkMode ?? window.matchMedia('(prefers-color-scheme: dark)').matches;
    return isDark ? 'dark' : 'light';
  }

  connectedCallback() {
    this.style.display = 'block';
    if (!this._userThemeSelected) {
      this.state.theme = this.getEffectiveTheme('auto');
    }
    this.render();
    this._pullOff?.();this._pullOff=enablePull(this);
    clearInterval(this.freshnessTimer);
    this.freshnessTimer=setInterval(()=>this.applyDebugTelemetry(),30000);
  }

  disconnectedCallback(){
    this._pullOff?.();this._pullOff=null;
    clearInterval(this.freshnessTimer);
    clearInterval(this._simMonitor);
    this.stop3dSimulation?.();
    if (this._noiseTimer) {
      clearInterval(this._noiseTimer);
      this._noiseTimer = null;
    }
    if (this.cameraModal) {
      this.cameraModal.destroy();
      this.cameraModal = null;
    }
  }

  setConfig(config) {
    this.config = config || {};
    if (this.config.initial_soc != null) this.state.soc = Number(this.config.initial_soc);
    if (this.config.initial_charging != null) this.state.mode = this.config.initial_charging ? 'charging' : 'parked';
    this.render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this.dashCard) {
      this.dashCard._hass = hass;
    }
    this.updateCameraDevicesUI();
    if (!this._userThemeSelected) {
      const haTheme = this.getEffectiveTheme('auto');
      if (this.getAttribute('data-theme') !== haTheme) {
        this.applyTheme(haTheme, true);
      }
    }
  }

  getCardSize() {
    return 14;
  }

  getGridOptions() {
    return { columns: 36, rows: 'auto', min_columns: 6 };
  }

  formatDuration(seconds) {
    if (seconds == null) return '—';
    if (seconds <= 0) return '완료';
    const totalMins = Math.round(seconds / 60);
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    if (h === 0) return `${m}분`;
    return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
  }

  formatTime(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    return !Number.isNaN(d.getTime())
      ? d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
      : '—';
  }

  applyDebugTelemetry() {
    if (!this.dashCard) return;

    const currentKwh = (this.state.soc / 100) * BMS_CAPACITY;
    const impaired=['stale','unknown','offline','cloud_error'].includes(this.state.mode);
    const lastMode=impaired?(this.lastGood?.mode||null):this.state.mode;
    const isCharging=lastMode==='charging';
    const isDriving=lastMode==='driving';
    const now=Date.now();
    if(this.scenarioMode!==this.state.mode){this.scenarioMode=this.state.mode;this.scenarioAt=now;}
    const measuredAt=this.state.mode==='unknown'?null:new Date(impaired?this.scenarioAt-(this.state.mode==='stale'?2400000:this.state.mode==='offline'?600000:30000):now).toISOString();
    const receivedAt=new Date(this.state.mode==='offline'?this.scenarioAt-600000:this.state.mode==='cloud_error'?this.scenarioAt-30000:now-30000).toISOString();

    // Noise Simulation: If enabled during charging, simulate BMS quantization noise
    let simulatedInputKw = this.state.powerKw;
    let isNoisy = false;
    if (this.state.noiseEnabled && isCharging && !impaired) {
      isNoisy = true;
      const isAc = this.state.powerKw <= 11;
      const maxJitter = isAc ? 1.6 : Math.max(8.0, this.state.powerKw * 0.15);
      const jitter = (Math.random() * 2 - 1) * maxJitter;
      simulatedInputKw = Math.max(0.8, Number((this.state.powerKw + jitter).toFixed(1)));
    }

    if (!isCharging) {
      this.smoothState = null;
    }

    // 80% & 100% calculations (ID.4 Charging Curve + 3-Stage Hybrid Smoothing Option D)
    const {
      sec80, eta80, sec100, eta100,
      simpleSec80, simpleSec100, effectiveKw,
      rawSec80, rawEta80, rawSec100, rawEta100,
      powerSmooth, smoothState
    } = estimateChargingTimesWithCurve(
      this.state.soc,
      simulatedInputKw,
      BMS_CAPACITY,
      now,
      this.state.calcModel || 'smooth',
      this.smoothState
    );
    this.smoothState = smoothState;

    if (isDriving) {
      this.simulatedParkingAt = null;
    } else if (!this.simulatedParkingAt) {
      this.simulatedParkingAt = new Date(this.scenarioAt - (this.state.mode === 'parked' ? 45 * 60000 : 0)).toISOString();
    }

    const v = {
      stale: this.state.mode === 'stale',
      simulated: true,
      state_version: 1,
      vehicle_state: this.state.mode,
      state_reason: this.state.mode === 'stale' ? 'battery_measurement_expired' : this.state.mode === 'unknown' ? 'motion_unavailable' : 'stationary_energy_increase',
      last_confirmed_state: this.lastGood?.mode || null,
      last_confirmed_at: this.lastGood ? (impaired && measuredAt ? measuredAt : this.lastGood.at) : null,
      state_evaluated_at: new Date().toISOString(),
      measured_at: measuredAt,
      last_received: receivedAt,
      gps_measured_at: measuredAt,
      field_measured_at: Object.fromEntries(['battery_wh','outside_temp_c','aux_voltage','ac_on'].map(k=>[k,measuredAt])),
      last_sync: new Date(this.state.mode==='cloud_error'?this.scenarioAt-30000:now).toISOString(),
      cloud_status: this.state.mode==='cloud_error'?'error':'ok',
      speed_kph: isDriving?(this.sim3d?.speed ?? 42):0,
      soc_percent: this.state.soc,
      battery_kwh: currentKwh,
      soc_capacity_kwh: BMS_CAPACITY,
      charging: isCharging,
      onroad: isDriving,
      odometer_km: 76233,
      month_distance_km: 1248,
      month_charge_kwh: 155.9,
      month_charge_cost: 48068,
      month_slow_kwh: 45.5,
      month_fast_kwh: 110.4,
      outside_temp_c: 24,
      battery_temperature_c: isCharging ? 31.5 : 22.5,
      // Simulated 12V: DC-DC voltage while the car is active, a normal resting value otherwise.
      aux_voltage: (isCharging || isDriving) ? 13.8 : 12.5,
      aux_level: (isCharging || isDriving) ? null : 'ok',
      aux_level_reason: (isCharging || isDriving) ? 'active' : 'ok',
      aux_low_minutes: 0,
      aux_age_s: measuredAt ? Math.max(0, Math.round((now - Date.parse(measuredAt)) / 1000)) : null,
      ac_on: true,
      blower_level: 2,
      parking_latitude: 37.5665,
      parking_longitude: 126.9780,
      parking_at: this.simulatedParkingAt || new Date(this.scenarioAt).toISOString(),
      latitude: 37.5665,
      longitude: 126.9780
    };

    const openDoorsList = [];
    if (this.state.doors?.driver) openDoorsList.push('운전석 도어');
    if (this.state.doors?.passenger) openDoorsList.push('조수석 도어');
    if (this.state.doors?.rear_driver) openDoorsList.push('운전석 뒤 도어');
    if (this.state.doors?.rear_passenger) openDoorsList.push('조수석 뒤 도어');
    if (this.state.doors?.trunk) openDoorsList.push('트렁크');

    const anyDoorOpen = openDoorsList.length > 0;
    const isLocked = !anyDoorOpen && (this.state.doors_locked !== false);
    v.doors_locked = isLocked;
    v.open_doors = openDoorsList;
    v.door_driver_open = !!this.state.doors?.driver;
    v.door_passenger_open = !!this.state.doors?.passenger;
    v.door_rear_driver_open = !!this.state.doors?.rear_driver;
    v.door_rear_passenger_open = !!this.state.doors?.rear_passenger;
    v.trunk_open = !!this.state.doors?.trunk;

    // sensor.id_4_estimated_range_km (approx 4.6km per 1% SOC on ID.4 78kWh)
    v.estimated_range_km = Math.round(this.state.soc * 4.6);

    v.cloud_raw_state = {device_id:'simulated-debug',onroad:v.onroad?1:0,updated_at:receivedAt};

    if (isCharging) {
      const displayKw = (this.state.soc >= 100)
        ? 0.0
        : ((this.state.calcModel === 'smooth' && powerSmooth != null)
          ? Number(Math.min(powerSmooth, ID4_CHARGING_CURVE_KW[Math.min(100, Math.max(1, Math.round(this.state.soc)))]).toFixed(1))
          : (effectiveKw != null ? Number(effectiveKw.toFixed(1)) : simulatedInputKw));

      v.charge_power_kw = displayKw;
      v.charge_power_w = Math.round(displayKw * 1000);
      v.charger_max_kw = this.state.powerKw;
      v.time_to_80_s = Math.round(this.state.soc) < 80 ? sec80 : 0;
      v.eta_80 = eta80;
      v.time_to_100_s = this.state.soc >= 100 ? 0 : sec100;
      v.eta_100 = this.state.soc >= 100 ? new Date().toISOString() : eta100;
      v.calc_model = this.state.calcModel || 'smooth';
      v.simple_sec80 = simpleSec80;
      v.simple_sec100 = simpleSec100;
      v.raw_sec80 = rawSec80;
      v.raw_sec100 = rawSec100;
      v.raw_eta80 = rawEta80;
      v.raw_eta100 = rawEta100;
      v.power_smooth = powerSmooth;
      v.simulated_input_kw = simulatedInputKw;
      v.effective_kw = displayKw;
      v.emergency_charging = !impaired && (displayKw <= 1.5);

      // Real-time Charging Session Energy & Cost (280 KRW/kWh slow <=11kW, 320 KRW/kWh fast >11kW)
      if (this.chargeSessionStartKwh == null || this.chargeSessionStartMode !== 'charging') {
        this.chargeSessionStartKwh = currentKwh;
        this.chargeSessionStartMode = 'charging';
        this.chargeSessionFast = false;
      }
      if (currentKwh < this.chargeSessionStartKwh) {
        this.chargeSessionStartKwh = currentKwh;
      }
      if (displayKw > 11) {
        this.chargeSessionFast = true;
      }
      const sessionChargedKwh = Number((currentKwh - this.chargeSessionStartKwh).toFixed(2));
      const isFastCharge = Boolean(this.chargeSessionFast);
      const unitPrice = isFastCharge ? 320 : 280;
      const sessionCost = Math.round(sessionChargedKwh * unitPrice);

      v.session_charge_kwh = sessionChargedKwh;
      v.session_charge_cost = sessionCost;
      v.session_charge_price = unitPrice;
    } else {
      this.chargeSessionStartKwh = null;
      this.chargeSessionStartMode = null;
      this.chargeSessionFast = false;
      v.session_charge_kwh = null;
      v.session_charge_cost = null;
      v.session_charge_price = null;
      v.charge_power_kw = 0;
      v.charge_power_w = 0;
      v.charger_max_kw = 0;
      v.effective_kw = 0;
      v.emergency_charging = false;
      v.time_to_80_s = null;
      v.eta_80 = null;
      v.time_to_100_s = null;
      v.eta_100 = null;
    }

    const batteryHistory = generateMockBatteryHistory(this.state.soc, isCharging, isDriving, now);
    v.battery_history = batteryHistory;

    const sim=this.sim3d;
    if(sim){
      v.light_low_beam_requested=sim.lowBeam;
      // Same value the integration's binary_sensor.<vehicle>_enabled reports (openpilot engaged).
      v.enabled=!!sim.openpilot;
      v.field_measured_at.light_low_beam_requested=new Date(now-(sim.expired?181000:0)).toISOString();
      this.dashCard.config.vehicle_3d=sim.enabled;
      const model=sim.missing?'/carrot_ha_models/debug-missing.glb':this.config?.vehicle_3d_model;
      if(this.dashCard.config.vehicle_3d_model!==model){
        // Model-option changes deliberately remount through the owner's normal disabled path.
        // Ordinary telemetry updates keep the existing container and canvas untouched.
        this.dashCard.config.vehicle_3d=false;
        this.dashCard.render();
        this.dashCard.config.vehicle_3d=sim.enabled;
        this.dashCard.config.vehicle_3d_model=model;
      }
    }
    const displayed=debugDisplay(v,Date.now(),this.lastGood?.values);
    // Simulate the receiver's 180-second low-beam expiry, including retained snapshots.
    if(sim){displayed.light_low_beam_requested=sim.lowBeam&&!sim.expired;
      displayed.field_measured_at={...displayed.field_measured_at,light_low_beam_requested:v.field_measured_at.light_low_beam_requested};}
    if(['charging','driving','parked'].includes(displayed.display_state))this.lastGood={mode:displayed.display_state,at:measuredAt,values:{...displayed}};
    this.dashCard.v = {
      ...displayed,
      battery_history: batteryHistory,
      debug_raw: v,
      doors_locked: displayed.doors_locked ?? isLocked,
      open_doors: displayed.open_doors ?? openDoorsList,
      estimated_range_km: displayed.estimated_range_km ?? v.estimated_range_km
    };
    this.dashCard.busy = false;
    this.dashCard.render();
    if ((displayed.display_state === 'driving' || displayed.onroad) && this.cameraModal && this.cameraModal.isOpen) {
      this.cameraModal.setState('stopped', this.state.lang === 'en' ? 'Driving detected: camera monitoring automatically stopped for safety.' : '차량 주행 감지됨 — 안전을 위해 카메라 모니터링이 자동 종료되었습니다.');
      this.cameraModal.cleanupSession();
    }
    this.updateInspectorReadout(displayed, displayed.time_to_80_s, displayed.time_to_100_s, displayed.eta_100);
  }

  updateInspectorReadout(v, sec80, sec100, eta100) {
    const el80 = this.shadowRoot.querySelector('#inspect80');
    const el100 = this.shadowRoot.querySelector('#inspect100');
    const elEta = this.shadowRoot.querySelector('#inspectEta');
    const elSpeed = this.shadowRoot.querySelector('#inspectSpeed');
    const elKwh = this.shadowRoot.querySelector('#inspectKwh');
    const elCharger = this.shadowRoot.querySelector('#inspectCharger');
    const elEffective = this.shadowRoot.querySelector('#inspectEffective');
    const elIntake = this.shadowRoot.querySelector('#effectiveIntakeVal');
    const elSocLabel = this.shadowRoot.querySelector('#effectiveSocLabel');
    const elEmergency = this.shadowRoot.querySelector('#inspectEmergency');
    const elEmergencyNotice = this.shadowRoot.querySelector('#emergencyNotice');

    if (elSocLabel) {
      elSocLabel.textContent = `${this.state.soc}%`;
    }

    const curveVal = ID4_CHARGING_CURVE_KW[Math.min(100, Math.max(1, Math.round(this.state.soc)))];
    const chargerKw = this.state.powerKw;
    const effectiveKw = Math.min(chargerKw, curveVal);
    const isThrottled = chargerKw > curveVal;
    const isEmergency = v.charging === true && !v.stale && (v.effective_kw <= 1.5);
    const isNoisy = this.state.noiseEnabled && v.charging === true && !v.stale;

    if (elIntake) {
      if (v.charging === true) {
        if (this.state.soc >= 100) {
          elIntake.innerHTML = '<span style="color:#94a3b8;">완충됨 (0.0 kW)</span>';
        } else if (isEmergency) {
          elIntake.innerHTML = `<span style="color:#ef4444;font-weight:700;">${(v.charge_power_kw || effectiveKw).toFixed(1)} kW (비상충전 모드)</span>`;
        } else if (this.state.calcModel === 'smooth' && v.power_smooth != null) {
          elIntake.innerHTML = `<span style="color:#34d399;font-weight:700;">${v.charge_power_kw.toFixed(1)} kW</span> <small style="color:#94a3b8;font-size:10.5px;">(EMA 안정화: ${v.power_smooth.toFixed(1)} kW${isNoisy ? `, 순간 입력: ${v.simulated_input_kw?.toFixed(1)}kW` : ''})</small>`;
        } else if (isThrottled) {
          elIntake.innerHTML = `<span style="color:#f59e0b;font-weight:700;">${effectiveKw.toFixed(1)} kW</span> <small style="color:#94a3b8;font-size:10.5px;">(차량 커브 ${curveVal.toFixed(1)} kW 제한)</small>`;
        } else {
          elIntake.innerHTML = `<span style="color:#34d399;font-weight:700;">${(v.charge_power_kw || effectiveKw).toFixed(1)} kW</span> <small style="color:#94a3b8;font-size:10.5px;">(충전기 용량 100% 수전)</small>`;
        }
      } else {
        elIntake.innerHTML = '<span style="color:#94a3b8;">0.0 kW (충전 아님)</span>';
      }
    }

    if (elEmergencyNotice) {
      if (isEmergency) {
        elEmergencyNotice.style.display = 'block';
        elEmergencyNotice.textContent = '완속 충전기 미체결로 인한 1kW 비상충전 모드 진입으로 추정됩니다 (HA 엔터티 ON 조건).';
      } else {
        elEmergencyNotice.style.display = 'none';
      }
    }

    if (elEmergency) {
      if (v.charging === true) {
        if (v.stale === true) {
          elEmergency.innerHTML = '<span style="color:#94a3b8;">데이터 지연 (확인 불가)</span>';
        } else if (isEmergency) {
          elEmergency.innerHTML = '<span style="color:#ef4444;font-weight:700;">비상충전 감지 (≤1.5kW)</span>';
        } else {
          elEmergency.innerHTML = '<span style="color:#34d399;font-weight:600;">정상 충전</span>';
        }
      } else {
        elEmergency.innerHTML = '—';
      }
    }

    if (elCharger) {
      if (v.charging === true) {
        const noiseNote = isNoisy ? ` <small style="display:block;font-size:10.5px;color:#f59e0b;font-weight:normal;">(순간 노이즈 입력: ${v.simulated_input_kw?.toFixed(1)} kW)</small>` : '';
        elCharger.innerHTML = `<b>${chargerKw.toFixed(1)} kW</b>${noiseNote}`;
      } else {
        elCharger.innerHTML = '—';
      }
    }

    if (elEffective) {
      if (v.charging === true) {
        if (this.state.soc >= 100) {
          elEffective.innerHTML = '<b style="color:#94a3b8;">0.0 kW (완충)</b>';
        } else if (isEmergency) {
          elEffective.innerHTML = `<b style="color:#ef4444;">${(v.charge_power_kw || effectiveKw).toFixed(1)} kW</b> <small style="display:block;font-size:10.5px;color:#f87171;font-weight:normal;">(비상충전 감지)</small>`;
        } else if (this.state.calcModel === 'smooth' && v.power_smooth != null) {
          elEffective.innerHTML = `<b style="color:#34d399;">${v.charge_power_kw.toFixed(1)} kW</b> <small style="display:block;font-size:10.5px;color:#34d399;font-weight:normal;">(EMA 평활화 적용${isThrottled ? ' · 커브제한' : ''})</small>`;
        } else if (isThrottled) {
          elEffective.innerHTML = `<b style="color:#f59e0b;">${effectiveKw.toFixed(1)} kW</b> <small style="display:block;font-size:10.5px;color:#94a3b8;font-weight:normal;">(커브 ${curveVal.toFixed(1)}kW 병목)</small>`;
        } else {
          elEffective.innerHTML = `<b style="color:#34d399;">${(v.charge_power_kw || effectiveKw).toFixed(1)} kW</b>`;
        }
      } else {
        elEffective.innerHTML = '—';
      }
    }

    if (el80) {
      if (v.charging === true) {
        if (v.soc_percent >= 80) {
          el80.innerHTML = '<span class="text-amber-400">도달 완료 (80% 바 자동 숨김)</span>';
        } else {
          let comp = '';
          if (this.state.calcModel === 'smooth' && v.raw_sec80 != null && v.raw_sec80 !== sec80) {
            comp = `<small style="display:block;font-size:11px;font-weight:normal;color:#f59e0b;margin-top:2px">원시 순간치: ${this.formatDuration(v.raw_sec80)} (${sec80 > v.raw_sec80 ? '+' : ''}${Math.round((sec80 - v.raw_sec80)/60)}분 차이)</small>`;
          } else if (v.simple_sec80 != null && this.state.calcModel !== 'simple' && v.simple_sec80 !== sec80) {
            comp = `<small style="display:block;font-size:11px;font-weight:normal;color:#94a3b8;margin-top:2px">단순 선형: ${this.formatDuration(v.simple_sec80)} (${sec80 > v.simple_sec80 ? '+' : ''}${Math.round((sec80 - v.simple_sec80)/60)}분)</small>`;
          }
          el80.innerHTML = `<b>${this.formatDuration(sec80)}</b>${comp}`;
        }
      } else {
        el80.innerHTML = '—';
      }
    }
    if (el100) {
      if (v.charging === true) {
        let comp = '';
        if (this.state.calcModel === 'smooth' && v.raw_sec100 != null && v.raw_sec100 !== sec100) {
          comp = `<small style="display:block;font-size:11px;font-weight:normal;color:#f59e0b;margin-top:2px">원시 순간치: ${this.formatDuration(v.raw_sec100)} (${sec100 > v.raw_sec100 ? '+' : ''}${Math.round((sec100 - v.raw_sec100)/60)}분 차이)</small>`;
        } else if (v.simple_sec100 != null && this.state.calcModel !== 'simple' && v.simple_sec100 !== sec100) {
          comp = `<small style="display:block;font-size:11px;font-weight:normal;color:#94a3b8;margin-top:2px">단순 선형: ${this.formatDuration(v.simple_sec100)} (${sec100 > v.simple_sec100 ? '+' : ''}${Math.round((sec100 - v.simple_sec100)/60)}분)</small>`;
        }
        el100.innerHTML = `<b>${this.formatDuration(sec100)}</b>${comp}`;
      } else {
        el100.innerHTML = '—';
      }
    }
    if (elEta) {
      if (v.charging === true) {
        let rawEtaComp = '';
        if (this.state.calcModel === 'smooth' && v.raw_eta100 && v.raw_eta100 !== eta100) {
          rawEtaComp = `<small style="display:block;font-size:10.5px;color:#f59e0b;font-weight:normal;">원시 ETA: ${this.formatTime(v.raw_eta100)} (널뛰기 중)</small>`;
        }
        elEta.innerHTML = `<b>${this.formatTime(eta100)}</b>${rawEtaComp}`;
      } else {
        elEta.innerHTML = '—';
      }
    }
    if (elSpeed) {
      if (v.charging === true) {
        const isFast = v.charge_power_kw >= 11;
        elSpeed.innerHTML = isFast
          ? '<span style="color:#60a5fa;font-weight:700">고속 충전 (2.2초 주기)</span>'
          : '<span style="color:#34d399;font-weight:700">완속 충전 (4.4초 주기)</span>';
      } else if (v.onroad === true) {
        elSpeed.innerHTML = '<span style="color:#38bdf8;font-weight:700">주행 방전 (역방향 2.5초)</span>';
      } else {
        elSpeed.textContent = v.display_state==='parked'?'주차 · 정적 표시':'최신 측정 없음 · 애니메이션 중단';
      }
    }
    if (elKwh) {
      elKwh.innerHTML = `<b>${(v.battery_kwh || 0).toFixed(1)}</b> / ${BMS_CAPACITY} kWh`;
    }
    const elModel = this.shadowRoot.querySelector('#inspectModel');
    if (elModel) {
      if (this.state.calcModel === 'smooth') {
        elModel.innerHTML = '<span style="color:#34d399;font-weight:700;">ID.4 커브 + 3단계 스무딩 (안정화)</span>';
      } else if (this.state.calcModel === 'curve') {
        elModel.innerHTML = '<span style="color:#f59e0b;font-weight:700;">ID.4 커브 (원시값 - 널뛰기 발생)</span>';
      } else {
        elModel.innerHTML = '<span style="color:#94a3b8;">기존 단순 선형</span>';
      }
    }
  }

  render() {
    if (!this.shadowRoot) return;

    this._cameraUiSignature = null;
    this.shadowRoot.innerHTML = `
      <style>
        /* Same surfaces, ink and accent as the vehicle dashboard above it. */
        :host {
          --p-bg: #111317; --p-surface: #181b20; --p-raised: #23272e; --p-ink: #f3f4f6; --p-muted: #8b919a;
          --p-accent: #2f7bff; --p-warn: #ff4d4f;
          display: block;
          container-type: inline-size;
          container-name: carrot-debug;
          max-width: 1760px;
          margin: 0 auto;
          color: var(--p-ink);
          font-family: Pretendard, 'Noto Sans KR', Inter, system-ui, sans-serif;
        }
        :host([data-theme="light"]) {
          --p-bg: #f1f1ef; --p-surface: #ffffff; --p-raised: #eff1f4; --p-ink: #0b0e12; --p-muted: #69707a;
          --p-accent: #1260e8; --p-warn: #c9362b;
        }
        .debug-container { display: flex; flex-direction: column; gap: 16px; padding: 8px; }
        .preview-pane { min-width: 0; }
        .pane-badge { padding: 0 4px 10px; color: var(--p-muted); font-size: 13px; font-weight: 600; }
        #dashSlot { border-radius: 28px; overflow: hidden; }
        #dashSlot > * { display: block; width: 100%; }

        .debug-panel { display: flex; flex-direction: column; gap: 16px; padding: 20px; border-radius: 28px; background: var(--p-bg); box-sizing: border-box; min-width: 0; }
        .panel-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .panel-header h3 { margin: 0; font-size: 20px; font-weight: 750; }
        .section-picker { display: flex; align-items: center; gap: 12px; color: var(--p-muted); font-size: 13px; }
        .controls-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
        .control-group, .inspector-box { min-width: 0; padding: 16px; border-radius: 22px; background: var(--p-surface); box-sizing: border-box; }
        .control-group { display: flex; flex-direction: column; gap: 12px; }
        .control-group[data-section="always"], #sim3d, .inspector-box { grid-column: 1 / -1; }

        /* Feature picker: only the chosen group (plus 'always') is shown. */
        .debug-panel[data-show="3d"] [data-section]:not([data-section="always"]):not([data-section="3d"]),
        .debug-panel[data-show="doors"] [data-section]:not([data-section="always"]):not([data-section="doors"]),
        .debug-panel[data-show="battery"] [data-section]:not([data-section="always"]):not([data-section="battery"]),
        .debug-panel[data-show="charger"] [data-section]:not([data-section="always"]):not([data-section="charger"]),
        .debug-panel[data-show="display"] [data-section]:not([data-section="always"]):not([data-section="display"]) { display: none; }

        .group-label { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 15px; font-weight: 700; }
        .group-label .value { color: var(--p-accent); font-variant-numeric: tabular-nums; }
        .charger-section-title, .preset-label, .note { color: var(--p-muted); font-size: 12.5px; line-height: 1.5; }
        .preset-label { white-space: nowrap; }
        .note .warn { color: var(--p-warn); font-weight: 600; }
        .slider-label { display: flex; justify-content: space-between; color: var(--p-muted); font-size: 12.5px; }
        .sub-note { padding: 10px 12px; border-radius: 14px; background: var(--p-raised); }

        .debug-panel button { min-height: 40px; padding: 8px 14px; border: 0; border-radius: 14px; background: var(--p-raised); color: var(--p-ink); font: inherit; font-size: 13px; font-weight: 600; line-height: 1.25; word-break: keep-all; cursor: pointer; transition: background-color .2s, transform .16s; }
        .debug-panel button:hover { background: color-mix(in srgb, var(--p-ink) 8%, var(--p-raised)); }
        .debug-panel button:active { transform: scale(.97); }
        .debug-panel button.active { background: var(--p-accent); color: #ffffff; }
        .debug-panel #btnLockFalse.active { background: var(--p-warn); }
        .debug-panel button small { display: block; margin-top: 2px; font-size: 11.5px; font-weight: 500; opacity: .75; }
        .debug-panel button:focus-visible, .debug-panel select:focus-visible, .debug-panel input:focus-visible, .debug-panel summary:focus-visible { outline: 2px solid var(--p-accent); outline-offset: 2px; }
        .btn-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .btn-group > button { flex: 1 1 auto; }
        .btn-group:has([data-mode]) { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); }
        .btn-group:has([data-scenario]) { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
        .door-toggle-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 6px; }
        .door-btn { display: flex; align-items: center; justify-content: center; gap: 8px; }
        .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--p-muted); opacity: .5; }
        .door-btn.door-open .dot { background: var(--p-warn); opacity: 1; }

        .debug-panel select { flex: 1; min-width: 0; min-height: 44px; padding: 0 14px; border: 0; border-radius: 14px; background: var(--p-raised); color: var(--p-ink); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
        .preset-dropdown-row { display: flex; align-items: center; gap: 12px; }
        input[type="range"] { width: 100%; height: 28px; margin: 0; accent-color: var(--p-accent); cursor: pointer; }

        #sim3d { font-size: 13px; }
        #sim3d .btn-group > button[data-sim] { flex: 0 0 auto; }
        #sim3d label { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding-right: 8px; white-space: nowrap; }
        #sim3d label:has(#simSpeed) { display: flex; }
        #sim3d input[type="checkbox"] { width: 18px; height: 18px; margin: 0; accent-color: var(--p-accent); }
        #sim3d #simView, #sim3d #simProgress, #sim3d summary { color: var(--p-muted); font-size: 12.5px; }
        #sim3d #simResults { max-height: 160px; margin: 4px 0 0; padding-left: 18px; overflow-y: auto; font-size: 12px; }

        .inspector-box { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 16px; }
        .inspect-item > span { display: block; margin-bottom: 4px; color: var(--p-muted); font-size: 12.5px; }
        /* The readout marks its values with fixed colours meant for the old dark box. */
        .inspect-item strong, .inspect-item strong * { color: var(--p-ink) !important; font-size: 15px; }
        .inspect-item strong small { color: var(--p-muted) !important; font-size: 12px !important; }

        /* Desktop: dashboard and controls side by side, the dashboard stays in view while the
           controls scroll. Only when the dashboard still gets its desktop width (820px+). */
        @container carrot-debug (min-width: 1300px) {
          .debug-container { display: grid; grid-template-columns: minmax(840px, 1fr) minmax(400px, 500px); align-items: start; }
          .preview-pane { position: sticky; top: calc(var(--header-height, 56px) + 12px); max-height: calc(100vh - var(--header-height, 56px) - 24px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--p-raised) transparent; }
          .controls-grid { grid-template-columns: minmax(0, 1fr); }
        }
        @container carrot-debug (max-width: 760px) {
          .debug-panel { padding: 14px; border-radius: 22px; }
          .controls-grid { grid-template-columns: minmax(0, 1fr); }
          .section-picker { flex-direction: column; align-items: stretch; gap: 8px; }
          .btn-group:has([data-mode]), .btn-group:has([data-scenario]) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (prefers-reduced-motion: reduce) { .debug-panel button { transition: none; } }
      </style>

      <div class="debug-container">
        <!-- Top: Live Cloned Carrot Dashboard -->
        <div class="preview-pane">
          <div class="pane-badge">실제 대시보드 화면 · 가상 데이터</div>
          <div id="dashSlot"></div>
        </div>

        <!-- Bottom: Interactive Developer Control Panel -->
        <div class="debug-panel" data-show="${this.state.debugSection}">
          <div class="panel-header">
            <h3>시뮬레이터</h3>
            <button id="btnReset" class="reset-btn">기본값 리셋</button>
          </div>
          <label class="section-picker">
            <span>테스트할 기능</span>
            <select id="debugSection" aria-label="테스트할 기능">
              ${DEBUG_SECTIONS.map(([id,label])=>`<option value="${id}"${this.state.debugSection===id?' selected':''}>${label}</option>`).join('')}
            </select>
          </label>

          <div class="controls-grid">

            <!-- Group 1: 차량 운행/충전 모드 -->
            <div class="control-group" data-section="always">
              <div class="group-label">
                <span>차량 동작 모드</span>
              </div>
              <div class="btn-group">
                ${DEBUG_MODES.map(item=>`<button data-mode="${item.mode}" class="${this.state.mode===item.mode?(item.mode==='charging'?'active charge':'active'):''}">${item[this.state.lang==='en'?'en':'ko']}</button>`).join('')}
              </div>
              <div class="note">대시보드 화면은 실제와 같은 코드이고, 값만 여기서 바꿉니다.</div>
            </div>

            ${simulatorMarkup()}

            <!-- 차량 잠금 상태 -->
            <div class="control-group" data-section="doors">
              <div class="group-label">
                <span>차량 잠금 상태</span>
                <span class="value" id="lockStatusVal">${this.state.doors_locked !== false ? '잠김 (정상)' : '열림 (경고)'}</span>
              </div>
              <div class="btn-group">
                <button id="btnLockTrue" class="${this.state.doors_locked !== false ? 'active' : ''}">도어 잠김 (정상)</button>
                <button id="btnLockFalse" class="${this.state.doors_locked === false ? 'active charge' : ''}">도어 열림/미잠김 (경고)</button>
              </div>

              <!-- 가상 개별 도어 개폐 제어 (실제 5개 도어 엔터티 반영) -->
              <div class="charger-section-title">가상 개별 도어 개폐 제어 (5개 도어)</div>
              <div class="door-toggle-grid">
                <button class="door-btn ${this.state.doors?.driver ? 'door-open' : ''}" data-door="driver">
                  <i class="dot" aria-hidden="true"></i>
                  <span>운전석</span>
                </button>
                <button class="door-btn ${this.state.doors?.passenger ? 'door-open' : ''}" data-door="passenger">
                  <i class="dot" aria-hidden="true"></i>
                  <span>조수석</span>
                </button>
                <button class="door-btn ${this.state.doors?.rear_driver ? 'door-open' : ''}" data-door="rear_driver">
                  <i class="dot" aria-hidden="true"></i>
                  <span>운전석 뒤</span>
                </button>
                <button class="door-btn ${this.state.doors?.rear_passenger ? 'door-open' : ''}" data-door="rear_passenger">
                  <i class="dot" aria-hidden="true"></i>
                  <span>조수석 뒤</span>
                </button>
                <button class="door-btn ${this.state.doors?.trunk ? 'door-open' : ''}" data-door="trunk">
                  <i class="dot" aria-hidden="true"></i>
                  <span>트렁크</span>
                </button>
              </div>
              <div class="btn-group">
                <button id="btnAllDoorsClose">모든 도어 닫기</button>
                <button id="btnAllDoorsOpen">모든 도어 열기</button>
              </div>

            </div>

            <!-- Group 2: 배터리 SOC 잔량 슬라이더 -->
            <div class="control-group" data-section="battery">
              <div class="group-label">
                <span>배터리 잔량 (SOC)</span>
                <span id="socVal" class="value">${this.state.soc}%</span>
              </div>
              <input id="socSlider" type="range" min="5" max="100" value="${this.state.soc}" step="1">
              <div class="preset-dropdown-row">
                <span class="preset-label">빠른 프리셋</span>
                <select id="socSelect" class="preset-select" aria-label="배터리 잔량 프리셋">
                  <option value="" disabled ${![20, 50, 74, 80, 85, 100].includes(this.state.soc) ? 'selected' : ''}>직접 조절 중 (${this.state.soc}%)</option>
                  <option value="20" ${this.state.soc === 20 ? 'selected' : ''}>20% (경고 · 저전압)</option>
                  <option value="50" ${this.state.soc === 50 ? 'selected' : ''}>50% (평균 잔량)</option>
                  <option value="74" ${this.state.soc === 74 ? 'selected' : ''}>74% (현재 ID.4 시뮬레이션)</option>
                  <option value="80" ${this.state.soc === 80 ? 'selected' : ''}>80% (충전 목표 기준선)</option>
                  <option value="85" ${this.state.soc === 85 ? 'selected' : ''}>85% (80% 초과 구간)</option>
                  <option value="100" ${this.state.soc === 100 ? 'selected' : ''}>100% (완충 완료)</option>
                </select>
              </div>
            </div>

            <!-- Group 3: 충전기 사양 선택 (EVSE Presets) & 충전 전력 -->
            <div class="control-group" data-section="charger">
              <div class="group-label">
                <span>충전기 사양 (EVSE Spec)</span>
                <span id="powerVal" class="value">${this.state.powerKw.toFixed(1)} kW</span>
              </div>

              <!-- 완속 (AC) / 비상 충전 버튼군: 1, 3, 7, 11 kW -->
              <div class="charger-section-title">완속 충전기 (AC) & 비상 충전</div>
              <div class="btn-group">
                <button data-charger="1" class="${Math.abs(this.state.powerKw - 1) < 0.1 ? 'active charge' : ''}">1 kW<small>비상충전중</small></button>
                <button data-charger="3" class="${Math.abs(this.state.powerKw - 3) < 0.1 ? 'active charge' : ''}">3 kW<small>비상 220V</small></button>
                <button data-charger="7" class="${Math.abs(this.state.powerKw - 7) < 0.1 ? 'active charge' : ''}">7 kW<small>표준 완속</small></button>
                <button data-charger="11" class="${Math.abs(this.state.powerKw - 11) < 0.1 ? 'active charge' : ''}">11 kW<small>공용/심야 완속</small></button>
              </div>

              <!-- 급속 / 초급속 (DC) 버튼군: 50, 100, 350, 500 kW -->
              <div class="charger-section-title">급속 / 초급속 충전기 (DC)</div>
              <div class="btn-group">
                <button data-charger="50" class="${Math.abs(this.state.powerKw - 50) < 0.1 ? 'active charge' : ''}">50 kW<small>일반 급속</small></button>
                <button data-charger="100" class="${Math.abs(this.state.powerKw - 100) < 0.1 ? 'active charge' : ''}">100 kW<small>고속 급속</small></button>
                <button data-charger="350" class="${Math.abs(this.state.powerKw - 350) < 0.1 ? 'active charge' : ''}">350 kW<small>초급속 (E-pit)</small></button>
                <button data-charger="500" class="${Math.abs(this.state.powerKw - 500) < 0.1 ? 'active charge' : ''}">500 kW<small>메가와트급</small></button>
              </div>

              <!-- 충전기 출력 슬라이더 (1kW ~ 500kW) -->
              <div>
                <div class="slider-label">
                  <span>충전기 정격 출력 미세조절</span>
                  <span id="sliderValLabel">${this.state.powerKw.toFixed(1)} kW</span>
                </div>
                <input id="powerSlider" type="range" min="1.0" max="500.0" value="${this.state.powerKw}" step="1">
              </div>

              <!-- 실시간 인입 전력 피드백 -->
              <div class="note sub-note">
                <b>현재 배터리(<span id="effectiveSocLabel">${this.state.soc}%</span>) 실제 인입 전력</b>: <span id="effectiveIntakeVal">—</span>
                <div id="emergencyNotice" class="warn" style="display:none"></div>
                <div>
                  * 차량 수전 한계(ID.4 커브)와 충전기 출력(P_charger)의 병목 min(P_charger, P_curve)으로 자동 산출됩니다.
                </div>
              </div>
            </div>

            <!-- Group 5: 테마 & 언어 -->
            <div class="control-group" data-section="display">
              <div class="group-label">
                <span>디스플레이 환경</span>
              </div>
              <div class="btn-group">
                <button id="btnThemeToggle">${this.state.theme === 'dark' ? '테마: 다크' : '테마: 라이트'}</button>
                <button id="btnLangToggle">${this.state.lang === 'ko' ? '언어: 한국어 (KO)' : 'Language: English (EN)'}</button>
              </div>
              <div class="note">
                라이트/다크 테마 및 언어 변경 시 마커와 카드 대비를 즉시 확인합니다.
              </div>
            </div>

            <!-- Live Inspector Box -->
            <div class="inspector-box" data-section="charger">
              <div class="inspect-item">
                <span>80% 도달 소요시간</span>
                <strong id="inspect80">—</strong>
              </div>
              <div class="inspect-item">
                <span>100% 완료 소요시간</span>
                <strong id="inspect100">—</strong>
              </div>
              <div class="inspect-item">
                <span>예상 완료시각 (ETA)</span>
                <strong id="inspectEta">—</strong>
              </div>
              <div class="inspect-item">
                <span>동작 모드 & 스윕 속도</span>
                <strong id="inspectSpeed">—</strong>
              </div>
              <div class="inspect-item">
                <span>선택 충전기 사양</span>
                <strong id="inspectCharger">—</strong>
              </div>
              <div class="inspect-item">
                <span>실제 수전 전력 (P_eff)</span>
                <strong id="inspectEffective">—</strong>
              </div>
              <div class="inspect-item">
                <span>비상 충전 모드 추정</span>
                <strong id="inspectEmergency">—</strong>
              </div>
              <div class="inspect-item">
                <span>저장 배터리 용량</span>
                <strong id="inspectKwh">—</strong>
              </div>
              <div class="inspect-item">
                <span>계산 방식</span>
                <strong id="inspectModel">ID.4 커브 (옵션 1: 병목)</strong>
              </div>
            </div>

          </div>
        </div>
      </div>
    `;

    this.mountDashboard();
    this.bindEvents();
    installSimulator(this);
    this.applyTheme(this.state.theme);
    this.applyDebugTelemetry();
  }

  applyTheme(theme, syncDashCard = true) {
    if (theme) {
      this.state.theme = (theme === 'auto') ? this.getEffectiveTheme('auto') : theme;
    }
    const currentTheme = this.getEffectiveTheme();
    this.setAttribute('data-theme', currentTheme);

    const btnTheme = this.shadowRoot?.querySelector('#btnThemeToggle');
    if (btnTheme) {
      btnTheme.textContent = currentTheme === 'dark' ? '테마: 다크' : '테마: 라이트';
    }

    if (syncDashCard && this.dashCard) {
      this.dashCard.themeMode = currentTheme;
      this.dashCard.applyTheme();
      this.dashCard.render();
    }
    if (this.cameraModal) {
      this.cameraModal.setTheme(currentTheme);
    }
  }

  getEffectiveCameraMode() {
    if (this.state.cameraMode === 'mock') return 'mock';
    if (this.state.cameraMode === 'real') return 'real';
    // 'auto' mode: check if real camera entities exist in HA
    const camEntities = this.findCarrotCameraEntities(this.state.selectedCameraDevice);
    if (camEntities.wide && camEntities.driver) {
      return 'real';
    }
    return 'mock';
  }

  openCamera360(triggerBtn) {
    if (!this.cameraModal) {
      this.cameraModal = new CarrotCamera360Modal({
        container: this.shadowRoot,
        lang: this.state.lang,
        theme: this.getEffectiveTheme()
      });
    } else {
      this.cameraModal.setTheme(this.getEffectiveTheme());
      this.cameraModal.setLanguage(this.state.lang);
    }

    const effectiveMode = this.getEffectiveCameraMode();

    if (effectiveMode === 'mock') {
      this.cameraModal.simConfig = {
        connectDelayMs: this.state.simConnectDelayMs || 600,
        missingStream: this.state.simMissingStream || 'none',
        ptsOffsetMs: this.state.simPtsOffsetMs || 0,
        failOnRetry: this.state.simFailOnRetry || false
      };
    }

    let cameraEntities = {};
    if (effectiveMode === 'real') {
      cameraEntities = this.findCarrotCameraEntities(this.state.selectedCameraDevice);
    }
    const resolvedDevId = this.state.selectedCameraDevice || cameraEntities?.device?.id || '';
    if (!this.state.selectedCameraDevice && resolvedDevId) {
      this.state.selectedCameraDevice = resolvedDevId;
    }

    this.cameraModal.open({
      mode: effectiveMode,
      hass: this._hass,
      deviceId: resolvedDevId,
      cameraEntities,
      returnFocusElem: triggerBtn
    });
  }

  isCarrotCameraEntity(entityId, stateObj) {
    if (!entityId || (!entityId.startsWith('camera.') && !entityId.startsWith('image.'))) return false;
    const attr = stateObj?.attributes || {};
    const name = attr.friendly_name || '';
    const brand = (attr.brand || '').toLowerCase();

    // 1. Explicitly exclude known non-Carrot integrations (e.g. 3D printers, generic IP cameras)
    if (brand.includes('bambu') || entityId.includes('p2s') || entityId.includes('a1_combo')) return false;
    if (entityId.includes('192_168_') || entityId.includes('gm_house') || entityId.includes('live_view')) return false;
    if (attr.model && attr.model.toLowerCase().includes('bambu')) return false;

    // 2. Offroad viewing mode and HLS transport are exclusive signatures of CarrotCamera / CarrotImage
    if (attr.viewing_mode === 'offroad_only' || attr.viewing_mode === 'snapshot_only' || attr.transport === 'https_hls') return true;

    // 3. Korean entity naming pattern from Carrot HA setup:
    // camera.comma_gwanggag_kamera, image.comma_wide_snapshot, etc.
    if (entityId.includes('_gwanggag_kamera') || entityId.includes('_silnae_kamera') || entityId.includes('_mangweon_kamera') || entityId.includes('_snapshot')) return true;

    // 4. Standard Carrot HA unique_id / suffix patterns
    const uid = attr.unique_id || '';
    if (uid.includes('_camera_wide') || uid.includes('_camera_driver') || uid.includes('_camera_road') || uid.includes('_image_wide') || uid.includes('_image_driver') || uid.includes('_image_road')) return true;
    if (entityId.endsWith('_camera_wide') || entityId.endsWith('_camera_driver') || entityId.endsWith('_camera_road') || entityId.endsWith('_image_wide') || entityId.endsWith('_image_driver') || entityId.endsWith('_image_road')) return true;

    // 5. Friendly name matching Comma
    if (name.includes('Comma') && (name.includes('광각') || name.includes('실내') || name.includes('망원') || name.toLowerCase().includes('wide') || name.toLowerCase().includes('driver') || name.toLowerCase().includes('road'))) {
      return true;
    }

    return false;
  }

  identifyCarrotCameraRole(entityId, stateObj) {
    const attr = stateObj?.attributes || {};
    const name = attr.friendly_name || '';
    const uid = attr.unique_id || '';

    if (
      entityId.endsWith('_gwanggag_kamera') ||
      entityId.endsWith('_camera_wide') ||
      entityId.endsWith('_image_wide') ||
      entityId.endsWith('_wide') ||
      uid.endsWith('_camera_wide') ||
      uid.endsWith('_image_wide') ||
      name.includes('광각') ||
      name.toLowerCase().includes('wide')
    ) {
      return 'wide';
    }

    if (
      entityId.endsWith('_silnae_kamera') ||
      entityId.endsWith('_camera_driver') ||
      entityId.endsWith('_image_driver') ||
      entityId.endsWith('_driver') ||
      uid.endsWith('_camera_driver') ||
      uid.endsWith('_image_driver') ||
      name.includes('실내') ||
      name.includes('운전자') ||
      name.toLowerCase().includes('driver')
    ) {
      return 'driver';
    }

    if (
      entityId.endsWith('_mangweon_kamera') ||
      entityId.endsWith('_camera_road') ||
      entityId.endsWith('_image_road') ||
      entityId.endsWith('_road') ||
      uid.endsWith('_camera_road') ||
      uid.endsWith('_image_road') ||
      name.includes('망원') ||
      name.toLowerCase().includes('road')
    ) {
      return 'road';
    }

    return null;
  }

  extractCarrotDeviceId(entityId, stateObj) {
    const attr = stateObj?.attributes || {};
    const uid = attr.unique_id || '';

    if (uid && (uid.includes('_camera_') || uid.includes('_image_'))) {
      const match = uid.match(/^(.*?)_(?:camera|image)_(?:wide|driver|road)$/);
      if (match && match[1]) return match[1];
    }

    const idWithoutDomain = entityId.replace(/^(?:camera|image)\./, '');
    const suffixes = [
      '_gwanggag_kamera',
      '_silnae_kamera',
      '_mangweon_kamera',
      '_camera_wide',
      '_camera_driver',
      '_camera_road',
      '_image_wide',
      '_image_driver',
      '_image_road',
      '_wide_kamera',
      '_driver_kamera',
      '_road_kamera',
      '_wide',
      '_driver',
      '_road'
    ];

    for (const suffix of suffixes) {
      if (idWithoutDomain.endsWith(suffix)) {
        const prefix = idWithoutDomain.slice(0, -suffix.length);
        return prefix || 'comma';
      }
    }

    return idWithoutDomain.split('_')[0] || 'comma';
  }

  getCarrotCameraDevices() {
    const states = this._hass?.states || {};
    const devicesMap = new Map();

    for (const [entityId, stateObj] of Object.entries(states)) {
      if (!this.isCarrotCameraEntity(entityId, stateObj)) continue;

      const role = this.identifyCarrotCameraRole(entityId, stateObj);
      if (!role) continue;

      const deviceId = this.extractCarrotDeviceId(entityId, stateObj);
      if (!devicesMap.has(deviceId)) {
        const friendlyName = stateObj.attributes?.friendly_name || '';
        const devName = friendlyName.startsWith('Comma')
          ? 'Comma'
          : (deviceId.charAt(0).toUpperCase() + deviceId.slice(1));

        devicesMap.set(deviceId, {
          id: deviceId,
          name: devName,
          wide: null,
          driver: null,
          road: null,
          wideState: null,
          driverState: null,
          roadState: null
        });
      }

      const dev = devicesMap.get(deviceId);
      dev[role] = entityId;
      dev[`${role}State`] = stateObj.state;
    }

    // If no camera/image entities were found, discover Carrot devices from telemetry sensors
    if (devicesMap.size === 0) {
      for (const [entityId, stateObj] of Object.entries(states)) {
        const uid = stateObj?.attributes?.unique_id || '';
        let deviceId = '';
        if (uid) {
          const match = uid.match(/^(.*?)_(?:comma_online|storage_used_percent|memory_used_percent|cpu_temp_c|fan_speed_percent|soc_percent|odometer_km|battery|location|charging)$/);
          if (match && match[1]) deviceId = match[1];
        }
        if (!deviceId) {
          const CARROT_SUFFIXES = [
            '_battery', '_soc_percent', '_odometer', '_odometer_km', '_parked',
            '_estimated_range_km', '_range_km', '_outside_temp_c', '_aux_voltage',
            '_comma_online', '_storage_used_percent'
          ];
          for (const suffix of CARROT_SUFFIXES) {
            if (entityId.endsWith(suffix)) {
              const rawId = entityId.replace(/^(?:sensor|binary_sensor)\./, '');
              const prefix = rawId.slice(0, -suffix.length);
              if (prefix && prefix !== 'comma') {
                deviceId = prefix;
                break;
              }
            }
          }
        }
        if (!deviceId && (entityId.startsWith('sensor.comma_') || entityId.startsWith('binary_sensor.comma_'))) {
          deviceId = 'comma';
        }

        if (deviceId && deviceId.endsWith('_comma')) {
          deviceId = deviceId.slice(0, -6);
        }

        if (deviceId && !devicesMap.has(deviceId)) {
          const friendlyName = stateObj?.attributes?.friendly_name || '';
          const devName = friendlyName.includes('Comma') || deviceId === 'comma'
            ? 'Comma'
            : (deviceId.charAt(0).toUpperCase() + deviceId.slice(1));

          devicesMap.set(deviceId, {
            id: deviceId,
            name: devName,
            wide: `/api/carrot_ha/v1/camera/${deviceId}/live`,
            driver: `/api/carrot_ha/v1/camera/${deviceId}/live`,
            road: null,
            wideState: 'ready',
            driverState: 'ready',
            roadState: null
          });
        }
      }

      if (devicesMap.size === 0 && this.config?.device_id) {
        const fallbackId = this.config.device_id;
        devicesMap.set(fallbackId, {
          id: fallbackId,
          name: fallbackId.charAt(0).toUpperCase() + fallbackId.slice(1),
          wide: `/api/carrot_ha/v1/camera/${fallbackId}/live`,
          driver: `/api/carrot_ha/v1/camera/${fallbackId}/live`,
          road: null,
          wideState: 'ready',
          driverState: 'ready',
          roadState: null
        });
      }
    }

    return Array.from(devicesMap.values());
  }

  findCarrotCameraEntities(deviceId = '') {
    const devices = this.getCarrotCameraDevices();
    if (devices.length === 0) {
      return { wide: null, driver: null, road: null };
    }

    let dev = null;
    if (deviceId) {
      dev = devices.find(d => d.id === deviceId) || null;
    } else {
      dev = devices.find(d => d.wide && d.driver) || devices[0];
    }

    return {
      wide: dev ? dev.wide : null,
      driver: dev ? dev.driver : null,
      road: dev ? dev.road : null,
      device: dev
    };
  }

  renderDeviceSelectOptions() {
    const isEn = this.state.lang === 'en';
    const devices = this.getCarrotCameraDevices();

    if (devices.length === 0) {
      return `<option value="">${isEn ? 'Comma 4 / Carrot Device (Not detected)' : 'Comma 4 / 당근 기기 (감지되지 않음)'}</option>`;
    }

    return devices.map(dev => {
      const selected = (this.state.selectedCameraDevice === dev.id || (!this.state.selectedCameraDevice && devices.length === 1)) ? 'selected' : '';
      const hasBoth = dev.wide && dev.driver;
      const statusText = hasBoth
        ? (isEn ? 'Wide & Cabin Connected' : '광각·실내 연결됨')
        : (isEn ? 'Partial Cameras' : '일부 카메라만 연결됨');
      return `<option value="${dev.id}" ${selected}>${dev.name} (${dev.id}) · ${statusText}</option>`;
    }).join('');
  }

  renderCameraEntitiesStatusHtml() {
    const isEn = this.state.lang === 'en';
    const camEntities = this.findCarrotCameraEntities(this.state.selectedCameraDevice);

    const formatEntityChip = (label, entityId, state) => {
      if (!entityId) {
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
            <span style="color:#94a3b8;">${label}</span>
            <span style="color:#f87171;font-weight:600;">${isEn ? 'Not found' : '미설정'}</span>
          </div>`;
      }
      const isDirectStream = typeof entityId === 'string' && (entityId.startsWith('/api/') || entityId.startsWith('ws:'));
      const displayId = isDirectStream ? 'WebCodecs WSS Relay' : entityId;
      const isOnline = isDirectStream ? true : (state && state !== 'unavailable');
      const stateBadge = isOnline
        ? `<span style="color:#34d399;font-weight:600;">● ${isDirectStream ? (isEn ? 'Stream Ready' : '스트림 연결 준비') : state}</span>`
        : `<span style="color:#f87171;font-weight:600;">● ${state || 'offline'}</span>`;
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
          <span style="color:#cbd5e1;font-weight:500;">${label}: <code style="font-size:10.5px;color:#93c5fd;">${displayId}</code></span>
          ${stateBadge}
        </div>`;
    };

    const wideState = this._hass?.states?.[camEntities.wide]?.state || (typeof camEntities.wide === 'string' && camEntities.wide.startsWith('/api/') ? 'ready' : null);
    const driverState = this._hass?.states?.[camEntities.driver]?.state || (typeof camEntities.driver === 'string' && camEntities.driver.startsWith('/api/') ? 'ready' : null);
    const roadState = this._hass?.states?.[camEntities.road]?.state;

    return `
      <div style="font-size:11px;font-weight:700;color:#94a3b8;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;">
        <span>${isEn ? 'Detected Comma Camera Streams' : '감지된 Comma 카메라 스트림'}</span>
        <span style="font-size:10.5px;font-weight:600;color:${camEntities.wide && camEntities.driver ? '#34d399' : '#f87171'};">
          ${camEntities.wide && camEntities.driver ? (isEn ? 'Ready for 360°' : '360° 합성 준비 완료') : (isEn ? 'Need Wide & Cabin' : '광각·실내 필요')}
        </span>
      </div>
      ${formatEntityChip(isEn ? 'Front Wide' : '전방 광각', camEntities.wide, wideState)}
      ${formatEntityChip(isEn ? 'Cabin Wide' : '실내 광각', camEntities.driver, driverState)}
      ${formatEntityChip(isEn ? 'Front Road' : '전방 망원', camEntities.road, roadState)}
    `;
  }

  updateCameraDevicesUI() {
    const root = this.shadowRoot;
    if (!root) return;

    // HA hands over a new hass object on every state change anywhere in the system.
    // Only touch the DOM and re-render the dashboard when camera discovery actually changed;
    // otherwise open dropdowns close and the overview mini maps are rebuilt every update.
    const devices = this.getCarrotCameraDevices();
    if (!this.state.selectedCameraDevice && devices.length > 0) {
      this.state.selectedCameraDevice = devices[0].id;
    }
    const optionsHtml = this.renderDeviceSelectOptions();
    const statusHtml = this.renderCameraEntitiesStatusHtml();
    const isEn = this.state.lang === 'en';
    const effectiveMode = this.getEffectiveCameraMode();
    const signature = JSON.stringify([optionsHtml, statusHtml, effectiveMode, this.state.lang]);
    if (signature === this._cameraUiSignature) return;
    this._cameraUiSignature = signature;

    const camDeviceSelect = root.querySelector('#camDeviceSelect');
    if (camDeviceSelect) {
      camDeviceSelect.innerHTML = optionsHtml;
      if (this.state.selectedCameraDevice) camDeviceSelect.value = this.state.selectedCameraDevice;
    }

    const camEntitiesStatusBox = root.querySelector('#camEntitiesStatusBox');
    if (camEntitiesStatusBox) {
      camEntitiesStatusBox.innerHTML = statusHtml;
    }

    const cameraModeVal = root.querySelector('#cameraModeVal');
    if (cameraModeVal) {
      cameraModeVal.textContent = effectiveMode === 'real'
        ? (isEn ? 'Live Vehicle Mode' : '실기기 연결 모드')
        : (isEn ? 'Simulation Mode' : '모의 시뮬레이션 모드');
    }

    if (this.dashCard && typeof this.dashCard.render === 'function') {
      this.dashCard.render();
    }
  }

  mountDashboard() {
    const slot = this.shadowRoot.querySelector('#dashSlot');
    if (!slot) return;
    slot.innerHTML = '';

    const tagName = this.state.lang === 'ko' ? 'carrot-dashboard-ko-debug-embed' : 'carrot-dashboard-en-debug-embed';
    this.dashCard = document.createElement(tagName);
    this.dashCard.setConfig({
      ...(this.config || {}),
      charging_entity: 'binary_sensor.carrot_debug_simulated',
      color_mode: this.getEffectiveTheme()
    });

    // Make load a permanent simulated action so it never queries Vehicle receiver or HA REST APIs
    this.dashCard.load = async () => {
      this.applyDebugTelemetry();
    };
    this.dashCard.initialized = true;

    if (this._hass) {
      this.dashCard._hass = this._hass;
    }

    // Two-way theme sync: when user changes theme inside dashboard dropdown, sync debug panel
    const origDashApplyTheme = this.dashCard.applyTheme.bind(this.dashCard);
    this.dashCard.applyTheme = () => {
      origDashApplyTheme();
      const cardTheme = this.dashCard.getAttribute('data-theme') || this.getEffectiveTheme();
      if (this.getAttribute('data-theme') !== cardTheme) {
        this.applyTheme(cardTheme, false);
      }
    };

    // Patch embedded card with updated layouts, animations, icons, fonts, and mock data
    this.patchDashCard(this.dashCard);

    // The card starts its 3D car only after its first data load, which is simulated here.
    this.dashCard._vehicleDataReady = this.dashCard._initialDataSettled = true;
    slot.appendChild(this.dashCard);
    // The tab marker is measured before the card's styles settle on the first paint.
    for (const ms of [400, 1800]) setTimeout(() => this.dashCard?.moveTabInk?.(), ms);
  }

  patchDashCard(card) {
    if (!card) return;

    card.load = async () => {
      this.applyDebugTelemetry();
    };

    const isEn = this.state.lang === 'en';
    card.vehicleStatus = v => {
      const labels=Object.fromEntries(DEBUG_MODES.map(item=>[item.key,item[isEn?'en':'ko']]));
      const key=v.display_state||debugDisplay(v).display_state;
      const elapsed=Number.isFinite(v.measurement_age_s)?Math.floor(v.measurement_age_s/60):null;
      const label=key==='stale'&&elapsed!==null?`${labels.stale} · ${elapsed}${isEn?' min ago':'분 전'}`:labels[key]||labels.unknown;
      return {key,label};
    };

    const generateMockRoute = (startLat, startLng, distM, maxKph, seed) => {
      const maxMps = (maxKph || 60) / 3.6;
      const count = Math.max(6, Math.min(18, Math.round(distM / 1000 * 1.5)));
      const pts = [];
      const angle = (((seed * 9301 + 49297) % 233280) / 233280) * 2 * Math.PI;

      for (let i = 0; i < count; i++) {
        const progress = i / (count - 1);
        const r = (progress * 0.04);
        const lat = startLat + Math.sin(angle) * r + Math.sin(i * 1.3) * 0.002;
        const lng = startLng + Math.cos(angle) * r + Math.cos(i * 1.3) * 0.002;
        const spdFactor = Math.sin(progress * Math.PI);
        const speedMps = (i === 0 || i === count - 1) ? 0 : Math.max(1.5, maxMps * spdFactor * (0.8 + 0.4 * Math.sin(i * 2)));
        pts.push({
          latitude: Math.round(lat * 100000) / 100000,
          longitude: Math.round(lng * 100000) / 100000,
          speedMps: Math.round(speedMps * 10) / 10
        });
      }
      return pts;
    };

    const generateMockTrips = (baseMs) => {
      const getDayDate = (daysAgo, h, m) => {
        const d = new Date(baseMs - daysAgo * 86400000);
        d.setHours(h, m, 0, 0);
        return d;
      };

      const makeTrip = (id, startD, durMin, distKm, startSoc, endSoc, eff, spd, baseLat, baseLng, seed) => {
        const started_at = startD.toISOString();
        const ended_at = new Date(startD.getTime() + durMin * 60000).toISOString();
        const duration_s = durMin * 60;
        const distance_m = Math.round(distKm * 1000);
        const energy_wh = Math.round((distKm / Math.max(0.1, eff)) * 1000);
        const route = generateMockRoute(baseLat, baseLng, distance_m, spd, seed);
        return {
          observed_at: ended_at,
          data: {
            id,
            started_at,
            ended_at,
            duration_s,
            distance_m,
            energy_wh,
            efficiency_km_kwh: eff,
            start_soc_percent: startSoc,
            end_soc_percent: endSoc,
            route
          }
        };
      };

      const trips = [
        // Day 0 (Today): Morning commute (2 trips <= 30m apart) + Lunch multi-segment (4 trips <= 30m apart matching screenshot)
        makeTrip('t0-m1', getDayDate(0, 8, 15), 20, 12.4, 90.0, 87.0, 6.5, 82, 37.5100, 127.0200, 101),
        makeTrip('t0-m2', getDayDate(0, 8, 50), 8, 3.2, 87.0, 86.0, 6.4, 68, 37.5250, 127.0300, 102), // gap: 15m -> merges with t0-m1
        makeTrip('t0-l1', getDayDate(0, 12, 52), 7, 1.28, 83.0, 82.0, 5.5, 65, 37.6050, 126.9300, 103),
        makeTrip('t0-l2', getDayDate(0, 13, 6), 18, 8.83, 82.0, 80.0, 6.3, 90, 37.5950, 126.9380, 104), // gap: 7m -> merges
        makeTrip('t0-l3', getDayDate(0, 13, 34), 10, 5.91, 80.0, 79.0, 7.4, 88, 37.5680, 126.9400, 105), // gap: 10m -> merges
        makeTrip('t0-l4', getDayDate(0, 13, 58), 10, 3.06, 79.0, 78.0, 4.1, 82, 37.5300, 126.9680, 106), // gap: 14m -> merges (4건 병합, 19.08km, 83%->78% 5% 사용)

        // Day 1 (Yesterday): Road trip day with 11 trips (tests merging groups into 4 consolidated sessions)
        makeTrip('t1-1', getDayDate(1, 8, 30), 42, 38.4, 84.0, 72.0, 6.2, 104, 37.6500, 126.9500, 111),
        makeTrip('t1-2', getDayDate(1, 9, 25), 23, 16.8, 72.0, 67.0, 5.8, 88, 37.6900, 126.9900, 112), // gap: 13m
        makeTrip('t1-3', getDayDate(1, 10, 10), 25, 22.1, 67.0, 60.0, 6.1, 92, 37.5200, 127.0200, 113), // gap: 22m
        makeTrip('t1-4', getDayDate(1, 10, 45), 17, 12.3, 60.0, 56.0, 5.5, 78, 37.5500, 127.0500, 114), // gap: 10m
        makeTrip('t1-5', getDayDate(1, 11, 30), 15, 8.5, 56.0, 53.0, 5.2, 65, 37.5700, 127.0700, 115), // gap: 28m -> 1~5 merge into morning tour!
        makeTrip('t1-6', getDayDate(1, 13, 25), 43, 41.2, 53.0, 40.0, 6.4, 108, 37.5700, 127.0700, 116), // gap: 100m (lunch stop)
        makeTrip('t1-7', getDayDate(1, 14, 30), 22, 18.0, 40.0, 34.0, 5.7, 85, 37.5400, 127.0200, 117), // gap: 22m -> merges with t1-6
        makeTrip('t1-8', getDayDate(1, 16, 32), 23, 19.5, 34.0, 28.0, 6.0, 90, 37.5100, 126.9800, 118), // gap: 100m
        makeTrip('t1-9', getDayDate(1, 17, 10), 18, 14.2, 28.0, 23.0, 5.6, 82, 37.6800, 126.9500, 119), // gap: 15m -> merges with t1-8
        makeTrip('t1-10', getDayDate(1, 18, 5), 17, 12.8, 23.0, 19.0, 5.9, 80, 37.6500, 126.9300, 120), // gap: 37m
        makeTrip('t1-11', getDayDate(1, 18, 40), 11, 10.8, 19.0, 19.0, 6.8, 74, 37.6200, 126.9100, 121), // gap: 18m -> merges with t1-10

        // Day 2 (2 days ago): 9 individual trips with gaps > 30m (tests 2x4 grid 8-card limit and pagination: Page 1 has 8, Page 2 has 1)
        makeTrip('t2-1', getDayDate(2, 7, 30), 15, 9.2, 38.0, 35.0, 6.2, 75, 37.6100, 126.9200, 131),
        makeTrip('t2-2', getDayDate(2, 9, 15), 10, 5.2, 35.0, 33.0, 6.3, 60, 37.6300, 126.9400, 132),
        makeTrip('t2-3', getDayDate(2, 11, 0), 12, 6.1, 33.0, 30.0, 5.9, 65, 37.6600, 126.9700, 133),
        makeTrip('t2-4', getDayDate(2, 12, 45), 18, 10.2, 30.0, 26.0, 6.0, 80, 37.5000, 127.0100, 134),
        makeTrip('t2-5', getDayDate(2, 14, 15), 15, 8.9, 26.0, 23.0, 5.8, 72, 37.5300, 127.0300, 135),
        makeTrip('t2-6', getDayDate(2, 15, 50), 20, 12.5, 23.0, 18.0, 6.2, 85, 37.5500, 127.0500, 136),
        makeTrip('t2-7', getDayDate(2, 17, 30), 16, 10.0, 45.0, 41.0, 6.0, 78, 37.5200, 127.0100, 137),
        makeTrip('t2-8', getDayDate(2, 19, 10), 14, 8.2, 41.0, 38.0, 5.7, 70, 37.6800, 126.9700, 138),
        makeTrip('t2-9', getDayDate(2, 21, 0), 18, 11.5, 38.0, 34.0, 6.1, 84, 37.6400, 126.9300, 139),

        // Day 3 (3 days ago): 8 trips with 2 merged pairs
        makeTrip('t3-1', getDayDate(3, 8, 0), 22, 10.2, 53.0, 49.0, 5.8, 72, 37.6500, 126.9500, 141),
        makeTrip('t3-2', getDayDate(3, 8, 28), 18, 11.0, 49.0, 45.0, 5.5, 78, 37.6800, 126.9800, 142),
        makeTrip('t3-3', getDayDate(3, 11, 15), 14, 8.9, 45.0, 42.0, 5.7, 70, 37.5100, 127.0100, 143),
        makeTrip('t3-4', getDayDate(3, 13, 50), 19, 13.8, 42.0, 37.0, 6.0, 82, 37.5400, 127.0400, 144),
        makeTrip('t3-5', getDayDate(3, 15, 30), 12, 7.1, 37.0, 34.0, 5.4, 65, 37.5200, 127.0100, 145),
        makeTrip('t3-6', getDayDate(3, 17, 45), 22, 15.6, 34.0, 28.0, 5.8, 85, 37.6900, 126.9800, 146),
        makeTrip('t3-7', getDayDate(3, 19, 20), 16, 9.4, 28.0, 24.0, 5.6, 75, 37.6600, 126.9500, 147),
        makeTrip('t3-8', getDayDate(3, 19, 42), 25, 18.2, 24.0, 17.0, 5.9, 90, 37.6200, 126.9100, 148),

        // Day 4 (4 days ago): 6 trips
        makeTrip('t4-1', getDayDate(4, 8, 15), 14, 7.8, 64.0, 61.0, 6.1, 70, 37.6300, 126.9300, 151),
        makeTrip('t4-2', getDayDate(4, 9, 15), 12, 6.2, 61.0, 59.0, 6.2, 65, 37.6600, 126.9600, 152),
        makeTrip('t4-3', getDayDate(4, 11, 30), 11, 5.4, 59.0, 57.0, 5.9, 60, 37.6900, 126.9900, 153),
        makeTrip('t4-4', getDayDate(4, 14, 40), 17, 10.5, 57.0, 53.0, 6.0, 78, 37.5200, 127.0200, 154),
        makeTrip('t4-5', getDayDate(4, 17, 20), 14, 7.8, 53.0, 50.0, 5.8, 68, 37.5000, 127.0000, 155),
        makeTrip('t4-6', getDayDate(4, 19, 45), 20, 12.1, 50.0, 45.0, 6.1, 84, 37.6500, 126.9500, 156),

        // Day 5 (5 days ago): 4 trips
        makeTrip('t5-1', getDayDate(5, 8, 10), 15, 9.2, 78.0, 75.0, 6.2, 75, 37.6400, 126.9400, 161),
        makeTrip('t5-2', getDayDate(5, 9, 30), 10, 5.2, 75.0, 73.0, 6.3, 60, 37.6700, 126.9700, 162),
        makeTrip('t5-3', getDayDate(5, 14, 10), 18, 10.2, 73.0, 69.0, 6.0, 80, 37.5100, 127.0100, 163),
        makeTrip('t5-4', getDayDate(5, 17, 40), 15, 8.9, 69.0, 66.0, 5.8, 72, 37.6600, 126.9600, 164),

        // Day 6 (6 days ago): 2 trips
        makeTrip('t6-1', getDayDate(6, 8, 15), 37, 21.3, 90.0, 83.0, 6.4, 95, 37.6500, 126.9500, 171),
        makeTrip('t6-2', getDayDate(6, 18, 40), 38, 21.3, 83.0, 77.0, 6.2, 92, 37.5100, 127.0100, 172)
      ];

      return trips.sort((a, b) => new Date(b.data.started_at).getTime() - new Date(a.data.started_at).getTime());
    };

    const nowMs = Date.now();
    const tz = this._hass?.config?.time_zone;
    if (!card._mockTripsInitialized) {
      card._mockTripsInitialized = true;
      card._rawTrips = generateMockTrips(nowMs);
      card._mergedTrips = mergeConsecutiveTrips(card._rawTrips, tz, 1800);
      if (card._mergeTripsEnabled === undefined) card._mergeTripsEnabled = true;
      card.trips = card._mergeTripsEnabled ? card._mergedTrips : card._rawTrips;
    }
    if (!card.charges || card.charges.length === 0) {
      const nowMs = Date.now();
      const d0_pm = new Date(); d0_pm.setHours(14, 15, 0, 0);
      const d0_am = new Date(); d0_am.setHours(9, 30, 0, 0);
      const d1 = new Date(nowMs - 86400000); d1.setHours(13, 0, 0, 0);
      const d2 = new Date(nowMs - 86400000 * 2); d2.setHours(13, 0, 0, 0);
      const d4 = new Date(nowMs - 86400000 * 4); d4.setHours(2, 0, 0, 0);
      const d5 = new Date(nowMs - 86400000 * 5); d5.setHours(20, 0, 0, 0);
      const d6 = new Date(nowMs - 86400000 * 6); d6.setHours(20, 10, 0, 0);
      card.charges = [
        {
          id: 'sim-charge-today-pm',
          observed_at: new Date(d0_pm.getTime() + 13500000).toISOString(),
          data: {
            started_at: d0_pm.toISOString(),
            ended_at: new Date(d0_pm.getTime() + 13500000).toISOString(),
            energy_kwh: 43.68,
            duration_s: 13500,
            start_soc_percent: 24,
            end_soc_percent: 80,
            soc_charged_percent: 56,
            partial: false
          }
        },
        {
          id: 'sim-charge-today-am',
          observed_at: new Date(d0_am.getTime() + 2280000).toISOString(),
          data: {
            started_at: d0_am.toISOString(),
            ended_at: new Date(d0_am.getTime() + 2280000).toISOString(),
            energy_kwh: 28.08,
            duration_s: 2280,
            start_soc_percent: 42,
            end_soc_percent: 78,
            soc_charged_percent: 36,
            merged: true,
            merge_count: 2,
            merge_gap_s: 240,
            merge_parts: [{ energy_kwh: 12.6 }, { energy_kwh: 15.48 }],
            partial: false
          }
        },
        {
          id: 'sim-charge-d2',
          observed_at: new Date(d2.getTime() + 3600000).toISOString(),
          data: {
            started_at: d2.toISOString(),
            ended_at: new Date(d2.getTime() + 3600000).toISOString(),
            energy_kwh: 42.5,
            duration_s: 3600,
            start_soc_percent: 20,
            end_soc_percent: 75,
            soc_charged_percent: 55,
            partial: false
          }
        },
        {
          id: 'sim-charge-d4',
          observed_at: new Date(d4.getTime() + 14400000).toISOString(),
          data: {
            started_at: d4.toISOString(),
            ended_at: new Date(d4.getTime() + 14400000).toISOString(),
            energy_kwh: 39.0,
            duration_s: 14400,
            start_soc_percent: 30,
            end_soc_percent: 80,
            soc_charged_percent: 50,
            partial: false
          }
        },
        {
          id: 'sim-charge-d5',
          observed_at: new Date(d5.getTime() + 10800000).toISOString(),
          data: {
            started_at: d5.toISOString(),
            ended_at: new Date(d5.getTime() + 10800000).toISOString(),
            energy_kwh: 28.3,
            duration_s: 10800,
            start_soc_percent: 45,
            end_soc_percent: 81,
            soc_charged_percent: 36,
            partial: false
          }
        },
        {
          id: 'sim-charge-d6',
          observed_at: new Date(d6.getTime() + 4500000).toISOString(),
          data: {
            started_at: d6.toISOString(),
            ended_at: new Date(d6.getTime() + 4500000).toISOString(),
            energy_kwh: 16.38,
            duration_s: 4500,
            soc_charged_percent: 21,
            soc_retroactive_estimated: true,
            partial: false
          }
        }
      ];
    }
    if (!card.v) card.v = {};
    if (!card.v.battery_history) {
      card.v.battery_history = generateMockBatteryHistory(this.state.soc, this.state.mode === 'charging', this.state.mode === 'driving');
    }

    const origRender = card.render.bind(card);
    card.render = () => {
      const chargeState = card.v.charging ? 'on' : 'off';
      card._hass = { ...(this._hass || {}), states: { ...(this._hass?.states || {}), 'binary_sensor.carrot_debug_simulated': { state: chargeState } } };
      origRender();

      const camBtn = card.shadowRoot?.querySelector('#camera360Trigger');
      if (camBtn) {
        camBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.openCamera360(camBtn);
        };
      }

      const refreshBtn = card.shadowRoot?.querySelector('.refresh');
      if (refreshBtn) {
        refreshBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.applyDebugTelemetry();
        };
      }

      if (typeof window !== 'undefined' && window.ResizeObserver) {
        if (!card._mapResizeObserver) {
          card._mapResizeObserver = new ResizeObserver(() => {
            if (card.miniMaps && card.miniMaps.length) {
              card.miniMaps.forEach(m => {
                try { m.invalidateSize(); } catch (e) {}
              });
            }
            if (card.map) {
              try { card.map.invalidateSize(); } catch (e) {}
            }
          });
        }
        card.shadowRoot?.querySelectorAll('.mini-map, .map').forEach(el => {
          card._mapResizeObserver.observe(el);
        });
      }
      setTimeout(() => {
        if (card.miniMaps && card.miniMaps.length) {
          card.miniMaps.forEach(m => {
            try { m.invalidateSize(); } catch (e) {}
          });
        }
        if (card.map) {
          try { card.map.invalidateSize(); } catch (e) {}
        }
      }, 120);
    };
  }

  bindEvents() {
    const root = this.shadowRoot;

    // Only the chosen feature's controls are shown, so they fit next to the dashboard.
    root.querySelector('#debugSection')?.addEventListener('change', e => {
      this.state.debugSection = e.target.value;
      root.querySelector('.debug-panel')?.setAttribute('data-show', e.target.value);
      try { localStorage.setItem(DEBUG_SECTION_KEY, e.target.value); } catch {}
    });

    // Use the exact same state list as the upper-right badge.
    const updateModeBtns = () => {
      root.querySelectorAll('[data-mode]').forEach(button=>{
        const mode=button.dataset.mode;
        button.className=this.state.mode===mode?(mode==='charging'?'active charge':'active'):'';
      });
    };
    root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
      this.state.mode=button.dataset.mode;
      updateModeBtns();
      this.applyDebugTelemetry();
      if (typeof window !== 'undefined' && window.__updatePreviewToolbar) {
        window.__updatePreviewToolbar(this.state);
      }
    }));

    // Door lock and virtual door toggles
    const btnLockTrue = root.querySelector('#btnLockTrue');
    const btnLockFalse = root.querySelector('#btnLockFalse');
    const lockVal = root.querySelector('#lockStatusVal');

    const updateDoorsUI = () => {
      const doors = this.state.doors || {};
      const doorKeys = ['driver', 'passenger', 'rear_driver', 'rear_passenger', 'trunk'];
      doorKeys.forEach(k => {
        const btn = root.querySelector(`.door-btn[data-door="${k}"]`);
        if (btn) {
          const isOpen = !!doors[k];
          btn.className = `door-btn ${isOpen ? 'door-open' : ''}`;
        }
      });
      updateLockUI();
    };

    const updateLockUI = () => {
      const anyDoorOpen = Object.values(this.state.doors || {}).some(Boolean);
      const isLocked = !anyDoorOpen && (this.state.doors_locked !== false);
      if (btnLockTrue) btnLockTrue.className = isLocked ? 'active' : '';
      if (btnLockFalse) {
        btnLockFalse.className = !isLocked ? 'active charge' : '';
      }
      if (lockVal) {
        if (anyDoorOpen) {
          const openCount = Object.values(this.state.doors || {}).filter(Boolean).length;
          lockVal.textContent = `열림 (도어 ${openCount}개 열림)`;
        } else {
          lockVal.textContent = isLocked ? '잠김 (정상)' : '열림 (경고)';
        }
      }
    };

    if (btnLockTrue) {
      btnLockTrue.addEventListener('click', () => {
        this.state.doors_locked = true;
        // When locking, close open doors if any
        if (this.state.doors) {
          Object.keys(this.state.doors).forEach(k => this.state.doors[k] = false);
        }
        updateDoorsUI();
        this.applyDebugTelemetry();
        if (typeof window !== 'undefined' && window.__updatePreviewToolbar) {
          window.__updatePreviewToolbar(this.state);
        }
      });
    }
    if (btnLockFalse) {
      btnLockFalse.addEventListener('click', () => {
        this.state.doors_locked = false;
        updateLockUI();
        this.applyDebugTelemetry();
        if (typeof window !== 'undefined' && window.__updatePreviewToolbar) {
          window.__updatePreviewToolbar(this.state);
        }
      });
    }

    // Door toggle buttons
    root.querySelectorAll('.door-btn[data-door]').forEach(btn => {
      btn.addEventListener('click', () => {
        const doorKey = btn.dataset.door;
        if (!this.state.doors) this.state.doors = {};
        this.state.doors[doorKey] = !this.state.doors[doorKey];
        if (this.state.doors[doorKey]) {
          // If a door is open, vehicle is unlocked
          this.state.doors_locked = false;
        }
        updateDoorsUI();
        this.applyDebugTelemetry();
        if (typeof window !== 'undefined' && window.__updatePreviewToolbar) {
          window.__updatePreviewToolbar(this.state);
        }
      });
    });

    const btnAllDoorsClose = root.querySelector('#btnAllDoorsClose');
    if (btnAllDoorsClose) {
      btnAllDoorsClose.addEventListener('click', () => {
        if (!this.state.doors) this.state.doors = {};
        Object.keys(this.state.doors).forEach(k => this.state.doors[k] = false);
        this.state.doors_locked = true;
        updateDoorsUI();
        this.applyDebugTelemetry();
        if (typeof window !== 'undefined' && window.__updatePreviewToolbar) {
          window.__updatePreviewToolbar(this.state);
        }
      });
    }

    const btnAllDoorsOpen = root.querySelector('#btnAllDoorsOpen');
    if (btnAllDoorsOpen) {
      btnAllDoorsOpen.addEventListener('click', () => {
        if (!this.state.doors) this.state.doors = {};
        Object.keys(this.state.doors).forEach(k => this.state.doors[k] = true);
        this.state.doors_locked = false;
        updateDoorsUI();
        this.applyDebugTelemetry();
        if (typeof window !== 'undefined' && window.__updatePreviewToolbar) {
          window.__updatePreviewToolbar(this.state);
        }
      });
    }

    // Expose method so preview toolbar can sync this component
    this.__syncFromExternal = (newState) => {
      if (typeof newState.doors_locked === 'boolean') this.state.doors_locked = newState.doors_locked;
      if (newState.doors && typeof newState.doors === 'object') {
        this.state.doors = { ...this.state.doors, ...newState.doors };
      }
      if (typeof newState.mode === 'string') this.state.mode = newState.mode;
      updateDoorsUI();
      updateModeBtns();
      this.applyDebugTelemetry();
    };

    // SOC Slider & Preset Dropdown
    const socSlider = root.querySelector('#socSlider');
    const socVal = root.querySelector('#socVal');
    const socSelect = root.querySelector('#socSelect');

    const updateSocPresetUI = (val) => {
      if (socSelect) {
        if (socSelect.options && socSelect.options[0]) {
          socSelect.options[0].textContent = `직접 조절 중 (${val}%)`;
        }
        socSelect.value = [20, 50, 74, 80, 85, 100].includes(val) ? String(val) : '';
      }
    };

    if (socSlider) {
      socSlider.addEventListener('input', (e) => {
        this.state.soc = Number(e.target.value);
        if (socVal) socVal.textContent = this.state.soc + '%';
        updateSocPresetUI(this.state.soc);
        this.applyDebugTelemetry();
      });
    }

    if (socSelect) {
      socSelect.addEventListener('change', (e) => {
        const val = Number(e.target.value);
        if (!isNaN(val)) {
          this.state.soc = val;
          if (socSlider) socSlider.value = val;
          if (socVal) socVal.textContent = val + '%';
          updateSocPresetUI(val);
          this.applyDebugTelemetry();
        }
      });
    }

    // EVSE Charger Presets & Power Slider
    const powerSlider = root.querySelector('#powerSlider');
    const powerVal = root.querySelector('#powerVal');
    const sliderValLabel = root.querySelector('#sliderValLabel');

    const updateChargerBtns = (val) => {
      root.querySelectorAll('[data-charger]').forEach(btn => {
        const chargerVal = Number(btn.dataset.charger);
        const isActive = Math.abs(chargerVal - val) < 0.1;
        btn.className = isActive ? 'active charge' : '';
      });
    };

    root.querySelectorAll('[data-charger]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.charger);
        if (!isNaN(val)) {
          this.state.powerKw = val;
          if (powerSlider) powerSlider.value = val;
          if (powerVal) powerVal.textContent = val.toFixed(1) + ' kW';
          if (sliderValLabel) sliderValLabel.textContent = val.toFixed(1) + ' kW';
          updateChargerBtns(val);
          this.applyDebugTelemetry();
        }
      });
    });

    if (powerSlider) {
      powerSlider.addEventListener('input', (e) => {
        this.state.powerKw = Number(e.target.value);
        if (powerVal) powerVal.textContent = this.state.powerKw.toFixed(1) + ' kW';
        if (sliderValLabel) sliderValLabel.textContent = this.state.powerKw.toFixed(1) + ' kW';
        updateChargerBtns(this.state.powerKw);
        this.applyDebugTelemetry();
      });
    }

    // Calculation Model Toggle (Smooth vs Instant Curve vs Simple Linear)
    const btnModelSmooth = root.querySelector('#btnModelSmooth');
    const btnModelCurve = root.querySelector('#btnModelCurve');
    const btnModelSimple = root.querySelector('#btnModelSimple');
    const calcModelVal = root.querySelector('#calcModelVal');
    const btnToggleNoise = root.querySelector('#btnToggleNoise');

    const updateModelBtns = () => {
      if (btnModelSmooth) btnModelSmooth.className = (this.state.calcModel === 'smooth' || !this.state.calcModel) ? 'active charge' : '';
      if (btnModelCurve) btnModelCurve.className = this.state.calcModel === 'curve' ? 'active charge' : '';
      if (btnModelSimple) btnModelSimple.className = this.state.calcModel === 'simple' ? 'active' : '';
      if (calcModelVal) {
        calcModelVal.textContent = this.state.calcModel === 'simple'
          ? '기존 단순 선형'
          : this.state.calcModel === 'curve'
          ? 'ID.4 커브 (원시값)'
          : 'ID.4 커브 + 스무딩 (방안 D)';
      }
    };

    if (btnModelSmooth) {
      btnModelSmooth.addEventListener('click', () => {
        this.state.calcModel = 'smooth';
        this.smoothState = null;
        updateModelBtns();
        this.applyDebugTelemetry();
      });
    }

    if (btnModelCurve) {
      btnModelCurve.addEventListener('click', () => {
        this.state.calcModel = 'curve';
        this.smoothState = null;
        updateModelBtns();
        this.applyDebugTelemetry();
      });
    }

    if (btnModelSimple) {
      btnModelSimple.addEventListener('click', () => {
        this.state.calcModel = 'simple';
        this.smoothState = null;
        updateModelBtns();
        this.applyDebugTelemetry();
      });
    }

    if (btnToggleNoise) {
      btnToggleNoise.addEventListener('click', () => {
        this.state.noiseEnabled = !this.state.noiseEnabled;
        btnToggleNoise.className = this.state.noiseEnabled ? 'active charge' : '';
        btnToggleNoise.textContent = this.state.noiseEnabled
          ? 'BMS 전력 변동 시뮬레이션: ON (널뛰기 발생 중)'
          : 'BMS 전력 변동 시뮬레이션: OFF';

        if (this._noiseTimer) {
          clearInterval(this._noiseTimer);
          this._noiseTimer = null;
        }
        if (this.state.noiseEnabled) {
          this._noiseTimer = setInterval(() => {
            if (this.state.mode === 'charging') {
              this.applyDebugTelemetry();
            }
          }, 2000);
        }
        this.applyDebugTelemetry();
      });
    }

    // Theme Toggle
    const btnTheme = root.querySelector('#btnThemeToggle');
    if (btnTheme) {
      btnTheme.addEventListener('click', () => {
        this._userThemeSelected = true;
        const currentTheme = this.getEffectiveTheme();
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
        this.applyTheme(nextTheme, true);
      });
    }

    // Language Toggle
    const btnLang = root.querySelector('#btnLangToggle');
    if (btnLang) {
      btnLang.addEventListener('click', () => {
        this.state.lang = this.state.lang === 'ko' ? 'en' : 'ko';
        btnLang.textContent = this.state.lang === 'ko' ? '언어: 한국어 (KO)' : 'Language: English (EN)';
        this.mountDashboard();
        this.applyDebugTelemetry();
      });
    }

    // Camera Simulator Controls
    const btnCamModeMock = root.querySelector('#btnCamModeMock');
    const btnCamModeReal = root.querySelector('#btnCamModeReal');
    const camMockScenarios = root.querySelector('#camMockScenarios');
    const camRealDevicePanel = root.querySelector('#camRealDevicePanel');
    const cameraModeVal = root.querySelector('#cameraModeVal');
    const camDeviceSelect = root.querySelector('#camDeviceSelect');

    const updateCameraModeUI = (mode) => {
      this.state.cameraMode = mode;
      const isEn = this.state.lang === 'en';
      const effectiveMode = this.getEffectiveCameraMode();
      if (btnCamModeMock) btnCamModeMock.className = effectiveMode !== 'real' ? 'active' : '';
      if (btnCamModeReal) btnCamModeReal.className = effectiveMode === 'real' ? 'active charge' : '';
      if (camMockScenarios) camMockScenarios.style.display = effectiveMode === 'real' ? 'none' : '';
      if (camRealDevicePanel) camRealDevicePanel.style.display = effectiveMode === 'real' ? '' : 'none';
      if (cameraModeVal) cameraModeVal.textContent = effectiveMode === 'real' ? (isEn ? 'Live Vehicle Mode' : '실기기 연결 모드') : (isEn ? 'Simulation Mode' : '모의 시뮬레이션 모드');

      if (this.cameraModal && this.cameraModal.isOpen) {
        this.cameraModal.close();
      }
      this.updateCameraDevicesUI();
      this.applyDebugTelemetry();
    };

    if (btnCamModeMock) {
      btnCamModeMock.addEventListener('click', () => updateCameraModeUI('mock'));
    }
    if (btnCamModeReal) {
      btnCamModeReal.addEventListener('click', () => updateCameraModeUI('real'));
    }

    // Cam Mock presets
    root.querySelectorAll('[data-cam-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.camPreset;
        root.querySelectorAll('[data-cam-preset]').forEach(b => b.classList.toggle('active', b === btn));
        this.state.simStreamStatus = preset;

        if (preset === 'ok') {
          this.state.simMissingStream = 'none';
          this.state.simPtsOffsetMs = 0;
          this.state.simConnectDelayMs = 400;
          this.state.simFailOnRetry = false;
        } else if (preset === 'front_only') {
          this.state.simMissingStream = 'rear';
          this.state.simPtsOffsetMs = 0;
        } else if (preset === 'rear_only') {
          this.state.simMissingStream = 'front';
          this.state.simPtsOffsetMs = 0;
        } else if (preset === 'both_wait') {
          this.state.simMissingStream = 'both';
          this.state.simPtsOffsetMs = 0;
        } else if (preset === 'sync_drift') {
          this.state.simMissingStream = 'none';
          this.state.simPtsOffsetMs = 1200; // 1.2s drift
        } else if (preset === 'dropped') {
          this.state.simMissingStream = 'none';
          this.state.simFailOnRetry = true;
        }

        if (this.cameraModal && this.cameraModal.isOpen && this.state.cameraMode === 'mock') {
          this.cameraModal.simConfig = {
            connectDelayMs: this.state.simConnectDelayMs || 400,
            missingStream: this.state.simMissingStream || 'none',
            ptsOffsetMs: this.state.simPtsOffsetMs || 0,
            failOnRetry: this.state.simFailOnRetry || false
          };
          this.cameraModal.startSession();
        }
      });
    });

    if (camDeviceSelect) {
      camDeviceSelect.addEventListener('change', (e) => {
        this.state.selectedCameraDevice = e.target.value;
        this.updateCameraDevicesUI();
        this.applyDebugTelemetry();
      });
    }

    // Reset Button
    const btnReset = root.querySelector('#btnReset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.state.mode = 'charging';
        this.state.soc = 74;
        this.state.powerKw = 11;
        this.state.calcModel = 'smooth';
        this.state.noiseEnabled = false;
        this.smoothState = null;
        if (this._noiseTimer) {
          clearInterval(this._noiseTimer);
          this._noiseTimer = null;
        }
        if (btnToggleNoise) {
          btnToggleNoise.className = '';
          btnToggleNoise.textContent = 'BMS 전력 변동 시뮬레이션: OFF';
        }
        if (socSlider) socSlider.value = 74;
        if (socVal) socVal.textContent = '74%';
        updateSocPresetUI(74);
        if (powerSlider) powerSlider.value = 11;
        if (powerVal) powerVal.textContent = '11.0 kW';
        if (sliderValLabel) sliderValLabel.textContent = '11.0 kW';
        updateChargerBtns(11);
        updateModelBtns();
        updateModeBtns();
        this.applyDebugTelemetry();
      });
    }
  }
}
CarrotDebugDashboard.prototype.generateMockBatteryHistory = generateMockBatteryHistory;
