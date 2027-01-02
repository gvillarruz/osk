// Holding somebody. Each hand is given its own place on the other person's back, worked out from the shape of that person as she is now,
// so that arms go round and hands lie flat, and no two hands ever want the same bit of cardigan.
import { V, clamp, lerp, angDiff, smooth } from './util.js';
const q = V(), HALF = Math.PI / 2;
// A place on somebody. turn: 0 is her front, 1 her right-hand side, 2 the middle of her back, -1 her left. h: 0 at the waist, 1 at the neck
export function place(P, turn, h, pad = 0, tilt = .28, fromBehind = false) {
  const L = P.limbs, az = turn * HALF, s = Math.sin(az), c = Math.cos(az), p = V(), n = V(), f = V(), w = (Math.sign(turn) || 1) * (fromBehind ? -1 : 1), cape = L.cape ? .046 * clamp((h - .30) / .2) * clamp((1.02 - h) / .12) : 0;
  const bone = h > .52 ? 'chest' : h > .22 ? 'spine' : 'hips', at = () => { const y = lerp(L.y0, L.y1, h), r = L.body.at(h, az > Math.PI ? az - 2 * Math.PI : az) + .010 + cape + pad, J = P.J[bone]; J.updateWorldMatrix(true, false); J.localToWorld(p.set(s * r, y, -c * r).sub(L.bind[bone])); n.set(s, 0, -c).transformDirection(J.matrixWorld); f.set(c * w, tilt, s * w).transformDirection(J.matrixWorld); return p; };
  return { p: at, n: () => n, f: () => f };
}
// hold(who, whom, { L: [turn, h], R: [turn, h] }). If they are face to face her left hand goes round the other's right side
export function hold(A, B, o = {}) {
  for (const k of ['L', 'R']) if (o[k]) {
    const [turn, height, pad, tilt] = o[k], shoulder = V();
    const s = place(B, turn, height, pad, tilt, o.fromBehind);
    const span = (A.limbs.L1 + A.limbs.L2) * A.s;
    // A straight reach for the far side cuts through the ribs. Open the
    // arms on the approach, and let the hands settle as the distance closes.
    const target = () => {
      const p = s.p();
      if (!o.wrap) return p;
      A.J['arm' + k].getWorldPosition(shoulder);
      const extra = shoulder.distanceTo(p) - span;
      const arc = o.wrap * smooth(.004, .17, extra) + .10 * smooth(.96, .55, A.hw[k]);
      return p.addScaledVector(s.n(), arc + (o.clearance || 0));
    };
    A.reach(k, target, { n: s.n, f: s.f, rate: o.rate || 4.5, up: o.up ?? -.30 });
  }
  return () => A.letGo();
}

// Press cheek to cheek. During contact, looking at the nearest face would steer both noses into it.
export function embrace(a, over, pose = 'hug') {
  const { p, st, held } = a, gaze = p.gaze, look = V();
  p.gaze = () => look.set(a.pos.x - Math.sin(a.yaw), a.pos.y + (p.o.head + p.HY + (p.cur.off || 0) + (p.cur.hy || 0)) * p.s, a.pos.z - Math.cos(a.yaw));
  // Stop independent weight shifts from dragging the partner's hands along the cloth.
  over.px = over.sy = 0; over.hz ??= 0;
  p.stop(); a.pose = pose; a.st = { over }; a.held = true;
  return () => { p.letGo(); p.gaze = gaze; a.st = st; a.held = held; a.pose = pose === 'kneelhug' ? 'kneel' : 'idle'; };
}

// A final half step. The hands are already coming up as the feet move. On the way
// out, keep the shoulders turned until the sleeves have cleared each other.
function step(g, a, x, z, yaw, duration, arms) {
  const start = a.pos.clone(), y0 = a.yaw, turn = angDiff(y0, yaw);
  const forward = -(x - start.x) * Math.sin(yaw) - (z - start.z) * Math.cos(yaw);
  const stride = clamp(forward / a.p.s, -.34, .34), over = a.st.over;
  let t = 0;
  arms?.(0);
  return g.until(dt => {
    if (g.skipping) return true;
    t = Math.min(1, t + dt / duration);
    arms?.(t);
    const e = smooth(0, 1, t);
    a.pos.x = lerp(start.x, x, e); a.pos.z = lerp(start.z, z, e);
    a.yaw = a.yawT = y0 + turn * e;
    over.qL = stride * (smooth(0, .56, t) - e);
    over.qR = stride * (smooth(.44, 1, t) - e);
    over.yL = .035 * Math.sin(Math.PI * clamp(t / .56));
    over.yR = .035 * Math.sin(Math.PI * clamp((t - .44) / .56));
    return t >= 1;
  });
}

// Open the elbows first, then let the palms find the fabric. On the
// back-step the hands peel away before the shoulders go out of reach.
export function cradle(actors, leaving = false) {
  const arms = actors.flatMap(a => ['L', 'R'].map(k => {
    const h = a.p.hands[k], from = a.p.cur, arm = 'a' + k;
    h.wrap = true;
    h.rate = 24;
    return {
      h, k, arm, over: a.st.over, s: k === 'L' ? -1 : 1,
      pitch: from[arm] ?? 0, spread: from[arm + 'z'] ?? 0,
      turn: from[arm + 'y'] ?? 0, bend: from['f' + k] ?? .2
    };
  }));
  return t => {
    const close = leaving ? 1 - t : t;
    for (const { h, k, arm, over, s, pitch, spread, turn, bend } of arms) {
      const u = close - (k === 'R' ? .04 : 0);
      h.w = leaving ? smooth(.22, .86, u) : smooth(.02, .71, u);
      const lift = smooth(.02, .86, u), w = leaving ? 1 : smooth(0, .68, u);
      over[arm] = lerp(pitch, .06 + .83 * lift, w);
      over[arm + 'z'] = lerp(spread, s * (.18 + .43 * Math.sin(Math.PI * lift)), w);
      over[arm + 'y'] = lerp(turn, s * (.06 + .22 * lift), w);
      over['f' + k] = lerp(bend, .21 + .46 * lift, w);
    }
  };
}

export async function rescueHug(g, line) {
  const { pl, juni } = g, dx = pl.pos.x - juni.pos.x, dz = pl.pos.z - juni.pos.z;
  const yaw = Math.atan2(dx, dz);
  const at = (d, t, arms) => step(g, pl, juni.pos.x + Math.sin(yaw) * d, juni.pos.z + Math.cos(yaw) * d, yaw, t, arms);
  juni.yaw = juni.yawT = yaw + Math.PI;
  const lean = () => ({ sz: .20, hz: .04, nz: .34, ny: .68, nx: .085, sx: .035 });
  const leave = [embrace(pl, lean()), embrace(juni, lean(), 'kneelhug')];
  // Tansy's palms on the scarf, Juniper's lower down, below the cape.
  hold(pl.p, juni.p, { L: [1.04, .81, .012, .04], R: [-.865, .81, .011, -.06], up: .28, wrap: .24 });
  hold(juni.p, pl.p, { L: [1.16, .19, .038], R: [-1.14, .21, .029], up: -.80, wrap: .24 });
  await at(.246, .82, cradle([pl, juni]));
  await line();
  // While stepping apart, Tansy draws her hands back to her face,
  // Juniper to her lap. Dropping both arms to neutral first made them
  // spring straight back up when the dialogue pose took over.
  const open = cradle([pl, juni], true);
  const fold = (a, u, pitch, turn, bend) => {
    const pose = a.st.over;
    for (const k of ['L', 'R']) {
      const arm = 'a' + k, side = k === 'L' ? -1 : 1;
      const w = smooth(.36, .95, u - (k === 'R' ? .04 : 0));
      pose[arm] = lerp(pose[arm], pitch, w);
      pose[arm + 'y'] = lerp(pose[arm + 'y'], side * turn, w);
      pose[arm + 'z'] = lerp(pose[arm + 'z'], side * .06, w);
      pose['f' + k] = lerp(pose['f' + k], bend, w);
    }
  };
  await at(.68, 1.08, u => {
    open(u);
    if (pl.p.expr === 'cry') fold(pl, u, 1.05, .35, 1.73);
    fold(juni, u, .50, .30, .80);
  });
  leave.forEach(release => release());
}

export async function familyHug(g, gp) {
  const { pl, juni, gran } = g;
  const leave = [
    embrace(pl, { nx: .02, nz: -.33, sx: .04, ny: -.51, sz: -.12 }),
    embrace(juni, { nx: .03, nz: .35, sx: .03, ny: .38, sz: .069 }),
    embrace(gran, { nx: -.11, nz: -.05, sx: .02, ny: -.24, sz: .035 })
  ];
  // Stagger all six elbows. The sisters meet across the back of the group,
  // leaving the outside shoulders clear for Gran.
  hold(gran.p, pl.p, { L: [.91, .84, .037, -.14], up: -.32, wrap: .24 });
  hold(gran.p, juni.p, { R: [-1.06, .58, .03], up: -.49, wrap: .31 });
  hold(pl.p, gran.p, { R: [-1.12, .29, .007], up: -.8, wrap: .24 });
  hold(pl.p, juni.p, { L: [1.10, .13, .029, -.08], up: -.6, wrap: .24 });
  hold(juni.p, gran.p, { L: [1.15, .73, .009, -.16], up: .13, wrap: .24 });
  hold(juni.p, pl.p, { R: [-1.02, .75, .006, -.42], up: .1, wrap: .24 });
  const family = [pl, juni, gran];
  await Promise.all([step(g, pl, gp.x + .15, gp.z + .24, .43, .7), step(g, juni, gp.x - .184, gp.z + .246, -.34, .76, cradle(family))]);
  await g.wait(2.5);
  await Promise.all([step(g, pl, gp.x + .25, gp.z + .60, .41, .78), step(g, juni, gp.x - .52, gp.z + .54, -.74, .86, cradle(family, true))]);
  leave.forEach(release => release());
}
// How the arms of everybody here are getting on: how short each hand falls, and how far into anybody else it is. For checking
export function howFar(all) {
  const r = []; for (const A of all) for (const k of ['L', 'R']) { const h = A.hands[k]; if (!h) continue; const c = A.J['hand' + k].getWorldPosition(V()), palm = A.palm(k, V()).clone(), t = (typeof h.p === 'function' ? h.p() : h.p).clone(); let near = 9, who = ''; for (const B of all) for (const j of ['L', 'R']) { if (B === A && j === k) continue; const e = B.J['fore' + j].getWorldPosition(V()), w = B.J['hand' + j].getWorldPosition(V()), y = w.clone().sub(e), u = clamp(c.clone().sub(e).dot(y) / y.lengthSq(), 0, 1.35), d = c.distanceTo(e.addScaledVector(y, u)); if (d < near) { near = d; who = B.who + j; } }
    let deep = 0; for (const B of all) { if (B === A) continue; B.limbs.fk(); const D = V(); for (const l of A.limbs.hp[k]) { const w = A.J['hand' + k].localToWorld(q.copy(l)).clone(); B.g.worldToLocal(w); deep = Math.max(deep, B.limbs.out(w, 0, D) * B.s); } }
    r.push(`${A.who}${k} miss ${(palm.distanceTo(t) * 100).toFixed(1)}cm deep ${(deep * 100).toFixed(1)}cm nearest ${who} ${(near * 100).toFixed(1)}cm`); } return r;
}
