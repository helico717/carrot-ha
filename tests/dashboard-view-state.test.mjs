import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preserveView} from '../custom_components/carrot_ha/frontend/carrot-view-state.js';
test('refresh preserves HA shadow-host scroll, internal scroll, disclosure and focus even on failure',()=>{
  const parent={nodeType:1,scrollLeft:4,scrollTop:850};
  const card={nodeType:1,scrollLeft:0,scrollTop:0,parentNode:{host:{nodeType:1,scrollTop:0,scrollLeft:0}},assignedSlot:{parentNode:parent},style:{minHeight:''},getBoundingClientRect:()=>({height:1000})};
  const root={children:[],querySelectorAll(selector){return selector==='details'?this.children.filter(n=>n.tagName==='DETAILS'):this.children;}};
  const make=()=>{
    const nodes=[{tagName:'DETAILS',open:false},{tagName:'PRE',scrollTop:0,scrollLeft:0},{tagName:'INPUT',id:'filter',selectionStart:2,selectionEnd:4,focus(opts){this.focusOptions=opts;},setSelectionRange(a,b){this.range=[a,b];}}];
    for(const n of nodes)n.parentNode=root;root.children=nodes;return nodes;
  };
  card.shadowRoot=root;const old=make();old[0].open=true;old[1].scrollTop=170;root.activeElement=old[2];
  assert.throws(()=>preserveView(card,()=>{make();parent.scrollTop=0;throw Error('render');}));
  assert.equal(parent.scrollTop,850);assert.equal(parent.scrollLeft,4);
  assert.equal(root.children[0].open,true);assert.equal(root.children[1].scrollTop,170);
  assert.deepEqual(root.children[2].focusOptions,{preventScroll:true});assert.deepEqual(root.children[2].range,[2,4]);assert.equal(card.style.minHeight,'');
});
globalThis.HTMLElement=class {attachShadow(){}};
for(const lang of ['ko','en']){
  const Card=(await import(`../custom_components/carrot_ha/frontend/carrot-dashboard-${lang}.js`)).default;
  test(`${lang}: a tab change starts at the top, a refresh of the same tab keeps its position`,()=>{
    const list={tagName:'DIV',scrollTop:0,scrollLeft:0};
    const root={children:[list],querySelectorAll:s=>s==='*'?[list]:[]};list.parentNode=root;
    const outer={nodeType:1,scrollLeft:0,scrollTop:0};
    const card=new Card();
    Object.assign(card,{shadowRoot:root,nodeType:1,scrollLeft:0,scrollTop:0,parentNode:outer,style:{minHeight:''},getBoundingClientRect:()=>({height:1000}),renderContent(){},animateAfterRender(){}});
    root.querySelector=()=>null;root.addEventListener=()=>{};
    const at=(y,inner)=>{outer.scrollTop=y;list.scrollTop=inner;};
    at(300,20);card.tab='overview';card.render();
    assert.deepEqual([outer.scrollTop,list.scrollTop],[300,20],'first render');
    at(850,170);card.render();
    assert.deepEqual([outer.scrollTop,list.scrollTop],[850,170],'same tab');
    card.tab='charge';card.render();
    assert.deepEqual([outer.scrollTop,list.scrollTop],[0,0],'tab change');
    at(400,60);card.render();
    assert.deepEqual([outer.scrollTop,list.scrollTop],[400,60],'refresh after tab change');
  });
  test(`${lang}: unchanged route keeps the same interactive map instance`,async()=>{
    const card=new Card(),container={};let replaced;
    card.shadowRoot={querySelector:()=>({replaceWith(node){replaced=node;}})};
    card.vehicleStatus=()=>({key:'parked'});card._mapContext='trip';
    const v={latitude:37,longitude:127};
    card._mapSignature=JSON.stringify(['trip',[],[],37,127,undefined,undefined,'parked']);
    const map={getContainer:()=>container,remove(){throw Error('must not destroy active map');}};card.map=map;
    await card.drawMap([],v,[]);
    assert.equal(card.map,map);assert.equal(replaced,container);
  });
  test(`${lang}: estimated trip starts cover merged parts, prefer the driven road and need a route`,()=>{
    const card=new Card(),p=(latitude,t)=>({latitude,longitude:127,t}),est={latitude:37,longitude:127,gap_m:600,fix_delay_s:90};
    const path=[p(37),{latitude:37.002,longitude:127.001},p(37.005)];
    assert.deepEqual(card.estimatedStarts(null),[]);
    assert.deepEqual(card.estimatedStarts({route:[p(37.005,'a')]}),[]);
    assert.deepEqual(card.estimatedStarts({route:[],estimated_start:est}),[]);
    const [straight]=card.estimatedStarts({route:[p(37.005,'a')],estimated_start:est});
    assert.deepEqual([straight.line,straight.gap_m,straight.known],[[[37,127],[37.005,127]],600,false]);
    const merged=card.estimatedStarts({estimated_start:est,merge_parts:[{route:[p(37,'a')]},{route:[p(37.005,'b')],estimated_start:{...est,path,path_m:720}}]});
    assert.equal(merged.length,1);assert.deepEqual([merged[0].at,merged[0].gap_m,merged[0].known,merged[0].line.length],['b',720,true,3]);
  });
}
test('parking NVR host is never morphed into another tab or rewritten by dashboard refresh',async()=>{
  const {readFile}=await import('node:fs/promises');
  const view=await readFile(new URL('../custom_components/carrot_ha/frontend/carrot-view-state.js',import.meta.url),'utf8');
  // updateView matches nodes by tag + data-* attributes; a bare <div> host would be reused as the next tab's first <div>.
  assert.match(view,/const owned=\[[^\]]*'parking-nvr-host'[^\]]*\]/);
  for(const lang of ['ko','en']){
    const src=await readFile(new URL(`../custom_components/carrot_ha/frontend/carrot-dashboard-${lang}.js`,import.meta.url),'utf8');
    const hosts=src.match(/<div class="parking-nvr-host"[^>]*>/g)||[];
    assert.ok(hosts.length>=1,`${lang}: host template present`);
    for(const tag of hosts)assert.match(tag,/\sdata-[\w-]+="/,`${lang}: host needs a data-* identity: ${tag}`);
  }
});
