// Everyone who walks (Actor), and Tansy's full move set (Player).
import * as THREE from 'three';
import { U } from './gfx.js';
import { ShotScenery } from './shot.js';
import { V, clamp, damp, dampAng, angDiff, lerp, smooth, hyp, polyDist, TAU, ease } from './util.js';
import { PATHS, heightAt, grassAt, inZone, ZONES } from './terrain.js';
export const fwd = (yaw, o = V()) => o.set(-Math.sin(yaw), 0, -Math.cos(yaw));
// Pick a scale near each knee just once. Follow its actual skinned vertex,
// including the wind, ruffling and rain displacement used by the leaf shader.
function riderHands(osk, rear) {
  const leaf = osk.hideable.find(m => m.material === osk.sc);
  const { position, normal, sway } = leaf.geometry.attributes;
  const grip = { tilt: new THREE.Quaternion(), up: V(), weight: 1 };
  for (const side of ['L', 'R']) {
    const sign = side === 'R' ? 1 : -1;
    const at = rear ? V(sign * .15, 3.14, -.33) : V(sign * .12, 3.05, -1.93), v = V();
    let id = 0, best = Infinity;
    for (let i = 0; i < position.count; i++) {
      const d = v.fromBufferAttribute(position, i).distanceToSquared(at);
      if (d < best) { best = d; id = i; }
    }
    const base = V().fromBufferAttribute(position, id), out = V().fromBufferAttribute(normal, id);
    const h = grip[side] = { p: V(), n: V(), f: V(), pole: V(), free: 0 };
    h.update = frame => {
      const t = U.uTime.value, wet = osk.u.uSoak.value;
      const fluff = osk.u.uRf.value * (.7 + .3 * Math.sin(t * 11 + base.z * 3 + base.x * 5));
      const wind = .055 * U.uWind.value * Math.sin(t * 2.3 + base.z * 1.6 + base.x * 2.1);
      const shift = sway.getX(id) * ((1 - .6 * wet) * (fluff + wind) - .050 * wet);
      h.p.copy(base).addScaledVector(out, shift);
      leaf.applyBoneTransform(id, h.p).applyMatrix4(leaf.matrixWorld);
      h.n.copy(out).transformDirection(frame);
      h.f.set(sign * .12, 0, -1).transformDirection(frame);
      h.pole.set(sign * .82, -.25, .45).transformDirection(frame);
    };
  }
  return grip;
}

export class Actor {
  constructor(g, person, r = .28, h = 1.15) { this.g = g; this.p = person; this.pos = person.root.position; this.vel = V(); this.yaw = 0; this.r = r; this.h = h; this.grounded = true; this.footprint = V(); this.goal = null; this.pose = 'idle'; this.st = {}; }
  put(x, y, z, yaw = this.yaw) { this.pos.set(x, y ?? this.g.phys.floor(x, 200, z, 0).y, z); if (y == null) this.pos.y = this.g.phys.stand(x, z).y; this.yaw = yaw; this.vel.set(0, 0, 0); this.p.root.rotation.y = yaw; this.goal = null; this.grounded = true; return this; }
  face(t) { this.yawT = Math.atan2(-(t.x - this.pos.x), -(t.z - this.pos.z)); return this; }
  to(t, speed = 2.6) { this.goal = { t: t.clone(), speed }; return new Promise(r => { this.goal.done = r; if (this.g.skipping) { this.put(t.x, null, t.z); this.pos.y = this.g.phys.floor(t.x, t.y + 1, t.z).y; r(); } }); }
  // Nobody snaps round. A turn gathers, runs and settles
  turn(want, k, mx, dt) { const d = angDiff(this.yaw, want); this.yv = damp(this.yv || 0, clamp(d * k, -mx, mx), 20, dt); let s = this.yv * dt; if (s * d > 0 && Math.abs(s) > Math.abs(d)) { s = d; this.yv = 0; } this.yaw += s; }
  // One small habit from a list, never the same twice running
  habit(L) { let n = L[Math.random() * L.length | 0]; if (n === this.lastH) n = L[(L.indexOf(n) + 1) % L.length]; this.lastH = n; return this.p.play(n, { idle: true }); }
  update(dt) { // scripted movement
    // Player.seat also poses Juniper. A second update here would overwrite
    // her braced hands and advance her gestures twice in a single frame.
    if (this === this.g.juni && this.held && this.g.jRide && this.g.t - (this.g.pl.satT ?? -9) < .12) return;
    if (this === this.g.newt?.two && this.g.pl.mode === 'newt') return; // Morrow has her: she moves when the cockpit does
    if (!this.g.cut && !this.held && this !== this.g.pl) { if (this.pose === 'idle' && !this.goal && !this.p.talk && this.grounded) { if ((this.idleT = (this.idleT ?? Math.random() * 4) - dt) < 0 && !this.p.clip) this.idleT = 5 + Math.random() * 6 + this.habit(this.g.habits(this.p.who)); } else this.idleT = 3 + Math.random() * 3; }
    let sp = 0; if (this.held) { this.p.root.rotation.y = this.yaw; this.p.update(dt, { pose: this.pose, flat: this.flat(), held: true, ...this.st }); return; }
    if (this.goal) { const G = this.goal, dx = G.t.x - this.pos.x, dz = G.t.z - this.pos.z, d = hyp(dx, dz); if (d < .18 || (G.time = (G.time || 0) + dt) > 14 || this.g.skipping) { if (this.g.skipping || G.time > 14) { this.pos.x = G.t.x; this.pos.z = G.t.z; this.pos.y = this.g.phys.floor(G.t.x, Math.max(G.t.y, heightAt(G.t.x, G.t.z)) + 1, G.t.z).y; } this.goal = null; G.done?.(); this.vel.x = this.vel.z = 0; } else { const s = Math.min(G.speed, d * 5 + .4); this.vel.x = damp(this.vel.x, dx / d * s, 9, dt); this.vel.z = damp(this.vel.z, dz / d * s, 9, dt); this.yawT = Math.atan2(-dx, -dz); } } else { this.vel.x = damp(this.vel.x, 0, 12, dt); this.vel.z = damp(this.vel.z, 0, 12, dt); }
    const wl = this.g.water.level, wet = this.wet = wl - this.g.phys.floor(this.pos.x, this.pos.y, this.pos.z).y > this.h * .83 && this.pos.y < wl - this.h * .42; if (wet) { if (!this.wasWet) this.g.fx.splash(this.pos, 16); this.vel.y = 0; this.grounded = false; this.pos.y = damp(this.pos.y, wl - this.h * .68, 6, dt) + .01; const s = hyp(this.vel.x, this.vel.z); if (s > 3.4) { this.vel.x *= 3.4 / s; this.vel.z *= 3.4 / s; } } this.wasWet = wet;
    if (!wet) this.vel.y -= 19 * dt; if (this.wallT > .25 && this.grounded) { this.vel.y = 6.5; this.grounded = false; this.wallT = 0; } this.g.phys.move(this, dt); this.wallT = this.wall?.push > .5 && this.goal ? (this.wallT || 0) + dt : 0; sp = hyp(this.vel.x, this.vel.z); if (this.yawT != null) this.turn(this.yawT, 7.5, 8, dt); else this.yv = 0; this.p.root.rotation.y = this.yaw; this.p.update(dt, { pose: wet ? 'swim' : this.grounded || this.pose !== 'idle' ? this.pose : 'jump', speed: sp, yawRate: this.yv || 0, wind: 1, flat: this.flat(), held: this.g.cut, ...this.st }); this.foot(sp);
  }
  // Sitting on a ledge the legs hang down; sitting on level ground there is nowhere for them to hang
  flat() { if (this.pose !== 'sit') return false; const f = fwd(this.yaw); return this.g.phys.floor(this.pos.x + f.x * .34, this.pos.y + .1, this.pos.z + f.z * .34, .2, 0).y > this.pos.y - .22; }
  beside(t) { const P = this.g.phys; for (const r of [5, 3.4, 2, 1.2]) for (const a of [Math.PI, 2.2, -2.2, 1.4, -1.4]) { const f = fwd(this.g.cam.yaw + a), x = t.x + f.x * r, z = t.z + f.z * r, y = P.floor(x, t.y + .9, z, .45).y; if (Math.abs(y - t.y) < 1.3 && ![...P.near(x, z, .4)].some(c => !c.ghost && c.y + c.hy > y + .5 && c.y - c.hy < y + 1.4 && P.sd(c, x, z).d < .35)) { const g = this.goal; this.put(x, y, z); this.goal = g; return; } } }
  follow(t, dt, gap = 2.4) { const d = hyp(t.x - this.pos.x, t.z - this.pos.z); this.lostT = Math.abs(t.y - this.pos.y) > 7 ? (this.lostT || 0) + dt : 0; if (d > 34 || this.lostT > 2.5) { this.lostT = 0; this.beside(t); } if (d > gap + 1.2 && !this.goal) this.goal = { t: t.clone(), speed: 0 }; if (this.goal) { this.goal.t.copy(t); this.goal.time = 0; this.goal.speed = d > 7 ? 6.4 : d > 4 ? 4 : 2.6; if (d < gap) this.goal = null; } }
  // The same heel strike drives the sound, dust and shallow-water ring.
  // A scripted seat, a cut or a free-swimming stroke has no planted foot.
  foot(sp) {
    const { p, g } = this;
    if (!this.grounded || !p.strike) return;
    this.footTime = p.t;
    const at = p.J['foot' + p.strike].getWorldPosition(this.footprint);
    at.y -= (p.o.hip - p.o.th - p.o.sh) * p.s;
    const water = at.y < g.water.top(at.x, at.z) - .02;
    const surf = water ? 'water' : this.floorC ? (this.floorC.surf || 'wood') : g.blight.at(at.x, at.z) > .5 ? 'dust' : 'grass';
    const weight = lerp(.58, 1, smooth(.5, 4.5, sp));
    g.audio.s('step', { surf, v: weight * (this === g.pl ? 1 : .35) });
    if (water || this.floorC) return;
    if (surf === 'dust' && sp > 1.5) g.fx.dust(at, sp > 4 ? 4 : 2);
    else if (sp > 4) {
      if (Object.values(PATHS).some(path => polyDist(at.x, at.z, path).d < 1.7)) g.fx.dust(at, 2);
      else g.fx.kick(at, fwd(this.yaw));
    }
  }
}
export class Player extends Actor {
  constructor(g, person) { super(g, person); this.mode = 'foot'; this.state = 'ground'; this.coy = 0; this.buf = 0; this.safe = V(); this.safeT = 0; this.brolly = false; this.grab = null; this.fly = { pitch: 0, bank: 0, speed: 14, boost: 0 }; this.cab = { x: 0, z: 3.4 }; }
  put(x, y, z, yaw) { super.put(x, y, z, yaw); this.safe?.copy(this.pos); this.arc = null; return this; }
  // A jump along a fixed curve, for getting off Osk
  leap(to, d = .7, h = .9) { return new Promise(res => { this.arc = { a: this.pos.clone(), to, t: 0, d, h, res }; this.vel.set(0, 0, 0); }); }
  arcing(dt) { const q = this.arc, b = typeof q.to === 'function' ? q.to() : q.to; q.t = Math.min(1, q.t + dt / q.d); const u = q.t, e = u * u * (3 - 2 * u); this.pos.lerpVectors(q.a, b, e); this.pos.y += Math.sin(u * Math.PI) * q.h; if (hyp(b.x - q.a.x, b.z - q.a.z) > .2) this.yaw = dampAng(this.yaw, Math.atan2(-(b.x - q.a.x), -(b.z - q.a.z)), 14, dt); this.p.root.rotation.y = this.yaw; this.p.update(dt, { pose: u < .72 ? 'jump' : 'fall', speed: 0, wind: 2, held: true }); if (u >= 1) { this.arc = null; this.vel.set(0, 0, 0); this.grounded = true; this.p.play('thud', { d: .5 }); this.g.audio.s('land'); q.res(); } }
  get target() { return this.mode === 'osk' || this.mode === 'fly' ? this.g.oskA.pos : this.mode === 'newt' ? this.g.newt.focus : this.pos; }
  setMode(m) { { const r = this.p.root.rotation; r.x = r.z = 0; } this.hopOn = null; this.arc = null; this.down = null; this.p.stop(); this.p.letGo(); this.mode = m; this.state = 'ground'; this.grab = null; this.vel.set(0, 0, 0); this.g.brolly.visible = false; }
  respawn(to = this.safe.clone()) { this.g.blink(() => { this.setMode('foot'); this.safe.copy(to); this.safeT = 0; this.pos.copy(to); this.pos.y += .1; this.vel.set(0, 0, 0); this.held = false; }); }
  update(dt) {
    const g = this.g, I = g.input; if (this.arc) { this.arcing(dt); return; } if (this.mode === 'newt') { g.newt.seat(dt); return; } if (this.held || g.cut) { this.idleT = 0; this.act = null; if (this.mode === 'foot' && !this.held) { g.brolly.visible = false; super.update(dt); } else if ((this.mode === 'fly' || this.mode === 'osk') && g.t - (this.satT ?? -9) < .12) { /* a scene has her on Osk's back, and poses her itself */ } else { this.p.root.rotation.y = this.yaw; this.p.update(dt, { pose: this.pose, held: true, ...this.st }); } return; }
    this.yawT = null; if (this.mode === 'foot') this.onFoot(dt, I); else if (this.mode === 'osk') this.onOsk(dt, I); else if (this.mode === 'fly') this.onFly(dt, I);
  }
  wish(I) { const c = this.g.cam.yaw, s = Math.sin(c), k = Math.cos(c); return V(-s * I.y + k * I.x, 0, -k * I.y - s * I.x); }
  tight() { const p = this.pos; for (const c of this.g.phys.near(p.x, p.z, .4)) { const b = c.y - c.hy; if (!c.ghost && b < p.y + 1.18 && b > p.y + .45 && this.g.phys.sd(c, p.x, p.z).d < .12) return true; } return false; }
  onFoot(dt, I) {
    const g = this.g, P = g.phys, p = this.pos, v = this.vel, w = this.wish(I), mag = Math.min(1, hyp(w.x, w.z)); this.coy = this.grounded ? .13 : this.coy - dt; this.buf = I.h.jump ? .14 : this.buf - dt; let pose = 'idle', sp = 0, climb = 0; const wl = g.water.level, bed = P.floor(p.x, p.y, p.z).y;
    // Moving platforms
    if (this.grounded && this.floorC?.dx !== undefined) { p.x += this.floorC.dx; p.z += this.floorC.dz; p.y += this.floorC.dy || 0; }
    if (this.grab) return this.pushing(dt, I, w);
    // Slide zone: the mossy chute
    const c = polyDist(p.x, p.z, PATHS.chute); if (g.slideOn && this.grounded && c.d < 5 && c.t > .02 && c.t < .97) { const A = PATHS.chute, k = Math.min(A.length - 2, c.t * (A.length - 1) | 0), dx = A[k + 1][0] - A[k][0], dz = A[k + 1][1] - A[k][1], L = hyp(dx, dz), sl = this.slideV = Math.min(11.5, (this.slideV || 3) + dt * 6); const sx = -dz / L, sz = dx / L, side = (w.x * sx + w.z * sz) * 4.5, mid = -((p.x - A[k][0]) * sx + (p.z - A[k][1]) * sz) * 1.3; v.x = damp(v.x, dx / L * sl + sx * (side + mid), 7, dt); v.z = damp(v.z, dz / L * sl + sz * (side + mid), 7, dt); v.y -= 19 * dt; if (this.buf > 0) { v.y = 6; this.grounded = false; this.buf = 0; g.audio.s('jump'); } P.move(this, dt); this.yaw = dampAng(this.yaw, Math.atan2(-v.x, -v.z), 8, dt); this.state = 'slide'; g.fx.leaves(p, dt); this.finish(dt, 'slide', 0); return; } this.slideV = 0;
    // Water: float and paddle
    // On the lily pond the water is springy: miss a pad and it throws you gently back up
    if (g.springy && wl - bed > .5 && g.springy(p.x, p.z) && this.state !== 'climb' && (v.y <= 0 && !this.grounded && p.y < wl + .04 || this.grounded && p.y < wl - .5)) { p.y = wl + .05; v.y = 8.6 * (I.b.jump ? 1.14 : 1); this.grounded = false; this.glide = this.latch = false; this.coy = 0; this.airT = 0; this.state = 'air'; g.audio.s('spring'); g.fx.splash(p, 24); g.fx.burst(p.clone(), 14, [.5, 1.2, 1.9], 3.4, .08); g.onSpring?.(); }
    if (wl - bed > .95 && p.y < wl - .5 && this.state !== 'climb') { if (this.state !== 'swim') { this.state = 'swim'; g.audio.s('splash'); g.fx.splash(p, 26); } this.grounded = false; p.y = damp(p.y, wl - .78, 6, dt); v.y = 0; v.x = damp(v.x, w.x * 3.1, 4, dt); v.z = damp(v.z, w.z * 3.1, 4, dt); if (mag > .1) this.yaw = dampAng(this.yaw, Math.atan2(-w.x, -w.z), 6, dt); if (this.buf > 0) { this.buf = 0; v.y = 7.4; this.state = 'air'; p.y = wl - .45; g.audio.s('splash'); g.fx.splash(p, 14); } else { p.y += .02; P.move(this, dt); } this.finish(dt, 'swim', hyp(v.x, v.z)); return; }
    if (this.state === 'swim') this.state = 'air';
    // Climb roots and vines
    if (this.state === 'climb') { const k = this.cl, s = P.sd(k, p.x, p.z), top = k.y + k.hy; climb = I.y; const tx = -s.nz, tz = s.nx, side = w.x * tx + w.z * tz; p.x += s.nx * (this.r + .02 - s.d) + tx * side * 1.7 * dt; p.z += s.nz * (this.r + .02 - s.d) + tz * side * 1.7 * dt; p.y += I.y * 2.5 * dt; this.yaw = dampAng(this.yaw, Math.atan2(s.nx, s.nz), 14, dt); v.set(0, 0, 0); if ((this.clT = (this.clT || 0) + Math.abs(climb) * dt) > .42) { this.clT = 0; g.audio.s('step', { surf: 'grass', v: 1.4 }); } if (this.buf > 0) { this.buf = 0; this.state = 'air'; v.set(s.nx * 4.6, 6.8, s.nz * 4.6); this.noClimb = .35; g.audio.s('jump'); } else if (p.y + .5 > top) { this.state = 'air'; v.set(-s.nx * 2.6, 5.4, -s.nz * 2.6); this.noClimb = .3; } else if (p.y <= P.floor(p.x + s.nx * .2, p.y, p.z + s.nz * .2).y + .02 && I.y < 0) this.state = 'ground'; if (P.sd(k, p.x, p.z).d > 1) this.state = 'air'; this.grounded = false; this.finish(dt, 'climb', 0, { climb: climb || side }); return; } this.noClimb = Math.max(0, (this.noClimb || 0) - dt);
    const cr = this.crouch = this.grounded && (I.b.crouch || (this.h < 1 && this.tight())); this.h = cr || (!this.grounded && this.h < 1 && this.tight()) ? .72 : 1.15;
    const top = cr ? 1.7 : I.b.run || g.romp ? 6.3 : 3.3, wading = 1 - .42 * smooth(.14, .62, g.water.top(p.x, p.z) - p.y); if (mag > .05) { const k = this.grounded ? 11 : this.glide ? 2.6 : 3.8, spd = (this.glide ? 7.6 : this.grounded ? top : Math.max(top, 4)) * wading; v.x = damp(v.x, w.x * spd, k, dt); v.z = damp(v.z, w.z * spd, k, dt); if (this.grounded) this.turn(Math.atan2(-w.x, -w.z), 12, 13, dt); else this.yaw = dampAng(this.yaw, Math.atan2(-w.x, -w.z), 6, dt); } else { const k = this.grounded ? 14 : .7; v.x = damp(v.x, 0, k, dt); v.z = damp(v.z, 0, k, dt); }
    if (this.buf > 0 && this.coy > 0 && !(cr && this.tight())) { v.y = 7.7; this.grounded = false; this.coy = this.buf = 0; g.audio.s('jump'); this.airT = 0; }
    // Umbrella
    // Once it is up it stays up until she lands or folds it. In the wind it opens by itself
    this.noWind = Math.max(0, (this.noWind || 0) - dt); const was = this.glide, can = this.brolly && !this.grounded; if (this.grounded) this.latch = false; else if (can && I.h.jump && (this.airT || 0) > .16) { this.latch = !this.latch; this.buf = 0; if (!this.latch) this.noWind = .9; } else if (can && I.b.jump && v.y < .4 && !this.noWind) this.latch = true;
    const wn = this.windy = can && !this.noWind ? g.wind.find(p, this.windy?.s) : null; if (wn) { this.latch = true; if (wn.s !== this.lastW) { this.lastW = wn.s; g.audio.s('whoosh'); g.onWind?.(wn.s, true); } } else if (this.lastW) { g.onWind?.(this.lastW, false); this.lastW = null; } this.glide = !!(can && this.latch); if (this.glide && !was) g.audio.s('open'); if (!this.glide && was) g.audio.s('close');
    if (wn) { const S = wn.s, i = wn.i, T = S.T[i], C = S.P[i], u = wn.u, sp = S.v * lerp(.72, 1, smooth(0, .16, u)) * lerp(.6, 1, smooth(1, .86, u)), k = 5.5 * dt / (1 + 5.5 * dt), e = 2.1; const tx = T.x * sp + (C.x - p.x) * e + w.x * 4.2, ty = T.y * sp + (C.y - p.y - .55) * e, tz = T.z * sp + (C.z - p.z) * e + w.z * 4.2; v.x += (tx - v.x) * k; v.y += (ty - v.y) * k; v.z += (tz - v.z) * k; if (hyp(T.x, T.z) > .25) this.yaw = dampAng(this.yaw, Math.atan2(-T.x, -T.z), 3.4, dt); this.drift = null; }
    else if (this.glide) v.y = damp(v.y, -1.15, 5, dt); else v.y = Math.max(-26, v.y - (v.y > 0 && I.b.jump ? 15.5 : 21) * dt);
    if (this.drift) { p.x += this.drift.x * dt; p.z += this.drift.z * dt; if (this.grounded || v.y < -6.5) this.drift = null; }
    P.move(this, dt); sp = hyp(v.x, v.z); this.airT = this.grounded ? 0 : (this.airT || 0) + dt;
    // Stepping onto something springy from the bank counts as landing on it
    if (!this.landed && this.grounded && this.floorC?.bounce && !g.cut) this.landed = { c: this.floorC, v: 0 };
    if (this.landed) { const L = this.landed, b = L.c?.bounce; if (b) { v.y = b * (I.b.jump ? 1.17 : 1); this.grounded = false; this.glide = this.latch = false; this.coy = 0; g.audio.s('bounce', { f: 1.5 - b / 26, v: L.c.onBounce ? .55 : 1 }); this.drift = null; L.c.onBounce?.(); g.fx.splash(p, 7); this.airT = 0; } else if (L.v < -4) { g.landing?.(L.c); if (L.v < -11 && !this.brolly) this.p.play('thud'); g.audio.s('land'); g.fx.dust(p, Math.min(9, -L.v)); } }
    const W = this.wall; if (W?.c.climb && !this.noClimb && w.x * -W.nx + w.z * -W.nz > .35 && p.y + .6 < W.c.y + W.c.hy) { this.state = 'climb'; this.cl = W.c; this.glide = this.latch = false; g.once('climb', '{move} to climb, {jump} to push off'); }
    else this.state = this.grounded ? 'ground' : 'air';
    if (cr) pose = 'crouch'; else if (this.grounded) pose = 'idle'; else if (this.glide) pose = 'glide'; else pose = v.y > 0 ? 'jump' : this.airT > .28 ? 'fall' : 'idle';
    if (this.grounded && !this.floorC?.bounce && !this.floorC?.unsafe && p.y > wl - .4) { this.safeT += dt; if (this.safeT > .35) { this.safe.copy(p); this.safeT = 0; g.crumb(p, this.yaw, false); } } else this.safeT = 0; if (p.y < g.killY) this.respawn();
    this.fidget(dt, pose, sp, mag); g.edge(p); this.finish(dt, pose, sp, {
      air: !this.grounded, vy: v.y, clearance: Math.max(0, p.y - bed)
    });
    this.foot(sp);
  }
  // Left alone she finds something to do, and what she does depends on where she is. Stopping short from a run makes her skid
  fidget(dt, pose, sp, mag) {
    const P = this.p, fast = this.fast || 0; if (this.grounded && pose === 'idle' && fast > 5 && mag < .1 && sp > 1.5 && !P.clip) { P.play('skid'); this.g.fx.dust(this.pos, 4); this.fast = 0; } else this.fast = sp > fast ? sp : damp(fast, sp, 5, dt);
    if (pose !== 'idle' || sp > .3 || !this.grounded) { this.idleT = 0; this.idleN = 4.5 + Math.random() * 3; return; } this.idleT = (this.idleT || 0) + dt; if (this.idleT > (this.idleN || 5) && !P.clip) { this.idleT = 0; this.idleN = 5 + Math.random() * 5 + this.habit(this.g.habits()); }
  }
  // Take hold of a box at whichever free end is nearest, and walk there first: never reach it through the box
  takeHold(q, reach = .385) {
    const g = this.g, ax = q.axis, bx = ax === 'x' ? 'z' : 'x', half = (ax === 'x' ? q.w : q.d) / 2 + reach, o = q.o.position, p = this.pos, r = .2; const clear = (a, b) => { const L = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(L / .12); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; for (const c of g.phys.near(x, z, .4)) if (c !== q.col && !c.ghost && c.y + c.hy > p.y + .3 && c.y - c.hy < p.y + 1.1 && g.phys.sd(c, x, z).d < .14) return false; } return true; };
    const free = v => { for (const c of g.phys.near(v.x, v.z, .4)) if (c !== q.col && !c.ghost && c.y + c.hy > p.y + .3 && c.y - c.hy < p.y + 1.1 && g.phys.sd(c, v.x, v.z).d < r) return false; return true; };
    const ends = [-1, 1].map(s => { const v = V(0, p.y, 0); v[ax] = o[ax] + s * half; v[bx] = o[bx] + (q.off || 0); return { s, v, d: hyp(v.x - p.x, v.z - p.z) }; }).filter(e => free(e.v)).sort((a, b) => a.d - b.d);
    // The way there: straight if she is already beyond that end, otherwise round whichever side of the box is clear
    const route = end => { if ((p[ax] - o[ax]) * end.s >= half - reach + .15) return clear(p, end.v) ? [end.v] : null; const side = Math.sign(p[bx] - o[bx]) || 1, w = (ax === 'x' ? q.d : q.w) / 2 + .24; const c = end.v.clone(); c[bx] = o[bx] + side * Math.max(w, Math.abs(p[bx] - o[bx])); const e = p.clone(); e[bx] = c[bx]; return clear(p, e) && clear(e, c) && clear(c, end.v) ? [e, c, end.v] : null; };
    let end = null, way = null; for (const e of ends) if ((way = route(e))) { end = e; break; } if (!end) { g.ui.hint('There’s no room to stand at the end of it yet.', 3); return false; }
    this.grab = q; q.side = end.s; q.reach = half; q.way = way; q.wayT = 0; return true;
  }
  pushing(dt, I, w) {
    const g = this.g, q = this.grab, ax = q.axis, bx = ax === 'x' ? 'z' : 'x', o = q.o.position, p = this.pos, face = V(0, 0, 0); face[ax] = -q.side; this.vel.set(0, 0, 0);
    if (q.way.length) { const t = q.way[0], dx = t.x - p.x, dz = t.z - p.z, L = hyp(dx, dz), st = 3 * dt; q.wayT += dt; if (L <= st || q.wayT > 1.4) { p.x = t.x; p.z = t.z; q.way.shift(); q.wayT = 0; } else { p.x += dx / L * st; p.z += dz / L * st; this.yaw = dampAng(this.yaw, Math.atan2(-dx, -dz), 14, dt); } this.finish(dt, 'idle', 2.4); return; }
    const old = o[ax]; let n = clamp(old + clamp(w[ax] * 1.5, -1.5, 1.5) * dt, q.min, q.max); const t = { x: o.x, z: o.z }; t[ax] = n; const hit = k => Math.abs(k.o.position.x - t.x) < (k.w + q.w) / 2 - .01 && Math.abs(k.o.position.z - t.z) < (k.d + q.d) / 2 - .01; if (g.pushables.some(k => k !== q && hit(k))) n = old;
    // Neither the box nor the girl may be moved into anything else that stands in the room
    const dir = Math.sign(n - old); if (dir) { const h1 = (ax === 'x' ? q.w : q.d) / 2, h2 = (ax === 'x' ? q.d : q.w) / 2 - .03; for (let i = -4; i <= 4 && n !== old; i++) { const e = V(0, 0, 0); e[ax] = n + dir * h1; e[bx] = o[bx] + h2 * i / 4; for (const c of g.phys.near(e.x, e.z, .1)) if (!c.dyn && !c.ghost && c.y + c.hy > q.col.y - q.col.hy + .12 && c.y - c.hy < q.col.y + q.col.hy && g.phys.sd(c, e.x, e.z).d < .01) { n = old; break; } } }
    const was = { x: p.x, z: p.z }; p[bx] = o[bx] + (q.off || 0); p[ax] = n + q.side * q.reach; for (const c of g.phys.near(p.x, p.z, .3)) if (c !== q.col && !c.ghost && c.y + c.hy > p.y + .3 && c.y - c.hy < p.y + 1 && g.phys.sd(c, p.x, p.z).d < .18 && g.phys.sd(c, p.x, p.z).d < g.phys.sd(c, was.x, was.z).d) { n = old; p[ax] = n + q.side * q.reach; break; }
    o[ax] = n; q.col[ax] = n; const sp = Math.abs(n - old) / dt; if (sp > .2 && (q.sT = (q.sT || 0) - dt) < 0) { q.sT = .3; g.audio.s('push'); } this.yaw = dampAng(this.yaw, Math.atan2(-face.x, -face.z), 16, dt); this.finish(dt, 'push', sp); if (I.h.act || I.h.jump || q.done) { this.grab = null; I.h.act = I.h.jump = false; } else { g.ui.prompt(I.key('act'), 'Let go'); g.promptHold = true; }
  }
  // Walking through long grass or flowers she lets a hand trail over the tops, and what she touches comes loose and drifts away
  brush(dt, sp, W) {
    const g = this.g, p = this.pos, f = fwd(this.yaw), rx = -f.z, rz = f.x, on = sp > .9 && sp < 4.4 && p.y > g.water.level + .3; if ((W.gn = (W.gn || 0) - dt) < 0) { W.gn = .2; const fl = g.meadow.zf || {}; const see = s => { const x = p.x + rx * s, z = p.z + rz * s; if (Math.abs(p.y - g.phys.height(x, z)) > .4) return [0, null]; let k = null; for (const q in ZONES) if (fl[q] && q !== 'ginkgo' && q !== 'maple' && inZone(q, x, z) > .35) k = q; return [k ? 1 : grassAt(x, z), k]; }; W.gL = see(-.55); W.gR = see(.55); if ((W.gs = (W.gs || 0) - .2) < 0) { W.gs = 4 + Math.random() * 4; W.sd = Math.random() < .5 ? 1 : -1; } }
    const L = W.gL[0] > .42, R = W.gR[0] > .42, both = W.gL[1] && W.gR[1], o = W.tr ||= { L: 0, R: 0 }; o.L = damp(o.L, on && L && (both || !R || W.sd < 0) ? 1 : 0, 3.2, dt); o.R = damp(o.R, on && R && (both || !L || W.sd > 0) ? 1 : 0, 3.2, dt);
    if ((W.pt = (W.pt || 0) - dt) < 0) { W.pt = .13 + Math.random() * .12; for (const k of ['L', 'R']) if (o[k] > .6) { const z = W['g' + k][1], a = U.uAmb.value, s = U.uSunCol.value, C = z ? { canola: [1, .86, .16], nemo: [.45, .62, 1], cosmos: Math.random() < .5 ? [1, .98, .92] : [1, .55, .76], lily: [1, .34, .24], lav: [.74, .56, .98], pampas: [1, .93, .78] }[z] : Math.random() < .35 ? [.98, .98, .9] : null; if (!C) continue; const h = this.p.J['hand' + k].getWorldPosition(V()); g.fx.add(h.add(V((Math.random() - .5) * .16, -.06, (Math.random() - .5) * .16)), V(-f.x * .5 + (Math.random() - .5) * .9 + .3, .55 + Math.random() * .6, -f.z * .5 + (Math.random() - .5) * .9 + .1), 1.3 + Math.random() * .9, .075 + Math.random() * .045, [0, 1, 2].map(i => C[i] * (['r', 'g', 'b'].map(q => a[q] * .5 + s[q] * .36)[i])).concat(.95), -.35, 1.5); } }
    return o.L + o.R > .01 ? o : null;
  }
  // How a small girl gets about: she skips when she's glad, puts her arms out along anything narrow, and is an aeroplane downhill
  whims(dt, pose, sp) {
    const g = this.g, W = this.wh ||= { t: 0, n: 0, d: 0, bal: 0, hill: 0 }, on = this.mode === 'foot' && this.grounded && pose === 'idle' && !this.p.hands.L && !this.p.hands.R && !g.hl.visible && !g.cut, e = this.p.expr; if (!on) { W.t = 0; W.d = 0; W.bal = 0; return {}; }
    if ((W.n -= dt) < 0) { W.n = .12; const p = this.pos, f = fwd(this.yaw), at = (a, b) => g.phys.floor(p.x + f.x * b - f.z * a, p.y + .1, p.z + f.z * b + f.x * a, .5).y; const l = p.y - at(-.62, .1), r = p.y - at(.62, .1); W.bal = l > .55 && r > .55 && p.y > g.water.level - .1 ? 1 : 0; W.hill = p.y - at(0, 1.1); }
    const sv = g.spark.v, glad = sv > .55 && !g.dark && (e === 'happy' || e === 'calm' || e === 'joy' || e === 'laugh'); W.t = sp > 2.4 && sp < 4.2 && glad && Math.abs(W.hill) < .3 && !W.bal ? W.t + dt : 0; W.d = sp > 5 && W.hill > .16 && glad ? W.d + dt : Math.max(0, W.d - dt * 2.5);
    const w0 = sv > .9 ? 1.1 : 3, skip = W.t > w0 && (W.t - w0) % 9.5 < (sv > .9 ? 7 : 4) ? 1 : 0; return { skip: g.wade.depth(this) > .1 ? 0 : skip, bal: (W.bal || g.wade.depth(this) > .28 && sp > .3) && sp < 5, plane: W.d > .3 || g.glee && sp > 4.6, trail: skip || W.bal ? null : this.brush(dt, sp, W) };
  }
  finish(dt, pose, sp, st = {}) { const y = this.p.root.rotation, dy = angDiff(y.y, this.yaw) / Math.max(dt, .001); y.y = this.yaw; this.g.brolly.visible = this.glide === true && this.mode === 'foot' && pose === 'glide'; this.g.roll.visible = this.brolly && !this.g.brolly.visible && pose !== 'lie'; this.p.update(dt, { pose, speed: sp, yawRate: clamp(dy, -6, 6), wind: this.glide ? 6 : 1, ...this.whims(dt, pose, sp), ...st }); { const k = clamp(this.p.u.uSwB.value.z, 0, .12), R = this.g.roll; R.position.z = .278 + k * 1.05; R.rotation.x = -.08 - k * .9; } }
  // All of Osk has to fit, not just his middle: chest, head and tail each keep clear of whatever is solid. He slides along it and turns away
  bump(o, dt) {
    const g = this.g, f = this.fly, d = fwd(o.yaw), fly = this.mode === 'fly', cp = fly ? Math.sin(f.pitch) : 0; for (const [ahead, R, up, low] of fly ? [[0, 1.75, 1.35, 1.3], [3.6, 1.05, .8, .8], [-3.6, .8, .6, .6]] : [[3.1, .72, 2.5, -.9], [-3.0, .62, 2.1, -1.1]]) {
      const x = o.pos.x + d.x * ahead, z = o.pos.z + d.z * ahead, y = o.pos.y + (fly ? 1.7 + cp * ahead : 0); for (const c of g.phys.near(x, z, R + .5)) {
        if (c.ghost || c.bounce || c.npc || c.osk || c.t === 'c' && c.r < .16) continue; const top = c.y + c.hy, bot = c.y - c.hy, over = fly ? top + low - y : top + low - o.pos.y, under = fly ? y + up - bot : o.pos.y + up - bot; if (over <= 0 || under <= 0) continue; const s = g.phys.sd(c, x, z), pen = R - s.d; if (pen <= 0) continue;
        if (fly && over < pen && over < 2.2) { o.pos.y += over; f.pitch = Math.max(f.pitch, .10); } else if (fly && under < pen && under < 2.2) { o.pos.y -= under; f.pitch = Math.min(f.pitch, -.10); }
        else { o.pos.x += s.nx * pen; o.pos.z += s.nz * pen; const into = -(d.x * s.nx + d.z * s.nz); if (into > .05) { const side = Math.sign(d.z * s.nx - d.x * s.nz) || 1; o.yaw += side * Math.min(1, into * 1.6) * dt * 2.6 * (ahead < 0 ? -1 : 1); if (fly) { f.speed *= 1 - Math.min(.9, dt * 2.2 * into); if (into > .5 && !(this.bumpT > 0)) { this.bumpT = .8; g.audio.s('land'); g.osk.play('flinch', { k: .5, d: .9 }); } } } }
      } } this.bumpT = Math.max(0, (this.bumpT || 0) - dt);
  }
  // Riding -------------------------------------------------------------------------
  // Position is supplied by the seat or by the approach to it. Keep the
  // same pivot for both the rider and the hands through a bank or a loop.
  ridePose(actor, dt, weight = 1) {
    const g = this.g, rear = actor !== this, seat = rear ? g.osk.seat2 : g.osk.seat;
    const ride = actor.rider ||= riderHands(g.osk, rear), offset = rear ? .62 : .52;
    if (ride.token !== g.tok) { ride.token = g.tok; ride.L.free = ride.R.free = 0; }
    this.satT = g.t;
    actor.p.root.rotation.set(0, actor.yaw, 0);
    ride.tilt.copy(actor.p.root.quaternion).invert().multiply(seat.getWorldQuaternion(ride.frame ||= new THREE.Quaternion()));
    if (weight < 1) ride.tilt.slerp(ride.identity ||= new THREE.Quaternion(), 1 - weight);
    ride.up.set(0, 1, 0).applyQuaternion(ride.tilt).applyQuaternion(actor.p.root.quaternion);
    actor.pos.y += offset;
    actor.pos.addScaledVector(ride.up, -offset);
    ride.weight = weight;
    ride.L.update(seat.matrixWorld); ride.R.update(seat.matrixWorld);
    const fast = this.mode === 'fly' ? smooth(14, 28, this.fly.speed) : 0;
    actor.p.update(dt, { pose: 'ride', speed: 0, fast, wind: 6, over: actor.st.over, spread: actor.st.spread, bank: actor.st.bank, ride });
  }
  seat(dt, movePassenger) {
    const g = this.g, J = g.juni;
    this.satT = g.t;
    g.osk.root.updateMatrixWorld(true);
    const board = (actor, seat, offset, hop, duration, height) => {
      seat.getWorldPosition(actor.pos); actor.pos.y -= offset;
      actor.yaw = g.oskA.yaw;
      if (actor === J && movePassenger) movePassenger(dt);
      if (!hop) { this.ridePose(actor, dt); return; }
      hop.t = Math.min(1, hop.t + dt / duration);
      const u = Math.max(0, hop.t);
      actor.pos.lerp(hop.a, 1 - smooth(0, 1, u));
      actor.pos.y += Math.sin(u * Math.PI) * height;
      if (hop.yaw != null) actor.yaw = hop.yaw + angDiff(hop.yaw, actor.yaw) * smooth(.55, 1, u);
      if (u < .82) {
        actor.p.root.rotation.set(0, actor.yaw, 0);
        actor.p.update(dt, { pose: 'jump', speed: 0, wind: 3, held: true });
      } else this.ridePose(actor, dt, smooth(.82, 1, u));
    };
    board(this, g.osk.seat, .52, this.hopOn, .72, .85);
    if (this.hopOn?.t >= 1) { this.hopOn = null; g.audio.s('land'); g.osk.play('nudge'); }
    if (g.jRide) {
      board(J, g.osk.seat2, .62, this.hopJ, .80, .90);
      if (this.hopJ?.t >= 1) this.hopJ = null;
      J.pose = this.hopJ && this.hopJ.t < .82 ? 'jump' : 'ride';
    }
  }
  // Coming down in the open: he brakes with his sails, reaches for the ground and takes the weight
  settle(dt) {
    const g = this.g, o = g.oskA, L = this.down, fl = Math.max(g.phys.floor(o.pos.x, o.pos.y + 1.5, o.pos.z, 1).y, g.water.level - 1.3), h = o.pos.y - fl; L.t += dt; o.sp = damp(o.sp, h > 5 ? 9 : 3.2, 1.4, dt); L.vy = damp(L.vy, -clamp(h * .85, 1.5, 9), 3, dt); const d = fwd(o.yaw); o.vel.set(d.x * o.sp, L.vy, d.z * o.sp); o.pos.addScaledVector(o.vel, dt); this.bump(o, dt); const fr = smooth(7.5, 2.2, h); if (o.pos.y <= fl + .02 || L.t > 9) { o.pos.y = fl; this.down = null; o.vel.y = 0; o.grounded = true; g.osk.play('touch'); g.landFx(); g.osk.update(dt, { pose: 'stand', speed: o.sp }); this.seat(dt); return; }
    g.osk.root.rotation.y = o.yaw; g.osk.update(dt, { pose: 'fly', speed: 0, pitch: -.18 * (1 - fr), bank: 0, flare: fr }); if (g.osk.beat > .12) g.audio.s('flap', { v: .6 }); this.seat(dt); }
  onOsk(dt, I) { if (this.down) { if (I.h.jump && this.g.canFly) { this.down = null; this.setMode('fly'); this.fly.speed = 12; this.fly.pitch = .5; this.g.audio.s('flap'); return; } return this.settle(dt); } const g = this.g, o = g.oskA, w = this.wish(I), mag = Math.min(1, hyp(w.x, w.z)), top = I.b.run ? 13 : 8.4; if (mag > .1) { const t = Math.atan2(-w.x, -w.z); o.yaw = dampAng(o.yaw, t, 3.6, dt); } o.sp = damp(o.sp || 0, mag * top, 2.8, dt); const f = fwd(o.yaw); o.vel.x = f.x * o.sp; o.vel.z = f.z * o.sp; this.buf = I.h.jump ? .16 : this.buf - dt; if (this.buf > 0 && o.grounded) { o.vel.y = 9.4; o.grounded = false; this.buf = 0; g.audio.s('whoosh'); o.airT = 0; } else if (I.h.jump && !o.grounded && g.canFly) { this.setMode('fly'); this.fly.speed = 12; this.fly.pitch = .5; g.audio.s('flap'); return; } o.vel.y -= 21 * dt; const wl = g.water.level; g.phys.move(o, dt); this.bump(o, dt); if (o.pos.y < wl - 1.5) { o.pos.y = damp(o.pos.y, wl - 1.4, 8, dt); o.vel.y = Math.max(0, o.vel.y); o.grounded = true; } g.edge(o.pos); const real = hyp(o.vel.x, o.vel.z); if (o.grounded && real > 3) g.crumb(o.pos, o.yaw, true); o.sp = Math.min(o.sp, real + 1.5); g.osk.root.rotation.y = o.yaw; g.osk.update(dt, { pose: o.grounded ? 'stand' : 'stand', speed: o.grounded ? real : 2, over: o.grounded ? {} : { FL: .9, FR: .9, BL: -.9, BR: -.9, fan: .9 } }); if (o.grounded && real > 1 && (o.fs = (o.fs || 0) - dt * real) < 0) { o.fs = 2.4; g.audio.s('land'); g.fx.dust(o.pos, 4); g.osk.speed > 7 && g.audio.s('bell', { pan: 0 }); } this.seat(dt); if (o.pos.y < g.killY) { o.pos.copy(o.safe || o.pos); } else if (o.grounded) (o.safe ||= V()).copy(o.pos); }
  onFly(dt, I) { const g = this.g, o = g.oskA, f = this.fly, inv = g.save.inv ? -1 : 1; this.curl(dt, I); this.dodge(dt, I, o); const top = this.ball > 0 ? 40 : Math.max(g.flyMin ? g.flyMin + (I.b.run ? 6 : 0) : 0, (I.b.run ? 30 : I.b.crouch && !g.canCurl && !g.canDodge ? 8 : 17) * (g.flyMul || 1)); f.boost = Math.max(0, f.boost - dt * .7); f.speed = damp(f.speed, top + f.boost * 18, this.ball > 0 ? 7 : I.b.run || f.boost ? 1.8 : 1.1, dt); { let w = I.y * inv * .72 + (I.b.jump ? .6 : 0); const A = g.flyAssist && Math.abs(I.y) < .3 && !I.b.jump && g.flyAssist(); /* after something that dives and climbs: he goes up and down with it by himself unless told otherwise */ if (A) w = clamp(Math.atan2(A.y - o.pos.y, Math.max(8, hyp(A.x - o.pos.x, A.z - o.pos.z))) * 1.15, -.85, .85); f.pitch = damp(f.pitch, clamp(w, -.85, .85), A ? 3.2 : 2.4, dt); } f.bank = damp(f.bank, -I.x * .72, 3, dt); o.yaw -= I.x * dt * lerp(1.35, .95, smooth(12, 30, f.speed)); this.lean(dt, I, o, f); const d = fwd(o.yaw), cp = Math.cos(f.pitch); o.vel.set(d.x * cp * f.speed, Math.sin(f.pitch) * f.speed, d.z * cp * f.speed); if (g.gust) o.vel.add(g.gust); o.pos.addScaledVector(o.vel, dt);
    this.hill(dt, o, f, d); if (o.pos.y > 210) o.pos.y = damp(o.pos.y, 210, 2, dt); const R = hyp(o.pos.x - 60, o.pos.z + 260); const Rm = g.rim || 400; if (R > Rm) { const t = Math.atan2(o.pos.x - 60, o.pos.z + 260); o.yaw = dampAng(o.yaw, t, 1.6 * smooth(Rm, Rm + 60, R), dt); g.once('edge', 'The valley ends here. Osk turns for home.'); }
    this.bump(o, dt);
    g.osk.root.rotation.y = o.yaw; g.osk.update(dt, { pose: 'fly', speed: 0, pitch: f.pitch * .7, bank: f.bank, flap: I.b.run || f.boost ? 1 : I.b.jump ? .7 : 0 }); if (g.osk.beat > .12) g.audio.s('flap', { v: clamp(g.osk.beat * 1.7, .25, 1.1) }); g.audio.ambient('fly', smooth(8, 32, f.speed) * .22, .8 + f.speed * .03); this.spin(dt); o.safe = null; }
  // Over he goes, wing over wing, with everybody holding on
  spin(dt) { const g = this.g, w = this.whirl, R = g.osk.root; let a = 0; if (w) { w.t = Math.min(1, w.t + dt / w.d); a = w.dir * w.n * TAU * (w.wob ? ease.out(w.t) : ease.io(w.t)); if (w.t >= 1) { this.whirl = null; a = 0; } } R.rotation.z = a; this.seat(dt); }
  // Quickly, to one side: he goes right over, wing over wing, and whatever it was goes through the place where he was
  dodge(dt, I, o) {
    const g = this.g; this.dgCd = Math.max(0, (this.dgCd || 0) - dt); if (g.canDodge && I.h.crouch && this.dgCd <= 0) { const s = Math.abs(I.x) > .25 ? Math.sign(I.x) : g.dodgeUntil > g.t && g.dodgeSide || (Math.random() < .5 ? 1 : -1); this.dg = { t: 0, s }; this.dgCd = .66; this.whirl = { t: 0, d: .64, n: 1, dir: -s }; g.audio.s('curl'); g.audio.s('whoosh', { pan: s * .4 }); if (Math.random() < .5) g.oskV('huff', { v: .7, soft: true }); this.onDodge?.(s); }
    const D = this.dg; if (!D) return; D.t += dt; const k = Math.max(0, 1 - D.t / .52), v = 46 * k * D.s; o.pos.x += Math.cos(o.yaw) * v * dt; o.pos.z -= Math.sin(o.yaw) * v * dt; if (k > .2 && Math.random() < dt * 50) g.fx.add(V(o.pos.x, o.pos.y + 1.4 + (Math.random() - .5) * 2, o.pos.z), V(-Math.cos(o.yaw) * v * .2, (Math.random() - .5) * 3, Math.sin(o.yaw) * v * .2), .6, .14 + Math.random() * .2, [.9, .95, 1.5, .9], 0, 1); if (D.t > .75) this.dg = null;
  }
  // Nose to tail, and roll. For a second nothing in the sky can prick him, and the two of them are tucked up safe in the middle
  curl(dt, I) {
    const g = this.g, f = this.fly; this.ballCd = Math.max(0, (this.ballCd || 0) - dt); if (g.canCurl && I.h.crouch && !(this.ball > 0) && this.ballCd <= 0) { this.ball = 1.05; this.ballCd = 1.45; f.speed = Math.max(f.speed, 24); g.audio.s('curl'); g.onCurl?.(); }
    if (!(this.ball > 0)) { if (this.bk > 0) this.tuck(dt); return; } this.ball = Math.max(0, this.ball - dt); this.tuck(dt); if (!this.ball) f.boost = Math.max(f.boost, .35);
  }
  tuck(dt) {
    const g = this.g, o = g.oskA, B = g.ballO, k = this.bk = damp(this.bk || 0, this.ball > .12 ? 1 : 0, this.ball > .12 ? 16 : 13, dt); B.visible = k > .05; g.osk.root.scale.setScalar(lerp(1, .55, smooth(0, .6, k))); const s = k < .5; g.osk.root.visible = s; this.p.root.visible = s; if (g.jRide) g.juni.p.root.visible = s; B.scale.setScalar(Math.max(.01, smooth(.15, .9, k)) * (1 + .06 * Math.sin(g.t * 30) * k)); this.roll_ = (this.roll_ || 0) - dt * 21; B.rotation.set(0, o.yaw, 0); B.children[0].rotation.x = this.roll_; B.position.set(o.pos.x, o.pos.y + 1.75, o.pos.z);
    if (k > .4 && Math.random() < dt * 60) g.fx.add(V(o.pos.x + (Math.random() - .5) * 3, o.pos.y + 1.7 + (Math.random() - .5) * 3, o.pos.z + (Math.random() - .5) * 3), V((Math.random() - .5) * 3, Math.random() * 2, (Math.random() - .5) * 3), 1.1, .16, Math.random() < .7 ? [.70, .95, .30, 1] : [1.6, 1.15, .4, 1], -2, 1.4); if (k < .02) this.unball();
  }
  unball() { const g = this.g; if (!this.bk && !this.ball) return; this.ball = this.bk = 0; if (g.ballO) g.ballO.visible = false; g.osk.root.scale.setScalar(1); g.osk.root.visible = true; this.p.root.visible = true; if (g.jRide) g.juni.p.root.visible = true; }
  // The hills are as solid as the houses. He sees a slope coming and lifts over it; a cliff turns him aside; no part of him ever goes into the ground
  hill(dt, o, f, d) {
    const g = this.g, wl = g.water.level, G = k => Math.max(heightAt(o.pos.x + d.x * k, o.pos.z + d.z * k), wl), far = 4 + f.speed * .7, up = Math.max(G(far) - o.pos.y + 3.2, (G(far * .55) - o.pos.y + 3) * 1.6); if (up > 0) f.pitch = damp(f.pitch, Math.max(f.pitch, clamp(Math.atan2(up, far) * 1.25, 0, .85)), 5.5, dt);
    for (const k of [3.4, 0, -3.4]) for (let i = 0; i < 6; i++) { const y = o.pos.y + Math.sin(f.pitch) * k * .7, e = G(k) - y; if (e < 1.4) break; const s = g.phys.slope(o.pos.x + d.x * k, o.pos.z + d.z * k), l = hyp(s.x, s.z); if (l < .7) break; const nx = s.x / l, nz = s.z / l, m = Math.min(.6, e / l); o.pos.x += nx * m; o.pos.z += nz * m; if (i) continue; const into = -(d.x * nx + d.z * nz); if (into > .05) { o.yaw += (Math.sign(d.z * nx - d.x * nz) || 1) * Math.min(1, into * 1.6) * dt * 2.4; f.speed *= 1 - Math.min(.9, dt * 1.8 * into); } }
    const fl = Math.max(G(0), G(3.4) - Math.sin(f.pitch) * 2.4 - .5, G(-3.4) + Math.sin(f.pitch) * 2.4 - .5), mn = fl + 1.6; if (o.pos.y < mn) { o.pos.y = Math.max(damp(o.pos.y, mn, 9, dt), fl + .45); f.pitch = Math.max(f.pitch, .12); }
  }
  // Osk knows where he's going. Let go and he leans toward the next ring; steer the same way and he helps a little; steer away and he leaves you to it
  lean(dt, I, o, f) {
    const g = this.g, T = g.aid?.(); f.free = Math.max(0, (f.free || 0) - dt); if (!T || g.save.aid === false) return; const dx = T.x - o.pos.x, dz = T.z - o.pos.z, D = hyp(dx, dz), dy = angDiff(o.yaw, Math.atan2(-dx, -dz)), s = Math.sign(dy), help = -I.x * s; if (help < -.3 || Math.abs(I.y) > .3 && Math.abs(I.x) > .3) f.free = 1.1; if (f.free > 0) return; const k = clamp(1.25 - D / 260) * (Math.abs(I.x) < .15 ? 1 : .45), a = clamp(dy * 1.5, -1, 1) * k; o.yaw += a * .95 * dt; f.bank = damp(f.bank, clamp(f.bank + a * .42, -.8, .8), 3, dt);
    if (Math.abs(I.y) < .15 && !I.b.jump) { const want = clamp(Math.atan2(T.y - 1.6 - o.pos.y, Math.max(8, D)), -.5, .5) * (Math.abs(dy) < 1.2 ? 1 : .3); f.pitch = damp(f.pitch, want * k, 2.6, dt); }
  }
}
// Third-person camera ----------------------------------------------------------------
// What the camera follows and how far back it sits depends on what she's riding
export class Cam {
  constructor(g) { this.g = g; this.c = g.gfx.cam; this.scenery = new ShotScenery(); this.yaw = 0; this.pitch = .22; this.dist = 5; this.t = V(); this.shot = null; this.shake = 0; this.look = V(); this.fov = 50; this.off = 0; }
  // Scenes are composed for a wide picture. On a tall screen, find who is in that picture, turn to put them in the middle and open the lens
  // just far enough to hold them all, instead of cutting them off at the sides
  frame(dt) {
    const g = this.g, c = this.c, t = Math.tan(this.fov * Math.PI / 360), W = t * 1.7, S = [], q = V(); c.updateMatrixWorld(true); const inv = c.matrixWorldInverse.copy(c.matrixWorld).invert();
    let low = 9, high = -9;
    // The full occlusion ray can span the entire valley. Check the framing
    // first, and only test walls for subjects that can affect the lens.
    const local = this.localPoint ||= V(), wide = c.aspect >= 1.45;
    const add = (o, r, up = 0, face) => {
      // A wide shot can only tilt for a face. A moth disappearing
      // over the sea should never trigger a ray across the whole valley.
      if (!o || (wide && !face)) return;
      o.getWorldPosition(q); q.y += up;
      local.copy(q).applyMatrix4(inv);
      if (local.z > -.25) return;
      const x = local.x / -local.z, y = local.y / -local.z, w = r / -local.z;
      if (Math.abs(x) >= W + w * .3 || Math.abs(y) >= t * 1.15 + w) return;
      const D = q.distanceTo(c.position);
      if (D > 3.5 && g.phys.ray(c.position, q.sub(c.position).divideScalar(D), D, .3, D * .62) < D * .62) return;
      S.push([Math.max(-W, x - w), Math.min(W, x + w), w, y]);
      if (face && w < t * .82) {
        low = Math.min(low, y - w * .56);
        high = Math.max(high, y + w * .87);
      }
    };
    if (!this.shot?.low) {
      for (const a of [g.pl, g.juni, g.gran]) if (a?.p.root.visible) add(a.p.headM, a.p.o.HR * a.p.s * 1.64, 0, 1); if (g.osk?.root.visible) { const h = g.osk.J?.head || g.osk.root, near = Math.min(...[g.pl, g.juni, g.gran].filter(a => a?.p.root.visible).map(a => a.p.J.head.getWorldPosition(q).distanceTo(c.position))); /* only his nose in the way of somebody's close-up? Then the picture is about them */ if (!(near < 9 && h.getWorldPosition(q).distanceTo(c.position) < near * .72 || near < 5.6 && g.pl.mode === 'fly')) add(h, 1.5); } if (g.moth?.root.visible) add(g.moth.root, Math.min(5.5, g.moth.root.position.distanceTo(c.position) * .22), .8); if (g.ferry?.root.visible && g.newt?.focus) { q.copy(g.newt.focus); const n = this.fo ||= new (c.position.constructor)(); n.copy(g.newt.focus); add({ getWorldPosition: v => v.copy(n) }, 1.5); }
      if (this.also) { const z = this.also(); add({ getWorldPosition: v => v.copy(z) }, .24); }
    }
    const top = Math.max(0, ...S.map(s => s[2])), L = S.filter(s => s[2] > top * .24); let lo = -W * .46, hi = W * .46, y = 0; if (L.length) { lo = Math.min(...L.map(s => s[0])); hi = Math.max(...L.map(s => s[1])); y = L.reduce((n, s) => n + s[3], 0) / L.length; }
    if (wide) { lo = -.001; hi = .001; } else if (this.shot?.low) { lo = -W * .42; hi = W * .42; } // this one is about what they are looking at, and that is in the middle
    const hw = Math.max((hi - lo) / 2 * 1.18 + .02, t * c.aspect * 1.04, L.length ? 0 : W * .46), v = wide ? t : clamp(hw / c.aspect, t, 1.0), cx = clamp((lo + hi) / 2, -W * .8, W * .8), F = this.fr, cut = !F || this.scenery.cut; // Nobody's face may end up underneath the speech box
    // Preserve the authored framing inside the safe area. A push-in can
    // otherwise crop a face at the top, especially while a line is held.
    const tilt = Math.tan(Math.atan(v) * .16 * clamp((v - t) / t));
    const floor = (wide ? -.52 : -.36) * v - (low + tilt);
    const ceiling = .79 * v - (high + tilt);
    const dy = this.shot?.low ? 0 : clamp(floor > ceiling ? (floor + ceiling) * .5 : clamp(0, floor, ceiling), -.55 * v, .8 * v);
    if (cut) this.fr = { x: cx, v, y: dy }; else { F.x = damp(F.x, cx, 1.6, dt); F.v = damp(F.v, v, 1.6, dt); F.y = damp(F.y, dy, 1.6, dt); }
    const R = this.fr; c.rotateY(-Math.atan(R.x)); c.rotateX(-Math.atan(R.v) * .16 * clamp((R.v - t) / t) - Math.atan(R.y)); return Math.atan(R.v) * 360 / Math.PI;
  }
  behind(yaw = this.g.pl.yaw, pitch = .2) { this.yaw = yaw; this.pitch = pitch; this.snap = true; this.off = 0; }
  update(dt) {
    const g = this.g, c = this.c, [lx, ly] = this.lk = g.input.look(), P = g.pl;
    if (this.shot) { const s = this.shot; s.t += dt; const k = s.dur ? clamp(s.t / s.dur) : 1, e = s.ease(k); if (s.fn) s.fn(c.position, this.look, e, s.dur === 60 && s.t > 9 ? 9 + 3.5 * (1 - Math.exp((9 - s.t) / 3.5)) : s.t); /* a shot held while somebody reads drifts to a stop, and never on into the scenery */ else { c.position.lerpVectors(s.p0, s.p1, e); this.look.lerpVectors(s.l0, s.l1, e); } if (!g.indoor) c.position.y = Math.max(c.position.y, heightAt(c.position.x, c.position.z) + .32); this.fov = lerp(s.f0, s.f1, e); c.up.set(0, 1, 0); c.lookAt(this.look); if (k >= 1 || g.skipping) s.done?.(); this.snap = true; }
    else if (g.roomCam && P.mode === 'foot') {
      // One room, seen from up by the ceiling, by somebody sitting very still. She can move about in the middle of the picture without the camera stirring at
      // all; when she goes further it glides after her, and it leans a little towards whatever she is chasing. Nothing here ever jumps from one thing to another
      const R = g.roomCam, B = R.box, ph = c.aspect < .8, S = this.rs ||= {}, fresh = this.snap || !this.inRoom, wd = clamp((c.aspect - .5) / .9), hx = lerp(.26, 1.25, wd), hz = lerp(.45, .80, wd), smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, soft = (v, lo, hi) => -smin(-smin(v, hi, .5), -lo, .5);
      this.off = clamp(damp(this.off - lx, 0, g.input.lookT < 1 ? 0 : 1.1, dt), -1.1, 1.1); if (fresh) Object.assign(S, { tx: P.pos.x, tz: P.pos.z, bx: 0, bz: 0, x: P.pos.x, z: Math.min(2.5, P.pos.z), vx: 0, vz: 0 }); this.inRoom = true;
      const past = (v, h) => Math.max(0, v - h) + Math.min(0, v + h), mx = past(P.pos.x - S.tx, hx), mz = past(P.pos.z - S.tz, hz), b = R.lean(), h = Math.min(dt, .034), w = lerp(5.2, 4.2, wd); S.tx += mx; S.tz += mz; S.bx = damp(S.bx, b.x, 1.3, dt); S.bz = damp(S.bz, b.z, 1.3, dt);
      const gl = (k, to, v) => { const V_ = 'v' + k; S[V_] += (w * w * (to - S[k]) + 2 * w * (v * .8 - S[V_])) * h; S[k] += S[V_] * h; }; gl('x', S.tx + S.bx, mx / Math.max(dt, .004)); gl('z', smin(S.tz + S.bz, 2.5, .5), P.pos.z < 2.3 ? mz / Math.max(dt, .004) : 0);
      const D = R.d * (c.aspect < 1.2 ? 1.12 : 1), Q = c.position.set(soft(S.x * lerp(.82, .62, wd) + Math.sin(this.off) * D, B[0], B[1]), R.y, soft(S.z + Math.cos(this.off) * D, B[2], B[3])), T = (this.rt ||= V()).set(S.x, R.floor, S.z), H = this.rh ||= V(); c.up.set(0, 1, 0);
      // However fast she goes, she is in the picture, and not at the very edge of it: the further out she gets, the more the camera turns with her
      c.lookAt(T); c.updateMatrixWorld(); H.set(P.pos.x, P.pos.y + .55, P.pos.z).project(c); { const L = Q.distanceTo(T), ty = Math.tan(c.fov * Math.PI / 360) * L, ov = (v, m) => { const q = Math.max(0, Math.abs(v) - m); return Math.sign(v) * q * Math.min(1, q / .12 + .15); }, ex = ov(H.x, ph ? .46 : .62), ey = H.y > 0 ? ov(H.y, ph ? .36 : .14) : ov(H.y, .38); T.x += ex * ty * c.aspect; T.z -= ey * ty * 1.35; /* never so far down that it is looking at its own feet: there, left and right change places */ T.z = smin(T.z, Q.z - 1.3, .5); }
      this.look.copy(T); c.lookAt(T); const y = Math.atan2(Q.x - T.x, Q.z - T.z); this.yaw = fresh ? y : dampAng(this.yaw, y, 5, dt); this.pitch = .42; this.dist = Q.distanceTo(T); this.t.copy(T); this.fov = R.fov + (ph ? 6 : 0); this.snap = false; P.p.root.visible = true; this.hid = false;
    }
    else {
      this.inRoom = false; const m = P.mode, z = 1 + (g.input.zoom || 0); this.pitch = clamp(this.pitch + ly, -.75, 1.25); if (m === 'fly' || m === 'newt') { const N = m === 'newt', nw = g.newt; this.off = damp(this.off - lx, 0, g.input.lookT < .6 ? .05 : 1.4, dt); /* whatever he is chasing is kept in the picture, even a narrow one, while he swings about after it */ let hd = 0; if (!N && g.heed) { const q = g.heed(), o = g.oskA, w = this.c.aspect < .8 ? .85 : .5, dd = hyp(q.x - o.pos.x, q.z - o.pos.z); hd = clamp(angDiff(o.yaw, Math.atan2(-(q.x - o.pos.x), -(q.z - o.pos.z))) * .75, -w, w) * smooth(6, 16, dd); } this.hd = damp(this.hd || 0, hd, 2.6, dt); this.yaw = dampAng(this.yaw, (N ? (nw.run && !nw.auto ? nw.run.look(nw) + nw.run.view.y : nw.yaw) : g.oskA.yaw + this.hd) + this.off, N ? (nw.run ? 3.6 : 2.9) : 3.4, dt); if (g.input.lookT > .8) this.pitch = damp(this.pitch, N ? (nw.run ? nw.run.view.p : .31) - nw.pitch * .12 : .2 - P.fly.pitch * .45, 1.6, dt); } else { this.yaw -= lx; const v = m === 'osk' ? g.oskA.vel : P.vel, sp = hyp(v.x, v.z); if (g.input.lookT > 1.1 && sp > 1.5) { const t = Math.atan2(-v.x, -v.z), d = angDiff(this.yaw, t); if (Math.abs(d) < 2.5) this.yaw += d * (1 - Math.exp(-dt * (g.input.mode === 'touch' ? 1.5 : 1.0) * Math.min(1, sp / 6) * (P.windy ? 2.4 : 1))); if (P.state === 'slide') this.yaw = dampAng(this.yaw, t, 2.6, dt); } if (g.input.lookT > 2 && sp > 2) this.pitch = damp(this.pitch, m === 'osk' ? .2 : g.romp ? .19 : g.vista ?? .24, .6, dt); }
      const D = { foot: P.crouch ? 3.3 : P.windy ? 7.8 : P.glide ? 7 : 5.3, osk: 12.5, fly: 15 + smooth(16, 32, P.fly.speed) * 3, newt: 8.2 + smooth(6, 22, g.newt?.sp || 0) * 2.2 }[m] * z * (this.c.aspect < .8 && m === 'foot' ? .84 : 1) * (g.indoor ? .72 : 1), H = { foot: P.crouch ? .75 : 1.2, osk: 3.2, fly: 2.6, newt: 2.1 }[m]; const T = V(P.target.x, (m === 'foot' && P.grounded && P.p.fY != null && Math.abs(P.p.fY - P.pos.y) < .5 ? P.p.fY : P.target.y) + H, P.target.z); if (this.snap) { this.t.copy(T); } else { const k = 1 - Math.exp(-dt * (m === 'foot' ? 13 : 16)), ky = 1 - Math.exp(-dt * (P.grounded || m !== 'foot' ? 9 : 5.5)); this.t.x += (T.x - this.t.x) * k; this.t.z += (T.z - this.t.z) * k; this.t.y += (T.y - this.t.y) * ky; if (Math.abs(T.y - this.t.y) > 3.4) this.t.y = T.y - Math.sign(T.y - this.t.y) * 3.4; }
      // Osk is big. When he fills the space behind her, the camera rises and looks over his back
      let want = 0, turn = 0; const ray = (p, w = 0) => { const c1 = Math.cos(p); return g.phys.ray(this.t, V(Math.sin(this.yaw + w) * c1, Math.sin(p), Math.cos(this.yaw + w) * c1), D); }; if (m === 'foot' && !g.indoor && g.oskBody.on && g.oskSide().distanceTo(this.t) < 6.5) { let b = ray(this.pitch); for (let k = 1; k < 6 && b < 2.6; k++) { const p = Math.min(1.32, this.pitch + k * .24), r = ray(p); if (r > b + .5) { b = r; want = p - this.pitch; } } if (b < 1.7) { const s = (this.swing || 0) < 0 ? -1 : 1; for (const w of [.5 * s, -.5 * s, .9 * s, -.9 * s, 1.3 * s, -1.3 * s, 1.65 * s, -1.65 * s]) { const r = ray(Math.max(this.pitch, .25), w); if (r > b + .8) { b = r; turn = w; want = Math.max(0, .25 - this.pitch); if (r > 3) break; } } } } this.swing = Math.abs(turn - (this.swing || 0)) < .01 ? turn : damp(this.swing || 0, turn, turn ? 4 : 1.8, dt); this.lift = Math.abs(want - (this.lift || 0)) < .01 ? want : damp(this.lift || 0, want, want > (this.lift || 0) ? 7 : 1.6, dt);
      const pt = Math.min(1.36, this.pitch + this.lift + (this.seeK || 0) * .12), cp = Math.cos(pt), yw = this.yaw + this.swing, d = V(Math.sin(yw) * cp, Math.sin(pt), Math.cos(yw) * cp); const hit = g.phys.ray(this.t, d, D); this.dist = this.snap ? hit : hit < this.dist ? damp(this.dist, hit, 24, dt) : damp(this.dist, hit, 3.2, dt); c.position.copy(this.t).addScaledVector(d, this.dist); if (m === 'foot' && !P.held) { P.p.root.visible = this.dist > .85; this.hid = !P.p.root.visible; } const wl = Math.max(g.water.lv(c.position.x, c.position.z) + (g.water.sea ? 1.1 : 0), heightAt(c.position.x, c.position.z)) + .28 + (m === 'foot' && !g.indoor ? .62 * U.uTall.value.w / .5 * smooth(U.uTall.value.z, U.uTall.value.z * .62, hyp(c.position.x - U.uTall.value.x, c.position.z - U.uTall.value.y)) : 0); if (c.position.y < wl) c.position.y = wl; this.look.copy(this.t); /* Something big to keep an eye on: Osk slides down the picture a little and it comes into view over his shoulders */ { const q = m === 'fly' ? g.see?.() : null; this.seeK = damp(this.seeK || 0, q ? 1 : 0, 1.6, dt); if (q) { const a = this.look.clone().sub(c.position), l = a.length(), b = q.clone().sub(c.position).normalize(), an = Math.acos(clamp(a.divideScalar(l).dot(b), -1, 1)); if (an < 1.5) this.look.copy(c.position).addScaledVector(a.lerp(b, Math.min(.65, .27 / Math.max(an, .01)) * this.seeK * smooth(1.5, .9, an)).normalize(), l); } } c.lookAt(this.look); if (m === 'fly') c.rotateZ(-P.fly.bank * .16); if (m === 'newt') { c.rotateZ(g.newt.roll * .16); this.kick = damp(this.kick || 0, 0, 5, dt); c.position.y += Math.sin(g.t * 34) * this.kick; c.position.x += Math.cos(g.t * 29) * this.kick * .5; } this.fov = damp(this.fov, m === 'fly' ? 54 + smooth(17, 34, P.fly.speed) * 16 : m === 'newt' ? 52 + smooth(9, 22, g.newt.sp) * (g.newt.run ? 19 : 13) + (g.newt.run ? g.newt.run.view.f : 0) : 50 + (P.state === 'slide' ? 10 : 0) + (g.romp ? 8 * smooth(2, 6, hyp(P.vel.x, P.vel.z)) : 0), 3, dt); this.snap = false;
    }
    this.scenery.update(this.shot, g.cut, c.position, this.look, dt);
    if (this.scenery.cut) g.gfx.invalidateView();
    if (this.shake > .002) { const s = this.shake * .34, t = g.t; /* a shudder, not static: it swings through where it was */ c.position.x += s * (Math.sin(t * 43) + .6 * Math.sin(t * 67 + 1.3)); c.position.y += s * (Math.sin(t * 51 + .7) + .6 * Math.sin(t * 73)); this.shake = damp(this.shake, 0, 5, dt); }
    { const s = this.shot, on = s && !s.low ? smooth(47, 39, this.fov) * .9 : 0, d = s ? c.position.distanceTo(this.look) * (s.fk ?? 1) /* keep the faces sharp, when they are looking at something behind them */ : this.dist; this.lens = s ? on : damp(this.lens || 0, 0, 5, dt); g.gfx.focus(d, this.lens); }
    let fv = this.fov * (c.aspect < .8 ? 1.22 : c.aspect < 1.2 ? 1.12 : 1); if (this.shot) fv = this.shot.fv ?? this.frame(dt); else this.fr = null; if (Math.abs(c.fov - fv) > (this.shot ? .0001 : .02)) { c.fov = fv; c.updateProjectionMatrix(); }
  }
}
