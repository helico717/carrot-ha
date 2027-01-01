import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const preloads=[];const imports=[];const registry=new Map();
class Element {
  constructor(){this.style={};this.isConnected=false;}
  replaceChildren(child){if(this.child)this.child.remove();this.child=child;child.isConnected=this.isConnected;child.connectedCallback?.();}
  remove(){this.isConnected=false;this.child?.remove();}
}
const ctx=vm.createContext({URL,HTMLElement:Element,navigator:{language:'ko'},window:{},
  customElements:{get:tag=>registry.get(tag),define:(tag,Class)=>registry.set(tag,Class)},
  document:{head:{appendChild:link=>preloads.push(link)},createElement:tag=>tag==='link'?{}:new (registry.get(tag))()},
  load:async url=>{imports.push(url);return {default:class extends Element {setConfig(c){this.config=c;}set hass(h){this._hass=h;}}};}
});
const code=readFileSync('custom_components/carrot_ha/frontend/carrot-dashboard-runtime.js','utf8')
  .replaceAll('import.meta.url',JSON.stringify('https://example.test/carrot-dashboard-runtime.js?v=0.8.6'))
  .replace('await import(moduleURL(file))','await load(moduleURL(file))');
vm.runInContext(code,ctx);
assert.equal(imports.length,0,'registering cards must not download implementations');
const Card=registry.get('carrot-dashboard-card');
const card=new Card();card.isConnected=true;
card.setConfig({});
assert.equal(imports.length,0,'wait for HA language instead of downloading wrong locale first');
card.hass={locale:{language:'ko'}};
await new Promise(resolve=>setImmediate(resolve));
assert.equal(imports.length,1);assert.match(imports[0],/carrot-dashboard-ko.js\?v=0.8.6$/);
assert.equal(card.card.card._hass.locale.language,'ko');
assert.equal(preloads.length,8,'Korean flow design also preloads its two stylesheets, the pull to refresh and the back button handling');
assert(preloads.some(link=>/carrot-flow-css\.js/.test(link.href)));
assert(preloads.every(link=>link.rel==='modulepreload'&&link.href.endsWith('?v=0.8.6')));
assert(!preloads.some(link=>/camera|3d|debug/.test(link.href)));
card.hass={locale:{language:'en'}};
await new Promise(resolve=>setImmediate(resolve));
assert.equal(imports.length,2);assert.match(imports[1],/carrot-dashboard-en.js/);
assert.equal(card.card.card._hass.locale.language,'en');
assert.equal(preloads.length,8,'shared dependencies are preloaded once');
const englishCard=card.card;
card.hass={};
await new Promise(resolve=>setImmediate(resolve));
assert.equal(card.card,englishCard,'missing locale during an HA update must not remount the dashboard');
assert.equal(imports.length,2);
assert.ok(!imports.some(url=>/debug|params/.test(url)));
// The previous design stays available: a card can pin it with `design: classic`.
const classic=new (registry.get('carrot-dashboard-ko'))();classic.isConnected=true;
classic.setConfig({design:'classic'});
await new Promise(resolve=>setImmediate(resolve));
assert.match(imports.at(-1),/carrot-dashboard-ko-classic\.js\?v=0\.8\.6$/);
assert.ok(registry.get('carrot-dashboard-ko-classic-implementation'),'classic design gets its own implementation tag');
// The English dashboard has the same choice.
const classicEn=new (registry.get('carrot-dashboard-en'))();classicEn.isConnected=true;
classicEn.setConfig({design:'classic'});
await new Promise(resolve=>setImmediate(resolve));
assert.match(imports.at(-1),/carrot-dashboard-en-classic\.js\?v=0\.8\.6$/);
assert.ok(registry.get('carrot-dashboard-en-classic-implementation'),'English classic design gets its own implementation tag');
console.log('PASS lazy runtime imports only requested locale; config/hass and locale switches forwarded');
