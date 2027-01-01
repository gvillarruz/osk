// Two small scenes at Gran's house, one at each end of the story, and they are the same scene.
import * as THREE from 'three';
import { U, mesh, merge, place, paint, tube, ball, box, cyl, toon, glowSprite } from './gfx.js';
import { V, lerp, smooth, damp, hyp, ease, TAU, col } from './util.js';
import { plainMat } from './flora.js';
import { fwd } from './player.js';
import { Frogs } from './pond.js';
import { limber, clamber, shuffle, sink, scoot, curl } from './settle.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
// One big daisy with a pink blush, long enough in the stem to hold
export function flower() {
  const l = [tube([V(0, 0, 0), V(.012, .16, 0), V(0, .30, .01)], .006, '#6a9a40', 8, 5)]; for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const g = new THREE.SphereGeometry(.024, 7, 5); g.scale(.62, .14, 1.55); paint(g, '#fffaf4', (c, x, y, z) => c.lerp(col('#f19ab6'), smooth(-.01, .035, z) * .75)); g.translate(0, 0, .046); g.rotateX(r ? -.55 : -.16); g.rotateY(i / 13 * TAU + r * .24); g.translate(0, .30 + r * .004, .01); l.push(g); } l.push(place(ball(.021, '#f4b93c', 12, 8), 0, .31, .01, 0, 0, 0, 1, .7, 1)); const m = new THREE.Group(); m.add(mesh(merge(l), plainMat)); return m;
}
import { keep } from './memory.js';
// A little iron stove that Gran drags outside to watch the sea by, a bench, and three bowls
export { stove, bench, SEAT } from './supper.js';
import { bowlMesh } from './supper.js';
let nB = 0; export function bowl(g, a) { // It sits in her two hands: palms under the curve of it, fingers wrapped round the front, thumbs up the side
  const o = bowlMesh(nB++); g.add(o); const P = a.p, up = V(), Q = { t: 9, lap: 0, lk: 0, set: null }, w = v => v.applyQuaternion(o.quaternion), sh = a === g.gran ? -.008 : 0; /* clear of the fringe on her shawl */
  const lip = V(), rim = V();
  const c = () => {
    const u = smooth(0, .84, Q.t) * smooth(2.8, 1.9, Q.t);
    const p = P.J.chest.localToWorld(V(0, a === g.gran ? -.032 : -.05, -.269 + sh));
    o.rotation.set(.21 * smooth(.35, 1, u), P.root.rotation.y, 0, 'YXZ');
    if (u > 0) {
      // Bring the near lip of the bowl to the lower lip of the moving face.
      P.headM.localToWorld(lip.set(0, -.59, -.955));
      p.lerp(lip.sub(w(rim.set(0, .092, .112))), u);
    }
    if (Q.lk > .001) p.lerp(P.J.hips.localToWorld(V(-.050, .112, -.185 + sh)), Q.lk);
    if (Q.set) p.lerp(Q.set.p, Q.set.k).add(up.set(0, Math.sin(Q.set.k * Math.PI) * .07, 0));
    return p;
  };
  const hold = (k, s) => P.reach(k, () => o.localToWorld(V(s * .083, .040, .031)), { rate: 8, up: -.9, n: () => w(V(s * .72, -.64, .27)), f: () => w(V(s * .32, .02, -1)) }); hold('L', -1); hold('R', 1);
  o.position.copy(c()); const f = g.each(dt => { Q.t += dt; Q.lk = damp(Q.lk, Q.lap, 4, dt); if (Q.set) { const b = Q.set; b.t = Math.min(1, b.t + dt / .75); b.k = b.t * b.t * (3 - 2 * b.t); if (b.t >= 1 && !b.done) { b.done = 1; o.position.copy(b.p); g.off(f); g.audio.s('pat', { v: .3 }); P.letGo(b.h); return; } } o.position.lerp(up.copy(c()), 1 - Math.exp(-dt * (Q.set ? 30 : 14))); });
  return { o, sip: () => { Q.t = 0; }, // up to her mouth and down again
    lap: k => { Q.lap = 1; P.letGo(k === 'L' ? 'R' : 'L'); }, // down on her knee, in one hand
    set: (p, k) => { if (Q.set) return; P.letGo(k === 'L' ? 'R' : 'L'); Q.set = { p: p.clone(), h: k, t: 0, k: 0 }; }, // down beside her, and let go
    off: () => { g.off(f); P.clearReach(); g.drop(o); } }; }
// "Can we just sit for a bit?" And there is a button for everything but that
export async function cheer(g, Y) {
  const { pl, juni } = g, seat = V(1.15, Y + .02, 6.74), front = V(1.15, 12, 8.55), J = juni.p, P = pl.p; juni.auto = null; juni.goal = null; const smile = (k = 1) => J.setFace(k ? 'mask' : 'low');
  const jc = (d = 8, a = 1) => g.shot(V(seat.x + .62 * a, Y + .78, seat.z + 1.75), V(seat.x, Y + .74, seat.z), V(seat.x + .5 * a, Y + .77, seat.z + 1.5), V(seat.x, Y + .74, seat.z), d, ease.io, 40, 36); g.goal('');
  await g.scene_(async () => {
    juni.held = true; juni.pose = 'sit'; juni.st = {}; juni.pos.copy(seat); juni.yaw = Math.PI; J.root.rotation.set(0, Math.PI, 0); smile(0); const a = V(1.45, Y, 4.6); pl.put(a.x, Y, a.z, Math.PI); pl.pos.y = Y + .02; pl.yaw = pl.yawT = Math.PI; P.setFace('joy');
    g.shot(V(-2.3, 13.0, 10.9), V(.9, 13.05, 6.4), V(-1.5, 12.85, 10.3), V(1.0, 12.95, 6.8), 6, ease.io, 48, 42); await g.wait(.9); pl.st = { plane: true }; pl.to(V(2.5, 12, 8.9), 4.4); await g.wait(1.5); pl.st = {}; await g.say('Juniper', 'Can we just sit for a bit?', 'soft'); pl.face(seat); P.setFace('wow'); P.play('hop', { any: true }); await g.say('Tansy', 'SIT? We’ve only just GOT here!', 'joy'); smile(); jc(5); await g.wait(.7); await g.say('Juniper', '…No. You’re right.', 'mask');
    pl.to(front, 2.4); await g.wait(.6); g.shot(V(seat.x - .55, Y + 1.02, seat.z - .75), V(front.x, 12.86, front.z), V(seat.x - .5, Y + 1.0, seat.z - .6), V(front.x, 12.86, front.z), 6, ease.io, 42, 38); pl.face(seat); await g.wait(.6); P.gaze = J.J.head.getWorldPosition(V()); P.setFace('worry'); await g.wait(.9); await g.say('Tansy', 'You need CHEERING UP.', 'brave');
  }, 'front-step');
  P.gaze = null; g.cam.behind(0, .16); const why = 'She’s gone quiet, and you know just what to do'; let n = 0; const task = (q, at) => g.goal('Cheer Juniper up', `${n} of 3 · ${q}`, at, why); juni.held = true;
  const fc = V(seat.x, Y + .7, seat.z); task('pull a silly face', fc); await g.press_('Pull a silly face', V(1.15, 12, 7.9), 2.3);
  await g.scene_(async () => {
    pl.put(front.x, null, front.z - .25, 0); pl.yaw = pl.yawT = 0; J.gaze = P.J.head.getWorldPosition(V()); P.play('face', { any: true, d: 3.6 }); P.setFace('silly'); g.shot(V(seat.x + .12, Y + .74, seat.z + .32), V(front.x, 12.92, front.z - .25), V(seat.x + .05, Y + .72, seat.z + .60), V(front.x, 12.92, front.z - .25), 3.4, ease.io, 44, 38); for (let i = 0; i < 6; i++) g.later(.45 + i * .42, () => g.audio.s('boing', { n: i })); await g.wait(3.3); jc(7); smile(); await g.wait(.9); await g.say('Juniper', 'Very good.', 'mask'); P.setFace('joy'); g.spark.to(.86, 2); pl.yawT = yawTo(pl.pos, V(4.3, 0, 9.4)); J.gaze = null; await g.wait(.6); smile(0); await g.wait(1.5);
  }, 'silly-face');
  n = 1; const fl = flower(), fp = g.at(4.25, 9.35), top = V(fp.x, fp.y + .30, fp.z); fl.position.copy(fp); fl.scale.setScalar(1.25); g.add(fl); const gl = g.each(() => { if (Math.random() < .07) g.fx.add(top.clone().add(V((Math.random() - .5) * .3, Math.random() * .3, (Math.random() - .5) * .3)), V(0, .2, 0), 1.2, .03, [1.8, 1.4, .9, 1], 0, .2); }); g.cam.behind(yawTo(pl.pos, fp), .2); task('pick her a flower', top); await g.press_('Pick a flower', top, 1.7, { ry: 3 }); g.off(gl); { const done = await g.pickUp(fl, top.clone().setY(fp.y + .1)); void done; } P.letGo(); P.setFace('happy');
  // It travels in her fist, held up in front so as not to spill any
  { const h = P.reach('R', () => P.J.chest.localToWorld(V(.12, .02, -.26)), { rate: 6 }); void h; } task('give it to her', fc); await g.press_('Give it to Juniper', V(1.15, 12, 7.9), 2.3);
  await g.scene_(async () => {
    const at = V(1.15, 12.42, 7.42); pl.put(at.x, null, at.z, 0); pl.yaw = pl.yawT = 0; P.reach('R', V(at.x, Y + .62, at.z - .34), { rate: 6 }); P.setFace('joy'); g.shot(V(seat.x - 1.55, Y + .82, 7.35), V(seat.x, Y + .66, 7.0), V(seat.x - 1.35, Y + .8, 7.3), V(seat.x, Y + .68, 7.0), 9, ease.io, 42, 37); smile(0); await g.wait(.9); J.reach('R', () => V(seat.x + .06, Y + .60, seat.z + .33), { rate: 5 }); smile(); await g.wait(.9); keep(g, 'flower', [[pl.p.root, 'tansy'], [juni.p.root, 'juniper'], [fl, 'flower', { k: 12 }]], { at: V((at.x + seat.x) / 2, 12.2, (at.z + seat.z) / 2) }); P.letGo(); J.J.handR.attach(fl); let t = 0; const p0 = fl.position.clone(), q0 = fl.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.5, 0, .2)); const f = g.each(dt => { t += dt; const k = smooth(0, .6, t); fl.position.copy(p0).lerp(V(0, -.05, -.02), k); fl.quaternion.slerpQuaternions(q0, q1, k); }); await g.say('Juniper', 'It’s lovely. Thank you.', 'mask'); await g.wait(.5); pl.yawT = 1.4; P.play('hop', { any: true }); await g.say('Tansy', 'One more. This one ALWAYS works.', 'joy'); smile(0); g.spark.to(.84, 2);
    // She turns it round once and lays it down on the step, very carefully
    J.gaze = V(seat.x + .42, Y, seat.z + .1); pl.to(V(1.2, 12, 9.7), 3.2); jc(3.4, .7); J.reach('R', () => V(seat.x + .40, Y + .10, seat.z + .06), { rate: 3.4 }); await g.wait(1.6); g.off(f); g.scene.attach(fl); fl.position.set(seat.x + .44, Y + .045, seat.z - .10); fl.rotation.set(0, .5, 1.52); J.letGo(); await g.wait(1.3); J.gaze = null;
  }, 'flower');
  n = 2; const spot = V(1.2, 12, 9.75); g.cam.behind(Math.PI, .2); task('do the twirly dance', spot.clone().setY(12.9)); pl.put(1.3, null, 8.3, Math.PI); await g.press_('Do the twirly dance', spot, 1.6);
  await g.scene_(async () => {
    const o = V(1.2, 12, 9.5); pl.put(o.x, null, o.z, 0); pl.yaw = pl.yawT = 0; P.setFace('joy'); g.shot(V(seat.x + 1.7, Y + 1.12, seat.z - 1.0), V(o.x, 12.62, o.z), V(seat.x + 1.35, Y + 1.0, seat.z - .8), V(o.x, 12.62, o.z), 7, ease.io, 46, 42); const T = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 7]; T.forEach((q, i) => g.later(i * .36, () => g.audio.ring('pizz', g.audio.m.tone(q, 66), .6))); P.play('twirl', { any: true }); await g.wait(1.35); P.play('clap', { any: true, d: .9 }); await g.wait(.7); pl.st = { bal: true }; P.play('hop', { any: true }); await g.wait(.7); pl.st = {}; P.play('twirl', { any: true }); g.fx.burst(V(o.x, 12.3, o.z), 24, [1.4, 1.1, .8], 2.4, .05); await g.wait(1.2);
    // …and one twirl too many
    P.play('stagger', { any: true }); await g.wait(.8); g.audio.s('land'); g.fx.dust(pl.pos, 6); g.cam.shake = .06; pl.held = true; pl.pose = 'sit'; pl.st = { flat: true }; P.setFace('wow'); await g.wait(.9); P.setFace('laugh'); g.shot(V(seat.x - .75, Y + .80, seat.z + 1.9), V(seat.x, Y + .72, seat.z), V(seat.x - .6, Y + .78, seat.z + 1.6), V(seat.x, Y + .72, seat.z), 5, ease.io, 40, 36); smile(); await g.wait(.5); J.play('clap', { any: true, d: 1.6 }); g.later(.35, () => g.audio.s('pat')); g.later(.75, () => g.audio.s('pat')); await g.wait(1.0); await g.say('Juniper', 'Bravo.', 'mask');
    g.shot(V(o.x - .7, 12.62, o.z - 1.9), V(o.x, 12.55, o.z), V(o.x - .6, 12.6, o.z - 1.6), V(o.x, 12.55, o.z), 7, ease.io, 40, 36); P.setFace('happy'); P.gaze = V(seat.x, Y + .8, seat.z); await g.wait(.6); await g.say('Tansy', 'Did it work?', 'happy'); jc(6, -1); await g.wait(.4); await g.say('Juniper', 'It worked.', 'mask'); g.spark.to(.80, 3); await g.wait(1.3); g.shot(V(o.x - .55, 12.62, o.z - 1.55), V(o.x, 12.56, o.z), V(o.x - .5, 12.6, o.z - 1.4), V(o.x, 12.56, o.z), 6, ease.io, 38, 34); P.setFace('worry'); await g.wait(1.6); pl.held = false; pl.pose = 'idle'; pl.st = {}; g.shot(g.gfx.cam.position.clone(), V(o.x, 12.56, o.z), V(o.x - .66, 13.02, o.z - 2.1), V(o.x, 12.84, o.z), 1.15, ease.io, 36, 40); await g.wait(.5); await g.say('Tansy', 'I’ll find something BETTER. You wait there!', 'brave'); smile(0); P.gaze = null;
  }, 'twirl');
  g.cam.behind(0, .2);
}
