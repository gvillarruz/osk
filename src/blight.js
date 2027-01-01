// The withering. The First Moth gets so strong that it drinks the life out of the whole valley: grass, flowers, leaves, the stream. Much later, at
// sunrise, all of it comes back. The shaders do the growing and the dying (gone, born and regrow in gfx.js); here are the two clocks they run on,
// the twigs that are left when the leaves have gone, and the dust and the light that hang in the air meanwhile.
import * as THREE from 'three';
import { U, GLSL, canvas } from './gfx.js';
import { V, damp, lerp, smooth, hyp, rng } from './util.js';
import { HTEX } from './terrain.js';
import { BARENESS } from './flora.js';
import { allLamps } from './buildings.js';

// A spray of bare twigs, root at the bottom, for the cards that carried leaves
let TW = null;
export const twigs = () => TW ||= { value: canvas(256, 256, (g, w, h) => {
  const R = rng(61), rr = (a, b) => a + (b - a) * R(); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineCap = 'round';
  const grow = (x, y, a, L, t, n) => { const b = a + rr(-.16, .16), X = x + Math.sin(a) * L * .5, Y = y - Math.cos(a) * L * .5, x2 = X + Math.sin(b) * L * .5, y2 = Y - Math.cos(b) * L * .5; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(X, Y, x2, y2); g.stroke(); if (!n) return; const k = n > 2 ? 3 : 2; for (let i = 0; i < k; i++) grow(x2, y2, b + (i - (k - 1) / 2) * rr(.5, .8) + rr(-.15, .15), L * rr(.62, .82), Math.max(1.7, t * .66), n - 1); if (n > 1) grow(X, Y, a + (R() < .5 ? -1 : 1) * rr(.5, .9), L * .6, Math.max(1.6, t * .55), n - 2); };
  grow(w / 2, h * 1.01, 0, h * .27, 7.5, 4); grow(w / 2, h * 1.01, -.5, h * .24, 5, 3); grow(w / 2, h * 1.01, .55, h * .23, 5, 3);
}, false) };

// How far the lake and the river fall when the valley dries out. The sea stays where it is
export const DROP = 2.5;
const inland = (x, z) => Math.max(smooth(-322, -292, z) * smooth(82, 92, x) * smooth(140, 126, x), smooth(-262, -240, z));
// Drawn as light: what is pulled out of every leaf and blade as it dies, and what comes up out of the ground when it lives again
const MOTE = `attribute vec4 aA; uniform vec2 uC; uniform float uL,uPH,uK; uniform vec4 uPull; varying vec4 vC;
void main(){ vec2 b=(aA.xy-.5-floor(aA.xy-uC/uL))*uL; vec4 m=hT(b); float wood=clamp(m.a,0.,1.),y0=max(m.r,-.4)+.15+aA.w*aA.w*mix(1.1,8.5,wood); float a=gone(b)-aA.z*.9,g=born(b)-aA.z*1.9; vec3 p=vec3(b.x,y0,b.y); float al=0.,s=1.; vec3 c=vec3(1.);
  float h=fract(aA.z*7.31+aA.w*3.7); vec3 hue=h<.45?vec3(.62,1.,.36):h<.68?vec3(1.,.86,.42):h<.84?vec3(1.,.56,.74):vec3(.66,.66,1.);
  if(g>0.){ float u=g/(3.2+2.2*aA.w); if(u<1.){ p.y+=(1.6+5.*aA.w)*(1.-exp(-2.6*u))-.5*u; p.xz+=vec2(sin(uTime*1.3+aA.x*40.),cos(uTime*1.1+aA.y*40.))*.5*u; al=smoothstep(0.,.05,u)*smoothstep(1.,.35,u); c=mix(vec3(1.,.86,.46),hue,.45); s=.8+.9*h; } }
  else if(a>0.){ float u=a/(2.6+1.6*aA.w); if(u<1.){ p.y+=u*u*(9.+16.*aA.w); p.xz+=vec2(sin(u*7.+aA.x*40.),cos(u*6.+aA.y*40.))*1.3*u; float k=smoothstep(.25,1.,u); p=mix(p,uPull.xyz,k*k*uPull.w); al=smoothstep(0.,.08,u)*smoothstep(1.,.82,u); c=mix(hue,vec3(.95,.97,.85),.25); s=.75+.8*h; } }
  vec4 mv=viewMatrix*vec4(p,1.); float d=max(-mv.z,.1); gl_Position=al<=.003||uK<=0.?vec4(2.,2.,2.,1.):projectionMatrix*mv; gl_PointSize=clamp(.115*s*uPH/d,1.2,26.)*smoothstep(.6,2.2,d); vC=vec4(c*min(1.,.25+.115*s*uPH/d/2.6)*1.5,al*uK)*(uClear>.0?exp(-d*uFogDen*.9):1.); }`;
const FLAKE = `attribute vec4 aA; uniform vec3 uGo; uniform float uPH,uAmt,uGold; varying vec4 vC;
void main(){ vec3 L=vec3(46.,20.,46.); vec3 p=aA.xyz*L+uGo*(.6+.8*aA.w)*vec3(1.,1.,1.); p.xz+=vec2(sin(uTime*.9+aA.x*30.),cos(uTime*.7+aA.z*30.))*.8; p=mod(p-cameraPosition+L*.5,L)-L*.5+cameraPosition; vec3 e=abs(p-cameraPosition)/L; float al=(1.-smoothstep(.34,.5,max(max(e.x,e.y),e.z)))*step(aA.w,uAmt)*smoothstep(.0,.5,p.y-max(hT(p.xz).r,uGold>.5?-2.:0.));
  vec4 mv=viewMatrix*vec4(p,1.); float d=max(-mv.z,.1),tw=.55+.45*sin(uTime*(2.+3.*aA.w)+aA.y*60.); gl_Position=al<=.003?vec4(2.,2.,2.,1.):projectionMatrix*mv; gl_PointSize=clamp(mix(.022+.05*aA.w*aA.w,.07+.06*aA.w,uGold)*uPH/d,1.,20.)*smoothstep(.5,1.6,d); vC=mix(vec4((uAmb*.55+uSunCol*.22)*vec3(1.,.95,.9),.62*al),vec4(vec3(1.,.82,.42)*(.7+.9*tw),al),uGold); }`;
const DOT = 'varying vec4 vC; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; ';

export class Blight {
  constructor(g) {
    this.g = g; const R = rng(2207), pts = (n, vert, frag, uniforms, blending) => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R(); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('aA', new THREE.BufferAttribute(a, 4)); const m = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, transparent: true, depthWrite: false, blending, vertexShader: GLSL + HTEX + vert, fragmentShader: DOT + frag })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; g.scene.add(m); return m; };
    this.uC = { value: new THREE.Vector2() }; this.uL = { value: 150 }; this.uK = { value: 1 }; this.pull = { value: new THREE.Vector4(0, 60, 0, 0) };
    this.motes = pts(9000, MOTE, 'float k=exp(-r*r*5.)*.9+smoothstep(.34,.12,r); if(r>1.) discard; gl_FragColor=vec4(vC.rgb*vC.a*k,1.); }', { uC: this.uC, uL: this.uL, uK: this.uK, uPull: this.pull }, THREE.AdditiveBlending);
    this.ash = [0, 1].map(gold => { const u = { uGo: { value: V() }, uAmt: { value: 0 }, uGold: { value: gold } }, m = pts(gold ? 1100 : 1500, FLAKE, gold ? 'if(r>1.) discard; gl_FragColor=vec4(vC.rgb*vC.a*(exp(-r*r*6.)*.8+smoothstep(.3,.1,r)),1.); }' : 'if(r>1.) discard; gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.55,r)); }', u, gold ? THREE.AdditiveBlending : THREE.NormalBlending); return { m, u, want: 0 }; });
    this.ps = (g.gfx.phone ? .6 : 1); this.clear();
  }
  get on() { return U.uBlK.value.x > 0; }
  // Seconds since it began to die, and since it began to live again
  get age() { return U.uBlA.value.z; } set age(v) { U.uBlA.value.z = v; }
  get life() { return U.uBlB.value.z; } set life(v) { U.uBlB.value.z = v; }
  clear() { U.uBlK.value.set(0, 16, 16, 0); U.uBlA.value.set(0, 0, 0, 4); U.uBlB.value.set(0, 0, -1e4, 4); this.a = this.b = null; this.k = 1; this.dark = this.darkT = 0; this.ash?.forEach(q => { q.want = q.u.uAmt.value = 0; q.m.visible = false; }); if (this.motes) this.motes.visible = false; this.pull.value.w = 0; this.relight(); BARENESS.v = 0; this.g.b.flow = 1; this.hush(1); this.g.water && (this.g.water.fall = null); this.goldOn = 0; }
  // Everything gone already
  waste(dark = 1) { this.begin(0, -330, 4, 16); U.uBlA.value.z = 1e3; this.a = null; this.dark = this.darkT = dark; this.ash[0].u.uAmt.value = this.ash[0].want = 1; return this; }
  // It begins to die at a point. T: seconds for each doubling or so; r0: how wide it starts. Steered by hand through .a.t, or left to run
  begin(x, z, T = 4, r0 = 16) { const K = U.uBlK.value; K.set(1, r0, K.z || 16, DROP); U.uBlA.value.set(x, z, 0, T); U.uBlB.value.z = -1e4; this.a = { rate: 1 }; this.g.water.fall = (X, Z) => DROP * inland(X, Z) * smooth(.5, 4, this.gone(X, Z)) * (1 - smooth(1.2, 5, this.born(X, Z))); return this; }
  // One small patch where something is still growing, r metres or so across. wake() lets it go on from there
  patch(x, z, t = 1.5) { U.uBlK.value.z = 1.2; U.uBlB.value.set(x, z, t, 2.2); this.b = { rate: 0 }; return this; }
  wake(rate = 1) { if (!this.b) this.patch(0, 0, 0); this.b.rate = rate; this.darkT = 0; return this; }
  // How far out the edge of the returning life is by now
  get reach() { const B = U.uBlB.value; return U.uBlK.value.z * (Math.exp(Math.max(0, B.z) / B.w) - 1); }
  gone(x, z) { const A = U.uBlA.value; return this.on ? A.z - A.w * Math.log(1 + hyp(x - A.x, z - A.y) / U.uBlK.value.y) : -1e3; }
  born(x, z) { const B = U.uBlB.value; return this.on ? B.z - B.w * Math.log(1 + hyp(x - B.x, z - B.y) / U.uBlK.value.z) : -1e3; }
  // 1 where it is a wasteland, 0 where things grow
  at(x, z) { return this.on ? smooth(.2, 1.8, this.gone(x, z)) * (1 - smooth(.2, 2, this.born(x, z))) : 0; }
  // The creatures of the valley: gone to ground while there is nothing to live on
  hush(v) { const w = this.g.wild; if (!w || this.hv === v) return; this.hv = v; for (const m of [w.hm, ...w.dm, w.wm]) m.visible = v > .5; }
  relight() { for (const q of this.out || []) q.userData.light(true); this.out = null; }
  gold(v) { this.ash[1].want = v; }
  update(dt) {
    const g = this.g; if (!this.on) return; const A = U.uBlA.value, B = U.uBlB.value, c = g.gfx.cam.position, s = g.scn; if (this.a) A.z += dt * this.a.rate; if (this.b) B.z += dt * this.b.rate;
    if (this.b && this.b.rate > 0 && B.z > 19 && !this.stay) { const gold = this.ash[1].u.uAmt.value; if (gold < .01) { this.clear(); return; } this.ash[1].want = 0; }
    const d = g.gfx.cam.getWorldDirection(this.fw ||= V()), l = 1 - this.at(c.x, c.z), L = this.uL.value; this.uC.value.set(c.x + d.x * L * .36, c.z + d.z * L * .36); this.dark = damp(this.dark, this.darkT, 1.2, dt);
    this.motes.visible = A.z < 400 || B.z > 0; this.motes.geometry.setDrawRange(0, 9000 * this.ps | 0);
    const wind = U.uWind.value; for (const [i, q] of this.ash.entries()) { const want = i ? q.want : q.want * (1 - l); q.u.uAmt.value = damp(q.u.uAmt.value, want, i ? .9 : 1.6, dt); q.m.visible = q.u.uAmt.value > .01; if (i) q.u.uGo.value.add(this.tv ||= V()).addScaledVector(this.dn ||= V(.25, -.85, .1), dt); else { q.u.uGo.value.x += dt * (.7 + wind * 1.5); q.u.uGo.value.z += dt * (.3 + wind * .6); q.u.uGo.value.y -= dt * .16; } }
    g.b.flow = 1 - this.at(14, 1);
    // Nothing that lives, no blossom on the wind, no lamp
    s.petU.amt.value *= l; s.flyU.amt.value *= l; g.fx.mu.amt.value *= l * (1 - this.dark); const P = this.at(20, -150); if (P > .3) s.raft.visible = s.koi.visible = false; for (const q of s.peek) if (this.at(q.s.pos.x, q.s.pos.z) > .2) q.s.root.visible = false; this.hush(this.at(g.pl.pos.x, g.pl.pos.z) > .3 || l < .7 ? 0 : 1); BARENESS.v = 1 - l;
    if (!this.out && this.dark > .5) { this.out = allLamps.filter(q => q.userData.lit); for (const q of this.out) q.userData.light(false); } else if (this.out && this.dark < .5) this.relight(); const lk = 1 - this.dark; if (lk < 1) { s.glowU.value *= lk; s.haloU.op.value *= lk; g.b.lampMat.emissiveIntensity *= lk; g.b.winMat.emissiveIntensity = Math.min(g.b.winMat.emissiveIntensity, lerp(.0, 1.2, lk)); }
  }
}
