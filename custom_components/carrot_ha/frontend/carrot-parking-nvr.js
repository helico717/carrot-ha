/**
 * Carrot HA Parked Camera NVR Module (lazy-loaded on the 5th dashboard tab).
 * - Seamless continuous playback across internal 5-minute fMP4 chunks
 * - Split (front + cabin), front, cabin and 360 WebGL views
 * - 0.5x ~ 16x playback, -10s/+10s, wall-clock timeline with hover time
 * - Clip list grouped by date with per-clip JPEG thumbnails (HA ffmpeg, cached)
 * - Recording settings dialog (up to 20h, HA local / NAS, manual / FIFO)
 * - Zero emojis (inline SVG only)
 */

const dependencyURL = name => {
  const url = new URL(name, import.meta.url);
  const version = new URL(import.meta.url).searchParams.get('v');
  if (version) url.searchParams.set('v', version);
  return url.href;
};

// Folder explorer for the save location (HA serves storage/roots, browse and mkdir). Finding and
// mounting a NAS from here (storage/discover, mount) is not built in HA yet; the preview turns it on.
const FOLDER_PICKER = true;
const NAS_DISCOVERY = Boolean(globalThis.__carrotNasDiscovery);

const PRESETS = [
  { id: 1800, ko: '30분', en: '30m' },
  { id: 3600, ko: '1시간', en: '1h' },
  { id: 7200, ko: '2시간', en: '2h' },
  { id: 14400, ko: '4시간', en: '4h' },
  { id: 28800, ko: '8시간', en: '8h' },
  { id: 72000, ko: '중지할 때까지 (최대 20시간)', en: 'Until stopped (max 20h)' },
];
const SPEEDS = [0.5, 1, 2, 4, 8, 16];
// From this speed the players do not play: they jump from key frame to key frame on a clock. Browsers
// decode these 20 fps recordings at a few times real speed at best, so 16x played normally crawls at 1-3x.
const STEP_SPEED = 8;
const KEY_SEC = 0.75;   // key frame spacing of the recordings (20 fps, a key frame every 15 frames)

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const fmtHMS = sec => {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const fmtSize = bytes => {
  const b = Number(bytes || 0);
  if (b >= 1024 ** 4) return `${(b / 1024 ** 4).toFixed(2)} TB`;
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${Math.round(b / 1024 ** 2).toLocaleString('ko-KR')} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
};
const fmtDur = (sec, lang) => {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (lang === 'en') return h ? (m ? `${h}h ${m}m` : `${h}h`) : (m ? `${m}m` : `${s}s`);
  return h ? (m ? `${h}시간 ${m}분` : `${h}시간`) : (m ? `${m}분` : `${s}초`);
};
const fmtClock = sec => {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
};
const toDate = v => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d : null; };
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hhmmss = d => `${hhmm(d)}:${pad(d.getSeconds())}`;
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayLabel = (d, lang) => {
  const today = new Date();
  const y = new Date(today); y.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return lang === 'en' ? 'Today' : '오늘';
  if (dayKey(d) === dayKey(y)) return lang === 'en' ? 'Yesterday' : '어제';
  return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
};

// Only exceptional endings get a note; a normal manual stop is the default and says nothing.
const clipNote = (c, lang) => {
  const ko = lang !== 'en';
  const gaps = (c.gaps || []).length;
  const map = {
    poweroff: ko ? '전원 꺼짐 · 직전까지 저장' : 'Power off · saved to last second',
    driving: ko ? '주행 시작으로 종료' : 'Ended by driving',
    limit_reached: ko ? '시간 상한 도달' : 'Time limit reached',
    ha_restart: ko ? 'HA 재시작 후 복구' : 'Recovered after HA restart',
  };
  const notes = [];
  if (map[c.end_reason]) notes.push({ cls: c.end_reason === 'poweroff' ? 'red' : 'muted', text: map[c.end_reason] });
  if (gaps) notes.push({ cls: 'amber', text: ko ? `연결 끊김 ${gaps}회 · 이어서 녹화` : `${gaps} dropout${gaps > 1 ? 's' : ''} · resumed` });
  return notes;
};

const I = {
  dot: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
  live: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/></svg>',
  cog: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  lockFill: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M7 11V8a5 5 0 0 1 10 0v3h.5A1.5 1.5 0 0 1 19 12.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-7A1.5 1.5 0 0 1 6.5 11zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13a.6.6 0 0 0 .9.5l10.2-6.5a.6.6 0 0 0 0-1L8.9 5a.6.6 0 0 0-.9.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor"/><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><text x="12" y="15.2" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui">10</text></svg>',
  fwd: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/><text x="12" y="15.2" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui">10</text></svg>',
  expand: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  shrink: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.7-1.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>',
  nasbox: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8h7M8.5 11.5h7"/><circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  hdd: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="6" width="17" height="12" rx="2.5"/><circle cx="16.5" cy="12" r="1" fill="currentColor" stroke="none"/><path d="M7 12h5"/></svg>',
  chevR: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>',
  chevL: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/></svg>',
};

export const PARKING_NVR_CSS = `
  .nvr-shell,.nvr-monitor-card{--nv-panel:#131618;--nv-raised:#1b1f22;--nv-hover:#202528;--nv-sunk:#0c0e10;--nv-accent:#4c8dff;--nv-red:#f05252;--nv-amber:#e8a33d;--nv-mono:ui-monospace,'SF Mono',SFMono-Regular,Menlo,Consolas,monospace}
  :host([data-theme="light"]) .nvr-shell,:host([data-theme="light"]) .nvr-monitor-card{--nv-panel:#fff;--nv-raised:#f1f4f6;--nv-hover:#e8edf0;--nv-sunk:#e4e9ec;--nv-accent:#1260e8;--nv-red:#c81e1e;--nv-amber:#a8640a}
  .nvr-shell{display:flex;flex-direction:column;gap:12px}
  .nvr-shell button{font-family:inherit}

  /* status line: plain text, no container */
  .nvr-status{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:2px 2px 0}
  .nvr-status-text{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;min-width:0}
  .nvr-state{display:inline-flex;align-items:center;gap:7px;font-size:14px;font-weight:700;color:var(--ink)}
  .nvr-state i{width:8px;height:8px;border-radius:50%;background:#5f676c;flex-shrink:0;align-self:center}
  .nvr-state.recording{color:var(--nv-red)}.nvr-state.recording i{background:var(--nv-red);animation:nvr-blink 1.2s steps(2,start) infinite}
  .nvr-state.reconnecting{color:var(--nv-amber)}.nvr-state.reconnecting i{background:var(--nv-amber)}
  .nvr-state.driving{color:var(--muted)}
  .nvr-state .t{font-family:var(--nv-mono);font-weight:600;letter-spacing:.01em}
  @keyframes nvr-blink{to{visibility:hidden}}
  .nvr-status-meta{font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}
  .nvr-status-actions{display:flex;align-items:center;gap:6px}
  .nvr-btn{appearance:none;display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 13px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--ink);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
  .nvr-btn:hover:not(:disabled){background:var(--nv-hover)}
  .nvr-btn:disabled{opacity:.45;cursor:not-allowed}
  button[aria-busy=true]{position:relative;opacity:1!important;transition:none!important;cursor:wait!important}
  button[aria-busy=true]:not(.nvr-switch){color:transparent!important}button[aria-busy=true]:not(.nvr-switch)>*{opacity:0}
  button[aria-busy=true]:not(.nvr-switch)::before{content:'';position:absolute;inset:0;margin:auto;box-sizing:border-box;width:15px;height:15px;border-radius:50%;border:2px solid color-mix(in srgb,var(--ink) 28%,transparent);border-top-color:var(--ink);animation:nvrSpin .7s linear infinite}
  .nvr-btn.stop[aria-busy=true]::before,.nvr-btn.primary[aria-busy=true]::before,button.del[aria-busy=true]::before{border-color:rgba(255,255,255,.35)!important;border-top-color:#fff!important}
  .nvr-switch[aria-busy=true]{animation:nvrPulse 1s ease-in-out infinite}
  .nvr-btn.ghost{border-color:transparent;color:var(--muted)}
  .nvr-btn.ghost:hover:not(:disabled){color:var(--ink)}
  .nvr-btn.rec{background:var(--nv-raised);border-color:var(--line)}
  .nvr-btn.rec svg{color:var(--nv-red)}
  .nvr-btn.stop{background:var(--nv-red);border-color:var(--nv-red);color:#fff}
  .nvr-btn.stop:hover{filter:brightness(1.06);background:var(--nv-red)}

  /* one panel: player | list */
  .nvr-panel{display:grid;grid-template-columns:minmax(0,1fr) 340px;background:var(--nv-panel);border:1px solid var(--line);border-radius:20px;overflow:hidden}
  @container (max-width:780px){.nvr-panel{grid-template-columns:1fr}.nvr-sidebar{border-left:0!important;border-top:1px solid var(--line)}.nvr-clip-scroll{max-height:340px!important}}
  .nvr-monitor-card{display:flex;flex-direction:column;min-width:0;background:var(--nv-panel)}
  .nvr-monitor-header{display:none}
  .nvr-viewport{position:relative;width:100%;aspect-ratio:16/9;background:#050607;overflow:hidden;user-select:none;touch-action:none}
  .nvr-viewport.draggable{cursor:grab}.nvr-viewport.draggable:active{cursor:grabbing}
  .nvr-split-grid{display:grid;grid-template-columns:1fr 1fr;width:100%;height:100%;gap:1px;background:#000}
  .nvr-split-pane{position:relative;width:100%;height:100%;overflow:hidden;background:#050607}
  .nvr-viewport video,.nvr-viewport canvas{width:100%;height:100%;object-fit:contain;display:block;background:#050607}
  .nvr-osd{position:absolute;pointer-events:none;color:#f2f2f2;font-family:var(--nv-mono);font-size:12px;font-weight:600;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 1px #000}
  .nvr-osd.tl{top:10px;left:12px}
  .nvr-osd.bl{bottom:9px;left:12px;font-family:inherit;font-size:11.5px;font-weight:600;opacity:.82;letter-spacing:0}
  .nvr-osd.tr{top:10px;right:12px}
  .nvr-load{position:absolute;inset:0;z-index:3;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .18s ease,visibility 0s linear .18s;font-variant-numeric:tabular-nums}
  .nvr-load.on{opacity:1;visibility:visible;transition:opacity .2s ease .2s,visibility 0s linear .2s}
  .nvr-load-pill{position:absolute;left:50%;top:12px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:calc(100% - 140px);box-sizing:border-box;padding:7px 12px 7px 10px;border-radius:999px;background:rgba(18,20,24,.62);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.08);color:#f4f6f8;font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden}
  .nvr-load-pill .sp{flex:none;width:12px;height:12px;box-sizing:border-box;border-radius:50%;border:2px solid rgba(255,255,255,.25);border-top-color:var(--o-accent,#2f7bff);animation:nvrSpin .8s linear infinite}
  .nvr-load-pill em{font-style:normal;font-weight:500;color:rgba(244,246,248,.62);overflow:hidden;text-overflow:ellipsis}
  .nvr-load-line{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.1)}
  .nvr-load-line i{position:absolute;inset:0 auto 0 0;width:0;overflow:hidden;background:var(--o-accent,#2f7bff);box-shadow:0 0 8px rgba(47,123,255,.8);transition:width .3s ease}
  .nvr-load.prep .nvr-load-line i::after{content:'';position:absolute;inset:0;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:nvrSweep 1s linear infinite}
  .nvr-load.err .nvr-load-pill .sp{border-color:#ff5a5f;animation:none}
  .nvr-load.err .nvr-load-line i{background:#ff5a5f;box-shadow:none}
  .nvr-monitor-card.is-fullscreen .nvr-load-pill{top:58px}
  .nvr-viewport{container-type:inline-size}
  @container (max-width:560px){
    .nvr-load-pill{top:34px;max-width:calc(100% - 24px)}
    .nvr-monitor-card.is-fullscreen .nvr-load-pill{top:82px}
  }
  @keyframes nvrSpin{to{transform:rotate(360deg)}}
  @keyframes nvrSweep{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
  @media (prefers-reduced-motion:reduce){.nvr-load-pill .sp,.nvr-load.prep .nvr-load-line i::after{animation:none}}
  .nvr-empty-stage{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#80878c;font-size:13px;text-align:center;padding:20px;line-height:1.55}
  .nvr-empty-stage b{color:#c9ced1;font-weight:650;font-size:14px}

  /* transport */
  .nvr-transport-wrap{display:flex;flex-direction:column;gap:6px;padding:10px 14px 12px}
  .nvr-tl{position:relative;height:38px;cursor:pointer;touch-action:none;margin:0 2px}
  .nvr-tl-ruler{position:absolute;left:0;right:0;top:0;height:18px}
  .nvr-tl-tick{position:absolute;top:0;bottom:0;border-left:1px solid var(--line);padding-left:4px;font-size:10.5px;color:var(--muted);font-variant-numeric:tabular-nums;line-height:12px;white-space:nowrap}
  .nvr-tl-tick.end{border-left:0;border-right:1px solid var(--line);padding:0 4px 0 0;transform:translateX(-100%)}
  .nvr-tl-bar{position:absolute;left:0;right:0;top:22px;height:8px;border-radius:4px;background:var(--nv-sunk);overflow:hidden}
  .nvr-tl:hover .nvr-tl-bar{height:10px;top:21px}
  .nvr-tl-fill{position:absolute;left:0;top:0;bottom:0;background:var(--nv-accent);pointer-events:none}
  .nvr-tl-gap{position:absolute;top:0;bottom:0;min-width:3px;background:repeating-linear-gradient(-45deg,var(--nv-amber) 0 2px,transparent 2px 4px);pointer-events:none}
  .nvr-tl-end{position:absolute;right:0;top:0;bottom:0;width:3px;background:var(--nv-red);pointer-events:none}
  .nvr-tl-head{position:absolute;top:15px;bottom:2px;width:2px;margin-left:-1px;background:var(--ink);border-radius:1px;pointer-events:none}
  .nvr-tl-head::before{content:'';position:absolute;top:-1px;left:-3px;width:8px;height:8px;border-radius:50%;background:var(--ink)}
  .nvr-tl-tip{position:absolute;top:-22px;transform:translateX(-50%);padding:2px 6px;border-radius:5px;background:var(--ink);color:var(--nv-panel);font-size:11px;font-family:var(--nv-mono);font-weight:600;pointer-events:none;opacity:0;white-space:nowrap}
  .nvr-tl:hover .nvr-tl-tip{opacity:1}
  .nvr-controls-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .nvr-ctrl-group{display:flex;align-items:center;gap:2px;flex-wrap:wrap}
  .nvr-ib{appearance:none;display:inline-grid;place-items:center;width:34px;height:34px;border:0;border-radius:9px;background:transparent;color:var(--ink);cursor:pointer}
  .nvr-ib:hover{background:var(--nv-hover)}
  .nvr-ib.primary{width:38px;height:38px;border-radius:50%;background:var(--ink);color:var(--nv-panel)}
  .nvr-ib.primary:hover{filter:brightness(.92);background:var(--ink)}
  .nvr-time{margin-left:10px;font-variant-numeric:tabular-nums;font-size:13px;color:var(--muted);white-space:nowrap}
  .nvr-time b{font-family:var(--nv-mono);font-weight:650;color:var(--ink);font-size:13.5px}
  .nvr-time small{font-size:11.5px;margin-left:6px}
  .nvr-views{display:inline-flex;gap:2px;margin-right:6px}
  .nvr-view{appearance:none;border:0;background:transparent;color:var(--muted);font-size:12.5px;font-weight:600;height:30px;padding:0 9px;border-radius:8px;cursor:pointer;white-space:nowrap}
  .nvr-view:hover{color:var(--ink)}
  .nvr-view.active{background:var(--nv-raised);color:var(--ink)}
  .nvr-select{appearance:none;height:30px;padding:0 24px 0 9px;border-radius:8px;border:1px solid transparent;background:var(--nv-raised) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5l3 3 3-3' fill='none' stroke='%23959b9e' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 7px center/10px;color:var(--ink);font-size:12.5px;font-weight:600;font-family:inherit;cursor:pointer;font-variant-numeric:tabular-nums}
  .nvr-select:hover{border-color:var(--line)}
  .nvr-menu{position:relative;display:inline-flex;margin:0!important;color:var(--ink);font-size:inherit}
  @container (max-width:560px){.nvr-tl-tick.alt{visibility:hidden}.nvr-time small{display:none}}
  .nvr-menu>summary{list-style:none}.nvr-menu>summary::-webkit-details-marker{display:none}
  .nvr-menu-pop{position:absolute;right:0;bottom:calc(100% + 6px);min-width:150px;background:var(--nv-raised);border:1px solid var(--line);border-radius:10px;padding:4px;z-index:5;box-shadow:0 8px 24px rgba(0,0,0,.35)}
  .nvr-menu-pop button{appearance:none;display:block;width:100%;text-align:left;border:0;background:transparent;color:var(--ink);font-size:12.5px;padding:8px 10px;border-radius:7px;cursor:pointer}
  .nvr-menu-pop button:hover{background:var(--nv-hover)}
  .nvr-menu-pop small{display:block;color:var(--muted);font-size:11px;padding:6px 10px 4px}

  /* clip list */
  .nvr-sidebar{display:flex;flex-direction:column;min-width:0;border-left:1px solid var(--line)}
  .nvr-sidebar-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 14px 10px}
  .nvr-sidebar-head h3{margin:0;font-size:14px;font-weight:700;color:var(--ink)}
  .nvr-sidebar-head h3 span{font-weight:500;color:var(--muted);font-size:12.5px;margin-left:4px}
  .nvr-clip-scroll{flex:1;overflow-y:auto;max-height:540px;padding:0 6px 8px}
  .nvr-day{position:sticky;top:0;z-index:1;background:var(--nv-panel);font-size:11.5px;font-weight:650;color:var(--muted);padding:10px 8px 5px}
  .nvr-row{position:relative;display:grid;grid-template-columns:104px minmax(0,1fr);column-gap:11px;align-items:start;padding:8px;border-radius:10px;cursor:pointer}
  .nvr-row-body{display:flex;flex-direction:column;gap:2px;min-width:0;padding-top:1px}
  .nvr-row .nvr-confirm{grid-column:1/-1}
  .nvr-thumb{position:relative;width:104px;aspect-ratio:16/9;border-radius:7px;overflow:hidden;background:var(--nv-sunk)}
  .nvr-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .2s}
  .nvr-thumb img.ok{opacity:1}
  .nvr-thumb .d{position:absolute;right:4px;bottom:4px;padding:1px 4px;border-radius:4px;background:rgba(0,0,0,.72);color:#f2f2f2;font-family:var(--nv-mono);font-size:10px;font-weight:600;line-height:14px}
  .nvr-row.selected .nvr-thumb{box-shadow:0 0 0 2px var(--nv-accent)}
  .nvr-thumb.poweroff::after{content:'';position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--nv-red)}
  @container (max-width:780px){.nvr-row{grid-template-columns:128px minmax(0,1fr)}.nvr-thumb{width:128px}}
  .nvr-row:hover{background:var(--nv-hover)}
  .nvr-row.selected{background:var(--nv-raised)}
  .nvr-row-main{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:24px}
  .nvr-row-time{font-size:14px;font-weight:650;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}
  .nvr-row-time sup{font-size:10px;color:var(--muted);font-weight:600;margin-left:2px}
  .nvr-row-dur{font-size:12px;color:var(--muted);white-space:nowrap}
  .nvr-row-sub{display:flex;align-items:center;gap:7px;min-height:18px;flex-wrap:wrap;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
  .nvr-row-sub .lk{display:inline-flex;color:var(--ink)}
  .nvr-note{font-size:11.5px;font-weight:600}
  .nvr-note.red{color:var(--nv-red)}.nvr-note.amber{color:var(--nv-amber)}.nvr-note.muted{color:var(--muted)}
  .nvr-row-actions{margin-left:auto;display:flex;gap:2px;opacity:0;transition:opacity .12s}
  .nvr-row:hover .nvr-row-actions,.nvr-row.selected .nvr-row-actions{opacity:1}
  @media (hover:none){.nvr-row-actions{opacity:1}}
  .nvr-mini{appearance:none;display:inline-grid;place-items:center;width:26px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--muted);cursor:pointer}
  .nvr-mini:hover{background:var(--nv-sunk);color:var(--ink)}
  .nvr-mini.on{color:var(--ink)}
  .nvr-mini.danger:hover:not(:disabled){color:var(--nv-red)}
  .nvr-mini:disabled{opacity:.35;cursor:not-allowed;background:transparent}
  .nvr-confirm{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding-top:8px;border-top:1px solid var(--line);font-size:12px;color:var(--ink)}
  .nvr-confirm div{display:flex;gap:4px}
  .nvr-confirm button{appearance:none;border:1px solid var(--line);background:transparent;color:var(--ink);font-size:12px;font-weight:600;padding:4px 10px;border-radius:7px;cursor:pointer}
  .nvr-confirm button.del{background:var(--nv-red);border-color:var(--nv-red);color:#fff}
  .nvr-list-empty{padding:28px 12px;text-align:center;font-size:12.5px;color:var(--muted)}
  .nvr-sidebar-foot{padding:10px 14px 12px;border-top:1px solid var(--line);font-size:11.5px;color:var(--muted);display:flex;justify-content:space-between;gap:8px;font-variant-numeric:tabular-nums}
  .nvr-meter{height:3px;border-radius:2px;background:var(--nv-sunk);margin-top:6px;overflow:hidden}
  .nvr-meter i{display:block;height:100%;background:var(--muted)}

  /* fullscreen (portal, always dark) */
  .nvr-monitor-card.is-fullscreen{position:fixed;inset:0;z-index:99999;width:100vw;height:100dvh;background:#050607;color:#f3f4f4;--ink:#f3f4f4;--muted:#9aa1a6;--line:rgba(255,255,255,.14);--nv-panel:#0d0f11;--nv-raised:rgba(255,255,255,.1);--nv-hover:rgba(255,255,255,.12);--nv-sunk:rgba(255,255,255,.18);--nv-accent:#4c8dff;--nv-red:#f05252;--nv-amber:#e8a33d;box-sizing:border-box;font-family:Inter,Pretendard,'Noto Sans KR',system-ui,sans-serif}
  .nvr-monitor-card.is-fullscreen *{box-sizing:border-box}
  .nvr-monitor-card.is-fullscreen .nvr-viewport{flex:1;aspect-ratio:auto;height:100%;min-height:0}
  .nvr-monitor-card.is-fullscreen .nvr-monitor-header{display:flex;position:absolute;top:0;left:0;right:0;z-index:10;align-items:center;justify-content:space-between;gap:10px;padding:14px 18px 28px;background:linear-gradient(180deg,rgba(0,0,0,.7),transparent);transition:opacity .25s}
  .nvr-monitor-card.is-fullscreen .nvr-monitor-header strong{font-size:14px;font-weight:650}
  .nvr-monitor-card.is-fullscreen .nvr-osd.tl,.nvr-monitor-card.is-fullscreen .nvr-osd.tr{top:58px}
  .nvr-monitor-card.is-fullscreen .nvr-transport-wrap{position:absolute;bottom:0;left:0;right:0;z-index:10;padding:36px 18px 14px;background:linear-gradient(0deg,rgba(0,0,0,.78),transparent);transition:opacity .25s}
  .nvr-monitor-card.is-fullscreen.is-hud-hidden .nvr-monitor-header,.nvr-monitor-card.is-fullscreen.is-hud-hidden .nvr-transport-wrap{opacity:0;pointer-events:none}
  .nvr-monitor-card.is-fullscreen.is-hud-hidden{cursor:none}
  .nvr-fs-drawer{display:none}
  .nvr-monitor-card.is-fullscreen .nvr-fs-drawer{display:flex;flex-direction:column;position:absolute;top:0;right:0;bottom:0;width:min(320px,86vw);z-index:20;background:rgba(13,15,17,.96);border-left:1px solid var(--line);transform:translateX(100%);transition:transform .2s ease}
  .nvr-monitor-card.is-fullscreen .nvr-fs-drawer.open{transform:none}
  .nvr-fs-drawer .nvr-sidebar-head{border-bottom:1px solid var(--line);padding-bottom:12px}
  .nvr-fs-drawer .nvr-clip-scroll{max-height:none}
  .nvr-fs-drawer .nvr-day{background:rgba(13,15,17,.96)}

  /* settings */
  .nvr-set-overlay{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}
  .nvr-set-modal{word-break:keep-all;overflow-wrap:anywhere;width:min(500px,100%);max-height:90vh;overflow-x:hidden;overflow-y:auto;background:var(--nv-panel);border:1px solid var(--line);border-radius:18px;color:var(--ink);box-shadow:0 20px 50px rgba(0,0,0,.5)}
  .nvr-set-head{padding:16px 18px 8px;display:flex;align-items:center;justify-content:space-between}
  .nvr-set-head strong{font-size:16px}
  .nvr-set-body{padding:4px 18px 18px;display:flex;flex-direction:column}
  .nvr-set-row{display:flex;flex-direction:column;gap:9px;padding:14px 0;border-top:1px solid var(--line)}
  .nvr-set-row:first-child{border-top:0}
  .nvr-set-label{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:13px;font-weight:650}
  .nvr-set-label small{font-size:11.5px;color:var(--muted);font-weight:500}
  .nvr-set-pills{display:flex;flex-wrap:wrap;gap:4px;background:var(--nv-sunk);padding:3px;border-radius:10px}
  .nvr-set-pill{appearance:none;flex:1 0 auto;border:0;background:transparent;color:var(--muted);border-radius:8px;padding:7px 10px;font-size:12.5px;font-weight:600;cursor:pointer}
  .nvr-set-pill.active{background:var(--nv-panel);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.25)}
  .nvr-set-radio{appearance:none;display:grid;grid-template-columns:18px 1fr auto;align-items:start;gap:10px;width:100%;text-align:left;border:0;background:transparent;color:var(--ink);padding:8px 4px;border-radius:9px;cursor:pointer}
  .nvr-set-radio:hover{background:var(--nv-hover)}
  .nvr-set-radio .r{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--muted);margin-top:1px;display:grid;place-items:center}
  .nvr-set-radio.active .r{border-color:var(--nv-accent)}
  .nvr-set-radio.active .r::after{content:'';width:8px;height:8px;border-radius:50%;background:var(--nv-accent)}
  .nvr-set-radio b{font-size:13px;font-weight:600;display:block}
  .nvr-set-radio small{font-size:11.5px;color:var(--muted);font-family:var(--nv-mono);word-break:break-all}
  .nvr-set-radio em{font-style:normal;font-size:11.5px;color:var(--muted);white-space:nowrap}
  .nvr-set-nas{display:flex;gap:6px;padding-left:32px}
  .nvr-set-input{flex:1;min-width:0;height:32px;background:var(--nv-sunk);border:1px solid transparent;border-radius:8px;padding:0 10px;color:var(--ink);font-size:12px;font-family:var(--nv-mono)}
  .nvr-set-input:focus{outline:none;border-color:var(--nv-accent)}
  .nvr-switch{appearance:none;position:relative;width:40px;height:24px;border-radius:12px;border:0;background:var(--nv-sunk);cursor:pointer;flex-shrink:0}
  .nvr-switch::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.3)}
  .nvr-switch[aria-checked="true"]{background:var(--nv-accent)}
  .nvr-switch[aria-checked="true"]::after{transform:translateX(16px)}
  .nvr-set-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .nvr-set-toggle p{margin:3px 0 0;font-size:12px;color:var(--muted);line-height:1.5}
  .nvr-err{padding:10px 12px;border-radius:10px;background:rgba(240,82,82,.12);color:var(--nv-red);font-size:12.5px}

  /* storage location + folder explorer */
  .nvr-set-pills.two .nvr-set-pill{flex:1 1 0}
  .nvr-loc{display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--nv-raised)}
  .nvr-loc.off em{color:var(--nv-amber)}
  .nvr-loc-ic{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--nv-sunk);color:var(--ink)}
  .nvr-loc-ic.f{color:var(--nv-accent);background:color-mix(in srgb,var(--nv-accent) 14%,transparent)}
  .nvr-loc-txt{display:grid;gap:2px;min-width:0;text-align:left}
  .nvr-loc-txt b{font-size:13.5px;font-weight:650;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvr-loc-txt small{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvr-loc em{font-style:normal;font-size:11.5px;color:var(--muted);white-space:nowrap}
  .nvr-btn.nvr-pick-btn{justify-content:center;width:100%}
  .nvr-btn.primary{background:var(--nv-accent);border-color:var(--nv-accent);color:#fff}
  .nvr-btn.sm{height:30px;padding:0 12px;font-size:12.5px}
  .nvr-picker .nvr-set-head{gap:6px;padding-left:10px}
  .nvr-picker .nvr-set-head strong{flex:1}
  .nvr-picker .nvr-set-body{gap:6px;padding-bottom:0}
  .nvr-picker .nvr-set-body>:last-child:not(.nvr-pick-foot){margin-bottom:18px}
  .nvr-where{display:inline-flex;align-items:center;gap:3px;height:18px;padding:0 7px 0 5px;border-radius:999px;background:var(--nv-raised);color:var(--muted);font-size:11px;font-weight:600;white-space:nowrap}
  .nvr-where svg{width:12px;height:12px}
  .nvr-where.nas{color:var(--nv-accent);background:color-mix(in srgb,var(--nv-accent) 12%,transparent)}
  .nvr-where.moving,.nvr-where.queued{color:#d98a00;background:color-mix(in srgb,#f5a524 14%,transparent)}
  .nvr-where.moving svg{animation:nvrPulse 1.2s ease-in-out infinite}
  @keyframes nvrPulse{50%{opacity:.35}}
  .nvr-move-line{appearance:none;display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin-top:8px;padding:10px 12px;border:0;border-radius:12px;background:color-mix(in srgb,#f5a524 12%,transparent);color:var(--ink);font:inherit;font-size:12.5px;cursor:pointer;text-align:left}
  .nvr-move-line b{color:#d98a00;font-weight:700;white-space:nowrap}
  .nvr-move-ask p{margin:4px 2px 10px;font-size:13.5px;line-height:1.55;color:var(--ink)}
  .nvr-move-ask .nvr-pick-note{font-size:12px;color:var(--muted)}
  .nvr-move-acts{display:grid;gap:8px;margin:8px 0 18px}
  .nvr-move-acts .nvr-btn{justify-content:center;width:100%}
  .nvr-btn.ghost{background:transparent;border-color:transparent;color:var(--muted)}
  .nvr-check{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;box-shadow:inset 0 0 0 1.6px var(--line);color:transparent;transition:background .15s,color .15s,box-shadow .15s}
  [aria-pressed="true"]>.nvr-check{background:var(--nv-accent);box-shadow:none;color:#fff}
  .nvr-move-item{grid-template-columns:28px minmax(0,1fr) auto}
  .nvr-move-all{appearance:none;display:grid;grid-template-columns:36px 1fr;align-items:center;gap:10px;padding:6px 8px;text-align:left;border:0;background:transparent;color:var(--ink);font:inherit;font-size:12.5px;font-weight:650;cursor:pointer}
  .nvr-move-band{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;padding:9px 8px 11px 12px;overflow:hidden;border-radius:12px;background:var(--nv-raised);color:var(--ink);font-size:12.5px;font-weight:600}
  .nvr-move-band button{appearance:none;flex:none;height:26px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:var(--muted);font:inherit;font-size:12px;cursor:pointer}
  .nvr-move-band button:hover{background:var(--nv-hover);color:var(--ink)}
  .nvr-move-band i{position:absolute;left:0;bottom:0;height:3px;background:var(--nv-accent);transition:width .6s ease}
  .nvr-pick-sec{display:flex;align-items:center;gap:8px;margin:10px 2px 2px;font-size:11.5px;font-weight:650;color:var(--muted)}
  .nvr-pick-spin{font-weight:500}
  .nvr-pick-list{display:grid;gap:2px}
  .nvr-pick-item{appearance:none;display:grid;grid-template-columns:36px minmax(0,1fr) auto auto;align-items:center;gap:10px;width:100%;padding:8px;border:0;border-radius:12px;background:transparent;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
  .nvr-pick-item:hover:not(.static){background:var(--nv-hover)}
  .nvr-pick-item>svg{color:var(--muted)}
  .nvr-pick-item.static{cursor:default}
  .nvr-pick-item.add{grid-template-columns:36px 1fr}
  .nvr-pick-item.add b{color:var(--nv-accent)}
  .nvr-pick-item.new{grid-template-columns:36px minmax(0,1fr) auto auto}
  .nvr-pick-item em{font-style:normal;font-size:11.5px;color:var(--muted);white-space:nowrap}
  .nvr-pick-empty{padding:18px 8px;text-align:center;font-size:12.5px;color:var(--muted)}
  .nvr-pick-note{margin:4px 2px 6px;font-size:12px;line-height:1.55;color:var(--muted)}
  .nvr-pick-err{margin:0 18px 6px}
  .nvr-crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin:2px 0 6px}
  .nvr-crumbs button{appearance:none;border:0;background:transparent;color:var(--muted);font:inherit;font-size:12.5px;font-weight:600;padding:4px 8px;border-radius:999px;cursor:pointer}
  .nvr-crumbs button:hover{background:var(--nv-hover);color:var(--ink)}
  .nvr-crumbs button[aria-current]{background:var(--nv-raised);color:var(--ink)}
  .nvr-crumbs i{display:inline-flex;color:var(--muted);opacity:.6}
  .nvr-crumbs i svg{width:12px;height:12px}
  .nvr-pick-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 0 16px}
  .nvr-pick-foot.sticky{position:sticky;bottom:0;margin:6px -18px 0;padding:12px 18px 18px;border-top:1px solid var(--line);background:var(--nv-panel)}
  .nvr-pick-path{flex:1;min-width:0;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvr-field{display:grid;gap:6px;margin-top:6px;font-size:12.5px;font-weight:600;color:var(--ink)}
  .nvr-field .nvr-set-input{height:38px;font-family:inherit;font-size:13px}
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
    this.camLayout = 'split';
    this.enable360 = false;
    this.filter = 'all';
    this.selectedClipId = null;
    this.confirmDelId = null;
    this.speed = 1;
    this.isPlaying = false;
    this.playheadSec = 0;
    this.activeSegIdx = 0;
    this.settingsOpen = false;
    this.fullscreen = false;
    this.fsDrawerOpen = false;
    this._hudTimer = null;
    this._onKeyDown = e => { if (e.key === 'Escape' && this.fullscreen) this.setFullscreen(false); };
    this._onFsChange = () => {
      if (this.fullscreen && this._nativeFsActive && document.fullscreenElement !== this._fsPortal) {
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
    // The two players live for the whole session and move into each new render. A player thrown away with
    // its 20 MB part still attached is not freed for a long time, and after a dozen seeks the tab plays far below the chosen speed.
    this._keptVideos = {};
    this._loadToken = 0;
    this._pending = null;   // a part being downloaded: { key, seekLocal, autoPlay }
    this._seek = null;      // shown while a seek is not on screen yet: { target, phase: 'fetch'|'prep', prog }
    this._mediaSeg = 0;     // the part whose frames are on screen
    this._frameSec = null;  // clip time of the frame on screen
    this._step = null;      // key frame stepping: { raf, last, local, busy, shown }
    this._slowFrom = Infinity; // lowest speed whose normal playback fell behind: step from there up too
    this._thumbs = new Map();     // clip id -> object URL, or '' when unavailable
    this._thumbPending = new Set();
  }

  get entryId() { return this.card?.device?.entry_id || this.card?.config?.device_id || ''; }

  mount(hostEl) {
    if (!hostEl) return;
    // If a dashboard DOM update ever repurposed our root element, start from a fresh one.
    if (!this.rootEl.classList.contains('parking-nvr-root')) {
      this.rootEl = document.createElement('div');
      this.rootEl.className = 'parking-nvr-root';
    }
    const rootNode = hostEl.getRootNode?.();
    if (rootNode && rootNode.querySelector && !rootNode.querySelector('#carrot-parking-nvr-style')) {
      const st = document.createElement('style');
      st.id = 'carrot-parking-nvr-style';
      st.textContent = PARKING_NVR_CSS;
      rootNode.appendChild(st);
    }
    if (this.rootEl.parentNode !== hostEl) {
      this._entered = false;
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
    globalThis.carrotBack?.set('nvr-fullscreen', false);
    for (let i = 0; i < (this._backSteps || 0); i++) globalThis.carrotBack?.set(`nvr-step-${i}`, false);
    clearTimeout(this._hudTimer);
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('fullscreenchange', this._onFsChange);
    this._teardownPortal();
    cancelAnimationFrame(this._raf);
    this._raf = null;
    this._releaseVideos();
    this._dropPrefetch();
    for (const u of this._thumbs.values()) { if (u) { try { URL.revokeObjectURL(u); } catch {} } }
    this._thumbs.clear();
    this._menuOff?.();
    this._menuOff = null;
    this._drop360();
  }

  // keep=true (a re-render while fullscreen): only the old player leaves; the portal stays, so the browser stays fullscreen.
  _teardownPortal(keep = false) {
    if (this._fsPortal) {
      const mon = this._fsPortal.shadowRoot?.querySelector('#nvrMonitorCard');
      if (mon) {
        mon.classList.remove('is-fullscreen', 'is-hud-hidden');
        if (this._fsPlaceholder?.parentNode) this._fsPlaceholder.parentNode.replaceChild(mon, this._fsPlaceholder);
        else mon.remove();
      }
      this._fsPlaceholder = null;
      if (keep) return;
      this._fsPortal.remove();
      this._fsPortal = null;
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
        if (this.fullscreen && this.isPlaying && !this.fsDrawerOpen) this._activeMonitor()?.classList.add('is-hud-hidden');
      }, 3000);
    }
  }

  setFullscreen(on) {
    this.fullscreen = Boolean(on);
    globalThis.carrotBack?.set('nvr-fullscreen', this.fullscreen, () => this.setFullscreen(false));
    const mon = this._activeMonitor();
    if (!mon) return;
    clearTimeout(this._hudTimer);
    const ko = this.lang !== 'en';
    mon.querySelectorAll('[data-nvr="toggle-fs"]').forEach(btn => {
      btn.setAttribute('aria-pressed', this.fullscreen ? 'true' : 'false');
      btn.title = this.fullscreen ? (ko ? '전체화면 닫기 (Esc)' : 'Exit fullscreen (Esc)') : (ko ? '전체화면' : 'Fullscreen');
      if (btn.classList.contains('nvr-ib')) btn.innerHTML = this.fullscreen ? I.shrink : I.expand;
    });
    if (this.fullscreen) {
      if (!this._fsPortal) {
        const portal = document.createElement('div');
        portal.id = 'carrot-nvr-fs-portal';
        portal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#050607';
        const sr = portal.attachShadow({ mode: 'open' });
        const st = document.createElement('style');
        st.textContent = PARKING_NVR_CSS;
        sr.appendChild(st);
        document.body.appendChild(portal);
        this._fsPortal = portal;
      }
      if (mon.getRootNode() !== this._fsPortal.shadowRoot) {
        const placeholder = document.createElement('div');
        placeholder.style.display = 'none';
        mon.parentNode?.insertBefore(placeholder, mon);
        this._fsPortal.shadowRoot.appendChild(mon);
        this._fsPlaceholder = placeholder;
      }
      mon.classList.add('is-fullscreen');
      mon.classList.remove('is-hud-hidden');
      document.addEventListener('keydown', this._onKeyDown);
      document.addEventListener('fullscreenchange', this._onFsChange);
      const portal = this._fsPortal;
      if (portal.requestFullscreen && document.fullscreenElement !== portal) {
        portal.requestFullscreen().then(() => { this._nativeFsActive = true; }).catch(() => {});
      } else if (document.fullscreenElement === portal) this._nativeFsActive = true;
      this._bumpHud();
    } else {
      document.removeEventListener('keydown', this._onKeyDown);
      document.removeEventListener('fullscreenchange', this._onFsChange);
      this._nativeFsActive = false;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      this._teardownPortal();
    }
  }

  _revokeBlobs() {
    for (const u of this._blobUrls) { try { URL.revokeObjectURL(u); } catch {} }
    this._blobUrls = [];
    this._wideBlobUrl = null;
    this._driverBlobUrl = null;
  }

  // Put the kept players in place of the empty ones a render just wrote, so playback and its loaded part carry on.
  _adoptVideos() {
    for (const id of ['nvrWideVid', 'nvrDriverVid']) {
      const fresh = this.host.querySelector(`#${id}`);
      const kept = this._keptVideos[id];
      if (!fresh) continue;
      if (!kept) { this._keptVideos[id] = fresh; continue; }
      const style = fresh.getAttribute('style');
      if (style) kept.setAttribute('style', style); else kept.removeAttribute('style');
      fresh.replaceWith(kept);
    }
  }

  _releaseVideos() {
    this._stopStep();
    for (const v of Object.values(this._keptVideos)) {
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
    }
    this._keptVideos = {};
    this._wideVideo = this._driverVideo = null;
    this._loadToken++;
    this._pending = null;
    this._seek = null;
    this._loadedKey = '';
    this._revokeBlobs();
  }

  _stateSig(data) {
    if (!data) return '';
    return JSON.stringify({
      status: data.status,
      camera_ready: data.camera_ready,
      settings: data.settings,
      clips: (data.clips || []).map(c => [c.id, c.duration_s, c.size_bytes, c.locked, c.end_reason, c.root_path]),
      move: data.move ? [data.move.state, data.move.current] : null,
      current_root: data.current_root,
    });
  }

  _statusLine(st, settings, isDriving) {
    const ko = this.lang !== 'en';
    const status = st?.status || 'idle';
    const active = st?.active_session;
    const target = settings.storage_target === 'nas' ? 'NAS' : (ko ? 'HA 로컬' : 'HA local');
    const cap = settings.preset_seconds >= 72000 ? (ko ? '최대 20시간' : 'max 20h') : (ko ? `${fmtDur(settings.preset_seconds, 'ko')} 후 자동 종료` : `stops after ${fmtDur(settings.preset_seconds, 'en')}`);
    if (isDriving) return { cls: 'driving', label: ko ? '주행 중' : 'Driving', meta: ko ? '주차 후 녹화할 수 있습니다' : 'Recording is available once parked' };
    if (status === 'recording' && active) {
      const flushed = active.last_flush_ago_s != null ? (ko ? ` · ${active.last_flush_ago_s}초 전 저장됨` : ` · saved ${active.last_flush_ago_s}s ago`) : '';
      return { cls: 'recording', label: `REC <span class="t" id="nvrRecTime">${fmtHMS(active.elapsed_s)}</span>`, meta: `<span id="nvrRecMeta">${fmtSize(active.size_bytes)}${flushed}</span> · ${target}` };
    }
    if (status === 'reconnecting' && active) {
      return { cls: 'reconnecting', label: ko ? '연결 끊김' : 'Connection lost', meta: ko ? `${active.reconnect_elapsed_s}초째 재연결 중 · 직전까지 저장됨` : `Reconnecting for ${active.reconnect_elapsed_s}s · saved up to the drop` };
    }
    if (!st) return this.error ? { cls: 'offline', label: ko ? '확인 불가' : 'Unknown', meta: '' } : { cls: 'idle', label: ko ? '불러오는 중' : 'Loading', meta: '' };
    if (!st.camera_ready) return { cls: 'offline', label: ko ? '오프라인' : 'Offline', meta: ko ? '콤마 연결 안 됨' : 'Comma not connected' };
    return { cls: 'idle', label: ko ? '대기' : 'Standby', meta: `${target} · ${cap}` };
  }

  async refresh(quiet = false) {
    const id = encodeURIComponent(this.entryId);
    if (!id || !this.card?._hass) return;
    if (!quiet) { this.loading = true; this.error = ''; }
    try {
      const data = await this.card._hass.callApi('GET', `carrot_ha/v1/parking_recordings/${id}`);
      const prevSig = this._lastStateSig;
      const nextSig = this._stateSig(data);
      this.state = data;
      this._lastStateSig = nextSig;
      // After a failed load the message has to leave the screen too. A failed action keeps its message until something changes.
      const recovered = this._loadError;
      this._loadError = false;
      if (recovered || prevSig !== nextSig) this.error = '';
      if (!this.selectedClipId && data.clips?.length) this.selectedClipId = data.clips[0].id;
      else if (this.selectedClipId && !data.clips?.some(c => c.id === this.selectedClipId)) this.selectedClipId = data.clips?.[0]?.id || null;
      if (quiet && !recovered && prevSig === nextSig && this.host?.childElementCount > 0) {
        // Move progress updates in place, so the bar slides and the moving chip keeps pulsing.
        const band = data.move && this.host.querySelector('#nvrMoveBand');
        if (band) {
          const [txt, pct] = this._moveBandText(data.move, this.lang !== 'en');
          const span = band.querySelector('span'), bar = band.querySelector('i');
          if (span && span.textContent !== txt) span.textContent = txt;
          if (bar) bar.style.width = `${pct}%`;
        }
        if (data.move?.state === 'running' && !this._moveTick) this._moveTick = setTimeout(() => { this._moveTick = null; if (this.rootEl?.isConnected) this.refresh(true); }, 1000);
        const active = data.active_session;
        if (active && data.status === 'recording') {
          const t = this.host.querySelector('#nvrRecTime');
          const m = this.host.querySelector('#nvrRecMeta');
          const ko = this.lang !== 'en';
          if (t) t.textContent = fmtHMS(active.elapsed_s);
          if (m) m.textContent = `${fmtSize(active.size_bytes)}${active.last_flush_ago_s != null ? (ko ? ` · ${active.last_flush_ago_s}초 전 저장됨` : ` · saved ${active.last_flush_ago_s}s ago`) : ''}`;
        }
        return;
      }
    } catch (err) {
      const text = err?.body?.error || err?.message || (this.lang === 'en' ? 'Could not load parking recordings.' : '주차 녹화 상태를 불러오지 못했습니다.');
      const shown = quiet && this._loadError && this.error === text && this.host?.childElementCount > 0;
      this._loadError = true;
      this.error = text;
      if (shown) return; // the message is already there; a video may be playing
    } finally {
      this.loading = false;
    }
    this.render();
  }

  async _apiPost(path, body) {
    const id = encodeURIComponent(this.entryId);
    if (!id || !this.card?._hass) return null;
    this.error = '';
    const done = this._showBusy();
    try {
      return await this.card._hass.callApi('POST', `carrot_ha/v1/parking_recordings/${id}${path}`, body);
    } catch (err) {
      this.error = err?.body?.error || err?.message || 'Request failed';
      if (this.picker) this.picker.error = this.error;
      this.render();
      return null;
    } finally { done(); }
  }

  // The pressed button shows a spinner until the server has answered.
  _showBusy(b = this._pressed) {
    if (!b?.matches('button')) return () => {};
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    return () => { b.disabled = false; b.removeAttribute('aria-busy'); };
  }

  _currentClip() {
    const clips = this.state?.clips || [];
    return clips.find(c => c.id === this.selectedClipId) || clips[0] || null;
  }

  _segBounds(clip) {
    let acc = 0;
    return (clip?.segments || []).map(s => {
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
    const token = ++this._loadToken;
    this.activeSegIdx = segIdx;
    if (this._loadedKey !== key || (!this._wideBlobUrl && !this._driverBlobUrl)) {
      // Already downloading this part (a drag, or a render): only move where it will start.
      if (this._pending?.key === key) {
        Object.assign(this._pending, { seekLocal, autoPlay, token });
        if (this._seek) this._seek.target = seg.start + seekLocal;
        this._syncLoadDom();
        return;
      }
      this._pending?.prog?.ctrl?.abort();   // a part nobody waits for any more
      this._loadedKey = key;
      this._revokeBlobs();
      // The next part was fetched while this one played, so switching does not wait for a download.
      const pre = this._prefetch?.key === key ? this._prefetch : null;
      if (!pre) this._dropPrefetch(); else this._prefetch = null;
      const prog = pre?.prog || { got: 0, total: 0 };
      const pend = this._pending = { key, seekLocal, autoPlay, token, prog };
      this._seek = { target: seg.start + seekLocal, phase: 'fetch', prog };
      this._syncLoadDom();
      let urls = pre ? await pre.promise : [null, null];
      if (!urls[0] && !urls[1]) urls = await this._fetchSegment(clip, seg, prog);
      if (this._pending === pend) this._pending = null;
      // Superseded by a seek elsewhere (a seek within this part would have updated pend.token).
      if (this._loadedKey !== key || pend.token !== this._loadToken) { urls.forEach(u => u && URL.revokeObjectURL(u)); return; }
      this._blobUrls.push(...urls.filter(Boolean));
      [this._wideBlobUrl, this._driverBlobUrl] = urls;
      ({ seekLocal, autoPlay } = pend);
      if (!urls[0] && !urls[1]) {
        this._seek = { target: seg.start + seekLocal, phase: 'error', prog };
        this._syncLoadDom();
        return;
      }
    } else if (token !== this._loadToken) return;
    this._seek = { target: seg.start + seekLocal, phase: 'prep', prog: this._seek?.prog || { got: 0, total: 0 } };
    this._syncLoadDom();
    const want = Math.max(0.01, seekLocal);
    const attach = (v, url) => new Promise(resolve => {
      if (!v || !url) return resolve();
      v.preload = 'auto';
      // load() puts playbackRate back to defaultPlaybackRate, so both carry the speed.
      v.defaultPlaybackRate = v.playbackRate = this.speed;
      const settle = () => {
        v.defaultPlaybackRate = v.playbackRate = this.speed;
        v.pause();   // _applyPlay below starts both together, played or stepped
        resolve();
      };
      const go = () => {
        if (Math.abs(v.currentTime - want) > 0.3) {
          v.addEventListener('seeked', settle, { once: true });
          try { v.currentTime = want; } catch { settle(); }
        } else if (v.readyState >= 2) settle();
        else v.addEventListener('loadeddata', settle, { once: true });
      };
      if (v.src !== url) {
        v.onloadedmetadata = () => { v.onloadedmetadata = null; go(); };
        v.onerror = () => { this.error = this.lang === 'en' ? `Video decode error (code ${v.error?.code || 'unknown'})` : `영상 디코딩 오류 (code ${v.error?.code || 'unknown'})`; resolve(); };
        v.src = url;
        v.load();
      } else go();
    });
    await Promise.race([
      Promise.all([attach(this._wideVideo, this._wideBlobUrl), attach(this._driverVideo, this._driverBlobUrl)]),
      new Promise(r => setTimeout(r, 10000)),
    ]);
    if (token !== this._loadToken) return;
    // The new frame is on screen now: from here the time shown is the frame's own.
    this._seek = null;
    this._mediaSeg = segIdx;
    const primary = this._wideVideo || this._driverVideo;
    this.playheadSec = this._frameSec = seg.start + (primary ? primary.currentTime : want);
    if (this._step) this._step.local = null;   // the step clock restarts from the new position
    this._applyPlay();
    this._syncLoadDom();
    this._syncScrubberDom();
  }

  _stepping() {
    return this.speed >= Math.min(STEP_SPEED, this._slowFrom);
  }

  // Start or stop both players for isPlaying and the speed: played normally, or stepped by key frames.
  _applyPlay() {
    const vids = [this._wideVideo, this._driverVideo].filter(v => v?.src);
    const step = this.isPlaying && this._stepping();
    for (const v of vids) {
      v.defaultPlaybackRate = v.playbackRate = step ? 1 : this.speed;
      if (this.isPlaying && !step) v.play().catch(() => {}); else v.pause();
    }
    if (step) this._startStep(); else this._stopStep();
    this._lag = this.isPlaying && !step && this.speed > 1 ? null : undefined;
  }

  _stopStep() {
    if (this._step) cancelAnimationFrame(this._step.raf);
    this._step = null;
  }

  _startStep() {
    if (this._step) { this._step.last = null; return; }
    const st = this._step = { raf: 0, last: null, local: null, busy: false };
    const tick = now => {
      if (this._step !== st) return;
      st.raf = requestAnimationFrame(tick);
      const clip = this._currentClip();
      const bounds = clip ? this._segBounds(clip) : [];
      const primary = this._wideVideo || this._driverVideo;
      // A seek is loading another part: hold the clock until it is on screen.
      if (this._seek || !primary?.src || !Number.isFinite(primary.duration)) { st.last = null; st.local = null; return; }
      if (st.local == null) st.local = primary.currentTime;
      if (st.last != null) st.local += Math.min(0.25, (now - st.last) / 1000) * this.speed;
      st.last = now;
      if (st.local >= primary.duration - 0.05) {
        if (st.busy) return;
        if (this._mediaSeg + 1 < bounds.length) { st.local = null; this._loadSegmentMedia(clip, this._mediaSeg + 1, 0, true); }
        else { this.isPlaying = false; this._stopStep(); this.render(); }
        return;
      }
      const key = Math.floor(st.local / KEY_SEC) * KEY_SEC + 0.001;
      if (st.busy || Math.abs(key - primary.currentTime) < 0.01) return;
      st.busy = true;
      const vids = [this._wideVideo, this._driverVideo].filter(v => v?.src);
      Promise.all(vids.map(v => new Promise(r => {
        if (Math.abs(v.currentTime - key) < 0.01) return r();
        const t = setTimeout(r, 1000);
        v.addEventListener('seeked', () => { clearTimeout(t); r(); }, { once: true });
        v.currentTime = key;
      }))).then(() => {
        st.busy = false;
        if (this._step !== st || this._seek) return;
        const b = bounds[this._mediaSeg];
        if (!b) return;
        this.playheadSec = this._frameSec = b.start + primary.currentTime;
        this._syncScrubberDom();
        this._maybePrefetch(clip, bounds, primary);
      });
    };
    st.raf = requestAnimationFrame(tick);
  }

  // Normal playback that stays well behind the chosen speed (a busy or weak video decoder) switches to stepping.
  _checkLag(video) {
    if (this._lag === undefined || video.paused) return;
    const now = performance.now();
    if (!this._lag) { this._lag = { t: now, v: video.currentTime }; return; }
    const dt = (now - this._lag.t) / 1000;
    if (dt < 2.5) return;
    const rate = (video.currentTime - this._lag.v) / dt;
    this._lag = { t: now, v: video.currentTime };
    if (rate > 0 && rate < this.speed * 0.75) { this._slowFrom = this.speed; this._applyPlay(); }
  }

  // Loading cover over the picture: which time is coming, and how much of its part has arrived.
  _syncLoadDom() {
    if (this._loadRaf) return;
    this._loadRaf = requestAnimationFrame(() => {
      this._loadRaf = null;
      const el = this._activeMonitor()?.querySelector('#nvrLoad');
      if (!el) return;
      const s = this._seek;
      el.classList.toggle('on', Boolean(s));
      if (!s) return;
      const ko = this.lang !== 'en';
      const wall = this._wallAt(this._currentClip(), s.target);
      const at = wall ? hhmmss(wall) : fmtHMS(s.target);
      const p = s.prog || { got: 0, total: 0 };
      const fetching = s.phase === 'fetch';
      const failed = s.phase === 'error';
      const pct = failed ? 0 : fetching ? (p.total ? Math.min(99, Math.round((p.got / p.total) * 100)) : 0) : 100;
      el.classList.toggle('err', failed);
      el.classList.toggle('prep', !failed && !fetching);
      const word = failed ? (ko ? '불러오지 못함' : 'could not load') : fetching ? (ko ? '불러오는 중' : 'loading') : (ko ? '준비 중' : 'preparing');
      el.querySelector('b').textContent = at;
      el.querySelector('em').textContent = fetching && p.total ? `${word} · ${pct}%` : word;
      el.querySelector('.nvr-load-line i').style.width = `${failed ? 100 : pct}%`;
    });
  }

  // Fetch the next part only while playing and within ~20 real seconds of this part's end
  // (at 16x that is almost at once; at 1x only the last 20 s), so browsing or stopping wastes little data.
  _maybePrefetch(clip, bounds, video) {
    if (!this.isPlaying || this._seek || !video || !Number.isFinite(video.duration)) return;
    const next = bounds[this._mediaSeg + 1];
    if (!next || this._prefetch?.key === `${clip.id}:${next.index}`) return;
    const leftReal = (video.duration - video.currentTime) / Math.max(0.25, this.speed || 1);
    if (leftReal > 20) return;
    this._dropPrefetch();
    const prog = { got: 0, total: 0 };
    this._prefetch = { key: `${clip.id}:${next.index}`, prog, promise: this._fetchSegment(clip, next, prog) };
  }

  // prog collects bytes received / expected for both cameras, for the loading cover.
  async _fetchSegment(clip, seg, prog = { got: 0, total: 0 }) {
    const id = encodeURIComponent(this.entryId);
    prog.ctrl = prog.ctrl || new AbortController();
    const one = async cam => {
      try {
        const res = await this.card._hass.fetchWithAuth(`/api/carrot_ha/v1/parking_recordings/${id}/clips/${encodeURIComponent(clip.id)}/media/${cam}/${seg.index}`, { signal: prog.ctrl.signal });
        if (!res.ok) return null;
        const len = Number(res.headers.get('content-length')) || 0;
        prog.total += len;
        if (!res.body || !len) { const b = await res.blob(); prog.got += b.size; this._syncLoadDom(); return URL.createObjectURL(b); }
        const reader = res.body.getReader();
        const parts = [];
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          prog.got += value.length;
          this._syncLoadDom();
        }
        return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
      } catch { return null; }
    };
    return Promise.all([seg.has_wide ? one('wide') : null, seg.has_driver ? one('driver') : null]);
  }

  _dropPrefetch() {
    const p = this._prefetch;
    this._prefetch = null;
    p?.prog?.ctrl?.abort();
    p?.promise.then(urls => urls.forEach(u => u && URL.revokeObjectURL(u)));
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
    this._syncScrubberDom();
    await this._loadSegmentMedia(clip, idx, Math.max(0, clamped - bounds[idx].start), autoPlay);
    this._syncScrubberDom();
  }

  _wallAt(clip, sec) {
    const s = toDate(clip?.started_at);
    return s ? new Date(s.getTime() + sec * 1000) : null;
  }

  _syncScrubberDom() {
    const scope = this._activeMonitor() || this.host;
    const clip = this._currentClip();
    if (!scope || !clip) return;
    const dur = Math.max(1, Number(clip.duration_s || 1));
    const pct = Math.min(100, (this.playheadSec / dur) * 100);
    const fill = scope.querySelector('#nvrScrubberFill');
    const head = scope.querySelector('#nvrScrubberHead');
    if (fill) fill.style.width = `${pct}%`;
    if (head) head.style.left = `${pct}%`;
    const wall = this._wallAt(clip, this.playheadSec);
    const txt = scope.querySelector('#nvrPlayheadText');
    if (txt) txt.textContent = wall ? hhmmss(wall) : fmtHMS(this.playheadSec);
    const el = scope.querySelector('#nvrElapsedText');
    if (el) el.textContent = `${fmtHMS(this.playheadSec)} / ${fmtHMS(dur)}`;
    // The corner time belongs to the frame on screen, not to where the playhead was dropped.
    const frameWall = this._wallAt(clip, this._frameSec ?? this.playheadSec);
    const osd = scope.querySelector('#nvrOsdTime');
    if (osd && frameWall) osd.textContent = `${dayKey(frameWall)} ${hhmmss(frameWall)}`;
  }

  // A browser keeps only a few WebGL pictures alive, so the one that is no longer shown gives its place back at once.
  _drop360() {
    const old = this._renderer360;
    this._renderer360 = null;
    if (!old) return;
    old.destroy();
    old.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  async _start360Loop(canvas) {
    if (!canvas) return;
    const { Camera360Renderer } = await import(dependencyURL('./carrot-camera-360.js'));
    if (!canvas.isConnected || !this.enable360) return; // drawn again while the code was loading
    if (this._renderer360?.canvas !== canvas) {
      this._drop360();
      this._renderer360 = new Camera360Renderer(canvas);
    }
    cancelAnimationFrame(this._raf);
    const tick = () => {
      if (!this.host || !this._renderer360 || !this.enable360) return;
      this._renderer360.viewMode = 0;
      this._renderer360.yaw = this._yaw;
      this._renderer360.pitch = this._pitch;
      if (this._wideVideo && this._wideVideo.readyState >= 2) this._renderer360.updateTexture(0, this._wideVideo);
      if (this._driverVideo && this._driverVideo.readyState >= 2) this._renderer360.updateTexture(1, this._driverVideo);
      this._renderer360.render();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _ticks(clip) {
    const s = toDate(clip?.started_at);
    const dur = Math.max(1, Number(clip?.duration_s || 1));
    if (!s) return '';
    const steps = [60, 300, 600, 900, 1800, 3600, 7200, 10800];
    const step = steps.find(x => dur / x <= 7) || 14400;
    const startMs = s.getTime();
    const first = Math.ceil(startMs / (step * 1000)) * step * 1000;
    const out = [];
    for (let t = first; t < startMs + dur * 1000; t += step * 1000) {
      const pct = ((t - startMs) / 1000 / dur) * 100;
      if (pct > 88) break;
      out.push(`<span class="nvr-tl-tick${out.length % 2 ? ' alt' : ''}" style="left:${pct.toFixed(2)}%">${hhmm(new Date(t))}</span>`);
    }
    const e = new Date(startMs + dur * 1000);
    out.push(`<span class="nvr-tl-tick end" style="left:100%">${hhmm(e)}</span>`);
    return out.join('');
  }

  _rowHtml(c, sel, ko, mixedStorage, attr) {
    const s = toDate(c.started_at), e = toDate(c.ended_at);
    const nextDay = s && e && dayKey(s) !== dayKey(e);
    const time = s ? `${hhmm(s)} – ${e ? hhmm(e) : (ko ? '녹화 중' : 'now')}${nextDay ? `<sup>${ko ? '+1일' : '+1d'}</sup>` : ''}` : (ko ? '녹화 클립' : 'Recording');
    const notes = clipNote(c, this.lang).map(n => `<span class="nvr-note ${n.cls}">${esc(n.text)}</span>`).join('');
    const mv = this.state?.move;
    const moving = mv?.state === 'running' && mv.current === c.id, queued = mv?.state === 'running' && !moving && (mv.queue || []).includes(c.id) && c.root_path !== mv.target_path;
    const storage = this.card?.dataset?.ov === 'flow'
      ? `<span class="nvr-where ${moving ? 'moving' : (queued ? 'queued' : c.storage)}" title="${esc(c.root_path || '')}">${c.storage === 'nas' ? I.nasbox : I.hdd}${moving ? (ko ? '옮기는 중' : 'Moving') : (queued ? (ko ? '옮김 대기' : 'Queued') : (c.storage === 'nas' ? 'NAS' : (ko ? 'HA 로컬' : 'HA local')))}</span>`
      : (mixedStorage ? `<span>${c.storage === 'nas' ? 'NAS' : (ko ? '로컬' : 'Local')}</span>` : '');
    const confirm = attr === 'data-nvr-clip' && this.confirmDelId === c.id;
    const thumb = this._thumbs.get(c.id);
    return `
      <div class="nvr-row ${sel ? 'selected' : ''} ${c.locked ? 'locked' : ''} ${this._justSelected === c.id ? 'just-selected' : ''}" ${attr}="${esc(c.id)}">
        <div class="nvr-thumb ${c.end_reason === 'poweroff' ? 'poweroff' : ''}" data-thumb="${esc(c.id)}">${thumb ? `<img class="ok" alt="" src="${thumb}">` : ''}<span class="d">${fmtClock(c.duration_s)}</span></div>
        <div class="nvr-row-body">
        <div class="nvr-row-main"><span class="nvr-row-time">${time}</span>
          ${attr === 'data-nvr-clip' ? `<span class="nvr-row-actions">
            ${this.card?.dataset?.ov === 'flow' ? `<button type="button" class="nvr-mini nvr-lock ${c.locked ? 'on' : ''} ${this._lockPulse === c.id ? 'pulse' : ''}" data-nvr-lock="${esc(c.id)}" aria-pressed="${c.locked ? 'true' : 'false'}" title="${c.locked ? (ko ? '잠금됨 · 눌러서 해제' : 'Locked · tap to unlock') : (ko ? '잠금 (자동 삭제·삭제에서 보호)' : 'Lock (protect from deletion)')}">${c.locked ? I.lockFill : I.unlock}</button>
            ${c.locked ? '' : `<button type="button" class="nvr-mini danger" data-nvr-del="${esc(c.id)}" title="${ko ? '삭제' : 'Delete'}">${I.trash}</button>`}` : `<button type="button" class="nvr-mini ${c.locked ? 'on' : ''}" data-nvr-lock="${esc(c.id)}" title="${c.locked ? (ko ? '잠금 해제' : 'Unlock') : (ko ? '잠금 (자동 정리에서 제외)' : 'Lock')}">${c.locked ? I.unlock : I.lock}</button>
            <button type="button" class="nvr-mini danger" data-nvr-del="${esc(c.id)}" ${c.locked ? 'disabled' : ''} title="${c.locked ? (ko ? '잠금을 해제해야 지울 수 있습니다' : 'Unlock to delete') : (ko ? '삭제' : 'Delete')}">${I.trash}</button>`}
          </span>` : ''}
        </div>
        <div class="nvr-row-sub">
          <span>${fmtSize(c.size_bytes)}</span>${storage}
          ${c.locked ? (this.card?.dataset?.ov === 'flow' ? `<span class="lk on ${this._lockPulse === c.id ? 'pulse' : ''}">${I.lockFill}${ko ? '잠금됨' : 'Locked'}</span>` : `<span class="lk" title="${ko ? '잠금됨 · 자동 정리에서 제외' : 'Locked'}">${I.lock}</span>`) : ''}
        </div>
        ${notes ? `<div class="nvr-row-sub">${notes}</div>` : ''}
        </div>
        ${confirm ? `<div class="nvr-confirm"><span>${ko ? '이 영상을 삭제할까요?' : 'Delete this recording?'}</span><div><button type="button" data-nvr-del-no="1">${ko ? '취소' : 'Cancel'}</button><button type="button" class="del" data-nvr-del-yes="${esc(c.id)}">${ko ? '삭제' : 'Delete'}</button></div></div>` : ''}
      </div>`;
  }

  _listHtml(clips, selectedId, ko, attr) {
    const mixed = new Set(clips.map(c => c.storage || 'local')).size > 1;
    let lastDay = '';
    return clips.map(c => {
      const s = toDate(c.started_at);
      const k = s ? dayKey(s) : '';
      const head = k && k !== lastDay ? `<div class="nvr-day">${esc(dayLabel(s, this.lang))}</div>` : '';
      lastDay = k;
      return head + this._rowHtml(c, c.id === selectedId, ko, mixed, attr);
    }).join('');
  }

  // Thumbnails: one small JPEG per clip (front camera, a few seconds in), fetched once and cached.
  // Served by GET .../clips/{clip_id}/thumbnail (generated once by HA with ffmpeg; 404 when unavailable).
  _loadThumbs() {
    const ids = [...new Set([...this.host.querySelectorAll('[data-thumb]')].map(el => el.dataset.thumb))]
      .filter(id => !this._thumbs.has(id) && !this._thumbPending.has(id));
    const entry = encodeURIComponent(this.entryId);
    for (const id of ids) {
      this._thumbPending.add(id);
      this.card._hass.fetchWithAuth(`/api/carrot_ha/v1/parking_recordings/${entry}/clips/${encodeURIComponent(id)}/thumbnail`)
        .then(async res => {
          if (!res.ok) { this._thumbs.set(id, ''); return; }
          const url = URL.createObjectURL(await res.blob());
          this._thumbs.set(id, url);
          const roots = [this.host, this._fsPortal?.shadowRoot].filter(Boolean);
          for (const r of roots) r.querySelectorAll(`[data-thumb="${CSS.escape(id)}"]`).forEach(box => {
            if (box.querySelector('img')) return;
            const img = document.createElement('img');
            img.alt = '';
            img.onload = () => img.classList.add('ok');
            img.src = url;
            box.prepend(img);
          });
        })
        .catch(() => { this._thumbs.set(id, ''); })
        .finally(() => this._thumbPending.delete(id));
    }
  }

  render() {
    if (!this.host) return;
    const wasFullscreen = this.fullscreen;
    if (this._fsPortal) this._teardownPortal(wasFullscreen);
    const ko = this.lang !== 'en';
    // The new dashboard design ("flow") gets its own header, filter chips and storage band; classic keeps the old layout.
    const flow = this.card?.dataset?.ov === 'flow';
    const st = this.state;
    const status = st?.status || 'idle';
    const settings = st?.settings || { preset_seconds: 72000, storage_target: 'local', local_path: '/media/carrot_ha/parking_recordings', nas_path: '', fifo_enabled: false };
    const clips = st?.clips || [];
    const clip = this._currentClip();
    const isDriving = Boolean(this.card?.v?.onroad || this.card?.v?.driving);
    const cameraReady = Boolean(st?.camera_ready) && !isDriving;
    const totalBytes = clips.reduce((a, c) => a + Number(c.size_bytes || 0), 0);
    const line = this._statusLine(st, settings, isDriving);
    const storageInfo = (st?.storage || {})[settings.storage_target === 'nas' ? 'nas' : 'local'];

    const filtered = clips.filter(c => {
      if (this.filter === 'locked') return c.locked;
      if (this.filter === 'poweroff') return c.end_reason === 'poweroff';
      if (this.filter === 'recovered') return (c.gaps || []).length > 0;
      return true;
    });

    const dur = Math.max(1, Number(clip?.duration_s || 1));
    const pct = Math.min(100, (this.playheadSec / dur) * 100);
    const wall = clip ? this._wallAt(clip, this.playheadSec) : null;
    const frameWall = clip ? this._wallAt(clip, this._frameSec ?? this.playheadSec) : null;
    const gaps = (clip?.gaps || []).map(g => `<div class="nvr-tl-gap" style="left:${Math.min(99, (Number(g.at_s || 0) / dur) * 100)}%;width:${Math.max(0.3, (Number(g.dur_s || 20) / dur) * 100)}%"></div>`).join('');
    const endCap = clip?.end_reason === 'poweroff' ? '<div class="nvr-tl-end"></div>' : '';
    const camName = c => c === 'front' ? (ko ? '전방' : 'Front') : (ko ? '실내' : 'Cabin');

    const recBtn = status === 'idle'
      ? `<button type="button" class="nvr-btn rec" data-nvr="start" ${cameraReady ? '' : 'disabled'}>${I.dot}${ko ? '녹화 시작' : 'Record'}</button>`
      : `<button type="button" class="nvr-btn stop" data-nvr="stop">${I.stop}${ko ? '중지' : 'Stop'}</button>`;

    const viewport = !st ? `
        <div class="nvr-empty-stage">${I.camera}<b>${this.error ? (ko ? '녹화 영상을 불러오지 못했습니다' : 'Could not load recordings') : (ko ? '불러오는 중' : 'Loading')}</b></div>`
      : !clip ? `
        <div class="nvr-empty-stage">${I.camera}
          <b>${ko ? '아직 녹화된 영상이 없습니다' : 'No recordings yet'}</b>
          <span>${ko ? '주차한 뒤 녹화 시작을 누르면 전방·실내 카메라가 함께 기록됩니다.' : 'Park and press Record to capture the front and cabin cameras.'}</span>
        </div>`
      : this.enable360 ? `
        <video id="nvrWideVid" playsinline muted style="display:none"></video>
        <video id="nvrDriverVid" playsinline muted style="display:none"></video>
        <canvas id="nvr360Canvas" width="960" height="540"></canvas>
        <div class="nvr-osd bl">${ko ? '드래그해서 둘러보기 · 더블클릭하면 수평' : 'Drag to look around · double-click to level'}</div>`
      : this.camLayout === 'split' ? `
        <div class="nvr-split-grid">
          <div class="nvr-split-pane"><video id="nvrWideVid" playsinline muted></video><div class="nvr-osd bl">${camName('front')}</div></div>
          <div class="nvr-split-pane"><video id="nvrDriverVid" playsinline muted></video><div class="nvr-osd bl">${camName('cabin')}</div></div>
        </div>`
      : this.camLayout === 'front' ? `
        <video id="nvrWideVid" playsinline muted></video><video id="nvrDriverVid" playsinline muted style="display:none"></video><div class="nvr-osd bl">${camName('front')}</div>`
      : `
        <video id="nvrWideVid" playsinline muted style="display:none"></video><video id="nvrDriverVid" playsinline muted></video><div class="nvr-osd bl">${camName('cabin')}</div>`;

    const view = this.enable360 ? '360' : this.camLayout;
    const views = [['split', ko ? '분할' : 'Split'], ['front', ko ? '전방' : 'Front'], ['cabin', ko ? '실내' : 'Cabin'], ['360', '360°']];
    const fsTitle = this.fullscreen ? (ko ? '전체화면 닫기 (Esc)' : 'Exit fullscreen (Esc)') : (ko ? '전체화면' : 'Fullscreen');

    this.host.innerHTML = `
      <div class="nvr-shell ${flow && !this._entered && st ? 'nvr-enter' : ''}">
        ${this.error ? `<div class="nvr-err">${esc(this.error)}</div>` : ''}
        ${flow ? `
        <div class="nvr-head">
          <div class="nvr-head-text"><h2>${ko ? '주차 녹화' : 'Parking recording'}</h2><span class="nvr-status-meta">${line.meta}</span></div>
          <span class="nvr-state ${line.cls}"><i></i>${line.label}</span>
        </div>
        <div class="nvr-actions">
          ${recBtn}
          <button type="button" class="nvr-btn" data-nvr="open-live360" ${cameraReady ? '' : 'disabled'}>${I.live}${ko ? '실시간 보기' : 'Live view'}</button>
          <button type="button" class="nvr-btn" data-nvr="open-settings">${I.cog}${ko ? '설정' : 'Settings'}</button>
        </div>` : `
        <div class="nvr-status">
          <div class="nvr-status-text"><span class="nvr-state ${line.cls}"><i></i>${line.label}</span><span class="nvr-status-meta">${line.meta}</span></div>
          <div class="nvr-status-actions">
            <button type="button" class="nvr-btn ghost" data-nvr="open-live360" ${cameraReady ? '' : 'disabled'}>${I.live}${ko ? '실시간 보기' : 'Live view'}</button>
            <button type="button" class="nvr-btn ghost" data-nvr="open-settings">${I.gear}${ko ? '설정' : 'Settings'}</button>
            ${recBtn}
          </div>
        </div>`}

        <div class="nvr-panel">
          <section class="nvr-monitor-card" id="nvrMonitorCard">
            <div class="nvr-monitor-header">
              <strong>${clip && wall ? esc(`${dayLabel(toDate(clip.started_at), this.lang)} ${hhmm(toDate(clip.started_at))} – ${clip.ended_at ? hhmm(toDate(clip.ended_at)) : ''}`) : ''}</strong>
              <div class="nvr-ctrl-group">
                ${clips.length ? `<button type="button" class="nvr-btn ghost" data-nvr="toggle-fs-drawer">${I.list}${ko ? '녹화 기록' : 'Recordings'}</button>` : ''}
                <button type="button" class="nvr-ib" data-nvr="toggle-fs" title="${fsTitle}">${I.close}</button>
              </div>
            </div>
            <div class="nvr-viewport ${this.enable360 ? 'draggable' : ''}" id="nvrViewport">
              ${viewport}
              ${clip && frameWall ? `<div class="nvr-osd tl" id="nvrOsdTime">${dayKey(frameWall)} ${hhmmss(frameWall)}</div>` : ''}
              ${clip && this.speed !== 1 ? `<div class="nvr-osd tr">${this.speed}×</div>` : ''}
              ${clip ? `<div class="nvr-load${this._seek ? ' on' : ''}" id="nvrLoad" role="status" aria-live="polite"><div class="nvr-load-pill"><span class="sp"></span><b></b><em></em></div><div class="nvr-load-line"><i></i></div></div>` : ''}
            </div>
            ${clip ? `
            <div class="nvr-transport-wrap">
              <div class="nvr-tl" id="nvrScrubberRail" title="">
                <div class="nvr-tl-ruler">${this._ticks(clip)}</div>
                <div class="nvr-tl-bar"><div class="nvr-tl-fill" id="nvrScrubberFill" style="width:${pct}%"></div>${gaps}${endCap}</div>
                <div class="nvr-tl-head" id="nvrScrubberHead" style="left:${pct}%"></div>
                <div class="nvr-tl-tip" id="nvrTlTip"></div>
              </div>
              <div class="nvr-controls-row">
                <div class="nvr-ctrl-group">
                  <button type="button" class="nvr-ib primary" data-nvr="play-toggle" title="${this.isPlaying ? (ko ? '일시정지' : 'Pause') : (ko ? '재생' : 'Play')}">${this.isPlaying ? I.pause : I.play}</button>
                  <button type="button" class="nvr-ib" data-nvr="skip-back" title="${ko ? '10초 뒤로' : 'Back 10s'}">${I.back}</button>
                  <button type="button" class="nvr-ib" data-nvr="skip-fwd" title="${ko ? '10초 앞으로' : 'Forward 10s'}">${I.fwd}</button>
                  <span class="nvr-time"><b id="nvrPlayheadText">${wall ? hhmmss(wall) : fmtHMS(this.playheadSec)}</b><small id="nvrElapsedText">${fmtHMS(this.playheadSec)} / ${fmtHMS(dur)}</small></span>
                </div>
                <div class="nvr-ctrl-group">
                  <div class="nvr-views" role="group" aria-label="${ko ? '화면' : 'View'}">
                    ${views.map(([k, l]) => `<button type="button" class="nvr-view ${view === k ? 'active' : ''}" data-nvr-view="${k}">${l}</button>`).join('')}
                  </div>
                  <select class="nvr-select" data-nvr="speed" aria-label="${ko ? '재생 속도' : 'Speed'}">
                    ${SPEEDS.map(sp => `<option value="${sp}" ${this.speed === sp ? 'selected' : ''}>${sp}×</option>`).join('')}
                  </select>
                  <details class="nvr-menu">
                    <summary class="nvr-ib" title="${ko ? '내려받기' : 'Download'}">${I.download}</summary>
                    <div class="nvr-menu-pop">
                      <small>${ko ? `${(clip.segments?.length || 1) > 1 ? 'ZIP' : 'MP4'}로 내려받기` : `Download as ${(clip.segments?.length || 1) > 1 ? 'ZIP' : 'MP4'}`}</small>
                      <button type="button" data-nvr="dl-wide">${ko ? '전방 카메라' : 'Front camera'}</button>
                      <button type="button" data-nvr="dl-driver">${ko ? '실내 카메라' : 'Cabin camera'}</button>
                    </div>
                  </details>
                  <button type="button" class="nvr-ib" data-nvr="toggle-fs" title="${fsTitle}">${this.fullscreen ? I.shrink : I.expand}</button>
                </div>
              </div>
            </div>` : ''}
            <div class="nvr-fs-drawer ${this.fsDrawerOpen ? 'open' : ''}" id="nvrFsDrawer">
              <div class="nvr-sidebar-head"><h3>${ko ? '녹화 기록' : 'Recordings'}<span>${st ? clips.length : ''}</span></h3><button type="button" class="nvr-ib" data-nvr="close-fs-drawer" title="${ko ? '닫기' : 'Close'}">${I.close}</button></div>
              <div class="nvr-clip-scroll">${this._listHtml(clips, clip?.id, ko, 'data-nvr-fs-pick')}</div>
            </div>
          </section>

          <aside class="nvr-sidebar">
            <div class="nvr-sidebar-head">
              <h3>${ko ? '녹화 기록' : 'Recordings'}<span>${st ? clips.length : ''}</span></h3>
              ${flow ? `<div class="nvr-chips" role="group" aria-label="${ko ? '필터' : 'Filter'}">${[['all', ko ? '전체' : 'All'], ['locked', ko ? '잠금' : 'Locked'], ['poweroff', ko ? '전원 꺼짐' : 'Power off'], ['recovered', ko ? '연결 끊김' : 'Dropouts']].map(([k, l]) => `<button type="button" data-nvr-filter="${k}" aria-pressed="${this.filter === k}">${l}</button>`).join('')}</div>` : `<select class="nvr-select" data-nvr="filter" aria-label="${ko ? '필터' : 'Filter'}">
                <option value="all" ${this.filter === 'all' ? 'selected' : ''}>${ko ? '전체' : 'All'}</option>
                <option value="locked" ${this.filter === 'locked' ? 'selected' : ''}>${ko ? '잠금' : 'Locked'}</option>
                <option value="poweroff" ${this.filter === 'poweroff' ? 'selected' : ''}>${ko ? '전원 꺼짐' : 'Power off'}</option>
                <option value="recovered" ${this.filter === 'recovered' ? 'selected' : ''}>${ko ? '연결 끊김' : 'Dropouts'}</option>
              </select>`}
            </div>
            ${st?.move ? this._moveBandHtml(st.move, ko) : ''}
            <div class="nvr-clip-scroll ${this._listAnim ? 'nvr-list-anim' : ''}">
              ${filtered.length ? this._listHtml(filtered, clip?.id, ko, 'data-nvr-clip') : `<div class="nvr-list-empty">${!st ? (this.error ? '' : (ko ? '불러오는 중' : 'Loading')) : clips.length ? (ko ? '조건에 맞는 영상이 없습니다.' : 'Nothing matches this filter.') : (ko ? '녹화하면 여기에 쌓입니다.' : 'Recordings will appear here.')}</div>`}
            </div>
            ${flow ? '' : `<div class="nvr-sidebar-foot">
              <div style="flex:1">
                <div style="display:flex;justify-content:space-between;gap:8px"><span>${fmtSize(totalBytes)} ${ko ? '사용' : 'used'}</span><span>${storageInfo?.available ? `${fmtSize(storageInfo.free_bytes)} ${ko ? '남음' : 'free'}` : ''}</span></div>
                ${storageInfo?.available ? `<div class="nvr-meter"><i style="width:${Math.min(100, totalBytes / Math.max(1, totalBytes + Number(storageInfo.free_bytes || 0)) * 100).toFixed(1)}%"></i></div>` : ''}
                <div style="margin-top:6px">${settings.storage_target === 'nas' ? 'NAS' : (ko ? 'HA 로컬' : 'HA local')} · ${settings.fifo_enabled ? (ko ? `${settings.fifo_limit_gb} GB 넘으면 오래된 것부터 삭제` : `Oldest deleted past ${settings.fifo_limit_gb} GB`) : (ko ? '자동 삭제 안 함' : 'No auto-delete')}</div>
              </div>
            </div>`}
          </aside>
        </div>

        ${this.settingsOpen ? this._settingsModalHtml(settings, st?.storage || {}, ko) : ''}
      </div>
    `;
    if (st) this._entered = true;
    if (st?.move?.state === 'running' && !this._moveTick) this._moveTick = setTimeout(() => { this._moveTick = null; if (this.rootEl?.isConnected) this.refresh(true); }, 1000);
    if (clip) this._adoptVideos(); else if (Object.keys(this._keptVideos).length) this._releaseVideos();
    this._bindEvents(clip);
    this._loadThumbs();
    if (wasFullscreen) this.setFullscreen(true);
    this._syncBack();
  }

  // One step of the phone's back button per window, folder opened and question answered.
  _syncBack() {
    const pk = this.picker, trail = pk?.trail || [], steps = [];
    if (this.settingsOpen) steps.push(() => this._closeSettings());
    if (pk) steps.push(() => { this.picker = null; this.render(); });
    trail.forEach((from, i) => steps.push(() => { trail.length = i; this._pickLoad({ ...from, creating: false }); }));
    if (pk?.creating) steps.push(() => { pk.creating = false; this.render(); });
    if (this.mover) steps.push(() => { this.mover = null; this.render(); });
    if (this.mover?.step === 'pick') steps.push(() => { this.mover = { step: 'ask' }; this.render(); });
    for (let i = 0; i < Math.max(steps.length, this._backSteps || 0); i++) globalThis.carrotBack?.set(`nvr-step-${i}`, i < steps.length, steps[i]);
    this._backSteps = steps.length;
  }

  _pickInto(patch) {
    const pk = this.picker;
    (pk.trail ||= []).push({ step: pk.step, path: pk.path });
    this._pickLoad(patch);
  }

  // Where recordings go: pick HA local or a NAS, then browse folders like a file explorer (open, create; never delete).
  _settingsModalHtml(settings, storage, ko) {
    if (this.picker) return this._pickerModalHtml(settings, ko);
    if (this.mover) return this._moverModalHtml(ko);
    const nas = settings.storage_target === 'nas';
    const info = nas ? storage.nas : storage.local;
    const path = nas ? settings.nas_path : settings.local_path;
    const free = s => s?.available ? `${fmtSize(s.free_bytes)} ${ko ? '남음' : 'free'}` : (ko ? '연결 안 됨' : 'Not connected');
    const shown = path ? path.split('/').filter(Boolean) : [];
    const loc = path ? `
      <div class="nvr-loc ${info?.available ? '' : 'off'}">
        <span class="nvr-loc-ic">${nas ? I.nasbox : I.hdd}</span>
        <span class="nvr-loc-txt"><b>${esc(shown.at(-1) || path)}</b><small>${esc(path)}</small></span>
        <em>${free(info)}</em>
      </div>` : `
      <div class="nvr-loc off"><span class="nvr-loc-ic">${I.nasbox}</span><span class="nvr-loc-txt"><b>${ko ? 'NAS 폴더를 아직 고르지 않았습니다' : 'No NAS folder chosen yet'}</b><small>${FOLDER_PICKER ? (ko ? 'NAS를 고른 뒤 저장할 폴더를 지정하세요' : 'Pick a NAS, then the folder to save into') : (ko ? 'HA에 연결된 NAS 경로를 입력하세요' : 'Enter the NAS path mounted in HA')}</small></span></div>`;
    const limits = [20, 50, 100, 200, 500];
    return `
      <div class="nvr-set-overlay ${this._modalAnim ? 'anim' : ''}" id="nvrSetOverlay">
        <div class="nvr-set-modal" role="dialog" aria-modal="true">
          <div class="nvr-set-head"><strong>${ko ? '주차 녹화 설정' : 'Parking recording'}</strong><button type="button" class="nvr-ib" data-nvr="close-settings" title="${ko ? '닫기' : 'Close'}">${I.close}</button></div>
          <div class="nvr-set-body">
            <div class="nvr-set-row">
              <div class="nvr-set-label"><span>${ko ? '녹화 시간' : 'Duration'}</span><small>${ko ? '시간당 약 540 MB' : '~540 MB per hour'}</small></div>
              <div class="nvr-set-pills">${PRESETS.map(p => `<button type="button" class="nvr-set-pill ${Number(settings.preset_seconds) === p.id ? 'active' : ''}" data-set-preset="${p.id}">${ko ? p.ko : p.en}</button>`).join('')}</div>
            </div>
            <div class="nvr-set-row">
              <div class="nvr-set-label"><span>${ko ? '저장 위치' : 'Save to'}</span></div>
              <div class="nvr-set-pills two">
                <button type="button" class="nvr-set-pill ${!nas ? 'active' : ''}" data-set-storage="local">${ko ? 'HA 로컬' : 'HA local'}</button>
                <button type="button" class="nvr-set-pill ${nas ? 'active' : ''}" data-set-storage="nas">NAS</button>
              </div>
              ${loc}
              ${FOLDER_PICKER ? `<button type="button" class="nvr-btn nvr-pick-btn" data-pick-open="${nas ? 'nas' : 'local'}">${I.folder}${path ? (ko ? '폴더 변경' : 'Change folder') : (ko ? 'NAS 선택' : 'Choose NAS')}</button>` : (nas ? `<div class="nvr-set-nas"><input type="text" class="nvr-set-input" id="nvrNasInput" value="${esc(settings.nas_path || '')}" placeholder="/media/nas/carrot_parking"><button type="button" class="nvr-btn" data-set-save-nas="1">${ko ? '확인' : 'Check'}</button></div>` : '')}
              ${(() => { const el = this._elsewhere(); return el.length ? `<button type="button" class="nvr-move-line" data-move-open="1"><span>${ko ? `다른 위치에 영상 ${el.length}개 · ${fmtSize(el.reduce((t, c) => t + Number(c.size_bytes || 0), 0))}` : `${el.length} recording${el.length > 1 ? 's' : ''} elsewhere · ${fmtSize(el.reduce((t, c) => t + Number(c.size_bytes || 0), 0))}`}</span><b>${ko ? '옮기기' : 'Move'}</b></button>` : ''; })()}
            </div>
            <div class="nvr-set-row">
              <div class="nvr-set-toggle">
                <div><div class="nvr-set-label"><span>${ko ? '오래된 영상 자동 삭제' : 'Delete old recordings'}</span></div>
                <p>${settings.fifo_enabled ? (ko ? `녹화가 끝날 때 전체가 ${settings.fifo_limit_gb} GB를 넘으면, 잠금하지 않은 영상을 오래된 것부터 지웁니다.` : `When a recording ends and the total passes ${settings.fifo_limit_gb} GB, unlocked recordings are removed oldest-first.`) : (ko ? '꺼져 있으면 직접 지울 때까지 보관합니다.' : 'When off, recordings stay until you delete them.')}</p></div>
                <button type="button" class="nvr-switch" role="switch" aria-checked="${settings.fifo_enabled ? 'true' : 'false'}" data-set-fifo="1"></button>
              </div>
              ${settings.fifo_enabled ? `<div class="nvr-set-pills">${limits.map(g => `<button type="button" class="nvr-set-pill ${Number(settings.fifo_limit_gb) === g ? 'active' : ''}" data-set-fifo-gb="${g}">${g} GB</button>`).join('')}</div>` : ''}
            </div>
          </div>
        </div>
      </div>`;
  }

  _moveBandText(mv, ko) {
    const pct = mv.total_bytes ? Math.min(100, Math.round(mv.done_bytes / mv.total_bytes * 100)) : 100;
    if (mv.state === 'running') return [ko ? `영상 옮기는 중 · ${mv.done}/${mv.total} · ${pct}%` : `Moving recordings · ${mv.done}/${mv.total} · ${pct}%`, pct];
    if (mv.state === 'done') return [(ko ? `영상 ${mv.done}개를 옮겼습니다` : `Moved ${mv.done}`) + (mv.failed?.length ? (ko ? ` · ${mv.failed.length}개 실패` : ` · ${mv.failed.length} failed`) : ''), pct];
    if (mv.state === 'cancelled') return [ko ? `옮기기를 취소했습니다 · ${mv.done}개 옮김` : `Move cancelled · ${mv.done} moved`, pct];
    return [ko ? '옮기지 못했습니다. 영상은 원래 위치에 있습니다' : 'Could not move. Recordings stay where they were', pct];
  }

  _moveBandHtml(mv, ko) {
    const run = mv.state === 'running', [txt, pct] = this._moveBandText(mv, ko);
    return `<div class="nvr-move-band ${mv.state}" id="nvrMoveBand"><span>${txt}</span><button type="button" data-move-${run ? 'cancel' : 'dismiss'}="1">${run ? (ko ? '취소' : 'Cancel') : (ko ? '닫기' : 'Close')}</button>${run ? `<i style="width:${pct}%"></i>` : ''}</div>`;
  }

  // Recordings whose folder is not the current save folder.
  _elsewhere() {
    const st = this.state, mv = st?.move;
    return (st?.clips || []).filter(c => c.root_path && st.current_root && c.root_path !== st.current_root && !(mv?.state === 'running' && (mv.queue || []).includes(c.id)));
  }

  // Move recordings to the current save folder: ask (all / choose / keep), choose, then progress.
  _moverModalHtml(ko) {
    const st = this.state || {}, m = this.mover;
    const where = c => `<span class="nvr-where ${c.storage}">${c.storage === 'nas' ? I.nasbox : I.hdd}${c.storage === 'nas' ? 'NAS' : (ko ? 'HA 로컬' : 'HA local')}</span>`;
    const span = c => { const d = toDate(c.started_at), e = toDate(c.ended_at); return d ? `${hhmm(d)}${e ? ` – ${hhmm(e)}` : ''}` : c.id; };
    const day = c => { const d = toDate(c.started_at); return d ? dayLabel(d, this.lang) : ''; };
    const target = (st.current_root || '').split('/').filter(Boolean).at(-1) || st.current_root || '';
    const sum = list => fmtSize(list.reduce((t, c) => t + Number(c.size_bytes || 0), 0));
    let title = ko ? '영상 옮기기' : 'Move recordings', body = '';
    if (m.step === 'pick') {
      const list = this._elsewhere(), sel = m.sel || new Set();
      const chosen = list.filter(c => sel.has(c.id));
      title = ko ? '옮길 영상 선택' : 'Choose recordings';
      body = `
        <button type="button" class="nvr-move-all" data-move-selall="1" aria-pressed="${chosen.length === list.length ? 'true' : 'false'}"><span class="nvr-check">${I.check || ''}</span>${ko ? '전체 선택' : 'Select all'}</button>
        <div class="nvr-pick-list">${list.map(c => `
          <button type="button" class="nvr-pick-item nvr-move-item" data-move-toggle="${esc(c.id)}" aria-pressed="${sel.has(c.id) ? 'true' : 'false'}">
            <span class="nvr-check">${I.check || ''}</span>
            <span class="nvr-loc-txt"><b>${esc(span(c))}</b><small>${esc(day(c))} · ${fmtSize(c.size_bytes)}${c.locked ? (ko ? ' · 잠금됨' : ' · Locked') : ''}</small></span>
            ${where(c)}
          </button>`).join('')}</div>
        <div class="nvr-pick-foot sticky"><span class="nvr-pick-path">${ko ? `${chosen.length}개 · ${sum(chosen)}` : `${chosen.length} · ${sum(chosen)}`}</span><button type="button" class="nvr-btn primary" data-move-go="1" ${chosen.length ? '' : 'disabled'}>${ko ? '옮기기' : 'Move'}</button></div>`;
    } else {
      const list = this._elsewhere();
      body = `
        <div class="nvr-move-ask">
          <p>${ko ? `이전 위치에 영상 <b>${list.length}개</b>(${sum(list)})가 있습니다. 새 저장 위치로 옮길까요?` : `<b>${list.length}</b> recording${list.length > 1 ? 's' : ''} (${sum(list)}) are in the previous folder. Move them to the new one?`}</p>
          ${(() => { const nasT = this.state?.settings?.storage_target === 'nas' && this.state?.settings?.nas_path, info = nasT ? st.storage?.nas : st.storage?.local; return `<div class="nvr-loc"><span class="nvr-loc-ic">${nasT ? I.nasbox : I.hdd}</span><span class="nvr-loc-txt"><b>${esc(target)}</b><small>${esc(st.current_root || '')}</small></span>${info?.available ? `<em>${fmtSize(info.free_bytes)} ${ko ? '남음' : 'free'}</em>` : ''}</div>`; })()}
          <p class="nvr-pick-note">${ko ? 'HA가 알아서 옮기므로 화면을 닫아도 됩니다. 다 옮긴 영상만 원래 위치에서 지웁니다.' : 'HA moves them in the background, so you can close this. Originals are removed only after each copy is checked.'}</p>
        </div>
        <div class="nvr-move-acts">
          <button type="button" class="nvr-btn primary" data-move-all="1" ${list.length ? '' : 'disabled'}>${ko ? '모두 옮기기' : 'Move all'}</button>
          <button type="button" class="nvr-btn" data-move-pick="1" ${list.length ? '' : 'disabled'}>${ko ? '골라서 옮기기' : 'Choose'}</button>
          <button type="button" class="nvr-btn ghost" data-move-skip="1">${ko ? '그대로 두기' : 'Keep where they are'}</button>
        </div>`;
    }
    return `
      <div class="nvr-set-overlay ${this._modalAnim ? 'anim' : ''}" id="nvrSetOverlay">
        <div class="nvr-set-modal nvr-picker nvr-mover step" role="dialog" aria-modal="true">
          <div class="nvr-set-head"><button type="button" class="nvr-ib" data-move-back="1" title="${ko ? '뒤로' : 'Back'}">${I.chevL}</button><strong>${title}</strong><button type="button" class="nvr-ib" data-nvr="close-settings" title="${ko ? '닫기' : 'Close'}">${I.close}</button></div>
          ${this.error ? `<div class="nvr-err nvr-pick-err">${esc(this.error)}</div>` : ''}
          <div class="nvr-set-body">${body}</div>
        </div>
      </div>`;
  }

  async _startMove(ids) {
    const r = await this._apiPost('/move', { clip_ids: ids });
    if (r) { this.state = r; this._lastStateSig = this._stateSig(r); this._closeSettings(); }
  }

  _pickerModalHtml(settings, ko) {
    const pk = this.picker;
    const nas = pk.target === 'nas';
    const title = pk.step === 'roots' ? (nas ? (ko ? 'NAS 선택' : 'Choose a NAS') : (ko ? '저장 공간 선택' : 'Choose storage')) : (pk.step === 'connect' ? (ko ? 'NAS 연결' : 'Connect NAS') : (ko ? '저장할 폴더 선택' : 'Choose a folder'));
    let body = '';
    if (pk.loading) body = `<div class="nvr-pick-empty">${ko ? '불러오는 중…' : 'Loading…'}</div>`;
    else if (pk.step === 'roots') {
      const roots = pk.roots || [];
      body = `
        ${roots.length ? `<div class="nvr-pick-sec">${nas ? (ko ? 'HA에 연결된 NAS' : 'Connected to HA') : (ko ? 'HA 저장 공간' : 'HA storage')}</div>` : ''}
        <div class="nvr-pick-list">${roots.map(r => `
          <button type="button" class="nvr-pick-item" data-pick-root="${esc(r.path)}">
            <span class="nvr-loc-ic">${nas ? I.nasbox : I.hdd}</span>
            <span class="nvr-loc-txt"><b>${esc(r.name)}</b><small>${esc(r.server ? `${r.server}${r.share ? ' · ' + r.share : ''}` : r.path)}</small></span>
            <em>${r.free_bytes != null ? `${fmtSize(r.free_bytes)} ${ko ? '남음' : 'free'}` : ''}</em>${I.chevR}
          </button>`).join('') || `<div class="nvr-pick-empty">${nas ? (NAS_DISCOVERY ? (ko ? 'HA에 연결된 NAS가 없습니다.' : 'No NAS is connected to HA.') : (ko ? 'HA에 연결된 NAS가 없습니다. HA 설정 › 시스템 › 저장소에서 추가하세요.' : 'No NAS is connected to HA. Add one in Settings › System › Storage.')) : (ko ? '사용할 수 있는 저장 공간이 없습니다.' : 'No storage available.')}</div>`}</div>
        ${nas && NAS_DISCOVERY ? `
        <div class="nvr-pick-sec">${ko ? '같은 네트워크에서 찾은 NAS' : 'Found on your network'}${pk.scanning ? `<span class="nvr-pick-spin">${ko ? '찾는 중…' : 'Searching…'}</span>` : ''}</div>
        <div class="nvr-pick-list">${(pk.found || []).map(f => `
          <div class="nvr-pick-item static">
            <span class="nvr-loc-ic">${I.nasbox}</span>
            <span class="nvr-loc-txt"><b>${esc(f.name)}</b><small>${esc(f.host)}${f.model ? ' · ' + esc(f.model) : ''}</small></span>
            <button type="button" class="nvr-btn sm" data-pick-connect="${esc(f.host)}">${ko ? '연결' : 'Connect'}</button>
          </div>`).join('') || (pk.scanning ? '' : `<div class="nvr-pick-empty">${ko ? '찾은 NAS가 없습니다.' : 'No NAS found.'}</div>`)}</div>
        <button type="button" class="nvr-btn nvr-pick-btn ghost" data-pick-scan="1" ${pk.scanning ? 'disabled' : ''}>${I.search}${ko ? '다시 찾기' : 'Search again'}</button>` : ''}`;
    } else if (pk.step === 'connect') {
      const c = pk.connect || {};
      body = `
        <p class="nvr-pick-note">${ko ? `${esc(c.host)}의 공유 폴더를 HA 네트워크 저장소로 연결합니다. 연결하면 HA 설정 > 시스템 > 저장소에도 나타납니다.` : `Adds a shared folder on ${esc(c.host)} as HA network storage. It also appears under Settings > System > Storage.`}</p>
        <label class="nvr-field"><span>${ko ? '이름' : 'Name'}</span><input class="nvr-set-input" id="nvrConName" value="${esc(c.name || 'Synology')}"></label>
        <label class="nvr-field"><span>${ko ? '방식' : 'Protocol'}</span><div class="nvr-set-pills two"><button type="button" class="nvr-set-pill ${c.proto !== 'nfs' ? 'active' : ''}" data-con-proto="cifs">SMB</button><button type="button" class="nvr-set-pill ${c.proto === 'nfs' ? 'active' : ''}" data-con-proto="nfs">NFS</button></div></label>
        <label class="nvr-field"><span>${c.proto === 'nfs' ? (ko ? '원격 경로' : 'Remote path') : (ko ? '공유 폴더' : 'Share')}</span><input class="nvr-set-input" id="nvrConShare" placeholder="${c.proto === 'nfs' ? '/volume1/surveillance' : 'surveillance'}"></label>
        ${c.proto === 'nfs' ? '' : `<label class="nvr-field"><span>${ko ? '사용자 이름' : 'Username'}</span><input class="nvr-set-input" id="nvrConUser" autocomplete="username"></label>
        <label class="nvr-field"><span>${ko ? '비밀번호' : 'Password'}</span><input class="nvr-set-input" id="nvrConPass" type="password" autocomplete="current-password"></label>`}
        <div class="nvr-pick-foot"><button type="button" class="nvr-btn" data-pick-back="1">${ko ? '취소' : 'Cancel'}</button><button type="button" class="nvr-btn primary" data-pick-mount="1">${ko ? '연결' : 'Connect'}</button></div>`;
    } else {
      const crumbs = pk.crumbs || [];
      body = `
        <div class="nvr-crumbs">${crumbs.map((c, i) => `${i ? `<i>${I.chevR}</i>` : ''}<button type="button" data-pick-go="${esc(c.path)}" ${i === crumbs.length - 1 ? 'aria-current="true"' : ''}>${esc(c.name)}</button>`).join('')}</div>
        <div class="nvr-pick-list folders">${(pk.dirs || []).map(d => `
          <button type="button" class="nvr-pick-item" data-pick-go="${esc(d.path)}"><span class="nvr-loc-ic f">${I.folder}</span><span class="nvr-loc-txt"><b>${esc(d.name)}</b></span>${I.chevR}</button>`).join('') || `<div class="nvr-pick-empty">${ko ? '하위 폴더가 없습니다.' : 'No subfolders.'}</div>`}
          ${pk.creating ? `<div class="nvr-pick-item static new"><span class="nvr-loc-ic f">${I.folder}</span><input class="nvr-set-input" id="nvrNewFolder" placeholder="${ko ? '새 폴더 이름' : 'New folder name'}" value="${esc(pk.newName || '')}"><button type="button" class="nvr-btn sm" data-pick-mkdir="1">${ko ? '만들기' : 'Create'}</button><button type="button" class="nvr-ib" data-pick-cancel-new="1" title="${ko ? '취소' : 'Cancel'}">${I.close}</button></div>`
            : `<button type="button" class="nvr-pick-item add" data-pick-new="1"><span class="nvr-loc-ic f">${I.plus}</span><span class="nvr-loc-txt"><b>${ko ? '새 폴더' : 'New folder'}</b></span></button>`}
        </div>
        <div class="nvr-pick-foot sticky"><span class="nvr-pick-path">${esc(pk.path)}</span><button type="button" class="nvr-btn primary" data-pick-use="1">${ko ? '이 폴더에 저장' : 'Save here'}</button></div>`;
    }
    return `
      <div class="nvr-set-overlay" id="nvrSetOverlay">
        <div class="nvr-set-modal nvr-picker ${pk.loading ? '' : 'step'}" role="dialog" aria-modal="true">
          <div class="nvr-set-head"><button type="button" class="nvr-ib" data-pick-back="1" title="${ko ? '뒤로' : 'Back'}">${I.chevL}</button><strong>${title}</strong><button type="button" class="nvr-ib" data-nvr="close-settings" title="${ko ? '닫기' : 'Close'}">${I.close}</button></div>
          ${pk.error ? `<div class="nvr-err nvr-pick-err">${esc(pk.error)}</div>` : ''}
          <div class="nvr-set-body">${body}</div>
        </div>
      </div>`;
  }

  _closeSettings() {
    const ov = this.host?.querySelector('#nvrSetOverlay');
    const done = () => { this.settingsOpen = false; this.picker = null; this.mover = null; this.render(); };
    if (!ov || this.card?.dataset?.ov !== 'flow' || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    if (ov.classList.contains('closing')) return;
    ov.classList.add('closing');
    setTimeout(done, 200);
  }

  async _apiGet(path) {
    const id = encodeURIComponent(this.entryId);
    return this.card._hass.callApi('GET', `carrot_ha/v1/parking_recordings/${id}${path}`);
  }

  async _pickLoad(patch) {
    Object.assign(this.picker, patch, { loading: true, error: '' });
    this.render();
    try {
      const pk = this.picker;
      if (pk.step === 'roots') {
        const r = await this._apiGet(`/storage/roots?target=${pk.target}`);
        Object.assign(pk, { roots: r.roots || [] });
        if (NAS_DISCOVERY && pk.target === 'nas' && !pk.found) this._pickScan();
      } else if (pk.step === 'folder') {
        const r = await this._apiGet(`/storage/browse?target=${pk.target}&path=${encodeURIComponent(pk.path)}`);
        Object.assign(pk, { path: r.path, dirs: r.dirs || [], crumbs: r.crumbs || [] });
      }
    } catch (err) {
      if (this.picker) this.picker.error = err?.body?.error || err?.message || (this.lang === 'en' ? 'Could not read folders.' : '폴더를 읽지 못했습니다.');
    }
    if (this.picker) { this.picker.loading = false; this.render(); }
  }

  async _pickScan() {
    const pk = this.picker; if (!pk) return;
    pk.scanning = true; this.render();
    try { pk.found = (await this._apiGet('/storage/discover')).found || []; }
    catch { pk.found = []; }
    if (this.picker === pk) { pk.scanning = false; this.render(); }
  }

  _pickClip(id) {
    this.selectedClipId = id;
    this.playheadSec = 0;
    this.activeSegIdx = 0;
    this._pending?.prog?.ctrl?.abort();
    this._pending = null;
    this._seek = null;
    this._frameSec = null;
    this._mediaSeg = 0;
    this._stopStep();
    this._loadToken++;
    this._loadedKey = '';
    this.isPlaying = true;
    this.confirmDelId = null;
    this.render();
  }

  _bindEvents(clip) {
    const h = this.host;
    if (!h) return;
    const on = (sel, fn, ev = 'click') => h.querySelectorAll(sel).forEach(el => el.addEventListener(ev, e => { this._pressed = el; fn(e, el); this._pressed = null; }));

    on('[data-nvr="start"]', async () => {
      const res = await this._apiPost('/start', { preset_seconds: this.state?.settings?.preset_seconds || 72000 });
      if (res) { this.state = res; this.render(); }
    });
    on('[data-nvr="stop"]', async () => {
      const res = await this._apiPost('/stop', {});
      if (res) { this.state = res; if (res.clips?.length) this.selectedClipId = res.clips[0].id; this.render(); }
    });
    on('[data-nvr="open-live360"]', () => this.card?.openCamera360?.());
    on('[data-nvr="open-settings"]', () => { this.settingsOpen = true; this._modalAnim = true; this.render(); this._modalAnim = false; });
    on('[data-nvr="close-settings"]', () => this._closeSettings());
    on('#nvrSetOverlay', e => { if (e.target.id === 'nvrSetOverlay') this._closeSettings(); });
    on('[data-set-preset]', async (e, b) => { const r = await this._apiPost('/settings', { preset_seconds: Number(b.dataset.setPreset) }); if (r?.state) { this.state = r.state; this.render(); } });
    on('[data-set-storage]', async (e, b) => {
      if (FOLDER_PICKER && b.dataset.setStorage === 'nas' && !this.state?.settings?.nas_path) { this.picker = { target: 'nas' }; this._pickLoad({ step: 'roots' }); return; } const r = await this._apiPost('/settings', { storage_target: b.dataset.setStorage }); if (r?.state) { this.state = r.state; this.render(); } });
    on('[data-pick-open]', (e, b) => {
      const target = b.dataset.pickOpen, cur = target === 'nas' ? this.state?.settings?.nas_path : this.state?.settings?.local_path;
      this.picker = { target };
      this._pickLoad(cur ? { step: 'folder', path: cur } : { step: 'roots' });
    });
    on('[data-pick-back]', () => {
      const pk = this.picker;
      if (pk.creating) { pk.creating = false; this.render(); return; }
      pk.trail?.pop();
      if (pk.step === 'folder' && pk.crumbs?.length > 1) { this._pickLoad({ path: pk.crumbs.at(-2).path }); return; }
      if (pk.step === 'folder' || pk.step === 'connect') { this._pickLoad({ step: 'roots' }); return; }
      this.picker = null; this.render();
    });
    on('[data-pick-root]', (e, b) => this._pickInto({ step: 'folder', path: b.dataset.pickRoot }));
    on('[data-pick-go]', (e, b) => this._pickInto({ step: 'folder', path: b.dataset.pickGo, creating: false }));
    on('[data-pick-scan]', () => this._pickScan());
    on('[data-pick-new]', () => { this.picker.creating = true; this.render(); h.querySelector('#nvrNewFolder')?.focus(); });
    on('[data-pick-cancel-new]', () => { this.picker.creating = false; this.render(); });
    on('[data-pick-mkdir]', async () => {
      const name = h.querySelector('#nvrNewFolder')?.value?.trim() || '';
      if (!name) return;
      const r = await this._apiPost('/storage/mkdir', { target: this.picker.target, path: this.picker.path, name });
      if (r?.path) this._pickLoad({ path: r.path, creating: false });
    });
    on('[data-pick-use]', async () => {
      const pk = this.picker;
      const body = pk.target === 'nas' ? { storage_target: 'nas', nas_path: pk.path } : { storage_target: 'local', local_path: pk.path };
      const r = await this._apiPost('/settings', body);
      if (r?.state) { this.state = r.state; this.picker = null; if (this._elsewhere().length) this.mover = { step: 'ask' }; this.render(); }
    });
    on('[data-move-open]', () => { this.error = ''; this.mover = { step: 'ask' }; this.render(); });
    on('[data-move-back]', () => { this.error = ''; this.mover = this.mover?.step === 'pick' ? { step: 'ask' } : null; this.render(); });
    on('[data-move-skip]', () => { this.mover = null; this.render(); });
    on('[data-move-all]', () => this._startMove(this._elsewhere().map(c => c.id)));
    on('[data-move-pick]', () => { this.mover = { step: 'pick', sel: new Set(this._elsewhere().map(c => c.id)) }; this.render(); });
    on('[data-move-toggle]', (e, b) => { const sel = this.mover.sel, id = b.dataset.moveToggle; sel.has(id) ? sel.delete(id) : sel.add(id); this.render(); });
    on('[data-move-selall]', () => { const all = this._elsewhere().map(c => c.id); this.mover.sel = this.mover.sel.size === all.length ? new Set() : new Set(all); this.render(); });
    on('[data-move-go]', () => this._startMove([...this.mover.sel]));
    on('[data-move-cancel]', async () => { const r = await this._apiPost('/move', { action: 'cancel' }); if (r) { this.state = r; this.render(); } });
    on('[data-move-dismiss]', async () => { const r = await this._apiPost('/move', { action: 'dismiss' }); if (r) { this.state = r; this.render(); } });
    on('[data-pick-connect]', (e, b) => { (this.picker.trail ||= []).push({ step: 'roots' }); this.picker.step = 'connect'; this.picker.connect = { host: b.dataset.pickConnect, proto: 'cifs' }; this.render(); });
    on('[data-con-proto]', (e, b) => { this.picker.connect.proto = b.dataset.conProto; this.render(); });
    on('[data-pick-mount]', async () => {
      const c = this.picker.connect, v = id => h.querySelector(id)?.value?.trim() || '';
      const r = await this._apiPost('/storage/mount', { host: c.host, protocol: c.proto, name: v('#nvrConName'), share: v('#nvrConShare'), username: v('#nvrConUser'), password: h.querySelector('#nvrConPass')?.value || '' });
      if (r?.path) this._pickLoad({ step: 'folder', path: r.path });
    });
    on('[data-set-fifo-gb]', async (e, b) => { const r = await this._apiPost('/settings', { fifo_limit_gb: Number(b.dataset.setFifoGb) }); if (r?.state) { this.state = r.state; this.render(); } });
    on('[data-set-save-nas]', async () => { const val = h.querySelector('#nvrNasInput')?.value?.trim() || ''; const r = await this._apiPost('/settings', { storage_target: 'nas', nas_path: val }); if (r?.state) { this.state = r.state; this.render(); } });
    on('[data-set-fifo]', async () => { const r = await this._apiPost('/settings', { fifo_enabled: !this.state?.settings?.fifo_enabled }); if (r?.state) { this.state = r.state; this.render(); } });

    on('[data-nvr-view]', (e, b) => {
      const v = b.dataset.nvrView;
      this.enable360 = v === '360';
      if (!this.enable360) { this.camLayout = v; cancelAnimationFrame(this._raf); }
      this.render();
    });
    on('[data-nvr="speed"]', (e, s) => {
      this.speed = Number(s.value);
      this._applyPlay();
      this.render();
    }, 'change');
    on('[data-nvr="filter"]', (e, s) => { this.filter = s.value; this.render(); }, 'change');
    on('[data-nvr-filter]', (e, b) => { if (this.filter === b.dataset.nvrFilter) return; this.filter = b.dataset.nvrFilter; this._listAnim = true; this.render(); this._listAnim = false; });
    on('[data-nvr="toggle-fs"]', () => { this.fsDrawerOpen = false; this.setFullscreen(!this.fullscreen); });
    const setDrawer = open => {
      this.fsDrawerOpen = Boolean(open);
      this._activeMonitor()?.querySelector('#nvrFsDrawer')?.classList.toggle('open', this.fsDrawerOpen);
      this._bumpHud();
    };
    on('[data-nvr="toggle-fs-drawer"]', () => setDrawer(!this.fsDrawerOpen));
    on('[data-nvr="close-fs-drawer"]', () => setDrawer(false));
    on('[data-nvr-fs-pick]', (e, el) => {
      const id = el.dataset.nvrFsPick;
      this.fsDrawerOpen = false;
      if (id && id !== this.selectedClipId) this._pickClip(id); else setDrawer(false);
    });
    const mon = h.querySelector('#nvrMonitorCard');
    if (mon) {
      mon.addEventListener('pointermove', () => { if (this.fullscreen) this._bumpHud(); });
      mon.addEventListener('pointerdown', () => { if (this.fullscreen) this._bumpHud(); });
    }
    on('[data-nvr-clip]', (e, el) => { if (e.target.closest('button')) return; if (el.dataset.nvrClip !== this.selectedClipId) { this._justSelected = el.dataset.nvrClip; this._pickClip(el.dataset.nvrClip); this._justSelected = null; } });
    on('[data-nvr-lock]', async (e, b) => {
      e.stopPropagation();
      const id = b.dataset.nvrLock;
      const clip = this.state?.clips?.find(c => c.id === id);
      // Show the new state at once; the server answer confirms it, a failure puts it back.
      const want = clip ? !clip.locked : null;
      if (clip) { clip.locked = want; if (want && this.confirmDelId === id) this.confirmDelId = null; this._lockPulse = id; this.render(); this._lockPulse = null; }
      const r = await this._apiPost(`/clips/${encodeURIComponent(id)}/lock`, want == null ? {} : { locked: want });
      if (!r && clip) { clip.locked = !want; this.render(); return; }
      if (r) await this.refresh(true);
    });
    on('[data-nvr-del]', (e, b) => { e.stopPropagation(); this.confirmDelId = b.dataset.nvrDel; this.render(); });
    on('[data-nvr-del-no]', e => { e.stopPropagation(); this.confirmDelId = null; this.render(); });
    on('[data-nvr-del-yes]', async (e, b) => {
      e.stopPropagation();
      const clipId = b.dataset.nvrDelYes;
      const id = encodeURIComponent(this.entryId), done = this._showBusy(b);
      try {
        const res = await this.card._hass.callApi('DELETE', `carrot_ha/v1/parking_recordings/${id}/clips/${encodeURIComponent(clipId)}`);
        if (res) {
          this.state = res;
          this.confirmDelId = null;
          const t = this._thumbs.get(clipId); if (t) URL.revokeObjectURL(t); this._thumbs.delete(clipId);
          if (this.selectedClipId === clipId) { this.selectedClipId = res.clips?.[0]?.id || null; this._loadedKey = ''; this.playheadSec = 0; this._frameSec = null; this._seek = null; this._loadToken++; }
          this.render();
        }
      } catch (err) {
        this.error = err?.body?.error || err?.message || 'Delete failed';
        this.render();
      } finally { done(); }
    });
    // close export menu when clicking elsewhere in the card
    const menu = h.querySelector('.nvr-menu');
    this._menuOff?.();
    this._menuOff = null;
    if (menu) {
      const close = e => { if (menu.open && !menu.contains(e.target)) menu.open = false; };
      h.addEventListener('click', close);
      this._menuOff = () => h.removeEventListener('click', close);
    }

    if (!clip) return;
    this._wideVideo = h.querySelector('#nvrWideVid');
    this._driverVideo = h.querySelector('#nvrDriverVid');
    const bounds = this._segBounds(clip);
    const primary = this._wideVideo || this._driverVideo;
    if (primary) {
      // The other player only matters for 'ended'/'timeupdate' when it is the primary one.
      const other = primary === this._wideVideo ? this._driverVideo : this._wideVideo;
      if (other) other.ontimeupdate = other.onended = null;
      primary.ontimeupdate = () => {
        // While a seek is loading, the old part may still be playing: its time is not the new position.
        // While stepping, the step clock moves the time shown.
        if (this._seek || this._step) return;
        this._checkLag(primary);
        const b = bounds[this._mediaSeg];
        if (!b) return;
        this.playheadSec = this._frameSec = b.start + primary.currentTime;
        this._syncScrubberDom();
        this._maybePrefetch(clip, bounds, primary);
      };
      primary.onended = () => {
        if (this._seek || this._step) return;
        if (this._mediaSeg + 1 < bounds.length) this._loadSegmentMedia(clip, this._mediaSeg + 1, 0, true);
        else { this.isPlaying = false; this.render(); }
      };
    }
    if (this.enable360) this._start360Loop(h.querySelector('#nvr360Canvas'));
    else cancelAnimationFrame(this._raf);
    // A re-render keeps the players and what they hold: carry on instead of loading the part again.
    const sameClip = this._loadedKey.startsWith(`${clip.id}:`);
    const holding = primary?.src && (this._wideBlobUrl || this._driverBlobUrl) && sameClip;
    if (this._seek && this._seek.phase !== 'error' && sameClip) this._syncLoadDom();
    else if (holding && !this._seek) {
      this._applyPlay();
      this._syncScrubberDom();
    } else this.seekGlobal(this.playheadSec, this.isPlaying);

    on('[data-nvr="play-toggle"]', () => {
      this.isPlaying = !this.isPlaying;
      this._applyPlay();
      const btn = h.querySelector('[data-nvr="play-toggle"]');
      if (btn) btn.innerHTML = this.isPlaying ? I.pause : I.play;
      this._bumpHud();
    });
    on('[data-nvr="skip-back"]', () => this.seekGlobal(this.playheadSec - 10, this.isPlaying));
    on('[data-nvr="skip-fwd"]', () => this.seekGlobal(this.playheadSec + 10, this.isPlaying));

    const dl = async cam => {
      h.querySelector('.nvr-menu')?.removeAttribute('open');
      const id = encodeURIComponent(this.entryId);
      // A recording can be several GB. A signed address lets the browser write it to the disk instead of holding it in memory.
      let url;
      try {
        const { path } = await this.card._hass.callWS({ type: 'auth/sign_path', path: `/api/carrot_ha/v1/parking_recordings/${id}/clips/${encodeURIComponent(clip.id)}/download/${cam}`, expires: 3600 });
        url = this.card._hass.hassUrl?.(path) || path;
      } catch {
        this.error = this.lang === 'en' ? 'Could not start the download.' : '내려받기를 시작하지 못했습니다.';
        this.render();
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = `${clip.id}_${cam}.${(clip.segments?.length || 1) > 1 ? 'zip' : 'mp4'}`;
      a.click();
    };
    on('[data-nvr="dl-wide"]', () => dl('wide'));
    on('[data-nvr="dl-driver"]', () => dl('driver'));

    const rail = h.querySelector('#nvrScrubberRail');
    const tip = h.querySelector('#nvrTlTip');
    if (rail) {
      const ratioOf = e => { const r = rail.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))); };
      let drag = false;
      rail.addEventListener('pointerdown', e => { drag = true; rail.setPointerCapture(e.pointerId); this.seekGlobal(ratioOf(e) * dur(clip), this.isPlaying); });
      rail.addEventListener('pointermove', e => {
        const ratio = ratioOf(e);
        if (tip) {
          const w = this._wallAt(clip, ratio * dur(clip));
          tip.textContent = w ? hhmmss(w) : fmtHMS(ratio * dur(clip));
          tip.style.left = `${ratio * 100}%`;
        }
        if (drag) this.seekGlobal(ratio * dur(clip), this.isPlaying);
      });
      for (const end of ['pointerup', 'pointercancel']) rail.addEventListener(end, () => { drag = false; });
    }
    function dur(c) { return Number(c.duration_s || 1); }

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
      for (const end of ['pointerup', 'pointercancel']) vp.addEventListener(end, () => { drag = false; });
      vp.addEventListener('dblclick', () => { this._pitch = 0; });
    }
  }
}
