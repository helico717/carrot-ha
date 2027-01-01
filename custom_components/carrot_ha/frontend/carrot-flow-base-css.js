// Korean vehicle dashboard, flow design: base stylesheet. The previous design lives in carrot-dashboard-ko-classic.js.
// Only functional hooks (data-* attributes, ids, map/3D/NVR hosts) are shared with the old markup.
export default String.raw`
:host{display:block;container-type:inline-size;font-family:Pretendard,'Noto Sans KR',Inter,system-ui,sans-serif;
  --o-accent:#2f7bff;--o-soc-a:#1260e8;--o-soc-b:#0c43ad;--o-green:#1fcf78;--o-amber:#ffad1f;--o-red:#ff4d4f;
  --o-r:22px;--o-r-sm:14px;color:var(--o-ink);font-weight:500;-webkit-font-smoothing:antialiased}
:host([data-theme="dark"]){color-scheme:dark;
  --o-bg:#08090b;--o-surface:#111317;--o-surface-2:#181b20;--o-line:rgba(255,255,255,.075);--o-line-2:rgba(255,255,255,.13);
  --o-ink:#f3f4f6;--o-muted:#8b919a;--o-faint:#5b616a;--o-map-filter:brightness(.62) contrast(1.15) saturate(.55) hue-rotate(185deg) invert(.92);
  --o-shadow:0 30px 60px rgba(0,0,0,.45);--ink:#f3f4f6;--muted:#8b919a;--line:rgba(255,255,255,.075)}
:host([data-theme="light"]){color-scheme:light;
  --o-bg:#f3f4f6;--o-surface:#ffffff;--o-surface-2:#f6f7f9;--o-line:rgba(10,14,20,.08);--o-line-2:rgba(10,14,20,.14);
  --o-ink:#0b0e12;--o-muted:#69707a;--o-faint:#a2a8b0;--o-map-filter:saturate(.75) contrast(.98);
  --o-shadow:0 24px 50px rgba(20,30,50,.10);--ink:#0b0e12;--muted:#69707a;--line:rgba(10,14,20,.08)}
*{box-sizing:border-box}
button{font:inherit;color:inherit}
ha-icon{--mdc-icon-size:18px;width:18px;height:18px;display:inline-flex}

/* ---------- loading bubble ---------- */
/* Takes no room, and stays in view while the page is scrolled. */
.carrot-floating-bubble{position:sticky;top:calc(var(--header-height,0px) + 10px);width:max-content;height:22px;margin:0 auto -22px;padding:0 9px;box-sizing:border-box;transform:translateY(10px);align-items:center;border-radius:999px;background:var(--o-surface);display:none;gap:5px;pointer-events:none;z-index:1}
.o-cell.is-wait>strong,.o-overview .is-wait>strong{font-size:15px!important;font-weight:550!important;letter-spacing:0!important;color:var(--o-muted)!important;animation:oWait 1.4s ease-in-out infinite}
.o-strip.o-mini .o-cell.is-wait>strong{font-size:12px!important;white-space:nowrap}
.o-memo-ph[data-wait]{cursor:default;animation:oWait 1.4s ease-in-out infinite}
@keyframes oWait{50%{opacity:.45}}
@media(prefers-reduced-motion:reduce){.o-cell.is-wait>strong,.o-memo-ph[data-wait]{animation:none}}
:host([data-loading="true"]) .carrot-floating-bubble{display:flex}
.carrot-floating-bubble .bubble-dot{width:6px;height:6px;border-radius:50%;background:var(--o-accent);animation:oDot 1s infinite ease-in-out}
.carrot-floating-bubble .bubble-dot:nth-child(2){animation-delay:.15s}.carrot-floating-bubble .bubble-dot:nth-child(3){animation-delay:.3s}
@keyframes oDot{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
@media(prefers-reduced-motion:reduce){.carrot-floating-bubble .bubble-dot{animation:none;opacity:1}}

/* ---------- card + top bar ---------- */
/* In a panel view the card fills the screen height like a full-screen app. */
:host([data-fill]) ha-card.ov3{min-height:calc(100dvh - var(--header-height,56px));display:flex;flex-direction:column}
:host([data-fill]) .o-main{flex:1 1 auto;display:flex;flex-direction:column}
:host([data-fill]) .o-main>*{flex:0 0 auto}
:host([data-fill]) .o-main>.o-overview{flex:1 1 auto}
@container (min-width:901px){:host([data-fill]) .o-overview{grid-template-rows:minmax(470px,1fr)}}
ha-card.ov3{position:relative;isolation:isolate;display:block;background:var(--o-bg);border:1px solid var(--o-line);border-radius:28px;overflow:hidden;overflow:clip;box-shadow:var(--o-shadow);color:var(--o-ink)}
.o-top{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:22px 28px 0}
.o-id{display:flex;align-items:center;gap:14px;min-width:0;flex-wrap:wrap}
.o-id h1{margin:0;font-size:22px;font-weight:750;letter-spacing:-.02em;white-space:nowrap}
.o-state{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:var(--o-muted)}
.o-state i{width:8px;height:8px;border-radius:50%;background:var(--o-faint)}
.o-state.parked i{background:var(--o-accent)}
.o-state.charging i{background:var(--o-green);box-shadow:0 0 0 4px color-mix(in srgb,var(--o-green) 22%,transparent)}
.o-state.driving i{background:var(--o-amber);box-shadow:0 0 0 4px color-mix(in srgb,var(--o-amber) 22%,transparent)}
.o-state.offline i{background:var(--o-red)}
.o-tools{display:flex;align-items:center;gap:10px}
.o-conn{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--o-muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.o-conn i{flex:none;width:6px;height:6px;border-radius:50%;background:var(--o-amber);transform:translateY(1px)}
.o-conn.ok i{background:var(--o-green)}
.o-settings{position:relative}
.o-settings summary{list-style:none;display:grid;place-items:center;width:36px;height:36px;border-radius:12px;color:var(--o-muted);cursor:pointer;transition:background .15s,color .15s}
.o-settings summary::-webkit-details-marker{display:none}
.o-settings summary:hover,.o-settings[open] summary{background:var(--o-surface-2);color:var(--o-ink)}
.o-settings-pop{position:absolute;right:0;top:44px;z-index:40;width:280px;padding:16px;border-radius:18px;background:var(--o-surface);border:1px solid var(--o-line-2);box-shadow:0 24px 48px rgba(0,0,0,.28)}
.o-settings-pop>b{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--o-muted);margin-bottom:12px}
.display-controls{display:flex;flex-direction:column;gap:12px}
.theme-control,.vehicle-color-control{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;color:var(--o-ink)}
.theme-control select{font:inherit;font-size:13px;color:var(--o-ink);background:var(--o-surface-2);border:1px solid var(--o-line-2);border-radius:10px;padding:7px 10px}
.vc-trigger{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:13px;color:var(--o-ink);background:var(--o-surface-2);border:1px solid var(--o-line-2);border-radius:10px;padding:6px 10px;cursor:pointer}
.vc-dot{display:inline-block;width:16px;height:16px;border-radius:50%;background:var(--c,#333234);border:1px solid var(--o-line-2)}
.vc-pop{position:absolute;right:0;top:42px;z-index:50;width:220px;padding:12px;border-radius:14px;background:var(--o-surface);border:1px solid var(--o-line-2);box-shadow:0 18px 36px rgba(0,0,0,.25)}
.vc-pop[hidden]{display:none}
.vc-swatches{display:grid;grid-template-columns:repeat(5,30px);gap:9px}
.vc-swatch{position:relative;width:30px;height:30px;padding:0;border-radius:50%;border:1px solid var(--o-line-2);background:var(--c,conic-gradient(#e33,#fd3,#3d6,#3ae,#a3e,#e33));cursor:pointer;overflow:hidden}
.vc-swatch[aria-pressed="true"]{outline:2px solid var(--o-accent);outline-offset:2px}
.vc-custom input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
.vc-foot{display:flex;align-items:center;justify-content:space-between;margin-top:12px;font-size:11px;color:var(--o-muted)}
.vc-reset{font:inherit;font-size:12px;font-weight:650;color:var(--o-accent);background:none;border:0;cursor:pointer}

/* tabs: underline text tabs */
.o-tabs{position:sticky;top:0;z-index:20;display:flex;gap:26px;padding:0 28px;margin-top:14px;border-bottom:1px solid var(--o-line);background:var(--o-bg);overflow-x:auto;scrollbar-width:none}
.o-tabs::-webkit-scrollbar{display:none}
.o-tabs button{position:relative;flex:0 0 auto;padding:14px 0 15px;border:0;background:none;color:var(--o-muted);font-size:15px;font-weight:700;cursor:pointer;letter-spacing:-.01em;transition:color .15s}
.o-tabs button:hover{color:var(--o-ink)}
.o-tabs button.active{color:var(--o-ink)}
.o-tabs button.active::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;border-radius:2px;background:var(--o-ink)}
.o-tabs button:focus-visible{outline:2px solid var(--o-accent);outline-offset:4px;border-radius:4px}
:host([data-loading="true"]) .o-tabs::before{content:"";position:absolute;left:0;bottom:-1px;height:1px;width:30%;background:var(--o-accent);animation:oScan 1.2s linear infinite}
@keyframes oScan{from{transform:translateX(-100%)}to{transform:translateX(400%)}}

.o-main{padding:24px 28px 28px}
.error{margin:0 0 16px;padding:12px 14px;border-radius:12px;border:1px solid color-mix(in srgb,var(--o-red) 45%,transparent);background:color-mix(in srgb,var(--o-red) 10%,transparent);font-size:13px}
.o-foot{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:28px;padding-top:16px;border-top:1px solid var(--o-line);font-size:11.5px;line-height:1.6;color:var(--o-muted);font-variant-numeric:tabular-nums}
.refresh{display:inline-flex;align-items:center;gap:8px;padding:9px 14px;border-radius:12px;border:1px solid var(--o-line-2);background:none;color:var(--o-ink);font-size:12.5px;font-weight:650;cursor:pointer;white-space:nowrap}
.refresh:hover{background:var(--o-surface-2)}

/* ---------- shared primitives ---------- */
.o-kicker{display:block;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--o-muted)}
.o-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--o-line);border-radius:var(--o-r);background:var(--o-surface);overflow:hidden}
.o-cell{display:flex;flex-direction:column;gap:6px;min-width:0;padding:18px 20px;border-left:1px solid var(--o-line)}
.o-cell:first-child{border-left:0}
.o-label{font-size:12.5px;font-weight:650;color:var(--o-muted)}
.o-cell strong{display:flex;align-items:baseline;gap:4px;font-size:27px;font-weight:650;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.o-cell strong small{font-size:13px;font-weight:650;letter-spacing:0;color:var(--o-muted)}
.o-hint{font-size:12px;font-weight:500;color:var(--o-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.o-lock strong{align-items:center;gap:8px}
.o-lock strong ha-icon{--mdc-icon-size:20px;width:20px;height:20px;color:var(--o-green)}
.o-lock.is-open strong ha-icon{color:var(--o-amber)}
.o-panel{border:1px solid var(--o-line);border-radius:var(--o-r);background:var(--o-surface);padding:20px;min-width:0}
.o-panel-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:16px}
.o-panel-head h2,.o-map-head h2{margin:0;font-size:17px;font-weight:700;letter-spacing:-.015em}
.o-panel-head>span,.o-map-head>span{font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
.empty{padding:36px 10px;text-align:center;font-size:13px;color:var(--o-muted)}

/* maps */
.map{position:relative;width:100%;height:380px;border-radius:var(--o-r-sm);overflow:hidden;background:var(--o-surface-2);z-index:0}
:host([data-theme="dark"]) .map .leaflet-tile-pane,:host([data-theme="dark"]) .mini-map .leaflet-tile-pane{filter:var(--o-map-filter)}
:host([data-theme="light"]) .map .leaflet-tile-pane,:host([data-theme="light"]) .mini-map .leaflet-tile-pane{filter:var(--o-map-filter)}
.leaflet-container{font:inherit;background:var(--o-surface-2)}
/* Tiles overlap by 1px so the dark background never shows as a line between them. Leaflet's plus-lighter blend would brighten the overlap. */
.leaflet-container img.leaflet-tile{width:257px!important;height:257px!important;mix-blend-mode:normal}
.leaflet-bar{border:0!important;box-shadow:0 6px 16px rgba(0,0,0,.2)!important;border-radius:12px!important;overflow:hidden}
.leaflet-bar a{background:var(--o-surface)!important;color:var(--o-ink)!important;border-color:var(--o-line)!important}
.leaflet-control-attribution{font-size:9px!important;background:color-mix(in srgb,var(--o-surface) 70%,transparent)!important;color:var(--o-muted)!important}
.leaflet-control-attribution a{color:var(--o-muted)!important}
.resetmap{font:inherit;font-size:12px;font-weight:650;padding:8px 12px;border-radius:10px;border:1px solid var(--o-line-2);background:var(--o-surface);color:var(--o-ink);cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.18)}
.pin-dot{display:block;width:14px;height:14px;border-radius:50%;background:var(--o-green);border:2.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 3px 8px rgba(0,0,0,.4);position:relative;box-sizing:border-box;cursor:pointer;transition:transform .15s}
.pin-dot:hover{transform:scale(1.25);z-index:1000}
.pin-dot.end{background:#ff7a1a}
.pin-dot.both{width:18px;height:18px;display:flex;align-items:center;justify-content:center}
.pin-dot.both .pin-core{width:8px;height:8px;border-radius:50%;background:#ff7a1a;border:1.5px solid #fff;display:block;box-sizing:border-box}
.pin-vehicle{position:relative;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--o-soc-a);color:#fff;border:2.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 4px 10px rgba(0,0,0,.4);font-size:12px;font-weight:800}
.pin-vehicle.driving{background:var(--o-green)}
.pin-vehicle svg{display:block;pointer-events:none}
.pin-vehicle b{line-height:1;pointer-events:none}
.pin-vehicle .pin-pulse{position:absolute;inset:-6px;border-radius:50%;border:2px solid var(--o-green);animation:oPulse 1.8s infinite;pointer-events:none}
@keyframes oPulse{0%{transform:scale(.7);opacity:.9}100%{transform:scale(1.6);opacity:0}}
.pin{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--o-green);color:#06140b;border:2px solid #fff;font-size:11px;font-weight:800}
.pin.end{background:#ff7a1a}

/* ---------- overview ---------- */
.o-overview{display:grid;gap:16px}
.o-hero{position:relative;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);grid-template-rows:1fr auto;min-height:470px;border:1px solid var(--o-line);border-radius:28px;overflow:hidden;
  background:radial-gradient(90% 70% at 72% 78%,color-mix(in srgb,var(--o-accent) 20%,transparent),transparent 65%),linear-gradient(180deg,var(--o-surface),var(--o-surface-2))}
.o-st-charging .o-hero{background:radial-gradient(90% 70% at 72% 78%,color-mix(in srgb,var(--o-green) 20%,transparent),transparent 65%),linear-gradient(180deg,var(--o-surface),var(--o-surface-2))}
.o-st-driving .o-hero{background:radial-gradient(90% 70% at 72% 78%,color-mix(in srgb,var(--o-amber) 18%,transparent),transparent 65%),linear-gradient(180deg,var(--o-surface),var(--o-surface-2))}
.o-hero-info{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:34px 0 24px 34px;pointer-events:none}
.o-hero-info button{pointer-events:auto}
.o-soc{display:flex;align-items:flex-start;line-height:.82;font-variant-numeric:tabular-nums}
.o-soc b{font-size:120px;font-weight:650;letter-spacing:-.06em}
.o-soc span{font-size:30px;font-weight:600;color:var(--o-muted);margin:10px 0 0 6px}
.o-range{font-size:15px;font-weight:550;color:var(--o-muted)}
.o-range b{color:var(--o-ink);font-weight:750;margin-left:4px;font-variant-numeric:tabular-nums}
.o-power{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;color:#04140a;background:var(--o-green);margin-left:8px}
.o-track{position:relative;height:6px;width:min(100%,360px);border-radius:999px;background:var(--o-line-2);margin:6px 0 4px}
.o-track>i{position:absolute;inset:0 auto 0 0;width:var(--soc);border-radius:inherit;background:linear-gradient(90deg,var(--o-soc-b),var(--o-soc-a) 60%,#4f95ff)}
.o-track.is-charging>i{background:linear-gradient(90deg,#118a4c,var(--o-green));overflow:hidden}
.o-track.is-charging>i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.65),transparent);width:40%;animation:oSweep 4.4s linear infinite}
.o-track.is-charging.fast>i::after{animation-duration:2.2s}
.o-track.soc-low>i{background:linear-gradient(90deg,#a86a00,var(--o-amber))}
.o-track.soc-critical>i{background:linear-gradient(90deg,#9b1c1c,var(--o-red))}
@keyframes oSweep{from{transform:translateX(-100%)}to{transform:translateX(260%)}}
@media(prefers-reduced-motion:reduce){.o-track.is-charging>i::after{animation:none}}
.o-mark{position:absolute;top:-6px;bottom:-6px;width:2px;background:var(--o-ink);opacity:.55;transform:translateX(-1px)}
.o-mark em{position:absolute;bottom:16px;left:50%;transform:translateX(-50%);font-style:normal;font-size:10.5px;font-weight:700;color:var(--o-muted);white-space:nowrap}
.o-mark small{position:absolute;top:16px;left:50%;transform:translateX(-50%);font-size:10.5px;color:var(--o-muted);white-space:nowrap}
.o-mark.end em,.o-mark.end small{left:auto;right:0;transform:none;text-align:right}
.o-track{overflow:visible}
.o-sub{font-size:13.5px;font-weight:550;color:var(--o-muted)}
.o-eta{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--o-muted)}
.o-eta b{font-size:20px;font-weight:700;color:var(--o-ink);letter-spacing:-.02em}
.o-hero-car{position:absolute;inset:0 0 64px 32%;z-index:1}
.o-hero-car .car-image{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:24px 18px 0;object-fit:contain}
.o-hero-car .vehicle3d{overflow:hidden}
.o-hero-car .vehicle3d .v3d-fallback{display:block;width:100%;height:100%;object-fit:contain;visibility:hidden}
/* The 3D model loads straight away; the image appears only when 3D cannot run (no model, no WebGL, load error). */
.o-hero-car .vehicle3d.v3d-failed .v3d-fallback{visibility:visible}
.o-hero-car .vehicle3d .v3d-stage{position:absolute;inset:0;pointer-events:auto}
.o-hero-car .vehicle3d .v3d-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:9px;font-size:12.5px;font-weight:500;color:var(--o-muted);pointer-events:none;opacity:0;animation:v3dLoadIn .25s ease .3s forwards}
.o-hero-car .vehicle3d .v3d-loading i{width:14px;height:14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--o-muted) 30%,transparent);border-top-color:var(--o-muted);box-sizing:border-box;animation:v3dSpin .9s linear infinite}
.o-hero-car .vehicle3d.v3d-ready .v3d-loading,.o-hero-car .vehicle3d.v3d-failed .v3d-loading{display:none}
@keyframes v3dLoadIn{to{opacity:1}}
@keyframes v3dSpin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.o-hero-car .vehicle3d .v3d-loading{animation:none;opacity:1}.o-hero-car .vehicle3d .v3d-loading i{animation:none}}
.o-hero-car svg.car-image,.o-hero-car .v3d-fallback{filter:drop-shadow(0 26px 22px rgba(0,0,0,.35))}
.o-st-offline .o-hero-car{filter:grayscale(.9);opacity:.6}
.o-cond{font-weight:550;position:relative;z-index:3;grid-column:1/-1;grid-row:2;display:flex;align-items:center;gap:22px;flex-wrap:wrap;padding:14px 18px 14px 34px;border-top:1px solid var(--o-line);background:color-mix(in srgb,var(--o-surface) 72%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font-size:13px;color:var(--o-muted)}
.o-cond b{color:var(--o-ink);font-weight:650;font-variant-numeric:tabular-nums}
.o-cond .aux-battery b::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;margin:0 5px 1px 4px;background:var(--o-faint)}
.o-cond .aux-battery b[data-aux="none"]::before{display:none}
.o-cond .aux-battery b[data-aux="ok"]::before{background:var(--o-green)}
.o-cond .aux-battery b[data-aux="caution"]{color:var(--o-amber)}.o-cond .aux-battery b[data-aux="caution"]::before{background:var(--o-amber)}
.o-cond .aux-battery b[data-aux="warn"]{color:var(--o-red)}.o-cond .aux-battery b[data-aux="warn"]::before{background:var(--o-red)}
.o-cond .aux-age{margin-left:4px;color:var(--o-faint)}
.o-cond .aux-sib{display:inline-flex;gap:6px}
.mini-condition-camera-btn{margin-left:auto;display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border:0;border-radius:10px;background:linear-gradient(135deg,#1260e8 0%,#0c43ad 100%);color:#fff;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 8px 20px rgba(18,96,232,.35)}
.mini-condition-camera-btn:hover{filter:brightness(1.08)}
.mini-condition-camera-disabled{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--o-faint);cursor:not-allowed}
.o-media{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.o-tile{position:relative;display:flex;flex-direction:column;padding:0;border:1px solid var(--o-line);border-radius:var(--o-r);background:var(--o-surface);overflow:hidden;cursor:pointer;text-align:left;transition:border-color .15s,transform .15s}
.o-tile:hover{border-color:var(--o-line-2);transform:translateY(-1px)}
.o-tile .mini-map{height:170px;width:100%;pointer-events:none;background:var(--o-surface-2)}
.o-tile-cap{display:flex;flex-direction:column;gap:4px;padding:14px 18px 16px}
.o-tile-cap b{font-size:16px;font-weight:650;letter-spacing:-.01em}
.o-tile-cap small{font-size:12px;color:var(--o-muted)}
.o-go{position:absolute;right:16px;bottom:16px;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:1px solid var(--o-line-2);color:var(--o-ink)}

/* ---------- trips ---------- */
.o-trips-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px;margin-top:16px;align-items:start}
.o-mapcard{position:relative;border:1px solid var(--o-line);border-radius:var(--o-r);background:var(--o-surface);padding:14px;min-width:0}
.o-map-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:4px 6px 12px}
.o-map-cap{padding:12px 6px 2px;font-size:12px;line-height:1.6;color:var(--o-muted)}
.o-map-cap .sub{font-size:12px;color:var(--o-muted)}
.legend{display:flex;align-items:center;gap:10px;font-size:11.5px;color:var(--o-muted);margin-bottom:6px}
.legend .gradient{flex:1;max-width:220px;height:5px;border-radius:999px;background:linear-gradient(90deg,#2f7bff,#1fcf78,#ffad1f,#ff4d4f)}
.legend-dot{display:inline-block;width:10px;height:10px;border-radius:50%;vertical-align:-1px;margin:0 3px 0 6px;border:2px solid #fff;box-shadow:0 0 0 1px var(--o-line-2)}
.legend-dot.start{background:var(--o-green)}.legend-dot.end{background:#ff7a1a}
.legend-dot.both{background:var(--o-green);position:relative}.legend-dot.both::after{content:"";position:absolute;inset:2px;border-radius:50%;background:#ff7a1a}
.o-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:0 -4px 18px}
.o-day{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 0 9px;border:0;border-radius:12px;background:none;cursor:pointer;color:var(--o-muted);font-variant-numeric:tabular-nums;transition:background .15s,color .15s}
.o-day small{font-size:11px;font-weight:600}
.o-day b{font-size:20px;font-weight:650;color:var(--o-ink);letter-spacing:-.02em}
.o-day span{font-size:10.5px}
.o-day em{position:absolute;top:3px;right:6px;width:5px;height:5px;border-radius:50%;background:var(--o-accent);font-size:0}
@media (hover:hover){.o-day:hover:not([aria-pressed="true"]){background:var(--o-surface-2)}}
.o-day[aria-pressed="true"]{background:var(--o-ink);color:var(--o-bg)}
.o-day[aria-pressed="true"] b{color:var(--o-bg)}
.o-day[aria-pressed="true"] em{background:var(--o-bg)}
.o-tl{margin-bottom:16px}
.o-tl-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.o-tl-head strong{font-size:14px;font-weight:650}
.o-tl-head small{display:block;font-size:11px;color:var(--o-muted);margin-top:2px}
.o-toggle{padding:6px 11px;border-radius:999px;border:1px solid var(--o-line-2);background:none;font-size:11.5px;font-weight:650;color:var(--o-ink);cursor:pointer;white-space:nowrap}
.o-toggle.off{color:var(--o-muted)}
.o-tl-rail{position:relative;height:26px;border-radius:8px;background:repeating-linear-gradient(90deg,var(--o-line) 0 1px,transparent 1px calc(100%/24)),var(--o-surface-2)}
.o-tl-rail .timeline-trip-segment{position:absolute;top:5px;bottom:5px;min-width:4px;border-radius:4px;background:var(--o-accent);opacity:.75;cursor:pointer;transition:opacity .15s}
.o-tl-rail .timeline-trip-segment:hover,.o-tl-rail .timeline-trip-segment.selected{opacity:1;box-shadow:0 0 0 2px var(--o-bg),0 0 0 3.5px var(--o-accent)}
.o-tl-scale{display:flex;justify-content:space-between;margin-top:6px;font-size:10.5px;color:var(--o-faint);font-variant-numeric:tabular-nums}
.o-list{display:flex;flex-direction:column}
.o-row{display:grid;grid-template-columns:1fr auto;gap:6px 14px;padding:14px 10px;border-top:1px solid var(--o-line);border-radius:12px;cursor:pointer;transition:background .15s}
.o-row:first-child{border-top-color:transparent}
.o-row:hover{background:var(--o-surface-2)}
.o-row.selected{background:color-mix(in srgb,var(--o-accent) 12%,transparent);border-top-color:transparent}
.o-row.selected+.o-row{border-top-color:transparent}
.o-row-time{display:flex;align-items:baseline;gap:8px}
.o-row-time b{font-size:15px;font-weight:650;font-variant-numeric:tabular-nums}
.o-row-time span{font-size:12px;color:var(--o-muted)}
.o-row-dist{font-size:22px;font-weight:650;letter-spacing:-.03em;text-align:right;font-variant-numeric:tabular-nums}
.o-row-dist small{font-size:12px;font-weight:600;color:var(--o-muted);margin-left:2px}
.o-row-meta{grid-column:1/-1;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
.o-socbar{position:relative;width:72px;height:5px;border-radius:999px;background:var(--o-line-2);overflow:hidden}
.o-socbar i{position:absolute;top:0;bottom:0;left:var(--a);width:calc(var(--b) - var(--a));background:var(--o-accent);border-radius:inherit}
.o-socbar.gain i{background:var(--o-green)}
.o-missing{color:var(--o-red)}
.o-eff{color:var(--o-ink);font-weight:600}
.o-badge{padding:2px 8px;border-radius:999px;font-size:11px;font-weight:650;background:var(--o-surface-2);border:1px solid var(--o-line);color:var(--o-muted)}
.o-trips .o-list.is-clamped{overflow:hidden;-webkit-mask-image:linear-gradient(180deg,#000 calc(100% - 96px),transparent);mask-image:linear-gradient(180deg,#000 calc(100% - 96px),transparent)}
.o-more{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:6px;padding:10px 14px;border:0;border-radius:12px;background:color-mix(in srgb,var(--o-ink) 6%,transparent);color:var(--o-ink);font:inherit;font-size:13px;font-weight:650;cursor:pointer;transition:background .15s}
.o-more:hover{background:color-mix(in srgb,var(--o-ink) 10%,transparent)}
.o-more[hidden]{display:none}
/* Collapsed: the expand pill sits inside the fade, over the last visible rows. */
.o-more[aria-expanded="false"]{position:relative;z-index:2;width:max-content;margin:-48px auto 12px;padding:8px 16px;border-radius:999px;background:color-mix(in srgb,var(--o-surface) 88%,var(--o-ink) 12%);box-shadow:0 6px 18px rgba(0,0,0,.18)}
.o-more[aria-expanded="false"]:hover{background:color-mix(in srgb,var(--o-surface) 82%,var(--o-ink) 18%)}
.o-more svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.o-trips-grid:has(.o-list.is-open){align-items:stretch}
.o-trips-grid:has(.o-list.is-open)>.o-mapcard{display:flex;flex-direction:column}
.o-trips-grid:has(.o-list.is-open)>.o-mapcard>.map{flex:1 1 auto;height:auto;min-height:380px}
.o-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;font-size:12px;color:var(--o-muted)}
.o-pager button{display:inline-flex;align-items:center;gap:4px;padding:7px 11px;border-radius:10px;border:1px solid var(--o-line);background:none;color:var(--o-ink);font-size:12px;cursor:pointer}
.o-pager button:disabled{opacity:.35;cursor:default}
.o-pager svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2}

/* ---------- location ---------- */
.o-loc{position:relative;border:1px solid var(--o-line);border-radius:28px;overflow:hidden;background:var(--o-surface)}
.o-loc .map{height:520px;border-radius:0}
.o-loc-over{position:absolute;right:18px;top:18px;z-index:500;display:flex;flex-direction:column;gap:6px;max-width:min(78%,420px);padding:16px 18px;border-radius:18px;background:color-mix(in srgb,var(--o-surface) 84%,transparent);border:1px solid var(--o-line);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);pointer-events:none}
.o-loc-over h2{margin:0;font-size:22px;font-weight:700;letter-spacing:-.02em}
.o-loc-over p{margin:0;font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
.o-chip{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;font-size:12px;font-weight:650;color:var(--o-accent)}
.o-chip i{width:7px;height:7px;border-radius:50%;background:currentColor}
.o-chip.drive{color:var(--o-green)}.o-chip.drive i{animation:oDot 1.2s infinite}
.o-loc-foot{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:16px 22px;border-top:1px solid var(--o-line)}
.o-loc-foot b{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.o-loc-foot span{font-size:12px;color:var(--o-muted)}
.o-loc+.o-strip{margin-top:16px}
.o-map-hint{position:absolute;inset:0;z-index:1000;display:grid;place-items:center;padding:24px;background:rgba(0,0,0,.45);color:#fff;font-size:15px;font-weight:650;text-align:center;opacity:0;pointer-events:none;transition:opacity .2s}
.o-map-hint.show{opacity:1}
.o-loc-over h2.o-loc-addr{font-size:19px;line-height:1.3;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;word-break:keep-all;overflow-wrap:anywhere}
.o-memo{position:relative;display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;margin-top:4px;padding:12px 12px 12px 14px;border:0;border-radius:18px;background:color-mix(in srgb,var(--o-ink) 5%,transparent);color:var(--o-ink);font:inherit;text-align:left}
.o-memo svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.o-memo-ph{flex:none;width:56px;height:56px;padding:0;border:0;border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--o-ink) 8%,transparent);cursor:zoom-in}
.o-memo-ph img{width:100%;height:100%;object-fit:cover;display:block}
.o-memo-body{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}
.o-memo-body small{font-size:12px;font-weight:550;color:var(--o-muted);font-variant-numeric:tabular-nums}
.o-memo-body b{font-size:15px;font-weight:650}
.o-memo-text{margin:0;font-size:16px;font-weight:650;line-height:1.38;letter-spacing:-.01em;white-space:pre-line;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.o-memo-text.muted{color:var(--o-muted);font-weight:550}
.o-memo-acts{flex:none;display:flex;gap:6px}
.o-memo-acts button{height:32px;padding:0 14px;border:0;border-radius:10px;background:color-mix(in srgb,var(--o-ink) 8%,transparent);color:var(--o-ink);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;transition:background .15s}
.o-memo-acts button:hover{background:color-mix(in srgb,var(--o-ink) 13%,transparent)}
.o-memo-acts [data-memo-delete]{color:#ef4444}
.o-memo-acts button:disabled{opacity:.5}
.o-memo-new{cursor:pointer;transition:background .15s}
.o-memo-new:hover{background:color-mix(in srgb,var(--o-ink) 8%,transparent)}
.o-memo-ic{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--o-accent) 14%,transparent);color:var(--o-accent)}
.o-memo-pill{display:inline-flex;align-items:center;gap:6px;max-width:220px;height:32px;padding:0 12px 0 10px;border:0;border-radius:999px;background:color-mix(in srgb,var(--o-ink) 7%,transparent);color:var(--o-ink);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.o-memo-pill.has{background:color-mix(in srgb,var(--o-amber,#f59e0b) 16%,transparent);color:var(--o-ink)}
.o-memo-pill svg{width:15px;height:15px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.o-memo-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- charge ---------- */
.o-split{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:14px;margin:14px 4px 18px;font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
.o-split b{color:var(--o-ink);font-weight:650}
.o-splitbar{display:flex;height:8px;border-radius:999px;overflow:hidden;background:var(--o-line-2)}
.o-splitbar i{background:var(--o-accent)}
.o-splitbar i.fast{background:var(--o-amber)}
.o-charge-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px;align-items:start}
.battery-history{border:1px solid var(--o-line);border-radius:var(--o-r);background:var(--o-surface);padding:20px;min-width:0}
.battery-history>h2,.battery-history-heading h2{margin:0;font-size:17px;font-weight:700;letter-spacing:-.015em}
.battery-history-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}
.battery-page-controls{display:flex;gap:6px}
.battery-page-controls button{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;border:1px solid var(--o-line);background:none;cursor:pointer;color:var(--o-ink)}
.battery-page-controls button:disabled{opacity:.3;cursor:default}
.battery-page-controls svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2}
.usage-total{display:flex;align-items:baseline;justify-content:space-between;margin:16px 0 8px}
.usage-total strong{display:flex;align-items:baseline;gap:8px;font-size:50px;font-weight:650;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums}
.usage-total .usage-caption{font-size:13px;font-weight:600;letter-spacing:0;color:var(--o-muted)}
.usage-total>span{font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
.history-plot{position:relative;display:grid;grid-template-columns:1fr auto;gap:8px;height:170px;margin-top:6px}
.week-bars{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;height:100%}
.week-bars button{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%;padding:0;border:0;background:none;cursor:pointer;color:var(--o-muted)}
.week-bars button i{display:block;width:100%;max-width:26px;min-height:3px;border-radius:7px 7px 3px 3px;background:var(--o-line-2);transition:background .15s}
.week-bars button[aria-pressed="true"] i{background:linear-gradient(180deg,var(--bar-end),var(--bar))}
.week-bars button[aria-pressed="true"]{color:var(--o-ink)}
.week-bars button span{display:flex;flex-direction:column;align-items:center;font-size:11.5px;font-weight:650}
.week-bars button span small{font-size:10px;font-weight:500;color:var(--o-faint);font-variant-numeric:tabular-nums}
.axis{display:flex;flex-direction:column;justify-content:space-between;padding-bottom:34px;font-size:10px;color:var(--o-faint);font-variant-numeric:tabular-nums}
.chart-key{margin:10px 0 0;font-size:11px;color:var(--o-faint)}
.hours{position:relative;display:flex;gap:2px;align-items:stretch;height:100%;border-bottom:1px solid var(--o-line-2);background:repeating-linear-gradient(to top,transparent 0 calc(50% - 1px),var(--o-line) calc(50% - 1px) 50%)}
.hours.quarter-hour{gap:.5px}
.hour{position:relative;flex:1;min-width:0;display:flex;align-items:flex-end}
.hour i{width:100%}
.hour em,.hours .charge-run-wrap>em{position:absolute;top:-11px;left:50%;transform:translateX(-50%);width:18px;height:23px;z-index:2;line-height:0;pointer-events:none}
.hour em svg,.hours .charge-run-wrap>em svg{display:block;width:100%;height:100%}
.hours .charge-run-wrap{--wrap-gap:2px;position:relative;display:flex;flex:var(--span) calc((var(--span) - 1)*var(--wrap-gap));gap:var(--wrap-gap);min-width:0;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--o-green) 16%,transparent)}
.hours .charge-run-wrap .hour{flex:1;height:100%}
.hours .charge-run-wrap:before{content:"";position:absolute;top:0;left:0;right:0;height:3px;border-radius:999px;background:var(--o-green);pointer-events:none}
.battery-chart-heading{margin:26px 0 10px;padding-top:18px;border-top:1px solid var(--o-line)}
.battery-chart-heading h3{margin:0;font-size:14px;font-weight:700}
.history-plot:has(.hours){height:140px}
.history-plot:has(.hours) .axis{padding-bottom:0}
.hours.hours-line-mode{height:100%}
.hours-label{display:flex;justify-content:space-between;padding-right:34px;margin-top:8px;font-size:10.5px;color:var(--o-faint);font-variant-numeric:tabular-nums}
.chart-key.line-legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:11px;color:var(--o-muted)}
.line-key{display:inline-flex;align-items:center;gap:5px}
.line-key i{display:inline-block;width:14px;height:3px;border-radius:2px;background:var(--o-faint)}
.line-key.charge i{background:#1fcf78}.line-key.drive i{background:#2f7bff}.line-key.park i{background:var(--o-muted)}.line-key.low i{background:#ffad1f}.line-key.crit i{background:#ff4d4f}
.usage-stats{display:grid;grid-template-columns:1fr 1fr;margin-top:16px;border:1px solid var(--o-line);border-radius:var(--o-r-sm);overflow:hidden;font-size:12px;color:var(--o-muted)}
.usage-stats>div{padding:14px 16px}
.usage-stats>div+div{border-left:1px solid var(--o-line)}
.usage-stats strong{display:block;margin-top:6px;font-size:22px;font-weight:650;letter-spacing:-.02em;color:var(--o-ink);font-variant-numeric:tabular-nums}
.o-charges .o-days{margin-bottom:14px}
.o-charge-row{position:relative;display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:14px 8px;border-top:1px solid var(--o-line);border-radius:12px}
.o-charge-row:first-child{border-top-color:transparent}
.o-charge-row:focus-visible{outline:2px solid var(--o-accent)}
.o-cicon{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;background:color-mix(in srgb,var(--o-accent) 14%,transparent);color:var(--o-accent)}
.o-cicon.fast{background:color-mix(in srgb,var(--o-accent) 14%,transparent);color:var(--o-accent)}
.o-cicon svg{width:18px;height:18px}
.o-cmain{min-width:0}
.o-cmain b{display:block;font-size:14px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.o-cmeta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:4px;font-size:12px;color:var(--o-muted);font-variant-numeric:tabular-nums}
.o-speed{font-weight:700;color:var(--o-accent)}.o-speed.fast{color:var(--o-accent)}
.o-cval{display:flex;flex-direction:column;align-items:flex-end;gap:3px;text-align:right;font-variant-numeric:tabular-nums}
.o-cval strong{font-size:18px;font-weight:650;letter-spacing:-.02em;white-space:nowrap}
.o-cval strong small{font-size:11px;font-weight:600;color:var(--o-muted)}
.o-cval>span{font-size:11px;color:var(--o-muted)}
.o-cact{display:flex;align-items:center;gap:6px;margin-bottom:4px}
.charge-payment-pill{padding:5px 10px;border-radius:999px;border:1px solid var(--o-line-2);background:none;font-size:11.5px;font-weight:650;color:var(--o-ink);cursor:pointer}
.charge-payment-pill.needs-input{border-color:transparent;background:var(--o-accent);color:#fff}
.charge-menu{position:relative}
.charge-menu summary{list-style:none;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;color:var(--o-muted);cursor:pointer}
.charge-menu summary::-webkit-details-marker{display:none}
.charge-menu summary:hover,.charge-menu[open] summary{background:var(--o-surface-2);color:var(--o-ink)}
.charge-menu button{position:absolute;right:0;top:32px;z-index:30;padding:8px 14px;border-radius:10px;border:1px solid var(--o-line-2);background:var(--o-surface);color:var(--o-red);font-size:12px;font-weight:650;cursor:pointer;white-space:nowrap;box-shadow:0 10px 24px rgba(0,0,0,.2)}
.charge-delete-action{display:none}
.charge-delete-action:not([hidden]){display:inline-flex;position:absolute;right:8px;top:8px;padding:6px 12px;border-radius:10px;border:0;background:var(--o-red);color:#fff;font-size:12px;font-weight:700}

/* ---------- sub-modules re-themed (logic untouched) ---------- */
.assist{margin-top:16px;border:1px solid var(--o-line)!important;border-radius:var(--o-r)!important;background:var(--o-surface)!important;box-shadow:none!important}
.nvr-shell,.nvr-monitor-card{--nv-panel:var(--o-surface);--nv-raised:var(--o-surface-2);--nv-hover:var(--o-line-2);--nv-sunk:var(--o-bg);--nv-accent:var(--o-accent);--ink:var(--o-ink);--muted:var(--o-muted);--line:var(--o-line)}
:host([data-theme="light"]) .nvr-shell,:host([data-theme="light"]) .nvr-monitor-card{--nv-panel:var(--o-surface);--nv-raised:var(--o-surface-2);--nv-hover:#e9ecf0;--nv-sunk:#e7eaee;--nv-accent:var(--o-soc-a)}
.nvr-shell{border-radius:var(--o-r)!important;border-color:var(--o-line)!important}

/* ---------- responsive ---------- */
@container (max-width:900px){
  .o-hero{grid-template-columns:1fr;grid-template-rows:auto 280px auto;min-height:0}
  .o-hero-info{padding:26px 24px 0}
  .o-hero-car{position:relative;inset:auto;grid-row:2}
  .o-cond{grid-row:3;padding:14px 18px 14px 24px}
  .o-trips-grid,.o-charge-grid{grid-template-columns:minmax(0,1fr)}
  .o-loc .map{height:420px}
}
@container (max-width:640px){
  .o-soc b{font-size:92px}
  .o-top{padding:18px 18px 0}
  .o-id{gap:10px}.o-id h1{font-size:20px}
  .o-conn span{display:none}
  .o-tabs{gap:20px;padding:0 18px}
  .o-tabs button{font-size:14px;padding:13px 0 14px}
  .o-main{padding:18px 16px 22px}
  .o-soc b{font-size:96px}.o-soc span{font-size:24px}
  .o-hero{grid-template-rows:auto 230px auto;border-radius:22px}
  .o-hero-info{padding:22px 20px 0;gap:10px}
  .o-cond{gap:12px 16px;padding:12px 14px 12px 20px}
  .o-strip{grid-template-columns:repeat(2,minmax(0,1fr))}
  .o-cell{padding:15px 16px}
  .o-cell:nth-child(3){border-left:0}
  .o-cell:nth-child(n+3){border-top:1px solid var(--o-line)}
  .o-cell strong{font-size:24px}
  .o-media{grid-template-columns:1fr 1fr;gap:10px}
  .o-tile .mini-map{height:120px}
  .o-tile-cap{padding:12px 14px 14px}
  .o-tile-cap b{font-size:14px}
  .o-go{display:none}
  .map{height:300px}
  .o-loc .map{height:360px}
  .o-loc-over{right:12px;top:12px;padding:12px 14px}
  .o-loc-over h2{font-size:18px}
  .o-panel,.battery-history{padding:16px}
  .o-day b{font-size:17px}
  .o-foot{flex-direction:column;align-items:flex-start}
}

.o-tabs button ha-icon{display:none}
/* mobile: thumb-reach floating tab bar at the bottom of the screen */
@container (max-width:640px){
  /* HA pads the view by the home-indicator height; the card's own background fills that strip */
  ha-card.ov3{display:flex;flex-direction:column;padding-bottom:var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px));margin-bottom:calc(-1 * var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))}
  .o-main{order:2;padding-bottom:22px}
  .o-tabs{order:3;position:sticky;top:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:60;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;
    margin:0 10px 10px;padding:6px;border:1px solid var(--o-line-2);border-radius:22px;overflow:visible;
    background:color-mix(in srgb,var(--o-surface) 88%,transparent);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);
    box-shadow:0 12px 30px rgba(0,0,0,.28)}
  :host([data-loading="true"]) .o-tabs::before{display:none}
  .o-tabs button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:54px;padding:6px 2px;border-radius:16px;font-size:11.5px;font-weight:700;color:var(--o-muted);-webkit-tap-highlight-color:transparent}
  .o-tabs button ha-icon{display:inline-flex;--mdc-icon-size:23px;width:23px;height:23px}
  .o-tabs button span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
  .o-tabs button.active{color:var(--o-ink);background:var(--o-surface-2)}
  .o-tabs button.active ha-icon{color:var(--o-accent)}
  .o-tabs button.active::after{display:none}
  .o-tabs button:active{transform:scale(.96)}
  .o-top{padding-bottom:4px}
}

/* three-cell strip (location tab after removing outside temperature) */
.o-strip-3{grid-template-columns:repeat(3,minmax(0,1fr))}
@container (max-width:640px){
  .o-strip-3 .o-cell:first-child{grid-column:1/-1}
  .o-strip-3 .o-cell:nth-child(2){border-left:0;border-top:1px solid var(--o-line)}
  .o-strip-3 .o-cell:nth-child(3){border-left:1px solid var(--o-line)}
}

/* soften the 3D stage edges so a zoomed-in model fades out instead of being cut by the box */
.o-hero-car .vehicle3d,.o-hero-car img.car-image,.o-hero-car svg.car-image{
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 4%,#000 96%,transparent 100%),linear-gradient(180deg,transparent 0,#000 3%,#000 97%,transparent 100%);
  -webkit-mask-composite:source-in;
  mask-image:linear-gradient(90deg,transparent 0,#000 4%,#000 96%,transparent 100%),linear-gradient(180deg,transparent 0,#000 3%,#000 97%,transparent 100%);
  mask-composite:intersect}
.o-cond-bottom{grid-row:auto;grid-column:auto}

/* Kakao REST key (parking address) inside the settings popover */
.kakao-control{display:flex;flex-direction:column;gap:6px;padding-top:12px;margin-top:4px;border-top:1px solid var(--o-line)}
.kc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;font-weight:600;color:var(--o-ink)}
.kc-state{font-style:normal;font-size:11.5px;font-weight:650;padding:2px 8px;border-radius:999px;background:var(--o-surface-2);color:var(--o-muted)}
.kc-state[data-on="1"]{background:color-mix(in srgb,var(--o-green) 16%,transparent);color:var(--o-green)}
.kc-help{margin:0;font-size:11.5px;line-height:1.45;color:var(--o-muted)}
.kc-row{display:flex;gap:6px}
.kc-row input{flex:1;min-width:0;height:34px;padding:0 10px;border:1px solid var(--o-line-2);border-radius:10px;background:var(--o-surface-2);color:var(--o-ink);font:inherit;font-size:12.5px}
.kc-row input:focus{outline:2px solid var(--o-accent);outline-offset:0;border-color:transparent}
.kc-save{height:34px;padding:0 14px;border:0;border-radius:10px;background:var(--o-accent);color:#fff;font:inherit;font-size:12.5px;font-weight:650;cursor:pointer}
.kc-clear{align-self:flex-start;padding:0;border:0;background:none;color:var(--o-muted);font:inherit;font-size:11.5px;text-decoration:underline;cursor:pointer}
.kc-msg{margin:0;min-height:1em;font-size:11.5px;color:var(--o-muted)}
.est-line{stroke:#cbd5e1}.est-case{stroke:#0c0e10}
:host([data-theme="light"]) .est-line{stroke:#475569}:host([data-theme="light"]) .est-case{stroke:#fff}
.pin-dot.start.est{background:#fff;border-color:#10b981}
.est-note{display:inline-flex;gap:5px;align-items:center;white-space:nowrap;vertical-align:middle}
.est-key{flex:none;width:18px;height:8px}.est-key path{fill:none;stroke:#cbd5e1;stroke-width:3;stroke-linecap:round;stroke-dasharray:.1 6}
:host([data-theme="light"]) .est-key path{stroke:#475569}
`;
