// Verify action targets on the actual rigs without loading a chapter.
import { Group } from 'three';
import { Person } from '../src/people.js';
import { V } from '../src/util.js';
import { cupDaisy, lastDaisy, SPOT, TREE } from '../src/barren.js';
import { catchSunlight, lookAtSunrise } from '../src/daybreak.js';

export async function testValley() {
  const P = new Person('tansy'), dt = 1 / 30;
  P.t = 0; P.ph = 0; P.sT = 120; P.blinkT = 120;
  const n = V(SPOT[0] - TREE[0], 0, SPOT[1] - TREE[1]).normalize(), w = V(-n.z, 0, n.x);
  // The kneeling shot is on a slope rising by about 67 mm at her knees.
  const g = { at: (x, z) => V(x, 0, z), add() {}, t: 0 };
  const flower = lastDaisy(g), face = () => flower.face();
  flower.open = .8; flower.sad = .10;
  P.root.position.copy(flower.o.position).addScaledVector(n, .11).addScaledVector(w, .36).setY(.067);
  P.root.rotation.y = Math.atan2(w.x, w.z);
  P.look = face();
  cupDaisy(P, face, n, w, g);
  const kneel = { held: true, pose: 'kneel', add: { sx: .51, nx: -.14 } };
  let gap = 0, wrist = 0, clip = 0;
  const check = side => {
    const J = P.J, H = J['hand' + side], forearm = H.getWorldPosition(V()).sub(J['fore' + side].getWorldPosition(V()));
    const fingers = V(0, -1, 0).transformDirection(H.matrixWorld);
    wrist = Math.max(wrist, fingers.angleTo(forearm) * 180 / Math.PI);
    gap = Math.max(gap, P.hands[side].gap);
    clip = Math.max(clip, ...Object.values(P.limbs.clipDepth()));
  };
  for (let i = 0; i < 210; i++) {
    g.t += dt; flower.update(); P.look = face(); P.update(dt, kneel);
    for (const k of ['L', 'R']) {
      check(k);
      const offset = P.palm(k).sub(face());
      if (i > 45 && !(offset.dot(w) > .075 && offset.dot(n) * (k === 'R' ? 1 : -1) > .085))
        throw Error('Hand crosses the daisy at ' + i);
    }
  }
  if (!(gap < .015 && wrist < 55 && clip < .006)) throw Error('Daisy reach ' + [gap, wrist, clip]);
  const daisy = { name: 'Cup the flower', frames: 210, gap, wrist, clip };
  const D = V(.45, 0, -.893).normalize(), R = V(-D.z, 0, D.x);
  P.clearReach(); P.root.rotation.y = Math.atan2(-D.x, -D.z); P.look = null;
  const seat = { held: true, pose: 'sit', flat: true, restKnees: true };
  for (let i = 0; i < 45; i++) P.update(dt, seat);
  const hand = P.palm('R'), elbow = P.J.foreR.getWorldPosition(V()), release = catchSunlight(g, P, D, R);
  let motion = 0;
  gap = wrist = clip = 0;
  for (let i = 0; i < 180; i++) {
    g.t += dt;
    if (i === 102) release();
    if (i === 155) P.letGo();
    P.update(dt, seat);
    if (P.hands.R) { check('R'); check('L'); }
    motion = Math.max(motion, hand.distanceTo(P.palm('R')), elbow.distanceTo(P.J.foreR.getWorldPosition(V())));
    P.palm('R', hand); P.J.foreR.getWorldPosition(elbow);
    if (i >= 15 && i <= 128) {
      const { P: cloth, N, NA, L } = P.limbs.net;
      for (const side of ['L', 'R']) {
        const wrist = L.M['hand' + side].elements;
        for (let j = 6 * NA; j < N * 3; j += 3) {
          if (Math.abs(cloth[j] - wrist[12]) < .04 && cloth[j + 2] < wrist[14] + .012)
            throw Error('Cape over hand ' + side + ' at ' + i);
        }
      }
    }
    if (i === 72 && V(-1, 0, 0).transformDirection(P.J.handR.matrixWorld).y < .9) throw Error('Light misses open palm');
  }
  if (!(gap < .012 && wrist < 80 && clip < .006 && motion < .017)) throw Error('Catching light ' + [gap, wrist, clip, motion]);
  // The quick dialogue path ends the gasp just as she resumes her knee
  // hold. Measure upstream of the screen projection, as in collision review.
  const gasp = { name: 'Seated gasp', frames: 0, motion: 0, clip: 0, gap: 0 };
  for (const fps of [20, 60]) {
    const arms = ['L', 'R'].map(side => P.limbs.arm[side]);
    const previous = arms.map(arm => arm.W.clone().sub(arm.a));
    const settle = lookAtSunrise(g, P);
    for (let i = 0; i < 3 * fps; i++) {
      g.t += 1 / fps;
      if (i === 2.5 * fps) settle();
      P.update(1 / fps, seat);
      gasp.frames++;
      arms.forEach((arm, j) => {
        const w = arm.W.clone().sub(arm.a);
        gasp.motion = Math.max(gasp.motion, w.distanceTo(previous[j]) * P.s);
        previous[j].copy(w);
      });
      gasp.clip = Math.max(gasp.clip, ...Object.values(P.limbs.clipDepth()));
      gasp.gap = Math.max(gasp.gap, P.hands.L?.gap || 0, P.hands.R?.gap || 0);
    }
  }
  if (!(gasp.motion < .033 && gasp.clip < .002 && gasp.gap < .012)) throw Error(JSON.stringify(gasp));
  const updates = new Set(), scene = new Group();
  g.scene = scene; g.scope = { o: [] };
  g.at = (x, z) => V(x, .14 * (x - SPOT[0]) - .21 * (z - SPOT[1]), z);
  g.each = f => { updates.add(f); return f; }; g.off = f => updates.delete(f);
  scene.add(flower.o);
  for (const i of [0, 5, 10]) { flower.shed(i); flower.shed(i); }
  if (updates.size !== 3) throw Error('Repeated petal');
  for (let i = 0; i < 60; i++) for (const step of updates) step(dt);
  if (updates.size) throw Error('Petals did not settle');
  for (const m of g.scope.o) {
    const geom = m.geometry.attributes.position;
    for (let i = 0; i < geom.count; i++) {
      const v = m.localToWorld(V().fromBufferAttribute(geom, i));
      const dy = v.y - g.at(v.x, v.z).y;
      if (!(dy > -.003 && dy < .021)) throw Error('Petal off slope ' + dy);
    }
  }
  return [daisy, { name: 'Catch and release', frames: 225, gap, wrist, clip, motion }, gasp, { name: 'Petal landing', frames: 60 }];
}
