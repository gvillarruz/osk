// What the First Moth does to the valley, and what the valley does about it. Three scenes and a short walk:
// it drinks everything that grows, two girls go and look at what is left, and much later, one morning, it all comes back.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, hyp, ease, damp, dampAng, TAU } from './util.js';
import { PLACES, heightAt } from './terrain.js';
import { U, toon } from './gfx.js';
import { keptDaisy } from './keptDaisy.js';
import { granLamp } from './granLamp.js';
import { Daisy } from './daisy.js';
import { flat } from './field.js';
import { hold } from './embrace.js';
import { chat } from './aloft.js';
import { Indraft } from './drag.js';
import { DRAFT } from './newt.js';
const LAKE = V(20, 0, -150);
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

// One dry leaf, curled at the edges
let LG = null, LM = null;
function leafGeo() {
  if (LG) return LG; const n = 13, m = 4, P = [], I = [], C = [], a = new THREE.Color('#c39355'), c = new THREE.Color('#7c5632'), q = new THREE.Color();
  for (let i = 0; i <= n; i++) for (let j = -m; j <= m; j++) { const u = i / n, v = j / m, w = .004 + .030 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp((u - .16) / .84) ** .72)), .85) * (1 + .07 * (i % 2)); P.push(v * w, v * v * w * .38 + Math.sin(u * 3.1) * .012 + Math.sin(u * 9 + v * 2) * .002, (u - .5) * .105); q.copy(a).lerp(c, Math.abs(v) * .6 + (j === 0 ? .5 : 0)); C.push(q.r, q.g, q.b); }
  const k = 2 * m + 1; for (let i = 0; i < n; i++) for (let j = 0; j < 2 * m; j++) { const o = i * k + j; I.push(o, o + k, o + 1, o + 1, o + k, o + k + 1); }
  LG = new THREE.BufferGeometry(); LG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); LG.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); LG.setIndex(I); LG.computeVertexNormals(); return LG;
}
const leafMat = () => LM ||= toon({ key: 'dryleaf', vc: true, side: THREE.DoubleSide, back: .8, rim: .3 });

// As the lake leaves her, Morrow tries one more stroke, feels the mud
// beneath her belly and follows the escaping light up with her eyes.
async function morrowAtEbb(g, sound) {
  const f = g.ferry, root = f.root, water = g.water;
  const last = g.ferrySt, lamp = f.hl.value, power = f.hlK, level = f.lv;
  const blink = f.bl, blinkTime = f.blT;
  const pose = g.ferrySt = { vy: 0, lash: 0, soft: .32 };
  // The folded feet are 17 cm below the root when resting on this bank.
  const x = LAKE.x, z = -109.75, floor = heightAt(x, z) + .175;
  const roll = Math.atan((heightAt(x, z + 1) - heightAt(x, z - 1)) / 2);
  // Let us see her eyes, even in the moonlight.
  f.hlK = f.hl.value = 0;
  f.blT = 5; f.bl = 0;
  root.visible = true;
  let t = 0, called = false, paddled = false;
  const follow = g.each(dt => {
    t += dt;
    const drift = smooth(0, 1.65, t), px = x - 1.14 * (1 - drift);
    const surface = water.lv(px, z), floating = surface - DRAFT;
    const depth = floating - floor, land = smooth(.67, -.06, depth);
    const stroke = smooth(.16, .79, t) * (1 - land);
    const startle = smooth(.25, .97, land), lift = smooth(1.64, 2.56, t);
    const brace = startle * (1 - lift);
    // Blend into contact over the last few centimetres of the descent.
    const buoyancy = .5 * (depth + Math.hypot(depth, .09));
    root.position.set(px, floor + buoyancy, z);
    root.rotation.set(.034 * stroke, -Math.PI / 2, roll * land - .055 * stroke);
    f.lv = surface;
    pose.speed = (1.2 + 4.6 * stroke) * (1 - land);
    pose.lash = stroke;
    pose.shut = .95 * startle * (1 - smooth(1.64, 1.85, t));
    pose.turn = .25 * stroke + .58 * lift;
    pose.nod = -.17 * stroke - .24 * brace + .64 * lift - .08 * smooth(2.55, 3, t);
    pose.ny = -.25 * brace + .42 * lift;
    pose.tilt = -.15 * stroke + .16 * lift;
    if (!paddled && stroke > .6) { paddled = true; sound('stroke', { v: .7 }); }
    if (!called && lift > .24) { called = true; sound('morrow', { ask: true, v: .48 }); }
  });
  const tall = g.gfx.cam.aspect < .8;
  g.camFn((p, l, k) => {
    const e = ease.io(k);
    p.set(x + 6.4 - e, 1.7 - 1.32 * e, z - 6.4 + 1.9 * e);
    l.set(root.position.x + 1.15 + 1.12 * e, root.position.y + .86 + .22 * e, z);
  }, 3.05, tall ? 61 : 41, tall ? 53 : 35);
  g.cam.shot.low = 1;
  await g.wait(3.05);
  g.off(follow);
  root.visible = false;
  f.hl.value = lamp; f.hlK = power; f.lv = level;
  f.bl = blink; f.blT = blinkTime;
  g.ferrySt = last;
}

// The First Moth drinks the valley -----------------------------------------------------------------------------------------------------------------
// It has just swallowed the lighthouse and every small moth that was following it, and it is still hungry.
export async function withering(g, FM, gal, d, s2) {
  const { pl, juni, b } = g, P = pl.p, Q = juni.p, B = g.blight, M = FM.root, [x, z, y] = PLACES.head;
  const tall = () => g.gfx.cam.aspect < .8, sound = (name, options) => { if (!g.skipping && !g.reviewSeeking) g.audio.s(name, options); };
  const inl = V(LAKE.x - x, 0, LAKE.z - z).normalize(), sd = V(-inl.z, 0, inl.x), from = V(150, 66, -304), hover = V(16, 46, -147), way = hover.clone().sub(from).normalize();
  const S = { pose: 'fly', flap: .5, rate: .9, eyes: 1, glare: 1.9 }, heart = V(), air = new Indraft(g, hover, g.gfx.q === 'low' || g.gfx.phone ? 105 : 165);
  air.m.visible = false;
  const hue = [[.55, 1.5, .5, 1], [1.7, 1.3, .45, 1], [1.7, .75, 1.05, 1], [.7, .95, 1.7, 1]];
  const origin = V(), velocity = V();
  let lights = 0;
  let sail = 0, feed = 0, fed = 0, pace = 1, size = 1, t = 0, big = 1, face = null;
  const run = g.each(dt => {
    t += dt;
    if (sail) { const p = M.position, d = hover.distanceTo(p); p.addScaledVector(way, Math.min(36, d * .66 + 1.6) * dt * sail); if (d < 9 && S.pose === 'fly') S.pose = 'glide'; }
    M.rotation.y = dampAng(M.rotation.y, (face ? yawTo(M.position, face) : yawTo(from, hover)) + Math.sin(t * .31) * .08 * (1 - sail), 1.4, dt);
    // Every leaf it drinks makes it bigger, and the light it has swallowed burns higher inside it
    fed = Math.min(1, fed + dt * feed * .05); size = damp(size, 1 + fed * .55, 1.2, dt); M.scale.setScalar(size);
    FM.core = damp(FM.core, feed ? .9 + .1 * Math.sin(t * 3.1) : .12, 1.5, dt); M.position.y += (hover.y + 7 * fed + Math.sin(t * .8) * 1.1 - M.position.y) * (1 - sail) * Math.min(1, dt * 1.2); FM.update(dt, S);
    FM.w.uGlow.value = 1; heart.copy(M.position); B.pull.value.set(heart.x, heart.y, heart.z, damp(B.pull.value.w, feed ? .92 : 0, 1.4, dt)); air.k.value = damp(air.k.value, feed * .55, .8, dt); air.ph.value += dt * (.5 + feed * .7);
    if (B.a) B.a.rate = pace;
    // Local foliage and water still wilt on their own clocks. Match the
    // final wash to the expanding front, finishing before the balcony cut.
    if (big === 4) g.spark.ash = smooth(6.2, 13.4, B.age);
    // Light running up out of the ground, from wherever the edge of it has got to
    // Budget the stream in seconds. A high-refresh display used to emit
    // hundreds more particles per second than the same shot on a phone.
    air.m.visible = air.k.value > .008;
    if (feed && B.a && !g.skipping && !g.reviewSeeking) {
      const edge = 16 * Math.expm1(Math.max(0, B.age) / 4);
      const light = g.gfx.q === 'low' || g.gfx.phone;
      lights += dt * (big === 4 ? 186 : 104) * (light ? .60 : 1);
      const count = Math.floor(lights);
      lights -= count;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, r = Math.min(230, edge * (.82 + Math.random() * .3));
        const X = LAKE.x + Math.cos(a) * r, Z = LAKE.z + Math.sin(a) * r;
        if (Z < -330) continue;
        const life = 1.35 + Math.random() * .95;
        origin.set(X, Math.max(heightAt(X, Z), 0) + 1 + Math.random() * 5, Z);
        velocity.subVectors(heart, origin).multiplyScalar(1 / life);
        g.fx.add(origin, velocity, life, (.34 + Math.random() * .5) * big, hue[Math.random() * 4 | 0], 0, 0);
      }
    }
    g.dread = damp(g.dread || 0, feed * .34, 1, dt); g.rumble = feed * .35;
  });
  await g.scene_(async () => {
    pl.held = juni.held = true; P.root.visible = Q.root.visible = false; b.beam2.visible = false; b.setBeacon(0);
    // For a moment it is only the valley, asleep in the moonlight, and there has never been anywhere so lovely
    g.stg.apply(g.stg.constructor.full); g.spark.set(1); for (const q of [g.bowM, g.figM]) if (q) q.visible = false; g.sky.set('moonlit'); g.nearSea(); U.uClear.value = .55; M.position.copy(from); M.rotation.y = yawTo(from, hover); FM.first = true; FM.core = .5; g.audio.play('wither', 'A'); g.audio.level(1, .1);
    const c0 = from.clone().lerp(hover, .30), look = V(2, 2, -96); c0.y = 41;
    g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 9)); p.copy(c0).addScaledVector(way, tt * 1.1); p.y = lerp(41, 36, e); l.copy(look).lerp(M.position, .34 * smooth(2.8, 6, tt)); }, 60, tall() ? 66 : 54, tall() ? 60 : 48);
    await g.wait(1.5); sail = 1; sound('wingWash', { v: 1.05 }); await g.wait(1.3); sound('mothBreath', { v: .6, slow: 1.1 }); await g.wait(3.6);
    // It opens as wide as it goes, and breathes in
    S.pose = 'maw'; S.k = 1.1; S.pitch = .9; S.neck = 1.2; sail = 0; M.position.copy(hover); B.begin(LAKE.x, LAKE.z, 4, 16); B.age = 1.2; feed = 1; pace = 1.15; sound('gale', { v: .8 }); sound('drink', { v: 1 }); g.audio.play('wither', 'B');
    { /* the moon is straight behind it */ const c1 = V(-13, 0, -76); c1.y = heightAt(c1.x, c1.z) + 2.3; face = c1; M.rotation.y = yawTo(hover, c1); g.camFn((p, l, k, tt) => { const e = ease.io(clamp((tt - 1.50) / 3.02)); p.copy(c1).add(V(tt * .22, 0, -tt * .2)); l.copy(heart).add(V(0, lerp(-5, -3, e), 0)).lerp(V(18, 1, -128), e * (tall() ? .50 : .66)); }, 60, tall() ? 66 : 52, tall() ? 72 : 58); }
    await g.wait(2.50);
    // Follow the draining front to the south bank without lengthening the montage.
    B.age = 5.55; pace = 1.2;
    await morrowAtEbb(g, sound);
    // The hill they run down every summer. First the light goes out of it, and then it lets go of everything at once
    B.age = 5.0; pace = 1.08; { const c2 = g.at(-39, -61), l0 = V(-33, 0, -99); face = c2; l0.y = heightAt(-45, -99) + 9; g.camFn((p, l, k, tt) => { p.copy(c2).add(V(tt * .25, 2.0 + tt * .05, -tt * .35)); l.copy(l0); if (tall()) l.x += 9; }, 60, tall() ? 70 : 56, tall() ? 66 : 52); }
    sound('wither', { v: 1 }); await g.wait(2.65); sound('leaves', { v: 1.2 }); await g.wait(2.8);
    // One patch of daisies
    const spot = g.at(-37.6, -84.6), bunch = [[0, 0, .34, 0], [-.15, .10, .27, 1], [.17, .07, .29, 2], [.06, -.19, .36, 3], [-.24, -.13, .31, 4], [.30, -.15, .25, 5]].map(([a, c, h, i]) => new Daisy(g, g.at(spot.x + a, spot.z + c), { h, seed: i + 3, lean: .05 }));
    B.age = 1; pace = 0; flat(spot.x, spot.z, 1.15, 1); let wilt = 0; const dying = g.each(dt => { wilt += dt; bunch.forEach((q, i) => { const k = smooth(0, 1.9, wilt - 1.25 - i * .22); q.sad = damp(q.sad, k, 3, dt); q.open = 1 - .25 * k; q.nod = -.25 * smooth(0, .5, wilt - .7) * (1 - k); q.update(); for (let n = 0; n < 3; n++) if (k > .55 + n * .16) q.shed(n * 5 + i); }); if (wilt > .9 && !pace) { B.age = 7.35; pace = .8; } if (wilt > .8 && wilt < 2.9) for (const q of bunch) if (Math.random() < dt * 14) g.fx.add(q.face(V()).add(V((Math.random() - .5) * .05, .01, (Math.random() - .5) * .05)), V(.10, .42 + Math.random() * .4, -.12), 1.3, .010, [1.9, 1.5, .8, 1], 0, .2); });
    { const c3 = spot.clone().add(V(-.34, 0, .86)); g.camFn((p, l, k, tt) => { p.copy(c3).add(V(tt * .018, .42 - tt * .012, -tt * .022)); l.copy(spot).add(V(.02, .25 - smooth(1.5, 4, tt) * .05, -.03)); }, 60, tall() ? 46 : 38, tall() ? 43 : 35); g.cam.shot.low = 1; } await g.wait(1); sound('wither', { v: .6 }); await g.wait(3.75);
    g.off(dying);
    for (const q of bunch) {
      q.o.visible = false;
      for (const p of q.pet) if (p.fell) p.m.visible = false;
    }
    flat(0, 0, 0, 0);
    // Gran's house. The wheel runs down, and the lamps go, one and then another
    B.age = 8.3; pace = .96; { const c4 = V(33, 0, 27); c4.y = heightAt(c4.x, c4.z) + 7.5; g.camFn((p, l, k, tt) => { p.copy(c4).add(V(-tt * .35, tt * .05, -tt * .2)); l.set(6, 6.2, -3); }, 60, tall() ? 66 : 50, tall() ? 62 : 46); } g.later(1.42, () => { B.darkT = 1; sound('lampOut', { v: .7 }); }); g.later(1.85, () => sound('creak', { v: .9, slow: 1.2 })); await g.wait(4.15);
    // All of it
    B.age = 6.2; pace = 1.08; big = 4; face = V(64, 0, 40); g.sky.to('ashen', 6.9); sound('drink', { v: 1, slow: 1.08 }); { const c5 = V(64, 78, 34); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 8.6)); p.copy(c5).add(V(-tt * .8, tt * 1.0, tt * .6)); l.set(2, lerp(6, 20, e), -150); }, 60, tall() ? 74 : 52, tall() ? 76 : 54); }
    await g.wait(7.15); feed = 0; S.pose = 'shut'; S.k = 2.2; pace = 3; sound('mothBreath', { v: 1, slow: .8 }); g.audio.level(0, 1.4); await g.wait(2.10);
    // And two people on a balcony, who can see all of it from there
    B.waste(); g.spark.ash = 1; pace = 0; g.sky.set('ashen'); g.dread = 0; g.spark.set(.48); U.uClear.value = 1; const A = gal(-3.72, -.15), C = gal(-3.64, .31), yw = Math.atan2(d.x, d.z), T = A.clone().lerp(C, .5).add(V(0, .98, 0)), at = (out, r, h) => T.clone().addScaledVector(d, -out).addScaledVector(s2, r).add(V(0, h, 0));
    for (const [a, p] of [[pl, A], [juni, C]]) { a.held = true; a.goal = a.auto = null; a.pose = 'idle'; a.st = {}; a.pos.copy(p); a.yaw = a.yawT = yw; a.p.root.rotation.y = yw; a.p.root.visible = true; a.p.gaze = null; a.p.letGo(); a.p.stop(); a.p.setFace('worry'); }
    S.pose = 'fly'; S.k = 0; S.pitch = 0; S.neck = 0; M.position.set(-60, 74, -250); sail = 0; const off = g.each(dt => { hover.set(M.position.x + 30, 74, M.position.z - 30); M.position.x -= dt * 9; M.position.z -= dt * 15; M.position.y = 74; M.rotation.y = yawTo(V(), V(-9, 0, -15)); });
    g.audio.play('wither', 'C'); g.audio.level(.8, .5); { const c0 = tall() ? at(-.62, 1.55, 1.0) : at(-.70, 1.72, .70), l0 = tall() ? at(6, -6.2, -1.1) : at(20, -17, -3.2); g.camFn((p, l, k, tt) => { p.copy(c0).addScaledVector(s2, tt * .03).add(V(0, tt * .012, 0)); l.copy(l0); }, 60, tall() ? 72 : 58, tall() ? 68 : 54); } await g.wait(3.95);
    // The reverse angle holds on the sisters for as long as the player
    // needs to read. The moth and the incoming air are now out of shot.
    g.off(off); g.off(run);
    M.visible = air.m.visible = false;
    B.pull.value.w = g.dread = g.rumble = 0;
    // Nobody says anything for a bit
    g.shot(at(1.95, .30, .56), at(0, .04, -.06), at(1.72, .22, .50), at(0, .05, -.05), 12, ease.io, 42, 38); Q.gaze = at(30, 6, -9); P.gaze = at(30, -4, -9); await g.wait(1.5); P.gaze = () => Q.J.head.getWorldPosition(V()); await g.say('Tansy', 'Juni. Where’s the valley gone?', 'worry'); await g.wait(.8); await g.say('Juniper', 'It’s still there. It’s only…', 'soft'); await g.wait(1.3);
    // One leaf. It comes down into her hand as if it had been looking for her
    const leaf = new THREE.Mesh(leafGeo(), leafMat()), lp = V(), forward = d.clone().negate();
    let fall = 0, dust = 0;
    // Reach under the falling leaf from the right. Keep the elbow soft, then
    // let the wrist sink as the leaf crumbles. The leaf follows the solved hand.
    const palm = () => {
      const lift = smooth(.75, 2.24, fall), sink = smooth(2.45, 2.74, fall) * .018 + smooth(3.5, 5.6, fall) * .07;
      return P.J.chest.localToWorld(lp.set(.14 - .043 * lift, -.09 + .143 * lift - sink, -.19 - .085 * lift));
    };
    leaf.castShadow = true; g.add(leaf);
    const drop = g.each(dt => {
      fall += dt;
      const k = 1 - smooth(0, 2.5, fall), sw = (-.62 + Math.sin(fall * 2.6) * .16) * k;
      // The airborne path stays independent of the gathering arm until the last turn.
      leaf.position.copy(at(.28, -.33, -.18)).lerp(P.palm('R', lp), smooth(1.55, 2.48, fall));
      leaf.position.addScaledVector(s2, sw).addScaledVector(d, -.16 * k);
      leaf.position.y += .005 + k * .62;
      leaf.rotation.set(Math.sin(fall * 2.6) * .8 * k + .05, fall * .9 * k + yw + .9, Math.cos(fall * 2.2) * .6 * k);
      if (dust) {
        dust += dt; leaf.scale.setScalar(Math.max(.001, 1 - dust * .8));
        if (Math.random() < dt * 60 && dust < 1.2) g.fx.add(leaf.position.clone().add(V((Math.random() - .5) * .07, 0, (Math.random() - .5) * .07)), V(-d.x * .2 + (Math.random() - .5) * .1, .05, -d.z * .2), 1.5, .012, [.30, .27, .24, .9], .05, .4);
      }
    });
    P.gaze = Q.gaze = () => leaf.position; Q.setFace('worry');
    g.shot(at(1.12, -.73, .16), at(.16, -.21, -.20), at(.96, -.59, .13), at(.20, -.23, -.24), 9, ease.io, 40, 36);
    g.cam.shot.low = 1;
    await g.wait(.7); P.reach('R', palm, { rate: 3.2, back: 4, n: V(0, -1, 0), f: forward }); P.setFace('wow');
    await g.wait(2.6); dust = .001; sound('wither', { v: .2, slow: .6 }); await g.wait(1.7); P.setFace('cry'); await g.wait(.9); g.off(drop); leaf.visible = false; P.letGo('R');
    // Juniper's right hand settles over Tansy's near shoulder. Both stay planted.
    Q.gaze = () => P.J.head.getWorldPosition(V());
    hold(Q, P, { R: [-1.62, .95, .012, -.74], rate: 2.6, up: -.58 });
    juni.st = { lean: .30 }; P.letGo('L');
    P.gaze = at(30, -2, -7); g.shot(at(1.95, .12, .56), at(0, .06, -.07), at(1.62, .10, .47), at(0, .07, -.06), 16, ease.io, 42, 37); await g.wait(.9); await g.say('Tansy', 'It waited for me. I couldn’t make a sound.', 'low'); await g.wait(.7); Q.gaze = at(30, 3, -3); await g.say('Juniper', 'I was scared too.', 'tender'); await g.wait(1.5);
    P.setFace('brave'); pl.yawT = yw; await g.say('Tansy', 'Then we’re going after it.', 'brave'); Q.gaze = at(1.1, -.22, .10); await g.say('Juniper', 'To get it all back?', 'worry'); await g.wait(.5); P.gaze = () => Q.J.head.getWorldPosition(V()); await g.say('Tansy', 'To get IT back.', 'brave'); await g.wait(.9); P.gaze = null; Q.letGo('R'); juni.st = {}; await g.wait(.3); P.play('call', { any: true }); await g.say('Tansy', 'OSK!', 'shout');
    // Cut down to the keeper’s door. Gran hears the call from the gallery.
    const gran = g.gran, F = V(Math.sin(.5), 0, Math.cos(.5)), R = V(F.z, 0, -F.x);
    const door = V(x - 13, 0, z + 7).addScaledVector(F, 3.16).addScaledVector(R, .08);
    door.y = heightAt(door.x, door.z);
    const porch = (f, r, h) => door.clone().addScaledVector(F, f).addScaledVector(R, r).add(V(0, h, 0));
    gran.goal = gran.auto = null; gran.held = true; gran.pose = 'idle'; gran.st = {};
    gran.put(door.x, door.y, door.z, yawTo(door, porch(3, .6, 0)));
    gran.yawT = gran.p.root.rotation.y = gran.yaw;
    gran.p.root.visible = true; gran.p.gaze = T; gran.p.setFace('worry');
    const unlight = granLamp(g);
    g.shot(porch(2.75, -.72, 1.06), porch(0, -.06, .95), porch(2.15, -.48, 1.16), porch(0, -.07, .99), 5, ease.io, 39, 38);
    await g.wait(.55);
    await g.say('Gran', 'Wait! You saw what it did. I can’t let you go after it.', 'worry');
    g.shot(at(1.86, .20, .56), at(0, .04, -.06), at(1.66, .15, .48), at(0, .05, -.05), 5, ease.io, 42, 39);
    P.gaze = Q.gaze = door;
    await g.say('Tansy', 'But Gran… I never whistled back.', 'low');
    await g.wait(.35);
    Q.gaze = () => P.J.head.getWorldPosition(V());
    await g.say('Juniper', 'I’ll stay with her. I promise.', 'brave');
    g.shot(porch(2.1, -.48, 1.16), porch(0, -.07, .99), porch(1.72, -.31, 1.19), porch(0, -.07, 1.05), 6, ease.io, 38, 36);
    gran.p.setFace('low');
    gran.p.gaze = porch(.7, -.18, .74);
    await g.wait(.85);
    gran.p.gaze = T;
    await g.wait(.36);
    await g.say('Gran', '…Stay together. If you get scared, you turn back.', 'worry');
    await g.say('Gran', 'I’ll keep the lamp lit. Come home to me.', 'tender');
    await g.wait(.65);
    await g.fade(1, .9);
    unlight(); gran.p.gaze = null; gran.p.root.visible = false; gran.held = false; void sd; void inl; void x; void y; void z;
  }, 'withering');
  for (const a of [pl, juni]) { a.p.letGo(); a.p.gaze = null; }
  g.off(run); g.spark.ash = 0; air.m.visible = false; flat(0, 0, 0, 0); U.uClear.value = 1; g.spark.set(.48); B.waste(); g.sky.set('ashen'); M.scale.setScalar(1); g.dread = g.rumble = 0;
}

// What is left ----------------------------------------------------------------------------------------------------------------------------------------
// They go after it, and the way there is over the valley. From the air there is nothing to see but one speck of green, no bigger than a hat.
export const TREE = [-45, -99], SPOT = [-38.4, -92.6];
// The last daisy, in the last bit of grass. It stands exactly where two people always sit down
export function lastDaisy(g, o = {}) { const p = g.at(...SPOT); const d = new Daisy(g, p, { h: .25, s: 1.5, seed: 11, lean: .62, lit: 1.55, ...o }); d.o.rotation.y = Math.atan2(SPOT[0] - TREE[0], SPOT[1] - TREE[1]) - .25; return d; }
// Cup the air around the flower. The target is on the near side of the
// petals, with fingers following the forearm down, never bent back upright.
export function cupDaisy(P, face, n, w, g) {
  const start = g.t;
  for (const side of [1, -1]) {
    const normal = n.clone().multiplyScalar(side).setY(-.30);
    const fingers = w.clone().negate().setY(-.80);
    P.reach(side > 0 ? 'R' : 'L', () => {
      const t = g.t - start - (side > 0 ? .18 : 0);
      const close = smooth(.3, 2.1, t) - .52 * smooth(4, 5.8, t);
      const p = face().addScaledVector(n, side * (.126 - .018 * close));
      p.y += .064 - .021 * close + .005 * Math.sin(t * 1.6);
      return p.addScaledVector(w, .145 - .046 * close);
    }, { rate: side > 0 ? 2.55 : 3.2, back: 3.4, n: normal, f: fingers });
  }
}

export async function greyHill(g) {
  const { pl, juni, gran, osk, b } = g, P = pl.p, Q = juni.p, o = g.oskA, B = g.blight, tall = () => g.gfx.cam.aspect < .8, gate = sec => g.wait(sec);
  B.waste(); B.patch(SPOT[0], SPOT[1], 2.9); g.sky.set('ashen'); gran.p.root.visible = false; g.ferry.root.visible = false; osk.setUmbrella(false); osk.mood = 'worry'; U.uTall.value.w = 0;
  const spot = g.at(...SPOT), last = lastDaisy(g); U.uLamp.value.set(spot.x, spot.y + 2.2, spot.z, 1.0); last.open = .8; last.sad = .10; const tend = g.each(() => last.update());
  const pts = [[118, 64, -214], [70, 54, -186], [22, 44, -150], [-14, 35, -112], [-30, 26, -84], [-22, 19, -62]].map(p => V(...p)), c = new THREE.CatmullRomCurve3(pts), LEN = c.getLength();
  const A = { p: V(), F: V(), R: V(), u: 0 }, tv = V(); let sp = 0;
  const fly = g.each(dt => {
    // Ease into a hover before the tree. Even if a line stays open, they
    // must still be able to see the clearing in front of the saddle.
    const speed = sp * (1 - smooth(.44, .75, A.u));
    A.u = Math.min(1, A.u + speed * dt / LEN); c.getPointAt(A.u, A.p); c.getTangentAt(A.u, tv); A.F.set(tv.x, 0, tv.z).normalize(); A.R.set(-A.F.z, 0, A.F.x); const y1 = Math.atan2(-tv.x, -tv.z); o.pos.copy(A.p); o.pos.y += Math.sin(g.t * .9) * .5; o.yaw = A.set ? dampAng(o.yaw, y1, 2.6, dt) : y1; A.set = 1; osk.root.rotation.y = o.yaw; pl.fly.speed = speed; pl.fly.bank = damp(pl.fly.bank || 0, clamp(Math.sin(y1 - o.yaw) * 1.4, -.4, .4), 2, dt); osk.update(dt, { pose: 'fly', flap: .34, bank: pl.fly.bank, pitch: Math.asin(clamp(tv.y, -1, 1)) * .7 }); pl.seat(dt); if (osk.beat > .12) g.audio.s('flap', { v: .3 });
  });
  g.jRide = true; juni.held = pl.held = true; juni.pose = 'ride'; pl.pose = 'idle'; pl.st = {}; juni.st = {}; pl.setMode('fly'); g.oskScript = true; osk.root.visible = P.root.visible = Q.root.visible = true; g.brolly.visible = false; o.pos.copy(pts[0]); P.setFace('worry'); Q.setFace('low');
  await g.intro(6, 'The First Moth', 'The darkest hour');
  await g.scene_(async () => {
    g.audio.play('barren', 'A'); g.audio.level(.9, .1); sp = 12.5; const near = (f, r, h, ly = -.1) => (p, l) => { const a = P.J.head.getWorldPosition(V()), e = Q.J.head.getWorldPosition(V()); a.lerp(e, .5); p.copy(a).addScaledVector(A.F, f).addScaledVector(A.R, r).add(V(0, h, 0)); l.copy(a).add(V(0, ly, 0)); };
    g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 9)); p.copy(o.pos).addScaledVector(A.F, lerp(-24, -17, e)).addScaledVector(A.R, lerp(13, 7, e)).add(V(0, lerp(15, 9, e), 0)); l.copy(o.pos).addScaledVector(A.F, 34).add(V(0, lerp(-16, -12, e), 0)); }, 60, tall() ? 66 : 54, tall() ? 62 : 50); g.fade(0, 2.2); await gate(6.2);
    // One of them has never seen anything like it
    g.camFn(near(4.4, 1.9, .34), 60, tall() ? 40 : 31, tall() ? 36 : 28); P.gaze = () => o.pos.clone().addScaledVector(A.F, 12).addScaledVector(A.R, -12).add(V(0, -14, 0)); Q.gaze = () => o.pos.clone().addScaledVector(A.F, 20).add(V(0, -6, 0)); await gate(1.5); await g.say('Tansy', 'I don’t recognise ANYTHING.', 'worry'); await gate(1.5); await g.say('Juniper', 'I do.', 'low');
    await gate(2.3);
    Q.gaze = () => P.J.head.getWorldPosition(V());
    g.camFn(near(3.5, -1.7, .18), 5, tall() ? 43 : 36, tall() ? 40 : 34);
    P.gaze = () => spot; P.setFace('wow'); await gate(.9);
    const point = V(), direction = V(), extend = g.t;
    P.reach('R', () => {
      const k = smooth(.06, .58, g.t - extend);
      P.J.armR.getWorldPosition(point);
      direction.subVectors(spot, point).normalize();
      return point.addScaledVector(direction, .22 + .072 * k).addScaledVector(A.R, .065 - .034 * k);
    }, { rate: 6, n: A.R, f: direction });
    Q.gaze = () => spot; g.say('Tansy', 'THERE! Down there, Juni! Something’s GREEN!', 'shout'); await gate(1.6);
    // And there it is: one green speck beside the big tree
    P.letGo('R');
    g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 6)); p.copy(spot).add(V(lerp(10, 5.5, e), lerp(21, 10.5, e), lerp(23, 12.5, e))); l.copy(spot).add(V(-1.2, lerp(.5, .2, e), -1)); }, 60, tall() ? 54 : 46, tall() ? 44 : 38); osk.mood = 'happy'; g.oskV('ask', { v: .9 }); await gate(3.6); g.hush(); await g.fade(1, .9);
  }, 'grey-valley');
  // On foot, the rest of the way
  B.life = 2.1;
  g.off(fly); g.oskScript = false; g.jRide = false; P.letGo(); P.gaze = Q.gaze = null; pl.setMode('foot'); pl.held = juni.held = false; juni.pose = 'idle'; osk.mood = 'worry'; pl.fly.bank = 0;
  const t0 = g.at(9, -66), to = yawTo(t0, spot), f = V(-Math.sin(to), 0, -Math.cos(to)), s = V(-f.z, 0, f.x), ok = g.at(t0.x - s.x * 6.4 + f.x * 2, t0.z - s.z * 6.4 + f.z * 2); g.putOsk(ok.x, ok.y, ok.z, to, 'stand'); pl.put(t0.x, null, t0.z, to); juni.put(t0.x + s.x * 1.25 + f.x * .5, null, t0.z + s.z * 1.25 + f.z * .5, to);
  // She walks at her side, not behind her; and he keeps level with the two of them, out on the other side, so that there is nothing between us and the valley
  juni.auto = () => { const v = hyp(pl.vel.x, pl.vel.z), q = pl.pos.clone().addScaledVector(s, 1.25).addScaledVector(f, .45 + v * .42), d = hyp(q.x - juni.pos.x, q.z - juni.pos.z); if (d > 30) juni.beside(pl.pos); else if (d > (juni.goal ? .25 : .9)) juni.goal = { t: q, speed: clamp(d * 2.3, 1.1, 6.4), time: 0 }; else juni.goal = null; };
  g.cam.behind(to, .10); g.vista = .10; g.canFly = false; P.setFace('worry'); Q.setFace('low'); g.fade(0, 1.2);
  g.goal('Find the speck of green', 'Under the big tree', spot.clone().add(V(0, 1, 0)), 'It’s the only thing still growing in the whole valley'); let plod = 0, l0 = 0, l1 = 0; const D0 = hyp(spot.x - t0.x, spot.z - t0.z);
  const walk = g.each(dt => { const d = hyp(spot.x - pl.pos.x, spot.z - pl.pos.z), k = 1 - d / D0; if ((plod -= dt) < 0 && !g.cut) { plod = .8; const q = pl.pos.clone().addScaledVector(s, -6.4).addScaledVector(f, 2.5 + hyp(pl.vel.x, pl.vel.z) * 1.1); if (d > 6 && hyp(q.x - o.pos.x, q.z - o.pos.z) > 2.6) g.oskTo(g.at(q.x, q.z), 4.4); } if (k > .14 && !l0) { l0 = 1; chat(g, [['Tansy', 'The grass was up to my CHIN here.', 'worry']]); } if (k > .50 && !l1) { l1 = 1; chat(g, [['Tansy', 'You mustn’t step on the cracks.', 'worry'], ['Juniper', 'There’s nowhere else to step, Tansy.', 'soft']]); } });
  await g.press_('Kneel down', spot, 2.3, { ry: 4 }); g.off(walk); g.vista = null; g.goal(''); g.target = null;
  await g.scene_(async () => {
    juni.auto = null; juni.goal = null; g.oskGoal = null; const n = V(SPOT[0] - TREE[0], 0, SPOT[1] - TREE[1]).normalize(), w = V(-n.z, 0, n.x), at = (a, r, h = 0) => { const q = spot.clone().addScaledVector(n, a).addScaledVector(w, r); return q.add(V(0, h, 0)); };
    // Down on their knees, one on each side of it, and him lying round the back of them to keep the wind off
    const kneel = (a, q, look) => { a.held = true; a.goal = null; a.pose = 'kneel'; a.st = {}; a.pos.set(q.x, heightAt(q.x, q.z), q.z); a.yaw = a.yawT = yawTo(q, look); a.p.root.rotation.y = a.yaw; a.p.stop(); a.p.letGo(); }; kneel(pl, at(.11, .36), at(.11, 0)); kneel(juni, at(-.08, -.54), spot);
    pl.st = { add: { sx: .51, nx: -.14 } };
    juni.st = { add: { sx: .16 }, over: { aL: .28, aR: .24, fL: .52, fR: .63 } };
    flat(spot.x, spot.z, 1.5, .62); U.uLamp.value.set(spot.x, spot.y + 1.1, spot.z, .55);
    // His resting neck curves to the side. Angle his nose towards the flower.
    const op = at(-5.50, .59);
    g.putOsk(op.x, heightAt(op.x, op.z), op.z, Math.atan2(-n.x, -n.z) - .30, 'rest');
    osk.wake = osk.wk = .76; osk.mood = 'tender'; osk.lookAt = false; const face = () => last.face(V()); P.gaze = Q.gaze = face; P.setFace('wow'); Q.setFace('soft'); g.audio.play('barren', 'B'); g.audio.level(.8, 1);
    // Everything that is left, all of it, in one picture
    g.shot(at(1.05, .16, .46), at(0, 0, .22), at(.84, .10, .40), at(0, 0, .24), 7, ease.io, 40, 34); g.cam.shot.low = 1; cupDaisy(P, face, n, w, g); await gate(2.4); g.say('Tansy', 'Hello.', 'tender'); await gate(3.0); g.hush();
    g.shot(at(2.5, .24, 1.20), at(-.1, 0, .56), at(2.15, .17, 1.10), at(-.1, 0, .58), 16, ease.io, tall() ? 50 : 40, tall() ? 47 : 36); g.cam.shot.low = 1; await gate(.8); await g.say('Tansy', 'Why didn’t this one go?', 'worry'); await gate(1.2); Q.gaze = at(.35, -.1, .05); await gate(1.0); await g.say('Juniper', 'It’s where we always sit.', 'soft'); P.gaze = () => Q.J.head.getWorldPosition(V()); await gate(2.2); await keptDaisy(g, at, n, w, face);
    g.shot(at(1.74, .36, .87), at(.06, -.05, .52), at(1.69, .31, .83), at(.05, -.07, .48), 5);
    await g.say('Tansy', 'Shall we take it with us? Where it’s safe?', 'worry'); Q.gaze = face; await gate(.8);
    osk.wake = .48;
    g.shot(at(1.38, -1.70, .87), at(.04, .12, .46), at(1.21, -1.52, .80), at(.04, .12, .47), 14, ease.io, 40, 35); g.cam.shot.low = 1; await g.say('Juniper', 'No. Let it be. It’s working ever so hard.', 'tender');
    P.letGo(); pl.st = { add: { sx: .11 }, over: { aL: .23, aR: .31, fL: .61, fR: .52 } };
    osk.wake = .27; await gate(.9);
    // He breathes on it. That's all he does
    g.shot(at(1.25, .20, .39), at(-.3, .05, .37), at(1.0, .17, .36), at(-.3, .05, .34), 9, ease.io, 45, 40);
    g.cam.shot.low = 1; g.oskV('sigh', { v: .9 });
    const breath = V(), puff = V();
    let br = 0;
    const warm = g.each(dt => {
      br += dt;
      const k = smooth(.3, 1.2, br) * smooth(3.4, 1.6, br);
      last.nod = .16 * k; last.sad = damp(last.sad, 0, .6, dt); last.open = damp(last.open, 1, .6, dt);
      B.life = lerp(2.1, 2.5, ease.io(clamp((br - .5) / 2.6)));
      if (k > .1 && Math.random() < dt * 20) {
        osk.nose.getWorldPosition(puff);
        breath.subVectors(face(), puff).normalize();
        puff.addScaledVector(breath, .22).addScaledVector(w, (Math.random() - .5) * .11);
        puff.y += (Math.random() - .5) * .08;
        g.fx.add(puff, breath.multiplyScalar(.74), 1.1, .018, [1.5, 1.2, .8, .9], 0, .6);
      }
    });
    await gate(1.5); P.setFace('soft'); Q.setFace('happy'); await gate(2.6);
    // Somewhere over the sea, it cries out, and every one of them looks up
    g.audio.s('mothBreath', { v: .5, slow: 1.3, pan: .35 }); g.audio.level(.2, 1.5); osk.mood = 'worry'; osk.wake = .74; const sea = at(40, 30, 22); await gate(.7); P.gaze = Q.gaze = sea; P.setFace('worry'); Q.setFace('worry'); g.shot(at(2.4, .9, .62), at(-.3, .05, .56), at(2.15, .8, .58), at(-.3, .05, .58), 14, ease.io, tall() ? 50 : 42, tall() ? 47 : 38); g.cam.shot.low = 1; await gate(2.0); P.gaze = face; P.setFace('tender'); await g.say('Tansy', 'You stay there. We’re coming straight back.', 'tender'); await gate(.6); Q.gaze = () => P.J.head.getWorldPosition(V()); Q.setFace('brave'); await gate(.9); await g.fade(1, 1.1); g.off(warm);
  }, 'last-daisy');
  g.off(tend); last.o.visible = false; flat(0, 0, 0, 0); U.uLamp.value.set(0, -999, 0, 0); for (const a of [pl, juni]) { a.p.letGo(); a.p.gaze = null; a.pose = 'idle'; a.st = {}; } pl.held = false; osk.wake = 0; osk.lookAt = true; B.life = 2.1;
}
