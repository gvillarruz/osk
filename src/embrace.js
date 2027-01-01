// Holding somebody. Each hand is given its own place on the other person's back, worked out from the shape of that person as she is now,
// so that arms go round and hands lie flat, and no two hands ever want the same bit of cardigan.
import { V, clamp, lerp, angDiff } from './util.js';
const q = V(), HALF = Math.PI / 2;
// A place on somebody. turn: 0 is her front, 1 her right-hand side, 2 the middle of her back, -1 her left. h: 0 at the waist, 1 at the neck
export function place(P, turn, h, pad = 0) {
  const L = P.limbs, az = turn * HALF, s = Math.sin(az), c = Math.cos(az), p = V(), n = V(), f = V(), w = Math.sign(turn) || 1, cape = L.cape ? .046 * clamp((h - .30) / .2) * clamp((1.02 - h) / .12) : 0;
  const bone = h > .52 ? 'chest' : h > .22 ? 'spine' : 'hips', at = () => { const y = lerp(L.y0, L.y1, h), r = L.body.at(h, az > Math.PI ? az - 2 * Math.PI : az) + .010 + cape + pad, J = P.J[bone]; J.updateWorldMatrix(true, false); J.localToWorld(p.set(s * r, y, -c * r).sub(L.bind[bone])); n.set(s, 0, -c).transformDirection(J.matrixWorld); f.set(c * w, .28, s * w).transformDirection(J.matrixWorld); return p; };
  return { p: at, n: () => n, f: () => f };
}
// hold(who, whom, { L: [turn, h], R: [turn, h] }). If they are face to face her left hand goes round the other's right side
export function hold(A, B, o = {}) { for (const k of ['L', 'R']) if (o[k]) { const [turn, h, pad = 0] = o[k], s = place(B, turn, h, pad); A.reach(k, s.p, { n: s.n, f: s.f, rate: o.rate || 4.5, up: o.up ?? -.30 }); } return () => A.letGo(); }
// The last half step, so that there is no daylight between them
export function closeIn(g, a, x, z, yaw, d = .7) { const p0 = a.pos.clone(), y0 = a.yaw; let t = 0; a.held = true; const f = g.each(dt => { t = Math.min(1, t + dt / d); const e = t * t * (3 - 2 * t); a.pos.x = lerp(p0.x, x, e); a.pos.z = lerp(p0.z, z, e); a.yaw = a.yawT = y0 + angDiff(y0, yaw) * e; if (t >= 1) g.off(f); }); return () => { g.off(f); a.held = false; }; }
// How the arms of everybody here are getting on: how short each hand falls, and how far into anybody else it is. For checking
export function howFar(all) {
  const r = []; for (const A of all) for (const k of ['L', 'R']) { const h = A.hands[k]; if (!h) continue; const c = A.J['hand' + k].getWorldPosition(V()), palm = A.palm(k, V()).clone(), t = h.p().clone(); let near = 9, who = ''; for (const B of all) for (const j of ['L', 'R']) { if (B === A && j === k) continue; const e = B.J['fore' + j].getWorldPosition(V()), w = B.J['hand' + j].getWorldPosition(V()), y = w.clone().sub(e), u = clamp(c.clone().sub(e).dot(y) / y.lengthSq(), 0, 1.35), d = c.distanceTo(e.addScaledVector(y, u)); if (d < near) { near = d; who = B.who + j; } }
    let deep = 0; for (const B of all) { if (B === A) continue; B.limbs.fk(); const D = V(); for (const l of A.limbs.hp[k]) { const w = A.J['hand' + k].localToWorld(q.copy(l)).clone(); B.root.worldToLocal(w); deep = Math.max(deep, B.limbs.out(w, 0, D)); } }
    r.push(`${A.who}${k} miss ${(palm.distanceTo(t) * 100).toFixed(1)}cm deep ${(deep * 100).toFixed(1)}cm nearest ${who} ${(near * 100).toFixed(1)}cm`); } return r;
}
