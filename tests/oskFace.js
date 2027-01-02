// Exercise the game rig without running the renderer or changing a live actor.
import { Raycaster, Texture, Vector4 } from 'three';
import { Osk } from '../src/osk.js';
import { wingRoof } from '../src/shelter.js';
import { tex } from '../src/gfx.js';
import { V } from '../src/util.js';

function checkShell({ index, attributes: { normal } }) {
  // Facing triangles on either side of an edge must traverse it in
  // opposite directions. A missing lining or open seam leaves an unmatched edge.
  const edges = new Set();
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i), b = index.getX(i % 3 === 2 ? i - 2 : i + 1);
    const key = a * normal.count + b;
    if (a === b || edges.has(key)) throw Error('Folded or repeated ear face');
    if (!edges.delete(b * normal.count + a)) edges.add(key);
  }
  if (edges.size) throw Error('Open ear seam');
  const v = V();
  for (let i = 0; i < normal.count; i++) {
    if (!(v.fromBufferAttribute(normal, i).length() > .99)) throw Error('Invalid ear normal');
  }
}

// Verify the inner and outer corners as well as the middle of both
// closed-lid arcs. A centre-only check missed the lash cutting into his snout.
function checkLids(actor) {
  const ray = new Raycaster();
  let minClearance = Infinity;
  for (const mood of ['sleep', 'happy']) {
    for (let i = 0; i < 90; i++) actor.update(1 / 60, { mood });
    actor.root.updateMatrixWorld(true);
    for (const eye of actor.eyes) {
      const globe = eye.children[0];
      const inward = V(0, 0, 1).transformDirection(eye.matrixWorld);
      for (let i = -5; i <= 5; i++) {
        const t = i / 5, a = Math.sqrt(1 - t * t);
        const x = t * .98, y = mood === 'sleep' ? -.16 - .26 * a : .34 * a - .24;
        const lid = globe.localToWorld(V(Math.sin(x) * Math.cos(y), Math.sin(y), -Math.cos(x) * Math.cos(y)));
        ray.set(lid.addScaledVector(inward, -1), inward);
        const hit = ray.intersectObject(actor.headM, false)[0];
        if (!hit || hit.distance <= 1) throw Error('Hidden ' + mood + ' eyelid at ' + t);
        minClearance = Math.min(minClearance, hit.distance - 1);
      }
    }
  }
  return { frames: 180, probes: 44, minClearance };
}

function run(actor, fps) {
  const dt = 1 / fps, { ears, root, u } = actor;
  let frames = 0, maxFlick = 0, closed = 0;
  const step = params => { actor.update(dt, params); frames++; };
  actor.blT = actor.sT = 60;
  // Hold the head still so a world target must move the irises alone.
  const over = { hx: 0, hy: 0, hz: 0, ny: 0, nx: 0 };
  root.rotation.y = 1.42;
  root.position.set(2, 0, 3);
  for (const sign of [1, -1]) {
    const look = root.localToWorld(V(1.6 * sign, 2.3 + 1.2 * sign, -8));
    const original = look.clone();
    for (let i = 0; i < fps / 2; i++) step({ over, look });
    const { x, y } = u.uG.value;
    if (!(x * sign > .25 && y * sign > .2 && look.equals(original))) throw Error('Gaze missed a target');
  }

  // Keep facing forward as a hand comes up to the nose, then follow it
  // away. Both eyes share an inward offset, mirrored by the shader.
  const distant = u.uE.value.w;
  const hand = actor.J.head.localToWorld(V(0, .12, -1.9));
  for (let i = 0; i < fps / 2; i++) step({ over, look: hand });
  const close = u.uE.value.w;
  if (!(close > distant + .15 && close < 1.5)) throw Error('Near focus missed or crossed');

  // Trigger a scripted blink. Check the closing hold and longer release.
  actor.blT = 0;
  for (let i = 0; i < Math.ceil(.27 * fps); i++) {
    step({});
    if (actor.open < .001) closed++;
    if (i + 1 >= .145 * fps && i + 1 <= .18 * fps && actor.open > .55) throw Error('Lids snapped open');
  }
  if (!closed || actor.open < .99) throw Error('Incomplete blink');
  if (!(u.uE.value.w < distant + .06)) throw Error('Stuck in near focus');

  // Follow both ears through a complete flick cycle, including an
  // expression change, without camera, gait or target motion.
  actor.blT = 60;
  const last = ears.map(ear => ear.quaternion.clone());
  const tips = ears.map(ear => ear.children[0].morphTargetInfluences[0]);
  let maxFlex = 0;
  for (let i = 0; i < 7 * fps; i++) {
    step({ mood: i < 2 * fps ? 'calm' : i < 4 * fps ? 'sad' : 'wow' });
    ears.forEach((ear, j) => {
      maxFlick = Math.max(maxFlick, last[j].angleTo(ear.quaternion) * fps);
      last[j].copy(ear.quaternion);
      const tip = ear.children[0].morphTargetInfluences[0];
      if (!(tip >= 0 && tip <= 1)) throw Error('Invalid ear tip weight');
      maxFlex = Math.max(maxFlex, Math.abs(tip - tips[j]) * fps);
      tips[j] = tip;
    });
  }
  if (!(maxFlick > .5 && maxFlick < 6)) throw Error('Frozen or discontinuous ear motion at ' + fps + ' fps');
  if (!(maxFlex > .25 && maxFlex < 8)) throw Error('Frozen or discontinuous ear tip at ' + fps + ' fps');
  for (let i = 0; i < fps; i++) step({ mood: 'tender' });
  const smile = u.uE.value.y;
  actor.lidMin = 1;
  step({ mood: 'tender' });
  if (u.uE.value.x !== 0 || u.uE.value.y < smile * .55) throw Error('First Touch lid snap');
  actor.lidMin = 0;
  return { fps, frames, closedFrames: closed, maxEarRadPerSec: maxFlick, maxFlex };
}

// The ankle may be clear when a claw is buried. Probe every rigid
// vertex below the ankle, including all three toe pads and claws.
function checkPaws(actor, fps) {
  const { position, skinIndex, skinWeight } = actor.hideable[0].geometry.attributes;
  const paws = actor.paws.map(({ paw }) => {
    const id = actor.skel.bones.indexOf(paw);
    const points = [];
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) !== id || skinWeight.getX(i) < .999) continue;
      points.push(V().fromBufferAttribute(position, i).applyMatrix4(actor.skel.boneInverses[id]));
    }
    if (!points.length) throw Error('Missing paw geometry');
    return { paw, points };
  });
  actor.root.rotation.set(0, 0, 0);
  actor.root.position.set(0, 0, 0);
  let frames = 0, minHeight = Infinity, maxSlide = 0;
  for (const speed of [0, 2.6, 8.4, 13]) {
    for (const p of paws) { p.last = null; p.contacts = 0; p.peak = 0; }
    for (let i = 0; i < 4 * fps; i++) {
      actor.root.position.z -= speed / fps;
      actor.update(1 / fps, { pose: 'stand', speed });
      actor.root.updateMatrixWorld(true);
      frames++;
      if (i < 2 * fps) continue; // Steady stride, after the change in speed.
      for (const p of paws) {
        const m = p.paw.matrixWorld.elements;
        let y = Infinity;
        for (const v of p.points) y = Math.min(y, m[1]*v.x + m[5]*v.y + m[9]*v.z + m[13]);
        minHeight = Math.min(minHeight, y);
        p.peak = Math.max(p.peak, y);
        if (Math.abs(y) < .0001) {
          if (p.last !== null) maxSlide = Math.max(maxSlide, Math.abs(p.last - m[14]));
          p.contacts++;
          p.last = m[14];
        } else p.last = null;
      }
    }
    for (const p of paws) {
      if (!p.contacts || (speed && p.peak < .18)) throw Error('Lost paw support or swing at ' + speed);
    }
  }
  if (!(minHeight >= -.001 && maxSlide < .003)) throw Error('Paw clearance or slip ' + [minHeight, maxSlide]);
  return { frames, fps, minHeight, maxSlide };
}

// Follow the actual skinned tips. A twist around the long axis of a
// blade can look like a downstroke without moving its tip at all.
function checkSails(actor, fps) {
  const dt = 1 / fps, { body } = actor.J;
  actor.cur = {};
  actor.fl = null;
  actor.wing = actor.roof = actor.rfv = 0;
  actor.root.position.set(12, 3, 8);
  actor.root.rotation.y = 2.33;
  const tip = (i, t = 1) => body.worldToLocal(actor.sailPoint(actor.sails[i], 0, t, V()));
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < 3 * fps; i++) {
    actor.update(dt, { pose: 'fly', speed: 15, flap: 1 });
    actor.root.updateMatrixWorld(true);
    for (const index of [2, 9]) {
      const point = tip(index), length = point.distanceTo(tip(index, 0));
      if (!(length > 3.35 && length < 3.52 && Math.abs(point.x) > 3.3)) throw Error('Collapsed or stretched sail');
      low = Math.min(low, point.y);
      high = Math.max(high, point.y);
    }
  }
  if (!(low < -.9 && high > 2.4)) throw Error('Missing wing beat');

  // The rain callback runs before the renderer updates the skin. Catch
  // stale world transforms and drops in midair beyond the shorter leaves.
  actor.cur = {};
  actor.wing = 1;
  const leaves = actor.sails.filter(s => s.side < 0), falling = [];
  let tick, drops = 0;
  const stop = wingRoof({
    osk: actor, gfx: { cam: { position: V() } }, sky: { rainU: { shed: { value: new Vector4() } } },
    each(fn) { tick = fn; }, off() {}, audio: { s() {} }, phys: { height: () => 0 },
    soak: { cover() {}, dp: { add(p, v) { if (v.y < 0) falling.push(p); } } }
  });
  for (let i = 1; i <= 2 * fps; i++) {
    actor.root.rotation.y += .5 * dt;
    actor.update(dt, { pose: 'shelter', speed: 0 });
    tick(dt);
    actor.root.updateMatrixWorld(true);
    for (const p of falling) {
      const near = leaf => actor.sailPoint(leaf, 0, 1, V()).distanceTo(p) < .07;
      if (!leaves.some(near)) throw Error('Drop missed the shelter leaf');
    }
    drops += falling.length;
    falling.length = 0;
    if (i === fps / 2 && Math.abs(actor.roof - .565) > .01) throw Error('Shelter timing drift');
  }
  stop();
  if (!(tip(2).x < -4 && tip(9).x < 2.2 && drops > 50)) throw Error('Missing shelter or drips');
  return { fps, frames: 5 * fps, low, high, drops };
}

function checkFollowThrough(actor, fps) {
  const dt = 1 / fps;
  actor.cur = {};
  actor.root.position.set(0, 0, 0);
  const over = { ty: 0, tw: 0, nx: 0, ny: 0, hy: 0, bx: 0, bz: 0, chx: 0 };
  let frames = 0;
  const step = () => { actor.update(dt, { pose: 'stand', speed: 0, over }); frames++; };
  step();
  over.ty = .2;
  over.nx = -.35;
  for (let i = 0; i < fps / 5; i++) step();
  const base = actor.J.t0.rotation.y, tip = actor.J.t5.rotation.y;
  if (!(base > tip + .005 && tip > 0)) throw Error('Tail did not follow the turn');
  if (!(actor.bell.rotation.x > .01 && actor.bell.rotation.x < -actor.cur.nx)) throw Error('Bell did not trail the collar');
  for (let i = 0; i < fps * 3; i++) step();
  if (!(Math.abs(actor.bell.rotation.x - .35) < .005 && Math.abs(actor.J.t5.rotation.y - .2) < .005))
    throw Error('Tail or bell failed to settle');
  // putOsk clears the pose before placing him elsewhere.
  actor.cur = {};
  actor.root.position.set(0, 0, 55);
  over.ty = over.nx = 0;
  step();
  if (!(Math.abs(actor.J.t5.rotation.y) < .001 && Math.abs(actor.bell.rotation.x) < .01))
    throw Error('Stale follow-through after cut');
  return { fps, frames, base, tip };
}

export function testOskFace() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const actor = new Osk();
    checkShell(actor.ears[0].children[0].geometry);
    const checks = [20, 30, 60, 120].map(fps => run(actor, fps));
    return [...checks, checkLids(actor), checkPaws(actor, 20), checkPaws(actor, 60),
      checkSails(actor, 20), checkSails(actor, 60),
      checkFollowThrough(actor, 20), checkFollowThrough(actor, 60), checkFollowThrough(actor, 120)];
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
