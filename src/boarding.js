// Morrow lowers her horn to meet Tansy. Keep the light fastened to the
// moving bail throughout the handoff and during the crossing.
import { Quaternion } from 'three';
import { V, smooth } from './util.js';
import { glowSprite } from './gfx.js';

export function swingLantern(ferry, lamp, pitch, roll) {
  lamp.rotation.set(pitch, 0, roll);
  lamp.position.set(0, -.19 * lamp.scale.y, 0).applyQuaternion(lamp.quaternion).add(ferry.hook);
}

export async function hangLantern(g, lamp) {
  const { ferry, hl, newt, pl } = g, { root, hook, hookPost, hookStem } = ferry;
  const base = hookPost.position, tip = hook.clone().sub(base), target = V(), axis = V();
  // Foreshorten only the flexible stalk, keeping its thickness and base.
  function bow(point) {
    target.subVectors(point, base);
    hookStem.scale.y = Math.sqrt(Math.max(.01, target.lengthSq() - tip.x ** 2 - tip.z ** 2)) / tip.y;
    hookStem.quaternion.setFromUnitVectors(axis.copy(tip).multiply(hookStem.scale).normalize(), target.normalize());
  }
  newt.free = true;
  const hand = V(), normal = V(), fingers = V();
  pl.p.reach('R', () => root.localToWorld(hand.set(.72, 4.38, -2.24)), {
    n: () => normal.set(.12, 1, 0).transformDirection(root.matrixWorld),
    f: () => fingers.set(.52, 0, -.86).transformDirection(root.matrixWorld),
    rate: 6
  });
  const catchAt = V(), point = V();
  let t = 0;
  const lower = dt => {
    t += dt;
    // Leave the centre of the handle free for her fingers.
    root.worldToLocal(hl.localToWorld(catchAt.set(.036, .186, 0)));
    bow(point.lerpVectors(hook, catchAt, smooth(0, .94, t)));
  };
  const down = g.each(lower);
  await g.wait(.97);
  g.off(down);
  lower(1);
  // Match the complete transform, including the difference in rig scales.
  root.add(lamp);
  g.scope.o.push(lamp);
  lamp.matrix.multiplyMatrices(root.matrixWorld.clone().invert(), hl.matrixWorld);
  lamp.matrix.decompose(lamp.position, lamp.quaternion, lamp.scale);
  const from = lamp.quaternion.clone(), to = new Quaternion();
  lamp.add(glowSprite('#ffc069', .8, .7));
  hl.visible = false;
  lamp.visible = true;
  g.audio.s('latch');
  // Draw the hand back towards her body first, clear of the glass, then
  // let it descend to the right rein. Match Newt.seat's resting grip.
  const rein = V(), start = V(.72, 4.38, -2.24);
  pl.p.reach('R', () => {
    const inwards = smooth(0, .44, t), down = smooth(.13, .81, t);
    hand.copy(start);
    hand.x += (.28 - start.x) * inwards;
    hand.y += (3.62 - start.y) * down;
    hand.z += (-2.53 - start.z) * down;
    return root.localToWorld(rein.copy(hand));
  }, {
    n: () => {
      const u = smooth(0, .8, t);
      return normal.set(.12 * (1 - u), 1 - .68 * u, u).transformDirection(root.matrixWorld);
    },
    f: () => fingers.set(.52 * (1 - smooth(0, .8, t)), 0, -.86).transformDirection(root.matrixWorld)
  });
  // As the hand opens the bail slides into its notch. Then the horn
  // rises and the body of the lamp swings gently beneath it.
  t = 0;
  const up = g.each(dt => {
    t += dt;
    const lift = smooth(.09, 1.03, t), slide = smooth(0, .38, t);
    point.lerpVectors(catchAt, hook, lift);
    bow(point);
    to.setFromAxisAngle(axis.set(0, 0, 1), -.18 * Math.sin(2 * Math.PI * lift) * (1 - lift));
    lamp.quaternion.slerpQuaternions(from, to, slide);
    lamp.position.set(-.036 * (1 - slide), -.186 - .004 * slide, 0)
      .multiply(lamp.scale).applyQuaternion(lamp.quaternion).add(point);
  });
  await g.wait(1.04);
  g.off(up);
  hookStem.scale.y = 1;
  hookStem.quaternion.identity();
  swingLantern(ferry, lamp, 0, 0);
  pl.p.letGo('R');
  newt.free = false;
}


// The cockpit starts above the bank. Ease the vertical motion at both
// ends so her hip spring doesn't have to cancel a sudden impulse on the
// first and last frames. Player.arcing interpolates the target by
// u²(3 - 2u), so the resulting lift is 16h u²(1 - u)².
export function leapFromFerry(g, land) {
  const { pl } = g, target = land.clone(), duration = .95, height = 1.15;
  return pl.leap(() => {
    const u = Math.min(1, (pl.arc.t + g.dtNow) / duration);
    return target.setY(land.y + 16 * height * (1 - u) ** 2 / (3 - 2 * u));
  }, duration, 0);
}
