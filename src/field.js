import { riseFromSeat } from './settle.js';
// The Long Field: where the story starts, last summer, and where it ends. Two sisters running down a hill for no reason at all.
import * as THREE from 'three';
import { hold, embrace, cradle } from './embrace.js';
import { U, toon, mesh, merge, place, box, ball, cyl, paint, tube, glowSprite } from './gfx.js';
import { angDiff, V, clamp, lerp, damp, smooth, hyp, ease, rng, TAU, dampAng } from './util.js';
import { heightAt } from './terrain.js';
import { fwd } from './player.js';
import { greatTree, plainMat } from './flora.js';
import { keep } from './memory.js';
import { stove, bench } from './home.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
export const TREE = [-45, -99];
// Down the hill the long way round, the way children go
const WAY = [[-12, -51], [-23, -54], [-33, -60], [-34, -69], [-24, -74], [-10, -71], [2, -66], [8, -73], [3, -82], [-10, -85], [-22, -81], [-33, -83], [-39.6, -92.6]];
// Last summer: every flower out at once. The autumn one is the same hill a year older
export const HIGHSUMMER = { name: 'lastsummer', grass: [1.0, 1.12, .70], f: { nemo: 1, canola: 1, lav: 1, lily: 1 }, wild: [1, .85, .85, 1, 1], pet: ['#fff6cf', 0, 1.3, 24], show: ['day', 'hyd'], leaf: { momiji: ['#9ccf4a', .95], ginkgo: ['#86c653', .95] } };
export const AUTUMN = { name: 'autumn', grass: [1.42, 1.04, .44], f: { pampas: 1, maple: 1, ginkgo: 1, cosmos: 1 }, wild: [.45, .75, .25, .85, .7], pet: ['#ff9a3c', 1, 1.8, 30], show: ['day', 'shroom'], leaf: { leaves: ['#e8892a', .86], sakura: ['#d9482c', .92], hydra: ['#d08a3c', .85], wist: ['#ecb93c', .92], needles: ['#7d8f3a', .3] } };
// The same autumn with everything that has ever been in it, for going right round it in one go
export const ALLOFIT = { ...AUTUMN, show: ['day', 'shroom', 'open', 'watergate', 'seagate', 'pier', 'isles', 'range'] };

// One very old tree at the bottom of the hill. It is always there, in every chapter, whether anybody is looking or not
export function plantTree(g) {
  const [x, z] = TREE, y = heightAt(x, z) - .25, T = greatTree(), o = new THREE.Group(); T.forEach(m => o.add(m)); o.position.set(x, y, z); o.rotation.y = 2.3; g.scene.add(o); g.phys.cyl(x, y - 1, z, 1.25, 12); g.phys.cyl(x, y - 1, z, 1.75, 2.2, { cam: false }); g.phys.cyl(x, y - 1, z, 2.3, 1.55, { cam: false }); return o;
}
// Dandelion clocks. Run through one and it goes up like a breath
class Clocks {
  constructor(g, pts) {
    this.g = g; this.n = 0; this.on = pts.map(p => ({ p, k: 1, v: 0 })); const Q = rng(77), seeds = [], cc = new THREE.Color();
    for (let i = 0; i < 74; i++) { const u = 1 - (i + .5) / 74 * 2, a = i * 2.39996, q = Math.sqrt(1 - u * u), d = V(Math.cos(a) * q, u, Math.sin(a) * q); const s = new THREE.CylinderGeometry(.0016, .0016, .062, 3, 1, true); s.translate(0, .034, 0); const l = [paint(s, '#efe6c8')]; for (let k = 0; k < 6; k++) { const h = new THREE.PlaneGeometry(.0042, .034); h.translate(0, .014, 0); h.rotateX(-1.02); h.rotateY(k * 1.0472 + Q()); h.translate(0, .062, 0); l.push(paint(h, '#ffffff')); } const m = merge(l); m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); seeds.push(m); }
    seeds.push(paint(new THREE.IcosahedronGeometry(.016, 1), '#a98a4e')); const head = merge(seeds), stem = merge([tube([V(0, 0, 0), V(.02, .26, .01), V(0, .52, 0)], .0075, '#8fb45a', 6, 5), ...[0, 1, 2, 3].map(i => { const l = new THREE.ConeGeometry(.028, .26, 4); l.scale(1, 1, .16); l.translate(0, .13, 0); l.rotateZ(.95); l.rotateY(i * 1.7); return paint(l, '#5f9a3c'); })]); void cc;
    this.h = new THREE.InstancedMesh(head, toon({ key: 'clk', vc: true, side: THREE.DoubleSide, back: .9, rim: .5 }), pts.length); this.s = new THREE.InstancedMesh(stem, plainMat, pts.length); this.h.castShadow = this.s.castShadow = false; this.h.frustumCulled = this.s.frustumCulled = false; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.draw(); g.add(this.h); g.add(this.s); g.scope.u.push(this.f = dt => this.update(dt));
  }
  draw() { const t = U.uTime.value; this.on.forEach((c, i) => { const w = Math.sin(t * 1.6 + c.p.x * .4 + c.p.z * .3) * .05 + c.v, e = new THREE.Euler(w, i * 2.1, w * .6); this.q.setFromEuler(e); const S = c.p.s; this.m.compose(V(c.p.x, c.p.y, c.p.z), this.q, V(S, S, S)); this.s.setMatrixAt(i, this.m); const top = V(0, .52 * S, 0).applyQuaternion(this.q); this.m.compose(V(c.p.x, c.p.y, c.p.z).add(top), this.q, V(1, 1, 1).multiplyScalar(S * Math.max(.0001, c.k) * 1.25)); this.h.setMatrixAt(i, this.m); }); this.h.instanceMatrix.needsUpdate = this.s.instanceMatrix.needsUpdate = true; }
  puff(c, who) {
    c.k = 0; c.v = .5; const g = this.g, t = V(c.p.x, c.p.y + .56 * c.p.s, c.p.z), u = who.vel; for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; g.fx.add(t.clone().add(V((Math.random() - .5) * .16, (Math.random() - .5) * .16, (Math.random() - .5) * .16)), V(Math.cos(a) * .8 + u.x * .24 + .5, 1.0 + Math.random() * 1.5, Math.sin(a) * .8 + u.z * .24), 2.6 + Math.random() * 2.4, .035 + Math.random() * .03, [1.35, 1.3, 1.12, .95], .06, 1.1); }
    if (who === g.pl) { g.audio.s('clock', { n: this.n++ }); } else g.audio.s('clock', { n: this.n, v: .4 });
  }
  update(dt) { const g = this.g; for (const c of this.on) { c.v = damp(c.v, 0, 3, dt); if (c.k <= 0) continue; for (const a of [g.pl, g.juni]) if (a.p.root.visible && hyp(a.pos.x - c.p.x, a.pos.z - c.p.z) < .62) { this.puff(c, a); break; } } this.draw(); }
}
// Small brown birds that sit tight in the grass until you are nearly on top of them, and then all go at once
class Larks {
  constructor(g, at, n = 38) {
    this.g = g; const Q = rng(31), wing = (s) => { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .055, s * .17, .012, .062, 0, 0, -.045, s * .17, .012, .062, s * .20, .010, -.03, 0, 0, -.045, s * .17, .012, .062, s * .34, 0, -.035, s * .20, .010, -.03], 3)); w.computeVertexNormals(); return paint(w, '#8a6a4c', (c, x) => c.lerp(new THREE.Color('#4e3a30'), clamp(Math.abs(x) * 3))); };
    const body = merge([place(paint(new THREE.SphereGeometry(.05, 8, 6), '#a9805a', (c, x, y) => c.lerp(new THREE.Color('#fff0d6'), smooth(.0, -.03, y))), 0, 0, 0, 0, 0, 0, .82, .82, 1.7), place(paint(new THREE.SphereGeometry(.034, 8, 6), '#93704e'), 0, .018, .088), place(paint(new THREE.ConeGeometry(.010, .03, 5), '#e0a63c'), 0, .014, .128, Math.PI / 2), place(paint(new THREE.PlaneGeometry(.06, .10), '#5d4636'), 0, .004, -.115, -Math.PI / 2)]), geo = merge([body, wing(1), wing(-1)]);
    const P = geo.attributes.position, nb = body.attributes.position.count, W = new Float32Array(P.count); for (let i = nb; i < P.count; i++) W[i] = 1; geo.setAttribute('aW', new THREE.BufferAttribute(W, 1)); const ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = Q(); geo.setAttribute('iP', new THREE.InstancedBufferAttribute(ph, 1));
    this.o = new THREE.InstancedMesh(geo, toon({ key: 'lark', vc: true, side: THREE.DoubleSide, back: .8, vhead: 'attribute float aW,iP;', vert: 'if(aW>.5){ float a=sin(uTime*(24.+iP*7.)+iP*40.)*1.05*smoothstep(-.7,.1,sin(uTime*(1.7+iP)+iP*60.))+.18; float X=transformed.x; transformed.x=X*cos(a); transformed.y+=abs(X)*sin(a); }' }), n); this.o.frustumCulled = false; this.o.castShadow = false; g.add(this.o);
    this.b = Array.from({ length: n }, (_, i) => { const a = Q() * TAU, r = Math.sqrt(Q()) * 5; return { p: V(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r), v: V(), d: Q() * .7, a: Q() * TAU, w: .5 + Q() * .7, h: 5 + Q() * 9, s: .9 + Q() * .5, i }; }); for (const b of this.b) b.p.y = heightAt(b.p.x, b.p.z) + .1; this.at = at; this.t = -1; this.m = new THREE.Matrix4(); this.o.visible = false; g.each(dt => this.update(dt));
  }
  go() { if (this.t >= 0) return; this.t = 0; this.o.visible = true; const g = this.g; g.audio.s('flutter'); for (let i = 0; i < 5; i++) g.later(.25 + i * .35, () => g.audio.s('bird', { pan: Math.random() * 1.4 - .7 })); }
  update(dt) {
    if (this.t < 0) return; this.t += dt; const D = V(), c = this.at; for (const b of this.b) { const t = this.t - b.d; if (t > 0) { const up = smooth(0, 1.6, t), a = b.a + t * b.w * .55, R = 3 + t * 2.4; D.set(c.x + Math.cos(a) * R + t * 2.2, heightAt(b.p.x, b.p.z) + 1 + up * b.h + Math.sin(t * 1.4 + b.i) * 1.2 + Math.max(0, t - 9) * 1.6, c.z + Math.sin(a) * R - t * 1.4).sub(b.p); const L = D.length(); D.multiplyScalar(Math.min(9, 2 + L * 1.4) / Math.max(L, .01)); b.v.lerp(D, 1 - Math.exp(-dt * 3.4)); if (t < .5) b.v.y = Math.max(b.v.y, 4.5); b.p.addScaledVector(b.v, dt); } const h = hyp(b.v.x, b.v.z); this.m.makeRotationFromEuler(new THREE.Euler(-Math.atan2(b.v.y, h + .5) * .7, Math.atan2(b.v.x, b.v.z), 0, 'YXZ')); this.m.scale(V(b.s, b.s, b.s)); this.m.setPosition(b.p); this.o.setMatrixAt(b.i, this.m); } this.o.instanceMatrix.needsUpdate = true; if (this.t > 40) { this.o.visible = false; this.t = -2; }
  }
}
// A cloud that looks like something: soft puffs of white laid along a few big shapes
export function cloudShape(blobs, n, seed = 5) {
  const Q = rng(seed), P = [], A = [], vol = blobs.map(b => b[3] * b[4]), sum = vol.reduce((a, b) => a + b, 0); blobs.forEach((b, i) => { const c = Math.round(n * vol[i] / sum); for (let k = 0; k < c; k++) { const a = Q() * TAU, r = Math.sqrt(Q()), x = Math.cos(a) * r, y = Math.sin(a) * r; P.push(b[0] + x * b[3], b[1] + y * b[4], (b[2] || 0) + (Q() - .5) * .3); A.push((b[5] || .34) * (.75 + Q() * .5) * (1.15 - r * .45), Q(), y, .55 + .45 * Q()); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); const op = { value: 0 };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, op, uSc: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: 'uniform float uTime,uSc,uPH;attribute vec4 aA;varying vec3 k;varying float o;void main(){ vec3 p=position; p.xy+=vec2(sin(uTime*.21+aA.y*20.),cos(uTime*.17+aA.y*31.))*.035; vec4 v=modelViewMatrix*vec4(p,1.); float up=.5+.5*aA.z+.10*(aA.y-.5); k=mix(vec3(.66,.78,.95),vec3(1.06,1.05,1.0),smoothstep(.05,.72,up)); o=aA.w; gl_PointSize=min(aA.x*uSc*projectionMatrix[1][1]*uPH/max(-v.z,.5),420.); gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform float op;varying vec3 k;varying float o;void main(){ vec2 c=(gl_PointCoord-.5)*2.; float r=length(c); if(r>1.) discard; float a=smoothstep(1.,.12,r); gl_FragColor=vec4(k*(1.-.10*c.y),a*a*.36*o*op); }' })); m.frustumCulled = false; m.renderOrder = -1; m.op = op; return m;
}
export const SNAIL = [[0, .55, 0, 1.05, 1.0, .5], [.05, .62, 0, .62, .6, .4], [-.15, -.38, 0, 1.7, .30, .36], [1.45, -.02, 0, .42, .48, .32], [1.62, .55, 0, .07, .36, .15], [1.95, .48, 0, .07, .32, .15], [1.66, .98, 0, .13, .13, .17], [2.05, .84, 0, .13, .13, .17], [-1.75, -.46, 0, .5, .16, .22]];
export const GRAN = [[0, -.55, 0, .82, .85, .42], [0, .52, 0, .42, .42, .32], [.06, 1.06, 0, .24, .22, .22], [.72, .42, 0, .52, .13, .19], [1.18, .70, 0, .15, .30, .17], [1.9, .92, 0, 1.0, .06, .12], [1.75, .28, 0, .52, .62, .30], [2.45, .42, 0, .22, .45, .22], [0, -1.35, 0, 1.0, .22, .34], [-.62, -.05, 0, .16, .5, .2]];
// Somebody's whole life in one brown case and a carpet bag
// The handle is centred at the fingers. The case hangs below that pivot,
// so a wrist roll needn't tip the whole suitcase into the coat.
export function bags() {
  const trim = '#613634', brass = '#dcaa57';
  const parts = [
    place(box(.128, .25, .36, '#955134'), 0, -.204, 0),
    place(box(.134, .062, .367, '#b56a41'), 0, -.108, 0),
    place(box(.136, .009, .367, trim), 0, -.138, 0),
    tube([V(0, -.08, -.073), V(0, -.018, -.056), V(0, 0, -.033),
      V(), V(0, 0, .033), V(0, -.018, .056), V(0, -.08, .073)], .006, trim, 22, 8)
  ];
  for (const sign of [-1, 1]) {
    parts.push(place(box(.029, .011, .033, brass), 0, -.075, sign * .072));
    const z = sign * .104;
    parts.push(place(box(.139, .259, .027, trim), 0, -.202, z),
      place(box(.008, .033, .036, brass), -.071, -.144, z),
      place(box(.009, .02, .024, trim), -.072, -.144, z),
      place(ball(.005, brass, 8, 5), -.070, -.179, z));
    for (const y of [-.09, -.313]) {
      parts.push(place(box(.137, .032, .033, trim), 0, y, sign * .168),
        place(ball(.005, brass, 8, 5), -.069, y, sign * .168));
    }
  }
  return mesh(merge(parts), plainMat);
}
export function carryCase(g, actor) {
  const p = actor.p, hand = p.J.handL, bag = bags(), q = p.o.HR / .13 * 1.04;
  const world = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, 'YXZ');
  actor.st = { curlL: 1, over: { aL: .18, aLy: 0, aLz: -.655, fL: .23, wL: -.26, uL: -.01 } };
  hand.add(bag);
  g.scope.o.push(bag);
  bag.position.set(.022 * q, -.044 * q, 0);
  const hang = g.each(() => {
    hand.getWorldQuaternion(world);
    tilt.set(0, actor.yaw, -.225);
    bag.quaternion.setFromEuler(tilt).premultiply(world.invert());
  });
  return () => { g.off(hang); g.drop(bag); actor.st = {}; };
}
export const flat = (x, z, r, k = 1) => U.uFlat.value.set(x, z, r, k);

// The run ------------------------------------------------------------------------------------------
// One of them runs ahead down the hill, never so far that she can't be caught and never quite caught
export class Romp {
  constructor(g, { way = WAY, lead = g.juni, wait } = {}) {
    this.g = g; const c = new THREE.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z)), false, 'centripetal'); this.L = c.getLength(); this.N = 260; this.T = Array.from({ length: this.N + 1 }, (_, i) => c.getPointAt(i / this.N)); this.a = lead; this.d = 0; this.pd = 0; this.ev = []; this.shout = 0; this.waitS = wait; this.done = false; this.v = 4; this.turn = 0;
  }
  p(d) { const f = clamp(d / this.L) * this.N, i = Math.min(this.N - 1, f | 0); return this.T[i].clone().lerp(this.T[i + 1], f - i); }
  at(d, fn) { this.ev.push({ d, fn }); return this; }
  start() { const g = this.g; g.run_ = this; g.romp = g.glee = true; this.a.auto = dt => this.update(dt); return this; }
  stop() {
    const g = this.g;
    // The next shot uses the runners’ positions to frame the tree.
    if (g.reviewSeeking) {
      const finish = this.p(this.L), behind = this.p(this.L - 3.4);
      this.a.put(finish.x, null, finish.z, yawTo(finish, behind));
      g.pl.put(behind.x, null, behind.z, yawTo(behind, finish));
    }
    this.over = true; this.a.yawT = null; g.romp = g.glee = false; this.a.auto = null; this.a.goal = null; this.a.st = {}; this.a.p.gaze = null;
  }
  update(dt) {
    const g = this.g, a = this.a, p = g.pl.pos; { let b = this.pd, bd = 1e9; for (let d = Math.max(0, this.pd - 6); d < this.pd + 22; d += .5) { const q = this.p(d), D = hyp(q.x - p.x, q.z - p.z); if (D < bd) { bd = D; b = d; } } if (bd < 14) this.pd = damp(this.pd, b, 8, dt); }
    const D = hyp(a.pos.x - p.x, a.pos.z - p.z), gap = Math.max(D * .8, this.d - this.pd); let s = gap < 3 ? 7.4 : gap < 7 ? lerp(7.0, 5.9, (gap - 3) / 4) : gap < 12 ? lerp(5.9, 3.4, (gap - 7) / 5) : gap < 17 ? 1.9 : 0; if (this.d > this.L - 5) s = Math.min(s, 4.2); this.v = damp(this.v, s, 2.2, dt);
    this.d = Math.min(this.L, this.d + this.v * dt); for (const e of this.ev) if (!e.done && this.d >= e.d) { e.done = true; e.fn(); }
    this.lag = this.v < .5 ? (this.lag || 0) + dt : 0; const back = this.lag > .25 || this.turn > 0; this.turn = Math.max(0, this.turn - dt); const q = this.p(Math.min(this.L, this.d + 1.1)); if (this.d >= this.L - .05) { this.done = true; }
    if (back && this.v < .8 || this.done) { a.goal = null; a.face(p); a.pose = this.lag > .5 || this.done ? 'wave' : 'idle'; if (this.lag > 1.6 && (this.shout -= dt) < 0 && !g.talkW) { this.shout = 9; this.call?.(); } } else { a.pose = 'idle'; a.goal = { t: V(q.x, 0, q.z), speed: Math.max(1.2, this.v), time: 0 }; }
    a.st = { plane: this.v > 4.4 && Math.sin(this.d * .16) > -.35, skip: this.v < 4.4 && this.v > 1.2 }; const looks = Math.sin(this.d * .42) > .35 || back; a.p.gaze = looks ? V(p.x, p.y + 1, p.z) : null; a.p.setFace(looks || back ? 'joy' : 'laugh'); if (D < 1.5 && !this.near) { this.near = true; g.audio.s('ting', { v: .7 }); this.v = 8.6; g.fx.burst(a.pos.clone().add(V(0, .7, 0)), 14, [1.5, 1.3, .7], 2.6, .05); } if (D > 4) this.near = false;
  }
}
const scatter = (R, n, seed, w = 2.6) => { const Q = rng(seed), o = []; for (let i = 0; i < n; i++) { const d = 7 + (i + Q() * .7) / n * (R.L - 12), a = R.p(d), b = R.p(d + .6), dx = b.x - a.x, dz = b.z - a.z, l = hyp(dx, dz) || 1, s = (Q() * 2 - 1) * w, x = a.x - dz / l * s, z = a.z + dx / l * s; o.push(Object.assign(V(x, heightAt(x, z), z), { s: 1.0 + Q() * .5 })); } return o; };
// Wind and larks over the hill
function air(g) { let l = 2, b = 1; g.each(dt => { if ((l -= dt) < 0) { l = 7 + Math.random() * 7; g.audio.s('lark', { pan: Math.random() * 1.6 - .8, v: .8 }); } if ((b -= dt) < 0) { b = 2 + Math.random() * 3; g.audio.s('bird', { pan: Math.random() * 1.8 - .9 }); } }); }
// Both of them round and round, her feet off the ground, and down in a heap
async function swing(g, by, who, at, yaw, land) {
  const A = by, B = who, a0 = A.pos.clone(), b0 = B.pos.clone(), ya = A.yaw, yb = B.yaw;
  // Keep the pivot between the shoulders as the legs swing out, in each
  // actor's local frame. Turning in world space tips the pair into each other.
  const a = { nx: -.025, nz: .34, sz: .22, sx: 0, ny: .44, hz: .05 };
  const b = { nx: -.18, nz: .34, sz: .22, sx: -.038, ny: .44, hz: .04 };
  const release = [embrace(A, a), embrace(B, b, 'cling')];
  const ra = A.p.root.rotation, rb = B.p.root.rotation, oa = ra.order, ob = rb.order;
  ra.order = rb.order = 'YXZ'; B.st.air = 1;
  const catchHold = { L: [1.16, .302, .026, .17], R: [-1.03, .275, .037, .08], wrap: .24, up: -.56 };
  hold(A.p, B.p, catchHold);
  hold(B.p, A.p, { L: [1.05, .76, .01, -.1], R: [-.72, .79, .01, -.22], wrap: .24, up: .22 });
  const pair = [A, B], catchArms = cradle(pair);
  catchArms(0);
  A.p.setFace('laugh'); B.p.setFace('joy');
  let t = 0;
  const D = 2.6, F = V();
  const f = g.each(dt => {
    if (t < .56) catchArms(clamp((t + dt) / .56));
    t = Math.min(D, t + dt);
    const z = smooth(0, .46, t), k = smooth(.26, .86, t) * smooth(D, D - .74, t);
    const y = yaw + TAU * 2 * smooth(.32, D, t), pitch = .46 * k;
    A.yaw = ya + angDiff(ya, yaw) * z + y - yaw;
    B.yaw = yb + angDiff(yb, yaw + Math.PI) * z + y - yaw;
    ra.set(.035 * k, A.yaw, 0); rb.set(-pitch, B.yaw, 0);
    A.pos.lerpVectors(a0, at, z);
    fwd(y, F);
    const radius = .201 + Math.sin(pitch) * .77;
    B.pos.copy(at).addScaledVector(F, radius);
    B.pos.y += .35 * k + (1 - Math.cos(pitch)) * .60;
    B.pos.lerp(b0, 1 - z);
    // Leave room for her waist to rise through the catch, then draw her in.
    catchHold.clearance = .034 * smooth(.86, .52, t) + .015 * smooth(1.85, 2.1, t);
    // Bend into the catch and lead Tansy's descent with a deeper dip.
    // The leg solver keeps Juniper's feet planted as her hips drop.
    a.off = -lerp(.09, .21, smooth(.85, 1.8, t)) * (1 - k) - .035 * smooth(1.74, 2.12, t);
    // The actor pass aimed at the previous frame's roots. Once the
    // catch closes, fit both palms to this frame's turn and height.
    const grip = smooth(.36, .56, t);
    if (grip) for (const { p } of pair) {
      if (p.hands.L) p.aim('L', p.hands.L, grip);
      if (p.hands.R) p.aim('R', p.hands.R, grip);
    }
    b.lL = -.14 * k; b.lR = -.08 * k;
    b.kL = -k * (1.05 + .22 * Math.sin(6 * t)); b.kR = -k * (.64 - .14 * Math.sin(6 * t));
    b.tL = b.tR = -.44 * k;
    if (Math.random() < dt * 40) g.fx.add(V(at.x + (Math.random() - .5) * 2.6, at.y + .2 + Math.random() * .5, at.z + (Math.random() - .5) * 2.6), V(F.z * 2, 1 + Math.random() * 1.6, -F.x * 2), 1.6, .04 + Math.random() * .03, [[1.4, 1.35, 1.2, 1], [1.5, .8, .95, 1], [.7, .85, 1.5, 1]][Math.random() * 3 | 0], -.5, 1); });
  if (!g.autumn) g.later(1.24, () => keep(g, 'run', [[A.p.root, 'juniper'], [B.p.root, 'tansy']], { at }));
  await g.until(() => g.skipping || t >= D);
  g.off(f);
  release.forEach(done => done());
  // Both takes cut straight to the sisters lying in the grass. Their
  // hands must stop tracking the other actor before the new shot.
  A.p.clearReach();
  B.p.clearReach();
  ra.set(0, A.yaw, 0, oa); rb.set(0, B.yaw, 0, ob);
  // Release, change pose and cut the camera in this same tick. A frame
  // of upright idle here sends Tansy's elbow through Juniper's side.
  land?.();
}
// On their backs in the flowers, heads together, looking up. c: where their heads meet, yaw: which way the first one's feet point
function lie(g, a, b, c, yaw) {
  const f = fwd(yaw), s = V(-f.z, 0, f.x);
  for (const [q, k, d, sd] of [[a, 1, .60, .13], [b, -1, .80, -.13]]) {
    // Hard cut from the spin. The incoming arm springs and hip height belong
    // to the upright embrace, not to this shot from above the flowers.
    const P = q.p, kid = q === a;
    P.cur = {}; P.cv = {}; P.armDrive = {}; P.hk = null; P.ik = 0;
    P.gaze = null; P.gy = P.gp = 0;
    q.held = true; q.goal = q.auto = null; q.pose = 'lie';
    q.yaw = k > 0 ? yaw : yaw + Math.PI;
    const x = c.x + f.x * d * k + s.x * sd, z = c.z + f.z * d * k + s.z * sd;
    q.pos.set(x, heightAt(x, z) + .05, z);
    P.root.rotation.set(0, q.yaw, 0);
    // Give each a different silhouette. Their elbows settle first and
    // the wrists roll out last as the landing spends its momentum.
    const over = { aLz: kid ? -.84 : -.59, aRz: kid ? 1.24 : 1.03, fL: .22, fR: .29, aLy: .18, aRy: -.20 };
    q.st = { over };
    let t = 0;
    const relax = g.each(dt => {
      t += dt;
      const u = smooth(0, kid ? .49 : .63, t);
      const hand = smooth(.14, kid ? .68 : .83, t);
      over.aL = lerp(.15, -.45, u);
      over.aR = lerp(.20, -.64, u);
      over.wL = lerp(-.23, .03, hand);
      over.wR = lerp(-.28, .05, hand);
      if (hand >= 1) g.off(relax);
    });
    relax(0);
  }
  flat(c.x, c.z, 2.3);
}
const sat = (g, q, x, z, yaw) => { q.held = true; q.goal = null; q.pose = 'sit'; q.st = { flat: true }; q.pos.set(x, heightAt(x, z) + .02, z); q.yaw = yaw; q.p.root.rotation.set(0, yaw, 0); };
const up = q => { q.held = false; q.pose = 'idle'; q.st = {}; q.p.stop(); q.p.root.rotation.x = q.p.root.rotation.z = 0; };

// Last summer, and then this one
export async function lastSummer(g) {
  const { pl, juni } = g; g.autumn = false; g.stg.apply(HIGHSUMMER); g.sky.set('sunny'); g.spark.reset(1); g.spark.follow = false; U.uTall.value.set(-16, -73, 44, .5); pl.brolly = false; g.b.noBeam = true; air(g); const R = new Romp(g), S = R.p(0); new Clocks(g, [...scatter(R, 46, 12), ...scatter(R, 20, 40, 6)]); const larks = new Larks(g, R.p(R.L * .47));
  const j0 = g.at(S.x, S.z), t0 = g.at(S.x + 4.4, S.z + 4.6), yw = yawTo(t0, j0); juni.p.root.visible = true; juni.put(j0.x, null, j0.z, yawTo(j0, t0)); pl.put(t0.x, null, t0.z, yw); pl.p.root.visible = true; juni.pose = 'crouch'; juni.p.setFace('laugh'); g.cam.behind(yw, .16);
  // In the dark: long grass, somebody moving about in it, and a lark a long way up. (No voices: a laugh with nobody attached to it is a ghost)
  g.cut = true; g.ui.hud(false); g.audio.level(0, .01); for (let i = 0; i < 5; i++) g.later(.2 + i * .42, () => g.audio.s('grass')); g.later(.7, () => g.audio.s('lark', { v: .9, pan: .3 })); g.later(2.3, () => g.audio.s('lark', { v: .6, pan: -.35 })); await g.ui.card('', 'Last summer', '', 2.7, s => g.wait(s));
  await g.scene_(async () => {
    const f = fwd(yw), s = V(-f.z, 0, f.x), m = j0.clone(); pl.p.gaze = j0.clone().add(V(0, .7, 0)); g.shot(m.clone().addScaledVector(f, -2.3).addScaledVector(s, .55).add(V(0, .66, 0)), m.clone().add(V(0, .62, 0)), m.clone().addScaledVector(f, -1.7).addScaledVector(s, .3).add(V(0, .62, 0)), m.clone().add(V(0, .66, 0)), 5, ease.io, 40, 36); g.fade(0, 1.1); await g.wait(.9); juni.p.play('laugh', { any: true });
    await g.say('Tansy', 'I can SEE you, Juni! I can see your scarf!', 'joy');
    // Up she comes
    juni.pose = 'idle'; g.audio.play('field'); g.audio.level(1, .1); juni.vel.y = 5.2; juni.grounded = false; juni.p.setFace('joy'); g.audio.s('grass'); g.fx.burst(m.clone().add(V(0, .5, 0)), 30, [1.4, 1.3, 1.0], 3.4, .06); g.shot(m.clone().addScaledVector(f, -3.0).addScaledVector(s, 1.2).add(V(0, .55, 0)), m.clone().add(V(0, 1.15, 0)), m.clone().addScaledVector(f, -3.4).addScaledVector(s, 1.4).add(V(0, .7, 0)), m.clone().add(V(0, 1.0, 0)), 2.6, ease.o, 50, 46); await g.wait(.55); juni.pose = 'cheer'; g.say('Juniper', 'Then CATCH me!', 'joy'); await g.wait(1.35); g.hush(); juni.pose = 'idle';
    juni.to(R.p(5), 6.4); juni.st = { plane: true }; pl.p.setFace('joy'); pl.p.play('hop', { any: true }); g.shot(pl.pos.clone().addScaledVector(f, -2.2).addScaledVector(s, .5).add(V(0, 1.55, 0)), R.p(6).setY(j0.y + .4), pl.pos.clone().addScaledVector(f, -3.4).add(V(0, 1.7, 0)), R.p(16).setY(j0.y - 1.4), 1.7, ease.io, 52, 56); await g.wait(1.5);
  }, 'last-summer');
  R.d = 5.5; R.start(); pl.p.gaze = null; g.cam.behind(yawTo(pl.pos, R.p(9)), .14); g.goal('Catch Juniper!', '', () => juni.pos.clone().add(V(0, 1.9, 0)), 'For no reason at all'); g.ui.hint(g.input.mode === 'touch' ? 'Left thumb to run, right thumb to look around' : '{move} to run, move the mouse to look, {jump} to jump', 8);
  R.call = () => g.say('Juniper', ['Come ON, slowcoach!', 'I’m over here!', 'Are you a snail, or what?'][(R.cn = (R.cn || 0) + 1) % 3], 'joy');
  R.at(20, async () => { for (const l of [['Juniper', 'Arms out! You go faster with your arms out!', 'joy'], ['Tansy', 'I’m an ALBATROSS!', 'joy'], ['Juniper', 'Albatrosses don’t have KNEES!', 'laugh']]) { if (R.over) return; await g.say(...l); } if (R.over) return; }).at(R.L * .47 - 5, () => larks.go()).at(R.L * .70, () => { juni.p.play('twirl', { any: true }); });
  await g.until(() => R.done && hyp(pl.pos.x - juni.pos.x, pl.pos.z - juni.pos.z) < 4.6); R.stop(); g.hush(); if (larks.t < 0) larks.go();
  const E = juni.pos.clone(), dir = yawTo(E, pl.pos), c = g.at(E.x, E.z), F = fwd(dir), Sd = V(-F.z, 0, F.x), D = V(.62, 0, -.78);
  await g.scene_(async () => {
    flat(c.x, c.z, 3.6, .8); juni.put(c.x, null, c.z, dir); juni.pose = 'idle'; juni.p.play('offer', { any: true, d: 6 }); juni.p.setFace('laugh'); const q = c.clone().addScaledVector(F, 3.4); pl.put(q.x, null, q.z, dir + Math.PI); pl.st = { plane: true }; pl.p.setFace('joy'); pl.to(c.clone().addScaledVector(F, .3), 6.2);
    g.shot(c.clone().addScaledVector(Sd, 3.6).addScaledVector(F, .9).add(V(0, .95, 0)), c.clone().add(V(0, .86, 0)), c.clone().addScaledVector(Sd, 2.9).addScaledVector(F, .1).add(V(0, .82, 0)), c.clone().add(V(0, .9, 0)), 3.1, ease.io, 46, 42); await g.wait(.52); pl.st = {}; g.audio.s('land'); juni.p.stop();
    const h = g.at(c.x + 1.2, c.z + 1.0);
    await swing(g, juni, pl, c, dir, () => {
      g.audio.s('grass'); g.audio.s('land');
      g.fx.burst(c.clone().add(V(0, .3, 0)), 46, [1.45, 1.3, .9], 3.2, .07);
      g.audio.level(.62, 2.5);
      lie(g, pl, juni, h, 1.1);
      pl.p.setFace('joy'); juni.p.setFace('laugh');
      g.camFn((p, l, e, t) => {
        const a = .4 + t * .05, r = .5;
        p.set(h.x + Math.cos(a) * r, h.y + 3.0 - Math.min(t, 8) * .06, h.z + Math.sin(a) * r);
        l.set(h.x, h.y + .1, h.z);
      }, 40, 46, 42);
    });
    await g.wait(.9); await g.wait(1.6); g.audio.s('sigh', { v: .5 }); pl.p.setFace('happy'); juni.p.setFace('happy'); await g.wait(.7);
    // Clouds
    const o = h.clone().add(V(0, .35, 0)), side = V(-D.z, 0, D.x), mk = (b, n, az, el, s, sd) => { const m = cloudShape(b, n, sd), dv = D.clone().multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)).addScaledVector(side, az).normalize(); m.position.copy(o).addScaledVector(dv, 240); m.scale.setScalar(s); m.lookAt(o); m.material.uniforms.uSc.value = s * 1.35; g.add(m); return m; };
    const sn = mk(SNAIL, 900, .02, .70, 21, 5), gr = mk(GRAN, 1000, -.02, .70, 21, 9); let on = sn; g.each(dt => { for (const m of [sn, gr]) { m.op.value = damp(m.op.value, m === on ? 1 : 0, m === on ? 1.3 : 1.0, dt); m.position.addScaledVector(side, dt * 1.6); } });
    const sky = (dur, z = 0) => g.camFn((p, l, e, t) => { p.copy(o); l.copy(o).add(D).add(V(0, .80 + Math.sin(t * .4) * .006, 0)).addScaledVector(side, .02 + t * .006 + z); }, dur, 50, 47);
    sky(14); await g.wait(1.8); await g.say('Tansy', 'That one’s a snail.', 'happy'); await g.wait(.3); on = gr; await g.wait(1.7); await g.say('Juniper', 'That one’s Gran, doing the washing.', 'happy'); await g.wait(.4);
    pl.p.setFace('joy'); juni.p.setFace('laugh'); g.camFn((p, l, e, t) => { const a = 1.5 + t * .04, r = .42; p.set(h.x + Math.cos(a) * r, h.y + 2.35 - Math.min(t, 9) * .05, h.z + Math.sin(a) * r); l.set(h.x, h.y + .1, h.z); }, 60, 40, 37); await g.wait(1.9); pl.p.setFace('happy'); await g.say('Tansy', 'Let’s still do this when we’re a hundred.', 'happy'); await g.say('Juniper', 'You’ll be a hundred. I’ll be a hundred and six.', 'happy'); await g.wait(.5); await g.say('Juniper', 'Hey. If you ever can’t find me, what do you do?', 'tender'); await g.say('Tansy', 'Whistle!', 'joy'); await g.say('Juniper', 'Go on, then. Count to ten.', 'joy');
  }, 'cloud-shapes');
  // Hide and seek round the great tree
  up(pl); up(juni); flat(0, 0, 0, 0); const tr = V(TREE[0], 0, TREE[1]), away = yawTo(tr, c), /* clear of the roots */ hide = g.at(tr.x - fwd(away).x * 2.95 + fwd(away + 1.57).x * .35, tr.z - fwd(away).z * 2.95 + fwd(away + 1.57).z * .35); juni.put(hide.x, null, hide.z, away); g.phys.hide && 0; const ts = g.at(c.x + 1, c.z + .8); pl.put(ts.x, null, ts.z, yawTo(ts, tr) + .5); g.cam.behind(yawTo(ts, tr) + .35, .12); g.audio.level(.8, 1.5); pl.p.setFace('happy');
  g.goal('Whistle for Juniper', `Press ${g.input.key('call')}`, null, 'She always whistles back'); await g.until(() => g.input.h?.call); pl.p.play('whistle', { any: true }); g.audio.s('whistle', { v: .16, up: 5 }); pl.p.setFace('joy'); g.goal(''); await g.wait(2.6);
  await g.scene_(async () => {
    g.audio.s('whistle', { v: .2, pan: -.3 }); const o = hide.clone(), f = fwd(away), s = fwd(away + 1.57); pl.yawT = yawTo(pl.pos, tr); pl.p.setFace('wow'); g.shot(pl.pos.clone().addScaledVector(fwd(yawTo(pl.pos, tr)), -2.2).add(V(.5, 1.5, 0)), tr.clone().setY(o.y + 1.6), pl.pos.clone().addScaledVector(fwd(yawTo(pl.pos, tr)), -1.6).add(V(.4, 1.35, 0)), tr.clone().setY(o.y + 1.4), 3, ease.io, 48, 42); await g.wait(1.5);
    juni.held = true; let t = 0; const w = g.each(dt => { t += dt; const k = smooth(0, 1.25, t), v = k > 0 && k < 1 ? 2.97 * 6 * (t / 1.25) * (1 - t / 1.25) / 1.25 : 0, yd = Math.atan2(-(s.x * 2.5 + f.x * 1.6), -(s.z * 2.5 + f.z * 1.6)); juni.st = { speed: v }; { const x = o.x + (s.x * 2.5 + f.x * 1.6) * k, z = o.z + (s.z * 2.5 + f.z * 1.6) * k; juni.pos.set(x, heightAt(x, z), z); } juni.yaw = yd + angDiff(yd, away) * smooth(.8, 1.35, t); if (t > 1.3) { juni.pose = 'wave'; } }); juni.p.setFace('joy'); const e = o.clone().addScaledVector(s, 2.5).addScaledVector(f, 1.6); g.shot(e.clone().addScaledVector(f, 4.2).addScaledVector(s, -.6).setY(o.y + 1.0), e.clone().addScaledVector(s, -.5).setY(o.y + .85), e.clone().addScaledVector(f, 3.7).addScaledVector(s, -.5).setY(o.y + 1.05), e.clone().addScaledVector(s, -.5).setY(o.y + .9), 4, ease.io, 42, 39); await g.wait(.95); await g.say('Juniper', 'See? Works every time.', 'joy'); g.off(w); juni.held = false; juni.pose = 'idle'; juni.st = {};
    // Up through the leaves, and round to next year
    const b = e.clone().setY(o.y + 1.2); g.audio.level(.34, 4); g.shot(b.clone().addScaledVector(f, 3.7), b.clone(), b.clone().addScaledVector(f, 4.4).add(V(0, .4, 0)), b.clone().addScaledVector(f, 1.6).add(V(0, 26, 0)), 3.6, ease.io, 42, 50); await g.wait(2.6); await g.fade(1, 1.2);
  }, 'whistle');
  await thisSummer(g);
}
// The same hill, twelve months later. She has the bags with her, and she doesn't put them down
export async function thisSummer(g) {
  const { pl, juni } = g; g.cut = true; g.ui.hud(false); g.stg.set(0); g.sky.set('sunny'); g.spark.set(.92); g.audio.play('field'); g.audio.full(.11); g.audio.level(.6, 1); await g.ui.card('', 'This summer', '', 2.0, s => g.wait(s)); const top = g.at(-7.4, -47.6), dn = V(-16, 0, -58), yw = yawTo(top, dn), f = fwd(yw), s = V(-f.z, 0, f.x), T0 = g.at(top.x - f.x * 7 + s.x * 1.3, top.z - f.z * 7 + s.z * 1.3), J0 = g.at(top.x - s.x * .55, top.z - s.z * .55);
  pl.put(T0.x, null, T0.z, yw); show(juni).put(J0.x, null, J0.z, yw); juni.yawT = pl.yawT = yw;
  const putDown = carryCase(g, juni);
  juni.p.glad = .35; juni.p.setFace('low');
  await g.scene_(async () => {
    const v = top.clone().addScaledVector(f, -4.6).addScaledVector(s, .5); g.shot(v.clone().add(V(0, 5, 0)), v.clone().addScaledVector(f, 30).add(V(0, 26, 0)), v.clone().add(V(0, 1.75, 0)), v.clone().addScaledVector(f, 30).add(V(0, -5.5, 0)), 4.2, ease.io, 52, 50); g.fade(0, 1.4); await g.wait(2.7); pl.p.setFace('joy'); pl.st = { plane: true }; const run = g.at(top.x + f.x * 5.2 + s.x * 1.6, top.z + f.z * 5.2 + s.z * 1.6); pl.to(run, 6.2); await g.wait(1.5); await g.say('Tansy', 'Juni! Come ON! The grass is even TALLER!', 'joy');
    // She smiles. It is a very good smile
    pl.st = {}; pl.face(J0); pl.p.setFace('joy'); pl.p.play('hi', { any: true }); const j = J0.clone(); g.shot(j.clone().addScaledVector(f, 2.0).addScaledVector(s, .55).add(V(0, 1.22, 0)), j.clone().add(V(0, 1.16, 0)), j.clone().addScaledVector(f, 1.75).addScaledVector(s, .42).add(V(0, 1.2, 0)), j.clone().add(V(0, 1.17, 0)), 12, ease.io, 38, 34); juni.p.gaze = pl.pos; juni.p.setFace('mask'); await g.wait(1.0); await g.say('Juniper', 'You go. I’ll watch you from here.', 'mask'); await g.wait(.7);
    // Off she goes again. A few steps, and her arms come down
    const T1 = pl.pos.clone(), far = g.at(T1.x + f.x * 5.6, T1.z + f.z * 5.6); g.shot(T1.clone().addScaledVector(f, -3.2).addScaledVector(s, .8).add(V(0, 1.2, 0)), T1.clone().addScaledVector(f, 4).add(V(0, .5, 0)), T1.clone().addScaledVector(f, -1.2).addScaledVector(s, .9).add(V(0, 1.1, 0)), T1.clone().addScaledVector(f, 5.6).add(V(0, .1, 0)), 5.5, ease.io, 48, 44); pl.st = { plane: true }; pl.p.setFace('joy'); pl.to(far, 5.6); await g.wait(.75); pl.st = {}; pl.p.setFace('calm'); if (pl.goal) pl.goal.speed = 1.7; await g.wait(1.5); pl.goal = null; g.spark.to(.85, 3); await g.wait(.5); pl.face(J0); pl.p.setFace('worry'); await g.wait(1.5);
    // Nobody is looking now
    pl.yawT = yw; g.shot(j.clone().addScaledVector(f, 1.5).addScaledVector(s, -.5).add(V(0, 1.2, 0)), j.clone().add(V(0, 1.16, 0)), j.clone().addScaledVector(f, 1.35).addScaledVector(s, -.4).add(V(0, 1.18, 0)), j.clone().add(V(0, 1.15, 0)), 8, ease.io, 36, 33); juni.p.setFace('mask'); await g.wait(1.5); juni.p.gaze = j.clone().addScaledVector(f, 6).add(V(0, -.6, 0)); juni.p.setFace('low'); g.audio.level(.2, 2.5); await g.wait(1.1); juni.p.play('sigh', { any: true }); g.audio.s('sigh'); await g.wait(2.9); await g.fade(1, 1.5);
  }, 'this-summer');
  putDown(); juni.p.gaze = null; juni.p.setFace('calm'); g.audio.full(1); U.uTall.value.w = 0; g.audio.level(1, 1);
}
// And the autumn after that. The same hill, all gold ------------------------------------------------------------------------------------------
export async function nextAutumn(g, end) {
  const { pl, juni, gran, osk } = g, P = pl.p, Q = juni.p; g.autumn = true; g.cut = true; g.ui.hud(false); g.stg.apply(AUTUMN); g.sky.set('golden'); g.spark.set(.9); g.spark.follow = false; U.uTall.value.set(-16, -73, 44, .5); pl.brolly = false; g.b.noBeam = true; juni.p.glad = 1; g.audio.full(1); g.audio.level(0, .1); g.killY = -20; air(g);
  const R = new Romp(g), top = g.at(-9.2, -49.2), dn = V(-16, 0, -58), yw = yawTo(top, dn), f = fwd(yw), s = V(-f.z, 0, f.x); new Clocks(g, [...scatter(R, 40, 21), ...scatter(R, 18, 43, 6)]); const larks = new Larks(g, R.p(R.L * .47)), pt = (a, h, r) => { const q = top.clone().addScaledVector(f, a).addScaledVector(s, r); q.y = top.y + h; return q; };
  // Under the big tree, somebody has brought the stove
  const T = V(TREE[0], 0, TREE[1]), E0 = R.p(R.L), n = V(E0.x - T.x, 0, E0.z - T.z).normalize(), w = V(-n.z, 0, n.x), by = (a, b) => { const q = T.clone().addScaledVector(n, a).addScaledVector(w, b); return g.at(q.x, q.z); }, so = by(4.3, -2.7), gp = by(3.5, -2.0), op = by(4.6, 4.6), ty = Math.atan2(n.x, n.z); stove(g, so.x, so.y, so.z, ty + Math.PI); g.col(g.phys.cyl(so.x, so.y, so.z, .4, 1.2)); gran.p.root.visible = true; gran.held = false; gran.goal = null; gran.auto = null; gran.st = {}; gran.pose = 'idle'; gran.put(gp.x, null, gp.z, yawTo(gp, E0)); gran.p.setFace('happy'); g.putOsk(op.x, op.y, op.z, yawTo(op, E0) + .5, 'rest'); osk.wake = osk.wk = 1; osk.mood = 'happy'; osk.lookAt = false;
  const down = (q, r) => { const p = g.at(top.x + s.x * r, top.z + s.z * r); q.p.root.visible = true; q.goal = null; q.auto = null; sat(g, q, p.x, p.z, yw); q.yawT = yw; q.p.gaze = null; }; flat(top.x, top.z, 2.7, 1); await g.ui.card('', 'And then it was autumn', '', 2.4, x => g.wait(x));
  await g.scene_(async () => {
    down(pl, .42); down(juni, -.42); P.setFace('happy'); Q.setFace('calm'); const hum = (o = {}) => g.audio.s('hum', { v: .8, ...o }); g.shot(pt(-4.6, 5, .3), pt(26, 26, .3), pt(-3.9, 1.55, .3), pt(30, -5.5, .3), 5, ease.io, 52, 48); g.fade(0, 1.8); await g.wait(3.4); hum(); let k = 0; const sway = g.each(dt => { k += dt; pl.st = { flat: true, lean: Math.sin(k * 1.6) * .28 }; }); await g.wait(3.6);
    // The wind comes up the hill. It smells of leaves
    g.shot(pt(2.0, .95, -1.05), pt(0, .74, -.36), pt(1.7, .92, -.90), pt(0, .76, -.36), 16, ease.io, 38, 33); await g.wait(1.4); Q.gaze = pt(20, 1, -4); g.audio.s('grass'); await g.wait(1.0); Q.play('breath', { any: true }); g.audio.s('breath', { v: .35 }); hum({ n: 3, v: .5 }); await g.wait(1.9); Q.setFace('soft'); await g.wait(1.1); Q.gaze = null; juni.p.gaze = R.p(R.L).setY(top.y - 6); Q.setFace('wow'); await g.wait(1.0);
    // Oh. There you are
    Q.setFace('soft'); g.spark.to(1, 4); g.audio.s('tune', { v: .5, n: 3 }); await g.wait(1.3); Q.setFace('happy'); await g.wait(1.0); Q.gaze = P.J.head.getWorldPosition(V()); await g.wait(1.1); hum({ from: 2, v: .5 });
    await g.say('Juniper', 'I said tomorrow, didn’t I?', 'soft');
    await g.wait(.55);
    // Very quietly, she gets up
    Q.setFace('happy');
    Q.gaze = () => P.J.head.getWorldPosition(V());
    P.gaze = () => Q.J.head.getWorldPosition(V());
    g.shot(pt(3.1, .62, .55), pt(0, .73, -.05), pt(2.8, .60, .45), pt(0, .98, -.05), 1.65, ease.io, 44, 40);
    juni.vel.set(0, 0, 0);
    const lead = g.at(top.x - s.x * .42 + f.x * .3, top.z - s.z * .42 + f.z * .3);
    await riseFromSeat(g, juni, lead, yw - .5, 1.44);
    await g.wait(.16);
    Q.setFace('joy'); await g.say('Juniper', 'Last one to the big tree’s a TURNIP.', 'happy'); g.off(sway); pl.st = { flat: true }; P.setFace('wow'); P.gaze = Q.J.head.getWorldPosition(V()); await g.wait(.45); g.say('Tansy', '…What?', 'wow'); await g.wait(.8); g.hush();
    // And RUNS
    g.audio.play('fieldall'); g.audio.level(1.1, .1); g.audio.s('grass'); Q.gaze = null; Q.setFace('laugh'); juni.st = { plane: true }; juni.to(R.p(9), 7.2); g.fx.burst(juni.pos.clone().add(V(0, .4, 0)), 26, [1.6, 1.0, .4], 3.2, .06); g.shot(pt(-2.6, 1.35, .9), pt(6, .3, -.6), pt(-3.2, 1.5, .9), pt(14, -1.6, -1), 2.6, ease.io, 50, 54); await g.wait(1.1);
    // She is a beat late. Gather her legs under her before she calls out.
    P.gaze = R.p(9).clone().add(V(0, 1, 0));
    pl.vel.set(0, 0, 0);
    g.shot(pt(2.5, .78, 1.0), pt(0, .56, .42), pt(2.7, .85, 1.1), pt(0, .85, .42), 1.2, ease.io, 43, 42);
    await riseFromSeat(g, pl, g.at(top.x + s.x * .42 + f.x * .23, top.z + s.z * .42 + f.z * .23), yw, 1.12);
    P.gaze = null;
    P.setFace('shout');
    await g.say('Tansy', 'That’s not FAIR! You started ALREADY!', 'shout'); P.setFace('laugh');
  }, 'autumn');
  flat(0, 0, 0, 0); pl.held = juni.held = false; R.d = 9.5; R.start(); R.v = 6; g.cam.behind(yawTo(pl.pos, R.p(9)), .14); P.setFace('joy'); g.goal('Last one to the big tree’s a turnip!', '', () => juni.pos.clone().add(V(0, 1.9, 0)), 'For no reason at all'); R.call = () => g.say('Juniper', ['Come ON, turnip!', 'I can’t HEAR you, turnip!'][(R.cn = (R.cn || 0) + 1) % 2], 'joy');
  const line = (k, t) => R.at(R.L * k, () => { g.goal(''); g.ui.verse(t); g.later(4.4, () => g.ui.verse('')); }); line(.16, 'Some days it came back all by itself.'); line(.33, 'Some days it didn’t.'); line(.49, 'Those days, they sat.'); line(.65, 'There was usually soup.'); line(.81, 'And in the evenings, a lamp in the window.'); R.at(R.L * .47 - 5, () => larks.go()).at(R.L * .72, () => { Q.play('twirl', { any: true }); });
  await g.until(() => R.done && hyp(pl.pos.x - juni.pos.x, pl.pos.z - juni.pos.z) < 4.6); R.stop(); g.hush(); g.ui.verse(''); g.goal(''); if (larks.t < 0) larks.go();
  const E = juni.pos.clone(), c = g.at(E.x, E.z), dir = yawTo(E, pl.pos), F = fwd(dir), Sd = V(-F.z, 0, F.x), tr = a => c.clone().addScaledVector(n, a);
  await g.scene_(async () => {
    flat(c.x, c.z, 3.6, .8); juni.put(c.x, null, c.z, dir); juni.pose = 'idle'; Q.setFace('laugh'); Q.play('laugh', { any: true }); const q = c.clone().addScaledVector(F, 3.6); pl.put(q.x, null, q.z, dir + Math.PI); P.setFace('laugh'); pl.to(c.clone().addScaledVector(F, .95), 4.6); { const a = c.clone().addScaledVector(F, .5); g.shot(a.clone().addScaledVector(Sd, 3.2).add(V(0, .95, 0)), a.clone().add(V(0, .88, 0)), a.clone().addScaledVector(Sd, 2.7).add(V(0, .92, 0)), a.clone().add(V(0, .90, 0)), 14, ease.io, 44, 40); }
    await g.wait(.6); await g.say('Juniper', 'TURNIP!', 'shout'); Q.setFace('laugh'); await g.wait(.5); await g.say('Tansy', 'You CHEATED!', 'laugh'); await g.say('Juniper', 'I ALWAYS cheat!', 'laugh'); await g.wait(.4); P.setFace('soft'); await g.say('Tansy', 'You always WIN.', 'tender'); await g.wait(.9);
    Q.play('offer', { any: true, d: 3 }); await g.wait(.5); P.setFace('joy'); pl.to(c.clone().addScaledVector(F, .4), 4); g.shot(c.clone().addScaledVector(Sd, 3.9).addScaledVector(n, 1.4).add(V(0, .95, 0)), c.clone().add(V(0, 1.0, 0)), c.clone().addScaledVector(Sd, 3.3).addScaledVector(n, 1.5).add(V(0, .85, 0)), c.clone().add(V(0, 1.05, 0)), 4, ease.io, 48, 44); await g.wait(.25); Q.stop(); osk.happy = 3; gran.pose = 'wave'; g.later(.6, () => osk.play?.('relax'));
    await swing(g, juni, pl, c, dir, () => {
      g.audio.s('grass'); g.audio.s('land');
      g.fx.burst(c.clone().add(V(0, .3, 0)), 46, [1.6, .9, .35], 3.2, .07);
      lie(g, pl, juni, c.clone(), ty + .9);
      P.setFace('laugh'); Q.setFace('laugh'); gran.pose = 'idle';
      // All of them, and the tree, and the whole valley
      const a0 = Math.atan2(n.x + w.x * .3, n.z + w.z * .3), da = Math.atan2(Math.sin(1.13 - a0), Math.cos(1.13 - a0));
      g.camFn((p, l, e, t) => {
        const a = ease.io(clamp(t / 17)), A = a0 + da * ease.io(clamp(t / 13)), sx = Math.sin(A), sz = Math.cos(A);
        const h = lerp(2.7, 15, a), r = lerp(3.3, 39, a), b = lerp(0, 60, a * a);
        p.set(c.x + sx * r, 0, c.z + sz * r);
        p.y = Math.max(c.y + h, heightAt(p.x, p.z) + 1.4);
        l.set(c.x - sx * b, c.y + lerp(.35, 7, a), c.z - sz * b);
      }, 1e4, 46, 54);
      g.cam.shot.low = 1;
    });
    await g.wait(3.2); await g.say('Gran', 'SOUP!', 'joy'); await g.wait(6.2); await end();
  }, 'turnip');
}
const show = a => { a.p.root.visible = true; return a; };
export { sat, up, lie, swing, air, scatter, Clocks, Larks };
