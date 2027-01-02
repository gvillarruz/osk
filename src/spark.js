// How glad Tansy is, from 0 to 1. Nobody in the story ever says a word about it. It shows in how far the colour reaches round her,
// in the flowers that open where she runs, in her cheeks and her eyes, in the way she walks, and in how many instruments are still playing.
import * as THREE from 'three';
import { U } from './gfx.js';
import { V, clamp, damp, lerp, smooth, ease } from './util.js';
const MAX = 12;
export class Spark {
  constructor(g) { this.g = g; this.pools = []; this.iv = new THREE.Matrix4(); this.reset(1); }
  reset(v = 1) { this.v = this.goal = v; this.w = null; this.pools.length = 0; this.follow = false; this.grey = null; this.ash = 0; this.hold = null; this.reach = null; this.g.audio?.full(1); this.push(); }
  // At once, or over so many seconds
  set(v) { this.v = this.goal = clamp(v); this.w = null; this.push(); return this; }
  to(v, sec = 4) { v = clamp(v); if (this.g.skipping || sec <= 0) return this.set(v); this.goal = v; this.w = { a: this.v, b: v, t: 0, d: sec }; return this; }
  add(d, sec = 2) { return this.to(this.goal + d, sec); }
  // A place where the colour has come back and stays: round a lamp, a fire, two people sitting down
  pool(p, r, sec = 2.5) { const q = { p: typeof p === 'function' ? p : p.clone(), r, t: 0, d: this.g.skipping ? .01 : sec, k: 1 }; this.pools.push(q); if (this.pools.length > MAX) this.pools.shift(); return q; }
  static drain(v) { return smooth(.66, .06, v) * .95; }
  static far(v) { return 90 * Math.pow(v, 2.2); }
  update(dt) {
    const w = this.w; if (w) { w.t = Math.min(1, w.t + dt / w.d); this.v = lerp(w.a, w.b, ease.io(w.t)); if (w.t >= 1) this.w = null; }
    for (const q of this.pools) q.t = Math.min(1, q.t + dt / q.d); this.push(dt);
  }
  push(dt = 0) {
    const g = this.g, F = g.gfx?.final?.uniforms, v = this.v; if (!F) return; const p = g.pl;
    F.uAsh.value = this.ash;
    F.uDrain.value = this.grey ?? Spark.drain(v); const at = this.hold || p?.pos || V(); F.uSpk.value.set(at.x, at.y + .6, at.z, this.reach ?? Spark.far(v)); U.uJoy.value.set(smooth(.72, .98, v), Math.max(smooth(.5, .05, v), .02 * this.ash));
    for (let i = 0; i < MAX; i++) { const q = this.pools[i], P = F.uPool.value[i]; if (!q) { P.set(0, -999, 0, 0); continue; } const c = typeof q.p === 'function' ? q.p() : q.p; P.set(c.x, c.y, c.z, q.r * ease.out(q.t) * q.k); }
    if (F.uDrain.value > .002) { const c = g.gfx.cam; c.updateMatrixWorld(); F.uIVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); }
    if (p?.p) p.p.glad = v; if (this.follow) g.audio.full(smooth(0, .9, v)); void dt;
  }
}
