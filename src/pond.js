// The lily pond: springy pads and flowers, the frogs who live on them, and the score.
import { keep } from './memory.js';
import { Bloom, PAIRS } from './bloom.js';
import { Flutter } from './flutter.js';
import * as THREE from 'three';
import { fwd } from './player.js';
import { tailK } from './newt.js';
import { toon, mesh, place, ball, merge, tube } from './gfx.js';
import { V, clamp, lerp, damp, smooth, hyp, TAU, dampAng } from './util.js';
import { heightAt } from './terrain.js';
import { lotus, lilyPad, lilyMat, plainMat } from './flora.js';
export const PAD = '<svg viewBox="0 0 40 30"><path fill="#79d17a" d="M20 15 34 5C39 9 40 21 29 26 17 31 1 26 1 15 1 5 14 0 27 2Z"/><path fill="none" stroke="#d6f5b0" stroke-width="1.6" d="M20 15 8 10M20 15 6 19M20 15 17 26M20 15 29 23M20 15 17 4"/></svg>';
const PADS = [[-21.4, -159.8, 1.9], [-19.5, -154.5, 1.7], [-14.5, -159, 1.9], [-6.5, -160.5, 1.7], [1, -163.5, 1.9], [8, -168, 1.7], [17, -170, 2], [26, -170.5, 1.8], [35, -166, 1.9], [42, -158, 2.1], [45, -148, 1.8], [41, -139, 1.9], [34, -132, 1.7], [24, -128, 2], [13, -128.5, 1.8], [3, -132, 1.9], [-5, -138, 1.8], [-12, -145, 2], [11.2, -143.4, 2.6], [-17.5, -166.6, 1.9], [-10.5, -170, 2], [36.6, -157, 1.9], [31, -144, 2], [22.5, -137.5, 1.9], [4, -141, 2], [-14, -136, 1.9], [33, -174, 1.9], [41, -169, 2]];
const FLOWERS = [[-1, -154, 2.3, 1.9, 12.5, '#ff8fbc', '#fff0f5'], [30, -160, 3.2, 2, 13.5, '#b58cff', '#f6ecff'], [37, -147, 5, 2, 14, '#ff8fbc', '#fff0f5'], [29, -138, 3.6, 2, 13.5, '#7fd6ff', '#eefaff'], [9, -138, 4.6, 2, 13.5, '#ffb46b', '#fff4e2'], [-3, -146, 3, 1.8, 13, '#b58cff', '#f6ecff']];

// A tree frog, facing +z and about 40 cm long. k = 0 sits, k = 1 is stretched out in a leap; t puffs the throat; b shuts the eyes.
// Every version has the same points in the same order, so the differences can be mixed on the graphics card
function frogParts(k, t, b) {
  const G = '#5fbf4a', G2 = '#3f9a45', C = '#f7f3cf', TOE = '#ffb347', l = [], L = (a, c) => lerp(a, c, k), rx = L(-.42, -.95);
  const P = (x, y, z) => { const c = Math.cos(rx + .42), s = Math.sin(rx + .42), Y = y - .15; return V(x, .15 + Y * c - z * s, Y * s + z * c); };
  const at = (geo, x, y, z, a, sx, sy, sz) => { const p = P(x, y, z); l.push(place(geo, p.x, p.y, p.z, a + rx + .42, 0, 0, sx, sy, sz)); };
  at(ball(1, G, 20, 14), 0, .135, -.01, -.42, L(.135, .115), L(.105, .095), L(.170, .19)); at(ball(1, C, 18, 12), 0, .112, .035, -.5, .118, .092, .135);
  at(ball(1, G, 20, 14), 0, .225, .095, -.1, .128, .078, .108); at(ball(1, C, 18, 10), 0, .200, .100, -.05, .119, .060, .106);
  at(ball(1, '#fbf0c8', 14, 10), 0, lerp(.172, .165, t), lerp(.135, .185, t), 0, lerp(.070, .115, t), lerp(.040, .092, t), lerp(.045, .092, t));
  l.push(tube([-1, -.66, -.33, 0, .33, .66, 1].map(u => P(u * .098, .212 + u * u * .028 - .004, .098 + Math.sqrt(1 - u * u * .72) * .106)), .0042, '#4a5a2c', 14, 4));
  for (const s of [-1, 1]) {
    at(ball(1, '#ffa79a', 10, 6), s * .090, .213, .163, .1, .020, .013, .012); at(ball(1, G, 14, 10), s * .080, .290, .085, 0, .052, .050, .050); at(ball(1, '#ffd45e', 14, 10), s * .092, .298, .102, 0, .043, .043, .043);
    at(ball(1, '#1c1a22', 12, 8), s * .104, .298, .124, 0, .026, .019, .023); at(ball(1, '#ffffff', 8, 6), s * .106, .308, .143, 0, .0085, .0085, .0065); at(ball(1, G2, 14, 10), s * .092, lerp(.312, .299, b), .101, 0, lerp(.040, .046, b), lerp(.030, .0455, b), lerp(.040, .046, b));
    at(ball(1, G2, 6, 4), s * .018, .252, .196, 0, .0045, .0045, .0035);
    // Front legs
    { const h = [L(s * .150, s * .13), L(.012, .05), L(.150, -.02)], a = P(s * .090, .150, .070), m = P(L(s * .165, s * .16), L(.10, .11), L(.075, .01)), H = k ? P(...h) : V(...h); l.push(tube([a, m, H], .021, G, 8, 6)); for (const q of [-1, 0, 1]) { const e = V(H.x + q * .024 + s * .006, H.y - .002, H.z + L(.036, -.036)); l.push(tube([H, e], .0075, G, 3, 5), place(ball(.0125, TOE, 8, 6), e.x, e.y, e.z)); } }
    // Back legs: folded into a Z when sitting, trailing out straight when it leaps
    { const a = P(s * .090, .10, -.10), kn = k ? P(s * .15, .06, -.27) : V(s * .190, .135, .035), an = k ? P(s * .11, .03, -.44) : V(s * .150, .030, -.125), f = k ? P(s * .13, -.01, -.58) : V(s * .215, .012, .055); const th = a.clone().lerp(kn, .5); l.push(tube([a, th, kn], .040, G, 8, 8), tube([kn, kn.clone().lerp(an, .5), an], .024, G2, 8, 7), tube([an, an.clone().lerp(f, .5), f], .015, G, 6, 6)); for (const q of [-1, 0, 1]) { const e = f.clone().add(k ? V(q * .035, -.012, -.05) : V(q * .034 + s * .010, -.002, .050)); l.push(tube([f, e], .008, G, 3, 5), place(ball(.0135, TOE, 8, 6), e.x, e.y, e.z)); } }
  }
  // Freckles down the back
  for (const [x, y, z, r] of [[.03, .238, -.03, .017], [-.045, .226, -.05, .020], [.055, .208, -.09, .015], [-.012, .205, -.105, .018], [-.02, .300, .075, .013], [.03, .296, .055, .015]]) at(ball(1, '#8fdc5c', 8, 6), x, y, z, L(-.5, -.3), r, r * .35, r);
  return merge(l);
}
let FROG, FMAT;
function frogGeo() { if (FROG) return FROG; const a = frogParts(0, 0, 0), s = [frogParts(1, 0, 0), frogParts(0, 1, 0), frogParts(0, 0, 1)], p = a.attributes.position.array; s.forEach((q, i) => { const d = q.attributes.position.array.slice(); for (let j = 0; j < d.length; j++) d[j] -= p[j]; a.setAttribute('aD' + i, new THREE.BufferAttribute(d, 3)); }); return FROG = a; }
const frogMat = () => FMAT ||= toon({ key: 'frog', vc: true, rim: .7, back: .25, vhead: 'attribute vec3 aD0,aD1,aD2,iK;', vert: 'transformed+=aD0*iK.x+aD1*iK.y+aD2*iK.z;', post: 'outgoingLight+=diffuseColor.rgb*vec3(.05,.07,.05);' });
const TINT = ['#ffffff', '#ffe9a8', '#c8f0ff', '#ffffff', '#ffd2b8', '#e2ffc0'];

export class Frogs {
  constructor(g, spots) {
    this.g = g; const n = spots.length; this.F = spots.map((s, i) => { const a = i * 2.399 + .6; return { q: s, a, d: s.r * .66, sc: [1.05, .78, 1.3, .9, 1.15, .7][i % 6], yaw: a + 1.2, t: 0, hop: 0, puff: 0, cr: 0, blink: 2 + i * .37 % 3, idle: 1.5 + i * 1.1 % 7, x: 0, z: 0, y: 0, vy: 0 }; });
    const geo = frogGeo().clone(); geo.setAttribute('iK', this.K = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); this.m = new THREE.InstancedMesh(geo, frogMat(), n); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; const c = new THREE.Color(); this.F.forEach((f, i) => { this.m.setColorAt(i, c.set(TINT[i % 6])); this.spot(f); }); g.add(this.m); this.M = new THREE.Object3D();
  }
  spot(f) { f.x = f.x0 = f.x1 = f.q.x + Math.cos(f.a) * f.d; f.z = f.z0 = f.z1 = f.q.z + Math.sin(f.a) * f.d; }
  // Hop to another place on the same pad
  hop(f, a, h = .75) { f.a = a; f.x0 = f.x; f.z0 = f.z; f.x1 = f.q.x + Math.cos(a) * f.d; f.z1 = f.q.z + Math.sin(a) * f.d; f.h = h; f.t = 0; f.hop = 1; const dx = f.x1 - f.x0, dz = f.z1 - f.z0; if (hyp(dx, dz) > .1) f.to = Math.atan2(dx, dz); }
  croak(f, v = 1) { const p = this.g.pl.pos, d = hyp(f.x - p.x, f.z - p.z), k = clamp(1.25 - d / 34); if (k <= .04) return; f.cr = 1; const c = this.g.cam.yaw; this.g.audio.s('frog', { f: 1.18 / f.sc, v: v * k * k, pan: clamp(((f.x - p.x) * Math.cos(c) - (f.z - p.z) * Math.sin(c)) / 14, -.8, .8) }); }
  // Somebody landed on this pad
  startle(q) { const f = this.F.find(e => e.q === q) || this.F.reduce((a, b) => hyp(a.x - q.x, a.z - q.z) < hyp(b.x - q.x, b.z - q.z) ? a : b); const p = this.g.pl.pos; if (f.q === q) this.hop(f, Math.atan2(q.z - p.z, q.x - p.x) + (Math.random() - .5) * .8, .95); f.wait = .07; f.idle = 3 + Math.random() * 4; const g = this.g; if (f.q === q && !g.cut && (this.kp = (this.kp || 0) + 1) % 4 === 1) g.later(.24, () => keep(g, 'frog', [[g.pl.p.root, 'tansy'], [this.m, 'frog', { inst: this.F.indexOf(f), k: 1.5 }]], { at: V((q.x + p.x) / 2, q.m.position.y, (q.z + p.z) / 2) })); }
  update(dt) {
    const p = this.g.pl.pos, o = this.M; this.F.forEach((f, i) => {
      if (f.wait != null && (f.wait -= dt) <= 0) { f.wait = null; this.croak(f); }
      const near = hyp(f.x - p.x, f.z - p.z); if ((f.idle -= dt) < 0) { f.idle = 5 + Math.random() * 9; if (Math.random() < .45) this.hop(f, f.a + (Math.random() - .5) * 2.4, .35); else if (near < 26 && Math.random() < .7) this.croak(f, .42); }
      let k = 0, sq = 0; if (f.hop) { f.t += dt * 1.55; const u = Math.min(1, f.t); f.x = lerp(f.x0, f.x1, u); f.z = lerp(f.z0, f.z1, u); f.y = Math.sin(u * Math.PI) * f.h; k = Math.sin(u * Math.PI) ** .6; f.yaw = dampAng(f.yaw, f.to ?? f.yaw, 10, dt); if (u >= 1) { f.hop = 0; f.sq = 1; f.q.k = Math.max(f.q.k, .25); } } else { f.y = 0; if (near < 9) f.yaw = dampAng(f.yaw, f.face ?? Math.atan2(p.x - f.x, p.z - f.z), 2.2, dt); } f.sq = damp(f.sq || 0, 0, 7, dt); sq = f.sq * Math.cos(f.sq * 6) * .25;
      f.cr = Math.max(0, f.cr - dt * 1.5); const c = f.cr > 0 ? Math.max(0, Math.sin((1 - f.cr) * Math.PI * 2.6)) * smooth(0, .15, f.cr) : 0; f.puff = damp(f.puff, Math.max(c, .10 + .10 * Math.sin(this.g.t * 5 + i)), 18, dt); f.blink -= dt; if (f.blink < -.16) f.blink = 1.6 + Math.random() * 4;
      this.K.array.set([k, f.puff, f.blink < 0 ? 1 : f.cr > .2 ? .75 : 0], i * 3); o.position.set(f.x, f.q.m.position.y + f.q.top + f.y, f.z); o.rotation.set(0, f.yaw, 0); const s = f.sc * 1.45; o.scale.set(s * (1 + sq * .6), s * (1 - sq), s * (1 + sq * .6)); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix);
    }); this.K.needsUpdate = this.m.instanceMatrix.needsUpdate = true;
  }
}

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
    const c = HUE[(S.run + 5) % 6], p = V(q.x, q.m.position.y + q.top + .1, q.z); g.audio.s('pad', { n: Math.min(S.run - 1, 13), fresh, flower }); rings.go(p, c, q.r * 1.7); g.later(.10, () => rings.go(p, '#ffffff', q.r * 1.15, .7)); const cc = new THREE.Color(c); g.fx.burst(p, fresh ? 26 : 14, [cc.r * 1.8, cc.g * 1.8, cc.b * 1.8], 3.6, .085); { const b = blooms.get(q); if (b) b.land(); else { blooms.set(q, new Bloom(g, q, flower ? q.pair : S.tint?.(q) || PAIRS[(blooms.size * 5 + (q.x > 14 ? 1 : 0)) % 6], flut)); const f = frogs.F.find(e => e.q === q); if (f) f.d = q.r * .93; } } frogs.startle(q); S.hit?.(q);
    g.ui.pop(`+${pts}${mul > 1 && !same ? `<small>${S.run} in a row</small>` : ''}`, p.clone().add(V(0, 1.1, 0)), g.gfx.cam, c); g.onPad?.();
    if (S.seen.size === spots.length && !S.all) { S.all = true; S.score += 500; g.audio.s('big'); g.ui.hint('Every pad and flower in the pond! 500 bonus points, and the frogs are very impressed.', 6); frogs.F.forEach((f, i) => g.later(i * .11, () => { frogs.hop(f, f.a, .9); frogs.croak(f, .5); })); [...blooms.values()].forEach((b, i) => g.later(i * .07, () => b.cheer())); }
    if (S.score > S.record) { S.record = g.save.pond = S.score; clearTimeout(S.st); S.st = setTimeout(() => g.store(), 1200); }
  };
  const add = (m, x, y, z, r, top, h, b, flower) => { const q = { m, k: 0, y, x, z, r, top, flower, dip: 0 }; const c = g.col(g.phys.cyl(x, h, z, r * (flower ? .95 : .96), flower ? .55 : .5, { bounce: b, cam: false, unsafe: true, firm: !!flower })); q.c = c; c.onBounce = () => landed(q, flower); spots.push(q); return q; };
  PADS.forEach(([x, z, r]) => { const m = mesh(lilyPad(r), lil); m.position.set(x, .1, z); m.rotation.y = x * 3; g.add(m); add(m, x, .1, z, r, .01, -.4, 8.4, false); });
  const pads = spots.slice(); FLOWERS.forEach(([x, z, h, r, b, c1, c2]) => { const f = lotus(r * .82, c1, c2, .12); f.position.set(x, h - .35 * r, z); g.add(f); g.add(mesh(tube([V(x, -3, z), V(x + .5, h * .4, z + .3), V(x, h - .2, z)], .22, '#4f8f45', 12, 8), plainMat)); add(f, x, h - .35 * r, z, r, .35 * r, h - .5, b, true).pair = [c1, c2]; });
  S.blooms = blooms; S.pads = pads; S.flowers = spots.slice(pads.length); g.scn.koi.cover.push(...pads);
  const frogs = g.frogs = new Frogs(g, pads);
  // The water itself: she can't sink here. It sends her back up, and nudges her toward the closest pad
  g.springy = (x, z) => x > -60 && x < 62 && z > -192 && z < -108; g.onSpring = () => { S.run = 0; S.last = null; const p = g.pl.pos; let b = null, bd = 9; for (const q of pads) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } if (b && bd > .1) { const v = Math.min(3.4, bd * .75); g.pl.drift = V((b.x - p.x) / bd * v, 0, (b.z - p.z) / bd * v); } rings.go(V(p.x, g.water.level + .06, p.z), '#8fe3ff', 2.2, .9); g.scn.koi.scare(p.x, p.z); g.onPad?.(); if (!S.told) { S.told = true; g.ui.hint('The pond is springy too, but touching the water starts your run again.', 6); } };
  g.landing = () => { S.run = 0; S.last = null; };
  // Morrow swims under the pads: they duck beneath her and bob up again in her wake
  const nw = g.newt, press = q => { if (nw.mode === 'off' || q.flower || nw.air && nw.y > .8) return 0; const dx = q.x - nw.x, dz = q.z - nw.z, d = fwd(nw.yaw), a = -(dx * d.x + dz * d.z), s = Math.abs(dx * -d.z + dz * d.x - nw.bx * tailK(a)), z = clamp(a, -8.5, 17), w = z > 5 ? 1.6 : 2.7; return Math.max(s - w, Math.abs(a - z)) < q.r ? 1 : 0; };
  g.each(dt => { const t = g.t; for (const q of spots) { const P = press(q); q.dv = ((q.dv || 0) + ((P - q.dip) * (P ? 60 : 22) - (q.dv || 0) * (P ? 12 : 2.6)) * dt); q.dip = clamp(q.dip + q.dv * dt, -.12, 1.1); q.c.on = q.dip < .35; q.k = Math.max(0, q.k - dt * 2.4); q.m.position.y = q.y + Math.sin(t * 1.4 + q.x) * .035 - Math.sin(q.k * Math.PI) * .32 - q.dip * 1.9; } for (const b of blooms.values()) b.upd(dt, S.hk ?? 1); frogs.update(dt); rings.update(dt); });
  return S;
}
