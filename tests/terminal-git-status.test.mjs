import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function fixture() {
  const ids = ['git-status','git-message','git-info','actions-state','actions-latest','actions-scheduled',
    'actions-pending','actions-checked','actions-note','actions-run-link','actions-refresh'];
  const nodes = Object.fromEntries(ids.map(id=>[id,{textContent:'',title:'',disabled:false}]));
  nodes['actions-sync']={dataset:{},querySelector:id=>nodes[id.slice(1)]};
  let Card;
  const document={hidden:false,addEventListener(){},removeEventListener(){}};
  const context={HTMLElement:class { attachShadow(){this.shadowRoot={getElementById:id=>nodes[id]};} },
    document,window:{},TextDecoder,setTimeout:()=>1,clearTimeout(){},
    customElements:{define(name,type){Card=type;}}};
  vm.runInNewContext(fs.readFileSync('custom_components/carrot_ha/frontend/carrot-terminal-card.js','utf8'),context);
  const card=new Card();card.isConnected=true;
  return {card,nodes,document};
}

test('offline comparison uses safe text and shows last observation basis',()=>{
  const {card,nodes}=fixture();
  card._gitStatus={installed_commit:'a'.repeat(40),latest_commit:'b'.repeat(40),behind:5,ahead:0,
    comparison:'ahead',latest_message:'<img src=x onerror=alert(1)>\nBody',installed_measured_at:'2026-10-11T00:00:00Z'};
  card._paintGitStatus();
  assert.match(nodes['git-status'].textContent,/5개 커밋 뒤처짐/);
  assert.match(nodes['git-status'].textContent,/마지막 기기 보고 기준/);
  assert.match(nodes['git-message'].textContent,/<img/);
  assert.match(nodes['git-info'].title,/기기 마지막 보고/);
  assert.match(nodes['git-message'].title,/Body/);
});

test('works without terminal ready and stops remote calls when hidden',async()=>{
  const {card,document,nodes}=fixture();let calls=0;
  card._config={device_id:'vehicle'};
  card._hass={callWS:async()=>{calls++;return {latest_commit:'b'.repeat(40),latest_message:'Latest'};}};
  await card._refreshGitStatus();
  assert.equal(calls,1);assert.match(nodes['git-status'].textContent,/설치 커밋 미확인/);
  assert.match(nodes['git-message'].textContent,/Latest/);
  document.hidden=true;await card._refreshGitStatus();assert.equal(calls,1);
});

test('ignores stale response after device change',async()=>{
  const {card}=fixture();let resolve;
  card._config={device_id:'vehicle'};
  card._hass={callWS:()=>new Promise(r=>resolve=r)};
  const request=card._refreshGitStatus();card._gitRequest++;
  resolve({latest_message:'Wrong vehicle'});await request;
  assert.equal(card._gitStatus.latest_message,undefined);
});

test('commit row lies below workflow buttons and above terminal keys',()=>{
  const source=fs.readFileSync('custom_components/carrot_ha/frontend/carrot-terminal-card.js','utf8');
  assert.ok(source.indexOf('<div id="git-info"')>source.indexOf('<button id="btn-reboot"'));
  assert.ok(source.indexOf('<div id="git-info"')<source.indexOf('<!-- Navigation & Helper Keys -->'));
});

test('Actions health remains visible without a terminal or device commit',()=>{
  const {card,nodes}=fixture();
  card._gitStatus={actions_sync:{state:'overdue',latest_run:{id:123,event:'workflow_dispatch',
    status:'completed',conclusion:'success',created_at:'2026-11-18T01:00:00Z'},
    scheduled_run:{event:'schedule',status:'completed',conclusion:'success',created_at:'2026-11-16T01:00:00Z'},
    comparison:{upstream_pending:0},last_attempt_at:'2026-11-18T01:00:00Z'}};
  card._paintGitStatus();
  assert.equal(nodes['actions-state'].textContent,'예약 실행 12시간 초과');
  assert.match(nodes['actions-latest'].textContent,/수동 · 성공/);
  assert.match(nodes['actions-scheduled'].textContent,/예약 · 성공/);
  assert.match(nodes['actions-note'].textContent,/수동 실행과 별개/);
  assert.equal(nodes['actions-pending'].textContent,'0개 · 최신 반영');
  assert.equal(nodes['actions-run-link'].href,'https://github.com/helico717/openpilot/actions/runs/123');
});

test('stale observations and lost HA connection are not painted as fresh success',()=>{
  const {card,nodes}=fixture();
  card._gitStatus={actions_sync:{state:'unavailable',comparison:{upstream_pending:140},
    last_success_at:'2026-11-17T01:00:00Z',last_attempt_at:'2026-11-18T01:00:00Z'}};
  card._paintActionsSync();
  assert.equal(nodes['actions-state'].textContent,'GitHub 확인 불가');
  assert.match(nodes['actions-note'].textContent,/이전 결과 표시/);
  assert.match(nodes['actions-pending'].textContent,/140개/);
  card._gitStatus.error='ha_unavailable';
  card._gitStatus.actions_sync.state='healthy';
  card._paintActionsSync();
  assert.equal(nodes['actions-state'].textContent,'HA 연결 확인 불가');
  assert.equal(nodes['actions-sync'].dataset.state,'unavailable');
});

test('untrusted API event fields cannot create links or inject HTML',()=>{
  const {card,nodes}=fixture();
  card._gitStatus={actions_sync:{state:'failed',latest_run:{id:'javascript:alert(1)',
    event:'<img src=x>',status:'completed',conclusion:'<script>',created_at:'bad'},comparison:null}};
  card._paintActionsSync();
  assert.match(nodes['actions-run-link'].href,/^https:\/\/github.com\/helico717\/openpilot\/actions\/workflows\//);
  assert.equal(nodes['actions-latest'].textContent,'기타 · 확인 필요 · 미확인');
  assert.equal(nodes['actions-pending'].textContent,'확인 불가');
});

test('manual actions refresh sends force_actions_sync and toggles button state',async()=>{
  const {card,nodes}=fixture();
  const calls=[];
  let resolveCall;
  card._config={device_id:'vehicle'};
  card._hass={callWS:payload=>{calls.push(payload);return new Promise(r=>resolveCall=r);}};
  const pending=card._refreshActionsSync();
  assert.equal(nodes['actions-refresh'].disabled,true);
  assert.equal(nodes['actions-refresh'].textContent,'확인 중…');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[{type:'carrot_ha/terminal/git_status',device_id:'vehicle',force_actions_sync:true}]);
  // Concurrent click is ignored while in-flight
  await card._refreshActionsSync();
  assert.equal(calls.length,1);
  resolveCall({actions_sync:{state:'healthy',comparison:{upstream_pending:0},last_attempt_at:'2026-12-10T11:45:00Z'}});
  await pending;
  assert.equal(nodes['actions-refresh'].disabled,false);
  assert.equal(nodes['actions-refresh'].textContent,'다시 확인');
  assert.equal(nodes['actions-pending'].textContent,'0개 · 최신 반영');
});

test('an older HA backend that rejects the forced check gets the normal one',async()=>{
  const {card,nodes}=fixture();const calls=[];
  card._config={device_id:'vehicle'};
  card._hass={callWS:async payload=>{calls.push('force_actions_sync' in payload);
    if(payload.force_actions_sync)throw {code:'invalid_format'};
    return {actions_sync:{state:'healthy',comparison:{upstream_pending:0}}};}};
  await card._refreshActionsSync();
  assert.deepEqual(calls,[true,false]);
  assert.equal(nodes['actions-state'].textContent,'예약 실행 정상');
});

test('the card uses drawn icons and offers one of connect and disconnect at a time',()=>{
  const source=fs.readFileSync('custom_components/carrot_ha/frontend/carrot-terminal-card.js','utf8');
  assert.doesNotMatch(source,/\p{Extended_Pictographic}/u);
  assert.match(source,/#disconnect:disabled, #connect:has\(\+ #disconnect:not\(:disabled\)\) \{ display: none; \}/);
});
