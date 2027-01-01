// Out in the rain with no coat on. Everybody has a number from dry to dripping: it goes up while the rain is getting at them, more slowly
// under an umbrella, and comes down again a good while after it stops. Hair, cloth, skin and leaves each know what to do about it (gfx.js, WETF)
import { V, TAU, clamp, damp, lerp } from './util.js';
import { Drops } from './drench.js';
const R = Math.random;
export class Soak {
  constructor(g) { this.g = g; this.dp = new Drops(g, 300, g.scene); this.w = [g.pl, g.juni, g.gran].map(a => ({ a, p: a.p, u: a.p.u.uSoak, k: 0, dr: 0, pt: 0 })); this.o = { u: g.osk.u.uSoak, k: 0, dr: 0 }; this.snap = 0; }
  // A new chapter: whoever starts it in the rain has been out in it for some time already
  start() { this.snap = 3; for (const q of this.w) { q.to = null; q.cover = null; } this.o.to = null; }
  force(p, k) {
    const q = this.w.find(q => q.p === p);
    if (!q) return;
    q.to = k;
    // A dry start on the quilt must not inherit drips from the last scene.
    if (k === 0) q.k = q.u.value = 0;
  }
  cover(p, k) { const q = this.w.find(q => q.p === p); if (q) q.cover = k; }
  get(p) { return this.w.find(q => q.p === p)?.k || 0; }
  rate(cur, to, dt, snap) { return snap ? (to > .05 ? to : /sunny|golden|sunrise|predawn|late/.test(this.g.sky.name) ? 0 : cur * .5) : cur + clamp(to - cur, -dt / 45, dt / 5); }
  update(dt) {
    const g = this.g, rn = g.indoor ? 0 : g.sky.rainU.amt.value, wet = rn > .12 ? 1 : 0, cam = g.gfx.cam.position, sn = this.snap > 0 && this.snap-- >= 0;
    for (const q of this.w) {
      const a = q.a, p = q.p, dry = a === g.pl ? g.brolly.visible : g.jBrolly.visible && a === g.juni, to = q.to ?? (wet ? dry ? Math.min(.62, q.cover ?? 1) : q.cover ?? 1 : 0); if (q.to != null && q.k < q.to) q.k = damp(q.k, q.to, 6, dt); else q.k = this.rate(q.k, to, dt, sn); q.u.value = q.k;
      if (q.k < .08 || !p.root.visible) continue; const h = p.J.head.getWorldPosition(V()), far = h.distanceTo(cam); if (far > 16) continue; const HR = p.o.HR, y0 = g.phys.floor(p.root.position.x, p.root.position.y + .6, p.root.position.z, .1).y + .01;
      // Off the ends of the hair, the tip of the nose, the cuffs and the hem
      q.dr -= dt * q.k * (wet ? 1 : .35) * (q.burst > g.t ? 4 : 1); while (q.dr < 0) { q.dr += .055 + R() * .05; const r = R(), y = p.root.rotation.y; let at, s = .0055 + R() * .006; if (r < .46) { const e = (R() - .5) * 2.6 + (R() < .35 ? Math.PI : 0); at = p.J.head.localToWorld(V(Math.sin(e) * HR * 1.02, HR * (.35 - R() * .75), -Math.cos(e) * HR * 1.02)); } else if (r < .54) at = p.J.head.localToWorld(V(0, HR * .72, -HR * 1.06)); else if (r < .74) at = p.palm(R() < .5 ? 'L' : 'R', V()); else { const e = R() * TAU; at = p.root.position.clone().add(V(Math.cos(e) * .24, .30 + R() * .16, Math.sin(e) * .24)); s *= 1.15; } this.dp.add(at, V(a.vel?.x * .5 || 0, -.2, a.vel?.z * .5 || 0), s, y0, 1.1); }
      // And rain breaking on the crown of the head and the shoulders
      if (wet && !dry && !(q.cover < .6) && (q.pt -= dt * rn) < 0 && far < 9) { q.pt = .05 + R() * .06; const top = R() < .55, e = R() * TAU, at = top ? p.J.head.localToWorld(V(Math.cos(e) * HR * .5, HR * 1.92, Math.sin(e) * HR * .5)) : p.J.head.localToWorld(V((R() < .5 ? -1 : 1) * HR * .9, -HR * .15, (R() - .5) * HR * .6)); for (let i = 0; i < 3; i++) { const b = R() * TAU; this.dp.add(at, V(Math.cos(b) * .55, .65 + R() * .5, Math.sin(b) * .55), .0035 + R() * .003, -99, .22); } }
    }
    { const q = this.o, O = g.osk; q.k = this.rate(q.k, q.to ?? (wet ? 1 : 0), dt, sn); q.u.value = q.k; O.wetK = q.k; if (q.k > .08 && O.root.visible) { const c = O.root.position, far = c.distanceTo(cam); if (far < 34) { q.dr -= dt * q.k * (wet ? 1 : .35); while (q.dr < 0) { q.dr += .035 + R() * .03; const e = R() * TAU, y = O.root.rotation.y, x = Math.cos(e) * 1.25, z = Math.sin(e) * 2.1 - .1, cs = Math.cos(y), sn2 = Math.sin(y), at = R() < .3 ? O.J.head.localToWorld(V((R() - .5) * 1.3, -.55 - R() * .1, -.5 - R() * .9)) : V(c.x + x * cs + z * sn2, c.y + 1.0 + R() * .7, c.z - x * sn2 + z * cs); this.dp.add(at, V(0, -.2, 0), .013 + R() * .013, c.y + .01, 1.2); } if (wet && (q.pt = (q.pt || 0) - dt * rn) < 0 && far < 22) { q.pt = .03 + R() * .03; const y = O.root.rotation.y, x = (R() - .5) * 1.7, z = (R() - .5) * 3.2, at = V(c.x + x * Math.cos(y) + z * Math.sin(y), c.y + 2.45 - x * x * .5, c.z - x * Math.sin(y) + z * Math.cos(y)); for (let i = 0; i < 3; i++) { const b = R() * TAU; this.dp.add(at, V(Math.cos(b) * .9, .9 + R() * .8, Math.sin(b) * .9), .007 + R() * .006, -99, .28); } } } } }
    this.dp.upd(dt);
  }
}
