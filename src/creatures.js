// Osk the leaf-scaled guardian, Morrow the Night Ferry, sprouts, moths, sky rays, birds.
import * as THREE from 'three';
import { toon, tex, paint, merge, mesh, place, tube, ball, cyl, box, glowSprite, outline, U, GLSL, Lamp } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth, rng, col, hyp } from './util.js';
import { lotus } from './flora.js';
const R = rng(23), rr = (a, b) => a + (b - a) * R();
import { leafGeo } from './osk.js';
import { buildCabin, backRing } from './cabin.js';
import { ink } from './people.js';
export { Osk } from './osk.js';
// Morrow, the Night Ferry -----------------------------------------------------
// How big she is. Everything about her is drawn at full size and then brought down to this
export const NK = .36;
// Morrow's eyes are lamps: a bulging lens cut in rings, dim amber glass when they are out, and a warm blaze when they are lit
const LAMPEYE = `
varying vec3 vHP;
uniform vec4 uE,uG;
uniform float uSide,uHl;
float lampMask;
vec3 lampCol(vec3 q) {
  vec2 p=vec2(atan(q.x,-q.z),asin(clamp(q.y,-1.,1.)));
  float aa=max(fwidth(p.x),fwidth(p.y))+.002;
  float t=clamp(p.x/.98,-1.,1.),a=sqrt(max(0.,1.-t*t)),op=uE.x;
  float cl=mix(-.16-.26*a,.34*a-.24,uE.y);
  float up=mix(cl,.86*pow(a,.75),op),lo=mix(cl,-.74*pow(a,.85)+uE.y*.34*a,op);
  float border=1.-smoothstep(.98-aa,.98+aa,abs(p.x));
  lampMask=border*smoothstep(.0,.10,op)*smoothstep(-aa,aa,min(up-p.y,p.y-lo));
  vec3 lid=mix(vec3(.02,.125,.17),vec3(.015,.052,.155),smoothstep(-.95,.9,p.y));
  lid+=vec3(.014,.045,.04)*(1.-smoothstep(.0,.14+aa,abs(lo-p.y-.10)))*a;
  float lash=1.-smoothstep(.035*a,.05*a+aa,abs(up-p.y));
  lid=mix(lid,vec3(.009,.018,.055),lash*border);
  if(lampMask<=0.)return lid;
  // The centre of each Fresnel lens follows the gaze. A dark amber
  // pupil is visible through the lamp even with the beams up.
  vec2 g=p-uG.xy*vec2(.22,.19)+vec2(uSide*(.075+.10*uG.w),.015);
  float d=length(g/vec2(1.,1.045)),pu=.32*uG.z;
  float ring=cos(d*44.)*(1.-smoothstep(.032,.092,aa));
  float fibre=sin(atan(g.y,g.x)*23.+d*3.)*(1.-smoothstep(.023,.085,aa));
  vec3 glass=mix(vec3(.99,.50,.095),vec3(.32,.10,.035),smoothstep(-.61,.55,g.y));
  glass*=1.+.14*ring+.15*fibre;
  vec3 fire=vec3(1.21,.67,.17)*(1.+.19*ring+.065*fibre);
  vec3 iris=mix(glass,fire,uHl);
  iris=mix(iris,vec3(.115,.045,.025),smoothstep(.55,.76,d)*(.89-.48*uHl));
  iris+=vec3(.52,.35,.14)*(1.-smoothstep(.01,.07+aa,abs(d-pu-.06)));
  vec3 pupil=mix(vec3(.014,.009,.026),vec3(.46,.115,.021),uHl);
  vec3 y=mix(pupil,iris,smoothstep(pu-aa,pu+aa,d));
  y*=.48+.52*smoothstep(.0,.24,up-p.y);
  vec2 reflection=mix(g,p,.56);
  y+=vec3(.08,.095,.14)*(1.-smoothstep(.0,.47,length((reflection-vec2(-.05,.42))*vec2(1.,1.8))));
  y=mix(y,vec3(1.85),1.-smoothstep(.156-aa,.156+aa,length((reflection-vec2(-.23,.29))*vec2(1.,.88))));
  y=mix(y,vec3(1.4),1.-smoothstep(.064-aa,.064+aa,length(reflection-vec2(.25,-.26))));
  return mix(lid,y,lampMask);
}`;
// Skin of the ferry: night blue over the back, teal flanks, a coral belly with a soft wavy edge, and lamps that glow under the skin
const MSKIN = `varying vec3 vHP;varying float vUp;uniform float uGl; vec4 morrowCol(vec3 q,float u){ float wv=.10*sin(q.z*1.5+sin(q.z*.6)*2.)+.05*sin(q.z*3.7+1.); vec3 c=mix(vec3(.030,.255,.300),vec3(.022,.060,.190),smoothstep(.05,.75,u+wv*.6)); c=mix(c,vec3(.075,.47,.47),smoothstep(.22,-.18,u+wv)*.85); c=mix(c,vec3(.93,.30,.15),smoothstep(-.20,-.30,u+wv)); c=mix(c,vec3(1.,.60,.33),smoothstep(-.34,-.85,u)); vec2 g=vec2(q.z*.95,u*2.3+step(0.,q.x)*7.); vec2 id=floor(g),f=fract(g)-.5; float h=h21(id+11.); float d=length((f-(vec2(h,h21(id+5.))-.5)*.5)*vec2(1.,.85)); float dp=smoothstep(.10+.16*h+.02,.10+.16*h-.02,d)*step(.42,h)*smoothstep(-.05,.12,u)*(q.z>20.?smoothstep(31.3,32.1,q.z):1.); float rg=smoothstep(.035,.0,abs(d-(.13+.16*h)))*step(.42,h)*smoothstep(-.05,.12,u)*(q.z>20.?smoothstep(31.3,32.1,q.z):1.); c=mix(c,vec3(.13,.55,.56),dp*.75); c=mix(c,vec3(.012,.035,.13),rg*.55); vec2 sk=q.z>20.?vec2(atan(q.x,31.-q.z)*2.6,u*2.):vec2(q.z,u*2.3+step(0.,q.x)*3.); for(int k=0;k<2;k++){ float sc=k==0?5.2:11.; vec2 sp=sk*sc+float(k)*7.3,si=floor(sp),sf=fract(sp)-.5; float sh=h21(si+3.); float sd=length(sf+(vec2(sh,h21(si+9.))-.5)*.55),sr=.10+.16*sh,sa=fwidth(sp.x)+fwidth(sp.y); float sm=smoothstep(sr+sa,sr-sa*.5,sd)*step(.40,sh)*clamp(1.4-sa*1.6,0.,1.); c=mix(c,u>-.12?c*1.55+vec3(.0,.045,.06):c*vec3(.74,.50,.42),sm*(k==0?.55:.38)); } c*=.93+.13*vn(sk*vec2(2.,5.)+q.xx*.6); if(u>1.08&&q.z<8.){ float m=vn(q.xz*3.1)*.6+vn(q.xz*9.)*.4; vec3 fl=mix(vec3(.05,.20,.27),vec3(.13,.36,.32),m); fl=mix(fl,vec3(.20,.42,.16),smoothstep(.56,.78,m)*smoothstep(.55,1.3,abs(q.x))); fl*=.86+.20*vn(q.xz*vec2(34.,30.)); c=mix(c,fl,smoothstep(1.08,1.4,u)); } return vec4(c,0.); }`;
// Morrow's flank fins. Swimming, they lie pleated along her sides like a frill; when she leaps they fan out from the front backwards,
// seven jointed rays with a skin stretched between them, the same coral as her gills and lit with the same lamps as her flanks
const RL = [8.7, 9.0, 8.3, 7.1, 5.8, 4.6, 3.5], NR = 7, SEG = 4, NV = 12, RS6 = 6, RN = 10;
class Fins {
  constructor(f) {
    this.f = f; this.o = 0; this.ov = 0; this.t = 0; this.fl = 0; this.tw = 0; this.S = []; const NU = (NR - 1) * SEG + 1;
    // One trailing wave for the pleats and their ribs. They share the
    // same coordinates so folded fins can breathe without rebuilding
    // two dynamic meshes every frame while swimming.
    const flex = {
      uniforms: { swim: f.swim, sway: f.sway },
      vhead: 'attribute vec2 aP; uniform float swim,sway;',
      vert: `{
        float w=smoothstep(.0,.95,aP.y)*(.032+.057*sway);
        float phase=swim-aP.x*.53-aP.y*2.25;
        transformed.y+=w*sin(phase);
        transformed.x+=sign(transformed.x)*w*.34*cos(phase);
      }`
    };
    const skin = toon({ key: 'finskin', vc: true, side: THREE.DoubleSide, rim: .55, uniforms: { ...flex.uniforms, uGl: f.uGl }, vhead: flex.vhead + 'varying vec2 vP;', vert: flex.vert + 'vP=aP;', fhead: 'varying vec2 vP;uniform float uGl;',
      frag: `{ float v=vP.y,f=fract(vP.x),e=min(f,1.-f),w=fwidth(vP.x)+.004; float br=abs(f-.5-.13*sign(f-.5)*smoothstep(.35,.9,v))*smoothstep(.30,.5,v); diffuseColor.rgb*=.86+.22*vn(vec2(vP.x*7.,v*9.)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.02,.80),smoothstep(.05+w,.02,abs(f-.5+.10*(v-.5)))*smoothstep(.2,.5,v)*.55); diffuseColor.rgb*=1.-.28*smoothstep(.16,.0,e); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.80,.56),smoothstep(.90,.96,v)*.8); }`,
      post: `{ float f=fract(vP.x)-.5,v=vP.y,i=floor(vP.x); float g=0.; for(int k=0;k<3;k++){ float c=.40+float(k)*.17,r=.030-.006*float(k); vec2 d=vec2(f*.34,v-c-.02*sin(i*2.)); g+=smoothstep(r+.008,r-.010,length(d))+exp(-length(d)*30.)*.30; } outgoingLight+=diffuseColor.rgb*(uSunCol*.10+uAmb*.16)+vec3(1.45,.72,.26)*g*uGl*(.75+.25*sin(uTime*1.6+i+v*5.)); }` });
    skin.userData.fin = 1; const bone = toon({ key: 'finray', vc: true, rim: .6, ...flex });
    for (const s of [-1, 1]) {
      const P = [], C = [], A = [], ix = [], a = col('#1b6f83'), b = col('#2f9fa3'), c = col('#f58a5c'), d = col('#ffc08c'), q = new THREE.Color(); for (let i = 0; i < NU; i++) for (let j = 0; j <= NV; j++) { const u = i / SEG, v = j / NV; P.push(0, 0, 0); A.push(u, v); q.copy(a).lerp(b, smooth(0, .42, v)).lerp(c, smooth(.38, .80, v)).lerp(d, smooth(.78, 1, v)); C.push(q.r, q.g, q.b); if (i < NU - 1 && j < NV) { const k = i * (NV + 1) + j; s > 0 ? ix.push(k, k + 1, k + NV + 1, k + 1, k + NV + 2, k + NV + 1) : ix.push(k, k + NV + 1, k + 1, k + 1, k + NV + 1, k + NV + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.slice(), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(ix); const m = mesh(g, skin);
      const p2 = [], c2 = [], i2 = [], fold = []; for (let r = 0; r < NR; r++) for (let j = 0; j <= RN; j++) for (let k = 0; k < RS6; k++) { p2.push(0, 0, 0); fold.push(r, j / RN * 1.03); q.copy(c).lerp(col('#c9583a'), 1 - smooth(0, .3, j / RN)).lerp(col('#ffd9a6'), smooth(.55, 1, j / RN)); c2.push(q.r, q.g, q.b); if (j < RN) { const o = (r * (RN + 1) + j) * RS6, n = (k + 1) % RS6; i2.push(o + k, o + n, o + k + RS6, o + n, o + n + RS6, o + k + RS6); } } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(p2.slice(), 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3)); h.setAttribute('aP', new THREE.Float32BufferAttribute(fold, 2)); h.setIndex(i2); const b2 = mesh(h, bone);
      m.frustumCulled = b2.frustumCulled = false; f.root.add(m, b2); this.S.push({ s, g, h });
    } this.shape();
  }
  // Where a point of the fin is: u along her side from front to back, v from her flank out to the rim
  at(u, v, s, o) {
    const k = u / (NR - 1), i = Math.min(NR - 2, u | 0), f = u - i, L = lerp(RL[i], RL[i + 1], f), e0 = clamp(this.o * 1.4 - .4 * k), e = e0 * e0 * (3 - 2 * e0), dip = Math.sin(Math.PI * f), w = v * (1 - .12 * dip * v * v * e), th = lerp(1.545, lerp(-.06, 1.04, Math.pow(k, 1.1)), e), l = L * lerp(.60, 1, e) * w, z0 = lerp(-3.75, 4.3, k), W = this.f.wide(z0);
    // Sweep the rear pleats up and over the hip. The seam runs inward
    // with the curve of her back, so the rising fin stays rooted.
    const z = z0 + Math.sin(th) * l + e * 1.1 * v * v;
    const hip = smooth(1.1, 3.48, z) * (1 - smooth(5.45, 7.5, z));
    let x = W * (.97 - .13 * smooth(1.1, 3.48, z0)) + Math.cos(th) * l;
    // Pin the seam under the flank even when folded. Only the loose
    // membrane needs room to slide over the skin.
    if (e < .21) {
      const over = this.f.wide(Math.min(z, 12)) + .07 + (1 - k) * .10 + .05 * dip * v;
      x += Math.max(0, over - x) * smooth(0, .21, v) * (1 - smooth(0, .21, e));
    }
    const t = this.t;
    const y = 1.58 + hip * (.67 + .42 * v * k * (1 - e)) + (1 - e) * (v * (.62 - 1.02 * k)) + e * (1.15 * v + .55 * Math.sin(Math.PI * Math.min(1, v * 1.05)) - .35 * v * v + this.fl * Math.pow(v, 1.6) * (1.25 - .3 * k) + .34 * dip * Math.sin(Math.PI * v * .92) + .20 * v * v * (.25 + k) * Math.sin(t * 8.5 - u * 1.25 - v * 2.6) + this.tw * s * v * 1.5);
    return o.set(s * x, y, z);
  }
  shape() {
    const a = V(), b = V(), d = V(), n = V(), m = V(), UPV = V(0, 1, 0), NU = (NR - 1) * SEG + 1; for (const { s, g, h } of this.S) { const P = g.attributes.position; for (let i = 0; i < NU; i++) for (let j = 0; j <= NV; j++) { this.at(i / SEG, j / NV, s, a); P.setXYZ(i * (NV + 1) + j, a.x, a.y, a.z); } P.needsUpdate = true; g.computeVertexNormals();
      const Q = h.attributes.position, N = h.attributes.normal; for (let r = 0; r < NR; r++) for (let j = 0; j <= RN; j++) { const v = j / RN * 1.03; this.at(r, v, s, a); this.at(r, v + .04, s, b); d.subVectors(b, a).normalize(); n.crossVectors(d, UPV).normalize(); m.crossVectors(n, d); const R = (r ? .125 : .21) * (1.12 - .85 * v) * (1 + .22 * Math.exp(-(((v - .46) / .05) ** 2))); for (let k = 0; k < RS6; k++) { const q = k / RS6 * TAU, c = Math.cos(q), e = Math.sin(q), i = (r * (RN + 1) + j) * RS6 + k, nx = n.x * c + m.x * e, ny = n.y * c + m.y * e, nz = n.z * c + m.z * e; Q.setXYZ(i, a.x + nx * R, a.y + ny * R, a.z + nz * R); N.setXYZ(i, nx, ny, nz); } } Q.needsUpdate = N.needsUpdate = true; }
  }
  // Opening: a snap and a settle. In the air they lift with her on the way up and press down hard as she sinks
  update(dt, st) {
    this.t += dt;
    const w = st.wing || 0, o = this.o;
    // Integrate all of a long frame. Capping dt made the fan visibly
    // lag behind takeoff below 30 fps.
    const steps = Math.min(6, Math.max(1, Math.ceil(dt * 60))), h = Math.min(dt, .1) / steps;
    for (let i = 0; i < steps; i++) {
      const opening = w > this.o;
      this.ov += ((w - this.o) * (opening ? 120 : 70) - this.ov * (opening ? 14 : 17)) * h;
      this.o = clamp(this.o + this.ov * h, 0, 1.12);
      if (this.o <= 0) this.ov = Math.max(0, this.ov);
    }
    const beat = st.flap || 0;
    this.bt = Math.max(0, (this.bt || 0) - dt * 1.9, beat);
    if (beat) st.flap = 0;
    this.fl = damp(this.fl, clamp(-(st.vy || 0) * .10, -.55, .75) + Math.sin(this.t * 2.6) * .16 - Math.sin(this.bt * Math.PI * 2) * .9 * this.bt, 9, dt); this.tw = damp(this.tw, clamp((st.bank || 0) * .9, -.7, .7), 6, dt); if (this.o > .004 || o > .004) this.shape();
  }
}
// A wet sheen that slides over the skin as the light moves
const WET = `{ vec3 sd=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); vec3 hv=normalize(normalize(vViewPosition)+sd); float w=dot(normal,hv)+.018*(vn(vHP.xz*3.+vHP.y*2.)-.5); outgoingLight+=(uSunCol*.20+uAmb*.10)*smoothstep(.955,.985,w)*.75; }`;
export class Ferry {
  constructor() {
    const root = this.root = new THREE.Group(); root.rotation.order = 'YXZ'; root.scale.setScalar(NK); this.sway = { value: .5 }; this.swim = { value: 0 }; this.uBe = { value: new THREE.Vector3() }; this.uNk = { value: new THREE.Vector3() }; this.squash = 0; this.uGl = { value: 1 }; const N = 132, RS = 104, prof = z => { const t = (z + 7.6) / 26; return { r: 2.35 * Math.pow(Math.sin(Math.PI * clamp(.09 + t * .8, 0, 1)), .55) * (1 - smooth(.5, 1, t) * .68), y: 1.35 + smooth(.62, 1, t) * .25 }; };
    this.wide = z => prof(z).r * 1.12; this.back = z => flank(z, Math.PI / 2)[1]; this.horn = [V(), V()]; this.hl = { value: 0 }; this.hlT = 1; this.hlK = 1; const flank = (z, a) => { const t = (z + 7.6) / 26, q = prof(z), fin = smooth(.55, .85, t), s = Math.sin(a); let x = Math.cos(a) * q.r * 1.12 * (1 - fin * .55), y = q.y + s * q.r * (s > 0 ? .8 : .72); if (s > 0) y += fin * Math.pow(s, 6) * 1.7 * Math.sin(Math.PI * clamp((t - .52) / .5)) * (1 + .07 * Math.sin(z * 4.2)); return [x, y, s * (1 - fin * .2)]; };
    const g = new THREE.CylinderGeometry(1, 1, 1, RS, N, true), p = g.attributes.position, up = []; for (let i = 0; i < p.count; i++) { const z = -7.6 + (.5 - p.getY(i)) * 26, a = Math.atan2(p.getZ(i), p.getX(i)), Q = a > 0 && z < 8 ? backRing(z, a, w => flank(z, w)) : flank(z, a); up.push(Q[2]); p.setXYZ(i, Q[0], Q[1], z); } g.setAttribute('up', new THREE.Float32BufferAttribute(up, 1)); g.computeVertexNormals(); { const n = g.attributes.normal, W = RS + 1; for (let i = 0; i <= N; i++) { const a = i * W, b = a + RS, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
    const vh = 'uniform float sway,swim;uniform vec3 uBe,uNk;attribute float up;varying vec3 vHP;varying float vUp;', bend = 'vHP=position;vUp=up;float tz=smoothstep(6.,18.,transformed.z); transformed.x+=sin(transformed.z*.38-swim)*tz*sway*2.6; float tq=pow(max(transformed.z-6.,0.)/12.,1.35); transformed.xy+=uBe.xy*tq; transformed.y+=sin(transformed.z*.34-swim*.92+1.)*tz*uBe.z; { float nq=pow(max(-4.4-transformed.z,0.)/3.2,1.4); transformed.xy+=uNk.xy*nq; } '; this.bmat = toon({ key: 'morrow', rim: .7, side: THREE.DoubleSide, uniforms: { sway: this.sway, swim: this.swim, uBe: this.uBe, uNk: this.uNk, uGl: this.uGl }, vhead: vh, vert: bend, fhead: MSKIN, frag: 'diffuseColor.rgb=morrowCol(vHP,vUp).rgb*(.90+.14*vn(vHP.xz*5.+vHP.y*4.));', post: '{ float mx=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(mx>.66) outgoingLight*=(.66+(mx-.66)/(1.+(mx-.66)*2.6))/mx; }' + WET + 'float mz=vHP.z/1.35,mi=floor(mz); vec2 md=vec2(fract(mz)-.5,(vUp-.30-.13*sin(mi*1.9))*1.35); float mr=.13+.07*h21(vec2(mi,3.)),ml=length(md); float mo=step(-5.8,vHP.z)*step(vHP.z,16.); outgoingLight+=vec3(1.5,.72,.24)*(smoothstep(mr+.02,mr-.03,ml)*1.15+exp(-max(ml-mr,0.)*11.)*.22)*mo*uGl*(.86+.14*sin(uTime*1.3+mi));' }); this.body = mesh(g, this.bmat); root.add(this.body); paint(g, '#1f5a78'); ink(this.body, .013, { key: 'mb', vhead: vh, vert: 'float tz=smoothstep(6.,18.,transformed.z); transformed.x+=sin(transformed.z*.38-swim)*tz*sway*2.6; float tq=pow(max(transformed.z-6.,0.)/12.,1.35); transformed.xy+=uBe.xy*tq; transformed.y+=sin(transformed.z*.34-swim*.92+1.)*tz*uBe.z; { float nq=pow(max(-4.4-transformed.z,0.)/3.2,1.4); transformed.xy+=uNk.xy*nq; }', uniforms: { sway: this.sway, swim: this.swim, uBe: this.uBe, uNk: this.uNk } });
    this.skin = toon({ key: 'morrow2', vc: true, rim: .7, vhead: 'varying vec3 vHP;', vert: 'vHP=position;', fhead: 'varying vec3 vHP;', frag: 'for(int k=0;k<2;k++){ vec2 sp=vec2(vHP.x+vHP.y*.6,vHP.z+vHP.y*.8)*(k==0?4.:9.),si=floor(sp),sf=fract(sp)-.5; float sh=h21(si+3.),sa=fwidth(sp.x)+fwidth(sp.y),sr=.10+.16*sh; float sm=smoothstep(sr+sa,sr-sa*.5,length(sf+(vec2(sh,h21(si+9.))-.5)*.55))*step(.4,sh)*clamp(1.4-sa*1.6,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.r>diffuseColor.b?diffuseColor.rgb*vec3(.80,.60,.52):diffuseColor.rgb*1.5+vec3(0.,.04,.05),sm*.45); } diffuseColor.rgb*=.90+.18*vn(vHP.xz*4.+vHP.y*5.);', post: '{ float mx=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(mx>.66) outgoingLight*=(.66+(mx-.66)/(1.+(mx-.66)*2.6))/mx; }' + WET }); this.buildHead(); buildCabin(this); this.legs = [[-1, -4.6], [1, -4.6], [-1, 4.6], [1, 4.6]].map(([s, z], i) => { const l = new THREE.Group(); l.position.set(s * 2, 1.1, z); const arm = tube([V(-s * .5, .15, 0), V(s * .55, .10, .08), V(s * 1.15, -.35, .05), V(s * 1.5, -1.02, -.2)], .6, '#2a7f88', 18, 14, t => 1.12 - .42 * t), f = [paint(arm, '#1f6f7c', (c, x, y) => c.lerp(col('#f58a5c'), smooth(-.45, -1.0, y)))]; for (let k = -1; k < 3; k++) { const e = V(s * (1.95 + .1 * k), -1.22, -1.02 + k * .5); f.push(tube([V(s * 1.45, -1.02, -.2), V(s * (1.72 + .1 * k), -1.12, -.66 + k * .28), e], .17, '#f58a5c', 7, 9, t => 1.15 - .2 * t), place(ball(.185, '#ffb184', 12, 9), e.x, e.y, e.z)); } f.push(place(ball(.42, '#f58a5c', 14, 10), s * 1.5, -1.05, -.24, 0, 0, 0, 1, .55, 1.25)); const q = mesh(merge(f), this.skin); l.add(q); outline(q, .028, 0x14203a); root.add(l); return l; });
    this.fins = new Fins(this); this.t = 0; this.speed = 0; this.gl = 1; this.op = 1; this.sm = .2; this.bl = 0; this.blT = 3; root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  }
  buildHead() {
    const h = this.head = new THREE.Group(); h.position.set(0, 1.55, -6.6); this.root.add(h); const g = new THREE.SphereGeometry(1, 72, 52), p = g.attributes.position, up = []; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = smooth(.25, -1, z), ax = Math.abs(x), G = (a, w) => Math.exp(-(a * a) / (w * w)); up.push(y * .9 + .02); const ck = G(ax - .72, .26) * G(y + .16, .30) * smooth(.2, -.4, z), br = G(ax - .60, .22) * G(y - .55, .28) * G(z + .42, .4), sn = G(x, .5) * G(y + .02, .22) * f; let X = x * (2.30 - f * .20) * (1 + .11 * ck), Y = y * (1.30 - f * .20) + .16 * br - f * .05, Z = z * 2.45 - .20 * ck - .16 * sn; const jaw = smooth(-.12, -.5, y) * f; Z += jaw * .16; Y -= jaw * .06; p.setXYZ(i, X, Y, Z); } g.setAttribute('up', new THREE.Float32BufferAttribute(up, 1)); g.computeVertexNormals();
    this.uMo = { value: new THREE.Vector4(.5, 0, .5, 0) }; const m = toon({ key: 'morrowhead', rim: .7, uniforms: { uGl: this.uGl, uMo: this.uMo }, vhead: 'attribute float up;varying vec3 vHP;varying float vUp;', vert: 'vHP=position;vUp=up;', fhead: MSKIN + `uniform vec4 uMo; vec3 headCol(vec3 q,float u){ vec3 c=morrowCol(q*vec3(1.,1.,.9)+vec3(0.,0.,31.),u+.10).rgb; float a=atan(q.x,-q.z),aa=max(fwidth(a),fwidth(q.y))+.002,ax=abs(a); if(q.z<.6){ float k=ax/.98; float my=-.36-uMo.x*.16+uMo.x*.52*k*k*k; float open=uMo.y*.34*sqrt(max(0.,1.-k*k)); float dy=q.y-my; c=mix(c,vec3(1.,.70,.45),smoothstep(.05,-.5,dy)*step(k,1.3)*.35); if(open>.004){ vec3 mc=mix(vec3(.33,.05,.06),vec3(.95,.40,.36),smoothstep(-open*.45,-open*1.02,dy)); c=mix(c,mc,smoothstep(aa,-aa,dy)*smoothstep(-open-aa,-open+aa,dy)*step(k,1.)); } float w=.034*smoothstep(1.02,.8,k)+.004; c=mix(c,vec3(.03,.035,.10),smoothstep(w+aa,w-aa,abs(dy))*step(k,1.02)); vec2 dm=vec2(ax-1.0,q.y+.0-uMo.x*0.); c=mix(c,vec3(.03,.035,.10),smoothstep(.055+aa,.055-aa,length(vec2(ax-.985,(q.y-(-.36+uMo.x*.36))*.9)))*.9); vec2 bl=(vec2(ax,q.y)-vec2(.93,.16))/vec2(.22,.17); c=mix(c,vec3(1.,.36,.24),exp(-dot(bl,bl))*(.30+.35*uMo.z));
    // Shallow crescent nostrils and three pale marks each side of the nose.
    vec2 ns=vec2((ax-.135)*1.7,q.y-.30);
    ns.y+=ns.x*.22;
    float r=length(ns);
    c=mix(c,vec3(.14,.64,.58),.56*(1.-smoothstep(.003,.018+aa,abs(r-.075)))*smoothstep(-.064,.06,ns.y));
    c=mix(c,vec3(.009,.023,.063),1.-smoothstep(.055-aa,.055+aa,r));
    vec2 d=vec2(ax-.35,q.y-.17);
    float spots=min(length(d),min(1.35*length(d-vec2(.059,.044)),1.6*length(d-vec2(.049,-.057))));
    c=mix(c,vec3(.53,.93,.72),.84*(1.-smoothstep(.022-aa,.022+aa,spots)));
   } return c; }`, frag: 'diffuseColor.rgb=headCol(vHP,vUp)*(.92+.12*vn(vHP.xz*5.+vHP.y*4.));', post: '{ float mx=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(mx>.66) outgoingLight*=(.66+(mx-.66)/(1.+(mx-.66)*2.6))/mx; }' + WET }); const hm = this.faceM = mesh(g, m); h.add(hm); outline(hm, .035, 0x14203a);
    // Big round lamps on soft mounds, each in a collar of warm skin
    this.uE = { value: new THREE.Vector4(.9, .1, 0, 0) }; this.uG = { value: new THREE.Vector4(0, 0, 1.05, .15) }; this.eyes = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * 1.38, 1.00, -1.42); e.rotation.set(-.04, s * -.40, 0); const q = mesh(new THREE.SphereGeometry(1, 44, 32), toon({ key: 'lampeye', rim: .15, uniforms: { uE: this.uE, uG: this.uG, uHl: this.hl, uSide: { value: s } }, vhead: 'varying vec3 vHP;', vert: 'vHP=position;', fhead: LAMPEYE, frag: 'diffuseColor.rgb=lampCol(vHP);', post: '{ outgoingLight=mix(mix(outgoingLight,diffuseColor.rgb*(uAmb*.5+uSunCol*.25+.22),.5),diffuseColor.rgb*1.06,lampMask*uHl); }' })); q.scale.set(.90, .90, .74); e.add(q); outline(q, .03, 0x14203a);
      { const P = [], n = 40; for (let i = 0; i < n; i++) { const a = i / n * TAU; P.push(V(Math.cos(a) * .86, Math.sin(a) * .86, -.12 + .05 * Math.cos(a * 2))); } const cl = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true), 80, .17, 12, true); e.add(mesh(paint(cl, '#1f7480', (c, x, y, z) => { const o = smooth(.80, 1.04, Math.hypot(x, y)); c.lerp(col('#f58a5c'), smooth(.02, -.22, z)); c.lerp(col('#ffc08c'), smooth(-.20, -.30, z) * .7 * (1 - o)); }), this.skin)); }
      const gs = glowSprite('#ffd27e', 4.6, 0); gs.position.set(0, .02, -1.0); e.add(gs); (this.eyeGlow ||= []).push(gs); h.add(e); return e; });
    // Feathered lantern gills, three a side: a curling stem fringed with fine filaments
    // A small trailing bend in the outer filaments, anchored along
    // the stalk. The lower edge darkens from peach to coral.
    this.gillMat = toon({ key: 'gill', vc: true,
      uniforms: { swim: this.swim, sway: this.sway },
      vhead: 'uniform float swim,sway;',
      vert: `{
        float l=smoothstep(.55,2.6,position.y);
        transformed.z+=l*(.053+.071*sway)*sin(swim-position.y*1.7-abs(position.x)*.95);
      }`, emissive: '#ff6a2c', ei: .2, side: THREE.DoubleSide, rim: .3, post: '{ float mx=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(mx>.66) outgoingLight*=(.66+(mx-.66)/(1.+(mx-.66)*2.6))/mx; }' });
    const stem = col('#f08a4a'), coral = col('#f99852'), gold = col('#ffdc94');
    this.gills = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const f = new THREE.Group();
      f.position.set(s * 1.98, .22 + i * .34, .35 + i * .34);
      const L = 2.15 - Math.abs(i - 1) * .3;
      const C = new THREE.CatmullRomCurve3([
        V(-s * .25, -.05, 0), V(s * L * .30, .16 + i * .10, .25), V(s * L * .70, .52 + i * .22, .62),
        V(s * L * .98, 1.12 + i * .26, .86), V(s * L * .96, 1.62 + i * .22, .92)
      ]);
      const l = [paint(tube(C.getPoints(14), .125, '#ff8a5c', 20, 8, t => 1.25 - .95 * t),
        '#c9482f', (c, x) => c.lerp(stem, smooth(L * .4, L, Math.abs(x))))];
      const a = V(), d = V(), n = V();
      for (let k = 0; k < 17; k++) {
        const t = .16 + k / 17 * .82;
        const ln = (.62 * Math.sin(Math.PI * (.22 + t * .70)) + .10) * (.94 + .12 * Math.sin(k * 2.4 + i));
        C.getPointAt(t, a);
        C.getTangentAt(t, d);
        for (const w of [-1, 1]) {
          n.set(-d.y * s, d.x * s, 0).normalize().multiplyScalar(w);
          const e = a.clone().addScaledVector(n, ln).addScaledVector(d, ln * .55);
          const md = a.clone().addScaledVector(n, ln * .62).addScaledVector(d, ln * .16);
          md.z += .06;
          const q = tube([a.clone(), md, e], .042, '#ff9a5c', 5, 5, u => 1.25 - .95 * u);
          l.push(paint(q, '#d9573a', (c, x, y) => {
            const reach = Math.hypot(x - a.x, y - a.y) / ln;
            return c.lerp(coral, clamp(reach)).lerp(gold, smooth(.78, 1.1, reach) * .83);
          }));
        }
      }
      f.add(mesh(merge(l), this.gillMat));
      const gs = glowSprite('#ff9d4a', 2.1, .4);
      gs.position.set(s * L * .8, 1.0 + i * .2, .6);
      f.add(gs);
      h.add(f);
      this.gills.push([f, s, i, gs]);
    }
    this.light = new Lamp(0, 0xffbe7c, 24, 34, 1.7); this.light.position.set(0, 2.6, -4.6); h.add(this.light);
    // What the lamps throw: two soft beams, wide apart where they leave her and laid over one another far ahead
    { const L = 30 / NK, g = new THREE.CylinderGeometry(.62, 3.1 / NK, L, 48, 14, true); g.translate(0, -L / 2, 0); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); this.beamU = { op: { value: 0 }, uL: { value: L }, uLv: { value: 0 } }; const bm = new THREE.ShaderMaterial({ uniforms: this.beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uL;varying float d,vY;varying vec3 vN,vE,vA;void main(){vY=(modelMatrix*vec4(position,1.)).y;d=clamp(-position.z/uL,0.,1.);vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vA=normalMatrix*vec3(0.,0.,1.);vE=-mv.xyz;gl_Position=projectionMatrix*mv;}', fragmentShader: 'varying float d,vY;varying vec3 vN,vE,vA;uniform float op,uLv;void main(){vec3 E=normalize(vE);float ax=dot(E,normalize(vA)),sn=sqrt(max(1.-ax*ax,0.));float e=pow(clamp(abs(dot(normalize(vN),E))/max(sn,.2),0.,1.),2.2)*mix(.25,1.,sn);gl_FragColor=vec4(vec3(1.,.78,.44)*op*pow(1.-d,2.1)*e*smoothstep(.0,.03,d)*smoothstep(.0,.75,vY-uLv)*.46,1.);}' }); this.beams = [-1, 1].map(s => { const m = new THREE.Mesh(g, bm); m.position.set(s * 1.55, 1.0, -2.1); m.rotation.set(-.045, s * -.035, 0); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; h.add(m); return m; }); }
  }
  update(dt, st = {}) {
    this.fins.update(dt, st); this.t += dt; const t = this.t; this.speed = st.speed ?? this.speed; const mv = clamp(this.speed / 5); const air = this.air = damp(this.air || 0, st.air || 0, 7, dt), fast = smooth(7, 15, this.speed); this.squash = damp(this.squash, 0, 5, dt); const lash = this.lash = damp(this.lash || 0, st.lash || 0, 6, dt); this.swim.value += dt * (1.1 + mv * 2.7 + fast * 4.4 + lash * 3) * (1 - air * .35); this.sway.value = damp(this.sway.value, (.35 + mv * .62 - fast * .10 + lash * .35) * (1 - air * .35), 4, dt); this.uGl.value = this.gl;
    { const nk = this.uNk.value; nk.x = damp(nk.x, st.nx || 0, 7, dt); nk.y = damp(nk.y, st.ny || 0, 7, dt); this.head.position.set(nk.x * .592, 1.55 + nk.y * .592, -6.6); } this.head.rotation.y = damp(this.head.rotation.y, st.turn || 0, st.lash == null ? 2 : 7, dt); this.nod = damp(this.nod || 0, st.nod || 0, st.vy == null ? 60 : 6, dt); this.head.rotation.x = Math.sin(t * .9) * .03 + this.nod; this.head.rotation.z = damp(this.head.rotation.z, (st.tilt || 0) + Math.sin(t * .47) * .02, 2, dt);
    // Swim in diagonal pairs with a slight delay at the hips. As the
    // body descends, both front feet reach forward before the splash.
    const up = clamp((st.vy || 0) / 4, -1, 1);
    const pad = this.paddle = damp(this.paddle || 0, mv * (1 - fast) * (1 - air), 9, dt);
    this.legs.forEach((l, i) => {
      const s = i % 2 ? 1 : -1, fr = i < 2;
      const a = this.swim.value * 1.15 + (i === 1 || i === 2 ? Math.PI : 0) - (fr ? 0 : .31);
      const reach = lerp(fr ? -.37 : .35, 1.05, smooth(-.7, .5, up));
      const back = lerp(fast * (fr ? 1 : 1.15), reach, air) + pad * Math.sin(a) * .62;
      const turn = lash * (fr ? .5 : .3) * clamp(s * (st.turn || 0) * 3, -1, 1);
      l.rotation.y = damp(l.rotation.y, -s * (back + turn), 11, dt);
      l.rotation.x = damp(l.rotation.x, pad * Math.cos(a) * .55 + this.squash * .2, 9, dt);
      const recover = smooth(-.16, .96, Math.cos(a - .17));
      l.rotation.z = damp(l.rotation.z, s * (pad * recover * .32 + air * lerp(.47, .10, smooth(-.6, .5, up))
        - this.squash * .3 + fast * (1 - air) * .10), 9, dt);
    });
    // Let the three gills fold back in sequence as water pressure builds.
    // A sudden change in speed used to snap the whole fan at the dock.
    this.gP = (this.gP || 0) + dt * (1.6 + fast * 3);
    for (const [f, s, i, g] of this.gills) {
      const pulse = Math.sin(this.gP - i * .49 + s * .16), lag = 8 - i * 1.25;
      const spread = pulse * (.076 + fast * .042) + air * clamp(-(st.vy || 0) * .06, -.1, .4) + this.squash * .22;
      f.rotation.z = damp(f.rotation.z, s * spread, lag, dt);
      f.rotation.y = damp(f.rotation.y, .075 * Math.sin(t * 1.2 - i * .46) - s * (mv * .35 + fast * .38), lag, dt);
      g.material.opacity = (.20 + .058 * pulse) * this.gl;
    }
    this.gillMat.emissiveIntensity = (.16 + .05 * Math.sin(t * 2)) * this.gl; this.light.intensity = 9 * this.gl * (1 - .55 * (st.near || 0)) * (st.soft ?? 1);
    if ((this.blT -= dt) < 0) {
      this.bl = -this.blT / .34;
      if (this.bl >= 1) { this.bl = 0; this.blT = 2.5 + Math.random() * 4.5; }
    }
    const joy = st.joy || 0, near = clamp(Math.max(st.near || 0, st.greeting || 0));
    const blink = smooth(0, .33, this.bl) * (1 - smooth(.46, 1, this.bl));
    this.op = damp(this.op, st.sleepy ? 0 : lerp(st.vy == null ? .92 : 1, 0, smooth(.35, .8, st.shut ?? joy)), 7, dt);
    this.sm = damp(this.sm, lerp(.15, .95, joy), 5, dt);
    this.uE.value.set(this.op * (1 - blink), this.sm, 0, 0);
    // Look into the turn before the heavy neck follows. At the dock,
    // settle the gaze just above the snout as Tansy comes close.
    const eye = this.uG.value;
    eye.x = damp(eye.x, clamp((-(st.turn || 0) * 1.6 + Math.sin(t * .31) * .35) * (1 - near), -1, 1), 8, dt);
    eye.y = damp(eye.y, lerp(Math.sin(t * .23) * .25, -.32, near) - .18 * air, 7, dt);
    eye.z = damp(eye.z, 1.14 + .08 * joy - .20 * this.hl.value - .09 * near, 4, dt);
    eye.w = damp(eye.w, near, 7, dt);
    this.uMo.value.x = damp(this.uMo.value.x, lerp(.62, 1.05, joy), 4, dt);
    this.uMo.value.y = damp(this.uMo.value.y, .55 * smooth(.48, .89, joy), 5, dt);
    this.uMo.value.z = damp(this.uMo.value.z, joy, 4, dt);
    { // Lit, they brighten in the dark, flutter when she is knocked, and go out with a blink
      const dk = this.dark ?? 1, v = this.hl.value = damp(this.hl.value, this.hlT * this.hlK, this.hlT > this.hl.value ? 2.6 : 7, dt), lid = clamp(this.uE.value.x * 1.4), on = v * lid; for (const s of this.eyeGlow) s.material.opacity = on * lerp(.05, .26, dk); this.beamU.op.value = on * lerp(.05, 1, dk); this.beamU.uLv.value = this.lv ?? this.root.position.y; for (const m of this.beams) m.visible = on > .02; if (this.root.visible) { const p = this.hp ||= V(), q = this.hq ||= V(); this.head.updateWorldMatrix(true, false); p.set(0, 1.0, -2.4).applyMatrix4(this.head.matrixWorld); q.set(0, .86, -12).applyMatrix4(this.head.matrixWorld).sub(p).normalize(); U.uHead.value.set(p.x, p.y, p.z, on * lerp(.12, 1, dk)); const l = hyp(q.x, q.z) || 1; U.uHdir.value.set(q.x / l, q.z / l); this.hd = q; this.hon = on * dk; } else if (U.uHead.value.w) U.uHead.value.w = 0; }
    // Keep the empty hook below the passengers' hands. The rescue lantern only rides with the driver.
    this.fold = damp(this.fold || 0, st.passenger ? 1 : 0, 6, dt);
    this.hookPost.rotation.set(-1.36 * this.fold, 0, -.29 * this.fold);
    // Respond to the same bank and swell on both sides, with very little residual swing at cruising speed.
    const tilt = clamp((st.bank || 0) * .06, -.14, .14) + Math.sin(t * 1.1) * (.004 + .014 * mv);
    for (const l of this.lamps) {
      l.rotation.z = damp(l.rotation.z, tilt, 5, dt);
      l.rotation.x = damp(l.rotation.x, Math.cos(t * .9) * (.005 + .015 * mv), 5, dt);
    }
  }
}
// Sprouts: seed-bulb spirits with two leaves and a face that changes ------------------------------------
let spG, spL; const SPF = `varying vec3 vHP;uniform vec4 uS; vec3 sprout(vec3 q){ float a=atan(q.x,-q.z),y=q.y,aa=max(fwidth(a),fwidth(y)*5.)+.004; vec3 c=mix(vec3(1.,.90,.68),vec3(.98,.70,.46),smoothstep(.12,.0,y)*.75); c=mix(c,vec3(.55,.74,.20),smoothstep(.245+.012*sin(a*5.),.285+.012*sin(a*5.),y)); c*=1.-.07*smoothstep(.55,1.,abs(sin(a*7.)))*smoothstep(.05,.3,y); if(q.z<.04){ float ax=abs(a); vec2 e=vec2(ax-.36,(y-.158)*5.2); float op=uS.x; float d=length(e/vec2(.115,max(.02,.165*op))); if(op>.25){ c=mix(c,vec3(.075,.035,.03),smoothstep(1.+aa*8.,1.-aa*8.,d)); c=mix(c,vec3(1.6),smoothstep(.034+aa,.034-aa,length(e-vec2(a<0.?.025:-.035,.065)))); c=mix(c,vec3(.75,.34,.14),smoothstep(.06,.0,length((e-vec2(0.,-.085))/vec2(1.2,.6)))*.8); } else { float ar=abs(e.y-.05+e.x*e.x*7.); c=mix(c,vec3(.12,.05,.04),smoothstep(.028+aa,.028-aa,ar)*step(abs(e.x),.115)); } vec2 b=vec2(ax-.60,(y-.122)*5.2)/vec2(.12,.075); c=mix(c,vec3(1.,.38,.26),exp(-dot(b,b))*(.40+.3*uS.y)); float mw=.105,mk=a/mw; float my=.127-.004*uS.y+.008*mk*mk*(.4+.6*uS.y); float oh=uS.z*.026*pow(max(0.,1.-mk*mk),.55); if(oh>.001) c=mix(c,vec3(.62,.12,.10),smoothstep(.001,-.001,y-my)*smoothstep(-oh-.001,-oh+.001,y-my)*step(abs(mk),1.)); c=mix(c,vec3(.22,.08,.05),smoothstep(.0036,.0018,abs(y-my))*step(abs(mk),1.)); } return c; }`;
export class Sprout {
  constructor(tone = 0) {
    if (!spG) { const pts = [[0, 0], [.10, .004], [.165, .045], [.192, .10], [.186, .155], [.160, .21], [.115, .262], [.066, .30], [.036, .325], [.026, .345], [0, .352]], cv = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(36).map(v => [Math.max(0, v.x), v.y]); spG = lathe2(cv, 40); spL = leafGeo(6, 9, .5, .30); spL.scale(.21, .21, .235); }
    this.u = { uS: { value: new THREE.Vector4(1, .3, 0, 0) } }; const m = toon({ key: 'sprout', rim: .55, soft: true, uniforms: this.u, vhead: 'varying vec3 vHP;', vert: 'vHP=position;', fhead: SPF, frag: 'diffuseColor.rgb=sprout(vHP);', post: 'outgoingLight+=diffuseColor.rgb*vec3(.10,.07,.03);' }); this.root = new THREE.Group(); this.b = new THREE.Group(); this.root.add(this.b); const bm = mesh(spG, m); this.b.add(bm); outline(bm, .007, 0x5a2f22);
    const pm = toon({ key: 'person', vc: true, side: THREE.DoubleSide, rim: .55 }); this.b.add(mesh(merge([-1, 1].flatMap(s => [place(ball(.048, '#f6b27c', 12, 8), s * .078, .004, -.035, 0, 0, 0, 1, .6, 1.35)])), pm)); this.ar = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .178, .13, -.03); g.add(mesh(place(ball(.036, '#ffd9a0', 10, 8), s * .022, -.026, 0, 0, 0, s * .5, .8, 1.5, .8), pm)); this.b.add(g); return g; });
    this.lv = [-1, 1].map(s => { const g = new THREE.Group(); g.position.y = .338; const lf = spL.clone(); lf.rotateX(-.75); lf.rotateY(s * 1.25); g.add(mesh(paint(lf, '#5da12f', (c, x, y) => c.lerp(col('#d3ec74'), clamp(Math.abs(x) * 4.6))), pm)); this.b.add(g); return g; });
    this.root.scale.setScalar(.95 + R() * .35); this.t = R() * 9; this.hop = 0; this.target = null; this.speed = 3.4; this.pos = this.root.position; this.vis = true; this.joy = 0; this.bl = 0; this.blT = R() * 4; this.sq = 0; this.sv = 0; this.ph = 0;
  }
  update(dt, floor) {
    this.t += dt; const t = this.t; let mv = false; if (this.target) { const dx = this.target.x - this.pos.x, dz = this.target.z - this.pos.z, d = hyp(dx, dz); if (d > .25) { mv = true; const s = Math.min(d, this.speed * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; const ty = Math.atan2(-dx, -dz); this.root.rotation.y += Math.atan2(Math.sin(ty - this.root.rotation.y), Math.cos(ty - this.root.rotation.y)) * (1 - Math.exp(-14 * dt)); } else { this.target = null; this.onArrive?.(); } }
    // Finish each hop at the height it was launched. Reaching a target or
    // changing from a dance to a run shouldn't snap a sprout to the ground.
    const joy = mv ? .8 : this.joy || 0, want = mv ? .24 : joy > .5 ? .13 : 0;
    if (!this.hop) this.hop = want;
    const pv = this.ph;
    this.ph += dt * (this.hop === .24 ? 2.9 : this.hop ? 1.7 : 0);
    if (Math.floor(pv) !== Math.floor(this.ph)) {
      this.sv -= 2.6;
      this.hop = want;
      if (!want) this.ph = Math.floor(this.ph);
    }
    const hp = this.hop > 0, k = this.ph % 1;
    const h = hp ? Math.sin(Math.PI * k) * this.hop : Math.max(0, Math.sin(t * 2.2)) * .012;
    if (floor) this.pos.y = floor(this.pos.x, this.pos.y + 1, this.pos.z); this.b.position.y = h; this.sv += (-this.sq * 210 - this.sv * 13) * Math.min(dt, .03); this.sq += this.sv * Math.min(dt, .03); const q = 1 + clamp(this.sq + (hp ? Math.sin(Math.PI * k) * .10 : 0), -.35, .3) + (hp ? 0 : Math.sin(t * 2.6) * .025); this.b.scale.set(2 - q, q, 2 - q); this.rk = damp(this.rk || 0, hp ? 1 : 0, 9, dt); this.rP = (this.rP || 0) + dt * (mv ? 9 : 1.4); this.lP = (this.lP || 0) + dt * lerp(2.6, 11, this.rk); this.b.rotation.z = Math.sin(this.rP) * lerp(.04, mv ? .10 : .04, this.rk) + (hp ? 0 : smooth(.6, .95, Math.sin(t * .41)) * .16); this.b.rotation.x = damp(this.b.rotation.x, mv ? -.16 + .24 * k : 0, 14, dt); this.b.rotation.y = damp(this.b.rotation.y, hp ? 0 : Math.sin(t * .37) * .5 * smooth(-.2, .5, Math.sin(t * .83)), 6, dt);
    this.lv.forEach((l, i) => { const s = i ? 1 : -1; l.rotation.z = s * (Math.sin(this.lP) * lerp(.12, .26, this.rk) - this.sq * 1.6); }); this.ar.forEach((l, i) => l.rotation.z = (i ? 1 : -1) * (joy * 1.5 + Math.sin(this.lP * 1.27) * lerp(.08, .35, this.rk)));
    if ((this.blT -= dt) < 0) { this.bl += dt / .18; if (this.bl >= 1) { this.bl = 0; this.blT = 1.5 + Math.random() * 4; } } const s = this.u.uS.value; s.x = damp(s.x, (this.joy || 0) > .9 ? .1 : 1, 10, dt) * (1 - Math.sin(this.bl * Math.PI) * .95); s.y = damp(s.y, .3 + joy * .7, 8, dt); s.z = damp(s.z, joy > .5 ? 1 : 0, 8, dt);
  }
}
const lathe2 = (pts, n = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
// Moths: thousands of instances steered on the GPU toward a point -----------------
export class Moths {
  constructor(scene, n = 2600, river = false) {
    // Two wings a side with a real outline: a broad forewing swept to a point, a round hindwing tucked under it, and a furry body between
    const g = new THREE.InstancedBufferGeometry(), p = [], s = [], uv = [], indices = [];
    // Share the expensive flight and wing transforms within each fan.
    const fan = (pts, k, side) => {
      const base = s.length;
      for (const [x, z] of pts) { p.push(x * k, 0, z); s.push(side * k); uv.push(x, z); }
      for (let i = 1; i < pts.length - 1; i++) indices.push(base, base + i, base + i + 1);
    };
    for (const k of [-1, 1]) { fan([[.04, -.12], [.22, -.46], [.62, -.66], [.98, -.62], [1.0, -.44], [.84, -.10], [.52, .10], [.10, .12]], k, 1); fan([[.04, .02], [.44, .04], [.68, .20], [.66, .44], [.44, .60], [.20, .52], [.05, .26]], k, .82); } fan([[0, -.40], [.075, -.24], [.09, 0], [.06, .34], [0, .48]], 1, 0); fan([[0, -.40], [.075, -.24], [.09, 0], [.06, .34], [0, .48]], -1, 0);
    g.setIndex(indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('sd', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('wv', new THREE.Float32BufferAttribute(uv, 2)); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; this.u = { ...U, c: { value: V() }, rad: { value: 12 }, amt: { value: 0 }, op: { value: 1 }, sz: { value: .22 }, up: { value: 1 }, tail: { value: V() }, uW: { value: Array.from({ length: 40 }, () => V()) } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, defines: river ? { RIVER: 1 } : {}, vertexShader: GLSL + `uniform vec3 uW[40];attribute vec4 aO;attribute float sd;attribute vec2 wv;uniform vec3 c,tail;uniform float rad,amt,sz,up;varying float v,e;varying vec2 q2;
      // Each one keeps its own slow, tilted, wandering loop round the middle of the cloud, and the cloud itself breathes and leans
      vec3 way(float t,vec4 a){ float f=a.y*6.2831853,ph=uTime*0.; float r=pow(a.z,.62); vec3 ax=normalize(vec3(sin(a.y*71.),1.3*cos(a.x*37.)+.9,sin(a.z*53.))),u=normalize(cross(ax,vec3(.31,.2,.93))),w=cross(ax,u); float k=t+f; vec3 o=(u*cos(k)+w*sin(k)*(.62+.38*sin(a.x*29.)))*r; o+=.34*vec3(sin(t*1.63+a.x*47.),sin(t*1.21+a.y*61.)*.8,cos(t*1.47+a.z*43.))*(.5+r*.5); o+=.10*vec3(sin(t*5.1+a.z*90.),sin(t*6.3+a.x*80.)*1.2,cos(t*4.7+a.y*70.)); o*=vec3(1.,.74*up,1.); o*=1.+.12*sin(uTime*.6+a.y*3.); return o; }
      void main(){ float on=step(aO.w,amt),t=uTime*(.34+aO.x*.42)+aO.y*60.; vec3 a=way(t,aO)*rad,b=way(t+.05,aO)*rad; vec3 vl=b-a+vec3(0.,1e-4,0.); float lag=aO.z*aO.z; vec3 o=a+tail*lag*(.6+.8*aO.x),cc=c;
        #ifdef RIVER
        // Strung out along the way they have come, thick near the front and thinning into a long, wandering tail
        float ls=pow(fract(aO.z*7.31+aO.w*3.77+.012*sin(uTime*.5+aO.y*40.)),1.35),k=ls*38.99; int i=int(k); cc=mix(uW[i],uW[i+1],fract(k)); vec3 fw=uW[i]-uW[i+1]; o=a*(.42+1.05*ls)*(.7+.5*sin(ls*19.+uTime*.7)*.5+.25); o.y+=sin(ls*13.-uTime*1.1)*2.2*ls; vl+=normalize(fw+vec3(1e-4))*rad*.034;
        #endif
        // Beats come in bursts, with a glide between, and every downstroke lifts her a little
        float bt=uTime*(19.+aO.y*9.)+aO.z*50.,gl=smoothstep(.45,.85,sin(uTime*(1.1+aO.x)+aO.y*40.)),fl=mix(sin(bt),.34+.05*sin(bt*.3),gl); o.y+=(-cos(bt)*.16*(1.-gl))*sz*2.2;
        vec3 f=normalize(vl*vec3(1.,.55,1.)+tail*.02),RR=cross(f,vec3(0.,1.,0.)); RR/=max(length(RR),.05); float bk=.7*sin(t*1.63+aO.x*47.); RR=normalize(RR+vec3(0.,bk*.6,0.)); vec3 Up=cross(RR,f); f=normalize(f+Up*.38);
        vec3 q=position*sz*(.75+.6*aO.x)*on; float nd=distance(cc+o,cameraPosition); q*=smoothstep(1.5,16.,nd)*.85+.15*smoothstep(1.5,3.,nd); float an=fl*1.12*abs(sd)+.12,ca=cos(an),sa=sin(an); vec3 w=cc+o+RR*q.x*ca+Up*abs(q.x)*sa-f*q.z; e=abs(sd); q2=wv; v=aO.y; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float v,e;varying vec2 q2;uniform float op;void main(){ float r=length(q2-vec2(.05,0.)); vec3 k=mix(vec3(1.,.90,.62),vec3(1.,.70,.40),v); float ed=smoothstep(.55,1.05,r); k=mix(k,k*vec3(.62,.42,.34),ed*.75*step(.5,e)); vec2 d=e>.9?q2-vec2(.60,-.38):q2-vec2(.42,.32); float s=length(d); k+=vec3(.55,.45,.25)*smoothstep(.13,.09,s)*step(.5,e)-vec3(.5,.45,.35)*smoothstep(.07,.04,s)*step(.5,e); if(e<.5) k*=1.25; gl_FragColor=vec4(max(k,vec3(0.))*op,1.); }` })); this.m.frustumCulled = false; scene.add(this.m); this.scene = scene;
  }
  dispose() { this.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
export function wishMoth() { const g = new THREE.Group(), w = [-1, 1].map(s => { const q = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, .02); sh.bezierCurveTo(s * .1, .24, s * .34, .3, s * .34, .16); sh.bezierCurveTo(s * .34, .04, s * .16, .0, s * .1, -.02); sh.bezierCurveTo(s * .26, -.06, s * .22, -.24, s * .1, -.22); sh.bezierCurveTo(s * .04, -.2, 0, -.1, 0, .02); q.add(mesh(new THREE.ShapeGeometry(sh, 8), toon({ key: 'wish', color: '#fff2cf', emissive: '#ffd98a', ei: 1.1, side: THREE.DoubleSide }), false)); g.add(q); return q; }); g.add(mesh(place(ball(.045, '#fff8e8', 8, 6), 0, 0, 0, 0, 0, 0, .8, 3, .8), toon({ key: 'plain', vc: true }), false)); const s = glowSprite('#ffe3a0', 2.0, .6); g.add(s); g.userData.upd = t => { w[0].rotation.y = -Math.abs(Math.sin(t * 3)) * 1.0; w[1].rotation.y = Math.abs(Math.sin(t * 3)) * 1.0; }; return g; }
export function patchLotus(s, c1, c2, g) { return lotus(s, c1, c2, g); }
