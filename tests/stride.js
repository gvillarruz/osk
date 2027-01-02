import { Person } from '../src/people.js';
import { limber, riseFromSeat } from '../src/settle.js';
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
    p.root.visible = true;
    for (const fps of [20, 60]) {
      results.push(await rise(p, shoes, fps, true));
      if (who === 'tansy') results.push(await rise(p, shoes, fps, false));
    }
  }
  return results;
}

// Reproduce the normal gravity change at the apex. Check the actual shoe
// on the first frame back on the floor, before the next running stride.
export function testLanding() {
  const p = new Person('tansy'), results = [], shoes = [shoe(p, 'L'), shoe(p, 'R')];
  p.ground = () => 0;
  p.root.visible = false;
  p.sT = p.blinkT = 100;
  for (const fps of [20, 30, 60]) for (const speed of [0, 5, 7]) {
    const dt = 1 / fps;
    let frames = 0, vy = 7.7, y = 0, low = Infinity;
    p.ph = 0;
    for (let i = -fps; i < fps * 2; i++) {
      if (i >= 0) {
        vy -= dt * (vy > 0 ? 15.5 : 21);
        y = Math.max(0, y + vy * dt);
      }
      p.root.position.set(0, y, -speed * i * dt);
      const pose = y <= 0 ? 'idle' : vy > 0 ? 'jump' : 'fall';
      p.update(dt, { pose, speed, air: y > 0, vy, clearance: y });
      frames++;
      if (i < 0) continue;
      if (p.strike) throw Error('Duplicate footstep in jump or landing');
      if (y) continue;
      for (const { bone, points } of shoes) {
        bone.updateWorldMatrix(true, false);
        const m = bone.matrixWorld.elements;
        for (const v of points) low = Math.min(low, m[1]*v.x + m[5]*v.y + m[9]*v.z + m[13]);
      }
      break;
    }
    if (!(Math.abs(low) < .004)) throw Error('Missed landing ' + [fps, speed, low]);
    results.push({ fps, speed, frames, touchdownMm: low * 1000 });
  }
  return results;
}

// A knee can sneak between adjacent points even when all the points
// themselves are clear. Probe the cloth between the rows as well.
function kneeDepth(limbs) {
  const cape = limbs.cape;
  if (!cape || limbs.stand > .9) return 0;
  const { P, NA, N } = cape, at = V(), normal = V();
  let peak = 0;
  for (let i = 2 * NA; i < N; i++) {
    const next = i % NA === NA - 1 ? i + 1 - NA : i + 1;
    for (const j of [next, i - NA, null]) {
      if (j === null) {
        // Centre of a bilinear patch, exactly as sampled in the shader.
        at.set(0, 0, 0);
        for (const k of [i, next, i - NA, next - NA]) at.addScaledVector(normal.fromArray(P, k * 3), .25);
      } else at.fromArray(P, i * 3).lerp(normal.fromArray(P, j * 3), .5);
      if (at.y > limbs.legTop) continue;
      for (const k of ['L', 'R']) peak = Math.max(peak,
        limbs.leg(at, k, 0, normal), limbs.leg(at, k, 1, normal));
    }
  }
  return peak;
}

// The hill and the storm clearing use different starting poses. Watch
// the heels crossing the rim and the cape clearing the knees on release.
async function rise(p, shoes, fps, rim) {
  const kid = p.who === 'tansy', dt = 1 / fps;
  const actor = new Actor({}, p);
  actor.put(0, 0, 0, 0);
  actor.held = true;
  actor.pose = 'sit';
  actor.st = { flat: !rim, rim };
  const to = !rim ? V(0, 0, -.24) : kid ? V(-.55, 0, .55) : V(.35, 0, .70);
  const last = V(), head = V();
  let frames = 0, depth = 0, low = Infinity, peak = 0, step;
  function advance(check) {
    p.root.rotation.y = actor.yaw;
    p.update(dt, { ...actor.st, pose: actor.pose, held: actor.held });
    p.J.head.getWorldPosition(head);
    frames++;
    if (check) {
      peak = Math.max(peak, head.distanceTo(last) * fps);
      depth = Math.max(depth, ...Object.values(p.limbs.clipDepth()), kneeDepth(p.limbs));
      for (const { bone, points } of shoes) {
        bone.updateWorldMatrix(true, false);
        const m = bone.matrixWorld.elements;
        for (const v of points) {
          // Seat inset .09 m plus the .04 m terrain sampling step and .01 m margin.
          if (rim && m[2]*v.x + m[6]*v.y + m[10]*v.z + m[14] < -.14) continue;
          low = Math.min(low, m[1]*v.x + m[5]*v.y + m[9]*v.z + m[13]);
        }
      }
    }
    last.copy(head);
  }
  p.setFace('low');
  for (let n = 0; n < 2 * fps; n++) advance(false);
  const g = {
    each(fn) { step = fn; }, off() { step = null; },
    wait(t) { for (let i = 0; i < t * fps; i++) { step(dt); advance(true); } }
  };
  await riseFromSeat(g, actor, to, !rim ? 0 : kid ? -1.16 : -1.05, !rim ? 1.62 : kid ? 1.28 : 1.75);
  for (let i = 0; i < .4 * fps; i++) advance(true);
  const result = { who: p.who, rim, fps, frames, peak, depth, low };
  if (step || actor.held || actor.pose !== 'idle' || !actor.pos.equals(to) ||
      !(peak < 2.35 && depth < .006 && Math.abs(low) < .010))
    throw Error('Standing from seat ' + JSON.stringify(result));
  return result;
}

// On Tuesday the red shoes are at the door. Inspect the stocking toes
// between poses as she puts the lamp down, gets up and sits on the quilt.
export async function testKneeling() {
  const actor = { p: new Person('tansy'), pos: V(), yaw: 0 };
  const p = actor.p, ticks = new Set(), rows = [];
  p.barefoot(true);
  const feet = [shoe(p, 'L'), shoe(p, 'R')];
  for (const hz of [20, 30, 60]) {
    const dt = 1 / hz;
    let low = Infinity, frames = 0, knee = Infinity;
    const g = {
      t: 0, each(f) { ticks.add(f); return f; }, off(f) { ticks.delete(f); },
      async wait(seconds) {
        for (let i = 0; i < Math.ceil(seconds * hz); ++i) {
          g.t += dt;
          for (const update of ticks) update(dt);
          p.update(dt, { pose: actor.pose, held: true, ...actor.st });
          for (const { bone, points } of feet) {
            bone.updateWorldMatrix(true, false);
            const m = bone.matrixWorld.elements;
            for (const v of points) low = Math.min(low, m[1]*v.x + m[5]*v.y + m[9]*v.z + m[13]);
          }
          frames++;
        }
      }
    };
    for (let i = 0; i < hz; i++) p.update(dt, { pose: 'idle', held: true, scene: true });
    const L = limber(g, actor);
    Object.assign(L.S.kneel, { sx: .51, nx: -.2, sz: -.22 });
    await L.go('half', .8);
    await L.go('kneel', .56);
    await g.wait(.5);
    for (const side of ['L', 'R']) knee = Math.min(knee, p.J['shin' + side].getWorldPosition(V()).y);
    await L.go('half', .58);
    await L.go('stand', .82);
    await L.go('half', .8);
    await L.go('squat', .6);
    await L.go('plop', .38);
    await g.wait(.4);
    if (!(low > -.003 && knee > .045 && knee < .066)) throw Error('Lost footing at ' + hz + ' Hz: ' + [low, knee]);
    rows.push({ frames, hz, low, knee });
  }
  return rows;
}
