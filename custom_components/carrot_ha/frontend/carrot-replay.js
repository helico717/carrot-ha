// Drive replay at the bottom of the trips tab. It plays the drive chosen in the list above and also opens any
// earlier drive kept in Home Assistant. The order follows the Arteon replay screen (picker, video + map, transport,
// instruments, four panels); colours, font and radii come from the dashboard's --o-* tokens.
// Written for this project; contains no code from the Arteon or sunnypilot screens.
const API='/api/carrot_ha/v1/replay/',POLL_MS=60000;
const f=(v,d=0)=>v==null||!Number.isFinite(v)?'—':(+v.toFixed(d)||0).toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
const clock=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`};
const hm=(t,timeZone)=>new Date(t).toLocaleTimeString('ko-KR',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),dayOf=(t,timeZone)=>new Date(t).toLocaleDateString('sv-SE',{timeZone});
// English text for the Korean source strings.
export const EN={'리플레이':'Replay','주행 기록을 불러오는 중입니다.':'Loading replays.','주행 기록을 불러오지 못했습니다.':'Could not load replays.','이전 기록일':'Previous day','다음 기록일':'Next day','주행 날짜':'Drive date','주행 선택':'Choose a drive','선택한 주행':'Selected drive','주행':'Drive','정차':'stationary','이전 달':'Previous month','다음 달':'Next month',
'설정':'Set','기록 HUD':'Recorded HUD','오픈파일럿 요구 가감속 / 브레이크 / 가속 페달':'openpilot demand / brake / accelerator','주행 로그 기반 HUD 켜기 / 끄기':'Recorded HUD on / off','영상 전체 화면':'Full screen','재생 위치':'Position','−10초':'−10 s','+10초':'+10 s','재생':'Play','일시 정지':'Pause','재생 배속':'Speed','배':'×','속도':'Speed','배터리 출력':'Battery power','배터리 사용':'Battery use','회생 충전':'Regeneration','기어':'Gear','고전압 배터리':'HV battery','주행 속도':'Speed','최고':'Max','속도 그래프에서 재생 위치 선택':'Choose a position on the speed chart','횡 G':'Lateral','종 G':'Longitudinal',
'배터리 온도':'Battery temperature','눈금 −20 ~ 60°C':'Scale −20 to 60°C','셀 최저':'Cell min','대표':'Pack','셀 최고':'Cell max','전력 사용':'Power use','공조·보조 전력':'Climate and auxiliary','외기 온도':'Outside','전비 · 잔량':'Efficiency · charge','최근 10초 전비':'Last 10 s','셀 전압 차':'Cell spread','회생':'Regen','페달':'Pedals','가속':'Accel.','브레이크':'Brake','HUD는 영상 프레임에 맞춘 주행 로그입니다. 배터리 출력의 음수는 회생 충전입니다.':'The HUD is the drive log matched to the video frames. Negative battery power is regeneration.',
'주행 이벤트':'Drive events','닫기':'Close','선택하면 2초 전부터 재생합니다.':'Plays from 2 seconds before the event.','전체':'All','오픈파일럿':'openpilot','차선':'Lane','알림':'Alerts','이벤트':'Events','개':'','오픈파일럿 켜짐':'openpilot on','오픈파일럿 꺼짐':'openpilot off','조향 보조 켜짐':'Steering assist on','수동 주행':'Manual','기록 없음':'No record','차선 변경 왼쪽':'Lane change left','차선 변경 오른쪽':'Lane change right','차선 변경':'Lane change',
'위치 기록이 없습니다.':'No location record.','두 손가락으로 지도를 움직이세요':'Use two fingers to move the map','영상을 불러오지 못했습니다.':'Could not load the video.','주행 카메라':'Road camera','구간':'Zone','분':'min','이 주행의 리플레이가 아직 없습니다.':'No replay for this drive yet.','아직 도착한 리플레이가 없습니다.':'No replay has arrived yet.','콤마가 HA에 연결되면 자동으로 전송됩니다.':'It is sent automatically when the comma is connected to HA.','자동 전송이 꺼져 있습니다. HA에서 ‘주행 리플레이 자동 전송’을 켜 주세요.':'Automatic transfer is off. Turn on the replay transfer switch in HA.','콤마 원본':'On the comma','HA 도착':'received','이 주행은 {n}분이 아직 도착하지 않아 건너뜁니다.':'{n} min of this drive have not arrived yet and are skipped.','영상 불러오는 중':'Loading video','과거 주행은 데이터 제한이 없는 Wi-Fi에서 전송합니다.':'Older drives are sent on unmetered Wi-Fi.','일부만 도착':'partly received','일월화수목금토':'SMTWTFS'};
const I={left:'<path d="M20 12H5m6-6-6 6 6 6"/>',right:'<path d="M4 12h15m-6-6 6 6-6 6"/>',prev:'<path d="m14.5 6-6 6 6 6"/>',next:'<path d="m9.5 6 6 6-6 6"/>',cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',full:'<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>',list:'<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',x:'<path d="m6.5 6.5 11 11m0-11-11 11"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

const CSS=`
:host{display:block;container-type:inline-size;color:var(--o-ink);font-variant-numeric:tabular-nums}
*{box-sizing:border-box}button,select{font:inherit;color:inherit}svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
button:focus-visible,select:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--o-accent);outline-offset:2px}
.wrap{padding-top:30px;border-top:1px solid var(--o-line)}[hidden]{display:none!important}.st{margin:-10px 0 18px;font-size:12.5px;color:var(--o-muted)}
.top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:20px}h2.ti{margin:0;font-size:20px;font-weight:700;letter-spacing:-.02em}
.r{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.sb{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.b,select{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px;border:0;border-radius:999px;background:color-mix(in srgb,var(--o-ink) 7%,transparent);font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}.b:hover:not(:disabled){background:color-mix(in srgb,var(--o-ink) 12%,transparent)}.b.ic{padding:0;width:38px;justify-content:center}.b:disabled{opacity:.35;cursor:default}.b.main{background:var(--o-ink);color:var(--o-bg);min-width:92px;justify-content:center}.b.on{background:color-mix(in srgb,var(--o-accent) 14%,transparent);color:var(--o-accent)}
select{appearance:none;padding-right:34px;max-width:100%;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238b919a' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='m7 10 5 5 5-5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;background-size:16px}select option{background:var(--o-surface-2);color:var(--o-ink)}
.date{position:relative}.cal{position:absolute;right:0;top:46px;z-index:600;width:288px;padding:16px;border-radius:var(--o-r);background:var(--o-surface-2);box-shadow:0 18px 44px rgba(0,0,0,.28);display:none}.cal.on{display:block}.cal .sb{margin-bottom:10px;font-size:15px;font-weight:700}
.cd{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;font-size:13px}.cd small{color:var(--o-faint);font-size:11px;padding:4px 0}.cd button{height:34px;border:0;border-radius:50%;background:none;color:var(--o-faint)}.cd button.has{color:var(--o-ink);font-weight:700;cursor:pointer;background:color-mix(in srgb,var(--o-accent) 15%,transparent)}.cd button.sel{background:var(--o-accent);color:#fff}
.cols{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(0,1fr);gap:14px}
.view{position:relative;border-radius:var(--o-r);overflow:hidden;background:#050607;aspect-ratio:1344/760;color:#f4f6f8;cursor:pointer}
.pic{position:absolute;inset:0;margin:auto;aspect-ratio:1344/760;max-width:100%;max-height:100%}.view:fullscreen{border-radius:0;aspect-ratio:auto}.view:fullscreen .pic{width:min(100vw,calc(100vh*1344/760));height:auto}
.view video,.view canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}.view video{opacity:0}.view video.on{opacity:1}.view canvas{pointer-events:none}
.shade{position:absolute;inset:0 0 auto;height:38%;background:linear-gradient(180deg,rgba(0,0,0,.55),transparent);pointer-events:none}.hud{pointer-events:none}.view.nohud .hud{display:none}
.set{position:absolute;left:14px;top:14px;min-width:66px;padding:7px 10px 8px;border-radius:var(--o-r-sm);background:rgba(18,20,24,.6);backdrop-filter:blur(12px);text-align:center}.set small{display:block;font-size:11px;font-weight:600;opacity:.75}.set b{font-size:23px;font-weight:700;letter-spacing:-.03em}.set.on small{color:#7fb0ff;opacity:1}
.spd{position:absolute;left:50%;top:10px;transform:translateX(-50%);text-align:center;text-shadow:0 1px 8px rgba(0,0,0,.6)}.spd b{display:block;font-size:54px;line-height:1;font-weight:700;letter-spacing:-.04em}.spd span{font-size:12.5px;font-weight:600;opacity:.78}
.turn{position:absolute;top:22px;left:50%;display:flex;gap:120px;transform:translateX(-50%);color:#1fcf78}.turn svg{width:30px;height:30px;stroke-width:2.6;opacity:0}.turn svg.on{opacity:1}
.sign{position:absolute;right:16px;top:14px;display:none;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:650;text-shadow:0 1px 4px #000}.sign.on{display:flex}.sign b{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#111;border:5px solid #e5383b;font-size:19px;font-weight:750;text-shadow:none}
.pill{position:absolute;left:14px;bottom:14px;display:flex;align-items:center;gap:7px;padding:7px 12px;border-radius:999px;background:rgba(18,20,24,.6);backdrop-filter:blur(12px);font-size:12.5px;font-weight:600}.pill i{width:7px;height:7px;border-radius:50%;background:#8b919a}.pill.on i{background:#2f7bff;box-shadow:0 0 0 4px rgba(47,123,255,.3)}
.ped{position:absolute;right:12px;bottom:12px;display:flex;gap:9px;padding:9px 11px;border-radius:var(--o-r-sm);background:rgba(18,20,24,.6);backdrop-filter:blur(12px)}.ped div{display:grid;justify-items:center;gap:4px;font-size:10px;font-weight:650}.ped span{position:relative;width:8px;height:46px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}.ped i{position:absolute;left:0;right:0;bottom:0}
.alert{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);max-width:52%;padding:9px 16px;border-radius:var(--o-r-sm);background:rgba(18,20,24,.8);text-align:center;font-size:14px;font-weight:650;display:none;pointer-events:none}.alert.on{display:block}.alert small{display:block;font-size:12px;font-weight:500;opacity:.75}
.load{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;opacity:0;transition:opacity .2s}.load.on{opacity:1;transition-delay:.35s}.load::before{content:attr(data-text);padding:8px 14px;border-radius:999px;background:rgba(18,20,24,.8);font-size:12.5px;font-weight:600;white-space:nowrap}.load::after{content:'';position:absolute;inset:auto 0 0;height:3px;background:var(--o-accent)}
.map{position:relative;isolation:isolate;border-radius:var(--o-r);overflow:hidden;min-height:180px;background:color-mix(in srgb,var(--o-ink) 4%,var(--o-bg)) linear-gradient(var(--o-line) 1px,transparent 1px) 0 0/44px 44px;font:inherit}.map .leaflet-tile-pane{filter:var(--o-map-filter)}.hint{position:absolute;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.45);color:#fff;font-size:14px;font-weight:650;text-align:center;opacity:0;pointer-events:none;transition:opacity .2s}.hint.show{opacity:1}.map .leaflet-control-attribution{background:color-mix(in srgb,var(--o-surface-2) 80%,transparent);color:var(--o-muted);font-size:10px;margin:0 12px 6px 0!important;border-radius:6px}.map .leaflet-control-attribution a{color:inherit}.map .leaflet-container{position:absolute;inset:0;background:none;font:inherit}.map .none{position:absolute;inset:0;display:grid;place-items:center;z-index:500}.map small{position:absolute;right:12px;bottom:10px;z-index:500;font-size:11px;color:var(--o-faint);pointer-events:none}.map .leaflet-bar{border:0;box-shadow:none}.map .leaflet-bar a{background:var(--o-surface-2);color:var(--o-ink);border-color:var(--o-line)}
.ctl{margin-top:14px;display:grid;gap:8px}#now{font-size:17px;font-weight:700;letter-spacing:-.01em}#clip{font-size:12.5px;color:var(--o-muted)}
#seek{appearance:none;width:100%;height:22px;margin:0;background:none;cursor:pointer;--p:0%}#seek::-webkit-slider-runnable-track{height:8px;border-radius:8px;background:linear-gradient(90deg,var(--o-accent) var(--p),color-mix(in srgb,var(--o-ink) 10%,transparent) var(--p))}#seek::-webkit-slider-thumb{appearance:none;width:18px;height:18px;margin-top:-5px;border-radius:50%;background:var(--o-ink);border:3px solid var(--o-bg);box-shadow:0 0 0 1px var(--o-line-2)}#seek::-moz-range-track{height:8px;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 10%,transparent)}#seek::-moz-range-progress{height:8px;border-radius:8px;background:var(--o-accent)}
.inst{display:grid;grid-template-columns:1.5fr 1.18fr .8fr;align-items:center;gap:30px;margin-top:24px;padding:24px 0;border-top:1px solid var(--o-line)}
.meters{display:flex;align-items:center;justify-content:space-between;gap:12px}
.dial{position:relative;width:158px;height:174px;flex:none}.dial svg{position:absolute;inset:0;width:158px;height:158px;stroke-width:12}.dial path{fill:none}.rail{stroke:color-mix(in srgb,var(--o-ink) 9%,transparent)}path.val{fill:var(--o-accent)!important;stroke:none}.regen path.val{fill:var(--o-green)!important}circle.val{stroke:var(--o-accent)}.zero{stroke:var(--o-ink);stroke-width:2.4;stroke-linecap:butt}.dial text{font-size:11px;font-weight:600;fill:var(--o-faint);stroke:none;text-anchor:middle}
.dial .n{font-size:35px;font-weight:700;fill:var(--o-ink)}.regen .n{fill:var(--o-green)}.dial .u{font-size:13.5px;fill:var(--o-muted)}.dial label{position:absolute;left:0;right:0;bottom:0;text-align:center;font-size:12px;font-weight:600;color:var(--o-muted)}
.dt small{display:block;font-size:12.5px;font-weight:600;color:var(--o-muted);margin-bottom:3px;white-space:nowrap}.dt strong{font-size:23px;font-weight:650;letter-spacing:-.03em;white-space:nowrap}.dt strong em{font-style:normal;font-size:12.5px;font-weight:600;color:var(--o-muted);letter-spacing:0;margin-left:2px}.dt+.dt{margin-top:14px}
h3{margin:0;font-size:14px;font-weight:700}.mut{font-size:12px;color:var(--o-muted)}
#tr{position:relative;height:82px;margin:10px 0 6px;cursor:pointer;touch-action:none}#tr svg{width:100%;height:100%;stroke-width:1.8;stroke-linecap:butt}#tr polygon{fill:color-mix(in srgb,var(--o-accent) 14%,transparent);stroke:none}#tr polyline{stroke:var(--o-accent);vector-effect:non-scaling-stroke}#tr i{position:absolute;top:-3px;bottom:0;width:2px;margin-left:-1px;border-radius:2px;background:var(--o-ink)}
.g{display:flex;align-items:center;justify-content:center;gap:20px}.scope{position:relative;width:104px;height:104px;flex:none;border-radius:50%;border:1px solid var(--o-line-2);background:radial-gradient(circle,transparent 24px,var(--o-line-2) 24.5px,transparent 25.5px),linear-gradient(transparent 49.5%,var(--o-line) 49.5% 50.5%,transparent 50.5%),linear-gradient(90deg,transparent 49.5%,var(--o-line) 49.5% 50.5%,transparent 50.5%)}.scope i{position:absolute;left:calc(50% - 6px);top:calc(50% - 6px);width:12px;height:12px;border-radius:50%;background:var(--o-accent)}
.four{display:grid;grid-template-columns:1.15fr 1fr 1.15fr .72fr;border-top:1px solid var(--o-line);padding-top:22px}.c{display:flex;flex-direction:column;gap:14px;min-width:0;padding:0 22px;border-left:1px solid var(--o-line)}.c:first-child{padding-left:0;border:0}.c:last-child{padding-right:0}
.t3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:auto 0}.ma{position:relative;text-align:center}.ma svg{width:100%;max-width:84px;height:auto;aspect-ratio:1;stroke-width:13;display:block;margin:auto}.ma path.val{fill:var(--c)!important}.ma text,.ring text{font-weight:700;fill:var(--o-ink);stroke:none;text-anchor:middle}.ma text{font-size:34px}.ring text{font-size:14px}.ma span{display:block;font-size:12px;color:var(--o-muted);margin-top:-6px}
.bar{height:8px;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 9%,transparent);overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:8px;background:var(--o-accent)}.mr{display:grid;gap:7px;font-size:13px;color:var(--o-muted)}.mr b{color:var(--o-ink);font-weight:650}.mr b.gr{color:var(--o-green)}
.es{display:grid;grid-template-columns:1.15fr 1fr;gap:18px;margin:auto 0;align-items:center}.es .dt{display:grid;gap:7px}.es .dt small{margin:0}.ring{display:grid;justify-items:center;gap:5px;font-size:12px;color:var(--o-muted);text-align:center}.ring b{color:var(--o-ink)}.ring div{position:relative;width:70px;height:70px}.ring svg{width:70px;height:70px;stroke-width:7}
.pc{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:auto 0;text-align:center;font-size:12px;color:var(--o-muted)}.pc b{display:block;color:var(--o-ink);font-size:13.5px}.pc span{display:flex;align-items:flex-end;width:16px;height:68px;margin:7px auto;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 9%,transparent);overflow:hidden}.pc i{display:block;width:100%;height:0;border-radius:8px;background:var(--o-accent)}#brkB{background:var(--o-red)}
.note{margin:24px 0 0;font-size:12px;color:var(--o-faint)}.none{padding:26px;font-size:13px;color:var(--o-muted)}
dialog{width:min(460px,calc(100vw - 28px));max-height:min(640px,84vh);padding:22px;border:0;border-radius:var(--o-r);background:var(--o-surface-2);color:var(--o-ink);overflow:hidden}dialog[open]{display:flex;flex-direction:column;gap:14px}dialog::backdrop{background:rgba(0,0,0,.45)}dialog h2{margin:0;font-size:17px}.evl{overflow-y:auto;scrollbar-width:thin}
.ev{display:grid;grid-template-columns:8px 58px 1fr;align-items:center;gap:10px;width:100%;padding:11px 8px;border:0;border-radius:10px;background:none;text-align:left;font-size:14px;cursor:pointer}.ev:hover{background:color-mix(in srgb,var(--o-ink) 6%,transparent)}.ev i{width:8px;height:8px;border-radius:50%;background:var(--o-accent)}.ev.lane i{background:var(--o-green)}.ev.alert i{background:var(--o-amber)}.ev em{font-style:normal;color:var(--o-muted)}
@container (max-width:1120px){.inst{grid-template-columns:1.35fr 1fr;gap:22px}.g{grid-column:2;grid-row:1}.tb{grid-column:1/-1}.four{grid-template-columns:1fr 1fr;row-gap:26px}.c:nth-child(3){padding-left:0;border:0}.c:nth-child(2){padding-right:0}}
@container (max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}.map{height:180px}}
@container (max-width:620px){.wrap{padding-top:24px}.top .r,.top select{width:100%}.top .date .b:not(.ic){flex:1;justify-content:center}.date{width:100%}.view,.map{border-radius:16px}.map{height:145px;min-height:145px}.spd b{font-size:36px}.spd span{font-size:11px}.turn{gap:84px;top:14px}.turn svg{width:22px;height:22px}.set{left:9px;top:9px;min-width:54px;padding:5px 8px}.set b{font-size:18px}.sign{right:10px;top:9px}.sign b{width:38px;height:38px;border-width:4px;font-size:15px}.pill{left:9px;bottom:9px;padding:5px 10px;font-size:11.5px}.ped{right:8px;bottom:8px;padding:6px 8px;gap:7px}.ped span{height:32px}.alert{bottom:44px;max-width:76%;font-size:12px}
 .ctl .b,.ctl select{padding-inline:12px}.ctl select{padding-right:30px}.b.main{min-width:76px}#ev{width:100%;justify-content:center}.inst{grid-template-columns:minmax(0,1fr)}.g{grid-column:1;grid-row:auto}.meters{flex-wrap:wrap;justify-content:space-around}.meters .rd{display:flex;gap:44px}.meters .rd .dt{margin:0}.four{grid-template-columns:minmax(0,1fr)}.c,.c:nth-child(n){padding:0;border:0}.c+.c{border-top:1px solid var(--o-line);padding-top:20px}}
`;

// Gauges. The power gauge has 0 at 12 o'clock: use fills to the right, regeneration to the left.
const GMAX=150,GA=135;
const arc=(a,b)=>{const p=d=>{const t=(d-90)*Math.PI/180;return (88+73*Math.cos(t)).toFixed(2)+' '+(88+73*Math.sin(t)).toFixed(2)};return `M${p(a)}A73 73 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${p(b)}`};
const CAP=4.7; // degrees covered by the rounded tip
const fill=(from,deg,round)=>{const n=Math.abs(deg),s=Math.sign(deg);if(n<.05)return '';
  const p=(d,R)=>{const t=(d-90)*Math.PI/180;return (88+R*Math.cos(t)).toFixed(2)+' '+(88+R*Math.sin(t)).toFixed(2)},tip=n>CAP,e=from+deg-(tip?s*CAP:0),L=Math.abs(e-from)>180?1:0,w=s>0?1:0;
  return `M${p(from,79)}A79 79 0 ${L} ${w} ${p(e,79)}${tip?`A6 6 0 0 ${w} `:'L'}${p(e,67)}A67 67 0 ${L} ${1-w} ${p(from,67)}${round?`A6 6 0 0 ${w} ${p(from,79)}`:''}Z`};
const full=x=>x==null?'':fill(-GA,270*Math.min(1,Math.max(0,x)),true);
const dt=(l,i,u)=>`<div class="dt"><small>${l}</small><strong><span id="${i}">—</span> <em id="${i}U">${u}</em></strong></div>`;
const mini=(l,i)=>`<div class="ma"><svg viewBox="0 0 176 176"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="${i}A"/><text id="${i}" x="88" y="100.2">—</text></svg><span>${l}</span></div>`;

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
  // card: the dashboard (its current connection is used for every request). wanted: the drive chosen in its list, or null.
  update(card,lang,entry,wanted){
    this.card=card;this.lang=lang;const key=wanted?wanted.start+'-'+wanted.end:'',changed=this.entry!==entry||this.wantedKey!==key;
    this.entry=entry;this.wantedKey=key;this.wanted=wanted;if(!this.built){this.built=true;this.build()}
    if(changed&&this.isConnected)this.start();
  }
  connectedCallback(){
    this.live=true;this.io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)&&!this.seen){this.seen=true;this.start()}},{rootMargin:'300px'});this.io.observe(this);
    this.timer=setInterval(()=>{if(this.seen&&!document.hidden)this.poll()},POLL_MS);this.loop();
  }
  disconnectedCallback(){this.live=false;this.pause();cancelAnimationFrame(this.raf);clearInterval(this.timer);this.io?.disconnect()}
  destroy(){this.pause();this.v?.forEach(v=>{v.removeAttribute('src');v.load()});this.map?.remove();this.map=null;this.ro?.disconnect();this.cache.clear();this.remove()}
  async get(path){const r=await this.hass.fetchWithAuth(API+encodeURIComponent(this.entry)+'/'+path);if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
  // Nothing is downloaded until the replay is about to be on screen.
  async start(){
    if(!this.seen||!this.hass||!this.entry)return;const run=this.run=(this.run||0)+1;
    if(!this.index){try{const x=await this.get('index');if(run!==this.run)return;this.receive(x)}catch{if(run===this.run)this.empty(this.t('주행 기록을 불러오지 못했습니다.'));return}}
    if(this.wanted){await this.open({...this.wanted,id:'wanted'});return}
    if(this.drives.length)this.pickDay(this.days.at(-1));else this.empty(this.reason(this.t('아직 도착한 리플레이가 없습니다.')));
  }
  receive(x){
    this.index=x;this.stamp=x.segments.length+'/'+x.segments.at(-1)?.[0];const by=new Map();
    for(const [name,start,duration,km,max] of x.segments){const route=name.replace(/--\d+$/,''),end=start+duration*1000,d=by.get(route)||{id:route,start,end,km:0,max:0,minutes:0};d.start=Math.min(d.start,start);d.end=Math.max(d.end,end);d.km+=km;d.max=Math.max(d.max,max);d.minutes+=duration/60;by.set(route,d)}
    this.drives=[...by.values()].sort((a,b)=>a.start-b.start);this.drives.forEach(d=>d.day=dayOf(d.start,this.zone));this.days=[...new Set(this.drives.map(d=>d.day))].sort();this.status();
  }
  status(){
    const d=this.index?.device,n=d?.total,e=this.$('.st'),here=this.index?.segments.length||0,gap=this.trip?this.missing():0,T=[];
    if(gap)T.push(this.t('이 주행은 {n}분이 아직 도착하지 않아 건너뜁니다.').replace('{n}',f(gap)));
    if(this.index?.enabled&&n&&here<n.recorded-n.failed)T.push(`${this.t('콤마 원본')} ${f(n.recorded-n.failed)}${this.t('분')} · ${this.t('HA 도착')} ${f(here)}${this.t('분')}${d.limited?' · '+this.t('과거 주행은 데이터 제한이 없는 Wi-Fi에서 전송합니다.'):''}`);
    e.hidden=!T.length;e.textContent=T.join(' ');
  }
  reason(text){return text+' '+this.t(this.index?.enabled?'콤마가 HA에 연결되면 자동으로 전송됩니다.':'자동 전송이 꺼져 있습니다. HA에서 ‘주행 리플레이 자동 전송’을 켜 주세요.')}
  empty(text){this.pause();this.trip=null;this.status();this.$('#body').hidden=true;const e=this.$('#none');e.hidden=false;e.textContent=text;this.picker()}
  async poll(){
    if(!this.hass||!this.index||this.playing)return;
    try{const x=await this.get('index'),before=this.stamp;this.receive(x);if(this.stamp===before){return}}catch{return}
    if(this.playing)return;if(!this.trip){this.start();return}
    this.picker();const w=this.trip.window,fresh=w.id==='wanted'?w:this.drives.find(d=>d.id===w.id)||w;await this.open(fresh,true);
  }
  // Join the segments recorded in this window into one timeline; missing minutes are left out.
  async open(w,keep=false){
    const run=this.run=(this.run||0)+1;let x;if(!keep){this.pause();this.picker(w)}
    try{x=await this.get(`drive?from=${Math.floor(w.start)}&to=${Math.ceil(w.end)}`)}catch{if(run===this.run&&!keep)this.empty(this.t('주행 기록을 불러오지 못했습니다.'));return}
    if(run!==this.run||(keep&&(this.playing||x.parts.length===this.trip?.parts.length)))return;
    if(!x.parts.length){this.empty(this.reason(this.t('이 주행의 리플레이가 아직 없습니다.')));this.picker(w);return}
    const at=keep?this.wall():null;this.setTrip(w,x);if(at!=null){const i=this.trip.parts.findLastIndex(p=>p.started_ms<=at);if(i>=0)this.seek(this.trip.parts[i].off+Math.min(this.trip.parts[i].duration_s,(at-this.trip.parts[i].started_ms)/1000))}
  }
  setTrip(w,x){
    let off=0;const parts=x.parts.map(p=>{const q={...p,off};off+=p.duration_s;return q}),label={on:'오픈파일럿 켜짐',off:'오픈파일럿 꺼짐'},lane={left:'차선 변경 왼쪽',right:'차선 변경 오른쪽'};
    this.trip={window:w,parts,duration_s:off,start:parts[0].started_ms,end:parts.at(-1).started_ms+parts.at(-1).duration_s*1000,max:Math.max(...parts.map(p=>p.max_kph)),
      speed:parts.flatMap(p=>p.speed.map((v,i)=>[p.off+Math.min(p.duration_s,i*5+2.5),v])),route:parts.flatMap(p=>p.route.map(([t,a,b,k])=>[p.off+t,a,b,k])),
      events:x.events.map(([i,t,type,text])=>({sec:parts[i].off+t,type:type==='lane'||type==='alert'?type:'engage',label:type==='alert'?text:this.t(type==='lane'?lane[text]||'차선 변경':label[type])}))};
    this.cache.clear();this.$('#none').hidden=true;this.$('#body').hidden=false;this.picker(w);this.status();this.showTrip();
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
    this.shadowRoot.innerHTML=`<link rel="stylesheet" href="${ASSETS}leaflet.css"><style>${CSS}</style><div class="wrap">
    <div class="top"><h2 class="ti">${this.t('리플레이')}</h2><div class="r"><div class="r date"><button class="b ic" id="dp" aria-label="${this.t('이전 기록일')}">${svg('prev')}</button><button class="b" id="day" aria-expanded="false" aria-label="${this.t('주행 날짜')}">${svg('cal')}<span></span></button><button class="b ic" id="dn" aria-label="${this.t('다음 기록일')}">${svg('next')}</button><div class="cal" id="cal"></div></div><select id="pick" aria-label="${this.t('주행 선택')}"></select></div></div><p class="st" hidden></p><div class="none" id="none">${this.t('주행 기록을 불러오는 중입니다.')}</div><div id="body" hidden>
    <div class="cols"><div class="view" id="view"><div class="pic"><video muted playsinline preload="auto"></video><video muted playsinline preload="auto"></video><canvas aria-label="${this.t('기록 HUD')}"></canvas></div>
      <div class="hud"><div class="shade"></div><div class="set" id="set"><small>${this.t('설정')}</small><b>—</b></div><div class="spd"><b id="hs">—</b><span>km/h</span></div><div class="turn">${svg('left')}${svg('right')}</div><div class="sign" id="sign"><b></b><span></span></div><div class="pill" id="pill"><i></i><span></span></div>
      <div class="ped" title="${this.t('오픈파일럿 요구 가감속 / 브레이크 / 가속 페달')}"><div><span><i id="opB"></i></span>OP</div><div><span><i id="hbB" style="background:#ff4d4f"></i></span>B</div><div><span><i id="hgB" style="background:#1fcf78"></i></span>A</div></div></div>
      <div class="alert" id="alert"></div><div class="load" id="load" data-text="${this.t('영상 불러오는 중')}"></div></div>
      <div class="map" id="map"></div></div>
    <div class="ctl"><div class="sb"><b id="now"></b><span id="clip"></span><div class="r"><button class="b on" id="hud" aria-pressed="true" title="${this.t('주행 로그 기반 HUD 켜기 / 끄기')}">HUD</button><button class="b ic" id="full" aria-label="${this.t('영상 전체 화면')}">${svg('full')}</button></div></div>
      <input id="seek" type="range" min="0" step=".1" aria-label="${this.t('재생 위치')}">
      <div class="sb"><div class="r"><button class="b" data-j="-10">${this.t('−10초')}</button><button class="b main" id="play">${this.t('재생')}</button><button class="b" data-j="10">${this.t('+10초')}</button><select id="rate" aria-label="${this.t('재생 배속')}">${[.5,1,2,4,8,16].map(v=>`<option value="${v}" ${v===1?'selected':''}>${v}${this.t('배')}</option>`).join('')}</select></div><button class="b" id="ev"><span></span>${svg('list')}</button></div></div>
    <div class="inst"><div class="meters"><div class="dial"><svg viewBox="0 0 176 176"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="spdA"/><text x="36" y="162">0</text><text x="140" y="162">200</text><text class="n" id="spd" x="88" y="90.3">—</text><text class="u" x="88" y="111.3">km/h</text></svg><label>${this.t('속도')}</label></div>
      <div class="dial" id="pw" role="img"><svg viewBox="0 0 176 176"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="kwA"/><path class="zero" d="M88 9V21"/><text x="36" y="162">−${GMAX}</text><text x="140" y="162">+${GMAX}</text><text class="n" id="kw" x="88" y="90.3">—</text><text class="u" x="88" y="111.3">kW</text></svg><label id="kwS">${this.t('배터리 출력')}</label></div>
      <div class="rd">${dt(this.t('기어'),'gear','')}${dt(this.t('고전압 배터리'),'hv','V')}</div></div>
      <div class="tb"><div class="sb"><h3>${this.t('주행 속도')}</h3><span class="mut" id="mx"></span></div><div id="tr" tabindex="0" role="slider" aria-label="${this.t('속도 그래프에서 재생 위치 선택')}" aria-valuemin="0"></div><div class="sb mut"><span id="t0"></span><span id="t1"></span></div></div>
      <div class="g"><div class="scope"><i></i></div><div>${dt(this.t('횡 G'),'lat','g')}${dt(this.t('종 G'),'lon','g')}</div></div></div>
    <div class="four"><div class="c"><div class="sb"><h3>${this.t('배터리 온도')}</h3><span class="mut">${this.t('눈금 −20 ~ 60°C')}</span></div><div class="t3">${mini(this.t('셀 최저'),'lo')}${mini(this.t('대표'),'temp')}${mini(this.t('셀 최고'),'hi')}</div></div>
      <div class="c"><h3>${this.t('전력 사용')}</h3><div class="mr"><div class="sb"><span id="flL">${this.t('배터리 사용')}</span><b id="fl">—</b></div><div class="bar"><i id="flB"></i></div></div><div class="mr"><div class="sb"><span>${this.t('공조·보조 전력')}</span><b id="aux">—</b></div><div class="bar"><i id="auxB"></i></div></div><div class="mr"><div class="sb"><span>${this.t('외기 온도')}</span><b id="out">—</b></div></div></div>
      <div class="c"><h3>${this.t('전비 · 잔량')}</h3><div class="es"><div>${dt(this.t('최근 10초 전비'),'eff','km/kWh')}<div class="bar" style="margin-top:10px"><i id="effB" style="background:var(--o-green)"></i></div></div><div class="ring"><div><svg viewBox="0 0 70 70"><circle class="rail" cx="35" cy="35" r="30"/><circle class="val" id="socA" cx="35" cy="35" r="30" pathLength="100" transform="rotate(-90 35 35)"/><text id="soc" x="35" y="40">—</text></svg></div><span>${this.t('셀 전압 차')} <b id="cell">—</b></span></div></div></div>
      <div class="c"><h3>${this.t('페달')}</h3><div class="pc"><div>${this.t('가속')}<span><i id="gasB"></i></span><b id="gas">—</b></div><div>${this.t('브레이크')}<span><i id="brkB"></i></span><b id="brk">—</b></div></div></div></div>
    <p class="note">${this.t('HUD는 영상 프레임에 맞춘 주행 로그입니다. 배터리 출력의 음수는 회생 충전입니다.')}</p></div></div>
    <dialog id="dlg"><div class="sb"><h2>${this.t('주행 이벤트')}</h2><button class="b ic" id="dx" aria-label="${this.t('닫기')}">${svg('x')}</button></div><div class="r" id="flt"></div><div class="evl"></div><span class="mut">${this.t('선택하면 2초 전부터 재생합니다.')}</span></dialog>`;
    this.v=[...this.shadowRoot.querySelectorAll('video')];this.active=0;this.cv=this.$('canvas');
    this.v.forEach((v,i)=>{
      v.addEventListener('ended',()=>i===this.active&&this.next());
      v.addEventListener('waiting',()=>i===this.active&&this.$('#load').classList.add('on'));
      for(const e of ['playing','seeked','canplay','loadeddata'])v.addEventListener(e,()=>{if(i===this.active){this.$('#load').classList.remove('on');this.dirty=true}});
      v.addEventListener('error',()=>{if(i===this.active&&v.getAttribute('src')){this.pause();this.$('#alert').textContent=this.t('영상을 불러오지 못했습니다.');this.$('#alert').classList.add('on')}});
    });
    const on=(s,fn)=>this.$(s).onclick=fn,step=i=>this.pickDay(this.near?.[i]);
    on('#dp',()=>step(0));on('#dn',()=>step(1));on('#day',()=>this.calendar(!this.$('#cal').classList.contains('on')));this.$('#pick').onchange=e=>this.choose(e.target.value);
    this.$('.wrap').addEventListener('click',e=>{if(!e.target.closest('.date'))this.calendar(false)});
    on('#play',()=>this.toggle());on('#view',()=>this.toggle());on('#ev',()=>this.eventsDialog());on('#dx',()=>this.$('#dlg').close());this.$('#dlg').onclick=e=>{if(e.target===this.$('#dlg'))this.$('#dlg').close()};
    on('#hud',e=>{this.hud=!this.hud;const b=e.currentTarget;b.classList.toggle('on',this.hud);b.setAttribute('aria-pressed',this.hud);this.$('#view').classList.toggle('nohud',!this.hud);this.dirty=true});
    on('#full',()=>{const x=this.$('#view');if(document.fullscreenElement)document.exitFullscreen();else if(x.requestFullscreen)x.requestFullscreen().catch(()=>{});else this.v[this.active].webkitEnterFullscreen?.()}); // iPhone: the plain video
    this.shadowRoot.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>this.seek(this.sec+ +b.dataset.j));
    this.$('#rate').onchange=e=>{this.rate=+e.target.value;this.v.forEach(v=>v.playbackRate=this.rate)};this.$('#seek').oninput=e=>this.seek(+e.target.value);
    const tr=this.$('#tr'),pos=e=>{const r=tr.getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*this.trip.duration_s};
    tr.onpointerdown=e=>{this.drag=true;tr.setPointerCapture(e.pointerId);this.seek(pos(e))};tr.onpointermove=e=>this.drag&&this.seek(pos(e));tr.onpointerup=tr.onpointercancel=()=>{this.drag=false};
  }
  calendar(open,month=(this.day||this.days?.at(-1)||'').slice(0,7)){
    if(open&&!month)return;
    const c=this.$('#cal');c.classList.toggle('on',open);this.$('#day').setAttribute('aria-expanded',open);if(!open)return;
    const [y,m]=month.split('-').map(Number),pad=new Date(y,m-1,1).getDay(),n=new Date(y,m,0).getDate(),at=d=>{const x=new Date(y,m-1+d,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
    c.innerHTML=`<div class="sb"><button class="b ic" data-m="${at(-1)}" aria-label="${this.t('이전 달')}">${svg('prev')}</button>${this.lang==='en'?new Date(y,m-1,1).toLocaleDateString('en-US',{year:'numeric',month:'long'}):`${y}년 ${m}월`}<button class="b ic" data-m="${at(1)}" aria-label="${this.t('다음 달')}">${svg('next')}</button></div><div class="cd">${[...this.t('일월화수목금토')].map(x=>`<small>${x}</small>`).join('')}${'<span></span>'.repeat(pad)}${Array.from({length:n},(_,i)=>{const d=`${month}-${String(i+1).padStart(2,'0')}`,h=this.days.includes(d);return `<button ${h?`class="has ${d===this.day?'sel':''}" data-d="${d}"`:'disabled'}>${i+1}</button>`}).join('')}</div>`;
    c.querySelectorAll('[data-m]').forEach(b=>b.onclick=e=>{e.stopPropagation();this.calendar(true,b.dataset.m)});c.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{this.calendar(false);this.pickDay(b.dataset.d)});
  }
  pickDay(day){if(!day)return;const list=this.drives.filter(d=>d.day===day);this.open(list.reduce((a,b)=>b.minutes>a.minutes?b:a))}
  choose(id){const w=id==='wanted'?this.wanted&&{...this.wanted,id}:this.drives.find(d=>d.id===id);if(w)this.open(w)}
  picker(w=this.trip?.window){
    const z=this.zone,day=this.day=w?dayOf(w.start,z):this.days?.at(-1),D=this.days||[],list=(this.drives||[]).filter(d=>d.day===day),before=D.filter(d=>d<day),after=D.filter(d=>d>day);
    this.near=[before.at(-1),after[0]];this.$('#day span').textContent=(day||'—').replaceAll('-','.');this.$('#dp').disabled=!before.length;this.$('#dn').disabled=!after.length;this.$('#day').disabled=!D.length;
    const row=(id,name,d,tail)=>`<option value="${id}">${name} · ${hm(d.start,z)} – ${hm(d.end,z)}${tail}</option>`;
    this.$('#pick').innerHTML=(w?.id==='wanted'?row('wanted',this.t('선택한 주행'),w,''):'')+list.map((d,i)=>row(d.id,this.t('주행')+' '+(i+1),d,' · '+(d.max<1?this.t('정차'):f(d.km,1)+' km'))).join('');
    this.$('#pick').value=w?.id||'';this.$('#pick').hidden=!w&&!list.length;
  }
  showTrip(){
    const t=this.trip,D=t.duration_s,z=this.zone,top=Math.max(20,...t.speed.map(p=>p[1]||0));
    const pts=t.speed.map(([x,v])=>[(x/D*100).toFixed(2),(96-(v||0)/top*90).toFixed(1)].join()).join(' ');
    this.$('#tr').innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="0,100 ${pts} 100,100"/><polyline points="${pts}"/></svg><i></i>`;this.$('#tr').setAttribute('aria-valuemax',Math.round(D));this.$('#seek').max=D;
    this.$('#mx').textContent=`${this.t('최고')} ${f(t.max)} km/h`;this.$('#t0').textContent=hm(t.start,z);this.$('#t1').textContent=hm(t.end,z);this.$('#ev span').textContent=`${this.t('이벤트')} ${t.events.length}${this.t('개')}`;this.$('#ev').disabled=!t.events.length;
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
    if(!c){c={};this.cache.set(p.name,c);const get=async n=>{try{c[n]=await this.get(`file/${encodeURIComponent(p.name)}/${n}.json.gz`);this.dirty=true}catch{this.cache.delete(p.name)}};get('hud');get('pt');
      const near=new Set(this.trip.parts.slice(Math.max(0,this.minute-1),this.minute+2).map(x=>x.name));near.add(p.name);for(const x of this.cache.keys())if(!near.has(x))this.cache.delete(x)}
    return c;
  }
  // A video tag cannot send the login header, so HA signs the address of that one file for a day.
  src(i){
    const p=this.trip.parts[i];if(!p)return null;if(p.url)return p.url;
    p.signing||=this.hass.callWS({type:'auth/sign_path',path:`${API}${encodeURIComponent(this.entry)}/file/${encodeURIComponent(p.name)}/qcamera.mp4`,expires:86400}).then(x=>{p.url=this.hass.hassUrl?.(x.path)||x.path;if(this.trip?.parts[i]!==p)return;if(i===this.minute){const v=this.show(i,this.sec-p.off);if(this.playing)this.run_(v)}else if(i===this.minute+1)this.spare(i)}).catch(()=>{p.signing=null;if(i===this.minute){this.pause();this.$('#alert').textContent=this.t('영상을 불러오지 못했습니다.');this.$('#alert').classList.add('on')}});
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
  seek(s){s=Math.min(this.trip.duration_s-.1,Math.max(0,s));this.sec=s;const i=this.part(s),v=this.show(i,s-this.trip.parts[i].off);this.$('#alert').classList.remove('on');if(this.playing&&this.ready)this.run_(v);this.dirty=true}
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
  paint(){
    const v=this.v[this.active],o=this.trip.parts[this.minute].off,t=v.seeking||!this.ready?this.sec-o:v.currentTime,D=this.trip.duration_s;this.sec=Math.min(D,o+t);
    const set=(id,x)=>{const e=this.$('#'+id);if(e.textContent!==x)e.textContent=x},A=(id,d)=>this.$('#'+id+'A').setAttribute('d',d),B=(id,x,k='width')=>{this.$('#'+id+'B').style[k]=Math.min(100,Math.max(0,x||0))+'%'},p=this.sec/D*100;
    this.$('#tr i').style.left=p+'%';this.$('#tr').setAttribute('aria-valuenow',Math.round(this.sec));this.$('#tr').setAttribute('aria-valuetext',clock(this.sec));const s=this.$('#seek');s.value=this.sec;s.style.setProperty('--p',p+'%');
    set('now',`${clock(this.sec)} / ${clock(D)}`);set('clip',`${this.t('주행 카메라')} · ${new Date(this.wall()).toLocaleTimeString('en-GB',{timeZone:this.zone})}`);
    const c=this.data(this.minute)||{},H=c.hud;let r=null;if(H){let a=0,b=H.length-1;while(a<b){const m=(a+b+1)>>1;H[m][0]<=t+.026?a=m:b=m-1}r=Math.abs(H[a][0]-t)<.3?H[a]:null}
    this.draw(r);this.row=r;const m=r?.[17],q=this.values(c.pt?.rows,t),[,kw,gear,hv,gas,brk,soc,temp,lo,hi,lat,lon,cell,aux,out]=q,eff=this.efficiency(t);
    const kph=r?r[1]:gear==='P'?0:null;set('spd',f(kph));set('hs',f(kph));A('spd',full(kph==null?null:kph/200));
    const vs=m&&(m.vCruiseCluster||m.vCruise);this.$('#set b').textContent=m?.enabled&&vs>0&&vs<250?f(vs):'—';this.$('#set').classList.toggle('on',!!m?.enabled);
    const pill=this.$('#pill');pill.classList.toggle('on',!!m?.enabled);pill.lastElementChild.textContent=this.t(!m?'기록 없음':m.enabled?'오픈파일럿 켜짐':m.mads?'조향 보조 켜짐':'수동 주행');
    const [L,R]=this.shadowRoot.querySelectorAll('.turn svg'),bl=(t*1.5)%1<.6||!this.playing;L.classList.toggle('on',!!m?.leftBlinker&&bl);R.classList.toggle('on',!!m?.rightBlinker&&bl);
    const g=this.$('#sign');g.classList.toggle('on',!!m?.cam);if(m?.cam){g.firstElementChild.textContent=f(m.cam.rawLimitKph);g.lastElementChild.textContent=(m.cam.isSection?this.t('구간')+' ':'')+(m.cam.distM>=1000?f(m.cam.distM/1000,1)+' km':f(m.cam.distM)+' m')}
    const al=this.$('#alert');if(m){const on=this.hud&&m.alertSize>0&&!!m.alertText1;al.classList.toggle('on',on);if(on){al.textContent=m.alertText1;if(m.alertText2){const x=document.createElement('small');x.textContent=m.alertText2;al.append(x)}}}
    const op=m?.enabled&&typeof m.accel==='number'?m.accel:0,oh=Math.min(50,Math.abs(op)/3*50),ob=this.$('#opB').style;ob.height=oh+'%';ob.bottom=(op<0?50-oh:50)+'%';ob.background=op<0?'#ffad1f':'#2f7bff';B('hg',gas,'height');B('hb',brk,'height');
    const regen=kw<-.05;const nu=(id,v)=>{const e=this.$('#'+id);e.setAttribute('y',v==null?86.5:90.3);e.nextElementSibling.style.display=v==null?'none':''};nu('spd',kph);nu('kw',kw);set('kw',kw==null?'—':(regen?'−':kw>.05?'+':'')+f(Math.abs(kw),1));this.$('#pw').classList.toggle('regen',regen);const w=this.t(kw==null?'배터리 출력':regen?'회생 충전':'배터리 사용');set('kwS',w);const deg=Math.max(-GA,Math.min(GA,(kw||0)/GMAX*GA));A('kw',fill(0,deg));this.$('#pw').setAttribute('aria-label',`${w} ${f(kw,1)} kW`);
    set('flL',kw==null?this.t('배터리 사용'):w);set('fl',f(kw==null?null:Math.abs(kw),1)+' kW');B('fl',Math.abs(kw||0)/(regen?100:GMAX)*100);this.$('#flB').style.background=regen?'var(--o-green)':'';
    set('gear',gear||'—');set('hv',f(hv));set('lat',f(lat,2));set('lon',f(lon,2));const z=x=>Math.max(-44,Math.min(44,(x||0)*80));this.$('.scope i').style.transform=`translate(${z(lat)}px,${-z(lon)}px)`;
    for(const [i,x] of [['lo',lo],['temp',temp],['hi',hi]]){set(i,x==null?'—':f(x,1)+'°');A(i,full(x==null?null:(x+20)/80));this.$('#'+i+'A').style.setProperty('--c',x>45?'var(--o-amber)':x>=15?'var(--o-green)':'var(--o-accent)')}
    set('aux',f(aux,2)+' kW');B('aux',aux/8*100);set('out',out==null?'—':f(out,1)+'°C');set('eff',eff==='regen'?this.t('회생'):f(eff,1));set('effU',typeof eff==='number'?'km/kWh':'');B('eff',eff==='regen'?100:eff/12*100);
    set('soc',soc==null?'—':f(soc,1)+'%');this.$('#socA').style.strokeDasharray=(soc||0)+' 100';set('cell',f(cell)+' mV');set('gas',gas==null?'—':f(gas)+'%');B('gas',gas,'height');set('brk',brk==null?'—':f(brk)+'%');B('brk',brk,'height');
    if(this.map&&this.dot){const P=this.trip.route;let a=0,b=P.length-1;while(a<b){const y=(a+b+1)>>1;P[y][0]<=this.sec?a=y:b=y-1}const n=P[Math.min(P.length-1,a+1)],k=Math.min(1,Math.max(0,(this.sec-P[a][0])/(n[0]-P[a][0]||1))),at=[P[a][1]+(n[1]-P[a][1])*k,P[a][2]+(n[2]-P[a][2])*k];this.dot.setLatLng(at);if(!this.map.getBounds().contains(at))this.map.panTo(at,{animate:false})}
  }
  draw(r){
    const c=this.cv,q=Math.min(2,devicePixelRatio||1),W=Math.round(c.clientWidth*q),H=Math.round(c.clientHeight*q);if(!W)return;if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    const x=c.getContext('2d');x.clearRect(0,0,W,H);if(!r||!r[12]||!this.hud)return;
    const w=W,h=H,m=r[17],pr=projector(r[12],w,h);x.save();x.beginPath();x.rect(0,0,w,h);x.clip();
    [m.outer[0],r[14],r[15],m.outer[1]].forEach((l,i)=>{const a=m.laneLineProbs[i];if(a>.25)band(x,pr,l,.05,0,80,`rgba(255,255,255,${Math.min(.85,a*.85)})`)});
    m.edges.forEach((l,i)=>{const a=1-m.edgeStd[i];if(a>.2)band(x,pr,l,.05,0,60,`rgba(255,77,79,${Math.min(.7,a*.7)})`)});
    const far=Math.max(10,Math.min(70,r[10]!=null?r[10]-2:70)),g=x.createLinearGradient(0,h,0,h*.42),col=m.enabled||m.mads?'47,123,255':'220,224,230';g.addColorStop(0,`rgba(${col},.62)`);g.addColorStop(1,`rgba(${col},.06)`);band(x,pr,r[13],.85,pr.H,far,g);
    if(r[10]!=null){const p=pr.at(r[10],-(r[16]||0),pr.H);if(p){const s=Math.max(7*q,Math.min(20*q,w*.32/r[10]));x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(p[0]+s,p[1]+s*.95);x.lineTo(p[0]-s,p[1]+s*.95);x.closePath();x.fillStyle='rgba(255,173,31,.95)';x.fill();x.font=`650 ${12*q}px Pretendard,sans-serif`;x.textAlign='center';x.fillStyle='#fff';x.shadowColor='#000';x.shadowBlur=4*q;x.fillText(f(r[10])+' m',p[0],p[1]+s*.95+14*q);x.shadowBlur=0}}
    x.restore();
  }
}
if(!customElements.get('carrot-replay'))customElements.define('carrot-replay',CarrotReplay);

// Called after every dashboard render: puts the one player into the host and passes on the chosen drive.
export function mountReplay(card,host,lang,entry,trip){
  const start=Date.parse(trip?.started_at),end=Date.parse(trip?.ended_at)||start+(trip?.duration_s||0)*1000,player=card._replay||=document.createElement('carrot-replay');
  if(player.parentNode!==host)host.replaceChildren(player);player.update(card,lang,entry,start&&end>start?{start,end}:null);
}
