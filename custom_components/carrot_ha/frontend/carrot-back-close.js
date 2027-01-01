// The back button or gesture of a phone closes the topmost window instead of leaving the page.
// Every open window owns one history entry. Closing a window on the screen takes its entry back.
// One shared stack per page: cards and modules report through globalThis.carrotBack, whatever version they carry.
const KEY='carrotLayer';
function createStack(){
  const stack=[];let waiting=false,timer=0;
  const depth=()=>history.state?.[KEY]||0;
  const gone=key=>key instanceof Node&&!key.isConnected;
  const later=()=>{clearTimeout(timer);timer=setTimeout(sync,30)};
  const sync=()=>{
    if(waiting)return;
    for(let i=stack.length-1;i>=0;i--)if(gone(stack[i].key))stack.splice(i,1);
    const now=depth(),want=stack.length;
    if(now<want)for(let n=now+1;n<=want;n++)history.pushState({...history.state,[KEY]:n},'');
    else if(now>want){waiting=true;history.go(want-now);setTimeout(()=>{if(waiting){waiting=false;later()}},1000)}
  };
  // Report a window as open or closed; repeating the same report changes nothing.
  const set=(key,open,close)=>{
    const at=stack.findIndex(l=>l.key===key);
    if(!open){if(at>=0){stack.splice(at,1);later()}return}
    if(at>=0)stack[at].close=close;else{stack.push({key,close});later()}
  };
  // A dialog that refuses to close, such as one that is saving, keeps its place.
  const dialog=dlg=>{
    const close=()=>{
      if(dlg.dispatchEvent(new Event('cancel',{cancelable:true})))dlg.close();
      setTimeout(()=>{if(dlg.open&&dlg.isConnected)set(dlg,true,close)},450);
    };
    set(dlg,true,close);dlg.addEventListener('close',()=>set(dlg,false),{once:true});
  };
  addEventListener('popstate',()=>{
    if(waiting)waiting=false;
    else for(let left=stack.length-depth();left>0;left--)stack.pop()?.close();
    later();
  });
  later();
  return {set,dialog};
}
export const back=globalThis.carrotBack||=globalThis.history&&globalThis.addEventListener?createStack():{set(){},dialog(){}};

// Follows the windows of a card that opens dialogs, popovers and menus inside its own shadow root.
export function watchLayers(root,{menus='',steps=()=>[]}={}){
  let known=new Map();
  const note=()=>{
    const now=new Map();
    for(const el of root.querySelectorAll(`dialog[open],:popover-open${menus?','+menus:''}`))now.set(el,()=>{
      if(el.matches('details'))el.open=false;
      else if(!el.matches('dialog'))el.hidePopover();
      else if(el.dispatchEvent(new Event('cancel',{cancelable:true})))el.close();
      known.delete(el);setTimeout(note,60);
    });
    for(const [key,close] of steps())now.set(key,()=>{known.delete(key);close();setTimeout(note,60)});
    for(const key of known.keys())if(!now.has(key))back.set(key,false);
    for(const [key,close] of now)back.set(key,true,close);
    known=now;
  };
  const seen=new MutationObserver(note);seen.observe(root,{subtree:true,attributes:true,attributeFilter:['open','class']});
  root.addEventListener('toggle',note,true);note();
  return {note,stop(){seen.disconnect();root.removeEventListener('toggle',note,true);for(const key of known.keys())back.set(key,false);known=new Map()}};
}
