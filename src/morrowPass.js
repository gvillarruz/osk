// Morrow's two leaps on the last flight. The path is in Osk's moving
// frame. Neither the collision report nor the previous greeting pose
// steers either animal toward or away from the other.
import { V, smooth, lerp, clamp, damp, angDiff } from './util.js';
import { morrowTip, noseContact } from './ferryContact.js';

const CROSS = 142, SPAN = 43, LEFT = -8, RIGHT = 9;
const CREST = 1.32, RELEASE = 2.04, DIVE = 3.45;
// Leave sky between the two silhouettes, even from the oblique close-up.
const AIR_GAP = .36;
const bow = t => smooth(CREST - .10, 1.59, t) * (1 - smooth(1.59, RELEASE, t));

export function morrowPass(g, flight, axes, origin) {
  const { osk, oskA: o, newt: n, ferry } = g, { F, R } = axes;
  const nose = V(), tip = V(), back = V(), goal = V(), look = V(), target = V();
  let entry, glide = false, done = false, called = false, answered = false, hello, launchY;
  const metres = () => flight.s - origin;
  function launch() { glide = true; n.launch(18.15); }
  function greet() { hello = 0; launchY = n.r.position.y; n.launch(14.8); }
  function finish() {
    done = true;
    hello = undefined;
    g.slo = null;
    n.st.greeting = 0;
    n.auto = null;
  }

  // Look toward the side she'll approach from. Chasing her moving tip
  // would feed the neck's own spring back into its next gaze target.
  function gaze() {
    if (!entry || done) return;
    const amount = hello == null ? smooth(3, 8, n.y)
      : smooth(.22, 1.03, hello) * (1 - smooth(2.14, 2.93, hello));
    if (amount <= .01) return;
    look.copy(o.pos).addScaledVector(F, 9);
    look.y += 2;
    if (hello == null) n.local(0, 1.9, -6.6, target);
    else {
      target.copy(o.pos).addScaledVector(F, 3.6).addScaledVector(R, 6);
      target.y += 2;
    }
    return look.lerp(target, amount);
  }

  // Let the swimmer handle the water, fins, bank and tail. While crossing,
  // turn into the lateral velocity of the arc, then ease into the greeting.
  function ctl(k, n, dt) {
    k.y = 1;
    k.run = k.hit = false;
    k.jump = glide && n.y > 2.5;
    if (glide && n.air && n.vy < 0 && n.y < 2.5) glide = false;
    if (!entry || done) {
      const dx = n.x - o.pos.x, dz = n.z - o.pos.z, f = dx * F.x + dz * F.z, r = dx * R.x + dz * R.z;
      n.sp = damp(n.sp, clamp(flight.v + ((done ? 5 : 16) - f) * .9, 5, 40), 4, dt);
      k.v = n.sp;
      const side = done ? 5 : 3, dr = clamp(((done ? RIGHT : -5) - r) * 1.5, -side, side);
      n.x += R.x * dr * dt;
      n.z += R.z * dr * dt;
      k.yr = clamp(angDiff(n.yaw, Math.atan2(-F.x, -F.z) - Math.atan2(dr, 14) * .9) * 4, -2.4, 2.4);
      return;
    }
    const u = clamp((metres() - CROSS) / SPAN);
    let yaw = o.yaw - Math.atan((RIGHT - LEFT) * 6 * u * (1 - u) / SPAN);
    if (hello != null) {
      const t = hello += dt;
      // Settle the pupils on Osk through the call without feeding the
      // gaze back into the pose or the nose separation.
      n.st.greeting = smooth(.27, 1.04, t) * (1 - smooth(RELEASE, 2.74, t));
      yaw += 1.69 * smooth(.04, 1.10, t) * (1 - smooth(2.15, 3.28, t));
      k.pt = lerp(.48, .02, smooth(.4, 1.22, t)) - .045 * bow(t) - .46 * smooth(2.22, 3.1, t);
      // Match the parabolic rise below. Gravity takes over after release.
      if (t < RELEASE) n.vy = 14.8 * (1 - clamp(t / CREST)) + 11.2 * dt;
      g.slo = lerp(1, .42, smooth(1, 1.25, t) * (1 - smooth(2.05, 2.4, t)));
    }
    n.sp = k.v = flight.v;
    k.yr = clamp(angDiff(n.yaw, yaw) * 6, -2.1, 2.1);
  }

  // Wait for both animated heads, then use their current world transforms.
  function posed() {
    const m = metres();
    if (m < 88 || done) return;
    const pos = n.r.position;
    if (!entry) {
      goal.subVectors(pos, o.pos);
      entry = { f: goal.dot(F), r: goal.dot(R) };
    }
    // Cross only at the crest, keeping the tail and fins clear of the riders.
    const enter = smooth(88, 125, m), cross = smooth(CROSS, CROSS + SPAN, m);
    goal.copy(o.pos).addScaledVector(F, lerp(entry.f, 5, enter))
      .addScaledVector(R, lerp(entry.r, lerp(LEFT, RIGHT, cross), enter));
    goal.y = pos.y;
    if (hello != null) {
      const t = hello, approach = smooth(.14, CREST, t), away = smooth(RELEASE, DIVE, t);
      osk.nose.updateWorldMatrix(true, false);
      morrowTip(ferry, tip).sub(pos);
      back.set(0, 0, 1).applyQuaternion(ferry.head.quaternion).applyQuaternion(n.r.quaternion);
      noseContact(osk, back, nose);
      // Ease to a hover and dip her muzzle as she calls. Let the surface
      // move away slightly on the nod, then turn out into the dive.
      const dip = bow(t);
      const space = AIR_GAP + .07 * dip + .68 * (1 - smooth(.91, CREST, t)) + 1.15 * smooth(RELEASE, 2.58, t);
      tip.subVectors(nose, tip).addScaledVector(back, space);
      tip.y -= .12 * dip;
      const y = t < RELEASE ? lerp(launchY, tip.y, 1 - (1 - clamp(t / CREST)) ** 2) : pos.y;
      goal.lerp(tip, approach * (1 - away));
      goal.y = y;
      if (t >= CREST && !called) {
        called = true;
        g.audio.s('morrow');
      }
      if (t >= 1.64 && !answered) {
        answered = true;
        g.oskV?.('purr', { v: 1 });
        osk.happy = .44;
      }
      if (t >= DIVE) { hello = undefined; done = true; g.slo = null; }
    }
    n.y += goal.y - pos.y;
    pos.copy(goal);
    n.x = pos.x;
    n.z = pos.z;
    n.r.updateWorldMatrix(false, false);
  }

  return { at: () => target.set(n.x + F.x * 9, 0, n.z + F.z * 9), ctl, posed, launch, greet, gaze, finish };
}
