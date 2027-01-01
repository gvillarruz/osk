// One wet Tuesday. It is one of the other ones. There is no music, and nothing to be done about it. Somebody has opened the big door and put the old quilt down
// in front of it, and is sitting there watching it rain. Their shoes are outside on the step, because that is where shoes go
import * as THREE from 'three';
import { U, mesh, merge, place, paint, outline, toon } from './gfx.js';
import { V, lerp, ease, TAU } from './util.js';
import { Frogs } from './pond.js';
import { flower } from './home.js';
import { emptyShoes } from './people.js';
import { limber, shuffle, sink, scoot, curl } from './settle.js';
const R = Math.random, puff = (w, h, d, c) => { const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position, s = (x, e) => Math.sign(x) * Math.abs(x) ** e; for (let i = 0; i < p.count; i++) p.setXYZ(i, s(p.getX(i), .34) * w / 2, s(p.getY(i), .7) * h / 2, s(p.getZ(i), .34) * d / 2); g.computeVertexNormals(); return paint(g, c); };
const PATCH = ['#6f8fa8', '#e9d9b8', '#c0685a', '#8fa27c', '#d9a860', '#56708f', '#e6c3b4', '#7b8f86'];
// The quilt: a great many small soft squares
const quilt = (nx, nz, s) => { const l = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) l.push(place(puff(s * 1.06, .05, s * 1.06, PATCH[(i * 3 + j * 5 + (i * j) % 3) % 8]), (i - (nx - 1) / 2) * s, 0, (j - (nz - 1) / 2) * s)); return merge(l); };
export async function wetTuesday(g) {
  const { pl, juni, gran } = g, P = pl.p, Q = juni.p, S = g.audio; g.cut = true; g.ui.hud(false); g.ui.goal(); g.stg.set(2); g.sky.set('rain'); g.b.grey(true); S.level(0, .5); S.full(1); g.spark.set(.56); Q.glad = .25; g.jRide = false; g.oskScript = false; pl.setMode('foot'); pl.brolly = false; g.putOsk(9, 12, 22, 0, 'sleep'); gran.p.root.visible = false;
  for (const a of [pl, juni]) { a.p.root.visible = true; a.held = true; a.goal = null; a.auto = null; a.p.letGo(); a.p.stop(); a.p.gaze = null; a.st = {}; a.p.barefoot(true); g.soak.force(a.p, 0); } g.soak.snap = 3;
  const fy = g.phys.floor(1.2, 13.4, 3.4).y, top = fy + .045, dy = g.phys.floor(1.2, 13.4, 5.2).y, cx = 1.18, cz = 3.38, F = (x, y, z) => V(cx + x, top + y, cz + z), J0 = F(.24, 0, .02), T0 = F(-.22, 0, .06), out = F(.1, .34, 9), jh = () => Q.J.head.getWorldPosition(V()), th = () => P.J.head.getWorldPosition(V()), sit = (a, p) => { a.held = true; a.pos.copy(p); a.yaw = a.yawT = Math.PI; a.p.root.rotation.y = Math.PI; a.pose = 'sit'; a.st = { flat: true }; };
  const cloth = toon({ key: 'plainq', vc: true, rim: .3 }), q = mesh(quilt(7, 3, .215), cloth); q.position.set(cx - .06, fy + .030, cz + .02); q.rotation.y = .03; g.add(q);
  // A jam jar with a daisy in it, by the doorpost
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(.045, .042, .11, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#cfe6ee', transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false })); jar.position.set(2.26, fy + .055, 4.05); g.add(jar); const fl = flower(); fl.position.set(2.27, fy + .03, 4.05); fl.rotation.set(-.16, .4, .12); g.add(fl);
  // Two pairs on the step: big brown boots, one of them fallen over, and a small red pair put down very close beside them, very straight
  const shoes = (who, x, z, ry, over) => emptyShoes(who).map((m, i) => { const s = i ? 1 : -1; m.position.set(x + s * (who === 'tansy' ? .068 : .075), dy, z); m.rotation.set(0, ry + s * .05, 0); if (over && i) { m.rotation.set(0, ry + .55, 1.42); m.position.set(x + .16, dy + .05, z + .05); } g.add(m); outline(m, .005); return m; }); shoes('juniper', 1.93, 4.98, Math.PI + .1, true); const red = shoes('tansy', 1.64, 4.97, Math.PI);
  // Rain off the eaves, all along
  let dt0 = 0; g.each(dt => { dt0 += dt * 20; while (dt0 > 1) { dt0--; const i = Math.floor(R() * 17); g.soak.dp.add(V(-.9 + i * .28 + (R() - .5) * .03, dy + 2.62, 6.62 + (R() - .5) * .05), V(0, -.3, 0), .012 + R() * .012, 12.03, 1.3); } });
  // And somebody small who is having a lovely day
  const spot = { x: .55, z: 5.75, r: 0, m: { position: { y: dy } }, top: 0, k: 0 }, fr = new Frogs(g, [spot]), f0 = fr.F[0]; f0.idle = 1e9; f0.sc = .50; g.each(dt => { fr.update(dt); f0.idle = 1e9; }); const hop = async (x, z, y, h = .16) => { const y0 = spot.m.position.y; Object.assign(f0, { x0: f0.x, z0: f0.z, x1: x, z1: z, h, t: 0, hop: 1, to: Math.atan2(x - f0.x, z - f0.z) }); S.s('pat', { v: .22 }); let t = 0; const e = g.each(dt => { t = Math.min(1, t + dt * 1.55); spot.m.position.y = lerp(y0, y, t); }); await g.wait(.66); g.off(e); spot.m.position.y = y; S.s('squish', { v: .2 }); };
  g.fade(1, .01); await g.ui.card('', 'One wet Tuesday', '', 2.4, s => g.wait(s));
  await g.scene_(async () => {
    sit(juni, J0); Q.gaze = out; Q.setFace('empty'); pl.put(-.75, fy, .45, -2.4); pl.pos.y = g.phys.floor(-.75, 13.4, .45).y; pl.yaw = pl.yawT = -2.4; P.setFace('calm'); g.fade(0, 2.2); g.shot(V(.30, fy + 1.52, .35), F(.12, .62, 1.6), V(.52, fy + 1.36, .75), F(.12, .60, 1.6), 11, ease.io, 54, 50); await g.wait(4.8);
    // Tansy, who has been looking for her
    pl.to(V(.34, 0, 1.72), 1.3); P.gaze = jh(); await g.wait(2.0); g.shot(V(.98, fy + 1.06, 3.02), V(.34, fy + .74, 1.7), V(.90, fy + 1.04, 2.90), V(.34, fy + .76, 1.7), 7, ease.io, 42, 38); P.setFace('worry'); await g.wait(2.4); P.setFace('tender'); await g.wait(1.4);
  }, 'tuesday');
  const seated = () => { pl.held = true; pl.pose = 'sit'; };
  pl.held = true; sit(juni, J0); Q.setFace('empty'); Q.gaze = out; P.setFace('tender'); g.goal('', '', null, ''); await g.only('Sit with her', [V(.10, fy + 1.34, .62), F(.10, .58, .9), V(.30, fy + 1.28, .85), F(.10, .58, .9), 50, 18]);
  let L;
  await g.scene_(async () => {
    // She goes over. Juniper doesn't look round
    sit(juni, J0); Q.gaze = out; Q.setFace('empty'); pl.held = false; pl.pose = 'idle'; pl.st = {}; P.gaze = jh(); P.setFace('worry'); g.shot(F(.46, .78, 1.62), F(-.26, .53, -.15), F(.38, .77, 1.56), F(-.22, .53, -.10), 9, ease.io, 54, 50); await g.wait(.5); await pl.to(V(cx - .40, 12.7, cz - .62), .85); await g.wait(1.1);
    // Down on her knees on the edge of the quilt, and along it
    g.shot(F(-1.62, .66, .74), F(-.40, .40, -.18), F(-1.42, .64, .88), F(-.28, .42, -.06), 7, ease.io, 48, 44); L = limber(g, pl); P.gaze = null; await L.go('half', .8, { yaw: Math.PI, pos: F(-.40, 0, -.46) }); S.s('pat', { v: .4 }); await L.go('kneel', .55); S.s('pat', { v: .3 }); await shuffle(g, pl, L, F(-.42, 0, .02), -Math.PI / 2 - .5, 2);
    // She nearly puts a hand on her arm. Then she doesn't
    P.gaze = jh(); P.setFace('tender'); g.shot(F(-.44, .68, 1.60), F(-.08, .49, 0), F(-.36, .67, 1.50), F(-.06, .50, 0), 8, ease.io, 50, 47); await g.wait(1.0); { const sl = Q.J.foreL.getWorldPosition(V()), sr = Q.J.foreR.getWorldPosition(V()), h = P.J.chest.getWorldPosition(V()), near = h.clone().lerp(sl.distanceTo(h) < sr.distanceTo(h) ? sl : sr, .74); let w = 0; const b0 = h.clone().add(V(.10, -.16, .10)), q = b0.clone(), f = g.each(dt => { w += dt; q.lerpVectors(b0, near, w < 1.5 ? ease.io(Math.min(1, w / .9)) : 1 - ease.io(Math.min(1, (w - 1.5) / .8))); }); P.reach('R', () => q, { rate: 5 }); await g.wait(1.5); P.setFace('worry'); await g.wait(.9); P.letGo(); g.off(f); } await g.wait(.6); P.setFace('low'); P.gaze = out; await g.wait(.4);
    // So she gets down instead, and looks where Juniper is looking
    g.shot(F(-.46, .74, 1.60), F(-.10, .47, 0), F(-.34, .73, 1.54), F(-.06, .48, 0), 7, ease.io, 51, 48); await sink(g, pl, L, F(-.46, 0, .06), Math.PI, { hard: .45 }); P.setFace('calm'); await g.wait(1.0); S.s('breath', { v: .4 }); await g.wait(1.2);
  }, 'quilt');
  seated(); g.goal('', '', null, ''); await g.only('Shuffle closer', [F(-.30, .74, 1.58), F(-.05, .48, 0), F(-.24, .72, 1.52), F(-.04, .48, 0), 51, 12]);
  await g.scene_(async () => {
    seated(); P.gaze = null; await scoot(g, pl, L, T0.clone().sub(pl.pos), 2); Q.gaze = th().add(V(-.1, -.12, .15)); await g.wait(.5); await curl(g, pl, L); P.gaze = out; P.setFace('calm'); await g.wait(.9); Q.gaze = out; Q.setFace('low');
    g.shot(F(-.35, .82, 1.54), F(0, .52, 0), F(-.25, .79, 1.44), F(0, .53, 0), 14, ease.io, 49, 46); await g.wait(3.2); await g.say('Juniper', 'You don’t have to stay.', 'low'); await g.wait(1.4); await g.say('Tansy', 'I know.', 'calm'); await g.wait(3.6);
    // Nothing happens, for some time
    g.shot(V(.42, fy + 1.22, .95), F(.02, .50, 1.1), V(.70, fy + 1.08, 1.35), F(.02, .50, 1.1), 14, ease.io, 48, 44); await g.wait(2.4); juni.st = { flat: true, lean: .85 }; await g.wait(1.4); pl.st = { flat: true, curl: 1, lean: -.55 }; g.spark.to(.66, 8); await g.wait(4.4);
    g.shot(F(-.30, .76, 1.36), F(0, .55, 0), F(-.22, .74, 1.26), F(0, .55, 0), 20, ease.io, 47, 42); Q.setFace('soft'); await g.wait(2.4); fr.croak(f0, 1.1); await g.wait(.8); const eye = V(spot.x, dy + .12, spot.z); P.gaze = Q.gaze = () => eye.set(f0.x, spot.m.position.y + .08, f0.z); P.setFace('wow'); await g.wait(.5); Q.setFace('wow'); await g.wait(1.0);
    // He comes up on the step out of the wet, has a look round, and finds just the thing
    const sh = red[0].position; if (g.gfx.cam.aspect < .8) g.shot(V(1.02, dy + .62, 3.75), V(1.10, dy + .02, 5.35), V(1.24, dy + .50, 3.95), V(1.44, dy + .02, 5.1), 7, ease.io, 58, 50); else g.shot(V(.98, dy + .42, 3.95), V(1.15, dy + .06, 5.25), V(1.18, dy + .36, 4.05), V(1.40, dy + .06, 5.1), 7, ease.io, 44, 38); g.cam.shot.low = 1; await g.wait(.6); await hop(.98, 5.42, dy); await g.wait(.7); fr.croak(f0, .8); await g.wait(.6); await hop(1.34, 5.16, dy); await g.wait(.9); await hop(sh.x, sh.z - .012, dy + .040, .2); red[0].rotation.z = .05; await g.wait(.25);
    g.shot(V(sh.x - .42, dy + .30, sh.z + .62), V(sh.x + .06, dy + .09, sh.z), V(sh.x - .36, dy + .27, sh.z + .54), V(sh.x + .06, dy + .09, sh.z), 5, ease.io, 34, 31); g.cam.shot.low = 1; f0.face = f0.to = -.62; f0.yaw = -.9; await g.wait(1.5); fr.croak(f0, 1.4); await g.wait(1.9);
    // It is only a breath. But it is a laugh
    f0.face = null;
    g.shot(F(-.12, .72, 1.20), F(.06, .58, 0), F(-.08, .70, 1.10), F(.06, .58, 0), 12, ease.io, 43, 39); await g.wait(.5); Q.setFace('soft'); S.s('breath', { v: .7 }); await g.wait(.35); Q.setFace('happy'); await g.wait(1.0); P.gaze = jh(); P.setFace('tender'); await g.wait(1.4); P.gaze = out; Q.gaze = out; await g.wait(3.4); await g.fade(1, 2.4);
  }, 'stay');
  for (const a of [pl, juni]) { a.held = false; a.pose = 'idle'; a.st = {}; a.p.gaze = null; a.p.barefoot(false); g.soak.w.find(q => q.p === a.p).to = null; } g.b.grey(false); g.cut = true; g.ui.hud(false);
}
void U; void TAU;
