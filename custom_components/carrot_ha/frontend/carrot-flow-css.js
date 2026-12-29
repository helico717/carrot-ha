// Korean vehicle dashboard, flow design layer, plus popup (dialog) styling.
// @V = the design on the card host, @L = design + light theme, @K = design + dark theme.
const scope = (name, css) => css
  .replaceAll('@L', `:host([data-ov="${name}"][data-theme="light"])`)
  .replaceAll('@K', `:host([data-ov="${name}"][data-theme="dark"])`)
  .replaceAll('@V', `:host([data-ov="${name}"])`);

/* ============ A. FLOW — one continuous page, no cards, editorial type ============ */
const FLOW = String.raw`
@V .o-hero-car{inset:0 0 0 30%}
/* Desktop: the SOC column and the 3D stage never share horizontal space. The info column is capped,
   the stage starts after it plus a gutter, so the bar cannot run under the model at any camera angle. */
@container (min-width:901px){
  @V .o-hero{grid-template-columns:minmax(0,1fr)}
  @V .o-hero-info{width:min(38%,440px);box-sizing:border-box}
  @V .o-hero-car{inset:0 0 0 calc(min(38%,440px) + 40px)}
}
@V .o-hero{min-height:400px}

@V ha-card.ov3{border:0;border-radius:0;box-shadow:none;background:var(--o-bg)}
@V{--o-line:transparent}
@V :is(.o-row,.o-charge-row){border-top:0!important}
@V .o-row:hover,@V .o-day:hover{background:color-mix(in srgb,var(--o-ink) 5%,transparent)}
@V .o-loc-foot,@V .battery-chart-heading,@V .o-foot{border-top:0!important}
@V .usage-stats,@V .usage-stats>div+div{border:0!important}
@V .o-hero-car .vehicle3d,@V .o-hero-car .car-image{background:none!important}
@V .o-range b,@V .o-cond b,@V .o-row-time b,@V .o-cval strong,@V .o-day b,@V .o-eta b{font-weight:600}
@V .o-label,@V .o-tabs button,@V .o-hint{font-weight:500}
@V .o-tl-rail{background:color-mix(in srgb,var(--o-ink) 6%,transparent)}

@K{--o-bg:#0a0a0b;--o-surface:#0a0a0b}
@L{--o-bg:#fbfbfa;--o-surface:#fbfbfa;--o-surface-2:#f1f1ef}
@V .o-top{padding:30px 36px 0}
@V .o-id h1{font-size:22px;font-weight:700;letter-spacing:-.03em}
@container (min-width:641px){
  @V .o-tabs{position:static;gap:34px;padding:0 36px;margin-top:18px;border-bottom:0;background:none}
  @V .o-tabs button{font-size:16px;font-weight:600;letter-spacing:-.015em;color:var(--o-faint);padding:6px 0 10px}
  @V .o-tabs button.active{color:var(--o-ink)}
  /* Desktop and tablet: the selected tab sits on a soft rounded fill instead of a small accent bar. */
  @V .o-tabs{gap:4px;padding:0 26px}
  @V .o-tabs button{padding:8px 16px;border-radius:999px;font-size:15px;transition:color .15s,background-color .15s}
  @V .o-tabs button:hover:not(.active){background:color-mix(in srgb,var(--o-ink) 4%,transparent)}
  @V .o-tabs button.active{background:color-mix(in srgb,var(--o-ink) 8%,transparent)}
  @V .o-tabs button.active::after{display:none}
}
@V .o-main{padding:28px 36px 40px}
@V .o-strip,@V .o-panel,@V .o-mapcard,@V .battery-history,@V .o-tile,@V .o-hero,@V .o-loc,@V .assist{border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
@V .o-overview{gap:56px}
@V .o-hero{min-height:420px;background:none!important;overflow:visible}
@V .o-hero-info{padding:20px 0 20px 0}
@V .o-kicker{font-size:12px;letter-spacing:.08em;color:var(--o-accent)}
@V .o-soc b{font-size:112px;font-weight:500;letter-spacing:-.05em}
@V .o-soc span{font-size:28px;font-weight:400}
@V .o-range{font-size:15px}
@V .o-cond{background:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border-top:0!important;padding:18px 0;font-size:13px}
@V .o-strip{grid-template-columns:repeat(4,minmax(0,1fr));gap:0 28px}
@V .o-cell{border:0!important;padding:0;gap:10px}
@V .o-cell .o-label{font-size:12px}
@V .o-cell strong{font-size:28px;font-weight:500;letter-spacing:-.03em}
@V .o-cell strong small{font-size:13px}
@V .o-media{gap:28px}
@V .o-go{display:none}
@V .o-trips-grid,@V .o-charge-grid{gap:56px;margin-top:48px}
@V .o-mapcard,@V .o-panel,@V .battery-history{padding:0}
@V .o-map-head h2,@V .o-panel-head h2,@V .battery-history-heading h2,@V .battery-history>h2{font-size:18px;font-weight:650;letter-spacing:-.02em}
@V .map{border-radius:22px}
@V .o-days{margin:0 0 22px}
@V .o-day{border-radius:14px}
@V .o-row{border-radius:0;padding:18px 0}
@V .o-row.selected{background:none;box-shadow:inset 3px 0 0 var(--o-accent);padding-left:14px}
@V .o-row-dist{font-size:20px;font-weight:500}
@V .o-loc .map{height:560px;border-radius:26px}
@V .o-loc-foot{padding:18px 0}
@V .o-loc+.o-strip{margin-top:44px}
@V .o-charge-row{border-radius:0;padding:18px 0}
@V .usage-total strong{font-size:48px;font-weight:500}
@V .o-foot{border-top:0;margin-top:48px}
@container (max-width:900px){@V .o-hero-car{inset:auto}}
@container (max-width:640px){
  @V .o-top{padding:20px 20px 0}
  @V .o-main{padding:18px 20px 24px}
  @V .o-soc b{font-size:88px}
  @V .o-overview{gap:36px}
  @V .o-strip{grid-template-columns:1fr 1fr;gap:26px 18px}
  @V .o-cell strong{font-size:24px}
  @V .o-tile .mini-map{height:130px;border-radius:16px}
  @V .o-tile-cap b{font-size:14px}
  @V .o-loc .map{height:380px}
}

@V .o-track{height:6px;width:calc(100% - 8px)}
@V .o-track:has(.o-mark){margin-bottom:62px}
@V .o-mark em{position:absolute;top:16px;bottom:auto;left:auto;right:6px;transform:none;text-align:right;white-space:nowrap;font-size:11px;font-weight:600;color:var(--o-muted)}
@V .o-mark.end em{right:0}
@V .o-mk{position:absolute;top:32px;right:6px;display:grid;justify-items:end;gap:2px;white-space:nowrap;font-variant-numeric:tabular-nums}
@V .o-mark.end .o-mk{right:0}
@V .o-mk b{font-size:13.5px;font-weight:650;letter-spacing:-.02em;color:var(--o-ink)}
@V .o-mk small{position:static;inset:auto;transform:none;display:block;font-size:11.5px;font-weight:550;color:var(--o-muted)}
/* not enough room between the ticks: one line per block, the 100% line under the 80% one (same height) */
@V .o-track.stack .o-mk{display:flex;align-items:baseline;gap:6px}
@V .o-track.stack .o-mark.end .o-mk{top:54px}
@V .o-mark{top:-5px;bottom:-5px;opacity:1;background:color-mix(in srgb,var(--o-ink) 40%,transparent)}
@V .o-cond-bottom{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:nowrap;padding:2px 0 0!important;font-size:13px;min-height:0}
@V .o-cond-bottom .aux-battery,@V .o-cond-bottom .mini-condition-camera-btn,@V .o-cond-bottom .o-memo-pill{flex:none;white-space:nowrap}
@V .o-cond-bottom .o-memo-pill{margin-left:-4px}
@container (max-width:420px){@V .o-memo:not(.o-memo-new){flex-wrap:wrap}@V .o-memo .o-memo-acts{order:3;width:100%}@V .o-memo .o-memo-acts button{flex:1}@V .o-cond-bottom{flex-wrap:wrap;row-gap:10px}@V .o-cond-bottom .aux-battery{flex-basis:100%}@V .o-cond-bottom .mini-condition-camera-btn{margin-left:0}}
@V .o-cond-bottom .aux-battery{display:inline-flex;align-items:center;gap:6px;color:var(--o-muted);font-size:12.5px;font-weight:550}
@V .o-cond-bottom .aux-battery b{font-size:14px;font-weight:600;color:var(--o-ink)}
@V .o-cond-bottom .aux-battery b::before{width:7px;height:7px;margin:0 5px 1px 0}
@V .mini-condition-camera-btn{gap:6px;height:32px;padding:0 12px 0 11px;border:0;border-radius:999px;background:color-mix(in srgb,var(--o-accent) 12%,transparent);color:var(--o-accent);font-size:12.5px;font-weight:600;box-shadow:none;transition:background .15s,transform .15s}
@V .mini-condition-camera-btn svg{width:14px;height:14px}
@V .mini-condition-camera-btn::after{content:"";width:5px;height:5px;margin-left:2px;border-top:1.6px solid currentColor;border-right:1.6px solid currentColor;transform:rotate(45deg)}
@V .mini-condition-camera-btn:hover{filter:none;background:color-mix(in srgb,var(--o-accent) 20%,transparent)}
@V .mini-condition-camera-btn:active{transform:scale(.97)}
@V .mini-condition-camera-btn:focus{outline:none}
@V .mini-condition-camera-btn:focus-visible{outline:2px solid var(--o-accent);outline-offset:3px}
@V .mini-condition-camera-disabled{font-size:12.5px;color:var(--o-muted)}
@V .o-media{gap:20px}
@V .o-tile{position:relative;display:block;min-height:168px;padding:0;border-radius:22px!important;overflow:hidden;isolation:isolate;background:var(--o-surface-2)!important}
@V .o-tile .mini-map{position:absolute;inset:0;width:auto;height:auto;border-radius:0}
@V .o-tile-cap{position:absolute;inset:0 auto 0 0;z-index:500;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:20px 40px 20px 24px;width:min(380px,62%);box-sizing:border-box;pointer-events:none}
@V .o-tile-cap::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--o-surface-2) 0,color-mix(in srgb,var(--o-surface-2) 88%,transparent) 55%,transparent 100%);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);-webkit-mask-image:linear-gradient(90deg,#000 60%,transparent 100%);mask-image:linear-gradient(90deg,#000 60%,transparent 100%)}
@V .o-tile-cap .o-kicker{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:var(--o-ink)}
@V .o-tile-cap .o-kicker ha-icon{--mdc-icon-size:18px;color:var(--o-accent)}
@V .o-tile-cap b{font-size:18px;font-weight:600;letter-spacing:-.03em;line-height:1.3;color:var(--o-ink);word-break:keep-all}
@V .o-tile-cap small{font-size:12px;color:var(--o-muted)}
@V .o-tile .o-go{position:absolute;z-index:501;right:14px;top:14px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--o-surface) 60%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:var(--o-ink)}
@V .o-tile .leaflet-control-attribution{opacity:.6;white-space:nowrap;max-width:calc(100% - 8px);overflow:hidden;text-overflow:ellipsis}
@V .o-addr{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;text-wrap:balance;word-break:keep-all;overflow-wrap:anywhere}
@container (max-width:640px){
  @V .o-overview>.o-media,@V .o-media{grid-template-columns:1fr!important;gap:14px}
  @V .o-tile{min-height:132px}
  @V .o-tile .mini-map{inset:0;height:auto}
  @V .o-tile-cap{padding:16px 32px 16px 18px;width:66%}
  @V .o-tile-cap b{font-size:16px}
  @V .o-addr-region{display:none}
  @V .o-tile .leaflet-control-attribution{font-size:9px;padding:0 4px}
  @V .o-track:has(.o-mark){margin-bottom:60px}
  @V .o-mk b{font-size:12.5px}
}

/* stacked layouts: vehicle first, SOC block below it */
@container (max-width:900px){
  @V .o-hero-car{grid-row:1}
  @V .o-hero-info{grid-row:2;padding-top:6px}
  @V .o-hero{grid-template-rows:280px auto auto}
}
@container (max-width:640px){@V .o-hero{grid-template-rows:230px auto auto}}
/* battery temperature slot (charging): value, -5..50 C gauge, charge-temperature status */
@V .o-temp-gauge{margin:12px 0 2px;max-width:260px}
@V .o-temp-track{position:relative;height:6px;border-radius:999px;background:linear-gradient(90deg,#4f8dff 0%,#4f8dff 27.3%,#1fcf78 54.5%,#1fcf78 72.7%,#ffad1f 81.8%,#ff4d4f 100%);opacity:.9}
@V .o-temp-range{position:absolute;top:-2px;bottom:-2px;border-radius:999px;background:color-mix(in srgb,var(--o-ink) 22%,transparent);min-width:4px}
@V .o-temp-dot{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--o-bg,#fff);border:3px solid var(--o-ink);box-sizing:border-box}
@V .o-temp-scale{display:flex;justify-content:space-between;margin-top:6px;font-size:11px;color:var(--o-faint);font-variant-numeric:tabular-nums}
@V .o-ct{font-style:normal;font-weight:650;color:var(--o-ink)}
@V .o-ct.below_optimal{color:#4f8dff}
@V .o-ct.optimal{color:var(--o-green)}
@V .o-ct.above_optimal{color:var(--o-red)}
/* location tab: map takes the space; address under it */
@V .o-loc .map{height:var(--o-loc-map-h,clamp(420px,calc(100vh - 420px),600px))}
@V .o-loc-foot{flex-direction:column;align-items:flex-start;gap:4px}
@V .o-loc-foot .o-addr{font-size:17px;font-weight:600;letter-spacing:-.02em;-webkit-line-clamp:2}
@V .o-loc-me{font-size:12.5px;font-weight:600;color:var(--o-accent)}
@V .o-loc-me:empty{display:none}
@V .o-me-btn{display:inline-flex;align-items:center;gap:6px;margin-bottom:6px!important}
@V .o-me-btn.on{color:var(--o-accent)}
@V .pin-me{position:relative;width:18px;height:18px;border-radius:50%;background:#2f7bff;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.15),0 4px 10px rgba(0,0,0,.25);box-sizing:border-box}
@V .pin-me span{position:absolute;inset:-9px;border-radius:50%;border:2px solid #2f7bff;opacity:0;animation:oMe 2.4s ease-out infinite}
@keyframes oMe{0%{transform:scale(.4);opacity:.7}100%{transform:scale(1.4);opacity:0}}
/* trip rows: timeline rail; line 1 time · duration + distance, line 2 SOC + efficiency */
@V .o-list{position:relative}
@V .o-row{position:relative;grid-template-columns:22px minmax(0,1fr) auto;grid-template-areas:"rail time dist" "rail meta eff";align-items:baseline;gap:7px 14px;padding:14px 14px 14px 6px;border-radius:16px;border:0;transition:background .18s}
@V .o-row+.o-row{border-top:0}
@V .o-row:hover{background:color-mix(in srgb,var(--o-ink) 3.5%,transparent)}
@V .o-row.selected{background:color-mix(in srgb,var(--o-accent) 9%,transparent);box-shadow:none;padding-left:6px}
@V .o-rail{grid-area:rail;align-self:stretch;position:relative}
@V .o-rail::before{content:"";position:absolute;left:50%;top:-14px;bottom:-14px;width:2px;margin-left:-1px;background:var(--o-line-2)}
@V .o-row:first-child .o-rail::before{top:22px}
@V .o-row:last-child .o-rail::before{bottom:calc(100% - 22px)}
@V .o-row:only-child .o-rail::before{display:none}
@V .o-rail i{position:absolute;left:50%;top:15px;width:11px;height:11px;margin-left:-5.5px;border-radius:50%;background:var(--o-surface);border:2px solid var(--o-accent);box-sizing:border-box}
@V .o-row.selected .o-rail i{background:var(--o-accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--o-accent) 22%,transparent)}
@V .o-row-time{grid-area:time;display:flex;align-items:baseline;gap:8px;min-width:0;flex-wrap:nowrap;white-space:nowrap}
@V .o-merge{flex:none}
@V .o-row-time b{font-size:16px;font-weight:650;color:var(--o-ink);letter-spacing:-.01em}
@V .o-dur{font-size:12.5px;font-weight:500;color:var(--o-muted)}
@V .o-merge{font-size:11px;font-weight:650;color:var(--o-accent);padding:2px 7px;border-radius:999px;background:color-mix(in srgb,var(--o-accent) 12%,transparent)}
@V .o-row-dist{grid-area:dist;text-align:right;font-size:21px;font-weight:550;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
@V .o-row-dist small{margin-left:2px;font-size:12px;font-weight:500;color:var(--o-muted)}
@V .o-row-meta{grid-area:meta;display:flex;align-items:baseline;gap:8px;min-width:0;white-space:nowrap;font-size:13px;color:var(--o-muted);font-variant-numeric:tabular-nums}
@V .o-soc-text{color:var(--o-ink-2,var(--o-ink));font-weight:550}
@V .o-use{font-size:12px;color:var(--o-faint)}
@V .o-use.gain{color:var(--o-green)}
@V .o-row-eff{grid-area:eff;text-align:right;font-size:13px;font-weight:650;color:var(--o-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
@V .o-row-eff small{margin-left:3px;font-size:11.5px;font-weight:500;color:var(--o-muted)}
@V .o-row.selected .o-row-time b{color:var(--o-accent)}
@container (max-width:640px){
  @V .o-loc .map{height:var(--o-loc-map-h,clamp(260px,calc(100vh - 480px),380px))}
}
/* Wide screens: header, tabs and content stay within 1280px, centred, so the figures do not drift apart.
   Filling a panel view, the spare height goes to the map cards instead of stretching the hero. */
/* Wide cards: the parking memo sits in a column beside the map, so the map keeps the screen's height. */
@container (min-width:900px){
  @V .o-loc{display:grid;grid-template-columns:minmax(0,1fr) 300px;column-gap:24px;align-items:start}
  @V .o-loc>.map{grid-column:1;grid-row:1}
  @V .o-loc>.o-loc-foot{grid-column:1;grid-row:2}
  @V .o-loc>.o-memo{grid-column:2;grid-row:1 / span 2;margin-top:0}
  @V .o-loc-over{right:calc(300px + 24px + 18px)}
  @V .o-loc>.o-memo:not(.o-memo-new){flex-wrap:wrap}
  @V .o-loc>.o-memo .o-memo-acts{order:3;width:100%}
  @V .o-loc>.o-memo .o-memo-acts button{flex:1}
}
@container (min-width:1200px){
  @V .o-top,@V .o-main{padding-left:max(36px,calc((100% - 1280px) / 2));padding-right:max(36px,calc((100% - 1280px) / 2))}
  @V .o-tabs{padding-left:max(26px,calc((100% - 1280px) / 2 - 10px));padding-right:max(26px,calc((100% - 1280px) / 2 - 10px))}
}
@container (min-width:901px){:host([data-ov="flow"][data-fill]) .o-overview{grid-template-rows:auto auto minmax(170px,1fr) auto}}
@V .o-media{align-items:stretch}
/* Short dividers between the overview figures (tablet and wider). */
@container (min-width:641px){
  @V .o-strip{gap:0 24px}
  @V .o-strip .o-cell+.o-cell{border-left:1px solid color-mix(in srgb,var(--o-ink) 9%,transparent)!important;padding-left:24px}
}
`;

/* ============ D. SPLIT — a solid colour block for the car, data on the other half ============ */

const CAMERA = String.raw`
:host([data-ov]) .camera360-card{border-radius:28px;border:1px solid var(--o-line-2);background:var(--o-surface);box-shadow:0 40px 80px rgba(0,0,0,.5)}
:host([data-ov]) .camera360-topbar{background:var(--o-surface);border-bottom:1px solid var(--o-line)}
:host([data-ov]) .camera360-title{font-weight:800;letter-spacing:-.02em;color:var(--o-ink)}
:host([data-ov]) .camera360-close-btn{border-radius:12px}
:host([data-ov="flow"]) .camera360-card{border:0;box-shadow:none}
`;

export const VARIANTS_CSS = [scope('flow', FLOW), CAMERA].join('\n');

/* ============ popups appended to document.body (charge edit, delete confirm) ============ */
const D = v => `dialog.carrot-charge-dialog[data-ov="${v}"]`;
const X = v => `dialog.carrot-ov-delete[data-ov="${v}"]`;
const dialogBase = v => `
${D(v)}{--d-bg:#101216;--d-surface:#171a1f;--d-raised:#1e2228;--d-border:rgba(255,255,255,.09);--d-ink:#f3f4f6;--d-muted:#8b919a;--d-blue:#2f7bff;--d-blue-soft:rgba(47,123,255,.16);--d-green:#1fcf78;--d-green-soft:rgba(31,207,120,.14);
  border:1px solid rgba(255,255,255,.1)!important;border-radius:28px!important;box-shadow:0 40px 90px rgba(0,0,0,.55)!important;font-family:Pretendard,'Noto Sans KR',system-ui,sans-serif!important;font-weight:500}
${D(v)}[data-theme="light"]{--d-bg:#ffffff;--d-surface:#f5f6f8;--d-raised:#eceef2;--d-border:rgba(10,14,20,.09);--d-ink:#0b0e12;--d-muted:#69707a;--d-blue:#1260e8;--d-blue-soft:#e3edff;--d-green:#0f8a4b;--d-green-soft:#ddf6e8;border-color:rgba(10,14,20,.08)!important;box-shadow:0 30px 70px rgba(20,30,50,.18)!important}
${D(v)} .ccd-head{padding:22px 26px 16px}
${D(v)} .ccd-head h2{font-size:21px;font-weight:800;letter-spacing:-.03em}
${D(v)} .ccd-body{padding:20px 26px;gap:22px}
${D(v)} .ccd-soc-title{font-size:30px;font-weight:800;letter-spacing:-.04em}
${D(v)} .ccd-soc-track{height:10px;border-radius:999px}
${D(v)} .ccd-kv-card,${D(v)} .ccd-loc-box{border-radius:18px;border-color:var(--d-border)}
${D(v)} .ccd-label{font-weight:700}
${D(v)} .ccd-input-wrap,${D(v)} .ccd-input{border-radius:14px}
${D(v)} .ccd-input{font-weight:700}
${D(v)} .ccd-foot{padding:16px 26px 22px}
${D(v)} .ccd-btn,${D(v)} .ccd-pill-btn,${D(v)} .ccd-close{border-radius:14px;font-weight:700}
${D(v)} .ccd-btn.primary{background:linear-gradient(135deg,#1260e8,#0c43ad);border-color:transparent}
${X(v)}{border:1px solid rgba(255,255,255,.1)!important;border-radius:26px!important;padding:26px!important;background:#101216!important;color:#f3f4f6!important;font:500 14px Pretendard,'Noto Sans KR',system-ui,sans-serif!important;box-shadow:0 40px 90px rgba(0,0,0,.55)}
${X(v)}::backdrop{background:rgba(6,8,10,.7);backdrop-filter:blur(6px)}
${X(v)} h2{margin:0 0 10px;font-size:19px;font-weight:800;letter-spacing:-.02em}
${X(v)} .summary{color:#c7cbd1;font-variant-numeric:tabular-nums}
${X(v)} .warning{font-size:13px;line-height:1.6;color:#8b919a}
${X(v)} .error{color:#ff6b6b}
${X(v)} button{font:inherit;font-weight:700;padding:11px 18px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:#1e2228;color:#f3f4f6;cursor:pointer}
${X(v)} button.confirm{background:#e5484d;border-color:transparent;color:#fff}
`;
const dialogVariant = {
  flow: `${D('flow')}{border:0!important;border-radius:20px!important;--d-surface:transparent}
${D('flow')} .ccd-kv-card,${D('flow')} .ccd-loc-box{border:0;border-radius:0;padding-inline:0;background:transparent}
${D('flow')} .ccd-input-wrap{border-width:0 0 2px;border-radius:0;background:transparent}
${D('flow')} .ccd-soc-title{font-size:40px}
${D('flow')} .ccd-head,${D('flow')} .ccd-foot{border:0}`,
};
export const DIALOGS_CSS = ['base', 'flow'].map(v => dialogBase(v) + (dialogVariant[v] || '')).join('\n');
