// Draws the made-up road (front camera) and the made-up garage (parked cameras).
import {roadAhead, traffic, LAP, LANE, CAL} from '../src/drive.js';
const FX = 1141.5 / 1344, FY = 1141.5 / 760;
const mod = (a, b) => ((a % b) + b) % b, rand = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), rgb = c => `rgb(${c})`, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const HAZE = [196, 210, 222];
export function drawRoad(x, w, h, t) {
  const road = roadAhead(t, 230), [, pitch, , H] = CAL, sp = Math.sin(pitch), cp = Math.cos(pitch);
  const at = (X, Y, Z) => { const d = cp * X + sp * Z; return d < .6 ? null : [w * (.5 + FX * Y / d), h * (.5 + FY * (-sp * X + cp * Z) / d), d]; };
  const on = (u, side, up = 0) => { const [X, Y] = road.at(u, side); return at(X, Y, H - up); };
  const fog = (c, u) => rgb(mix(c, HAZE, Math.min(.92, (u / 230) ** 1.15)));
  const horizon = h * (.5 - FY * Math.tan(pitch));
  let g = x.createLinearGradient(0, 0, 0, horizon); g.addColorStop(0, '#6f9fcf'); g.addColorStop(.6, '#a9c7e2'); g.addColorStop(1, rgb(HAZE)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const [far, side] = road.at(220, 0), heading = Math.atan2(side, far) * 1.2 + road.s / LAP * 0;
  for (const [layer, height, c] of [[1, .085, '#a8bacb'], [2, .05, '#8ea3a4']]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, horizon + 2); for (let i = 0; i <= 60; i++) { const a = i / 60 * 5 - heading * FX * 5; x.lineTo(w * i / 60, horizon - h * height * (.55 + .28 * Math.sin(a * 1.7 * layer + layer) + .17 * Math.sin(a * 4.3 + layer * 2))); } x.lineTo(w, horizon + 2); x.fill(); }
  g = x.createLinearGradient(0, horizon, 0, h); g.addColorStop(0, '#a9b8a4'); g.addColorStop(.25, '#7f9a6a'); g.addColorStop(1, '#5f7d4c'); x.fillStyle = g; x.fillRect(0, horizon, w, h - horizon);
  const strip = (a, b, c, from, to, step = 4) => { for (let u = to; u > from; u -= step) { const p = on(u, a), q = on(u, b), r = on(Math.max(from, u - step), b), s = on(Math.max(from, u - step), a); if (!p || !q || !r || !s) continue; x.fillStyle = fog(c, u); x.beginPath(); x.moveTo(p[0], p[1] - .5); x.lineTo(q[0], q[1] - .5); x.lineTo(r[0], r[1] + .5); x.lineTo(s[0], s[1] + .5); x.fill(); } };
  const E = 1.5 * LANE; strip(-E - 1, E + 1, [92, 96, 102], 1, 226); strip(-E - 2.6, -E - 1, [150, 152, 150], 1, 226); strip(E + 1, E + 3.4, [168, 166, 160], 1, 226);
  strip(-E - .09, -E + .09, [235, 190, 60], 1, 150); strip(E - .09, E + .09, [238, 240, 242], 1, 150);
  const period = LAP / 74; for (const l of [-LANE / 2, LANE / 2]) for (let n = 12; n >= -1; n--) { const a = n * period - mod(road.s, period); if (a + 5 > 1) strip(l - .075, l + .075, [238, 240, 242], Math.max(1, a), a + 5, 2.5); }
  // Things beside the road, by their place on the lap, and the vehicles: far ones first.
  const things = [];
  const each = (count, fn) => { for (let i = 0; i < count; i++) { let u = mod(i * LAP / count - road.s, LAP); if (u < 225) things.push([u, () => fn(u, i)]); } };
  const box = (u, side, wide, tall, deep, c, windows) => { const s = Math.sign(side), near = u, back = u + deep, A = on(near, side), B = on(near, side + s * wide), C = on(back, side); if (!A || !B || !C) return;
    const up = (p, k = tall) => p[1] - h * FY * k / p[2]; const poly = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); };
    poly([[A[0], A[1]], [C[0], C[1]], [C[0], up(C)], [A[0], up(A)]], fog(c.map(v => v * .78), u)); poly([[A[0], A[1]], [B[0], B[1]], [B[0], up(B)], [A[0], up(A)]], fog(c, u));
    if (windows) for (let f = 1; f < tall / 3.2; f++) { const y0 = f * 3.2, r = (p, q, a, b) => poly([[p[0] + (q[0] - p[0]) * a, up(p, y0) + (up(q, y0) - up(p, y0)) * a], [p[0] + (q[0] - p[0]) * b, up(p, y0) + (up(q, y0) - up(p, y0)) * b], [p[0] + (q[0] - p[0]) * b, up(p, y0 + 1.5) + (up(q, y0 + 1.5) - up(p, y0 + 1.5)) * b], [p[0] + (q[0] - p[0]) * a, up(p, y0 + 1.5) + (up(q, y0 + 1.5) - up(p, y0 + 1.5)) * a]], fog([86, 108, 132], u)); for (let k = 0; k < 4; k++) { r(A, C, .08 + k * .23, .25 + k * .23); r(A, B, .08 + k * .23, .25 + k * .23); } } };
  each(34, (u, i) => { const s = i % 2 ? 1 : -1, c = [[203, 196, 184], [178, 186, 196], [214, 205, 190], [165, 158, 152]][Math.floor(rand(i) * 4)]; if (rand(i + 90) < .72) box(u, s * (15 + rand(i + 5) * 8), 14, 9 + Math.floor(rand(i + 31) * 7) * 3.2, 17, c, true); });
  each(46, (u, i) => { const s = i % 2 ? 1 : -1, p = on(u, s * (E + 4.6)); if (!p) return; const k = h * FY / p[2]; x.fillStyle = fog([92, 74, 58], u); x.fillRect(p[0] - .13 * k, p[1] - 2.2 * k, .26 * k, 2.2 * k); for (const [a, b, r, c] of [[0, 3.7, 1.7, [74, 112, 62]], [-.7, 3.2, 1.2, [66, 102, 56]], [.6, 4.5, 1.2, [92, 132, 74]]]) { x.fillStyle = fog(c, u); x.beginPath(); x.arc(p[0] + a * k, p[1] - b * k, r * k, 0, 7); x.fill(); } });
  each(23, (u, i) => { const s = i % 2 ? 1 : -1, p = on(u, s * (E + 2)); if (!p) return; const k = h * FY / p[2]; x.strokeStyle = fog([118, 124, 130], u); x.lineWidth = Math.max(1, .14 * k); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0], p[1] - 8 * k); x.lineTo(p[0] - s * 2.2 * k, p[1] - 8.4 * k); x.stroke(); });
  for (const c of traffic(t)) things.push([c.ahead + 1.5, () => car(c)]);
  const car = c => { const u = c.ahead + 1.5, p = on(u, c.lane * LANE); if (!p) return; const k = h * FY / p[2], truck = c.kind === 'truck', W = truck ? 2.3 : 1.84, T = truck ? 2.9 : 1.5, base = hex(c.color), R = (a, b, ww, hh, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(p[0] + (a - ww / 2) * k, p[1] - (b + hh) * k, ww * k, hh * k, r * k); x.fill(); };
    x.fillStyle = 'rgba(20,24,28,.38)'; x.beginPath(); x.ellipse(p[0], p[1], W * .56 * k, .16 * k, 0, 0, 7); x.fill(); R(-W * .34, 0, .26, .5, .06, '#16181b'); R(W * .34, 0, .26, .5, .06, '#16181b');
    if (truck) { R(0, .55, W, T - .55, .06, fog(base, u)); R(0, .45, W, .3, .04, fog([80, 84, 90], u)); R(0, .9, .06, T - 1.1, 0, fog(base.map(v => v * .8), u)); R(-W * .42, .5, .22, .16, .03, '#c93636'); R(W * .42, .5, .22, .16, .03, '#c93636'); return; }
    R(0, .78, W * .82, T - .78, .24, fog(base.map(v => v * .86), u)); R(0, .9, W * .7, T - 1.02, .14, fog([38, 48, 60], u)); R(0, .3, W, .68, .16, fog(base, u)); R(0, .24, W * .94, .2, .07, fog(base.map(v => v * .45), u)); R(-W * .39, .66, .34, .16, .05, '#c9302f'); R(W * .39, .66, .34, .16, .05, '#c9302f'); R(0, .47, .5, .13, .02, '#eef0f2'); };
  things.sort((a, b) => b[0] - a[0]).forEach(([, f]) => f());
  g = x.createLinearGradient(0, h * .93, 0, h); g.addColorStop(0, 'rgba(20,24,30,0)'); g.addColorStop(1, 'rgba(20,24,30,.5)'); x.fillStyle = g; x.fillRect(0, h * .93, w, h * .07);
}

// Fisheye pictures of a made-up garage, as the two cameras of a parked vehicle would see it.
const SHADER = `precision highp float;uniform vec2 R;uniform float T;uniform int C;
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float carD(vec3 p){float a=bx(p-vec3(0,-.72,0),vec3(.92,.34,2.15),.22);float b=bx(p-vec3(0,-.2,.15),vec3(.74,.34,1.15),.28);return min(a,b);}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float px(){return mod(T,8.)/8.*26.-13.;}
vec2 outside(vec3 p){vec2 d=vec2(p.y+1.3,1.);d=U(d,vec2(1.75-p.y,2.));d=U(d,vec2(min(13.5-abs(p.x),15.5-abs(p.z)),3.));
 vec3 q=p;q.x=abs(q.x)-4.1;q.z=mod(p.z+1.,8.)-4.;d=U(d,vec2(bx(q,vec3(.3,2.,.3),.04),4.));
 vec3 c=p-vec3(-2.75,0,-.4);d=U(d,vec2(carD(c),5.));c=p-vec3(2.75,0,.2);d=U(d,vec2(carD(c),6.));c=p-vec3(-2.75,0,9.4);d=U(d,vec2(carD(c),7.));c=p-vec3(5.6,0,9.6);d=U(d,vec2(carD(c),5.));c=p-vec3(0,0,9.9);d=U(d,vec2(carD(c),8.));
 c=p-vec3(px(),0,5.2);float w=abs(c.x);d=U(d,vec2(min(bx(c-vec3(0,-.25,0),vec3(.2,.42,.14),.12),min(length(c-vec3(0,.36,0))-.13,bx(vec3(abs(c.x+.1*sin(T*6.))-.09,c.y+.95,c.z),vec3(.08,.36,.09),.05))),9.));return d;}
vec2 inside(vec3 p){vec2 d=vec2(1e3,0.);vec3 q=p;q.x=abs(q.x)-.39;
 d=U(d,vec2(bx(q-vec3(0,-.5,-.62),vec3(.25,.34,.08),.07),20.));d=U(d,vec2(bx(q-vec3(0,-.83,-.4),vec3(.25,.09,.27),.07),20.));d=U(d,vec2(bx(q-vec3(0,-.06,-.62),vec3(.13,.1,.05),.05),21.));
 d=U(d,vec2(bx(p-vec3(0,-.5,-1.62),vec3(.66,.3,.1),.08),20.));q=p;q.x=abs(q.x)-.42;d=U(d,vec2(bx(q-vec3(0,-.12,-1.66),vec3(.13,.08,.05),.05),21.));d=U(d,vec2(bx(p-vec3(0,-.84,-.3),vec3(.12,.1,.55),.05),22.));return d;}
vec3 shell(vec3 o,vec3 d){vec3 b=vec3(.8,.0,.0);float tx=(.78*sign(d.x))/d.x,ty=(d.y>0.?.26:-1.05)/d.y,tz=(d.z>0.?.35:-2.5)/d.z;float t=min(tx,min(ty,tz));return vec3(t,t==tx?1.:t==ty?2.:3.,0.);}
vec2 map(vec3 p,bool i){return i?inside(p):outside(p);}
vec3 nor(vec3 p,bool i){vec2 e=vec2(.002,0);return normalize(vec3(map(p+e.xyy,i).x-map(p-e.xyy,i).x,map(p+e.yxy,i).x-map(p-e.yxy,i).x,map(p+e.yyx,i).x-map(p-e.yyx,i).x));}
float lamp(vec3 p){vec2 q=vec2(abs(p.x)-2.2,mod(p.z,5.)-2.5);return smoothstep(.02,-.02,max(abs(q.x)-.11,abs(q.y)-.9));}
vec3 light(vec3 p,vec3 n){float l=0.;for(int i=0;i<4;i++){for(int s=0;s<2;s++){vec3 L=vec3(s==0?-2.2:2.2,1.7,-5.+float(i)*5.)-p;float r=dot(L,L);l+=max(dot(n,normalize(L)),0.)*3.4/(1.+r);}}return vec3(1.,.97,.9)*(l+.16);}
vec3 garage(vec3 o,vec3 d){float t=.02;vec2 h;for(int i=0;i<110;i++){h=outside(o+d*t);if(h.x<.002*t||t>40.)break;t+=h.x*.9;}vec3 p=o+d*t,n=nor(p,false),c=vec3(.5);float m=h.y;
 if(m<1.5){c=vec3(.34,.37,.38);float a=abs(abs(p.x)-1.37);float b=max(a-.055,0.);bool bay=abs(p.z+.2)<2.7||(p.z>7.&&p.z<12.6);float l=min(abs(mod(p.x+1.37,2.74)-1.37+0.)>1.31?0.:1.,1.);if(bay&&l<.5)c=vec3(.86);if(abs(p.z-7.)<.05)c=vec3(.86);if(abs(p.z-5.1)<1.9)c*=.86;c*=.93+.07*sin(p.x*3.)*sin(p.z*2.3);}
 else if(m<2.5)c=vec3(.5,.5,.48);else if(m<3.5)c=p.y<-.4?vec3(.24,.44,.56):vec3(.72,.72,.69);else if(m<4.5)c=p.y<-.35?(mod((p.y+p.x+p.z)*4.,2.)<1.?vec3(.9,.72,.12):vec3(.13)):vec3(.76,.76,.73);
 else if(m<8.5){vec3 k=m<5.5?vec3(.75,.77,.8):m<6.5?vec3(.1,.2,.38):m<7.5?vec3(.5,.1,.1):vec3(.13,.14,.15);c=k;if(p.y>-.36&&p.y<-.0)c=vec3(.05,.07,.09);if(p.y<-1.02)c=vec3(.05);}else c=p.y>.22?vec3(.72,.55,.44):p.y>-.6?vec3(.66,.32,.18):vec3(.14,.16,.24);
 vec3 r=c*light(p,n);if(m>1.5&&m<2.5)r=mix(r,vec3(1.5,1.45,1.3),lamp(p));if(m>4.5&&m<8.5){vec3 q=reflect(d,n);float k=pow(1.-max(dot(-d,n),0.),3.)*.5+.07;r+=k*(q.y>0.?vec3(.5,.49,.45):vec3(.12));}if(m<1.5){vec3 q=reflect(d,n);float z=(1.75-p.y)/max(q.y,.01);r+=.1*lamp(p+q*z);}
 return mix(r,vec3(.1,.11,.12),1.-exp(-t*.018));}
void main(){vec2 u=gl_FragCoord.xy/R*2.-1.;u.y*=R.y/R.x;float a=length(u)*1.6232;vec3 d;vec2 k=u/max(length(u),1e-4);vec3 l=vec3(k*sin(a),cos(a)),c;
 if(C==0){d=l;c=garage(vec3(0.),d);float e=u.x*u.x*.2+u.y+.47;if(e<0.){float s=smoothstep(0.,-.16,e);c=mix(vec3(.13,.14,.16),vec3(.03),s)+.1*smoothstep(-.02,0.,e);}}
 else{float P=-.2618,s=sin(P),q=cos(P);vec3 f=vec3(0,s,-q),w=vec3(0,q,s),r=vec3(-1,0,0);d=normalize(l.x*r+l.y*w+l.z*f);float t=.03;vec2 h;bool hit=false;vec3 S=shell(vec3(0),d);for(int i=0;i<70;i++){h=inside(d*t);if(h.x<.0015){hit=true;break;}t+=h.x;if(t>S.x)break;}
  if(hit){vec3 p=d*t,n=nor(p,true);c=(h.y<20.5?vec3(.3,.31,.33):h.y<21.5?vec3(.24,.25,.27):vec3(.14))*(.4+.55*max(n.y,0.)+.45*max(dot(n,normalize(vec3(.3,.2,.9))),0.)+.25*abs(n.x));if(h.y<20.5)c*=.94+.06*step(.5,fract(p.x*14.));}
  else{vec3 p=d*S.x;bool win=S.y<1.5?(p.y>-.42&&p.y<.14&&!(abs(p.z+.78)<.06)&&p.z<.12&&p.z>-1.75):S.y<2.5?(p.y>0.&&abs(p.x)<.52&&p.z<-.35&&p.z>-1.5):(p.z<0.?(p.y>-.3&&p.y<.16&&abs(p.x)<.6):p.y>-.4);
   if(win)c=garage(p,d)*.72+.015;else c=(S.y>1.5&&S.y<2.5&&p.y>0.?vec3(.34,.34,.33):vec3(.13,.135,.145))*(.75+.3*d.y);}}
 if(a>1.6232)c*=smoothstep(1.7,1.6232,a);gl_FragColor=vec4(pow(c/(c+.55)*1.35,vec3(.68)),1.);}`;
export function garage(w, h) {
  const canvas = new OffscreenCanvas(w, h), gl = canvas.getContext('webgl', {preserveDrawingBuffer: true}), p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, SHADER]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(p, n); gl.uniform2f(u('R'), w, h); gl.viewport(0, 0, w, h);
  return (cabin, t) => { gl.uniform1i(u('C'), cabin ? 1 : 0); gl.uniform1f(u('T'), t); gl.drawArrays(gl.TRIANGLES, 0, 3); return canvas; };
}
