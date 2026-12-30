// Drive replay: a full page of its own that plays the one drive whose play button was pressed in the trip list.
// The order follows the Arteon replay screen (video + map, transport, instruments); colours, font and radii come
// from the dashboard's --o-* tokens. Phones get a short list of values instead of dials.
// Written for this project; contains no code from the Arteon or sunnypilot screens.
const API='/api/carrot_ha/v1/replay/',POLL_MS=60000;
const f=(v,d=0)=>v==null||!Number.isFinite(v)?'—':(+v.toFixed(d)||0).toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
const clock=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`};
const hm=(t,timeZone)=>new Date(t).toLocaleTimeString('ko-KR',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),dayOf=(t,timeZone)=>new Date(t).toLocaleDateString('sv-SE',{timeZone});
// English text for the Korean source strings.
export const EN={'리플레이':'Replay','주행 기록을 불러오는 중입니다.':'Loading replays.','주행 기록을 불러오지 못했습니다.':'Could not load replays.','주행':'Drive',
'설정':'Set','기록 HUD':'Recorded HUD','오픈파일럿 요구 가감속 / 브레이크 / 가속 페달':'openpilot demand / brake / accelerator','주행 로그 기반 HUD 켜기 / 끄기':'Recorded HUD on / off','영상 전체 화면':'Full screen','재생 위치':'Position','−10초':'−10 s','+10초':'+10 s','재생':'Play','일시 정지':'Pause','재생 배속':'Speed','배':'×','속도':'Speed','배터리 출력':'Battery power','배터리 사용':'Battery use','회생 충전':'Regeneration','기어':'Gear','고전압 배터리':'HV battery','주행 속도':'Speed','최고':'Max','속도 그래프에서 재생 위치 선택':'Choose a position on the speed chart','횡 G':'Lateral','종 G':'Longitudinal',
'배터리 온도':'Battery temperature','셀 최저':'Cell min','대표':'Pack','셀 최고':'Cell max','전력 사용':'Power use','공조·보조 전력':'Climate and auxiliary','외기 온도':'Outside','전비 · 잔량':'Efficiency · charge','남은 배터리':'Battery left','셀 전압 차':'Cell spread','회생':'Regen','페달':'Pedals','가속':'Accel.','브레이크':'Brake',
'주행 기록으로 돌아가기':'Back to trips','주행 이벤트':'Drive events','닫기':'Close','선택하면 2초 전부터 재생합니다.':'Plays from 2 seconds before the event.','전체':'All','오픈파일럿':'openpilot','차선':'Lane','알림':'Alerts','배터리 잔량':'Charge','공조·보조':'Climate','이벤트':'Events','개':'','오픈파일럿 켜짐':'openpilot on','오픈파일럿 꺼짐':'openpilot off','차선 변경 왼쪽':'Lane change left','차선 변경 오른쪽':'Lane change right','차선 변경':'Lane change',
'위치 기록이 없습니다.':'No location record.','두 손가락으로 지도를 움직이세요':'Use two fingers to move the map','영상을 불러오지 못했습니다.':'Could not load the video.','주행 카메라':'Road camera','구간':'Zone','분':'min','이 주행의 리플레이가 아직 없습니다.':'No replay for this drive yet.','콤마가 HA에 연결되면 자동으로 전송됩니다.':'It is sent automatically when the comma is connected to HA.','자동 전송이 꺼져 있습니다. HA에서 ‘주행 리플레이 자동 전송’을 켜 주세요.':'Automatic transfer is off. Turn on the replay transfer switch in HA.','이 주행은 {n}분이 아직 도착하지 않아 건너뜁니다.':'{n} min of this drive have not arrived yet and are skipped.','영상 불러오는 중':'Loading video','주행 데이터 불러오는 중':'Loading drive data',};
const I={prev:'<path d="m14.5 6-6 6 6 6"/>',next:'<path d="m9.5 6 6 6-6 6"/>',cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',full:'<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>',list:'<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',x:'<path d="m6.5 6.5 11 11m0-11-11 11"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// Turn signal and blind spot, drawn for the left side; the right side is mirrored.
const car=(x,y)=>`<path fill-rule="evenodd" d="M${x+5} ${y}h4a5 5 0 0 1 5 5v14a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4v-14a5 5 0 0 1 5-5zM${x+4.4} ${y+5}h5.2a1.6 1.6 0 0 1 1.6 1.7l-.3 2a1.2 1.2 0 0 1-1.2 1h-5.4a1.2 1.2 0 0 1-1.2-1l-.3-2a1.6 1.6 0 0 1 1.6-1.7zM${x+4.3} ${y+16}h5.4a1.2 1.2 0 0 1 1.2 1.2v1.3a1.2 1.2 0 0 1-1.2 1.2h-5.4a1.2 1.2 0 0 1-1.2-1.2v-1.3a1.2 1.2 0 0 1 1.2-1.2z"/>`;
const side=k=>`<div class="side ${k}"><svg class="sig" viewBox="0 0 50 50"><path d="M4.4 22.6 20.6 7.2c2.2-2 5.4-.6 5.4 2.4V16h15.5a4.5 4.5 0 0 1 4.5 4.5v9a4.5 4.5 0 0 1-4.5 4.5H26v6.4c0 3-3.2 4.4-5.4 2.4L4.4 27.4a3.3 3.3 0 0 1 0-4.8z"/></svg><svg class="bsd" viewBox="0 0 50 54">${car(33,2)}${car(3,29)}<path class="w" d="M26 24a9 9 0 0 0 9 9M20 24a15 15 0 0 0 15 15"/></svg></div>`;

// Phones: only what is worth reading below the video, without dials.
const PHONE=q=>`${q}{.m{display:grid}.wrap .inst{display:block;margin:16px 0 0;padding:0;border:0}.inst .meters,.inst .g,.wrap .four{display:none}#tr{height:60px;margin:6px 0 4px}}`;
const CSS=`
:host{display:block;container-type:inline-size;color:var(--o-ink);font-variant-numeric:tabular-nums}
*{box-sizing:border-box}button,select{font:inherit;color:inherit}svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
button:focus-visible,select:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--o-accent);outline-offset:2px}
.wrap{max-width:1280px;margin:auto;padding:0 max(20px,env(safe-area-inset-right)) calc(40px + env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left))}[hidden]{display:none!important}.st{margin:0 0 14px;font-size:12.5px;color:var(--o-muted)}
.top{position:sticky;top:0;z-index:20;display:grid;grid-template-columns:40px minmax(0,1fr) 40px;align-items:center;gap:8px;margin:0 -6px 14px;padding:calc(10px + env(safe-area-inset-top)) 0 10px;background:var(--o-bg);text-align:center}.top .b.ic{width:40px;height:40px;background:none}.top .b.ic svg{width:22px;height:22px}.top h2{margin:0;overflow:hidden;font-size:17px;font-weight:700;letter-spacing:-.02em;line-height:1.3;text-overflow:ellipsis;white-space:nowrap}.top p{margin:1px 0 0;overflow:hidden;color:var(--o-muted);font-size:12.5px;line-height:1.35;text-overflow:ellipsis;white-space:nowrap}
.r{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.sb{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.b,select{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px;border:0;border-radius:999px;background:color-mix(in srgb,var(--o-ink) 7%,transparent);font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}.b:hover:not(:disabled){background:color-mix(in srgb,var(--o-ink) 12%,transparent)}.b.ic{padding:0;width:38px;justify-content:center}.b:disabled{opacity:.35;cursor:default}.b.main{background:var(--o-ink);color:var(--o-bg);min-width:92px;justify-content:center}.b.on{background:color-mix(in srgb,var(--o-accent) 14%,transparent);color:var(--o-accent)}
select{appearance:none;padding-right:34px;max-width:100%;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238b919a' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='m7 10 5 5 5-5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;background-size:16px}select option{background:var(--o-surface-2);color:var(--o-ink)}
.cols{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(0,1fr);gap:14px}
.view{position:relative;border-radius:var(--o-r);overflow:hidden;background:#050607;aspect-ratio:1344/760;color:#f4f6f8;cursor:pointer}
.pic{position:absolute;inset:0;margin:auto;aspect-ratio:1344/760;max-width:100%;max-height:100%}.view:fullscreen{border-radius:0;aspect-ratio:auto}.view:fullscreen .pic{width:min(100vw,calc(100vh*1344/760));height:auto}
.view video,.view canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}.view video{opacity:0}.view video.on{opacity:1}.view canvas{pointer-events:none}
.hud{border-radius:inherit}.shade{position:absolute;inset:0 0 auto;height:38%;background:linear-gradient(180deg,rgba(0,0,0,.55),transparent);pointer-events:none}.hud{pointer-events:none}.view.nohud .hud{display:none}
.set{position:absolute;left:14px;top:14px;min-width:66px;padding:7px 10px 8px;border-radius:var(--o-r-sm);background:rgba(18,20,24,.6);backdrop-filter:blur(12px);text-align:center}.set small{display:block;font-size:11px;font-weight:600;opacity:.75}.set b{font-size:23px;font-weight:700;letter-spacing:-.03em}.set.on small{color:#7fb0ff;opacity:1}
.spd{position:absolute;left:50%;top:10px;transform:translateX(-50%);text-align:center;text-shadow:0 1px 8px rgba(0,0,0,.6)}.spd b{display:block;font-size:54px;line-height:1;font-weight:700;letter-spacing:-.04em}.spd span{font-size:12.5px;font-weight:600;opacity:.78}
.side{position:absolute;left:50%;top:49px;width:42px;height:42px;margin-left:-21px;transform:translateX(-80px)}.side.right{transform:translateX(80px) scaleX(-1)}.side svg{position:absolute;inset:0;width:100%;height:100%;stroke:none;opacity:0}.side .sig{fill:#1fe06f;filter:drop-shadow(0 0 7px rgba(31,224,111,.75))}.side .bsd{transform:translateX(-50px);fill:#ff7a1a;filter:drop-shadow(0 0 7px rgba(255,122,26,.75))}.side .w{fill:none;stroke:#ff7a1a;stroke-width:3.4}
.edge{position:absolute;inset:0;border:var(--edge,6px) solid #2f7bff;border-radius:inherit;opacity:0;transition:opacity .2s}.edge.on{opacity:1}.edge.half{opacity:.5}
.sign{position:absolute;right:16px;top:14px;display:none;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:650;text-shadow:0 1px 4px #000}.sign.on{display:flex}.sign b{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#111;border:5px solid #e5383b;font-size:19px;font-weight:750;text-shadow:none}
.ped{position:absolute;right:12px;bottom:12px;display:flex;gap:9px;padding:9px 11px;border-radius:var(--o-r-sm);background:rgba(18,20,24,.6);backdrop-filter:blur(12px)}.ped div{display:grid;justify-items:center;gap:4px;font-size:10px;font-weight:650}.ped span{position:relative;width:8px;height:46px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}.ped i{position:absolute;left:0;right:0;bottom:0}
.view .alert{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);max-width:52%;padding:9px 16px;border-radius:var(--o-r-sm);background:rgba(18,20,24,.8);text-align:center;font-size:14px;font-weight:650;display:none;pointer-events:none}.view .alert.on{display:block}.view .alert small{display:block;font-size:12px;font-weight:500;opacity:.75}
.load{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;opacity:0;transition:opacity .2s}.load.on,.load.data{opacity:1;transition-delay:.35s}.load::before{content:attr(data-text);padding:8px 14px;border-radius:999px;background:rgba(18,20,24,.8);font-size:12.5px;font-weight:600;white-space:nowrap}.load::after{content:'';position:absolute;inset:auto 0 0;height:3px;background:var(--o-accent)}
.map{position:relative;isolation:isolate;border-radius:var(--o-r);overflow:hidden;min-height:180px;background:color-mix(in srgb,var(--o-ink) 4%,var(--o-bg)) linear-gradient(var(--o-line) 1px,transparent 1px) 0 0/44px 44px;font:inherit}.map .leaflet-tile-pane{filter:var(--o-map-filter)}.hint{position:absolute;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.45);color:#fff;font-size:14px;font-weight:650;text-align:center;opacity:0;pointer-events:none;transition:opacity .2s}.hint.show{opacity:1}.map .leaflet-control-attribution{background:color-mix(in srgb,var(--o-surface-2) 80%,transparent);color:var(--o-muted);font-size:10px;margin:0 12px 6px 0!important;border-radius:6px}.map .leaflet-control-attribution a{color:inherit}.map .leaflet-container{position:absolute;inset:0;background:none;font:inherit}.map .none{position:absolute;inset:0;display:grid;place-items:center;z-index:500}.map small{position:absolute;right:12px;bottom:10px;z-index:500;font-size:11px;color:var(--o-faint);pointer-events:none}.map .leaflet-bar{border:0;box-shadow:none}.map .leaflet-bar a{background:var(--o-surface-2);color:var(--o-ink);border-color:var(--o-line)}
.ctl{margin-top:14px;display:grid;grid-template-columns:minmax(0,1fr);gap:8px}#seek{min-width:0}#now{font-size:17px;font-weight:700;letter-spacing:-.01em}#clip{font-size:12.5px;color:var(--o-muted)}#clip::before{content:attr(data-l)}
#seek{appearance:none;width:100%;height:22px;margin:0;background:none;cursor:pointer;--p:0%}#seek::-webkit-slider-runnable-track{height:8px;border-radius:8px;background:linear-gradient(90deg,var(--o-accent) var(--p),color-mix(in srgb,var(--o-ink) 10%,transparent) var(--p))}#seek::-webkit-slider-thumb{appearance:none;width:18px;height:18px;margin-top:-5px;border-radius:50%;background:var(--o-ink);border:3px solid var(--o-bg);box-shadow:0 0 0 1px var(--o-line-2)}#seek::-moz-range-track{height:8px;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 10%,transparent)}#seek::-moz-range-progress{height:8px;border-radius:8px;background:var(--o-accent)}
.inst{display:grid;grid-template-columns:1.5fr 1.18fr .8fr;align-items:center;gap:30px;margin-top:24px;padding:24px 0;border-top:1px solid var(--o-line)}
.meters{display:flex;align-items:center;justify-content:space-between;gap:12px}
.dial{position:relative;width:158px;height:174px;flex:none}.dial svg{position:absolute;inset:0;width:158px;height:158px;stroke-width:12}.dial path{fill:none}.rail{stroke:color-mix(in srgb,var(--o-ink) 9%,transparent)}path.val{fill:var(--o-accent)!important;stroke:none}path.val.back{fill:var(--o-green)!important}circle.val{stroke:var(--o-accent);transition:stroke .3s}circle.low{stroke:var(--o-amber)}circle.crit{stroke:var(--o-red)}.zero{stroke:var(--o-ink);stroke-width:2.4;stroke-linecap:butt}.dial text{font-size:11px;font-weight:600;fill:var(--o-faint);stroke:none;text-anchor:middle}
.dial .n{font-size:35px;font-weight:700;fill:var(--o-ink)}.regen .n{fill:var(--o-green)}.dial .u{font-size:13.5px;fill:var(--o-muted)}.dial label{position:absolute;left:0;right:0;bottom:0;text-align:center;font-size:12px;font-weight:600;color:var(--o-muted)}
.dt small{display:block;font-size:12.5px;font-weight:600;color:var(--o-muted);margin-bottom:3px;white-space:nowrap}.dt strong{font-size:23px;font-weight:650;letter-spacing:-.03em;white-space:nowrap}.dt strong em{font-style:normal;font-size:12.5px;font-weight:600;color:var(--o-muted);letter-spacing:0;margin-left:2px}.dt+.dt{margin-top:14px}.dt strong{font-variant-numeric:tabular-nums}.dt span{position:relative}.dt .neg::before{content:'−';position:absolute;right:100%}
h3{margin:0;font-size:14px;font-weight:700}.mut{font-size:12px;color:var(--o-muted)}
#tr{position:relative;height:82px;margin:10px 0 6px;cursor:pointer;touch-action:none}#tr svg{width:100%;height:100%;stroke-width:1.8;stroke-linecap:butt}#tr polygon{fill:color-mix(in srgb,var(--o-accent) 14%,transparent);stroke:none}#tr polyline{stroke:var(--o-accent);vector-effect:non-scaling-stroke}#tr i{position:absolute;top:-3px;bottom:0;width:2px;margin-left:-1px;border-radius:2px;background:var(--o-ink)}
.g{display:flex;align-items:center;justify-content:center;gap:28px}.scope{position:relative;width:104px;height:104px;flex:none;border-radius:50%;border:1px solid var(--o-line-2);background:radial-gradient(circle,transparent 24px,var(--o-line-2) 24.5px,transparent 25.5px),linear-gradient(transparent 49.5%,var(--o-line) 49.5% 50.5%,transparent 50.5%),linear-gradient(90deg,transparent 49.5%,var(--o-line) 49.5% 50.5%,transparent 50.5%)}.scope i{position:absolute;left:calc(50% - 6px);top:calc(50% - 6px);width:12px;height:12px;border-radius:50%;background:var(--o-accent)}
.four{display:grid;grid-template-columns:1.15fr 1fr 1.15fr .72fr;border-top:1px solid var(--o-line);padding-top:22px}.c{display:flex;flex-direction:column;gap:14px;min-width:0;padding:0 22px;border-left:1px solid var(--o-line)}.c:first-child{padding-left:0;border:0}.c:last-child{padding-right:0}
.tp{display:flex;align-items:center;justify-content:center;gap:34px;margin:auto 0}.tp .ma{width:116px;flex:none}.tp>div:last-child,.g>div:last-child{min-width:76px}.ma{position:relative;text-align:center}.ma svg{width:100%;max-width:116px;height:auto;aspect-ratio:1;stroke-width:13;display:block;margin:auto}.ma path.val{fill:var(--c)!important}.ma text,.ring text{font-weight:700;fill:var(--o-ink);stroke:none;text-anchor:middle}.ma text{font-size:34px}.ring text{font-size:14px}.ma span{display:block;font-size:12px;color:var(--o-muted);margin-top:-6px}
.bar{height:8px;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 9%,transparent);overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:8px;background:var(--o-accent)}.mid{position:relative}.mid::after{content:'';position:absolute;left:calc(50% - 1px);top:0;width:2px;height:100%;background:var(--o-ink)}.mid i{position:absolute;top:0;left:50%;border-radius:0 8px 8px 0}.mid i.back{border-radius:8px 0 0 8px;background:var(--o-green)}.mr{display:grid;gap:7px;font-size:13px;color:var(--o-muted)}.mr b{color:var(--o-ink);font-weight:650}
.es{display:grid;grid-template-columns:1.15fr 1fr;gap:18px;margin:auto 0;align-items:center}.es .dt{display:grid;gap:7px}.es .dt small{margin:0}.ring{display:grid;justify-items:center;gap:5px;font-size:12px;color:var(--o-muted);text-align:center}.ring small{font-size:12.5px;font-weight:600;white-space:nowrap}.ring b{color:var(--o-ink)}.ring div{position:relative;width:70px;height:70px}.ring svg{width:70px;height:70px;stroke-width:7}
.pc{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:auto 0;text-align:center;font-size:12px;color:var(--o-muted)}.pc b{display:block;color:var(--o-ink);font-size:13.5px}.pc span{display:flex;align-items:flex-end;width:16px;height:68px;margin:7px auto;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 9%,transparent);overflow:hidden}.pc i{display:block;width:100%;height:0;border-radius:8px;background:var(--o-accent)}#brkB{background:var(--o-red)}
.none{padding:26px;font-size:13px;color:var(--o-muted)}
dialog{width:min(460px,calc(100vw - 28px));max-height:min(640px,84vh);padding:22px;border:0;border-radius:var(--o-r);background:var(--o-surface-2);color:var(--o-ink);overflow:hidden}dialog[open]{display:flex;flex-direction:column;gap:14px}dialog::backdrop{background:rgba(0,0,0,.45)}dialog h2{margin:0;font-size:17px}.evl{overflow-y:auto;scrollbar-width:thin}
.ev{display:grid;grid-template-columns:8px 58px 1fr;align-items:center;gap:10px;width:100%;padding:11px 8px;border:0;border-radius:10px;background:none;text-align:left;font-size:14px;cursor:pointer}.ev:hover{background:color-mix(in srgb,var(--o-ink) 6%,transparent)}.ev i{width:8px;height:8px;border-radius:50%;background:var(--o-accent)}.ev.lane i{background:var(--o-green)}.ev.alert i{background:var(--o-amber)}.ev em{font-style:normal;color:var(--o-muted)}
.m{display:none}.m .dt+.dt{margin:0}.m1{grid-template-columns:1fr 1fr;gap:28px;margin-top:18px}.m1 .dt strong{font-size:32px;line-height:1.15}.m1 .dt strong em{font-size:13px}.m1 .bar{margin-top:8px}.m2{grid-template-columns:repeat(4,auto);justify-content:space-between;gap:12px;margin-top:18px}.m2 .dt{min-width:66px}.m2 .dt small{font-size:12px}.m2 .dt strong{font-size:18px}.m2 .dt strong em{font-size:11px}.dt .low{color:var(--o-amber)}.dt .crit{color:var(--o-red)}
${PHONE('@container (max-width:620px)')}${PHONE('@media (max-height:500px) and (pointer:coarse)')}
@container (max-width:1120px){.inst{grid-template-columns:1.35fr 1fr;gap:22px}.g{grid-column:2;grid-row:1}.tb{grid-column:1/-1}.four{grid-template-columns:1fr 1fr;row-gap:26px}.c:nth-child(3){padding-left:0;border:0}.c:nth-child(2){padding-right:0}}
@container (max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}.map{height:180px}}
@container (max-width:620px){.wrap{padding-bottom:calc(20px + env(safe-area-inset-bottom))}.cols{gap:10px}.view,.map{border-radius:16px}.map{height:145px;min-height:145px}.spd b{font-size:36px}.spd span{font-size:11px}.side{top:35px;width:27px;height:27px;margin-left:-13.5px;transform:translateX(-52px)}.side.right{transform:translateX(52px) scaleX(-1)}.side .bsd{transform:translateX(-33px)}.set{left:9px;top:9px;min-width:54px;padding:5px 8px}.set b{font-size:18px}.sign{right:10px;top:9px}.sign b{width:38px;height:38px;border-width:4px;font-size:15px}.ped{right:8px;bottom:8px;padding:6px 8px;gap:7px}.ped span{height:32px}.view .alert{bottom:12px;max-width:48%;padding:7px 12px;font-size:12px}
 .ctl .b:not(.ic),.ctl select{padding-inline:clamp(6px,calc(10cqw - 29px),10px)}.ctl select{padding-right:clamp(24px,calc(12cqw - 17px),30px);background-position:right clamp(6px,calc(10cqw - 27px),11px) center}.b.main{min-width:clamp(54px,calc(40cqw - 82px),74px)}#clip::before{display:none}#ev span b{display:none}.ctl .sb{gap:6px;flex-wrap:nowrap}.ctl .sb .r{flex-wrap:nowrap}.inst{grid-template-columns:minmax(0,1fr)}.g{grid-column:1;grid-row:auto}.meters{flex-wrap:wrap;justify-content:space-around}.meters .rd{display:flex;gap:44px}.meters .rd .dt{margin:0}.four{grid-template-columns:minmax(0,1fr)}.c,.c:nth-child(n){padding:0;border:0}.c+.c{border-top:1px solid var(--o-line);padding-top:20px}}
`;

// Gauges. The power gauge has 0 at 12 o'clock: use fills to the right, regeneration to the left.
const GMAX=150,SMAX=170,GA=135; // the car stops at 160 km/h (164 on the cluster)
const arc=(a,b)=>{const p=d=>{const t=(d-90)*Math.PI/180;return (88+73*Math.cos(t)).toFixed(2)+' '+(88+73*Math.sin(t)).toFixed(2)};return `M${p(a)}A73 73 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${p(b)}`};
const CAP=4.7; // degrees covered by the rounded tip
const fill=(from,deg,round)=>{const n=Math.abs(deg),s=Math.sign(deg);if(n<.05)return '';
  const p=(d,R)=>{const t=(d-90)*Math.PI/180;return (88+R*Math.cos(t)).toFixed(2)+' '+(88+R*Math.sin(t)).toFixed(2)},tip=n>CAP,e=from+deg-(tip?s*CAP:0),L=Math.abs(e-from)>180?1:0,w=s>0?1:0;
  return `M${p(from,79)}A79 79 0 ${L} ${w} ${p(e,79)}${tip?`A6 6 0 0 ${w} `:'L'}${p(e,67)}A67 67 0 ${L} ${1-w} ${p(from,67)}${round?`A6 6 0 0 ${w} ${p(from,79)}`:''}Z`};
const full=x=>x==null?'':fill(-GA,270*Math.min(1,Math.max(0,x)),true);
const dt=(l,i,u)=>`<div class="dt">${l&&`<small>${l}</small>`}<strong><span id="${i}">—</span> <em id="${i}U">${u}</em></strong></div>`;
const mini=(l,i)=>`<div class="ma"><svg viewBox="0 0 176 176"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="${i}A"/><text id="${i}" x="88" y="100.2">—</text></svg><span>${l}</span></div>`;

// What the driver was told, from the log rows of one minute. carrot reports the wrong side for one frame when a lane
// change starts, so anything shorter than .2 s is left out; the rest stays readable for at least 2 s.
export const alerts=H=>{const A=[];let a=null;for(const [t,...x] of H){const m=x[16],text=m?.alertText1||'',more=m?.alertText2||'',key=text+'|'+more;if(a?.key===key)a.to=t+.05;else{a=text?{from:t,to:t+.05,text,more,key}:null;if(a)A.push(a)}}
  const B=A.filter(a=>a.to-a.from>=.2);B.forEach((a,i)=>{a.to=Math.min(Math.max(a.to,a.from+2),B[i+1]?.from??1e9)});return B};

// Acceleration openpilot asks for, -1 to 1. 90% of it is within 0.25 m/s2, so full scale is 1.2.
export const demand=r=>r?.[7]&&typeof r[8]==='number'?Math.max(-1,Math.min(1,r[8]/1.2)):0;
// Path colour for a planned acceleration: blue, amber from -0.2 m/s2, red at -1. The first step is short: blue and amber mix to the grey of an inactive openpilot.
export const brakeTint=a=>{const S=[[-.17,47,123,255],[-.2,255,173,31],[-1,255,77,79]];if(!(a<S[0][0]))return S[0].slice(1);const i=a>S[1][0]?0:1,[p,q]=[S[i],S[i+1]],k=Math.min(1,(p[0]-a)/(p[0]-q[0]));return [1,2,3].map(n=>Math.round(p[n]+(q[n]-p[n])*k))};
// Planned accelerations belong to the first points of the path, one each; the last one holds beyond. Returns its value at 33 heights, bottom first.
export function brakeAhead(r,pr,h,top){
  const A=r[7]&&r[17]?.accel,l=r[13],P=[];if(!A?.length||!(Math.min(...A)<-.17))return null;
  for(let i=0;i*3+2<l.length;i++){const q=pr.at(l[i*3]/100,l[i*3+1]/100,l[i*3+2]/100+pr.H),k=q&&(h-q[1])/(h-top);if(q&&k>(P.at(-1)?.[0]??-1e9))P.push([k,A[Math.min(i,A.length-1)]])}
  return P.length?Array.from({length:33},(_,n)=>{const k=n/32;let j=P.findIndex(p=>p[0]>=k);if(j<0)return P.at(-1)[1];if(!j)return P[0][1];const [a,b]=[P[j-1],P[j]];return a[1]+(b[1]-a[1])*(k-a[0])/(b[0]-a[0])}):null;
}
// Vehicles ahead in the lanes beside us, one entry per radar track. meta.side rows are [side, id, distance, left, relative m/s].
// Standing objects are left out, short gaps are bridged and brief detections dropped, so the numbers do not flicker; .spot is where its label was last drawn.
export const sideCars=H=>{const T=new Map(),out=[];
  for(const r of H)for(const [,id,d,y,v] of r[17]?.side||[]){const k=r[1]+v*3.6;if(!(k>=5)||d<3||d>60)continue;let a=T.get(id);if(!a||r[0]-a.at(-1)[0]>.8){a=[];T.set(id,a);out.push(a)}a.push([r[0],d,y,k])}
  return out.filter(a=>a.at(-1)[0]-a[0][0]>=.5).map(a=>a.map((p,i)=>{const n=a.slice(Math.max(0,i-5),i+6),m=k=>n.reduce((x,q)=>x+q[k],0)/n.length;return [p[0],p[1],m(2),m(3)]}))};
const sideAt=(a,t)=>{const from=a[0][0],to=a.at(-1)[0];if(t<from||t>to)return null;let i=0,j=a.length-1;while(i<j){const m=(i+j+1)>>1;a[m][0]<=t?i=m:j=m-1}
  const p=a[i],n=a[i+1]||p,k=n===p?0:(t-p[0])/(n[0]-p[0]),x=q=>p[q]+(n[q]-p[q])*k;return {car:a,d:x(1),y:x(2),kph:x(3),alpha:Math.min(1,(t-from)/.2,(to-t)/.25)}};

// Road camera of this comma (os04c10): 1344x760, focal 1141.5 px. Points are [x forward, y right, z down] metres.
const FX=1141.5/1344,FY=1141.5/760;
function projector(cal,w,h){
  const [r,p,y,H]=cal,cr=Math.cos(r),sr=Math.sin(r),cp=Math.cos(p),sp=Math.sin(p),cy=Math.cos(y),sy=Math.sin(y);
  const R=[cy*cp,cy*sp*sr-sy*cr,cy*sp*cr+sy*sr,sy*cp,sy*sp*sr+cy*cr,sy*sp*cr-cy*sr,-sp,cp*sr,cp*cr];
  const at=(X,Y,Z)=>{const d=R[0]*X+R[1]*Y+R[2]*Z;if(d<.5)return null;return [w*(.5+FX*(R[3]*X+R[4]*Y+R[5]*Z)/d),h*(.5+FY*(R[6]*X+R[7]*Y+R[8]*Z)/d)]};
  return {at,H};
}
function band(ctx,pr,line,half,dz,maxX,fill){
  const L=[],R=[];let px=null;
  const add=(x,y,z)=>{const a=pr.at(x,y-half,z+dz),b=pr.at(x,y+half,z+dz);if(a&&b){L.push(a);R.push(b)}};
  for(let i=0;i<line.length;i+=3){
    let x=line[i]/100,y=line[i+1]/100,z=line[i+2]/100;
    if(px&&px[0]<2.5&&x>2.5){const k=(2.5-px[0])/(x-px[0]);add(2.5,px[1]+(y-px[1])*k,px[2]+(z-px[2])*k)}
    if(px&&x>maxX){const k=(maxX-px[0])/(x-px[0]);if(k>0)add(maxX,px[1]+(y-px[1])*k,px[2]+(z-px[2])*k);break}
    if(x>=2.5)add(x,y,z);px=[x,y,z];
  }
  if(L.length<2)return;
  ctx.beginPath();L.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));R.reverse().forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}

const ASSETS=new URL('./carrot-assets/',import.meta.url).href;
function leaflet(){ // the loader the dashboard maps share
  window.__carrotLeaflet||=new Promise((resolve,reject)=>{const x=document.createElement('script');x.src=ASSETS+'leaflet.js';x.onload=()=>resolve(window.L.noConflict());x.onerror=()=>{window.__carrotLeaflet=null;reject(Error('leaflet'))};document.head.append(x)});
  return window.__carrotLeaflet;
}

export class CarrotReplay extends HTMLElement{
  constructor(){super();this.attachShadow({mode:'open'});this.cache=new Map();this.sec=0;this.playing=false;this.rate=1;this.hud=true;this.minute=-1;this.addEventListener('keydown',e=>this.onKey(e))}
  $(s){return this.shadowRoot.querySelector(s)}
  t(s){return this.lang==='en'?EN[s]??s:s}
  get hass(){return this.card?._hass}
  get zone(){return this.hass?.config?.time_zone||'Asia/Seoul'}
  // card: the dashboard; its current connection is used for every request.
  // drive: {start,end,title,detail} of the one drive this page shows. It plays as soon as it is here.
  setup(card,lang,entry,drive){this.card=card;this.lang=lang;this.entry=entry;this.wanted=drive;this.build();this.$('.top h2').textContent=drive.title;this.$('.top p').textContent=drive.detail}
  connectedCallback(){this.live=true;this.timer=setInterval(()=>{if(!document.hidden)this.poll()},POLL_MS);this.loop();this.start()}
  disconnectedCallback(){this.live=false;this.pause();cancelAnimationFrame(this.raf);clearInterval(this.timer)}
  destroy(){this.pause();this.v?.forEach(v=>{v.removeAttribute('src');v.load()});this.map?.remove();this.map=null;this.ro?.disconnect();this.forget();this.remove()}
  async get(path,signal){const r=await this.hass.fetchWithAuth(API+encodeURIComponent(this.entry)+'/'+path,signal&&{signal});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
  async start(){
    try{this.receive(await this.get('index'))}catch{this.empty(this.t('주행 기록을 불러오지 못했습니다.'));return}
    await this.open(this.wanted);if(this.live&&this.trip&&!this.playing)this.toggle();
  }
  receive(x){this.index=x;this.stamp=x.segments.length+'/'+x.segments.at(-1)?.[0]}
  status(){const e=this.$('.st'),gap=this.trip?this.missing():0;e.hidden=!gap;e.textContent=gap?this.t('이 주행은 {n}분이 아직 도착하지 않아 건너뜁니다.').replace('{n}',f(gap)):''}
  reason(text){return text+' '+this.t(this.index?.enabled?'콤마가 HA에 연결되면 자동으로 전송됩니다.':'자동 전송이 꺼져 있습니다. HA에서 ‘주행 리플레이 자동 전송’을 켜 주세요.')}
  empty(text){this.pause();this.trip=null;this.status();this.$('#body').hidden=true;const e=this.$('#none');e.hidden=false;e.textContent=text}
  async poll(){
    if(!this.hass||!this.index||this.playing)return;
    try{const x=await this.get('index'),before=this.stamp;this.receive(x);if(this.stamp===before){return}}catch{return}
    if(!this.playing)await this.open(this.wanted,!!this.trip);
  }
  // Join the segments recorded in this window into one timeline; missing minutes are left out.
  async open(w,keep=false){
    const run=this.run=(this.run||0)+1;let x;if(!keep)this.pause();
    try{x=await this.get(`drive?from=${Math.floor(w.start)}&to=${Math.ceil(w.end)}`)}catch{if(run===this.run&&!keep)this.empty(this.t('주행 기록을 불러오지 못했습니다.'));return}
    if(run!==this.run||(keep&&(this.playing||x.parts.length===this.trip?.parts.length)))return;
    if(!x.parts.length){this.empty(this.reason(this.t('이 주행의 리플레이가 아직 없습니다.')));return}
    const at=keep?this.wall():null;this.setTrip(w,x);if(at!=null){const i=this.trip.parts.findLastIndex(p=>p.started_ms<=at);if(i>=0)this.seek(this.trip.parts[i].off+Math.min(this.trip.parts[i].duration_s,(at-this.trip.parts[i].started_ms)/1000))}
  }
  setTrip(w,x){
    let off=0;const parts=x.parts.map(p=>{const q={...p,off};off+=p.duration_s;return q}),label={on:'오픈파일럿 켜짐',off:'오픈파일럿 꺼짐'},lane={left:'차선 변경 왼쪽',right:'차선 변경 오른쪽'};
    this.trip={window:w,parts,duration_s:off,start:parts[0].started_ms,end:parts.at(-1).started_ms+parts.at(-1).duration_s*1000,max:Math.max(...parts.map(p=>p.max_kph)),
      speed:parts.flatMap(p=>p.speed.map((v,i)=>[p.off+Math.min(p.duration_s,i*5+2.5),v])),route:parts.flatMap(p=>p.route.map(([t,a,b,k])=>[p.off+t,a,b,k])),
      events:x.events.map(([i,t,type,text])=>({sec:parts[i].off+t,type:type==='lane'||type==='alert'?type:'engage',label:type==='alert'?text:this.t(type==='lane'?lane[text]||'차선 변경':label[type])})).filter((e,_,E)=>e.type!=='alert'||!E.some(l=>l.type==='lane'&&Math.abs(l.sec-e.sec)<.5))};
    this.forget();this.$('#none').hidden=true;this.$('#body').hidden=false;this.status();this.showTrip();
  }
  // Minutes of these recordings between the first and last received one that are not here (yet).
  missing(){
    const by=new Map();for(const p of this.trip.parts){const i=p.name.lastIndexOf('--'),k=p.name.slice(0,i),n=+p.name.slice(i+2),d=by.get(k)||[n,n,0];d[0]=Math.min(d[0],n);d[1]=Math.max(d[1],n);d[2]++;by.set(k,d)}
    return [...by.values()].reduce((sum,[a,b,n])=>sum+b-a+1-n,0);
  }
  // The driven line, broken where minutes are missing: a straight join there was never driven.
  lines(){
    const L=[];this.trip.parts.forEach((p,i,P)=>{const q=P[i-1],pts=p.route.filter(x=>Math.abs(x[1])<=90&&Math.abs(x[2])<=180).map(x=>[x[1],x[2]]);
      if(!L.length||p.started_ms-q.started_ms-q.duration_s*1000>5000)L.push([]);L.at(-1).push(...pts)});
    return L.filter(l=>l.length);
  }
  part(s){const P=this.trip.parts;let a=0,b=P.length-1;while(a<b){const m=(a+b+1)>>1;P[m].off<=s?a=m:b=m-1}return a}
  wall(){const p=this.trip.parts[this.minute];return p.started_ms+(this.sec-p.off)*1000}
  build(){
    const sh=(ko,en)=>this.t(ko)===ko?ko:en;
    this.shadowRoot.innerHTML=`<link rel="stylesheet" href="${ASSETS}leaflet.css"><style>${CSS}</style><div class="wrap">
    <div class="top"><button class="b ic" id="back" aria-label="${this.t('주행 기록으로 돌아가기')}">${svg('prev')}</button><div><h2></h2><p></p></div></div><p class="st" hidden></p><div class="none" id="none">${this.t('주행 기록을 불러오는 중입니다.')}</div><div id="body" hidden>
    <div class="cols"><div class="view" id="view"><div class="pic"><video muted playsinline preload="auto"></video><video muted playsinline preload="auto"></video><canvas aria-label="${this.t('기록 HUD')}"></canvas></div>
      <div class="hud"><div class="shade"></div><div class="set" id="set"><small>${this.t('설정')}</small><b>—</b></div><div class="spd"><b id="hs">—</b><span>km/h</span></div>${side('left')}${side('right')}<div class="sign" id="sign"><b></b><span></span></div><div class="edge" id="edge"></div>
      <div class="ped" title="${this.t('오픈파일럿 요구 가감속 / 브레이크 / 가속 페달')}"><div><span><i id="opB"></i></span>OP</div><div><span><i id="hbB" style="background:#ff4d4f"></i></span>B</div><div><span><i id="hgB" style="background:#1fcf78"></i></span>A</div></div></div>
      <div class="alert" id="alert"></div><div class="load" id="load" data-text="${this.t('영상 불러오는 중')}"></div></div>
      <div class="map" id="map"></div></div>
    <div class="ctl"><div class="sb"><b id="now"></b><span id="clip" data-l="${this.t('주행 카메라')} · "></span><div class="r"><button class="b on" id="hud" aria-pressed="true" title="${this.t('주행 로그 기반 HUD 켜기 / 끄기')}">HUD</button><button class="b ic" id="full" aria-label="${this.t('영상 전체 화면')}">${svg('full')}</button></div></div>
      <input id="seek" type="range" min="0" step=".1" aria-label="${this.t('재생 위치')}">
      <div class="sb"><div class="r"><button class="b" data-j="-10">${this.t('−10초')}</button><button class="b main" id="play">${this.t('재생')}</button><button class="b" data-j="10">${this.t('+10초')}</button><select id="rate" aria-label="${this.t('재생 배속')}">${[.5,1,2,4,8,16].map(v=>`<option value="${v}" ${v===1?'selected':''}>${v}${this.t('배')}</option>`).join('')}</select></div><button class="b" id="ev"><span></span>${svg('list')}</button></div></div>
    <div class="m m1"><div>${dt(this.t('속도'),'mSpd','km/h')}<div class="bar"><i id="mSpdB"></i></div></div><div><div class="dt"><small id="mKwL">${this.t('배터리 사용')}</small><strong><span id="mKw">—</span> <em>kW</em></strong></div><div class="bar mid"><i id="mKwB"></i></div></div></div>
    <div class="inst"><div class="meters"><div class="dial"><svg viewBox="0 0 176 176"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="spdA"/><text x="36" y="162">0</text><text x="140" y="162">${SMAX}</text><text class="n" id="spd" x="88" y="90.3">—</text><text class="u" x="88" y="111.3">km/h</text></svg><label>${this.t('속도')}</label></div>
      <div class="dial" id="pw" role="img"><svg viewBox="0 0 176 176"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="kwA"/><path class="zero" d="M88 9V21"/><text x="36" y="162">−${GMAX}</text><text x="140" y="162">+${GMAX}</text><text class="n" id="kw" x="88" y="90.3">—</text><text class="u" x="88" y="111.3">kW</text></svg><label id="kwS">${this.t('배터리 출력')}</label></div>
      <div class="rd">${dt(this.t('기어'),'gear','')}${dt(this.t('고전압 배터리'),'hv','V')}</div></div>
      <div class="tb"><div class="sb"><h3>${this.t('주행 속도')}</h3><span class="mut" id="mx"></span></div><div id="tr" tabindex="0" role="slider" aria-label="${this.t('속도 그래프에서 재생 위치 선택')}" aria-valuemin="0"></div><div class="sb mut"><span id="t0"></span><span id="t1"></span></div></div>
      <div class="g"><div class="scope"><i></i></div><div>${dt(this.t('횡 G'),'lat','g')}${dt(this.t('종 G'),'lon','g')}</div></div></div>
    <div class="four"><div class="c"><div class="sb"><h3>${this.t('배터리 온도')}</h3></div><div class="tp">${mini(this.t('대표'),'temp')}<div>${dt(this.t('셀 최고'),'hi','°C')}${dt(this.t('셀 최저'),'lo','°C')}</div></div></div>
      <div class="c"><h3>${this.t('전력 사용')}</h3><div class="mr"><div class="sb"><span id="flL">${this.t('배터리 사용')}</span><b id="fl">—</b></div><div class="bar mid"><i id="flB"></i></div></div><div class="mr"><div class="sb"><span>${this.t('공조·보조 전력')}</span><b id="aux">—</b></div><div class="bar"><i id="auxB"></i></div></div><div class="mr"><div class="sb"><span>${this.t('외기 온도')}</span><b id="out">—</b></div></div></div>
      <div class="c"><h3>${this.t('전비 · 잔량')}</h3><div class="es"><div>${dt('','eff','km/kWh')}<div class="bar" style="margin-top:10px"><i id="effB" style="background:var(--o-green)"></i></div></div><div class="ring"><small>${this.t('남은 배터리')}</small><div><svg viewBox="0 0 70 70"><circle class="rail" cx="35" cy="35" r="30"/><circle class="val" id="socA" cx="35" cy="35" r="30" pathLength="100" transform="rotate(-90 35 35)"/><text id="soc" x="35" y="40">—</text></svg></div><span>${this.t('셀 전압 차')} <b id="cell">—</b></span></div></div></div>
      <div class="c"><h3>${this.t('페달')}</h3><div class="pc"><div>${this.t('가속')}<span><i id="gasB"></i></span><b id="gas">—</b></div><div>${this.t('브레이크')}<span><i id="brkB"></i></span><b id="brk">—</b></div></div></div></div>
    <div class="m m2">${dt(this.t('배터리 잔량'),'mSoc','%')}${dt(sh('배터리 온도','Battery'),'mTemp','°C')}${dt(this.t('공조·보조'),'mAux','kW')}${dt(this.t('외기 온도'),'mOut','°C')}</div></div></div>
    <dialog id="dlg"><div class="sb"><h2>${this.t('주행 이벤트')}</h2><button class="b ic" id="dx" aria-label="${this.t('닫기')}">${svg('x')}</button></div><div class="r" id="flt"></div><div class="evl"></div><span class="mut">${this.t('선택하면 2초 전부터 재생합니다.')}</span></dialog>`;
    this.v=[...this.shadowRoot.querySelectorAll('video')];this.active=0;this.cv=this.$('canvas');new ResizeObserver(()=>{this.dirty=true}).observe(this.cv);
    this.v.forEach((v,i)=>{
      v.addEventListener('ended',()=>i===this.active&&this.next());
      v.addEventListener('waiting',()=>i===this.active&&this.$('#load').classList.add('on'));
      for(const e of ['playing','seeked','canplay','loadeddata'])v.addEventListener(e,()=>{if(i===this.active){this.$('#load').classList.remove('on');this.dirty=true}});
      v.addEventListener('error',()=>{if(i===this.active&&v.getAttribute('src')){this.pause();this.failed=true;delete this.$('#alert').dataset.k;this.$('#alert').textContent=this.t('영상을 불러오지 못했습니다.');this.$('#alert').classList.add('on')}});
    });
    const on=(s,fn)=>this.$(s).onclick=fn;on('#back',()=>this.dispatchEvent(new Event('back')));
    on('#play',()=>this.toggle());on('#view',()=>this.toggle());on('#ev',()=>this.eventsDialog());on('#dx',()=>this.$('#dlg').close());this.$('#dlg').onclick=e=>{if(e.target===this.$('#dlg'))this.$('#dlg').close()};
    on('#hud',e=>{this.hud=!this.hud;const b=e.currentTarget;b.classList.toggle('on',this.hud);b.setAttribute('aria-pressed',this.hud);this.$('#view').classList.toggle('nohud',!this.hud);this.dirty=true});
    on('#full',()=>{const x=this.$('#view');if(document.fullscreenElement)document.exitFullscreen();else if(x.requestFullscreen)x.requestFullscreen().catch(()=>{});else this.v[this.active].webkitEnterFullscreen?.()}); // iPhone: the plain video
    this.shadowRoot.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>this.seek(this.sec+ +b.dataset.j));
    this.$('#rate').onchange=e=>{this.rate=+e.target.value;this.v.forEach(v=>v.playbackRate=this.rate)};this.$('#seek').oninput=e=>this.seek(+e.target.value);
    const tr=this.$('#tr'),pos=e=>{const r=tr.getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*this.trip.duration_s};
    tr.onpointerdown=e=>{this.drag=true;tr.setPointerCapture(e.pointerId);this.seek(pos(e))};tr.onpointermove=e=>this.drag&&this.seek(pos(e));tr.onpointerup=tr.onpointercancel=()=>{this.drag=false};
  }
  showTrip(){
    const t=this.trip,D=t.duration_s,z=this.zone,top=Math.max(20,...t.speed.map(p=>p[1]||0));
    const pts=t.speed.map(([x,v])=>[(x/D*100).toFixed(2),(96-(v||0)/top*90).toFixed(1)].join()).join(' ');
    this.$('#tr').innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="0,100 ${pts} 100,100"/><polyline points="${pts}"/></svg><i></i>`;this.$('#tr').setAttribute('aria-valuemax',Math.round(D));this.$('#seek').max=D;
    this.$('#mx').textContent=`${this.t('최고')} ${f(t.max)} km/h`;this.$('#t0').textContent=hm(t.start,z);this.$('#t1').textContent=hm(t.end,z);this.$('#ev span').innerHTML=`<b>${this.t('이벤트')} </b>${t.events.length}<b>${this.t('개')}</b>`;this.$('#ev').setAttribute('aria-label',`${this.t('이벤트')} ${t.events.length}`);this.$('#ev').disabled=!t.events.length;
    this.drawMap();this.minute=-1;this.seek(0);
  }
  async drawMap(){
    const box=this.$('#map'),t=this.trip,r=t.route.filter(p=>Math.abs(p[1])<=90&&Math.abs(p[2])<=180);this.map?.remove();this.map=null;this.ro?.disconnect();
    if(r.length<2){box.innerHTML=`<div class="none">${this.t('위치 기록이 없습니다.')}</div>`;return}
    let L;try{L=await leaflet()}catch{return}if(this.trip!==t)return;this.map?.remove();
    box.innerHTML='<div></div>';const ll=r.map(p=>[p[1],p[2]]),m=this.map=L.map(box.firstChild,{preferCanvas:true,scrollWheelZoom:false,zoomSnap:.25,zoomAnimation:false});
    if(matchMedia('(pointer:coarse)').matches){ // one finger scrolls the page, two move the map
      m.dragging.disable();const el=m.getContainer(),h=document.createElement('div');h.className='hint';h.setAttribute('aria-hidden','true');h.textContent=this.t('두 손가락으로 지도를 움직이세요');el.append(h);let timer;
      el.addEventListener('touchmove',e=>{if(e.touches.length!==1)return;h.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>h.classList.remove('show'),1400)},{passive:true});
    }
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(m);
    const line=L.polyline(this.lines(),{color:'#2f7bff',weight:4.5}).addTo(m),end=(p,c)=>L.circleMarker(p,{radius:5,color:'#fff',weight:2,fillColor:c,fillOpacity:1}).addTo(m);end(ll[0],'#1fcf78');end(ll.at(-1),'#ff4d4f');
    this.dot=L.circleMarker(ll[0],{radius:9,color:'#fff',weight:3,fillColor:'#2f7bff',fillOpacity:1}).addTo(m);let W=0;
    const fit=()=>{if(this.map!==m||!box.clientWidth||box.clientWidth===W)return;W=box.clientWidth;m.invalidateSize();m.fitBounds(line.getBounds(),{padding:[24,24],maxZoom:16,animate:false})};m.fitBounds(line.getBounds(),{padding:[24,24],maxZoom:16,animate:false});
    this.ro=new ResizeObserver(fit);this.ro.observe(box);this.dirty=true;
  }
  eventsDialog(type='all'){
    const E=this.trip.events,N={all:this.t('전체'),engage:this.t('오픈파일럿'),lane:this.t('차선'),alert:this.t('알림')},n=k=>k==='all'?E.length:E.filter(e=>e.type===k).length;
    this.$('#flt').innerHTML=Object.entries(N).map(([k,v])=>`<button class="b ${k===type?'on':''}" data-k="${k}" ${n(k)?'':'disabled'}>${v} ${n(k)}</button>`).join('');this.shadowRoot.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>this.eventsDialog(b.dataset.k));
    this.$('.evl').replaceChildren(...E.filter(e=>type==='all'||e.type===type).map(e=>{const b=document.createElement('button');b.className='ev '+e.type;b.innerHTML=`<i></i><em>${clock(e.sec)}</em><span></span>`;b.lastChild.textContent=e.label;b.onclick=()=>{this.$('#dlg').close();this.seek(e.sec-2);if(!this.playing)this.toggle()};return b}));
    if(!this.$('#dlg').open)this.$('#dlg').showModal();
  }
  data(i){
    const p=this.trip.parts[i];if(!p)return null;let c=this.cache.get(p.name);
    if(!c){
      // Dragging passes many minutes: what is no longer near is cancelled, so the chosen minute does not wait behind it.
      const stop=new AbortController();c={stop};this.cache.set(p.name,c);
      const get=async n=>{c[n]=await this.get(`file/${encodeURIComponent(p.name)}/${n}.json.gz`,stop.signal);if(!stop.signal.aborted)this.dirty=true};
      (async()=>{if(this.drag)await new Promise(done=>setTimeout(done,150));if(!stop.signal.aborted)await Promise.all([get('hud'),get('pt')])})()
        .catch(()=>{if(!stop.signal.aborted)setTimeout(()=>{if(this.cache.get(p.name)===c){this.cache.delete(p.name);this.dirty=true}},2000)});
      const near=new Set(this.trip.parts.slice(Math.max(0,this.minute-1),this.minute+2).map(x=>x.name));near.add(p.name);
      for(const [k,x] of this.cache)if(!near.has(k)){x.stop?.abort();this.cache.delete(k)}
    }
    return c;
  }
  forget(){for(const c of this.cache.values())c.stop?.abort();this.cache.clear()}
  // A video tag cannot send the login header, so HA signs the address of that one file for a day.
  src(i){
    const p=this.trip.parts[i];if(!p)return null;if(p.url)return p.url;
    p.signing||=this.hass.callWS({type:'auth/sign_path',path:`${API}${encodeURIComponent(this.entry)}/file/${encodeURIComponent(p.name)}/qcamera.mp4`,expires:86400}).then(x=>{p.url=this.hass.hassUrl?.(x.path)||x.path;if(this.trip?.parts[i]!==p)return;if(i===this.minute){const v=this.show(i,this.sec-p.off);if(this.playing)this.run_(v)}else if(i===this.minute+1)this.spare(i)}).catch(()=>{p.signing=null;if(i===this.minute){this.pause();this.failed=true;delete this.$('#alert').dataset.k;this.$('#alert').textContent=this.t('영상을 불러오지 못했습니다.');this.$('#alert').classList.add('on')}});
    return null;
  }
  spare(i){const v=this.v[1-this.active],u=this.src(i);if(u&&v.getAttribute('src')!==u){v.pause();v.src=u}}
  run_(v){v.play().catch(e=>{if(e.name!=='AbortError')this.pause()})}
  show(i,at){
    this.minute=i;this.data(i);this.data(i+1);const other=1-this.active,want=this.src(i),cur=this.v[this.active];
    this.ready=!!want;if(!want){cur.pause();this.$('#load').classList.add('on');return cur}
    if(cur.getAttribute('src')!==want){if(this.v[other].getAttribute('src')===want){cur.pause();this.active=other}else cur.src=want;this.$('#load').classList.toggle('on',this.v[this.active].readyState<2)}
    const v=this.v[this.active];this.v.forEach((x,j)=>x.classList.toggle('on',j===this.active));
    if(Math.abs(v.currentTime-at)>.02)v.currentTime=at;v.playbackRate=this.rate;if(i+1<this.trip.parts.length)this.spare(i+1);
    return v;
  }
  seek(s){this.failed=false;s=Math.min(this.trip.duration_s-.1,Math.max(0,s));this.sec=s;const i=this.part(s),v=this.show(i,s-this.trip.parts[i].off);this.$('#alert').classList.remove('on');if(this.playing&&this.ready)this.run_(v);this.dirty=true}
  next(){if(!this.trip)return;if(this.minute+1>=this.trip.parts.length){this.pause();return}this.sec=this.trip.parts[this.minute+1].off;const v=this.show(this.minute+1,0);if(this.playing&&this.ready)this.run_(v);this.dirty=true}
  toggle(){if(!this.trip)return;if(this.playing){this.pause();return}if(this.sec>=this.trip.duration_s-.3)this.seek(0);this.playing=true;if(this.ready)this.run_(this.v[this.active]);this.icon()}
  pause(){if(!this.v)return;this.playing=false;this.v.forEach(v=>v.pause());this.icon()}
  icon(){const b=this.$('#play');if(b)b.textContent=this.t(this.playing?'일시 정지':'재생')}
  onKey(e){if(!this.trip||e.ctrlKey||e.metaKey||e.altKey||this.$('#dlg').open)return;const a=e.composedPath()[0];if(/^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName||''))return;
    if(e.key===' '&&a?.tagName!=='BUTTON'){e.preventDefault();this.toggle()}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.seek(this.sec+(e.key==='ArrowLeft'?-10:10))}}
  loop(){cancelAnimationFrame(this.raf);const step=()=>{if(!this.live)return;this.raf=requestAnimationFrame(step);if(!this.trip||(!this.playing&&!this.dirty))return;this.dirty=false;this.paint()};step()}
  values(R,t){
    if(!R?.length)return [];const i=Math.min(R.length-1,Math.max(0,Math.floor(t*5+1e-6)));if(t>5||R[i].every(x=>x!=null))return R[i];
    const P=this.minute>0?this.data(this.minute-1)?.pt?.rows?.at(-1):null;
    return R[i].map((x,k)=>{if(x!=null)return x;if(P?.[k]!=null)return P[k];for(let j=i+1;j<Math.min(R.length,i+16);j++)if(R[j][k]!=null)return R[j][k];return null});
  }
  // Distance over energy of the last 10 seconds. GPS speed, or the cluster speed where there is no fix.
  efficiency(t){
    const P=this.trip.parts,i=this.minute,rows=this.data(i)?.pt?.rows;if(!rows)return null;
    const p=P[i-1],joined=p&&Math.abs(p.started_ms+p.duration_s*1000-P[i].started_ms)<2000?this.cache.get(p.name)?.pt?.rows:null,last=Math.min(rows.length-1,Math.floor(t*5+1e-6));let km=0,kwh=0;
    for(let n=0;n<50;n++){const k=last-n,row=k>=0?rows[k]:joined?.[joined.length+k];if(!row)return null;const v=this.kph(k>=0?i:i-1,row[0]);if(v==null)return null;km+=v/18000;kwh+=(row[1]||0)/18000}
    return km<=.02?null:kwh>0?Math.min(99.9,km/kwh):'regen';
  }
  kph(i,t){
    const near=(R,x,limit)=>{if(!R?.length)return null;let a=0,b=R.length-1;while(a<b){const m=(a+b+1)>>1;R[m][0]<=x?a=m:b=m-1}const c=R[a+1]&&Math.abs(R[a+1][0]-x)<Math.abs(R[a][0]-x)?R[a+1]:R[a];return Math.abs(c[0]-x)<limit?c:null};
    const g=near(this.trip.parts[i].route,t,1.5);if(g?.[3]!=null)return g[3];return near(this.cache.get(this.trip.parts[i].name)?.hud,t,1.5)?.[1]??null;
  }
  // Gauges glide to a new value; the numbers next to them stay exact. x is a share of the scale.
  ease(id,x){const G=this.shown||={},a=G[id]??0,b=Math.abs(x-a)<.0008||this.still?x:a+(x-a)*this.k;if(b!==x)this.dirty=true;return G[id]=b}
  paint(){
    const now=performance.now();this.k=1-Math.exp(-Math.min(50,now-(this.at??now))/110);this.at=now;this.still=matchMedia('(prefers-reduced-motion:reduce)').matches;const E=(id,x)=>this.ease(id,x);
    const v=this.v[this.active],o=this.trip.parts[this.minute].off,t=v.seeking||!this.ready?this.sec-o:v.currentTime,D=this.trip.duration_s;this.sec=Math.min(D,o+t);
    const set=(id,x)=>{const e=this.$('#'+id);if(e.textContent!==x)e.textContent=x},A=(id,d)=>this.$('#'+id+'A').setAttribute('d',d),B=(id,x,k='width')=>{this.$('#'+id+'B').style[k]=E(id+'B',Math.min(100,Math.max(0,x||0))/100)*100+'%'},signed=(id,x,d)=>{const y=x==null?null:+x.toFixed(d);set(id,f(y==null?null:Math.abs(y),d));this.$('#'+id).classList.toggle('neg',y<0)},p=this.sec/D*100;
    this.$('#tr i').style.left=p+'%';this.$('#tr').setAttribute('aria-valuenow',Math.round(this.sec));this.$('#tr').setAttribute('aria-valuetext',clock(this.sec));const s=this.$('#seek');s.value=this.sec;s.style.setProperty('--p',p+'%');
    set('now',`${clock(this.sec)} / ${clock(D)}`);set('clip',new Date(this.wall()).toLocaleTimeString('en-GB',{timeZone:this.zone}));
    const c=this.data(this.minute)||{},H=c.hud,L=this.$('#load'),lack=!(H&&c.pt);if(L.classList.contains('data')!==lack){L.classList.toggle('data',lack);L.dataset.text=this.t(lack?'주행 데이터 불러오는 중':'영상 불러오는 중')}let r=null;if(H){let a=0,b=H.length-1;while(a<b){const m=(a+b+1)>>1;H[m][0]<=t+.026?a=m:b=m-1}r=Math.abs(H[a][0]-t)<.3?H[a]:null}
    if(H)c.side||=sideCars(H);this.draw(r,c.side,t);this.row=r;const m=r?.[17],q=this.values(c.pt?.rows,t),[,kw,gear,hv,gas,brk,soc,temp,lo,hi,lat,lon,cell,aux,out]=q,eff=this.efficiency(t);
    const kph=r?r[1]:gear==='P'?0:null;set('spd',f(kph));set('hs',f(kph));A('spd',full(E('spd',(kph||0)/SMAX)));
    const vs=m&&(m.vCruiseCluster||m.vCruise);this.$('#set b').textContent=m?.enabled&&vs>0&&vs<250?f(vs):'—';this.$('#set').classList.toggle('on',!!m?.enabled);
    const vw=this.$('#view'),bw=(vw.clientWidth*.007).toFixed(1)+'px',ed=this.$('#edge');if(this.edge!==bw)vw.style.setProperty('--edge',this.edge=bw);ed.classList.toggle('on',!!m?.enabled);ed.classList.toggle('half',!m?.enabled&&!!m?.mads);
    for(const k of ['left','right']){const [sig,bsd]=this.$('.side.'+k).children,blind=!!m?.[k+'Blindspot'],lit=m?.[k+'Blinker']||(m?.laneChangeDirection===k&&m.laneChangeState!=='off');bsd.style.opacity=blind?1:0;sig.style.opacity=!lit?0:this.playing?Math.min(1,.15+1.7*Math.exp(-(t%.75)/.3)):1}
    const g=this.$('#sign');g.classList.toggle('on',!!m?.cam);if(m?.cam){g.firstElementChild.textContent=f(m.cam.rawLimitKph);g.lastElementChild.textContent=(m.cam.isSection?this.t('구간')+' ':'')+(m.cam.distM>=1000?f(m.cam.distM/1000,1)+' km':f(m.cam.distM)+' m')}
    const al=this.$('#alert');if(H&&!this.failed){const a=this.hud&&(c.alerts||=alerts(H)).find(a=>t>=a.from&&t<a.to);al.classList.toggle('on',!!a);if(a&&al.dataset.k!==a.key){al.dataset.k=a.key;al.textContent=a.text;if(a.more){const x=document.createElement('small');x.textContent=a.more;al.append(x)}}}
    const op=E('op',demand(r)),oh=Math.abs(op)*50,ob=this.$('#opB').style;ob.height=oh+'%';ob.bottom=(op<0?50-oh:50)+'%';ob.background=op<0?'#ffad1f':'#2f7bff';B('hg',gas,'height');B('hb',brk,'height');
    const regen=kw<-.05;const nu=(id,v)=>{const e=this.$('#'+id);e.setAttribute('y',v==null?86.5:90.3);e.nextElementSibling.style.display=v==null?'none':''};nu('spd',kph);nu('kw',kw);set('kw',kw==null?'—':(regen?'−':kw>.05?'+':'')+f(Math.abs(kw),1));this.$('#pw').classList.toggle('regen',regen);const w=this.t(kw==null?'배터리 출력':regen?'회생 충전':'배터리 사용');set('kwS',w);const pw=E('kw',Math.max(-1,Math.min(1,(kw||0)/GMAX)));A('kw',fill(0,pw*GA));this.$('#kwA').classList.toggle('back',pw<0);this.$('#pw').setAttribute('aria-label',`${w} ${f(kw,1)} kW`);
    set('flL',kw==null?this.t('배터리 사용'):w);set('fl',f(kw==null?null:Math.abs(kw),1)+' kW');const fb=this.$('#flB');fb.style.width=Math.abs(pw)*50+'%';fb.style.left=(pw<0?50+pw*50:50)+'%';fb.classList.toggle('back',pw<0);
    set('gear',gear||'—');set('hv',f(hv));signed('lat',lat,2);signed('lon',lon,2);const z=(id,x)=>E(id,Math.max(-1,Math.min(1,(x||0)*80/44)))*44;this.$('.scope i').style.transform=`translate(${z('lat',lat)}px,${-z('lon',lon)}px)`;
    set('temp',temp==null?'—':f(temp,1)+'°');A('temp',full(E('temp',temp==null?0:Math.min(1,Math.max(0,(temp+20)/80)))));this.$('#tempA').style.setProperty('--c',temp>45?'var(--o-amber)':temp>=15?'var(--o-green)':'var(--o-accent)');signed('hi',hi,1);signed('lo',lo,1);
    set('aux',f(aux,2)+' kW');B('aux',aux/8*100);set('out',out==null?'—':f(out,1)+'°C');set('eff',eff==='regen'?this.t('회생'):f(eff,1));set('effU',typeof eff==='number'?'km/kWh':'');B('eff',eff==='regen'?100:eff/12*100);
    set('soc',soc==null?'—':f(soc,1)+'%');const sa=this.$('#socA');sa.style.strokeDasharray=E('soc',(soc||0)/100)*100+' 100';sa.classList.toggle('low',soc!=null&&soc<30);sa.classList.toggle('crit',soc!=null&&soc<15);set('cell',f(cell)+' mV');set('gas',gas==null?'—':f(gas)+'%');B('gas',gas,'height');set('brk',brk==null?'—':f(brk)+'%');B('brk',brk,'height');
    set('mSpd',f(kph));B('mSpd',(kph||0)/SMAX*100);signed('mKw',kw,1);set('mKwL',kw==null?this.t('배터리 사용'):w);const mb=this.$('#mKwB');mb.style.width=fb.style.width;mb.style.left=fb.style.left;mb.classList.toggle('back',pw<0);
    set('mSoc',f(soc,1));const ms=this.$('#mSoc').parentNode;ms.classList.toggle('low',soc!=null&&soc<30);ms.classList.toggle('crit',soc!=null&&soc<15);signed('mTemp',temp,1);set('mAux',f(aux,1));signed('mOut',out,1);
    if(this.map&&this.dot){const P=this.trip.route;let a=0,b=P.length-1;while(a<b){const y=(a+b+1)>>1;P[y][0]<=this.sec?a=y:b=y-1}const n=P[Math.min(P.length-1,a+1)],k=Math.min(1,Math.max(0,(this.sec-P[a][0])/(n[0]-P[a][0]||1))),at=[P[a][1]+(n[1]-P[a][1])*k,P[a][2]+(n[2]-P[a][2])*k];this.dot.setLatLng(at);if(!this.map.getBounds().contains(at))this.map.panTo(at,{animate:false})}
  }
  draw(r,side,t){
    const c=this.cv,q=Math.min(2,devicePixelRatio||1),W=Math.round(c.clientWidth*q),H=Math.round(c.clientHeight*q);if(!W)return;if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    const x=c.getContext('2d');x.clearRect(0,0,W,H);if(!r||!r[12]||!this.hud)return;
    const w=W,h=H,m=r[17],pr=projector(r[12],w,h);x.save();x.beginPath();x.rect(0,0,w,h);x.clip();
    [m.outer[0],r[14],r[15],m.outer[1]].forEach((l,i)=>{const a=m.laneLineProbs[i];if(a>.25)band(x,pr,l,.05,0,80,`rgba(255,255,255,${Math.min(.85,a*.85)})`)});
    m.edges.forEach((l,i)=>{const a=1-m.edgeStd[i];if(a>.2)band(x,pr,l,.05,0,60,`rgba(255,77,79,${Math.min(.7,a*.7)})`)});
    const far=Math.max(10,Math.min(70,r[10]!=null?r[10]-2:70)),g=x.createLinearGradient(0,h,0,h*.42),col=m.enabled||m.mads?'47,123,255':'220,224,230';const ahead=brakeAhead(r,pr,h,h*.42);if(ahead)ahead.forEach((a,n)=>g.addColorStop(n/32,`rgba(${brakeTint(a)},${(.62-.56*n/32).toFixed(3)})`));else{g.addColorStop(0,`rgba(${col},.62)`);g.addColorStop(1,`rgba(${col},.06)`)}band(x,pr,r[13],.85,pr.H,far,g);
    // Radar distance counts from the front bumper, about 1.5 m ahead of the camera; the road height follows the planned path.
    const road=d=>{const l=r[13];let i=3;while(i<l.length-3&&l[i]/100<d)i+=3;const a=l[i-3]/100,b=l[i]/100,k=Math.min(1,Math.max(0,(d-a)/(b-a||1)));return pr.H+(l[i-1]+(l[i+2]-l[i-1])*k)/100};
    // A bar on the road right behind a vehicle, as wide as the vehicle. Very close ones would leave the picture, so room for the text is kept.
    const px=Math.max(10,Math.min(15,w/q*.018))*q,lh=px*1.18,bar=(d,Y,fill,stroke,lines)=>{const z=road(d),a=pr.at(d,Y-.95,z),b=pr.at(d,Y+.95,z);if(!a||!b)return null;const cx=(a[0]+b[0])/2,bw=Math.max(18*q,b[0]-a[0]),bh=Math.max(2.5*q,Math.min(5.5*q,bw*.0425)),cy=Math.min((a[1]+b[1])/2,h-bh/2-lh*lines-10*q);
      x.beginPath();x.roundRect(cx-bw/2,cy-bh/2,bw,bh,bh/2);x.fillStyle=fill;x.fill();x.lineWidth=Math.max(.9*q,bh*.2);x.strokeStyle=stroke;x.stroke();return [cx-bw/2,cy-bh/2,bw,bh]};
    // Text below its bar, moved aside or above when it would cover other text or a HUD box. Nearest vehicles choose first.
    const face=this.face||=getComputedStyle(this).fontFamily,big=`700 ${px}px ${face}`,small=`600 ${px*.75}px ${face}`,used=[];x.textBaseline='alphabetic';x.textAlign='left';
    const label=(g,rows,Y0,keep={})=>{const R=rows.map(([a,b])=>{x.font=big;const n=x.measureText(a).width;x.font=small;return [a,' '+b,n,n+x.measureText(' '+b).width]}),tw=Math.max(...R.map(v=>v[3])),th=px+lh*(R.length-1),cx=g[0]+g[2]/2;if(cx<0||cx>w)return;
      const fit=v=>Math.max(8*q,Math.min(w-tw-8*q,v)),under=g[1]+g[3]+4*q,over=g[1]-th-4*q,out=Y0>0?g[0]:g[0]+g[2]-tw;
      const free=([X,Y])=>Y+th<h-4*q&&!used.some(u=>X<u[0]+u[2]+4*q&&u[0]<X+tw+4*q&&Y<u[1]+u[3]+2*q&&u[1]<Y+th+2*q);
      const spots=[[cx-tw/2,under],[out,under],[g[0]-tw*.35,under],[cx-tw/2,over],[g[0]-tw*.35,over],[Y0>0?g[0]-tw-7*q:g[0]+g[2]+7*q,g[1]+g[3]/2-th/2]].map(([a,b])=>[fit(a),b]);
      if(!(spots[keep.spot]&&free(spots[keep.spot])))keep.spot=spots.findIndex(free);if(keep.spot<0)return;const [X,Y]=spots[keep.spot];used.push([X,Y,tw,th]);
      x.shadowColor='rgba(0,0,0,.9)';x.shadowBlur=5*q;x.fillStyle='#fff';R.forEach(([a,b,n,l],i)=>{const L=X+(tw-l)/2,B=Y+px*.82+lh*i;x.font=big;x.fillText(a,L,B);x.font=small;x.fillText(b,L+n,B)});x.shadowBlur=0};
    const cars=(side||[]).map(a=>sideAt(a,t)).filter(o=>o&&!(r[10]!=null&&Math.abs(o.d-r[10])<4&&Math.abs(o.y-(r[16]||0))<1.6)).sort((a,b)=>a.d-b.d); // the vehicle ahead can be listed in both lanes
    if(r[10]!=null||cars.length){const o=c.getBoundingClientRect();for(const s of ['.ped','.alert.on']){const e=this.$(s)?.getBoundingClientRect();if(e?.width)used.push([(e.left-o.left)*q,(e.top-o.top)*q,e.width*q,e.height*q])}}
    if(r[10]!=null){const g=bar(r[10]+1.5,-(r[16]||0),'#2f7bff','#fff',2);if(g){used.push(g);label(g,[[f(r[10]),'m'],[r[11]==null||r[1]==null?'—':f(Math.max(0,r[1]+r[11]*3.6)),'km/h']],0)}}
    for(const o of cars){x.globalAlpha=o.alpha*.5;const g=bar(o.d+1.5,-o.y,'#fff','#2f7bff',1);if(!g)continue;label(g,[[f(o.kph),'km/h']],-o.y,o.car);used.push(g)}
    x.globalAlpha=1;
    x.restore();
  }
}
if(!customElements.get('carrot-replay'))customElements.define('carrot-replay',CarrotReplay);

// Which minutes are in HA, for the play buttons of the trip list. Asked once a minute at most.
export async function replayIndex(card,entry){
  const now=Date.now();if(card._replayAt&&now-card._replayAt<POLL_MS)return false;card._replayAt=now;
  const r=await card._hass.fetchWithAuth(API+encodeURIComponent(entry)+'/index');if(!r.ok)return false;
  const x=(await r.json()).segments.map(s=>[s[1],s[1]+s[2]*1000]),key=x.length+'/'+Math.max(0,...x.map(s=>s[0])),changed=key!==card._replayKey;
  card._replayKey=key;card._replaySegments=x;return changed;
}
export const span=trip=>{const start=Date.parse(trip?.started_at),end=Date.parse(trip?.ended_at)||start+(trip?.duration_s||0)*1000;return end>start?{start,end}:null};
export function hasReplay(card,trip){const w=span(trip);return !!w&&!!card._replaySegments?.some(([a,b])=>Math.min(b,w.end)-Math.max(a,w.start)>2000)}

const THEME=['ink','muted','faint','line','line-2','bg','surface','surface-2','accent','green','amber','red','r','r-sm','map-filter'];
export function themeReplay(card){
  const d=card._replayPage;if(!d)return;const cs=getComputedStyle(card.shadowRoot.querySelector('ha-card')||card);
  for(const k of THEME)d.style.setProperty('--o-'+k,cs.getPropertyValue('--o-'+k).trim());d.style.fontFamily=cs.fontFamily;d.style.colorScheme=card._hass?.themes?.darkMode?'dark':'light';
}
// A page of its own above the dashboard. The back gesture or button of the phone returns to the list.
export function openReplay(card,lang,entry,trip){
  const w=span(trip);if(!w||card._replayPage)return;const zone=card._hass?.config?.time_zone||'Asia/Seoul',day=new Date(w.start).toLocaleDateString(lang==='en'?'en-US':'ko-KR',{timeZone:zone,month:'long',day:'numeric',weekday:'long'});
  const d=card._replayPage=document.createElement('dialog'),player=document.createElement('carrot-replay');d.className='carrot-replay-page';
  d.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden auto;overscroll-behavior:contain;background:var(--o-bg);color:var(--o-ink)';themeReplay(card);
  player.setup(card,lang,entry,{...w,title:day,detail:`${hm(w.start,zone)} – ${hm(w.end,zone)} · ${f((trip.distance_m||0)/1000,1)} km`});
  const pop=()=>card._closeReplay?.(),overflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
  card._closeReplay=()=>{removeEventListener('popstate',pop);card._closeReplay=null;card._replayPage=null;document.documentElement.style.overflow=overflow;player.destroy();d.close();d.remove()};
  const back=()=>history.state?.carrotReplay?history.back():pop();player.addEventListener('back',back);d.addEventListener('cancel',e=>{if(e.target===d){e.preventDefault();back()}});
  history.pushState({...history.state,carrotReplay:true},'');addEventListener('popstate',pop);
  d.append(player);document.body.append(d);d.showModal();
}
