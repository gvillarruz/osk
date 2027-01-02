// Sweep Osk's rig in isolation. Never reposition a hand or the snout to pass a probe.
import { Raycaster, Texture } from 'three';
import { tex } from '../src/gfx.js';
import { Osk } from '../src/osk.js';
import { V } from '../src/util.js';

function palmGap(actor) {
  const { nose } = actor, ray = new Raycaster();
  nose.updateWorldMatrix(true, true);
  let worst = 0;
  for (const [point, normal] of [
    [V(-.10334, .08366, -.1125), V(-.260, .509, -.821)],
    [V(.10334, .08366, -.1125), V(.260, .509, -.821)],
    [V(-.119, -.060, -.080), V(-.56, -.45, -.48)]
  ]) {
    normal.transformDirection(nose.matrixWorld);
    ray.set(nose.localToWorld(point).addScaledVector(normal, .2), normal.negate());
    const hit = ray.intersectObject(nose.children[0], false)[0];
    if (!hit || Math.abs(hit.distance - .2) > .004) throw Error('Palm missed the sculpted nose');
    worst = Math.max(worst, Math.abs(hit.distance - .2));
  }
  return worst;
}

function sweep(actor, fps) {
  const dt = 1 / fps, { nose, tongue, u } = actor;
  let peak = 0, maxRate = 0, contact = 0, visible = 0;
  const { position } = tongue.children[0].geometry.attributes;
  let tip = Infinity;
  for (let i = 0; i < position.count; i++) tip = Math.min(tip, position.getZ(i));
  // Keep a smile through a full yawn, then let the jaw return to rest.
  actor.vox = { k: 'yawn', t: 0, len: 1 };
  actor.scent = 0;
  for (let i = 0; i < fps * 8; i++) {
    const prev = nose.scale.x;
    actor.scent = i >= fps * 5 && i < fps * 7 ? 1 : 0;
    actor.update(dt, { mood: i < fps * 5 ? 'happy' : 'calm' });
    const gape = u.uJ.value;
    if (!(gape >= 0 && gape <= 1) || nose.scale.z !== 1) throw Error('Invalid jaw or nose travel');
    if (i >= fps && i < fps * 5 && u.uM.value.x < 1) throw Error('Call cancelled the smile');
    if (i % fps === 0) contact = Math.max(contact, palmGap(actor));
    maxRate = Math.max(maxRate, Math.abs(nose.scale.x - prev) * fps);
    peak = Math.max(peak, gape);
    if (tongue.visible) {
      visible++;
      if (Math.abs(tongue.rotation.x + .63 * gape) > .001) throw Error('Tongue left the jaw hinge');
      // The front edge of the lower lip is at z = -1.43 in the unrotated head.
      if (tongue.position.z + tongue.scale.z * tip < -1.41) throw Error('Tongue past lower lip');
    }
  }
  if (!(maxRate > .005 && maxRate < .2)) throw Error('Nose snapped or never breathed');
  if (peak < .98 || !visible || tongue.visible || u.uJ.value > .001) throw Error('Incomplete yawn');
  return { fps, frames: 8 * fps, peak, maxRate, maxPalmGap: contact };
}

export function testOskMuzzle() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const actor = new Osk();
    return [20, 60, 120].map(fps => sweep(actor, fps));
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
