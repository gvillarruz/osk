// Verify action targets on the actual rigs without loading a chapter.
import { Group, PerspectiveCamera } from 'three';
import { Cam } from '../src/player.js';
import { catchRaindrop } from '../src/elements.js';
import { Person } from '../src/people.js';
import { V } from '../src/util.js';
import { cupDaisy, lastDaisy, SPOT, TREE } from '../src/barren.js';
import { catchSunlight, lookAtSunrise, lakeProgress, sunriseWave } from '../src/daybreak.js';

// Gran is on the headland while the sisters are still on the distant hill.
// Only subjects inside the composition should incur a terrain query.
function checkFraming() {
  const actor = (x, z) => {
    const headM = new Group();
    headM.position.set(x, 0, z);
    return { p: { root: headM, headM, o: { HR: .13 }, s: 1 } };
  };
  for (const aspect of [16 / 9, 9 / 16]) {
    const rays = [], camera = new PerspectiveCamera(42, aspect, .1, 600);
    const cam = new Cam({
      gfx: { cam: camera }, pl: actor(250, -45), juni: actor(0, 300), gran: actor(0, -4),
      phys: { ray(origin, direction, length) { rays.push(length); return length; } }
    });
    cam.shot = {};
    cam.frame(.05);
    if (rays.length !== 1 || rays[0] !== 4) throw Error('Offscreen occlusion query or missing subject');
    cam.shot.low = 1;
    cam.frame(.05);
    if (rays.length !== 1) throw Error('Reframed a fixed composition');
  }
  return { name: 'Daybreak framing', frames: 4 };
}

function checkSunrise() {
  let frames = 0;
  for (const dt of [1 / 60, 1 / 24, .05]) {
    const B = { life: 2.1 }, wave = sunriseWave(B);
    // Cut early, then stay on a line past the end of its camera move.
    for (const [end, duration, hold] of [[5.6, 5.3, 5.1], [8.9, 5.8, 5.8],
      [12.55, 5.4, 6.6], [12.92, 5.4, 5.4], [14.05, 6.6, 12], [15.56, 10.2, 10.2]]) {
      wave.advance(end, duration);
      for (let t = 0; t < hold; t += dt) {
        const previous = B.life;
        wave.update(dt);
        if (!(B.life >= previous && B.life - previous < dt)) throw Error('Daybreak jumped at ' + end);
        frames++;
      }
    }
    let last = 0;
    for (let t = dt; t < 6.6; t += dt) {
      const u = lakeProgress(t);
      if (!(u > last && u <= 1 && u - last < .22 * dt)) throw Error('Lake tracking stalled or jumped');
      last = u;
    }
    if (lakeProgress(6.6) !== 1) throw Error('Lake tracking fell short');
  }
  return { name: 'Sunrise continuity', frames };
}

function checkRainCatch() {
  const actor = new Person('tansy'), state = { pose: 'idle', scene: true, held: true };
  let frames = 0, peak = 0;
  for (const hz of [20, 30, 60]) {
    actor.clearReach();
    const dt = 1 / hz;
    for (let i = 0; i < hz; i++) actor.update(dt, state);
    const last = actor.palm('R');
    catchRaindrop(actor, V(0, 0, -1), V(1, 0, 0));
    for (let i = 0; i < hz * 3; i++) {
      if (i === Math.floor(2.16 * hz)) actor.letGo('R');
      actor.update(dt, state);
      const hand = actor.palm('R');
      peak = Math.max(peak, last.distanceTo(hand) * hz);
      if (i === Math.round(1.1 * hz)) {
        const back = V(1, 0, 0).transformDirection(actor.J.handR.matrixWorld);
        if (!(back.y < -.97 && hand.y > .72 && hand.x > .12 && hand.z < -.22)) {
          throw Error('Rain missed the open palm at ' + hz + ' Hz');
        }
      }
      if (Math.max(...Object.values(actor.limbs.clipDepth())) > .003) throw Error('Arm clipped during rain catch');
      last.copy(hand);
      frames++;
    }
  }
  if (!(peak < 1.5)) throw Error('Hand jumped during rain catch: ' + peak);
  return { name: 'Rain on the lighthouse landing', frames, peak };
}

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
  return [checkFraming(), checkRainCatch(), checkSunrise(), daisy, { name: 'Catch and release', frames: 225, gap, wrist, clip, motion }, gasp, { name: 'Petal landing', frames: 60 }];
}
