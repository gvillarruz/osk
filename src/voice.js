// Osk's voice. A big soft throat made from arithmetic: two reeds that will not quite agree, a rumble underneath, a mouth that opens and shuts,
// and a great deal of breath. Every sound is a handful of curves: [time, value] pairs over its own length.
//   f pitch in hertz, v loudness, o how wide the mouth is (his jaw follows the same curve), r roughness, a breath
import { lerp } from './util.js';
export const VOX = {
  // The long one, for waking up: a growl under the leaves that turns, half way, into an enormous yawn, and ends with a smack of the lips
  yawn: { d: 6.0, f: [[0, 44], [.8, 60], [1.4, 50], [2.0, 64], [2.9, 122], [3.7, 146], [4.5, 98], [5.4, 54], [6, 46]], v: [[0, 0], [.35, .75], [.9, 1], [1.5, .62], [2.1, .72], [3.0, 1], [3.8, .9], [4.7, .42], [5.5, .14], [6, 0]], o: [[0, .02], [1.3, .10], [2.1, .45], [3.0, 1], [4.0, 1], [4.7, .45], [5.2, .04], [5.45, .16], [5.65, 0], [6, 0]], r: [[0, 1], [1.5, 1], [2.3, .55], [3.1, .12], [4.0, .22], [4.9, .8], [6, 1]], a: [[0, .12], [1.8, .25], [3.0, .75], [4.0, 1], [5.2, .35], [6, 0]], smack: [5.40, 5.72] },
  yawnS: { d: 3.2, f: [[0, 62], [.9, 104], [1.5, 124], [2.2, 88], [3.2, 52]], v: [[0, 0], [.4, .5], [1.3, .8], [2.0, .5], [3.2, 0]], o: [[0, 0], [.5, .25], [1.1, .85], [1.8, .8], [2.5, .12], [3.2, 0]], r: [[0, .6], [1, .15], [2, .3], [3.2, .9]], a: [[0, .2], [1.4, .8], [2.4, .5], [3.2, 0]] },
  growl: { d: 2.4, f: [[0, 42], [.7, 56], [1.5, 48], [2.4, 40]], v: [[0, 0], [.4, .8], [1.2, 1], [2.4, 0]], o: [[0, 0], [.8, .14], [2.4, 0]], r: [[0, 1], [2.4, 1]], a: [[0, .1], [2.4, .15]] },
  low: { d: 2.3, f: [[0, 38], [.8, 45], [2.3, 37]], v: [[0, 0], [.5, .9], [1.4, .9], [2.3, 0]], o: [[0, 0], [.9, .10], [2.3, 0]], r: [[0, 1], [2.3, 1]], a: [[0, .06], [2.3, .12]] },
  purr: { d: 2.6, f: [[0, 52], [.7, 60], [1.6, 56], [2.6, 50]], v: [[0, 0], [.35, .7], [1.5, .75], [2.6, 0]], o: [[0, 0], [1, .05], [2.6, 0]], r: [[0, .95], [2.6, .95]], a: [[0, .05], [2.6, .10]], rate: 21 },
  hm: { d: 1.15, f: [[0, 84], [.35, 76], [1.15, 58]], v: [[0, 0], [.12, .8], [.5, .7], [1.15, 0]], o: [[0, .04], [.4, .12], [1.15, 0]], r: [[0, .25], [1.15, .7]], a: [[0, .1], [1.15, .2]] },
  ask: { d: .85, f: [[0, 66], [.25, 62], [.6, 96], [.85, 118]], v: [[0, 0], [.12, .7], [.55, .85], [.85, 0]], o: [[0, 0], [.5, .22], [.85, .08]], r: [[0, .5], [.5, .1], [.85, 0]], a: [[0, .1], [.85, .2]] },
  chuff: { d: 1.0, f: [[0, 92], [.16, 78], [.3, 100], [.46, 82], [.6, 108], [.8, 84], [1, 76]], v: [[0, 0], [.05, .9], [.2, .12], [.3, .95], [.48, .12], [.6, .9], [.8, .1], [1, 0]], o: [[0, .05], [.07, .28], [.2, .08], [.32, .30], [.48, .08], [.62, .30], [1, 0]], r: [[0, .35], [1, .4]], a: [[0, .7], [1, .6]] },
  joy: { d: 1.9, f: [[0, 96], [.35, 168], [.8, 212], [1.2, 188], [1.9, 128]], v: [[0, 0], [.18, .8], [.8, 1], [1.3, .7], [1.9, 0]], o: [[0, .1], [.4, .55], [.9, .85], [1.4, .5], [1.9, 0]], r: [[0, .4], [.4, .08], [1.9, .3]], a: [[0, .2], [.9, .35], [1.9, .3]] },
  grunt: { d: .5, f: [[0, 88], [.12, 74], [.5, 48]], v: [[0, 0], [.03, 1], [.18, .6], [.5, 0]], o: [[0, .22], [.12, .26], [.5, 0]], r: [[0, .5], [.5, .9]], a: [[0, .9], [.5, .3]] },
  heave: { d: .8, f: [[0, 54], [.45, 72], [.6, 98], [.8, 80]], v: [[0, 0], [.35, .6], [.58, 1], [.8, 0]], o: [[0, .02], [.45, .10], [.6, .38], [.8, .05]], r: [[0, .9], [.5, .6], [.8, .3]], a: [[0, .2], [.6, .9], [.8, .4]] },
  yelp: { d: .75, f: [[0, 150], [.10, 224], [.3, 170], [.75, 104]], v: [[0, 0], [.03, .9], [.25, .6], [.75, 0]], o: [[0, .3], [.10, .55], [.4, .2], [.75, 0]], r: [[0, .1], [.75, .35]], a: [[0, .5], [.75, .2]] },
  whine: { d: 1.5, f: [[0, 128], [.45, 186], [.8, 164], [1.1, 178], [1.5, 116]], v: [[0, 0], [.25, .50], [.8, .55], [1.5, 0]], o: [[0, 0], [.5, .10], [1.5, 0]], r: [[0, .04], [1.5, .12]], a: [[0, .22], [1.5, .3]] },
  oh: { d: .95, f: [[0, 104], [.25, 142], [.95, 96]], v: [[0, 0], [.08, .7], [.4, .6], [.95, 0]], o: [[0, .15], [.25, .42], [.7, .25], [.95, 0]], r: [[0, .08], [.95, .25]], a: [[0, .5], [.95, .4]] },
  sigh: { d: 2.0, f: [[0, 80], [.5, 86], [2.0, 48]], v: [[0, 0], [.4, .42], [1.2, .28], [2.0, 0]], o: [[0, .02], [.5, .20], [1.5, .10], [2.0, 0]], r: [[0, .3], [2.0, .8]], a: [[0, .8], [.6, 1.6], [2.0, .5]] },
  huff: { d: .6, f: [[0, 60], [.6, 50]], v: [[0, 0], [.06, .30], [.6, 0]], o: [[0, .02], [.1, .06], [.6, 0]], r: [[0, .5], [.6, .5]], a: [[0, 3], [.6, 2]] },
  pant: { d: .42, f: [[0, 62], [.42, 54]], v: [[0, 0], [.07, .16], [.42, 0]], o: [[0, .10], [.42, .06]], r: [[0, .5], [.42, .5]], a: [[0, 3], [.42, 2]] },
  // One long note, and up, and down again. He only ever does it when something answers
  song: { d: 4.2, f: [[0, 92], [.9, 98], [1.7, 147], [2.9, 150], [3.6, 128], [4.2, 110]], v: [[0, 0], [.5, .62], [1.8, .80], [3.1, .62], [4.2, 0]], o: [[0, .02], [1.0, .12], [1.9, .46], [3.0, .40], [4.2, .04]], r: [[0, .22], [1.4, .05], [3.2, .05], [4.2, .25]], a: [[0, .15], [2, .22], [4.2, .2]] },
  // Asleep: in through the nose with a rattle, and out again
  snore: { d: 4.4, f: [[0, 40], [1.2, 48], [1.7, 42], [2.4, 62], [4.4, 46]], v: [[0, 0], [.9, .75], [1.6, .10], [2.0, .05], [2.7, .30], [4.4, 0]], o: [[0, 0], [1.2, .03], [2.6, .12], [4.4, 0]], r: [[0, 1], [1.7, 1], [2.4, .3], [4.4, .5]], a: [[0, .5], [1.4, .7], [2.4, 1.8], [4.4, 1]] },
  roar: { d: 2.3, f: [[0, 62], [.4, 118], [.9, 152], [1.5, 104], [2.3, 50]], v: [[0, 0], [.2, .9], [.8, 1.25], [1.4, 1], [2.3, 0]], o: [[0, .15], [.4, .85], [1.1, 1], [1.7, .5], [2.3, 0]], r: [[0, .9], [.8, .65], [2.3, 1]], a: [[0, .5], [.8, 1.2], [2.3, .5]] },
  // His own name
  name: { d: 2.3, f: [[0, 66], [.5, 92], [1.2, 78], [1.6, 62], [2.3, 58]], v: [[0, 0], [.3, .85], [1.0, .9], [1.45, .12], [1.6, 0], [2.3, 0]], o: [[0, .05], [.45, .48], [1.1, .40], [1.5, .10], [2.0, .16], [2.3, 0]], r: [[0, .5], [.6, .22], [1.6, .6], [2.3, 1]], a: [[0, .2], [1.2, .5], [2.3, 0]], hiss: [1.38, .72], click: 2.08 }
};
export const curve = (l, t) => { if (t <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (t < l[i][0]) return lerp(l[i - 1][1], l[i][1], (t - l[i - 1][0]) / (l[i][0] - l[i - 1][0])); return l.at(-1)[1]; };
// Which sound goes with which thing he does, how he feels, and what he says
export const ACT = { yawn: 'yawnS', relax: 'sigh', flinch: 'yelp', touch: 'grunt', crouch: 'heave', nudge: 'huff', wag: 'purr', tilt: 'ask', paw: 'ask', bowplay: 'chuff', sneeze: 'huff', shakeoff: 'chuff' };
export const FEEL = { worry: 'whine', wow: 'oh', happy: 'chuff', glad: 'purr', tender: 'hm', sad: 'whine', brave: 'growl' };
export const said = s => /^Ohh/.test(s) ? 'name' : /\?/.test(s) ? 'ask' : /^R/.test(s) ? 'low' : 'hm';
export function sing(A, kind, { v = 1, pan = 0, up = 1, len = 1 } = {}) {
  const K = VOX[kind]; if (!K || !A.ok) return 0; const c = A.c, t0 = c.currentTime + .03, d = K.d * len, out = A.out(pan, .5), N = Math.max(12, Math.ceil(d * 28)), arr = f => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = f(i / (N - 1) * K.d); return a; }, set = (p, f) => { const a = arr(f); p.setValueAtTime(a[0], t0); p.setValueCurveAtTime(a, t0, d); };
  const amp = c.createGain(), G = .50 * v; amp.gain.value = 0; set(amp.gain, t => curve(K.v, t) * G); amp.connect(out);
  // The throat: three resonances that slide as the mouth opens, and the chest under them
  const mix = c.createGain(), form = (a, b, Q, g0, g1) => { const F = c.createBiquadFilter(), g = c.createGain(); F.type = 'bandpass'; F.Q.value = Q; set(F.frequency, t => lerp(a, b, curve(K.o, t))); set(g.gain, t => lerp(g0, g1, curve(K.o, t))); mix.connect(F); F.connect(g); g.connect(amp); }; form(245, 610, 3.2, 1.5, 1.5); form(640, 1080, 4.5, .55, 1.0); form(1900, 2500, 5, .10, .34); { const F = c.createBiquadFilter(), g = c.createGain(); F.type = 'lowpass'; F.frequency.value = 190; g.gain.value = .85; mix.connect(F); F.connect(g); g.connect(amp); }
  // The reeds, and the flutter that makes a growl of them
  const am = c.createGain(), n = c.createBufferSource(), nl = c.createBiquadFilter(), nf = c.createGain(), fl = c.createOscillator(), fg = c.createGain(), na = c.createGain(); am.connect(mix); set(am.gain, t => 1 - .46 * curve(K.r, t)); n.buffer = A.white; n.loop = true; nl.type = 'lowpass'; nl.frequency.value = 26; n.connect(nl); nl.connect(nf); set(nf.gain, t => 42 * curve(K.r, t) * .55 + 6); nl.connect(na); set(na.gain, t => 5 * curve(K.r, t)); na.connect(am.gain); fl.type = 'triangle'; fl.frequency.value = K.rate || 27; fl.connect(fg); set(fg.gain, t => .44 * curve(K.r, t)); fg.connect(am.gain);
  const osc = [['sawtooth', 1, .50], ['sawtooth', 1.011, .34], ['square', .5, .22], ['sine', 1, .55]].map(([ty, m, g]) => { const o = c.createOscillator(), q = c.createGain(); o.type = ty; set(o.frequency, t => curve(K.f, t) * m * up); nf.connect(o.frequency); q.gain.value = g; o.connect(q); q.connect(am); return o; });
  // Breath
  const b = c.createBufferSource(), bf = c.createBiquadFilter(), bg = c.createGain(); b.buffer = A.white; b.loop = true; bf.type = 'bandpass'; bf.Q.value = .8; set(bf.frequency, t => lerp(520, 1500, curve(K.o, t))); set(bg.gain, t => .16 * curve(K.a, t)); b.connect(bf); bf.connect(bg); bg.connect(amp);
  for (const o of [...osc, fl]) { o.start(t0); o.stop(t0 + d + .05); } n.start(t0, Math.random()); n.stop(t0 + d + .05); b.start(t0, Math.random()); b.stop(t0 + d + .05);
  const later = (s, f) => { const e = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); e.buffer = A.white; e.connect(F); F.connect(g); g.connect(out); f(F, g.gain, t0 + s * len); e.start(t0 + s * len, Math.random()); e.stop(t0 + s * len + 1); };
  for (const s of K.smack || []) { later(s, (F, g, t) => { F.type = 'bandpass'; F.frequency.setValueAtTime(700, t); F.frequency.exponentialRampToValueAtTime(1900, t + .05); F.Q.value = 2.5; g.setValueAtTime(0, t); g.linearRampToValueAtTime(.20 * v, t + .008); g.exponentialRampToValueAtTime(.0006, t + .11); }); }
  if (K.hiss) later(K.hiss[0], (F, g, t) => { F.type = 'bandpass'; F.frequency.value = 4700; F.Q.value = 1.2; g.setValueAtTime(0, t); g.linearRampToValueAtTime(.10 * v, t + .14); g.linearRampToValueAtTime(.07 * v, t + K.hiss[1] * .8); g.linearRampToValueAtTime(0, t + K.hiss[1]); });
  if (K.click) later(K.click, (F, g, t) => { F.type = 'bandpass'; F.frequency.value = 1500; F.Q.value = 1.4; g.setValueAtTime(0, t); g.linearRampToValueAtTime(.24 * v, t + .004); g.exponentialRampToValueAtTime(.0006, t + .06); });
  return d;
}
