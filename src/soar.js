// The end of the story, which is not about anything. After the soup they get on Osk's back, and nobody has to be found and nothing has to be mended,
// and they go right round everywhere they have ever been as fast as he can carry them. And then it asks where to next, and you can just say.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, hyp, ease, damp, dampAng, angDiff, TAU } from './util.js';
import { heightAt } from './terrain.js';
import { U } from './gfx.js';
import { ALLOFIT } from './field.js';
import { fwd } from './player.js';
import { Moths } from './creatures.js';
import { morrowPass } from './morrowPass.js';
import { DRAFT } from './newt.js';
import { RayFlock } from './skyray.js';
import { Flutter } from './flutter.js';
import { pondKit } from './pond.js';
import { Bloom, PAIRS } from './bloom.js';
import { Whale } from './whales.js';
import { Shoal } from './flyfish.js';
import { mantas } from './mantas.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z)), rnd = (a, b) => a + Math.random() * (b - a);
// Up over the hill behind the big tree, round Gran's roof, along the lane and across the top of the forest, down on to the pond, up through the
// islands, off the edge of the last of them, out over the sea, round the lamp, and home the long way
export const ROUND = [[-37, null, -88], [-29, null, -76], [-20, null, -62], [-10, 1.2, -48], [2, 27, -26], [22, 29, -6], [22, 31, 18], [-4, 32, 28], [-32, 31, 12], [-58, 31, -20], [-92, 36, -58], [-128, 44, -100], [-150, 48, -140], [-138, 42, -178], [-98, 40, -206], [-58, 31, -200], [-6.4, 5.6, -163.4], [13, 5.0, -150.5], [32, 10.5, -145.5], [50, 14, -140], [88, 26, -128], [124, 52, -148], [130, 82, -212], [92, 104, -270], [47, 113, -298], [21, 114, -340], [36, 120, -394], [60, 128, -446], [95, 130, -460], [134, 125, -460], [168, 121, -426], [204, 100, -404], [222, 62, -410], [214, 24, -440], [172, 8.6, -486], [106, 7.6, -512], [24, 7.8, -514], [-42, 10, -464], [14, 22, -404], [132, 34, -388], [178, 44, -392], [218, 52, -360], [212, 62, -304], [172, 78, -246], [140.4, 88, -193]];
const ORB = { x: 20, z: -170, r: 122, y: 92 };
export async function soar(g) {
  const { pl, juni, gran, osk, b } = g, P = pl.p, Q = juni.p, o = g.oskA, wl = g.water.level, lift = [];
  const pts = ROUND.map(([x, y, z], i) => { const gy = Math.max(heightAt(x, z), wl); return V(x, y == null ? gy : i === 3 ? gy + y : y, z); }); for (let k = 0; k < 4; k++) { const a = -.02 + k * .17; pts.push(V(ORB.x + Math.cos(a) * ORB.r, ORB.y, ORB.z + Math.sin(a) * ORB.r)); }
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 1400; const LEN = c.getLength(), at = pts.map((q, i) => { let k = i / pts.length, d = 1e9; for (let j = 0; j <= 900; j++) { const e = c.getPointAt(j / 900, lift.v ||= V()).distanceToSquared(q); if (e < d) { d = e; k = j / 900; } } return k; });
  // Everybody in their places
  g.stgKeep = true; g.stg.apply(ALLOFIT); g.sky.to('golden', .01); g.killY = -60; g.canCurl = false; g.oskScript = true; g.jRide = true; b.noBeam = true; pl.held = juni.held = true; juni.pose = 'ride'; pl.pose = 'idle'; pl.setMode('fly'); pl.st = {}; juni.st = {}; pl.fly.speed = 6; pl.fly.bank = 0; for (const q of [pl, juni]) { q.p.root.visible = true; q.p.letGo(); q.p.stop(); q.p.gaze = null; q.goal = q.auto = null; } osk.root.visible = true; osk.mood = 'happy'; osk.lookAt = false; g.brolly.visible = false; g.spark.follow = false; g.spark.set(1); P.glad = Q.glad = 1; g.ui.goal(); g.killY = -60;
  const pond = pondKit(g), leaf = new Flutter(g, 260, { leaf: true }), pet = new Flutter(g, 150, { glow: .1 }), rays = new RayFlock(g, [2.1, 2.6, 3.3, 4.6, 6.6, 1.3, 1.1]); rays.rays.slice(4).forEach(r => { r.away = true; });
  const FM = g.theMoth(), M = FM.root; FM.calm(); FM.lit(1); FM.scare = 0; FM.smoke.visible = false; M.visible = false; const court = new Moths(g.scene, 220); g.scope.o.push(court.m); court.u.amt.value = 0; court.u.rad.value = 17; court.u.sz.value = .3; court.u.op.value = .55;
  const S = { u: 0, s: 0, t: 0, v: 0, go: false, orb: 0, th: 0, ax: 0, ay: 0, moth: 0, arms: 0, armsT: 0, done: {} }, A = { p: V(), q: V(), F: V(), R: V() }, U3 = V(0, 1, 0), once = (k, f) => { if (!S.done[k]) { S.done[k] = 1; f(); } }, tq = V(), tw = V(), fp = V();
  { const y0 = pts[0].clone(); o.pos.copy(y0); c.getTangentAt(.002, A.q); o.yaw = Math.atan2(-A.q.x, -A.q.z); }
  // Round and over, for no reason
  const whee = (dir = Math.random() < .5 ? -1 : 1) => { if (pl.whirl || S.u > sea(68) && S.u < sea(290) || o.pos.y - Math.max(heightAt(o.pos.x, o.pos.z), wl) < 9) return; pl.whirl = { t: 0, d: 1.35, n: 1, dir }; g.audio.s('whoosh'); g.later(.2, () => g.oskV?.('joy', { v: .8 })); };
  // Morrow, and everybody she knows. She swims along under him with a shoal on either side; then goes right over the top of them, from one side to the other; and
  // then up beside him, as high as he is, to say hello properly
  const sea = m => at[33] + m / LEN, nw = g.newt, pass = morrowPass(g, S, A, at[33] * LEN);
  const NN = V(), shoal = new Shoal(g), wl2 = () => g.water.lv(nw.x, nw.z), mh = () => nw.local(0, 1.9, -6.6, V());
  const swim = () => { const q = c.getPointAt(Math.min(1, S.u + 30 / LEN)), l = c.getTangentAt(Math.min(1, S.u + 30 / LEN)), n = hyp(l.x, l.z), fx = l.x / n, fz = l.z / n; g.ferry.root.visible = true; g.ferry.root.position.set(q.x + fz * 5, wl - DRAFT, q.z - fx * 5); g.ferry.root.rotation.set(0, Math.atan2(-fx, -fz), 0); nw.begin('swim', 18); for (let i = 0; i < 6; i++) nw.step(1 / 60, { x: 0, y: 1, v: 18 });
    nw.auto = pass; shoal.start(() => ({ x: nw.x, z: nw.z, yaw: Math.atan2(-A.F.x, -A.F.z), sp: S.v, metres: S.s - at[33] * LEN })); };
  const over = () => { pass.launch(); g.audio.s('morrow', { v: .7 }); shoal.burst(7, 2.6); let wet = 0; const f = g.each(dt => { const s = nw.y; if (s > 6 && Math.random() < dt * 60) { const p = nw.local(rnd(-3, 3), .2, rnd(-6, 8), V()); g.fx.add(p, V(A.F.x * S.v, nw.vy * .3, A.F.z * S.v), 1.3, rnd(.05, .11), [1.5, 1.4, 1.2, .95], -9, .05); } if (!wet && s > 9) { wet = 1; } if (!nw.air && !nw.skim && wet) { g.off(f); shoal.burst(12, 4.2, .35); } }); };
  const hello = () => { pass.greet(); shoal.burst(8, 3); shoal.visit(() => o.pos, 30, 8.6); };
  // A whale, all the way out
  const breach = (x, z, yaw, s = 1.2) => { const w = new Whale(g, s), d = fwd(yaw); let u = 0; w.m.visible = true; g.audio.s('whale', { n: 7, v: .9 }); const sp = (k, n) => { const q = V(x + d.x * k, wl, z + d.z * k); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.random() * 6; g.fx.add(q.clone().add(V(Math.cos(a) * r, .3, Math.sin(a) * r)), V(Math.cos(a) * 6, 7 + Math.random() * 13, Math.sin(a) * 6), 1.8 + Math.random(), .3 + Math.random() * .8, [1.5, 1.35, 1.15, .7], -11, .5); } g.fx.ring(q, 11, 3.2); g.fx.ring(q, 17, 4.4); }; const f = g.each(dt => { const u0 = u; u += dt / 4.4; const k = lerp(-25, 25, u), vy = Math.cos(u * Math.PI) * 29 * Math.PI / 52; w.t += dt; w.m.position.set(x + d.x * k, wl - 11 + Math.sin(Math.min(1, u) * Math.PI) * 28, z + d.z * k); w.m.rotation.set(Math.atan(vy), yaw, smooth(.2, .9, u) * 1.4, 'YXZ'); w.u.uW.value.set(w.t * 1.6, .7, 0, .5 * Math.sin(u * 7)); if (u0 < .15 && u >= .15) { sp(-19, 90); g.audio.s('bigsplash', { v: .6 }); } if (u0 < .84 && u >= .84) { sp(18, 130); g.audio.s('bigsplash', { v: .9 }); } if (u >= 1) { w.m.visible = false; g.off(f); } }); };
  // Juniper sees the view first. Tansy follows her gaze across the
  // valley, then finds the line of flight again before the dive.
  const horizon = V(), horizon2 = V();
  const lookout = (target, delay) => {
    const u = S.u - delay / LEN;
    const turn = smooth(at[26], at[27] + .002, u) * smooth(at[29], at[28], u);
    return target.copy(o.pos).addScaledVector(A.F, 18).addScaledVector(A.R, -21 * turn)
      .addScaledVector(U3, 4.2 + 3 * turn);
  };
  const fly = g.each(dt => {
    if (S.orb && S.menu) S.mt += dt;
    S.t += dt; const h0 = Math.max(heightAt(o.pos.x, o.pos.z), wl), ground = S.u < at[3];
    // As fast as the hill makes him: slow going up, and very fast coming down
    const want = S.pilot ? S.pv : !S.go ? 0 : ground ? lerp(4, 15, smooth(0, at[3], S.u)) : S.orb ? 15 : S.u > sea(-6) && S.u < at[38] - .004 ? 18.5 : clamp(25.5 - A.q.y * 13 + (pl.whirl ? 3 : 0), 18.5, 41); S.v = damp(S.v, want, ground ? 1.6 : 1.1, dt); pl.fly.speed = S.v;
    if (S.pilot) S.pilot(dt); else if (!S.orb) { S.s = Math.min(LEN, S.s + S.v * dt); S.u = S.s / LEN; c.getPointAt(S.u, A.p); c.getTangentAt(S.u, A.q); if (S.u >= 1) { S.orb = 1; S.th = Math.atan2(A.p.z - ORB.z, A.p.x - ORB.x); } } else { S.th += dt * S.v / ORB.r; A.p.set(ORB.x + Math.cos(S.th) * ORB.r, ORB.y, ORB.z + Math.sin(S.th) * ORB.r); A.q.set(-Math.sin(S.th), 0, Math.cos(S.th)); }
    A.F.set(A.q.x, 0, A.q.z).normalize(); A.R.set(-A.F.z, 0, A.F.x);
    // Lean about on him if you like. There is nothing to hit
    const I = g.input, free = S.go && !ground && !S.pilot, steer = 1 - smooth(sea(60), sea(90), S.u) + smooth(sea(291), sea(318), S.u),
      low = smooth(6, 16, A.p.y - h0); S.ax = damp(S.ax, free ? I.x * steer * 7 : 0, 1.8, dt); S.ay = damp(S.ay, free ? -I.y * steer * 4 * low : 0, 1.8, dt); o.pos.copy(A.p).addScaledVector(A.R, S.ax); if (ground) o.pos.y = lerp(g.phys.floor(o.pos.x, A.p.y + 2, o.pos.z).y, A.p.y, smooth(at[3] - .004, at[3], S.u)); else { const w = smooth(at[3], at[3] + .01, S.u); o.pos.y += (S.ay + Math.sin(S.t * .9) * (S.pilot ? .12 : .5)) * w; o.pos.y = Math.max(o.pos.y, Math.max(heightAt(o.pos.x, o.pos.z), wl) + lerp(.2, 2.4, w)); }
    if (S.go && (I.h?.jump || I.h?.click || I.h?.tap) && !ground && !S.pilot) whee(I.x < -.2 ? -1 : I.x > .2 ? 1 : undefined);
    const ny = Math.atan2(-A.q.x, -A.q.z), u2 = Math.min(1, S.u + .012), q2 = S.orb ? tw.set(-Math.sin(S.th + .14), 0, Math.cos(S.th + .14)) : c.getTangentAt(u2, tw); o.yaw = dampAng(o.yaw, ny, S.pilot ? 9 : ground ? 6 : 3, dt); osk.root.rotation.y = o.yaw; pl.fly.bank = damp(pl.fly.bank || 0, ground ? 0 : S.pilot ? S.pb : clamp(angDiff(ny, Math.atan2(-q2.x, -q2.z)) * 1.8 - I.x * steer * .28, -.75, .75), 2.4, dt);
    osk.update(dt, ground ? { pose: 'stand', speed: S.v } : { pose: 'fly', pitch: Math.asin(clamp(A.q.y, -1, 1)) * .85, bank: pl.fly.bank, flap: S.pilot ? S.pf : A.q.y > .12 || S.u < at[4] ? .75 : S.orb ? .22 : 0, look: S.pilot && S.pl ? S.pl : pass.gaze() }); if (osk.beat > .12) g.audio.s('flap', { v: .32 }); g.audio.ambient('fly', ground ? 0 : clamp((S.v - 10) / 60, .04, .34)); pl.spin(dt);
    // Both girls balance against the turn. Juniper follows a little later.
    S.arms = damp(S.arms, S.armsT, 2.7, dt);
    S.rearArms = damp(S.rearArms || 0, S.arms, 7, dt);
    pl.st = { spread: S.arms, bank: pl.fly.bank };
    juni.st = { spread: S.rearArms, bank: pl.fly.bank };
    U.uClear.value = damp(U.uClear.value, S.go ? lerp(.95, .72, smooth(12, 80, o.pos.y - h0)) : 1, .8, dt);
    // The First Moth, in the daylight, going the same way for a while
    if (S.moth) { S.mk = damp(S.mk || 0, 1, .45, dt); const e = 1 - S.mk, a = .55; fp.copy(A.p).addScaledVector(A.F, 30 * a + 12 - e * 90).addScaledVector(A.R, 27 + e * 46).add(V(0, 7 + Math.sin(S.t * .5) * 2 + e * 26, 0)); const yo = M.rotation.y; if (!M.visible) { M.visible = true; M.position.copy(fp); M.rotation.y = ny; FM.v?.set(0, 0, 0); } else { M.position.lerp(fp, 1 - Math.exp(-dt * 2.2)); M.rotation.y = dampAng(yo, ny, 2, dt); } FM.update(dt, { pose: Math.sin(S.t * .7) > .2 ? 'glide' : 'fly', flap: .35, rate: .85, eyes: 1, bank: pl.fly.bank * .6 }); if (FM.beat) g.audio.s('beat', { v: .12 }); court.u.c.value.copy(M.position); court.u.amt.value = S.mk * .9; court.u.tail.value.copy(A.F).multiplyScalar(-14); }
    // What he stirs up. Leaves off the tops of the trees, light off the top of the water
    if (free && S.v > 6) { const gy = heightAt(o.pos.x, o.pos.z), over = o.pos.y - Math.max(gy, wl); if (gy > wl + .5 && over < 34 && Math.random() < dt * 22) { const a = rnd(0, TAU), r = rnd(2, 13), x = o.pos.x + Math.cos(a) * r - A.F.x * 6, z = o.pos.z + Math.sin(a) * r - A.F.z * 6; leaf.add(V(x, Math.max(heightAt(x, z) + 3, o.pos.y - rnd(4, 14)), z), V(A.F.x * S.v * .5 + rnd(-2, 2), rnd(2, 6), A.F.z * S.v * .5 + rnd(-2, 2)), .34, ['#ff9a3c', '#ffcf4a', '#e2562c', '#d8e06a'][Math.random() * 4 | 0], 6); }
      if (gy < wl - .3 && over < 9) for (const sd of [-1, 1]) if (Math.random() < dt * 34) { const p = V(o.pos.x + A.R.x * sd * 5.4, wl + .1, o.pos.z + A.R.z * sd * 5.4); g.fx.add(p, V(A.R.x * sd * rnd(1, 4) + A.F.x * 5, rnd(2.5, 6), A.R.z * sd * rnd(1, 4) + A.F.z * 5), 1.0, rnd(.05, .15), [1.7, 1.5, 1.2, .9], -9, .3); if (Math.random() < .3) g.fx.ring(p, 2.6, 1.6); } }
  });
  const fish = g.each(dt => shoal.update(dt));
  // The pond opens under them, all the way across
  pond.pads.concat(pond.flowers).forEach((q, i) => { let hit = false; const f = g.each(() => { if (hit) return; const f2 = (q.x - o.pos.x) * A.F.x + (q.z - o.pos.z) * A.F.z, r2 = Math.abs((q.x - o.pos.x) * A.R.x + (q.z - o.pos.z) * A.R.z); if (S.u > at[15] && S.u < at[21] && f2 < 13 && f2 > -30 && r2 < 46) { hit = true; g.off(f); g.later(r2 * .018, () => { const B = new Bloom(g, q, q.flower ? q.pair : PAIRS[i % 6], pet); pond.run = i % 8; B.fl = 1; pond.blooms.set(q, B); B.cv = q.flower ? 0 : 13; if (i % 3 === 0) g.audio.s('bloom', { n: i % 8, first: true }); g.fx.ring(V(q.x, wl, q.z), q.r * 2.3, 1.9); pet.burst(V(q.x, wl + .5, q.z), 7, [PAIRS[i % 6][0], PAIRS[i % 6][1]], { r: q.r * .5, up: 5, out: 2, s: .3, l: 6 }); }); } }); });
  // Pictures ---------------------------------------------------------------------------------------------------------------------------------------
  const P1 = V(), L1 = V(), H1 = V(), H2 = V(), face = () => { P.J.head.getWorldPosition(H1); Q.J.head.getWorldPosition(H2); return H1.lerp(H2, .45); }, near = (f, r, h, ly = -.12) => { const c0 = face(); P1.copy(c0).addScaledVector(A.F, f).addScaledVector(A.R, r).addScaledVector(U3, h); L1.copy(c0).add(tw.set(0, ly, 0)); }, tall = () => g.gfx.cam.aspect < .8, mor = (f, r, h, lf, lr, lh) => { P1.set(nw.x, wl2(), nw.z).addScaledVector(A.F, f).addScaledVector(A.R, r).addScaledVector(U3, h); L1.set(nw.x, wl2(), nw.z).addScaledVector(A.F, lf).addScaledVector(A.R, lr).addScaledVector(U3, lh); }, put = (f, r, h, lf, lr, lh) => { P1.copy(o.pos).addScaledVector(A.F, f).addScaledVector(A.R, r).addScaledVector(U3, h); L1.copy(o.pos).addScaledVector(A.F, lf).addScaledVector(A.R, lr).addScaledVector(U3, lh); };
  // Pan toward the island without letting a nearby garden pull the
  // riders out of frame as they pass it. Limit the offset in the camera
  // plane, so a distant landmark and a near one share the same framing.
  const view = V(), offset = V();
  function island(landmark, weight) {
    const aspect = g.gfx.cam.aspect;
    if (aspect < 1) P1.lerp(o.pos, 1 - Math.min(2, 1 / aspect));
    view.copy(o.pos).sub(P1);
    view.y += 1;
    const distance = view.length();
    view.normalize();
    offset.copy(L1).lerp(landmark, weight).sub(P1);
    const depth = offset.dot(view);
    offset.addScaledVector(view, -depth);
    const radius = Math.max(.001, offset.length());
    const limit = .25 * Math.min(1.35, aspect);
    const turn = limit * Math.tanh(radius / (Math.max(distance * .5, depth) * limit));
    L1.copy(P1).addScaledVector(view, distance).addScaledVector(offset, distance * turn / radius);
  }
  const [HI, MI, BI] = b.isles.map(I => V(I.pos.x, I.y + 5, I.pos.z)), K = [[0, (k, e) => put(lerp(13, 15, k), lerp(5.5, 7, e), lerp(1.0, .9, k), -1, 0, 2.6), 50, 54], // through the long grass, straight at you
    [at[3] - .004, (k, e) => put(lerp(-11, -17, e), lerp(3.5, 0, e), lerp(3.6, 6.4, e), 40, 0, lerp(4, -2, e)), 62, 70], // and over the top, and there it all is
    [at[5], (k, e) => near(lerp(3.0, 2.5, e), lerp(-5.6, -3.6, e), lerp(1.5, .7, e)), 50, 44], // the two of them, and the roofs going round behind
    [at[8], (k, e) => put(lerp(-22, -17, e), lerp(12, -5, e), lerp(13, 9, e), 34, 0, -9), 58, 62], // the lane, and the whole forest in its autumn colours
    [at[12] - .006, (k, e) => put(lerp(4, 10, e), lerp(20, 13, e), lerp(11, 9, e), 4, 0, 0), 50, 46], // banking round the great tree
    [at[14], (k, e) => put(lerp(-13, -15, e), lerp(-4, 3, e), lerp(7.4, 4.4, e), 26, 0, lerp(-7, 1.2, e)), 60, 60], // down
    [at[16] + .004, (k, e) => put(lerp(15, 10, e), lerp(16, 12, e), lerp(2.6, 3.0, e), 0, 0, 1.2), 50, 46], // on to the water
    [at[19] + .004, (k, e) => near(lerp(3.4, 2.7, e), lerp(4.6, 3.4, e), lerp(1.5, .9, e), -.2), 56, 50], // both of them, arms out
    [at[20] - .006, (k, e) => put(lerp(-19, -13, e), lerp(-7, 4, e), lerp(-5, 1, e), 26, 0, lerp(13, 8, e)), 58, 62], // up
    [at[23], (k, e) => { put(lerp(-22, -15, e), lerp(9, 5, e), lerp(9, 6, e), 30, 0, 0); island(HI, .72); }, 58, 54], // in among the islands
    [at[24] + .004, (k, e) => { P1.set(HI.x + 11.5, HI.y - 2.6 + e * 1.4, HI.z + 3); L1.copy(o.pos).lerp(MI, tall() ? .04 : .16); }, 50, 56], // from the heron's garden, as they go by
    [at[25] + .012, (k, e) => { put(lerp(-19, -14, e), lerp(-8, -5, e), lerp(7, 5, e), 30, 0, 0); island(MI, .7); }, 58, 52],
    [at[27] - .004, (k, e) => {
      // Ride the high side of the bank. A world-horizontal angle looks
      // through the raised flight leaves and hides Juniper at the mill.
      L1.copy(face());
      offset.set(lerp(-2.59, -2.12, e), lerp(1.09, .84, e), lerp(-1.76, -2.11, e));
      const distance = offset.length() * (tall() ? 1.16 : 1);
      offset.transformDirection(osk.J.body.matrixWorld);
      P1.copy(L1).addScaledVector(offset, distance);
      L1.y -= .09;
    }, 49, 43],
    [at[28] + .012, (k, e) => { put(lerp(-18, -13, e), lerp(-6, -9, e), lerp(6, 8, e), 30, 0, 0); island(BI, .6); }, 58, 56],
    [at[30], (k, e) => put(lerp(-9.5, -11, e), lerp(0, 0, e), lerp(5.4, 7.4, e), 22, 0, lerp(-2, -15, e)), 62, 78], // and off the edge
    [sea(-24), (k, e) => put(lerp(-15, -11, e), lerp(9, 4, e), lerp(6, 5.4, e), 18, lerp(-3, -4, e), lerp(-7, -9, e)), 62, 58], // the sea, and who should be in it
    // Skim just above the swell with the first fish, then pull back to reveal the whole school.
    [sea(9), (k, e) => mor(lerp(3.1, 5.6, e), lerp(-10.3, -12.4, e), lerp(1.18, 2.52, e),
      lerp(1.4, 2.6, k), lerp(-6.95, -5.9, e), .74 + 1.56 * Math.sin(k * 2.85)), 49, 56],
    [sea(62), (k, e) => mor(lerp(12.5, 9.5, e), lerp(-4.4, -1.6, e), lerp(1.5, 2.1, e), -1, lerp(1, .6, e), lerp(2.5, 3.1, e)), 54, 50], // all of them at once, coming straight at you
    [sea(120), (k, e) => put(lerp(15, 13, e), lerp(3.4, .6, e), lerp(-3.6, -2.8, e), 1, lerp(-2, 1, e), lerp(1.2, 7.8, e)), 66, 73], // over the top
    [sea(169), (k, e) => near(lerp(3.6, 3.2, e), lerp(-2.7, -2.0, e), lerp(.2, .05, e), .05), 50, 46], // dripped on
    [sea(184), (k, e) => put(lerp(-14, -11, e), lerp(-5, -8, e), lerp(4.2, 5, e), 16, 7, -5.5), 58, 56], // down on the other side
    [sea(222), (k, e) => mor(lerp(8, 9.5, e), lerp(8.5, 7, e), lerp(1.5, 3.4, e), 0, -3, lerp(1.6, 5.4, e)), 60, 58], // and up
    [sea(243), (k, e) => { osk.snout(-1.6, 0, P1, NN); P1.y += .1; L1.copy(P1).addScaledVector(A.R, tall() ? .12 : .5).addScaledVector(U3, tall() ? .35 : .25); P1.addScaledVector(A.F, lerp(6.2, 5.0, e) * (tall() ? 1.22 : 1)).addScaledVector(A.R, lerp(-1.3, -.4, e)).addScaledVector(U3, lerp(1.5, 1.9, e)); }, 46, 41], // a call and an answer
    [sea(270), (k, e) => put(lerp(-12, -17, e), lerp(-8, -12, e), lerp(5, 8, e), 20, 10, -6), 58, 58], // and down again, with everybody
    [sea(333), (k, e) => mor(lerp(13, 17, e), lerp(9, 7, e), lerp(1.5, 2.3, e), -2, -4, lerp(4.2, 6.2, e)), 58, 60], // as far as the lamp
    [at[38], (k, e) => tall() ? put(lerp(-20, -24, e), lerp(3, 5, e), lerp(6, 9, e), 24, lerp(.5, 2.5, e), lerp(4, 1, e)) : put(lerp(-20, -26, e), lerp(8, 15, e), lerp(6, 10, e), 30, lerp(0, 8, e), lerp(5, 2, e)), 54, 56], // round the lamp
    [at[41], (k, e) => near(lerp(3.6, 3.1, e), lerp(-1.9, -1.3, e), lerp(.35, .2, e), -.08), 42, 37], // close, and quieter
    [at[43] - .01, (k, e) => put(lerp(-15, -34, e), lerp(-5, -17, e), lerp(6, 15, e), 46, lerp(4, 12, e), lerp(-6, -17, e)), 54, 62]]; // that's everywhere
   const shot = (p, l) => {
    if (S.orb && S.menu) { // Round and round, slowly, while you make your mind up
      const t = S.mt, m = Math.floor(t / 15) % 3, k = (t % 15) / 15, dn = tall() ? -9 : -10, sd = tall() ? 0 : -12; if (m === 0) put(lerp(-23, -18, k), lerp(-9, -13, k), lerp(8, 5.5, k), 40, 10 + sd * 1.6, -12 + dn); else if (m === 1) near(lerp(4.2, 3.8, k), lerp(-2.6, -3.8, k), lerp(.3, .8, k), tall() ? -1.5 : -.9); else put(lerp(13, 17, k), lerp(14, 10, k), lerp(3, 6, k), sd * .4, 0, tall() ? -5 : -3.4); if (g.cam.shot) { g.cam.shot.segment = K.length + m; g.cam.shot.f0 = g.cam.shot.f1 = [58, 42, 50][m]; }
    } else { let i = 0; while (i < K.length - 1 && S.u >= K[i + 1][0]) i++; const a = K[i][0], z = K[i + 1]?.[0] ?? 1.0, k = clamp((S.u - a) / (z - a)); K[i][1](k, ease.io(k)); if (g.cam.shot) { g.cam.shot.segment = i; g.cam.shot.f0 = g.cam.shot.f1 = lerp(K[i][2], K[i][3], k); } }
    if (!S.pilot) P1.y = Math.max(P1.y, g.water.lv(P1.x, P1.z) + .9, g.phys.height(P1.x, P1.z) + (S.u < at[3] ? .55 : 1.6)); p.copy(P1); l.copy(L1);
  };
  // Not many words. There is no need
  const I0 = g.input.mode;
  const say = (who, t, e) => { g.say(who, t, e); const id = g.sayId; g.later(2.1 + t.length * .05, () => { if (g.sayId === id) g.hush(); }); }, L = [[at[3] + .004, () => { P.setFace('shout'); Q.setFace('laugh'); say('Tansy', 'WHEEEEEEE!', 'shout'); g.oskV?.('joy', { v: 1 }); }], [at[5] + .01, () => { S.armsT = 0; Q.setFace('laugh'); P.setFace('laugh'); }], [at[9], () => { if (!pl.whirl) g.ui.hint(I0 === 'touch' ? 'Lean with your thumb. Tap to loop the loop' : '{move} to lean. {jump} to loop the loop', 6); }], [at[12], () => g.audio.s('sprout')], [at[14] + .01, () => say('Tansy', 'The POND! Lower, Osk! LOWER!', 'joy')], [at[17], () => { S.armsT = 1; P.setFace('laugh'); Q.setFace('laugh'); pond && g.frogs?.F.forEach((f, i) => g.later(i * .12, () => g.frogs.croak(f, .5))); }], [at[19] + .012, () => say('Tansy', 'Hello, frogs! GOODBYE, frogs!', 'laugh')], [at[22], () => { S.armsT = 0; P.setFace('wow'); Q.setFace('joy'); }], [at[25], () => say('Juniper', 'Look at it, Tansy. Look at ALL of it.', 'joy')], [at[26] - .004, () => {
    Q.gaze = () => lookout(horizon, 0);
    P.gaze = () => lookout(horizon2, 10);
  }], [at[28] + .004, () => { S.armsT = 1; Q.setFace('laugh'); P.setFace('joy'); }], [at[29], () => { P.gaze = Q.gaze = null; }], [at[30] + .003, () => { S.armsT = 0; P.setFace('shout'); Q.setFace('shout'); g.say('Juniper', 'HOLD OOOOOON!', 'shout'); g.audio.s('whoosh'); g.later(2.4, () => g.hush()); }], [at[31] + .016, () => { if (!S.rolled) whee(1); }], [sea(-34), () => { swim(); P.gaze = Q.gaze = mh; }], [sea(10), () => say('Tansy', 'MORROW! Juni, LOOK, she’s brought FRIENDS!', 'joy')], [sea(66), () => { S.armsT = 1; P.setFace('laugh'); Q.setFace('laugh'); g.audio.s('morrow'); }], [sea(94), () => { S.armsT = 0; }], [sea(122), () => { over(); P.setFace('wow'); Q.setFace('wow'); }], [sea(138), () => say('Tansy', 'She’s going OVER us!', 'shout')], [sea(165), () => { P.setFace('laugh'); Q.setFace('laugh'); g.oskV?.('chuff', { v: .9 }); }], [sea(224), () => hello()], [sea(246), () => { P.setFace('joy'); Q.setFace('soft'); }], [sea(266), () => say('Tansy', 'Hello, Morrow.', 'happy')], [sea(292), () => { P.setFace('laugh'); Q.setFace('laugh'); shoal.burst(13, 4.4, .5); breach(o.pos.x + A.F.x * 78 - A.R.x * 12, o.pos.z + A.F.z * 78 - A.R.z * 12, yawTo(V(), A.F) + .5, 1.25); }], [sea(312), () => { say('Tansy', 'AGAIN! Again, again, again!', 'laugh'); g.oskV?.('joy', { v: 1 }); }], [sea(318), () => { nw.launch(9); shoal.burst(9, 3); }], [sea(346), () => { nw.launch(10); shoal.burst(9, 3); }], [at[38] - .002, () => { P.gaze = Q.gaze = null; shoal.stop(); }], [at[38], () => { pass.finish(); b.setBeacon(1); g.audio.s('gong'); }], [at[40], () => { S.moth = 1; }], [at[41] + .004, () => { P.setFace('soft'); Q.setFace('soft'); }], [at[42] - .004, () => { say('Tansy', 'Juni?', 'tender'); }], [at[42] + .012, () => say('Juniper', 'Mm?', 'soft')], [at[42] + .022, () => { say('Tansy', 'Nothing.', 'happy'); }], [at[43], () => { S.armsT = 1; P.setFace('happy'); Q.setFace('happy'); g.audio.s('big'); }]]; let li = 0;
  const beat = g.each(() => { if (pl.whirl) S.rolled = true; while (li < L.length && S.u >= L[li][0]) { const f = L[li++][1]; f(); } });
  // The tune knows where they are, more or less
  const cues = [[at[3], 'W'], [at[14], 'R'], [at[22], 'K'], [at[30], 'X'], [at[42], 'Z']]; let ci = 0; const band = g.each(() => { if (ci < cues.length && S.u >= cues[ci][0]) g.audio.play('soar', cues[ci++][1]); });
  await g.scene_(async () => {
    // One last deadline from Gran
    for (const a of [pl, juni]) a.p.setFace('happy'); g.audio.play('soar', 'L'); g.audio.level(.8, .1); { const gp = g.at(pts[0].x - 4.2, pts[0].z + 1.4); gran.p.root.visible = true; gran.held = false; gran.st = {}; gran.goal = null; gran.pose = 'idle'; gran.put(gp.x, null, gp.z, yawTo(gp, pts[0])); gran.p.setFace('joy'); gran.p.gaze = null; }
    g.shot(V(), V(), V(), V(), 1, ease.io, 44, 40); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 9)); near(lerp(4.0, 3.3, e), lerp(2.2, 1.5, e), lerp(.5, .15, e), -.1); p.copy(P1); l.copy(L1); }, 60, 46, 40); g.cam.shot.low = 1; await g.wait(.1); g.fade(0, 1.4); await g.wait(1.9); gran.pose = 'wave'; g.shot(o.pos.clone().addScaledVector(A.F, -9).addScaledVector(A.R, -7).add(V(0, 2.4, 0)), o.pos.clone().addScaledVector(A.R, -1).add(V(0, 2.2, 0)), o.pos.clone().addScaledVector(A.F, -10).addScaledVector(A.R, -7.4).add(V(0, 2.6, 0)), o.pos.clone().addScaledVector(A.R, -1).add(V(0, 2.2, 0)), 5, ease.io, 50, 48); g.say('Gran', 'Back by breakfast!', 'joy'); await g.wait(1.9); g.hush(); osk.play?.('shake', { d: 1 }); g.oskV?.('joy', { v: 1 }); await g.wait(.9);
    g.ui.bars(false); g.ui.solo(true); document.getElementById('skip').hidden = false; S.go = true; g.sky.to('glory', 7); g.audio.level(1.15, 1.5); P.setFace('joy'); Q.setFace('joy'); g.camFn(shot, 1e5, 52, 52); g.cam.shot.low = 1; g.later(.3, () => g.audio.s('grass')); g.fx.burst(o.pos.clone().add(V(0, .5, 0)), 40, [1.6, 1, .4], 4, .08);
    await g.until(() => g.skipping || S.orb); if (g.skipping) { S.s = LEN; S.u = 1; S.moth = 1; S.mk = 1; pl.whirl = null; while (li < L.length) li++; ci = cues.length; g.sky.set('glory'); g.audio.play('soar', 'Z'); pass.finish(); shoal.stop(true); P.gaze = Q.gaze = null; }
  }, 'breakfast');
  // And once more, a long way up, with somebody else
  const sky = await mantas(g, { S, A, ORB, rays, near, put, tall, face, P1, L1, FM, court });
  g.cut = true; g.ui.hud(false); g.ui.bars(false); g.hush(); pl.held = juni.held = true; g.ui.hint?.(''); S.menu = 1; S.mt = 0; S.armsT = 1; g.camFn(shot, 1e6, 52, 52); g.cam.shot.low = 1; g.audio.level(.9, 3);
  void sky; void fly; void beat; void band; void fish;
  // Off they go again, from exactly here
  return { here: () => ({ p: o.pos.clone(), yaw: o.yaw, v: Math.max(15, S.v) }) };
}
