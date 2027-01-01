// Real petals and real leaves, for the moments when a handful of them goes up in the air. Each one is a small curved thing that tumbles,
// swings from side to side on its way down, and settles: on the grass it lies still, on the water it floats
import * as THREE from 'three';
import { toon, U } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth } from './util.js';
import { heightAt } from './terrain.js';
const R = Math.random;
function blade(leaf) {
  const NU = 4, NV = 6, P = [], T = [], C = [], ix = []; for (let i = 0; i <= NV; i++) for (let j = 0; j <= NU; j++) { const y = i / NV, u = j / NU * 2 - 1, w = leaf ? .30 * Math.pow(Math.sin(Math.PI * Math.min(1, y * .94 + .03)), .8) : .40 * Math.pow(Math.sin(Math.PI * Math.min(1, y * .72 + .12)), .75); P.push(u * w, (leaf ? .10 * Math.abs(u) * w * 2 : .16 * u * u) + .16 * (y - .5) ** 2, y - .5); T.push(u, y); const k = leaf ? .72 + .28 * Math.abs(u) + .12 * y : lerp(.86, 1.12, y); C.push(k, k, k); }
  for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const a = i * (NU + 1) + j, b = a + NU + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Flutter {
  constructor(g, n = 160, { leaf = false, glow = 0 } = {}) {
    this.g = g; this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ p: V(), v: V(), l: 0, m: 1, s: .1, a: V(), w: V(), y: 0, on: false, lie: 0 })); const m = this.m = new THREE.InstancedMesh(blade(leaf), toon({ key: leaf ? 'leafbit' : 'petalbit', vc: true, side: THREE.DoubleSide, back: .7, rim: .3, uniforms: { uGw: { value: glow } }, fhead: 'uniform float uGw;', post: 'outgoingLight+=diffuseColor.rgb*uGw;' }), n);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; this.M = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, this.M); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.S = V(); this.c = new THREE.Color(); m.visible = false; g.add(m); g.each(dt => this.upd(dt));
  }
  add(p, v, s, c, l = 5) { const i = this.i = (this.i + 1) % this.n, o = this.d[i]; o.p.copy(p); o.v.copy(v); o.s = s * (.75 + R() * .5); o.l = o.m = l * (.8 + R() * .4); o.on = true; o.lie = 0; o.a.set(R() * TAU, R() * TAU, R() * TAU); o.w.set(2 + R() * 4, 1 + R() * 2, 2 + R() * 4); o.ph = R() * TAU; o.y = Math.max(heightAt(p.x, p.z), this.g.water.level) + .03; o.wet = heightAt(p.x, p.z) < this.g.water.level; this.m.setColorAt(i, this.c.set(c).multiplyScalar(.9 + R() * .2)); this.m.instanceColor.needsUpdate = true; this.m.visible = true; }
  // A whole armful at once, thrown up and out
  burst(p, n, cols, { r = .4, up = 3, out = 2.2, s = .2, l = 5, dir } = {}) { for (let i = 0; i < n; i++) { const a = R() * TAU, k = Math.sqrt(R()); this.add(V(p.x + Math.cos(a) * r * k, p.y + R() * r * .5, p.z + Math.sin(a) * r * k), V(Math.cos(a) * out * (.3 + k), up * (.5 + R() * .7), Math.sin(a) * out * (.3 + k)).add(dir || V()), s, cols[i % cols.length], l); } }
  upd(dt) {
    if (!this.m.visible) return; let any = false; const t = this.g.t, wd = U.uWind.value * .35; this.d.forEach((o, i) => { if (!o.on) return; any = true; o.l -= dt; if (o.l <= 0) o.on = false;
      if (!o.lie) { const sw = Math.sin(t * 3.1 + o.ph); o.v.x = damp(o.v.x, wd + sw * .75, 2.4, dt); o.v.z = damp(o.v.z, wd * .4 + Math.cos(t * 2.6 + o.ph * 2) * .6, 2.4, dt); o.v.y = damp(o.v.y, -.62 - .35 * Math.abs(sw), 2.2, dt); o.p.addScaledVector(o.v, dt); const f = clamp(o.v.length() * .5, .35, 2); o.a.x += o.w.x * f * dt; o.a.y += o.w.y * dt; o.a.z += o.w.z * f * dt; if (o.p.y < o.y && o.v.y < 0) { o.p.y = o.y; o.lie = 1; if (o.wet && R() < .3) this.g.fx.ring(o.p, .25, .9); } }
      else { o.a.x = damp(o.a.x, Math.round(o.a.x / TAU) * TAU, 6, dt); o.a.z = damp(o.a.z, Math.round(o.a.z / TAU) * TAU, 6, dt); if (o.wet) { o.p.x += wd * .35 * dt; o.p.z += Math.sin(t * .6 + o.ph) * .05 * dt; o.p.y = o.y + Math.sin(t * 1.7 + o.ph) * .012; o.a.y += .1 * dt; } }
      const k = o.s * smooth(0, .8, o.l) * smooth(0, .12, o.m - o.l); this.M.compose(o.p, this.Q.setFromEuler(this.E.set(o.a.x, o.a.y, o.a.z)), this.S.setScalar(Math.max(k, 1e-4))); this.m.setMatrixAt(i, this.M); }); this.m.instanceMatrix.needsUpdate = true; if (!any) this.m.visible = false;
  }
}
