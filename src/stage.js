// The colour script. Each chapter owns a palette and a handful of sights; nothing arrives before its moment,
// and the finale is the first time every colour is on screen together.
import * as THREE from 'three';
import { U } from './gfx.js';
import { leafTint } from './flora.js';
import { clamp, ease } from './util.js';
const F0 = { canola: 0, nemo: 0, cosmos: 0, lily: 0, lav: 0, pampas: 0, ginkgo: 0, maple: 0 }, KEYS = ['leaves', 'momiji', 'ginkgo', 'sakura', 'hydra', 'wist', 'pine', 'needles', 'bamboo'];
const all = (c, m) => Object.fromEntries(KEYS.map(k => [k, [c, m]]));
// wild: daisy, poppy, violet spire, pink spire, buttercup. show: groups of scenery on view.
export const STAGES = [
  { name: 'home', grass: [.9, 1.05, .84], f: { nemo: 1 }, wild: [1, 0, 0, .75, .7], pet: ['#ffffff', 0, 1, 24], show: ['day', 'open'], leaf: { momiji: ['#9ccf4a', .95], ginkgo: ['#86c653', .95], hydra: ['#9cd070', .85], wist: ['#a5d878', .85] } },
  { name: 'forest', grass: [1.22, .98, .56], f: { lily: 1, pampas: 1, ginkgo: 1, maple: 1 }, wild: [.25, .85, 0, 0, 1], pet: ['#ffb84a', .55, 1, 24], show: ['shroom', 'wood'], leaf: { sakura: ['#f08a35', .95], hydra: ['#d8a53c', .9], leaves: ['#c3b02e', .5], wist: ['#e8b83e', .9], needles: ['#6f8a35', .35], pine: ['#7d9a3c', .35] } },
  { name: 'rain', grass: [.7, .95, 1.08], f: { lav: 1 }, wild: [.2, 0, 1, .8, 0], pet: ['#e3b0ff', 0, .5, 24], show: ['shroom', 'open', 'watergate', 'hyd'], leaf: { leaves: ['#4fa08c', .5], momiji: ['#9a62c4', .85], ginkgo: ['#5fa596', .9], sakura: ['#ee92da', .5], needles: ['#3f7f92', .45], pine: ['#4a92a0', .45], bamboo: ['#5fb09c', .4] } },
  { name: 'clouds', grass: [.68, .92, 1.3], f: { cosmos: 1 }, wild: [1, 0, .35, 0, 0], pet: ['#dcebff', 0, 1.6, 1e4], show: ['shroom', 'open', 'watergate', 'isles', 'range'], leaf: { ...all('#86aee6', .72), sakura: ['#eaf3ff', .9], ginkgo: ['#c4dcfa', .88], hydra: ['#84dcff', .75], wist: ['#b4d0ff', .75], needles: ['#4c7cc0', .6], leaves: ['#5f92cc', .6] } },
  { name: 'storm', grass: [.62, .76, 1], f: {}, wild: [.12, 0, .1, 0, 0], pet: ['#7f92c8', 1, 2.4, 24], show: ['shroom', 'open', 'watergate', 'seagate', 'pier'], leaf: { ...all('#46669c', .85), sakura: ['#7083b8', .92], hydra: ['#5570ac', .9] } },
  { name: 'light', grass: [1.02, 1.03, .92], f: { canola: 1, nemo: 1, cosmos: 1, lily: 1, lav: 1, pampas: 1, ginkgo: 1, maple: 1 }, wild: [1, 1, 1, 1, 1], pet: ['#ffffff', 0, 1, 40], show: ['shroom', 'open', 'watergate', 'seagate', 'pier', 'isles', 'range', 'hyd', 'day', 'fest'], leaf: {} }
];
// Before the beacon is lit, the last chapter is still drained of colour
const DAWN = { grass: [.8, .86, 1.12], f: {}, wild: [.35, 0, .3, 0, 0], pet: ['#c0b4e8', 0, .8, 24], show: ['shroom', 'open', 'watergate', 'seagate', 'pier', 'isles'], leaf: { ...all('#7f86c4', .72), sakura: ['#b0a4da', .85], needles: ['#565f9c', .6] } };
const c = new THREE.Color();
export class Stage {
  static full = STAGES[5];
  constructor(g) { this.g = g; this.w = null; }
  apply(s) {
    const g = this.g, f = { ...F0, ...s.f }; this.s = s; this.w = null; U.uWave.value.set(0, 0, 0, 0); U.uGrass.value.setRGB(...s.grass); U.uFA.value.set(f.canola, f.nemo, f.cosmos, f.lily); U.uFB.value.set(f.lav, f.pampas, f.ginkgo, f.maple);
    for (const k of KEYS) { const t = s.leaf[k] || ['#ffffff', 0]; c.set(t[0]); leafTint(k).value.set(c.r, c.g, c.b, t[1]); }
    g.meadow.stage(f, s.wild); g.scn.stage(s.show); g.flora.stage(s.show); const P = g.scn.petU; P.tint.value.set(s.pet[0]); P.leaf.value = s.pet[1]; P.mul.value = s.pet[2]; P.top.value = s.pet[3]; for (const i of g.b.isles) i.g.visible = s.show.includes('isles');
  }
  set(i) { this.apply(i === 5 || i === 6 ? DAWN : STAGES[Math.min(i, 5)]); }
  // Colour floods back across the valley from a point, in a widening ring
  bloom(x, z, dur = 10) { const S = STAGES[5], g = this.g; g.scn.stage(S.show); g.flora.stage(S.show); g.meadow.stage({ ...F0, ...S.f }, this.s.wild, true); this.w = { t: 0, dur, x, z }; U.uWave.value.set(x, z, .01, 0); }
  update(dt) { const w = this.w; if (!w) return; w.t = Math.min(1, w.t + dt / w.dur); U.uWave.value.z = 8 + 780 * ease.in(w.t) * .6 + 780 * .4 * w.t; const P = this.g.scn.petU; P.tint.value.lerp(c.set('#ffffff'), clamp(dt)); if (w.t >= 1) this.apply(STAGES[5]); }
}
