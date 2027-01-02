// Why Osk isn't on the night ferry. He would be, if there were any way at all of being on it.
import { V, clamp, lerp, smooth, ease, damp, dampAng } from './util.js';
import { fwd } from './player.js';
import { heightAt } from './terrain.js';
import { NK } from './creatures.js';

// In the cockpit, tied up, in the pouring rain. lc is a place on Morrow's back
export async function tooBig(g, lc) {
  const { pl, osk } = g, o = g.oskA, P = pl.p, nw = g.newt, root = g.ferry.root, tall = g.gfx.cam.aspect < .8, L = () => g.water.level, S = { x: -10.5, z: 2.6, sp: 0, dip: 0, dv: 0, want: 0, look: 1, pose: 'stand', y: -1.3 };
  // Metres, from the middle of her: to the right, up from the water, and back
  const ry = root.rotation.y, mt = (x, y, z) => { const f0 = fwd(ry); return V(root.position.x - f0.z * x - f0.x * z, L() + y, root.position.z + f0.x * x - f0.z * z); }; g.oskScript = true; osk.root.visible = true; osk.mood = 'worry'; osk.setUmbrella(false); osk.play?.(null);
  const spot = V(), eye = V(), put = snap => { spot.copy(mt(S.x, 0, S.z)); if (snap) o.pos.copy(spot); }; put(true); o.pos.y = L() + S.y; { const t = mt(0, 0, -.7); o.yaw = Math.atan2(-(t.x - o.pos.x), -(t.z - o.pos.z)); }
  // Rock the boat before the seats, passenger and lamp are posed. Osk
  // swims alongside her until he lifts his muzzle over the cockpit.
  const auto = nw.auto, sn = V(), want = V(), base = o.pos.clone();
  let hold = 0;
  auto.boarding = dt => {
    S.dv += ((S.want - S.dip) * 46 - S.dv * 4.2) * dt;
    S.dip += S.dv * dt;
    root.rotation.z += S.dip * .20;
    root.position.y -= Math.abs(S.dip) * .26;
    const close = S.pose === 'nuzzle';
    hold = clamp(hold + (close ? dt / 1.25 : -dt / .60));
    put();
    const dx = spot.x - base.x, dz = spot.z - base.z, d = Math.hypot(dx, dz);
    S.sp = damp(S.sp, Math.min(3.4, d * 1.6), 4, dt);
    if (d > .02) {
      base.x += dx / d * Math.min(d, S.sp * dt);
      base.z += dz / d * Math.min(d, S.sp * dt);
    }
    base.y = damp(base.y, L() + S.y + Math.sin(g.t * 1.3) * .05, 5, dt);
    const t = mt(0, 0, -.7);
    o.yaw = dampAng(o.yaw, Math.atan2(-(t.x - base.x), -(t.z - base.z)), 3, dt);
    osk.root.rotation.y = o.yaw;
    osk.update(dt, {
      pose: S.pose, afloat: true, speed: S.sp * .7, look: S.look ? P.J.head.getWorldPosition(eye) : null,
      over: close ? { by: 1.96, chx: .24, nx: .04, hx: -.70, ny: .02 * Math.sin(g.t), hy: -.03 } : null
    });
    o.pos.copy(base);
    if (hold > 0) {
      // Lift first, then come in over the screen and the red seat. Track
      // the actual nose after the head spring, breathing and boat roll.
      osk.nose.getWorldPosition(sn);
      root.localToWorld(want.set(-.302, 1.698 + .003 * Math.sin(g.t * 2), -.348).divideScalar(NK));
      const arc = smooth(0, 1, hold);
      o.pos.addScaledVector(want.sub(sn), arc);
      o.pos.y += .34 * Math.sin(Math.PI * arc);
    }
    if (S.sp > .6 && Math.random() < dt * S.sp * 6) {
      const q = fwd(o.yaw), k = Math.random() * 2 - 1;
      g.fx.splash(V(o.pos.x + q.x * 2.6 - q.z * k * 1.6, L(), o.pos.z + q.z * 2.6 + q.x * k * 1.6), 4);
    }
  };
  // A splash, and a great wet face
  g.audio.s('bigsplash', { v: .35 }); g.shot(mt(3.4, 2.5, .9), mt(-3.4, .7, -.1), mt(2.7, 2.2, .5), mt(-1.9, 1.0, -.5), 6, ease.io, tall ? 64 : 54, tall ? 60 : 48); g.cam.shot.low = 1; S.x = -6.36; S.z = -.64; await g.wait(.7); P.setFace('wow'); P.gaze = osk.J.head.getWorldPosition(V()); await g.wait(2.3); S.x = -6.21; osk.play('paw'); g.later(.45, () => { S.want = 1; g.audio.s('latch'); g.audio.s('splash', { v: .8 }); for (const k of [-3, 0, 3]) g.fx.splash(mt(-1.1, 0, k * .4 - .5), 9); g.oskV('grunt', { v: 1 }); }); P.play('gasp', { any: true }); await g.wait(1.0); g.shot(mt(-1.9, 2.0, -2.2), mt(-.25, 1.18, -.7), mt(-1.6, 1.85, -2.0), mt(-.2, 1.2, -.7), 5, ease.io, tall ? 52 : 44, 40); g.cam.shot.low = 1; P.setFace('shout'); await g.say('Tansy', 'Osk! No, no, NO! You’re far too BIG!', 'shout'); S.x = -6.36; S.want = -.35; g.later(.35, () => S.want = 0); osk.play('flinch'); await g.wait(.9);
  // Well then: he'll fly along behind. He opens everything he has got, and about a bathful of rain falls out
  g.shot(mt(3.4, 2.5, .8), mt(-3.8, 1.5, -.5), mt(4.0, 2.7, 1.0), mt(-3.8, 1.4, -.5), 6, ease.io, tall ? 74 : 60, tall ? 70 : 56); g.cam.shot.low = 1; osk.mood = 'brave'; await g.wait(.4); osk.play('drip'); g.audio.s('flap', { v: .8 }); { let t = 0; const w = g.each(dt => { t += dt; if (t > .5 && t < 2.6) for (let i = 0; i < 5; i++) if (Math.random() < dt * 60 * smooth(.5, .9, t) * smooth(2.6, 1.6, t)) { const q = fwd(o.yaw), k = (Math.random() < .5 ? -1 : 1) * (1.4 + Math.random() * 3.2), b = Math.random() * 3 - 1.5; g.fx.add(V(o.pos.x - q.z * k + q.x * b, o.pos.y + 2.4 + Math.random() * .8, o.pos.z + q.x * k + q.z * b), V((Math.random() - .5) * .7, -1.2, (Math.random() - .5) * .7), .7, .05 + Math.random() * .05, [.75, .95, 1.25, .8], -12, .1); } if (t > 2.6) g.off(w); }); } g.later(1.15, () => g.audio.s('splash', { v: .7 })); await g.wait(1.7); osk.mood = 'sad'; g.oskV('hm', { v: .9, up: .8 }); P.setFace('tender'); await g.wait(.6); await g.say('Tansy', 'And you can’t fly in this. You’re soaked right down to the stalks.', 'tender'); await g.wait(.3);
  // Nose to nose over the side
  S.pose = 'nuzzle'; await g.wait(.84); const N = V(), T = V(), hd = () => P.J.head.getWorldPosition(V()), nose = () => osk.snout(-1.3, 0, T, N).clone(); P.gaze = () => osk.J.head.getWorldPosition(eye);
  pl.st = { over: { sz: .24, sx: .03, sy: .54, hz: -.12, uL: .95 } };
  // Her left palm cups the front of his nose. Her right still carries the lamp.
  const palm = V(), outward = V();
  P.reach('L', () => osk.nose.localToWorld(palm.set(-.119, -.060, -.080)), {
    n: () => outward.set(-.56, -.45, -.48).transformDirection(osk.nose.matrixWorld),
    f: V(0, 1, 0), up: -.45, rate: 4.4, back: 5
  });
  g.camFn((p, l, k, tt) => { const m = hd().lerp(nose(), .5), e = ease.io(clamp(tt / 6)); p.copy(mt(lerp(.75, .45, e) * (tall ? .3 : 1), lerp(2.05, 1.85, e) + (tall ? .55 : 0), lerp(-3.1, -2.7, e) * (tall ? 1.55 : 1))); l.copy(m).add(V(0, .10, 0)); if (tall) l.lerp(osk.J.head.getWorldPosition(V()), .30); }, 60, tall ? 60 : 48, tall ? 56 : 44); g.cam.shot.low = 1; await g.wait(1.3); await g.say('Tansy', 'Somebody’s got to mind the lamp. If it stays lit, I can find my way back.', 'brave'); osk.mood = 'tender'; await g.wait(.7); g.oskV('purr', { v: .9 }); await g.say('Osk', 'Ohhhsk.', 'calm'); await g.wait(.5); P.setFace('soft'); await g.say('Tansy', 'I’ll bring her home, Osk. You’ll see.', 'tender'); await g.wait(.8);
  P.letGo(); P.gaze = null; pl.st = {}; P.setFace('brave'); S.look = 0; S.pose = 'stand'; S.x = -9.5; S.z = 2; S.y = -1.3; g.oskV('hm', { v: .7 }); await g.wait(.75); delete auto.boarding; nw.r.rotation.z = 0;
}
// He takes it very seriously. Curled right round the post with one sail over the top, so that not a drop gets in
export async function minding(g, b) {
  const { osk } = g, o = g.oskA, lamp = b.landLamp, [px, pz] = [lamp.x, lamp.z], u = V(b.landEnd.x - px, 0, b.landEnd.z - pz).normalize(), s = V(-u.z, 0, u.x), q = V(px, 0, pz).addScaledVector(u, -3.4).addScaledVector(s, 1.3); g.oskScript = false; g.putOsk(q.x, Math.max(heightAt(q.x, q.z), g.phys.floor(q.x, lamp.y + 1, q.z, 1).y), q.z, Math.atan2(-u.x, -u.z) - .25, 'shelter'); osk.lookAt = false; osk.mood = 'tender'; const tall = g.gfx.cam.aspect < .8, m = V(px, lamp.y, pz), far = g.ferry.root.position;
  g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 6)); if (tall) { p.copy(m).addScaledVector(u, lerp(-10.8, -9.8, e)).addScaledVector(s, lerp(2.6, 2.2, e)).add(V(0, lerp(4.4, 3.8, e), 0)); l.copy(m).addScaledVector(u, -1.6).addScaledVector(s, .5).add(V(0, -.2, 0)); } else { p.copy(m).addScaledVector(u, lerp(-9.5, -8.3, e)).addScaledVector(s, lerp(-4.6, -3.7, e)).add(V(0, lerp(3.2, 2.5, e), 0)); l.copy(m).addScaledVector(u, 1).lerp(V(far.x, m.y + 1, far.z), .16).add(V(0, .2, 0)); } }, 60, tall ? 66 : 50, tall ? 62 : 46); g.cam.shot.low = 1; await g.wait(2.6); g.oskV('low', { v: .7 }); g.audio.s('ferry', { v: .5, pan: .2 }); await g.wait(2.4);
}
// …and after the storm, when everything has dried: over their heads, very high up and very pleased with himself, and on ahead to the light
export function flyover(g, from, to, y) {
  const { osk } = g, o = g.oskA, d = V(to.x - from.x, 0, to.z - from.z).normalize(), s = V(-d.z, 0, d.x); g.oskScript = true; osk.root.visible = true; osk.mood = 'happy'; let t = 0; const p0 = V(from.x, y, from.z).addScaledVector(d, -36).addScaledVector(s, 5);
  const f = g.each(dt => { t += dt; const k = t * 13.5; o.pos.copy(p0).addScaledVector(d, k).addScaledVector(s, -Math.sin(t * .5) * 4.4).add(V(0, 4.6 + 5.5 * smooth(2.4, 0, t) + 8 * smooth(3, 8, t), 0)); o.yaw = Math.atan2(-d.x, -d.z) + Math.cos(t * .45) * .16; osk.root.rotation.y = o.yaw; osk.update(dt, { pose: 'fly', flap: .55, bank: Math.sin(t * .9) * .16 }); if (osk.beat > .12) g.audio.s('flap', { v: .4 * smooth(9, 0, t) }); }); return () => { g.off(f); g.oskScript = false; osk.root.visible = false; };
}
