// Two small scenes at Gran's house, one at each end of the story, and they are the same scene.
import * as THREE from 'three';
import { U, mesh, merge, place, paint, tube, ball, box, cyl, toon, glowSprite } from './gfx.js';
import { V, lerp, smooth, damp, hyp, ease, TAU, col } from './util.js';
import { plainMat } from './flora.js';
import { fwd } from './player.js';
import { limber, clamber, shuffle, sink, scoot, curl } from './settle.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
// Scene 14. Release the hands while her knees are still bent, then let
// the hips come forward over the planted feet. Going straight to idle made
// both wrists chase the shins as the legs unfolded underneath them.
export async function riseFromTwirl(g, pl) {
  const rise = limber(g, pl, 'seat');
  const start = pl.st.over;
  for (const key in start) start[key] = pl.p.cur[key] ?? start[key];
  // The ankles trace an arc under bent knees. Compensate in the hips so
  // interpolating the joint angles doesn't drive the soles into the floor.
  await rise.go('squat', .42, { add(u) {
    const k = ease.io(u);
    return { off: .032 * 4 * k * (1 - k) };
  } });
  const from = pl.pos.clone(), forward = fwd(pl.yaw);
  await rise.go('stand', .60, { add(u) {
    const k = ease.io(u);
    pl.pos.copy(from).addScaledVector(forward, .17 * smooth(.48, 1, u));
    return { off: (.038 + .09 * k) * 4 * k * (1 - k) };
  } });
  pl.held = false;
  pl.pose = 'idle';
  pl.st = {};
}

// One big daisy with a pink blush, long enough in the stem to hold
export function flower(pressed = false) {
  const stem = pressed
    // The kept daisy has a short, cut stem. Keep it straight in the
    // grip, with a small bend only beyond the knuckles.
    ? [V(.012, .151, 0), V(.012, .208, 0), V(.007, .256, .006), V(0, .30, .01)]
    : [V(0, 0, 0), V(.012, .16, 0), V(0, .30, .01)];
  const stalk = tube(stem, pressed ? .0046 : .006, '#527d32', 8, 5);
  const petals = [], blush = col('#dc739b');
  for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) {
    const petal = new THREE.SphereGeometry(.024, 7, 5);
    petal.scale(.62, .14, 1.55);
    paint(petal, '#eee2d7', (c, x, y, z) => c.lerp(blush, smooth(-.01, .035, z) * .88));
    // Two layers of petals have been pressed together inside her coat.
    const tilt = pressed ? (i % 4 === 1 ? .37 : -.09 * r) : (r ? -.55 : -.16);
    petal.translate(0, 0, .046).rotateX(tilt).rotateY(i / 13 * TAU + r * .24);
    if (pressed) {
      petal.scale(.76, .8, .94);
      // A little reflected light on the creased petals in the grey valley.
      const colors = petal.attributes.color.array;
      for (let i = 0; i < colors.length; i++) colors[i] *= 1.38;
    }
    petals.push(petal.translate(0, r * .004, 0));
  }
  petals.push(place(ball(.021, '#dc8b26', 12, 8), 0, .01, 0, 0, 0, 0, 1, .7, 1));
  // Tilt the flower on the stem so the petals read in profile.
  const head = merge(petals).rotateZ(pressed ? -1.21 : -.87).translate(0, .30, .01);
  const m = new THREE.Group();
  m.add(mesh(merge([stalk, head]), plainMat));
  return m;
}
import { keep } from './memory.js';
// A little iron stove that Gran drags outside to watch the sea by, a bench, and three bowls
export { stove, bench, SEAT } from './supper.js';
import { bowlMesh } from './supper.js';
let nB = 0; export function bowl(g, a) { // It sits in her two hands: palms under the curve of it, fingers wrapped round the front, thumbs up the side
  const o = bowlMesh(nB++); g.add(o); const P = a.p, up = V(), Q = { t: 9, lap: 0, lk: 0, set: null }, w = v => v.applyQuaternion(o.quaternion), kid = P.who === 'tansy', gran = a === g.gran;
  o.scale.setScalar(kid ? .88 : .96);
  const lip = V(), rim = V();
  const c = () => {
    const u = Q.sip = smooth(0, .84, Q.t) * smooth(2.8, 1.9, Q.t);
    const p = P.J.chest.localToWorld(V(0, -.004, kid ? -.326 : gran ? -.314 : -.288));
    o.rotation.set(.21 * smooth(.35, 1, u), P.root.rotation.y, 0, 'YXZ');
    if (u > 0) {
      // Bring the near lip of the bowl to the lower lip of the moving face.
      P.headM.localToWorld(lip.set(0, -.59, -.955));
      p.lerp(lip.sub(w(rim.set(0, .092, .112).multiplyScalar(o.scale.x))), u);
    }
    if (Q.lk > .001) p.lerp(P.J.hips.localToWorld(V(-.07, .126, -.259)), Q.lk);
    if (Q.set) p.lerp(Q.set.p, Q.set.k).add(up.set(0, Math.sin(Q.set.k * Math.PI) * .07, 0));
    return p;
  };
  // Keep the shawl, its tassels and the yellow cape on the near side of
  // the bowl, including the part of the sip where the rim tilts.
  const toDish = new THREE.Matrix4(), fromDish = new THREE.Matrix4(), pt = V();
  const clearDish = net => {
    o.updateWorldMatrix(true, false);
    toDish.copy(o.matrixWorld).invert().multiply(P.g.matrixWorld);
    fromDish.copy(toDish).invert();
    for (let i = net.NA * 2; i < net.N; i++) {
      const j = i * 3;
      pt.fromArray(net.P, j).applyMatrix4(toDish);
      if (Math.abs(pt.x) > .137 || pt.z > .14 || pt.z < -.15 || pt.y < -.04) continue;
      const fringe = gran && i >= net.N - net.NA;
      const top = fringe ? .165 : .11;
      if (pt.y > top + .02) continue;
      const radius = .128 + (fringe ? .009 : 0);
      const back = Math.sqrt(Math.max(0, radius * radius - pt.x * pt.x));
      const margin = Math.min(1, smooth(-.04, .025, pt.y), smooth(top + .02, top, pt.y));
      if (!back || pt.z >= back || !margin) continue;
      pt.z += (back - pt.z) * margin;
      pt.applyMatrix4(fromDish);
      pt.toArray(net.P, j);
      for (let k = j; k < j + 3; k++) net.Of[k] = net.P[k] - net.S[k];
    }
  };
  // The two hands need the same bowl transform in the same update. If it
  // moved after their IK pass they would trail it on the way to the mouth.
  let seen = -Infinity;
  const placeDish = () => {
    if (seen === P.t || Q.set?.done) return;
    const dt = P.t - seen;
    seen = P.t;
    o.position.lerp(c(), 1 - Math.exp(-dt * (Q.set ? 30 : 14)));
  };
  const hold = (k, s) => {
    const pad = V(), normal = V(), fingers = V();
    let turn = 0;
    const h = P.reach(k, () => {
      placeDish();
      const roll = smooth(.4, 1, Q.sip);
      // Follow the curve up to the near lip as the other hand lets go.
      const b = Q.set;
      if (b?.h !== k) return o.localToWorld(pad.set(s * (kid ? .073 : .080), .065 - .027 * roll, kid ? .076 - .030 * roll : .068));
      turn = smooth(.06, .9, b.k);
      const angle = lerp(kid ? .766 : .866, -.20, turn), r = lerp(.105, .115, turn);
      const away = smooth(1, 1.38, b.t);
      return o.localToWorld(pad.set(s * (r * Math.sin(angle) - .105 * away),
        .065 + .014 * turn + .108 * away, r * Math.cos(angle)));
    }, { rate: 8, up: -.9, n: () => w(normal.set(s * (.62 - .82 * turn), -.48 + .32 * turn, .65 + .33 * turn)),
      f: () => w(fingers.set(s * (.8 + .2 * turn), .08, -.87 + 1.07 * turn)) });
    h.cloth = clearDish;
    P.hw[k] = 1;
  };
  // Discard any elbow correction left over from the previous gesture.
  P.limbs.fresh = true;
  hold('L', -1); hold('R', 1);
  o.position.copy(c());
  const f = g.each(dt => {
    Q.t += dt; Q.lk = damp(Q.lk, Q.lap, 4, dt);
    if (!Q.set) return;
    const b = Q.set;
    b.t += dt;
    b.k = smooth(.06, .9, b.t);
    const lean = smooth(0, .78, b.t) * smooth(1.6, .98, b.t);
    b.over.sz = (b.h === 'L' ? .5 : -.5) * lean;
    b.over.sx = .09 + .13 * lean;
    if (b.t >= 1 && !b.done) {
      b.done = true;
      o.position.copy(b.p);
      if (!g.skipping) g.audio.s('pat', { v: .3 });
    }
    // Keep the dish's cloth constraint on the bench until the cut. A zero
    // weight frees the arm while the coat settles past the stationary rim.
    b.grip.w = 1 - smooth(1.18, 1.58, b.t);
    if (b.t >= 1.6) { a.st.over = b.prev; g.off(f); }
  });
  return { o, sip: () => { Q.t = 0; }, // up to her mouth and down again
    lap: k => { Q.lap = 1; P.letGo(k === 'L' ? 'R' : 'L'); }, // down on her knee, in one hand
    set: (p, k) => {
      if (Q.set) return;
      P.letGo(k === 'L' ? 'R' : 'L');
      const grip = P.hands[k], prev = a.st.over;
      grip.rate = 20;
      a.st.over = { ...prev };
      Q.set = { p: p.clone(), h: k, grip, t: 0, k: 0, over: a.st.over, prev };
    },
    off: () => {
      if (Q.set && a.st.over === Q.set.over) a.st.over = Q.set.prev;
      g.off(f); P.clearReach(); g.drop(o);
    } }; }
// The bowl and Juniper's sleeve are both full-weight hand targets.
// Trace an arc between them, turning the palm down before it lands.
export function reassureJuniper(gran, juni) {
  const start = gran.t, from = gran.palm('R'), J = juni.J;
  const grip = gran.J.handR.getWorldQuaternion(new THREE.Quaternion());
  const turn = new THREE.Quaternion(), frame = new THREE.Matrix4();
  const target = V(), axis = V(), across = V(), normal = V(), fingers = V(), side = V();
  gran.reach('R', () => {
    const t = smooth(0, .84, gran.t - start);
    J.foreL.getWorldPosition(target);
    J.handL.getWorldPosition(axis).sub(target).normalize();
    normal.set(0, 1, 0).addScaledVector(axis, -axis.y).normalize();
    across.crossVectors(normal, axis);
    if (across.dot(side.subVectors(target, gran.root.position)) < 0) across.negate();
    // Roll the palm a little toward Gran, so her fingertips curl over
    // the top of the sleeve instead of cutting through its far side.
    normal.addScaledVector(across, -.23).normalize();
    across.addScaledVector(normal, -across.dot(normal)).normalize();
    fingers.copy(across).addScaledVector(axis, .25).normalize().negate();
    frame.makeBasis(normal, fingers, side.crossVectors(normal, fingers));
    turn.setFromRotationMatrix(frame).slerp(grip, 1 - t);
    // A single reassuring stroke along the sleeve, then settle. Continue
    // following the forearm while Juniper shifts her weight on the bench.
    const elapsed = gran.t - start;
    const stroke = smooth(.94, 1.58, elapsed) * smooth(2.37, 1.58, elapsed);
    // The puffed coat is wider than the arm. Follow the outside of
    // the wool just above the turned cuff, in Juniper's model scale.
    J.foreL.localToWorld(target.set(0, -.055 - .013 * stroke, 0)).addScaledVector(normal, (.0678 + .002 * stroke) * juni.s);
    target.lerp(from, 1 - t);
    // As the grip fades, clear the roll before the elbow folds back
    // to the lap. A direct blend takes a shortcut through the sleeve.
    const release = 1 - gran.hw.R;
    target.y += .086 * 4 * t * (1 - t) + .30 * release * (1 - .45 * release);
    normal.set(1, 0, 0).applyQuaternion(turn);
    fingers.set(0, -1, 0).applyQuaternion(turn);
    return target;
  }, { n: normal, f: fingers, up: -.9, back: 3 });
}

// "Can we just sit for a bit?" And there is a button for everything but that
export async function cheer(g, Y) {
  const { pl, juni } = g, seat = V(1.15, Y - .18, 6.74), front = V(1.15, 12, 8.55), J = juni.p, P = pl.p; juni.auto = null; juni.goal = null; const smile = (k = 1) => J.setFace(k ? 'mask' : 'low');
  const jc = (d = 8, a = 1) => g.shot(V(seat.x + .62 * a, seat.y + .71, seat.z + 1.75), V(seat.x, seat.y + .62, seat.z), V(seat.x + .5 * a, seat.y + .70, seat.z + 1.5), V(seat.x, seat.y + .62, seat.z), d, ease.io, 40, 36); g.goal('');
  await g.scene_(async () => {
    // Start seated at the cut. A leftover standing foot target swings
    // her knee up through the sleeve before the first line.
    J.ik = 0;
    J.limbs.fresh = true;
    juni.held = true; juni.pose = 'sit'; juni.st = { flat: false, seat: .20 };
    juni.pos.copy(seat); juni.yaw = Math.PI; J.root.rotation.set(0, Math.PI, 0); smile(0); const a = V(1.45, Y, 4.6); pl.put(a.x, Y, a.z, Math.PI); pl.pos.y = Y + .02; pl.yaw = pl.yawT = Math.PI; P.setFace('joy');
    g.shot(V(-2.3, 13.0, 10.9), V(.9, 13.05, 6.4), V(-1.5, 12.85, 10.3), V(1.0, 12.95, 6.8), 6, ease.io, 48, 42);
    await g.wait(.9);
    pl.st = { plane: true }; pl.to(V(2.5, 12, 8.9), 4.4); await g.wait(1.5); pl.st = {}; await g.say('Juniper', 'Can we just sit for a bit?', 'soft'); pl.face(seat); P.setFace('wow'); P.play('hop', { any: true }); await g.say('Tansy', 'SIT? We’ve only just GOT here!', 'joy'); smile(); jc(5); await g.wait(.7); await g.say('Juniper', '…No. You’re right.', 'mask');
    pl.to(front, 2.4); await g.wait(.6); g.shot(V(seat.x - .55, Y + 1.02, seat.z - .75), V(front.x, 12.86, front.z), V(seat.x - .5, Y + 1.0, seat.z - .6), V(front.x, 12.86, front.z), 6, ease.io, 42, 38); pl.face(seat); await g.wait(.6); P.gaze = J.J.head.getWorldPosition(V()); P.setFace('worry'); await g.wait(.9); await g.say('Tansy', 'You need CHEERING UP.', 'brave');
  }, 'front-step');
  P.gaze = null; g.cam.behind(0, .16); const why = 'She’s gone quiet, and you know just what to do'; let n = 0; const task = (q, at) => g.goal('Cheer Juniper up', `${n} of 3 · ${q}`, at, why); juni.held = true;
  const fc = V(seat.x, seat.y + .65, seat.z); task('pull a silly face', fc); await g.press_('Pull a silly face', V(1.15, 12, 7.9), 2.3);
  await g.scene_(async () => {
    pl.put(front.x, null, front.z - .25, 0); pl.yaw = pl.yawT = 0; J.gaze = P.J.head.getWorldPosition(V()); P.play('face', { any: true, d: 3.6 }); P.setFace('silly'); g.shot(V(seat.x + .12, Y + .74, seat.z + .32), V(front.x, 12.92, front.z - .25), V(seat.x + .05, Y + .72, seat.z + .60), V(front.x, 12.92, front.z - .25), 3.4, ease.io, 44, 38); for (let i = 0; i < 6; i++) g.later(.45 + i * .42, () => g.audio.s('boing', { n: i })); await g.wait(3.3); jc(7); smile(); await g.wait(.9); await g.say('Juniper', 'Very good.', 'mask'); P.setFace('joy'); g.spark.to(.86, 2); pl.yawT = yawTo(pl.pos, V(4.3, 0, 9.4)); J.gaze = null; await g.wait(.6); smile(0); await g.wait(1.5);
  }, 'silly-face');
  n = 1;
  const fl = flower(), size = 1.04, fp = g.at(4.25, 9.35), top = V(fp.x, fp.y + .30, fp.z);
  fl.name = 'daisy';
  fl.position.copy(fp);
  fl.scale.setScalar(size);
  g.add(fl);
  const gl = g.each(() => { if (Math.random() < .07) g.fx.add(top.clone().add(V((Math.random() - .5) * .3, Math.random() * .3, (Math.random() - .5) * .3)), V(0, .2, 0), 1.2, .03, [1.8, 1.4, .9, 1], 0, .2); });
  g.cam.behind(yawTo(pl.pos, fp), .2);
  task('pick her a flower', top);
  await g.press_('Pick a flower', top, 1.7, { ry: 3 });
  g.off(gl);
  const finishPickup = await g.pickUp(fl, top.clone().setY(fp.y + .1));
  // Stop the pickup's wrist animation. A direct jump skips the pickup and
  // hides the prop, so establish the same world-space grip in both paths.
  finishPickup();
  g.scene.add(fl);
  fl.scale.setScalar(size);
  fl.visible = true;
  P.setFace('happy');
  const right = () => V(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
  const carry = P.reach('R', () => P.J.chest.localToWorld(V(.14, -.015, -.19)), {
    n: right, f: () => fwd(pl.yaw).setY(.3), curl: 1
  });
  const base = V(.007, .070, 0), upper = V(.012, .165, 0);
  const grip = (person, side, out) => {
    const q = person.o.HR / .13 * 1.04;
    return person.J['hand' + side].localToWorld(out.set((side === 'R' ? -.022 : .022) * q, -.045 * q, 0));
  };
  const offset = V(), pin = (point, local) => fl.position.copy(point).sub(offset.copy(local).multiplyScalar(fl.scale.x).applyQuaternion(fl.quaternion));
  const held = V();
  const hold = g.each(() => {
    fl.rotation.set(-.14, pl.yaw, -.08, 'YXZ');
    pin(grip(P, 'R', held), base);
  });
  task('give it to her', fc);
  await g.press_('Give it to Juniper', V(1.15, 12, 7.9), 2.3);
  await g.scene_(async () => {
    g.off(hold);
    pl.put(seat.x, null, 7.34, 0);
    pl.yawT = 0;
    P.setFace('joy');
    smile(0);
    // The camera is on the same side as Tansy's right and Juniper's left.
    const view = () => g.shot(V(2.56, Y + .60, 7.21), V(1.16, Y + .40, 7.04),
      V(2.48, Y + .55, 7.14), V(1.16, Y + .40, 7.04), 6, ease.io, 42, 40);
    view();
    const low = V(1.32, Y + .23, 7.155), offer = V(1.30, Y + .30, 7.065);
    const take = offer.clone().addScaledVector(upper.clone().sub(base), fl.scale.x);
    const admire = V(1.33, Y + .29, 7.008);
    const start = V(1.35, Y + .14, 6.96), pocket = V();
    const target = low.clone(), receive = start.clone(), a = V(), b = V(), stem = V();
    Object.assign(carry, { p: target, n: V(1, 0, 0), f: V(0, .18, -1) });
    P.hw.R = 1;
    const fingers = V(0, .25, 1);
    let t = 0, tuck = 0, taking = null;
    const look = V(offer.x, offer.y + .26, offer.z);
    J.gaze = P.gaze = look;
    const move = g.each(dt => {
      t += dt;
      const lift = smooth(.18, 1.04, t), close = smooth(1.65, 1.96, t);
      const transfer = smooth(1.94, 2.18, t), release = smooth(2.19, 2.48, t);
      const withdraw = smooth(2.48, 3.08, t), draw = smooth(2.68, 3.42, t);
      target.lerpVectors(low, offer, lift).lerp(low, withdraw);
      carry.curl = 1 - release;
      // Lift clear of Tansy's knuckles before reaching over her hand.
      receive.lerpVectors(start, take, smooth(1.10, 1.65, t));
      receive.z = lerp(start.z, take.z, smooth(1.48, 1.84, t));
      receive.lerp(admire, draw);
      if (tuck) tuck += dt;
      const turn = smooth(.06, .83, tuck), slip = smooth(.67, 1.67, tuck);
      if (tuck) {
        // Her left hand finds the opening just under the strap. Keep the
        // stem above her knee until she has turned it toward the lining.
        J.J.chest.localToWorld(pocket.set(-.112, .118 - .134 * slip, -.126 - .04 * (1 - slip)));
        receive.lerp(pocket, turn);
        receive.x += .035 * Math.sin(Math.PI * turn);
        fingers.set(-.7 * turn, .25 + .30 * turn - .68 * slip, 1 - .68 * turn);
        taking.n.set(1 - .48 * turn, 0, .85 * turn);
      }
      if (taking) taking.curl = close * (1 - .86 * smooth(1.40, 1.78, tuck));
      fl.rotation.set(-.40 * (1 - lift) + .18 * draw + .40 * turn, .58 * turn, -.14 * (1 - lift) - .18 * draw + .12 * turn, 'ZXY');
      // Both palms hold separate points on one stem during the exchange.
      // Move the pivot only while both hands are still closed.
      grip(P, 'R', a);
      grip(J, 'L', b);
      pin(a.lerp(b, transfer), stem.lerpVectors(base, upper, transfer));
      look.set(0, .31, .01).multiplyScalar(fl.scale.x).applyQuaternion(fl.quaternion).add(fl.position);
    });
    await g.wait(1.02);
    g.shot(V(2.17, Y + .50, 7.16), V(1.30, Y + .415, 7.065), V(2.10, Y + .49, 7.12), V(1.30, Y + .415, 7.065), 2.4, ease.io, 39, 38);
    g.cam.shot.low = true;
    taking = J.reach('L', receive, { rate: 10, n: V(1, 0, 0), f: fingers, curl: 0 });
    await g.wait(1.05);
    smile();
    keep(g, 'flower', [[P.root, 'tansy'], [J.root, 'juniper'], [fl, 'flower', { k: 12 }]], { at: V(seat.x, 12.2, 7.04) });
    await g.wait(.94);
    P.letGo('R');
    view();
    P.gaze = null;
    await g.wait(.65);
    J.gaze = null;
    await g.say('Juniper', 'It’s lovely. Thank you.', 'mask');
    await g.wait(.5);
    P.play('nod', { any: true });
    await g.say('Tansy', 'One more. This one ALWAYS works.', 'joy');
    smile(0);
    g.spark.to(.84, 2);
    pl.to(V(1.2, 12, 9.7), 3.2);
    await g.wait(.55);
    // Once Tansy turns away, Juniper keeps the daisy. In the valley
    // she draws it from the same side of her coat, a little the worse for wear.
    J.gaze = look;
    tuck = .001;
    g.shot(V(1.48, Y + .47, 8.15), V(1.22, Y + .30, 6.86), V(1.63, Y + .41, 8.03), V(1.22, Y + .26, 6.86), 1.7, ease.io, 40, 39);
    g.cam.shot.low = true;
    await g.wait(1.38);
    // Follow her eyes as the flower slips below frame, then ease out
    // again to her palm resting over the pocket.
    g.shot(V(1.52, Y + .52, 7.51), V(1.15, Y + .49, 6.77), V(1.65, Y + .48, 7.82), V(1.18, Y + .26, 6.8), 1.23, ease.io, 30, 39);
    fl.visible = false;
    await g.wait(.41);
    g.off(move);
    J.gaze = pocket;
    await g.wait(1.06);
    J.letGo('L');
    J.gaze = null;
    await g.wait(.7);
    if (g.skipping) { P.clearReach(); J.clearReach(); }
  }, 'flower');
  n = 2; const spot = V(1.2, 12, 9.75); g.cam.behind(Math.PI, .2); task('do the twirly dance', spot.clone().setY(12.9)); pl.put(1.3, null, 8.3, Math.PI); await g.press_('Do the twirly dance', spot, 1.6);
  await g.scene_(async () => {
    // Place the hands over her knees first. The standing clap crosses the
    // wrists in this seated pose, making the sleeve solver push them apart.
    const hands = [['L', 1], ['R', -1]].map(([side, sign]) => J.reach(side,
      V(), { n: V(sign, 0, 0), f: V(), rate: 5, back: 5, curl: .04 }));
    const poseHands = (lift, close) => {
      for (const { p, n, f } of hands) {
        const sign = n.x;
        p.set(seat.x + sign * (.094 + .013 * lift - .079 * close),
          seat.y + .259 + .168 * lift + sign * .004, seat.z + .295 - .017 * lift + .011 * close + sign * .004);
        n.set(sign, .68 - .41 * lift, .18 * lift);
        f.set(-sign * .3, .95 * lift - .15, .90 - .53 * lift);
      }
    };
    poseHands(0, 0);
    const o = V(1.2, 12, 9.5); pl.put(o.x, null, o.z, 0); pl.yaw = pl.yawT = 0; P.setFace('joy'); g.shot(V(seat.x + 1.7, Y + 1.12, seat.z - 1.0), V(o.x, 12.62, o.z), V(seat.x + 1.35, Y + 1.0, seat.z - .8), V(o.x, 12.62, o.z), 7, ease.io, 46, 42); const T = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 7]; T.forEach((q, i) => g.later(i * .36, () => g.audio.ring('pizz', g.audio.m.tone(q, 66), .6))); P.play('twirl', { any: true }); await g.wait(1.35); P.play('clap', { any: true, d: .9 }); await g.wait(.7); pl.st = { bal: true }; P.play('hop', { any: true }); await g.wait(.7); pl.st = {}; P.play('twirl', { any: true }); g.fx.burst(V(o.x, 12.3, o.z), 24, [1.4, 1.1, .8], 2.4, .05); await g.wait(1.2);
    // …and one twirl too many
    P.play('stagger', { any: true }); await g.wait(.8); g.audio.s('land'); g.fx.dust(pl.pos, 6); g.cam.shake = .06; pl.held = true; pl.pose = 'sit'; pl.st = { flat: true }; P.setFace('wow'); await g.wait(.9); P.setFace('laugh'); g.shot(V(seat.x - .75, seat.y + .72, seat.z + 1.9), V(seat.x, seat.y + .62, seat.z), V(seat.x - .6, seat.y + .70, seat.z + 1.6), V(seat.x, seat.y + .62, seat.z), 5, ease.io, 40, 36); smile();
    // Two small claps in time with the pats. Tilt the fingertips together
    // and keep the wrists apart so the cuffs never have to switch sides.
    let time = 0, previous = 0;
    const strike = beat => smooth(beat - .21, beat, time) - smooth(beat + .02, beat + .20, time);
    const clap = g.each(dt => {
      // This callback runs after the arms have reached the previous targets.
      if ((previous < .85 && time >= .85) || (previous < 1.25 && time >= 1.25)) g.audio.s('pat');
      previous = time;
      time += dt;
      const lift = smooth(.02, .71, time) * (1 - smooth(1.42, 2.19, time));
      poseHands(lift, strike(.85) + strike(1.25));
    });
    await g.wait(1.5);
    await g.say('Juniper', 'Bravo.', 'mask');
    g.shot(V(o.x - .7, 12.62, o.z - 1.9), V(o.x, 12.55, o.z), V(o.x - .6, 12.6, o.z - 1.6), V(o.x, 12.55, o.z), 7, ease.io, 40, 36); P.setFace('happy'); P.gaze = V(seat.x, seat.y + .65, seat.z); await g.wait(.6);
    g.off(clap);
    poseHands(0, 0);
    await g.say('Tansy', 'Did it work?', 'happy'); jc(6, -1); await g.wait(.4); await g.say('Juniper', 'It worked.', 'mask'); g.spark.to(.80, 3); await g.wait(1.3); g.shot(V(o.x - .55, 12.62, o.z - 1.55), V(o.x, 12.56, o.z), V(o.x - .5, 12.6, o.z - 1.4), V(o.x, 12.56, o.z), 6, ease.io, 38, 34);
    if (g.skipping) J.clearReach();
    else J.letGo();
    P.setFace('worry');
    await g.wait(1.08);
    g.shot(g.gfx.cam.position.clone(), V(o.x, 12.56, o.z), V(o.x - .66, 13.02, o.z - 2.1), V(o.x, 12.84, o.z), 1.15, ease.io, 36, 40);
    await riseFromTwirl(g, pl);
    await g.say('Tansy', 'I’ll find something BETTER. You wait there!', 'brave'); smile(0); P.gaze = null;
  }, 'twirl');
  g.cam.behind(0, .2);
}
