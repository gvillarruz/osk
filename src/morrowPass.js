// Morrow's two leaps on the last flight. The path is in Osk's moving
// frame. Neither the collision report nor the previous greeting pose
// steers either animal toward or away from the other.
import { V, smooth, lerp, clamp, damp, angDiff } from './util.js';

const CROSS = 142, SPAN = 43, LEFT = -8, RIGHT = 9;
const CREST = 1.25, RELEASE = 2.58, DIVE = 3.82;
// Meet at flying height, leaving room for Osk's leaves and Morrow's fins.
const beside = t => smooth(0, CREST, t) * (1 - smooth(RELEASE, DIVE, t));

export function morrowPass(g, flight, axes, origin) {
  const { osk, oskA: o, newt: n } = g, { F, R } = axes;
  const goal = V(), look = V(), target = V();
  let entry, glide = false, done = false, called = false, answered = false, hello;
  const metres = () => flight.s - origin;
  function launch() { glide = true; n.launch(18.15); }
  function greet() {
    hello = 0;
    // Push off from the current swell, including the trough after landing.
    const y = n.y;
    n.launch(13.9);
    n.y = y;
  }
  function finish() {
    done = true;
    hello = undefined;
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
      target.copy(o.pos).addScaledVector(F, 10).addScaledVector(R, 3.4);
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
    const yaw = o.yaw - Math.atan((RIGHT - LEFT) * 6 * u * (1 - u) / SPAN);
    if (hello != null) {
      const t = hello += dt;
      // Use her normal leap, fin spread and gravity. Match Osk's heading
      // throughout. A glance and the two calls carry the greeting.
      k.jump = t < RELEASE && n.vy < 2.3;
      n.st.greeting = beside(t);
    }
    n.sp = k.v = flight.v;
    k.yr = clamp(angDiff(n.yaw, yaw) * 6, -2.1, 2.1);
  }

  // Align the horizontal paths after the flight controller moves Osk.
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
      const t = hello, parallel = beside(t);
      // Stay in the same lane and slip back until the two faces line up.
      goal.addScaledVector(F, -3.8 * parallel);
      if (t >= CREST && !called) {
        called = true;
        g.audio.s('morrow');
      }
      if (t >= 1.64 && !answered) {
        answered = true;
        g.oskV?.('purr', { v: 1 });
        osk.happy = .44;
      }
      if (t >= DIVE) { hello = undefined; done = true; }
    }
    pos.copy(goal);
    n.x = pos.x;
    n.z = pos.z;
    n.r.updateWorldMatrix(false, false);
  }

  return { at: () => target.set(n.x + F.x * 9, 0, n.z + F.z * 9), ctl, posed, launch, greet, gaze, finish };
}
