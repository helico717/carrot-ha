// Draws the demo's videos and pictures. Nothing here comes from a real camera. Usage: node demo/tools/make_media.mjs [road|park]
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import {launch, serve} from './browser.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), only = process.argv[2];
const server = await serve(root), chrome = await launch(only === 'look' ? [] : []), page = await chrome.open(server.url + 'tools/blank.html');
await page.until('document.readyState==="complete"');
const save = async (name, code) => { const t = Date.now(), data = await page.run(`const S=await import('./scene.js'),M=await import('./mp4.js');const b64=async b=>{const u=new Uint8Array(b instanceof Blob?await b.arrayBuffer():b);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};${code}`); fs.writeFileSync(path.join(root, 'media', name), Buffer.from(data, 'base64')); console.log(name, Math.round(data.length * .75 / 1024) + 'KB', ((Date.now() - t) / 1000).toFixed(1) + 's'); };
const road = `const w=526,h=298,k=2,c=new OffscreenCanvas(w*k,h*k),x=c.getContext('2d'),o=new OffscreenCanvas(w,h),y=o.getContext('2d');y.imageSmoothingQuality='high';const draw=t=>{S.drawRoad(x,w*k,h*k,t);y.drawImage(c,0,0,w,h);return o};`;
const park = (cabin, w = 672, h = 380) => `const g=S.garage(${w},${h}),draw=t=>g(${cabin},t);`;
fs.mkdirSync(path.join(root, 'media'), {recursive: true});
if (!only || only === 'road') { await save('drive.jpg', road + `draw(12);return b64(await c.convertToBlob({type:'image/jpeg',quality:.8}))`); await save('drive.mp4', road + `return b64(await M.encode({width:w-w%2,height:h-h%2,fps:20,seconds:60,bitrate:420000,draw}))`); }
if (!only || only === 'park') { for (const [name, cabin] of [['wide', 0], ['driver', 1]]) { await save(name + '.jpg', park(cabin) + `draw(3.6);return b64(await g(${cabin},3.6).convertToBlob({type:'image/jpeg',quality:.8}))`); await save(name + '.mp4', park(cabin) + `return b64(await M.encode({width:672,height:380,fps:10,seconds:16,bitrate:260000,draw}))`); } }
if (page.errors.length) console.log(page.errors); await chrome.close(); server.close();
