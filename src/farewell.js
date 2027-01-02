// The far shore. Morrow brings Tansy right up onto the stones, and nobody runs off without saying thank you.
import { V, clamp, smooth, ease, TAU, damp, angDiff } from './util.js';
import { heightAt } from './terrain.js';
import { leapFromFerry } from './boarding.js';
import { DRAFT } from './newt.js';
import { U, mesh } from './gfx.js';
import { rockGeo, rockMat } from './flora.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
// Anywhere on Morrow's head: az turns from the tip of her nose to her right, el climbs from her lips to her brow
class Snout {
  constructor(f) {
    this.face = f.faceM;
    const geometry = this.face.geometry;
    this.p = geometry.attributes.position;
    this.n = geometry.attributes.normal;
    this.cols = geometry.parameters.widthSegments;
    this.rows = geometry.parameters.heightSegments;
  }
  // Barycentric interpolation on the actual triangle. Nearest vertices
  // make the fingertips hop from one face to the next during the pat.
  at(az, el, pad = 0) {
    const x = (.75 - az / TAU) * this.cols, y = (.5 - el / Math.PI) * this.rows;
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    const a = i + j * (this.cols + 1), b = a + (u > v ? 1 : this.cols + 1), c = a + this.cols + 2;
    const tmp = V();
    const sample = attr => V().fromBufferAttribute(attr, a).multiplyScalar(1 - Math.max(u, v))
      .addScaledVector(tmp.fromBufferAttribute(attr, b), Math.abs(u - v))
      .addScaledVector(tmp.fromBufferAttribute(attr, c), Math.min(u, v));
    const p = this.face.localToWorld(sample(this.p));
    const n = sample(this.n).transformDirection(this.face.matrixWorld);
    return { p: p.addScaledVector(n, pad), n };
  }
}
// Stop short of the shelf with her head low. The last half metre
// follows the lift of her chin, then reverses as she settles back.
export const berthDistance = pitch => 3.46 + .59 * (1 - smooth(.11, .225, pitch));

// Where the stones come down to the water
export function landing(g) { const L = g.water.level, F = V(.91, 0, .41).normalize(), p = V(104, 0, -273); for (let i = 0; i < 90 && heightAt(p.x, p.z) < L + .20; i++) p.addScaledVector(F, .1); p.y = g.phys.stand(p.x, p.z).y; return { O: p, F }; }
export async function thankMorrow(g) {
  const pl = g.pl, P = pl.p, nw = g.newt, fy = g.ferry, R = fy.root, L = g.water.level, { O, F } = landing(g), S = V(-F.z, 0, F.x), Y = Math.atan2(-F.x, -F.z), sn = new Snout(fy), slim = g.gfx.cam.aspect < .8;
  const at = (f, r, y) => O.clone().addScaledVector(F, f).addScaledVector(S, r).add(V(0, y, 0)), on = (f, r, y = 0) => { const q = at(f, r, 0), h = g.phys.stand(q.x, q.z).y; q.y = h + y; return q; };
  // A flat shelf at the edge of the flood. Morrow's moving collision
  // volumes are above the bank, so the general floor query includes her.
  // Keep the knees on the same dry surface throughout the farewell.
  const slab = at(-.135, 0, .125);
  const stone = rockGeo(48, '#93858a', 1), pos = stone.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) * .84, Math.min(0, pos.getY(i) - .30), Math.min(.39, pos.getZ(i) * .39));
  }
  stone.computeVertexNormals();
  const bank = g.add(mesh(stone, rockMat));
  bank.position.copy(slab);
  bank.rotation.y = Y;
  g.col(g.phys.cyl(slab.x, slab.y - 1, slab.z, .39, 1, { surf: 'stone', cam: false }));
  // How she holds herself: s is how far out she still is, up how high she lifts her chin over the stones
  const M = { s: 13, t: 0, go: true, up: .05, u: 0, v: 0, dim: 0, back: 0 }, st = g.ferrySt = nw.st = { speed: 4, joy: .3, shut: 0, soft: 1, nod: 0, turn: 0, tilt: 0, nx: 0, ny: 0 };
  nw.off(); nw.st = g.ferrySt = st; nw.yaw = Y; pl.setMode('newt'); pl.held = false; g.cam.behind(Y, .2); let wash = 0;
  const pose = dt => { const s0 = M.s; M.d = damp(M.d || 0, M.dim, 2.6, dt); st.soft = 1 - .97 * M.d; st.near = M.d;
    // Dip the beams as the stone enters their cones. Full lamps on the
    // pale ledge bloom across the gap below her mouth.
    fy.hlK = Math.min(1 - .93 * M.d, .34 + .66 * smooth(.12, 3.6, M.s));
    { const q = at(.1, 0, 1.9); U.uLamp.value.set(q.x, q.y, q.z, .25 + .30 * M.d); } if (M.go) { M.t = Math.min(1, M.t + dt / 4.3); M.s = 13 * Math.pow(1 - M.t, 2.1); if (M.t >= 1) { M.go = false; M.v = 1.5; fy.squash = .5; g.audio.s('splash', { v: .6 }); g.audio.s('stones', { v: .5 }); for (const r of [-.9, -.3, .4, 1]) g.fx.splash(at(-.9, r, 0).setY(L), 7); g.fx.ring(at(-1.6, 0, 0).setY(L), 3.2, 2); } } else M.s = damp(M.s, M.back, 1.6, dt);
    const v = Math.abs(s0 - M.s) / Math.max(dt, .001); st.speed = nw.sp = damp(st.speed, Math.min(9, v * 1.4), 6, dt); M.v += ((M.up - M.u) * 42 - M.v * 8.5) * dt; M.u += M.v * dt * .35; M.u = damp(M.u, M.up, 1.2, dt);
    const c = at(-berthDistance(M.u) - M.s, 0, 0); R.position.set(c.x, L - DRAFT + Math.sin(g.t * 1.25) * .035 * (1 - clamp(M.u * 5) * .7), c.z); R.rotation.set(M.u + Math.sin(g.t * .9) * .006, Y, Math.sin(g.t * .8) * .012); R.updateMatrixWorld(true); nw.x = c.x; nw.z = c.z; nw.yaw = Y;
    nw.wake.update(dt, nw.local(0, 0, -5.2, V()), { x: -F.z, z: F.x }, smooth(1.2, 8, v) * (M.go ? 1 : 0), g.water); fy.lv = L; if ((wash += dt * (.4 + v * .5)) > 1) { wash = 0; g.fx.ring(nw.local((Math.random() - .5) * 3, 0, -2 + Math.random() * 5, V()).setY(L), 2.2, 2.2); if (v > 1) g.audio.s('stroke', { v: .5 }); } };
  pose(.001); const u = g.each(pose), bolts = g.sky.boltOn; g.sky.boltOn = false;
  try {
    // In she comes, lamps first, and coasts to a stop just short of the stones
    P.setFace('joy'); g.audio.s('ferry'); g.shot(on(3.7, -1.7, .92), at(-7, .2, .4), on(3.1, -1.5, 1.34), at(-2.0, 0, .55), 4.6, ease.out, slim ? 62 : 50, slim ? 56 : 44); await g.wait(4.5); M.up = .12; st.joy = .9; await g.wait(.7);
    // Out of the cockpit in one jump
    const land = on(.75, -1.75);
    {
      g.shot(on(2.6, -4.1, 1.25), at(-1.9, -.5, .95), on(2.9, -3.7, 1.2), at(-.1, -1.1, .55), 1.9, ease.io, slim ? 62 : 48, slim ? 56 : 44);
      // Let go before pushing off. A live rein target would otherwise
      // pull both wrists back towards the cockpit during the leap.
      nw.free = true;
      pl.st = { over: { sx: .25, aLz: -.52, aRz: .48, fL: .78, fR: .85 } };
      await g.wait(.34);
      const a = pl.pos.clone();
      g.audio.s('jump');
      pl.st = {};
      pl.setMode('foot');
      nw.free = false;
      pl.put(land.x, land.y, land.z, Y);
      pl.pos.copy(a);
      P.setFace('joy');
      M.v = -.5;
      await leapFromFerry(g, land);
    }
    // Keep the hip spring active as she absorbs the last part of the fall.
    pl.held = true;
    pl.pose = 'idle';
    g.audio.s('stones', { v: .7 });
    await g.wait(.25);
    pl.held = false;
    // She is off up the beach before her feet have finished landing. And then she remembers
    P.setFace('brave'); g.shot(on(6.9, -.3, .86), on(2.2, -1.2, .72), on(6.2, -.1, .84), on(3.7, -1.0, .76), 1.7, ease.io, slim ? 50 : 44, slim ? 46 : 38); M.dim = .5; pl.to(on(3.7, -1.15), 4.2); st.turn = -.25; st.nx = .5; await g.wait(.55); M.up = .2; st.joy = .2; st.tilt = -.16; g.audio.s('morrow', { ask: 1 }); await g.wait(.45); pl.goal = null; pl.vel.set(0, 0, 0); P.play('skid', { any: true }); P.setFace('wow'); g.audio.s('stones', { v: .6 }); await g.wait(.55); await g.say('Tansy', 'Oh! Wait —', 'wow'); pl.yawT = Y + Math.PI; P.gaze = () => sn.at(0, .5).p; await g.wait(.35);
    // Back she comes, both arms out
    M.dim = 1; M.up = .13; g.shot(on(2.7, 3.6, 1.1), on(1.5, -.75, 1.0), on(1.5, 2.9, .9), at(-.35, 0, .55), 2.3, ease.io, slim ? 62 : 52, slim ? 52 : 38); P.setFace('tender'); st.turn = 0; st.nx = 0; st.tilt = 0; await pl.to(on(.62, -.10), 3.5); const H = { x: -.20, k: 0 }; pl.held = true; pl.vel.set(0, 0, 0); const p0 = pl.pos.clone(), y0 = pl.yaw; let k = 0; P.gaze = null;
    // Close enough to lean on. Each hand finds its own place on that great wide nose
    const in_ = g.each(dt => { k = Math.min(1, k + dt / .55); const e = ease.io(k), q = at(H.x, 0, .125); pl.pos.lerpVectors(p0, q, e); pl.yaw = pl.yawT = y0 + angDiff(y0, Y + Math.PI) * e; }); let rub = 0, rb = 0; const ru = g.each(dt => { rb = damp(rb, rub, 4, dt); H.k += dt; });
    const hand = (s, az, el) => { const q = () => { const w = s > 0 ? rb : 0, c = Math.sin(H.k * 2.5); return sn.at(az * (1 - w * .35), el + w * (.018 + .09 * c), .003); }; return { p: () => q().p, n: () => q().n }; }; const hL = hand(-1, .255, .39), hR = hand(1, -.25, .44);
    // A second bend on top of kneeling drives her face through the snout.
    // Step onto the ledge, then drop to her knees and reach out.
    M.up = .22;
    await g.wait(.19);
    pl.pose = 'kneelhug'; P.reach('L', hL.p, { n: hL.n, f: () => V(0, .9, 0).addScaledVector(F, -.5), rate: 8, up: .1 }); P.reach('R', hR.p, { n: hR.n, f: () => V(0, .9, 0).addScaledVector(F, -.5), rate: 8, up: .1 }); pl.st = { add: { hx: .12, sx: .19, nx: -.03, nz: .08, off: -.017 } }; await g.wait(.31); P.setFace('soft'); st.joy = .55; st.shut = 1; M.v = -.25; g.audio.s('morrow', { mm: 1 });
    g.shot(on(1.45, 2.25, 1.02), at(-.36, .02, .66), on(1.20, 2.05, .98), at(-.34, 0, .68), 7, ease.io, slim ? 54 : 46, slim ? 50 : 42); await g.wait(1.9); await g.say('Tansy', 'Thank you, Morrow. Thank you, thank you.', 'tender'); await g.wait(.4);
    // A good long rub, just above the nose
    pl.st = { add: { hx: .09, sx: .12, nx: -.10, nz: -.08, off: -.019 } }; rub = 1; P.setFace('happy'); P.gaze = () => sn.at(0, .95).p; g.shot(on(.85, -2.5, 1.02), at(-.40, 0, .68), on(.65, -2.25, .98), at(-.40, 0, .70), 7, ease.io, slim ? 56 : 46, slim ? 52 : 42); for (const d of [.3, 1.5, 2.7]) g.later(d, () => g.audio.s('pat', { v: .6 })); await g.wait(1.3); await g.say('Tansy', 'That was the best ride EVER.', 'joy'); st.shut = 0; st.joy = .75; await g.wait(.5);
    // And she says so too, all over Tansy
    M.up = .22; st.nod = .06; await g.wait(.45); M.v = -.28; M.up = .20; st.nod = 0; g.audio.s('morrow', { v: 1 }); g.audio.s('breath', { v: 1 }); { const a = sn.at(0, .25, .05), n = a.n; for (let i = 0; i < 26; i++) g.fx.add(a.p.clone().add(V((Math.random() - .5) * .25, 0, (Math.random() - .5) * .25)), n.clone().multiplyScalar(1.6 + Math.random() * 1.8).add(V((Math.random() - .5) * .9, .5 + Math.random() * .8, (Math.random() - .5) * .9)), .5 + Math.random() * .5, .02 + Math.random() * .035, [.85, 1, 1.1, .8], -3.2, .5); } g.breeze = F.clone().multiplyScalar(7); P.setFace('shut'); pl.st = { add: { hx: .095, sx: .09, nx: .05, off: -.019 } }; rub = 0; await g.wait(.55); g.breeze = null; P.setFace('joy'); await g.wait(.9);
    // One step back. One thing to ask
    P.letGo(); pl.pose = 'idle'; pl.st = {}; M.up = .24; M.back = .26; M.dim = 1; g.off(in_); { const a = pl.pos.clone(), b = on(.62, 0); let t = 0; const bk = g.each(dt => { t = Math.min(1, t + dt / .8); pl.st = { speed: t < 1 ? .6 : 0 }; pl.pos.lerpVectors(a, b, ease.io(t)); pl.pos.y = g.phys.stand(pl.pos.x, pl.pos.z).y; }); await g.wait(.85); g.off(bk); pl.st = {}; } g.off(ru);
    P.gaze = () => sn.at(0, .8).p; g.shot(on(.75, 3.0, 1.10), at(slim ? -.32 : -.55, 0, .74), on(.55, 2.7, 1.06), at(slim ? -.30 : -.50, 0, .76), 6.5, ease.io, slim ? 64 : 42, slim ? 60 : 38); g.cam.shot.low = 1; P.setFace('tender'); await g.say('Tansy', 'I’ve got to go and find my sister now. Will you wait for us?', 'tender'); st.nod = -.22; M.up = .15; await g.wait(.4); st.nod = .08; M.up = .24; await g.wait(.35); st.nod = -.10; M.up = .12; st.joy = .6; await g.lines([['Morrow', 'Mmmm-orrow.']]); await g.wait(.3);
    // She lowers her chin beside the stones, and keeps her lamps on the path
    pl.held = false; P.gaze = null; P.setFace('brave'); const gate = on(6.3, 1.2); st.joy = .2; st.nod = 0; M.up = .05; M.dim = .35; g.shot(at(-6.4, 1.9, 2.5), at(1.5, .5, .5), at(-5.6, 1.7, 2.35), at(3.4, .6, 1.0), 7.5, ease.io, slim ? 60 : 48, slim ? 56 : 42); const w = pl.to(gate, 1.75); g.audio.s('ferry', { v: .5 }); await g.wait(2.1); await w; pl.yawT = yawTo(gate, at(-2, 0, 0)); P.gaze = () => sn.at(0, .8).p; await g.wait(.55); pl.pose = 'wave'; P.setFace('happy'); st.joy = .8; M.v = .8; await g.wait(1.7); pl.pose = 'idle'; P.gaze = null; pl.yawT = Y; await g.wait(.45);
  } finally {
    // However it ended, this is how things stand
    g.off(u); g.sky.boltOn = bolts; g.breeze = null; U.uLamp.value.set(0, -999, 0, 0); fy.hlK = 1; P.letGo(); P.gaze = null; pl.held = false; pl.st = {}; pl.pose = 'idle'; pl.goal = null; if (pl.mode !== 'foot') pl.setMode('foot'); const q = on(6.3, 1.2); pl.put(q.x, null, q.z, Y); pl.yawT = Y; M.go = false; M.s = M.back; M.u = M.up = .04; M.v = 0; pose(.001); st.shut = 0; nw.begin('swim'); nw.pitch = .04; nw.st.joy = .4;
  }
}
