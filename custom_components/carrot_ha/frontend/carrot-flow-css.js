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
@media (hover:hover){@V .o-row:hover,@V .o-day:hover:not([aria-pressed="true"]){background:color-mix(in srgb,var(--o-ink) 5%,transparent)}}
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
  /* relative, not static: the pill is placed inside this bar. A static bar would hold it only while an entry
     animation runs, and drop it to the top of the card afterwards. */
  @V .o-tabs{position:relative;top:auto;z-index:auto;gap:34px;padding:0 36px;margin-top:18px;border-bottom:0;background:none}
  @V .o-tabs button{font-size:16px;font-weight:600;letter-spacing:-.015em;color:var(--o-faint);padding:6px 0 10px}
  @V .o-tabs button.active{color:var(--o-ink)}
  /* Desktop and tablet: the selected tab sits on a soft rounded fill instead of a small accent bar. */
  @V .o-tabs{gap:4px;padding:0 26px}
  @V .o-tabs button{padding:8px 16px;border-radius:999px;font-size:15px;transition:color .15s,background-color .15s}
  @V .o-tabs button:hover:not(.active){background:color-mix(in srgb,var(--o-ink) 4%,transparent)}
  @V .o-tabs button.active{background:color-mix(in srgb,var(--o-ink) 8%,transparent)}
  @V .o-tabs button.active::after{display:none}
  @V .o-tabs button:focus-visible{outline-offset:-2px;border-radius:999px}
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
@V .o-trips .o-panel-head{align-items:center}
@V .o-week-nav{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
@V .o-day{border-radius:14px}
@V .o-row{border-radius:0;padding:18px 0}
@V .o-row.selected{background:none;box-shadow:inset 3px 0 0 var(--o-accent);padding-left:14px}
@V .o-row-dist{font-size:20px;font-weight:500}
/* The address label uses z-index 500 to sit above Leaflet; keep that inside the card so the settings menu stays on top. */
@V .o-loc{isolation:isolate}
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
@V .o-tile-memo{position:absolute;z-index:501;right:14px;bottom:14px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:var(--o-ink);background:color-mix(in srgb,var(--o-surface) 72%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 4px 14px rgba(0,0,0,.18);transition:transform .2s cubic-bezier(.3,1.4,.5,1),background-color .25s}
@V .o-tile-memo svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
@V .o-tile-memo.has{color:#1a1205;background:#f5b53d}
@V .o-tile-memo:active{transform:scale(.9)}
@media (hover:hover){@V .o-tile-memo:hover{transform:scale(1.08)}}
@V .o-tile-memo:focus-visible{outline:2px solid var(--o-accent);outline-offset:2px}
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
/* Phone bottom tab bar: liquid glass (clear background; blur, light rim and shadow separate it) */
@container (max-width:640px){
  @V .o-tabs{border-radius:999px;padding:6px;backdrop-filter:blur(12px) saturate(2.1) brightness(1.06);-webkit-backdrop-filter:blur(12px) saturate(2.1) brightness(1.06)}
  @V .o-tabs button{border-radius:999px}
  @V .o-tabs button.active{color:var(--o-ink)}
  @V .o-tabs button.active ha-icon{color:var(--o-accent)}
  @V .o-tab-ink{border-radius:999px}
  :host([data-ov="flow"][data-theme="dark"]) .o-tabs{background:transparent;border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 1px 0 rgba(255,255,255,.38),inset 0 -1px 1px rgba(255,255,255,.12),inset 1px 0 0 rgba(255,255,255,.08),inset -1px 0 0 rgba(255,255,255,.08),0 16px 38px rgba(0,0,0,.5),0 2px 6px rgba(0,0,0,.3)}
  :host([data-ov="flow"][data-theme="dark"]) .o-tabs button{color:rgba(255,255,255,.72)}
  :host([data-ov="flow"][data-theme="dark"]) .o-tab-ink{border-radius:999px;background:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 0 .5px rgba(255,255,255,.1)}
  :host([data-ov="flow"][data-theme="light"]) .o-tabs{background:transparent;border:1px solid rgba(255,255,255,.75);box-shadow:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 1px rgba(255,255,255,.5),0 0 0 .5px rgba(10,14,20,.12),0 14px 34px rgba(20,30,50,.2),0 2px 6px rgba(20,30,50,.1)}
  :host([data-ov="flow"][data-theme="light"]) .o-tabs button{color:rgba(20,24,30,.62)}
  :host([data-ov="flow"][data-theme="light"]) .o-tab-ink{border-radius:999px;background:rgba(255,255,255,.78);box-shadow:inset 0 1px 0 #fff,0 0 0 .5px rgba(10,14,20,.1),0 3px 10px rgba(20,30,50,.14)}
}
/* ===== Motion: every move animates (cues on the host: data-enter = tab/day/first, data-fx = expand/collapse) ===== */
@keyframes oRise{from{opacity:0;transform:translateY(22px) scale(.98)}to{opacity:1;transform:none}}
@keyframes oInR{from{opacity:0;transform:translateX(56px)}to{opacity:1;transform:none}}
@keyframes oInL{from{opacity:0;transform:translateX(-56px)}to{opacity:1;transform:none}}
@keyframes oFadeIn{from{opacity:0}to{opacity:1}}
@keyframes oDrop{from{opacity:0;transform:translateY(-14px)}to{opacity:1;transform:none}}
@keyframes oPopIn{0%{opacity:0;transform:scale(.82)}60%{opacity:1;transform:scale(1.04)}100%{transform:none}}
@keyframes oGrowX{from{transform:scaleX(0)}to{transform:none}}
@keyframes oGrowY{from{transform:scaleY(0)}to{transform:none}}
@keyframes oFlash{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--o-accent) 45%,transparent)}100%{box-shadow:0 0 0 14px transparent}}
@keyframes oBounce{0%{transform:scale(1)}35%{transform:scale(1.22) translateY(-3px)}65%{transform:scale(.94)}100%{transform:none}}
@keyframes oSheen{from{background-position:-200% 0}to{background-position:200% 0}}
@keyframes oFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
/* first appearance (also after switching HA views): header, tabs, then the content in a cascade */
:host([data-ov="flow"][data-enter="first"]) .o-top{animation:oDrop .6s cubic-bezier(.2,1,.3,1) both}
:host([data-ov="flow"][data-enter="first"]) .o-tabs{animation:oRise .7s .08s cubic-bezier(.2,1,.3,1) both}
/* tab change: the content slides in from the side of the new tab, its blocks rise one after another */
:host([data-ov="flow"][data-enter="next"]) .o-main>*{animation:oInR .55s cubic-bezier(.2,1,.3,1) both}
:host([data-ov="flow"][data-enter="prev"]) .o-main>*{animation:oInL .55s cubic-bezier(.2,1,.3,1) both}
:host([data-ov="flow"][data-enter="first"]) .o-main>*{animation:oRise .7s .12s cubic-bezier(.2,1,.3,1) both}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-main>*>*{animation:oRise .65s cubic-bezier(.2,1,.3,1) both;animation-delay:calc(var(--o-i,0) * 70ms + 120ms)}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-main>*>*>.o-cell,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-strip>.o-cell,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-media>*,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-days>.o-day{animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:calc(var(--o-i,0) * 55ms + 220ms)}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-row,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-list>*{animation:oRise .5s cubic-bezier(.2,1,.3,1) both;animation-delay:calc(var(--o-i,0) * 60ms + 260ms)}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .timeline-trip-segment{transform-origin:left center;animation:oGrowX .7s cubic-bezier(.2,1,.3,1) both;animation-delay:calc(var(--o-i,0) * 70ms + 200ms)}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-soc-bar>*,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) [class*="bar"]>i,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-prog>*{transform-origin:left center;animation:oGrowX 1s .3s cubic-bezier(.2,1,.3,1) both}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-hero-car{animation:oFadeIn 1s .2s ease both}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-loc-over{animation:oDrop .6s .35s cubic-bezier(.2,1.2,.4,1) both}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-memo{animation:oPopIn .55s .45s cubic-bezier(.2,1.3,.4,1) both}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .leaflet-control,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .resetmap{animation:oPopIn .5s .5s both}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) svg rect,:host([data-ov="flow"][data-enter]:not([data-enter="day"])) svg path.bar{transform-box:fill-box;transform-origin:bottom;animation:oGrowY .8s cubic-bezier(.2,1,.3,1) both;animation-delay:calc(var(--o-i,0) * 30ms + 250ms)}
/* day change inside a tab: the day's timeline, list and map heading refresh */
:host([data-ov="flow"][data-enter="day"]) .o-tl,:host([data-ov="flow"][data-enter="day"]) .o-map-head{animation:oRise .45s cubic-bezier(.2,1,.3,1) both}
:host([data-ov="flow"][data-enter="day"]) .o-list>*{animation:oRise .45s cubic-bezier(.2,1,.3,1) both;animation-delay:calc(var(--o-i,0) * 45ms + 60ms)}
/* battery level chart draws from left to right whenever it appears or another day is picked */
@keyframes oWipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
/* The bolt sticks out 11px above the plot. While drawing, a transparent top border makes the box itself hold it (same layout),
   because iPhones still cut it at the box edge when the clip only reached outside with a negative top inset. */
@keyframes oWipeTall{from{clip-path:inset(0 100% 0 -12px)}to{clip-path:inset(0 -12px 0 -12px)}}
@keyframes oDotIn{from{opacity:0}to{opacity:1}}
:host([data-ov="flow"][data-enter]) .hours.hours-line-mode{box-sizing:border-box;height:calc(100% + 24px);margin-top:-24px;border-top:24px solid transparent;background-clip:padding-box;animation:oWipeTall 1.2s .15s cubic-bezier(.45,0,.2,1) both}
:host([data-ov="flow"][data-enter]) .hours-end-dot,:host([data-ov="flow"][data-enter]) .hours-iso-dot{animation:oDotIn .35s 1.3s both}
/* stagger index for children */
@V *:nth-child(1){--o-i:0}@V *:nth-child(2){--o-i:1}@V *:nth-child(3){--o-i:2}@V *:nth-child(4){--o-i:3}@V *:nth-child(5){--o-i:4}@V *:nth-child(6){--o-i:5}@V *:nth-child(7){--o-i:6}@V *:nth-child(8){--o-i:7}@V *:nth-child(9){--o-i:8}@V *:nth-child(10){--o-i:9}@V *:nth-child(n+11){--o-i:10}
/* list expand / collapse */
:host([data-ov="flow"][data-fx="expand"]) .o-list .o-row{animation:oRise .45s cubic-bezier(.2,1,.3,1) both;animation-delay:calc(var(--o-i,0) * 45ms)}
:host([data-ov="flow"][data-fx="collapse"]) .o-list{animation:oFadeIn .45s ease both}
/* sliding pill behind the active tab */
@V .o-tab-ink{position:absolute;left:0;top:0;z-index:0;width:var(--ink-w,0);height:var(--ink-h,0);transform:translate(var(--ink-x,0),var(--ink-y,0));border-radius:999px;background:color-mix(in srgb,var(--o-ink) 8%,transparent);pointer-events:none}
:host([data-ov="flow"][data-ink]) .o-tab-ink{transition:transform .5s cubic-bezier(.3,1.35,.45,1),width .5s cubic-bezier(.3,1.35,.45,1),height .3s}
@V .o-tabs button{position:relative;z-index:1;transition:color .25s,transform .18s,background-color .2s}
@V .o-tabs button.active{background:transparent!important}
@V .o-tabs button.active ha-icon{animation:oBounce .55s cubic-bezier(.3,1.4,.5,1)}
@container (max-width:640px){@V .o-tab-ink{border-radius:16px;background:var(--o-surface-2)}}
/* touch feedback on everything that can be pressed */
@V button,@V summary,@V .o-row,@V [role="button"],@V a,@V label{transition:transform .18s cubic-bezier(.3,1.4,.5,1),background-color .22s,color .22s,box-shadow .25s,opacity .2s,border-color .22s}
@V button:active:not(:disabled),@V summary:active,@V .o-row:active,@V [role="button"]:active,@V label:active{transform:scale(.95)}
@V .o-tile{transition:transform .3s cubic-bezier(.3,1.3,.5,1),box-shadow .3s}
@V .o-tile:hover{transform:translateY(-4px);box-shadow:0 16px 34px rgba(0,0,0,.28)}
@V .o-tile .mini-map{transition:transform .6s cubic-bezier(.2,1,.3,1),filter .4s}
@V .o-tile:hover .mini-map{transform:scale(1.06)}
@V .o-day{transition:transform .2s cubic-bezier(.3,1.4,.5,1)}
@media (hover:hover){@V .o-day:hover:not([aria-pressed="true"]){transform:translateY(-3px)}}
@keyframes oTapPop{0%{transform:scale(.9)}55%{transform:scale(1.07)}100%{transform:none}}
@V .o-day[aria-pressed="true"]{animation:oTapPop .42s cubic-bezier(.2,1.4,.4,1),oFlash .7s ease-out}
@V .o-row{transition:background-color .25s,transform .18s}
@V .o-row:hover{background:color-mix(in srgb,var(--o-ink) 4%,transparent)}
@V .o-row.selected{animation:oFlash .8s ease-out}
@V .o-row.selected .o-rail i{animation:oBounce .5s}
@V .timeline-trip-segment{transition:transform .2s,filter .2s,background-color .25s}
@V .timeline-trip-segment:hover{transform:scaleY(1.35);filter:brightness(1.25)}
@V .timeline-trip-segment.selected{animation:oFlash .8s ease-out}
@V .o-toggle{transition:background-color .25s,color .25s,transform .18s}
@V .o-more svg{transition:transform .35s cubic-bezier(.3,1.4,.5,1)}
@V .o-more:hover svg{transform:translateY(2px)}
@V .o-more[aria-expanded="true"]:hover svg{transform:translateY(-2px)}
@V .o-more[aria-expanded="false"]{animation:oFloat 2.6s ease-in-out infinite}
@V .o-more[aria-expanded="false"]:hover{animation-play-state:paused}
@V .o-settings[open] .o-settings-pop{animation:oPopIn .35s cubic-bezier(.2,1.3,.4,1) both;transform-origin:top right}
@V .o-settings summary svg{transition:transform .5s cubic-bezier(.3,1.3,.5,1)}
@V .o-settings[open] summary svg{transform:rotate(90deg)}
@V .o-memo-pill,@V .mini-condition-camera-btn{transition:transform .2s cubic-bezier(.3,1.4,.5,1),background-color .25s,box-shadow .25s}
@V .o-memo-pill:hover,@V .mini-condition-camera-btn:hover{transform:translateY(-2px);box-shadow:0 8px 18px rgba(0,0,0,.2)}
@V .o-memo-pill.has{animation:oPopIn .5s cubic-bezier(.2,1.3,.4,1)}
@V .o-memo:not(.o-memo-new){animation:oPopIn .5s cubic-bezier(.2,1.3,.4,1)}
@V .o-memo-new{animation:oFadeIn .4s ease}
@V .o-memo-ph{transition:transform .25s cubic-bezier(.3,1.4,.5,1),box-shadow .25s}
@V .o-memo-ph:hover{transform:scale(1.08) rotate(-2deg);box-shadow:0 10px 22px rgba(0,0,0,.3)}
@V .o-memo-ph img{animation:oFadeIn .4s ease}
@V .leaflet-control-zoom a,@V .resetmap,@V .leaflet-bar a{transition:transform .18s cubic-bezier(.3,1.4,.5,1),background-color .2s}
@V .leaflet-control-zoom a:hover,@V .resetmap:hover{transform:scale(1.08)}
@V .leaflet-control-zoom a:active,@V .resetmap:active{transform:scale(.92)}
@V .leaflet-marker-icon{transition:transform .25s}
@V .o-state i,@V .o-conn.ok i{animation:oPulseDot 2s ease-in-out infinite}
@keyframes oPulseDot{0%,100%{box-shadow:0 0 0 0 currentColor}50%{box-shadow:0 0 0 5px transparent}}
@V .o-strip .o-cell strong,@V .o-soc>b{transition:color .4s}
@V .o-state{transition:background-color .4s,color .4s}
@V input,@V select,@V textarea{transition:border-color .2s,box-shadow .2s,background-color .2s}
@media (prefers-reduced-motion:reduce){@V *,@V *::before,@V *::after{animation:none!important;transition:none!important}}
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
/* Trip row: distance and duration on the left; battery (start -> end) and efficiency stacked on the right, with icons. */
@V .o-row.o-trip{grid-template-columns:22px minmax(0,1fr) auto;grid-template-areas:"rail left right";gap:0 12px;padding:8px 10px 8px 6px;border-radius:12px;align-items:center}
@V .o-row.o-trip.selected{background:color-mix(in srgb,var(--o-ink) 4.5%,transparent)}
@V .o-row.o-trip .o-rail i{top:7px}
@V .o-row.o-trip .o-rail::before{top:-8px;bottom:-8px}
@V .o-row.o-trip:first-child .o-rail::before{top:12px}
@V .o-row.o-trip:last-child .o-rail::before{bottom:calc(100% - 12px)}
@V .o-list:has(.o-play) .o-row.o-trip{grid-template-columns:22px minmax(0,1fr) auto 32px;grid-template-areas:"rail left right play"}
@V .o-play{grid-area:play;position:relative;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:color-mix(in srgb,var(--o-accent) 12%,transparent);color:var(--o-accent);cursor:pointer}
@V .o-play::before{content:"";position:absolute;inset:-9px -10px}
@V .o-play:hover{background:color-mix(in srgb,var(--o-accent) 20%,transparent)}
@V .o-row.o-trip .o-play svg{width:18px;height:18px;opacity:1}
@V .o-rc-left{grid-area:left;display:grid;gap:1px;min-width:0}
@V .o-rv-dist{font-size:18px;font-weight:600;letter-spacing:-.025em;color:var(--o-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
@V .o-rv-dist small{margin-left:2px;font-size:11px;font-weight:500;color:var(--o-muted)}
@V .o-row.selected .o-rv-dist{color:var(--o-accent)}
@V .o-rc-dur{display:flex;align-items:center;gap:4px;font-size:11.5px;color:var(--o-muted);white-space:nowrap;font-variant-numeric:tabular-nums}
@V .o-rc-dur .o-merge{margin-left:4px}
@V .o-rc-right{grid-area:right;display:grid;gap:2px;justify-items:end}
@V .o-rc-stat{display:flex;align-items:center;gap:5px;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--o-muted)}
@V .o-rc-stat b{font-size:13px;font-weight:600;color:var(--o-ink)}
@V .o-rc-stat small{margin-left:-2px;font-size:10.5px;font-weight:500}
@V .o-rc-stat.gain b{color:#22b573}
@V .o-rc-stat.trip-missing,@V .o-rc-stat.trip-missing b{color:#e5484d}
@V .o-row.o-trip svg{flex:none;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
@V .o-row.o-trip svg .f{fill:currentColor;stroke:none}
@V .o-row.o-trip svg .f.low{fill:#e5484d}
@V .o-rc-dur svg{width:12px!important;height:12px!important}
/* Compact day picker: same three lines, smaller. */
@V .o-day{gap:1px;padding:6px 0;border-radius:11px}
@V .o-day small{font-size:10px}
@V .o-day b{font-size:16px;line-height:1.15}
@V .o-day span{font-size:9.5px}
@V .o-day em{top:2px;right:3px}
@V .o-days{margin-bottom:12px}
/* Parking recording, flow design: sections without boxes, pill controls, dashboard colours.
   Scoped under the host element so it outranks the module's own stylesheet, which is appended later. */
:host([data-ov="flow"]) .parking-nvr-host .nvr-shell{--nv-panel:var(--o-surface);--nv-raised:color-mix(in srgb,var(--o-ink) 7%,transparent);--nv-hover:color-mix(in srgb,var(--o-ink) 5%,transparent);--nv-sunk:color-mix(in srgb,var(--o-ink) 10%,transparent);--nv-accent:var(--o-accent);--nv-red:var(--o-red);--nv-amber:var(--o-amber);--nv-mono:inherit;--line:color-mix(in srgb,var(--o-ink) 9%,transparent);gap:0}
:host([data-ov="flow"]) .parking-nvr-host .nvr-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-head-text{display:grid;gap:4px;min-width:0}
:host([data-ov="flow"]) .parking-nvr-host .nvr-head h2{margin:0;font-size:18px;font-weight:650;letter-spacing:-.02em;color:var(--o-ink)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-status-meta{font-size:12.5px;color:var(--o-muted)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state{flex:none;height:28px;padding:0 11px;border-radius:999px;background:var(--nv-raised);font-size:12.5px;font-weight:650}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state.recording{background:color-mix(in srgb,var(--o-red) 14%,transparent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state.reconnecting{background:color-mix(in srgb,var(--o-amber) 16%,transparent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-actions{display:flex;gap:8px;margin-top:14px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn{height:40px;padding:0 16px;border:0;border-radius:999px;background:var(--nv-raised);font-size:13.5px;justify-content:center}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.icon{width:40px;padding:0;color:var(--o-muted)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.rec{background:var(--o-ink);color:var(--o-bg)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.rec svg{color:var(--o-red)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.stop{background:var(--o-red);color:#fff}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.primary{background:var(--o-accent);color:#fff}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.ghost{background:transparent;color:var(--o-muted)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-panel{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:0 44px;margin-top:20px;background:none;border:0;border-radius:0;overflow:visible}
:host([data-ov="flow"]) .parking-nvr-host .nvr-monitor-card{background:none}
:host([data-ov="flow"]) .parking-nvr-host .nvr-viewport{border-radius:22px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-osd{font-family:inherit;font-variant-numeric:tabular-nums}
:host([data-ov="flow"]) .parking-nvr-host .nvr-transport-wrap{padding:12px 2px 0;gap:8px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-tl-tick{border-left:0;padding-left:0;transform:translateX(-50%)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-tl-tick.end{border-right:0;transform:translateX(-100%)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-tl-bar,:host([data-ov="flow"]) .parking-nvr-host .nvr-tl:hover .nvr-tl-bar{top:22px;height:6px;border-radius:999px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-tl-head{top:19px;bottom:auto;height:12px;width:12px;margin-left:-6px;border-radius:50%;background:var(--o-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--o-accent) 25%,transparent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-tl-head::before{display:none}
:host([data-ov="flow"]) .parking-nvr-host .nvr-tl-tip{font-family:inherit;border-radius:999px;padding:2px 8px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-ib{border-radius:999px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-ib.primary{width:42px;height:42px;background:var(--o-accent);color:#fff}
:host([data-ov="flow"]) .parking-nvr-host .nvr-ib.primary:hover{background:var(--o-accent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-time b{font-family:inherit;font-weight:600}
:host([data-ov="flow"]) .parking-nvr-host .nvr-views{gap:2px;padding:3px;border-radius:999px;background:var(--nv-raised)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-view{height:28px;padding:0 11px;border-radius:999px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-view.active{background:color-mix(in srgb,var(--o-ink) 12%,transparent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-select{height:34px;border-radius:999px;padding:0 26px 0 12px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-menu-pop{border:0;border-radius:14px;background:var(--o-surface-2);box-shadow:0 12px 30px rgba(0,0,0,.35)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-sidebar{border:0!important}
:host([data-ov="flow"]) .parking-nvr-host .nvr-sidebar-head{flex-wrap:wrap;padding:0 0 12px;gap:10px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-sidebar-head h3{font-size:18px;font-weight:650;letter-spacing:-.02em}
:host([data-ov="flow"]) .parking-nvr-host .nvr-sidebar-head h3 span{font-size:13px;margin-left:6px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-chips{display:flex;gap:6px;width:100%;overflow-x:auto;scrollbar-width:none}
:host([data-ov="flow"]) .parking-nvr-host .nvr-chips button{appearance:none;flex:none;height:30px;padding:0 13px;border:0;border-radius:999px;background:var(--nv-raised);color:var(--o-muted);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;transition:background-color .2s,color .2s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-chips button[aria-pressed="true"]{background:var(--o-ink);color:var(--o-bg)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-clip-scroll{padding:0}
:host([data-ov="flow"]) .parking-nvr-host .nvr-day{padding:12px 2px 6px;font-size:12px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row{padding:8px;border-radius:14px;column-gap:12px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row.selected{background:color-mix(in srgb,var(--o-ink) 4.5%,transparent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-thumb{border-radius:10px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-thumb .d{font-family:inherit;font-variant-numeric:tabular-nums;border-radius:999px;padding:1px 6px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row-time{font-size:15px;font-weight:600}
:host([data-ov="flow"]) .parking-nvr-host .nvr-mini{border-radius:999px;width:28px;height:28px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-confirm button{border-radius:999px;padding:5px 12px}
@container (max-width:780px){
  :host([data-ov="flow"]) .parking-nvr-host .nvr-panel{grid-template-columns:1fr}
  :host([data-ov="flow"]) .parking-nvr-host .nvr-sidebar{margin-top:32px}
  :host([data-ov="flow"]) .parking-nvr-host .nvr-clip-scroll{max-height:none!important}
}
@container (max-width:640px){
  :host([data-ov="flow"]) .parking-nvr-host .nvr-views{order:-1}
}
@container (max-width:420px){
  :host([data-ov="flow"]) .parking-nvr-host .nvr-controls-row>.nvr-ctrl-group{flex-wrap:nowrap}
  :host([data-ov="flow"]) .parking-nvr-host .nvr-views{margin-right:2px;gap:0}
  :host([data-ov="flow"]) .parking-nvr-host .nvr-view{padding:0 8px;font-size:12px}
  :host([data-ov="flow"]) .parking-nvr-host .nvr-select{padding:0 20px 0 10px;background-position:right 7px center}
}
@container (max-width:372px){:host([data-ov="flow"]) .parking-nvr-host .nvr-controls-row>.nvr-ctrl-group{gap:0}:host([data-ov="flow"]) .parking-nvr-host .nvr-view{padding:0 6px}}

:host([data-ov="flow"]) .parking-nvr-host .nvr-actions .nvr-btn{flex:1}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn{transition:transform .18s cubic-bezier(.2,.8,.2,1),background-color .2s,color .2s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn:active:not(:disabled),:host([data-ov="flow"]) .parking-nvr-host .nvr-chips button:active,:host([data-ov="flow"]) .parking-nvr-host .nvr-ib:active,:host([data-ov="flow"]) .parking-nvr-host .nvr-view:active{transform:scale(.95)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-view,:host([data-ov="flow"]) .parking-nvr-host .nvr-ib{transition:transform .18s cubic-bezier(.2,.8,.2,1),background-color .2s,color .2s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row{transition:background-color .2s,transform .18s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row:active{transform:scale(.985)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row.just-selected{animation:nvrSel .45s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row.just-selected .nvr-thumb{animation:nvrThumb .45s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row .nvr-thumb{transition:box-shadow .2s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row.selected .nvr-thumb{box-shadow:0 0 0 2px var(--o-accent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row.locked .nvr-thumb::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2px var(--o-amber);pointer-events:none}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row.selected.locked .nvr-thumb{box-shadow:0 0 0 2px var(--o-accent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-lock{width:30px;height:30px;transition:background-color .25s,color .25s,transform .18s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-lock.on{background:color-mix(in srgb,var(--o-amber) 18%,transparent);color:var(--o-amber)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-lock.on:hover{background:color-mix(in srgb,var(--o-amber) 26%,transparent);color:var(--o-amber)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-lock.pulse{animation:nvrLock .5s cubic-bezier(.2,.9,.3,1.4)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-lock.pulse svg{animation:nvrLockIc .5s cubic-bezier(.2,.9,.3,1.4)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row-sub .lk.on{gap:4px;align-items:center;height:20px;padding:0 8px 0 6px;border-radius:999px;background:color-mix(in srgb,var(--o-amber) 15%,transparent);color:var(--o-amber);font-size:11.5px;font-weight:650}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row-sub .lk.on svg{width:12px;height:12px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row-sub .lk.pulse{animation:nvrChip .35s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-row-actions .danger{animation:nvrFade .25s ease-out}
:host([data-ov="flow"]) .parking-nvr-host .nvr-list-anim .nvr-row,:host([data-ov="flow"]) .parking-nvr-host .nvr-list-anim .nvr-day,:host([data-ov="flow"]) .parking-nvr-host .nvr-list-anim .nvr-list-empty{animation:nvrUp .32s cubic-bezier(.2,.8,.2,1) both}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-head,:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-actions,:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-monitor-card,:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-sidebar-head,:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-clip-scroll>*{animation:nvrUp .45s cubic-bezier(.2,.8,.2,1) both}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-actions{animation-delay:.04s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-monitor-card{animation-delay:.08s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-sidebar-head{animation-delay:.12s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-clip-scroll>*:nth-child(1){animation-delay:.15s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-clip-scroll>*:nth-child(2){animation-delay:.18s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-clip-scroll>*:nth-child(3){animation-delay:.21s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-enter .nvr-clip-scroll>*:nth-child(n+4){animation-delay:.24s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-list-anim>*:nth-child(2){animation-delay:.03s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-list-anim>*:nth-child(3){animation-delay:.06s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-list-anim>*:nth-child(n+4){animation-delay:.09s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state i{transition:background-color .3s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state.recording i{animation:nvrRec 1.4s ease-in-out infinite}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-overlay.anim{animation:nvrFade .22s ease-out}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-overlay.anim .nvr-set-modal{animation:nvrSheet .34s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-picker.step .nvr-set-body{animation:nvrStep .26s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-modal{border:0;border-radius:24px;background:var(--o-surface-2,var(--o-surface))}
:host([data-ov="flow"]) .parking-nvr-host .nvr-pick-foot.sticky{background:var(--o-surface-2,var(--o-surface));border-top-color:var(--o-line-2)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.sm{height:38px;padding:0 14px;font-size:13px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-input{height:38px;padding:0 12px;border-radius:12px;font-family:inherit;font-size:13px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-pick-item.new .nvr-ib{width:38px;height:38px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-pill{border-radius:999px;transition:background-color .2s,color .2s,transform .18s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-pill:active{transform:scale(.95)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-switch,:host([data-ov="flow"]) .parking-nvr-host .nvr-switch::after{transition:background-color .25s,transform .25s cubic-bezier(.2,.8,.2,1)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-switch:not([aria-checked="true"]){background:color-mix(in srgb,var(--o-ink) 18%,transparent)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-pick-item{transition:background-color .18s,transform .18s}
:host([data-ov="flow"]) .parking-nvr-host .nvr-pick-item:active:not(.static){transform:scale(.985)}
@keyframes nvrUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes nvrFade{from{opacity:0}to{opacity:1}}
@keyframes nvrSel{0%{background-color:transparent}100%{background-color:color-mix(in srgb,var(--o-ink) 4.5%,transparent)}}
@keyframes nvrThumb{0%{transform:scale(.96)}60%{transform:scale(1.02)}100%{transform:none}}
@keyframes nvrLock{0%{transform:scale(1)}35%{transform:scale(1.25)}100%{transform:scale(1)}}
@keyframes nvrLockIc{0%{transform:translateY(0) rotate(0)}30%{transform:translateY(-2px) rotate(-12deg)}60%{transform:rotate(8deg)}100%{transform:none}}
@keyframes nvrChip{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:none}}
@keyframes nvrRec{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes nvrSheet{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
@keyframes nvrStep{from{opacity:0;transform:translateX(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){:host([data-ov="flow"]) .parking-nvr-host *{animation:none!important;transition:none!important}}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn:disabled{opacity:.38;cursor:not-allowed}
:host([data-ov="flow"]) .parking-nvr-host .nvr-btn.rec:disabled svg{color:currentColor}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state.offline{color:var(--o-muted)}
:host([data-ov="flow"]) .parking-nvr-host .nvr-state.offline i{background:var(--o-muted)}
/* Parking recording: the tab-change cue reaches the pieces inside the module, not only its outer block. */
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .o-main>.parking-nvr-host>*{animation:none}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-head{animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:90ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-actions .nvr-btn:nth-child(1){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:145ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-actions .nvr-btn:nth-child(2){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:200ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-actions .nvr-btn:nth-child(3){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:255ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-viewport{animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:310ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-transport-wrap{animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:365ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-controls-row{animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:420ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-sidebar-head h3{animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:475ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-chips button:nth-child(1){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:530ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-chips button:nth-child(2){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:563ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-chips button:nth-child(3){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:596ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-chips button:nth-child(4){animation:oPopIn .55s cubic-bezier(.2,1.3,.4,1) both;animation-delay:629ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-clip-scroll>*:nth-child(1){animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:640ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-clip-scroll>*:nth-child(2){animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:695ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-clip-scroll>*:nth-child(3){animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:750ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-clip-scroll>*:nth-child(4){animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:805ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-clip-scroll>*:nth-child(n+5){animation:oRise .6s cubic-bezier(.2,1,.3,1) both;animation-delay:860ms}
:host([data-ov="flow"][data-enter]:not([data-enter="day"])) .parking-nvr-host .nvr-viewport{animation:nvrZoomIn .7s cubic-bezier(.2,1,.3,1) both;animation-delay:310ms}
@keyframes nvrZoomIn{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
/* One button system for the flow design: pill shape, no outline, three sizes (S 30 / M 32 / L 40).
   primary = accent fill, secondary = ink tint, danger = red tint, success = green fill. */
@V .charge-payment-pill{height:30px;padding:0 12px;border:0;border-radius:999px;background:color-mix(in srgb,var(--o-ink) 8%,transparent);color:var(--o-ink);font-size:12.5px;font-weight:650;transition:background-color .2s,transform .16s}
@V .charge-payment-pill:hover{background:color-mix(in srgb,var(--o-ink) 13%,transparent)}
@V .charge-payment-pill.needs-input{background:var(--o-accent);color:#fff}
@V .charge-payment-pill:active,@V .kc-save:active,@V .o-memo-acts button:active,@V .charge-delete-action:active{transform:scale(.95)}
@V .charge-delete-action:not([hidden]){height:30px;padding:0 13px;align-items:center;border-radius:999px;font-weight:650}
@V .kc-save{height:32px;padding:0 14px;border-radius:999px;transition:filter .2s,transform .16s}
@V .kc-save:hover{filter:brightness(1.08)}
@V .o-memo-acts button{height:32px;padding:0 13px;border-radius:999px;font-weight:650}
@V .o-more{border-radius:999px}
:host([data-ov="flow"]) .parking-nvr-host .nvr-confirm button{height:30px;padding:0 13px;border:0;border-radius:999px;font-weight:650}
/* Pop-overs: open and close with a short scale-and-fade. */
@keyframes oPopOut{to{opacity:0;transform:scale(.92) translateY(-4px)}}
@V .o-settings.is-closing .o-settings-pop{animation:oPopOut .17s ease-in both;transform-origin:top right}
@V .vc-pop:not([hidden]){animation:oPopIn .32s cubic-bezier(.2,1.3,.4,1) both;transform-origin:top right}
@V .vc-pop.is-closing{animation:oPopOut .16s ease-in both}
:host([data-ov="flow"]) .parking-nvr-host .nvr-menu[open] .nvr-menu-pop{animation:oPopIn .3s cubic-bezier(.2,1.3,.4,1) both;transform-origin:bottom right}
:host([data-ov="flow"]) .parking-nvr-host .nvr-menu.is-closing .nvr-menu-pop{animation:oPopOut .17s ease-in both}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-overlay.closing{animation:nvrFade .2s ease-in reverse both}
:host([data-ov="flow"]) .parking-nvr-host .nvr-set-overlay.closing .nvr-set-modal{animation:nvrSheet .2s ease-in reverse both}
@media (prefers-reduced-motion:reduce){@V .o-settings-pop,@V .vc-pop{animation:none!important}}
/* Compact summary row: four small figures in one tinted band (trip under the map, charge at the bottom). */
@V .o-strip.o-mini{grid-template-columns:repeat(4,minmax(0,1fr));gap:0;padding:11px 0;border-radius:16px!important;background:color-mix(in srgb,var(--o-ink) 5%,transparent)!important}
@V .o-strip.o-mini .o-cell{gap:3px;padding:0 12px!important;border-left:0!important}
@V .o-strip.o-mini .o-cell+.o-cell{border-left:1px solid color-mix(in srgb,var(--o-ink) 10%,transparent)!important}
@V .o-strip.o-mini .o-cell .o-label{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@V .o-strip.o-mini .o-cell strong{font-size:17px;font-weight:600;letter-spacing:-.02em}
@V .o-strip.o-mini .o-cell strong small{font-size:10.5px}
@V .o-strip.o-mini .o-hint{font-size:10px;line-height:1.2}
@V .o-mapcard>.o-strip.o-mini{margin-top:14px}
@V .o-charge-grid+.o-strip.o-mini{margin-top:40px}
@container (max-width:640px){
  @V .o-mapcard>.o-strip.o-mini{grid-template-columns:1.12fr 1.08fr 1fr .8fr}
  @V .o-strip.o-mini .o-cell{padding:0 7px!important}
  @V .o-strip.o-mini .o-cell:first-child{padding-left:11px!important}
  @V .o-strip.o-mini .o-cell strong{font-size:14.5px;gap:2px}
  @V .o-strip.o-mini .o-cell strong small{font-size:10px}
  @V .o-charge-grid+.o-strip.o-mini .o-cell strong{font-size:14px}
  @V .o-strip.o-mini .o-cell .o-label{font-size:10.5px}
  /* Tighter vertical rhythm so trip and charge pages scroll less. */
  @V .o-trips-grid,@V .o-charge-grid{gap:32px;margin-top:0}
  @V .o-charge-grid+.o-strip.o-mini{margin-top:28px}
  @V .o-foot{margin-top:28px}
}
/* Charge rows: same anatomy as trip rows — icon, title with icon stats, value column, menu. Tap opens the editor. */
@V .o-charge-row.o-crow{grid-template-columns:36px minmax(0,1fr) auto 28px;gap:0 12px;padding:12px 6px;border-radius:12px;cursor:pointer;transition:background .15s}
@V .o-charge-row.o-crow:hover{background:color-mix(in srgb,var(--o-ink) 3.5%,transparent)}
@V .o-crow .o-cmain b{font-size:14px;font-weight:600}
@V .o-crow-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-top:5px}
@V .o-crow-meta .o-speed{font-size:11.5px;font-weight:600}
@V .o-crow .o-rc-stat b{font-size:12.5px;font-weight:550;color:var(--o-muted)}
@V .o-crow svg:not(.charge-bolt):not([width]){flex:none;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
@V .o-crow svg .f{fill:currentColor;stroke:none}
@V .o-crow svg .f.low{fill:#e5484d}
@V .o-crow-val{display:grid;gap:2px;justify-items:end;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
@V :is(.o-crow-cost,.o-crow-kwh){font-size:16px;font-weight:600;letter-spacing:-.025em;line-height:1.2;color:var(--o-ink)}
@V :is(.o-crow-cost,.o-crow-kwh) small{margin-left:1px;font-size:11px;font-weight:500;color:var(--o-muted)}
@V .o-crow-val>span{font-size:11.5px;color:var(--o-muted)}
@V .o-crow .charge-menu{align-self:center}
@V .o-crow .charge-menu .o-cmenu{position:absolute;right:0;top:32px;z-index:30;display:grid;min-width:112px;padding:5px;border-radius:12px;border:1px solid var(--o-line-2);background:var(--o-surface);box-shadow:0 12px 32px rgba(0,0,0,.18);transform-origin:top right;animation:oPopIn .16s cubic-bezier(.2,.9,.3,1.2)}
@V .o-crow .charge-menu .o-cmenu button{position:static;display:block;width:100%;height:34px;padding:0 12px;border:0;border-radius:8px;background:none;box-shadow:none;color:var(--o-ink);font:inherit;font-size:13px;font-weight:600;text-align:left;cursor:pointer}
@V .o-crow .charge-menu .o-cmenu button:hover{background:var(--o-surface-2)}
@V .o-crow .charge-menu .o-cmenu [data-charge-menu-delete]{color:var(--o-red)}
@V .o-crow .charge-menu.is-closing .o-cmenu{animation:oPopOut .16s ease forwards}
/* Rows recorded automatically and never edited (.is-auto): an amber dot on the icon and a small "auto" tag. */
@V .o-crow .o-cicon{position:relative}
@V .o-crow.is-auto .o-cicon::after{content:"";position:absolute;top:-2px;right:-2px;width:9px;height:9px;border-radius:50%;background:var(--o-amber);box-shadow:0 0 0 2px var(--o-bg)}
@V .o-crow-auto{display:none}
@V .o-crow.is-auto .o-crow-auto{display:inline-flex;align-items:center;height:17px;padding:0 6px;border-radius:999px;background:var(--o-surface-2);color:var(--o-muted);font-size:10.5px;font-weight:600}
/* Press feedback: the row is the button that opens the charge editor. */
@V .o-charge-row.o-crow{transition:background .18s,transform .18s cubic-bezier(.2,.9,.3,1.2)}
@V .o-charge-row.o-crow:active:not(:has(button:active,summary:active)){background:color-mix(in srgb,var(--o-accent) 10%,transparent);transform:scale(.98)}
@container (max-width:640px){
  @V .o-charge-row.o-crow{grid-template-columns:30px minmax(0,1fr) auto 18px;gap:0 9px;padding:10px 0}
  @V .o-crow .o-cicon{width:30px;height:30px;border-radius:9px}
  @V .o-crow .o-cicon svg{width:16px;height:16px}
  @V .o-crow .o-cmain b{font-size:13.5px}
  @V .o-crow-meta{flex-wrap:nowrap;gap:0 8px;margin-top:4px;overflow:hidden}
  @V .o-crow-meta .o-speed{font-size:11px}
  @V .o-crow .o-rc-stat{gap:3px}
  @V .o-crow .o-rc-stat b{font-size:11.5px}
  @V .o-crow svg:not(.charge-bolt):not([width]){width:12px;height:12px}
  @V :is(.o-crow-cost,.o-crow-kwh){font-size:14px;line-height:1.2}
  @V :is(.o-crow-cost,.o-crow-kwh) small{font-size:10px}
  @V .o-crow-val>span{font-size:10.5px}
  @V .o-crow .charge-menu summary{width:18px;height:28px}
}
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

/* ============ trips tab ============ */
const TRIPS = String.raw`
/* Trips tab: two cards, the map on the left and the drives on the right. */
@K ha-card:has(.o-trips-grid){--o-bg:#0a0a0b;--o-surface:#141518}
@L ha-card:has(.o-trips-grid){--o-bg:#f3f3f1;--o-surface:#fff}
@V .o-trips-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:20px;align-items:start}
@V .o-trips-grid>:is(.o-mapcard,.o-panel){border-radius:26px!important;background:var(--o-surface)!important}
@V .o-trips-grid>.o-mapcard{display:block;padding:16px}@V .o-trips-grid>.o-panel{padding:16px 14px 14px;min-width:0}
@V .o-trips-grid .o-map-head{align-items:center;min-height:44px;padding:0 6px 12px}@V .o-trips-grid .o-panel-head{min-height:44px;margin:0;padding:0 2px 10px 8px}
@V .o-trips-grid :is(.o-map-head,.o-panel-head) h2{font-size:19px;letter-spacing:-.02em}@V .o-trips-grid .o-map-head>span{font-size:13.5px}
@V .o-trips-grid>.o-mapcard>.map,@V .o-trips-grid:has(.o-list.is-open)>.o-mapcard>.map{flex:none;height:clamp(240px,calc(100vh - 440px),400px);min-height:0;border-radius:20px}
@V .o-trips-grid .o-map-cap{padding:11px 6px 0}@V .o-trips-grid .o-map-cap .sub{font-size:12.5px}
@V .o-trips-grid>.o-mapcard>.o-strip.o-mini{grid-template-columns:repeat(4,auto);justify-content:space-between;gap:10px;margin:0;padding:16px 6px 6px;border-radius:0!important;background:none!important}
@V .o-trips-grid .o-strip.o-mini .o-cell{gap:0;padding:0!important;border:0!important}@V .o-trips-grid .o-strip.o-mini .o-cell .o-label{font-size:12.5px;font-weight:500;overflow:visible}
@V .o-trips-grid .o-strip.o-mini .o-cell strong{font-size:21px;font-weight:650;letter-spacing:-.035em;line-height:1.35;white-space:nowrap}@V .o-trips-grid .o-strip.o-mini .o-cell strong small{font-size:12px;font-weight:500;letter-spacing:0}
@V .o-trips .o-week-nav{gap:4px;font-size:13px}@V .o-trips .battery-page-controls{display:flex;gap:4px}@V .o-trips .battery-page-controls button{width:42px;height:42px;border:0;border-radius:50%;background:none}@V .o-trips .battery-page-controls button:last-child{background:color-mix(in srgb,var(--o-ink) 6%,transparent)}
@V .o-trips .o-days{gap:4px;margin:0}@V .o-trips .o-day{gap:0;padding:9px 0;border-radius:16px;line-height:1.35}@V .o-trips .o-day small,@V .o-trips .o-day span{font-size:11.5px;font-weight:500}@V .o-trips .o-day b{font-size:18px;font-weight:650;line-height:1.35}@V .o-trips .o-day em{display:none}
@V .o-trips .o-day[aria-pressed="true"]{color:color-mix(in srgb,var(--o-bg) 72%,transparent)}
@V .o-trips .o-tl{margin:0;padding:16px 8px 10px}@V .o-trips .o-tl-head{min-height:38px;margin-bottom:8px}@V .o-trips .o-tl-head small{margin:0;font-size:13px}
@V .o-trips .o-toggle{min-height:38px;padding:0 14px;border:0;font-size:13px;font-weight:600;background:color-mix(in srgb,var(--o-ink) 6%,transparent)}
@V .o-trips .o-tl-rail{height:28px;border-radius:9px;overflow:hidden;background:color-mix(in srgb,var(--o-ink) 6%,transparent)}@V .o-trips .o-tl-rail .timeline-trip-segment{opacity:1}@V .o-trips .o-tl-rail:has(.selected) .timeline-trip-segment:not(.selected){opacity:.32}@V .o-trips .o-tl-rail .timeline-trip-segment.selected{box-shadow:none}
@V .o-trips .o-tl-scale{font-size:11.5px;color:var(--o-muted)}
@V .o-trips .o-row.o-trip,@V .o-trips .o-list:has(.o-play) .o-row.o-trip{grid-template-columns:12px minmax(0,1fr) auto 44px;grid-template-areas:"rail left right play";gap:0 12px;min-height:72px;padding:8px 8px 8px 12px;border-radius:18px}
@V .o-trips .o-list:not(:has(.o-play)) .o-row.o-trip{grid-template-columns:12px minmax(0,1fr) auto;grid-template-areas:"rail left right";padding-right:14px}
@V .o-trips .o-row.o-trip.selected{background:color-mix(in srgb,var(--o-accent) 13%,transparent)}
@V .o-trips .o-row.o-trip .o-rail{position:relative;align-self:stretch;width:12px}@V .o-trips .o-row.o-trip .o-rail::before{left:5px;top:-8px;bottom:-8px;width:2px;background:var(--o-line-2)}
@V .o-trips .o-row.o-trip:first-child .o-rail::before{top:50%}@V .o-trips .o-row.o-trip:last-child .o-rail::before{bottom:50%}@V .o-trips .o-row.o-trip:only-child .o-rail::before{display:none}
@V .o-trips .o-row.o-trip .o-rail i{position:absolute;left:0;top:calc(50% - 6px);width:12px;height:12px;margin:0;border:0;border-radius:50%;background:var(--o-surface);box-shadow:inset 0 0 0 2.5px var(--o-accent)}@V .o-trips .o-row.o-trip.selected .o-rail i{background:var(--o-accent);box-shadow:none}
@V .o-trips .o-rv-dist{font-size:20px;font-weight:650;letter-spacing:-.03em;line-height:1.35;color:var(--o-ink)}@V .o-trips .o-rv-dist small{margin-left:3px;font-size:13px;font-weight:500;color:var(--o-muted);letter-spacing:0}
@V .o-trips .o-rc-dur{font-size:13px}@V .o-trips .o-rv-dist .o-merge{margin-left:8px;padding:0;letter-spacing:0;white-space:nowrap;background:none;border:0;color:var(--o-accent);font-size:12.5px;font-weight:600}
@V .o-trips .o-rc-right{gap:1px}@V .o-trips .o-rc-right .o-rc-stat:has(>small){order:-1}@V .o-trips .o-rc-right .o-rc-stat:has(>small)>svg{display:none}@V .o-trips .o-rc-right .o-rc-stat:has(>small) b{font-size:16px;letter-spacing:-.02em}@V .o-trips .o-rc-right .o-rc-stat:has(>small) small{margin:0;font-size:12px}@V .o-trips .o-rc-right .o-rc-stat:not(:has(>small)) b{font-size:12.5px;font-weight:500;color:var(--o-muted)}@V .o-trips .o-rc-right .o-rc-stat.gain b{color:#22b573}
@V .o-trips .o-play{width:44px;height:44px;background:color-mix(in srgb,var(--o-accent) 14%,transparent)}@V .o-trips .o-play::before{inset:-4px}@V .o-trips .o-row.o-trip .o-play svg{width:21px;height:21px}
@V .o-trips .o-more{min-height:46px;border-radius:14px;font-size:14px}@V .o-trips .o-more[aria-expanded="false"]{min-height:42px;padding:0 20px;border-radius:99px;animation:none}
@V .o-trips-grid~.assist{margin:18px 0 0;padding:20px 22px 12px!important;border-radius:26px!important;background:var(--o-surface)!important}
@container (max-width:1120px){@V .o-trips-grid>.o-mapcard>.o-strip.o-mini{grid-template-columns:1fr 1fr}@V .o-trips .o-rc-dur{white-space:normal;flex-wrap:wrap;gap:0 4px}}
@container (max-width:900px){@V .o-trips-grid{grid-template-columns:minmax(0,1fr);gap:12px;margin-top:0}@V .o-trips-grid>.o-mapcard>.map,@V .o-trips-grid:has(.o-list.is-open)>.o-mapcard>.map{height:220px}@V .o-trips-grid>.o-mapcard>.o-strip.o-mini{grid-template-columns:repeat(4,auto)}@V .o-trips-grid~.assist{margin-top:12px}}
@container (max-width:640px){
  @V .o-trips-grid>.o-mapcard{padding:12px}@V .o-trips-grid>.o-panel{padding:12px 10px 10px}@V .o-trips-grid :is(.o-map-head,.o-panel-head) h2{font-size:17.5px}@V .o-trips-grid .o-map-head{min-height:34px;padding:0 4px 8px 6px}
  @V .o-trips-grid>.o-mapcard>.map,@V .o-trips-grid:has(.o-list.is-open)>.o-mapcard>.map{height:150px}@V .o-trips-grid .o-map-cap{display:none}
  @V .o-trips-grid>.o-mapcard>.o-strip.o-mini{gap:6px;padding:13px 4px 4px}@V .o-trips-grid .o-strip.o-mini .o-cell:first-child{padding:0!important}@V .o-trips-grid .o-strip.o-mini .o-cell .o-label{font-size:12px}@V .o-trips-grid .o-strip.o-mini .o-cell strong{font-size:17px}@V .o-trips-grid .o-strip.o-mini .o-cell strong small{font-size:11px}
  @V .o-trips-grid~.assist{padding:14px 10px 4px!important}@V .o-trips .o-tl{padding:12px 6px 6px}@V .o-trips .o-day{padding:7px 0}@V .o-trips .o-rc-dur{flex-wrap:nowrap;white-space:nowrap}
  @V .o-trips .o-row.o-trip,@V .o-trips .o-list:has(.o-play) .o-row.o-trip{gap:0 10px;padding:8px 6px 8px 8px}
}
@container (max-width:380px){@V .o-trips-grid .o-strip.o-mini .o-cell strong{font-size:15.5px}@V .o-trips .o-week-nav>span{display:none}@V .o-trips .o-rc-dur{font-size:12px;letter-spacing:-.03em}@V .o-trips .o-rv-dist{font-size:18px}@V .o-trips .o-row.o-trip,@V .o-trips .o-list:has(.o-play) .o-row.o-trip{grid-template-columns:12px minmax(0,1fr) auto 40px;gap:0 7px}@V .o-trips .o-play{width:40px;height:40px}}
`;
export const VARIANTS_CSS = [scope('flow', FLOW), CAMERA, scope('flow', TRIPS)].join('\n');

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
${D('flow')} .ccd-head,${D('flow')} .ccd-foot{border:0}
${D('flow')}{--d-close-ms:200}
${D('flow')}.is-closing{animation:ccdOut .2s ease-in both!important}
${D('flow')}.is-closing::backdrop{animation:ccdFade .2s ease-in reverse both}
${D('flow')} .ccd-btn{height:40px;padding:0 18px;border:0;border-radius:999px;background:color-mix(in srgb,var(--d-ink) 9%,transparent);color:var(--d-ink);font-size:13.5px;font-weight:650;transition:background-color .25s,color .25s,filter .2s,transform .16s}
${D('flow')} .ccd-btn:hover:not(:disabled){background:color-mix(in srgb,var(--d-ink) 14%,transparent)}
${D('flow')} .ccd-btn:active:not(:disabled),${D('flow')} .ccd-pill-btn:active:not(:disabled),${D('flow')} .ccd-close:active{transform:scale(.95)}
${D('flow')} .ccd-btn.primary{background:var(--d-blue);color:#fff}
${D('flow')} .ccd-btn.primary:hover:not(:disabled){background:var(--d-blue);filter:brightness(1.08)}
${D('flow')} .ccd-btn.danger{background:color-mix(in srgb,#ef4444 14%,transparent);color:#ef4444}
${D('flow')} .ccd-btn.primary.loading,${D('flow')}[data-theme="light"] .ccd-btn.primary.loading{background:var(--d-blue-soft);color:var(--d-blue);border:0}
${D('flow')} .ccd-btn.danger.loading{background:color-mix(in srgb,#ef4444 14%,transparent);border:0}
${D('flow')} .ccd-btn.primary.done,${D('flow')} .ccd-btn.danger.done,${D('flow')}[data-theme="light"] .ccd-btn.primary.done{background:#16a34a;color:#fff;border:0;animation:ccdDone .45s cubic-bezier(.2,1.3,.4,1)}
${D('flow')} .ccd-btn.done .ccd-progress-fill{background:transparent!important}
${D('flow')} .ccd-btn.done .ccd-check-icon{color:#fff}
${D('flow')} .ccd-pill-btn,${D('flow')} .ccd-close{height:32px;padding:0 13px;border:0;border-radius:999px;background:color-mix(in srgb,var(--d-ink) 9%,transparent);color:var(--d-ink);font-size:12.5px;font-weight:650;transition:background-color .2s,transform .16s}
${D('flow')} .ccd-pill-btn:hover:not(:disabled),${D('flow')} .ccd-close:hover{background:color-mix(in srgb,var(--d-ink) 14%,transparent);border:0}
${X('flow')}{border:0!important;border-radius:24px!important}
${X('flow')}[open]{animation:ccdIn .38s cubic-bezier(.2,1.25,.4,1) both}
${X('flow')}[open]::backdrop{animation:ccdFade .3s ease both}
${X('flow')}.is-closing{--d-close-ms:200;animation:ccdOut .2s ease-in both}
${X('flow')}{--d-close-ms:200}
${X('flow')} button{height:40px;padding:0 18px;border:0;border-radius:999px;background:rgba(255,255,255,.09);font-weight:650;transition:filter .2s,transform .16s}
${X('flow')} button:active{transform:scale(.95)}
${X('flow')} button.confirm{background:#e5484d}
@keyframes ccdIn{from{opacity:0;transform:translateY(24px) scale(.95)}to{opacity:1;transform:none}}
@keyframes ccdOut{to{opacity:0;transform:translateY(16px) scale(.96)}}
@keyframes ccdFade{from{opacity:0}to{opacity:1}}
@keyframes ccdDone{0%{transform:scale(1)}40%{transform:scale(1.06)}100%{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){dialog.carrot-ov-delete,dialog.carrot-charge-dialog{animation:none!important}}`,
};
export const DIALOGS_CSS = ['base', 'flow'].map(v => dialogBase(v) + (dialogVariant[v] || '')).join('\n');
