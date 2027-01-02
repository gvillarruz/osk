// Nobody decides to go in. It folds itself up as small as it can, and then it breathes in, and everything near it goes with the breath:
// leaves, loose light, the wind off the sea, and a pangolin going flat out in the other direction with two girls holding on to his scales.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, ease, damp, dampAng, TAU } from './util.js';
import { GLSL, U } from './gfx.js';
import { fwd } from './player.js';
import { Flutter } from './flutter.js';

// The breath itself: long thin ribbons of air winding round and round and in, quicker and tighter the closer they get
export class Indraft {
  constructor(g, C, n = 150) {
    const K = 26, P = [], I = [], A = new Float32Array(n * 4), B = new Float32Array(n * 3); for (let i = 0; i <= K; i++) P.push(i / K, -1, 0, i / K, 1, 0); for (let i = 0; i < K; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let i = 0; i < n; i++) { A.set([Math.random() * TAU, 34 + Math.random() * 44, (Math.random() * 2 - 1) * 26, Math.random()], i * 4); B.set([.16 + Math.random() * .20, .05 + Math.random() * .17, Math.random()], i * 3); }
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); q.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 3)); q.setIndex(I); q.instanceCount = n;
    this.k = { value: 0 }; this.ph = { value: 0 };
    const m = this.m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: C.clone() }, uK: this.k, uPh: this.ph }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: GLSL + `attribute vec4 aA;attribute vec3 aB;uniform vec3 uC;uniform float uPh;varying float vA,vS,vQ;
      vec3 at(float t){ t=clamp(t,0.,1.); float e=pow(t,1.55),r=mix(aA.y,2.2,e),a=aA.x+4.4*e*e+.9*t; return uC+vec3(cos(a)*r,aA.z*pow(1.-e,1.25)+1.5+sin(t*9.+aA.w*20.)*.8*(1.-e),sin(a)*r); }
      void main(){ float s=fract(uPh*aB.x+aA.w)*1.28-.02,t=s-position.x*.26; vec3 p=at(t),q=at(t+.012); vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(q,1.); vec2 d=b.xy/max(.1,-b.z)-a.xy/max(.1,-a.z); d=length(d)>1e-6?normalize(d):vec2(1.,0.); float w=aB.y*sin(3.1416*min(1.,position.x*1.15+.02)); a.xy+=vec2(-d.y,d.x)*w*position.y; vA=smoothstep(0.,.10,t)*smoothstep(1.,.90,t)*step(0.,t)*smoothstep(3.,9.,-a.z); vS=position.y; vQ=aB.z; gl_Position=projectionMatrix*a; }`,
      fragmentShader: GLSL + `uniform float uK;varying float vA,vS,vQ;void main(){ float e=1.-vS*vS; vec3 c=mix(vec3(.46,.62,1.10),vec3(.92,1.02,1.25),vQ); float o=vA*e*uK*mix(.30,.62,vQ); if(o<.004) discard; gl_FragColor=vec4(safe3(c),o); }` })); m.frustumCulled = false; m.renderOrder = 5; g.add(m);
  }
}
export async function dragged(g, C, d, rt, still) {
  const { pl, juni, osk } = g, o = g.oskA, FM = g.moth, P = pl.p, Q = juni.p, tall = g.gfx.cam.aspect < .8, touch = g.input.mode === 'touch', air = new Indraft(g, C), leaf = new Flutter(g, 130, { leaf: true });
  const S = { D: 30, v: 0, t: 0, pull: 0, k: 0, x: 0, y: 2, want: o.yaw, flap: .35, strain: 0, held: true, fall: null, travel: 0, edge: .8, tip: 0 }, W = { pose: 'wrap', k: 1.1, eyes: 0, droop: 1, pitch: 0 }, e0 = FM.edge, away = d.clone().negate(), bk = V(), h1 = V(), h2 = V(), heads = () => { P.J.head.getWorldPosition(h1); Q.J.head.getWorldPosition(h2); return h1.lerp(h2, .5); };
  still(); const cry = (who, t, f = 'shout') => { g.say(who, t, f); const id = g.sayId; g.later(1.7 + t.length * .045, () => { if (g.sayId === id) g.hush(); }); };
  // Flat down along his back, holding on with both hands, and braced against every pull
  const grip = q => ({ over: { sx: .34 + .30 * S.k + Math.sin(S.t * 5.3 + (q === pl ? 1 : 0)) * .05 * S.k, hx: .16, nx: -.38 - .10 * S.k, sz: Math.sin(S.t * 3.7 + (q === pl ? 0 : 2)) * .09 * S.k, aL: 1.12 + .16 * S.k, aR: 1.06 + .16 * S.k, aLz: -.24, aRz: .24, fL: .34, fR: .34 } });
  const run = g.each(dt => { pl.st = grip(pl); juni.st = grip(juni);
    S.t += dt; S.k = damp(S.k, S.pull, 1.1, dt); air.k.value = Math.min(1, S.k); air.ph.value += dt * (.45 + S.k * 1.5); g.dread = lerp(.32, .85, S.k); g.rumble = lerp(.10, .55, S.k) + S.strain * .15;
    // It heaves as it breathes in
    FM.root.position.lerp(bk.copy(C).add(V(0, Math.sin(S.t * 1.3) * .5 * S.k, 0)), 1 - Math.exp(-dt * 2)); FM.update(dt, W); FM.w.uEdg.value = damp(FM.w.uEdg.value, S.edge, 1.2, dt); FM.core = damp(FM.core, .25 + S.k * .5 * (.6 + .4 * Math.sin(S.t * 2.4)), 1.2, dt);
    const shake = S.k * S.k; if (S.held) o.pos.copy(C).addScaledVector(d, -S.D).addScaledVector(rt, S.x + Math.sin(S.t * 2.3) * .5 * shake).add(V(0, S.y + Math.sin(S.t * 1.7) * .4 + Math.sin(S.t * 9.1) * .10 * shake, 0));
    // Apply the plunge before updating the skeleton and both passengers.
    // At the steepest part of the curve a single tick can span both seats.
    if (S.fall) {
      S.travel = Math.min(1, S.travel + dt / 2.7);
      S.fall.getPoint(ease.in(S.travel) * .55 + S.travel * .45, o.pos);
    }
    o.yaw = dampAng(o.yaw, S.want + Math.sin(S.t * 3.1) * .10 * S.strain, 2.6, dt); osk.root.rotation.y = o.yaw; pl.fly.speed = 14 + S.k * 16; pl.fly.bank = damp(pl.fly.bank || 0, Math.sin(S.t * 2.7) * .30 * S.strain + S.tip, 3, dt); osk.update(dt, { pose: 'fly', flap: S.flap, bank: pl.fly.bank, pitch: .16 * S.strain }); if (osk.beat > .1) g.audio.s('flap', { v: .3 + S.strain * .4 }); pl.spin(dt);
    // Whatever isn't holding on goes past them, the same way
    if (S.k > .06) { const N = S.k * dt; if (Math.random() < N * 26) { const a = Math.random() * TAU, r = 3 + Math.random() * 13, p = o.pos.clone().addScaledVector(away, 6 + Math.random() * 12).addScaledVector(rt, Math.cos(a) * r).add(V(0, 2 + Math.sin(a) * r, 0)); leaf.add(p, C.clone().sub(p).normalize().multiplyScalar(13 + S.k * 17), .34 + Math.random() * .2, ['#7cc05a', '#a8d850', '#e8b84a', '#5f8f4a'][Math.random() * 4 | 0], 2.6); }
      for (let i = 0; i < 3; i++) if (Math.random() < N * 30) { const a = Math.random() * TAU, r = 1.5 + Math.random() * 9, p = o.pos.clone().addScaledVector(away, 4 + Math.random() * 8).addScaledVector(rt, Math.cos(a) * r).add(V(0, 2 + Math.sin(a) * r, 0)); g.fx.add(p, C.clone().sub(p).normalize().multiplyScalar(20 + S.k * 22), 1.1, .05 + Math.random() * .07, Math.random() < .35 ? [2, 1.4, .6, 1] : [.8, 1, 1.5, .8], 0, .1); } }
  });
  // One: something is the matter with the wind
  S.pull = .28; g.audio.play('moth', 'O'); g.audio.level(.8, 2); g.audio.s('gale', { v: .3 }); await g.wait(1.5); Q.setFace('worry'); Q.gaze = o.pos.clone().addScaledVector(d, 9).add(V(0, 3, 0)); await g.say('Juniper', 'Tansy. The wind’s going the wrong way.', 'low');
  // Two: oh
  // Keep Osk and the First Moth on opposite thirds. A long lens and
  // some lateral separation show the wings spanning the whole flight path.
  const c1 = o.pos.clone().addScaledVector(away, 29).addScaledVector(rt, tall ? 12 : 20).add(V(0, 9, 0));
  g.camFn((p, l, k, tt) => {
    p.copy(c1).addScaledVector(d, tt * .55);
    l.copy(o.pos).lerp(C, .47).add(V(0, lerp(1.6, 3.1, ease.io(clamp(tt / 3))), 0));
  }, 60, 29, 32);
  g.cam.shot.low = 1; S.pull = .62; FM.edge = 1.9; S.edge = 1.9; W.pose = 'maw'; W.k = 1.3; W.pitch = 1.0; W.droop = 0; g.audio.s('gale', { v: .8 }); g.later(1.1, () => { W.eyes = 1; W.stare = 1; W.glare = 1.6; g.audio.s('gong', { v: .5 }); }); g.audio.s('mothBreath', { v: 1, slow: .8 }); P.gaze = Q.gaze = null; P.setFace('shock'); Q.setFace('shock'); await g.wait(1.9); await g.say('Tansy', 'It’s breathing IN. Osk! BACK! GO BACK!', 'shout');
  // Three: he goes as hard as he can, and it isn't enough
  S.want = o.yaw + Math.PI; S.flap = 1; S.strain = 1; S.pull = .85; g.oskV?.('yelp', { v: 1 }); g.audio.play('moth', 'B'); g.audio.level(1.15, .6); osk.mood = 'worry'; P.setFace('shout'); Q.setFace('shout');
  const turn = o.pos.clone();
  g.camFn((p, l, k, tt) => {
    p.copy(turn).addScaledVector(away, 26).addScaledVector(rt, (tall ? 10 : 16) - tt).add(V(0, 7.2, 0));
    l.copy(o.pos).lerp(C, .34).add(V(0, 2.2, 0));
  }, 60, 27, 28);
  g.cam.shot.low = 1;
  await g.wait(1.5);
  // Track the riders as they struggle. Keep the camera on the same side
  // through the turn and let the moth gain on them in the background.
  g.camFn((p, l, k, tt) => {
    const n = smooth(30, 10, S.D), j = .05 * S.k;
    p.copy(o.pos).addScaledVector(away, lerp(24, 20, n))
      .addScaledVector(rt, (tall ? 9 : 14) + Math.sin(tt * .9) * .35)
      .add(V(Math.sin(tt * 23) * j, lerp(7.4, 6.3, n) + Math.cos(tt * 19) * j, 0));
    l.copy(heads()).lerp(C, lerp(.23, .37, n)).add(V(0, .78, 0));
  }, 60, 21, 23);
  g.cam.shot.low = 1; g.ui.solo(true); g.ui.hint(touch ? '<b>Tap, tap, tap!</b> Help Osk fly!' : 'Press {jump} again and again! Help Osk fly!', 6);
  { let t = 0, cd = 0, said = 0; const L = [[.7, 'Juniper', 'Hold on to his scales!'], [3.6, 'Tansy', 'Come ON, Osk! You can DO it!'], [6.8, 'Juniper', 'It’s too strong! Tansy, HOLD ON!']], tug = g.each(dt => { t += dt; cd -= dt; const h = g.input.h || {}; if (cd <= 0 && (h.jump || h.tap || h.click || h.act)) { cd = .22; S.v = Math.min(8.5, S.v + 3.6); g.audio.s('flap', { v: 1 }); osk.play?.('burst'); g.cam.kick = .12; for (let i = 0; i < 5; i++) leaf.add(o.pos.clone().add(V(Math.random() * 6 - 3, 2, Math.random() * 6 - 3)), d.clone().multiplyScalar(15 + Math.random() * 9).add(V(0, Math.random() * 5, 0)), .5, '#8ac85a', 2); } S.v = Math.max(0, S.v - S.v * 1.7 * dt); const pull = lerp(1.0, 7.2, smooth(0, 9.5, t)) + Math.max(0, t - 9.5) * 2.4; S.D = Math.min(33, S.D + (S.v - pull) * dt); S.x = damp(S.x, g.input.x * 3, 1.4, dt); S.pull = lerp(.85, 1.3, smooth(0, 9, t)); if (said < L.length && t > L[said][0]) cry(...L[said++].slice(1)); });
    await g.until(() => g.skipping || S.D < 10.5); g.off(tug); }
  // Four: gone
  g.ui.solo(false); g.ui.hint(''); g.hush(); P.setFace('shock'); Q.setFace('shock'); if (!g.skipping) { let t = 0; const u = g.each(dt => { t += dt / Math.max(.2, g.slo ?? 1); g.slo = t < .7 ? .26 : lerp(.26, 1, smooth(.7, 1.3, t)); if (t > 1.3 || g.skipping) { g.slo = null; g.off(u); } }); } S.flap = 0; osk.play?.('blown'); g.oskV?.('yelp', { v: 1 }); g.audio.s('gale', { v: 1.2 }); g.cam.shake = .5; await g.wait(.5);
  W.k = 2.2; W.pitch = .55; g.audio.s('mothBreath', { v: 1, slow: .7 }); S.held = false; S.strain = .4; pl.whirl = { t: 0, d: 2.6, n: 2, dir: 1, wob: 1 };
  { const a = o.pos.clone(), top = C.clone().add(V(0, 11, 0)).addScaledVector(d, -4), end = C.clone().add(V(0, LAND, 0)).addScaledVector(d, .5), cv = new THREE.CatmullRomCurve3([a, a.clone().lerp(top, .55).addScaledVector(rt, 5).add(V(0, 2, 0)), top, end], false, 'centripetal'); S.fall = cv;
    const c4 = C.clone().addScaledVector(rt, tall ? 21 : 17).addScaledVector(d, -27).add(V(0, 13, 0)); g.camFn((p, l, k, tt) => { p.copy(c4).addScaledVector(rt, -tt * .8); l.copy(o.pos).lerp(C, .5).add(V(0, 2, 0)); }, 60, 60, 52); g.cam.shot.low = 1; await g.wait(.5); cry('Tansy', 'JUNIIIII!'); await g.until(() => g.skipping || S.travel >= 1); S.fall = null; }
  // Five: down in the fur, and the wings coming over
  g.hush(); g.cam.shake = .75; g.audio.s('beat', { v: .85 }); g.audio.s('wingWash', { v: .48 }); S.pull = .5; S.strain = 0; S.tip = 0; pl.whirl = null; const down = C.clone().add(V(0, LAND, 0)).addScaledVector(d, .5); S.y = LAND; S.D = -.5; S.held = true; S.x = 0; for (let i = 0; i < 40; i++) { const a = Math.random() * TAU; g.fx.add(down.clone().add(V(Math.cos(a) * 2, .4, Math.sin(a) * 2)), V(Math.cos(a) * 7, 2 + Math.random() * 5, Math.sin(a) * 7), 1.5, .2 + Math.random() * .2, [.34, .32, .62, .7], -3, 1.2); }
  P.setFace('worry'); Q.setFace('worry'); g.camFn((p, l, k, tt) => { const m = heads(), e = ease.io(clamp(tt / 4)); p.copy(m).addScaledVector(away, lerp(5.6, 4.6, e)).addScaledVector(rt, lerp(2.4, 1.2, e)).add(V(0, lerp(1.5, .5, e), 0)); l.copy(m).add(V(0, lerp(-.3, tall ? .3 : .55, e), 0)); }, 60, 50, 46); W.pitch = 0; await g.wait(.9); await g.say('Juniper', 'Have you got me? I’ve got you.', 'worry'); P.gaze = Q.gaze = C.clone().add(V(0, 26, 0)); P.setFace('shock'); Q.setFace('wow'); W.pose = 'shut'; W.k = .75; g.audio.s('beat', { v: .9 }); g.audio.s('gale', { v: .7 });
  // From above its shoulder the length of its body is visible even as
  // the great wings close. Follow its own heading, including in free flight.
  const front = fwd(FM.root.rotation.y), side = V(-front.z, 0, front.x);
  g.camFn((p, l, k, tt) => {
    const e = ease.io(clamp(tt / 4));
    p.copy(C).addScaledVector(front, lerp(26, 22, e))
      .addScaledVector(side, lerp(10, 3, e)).add(V(0, lerp(18, 13, e), 0));
    l.copy(C).add(V(0, LAND + lerp(3.1, 2.1, e), 0));
  }, 60, 41, 38);
  g.cam.shot.low = 1; await g.wait(.9); cry('Tansy', 'Juni… it’s closing!', 'shock'); await g.wait(1.9); W.eyes = 0; W.k = 1.6; g.audio.s('gale', { v: .5 }); g.audio.level(0, .9); await g.fade(1, .9); g.hush(); await g.wait(.5);
  P.gaze = Q.gaze = null; g.off(run); air.k.value = 0; air.m.visible = false; g.gust = null; g.slo = null; pl.whirl = null; pl.st = {}; juni.st = {}; FM.edge = e0;
}
const LAND = 2.6;
