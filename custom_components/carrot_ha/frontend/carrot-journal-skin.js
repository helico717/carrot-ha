// 차계부 겉모습: 색 이름, 모양, 움직임과 공통 조작 부품(선택 목록·달력·시각·확인창·설명 풍선).
// 화면 구성과 기능은 carrot-vehicle-journal.js가 맡고, 이 파일은 보이는 방식만 정한다.
const EASE='cubic-bezier(.2,1,.3,1)',POP='cubic-bezier(.3,1.4,.5,1)';
export const journalSkin=String.raw`
/* ===== 색 ===== */
:host{color-scheme:dark;--j-bg:#0a0a0b;--j-surface:#141518;--j-raised:#212328;--j-border:#2c2f35;--j-ink:#f3f4f6;--j-sub:#9aa0aa;--j-accent:#3d84ff;--j-on:#fff;--j-good:#27c97c;--j-red:#ff6a66;--j-amber:#f0a31c;--j-gold:#f5b53d;--j-tuning:#a070f0;--j-sky:#2aa3d6;--j-hero:#1246c8;--j-veil:rgba(0,0,0,.62);--sh:.7;
  --j-text:var(--j-ink);--j-line:var(--j-border);--j-mint:var(--j-accent);--j-blue:var(--j-accent);--muted:var(--j-sub);--j-red-bg:color-mix(in srgb,var(--j-red) 15%,transparent);--j-blue-bg:color-mix(in srgb,var(--j-accent) 14%,transparent);
  --cat-charging:#1fb870;--cat-refueling:#1fb870;--cat-maintenance:#d98a00;--cat-washing:#2aa3d6;--cat-tuning:#a070f0;--cat-other:#7f8894;--cat-trip:#3d84ff;--cat-accident:#ff6a66;
  --e:cubic-bezier(.2,1,.3,1);--p:cubic-bezier(.3,1.4,.5,1);--map:invert(1) hue-rotate(180deg) saturate(.45) brightness(.9) contrast(.86);
  font:15px/1.6 Pretendard,"Noto Sans KR",Inter,system-ui,sans-serif;letter-spacing:-.01em;-webkit-font-smoothing:antialiased}
:host([data-theme="light"]){color-scheme:light;--j-bg:#f3f3f1;--j-surface:#fff;--j-raised:#eeeff0;--j-border:#dfe1e4;--j-ink:#101114;--j-sub:#636973;--j-accent:#1f6bf0;--j-good:#0b8a4f;--j-red:#d63a36;--j-amber:#a86a00;--j-gold:#b77900;--j-tuning:#8a55e0;--j-sky:#1c8fc4;--j-veil:rgba(20,22,28,.42);--sh:.22;
  --cat-charging:#0f9d5c;--cat-refueling:#0f9d5c;--cat-maintenance:#c97f00;--cat-washing:#1c8fc4;--cat-tuning:#8a55e0;--cat-other:#6f7782;--cat-trip:#1f6bf0;--cat-accident:#d63a36;--map:saturate(.75) contrast(.98)}
.shell{background:transparent;border-radius:0;padding:18px 36px 56px;max-width:1480px;color:var(--j-ink);position:relative}
*{scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--j-ink) 22%,transparent) transparent}
::selection{background:color-mix(in srgb,var(--j-accent) 32%,transparent)}
.j-ico,.ico-s{fill:none;stroke:currentColor}

/* ===== 버튼 ===== */
button{background:color-mix(in srgb,var(--j-ink) 7%,transparent);border:0;border-radius:999px;padding:9px 17px;min-height:40px;font-weight:600;transition:background-color .2s,color .2s,opacity .2s,transform .25s var(--p);-webkit-tap-highlight-color:transparent}
@media(hover:hover){button:not(:disabled):hover{background:color-mix(in srgb,var(--j-ink) 12%,transparent)}}
button:not(:disabled):active{transform:scale(.965)}
button:disabled{opacity:.4;cursor:default}
:is(button,input,select,textarea,summary,a,[tabindex]):focus-visible{outline:2px solid var(--j-accent)!important;outline-offset:2px}
.btn-record-primary,.btn-recent-record,#vehicleManageDialog .btn-mint,.backup-guide-btn,.tariff-primary,.tariff-default-save,#recordDialog #save,#recordDialog #locSheetDone{background:var(--j-accent)!important;color:var(--j-on)!important;border:0!important;border-radius:999px!important;font-weight:650!important;box-shadow:none!important}
@media(hover:hover){:is(.btn-record-primary,.btn-recent-record,#vehicleManageDialog .btn-mint,.backup-guide-btn,.tariff-primary,.tariff-default-save,#recordDialog #save,#recordDialog #locSheetDone):not(:disabled):hover{background:color-mix(in srgb,var(--j-accent) 86%,var(--j-ink))!important;filter:none;transform:none}}
.btn-record-primary{min-height:42px;font-size:15px;padding:9px 20px 9px 16px;gap:7px}.btn-record-primary .j-ico{width:18px;height:18px;stroke-width:2.4}
.btn-recent-record{min-height:34px;font-size:13.5px;padding:6px 14px 6px 11px;gap:4px}
.vehicle-delete,.btn-record-purge,.btn-loc-remove{color:var(--j-red)!important;background:var(--j-red-bg)!important;border:0!important;border-radius:999px!important}

/* ===== 입력칸 ===== */
input,select,textarea,.jx-pick{background:var(--j-raised);border:1.5px solid transparent;border-radius:14px;padding:11px 14px;min-height:46px;font-size:15px;font-weight:500;color:var(--j-ink);transition:border-color .2s,background-color .2s}
input::placeholder,textarea::placeholder{color:color-mix(in srgb,var(--j-sub) 70%,transparent)}
:is(input,select,textarea):focus,:is(input,select,textarea):focus-visible{outline:0!important;border-color:var(--j-accent)!important;background:color-mix(in srgb,var(--j-accent) 7%,var(--j-surface));box-shadow:none!important}
input[type=number]{appearance:textfield;-moz-appearance:textfield}input::-webkit-outer-spin-button,input::-webkit-inner-spin-button{appearance:none;margin:0}
input[type=checkbox]:not(.j-switch input):not(.con-tag-chip input){appearance:none;-webkit-appearance:none;width:22px;height:22px;min-height:22px;padding:0;margin:0;flex:none;border:0;border-radius:8px;background:color-mix(in srgb,var(--j-ink) 13%,transparent);display:inline-grid;place-items:center;cursor:pointer;transition:background-color .2s,transform .25s var(--p)}
input[type=checkbox]:not(.j-switch input):not(.con-tag-chip input)::after{content:"";width:11px;height:6px;border:solid #fff;border-width:0 0 2.4px 2.4px;transform:translateY(-1px) rotate(-45deg) scale(0);transition:transform .3s var(--p)}
input[type=checkbox]:not(.j-switch input):not(.con-tag-chip input):checked{background:var(--category-color,var(--j-accent))}
input[type=checkbox]:not(.j-switch input):not(.con-tag-chip input):checked::after{transform:translateY(-1px) rotate(-45deg) scale(1)}
input[type=radio]{appearance:none;-webkit-appearance:none;width:20px!important;height:20px;min-height:20px;padding:0;border-radius:50%;border:2px solid color-mix(in srgb,var(--j-ink) 28%,transparent);background:transparent;transition:border-width .25s var(--e),border-color .2s}
input[type=radio]:checked{border:6px solid var(--j-accent)}
input[type=range]{appearance:none;-webkit-appearance:none;background:transparent!important;border:0;padding:0;min-height:28px;height:28px;cursor:pointer}
input[type=range]::-webkit-slider-runnable-track{height:8px;border-radius:8px;background:linear-gradient(90deg,var(--j-accent) var(--f,50%),color-mix(in srgb,var(--j-ink) 12%,transparent) var(--f,50%))}
input[type=range]::-moz-range-track{height:8px;border-radius:8px;background:color-mix(in srgb,var(--j-ink) 12%,transparent)}input[type=range]::-moz-range-progress{height:8px;border-radius:8px;background:var(--j-accent)}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-9px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35),0 0 0 .5px rgba(0,0,0,.12);transition:transform .25s var(--p)}
input[type=range]:active::-webkit-slider-thumb{transform:scale(1.18)}
input[type=range]::-moz-range-thumb{width:26px;height:26px;border:0;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.j-switch{width:50px;height:30px}.j-slider{border:0;background:color-mix(in srgb,var(--j-ink) 16%,transparent);transition:background-color .25s}.j-slider::before{width:24px;height:24px;left:3px;top:3px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.28);transition:transform .35s var(--p)}.j-switch input:checked+.j-slider::before{transform:translateX(20px);background:#fff}

/* ===== 선택 부품(목록·달력·시각) ===== */
.jx-src{position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;min-width:0!important;padding:0!important;margin:0!important;border:0!important;opacity:0!important;pointer-events:none!important;clip-path:inset(50%)}
.jx-pick{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;text-align:left;cursor:pointer}
.jx-pick>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jx-pick>span.none{color:color-mix(in srgb,var(--j-sub) 80%,transparent)}
.jx-pick svg{width:18px;height:18px;flex:none;fill:none;stroke:var(--j-sub);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .3s var(--e)}
.jx-pick[aria-expanded=true]{border-color:var(--j-accent)}.jx-pick[aria-expanded=true] svg.ch{transform:rotate(180deg)}
.jx-pick:not(:disabled):active{transform:scale(.985)}
.jx-pop{position:fixed;inset:auto;margin:0;padding:8px;border:0;border-radius:22px;background:var(--j-surface);color:var(--j-ink);box-shadow:0 0 0 1px color-mix(in srgb,var(--j-ink) 8%,transparent),0 24px 60px rgba(0,0,0,calc(.75*var(--sh)));max-height:min(420px,70dvh);overflow:auto;overscroll-behavior:contain;box-sizing:border-box;font-size:15px;opacity:0;transform:translateY(-8px) scale(.97);transform-origin:var(--ox,50%) var(--oy,0);transition:opacity .16s,transform .32s var(--e),overlay .32s allow-discrete,display .32s allow-discrete}
.jx-pop:popover-open{opacity:1;transform:none}@starting-style{.jx-pop:popover-open{opacity:0;transform:translateY(-8px) scale(.97)}}
.jx-pop::backdrop{background:transparent}
.jx-opt{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 14px;border-radius:14px;background:transparent;text-align:left;font-weight:550;white-space:nowrap}
.jx-opt svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.jx-opt .ck{margin-left:auto;color:var(--j-accent);opacity:0}.jx-opt[aria-selected=true]{color:var(--j-accent)}.jx-opt[aria-selected=true] .ck{opacity:1}.jx-opt .fav{color:var(--j-gold);fill:var(--j-gold)}
.jx-opt.add{color:var(--j-accent);margin-top:4px}
.jx-cal{width:318px;padding:16px}.jx-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}.jx-head b{font-size:17px;font-weight:650;letter-spacing:-.02em}.jx-head button{width:38px;min-height:38px;padding:0;display:grid;place-items:center}.jx-head svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.jx-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;animation:jxSlide .36s var(--e)}.jx-grid.mo{grid-template-columns:repeat(3,1fr);gap:8px}.jx-grid small{font-size:12px;color:var(--j-sub);padding:4px 0 6px}
.jx-grid button{min-height:40px;padding:0;background:transparent;font-size:14.5px;font-weight:550;font-variant-numeric:tabular-nums}.jx-grid.mo button{min-height:52px;border-radius:16px;background:color-mix(in srgb,var(--j-ink) 5%,transparent)}
.jx-grid button.sel{background:var(--j-accent)!important;color:#fff}.jx-grid button.now:not(.sel){color:var(--j-accent);font-weight:700}.jx-grid button:disabled{opacity:.25}
.jx-foot{display:flex;gap:8px;margin-top:12px}.jx-foot button{flex:1}
.jx-time{width:248px;padding:14px}.jx-cols{display:grid;grid-template-columns:1fr 1fr;gap:8px;height:226px;position:relative}.jx-cols::before{content:"";position:absolute;left:0;right:0;top:91px;height:44px;border-radius:14px;background:color-mix(in srgb,var(--j-ink) 7%,transparent);pointer-events:none}
.jx-col{overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;padding:91px 0;mask-image:linear-gradient(transparent,#000 34%,#000 66%,transparent);-webkit-mask-image:linear-gradient(transparent,#000 34%,#000 66%,transparent)}.jx-col::-webkit-scrollbar{display:none}
.jx-col button{display:block;width:100%;min-height:44px;height:44px;scroll-snap-align:center;background:transparent;font-size:19px;font-variant-numeric:tabular-nums;color:var(--j-sub);padding:0}.jx-col button.sel{color:var(--j-ink);font-weight:700}
@keyframes jxSlide{from{opacity:0;transform:translateX(calc(var(--dir,0)*26px))}}
.jx-tip{position:fixed;inset:auto;margin:0;border:0;padding:8px 13px;border-radius:12px;background:var(--j-ink);color:var(--j-bg);font-size:13px;font-weight:600;max-width:260px;pointer-events:none;opacity:0;transform:translateY(4px);transition:opacity .15s,transform .25s var(--e);box-shadow:0 10px 26px rgba(0,0,0,.28);font-variant-numeric:tabular-nums}.jx-tip:popover-open{opacity:1;transform:none}.jx-tip.bad{background:var(--j-red);color:#fff;padding:3px 9px;border-radius:9px;font-size:12px}

/* ===== 창 ===== */
dialog{color:var(--j-ink);border:0!important;background:var(--j-surface);transition:opacity .2s,transform .4s var(--e),overlay .4s allow-discrete,display .4s allow-discrete;opacity:0;transform:translateY(26px) scale(.985)}
dialog[open]{opacity:1;transform:none}@starting-style{dialog[open]{opacity:0;transform:translateY(26px) scale(.985)}}
dialog::backdrop{background:var(--j-veil)!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important;opacity:0;transition:opacity .3s,overlay .4s allow-discrete,display .4s allow-discrete}dialog[open]::backdrop{opacity:1}@starting-style{dialog[open]::backdrop{opacity:0}}
#recordTypeDialog,#receiptSourceDialog,#vehicleDialog,#receiptWaitingDialog,#jxConfirm{border-radius:30px;padding:26px;box-shadow:0 40px 90px rgba(0,0,0,calc(.8*var(--sh)));background:var(--j-surface);backdrop-filter:none;-webkit-backdrop-filter:none}
dialog#recordDialog,#vehicleManageDialog,dialog#photoViewerDialog{border-radius:30px;box-shadow:0 40px 90px rgba(0,0,0,calc(.8*var(--sh)));background:var(--j-surface)}
dialog h2{font-size:21px!important;font-weight:700;letter-spacing:-.03em}
#closeVehicle,#closeVehicleManage,#closeRecordType,#closeReceiptSource,#closeLightbox,#recordDialog #close{width:40px;height:40px;min-height:40px!important;max-height:none;padding:0!important;border:0;border-radius:50%!important;font-size:0!important;display:grid;place-items:center;flex:none;position:relative;background:color-mix(in srgb,var(--j-ink) 7%,transparent)}
:is(#closeVehicle,#closeVehicleManage,#closeRecordType,#closeReceiptSource,#closeLightbox,#recordDialog #close)::before{content:"";position:absolute;inset:0;margin:auto;width:15px;height:15px;background:currentColor;clip-path:polygon(0 12%,12% 0,50% 38%,88% 0,100% 12%,62% 50%,100% 88%,88% 100%,50% 62%,12% 100%,0 88%,38% 50%)}
#jxConfirm{width:min(400px,calc(100vw - 32px));text-align:left}#jxConfirm p{margin:10px 0 24px;color:var(--j-sub);font-size:15px;line-height:1.6;white-space:pre-line}#jxConfirm .row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0}#jxConfirm button{min-height:50px;font-size:15.5px}#jxConfirm .yes{background:var(--j-accent);color:#fff}#jxConfirm.danger .yes{background:var(--j-red);color:#fff}

#jxConfirm h2{margin:0 0 20px;line-height:1.4}#jxConfirm h2:has(+p:not([hidden])){margin:0}
#vehicleForm .fields label{display:grid;gap:7px;align-content:start;margin:0}#vehicleForm .fields input{margin:0;width:100%;box-sizing:border-box}#vehicleForm #createVehicle{width:100%;min-height:52px;margin-top:18px;justify-content:center;font-size:16px;padding:0}#vehicleForm .vehicle-import-actions button{min-height:48px;border-radius:18px;line-height:1.4}
/* ===== 윗줄·탭 ===== */
.card-settings-top h2{font-size:22px;font-weight:700}
.mast{margin:0 0 6px}.title-controls-row{gap:10px}
.title-controls-row>.jx-pick{width:auto;max-width:280px;background:transparent;border:0;padding:4px 6px 4px 0;font-size:24px;font-weight:700;letter-spacing:-.035em;min-height:44px}.title-controls-row>.jx-pick:hover{background:transparent!important}
.btn-pin-default{width:38px;height:38px;border:0;border-radius:50%;background:transparent;color:var(--j-sub)}.btn-pin-default .j-ico{width:20px;height:20px}.btn-pin-default.active{background:transparent;color:var(--j-gold)}.btn-pin-default.active .j-ico{fill:currentColor}
.date-navigation{gap:2px;margin-left:6px;padding:4px;border-radius:999px;background:var(--j-surface)}.date-step,.date-current{border:0;background:transparent;height:36px;min-height:36px;border-radius:999px}.date-step{width:36px}.date-step .j-ico{width:18px;height:18px}.date-current{color:var(--j-accent);padding:6px 14px 6px 10px;font-weight:650}
.date-navigation .jx-pick{width:auto;min-height:36px;padding:0 10px;background:transparent;border:0;font-size:15px;font-weight:650;font-variant-numeric:tabular-nums}.date-navigation .jx-pick svg{display:none}
.period-segmented,#page2 .distance-choices,#recordDialog .tank-switch{background:var(--j-surface);border:0;border-radius:999px;padding:4px;gap:0;position:relative;isolation:isolate}
.period-tab-btn{background:transparent!important;border-radius:999px;color:var(--j-sub);font-size:14px;min-height:36px;padding:6px 16px}.period-tab-btn.active{background:transparent;color:var(--j-ink);box-shadow:none;font-weight:650}
.jx-ind{position:absolute!important;z-index:-1!important;left:0;top:0;border-radius:999px;background:color-mix(in srgb,var(--j-ink) 11%,transparent);transition:transform .45s var(--e),width .45s var(--e),height .2s;pointer-events:none}
.tabs{position:relative;isolation:isolate;display:inline-flex;width:auto;max-width:100%;background:transparent;padding:0;gap:2px;margin:10px 0 20px -14px;border-radius:999px;overflow:visible}.tabs button{flex:0 0 auto;border-radius:999px;font-size:15.5px;font-weight:600;min-height:42px;padding:8px 18px;color:var(--j-sub);background:transparent!important}.tabs button[aria-selected=true]{background:transparent;color:var(--j-ink);font-weight:600}
.tab-ico,.tab-add{display:none!important}
@media(max-width:600px){
  .shell{display:flex;flex-direction:column;min-height:var(--rest,100dvh);padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))!important}.shell>*{flex:none;min-width:0}.shell>section{padding-bottom:22px}
  .mast{display:flex!important;flex-flow:row wrap;align-items:center;gap:10px 4px!important;margin-bottom:14px!important}.mast-left,.mast-right,.title-controls-row{display:contents!important}.title-controls-row>.jx-pick{max-width:calc(100% - 190px)!important}.mast .mast-right .period-segmented{order:2;margin-left:auto}.mast .title-controls-row .date-navigation{order:3;flex:1 0 100%}.mast .btn-record-primary{display:none!important}
  /* 내 차 하단 탭과 같은 리퀴드 글래스: 투명한 바탕, 흐림, 밝은 테두리 (carrot-flow-css.js와 같은 값) */
  .tabs{order:9;position:sticky;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:60;display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px!important;width:auto!important;max-width:none;margin:auto -6px 0!important;padding:6px!important;border-radius:999px!important;background:transparent!important;backdrop-filter:blur(12px) saturate(2.1) brightness(1.06);-webkit-backdrop-filter:blur(12px) saturate(2.1) brightness(1.06);border:1px solid rgba(255,255,255,.2)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.38),inset 0 -1px 1px rgba(255,255,255,.12),inset 1px 0 0 rgba(255,255,255,.08),inset -1px 0 0 rgba(255,255,255,.08),0 16px 38px rgba(0,0,0,.5),0 2px 6px rgba(0,0,0,.3)!important}
  :host([data-theme=light]) .tabs{border-color:rgba(255,255,255,.75)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 1px rgba(255,255,255,.5),0 0 0 .5px rgba(10,14,20,.12),0 14px 34px rgba(20,30,50,.2),0 2px 6px rgba(20,30,50,.1)!important}
  .tabs button{display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:54px!important;padding:6px 2px!important;border-radius:999px!important;font-size:11.5px!important;font-weight:600!important;letter-spacing:-.015em;color:rgba(255,255,255,.72);transition:color .25s,transform .18s;-webkit-tap-highlight-color:transparent}:host([data-theme=light]) .tabs button{color:rgba(20,24,30,.62)}:host .tabs button[aria-selected=true]{color:var(--j-ink)!important}
  .tabs button span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.tabs button:active{transform:scale(.96)}
  .tabs .jx-ind{border-radius:999px!important;background:rgba(255,255,255,.12)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 0 .5px rgba(255,255,255,.1)!important;transition:transform .5s cubic-bezier(.3,1.35,.45,1),width .5s cubic-bezier(.3,1.35,.45,1),height .3s}
  :host([data-theme=light]) .tabs .jx-ind{background:rgba(255,255,255,.78)!important;box-shadow:inset 0 1px 0 #fff,0 0 0 .5px rgba(10,14,20,.1),0 3px 10px rgba(20,30,50,.14)!important}
  .tab-ico{display:block!important;width:23px;height:23px;flex:none}.tabs button[aria-selected=true] .tab-ico{color:var(--j-accent);animation:jxTab .55s cubic-bezier(.3,1.4,.5,1)}@keyframes jxTab{0%{transform:scale(1)}35%{transform:scale(1.22) translateY(-3px)}65%{transform:scale(.94)}100%{transform:none}}
  #tab0,#tab1,#tab2,#tab3,.tab-add{grid-row:1}#tab0{grid-column:1}#tab1{grid-column:2}.tabs button.tab-add{grid-column:3;color:#fff!important;background:var(--j-accent)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 4px 14px color-mix(in srgb,var(--j-accent) 45%,transparent)}.tab-add .tab-ico{width:25px;height:25px}#tab2{grid-column:4}#tab3{grid-column:5}.tabs::after{display:none}
}
@media(max-width:400px){.hero .stats{gap:8px!important}.hero .stat strong{font-size:17px!important;letter-spacing:-.04em}.hero .stat-unit{font-size:11.5px!important}}
@media(hover:hover){.tabs button:hover{color:var(--j-ink)}}

/* ===== 카드 ===== */
.grid{gap:16px}.panel{background:var(--j-surface);border:0;border-radius:28px;padding:26px 28px}
h2{font-weight:650;letter-spacing:-.03em}.note,.muted{color:var(--j-sub)}
.hero{border:0;border-radius:32px;padding:34px 38px 30px;background:linear-gradient(155deg,#3580ff 0%,var(--j-hero) 100%);box-shadow:none;color:#fff;--j-sub:rgba(255,255,255,.74);--j-ink:#fff;--j-accent:#fff;overflow:hidden}
h1{font-size:clamp(34px,3.7vw,50px);font-weight:650;letter-spacing:-.045em;line-height:1.24;color:inherit}.hero h1{color:rgba(255,255,255,.82)}.hero h1 .accent{color:#fff;font-weight:750}
.hero .stats{margin:30px 0 4px;gap:24px}.stat small{min-height:0;font-size:13px;margin-bottom:6px}.stat strong{font-size:27px;font-weight:600;letter-spacing:-.035em}.stat-unit{font-size:14px;font-weight:500}.stat-empty{font-size:17px;font-weight:500}
.btn-hero-action{border:0;border-radius:999px;background:rgba(255,255,255,.16);color:#fff;min-height:42px;padding:8px 14px 8px 20px;font-size:14.5px;font-weight:600}.btn-hero-action:hover{background:rgba(255,255,255,.26)!important;transform:none}.btn-hero-action .j-ico{width:16px;height:16px;stroke-width:2.4}
.comparison-panel,.comparison-panel.is-more,.comparison-panel.is-less{border:0;padding:24px 26px}.card-header-row h2,#donutTitle,#recentTitle{font-size:18px}
.trend-badge,.trend-badge.more,.trend-badge.less{border:0;font-size:14px;font-weight:650;padding:5px 11px 5px 9px;gap:3px;border-radius:999px}.trend-badge.more{background:var(--j-red-bg);color:var(--j-red)}.trend-badge.less{background:color-mix(in srgb,var(--j-good) 15%,transparent);color:var(--j-good)}.trend-badge .j-ico{width:14px;height:14px;stroke-width:2.8}.trend-badge:not(.more):not(.less){color:var(--j-sub);background:color-mix(in srgb,var(--j-ink) 6%,transparent);padding-left:11px}
.spend-statement{font-size:18px;font-weight:550}.domain-tag,.amount-highlight{font-weight:700}.trend-text-more,.trend-text-less{background:none;padding:0}
.chart-container{background:transparent;border:0;border-radius:0;padding:6px 0 0}.bar-chart-svg{height:190px}.legend-row{border:0;gap:4px;padding-top:10px}.legend-item{min-height:32px;padding:4px 11px;border-radius:999px;font-size:13px;font-weight:550}.legend-item.active{background:color-mix(in srgb,var(--j-ink) 11%,transparent)}
.donut-panel,.recent-panel{height:372px}.donut{width:186px;height:186px}.cost-layout{gap:34px}
.cost-list .list-row{border:0;padding:8px 0}.cost-cat-name{font-size:15px;font-weight:600}.cost-dot,.legend-dot{border-radius:4px;width:10px;height:10px}.cost-cat-count{font-size:12.5px;padding-left:19px}.cost-amount{color:var(--j-ink);font-weight:600;font-size:17px;letter-spacing:-.02em}
.cost-list .list-row.cost-total-row{border-top:1.5px solid var(--j-border)!important;margin-top:6px}.cost-total-name{padding-left:0}.cost-total-amount{color:var(--j-ink);font-size:19px;font-weight:700;letter-spacing:-.03em}
.recent-list-wrap{margin:0 -12px}.recent-expense-row{border:0;border-radius:16px;padding:12px;transition:background-color .2s}@media(hover:hover){.recent-expense-row:hover{background:color-mix(in srgb,var(--j-ink) 4%,transparent)}}
.recent-amount{font-size:17px;font-weight:600;letter-spacing:-.02em}.recent-item-title{font-size:15px}.cat-highlight-pill{border:0!important;border-radius:999px;padding:4px 10px;font-weight:650}
.status{background:transparent;border:0;padding:0;margin:18px 4px 0;font-size:13.5px}.status:empty,.footer:empty{display:none}.status.error{padding:14px 18px;border-radius:18px;background:var(--j-red-bg);color:var(--j-red)}.footer{font-size:13px;color:var(--j-sub);margin:10px 4px 0;border:0;padding:0}.error{color:var(--j-red)}

/* ===== 추세 ===== */
.trends-container{gap:30px}.trends-header{display:none}.trends-section{gap:14px}.trends-section-title,.trends-map-header h3{font-size:20px;font-weight:650;letter-spacing:-.03em;color:var(--j-ink);margin:0}
.trends-section-count{background:color-mix(in srgb,var(--j-ink) 8%,transparent);color:var(--j-sub)}
.trends-section .period-segmented{background:color-mix(in srgb,var(--j-ink) 5%,transparent)}
.trend-card,#changingTrendsGrid .trend-card{background:var(--j-surface);border:0;border-radius:28px;padding:22px 24px;box-shadow:none;gap:10px;overflow:hidden}.trend-card:hover{transform:none}#stableTrendsGrid .trend-card{opacity:1}
.trend-metric-name{font-size:16px;font-weight:600;color:var(--j-ink)!important}.trend-badge-icon{width:34px;height:34px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,var(--trend-color) 15%,transparent);color:var(--trend-color);font-size:16px}.trend-arrow{display:none}
.trend-kpi-num{color:var(--j-ink);font-size:30px;font-weight:600;letter-spacing:-.045em}.trend-kpi-unit{font-size:14px;font-weight:500;color:var(--j-sub)}.trend-period-tag{color:var(--j-sub);font-weight:500}
.trend-arrow-badge.up{color:var(--j-red)}.trend-arrow-badge.down{color:var(--j-good)}
.trend-card-summary{color:var(--j-sub);font-size:15px;font-weight:500}.trend-card-summary strong{color:var(--j-ink);font-weight:650}.trend-divider{display:none}.trend-chart-avg-label{text-shadow:none;font-size:14px;font-weight:650}
.trend-rank-note,.trend-rank-top{paint-order:stroke;stroke:var(--j-surface);stroke-width:5px;stroke-linejoin:round}.trend-rank-note{font-size:12px}.trends-empty-pill{border:0;border-radius:24px;padding:26px;font-weight:550}
.trends-map-wrapper{border:0;border-radius:22px;background:var(--j-raised)}.trends-map-canvas .leaflet-container{background:var(--j-raised)}.leaflet-tile-pane{filter:var(--map)}
.trends-map-canvas .leaflet-control-zoom{border:0!important;border-radius:16px;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.25)!important}.trends-map-canvas .leaflet-control-zoom a{width:40px!important;height:40px!important;line-height:40px!important;background:var(--j-surface)!important;border:0!important;font-weight:500}
.trends-map-reset-btn,.trends-map-reset-btn:hover{border:0;border-radius:999px;background:var(--j-surface);min-height:40px;padding:8px 16px;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25);color:var(--j-ink)}
.trends-place-card{border:0;border-radius:22px;padding:16px 18px;background:var(--j-surface);backdrop-filter:none;box-shadow:0 16px 40px rgba(0,0,0,.35);animation:jxUp .4s var(--e)}.trends-place-card-head{border:0;padding:0;margin-bottom:8px}.trends-place-title{color:var(--j-ink);font-size:16px;font-weight:650}.trends-place-stat-line b,.trends-place-stat-val{color:var(--j-ink)}.trends-place-close-btn{width:30px;min-height:30px;padding:0;display:grid;place-items:center;border-radius:50%;font-size:16px}.trends-place-ledger-btn{border:0;height:36px;min-height:36px;padding:0 10px 0 14px;display:inline-flex;align-items:center;gap:2px;font-size:13.5px;background:var(--j-blue-bg);color:var(--j-accent)}
.trend-tip,.trend-tip[popover]{border:0;border-radius:22px;padding:16px 18px;box-shadow:0 0 0 1px color-mix(in srgb,var(--j-ink) 8%,transparent),0 20px 50px rgba(0,0,0,calc(.7*var(--sh)));animation:jxUp .3s var(--e)}.trend-tip strong{font-size:23px;font-weight:650;letter-spacing:-.03em}.trend-tip dl div{background:color-mix(in srgb,var(--j-ink) 5%,transparent);border-radius:12px;padding:8px 9px}

/* ===== 절약 비교 ===== */
#page2 .savings-layout{gap:16px}#page2 .savings-layout>.panel{border-radius:32px;padding:30px 32px}
#page2 .savings-hero{background:linear-gradient(155deg,#3580ff 0%,var(--j-hero) 100%)}#page2 .savings-hero h2{font-size:18px;font-weight:600;color:#fff}#page2 .savings-hero .compare-value{color:#fff;font-size:clamp(46px,5.2vw,76px);font-weight:650;letter-spacing:-.05em;line-height:1.1}#page2 #comparisonContext{font-size:19px;font-weight:500}
#page2 .savings-bars .mint,#page2 .savings-bars .orange{color:#fff}#page2 .cost-bar{height:14px;border-radius:14px;background:rgba(255,255,255,.16)}#page2 .cost-bar span{border-radius:14px;background:#fff;transition:width .6s var(--e)}#page2 .cost-bar.orange span{background:rgba(255,255,255,.5)}
#page2 .savings-controls label{font-size:14px}#page2 .savings-controls .slider-title{font-size:16px;font-weight:650}#page2 .savings-controls hr{border:0;margin:14px 0}
#page2 .savings-controls input[type=range]{height:28px;margin:6px 0 0}#page2 .savings-controls .compact,#page2 .fuel-switch button.compact{border-radius:999px;font-size:13px;padding:6px 13px;min-height:34px;font-weight:600}#page2 .fuel-topline{flex-wrap:wrap;gap:10px 12px}#page2 .fuel-topline label{flex:1 1 auto;white-space:nowrap}#page2 .fuel-switch{margin-left:0}#page2 .fuel-switch button.active{background:var(--j-accent);color:#fff}
#page2 .distance-choices{border-radius:24px;background:color-mix(in srgb,var(--j-ink) 5%,transparent)}#page2 .distance-choices button,#page2 .distance-choices button[aria-pressed=true]{background:transparent;box-shadow:none;border-radius:999px;font-weight:600}
#page2 .savings-controls .settings{border:0;border-radius:20px;padding:16px 20px;background:color-mix(in srgb,var(--j-ink) 4%,transparent)}#page2 .fuel-connection-row{border:0}#page2 .selected-number,#page2 #distanceInput{color:var(--j-accent)}
#page2 #compareForm input{min-height:44px;font-size:14px;padding:9px 13px}
summary{list-style:none}summary::-webkit-details-marker{display:none}
#page2 .settings>summary,#importSourceDetails>summary,.ledger-dropdown summary{display:flex;align-items:center;gap:8px;color:var(--j-ink);font-weight:600}
:is(#page2 .settings,#importSourceDetails,.ledger-dropdown)>summary::after{content:"";width:8px;height:8px;margin:-4px 2px 0 auto;border:solid var(--j-sub);border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .35s var(--e)}:is(#page2 .settings,#importSourceDetails,.ledger-dropdown)[open]>summary::after{transform:translateY(4px) rotate(225deg)}
details[open]>:not(summary){animation:jxUp .4s var(--e)}

/* ===== 상세 기록 ===== */
.ledger-panel-header h2{font-size:20px;font-weight:650}.ledger-filters{margin:16px 0 8px}.ledger-dropdown summary,.ledger-place-chip{min-height:42px;border:0;border-radius:999px;padding:8px 16px;background:color-mix(in srgb,var(--j-ink) 7%,transparent);font-weight:600}#ledgerFilterSummary{margin:0;color:var(--j-accent);font-size:14px}.ledger-place-chip button{width:28px;min-height:28px;border-radius:50%;display:grid;place-items:center;font-size:15px}
.ledger-category-filters{border:0;border-radius:24px;padding:12px;width:330px;gap:2px;box-shadow:0 0 0 1px color-mix(in srgb,var(--j-ink) 8%,transparent),0 24px 60px rgba(0,0,0,calc(.75*var(--sh)));top:calc(100% + 8px)}.ledger-filter-option{color:var(--j-ink);font-size:14.5px;min-height:44px;padding:6px 10px;border-radius:14px;gap:10px}.ledger-filter-option:hover{background:color-mix(in srgb,var(--j-ink) 5%,transparent)}
.table th{border:0;color:var(--j-sub);font-size:13px;font-weight:550}.table td{border:0;padding-block:14px}.ledger-table tbody tr{transition:background-color .2s}.ledger-table tbody tr>td:first-child{border-radius:18px 0 0 18px;padding-left:14px}.ledger-table tbody tr>td:last-child{border-radius:0 18px 18px 0;padding-right:10px}.ledger-table th:first-child{padding-left:14px}
@media(hover:hover){.ledger-table tbody tr:hover{background:color-mix(in srgb,var(--j-ink) 4%,transparent)}}.ledger-table tr.jx-edit{cursor:pointer}
.ledger-table td:nth-child(3),.ledger-amount-col{font-size:17px;font-weight:600;letter-spacing:-.02em}.ledger-main-title{font-weight:650}.ledger-sub-title{color:var(--j-sub);font-weight:500}
.btn-table-action,.btn-table-action:hover{border:0;border-radius:999px;min-height:36px;padding:6px 14px;font-size:13.5px;font-weight:600;color:var(--j-ink);background:color-mix(in srgb,var(--j-ink) 7%,transparent)}.btn-table-action:hover{background:color-mix(in srgb,var(--j-ink) 13%,transparent)}.btn-table-action.btn-photo,.btn-table-action.btn-photo:hover{border:0;background:var(--j-blue-bg);color:var(--j-accent)}.btn-table-action.btn-record-purge{background:var(--j-red-bg)}
.thumb-box{border:0;border-radius:14px;width:48px;height:48px;background:var(--j-raised)}.thumb-badge{border:0;background:var(--j-accent);color:#fff;border-radius:999px;min-width:18px;text-align:center}

.ledger-table th:last-child,.ledger-table td:last-child{text-align:right}.ledger-table td:last-child>*{justify-content:flex-end}
/* ===== 기록 입력 ===== */
#recordDialog .modal-header-row{background:transparent;border:0;padding:20px 24px 12px}#recordDialog #save{height:42px;min-height:42px;max-height:none;padding:0 22px;font-size:15px}#recordDialog #save.loading{background:var(--j-accent)!important;color:#fff!important;opacity:.85}.btn-save-progress .progress-fill{background:rgba(255,255,255,.28)}.btn-save-progress .spinner{border-color:rgba(255,255,255,.35);border-top-color:#fff}
#recordDialog .fields>label{font-size:13px;line-height:1.5;gap:6px!important;align-self:start;align-content:start;margin:0}#recordDialog .fields>label>*{margin-top:0}#recordDialog .fields>label>small{margin-top:2px}#recordDialog .fields :is(input:not([type=radio]):not([type=checkbox]),textarea,.jx-pick){background:var(--j-raised);border:1.5px solid transparent;border-radius:14px;padding:10px 14px;min-height:48px;font-size:16px;color:var(--j-ink)}#recordDialog .fields .input-unit-wrap input{padding-right:46px!important}#recordDialog .fields .input-unit-suffix{font-size:13.5px;opacity:1;right:15px}
#recordDialog .fields #amountField input{font-size:16px;height:48px;font-weight:650;letter-spacing:-.02em}
#recordDialog .tank-switch{background:var(--j-raised);min-height:48px}#recordDialog .fields .tank-switch label{border-radius:999px;font-size:14px}#recordDialog .fields .tank-switch label:has(input:checked){background:transparent;box-shadow:none;font-weight:650}
#recordDialog .input-clear-btn{background:transparent!important}.time-input-wrap:has(.input-clear-btn:not([hidden])) .jx-pick{padding-right:46px!important}
.con-tag-grid{gap:7px!important}.con-tag-chip{border:0!important;background:color-mix(in srgb,var(--j-ink) 7%,transparent)!important;border-radius:999px!important;padding:9px 15px!important;min-height:38px;font-size:13.5px!important;font-weight:600;transition:background-color .2s,color .2s,transform .25s var(--p)}.con-tag-chip input{appearance:none!important;-webkit-appearance:none!important;width:0!important;height:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;background:none!important}.con-tag-chip input:checked{width:14px!important;height:8px!important;border:solid #fff!important;border-width:0 0 2.2px 2.2px!important;border-radius:0!important;transform:translateY(-2px) rotate(-45deg) scale(.8)}.con-tag-chip:active{transform:scale(.95)}.con-tag-chip:has(input:checked){background:var(--j-accent)!important;color:#fff!important}
.con-tag-pill,.con-tag{border:0!important}
.photo-pick-tile{border:0;border-radius:18px;background:var(--j-blue-bg);color:var(--j-accent);width:76px;height:76px}.photo-thumb-wrapper{border:0;border-radius:18px;width:76px;height:76px}.btn-thumb-remove{width:24px;height:24px;min-height:24px;background:rgba(0,0,0,.62)!important;color:#fff;font-size:13px}
.receipt-notice-banner{border:0;border-radius:16px;padding:12px 16px;background:var(--j-blue-bg);color:var(--j-accent);font-size:13.5px}#recordDialog .auto-filled,.auto-filled,.loc-auto-filled{border-color:var(--j-accent)!important;box-shadow:none!important}.auto-filled-badge{border:0;padding:3px 9px;font-size:11px;background:var(--j-blue-bg);color:var(--j-accent)}
#recordDialog #locationEditor,#recordDialog .loc-search-step,#recordDialog .loc-sheet-bar,#recordDialog .selected-loc-section{border:0;background:var(--j-raised)}#recordDialog #locationEditor{border-radius:24px}
#recordDialog .loc-search-row,#recordDialog .loc-search-row:focus-within{background:var(--j-surface);border:0;border-radius:999px;padding:5px 5px 5px 16px;box-shadow:0 10px 30px rgba(0,0,0,calc(.5*var(--sh)))}#recordDialog .btn-loc-search{border-radius:999px!important;background:var(--j-accent);color:#fff;padding:6px 18px!important;min-height:40px!important}
#recordDialog #placeResults{border:0;border-radius:22px;background:var(--j-surface);padding:8px;box-shadow:0 18px 44px rgba(0,0,0,calc(.65*var(--sh)));animation:jxUp .35s var(--e)}#recordDialog .viewport-results-header{border:0}#recordDialog .place-result-item,#recordDialog .place-result-item+.place-result-item{border:0!important;border-radius:14px!important;padding:11px 13px!important}
#recordDialog #locationHint{border-radius:999px;padding:7px 14px;font-size:12.5px;background:var(--j-surface)}#recordDialog .selected-loc-section{padding:16px 18px}.selected-loc-section.has-loc{background:var(--j-raised);border:0}#recordDialog .selected-loc-name-field #locationName{background:var(--j-surface);min-height:44px;border:1.5px solid transparent;border-radius:14px}
#recordDialog .loc-favorite-row,#recordDialog .loc-favorite-row.on{border:0;border-radius:18px;padding:12px 15px;background:var(--j-surface)}.loc-favorite-star .j-ico,.favorite-star .j-ico{width:20px;height:20px}#recordDialog .loc-favorite-row.on .loc-favorite-star{color:var(--j-gold)}#recordDialog .loc-favorite-row.on .loc-favorite-star .j-ico,.favorite-star .j-ico{fill:currentColor;color:var(--j-gold)}.loc-favorite-star{transition:transform .35s var(--p)}.loc-favorite-row.on .loc-favorite-star{transform:scale(1.12)}
#recordDialog .loc-favorite-past::before{width:20px;height:20px;flex-basis:20px;border:0;border-radius:7px;background:color-mix(in srgb,var(--j-ink) 14%,transparent)}#recordDialog .loc-favorite-past:has(input:checked)::before{box-shadow:inset 0 0 0 4px color-mix(in srgb,var(--j-accent) 100%,#fff)}
#recordDialog .favorite-dropdown summary{background:var(--j-surface);color:var(--j-ink);text-shadow:none;font-size:13.5px;font-weight:600;padding:8px 14px;box-shadow:0 8px 24px rgba(0,0,0,calc(.5*var(--sh)));backdrop-filter:none}#recordDialog .favorite-dropdown summary .j-ico{width:16px;height:16px;vertical-align:-3px}#recordDialog .favorite-count{color:var(--j-sub);font-size:12.5px}#recordDialog .favorite-list{border:0;border-radius:20px;padding:6px;background:var(--j-surface)}#recordDialog .favorite-chip+.favorite-chip{border:0}#recordDialog .favorite-chip{border-radius:14px}#recordDialog .favorite-chip .favorite-chip-pick{font-size:14px!important;min-height:42px!important}
.btn-loc-add{border:0;border-radius:18px;min-height:52px;background:var(--j-blue-bg);color:var(--j-accent)}.btn-loc-add:hover{background:color-mix(in srgb,var(--j-accent) 20%,transparent)}.loc-summary-pill{border-radius:16px;padding:6px 12px;font-size:13px;color:var(--j-accent);background:var(--j-blue-bg)}#recordDialog .btn-loc-edit,#recordDialog .btn-loc-remove{border:0!important;border-radius:999px!important;min-height:36px!important;padding:7px 15px!important;font-size:13.5px!important;background:color-mix(in srgb,var(--j-ink) 7%,transparent)}#recordDialog .btn-loc-remove{background:var(--j-red-bg)!important}
.type-card{border:0;border-radius:20px;background:transparent;padding:12px;gap:16px}.type-card:hover{background:color-mix(in srgb,var(--j-ink) 5%,transparent)!important;transform:none}.record-type-choices{gap:2px;margin:12px -12px -10px}.type-icon-box{width:48px;height:48px;border-radius:17px}.type-main-title{color:var(--j-ink);font-size:16.5px;font-weight:650}.type-sub-title{font-size:13px}.type-chevron{font-size:16px}
.tint-energy,.tint-charging,.tint-refueling{background:color-mix(in srgb,var(--cat-charging) 15%,transparent);color:var(--cat-charging)}.tint-maint,.tint-maintenance{background:color-mix(in srgb,var(--cat-maintenance) 15%,transparent);color:var(--cat-maintenance)}.tint-wash,.tint-washing{background:color-mix(in srgb,var(--cat-washing) 15%,transparent);color:var(--cat-washing)}.tint-trip{background:var(--j-blue-bg);color:var(--j-accent)}
.receipt-source-card{border:0;border-radius:24px;background:color-mix(in srgb,var(--j-ink) 5%,transparent);padding:26px 12px 22px}.receipt-source-card:hover{transform:none;box-shadow:none;background:color-mix(in srgb,var(--j-ink) 9%,transparent)!important}.receipt-source-title{color:var(--j-ink);font-size:15.5px}.receipt-source-desc{font-size:13px}.receipt-source-footer{padding:16px 0 0}#receiptSourceDialog .modal-header-row{padding:0;flex-wrap:nowrap}#receiptSourceDialog h2{min-width:0;line-height:1.35}.btn-source-cancel,.btn-waiting-cancel,.ocr-cancel-btn{border:0;border-radius:999px;color:var(--j-ink);min-height:46px;max-width:none;width:100%;font-size:15px;background:color-mix(in srgb,var(--j-ink) 7%,transparent)}
#receiptWaitingDialog{max-width:360px;padding:12px}.receipt-waiting-title,.ocr-status-text{color:var(--j-ink);font-weight:650;font-size:18px}.receipt-ocr-overlay{background:var(--j-surface);backdrop-filter:none;border-radius:inherit}.ocr-icon-box{box-shadow:none;border-radius:24px;width:84px;height:84px;background:var(--j-blue-bg);color:var(--j-accent)}.ocr-graphic-wrap{width:104px;height:104px}.ocr-pulse-ring{border:2px solid var(--j-accent);border-radius:30px}.ocr-step-dot.active,.ocr-progress-fill{box-shadow:none}.ocr-step-dot{width:8px;height:8px}.ocr-step-dot.active{width:24px;border-radius:8px;transform:none}.ocr-step-line{display:none}@keyframes ocrScan{0%{top:10px;opacity:.3}50%{opacity:1}100%{top:72px;opacity:.3}}

/* 저장 뒤 비교 */
.sf-chart,.sf-track,.sf-stats{border:0;border-radius:24px;background:color-mix(in srgb,var(--j-ink) 5%,transparent)}.sf-status{border:0;min-height:34px;padding:0 15px;font-size:13.5px}.sf-title{font-size:26px;font-weight:700;letter-spacing:-.04em}.sf-title .up,.sf-delta.up{color:var(--j-red)}.sf-title .down,.sf-delta.down{color:var(--j-good)}.sf-foot{background:transparent}.sf-foot button{border:0;border-radius:999px;min-height:54px;font-size:16px}.sf-foot .retry{background:var(--j-red);color:#fff}.sf-delta,.sf-labels{border:0}.sf-steps i{width:8px;height:8px}.sf-steps i.cur{width:26px}

/* ===== 설정 ===== */
.settings-dialog-header{background:transparent;border:0;padding:24px 28px 14px;align-items:center}.settings-dialog-header .note{display:none}.settings-layout{grid-template-columns:212px minmax(0,1fr)}
.settings-nav{background:transparent;border:0;padding:6px 8px 20px 20px;gap:2px;position:relative;isolation:isolate}.settings-nav button,.settings-nav button.active,.settings-nav button:hover{border:0;background:transparent!important;border-radius:16px!important;min-height:48px!important;padding:10px 15px!important;font-size:15px!important;font-weight:600;gap:12px;color:var(--j-sub)}.settings-nav button.active{color:var(--j-ink)}.settings-nav .jx-ind{border-radius:16px}.settings-nav svg{width:19px;height:19px}
.settings-content{padding:8px 28px 32px 20px}.settings-content h3{font-size:20px;font-weight:650}.settings-content>section:not([hidden]){animation:jxUp .45s var(--e)}
.j-card,.settings-section,.v-card-new,#vehicleManageList .panel,.j-switch-card,.backup-card,.backup-overview-banner,.backup-guide-card,.backup-empty-card,.tariff-card,.tariff-default-form{border:0!important;border-radius:22px!important;background:color-mix(in srgb,var(--j-ink) 4.5%,transparent)!important;box-shadow:none!important;padding:18px 20px}
.v-card-new.vehicle-trashed{background:color-mix(in srgb,var(--j-red) 8%,transparent)!important}.v-actions-row,.v-edit-box,.j-filter-row{border-top:0;padding-top:4px}.backup-card-footer{display:none}.backup-overview-quick{border:0}
.j-key-box,.j-backup-item,.j-info-box{border:0;border-radius:18px;background:color-mix(in srgb,var(--j-ink) 4%,transparent);padding:15px 16px}
#vehicleManageDialog button:not(.settings-nav button):not(.jx-pop button):not(.jx-pick):not(#closeVehicleManage){min-height:40px;border:0;border-radius:999px;padding:8px 16px;font-size:14px;font-weight:600}#vehicleManageDialog .j-eye-btn{min-height:36px!important;width:36px;padding:0!important;right:5px}
#vehicleManageDialog :is(input:not([type=checkbox]),.jx-pick){min-height:46px;padding:10px 14px;font-size:15px;background:color-mix(in srgb,var(--j-ink) 7%,transparent)}
#vehicleManageDialog .btn-gold-pill{background:color-mix(in srgb,var(--j-gold) 16%,transparent);color:var(--j-gold)}#vehicleManageDialog .btn-accent-soft{background:var(--j-blue-bg);color:var(--j-accent)}
.j-icon-box,.fuel-badge{border:0;border-radius:13px;width:38px;height:38px;background:var(--j-blue-bg);color:var(--j-accent)}.fuel-badge{width:44px;height:44px;border-radius:16px}.fuel-electric{background:color-mix(in srgb,var(--cat-charging) 15%,transparent);color:var(--cat-charging)}.fuel-gasoline,.fuel-diesel{background:color-mix(in srgb,var(--j-amber) 15%,transparent);color:var(--j-amber)}
.j-pill,.backup-status-badge,.j-filter-pill{border:0!important;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:600}.j-pill-ok,.backup-status-badge.pill-success{background:color-mix(in srgb,var(--j-good) 15%,transparent);color:var(--j-good)}.backup-overview-icon-wrap{border:0!important;border-radius:16px;width:48px;height:48px}.backup-overview-icon-wrap.pill-success{background:color-mix(in srgb,var(--j-good) 15%,transparent);color:var(--j-good)}
.j-status-banner,.j-status-banner[data-phase]{border:0;border-radius:16px;padding:13px 16px;font-size:14px}.j-status-banner:not([data-phase=failed]):not([data-phase=idle]){background:color-mix(in srgb,var(--j-good) 12%,transparent)}.j-status-banner[data-phase=failed]{background:var(--j-red-bg);color:var(--j-red)}.j-status-banner:not([data-phase=failed]):not([data-phase=idle]) :is(#nasStatus,svg){color:var(--j-good)}.settings-message{border:0;padding:12px 28px;color:var(--j-ink);font-size:14px}.settings-message:empty{min-height:0;padding:0}
.settings-backup-row{border:0}.v-name-title{font-weight:650;font-size:16.5px}.v-trash-heading{font-size:14px}.backup-card-value{color:var(--j-ink);font-weight:600;font-size:17px}.tariff-icon .j-ico{fill:var(--j-gold);color:var(--j-gold);width:22px;height:22px}

/* ===== 사진 ===== */
dialog#photoViewerDialog{padding:22px 24px}.lightbox-header,.lightbox-footer{border:0;padding:0}.lightbox-title-wrap h2{color:var(--j-ink)}.lightbox-stage img{border-radius:22px;box-shadow:none;animation:jxZoom .45s var(--e)}.lightbox-nav-btn,.lightbox-nav-btn:hover{border:0;background:rgba(0,0,0,.5);color:#fff;width:50px;height:50px;font-size:22px;backdrop-filter:blur(8px)}.lightbox-nav-btn:hover{background:rgba(0,0,0,.72)!important}.lightbox-spinner{display:flex;align-items:center;gap:12px;font-size:15px}.lightbox-spinner[hidden]{display:none}.lightbox-spinner.bad{color:var(--j-red)}.lightbox-spinner.bad::before{display:none}

/* ===== 불러오는 중 ===== */
.jx-load{position:fixed;left:50%;top:max(18px,calc(env(safe-area-inset-top,0px) + 12px));z-index:1200;display:flex;align-items:center;gap:12px;padding:12px 20px 12px 16px;border-radius:999px;background:var(--j-ink);color:var(--j-bg);font-size:14.5px;font-weight:600;white-space:nowrap;box-shadow:0 16px 40px rgba(0,0,0,.32);opacity:0;visibility:hidden;transform:translate(-50%,-26px);transition:opacity .2s,transform .45s var(--p),visibility .2s;pointer-events:none}
:host([data-busy]) .jx-load{opacity:1;visibility:visible;transform:translate(-50%,0)}
.jx-load i,.lightbox-spinner::before,.jx-spin::before{content:"";flex:none;width:18px;height:18px;border-radius:50%;border:2.6px solid color-mix(in srgb,currentColor 24%,transparent);border-top-color:currentColor;animation:spin .7s linear infinite;box-sizing:border-box}
@keyframes spin{to{transform:rotate(360deg)}}
.shell>section{transition:opacity .25s}:host([data-busy]) .shell>section{opacity:.38;pointer-events:none}
.tabs::after{content:"";position:absolute;left:14px;right:14px;bottom:-9px;height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,var(--j-accent),transparent) 0 0/38% 100% no-repeat;opacity:0;transition:opacity .2s}:host([data-busy]) .tabs::after{opacity:1;animation:jxRun 1.05s ease-in-out infinite}
@keyframes jxRun{from{background-position:-60% 0}to{background-position:160% 0}}
button.jx-wait{position:relative;color:transparent!important}button.jx-wait>*{opacity:0}button.jx-wait::after{content:"";position:absolute;inset:0;margin:auto;width:17px;height:17px;border-radius:50%;border:2.5px solid color-mix(in srgb,var(--j-accent) 30%,transparent);border-top-color:var(--j-accent);animation:spin .7s linear infinite;box-sizing:border-box}button.btn-record-primary.jx-wait::after{border-color:rgba(255,255,255,.35);border-top-color:#fff}
:host([data-first]) .shell>section>*{visibility:hidden}:host([data-first]) #page0 .panel{visibility:visible;background:var(--j-surface);overflow:hidden;min-height:330px}:host([data-first]) #page0 .panel>*{visibility:hidden}:host([data-first]) #page0 .panel::before{content:"";visibility:visible;position:absolute;inset:0;--b:color-mix(in srgb,var(--j-ink) 7%,transparent);background:linear-gradient(var(--b) 0 0) 30px 34px/32% 22px,linear-gradient(var(--b) 0 0) 30px 84px/72% 34px,linear-gradient(var(--b) 0 0) 30px 136px/56% 34px,linear-gradient(var(--b) 0 0) 30px calc(100% - 34px)/calc(100% - 60px) 54px;background-repeat:no-repeat}:host([data-first]) #page0 .panel::after{content:"";visibility:visible;position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,color-mix(in srgb,var(--j-ink) 8%,transparent) 50%,transparent 70%);transform:translateX(-100%);animation:jxShine 1.3s infinite}
@keyframes jxShine{to{transform:translateX(100%)}}

/* ===== 움직임 ===== */
@keyframes jxUp{from{opacity:0;transform:translateY(14px)}}@keyframes jxZoom{from{opacity:0;transform:scale(.96)}}@keyframes jxPage{from{opacity:0;transform:translateX(calc(var(--dir,1)*44px))}}
@keyframes jxGrow{from{transform:scaleY(0)}}@keyframes jxDraw{from{stroke-dashoffset:1}}@keyframes jxFade{from{opacity:0}}@keyframes jxPop{from{opacity:0;transform:scale(.4)}}@keyframes jxTurn{from{opacity:0;transform:rotate(-90deg) scale(.86)}}
.jx-go>section:not([hidden]){animation:jxPage .55s var(--e)}
.jx-go :is(.panel,.trend-card,.trends-empty-pill){animation:jxUp .6s var(--e) backwards;animation-delay:calc(var(--i,0)*45ms)}
.jx-go .ledger-table tbody tr{animation:jxUp .5s var(--e) backwards;animation-delay:calc(min(var(--i,0),14)*24ms)}
.jx-go .recent-expense-row,.jx-go .cost-row{animation:jxUp .5s var(--e) backwards;animation-delay:calc(160ms + var(--i,0)*40ms)}
.jx-go .bar-chart-svg>g[clip-path]{transform-origin:50% 145px;animation:jxGrow .75s var(--e) backwards .1s}.jx-go .bar-chart-svg>:is(line,circle,text,polygon,g:not([clip-path])){animation:jxFade .5s backwards .5s}
.jx-go .donut>:is(path,circle:not(:first-of-type)){transform-origin:80px 80px;animation:jxTurn .9s var(--e) backwards .12s}
.jx-go .trend-chart-svg-wrap,.jx-go .trend-rank{animation:jxWipe .9s var(--e) backwards .15s}@keyframes jxWipe{from{clip-path:inset(-20% 100% -20% 0)}to{clip-path:inset(-20% 0 -20% 0)}}
.jx-go .cost-bar span{animation:jxWide .9s var(--e) backwards .15s}@keyframes jxWide{from{width:0}}

/* ===== 좁은 화면 ===== */
@media(max-width:1000px){.shell{padding:14px 24px 48px}}
@media(max-width:850px){.donut-panel,.recent-panel{height:auto;max-height:none}.recent-panel{max-height:420px}}
@media(max-width:600px){
  .shell{padding:8px 16px calc(36px + env(safe-area-inset-bottom,0px))}.mast{gap:10px;margin:0}.title-controls-row{gap:4px}.title-controls-row>.jx-pick{max-width:calc(100% - 46px);flex:0 1 auto;font-size:23px}.date-navigation{width:100%;margin:0;justify-content:space-between;padding:5px}.date-navigation .jx-pick{flex:1;justify-content:center;font-size:16px}.date-step{width:42px;height:42px;min-height:42px}.date-current{height:42px;min-height:42px;font-size:14px}
  .mast-right{flex-direction:row;gap:8px}.mast-right .period-segmented{order:-1;flex:0 0 auto;width:auto}.btn-record-primary{flex:1;width:auto;min-height:46px}.period-tab-btn{padding:6px 15px;min-height:38px}
  .tabs{display:flex;width:100%;margin:14px 0 14px;padding:4px;background:var(--j-surface)}.tabs button{flex:1 1 0;min-width:0;font-size:14px;padding:8px 2px;min-height:42px}.tabs::after{bottom:-8px}
  .grid{gap:12px}.panel{border-radius:26px;padding:20px 18px}.hero{border-radius:28px;padding:26px 22px 22px}h1{font-size:33px}.hero .stats{gap:10px;margin-top:24px}.stat strong{font-size:20px}.stat small{font-size:12.5px;line-height:1.35}.stat-unit{font-size:12.5px}.hero-btn-wrap{margin-top:8px}.btn-hero-action{width:100%;justify-content:center}
  .donut{width:140px;height:140px}.cost-layout{gap:18px}.donut-panel{min-height:0}.recent-panel{height:auto;max-height:400px}
  .trend-card,#changingTrendsGrid .trend-card{border-radius:24px;padding:18px}.trend-kpi-num{font-size:25px}.trends-map-wrapper{height:340px}#page2 .savings-layout>.panel{border-radius:28px;padding:24px 20px}#page2 .savings-hero{min-height:360px}
  #page3>.panel{background:transparent;padding:4px 2px}
  #recordTypeDialog,#receiptSourceDialog,#vehicleDialog,#receiptWaitingDialog,#jxConfirm,#vehicleManageDialog{width:100%!important;max-width:100%!important;margin:auto 0 0!important;inset:auto 0 0!important;position:fixed;border-radius:30px 30px 0 0!important;padding-bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateY(100%)}
  :is(#recordTypeDialog,#receiptSourceDialog,#vehicleDialog,#receiptWaitingDialog,#jxConfirm,#vehicleManageDialog)[open]{transform:none}@starting-style{:is(#recordTypeDialog,#receiptSourceDialog,#vehicleDialog,#receiptWaitingDialog,#jxConfirm,#vehicleManageDialog)[open]{transform:translateY(100%)}}
  #vehicleManageDialog{height:92dvh;max-height:92dvh;padding:0}.settings-dialog-header{padding:20px 20px 8px}.settings-nav{flex-wrap:nowrap;overflow-x:auto;padding:4px 16px 10px;gap:2px;scrollbar-width:none}.settings-nav button,.settings-nav button.active{flex:0 0 auto;min-height:42px!important;padding:8px 14px!important;font-size:14px!important;gap:7px;border-radius:999px!important;overflow:visible}.settings-nav .jx-ind{border-radius:999px}.settings-nav svg{width:17px;height:17px}.settings-content{padding:6px 16px 28px}.settings-content .note{font-size:13.5px}
  .jx-pop.sheet{left:0!important;right:0!important;top:auto!important;bottom:0!important;width:100%!important;max-width:none;max-height:76dvh;border-radius:28px 28px 0 0;padding:16px 14px calc(18px + env(safe-area-inset-bottom,0px));transform:translateY(100%)}.jx-pop.sheet:popover-open{transform:none}@starting-style{.jx-pop.sheet:popover-open{transform:translateY(100%)}}.jx-pop.sheet::backdrop{background:var(--j-veil)}.jx-pop.sheet .jx-opt{min-height:52px;font-size:16.5px}.jx-cal.sheet,.jx-time.sheet{padding:20px 20px calc(22px + env(safe-area-inset-bottom,0px))}.jx-cal.sheet .jx-grid button{min-height:46px;font-size:16px}
  #recordDialog .modal-header-row{padding:calc(12px + env(safe-area-inset-top,0px)) 16px 10px}#recordDialog .modal-scroll-body{padding:10px 16px calc(28px + env(safe-area-inset-bottom,0px))}#recordDialog #recordLocationField{border:0;border-radius:22px;background:var(--j-raised);padding:16px}dialog#photoViewerDialog{width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0;margin:0;padding:calc(14px + env(safe-area-inset-top,0px)) 14px 20px}.lightbox-body{max-height:none}.lightbox-stage img{max-height:72dvh}
}
@media(max-width:760px){dialog#recordDialog{border-radius:0;transform:translateY(40px)}dialog#recordDialog[open]{transform:none}
  #page3 .ledger-table tbody tr{background:var(--j-surface);border:0;border-radius:24px;padding:18px!important;margin-bottom:10px;gap:10px 12px}#page3 .ledger-table tbody tr>td:first-child,#page3 .ledger-table tbody tr>td:last-child{padding:0;border-radius:0}#page3 .ledger-table td:nth-child(3),#page3 .ledger-table td:nth-child(3) strong{font-size:18px;font-weight:650}#page3 .ledger-table td:nth-child(4):empty{display:none}#page3 .ledger-table .btn-table-action{min-height:38px;padding:7px 15px;font-size:13.5px}#page3 .ledger-table td:nth-child(1){font-size:13px}#page3 .ledger-table .memo-desc{font-size:13px}#page3 .ledger-table .memo-cat-title{font-size:15.5px}}
#page3 #ledgerSort.amount-sort,#page3 #ledgerSort{display:inline-flex!important;align-items:center;background:var(--j-surface)!important;border-radius:999px!important;padding:0 14px!important;height:38px;min-height:38px!important;color:var(--j-ink)!important;font-size:13px!important;font-weight:600!important}#page3 .ledger-table td:first-child .ledger-day+small{margin-left:0!important}
@media(min-width:761px){#page3 #ledgerSort{background:var(--j-raised)!important;height:32px;min-height:32px!important}}
#recordDialog:is([data-mode=charging],[data-mode=refueling]) .fields :is(#odometerField,#amountField,#unitPriceField,#billedField,#fuelLitersField){grid-column:span 3!important}
#recordDialog[data-mode=refueling] .fields #fuelTypeField{order:3}#recordDialog[data-mode=refueling] .fields #tankModeField{order:4}#recordDialog[data-mode=refueling] .fields #odometerField{order:5}
#page2 #saving{text-wrap:balance}
.jx-col button.sel::after{content:attr(data-u);font-size:13px;font-weight:600;margin-left:3px;color:var(--j-sub)}
#recordDialog .fields .input-unit-wrap>input{padding-left:12px!important;padding-right:28px!important}#recordDialog .fields .input-unit-wrap>input:is([name=odometer_km],[name=distance_km]){padding-right:40px!important}#recordDialog .fields .input-unit-wrap>input[name=billed_charge_kwh]{padding-right:48px!important}
@media(max-width:440px){#recordDialog .fields .input-unit-wrap>input[name=actual_krw]{font-size:17px!important}}

/* ===== 기기 맞춤: land(가로 화면) · tall(세로 태블릿) · short(낮은 화면). 폰 세로는 위 규칙 그대로 ===== */
:host([data-fit]) .shell{max-width:calc(1600px*var(--z,1));padding:calc(10px*var(--z,1)) calc(36px*var(--z,1)) calc(24px*var(--z,1))}
:host([data-fit]) .shell>:is(.mast,.tabs,section){zoom:var(--z,1)}
:host([data-fit]) .tabs{margin:6px 0 14px -14px}
:host([data-fit]) .trends-map-wrapper{zoom:calc(1/var(--z,1))}
:host([data-row]) .shell{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;column-gap:calc(18px*var(--z,1))}
:host([data-row]) .shell>*{grid-column:1 / -1;min-width:0}
:host([data-row]) .mast{display:contents}:host([data-row]) .mast-left,:host([data-row]) .mast-right{grid-row:1}
:host([data-row]) .mast-left{grid-column:1}:host([data-row]) .mast-right{grid-column:3}
:host([data-row]) .shell>.tabs{grid-column:2;grid-row:1;justify-self:center;margin:6px 0}
:host([data-row]) .shell>section{margin-top:12px}
:host([data-fit]) #page0 .grid{min-height:var(--fit);gap:16px}
:host([data-fit]) #page0 .grid>.panel{grid-column:auto;height:auto;max-height:none;min-height:0;min-width:0}
:host([data-fit]) #heroCard{grid-area:hero!important;display:flex;flex-direction:column;justify-content:space-between;padding:28px 32px 26px}
:host([data-fit]) #heroCard h1{font-size:clamp(30px,3.1cqi,42px)}:host([data-fit]) #heroCard .stats{margin:18px 0 12px}:host([data-fit]) #heroCard{position:relative}:host([data-fit]) .hero-btn-wrap{position:absolute!important;inset:22px 24px auto auto!important;width:max-content!important;margin:0!important}:host([data-fit]) #heroCard .stats{margin-bottom:0}
:host([data-fit]) #targetCard{grid-area:cmp!important;display:flex;flex-direction:column}
:host([data-fit]) #targetCard .chart-container{flex:1 1 0;min-height:0;display:flex;flex-direction:column;margin-top:8px}:host([data-fit]) #targetCard .bar-chart-svg{flex:1 1 0;height:0;min-height:70px}:host([data-fit]) .legend-row{flex:none}
:host([data-fit]) .legend-row{flex-wrap:nowrap;gap:0;justify-content:space-between;overflow-x:auto;scrollbar-width:none}:host([data-fit]) .legend-item{flex:none;padding:4px 3px;min-height:30px;font-size:12px;letter-spacing:-.02em;gap:4px}
:host([data-fit]) #donutPanel{grid-area:don!important;display:flex;flex-direction:column;container-type:size}
:host([data-fit]) #donutPanel .cost-layout{flex-wrap:nowrap;flex:1;min-height:0;gap:22px;align-items:center}:host([data-fit]) #donutPanel .cost-list{flex:1 1 0;width:auto;min-width:0}:host([data-fit]) .donut{width:150px;height:150px}
:host([data-fit]) #donutPanel.slim .cost-layout{gap:16px}:host([data-fit]) #donutPanel.slim .donut{width:clamp(88px,34cqi,112px);height:auto;aspect-ratio:1}
:host([data-fit]) #donutPanel.many .cost-list .list-row{padding:3px 0}:host([data-fit]) #donutPanel.many .cost-cat-wrap{flex-direction:row;align-items:baseline;gap:6px}:host([data-fit]) #donutPanel.many .cost-cat-count{padding-left:0}:host([data-fit]) #donutPanel.many .cost-cat-name{font-size:13.5px;white-space:nowrap}:host([data-fit]) #donutPanel.many .cost-amount{font-size:15px}:host([data-fit]) #donutPanel.many .cost-total-amount{font-size:17px}:host([data-fit]) #donutPanel.many.slim .donut{width:96px}:host([data-fit]) #donutPanel.many.slim .cost-layout{gap:12px}
:host([data-fit]) #donutPanel.col .cost-layout{flex-direction:column;justify-content:center;gap:14px}:host([data-fit]) #donutPanel.col .cost-list{width:100%;flex:none;height:auto}:host([data-fit]) #donutPanel.col .donut{width:132px;height:132px}
:host([data-fit]) #recentPanel{grid-area:rec!important;display:flex;flex-direction:column;position:relative}
:host([data-fit]) #recentPanel .recent-list-wrap{flex:1 1 0;min-height:200px;max-height:none;overflow-y:auto;contain:size}
:host([data-fit=land]) #page0 .grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.05fr);grid-template-rows:auto minmax(300px,1fr);grid-template-areas:"hero hero rec" "cmp don rec"}
:host([data-fit=tall]) #page0 .grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(370px,auto) minmax(300px,1fr);grid-template-areas:"hero hero" "cmp don" "rec rec"}
:host([data-fit=short]) #page0 .grid{min-height:0;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);grid-template-rows:max(var(--fit),232px) max(var(--fit),270px);grid-template-areas:"hero cmp" "don rec";gap:12px}
:host([data-fit=short]) .shell{padding:4px 24px 16px}:host([data-fit=short]) .tabs{margin:0 0 8px -12px}:host([data-fit=short]) .tabs button{min-height:38px;padding:6px 15px;font-size:14.5px}:host([data-fit=short]) .mast{margin:0}
:host([data-fit=short]) #heroCard{padding:20px 26px}:host([data-fit=short]) #heroCard h1{font-size:clamp(27px,calc(var(--fit)*.088),40px)}:host([data-fit=short]) #heroCard .stats{margin:10px 0 0}:host([data-fit=short]) .stat strong{font-size:22px}
:host([data-fit=short]) #page0 .grid>.panel:not(.hero){padding:16px 20px}:host([data-fit=short]) #targetCard .chart-container{min-height:0;flex-basis:0;margin-top:0;padding:0}:host([data-fit=short]) #targetCard .bar-chart-svg{min-height:60px}:host([data-fit=short]) .spend-statement{font-size:15px}:host([data-fit=short]) .legend-row{flex-wrap:nowrap;padding-top:4px}
:host([data-fit=short]) .donut{width:130px;height:130px}:host([data-fit=short]) .recent-list-wrap{min-height:0!important}
/* 추세: 가로 화면은 지도를 왼쪽에 고정하고 추세 카드만 내려 본다 */
:host([data-fit=land]) .trends-container{display:grid;grid-template-columns:minmax(0,.78fr) minmax(0,1.6fr);grid-template-rows:auto auto 1fr;gap:24px 20px;align-items:start}
:host([data-fit=land]) #trendsMapSection{grid-column:1;grid-row:1 / span 3;position:sticky;top:14px;height:var(--fit);min-height:420px;display:flex;flex-direction:column;margin:0}
:host([data-fit=land]) #trendsMapSection .trends-map-wrapper{flex:1;height:auto;min-height:0}
:host([data-fit=land]) .trends-section{grid-column:2;min-width:0}
:host([data-fit=land]) .trends-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}:host([data-fit=land]) .trends-grid .trend-card{grid-column:auto!important}:host([data-fit=land]) .trends-grid .trend-card:last-child:nth-child(odd){grid-column:1 / -1!important}
:host([data-fit=tall]) .trends-map-wrapper{height:380px}:host([data-fit=short]) .trends-map-wrapper{height:max(240px,calc(var(--fit) - 90px))}
/* 절약 비교: 남는 높이를 카드가 채운다 */
:host([data-fit=land]) #page2 .savings-layout{min-height:calc(var(--fit) - 84px)}:host([data-fit=short]) #page2 .savings-hero{min-height:0}
:host([data-fit=tall]) #page2 .savings-layout{grid-template-columns:1fr}:host([data-fit=tall]) #page2 .savings-hero{min-height:400px}
.recent-expense-row{display:grid!important;grid-template-columns:38px minmax(0,1fr) auto;gap:3px 12px;align-items:center}.recent-ico{width:38px;height:38px;border-radius:13px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 15%,transparent)}.recent-ico svg{width:19px;height:19px}.recent-left{display:flex;flex-direction:column;gap:1px;min-width:0}.recent-left>*{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.recent-item-title{font-weight:600}.recent-meta{font-size:13px;color:var(--j-ink);opacity:.78}.recent-left .recent-date-sub{font-size:12.5px;margin:0}.recent-right{text-align:right;white-space:nowrap}.recent-right small{display:block;font-size:12.5px;color:var(--j-sub)}
/* 네스트 허브처럼 낮지만 넓은 화면: 네 카드를 한 번에 */
:host([data-all]) #page0 .grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.1fr);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"hero hero rec" "cmp don rec";height:var(--fit)}:host([data-all]) #heroCard h1{font-size:25px}:host([data-all]) #heroCard{padding:16px 24px}:host([data-all]) #heroCard .stats{margin-top:8px}:host([data-all]) .stat strong{font-size:20px}:host([data-all]) .stat small{margin-bottom:0}:host([data-all]) .hero-btn-wrap{inset:14px 16px auto auto!important}:host([data-all]) #page0 .grid>.panel:not(.hero){padding:14px 16px;border-radius:24px}:host([data-all]) .spend-statement{font-size:14px;line-height:1.4;margin:2px 0}:host([data-all]) .legend-item{padding:2px 3px;font-size:11px;gap:4px;min-height:24px}:host([data-all]) .legend-dot{width:8px;height:8px}:host([data-all]) .cost-amount{font-size:14.5px}:host([data-all]) .cost-total-amount{font-size:16px}:host([data-all]) .cost-cat-name{font-size:13px}:host([data-all]) .cost-list .list-row{padding:4px 0}:host([data-all]) #donutPanel.slim .cost-layout{gap:12px}:host([data-all]) #donutPanel.slim .donut{width:84px}
.cost-amount,.cost-total-amount{flex:none;white-space:nowrap}.cost-list{min-width:0}.cost-cat-wrap{min-width:0}.cost-cat-name{white-space:nowrap}
#donutPanel.t1 .cost-cat-count{display:none}#donutPanel.t2 .donut{width:72px!important;height:72px!important}#donutPanel.t2 .cost-layout{gap:10px!important}#donutPanel.t2 .cost-amount{font-size:14px!important;letter-spacing:-.03em}#donutPanel.t2 .cost-total-amount{font-size:15.5px!important}#donutPanel.t2 .cost-cat-name{font-size:13px!important;letter-spacing:-.03em}
#donutPanel.t3 .cost-amount{font-size:12.5px!important}#donutPanel.t3 .cost-total-amount{font-size:14px!important}#donutPanel.t3 .cost-cat-wrap{flex:1 1 0;overflow:hidden}#donutPanel.t3 .cost-cat-name{display:block;font-size:12px!important;overflow:hidden;text-overflow:ellipsis}#donutPanel.t3 .cost-dot{display:inline-block;margin-right:5px}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-delay:0s!important;transition-duration:.01ms!important}.jx-load i{animation-duration:1.6s!important}}
`;

const S=(d,c='')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const CH=S('<path d="m6 9.500 6 6 6-6"/>','ch'),CAL=S('<rect x="4" y="5.500" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>'),CLK=S('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'),CK=S('<path d="m5 12.500 4.500 4.500L19 7.500"/>','ck'),L=S('<path d="m15 5-7 7 7 7"/>'),R=S('<path d="m9 5 7 7-7 7"/>'),STAR=S('<path d="m12 3.200 2.700 5.500 6.100.9-4.400 4.300 1 6-5.400-2.800L6.600 20l1-6-4.400-4.400 6.100-.9z"/>','fav'),PLUS=S('<path d="M12 5v14M5 12h14"/>');
const pad=n=>String(n).padStart(2,'0'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const quiet=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

export function installJournalSkin(card){
  const root=card.shadowRoot,$=id=>card.$(id),shell=root.querySelector('.shell');
  const mk=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
  card.dataset.theme=card.dataset.theme||'dark';if(!card.data)card.setAttribute('data-first','');

  /* ---------- 확인창 ---------- */
  const box=mk('dialog','','<h2 id="jxAskTitle"></h2><p></p><div class="row"><button type="button" class="no">취소</button><button type="button" class="yes">확인</button></div>');
  box.id='jxConfirm';box.setAttribute('aria-labelledby','jxAskTitle');shell.append(box);
  card.ask=text=>new Promise(done=>{
    const cut=text.search(/[?？]/)+1,head=(cut?text.slice(0,cut):text).trim(),rest=(cut?text.slice(cut):'').trim().split('\n').filter(Boolean),danger=/삭제|제거/.test(head);
    box.querySelector('h2').textContent=head;box.querySelector('p').textContent=rest.join('\n');box.querySelector('p').hidden=!rest.length;
    box.classList.toggle('danger',danger);box.querySelector('.yes').textContent=/제거/.test(head)?'제거':danger?'삭제':/뺄까/.test(head)?'빼기':/저장/.test(head)?'저장':'확인';
    let ok=false;const end=()=>{box.removeEventListener('close',end);done(ok);};box.addEventListener('close',end);
    box.querySelector('.yes').onclick=()=>{ok=true;box.close();};box.querySelector('.no').onclick=()=>box.close();box.onclick=e=>{if(e.target===box)box.close();};
    box.showModal();box.querySelector('.no').focus();
  });

  /* ---------- 떠 있는 판 ---------- */
  let closedAt=0,closedBy=null;
  function pop(anchor,cls){
    if(closedBy===anchor&&performance.now()-closedAt<250)return null;
    const p=mk('div','jx-pop '+cls+(innerWidth<=600?' sheet':''));p.popover='auto';(anchor.closest('dialog')||shell).append(p);
    anchor.setAttribute('aria-expanded','true');
    const place=()=>{if(p.classList.contains('sheet'))return;const a=anchor.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight,below=innerHeight-a.bottom-16,up=below<h&&a.top>below;
      p.style.left=Math.max(12,Math.min(a.left,innerWidth-w-12))+'px';p.style.top=Math.max(12,up?a.top-h-8:Math.min(a.bottom+8,innerHeight-h-12))+'px';p.style.setProperty('--oy',up?'100%':'0%');p.style.setProperty('--ox',(a.left+a.width/2-parseFloat(p.style.left))+'px');};
    const away=e=>{if(!p.contains(e.target)&&!e.composedPath().includes(p))p.hidePopover();};
    p.addEventListener('toggle',e=>{if(e.newState==='closed'){closedAt=performance.now();closedBy=anchor;anchor.setAttribute('aria-expanded','false');removeEventListener('scroll',away,true);removeEventListener('resize',shut);setTimeout(()=>p.remove(),360);}});
    const shut=()=>p.hidePopover();addEventListener('scroll',away,true);addEventListener('resize',shut);
    p.open=()=>{p.showPopover();place();};p.place=place;return p;
  }
  const fire=el=>{for(const t of ['input','change'])el.dispatchEvent(new Event(t,{bubbles:true}));};
  const arrows=(p,cols=1)=>p.addEventListener('keydown',e=>{const step={ArrowDown:cols,ArrowUp:-cols,ArrowRight:cols>1?1:0,ArrowLeft:cols>1?-1:0}[e.key];if(!step)return;e.preventDefault();const all=[...p.querySelectorAll('.jx-opt,.jx-grid button')].filter(b=>!b.disabled),i=all.indexOf(root.activeElement);all[Math.max(0,Math.min(all.length-1,i+step))]?.focus();});
  function openList(sel,btn){
    const p=pop(btn,'');if(!p)return;p.setAttribute('role','listbox');const fav=sel.id==='entry'?card.getFavoriteVehicle?.():null;
    for(const o of sel.options){const add=o.value==='__add__',b=mk('button','jx-opt'+(add?' add':''),`${add?PLUS:''}<span>${esc(o.textContent)}</span>${fav&&o.value===fav?STAR:''}${add?'':CK}`);b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===sel.value&&!add));b.disabled=o.disabled;
      b.onclick=()=>{p.hidePopover();if(sel.value!==o.value||add){sel.value=o.value;fire(sel);}btn.focus();};p.append(b);}
    p.style.minWidth=Math.max(200,btn.offsetWidth)+'px';arrows(p);p.open();(p.querySelector('[aria-selected=true]')||p.querySelector('button'))?.focus({focusVisible:false});
  }
  const today=()=>card.currentPeriodDate?.()||new Date().toLocaleDateString('sv-SE');
  function openCalendar(inp,btn){
    const p=pop(btn,'jx-cal');if(!p)return;let [y,m]=(inp.value||today()).split('-').map(Number);const head=mk('div','jx-head',`<button type="button" aria-label="이전 달">${L}</button><b aria-live="polite"></b><button type="button" aria-label="다음 달">${R}</button>`);let grid=null;
    const pick=v=>{p.hidePopover();if(inp.value!==v){inp.value=v;fire(inp);}btn.focus();};
    const draw=dir=>{head.querySelector('b').textContent=`${y}년 ${m}월`;const g=mk('div','jx-grid','<small>일</small><small>월</small><small>화</small><small>수</small><small>목</small><small>금</small><small>토</small>');g.style.setProperty('--dir',dir);
      for(let i=new Date(y,m-1,1).getDay();i--;)g.append(document.createElement('span'));
      for(let d=1,n=new Date(y,m,0).getDate();d<=n;d++){const v=`${y}-${pad(m)}-${pad(d)}`,b=mk('button',(v===inp.value?'sel ':'')+(v===today()?'now':''),d);b.type='button';b.setAttribute('aria-label',`${m}월 ${d}일`);b.disabled=!!(inp.max&&v>inp.max)||!!(inp.min&&v<inp.min);b.onclick=()=>pick(v);g.append(b);}
      grid?grid.replaceWith(g):p.append(head,g);grid=g;};
    const move=n=>{const d=new Date(y,m-1+n,1);y=d.getFullYear();m=d.getMonth()+1;draw(n);p.place();};head.firstChild.onclick=()=>move(-1);head.lastChild.onclick=()=>move(1);
    draw(0);const foot=mk('div','jx-foot','<button type="button">오늘</button>');foot.firstChild.onclick=()=>pick(today());p.append(foot);arrows(p,7);p.open();grid.querySelector('.sel,.now')?.focus({focusVisible:false});
  }
  function openMonth(inp,btn){
    const p=pop(btn,'jx-cal');if(!p)return;const year=card.scope==='year',now=today(),ny=+now.slice(0,4);let y=+String(inp.value||now).slice(0,4);
    const head=mk('div','jx-head',`<button type="button" aria-label="이전">${L}</button><b></b><button type="button" aria-label="다음">${R}</button>`);let grid=null;
    const pick=v=>{p.hidePopover();if(inp.value!==v){inp.value=v;fire(inp);}btn.focus();};
    const draw=dir=>{const g=mk('div','jx-grid mo');g.style.setProperty('--dir',dir);head.querySelector('b').textContent=year?`${y-8}년 ~ ${y}년`:y+'년';head.lastChild.disabled=y>=ny;
      for(let i=0;i<12-(year?3:0);i++){const v=year?String(y-8+i):`${y}-${pad(i+1)}`,b=mk('button',(v===inp.value?'sel ':'')+(v===now.slice(0,year?4:7)?'now':''),year?v+'년':`${i+1}월`);b.type='button';b.disabled=v>now.slice(0,year?4:7);b.onclick=()=>pick(v);g.append(b);}
      grid?grid.replaceWith(g):p.append(head,g);grid=g;};
    const move=n=>{y=Math.min(ny,y+n*(year?9:1));draw(n);};head.firstChild.onclick=()=>move(-1);head.lastChild.onclick=()=>move(1);if(year)y=ny;draw(0);arrows(p,3);p.open();grid.querySelector('.sel,.now')?.focus({focusVisible:false});
  }
  function openTime(inp,btn){
    const p=pop(btn,'jx-time');if(!p)return;const d=new Date();let [h,mi]=(inp.value||`${pad(d.getHours())}:${pad(d.getMinutes())}`).split(':').map(Number);
    const cols=mk('div','jx-cols'),col=(n,get,set,name)=>{const c=mk('div','jx-col',Array.from({length:n},(_,i)=>`<button type="button" tabindex="-1" data-u="${name}">${pad(i)}</button>`).join(''));c.tabIndex=0;c.setAttribute('role','listbox');c.setAttribute('aria-label',name);
      const mark=()=>[...c.children].forEach((b,i)=>b.classList.toggle('sel',i===get()));c.onclick=e=>{const i=[...c.children].indexOf(e.target.closest('button'));if(i>=0)c.scrollTo({top:i*44,behavior:quiet()?'auto':'smooth'});};
      c.onscroll=()=>{const i=Math.max(0,Math.min(n-1,Math.round(c.scrollTop/44)));if(i!==get()){set(i);mark();}};c.onkeydown=e=>{const s={ArrowDown:1,ArrowUp:-1}[e.key];if(s){e.preventDefault();c.scrollTop+=s*44;}};c.start=()=>{c.scrollTop=get()*44;mark();};return c;};
    const a=col(24,()=>h,i=>h=i,'시'),b=col(60,()=>mi,i=>mi=i,'분');cols.append(a,b);const foot=mk('div','jx-foot','<button type="button">비우기</button><button type="button" class="btn-record-primary">확인</button>');
    const put=v=>{p.hidePopover();if(inp.value!==v){inp.value=v;fire(inp);}btn.focus();};foot.firstChild.onclick=()=>put('');foot.lastChild.onclick=()=>put(`${pad(h)}:${pad(mi)}`);p.append(cols,foot);p.open();a.start();b.start();a.focus({focusVisible:false});
  }
  const DOW='일월화수목금토';
  function enhance(el){
    if(el.jx||el.closest('.jx-pop'))return;const kind=el.id==='month'?'month':el.tagName==='SELECT'?'list':el.type==='date'?'date':el.type==='time'?'time':null;if(!kind)return;el.jx=true;
    const btn=mk('button','jx-pick',`<span></span>${kind==='date'?CAL:kind==='time'?CLK:CH}`);btn.type='button';btn.setAttribute('aria-haspopup',kind==='list'?'listbox':'dialog');btn.setAttribute('aria-expanded','false');
    const label=el.getAttribute('aria-label')||[...(el.closest('label')?.childNodes||[])].filter(n=>n.nodeType===3).map(n=>n.data.trim()).join(' ');
    const proto=Object.getPrototypeOf(el),desc=Object.getOwnPropertyDescriptor(proto,'value'),span=btn.firstChild;
    const sync=()=>{const v=desc.get.call(el);let t='';if(kind==='list')t=el.selectedOptions[0]?.textContent||'';else if(v){if(kind==='month')t=card.scope==='year'||v.length===4?v+'년':`${v.slice(0,4)}년 ${+v.slice(5,7)}월`;else if(kind==='date'){const d=new Date(v+'T00:00');t=`${+v.slice(0,4)===new Date().getFullYear()?'':v.slice(2,4)+'년 '}${+v.slice(5,7)}월 ${+v.slice(8)}일${+v.slice(0,4)===new Date().getFullYear()?` (${DOW[d.getDay()]})`:''}`;}else{const h=+v.slice(0,2);t=`${h<12?'오전':'오후'} ${h%12||12}:${v.slice(3,5)}`;}}
      if(span.textContent!==(t||'선택'))span.textContent=t||(kind==='time'?'모름':'선택');span.classList.toggle('none',!t);btn.disabled=el.disabled;btn.hidden=el.hidden;btn.setAttribute('aria-label',`${label} ${t||'선택 안 함'}`.trim());btn.classList.toggle('auto-filled',el.classList.contains('auto-filled'));};
    Object.defineProperty(el,'value',{configurable:true,get(){return desc.get.call(this);},set(v){desc.set.call(this,v);sync();}});
    el.before(btn);el.classList.add('jx-src');el.tabIndex=-1;el.setAttribute('aria-hidden','true');el.focus=o=>btn.focus(o);
    btn.onclick=e=>{e.preventDefault();e.stopPropagation();({list:openList,date:openCalendar,time:openTime,month:openMonth})[kind](el,btn);};btn.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&btn.getAttribute('aria-expanded')==='false'){e.preventDefault();btn.click();}});
    for(const t of ['input','change'])el.addEventListener(t,sync);el.form?.addEventListener('reset',()=>setTimeout(sync));new MutationObserver(()=>{if(!el.classList.contains('jx-src'))el.classList.add('jx-src');sync();}).observe(el,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','class','type']});sync();
  }

  /* ---------- 옮겨 다니는 선택 표시 ---------- */
  const GROUPS='.tabs,.period-segmented,#page2 .distance-choices,.tank-switch,#settingsNav';
  function indicator(g){
    if(g.jxInd)return;const ind=g.jxInd=mk('i','jx-ind');ind.setAttribute('aria-hidden','true');g.prepend(ind);let ready=false;
    const move=()=>{const on=g.querySelector('[aria-selected=true],[aria-pressed=true],button.active,label:has(input:checked)');if(!on||!on.offsetWidth){ind.style.opacity=0;ready=false;return;}if(!ready)ind.style.transition='none';ind.style.opacity=1;ind.style.width=on.offsetWidth+'px';ind.style.height=on.offsetHeight+'px';ind.style.transform=`translate(${on.offsetLeft}px,${on.offsetTop}px)`;if(!ready){ind.offsetWidth;ind.style.transition='';ready=true;}};
    new MutationObserver(move).observe(g,{subtree:true,attributes:true,attributeFilter:['class','aria-selected','aria-pressed']});g.addEventListener('change',move);new ResizeObserver(move).observe(g);
  }

  /* 설정 메뉴: 고른 항목이 늘 보이게 */
  const nav=$('settingsNav');if(nav)new MutationObserver(()=>{const on=nav.querySelector('button.active');if(on&&nav.scrollWidth>nav.clientWidth)nav.scrollTo({left:on.offsetLeft-(nav.clientWidth-on.offsetWidth)/2,behavior:quiet()?'auto':'smooth'});}).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});

  /* ---------- 설명 풍선·입력 안내 ---------- */
  const tip=mk('div','jx-tip');tip.popover='manual';
  function showTip(el,text,bad){(el.closest('dialog[open]')||shell).append(tip);tip.textContent=text;tip.classList.toggle('bad',!!bad);if(tip.matches(':popover-open'))tip.hidePopover();tip.showPopover();const a=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.max(10,Math.min(a.left+a.width/2-w/2,innerWidth-w-10))+'px';const lab=bad&&el.closest('label');if(lab){const b=lab.getBoundingClientRect();tip.style.left=Math.max(10,b.right-w)+'px';if(a.top-h-3>8){tip.style.top=a.top-h-3+'px';return;}}const top=(lab||el).getBoundingClientRect().top;tip.style.top=(top-h-(bad?3:9)>8?top-h-(bad?3:9):a.bottom+9)+'px';}
  const hideTip=()=>{clearTimeout(hideTip.t);if(tip.isConnected&&tip.matches(':popover-open'))tip.hidePopover();};
  root.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||tip.classList.contains('bad')&&tip.matches(':popover-open'))return;const el=e.target.closest?.('[data-tip]');if(!el){hideTip();return;}clearTimeout(hideTip.t);hideTip.t=setTimeout(()=>el.isConnected&&showTip(el,el.dataset.tip),el.ownerSVGElement?40:420);});
  card.addEventListener('pointerleave',hideTip);root.addEventListener('pointerdown',()=>hideTip(),true);root.addEventListener('scroll',hideTip,true);
  const WHY=v=>v.valueMissing?'입력해 주세요':v.rangeUnderflow||v.rangeOverflow?'입력할 수 있는 범위를 벗어났어요.':v.customError?'':'입력한 값을 확인해 주세요.';
  let firstBad=null;root.addEventListener('invalid',e=>{const el=e.target;e.preventDefault();if(firstBad)return;firstBad=el;const text=WHY(el.validity)||el.validationMessage;requestAnimationFrame(()=>{firstBad=null;const at=el.jx?el.previousElementSibling:el;at.scrollIntoView({block:'center',behavior:'auto'});at.focus();const err=$('recordError');if(err&&el.form===$('recordForm'))err.textContent='';showTip(at,text,true);clearTimeout(hideTip.t);hideTip.t=setTimeout(hideTip,3200);});},true);
  const titles=n=>{for(const el of n.matches?.('[title]')?[n,...n.querySelectorAll('[title]')]:n.querySelectorAll?.('[title]')||[]){if(el.title){el.dataset.tip=el.title;if(!el.getAttribute('aria-label')&&!el.textContent.trim())el.setAttribute('aria-label',el.title);}el.removeAttribute('title');}
    for(const t of n.querySelectorAll?.('svg title')||[]){const p=t.parentNode;if(p.tagName!=='svg'||p.id==='donut')p.dataset.tip=t.textContent.trim();if(!p.getAttribute('aria-label'))p.setAttribute('aria-label',t.textContent.trim());t.remove();}};

  const scan=n=>{if(n.nodeType!==1)return;const q=s=>n.matches(s)?[n,...n.querySelectorAll(s)]:[...n.querySelectorAll(s)];q('select,input').forEach(enhance);q(GROUPS).forEach(indicator);titles(n);q('input[type=range]').forEach(fill);};
  const rangeValue=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  const fill=r=>{if(!r.jxRange){r.jxRange=true;Object.defineProperty(r,'value',{configurable:true,get(){return rangeValue.get.call(this);},set(v){rangeValue.set.call(this,v);fill(this);}});new MutationObserver(()=>fill(r)).observe(r,{attributes:true,attributeFilter:['min','max','value']});}const min=+r.min||0,max=+r.max||100;r.style.setProperty('--f',Math.max(0,Math.min(100,(r.value-min)/(max-min)*100))+'%');};
  root.addEventListener('input',e=>{if(e.target.type==='range')fill(e.target);});
  /* 숫자 칸에는 숫자만. 일부 안드로이드 숫자판의 -, e, 공백과 PC 자판의 글자를 막는다. */
  root.addEventListener('beforeinput',e=>{const m=e.target.inputMode,bad=m==='numeric'?/\D/g:m==='decimal'?/[^\d.]/g:null;if(!bad||!e.data||!/^insert(Text|CompositionText)$/.test(e.inputType))return;const keep=e.data.replace(bad,'');if(keep===e.data)return;e.preventDefault();if(keep&&e.cancelable)document.execCommand('insertText',false,keep);},true);
  scan(shell);new MutationObserver(list=>{for(const m of list){if(m.type==='attributes'){if(m.target.title)titles(m.target);}else for(const n of m.addedNodes)scan(n);}}).observe(shell,{childList:true,subtree:true,attributes:true,attributeFilter:['title']});

  /* ---------- 불러오는 중 ---------- */
  let last=0,pressed=null,timer=0,since=0;
  root.addEventListener('click',e=>{last=performance.now();pressed=e.composedPath().find(n=>n.tagName==='BUTTON');},true);root.addEventListener('change',()=>{last=performance.now();},true);
  const LABEL=()=>$('recordDialog')?.open?'저장한 기록을 반영하는 중이에요':'기록을 불러오는 중이에요';
  new MutationObserver(()=>{const on=card.hasAttribute('data-loading');clearTimeout(timer);
    if(on){if(performance.now()-last<900||!card.data){const b=pressed;timer=setTimeout(()=>{since=performance.now();root.querySelector('.jx-load span').textContent=LABEL();card.setAttribute('data-busy','');if(b?.isConnected&&b.matches('#previous,#next,#ledgerSort,#periodPrev,#periodNext,#periodCurrent'))b.classList.add('jx-wait');},card.data?140:0);}}
    else{const end=()=>{card.removeAttribute('data-busy');if(card.data||$('message')?.classList.contains('error'))card.removeAttribute('data-first');for(const b of root.querySelectorAll('.jx-wait'))b.classList.remove('jx-wait');};card.hasAttribute('data-busy')?timer=setTimeout(end,Math.max(0,320-(performance.now()-since))):end();}
  }).observe(card,{attributes:true,attributeFilter:['data-loading']});

  /* ---------- 화면 전환과 숫자 ---------- */
  const number=el=>{const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let n;n=walk.nextNode();){const m=n.data.match(/^(\s*)([\d,]+(?:\.\d+)?)/);if(!m||+m[2].replace(/,/g,'')<10)continue;const end=+m[2].replace(/,/g,''),dec=(m[2].split('.')[1]||'').length,tail=n.data.slice(m[0].length),low=10**(String(Math.trunc(end)).length-1),from=Math.max(low,end*.55),t0=performance.now();
      const step=t=>{if(!n.isConnected)return;const k=Math.min(1,(t-t0)/750),v=k===1?end:from+(end-from)*(1-(1-k)**4);n.data=m[1]+v.toLocaleString('ko-KR',{minimumFractionDigits:dec,maximumFractionDigits:dec})+tail;if(k<1)requestAnimationFrame(step);};requestAnimationFrame(step);return;}};
  let key='',off=0;
  function play(dir){
    clearTimeout(off);shell.classList.remove('jx-go');shell.style.setProperty('--dir',dir);
    const page=$('page'+card.tab);if(!page)return;for(const g of [page.querySelectorAll('.panel'),page.querySelectorAll('.trend-card'),page.querySelectorAll('tbody tr'),page.querySelectorAll('.recent-expense-row'),page.querySelectorAll('.cost-row')])g.forEach((e,i)=>e.style.setProperty('--i',i));
    shell.offsetWidth;shell.classList.add('jx-go');off=setTimeout(()=>shell.classList.remove('jx-go'),1500);
    if(!quiet())page.querySelectorAll('#headline .accent,.stat strong,.cost-amount,.cost-total-amount,.compare-value').forEach(number);
  }
  const state=()=>[card.entry,card.scope,$('month')?.value,card.offset,card.ledgerFilterKey?.()].join('|');
  let order='';card.addEventListener('journal-rendered',()=>{for(const tr of $('records')?.rows||[])tr.classList.toggle('jx-edit',!!tr.querySelector('[data-action=edit]'));const k=state();if(k===key)return;const m=$('month')?.value||'';const dir=!order||m===order?0:m>order?1:-1;order=m;key=k;play(dir);});

  /* ---------- 기기 맞춤 ---------- */
  let fitRaf=0;const fitNow=()=>{fitBox();tightRows();};const fitBox=()=>{
    fitRaf=0;const w=card.clientWidth,h=window.innerHeight,page=$('page'+card.tab);if(!w||!h)return;
    const mode=w<=600?'':h<=640&&w>h?'short':w>=860&&w>h?'land':'tall',z=mode==='land'?Math.min(1.7,Math.max(1,Math.min(w/1400,h/860))):mode==='tall'?Math.min(1.4,Math.max(1,w/900)):1,host=card.getRootNode().host;
    if(mode)card.dataset.fit=mode;else delete card.dataset.fit;card.toggleAttribute('data-row',mode!==''&&w/z>=1160);card.toggleAttribute('data-all',mode==='short'&&h>=540&&w>=960);
    for(const el of [card,host])el?.style.setProperty('--z',z.toFixed(3));if(host){if(mode)host.dataset.fit=mode;else delete host.dataset.fit;}
    if(!mode){const at=root.querySelector('.shell').getBoundingClientRect().top-(host||card).getBoundingClientRect().top;card.style.setProperty('--rest',`calc(100dvh - ${Math.max(0,Math.round(at))}px)`);}
    if(!mode||!page)return;const top=page.getBoundingClientRect().top-(host||card).getBoundingClientRect().top;
    card.style.setProperty('--fit',Math.max(240,Math.floor((h-top-(mode==='short'?17:25*z))/z))+'px');
    const d=$('donutPanel');if(card.tab===0){const cw=d.clientWidth-52,ch=d.clientHeight-50;const n=d.querySelectorAll('.list-row').length;d.classList.toggle('slim',cw<=420);d.classList.toggle('many',n>3&&n*56>ch-30);d.classList.toggle('col',cw<=420&&ch>=400&&d.querySelectorAll('.list-row').length<=3);}
    const map=card.trendsMapInstance;if(map&&card.tab===1)requestAnimationFrame(()=>map.invalidateSize?.({pan:false}));
  };
  /* 지출 목록: 이름·건수와 금액이 닿으면 건수, 도넛, 글자 순으로 줄인다. 숫자 길이에 상관없이 겹치지 않는다. */
  const textRight=el=>{const range=document.createRange();range.selectNodeContents(el);return range.getBoundingClientRect().right;};
  const tightRows=()=>{const d=$('donutPanel');if(!d||card.tab!==0||!d.offsetWidth)return;d.classList.remove('t1','t2','t3');
    const touch=()=>[...d.querySelectorAll('.list-row')].some(row=>{const amount=row.lastElementChild,name=row.firstElementChild;return amount!==name&&textRight(name)+8>amount.getBoundingClientRect().left;});
    for(const step of ['t1','t2','t3']){if(!touch())return;d.classList.add(step);}};
  const fitSoon=()=>{if(!fitRaf)fitRaf=requestAnimationFrame(fitNow);};
  new ResizeObserver(fitSoon).observe(card);window.addEventListener('resize',fitSoon);card.addEventListener('journal-rendered',fitSoon);fitNow();
  const tabTo=card.selectTab.bind(card);card.selectTab=i=>{const was=card.tab;tabTo(i);fitNow();if(was!==i&&!card.dataset.fit)(card.getRootNode().host||card).scrollIntoView({block:'start'});if(was!==i)play(i>was?1:-1);};
  $('tabAdd')?.addEventListener('click',()=>root.querySelector('.btn-record-primary')?.click());
  $('records')?.addEventListener('click',e=>{if(e.target.closest('button,a,input,summary')||getSelection()?.toString())return;e.target.closest('tr')?.querySelector('[data-action=edit]')?.click();});
  root.addEventListener('pointerdown',e=>{const d=$('ledgerDropdown');if(d?.open&&!e.composedPath().includes(d))d.open=false;});
}
