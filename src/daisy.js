// One daisy, close enough to count the petals of. It can be a bud, or wide open, or give up; and it can change its mind.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, damp, rng, col, TAU } from './util.js';
import { toon, paint, mesh, merge, tube } from './gfx.js';
const N = 17;
let GEO = null, MAT = null;
// A petal lies along +z from its hinge: two shallow grooves, a notched tip, and a blush at the end
function petal() {
  const P = [], C = [], I = [], a = col('#fffaf0'), b = col('#f0a9bf'), d = col('#dfe3c0'), vein = col('#d69283'), q = new THREE.Color(), nu = 11, nv = 10;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv * 2 - 1, w = .0118 * Math.pow(Math.sin(Math.PI * Math.min(.94, .10 + u * .80)), .62), notch = .0035 * smooth(.9, 1, u) * Math.cos(v * 4.4);
    const ripple = Math.cos(v * Math.PI * 4) * Math.sin(u * Math.PI);
    const fold = .0015 * Math.cos(v * Math.PI * 1.3) + .00055 * ripple;
    P.push(v * w, fold + .010 * u * (1 - u) - .0040 * v * v, u * .060 - notch - .003 * v * v * u);
    q.copy(d).lerp(a, smooth(0, .22, u)).lerp(b, smooth(.62, 1, u) * .62 + .10 * (1 - Math.abs(v)) * u);
    q.lerp(vein, (.075 + (j === nv / 2 ? .11 : 0)) * smooth(.94, .12, u) * (1 - ripple * .64));
    C.push(q.r, q.g, q.b);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const o = i * (nv + 1) + j; I.push(o, o + nv + 1, o + 1, o + 1, o + nv + 1, o + nv + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function parts() {
  if (GEO) return GEO; const Q = rng(83), eye = [], dome = new THREE.SphereGeometry(.0165, 16, 10, 0, TAU, 0, 1.75); dome.scale(1, .62, 1); eye.push(paint(dome, '#e9a521', (c, x, y) => c.lerp(col('#f8d24a'), smooth(.002, .010, y))));
  for (let i = 0; i < 90; i++) { const r = Math.sqrt((i + .5) / 90), a = i * 2.39996, b = new THREE.IcosahedronGeometry(.00185 * (1.15 - r * .3), 0); b.translate(Math.cos(a) * r * .0155, .0104 * Math.sqrt(1 - r * r * .9), Math.sin(a) * r * .0155); eye.push(paint(b, r > .62 ? '#ffd95a' : Q() < .5 ? '#f0b52c' : '#e79c1c')); }
  const cup = new THREE.ConeGeometry(.0135, .018, 11, 1, true); cup.rotateX(Math.PI); cup.translate(0, -.008, 0); eye.push(paint(cup, '#5f8f38'));
  const leaf = (L, w) => { const p = [], c = [], ix = [], n = 7, m = 4, a = col('#6fae45'), b = col('#3f7d34'), q = new THREE.Color(); for (let i = 0; i <= n; i++) for (let j = -m; j <= m; j++) { const u = i / n, v = j / m, W = w * Math.sin(Math.PI * Math.pow(u * .96 + .02, 1.25)) * (1 + .16 * Math.sin(u * 26) * Math.abs(v)); p.push(v * W, Math.abs(v) * W * .35 + Math.sin(u * 2.4) * L * .24, u * L); q.copy(b).lerp(a, Math.abs(v) * .8).lerp(col('#a8d070'), j === 0 ? .6 : 0); c.push(q.r, q.g, q.b); } const k = 2 * m + 1; for (let i = 0; i < n; i++) for (let j = 0; j < 2 * m; j++) { const o = i * k + j; ix.push(o, o + k, o + 1, o + 1, o + k, o + k + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  GEO = { petal: petal(), eye: merge(eye), seg: tube([V(0, 0, 0), V(.002, .5, 0), V(0, 1, 0)], .0044, '#6d9f43', 6, 7), leaf: leaf(.095, .021) };
  // A brown multiplier alone leaves the painted greens in the stalk and cup.
  // Apply the valley's ash colour after the vertex paint, before lighting.
  MAT = uWilt => toon({
    key: 'daisy', vc: true, side: THREE.DoubleSide, back: .92, rim: .55,
    uniforms: { uWilt }, fhead: 'uniform float uWilt;',
    frag: 'diffuseColor.rgb = ashen(diffuseColor.rgb, uWilt);'
  });
  return GEO;
}
export class Daisy {
  constructor(g, p, { h = .30, s = 1, seed = 1, lean = 0, lit = 1 } = {}) {
    const G = parts(), Q = rng(seed * 131 + 7);
    // Each flower wilts in turn. Detached petals keep their flower's material.
    this.wilt = { value: 0 };
    const M = this.mats = [MAT(this.wilt), MAT(this.wilt), MAT(this.wilt)];
    this.g = g; this.Q = Q; this.h = h; this.ph = Q() * 9; this.lean = lean; this.base = M.map(m => m.color.clone().multiplyScalar(lit));
    const o = this.o = new THREE.Group(); o.position.copy(p); o.rotation.y = Q() * TAU; o.scale.setScalar(s); g.add(o);
    // A stem in four pieces, so it can bow
    this.j = []; let par = o; for (let i = 0; i < 4; i++) { const q = new THREE.Group(); q.position.y = i ? h / 4 : 0; par.add(q); par = q; this.j.push(q); const m = mesh(G.seg, M[1]); m.scale.set(1.05 - i * .07, h / 4 * 1.04, 1.05 - i * .07); q.add(m); }
    const hd = this.head = new THREE.Group(); hd.position.y = h / 4; par.add(hd); hd.add(mesh(G.eye, M[2]));
    this.pet = Array.from({ length: N }, (_, i) => { const a = (i + Q() * .25) / N * TAU, r = i % 2, q = new THREE.Group(), m = mesh(G.petal, M[0]); q.rotation.order = 'YXZ'; q.rotation.y = a; m.position.z = .0125; m.position.y = .001 - r * .0016; m.scale.set(1, 1, lerp(.90, 1.08, Q())); q.add(m); hd.add(q); return { q, m, r, e: Q(), fell: 0, tw: (Q() - .5) * .3 }; });
    this.lv = [0, 1, 2, 3].map(i => { const m = mesh(G.leaf, M[1]), a = i * 1.7 + Q(); m.rotation.order = 'YXZ'; m.rotation.y = a; m.position.y = .002; const k = lerp(.75, 1.15, Q()); m.scale.setScalar(k); o.add(m); return { m, k }; });
    this.open = 1; this.sad = 0; this.grow = 1; this.nod = 0; this.pose();
  }
  // open: 0 a bud, 1 wide open. sad: 0 well, 1 given up. grow: how far out of the ground it is
  pose() {
    const t = this.g.t + this.ph, k = clamp(this.open, 0, 1.25), s = this.sad, gr = Math.max(.001, this.grow), wv = (Math.sin(t * 1.7) * .035 + Math.sin(t * 2.9 + 1) * .014) * (1 - s * .6), bow = this.lean + s * 1.9 + this.nod + lerp(.16, 0, k);
    this.j.forEach((q, i) => { q.rotation.x = wv + bow * [.06, .14, .30, .50][i] * (i ? 1 : .6); q.rotation.z = Math.sin(t * 1.3 + 2) * .02; q.position.y = i ? this.h / 4 * gr : 0; q.children[0].scale.y = this.h / 4 * 1.04 * gr; }); this.head.position.y = this.h / 4 * gr; this.head.scale.setScalar(smooth(.1, .8, gr) * lerp(1, .86, s)); this.head.rotation.x = .34 * (1 - s) + s * .5;
    // Each petal opens at a slightly different time. Their tips lag the stem in the wind.
    for (const p of this.pet) {
      if (p.fell) continue;
      const u = clamp(k * 1.35 - p.e * .35, 0, 1.2);
      const up = lerp(1.42, .10 + p.r * .13, u) - s * lerp(1.0, 1.55, p.e);
      const breeze = Math.sin(t * 2.9 + p.q.rotation.y - p.e * .4) * u * (1 - s);
      p.q.rotation.x = -up + breeze * .045;
      p.q.rotation.z = p.tw * (u + s * 2) + breeze * .023;
      p.m.scale.x = lerp(.55, 1, clamp(u)) * lerp(1, .62, s);
    }
    for (const l of this.lv) { l.m.rotation.x = -lerp(.55, -.12, s) * 1 + .05 * Math.sin(t * 1.4 + l.k * 9); l.m.scale.setScalar(l.k * smooth(0, .7, gr) * lerp(1, .8, s)); }
    // The surviving daisy droops a little (.22) before the sunrise.
    this.wilt.value = smooth(.22, .83, s);
    const brown = [[.50, .44, .40], [.46, .40, .36], [.42, .36, .34]]; this.mats.forEach((m, i) => { const b = this.base[i]; m.color.setRGB(lerp(b.r, b.r * brown[i][0], s), lerp(b.g, b.g * brown[i][1], s), lerp(b.b, b.b * brown[i][2], s)); });
  }
  // Where its face is
  face(out = V()) { return this.head.getWorldPosition(out); }
  // A petal comes away
  shed(i) {
    const petal = this.pet[i % N];
    if (petal.fell) return;
    petal.fell = 1;
    const m = petal.m, g = this.g, phase = this.Q() * TAU;
    g.scene.attach(m); g.scope.o.push(m);
    const start = m.position.clone(), spin = m.quaternion.clone(), axis = V(.7, .2, .45).normalize();
    const up = V(0, 1, 0), bend = new THREE.Quaternion(), x = start.x + .12 * Math.cos(phase), z = start.z + .10 * Math.sin(phase);
    // Rest along the actual slope beneath the landing point. A flat constant
    // height here left the uphill tips buried and the downhill ones in the air.
    const end = g.at(x, z), reach = .05;
    const normal = V(end.y - g.at(x + reach, z).y, reach, end.y - g.at(x, z + reach).y).normalize();
    const rest = new THREE.Quaternion().setFromUnitVectors(up, normal).multiply(bend.setFromAxisAngle(up, phase));
    end.addScaledVector(normal, .005 * m.scale.y);
    const duration = clamp((start.y - end.y) / .17, .55, 1.8);
    let elapsed = 0;
    const drift = g.each(dt => {
      elapsed += dt;
      const u = clamp(elapsed / duration), arc = Math.sin(u * Math.PI);
      m.position.lerpVectors(start, end, u);
      m.position.x += Math.sin(phase + u * 6) * arc * .044;
      m.position.z += Math.cos(phase + u * 6) * arc * .038;
      m.position.y += arc * .018;
      const settle = smooth(.30, .97, u);
      m.quaternion.copy(spin).slerp(rest, settle).multiply(bend.setFromAxisAngle(axis, arc * 1.25 * (1 - settle)));
      if (u === 1) g.off(drift);
    });
  }
  update() { if (this.o.visible) this.pose(); }
}
// A whole hillside of them. Much simpler flowers, each coming up out of the ground when the life gets to where it stands: list is [x, y, z, height, yaw, tint]
let FIELD = null;
function simple() {
  if (FIELD) return FIELD; const l = [], up = .62, pet = (i, r) => { const P = [], C = [], I = [], a = col('#fffaf0'), b = col('#f3b4c6'), d = col('#dfe3c0'), q = new THREE.Color(), nu = 4; for (let k = 0; k <= nu; k++) for (const v of [-1, 0, 1]) { const u = k / nu, w = .0122 * Math.pow(Math.sin(Math.PI * Math.min(.93, .10 + u * .80)), .62); P.push(v * w, .008 * u * (1 - u) * 2 - .004 * v * v, .0125 + u * .060); q.copy(d).lerp(a, smooth(0, .22, u)).lerp(b, smooth(.62, 1, u) * .5); C.push(q.r, q.g, q.b); } for (let k = 0; k < nu; k++) for (let j = 0; j < 2; j++) { const o = k * 3 + j; I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.rotateX(-(.10 + r * .13)); g.rotateY(i / 15 * TAU); g.computeVertexNormals(); return g; };
  for (let i = 0; i < 15; i++) l.push(pet(i, i % 2)); const dome = new THREE.SphereGeometry(.0165, 10, 6, 0, TAU, 0, 1.75); dome.scale(1, .62, 1); l.push(paint(dome, '#e9a521', (c, x, y) => c.lerp(col('#f8d24a'), smooth(.002, .010, y)))); for (const g of l) { g.scale(1.25, 1.25, 1.25); g.rotateX(up); g.translate(0, 1, .035); }
  return FIELD = { head: merge(l), stem: merge([tube([V(0, 0, 0), V(.002, .55, -.012), V(0, .90, 0), V(0, .99, .030)], .0044, '#6d9f43', 7, 5), ...[0, 2.2, 4.1].map(a => { const P = [], C = [], I = []; for (let k = 0; k <= 4; k++) for (const v of [-1, 0, 1]) { const u = k / 4, w = .021 * Math.sin(Math.PI * (u * .96 + .02)); P.push(v * w, .01 + Math.abs(v) * w * .35 + Math.sin(u * 2.4) * .10, u * .095); const c = col('#4b8c38'); C.push(c.r, c.g, c.b); } for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) { const o = k * 3 + j; I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.rotateY(a); g.computeVertexNormals(); return g; })]) };
}
export class Meadow {
  constructor(g, list) {
    const G = simple(), mk = (q, k) => { const m = new THREE.InstancedMesh(q, toon({ key: k, vc: true, side: THREE.DoubleSide, back: .92, rim: .5 }), list.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = false; g.add(m); return m; };
    this.g = g; this.h = mk(G.head, 'daisy'); this.s = mk(G.stem, 'daisy'); const c = new THREE.Color(); this.L = list.map(([x, y, z, h, yaw, t = '#ffffff'], i) => { this.h.setColorAt(i, c.set(t)); return { p: V(x, y, z), h, yaw, lag: (i * .618) % 1 * .55, ph: i * 1.7, s: lerp(.8, 1.25, (i * .381) % 1) }; }); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.S = V(); this.P = V(); this.update();
  }
  update() {
    const B = this.g.blight, t = this.g.t, M = this.M, H = V(); this.L.forEach((o, i) => { const b = B.on ? B.born(o.p.x, o.p.z) - .75 - o.lag : 9, k = b <= 0 ? 0 : 1 - Math.exp(-3.4 * b) * Math.cos(6.2 * b), hd = b <= .35 ? 0 : 1 - Math.exp(-3.8 * (b - .35)) * Math.cos(5.4 * (b - .35)), w = Math.sin(t * 1.6 + o.p.x * .9 + o.p.z * .7) * .07 + Math.sin(t * 2.7 + o.ph) * .03;
      this.E.set(w + .05, o.yaw, Math.cos(t * 1.3 + o.ph) * .04); this.Q.setFromEuler(this.E); const s = Math.max(1e-4, k), sh = Math.max(1e-4, hd) * o.s; this.S.set(1.5 * o.s, o.h * s, 1.5 * o.s).multiplyScalar(k > 0 ? 1 : 1e-4); this.s.setMatrixAt(i, M.compose(o.p, this.Q, this.S));
      // The flower sits on the end of its stem: its own size, whatever height it has got to
      H.set(0, o.h * s - 1.25 * sh, 0).applyQuaternion(this.Q).add(o.p); this.S.set(sh, sh, sh).multiplyScalar(1.25); this.h.setMatrixAt(i, M.compose(H, this.Q, this.S)); });
    this.h.instanceMatrix.needsUpdate = this.s.instanceMatrix.needsUpdate = true;
  }
}
