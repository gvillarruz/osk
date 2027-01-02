// Morrow with someone at the reins. Her body is solid from nose to tail, she steers like something long and heavy that loves water, and once
// she is going fast enough she stops swimming through it and starts skipping across the top.
import * as THREE from 'three';
import { U, GLSL, toon, mesh, glowSprite, merge, place, cyl, ball } from './gfx.js';
import { V, clamp, lerp, damp, dampAng, angDiff, smooth, hyp, TAU } from './util.js';
import { fwd } from './player.js';
import { heightAt } from './terrain.js';
import { NK } from './creatures.js';
import { SH, SEATS, shW, shLip, screen, passengerGrip } from './cabin.js';
import { RIPPLE } from './ripple.js';
// The driver's seat, in Morrow's own space
export const PERCH = SEATS[0];
const T1 = V(), T2 = V(), QI = new THREE.Quaternion(), DR = 1.35, BEND = 6, TAIL = 12;
// How deep she sits in the water
export const DRAFT = DR * NK;
// How far back along her the tail starts to bend, and by how much: the same curve the skin shader uses
export const neckK = z => Math.pow(Math.max(-4.4 - z, 0) / 3.2, 1.4);
export const tailK = z => Math.pow(Math.max(z - BEND, 0) / TAIL, 1.35);
// ---- Something to bump into ---------------------------------------------------------------------------
const SHAPE = [[-8.5, 1.45, 1.05, .6, 0, 2.2], [-7.4, 2.15, 1.85, 1.15, 0, 2.68], [-6.3, 2.21, 1.93, 1.24, 0, 2.8], [7.7, 2.33, 2.1, 1.68, 1.15, 3.15], [8.9, 1.96, 1.72, 1.33, .92, 3.18], [10, 1.54, 1.32, 1, .72, 3.31], [11, 1.18, 1, .76, .61, 3.62], [12, .87, .72, .56, .46, 3.8], [13, .63, .52, .42, .4, 3.78], [14, .47, .38, .36, .32, 3.85], [15.1, .38, .32, .3, .26, 3.48], [16.2, .3, .26, .24, .2, 3], [17.3, .24, .2, .18, 0, 2.6]];
export class NewtBody {
  constructor(phys, ferry) {
    this.f = ferry; this.on = false; this.c = []; const add = (z, r, y0, y1, o = {}) => { const c = phys.add({ ...(o.hz ? { t: 'b', hx: r * NK, hz: o.hz * NK, c: 1, s: 0 } : { t: 'c', r: r * NK }), dyn: true, x: 0, y: -999, z: 0, hy: .5, surf: 'wood', newt: true, cam: true }); c.on = false; this.c.push({ c, z, y0, y1, ox: o.ox || 0, leg: o.leg, at: o.at }); };
    // Measured from the body as drawn: half her width at five heights, and the line of her back, one row per station
    for (const [z, w1, w2, w3, w4, top] of SHAPE) { add(z, w1, -4, 1.85); add(z, w2, 1.6, Math.min(2.32, top)); if (top > 2.4) add(z, w3 * .82, 2.2, Math.min(top, 2.86)); if (top > 2.95) add(z, w4 * .8, 2.6, top - .06); }
    // Her back and the cockpit in it, slice by slice, from the same curves her skin is drawn with
    for (let i = 0; i < 14; i++) { const z = -5.3 + i * .94, hz = .49, W = ferry.wide(z), pit = z > SH.zF - .5 && z < SH.zB, lip = shLip(z), back = ferry.back(z), rim = shW(clamp(z, SH.zF, SH.zB)) + .2; add(z, W, -4, 1.95, { hz }); add(z, pit ? lerp(W, rim, .42) : W * .80, 1.8, 2.52, { hz }); add(z, pit ? rim : W * .52, 1.8, pit ? lip : back - .12, { hz }); if (pit) continue; if (z > SH.zB + .3) add(z, .12, back - .3, back + .55, { hz }); }
    // The windscreen, and the backs of the two seats
    for (let k = -3; k <= 3; k++) { const p = screen(k / 3 * .8, .5, ferry.back); add(p.z, .42, p.y - .9, p.y + .75 * Math.cos(k / 3 * 1.2), { ox: p.x }); } for (const q of SEATS) add(q.z + .62, .80, q.y - .7, q.y + .85, { hz: .22 });
    ferry.legs.forEach((l, i) => { const q = i % 2 ? 1 : -1; add(0, .62, -.9, .5, { leg: l, at: V(q * .75, -.35, -.25) }); add(0, .5, -.7, .3, { leg: l, at: V(q * 1.6, -.75, -.75) }); });
  }
  // `ride`: someone is steering, so the camera is allowed to look past her
  set(on, ride) {
    const R = this.f.root, B = this.f.uBe.value, K = this.f.uNk.value, cy = Math.cos(R.rotation.y), sy = Math.sin(R.rotation.y), fresh = !this.on; this.on = on; for (const s of this.c) { s.c.on = on; s.c.cam = !ride; } if (!on) return; R.updateMatrixWorld(true);
    for (const s of this.c) { const k = tailK(s.z), w = s.leg ? T1.copy(s.at).applyMatrix4(s.leg.matrixWorld) : T1.set(B.x * k + s.ox + K.x * neckK(s.z), B.y * k + K.y * neckK(s.z), s.z).applyMatrix4(R.matrixWorld), c = s.c, top = w.y + s.y1 * NK, bot = w.y + s.y0 * NK, y = (top + bot) / 2; if (fresh || c.y < -900) c.dx = c.dy = c.dz = 0; else { c.dx = w.x - c.x; c.dz = w.z - c.z; c.dy = y - c.y; if (Math.abs(c.dx) + Math.abs(c.dy) + Math.abs(c.dz) > .8) c.dx = c.dy = c.dz = 0; } c.x = w.x; c.z = w.z; c.y = y; c.hy = (top - bot) / 2; if (c.t === 'b') { c.c = cy; c.s = sy; c.yaw = R.rotation.y; } }
  }
}
// ---- What she does to the water ------------------------------------------------------------------------
const lit = 'vec3 lt=min(uAmb*.95+uSunCol*.42+.10,vec3(1.25));';
// Two lines of foam that open out behind her
class Wake {
  constructor(scene) {
    const N = this.N = 64, g = new THREE.BufferGeometry(); this.P = new Float32Array(N * 4 * 3); this.A = new Float32Array(N * 4 * 3); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.A, 3)); const ix = []; for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) { const a = (s * N + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 a;varying vec3 v;varying vec2 w;void main(){v=a;w=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GLSL + RIPPLE + 'varying vec3 v;varying vec2 w;void main(){float e=1.-abs(v.x*2.-1.);float a=foamAt(w*.115,clamp(v.y*(.26+.52*e),0.,.80))*smoothstep(0.,.35,e)*min(1.,v.y*2.6);if(a<.01)discard;' + lit + 'float lm=texture2D(uLace,w*.31).b;gl_FragColor=vec4(lt*mix(vec3(.66,.78,.86),vec3(1.03),smoothstep(.2,.6,lm)),a*.74);}' })); this.m.frustumCulled = false; this.m.renderOrder = 5; this.m.visible = false; scene.add(this.m); this.h = []; this.on = 0;
  }
  clear() { this.h.length = 0; this.m.visible = false; }
  // p: her shoulders, r: to her right, k: how hard she is pushing water (0 while she's in the air)
  update(dt, p, r, k, level) {
    const h = this.h; for (const q of h) q.t += dt; while (h.length && h.at(-1).t > 3.6) h.pop(); const f = h[0]; if (!f || hyp(f.x - p.x, f.z - p.z) > .5) { if (k > .02 || f && f.k > .02) h.unshift({ x: p.x, z: p.z, rx: r.x, rz: r.z, t: 0, k }); if (h.length > this.N) h.pop(); } else { f.x = p.x; f.z = p.z; f.rx = r.x; f.rz = r.z; f.t = 0; f.k = k; }
    this.m.visible = h.length > 1; if (!this.m.visible) return; const N = this.N, P = this.P, A = this.A; for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const q = h[Math.min(i, h.length - 1)], j = (s * N + i) * 2, sg = s ? 1 : -1, o = .72 + q.t * 1.35 * (.5 + q.k * .5), w = .24 + q.t * .52, a = (i < h.length ? q.k : 0) * (1 - q.t / 3.6); for (let e = 0; e < 2; e++) { const d = sg * (o + (e ? w : -w * .55)); P[(j + e) * 3] = q.x + q.rx * d; P[(j + e) * 3 + 1] = level.lv(q.x + q.rx * d, q.z + q.rz * d) + .045; P[(j + e) * 3 + 2] = q.z + q.rz * d; A[(j + e) * 3] = e; A[(j + e) * 3 + 1] = a; A[(j + e) * 3 + 2] = q.t; } } this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.a.needsUpdate = true;
  }
}
// Sheets of water thrown up in a crown where she hits it
class Crowns {
  constructor(scene) {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(.62 + t * .30 + t * t * .42, t)); } const g = new THREE.LatheGeometry(pts, 72); this.i = 0;
    this.m = Array.from({ length: 5 }, () => { const u = { ...U, k: { value: 1 }, sd: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: GLSL + 'uniform float k,sd;varying vec2 v;varying vec3 n;void main(){v=uv;float a=uv.x*6.2832;float j=.62+.55*vn(vec2(cos(a),sin(a))*3.2+sd)+.22*vn(vec2(cos(a),sin(a))*9.+sd);vec3 p=position;p.y*=1.15;p.xz*=1.+.16*(j-.8)*uv.y;p.xz+=normalize(p.xz)*.10*sin(a*11.+sd)*uv.y;n=normalize((modelMatrix*vec4(normal,0.)).xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: GLSL + RIPPLE + `uniform float k,sd;varying vec2 v;varying vec3 n;void main(){ float a=v.x*6.2832,y=v.y; vec2 c=vec2(cos(a),sin(a)); float tn=vn(c*2.6+sd)*.6+vn(c*8.+sd)*.4,h=y/(.30+.95*tn); if(h>1.) discard; float fin=smoothstep(.45,.75,vn(vec2(a*7.+sd,2.))*.6+vn(vec2(a*19.-sd,5.))*.4+.42*(1.-h)-k*.25); vec2 q=vec2(v.x*3.,y*.34-k*.42)+sd*.37; float cov=mix(.30,.80,smoothstep(.15,.95,h))*fin*(1.-k*.72); float fo=foamAt(q,cov); vec3 lt=min(uAmb*.95+uSunCol*.42+.10,vec3(1.25)); float sheet=(1.-smoothstep(.10,.75,h))*fin*.34*(1.-k)*(.5+.8*texture2D(uLace,q*.8).b); float al=max(fo*.86,sheet)*(1.-smoothstep(.62,1.,k))*smoothstep(1.,.86,h); if(al<.015) discard; float lum=texture2D(uLace,q*2.3).b; vec3 cc=mix(vec3(.16,.44,.50)*lt,mix(vec3(.62,.74,.84),vec3(1.04),smoothstep(.2,.6,lum))*lt,smoothstep(.0,.55,fo)); gl_FragColor=vec4(cc,al); }` })); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; m.userData = { t: 9, d: 1, u }; scene.add(m); return m; });
  }
  add(p, yaw, w, l, h, d = .85) { const m = this.m[this.i = (this.i + 1) % this.m.length]; m.position.copy(p); m.rotation.y = yaw; m.visible = true; Object.assign(m.userData, { t: 0, d, w, l, h }); m.userData.u.sd.value = Math.random() * 40; }
  update(dt) { for (const m of this.m) { const q = m.userData; if (!m.visible) continue; q.t += dt; const k = q.t / q.d; if (k >= 1) { m.visible = false; continue; } q.u.k.value = k; const o = .55 + .75 * (1 - (1 - k) ** 2), up = Math.sin(Math.min(1, k * 1.18 + .10) * Math.PI) ** .8; m.scale.set(q.w * o, Math.max(.02, q.h * up), q.l * o); } }
}
// Leather reins from her hands, through the rings on the two horns in front of her and out under the windscreen, to the ring behind each gill
class Reins {
  constructor(ferry) { this.f = ferry; this.point = V(); const N = this.N = 25, M = this.M = 6; this.s = [-1, 1].map(() => { const g = new THREE.BufferGeometry(), P = new Float32Array((N + 1) * M * 3), n = new Float32Array((N + 1) * M * 3), c = new Float32Array((N + 1) * M * 3), ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) { const o = (i * M + j) * 3, d = i % 5 === 0 ? 1.4 : 1; c[o] = .42 * d; c[o + 1] = .16 * d; c[o + 2] = .08 * d; if (i < N) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); } } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, toon({ key: 'rein', vc: true, rim: .6 })); m.frustumCulled = false; m.castShadow = false; ferry.root.add(m); m.visible = false; return m; }); }
  show(v) { for (const m of this.s) m.visible = v; }
  // hands: where each hand is in Morrow's own space
  set(hands, slack) { const f = this.f, N = this.N, M = this.M; this.s.forEach((m, k) => { const s = k ? 1 : -1, a = hands[k], e = T2.set(s * 1.55, .95, .55).applyMatrix4(f.head.matrix), b = f.horn[k], y = screen(s * .25, .10, f.back, V()), P = m.geometry.attributes.position.array, Nn = m.geometry.attributes.normal.array; for (let i = 0; i <= N; i++) { const u = i / N, p = u < .28 ? this.point.lerpVectors(a, b, u / .28) : u < .52 ? this.point.lerpVectors(b, y, (u - .28) / .24) : this.point.lerpVectors(y, e, (u - .52) / .48); if (u < .28) p.y -= Math.sin(u / .28 * Math.PI) * (.06 + slack[k] * .16); else if (u > .52) p.y -= Math.sin((u - .52) / .48 * Math.PI) * (.06 + slack[k] * .22); for (let j = 0; j < M; j++) { const q = j / M * TAU, x = Math.cos(q), y_ = Math.sin(q), o = (i * M + j) * 3; P[o] = p.x + x * .034; P[o + 1] = p.y + y_ * .034; P[o + 2] = p.z; Nn[o] = x; Nn[o + 1] = y_; Nn[o + 2] = 0; } } m.geometry.attributes.position.needsUpdate = m.geometry.attributes.normal.needsUpdate = true; }); }
}
// ---- Swimming ------------------------------------------------------------------------------------------
export class Newt {
  constructor(g) { this.g = g; this.f = g.ferry; this.r = g.ferry.root; this.body = new NewtBody(g.phys, g.ferry); this.wake = new Wake(g.scene); this.crowns = new Crowns(g.scene); this.reins = new Reins(g.ferry); this.st = {}; this.off(); }
  // 'off': a scene moves her. 'swim': she looks after herself. 'ride': Tansy steers
  off() { this.mode = 'off'; this.sp = this.yr = this.y = this.vy = this.pitch = this.roll = this.coil = this.skim = this.chain = this.wet = 0; this.air = false; this.bx = this.by = this.bvx = this.bvy = this.slip = this.roll2 = 0; this.h = []; this.auto = null; this.run = null; this.L = this.pL = null; this.va = 0; this.wing = 1; this.gl = 0; this.open = false; this.f.uBe.value.set(0, 0, 0); this.wake.clear(); this.reins.show(false); this.r.rotation.x = 0; this.best = 0; this.sx = 0; this.ext = 0; this.two = null;
    // A review jump can interrupt the lantern exchange halfway through.
    this.free = false;
    this.rb = null;
    this.tn = this.crouch = this.jl = this.reach = this.landT = 0;
    this.lookBack = this.glance = this.shoulders = 0;
    this.f.hookStem.scale.y = 1;
    this.f.hookStem.quaternion.identity();
  }
  begin(mode, sp = 0) { const r = this.r; this.off(); this.mode = mode; this.x = r.position.x; this.z = r.position.z; this.yaw = r.rotation.y; this.sp = sp; this.dip = r.position.y - (this.g.water.level - DRAFT); this.g.ferrySt = this.st = { speed: sp }; const d = fwd(this.yaw); for (let i = 0; i < 40; i++) this.h.push({ x: this.x - d.x * (BEND * NK + i * .25), y: DRAFT, z: this.z - d.z * (BEND * NK + i * .25) }); return this; }
  get focus() { const d = fwd(this.yaw); return (this.fc ||= V()).set(this.x + d.x * 1.1, (this.L ?? this.g.water.level) + this.y * .62, this.z + d.z * 1.1); }
  local(x, y, z, o = V()) { return o.set(x, y, z).applyMatrix4(this.r.matrixWorld); }
  splash(z, w, l, h, n) { w *= .44; l *= .44; h *= .60; const g = this.g, p = this.local(0, 0, z); p.y = g.water.lv(p.x, p.z); this.crowns.add(p.clone(), this.yaw, w, l, h); const a = U.uAmb.value, c = [Math.min(1, a.r + .42), Math.min(1, a.g + .47), Math.min(1.1, a.b + .52), .92]; for (let i = 0; i < n; i++) { const q = Math.random() * TAU, sx = Math.cos(q), sz = Math.sin(q), d = fwd(this.yaw), lx = sx * w * .8, lz = sz * l * .8, up = 2.4 + Math.random() * h * 2.6, out = 1.6 + Math.random() * 3; g.fx.add(V(p.x + lx * -d.z + lz * -d.x, p.y + .1, p.z + lx * d.x + lz * -d.z), V((sx * -d.z - sz * d.x) * out + d.x * this.sp * .35, up, (sx * d.x - sz * d.z) * out + d.z * this.sp * .35), .7 + Math.random() * .6, .07 + Math.random() * .16, c, -11, .35); } for (const s of [-1, 1]) g.fx.ring(this.local(s * w * 1.6, 0, z), 2.1 + h, 1.7); }
  leap(k = 1) { const g = this.g; if (this.sp < 5) this.sp += 2.6; this.vy = lerp(4.5, 7.3, smooth(2, 14, this.sp)) * k; this.air = true; this.wet = 0; this.y = Math.max(this.y, -.1); this.splash(-5.5, 2.7, 3.4, 1.7, 26); g.audio.s('newtup', { v: this.vol }); this.st.joy = 1; this.joyT = 1.6; }
  // Thrown off the top of a wave, whatever she was doing
  launch(v) { const g = this.g; this.vy = v; this.air = true; this.skim = this.coil = this.wet = 0; this.y = Math.max(this.y, 0); this.splash(-5.5, 3, 4, 2.2, 40); g.audio.s('newtup', { v: this.vol }); g.audio.s('bigsplash', { v: .5 }); this.st.joy = 1; this.joyT = 2.4; }
  get vol() { return this.mode === 'ride' ? 1 : clamp(1.2 - hyp(this.x - this.g.pl.target.x, this.z - this.g.pl.target.z) / 70, .05, .8); }
  // c: { x: turn, y: forward, run, jump (held), hit (pressed now) }
  step(dt, c) {
    const g = this.g, W = g.water, sea = !!W.sea, L = this.L = W.lv(this.x, this.z), dL = this.pL == null || Math.abs(L - this.pL) > 4 ? 0 : L - this.pL, st = this.st, ride = this.mode === 'ride'; this.pL = L; if (sea) { this.y -= dL * (this.skim > 0 ? 0 : 1); this.vL = damp(this.vL || 0, dL / Math.max(dt, .001), 14, dt); } else this.vL = 0; this.buf = c.hit ? .26 : Math.max(0, (this.buf || 0) - dt); this.dip = damp(this.dip || 0, 0, 1.6, dt);
    // Speed: slow to gather, slow to lose
    if (!this.air) { const want = c.v != null ? c.v : c.y > .1 ? c.y * (c.run ? 17.5 : 10.5) : c.y < -.1 ? -2.4 : 0; this.sp = damp(this.sp, want, want > this.sp ? (c.run ? 1.15 : 1.7) : c.y < -.1 ? 2.6 : this.sp > want + 4 ? .5 : .8, dt); } else this.sp = damp(this.sp, Math.max(this.sp, 7), .1, dt);
    if (!this.air) { this.wing = 1; this.open = false; } this.gl = damp(this.gl, this.open ? 1 : 0, this.open ? 9 : 5, dt);
    // In the air she sails: a nudge hardly moves her, a long lean brings her round in a slow curve, and let go she settles straight again
    const led = c.auto || this.run; { const ax = Math.abs(c.x), want = led ? c.x : Math.sign(c.x) * Math.pow(clamp((ax - .06) / .94), 1.6); this.sx = this.air ? damp(this.sx, want, led ? 5 : Math.abs(want) > Math.abs(this.sx) ? 1.9 : 4.5, dt) : damp(this.sx, 0, 6, dt); }
    const turn = this.air ? -this.sx * (led ? 1.5 : lerp(.78, .62, this.gl)) : -c.x * lerp(1.0, 2.15, smooth(0, 6, Math.abs(this.sp))) * (c.k || (c.run ? .86 : 1)) * (this.sp < -.3 ? -1 : 1); this.yr = c.yr != null ? damp(this.yr, c.yr, this.air ? 9 : 15, dt) : damp(this.yr, turn, this.air ? 3.2 : Math.abs(turn) > Math.abs(this.yr) ? 7.4 : 5.6, dt); this.yaw += this.yr * dt; // Thrown into a fast turn she slides a little sideways before her tail bites
    this.slip = damp(this.slip, this.air ? this.slip : clamp(this.yr * .17, -.34, .34) * smooth(6, 15, this.sp) * (this.run ? .22 : 1), 5, dt); const carve = Math.abs(this.yr) * smooth(5, 12, this.sp);
    // Up and out
    if (this.skim > 0) { this.skim -= dt; const u = 1 - this.skim / .17; this.y = -.24 * Math.sin(Math.min(1, u) * Math.PI); this.vy = 0; if (this.skim <= 0) { const nice = this.buf > 0; this.chain++; this.best = Math.max(this.best, this.chain); this.vy = clamp(this.imp * .82 + 1.35, 4.6, 7.9) * (nice ? 1.16 : 1); this.sp = Math.min(this.sp + (nice ? 2.2 : 1.1), sea ? 28 : 24); this.air = true; this.y = 0; g.audio.s('skip', { n: this.chain, v: this.vol }); st.joy = 1; this.joyT = 1.8; if (nice && ride) g.fx.burst(this.local(0, 2.4, -8), 26, [1.9, 1.4, .5], 6, .14); this.onSkip?.(this.chain, nice); this.buf = 0; } }
    else if (this.air) {
      // Hold on in the air and her fins open: she stops falling and starts to glide, for as long as they'll hold her
      const was = this.open; this.open = !!c.jump && this.wing > 0 && (this.vy < 2 || this.open) && this.y > .5; if (this.open) { if (!was) { g.audio.s('fins', { v: this.vol }); st.flap = 1; for (const s of [-1, 1]) g.fx.burst(this.local(s * 6, 2.6, 0), 10, [.7, 1.2, 1.4], 3, .10); this.onOpen?.(); } this.wing -= dt / 1.55; this.vy = this.vy > 0 ? this.vy - 6.2 * dt : damp(this.vy, -2.5, 5, dt); this.sp = damp(this.sp, Math.max(this.sp, 23), .8, dt); const L_ = this.gl; if (Math.random() < dt * 46 * L_) { const s = Math.random() < .5 ? -1 : 1, p = this.local(s * (4 + Math.random() * 6), 2.7, 2 + Math.random() * 4); g.fx.add(p, V(0, -.4, 0), .8, .05 + Math.random() * .07, [.85, 1.05, 1.15, .8], -1.4, .3); } } else this.vy -= (c.jump && this.vy > 0 ? 9 : 11.2) * dt;
      this.y += this.vy * dt; if (this.y <= 0 && this.vy - this.vL < 0) { this.imp = clamp(this.vL - this.vy, .5, 13); this.y = 0; const big = smooth(3, 8, this.imp); this.splash(-4.6, 3.3 + big, 5.4 + big * 1.5, 1.6 + big * 1.9, 34 + big * 34 | 0); g.audio.s('bigsplash', { v: (.45 + .55 * big) * this.vol }); if (ride) g.cam.kick = .12 + big * .16; this.f.squash = .7 + big * .6; if ((this.buf > 0 || !this.run && (c.run || c.jump)) && this.sp > 8) this.skim = .17; else { this.air = false; this.vy = -this.imp * .62; if (this.chain > 1) this.onDone?.(this.chain); this.chain = 0; } }
    } else {
      this.vy += (-this.y * (sea ? 34 : 15) - this.vy * (sea ? 6.4 : 3.4)) * dt; this.y += this.vy * dt; this.wet += dt; if (sea) { this.y = Math.max(this.y, -1.1); if (this.y > .62 && this.wet > .35 && this.sp > 9) { this.air = true; this.wet = 0; this.vy = clamp(this.vL + this.vy + 2.2, 1.5, 6); this.splash(-5.5, 2.6, 3.4, 1.2, 18); g.audio.s('newtup', { v: this.vol * .6 }); } } if (this.coil > 0) { this.coil -= dt; this.vy -= 9 * dt; if (this.coil <= 0) { this.coil = 0; this.leap(1); } } else if (this.buf > 0 && this.wet > .3) { this.buf = 0; this.coil = .10; } else if (!this.run && c.run && this.sp > 12.4 && this.wet > .75) { this.coil = .15; }
      if (this.wet > 1.2 && this.chain) this.chain = 0;
    }
    const d = fwd(this.yaw), dm = fwd(this.yaw - this.slip); this.x += dm.x * this.sp * dt; this.z += dm.z * this.sp * dt; this.keep(dt);
    // How she holds herself
    const under = !this.air && !this.skim, pt = c.pt != null ? c.pt : this.air ? clamp(Math.atan2(this.vy, Math.max(6, this.sp)) * .92, -.62, .52) : this.skim > 0 ? .10 : this.coil > 0 ? -.14 : clamp(this.sp * .0045 + this.vy * .05 + (sea ? Math.atan2(this.vL, Math.max(8, this.sp)) * .85 : 0), -.42, .42) + Math.sin(g.t * 1.1) * .008; this.pitch = damp(this.pitch, pt, this.air ? 5.5 : this.skim > 0 ? 18 : 6, dt); this.roll2 = damp(this.roll2, this.air ? clamp(this.yr * lerp(.42, .56, this.gl), -.42, .42) : 0, this.air ? 3 : 6, dt); this.roll = damp(this.roll, clamp(this.yr * (.05 + Math.abs(this.sp) * .021), -.54, .54) + (sea && !this.air ? clamp(Math.atan2(W.lv(this.x - d.z * 1.5, this.z + d.x * 1.5) - W.lv(this.x + d.z * 1.5, this.z - d.x * 1.5), 3.0) * .9, -.5, .5) : 0), sea ? 5.5 : 5, dt); const wag = Math.sin(this.f.swim.value * 1.0 + .6) * smooth(1, 10, Math.abs(this.sp)) * (this.air ? .035 : .055);
    this.r.position.set(this.x, L - DRAFT + this.y + this.dip + (under ? Math.sin(g.t * 1.25) * .04 : 0), this.z); this.r.rotation.set(this.pitch, this.yaw + wag + clamp(this.yr * .06, -.12, .12), this.roll + this.roll2 + wag * .7 + Math.sin(g.t * .8) * .012); this.auto?.boarding?.(dt); this.r.updateMatrixWorld(true);
    // The tail goes where the rest of her has been: it follows the same water, or the same arc through the air
    const h = this.h, b = this.local(0, DR, BEND, T1); if (!h.length || hyp(h[0].x - b.x, h[0].z - b.z) + Math.abs(h[0].y + (sea ? W.lv(h[0].x, h[0].z) - DRAFT : 0) - b.y) > .25) { h.unshift({ x: b.x, y: b.y - (sea ? W.lv(b.x, b.z) : L) + DRAFT, z: b.z }); if (h.length > 64) h.pop(); }
    let D = 0, p = b, tx = 0, ty = 0; for (let i = 0; i < h.length; i++) { const q = h[i], qy = q.y + (sea ? W.lv(q.x, q.z) : L) - DRAFT, l = Math.hypot(q.x - p.x, qy - p.y, q.z - p.z); if (D + l >= TAIL * NK || i === h.length - 1) { const u = l > .001 ? Math.min(1, (TAIL * NK - D) / l) : 1, v = T2.set(lerp(p.x, q.x, u), lerp(p.y, qy, u), lerp(p.z, q.z, u)).sub(this.r.position).applyQuaternion(QI.copy(this.r.quaternion).invert()).multiplyScalar(1 / NK); const back = Math.max(4, v.z - BEND) / TAIL; tx = v.x / back; ty = (v.y - DR) / back; break; } D += l; p = { x: q.x, y: qy, z: q.z }; }
    const fl = smooth(.6, 5, Math.abs(this.sp)); { const n = Math.max(1, Math.ceil(dt / .012)), e = dt / n, gx = clamp(tx * 1.12, -8.5, 8.5) * fl - this.yr * 2.6 * (1 - fl), gy = clamp(ty * 1.1, -4.6, 5.2) * fl; for (let i = 0; i < n; i++) { this.bvx += ((gx - this.bx) * 95 - this.bvx * 11.5) * e; this.bx += this.bvx * e; this.bvy += ((gy - this.by) * 85 - this.bvy * 10) * e; this.by += this.bvy * e; } this.bx = clamp(this.bx, -9, 9); this.by = clamp(this.by, -5, 5.6); } this.f.uBe.value.set(this.bx, this.by, lerp(.16, .72, smooth(2, 15, this.sp)) * (this.air ? .7 : 1));
    // Everything the model needs to know
    st.passenger = !!this.two;
    this.joyT = Math.max(0, (this.joyT || 0) - dt); for (const q of h) q.y = damp(q.y, DRAFT, lerp(3.2, .25, smooth(3, 11, Math.abs(this.sp))), dt); st.shut = this.joyT > 0 && !this.air && !this.skim && this.sp < 9 && !this.run ? 1 : 0; st.speed = Math.abs(this.sp); st.air = this.air ? 1 : 0; st.vy = this.vy; st.wing = this.air ? Math.max(this.gl, this.open ? 1 : this.y > .8 ? .16 : 0) : 0; st.bank = this.yr; st.turn = clamp(this.yr * .46 - wag * 1.6, -.72, .72); st.nod = this.air ? clamp(this.vy * .055, -.38, .34) : this.skim > 0 ? .22 : this.coil > 0 ? -.3 : 0; st.tilt = clamp(this.yr * .10, -.2, .2) - this.roll2 * .35; st.nx = clamp(-this.yr * .62, -1.05, 1.05) - wag * 6; st.ny = this.air ? clamp(this.vy * .10, -.6, .6) : this.coil > 0 ? -.5 : 0; st.lash = clamp(carve * .8 + (this.coil > 0 || this.skim > 0 ? 1 : 0)); if (this.joyT <= 0) st.joy = ride ? clamp(this.sp / 26) : 0;
    this.wake.update(dt, this.local(0, 0, -5.2, V()), { x: -d.z, z: d.x }, under || this.skim > 0 ? smooth(1.2, 9, Math.abs(this.sp)) : 0, W); if (under && this.sp > 3 && Math.random() < dt * this.sp * 1.5) { const s = Math.random() < .5 ? -1 : 1; g.fx.splash(this.local(s * 2.3, DR, -6.5 + Math.random() * 3), 3); }
    if (under && carve > .75 && Math.random() < dt * 34) { const s = Math.sign(this.yr), p = this.local(s * 2.5, DR, 1 + Math.random() * 8), a = U.uAmb.value; p.y = W.lv(p.x, p.z) + .1; for (let i = 0; i < 4; i++) g.fx.add(p.clone(), V(-d.z * s * (2 + Math.random() * 4) + d.x * this.sp * .5, 2.2 + Math.random() * 3.2 * carve, d.x * s * (2 + Math.random() * 4) + d.z * this.sp * .5), .6 + Math.random() * .4, .06 + Math.random() * .12, [Math.min(1, a.r + .42), Math.min(1, a.g + .47), Math.min(1.1, a.b + .52), .9], -11, .35); }
    // Strokes you can hear, and drips when she's out
    if (under && this.sp > 1.5 && (this.sT = (this.sT || 0) - dt * (.5 + this.sp * .09)) < 0) { this.sT = 1; g.audio.s('stroke', { v: this.vol * clamp(this.sp / 9, .25, .8) }); } if (this.air && Math.random() < dt * 40) { const p = this.local((Math.random() - .5) * 4, .1, -7 + Math.random() * 14); g.fx.add(p, V(d.x * this.sp * .6, this.vy * .4, d.z * this.sp * .6), .6, .05 + Math.random() * .07, [.8, .9, 1, .8], -10, .3); }
    this.f.lv = L; U.uLamp.value.set(this.local(0, 2.6, -7).x, L + 2.2 + this.y, T1.set(0, 2.6, -7).applyMatrix4(this.r.matrixWorld).z, lerp(.9, .2, clamp(((g.sky.cur?.sunI ?? 0) - .9) / 1.4)));
  }
  // Banks, trunks, posts and piers: she noses along them instead of through them
  keep(dt) {
    const g = this.g, L = this.L ?? g.water.level, d = fwd(this.yaw), top = L - DRAFT + this.y; let hit = 0; for (const [z, R, turn, zl] of [[-8.4, 2.0, 1], [-4.5, 2.5, .5], [1, 2.5, 0], [6, 2.1, -.4], [11, 1.4, -.5]].map(q => [q[0] * NK, q[1] * NK, q[2], q[0]])) {
      const k = tailK(zl) * NK, x0 = this.x - d.x * z - d.z * this.bx * k, z0 = this.z - d.z * z + d.x * this.bx * k; let nx = 0, nz = 0, pen = 0; const lim = Math.min(L, g.water.level + .4) - .62, e = .8; let ht = Math.max(heightAt(x0, z0), heightAt(x0 + d.x * R * turn, z0 + d.z * R * turn)), px = x0, pz = z0; /* her sides and feet want water too */ if (!this.run && zl < 2) for (const s of [-1.35, 1.35]) { const X = x0 - d.z * s, Z = z0 + d.x * s, h = heightAt(X, Z) - .30; if (h > ht) { ht = h; px = X; pz = Z; } } if (ht > lim) { const gx = heightAt(px + e, pz) - heightAt(px - e, pz), gz = heightAt(px, pz + e) - heightAt(px, pz - e), l = hyp(gx, gz) || 1; nx = -gx / l; nz = -gz / l; pen = Math.min(1.6, (ht - lim) / Math.max(.12, l / (2 * e))); }
      const push = (nx, nz, pen, hard) => { const w = zl > 5 ? .35 : 1; this.x += nx * pen * w; this.z += nz * pen * w; const into = -(d.x * nx + d.z * nz) * (z > 0 ? 0 : 1); if (into > 0) { const s = Math.sign(d.x * nz - d.z * nx) || 1; this.yaw -= s * Math.min(1, into * 1.4) * dt * 1.5 * (turn > 0 ? 1 : 0); this.yr *= 1 - Math.min(.5, dt * 3); if (hard && into > .5 && this.sp > 5) hit = Math.max(hit, into * this.sp); this.sp *= 1 - Math.min(.9, dt * 3 * into); } };
      if (pen > 0) push(nx, nz, Math.min(pen, 14 * dt + .02), true); for (const c of g.phys.near(x0, z0, R + .4)) { if (c.newt || c.osk || c.npc || c.ghost || c.bounce && !c.firm || c.soft || c.pad || c.t === 'c' && c.r < .1 || this.run?.free > .1) continue; if (c.y + c.hy < Math.max(L - 1, top + .3) || c.y - c.hy > top + PERCH.y * NK + .75) continue; const s = g.phys.sd(c, x0, z0), p = R - s.d; if (p > 0) push(s.nx, s.nz, Math.min(p, 16 * dt + .02), true); }
    }
    this.hT = Math.max(0, (this.hT || 0) - dt); if (hit > 5 && !this.hT) { this.hT = 1.2; g.audio.s('land'); g.audio.s('splash'); g.cam.kick = .12; this.chain = 0; this.run?.bump?.('bank', 0); }
  }
  // Left to herself she does slow laps, and now and then leaps for the fun of it
  think(dt, path) {
    const g = this.g, P = this.auto; if (!P) return { x: 0, y: 0 }; const t = P.at(this, dt), dx = t.x - this.x, dz = t.z - this.z, D = hyp(dx, dz), a = angDiff(this.yaw, Math.atan2(-dx, -dz)); const c = { auto: 1, x: clamp(-a * 1.6, -1, 1), y: P.stop ? clamp((D - P.stop) / 14) * (Math.abs(a) > 1.4 ? .25 : 1) : Math.abs(a) > 1.2 ? .2 : P.pace ?? .4 }; if (P.run) { c.run = c.jump = true; c.y = 1; c.v = P.run; } P.ctl?.(c, this, dt); if (P.leap && !this.air && Math.random() < dt * P.leap && Math.abs(a) < .4) { c.hit = true; this.sp = Math.max(this.sp, 6.5); } return c;
  }
  // Down into the driver's seat: from the shore she jumps in; in a scene she can simply be there
  mount(jump) {
    const g = this.g, pl = g.pl, a = pl.pos.clone(), yaw = pl.yaw, sp = this.mode === 'swim' ? this.sp : 0; pl.setMode('newt'); this.begin('ride', sp); if (jump) { pl.hopOn = { a, yaw, t: 0, d: 1.0, h: 1.6 }; g.audio.s('jump'); } g.cam.behind(this.yaw, .27); this.st.joy = 1; this.joyT = 2.4; g.audio.s('ferry');
    this.onSkip = (n, nice) => { if (n < 2 && !nice) return; const c = ['#8fe3ff', '#9dffc8', '#fff0a0', '#ffc08a', '#ff9fce', '#d0a4ff'][n % 6]; g.ui.pop(`Skip ×${n}${nice ? '<small>Perfect timing</small>' : ''}`, this.local(0, 7.6, -6), g.gfx.cam, c); };
    this.onDone = n => { if (n > (g.save.skip || 0)) { g.save.skip = n; g.store(); g.ui.hint(`${n} skips in a row. That’s your best yet.`, 4); g.audio.s('good'); } };
  }
  // Somewhere dry within a good jump of her, or else the water beside her
  shore() { const g = this.g, L = g.water.level; let b = null, bs = 1e9; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) for (const o of [6, 8, 11, 15, 20]) { const p = this.local(s * o, 0, -9 + i * 2), y = g.phys.floor(p.x, L + 3, p.z, .4); if (y.y < L - .25 || y.c && (y.c.newt || y.c.osk) || g.phys.slope(p.x, p.z).m > .9 && !y.c) continue; const q = o + Math.abs(i - 3) * .6; if (q < bs) { bs = q; b = V(p.x, y.y, p.z); } } if (!b) { const p = this.local(6.4, 0, -4); b = V(p.x, L - .3, p.z); } return b; }
  hopOff(to = this.shore()) { const g = this.g, pl = g.pl, a = pl.pos.clone(), y = this.yaw, J = this.two; if (J) { this.two = null; J.hop = null; J.p.letGo(); J.held = false; J.pose = 'idle'; J.p.root.rotation.set(0, y, 0); const d = fwd(y + 1.9), s = g.phys.floor(to.x + d.x, to.y + 1, to.z + d.z, .3); J.put(to.x + d.x, s.y > to.y - 1.2 ? s.y : to.y, to.z + d.z, y); } pl.setMode('foot'); this.reins.show(false); pl.put(to.x, to.y, to.z, y); pl.pos.copy(a); this.begin('swim', this.sp); const h = Math.max(1.2, 2 - (a.y - to.y) * .1); g.audio.s('jump'); g.cam.behind(g.cam.yaw, .25); return pl.leap(to, 1, h); }
  // The whole frame: called for whatever mode she's in
  update(dt, I) { const g = this.g, K = g.sky.cur; this.f.dark = K ? Math.max(1 - smooth(1.1, 2.6, K.sunI), (K.moon || 0) * .85) : 1; if (this.mode === 'swim') this.step(dt, this.think(dt)); else if (this.mode === 'ride') this.step(dt, this.auto ? this.think(dt) : this.run ? this.run.steer(this, I, dt) : { x: I.x, y: I.y, run: I.b.run, jump: I.b.jump, hit: I.h.jump }); this.crowns.update(dt); }
  // Tansy in the driver's seat: tucked into the cup with both hands on the reins. She is part of the ride: the cockpit tips and she tips with it
  seat(dt) {
    const g = this.g, pl = g.pl, P = pl.p, r = this.r, tn = this.tn = damp(this.tn || 0, clamp(-this.yr * 1.1, -1, 1), 9, dt), dn = this.skim > 0 || this.f.squash > .3 ? .7 : 0; this.crouch = damp(this.crouch || 0, this.air ? (this.vy > 0 ? .1 : .3) : dn ? 1 : this.coil > 0 ? .8 : 0, 10, dt); r.updateMatrixWorld(true); const at = V(0, PERCH.y, PERCH.z + .16).applyMatrix4(r.matrixWorld);
    this.second(dt); const q = pl.hopOn; if (q) { q.t = Math.min(1, q.t + dt / q.d); const u = q.t, e = u * u * (3 - 2 * u); pl.pos.lerpVectors(q.a, at, e); pl.pos.y += Math.sin(u * Math.PI) * q.h; pl.yaw = q.yaw + angDiff(q.yaw, this.yaw) * smooth(.4, .9, u); P.root.rotation.set(0, pl.yaw, 0); P.update(dt, { pose: u < .76 ? 'jump' : 'sit', speed: 0, wind: 2, held: true }); if (u >= 1) { pl.hopOn = null; g.audio.s('land', { v: .4 }); this.f.squash = .5; } this.reins.show(false); return; }
    pl.pos.copy(at); pl.yaw = this.yaw;
    P.root.rotation.order = 'YXZ';
    P.root.quaternion.copy(r.quaternion);
    P.root.position.copy(at);
    P.root.updateMatrixWorld(true);
    // A look back leads with the head. The shoulders follow part way,
    // keeping the far elbow bent as she looks over the nearer shoulder.
    this.glance = damp(this.glance, this.lookBack, 4.8, dt);
    this.shoulders = damp(this.shoulders, this.glance, 6, dt);
    // Feed the reins forward as Morrow rises, gather them before splashdown.
    // Both hands stay on the leather, even above the crest of a big wave.
    const handsFree = this.free || g.hl.visible;
    const reach = this.reach = damp(this.reach, this.air ? clamp(this.vy * .15, -1, 1) : 0, 6, dt);
    for (const [k, sign] of [['L', -1], ['R', 1]]) {
      let hand = P.hands[k];
      if (handsFree) {
        if (hand?.rein) P.letGo(k);
        continue;
      }
      if (!hand?.rein) {
        const normal = V(), fingers = V();
        hand = P.reach(k, V(), {
          rate: 9, curl: .78,
          n: () => normal.set(sign, .42, 0).transformDirection(r.matrixWorld),
          f: () => fingers.set(0, -.08, -1).transformDirection(r.matrixWorld)
        });
        hand.rein = true;
      }
      const pull = clamp(sign * tn);
      const draw = this.shoulders * sign;
      hand.p.set(sign * (.10 + reach * .012) + tn * .02,
        .31 + pull * .035 - this.crouch * .03 - draw * .026 + reach * .021,
        -.265 + pull * .085 - draw * .041 - reach * .036).applyMatrix4(P.root.matrixWorld);
    }
    // Her weight lags behind every move Morrow makes and swings back past the middle: she sinks into the cushion, and leans one way with her shoulders and the other with her head
    { const B = this.rb ||= { x: 0, vx: 0, y: 0, vy: 0, z: 0, vz: 0, oy: 0, os: 0, lk: 0, ft: 0 }, h = Math.max(dt, .004), vy = clamp((this.y - (B.py ?? this.y)) / h, -12, 12), ay = clamp((vy - B.oy) / h, -60, 60), as = clamp((this.sp - B.os) / h, -30, 30); B.py = this.y; B.oy = vy; B.os = this.sp;
      B.vx += ((clamp(this.yr * .62, -1, 1) - B.x) * 46 - B.vx * 6.2) * h; B.x += B.vx * h; B.vy += (-B.y * 90 - B.vy * 9 - ay * 1.15) * h; B.y = clamp(B.y + B.vy * h, -1, .7); B.vz += ((clamp(as * .06, -1, 1) + (this.air ? clamp(vy * .07, -.5, .5) : 0) - B.z) * 40 - B.vz * 7) * h; B.z += B.vz * h; B.lk = damp(B.lk, clamp(this.yr * .5 + tn * .12, -.75, .75), 5, dt);
      // What she feels shows on her face: wonder at the top of a leap, then a laugh; teeth set against the big waves
      if (!P.talk && !g.cut) { const F = this.air && this.y > 1.6 ? 'wow' : this.joyT > 0 || this.landT > 0 ? 'joy' : g.sky.name === 'storm' ? 'brave' : this.sp > 10 ? 'happy' : 'calm'; this.landT = this.air ? 1.5 : Math.max(0, (this.landT || 0) - dt); if (F !== B.f && (B.ft -= dt) <= 0) { B.f = F; B.ft = .45; P.setFace(F); } } else B.f = null; }
    const B = this.rb, sw = clamp(B.x, -1.2, 1.2);
    P.update(dt, { pose: 'sit', speed: 0, wind: 2 + this.sp * .3, over: pl.st.over, add: {
      sz: sw * .20 + this.shoulders * .068, nz: -sw * .24 - this.glance * .072,
      sy: B.lk * .20 + this.shoulders * .34, ny: B.lk * .45 + this.glance * 1.37,
      uL: clamp(-sw) * .08, uR: clamp(sw) * .08, off: Math.min(0, B.y) * .035,
      hx: .02 - this.crouch * .10,
      sx: .06 + this.crouch * .16 + smooth(9, 20, this.sp) * .12 + B.z * .14 - B.y * .06,
      // Look down at the empty cushion, up at Juniper when she is aboard.
      nx: -.06 - this.crouch * .10 - B.z * .16 + B.y * .08 + (this.two ? -.13 : .29) * Math.abs(this.glance)
    } });
    this.reins.show(!handsFree);
    if (!handsFree) this.reins.set([r.worldToLocal(P.palm('L')), r.worldToLocal(P.palm('R'))],
      [1 - clamp(-tn), 1 - clamp(tn)]);
  }
  // Whoever has squeezed into the seat behind holds on to Tansy's, and leans a beat later than she does
  second(dt) {
    const g = this.g, J = this.two; if (!J) return; const r = this.r, S = SEATS[1], P = J.p, at = V(0, S.y, S.z + .18).applyMatrix4(r.matrixWorld), q = J.hop; if (q) { q.t = Math.min(1, q.t + dt / 1.0); const u = Math.max(0, q.t), e = u * u * (3 - 2 * u); at.lerpVectors(q.a, at.clone(), e); at.y += Math.sin(u * Math.PI) * 1.5; if (u >= 1) { J.hop = null; g.audio.s('land', { v: .4 }); } }
    J.held = true; J.pos.copy(at); J.yaw = J.yawT = this.yaw; P.root.rotation.order = 'YXZ'; P.root.quaternion.copy(r.quaternion); P.root.position.copy(at); P.root.updateMatrixWorld(true); const b = this.rb, sw = clamp(b?.x || 0, -1.2, 1.2), l = this.jl = damp(this.jl || 0, sw, 5, dt);
    for (const [k, side] of [['L', -1], ['R', 1]]) {
      if (q || this.free) {
        if (P.hands[k]?.seat) P.letGo(k);
      } else if (!P.hands[k]?.seat) {
        const hand = passengerGrip(side), palm = V(), normal = V(), fingers = V();
        P.reach(k, () => r.localToWorld(palm.copy(hand)), {
          n: () => normal.set(0, 1, .16).transformDirection(r.matrixWorld),
          f: () => fingers.set(0, 0, -1).transformDirection(r.matrixWorld),
          rate: 7, curl: .74
        }).seat = true;
      }
    }
    P.update(dt, { pose: q ? 'jump' : 'sit', speed: 0, wind: 2 + this.sp * .3, add: { sz: l * .18 + this.shoulders * .075, nz: -l * .22 - this.shoulders * .10,
      sx: .05 + smooth(9, 20, this.sp) * .10 + .042 * Math.abs(this.shoulders), nx: -.04, off: Math.min(0, b?.y || 0) * .035 } });
  }
}
