import { Texture } from 'three';
import { tex } from '../src/gfx.js';
import { Osk } from '../src/osk.js';
import { Person } from '../src/people.js';
import { V } from '../src/util.js';
import { confide } from '../src/secret.js';
import { danceMarks, joinHands } from '../src/rainHands.js';

function actor(who) {
  const p = new Person(who);
  p.blinkT = p.sT = 100;
  p.root.visible = true;
  return { p, pos: p.root.position };
}

function restingPaws(dt, osk) {
  const sample = V();
  let frames = 0, padError = 0, flinch = false;
  osk.root.visible = true;
  for (let t = 0; t < 3.5; t += dt) {
    if (t > 1.6 && !flinch) {
      osk.play('flinch', { k: .3, d: .8, braced: true });
      flinch = true;
    }
    osk.update(dt, { pose: t < .25 || t > 2.4 ? 'stand' : 'low', speed: 0 });
    for (const { paw } of osk.paws) {
      // The sole sits .30 below the joint, with .012 of padding.
      for (const z of [-.517, -.024]) {
        paw.localToWorld(sample.set(0, -.312, z));
        padError = Math.max(padError, Math.abs(sample.y));
      }
    }
    frames++;
  }
  if (!(padError < .002)) throw Error('Paw left the ground by ' + padError);
  return { scene: '23–26', frames, padError };
}

function hollow(dt, yaw, osk) {
  const pl = actor('tansy'), P = pl.p;
  osk.root.rotation.y = yaw;
  osk.root.visible = true;
  const g = { pl, osk, oskA: { pos: osk.root.position, yaw }, at: (x, z) => V(x, 0, z),
    t: 0, dtNow: dt, gfx: { cam: { aspect: 1.6 } }, shot() {} };
  P.update(dt, { pose: 'idle' });
  const scene = confide(g);
  scene.wide();
  const previous = P.palm('L'), right = P.palm('R'), elbow = V();
  let frames = 0, gap = 0, speed = 0, bend = 0, overlap = 0, startStep = 0;
  for (; g.t < 5.1; g.t += dt) {
    if (g.t >= 1 && g.t < 1 + dt) scene.close();
    if (g.t >= 3 && !P.hands.L) scene.touch();
    P.look = P.gaze();
    P.update(dt, { pose: pl.pose, held: true, ...pl.st });
    const hand = P.palm('L'), joint = P.J.foreL.getWorldPosition(V());
    if (g.t < .5) {
      const other = P.palm('R');
      startStep = Math.max(startStep, previous.distanceTo(hand), right.distanceTo(other));
      right.copy(other);
    }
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
  const result = { scene: 26, frames, gap, speed, bend, overlap, startStep };
  if (g.oskScript || pl.held || P.hands.L || P.gaze || !(startStep < .015 && gap < .003 && speed < 1 && bend < 1 && overlap < .003)) {
    throw Error(JSON.stringify(result));
  }
  return result;
}

function dance(dt, after) {
  const pl = actor('tansy'), juni = actor('juniper'), g = { pl, juni, t: 0 };
  const at = (f, r, h) => V(r, h, -f);
  danceMarks(g, at, after);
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

function shiver() {
  const p = actor('juniper').p;
  p.inScene = true;
  let frames = 0, peak = 0;
  // The shoulder roll can meet the cuff at just one phase of the shiver.
  for (const fps of [20, 60]) for (const start of [0, .46, 1.15, 2.07]) {
    p.t = start;
    p.play('drench', { any: true });
    for (let i = -Math.round(1.5 * fps); i < 4 * fps; i++) {
      if (i === 0) p.play('shiver', { any: true, d: 7 });
      if (i === 3.4 * fps) p.play('hearty', { any: true });
      p.talk = i >= 1.45 * fps && i < 2.4 * fps ? 1 : 0;
      p.update(1 / fps, { pose: 'idle', held: true });
      peak = Math.max(peak, p.limbs.clipDepth()['arm in body'] * p.s);
      frames++;
    }
  }
  if (!(peak < .002)) throw Error('Sleeve entered coat by ' + peak);
  return { scene: 30, frames, peak };
}

export function testContacts() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const osk = new Osk();
    return [20, 30, 60].flatMap(fps => [
      hollow(1 / fps, fps * .08, osk), dance(1 / fps, false), dance(1 / fps, true)
    ]).concat(shiver(), [20, 30, 60].map(fps => restingPaws(1 / fps, osk)));
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
