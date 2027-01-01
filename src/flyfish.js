// Flying fish. They keep company with Morrow: a shoal on either side of her, bursting out of the water in long ripples that run from the front to the back,
// opening four clear wings each, and going over the tops of the waves as if it were easy
import * as THREE from 'three';
import { toon, U } from './gfx.js';
import { V, TAU, clamp, lerp, smooth, damp, angDiff } from './util.js';
import { fishGeo, join, SWIM } from './fish.js';
import { Crowns } from './wade.js';
const R = Math.random, rr = (a, b) => a + (b - a) * R(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), P1 = V(), S1 = V();
// Up quickly, a long flat glide, and a short drop back in
const rise = u => Math.sin(Math.PI * Math.pow(u, .60)) * (1 - .18 * Math.sin(u * TAU)), E = .01;
export class Shoal {
  constructor(g, n = 170) {
    this.g = g; this.n = n; this.on = false; this.lift = 0; this.snd = 0; this.t = 0; this.cr = new Crowns(g, 54, .55);
    const geo = join(fishGeo({ nz: 20, na: 12, wing: [.60, .13], dorsal: .05, tail: [.13, .27, .13], eye: .021, prof: [[0, .010, .008, .010], [.02, .026, .022, .024], [.07, .040, .036, .036], [.16, .054, .052, .054], [.30, .060, .060, .064], [.44, .054, .056, .060], [.58, .042, .044, .046], [.70, .028, .032, .032], [.80, .016, .024, .022], [.86, .009, .024, .024]] }));
    const m = this.m = new THREE.InstancedMesh(geo, toon({ key: 'flyfish', side: THREE.DoubleSide, rim: .5, back: .45, vhead: 'attribute vec4 aF;varying vec4 vF;varying vec3 vP;varying vec2 vQ;varying float vI;' + SWIM, vnormal: 'float fi=float(gl_InstanceID); vec3 sn=objectNormal,sq=swim(position,sn,aF,uTime*19.+fi*1.7,.10,sin(uTime*1.3+fi)*.16,uTime*2.); if(aF.w!=0.&&aF.x>.5&&aF.x<1.5) sq.y+=aF.z*(.07+.026*sin(uTime*31.+fi*2.1-aF.z*1.2)); objectNormal=sn; vF=aF; vP=position; vQ=uv; vI=fi;', vert: 'transformed=sq;', fhead: 'varying vec4 vF;varying vec3 vP;varying vec2 vQ;varying float vI;',
      frag: `{ float tp=smoothstep(-.026,.036,vP.y),hu=fract(vI*.37); vec3 bk=mix(vec3(.05,.20,.52),vec3(.04,.40,.50),hu),be=mix(vec3(.92,.95,1.),vec3(1.,.90,.86),hu*.6); vec3 c=mix(be,bk,tp); if(vF.x<.5){ float band=smoothstep(.016,.004,abs(vP.y-.010)); c=mix(c,vec3(.72,.95,1.),band*.65); vec2 q=vec2(vF.y*52.,vQ.x*22.); q.y+=.5*mod(floor(q.x),2.); vec2 f=fract(q)-vec2(0.,.5); float e=length(f*vec2(.9,1.15)),ok=smoothstep(.9,.3,length(fwidth(q)))*smoothstep(.15,.19,vF.y); c*=mix(1.,.78+.38*smoothstep(.62,.38,e),ok); }
        else if(vF.x<1.5){ float ry=.5+.5*sin(vQ.x*(vF.w!=0.?52.:60.)),o=vQ.y; c=mix(vec3(.06,.26,.58),mix(vec3(.16,.60,.86),mix(vec3(1.,.56,.42),vec3(.82,.46,.86),hu),smoothstep(.50,1.,o)),smoothstep(0.,.5,o)); c=mix(c,vec3(.03,.16,.42),ry*(.58-.30*o)); float sp=smoothstep(.30,.20,length(vec2(fract(vQ.x*4.)-.5,(o-.60)*2.2))); c=mix(c,vec3(1.),sp*step(.5,abs(vF.w))*.55); if(o>.91+.07*sin(vQ.x*52.)) discard; } else c=mix(vec3(.01,.02,.05),vec3(1.,.96,.84),smoothstep(.0095,.0135,length(vec2(vP.y-.014,vP.z+.315)))); diffuseColor.rgb=c; }`,
      post: '{ if(vF.x>.5&&vF.x<1.5) outgoingLight=outgoingLight*.80+diffuseColor.rgb*.10*vQ.y; else outgoingLight+=vec3(1.,.95,.86)*.10*smoothstep(.018,.0,abs(vP.y-.010)); }' }), n);
    m.frustumCulled = false; m.castShadow = false; m.visible = false; g.scene.add(m);
    this.F = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, q = R(); return { i, s, o: s * (1.7 + 12 * Math.pow(R(), 1.35)), a: lerp(11, -13, q), w: 0, u: 1, d: 1, L: V(), p: V(), k: rr(.95, 1.55), yw: 0, v: 12, h: 1, up: false, r0: R(), drip: 0 }; });
    for (let i = 0; i < n; i++) m.setMatrixAt(i, M4.makeScale(0, 0, 0));
  }
  // who: gives where they are all going, as { x, z, yaw, sp }
  start(who) { this.who = who; this.on = true; this.t = 0; this.m.visible = true; for (const q of this.F) { q.u = 1; q.w = .2 + q.r0 * .7 + (11 - q.a) * .055; } }
  stop() { this.on = false; }
  // Everybody at once. near: only those within so many metres; h: how high
  burst(near = 9, h = 2.6, wait = .25) { for (const q of this.F) if (q.u >= 1 && Math.abs(q.o) < near) { q.w = Math.min(q.w, R() * wait); q.hx = h * rr(.6, 1.15); } }
  // Some of them go right up to where the grown-up things are: p() is who they want a look at
  visit(p, n = 34, h = 7) { this.at = p; let k = 0; for (const q of this.F) if (q.u >= 1 && k < n) { k++; q.w = Math.min(q.w, R() * 1.1); q.go = h * rr(.82, 1.22); } }
  out(q) {
    const W = this.who(), g = this.g, c = Math.cos(W.yaw), s = Math.sin(W.yaw); let o = q.o + rr(-.6, .6), a = q.a + rr(-1.5, 1.5); q.up = !!q.go; if (q.go) { o = q.s * rr(5.4, 11); a = rr(-9, 3); const p = this.at(); q.L.set(p.x - s * a + c * o, 0, p.z - c * a - s * o); } else q.L.set(W.x - s * a + c * o, 0, W.z - c * a - s * o); // forward is (-sin,-cos), right is (cos,-sin)
    q.yw = W.yaw - q.s * rr(-.02, .15); q.v = Math.max(9, W.sp) * rr(.96, 1.16); q.h = q.go || q.hx || rr(.55, 1.9) * (1 + this.lift); q.d = q.up ? rr(2.5, 3.2) : rr(1.35, 2.0) + Math.min(1.1, q.h * .22); q.go = q.hx = 0; q.u = 0; q.drip = .5; this.wet(q.L, q, 1);
  }
  wet(p, q, out) { const g = this.g, y = g.water.lv(p.x, p.z); this.cr.add(p.x, y - .02, p.z, rr(.20, .32) * q.k, (out ? rr(.26, .46) : rr(.18, .34)) * q.k, rr(.34, .5)); if (R() < .22) g.fx.ring(V(p.x, y, p.z), rr(1.0, 1.9), 1.5); this.snd++; const f = q.v * .55; for (let i = 0; i < 5; i++) this.drop(p.x, y + .1, p.z, V(-Math.sin(q.yw) * f + rr(-1, 1), rr(1.4, 3.4), -Math.cos(q.yw) * f + rr(-1, 1)), rr(.04, .085), rr(.4, .7)); }
  drop(x, y, z, v, s, l) { const a = U.uAmb.value, c = U.uSunCol.value; this.g.fx.add(V(x, y, z), v, l, s, [Math.min(1.25, a.r * .8 + c.r * .45 + .12), Math.min(1.2, a.g * .8 + c.g * .45 + .14), Math.min(1.2, a.b * .8 + c.b * .45 + .18), .95], -10, .3); }
  update(dt) {
    if (!this.m.visible) return; const g = this.g, m = this.m, W = this.who(); this.t += dt; this.cr.update(dt); this.snd = 0; let live = 0;
    for (const q of this.F) {
      if (q.u >= 1) { if (!this.on) { m.setMatrixAt(q.i, M4.makeScale(0, 0, 0)); continue; } if ((q.w -= dt) > 0) { m.setMatrixAt(q.i, M4.makeScale(0, 0, 0)); continue; } this.out(q); }
      live++; q.u += dt / q.d; const u = Math.min(1, q.u); // wherever Morrow turns, they turn
      q.yw += clamp(angDiff(q.yw, W.yaw - q.s * .05), -1, 1) * Math.min(1, dt * 1.6); q.v = damp(q.v, Math.max(8, W.sp) * 1.04, .8, dt); q.L.x -= Math.sin(q.yw) * q.v * dt; q.L.z -= Math.cos(q.yw) * q.v * dt;
      const y = rise(u) * q.h, dy = (rise(Math.min(1, u + E)) - rise(Math.max(0, u - E))) * q.h / (2 * E * q.d), lv = g.water.lv(q.L.x, q.L.z); q.p.set(q.L.x, lv - .16 + y, q.L.z); if ((q.drip -= dt) > 0 && R() < dt * 20) this.drop(q.p.x, q.p.y - .05, q.p.z, V(-Math.sin(q.yw) * q.v * .6, -.2, -Math.cos(q.yw) * q.v * .6), rr(.025, .05), .5);
      const far = P1.copy(q.p).sub(g.gfx.cam.position).length(), k = q.k * smooth(0, .05, u) * smooth(1, .96, u) * smooth(1.3, 3.2, far); M4.compose(q.p, Q1.setFromEuler(E1.set(Math.atan2(dy, q.v) * 1.15, q.yw + Math.sin(this.t * 2.2 + q.i) * .05, Math.sin(this.t * 1.7 + q.i * 2.1) * .20 + q.s * .07, 'YXZ')), S1.setScalar(k)); m.setMatrixAt(q.i, M4);
      if (q.u >= 1) { this.wet(q.L, q, 0); q.w = 1.0 + q.r0 * .5 + R() * .35 + (11 - q.a) * .012; }
    }
    m.instanceMatrix.needsUpdate = true; if (this.snd && (this.sT = (this.sT || 0) - dt) < 0) { this.sT = .11; g.audio.s('splash', { v: Math.min(.22, .07 + this.snd * .03) }); } else this.sT = (this.sT || 0) - dt; if (!live && !this.on && this.t > 1) { m.visible = false; }
  }
  dispose() { this.on = false; this.g.scene.remove(this.m, this.cr.m); this.m.geometry.dispose(); this.cr.m.geometry.dispose(); }
}
