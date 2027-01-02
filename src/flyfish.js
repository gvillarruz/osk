// Flying fish. They keep company with Morrow: a shoal on either side of her, bursting out of the water in long ripples that run from the front to the back,
// opening four clear wings each, and going over the tops of the waves as if it were easy
import * as THREE from 'three';
import { toon, U } from './gfx.js';
import { V, TAU, clamp, lerp, smooth, damp, angDiff, rng } from './util.js';
import { fishGeo, join, SWIM } from './fish.js';
import { Crowns } from './wade.js';
const M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), S1 = V();
// Stagger the first wave along the route, so the fish and tracking shot
// stay together through a change of speed. [start, run, ahead, side, height, size]
const fan = [
  [7, 56, 1.4, -7, 2.84, 2.08], [11, 44, 3.6, -5, 1.94, 1.53],
  [14, 53, -.9, -5.5, 2.85, 1.48], [19, 49, 1, -3.6, 1.65, 1.32],
  [8, 44, -3, -4, 1.8, 1.43], [24, 47, 5.7, -4.7, 2.4, 1.27]
];
const rise = u => 4 * u * (1 - u) * (1.17 - .34 * u);
const vary = 'varying vec4 vF; varying vec3 vP; varying vec2 vQ; varying float vI;';
function scales() {
  return toon({ key: 'flyfish', side: THREE.DoubleSide, rim: .38, back: .38,
    vhead: 'attribute vec4 aF; attribute float aGlide;' + vary + SWIM,
    vnormal: `
      float fi=float(gl_InstanceID);
      float spread=smoothstep(.015,.21,aGlide)*(1.-smoothstep(.74,.99,aGlide));
      vec3 sn=objectNormal, base=position;
      if(aF.w!=0. && aF.x>.5 && aF.x<1.5){
        float span=max(0.,abs(base.x)-.052);
        // Sweep the fins aft at the waterline. Air fills the curved leading edge first.
        base.x-=aF.w*span*.88*(1.-spread);
        base.z+=span*.68*(1.-spread);
        base.y+=spread*(span*(.24+.05*sin(uTime*4.+fi-aF.z))+aF.z*(1.-aF.z)*.14);
        sn.x-=aF.w*sn.y*spread*.24;
      }
      vec3 sq=swim(base,sn,aF,uTime*15.+fi*1.7,mix(.11,.038,spread),sin(uTime*1.3+fi)*.12,uTime);
      objectNormal=sn; vF=aF; vP=position; vQ=uv; vI=fi;`,
    vert: 'transformed=sq;', fhead: vary,
    frag: `{
      float hu=fract(vI*.37);
      vec3 ink=vec3(.012,.068,.24), sea=mix(vec3(.015,.39,.53),vec3(.11,.18,.49),hu);
      vec3 gold=vec3(1.,.63,.22), pearl=vec3(.96,.97,1.);
      vec3 c;
      if(vF.x<.5){
        c=mix(pearl,sea,smoothstep(-.03,.018,vP.y));
        c=mix(c,ink,smoothstep(.022,.062,vP.y));
        vec2 q=vec2(vF.y*32.,vQ.x*17.);
        float detail=1.-smoothstep(.48,1.2,length(fwidth(q)));
        q.y+=.5*mod(floor(q.x),2.);
        float d=length((fract(q)-.5)*vec2(.9,1.13));
        c*=1.+detail*smoothstep(.14,.26,vF.y)*(.19-.36*smoothstep(.35,.49,d));
        float stripe=abs(vP.y-.007-.008*sin(vF.y*8.));
        c=mix(c,mix(vec3(.16,.95,1.),gold,smoothstep(.36,.8,vF.y)),1.-smoothstep(.003,.012,stripe));
      }else if(vF.x<1.5){
        float t=vQ.y, ray=vQ.x*8.+.35*t*t;
        float ridge=.5+.5*cos(ray*6.283185);
        float sharp=1.-smoothstep(.24,.73,fwidth(ray));
        float edge=t+.043*ridge*sharp;
        if(edge>1.02) discard;
        c=mix(ink,mix(vec3(.035,.61,.72),vec3(.36,.26,.79),hu),smoothstep(.0,.68,t));
        c=mix(c,mix(vec3(1.,.31,.18),vec3(.94,.48,.69),hu),smoothstep(.60,.97,t));
        c=mix(c,pearl,sharp*.48*smoothstep(.83,.99,ridge)*t);
        float fleck=length(vec2(fract(vQ.x*4.)-.5,(t-.68-.045*sin(vQ.x*5.))*2.8));
        c=mix(c,pearl,sharp*(1.-smoothstep(.105,.195,fleck)));
        c=mix(c,gold,smoothstep(.91,.98,edge));
      }else{
        vec2 eye=vec2(vP.z+.315,vP.y-.014);
        c=mix(vec3(.003,.01,.04),gold,smoothstep(.014,.019,length(eye)));
        c=mix(c,pearl,1.-smoothstep(.003,.006,length(eye-vec2(-.006,.008))));
      }
      diffuseColor.rgb=c;
    }`,
    post: `{
      float glint=pow(max(0.,sin(vF.y*6.-uTime*2.8+vI)),18.);
      if(vF.x>.5 && vF.x<1.5)
        outgoingLight=outgoingLight*.84+diffuseColor.rgb*(.12+.34*glint)*vQ.y;
      else if(vF.x<.5) outgoingLight+=vec3(.55,.89,1.)*glint*.23*(1.-smoothstep(.0,.025,abs(vP.y-.01)));
    }` });
}
export class Shoal {
  constructor(g, n = 132) {
    const R = this.rand = rng(730);
    this.range = (a, b) => lerp(a, b, R());
    const rr = this.range;
    this.g = g; this.n = n; this.on = false; this.lift = 0; this.snd = 0; this.t = 0; this.cr = new Crowns(g, 54, .55);
    const geo = join(fishGeo({ nz: 20, na: 12, wing: [.60, .13], dorsal: .05, tail: [.13, .27, .13], eye: .026, prof: [[0, .010, .008, .010], [.02, .026, .022, .024], [.07, .040, .036, .036], [.16, .060, .061, .062], [.30, .066, .070, .076], [.44, .054, .056, .060], [.58, .042, .044, .046], [.70, .028, .032, .032], [.80, .016, .024, .022], [.86, .009, .024, .024]] }));
    this.glide = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGlide', this.glide);
    const m = this.m = g.add(new THREE.InstancedMesh(geo, scales(), n));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = false; m.visible = this.cr.m.visible = false;
    g.scope.o.push(this.cr.m);
    // Chapter changes and review jumps can interrupt the flight at any point.
    for (const o of [m, this.cr.m]) o.geometry.addEventListener('dispose', () => {
      o.dispose?.();
      o.material.dispose();
    });
    this.F = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, q = R(); return { i, s, o: s * (3.3 + 11 * Math.pow(R(), 1.35)), a: lerp(11, -13, q), w: 0, u: 1, d: 1, L: V(), p: V(), k: rr(.95, 1.55), yw: 0, v: 12, h: 1, up: false, r0: R(), drip: 0 }; });
    for (let i = 0; i < n; i++) m.setMatrixAt(i, M4.makeScale(0, 0, 0));
  }
  // who: gives where they are all going, as { x, z, yaw, sp }
  start(who) { this.who = who; this.on = true; this.t = 0; this.m.visible = true; for (const q of this.F) { q.launched = q.landed = false; q.u = 1; q.w = .2 + q.r0 * .7 + (11 - q.a) * .055; } }
  stop(skip = false) { this.on = false; if (skip) this.m.visible = this.cr.m.visible = false; }
  // Everybody at once. near: only those within so many metres; h: how high
  burst(near = 9, h = 2.6, wait = .25) { const R = this.rand, rr = this.range; for (const q of this.F) if (q.u >= 1 && Math.abs(q.o) < near) { q.w = Math.min(q.w, R() * wait); q.hx = h * rr(.6, 1.15); } }
  // Some of them go right up to where the grown-up things are: p() is who they want a look at
  visit(p, n = 34, h = 7) { const R = this.rand, rr = this.range; this.at = p; let k = 0; for (const q of this.F) if (q.u >= 1 && k < n) { k++; q.w = Math.min(q.w, R() * 1.1); q.go = h * rr(.82, 1.22); } }
  out(q) {
    const W = this.who(), rr = this.range, c = Math.cos(W.yaw), s = Math.sin(W.yaw); let o = q.o + rr(-.6, .6), a = q.a + rr(-1.5, 1.5); q.up = !!q.go; if (q.go) { o = q.s * rr(7.5, 12); a = rr(-11, -2); const p = this.at(); q.L.set(p.x - s * a + c * o, 0, p.z - c * a - s * o); } else {
      q.L.set(W.x - s * a + c * o, 0, W.z - c * a - s * o); } // forward is (-sin,-cos), right is (cos,-sin)
    q.yw = W.yaw - q.s * (W.metres < 66 ? .01 : rr(-.02, .13)); q.v = Math.max(9, W.sp) * rr(.96, 1.16); q.h = q.go || q.hx || rr(.55, 1.9) * (1 + this.lift); q.d = q.up ? rr(2.5, 3.2) : rr(1.35, 2.0) + Math.min(1.1, q.h * .22); q.go = q.hx = 0; q.u = 0; q.drip = .5; this.wet(q.L, q, 1);
  }
  wet(p, q, out) { const R = this.rand, rr = this.range, g = this.g, y = g.water.lv(p.x, p.z); this.cr.add(p.x, y - .02, p.z, rr(.20, .32) * q.k, (out ? rr(.26, .46) : rr(.18, .34)) * q.k, rr(.34, .5)); if (R() < .22) g.fx.ring(V(p.x, y, p.z), rr(1.0, 1.9), 1.5); this.snd++; const f = q.v * .55; for (let i = 0; i < 5; i++) this.drop(p.x, y + .1, p.z, V(-Math.sin(q.yw) * f + rr(-1, 1), rr(1.4, 3.4), -Math.cos(q.yw) * f + rr(-1, 1)), rr(.04, .085), rr(.4, .7)); }
  drop(x, y, z, v, s, l) { const a = U.uAmb.value, c = U.uSunCol.value; this.g.fx.add(V(x, y, z), v, l, s, [Math.min(1.25, a.r * .8 + c.r * .45 + .12), Math.min(1.2, a.g * .8 + c.g * .45 + .14), Math.min(1.2, a.b * .8 + c.b * .45 + .18), .95], -10, .3); }
  lead(q, W) {
    const [start, run, ahead, side, h, size] = fan[q.i];
    const u = (W.metres - start) / run;
    if (u < 0 || q.landed) return false;
    const a = ahead + 1.35 * u, r = side - .53 * Math.sin(Math.PI * u);
    const c = Math.cos(W.yaw), s = Math.sin(W.yaw);
    q.L.set(W.x - s * a + c * r, 0, W.z - c * a - s * r);
    q.yw = W.yaw + .04 * Math.cos(Math.PI * u);
    q.k = size; q.h = h; q.v = W.sp; q.d = run / W.sp;
    if (!q.launched) { this.wet(q.L, q, 1); q.launched = true; q.drip = .48; }
    q.u = clamp(u); q.landed = u >= 1;
    return true;
  }
  update(dt) {
    const m = this.m;
    if (!m.visible) { if (this.cr.m.visible) this.cr.update(dt); return; }
    const g = this.g, W = this.who(), R = this.rand, rr = this.range;
    this.t += dt; this.cr.update(dt); this.snd = 0;
    let live = 0;
    for (const q of this.F) {
      const lead = q.i < fan.length && W.metres < 79;
      if (lead) {
        if (!this.lead(q, W)) { m.setMatrixAt(q.i, M4.makeScale(0, 0, 0)); continue; }
      } else {
        if (q.u >= 1) {
          // The closest wave belongs to the six leads. Let the larger
          // school stream out behind them as the camera pulls away.
          if (W.metres < 55 && (q.s < 0 || q.i % 4 !== 1)) {
            m.setMatrixAt(q.i, M4.makeScale(0, 0, 0));
            continue;
          }
          if (!this.on || (q.w -= dt) > 0) { m.setMatrixAt(q.i, M4.makeScale(0, 0, 0)); continue; }
          this.out(q);
        }
        q.u = Math.min(1, q.u + dt / q.d);
        const yaw = W.yaw - q.s * (W.metres < 66 ? .01 : .05);
        q.yw += angDiff(q.yw, yaw) * Math.min(1, dt * 1.6);
        q.v = damp(q.v, Math.max(8, W.sp) * 1.04, .8, dt);
        q.L.x -= Math.sin(q.yw) * q.v * dt; q.L.z -= Math.cos(q.yw) * q.v * dt;
      }
      live++;
      const u = q.u, dy = 4 * (1.17 - 3.02 * u + 1.02 * u * u) * q.h / q.d;
      this.glide.array[q.i] = u;
      q.p.set(q.L.x, g.water.lv(q.L.x, q.L.z) - .16 + rise(u) * q.h, q.L.z);
      if ((q.drip -= dt) > 0 && R() < dt * 16) this.drop(q.p.x, q.p.y - .05, q.p.z,
        V(-Math.sin(q.yw) * q.v * .6, -.2, -Math.cos(q.yw) * q.v * .6), rr(.025, .05), .5);
      const far = q.p.distanceTo(g.gfx.cam.position);
      const k = q.k * smooth(0, .023, u) * smooth(1, .969, u) * smooth(1.25, 2.85, far);
      const tilt = lead ? .14 + .46 * Math.sin(u * TAU - 1.15 + q.i) : q.s * (.10 + .26 * Math.sin(u * TAU));
      Q1.setFromEuler(E1.set(Math.atan2(dy, q.v), q.yw, tilt, 'YXZ'));
      m.setMatrixAt(q.i, M4.compose(q.p, Q1, S1.setScalar(k)));
      if (u >= 1) { this.wet(q.L, q, 0); q.w = 1 + q.r0 * .5 + R() * .35 + (11 - q.a) * .012; }
    }
    this.glide.needsUpdate = m.instanceMatrix.needsUpdate = true;
    this.sT = (this.sT || 0) - dt;
    if (this.snd && this.sT < 0) { this.sT = .11; g.audio.s('splash', { v: Math.min(.22, .07 + this.snd * .03) }); }
    if (!live && !this.on) m.visible = false;
  }
}
