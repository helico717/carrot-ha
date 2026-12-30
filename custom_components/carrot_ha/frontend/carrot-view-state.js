// Keep a synchronous data render from disturbing the user's reading position.
// Walk across HA shadow roots: its scrolling container is often not window.
// toTop: the user moved to another tab, so vertical positions start at the top instead of carrying over.
export function preserveView(card, render, {toTop=false}={}) {
  const root=card.shadowRoot;
  const path=node=>{
    const parts=[];
    while(node&&node!==root){
      const parent=node.parentNode;if(!parent)return null;
      parts.unshift(Array.prototype.indexOf.call(parent.children,node));node=parent;
    }
    return node===root?parts:null;
  };
  const resolve=parts=>parts?.reduce((node,index)=>node?.children[index],root);
  const scroll=[];
  for(let node=card;node;node=node.assignedSlot||node.parentNode||node.host){
    if(node.nodeType===1)scroll.push([node,node.scrollLeft,node.scrollTop]);
  }
  const inside=Array.from(root.querySelectorAll('*')).filter(node=>node.scrollTop||node.scrollLeft)
    .map(node=>[path(node),node.scrollLeft,node.scrollTop]);
  const details=Array.from(root.querySelectorAll('details')).map(node=>[path(node),node.open]);
  const active=root.activeElement;
  const focus=active?{path:path(active),tag:active.tagName,id:active.id,start:active.selectionStart,end:active.selectionEnd}:null;
  const height=card.style.minHeight;
  // Prevent a transient height collapse from clamping HA's scroll position.
  card.style.minHeight=`${card.getBoundingClientRect().height}px`;
  try{return render();}
  finally{
    for(const [parts,open] of details){const node=resolve(parts);if(node?.tagName==='DETAILS')node.open=open;}
    if(focus){const node=resolve(focus.path);if(node?.tagName===focus.tag&&node.id===focus.id){node.focus({preventScroll:true});if(focus.start!=null&&node.setSelectionRange)try{node.setSelectionRange(focus.start,focus.end);}catch{}}}
    for(const [parts,x,y] of inside){const node=resolve(parts);if(!node)continue;if(toTop)node.scrollTop=0;else{node.scrollLeft=x;node.scrollTop=y;}}
    card.style.minHeight=height;
    for(const [node,x,y] of scroll){node.scrollLeft=x;node.scrollTop=toTop?0:y;}
  }
}

// Update the existing tree instead of destroying focused controls, stylesheet
// nodes and the browser's scroll anchor on every data response.
export function updateView(root, html) {
  const template=root.ownerDocument.createElement('template');
  template.innerHTML=html;
  const identity=node=>node.nodeType===1?node.tagName+'|'+(node.id||Array.from(node.attributes).filter(a=>a.name.startsWith('data-')).map(a=>a.name+'='+a.value).join('|')):node.nodeType;
  const sync=(parent,fresh)=>{
    let old=parent.firstChild;
    for(const wanted of Array.from(fresh.childNodes)){
      if(!old){parent.appendChild(wanted.cloneNode(true));continue;}
      if(identity(old)!==identity(wanted)){
        const replacement=wanted.cloneNode(true);parent.replaceChild(replacement,old);old=replacement.nextSibling;continue;
      }
      if(old.nodeType===1){
        // Leaflet (.map), the 3D vehicle (.vehicle3d), the parking NVR and the replay host own their subtrees; the owner updates them.
        const owned=['map','vehicle3d','mini-map','parking-nvr-host','replay-host'].some(name=>old.classList.contains(name)&&wanted.classList.contains(name));
        if(!owned){
          for(const attr of Array.from(old.attributes))if(!wanted.hasAttribute(attr.name)&&!(old.tagName==='DETAILS'&&attr.name==='open'))old.removeAttribute(attr.name);
          for(const attr of Array.from(wanted.attributes))if(old.getAttribute(attr.name)!==attr.value)old.setAttribute(attr.name,attr.value);
          sync(old,wanted);
        }
      }else if(old.nodeValue!==wanted.nodeValue)old.nodeValue=wanted.nodeValue;
      old=old.nextSibling;
    }
    while(old){const next=old.nextSibling;parent.removeChild(old);old=next;}
  };
  sync(root,template.content);
}

const TRANSIENT_ERROR_RE=/failed to fetch|load failed|networkerror|network request failed|abort|timed? ?out|econnreset|socket/i;

/** Parse Home Assistant callApi rejections (Error instances, plain objects, or primitives). */
export function parseApiError(err) {
  if (err instanceof Error) {
    const rawStatus = err.status_code ?? err.status;
    const status = Number.isInteger(rawStatus) ? rawStatus : null;
    return { status, message: (err.message || err.name || '').trim(), isErrorInstance: true };
  }
  if (err && typeof err === 'object') {
    const rawStatus = err.status_code ?? err.status ?? err.response?.status;
    const status = Number.isInteger(rawStatus) ? rawStatus : (typeof rawStatus === 'string' && /^\d{3}$/.test(rawStatus) ? Number(rawStatus) : null);
    let bodyMessage = '';
    if (typeof err.body === 'string' && err.body.trim()) {
      const trimmed = err.body.trim();
      try {
        const parsed = JSON.parse(trimmed);
        bodyMessage = String(parsed?.message || parsed?.error || '').trim();
      } catch {
        if (!/^<!doctype|^<html/i.test(trimmed)) bodyMessage = trimmed;
      }
    } else if (err.body && typeof err.body === 'object') {
      bodyMessage = String(err.body.message || err.body.error || '').trim();
    }
    const rawMsg = err.message || (typeof err.error === 'string' ? err.error : err.error?.message) || bodyMessage || '';
    const message = String(rawMsg).trim();
    return { status, message: message === '[object Object]' ? '' : message, isErrorInstance: false };
  }
  const text = err == null ? '' : String(err).trim();
  return { status: null, message: text === '[object Object]' ? '' : text, isErrorInstance: false };
}

/** Return true for transient HA/network/startup errors that benefit from a short retry. */
export function isTransientApiError(err) {
  const { status, message, isErrorInstance } = parseApiError(err);
  if (status === 401 || status === 404 || status === 408 || status === 429 || (status != null && status >= 500 && status <= 599)) return true;
  if (status != null) return false;
  if (isErrorInstance) {
    const name = err?.name || '';
    return TRANSIENT_ERROR_RE.test(`${name} ${message}`);
  }
  return Boolean(err && typeof err === 'object');
}

/** Format an HA API error into an accurate, status-aware user message. */
export function formatApiError(err, lang = 'ko') {
  const isKo = lang !== 'en';
  const { status, message, isErrorInstance } = parseApiError(err);
  if (status === 403) {
    return isKo
      ? '관리자 계정이 아닙니다. Home Assistant 관리자 계정으로 로그인했는지 확인하세요. (HTTP 403)'
      : 'Administrator account required. Sign in with a Home Assistant admin account. (HTTP 403)';
  }
  if (status === 401) {
    return isKo
      ? 'Home Assistant 인증이 만료되었거나 갱신 중입니다. 잠시 후 다시 시도하거나 페이지를 새로고침하세요. (HTTP 401)'
      : 'Home Assistant authentication expired or refreshing. Wait a moment or reload the page. (HTTP 401)';
  }
  if (status === 404) {
    return isKo
      ? 'Carrot HA 통합 엔트리 또는 API 경로를 찾지 못했습니다. 통합 로딩 중이거나 업데이트 후 HA 재시작이 필요할 수 있습니다. (HTTP 404)'
      : 'Carrot HA integration entry or API endpoint not found. HA may still be starting or need a restart after updating. (HTTP 404)';
  }
  if (status != null && status >= 500 && status <= 599) {
    return isKo
      ? `HA 서버 또는 프록시 연결에 일시적 오류가 발생했습니다. 잠시 후 자동으로 다시 조회합니다. (HTTP ${status})`
      : `Temporary Home Assistant server or proxy error (HTTP ${status}). Retrying automatically.`;
  }
  if (status != null) {
    const detail = message && !/^response error:\s*\d+$/i.test(message) ? ` - ${message}` : '';
    return isKo ? `HA 조회 실패 (HTTP ${status})${detail}` : `HA request failed (HTTP ${status})${detail}`;
  }
  if (isErrorInstance && message) {
    if (isTransientApiError(err)) {
      return isKo
        ? 'HA 서버와 일시적으로 연결하지 못했습니다. 네트워크나 리버스 프록시 상태를 확인해 주세요.'
        : 'Temporarily unable to reach Home Assistant. Check your network or reverse proxy connection.';
    }
    return message;
  }
  if (message) return message;
  return isKo
    ? 'HA 서버와 일시적으로 연결하지 못했습니다. 잠시 후 다시 조회합니다.'
    : 'Temporarily unable to reach Home Assistant. Retrying shortly.';
}

/** Retry a single async call when it fails with a transient HA/network error. */
export async function retryTransient(fn, { delays = [1500, 3000], wait } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= delays.length || !isTransientApiError(err)) throw err;
      if (wait && !(await wait(delays[attempt]))) throw err;
    }
  }
}

/** Run independent tasks in parallel, retrying only tasks that failed transiently. */
export async function settleWithRetry(tasks, { delays = [1500, 3000], wait } = {}) {
  let pending = tasks.map((fn, idx) => ({ fn, idx }));
  const errors = new Array(tasks.length);
  for (let attempt = 0; ; attempt++) {
    const settled = await Promise.allSettled(pending.map(item => item.fn()));
    const nextPending = [];
    let hasNonTransient = false;
    settled.forEach((res, i) => {
      const item = pending[i];
      if (res.status === 'rejected') {
        errors[item.idx] = res.reason;
        if (isTransientApiError(res.reason)) nextPending.push(item);
        else hasNonTransient = true;
      } else {
        errors[item.idx] = undefined;
      }
    });
    if (!nextPending.length || hasNonTransient || attempt >= delays.length) {
      const firstErr = errors.find(e => e !== undefined);
      if (firstErr !== undefined) throw firstErr;
      return;
    }
    if (wait && !(await wait(delays[attempt]))) {
      const firstErr = errors.find(e => e !== undefined);
      if (firstErr !== undefined) throw firstErr;
      return;
    }
    pending = nextPending;
  }
}
