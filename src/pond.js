// The lily pond: springy pads, flowers and the bounce score.
import { Bloom, PAIRS } from './bloom.js';
import { Flutter } from './flutter.js';
import * as THREE from 'three';
import { fwd } from './player.js';
import { tailK } from './newt.js';
import { mesh, tube } from './gfx.js';
import { V, clamp, hyp } from './util.js';
import { lotus, lilyPad, lilyMat, plainMat } from './flora.js';
export const PAD = '<svg viewBox="0 0 40 30"><path fill="#79d17a" d="M20 15 34 5C39 9 40 21 29 26 17 31 1 26 1 15 1 5 14 0 27 2Z"/><path fill="none" stroke="#d6f5b0" stroke-width="1.6" d="M20 15 8 10M20 15 6 19M20 15 17 26M20 15 29 23M20 15 17 4"/></svg>';
const PADS = [[-21.4, -159.8, 1.9], [-19.5, -154.5, 1.7], [-14.5, -159, 1.9], [-6.5, -160.5, 1.7], [1, -163.5, 1.9], [8, -168, 1.7], [17, -170, 2], [26, -170.5, 1.8], [35, -166, 1.9], [42, -158, 2.1], [45, -148, 1.8], [41, -139, 1.9], [34, -132, 1.7], [24, -128, 2], [13, -128.5, 1.8], [3, -132, 1.9], [-5, -138, 1.8], [-12, -145, 2], [11.2, -143.4, 2.6], [-17.5, -166.6, 1.9], [-10.5, -170, 2], [36.6, -157, 1.9], [31, -144, 2], [22.5, -137.5, 1.9], [4, -141, 2], [-14, -136, 1.9], [33, -174, 1.9], [41, -169, 2]];
const FLOWERS = [[-1, -154, 2.3, 1.9, 12.5, '#ff8fbc', '#fff0f5'], [30, -160, 3.2, 2, 13.5, '#b58cff', '#f6ecff'], [37, -147, 5, 2, 14, '#ff8fbc', '#fff0f5'], [29, -138, 3.6, 2, 13.5, '#7fd6ff', '#eefaff'], [9, -138, 4.6, 2, 13.5, '#ffb46b', '#fff4e2'], [-3, -146, 3, 1.8, 13, '#b58cff', '#f6ecff']];

// Rings of light that spread from wherever she lands
class Rings {
  constructor(g) { this.g = g; const geo = new THREE.RingGeometry(.86, 1, 56, 1).rotateX(-Math.PI / 2); this.r = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0, fog: false })); m.visible = false; g.add(m); return { m, t: 1 }; }); this.i = 0; }
  go(p, c, R, d = .8) { const q = this.r[this.i = (this.i + 1) % 8]; q.m.position.copy(p); q.m.material.color.set(c); q.t = 0; q.R = R; q.d = d; q.m.visible = true; }
  update(dt) { for (const q of this.r) if (q.m.visible) { q.t += dt / q.d; const u = Math.min(1, q.t), e = 1 - (1 - u) ** 3; q.m.scale.setScalar(.25 + q.R * e); q.m.material.opacity = (1 - u) * .85; if (u >= 1) q.m.visible = false; } }
}
const HUE = ['#8fe3ff', '#9dffc8', '#fff0a0', '#ffc08a', '#ff9fce', '#d0a4ff'];

export function pondKit(g) {
  const spots = [], lil = lilyMat(), rings = new Rings(g), flut = new Flutter(g, 170, { glow: .22 }), blooms = new Map(); const S = g.pond = { n: 0, run: 0, best: 0, score: 0, seen: new Set(), last: null, record: g.save.pond || 0, html: () => S.n ? `<span>${PAD}${S.n}</span><span class="pts">${S.score.toLocaleString('en')}</span>` : '', sum: () => `${S.n} pad${S.n === 1 ? '' : 's'} bounced, best run ${S.best}, ${S.score.toLocaleString('en')} points` };
  const landed = (q, flower) => {
    q.k = 1; const fresh = !S.seen.has(q), same = S.last === q; S.last = q; S.n++; if (!same) S.run++; S.best = Math.max(S.best, S.run); const mul = Math.min(10, Math.max(1, S.run)), pts = same ? 5 : (flower ? 20 : 10) * mul + (fresh ? 25 : 0); S.score += pts; S.seen.add(q);
    const c = HUE[(S.run + 5) % 6], p = V(q.x, q.m.position.y + q.top + .1, q.z); g.audio.s('pad', { n: Math.min(S.run - 1, 13), fresh, flower }); rings.go(p, c, q.r * 1.7); g.later(.10, () => rings.go(p, '#ffffff', q.r * 1.15, .7)); const cc = new THREE.Color(c); g.fx.burst(p, fresh ? 26 : 14, [cc.r * 1.8, cc.g * 1.8, cc.b * 1.8], 3.6, .085); { const b = blooms.get(q); if (b) b.land(); else blooms.set(q, new Bloom(g, q, flower ? q.pair : S.tint?.(q) || PAIRS[(blooms.size * 5 + (q.x > 14 ? 1 : 0)) % 6], flut)); } S.hit?.(q);
    g.ui.pop(`+${pts}${mul > 1 && !same ? `<small>${S.run} in a row</small>` : ''}`, p.clone().add(V(0, 1.1, 0)), g.gfx.cam, c); g.onPad?.();
    if (S.seen.size === spots.length && !S.all) { S.all = true; S.score += 500; g.audio.s('big'); g.ui.hint('Every pad and flower in the pond! 500 bonus points!', 6); [...blooms.values()].forEach((b, i) => g.later(i * .07, () => b.cheer())); }
    if (S.score > S.record) { S.record = g.save.pond = S.score; clearTimeout(S.st); S.st = setTimeout(() => g.store(), 1200); }
  };
  const add = (m, x, y, z, r, top, h, b, flower) => { const q = { m, k: 0, y, x, z, r, top, flower, dip: 0 }; const c = g.col(g.phys.cyl(x, h, z, r * (flower ? .95 : .96), flower ? .55 : .5, { bounce: b, cam: false, unsafe: true, firm: !!flower })); q.c = c; c.onBounce = () => landed(q, flower); spots.push(q); return q; };
  PADS.forEach(([x, z, r]) => { const m = mesh(lilyPad(r), lil); m.position.set(x, .1, z); m.rotation.y = x * 3; g.add(m); add(m, x, .1, z, r, .01, -.4, 8.4, false); });
  const pads = spots.slice(); FLOWERS.forEach(([x, z, h, r, b, c1, c2]) => { const f = lotus(r * .82, c1, c2, .12); f.position.set(x, h - .35 * r, z); g.add(f); g.add(mesh(tube([V(x, -3, z), V(x + .5, h * .4, z + .3), V(x, h - .2, z)], .22, '#4f8f45', 12, 8), plainMat)); add(f, x, h - .35 * r, z, r, .35 * r, h - .5, b, true).pair = [c1, c2]; });
  S.blooms = blooms; S.pads = pads; S.flowers = spots.slice(pads.length); g.scn.koi.cover.push(...pads);
  // The water itself: she can't sink here. It sends her back up, and nudges her toward the closest pad
  g.springy = (x, z) => x > -60 && x < 62 && z > -192 && z < -108; g.onSpring = () => { S.run = 0; S.last = null; const p = g.pl.pos; let b = null, bd = 9; for (const q of pads) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } if (b && bd > .1) { const v = Math.min(3.4, bd * .75); g.pl.drift = V((b.x - p.x) / bd * v, 0, (b.z - p.z) / bd * v); } rings.go(V(p.x, g.water.level + .06, p.z), '#8fe3ff', 2.2, .9); g.scn.koi.scare(p.x, p.z); g.onPad?.(); if (!S.told) { S.told = true; g.ui.hint('The pond is springy too, but touching the water starts your run again.', 6); } };
  g.landing = () => { S.run = 0; S.last = null; };
  // Morrow swims under the pads: they duck beneath her and bob up again in her wake
  const nw = g.newt, press = q => { if (nw.mode === 'off' || q.flower || nw.air && nw.y > .8) return 0; const dx = q.x - nw.x, dz = q.z - nw.z, d = fwd(nw.yaw), a = -(dx * d.x + dz * d.z), s = Math.abs(dx * -d.z + dz * d.x - nw.bx * tailK(a)), z = clamp(a, -8.5, 17), w = z > 5 ? 1.6 : 2.7; return Math.max(s - w, Math.abs(a - z)) < q.r ? 1 : 0; };
  g.each(dt => { const t = g.t; for (const q of spots) { const P = press(q); q.dv = ((q.dv || 0) + ((P - q.dip) * (P ? 60 : 22) - (q.dv || 0) * (P ? 12 : 2.6)) * dt); q.dip = clamp(q.dip + q.dv * dt, -.12, 1.1); q.c.on = q.dip < .35; q.k = Math.max(0, q.k - dt * 2.4); q.m.position.y = q.y + Math.sin(t * 1.4 + q.x) * .035 - Math.sin(q.k * Math.PI) * .32 - q.dip * 1.9; } for (const b of blooms.values()) b.upd(dt, S.hk ?? 1); rings.update(dt); });
  return S;
}
