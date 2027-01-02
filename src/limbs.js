// Contact between hands, clothing and the posed body, plus a low-resolution
// cloth mesh that follows the shoulders and gathers over the sleeves.
import * as THREE from 'three';
import { swingCoat, clearCoat } from './coat.js';
import { V, TAU, clamp, damp, lerp, smooth } from './util.js';
const PI = Math.PI, AZ = 48, EL = 24, RY = 34, UP = V(0, 1, 0), M4 = () => new THREE.Matrix4(), Q4 = () => new THREE.Quaternion();
const ORDER = [['hips'], ['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'], ...['L', 'R'].flatMap(k => [['sh' + k, 'chest'], ['arm' + k, 'sh' + k], ['fore' + k, 'arm' + k], ['hand' + k, 'fore' + k], ['leg' + k, 'hips'], ['shin' + k, 'leg' + k], ['foot' + k, 'shin' + k]])];
const seg = (p, a, b, out) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, h = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / Math.max(1e-9, x * x + y * y + z * z)); out.set(a.x + x * h, a.y + y * h, a.z + z * h); return h; };
// The farthest-out points of a cloud, a few of them, evenly spread
const spread = (P, n) => { if (!P.length) return []; const out = [], d = P.map(() => 1e9); let k = 0, m = -1; const c = P.reduce((a, p) => a.add(p), V()).divideScalar(P.length); P.forEach((p, i) => { const q = p.distanceToSquared(c); if (q > m) { m = q; k = i; } }); while (out.length < n) { out.push(P[k]); let b = -1, j = 0; P.forEach((p, i) => { d[i] = Math.min(d[i], p.distanceToSquared(P[k])); if (d[i] > b) { b = d[i]; j = i; } }); if (b < 1e-7) break; k = j; } return out; };
// A curled fingertip or the edge of a thumb can be the closest part of the
// hand. Keep the support points of the palm and fingers in the sample set.
function handSamples(points) {
  const samples = spread(points, 15);
  if (!samples.length) return samples;
  const dir = V();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    for (const tilt of [-.45, 0, .45]) {
      dir.set(Math.sin(a), tilt, Math.cos(a));
      let best = points[0];
      for (const p of points) if (p.dot(dir) > best.dot(dir)) best = p;
      if (!samples.some(p => p.distanceToSquared(best) < .006 ** 2)) samples.push(best);
    }
  }
  const length = points.reduce((m, p) => Math.max(m, -p.y), 0);
  // The thumb can catch the hem as the arm passes beside the thigh.
  // Sample its inside edge between the web and the tip.
  let thumb = null;
  for (const p of points) if (p.z < 0 && Math.abs(-p.y / length - .41) < .022 &&
    (!thumb || Math.abs(p.x) > Math.abs(thumb.x))) thumb = p;
  if (thumb && !samples.includes(thumb)) samples.push(thumb);
  // The narrow lip of the shorts can touch the outside of the palm
  // between its knuckles and wrist, particularly when settling into a seat.
  for (const f of [.24, .40]) {
    let best = null;
    for (const p of points) if (Math.abs(-p.y / length - f) < .055 && (!best || p.z > best.z)) best = p;
    if (best && !samples.includes(best)) samples.push(best);
  }
  return samples;
}
// How far out something reaches in every direction: rows by columns, the columns running right round
class Shell {
  constructor(rows, cols = AZ) { this.n = rows; this.m = cols; this.d = new Float32Array(rows * cols); }
  put(v, az, r) { const i = clamp(Math.round(v * (this.n - 1)), 0, this.n - 1), j = ((Math.round((az / TAU + .5) * this.m) % this.m) + this.m) % this.m, k = i * this.m + j; if (r > this.d[k]) this.d[k] = r; }
  fill(lo) { const { n, m, d } = this; for (let it = 0; it < 14; it++) { const e = d.slice(); let left = 0; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (d[i * m + j] > 0) continue; let s = 0, c = 0; for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const y = i + a; if (y < 0 || y >= n) continue; const q = d[y * m + (j + b + m) % m]; if (q > 0) { s += q; c++; } } if (c) e[i * m + j] = s / c; else left++; } d.set(e); if (!left) break; } for (let i = 0; i < d.length; i++) if (!(d[i] > 0)) d[i] = lo; const e = d.slice(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const g = (a, b) => e[clamp(i + a, 0, n - 1) * m + (j + b + m) % m]; d[i * m + j] = Math.max(e[i * m + j] * .985, (g(0, 0) * 2 + g(0, 1) + g(0, -1) + g(1, 0) + g(-1, 0)) / 6); } return this; }
  at(v, az) { const y = clamp(v) * (this.n - 1), i = Math.min(this.n - 2, y | 0), f = y - i, x = (az / TAU + .5) * this.m, j = Math.floor(x), g = x - j, m = this.m, a = ((j % m) + m) % m, b = (a + 1) % m, d = this.d; return lerp(lerp(d[i * m + a], d[i * m + b], g), lerp(d[(i + 1) * m + a], d[(i + 1) * m + b], g), f); }
}
const T1 = V(), T2 = V(), T3 = V(), T4 = V(), T5 = V(), T6 = V(), T7 = V(), D1 = V(), D2 = V(), D3 = V(), q1 = Q4(), q2 = Q4(), q3 = Q4();
export class Limbs {
  constructor(P, BN, skinG, clothG, cape) {
    this.P = P; const J = this.J = P.J, o = this.o = P.o; this.M = Object.fromEntries(ORDER.map(([n]) => [n, M4()])); this.I = { hips: M4(), spine: M4(), chest: M4(), head: M4() }; this.bind = Object.fromEntries(ORDER.map(([n]) => [n, V(...J[n].userData.w)])); void J;
    // Head and hair
    const HR = o.HR, C = this.HC = V(0, P.HY, 0), H = this.head = new Shell(EL), v = V(), sph = (x, y, z) => { const r = Math.hypot(x, y, z); return [Math.asin(clamp(y / r, -1, 1)) / PI + .5, Math.atan2(x, -z), r]; }; { const p = P.headM.geometry.attributes.position; for (let i = 0; i < p.count; i++) H.put(...sph(p.getX(i) * HR, p.getY(i) * HR, p.getZ(i) * HR)); const h = P.hairM.geometry.attributes.position; for (let i = 0; i < h.count; i++) { v.fromBufferAttribute(h, i).sub(C); const [e, a, r] = sph(v.x, v.y, v.z); if (r > HR * 1.42 || v.y < -.62 * HR || Math.abs(a) < 1.30 && e < .545) continue; H.put(e, a, r * .955); } H.fill(HR); }
    // Body: what she wears round her middle, and what hangs below it
    const y0 = this.y0 = o.hip - .02, y1 = this.y1 = o.neck + .035, B = this.body = new Shell(RY), s0 = this.s0 = .26, s1 = this.s1 = o.hip + .06, K = this.skirt = new Shell(20), hand = { L: [], R: [] }, fore = { L: [], R: [] };
    // Legs, with whatever she has on them: how thick each one is, all the way down and all the way round. Baggy trousers are not a stick
    const G2 = this.legs = { L: [new Shell(12, 24), new Shell(12, 24)], R: [new Shell(12, 24), new Shell(12, 24)] };
    for (const g of [skinG, clothG]) { const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, cg = g.attributes.cg; for (let i = 0; i < p.count; i++) { let b = 0, w = -1; for (let j = 0; j < 4; j++) { const q = sw.array[i * 4 + j]; if (q > w) { w = q; b = si.array[i * 4 + j]; } } const n = BN[b], x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, -z); const net = cg && cg.getX(i) >= 0; if (net && !cape.open) continue; if (!net) { const q = /^(?:leg|shin|foot|kne)([LR])$/.exec(n); if (q) { const k = q[1], A = this.bind['leg' + k], B = this.bind['shin' + k], X = x - A.x, Z = z - A.z, R = Math.hypot(X, Z), az = Math.atan2(X, -Z); if (R < .112 && y > this.bind['foot' + k].y - .01) { const u = (A.y - y) / o.th, w2 = (B.y - y) / o.sh; if (u > .12 && u < 1.12) G2[k][0].put(u, az, R); if (w2 > -.12) G2[k][1].put(w2, az, R); } } } if (n === 'hips' || n === 'spine' || n === 'chest' || n === 'neck') { if (y > y0 && y < y1) B.put((y - y0) / (y1 - y0), a, r); } if ((n === 'hips' || n.startsWith('leg') || n.startsWith('shin') && r > .1) && y > s0 && y < s1) K.put((y - s0) / (s1 - s0), a, r); const m = /^(hand|fore)([LR])$/.exec(n); if (m && w > .75) {
        const point = V(x, y, z).sub(this.bind[n]);
        if (g === skinG) point.vertex = i;
        (m[1] === 'hand' ? hand : fore)[m[2]].push(point);
      } } }
    B.fill(.05); K.fill(.05); for (const k of ['L', 'R']) for (const s of G2[k]) s.fill(.045); this.LI = { L: [M4(), M4()], R: [M4(), M4()] }; { let r = 0, n = 0; for (const k of ['L', 'R']) for (let a = -.6; a <= .61; a += .3) { r += Math.max(G2[k][0].at(.97, a), G2[k][1].at(.04, a)); n++; } this.rK = r / n; r = n = 0; for (const k of ['L', 'R']) for (let a = -.6; a <= .61; a += .3) { r += G2[k][1].at(.24, a); n++; } this.rS = r / n; } this.hp = { L: handSamples(hand.L), R: handSamples(hand.R) }; this.fp = { L: spread(fore.L, 12), R: spread(fore.R, 12) }; { const f = fore.L.filter(p => p.y < -.03 && p.y > -o.fa + .02).map(p => Math.hypot(p.x, p.z)).sort((a, b) => a - b); this.rF = f[f.length * .9 | 0] || .03; } this.L1 = o.ua - .012; this.L2 = o.fa; this.kn = .078 * HR / .13; this.rH = .021 * HR / .13;
    this.arm = { L: this.mk(), R: this.mk() }; this.net = cape ? new Cape(this, clothG, cape) : null; this.cape = this.net?.open ? null : this.net;
  }
  mk() { return { a: V(), E: V(), W: V(), E0: V(), W0: V(), K: V(), pole: V(), hq: Q4(), aq: Q4(), fq: Q4(), fq0: Q4(), sq: Q4(), D: V(), De: V(), fix: V(), bend: V() }; }
  // Every bone in her own space, straight from the pose: nothing here waits for the world to be worked out
  fk() { for (const [n, p] of ORDER) { const b = this.J[n]; b.updateMatrix(); p ? this.M[n].multiplyMatrices(this.M[p], b.matrix) : this.M[n].copy(b.matrix); } for (const n in this.I) this.I[n].copy(this.M[n]).invert(); for (const k of ['L', 'R']) { this.LI[k][0].copy(this.M['leg' + k]).invert(); this.LI[k][1].copy(this.M['shin' + k]).invert(); }
    // Walking and running change the knee positions after the authored pose.
    // Use the final joints for clearance even when the character is standing.
    const M = this.M;
    this.legTop = .12 + Math.max(M.legL.elements[13], M.legR.elements[13],
      M.shinL.elements[13], M.shinR.elements[13], M.footL.elements[13], M.footR.elements[13]);
  }
  // How far a point is inside a leg (thigh 0, shin 1), and which way is out, in that bone's own space
  leg(p, k, j, q) {
    const L = j ? this.o.sh : this.o.th;
    q.copy(p).applyMatrix4(this.LI[k][j]);
    const u = -q.y / L, end = u < 0 ? q.y : u > 1 ? q.y + L : 0;
    if (j && u > 1) return -1;
    q.y = end;
    // No leg sample exceeds .112, with up to .023 extra room for the cape.
    if (q.lengthSq() > .14 ** 2) return -1;
    const r = q.length(), d = this.legs[k][j].at(clamp(u), Math.atan2(q.x, -q.z)) - r;
    if (r < 1e-4) q.set(0, 0, -1);
    else q.multiplyScalar(1 / r);
    return d;
  }
  // For the glitch hunter: how deep hands and arms are in the legs, the body and the head, and how deep the legs are in the cape
  clipDepth() { const D = V(), q = V(), p = V(), R = { 'hand in leg': 0, 'arm in leg': 0, 'hand in body': 0, 'arm in body': 0, 'knee in cape': 0 }; this.fk(); for (const k of ['L', 'R']) for (const [P, b, n] of [[this.hp[k], 'hand', 'hand'], [this.fp[k], 'fore', 'arm']]) for (const v of P) { p.copy(v).applyMatrix4(this.M[b + k]); if (p.y < this.legTop) for (const kk of ['L', 'R']) for (const j of [0, 1]) R[n + ' in leg'] = Math.max(R[n + ' in leg'], this.leg(p, kk, j, q)); const was = this.nolegs; this.nolegs = true; D.set(0, 0, 0); R[n + ' in body'] = Math.max(R[n + ' in body'], this.out(p, 0, D)); this.nolegs = was; } const C = this.cape; if (C && this.stand < .5) for (let i = C.NA * 3; i < C.N; i++) { p.set(C.P[i * 3], C.P[i * 3 + 1], C.P[i * 3 + 2]); for (const k of ['L', 'R']) for (const j of [0, 1]) R['knee in cape'] = Math.max(R['knee in cape'], this.leg(p, k, j, q)); } return R; }
  // How deep a point is in her, and the way out. Adds to D, weighted by depth, and returns the depth
  out(p, m, D, w = 1) {
    let deep = 0; const o = this.o;
    { const q = T1.copy(p).applyMatrix4(this.I.head).sub(this.HC), r = q.length(); if (r < o.HR * 1.6 && r > 1e-4) { const d = this.head.at(Math.asin(clamp(q.y / r, -1, 1)) / PI + .5, Math.atan2(q.x, -q.z)) + m - r; if (d > 0) { q.multiplyScalar(d * d * w / r).transformDirectionKeep(this.M.head); D.add(q); deep = Math.max(deep, d); } } }
    { const c = T1.copy(p).applyMatrix4(this.I.chest).add(this.bind.chest), wc = smooth(o.chest - .06, o.chest + .05, c.y); if (wc > 0) deep = Math.max(deep, this.ring(this.body, this.y0, this.y1, c, 'chest', wc * w, m, D)); if (wc < 1) { const s = T2.copy(p).applyMatrix4(this.I.spine).add(this.bind.spine), ws = smooth(o.spine - .04, o.spine + .06, s.y); if (ws > 0) deep = Math.max(deep, this.ring(this.body, this.y0, this.y1, s, 'spine', ws * (1 - wc) * w, m, D)); if (ws < 1) { const h = T3.copy(p).applyMatrix4(this.I.hips).add(this.bind.hips); deep = Math.max(deep, this.ring(this.body, this.y0, this.y1, h, 'hips', (1 - ws) * (1 - wc) * w, m, D)); if (this.stand > .01) deep = Math.max(deep, this.ring(this.skirt, this.s0, this.s1, h, 'hips', this.stand * w, m, D)); } } }
    if (p.y < this.legTop && !this.nolegs) for (const k of ['L', 'R']) for (const j of [0, 1]) { const d = this.leg(p, k, j, T3) + m; if (d > 0) { T3.transformDirectionKeep(this.M[(j ? 'shin' : 'leg') + k]); D.addScaledVector(T3, d * d * w); deep = Math.max(deep, d * w); } }
    return deep;
  }
  ring(S, a, b, q, bone, w, m, D) { if (q.y < a - .01 || q.y > b + .02 || w <= 0) return 0; const r = Math.hypot(q.x, q.z), e = smooth(b + .02, b - .01, q.y) * smooth(a - .01, a + .01, q.y), d = (S.at((q.y - a) / (b - a), Math.atan2(q.x, -q.z)) + m) * e - r; if (d <= 0) return 0; if (r < 1e-4) q.set(0, 0, -1); else q.set(q.x / r, 0, q.z / r); q.multiplyScalar(d * d * w).transformDirectionKeep(this.M[bone]); D.add(q); return d * w; }
  elbow(A) {
    const d = T1.subVectors(A.W, A.a);
    const D = clamp(d.length(), Math.abs(this.L1 - this.L2) + .012, (this.L1 + this.L2) * .99999);
    if (d.lengthSq() < 1e-10) d.set(0, -1, 0).applyQuaternion(A.aq);
    d.normalize();
    A.W.copy(A.a).addScaledVector(d, D);
    const u = (this.L1 ** 2 - this.L2 ** 2 + D * D) / (2 * D);
    const e = Math.sqrt(Math.max(0, this.L1 ** 2 - u * u));
    const bend = T2.copy(A.pole).addScaledVector(d, -A.pole.dot(d));
    // Use the local elbow plane through full extension to keep the same bend direction.
    if (bend.lengthSq() < 1e-7) {
      bend.set(0, 0, 1).applyQuaternion(A.aq);
      bend.addScaledVector(d, -bend.dot(d));
      if (bend.lengthSq() < 1e-7) bend.set(1, 0, 0).applyQuaternion(A.aq).cross(d);
    }
    A.E.copy(A.a).addScaledVector(d, u).addScaledVector(bend.normalize(), e);
  }
  // In a self-hug, one sleeve goes above the other. Route both elbows
  // around the ribs before solving contact so they cannot swap over.
  cross(A, side, w) {
    const high = side < 0, M = this.M.chest;
    // Juniper's upper sleeve has to sweep past the coat placket before
    // folding inwards. Leave room for the cuff through the shiver.
    const coat = high && this.P.who === 'juniper';
    const elbow = (coat ? T4.set(-.19, -.475, -.92)
      : T4.set(side * .115, high ? -.536 : -.844, high ? -.837 : -.526))
      .transformDirection(M).multiplyScalar(this.L1).add(A.a);
    const level = high ? .055 : -.385;
    const wrist = T3.set(-side * .85, level - side * this.P.cur.rub * .14, coat ? -.51 : high ? -.423 : -.56)
      .transformDirection(M).multiplyScalar(this.L2).add(elbow);
    A.W.lerp(wrist, w);
    // Arc out around the coat on the way in and back out again.
    if (this.P.who === 'juniper' && w < 1) {
      A.W.addScaledVector(T3.set(0, 0, -1).transformDirection(M), .043 * 4 * w * (1 - w));
    }
    A.pole.copy(A.E).lerp(elbow, w).sub(T5.addVectors(A.a, A.W).multiplyScalar(.5)).normalize();
    this.set(A);
    A.E0.copy(A.E);
    A.W0.copy(A.W);
  }
  // Look at the pose, and move only what is somewhere it should not be
  update(dt) {
    this.fk(); const C = this.P.cur, M = this.M; this.stand = smooth(.85, .40, Math.max(Math.abs(C.lL || 0), Math.abs(C.lR || 0), Math.abs(C.kL || 0) * .7 * (1 - (this.P.ik || 0)), Math.abs(C.kR || 0) * .7 * (1 - (this.P.ik || 0)))); let moved = false; this.deep = 0;
    for (const k of ['L', 'R']) { const A = this.arm[k]; A.a.setFromMatrixPosition(M['arm' + k]); A.E.setFromMatrixPosition(M['fore' + k]); A.W.setFromMatrixPosition(M['hand' + k]); A.E0.copy(A.E); A.W0.copy(A.W); A.sq.setFromRotationMatrix(M['sh' + k]); A.aq.setFromRotationMatrix(M['arm' + k]); A.fq.setFromRotationMatrix(M['fore' + k]); A.fq0.copy(A.fq); A.hq.setFromRotationMatrix(M['hand' + k]); A.pole.subVectors(A.E, T1.addVectors(A.a, A.W).multiplyScalar(.5)); if (A.pole.lengthSq() < 1e-6) A.pole.set(0, 0, 1).applyQuaternion(A.aq); A.pole.normalize(); }
    if (this.off) { this.net?.update(dt); return; }
    const folded = this.folded = smooth(.08, .94, C.hug || 0) * (1 - smooth(.08, .32, Math.max(this.P.hw.L, this.P.hw.R)));
    if (folded > 0) {
      this.cross(this.arm.L, -1, folded);
      this.cross(this.arm.R, 1, folded);
      moved = true;
    }
    // Seed each solve with the previous contact. A smoothing pass at the end
    // would pull the fingers back through a surface during fast gestures.
    const keep = this.fresh ? 0 : Math.exp(-Math.min(dt, .06) * 18);
    this.fresh = false;
    for (const k of ['L', 'R']) {
      const A = this.arm[k];
      if (!keep || A.fix.lengthSq() + A.bend.lengthSq() < 1e-7) continue;
      const span = A.W.distanceTo(A.a);
      A.W.addScaledVector(A.fix, keep);
      // Let a straight arm sweep back along the reach arc. Following its
      // chord would briefly bend the elbow into the head on alternate frames.
      const arc = smooth(.90, .99, span / (this.L1 + this.L2));
      if (arc > 0) {
        T6.subVectors(A.W, A.a);
        if (T6.length() < span) A.W.lerp(T6.setLength(span).add(A.a), arc);
      }
      A.pole.copy(A.E).addScaledVector(A.bend, keep).sub(T5.addVectors(A.a, A.W).multiplyScalar(.5)).normalize();
      this.set(A);
      moved = true;
    }
    this.solve(moved);
    this.net?.update(dt);
  }
  solve(moved, contacts) {
    for (let it = 0; it < 10; it++) {
      let any = 0; for (const k of ['L', 'R']) {
        const A = this.arm[k]; A.D.set(0, 0, 0); A.De.set(0, 0, 0); let dh = 0, df = 0; const str = smooth(.86, .97, A.W.distanceTo(A.a) / (this.L1 + this.L2));
        for (const p of this.hp[k]) {
          T7.copy(p).applyQuaternion(A.hq).add(A.W);
          dh = Math.max(dh, this.out(T7, .006, A.D));
          if (contacts) dh = Math.max(dh, contacts.depth(T7, A.D));
        }
        // At full extension a little elbow rotation sweeps the whole cuff
        // across the hair. Allow room for the ink and the next frame of sway.
        const cuffGap = .0015 + .0065 * str * smooth(.02, .10, A.E.y - A.a.y);
        for (const p of this.fp[k]) { const h = clamp(-p.y / this.L2), far = smooth(.25, .70, h); T7.copy(p).applyQuaternion(A.fq).add(A.E); D2.set(0, 0, 0); let d = this.out(T7, cuffGap, D2); if (contacts) d = Math.max(d, contacts.depth(T7, D2)); if (d > 0) { A.D.addScaledVector(D2, Math.max(far, .15 + .85 * str)); A.De.addScaledVector(D2, 1 - far); df = Math.max(df, d * lerp(1, 1.7, str * (1 - far))); } }
        const d = Math.max(dh, df); if (it === 0) this.deep = Math.max(this.deep, d); any = Math.max(any, d); if (A.D.lengthSq() > 1e-16) A.W.add(A.D.setLength(Math.max(dh, df * .9))); if (A.De.lengthSq() > 1e-16) { T6.copy(A.E).add(A.De.setLength(df)); A.pole.copy(T6).sub(T5.addVectors(A.a, A.W).multiplyScalar(.5)).normalize(); } if (d > 0) { moved = true; this.set(A); }
      }
      // One arm and the other
      { const L = this.arm.L, R = this.arm.R, rf = Math.min(.040, this.rF), KL = L.K.set(0, -this.kn, 0).applyQuaternion(L.hq).add(L.W), KR = R.K.set(0, -this.kn, 0).applyQuaternion(R.hq).add(R.W); let bd = 0; D3.set(0, 0, 0); for (const [a, b, r] of [[L.E, L.W, rf], [L.W, KL, this.rH]]) for (const [c, d, s] of [[R.E, R.W, rf], [R.W, KR, this.rH]]) { near(a, b, c, d, T1, T2); T3.subVectors(T1, T2); const l = T3.length(), q = r + s - l; if (q > 0) { if (l < .004) T3.set(-.3, .2, -1); D3.addScaledVector(T3.normalize(), q * q); bd = Math.max(bd, q); } } if (bd > 0) { any = Math.max(any, bd); D3.setLength(bd * .5); L.W.add(D3); R.W.sub(D3); this.set(L); this.set(R); moved = true; } }
      if (any < .0012) break;
    }
    for (const k of ['L', 'R']) {
      const A = this.arm[k];
      A.fix.subVectors(A.W, A.W0);
      A.bend.subVectors(A.E, A.E0);
    }
    if (moved) { for (const k of ['L', 'R']) { const A = this.arm[k], J = this.J; q1.copy(A.sq).invert(); J['arm' + k].quaternion.copy(q1.multiply(A.aq)); q1.copy(A.aq).invert(); J['fore' + k].quaternion.copy(q1.multiply(A.fq)); q1.copy(A.fq).invert(); J['hand' + k].quaternion.copy(q1.multiply(A.hq)); } this.fk(); }
  }
  // New elbow and wrist: turn the bones the shortest way to get there, and leave the hand facing as it was
  set(A) { this.elbow(A); T5.subVectors(A.E, A.a).normalize(); D1.set(0, -1, 0).applyQuaternion(A.aq); A.aq.premultiply(q2.setFromUnitVectors(D1, T5)); T5.subVectors(A.W, A.E).normalize(); D1.set(0, -1, 0).applyQuaternion(A.fq); A.fq.premultiply(q3.setFromUnitVectors(D1, T5)); }
}
THREE.Vector3.prototype.transformDirectionKeep = function (m) { const { x, y, z } = this, e = m.elements; return this.set(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z); };
// The closest points of two straight pieces
const u0 = V(), v0 = V(), w0 = V();
function near(a, b, c, d, P, Q) { u0.subVectors(b, a); v0.subVectors(d, c); w0.subVectors(a, c); const A = u0.dot(u0), B = u0.dot(v0), C = v0.dot(v0), D = u0.dot(w0), E = v0.dot(w0), den = A * C - B * B; let s = den > 1e-9 ? clamp((B * E - C * D) / den) : .5, t = clamp((B * s + E) / Math.max(C, 1e-9)); s = clamp((B * t - D) / Math.max(A, 1e-9)); P.copy(a).addScaledVector(u0, s); Q.copy(c).addScaledVector(v0, t); }
// The cape: a coarse net of points over the real thing. It works out where an arm comes out, gathers the hem up to there,
// keeps the cloth on top of the arm above that and behind it below, and hands the difference to the shader
export const CAPEV = `#ifdef CAPEN\n{ if(cg.x>=0.){ vec2 cu=vec2(cg.x+.5*uCgS.x,(cg.y*(uCgS.y-1.)+.5)/uCgS.y); transformed+=texture2D(uCgO,cu).xyz; vNormal=normalize(vNormal+normalMatrix*texture2D(uCgN,cu).xyz); } }\n#else\nif(cg.x>=0.){ vec2 cu=vec2(cg.x+.5*uCgS.x,(cg.y*(uCgS.y-1.)+.5)/uCgS.y); transformed+=texture2D(uCgO,cu).xyz; }\n#endif\n`;
export const CAPEH = 'attribute vec2 cg;uniform sampler2D uCgO,uCgN;uniform vec2 uCgS;';
class Cape {
  constructor(L, G, info) {
    this.L = L; const { base, m, sub, n } = info, open = this.open = !!info.open, NA = this.NA = n / 2 + (open ? 1 : 0),  NT = this.NT = 11, N = NA * NT, A = G.attributes; this.N = N; this.B = new Float32Array(N * 3); this.si = new Uint8Array(N * 4); this.sw = new Float32Array(N * 4); this.wy = new Float32Array(N); void m;
    for (let r = 0; r < NT; r++) for (let c = 0; c < NA; c++) { const i = base + Math.round(r / (NT - 1) * sub) * m + c * 2, k = r * NA + c; for (let j = 0; j < 3; j++) this.B[k * 3 + j] = A.position.array[i * 3 + j]; for (let j = 0; j < 4; j++) { this.si[k * 4 + j] = A.skinIndex.array[i * 4 + j]; this.sw[k * 4 + j] = A.skinWeight.array[i * 4 + j]; } this.wy[k] = A.sway.array[i]; }
    this.S = new Float32Array(N * 3); this.P = new Float32Array(N * 3); this.Nm = new Float32Array(N * 3); this.O = new Float32Array(N * 3); this.O2 = new Float32Array(N * 3); this.Of = new Float32Array(N * 3); this.bm = info.BN.map(() => new Float32Array(12)); this.BN = info.BN; this.sgn = 1; this.ex = { L: { t: 1, k: 0, X: V(), o: V() }, R: { t: 1, k: 0, X: V(), o: V() } };
    const tx = () => { const t = new THREE.DataTexture(new Uint16Array(N * 4), NA, NT, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; this.tO = tx(); this.tN = tx(); this.P.set(this.B); this.normals(this.B, this.Nm); { let s = 0; for (let i = 0; i < N; i++) s += this.Nm[i * 3] * this.B[i * 3] + this.Nm[i * 3 + 2] * this.B[i * 3 + 2]; this.sgn = s < 0 ? -1 : 1; } this.first = true; this.rest = 0;
    this.rU = .064; this.cuff = L.o.h < 1.3 ? .022 : .012; this.rF = Math.min(.040, L.rF) + (L.o.h < 1.3 ? .004 : .011); this.pt = Array.from({ length: 11 }, () => V());
  }
  // The next column along: right round a cape, but a coat has two edges
  at(c) { const { NA } = this; return this.open ? c < 0 ? 0 : c >= NA ? NA - 1 : c : (c + NA) % NA; }
  normals(P, N) { const { NA, NT } = this; for (let r = 0; r < NT; r++) for (let c = 0; c < NA; c++) { const k = (r * NA + c) * 3, a = (r * NA + this.at(c + 1)) * 3, b = (r * NA + this.at(c - 1)) * 3, u = (Math.max(0, r - 1) * NA + c) * 3, d = (Math.min(NT - 1, r + 1) * NA + c) * 3, ax = P[a] - P[b], ay = P[a + 1] - P[b + 1], az = P[a + 2] - P[b + 2], bx = P[d] - P[u], by = P[d + 1] - P[u + 1], bz = P[d + 2] - P[u + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = (this.sgn || 1) / Math.max(1e-9, Math.hypot(x, y, z)); N[k] = x * l; N[k + 1] = y * l; N[k + 2] = z * l; } }
  update(dt) {
    const { L, B, S, P, NA, NT, N, Nm, O, O2, Of, bm } = this, sB = L.P.u.uSwB.value; let moving = 0;
    // The cloth as the bones alone would have it
    for (let b = 0; b < bm.length; b++) { if (!L.M[this.BN[b]]) continue; const e = L.M[this.BN[b]].elements, w = L.bind[this.BN[b]], q = bm[b]; q[0] = e[0]; q[1] = e[4]; q[2] = e[8]; q[3] = e[12] - e[0] * w.x - e[4] * w.y - e[8] * w.z; q[4] = e[1]; q[5] = e[5]; q[6] = e[9]; q[7] = e[13] - e[1] * w.x - e[5] * w.y - e[9] * w.z; q[8] = e[2]; q[9] = e[6]; q[10] = e[10]; q[11] = e[14] - e[2] * w.x - e[6] * w.y - e[10] * w.z; }
    for (let i = 0; i < N; i++) { const w = this.wy[i], x = B[i * 3] + sB.x * w, y = B[i * 3 + 1] + sB.y * w * .6, z = B[i * 3 + 2] + sB.z * w; let X = 0, Y = 0, Z = 0; for (let j = 0; j < 4; j++) { const k = this.sw[i * 4 + j]; if (!k) continue; const q = bm[this.si[i * 4 + j]]; X += k * (q[0] * x + q[1] * y + q[2] * z + q[3]); Y += k * (q[4] * x + q[5] * y + q[6] * z + q[7]); Z += k * (q[8] * x + q[9] * y + q[10] * z + q[11]); } S[i * 3] = X; S[i * 3 + 1] = Y; S[i * 3 + 2] = Z; }
    this.normals(S, Nm); const cx = L.M.chest.elements[12], cz = L.M.chest.elements[14];
    const riding = !this.open && L.P.pose === 'ride';
    const gather = !this.open && !riding;
    // Where each arm comes out
    if (this.open) swingCoat(this, dt); else for (const k of ['L', 'R']) {
      const A = L.arm[k], x = this.ex[k], a = T1.setFromMatrixPosition(L.M['arm' + k]).clone(), E = T2.setFromMatrixPosition(L.M['fore' + k]).clone(), W = T3.setFromMatrixPosition(L.M['hand' + k]).clone(), K = T4.set(0, -L.kn, 0).applyMatrix4(L.M['hand' + k]).clone(), pt = this.pt; x.a = a; x.E = E; x.W = W; x.K = K; void A;
      if (riding) {
        x.k = 0;
        // Let a raised wrist clear the hem. The previous reach remains
        // active while the arm eases back down to the saddle.
        x.free = L.P.hl[k]?.overCape ? smooth(-.12, .015, W.y - a.y) * smooth(.02, .35, L.P.hw[k]) : 0;
        continue;
      }
      pt[0].lerpVectors(a, E, .55); pt[1].lerpVectors(a, E, .75); pt[2].lerpVectors(a, E, .90); pt[3].copy(E); for (let i = 1; i < 5; i++) pt[3 + i].lerpVectors(E, W, i * .22); pt[8].copy(W); pt[9].lerpVectors(W, K, .5); pt[10].copy(K);
      let hit = -1, pv = null; x.lo = null; for (let i = 10; i >= 0; i--) { const q = this.where(pt[i]); const inside = q.sd < (i < 3 ? this.rU * .5 : this.rF * .4) && !(q.r > NT - 1.35 && pt[i].y < q.y); if (inside) { hit = i; if (i === 10) { x.h = 1.01; break; } const f = clamp((q.sd - this.rF * .4) / Math.min(-1e-4, q.sd - pv.sd)); x.nt = lerp(q.r, pv.r, f) / (NT - 1); x.nX = (x.nX || V()).lerpVectors(pt[i], pt[i + 1], f); x.h = (i + f) / 10; break; } pv = { ...q }; }
      const on = hit >= 0 && hit < 10; if (hit < 0) { x.nt = pv.r / (NT - 1); x.nX = (x.nX || V()).copy(pt[0]); x.h = 0; } const go = on || hit < 0 && pv.r < NT - 1.6; const kT = go ? smooth(.97, .86, x.nt) : 0; if (go) { if (x.k < .02) { x.X.copy(x.nX); x.t = x.nt; } else { const f = this.first ? 1 : 1 - Math.exp(-dt * 16); x.X.lerp(x.nX, f); x.t += (x.nt - x.t) * f; } } x.k = this.first ? kT : damp(x.k, kT, 15, dt); x.o.set(x.X.x - cx, 0, x.X.z - cz); x.r = x.o.length(); x.o.multiplyScalar(1 / Math.max(1e-4, x.r));
      // The elbows have already emerged when the arms cross. A fingertip
      // meeting the far side of the cape must not become a second exit.
      if (L.folded) {
        x.h = lerp(x.h, .30, L.folded);
        x.k = Math.max(x.k, L.folded);
      }
      moving += x.k;
    }
    // Gather each column of the net up to the arm it has to clear
    if (riding) this.rideDrape();
    const hem = (NT - 1) * NA * 3; if (gather) for (let c = 0; c < NA; c++) { let s = 1; for (const k of ['L', 'R']) { const x = this.ex[k]; if (x.k < .004) continue; const hx = S[hem + c * 3] - cx, hz = S[hem + c * 3 + 2] - cz, along = hx * x.o.x + hz * x.o.z; if (along < 0) continue; const m = Math.abs((hx * x.o.z - hz * x.o.x)) * clamp(x.r / Math.max(along, .02), .5, 1.1); const w = x.k * smooth(this.rF * 3.6, this.rF * .8, m); s = Math.min(s, lerp(1, clamp(x.t - .05, .40, 1), w)); }
      // Crossing the arms lifts the front of the cape onto the upper sleeve.
      if (L.folded) {
        const f = L.folded * smooth(.115, -.070, B[hem + c * 3 + 2]);
        s = Math.min(s, lerp(1, .43, f));
      }
      for (let r = 0; r < NT; r++) { const t = r / (NT - 1), q = t < .2 ? t : .2 + (t - .2) * (s - .2) / .8, y = q * (NT - 1), i = Math.min(NT - 2, y | 0), f = y - i, k = (r * NA + c) * 3, a = (i * NA + c) * 3, b = a + NA * 3, g = (1 - s) * smooth(.15, .7, t) * (.022 + .008 * Math.sin(t * 15 + c)); for (let j = 0; j < 3; j++) P[k + j] = lerp(S[a + j], S[b + j], f) + Nm[k + j] * g; } }
    // Down on the floor, and it has laps and knees and elbows to fall over, it is hung properly: see drape()
    const down = this.dn = !gather ? 0 : damp(this.dn || 0, /^(sit|kneel|kneelhug|crouch)$/.test(L.P.pose) ? 1 : 0, 7, dt); if (gather) this.push(cx, cz, 2); if (down > .01) { this.drape(dt, cx, cz); const k = smooth(0, 1, down), X = this.X; for (let i = NA; i < N; i++) for (let j = i * 3; j < i * 3 + 3; j++) P[j] = lerp(P[j], X[j], k); } else this.hung = false;
    for (let i = 0; i < N * 3; i++) O[i] = P[i] - S[i];
    // Cloth does not turn corners in the space of one stitch
    for (let it = 0; it < 2; it++) { for (let r = 0; r < NT; r++) for (let c = 0; c < NA; c++) { const k = (r * NA + c) * 3, a = (r * NA + this.at(c + 1)) * 3, b = (r * NA + this.at(c - 1)) * 3, u = (Math.max(0, r - 1) * NA + c) * 3, d = (Math.min(NT - 1, r + 1) * NA + c) * 3; for (let j = 0; j < 3; j++) O2[k + j] = O[k + j] * .40 + (O[a + j] + O[b + j] + O[u + j] + O[d + j]) * .15; } O.set(O2); }
    for (let i = 0; i < N * 3; i++) P[i] = S[i] + O[i]; if (down > .5) { const p = this.cp ||= V(); for (let i = NA * 2; i < N; i++) { p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (this.keep(p, cx, cz, .007)) { P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; } } } else if (gather) this.push(cx, cz, 1);
    // As the knees fold up, carry the hem with them for the first beat.
    // Let it return to its slower follow-through as she settles.
    const landing = L.P.pose === 'sit' ? 1 - smooth(.72, 1, L.P.settle) : 0;
    // Follow a rising knee promptly, also through crouches and the
    // umbrella tumble. A falling knee leaves the fabric free to settle.
    const lift = Math.max(L.P.cur.lL || 0, L.P.cur.lR || 0);
    const rising = smooth(.24, 2.4, (lift - (this.lift ?? lift)) / Math.max(.001, dt));
    this.lift = lift;
    const carry = !this.open ? rising * (1 - L.stand) : 0;
    const rate = L.P.pose === 'ride' ? 52 : 24 + Math.max(landing, carry) * 60;
    const f = this.first ? 1 : 1 - Math.exp(-dt * rate); let big = 0; for (let i = 0; i < N * 3; i++) { Of[i] += (P[i] - S[i] - Of[i]) * f; P[i] = S[i] + Of[i]; big = Math.max(big, Math.abs(Of[i])); }
    if (this.open) clearCoat(this);
    const cloth = L.P.hands?.L?.cloth || L.P.hands?.R?.cloth;
    if (cloth) cloth(this);
    // The hem can settle between the knees while sitting or catch on
    // a bent leg as the umbrella opens. Leave a little ease after the
    // wind and pose offsets blend. Only the fabric moves.
    const pose = L.P.pose;
    if (!this.open && L.stand < .9 && (pose === 'sit' || pose === 'fall' || pose === 'glide')) {
      const point = this.hemPoint ||= V(), normal = this.hemNormal ||= V();
      for (let i = 3 * NA; i < N; i++) {
        const j = i * 3;
        point.fromArray(P, j);
        if (point.y > L.legTop + .03) continue;
        let moved = false;
        for (const side of ['L', 'R']) for (let part = 0; part < 2; ++part) {
          const lift = L.leg(point, side, part, normal) + .005;
          if (lift <= 0) continue;
          normal.transformDirectionKeep(L.M[(part ? 'shin' : 'leg') + side]);
          normal.y = Math.max(normal.y, .46);
          point.addScaledVector(normal.normalize(), lift);
          moved = true;
        }
        if (moved) {
          point.toArray(P, j);
          for (let c = j; c < j + 3; c++) Of[c] = P[c] - S[c];
        }
      }
    }
    this.first = false; if (big < 1e-5 && this.rest) return; this.rest = big < 1e-5; this.normals(P, O2); const h = THREE.DataUtils.toHalfFloat, a = this.tO.image.data, b = this.tN.image.data; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { a[i * 4 + j] = h(Of[i * 3 + j]); b[i * 4 + j] = h(O2[i * 3 + j] - Nm[i * 3 + j]); } this.tO.needsUpdate = this.tN.needsUpdate = true; void moving;
  }
  // The cape rests on the riding arms. For an overhead gesture it
  // gathers on the upper sleeve while the forearm swings clear.
  rideDrape() {
    const { S, B, P, NA, NT, ex } = this;
    const cx = (ex.L.a.x + ex.R.a.x) * .5, cz = (ex.L.a.z + ex.R.a.z) * .5;
    P.set(S);
    for (let r = 1; r < NT; r++) for (let c = 0; c < NA; c++) {
      const j = (r * NA + c) * 3;
      const hem = ((NT - 1) * NA + c) * 3;
      // Bring the hem forward with the shoulders under wind pressure,
      // keeping the neckline attached and the back free to billow.
      const front = smooth(.125, -.045, B[hem + 2]) * smooth(1.8, 5, r);
      P[j] = lerp(S[j], cx + B[j] * 1.1, front);
      P[j + 2] = lerp(S[j + 2], cz + B[j + 2] * .86, front);
      let top = P[j + 1] + .022 * front * smooth(0, -.12, B[hem + 2]) * smooth(2, 10, r);
      for (let side = 0; side < 2; side++) {
        const arm = side ? ex.R : ex.L;
        const free = arm.free;
        if (free) {
          const sideWeight = smooth(.045, .19, (side ? 1 : -1) * B[hem]);
          const gather = free * sideWeight * smooth(1, 10, r);
          P[j] = lerp(P[j], arm.a.x + (side ? .043 : -.043), gather);
          P[j + 2] = lerp(P[j + 2], arm.a.z + B[j + 2] * .6, gather);
        }
        for (let part = 0; part < 3; part++) {
          // Slide the last supporting point down the arm continuously.
          const support = clamp(3 - free * 2.69 - part);
          if (!support) break;
          const a = part === 0 ? arm.a : part === 1 ? arm.E : arm.W;
          const b = part === 0 ? arm.E : part === 1 ? arm.W : arm.K;
          const x = P[j] - a.x, z = P[j + 2] - a.z;
          const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y;
          // A soft arch above each segment, widest over the sleeve.
          // Its maximum along the bone is at t. This stays continuous
          // when support passes from elbow to wrist during a release.
          const R = part === 0 ? .066 : part === 1 ? .057 : .049;
          const ease = R * 1.21;
          const t = clamp((x * dx + z * dz + dy * ease) / Math.max(1e-6, dx * dx + dz * dz), 0, support);
          const u = x - t * dx, v = z - t * dz;
          top = Math.max(top, a.y + t * dy + R - (u * u + v * v) / (2 * ease));
        }
      }
      P[j + 1] = lerp(P[j + 1], top, smooth(1.6, 4.4, r));
    }
  }
  // Cloth, hanging: held at the collar, pulled down by its own weight, as long and as wide as it was cut, and kept out of whoever is wearing it
  drape(dt, cx, cz) {
    const { S, P, N, NA, NT, B } = this, X = this.X ||= new Float32Array(N * 3), Y = this.Xp ||= new Float32Array(N * 3), p = this.cp ||= V(); let n = 2, h = Math.min(dt, .034) / 2;
    if (!this.Lv) { const d = (a, b) => Math.hypot(B[a * 3] - B[b * 3], B[a * 3 + 1] - B[b * 3 + 1], B[a * 3 + 2] - B[b * 3 + 2]), E = []; for (let r = 1; r < NT; r++) for (let c = 0; c < NA; c++) { const k = r * NA + c, e = r * NA + this.at(c + 1); if (r < NT - 1) E.push([k, k + NA, d(k, k + NA), 1, .30]); if (r < NT - 2) E.push([k, k + 2 * NA, d(k, k + 2 * NA) * .86, 0, .22]); if (e === k) continue; if (r < NT - 1) { E.push([k, e + NA, d(k, e + NA) * 1.06, .5, 0], [e, k + NA, d(e, k + NA) * 1.06, .5, 0]); } if (r > 1) E.push([k, e, d(k, e), .8, .12]); if (r > 1) { const e2 = r * NA + this.at(c + 2); if (e2 !== e) E.push([k, e2, d(k, e2) * .80, 0, .10]); } } this.Lv = { a: Uint16Array.from(E, e => e[0]), b: Uint16Array.from(E, e => e[1]), l: Float32Array.from(E, e => e[2]), s: Float32Array.from(E, e => e[3]), c: Float32Array.from(E, e => e[4]), n: E.length }; }
    { let far = 0; if (this.hung) for (let c = 0; c < NA; c += 4) { const k = (NA + c) * 3; far = Math.max(far, Math.hypot(X[k] - S[k], X[k + 1] - S[k + 1], X[k + 2] - S[k + 2])); } if (!this.hung || far > .12) { X.set(P); Y.set(P); n = 26; h = .012; this.hung = true; } }
    const { a: EA, b: EB, l: EL, s: ES, c: EC, n: EN } = this.Lv, pin = NA * 2, g = 7 * h * h;
    for (let st = 0; st < n; st++) {
      for (let i = 0; i < pin * 3; i++) X[i] = Y[i] = S[i];
      for (let i = pin; i < N; i++) { const k = i * 3; let x = X[k] - Y[k], y = X[k + 1] - Y[k + 1], z = X[k + 2] - Y[k + 2]; const l = Math.hypot(x, y, z), m = l > .02 ? .02 / l * .9 : .9; x *= m; y *= m; z *= m; Y[k] = X[k]; Y[k + 1] = X[k + 1]; Y[k + 2] = X[k + 2]; const w = i < NA * 3 ? .30 : .012; X[k] += x + (S[k] - X[k]) * w; X[k + 1] += y - g + (S[k + 1] - X[k + 1]) * w * .5; X[k + 2] += z + (S[k + 2] - X[k + 2]) * w; }
      for (let it = 0; it < 5; it++) for (let e = 0; e < EN; e++) { const i = EA[e] * 3, j = EB[e] * 3, x = X[j] - X[i], y = X[j + 1] - X[i + 1], z = X[j + 2] - X[i + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, L0 = EL[e], q = l > L0 ? ES[e] : EC[e]; if (!q) continue; const f = (l - L0) / l * q, wi = i < pin * 3 ? 0 : j < pin * 3 ? 1 : .5, wj = j < pin * 3 ? 0 : 1 - wi; X[i] += x * f * wi; X[i + 1] += y * f * wi; X[i + 2] += z * f * wi; X[j] -= x * f * wj; X[j + 1] -= y * f * wj; X[j + 2] -= z * f * wj; }
      for (let i = pin; i < N; i++) { const k = i * 3; p.set(X[k], X[k + 1], X[k + 2]); if (!this.keep(p, cx, cz, .008)) continue; X[k] = p.x; X[k + 1] = p.y; X[k + 2] = p.z; for (let j = 0; j < 3; j++) Y[k + j] += (X[k + j] - Y[k + j]) * .7; }
    }
  }
  // Keep one point of it outside her arms, her legs, her body and the floor. It goes over things, not under them
  keep(p, cx, cz, m) {
    const { L } = this, c = T2, d = T3; let ch = false, ox = p.x - cx, oz = p.z - cz; const r = Math.max(1e-4, Math.hypot(ox, oz)); ox /= r; oz /= r;
    { const b = L.bind.chest, q = T4.copy(p).applyMatrix4(L.I.chest).add(b); let M = L.M.chest, bb = b; if (q.y < L.o.chest - .03) { q.copy(p).applyMatrix4(L.I.hips).add(L.bind.hips); M = L.M.hips; bb = L.bind.hips; } if (q.y > L.y0 && q.y < L.y1) { const rr = Math.hypot(q.x, q.z), need = L.body.at((q.y - L.y0) / (L.y1 - L.y0), Math.atan2(q.x, -q.z)) + .010 + m; if (rr < need && rr > 1e-4) { q.x *= need / rr; q.z *= need / rr; p.copy(q.sub(bb).applyMatrix4(M)); ch = true; } } }
    for (const k of ['L', 'R']) for (const j of [0, 1]) { const q = L.leg(p, k, j, d) + .015 + m; if (q <= 0) continue; d.transformDirectionKeep(L.M[(j ? 'shin' : 'leg') + k]); if (!this.open && d.y < .35) { d.y = .35; d.normalize(); } p.addScaledVector(d, Math.min(.03, q * 1.1)); ch = true; }
    if (!this.open) for (const k of ['L', 'R']) { const x = this.ex[k]; for (let s = 0; s < 3; s++) { const a = s === 0 ? x.a : s === 1 ? x.E : x.W, b = s === 0 ? x.E : s === 1 ? x.W : x.K, h = seg(p, a, b, c); if (s === 0 && h <= .02 || s === 2 && h >= 1) continue; const rr = (s === 0 ? lerp(this.rU, this.rF + .010 + this.cuff * .5, h) : s === 1 ? this.rF + .006 + this.cuff * smooth(.42, .22, h) : L.rH + .006) + m; d.subVectors(p, c); const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, flat = smooth(.85, .55, Math.abs(by) / Math.max(1e-5, Math.hypot(bx, by, bz))), lat = Math.hypot(d.x, d.z); let l = d.length();
      if (d.y < 0 && flat > .5 && lat < rr * .55 && d.y > -.11) { p.y = c.y + Math.sqrt(Math.max(0, rr * rr - lat * lat)); ch = true; continue; } if (l >= rr) continue; if (d.y < 0) d.y *= 1 - flat; const q = d.x * ox + d.z * oz; if (q < 0) { d.x -= ox * q * 1.6; d.z -= oz * q * 1.6; } l = d.length(); if (l < 1e-5) { d.set(ox, .5, oz); l = d.length(); } p.copy(c).addScaledVector(d, rr / l); ch = true; } }
    if (p.y < .014 && (!L.P.seatOn || p.z > -.06 && p.y > -.06)) { p.y = .014; ch = true; } return ch;
  }
  // The nearest bit of cape to a point: which row, how far in front of the cloth, and how high
  where(p) { const { S, Nm, NA, NT } = this; let b = 1e9, n = 0; for (let i = NA; i < this.N; i++) { const x = p.x - S[i * 3], y = p.y - S[i * 3 + 1], z = p.z - S[i * 3 + 2], d = x * x + y * y + z * z; if (d < b) { b = d; n = i; } } const r = n / NA | 0, k = n * 3, u = (Math.max(0, r - 1) * NA + n % NA) * 3, d = (Math.min(NT - 1, r + 1) * NA + n % NA) * 3, x = p.x - S[k], y = p.y - S[k + 1], z = p.z - S[k + 2], ex = S[d] - S[u], ey = S[d + 1] - S[u + 1], ez = S[d + 2] - S[u + 2]; return { sd: x * Nm[k] + y * Nm[k + 1] + z * Nm[k + 2], r: clamp(r + clamp((x * ex + y * ey + z * ez) / Math.max(1e-9, ex * ex + ey * ey + ez * ez) * 2, -.5, .5), 0, NT - 1), y: S[k + 1] }; }
  push(cx, cz, its) {
    const { P, N, NA, L } = this, p = T1, c = T2, d = T3; for (let it = 0; it < its; it++) for (let i = NA * 2; i < N; i++) {
      p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let ox = p.x - cx, oz = p.z - cz; const r = Math.max(1e-4, Math.hypot(ox, oz)); ox /= r; oz /= r; let ch = false;
      for (const k of ['L', 'R']) {
        const x = this.ex[k];
        // On top of the arm for as long as the arm is under it
        for (const [a, b, r0, h0, h1] of [[x.a, x.E, this.rU, 0, .55], [x.E, x.W, this.rF, .3, .8]]) { const h = seg(p, a, b, c), at = lerp(h0, h1, h); if (at > (x.k > .3 ? x.h : 1.01) || h <= 0 && a === x.a) continue; const rr = r0 + (a === x.E ? this.cuff * smooth(.30, .12, h) : 0); d.subVectors(p, c); let l = d.length(); if (l > rr) continue; const q = d.x * ox + d.z * oz; if (q < rr * .35) { d.x += ox * (rr * .35 - q); d.z += oz * (rr * .35 - q); } if (d.y < 0 && b.y > a.y - .06) d.y *= .3; l = d.length(); if (l < 1e-5) continue; const w = smooth(0, .15, h) || 1; p.copy(c).addScaledVector(d, lerp(1, rr / l, w)); ch = true; }
        // Behind it, or resting on it, once it is out
        if (x.k > .01) for (const [a, b, rr, h0, h1] of [[x.E, x.W, this.rF, .3, .8], [x.W, x.K, this.rF, .8, 1]]) { const h = seg(p, a, b, c); if (lerp(h0, h1, h) < x.h - .02) continue; d.subVectors(p, c); const q = d.x * ox + d.z * oz, lat = Math.hypot(d.x - ox * q, d.z - oz * q, d.y); if (lat < rr && q > -rr && q < .10) { const inn = -Math.sqrt(Math.max(0, rr * rr - lat * lat)), upw = d.y > rr * .3 && q < rr * .6; if (upw) { const need = Math.sqrt(Math.max(0, rr * rr - q * q)); if (need > d.y) p.y += (need - d.y) * x.k; } else { p.x += ox * (inn - q) * x.k; p.z += oz * (inn - q) * x.k; } ch = true; } }
      }
      // Over her knees when they are drawn up, like a blanket
      if (L.stand < .9 && i >= NA * 4) for (const k of ['L', 'R']) for (const j of [0, 1]) { const m = .017, q = L.leg(p, k, j, d) + m; if (q <= 0) continue; d.transformDirectionKeep(L.M[(j ? 'shin' : 'leg') + k]); let u = d.x * ox + d.z * oz; if (u < .5) { d.x += ox * (.5 - u); d.z += oz * (.5 - u); } if (d.y < .25) d.y = .25; d.normalize(); p.addScaledVector(d, q * 1.25 * (1 - L.stand)); ch = true; }
      // Never into the body
      if (ch) { const q = T4.copy(p).applyMatrix4(L.I.chest).add(L.bind.chest); if (q.y > L.y0 && q.y < L.y1) { const rr = Math.hypot(q.x, q.z), need = L.body.at((q.y - L.y0) / (L.y1 - L.y0), Math.atan2(q.x, -q.z)) + .012; if (rr < need && rr > 1e-4) { q.x *= need / rr; q.z *= need / rr; p.copy(q.sub(L.bind.chest).applyMatrix4(L.M.chest)); } } P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; }
    }
  }
}

// Draw back the front hem to show the wrists during a two-hand reach.
export function gatherHem({ P: cloth, S, Of, NA, N, L }, gather, left, right) {
  if (!gather) return;
  const l = L.M.handL.elements[14] + left, r = L.M.handR.elements[14] + right;
  for (let j = 6 * NA; j < 3 * N; j += 3) {
    const x = cloth[j], z = cloth[j + 2], depth = lerp(l, r, smooth(-.06, .072, x)) - z;
    if (depth <= 0) continue;
    const fold = depth * smooth(.29, .194, Math.abs(x)) * smooth(-.04, -.14, z) * gather;
    cloth[j + 2] += fold;
    cloth[j + 1] += fold * .20;
    Of[j + 2] = cloth[j + 2] - S[j + 2];
    Of[j + 1] = cloth[j + 1] - S[j + 1];
  }
}
