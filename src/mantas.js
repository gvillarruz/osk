// The very last thing. Something slides over them on the way home, as big as a house, and sings; and Osk, who hardly ever sings, sings back. So up they go after it,
// through the top of the morning, and out on to an ocean made of cloud, and for a while there are eight of them, and nobody is in front
import * as THREE from 'three';
import { V, clamp, lerp, smooth, hyp, ease, damp, angDiff, TAU } from './util.js';
import { U } from './gfx.js';
import { CloudSea } from './cloudsea.js';
import { aboveClouds } from './wonder.js';
const rnd = (a, b) => a + Math.random() * (b - a);
// Where each of them likes to be: how far on, how far to the right of him, and how high
const SLOT = [[-15, 25, 1.0], [14, 9.5, .7], [11, -12.5, .5], [-7, 17.5, 1.0], [-11, -24, 1.6], [-24, -13, 1.2], [19, -2.6, 2.0]];
export async function mantas(g, c) {
  const { pl, juni, osk, b } = g, { S, A, ORB, rays, near, put, tall, face, P1, L1 } = c, o = g.oskA, P = pl.p, Q = juni.p, R = rays.rays, BIG = R[4], UP = V(0, 1, 0), sunD = U.uSunDir.value, big = b.isles[1], W = big.pos;
  const C = new CloudSea(g, 100), e = V(.909, 0, -.416), n = V(.416, 0, .909); C.u.isle.value.set(W.x, W.z, 0, 15); const say = (who, t, f) => g.say(who, t, f);
  // The way across: long lazy bends, past the island with the windmill on it, and on towards the sun. And how high the cloud stands, all along it, without the lumps
  const pts = [[-600, 0], [-510, 16], [-420, -15], [-330, 17], [-240, -16], [-150, 12], [-70, 0], [0, 0], [80, 0], [170, 12], [260, -14], [360, 10], [460, 0], [600, 0], [760, 0]].map(([a, d]) => V(W.x + e.x * a + n.x * d, 0, W.z + e.z * a + n.z * d)), cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); cv.arcLengthDivisions = 900; const LEN = cv.getLength(), M = 680, lev = new Float32Array(M + 1), tq = V(), tn = V();
  { const raw = new Float32Array(M + 1); for (let i = 0; i <= M; i++) { cv.getPointAt(i / M, tq); cv.getTangentAt(i / M, tn); let h = 0; for (const d of [-4, 0, 4]) h = Math.max(h, C.top(tq.x - tn.z * d, tq.z + tn.x * d)); raw[i] = h; } for (let i = 0; i <= M; i++) { let s = 0, w = 0; for (let j = -26; j <= 26; j++) { const k = Math.exp(-j * j / 190); s += raw[clamp(i + j, 0, M)] * k; w += k; } lev[i] = s / w; } }
  const level = s => { const q = clamp(s / LEN) * M, i = Math.min(M - 1, Math.floor(q)); return lerp(lev[i], lev[i + 1], q - i); }, mill = (() => { let best = 1e9, s = 0; for (let i = 0; i <= M; i++) { cv.getPointAt(i / M, tq); const d = hyp(tq.x - W.x, tq.z - W.z); if (d < best) { best = d; s = i / M * LEN; } } return s; })();
  const way = (s, lat, up, out) => { const u = clamp(s / LEN, 0, 1); cv.getPointAt(u, out); cv.getTangentAt(u, tn); out.x -= tn.z * lat; out.z += tn.x * lat; out.y = level(s) + up; return out; };
  // Every part of it says where anybody is, at any moment; which way they are pointing, and how they lean, follows from that
  const B = { t: 0, s: 0, me: null, ray: null, show: 7, slow: 1 }, K = R.map(() => ({ p: V(), yaw: 0, pitch: 0, bank: 0, ph: 0, amp: .3, lift: 0, v: 17, on: false, y0: 0, cool: 0, deep: 0, k: 0 })), me = { deep: 0, yaw: 0, k: 0, under: false, cool: 0, new: true }, p0 = V(), p1 = V(), vv = V();
  S.pv = 17; S.pb = 0; S.pf = .5; S.pl = null; let beatA = .3;
  S.pilot = dt => { B.t += dt; B.s += S.v * dt; B.me(0, p0); B.me(.08, p1); A.p.copy(p0); A.q.copy(p1).sub(p0).normalize(); const y = Math.atan2(-A.q.x, -A.q.z), r = me.new ? 0 : clamp(angDiff(me.yaw, y) / Math.max(dt, .004), -1.6, 1.6); if (me.new) { o.yaw = y; S.pb = 0; } me.k = damp(me.k, r / Math.max(6, S.v), 4, dt); S.pb = damp(S.pb, clamp(r * (B.lean ?? 1.15), -.85, .85), 3, dt); me.yaw = y; me.new = false; };
  const cross = (q, p, dt, size, vy) => { const top = C.top(p.x, p.z), d = p.y - top, was = q.under; q.under = d < -.4 ? true : d > .4 ? false : was; q.cool -= dt; if (was !== undefined && was !== q.under && q.cool < 0 && Math.abs(vy) > 2.2) { q.cool = .5; tq.set(p.x, top, p.z); C.puffs.burst(tq, Math.round(9 + size * 5), size * .9, 3 + size * .8 + Math.abs(vy) * .22, vv, 1.5 + size * .5); const cx = g.gfx.cam.position, el = g.gfx.cam.matrixWorld.elements, dd = Math.max(8, cx.distanceTo(p)); g.audio.s('cloud', { big: clamp(size / 6.6), v: clamp(34 / dd, .25, 1), pan: clamp(((p.x - cx.x) * el[0] + (p.z - cx.z) * el[2]) / dd, -.8, .8) }); } return d; };
  rays.led = true; const lead = g.each(dt => {
    if (!S.pilot) return; const fl = osk.fl, th = fl ? fl.ph + .38 * Math.sin(fl.ph) : B.t * 3; beatA = damp(beatA, fl ? fl.amp : .3, 3, dt);
    R.forEach((r, i) => {
      const q = K[i], show = B.ray && B.ray(i, 0, p0) !== false; if (!show) { if (q.on !== false) { rays.show(r, false); q.on = false; } C.u.bod.value[i].w = 0; return; } B.ray(i, .08, p1); vv.copy(p1).sub(p0).multiplyScalar(1 / .08); const sp = Math.max(3, vv.length()), y = Math.atan2(-vv.x, -vv.z), fresh = !q.on || q.p.distanceTo(p0) > 20; if (fresh) { rays.show(r, true); r.tails.forEach(t => { t.on = false; }); q.yaw = y; q.bank = 0; q.k = 0; q.under = undefined; q.ry = y; }
      // They all turn on the same breath, and the beat runs out from him to the furthest of them like a ring on water
      const yr = clamp(angDiff(q.ry, y) / Math.max(dt, .004), -1.6, 1.6); q.ry = y; q.yaw += angDiff(q.yaw, y) * (1 - Math.exp(-dt * 9)); q.pitch = fresh ? Math.asin(clamp(vv.y / sp, -1, 1)) : damp(q.pitch, Math.asin(clamp(vv.y / sp, -1, 1)) * .95, 7, dt); q.bank = damp(q.bank, clamp(yr * (B.lean ?? 1.15) * .9, -.9, .9) + (B.tilt ? B.tilt(i) : 0), 3, dt); q.k = damp(q.k, yr / sp, 4, dt); const far = B.far ? B.far(i) : hyp(SLOT[i][0], SLOT[i][1]); q.ph = th - far * .035 + 6.3; q.amp = damp(q.amp, B.amp ? B.amp(i) : .10 + beatA * .78, 3, dt); q.lift = damp(q.lift, .16 - beatA * .25 + clamp(-q.pitch) * .5, 2, dt); q.v = sp; q.p.copy(p0); q.on = true; q.glow = B.glow ? B.glow(i) : 1.15; r.lead(dt, q, B.byTip === r);
      if (B.byTip === r) p0.copy(q.p.copy(r.pos));
      if (C.live) { const d = cross(q, p0, dt, r.s, vv.y); q.deep = damp(q.deep, smooth(3.4 + r.s * .3, .4, d) * smooth(-7, -1, d), 5, dt); C.body(i, p0, y, Math.max(1.3, r.s * .62), q.deep * (.8 + r.s * .16) * smooth(1.2, 2.1, r.s), -q.k); if (q.deep > .25 && Math.random() < dt * (3 + r.s * 1.6) * q.deep) { const sd = Math.random() < .5 ? -1 : 1; r.under(sd * rnd(1.1, 1.75), .5, tq); tq.y = C.top(tq.x, tq.z) + .2; C.puffs.add(tq, p1.set(vv.x * .28 + rnd(-1, 1), rnd(1.2, 3), vv.z * .28 + rnd(-1, 1)), rnd(.8, 1.5) + r.s * .22, rnd(1.4, 2.4), .42, 2); } }
    });
    if (C.live) { vv.copy(A.q).multiplyScalar(S.v); const d = cross(me, o.pos, dt, 3.6, vv.y); me.deep = damp(me.deep, smooth(4.2, .6, d) * smooth(-7, -1, d), 5, dt); C.body(7, o.pos, o.yaw, 2.5, me.deep * 1.25, -me.k); if (me.deep > .3 && Math.random() < dt * 13 * me.deep) { const s = Math.random() < .5 ? -1 : 1; tq.copy(o.pos).addScaledVector(A.R, s * rnd(1.5, 5.2)).addScaledVector(A.F, rnd(-3, 1)); tq.y = C.top(tq.x, tq.z) + .2; C.puffs.add(tq, p1.set(vv.x * .25 + rnd(-1, 1), rnd(1.5, 3.4), vv.z * .25 + rnd(-1, 1)), rnd(1.0, 2.1), rnd(1.4, 2.4), .42, 2); } }
  });
  // White, all at once, and then not
  const veil = new THREE.Mesh(new THREE.SphereGeometry(.6, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff0e2', side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); veil.renderOrder = 55; veil.frustumCulled = false; veil.visible = false; g.add(veil); let vT = 0, vK = 3; const vl = g.each(dt => { veil.position.copy(g.gfx.cam.position); veil.material.opacity = damp(veil.material.opacity, vT, vK, dt); veil.visible = veil.material.opacity > .004; });
  // Look a little ahead on a skim. Lift before a crest reaches the lens,
  // then ease down over the trough instead of tracing each small puff.
  const cam = (fn, d, f0, f1 = f0) => {
    const last = V(), travel = V();
    let lift = 0, prev = 0;
    return g.camFn((p, l, k, tt) => {
      const u = clamp(tt / d), dt = tt - prev;
      fn(ease.io(u), u, tt);
      p.copy(P1); l.copy(L1);
      if (C.live && !g.skipping) {
        const floor = C.top(p.x, p.z) + 1.3;
        const need = Math.max(0, floor - p.y);
        if (prev && dt > 0 && last.distanceToSquared(p) < 16) {
          travel.subVectors(p, last).multiplyScalar(.20 / dt).clampLength(0, 4);
          const next = C.top(p.x + travel.x, p.z + travel.z) + 1.3 - p.y - travel.y;
          const aim = Math.max(need, next * .72);
          lift = Math.max(need, damp(lift, aim, aim > lift ? 9 : 3.4, dt));
        } else lift = need;
        last.copy(p); prev = tt;
        p.y += lift;
      }
    }, 90, f0, f1);
  };
  const cut = f => { B.t = 0; me.new = true; f(); K.forEach(q => { q.on = null; }); me.under = undefined; };
  const sing = (i, v = 1, f) => { const r = R[i], cx = g.gfx.cam.position, el = g.gfx.cam.matrixWorld.elements, d = Math.max(10, cx.distanceTo(r.pos)); g.audio.s('ray', { f: f ?? lerp(1.5, .7, clamp((r.s - 1.1) / 5.5)), v, pan: clamp(((r.pos.x - cx.x) * el[0] + (r.pos.z - cx.z) * el[2]) / d, -.8, .8) }); };
  // All together. Each of them in its own place in the line, which is never quite still
  const form = (i, dT, out, k = 1) => { const [ds, lat, up] = SLOT[i], t = B.t + dT; return way(B.s + S.v * dT + ds + Math.sin(t * .43 + i * 1.7) * 1.3, lat * k + Math.sin(t * .37 + i * 2.3) * 1.0, up + .4 + R[i].s * .10 + Math.sin(t * .6 + i) * .35, out); };
  const jump = (s, a, L, h) => { const u = (s - a) / L; return u < -.28 || u > 1.3 ? 0 : u < 0 ? -2.4 * Math.sin(clamp((u + .28) / .28) * Math.PI) ** 2 : u > 1 ? -5 * Math.sin(clamp((u - 1) / .3) * Math.PI) ** 2 : h * 4 * u * (1 - u) * (1 - .12 * Math.sin(u * Math.PI)); };
  const stop = () => g.skipping;
  let keep;
  await g.scene_(async () => {
    for (const a of [pl, juni]) { a.p.gaze = null; a.p.setFace('soft'); } S.armsT = 1; c.FM.root.visible = false; c.court.u.amt.value = 0; S.moth = 0; g.audio.play('glide', 'K'); g.audio.level(.9, 2); g.ui.bars(false); g.ui.solo(true); document.getElementById('skip').hidden = false;
    // Something between them and the sun ----------------------------------------------------------------------------------------------------------------
    const orb = (dT, out, r = 0, up = 0) => { const a = S.th + S.v * dT / ORB.r; return out.set(ORB.x + Math.cos(a) * (ORB.r - r), ORB.y + up, ORB.z + Math.sin(a) * (ORB.r - r)); }; S.th = 2.55; S.pv = 15; S.pf = .22;
    cut(() => { B.me = (dT, out) => orb(dT, out); B.ray = (i, dT, out) => { if (i !== 4) return false; const t = B.t + dT, x = -40 + 10.5 * t; orb(dT + x / 15, out, -sunD.x * 2, 0); out.addScaledVector(sunD, 12.5); out.y += 2.2 + smooth(5, 9, t) * 7; }; B.amp = () => .34; }); const turn = g.each(dt => { if (B.me === null) return; S.th += S.v * dt / ORB.r; });
    cam((k, u) => near(lerp(3.9, 3.4, k), lerp(-2.7, -2.1, k), lerp(.25, .0, k), lerp(.25, .5, k)), 7, 50, 54); g.cam.shot.low = 1; await g.wait(2.5); P.gaze = Q.gaze = () => BIG.pos; sing(4, 1); await g.wait(.6); P.setFace('wow'); await g.wait(.5); Q.setFace('wow'); S.armsT = 0; await g.wait(.5); await say('Tansy', 'Juni… there’s somebody up here.', 'wow'); g.hush();
    // And lots of somebody else
    const bank = V(); { cut(() => { B.ray = (i, dT, out) => { const t = B.t + dT, [ds, lat] = SLOT[i], a = [1.2, 1.9, .8, 0, 0, .4, 2.3][i]; orb(dT + (23 + ds * .55 + t * 2.4) / 15, out, lat * -.62 * (1 + .35 * Math.exp(-t)), 4 + R[i].s * .8 + Math.pow(Math.max(0, t - a * .3), 1.7) * .62); }; B.amp = () => .5; B.up = 0; B.me = (dT, out) => { const t = Math.max(0, B.t + dT - 3.2); orb(dT, out, 0, t * t * 1.15); }; }); S.pl = V(); const lk = g.each(() => { if (S.pl) S.pl.copy(BIG.pos); });
      cam((k, u, tt) => { put(lerp(-13.5, -17, k), lerp(5.5, 2.5, k), lerp(2.6, 1.4, k), 30, lerp(1, -2, k), lerp(5.5, 9, k) + Math.max(0, tt - 3.4) * 2.2); }, 6, 58, 62);
      g.later(.1, () => say('Juniper', 'There’s LOTS of somebody!', 'joy')); await g.wait(1.5); [3, 2].forEach((i, j) => g.later(j * .5, () => sing(i, .6))); await g.wait(.6); S.pf = .9; g.oskV('song', { v: 1.1 }); await g.wait(1.0); g.hush(); await g.wait(.3); S.pv = 19; g.audio.s('whoosh');
      // A bank of it, just where they are going
      for (let i = 0; i < 46; i++) { const k = rnd(.15, 1); orb((34 + k * 34) / 15, bank, rnd(-26, 26), 9 + k * 22 + rnd(-7, 9)); C.puffs.add(bank, V(), rnd(13, 24), 9, .85, 1.1); } C.puffs.m.visible = true; const pf = g.each(dt => { if (!C.live) C.puffs.update(dt); }); await g.wait(1.5); vK = 3.2; vT = 1; await g.wait(1.0); g.off(pf); g.off(lk); S.pl = null; }
    // Out ----------------------------------------------------------------------------------------------------------------------------------------------
    g.off(turn); P.gaze = Q.gaze = null; C.on(true); C.puffs.clear(); C.world(false);
    const leaveSky = aboveClouds(g, C, W, e, n);
    veil.material.opacity = 1; S.pv = S.v = 17; S.pf = .8; B.s = 96; U.uClear.value = .7; B.amp = null; P.setFace('shout'); Q.setFace('joy');
    const S0 = B.s + 36; cut(() => { B.ray = () => false; B.me = (dT, out) => { const t = B.t + dT, s = B.s + S.v * dT; way(s, 0, 0, out); out.y += lerp(-15, 1.8, smooth(.2, 2.2, t)) + 9.5 * Math.sin(clamp((t - .7) / 2.9) * Math.PI); }; });
    { const spot = way(S0 + 15, -8.5, 3.2, V()), aim = V(); cam((k, u, tt) => { P1.copy(spot); aim.copy(o.pos); aim.y = Math.max(aim.y, level(S0) + 1); L1.copy(aim).add(V(0, 1.5, 0)); }, 4, 56, 50); } vK = 2.2; vT = 0; g.audio.play('glide', 'X'); g.audio.level(1.1, .6); g.audio.s('whoosh'); g.later(1.1, () => g.oskV('joy', { v: 1.1 })); await g.wait(3.0);
    // Nobody has ever been here
    S.pf = .15; P.setFace('wow'); Q.setFace('wow'); cam((k, u) => { put(lerp(-9, -27, k), lerp(2.5, -5, k), lerp(4.6, 10.5, k), 60, lerp(0, 4, k), lerp(6, 11, k)); }, 5.4, 60, 64); await g.wait(1.5); await say('Tansy', 'Oh.', 'wow'); await g.wait(1.5); g.hush();
    // One, and another one, and then the sea stands up -------------------------------------------------------------------------------------------------------
    const T0 = [2.2, .5, 1.1, 1.6, 3.5, 4.5, 2.9], rise = (i, dT, out) => { const t = B.t + dT - T0[i], s = R[i].s; form(i, dT, out); if (i === 4) { const k = 1 - smooth(1.2, 4.2, t); out.addScaledVector(A.R, 17 * k).addScaledVector(A.F, -10 * k); out.y += 3 * k; } if (t < -.3) { out.y -= 16 + s; return; } const u = clamp(t / (1.9 + s * .12)); out.y += lerp(-9 - s * 1.2, 0, smooth(.35, 1, u)) + 4 * u * (1 - u) * (11 + s * 1.9); if (u >= 1) out.y -= 1.6 * Math.exp(-(t - 1.9 - s * .12) * 1.6) * Math.sin((t - 1.9 - s * .12) * 3); };
    B.s += 4; cut(() => { B.ray = rise; B.me = (dT, out) => way(B.s + S.v * dT, 0, 1.5, out); }); S.pf = .3; R.forEach((r, i) => { K[i].on = false; rays.show(r, false); });
    cam((k, u) => tall() ? put(lerp(33, 38, k), lerp(-4, 3, k), lerp(6, 9.5, k), -6, lerp(1, -4, k), lerp(4, 7, k)) : put(lerp(25, 31, k), lerp(-3.5, 4.5, k), lerp(4.6, 8.0, k), -6, lerp(2.5, -5, k), lerp(3, 6.5, k)), 7.5, 60, 62); S.pl = V(); const wat = g.each(() => { if (S.pl) S.pl.copy(R[B.t < 1.4 ? 1 : B.t < 3.4 ? 3 : 4].pos); }); P.gaze = () => R[B.t < 1.4 ? 1 : B.t < 3.4 ? 3 : 4].pos; Q.gaze = () => R[B.t < 1.9 ? 2 : B.t < 3.4 ? 3 : 4].pos;
    g.later(.5, () => { P.setFace('joy'); g.oskV('chuff', { v: .8 }); }); g.later(1.6, () => Q.setFace('laugh')); g.later(3.5, () => sing(4, 1.2)); g.later(4.6, () => { P.setFace('laugh'); g.oskV('joy', { v: 1 }); }); await g.wait(7.3); P.gaze = Q.gaze = null; g.off(wat); S.pl = null;
    // All on the same breath -------------------------------------------------------------------------------------------------------------------------------
    B.s = 205; cut(() => { B.ray = (i, dT, out) => form(i, dT, out); B.me = (dT, out) => way(B.s + S.v * dT, 0, 1.5 + Math.sin((B.t + dT) * .6) * .3, out); }); S.pf = .66; cam((k, u) => tall() ? put(lerp(20, 12, k), lerp(40, 44, k), lerp(7.5, 10, k), lerp(1, -1, k), -4, lerp(.5, 1.5, k)) : put(lerp(15, 5, k), lerp(47, 50, k), lerp(7.0, 9.5, k), lerp(1.5, -1.5, k), -4, lerp(.6, 1.4, k)), 4.6, tall() ? 42 : 30, tall() ? 42 : 31); g.later(.5, () => sing(3, .8)); await g.wait(4.2);
    cam((k, u) => tall() ? put(lerp(-34, -40, k), lerp(-9, 8, k), lerp(25, 18, k), 16, lerp(0, 1, k), lerp(-4, 2, k)) : put(lerp(-29, -33, k), lerp(-19, 11, k), lerp(19, 11, k), 18, lerp(0, -2, k), lerp(-5, 1, k)), 7, 58, 60); g.later(1.4, () => sing(2, .7)); await g.wait(5.8);
    // How do they know?
    P.setFace('wow'); Q.setFace('soft'); P.gaze = () => R[2].pos; cam((k, u) => { near(lerp(4.1, 3.5, k), lerp(-3.0, -2.2, k), lerp(.55, .35, k), lerp(-.02, .05, k)); }, 9, 50, 46); await g.wait(.5); await say('Tansy', 'How do they all know when to turn?', 'wow'); Q.gaze = () => BIG.pos; await g.wait(.5); await say('Juniper', 'I don’t think they do.', 'soft'); await g.wait(.35); Q.gaze = () => P.J.head.getWorldPosition(vv.clone()); await say('Juniper', 'I think they just stay close.', 'tender'); g.hush(); P.setFace('soft'); P.gaze = null; await g.wait(1.1);
    // Somebody small comes over to look at them --------------------------------------------------------------------------------------------------------------
    Q.gaze = null;
    const wee = R[5], palm = V(), touch = V(), direction = V();
    let near1 = 0, far1 = 0;
    // The shoulder leads, then the elbow opens and the wrist turns up.
    // Keep a little weight in the hand as the visitor takes off again.
    const tip = () => {
      const stretch = smooth(.69, .99, near1) * (1 - smooth(0, .28, far1));
      const lift = .026 * Math.sin(B.t * 1.65) + .014 * Math.sin(B.t * 2.43);
      P.J.armR.getWorldPosition(touch).addScaledVector(A.R, .19 + .075 * stretch)
        .addScaledVector(A.F, .14 - .026 * stretch);
      touch.y += -.085 + (.09 + lift) * stretch;
      return touch;
    };
    const visit = (dT, out) => {
      const k = ease.io(near1), j = ease.io(far1);
      // Follow the solved wrist only at contact. On release the wing
      // keeps flying while her arm returns to the saddle.
      if (!dT) {
        const caught = smooth(.87, 1, near1) * (1 - smooth(0, .13, far1));
        palm.copy(tip());
        if (caught) palm.lerp(P.palm('R', touch), caught);
      }
      out.copy(palm).addScaledVector(A.F, S.v * dT - (1 - k) * 7 + j * 6)
        .addScaledVector(A.R, (1 - k) * 4.5 + j * 7);
      out.y += (1 - k) * 3.4 + j * 3;
      return out;
    };
    B.byTip = wee;
    B.s = 250; cut(() => { B.ray = (i, dT, out) => i === 5 ? visit(dT, out) : form(i, dT, out, i === 3 || i === 0 ? 1.25 : 1); B.amp = i => i === 5 ? .09 : .10 + beatA * .78; B.glow = i => i === 5 ? 1.2 + near1 * .7 : 1.15; B.tilt = i => i === 5 ? .34 : 0; }); S.pf = .05;
    const calm = g.each(dt => { if (osk.fl) { osk.fl.surge = 0; osk.fl.t = 9; } near1 = Math.min(1, near1 + dt / 3.4); if (far1) far1 = Math.min(1, far1 + dt / 2.6); });
    cam((k, u) => { const portrait = tall();
      near(lerp(3.55, portrait ? 2.9 : 2.18, k), lerp(-1.55, -1.24, k),
        lerp(.76, .39, k), lerp(.10, -.04, k));
      L1.addScaledVector(A.R, lerp(portrait ? .55 : .82, portrait ? .24 : .38, k)); }, 9, 52, 46); await g.wait(.9); P.gaze = () => wee.pos; Q.gaze = P.gaze; sing(5, .6); P.setFace('wow'); await g.wait(1.5); const out1 = () => direction.copy(A.R).addScaledVector(A.F, .46 - .18 * smooth(.73, 1, near1)).normalize(); P.reach('R', tip, { rate: 4.4, back: 4, n: V(0, -1, 0), f: out1, curl: .12 }); await g.wait(1.25); g.audio.s('pat', { v: .35 }); g.fx.burst(tip(), 12, [.8, 1.2, 1.8], .9, .035); Q.setFace('soft'); await g.wait(.7); P.setFace('joy'); P.gaze = tip; await say('Tansy', 'Juni. It’s holding my HAND.', 'wow'); await g.wait(.25); Q.gaze = () => P.J.head.getWorldPosition(V()); await say('Juniper', 'Well, hold it back, then.', 'tender'); g.hush(); P.reach('R', tip, { rate: 5, back: 4, n: V(0, -1, 0), f: out1, curl: .48 }); P.setFace('happy'); await g.wait(.3); P.gaze = () => wee.pos; await g.wait(1.9); sing(5, .8, 1.7); far1 = .001; P.setFace('joy'); await g.wait(.24); P.letGo('R'); await g.wait(1.06); g.off(calm); B.byTip = null; P.gaze = Q.gaze = null; B.glow = B.amp = B.tilt = null;
    // And over the top of everything --------------------------------------------------------------------------------------------------------------------------
    const a0 = mill - 62, Lj = 124, h0 = 33; B.s = a0 - 34; S.pf = .95; P.setFace('brave'); Q.setFace('joy'); const leap = (i, dT, out) => { form(i, dT, out, .82); const s = B.s + S.v * dT + SLOT[i][0]; out.y += jump(s, a0, Lj, h0 + R[i].s * .4); };
    cut(() => { B.ray = leap; B.me = (dT, out) => { const s = B.s + S.v * dT; way(s, 0, 1.2, out); out.y += jump(s, a0, Lj, h0); }; }); S.pv = S.v = 20; { const q = V().copy(W).addScaledVector(e, tall() ? -66 : -56).addScaledVector(n, -13), y = C.top(q.x, q.z) + 2.2; cam((k, u, tt) => { P1.set(q.x, y, q.z); L1.copy(W).add(V(0, lerp(3, 21, smooth(0, 3.0, tt)), 0)).lerp(o.pos, smooth(1.4, 3.6, tt) * .45); }, 5.5, 62, 58); } g.audio.s('big'); g.later(.9, () => g.oskV('heave', { v: 1 })); g.later(1.5, () => sing(4, 1)); await g.until(() => stop() || B.s > a0 + Lj * .40);
    // At the top of it, for as long as it lasts, nobody weighs anything
    S.armsT = 1; P.setFace('joy'); Q.setFace('laugh'); S.pf = 0; cam((k, u) => near(lerp(4.8, 4.0, k), lerp(3.4, 2.4, k), lerp(.35, -.25, k), .05), 4.2, 56, 50); const sl = g.each(() => { g.slo = lerp(1, .40, smooth(a0 + Lj * .40, a0 + Lj * .46, B.s) * (1 - smooth(a0 + Lj * .58, a0 + Lj * .66, B.s))); }); await g.until(() => stop() || B.s > a0 + Lj * .68); g.off(sl); g.slo = null;
    P.setFace('shout'); S.armsT = .0; { const q = way(a0 + Lj + 16, tall() ? -46 : -40, 9, V()), l0 = way(a0 + Lj - 6, 0, 5, V()); cam((k, u, tt) => { P1.copy(q); L1.copy(l0).addScaledVector(e, lerp(-9, 10, k)).lerp(o.pos, .5); L1.y += lerp(3, -1, k); }, 3.2, 50, 44); } g.audio.s('whoosh'); g.oskV('joy', { v: 1.2 }); await g.until(() => stop() || B.s > a0 + Lj + 14);
    // Round and round ----------------------------------------------------------------------------------------------------------------------------------------
    const cn = way(mill + 205, 0, 0, V()); C.u.isle.value.set(cn.x, cn.z, 0, 17); cn.y = C.top(cn.x, cn.z); for (let i = 0; i < 12; i++) cn.y = Math.max(cn.y, C.top(cn.x + Math.cos(i * .52) * 15, cn.z + Math.sin(i * .52) * 15)); const ring = (a, r, y, out) => out.set(cn.x + Math.cos(a) * r, cn.y + y, cn.z + Math.sin(a) * r), w0 = 1.02;
    S.pv = S.v = 14.3; S.pf = .35; P.setFace('happy'); Q.setFace('happy'); cut(() => { B.lean = .62; B.me = (dT, out) => ring((B.t + dT) * w0, 14, .7, out); B.ray = (i, dT, out) => { const t = B.t + dT; if (i === 4) return ring(t * w0 + Math.PI, 14, .9, out); const j = [0, 1, 2, 3, 0, 4, 5][i]; return ring(-t * .56 + j * TAU / 6, 33 + (i % 2) * 3, 2.6 + Math.sin(t * .8 + i) * .5, out); }; B.far = i => i === 4 ? 0 : 18; }); S.armsT = .8;
    cam((k, u, tt) => { const a = .5 + tt * .16, h = tall() ? lerp(74, 90, k) : lerp(40, 54, k), r = lerp(20, 12, k); P1.set(cn.x + Math.cos(a) * r, cn.y + h, cn.z + Math.sin(a) * r); L1.copy(cn); }, 7.5, tall() ? 60 : 54, tall() ? 60 : 56); g.later(.8, () => sing(4, .9)); g.later(2.6, () => g.oskV('song', { v: 1 })); g.later(4.9, () => sing(3, .8)); await g.wait(7.0);
    // What they are saying ------------------------------------------------------------------------------------------------------------------------------------
    B.lean = undefined; B.far = null; B.s = mill + 262; S.pv = S.v = 15.5; S.pf = .5; S.armsT = 0; g.audio.play('glide', 'Z'); C.u.isle.value.w = 0; const eye = V(), ahead = () => way(B.s, 0, 2.6, eye), putA = (f, r, h, lf, lr, lh) => { ahead(); P1.copy(eye).addScaledVector(A.F, f).addScaledVector(A.R, r); P1.y += h; L1.copy(eye).addScaledVector(e, lf).addScaledVector(n, lr); L1.y += lh; }; cut(() => { B.ray = (i, dT, out) => form(i, dT, out, .84); B.me = (dT, out) => way(B.s + S.v * dT, 0, 2.6 + Math.sin((B.t + dT) * .6) * .4, out); }); P.setFace('soft'); Q.setFace('soft'); P.gaze = () => BIG.pos;
    cam((k, u) => { near(lerp(3.8, 3.3, k), lerp(1.9, 1.3, k), lerp(.40, .25, k), .06); L1.addScaledVector(A.R, tall() ? -.1 : -.55); }, 8, 46, 42); sing(4, 1); await g.wait(1.6); await say('Tansy', 'What d’you think they’re saying?', 'soft'); await g.wait(.4); await say('Juniper', 'I don’t think it’s words.', 'soft'); g.hush(); await g.wait(.3); g.oskV('song', { v: 1.2 }); await g.wait(.9);
    cam((k, u) => tall() ? putA(lerp(-26, -46, k), lerp(3, -3, k), lerp(4, 13, k), 60, lerp(-1, 2, k), lerp(8, 12, k)) : putA(lerp(-21, -41, k), lerp(6, -5, k), lerp(2.8, 10.5, k), 60, lerp(-3, 3, k), lerp(7, 11, k)), 8.5, 58, 60); [[3, .6], [2, 1.2], [0, 1.9], [4, 2.8]].forEach(([i, t]) => g.later(t, () => sing(i, .9))); g.later(3.6, () => { const d = B.t, B0 = B.ray, M0 = B.me; B.ray = (i, dT, out) => { B0(i, dT, out); const t = B.t + dT - d - [1.6, .5, .8, 1.3, 2.1, 2.5, 0][i]; if (t > 0) out.y += 3.2 * Math.sin(Math.min(Math.PI, t * 2.0)) - Math.max(0, t - 1.0) ** 2 * 7; }; B.me = (dT, out) => { M0(dT, out); const t = B.t + dT - d - 3.3; if (t > 0) out.y += 3.6 * Math.sin(Math.min(Math.PI, t * 2.0)) - Math.max(0, t - 1.0) ** 2 * 7; }; }); await g.wait(8.4); vK = 3; vT = 1; await g.wait(.9);
    // Home again, and they have come down with them ---------------------------------------------------------------------------------------------------------------
    C.on(false); leaveSky(); g.slo = null; S.pl = null; S.armsT = 1; P.letGo(); Q.letGo?.(); P.gaze = Q.gaze = null; P.setFace('joy'); Q.setFace('joy'); g.hush(); B.glow = B.amp = B.far = null; B.lean = undefined; B.t = 0; S.pilot = null; S.orb = 1; S.th = -.5; S.pv = 15; S.pf = .22; S.v = 15; me.new = true; c.FM.root.visible = true; S.moth = 1; S.mk = .6; vT = 0; vK = 1.1; veil.material.opacity = g.reviewSeeking ? 0 : 1; /* skipped or not, they come out of the white */
    { const y = S.th; o.pos.set(ORB.x + Math.cos(y) * ORB.r, ORB.y, ORB.z + Math.sin(y) * ORB.r); o.yaw = Math.atan2(Math.sin(y), -Math.cos(y)); pl.fly.bank = 0; }
    // Round the valley with him, for as long as he cares to go
    g.off(lead); const home = (i, dT, out) => { const [ds, lat, up] = SLOT[i], t = S.t + dT, a = S.th + (S.v * dT + ds * 1.15 + Math.sin(t * .4 + i * 1.7) * 1.5) / ORB.r, r = ORB.r + lat * (lat > 0 ? 1.05 : 1.1) + Math.sin(t * .33 + i * 2.1) * 1.4; return out.set(ORB.x + Math.cos(a) * r, ORB.y + up + 1 + Math.sin(t * .55 + i) * 1.1, ORB.z + Math.sin(a) * r); }; void home;
    K.forEach(q => { q.on = null; }); keep = g.each(dt => { const fl = osk.fl, th = fl ? fl.ph + .38 * Math.sin(fl.ph) : S.t * 3; beatA = damp(beatA, fl ? fl.amp : .3, 3, dt); R.forEach((r, i) => { const q = K[i]; home(i, 0, p0); home(i, .08, p1); vv.copy(p1).sub(p0).multiplyScalar(1 / .08); const sp = vv.length(), y = Math.atan2(-vv.x, -vv.z); if (q.on === null) { rays.show(r, true); r.tails.forEach(t => { t.on = false; }); q.bank = -.16; } q.yaw = y; q.pitch = Math.asin(clamp(vv.y / sp, -1, 1)); q.bank = damp(q.bank, -.16, 2, dt); q.ph = th - hyp(SLOT[i][0], SLOT[i][1]) * .035 + 6.3; q.amp = .10 + beatA * .78; q.lift = .12; q.v = sp; q.p.copy(p0); q.on = true; q.glow = 1; r.lead(dt, q, B.byTip === r);
        if (B.byTip === r) p0.copy(q.p.copy(r.pos)); }); });
    // Wait for the white of the dive to clear. The last line belongs to the sisters.
    S.armsT = 0;
    cam(k => near(lerp(4.2, 3.25, k), lerp(2.1, 1.4, k), lerp(.5, .12, k), -.08), 9, 47, 40);
    await g.wait(2.4);
    await say('Juniper', 'Where to?', 'happy');
    P.setFace('soft');
    await g.wait(1.15);
    await say('Tansy', 'Nowhere.', 'happy');
    await g.wait(.6);
    await say('Juniper', 'Oh, GOOD. I know the way.', 'laugh');
    P.setFace('laugh');
    await g.wait(1.1);
  }, 'rays');
  void UP; void face; void vl; return { keep, off: () => { g.off(keep); rays.led = false; } };
}
