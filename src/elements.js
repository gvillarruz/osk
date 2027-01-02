// What comes back when a board is put right. Each of the three was only ever a painting of something; and when the last piece clicks round, the thing itself
// gets up out of the paint and goes home. The wind: long pale curls of it, round and round the tower and away over the headland, laying the grass down silver.
// The rain: every drop out of the three glasses, up the tower, down the great lamp's cloudy windows, and a bow of moonlight. The sky: three pearls, let go.
import * as THREE from 'three';
import { U, GLSL, glowSprite, toon, mesh, ball } from './gfx.js';
import { V, TAU, clamp, lerp, damp, smooth, ease } from './util.js';
import { PLACES, heightAt } from './terrain.js';
import { Flutter } from './flutter.js';
const PI = Math.PI, rr = (a, b) => a + (b - a) * Math.random(), yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

// Curls of wind: out of the board, round the tower, down on to the grass and off across it
class Curls {
  constructor(g, P, C, a0, h0, n = 84) {
    const K = 34, q = new THREE.InstancedBufferGeometry(), p = [], ix = [], A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i <= K; i++) p.push(i / K, -1, 0, i / K, 1, 0); for (let i = 0; i < K; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let i = 0; i < n; i++) { const w = P.localToWorld(V(rr(-1.2, 1.2), rr(-.62, .62), .10)); A.set([w.x, w.y, w.z, i < 12 ? i * .09 : .5 + (i - 12) / (n - 12) * 4.2 + rr(0, .2)], i * 4); B.set([rr(0, 1), rr(0, 1), rr(.03, .13), rr(4.2, 5.4)], i * 4); }
    q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); q.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); q.setIndex(ix); q.instanceCount = n; this.t = { value: 0 };
    this.m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { ...U, uT: this.t, uC: { value: C.clone() }, uA0: { value: a0 }, uH0: { value: h0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: GLSL + `attribute vec4 aA,aB;uniform vec3 uC;uniform float uT,uA0,uH0;varying float vA,vS,vQ;
      vec3 at(float t){ t=clamp(t,0.,1.); float r1=length(aA.xz-uC.xz); vec2 d0=(aA.xz-uC.xz)/r1; float a1=atan(d0.y,d0.x),o=smoothstep(0.,.14,t),w=smoothstep(.08,.62,t),f=pow(max(0.,(t-.56)/.44),1.5);
        float a=a1+(aB.x-.5)*.5*o+15.5*pow(max(0.,t-.04),1.05)-f*2.2, r=r1+o*(.7+aB.y*1.5)+w*(.2+aB.y*2.6)+f*88.;
        float h=mix(aA.y,uC.y+22.5+aB.x*5.,smoothstep(.05,.56,t))+sin(t*24.+aB.x*20.)*.32*o*(1.-w*.4)+sin(t*9.+aB.y*9.)*.9*w; h=mix(h,uC.y+2.5+aB.x*11.,smoothstep(0.,.55,f)); return vec3(uC.x+cos(a)*r,h,uC.z+sin(a)*r); }
      void main(){ float s=(uT-aA.w)/aB.w,t=s*1.22-position.x*.20; vec3 p=at(t),q=at(t+.008); vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(q,1.); vec2 d=b.xy/max(.1,-b.z)-a.xy/max(.1,-a.z); d=length(d)>1e-6?normalize(d):vec2(1.,0.); float w=aB.z*sin(3.1416*min(1.,position.x*1.12+.02))*(1.+t*1.3)*(1.+smoothstep(20.,60.,-a.z)); a.xy+=vec2(-d.y,d.x)*w*position.y; vA=smoothstep(0.,.03,t)*smoothstep(1.,.80,t)*step(0.,s)*step(0.,t)*smoothstep(.6,2.2,-a.z)*mix(.42,1.,smoothstep(2.,9.,-a.z)); vS=position.y; vQ=aB.x; gl_Position=projectionMatrix*a; }`,
      fragmentShader: GLSL + 'varying float vA,vS,vQ;void main(){ float e=1.-vS*vS; vec3 c=mix(vec3(.74,1.10,1.02),vec3(1.28,1.18,.86),vQ); float o=vA*e*mix(.40,.78,vQ); if(o<.004) discard; gl_FragColor=vec4(safe3(c),o); }' })); this.m.frustumCulled = false; this.m.renderOrder = 5; g.add(this.m);
  }
}
async function wind(g, P, L, out, K) {
  const { pl, juni, gran } = g, [x, z, y] = PLACES.head, tall = g.gfx.cam.aspect < .8, C = V(x, y, z), W = new Curls(g, P, C), pet = new Flutter(g, 170, {}), leaf = new Flutter(g, 90, { leaf: true }), side = V(-out.z, 0, out.x), c0 = P.localToWorld(V(0, 0, 0)), PK = [[1.0, .52, .66], [1.0, .70, .78], [1.0, .82, .46]], LK = [[.36, .62, .20], [.72, .66, .20], [.92, .46, .16]], w0 = g.sky.cur.wind; let t = 0, em = 0;
  g.audio.s('windback'); g.audio.dip?.(6, 2);
  const f = g.each(dt => { t += dt; W.t.value = t; K.whirl += dt * 16 * smooth(0, .7, t) * smooth(5, 2.2, t);
    // Every loose petal on the headland gets up and goes along
    em += dt * 46 * smooth(.1, .6, t) * smooth(5.6, 4.2, t); while (em > 1) { em--; const u = Math.random(), h = lerp(c0.y, y + 24, u), a = Math.atan2(out.z, out.x) + 13 * u + rr(-.4, .4), r = lerp(4.8, 11, u) + rr(-1, 1.6), v = 7 + u * 5, q = V(x + Math.cos(a) * r, h + rr(-.5, .8), z + Math.sin(a) * r), F = Math.random() < .66 ? pet : leaf, k = F === pet ? PK : LK; F.add(q, V(-Math.sin(a) * v + Math.cos(a) * 3, rr(-1, 2.4), Math.cos(a) * v + Math.sin(a) * 3), rr(.13, .24), k[Math.random() * 3 | 0], rr(3, 5)); }
    // The first rush circles the lantern room. The outward pulse bows
    // the pines and the grass together, then a last curl catches Tansy.
    const rush = smooth(.24, 1.34, t) * smooth(6.45, 4.72, t);
    const curl = smooth(6.06, 7.36, t) * smooth(9.32, 8.04, t);
    const lift = rush * (.84 + .12 * Math.sin(4.1 * t)) + curl * (.88 + .11 * Math.sin(5.42 * t));
    pl.p.restoredWind = lift;
    juni.p.restoredWind = gran.p.restoredWind = rush * smooth(2.5, 3.76, t);
    const settled = lerp(w0, 1.15, smooth(1, 6, t));
    U.uWind.value = g.sky.cur.wind = settled + 1.12 * lift;
    const front = Math.max(0, t - 2.72);
    U.uPush.value.set(x, z, front * 15, 1.2 * smooth(0, .61, front) * smooth(6.4, 4.65, front));
  });
  // Up out of the paint, and past her ears
  g.fx.burst(c0.clone().addScaledVector(out, .25), 22, [1.3, 1.6, 1.5], 2, .04); for (let i = 0; i < 26; i++) pet.add(P.localToWorld(V(rr(-1.1, 1.1), rr(-.5, .5), .12)), out.clone().multiplyScalar(rr(.6, 2.2)).addScaledVector(side, rr(-1.4, 1.4)).add(V(0, rr(.3, 2), 0)), rr(.05, .09), PK[i % 3], 3);
  g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 2)), d = Math.max(2.5, 1.46 / (g.gfx.cam.aspect * .554)); p.copy(c0).addScaledVector(out, lerp(d, d + .5, e)).addScaledVector(side, lerp(0, tall ? .5 : 1.1, e)).add(V(0, lerp(.1, .35, e), 0)); l.copy(c0).addScaledVector(side, lerp(0, -.2, e)); }, 60, tall ? 58 : 44, tall ? 60 : 50); g.cam.shot.low = 1; await g.wait(1.75);
  // Right round the tower and out across the grass
  pl.p.root.visible = true; g.audio.s('gale', { v: .55 }); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 5)); const k2 = smooth(1.7, 4.4, tt); p.set(x + lerp(13, 17, e), y + lerp(5.0, 13, k2), z + lerp(27, 36, e) * (tall ? 1.15 : 1)); l.set(x - 1, y + lerp(13.5, 7.5, k2), z + lerp(0, 6, k2)); }, 60, tall ? 72 : 60, tall ? 70 : 58); g.cam.shot.low = 1; for (const a of [juni, gran]) { a.p.gaze = V(x, y + 14, z); a.p.setFace('joy'); } await g.wait(1.8); g.audio.s('gale', { v: .8 }); g.audio.s('leaves'); await g.wait(3.4);
  // And her, up on her landing, in the middle of it
  const q = L.p.clone(), at = (a, r, h) => q.clone().addScaledVector(out, a).addScaledVector(side, r).add(V(0, h, 0)); pl.pos.copy(at(.35, 0, 0)); pl.yaw = pl.yawT = yawTo(q, at(1.6, 2.4, 0)); pl.held = true; pl.p.setFace('laugh'); pl.p.play('twirl', { any: true }); for (let i = 0; i < 30; i++) pet.add(at(rr(-.3, 2.6), rr(-6, -1.5), rr(.2, 2)), side.clone().multiplyScalar(rr(3, 7)).add(V(0, rr(-.3, 1), 0)), rr(.07, .13), PK[i % 3], 2.6);
  g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 3)); p.copy(at(lerp(.25, .1, e), lerp(2.9, 2.3, e) * (tall ? .84 : 1), lerp(1.25, 1.02, e))); l.copy(at(tall ? .4 : .75, 0, tall ? .86 : .84)); }, 60, tall ? 62 : 46, tall ? 58 : 42); g.cam.shot.low = 1; await g.wait(2.5);
  // Clean up inside the scene. Review playback stops at its last frame
  // without returning to the chapter's panel loop.
  g.off(f);
  W.m.visible = false;
  U.uPush.value.set(0, 0, 0, 0);
  g.sky.cur.wind = U.uWind.value = 1.15;
  for (const a of [pl, juni, gran]) a.p.restoredWind = 0;
  for (const a of [juni, gran]) { a.p.gaze = null; a.p.setFace('calm'); }
}

// Years of salt on the lamp room windows. It comes off in one long sheet, from the top
export function saltGlass(g) {
  const [x, z, y] = PLACES.head, H = 3.3, fr = { value: 1.2 }, m = new THREE.Mesh(new THREE.CylinderGeometry(2.86, 2.86, H, 64, 1, true), new THREE.ShaderMaterial({ uniforms: { ...U, uFr: fr }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: GLSL + 'varying vec2 vU;varying vec3 vW;void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: GLSL + `uniform float uFr;varying vec2 vU;varying vec3 vW;void main(){ vec2 q=vec2(vU.x*70.,vU.y*4.); float run=vn(vec2(q.x*.55,3.))*.20+vn(vec2(q.x*1.7,8.))*.06, fr=uFr-run, wet=smoothstep(fr-.02,fr+.02,vU.y), salt=clamp(.04+1.05*pow(fb(vec2(q.x*.5,q.y*.8)),1.5)+.34*pow(vn(vec2(q.x*2.4,q.y*.5)),2.)+.30*smoothstep(.35,0.,vU.y),0.,1.)*(1.-wet);
      float edge=bump((vU.y-fr)/.035), rill=smoothstep(.62,.95,vn(vec2(q.x*1.9,q.y*2.2+uTime*3.4)))*wet*smoothstep(-.6,.2,uFr)*step(uFr,1.1); vec3 c=mix(vec3(.42,.43,.50)*(.4+.6*uAmb),vec3(.62,.86,1.20),clamp(edge+rill,0.,1.)); float o=clamp(salt*1.15+edge*.62+rill*.34,0.,.86); if(o<.01) discard; gl_FragColor=vec4(safe3(fogged(c,vW)),o); }` })); m.position.set(x, y + 24.4 + H / 2, z); m.renderOrder = 2; g.add(m); return { m, fr };
}
// The last bead falls into the open hand. Work in the rig’s right-handed
// frame, independent of which side of the tower the camera is on.
export function catchRaindrop(P, forward, right) {
  const start = P.t, target = V(), down = V(0, -1, 0), fingers = V();
  P.reach('R', () => {
    const t = P.t - start, lift = smooth(0, .78, t);
    const yieldToDrop = smooth(1.06, 1.18, t) * smooth(1.55, 1.18, t);
    const release = smooth(1.48, 2.25, t);
    down.copy(right).multiplyScalar((1 - lift) * .75).setY(-1);
    fingers.copy(forward).addScaledVector(right, -.18);
    fingers.y = .18 * lift - .38 * (1 - lift) - .18 * release;
    P.J.chest.getWorldPosition(target);
    target.addScaledVector(right, .19 + .03 * Math.sin(lift * Math.PI))
      .addScaledVector(forward, .16 + .116 * lift - .09 * release);
    target.y += -.12 + .218 * lift - .021 * yieldToDrop - .217 * release;
    return target;
  }, { n: down, f: fingers, rate: 5, back: 4.4, up: -.74 });
}

async function rain(g, P, L, out, K) {
  const { pl } = g, [x, z, y] = PLACES.head, tall = g.gfx.cam.aspect < .8, side = V(-out.z, 0, out.x), N = 120, c0 = P.localToWorld(V(0, 0, 0)), M4 = new THREE.Matrix4(), T = V(), S = g.salt || saltGlass(g), sky = g.sky;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vN,vE;void main(){ vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); vN=normalize(normalMatrix*mat3(instanceMatrix)*normal); vE=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: GLSL + 'varying vec3 vN,vE;void main(){ vec3 n=normalize(vN); float f=pow(1.-max(dot(n,normalize(vE)),0.),2.2),s=pow(max(dot(n,normalize(vec3(-.45,.72,.55))),0.),42.),b=pow(max(dot(n,normalize(vec3(.4,-.65,.5))),0.),5.); gl_FragColor=vec4(safe3(vec3(.25,.55,.95)*.55+vec3(.85,1.10,1.45)*f+vec3(2.6)*s+vec3(.55,.75,1.25)*b),clamp(.34+f*.7+s+b*.4,0.,1.)); }' }), N); im.frustumCulled = false; im.renderOrder = 5; g.add(im);
  const B = Array.from({ length: N }, (_, i) => ({ i: i % 3, e: rr(0, 1.35), s: rr(.018, .058), a: rr(0, TAU), r: rr(.25, 1.25), h: rr(-.35, .75), w: rr(.7, 1.5), d: rr(.35, 1.3) })), st0 = K.st.slice(); let t = 0, wet = 0; g.audio.s('rainback'); g.audio.dip?.(7, 2);
  // Moonlight, bent. It stands across the whole valley, with its back to the moon
  const mdir = U.uSunDir.value.clone().negate(), D = 880, bow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: 0 }, uG: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 q;varying vec3 wd;void main(){ q=position.xy; wd=(modelMatrix*vec4(position,1.)).xyz-cameraPosition; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLSL + `uniform float uK,uG;varying vec2 q;varying vec3 wd;vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
    void main(){ float r=length(q),a=atan(q.x,q.y); float u=(r-.80)/.085; float g=smoothstep(uG*3.7,uG*3.7-.6,a+1.6); vec3 c=vec3(0.); if(u>0.&&u<1.) c=mix(hue(.78-u*.80),vec3(.8,.9,1.),.16)*sin(u*3.1416)*.85; float v=(r-.965)/.10; if(v>0.&&v<1.) c+=mix(hue(v*.80),vec3(.8,.9,1.),.4)*sin(v*3.1416)*.15; c+=vec3(.34,.42,.66)*smoothstep(.80,.55,r)*smoothstep(0.,.8,r)*.10; g*=smoothstep(-.02,.13,normalize(wd).y); /* and it goes into the haze before it gets to the ground */ gl_FragColor=vec4(safe3(c*g*uK*vec3(.95,1.,1.12)),1.); }` })); bow.scale.setScalar(D * Math.tan(.73) / .84); bow.renderOrder = 1; bow.frustumCulled = false; g.add(g.bowM = bow); const bk = bow.material.uniforms;
  const centre = V(), last = V();
  let caughtAt = Infinity;
  const f = g.each(dt => { t += dt; for (let i = 0; i < 3; i++) K.st[i] = lerp(st0[i], 0, smooth(.2 + i * .2, 1.5 + i * .2, t));
    // Drop by drop: out over the rim, up, round, a moment to think about it, and then all together
    if (t < 5.4) {
      const go = Math.max(0, t - 2.0); centre.set(0, 0, 0); B.forEach((b, i) => { const u = clamp((t - b.e) / 1.1), e = ease.out(u); T.set((b.i - 1) * .82 + Math.sin(b.a + t * b.w) * b.r * e * .55, lerp(-.05, .45 + b.h, e) + Math.sin(t * 2.2 + b.a) * .04, .22 + e * b.d * .55); P.localToWorld(T); if (go > 0) { const k = Math.max(0, go - b.d * .35), a0 = Math.atan2(T.z - z, T.x - x), r0 = Math.hypot(T.x - x, T.z - z), a = a0 + k * k * 1.1, r = r0 + smooth(0, 1, k) * .7; T.set(x + Math.cos(a) * r, T.y + k * k * 6.5, z + Math.sin(a) * r); } centre.add(T); const s = t < b.e ? 0 : b.s * smooth(0, .3, u) * (1 + .12 * Math.sin(t * 9 + b.a)); M4.makeScale(s, s * (1 + go * .5), s).setPosition(T.x, T.y, T.z); im.setMatrixAt(i, M4); });
      centre.multiplyScalar(1 / N);
      im.instanceMatrix.needsUpdate = true;
    } else if (t >= caughtAt && t < caughtAt + 1.32) {
      // Reuse one of the droplets. Its lower edge meets the animated palm
      // on impact, then spreads out as the fingers give under it.
      const elapsed = t - caughtAt, fall = clamp((elapsed - .46) / .64);
      const squash = smooth(1.08, 1.19, elapsed);
      const radius = .028 * smooth(.32, .56, elapsed) * smooth(1.32, 1.16, elapsed);
      const h = radius * lerp(1.28, .38, squash), w = radius * (1 + .62 * squash);
      pl.p.palm('R', last);
      last.y += h + .005 + .73 * (1 - fall * fall);
      im.visible = true;
      im.count = 1;
      im.setMatrixAt(0, M4.makeScale(w, h, w).setPosition(last));
      im.instanceMatrix.needsUpdate = true;
    } else im.visible = false;
    S.fr.value = t < 3.0 ? 1.2 : lerp(1.2, -.45, clamp((t - 3.0) / 2.5)); wet = smooth(3.2, 4.6, t) * .42; sky.rainU.amt.value = Math.max(sky.cur.rain, wet); sky.rain.visible = sky.rainU.amt.value > .01;
    bow.position.copy(g.gfx.cam.position).addScaledVector(mdir, D); bow.lookAt(g.gfx.cam.position); bk.uK.value = smooth(5.5, 6.6, t); bk.uG.value = smooth(5.5, 7.8, t); });
  g.camFn((p, l, k, tt) => {
    const e = ease.io(clamp(tt / 2.4)), d = Math.max(2.5, 1.46 / (g.gfx.cam.aspect * .554));
    const turn = smooth(2.08, 3.25, tt);
    p.copy(c0).addScaledVector(out, d + .35 * e)
      .addScaledVector(side, (tall ? .32 : .66) * e + 2.2 * turn);
    p.y += lerp(.1, -.15, e) + 1.35 * turn;
    l.copy(c0);
    l.y += .28 * e;
    l.lerp(centre, smooth(1.9, 2.58, tt));
  }, 60, tall ? 58 : 44, tall ? 60 : 50);
  g.cam.shot.low = 1;
  await g.wait(3.0);
  // The great windows, washed
  g.audio.s('bigsplash', { v: .22 }); pl.p.root.visible = true; { const o = V(-.72, 0, .69); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 2.7)); p.set(x + o.x * lerp(8.4, 7.4, e) * (tall ? 1.3 : 1), y + lerp(27.4, 26.6, e), z + o.z * lerp(8.4, 7.4, e) * (tall ? 1.3 : 1)); l.set(x, y + 26.0, z); }, 60, tall ? 58 : 48, tall ? 54 : 44); g.cam.shot.low = 1; } await g.wait(2.5);
  // One drop, in the palm of her hand; and over the valley, a bow
  const q = L.p.clone(), b0 = V(mdir.x, 0, mdir.z).normalize(), b1 = V(-b0.z, 0, b0.x), s0 = Math.sign(b1.dot(out)) || 1, at = (a, r, h) => q.clone().addScaledVector(b0, a).addScaledVector(b1, r * s0).add(V(0, h, 0)); pl.pos.copy(q); pl.yaw = pl.yawT = yawTo(q, at(3, .5, 0)); pl.held = true; pl.p.setFace('wow');
  caughtAt = t;
  last.copy(pl.pos).addScaledVector(b0, .28).addScaledVector(b1, .19);
  last.y += 1.55;
  catchRaindrop(pl.p, b0, b1);
  pl.p.gaze = () => last;
  // Hold the palm in profile until the splash, then match her eyeline
  // in the wide shot as the bow reaches across the valley.
  g.camFn((p, l, k, tt) => {
    const e = smooth(0, 1.75, tt);
    // Stay inside the handrail, including the wider portrait framing.
    p.copy(at((tall ? .88 : .56) - .18 * e, .82, 1.14 - .04 * e));
    l.copy(at(.14, .10, .93 - .035 * e));
  }, 60, tall ? 58 : 43, tall ? 54 : 40);
  g.cam.shot.low = 1;
  await g.wait(1.1);
  g.audio.s('ting', { n: 5 });
  g.fx.burst(pl.p.palm('R', V()), 8, [1, 1.4, 2], .8, .03);
  pl.p.setFace('joy');
  await g.wait(.36);
  pl.p.gaze = at(30, 5, 16);
  await g.wait(.4);
  g.camFn((p, l, k, tt) => {
    const e = ease.io(clamp(tt / 3.2));
    p.copy(at(lerp(-1.9, -2.7, e) * (tall ? 1.1 : 1), lerp(.12, .20, e), lerp(1.05, 1.32, e)));
    l.copy(at(6, tall ? .35 : .15, lerp(1.7, 2.7, e)));
  }, 60, tall ? 72 : 62, tall ? 80 : 68);
  g.cam.shot.low = 1;
  await g.wait(.3);
  pl.p.letGo('R');
  await g.wait(2.84);
  pl.p.gaze = null;
  return () => { K.st.splice(0, 3, ...st0); S.fr.value = -.8; S.m.visible = false; im.visible = false; g.off(f); let k = 1; const fade = g.each(dt => { k -= dt / 14; wet = Math.max(0, wet - dt * .06); sky.rainU.amt.value = Math.max(sky.cur.rain, wet); sky.rain.visible = sky.rainU.amt.value > .01; bk.uK.value = Math.max(0, k); bk.uG.value = 1; bow.position.copy(g.gfx.cam.position).addScaledVector(mdir, D); bow.lookAt(g.gfx.cam.position); if (k <= 0 && wet <= 0) { bow.visible = false; g.off(fade); } }); };
}

// Three pictures that somebody drew up there a long time ago. Points, and which to join: a pangolin, a newt, and a moth between them
const FIGS = [
  { az: -.60, el: .58, s: .24, p: [[-1.1, -.10], [-.86, .12], [-.52, .34], [-.10, .44], [.32, .36], [.66, .12], [.92, -.14], [1.18, -.42], [.42, -.30], [.44, -.62], [-.38, -.24], [-.44, -.60], [-.82, -.10]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 8], [8, 9], [8, 10], [10, 11], [10, 12], [12, 0]] },
  { az: .02, el: .84, s: .27, p: [[0, -.46], [0, .12], [-.16, .50], [.16, .50], [-.42, .34], [-.98, .62], [-1.12, .16], [-.62, -.10], [-.72, -.56], [-.28, -.34], [.42, .34], [.98, .62], [1.12, .16], [.62, -.10], [.72, -.56], [.28, -.34]], l: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5], [5, 6], [6, 7], [7, 1], [7, 8], [8, 9], [9, 0], [1, 10], [10, 11], [11, 12], [12, 13], [13, 1], [13, 14], [14, 15], [15, 0]] },
  { az: .64, el: .56, s: .25, p: [[-1.12, .10], [-.82, .30], [-.78, -.06], [-.46, .10], [-.06, .02], [.34, .12], [.66, .02], [.92, .22], [1.02, .56], [.78, .72], [-.34, -.36], [.44, -.34], [-.98, .52]], l: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [3, 10], [5, 11], [1, 12]] }];
class Stars {
  constructor(g, az0, tall) {
    const D = 900, FIG = tall ? FIGS.map((q, i) => ({ ...q, az: [-.13, .01, .15][i], el: [.50, 1.02, .76][i], s: q.s * .62 })) : FIGS, P = [], A = [], N = [], ix = [], dir = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), pt = (F, [u, v]) => { const c = dir(az0 + F.az, F.el), r = V(-Math.cos(az0 + F.az), 0, Math.sin(az0 + F.az)), up = V().crossVectors(r, c).multiplyScalar(-1); if (up.y < 0) up.negate(); return c.addScaledVector(r, u * F.s).addScaledVector(up, v * F.s).normalize().multiplyScalar(D); };
    // kind 0: a star, u v across it. kind 1: the thread between two. The last number is when
    const quad = (a, b, c, d, kind, t, k) => { const i = P.length / 3; for (const p of [a, b, c, d]) P.push(p.x, p.y, p.z); A.push(-1, -1, 1, -1, 1, 1, -1, 1); for (let j = 0; j < 4; j++) N.push(kind, t, k); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    [1, 0, 2].forEach((fi, o) => { const F = FIG[fi], W = F.p.map(p => pt(F, p)), at = W.map(() => 9), n = F.l.length, t0 = o * 1.05; F.l.forEach(([i, j], k) => { const t = t0 + k / n * 1.5; at[i] = Math.min(at[i], t); at[j] = Math.min(at[j], t + .12); }); W.forEach((c, i) => { const n1 = c.clone().normalize(), r = V(0, 1, 0).cross(n1).normalize(), u = n1.clone().cross(r), s = (i % 3 ? 22 : 36); quad(c.clone().addScaledVector(r, -s).addScaledVector(u, -s), c.clone().addScaledVector(r, s).addScaledVector(u, -s), c.clone().addScaledVector(r, s).addScaledVector(u, s), c.clone().addScaledVector(r, -s).addScaledVector(u, s), 0, at[i], (i * .37) % 1); });
      F.l.forEach(([i, j], k) => { const a = W[i], b = W[j], d = b.clone().sub(a).normalize(), s = d.clone().cross(a).normalize().multiplyScalar(4.0), p = a.clone().addScaledVector(d, 9), q = b.clone().addScaledVector(d, -9); quad(p.clone().sub(s), q.clone().sub(s), q.clone().add(s), p.clone().add(s), 1, t0 + k / n * 1.5 + .06, 0); }); });
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aU', new THREE.Float32BufferAttribute(A, 2)); G.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); G.setIndex(ix); this.T = { value: -1 }; this.K = { value: 1 };
    this.m = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: { ...U, uT: this.T, uK: this.K }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 aU;attribute vec3 aN;varying vec2 q;varying vec3 n;void main(){ q=aU; n=aN; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: GLSL + 'uniform float uT,uK;varying vec2 q;varying vec3 n;void main(){ float s=uT-n.y; if(s<0.) discard; vec3 c; if(n.x<.5){ float d=length(q),b=exp(-d*d*26.)*1.6+exp(-d*7.)*.30, x=exp(-abs(q.x)*26.)*exp(-abs(q.y)*4.2)+exp(-abs(q.y)*26.)*exp(-abs(q.x)*4.2); float pop=1.+2.4*exp(-s*3.2),tw=.86+.14*sin(uTime*(2.+n.z*3.)+n.z*40.); c=mix(vec3(1.25,1.12,.72),vec3(.85,1.05,1.5),n.z)*(b+x*.55)*pop*tw*smoothstep(1.,.75,d); } else { float l=q.x*.5+.5,h=clamp(s/.42,0.,1.); if(l>h) discard; float e=1.-q.y*q.y; c=vec3(.62,.78,1.15)*e*e*(.62+1.9*exp(-abs(l-h)*9.)*(1.-smoothstep(.42,.9,s))); } gl_FragColor=vec4(safe3(c*uK),1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 1; g.add(this.m);
  }
}
async function sky(g, P, L, out) {
  const { pl } = g, [x, z, y] = PLACES.head, tall = g.gfx.cam.aspect < .8, side = V(-out.z, 0, out.x), c0 = P.localToWorld(V(0, 0, 0)), S = new Stars(g, Math.atan2(-out.x * 14.4 + side.x * 5.4, -out.z * 14.4 + side.z * 5.4), tall), u = g.sky.u, s0 = g.sky.cur.star; g.figM = S.m; let t = 0, up = -1; g.audio.s('skyback'); g.audio.dip?.(8, 2);
  const pearls = [0, 1, 2].map(i => { const o = new THREE.Group(), r = .24 + i * .16, m = mesh(ball(.062, '#fffaf0', 18, 14), toon({ key: 'plE', vc: true, emissive: '#ffd27a', ei: .5 }), false); o.add(m, glowSprite('#ffe6a8', .9, .8)); o.position.copy(P.localToWorld(V(0, r, .14))); g.add(o); return { o, r, a: PI / 2, p: o.position.clone() }; }), T = V();
  const f = g.each(dt => { t += dt; pearls.forEach((q, i) => { const k = smooth(.2 + i * .22, 1.2 + i * .22, t); q.a += dt * (1.2 + 5.5 * k * (1 - i * .15)); const r = q.r + k * (.55 - i * .06); T.set(Math.cos(q.a) * r * k, lerp(q.r, Math.sin(q.a) * r * .8, k), .14 + k * (.7 + .16 * Math.sin(q.a * 1.3 + i))); P.localToWorld(T); if (up >= 0) { const w = Math.max(0, t - up - i * .28); T.y += w * w * 7; T.addScaledVector(out, w * .5); q.o.visible = w < 3.2; } q.o.position.copy(T); if (Math.random() < dt * 40) g.fx.add(T, V(rr(-.25, .25), rr(-.4, .1), rr(-.25, .25)), rr(.7, 1.3), rr(.02, .045), [[2, 1.5, .7, 1], [1.2, 1.5, 2.2, 1]][Math.random() * 2 | 0], .25, .5); });
    S.m.position.copy(g.gfx.cam.position); u.star.value = lerp(s0, s0 + .22, smooth(2.6, 5.4, t)); });
  g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 2.4)), d = Math.max(2.5, 1.46 / (g.gfx.cam.aspect * .554)); p.copy(c0).addScaledVector(out, lerp(d, d + .7, e)).addScaledVector(side, lerp(0, tall ? .4 : .9, e)).add(V(0, lerp(.1, .3, e), 0)); l.copy(c0).add(V(0, lerp(0, .12, e), 0)); }, 60, tall ? 58 : 44, tall ? 60 : 50); g.cam.shot.low = 1; await g.wait(2.1);
  // Off they go, past the end of her nose
  const q = L.p.clone(), at = (a, r, h) => q.clone().addScaledVector(out, a).addScaledVector(side, r).add(V(0, h, 0)); pl.p.root.visible = true; pl.held = true; pl.pos.copy(at(.45, 0, 0)); pl.yaw = pl.yawT = yawTo(q, at(1.5, 1.8, 0)); pl.p.setFace('wow'); pl.p.gaze = pearls[1].o.position; up = t - .15; g.audio.s('whoosh'); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 1.8)); p.copy(at(lerp(.31, .24, e), lerp(1.65, 1.39, e), lerp(.96, .86, e))); l.copy(at(.32, 0, lerp(.96, 1.12, e))); }, 60, tall ? 54 : 46, tall ? 50 : 42); g.cam.shot.low = 1; await g.wait(1.7);
  // …and every one of them knows exactly where it belongs
  pl.p.gaze = at(-30, 6, 34); pl.yawT = Math.atan2(out.x, out.z) - .5; g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 6)); p.copy(at(lerp(6.4, 8.4, e) * (tall ? 1.1 : 1), tall ? 1.2 : lerp(3.4, 3.0, e), lerp(-.8, -1.9, e))); l.copy(at(-6, tall ? 1.6 : lerp(6.0, 8.4, e), lerp(5.2, tall ? 10.8 : 9.4, e))); }, 60, tall ? 74 : 62, tall ? 80 : 68); g.cam.shot.low = 1; const T0 = t; S.T.value = 0; const dr = g.each(dt => { S.T.value += dt; }); let n = 0; const tw = g.each(() => { if (t - T0 > .15 + n * .26 && n < 15) { g.audio.s('ting', { n: [0, 2, 4, 5, 7][n % 5] + (n / 5 | 0) }); n++; } });
  // And a few more, only passing through
  const M = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(-.5, 0, 0), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q;void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k;varying vec2 q;void main(){ float e=1.-abs(q.y*2.-1.); gl_FragColor=vec4(vec3(1.6,1.7,2.2)*pow(q.x,2.4)*e*e*k,1.); }' })); s.frustumCulled = false; s.renderOrder = 1; s.visible = false; g.add(s); return { s, t: 2.7 + i * .42 + rr(0, .2), az: PI + rr(-.75, .75), el: rr(.75, 1.05), d: rr(0, 1) < .5 ? -1 : 1 }; }), a3 = V(), b3 = V(), c3 = V(), m4 = new THREE.Matrix4();
  const mt = g.each(() => M.forEach(m => { const w = (t - T0 - m.t) / .8; m.s.visible = w > 0 && w < 1; if (!m.s.visible) return; const at2 = v => V(Math.sin(m.az + m.d * v * .34) * Math.cos(m.el - v * .22), Math.sin(m.el - v * .22), Math.cos(m.az + m.d * v * .34) * Math.cos(m.el - v * .22)); a3.copy(at2(w)); b3.copy(at2(w + .02)).sub(a3).normalize(); c3.copy(a3).cross(b3).normalize(); m4.makeBasis(b3.clone().multiplyScalar(170), c3.clone().multiplyScalar(3.2), a3); m.s.matrixAutoUpdate = false; m.s.matrix.copy(m4).setPosition(a3.multiplyScalar(890).add(g.gfx.cam.position)); m.s.matrixWorldNeedsUpdate = true; m.s.material.uniforms.k.value = Math.sin(w * PI); })); await g.wait(3.2); g.audio.s('whoosh'); await g.wait(2.6); pl.p.setFace('joy'); await g.wait(.5);
  return () => { g.off(f); g.off(dr); g.off(tw); g.off(mt); M.forEach(m => { m.s.visible = false; }); pearls.forEach(p => { p.o.visible = false; }); pl.p.gaze = null; S.T.value = 20; g.sky.cur.star = s0 + .22; u.star.value = s0 + .22; g.each(dt => { S.m.position.copy(g.gfx.cam.position); S.K.value = damp(S.K.value, .55, .8, dt); }); };
}
// kind, the board, the landing it hangs over, which way it faces, and what the board will let us touch
export async function elementBack(g, kind, P, L, out, K) { let done; await g.scene_(async () => { done = await { wind, rain, sky }[kind](g, P, L, out, K); }, kind); done?.(); void heightAt; }
