// The sound desk: mixes the score (music.js), the weather and every sound effect. All synthesised, no samples.
import { clamp, lerp } from './util.js';
import { Music, hz } from './music.js';
import { bed, seat } from './mix.js';
import { sing } from './voice.js';
// One call in different registers, from the First Moth up to the sisters.
const FAMILY = [78, 81, 86, 85, 81];
const HUM = FAMILY.map(n => n - 12), MOTH_CALL = FAMILY.map(n => n - 24);
export const WIND_BEATS = [.42, .42, .95, .42, 1.3];

export class Audio {
  constructor() { this.m = new Music(); this.vol = { music: .7, sfx: .8 }; this.song = null; this.amb = {}; this.wantAmb = {}; this.ok = false; }
  start(ctx) {
    if (this.ok) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = ctx || new C({ latencyHint: 'balanced' }); this.ok = true;
    this.master = c.createDynamicsCompressor(); this.master.threshold.value = -12; this.master.knee.value = 14; this.master.ratio.value = 3; this.master.attack.value = .012; this.master.release.value = .28; this.master.connect(c.destination); this.mus = c.createGain(); this.sfx = c.createGain(); this.duck = c.createGain(); this.bed = c.createGain(); this.bed.gain.value = .3; this.mus.connect(this.duck); this.duck.connect(this.bed); this.bed.connect(this.master); this.sfx.connect(this.master); this.setVol('music', this.vol.music); this.setVol('sfx', this.vol.sfx);
    const room = (sec, dark, early) => { const len = sec * c.sampleRate | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k), pre = early ? .018 * c.sampleRate | 0 : 0; let lp = 0, hp = 0, e2 = 0; for (let i = pre; i < len; i++) { const x = (i - pre) / (len - pre), e = (1 - x) ** 1.4 * Math.exp(-4.6 * x); lp += ((Math.random() * 2 - 1) - lp) * lerp(.62, dark, Math.sqrt(x)); hp += (lp - hp) * .012; d[i] = (lp - hp) * e; e2 += d[i] * d[i]; } if (early) for (let j = 0; j < 9; j++) { const at = (.011 + j * .0083 + Math.random() * .006) * c.sampleRate | 0; d[at] += (j % 2 ? -1 : 1) * .5 * (1 - j / 11) * Math.sqrt(e2 / 26); } const g = 1 / Math.sqrt(e2); for (let i = 0; i < len; i++) d[i] *= g; } return ir; };
    this.rev = c.createConvolver(); this.rev.normalize = false; this.rev.buffer = room(3.6, .09, true); const rg = c.createGain(); rg.gain.value = .34; this.rev.connect(rg); rg.connect(this.mus); this.rs = c.createConvolver(); this.rs.normalize = false; this.rs.buffer = this.rev.buffer; /* the very room the orchestra is in */ const r2 = c.createGain(); r2.gain.value = .19; this.rs.connect(r2); r2.connect(this.sfx); this.under = c.createGain(); this.under.connect(this.sfx); this.seats = new Map();
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + .029 * w; b1 = .985 * b1 + .032 * w; b2 = .95 * b2 + .048 * w; d[i] = (b0 + b1 + b2 + w * .05) * 1.8; } this.noise = n; const wn = this.white = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), q = wn.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; this.m.open(c, this.mus, this.rev); this.m.white = this.white;
    this.mkAmb('wind', 'lowpass', 420, .6); this.mkAmb('rain', 'highpass', 1400, .3, this.white); this.mkAmb('rainlow', 'bandpass', 500, .5); this.mkAmb('stream', 'bandpass', 900, .8); this.mkAmb('sea', 'lowpass', 600, .4); this.mkAmb('fly', 'bandpass', 520, .7); this.mkDread(); for (const k in this.wantAmb) this.ambient(k, this.wantAmb[k]); if (this.song) { const s = this.song; this.song = null; this.play(s); }
    if (!ctx) this.timer = setInterval(() => { if (!this.own && c.state === 'running') this.m.tick(document.hidden ? 1.4 : .5); }, 90);
  }
  setVol(k, v) { this.vol[k] = v; if (this.ok) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v * (k === 'music' ? .75 : 1), this.c.currentTime, .1); if (k === 'music' && this.own && !this.ownG) this.own.volume = v; }
  mkAmb(k, type, f, q, buf) { const c = this.c, s = c.createBufferSource(); s.buffer = buf || this.noise; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(0, Math.random() * 2); this.amb[k] = { g, fl, f }; }
  // Something enormous, breathing: two low notes that will not quite agree, and wind down a chimney, swelling and sinking together
  mkDread() { const c = this.c; this.mkAmb('dread', 'lowpass', 130, .9); const a = this.amb.dread, T = c.createGain(), l = c.createOscillator(), lg = c.createGain(), F = c.createBiquadFilter(); a.fl.disconnect(); T.gain.value = .62; l.frequency.value = .43; lg.gain.value = .36; l.connect(lg); lg.connect(T.gain); l.start(); F.type = 'lowpass'; F.frequency.value = 170; for (const [f, v] of [[41.2, .34], [43.65, .30], [61.7, .10]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(F); o.start(); } F.connect(T); a.fl.connect(T); T.connect(a.g); }
  ambient(k, v, f) { this.wantAmb[k] = v; const a = this.amb[k]; if (a) { a.g.gain.setTargetAtTime(v, this.c.currentTime, .6); if (f) a.fl.frequency.setTargetAtTime(a.f * f, this.c.currentTime, .3); } }
  // Player-chosen local track: stays on their device
  useOwn(file) { this.clearOwn(); const el = this.own = new window.Audio(URL.createObjectURL(file)); el.loop = true; el.volume = this.vol.music; if (this.ok) try { const s = this.c.createMediaElementSource(el), g = this.ownG = this.c.createGain(); g.gain.value = .2; s.connect(g); g.connect(this.master); el.volume = 1; } catch { this.ownG = null; } el.play().catch(() => {}); if (this.ok) this.duck.gain.setTargetAtTime(0, this.c.currentTime, .3); }
  clearOwn() { if (this.own) { this.own.pause(); this.ownG?.disconnect(); this.ownG = null; URL.revokeObjectURL(this.own.src); this.own = null; if (this.ok) this.duck.gain.setTargetAtTime(1, this.c.currentTime, .5); } }
  play(name, section) { if (this.song === name && !section) return; this.song = name; if (name) this.piece = name; if (this.ok) this.m.play(name, section); }
  // How lively things are right now (0 to 1): running, galloping and fast flight bring the drums in
  energy(v, dt) { const m = this.m; m.live += (v - m.live) * (1 - Math.exp(-dt * (v > m.live ? .9 : .5))); }
  // How many of the players are still playing, 0 to 1
  full(v) { this.m.full = v; }
  // Let the music sink or swell under a scene
  level(v, s = 1.2) { this.lv = v; if (this.ok) this.duck.gain.setTargetAtTime(this.own ? 0 : v, this.c.currentTime, s / 3); }
  // Where the music sits, frame by frame: every piece has a loudness that suits its scene, and it makes room for people talking (mix.js)
  // The music makes room for something: it leans back by so many decibels, waits, and comes in again
  dip(db = 6, hold = .5) { this.dpD = Math.max(this.dpD || 0, db); this.dpH = Math.max(this.dpH || 0, hold); }
  sit(dt, st) { const q = this.q ||= { k: .2, d: .6, low: 0 }, w = bed(this, st); if (this.dpD > .05) { w.k *= 10 ** (-this.dpD / 20); if ((this.dpH -= dt) < 0) this.dpD *= Math.exp(-dt * 2.4); } else this.dpD = this.dpH = 0; q.k += (w.k - q.k) * (1 - Math.exp(-dt / (w.k < q.k ? .16 : .75))); q.d += (w.d - q.d) * (1 - Math.exp(-dt * .5)); this.m.dens = q.d; q.low = !this.own && this.lv < .25 ? q.low + dt : 0; if (q.low > (this.lv < .02 ? 10 : 6)) { q.low = 0; this.level(.34, 4); } if (this.ok && (this.sT = (this.sT || 0) - dt) < 0) { this.sT = .05; this.bed.gain.setTargetAtTime(q.k, this.c.currentTime, .06); this.under.gain.setTargetAtTime(st.talk ? .72 : 1, this.c.currentTime, st.talk ? .10 : .35); if (this.ownG) this.ownG.gain.setTargetAtTime(this.vol.music * q.k * 1.5, this.c.currentTime, .06); } }
  // Sound effects ---------------------------------------------------------------
  // Where a sound sits: its own level, how much of the room is on it, and whether it keeps its voice down while somebody is speaking
  sit1(k) { let q = this.seats.get(k); if (!q) { const s = seat(k), c = this.c; q = { ...s, d: c.createGain(), w: c.createGain() }; q.d.gain.value = q.w.gain.value = this.raw ? 1 : s.g; q.d.connect(s.talk ? this.sfx : this.under); q.w.connect(this.rs); this.seats.set(k, q); } return q; }
  as(k, fn) { const was = this.cur; this.cur = this.sit1(k); try { fn(); } finally { this.cur = was; } }
  out(pan = 0, wet = 0) { const c = this.c, g = c.createGain(), q = this.cur, a = wet + (q?.air || 0), D = q ? q.d : this.sfx, W = q ? q.w : this.rs; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(D); if (a) { const w = c.createGain(); w.gain.value = a; p.connect(w); w.connect(W); } } else g.connect(D); return g; }
  puff(f, q, d, v, type = 'bandpass', f2, pan, delay = 0) { if (!this.ok) return; const c = this.c, t = c.currentTime + delay, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white; F.type = type; F.frequency.setValueAtTime(f, t); if (f2) F.frequency.exponentialRampToValueAtTime(f2, t + d); F.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.03, d * .2)); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(F); F.connect(g); g.connect(this.out(pan)); s.start(t, Math.random()); s.stop(t + d + .02); }
  // One note on an instrument from the score
  ring(k, m, v, pan = 0, delay = 0) { if (!this.ok || m == null) return; this.m.note(k, m, this.c.currentTime + .01 + delay, .6, v, { to: this.out(pan, .8) }); }
  held(k, l, d, v, delay = 0) { if (!this.ok) return; for (const m of l) this.m.note(k, m, this.c.currentTime + .02 + delay, d, v, { to: this.out(0, 1) }); }
  tone(f, d, v, type = 'sine', f2, pan = 0, wet = .3, delay = 0) { if (!this.ok) return; const c = this.c, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * .8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g); g.connect(this.out(pan, wet)); o.start(t); o.stop(t + d + .02); }
  // A note that shakes like a jelly and settles
  wob(f, d, v, rate, deep, pan = 0, delay = 0) { if (!this.ok) return; const c = this.c, t = c.currentTime + delay, o = c.createOscillator(), l = c.createOscillator(), a = c.createGain(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f * .72, t + d); l.frequency.setValueAtTime(rate, t); l.frequency.linearRampToValueAtTime(rate * .62, t + d); a.gain.setValueAtTime(f * deep, t); a.gain.linearRampToValueAtTime(f * deep * .25, t + d); l.connect(a); a.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setTargetAtTime(0, t + d * .35, d * .22); o.connect(g); g.connect(this.out(pan, .35)); o.start(t); l.start(t); o.stop(t + d + .1); l.stop(t + d + .1); }
  step(surf, v = 1) { if (this.ok) this.as('step', () => this.tread(surf, v)); }
  tread(surf, v) { ({ grass: () => this.puff(1900 + Math.random() * 900, .8, .09, .1 * v), dust: () => { this.puff(620 + Math.random() * 260, .9, .10, .11 * v, 'bandpass'); this.puff(3400 + Math.random() * 900, 1.2, .05, .035 * v); }, wood: () => { this.tone(150 + Math.random() * 40, .09, .13 * v, 'triangle', 80, 0, .05); this.puff(700, 1, .05, .06 * v); }, stone: () => this.puff(2700 + Math.random() * 500, 1.6, .05, .1 * v), water: () => this.puff(900 + Math.random() * 500, .8, .2, .13 * v, 'bandpass', 400) })[surf]?.(); }
  s(k, o = {}) { if (!this.ok) return; const n = k === 'osk' ? 'osk:' + (o.k || 'hm') : k === 'stamp' && o.big ? 'stampbig' : k, q = this.sit1(n); if (q.dip && (o.v ?? 1) > .3) this.dip(q.dip * Math.min(1, o.v ?? 1), q.hold); this.as(n, () => this.make(k, o)); }
  make(k, o) {
    const p = o.pan || 0, r = Math.random; switch (k) {
      case 'jump': this.puff(500, .8, .18, .09, 'bandpass', 1500); break; case 'land': this.puff(320, .6, .14, .2, 'lowpass'); break; case 'bounce': this.tone(170 * (o.f || 1), .42, .26 * (o.v ?? 1), 'sine', 470 * (o.f || 1), 0, .3); this.tone(340, .2, .05 * (o.v ?? 1), 'triangle', 800); break;
      case 'open': this.puff(700, .7, .2, .2, 'bandpass', 2400); this.tone(420, .1, .06, 'triangle', 700); break; case 'close': this.puff(1800, .7, .13, .12, 'bandpass', 600); break;
      case 'collect': { const n = (o.n || 0) % 11, a = this.m.tone(n, 72), b = this.m.tone(n + 2, 72); this.ring('box', a, .5, p); this.ring('glock', b, .22, p, .07); break; }
      // A lily pad: a little run of bells that climbs with every pad in a row, with glitter falling off the end
      // A pad opening into a flower: a harp running up, a breath of air, and something very small and bright at the top
      // Somebody very large, singing to somebody very far away
      case 'whale': { const c = this.c, g = this.out(o.pan ?? (r() - .5) * .8, 1), n = o.n || 0, L = [[196, 294, 220, 2.6], [165, 131, 247, 3.0], [262, 392, 311, 2.2]], q = [L[n % 3], L[(n + 1) % 3]]; g.gain.value = .5 * (o.v ?? 1); let t = c.currentTime + .03; for (const [a, b, e, d] of q) { for (const [m, k] of [[1, .13], [2, .035], [3, .012], [.5, .05]]) { const w = c.createOscillator(), G = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); w.frequency.setValueAtTime(a * m, t); w.frequency.exponentialRampToValueAtTime(b * m, t + d * .45); w.frequency.exponentialRampToValueAtTime(e * m, t + d); lf.frequency.value = 4.6; lg.gain.value = a * m * .011; lf.connect(lg); lg.connect(w.frequency); G.gain.setValueAtTime(.0001, t); G.gain.linearRampToValueAtTime(k, t + d * .28); G.gain.linearRampToValueAtTime(k * .7, t + d * .7); G.gain.linearRampToValueAtTime(.0001, t + d); w.connect(G); G.connect(g); w.start(t); w.stop(t + d + .05); lf.start(t); lf.stop(t + d + .05); } t += d * .82; } break; }
      // Wind on its way: it climbs until it is here
      case 'gust': { const c = this.c, g = this.out(0, .4), s = c.createBufferSource(), F1 = c.createBiquadFilter(), t = c.currentTime; s.buffer = this.noise; s.loop = true; F1.type = 'bandpass'; F1.Q.value = 2.4; F1.frequency.setValueAtTime(260, t); F1.frequency.exponentialRampToValueAtTime(1900, t + .95); F1.frequency.exponentialRampToValueAtTime(300, t + 1.5); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5 * (o.v ?? 1), t + .9); g.gain.exponentialRampToValueAtTime(.0004, t + 1.5); s.connect(F1); F1.connect(g); s.start(t, r()); s.stop(t + 1.55); break; }
      // Out of the far side: the wind torn in half, a shimmer of leaves, and a bright chord going up in the key of the music
      case 'through': { this.puff(420, .7, .5, .30, 'lowpass', 90); this.puff(3200, .5, .9, .12, 'highpass', 900, -.5, .02); this.puff(3600, .5, .9, .12, 'highpass', 1000, .5, .05); [0, 2, 3, 5].forEach((n, i) => this.ring('harp', this.m.tone(n + 1, 66), .5, (i - 1.5) * .25, .05 + i * .055)); this.ring('glock', this.m.tone(6, 78), .22, 0, .30); break; }
      case 'spout': this.puff(1500, .5, 1.1, .16 * (o.v ?? 1), 'bandpass', 500); this.puff(4200, .6, .7, .06 * (o.v ?? 1), 'highpass', 2600); break;
      // A great heap of dry leaves, gone through at a gallop
      case 'leaves': for (let i = 0; i < 9; i++) this.puff(2600 + r() * 2600, .8, .10 + r() * .22, .050 * (1 - i / 12), 'bandpass', 1500 + r() * 2500, r() * .8 - .4, i * .045); break;
      // The three elements, coming home. Always in whatever chord the music has got to
      case 'windback': { const T = k => this.m.tone(k, 57); for (let i = 0; i < 34; i++) { const u = i / 34, w = Math.sin(u * 9.4) * .5 + .5; this.ring('harp', T(Math.round(w * 11 + u * 3)), .20 + .16 * w, Math.sin(u * 12) * .7, .05 + u * 4.6); } for (let i = 0; i < 4; i++) { this.puff(380 + i * 120, .55, 2.4, .13, 'bandpass', 1500 + i * 260, i % 2 ? .5 : -.5, i * 1.15); } break; }
      case 'rainback': { const T = k => this.m.tone(k, 72); for (let i = 0; i < 30; i++) { const u = i / 30, q = u * u * .25 + u * .75; this.ring(i % 3 ? 'glock' : 'box', T(i < 12 ? i % 5 + (i / 3 | 0) : 9 - Math.floor(r() * 9)), i < 12 ? .26 : .16 + r() * .12, r() * 1.4 - .7, .1 + q * 7.2 + r() * .10); } this.puff(6200, .5, 5.4, .022, 'highpass', 5200, 0, 3); break; }
      case 'skyback': { const T = k => this.m.tone(k, 62); for (let i = 0; i < 9; i++) this.ring('box', T(i), .24, (i % 2 ? .4 : -.4), .15 + i * .20); [0, 2, 4, 6].forEach((k, i) => this.ring('harp', T(k) - 12, .42, 0, 3.8 + i * .05)); for (let i = 0; i < 16; i++) this.ring('harp', T(2 + (i % 8) + (i / 8 | 0) * 2), .22, Math.sin(i) * .6, 4.1 + i * .22); break; }
      case 'bloom': { const n = o.n || 0, T = k => this.m.tone(k, 55), F = o.first ? 1 : .5; for (let i = 0; i < (o.first ? 9 : 4); i++) this.ring('harp', T(n + i), (.17 + i * .012) * F, (i % 2 ? .4 : -.4), .12 + i * .085); if (o.first) { this.puff(700, .7, 1.5, .030, 'bandpass', 2600); [0, 2, 4].forEach((k, i) => this.ring('glock', T(n + 9 + k), .11, i * .4 - .4, .98 + i * .09)); this.tone(hz(T(n + 2)), 2.2, .022, 'sine', 0, 0, .95, .5); this.tone(hz(T(n + 4)), 2.4, .018, 'sine', 0, 0, .95, .62); } break; }
      case 'pad': { const n = o.n || 0, T = k => this.m.tone(k, 67); [0, 2, 4].forEach((k, i) => this.ring('box', T(n + k), .5 - i * .08, (i - 1) * .3, i * .055)); this.ring('glock', T(n + 5), .24, .2, .17); this.ring('harp', T(Math.max(0, n - 3)), .5, 0, 0); for (let i = 0; i < 6; i++) this.tone(hz(T(n + 7 + (i * 3 + n) % 5) + 12), .5, .020 * (1 - i / 8), 'sine', 0, r() * 1.4 - .7, .95, .20 + i * .062 + r() * .02); this.puff(6200, .9, .55, .022, 'bandpass', 9800); if (o.fresh || o.flower) { this.ring('glock', T(n + 7), .18, -.3, .26); this.ring('glock', T(n + 9), .14, .3, .33); } break; }
      // The pond throwing her back: a wet boing and two sleepy bells
      // A duckling's peep, or a small creature's squeak: one or two quick rising chirps
      case 'peep': { const f = 2500 * (o.f || 1), v = .05 * (o.v ?? 1); this.tone(f, .10, v, 'sine', f * 1.42, p, .35); this.tone(f * 2.02, .06, v * .22, 'sine', f * 2.7, p, .3); if (r() < .6) this.tone(f * 1.08, .09, v * .8, 'sine', f * 1.5, p, .35, .13); break; }
      case 'spring': this.puff(1100, .5, .5, .26, 'bandpass', 380); this.tone(150, .55, .24, 'sine', 520, 0, .35); this.tone(300, .4, .07, 'triangle', 940, 0, .4, .04); this.ring('harp', this.m.tone(2, 60), .5, 0, .06); this.ring('harp', this.m.tone(0, 60), .4, 0, .17); break;
      // Ribbit: two buzzy pulses through a throat. Small frogs are higher
      case 'frog': { const c = this.c, G = this.out(p, .35), v = (o.v ?? 1) * .5, F0 = 96 * (o.f || 1); [[0, .13, .92, 1.10], [.19, .20, 1.0, 1.42]].forEach(([dl, d, a, b], i) => { const t = c.currentTime + .02 + dl, q = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(), e = c.createGain(), mix = c.createGain(); q.type = 'sawtooth'; q.frequency.setValueAtTime(F0 * a, t); q.frequency.linearRampToValueAtTime(F0 * b, t + d); am.type = 'square'; am.frequency.value = 33 + r() * 5; ag.gain.value = .42; e.gain.value = .58; am.connect(ag); ag.connect(e.gain); for (const [f, Q, w] of [[430, 5, 1], [980, 7, .8], [2050, 8, .30]]) { const B = c.createBiquadFilter(), bg = c.createGain(); B.type = 'bandpass'; B.frequency.setValueAtTime(f * (o.f || 1) * .9, t); B.frequency.linearRampToValueAtTime(f * (o.f || 1) * 1.15, t + d); B.Q.value = Q; bg.gain.value = w; q.connect(B); B.connect(bg); bg.connect(e); } e.connect(mix); mix.connect(G); mix.gain.setValueAtTime(0, t); mix.gain.linearRampToValueAtTime(v * (i ? 1 : .7), t + .02); mix.gain.setValueAtTime(v * (i ? 1 : .7), t + d * .6); mix.gain.linearRampToValueAtTime(0, t + d); q.start(t); am.start(t); q.stop(t + d + .02); am.stop(t + d + .02); }); break; }
      case 'chime': {
        const f = hz(o.beat == null ? [74, 78, 81][o.n] : FAMILY[o.beat]), v = o.v ?? 1;
        this.tone(f, 2.6, .24 * v, 'sine', 0, p, .9);
        this.tone(f * 2.76, 1.3, .09 * v, 'sine', 0, p, .9);
        this.tone(f * 5.4, .5, .05 * v, 'sine', 0, p, .9);
        break;
      }
      case 'good': [0, 1, 2, 3].forEach(n => { this.ring('harp', this.m.tone(n + 1, 66), .6, 0, n * .09); this.ring('box', this.m.tone(n + 1, 78), .32, 0, n * .09 + .01); }); break; case 'bad': this.tone(210, .35, .12, 'triangle', 150); break; case 'big': for (let i = 0; i < 11; i++) this.ring('harp', this.m.tone(i, 55), .55, (i - 5) / 7, i * .055); for (let i = 0; i < 3; i++) this.ring('box', this.m.tone(i + 2, 79), .34, 0, .6 + i * .09); this.held('choir', [this.m.tone(1, 60), this.m.tone(2, 60), this.m.tone(3, 60)], 2.2, .34); if (this.ok) this.m.gate && this.m.hit('swell', this.c.currentTime, .05); break;
      // Osk's bell, rung properly: brass, with the hum under it and the shiver over it, and the hills handing it back
      case 'ding': { const f = [1244.5, 1108.7, 1244.5, 1108.7, 1244.5][(o.n || 0) % 5], v = (o.v ?? 1) * .30; for (const [m, a, d] of [[.5, .30, 1.9], [1, 1, 1.5], [1.19, .26, 1.1], [1.5, .34, .95], [2, .46, .85], [2.74, .22, .5], [3.76, .12, .32], [5.4, .06, .18]]) this.tone(f * m * (1 + (r() - .5) * .001), d, v * a, 'sine', 0, p, .45); this.puff(6200, 1.4, .035, .10 * (o.v ?? 1), 'bandpass', 5200, p); if (o.far) { this.tone(f, 1.3, v * .16, 'sine', 0, .5, .9, .42); this.tone(f, 1.2, v * .08, 'sine', 0, -.6, .9, .86); } break; }
      case 'bell': { const f = hz(this.m.tone(1, 84)); this.tone(f, 1.1, .12, 'sine', 0, p, .7); this.tone(f * 1.5, .7, .06, 'sine', 0, p, .7, .02); this.tone(f, .9, .08, 'sine', 0, p, .7, .16); break; } case 'gong': { const f = hz(this.m.tone(0, 53)); this.tone(f, 3.2, .26, 'sine', f * .98, 0, .9); this.tone(f * 2.67, 1.9, .1, 'sine', 0, 0, .9); this.tone(f * 4.75, 1.0, .05, 'sine', 0, 0, .9); break; }
      case 'ui': this.tone(660, .08, .05, 'triangle', 780, 0, .1); break; case 'sprout': for (let i = 0; i < 3; i++) this.tone(900 + r() * 700, .09, .06, 'sine', 1300 + r() * 700, p, .4, i * .08); break;
      case 'osk': sing(this, o.k || 'hm', o); break;
      // Something coming up through the top of a cloud: a great soft breath, and then the small damp patter of it falling back
      case 'cloud': { const v = o.v ?? 1, big = o.big ?? .5; this.puff(lerp(420, 190, big), .6, lerp(.7, 1.5, big), .26 * v, 'lowpass', lerp(1500, 900, big), p); this.puff(2600, .5, lerp(.9, 1.8, big), .05 * v, 'highpass', 5200, p, .08); for (let i = 0; i < 9; i++) this.puff(3400 + r() * 3000, 2.2, .05 + r() * .06, .020 * v, 'bandpass', 5200, p + r() * .6 - .3, .35 + r() * .9); break; }
      case 'ray': { const f = 196 * (o.f || 1); this.tone(f, 2.6, .085, 'sine', f * 1.5, p, .95); this.tone(f * 2.01, 2.2, .022, 'sine', f * 3, p, .95, .08); this.tone(f * 1.5, 2.4, .070, 'sine', f * 1.12, p, .95, 1.5); this.ring('glock', this.m.tone(5, 72), .10, p, 1.1); break; }
      case 'creak': for (let i = 0; i < 7; i++) this.tone((210 + r() * 60) * (o.f || 1), .045, .05, 'sawtooth', 150, 0, .15, i * .055 + r() * .02); this.puff(900, 3, .3, .05); break;
      case 'pop': this.tone(260, .13, .34, 'sine', 980, 0, .25); this.puff(1500, .8, .09, .26); this.tone(1400, .10, .06, 'triangle', 2200, 0, .4, .05); break;
      case 'sniff': for (let i = 0; i < 4; i++) this.puff(620 + r() * 160, 1.1, .16, .10, 'bandpass', 1100, p, i * .33); break;
      // Morrow: a stroke, lifting out, coming down, and skipping across the top with a note that climbs each time
      case 'stroke': this.puff(420 + r() * 120, .5, .62, .13 * (o.v ?? 1), 'bandpass', 900); break;
      case 'douse': this.puff(2600, .5, .5, .16, 'bandpass', 700); this.tone(330, .3, .06, 'triangle', 165, .02, .2); break;
      case 'fins': { const v = o.v ?? 1; this.puff(420, .6, .34, .34 * v, 'bandpass', 1500); this.puff(150, .9, .30, .30 * v, 'lowpass'); this.tone(196, .7, .05 * v, 'sine', 294, .04, .5); this.tone(392, .6, .03 * v, 'triangle', 588, .08, .5); break; }
      // What she says when she is pleased to see you: three round notes, low down, each a bit higher, with water in them
      case 'stones': for (let i = 0; i < 6; i++) this.puff(1500 + r() * 1700, 3.5, .03 + r() * .03, (.05 + r() * .07) * (o.v ?? 1), 'bandpass', 1100 + r() * 900, p); this.puff(420, .7, .16, .10 * (o.v ?? 1), 'lowpass', 260, p); break;
      case 'morrow': if (o.ask || o.mm) { const v = o.v ?? 1; (o.ask ? [[150, 158, 0, .26], [172, 262, .26, .46]] : [[188, 205, 0, .5], [205, 142, .46, .95]]).forEach(([a, b, t, d]) => { this.tone(a, d, .14 * v, 'sine', b, t, .08); this.tone(a * 2.01, d * .8, .035 * v, 'triangle', b * 2.01, t + .01, .07); this.tone(a * .5, d, .07 * v, 'sine', b * .5, t, .06); }); this.puff(480, .9, .8, .035 * v, 'bandpass', 700); break; }
      { const v = o.v ?? 1; [[150, 205, 0, .34], [185, 262, .30, .36], [232, 348, .64, .60]].forEach(([a, b, t, d], i) => { this.tone(a, d, .17 * v, 'sine', b, t, .07); this.tone(a * 2.01, d * .8, .045 * v, 'triangle', b * 2.01, t + .01, .06); this.tone(a * .5, d, .07 * v, 'sine', b * .5, t, .05); }); this.puff(520, .9, .9, .05 * v, 'bandpass', 900); break; }
      case 'newtup': { const v = o.v ?? 1; this.puff(700, .5, .7, .26 * v, 'bandpass', 2600); this.puff(240, .6, .45, .20 * v, 'lowpass'); this.tone(110, .5, .12 * v, 'sine', 260, 0, .4); break; }
      case 'bigsplash': { const v = o.v ?? 1; this.puff(210, .5, .55, .50 * v, 'lowpass'); this.puff(1500, .4, 1.0, .30 * v, 'bandpass', 420); this.puff(4200, .5, 1.3, .10 * v, 'bandpass', 2000); this.tone(74, .5, .26 * v, 'sine', 42, 0, .3); for (let i = 0; i < 6; i++) this.tone(700 + r() * 900, .06, .022 * v, 'sine', 1500 + r() * 900, r() - .5, .4, .35 + i * .09 + r() * .05); break; }
      case 'skip': { const n = Math.min(o.n || 1, 12), v = o.v ?? 1; this.puff(1900, .5, .35, .18 * v, 'bandpass', 700); this.ring('harp', this.m.tone(n + 1, 60), .5 * v); this.ring('box', this.m.tone(n + 3, 72), .30 * v, 0, .05); if (n > 2) this.ring('glock', this.m.tone(n + 4, 72), .16 * v, 0, .11); break; }
      case 'ferry': [0, .5].forEach((dl, i) => { this.tone(98, 1.9, .2, 'triangle', 123, p, .9, dl); this.tone(147 + i * 18, 1.7, .13, 'sine', 185, p, .9, dl + .1); }); break;
      case 'thunder': { const c = this.c, t = c.currentTime + (o.delay || 0), d = 3.4, q = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); q.buffer = this.noise; q.loop = true; F.type = 'lowpass'; F.frequency.setValueAtTime(900, t); F.frequency.exponentialRampToValueAtTime(90, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((o.v || .6) * 1.5, t + .05); g.gain.setTargetAtTime((o.v || .6) * .7, t + .2, .2); g.gain.linearRampToValueAtTime(0, t + d); q.connect(F); F.connect(g); g.connect(this.out(0, .4)); q.start(t); q.stop(t + d); break; }
      case 'splash': this.puff(1100, .5, .55, .32, 'bandpass', 380); break; case 'whoosh': this.puff(300, .7, .7, .22, 'bandpass', 1900); break; case 'push': this.puff(180, 1.4, .22, .24, 'bandpass', 140); this.tone(92, .18, .07, 'sawtooth', 84, 0, 0); break; case 'latch': this.tone(900, .05, .1, 'square', 300, 0, .1); this.puff(2000, 1, .06, .12); break;
      // A great wave: drawing itself up, coming down, and the sea growling in between
      case 'rear': { const v = o.v ?? 1, c = this.c, t = c.currentTime; for (const [f, f2, a, ty] of [[110, 420, .55, 'lowpass'], [420, 1900, .16, 'bandpass']]) { const q = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); q.buffer = this.noise; q.loop = true; F.type = ty; F.frequency.setValueAtTime(f, t); F.frequency.exponentialRampToValueAtTime(f2, t + 2.2); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(a * v, t + 1.9); G.gain.linearRampToValueAtTime(0, t + 2.7); q.connect(F); F.connect(G); G.connect(this.out(p, .2)); q.start(t, Math.random()); q.stop(t + 2.8); } this.tone(46, 2.2, .16 * v, 'sine', 71, p, .3); break; }
      case 'breaker': { const v = o.v ?? 1; if (v < .03) break; this.puff(170, .4, 1.5, .85 * v, 'lowpass', 60, p); this.puff(900, .4, 2.3, .42 * v, 'bandpass', 240, p); this.puff(3600, .4, 2.9, .16 * v, 'bandpass', 1300, p); this.tone(58, 1.3, .42 * v, 'sine', 31, p, .3); this.tone(83, .7, .18 * v, 'triangle', 40, p, .3, .05); break; }
      case 'surge': { const v = o.v ?? 1; this.puff(140, .5, 2.8, .34 * v, 'lowpass', 260, r() - .5); this.puff(620, .4, 2.6, .11 * v, 'bandpass', 330, r() - .5); break; }
      case 'whistle': this.whistle(o, p); break;
      // Somebody the size of a cart, in the middle of a thicket
      case 'thrash': { const v = o.v ?? 1; for (let i = 0; i < 15; i++) { const d = i * .062 + r() * .05, e = Math.sin((i + .8) / 16 * Math.PI); this.puff(1900 + r() * 2600, .7, .13 + r() * .10, .15 * v * e, 'bandpass', 1300, p + (r() - .5) * .5, d); } for (let i = 0; i < 3; i++) this.puff(720 + r() * 500, 3, .045, .16 * v, 'bandpass', 380, p, .12 + i * .27 + r() * .1); this.puff(260, .6, .7, .10 * v, 'lowpass', 150, p, .1); break; }
      // Rain on a big leaf, with your head just underneath it
      case 'patter': { const v = o.v ?? 1; for (let i = 0; i < 4; i++) { const d = i * .055 + r() * .05; this.tone(210 + r() * 190, .045, .09 * v, 'sine', 120, p + (r() - .5) * .5, .12, d); this.puff(900 + r() * 700, 1.3, .03, .07 * v, 'bandpass', 500, p + (r() - .5) * .5, d); } break; }
      case 'grass': this.puff(2600 + r() * 900, .5, .34, .075 * (o.v ?? 1), 'bandpass', 1500, p); this.puff(4200, .5, .2, .03 * (o.v ?? 1), 'bandpass', 2600, p); break;
      case 'clock': { const v = o.v ?? 1, n = o.n || 0; this.puff(2400, .5, .4, .06 * v, 'bandpass', 5200, p); this.ring('box', this.m.tone([0, 1, 2, 3, 2, 4, 3, 5][n % 8], 74), .42 * v, p); this.ring('glock', this.m.tone([2, 3, 4, 5, 4, 6, 5, 7][n % 8], 74), .13 * v, p, .06); break; }
      case 'flutter': for (let i = 0; i < 26; i++) { const d = .02 + i * .045 + r() * .05; this.puff(900 + r() * 900, 1.1, .055, .075 * (1 - i / 30), 'bandpass', 500, r() * 1.4 - .7, d); } break;
      case 'boing': { const f = 190 + (o.n || 0) % 3 * 55; this.tone(f, .26, .12, 'triangle', f * 2.1, p, .15); this.tone(f * 2, .2, .05, 'sine', f * 3.6, p, .15, .03); break; }
      case 'sip': this.puff(2100, 3.2, .34, .060 * (o.v ?? 1), 'bandpass', 3300, p); break;
      case 'pat': this.puff(1300, .9, .05, .16 * (o.v ?? 1), 'bandpass', 700, p); break;
      case 'skitter': for (let i = 0; i < 5; i++) this.puff(2600 + r() * 1800, 2.2, .022, .045 * (o.v ?? 1), 'bandpass', 2000, p, i * .026 + r() * .009); break;
      case 'stamp': this.tone(o.big ? 74 : 108, .16, o.big ? .5 : .26, 'sine', 46, p, .1); this.puff(420, .8, .09, o.big ? .34 : .20, 'lowpass', 120, p); break;
      case 'squish': this.puff(700, 1.2, .12, .30, 'bandpass', 180, p); this.tone(o.big ? 210 : 330, .13, .16, 'sine', o.big ? 90 : 120, p, .1); this.tone(o.big ? 420 : 680, .08, .07, 'triangle', 220, p, .1, .03); this.puff(3000, .6, .3, .05, 'highpass', 1400, p); break;
      // A skylark, a long way up, falling over its own song
      case 'lark': { let q = 0; const v = (o.v ?? 1) * .012; for (let i = 0; i < 26 + r() * 14; i++) { const f = 2700 + 900 * Math.sin(i * .9) + r() * 700; this.tone(f, .045, v * (.6 + .4 * Math.sin(i * .22)), 'sine', f * (i % 3 ? 1.12 : .86), p, .6, q); q += .052 + (i % 9 === 8 ? .10 : 0) + r() * .012; } break; }
      // Trying to whistle, and nothing there but air. A dry thread of a note almost catches, and goes
      case 'breath': { const v = o.v ?? 1; this.puff(2100, 1.6, .85, .10 * v, 'bandpass', 1500, p); this.puff(900, .8, .7, .07 * v, 'bandpass', 520, p); if (o.catch) this.tone(1480, .13, .022 * v, 'sine', 1240, p, .4, .22); break; }
      case 'sigh': this.puff(1500, .7, .38, .035, 'bandpass', 2100, p); this.puff(1300, .7, .95, .06 * (o.v ?? 1), 'bandpass', 480, p, .42); break;
      // Laughing, in the same little voice they talk with
      // Oh! Three quick steps up, a stab, and then everything about them is still wobbling
      case 'shock': { const k = o.who === 'Juniper' ? .84 : 1, b = o.big ? -5 : 0, v = o.v ?? 1; this.puff(1500, .9, .10, .09 * v, 'bandpass', 5200, p); [66, 72, 78].forEach((m, i) => this.ring('pizz', m + b, .62 * v, p * .5 - .2 + i * .2, i * .036)); for (const [q, m, w] of [['box', 84, .62], ['glock', 90, .55], ['pizz', 78, .8], ['pizz', 60, .8], ['box', 87, .4]]) this.ring(q, m + b, w * v, p, .125); if (this.ok) for (const m of [72, 78, 81]) this.m.note('violin', m + b, this.c.currentTime + .13, .10, .85 * v, { to: this.out(p, .5), a: .008, r: .07 });
        this.wob(980 * k, .74, .075 * v, 15, .17, p, .15); this.tone(430 * k, .11, .10 * v, 'triangle', 1080 * k, p, .2, .10); if (o.big) { this.tone(110, .7, .22, 'triangle', 62, p, .3, .13); } break; }
      // A sharp breath in, and teeth that will not keep still
      case 'gasp': { const k = o.who === 'Juniper' ? .80 : 1; this.puff(1200 * k, 1.1, .32, .13, 'bandpass', 3600 * k, p); /* air, and nothing that pretends to be a voice */ this.puff(2400, 1.4, .2, .05, 'bandpass', 1200, p); break; }
      case 'chatter': for (let i = 0; i < 16; i++) this.tone(1500 + r() * 500, .022, .030 * (1 - i / 22), 'square', 900, p, .12, i * .062 + r() * .012); break;
      // A slow, enormous heart, heard with your ear against it
      case 'heart': { const v = o.v ?? 1; this.tone(54, .26, .34 * v, 'sine', 38, 0, .1); this.tone(47, .30, .24 * v, 'sine', 34, 0, .1, .27); this.puff(120, .6, .16, .10 * v, 'lowpass', 70); break; }
      // Humming with her mouth shut: n notes up the family tune
      case 'hum': { const L = HUM, n = o.n || 5; let q = 0; for (let i = o.from || 0; i < n; i++) { const d = [.55, .55, .95, .5, 1.3][i] * (o.slow || 1); this.m.note('choir', L[i] + (o.up || 0), this.c.currentTime + .03 + q, d * .92, .62 * (o.v ?? 1), { to: this.out(p, .35), a: .09, r: .22 }); this.tone(hz(L[i] + (o.up || 0)), d * 1.05, .030 * (o.v ?? 1), 'sine', 0, p, .25, .03 + q); q += d; } break; }
      case 'mill': for (let i = 0; i < 3; i++) { this.puff(520 + r() * 160, .7, .8, .10, 'bandpass', 300, p); this.tone(118 + r() * 14, .16, .07, 'triangle', 86, p, .25, i * .62 + .16); this.puff(900, .7, .3, .06, 'bandpass', 420, p, i * .62 + .16); } break;
      case 'drops': for (let i = 0; i < 9; i++) this.tone(700 + r() * 900, .07, .05 * (o.v ?? 1), 'sine', 1500 + r() * 900, p + (r() - .5) * .6, .35, i * .13 + r() * .06); break;
      // The First Moth. It only knows one tune. Dark, it comes out as a groan you feel in your ribs; lit, it is a choir a long way off
      case 'moth': { const N = MOTH_CALL, D = [.75, .75, 1.7, .8, 2.2], v = (o.v ?? 1), a = o.from || 0, b = o.to ?? 5, sl = o.slow || 1; let t = o.delay || 0; for (let i = a; i < b; i++) { const f = hz(N[i] + (o.up || 0)), d = D[i] * sl; if (o.lit) { this.held('choir', [N[i] + 12, N[i] + 24], d * 1.1, .42 * v, t); this.ring('box', N[i] + 24, .5 * v, 0, t); this.ring('harp', N[i] + 12, .5 * v, 0, t); } else { this.tone(f * .93, d * 1.25, .30 * v, 'sine', f, p, .95, t); this.tone(f * .465, d * 1.25, .26 * v, 'triangle', f * .5, p, .8, t); this.tone(f * 1.87, d, .055 * v, 'sawtooth', f * 2, p, 1, t + .04); this.puff(f * 3.2, 5, d, .16 * v, 'bandpass', f * 4, p, t); } t += d * .92; } break; }
      // The same tune, as small as it can be made: what the wind has been playing on the chimes all along
      case 'tune': { const N = FAMILY, D = WIND_BEATS; let t = o.delay || 0; N.slice(0, o.n || 5).forEach((n, i) => { const f = hz(n + (o.up || 0)) * (1 + (r() - .5) * .006); this.tone(f * .985, D[i] * 1.6, .10 * (o.v ?? 1), 'sine', f, p, 1, t); this.tone(f * 2.01, D[i], .018 * (o.v ?? 1), 'sine', 0, p, 1, t + .01); this.puff(f, 9, D[i] * .9, .10 * (o.v ?? 1), 'bandpass', 0, p, t); t += D[i]; }); break; }
      // The lighthouse. Soft edges on the two wings arrive slightly apart.
      // Keep these on the effects bus so dialogue still ducks the wind.
      // Everything being breathed in at once: a long draught that gets narrower and higher, over something very low
      case 'drink': { const d = o.d || 5.5, c = this.c, t = c.currentTime, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(), v = .30 * (o.v ?? 1); s.buffer = this.white; s.loop = true; F.type = 'bandpass'; F.Q.value = 2.6; F.frequency.setValueAtTime(190, t); F.frequency.exponentialRampToValueAtTime(980, t + d * .86); F.frequency.exponentialRampToValueAtTime(300, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * .80); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(F); F.connect(g); g.connect(this.out(p, .35)); s.start(t); s.stop(t + d + .05);
        for (const [f, a] of [[58, .22], [87, .12], [61.5, .10]]) { const w = c.createOscillator(), h = c.createGain(); w.type = 'triangle'; w.frequency.setValueAtTime(f * 1.5, t); w.frequency.exponentialRampToValueAtTime(f, t + d * .8); h.gain.setValueAtTime(.0001, t); h.gain.exponentialRampToValueAtTime(a * (o.v ?? 1), t + d * .6); h.gain.exponentialRampToValueAtTime(.0005, t + d); w.connect(h); h.connect(this.out(0, .3)); w.start(t); w.stop(t + d + .05); } break; }
      // The leaves dry and fall away beneath the intake of air.
      case 'wither': { const v = o.v ?? 1; for (let i = 0; i < 26; i++) { const k = i / 26; this.puff(3400 - 1900 * k + r() * 1500, 1.1, .05 + r() * .12, .055 * v * (1 - k * .55), 'bandpass', 1200 + r() * 900, r() * 1.2 - .6, k * 2.4 + r() * .06); } this.puff(520, .8, 2.3, .05 * v, 'bandpass', 160); break; }
      // One flower deciding to
      case 'unfold': for (let i = 0; i < 5; i++) this.puff(1500 + i * 420, 2.4, .10, .05, 'bandpass', 2300 + i * 500, i * .2 - .4, i * .16); [2, 4, 6, 9].forEach((k, i) => { this.ring('box', this.m.tone(k, 74), .22 + i * .04, i * .3 - .45, .35 + i * .24); this.tone(hz(this.m.tone(k, 74)), 1.6, .018, 'sine', 0, 0, .9, .4 + i * .24); }); break;
      // Grass and flowers coming up, outwards from where you are: harps running up, and under them a great soft rustle
      case 'regrow': { const v = o.v ?? 1, T = k => this.m.tone(k, 52); for (let i = 0; i < 20; i++) this.ring('harp', T(i), (.20 + i * .010) * v, Math.sin(i * 1.3) * .7, i * .105); for (let i = 0; i < 30; i++) this.puff(1100 + i * 110 + r() * 700, 1.3, .12 + r() * .16, .032 * v, 'bandpass', 2600 + r() * 2400, r() * 1.4 - .7, i * .085); [0, 2, 4, 7].forEach((k, i) => this.ring('glock', T(k + 15), .12 * v, i * .4 - .6, 1.6 + i * .16)); this.puff(420, .6, 2.9, .07 * v, 'bandpass', 1500); break; }
      // A very old tree with all its leaves again, and who should be in it
      case 'leafout': { const v = o.v ?? 1; for (let i = 0; i < 46; i++) { const k = i / 46; this.puff(1700 + r() * 2600, .9, .12 + r() * .22, .05 * v * Math.sin(Math.PI * Math.min(1, .15 + k * .8)), 'bandpass', 1400 + r() * 3000, r() * 1.4 - .7, k * 3.6); } for (let j = 0; j < 4; j++) { const f = 2500 + r() * 1500, t0 = 1.5 + j * .62 + r() * .2; for (let i = 0; i < 3; i++) this.tone(f * (1 + r() * .16), .08, .020 * v, 'sine', f * (.8 + r() * .5), r() * 1.2 - .6, .5, t0 + i * .11); } this.tone(150, .9, .05, 'triangle', 96, 0, .4); break; }
      // A lake remembering that it is one
      case 'fill': { const v = o.v ?? 1; this.puff(260, .7, 3.6, .16 * v, 'bandpass', 900); this.puff(1500, .6, 3.2, .035 * v, 'bandpass', 2600, .3, .3); for (let i = 0; i < 22; i++) { const f = 260 + r() * 520 + i * 14; this.tone(f, .09 + r() * .07, .045 * v, 'sine', f * (1.5 + r() * .5), r() * 1.2 - .6, .35, .1 + i * .13 + r() * .08); } break; }
      case 'wingWash': {
        const v = o.v ?? 1;
        for (const side of [-1, 1]) {
          const lag = side < 0 ? 0 : .042;
          this.puff(660, 1.1, .72, .23 * v, 'bandpass', 105, p + side * .62, lag);
          this.puff(3200, .85, .28, .048 * v, 'bandpass', 880, p + side * .40, lag + .075);
        }
        this.tone(103, .69, .12 * v, 'sine', 41, p, .18, .054);
        break;
      }
      case 'mothBreath':
      case 'lampDraw': {
        // A single sustained breath. The wings exhale outwards, the lamp
        // pulls air in until it cuts out. Neither has a pitched attack.
        const draw = k === 'lampDraw', c = this.c, t = c.currentTime;
        const d = draw ? 1.9 : 1.72 * (o.slow || 1);
        for (const side of [-1, 1]) {
          const air = c.createBufferSource(), filter = c.createBiquadFilter(), level = c.createGain();
          air.buffer = this.white;
          air.loop = true;
          filter.type = 'bandpass';
          filter.Q.value = draw ? .86 : 1.35;
          const f = draw ? 640 : 255;
          filter.frequency.setValueAtTime(f + side * 28, t);
          filter.frequency.exponentialRampToValueAtTime(draw ? 190 : 365, t + d * .40);
          filter.frequency.exponentialRampToValueAtTime(draw ? 110 : 96, t + d);
          const v = (o.v ?? 1) * (draw ? .32 : .24);
          level.gain.setValueAtTime(0, t);
          level.gain.linearRampToValueAtTime(v * .58, t + d * .16);
          level.gain.linearRampToValueAtTime(v, t + d * (draw ? .89 : .38));
          level.gain.linearRampToValueAtTime(0, t + d);
          air.connect(filter).connect(level).connect(this.out(p + side * .36));
          air.start(t, side < 0 ? .04 : .67);
          air.stop(t + d + .01);
        }
        if (!draw) this.puff(1120, .72, d * .46, .048 * (o.v ?? 1), 'bandpass', 230, p, d * .27);
        break;
      }
      case 'lampOut': {
        const v = o.v ?? 1;
        this.puff(880, 1.1, .095, .14 * v, 'bandpass', 250, -.16);
        this.puff(155, .7, .96, .47 * v, 'lowpass', 46, .12, .028);
        this.tone(95, .83, .14 * v, 'sine', 32, 0, .3, .036);
        break;
      }
      case 'beat': { const v = o.v ?? 1; this.puff(95, .5, 1.1, .75 * v, 'lowpass', 45, p); this.puff(420, .6, .9, .20 * v, 'bandpass', 130, p); this.tone(52, .9, .26 * v, 'sine', 30, p, .3); break; }
      case 'gale': { const v = o.v ?? 1; this.puff(260, .5, 1.5, .55 * v, 'bandpass', 1500, p); this.puff(110, .6, 1.4, .5 * v, 'lowpass', 60, p); break; }
      case 'curl': for (let i = 0; i < 9; i++) this.tone(420 + i * 85, .035, .05, 'triangle', 300, 0, .15, i * .017); this.puff(380, .7, .75, .30, 'bandpass', 1700); break;
      case 'smash': for (let i = 0; i < 9; i++) this.tone(170 + r() * 340, .06, .13, 'square', 70, r() - .5, .2, i * .016 + r() * .02); this.puff(900, .5, .35, .5, 'bandpass', 260); this.puff(3600, .6, .6, .16, 'highpass'); [0, 2, 4].forEach((k, i) => this.ring('box', this.m.tone(k + 2, 72), .34, r() - .5, .10 + i * .06)); break;
      case 'prick': this.tone(240, .22, .14, 'sawtooth', 110, 0, .2); this.puff(1500, 1, .12, .24, 'bandpass', 500); break;
      case 'seed': { const n = this.m.tone((this.sn = ((this.sn || 0) + 1) % 5) + 3, 72); this.ring('harp', n, .5, .15); this.tone(hz(n) * .5, .22, .06, 'sine', hz(n), .1, .5); this.puff(2600, .8, .22, .06, 'bandpass', 5200); break; }
      case 'ting': this.ring('glock', this.m.tone((o.n || 0) + 4, 72), .5, p); this.puff(3000, 1, .1, .08); break;
      case 'shed': this.puff(3400, 2.4, .22, .07 * (o.v ?? 1), 'bandpass', 1200, p); this.tone(1750 + r() * 300, .35, .022 * (o.v ?? 1), 'triangle', 900, p, .5); this.tone(2630 + r() * 300, .22, .012 * (o.v ?? 1), 'sine', 1900, p, .5, .05); break;
      case 'hiss': this.puff(1900 + r() * 700, 2, .55, .10 * (o.v ?? 1), 'bandpass', 700, p); this.tone(1100 + r() * 300, .3, .018 * (o.v ?? 1), 'sawtooth', 500, p, .5); break;
      case 'step': this.tread(o.surf, o.v ?? 1); break; case 'flap': { const v = o.v ?? 1; this.puff(210, .8, .42, .24 * v, 'bandpass', 560); this.puff(1900, .7, .30, .035 * v, 'bandpass', 900); this.tone(70, .22, .10 * v, 'sine', 48); break; } case 'bird': { const f = 2300 + r() * 1800; for (let i = 0; i < 2 + r() * 4; i++) this.tone(f * (1 + r() * .16), .08, .022, 'sine', f * (.8 + r() * .5), p, .5, i * .11); break; } case 'cricket': for (let i = 0; i < 4; i++) this.tone(4300, .035, .012, 'sine', 4350, p, .1, i * .055); break; }
  }
  // Somebody whistling through their lips. Tansy's is lower, loose and a bit breathy; Juniper's is sure of itself. Each has a few takes
  whistle(o, p) {
    // The tune sets out as it always does, and then her mouth shakes and there is only air in it
    if (o.crack) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = whistleBuffer(c, (o.crack > 1 ? [[85, .24], [88, .62]] : [[85, .22], [88, .22], [93, .95]]), .7, o.crack > 1 ? .30 : .62); g.gain.value = (o.v ?? .2) * 1.15; s.connect(g); g.connect(this.out(p, .05)); s.start(c.currentTime + .02); return; }
    const c = this.c, kid = !!o.up, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + .02; s.buffer = this.take(kid, !!o.short, Math.random() * 3 | 0); s.playbackRate.value = 1 + (Math.random() - .5) * .014; g.gain.value = (o.v ?? .2) * 1.15; s.connect(g);
    // Out of doors there is no hall round it: dry when it is hers, and one faint answer off the hills when it comes from far away
    g.connect(this.out(p, kid ? .03 : .09)); if (!kid) { const D = c.createDelay(1), F = c.createBiquadFilter(), e = c.createGain(); D.delayTime.value = .46; F.type = 'lowpass'; F.frequency.value = 1500; e.gain.value = .10; g.connect(D); D.connect(F); F.connect(e); e.connect(this.out(-p * .6 + .25, .3)); } s.start(t);
  }
  take(kid, short, n) {
    const B = (this.wb ||= new Map()), key = [kid, short, n].join();
    if (!B.has(key)) {
      const lengths = short ? [.17, .19, .60] : [.19, .19, .46, .20, .62];
      const notes = lengths.map((d, i) => [FAMILY[i] + (kid ? 7 : 12), d * (kid ? 1.1 : 1)]);
      B.set(key, whistleBuffer(this.c, notes, kid ? 1 : 0));
    }
    return B.get(key);
  }
  warmWhistle() { let i = 0; const go = () => { if (i < 12) { this.take(i % 2 > 0, i % 4 > 1, i / 4 | 0); i++; setTimeout(go, 260); } }; setTimeout(go, 2500); }
  // Soft syllable blips under dialogue
  blip(who) { if (this.ok) this.as('blip', () => this.syl(who)); }
  syl(who) { const b = { Tansy: 520, Juniper: 400, Gran: 300, Morrow: 120 }[who]; if (b) this.tone(b * (1 + Math.random() * .22), .07, .04, who === 'Gran' ? 'triangle' : 'sine', b * 1.1, 0, .08); }
}
// The mouth is a hollow with air blown through it. Blow softly and it only hisses at its own pitch; blow a little harder and the hiss
// catches and turns into a tone. That is what is worked out here, sample by sample: a ringing hollow, fed by noise, that starts to sing
// when there is enough breath. So the tone has no overtones to speak of, it swells out of air and sinks back into it, and because the
// tongue moves and never stops, one note slides into the next on a single breath.
export function whistleBuffer(c, notes, loose, crack = 0) {
  const sr = c.sampleRate, T0 = .075, tot = notes.reduce((a, n) => a + n[1], 0), end = T0 + tot, n = Math.ceil((end + .24) * sr), buf = c.createBuffer(1, n, sr), out = buf.getChannelData(0), R = () => Math.random() * 2 - 1, ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, lg = notes.map(([m]) => Math.log2(hz(m)) + R() * (.004 + .009 * loose)), G = Array.from({ length: 5 }, () => [R(), R()]);
  const at = []; { let a = T0; for (const [, d] of notes) { at.push(a); a += d; } } const slur = notes.map(() => .105 + Math.random() * .045 + .02 * loose), weak = loose ? T0 + notes[0][1] * (.7 + Math.random() * .5) : -9, wr = 5.2 + Math.random() * .8, wp = Math.random() * 6; const g0 = 150, sig = Math.sqrt(2.2 + 2.2 * loose);
  let x = 1e-3, y = 0, j1 = 0, j2 = 0, j3 = 0, r1 = 0, r2 = 0, q1 = 0, q2 = 0, b1 = 0, b2 = 0, gr = 0, air = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; let p = lg[0]; for (let k = 1; k < lg.length; k++) p += (lg[k] - lg[k - 1]) * ss(at[k] - slur[k] * .62, at[k] + slur[k] * .62, t);
    // Found from below, never quite level while it lasts, and let go downwards
    for (let k = 0; k < lg.length; k++) { const u = (t - at[k]) / notes[k][1]; if (u > 0 && u < 1) p += (G[k % 5][0] * .5 + (k === lg.length - 1 ? -.6 : .5) * (u - .5)) * Math.sin(u * 3.1416) * (.030 + .014 * loose); }
    p -= (.24 + .06 * loose) * Math.exp(-Math.max(0, t - .02) * 26); const L = lg.length - 1, held = ss(at[L] + .16, at[L] + .34, t); p -= Math.pow(ss(end - .17, end + .05, t), 1.6) * (.34 + .08 * loose);
    j1 += -j1 * 5 / sr + R() * .0135; j2 += -j2 * 45 / sr + R() * .030; j3 += -j3 * 12 / sr + R() * .02; p += ((j1 * 4.2 + j2 * 1.5) * (1 + 1.1 * loose) + Math.sin(wp + t * wr * TWO + j1 * .8) * held * (7 + 5 * loose)) / 1200;
    // Breath: up quickly, a shade less while the tongue moves, and away at the end. Below nought the hollow only hisses
    let br = ss(T0 - .045, T0 + .03, t) * (1 - ss(end - .11, end + .045, t)); for (let k = 1; k < at.length; k++) br -= .10 * Math.exp(-(((t - at[k]) / .035) ** 2)); br -= .55 * loose * Math.exp(-(((t - weak) / .024) ** 2)); br *= .93 + .07 * ss(at[0], at[Math.min(2, L)], t); if (crack) { const q = ss(crack, crack + .50, t); br *= 1 - q * (.62 + .38 * Math.sin(t * 41 + Math.sin(t * 13) * 2)); p -= q * .10; } gr += (br - gr) * 160 / sr;
    const f = 2 ** p, w = TWO * f / sr, cw = Math.cos(w), sw = Math.sin(w), want = gr * (1 + j3 * .05), a2 = x * x + y * y, k = 1 + g0 * (want * want * 1.28 - .28 - a2) / sr, X = (x * cw - y * sw) * k, Y = (x * sw + y * cw) * k, s1 = sig * 1.73 / Math.sqrt(sr) * (.35 + .65 * Math.min(1, gr * 1.5)); x = X + R() * s1; y = Y + R() * s1;
    // Air over the lips: a broad hush round the note and a thin one above it, loudest before the tone catches and after it lets go
    const aw = ss(.0, T0, t) * (1 - ss(end - .02, end + .21, t)) * (.26 + .74 * Math.max(0, 1 - a2)); air += (aw - air) * 120 / sr; const nz = R(), rr = Math.exp(-3.1416 * 620 / sr), v = nz * (1 - rr) * 2 + 2 * rr * cw * r1 - rr * rr * r2; r2 = r1; r1 = v; const f2 = 4300, r3 = Math.exp(-3.1416 * 2600 / sr), v2 = nz * (1 - r3) + 2 * r3 * Math.cos(TWO * f2 / sr) * q1 - r3 * r3 * q2; q2 = q1; q1 = v2; b1 += (nz - b1) * .06; b2 += (b1 - b2) * .02;
    out[i] = x + .0035 * (2 * x * x - a2) + (r1 * .15 + q1 * .022 + (b1 - b2) * .08) * air * (1 + .7 * loose);
  } let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(out[i])); const F = .01 * sr; for (let i = 0; i < n; i++) out[i] *= .85 / pk * Math.min(1, i / F, (n - i) / F); return buf;
}
const TWO = Math.PI * 2;
