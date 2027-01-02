import { Person } from '../src/people.js';
import { Actor } from '../src/player.js';
import { V } from '../src/util.js';

// Measure the shoe itself, including the heel and upturned toe. Transform
// rigid vertices into ankle space once, then only evaluate world height.
function shoe(p, side) {
  const bone = p.J['foot' + side], id = p.skel.bones.indexOf(bone);
  const { position, skinIndex, skinWeight } = p.cloth.geometry.attributes;
  const points = [];
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) !== id || skinWeight.getX(i) < .999) continue;
    points.push(V().fromBufferAttribute(position, i)
      .applyMatrix4(p.cloth.bindMatrix).applyMatrix4(p.skel.boneInverses[id]));
  }
  if (!points.length) throw Error('Missing shoe vertices on ' + bone.name);
  return { side, bone, points };
}

export async function testStride() {
  const results = [];
  for (const who of ['tansy', 'juniper']) {
    const p = new Person(who), shoes = [shoe(p, 'L'), shoe(p, 'R')];
    p.root.visible = false; // the legs still animate without running cloth
    p.sT = p.blinkT = 100;
    p.ground = () => 0;
    for (const fps of [20, 60]) for (const speed of [1.5, 4.4, 6.3]) {
      const check = (ok, msg) => { if (!ok) throw Error(who + ' ' + speed + ' m/s at ' + fps + ' fps: ' + msg); };
      let steps = 0, last = null, min = Infinity, max = -Infinity, drift = 0, pairs = 0;
      const actor = new Actor({
        water: { top: () => -1 },
        audio: { s(name, opts) {
          check(name === 'step' && opts.surf === 'wood', 'wrong footstep');
          steps++;
        } }
      }, p);
      actor.floorC = { surf: 'wood' };
      p.t = 7;
      p.ph = 0;
      const planted = {}, dt = 1 / fps, frames = 2 * fps;
      for (let i = 0; i < frames; i++) {
        actor.pos.z -= speed * dt;
        p.update(dt, { pose: 'idle', speed, held: true });
        if (i < fps / 2) continue; // settle after the change in speed
        let strike = null;
        for (const { side, bone, points } of shoes) {
          const phase = side === 'L' ? p.ph : (p.ph + .5) % 1;
          if (phase >= p.stance) { planted[side] = null; continue; }
          bone.updateWorldMatrix(true, false);
          const m = bone.matrixWorld.elements;
          let sole = Infinity;
          for (const v of points) sole = Math.min(sole, m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13]);
          min = Math.min(min, sole);
          max = Math.max(max, sole);
          // Compare against the start of this plant, not just the previous
          // frame. Small amounts of skating would otherwise pass at 60 Hz.
          if (planted[side] == null) {
            strike = side;
            planted[side] = m[14];
          } else {
            drift = Math.max(drift, Math.abs(m[14] - planted[side]));
            pairs++;
          }
        }
        if (i === fps / 2) continue; // the first sample may be mid-stance
        check(p.strike === strike, 'heel strike out of sync with support');
        if (strike) {
          check(last !== strike, 'same foot struck twice');
          last = strike;
        }
        const before = steps;
        actor.grounded = false;
        actor.foot(speed);
        check(steps === before, 'played a step in midair');
        actor.grounded = true;
        actor.foot(speed);
        check(steps === before + (strike ? 1 : 0), 'missed or extra step');
      }
      check(pairs > 0 && steps >= 5, 'too few complete steps');
      check(min >= -.006 && max <= .006, 'sole height ' + min + ' to ' + max);
      check(drift <= .006, 'ankle drift ' + drift);
      results.push({ who, fps, speed, frames, steps, minMm: min * 1000, maxMm: max * 1000, driftMm: drift * 1000 });
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  return results;
}
