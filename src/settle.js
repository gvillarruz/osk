import { V, clamp, lerp, angDiff, ease, smooth } from './util.js';
import { fwd } from './player.js';
import { onGround } from './people.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
// Sitting down beside somebody ------------------------------------------------------------------------------------------------------------
// It is a small thing to do and it takes a while. You go over; you wonder whether to; you nearly put a hand out, and don't; you get down,
// one leg at a time, and shuffle up until your shoulder is against theirs.
const REST = { off: 0, hy: 0, px: 0, hx: 0, hz: 0, ht: 0, sx: .04, sy: 0, sz: 0, nx: 0, ny: 0, nz: 0, lL: 0, lR: 0, kL: -.05, kR: -.05, tL: 0, tR: 0, lLz: -.02, lRz: .02, aL: .06, aR: .06, aLy: 0, aRy: 0, aLz: -.13, aRz: .13, fL: .24, fR: .24, uL: 0, uR: 0, wL: 0, wR: 0 };
const shape = (o, kid) => { const low = -(o.hip - o.th - .073), lap = { aL: .5, aR: .5, fL: .8, fR: .8, aLy: -.3, aRy: .3, aLz: -.06, aRz: .06 }, S = {
  stand: {},
  // Leaning over with both hands on the edge; a knee up; the other after it
  lean: { sx: .52, nx: -.30, aL: .95, aR: .95, fL: .25, fR: .25, hx: .10, lL: .10, lR: .10, kL: -.10, kR: -.10 },
  knee: { off: -.03, sx: .46, nx: -.30, lR: 1.42, kR: -1.85, tR: -.4, lL: -.16, kL: -.10, tL: -.25, aL: 1.0, aR: 1.0, fL: .25, fR: .25 },
  drag: { off: low * .62, sx: .40, nx: -.28, lR: .46, kR: -1.62, tR: -.9, lL: .55, kL: -1.62, tL: -.7, aL: .95, aR: .95, fL: .35, fR: .35 },
  kneel: { off: low, lL: .1, lR: .02, kL: -1.59, kR: -1.51, tL: -.95, tR: -.95, lLz: -.1, lRz: .1, sx: .08, ...lap },
  // Down on one knee, then on both heels, then on the floor
  half: { off: low, lL: .06, kL: -1.55, tL: -.95, lR: 1.50, kR: -1.52, tR: .02, lLz: -.08, lRz: .10, sx: .16, ...lap },
  squat: { off: -(o.hip - (kid ? .205 : .235)), lL: 2.0, lR: 2.04, kL: -2.24, kR: -2.28, tL: .22, tR: .22, lLz: -.08, lRz: .08, sx: .42, nx: -.18, aL: .55, aR: .55, fL: .35, fR: .35, aLz: -.30, aRz: .30 },
  plop: { ...onGround(o, 0, { fL: .70, fR: .64, tL: .12, tR: .06 }), lLz: -.07, lRz: .07, sx: .05, nx: .06, aL: -.25, aR: -.25, fL: .15, fR: .15, aLz: -.34, aRz: .34 },
  seat: { ...onGround(o, 1), lLz: -.05, lRz: .05, sx: .22, nx: .04, aL: .95, aR: .90, aLy: .10, aRy: -.10, aLz: -.20, aRz: .20, fL: .55, fR: .60 } }; for (const k in S) S[k] = { ...REST, ...S[k] }; return S; };
const bump = (u, a, b) => { const k = clamp((u - a) / (b - a)); return Math.sin(k * Math.PI) ** 2; };
// Somebody going from one shape to the next. Where they are and which way they face go along with it
export function limber(g, a, from = 'stand') {
  const P = a.p, S = shape(P.o, P.who === 'tansy');
  if (P.bf && P.who === 'tansy') {
    // Her knees and stocking toes meet the boards without the red soles.
    S.half.off -= .011;
    S.kneel.off -= .011;
  }
  const now = { ...S[from] }; a.held = true; a.goal = null; a.pose = 'sit'; a.st = { flat: true, free: true, over: now };
  return {
    S, async go(name, sec, { pos, yaw, e = ease.io, add, up = 0 } = {}) {
      const A = { ...now }, B = S[name], p0 = a.pos.clone(), y0 = a.yaw, dy = yaw == null ? 0 : angDiff(y0, yaw); let t = 0, end = false; a.pose = 'sit'; a.st = { flat: true, free: true, over: now };
      const put = u => { const k = e(u), x = add ? add(u) : null, b = Math.sin(g.t * 1.7) * .010; for (const n in REST) now[n] = lerp(A[n], B[n], k) + (x?.[n] || 0); now.sx += b; if (pos) { a.pos.lerpVectors(p0, pos, k); a.pos.y += Math.sin(u * Math.PI) * up; } if (yaw != null) a.yaw = a.yawT = y0 + dy * k; };
      const f = g.each(dt => { if (end) return; t += dt; put(Math.min(1, t / sec)); }); await g.wait(sec); end = true; g.off(f); put(1); for (const n in REST) now[n] = B[n];
    },
    // Both arms round the knees, and that is that
    done(o = {}) { a.pose = 'sit'; a.st = { flat: true, curl: 1, ...o }; }
  };
}
// Up on to something as high as the shin, hands first
export async function clamber(g, a, L, at, face) {
  const P = a.p, f = V(at.x - a.pos.x, 0, at.z - a.pos.z).normalize(), r = V(-f.z, 0, f.x), p0 = a.pos.clone(), m = p0.clone().lerp(at, .36), edge = k => at.clone().addScaledVector(f, .16).addScaledVector(r, k === 'L' ? -.13 : .13); a.yaw = a.yawT = yawTo(a.pos, at);
  for (const k of ['L', 'R']) P.reach(k, () => edge(k), { rate: 5, n: V(0, 1, 0) }); await L.go('lean', .75); g.audio.s('pat', { v: .35 }); m.y = p0.y + .02; await L.go('knee', .6, { pos: m }); g.audio.s('pat', { v: .5 }); const q = at.clone().addScaledVector(f, -.10); await L.go('drag', .55, { pos: V(q.x, lerp(p0.y, at.y, .72), q.z) }); P.letGo('L'); await L.go('kneel', .5, { pos: at.clone(), yaw: face }); P.letGo(); g.audio.s('pat', { v: .35 });
}
// A few steps on the knees
export async function shuffle(g, a, L, to, yaw, n = 2) { const d = 1 / n; await L.go('kneel', .42 * n + .1, { pos: to, yaw, e: x => x, add: u => { const w = Math.min(n - 1, Math.floor(u / d)), v = (u - w * d) / d, k = bump(v, 0, 1), s = w % 2 ? 1 : -1; return { [s > 0 ? 'lR' : 'lL']: .42 * k, off: .012 * k, sz: s * .09 * k, hz: -s * .05 * k, nz: -s * .05 * k }; } }); }
// Round on to one knee, on to the heels, and down
export async function sink(g, a, L, at, yaw, { slow = 1, hard = .5, from = 0 } = {}) {
  const P = a.p, s0 = a.yaw, dy = angDiff(s0, yaw); if (!from) await L.go('half', .55 * slow, { yaw: s0 + dy * .35 }); await L.go('squat', .60 * slow, { pos: at.clone(), yaw: s0 + dy }); const f = fwd(yaw), r = V(-f.z, 0, f.x), hand = k => () => a.pos.clone().addScaledVector(f, -.10).addScaledVector(r, k === 'L' ? -.21 : .21).add(V(0, .015, 0)); for (const k of ['L', 'R']) P.reach(k, hand(k), { rate: 7, n: V(0, 1, 0) });
  await L.go('plop', .38 * slow, { e: u => u * u }); g.audio.s('pat', { v: hard }); P.sqV = -2.6 * hard; await g.wait(.45 * slow);
}
// Closer. A push with both hands, a hop of the seat, and closer again
export async function scoot(g, a, L, d, n = 2) { const P = a.p; for (let i = 0; i < n; i++) { const to = a.pos.clone().add(d.clone().multiplyScalar(1 / n)), f = fwd(a.yaw), s = Math.sign(d.x * -f.z + d.z * f.x) || 1; await L.go('plop', .44, { pos: to, up: .028, add: u => { const k = bump(u, 0, 1); return { sz: s * .10 * k, sx: .10 * k, lL: -.10 * k, lR: -.10 * k, nz: -s * .07 * k }; } }); g.audio.s('pat', { v: .32 }); P.sqV = -.9; await g.wait(.30 + .12 * i); } }
// One knee up, then the other; arms round them; a breath
export async function curl(g, a, L, o) {
  const P = a.p;
  P.letGo('R');
  // The left palm still bears weight as the first knee comes up. Release
  // it before the seat pose takes over, so the hand can arc up to the shin.
  await L.go('seat', .75, { add: u => {
    if (u >= .29 && P.hands.L) P.letGo('L');
    return { lL: -.30 * bump(u, .25, 1), kL: .22 * bump(u, .25, 1) };
  } });
  L.done(o);
  await g.wait(.5);
}

// Swing dangling boots clear of the ledge before turning. From a floor
// sit, first unfold the knees. Finish with the hips over planted soles.
export async function riseFromSeat(g, actor, to, yaw, duration) {
  const { p, pos } = actor, { o } = p, from = pos.clone(), start = actor.yaw;
  const turn = angDiff(start, yaw), side = turn > 0 ? 1 : -1;
  const seated = { ...REST, ...p.cur }, over = {}, span = o.th + o.sh;
  const plant = to.clone().addScaledVector(fwd(yaw), -.26 * span * p.s);
  const hip = o.hip + seated.off, foot = o.h > 1.45 ? .080 : .056;
  const rim = actor.st.rim;
  actor.held = true;
  actor.st = { flat: !rim, free: true, over };
  let time = 0;
  const step = dt => {
    if (g.skipping) return;
    const u = clamp((time += dt) / duration);
    const clear = smooth(0, rim ? .25 : .42, u), turnIn = smooth(.16, .58, u);
    const tuck = smooth(.24, .58, u), stand = smooth(.56, .96, u);
    const push = bump(u, .16, .95), shift = smooth(.17, .61, u);
    const knee = .27 + (rim ? .42 : .20) * (1 - tuck) - .26 * stand;
    // Lift the hips while bringing the heels underneath. Folding over
    // both knees first traps the front of the cape between them.
    const y = hip + .15 * (rim ? bump(u, .02, .95) : push) + stand * (o.hip - hip);
    // Solve the legs below the actual hip, then restore that height.
    // Both feet leave the rim while she pivots on her seat.
    const lift = (rim ? .083 : .022) * bump(u, .07, .65) + .007 * bump(u, .28, 1.14);
    const legs = onGround(o, 1, {
      up: y - foot - .008 - lift,
      fL: knee + .07 * side * push, fR: knee - .07 * side * push,
      tL: (rim ? .36 : .08) * (1 - tuck), tR: (rim ? .32 : .10) * (1 - tuck), hx: .14 * push
    });
    legs.off += lift;
    for (const key in legs) over[key] = lerp(seated[key], legs[key], clear);
    over.lLz = -.08 + .06 * stand; over.lRz = -over.lLz;
    over.sx = .06 + .39 * push; over.nx = -.22 * push;
    over.sz = -.13 * side * push;
    const balance = bump(u, .30, 1);
    for (const k of ['L', 'R']) {
      const outer = (k === 'R' ? 1 : -1) === side;
      over['a' + k] = lerp(seated['a' + k], .05, clear) - .40 * push + (outer ? .78 : .30) * balance;
      over['a' + k + 'z'] = (k === 'R' ? 1 : -1) * (.15 + (outer ? .55 : .36) * push);
      over['f' + k] = lerp(.62, .2, clear) + .24 * balance;
    }
    pos.lerpVectors(from, plant, shift).lerp(to, stand);
    actor.yaw = start + turn * turnIn;
  };
  const update = g.each(step);
  await g.wait(duration);
  g.off(update);
  pos.copy(to);
  actor.yaw = actor.yawT = yaw;
  actor.pose = 'idle';
  actor.st = {};
  actor.held = false;
}

// Halfway between the two of them, at the height of their eyes
const ha = V(), hb = V(); export function heads2(g) { g.pl.p.J.head.getWorldPosition(ha); g.juni.p.J.head.getWorldPosition(hb); return ha.lerp(hb, .5); }
