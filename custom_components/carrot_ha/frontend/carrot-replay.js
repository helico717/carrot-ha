// Drive replay: a full page of its own that plays the one drive whose play button was pressed in the trip list.
// The order follows the Arteon replay screen (video + map, transport, instruments); colours, font and radii come
// from the dashboard's --o-* tokens. Phones get a short list of values instead of dials.
// Nerd mode (a switch, remembered in this browser) shows every recorded value instead.
// Written for this project; contains no code from the Arteon or sunnypilot screens.
const API='/api/carrot_ha/v1/replay/',POLL_MS=60000;
const f=(v,d=0)=>v==null||!Number.isFinite(v)?'—':(+v.toFixed(d)||0).toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
const clock=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`};
const hm=(t,timeZone)=>new Date(t).toLocaleTimeString('ko-KR',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),dayOf=(t,timeZone)=>new Date(t).toLocaleDateString('sv-SE',{timeZone});
// English text for the Korean source strings.
export const EN={'고전압':'HV battery','전비':'Efficiency','이전 주행으로':'Back to trips','10초 뒤로':'Back 10 s','10초 앞으로':'Forward 10 s','주행 선택':'Choose a drive','1분 최고':'1 min max','최대':'Max','구동':'Drive','셀 범위':'Cell range','보조':'OP','배터리 온도':'Battery temp.','좌우':'Lateral','앞뒤':'Forward','리플레이':'Replay','주행 기록을 불러오는 중입니다.':'Loading replays.','주행 기록을 불러오지 못했습니다.':'Could not load replays.','주행':'Drive',
'설정':'Set','기록 HUD':'Recorded HUD','오픈파일럿 요구 가감속 / 브레이크 / 가속 페달':'openpilot demand / brake / accelerator','주행 로그 기반 HUD 켜기 / 끄기':'Recorded HUD on / off','영상 전체 화면':'Full screen','재생 위치':'Position','−10초':'−10 s','+10초':'+10 s','재생':'Play','일시 정지':'Pause','재생 배속':'Speed','배':'×','속도':'Speed','배터리 출력':'Battery power','배터리 사용':'Battery use','회생 충전':'Regeneration','기어':'Gear','고전압 배터리':'HV battery','주행 속도':'Speed','최고':'Max','속도 그래프에서 재생 위치 선택':'Choose a position on the speed chart','횡 G':'Lat. G','종 G':'Long. G',
'셀 최저':'Cell min','대표':'Pack','셀 최고':'Cell max','구동 · 전력':'Drive · power','공조·보조 전력':'Climate and auxiliary','외기 온도':'Outside','전비 · 잔량':'Efficiency · charge','남은 배터리':'Battery left','셀 전압 차':'Cell spread','회생':'Regen','페달':'Pedals','가속':'Accel.','브레이크':'Brake',
'주행 기록으로 돌아가기':'Back to trips','주행 이벤트':'Drive events','닫기':'Close','선택하면 2초 전부터 재생합니다.':'Plays from 2 seconds before the event.','전체':'All','오픈파일럿':'openpilot','차선':'Lane','알림':'Alerts','배터리 잔량':'Charge','공조·보조':'Climate','이벤트':'Events','개':'','오픈파일럿 켜짐':'openpilot on','오픈파일럿 꺼짐':'openpilot off','차선 변경 왼쪽':'Lane change left','차선 변경 오른쪽':'Lane change right','차선 변경':'Lane change',
'위치 기록이 없습니다.':'No location record.','두 손가락으로 지도를 움직이세요':'Use two fingers to move the map','영상을 불러오지 못했습니다.':'Could not load the video.','주행 카메라':'Road camera','구간':'Zone','분':'min','이 주행의 리플레이가 아직 없습니다.':'No replay for this drive yet.','콤마가 HA에 연결되면 자동으로 전송됩니다.':'It is sent automatically when the comma is connected to HA.','자동 전송이 꺼져 있습니다. HA에서 ‘주행 리플레이 자동 전송’을 켜 주세요.':'Automatic transfer is off. Turn on the replay transfer switch in HA.','이 주행은 {n}분이 아직 도착하지 않아 건너뜁니다.':'{n} min of this drive have not arrived yet and are skipped.','지금 쓸 수 있는 범위':'Available now','영상 불러오는 중':'Loading video','주행 데이터 불러오는 중':'Loading drive data',
'너드 모드':'Nerd mode','이 구간에는 상세 신호 기록이 없습니다.':'No detailed signals were recorded for this part.','모터 토크':'Motor torque','횡 G · 종 G':'Lateral · longitudinal G','가속 페달':'Accelerator','브레이크 페달':'Brake pedal','바퀴 속도':'Wheel speed','앞 왼쪽 속도':'Front left','앞 오른쪽 속도':'Front right','뒤 왼쪽 속도':'Rear left','뒤 오른쪽 속도':'Rear right','조향 · 차체':'Steering · body','핸들 회전 속도':'Steering rate','운전자 조향 토크':'Driver torque','회전율 (yaw)':'Yaw rate','횡가속도 (차체)':'Lateral accel.','종가속도':'Forward accel.','경사 포함':'with slope','추정 차량 무게':'Estimated mass','도로 경사':'Road slope','작동':'Active','대기':'Ready','배터리 · 전력':'Battery · power','BMS 내부 SOC':'BMS SOC','BMS 잔여 에너지':'BMS energy','BMS 최대 에너지':'BMS max energy','배터리 전류':'Battery current','방전 한계':'Discharge limit','충전 한계':'Charge limit','전비 (10초)':'Efficiency (10 s)','온도 · 냉각 · 절연':'Temperature · cooling · insulation','배터리 대표 온도':'Pack temperature','셀 최고 온도':'Cell max','셀 최저 온도':'Cell min','냉각수 목표 온도':'Coolant target','냉각수 리턴 온도':'Coolant return','확인 전':'unverified','냉각 펌프 1':'Coolant pump 1','냉각 펌프 2':'Coolant pump 2','절연 저항':'Insulation','셀 밸런싱':'Cell balancing','코드':'Code','핸들':'Steering','ABS 개입':'ABS active','TCS 개입':'TCS active','ESC 개입':'ESC active','출력 제한':'Power limited','왼쪽':'left','오른쪽':'right','제동':'brake','차체 · 자세':'Body','바퀴 · 구동 · 배터리':'Wheels · drive unit · battery','출력':'Power','배터리':'Battery','냉각수':'Coolant','외기':'Outside','목표':'Target','리턴':'Return','꺼짐':'Off','준비 중':'Starting','기록 없음':'not recorded','앞 왼쪽':'Front left','앞 오른쪽':'Front right','뒤 왼쪽':'Rear left','뒤 오른쪽':'Rear right','차체를 투명하게 한 배터리와 뒤쪽 모터':'See-through car with its wheels, battery and rear motor'};
const TEN='<text x="12" y="15.2" text-anchor="middle" font-size="8.6" font-weight="750" letter-spacing="-.4" fill="currentColor" stroke="none">10</text>';
const I={b10:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'+TEN,f10:'<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'+TEN,play:'<path class="f" d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.9-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z"/>',pause:'<path class="f" d="M7.5 5h2.2a.8.8 0 0 1 .8.8v12.4a.8.8 0 0 1-.8.8H7.5a.8.8 0 0 1-.8-.8V5.8a.8.8 0 0 1 .8-.8zM14.3 5h2.2a.8.8 0 0 1 .8.8v12.4a.8.8 0 0 1-.8.8h-2.2a.8.8 0 0 1-.8-.8V5.8a.8.8 0 0 1 .8-.8z"/>',down:'<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',prev:'<path d="m14.5 6-6 6 6 6"/>',next:'<path d="m9.5 6 6 6-6 6"/>',cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',full:'<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>',list:'<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',x:'<path d="m6.5 6.5 11 11m0-11-11 11"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// Turn signal and blind spot, drawn for the left side; the right side is mirrored.
const car=(x,y)=>`<path fill-rule="evenodd" d="M${x+5} ${y}h4a5 5 0 0 1 5 5v14a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4v-14a5 5 0 0 1 5-5zM${x+4.4} ${y+5}h5.2a1.6 1.6 0 0 1 1.6 1.7l-.3 2a1.2 1.2 0 0 1-1.2 1h-5.4a1.2 1.2 0 0 1-1.2-1l-.3-2a1.6 1.6 0 0 1 1.6-1.7zM${x+4.3} ${y+16}h5.4a1.2 1.2 0 0 1 1.2 1.2v1.3a1.2 1.2 0 0 1-1.2 1.2h-5.4a1.2 1.2 0 0 1-1.2-1.2v-1.3a1.2 1.2 0 0 1 1.2-1.2z"/>`;
const side=k=>`<div class="side ${k}"><svg class="sig" viewBox="0 0 50 50"><path d="M4.4 22.6 20.6 7.2c2.2-2 5.4-.6 5.4 2.4V16h15.5a4.5 4.5 0 0 1 4.5 4.5v9a4.5 4.5 0 0 1-4.5 4.5H26v6.4c0 3-3.2 4.4-5.4 2.4L4.4 27.4a3.3 3.3 0 0 1 0-4.8z"/></svg><svg class="bsd" viewBox="0 0 50 54">${car(33,2)}${car(3,29)}<path class="w" d="M26 24a9 9 0 0 0 9 9M20 24a15 15 0 0 0 15 15"/></svg></div>`;

const CSS=`
:host{display:block;container-type:inline-size;color:var(--o-ink);font-variant-numeric:tabular-nums}
*{box-sizing:border-box}button,select{font:inherit;color:inherit}svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
button:focus-visible,select:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--o-accent);outline-offset:2px}
.wrap{max-width:1400px;margin:auto;padding:0 max(24px,env(safe-area-inset-right)) calc(40px + env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left))}[hidden]{display:none!important}.st{margin:0 0 14px;font-size:12.5px;color:var(--o-muted)}svg .f{fill:currentColor;stroke:none}
.top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:12px;padding:calc(14px + env(safe-area-inset-top)) 0 14px;background:var(--o-bg)}
.rd{display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:color-mix(in srgb,var(--o-ink) 7%,transparent);cursor:pointer}.rd svg{width:20px;height:20px}.top .rd{width:48px;height:48px;background:var(--o-surface)}
.pick{display:flex;align-items:center;gap:10px;min-width:0;min-height:48px;padding:8px 18px 8px 22px;border:0;border-radius:99px;background:var(--o-surface);text-align:left;cursor:pointer}.pick h2{margin:0;font-size:16px;font-weight:700;letter-spacing:-.02em;white-space:nowrap}.pick h2 i{font-style:normal}.pick p{margin:0;font-size:14px;color:var(--o-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pick svg{width:16px;height:16px;margin-left:4px}
.acts{display:flex;align-items:center;gap:8px;margin-left:auto}.acts .b{height:42px;padding:0 18px;background:var(--o-surface)}.acts .b.on{background:var(--o-surface);color:var(--o-accent)}
.r{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.sb{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.b{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px;border:0;border-radius:999px;background:color-mix(in srgb,var(--o-ink) 7%,transparent);font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}@media(hover:hover){.b:hover:not(:disabled),.rd:hover,.pick:hover{background:color-mix(in srgb,var(--o-ink) 12%,var(--o-surface))}}.b.ic{padding:0;width:38px;justify-content:center}.b:disabled{opacity:.35;cursor:default}.b.on{background:color-mix(in srgb,var(--o-accent) 14%,transparent);color:var(--o-accent)}
.card{min-width:0;padding:18px 20px;border-radius:26px;background:var(--o-surface)}
.cols{display:grid;grid-template-columns:minmax(0,1.62fr) minmax(0,1fr);gap:18px}.mapCol{display:flex;flex-direction:column;gap:14px;min-width:0}.mapCol .map{flex:1}.view,.map{border-radius:26px!important}
.load:is(.on,.data)~.big{opacity:0}.view .full{position:absolute;left:14px;bottom:14px;background:rgba(0,0,0,.45);color:#fff}.big{position:absolute;inset:0;margin:auto;width:74px;height:74px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.5);backdrop-filter:blur(10px);color:#fff;cursor:pointer}.big svg{width:34px;height:34px}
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
.deck{margin-top:18px;padding:12px 24px 16px}.deck #seek{display:block}
.ctrl{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;margin-top:8px}.time{display:flex;align-items:baseline;gap:7px;white-space:nowrap}.time b{font-size:22px;font-weight:700;letter-spacing:-.02em}.time small{font-size:14px;color:var(--o-muted)}#clip{margin-left:10px}
.keys{display:flex;align-items:center;gap:12px}.keys .rd svg{width:25px;height:25px}.keys .main{width:58px;height:58px;background:var(--o-accent);color:#fff}.keys .main svg{width:27px;height:27px}@media(hover:hover){.keys .main:hover{background:color-mix(in srgb,var(--o-accent) 88%,#fff)}}
.rates{justify-self:end;display:flex;padding:4px;border-radius:99px;background:color-mix(in srgb,var(--o-ink) 7%,transparent)}.rates button{min-width:44px;height:36px;padding:0 8px;border:0;border-radius:99px;background:none;color:var(--o-muted);font-size:13.5px;font-weight:600;cursor:pointer}.rates [aria-pressed=true]{background:var(--o-surface);color:var(--o-ink);box-shadow:0 1px 4px rgba(0,0,0,.14)}
.tools{display:none;gap:6px;justify-self:end}#rateB{font-size:14px;font-weight:700}#nerdB{font-size:12px;font-weight:750;letter-spacing:.01em;color:var(--o-muted)}#nerdB[aria-pressed=true]{background:var(--o-accent);color:#fff}
#seek{appearance:none;width:100%;height:26px;margin:0;background:none;cursor:pointer;--p:0%}#seek::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:linear-gradient(90deg,var(--o-accent) var(--p),color-mix(in srgb,var(--o-ink) 12%,transparent) var(--p))}#seek::-webkit-slider-thumb{appearance:none;width:16px;height:16px;margin-top:-5px;border-radius:50%;background:var(--o-ink);border:0}#seek::-moz-range-track{height:6px;border-radius:6px;background:color-mix(in srgb,var(--o-ink) 12%,transparent)}#seek::-moz-range-progress{height:6px;border-radius:6px;background:var(--o-accent)}#seek::-moz-range-thumb{width:16px;height:16px;border:0;border-radius:50%;background:var(--o-ink)}
.dials{display:grid;grid-template-columns:1.35fr 1fr 1fr 1.15fr;gap:18px;margin-top:18px}.two{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:center;justify-items:center}
.dial{position:relative;width:100%;max-width:164px}.dial svg{display:block;width:100%;height:auto;stroke-width:12}.dial path{fill:none}.rail{stroke:color-mix(in srgb,var(--o-ink) 9%,transparent)}path.val{fill:var(--o-accent)!important;stroke:none}path.val.back{fill:var(--o-green)!important}.dial .lim{stroke:color-mix(in srgb,var(--o-ink) 42%,transparent);stroke-width:2;stroke-linecap:butt;stroke-dasharray:3.5 4.5}.zero{stroke:var(--o-ink);stroke-width:2.4;stroke-linecap:butt}.dial text{font-size:11px;font-weight:600;fill:var(--o-faint);stroke:none;text-anchor:middle}
.dial .n{font-size:35px;font-weight:700;fill:var(--o-ink)}.regen .n{fill:var(--o-green)}.dial .u{font-size:13.5px;fill:var(--o-muted)}.dial label{display:block;margin-top:-6px;text-align:center;font-size:12.5px;font-weight:600;color:var(--o-muted);white-space:nowrap}
.dt small{display:block;font-size:12.5px;font-weight:600;color:var(--o-muted);margin-bottom:3px;white-space:nowrap}.dt strong{font-size:23px;font-weight:650;letter-spacing:-.03em;white-space:nowrap}.dt strong em{font-style:normal;font-size:12.5px;font-weight:600;color:var(--o-muted);letter-spacing:0;margin-left:2px}.dt+.dt{margin-top:14px}.dt strong{font-variant-numeric:tabular-nums}.dt span{position:relative}.neg::before{content:'−'}
h3{margin:0;font-size:14px;font-weight:700}.mut{font-size:12px;color:var(--o-muted)}
.tb{padding:14px 18px 11px}.tb .sb{flex-wrap:nowrap}.tb h3{font-size:14.5px;font-weight:650;white-space:nowrap}.tb .mut{font-size:12.5px;white-space:nowrap}.tb .mut b{color:var(--o-ink);font-weight:650}
#tr{position:relative;height:72px;margin:6px 0 5px;cursor:pointer;touch-action:none}#tr svg{display:block;width:100%;height:100%;stroke-width:1.8;stroke-linecap:butt}#tr polygon{fill:color-mix(in srgb,var(--o-faint) 24%,transparent);stroke:none}#tr polyline{stroke:var(--o-faint);vector-effect:non-scaling-stroke}#tr .done polygon{fill:color-mix(in srgb,var(--o-accent) 24%,transparent)}#tr .done polyline{stroke:var(--o-accent)}#tr .op polygon{fill:color-mix(in srgb,var(--o-green) 24%,var(--o-surface))}#tr .op polyline{stroke:color-mix(in srgb,var(--o-green) 62%,var(--o-surface))}#tr .op .done polygon{fill:color-mix(in srgb,var(--o-green) 42%,var(--o-surface))}#tr .op .done polyline{stroke:var(--o-green)}#tr i{position:absolute;top:-3px;bottom:-3px;width:2.5px;margin-left:-1.25px;border-radius:3px;background:var(--o-ink)}
.pedals{display:grid;grid-template-columns:1.1fr 1fr 1fr 1fr;gap:8px;align-items:end;text-align:center}.pedals small{font-size:12px;color:var(--o-muted);white-space:nowrap}.gr{align-self:stretch;display:grid;align-content:center}.gr b{font-size:32px;line-height:1.2}.ped2{display:grid;justify-items:center;gap:5px}.ped2 b{font-size:13px;font-weight:650}.ped2 span{position:relative;width:16px;height:92px;border-radius:9px;background:color-mix(in srgb,var(--o-ink) 10%,transparent);overflow:hidden}.ped2 i{position:absolute;left:0;right:0;bottom:0;height:0;background:var(--o-green)}.ped2 #brkB{background:var(--o-red)}
.g{display:flex;align-items:center;justify-content:center;gap:20px}.scope{position:relative;width:118px;height:118px;flex:none;border-radius:50%;border:1px solid var(--o-line-2);background:radial-gradient(circle closest-side,transparent 47%,var(--o-line-2) 48%,transparent 50%),linear-gradient(transparent 49.5%,var(--o-line) 49.5% 50.5%,transparent 50.5%),linear-gradient(90deg,transparent 49.5%,var(--o-line) 49.5% 50.5%,transparent 50.5%)}.scope i{position:absolute;left:50%;top:50%;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:var(--o-accent)}.g .dt strong{font-size:19px}
.temps{display:grid;gap:15px;align-content:center}.temps>div{display:grid;grid-template-columns:1fr auto;gap:7px 10px;align-items:baseline}.temps span{font-size:13px;color:var(--o-muted);white-space:nowrap}.temps b{font-weight:650;white-space:nowrap}.temps .tr{grid-column:1/-1}
.tr{position:relative;height:10px;border-radius:10px;background:linear-gradient(90deg,color-mix(in srgb,#2f9bff 34%,transparent),color-mix(in srgb,var(--o-green) 30%,transparent) 45% 75%,color-mix(in srgb,var(--o-amber) 42%,transparent) 88%,color-mix(in srgb,var(--o-red) 50%,transparent))}.temps .tr{height:8px}.tr i{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--o-ink);box-shadow:0 0 0 3px var(--o-surface)}.tr u{position:absolute;top:0;bottom:0;border-radius:10px;min-width:10px;background:color-mix(in srgb,var(--o-ink) 55%,transparent)}
.cells{display:grid;grid-template-columns:repeat(6,1fr);margin-top:18px}.cells>div{min-width:0;padding:0 20px;border-left:1px solid var(--o-line)}.cells>div:first-child{border:0;padding-left:0}.cells label{display:block;font-size:13px;color:var(--o-muted);white-space:nowrap}.cells strong{font-size:24px;font-weight:650;letter-spacing:-.03em;white-space:nowrap}.cells strong small{margin-left:3px;font-size:12px;font-weight:500;color:var(--o-muted);letter-spacing:0}.low{color:var(--o-amber)}.crit{color:var(--o-red)}
.bar{height:8px;border-radius:8px;background:color-mix(in srgb,var(--o-ink) 9%,transparent);overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:8px;background:var(--o-accent)}.mid{position:relative}.mid::after{content:'';position:absolute;left:calc(50% - 1px);top:0;width:2px;height:100%;background:var(--o-ink)}.mid i{position:absolute;top:0;left:50%;border-radius:0 8px 8px 0}.mid i.back{border-radius:8px 0 0 8px;background:var(--o-green)}
.pkl{overflow-y:auto;scrollbar-width:thin}.pkl h3{margin:16px 0 6px;font-size:14px;color:var(--o-muted)}.pkl h3 i{font-style:normal}.pkl h3:first-child{margin-top:0}.pkl button{display:grid;grid-template-columns:1fr auto 18px;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-radius:15px;background:none;text-align:left;cursor:pointer}.pkl button:hover,.pkl .on{background:color-mix(in srgb,var(--o-ink) 6%,transparent)}.pkl b{font-weight:600}.pkl span{color:var(--o-muted)}.pkl svg{color:var(--o-accent)}
.none{padding:26px;font-size:13px;color:var(--o-muted)}
dialog{width:min(460px,calc(100vw - 28px));max-height:min(640px,84vh);padding:22px;border:0;border-radius:var(--o-r);background:var(--o-surface-2);color:var(--o-ink);overflow:hidden}dialog[open]{display:flex;flex-direction:column;gap:14px}dialog::backdrop{background:rgba(0,0,0,.45)}dialog h2{margin:0;font-size:17px}.evl{overflow-y:auto;scrollbar-width:thin}
.ev{display:grid;grid-template-columns:8px 58px 1fr;align-items:center;gap:10px;width:100%;padding:11px 8px;border:0;border-radius:10px;background:none;text-align:left;font-size:14px;cursor:pointer}.ev:hover{background:color-mix(in srgb,var(--o-ink) 6%,transparent)}.ev i{width:8px;height:8px;border-radius:50%;background:var(--o-accent)}.ev.lane i{background:var(--o-green)}.ev.alert i{background:var(--o-amber)}.ev em{font-style:normal;color:var(--o-muted)}
@container (max-width:1180px){.dials{grid-template-columns:1fr 1fr}.rates button{min-width:38px}}
@container (max-width:900px){.stage{display:flex;flex-direction:column;gap:12px}.cols,.mapCol{display:contents}.deck{order:2;margin:0}.map{order:3;height:200px;flex:none!important}.tb{order:4}.rates,.acts .nm{display:none}.tools{display:flex}.top{gap:6px;padding:calc(8px + env(safe-area-inset-top)) 0 10px}.top .rd{width:44px;height:44px}.pick{flex:1;min-height:44px}.pick svg{margin-left:auto}.acts{gap:5px;margin:0}.acts .b{height:44px}.cells>div{padding:0 12px}.cells strong{font-size:20px}}
@container (max-width:640px){.wrap{padding-inline:max(16px,env(safe-area-inset-left)) max(16px,env(safe-area-inset-right));padding-bottom:calc(20px + env(safe-area-inset-bottom))}
 .top .rd{width:42px}.pick{display:block;padding:5px 12px}.pick svg,#ev svg{display:none}.pick h2{font-size:13.5px;line-height:1.3;letter-spacing:-.03em;overflow:hidden;text-overflow:ellipsis}.pick p{font-size:11.5px;line-height:1.3;letter-spacing:-.03em}.acts .b{padding:0 13px;font-size:13px}
 .stage{display:grid;grid-template-columns:1fr 1fr;gap:8px}.view,.deck{grid-column:1/-1}.card{padding:8px 12px;border-radius:18px}.view,.map{border-radius:18px!important}.view .full{left:8px;bottom:8px;width:38px;height:38px}.big{width:62px;height:62px}.deck{padding:4px 12px 7px}#seek{height:24px}
 .ctrl{grid-template-columns:1fr auto 1fr;margin:0}.time{flex-direction:column;gap:0;line-height:1.2}.time b{font-size:18px}.time small{font-size:11px}#clip{display:none}.keys{gap:8px}.keys .rd,.tools .rd{width:40px;height:40px}.keys .main{width:44px;height:44px}.keys .main svg{width:23px;height:23px}
 .map{height:100px!important;min-height:0}.map .leaflet-control-zoom{display:none}.map .leaflet-control-attribution{font-size:8px!important;margin:0!important}.tb{display:flex;flex-direction:column;height:100px;padding:9px 12px 7px}.tb h3{font-size:12.5px}.tb .mut{font-size:11px}.tb .sb{gap:4px}#tr{flex:1;min-height:0;height:auto;margin:4px 0}
 .dials{gap:8px;margin-top:8px}.two{gap:8px}.dial{max-width:82px}.dial .lo2{display:none}.dial .n{font-size:40px}.dial .u{font-size:19px}.dial label{margin-top:-4px;font-size:11px}.pedals{gap:3px}.pedals small{font-size:10.5px;letter-spacing:-.04em}.gr b{font-size:24px}.ped2{gap:2px}.ped2 b{font-size:10.5px}.ped2 span{width:12px;height:44px}
 .g{gap:12px;justify-content:flex-start}.scope{width:64px;height:64px}.scope i{width:9px;height:9px;margin:-4.5px 0 0 -4.5px}.g .dt small{margin:0;font-size:11px}.g .dt strong{font-size:14px}.g .dt strong em{font-size:10.5px}.g .dt+.dt{margin-top:3px}.temps{gap:6px}.temps>div{gap:3px 8px}.temps span{font-size:11px}.temps b{font-size:12.5px;line-height:1.25}.temps .tr{height:6px}.temps .tr i{width:10px;height:10px;margin:-5px 0 0 -5px;box-shadow:0 0 0 2px var(--o-surface)}
 .cells{gap:0;margin-top:8px;padding:7px 4px}.cells>div,.cells>div:first-child{padding:0 2px;text-align:center}.cells label{font-size:10.5px;letter-spacing:-.04em;overflow:hidden;text-overflow:ellipsis}.cells strong{display:block;font-size:16px;line-height:1.25}.cells strong small{display:block;margin:0;font-size:10px;line-height:1.1}
 .spd b{font-size:36px}.spd span{font-size:11px}.side{top:35px;width:27px;height:27px;margin-left:-13.5px;transform:translateX(-52px)}.side.right{transform:translateX(52px) scaleX(-1)}.side .bsd{transform:translateX(-33px)}.set{left:9px;top:9px;min-width:54px;padding:5px 8px}.set b{font-size:18px}.sign{right:10px;top:9px}.sign b{width:38px;height:38px;border-width:4px;font-size:15px}.ped{right:8px;bottom:8px;padding:6px 8px;gap:7px}.ped span{height:32px}.view .alert{bottom:12px;max-width:48%;padding:7px 12px;font-size:12px}}
@container (max-width:380px){.pick h2 i{display:none}.acts .b{padding:0 9px;font-size:12.5px}.keys{gap:5px}.tools{gap:4px}.keys .rd:not(.main),.tools .rd{width:37px;height:37px}#mx{font-size:0}#mx b{font-size:11px}.cells label{font-size:9.5px;letter-spacing:-.07em}}
`;

// Gauges. The power gauge has 0 at 12 o'clock: use fills to the right, regeneration to the left.
// Power gauge ends = 100% of the 150 kW (204 PS) car, as battery power: full pedal stops at 155 kW and the hardest regeneration at 111 kW while the battery allowed more.
const PMAX=155,RMAX=111,SMAX=170,TMAX=310,GA=135; // the car stops at 160 km/h (164 on the cluster)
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
  setup(card,lang,entry,drive){this.card=card;this.lang=lang;this.entry=entry;this.wanted=drive;this.build();this.$('.top h2').innerHTML=drive.title;this.$('.top p').textContent=drive.detail}
  connectedCallback(){this.live=true;this.timer=setInterval(()=>{if(!document.hidden)this.poll()},POLL_MS);this.loop();this.start()}
  disconnectedCallback(){this.live=false;this.pause();cancelAnimationFrame(this.raf);clearInterval(this.timer)}
  destroy(){this.pause();this.v?.forEach(v=>{v.removeAttribute('src');v.load()});this.wipe();this.ro?.disconnect();this.forget();this.remove()}
  async get(path,signal){const r=await this.hass.fetchWithAuth(API+encodeURIComponent(this.entry)+'/'+path,{signal,cache:path.endsWith('/pt.json.gz')?'no-cache':'default'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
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
    this.trip.ops=opSpans(x.events,parts,off);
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
    const pd=(l,i,x='')=>`<div class="ped2">${x}<span><i id="${i}B"></i></span><small>${l}</small></div>`,cell=(l,i,u)=>`<div><label>${l}</label><strong><span id="${i}">—</span><small id="${i}U">${u}</small></strong></div>`;
    this.shadowRoot.innerHTML=`<link rel="stylesheet" href="${ASSETS}leaflet.css"><style>${CSS}</style><div class="wrap">
    <div class="top"><button class="rd" id="back" aria-label="${this.t('주행 기록으로 돌아가기')}">${svg('prev')}</button><button class="pick" id="pick" title="${this.t('주행 선택')}"><h2></h2><p></p>${svg('down')}</button><div class="acts"><button class="b on" id="hud" aria-pressed="true" title="${this.t('주행 로그 기반 HUD 켜기 / 끄기')}">HUD</button><button class="b" id="ev">${svg('list')}<span>${this.t('이벤트')}</span></button></div></div><p class="st" hidden></p><div class="none" id="none">${this.t('주행 기록을 불러오는 중입니다.')}</div><div id="body" hidden>
    <div class="stage"><div class="cols"><div class="view" id="view"><div class="pic"><video muted playsinline preload="auto"></video><video muted playsinline preload="auto"></video><canvas aria-label="${this.t('기록 HUD')}"></canvas></div>
      <div class="hud"><div class="shade"></div><div class="set" id="set"><small>${this.t('설정')}</small><b>—</b></div><div class="spd"><b id="hs">—</b><span>km/h</span></div>${side('left')}${side('right')}<div class="sign" id="sign"><b></b><span></span></div><div class="edge" id="edge"></div>
      <div class="ped" title="${this.t('오픈파일럿 요구 가감속 / 브레이크 / 가속 페달')}"><div><span><i id="opB"></i></span>OP</div><div><span><i id="hbB" style="background:#ff4d4f"></i></span>B</div><div><span><i id="hgB" style="background:#1fcf78"></i></span>A</div></div></div>
      <div class="alert" id="alert"></div><div class="load" id="load" data-text="${this.t('영상 불러오는 중')}"></div><button class="big" id="big" tabindex="-1" aria-hidden="true">${svg('play')}</button><button class="rd full" id="full" aria-label="${this.t('영상 전체 화면')}">${svg('full')}</button></div>
      <div class="mapCol"><div class="map" id="map"></div>
      <div class="card tb"><div class="sb"><h3>${this.t('주행 속도')}</h3><span class="mut" id="mx"></span></div><div id="tr" tabindex="0" role="slider" aria-label="${this.t('속도 그래프에서 재생 위치 선택')}" aria-valuemin="0"></div><div class="sb mut"><span id="t0"></span><span id="t1"></span></div></div></div></div>
    <div class="card deck ctl"><input id="seek" type="range" min="0" step=".1" aria-label="${this.t('재생 위치')}">
      <div class="ctrl"><div class="time"><b id="now"></b><small id="dur"></small><small id="clip"></small></div><div class="keys"><button class="rd" data-j="-10" aria-label="${this.t('10초 뒤로')}">${svg('b10')}</button><button class="rd main" id="play" aria-label="${this.t('재생')}">${svg('play')}</button><button class="rd" data-j="10" aria-label="${this.t('10초 앞으로')}">${svg('f10')}</button></div><div class="rates" role="group" aria-label="${this.t('재생 배속')}">${RATES.map(v=>`<button data-r="${v}">${v}×</button>`).join('')}</div><span class="tools"><button class="rd" id="rateB" aria-label="${this.t('재생 배속')}">1×</button></span></div></div></div>
    <div class="dials"><div class="card two"><div class="dial"><svg viewBox="0 0 176 166"><path class="rail" d="${arc(-GA,GA)}"/><path class="val" id="spdA"/><text class="lo2" x="36" y="162">0</text><text class="lo2" x="140" y="162">${SMAX}</text><text class="n" id="spd" x="88" y="90.3">—</text><text class="u" x="88" y="111.3">km/h</text></svg><label>${this.t('속도')}</label></div>
      <div class="dial" id="pw" role="img"><svg viewBox="0 0 176 166"><path class="rail" id="kwR" d="${arc(-GA,GA)}"/><path class="lim" id="kwL"/><path class="val" id="kwA"/><path class="zero" d="M88 9V21"/><text class="lo2" x="36" y="162">−${RMAX}</text><text class="lo2" x="140" y="162">+${PMAX}</text><text class="n" id="kw" x="88" y="90.3">—</text><text class="u" x="88" y="111.3">kW</text></svg><label id="kwS">${this.t('배터리 출력')}</label></div></div>
      <div class="card pedals"><div class="gr"><small>${this.t('기어')}</small><b id="gear">—</b></div>${pd(this.t('가속'),'gas','<b id="gas">—</b>')}${pd(this.t('브레이크'),'brk','<b id="brk">—</b>')}${pd(this.t('보조'),'opn','<b id="opn">—</b>')}</div>
      <div class="card g"><div class="scope"><i></i></div><div>${dt(this.t('횡 G'),'lat','g')}${dt(this.t('종 G'),'lon','g')}</div></div>
      <div class="card temps">${[['배터리 온도','temp','<i id="tempD"></i>'],['셀 범위','cellT','<u id="cellD"></u>'],['외기 온도','out','<i id="outD"></i>']].map(([l,i,d])=>`<div><span>${this.t(l)}</span><b id="${i}">—</b><div class="tr">${d}</div></div>`).join('')}</div></div>
    <div class="card cells">${cell(this.t('남은 배터리'),'soc','%')}${cell(this.t('전비'),'eff','km/kWh')}${cell(this.t('모터 토크'),'tq','Nm')}${cell(this.t('공조·보조'),'aux','kW')}${cell(this.t('고전압'),'hv','V')}${cell(this.t('셀 전압 차'),'cell','mV')}</div></div></div>
    <dialog id="dlg"><div class="sb"><h2>${this.t('주행 이벤트')}</h2><button class="b ic" id="dx" aria-label="${this.t('닫기')}">${svg('x')}</button></div><div class="r" id="flt"></div><div class="evl"></div><span class="mut">${this.t('선택하면 2초 전부터 재생합니다.')}</span></dialog>
    <dialog id="pk"><div class="sb"><h2>${this.t('주행 선택')}</h2><button class="b ic" id="px" aria-label="${this.t('닫기')}">${svg('x')}</button></div><div class="pkl"></div></dialog>`;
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
    on('#pick',()=>this.choose());on('#px',()=>this.$('#pk').close());this.$('#pk').onclick=e=>{if(e.target===this.$('#pk'))this.$('#pk').close()};
    this.shadowRoot.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>this.seek(this.sec+ +b.dataset.j));
    this.shadowRoot.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>this.speed(+b.dataset.r));on('#rateB',()=>this.speed(RATES[(RATES.indexOf(this.rate)+1)%RATES.length]));this.speed(this.rate);this.$('#seek').oninput=e=>this.seek(+e.target.value);
    const tr=this.$('#tr'),pos=e=>{const r=tr.getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*this.trip.duration_s};
    tr.onpointerdown=e=>{this.drag=true;tr.setPointerCapture(e.pointerId);this.seek(pos(e))};tr.onpointermove=e=>this.drag&&this.seek(pos(e));tr.onpointerup=tr.onpointercancel=()=>{this.drag=false};
  }
  speed(r){this.rate=r;this.v.forEach(v=>v.playbackRate=r);this.shadowRoot.querySelectorAll('[data-r]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.r===r));this.$('#rateB').textContent=r+'×'}
  // The other drives with a replay, without going back to the list.
  choose(){
    const z=this.zone,L=(this.card.trips||[]).map(x=>x?.data).filter(x=>hasReplay(this.card,x)),days=new Map();for(const x of L){const d=dayOf(x.started_at,z);days.set(d,[...(days.get(d)||[]),x])}
    this.$('.pkl').replaceChildren(...[...days].flatMap(([,a])=>{const h=document.createElement('h3');h.innerHTML=dayName(a[0].started_at,z,this.lang);return [h,...a.map(x=>{const b=document.createElement('button'),w=span(x);b.className=w.start===this.wanted.start?'on':'';b.innerHTML=`<b>${hm(w.start,z)} – ${hm(w.end,z)}</b><span>${f((x.distance_m||0)/1000,1)} km</span>${svg('play')}`;b.onclick=()=>{this.$('#pk').close();this.change(x)};return b})]}));
    this.$('#pk').showModal();globalThis.carrotBack?.dialog(this.$('#pk'));this.$('.pkl .on')?.scrollIntoView({block:'center'});
  }
  async change(x){const w=about(this.card,this.lang,x);this.wanted=w;this.$('.top h2').innerHTML=w.title;this.$('.top p').textContent=w.detail;await this.open(w);if(this.live&&this.trip&&!this.playing)this.toggle()}
  showTrip(){
    const t=this.trip,D=t.duration_s,z=this.zone,top=Math.max(20,...t.speed.map(p=>p[1]||0));
    const pts=t.speed.map(([x,v])=>[(x/D*100).toFixed(2),(96-(v||0)/top*90).toFixed(1)].join()).join(' ');
    const shape=`<polygon points="0,100 ${pts} 100,100"/><polyline points="${pts}"/>`,both=`${shape}<g class="done" clip-path="url(#doneC)">${shape}</g>`;
    this.$('#tr').innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><clipPath id="doneC"><rect id="doneR" width="0" height="100"/></clipPath><clipPath id="opC">${t.ops.map(([a,b])=>`<rect x="${a/D*100}" width="${Math.max(.15,(b-a)/D*100)}" height="100"/>`).join('')}</clipPath>${both}<g class="op" clip-path="url(#opC)">${both}</g></svg><i></i>`;this.$('#tr').setAttribute('aria-valuemax',Math.round(D));this.$('#seek').max=D;
    this.$('#mx').innerHTML=`${this.t('최고')} <b>${f(t.max)}</b> km/h`;this.$('#t0').textContent=hm(t.start,z);this.$('#t1').textContent=hm(t.end,z);this.$('#ev span').textContent=`${this.t('이벤트')} ${t.events.length}`;this.$('#ev').setAttribute('aria-label',`${this.t('이벤트')} ${t.events.length}`);this.$('#ev').disabled=!t.events.length;
    this.drawMap();this.minute=-1;this.seek(0);
  }
  // Leaflet can still draw once more after a map is removed, so drawing is switched off first.
  wipe(){const m=this.map;if(!m)return;m.eachLayer(l=>{if(l._clear)l._clear=l._draw=()=>{}});m.remove();this.map=null}
  async drawMap(){
    const box=this.$('#map'),t=this.trip,r=t.route.filter(p=>Math.abs(p[1])<=90&&Math.abs(p[2])<=180);this.wipe();this.ro?.disconnect();
    if(r.length<2){box.innerHTML=`<div class="none">${this.t('위치 기록이 없습니다.')}</div>`;return}
    let L;try{L=await leaflet()}catch{return}if(this.trip!==t)return;this.wipe();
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
    if(!this.$('#dlg').open){this.$('#dlg').showModal();globalThis.carrotBack?.dialog(this.$('#dlg'))}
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
  icon(){const b=this.$('#play');if(b){b.innerHTML=svg(this.playing?'pause':'play');b.setAttribute('aria-label',this.t(this.playing?'일시 정지':'재생'));this.$('#big').hidden=this.playing}}
  onKey(e){if(!this.trip||e.ctrlKey||e.metaKey||e.altKey||this.$('#dlg').open)return;const a=e.composedPath()[0];if(/^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName||''))return;
    if(e.key===' '&&a?.tagName!=='BUTTON'){e.preventDefault();this.toggle()}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.seek(this.sec+(e.key==='ArrowLeft'?-10:10))}}
  loop(){cancelAnimationFrame(this.raf);const step=()=>{if(!this.live)return;this.raf=requestAnimationFrame(step);if(!this.trip||(!this.playing&&!this.dirty)||this.early())return;this.dirty=false;this.paint()};step()}
  early(){return false}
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
    set('now',clock(this.sec));set('dur','/ '+clock(D));set('clip',new Date(this.wall()).toLocaleTimeString('en-GB',{timeZone:this.zone}));
    const c=this.data(this.minute)||{},H=c.hud,L=this.$('#load'),lack=!(H&&c.pt);if(L.classList.contains('data')!==lack){L.classList.toggle('data',lack);L.dataset.text=this.t(lack?'주행 데이터 불러오는 중':'영상 불러오는 중')}let r=null;if(H){let a=0,b=H.length-1;while(a<b){const m=(a+b+1)>>1;H[m][0]<=t+.026?a=m:b=m-1}r=Math.abs(H[a][0]-t)<.3?H[a]:null}
    if(H)c.side||=sideCars(H);this.draw(r,c.side,t);this.row=r;const m=r?.[17],q=this.values(c.pt?.rows,t),[,kw,gear,hv,gas,brk,soc,temp,lo,hi,lat,lon,cell,aux,out]=q,eff=this.efficiency(t);
    const kph=r?r[1]:gear==='P'?0:null;set('spd',f(kph));set('hs',f(kph));A('spd',full(E('spd',(kph||0)/SMAX)));
    const vs=m&&(m.vCruiseCluster||m.vCruise);this.$('#set b').textContent=m?.enabled&&vs>0&&vs<250?f(vs):'—';this.$('#set').classList.toggle('on',!!m?.enabled);
    const vw=this.$('#view'),bw=(vw.clientWidth*.007).toFixed(1)+'px',ed=this.$('#edge');if(this.edge!==bw)vw.style.setProperty('--edge',this.edge=bw);ed.classList.toggle('on',!!m?.enabled);ed.classList.toggle('half',!m?.enabled&&!!m?.mads);
    for(const k of ['left','right']){const [sig,bsd]=this.$('.side.'+k).children,blind=!!m?.[k+'Blindspot'],lit=m?.[k+'Blinker']||(m?.laneChangeDirection===k&&m.laneChangeState!=='off');bsd.style.opacity=blind?1:0;sig.style.opacity=!lit?0:this.playing?Math.min(1,.15+1.7*Math.exp(-(t%.75)/.3)):1}
    const g=this.$('#sign');g.classList.toggle('on',!!m?.cam);if(m?.cam){g.firstElementChild.textContent=f(m.cam.rawLimitKph);g.lastElementChild.textContent=(m.cam.isSection?this.t('구간')+' ':'')+(m.cam.distM>=1000?f(m.cam.distM/1000,1)+' km':f(m.cam.distM)+' m')}
    const al=this.$('#alert');if(H&&!this.failed){const a=this.hud&&(c.alerts||=alerts(H)).find(a=>t>=a.from&&t<a.to);al.classList.toggle('on',!!a);if(a&&al.dataset.k!==a.key){al.dataset.k=a.key;al.textContent=a.text;if(a.more){const x=document.createElement('small');x.textContent=a.more;al.append(x)}}}
    const op=E('op',demand(r)),oh=Math.abs(op)*50,ob=this.$('#opB').style;ob.height=oh+'%';ob.bottom=(op<0?50-oh:50)+'%';ob.background=op<0?'#ffad1f':'#2f7bff';B('hg',gas,'height');B('hb',brk,'height');
    const regen=kw<-.05;const nu=(id,v)=>{const e=this.$('#'+id);e.setAttribute('y',v==null?86.5:90.3);e.nextElementSibling.style.display=v==null?'none':''};nu('spd',kph);nu('kw',kw);set('kw',kw==null?'—':(regen?'−':kw>.05?'+':'')+f(Math.abs(kw),1));this.$('#pw').classList.toggle('regen',regen);const w=this.t(kw==null?'배터리 출력':regen?'회생 충전':'배터리 사용');set('kwS',w);const pw=E('kw',Math.max(-1,Math.min(1,(kw||0)/(kw<0?RMAX:PMAX))));A('kw',fill(0,pw*GA));this.limit(t);this.$('#kwA').classList.toggle('back',pw<0);this.$('#pw').setAttribute('aria-label',`${w} ${f(kw,1)} kW`);
    const tc=c.pt?.cols?.indexOf('torque_nm')??-1,tq=tc<0?null:q[tc];set('tq',f(tq).replace('-','−'));
    set('gear',gear||'—');set('hv',f(hv));signed('lat',lat,2);signed('lon',lon,2);const z=(id,x)=>E(id,Math.max(-1,Math.min(1,(x||0)*80/44)))*42.3,ball=this.$('.scope i').style;ball.left=50+z('lat',lat)+'%';ball.top=50-z('lon',lon)+'%';
    const deg=x=>x==null?'—':f(x,1).replace('-','−')+'°',dot=(id,x)=>{const e=this.$('#'+id).style;e.opacity=x==null?0:1;if(x!=null)e.left=E(id,tx(x)/100)*100+'%'};
    set('temp',deg(temp));dot('tempD',temp);set('cellT',lo==null||hi==null?'—':deg(lo)+' ~ '+deg(hi));const ca=E('ca',tx(lo||0)/100),cb=E('cb',tx(hi||0)/100),cu=this.$('#cellD').style;cu.opacity=lo==null||hi==null?0:1;cu.left=ca*100+'%';cu.width=Math.max(0,cb-ca)*100+'%';set('out',deg(out));dot('outD',out);
    set('aux',f(aux,2));set('eff',eff==='regen'?this.t('회생'):f(eff,1));set('effU',eff==='regen'?'':'km/kWh');
    set('soc',f(soc,1));const sp=this.$('#soc').parentNode;sp.classList.toggle('low',soc!=null&&soc<30);sp.classList.toggle('crit',soc!=null&&soc<15);set('cell',f(cell));set('gas',gas==null?'—':f(gas)+'%');B('gas',gas,'height');set('brk',brk==null?'—':f(brk)+'%');B('brk',brk,'height');
    const on=this.$('#opnB').style;on.height=oh+'%';on.bottom=(op<0?50-oh:50)+'%';on.background=op<0?'var(--o-amber)':'var(--o-accent)';set('opn',r?.[7]&&typeof r[8]==='number'?f(r[8],1).replace('-','−'):'—');
    this.$('#doneR').setAttribute('width',p);
    if(this.map&&this.dot){const P=this.trip.route;let a=0,b=P.length-1;while(a<b){const y=(a+b+1)>>1;P[y][0]<=this.sec?a=y:b=y-1}const n=P[Math.min(P.length-1,a+1)],k=Math.min(1,Math.max(0,(this.sec-P[a][0])/(n[0]-P[a][0]||1))),at=[P[a][1]+(n[1]-P[a][1])*k,P[a][2]+(n[2]-P[a][2])*k];this.dot.setLatLng(at);if(!this.map.getBounds().contains(at))this.map.panTo(at,{animate:false})}
  }
  // A bar from the middle; x is -1 to 1, green while the car is braked by the motor.
  midBar(e,x,green){e.style.width=Math.abs(x)*50+'%';e.style.left=(x<0?50+x*50:50)+'%';e.style.borderRadius=x<0?'8px 0 0 8px':'0 8px 8px 0';e.classList.toggle('back',!!green)}
  // The ends of the power gauge stay. What the battery does not allow now (cold, full or nearly empty) is a thin dashed line.
  limit(t){
    const [use,regen]=this.limits(t),G=this.shown,part=(id,v,max)=>{const x=v==null?1:Math.min(1,Math.max(0,v/max));G[id]??=x;const y=this.ease(id,x);return y>.985?1:y},hi=part('limP',use,PMAX),lo=part('limR',regen,RMAX);
    const gap=9,L=[lo<1&&GA*(1-lo)>gap+2?arc(-GA,-GA*lo-gap):'',hi<1&&GA*(1-hi)>gap+2?arc(GA*hi+gap,GA):''].join(''),key=lo.toFixed(4)+hi.toFixed(4);if(this.lim===key)return;this.lim=key;
    this.$('#kwR').setAttribute('d',arc(-GA*lo,GA*hi));this.$('#kwL').setAttribute('d',L);
    for(const [k,x] of [['lo',lo],['hi',hi]])this.shadowRoot.querySelectorAll('.mid u.'+k).forEach(e=>{e.style.width=(1-x)*50+'%'});
    this.$('#pw').title=lo<1||hi<1?`${this.t('지금 쓸 수 있는 범위')}: ${this.t('회생')} ${f(Math.min(RMAX,lo*RMAX))} kW · ${this.t('배터리 사용')} ${f(Math.min(PMAX,hi*PMAX))} kW`:'';
  }
  limits(t){const c=this.data(this.minute)?.pt,R=c?.rows,k=c?.cols?.indexOf('discharge_limit_kw')??-1,r=k<0?null:R[Math.min(R.length-1,Math.max(0,Math.floor(t*5+1e-6)))];return r?[r[k],r[c.cols.indexOf('charge_limit_kw')]]:[]}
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
// Nerd mode: every recorded value on one page. id, key (column of pt.json), label, unit, decimals, drawing, scale from, scale to, note, colour.
// 'n' is a number with its last minute below; 'v' only a number, drawn in a figure. Recordings made before the columns after 'outside_c' existed show a dash for them.
const NERD=[
 ['A','kph','속도','km/h',0,'own'],['B','power_kw','배터리 출력','kW',1,'own'],['F','lat_g','횡 G · 종 G','g',2,'own'],
 ['C','gear','기어','',0,'gear'],['D','pedal_pct','가속 페달','%',0,'ped',0,100],['E','brake_pct','브레이크 페달','%',0,'ped',0,100,'','red'],
 [11,'steer_rate','핸들 회전 속도','°/s',0,'v'],[12,'steer_torque_nm','운전자 조향 토크','Nm',2,'v'],[19,'abs','ABS','',0,'lamp'],[20,'asr','TCS','',0,'lamp'],
 [3,'wheel_fl_kph','앞 왼쪽','km/h',1,'v'],[4,'wheel_fr_kph','앞 오른쪽','km/h',1,'v'],[5,'wheel_rl_kph','뒤 왼쪽','km/h',1,'v'],[6,'wheel_rr_kph','뒤 오른쪽','km/h',1,'v'],
 [13,'yaw_dps','회전율 (yaw)','°/s',1,'n',-50,50],[14,'lat_ms2','횡가속도 (차체)','m/s²',2,'n',-6,6],[15,'lon_ms2','종가속도','m/s²',2,'n',-6,6,'경사 포함'],
 [17,'mass_kg','추정 차량 무게','kg',0,'v'],[18,'slope_pct','도로 경사','%',1,'v'],
 [1,'torque_nm','모터 토크','Nm',0,'v'],['I','soc','남은 배터리','%',1,'v'],[26,'bms_soc','BMS 내부 SOC','%',1,'v'],
 [24,'bms_kwh','BMS 잔여 에너지','kWh',2,'v'],[25,'bms_max_kwh','BMS 최대 에너지','kWh',2,'v'],[22,'discharge_limit_kw','방전 한계','kW',0,'v'],[23,'charge_limit_kw','충전 한계','kW',0,'v'],
 [21,'current_a','배터리 전류','A',1,'n',-400,400],['H','hv_voltage','고전압 배터리','V',0,'n',300,420],['M','cell_mv','셀 전압 차','mV',0,'n',0,50],['P','eff','전비 (10초)','km/kWh',1,'n',0,12],['N','aux_kw','공조·보조 전력','kW',2,'n',0,8],
 ['J','batt_c','대표','°C',1,'v'],['K','batt_max_c','셀 최고','°C',1,'v'],['L','batt_min_c','셀 최저','°C',1,'v'],[27,'coolant_target_c','목표','°C',1,'v'],[28,'coolant_return_c','리턴','°C',1,'v'],['O','outside_c','외기','°C',1,'v'],
 [29,'pump1_pct','냉각 펌프 1','%',0,'pump'],[30,'pump2_pct','냉각 펌프 2','%',0,'pump'],[31,'insulation_kohm','절연 저항','kΩ',0,'n',0,10000,'확인 전'],[32,'balancing','셀 밸런싱','',0,'code'],
].map(([id,key,label,unit,d,kind,lo,hi,note,tone])=>({id:String(id),key,label,unit,d,kind,lo,hi,note,tone}));
const BY=Object.fromEntries(NERD.map(i=>[i.id,i])),NERD_KEY='carrot-replay-nerd',num=(v,d)=>f(v,d).replace('-','−'),PIC=ASSETS+'replay/',PICV=new URL(import.meta.url).search; // pictures follow the module's version, or a changed one stays in the cache
const WHEELS=['fl','fr','rl','rr'],CMAX=200,DMAX=300,T0=-20,T1=60,tx=v=>Math.min(1,Math.max(0,(v-T0)/(T1-T0)))*100;
// Places in the picture, in percent, as it was rendered: where each wheel is (top, right, bottom, left insets) and the corners of the battery pack.
const SPOT={fl:[34,75,35,8],fr:[9,53,62,30],rl:[72,31,0,51],rr:[46,10,25,72]},PACK={fl:[26.43,58.43],fr:[44.79,35.93],rl:[53.95,82.15],rr:[72.31,59.65]};
// Energy between the battery pack and the motor: two lines lying flat on the pack, one from each row of modules, bent towards the motor.
// Drawn in cm across (x) and along (z) the car; the matrix puts that plane into the picture.
const FLOW=['M-55 6H-25Q-14 6 -14 17V118','M55 6H35Q24 6 24 17V118'],PLANE='matrix(.642 -.466 .766 .391 240.4 169.3)',SWEEP=[44,38,32,26,20,14,8].map(n=>[n,.2]);
// Side of the car as plain lines, on the measures of the 3D model. 1 unit is 1 cm.
// Codes of the battery's cell balancing, as in the open MEB decoder Battery-Emulator. On this car 1 is rare: 19 of 542,842 rows.
const BALANCE=['준비 중','작동','꺼짐'];
// Drive shafts from the gearbox to the wheel hubs, as they lie in the picture: the shaft itself is coloured in x_motorB/G, only the light runs over it. The left one goes behind its wheel.
const SHAFT=['M331 227.3 296 252.7','M374.400 195.9 393.600 181.9'];
// Where the driven wheels touch the ground. Their tracks lie in the same plane as the lines of FLOW and run towards the back of the car.
const TRACK=['matrix(.642 -.466 .766 .391 297.1 280.8)','matrix(.642 -.466 .766 .391 395.6 209.5)'];
// The same band over the tread, from the top of the wheel down its back or its front, as far as it is in sight. Radius 36.5, half width 9.6; the numbers are the picture's axes.
const HUB=[[297.1,251.9],[395.6,180.6]],ONTREAD=(a,x)=>{const t=a*Math.PI/180,c=36.9*Math.cos(t),h=36.9*Math.sin(t);return (.642*x+.766*c).toFixed(1)+' '+(-.466*x-.794*h+.391*c).toFixed(1)},TREAD=(a,b)=>{const A=[...Array(23)].map((_,i)=>a+(b-a)*i/22);return 'M'+A.map(a=>ONTREAD(a,-9.6)).join('L')+'L'+A.reverse().map(a=>ONTREAD(a,9.6)).join('L')+'z'};
// An arrow head without a shaft: how far to the side and how far along the way, in cm.
const HEAD=[[-5.6,0],[-2.8,2.4],[0,4.8],[2.8,2.4],[5.6,0],[5.6,3.4],[2.8,5.8],[0,8.2],[-2.8,5.8],[-5.6,3.4]],GAP=19;
const SIDE='<path d="M9 143C11 133 11 123 9 112 8 103 13 95 14 85 16 79 34 69 55 62.500 74 58 95 56 115 55 142 41 168 27 193 18 217 10 247 7 280 6.500 310 6 338 8 362 11L432 21.500 424 26.500 C434 33 444 40 452 46 458 50 463 54 465 59 467 71 466 83 465 95L460 98C463 105 466 112 466.500 119 467 126 466 130 462 133 449 139 430 142 412.300 143A44 44 0 1 0 327.500 146H135A44 44 0 1 0 51 146L22 147C14 147 9 146 9 143z"/><path d="M137 55C153 41 170 30 187 24 214 18 246 17 280 17.500 304 18 326 19 345 21 361 24 376 33 387 43.500 L365 47.500C318 53 234 59 182 59 168 58 152 57 137 55z"/><circle cx="93" cy="133" r="37"/><circle cx="369.500" cy="133" r="37"/><g class="t"><circle cx="93" cy="133" r="27"/><circle cx="369.500" cy="133" r="27"/><path d="M260 18 251 57M271 17.500 269 56M333 20 331 51.500M148 58C142 80 141 110 146 146M258 57C253 82 253 112 255 146M349 22 365 47.500C366 58 358 72 350 86M15 86C28 77 45 74 62 75 62 83 46 92 30 93 22 92 17 90 15 86zM465 59 427 60 433 70 465 69M230 72H248M331 66H348"/></g><path class="f" d="M161 50C163 44 172 42 181 44L183 54C176 58 163 57 161 50z"/>';
const NERD_CSS=`
.wrap.lab{--i:clamp(16px,1.3vw,44px);max-width:none;padding:0 max(var(--i),env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(var(--i),env(safe-area-inset-left))}.lab .top{margin:0;padding:calc(10px + env(safe-area-inset-top)/var(--z,1)) 0 12px}.lab .dials,.lab .cells,.lab .stage{display:none!important}
.split{display:grid;grid-template-columns:minmax(0,29fr) minmax(0,71fr);gap:clamp(18px,1.5vw,44px);align-items:start}
.nm{display:inline-flex;align-items:center;gap:9px;height:38px;padding:0 6px 0 4px;border:0;background:none;font-size:13.5px;font-weight:600;color:var(--o-muted);cursor:pointer;white-space:nowrap}.nm i{position:relative;width:38px;height:22px;border-radius:99px;background:color-mix(in srgb,var(--o-ink) 16%,transparent);transition:background .2s}.nm i::after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}.nm[aria-checked=true]{color:var(--o-ink)}.nm[aria-checked=true] i{background:var(--o-accent)}.nm[aria-checked=true] i::after{transform:translateX(16px)}
.old{margin:0 0 10px;font-size:13px;color:var(--o-muted)}
.lcol{position:sticky;top:calc(64px + env(safe-area-inset-top));display:grid;gap:14px}.lcol .map{height:clamp(170px,23vh,520px)}.lcol .deck{margin:0;padding:12px 18px 14px}.lcol .ctrl{grid-template-columns:1fr auto 1fr}.lcol .rates,.lcol #clip,.lcol #nerdB{display:none}.lcol .tools{display:flex}.lcol .tb{padding:12px 18px 10px}
.data{zoom:var(--z,1);display:grid;gap:0;min-width:0}
.sec{border-top:1px solid var(--o-line);padding:14px 0 18px;min-width:0}.sec>h3{margin-bottom:10px}
.it{position:relative;min-width:0}.hd{display:flex;align-items:center;gap:7px;height:22px;font-size:13px;font-weight:600;color:var(--o-muted);white-space:nowrap}.hd span{overflow:hidden;text-overflow:ellipsis}.hd small,.note{flex:none;font-size:10.5px;font-weight:600;color:var(--o-amber)}
.vl{display:flex;align-items:baseline;gap:4px;height:32px;line-height:32px;white-space:nowrap}.vl b{font-size:25px;font-weight:650;letter-spacing:-.03em}.vl em{font-style:normal;font-size:12px;font-weight:600;color:var(--o-muted)}.vl.s{height:25px;line-height:25px}.vl.s b{font-size:18px}
.it>canvas{display:block;width:100%;height:38px;margin-top:4px}.hd .mx{margin-left:auto;font-size:11.5px;font-weight:550;color:var(--o-muted)}.bar.tick{position:relative;overflow:visible}.bar.tick>s{position:absolute;top:-3.5px;width:3px;height:15px;margin-left:-1.5px;border-radius:3px;background:var(--o-ink);box-shadow:0 0 0 2px var(--card,var(--o-bg))}.it .bar{margin-top:6px}.k{display:inline-block;width:3px;height:12px;margin-right:5px;border-radius:3px;background:var(--o-ink);vertical-align:-2px}.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px 26px;min-width:0}
.fig{position:relative}.fig img,.fig .l{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;user-select:none}
/* driving */
.drv{display:flex;align-items:flex-start;justify-content:space-between;gap:18px 26px}.dl{width:158px;flex:none}.dl .dial{margin:4px 0 0}.dl .dial label{display:none}
.gx{flex:none}.gx .g{gap:20px;margin-top:12px;padding:0;border-radius:0;background:none}.gx .g>div:last-child{min-width:66px}.gx .scope canvas{position:absolute;inset:0;width:100%;height:100%;max-width:none;margin:0}
.sw{display:flex;gap:20px;align-items:center;margin-top:10px}.st{display:block;width:118px;height:118px;flex:none;stroke-width:9}.st path{stroke:var(--o-accent);fill:none;stroke-linecap:butt}.st rect{fill:var(--o-ink);stroke:var(--card,var(--o-bg));stroke-width:2.5}.st text{font-size:27px;font-weight:700;fill:var(--o-ink);stroke:none;text-anchor:middle;dominant-baseline:alphabetic}.st text.u{font-size:13px;font-weight:600;fill:var(--o-muted)}.sw .vs{display:grid;gap:7px;min-width:124px}.sw .vs .bar{height:6px;margin-top:3px}
.pds{display:flex;gap:20px;margin-top:8px}.pd{display:grid;justify-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--o-muted)}.pd span{display:flex;align-items:flex-end;width:18px;height:84px;border-radius:9px;background:color-mix(in srgb,var(--o-ink) 9%,transparent);overflow:hidden}.pd i{display:block;width:100%;height:0;border-radius:9px;background:var(--o-accent)}.pd.red i{background:var(--o-red)}.pd b{color:var(--o-ink);font-size:14px;font-weight:650}
.gl{display:grid;gap:18px;justify-items:start}.gears{display:flex;gap:2px;margin-top:4px;padding:3px;border-radius:12px;background:color-mix(in srgb,var(--o-ink) 6%,transparent)}.gears b{display:grid;place-items:center;width:29px;height:34px;border-radius:9px;font-size:15px;font-weight:650;color:var(--o-faint)}.gears b.on{background:var(--o-ink);color:var(--o-bg)}
.lamps{display:flex;gap:16px}.lamps .it{display:grid;justify-items:center}.lamp{width:56px;color:color-mix(in srgb,var(--o-ink) 24%,transparent);transition:color .12s,filter .12s}.lamp svg{display:block;width:56px;height:44px;stroke-width:2.1}.lamp text{fill:currentColor;stroke:none;font-weight:800;text-anchor:middle}.lamp.on{color:var(--o-amber);filter:drop-shadow(0 0 8px color-mix(in srgb,var(--o-amber) 65%,transparent))}.lamp.na{opacity:.45}
/* body */
.att{display:flex;flex-wrap:wrap;align-items:center;gap:14px 44px}.att .tiles{flex:1 1 480px;max-width:760px}.tilt{position:relative;z-index:0;width:216px;flex:none;margin:0 14px;padding:10px 0 20px}.turn{position:relative;transform-origin:50% 100%}.tilt svg{display:block;width:100%;height:auto;stroke-width:1.5}.tilt svg *{vector-effect:non-scaling-stroke}.tilt .t{stroke-width:1.15;opacity:.55}.tilt .f{fill:var(--card,var(--o-bg))}.turn::after{content:'';display:block;height:2.5px;margin:-1px -14px 0;border-radius:3px;background:var(--o-accent)}.tilt::after{content:'';position:absolute;left:-14px;right:-14px;bottom:20.5px;height:1.5px;z-index:-1;border-radius:2px;background:var(--o-faint)}
/* drive unit and pack */
.pow{display:grid;grid-template-columns:minmax(0,600px) minmax(0,1fr);gap:16px 48px;align-items:center}.pow .fig{aspect-ratio:4.9/2.9;margin:78px 0 34px}.brk{background:var(--o-red);mask:url(${PIC}x_wheels.webp${PICV}) 0 0/100% 100% no-repeat;-webkit-mask:url(${PIC}x_wheels.webp${PICV}) 0 0/100% 100% no-repeat;opacity:0}.fig .ld{overflow:visible;stroke:var(--o-faint);stroke-width:1.2}.fig .ld *{vector-effect:non-scaling-stroke}.wl{position:absolute;display:flex;flex-direction:column}.wl .hd{height:18px}.wl .vl.s{height:23px;line-height:23px}.wl>i{min-height:18px;line-height:18px;font-style:normal;font-size:12.5px;font-weight:650;color:var(--o-red);white-space:pre;opacity:0}.brk.am{background:var(--o-amber)}.brk.abs{background:var(--o-red)}.brk.bl{animation:ctl .26s ease-in-out infinite alternate}@keyframes ctl{from{opacity:.37}to{opacity:.05}}.trk{--c:var(--o-accent);overflow:visible;opacity:0}.trk.re{--c:var(--o-green)}.trk path{stroke:none}.trk .lt{fill:color-mix(in srgb,var(--c) 22%,#fff)}.trk .hi{stop-color:color-mix(in srgb,var(--c) 22%,#fff)}.w_rl>i{width:0;min-width:100%}.wl>i.am{color:var(--o-amber);font-size:15px;font-weight:750}.wl>i.abs{color:var(--o-red)}.lim{position:absolute;left:73%;top:83%;display:flex;align-items:flex-end;gap:5px;font-size:12.5px;font-weight:650;color:var(--o-amber);white-space:nowrap;opacity:0;transition:opacity .15s}.lim svg{width:34px;height:26px;stroke-width:1.3;margin-bottom:8px}.wl>i.no{color:var(--o-faint);font-weight:600}.w_fl{left:0;top:73%}.w_rl{right:53.5%;top:84%}.w_fr{left:37.5%;bottom:103.5%}.w_rr{left:79%;bottom:77%}.w_fr>i,.w_rr>i{order:-1}.pow .shell{opacity:.3;background:var(--o-ink);mask:url(${PIC}x_shell.webp${PICV}) 0 0/100% 100% no-repeat;-webkit-mask:url(${PIC}x_shell.webp${PICV}) 0 0/100% 100% no-repeat}.mn{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 34px}.mn>div{max-width:280px}.mn .bar{margin-top:6px}.ends{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;margin-top:5px;font-size:12px;color:var(--o-muted);white-space:nowrap}.ends b{color:var(--o-ink);font-weight:650}
.lab .mid i{border-radius:0 8px 8px 0}.lab .mid i.back{border-radius:8px 0 0 8px}.lab .bar i.gr{background:var(--o-green)}.win{position:relative}.win .ok{position:absolute;top:0;height:100%;background:color-mix(in srgb,var(--o-ink) 20%,transparent);border-radius:0}.win i{position:absolute;top:0}.win::after{content:'';position:absolute;left:calc(${CMAX/(CMAX+DMAX)*100}% - 1px);top:0;width:2px;height:100%;background:var(--o-ink)}
.fig .fl{opacity:0;--c:var(--o-accent);stroke-linejoin:round;stroke-linecap:butt}.fl.re{--c:var(--o-green)}.fl .a{stroke:var(--c);stroke-opacity:.16;stroke-width:18}.fl .r{stroke:var(--c);stroke-width:calc(var(--w)*1px)}.fl .s{stroke:color-mix(in srgb,var(--c) 22%,#fff);stroke-width:calc(var(--w)*1px)}
.sh :is(.a,.r){display:none}.sh .s{stroke-width:2.6}
/* temperatures on one scale */
.heat{display:grid;grid-template-columns:minmax(0,640px) minmax(0,1fr);gap:18px 48px;align-items:center}.tc{display:grid;grid-template-columns:auto minmax(120px,1fr) auto;gap:13px 16px;align-items:center;font-size:13px;color:var(--o-muted)}.tc>b{font-weight:600}.tr{position:relative;height:10px;border-radius:10px;background:linear-gradient(90deg,color-mix(in srgb,#2f9bff 34%,transparent),color-mix(in srgb,var(--o-green) 30%,transparent) 45% 75%,color-mix(in srgb,var(--o-amber) 42%,transparent) 88%,color-mix(in srgb,var(--o-red) 50%,transparent))}.tr i{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--o-ink);box-shadow:0 0 0 3px var(--card,var(--o-bg))}.tr i.sm{width:8px;height:16px;margin:-8px 0 0 -4px;border-radius:4px;box-shadow:0 0 0 2px var(--card,var(--o-bg))}.tr i.o{background:var(--card,var(--o-bg));box-shadow:inset 0 0 0 3px var(--o-ink),0 0 0 2px var(--card,var(--o-bg))}.tr u{position:absolute;top:0;bottom:0;border-radius:10px;min-width:10px;background:color-mix(in srgb,var(--o-ink) 55%,transparent)}.tv{display:flex;gap:14px;white-space:nowrap}.tv b{color:var(--o-ink);font-size:14.5px;font-weight:650;margin-left:4px}.tk{position:relative;height:14px;margin-top:-7px;font-size:11px;color:var(--o-faint)}.tk span{position:absolute;transform:translateX(-50%)}
.cool{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:16px 24px}.pmp{display:flex;align-items:center;gap:11px;margin-top:5px}.pmp svg{width:44px;height:44px;stroke-width:1.7;color:var(--o-muted)}.pmp .f{fill:currentColor;stroke:none}.pmp svg.on{color:var(--o-accent)}
.lcol .ctl,.lcol .tb,.lab .top,.lcol .hud{zoom:var(--z,1)}.lcol .edge{zoom:calc(1/var(--z,1))}
@container (max-width:1500px){.split{grid-template-columns:minmax(0,35fr) minmax(0,65fr)}.lab #clip{display:none}.drv{flex-wrap:wrap;justify-content:flex-start;gap:20px 34px}.gl{display:flex;gap:34px}.pow{grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:16px 30px}.mn{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}.heat{grid-template-columns:minmax(0,1fr)}.tiles,.cool{max-width:900px}}
@container (max-width:1100px){.split{grid-template-columns:minmax(0,1fr)}.lcol{position:static}}
@media (max-height:500px){@container (min-width:640px) and (max-width:1100px){.split{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.lcol .map{height:170px}.lab .top{position:static}.pow{grid-template-columns:minmax(0,1fr)}}}
@container (min-width:621px) and (max-width:1100px){.lcol{grid-template-columns:1fr 1fr}.lcol .view,.lcol .deck{grid-column:1/-1}.lcol .map{height:170px!important}.lcol .tb{display:flex;flex-direction:column}.lcol #tr{flex:1 1 0;height:0;min-height:0}}
@container (max-width:900px){.lcol #nerdB{display:grid}}
@container (min-width:621px) and (max-width:900px){.pow{grid-template-columns:minmax(0,1fr)}.pow .fig{width:min(100%,520px);margin-inline:auto}}
@container (min-width:621px){.hd .mx{position:absolute;right:0;top:22px;line-height:35px;letter-spacing:-.02em}}
.cool .mx{display:none}
@container (max-width:620px){
 .split,.data{gap:8px}.lcol{grid-template-columns:1fr 1fr;gap:8px}.lcol .view,.lcol .deck{grid-column:1/-1}.lcol .deck{padding:4px 12px 7px}.lcol .tb{padding:9px 12px 7px}.old{margin:0 4px}
 .sec{--card:var(--o-surface);padding:10px 12px 12px;border:0;border-radius:18px;background:var(--o-surface)}.sec>h3{margin-bottom:6px;font-size:13px}
 .hd{height:17px;gap:4px;font-size:11px}.hd small{font-size:9.5px}.vl{height:23px;line-height:23px;gap:3px}.vl b{font-size:17px}.vl em{font-size:10.5px}.vl.s{height:19px;line-height:19px}.vl.s b{font-size:14px}.hd .mx{font-size:10px;letter-spacing:-.03em}.it .bar{height:6px;margin-top:3px}.bar.tick>s{top:-3px;height:12px}.ends{margin-top:3px;font-size:10px;letter-spacing:-.03em;gap:3px}.k{height:10px;margin-right:3px}
 .drv{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 12px}.dl{width:auto}.dl .dial{max-width:none;margin:2px 0 -4px}.gx,.it:has(>.sw),.it:has(>.pds){grid-column:span 2}.it:has(>.sw){grid-row:span 2}
 .gx .g{gap:8px;margin-top:3px}.gx .g>div:last-child{display:block;min-width:0;flex:1;padding:0}.gx .dt{display:flex;align-items:baseline;justify-content:space-between}.gx .dt small{font-size:10.5px}.gx .dt strong{font-size:13px}
 .sw{align-items:center;gap:10px;height:calc(100% - 20px);margin:3px 0 0}.st{width:70px;height:70px}.sw .vs{flex:1;gap:3px;min-width:0}.sw .vs .bar{height:5px;margin-top:1px}.sw .vs .ends{margin-top:1px}
 .pds{display:grid;gap:9px;margin-top:7px}.pd{grid-template-columns:42px 1fr 34px;justify-items:stretch;align-items:center;gap:6px;font-size:11px}.pd span:has(>i){width:auto;height:12px;align-items:stretch}.pd i{height:100%!important;width:var(--v,0%)}.pd b{font-size:12.5px;text-align:right}
 .gl{display:contents}.gl>.it{grid-column:span 2}.gears{margin-top:2px;padding:2px;border-radius:10px}.gears b{flex:1;width:auto;height:24px;border-radius:8px;font-size:13px}.lamps{grid-column:1/-1;justify-content:space-around;gap:8px}.lamps .it{display:flex;flex-direction:row-reverse;align-items:center;gap:6px}.lamp,.lamp svg{width:36px;height:28px}
 .pow{grid-template-columns:minmax(0,1fr);gap:6px}.pow .fig{width:94%;margin:46px auto 30px}.wl .hd{height:14px;font-size:10.5px}.wl .vl.s{height:17px;line-height:17px}.wl .vl.s b{font-size:13.5px}.wl .vl em{font-size:10px}.wl>i,.wl>i.am{min-height:13px;line-height:13px;font-size:10.5px}.wl>i.am{font-size:12px}.w_rr{left:77%}.w_rr>i{width:0;min-width:100%;display:flex;justify-content:flex-end;text-align:right}.lim{left:auto;right:0;gap:3px;font-size:11px}.lim svg{width:20px;height:16px;margin-bottom:7px}
 .mn{grid-template-columns:repeat(6,minmax(0,1fr));gap:10px 12px}.mn>div{max-width:none}.mn>.it{grid-column:span 2}.mn .w2{grid-column:1/-1;order:0}.mn>.it:has(>canvas){grid-column:span 3}.mn>.it[data-it=P]{grid-column:span 2}.mn>.it[data-it=N]{grid-column:span 4}
 .mn .it:has(>canvas){display:grid;grid-template-columns:78px minmax(0,1fr);align-items:center}.mn .it:has(>canvas)>.hd{grid-column:1/-1}.it>canvas{height:26px;margin:0}.mn>.it[data-it="21"],.mn>.it[data-it=H]{grid-column:span 3}.mn>.it[data-it=M]{grid-column:1/-1}
 .att{display:grid;grid-template-columns:130px 1fr 1fr;gap:6px 14px}.tilt{width:120px;margin:0 4px;padding:4px 0 12px}.tilt::after{bottom:12.5px;left:-4px;right:-4px}.turn::after{margin:-1px -4px 0}.att .tiles{grid-column:1/-1;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.att .tiles .hd small{display:none}
 .heat{grid-template-columns:minmax(0,1fr);gap:10px}.tc{grid-template-columns:auto 1fr;gap:4px 10px;font-size:11px;grid-auto-flow:dense}.tc .tr,.tc .tk{grid-column:1/-1}.tc .tv{grid-column:2;justify-self:end;gap:9px;font-size:11px}.tc .tv b{margin-left:3px;font-size:12.5px}.tc .tr{height:8px;margin-bottom:5px}.tc .tr i{width:12px;height:12px;margin:-6px 0 0 -6px}.tc .tr i.sm{width:7px;height:14px;margin:-7px 0 0 -3.5px}.tk{height:11px;margin-top:-4px;font-size:9.5px}
 .cool{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 12px}.cool .it{grid-column:span 1}.cool .it[data-it="31"]{grid-column:span 2;order:-1}.cool .it[data-it="32"]{grid-column:span 2;order:-1}.cool .it[data-it="29"],.cool .it[data-it="30"]{grid-column:span 2}.pmp{gap:8px;margin-top:2px}.pmp svg{width:28px;height:28px}
}
@container (max-width:380px){.hd{letter-spacing:-.05em;gap:2px}.hd:has(small:not(.mx)) .mx{display:none}.sw{gap:7px}.st{width:62px;height:62px}}
`;
const head=(i,t)=>`<div class="hd"><span title="${t(i.label)}">${t(i.label)}</span>${i.note?`<small>${t(i.note)}</small>`:''}${i.kind==='n'?`<small class="mx" id="m${i.id}"></small>`:''}</div>`;
const val=(i,c='')=>`<div class="vl ${c}"><b id="v${i.id}">—</b><em>${i.unit}</em></div>`;
// Warning lights as in the instrument cluster: brackets around ABS, a car with skid marks for traction control.
const LAMP={19:'<circle cx="28" cy="22" r="13.5"/><path d="M11.5 8.5a20 20 0 0 0 0 27M44.5 8.5a20 20 0 0 1 0 27"/><text x="28" y="26" font-size="11">ABS</text>',
 20:'<path d="M19 15.5 21.3 8.4a3 3 0 0 1 2.9-2.1h7.6a3 3 0 0 1 2.9 2.1L37 15.5m-18 0h18a2 2 0 0 1 2 2V24H17v-6.5a2 2 0 0 1 2-2zM19 24v2.6M37 24v2.6M21.3 19.8h2M32.7 19.8h2"/><path d="M21 29.5c-4 2.2 4 4 0 6.4s-2 3.2-3.4 4.6M35 29.5c-4 2.2 4 4 0 6.4s-2 3.2-3.4 4.6"/>'};
const show={
 v:i=>val(i,'s'),n:i=>val(i)+`<canvas id="s${i.id}" aria-hidden="true"></canvas>`,code:i=>val(i),
 gear:i=>`<div class="gears" id="b${i.id}">${[...'PRNDB'].map(g=>`<b data-g="${g}">${g}</b>`).join('')}</div>`,
 lamp:i=>`<div class="lamp" id="b${i.id}" role="img"><svg viewBox="0 0 56 44">${LAMP[i.id]}</svg></div>`,
 pump:i=>`<div class="pmp"><svg viewBox="0 0 24 24" id="b${i.id}"><circle cx="12" cy="12" r="10.2"/><g>${[0,72,144,216,288].map(a=>`<path class="f" transform="rotate(${a} 12 12)" d="M12 10.3c-1.2-2.6-.2-5.2 2.3-6.4 1.2 2.7.5 5-1 6.9z"/>`).join('')}<circle class="f" cx="12" cy="12" r="1.9"/></g></svg>${val(i,'s')}</div>`,
};
const nerdPage=t=>{
  const it=(id,cls='')=>{const i=BY[id];return `<div class="it ${cls}" data-it="${id}">${head(i,t)}${show[i.kind]?.(i)||''}</div>`},its=(...a)=>a.map(x=>it(x)).join(''),sec=(name,body,c='')=>`<section class="sec ${c}"><h3>${t(name)}</h3>${body}</section>`;
  const img=(n,c='')=>`<img src="${PIC}${n}.webp${PICV}" alt="" class="${c}" draggable="false">`,ped=(id,l)=>`<div class="pd ${BY[id].tone||''}">${t(l)}<span><i id="b${id}"></i></span><b><span id="v${id}" style="all:unset">—</span>%</b></div>`;
  const wheel=(id,k)=>`<div class="wl w_${k}" data-it="${id}"><div class="hd"><span>${t(BY[id].label)}</span></div>${val(BY[id],'s')}<i id="p_${k}"></i></div>`,tv=id=>`<span>${t(BY[id].label)}<b id="v${id}">—</b></span>`;
  const band=d=>`<path class="a" d="${d}"/><path class="r" d="${d}"/>${SWEEP.map(([,o])=>`<path class="s" pathLength="100" stroke-opacity="${o}" d="${d}"/>`).join('')}`;
  const flow=`<svg class="l fl" viewBox="0 0 490 290"><g transform="${PLANE}">${FLOW.map(band).join('')}</g></svg>`,shaft=`<svg class="l fl sh" viewBox="0 0 490 290"><clipPath id="tyre"><path d="M313 215 327 248H490V0H313z"/></clipPath>${SHAFT.map((d,i)=>i?band(d):`<g clip-path="url(#tyre)">${band(d)}</g>`).join('')}</svg>`;
  return `<div class="lcol"></div><div class="data"><p class="old" hidden>${t('이 구간에는 상세 신호 기록이 없습니다.')}</p>
     ${sec('주행',`<div class="drv">${it('A','dl')}${it('B','dl')}${it('F','gx')}
       <div class="it"><div class="hd"><span>${t('핸들')}</span></div><div class="sw"><svg class="st" viewBox="0 0 118 118"><circle class="rail" cx="59" cy="59" r="50"/><path id="steer"/><rect id="knob" x="55" y="1" width="8" height="16" rx="4"/><text id="ang" x="59" y="59">—</text><text class="u" id="angD" x="59" y="78"></text></svg><div class="vs"><div class="it" data-it="11">${head(BY[11],t)}${val(BY[11],'s')}<div class="bar mid"><i id="srN"></i></div></div><div class="it" data-it="12">${head(BY[12],t)}${val(BY[12],'s')}<div class="bar mid"><i id="stN"></i></div><div class="ends"><span>${t('왼쪽')}</span><span>${t('오른쪽')}</span></div></div></div></div></div>
       <div class="it"><div class="hd"><span>${t('페달')}</span></div><div class="pds">${ped('D','가속')}${ped('E','브레이크')}</div></div>
       <div class="gl">${it('C')}<div class="lamps">${it(19)}${it(20)}</div></div></div>`)}
     ${sec('바퀴 · 구동 · 배터리',`<div class="pow"><div class="fig" role="img" aria-label="${t('차체를 투명하게 한 배터리와 뒤쪽 모터')}"><div class="l shell"></div><svg class="l trk" viewBox="0 0 490 290"><defs><linearGradient id="tka" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="100"><stop offset="0" stop-color="var(--c)"/><stop offset=".5" stop-color="var(--c)" stop-opacity=".62"/><stop offset="1" stop-color="var(--c)" stop-opacity="0"/></linearGradient><linearGradient id="tks" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="100"><stop class="hi" offset="0"/><stop class="hi" offset=".55" stop-opacity=".8"/><stop class="hi" offset="1" stop-opacity="0"/></linearGradient></defs>${TRACK.map(p=>`<g transform="${p}"><path class="b" fill="url(#tka)"/><path class="lg" fill="url(#tks)"/></g>`).join('')}</svg>${img('x_tray')}${img('x_full','pk')}${flow}${img('x_wheels')}${WHEELS.map(k=>`<div class="l brk" id="w_${k}" style="clip-path:inset(${SPOT[k].map(v=>v+'%').join(' ')})"></div>`).join('')}<svg class="l trk" viewBox="0 0 490 290"><defs><linearGradient id="twa" gradientUnits="userSpaceOnUse" x1="0" y1="-29.3"><stop offset="0" stop-color="var(--c)" stop-opacity=".15"/><stop offset="1" stop-color="var(--c)"/></linearGradient></defs>${HUB.map(h=>`<g class="tw" transform="translate(${h})"><path class="trd" fill="url(#twa)"/><path class="lt"/></g>`).join('')}</svg>${img('x_motor')}${img('x_motorB','mB')}${img('x_motorG','mG')}${shaft}<svg class="l ld" viewBox="0 0 490 290"><path d="M78 181V208M262 258H234M189 36V-6M399 142V70"/></svg>${wheel(3,'fl')}${wheel(4,'fr')}${wheel(5,'rl')}${wheel(6,'rr')}<div class="lim" id="lim"><svg viewBox="0 0 34 26"><path d="M2 2 20 24H33"/></svg><span>${t('출력 제한')}</span></div></div>
       <div class="mn"><div class="it" data-it="1">${head(BY[1],t)}${val(BY[1])}<div class="bar mid"><i id="tqN"></i></div><div class="ends"><span>${t('회생')}</span><span>${t('구동')}</span></div></div>
         <div class="it">${head(BY.I,t)}${val(BY.I)}<div class="bar tick"><i id="socN"></i><s id="socT"></s></div><div class="ends"><span><i class="k"></i>${t('BMS 내부 SOC')} <b><span id="v26">—</span>%</b></span></div></div>
         <div class="it">${head(BY[24],t)}${val(BY[24])}<div class="bar"><i id="kwhN"></i></div><div class="ends"><span>${t('최대')} <b><span id="v25">—</span> kWh</b></span></div></div>
         <div class="it w2"><div class="hd"><span>${t('출력')}</span></div><div class="bar win"><u class="ok" id="win"></u><i id="winB"></i></div><div class="ends"><span>${t('충전 한계')} <b><span id="v23">—</span> kW</b></span><span>${t('방전 한계')} <b><span id="v22">—</span> kW</b></span></div></div>
         <div class="it" data-it="P">${head({...BY.P,kind:''},t)}${val(BY.P)}<div class="bar"><i id="effN"></i></div><div class="ends"><span>0</span><span>12 km/kWh</span></div></div>${its('N',21,'H','M')}</div></div>`)}
     ${sec('차체 · 자세',`<div class="att"><div class="tilt"><div class="turn" id="tilt" role="img" aria-label="${t('도로 경사')}"><svg viewBox="0 0 475 171.500">${SIDE}</svg></div></div>${it(18)}${it(17)}<div class="tiles">${its(13,14,15)}</div></div>`)}
     ${sec('온도 · 냉각 · 절연',`<div class="heat"><div class="tc"><b>${t('배터리')}</b><div class="tr"><u id="tCell"></u><i class="sm" id="tPack"></i></div><div class="tv">${tv('L')}${tv('J')}${tv('K')}</div>
       <b>${t('냉각수')} <small class="note">${t('확인 전')}</small></b><div class="tr"><i class="o" id="tGoal"></i><i id="tBack"></i></div><div class="tv">${tv(27)}${tv(28)}</div>
       <b>${t('외기')}</b><div class="tr"><i id="tOut"></i></div><div class="tv"><span><b id="vO" style="margin:0">—</b></span></div><span></span><div class="tk">${[-20,0,20,40,60].map(v=>`<span style="left:${tx(v)}%">${num(v)}°</span>`).join('')}</div></div><div class="cool">${its(29,30,31,32)}</div></div>`)}</div>`;
};

// The page with its nerd mode switch. Off is the plain replay; on borrows its video, map, controls and dials.
export class NerdReplay extends CarrotReplay{
  build(){
    super.build();const $=s=>this.$(s);this.shadowRoot.querySelector('style').after(Object.assign(document.createElement('style'),{textContent:NERD_CSS}));
    const s=this.nerdBox=document.createElement('div');s.className='split';s.hidden=true;s.innerHTML=nerdPage(k=>this.t(k));
    $('#body').prepend(s);const L=s.firstChild,box=id=>s.querySelector(`[data-it="${id}"]`);
    this.moves=[[$('#view'),L],[$('.ctl'),L],[$('#map'),L],[$('.tb'),L],[$('#spdA').closest('.dial'),box('A')],[$('#pw'),box('B')],[$('.g:not(svg)'),box('F')]].map(([n,to])=>{const mark=document.createComment('');n.before(mark);return [n,to,mark]});
    const b=document.createElement('button');b.className='nm';b.id='nerd';b.setAttribute('role','switch');b.innerHTML=this.t('너드 모드')+'<i></i>';$('#hud').before(b);const c=document.createElement('button');c.className='rd';c.id='nerdB';c.textContent='DEV';c.setAttribute('aria-label',this.t('너드 모드'));$('#rateB').before(c);b.onclick=c.onclick=()=>this.setNerd(!this.nerd,true);
    this.el={};for(const i of NERD)this.el[i.id]=Object.fromEntries('vbsm'.split('').map(k=>[k,s.querySelector(`#${k}${i.id}`)]));
    this.fig=Object.fromEntries(['effN','srN','stN','socN','socT','kwhN','steer','knob','ang','angD','tilt','tqN','win','winB','tCell','tPack','tGoal','tBack','tOut','lim'].map(k=>[k,s.querySelector('#'+k)]));for(const k of ['pk','mB','mG'])this.fig[k]=s.querySelector('.'+k);this.fig.fls=[...s.querySelectorAll('.fl')];this.trk=null;this.sweeps=[...s.querySelectorAll('.fl .s')].map((e,k)=>[e,SWEEP[k%SWEEP.length][0]]);
    this.wh=Object.fromEntries(WHEELS.map(k=>{const e=s.querySelector('#w_'+k);return [k,[e,s.querySelector('#p_'+k)]]}));this.trail=document.createElement('canvas');this.trail.hidden=true;$('.scope').prepend(this.trail);
    this.fit=()=>{$('.wrap').style.setProperty('--z',this.nerd?(innerWidth<1100?1:Math.min(1.6,Math.max(.82,Math.min(innerWidth/2560,innerHeight/1270)))).toFixed(3):1);s.firstChild.style.position='';if(this.nerd&&s.firstChild.offsetHeight>innerHeight-(parseFloat(getComputedStyle(s.firstChild).top)||64))s.firstChild.style.position='static';this.sn=null;this.dirty=true};addEventListener('resize',this.fit);
    let on=false;try{on=localStorage.getItem(NERD_KEY)==='1'}catch{}this.setNerd(on);
  }
  // The video has 20 pictures a second. Drawing all these values at the screen's own rate (up to 120) is too much for a phone.
  early(){const skip=this.nerd&&performance.now()-(this.at??0)<46;if(skip&&this.playing&&this.ready&&performance.now()-(this.flAt||0)>14)this.shine();return skip}
  destroy(){removeEventListener('resize',this.fit);super.destroy()}
  // Borrowed parts glide from the old place to the new one, the rest fades in a little later. Playback goes on.
  setNerd(on,save){
    const move=save&&!matchMedia('(prefers-reduced-motion:reduce)').matches,from=move&&this.moves.map(([n])=>n.getBoundingClientRect());this.anims?.forEach(a=>a.cancel());this.anims=[];
    this.nerd=on;for(const [n,to,mark] of this.moves)on?to.append(n):mark.after(n);
    this.nerdBox.hidden=!on;this.trail.hidden=!on;this.$('.wrap').classList.toggle('lab',on);this.$('#nerd').setAttribute('aria-checked',on);this.$('#nerdB').setAttribute('aria-pressed',on);if(save)try{localStorage.setItem(NERD_KEY,on?'1':'0')}catch{}
    this.fit();if(this.playing&&this.ready)this.run_(this.v[this.active]); // moving a video pauses it
    if(this.trip&&this.map)this.map.invalidateSize({animate:false});
    if(move)this.glide(from,on);
  }
  glide(from,on){
    const ease='cubic-bezier(.22,.8,.24,1)',go=(n,frames,o)=>{const a=n.animate(frames,{duration:460,easing:ease,fill:'backwards',...o});this.anims.push(a);return a},H=innerHeight;
    this.moves.forEach(([n],i)=>{const a=from[i],b=n.getBoundingClientRect(),box=n.id==='view'||n.classList.contains('dial');if(!b.width)return;
      if(n.id==='map'||!a.width||(a.bottom<0&&b.bottom<0)||(a.top>H&&b.top>H)){go(n,[{opacity:0},{opacity:1}]);return}
      const z=n.currentCSSZoom||1,k=box?a.width/b.width:1;go(n,[{transformOrigin:'0 0',transform:`translate(${(a.left-b.left)/z}px,${(a.top-b.top)/z}px) scale(${k})`,...(box?{}:{opacity:.25})},{transformOrigin:'0 0',transform:'none',...(box?{}:{opacity:1})}])});
    const own=new Set(this.moves.map(m=>m[0])),fresh=on?[...this.nerdBox.querySelectorAll('.sec h3,.drv>.it>.hd,.drv>.it>:is(.sw,.pds),.gl,.tilt,.att>.it,.tiles>.it,.pow>.fig,.mn>.it,.tc,.cool>.it')]:[...this.shadowRoot.querySelectorAll('.dials>.card,.cells>div')].filter(e=>e.offsetParent&&!own.has(e));
    const top=Math.min(...fresh.map(e=>e.getBoundingClientRect().top),1e9);
    for(const e of fresh){const y=e.getBoundingClientRect().top;if(y<H)go(e,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:320,delay:110+Math.min(260,(y-top)*.25)})}
    const w=this.$('.wrap');w.style.overflow='clip';Promise.allSettled(this.anims.map(a=>a.finished)).then(r=>{if(r.every(x=>x.status==='fulfilled'))w.style.overflow=''});
  }
  // One value of one item, from the 5 Hz row n of a loaded minute.
  cellAt(i,c,n){
    const r=c?.pt?.rows?.[n],at=c?.pt&&(c.at||=Object.fromEntries((c.pt.cols||[]).map((k,x)=>[k,x])));return r?r[at[i.key]]??null:null;
  }
  paint(){
    super.paint();if(!this.nerd)return;const i0=this.minute,c=this.data(i0),prev=i0>0?this.data(i0-1):null,v=this.v[this.active],o=this.trip.parts[i0].off,t=Math.max(0,this.sec-o),n=Math.min(299,Math.floor(t*5+1e-6)),P=this.values(c?.pt?.rows,t),eff=this.efficiency(t),X={},E=(id,x)=>this.ease('x'+id,x),F=this.fig,put=(e,s)=>{if(e.textContent!==s)e.textContent=s};
    for(const i of NERD){
      if(i.kind==='own')continue;const e=this.el[i.id],x=X[i.id]=i.key==='eff'?(eff==='regen'?null:eff):this.cellAt(i,c,n)??(/\d/.test(i.id)?null:P[c?.at?.[i.key]]??null);
      if(i.kind==='gear'){if(e.b.dataset.v!==String(x)){e.b.dataset.v=x;const g=x==='S'||x==='E'?'D':x;for(const b of e.b.children)b.classList.toggle('on',b.dataset.g===g)}continue}
      if(i.kind==='lamp'){e.b.classList.toggle('on',!!x);e.b.classList.toggle('na',x==null);const s=`${i.label} ${x==null?this.t('기록 없음'):this.t(x?'작동':'꺼짐')}`;if(e.b.getAttribute('aria-label')!==s){e.b.setAttribute('aria-label',s);e.b.title=s}continue}
      put(e.v,i.kind==='code'?(x==null?'—':BALANCE[x]?this.t(BALANCE[x]):this.t('코드')+' '+x):i.key==='eff'&&eff==='regen'?this.t('회생'):num(x,i.d));if(i.key==='eff')e.v.nextElementSibling.style.display=eff==='regen'?'none':'';
      if(i.kind==='ped'){const h=E(i.id,(x||0)/100)*100+'%';e.b.style.height=h;e.b.style.setProperty('--v',h)}
      else if(i.kind==='pump'){e.b.classList.toggle('on',x>0);if(x>0){this.spin??={};const s=this.spin[i.id]=((this.spin[i.id]||0)+(this.playing?x*.55:0))%360;e.b.lastElementChild.setAttribute('transform',`rotate(${s.toFixed(1)} 12 12)`)}}
    }
    // Left is positive in the log; the bars and words say the side, so the numbers carry no sign.
    for(const [id,bar,max,d] of [[11,F.srN,400,0],[12,F.stN,3.5,2]]){const x=X[id];put(this.el[id].v,x==null?'—':f(Math.abs(x),d));this.midBar(bar,E('m'+id,Math.max(-1,Math.min(1,-(x||0)/max))),false)}
    F.effN.style.width=E('eN',eff==='regen'?1:Math.min(1,(X.P||0)/12))*100+'%';F.effN.classList.toggle('gr',eff==='regen');F.socN.style.width=E('sN',(X.I||0)/100)*100+'%';F.socN.style.background=X.I<15?'var(--o-red)':X.I<30?'var(--o-amber)':'';F.socT.hidden=X[26]==null;F.socT.style.left=Math.min(99,Math.max(1,X[26]||0))+'%';F.kwhN.style.width=E('kN',X[25]?Math.min(1,(X[24]||0)/X[25]):0)*100+'%';
    // Steering angle from the top of the ring. Left is positive in the log.
    const a=this.row?.[2]??null,sa=E('ang',(a||0)/540)*540;const sw=Math.max(-359.9,Math.min(359.9,-sa)),sp=d=>{const z=(d-90)*Math.PI/180;return (59+50*Math.cos(z)).toFixed(2)+' '+(59+50*Math.sin(z)).toFixed(2)};F.steer.setAttribute('d',Math.abs(sw)<.3?'':`M${sp(0)}A50 50 0 ${Math.abs(sw)>180?1:0} ${sw>0?1:0} ${sp(sw)}`);F.knob.setAttribute('transform',`rotate(${(-sa).toFixed(1)} 59 59)`);
    const side=a==null||Math.abs(a)<.5?'':this.t(a>0?'왼쪽':'오른쪽');put(F.ang,a==null?'—':f(Math.abs(a))+'°');put(F.angD,side);F.ang.setAttribute('x',a==null?59:62);F.ang.setAttribute('y',side?60.5:68.5);
    // A wheel ABS, TCS or ESC works on blinks as a whole in one colour, red for ABS. The recording has 5 rows a second, so this is a signal and not the real rhythm.
    const ctl=this.control(c,n),held=this.held||={},live=this.playing&&this.ready&&!this.still,now=performance.now();if(!WHEELS.some(k=>this.wh[k][0].classList.contains('am')))this.blinkAt=now;
    WHEELS.forEach((k,i)=>{const [hot,p]=this.wh[k],x=c?.pt?.rows?.[n]?.[c.at?.['brake_'+k]],h=held[k],T=this.minute+'/';if(ctl[k])held[k]={w:ctl[k],t,m:T};const q=c?.pt?.rows?.[n],same=h&&q?.[c.at[h.w.startsWith('ABS')?'abs':'asr']],w=ctl[k]||(h?.m===T&&t>=h.t&&t-h.t<(same?1.2:.45)?h.w:''),abs=w.startsWith('ABS'),red=E('b'+k,!w&&x?Math.min(.66,.18+x/90):0);
      hot.classList.toggle('am',!!w);hot.classList.toggle('abs',abs);if(hot.classList.contains('bl')!==!!(w&&live)){hot.classList.toggle('bl',!!(w&&live));hot.style.animationDelay=(this.blinkAt-now).toFixed(0)+'ms'}hot.style.opacity=w?.3:red;
      p.classList.toggle('am',!!w);p.classList.toggle('abs',abs);p.classList.toggle('no',!w&&!x);p.style.opacity=w||x!=null?1:0;put(p,w||`${this.t('제동')} ${f(x)}%`)});
    F.lim.style.opacity=ctl.motor?1:0;
    F.tilt.style.transform=`rotate(${(Math.atan(E('slope',(X[18]||0)/20)/5)*180/Math.PI).toFixed(2)}deg)`; // uphill lifts the front, at its real angle
    // Drive unit: blue while it drives, green while it brakes the car. Backing up turns the sign around.
    const tq=X[1],back=X.C==='R'?tq>0:tq<0,m=E('tq',Math.max(-1,Math.min(1,(tq||0)/TMAX))),glow=Math.min(1,Math.abs(m)*2.6+(Math.abs(tq)>2?.18:0));F.mB.style.opacity=back?0:glow;F.mG.style.opacity=back?glow:0;this.midBar(F.tqN,m,back);
    // Power that goes to the motor or comes back from it: what the battery gives without heating and electronics. Torque has to agree.
    const pm=P[1]==null?0:P[1]-(X.N||0),go=Math.abs(pm)<.8||(tq!=null&&(Math.abs(tq)<2||back!==pm<0))?0:Math.sign(pm);const lit=E('fl',go?1:0);for(const e of F.fls){if(go)e.classList.toggle('re',go<0);e.style.opacity=lit}const mo=go<0||(!go&&back)?F.mG:F.mB;mo.style.opacity=Math.max(+mo.style.opacity,lit*.9);
    // More power: the light runs faster and gets longer and wider. 100 kW and above is the most.
    if(go){const g=E('fp',Math.min(1,Math.abs(pm)/100));this.drive={go,g};for(const e of F.fls)e.style.setProperty('--w',(4+g*5.5).toFixed(1))}
    this.track(lit,go,E('tp',Math.min(1,Math.abs(pm)/100)),this.row?.[1]||0,X.C==='R');
    const s=E('soc',(X.I||0)/100),q=(p,r,dx,dy)=>`${(p[0]+(r[0]-p[0])*s+dx).toFixed(2)}% ${(p[1]+(r[1]-p[1])*s+dy).toFixed(2)}%`;F.pk.style.opacity=X.I==null?0:.45;
    F.pk.style.clipPath=`polygon(${q(PACK.rl,PACK.fl,0,0)},${q(PACK.rr,PACK.fr,0,0)},${q(PACK.rr,PACK.fr,2,-2)},78% 60%,72% 72%,54% 92%,${q(PACK.rl,PACK.fl,0,6)})`;
    const S=CMAX+DMAX,z=CMAX/S*100,kw=P[1],lo=E('wl',(X[23]||0)/S),hi=E('wh',(X[22]||0)/S),w=E('wk',(kw||0)/S);F.win.style.left=z-lo*100+'%';F.win.style.width=(lo+hi)*100+'%';F.winB.style.left=(w<0?z+w*100:z)+'%';F.winB.style.width=Math.abs(w)*100+'%';F.winB.style.borderRadius=w<0?'8px 0 0 8px':'0 8px 8px 0';F.winB.classList.toggle('gr',w<0);
    const dot=(e,x,id)=>{e.style.opacity=x==null?0:1;if(x!=null)e.style.left=E(id,tx(x)/100)*100+'%'};dot(F.tPack,X.J,'tp');dot(F.tGoal,X[27],'tg');dot(F.tBack,X[28],'tb');dot(F.tOut,X.O,'to');F.tCell.style.opacity=X.L==null||X.K==null?0:1;const c0=E('c0',tx(X.L||0)/100),c1=E('c1',tx(X.K||0)/100);F.tCell.style.left=c0*100+'%';F.tCell.style.width=Math.max(0,c1-c0)*100+'%';
    this.$('.old').hidden=!c?.pt||'torque_nm' in (c.at||{});
    const key=i0+'/'+n+'/'+!!c?.pt+!!prev?.pt;if(this.sn===key)return;this.sn=key;const cs=getComputedStyle(this);this.tint=['accent','line-2','ink'].map(k=>cs.getPropertyValue('--o-'+k).trim());
    const joined=prev&&Math.abs(this.trip.parts[i0-1].started_ms+this.trip.parts[i0-1].duration_s*1000-this.trip.parts[i0].started_ms)<2000?prev:null;
    for(const i of NERD)if(this.el[i.id].s)this.spark(i,c,joined,n);this.gTrail(c,joined,n);
  }
  // The car does not say which wheel ABS or TCS is working on. It does send the real brake pressure and speed of each wheel, and those show it:
  // TCS brakes a spinning wheel alone while nobody brakes, ABS acts on the wheel that turns slower than the rest or gets less pressure than the one across from it (front to rear differs in normal braking).
  control(c,n){
    const R=c?.pt?.rows,at=c?.at,r=R?.[n],o={};if(!r||at?.brake_fl==null)return o;
    const B=k=>r[at['brake_'+k]]||0,V=k=>r[at[`wheel_${k}_kph`]]||0,pedal=r[at.brake_pct]||0;
    if(r[at.abs]){const slow=(k,q)=>{const m=Math.max(...WHEELS.map(x=>q[at[`wheel_${x}_kph`]]||0));return m-(q[at[`wheel_${k}_kph`]]||0)>Math.max(1.5,m*.2)},pair={fl:'fr',fr:'fl',rl:'rr',rr:'rl'};
      for(const k of WHEELS)if([0,1,2].some(j=>R[n-j]?.[at.abs]&&slow(k,R[n-j]))||(B(pair[k])>=3&&B(k)<=B(pair[k])*.5))o[k]=this.t('ABS 개입');return o}
    let near=false;for(let j=Math.max(0,n-10);j<=Math.min(R.length-1,n+5);j++)if(R[j][at.asr])near=true;
    if(!pedal)for(const k of WHEELS)if(B(k)>=2&&WHEELS.filter(x=>B(x)<=B(k)*.4).length>=2)o[k]=this.t(near&&Math.max(B('fl'),B('fr'))<Math.max(...WHEELS.map(B))*.4?'TCS 개입':'ESC 개입');
    if(r[at.asr]){o.motor=true;for(const [k,same] of [['rl','fl'],['rr','fr']]){const d=V(k)-V(same);if(!o[k]&&d>Math.max(1.2,V(same)*.04))o[k]=this.t('TCS 개입')}}
    return o;
  }
  // A band of light over the tread of the driven wheels that runs on along the ground behind them, as in the energy display of a hybrid car.
  // Blue runs off behind the wheel while driving, green lies ahead of it while the motor brakes. The more power, the longer the band.
  track(lit,go,g,kph,back){
    const q=c=>[...this.nerdBox.querySelectorAll('.trk '+c)],T=this.trk||={s:[...this.nerdBox.querySelectorAll('.trk')],b:q('.b'),trd:q('.trd'),lg:q('.lg'),lt:q('.lt'),a:q('#tka')[0],g:q('#tks')[0],c:q('#twa')[0]};if(go)this.trGo=go;
    const k=lit*Math.min(1,kph/4),out=!(this.trGo<0),L=36+118*Math.min(1,out?g:g/.6)**.7,d=out===!!back?-1:1;for(const x of T.s){x.classList.toggle('re',!out);x.style.opacity=(k*(.7+.3*g**.5)).toFixed(3)}
    if(k<.01){this.way=null;return}const e=(d*L).toFixed(1);
    const front=(out===(d>0))===out,i=front?-1:1;T.c.setAttribute('x2',(6.5*i).toFixed(1));T.c.setAttribute('y2',(-29.3+8.9*i).toFixed(1));for(const x of T.trd)x.setAttribute('d',TREAD(90,front?140:-40));T.a.setAttribute('y2',e);T.g.setAttribute('y2',e);for(const x of T.b)x.setAttribute('d',`M-9.6 0H9.6L8 ${e}H-8z`);this.way={L,d,out,front};this.shine();
  }
  // Everything that moves between two paintings: the light between battery and motor, and the arrow heads on tyre and trail.
  // They start at the top of the wheel and run down to the trail: behind the wheel while driving, ahead of it while the motor brakes. More power makes them faster.
  shine(){
    const D=this.drive;if(!D)return;const now=performance.now(),dt=this.playing?Math.min(.1,(now-(this.flAt||now))/1000):0;this.flAt=now;const f=this.flow=((this.flow||0)+dt*(.25+D.g*1.65))%1;
    for(const [e,w] of this.sweeps){const n=w*(.5+D.g*.9);e.setAttribute('stroke-dasharray',n.toFixed(1)+' '+(100-n).toFixed(1));const h=(44-w)*.12;e.setAttribute('stroke-dashoffset',(D.go>0?n+h-f*100:f*100-100-h).toFixed(1))}
    const Y=this.way,T=this.trk;if(!Y)return;const {L,d,out,front}=Y,p=this.headAt=((this.headAt||0)+dt*(28+D.g*82))%GAP;
    // u: cm along the way, 0 where the tyre touches the road. Driving: from the top of the wheel over its front, under it and out behind. Braking with the motor:
    // in from ahead, under the wheel and up its back to the top. That is how the wheel turns. The part of the tread that faces away is not drawn.
    const draw=(from,to,at)=>{let w='';for(let u=Math.floor((from-9-p)/GAP)*GAP+p;u<to;u+=GAP)if(u+8.2>from)w+='M'+HEAD.map(([x,v])=>at(x,Math.max(from,Math.min(to,u+v)))).join('L')+'z';return w};
    const top=36.9*Math.PI,m=(front?50:130)/180*top,at=(x,u)=>{const v=(out?u+top:top-u)/top*180;return ONTREAD(front?90+v:90-v,x)},road=(x,u)=>x+' '+(d*Math.abs(u)).toFixed(1),put=(E,v)=>{for(const e of E)e.setAttribute('d',v)};
    put(T.lt,out?draw(-top,m-top,at):draw(top-m,top,at));put(T.lg,out?draw(0,L,road):draw(-L,0,road));
  }
  canvas(e){const q=devicePixelRatio*(+getComputedStyle(this.$('.data')).zoom||1),W=Math.round(e.clientWidth*q),H=Math.round(e.clientHeight*q);if(!W)return null;if(e.width!==W||e.height!==H){e.width=W;e.height=H}const x=e.getContext('2d');x.clearRect(0,0,W,H);return [x,W,H,q]}
  // Where the G ball was during the last 6 seconds.
  gTrail(c,prev,n){
    const k=this.canvas(this.trail);if(!k)return;const [x,W,H,q]=k,at=c?.at;if(!at)return;x.strokeStyle=this.tint[0];x.lineWidth=2.4*q;x.lineCap='round';let l=null;
    for(let j=30;j>=0;j--){const m=n-j,r=m>=0?c.pt?.rows?.[m]:prev?.pt?.rows?.[300+m],a=r?.[at.lat_g],b=r?.[at.lon_g];if(a==null||b==null){l=null;continue}const g=v=>Math.max(-1,Math.min(1,v*80/44))*.423,p=[W*(.5+g(a)),H*(.5-g(b))];if(l){x.globalAlpha=(1-j/31)*.6;x.beginPath();x.moveTo(...l);x.lineTo(...p);x.stroke()}l=p}x.globalAlpha=1;
  }
  // The last 60 seconds, fitted to what is visible but never finer than a tenth of the gauge.
  spark(i,c,prev,n){
    const e=this.el[i.id].s,k0=e.clientWidth&&this.canvas(e);if(!k0||i.key==='eff')return;const [x,W,H,q]=k0,V=[];
    for(let k=0;k<300;k++){const m=n-299+k,v=m>=0?this.cellAt(i,c,m):prev?this.cellAt(i,prev,300+m):null;V.push(typeof v==='number'?v:null)}const N=V.filter(v=>v!=null),both=i.lo<0&&i.hi>0,top=this.el[i.id].m,say=N.length?`${this.t('1분 최고')} ${num(Math.max(...N.map(v=>both?Math.abs(v):v)),i.d)}`:'';if(top.textContent!==say)top.textContent=say;if(!N.length)return;let a=Math.min(...N),b=Math.max(...N);const gap=Math.max(b-a,((i.hi??1)-(i.lo??0))*.1),mid=(a+b)/2;if(a>=0&&mid-gap/2<0){a=0;b=Math.max(b,gap)}else{a=mid-gap/2;b=mid+gap/2}
    const pad=2.5*q,Y=v=>H-pad-(v-a)/(b-a)*(H-2*pad),col=this.tint[0],zero=a<0&&b>0?Y(0):H;if(zero<H){x.strokeStyle=this.tint[1];x.lineWidth=q;x.beginPath();x.moveTo(0,zero);x.lineTo(W,zero);x.stroke()}
    let run=[];const flush=()=>{if(run.length>1){x.beginPath();run.forEach((p,j)=>j?x.lineTo(...p):x.moveTo(...p));x.strokeStyle=col;x.lineWidth=1.6*q;x.lineJoin='round';x.stroke();x.lineTo(run.at(-1)[0],zero);x.lineTo(run[0][0],zero);x.globalAlpha=.16;x.fillStyle=col;x.fill();x.globalAlpha=1}run=[]};
    for(let k=0;k<300;k++)V[k]==null?flush():run.push([k/299*(W-4*q),Y(V[k])]);const last=run.at(-1);flush();if(last){x.fillStyle=this.tint[2];x.beginPath();x.arc(last[0],last[1],2.3*q,0,7);x.fill()}
  }
}
if(!customElements.get('carrot-replay'))customElements.define('carrot-replay',NerdReplay);

// Which minutes are in HA, for the play buttons of the trip list. Asked once a minute at most.
export async function replayIndex(card,entry){
  const now=Date.now();if(card._replayAt&&now-card._replayAt<POLL_MS)return false;card._replayAt=now;
  const r=await card._hass.fetchWithAuth(API+encodeURIComponent(entry)+'/index');if(!r.ok)return false;
  const x=(await r.json()).segments.map(s=>[s[1],s[1]+s[2]*1000]),key=x.length+'/'+Math.max(0,...x.map(s=>s[0])),changed=key!==card._replayKey;
  card._replayKey=key;card._replaySegments=x;return changed;
}
// Seconds of the drive with openpilot on, from its on and off events; an off without an on means it was on from the start.
export const opSpans=(events,parts,end)=>{const out=[];let from=null,seen=false;for(const [i,t,type] of events){if(type!=='on'&&type!=='off')continue;const at=parts[i].off+t;if(type==='on')from??=at;else if(from!=null||!seen){out.push([from??0,at]);from=null}seen=true}if(from!=null)out.push([from,end]);return out};
const RATES=[.5,1,2,4,8,16],dayName=(t,timeZone,lang)=>new Date(t).toLocaleDateString(lang==='en'?'en-US':'ko-KR',{timeZone,month:lang==='en'?'short':'long',day:'numeric'})+` <i>(${new Date(t).toLocaleDateString(lang==='en'?'en-US':'ko-KR',{timeZone,weekday:'short'})})</i>`;
const about=(card,lang,trip)=>{const w=span(trip),z=card._hass?.config?.time_zone||'Asia/Seoul';return {...w,title:dayName(w.start,z,lang),detail:`${hm(w.start,z)} – ${hm(w.end,z)} · ${f((trip.distance_m||0)/1000,1)} km`}};
export const span=trip=>{const start=Date.parse(trip?.started_at),end=Date.parse(trip?.ended_at)||start+(trip?.duration_s||0)*1000;return end>start?{start,end}:null};
export function hasReplay(card,trip){const w=span(trip);return !!w&&!!card._replaySegments?.some(([a,b])=>Math.min(b,w.end)-Math.max(a,w.start)>2000)}

const THEME=['ink','muted','faint','line','line-2','bg','surface','surface-2','accent','green','amber','red','r','r-sm','map-filter'];
export function themeReplay(card){
  const d=card._replayPage;if(!d)return;const cs=getComputedStyle(card.shadowRoot.querySelector('ha-card')||card);
  for(const k of THEME)d.style.setProperty('--o-'+k,cs.getPropertyValue('--o-'+k).trim());d.style.fontFamily=cs.fontFamily;d.style.colorScheme=card._hass?.themes?.darkMode?'dark':'light';const page=d.querySelector('carrot-replay');if(page){page.sn=null;page.dirty=true}
}
// A page of its own above the dashboard. The back gesture or button of the phone returns to the list.
export function openReplay(card,lang,entry,trip){
  const w=span(trip);if(!w||card._replayPage)return;
  const d=card._replayPage=document.createElement('dialog'),player=document.createElement('carrot-replay');d.className='carrot-replay-page';
  d.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden auto;overscroll-behavior:contain;background:var(--o-bg);color:var(--o-ink)';themeReplay(card);
  player.setup(card,lang,entry,about(card,lang,trip));
  const back=()=>card._closeReplay?.(),overflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
  card._closeReplay=()=>{globalThis.carrotBack?.set(d,false);card._closeReplay=null;card._replayPage=null;document.documentElement.style.overflow=overflow;player.destroy();d.close();d.remove()};
  player.addEventListener('back',back);d.addEventListener('cancel',e=>{if(e.target===d){e.preventDefault();back()}});
  d.append(player);document.body.append(d);d.showModal();globalThis.carrotBack?.set(d,true,back);
}
