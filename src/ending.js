// The last flight. Everything they went through, seen from above, at night, with the First Moth out in front and every light it ever took going home behind it.
import * as THREE from 'three';
import { GLSL, U, glowSprite } from './gfx.js';
import { V, clamp, lerp, smooth, hyp, ease, damp, dampAng, angDiff, TAU, rng } from './util.js';
import { PLACES, heightAt } from './terrain.js';
import { Moths } from './creatures.js';
import { DRAFT } from './newt.js';
import { fwd } from './player.js';
import { RayFlock } from './skyray.js';
import { thread } from './aloft.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

// Lights that come up out of the grass, the lamps and the water, one after another, as the great moth goes over
class Rising {
  constructor(g, n, place) { const geo = new THREE.BufferGeometry(), Q = rng(9090), P = new Float32Array(n * 3), A = new Float32Array(n * 4), T = this.T = new Float32Array(n).fill(1e9), L = []; for (let i = 0; i < n; i++) L.push(place(Q, i)); L.sort((a, b) => a.s - b.s); this.L = L; this.i = 0; L.forEach((q, i) => { P.set([q.x, q.y, q.z], i * 3); A.set([Q(), q.sp ?? .8 + Q() * 1.5, q.h ?? 22 + Q() * Q() * 130, q.sz ?? (Q() < .14 ? 1.7 + Q() * 1.0 : .75 + Q() * .6)], i * 4); }); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aA', new THREE.BufferAttribute(A, 4)); this.at = new THREE.BufferAttribute(T, 1); geo.setAttribute('aT', this.at); geo.setDrawRange(0, 0); this.op = { value: 1 };
    const m = this.m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { ...U, op: this.op }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: GLSL + `uniform float uPH;attribute vec4 aA;attribute float aT;varying float k,q,z;void main(){ float a=uTime-aT; vec3 p=position; q=aA.x; if(a<0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; k=0.; z=0.; return; } float H=aA.z,h=H*(1.-exp(-a*aA.y*1.7/H)); p.y+=h; p.xz+=vec2(sin(a*.23+aA.x*40.),cos(a*.19+aA.x*61.))*min(a*.35,5.)+vec2(.5,.16)*uWind*a*.22; p.y+=sin(uTime*.7+aA.x*90.)*.5; vec4 v=viewMatrix*vec4(p,1.); z=-v.z; k=smoothstep(0.,2.2,a)*(.78+.22*sin(uTime*(1.1+aA.x)+aA.x*70.)); float px=projectionMatrix[1][1]*uPH*.5; gl_PointSize=clamp(aA.w*2.4*px/max(z,.5),2.4,130.); k*=smoothstep(1.5,7.,z)*mix(1.,.55,smoothstep(150.,900.,z)); gl_Position=projectionMatrix*v; }`,
      fragmentShader: GLSL + `uniform float op;varying float k,q,z;void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float g=pow(1.-r,2.6),c=smoothstep(.30,.06,r); vec3 t=q<.62?vec3(1.,.60,.22):q<.86?vec3(1.,.46,.34):vec3(1.,.80,.52); gl_FragColor=vec4(safe3((t*g*.62+mix(t,vec3(1.,.92,.74),.6)*c*1.5)*k*op),1.); }` })); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
    // Its likeness in the water: put where the eye would find it on the surface, so banks and boats hide it the way they should
    const r = this.r = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { ...U, op: this.op, uLv: { value: g.water.level + .06 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: m.material.vertexShader.replace('void main(){', 'uniform float uLv;void main(){').replace('vec4 v=viewMatrix*vec4(p,1.);', 'float up=max(p.y-uLv,.05),ey=max(cameraPosition.y-uLv,.05),f=ey/(ey+up); vec3 w=mix(cameraPosition,vec3(p.x,uLv,p.z),f); w.y=uLv; w.xz+=vec2(sin(uTime*2.1+w.x*.9+q*9.),cos(uTime*1.7+w.z*.8))*.02*distance(w,cameraPosition)*.4; float fr=1.-smoothstep(.12,.9,ey/max(distance(w,cameraPosition),.1)); vec4 v=viewMatrix*vec4(w,1.);').replace('gl_Position=projectionMatrix*v;', 'k*=.22+.62*fr; gl_Position=projectionMatrix*v;'), fragmentShader: GLSL + `uniform float op;varying float k,q,z;void main(){ vec2 c=(gl_PointCoord-.5)*2.; float rp=sin(gl_PointCoord.y*26.+uTime*3.+q*40.)*.22; float r=length(vec2((c.x+rp*abs(c.y))*2.6,c.y)); if(r>1.) discard; float g=pow(1.-r,1.6); vec3 t=q<.62?vec3(1.,.56,.20):q<.86?vec3(1.,.42,.32):vec3(1.,.74,.48); gl_FragColor=vec4(safe3(t*g*k*op*.85),1.); }` })); r.frustumCulled = false; r.renderOrder = 4; g.add(r); }
  set visible(v) { this.m.visible = this.r.visible = v; }
  // Everything the front has passed over is let go
  to(s) {
    const start = this.i;
    while (this.i < this.L.length && this.L[this.i].s <= s) {
      this.T[this.i] = U.uTime.value + (this.L[this.i].d || 0);
      this.i++;
    }
    if (start === this.i) return;
    // The reflection shares this geometry. Draw only the released lights.
    this.m.geometry.setDrawRange(0, this.i);
    this.at.addUpdateRange(start, this.i - start);
    this.at.needsUpdate = true;
  }
}

export async function finale(g, FM = g.theMoth()) {
  const { pl, juni, gran, osk, b } = g, [x, z, y] = PLACES.head, bp = b.beaconPos, U3 = V(0, 1, 0), o = g.oskA; g.audio.ambient('fly', .10); g.dread = g.rumble = 0; if (g.veil) g.veil.visible = false; g.scene.fog; g.sky.set('lanterns'); g.sky.seaTarget = g.sky.seaOp = 0; g.canCurl = false; g.killY = -50;
  const mount = () => { g.jRide = true; juni.held = pl.held = true; juni.pose = 'ride'; pl.p.root.visible = juni.p.root.visible = osk.root.visible = true; pl.mode = 'fly'; g.oskScript = true; pl.fly.speed = 18; osk.mood = 'happy'; g.brolly.visible = false; }; mount(); pl.p.setFace('wow'); juni.p.setFace('wow'); { const gr = g.at(x - 4, z + 13); gran.p.root.visible = true; gran.put(gr.x, null, gr.z, 0); gran.pose = 'wave'; gran.p.setFace('joy'); }
  const pts = [[214, 47, -376], [190, 50, -398], [152, 42, -392], [106, 22, -376], [62, 13, -366], [22, 13, -354], [-10, 22, -326], [-8, 29, -288], [14, 27, -242], [27, 17, -200], [18, 11.5, -160], [2, 16, -118], [6, 30, -70], [22, 42, -22], [2, 53, 20], [-44, 62, 14], [-84, 76, -36], [-90, 90, -110], [-70, 106, -200], [-52, 120, -290], [-50, 134, -376], [-34, 146, -458], [-8, 156, -540], [22, 164, -622]].map(p => V(...p)), c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 900; const LEN = c.getLength(), T = 74, near = i => { let k = 0, d = 1e9; for (let j = 0; j <= 400; j++) { const q = c.getPointAt(j / 400).distanceToSquared(pts[i]); if (q < d) { d = q; k = j / 400; } } return k; };
  // Continue on the last tangent while the player reads the goodbye.
  // Keep using the same path for Osk, his followers and the First Moth.
  const end = c.getPointAt(1), heading = c.getTangentAt(1), ahead = V();
  const point = (u, v) => u <= 1 ? c.getPointAt(u, v) : v.copy(end).addScaledVector(heading, (u - 1) * LEN);
  // The river of moths, strung out behind them
  const riv = new Moths(g.scene, 2400, true); g.scope.o.push(riv.m); riv.u.amt.value = 1; riv.u.rad.value = 8.5; riv.u.sz.value = .40; riv.u.op.value = .46; const court = new Moths(g.scene, 700); g.scope.o.push(court.m); court.u.amt.value = 1; court.u.rad.value = 24; court.u.sz.value = .34; court.u.op.value = .8; const glow = Array.from({ length: 9 }, (_, i) => { const s = glowSprite('#ffc56e', 17 + i * 1.5, 0); g.add(s); return s; }); b.noBeam = true; b.lamps.forEach(l => l.userData.light(true)); b.isles.forEach(i => i.lantern.userData.light(true)); new RayFlock(g, [2.1, 2.6, 3.3]); const nw = g.newt; g.ferry.root.visible = true;
  // Where the lights come from. Thickest along the way, but everywhere
  const rise = new Rising(g, g.save.q === 'low' ? 5200 : 9500, (Q, i) => { if (i % 9 === 0) { // out on the open sea, off the headland
      const a = Q() * TAU, r = 60 + Q() * 260, X = 90 + Math.cos(a) * r, Z = -430 + Math.sin(a) * r * .7; return { x: X, z: Z, y: Math.max(heightAt(X, Z), 0) + .2, s: 20 + Q() * LEN * .5, d: Q() * 6 }; } const u = .06 + Math.pow(Q(), .9) * .74, p = c.getPointAt(u), w = Math.pow(Q(), .7) * (i % 3 ? 75 : 190), a = Q() * TAU, X = p.x + Math.cos(a) * w, Z = p.z + Math.sin(a) * w; let s = u * LEN; if (w > 90) s = Math.min(s, LEN * (.15 + Q() * .5)); return { x: X, z: Z, y: Math.max(heightAt(X, Z), 0) + .3, s: s - 20 + Q() * 60, d: Q() * 5 }; });
  // And, a very long way off, over the sea, somebody else's
  const far = new Rising(g, 90, (Q, i) => { const a = -.75 + i / 90 * 1.5 + Q() * .03, R = 1010 + Q() * 160; return { x: 22 + Math.sin(a) * R, z: -500 - Math.cos(a) * R, y: 3 + Q() * Q() * 34, s: Math.abs(a) * 10 + Q() * 1.4, h: 1, sp: .2, sz: 5 + Q() * 6 }; });
  const at0 = { p: V(), q: V(), F: V(), R: V() }; let t = 0, mul = 1, mulT = 1, bl = 0, orb = 0, orbT = 0, ph = 0, out = 0, outT = 0, fs = 0, fb = 0; const done = {}, fp = V(), ft = V(), tp = V(), M = FM.root, S = { pose: 'fly', flap: .35, rate: .85, eyes: 1 }; const once = (k, f) => { if (!done[k]) { done[k] = 1; f(); } }; FM.calm(); FM.lit(1); FM.scare = 0; FM.smoke.visible = false; FM.first = true;
  const uM = near(4), uL = near(10), swim = (u0, side, lead) => { const p = c.getPointAt(u0 + lead / LEN), q = c.getTangentAt(u0 + lead / LEN), l = hyp(q.x, q.z), fx = q.x / l, fz = q.z / l, sx = p.x - fz * side, sz = p.z + fx * side; g.ferry.root.position.set(sx, g.water.level - DRAFT, sz); g.ferry.root.rotation.set(0, Math.atan2(-fx, -fz), 0); nw.begin('swim', 19); nw.auto = { at: () => V(sx + fx * 400, 0, sz + fz * 400), run: 19 }; g.later(.5, () => { if (nw.mode === 'swim') nw.launch(9.5); }); g.later(3.2, () => { if (nw.mode === 'swim') nw.launch(9); }); };
  /* he talks to himself a little, all the way: how else would anyone know how happy he is */ const VO = [[.045, 'oh', .9], [.13, 'hm', .8], [.24, 'purr', .9], [.37, 'joy', .6], [.50, 'hm', .8], [.62, 'purr', .8], [.74, 'sigh', .8], [.86, 'hm', .7]]; let vi = 0;
  const fly = g.each(dt => {
    mul = damp(mul, mulT, 1.0, dt); t += dt / T * mul; while (vi < VO.length && t > VO[vi][0]) { const q = VO[vi++]; if (t < q[0] + .03) g.oskV(q[1], { v: q[2] }); } const s = t * LEN, p = point(t, at0.p), q = c.getTangentAt(Math.min(1, t), at0.q); p.y += Math.sin(g.t * .9) * .5; o.pos.copy(p); const ny = Math.atan2(-q.x, -q.z), dy = angDiff(o.yaw, ny); void dy; if (!done.y) { done.y = 1; o.yaw = ny; } o.yaw = dampAng(o.yaw, ny, 2.6, dt); osk.root.rotation.y = o.yaw; const q2 = c.getTangentAt(Math.min(1, t + .012), ahead); pl.fly.bank = damp(pl.fly.bank || 0, clamp(angDiff(ny, Math.atan2(-q2.x, -q2.z)) * 1.7 * mul, -.6, .6), 2.5, dt); osk.update(dt, { pose: 'fly', pitch: Math.asin(clamp(q.y, -1, 1)) * .75 * mul, bank: pl.fly.bank, flap: q.y > .15 || mul < .5 ? .5 : 0 }); if (osk.beat > .12) g.audio.s('flap', { v: .3 }); pl.seat(dt); at0.F.set(q.x, 0, q.z).normalize(); at0.R.set(-at0.F.z, 0, at0.F.x);
    // Out in front, and a little higher: the First Moth
    orb = damp(orb, orbT, .8, dt); out = damp(out, outT, .35, dt); fs += dt * out * 26; const lu = t + 54 / LEN; point(lu, fp); c.getTangentAt(Math.min(1, lu), ft); fp.y += 11 + Math.sin(g.t * .55) * 1.6; ph += dt * .30; if (orb > .01) { tp.set(20 + Math.cos(ph) * 34, 31 + Math.sin(ph * 2) * 2, -150 + Math.sin(ph) * 34); fp.lerp(tp, orb); } fp.z -= fs; fp.x -= fs * .06; fp.y += fs * .05;
    const vx = fp.x - M.position.x, vz = fp.z - M.position.z, yn = hyp(vx, vz) > .02 ? Math.atan2(-vx, -vz) : M.rotation.y; if (!done.m) { done.m = 1; M.position.copy(fp); M.rotation.y = ny; } else { const yo = M.rotation.y; M.position.copy(fp); M.rotation.y = dampAng(yo, yn, 2.4, dt); fb = damp(fb, clamp(angDiff(yo, yn) * 1.5, -.55, .55), 1.5, dt); } FM.update(dt, { ...S, bank: fb, pitch: clamp(ft.y, -.5, .5) * .5 * (1 - orb) }); if (FM.beat) g.audio.s('beat', { v: .16 * smooth(160, 20, M.position.distanceTo(g.gfx.cam.position)) }); court.u.c.value.copy(M.position); court.u.tail.value.copy(FM.v).multiplyScalar(-.9);
    riv.u.uW.value.forEach((v, j) => { const k = s - 8 - j * 6.2; if (k > 0) point(k / LEN, v).y += Math.sin(g.t * .9 - j * .2) * .6 - 1; else v.copy(pts[0]).lerp(bp, clamp(-k / 40)); if (orb > .01) { const a = ph - .7 - j * .10; tp.set(20 + Math.cos(a) * (30 + j * .3), 20 - j * .30 + Math.sin(a * 3) * 1.5, -150 + Math.sin(a) * (30 + j * .3)); v.lerp(tp, orb * .85); } if (out > .01) { const w = smooth(j / 60, j / 60 + .35, out); tp.set(0, -1, 9 + j * 6.2).add(M.position); v.lerp(tp, w); } }); glow.forEach((m, j) => { const v = riv.u.uW.value[3 + j * 4]; m.position.copy(v); m.material.opacity = .13 * (1 - j / 14) * smooth(6, 22, v.distanceTo(g.gfx.cam.position)); });
    { const k = lerp(.62, 1, orb), sd = lerp(0, 5, orb); U.uLamp.value.set(lerp(M.position.x, p.x, k) + (at0.R.x + at0.F.x) * sd, Math.max(lerp(M.position.y, p.y, k) + 6 * k, g.water.level + 5), lerp(M.position.z, p.z, k) + (at0.R.z + at0.F.z) * sd, lerp(3.4, 2.7, orb)); } riv.u.op.value = lerp(.46, .30, orb); U.uGlow.value.set(M.position.x, Math.max(M.position.y, g.water.level + 6), M.position.z, 1.2 * smooth(0, .02, t)); rise.to(s + 120);
    if (p.y < g.water.level + 15 && g.phys.height(p.x, p.z) < g.water.level && Math.random() < dt * 14 * mul) g.fx.ring(V(p.x + (Math.random() - .5) * 9, g.water.level + .05, p.z + (Math.random() - .5) * 9), 3 + Math.random() * 3, 1.8);
    if ((bl -= dt) < 0) { bl = .16; const h = g.phys.height(p.x, p.z); if (h > g.water.level && p.y - h < 34) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, r = Math.random() * 13, X = p.x + Math.cos(a) * r, Z = p.z + Math.sin(a) * r; g.fx.add(V(X, g.phys.height(X, Z) + .3, Z), V((Math.random() - .5) * 2, 2.5 + Math.random() * 3, (Math.random() - .5) * 2), 2.6, .12 + Math.random() * .12, [1.6, 1.0 + Math.random() * .3, .45 + Math.random() * .4, 1], -.6, .5); } }
    U.uClear.value = lerp(1, .40, smooth(.42, .74, t)); if (t > .6) once('sea', () => { g.water.mesh.scale.set(4, 1, 4); g.gfx.cam.far = 5200; g.gfx.cam.updateProjectionMatrix(); }); if (t > uM - .035) once('m1', () => swim(t, 11, 16)); if (t > .02) once('bc', () => { b.setBeacon(1); b.beamAuto = true; b.beam2.visible = true; g.audio.s('gong'); for (let i = 0; i < 70; i++) thread(g, M.position.clone().add(V((Math.random() - .5) * 9, -2, (Math.random() - .5) * 9)), bp, .8 + Math.random(), [2.2, 1.5, .5, 1], .4); });
  });
  // Pictures, each held long enough to look at. Look about while it plays, if you like
  const K = [0, near(2) + .012, near(4) - .01, near(6), near(8), uL + .004, near(13), near(15) + .01, near(18), 1.01], cut = u => { let i = 0; while (i < K.length - 2 && u >= K[i + 1]) i++; return i; }, P1 = V(), L1 = V(); let lx = 0, ly = 0, i0 = -1, li = 0;
  const cam = (p, l) => {
    const u = t, i = cut(u), k = clamp((u - K[i]) / (K[i + 1] - K[i])), q = at0.p, F = at0.F, R = at0.R, ks = k * k * (3 - 2 * k), [mx, my] = g.cam.lk; lx = clamp(damp(lx - mx, 0, .5, 1 / 60), -.6, .6); ly = clamp(damp(ly - my, 0, .5, 1 / 60), -.25, .3); if (i !== i0) { i0 = i; lx = ly = 0; }
    g.cam.shot.segment = i;
    const put = (f, r, h, lf, lr, lh) => { P1.copy(q).addScaledVector(F, f).addScaledVector(R, r).addScaledVector(U3, h); L1.copy(q).addScaledVector(F, lf).addScaledVector(R, lr).addScaledVector(U3, lh); };
    if (i === 0) { put(lerp(96, 78, ks), lerp(-26, -14, ks), lerp(6, 10, ks), 14, 0, 5); L1.lerp(M.position, .62); } // it comes out of the night straight over us, with everything pouring after it
    else if (i === 1) put(lerp(14, 6, ks), lerp(-52, -58, ks), lerp(7, 5, ks), lerp(10, 2, ks), 0, 5); // out over the bay, the whole river of light in one line, and again in the water
    else if (i === 2) put(lerp(-15, -12, ks), lerp(5, -2, ks), lerp(6, 4.8, ks), 34, 0, lerp(8, 8, ks)); // over their shoulders as the valley opens, and the first lights come up
    else if (i === 3) put(lerp(9.5, 7.2, ks), lerp(4.6, 3.3, ks), lerp(4.6, 4.7, ks), -1, 0, 3.0); // the two of them
    else if (i === 4) put(lerp(-34, -18, ks), lerp(-16, -8, ks), lerp(30, 17, ks), 24, 0, lerp(2, 0, ks)); // down to the lake
    else if (i === 5) put(lerp(20, 27, ks), lerp(-14, 9, ks), lerp(5, 9, ks), -10, 0, lerp(1, 3, ks)); // climbing, with the way they came all alight behind the wings
    else if (i === 6) put(lerp(-20, -26, ks), lerp(-10, -16, ks), lerp(7, 9, ks), 30, lerp(0, 6, ks), lerp(10, 6, ks)); // up among them
    else if (i === 7) { put(lerp(-10, -24, ks), lerp(-34, -44, ks), lerp(16, 22, ks), lerp(24, 18, ks), 14, lerp(1, -4, ks)); } // the whole valley laid out beside them
    else { put(lerp(84, 112, ks), lerp(-20, -40, ks), lerp(20, 40, ks), 20, 0, 4); L1.lerp(M.position, lerp(.55, .30, ks)); L1.lerp(V(60, 40, -260), lerp(0, .16, ks)); } // and all of it at once
    if (lx || ly) { const v = L1.clone().sub(P1), a = Math.atan2(v.x, v.z) + lx, h = hyp(v.x, v.z), d = v.length(), y1 = Math.atan2(v.y, h) + ly; L1.set(P1.x + Math.sin(a) * Math.cos(y1) * d, P1.y + Math.sin(y1) * d, P1.z + Math.cos(a) * Math.cos(y1) * d); }
    P1.y = Math.max(P1.y, g.water.lv(P1.x, P1.z) + 1.3, g.phys.height(P1.x, P1.z) + 2.6); p.copy(P1); l.copy(L1);
  };
  const lines = [[.045, 'Juniper', 'Tansy. Look behind us.', 'wow'], [.10, 'Tansy', 'It’s let them go. It’s let every single one of them go!', 'joy'], [.17, 'Tansy', 'MORROW! Look, she’s flying too!', 'joy'], [.219, 'Juniper', 'That’s the river you came down. In the dark. For me.', 'tender'], [near(12), 'Juniper', 'There’s the pond, and Gran’s kitchen window.', 'tender'], [near(14), 'Juniper', 'That’s everywhere we’ve ever been.', 'tender'], [near(17), 'Tansy', 'It looks so little from up here.', 'calm'], [near(18) + .03, 'Juniper', 'It doesn’t feel little.', 'happy']];
  const talk = g.each(() => { if (g.quiet) return; if (li < lines.length && t >= lines[li][0]) { const l = lines[li++]; g.say(l[1], l[2], l[3]); const id = g.sayId; g.later(2.6 + l[2].length * .05, () => { if (g.sayId === id) g.hush(); }); } if (t > K[7]) once('big', () => { g.audio.s('big'); g.audio.level(1.3); pl.p.setFace('joy'); juni.p.setFace('joy'); }); });
  await g.scene_(async () => { pl.held = true; g.audio.play('lanterns'); g.audio.level(1.15); g.fade(0, 1.6); g.camFn(cam, 1e4, 52, 54); await g.until(() => g.skipping || t >= uL - .012);
    // Hold over the unlit valley, however long the player takes to read.
    g.quiet = true; mulT = 0; orbT = 1;
    await g.say('Tansy', 'Juni… it’s still grey.', 'worry');
    await g.wait(.6);
    await g.say('Juniper', 'I know. I can see it too.', 'soft');
    await g.wait(.7);
  }, 'lanterns');
  // Morrow has passed out of shot. Seeking straight to the lake must
  // also skip the earlier launch, wake and beacon burst.
  done.m1 = done.bc = 1;
  nw.off(); g.ferry.root.visible = false; U.uHead.value.w = 0;
  gran.p.root.visible = false;
  if (!done.y) { mul = .035; orb = 1; b.setBeacon(1); b.beamAuto = b.beam2.visible = true; }
  // In the middle of the lake, in the middle of everything, it all goes quiet ---------------------------------------------------------------------
  if (t < uL - .012) t = uL - .012; g.quiet = true; mount(); mulT = .035; orbT = 1; const hT = V(), hJ = V(), face = () => { pl.p.J.head.getWorldPosition(hT); juni.p.J.head.getWorldPosition(hJ); return hT.clone().lerp(hJ, .34); }, gz = V(), gj = V(); let look = 0; const last = new THREE.Group(), g1 = glowSprite('#ffc05e', 1.0, .6), g2 = glowSprite('#fff6d8', .28, 1); last.add(g1, g2); last.visible = false; g.add(last); const palm = V(); let freeT = -1; const hold = g.each(dt => { face(); if (freeT < 0) { if (look) gz.copy(last.position); else gz.copy(hT).addScaledVector(at0.F, 9).addScaledVector(at0.R, 3).add(V(0, 1.4, 0)); gj.copy(hT); } else { gz.copy(last.position); gj.copy(last.position); } if (freeT <= 0) { pl.p.J.handR.getWorldPosition(palm); last.position.copy(palm).y += .13; }
    if (freeT >= 0) { freeT += dt; last.position.y += dt * lerp(.5, 3.2, smooth(0, 6, freeT)); last.position.x += Math.sin(freeT * 1.3) * dt * .5; const s = 1 + freeT * .12; g1.scale.setScalar(1.0 * s); if (Math.random() < dt * 24) g.fx.add(last.position, V((Math.random() - .5) * .5, -.3, (Math.random() - .5) * .5), 1.8, .06, [2, 1.4, .5, 1], 0, .2); if (freeT > 16) { last.visible = false; g.off(hold); } } g1.material.opacity = .52 + .08 * Math.sin(g.t * 3); });
  await g.scene_(async () => { mount(); pl.p.gaze = gz; juni.p.gaze = gj; const R = () => at0.R, F = () => at0.F; g.audio.level(.62, 3); pl.p.setFace('wow'); juni.p.setFace('wow');
    { const a0 = o.yaw; let q = 0; g.camFn((p, l, e, tt) => { q = tt; const a = a0 + lerp(2.6, 1.75, ease.io(clamp(q / 9))), r = lerp(21, 11.5, ease.io(clamp(q / 9))); p.copy(o.pos).add(V(Math.sin(a) * r, lerp(-4.5, 1.6, ease.io(clamp(q / 9))), Math.cos(a) * r)); l.copy(o.pos).add(V(0, lerp(7, 3.4, ease.io(clamp(q / 9))), 0)); }, 60, 58, 46); } await g.wait(7.5);
    const two = (d, f0, f1, on, k = 0) => { const h = V(); g.camFn((p, l, e, tt) => { p.copy(face()).addScaledVector(F(), d - tt * .02).addScaledVector(R(), 1.35).add(V(0, .12, 0)); l.copy(face()).add(V(0, -.10, 0)); if (on) l.lerp(on.p.J.head.getWorldPosition(h), k); }, 60, f0, f1); }; two(3.7, 35, 31, juni, .3); await g.wait(.6); await g.say('Tansy', 'Is it back? The feeling?', 'worry'); await g.wait(1.0); await g.say('Juniper', 'A bit.', 'soft'); await g.wait(.9); two(3.6, 23, 21, juni, .92); await g.wait(.5); await g.say('Juniper', 'Some days it will be, I think. And some days it won’t.', 'tender'); await g.wait(1.0); two(3.5, 24, 22, pl, .85); await g.wait(.5); await g.say('Tansy', 'Then I’ll sit with you on the other ones.', 'tender'); await g.wait(.5); two(3.6, 31, 28, juni, .35); juni.p.setFace('cry'); await g.wait(1.0); juni.p.setFace('soft'); pl.st = { ...pl.st, lean: .5 }; await g.wait(1.6); pl.p.play('pocket', { any: true }); await g.wait(1.6); pl.p.stop(); last.visible = true; look = 1; pl.p.setFace('wow'); g.audio.s('seed'); pl.p.reach('R', () => pl.p.J.chest.getWorldPosition(V()).addScaledVector(fwd(o.yaw), .50).add(V(0, -.04, 0)), { rate: 5 }); g.audio.s('tune', { v: .6, n: 2 }); await g.wait(1.4); await g.say('Tansy', 'Oh! It’s come back. I was keeping this one for you.', 'tender'); await g.wait(.6); await g.say('Juniper', 'To fix me?', 'soft'); await g.wait(1.0); await g.say('Tansy', '…Yes.', 'low'); juni.p.setFace('happy'); await g.wait(1.5); pl.p.setFace('tender');
  }, 'feeling');
  mount(); last.visible = true; pl.p.reach('R', () => pl.p.J.chest.getWorldPosition(V()).addScaledVector(fwd(o.yaw), .50).add(V(0, .04, 0)), { rate: 4 }); pl.held = false; { const q = V(); g.cam.shot = { fn: (p, l) => { q.copy(face()); p.copy(q).addScaledVector(at0.F, 3.3).addScaledVector(at0.R, 1.0).add(V(0, .16, 0)); l.copy(q).add(V(0, -.10, 0)); }, t: 0, dur: 0, ease: ease.lin, f0: 40, f1: 40 }; } g.goal('The last light', '', null, 'You don’t have to hold on to it any more'); { let ok = false; const it = g.use('Let it go', () => o.pos, () => { ok = true; }, 1e3, { mode: 'fly', ry: 1e3 }); await g.until(() => ok || g.input.h?.act || g.input.h?.jump || g.input.h?.click); it.off(); } g.ui.prompt(); pl.held = true;
  await g.scene_(async () => { mount(); pl.p.setFace('tender'); juni.p.setFace('tender');
    if (!done.y) t = uL + .005;
    const up = pl.p.J.chest; g.audio.s('seed'); g.audio.s('tune', { v: .9 }); freeT = 0; pl.p.reach('R', () => up.getWorldPosition(V()).addScaledVector(fwd(o.yaw), .34).add(V(0, .95, 0)), { rate: 2.4, overCape: true }); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 9)); p.copy(face()).addScaledVector(at0.F, lerp(3.1, 9.5, e)).addScaledVector(at0.R, lerp(1.1, 6, e)).add(V(0, lerp(.5, -3.0, e), 0)); const u = last.position.y - hT.y; l.copy(face()); l.y += Math.min(u * .5, lerp(.2, 2.7, e)); }, 60, 40, 62); await g.wait(2.8); pl.p.setFace('joy'); await g.say('Tansy', 'Go on, then. Go on home.', 'joy'); g.audio.level(1.2, 2.5); await g.wait(2.6); pl.p.letGo(); g.audio.s('big');
    // Up, and up ---------------------------------------------------------------------------------------------------------------------------------
    pl.p.gaze = juni.p.gaze = null; orbT = 0; mulT = 1; g.quiet = false; t = Math.max(t, uL + .005); while (li < lines.length && lines[li][0] < t) li++; g.camFn(cam, 1e4, 54, 56); await g.until(() => g.skipping || t >= .972); if (g.skipping) t = Math.max(t, .972); mulT = .10; g.quiet = true; g.hush();
    // And away ------------------------------------------------------------------------------------------------------------------------------------
    { const c0 = o.pos.clone(), F = at0.F.clone(), R = at0.R.clone(), a0 = c0.clone().addScaledVector(F, -13).addScaledVector(R, -4.6).add(V(0, 5.4, 0)); outT = 1; void a0; g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 9)); p.copy(o.pos).addScaledVector(F, lerp(-19, -10.5, e)).addScaledVector(R, lerp(-7, -3.4, e)).add(V(0, lerp(7.5, 4.9, e), 0)); l.copy(o.pos).addScaledVector(F, 60).add(V(0, lerp(9, -1, e), 0)); }, 60, 52, 44); g.audio.level(.7, 3); await g.wait(2.6); pl.p.setFace('sad'); juni.p.setFace('tender');
      let fr = 0; const fa = g.each(dt => { fr += dt * 1.25; far.to(fr); }); g.later(.4, () => g.oskV('low', { v: .9, up: 1.15 })); await g.lines([['Juniper', 'It’s leaving.', 'sad'], ['Tansy', 'It’s going home.', 'tender'], ['Tansy', 'That’s different.', 'tender']]); g.oskV('hm', { v: .8 }); await g.wait(1.0);
      g.camFn((p, l, k, tt) => { p.copy(face()).addScaledVector(at0.F, 3.6).addScaledVector(at0.R, -1.4 + tt * .04).add(V(0, .12, 0)); l.copy(face()).add(V(0, -.05, 0)); }, 60, 40, 36); g.audio.level(.5, 2); pl.p.gaze = juni.p.gaze = V(c0.x + F.x * 400, c0.y - 20, c0.z + F.z * 400); await g.wait(1.3); /* nothing to say. She only puts her hand up, until it is too small to see */
      let wv = 0;
      const hw = g.each(dt => { wv += dt; });
      const sw = delay => Math.sin((wv - delay) * 3.1) * smooth(.5, 1.3, wv) * smooth(5.6, 4.2, wv);
      // Bend at the elbow and let the fingers trail the small wrist arc.
      const wrist = V(), normal = V(), fingers = V();
      pl.p.reach('R', () => {
        const w = sw(0);
        pl.p.J.armR.getWorldPosition(wrist).addScaledVector(at0.R, .135 + w * .033).addScaledVector(at0.F, .122);
        wrist.y += .184 - .012 * w * w;
        return wrist;
      }, { rate: 2.6, back: 3.7, overCape: true, n: () => normal.copy(at0.F).negate(),
        f: () => fingers.set(0, 1, 0).addScaledVector(at0.R, sw(.09) * .32) });
      await g.wait(4.6); pl.p.setFace('joy'); juni.p.setFace('joy'); await g.wait(1.2); pl.p.letGo(); await g.wait(1.8); g.off(hw);
      // The first line of morning
      const ps = c0.clone().addScaledVector(F, -9).addScaledVector(R, 2.4).add(V(0, 4.4, 0)); void ps; g.audio.level(1.25, 3); g.sky.to('sunrise', 12); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 11)); p.copy(o.pos).addScaledVector(F, lerp(-8, -30, e)).addScaledVector(R, lerp(2.4, 7, e)).add(V(0, lerp(4.2, 10, e), 0)); l.copy(o.pos).addScaledVector(F, 60).add(V(0, lerp(0, -4, e), 0)); }, 60, 46, 56); const dm = g.each(dt => { rise.op.value = damp(rise.op.value, .35, .22, dt); }); await g.wait(9.5); await g.fade(1, 2.2); g.off(fa); g.off(dm); }
  }, 'farewell');
  U.uClear.value = 1; g.hush(); g.quiet = false; pl.p.gaze = juni.p.gaze = null; pl.p.letGo(); g.off(fly); g.off(talk); g.off(hold); nw.off(); g.ferry.root.visible = false; for (const s of [...glow, riv.m, court.m, rise, far, last]) s.visible = false; b.noBeam = false; g.nearSea(); M.visible = false; U.uLamp.value.set(0, -999, 0, 0); U.uGlow.value.w = 0; g.flock && (g.flock.off = true); g.audio.ambient('fly', 0); g.audio.level(1); g.jRide = false; g.oskScript = false;
}

// Gran lifts the hands into her own. Both actors follow the same contact
// plane, with the fingers pointing past one another rather than end to end.
export function holdHands(pl, gran, forward) {
  const right = V(forward.z, 0, -forward.x), pair = [];
  for (const sign of [-1, 1]) {
    const centre = V(), normal = V(), fingers = V();
    const back = V(), along = V(), top = V(), base = V();
    pair.push({ centre, normal, fingers, back, along, top, base, sign });
    pl.p.reach(sign > 0 ? 'R' : 'L', () => top, {
      n: normal, f: fingers, curl: .02, rate: 7, back: 11, pc: .031, up: -.92
    });
    gran.p.reach(sign > 0 ? 'L' : 'R', () => base, {
      n: back, f: along, curl: .03, rate: 7, back: 11, pc: .032, up: -.96
    });
  }
  // Delay one wrist very slightly. The second lift belongs to "it counts"
  // and starts on the line, even when the player has paused to read.
  const pose = (time, accent, release = 0) => {
    for (const { centre, normal, fingers, back, along, top, base, sign } of pair) {
      const t = time - .054 * sign;
      const lift = smooth(.12, .92, t), settle = smooth(.85, 1.62, t);
      const squeeze = smooth(0, .53, accent) * smooth(1.72, .53, accent);
      // Gran is still coming down to her knees at the start. Let
      // each wrist travel on its own side until hers are below Tansy's.
      const approach = smooth(.56, .19, time) + smooth(.09, .33, release);
      const open = smooth(.78, .37, time) + smooth(0, .19, release);
      const roll = .11 * lift + .08 * squeeze;
      centre.copy(pl.pos).addScaledVector(forward, -.268 + .012 * lift - .014 * squeeze)
        .addScaledVector(right, sign * (.113 - .016 * lift - .008 * squeeze));
      centre.y += .64 + .047 * lift - .026 * settle + .030 * squeeze + .004 * Math.sin(1.6 * t);
      normal.copy(right).multiplyScalar(sign * roll).setY(1).normalize();
      back.copy(normal).negate();
      along.copy(forward);
      fingers.copy(forward).negate();
      top.copy(centre).addScaledVector(forward, .009 + .078 * approach).addScaledVector(normal, .008 + .046 * open);
      base.copy(centre).addScaledVector(forward, -.009 - .084 * approach).addScaledVector(normal, -.008 - .014 * open);
    }
  };
  pose(0, 0);
  return pose;
}

// Morning ----------------------------------------------------------------------------------------------------------------------------------------------
export async function homeAgain(g) {
  const { pl, juni, gran, osk, b } = g, [x, z, y] = PLACES.head, at = (dx, dz) => g.at(x + dx, z + dz), gr = at(-4, 13), op = at(7, 13); g.stg.apply(g.stg.constructor.full); g.sky.set('sunrise'); b.setBeacon(1); g.audio.play('lull'); g.jRide = false; pl.setMode('foot'); g.killY = -20; g.putOsk(op.x, op.y, op.z, .6, 'rest'); osk.wake = 1; osk.mood = 'happy'; osk.happy = 3; void y;
  await g.scene_(async () => { pl.p.root.visible = true; pl.held = juni.held = false; pl.st = {}; juni.st = {}; pl.put(gr.x + 1.1, null, gr.z, .3); juni.goal = null; juni.auto = null; juni.p.root.visible = gran.p.root.visible = true; juni.put(gr.x - 1.1, null, gr.z, -.3); gran.put(gr.x, null, gr.z - .35, Math.PI); gran.yaw = gran.yawT = Math.PI; pl.yawT = Math.PI - .3; juni.yawT = Math.PI + .3; pl.pose = juni.pose = gran.pose = 'idle'; g.fade(0, 1.6); g.shot(V(gr.x - 1, gr.y + 2.2, gr.z + 5.6), V(gr.x, gr.y + 1.2, gr.z), V(gr.x - .6, gr.y + 1.7, gr.z + 4.4), V(gr.x, gr.y + 1.1, gr.z), 8); await g.wait(1.2); await g.lines([['Gran', 'Every last one of them, home safe. Even that one.', 'tender']]); await g.wait(1.1);
    // Take the outside of the group both ways. The old straight line to
    // Osk ran through Tansy, then snapped Juniper back for her close-up.
    const path = [at(-4.86, 11.76), at(-2.44, 11.76), at(-.42, 12.66)];
    const walk = () => {
      const goal = juni.goal;
      if (goal && path.length && goal.t.distanceTo(juni.pos) < .57) goal.t.copy(path.shift());
    };
    const guide = g.each(walk);
    juni.to(path.shift(), 1.64);
    pl.p.gaze = () => juni.p.J.head.getWorldPosition(V()); pl.p.setFace('worry'); await g.wait(1.5); pl.p.gaze = null; await g.say('Tansy', 'Is Juni better now?', 'worry'); await g.wait(.5);
    // Down to where she is
    {
      gran.yaw = gran.yawT = yawTo(gran.pos, pl.pos);
      const n = fwd(gran.yaw), s = V(-n.z, 0, n.x), sg = s.z > 0 ? 1 : -1;
      pl.held = gran.held = true;
      gran.pos.copy(pl.pos).addScaledVector(n, -.60);
      pl.yaw = pl.yawT = gran.yaw + Math.PI;
      gran.pose = 'kneel';
      const t0 = pl.pos.clone().add(V(0, .8, 0)), move = holdHands(pl, gran, n);
      let t = 0, squeezeAt = Infinity, releaseAt = Infinity;
      const hands = g.each(dt => { t += dt; move(t, t - squeezeAt, t - releaseAt); });
      const young = V(), old = V();
      gran.p.gaze = () => pl.p.J.head.getWorldPosition(young);
      pl.p.gaze = () => gran.p.J.head.getWorldPosition(old);
      g.shot(t0.clone().addScaledVector(s, 2.05 * sg).addScaledVector(n, -1.15).add(V(0, .34, 0)), t0.clone().addScaledVector(n, -.24), t0.clone().addScaledVector(s, 1.65 * sg).addScaledVector(n, -1.0).add(V(0, .24, 0)), t0.clone().addScaledVector(n, -.22), 15, ease.io, 42, 37); await g.wait(1.0); await g.say('Gran', 'She’s had a good night, my love.', 'tender');
      path.length = 0;
      path.push(at(-2.36, 11.76), at(-5.25, 11.76), at(-5.5, 13.3));
      const back = juni.to(path.shift(), 1.6);
      await g.wait(.8); await g.say('Gran', 'It isn’t the same thing.', 'soft'); await g.wait(1.6); g.shot(t0.clone().addScaledVector(s, 1.75 * sg).addScaledVector(n, .42).add(V(0, .24, 0)), t0.clone().addScaledVector(n, -.40), t0.clone().addScaledVector(s, 1.5 * sg).addScaledVector(n, .36).add(V(0, .2, 0)), t0.clone().addScaledVector(n, -.40), 9, ease.io, 38, 34); squeezeAt = t; await g.say('Gran', 'But it COUNTS.', 'happy'); pl.p.setFace('tender'); g.audio.s('big'); await g.wait(2.6);
      // She comes to a stop beside them before the close-up.
      await back;
      g.off(guide);
      juni.yawT = Math.PI + .2; const j0 = juni.pos.clone().add(V(0, 1.14, 0)); g.shot(j0.clone().add(V(.5, .10, 1.9)), j0, j0.clone().add(V(.36, .06, 1.5)), j0, 7, ease.io, 38, 34); juni.p.setFace('calm'); await g.wait(1.4); juni.p.setFace('wow'); await g.wait(.9); await g.say('Juniper', 'I’m hungry.', 'wow');
      // Unlace their fingers during Juniper's close-up. Finish lowering
      // both arms before the wide cut changes their world positions.
      releaseAt = t;
      await g.wait(.34);
      g.off(hands); pl.p.gaze = null; pl.p.letGo(); gran.p.letGo();
      await g.wait(.56);
      gran.pose = pl.pose = 'idle'; pl.held = gran.held = false; gran.put(gr.x, null, gr.z - .35, Math.PI); pl.put(gr.x + 1.0, null, gr.z, Math.PI - .3); gran.yawT = Math.PI; pl.yawT = Math.PI - .3; gran.p.gaze = juni.p.J.head.getWorldPosition(V());
      g.shot(V(gr.x - .6, gr.y + 1.7, gr.z + 4.4), V(gr.x - .2, gr.y + 1.05, gr.z), V(gr.x - .4, gr.y + 1.5, gr.z + 3.7), V(gr.x - .2, gr.y + 1.05, gr.z), 12, ease.io, 44, 40); g.audio.play('dawn'); gran.p.setFace('wow'); await g.wait(.8); await g.say('Gran', 'Well, now.', 'tender'); await g.wait(.5); await g.say('Gran', 'Isn’t that a lovely thing to HEAR.', 'joy'); juni.p.setFace('happy'); pl.p.setFace('joy'); pl.p.play('hop', { any: true }); await g.say('Tansy', 'TWO breakfasts!', 'joy'); osk.mood = 'happy'; osk.happy = 3; await g.wait(.6); await g.say('Osk', 'HRRRRM!'); await g.wait(1.6); gran.p.gaze = null; }
    await g.fade(1, 1.1); }, 'home-again');
}
