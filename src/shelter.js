// Two things Osk does in the rain. He comes to her on foot, straight through the middle of a thicket; and he holds one wing over her and keeps the wet off
import * as THREE from 'three';
import { mesh, toon } from './gfx.js';
import { V, TAU, clamp, smooth, hyp } from './util.js';
import { arch, partsOf } from './flora.js';
import { leafGeo } from './osk.js';
const R = Math.random;
// Bushes that know when somebody is pushing between them: they lean out of his way, whip back behind him, and drop leaves and water all over him
export class Thicket {
  constructor(g, L, n = 64) {
    this.g = g; this.k = 0; this.t = 0; this.w = 0; this.i = 0;
    this.b = L.map(([k, x, z, s, a], i) => { const o = new THREE.Group(), q = new THREE.Group(); q.rotation.y = a; for (const [G, m] of partsOf(arch[k])) if (G) q.add(mesh(G, m)); o.add(q); o.scale.set(s, s * 1.12, s); o.position.set(x, g.phys.height(x, z) - .10, z); g.add(o); g.col(g.phys.cyl(x, o.position.y - .5, z, s * .72, 1.6 + s * .5, { cam: false })); return { o, s, i, x: 0, z: 0, vx: 0, vz: 0 }; });
    const lg = leafGeo(3, 5, .42, .25), lm = this.lm = new THREE.InstancedMesh(lg, toon({ key: 'plain', side: THREE.DoubleSide }), n); lm.frustumCulled = false; lm.castShadow = false; const C = new THREE.Color(); this.l = Array.from({ length: n }, (_, i) => { lm.setColorAt(i, C.set(['#7fb23c', '#a8cc4e', '#4f8f38', '#c9d867', '#3f7a30'][i % 5])); return { p: V(), v: V(), a: 0, w: 0, s: 0, l: 0, y: 0, f: R() * TAU }; }); lm.visible = false; g.add(lm);
    g.each(dt => this.update(dt));
  }
  shake(k) { this.k = Math.max(this.k, k); }
  // Leaves come off, and so does the rain that was sitting on them
  shed(p, n, sp = 2.4, to = null) { for (let i = 0; i < n; i++) { const q = this.l[this.i = (this.i + 1) % this.l.length], a = R() * TAU; q.p.copy(p).add(V((R() - .5) * 1.3, (R() - .5) * 1.1, (R() - .5) * 1.3)); q.v.set(Math.cos(a) * sp * R(), sp * (.35 + R() * .8), Math.sin(a) * sp * R()); if (to) q.v.addScaledVector(to, sp * (.5 + R())); q.a = R() * TAU; q.w = (R() - .5) * 16; q.s = .13 + R() * .10; q.l = 7; } for (let i = 0; i < n * 2; i++) { const a = R() * TAU, c = p.clone().add(V((R() - .5) * 1.4, (R() - .5) * 1.2, (R() - .5) * 1.4)); this.g.soak.dp.add(c, V(Math.cos(a) * sp * .8 * R(), sp * (.2 + R() * .7), Math.sin(a) * sp * .8 * R()), .010 + R() * .012, this.g.phys.height(c.x, c.z) + .02, 1.3); } }
  update(dt) {
    const g = this.g, o = g.oskA; this.t += dt; this.k *= Math.exp(-dt * 2.1); const near = g.osk.root.visible && hyp(o.pos.x + 68, o.pos.z + 246) < 16, F = near && V(-Math.sin(o.yaw), 0, -Math.cos(o.yaw)), pts = near ? [[2.9, .75], [1.2, 1.15], [-.6, 1.25], [-2.3, .8], [-3.7, .4]].map(([d, r]) => [o.pos.x + F.x * d, o.pos.z + F.z * d, r]) : [];
    let mv = 0; const h = Math.min(dt, .034); for (const b of this.b) { const P = b.o.position; let tx = 0, tz = 0; for (const [x, z, r] of pts) { const dx = P.x - x, dz = P.z - z, D = Math.max(.05, hyp(dx, dz)), q = r + b.s * .92; if (D < q) { const e = (1 - D / q) * 1.25; tx += dx / D * e; tz += dz / D * e; } } const m = hyp(tx, tz); if (m > .85) { tx *= .85 / m; tz *= .85 / m; } const s = this.k * .13, n = b.i * 2.1; tx += Math.sin(this.t * 17 + n) * s; tz += Math.sin(this.t * 14.3 + n * 1.7) * s * .8; b.vx += ((tx - b.x) * 74 - b.vx * 7.5) * h; b.vz += ((tz - b.z) * 74 - b.vz * 7.5) * h; b.x += b.vx * h; b.z += b.vz * h; mv += hyp(b.vx, b.vz); b.o.rotation.set(b.z * .95, 0, -b.x * .95); const sq = Math.min(.18, hyp(b.x, b.z) * .22); b.o.scale.set(b.s * (1 + sq * .4), b.s * 1.12 * (1 - sq), b.s * (1 + sq * .4)); }
    if ((this.w -= dt * mv) < -1.1 && mv > .8) { this.w = 0; const b = this.b[R() * this.b.length | 0]; if (hyp(b.vx, b.vz) > .25) this.shed(b.o.position.clone().add(V(0, b.s * .95, 0)), 3, 1.5); }
    let on = false; const { M, Q, S, E } = this; this.l.forEach((q, i) => { if (q.l <= 0) { if (q.on) { q.on = false; this.lm.setMatrixAt(i, M.makeScale(0, 0, 0)); on = true; } return; } q.l -= dt; q.on = on = true; const y = g.phys.height(q.p.x, q.p.z) + .03; if (q.p.y > y) { q.v.y = Math.max(-1.15, q.v.y - 5.2 * dt); const d = Math.exp(-dt * 1.7); q.v.x = q.v.x * d + Math.sin(this.t * 3.1 + q.f) * dt * 1.9; q.v.z = q.v.z * d + Math.cos(this.t * 2.7 + q.f) * dt * 1.9; q.p.addScaledVector(q.v, dt); q.a += q.w * dt; q.w *= Math.exp(-dt * .5); q.tl = 1; } else { q.p.y = y; q.tl = (q.tl || 0) * Math.exp(-dt * 9); } const s = q.s * clamp(q.l * 1.5); M.compose(q.p, Q.setFromEuler(E.set(Math.sin(q.a) * 1.1 * (q.tl ?? 1), q.a, Math.cos(q.a * .7) * .8 * (q.tl ?? 1))), S.set(s, s, s)); this.lm.setMatrixAt(i, M); });
    this.lm.visible = on || this.lm.visible; if (on) this.lm.instanceMatrix.needsUpdate = true;
  }
}
Object.assign(Thicket.prototype, { M: new THREE.Matrix4(), Q: new THREE.Quaternion(), S: V(), E: new THREE.Euler() });
// One wing, held out over somebody. No rain falls in the place underneath it; it breaks on the leaves instead, and runs off the ends in strings of drops
export function wingRoof(g, who) {
  const k = g.osk, sh = g.sky.rainU.shed.value;
  const cover = k.sails.filter(leaf => leaf.side < 0), centre = V();
  const at = (t, u) => k.sailPoint(cover[R() * cover.length | 0], u, t, V());
  let dr = 0, pt = 0, au = .3;
  const u = g.each(dt => {
    const o = k.roof || 0, c = k.J.body.localToWorld(centre.set(-2.55, .15, -.75));
    sh.set(c.x, c.y + .1, c.z, 1.95 * smooth(.25, .95, o));
    g.soak.cover(who, o > .7 ? .4 : 1);
    if (o < .5) return;
    // Before rendering, refresh just the shelter ribs and skin transform.
    // Each drop now starts on the actual leaf, including the short outer tips.
    for (const leaf of cover) leaf.rib.updateMatrixWorld(true);
    k.sailSkin.updateMatrixWorld(true);
    const cam = g.gfx.cam.position;
    dr += dt * 46 * o;
    while (dr >= 1) {
      dr--;
      const p = at(1, (R() - .5) * .7);
      if (hyp(p.x - cam.x, p.z - cam.z) > 1.7)
        g.soak.dp.add(p, V(0, -.15, 0), .009 + R() * .011, g.phys.height(p.x, p.z) + .02, 1.3);
    }
    pt += dt * 34 * o;
    while (pt >= 1) {
      pt--;
      const p = at(.22 + R() * .74, R() * 1.8 - .9);
      for (let i = 0; i < 2; i++) {
        const b = R() * TAU;
        g.soak.dp.add(p, V(Math.cos(b) * .6, .7 + R() * .5, Math.sin(b) * .6), .004 + R() * .003, -99, .24);
      }
    }
    if ((au -= dt) < 0) { au = .16 + R() * .22; g.audio.s('patter', { v: .55 + R() * .45, pan: (R() - .5) * .7 }); }
  }); return () => { g.off(u); sh.w = 0; g.soak.cover(who, null); };
}
