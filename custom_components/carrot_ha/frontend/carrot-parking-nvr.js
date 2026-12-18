/**
 * Carrot HA Parked Camera NVR Module (Lazy-loaded on the 5th dashboard tab).
 * - Seamless continuous playback across internal 5-minute fMP4 chunks
 * - 2-split (Front + Cabin), 360° WebGL stitched, Front Wide, Cabin Wide views
 * - 0.5x ~ 16x playback speed, -10s/+10s, unified scrubbable timeline
 * - Separate recording settings modal (up to 20h, HAOS Local / NAS, Manual / FIFO)
 * - Zero emojis (inline SVG only)
 */

const dependencyURL = name => {
  const url = new URL(name, import.meta.url);
  const version = new URL(import.meta.url).searchParams.get('v');
  if (version) url.searchParams.set('v', version);
  return url.href;
};

const PRESETS = [
  { id: 1800, ko: '30분', en: '30m' },
  { id: 3600, ko: '1시간', en: '1h' },
  { id: 7200, ko: '2시간', en: '2h' },
  { id: 14400, ko: '4시간', en: '4h' },
  { id: 28800, ko: '8시간', en: '8h' },
  { id: 72000, ko: '수동 중지까지 (최대 20시간)', en: 'Until Stopped (Max 20h)' },
];

const SPEEDS = [0.5, 1, 2, 4, 8, 16];

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtHMS = sec => {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const fmtSize = bytes => {
  const b = Number(bytes || 0);
  if (b >= 1024 ** 3) return `${(b / (1024 ** 3)).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${Math.round(b / (1024 ** 2)).toLocaleString('ko-KR')} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
};

const fmtDur = (sec, lang) => {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (lang === 'en') {
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  }
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  if (m > 0) return `${m}분`;
  return `${s}초`;
};

const fmtClipRange = (startedAt, endedAt, lang) => {
  const locale = lang === 'en' ? 'en-US' : 'ko-KR';
  const s = startedAt ? new Date(startedAt) : null;
  const e = endedAt ? new Date(endedAt) : null;
  if (!s || Number.isNaN(s.getTime())) return lang === 'en' ? 'Recording' : '녹화 클립';
  const datePart = s.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  const t1 = s.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
  const t2 = e && !Number.isNaN(e.getTime()) ? e.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  return t2 ? `${datePart} ${t1} ~ ${t2}` : `${datePart} ${t1}`;
};

const reasonLabel = (reason, gaps, lang) => {
  const mapKo = {
    manual: '수동 중지 · 정상 마감',
    poweroff: '전원 꺼짐 · 직전 1초 보존',
    driving: '주행 전환 · 안전 마감',
    limit_reached: '시간 상한 · 자동 마감',
    ha_restart: 'HA 재시작 · 안전 복구',
  };
  const mapEn = {
    manual: 'Stopped · Saved',
    poweroff: 'Power Off · Preserved',
    driving: 'Driving · Auto Stopped',
    limit_reached: 'Limit Reached · Saved',
    ha_restart: 'HA Restart · Recovered',
  };
  const base = (lang === 'en' ? mapEn : mapKo)[reason] || (lang === 'en' ? 'Saved' : '저장 완료');
  if (gaps && gaps.length > 0) {
    return lang === 'en' ? `Recovered ${gaps.length}x · ${base}` : `통신 복구 ${gaps.length}회 · ${base}`;
  }
  return base;
};

export const PARKING_NVR_CSS = `
  .nvr-shell{display:flex;flex-direction:column;gap:14px}
  .nvr-topbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#131618;border:1px solid var(--line);border-radius:16px;padding:11px 14px}
  :host([data-theme="light"]) .nvr-topbar{background:#fff;border-color:#dbe3ea}
  .nvr-topbar-left,.nvr-topbar-right{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .nvr-rec-btn{appearance:none;border:0;border-radius:11px;padding:9px 15px;font-size:13px;font-weight:750;color:#fff;cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:filter .15s,transform .12s}
  .nvr-rec-btn:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px)}
  .nvr-rec-btn.start{background:linear-gradient(135deg,#1260e8 0%,#0c43ad 100%);box-shadow:0 4px 14px rgba(18,96,232,.35)}
  .nvr-rec-btn.stop{background:linear-gradient(135deg,#dc2626 0%,#991b1b 100%);box-shadow:0 4px 14px rgba(220,38,38,.35)}
  .nvr-rec-btn:disabled{background:#272c33;color:#7c8590;box-shadow:none;cursor:not-allowed}
  :host([data-theme="light"]) .nvr-rec-btn:disabled{background:#e2e8f0;color:#64748b}
  .nvr-live-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9px;font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums}
  .nvr-live-pill.idle{background:rgba(59,130,246,.12);border:1px solid rgba(59,130,246,.3);color:#60a5fa}
  .nvr-live-pill.recording{background:rgba(239,68,68,.16);border:1px solid rgba(239,68,68,.42);color:#f87171}
  .nvr-live-pill.reconnecting{background:rgba(245,158,11,.16);border:1px solid rgba(245,158,11,.42);color:#fbbf24}
  .nvr-live-pill.driving{background:rgba(148,163,184,.14);border:1px solid rgba(148,163,184,.3);color:#94a3b8}
  :host([data-theme="light"]) .nvr-live-pill.idle{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
  :host([data-theme="light"]) .nvr-live-pill.recording{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
  :host([data-theme="light"]) .nvr-live-pill.reconnecting{background:#fffbeb;border-color:#fde68a;color:#b45309}
  .nvr-dot-pulse{width:7px;height:7px;border-radius:50%;background:#ef4444;animation:nvr-pulse 1.6s infinite}
  .nvr-dot-pulse.warn{background:#f59e0b}
  @keyframes nvr-pulse{0%{box-shadow:0 0 0 0 rgba(239,68,68,.65)}70%{box-shadow:0 0 0 6px rgba(239,68,68,0)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}}
  .nvr-chip-btn{appearance:none;border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--ink);border-radius:10px;padding:7px 11px;font-size:12px;font-weight:650;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
  .nvr-chip-btn:hover{background:rgba(255,255,255,.09);border-color:rgba(96,165,250,.5)}
  :host([data-theme="light"]) .nvr-chip-btn{background:#f8fafc;border-color:#cbd5e1;color:#1e293b}
  .nvr-flush-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;background:rgba(16,185,129,.09);border:1px solid rgba(16,185,129,.28);color:#6ee7b7;font-size:11.5px;font-weight:600;flex-wrap:wrap}
  .nvr-flush-bar.warn{background:rgba(245,158,11,.1);border-color:rgba(245,158,11,.35);color:#fbbf24}
  :host([data-theme="light"]) .nvr-flush-bar{background:#ecfdf5;border-color:#a7f3d0;color:#047857}
  :host([data-theme="light"]) .nvr-flush-bar.warn{background:#fffbeb;border-color:#fde68a;color:#b45309}
  .nvr-workspace{display:grid;grid-template-columns:minmax(0,1.85fr) minmax(270px,1fr);gap:14px;align-items:stretch}
  @container (max-width:780px){.nvr-workspace{grid-template-columns:1fr}}
  .nvr-monitor-card{background:#101317;border:1px solid var(--line);border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
  :host([data-theme="light"]) .nvr-monitor-card{background:#fff;border-color:#dbe3ea}
  .nvr-monitor-header{padding:10px 14px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .nvr-seg-switch{display:inline-flex;background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:9px;padding:2px;gap:2px}
  :host([data-theme="light"]) .nvr-seg-switch{background:#f1f5f9;border-color:#cbd5e1}
  .nvr-seg-btn{appearance:none;border:0;background:transparent;color:var(--muted);font-size:11.5px;font-weight:700;padding:5px 10px;border-radius:7px;cursor:pointer;white-space:nowrap}
  .nvr-seg-btn.active{background:#2563eb;color:#fff}
  .nvr-seg-btn.live-active{background:#dc2626;color:#fff}
  .nvr-viewport{position:relative;width:100%;aspect-ratio:16/9;background:#05070a;overflow:hidden;user-select:none;touch-action:none}
  .nvr-viewport.draggable{cursor:grab}.nvr-viewport.draggable:active{cursor:grabbing}
  .nvr-split-grid{display:grid;grid-template-columns:1fr 1fr;width:100%;height:100%;gap:2px;background:#1c222b}
  .nvr-split-pane{position:relative;width:100%;height:100%;overflow:hidden;background:#05070a}
  .nvr-viewport video,.nvr-viewport canvas{width:100%;height:100%;object-fit:contain;display:block;background:#05070a}
  .nvr-split-pane video{object-fit:contain}
  .nvr-360-toggle{appearance:none;display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--muted);border-radius:999px;padding:4px 10px 4px 8px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;transition:all .15s}
  .nvr-360-toggle:hover{color:var(--ink);border-color:rgba(96,165,250,.5)}
  .nvr-360-toggle[aria-checked="true"]{background:rgba(37,99,235,.18);border-color:#3b82f6;color:#93c5fd}
  :host([data-theme="light"]) .nvr-360-toggle{background:#f1f5f9;border-color:#cbd5e1;color:#475569}
  :host([data-theme="light"]) .nvr-360-toggle[aria-checked="true"]{background:#dbeafe;border-color:#2563eb;color:#1d4ed8}
  .nvr-switch-track{position:relative;width:28px;height:16px;border-radius:999px;background:#334155;transition:background .15s;flex-shrink:0}
  :host([data-theme="light"]) .nvr-switch-track{background:#cbd5e1}
  .nvr-360-toggle[aria-checked="true"] .nvr-switch-track{background:#2563eb}
  .nvr-switch-thumb{position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:transform .15s}
  .nvr-360-toggle[aria-checked="true"] .nvr-switch-thumb{transform:translateX(12px)}
  .nvr-monitor-card.is-fullscreen{position:fixed;inset:0;z-index:99999;width:100vw;height:100dvh;border-radius:0;border:0;background:#05070a;color:#f3f4f4;--ink:#f3f4f4;--muted:#9aa3ad;--line:rgba(255,255,255,.16);box-sizing:border-box;font-family:Inter,Pretendard,'Noto Sans KR',system-ui,sans-serif}
  .nvr-monitor-card.is-fullscreen *{box-sizing:border-box}
  .nvr-monitor-card.is-fullscreen .nvr-cam-label{top:64px}
  .nvr-monitor-card.is-fullscreen .nvr-hud-tr{top:64px}
  .nvr-monitor-card.is-fullscreen .nvr-viewport{flex:1;aspect-ratio:auto;height:100%;min-height:0}
  .nvr-monitor-card.is-fullscreen .nvr-monitor-header{position:absolute;top:0;left:0;right:0;z-index:10;background:linear-gradient(180deg,rgba(6,9,14,.86) 0%,rgba(6,9,14,.55) 75%,transparent 100%);border-bottom:0;padding:14px 18px 20px;transition:opacity .25s ease}
  .nvr-monitor-card.is-fullscreen .nvr-transport-wrap{position:absolute;bottom:0;left:0;right:0;z-index:10;background:linear-gradient(0deg,rgba(6,9,14,.9) 0%,rgba(6,9,14,.62) 78%,transparent 100%);border-top:0;padding:22px 18px 16px;transition:opacity .25s ease}
  .nvr-monitor-card.is-fullscreen .nvr-chip-btn,.nvr-monitor-card.is-fullscreen .nvr-seg-switch,.nvr-monitor-card.is-fullscreen .nvr-speed-group,.nvr-monitor-card.is-fullscreen .nvr-360-toggle{background:rgba(15,23,42,.72);border-color:rgba(255,255,255,.18);color:#f3f4f4}
  .nvr-monitor-card.is-fullscreen .nvr-seg-btn,.nvr-monitor-card.is-fullscreen .nvr-speed-btn{color:#cbd5e1}
  .nvr-monitor-card.is-fullscreen .nvr-seg-btn.active,.nvr-monitor-card.is-fullscreen .nvr-speed-btn.active{color:#fff}
  .nvr-monitor-card.is-fullscreen .nvr-scrubber-rail{background:rgba(15,23,42,.78);border-color:rgba(255,255,255,.22)}
  .nvr-fs-clip-btn{display:none}
  .nvr-monitor-card.is-fullscreen .nvr-fs-clip-btn{display:inline-flex}
  .nvr-fs-drawer{display:none}
  .nvr-monitor-card.is-fullscreen .nvr-fs-drawer{display:flex;flex-direction:column;position:absolute;top:0;right:0;bottom:0;width:min(320px,86vw);z-index:20;background:rgba(12,16,22,.92);backdrop-filter:blur(12px);border-left:1px solid rgba(255,255,255,.16);transform:translateX(100%);transition:transform .22s cubic-bezier(.16,1,.3,1);box-shadow:-12px 0 36px rgba(0,0,0,.6)}
  .nvr-monitor-card.is-fullscreen .nvr-fs-drawer.open{transform:translateX(0)}
  .nvr-fs-drawer-head{padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.14);display:flex;align-items:center;justify-content:space-between;gap:8px}
  .nvr-fs-drawer-head strong{font-size:14px;color:#f3f4f4}
  .nvr-fs-drawer-list{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px}
  .nvr-fs-drawer-item{appearance:none;text-align:left;width:100%;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:11px;padding:10px 12px;color:#f3f4f4;cursor:pointer;display:flex;flex-direction:column;gap:5px;transition:all .14s}
  .nvr-fs-drawer-item:hover{background:rgba(255,255,255,.09);border-color:rgba(96,165,250,.5)}
  .nvr-fs-drawer-item.active{background:rgba(37,99,235,.22);border-color:#3b82f6;box-shadow:inset 3px 0 0 #3b82f6}
  .nvr-monitor-card.is-fullscreen.is-hud-hidden .nvr-monitor-header,.nvr-monitor-card.is-fullscreen.is-hud-hidden .nvr-transport-wrap{opacity:0;pointer-events:none}
  .nvr-monitor-card.is-fullscreen.is-hud-hidden{cursor:none}
  .nvr-empty-stage{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#94a3b8;font-size:13px;text-align:center;padding:20px}
  .nvr-cam-label{position:absolute;top:10px;left:10px;background:rgba(8,11,16,.74);border:1px solid rgba(255,255,255,.14);color:#f3f4f4;font-size:11px;font-weight:700;padding:4px 8px;border-radius:7px;pointer-events:none}
  .nvr-hud-tr{position:absolute;top:10px;right:10px;background:rgba(8,11,16,.74);border:1px solid rgba(255,255,255,.14);color:#e2e8f0;font-size:11px;font-weight:700;padding:4px 9px;border-radius:7px;pointer-events:none;font-variant-numeric:tabular-nums}
  .nvr-hud-bl{position:absolute;bottom:10px;left:10px;background:rgba(8,11,16,.72);border:1px solid rgba(255,255,255,.12);color:#cbd5e1;font-size:11px;padding:4px 9px;border-radius:7px;pointer-events:none}
  .nvr-transport-wrap{padding:12px 14px 14px;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line)}
  .nvr-timeline-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:var(--muted);flex-wrap:wrap}
  .nvr-timeline-meta strong{color:var(--ink);font-variant-numeric:tabular-nums}
  .nvr-scrubber-wrap{display:flex;flex-direction:column;gap:5px}
  .nvr-time-scale{display:flex;justify-content:space-between;font-size:10px;color:var(--muted);font-weight:650;font-variant-numeric:tabular-nums;user-select:none;padding:0 2px}
  .nvr-scrubber-rail{position:relative;width:100%;height:24px;background:#0a0d11;border:1px solid var(--line);border-radius:8px;cursor:pointer;overflow:hidden;touch-action:none}
  :host([data-theme="light"]) .nvr-scrubber-rail{background:#e2e8f0;border-color:#cbd5e1}
  .nvr-scrubber-track{position:absolute;inset:3px;border-radius:5px;background:rgba(37,99,235,.24);overflow:hidden}
  .nvr-scrubber-fill{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#1d4ed8 0%,#38bdf8 100%);border-radius:5px;pointer-events:none}
  .nvr-scrubber-fill.live{background:linear-gradient(90deg,#b91c1c 0%,#ef4444 100%)}
  .nvr-scrubber-gap{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(45deg,rgba(245,158,11,.85),rgba(245,158,11,.85) 3px,rgba(15,23,42,.85) 3px,rgba(15,23,42,.85) 6px);z-index:2;pointer-events:none}
  .nvr-scrubber-endcap{position:absolute;right:0;top:0;bottom:0;width:4px;background:#ef4444;z-index:3;pointer-events:none}
  .nvr-scrubber-head{position:absolute;top:1px;bottom:1px;width:4px;margin-left:-2px;background:#fff;border-radius:3px;box-shadow:0 0 8px rgba(0,0,0,.75);z-index:4;pointer-events:none}
  .nvr-controls-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .nvr-ctrl-group{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .nvr-speed-group{display:inline-flex;align-items:center;background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:9px;padding:2px;gap:2px}
  :host([data-theme="light"]) .nvr-speed-group{background:#f1f5f9;border-color:#cbd5e1}
  .nvr-speed-btn{appearance:none;border:0;background:transparent;color:var(--muted);font-size:11px;font-weight:700;padding:4px 7px;border-radius:6px;cursor:pointer;font-variant-numeric:tabular-nums}
  .nvr-speed-btn:hover{color:var(--ink)}.nvr-speed-btn.active{background:#2563eb;color:#fff}
  .nvr-sidebar{background:#131618;border:1px solid var(--line);border-radius:18px;display:flex;flex-direction:column;overflow:hidden;min-height:420px}
  :host([data-theme="light"]) .nvr-sidebar{background:#fff;border-color:#dbe3ea}
  .nvr-sidebar-head{padding:13px 14px 10px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:9px}
  .nvr-sidebar-title-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .nvr-sidebar-title-row h3{font-size:14px;font-weight:750;margin:0;color:var(--ink)}
  .nvr-sidebar-title-row span{font-size:11px;color:var(--muted)}
  .nvr-filter-row{display:flex;gap:4px;flex-wrap:wrap}
  .nvr-fbtn{appearance:none;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:7px;padding:4px 8px;font-size:11px;font-weight:650;cursor:pointer}
  .nvr-fbtn.active{background:#2563eb;border-color:#2563eb;color:#fff}
  :host([data-theme="light"]) .nvr-fbtn{border-color:#cbd5e1;color:#475569}
  :host([data-theme="light"]) .nvr-fbtn.active{background:#1d4ed8;border-color:#1d4ed8;color:#fff}
  .nvr-clip-scroll{flex:1;overflow-y:auto;max-height:500px;padding:8px;display:flex;flex-direction:column;gap:7px}
  .nvr-clip-card{border:1px solid var(--line);background:rgba(255,255,255,.02);border-radius:12px;padding:10px 11px;display:flex;flex-direction:column;gap:7px;cursor:pointer;transition:all .14s}
  .nvr-clip-card:hover{border-color:rgba(96,165,250,.45);background:rgba(255,255,255,.045)}
  .nvr-clip-card.selected{border-color:#3b82f6;background:rgba(37,99,235,.14);box-shadow:inset 3px 0 0 #3b82f6}
  :host([data-theme="light"]) .nvr-clip-card{background:#f8fafc;border-color:#e2e8f0}
  :host([data-theme="light"]) .nvr-clip-card.selected{background:#eff6ff;border-color:#2563eb}
  .nvr-clip-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .nvr-clip-top b{font-size:12.5px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvr-clip-sub{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--muted)}
  .nvr-clip-foot{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .nvr-tag{display:inline-flex;align-items:center;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:700;white-space:nowrap}
  .nvr-tag.local{background:rgba(59,130,246,.15);color:#60a5fa}.nvr-tag.nas{background:rgba(16,185,129,.15);color:#34d399}
  .nvr-tag.poweroff{background:rgba(239,68,68,.16);color:#f87171}.nvr-tag.recovered{background:rgba(245,158,11,.16);color:#fbbf24}
  .nvr-tag.ok{background:rgba(148,163,184,.16);color:#cbd5e1}.nvr-tag.locked{background:rgba(168,85,247,.18);color:#c084fc}
  :host([data-theme="light"]) .nvr-tag.local{background:#dbeafe;color:#1d4ed8}:host([data-theme="light"]) .nvr-tag.nas{background:#dcfce7;color:#15803d}
  :host([data-theme="light"]) .nvr-tag.poweroff{background:#fee2e2;color:#b91c1c}:host([data-theme="light"]) .nvr-tag.recovered{background:#fef3c7;color:#b45309}
  :host([data-theme="light"]) .nvr-tag.ok{background:#e2e8f0;color:#475569}:host([data-theme="light"]) .nvr-tag.locked{background:#f3e8ff;color:#7e22ce}
  .nvr-icon-btn{appearance:none;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:7px;padding:4px 8px;font-size:11px;font-weight:650;cursor:pointer;white-space:nowrap;flex-shrink:0}
  .nvr-icon-btn:hover{color:var(--ink);border-color:#60a5fa}.nvr-icon-btn.danger:hover{color:#f87171;border-color:#ef4444}
  :host([data-theme="light"]) .nvr-icon-btn{border-color:#cbd5e1;color:#475569}
  .nvr-legacy{border:1px solid var(--line);border-radius:16px;background:#131618;overflow:hidden;margin-top:14px}
  :host([data-theme="light"]) .nvr-legacy{background:#fff;border-color:#dbe3ea}
  .nvr-legacy>summary{list-style:none;cursor:pointer;padding:13px 16px;display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:700;color:var(--ink)}
  .nvr-legacy>summary::-webkit-details-marker{display:none}
  .nvr-legacy-body{padding:0 16px 16px;border-top:1px solid var(--line)}
  .nvr-set-overlay{position:fixed;inset:0;z-index:9999;background:rgba(4,7,11,.78);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
  .nvr-set-modal{width:min(540px,100%);max-height:90vh;overflow-y:auto;background:#12161b;border:1px solid #2b313a;border-radius:20px;color:#f3f4f4;box-shadow:0 24px 64px rgba(0,0,0,.75)}
  :host([data-theme="light"]) .nvr-set-modal{background:#fff;border-color:#cbd5e1;color:#0f172a}
  .nvr-set-head{padding:15px 18px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between}
  .nvr-set-body{padding:16px 18px 20px;display:flex;flex-direction:column;gap:16px}
  .nvr-set-label{font-size:12px;font-weight:700;color:var(--ink);display:flex;justify-content:space-between;align-items:center;margin-bottom:7px}
  .nvr-set-label small{color:var(--muted);font-weight:500;font-size:11px}
  .nvr-set-pills{display:flex;flex-wrap:wrap;gap:6px}
  .nvr-set-pill{appearance:none;border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--muted);border-radius:9px;padding:7px 11px;font-size:12px;font-weight:650;cursor:pointer}
  .nvr-set-pill.active{background:rgba(37,99,235,.22);border-color:#3b82f6;color:#93c5fd}
  :host([data-theme="light"]) .nvr-set-pill.active{background:#dbeafe;border-color:#2563eb;color:#1d4ed8}
  .nvr-set-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .nvr-set-card{appearance:none;text-align:left;border:1px solid var(--line);background:rgba(255,255,255,.03);border-radius:12px;padding:11px 12px;cursor:pointer;display:flex;flex-direction:column;gap:4px;color:var(--ink)}
  .nvr-set-card.active{background:rgba(37,99,235,.14);border-color:#3b82f6}
  .nvr-set-card small{font-size:11px;color:var(--muted);word-break:break-all}
  .nvr-set-input{flex:1;min-width:0;background:rgba(0,0,0,.28);border:1px solid var(--line);border-radius:9px;padding:8px 10px;color:var(--ink);font-size:12px;font-family:ui-monospace,monospace}
  :host([data-theme="light"]) .nvr-set-input{background:#f8fafc;border-color:#cbd5e1;color:#0f172a}
  .nvr-err{padding:9px 12px;border-radius:10px;background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.38);color:#fca5a5;font-size:12px}
`;

export class ParkingNvrController {
  constructor(dashCard, lang = 'ko') {
    this.card = dashCard;
    this.lang = lang === 'en' ? 'en' : 'ko';
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'parking-nvr-root';
    this.host = this.rootEl;
    this.state = null;
    this.error = '';
    this.loading = false;
    this.viewerMode = 'playback'; // 'live' | 'playback'
    this.camLayout = 'split';     // 'split' | 'front' | 'cabin'
    this.enable360 = false;       // 360° view toggle (OFF by default)
    this.filter = 'all';
    this.selectedClipId = null;
    this.speed = 1;
    this.isPlaying = false;
    this.playheadSec = 0;
    this.activeSegIdx = 0;
    this.settingsOpen = false;
    this.fullscreen = false;
    this.fsDrawerOpen = false;
    this._hudTimer = null;
    this._onKeyDown = e => {
      if (e.key === 'Escape' && this.fullscreen) this.setFullscreen(false);
    };
    this._onFsChange = () => {
      if (!document.fullscreenElement && this.fullscreen && this._nativeFsActive) {
        this._nativeFsActive = false;
        this.setFullscreen(false);
      }
    };
    this._nativeFsActive = false;
    this._fsPortal = null;
    this._fsPlaceholder = null;
    this._pollTimer = null;
    this._blobUrls = [];
    this._wideBlobUrl = null;
    this._driverBlobUrl = null;
    this._lastStateSig = '';
    this._wideVideo = null;
    this._driverVideo = null;
    this._renderer360 = null;
    this._raf = null;
    this._yaw = 0;
    this._pitch = 0;
    this._loadedKey = '';
  }

  get entryId() {
    return this.card?.device?.entry_id || this.card?.config?.device_id || '';
  }

  mount(hostEl) {
    if (!hostEl) return;
    const rootNode = hostEl.getRootNode?.();
    if (rootNode && rootNode.querySelector && !rootNode.querySelector('#carrot-parking-nvr-style')) {
      const st = document.createElement('style');
      st.id = 'carrot-parking-nvr-style';
      st.textContent = PARKING_NVR_CSS;
      rootNode.appendChild(st);
    }
    if (this.rootEl.parentNode !== hostEl) {
      hostEl.textContent = '';
      hostEl.appendChild(this.rootEl);
    }
    this.host = this.rootEl;
    if (!this._pollTimer) {
      this._pollTimer = setInterval(() => {
        if (this.card?.tab === 'vehicle' && !document.hidden) this.refresh(true);
      }, 4000);
    }
    if (!this.rootEl.childElementCount) this.render();
    if (!this.state && !this.loading) this.refresh();
  }

  destroy() {
    clearInterval(this._pollTimer);
    this._pollTimer = null;
    clearTimeout(this._hudTimer);
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('fullscreenchange', this._onFsChange);
    this._teardownPortal();
    cancelAnimationFrame(this._raf);
    this._raf = null;
    this._revokeBlobs();
    this._renderer360 = null;
  }

  _teardownPortal() {
    if (this._fsPortal) {
      const mon = this._fsPortal.shadowRoot?.querySelector('#nvrMonitorCard');
      if (mon && this._fsPlaceholder?.parentNode) {
        mon.classList.remove('is-fullscreen', 'is-hud-hidden');
        this._fsPlaceholder.parentNode.replaceChild(mon, this._fsPlaceholder);
      }
      this._fsPortal.remove();
      this._fsPortal = null;
      this._fsPlaceholder = null;
    }
  }

  _activeMonitor() {
    return this._fsPortal?.shadowRoot?.querySelector('#nvrMonitorCard') || this.host?.querySelector('#nvrMonitorCard');
  }

  _bumpHud() {
    const mon = this._activeMonitor();
    if (!mon) return;
    mon.classList.remove('is-hud-hidden');
    clearTimeout(this._hudTimer);
    if (this.fullscreen && this.isPlaying && !this.fsDrawerOpen) {
      this._hudTimer = setTimeout(() => {
        if (this.fullscreen && this.isPlaying && !this.fsDrawerOpen) {
          this._activeMonitor()?.classList.add('is-hud-hidden');
        }
      }, 3000);
    }
  }

  setFullscreen(on) {
    this.fullscreen = Boolean(on);
    const mon = this._activeMonitor();
    if (!mon) return;
    clearTimeout(this._hudTimer);
    const btn = mon.querySelector('[data-nvr="toggle-fs"]');
    if (btn) {
      const ko = this.lang !== 'en';
      btn.setAttribute('aria-pressed', this.fullscreen ? 'true' : 'false');
      btn.innerHTML = this.fullscreen
        ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>${ko ? '축소' : 'Exit'}`
        : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>${ko ? '전체화면' : 'Fullscreen'}`;
    }
    if (this.fullscreen) {
      // Mount into a document.body portal so container-type / HA sidebar never clips fixed fullscreen
      if (!this._fsPortal) {
        const portal = document.createElement('div');
        portal.id = 'carrot-nvr-fs-portal';
        const sr = portal.attachShadow({ mode: 'open' });
        const st = document.createElement('style');
        st.textContent = PARKING_NVR_CSS;
        sr.appendChild(st);
        const placeholder = document.createElement('div');
        placeholder.style.display = 'none';
        mon.parentNode?.insertBefore(placeholder, mon);
        sr.appendChild(mon);
        document.body.appendChild(portal);
        this._fsPortal = portal;
        this._fsPlaceholder = placeholder;
      }
      mon.classList.add('is-fullscreen');
      mon.classList.remove('is-hud-hidden');
      document.addEventListener('keydown', this._onKeyDown);
      document.addEventListener('fullscreenchange', this._onFsChange);
      if (mon.requestFullscreen && !document.fullscreenElement) {
        mon.requestFullscreen().then(() => { this._nativeFsActive = true; }).catch(() => {});
      }
      this._bumpHud();
    } else {
      document.removeEventListener('keydown', this._onKeyDown);
      document.removeEventListener('fullscreenchange', this._onFsChange);
      if (document.fullscreenElement && this._nativeFsActive) {
        this._nativeFsActive = false;
        document.exitFullscreen?.().catch(() => {});
      }
      this._teardownPortal();
    }
  }

  _revokeBlobs() {
    for (const u of this._blobUrls) {
      try { URL.revokeObjectURL(u); } catch {}
    }
    this._blobUrls = [];
    this._wideBlobUrl = null;
    this._driverBlobUrl = null;
  }

  _stateSig(data) {
    if (!data) return '';
    return JSON.stringify({
      status: data.status,
      camera_ready: data.camera_ready,
      settings: data.settings,
      clips: (data.clips || []).map(c => [c.id, c.duration_s, c.size_bytes, c.locked, c.end_reason]),
    });
  }

  async refresh(quiet = false) {
    const id = encodeURIComponent(this.entryId);
    if (!id || !this.card?._hass) return;
    if (!quiet) { this.loading = true; this.error = ''; this.render(); }
    try {
      const data = await this.card._hass.callApi('GET', `carrot_ha/v1/parking_recordings/${id}`);
      const prevSig = this._lastStateSig;
      const nextSig = this._stateSig(data);
      this.state = data;
      this._lastStateSig = nextSig;
      this.error = '';
      if (!this.selectedClipId && data.clips?.length) {
        this.selectedClipId = data.clips[0].id;
      } else if (this.selectedClipId && !data.clips?.some(c => c.id === this.selectedClipId)) {
        this.selectedClipId = data.clips?.[0]?.id || null;
      }
      if (!data.clips?.length && data.status !== 'idle') {
        this.viewerMode = 'live';
      }
      // During quiet background polling, avoid destroying active <video> elements when only live counters changed.
      if (quiet && prevSig === nextSig && this.host?.childElementCount > 0) {
        const active = data.active_session;
        if (active && data.status === 'recording') {
          const pill = this.host.querySelector('.nvr-live-pill.recording');
          if (pill) pill.innerHTML = `<span class="nvr-dot-pulse"></span>REC ${fmtHMS(active.elapsed_s)} · ${fmtSize(active.size_bytes)}`;
        }
        return;
      }
    } catch (err) {
      this.error = err?.body?.error || err?.message || (this.lang === 'en' ? 'Failed to load parking recordings' : '주차 녹화 상태를 불러오지 못했습니다.');
    } finally {
      this.loading = false;
    }
    this.render();
  }

  async _apiPost(path, body) {
    const id = encodeURIComponent(this.entryId);
    if (!id || !this.card?._hass) return null;
    this.error = '';
    try {
      return await this.card._hass.callApi('POST', `carrot_ha/v1/parking_recordings/${id}${path}`, body);
    } catch (err) {
      this.error = err?.body?.error || err?.message || 'Request failed';
      this.render();
      return null;
    }
  }

  _currentClip() {
    const clips = this.state?.clips || [];
    return clips.find(c => c.id === this.selectedClipId) || clips[0] || null;
  }

  _segBounds(clip) {
    const segs = clip?.segments || [];
    let acc = 0;
    return segs.map(s => {
      const start = acc;
      const dur = Math.max(0.1, Number(s.duration_s || 0));
      acc += dur;
      return { ...s, start, end: acc, dur };
    });
  }

  async _loadSegmentMedia(clip, segIdx, seekLocal = 0, autoPlay = false) {
    if (!clip || !this.card?._hass) return;
    const bounds = this._segBounds(clip);
    const seg = bounds[segIdx];
    if (!seg) return;
    const key = `${clip.id}:${seg.index}`;
    this.activeSegIdx = segIdx;

    if (this._loadedKey !== key || (!this._wideBlobUrl && !this._driverBlobUrl)) {
      this._loadedKey = key;
      this._revokeBlobs();
      const id = encodeURIComponent(this.entryId);
      const fetchBlob = async cam => {
        const res = await this.card._hass.fetchWithAuth(`/api/carrot_ha/v1/parking_recordings/${id}/clips/${encodeURIComponent(clip.id)}/media/${cam}/${seg.index}`);
        if (!res.ok) return null;
        const url = URL.createObjectURL(await res.blob());
        this._blobUrls.push(url);
        return url;
      };
      const [wUrl, dUrl] = await Promise.all([
        seg.has_wide ? fetchBlob('wide') : Promise.resolve(null),
        seg.has_driver ? fetchBlob('driver') : Promise.resolve(null),
      ]);
      if (this._loadedKey !== key) return;
      this._wideBlobUrl = wUrl;
      this._driverBlobUrl = dUrl;
    }

    const attach = (v, url) => {
      if (!v || !url) return;
      v.preload = 'auto';
      v.playbackRate = this.speed;
      const applySeekAndPlay = () => {
        v.playbackRate = this.speed;
        try { v.currentTime = Math.max(0.01, seekLocal); } catch {}
        if (autoPlay) v.play().catch(() => {});
        else v.pause();
      };
      if (v.src !== url) {
        v.onloadedmetadata = applySeekAndPlay;
        v.onerror = () => {
          this.error = this.lang === 'en'
            ? `Video decode error (code ${v.error?.code || 'unknown'})`
            : `영상 디코딩 오류 (code ${v.error?.code || 'unknown'})`;
        };
        v.src = url;
        v.load();
      } else {
        applySeekAndPlay();
      }
    };
    attach(this._wideVideo, this._wideBlobUrl);
    attach(this._driverVideo, this._driverBlobUrl);
  }

  async seekGlobal(globalSec, autoPlay = this.isPlaying) {
    const clip = this._currentClip();
    if (!clip) return;
    const bounds = this._segBounds(clip);
    if (!bounds.length) return;
    const total = bounds[bounds.length - 1].end;
    const clamped = Math.max(0, Math.min(total, globalSec));
    this.playheadSec = clamped;
    let idx = bounds.findIndex(b => clamped < b.end);
    if (idx === -1) idx = bounds.length - 1;
    const local = Math.max(0, clamped - bounds[idx].start);
    await this._loadSegmentMedia(clip, idx, local, autoPlay);
    this._syncScrubberDom();
  }

  _syncScrubberDom() {
    const scope = this._activeMonitor() || this.host;
    if (!scope) return;
    const clip = this._currentClip();
    if (!clip) return;
    const dur = Math.max(1, Number(clip.duration_s || 1));
    const pct = Math.min(100, (this.playheadSec / dur) * 100);
    const fill = scope.querySelector('#nvrScrubberFill');
    const head = scope.querySelector('#nvrScrubberHead');
    const txt = scope.querySelector('#nvrPlayheadText');
    if (fill) fill.style.width = `${pct}%`;
    if (head) head.style.left = `${pct}%`;
    if (txt) txt.textContent = fmtHMS(this.playheadSec);
  }

  async _start360Loop(canvas) {
    if (!canvas) return;
    const { Camera360Renderer } = await import(dependencyURL('./carrot-camera-360.js'));
    this._renderer360 = new Camera360Renderer(canvas);
    cancelAnimationFrame(this._raf);
    const tick = () => {
      if (!this.host || !this._renderer360 || !this.enable360) return;
      this._renderer360.viewMode = 0;
      this._renderer360.yaw = this._yaw;
      this._renderer360.pitch = this._pitch;
      if (this._wideVideo && this._wideVideo.readyState >= 2) {
        this._renderer360.updateTexture(0, this._wideVideo);
      }
      if (this._driverVideo && this._driverVideo.readyState >= 2) {
        this._renderer360.updateTexture(1, this._driverVideo);
      }
      this._renderer360.render();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  render() {
    if (!this.host) return;
    const wasFullscreen = this.fullscreen;
    if (this._fsPortal) this._teardownPortal();
    const ko = this.lang !== 'en';
    const st = this.state;
    const status = st?.status || 'idle';
    const active = st?.active_session;
    const settings = st?.settings || { preset_seconds: 72000, storage_target: 'local', local_path: '/media/carrot_ha/parking_recordings', nas_path: '', fifo_enabled: false };
    const clips = st?.clips || [];
    const clip = this._currentClip();
    const isDriving = Boolean(this.card?.v?.onroad || this.card?.v?.driving);
    const cameraReady = Boolean(st?.camera_ready) && !isDriving;
    const totalBytes = clips.reduce((a, c) => a + Number(c.size_bytes || 0), 0);

    let badgeHtml = '';
    if (isDriving) {
      badgeHtml = `<span class="nvr-live-pill driving"><i class="dot"></i>${ko ? '주행 중 · 안전 인터락' : 'Driving · Safety Interlock'}</span>`;
    } else if (status === 'recording' && active) {
      badgeHtml = `<span class="nvr-live-pill recording"><span class="nvr-dot-pulse"></span>REC ${fmtHMS(active.elapsed_s)} · ${fmtSize(active.size_bytes)}</span>`;
    } else if (status === 'reconnecting' && active) {
      badgeHtml = `<span class="nvr-live-pill reconnecting"><span class="nvr-dot-pulse warn"></span>${ko ? `재연결 대기 (${active.reconnect_elapsed_s}초) · 직전까지 보존됨` : `Reconnecting (${active.reconnect_elapsed_s}s) · Saved`}</span>`;
    } else {
      const targetTxt = settings.storage_target === 'nas' ? 'NAS' : (ko ? 'HAOS 로컬' : 'HAOS Local');
      const capTxt = settings.preset_seconds >= 72000 ? (ko ? '20시간' : '20h') : fmtDur(settings.preset_seconds, this.lang);
      badgeHtml = `<span class="nvr-live-pill idle"><i class="dot"></i>${ko ? `대기 중 · ${targetTxt} · 상한 ${capTxt}` : `Standby · ${targetTxt} · Max ${capTxt}`}</span>`;
    }

    const filteredClips = clips.filter(c => {
      if (this.filter === 'locked') return c.locked;
      if (this.filter === 'poweroff') return c.end_reason === 'poweroff';
      if (this.filter === 'recovered') return (c.gaps || []).length > 0;
      return true;
    });

    const flushBar = status === 'recording' && active
      ? `<div class="nvr-flush-bar"><span>${ko ? `실시간 디스크 안전 저장 정상${active.last_flush_ago_s != null ? ` (${active.last_flush_ago_s}초 전)` : ''} · 콤마 전원이 꺼져도 직전 1~2초 전까지 보존됩니다.` : 'Real-time disk flush active · Footage up to last 1-2s preserved on power-off.'}</span><span>${ko ? '콤마 디스크 쓰기 0' : '0 Comma Disk Writes'}</span></div>`
      : status === 'reconnecting' && active
        ? `<div class="nvr-flush-bar warn"><span>${ko ? '통신 끊김 감지: 직전까지의 녹화가 HA에 안전하게 보존되었습니다. 재연결 시 자동으로 이어서 녹화합니다.' : 'Connection lost: prior footage safely saved. Will auto-resume on reconnect.'}</span><span>${active.reconnect_elapsed_s}s</span></div>`
        : '';

    const dur = Math.max(1, Number(clip?.duration_s || 1));
    const pct = Math.min(100, (this.playheadSec / dur) * 100);
    const gapMarkers = (clip?.gaps || []).map(g => {
      const left = Math.min(98, (Number(g.at_s || 0) / dur) * 100);
      return `<div class="nvr-scrubber-gap" style="left:${left}%;width:1.4%;" title="${ko ? '통신 복구 구간' : 'Reconnected gap'}"></div>`;
    }).join('');
    const endCap = clip?.end_reason === 'poweroff' ? `<div class="nvr-scrubber-endcap" title="${ko ? '전원 꺼짐 시점' : 'Power-off point'}"></div>` : '';

    this.host.innerHTML = `
      <div class="nvr-shell">
        ${this.error ? `<div class="nvr-err">${esc(this.error)}</div>` : ''}
        <div class="nvr-topbar">
          <div class="nvr-topbar-left">
            ${status === 'idle' ? `
              <button type="button" class="nvr-rec-btn start" data-nvr="start" ${cameraReady ? '' : 'disabled'}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="12" cy="12" r="7"/></svg>
                ${isDriving ? (ko ? '주행 중 녹화 불가' : 'Disabled while Driving') : (ko ? '주차 녹화 시작' : 'Start Recording')}
              </button>
            ` : `
              <button type="button" class="nvr-rec-btn stop" data-nvr="stop">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>
                ${ko ? '녹화 중지' : 'Stop Recording'}
              </button>
            `}
            ${badgeHtml}
          </div>
          <div class="nvr-topbar-right">
            <button type="button" class="nvr-chip-btn" data-nvr="open-live360" ${cameraReady ? '' : 'disabled'}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="10" ry="4"/><line x1="12" y1="2" x2="12" y2="22"/></svg>
              ${ko ? '실시간 360°' : 'Live 360°'}
            </button>
            <button type="button" class="nvr-chip-btn" data-nvr="open-settings">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              ${ko ? '녹화 설정' : 'Settings'}
            </button>
          </div>
        </div>
        ${flushBar}

        <div class="nvr-workspace">
          <section class="nvr-monitor-card ${this.fullscreen ? 'is-fullscreen' : ''}" id="nvrMonitorCard">
            <div class="nvr-monitor-header">
              <div style="font-size:12.5px;font-weight:700;color:var(--ink);">
                ${clip ? esc(fmtClipRange(clip.started_at, clip.ended_at, this.lang)) : (ko ? '녹화 클립을 선택하거나 녹화를 시작하세요' : 'Select a clip or start recording')}
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <div class="nvr-seg-switch">
                  <button type="button" class="nvr-seg-btn ${!this.enable360 && this.camLayout === 'split' ? 'active' : ''}" data-nvr-layout="split">${ko ? '전방+실내 분할' : '2-Split'}</button>
                  <button type="button" class="nvr-seg-btn ${!this.enable360 && this.camLayout === 'front' ? 'active' : ''}" data-nvr-layout="front">${ko ? '전방 광각' : 'Front'}</button>
                  <button type="button" class="nvr-seg-btn ${!this.enable360 && this.camLayout === 'cabin' ? 'active' : ''}" data-nvr-layout="cabin">${ko ? '실내 광각' : 'Cabin'}</button>
                </div>
                <button type="button" class="nvr-360-toggle" role="switch" aria-checked="${this.enable360 ? 'true' : 'false'}" data-nvr="toggle-360">
                  <span class="nvr-switch-track"><span class="nvr-switch-thumb"></span></span>
                  <span>${ko ? '360° 뷰' : '360° View'}</span>
                </button>
                ${clips.length ? `
                  <button type="button" class="nvr-chip-btn nvr-fs-clip-btn" style="padding:5px 10px;font-size:11.5px;" data-nvr="toggle-fs-drawer">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                    ${ko ? `클립 (${clips.length})` : `Clips (${clips.length})`}
                  </button>
                ` : ''}
                ${clip ? `
                  <button type="button" class="nvr-chip-btn" style="padding:5px 10px;font-size:11.5px;" aria-pressed="${this.fullscreen ? 'true' : 'false'}" data-nvr="toggle-fs">
                    ${this.fullscreen
                      ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>${ko ? '축소' : 'Exit'}`
                      : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>${ko ? '전체화면' : 'Fullscreen'}`}
                  </button>
                ` : ''}
              </div>
            </div>

            <div class="nvr-viewport ${this.enable360 ? 'draggable' : ''}" id="nvrViewport">
              ${!clip ? `
                <div class="nvr-empty-stage">
                  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>
                  <span>${ko ? '저장된 주차 녹화 클립이 없습니다. 상단 [주차 녹화 시작]을 눌러 기록을 시작하세요.' : 'No saved parking recordings yet. Click Start Recording above.'}</span>
                </div>
              ` : this.enable360 ? `
                <video id="nvrWideVid" playsinline muted style="display:none"></video>
                <video id="nvrDriverVid" playsinline muted style="display:none"></video>
                <canvas id="nvr360Canvas" width="960" height="540"></canvas>
                <div class="nvr-cam-label">360°</div>
                <div class="nvr-hud-bl">${ko ? '드래그하여 360° 회전 · 더블클릭 시 수평 초기화' : 'Drag to rotate 360° · Double-click to level'}</div>
              ` : this.camLayout === 'split' ? `
                <div class="nvr-split-grid">
                  <div class="nvr-split-pane">
                    <video id="nvrWideVid" playsinline muted></video>
                    <div class="nvr-cam-label">CH1 · ${ko ? '전방 광각' : 'Front'}</div>
                  </div>
                  <div class="nvr-split-pane">
                    <video id="nvrDriverVid" playsinline muted></video>
                    <div class="nvr-cam-label">CH2 · ${ko ? '실내 광각' : 'Cabin'}</div>
                  </div>
                </div>
              ` : this.camLayout === 'front' ? `
                <video id="nvrWideVid" playsinline muted></video>
                <video id="nvrDriverVid" playsinline muted style="display:none"></video>
                <div class="nvr-cam-label">CH1 · ${ko ? '전방 광각' : 'Front Wide'}</div>
              ` : `
                <video id="nvrWideVid" playsinline muted style="display:none"></video>
                <video id="nvrDriverVid" playsinline muted></video>
                <div class="nvr-cam-label">CH2 · ${ko ? '실내 광각' : 'Cabin Wide'}</div>
              `}
              ${clip ? `<div class="nvr-hud-tr">${this.speed}x</div>` : ''}
            </div>

            <div class="nvr-transport-wrap">
              ${clip ? `
                <div class="nvr-timeline-meta">
                  <span><strong id="nvrPlayheadText">${fmtHMS(this.playheadSec)}</strong> / ${fmtHMS(dur)}</span>
                  <span>${esc(reasonLabel(clip.end_reason, clip.gaps, this.lang))}</span>
                </div>
                <div class="nvr-scrubber-wrap">
                  <div class="nvr-time-scale">
                    <span>00:00:00</span><span>${fmtHMS(dur * 0.25)}</span><span>${fmtHMS(dur * 0.5)}</span><span>${fmtHMS(dur * 0.75)}</span><span>${fmtHMS(dur)}</span>
                  </div>
                  <div class="nvr-scrubber-rail" id="nvrScrubberRail">
                    <div class="nvr-scrubber-track">
                      <div class="nvr-scrubber-fill" id="nvrScrubberFill" style="width:${pct}%"></div>
                      ${gapMarkers}${endCap}
                    </div>
                    <div class="nvr-scrubber-head" id="nvrScrubberHead" style="left:${pct}%"></div>
                  </div>
                </div>
                <div class="nvr-controls-row">
                  <div class="nvr-ctrl-group">
                    <button type="button" class="nvr-chip-btn" data-nvr="play-toggle">${this.isPlaying ? (ko ? '일시정지' : 'Pause') : (ko ? '재생' : 'Play')}</button>
                    <button type="button" class="nvr-chip-btn" data-nvr="skip-back">-10s</button>
                    <button type="button" class="nvr-chip-btn" data-nvr="skip-fwd">+10s</button>
                    <div class="nvr-speed-group" role="group">
                      ${SPEEDS.map(sp => `<button type="button" class="nvr-speed-btn ${this.speed === sp ? 'active' : ''}" data-nvr-speed="${sp}">${sp}x</button>`).join('')}
                    </div>
                  </div>
                  <div class="nvr-ctrl-group">
                    <button type="button" class="nvr-chip-btn" data-nvr="dl-wide">${ko ? '전방 MP4' : 'Front MP4'}</button>
                    <button type="button" class="nvr-chip-btn" data-nvr="dl-driver">${ko ? '실내 MP4' : 'Cabin MP4'}</button>
                  </div>
                </div>
              ` : ''}
            </div>
            <!-- Collapsible Clip Drawer inside Fullscreen -->
            <div class="nvr-fs-drawer ${this.fsDrawerOpen ? 'open' : ''}" id="nvrFsDrawer">
              <div class="nvr-fs-drawer-head">
                <strong>${ko ? `녹화 클립 (${clips.length})` : `Clips (${clips.length})`}</strong>
                <button type="button" class="nvr-chip-btn" style="padding:4px 9px;font-size:11px;" data-nvr="close-fs-drawer">${ko ? '접기' : 'Hide'}</button>
              </div>
              <div class="nvr-fs-drawer-list">
                ${clips.map(c => {
                  const sel = clip && clip.id === c.id;
                  const rCls = c.end_reason === 'poweroff' ? 'poweroff' : (c.gaps?.length ? 'recovered' : 'ok');
                  return `
                    <button type="button" class="nvr-fs-drawer-item ${sel ? 'active' : ''}" data-nvr-fs-pick="${esc(c.id)}">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
                        <b style="font-size:12.5px;">${esc(fmtClipRange(c.started_at, c.ended_at, this.lang))}</b>
                        <span class="nvr-tag ${c.storage === 'nas' ? 'nas' : 'local'}">${c.storage === 'nas' ? 'NAS' : (ko ? '로컬' : 'Local')}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#9aa3ad;flex-wrap:wrap;">
                        <strong style="color:#f3f4f4;">${fmtDur(c.duration_s, this.lang)}</strong>
                        <span>·</span>
                        <span>${fmtSize(c.size_bytes)}</span>
                        <span class="nvr-tag ${rCls}">${esc(reasonLabel(c.end_reason, c.gaps, this.lang))}</span>
                      </div>
                    </button>`;
                }).join('')}
              </div>
            </div>
          </section>

          <aside class="nvr-sidebar">
            <div class="nvr-sidebar-head">
              <div class="nvr-sidebar-title-row">
                <h3>${ko ? `녹화 클립함 (${clips.length})` : `Recordings (${clips.length})`}</h3>
                <span>${fmtSize(totalBytes)} · ${settings.fifo_enabled ? 'FIFO' : (ko ? '수동 관리' : 'Manual')}</span>
              </div>
              <div class="nvr-filter-row">
                <button type="button" class="nvr-fbtn ${this.filter === 'all' ? 'active' : ''}" data-nvr-filter="all">${ko ? '전체' : 'All'}</button>
                <button type="button" class="nvr-fbtn ${this.filter === 'locked' ? 'active' : ''}" data-nvr-filter="locked">${ko ? '잠금' : 'Locked'}</button>
                <button type="button" class="nvr-fbtn ${this.filter === 'poweroff' ? 'active' : ''}" data-nvr-filter="poweroff">${ko ? '전원 종료' : 'Power Off'}</button>
                <button type="button" class="nvr-fbtn ${this.filter === 'recovered' ? 'active' : ''}" data-nvr-filter="recovered">${ko ? '자동 복구' : 'Recovered'}</button>
              </div>
            </div>
            <div class="nvr-clip-scroll">
              ${!filteredClips.length ? `<div class="empty">${ko ? '표시할 녹화 클립이 없습니다.' : 'No recordings found.'}</div>` : filteredClips.map(c => {
                const sel = clip && clip.id === c.id;
                const rCls = c.end_reason === 'poweroff' ? 'poweroff' : (c.gaps?.length ? 'recovered' : 'ok');
                return `
                  <div class="nvr-clip-card ${sel ? 'selected' : ''}" data-nvr-clip="${esc(c.id)}">
                    <div class="nvr-clip-top">
                      <b>${esc(fmtClipRange(c.started_at, c.ended_at, this.lang))}</b>
                      <span class="nvr-tag ${c.storage === 'nas' ? 'nas' : 'local'}">${c.storage === 'nas' ? 'NAS' : (ko ? '로컬' : 'Local')}</span>
                    </div>
                    <div class="nvr-clip-sub">
                      <strong style="color:var(--ink)">${fmtDur(c.duration_s, this.lang)}</strong>
                      <span>·</span>
                      <span>${fmtSize(c.size_bytes)}</span>
                    </div>
                    <div class="nvr-clip-foot">
                      <div style="display:flex;gap:4px;flex-wrap:wrap;">
                        <span class="nvr-tag ${rCls}">${esc(reasonLabel(c.end_reason, c.gaps, this.lang))}</span>
                        ${c.locked ? `<span class="nvr-tag locked">${ko ? '잠금' : 'Locked'}</span>` : ''}
                      </div>
                      <div style="display:flex;gap:4px;">
                        <button type="button" class="nvr-icon-btn" data-nvr-lock="${esc(c.id)}">${c.locked ? (ko ? '해제' : 'Unlock') : (ko ? '잠금' : 'Lock')}</button>
                        <button type="button" class="nvr-icon-btn danger" data-nvr-del="${esc(c.id)}">${ko ? '삭제' : 'Del'}</button>
                      </div>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </aside>
        </div>

        ${this.settingsOpen ? this._settingsModalHtml(settings, st?.storage || {}, ko) : ''}
      </div>
    `;

    this._bindEvents(clip);
    if (wasFullscreen) this.setFullscreen(true);
  }

  _settingsModalHtml(settings, storage, ko) {
    const localFree = storage.local?.available ? `${fmtSize(storage.local.free_bytes)} ${ko ? '여유' : 'free'}` : (ko ? '확인 중' : 'Checking');
    const nasFree = storage.nas?.available ? `${fmtSize(storage.nas.free_bytes)} ${ko ? '여유' : 'free'}` : (ko ? '경로 미설정' : 'Not set');
    return `
      <div class="nvr-set-overlay" id="nvrSetOverlay">
        <div class="nvr-set-modal" role="dialog" aria-modal="true">
          <div class="nvr-set-head">
            <strong style="font-size:15px;">${ko ? '주차 녹화 설정' : 'Parking Recording Settings'}</strong>
            <button type="button" class="nvr-icon-btn" data-nvr="close-settings">${ko ? '닫기' : 'Close'}</button>
          </div>
          <div class="nvr-set-body">
            <div>
              <div class="nvr-set-label"><span>${ko ? '최대 녹화 시간 프리셋' : 'Max Recording Duration'}</span><small>${ko ? '최대 20시간 · ~540 MB/시간' : 'Up to 20h · ~540 MB/h'}</small></div>
              <div class="nvr-set-pills">
                ${PRESETS.map(p => `<button type="button" class="nvr-set-pill ${Number(settings.preset_seconds) === p.id ? 'active' : ''}" data-set-preset="${p.id}">${ko ? p.ko : p.en}</button>`).join('')}
              </div>
            </div>
            <div>
              <div class="nvr-set-label"><span>${ko ? '저장 위치 선택' : 'Storage Location'}</span><small>${ko ? 'HAOS 로컬 또는 NAS' : 'HAOS Local or NAS'}</small></div>
              <div class="nvr-set-grid">
                <button type="button" class="nvr-set-card ${settings.storage_target !== 'nas' ? 'active' : ''}" data-set-storage="local">
                  <b>${ko ? 'HAOS 로컬' : 'HAOS Local'}</b>
                  <small>${esc(settings.local_path)}</small>
                  <small style="color:var(--green);font-weight:600;">${localFree}</small>
                </button>
                <button type="button" class="nvr-set-card ${settings.storage_target === 'nas' ? 'active' : ''}" data-set-storage="nas">
                  <b>${ko ? 'NAS 네트워크 저장소' : 'NAS Storage'}</b>
                  <small>${esc(settings.nas_path || '/media/nas/carrot_parking')}</small>
                  <small style="color:var(--green);font-weight:600;">${nasFree}</small>
                </button>
              </div>
              ${settings.storage_target === 'nas' ? `
                <div style="display:flex;gap:8px;margin-top:8px;">
                  <input type="text" class="nvr-set-input" id="nvrNasInput" value="${esc(settings.nas_path || '')}" placeholder="/media/nas/carrot_parking">
                  <button type="button" class="nvr-set-pill active" data-set-save-nas="1">${ko ? '경로 저장·검증' : 'Save & Verify'}</button>
                </div>
              ` : ''}
            </div>
            <div>
              <div class="nvr-set-label"><span>${ko ? '파일 용량 관리' : 'Storage Management'}</span><small>${ko ? '기본: 수동 관리' : 'Default: Manual'}</small></div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                <span style="font-size:12px;color:var(--muted);">${settings.fifo_enabled ? (ko ? `자동 정리(FIFO · ${settings.fifo_limit_gb} GB 상한)` : `Auto FIFO (${settings.fifo_limit_gb} GB cap)`) : (ko ? '수동 관리 (자동 삭제 꺼짐)' : 'Manual management (auto-delete off)')}</span>
                <button type="button" class="nvr-set-pill ${settings.fifo_enabled ? 'active' : ''}" data-set-fifo="1">${settings.fifo_enabled ? 'FIFO ON' : (ko ? '수동 관리' : 'Manual')}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  _bindEvents(clip) {
    const h = this.host;
    if (!h) return;

    h.querySelector('[data-nvr="start"]')?.addEventListener('click', async () => {
      const res = await this._apiPost('/start', { preset_seconds: this.state?.settings?.preset_seconds || 72000 });
      if (res) { this.state = res; this.render(); }
    });
    h.querySelector('[data-nvr="stop"]')?.addEventListener('click', async () => {
      const res = await this._apiPost('/stop', {});
      if (res) {
        this.state = res;
        if (res.clips?.length) this.selectedClipId = res.clips[0].id;
        this.render();
      }
    });
    h.querySelector('[data-nvr="open-live360"]')?.addEventListener('click', () => {
      this.card?.openCamera360?.();
    });
    h.querySelector('[data-nvr="open-settings"]')?.addEventListener('click', () => {
      this.settingsOpen = true;
      this.render();
    });
    h.querySelector('[data-nvr="close-settings"]')?.addEventListener('click', () => {
      this.settingsOpen = false;
      this.render();
    });
    h.querySelector('#nvrSetOverlay')?.addEventListener('click', e => {
      if (e.target.id === 'nvrSetOverlay') { this.settingsOpen = false; this.render(); }
    });

    h.querySelectorAll('[data-set-preset]').forEach(b => b.addEventListener('click', async () => {
      const res = await this._apiPost('/settings', { preset_seconds: Number(b.dataset.setPreset) });
      if (res?.state) { this.state = res.state; this.render(); }
    }));
    h.querySelectorAll('[data-set-storage]').forEach(b => b.addEventListener('click', async () => {
      const res = await this._apiPost('/settings', { storage_target: b.dataset.setStorage });
      if (res?.state) { this.state = res.state; this.render(); }
    }));
    h.querySelector('[data-set-save-nas]')?.addEventListener('click', async () => {
      const val = h.querySelector('#nvrNasInput')?.value?.trim() || '';
      const res = await this._apiPost('/settings', { storage_target: 'nas', nas_path: val });
      if (res?.state) { this.state = res.state; this.render(); }
    });
    h.querySelector('[data-set-fifo]')?.addEventListener('click', async () => {
      const res = await this._apiPost('/settings', { fifo_enabled: !this.state?.settings?.fifo_enabled });
      if (res?.state) { this.state = res.state; this.render(); }
    });

    h.querySelectorAll('[data-nvr-layout]').forEach(b => b.addEventListener('click', () => {
      this.enable360 = false;
      this.camLayout = b.dataset.nvrLayout;
      cancelAnimationFrame(this._raf);
      this.render();
    }));
    h.querySelector('[data-nvr="toggle-360"]')?.addEventListener('click', () => {
      this.enable360 = !this.enable360;
      if (!this.enable360) cancelAnimationFrame(this._raf);
      this.render();
    });
    h.querySelector('[data-nvr="toggle-fs"]')?.addEventListener('click', () => {
      this.fsDrawerOpen = false;
      this.setFullscreen(!this.fullscreen);
    });
    const setDrawer = open => {
      this.fsDrawerOpen = Boolean(open);
      const dr = this._activeMonitor()?.querySelector('#nvrFsDrawer');
      if (dr) dr.classList.toggle('open', this.fsDrawerOpen);
      this._bumpHud();
    };
    h.querySelector('[data-nvr="toggle-fs-drawer"]')?.addEventListener('click', () => setDrawer(!this.fsDrawerOpen));
    h.querySelector('[data-nvr="close-fs-drawer"]')?.addEventListener('click', () => setDrawer(false));
    h.querySelectorAll('[data-nvr-fs-pick]').forEach(btn => btn.addEventListener('click', () => {
      const clipId = btn.dataset.nvrFsPick;
      this.fsDrawerOpen = false;
      if (clipId && clipId !== this.selectedClipId) {
        this.selectedClipId = clipId;
        this.playheadSec = 0;
        this.activeSegIdx = 0;
        this._loadedKey = '';
        this.isPlaying = true;
        this.render();
      } else {
        setDrawer(false);
      }
    }));
    const monCard = h.querySelector('#nvrMonitorCard');
    if (monCard) {
      monCard.addEventListener('pointermove', () => { if (this.fullscreen) this._bumpHud(); });
      monCard.addEventListener('pointerdown', () => { if (this.fullscreen) this._bumpHud(); });
      if (this.fullscreen) this._bumpHud();
    }
    h.querySelectorAll('[data-nvr-filter]').forEach(b => b.addEventListener('click', () => {
      this.filter = b.dataset.nvrFilter;
      this.render();
    }));
    h.querySelectorAll('[data-nvr-clip]').forEach(el => el.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      this.selectedClipId = el.dataset.nvrClip;
      this.playheadSec = 0;
      this.activeSegIdx = 0;
      this._loadedKey = '';
      this.isPlaying = true;
      this.render();
    }));
    h.querySelectorAll('[data-nvr-lock]').forEach(b => b.addEventListener('click', async e => {
      e.stopPropagation();
      const res = await this._apiPost(`/clips/${encodeURIComponent(b.dataset.nvrLock)}/lock`, {});
      if (res) await this.refresh(true);
    }));
    h.querySelectorAll('[data-nvr-del]').forEach(b => b.addEventListener('click', async e => {
      e.stopPropagation();
      const id = encodeURIComponent(this.entryId);
      try {
        const res = await this.card._hass.callApi('DELETE', `carrot_ha/v1/parking_recordings/${id}/clips/${encodeURIComponent(b.dataset.nvrDel)}`);
        if (res) {
          this.state = res;
          if (this.selectedClipId === b.dataset.nvrDel) {
            this.selectedClipId = res.clips?.[0]?.id || null;
            this._loadedKey = '';
          }
          this.render();
        }
      } catch (err) {
        this.error = err?.body?.error || err?.message || 'Delete failed';
        this.render();
      }
    }));

    if (clip) {
      this._wideVideo = h.querySelector('#nvrWideVid');
      this._driverVideo = h.querySelector('#nvrDriverVid');
      const bounds = this._segBounds(clip);

      const primary = this._wideVideo || this._driverVideo;
      if (primary) {
        primary.ontimeupdate = () => {
          const b = bounds[this.activeSegIdx];
          if (!b) return;
          this.playheadSec = b.start + primary.currentTime;
          this._syncScrubberDom();
        };
        primary.onended = () => {
          if (this.activeSegIdx + 1 < bounds.length) {
            this._loadSegmentMedia(clip, this.activeSegIdx + 1, 0, true);
          } else {
            this.isPlaying = false;
            this.render();
          }
        };
      }

      if (this.enable360) {
        this._start360Loop(h.querySelector('#nvr360Canvas'));
      } else {
        cancelAnimationFrame(this._raf);
      }
      this.seekGlobal(this.playheadSec, this.isPlaying);

      h.querySelector('[data-nvr="play-toggle"]')?.addEventListener('click', () => {
        this.isPlaying = !this.isPlaying;
        for (const v of [this._wideVideo, this._driverVideo]) {
          if (!v || !v.src) continue;
          v.playbackRate = this.speed;
          if (this.isPlaying) v.play().catch(() => {});
          else v.pause();
        }
        this.render();
      });
      h.querySelector('[data-nvr="skip-back"]')?.addEventListener('click', () => this.seekGlobal(this.playheadSec - 10, this.isPlaying));
      h.querySelector('[data-nvr="skip-fwd"]')?.addEventListener('click', () => this.seekGlobal(this.playheadSec + 10, this.isPlaying));
      h.querySelectorAll('[data-nvr-speed]').forEach(b => b.addEventListener('click', () => {
        this.speed = Number(b.dataset.nvrSpeed);
        for (const v of [this._wideVideo, this._driverVideo]) {
          if (v) v.playbackRate = this.speed;
        }
        this.render();
      }));

      const dl = async cam => {
        const id = encodeURIComponent(this.entryId);
        const res = await this.card._hass.fetchWithAuth(`/api/carrot_ha/v1/parking_recordings/${id}/clips/${encodeURIComponent(clip.id)}/download/${cam}`);
        if (!res.ok) return;
        const url = URL.createObjectURL(await res.blob());
        const a = document.createElement('a');
        a.href = url;
        a.download = `${clip.id}_${cam}.${(clip.segments?.length || 1) > 1 ? 'zip' : 'mp4'}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      };
      h.querySelector('[data-nvr="dl-wide"]')?.addEventListener('click', () => dl('wide'));
      h.querySelector('[data-nvr="dl-driver"]')?.addEventListener('click', () => dl('driver'));

      const rail = h.querySelector('#nvrScrubberRail');
      if (rail) {
        const seekFrom = e => {
          const rect = rail.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
          this.seekGlobal(ratio * Number(clip.duration_s || 1), this.isPlaying);
        };
        let drag = false;
        rail.addEventListener('pointerdown', e => { drag = true; rail.setPointerCapture(e.pointerId); seekFrom(e); });
        rail.addEventListener('pointermove', e => { if (drag) seekFrom(e); });
        rail.addEventListener('pointerup', () => { drag = false; });
      }

      const vp = h.querySelector('#nvrViewport');
      if (vp && this.enable360) {
        let drag = false, lx = 0, ly = 0;
        vp.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; vp.setPointerCapture(e.pointerId); });
        vp.addEventListener('pointermove', e => {
          if (!drag) return;
          this._yaw -= (e.clientX - lx) * 0.006;
          this._pitch = Math.max(-20 * Math.PI / 180, Math.min(25 * Math.PI / 180, this._pitch + (e.clientY - ly) * 0.005));
          lx = e.clientX; ly = e.clientY;
        });
        vp.addEventListener('pointerup', () => { drag = false; });
        vp.addEventListener('dblclick', () => { this._pitch = 0; });
      }
    }
  }
}
