// World assembly, story scripting helpers, frame loop.
const O0 = { x: 0, y: 0, z: 0 };
import { VOX, ACT, FEEL, said } from './voice.js';
import { recall, warm } from './memory.js';
import { ready } from './ready.js';
import * as THREE from 'three';
import { Blight } from './blight.js';
import { Gfx, U, tex, toon, mesh, glowSprite, place, cyl, merge, paint, Lamp } from './gfx.js';
import { paintTextures } from './textures.js';
import { Sky } from './sky.js';
import { CollisionReport } from './collisionReport.js';
import { Contacts } from './contacts.js';
import { Physics } from './physics.js';
import { Terrain, Water, Meadow, heightAt, PLACES, PATHS } from './terrain.js';
import { Flora, initMats, makeArchetypes } from './flora.js';
import { Buildings } from './buildings.js';
import { Scenery } from './scenery.js';
import { Stage } from './stage.js';
import { Person, brolly, furled, handLantern } from './people.js';
import { Wind } from './wind.js';
import { Wild } from './wild.js';
import { Newt } from './newt.js';
import { Osk, Ferry, Sprout, Moths, wishMoth } from './creatures.js';
import { OskBody, leafBall, CAMO } from './osk.js';
import { FirstMoth } from './firstmoth.js';
import { Actor, Player, Cam, fwd } from './player.js';
import { Fx } from './fx.js';
import { UI, MOTH, DROP } from './ui.js';
import { Spark } from './spark.js';
import { Soak } from './soak.js';
import { Wading } from './wade.js';
import { BellRing } from './bellring.js';
import { plantTree } from './field.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { CUTS, V, clamp, damp, lerp, smooth, hyp, ease, TAU, rng, dampAng } from './util.js';
const KEY = 'tansy-night-ferry-1';
export const LAST = 6; // the last chapter's number, counting from nought; free roam comes after it
export const WISHES = [[-6, 2, 11], [18, 2.6, 6], [-14.6, 2.6, 13], [3, 7.6, 0, 1], [-46, 1.6, -30], [-92, 3, -58], [-124, 2, -90], [-150, 5.4, -114], [-151, 5.6, -122], [-180, 2, -118], [-96, 2, -166], [20, 3.4, -150], [48, 2, -118], [-20, 2.5, -190], [-78, 2.4, -258], [-35, 6.8, -183, 1], [92, 10.6, -262, 1], [122, 3, -84], [146, 2, -60], [128, 2.6, -270], [160, 2, -340], [178, 41.2, -346.6, 1], [92, 124.8, -424, 1], [-18, 106, -322, 1]];
// Short strokes of ink all round the top of a head, and one mark that says it all
function shockTex() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 320; g.translate(160, 214); g.lineJoin = g.lineCap = 'round'; const wedge = (a, r0, r1, w) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-w * .32, -r0); g.quadraticCurveTo(-w, -(r0 + r1) / 2, -w * .55, -r1); g.quadraticCurveTo(0, -r1 - w * .7, w * .55, -r1); g.quadraticCurveTo(w, -(r0 + r1) / 2, w * .32, -r0); g.closePath(); g.lineWidth = 9; g.strokeStyle = '#4a2a1c'; g.stroke(); g.fillStyle = '#ffd24a'; g.fill(); g.restore(); };
  for (const [a, r, w] of [[-1.28, 176, 9], [-.90, 186, 11], [-.52, 178, 9], [.52, 178, 9], [.90, 186, 11], [1.28, 176, 9]]) wedge(a, 126, r - 6, w); g.save(); g.translate(0, -108); g.beginPath(); g.moveTo(-9, 2); g.quadraticCurveTo(-26, -58, -19, -80); g.quadraticCurveTo(0, -98, 19, -80); g.quadraticCurveTo(26, -58, 9, 2); g.quadraticCurveTo(0, 9, -9, 2); g.closePath(); g.lineWidth = 11; g.strokeStyle = '#4a2a1c'; g.stroke(); g.fillStyle = '#ff5a3c'; g.fill(); g.beginPath(); g.arc(0, 26, 11.5, 0, 7); g.stroke(); g.fill(); g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Game {
  async init(progress) {
    this.save = { ch: 0, wish: [], q: null, m: .7, s: .8, l: 1, inv: false, all: false, done: false }; try { Object.assign(this.save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {} if (!Array.isArray(this.save.wish)) this.save.wish = []; if (!['low', 'med', 'high'].includes(this.save.q)) this.save.q = null; if (this.save.done) this.save.ch = LAST;
    const tick = async (p, t) => { progress(p, t); await new Promise(r => setTimeout(r, 16)); };
    this.input = new Input(document.getElementById('c')); this.ui = new UI(this.input); this.audio = new Audio(); this.gfx = new Gfx(document.getElementById('c')); const sc = this.scene = this.gfx.scene; await tick(.08, 'Mixing the paints…');
    paintTextures(); initMats(); this.sky = new Sky(this.gfx); this.phys = new Physics(heightAt); await tick(.2, 'Raising the hills…'); this.terrain = new Terrain(sc); this.water = new Water(sc, this.sky); this.meadow = new Meadow(sc); await tick(.42, 'Planting the woods…'); makeArchetypes(); this.flora = new Flora(sc, this.phys, this.terrain, this.gfx.r); await tick(.62, 'Building the mill house…'); this.b = new Buildings(sc, this.phys); await tick(.7, 'Hanging the lanterns…'); this.scn = new Scenery(sc, this.phys, this.b, this.meadow, this.water); await tick(.78, 'Waking everyone up…');
    this.pl = new Player(this, new Person('tansy')); this.juni = new Actor(this, new Person('juniper').attachScarf(sc), .3, 1.5); this.gran = new Actor(this, new Person('gran'), .3, 1.4); sc.add(this.pl.p.root, this.juni.p.root, this.gran.p.root); this.brolly = brolly(tex.brolly); this.pl.p.J.handR.add(this.brolly); this.brolly.visible = false; this.roll = furled(tex.brolly, .60, true); this.roll.position.set(.247, -.305, .278); this.roll.rotation.set(-.08, 1.9, .96, 'ZXY'); this.roll.visible = false; this.pl.p.J.chest.add(this.roll); this.jBrolly = brolly(this.navy()); this.jBrolly.visible = false; this.juni.p.J.handR.add(this.jBrolly);
    this.collisions = new CollisionReport();
    this.contacts = new Contacts([this.pl.p, this.juni.p, this.gran.p]);
    this.osk = new Osk(); sc.add(this.osk.root); this.osk.ground = (x, z) => this.phys.height(x, z); this.osk.onAct = (n, o) => { if (n === 'sniff') this.oskSniff(); else if (ACT[n]) this.oskV(ACT[n], { v: (o.k ?? 1) * (n === 'nudge' || n === 'tilt' ? .55 : .8), soft: true }); }; this.osk.onFeel = m => { if (FEEL[m] && this.cut) this.oskV(FEEL[m], { v: .6, soft: true }); }; this.oskA = { pos: this.osk.root.position, vel: V(), yaw: 0, r: 1.15, h: 2.4, grounded: true, sp: 0 }; this.oskBody = new OskBody(this.phys, this.osk); { const B = this.ballO = new THREE.Group(); B.add(leafBall()); B.visible = false; sc.add(B); } this.ferry = new Ferry(); this.ferry.root.visible = false; sc.add(this.ferry.root); await tick(.9, 'Calling the sprouts…');
    for (const a of [this.juni, this.gran]) { a.col = this.phys.add({ t: 'c', dyn: true, x: 0, y: -999, z: 0, r: .17, hy: .7, cam: false, npc: a }); a.col.on = false; }
    for (const a of [this.pl, this.juni, this.gran]) a.p.ground = (x, y, z) => this.phys.floor(x, y, z).y; this.sprouts = Array.from({ length: 9 }, () => { const s = new Sprout(); sc.add(s.root); s.root.visible = false; return s; }); this.fx = new Fx(sc, this.water); this.cam = new Cam(this); this.hl = handLantern(); this.hl.visible = false; this.pl.p.J.handR.add(this.hl); this.stg = new Stage(this); this.makeBeam(); this.newt = new Newt(this); this.wild = new Wild(this); this.spark = new Spark(this); this.wade = new Wading(this), this.soak = new Soak(this); this.bellR = new BellRing(this); recall(this); this.oldTree = plantTree(this);
    this.input.sens = this.save.l; this.audio.setVol('music', this.save.m); this.audio.setVol('sfx', this.save.s); this.setQuality(this.save.q || this.guessQ()); this.wish = WISHES.map((w, i) => { const m = wishMoth(); m.position.set(w[0], w[3] ? w[1] + (i === 3 ? 12 : 0) : heightAt(w[0], w[2]) < 0 ? 1.5 : heightAt(w[0], w[2]) + w[1], w[2]); m.visible = false; sc.add(m); return m; });
    // The odd corner of a model has no direction to face, which a graphics card can turn into an invalid colour: point those up
    { const seen = new Set(); sc.traverse(m => { const n = m.geometry?.attributes.normal; if (!n?.array || n.isInterleavedBufferAttribute || seen.has(n)) return; seen.add(n); const A = n.array; for (let i = 0; i < A.length; i += 3) if (!(Math.abs(A[i]) + Math.abs(A[i + 1]) + Math.abs(A[i + 2]) > 1e-4)) { A[i] = A[i + 2] = 0; A[i + 1] = 1; n.needsUpdate = true; } }); }
    this.waits = []; this.wind = new Wind(this); this.pushables = []; this.ints = []; this.scope = { o: [], c: [], u: [] }; this.t = 0; this.killY = -40; this.tok = 0; this.said = new Set(); this.fadeT = null; this.sky.onThunder = (d, v) => { this.audio.s('thunder', { delay: d, v }); if (d < .9 && v > .25) this.later(d + .1, () => { const P = this.pl.p; if (this.pl.mode === 'foot' && !this.cut && !P.clip && !P.hands.L && !P.hands.R && P.pose === 'idle' && hyp(P.vel.x, P.vel.z) < .6) P.play('startle'); }); }; addEventListener('resize', () => this.gfx.resize()); this.last = performance.now(); this.paused = false; await tick(1, 'Ready'); return this;
  }
  guessQ() { const m = this.input.mode === 'touch'; return m ? 'med' : (navigator.hardwareConcurrency || 4) < 4 ? 'med' : 'high'; }
  navy() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#2b3f86'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#f6e6b4'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc((i * 71) % 256, 20 + (i * 37) % 100, 1.6 + i % 3, 0, TAU); x.fill(); } x.fillRect(0, 116, 256, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  setQuality(q) { this.save.q = q; this.gfx.setQuality(q); this.scn.quality(q); this.flora.quality(q); this.sky.apply(this.sky.cur); this.meadow.build(...{ low: [[4200, 8000, 0], 520, 44, 17, 60], med: [[9000, 17000, 9000], 1200, 56, 23, 110], high: [[17000, 34000, 20000], 2300, 70, 29, 160] }[q]); this.sky.sun.shadow.mapSize.setScalar(q === 'low' ? 1024 : 2048); this.sky.sun.shadow.map?.dispose(); this.sky.sun.shadow.map = null; }
  // What people do when nobody is asking anything of them
  habits(who = 'tansy') {
    const s = this.sky.name, kid = who === 'tansy', old = who === 'gran', gl = old ? 1 : (kid ? this.pl : this.juni).p.glad ?? 1; if (gl < .42) return kid ? ['sigh', 'look', 'hugself', 'slump'] : ['sigh', 'look', 'scratch', 'sigh']; if (s === 'storm' || s === 'eye') return kid ? ['shiver', 'look', 'shiver', 'wipe'] : ['shiver', 'look']; if (this.indoor && kid) return ['look', 'scratch', 'heel', 'stretch', 'twirl', 'hips']; if (old) return ['back', 'look', 'hips', 'dust', 'nod', 'yawn']; if (!kid) return ['look', 'hips', 'stretch', 'dust', 'heel', 'hi', 'scratch'];
    return { golden: ['look', 'kick', 'yawn', 'scratch', 'heel', 'hop', 'catch'], rain: ['catch', 'twirl', 'hop', 'wipe', 'laugh', 'catch'], moonlit: ['look', 'twirl', 'stretch', 'heel', 'yawn', 'catch'], predawn: ['yawn', 'stretch', 'wipe', 'look', 'shiver'] }[s] || ['stretch', 'kick', 'twirl', 'heel', 'look', 'hop', 'hips', 'scratch'];
  }
  // The nearest point along Osk's back, for walking up to him from any side
  oskSide() { const J = this.osk.J, p = this.pl.pos; let b = null, bd = 1e9; for (const n of ['neck', 'chest', 'body', 'hip', 't0']) { const v = J[n].getWorldPosition(V()), d = hyp(v.x - p.x, v.z - p.z); if (d < bd) { bd = d; b = v; } } return b; }
  // Something for the body to do with what is being said: only when they are standing about with both hands free
  gesture(a, who, expr, text) {
    const P = a.p; if (!/[a-z]/i.test(text) || P.pose !== 'idle' || (a.pose && a.pose !== 'idle') || P.clip || P.hands.L || P.hands.R || a.held && who === 'Tansy' && this.pl.mode !== 'foot' || hyp(P.vel.x, P.vel.z) > .5) return;
    const L = { joy: who === 'Gran' ? ['clap', 'nod'] : ['hop', 'clap', 'laugh'], wow: ['gasp'], cry: ['wipe'], brave: ['nod'], happy: who === 'Tansy' ? ['hop', 'nod'] : ['nod', 'hips'], tender: ['nod'], shout: ['shout'], hurt: ['flinch'], silly: ['face'], low: [], mask: [], empty: [], soft: [], sad: /^(No|I (can|don|did)n.t)/.test(text) ? ['shake'] : [] }[expr]; if (!L?.length) return;
    const n = this.gi = (this.gi || 0) + 1; P.play(L[n % L.length], { any: true, say: true });
  }
  // What Osk does with himself when nobody needs him: by weather, and never the same thing twice running
  oskIdle(dt, sp) {
    const r = this.osk; if (r.act || r.pose !== 'stand' || sp > .3 || this.cut) { this.oit = Math.max(this.oit ?? 5, 2.5); return; } if ((this.oit = (this.oit ?? 5) - dt) > 0) return; this.oit = 6 + Math.random() * 7;
    const s = this.sky.name, wet = s === 'rain' || s === 'storm', L = wet ? ['shakeoff', 'sneeze', 'tilt', 'shakeoff', 'sniff'] : s === 'moonlit' || s === 'predawn' ? ['yawn', 'sniff', 'tilt', 'relax'] : ['sniff', 'scratch', 'wag', 'tilt', 'yawn', 'bowplay', 'paw', 'sneeze']; let n = L[Math.random() * L.length | 0]; if (n === this.oin) n = L[(L.indexOf(n) + 1) % L.length]; this.oin = n; r.play(n);
    const near = clamp(1 - this.oskA.pos.distanceTo(this.pl.pos) / 26); if (near > .05 && (n === 'shakeoff' || n === 'wag')) this.audio.s('bell', { v: .10 * near });
  }
  // His voice, with his jaw moving to it: quieter the further off he is, and from whichever side he is on. A soft one never talks over the last
  oskV(k, o = {}) {
    const r = this.osk, V0 = VOX[k]; if (!V0 || !r.root.visible || this.skipping) return 0; const x = r.vox; if (o.soft && (x && x.t < VOX[x.k].d * x.len + .5 || this.t - (this.ovT ?? -9) < 1.4)) return 0; const h = r.J.head.getWorldPosition(this.ovP ||= V()), c = this.gfx.cam.position, d = c.distanceTo(h), y = this.cam.yaw || 0, near = clamp(1.22 - d / (this.cut ? 60 : 38), this.cut ? .30 : 0, 1); if (near <= .02) return 0; const len = o.len || 1; void y;
    { const e = this.gfx.cam.matrixWorld.elements, sx = (h.x - c.x) * e[0] + (h.y - c.y) * e[1] + (h.z - c.z) * e[2]; this.audio.s('osk', { k, v: (o.v ?? 1) * near, pan: clamp(sx / Math.max(4, d) * .7, -.7, .7), len, up: o.up || 1 }); } r.vox = { k, t: 0, len, j: o.j }; this.ovT = this.t; return V0.d * len;
  }
  oskSniff() { const d = this.gfx.cam.position.distanceTo(this.oskA.pos), v = clamp(1.2 - d / 40); if (v > .05 && !this.skipping) this.audio.s('sniff', { v }); }
  // Snoring when he is asleep, puffing when he gallops, and a whoop now and then when the flying is good
  oskLife(dt) {
    const r = this.osk; if (!r.root.visible) return; const p = this.pl, s = Math.sin(r.t * 1.1); if ((r.pose === 'sleep' || r.pose === 'rest' && r.wk < .2) && !r.act) { if (this.osS < 0 && s >= 0) this.oskV('snore', { v: r.pose === 'rest' ? .34 : .55, soft: true }); this.osS = s; }
    // Resting, he sleeps with one ear open
    if (r.pose === 'rest' && !this.cut) { const d = p.pos.distanceTo(this.oskA.pos), on = p.mode === 'foot' && d < (r.wake ? 8 : 5.6); if (on !== !!r.wake) { r.wake = on ? 1 : 0; r.mood = on ? 'tender' : 'sleep'; r.lookAt = on; if (on) { r.blT = 0; this.later(.7, () => { if (r.wake) { r.mood = 'glad'; this.oskV('hm', { v: .8 }); } }); this.later(1.7, () => { if (r.wake && r.pose === 'rest') r.play('wag'); }); } else this.oskV('sigh', { v: .6 }); } }
    if (this.cut) return; if (p.mode === 'osk' && this.oskA.sp > 9) { if ((this.opT = (this.opT ?? .4) - dt) < 0) { this.opT = .62; this.oskV('pant', { v: .55, soft: true }); } }
    if (p.mode === 'fly') { const dive = p.fly.pitch < -.30 && p.fly.speed > 21; if (dive && !this.oDv && this.t - (this.ojT ?? -99) > 24) { this.ojT = this.t; this.oskV('joy', { v: .8 }); } this.oDv = dive; }
  }
  // Reach out and touch something while using it
  touch(p, s = .5, k) { const P = this.pl.p, q = typeof p === 'function' ? p() : p, w = this.pl.yaw, side = (q.x - this.pl.pos.x) * Math.cos(w) - (q.z - this.pl.pos.z) * Math.sin(w); k ||= side < -.12 ? 'L' : 'R'; const h = P.reach(k, p, { rate: 15 }); this.later(s, () => { if (P.hands[k] === h) P.letGo(k); }); return h; }
  // Pick something up: bend down, close a hand round it, bring it up to look at. The thing travels in the hand
  async pickUp(o, at, { scale, turn } = {}) {
    const pl = this.pl, P = pl.p, w = () => o.getWorldPosition(V()); { const d = hyp(at.x - pl.pos.x, at.z - pl.pos.z), a = Math.atan2(-(at.x - pl.pos.x), -(at.z - pl.pos.z)); const t = V(at.x + Math.sin(a) * .30, pl.pos.y, at.z + Math.cos(a) * .30); if (d > .34 || d < .26) { t.y = this.phys.floor(t.x, pl.pos.y + .4, t.z).y; pl.pos.copy(t); } pl.yaw = pl.yawT = a; }
    const low = at.y - pl.pos.y < .55; if (low) P.play('bend', { d: 1.6 }); const h = P.reach('R', w, { rate: 8, back: 9 }); await this.wait(low ? .62 : .42); if (this.skipping) { P.letGo(); o.visible = false; return () => {}; }
    this.audio.s('latch'); P.J.handR.attach(o); const p0 = o.position.clone(), s0 = o.scale.clone(), T = V(0, -.055, -.01), s1 = scale ? s0.clone().multiplyScalar(scale) : s0; let t = 0; const f = this.each(dt => { t = Math.min(1, t + dt * 5); o.position.lerpVectors(p0, T, t); o.scale.lerpVectors(s0, s1, t); });
    h.p = () => P.J.chest.localToWorld(V(.05, .06, -.215)); h.n = () => V(0, .35, 0).add(fwd(pl.yaw).multiplyScalar(-1)); h.rate = 5; await this.wait(.7);
    return () => { this.off(f); o.parent?.remove(o); P.letGo(); };
  }
  store() { if (this.review) return; try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch {} }
  // What a big soft landing throws up
  landFx(k = 1) { const o = this.oskA.pos; this.audio.s('land'); this.audio.s('whoosh'); this.cam.shake = Math.max(this.cam.shake, .16 * k); for (let i = 0; i < 26 * k; i++) { const a = i * 2.4, r = 1.2 + (i % 5) * .5, p = V(o.x + Math.cos(a) * r, o.y + .15, o.z + Math.sin(a) * r); this.fx.add(p, V(Math.cos(a) * 3.4, 1 + Math.random() * 1.8, Math.sin(a) * 3.4), 1.3 + Math.random() * .8, .11 + Math.random() * .07, i % 3 ? [.34, .62, .22] : [.92, .78, .34], 2.6, 1.8); if (i % 3 === 0) this.fx.dust(p, 1); } }
  // Osk, Juniper and Gran are solid to whoever is walking about. In scenes the staging decides who may touch whom
  solid(after) {
    const p = this.pl, walk = !this.cut && p.mode === 'foot' && !p.arc; if (!after) { for (const a of [this.juni, this.gran]) { const c = a.col; c.on = walk && a.p.root.visible && !a.held; c.x = a.pos.x; c.z = a.pos.z; c.y = a.pos.y + .72; } if (!walk && this.oskBody.on) this.oskBody.set(false); return; }
    // Whoever is in the way steps aside
    const W = p.wall?.c.npc; if (W && p.wall.push > .4 && walk) { const n = V(-p.wall.nx, 0, -p.wall.nz), s = V(n.z, 0, -n.x); if (s.dot(V(W.pos.x - p.pos.x, 0, W.pos.z - p.pos.z)) < 0) s.negate(); W.pos.addScaledVector(n, .012).addScaledVector(s, .035); }
    this.phys.hide = c => c.osk; this.oskUpd(this.dtNow); this.phys.hide = null; const on = walk && this.osk.root.visible && !this.oskOpen; if (on || this.oskBody.on) this.oskBody.set(on, on ? heightAt(this.oskA.pos.x, this.oskA.pos.z) : 0);
  }
  // Osk's ink outline is an inside-out shell, so it goes away whenever the camera is right up against him
  inkOsk() { if (!this.ink) { this.ink = []; this.osk.root.traverse(o => { if (o.isMesh && o.material.side === THREE.BackSide) this.ink.push(o); }); this.inkV = new THREE.Vector3(); } let d = 1e9; if (this.osk.root.visible) for (const n of ['head', 'chest', 'hip', 't1', 't3']) d = Math.min(d, this.osk.J[n].getWorldPosition(this.inkV).distanceTo(this.gfx.cam.position)); const v = d > 3.6; if (this.ink[0] && this.ink[0].visible !== v) for (const o of this.ink) o.visible = v; }
  makeBeam() { const g = new THREE.CylinderGeometry(.05, 4.4, 30, 20, 1, true); g.translate(0, -15, 0); g.rotateX(-Math.PI / 2); this.beamU = { op: { value: 0 } }; this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float d;varying vec3 vN,vE;void main(){d=clamp(-position.z/30.,0.,1.);vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vE=-mv.xyz;gl_Position=projectionMatrix*mv;}', fragmentShader: 'varying float d;varying vec3 vN,vE;uniform float op;void main(){float e=pow(abs(dot(normalize(vN),normalize(vE))),1.5)*smoothstep(.02,.16,d);gl_FragColor=vec4(vec3(1.,.76,.4)*op*pow(1.-d,1.6)*e*.4,1.);}' })); this.beam.visible = false; this.beam.frustumCulled = false; this.scene.add(this.beam); this.spot = new Lamp(2, 0xffb765, 0, 60, 1.1, [.2, .6]); this.spot.visible = false; this.scene.add(this.spot, this.spot.target); }
  // ---- Scripting ---------------------------------------------------------------
  // Every helper returns a promise that belongs to the running chapter; leaving the chapter drops them.
  until(fn) { return new Promise(res => this.waits.push({ fn, res })); }
  wait(s) { let t = 0; return this.until(dt => this.skipping || (t += dt) >= s); }
  later(s, f) { let t = 0; const h = this.each(dt => { if (t < s && (t += dt) >= s) { this.off(h); f(); } }); return h; }
  async say(who, text, expr) { if (this.skipping) return; const id = this.sayId = (this.sayId || 0) + 1; if (this.talkA) this.talkA.p.talk = 0; const a = { Tansy: this.pl, Juniper: this.juni, Gran: this.gran }[who]; const f0 = a?.p.expr; if (a && expr) a.p.setFace(expr); const fn = a?.p.faceN, settle = () => { /* nobody holds a grin, or a gasp, for a whole conversation */ const to = { joy: 'calm', laugh: 'calm', wow: 'calm', shout: ['joy', 'laugh', 'happy'].includes(f0) ? 'calm' : f0 && f0 !== 'shout' ? f0 : 'worry' }[expr]; if (a && to) this.later(1.5, () => { if (a.p.faceN === fn) a.p.setFace(to); }); }; if (a) this.gesture(a, who, expr, text); this.ui.talk(who, text); this.talkA = a; this.talkW = who; if (who === 'Osk') { this.osk.happy = Math.max(this.osk.happy || 0, .2); if (!(this.osk.vox && this.osk.vox.t < 1.2)) this.oskV(said(text), { v: 1 }); } await this.until((dt) => { if (this.skipping || this.sayId !== id) return true; if (a) a.p.speak(text, this.ui.shown); const play = !this.cut; return this.ui.talkUpd(dt, play ? this.input.h.act && !this.armed : this.press, () => this.audio.blip(who)) || play && this.ui.ts > 2.2 + text.length * .045; }); if (this.sayId !== id) return; settle(); this.press = false; this.hush(); }
  hush() { this.sayId = (this.sayId || 0) + 1; if (this.talkA) this.talkA.p.talk = 0; this.talkA = null; this.talkW = null; this.ui.talkOff(); }
  // Eyes: listeners watch whoever is talking, the speaker looks at whoever is closest, and everyone notices Osk
  gaze() {
    const P = [this.pl, this.juni, this.gran].filter(a => a.p.root.visible), hd = a => a.p.headM.getWorldPosition(a.lookV ||= V()), W = this.talkW, sp = { Tansy: this.pl, Juniper: this.juni, Gran: this.gran }[W], ok = this.osk.root.visible, oh = ok ? this.osk.J.head.getWorldPosition(this.oV || (this.oV = V())) : null, near = (a, r) => { let b = null, bd = r; for (const q of P) if (q !== a) { const d = q.pos.distanceTo(a.pos); if (d < bd) { bd = d; b = hd(q); } } if (oh && oh.distanceTo(a.pos) < Math.min(bd, 6)) b = oh; return b; };
    for (const a of P) { a.p.inScene = this.cut; a.p.listening = !!W && a !== sp; a.p.heard = sp?.p.line; let l = typeof a.p.gaze === 'function' ? a.p.gaze() : a.p.gaze || null; if (l && !Number.isFinite(l.x + l.y + l.z)) l = null; if (!l) { if (W && a !== sp) l = sp ? hd(sp) : W === 'Osk' ? oh : W === 'Morrow' && this.ferry.root.visible ? this.ferry.head.getWorldPosition(this.fV || (this.fV = V())) : null; else if (W) l = near(a, 9); else if (this.cut) l = near(a, 3); else if (a !== this.pl) l = near(a, 7); else if (this.pl.mode === 'foot' && hyp(a.vel.x, a.vel.z) < .4) l = near(a, 3.4); if (!l && a === this.pl && !this.cut && !W && this.pl.mode === 'foot') l = this.wild.eye(a.pos, a.yaw); if (l && l.distanceTo(a.pos) > 24) l = null; } a.p.look = l; }
  }
  async lines(list) { for (const l of list) await this.say(...l); }
  goal(t, sub, at, why) { this.ui.goal(t, sub, why); this.target = at || null; if (t) this.audio.s('ui'); }
  shot(p0, l0, p1, l1, dur = 4, e = ease.io, f0 = 46, f1 = f0) { if (p0.distanceTo(this.gfx.cam.position) > .8) CUTS.n++; return new Promise(res => { let d = false; this.cam.shot = { p0, l0, p1: p1 || p0, l1: l1 || l0, dur, t: 0, ease: e, f0, f1, done: () => { if (!d) { d = true; this.waits.push({ fn: () => true, res }); } } }; }); }
  camFn(fn, dur, f0 = 48, f1 = f0) { CUTS.n++; return new Promise(res => { let d = false; this.cam.shot = { fn, dur, t: 0, ease: ease.lin, f0, f1, done: () => { if (!d) { d = true; this.waits.push({ fn: () => true, res }); } } }; }); }
  scene_(fn, id) { return this.review ? this.review.scene(fn, id) : this.playScene(fn, id); }
  async playScene(fn, id) { if (this.blinking) await this.until(() => !this.blinking); this.pl.unball(); this.hush(); this.skipT = 0; this.cut = true; this.ui.bars(true); this.ui.hud(false); this.ui.prompt(); this.brolly.visible = false; if (this.cam.hid) { this.pl.p.root.visible = true; this.cam.hid = false; } this.pl.pose = 'idle'; this.pl.vel.set(0, 0, 0);
    const take = this.collisions.begin(id), scope = this.scope;
    scope.sceneId = id;
    if (id === 'quilt') this.ambT = 0;
    try { await fn(); }
    finally {
      scope.sceneId = null;
      if (id === 'quilt') this.ambT = 0;
      this.collisions.finish(take);
    }
    if (this.skipping) await this.until(() => true);
    this.skipping = false;
    this.ui.bars(false); this.ui.talkOff(); this.input.hit = {};
    // Keep the last flight continuous across the handoff to the menu.
    if (this.cam.shot?.holdForMenu) return;
    this.cam.shot = null; this.cut = false; this.ui.hud(!this.review);
    this.pl.pose = 'idle'; this.pl.p.setFace('calm');
  }
  fade(v, s = 1) { this.dark = v > .9; return new Promise(res => { if (this.fadeT) { const r = this.fadeT.res; this.fadeT = null; r(); } this.fadeT = { a: this.ui.fadeV, b: v, t: 0, s: this.skipping ? .01 : s, res: () => this.waits.push({ fn: () => true, res }) }; }); }
  async blink(fn) { if (this.blinking) return; this.blinking = true; await this.fade(1, .3); fn(); this.cam.snap = true; await this.fade(0, .45); this.blinking = false; }
  each(fn) { this.scope.u.push(fn); return fn; } off(fn) { const i = this.scope.u.indexOf(fn); if (i >= 0) this.scope.u.splice(i, 1); }
  add(o) { this.scene.add(o); this.scope.o.push(o); return o; } col(c) { this.scope.c.push(c); return c; } drop(o) { o.removeFromParent(); }
  use(label, at, fn, r = 2, o = {}) { const it = { label, at, fn, r, ...o }; this.ints.push(it); it.off = () => { const i = this.ints.indexOf(it); if (i >= 0) this.ints.splice(i, 1); }; return it; }
  press_(label, at, r, o) { return new Promise(res => { const it = this.use(label, at, () => { it.off(); this.waits.push({ fn: () => true, res }); }, r, o); }); }
  // One thing to do, and nothing else on offer. The picture holds still and waits for it
  async only(label, shot) { const p = this.pl; p.held = true; this.ask = true; if (shot) this.cam.shot = { p0: shot[0], l0: shot[1], p1: shot[2] || shot[0], l1: shot[3] || shot[1], dur: shot[5] || 14, t: 0, ease: ease.io, f0: shot[4] || 42, f1: (shot[4] || 42) - 4 }; await this.press_(label, () => p.pos, 9, { ry: 9 }); this.ask = false; }
  near(p, r, y = 4) { return this.until(() => { const t = this.pl.target; return hyp(t.x - p.x, t.z - p.z) < r && Math.abs(t.y - p.y) < y; }); }
  once(id, txt) { if (this.review || this.said.has(id)) return; this.said.add(id); this.ui.hint(txt); }
  // The withering of the valley, and its coming back
  get blight() { return this.blightV ||= new Blight(this); }
  nearSea() { this.water.mesh.scale.set(1, 1, 1); this.gfx.cam.far = 1600; this.gfx.cam.updateProjectionMatrix(); }
  at(x, z, dy = 0) { return V(x, this.phys.stand(x, z).y + dy, z); }
  // The First Moth, and the same moth as small as it really is. Built the first time each is wanted, behind a dark screen
  theMoth() { if (!this.moth) { this.moth = new FirstMoth(); this.scene.add(this.moth.root); } const m = this.moth; m.calm(); m.root.visible = true; m.root.position.set(0, -400, 0); return m; }
  theMothlet() { if (!this.mothlet) { this.mothlet = new FirstMoth({ small: true }); this.scene.add(this.mothlet.root); } const m = this.mothlet; m.calm(); m.root.visible = true; m.root.position.set(0, -400, 0); return m; }
  // ---- Osk helpers ---------------------------------------------------------------
  putOsk(x, y, z, yaw = 0, pose = 'stand') { this.osk.root.visible = true; this.oskA.pos.set(x, y, z); this.oskA.yaw = yaw; this.oskA.vel.set(0, 0, 0); this.oskA.sp = 0; this.osk.root.rotation.y = yaw; this.osk.pose = pose; this.osk.speed = 0; this.osk.cur = {}; this.osk.wing = this.osk.roof = this.osk.rfv = this.osk.wake = this.osk.wk = 0; if (pose === 'rest') this.osk.mood = 'sleep'; this.oskGoal = null; }
  mount(fly) { const from = !this.cut && this.pl.mode === 'foot' && { a: this.pl.pos.clone(), yaw: this.pl.yaw, t: 0 }; this.pl.setMode(fly ? 'fly' : 'osk'); if (from && !fly) this.pl.hopOn = from; this.osk.happy = 0; this.osk.setUmbrella(false); this.cam.behind(this.oskA.yaw, .22); this.audio.s('bell'); this.osk.pose = 'stand'; this.oskGoal = null; }
  dismount() { const o = this.oskA, s = fwd(o.yaw + Math.PI / 2); const seat = this.pl.pos.clone(); this.pl.setMode('foot'); let x = o.pos.x + s.x * 2.1, z = o.pos.z + s.z * 2.1; const f = this.phys.floor(x, o.pos.y + 1.2, z); this.pl.put(x, Math.max(f.y, o.pos.y - 1), z, o.yaw); if (!this.cut && !this.skipping) { const to = this.pl.pos.clone(); this.pl.pos.copy(seat); this.pl.leap(to, .62, .55); } this.cam.behind(o.yaw); o.sp = 0; o.vel.set(0, 0, 0); this.osk.pose = 'stand'; this.osk.speed = 0; if (this.jRide) { this.jRide = false; this.juni.held = false; this.juni.pose = 'idle'; this.juni.put(o.pos.x - s.x * 2.1, o.pos.y, o.pos.z - s.z * 2.1, o.yaw); } }
  oskTo(t, sp = 5) { return new Promise(res => { this.oskGoal = { t, sp, res: () => this.waits.push({ fn: () => true, res }) }; }); }
  oskUpd(dt) { const o = this.oskA, r = this.osk; if (!r.root.visible || this.pl.mode === 'osk' && !this.cut || this.pl.mode === 'fly' && !this.cut || this.oskScript) return; let sp = 0; const G = this.oskGoal; if (G) { const dx = G.t.x - o.pos.x, dz = G.t.z - o.pos.z, d = hyp(dx, dz); if (d < .7 || this.skipping) { if (this.skipping) o.pos.set(G.t.x, heightAt(G.t.x, G.t.z), G.t.z); this.oskGoal = null; G.res(); } else { sp = Math.min(G.sp, d * 1.8 + .6); let vx = dx / d, vz = dz / d; { /* He is far too big to brush past her: he swings wide instead */ const p = this.pl.pos, ax = o.pos.x - p.x, az = o.pos.z - p.z, D = hyp(ax, az) || 1, k = !this.cut && this.pl.mode === 'foot' && !(this.oskFree > 0) && hyp(G.t.x - p.x, G.t.z - p.z) > 4.6 && -(ax * vx + az * vz) / D > -.35 ? smooth(7.5, 4.6, D) : 0; if (k > 0) { const sd = az * vx - ax * vz < 0 ? -1 : 1; vx = lerp(vx, ax / D * .55 - vz * sd, k); vz = lerp(vz, az / D * .55 + dx / d * sd, k); const n = hyp(vx, vz) || 1; vx /= n; vz /= n; } } o.yaw = dampAng(o.yaw, Math.atan2(-vx, -vz), 3, dt); o.pos.x += vx * sp * dt; o.pos.z += vz * sp * dt; if (!this.cut) { const x0 = o.pos.x, z0 = o.pos.z; if (!((this.oskFree = Math.max(0, (this.oskFree || 0) - dt)) > 0)) { this.pl.bump(o, dt); const w = hyp(o.pos.x - x0, o.pos.z - z0); this.oskStuck = w > sp * dt * .6 ? (this.oskStuck || 0) + dt : Math.max(0, (this.oskStuck || 0) - dt * .5); if (this.oskStuck > 3.5) { this.oskStuck = 0; this.oskFree = 1.6; } } } } o.pos.y = damp(o.pos.y, Math.max(this.phys.floor(o.pos.x, o.pos.y + 1.5, o.pos.z, 1).y, this.water.level - 1.2), 9, dt); } this.oskIdle(dt, sp); r.root.rotation.y = o.yaw; r.update(dt, { pose: r.pose, speed: sp, look: r.lookAt ? this.pl.pos.clone().add(V(0, 1, 0)) : null }); }
  // Whoever the camera can see, the grass and the flowers leave a line of sight to: from about the knee up. See terrain.js
  sight(dt) {
    const C = this.gfx.cam.position, S = U.uSee.value, h = this.sv3 ||= V(); [this.pl, this.juni, this.gran].forEach((a, i) => {
      const s = S[i]; let on = a.p.root.visible && a.pos.distanceTo(C) < 34 && !(a === this.pl && a.mode !== 'foot' && !this.cut); if (on) { a.p.J.head.getWorldPosition(h); const y = Math.min(a.pos.y + a.p.o.h * .40, h.y - .16); s.x = h.x; s.z = h.z; s.y = Math.abs(s.y - y) > 2 ? y : damp(s.y, y, 8, dt); }
      s.w = this.cut || this.cam.shot ? (on ? smooth(34, 26, a.pos.distanceTo(C)) : 0) : this.cam.snap ? +on : clamp(s.w + (on ? dt : -dt) * 3);
    }); U.uLow.value = !this.cut && this.pl.mode === 'foot' ? Math.min(1, U.uLow.value + dt * 2) : 0;
  }
  // Shocked! Everything about them jumps, and it shows in the air round their heads
  shock(a, { big, v } = {}) {
    if (this.skipping) return; const who = a === this.juni ? 'Juniper' : a === this.pl ? 'Tansy' : 'Gran'; a.p.setFace('wow'); a.p.play('startle', { any: true }); this.audio.s('shock', { who, big, v }); const T = this.shockT ||= shockTex(), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, transparent: true, depthTest: false, depthWrite: false })); s.material.fog = false; s.renderOrder = 60; this.add(s); let t = 0; const h = V(), k = a.p.o.h;
    const f = this.each(dt => { t += dt; a.p.J.head.getWorldPosition(h); const e = t < .16 ? ease.back ? ease.back(t / .16) : 1.25 * smooth(0, .12, t) : 1 + .08 * Math.sin(t * 34) * Math.exp(-t * 5), S = k * .60 * Math.max(.01, e) * smooth(1.06, .94, t); s.scale.set(S, S, 1); s.position.copy(h); s.position.y += k * .15; s.material.rotation = Math.sin(t * 40) * .05 * Math.exp(-t * 4); if (t > 1.06) { this.off(f); s.removeFromParent(); s.material.dispose(); } });
  }
  // ---- Chapters --------------------------------------------------------------------
  reset() {
    this.collisions.finish();
    this.quiet = false;
    this.blight?.clear();
    this.cam.scenery.reset();
    this.gfx.invalidateView();
    this.sky.resetWeather();
    U.uPush.value.set(0, 0, 0, 0);
    this.tok++; this.soak?.start(); this.bellR?.hush(); this.osk.bell.visible = true; this.cam.also = null; this.roomCam = null; for (const a of [this.pl, this.juni]) for (const m of [a.p.hairM.material, a.p.mCloth]) m.color?.set('#ffffff'); this.osk.vox = null; this.breeze = null; this.spark.reset(1); U.uTall.value.w = U.uFlat.value.w = 0; this.glee = this.romp = this.ask = false; this.vista = null; this.juni.p.glad = this.gran.p.glad = 1; this.mask = null; this.b.noBeam = false; this.scn.wM.visible = true; this.nearSea(); U.uClear.value = 1; U.uMoth.value.w = U.uGlow.value.w = 0; CAMO.uCamo.value = 0; this.pl.unball(); this.pl.p.root.scale.setScalar(1); this.canCurl = this.armed = false; this.seeds = null; this.ui.aim(null); this.ui.roll(null); this.rollCue = false; this.rollUntil = 0; this.pl.whirl = null; this.osk.root.rotation.z = 0; this.see = this.heed = null; this.onCurl = null; this.dread = 0; if (this.moth) { this.moth.root.visible = false; this.moth.calm(); } if (this.mothlet) { this.mothlet.root.visible = false; this.mothlet.calm(); } this.waits.length = 0; this.scn.koi.cover.length = 0; this.b.moor(); this.unstick = this.onWish = this.springy = this.onSpring = this.onWind = this.pl.windy = this.pl.lastW = this.onPad = this.landing = this.pond = this.aid = null; this.pl.drift = null; this.hush(); this.trail = []; for (const o of this.scope.o) { o.removeFromParent(); o.traverse?.(m => m.geometry?.dispose()); } for (const c of this.scope.c) this.phys.remove(c); this.scope = { o: [], c: [], u: [] }; this.ints.length = 0; this.wind = new Wind(this); for (const p of this.pushables) { this.scene.remove(p.o); this.phys.remove(p.col); } this.pushables = []; this.cam.shot = null; this.cut = this.skipping = false; this.fadeT = null; this.blinking = false; this.ui.bars(false); this.ui.prompt(); this.ui.hint(); this.ui.meter(null); this.ui.talkOff(); this.ui.goal(''); this.ui.tally(''); document.getElementById('card').classList.remove('on'); this.target = null; const P = this.pl; P.setMode('foot'); P.held = false; P.goal = null; P.crouch = P.glide = false; P.st = {}; P.pose = 'idle'; P.brolly = false; P.p.setFace('calm'); P.p.root.visible = true; P.h = 1.15;
    for (const a of [this.juni, this.gran]) { a.p.root.visible = false; a.held = false; a.goal = null; a.pose = 'idle'; a.st = {}; a.p.setFace('calm'); a.auto = null; } this.jBrolly.visible = false; this.jRide = false; this.osk.root.visible = false; this.osk.setUmbrella(false); this.osk.lookAt = false; this.osk.mood = null; this.osk.happy = 0; this.talkW = null;
    // Chapter select can interrupt a hug, a prop handoff or an umbrella
    // opening before the scene has released its hand targets.
    this.brolly.scale.setScalar(1);
    this.roll.visible = false;
    this.rumble = 0;
    this.pl.hopJ = this.juni.hop = null;
    for (const actor of [this.pl, this.juni, this.gran]) {
      const p = actor.p;
      actor.yawT = null;
      actor.yv = 0;
      p.root.rotation.set(0, actor.yaw, 0, 'XYZ');
      p.restoredWind = 0;
      p.clip = null;
      p.clipW = 0;
      p.at0 = null;
      p.armDrive = p.fromGesture = p.actE = null;
      p.actW = p.actT = p.actN = 0;
      p.wasTalk = false;
      p.gaze = p.look = p.lampYaw = null;
      p.clearReach();
      // A review jump can leave the doorstep before its costume cleanup.
      p.barefoot(false);
      p.talk = 0;
      p.line = p.heard = null;
    }
    this.audio.resetScore(); this.ambT = 0; this.osk.lidMin = 0; this.oskScript = false; this.oskGoal = null; this.ferry.root.visible = false; this.newt?.off(); for (const s of this.sprouts) { s.root.visible = false; s.target = null; s.onArrive = null; s.joy = 0; } this.canFly = this.canDodge = false; this.flyMin = this.rim = 0; this.flyAssist = null; this.dodgeUntil = 0; this.pl.dg = this.pl.onDodge = null; this.slideOn = true; this.killY = -40; this.water.level = this.floodT = 0; this.water.calm(); this.slo = null; this.phys.water = 0; this.ferry.hlK = 1; this.newt.two = null; this.newt.free = false; this.hl.visible = this.beam.visible = this.spot.visible = false; this.gust = null; this.flyMul = 1; this.b.setBeacon(1); this.b.beamAuto = true; this.b.beam2.visible = true; for (const l of this.b.lamps) l.userData.light(true); for (const i of this.b.isles) i.lantern.userData.light(true); this.b.ferryGlow.material.opacity = .8; for (const c of this.b.chimes) c.ring = c.hint = 0; for (const w of this.wish) w.visible = false; U.uLamp.value.set(0, -999, 0, 0); this.audio.ambient('fly', 0); this.log(true); this.roam = false; this.cam.off = 0; this.sky.shadowSize(34); this.osk.lookAt = false;
  }
  log(on) { // the footbridge over the gully, washed away in chapter five
    const L = this.logB ||= this.b.footbridge([132.4, -286.0], [139.0, -302.4], 2, .5); L.m.visible = on; for (const c of L.cols) c.on = on;
  }
  async run(i) { this.reset(); this.stg.set(i); const tok = this.tok; this.ch = i; document.getElementById('title').hidden = true; document.getElementById('credits').hidden = true; if (i <= LAST) { this.save.ch = Math.max(this.save.ch, i); this.last_ = i; this.save.last = i; this.store(); } this.ui.fade(1); warm(this); try { await this.chapters[i](this); } catch (e) { console.error(e); } if (tok === this.tok && i < LAST) this.run(i + 1); }
  async intro(n, title, time, objs = []) { if (this.review) return; this.ui.hud(false); this.cut = true; let rd = false; ready(this, objs, { all: true }).then(() => { rd = true; }); await this.ui.card('Chapter ' + ['one', 'two', 'three', 'four', 'five', 'six', 'seven'][n], title, time, 2.6, s => this.wait(s)); await this.until(() => rd); /* a wait of this chapter's own, so that walking out during the card really is walking out */ }
  async outro() { if (this.blinking) await this.until(() => !this.blinking); this.hush(); this.cut = true; this.ui.hud(false); await this.fade(1, 1.2); await this.wait(.5); }
  oops(e) { this.bad ||= new Set(); if (!this.bad.has(e.message)) { this.bad.add(e.message); console.error(e); } }
  // "Unstick me": step back along the way you came, one spot further each time
  rescue() {
    const P = this.pl, o = this.oskA; if (this.cut || this.blinking || P.held) return; P.grab = null; if (this.unstick && this.unstick() !== false) return;
    if (P.mode === 'newt') { const n = this.newt; n.sp = 0; n.yaw += Math.PI * .75; this.cam.behind(n.yaw, .27); return; } const osk = P.mode === 'osk', here = osk ? o.pos : P.pos, list = this.trail.filter(q => q.osk === osk); while (list.length && list.at(-1).p.distanceTo(here) < 2.5) this.trail.splice(this.trail.indexOf(list.pop()), 1); const q = list.at(-1);
    if (osk) { const to = q?.p || this.clearing(o.pos); if (to) this.blink(() => { o.pos.copy(to); o.vel.set(0, 0, 0); o.sp = 0; o.yaw = q?.yaw ?? o.yaw; this.cam.behind(o.yaw, .22); }); } else P.respawn(q?.p.clone());
  }
  clearing(p) { const T = typeof this.target === 'function' ? this.target() : this.target, a0 = T ? Math.atan2(T.x - p.x, T.z - p.z) : 0; for (const [room, steep] of [[2.2, .55], [1.35, .95]]) for (let r = 5; r < 34; r += 3) for (let k = 0; k < 12; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .52, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = heightAt(x, z); if (y < this.water.level || this.phys.slope(x, z).m > steep) continue; let ok = true; for (const c of this.phys.near(x, z, 2.4)) if (!c.ghost && c.y + c.hy > y + .4 && this.phys.sd(c, x, z).d < room) { ok = false; break; } if (ok) return V(x, y, z); } return null; }
  crumb(p, yaw, osk) { if (this.blinking) return; const l = this.trail.at(-1); if (!l || l.osk !== osk || l.p.distanceTo(p) > 5) { this.trail.push({ p: p.clone(), yaw, osk }); if (this.trail.length > 40) this.trail.shift(); } }
  // The painted valley has an edge; walk into it and you are turned gently round
  edge(p) { const x = p.x - 60, z = p.z + 260, R = hyp(x, z); if (R > 405) { p.x = 60 + x / R * 405; p.z = -260 + z / R * 405; this.once('rim', 'The valley ends here.'); } }
  // ---- Frame -------------------------------------------------------------------------
  frame(now) { const raw = now - this.last, dt = clamp(raw / 1000, .001, .05); this.last = now; if (this.paused) { this.audio.sit(dt, { menu: 1 }); return; } this.step(dt, raw); this.gfx.render(dt); }
  // If this computer can't keep up, soften the picture a little at a time; drop a quality level only when the player hasn't picked one
  pace(ms) {
    if (!(ms > 0) || ms > 1000 || document.hidden) return; const p = this.pc ||= { a: 16, t: -4000 }; if (ms > p.a * 3.2 + 12) { p.odd = (p.odd || 0) + 1; if (p.odd < 6) return; } else p.odd = 0; p.a += (Math.min(ms, 160) - p.a) * .03; p.t += ms; if (p.done || p.t < 3500 || p.a < 29) return;
    // Continue measuring during a take but only resize between shots.
    if (this.ch >= 0 && this.cam.scenery.active && !this.cam.scenery.cut) return;
    p.t = 0; p.now = p.a;
    // Did the last step help? If not, something else sets the pace (a phone saving its battery, say): give the sharpness back and leave it be
    const G = this.gfx, lo = G.phone ? .72 : .6; if (p.was && p.now > p.was * .93) { p.done = true; G.adapt = Math.min(1, G.adapt + .28); G.rescale(); return; }
    p.was = p.now; if (G.adapt > lo + .02) { G.adapt = Math.max(lo, G.adapt - .14); G.rescale(); } else if (!this.review && !this.save.own && this.save.q !== 'low') { if (p.a < 60 && !this.dark) { p.t = 3400; return; } G.adapt = .86; this.setQuality(this.save.q === 'high' ? 'med' : 'low'); p.was = 0; p.t = -3000; }
  }
  step(dt, frameMs) {
    const playbackDt = dt;
    if (this.slo != null) dt *= this.slo;
    this.dtNow = dt; this.t += dt; U.uTime.value = this.t; const I = this.input, p = this.pl; I.poll(dt); this.press = I.h.act || I.h.jump || I.h.click; if (I.h.pause) this.onPause?.();
    if (this.fadeT) { const f = this.fadeT; f.t = Math.min(1, f.t + dt / f.s); this.ui.fade(lerp(f.a, f.b, f.t)); if (f.t >= 1) { this.fadeT = null; f.res(); } }
    const lvl = this.floodT; if (Math.abs(this.water.level - lvl) > .01) this.water.level += clamp(lvl - this.water.level, -dt * 1.5, dt * 1.5); this.b.level = this.water.level;
    // Interactions
    this.promptHold = false; let best = null; if (!this.cut && (!p.held || this.ask) && !this.blinking) { let bd = 1e9; const T = p.mode === 'foot' ? p.pos : p.mode === 'newt' ? p.target : this.oskA.pos; for (const it of this.ints) { if (it.mode ? it.mode !== p.mode : p.mode !== 'foot') continue; if (it.if && !it.if()) continue; const a = typeof it.at === 'function' ? it.at() : it.at, d = hyp(a.x - T.x, a.z - T.z); if (d < it.r && Math.abs(a.y - T.y) < (it.ry || 2.4) && d < bd) { bd = d; best = it; } } }
    if (best?.talk && this.talkW) best = null; if (this.cut && !document.getElementById('skip').hidden && I.b.skip) { this.skipT = (this.skipT || 0) + dt; if (this.skipT > .55) this.skipping = true; } else this.skipT = 0; this.ui.skipFill(this.skipT / .55); if (best && I.h.act && !p.grab) { I.h.act = false; this.press = false; if (best.hand) this.touch(best.hand); best.fn(best); best = null; }
    this.gaze(); this.newt.update(dt, I); this.newt.body.set(this.ferry.root.visible, p.mode === 'newt'); this.solid(false); p.update(dt); this.solid(true); for (const a of [this.juni, this.gran]) if (a.p.root.visible) { if (a.auto && !this.cut) a.auto(dt); this.phys.hide = c => c === a.col; a.update(dt); this.phys.hide = null; } this.pl.p.updScarf(dt, this.breeze || O0); this.juni.p.updScarf(dt, V(U.uWind.value * 1.6 + (this.pl.mode === 'fly' ? -this.oskA.vel.x * .5 : 0), 0, U.uWind.value * .6 + (this.pl.mode === 'fly' ? -this.oskA.vel.z * .5 : 0)), this.t);
    for (const f of [...this.scope.u]) try { f(dt); } catch (e) { this.oops(e); } for (let i = this.waits.length - 1; i >= 0; i--) { const w = this.waits[i]; let ok = false; try { ok = w && w.fn(dt); } catch (e) { this.oops(e); } if (ok) { const k = this.waits.indexOf(w); if (k >= 0) this.waits.splice(k, 1); w.res(); } }
    if (!this.promptHold) this.ui.prompt(best && !this.cut ? I.key('act') : null, best && !this.cut ? best.label : null);
    if (this.ferry.root.visible && !this.ferryScript) { this.ferry.update(dt, this.ferrySt || {}); this.newt.auto?.posed?.(); }
    this.contacts.update();
    this.collisions.update(this, playbackDt);
    for (const s of this.sprouts) if (s.root.visible) s.update(dt, (x, y, z) => this.phys.floor(x, y, z).y);
    this.wish.forEach((w, i) => { if (!w.visible) return; w.userData.upd(this.t + i); w.rotation.y += dt * .5; if (w.userData.y == null) w.userData.y = w.position.y; w.position.y = w.userData.y + Math.sin(this.t * 1.3 + i) * .14; const T = p.target; if (!this.cut && w.position.distanceTo(V(T.x, T.y + .7, T.z)) < (p.mode === 'fly' || p.mode === 'osk' ? 4 : p.mode === 'newt' ? 6 : 1.5)) { w.visible = false; this.save.wish.push(i); this.store(); this.audio.s('good'); this.fx.burst(w.position, 26, [2, 1.5, .7], 4, .1); this.ui.hint(`Wish-moth ${this.save.wish.length} of ${WISHES.length}`, 3); this.onWish?.(); } });
    this.soak.update(dt); this.wade.update(dt); this.bellR.update(dt); this.oskLife(dt); this.audio.sit(dt, { talk: !document.getElementById('talk').hidden, cut: this.cut, title: !document.getElementById('title').hidden, mode: p.mode, speed: p.mode === 'fly' ? p.fly.speed / 27 : p.mode === 'newt' ? this.newt.sp / 16 : 0, menu: this.paused }); this.cam.update(dt);
    if (frameMs) this.pace(frameMs);
    const view = this.cam.scenery;
    const anchor = view.active ? view.anchor : null;
    const F = view.active ? view.focus : p.target;
    U.uPlayer.value.copy(p.pos); { const f = U.uFocus.value, on = !this.cut && !(this.ask && this.cam.shot) && (p.mode === 'foot' && p.p.root.visible), rd = !this.cut && p.mode === 'osk' && !p.down; f.set(p.pos.x, p.pos.y + (rd ? .1 : .75), p.pos.z, on ? 1 : rd ? 3.2 : 0); this.sight(dt); } this.inkOsk(); this.sky.update(dt, F, this.gfx.cam); this.water.update(dt); this.meadow.update(this.gfx.cam, anchor); const P = this.sky.cur, day = clamp((P.sunI - 1.5) / 1.6), nt = clamp(P.star + P.rain * .8 + (P === 0 ? 0 : (this.sky.name === 'predawn' ? .6 : 0))); this.b.update(dt, this.t, nt); this.sky.indoor = this.indoor; this.stg.update(dt); this.spark.update(dt); this.wind.update(dt); this.flora.update(dt, this.gfx.cam.position, anchor, view.travel); this.scn.update(dt, this, P, nt, F); this.fx.update(dt); this.wild.update(dt); this.fx.mu.amt.value = lerp(.9, .35, day) * (1 - P.rain); this.blight.update(dt); this.fx.mu.col.value.setRGB(1, lerp(.95, .92, day), lerp(.35, .7, day));
    { const on = !this.cut && p.mode === 'fly'; I.labels(on ? { ...(this.canCurl ? { crouch: 'Roll' } : this.canDodge ? { crouch: 'Dodge' } : { crouch: 'Slow' }), ...(this.armed ? { act: typeof this.armed === 'string' ? this.armed : 'Light' } : {}), jump: 'Up' } : null); const D = this.gfx.final.uniforms.uDread; D.value = damp(D.value, this.dread || 0, 2.2, dt); this.audio.ambient('dread', clamp((this.dread || 0) * 1.1 + (this.rumble || 0)) * .5); }
    this.indoor = Math.abs(p.pos.x) < 5.9 && Math.abs(p.pos.z) < 4.4 && p.pos.y > 12 && p.pos.y < 16; if (this.pl.mode !== 'fly') this.audio.ambient('fly', this.pl.mode === 'newt' ? this.newt.gl * .42 : 0); { const v = p.mode === 'osk' || p.mode === 'fly' ? this.oskA.vel : p.vel, sp = hyp(v.x, v.z); this.audio.energy(this.cut ? 0 : p.mode === 'fly' ? smooth(15, 27, p.fly.speed) : p.mode === 'osk' ? smooth(5, 11, sp) : p.mode === 'newt' ? smooth(8, 16, this.newt.sp) : p.state === 'slide' ? 1 : smooth(3.6, 5.8, sp) * .8, dt); } const A = this.audio, c = this.gfx.cam.position; if ((this.ambT = (this.ambT || 0) - dt) < 0) { this.ambT = .5;
      // Soften the hiss more than the low patter as we move under the eaves.
      // The ambient bus eases both gains into and out of this shot.
      const sheltered = this.scope.sceneId === 'quilt';
      A.ambient('rain', P.rain * (sheltered ? .05 : .12));
      A.ambient('rainlow', P.rain * (sheltered ? .088 : .16));
      A.ambient('wind', .05 + P.wind * .075 + smooth(40, 120, c.y) * .12); const bare = this.blight.at(c.x, c.z); A.ambient('stream', smooth(24, 4, hyp(c.x - 14, c.z - 1)) * .2 * (1 - bare)); A.ambient('sea', smooth(-230, -330, c.z) * .16 * smooth(90, 30, c.y)); if (bare < .4 && day > .5 && P.rain < .1 && Math.random() < .22 && c.y < 60) A.s('bird', { pan: Math.random() * 2 - 1 }); if (bare < .4 && day < .4 && P.rain < .1 && Math.random() < .3 && c.y < 60) A.s('cricket', { pan: Math.random() * 2 - 1 }); }
    this.seeds?.label(); { const on = !this.cut && p.mode === 'fly', dg = on && this.canDodge && this.dodgeUntil > this.t && !(p.dgCd > 0); this.ui.roll(dg || on && this.rollUntil > this.t && this.canCurl && !(p.ball > 0) ? I.key('crouch') : null, dg ? this.dodgeSide : 0); }
    if (!this.cut && this.target) { const a = typeof this.target === 'function' ? this.target() : this.target; const d = a ? a.distanceTo(p.target) : 0; this.ui.mark(a && d > 3.2 && !(this.seeds?.ret && a.distanceTo(this.seeds.ret.p) < 4) ? a : null, this.gfx.cam, a ? Math.round(d) + ' m' : ''); } else this.ui.mark(null);
  }
}
export { MOTH, DROP };
