import { Texture } from 'three';
import { tex } from '../src/gfx.js';
import { Osk } from '../src/osk.js';
import { Person } from '../src/people.js';
import { V } from '../src/util.js';
import { confide } from '../src/secret.js';
import { joinHands } from '../src/rainHands.js';

function actor(who) {
  const p = new Person(who);
  p.blinkT = p.sT = 100;
  p.root.visible = true;
  return { p, pos: p.root.position };
}

function hollow(dt, yaw, osk) {
  const pl = actor('tansy'), P = pl.p;
  osk.root.rotation.y = yaw;
  osk.root.visible = true;
  const g = { pl, osk, oskA: { pos: osk.root.position, yaw }, at: (x, z) => V(x, 0, z),
    t: 0, dtNow: dt, gfx: { cam: { aspect: 1.6 } }, shot() {} };
  const scene = confide(g), previous = V(), elbow = V();
  P.root.rotation.y = pl.yaw;
  let frames = 0, gap = 0, speed = 0, bend = 0, overlap = 0;
  for (; g.t < 5.1; g.t += dt) {
    if (g.t >= 1 && g.t < 1 + dt) scene.close();
    if (g.t >= 3 && !P.hands.L) scene.touch();
    P.look = P.gaze();
    P.update(dt, { pose: pl.pose, held: true, ...pl.st });
    const hand = P.palm('L'), joint = P.J.foreL.getWorldPosition(V());
    if (g.t > 2.9) {
      speed = Math.max(speed, previous.distanceTo(hand) / dt);
      bend = Math.max(bend, elbow.distanceTo(joint) / dt);
      for (const depth of Object.values(P.limbs.clipDepth())) overlap = Math.max(overlap, depth * P.s);
    }
    if (g.t > 3.85) gap = Math.max(gap, osk.nose.worldToLocal(hand.clone()).distanceTo(V(.190, .018, -.077)));
    previous.copy(hand);
    elbow.copy(joint);
    frames++;
  }
  scene.end();
  const result = { scene: 26, frames, gap, speed, bend, overlap };
  if (g.oskScript || pl.held || P.hands.L || P.gaze || !(gap < .003 && speed < 1 && bend < 1 && overlap < .003)) {
    throw Error(JSON.stringify(result));
  }
  return result;
}

function dance(dt, after) {
  const pl = actor('tansy'), juni = actor('juniper'), g = { pl, juni, t: 0 };
  const at = (f, r, h) => V(r, h, -f);
  pl.pos.copy(at(.05, after ? -.34 : -.334, 0));
  juni.pos.copy(at(after ? 0 : -.022, after ? .30 : .313, 0));
  pl.p.root.rotation.y = -Math.atan(.9);
  juni.p.root.rotation.y = Math.atan(after ? .8 : .7);
  joinHands(g, at, V(0, 0, -1), V(1, 0, 0));
  let frames = 0, gap = 0, separation = 0, overlap = 0;
  for (; g.t < 4; g.t += dt) {
    for (const { p } of [pl, juni]) {
      p.update(dt, { pose: 'idle', held: true });
      for (const depth of Object.values(p.limbs.clipDepth())) overlap = Math.max(overlap, depth * p.s);
    }
    if (g.t > 1) {
      gap = Math.max(gap, pl.p.hands.R.gap, juni.p.hands.L.gap);
      separation = Math.max(separation, pl.p.palm('R').distanceTo(juni.p.palm('L')));
    }
    frames++;
  }
  const result = { scene: 30, after, frames, gap, separation, overlap };
  if (!(gap < .003 && separation < .028 && overlap < .003)) throw Error(JSON.stringify(result));
  return result;
}

export function testContacts() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const osk = new Osk();
    return [20, 30, 60].flatMap(fps => [
      hollow(1 / fps, fps * .08, osk), dance(1 / fps, false), dance(1 / fps, true)
    ]);
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
