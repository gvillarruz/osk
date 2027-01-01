// What a lily pad has been hoping for. Somebody lands on it, it folds its rim up round the place like a pair of hands, and then it opens:
// the outer petals first, one after another round the flower, then the next ring, then the heart, with the light going up through all of them.
import * as THREE from 'three';
import { mesh, U, tex, glowSprite } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth, hyp } from './util.js';
import { lotus, lilyMat } from './flora.js';
export const PAIRS = [['#ff86ba', '#fff0f6'], ['#ffb35c', '#fff5df'], ['#6fcfff', '#ecfaff'], ['#b384ff', '#f5eaff'], ['#ffd257', '#fffbe0'], ['#ff7894', '#ffe6ea']];
const R = Math.random;
export class Bloom {
  constructor(g, q, pair, flut) {
    this.g = g; this.q = q; this.flut = flut; this.c = pair; this.t = 0; this.pr = 0; this.pv = 0; this.wv = 9; this.mote = R(); this.gl = q.flower ? .08 : 0; const r = q.r;
    if (q.flower) { this.f = q.m; this.t = 9; }
    else { this.f = lotus(1, pair[0], pair[1], .10, true); this.f.position.y = .02; this.f.rotation.y = R() * TAU; this.f.traverse(o => { o.castShadow = false; }); this.f.visible = false; q.m.add(this.f); this.lu = { uCurl: { value: 0 }, uR: { value: r } }; q.m.material = lilyMat(this.lu); this.cu = 0; this.cv = 0; }
    this.u = this.f.userData.u; const c = new THREE.Color(pair[0]);
    // The light inside it, and the light it lays on the water
    this.s = glowSprite(pair[0], r * 3, 0); this.s.position.set(0, .5 * r, 0); this.w = new THREE.Mesh(Bloom.disc ||= new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex.glow, color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.w.scale.setScalar(r * 2.7); this.w.renderOrder = 4; this.w.position.set(q.x, (q.flower ? g.water.level : 0) + .13, q.z); g.add(this.w); if (q.flower) { this.s.position.set(q.x, q.m.position.y + .6 * r, q.z); g.add(this.s); } else q.m.add(this.s); this.land(true);
  }
  // Landed on, the first time or the tenth: the petals bow outwards under her and a ring of light runs up them
  land(first) {
    const g = this.g, q = this.q, r = q.r, p = V(q.x, q.m.position.y + q.top + .1, q.z), wl = g.water.level; this.pv = 7; this.wv = -.35; this.fl = 1; g.audio.s('bloom', { n: Math.max(0, g.pond.run - 1) % 8, first });
    if (!q.flower) { g.fx.ring(V(q.x, wl, q.z), r * 2.3, 1.9); g.later(.22, () => g.fx.ring(V(q.x, wl, q.z), r * 3.1, 2.4)); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + R() * .3; g.fx.add(V(q.x + Math.cos(a) * r, wl + .08, q.z + Math.sin(a) * r), V(Math.cos(a) * (1 + R()), 1.6 + R() * 1.5, Math.sin(a) * (1 + R())), .7, .035 + R() * .03, [.8, 1.15, 1.45, .8], 8, 0); } }
    if (first) { this.cv = 13; g.later(q.flower ? .05 : .42, () => this.flut.burst(p, 16, [this.c[0], this.c[1], this.c[0]], { r: r * .5, up: 4.2, out: 1.9, s: .26 * Math.sqrt(r), l: 6.5 })); } else this.flut.burst(p, 5, this.c, { r: r * .5, up: 3, out: 1.6, s: .24 * Math.sqrt(r), l: 5 });
  }
  upd(dt, open = 1) {
    const g = this.g, q = this.q, r = q.r, t = this.t += dt, u = this.u, near = hyp(q.x - g.pl.pos.x, q.z - g.pl.pos.z); this.pv += (-this.pr * 95 - this.pv * 7) * dt; this.pr = clamp(this.pr + this.pv * dt, -.5, 1); u.uPress.value = this.pr; this.wv += dt * 1.5; u.uWv.value = this.wv; this.fl = damp(this.fl, 0, 1.5, dt); const br = .5 + .5 * Math.sin(g.t * 1.3 + q.x), full = smooth(.2, 1.7, t) * open; this.gl = damp(this.gl, (.07 + .04 * br) * full, 3, dt); u.uLit.value = this.gl + this.fl * .12 * full;
    if (!q.flower) {
      const o = clamp((t - .20) / 1.75), z = smooth(.10, .75, t), e = 1 + .10 * Math.sin(clamp((t - .4) / 1.1) * Math.PI); this.f.visible = t > .08; u.uOpen.value = o * open; const S = r * .72 * lerp(.18, 1, 1 - (1 - z) ** 3) * e; this.f.scale.set(S, S * lerp(1.12, .58, smooth(.5, 1.7, t)), S); this.f.position.y = .02 + .05 * r * z;
      // The pad's own rim: up like cupped hands, then down again with a wobble
      const want = t < .36 ? .95 : 0; this.cv += ((want - this.cu) * 130 - this.cv * 10) * dt; this.cu = clamp(this.cu + this.cv * dt, -.25, 1.2); this.lu.uCurl.value = this.cu;
      // A spiral of gold going up while it opens
      if (t < 1.9 && t > .15) for (let i = 0; i < 2; i++) { const a = t * 7.5 + i * Math.PI, d = r * (.2 + .42 * o); g.fx.add(V(q.x + Math.cos(a) * d, q.m.position.y + .2 + o * r * .9, q.z + Math.sin(a) * d), V(-Math.sin(a) * .9, .9, Math.cos(a) * .9), 1.1, .07, [1.9, 1.5, .7, .9], -.4, 1.2); }
    }
    const pop = smooth(.05, .30, t) * smooth(1.5, .35, t) * (q.flower ? 0 : 1); this.s.material.opacity = (pop * .26 + this.fl * .05 + (.045 + .02 * br) * full) * open; this.s.scale.setScalar(r * (2.1 + pop * 1.3 + this.fl * .5)); this.w.material.opacity = ((.10 + .04 * br) * full + pop * .22 + this.fl * .07) * open;
    // Now and then one speck of pollen drifts up out of the middle
    if (near < 26 && full > .9 && (this.mote -= dt * .8) < 0) { this.mote = .5 + R() * 1.4; const a = R() * TAU; g.fx.add(V(q.x + Math.cos(a) * r * .25, q.m.position.y + q.top + .25, q.z + Math.sin(a) * r * .25), V((R() - .5) * .3, .35 + R() * .3, (R() - .5) * .3), 2.6, .055, [1.8, 1.4, .7, .8], -.06, .6); }
  }
  // All of them together, for the very last pad
  cheer() { this.wv = -.35; this.fl = 1.2; this.pv = 4; }
}
