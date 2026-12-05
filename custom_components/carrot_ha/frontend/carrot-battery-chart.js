// Shared hourly battery SOC line+area chart renderer and scrubber binder.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const BATTERY_LINE_CHART_CSS = `
.battery-history{--line-charge:#46d369;--line-drive:#4da3ff;--line-park:#9ca3af;--line-last:#8e96a3;--line-low:#f59e0b;--line-crit:#ef4444;--scrub-bg:rgba(20,23,28,.95);--scrub-border:rgba(255,255,255,.14);--scrub-ink:#f8fafc;--scrub-muted:#9ca3af}
:host([data-theme="light"]) .battery-history{--line-charge:#16a34a;--line-drive:#257ae6;--line-park:#6b7280;--line-last:#8b95a5;--line-low:#d97706;--line-crit:#dc2626;--scrub-bg:rgba(255,255,255,.97);--scrub-border:rgba(15,23,42,.12);--scrub-ink:#0f172a;--scrub-muted:#64748b}
.battery-chart-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:18px;margin-bottom:8px}
.battery-chart-heading h3{margin:0;font-size:14px}
.hours{position:relative}
.hours.hours-line-mode{gap:0 !important}
.hours.hours-line-mode .charge-run-wrap{--wrap-gap:0px;gap:0 !important;background:rgba(90,212,109,.13);border-radius:6px 6px 0 0;z-index:1}
:host([data-theme="light"]) .hours.hours-line-mode .charge-run-wrap{background:rgba(22,163,74,.10)}
.hours.hours-line-mode .charge-run-wrap:before{height:3px;opacity:.92}
.hours.hours-line-mode .hour{position:relative;z-index:2;height:100%;background:transparent !important;border-top:0 !important;border-radius:0 !important;cursor:crosshair;touch-action:none}
.hours.hours-line-mode .hour i{display:none}
.hours.hours-line-mode .hour.charging:before{display:none}
.hours.hours-line-mode .charge-run-wrap>em{z-index:4}
.hours-line-svg{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;overflow:visible}
.hours-line-stroke{fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.hours-line-stroke.state-charge{stroke:var(--line-charge)}
.hours-line-stroke.state-drive{stroke:var(--line-drive)}
.hours-line-stroke.state-park{stroke:var(--line-park)}
.hours-line-stroke.state-last{stroke:var(--line-last);stroke-width:2;stroke-dasharray:4 4;opacity:.85}
.hours-line-stroke.state-low{stroke:var(--line-low)}
.hours-line-stroke.state-crit{stroke:var(--line-crit)}
.hours-iso-dot,.hours-end-dot{position:absolute;border-radius:50%;pointer-events:none;z-index:4}
.hours-iso-dot{width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border:1.5px solid var(--panel,#1d1d20)}
.hours-end-dot{width:8px;height:8px;margin:-4px 0 0 -4px;border:2px solid var(--panel,#1d1d20);box-shadow:0 0 0 1px rgba(0,0,0,.15)}
:host([data-theme="light"]) .hours-iso-dot,:host([data-theme="light"]) .hours-end-dot{border-color:#f3f5f8}
.hours-scrubber{position:absolute;inset:0;pointer-events:none;z-index:6}
.hours-scrubber[hidden]{display:none}
.hours-scrub-line{position:absolute;top:0;bottom:0;width:1px;background:rgba(148,163,184,.55);margin-left:-.5px}
:host([data-theme="light"]) .hours-scrub-line{background:rgba(15,23,42,.28)}
.hours-scrub-dot{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35)}
.hours-scrub-dot[hidden]{display:none}
.hours-scrub-tip{position:absolute;top:-32px;transform:translateX(-50%);background:var(--scrub-bg);border:1px solid var(--scrub-border);border-radius:10px;padding:4px 9px;font-size:11px;line-height:1.25;color:var(--scrub-ink);white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.22);display:flex;align-items:center;gap:6px;backdrop-filter:blur(6px)}
.hours-scrub-tip.align-left{transform:translateX(0)}
.hours-scrub-tip.align-right{transform:translateX(-100%)}
.hours-scrub-tip .tip-time{color:var(--scrub-muted);font-variant-numeric:tabular-nums}
.hours-scrub-tip .tip-badge{display:inline-flex;align-items:center;gap:4px;font-weight:600}
.hours-scrub-tip .tip-badge i{width:7px;height:7px;border-radius:50%;display:inline-block}
.hours-scrub-tip .tip-soc{font-weight:700;font-variant-numeric:tabular-nums}
.line-legend{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}
.line-key{display:inline-flex;align-items:center;gap:5px;font-weight:600}
.line-key i{display:inline-block;width:14px;height:0;border-top:2.5px solid currentColor;border-radius:2px}
.line-key.charge{color:var(--line-charge)}.line-key.drive{color:var(--line-drive)}.line-key.park{color:var(--line-park)}.line-key.last{color:var(--line-last)}.line-key.last i{border-top-style:dashed;border-top-width:2px}.line-key.low{color:var(--line-low)}.line-key.crit{color:var(--line-crit)}
`;

const CHART_TEXT = {
  ko: {
    heading: '선택한 날짜의 배터리 잔량',
    axisLabels: ['00시', '06시', '12시', '18시', '24시'],
    charge: '충전중',
    drive: '주행 중',
    park: '주차 실측',
    last: '마지막 확인값',
    low: '30% 미만',
    crit: '15% 미만',
    gaps: '빈 구간: 기록 없음',
    empty: '기록 없음',
    chargeNoSoc: '충전 기록(SOC 없음)',
    noSocTitle: 'SOC 기록 없음',
    lastKnownPrefix: '마지막 확인값 ',
    measuredPrefix: '실측 ',
    chargingNote: ' · 해당 구간 충전 기록 있음',
    driveTime: '기록된 주행 시간',
    chargeTime: '기록된 충전 시간',
    footnote: (d, shortDuration) =>
      `수신 ${d.received_samples ?? 0}건 · 유효 SOC ${d.valid_samples ?? 0}건 · 오래된 값 ${d.stale_samples ?? 0}건 · 수집된 구간 ${shortDuration(d.covered_s)} · 사용량은 기록된 SOC 감소량의 합계이며 추정값입니다. 5분 초과 공백은 계산하지 않습니다. 회색 실선은 주차 중 측정값, 회색 점선은 마지막 확인값입니다. 새 측정이 없는 시간에 유지한 값은 사용량 계산에서 제외합니다. 초록색 배경은 표시 구간에 충전 기록이 있다는 뜻이며, 구간 내내 충전했다는 뜻은 아닙니다. SOC 기록이 없으면 충전 배경만 표시합니다. 주행·충전 시간은 저장된 세션 구간 기준이며 진행 중이거나 누락된 세션은 포함되지 않습니다.`,
  },
  en: {
    heading: 'Battery level on selected day',
    axisLabels: ['00:00', '06:00', '12:00', '18:00', '24:00'],
    charge: 'Charging',
    drive: 'Driving',
    park: 'Parked',
    last: 'Last known',
    low: 'Below 30%',
    crit: 'Below 15%',
    gaps: 'Gaps: no records',
    empty: 'No data',
    chargeNoSoc: 'Charging recorded (no SOC)',
    noSocTitle: 'No SOC record',
    lastKnownPrefix: 'Last known ',
    measuredPrefix: 'Measured ',
    chargingNote: ' · Charging recorded in this interval',
    driveTime: 'Recorded driving time',
    chargeTime: 'Recorded charging time',
    footnote: (d, shortDuration) =>
      `Received ${d.received_samples ?? 0} samples · Valid SOC ${d.valid_samples ?? 0} samples · Stale samples ${d.stale_samples ?? 0} samples · Recorded coverage ${shortDuration(d.covered_s)} · Usage estimates sum recorded SOC decreases, excluding gaps over 5 minutes. Solid gray lines show parked readings and dashed gray lines show last known values. Carried values are excluded from consumption. Green shading means charging occurred within the interval, not throughout it. Without SOC data, only the charging background is shown. Durations use saved sessions and exclude ongoing or missing sessions.`,
  },
};

const STATE_COLOR_VARS = {
  charge: 'var(--line-charge)',
  drive: 'var(--line-drive)',
  park: 'var(--line-park)',
  last: 'var(--line-last)',
  low: 'var(--line-low)',
  crit: 'var(--line-crit)',
  empty: 'var(--scrub-muted)',
};

const AREA_GRADS = [
  ['charge', 'var(--line-charge)', 0.30, 0.03],
  ['drive', 'var(--line-drive)', 0.26, 0.02],
  ['park', 'var(--line-park)', 0.15, 0.01],
  ['last', 'var(--line-last)', 0.07, 0.00],
  ['low', 'var(--line-low)', 0.24, 0.02],
  ['crit', 'var(--line-crit)', 0.28, 0.03],
];

function slotState(x, charging) {
  if (charging) return 'charge';
  if (x?.last_known) return 'last';
  if (x?.soc < 15) return 'crit';
  if (x?.soc < 30) return 'low';
  return x?.driving ? 'drive' : 'park';
}

/** Build SVG monotone cubic spline overlay and end/isolated point dots. */
function buildLineOverlay(hours, chargeHours) {
  const W = 960;
  const H = 110;
  const N = hours.length || 1;
  const fx = h => Number((((h + 0.5) / N) * W).toFixed(2));
  const fy = soc => Number((H - (Math.max(0, Math.min(100, soc)) / 100) * H).toFixed(2));

  const contRuns = [];
  let cur = [];
  for (let h = 0; h < N; h++) {
    const x = hours[h];
    if (x && typeof x.soc === 'number' && Number.isFinite(x.soc)) {
      const ch = !!chargeHours?.[h] || !!x.charging;
      cur.push({ h, x: fx(h), y: fy(x.soc), soc: x.soc, state: slotState(x, ch) });
    } else if (cur.length) {
      contRuns.push(cur);
      cur = [];
    }
  }
  if (cur.length) contRuns.push(cur);

  const grads = AREA_GRADS.map(
    ([id, c, a1, a2]) =>
      `<linearGradient id="bhGrad-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c}" stop-opacity="${a1}"/><stop offset="100%" stop-color="${c}" stop-opacity="${a2}"/></linearGradient>`,
  ).join('');

  const areas = [];
  const strokes = [];
  const dots = [];

  for (const pts of contRuns) {
    if (pts.length === 1) {
      const p = pts[0];
      dots.push(
        `<span class="hours-iso-dot" style="left:${((p.h + 0.5) / N) * 100}%;top:${100 - Math.max(0, Math.min(100, p.soc))}%;background:${STATE_COLOR_VARS[p.state]}"></span>`,
      );
      continue;
    }

    // Fritsch-Carlson monotone tangents keep flat plateaus level without overshoot.
    const L = pts.length;
    const del = [];
    const m = new Array(L).fill(0);
    for (let k = 0; k < L - 1; k++) del.push((pts[k + 1].y - pts[k].y) / (pts[k + 1].x - pts[k].x));
    m[0] = del[0];
    m[L - 1] = del[L - 2];
    for (let k = 1; k < L - 1; k++) m[k] = del[k - 1] * del[k] <= 0 ? 0 : (del[k - 1] + del[k]) / 2;
    for (let k = 0; k < L - 1; k++) {
      if (del[k] === 0) {
        m[k] = 0;
        m[k + 1] = 0;
      } else {
        const a = m[k] / del[k];
        const b = m[k + 1] / del[k];
        const sq = a * a + b * b;
        if (sq > 9) {
          const t = 3 / Math.sqrt(sq);
          m[k] = t * a * del[k];
          m[k + 1] = t * b * del[k];
        }
      }
    }

    let gState = null;
    let sPath = '';
    let aPath = '';
    let aStart = null;
    let prevEnd = null;
    const flush = () => {
      if (!sPath) return;
      strokes.push(`<path class="hours-line-stroke state-${gState}" d="${sPath}"/>`);
      areas.push(`<path fill="url(#bhGrad-${gState})" d="M${aStart.x} ${H}L${aStart.x} ${aStart.y}${aPath}L${prevEnd.x} ${H}Z"/>`);
    };

    for (let k = 0; k < L - 1; k++) {
      const p0 = pts[k];
      const p1 = pts[k + 1];
      const dx = (p1.x - p0.x) / 3;
      const cx1 = Number((p0.x + dx).toFixed(2));
      const cy1 = Number((p0.y + m[k] * dx).toFixed(2));
      const cx2 = Number((p1.x - dx).toFixed(2));
      const cy2 = Number((p1.y - m[k + 1] * dx).toFixed(2));
      const segCmd = `C${cx1} ${cy1} ${cx2} ${cy2} ${p1.x} ${p1.y}`;
      const st = p1.state;
      if (st !== gState) {
        flush();
        gState = st;
        aStart = p0;
        sPath = `M${p0.x} ${p0.y}${segCmd}`;
        aPath = segCmd;
      } else {
        sPath += segCmd;
        aPath += segCmd;
      }
      prevEnd = p1;
    }
    flush();

    const lastP = pts[pts.length - 1];
    if (lastP.h < N - 1) {
      dots.push(
        `<span class="hours-end-dot" style="left:${((lastP.h + 0.5) / N) * 100}%;top:${100 - Math.max(0, Math.min(100, lastP.soc))}%;background:${STATE_COLOR_VARS[lastP.state]}"></span>`,
      );
    }
  }

  return `<svg class="hours-line-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs>${grads}</defs>${areas.join('')}${strokes.join('')}</svg>${dots.join('')}<div class="hours-scrubber" hidden><div class="hours-scrub-line"></div><div class="hours-scrub-dot"></div><div class="hours-scrub-tip"></div></div>`;
}

/** Render the 24h battery level line+area chart section and return hover slot metadata. */
export function renderBatteryHoursSection(d, { lang = 'ko', socDisplay, shortDuration }) {
  const t = CHART_TEXT[lang] || CHART_TEXT.ko;
  const intervalMin = d.interval_minutes || 60;
  const slotTime = i => {
    const mins = i * intervalMin;
    return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  };
  const slotLabel = (x, charging) => {
    if (charging) return t.charge;
    if (x?.last_known) return t.last;
    if (x?.driving) return t.drive;
    return x ? t.park : t.empty;
  };

  const hoverSlots = d.hours.map((x, h) => {
    const charging = !!d.charge_hours?.[h] || !!x?.charging;
    return {
      range: `${slotTime(h)}–${slotTime(h + 1)}`,
      soc: x ? x.soc : null,
      displaySoc: x ? socDisplay(x.soc) : null,
      state: x ? slotState(x, charging) : 'empty',
      label: charging && !x ? t.chargeNoSoc : slotLabel(x, charging),
    };
  });

  const runs = [];
  let runStart = null;
  for (let h = 0; h < d.hours.length; h++) {
    const ch = !!d.charge_hours?.[h] || !!d.hours[h]?.charging;
    if (ch && runStart === null) runStart = h;
    if (!ch && runStart !== null) {
      runs.push([runStart, h - 1]);
      runStart = null;
    }
  }
  if (runStart !== null) runs.push([runStart, d.hours.length - 1]);

  let slotsHtml = '';
  let ridx = 0;
  for (let h = 0; h < d.hours.length; h++) {
    const x = d.hours[h];
    const run = runs[ridx];
    const charging = !!d.charge_hours?.[h] || !!x?.charging;
    if (run && h === run[0]) {
      slotsHtml += `<div class="charge-run-wrap" style="--span:${run[1] - run[0] + 1}"><em aria-hidden="true"><svg viewBox="0 0 32 40"><path d="M19 5 Q21 3 20 7 L17 17 H25 Q27 17 25 20 L13 35 Q11 37 12 33 L15 23 H7 Q5 23 7 20 Z" fill="#5ad46d" stroke="var(--bolt-outline)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg></em>`;
    }
    const statusCls = charging ? 'charging' : x?.last_known ? 'last-known' : x?.driving ? 'driving' : 'parked';
    const levelCls = !charging && x ? (x.soc < 15 ? 'soc-critical' : x.soc < 30 ? 'soc-low' : '') : '';
    const titleText = `${slotTime(h)}–${slotTime(h + 1)} ${x ? (x.last_known ? t.lastKnownPrefix : t.measuredPrefix) + socDisplay(x.soc) + '%' : t.noSocTitle}${charging ? t.chargingNote : ''}`;
    slotsHtml += `<div title="${titleText}" class="hour ${statusCls} ${levelCls}"></div>`;
    if (run && h === run[1]) {
      slotsHtml += '</div>';
      ridx++;
    }
  }

  const lineOverlay = buildLineOverlay(d.hours, d.charge_hours);
  const axisLabelsHtml = t.axisLabels.map(lbl => `<span>${lbl}</span>`).join('');
  const html = `<div class="battery-chart-heading"><h3>${t.heading}</h3></div><div class="history-plot"><div class="hours ${d.interval_minutes === 15 ? 'quarter-hour' : ''} hours-line-mode">${slotsHtml}${lineOverlay}</div><div class="axis"><span>100%</span><span>50%</span><span>0%</span></div></div><div class="hours-label">${axisLabelsHtml}</div><p class="chart-key line-legend"><span class="line-key charge"><i></i>${t.charge}</span><span class="line-key drive"><i></i>${t.drive}</span><span class="line-key park"><i></i>${t.park}</span><span class="line-key last"><i></i>${t.last}</span><span class="line-key low"><i></i>${t.low}</span><span class="line-key crit"><i></i>${t.crit}</span><span>${t.gaps}</span></p><div class="usage-stats"><div>${t.driveTime}<strong>${shortDuration(d.drive_s)}</strong></div><div>${t.chargeTime}<strong>${shortDuration(d.charge_s)}</strong></div></div><p class="chart-key">${t.footnote(d, shortDuration)}</p>`;
  return { html, hoverSlots };
}

/** Bind hover/touch scrubber interaction to the rendered hourly battery line chart. */
export function bindBatteryHoursScrubber(root, hoverSlots, lang = 'ko') {
  const hoursEl = root?.querySelector('.hours.hours-line-mode');
  if (!hoursEl || !Array.isArray(hoverSlots) || !hoverSlots.length) return;
  const scrub = hoursEl.querySelector('.hours-scrubber');
  const lineEl = scrub?.querySelector('.hours-scrub-line');
  const dotEl = scrub?.querySelector('.hours-scrub-dot');
  const tipEl = scrub?.querySelector('.hours-scrub-tip');
  if (!scrub || !lineEl || !dotEl || !tipEl) return;

  const emptyText = (CHART_TEXT[lang] || CHART_TEXT.ko).empty;
  const showSlotAt = clientX => {
    const rect = hoursEl.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(0.99999, (clientX - rect.left) / rect.width));
    const idx = Math.floor(ratio * hoverSlots.length);
    const s = hoverSlots[idx];
    if (!s) return;
    const xPct = ((idx + 0.5) / hoverSlots.length) * 100;
    const color = STATE_COLOR_VARS[s.state] || STATE_COLOR_VARS.park;
    scrub.hidden = false;
    lineEl.style.left = `${xPct}%`;
    tipEl.style.left = `${xPct}%`;
    tipEl.classList.toggle('align-left', xPct < 22);
    tipEl.classList.toggle('align-right', xPct > 78);
    if (s.soc != null) {
      dotEl.hidden = false;
      dotEl.style.left = `${xPct}%`;
      dotEl.style.top = `${100 - Math.max(0, Math.min(100, s.soc))}%`;
      dotEl.style.background = color;
    } else {
      dotEl.hidden = true;
    }
    tipEl.innerHTML = `<span class="tip-time">${esc(s.range)}</span><span class="tip-badge"><i style="background:${color}"></i>${esc(s.label)}</span><span class="tip-soc">${s.soc == null ? emptyText : `${s.displaySoc}%`}</span>`;
  };

  hoursEl.addEventListener('pointermove', e => showSlotAt(e.clientX));
  hoursEl.addEventListener('pointerdown', e => showSlotAt(e.clientX));
  hoursEl.addEventListener('pointerleave', () => { scrub.hidden = true; });
  hoursEl.addEventListener('pointercancel', () => { scrub.hidden = true; });
}
