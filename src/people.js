// Tansy, Juniper and Gran. Each is one skinned body with sculpted hair, a face drawn in the shader,
// springs on every joint, cloth and hair that trail behind, and feet that plant on the ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PFADE, toon, tex, paint, merge, mesh, place, tube, ball, cyl, box, outline, U, GLSL } from './gfx.js';
import { hyp, CUTS, V, TAU, clamp, damp, angDiff, lerp, col, smooth, rng } from './util.js';
import { Fabric, TANSY, JUNIPER, GRAN } from './cloth.js';
import { Limbs, CAPEV, CAPEH } from './limbs.js';
import { fingers, curlHand, carry } from './grasp.js';
import { Hair, HairTurn, HV, HP, tansyHair, juniperHair, granHair } from './hair.js';
const PI = Math.PI, R0 = rng(77), rr = (a, b) => a + (b - a) * R0();
const mat = () => mat.m ||= toon({ key: 'plain', vc: true, side: THREE.DoubleSide });
// Fine ink line in a dark shade of whatever it surrounds
const inkM = new Map();
export function ink(m, w, o = {}) {
  const k = (o.key || '') + w + (o.cel ? 'c' : ''); let mt = inkM.get(k); if (!mt || o.uniforms) { mt = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); mt.fog = false; mt.onBeforeCompile = s => { Object.assign(s.uniforms, U, o.uniforms || {}); s.vertexShader = 'varying vec3 vWP;' + GLSL + (o.vhead || '') + '\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;${o.vert || ''} float od=length((modelViewMatrix*vec4(position,1.)).xyz); transformed+=normalize(normal)*${w.toFixed(5)}*clamp(od*.17,.55,3.);`).replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + (o.vskin || '')).replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = 'varying vec3 vWP;' + GLSL + s.fragmentShader.replace('#include <color_fragment>', PFADE + '#include <color_fragment>').replace('#include <fog_fragment>', o.cel ? 'gl_FragColor.rgb=fogged((gl_FragColor.rgb*vec3(.14,.079,.065)+vec3(.026,.009,.008))*(.35+.65*dot(uAmb*.8+uSunCol*.4,vec3(.333))),vWP);' : 'gl_FragColor.rgb=fogged((gl_FragColor.rgb*vec3(.30,.20,.24)+vec3(.012,.004,.008))*(uAmb*1.2+uSunCol*.35),vWP);'); }; mt.customProgramCacheKey = () => 'ink' + k; if (!o.uniforms) inkM.set(k, mt); }
  const q = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, mt) : new THREE.Mesh(m.geometry, mt); if (m.isSkinnedMesh) { q.bind(m.skeleton, m.bindMatrix); q.frustumCulled = false; m.parent.add(q); } else m.add(q); q.castShadow = false; m.userData.ink = q; return q;
}
// Bones, in skinning order
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'armL', 'foreL', 'handL', 'legL', 'shinL', 'footL', 'shR', 'armR', 'foreR', 'handR', 'legR', 'shinR', 'footR', 'kneL', 'kneR', 'elbL', 'elbR'], BI = Object.fromEntries(BN.map((n, i) => [n, i]));
const TMPS = new THREE.Color(), TMPQ = new THREE.Color();
const FAB = {};
const WH = '#ffffff';
const LOOK = {
  tansy: { h: 1.18, hip: .555, th: .245, sh: .245, spine: .590, chest: .706, sho: .812, neck: .840, head: .864, HR: .141, sx: .092, ua: .142, fa: .134, skin: '#ffbf9f', i1: '#459557', i2: '#153c28', brow: '#5c2616', h1: '#7f301e', h2: '#c45c30', lash: '#2c1410', freck: 1, es: .86 },
  juniper: { h: 1.52, hip: .605, th: .272, sh: .268, spine: .645, chest: .78, sho: .905, neck: .938, head: .98, HR: .121, sx: .094, ua: .155, fa: .142, skin: '#ffc2a3', i1: '#6f62bd', i2: '#241c55', brow: '#2c1a20', h1: '#33202e', h2: '#684050', lash: '#211018', freck: 0, es: .82 },
  gran: { h: 1.4, hip: .55, th: .245, sh: .24, spine: .59, chest: .72, sho: .846, neck: .876, head: .900, HR: .131, sx: .104, ua: .14, fa: .13, skin: '#fcbea0', i1: '#6d86a0', i2: '#26323f', brow: '#8c8894', h1: '#aa939e', h2: '#fff2e8', lash: '#4a3338', freck: 0, old: 1, es: .76 }
};
// Points where triangles collapse still need a direction
export function fixN(g) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const l = n.getX(i) ** 2 + n.getY(i) ** 2 + n.getZ(i) ** 2; if (!(l > .01)) n.setXYZ(i, 0, 1, 0); } return g; }
// Lofted surfaces with bone weights and a sway amount per vertex ----------------------------
export class Skin {
  constructor(fab) { this.p = []; this.c = []; this.si = []; this.sw = []; this.wy = []; this.ix = []; this.uv = []; this.wl = []; this.no = []; this.cg = []; this.cape = null; this.fab = fab; this.wh = fab ? fab.white : [0, 0]; }
  // keys: [y, rx, rz, x, z]; resampled as a smooth curve
  loft(keys, o = {}) {
    const n = o.n || 18, sub = o.sub || (keys.length - 1) * 3, a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, tx = this.fab && o.tx, open = o.a0 !== undefined || !!tx, m = open ? n + 1 : n, base = this.p.length / 3, v = V(), C = new THREE.Color(), dir = o.dir || (keys[Math.min(1, keys.length - 1)][0] >= keys[0][0] ? 1 : -1);
    const K = keys.map(k => [k[0], k[1], k[2], k[3] || 0, k[4] || 0]), at = (t, q) => { const x = t * (K.length - 1), i = Math.min(K.length - 2, x | 0), f = x - i, a = K[Math.max(0, i - 1)][q], b = K[i][q], c = K[i + 1][q], d = K[Math.min(K.length - 1, i + 2)][q]; if (o.lin) return lerp(b, c, f); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - 3 * c + d - a) * f * f * f); };
    // Fabric: lay the garment out flat at its true size, have it painted once, then read positions back from that sheet
    let R = null, vl; if (tx) { const N = 120, l = [0]; let mc = 0; for (let i = 0; i <= N; i++) { const t = i / N, c = at(t, 1) + at(t, 2); mc = Math.max(mc, c); if (i) l.push(l[i - 1] + Math.hypot(at(t, 0) - at(t - 1 / N, 0), (c - at(t - 1 / N, 1) - at(t - 1 / N, 2)) / 2)); } const Lt = l[N]; vl = t => { const x = clamp(t) * N, i = Math.min(N - 1, x | 0); return lerp(l[i], l[i + 1], x - i) / Lt; }; R = this.fab.area(tx.n, mc * PI * (a1 - a0) / TAU * tx.d, Lt * tx.d, p => tx.f(Object.assign(p, tx.x)), a => { let k = a; if (!(o.a0 !== undefined)) { while (k < a0) k += TAU; while (k > a1) k -= TAU; } return 1 - (k - a0) / (a1 - a0); }, y => { let b = 0, bd = 9; for (let i = 0; i <= N; i++) { const t = i / N, d = Math.abs(at(t, 0) - y) - (at(t, 1) + at(t, 2)) * .02; if (d < bd) { bd = d; b = t; } } return vl(b); }, vl, tx.d); }
    if (o.cape) this.cape = { base, m, sub, n, open: o.cape > 1, a0, at, dy: o.dy, mod: o.mod };
    if (o.lap) (this.laps ||= []).push([base, 0, o.lap]);
    const put = (x, y, z, a, t) => { if (R) this.uv.push(...this.fab.uv(R, 1 - (a - a0) / (a1 - a0), vl(t))); else this.uv.push(...this.wh); v.set(x, y, z); if (o.m) v.applyMatrix4(o.m); this.p.push(v.x, v.y, v.z); const k = typeof o.col === 'function' ? o.col(a, t, v, C) || C : C.set(o.col || '#fff'); this.c.push(k.r, k.g, k.b); const w = o.b(v, a, t).filter(q => q[1] > .003).sort((p, q) => q[1] - p[1]).slice(0, 4); let s = 0; for (const q of w) s += q[1]; for (let i = 0; i < 4; i++) { this.si.push(w[i] ? w[i][0] : 0); this.sw.push(w[i] ? w[i][1] / s : 0); } this.wy.push(o.sw ? o.sw(t, a, v) : 0); if (o.cape) this.cg.push((a - a0) / (a1 - a0) * (o.cape > 1 ? (n / 2) / (n / 2 + 1) : 1), t); else this.cg.push(-1, 0); if (o.nm) this.no.push([this.p.length / 3 - 1, ...o.nm(v)]); };
    for (let i = 0; i <= sub; i++) { const t = i / sub, y = at(t, 0), rx = at(t, 1), rz = at(t, 2), x0 = at(t, 3), z0 = at(t, 4); for (let j = 0; j < m; j++) { const a = a0 + (a1 - a0) * j / n; const k = o.mod ? o.mod(a, t) : 1; let c = Math.cos(a), s = Math.sin(a); if (o.sq) { const e = o.sq; c = Math.sign(c) * Math.abs(c) ** e; s = Math.sign(s) * Math.abs(s) ** e; } put(x0 + c * rx * k, y + (o.dy ? o.dy(a, t) : 0), z0 + s * rz * k, a, t); } if (tx && o.a0 === undefined) this.wl.push(base + i * m, base + i * m + n); }
    for (let i = 0; i < sub; i++) for (let j = 0; j < n; j++) { const a = base + i * m + j, b = base + i * m + (j + 1) % m, c = a + m, d = b + m; if (dir > 0) this.ix.push(a, c, b, b, c, d); else this.ix.push(a, b, c, b, d, c); }
    const cap = (i, up) => { const y = at(i, 0), id = this.p.length / 3; put(at(i, 3), y + (o.dome || 0) * (up ? 1 : -1) * (i ? 1 : 1), at(i, 4), 0, i); const r = base + (i ? sub : 0) * m; for (let j = 0; j < n; j++) { const a = r + j, b = r + (j + 1) % m; if ((i ? 1 : -1) * dir > 0) this.ix.push(a, id, b); else this.ix.push(a, b, id); } }; if (o.cap0) cap(0, dir < 0); if (o.cap1) cap(1, dir > 0); if (o.lap) this.laps.at(-1)[1] = this.p.length / 3; return this;
  }
  // Any ready-made geometry, bound to one bone
  geo(g, bone, sw = 0) { g = g.index ? g : g; const P = g.attributes.position, b = this.p.length / 3, c = g.attributes.color; for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); if (c) this.c.push(c.getX(i), c.getY(i), c.getZ(i)); else this.c.push(1, 1, 1); this.uv.push(...this.wh); if (typeof bone === 'function') { const w = bone({ x: P.getX(i), y: P.getY(i), z: P.getZ(i) }), q = [0, 1, 2, 3]; this.si.push(...q.map(k => w[k]?.[0] || 0)); this.sw.push(...q.map(k => w[k]?.[1] || 0)); } else { this.si.push(BI[bone], 0, 0, 0); this.sw.push(1, 0, 0, 0); } this.wy.push(sw); this.cg.push(-1, 0); } if (g.index) for (const i of g.index.array) this.ix.push(b + i); else for (let i = 0; i < P.count; i++) this.ix.push(b + i); return this; }
  build() { const g = new THREE.BufferGeometry(), wl = this.wl || []; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setAttribute('sway', new THREE.Float32BufferAttribute(this.wy, 1)); if (this.cape) g.setAttribute('cg', new THREE.Float32BufferAttribute(this.cg, 2)); if (this.fab) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < wl.length; i += 2) { const a = wl[i], b = wl[i + 1], v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } for (const [i, x, y, z, w] of this.no || []) if (w > 0) { const v = V(x, y, z).normalize(), q = V(N.getX(i), N.getY(i), N.getZ(i)).lerp(v, w).normalize(); N.setXYZ(i, q.x, q.y, q.z); } return fixN(g); }
}
const SWAY = `transformed.xz+=uSwB.xz*sway; transformed.y+=uSwB.y*sway*.6; { float fa=atan(position.z,position.x); transformed.xz+=normalize(position.xz+.0001)*sway*(sin(fa*5.+uTime*3.1)*.012+sin(fa*3.-uTime*4.7)*.009)*uFl; } if(uRn>0.){ float bk=smoothstep(-.05,.11,position.z)*sway; transformed.z+=uRn*bk*(.150+.018*sin(uTime*8.6+position.x*16.)); transformed.y+=uRn*bk*(.075+.020*sin(uTime*8.6+position.x*22.+1.)); }`;
// Face: eyes, brows, mouth and blush as smooth shapes, so every feeling can blend into the next
const FACE = `uniform vec4 uEy,uGz,uBr,uMo,uFx;uniform vec3 uSk,uI1,uI2,uBC,uLC;uniform float uOld,uFreck,uFr,uEs,uTear;varying vec3 vHP;varying vec3 vCam;
float gFE=1.,gND=1.;
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,d);}
// The lash roots ride the same curve as the lid, even mid-blink.
float lidSlant(float op){return .016-.045*uOld-uBr.y*.030*smoothstep(.2,.6,op);}
float upperLid(float t,float a,float op){
  // The outer corner stays put while the two lids slide over the eye.
  float shut=mix(-.011-.070*a*a,.10*a*a-.015,uEy.z)+.009*t;
  float arch=(.232-.074*uOld+.03*uEy.w+.058*uGz.y)*a*(1.+.29*(1.-a));
  return mix(shut,arch+t*lidSlant(op),op);
}
vec3 faceCol(vec3 q){ vec2 p=vec2(atan(q.x,-q.z)*.94,q.y); vec3 c=uSk; float aa=clamp(max(fwidth(p.x),fwidth(p.y))*.58,.001,.022); float s=p.x<0.?-1.:1.,ax=abs(p.x); vec3 sha=uSk*vec3(.88,.62,.58); float va=atan(vCam.x,-vCam.z),sv=va*s,profile=smoothstep(.34,1.56,abs(va)),ex0=.352+.253*smoothstep(.48,1.65,sv)*(1.-uOld)-.024*uOld-.035*smoothstep(.25,.95,-sv)*(1.-uOld),ew=1.+.25*smoothstep(.65,1.6,sv)*(1.-.5*uOld),far=smoothstep(-1.05,-.92,sv);
  c=mix(c,uSk*vec3(1.,.86,.80),smoothstep(-.35,-.95,q.y)*.35); c=mix(c,sha,smoothstep(.98,1.22,ax+.10*q.y)*.55); c=mix(c,sha,smoothstep(-.86,-1.0,q.y)*.5);
  { float fy=.47+.035*sin(p.x*13.+1.)+.02*sin(p.x*29.)-uFr*.10*ax*ax; c=mix(c,sha,smoothstep(fy-.02-aa,fy+.035+aa,p.y)*.75*step(0.,uFr)); c=mix(c,sha,smoothstep(.72,1.02,ax+.04*sin(p.y*7.))*smoothstep(-.85,-.3,p.y)*.30); }
  // Pull the wash and the little brush strokes up with the cheek.
  vec2 cheekAt=vec2(.535+.163*profile,-.324+.043*uEy.z+.019*uMo.x);
  vec2 h=vec2(ax,p.y)-cheekAt;
  vec2 ck=h/vec2(.274,.143);
  float bl=exp(-dot(ck,ck)*1.24)*(1.-.60*uGz.w);
  c=mix(c,vec3(1.,.252,.153),bl*(.29+.38*uFx.x));
  float st=0.;
  for(int i=-1;i<=1;i++){
    float fi=float(i);
    vec2 o=h-vec2(fi*.054,.009*fi);
    st=max(st,ln(abs(o.x-o.y*.37),.006,aa*1.6)*(1.-smoothstep(.023,.044,abs(o.y)+.009*abs(fi))));
  }
  c=mix(c,vec3(.72,.119,.078),st*smoothstep(.12,.92,uFx.x)*.54*(1.-uOld));
  if(uFreck>.5){
    // A few freckles, with different placement on either side.
    vec2 g=(vec2(ax-.47-.124*profile,p.y+.30))*vec2(10.,9.);
    vec2 id=floor(g)+s*4.,f=fract(g)-.5;
    float r=h21(id+3.);
    float speck=ln(length(f+vec2(h21(id)-.5,h21(id+7.)-.5)*.55),.090+.071*r,.058+aa*8.);
    c=mix(c,vec3(.49,.147,.08),speck*step(.35,r)*bl*.57);
  }
  // In a close profile the lens sees the eye from a much steeper angle
  // than the centre of the skull. Reveal the iris with the near cheek.
  float rake=smoothstep(1.09,1.60,sv)*(1.-smoothstep(2.3,6.3,length(vCam)));
  // Gran's eyes stay within the wire frames until the lens turns edge-on.
  ex0+=.089*rake+.106*uOld*smoothstep(1.04,1.65,sv);
  vec2 e=vec2((ax-ex0)/ew,p.y+.072)/uEs; aa=min(aa/uEs,.034);
  float op=s<0.?uEy.x:uEy.y, w=.170-.012*uOld;
  float t=clamp(e.x/w,-1.,1.),a=sqrt(max(0.,1.-t*t));
  float up=upperLid(t,a,op);
  // Both lids meet at the canthi, even when the brow slopes or the eyes
  // look down. Keep the bottom lid lower than the lash on a partial blink.
  float lower=-(.183-.046*uOld)*a*(1.+.2*(1.-a))+(.064*uEy.z+.033*uGz.y)*a;
  lower+=t*mix(-.006,lidSlant(op),smoothstep(.72,1.,abs(t)));
  float lo=mix(upperLid(t,a,0.),lower,op);
  float rim=ln(abs(e.x),w,aa);
  float ins=smoothstep(-aa,aa,up-e.y)*smoothstep(-aa,aa,e.y-lo)*rim*gFE*smoothstep(.01,.04,up-lo);
  vec3 c0=c;
  c=mix(c,uSk*vec3(.92,.70,.64),.26*exp(-dot(vec2(e.x,e.y-.02)/vec2(.25,.26),vec2(e.x,e.y-.02)/vec2(.25,.26))*1.4));
  if(ins>0.){
    vec3 y=mix(vec3(1.,.986,.96),vec3(.65,.65,.79),(1.-smoothstep(.024,.10,up-e.y))*.8);
    // A close gaze brings both pupils towards the nose. Ease the effect
    // in profile so the visible iris stays under its lid at grazing angles.
    float inward=.010+.019*profile+.017*uFx.y*(1.-.65*profile);
    float aim=mix(uGz.x*s*.054-inward,.01+uGz.x*s*.030,rake);
    vec2 g=vec2(e.x-aim,e.y-(uGz.y*.054+.012));
    vec2 r=vec2(.112,.177)*uGz.z*(1.-.16*uOld);
    float d=length(g/r), v=g.y/r.y;
    vec3 ir=mix(uI1,uI2,smoothstep(-.38,.39,v));
    // A tinted reflection below the pupil and a narrow band of window
    // light sit inside the dark rim. The upper lid shadows both.
    vec2 pool=(g/r+vec2(.08*s,.625))/vec2(.84,.325);
    vec3 light=mix(vec3(.126,.095,.18),vec3(.166,.105,.009),uFreck);
    ir=mix(ir,uI1*1.48+light,(1.-smoothstep(.10,1.,dot(pool,pool)))*.9*(1.-.65*uGz.w));
    float an=atan(g.y,g.x+1e-5);
    ir*=1.+.105*sin(an*19.+sin(an*5.)*2.)*smoothstep(.4,.7,d)*(1.-smoothstep(.003,.012,aa));
    ir=mix(ir,uI2*.30,smoothstep(.84,.98,d));
    float pupil=length(g/(r*vec2(1.,1.04)))-uFx.z;
    ir=mix(ir,vec3(.016,.009,.013),1.-smoothstep(.48,.56,pupil));
    y=mix(y,ir,ln(d,1.,aa*6.));
    y=mix(y,y*vec3(.52,.50,.62),1.-smoothstep(.026,.071,up-e.y));
    vec2 hq=vec2(g.x*s+.014*uGz.x,g.y+.010*uGz.y);
    float h1=length((hq-vec2(-.037,.067))/vec2(1.,1.25));
    float h2=length(hq-vec2(.042,-.074));
    float hs=smoothstep(.16,.44,gND)*(1.-.86*uGz.w);
    float glass=(1.-smoothstep(.015,.054,abs(hq.y-.067-.15*hq.x)))*ln(d,.93,aa*7.);
    y=mix(y,vec3(.42,.44,.65),glass*.20*hs);
    y=mix(y,vec3(1.50,1.42,1.27),ln(h1,.028,aa)*hs);
    y=mix(y,vec3(1.18,1.24,1.35),ln(h2,.011+.016*uFx.w,aa)*.88*hs);
    y=mix(y,vec3(1.25,1.3,1.4),ln(length(hq-vec2(-.052,-.052)),.013,aa)*uFx.w);
    float wet=(1.-smoothstep(.004,.034+uFx.w*.02,e.y-lo))*(1.-smoothstep(.5,.95,abs(t)));
    y=mix(y,vec3(1.35,1.4,1.5),wet*uFx.w*(.65+.35*sin(e.x*60.+uTime*5.)));
    c=mix(c,y,ins);
  }
  // lashes and lids
  {
    float th=mix(.012,.031,smoothstep(-1.,.5,t))*mix(.73,1.,op);
    // Let the stroke taper at the tear duct, with a soft corner on the
    // heavier outside lash. Narrow poses retain their outline.
    float en=1.-smoothstep(w-.008-aa,w+.005+aa,abs(e.x));
    float dd=abs(up-e.y)*mix(1.,.56,smoothstep(.75,1.,abs(t))*min(op,1.));
    th*=mix(.42,1.,smoothstep(-1.,-.59,t))*mix(.65,1.,1.-smoothstep(.82,1.,t));
    c=mix(c,uLC,ln(dd,th,aa*1.4)*en);
    for(int i=0;i<2;i++){
      float fi=float(i), tx=.92-.14*fi;
      vec2 rt=vec2(w*tx,upperLid(tx,sqrt(1.-tx*tx),op));
      vec2 fk=e-rt,dr=normalize(vec2(1.,mix(-.27,.36,op)+.38*fi));
      float ln0=(.057-.010*fi)*(1.-.55*uOld)*mix(.76,1.,op);
      float fa=dot(fk,dr),fb2=abs(dot(fk,vec2(-dr.y,dr.x))-fa*fa*2.4);
      float width=(.015-.003*fi)*(1.-.30*uOld)*sqrt(max(0.,1.-clamp(fa/ln0,0.,1.)));
      c=mix(c,uLC,ln(fb2,width,aa)*smoothstep(-.014,.0,fa)*step(fa,ln0));
    }
    float lowerInk=ln(abs(e.y-lo),.0055,aa*1.3)*rim*op;
    c=mix(c,mix(uLC,uBC,.38),lowerInk*(.19+.49*smoothstep(-.42,.8,t)));
    c=mix(c,uSk*vec3(.70,.42,.36),ln(abs(e.y-up-.053),.006,aa*1.4)*(1.-smoothstep(.5,.95,abs(t)))*.5*op);
  }
  // brows
  { float bx=(e.x+.004-.012*uOld)/(.207+.063*uOld); float by=.337+.086*uOld-.105*uOld*max(bx,0.)*bx+(uBr.x+s*uBr.w)*.075-uBr.y*bx*.066+max(uBr.y,0.)*.020*smoothstep(-.2,-1.,bx)+(1.-bx*bx)*.048*(1.+uBr.z)-smoothstep(0.,1.2,bx)*.024; float bw=(.028+.010*uOld)*sqrt(max(0.,1.-bx*bx))*mix(1.17,.36,smoothstep(-.42,1.,bx)); c=mix(c,uBC,ln(abs(e.y-by),bw,aa*2.2)*step(abs(bx),1.)*.9); }
  c=mix(c0,c,far); // seen from the side, the eye round the corner is not drawn
  // nose: the form does most of the work
  { vec2 n=p-vec2(.0,-.310); c=mix(c,uSk*vec3(.80,.42,.35),exp(-dot(n/vec2(.066,.020),n/vec2(.066,.020)))*.75); vec2 b=p-vec2(.045,-.215); c=mix(c,sha,exp(-dot(b/vec2(.030,.075),b/vec2(.030,.075)))*.40); vec2 h=p-vec2(-.016,-.217); c+=vec3(.15,.12,.10)*exp(-dot(h/vec2(.022,.040),h/vec2(.022,.040))); c=mix(c,vec3(.95,.36,.28),exp(-dot((p-vec2(0.,-.245))/vec2(.09,.05),(p-vec2(0.,-.245))/vec2(.09,.05)))*.16); }
  // As the cheek turns away, project the lips across the face. In profile
  // let the silhouette cut through the opening, even for a narrow vowel.
  {
    vec3 under=c;
    float yaw=clamp(va,-1.62,1.62), side=sign(va);
    float turn=smoothstep(.40,1.54,abs(va));
    float openness=clamp(uMo.z,0.,1.), sm=uMo.x;
    float grin=clamp(sm,0.,1.);
    float mw=max(.026,uMo.y*mix(1.,.68,uMo.w)*(1.-.065*uOld*grin));
    float proj=q.x*cos(yaw)+(q.z+.905)*sin(yaw)-side*turn*(.199+.012*uOld);
    float x=mix(p.x,proj,smoothstep(.32,.97,abs(va)));
    float width=mw*mix(1.,.66-.10*openness+.16*uMo.w,turn);
    float atEdge=smoothstep(.88,1.33,abs(va));
    // The eye direction at the lips differs from that at the head pivot
    // in close-ups. Measure from the jaw along the local screen horizontal.
    vec2 horizontal=normalize(vec2(-vCam.z-.92,max(abs(vCam.x),.0001)));
    float jaw=.92+.01*uFreck+.008*uOld+.27*clamp(q.y+.51,-.22,.015);
    float inset=dot(vec2(q.x*side,q.z),horizontal)+jaw;
    // Keep the near corner on the cheek as the camera goes behind it.
    float shorten=1.-.45*smoothstep(.18,.53,-horizontal.x);
    x=mix(x,side*(inset-(.023+.19*mw)*shorten),atEdge);
    width=mix(width,(.028+.62*mw)*shorten,atEdge);
    float mt=x/width, cheek=mt*side;
    float arc=sqrt(max(0.,1.-mt*mt)), edge=1.-arc*arc;
    float y=p.y+.542+.011*uOld-turn*(.016+(.020*sm+.009*uMo.w)*cheek);
    float tremble=.006*uFx.w*step(sm,0.)*sin(x*48.+sin(uTime*7.)*2.2)*sin(uTime*11.);
    // Let the corners lift and the upper lip flatten into a broad smile.
    // The softer lower curve keeps the jaw round as the mouth opens.
    float lip=sm*mix(.074,.035,openness)*edge*(1.-.48*turn)-sm*.020+tremble;
    lip+=grin*mt*(.004-.010*uFreck)*(1.-turn);
    // A shallow dip at the centre of the resting lip, fading into the
    // near cheek in profile. Keep the corners level with the centre.
    float rest=(1.-smoothstep(.03,.35,abs(sm)))*(1.-openness)*(1.-turn);
    lip+=rest*edge*(1.-edge)*(.024+mt*(.014-.028*uFreck));
    float tp=lip+uMo.z*mix(.036,.084,uMo.w)*arc;
    float depth=mix(.181+grin*(.022+.014*uFreck-.041*uOld),.120,uMo.w);
    float bt=lip-uMo.z*depth*pow(arc,1.1-.22*grin-.10*turn)*(1.-.15*turn);
    float inkAA=clamp(fwidth(y)*.62,.003,.017);
    float fade=1.-smoothstep(.98,1.06+inkAA,abs(mt));
    float inside=smoothstep(-inkAA,inkAA,min(tp-y,y-bt))*fade*smoothstep(.01,.09,uMo.z);
    float v=clamp((tp-y)/max(tp-bt,.005),0.,1.);
    vec3 mouth=mix(vec3(.155,.020,.018),vec3(.47,.065,.048),v);
    float tongue=smoothstep(.56,.68,v-.22*edge)*smoothstep(.18,.59,uMo.z);
    mouth=mix(mouth,mix(vec3(.73,.16,.125),vec3(1.,.33,.23),v),tongue);
    float teeth=tp-uMo.z*(.044+.015*grin)*(1.-.56*edge)*(1.-.21*turn);
    float ivory=smoothstep(-inkAA,inkAA,y-teeth)*(1.-uMo.w)*smoothstep(.21,.52,uMo.z);
    mouth=mix(mouth,vec3(1.,.95,.80)*(1.-.22*edge),ivory*(1.-smoothstep(.78,.97,abs(mt)))*(1.-turn*smoothstep(.23,.82,cheek)));
    c=mix(c,mouth,inside);
    // Let the lower ink join the upper line continuously as the lips meet.
    float ed=min(abs(y-tp),abs(y-bt)*1.28);
    float stroke=ln(ed,.0105*(1.-.49*edge),inkAA)*fade;
    // At the corners the outline runs vertically. Measure the distance
    // across the mouth there, so a laugh still has a single tapered line.
    stroke=max(stroke,inside*smoothstep(.91-inkAA/width,1.,abs(mt))*.88);
    c=mix(c,vec3(.21,.044,.028),stroke);
    vec2 co=vec2(abs(mt)-.97,(y-lip)*7.);
    c=mix(c,vec3(.40,.095,.05),exp(-dot(co,co)*40.)*.39*grin);
    vec2 lp=vec2(x,y-bt+.045);
    c=mix(c,uSk*vec3(.92,.62,.56),exp(-dot(lp/vec2(.10,.022),lp/vec2(.10,.022)))*.42*arc);
    c=mix(under,c,mix(smoothstep(.02,.18,gND),1.,atEdge)*(1.-smoothstep(.77,.91,ax-.3*atEdge))*(1.-smoothstep(1.65,1.91,abs(va))));
  }
  if(uOld>.5){
    vec3 wr=uSk*vec3(.76,.50,.42);
    for(int i=0;i<3;i++){ float fi=float(i); vec2 o=vec2(ax-.56,p.y+.055+fi*.042-.02); c=mix(c,wr,ln(abs(o.y-o.x*(.30-fi*.34)),.0055,aa*1.5)*smoothstep(0.,.02,o.x)*smoothstep(.15,.05,o.x)*.6); }
    // Keep the smile crease on the cheek as the lip shifts toward the profile.
    vec2 o=vec2(ax-.241+(p.y+.42)*.30,p.y+.44);
    c=mix(c,wr,ln(abs(o.x),.0065,aa*1.6)*(1.-smoothstep(.05,.125,abs(o.y)))*.52*(1.-smoothstep(.22,.86,abs(va))));
    for(int i=0;i<2;i++){ float fi=float(i); c=mix(c,wr,ln(abs(p.y-.355-.075*fi-.02*cos(p.x*(5.+fi*2.)+fi)),.006,aa*1.5)*smoothstep(.40-.12*fi,.2,ax)*.6); }
    c=mix(c,wr,ln(abs(e.y+.215-e.x*.06+.02*(1.-t*t)),.006,aa*1.6)*step(abs(t),.96)*.42);
  }
  // A tear wells at the lower lid, then runs over the cheek. Its root
  // follows the eye around the face, but stays down through a blink.
  if(uTear>0. && far>0.){
    float delay=s>0.?.06+.42*uFreck:.69-.61*uFreck;
    float age=max(0.,uTear-delay);
    float ph=fract(age*(.31-.043*uOld+.027*s));
    float fade=smoothstep(.71,.98,uFx.w)*smoothstep(.0,.095,ph)*(1.-smoothstep(.77,.94,ph))*far*gFE;
    float run=clamp((ph-.09)*1.38,0.,1.);
    float travel=run*run*(.56-.064*uOld);
    float root=ex0+ew*w*uEs*.40;
    float down=-.072-uEs*(.142-.032*uOld)-p.y;
    float path=clamp(down,0.,travel);
    float dx=ax-root-path*(.20-.32*path);
    vec2 d=vec2(dx,down-travel);
    float r=length(d*vec2(1.,d.y<0.?.51:.93));
    float droplet=ln(r,.028,aa);
    float trail=ln(abs(dx),.011,aa)*smoothstep(0.,.04,down)*(1.-smoothstep(travel,travel+.01,down));
    float glint=ln(length(d-vec2(.008,.009)),.012,aa);
    c=mix(c,c*vec3(.90,1.06,1.23)+vec3(.08,.13,.16),trail*fade*.74);
    c=mix(c,vec3(.77,.91,1.12)+glint*.80,droplet*fade*.77);
  }
  return c; }`;
// A soft fill so people always read clearly against the scene
// Fill light, then a soft shoulder so sunlit cloth and hair keep their colour
export const KNEE = `{ float mx=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(mx>.80) outgoingLight*=(.80+(mx-.80)/(1.+(mx-.80)*2.1))/mx; }`;
// Shadows on yellow and orange lean toward warm red-orange, as paint does, never toward olive
export const WARM = `{ vec3 dc=max(diffuseColor.rgb,0.); float ye=clamp((min(dc.r,dc.g*1.5)-dc.b*1.4)*2.2,0.,1.); float l0=dot(outgoingLight,vec3(.3,.59,.11)),l1=dot(dc,vec3(.3,.59,.11))+.001; float k=l0/l1; vec3 wm=dc*vec3(1.16,.82,.60)*k*1.14; outgoingLight=mix(outgoingLight,wm,ye*smoothstep(.85,.35,k)*.7); }`;
const FILL = `outgoingLight+=diffuseColor.rgb*(uAmb*.20+uSunCol*.045);` + WARM + KNEE;
// How a background painter would light a figure: flat local colour, one crisp warm shadow and a pale edge where the light catches.
// The colour of the hour tints them, but they always stay readable. t: 0 cloth, 1 skin, 2 hair
const CEL = (t, rimC, rimK) => `{ vec3 A=max(diffuseColor.rgb,0.),W3=vec3(.333); float sl=max(dot(uSunCol,W3),.001); vec3 dd=reflectedLight.directDiffuse; float dl=dot(dd,W3)/max(dot(A,W3)*sl,.002);
  vec3 sdv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float nl=dot(normal,sdv); float k=smoothstep(${t === 3 ? '.02,.13' : t === 1 ? '.17,.29' : '.30,.42'},dl);
  vec3 E=uSunCol*.62+uAmb*.62; float el=dot(E,W3); vec3 tn=mix(vec3(1.),E/max(el,.001),.22)*clamp(mix(1.,el/.95,.62),.50,1.10); vec3 sh=mix(vec3(1.),uAmb/max(dot(uAmb,W3),.001),.30);
  bool rm=abs(vWP.x)<5.93&&abs(vWP.z)<4.43&&vWP.y>12.5&&vWP.y<16.17; if(rm){ vec3 q=vWP-vec3(0.,15.1,0.),nW=normalize((vec4(normal,0.)*viewMatrix).xyz); float lw=dot(nW,-normalize(q))*.5+.5; k=smoothstep(.42,.54,lw); tn=vec3(1.04,.92,.76)*(.80+.24*lw); sh=vec3(1.,.90,.86); }
  vec3 dk=A*sh*${t & 1 ? 'vec3(.88,.73,.64)' : t === 2 ? 'vec3(.70,.62,.66)' : 'vec3(.80,.745,.67)'}; dk=mix(dk,dk*dk/max(max(dk.r,max(dk.g,dk.b))  ,.02),.12); vec3 cl=mix(dk,A,k)*tn;
  float fr=1.-abs(dot(normalize(vViewPosition),normal)); float rl=smoothstep(${t === 2 ? '.70,.77' : t ? '.66,.74' : '.85,.91'},fr+.10*k)*smoothstep(-.05,.35,nl)*(rm?0.:1.)*mix(.35,1.,k)${t === 2 ? '*(vLk.x>0.?mix(.16,1.,smoothstep(.11,.38,vLk.w)):.15)*smoothstep(-.15,.35,vHq.z/uHr.y+max(0.,(vHq.y-uHr.x)/uHr.y))' : ''}; vec3 rc=mix(A,${t === 2 ? `mix(A*2.3+vec3(.035,.018,.020),vec3(${rimC}),smoothstep(.04,.16,dot(A,W3)))` : t ? `vec3(${rimC})` : `mix(A*1.3,vec3(${rimC}),.45)`},.72)*mix(vec3(1.),uRimCol/max(dot(uRimCol,W3),.001),.35); cl=mix(cl,rc*max(tn.g,.75)*1.10,rl*${rimK}${t === 2 ? '*mix(.42,1.,smoothstep(.05,.22,dot(A,W3)))*mix(1.,.40,smoothstep(.45,.75,dot(A,W3)))' : ''});
  cl+=max(dd-A*uSunCol*1.12,0.)*.45+A*uFlash*.6; outgoingLight=cl; }`;
// Faces get a little of their own light when the sky goes dark, the way a painter would
const FACEFILL = `{ float dk=1.-smoothstep(.35,1.1,dot(uAmb+uSunCol*.5,vec3(.333))); outgoingLight+=diffuseColor.rgb*(uAmb*(.20+.30*dk)+vec3(.16,.11,.085)*dk+uSunCol*.045); outgoingLight*=vec3(1.10,1.03,1.01); }` + KNEE.replaceAll('.80', '.90');
const SKINLIT = `{ vec3 sd=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float nl=dot(normal,sd); outgoingLight+=diffuseColor.rgb*uSunCol*vec3(.30,.075,.035)*exp(-nl*nl*14.)*.8; outgoingLight+=diffuseColor.rgb*vec3(.055,.018,.012); }`;
// Head shapes, by height: [y, half width, front, back] with y = 0 between the eyes and the chin near -1
const HEADS = {
  tansy: [[.2, .985, .965, 1.02], [-.02, .970, .945, 1.0], [-.22, .955, .915, .93], [-.42, .920, .905, .78], [-.57, .832, .903, .60], [-.70, .674, .867, .38], [-.81, .505, .811, .12], [-.90, .358, .75, -.14], [-.965, .22, .685, -.30]],
  juniper: [[.2, .960, .96, 1.02], [-.02, .93, .945, 1.0], [-.22, .890, .915, .92], [-.42, .815, .90, .78], [-.58, .725, .887, .60], [-.73, .552, .835, .36], [-.86, .392, .780, .06], [-.965, .240, .70, -.22], [-1.03, .165, .64, -.36]],
  gran: [[.2, .97, .955, 1.02], [-.02, .95, .94, 1.0], [-.22, .93, .92, .93], [-.42, .880, .915, .80], [-.58, .780, .89, .64], [-.72, .620, .845, .44], [-.84, .445, .80, .18], [-.95, .295, .79, -.12], [-1.04, .24, .735, -.30]]
};
function headGeo(who) {
  const T = HEADS[who], N = 88, M = 76, P = [], ix = [], nb = [], yb = T[T.length - 1][0], old = who === 'gran', kid = who === 'tansy', G = (a, w) => Math.exp(-(a * a) / (w * w));
  const at = y => { let i = 0; while (i < T.length - 2 && T[i + 1][0] > y) i++; const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], f = clamp((b[0] - y) / (b[0] - c[0])); return [1, 2, 3].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - 3 * c[q] + d[q] - a[q]) * f * f * f)); };
  for (let i = 0; i <= M; i++) {
    const t = i / M; let y, w, f, b; if (t < .36) { const c = Math.sin(t / .36 * PI / 2), u = Math.cos(t / .36 * PI / 2); y = .2 + .87 * u; w = T[0][1] * c; f = T[0][2] * Math.pow(c, .92); b = T[0][3] * c; } else { const u = Math.sin((t - .36) / .64 * PI / 2); y = lerp(.2, yb, u); [w, f, b] = at(y); const e = clamp((u - .9) / .1), rd = Math.sqrt(Math.max(0, 1 - e * e)), zc = (b - f) / 2, d = (b + f) / 2; w *= lerp(.0, 1, rd); f = d * rd - zc; b = d * rd + zc; }
    const zc = (b - f) / 2, d = (b + f) / 2; for (let j = 0; j <= N; j++) {
      // finer spacing across the face
      const v = j / N * 2 - 1, th = (v * .62 + v * v * v * .38) * PI, sx = Math.sin(th), cz = -Math.cos(th), fr = cz < 0, e = fr ? .87 : 1; let x = Math.sign(sx) * Math.abs(sx) ** e * w, z = zc + Math.sign(cz) * Math.abs(cz) ** (fr ? .93 : 1) * d; const px = Math.atan2(x, -z) * .94, ax = Math.abs(px); let q = 0;
      if (z < .1) {
        const nw = lerp(.040, kid ? .066 : .068, smooth(.035, -.225, y)), np = Math.pow(smooth(.095, -.235, y), 1.55) * smooth(-.420, -.225, y);
        q += G(px, nw * 1.12) * np * (kid ? .124 : old ? .163 : .142) + G(ax - .062, .035) * G(y + .280, .035) * .018;
        q -= .022 * G(ax - .38, .20) * G(y + .05, .15);
        q += .034 * G(ax - .54, .24) * G(y + (old ? .47 : .42), .17);
        // A shallow trough separates the two lip ridges on the silhouette.
        const m = G(px, .15), lip = y + (old ? .553 : .542);
        q += m * ((kid ? .013 : .016) * G(lip - .039, .047) +
          (kid ? .011 : .014) * G(lip + .057, .045) - .004 * G(lip, .032)) + .017 * G(px, .30) * G(y + .56, .17) - .008 * G(px, .20) * G(y + .755, .060);
        q -= .010 * G(px, .05) * G(y + .40, .03);
        q += .022 * G(ax - .36, .26) * G(y - .17, .10);
        q += (kid ? .029 : .035) * G(px, .15) * G(y + (kid ? .85 : .97), .080);
        q += .020 * G(px, .55) * G(y - .42, .20);
        q -= .016 * G(px, .10) * G(y - .03, .07);
      }
      const L = Math.hypot(x, z) || 1; const jw = smooth(-.30, -.98, y) * smooth(-.42, .30, z); P.push((x + x / L * q * .55) * (1 - .10 * jw), y + q * .055 * smooth(-.32, -.22, y) * smooth(.12, .05, ax) + jw * (kid ? .22 : old ? .20 : .26), z + z / L * q); nb.push(x / (w + .15) ** 2, (y + .02) * .9, z / (d + .1) ** 2); } }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal, v = V(), o = V();
  for (let i = 0; i <= M; i++) { const a = i * (N + 1), b = a + N; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  for (let i = 0; i < n.count; i++) { o.set(nb[i * 3], nb[i * 3 + 1], nb[i * 3 + 2]).normalize(); v.set(n.getX(i), n.getY(i), n.getZ(i)); if (i <= N) v.set(0, 1, 0); if (i >= M * (N + 1)) v.set(0, -1, 0); v.lerp(o, .60).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return paint(g, '#fff');
}
// Shape keys stay in head space. The face shader draws on the resting surface,
// so the lower lip, cheek paint, ink silhouette and shadow follow the same jaw.
function expressiveHead(who) {
  const g = headGeo(who), p = g.attributes.position;
  const jaw = new Float32Array(p.count * 3), cheeks = new Float32Array(p.count * 3);
  const lips = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Hinge below the ears. Keep the bridge, upper lip and neck fixed.
    const lower = smooth(-.48, -.85, y) * smooth(-.02, -.68, z);
    jaw[i * 3 + 1] = .081 * z * lower;
    jaw[i * 3 + 2] = -.051 * (y + .36) * lower;
    const cheek = smooth(-.20, -.30, y) * smooth(-.70, -.46, y) *
      smooth(.10, .51, Math.abs(x)) * smooth(-.12, -.64, z);
    // A smile pulls the mouth corners back and up against the lifted cheeks.
    const corner = smooth(.09, .205, Math.abs(x)) * smooth(.38, .23, Math.abs(x)) *
      smooth(.14, .018, Math.abs(y + .52)) * smooth(-.5, -.80, z);
    cheeks[i * 3] = x * (.025 * cheek + .065 * corner);
    cheeks[i * 3 + 1] = .033 * cheek + .013 * corner;
    cheeks[i * 3 + 2] = -.022 * cheek + .013 * corner;
    // Rounded vowels and whistles gather the mouth corners and push the
    // lips forward a few millimetres, without moving the nose or chin.
    const round = smooth(.29, .035, Math.abs(x)) * smooth(.18, .03, Math.abs(y + .54)) * smooth(-.56, -.84, z);
    lips[i * 3] = -.11 * x * round;
    lips[i * 3 + 2] = -.026 * round;
  }
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [jaw, cheeks, lips].map(a => new THREE.BufferAttribute(a, 3));
  return g;
}
// An ear: a cupped hollow, the fold inside the rim, the rolled rim itself and a soft lobe, closing on to the head behind
function earGeo(s, r, y, skin) {
  const A = 36, B = 16, P = [], C = [], ix = [], k = new THREE.Color(), sk = col(skin), dp = col(skin).multiply(col('#e79a86')), G = (a, w) => Math.exp(-(a * a) / (w * w));
  for (let i = 0; i <= B + 4; i++) for (let j = 0; j < A; j++) {
    const back = i > B, q = back ? 1 - (i - B) * .13 : i ? .20 + .80 * (i - 1) / (B - 1) : 0, a = j / A * TAU, ca = Math.cos(a), sa = Math.sin(a), W = .172 * (1 + .16 * sa) * (ca < 0 ? .80 : 1.06), H = sa > 0 ? .250 : .240 - .02 * Math.abs(ca), ex = ca * W * q, ey = sa * H * q + .01, lobe = smooth(-.55, -.95, sa), front = smooth(-.55, -.98, ca), rim = (1 - .85 * front) * (1 - .75 * lobe);
    let ez = -.016 * G(q * W, .074) * (1 - lobe * .6) + .030 * G(q - .62, .13) * (1 - front) * (1 - .6 * lobe) * smooth(-.9, .1, ca * .6 + .4 * Math.abs(sa)) - .020 * G(q - .77, .08) * rim + .046 * G(q - .915, .095) * rim + .026 * lobe * G(q - .8, .30) + .034 * front * G(q - .45, .16) * G(sa, .35); if (back) ez = -.022 * (i - B) - .012; else if (i === B) ez -= .012;
    ez += ex * .55 + .012; P.push(s * r * (.995 + ez), y + r * ey, r * (.045 + ex)); const d = clamp((.012 + ex * .55 - ez) * 17 + .55 * G(q * W, .066)) * (back ? 0 : 1); k.copy(sk).lerp(dp, d * .75); C.push(k.r, k.g, k.b); }
  for (let i = 0; i < B + 4; i++) for (let j = 0; j < A; j++) { const c = (i + 1) * A + j, d = (i + 1) * A + (j + 1) % A, a = i ? c - A : 0, b = i ? d - A : 0; if (i) { if (s > 0) ix.push(a, b, c); else ix.push(a, c, b); } if (s > 0) ix.push(b, d, c); else ix.push(b, c, d); } // one point in the middle
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g;
}
// The end of a lock swept to one side: hollow along one edge, full along the other, like a brush stroke. f runs across the lock, m is where its tip lies
const tipOf = (f, m) => { const l = f < m, t = l ? f / m : (1 - f) / (1 - m), hol = m > .5 === l; return Math.pow(t, hol ? 1.55 : .62); };
// One lock of hair: a tapering, slightly flattened loft that hugs the head and then falls free
export function lock(pts, w, th, o = {}) {
  const c = new THREE.CatmullRomCurve3(pts), S = (o.s || 11) + 2, N = 10, P = [], C = [], L = [], ix = [], id = R0(), a = V(), t = V(), out = V(), sd = V(), k = new THREE.Color(), k1 = col(o.c1), k2 = col(o.c2), tone = rr(-.07, .07), st0 = o.st ?? .13;
  for (let i = 0; i <= S; i++) { const u = i / S; c.getPointAt(u, a); c.getTangentAt(u, t); out.copy(a).sub(o.o || V(0, 0, 0)); out.addScaledVector(t, -out.dot(t)).normalize(); sd.crossVectors(t, out).normalize(); const tw = (o.tl || 0) * smooth(0, .25, u) + (o.tw || 0) * u; if (tw) { sd.applyAxisAngle(t, tw); out.applyAxisAngle(t, tw); } const pr = o.th ? Math.pow(Math.max(0, Math.sin(PI * Math.min(1, st0 + u * (1.005 - st0)))), .74) * (1 - .22 * u) : Math.min(1, .45 + st0 * 2 + u * 2.4) * Math.pow(Math.max(0, 1 - Math.pow(clamp((u - .34) / .66), 1.7)), .86); const fi = o.st < .05 ? smooth(0, .42, u) : 1, W = w * pr * fi + .0016, H = th * pr * fi + .0016; for (let j = 0; j < N; j++) { const q = j / N * TAU, cs = Math.cos(q), sn = Math.sin(q); P.push(a.x + sd.x * cs * W + out.x * sn * H, a.y + sd.y * cs * W + out.y * sn * H, a.z + sd.z * cs * W + out.z * sn * H); const v = clamp((o.v0 ?? .08) + u * .72 + tone + sn * .12 + (Math.abs(cs) < .35 ? .1 : 0)); k.copy(k1).lerp(k2, v); if (sn < -.3) k.multiplyScalar(.62); else k.multiplyScalar(1 - .30 * smooth(.62, .98, Math.abs(cs)) + .07 * smooth(.6, 1, u)); C.push(k.r, k.g, k.b); L.push(id, u * (o.sw ?? 1), cs * .5 + .5); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) { const A = i * N + j, B = i * N + (j + 1) % N; ix.push(A, A + N, B, B, A + N, B + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('lk', new THREE.Float32BufferAttribute(L, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { a.set(P[i * 3], P[i * 3 + 1] + .1, P[i * 3 + 2]).normalize(); t.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(a, o.nb ?? .62).normalize(); n.setXYZ(i, t.x, t.y, t.z); } return g;
}
// A whole layer of hair as one unbroken surface, with the locks pressed into it, so nothing ever pokes through anything else. path(c, k, f) gives the points one strand runs through; k is the lock, f how far across it
export function layer(n, path, o) {
  const K = o.k || 12, M = o.m || 16, W = n * K, P = [], C = [], L = [], ix = [], a = V(), out = V(), k = new THREE.Color(), k1 = col(o.c1), k2 = col(o.c2), sd = R0(), tn = Array.from({ length: n }, () => rr(-.045, .045)), th = o.th;
  for (const inn of [0, 1]) for (let c = 0; c <= W; c++) {
    const q = Math.min(n - 1, c / K | 0), f = c / K - q, cv = new THREE.CatmullRomCurve3(path(c / W, q, f)), g0 = lerp(1, Math.pow(Math.max(0, Math.sin(PI * f)), .72) * (.90 + .10 * Math.cos(f * TAU * 3 + c)), o.gd ?? 1), edge = o.loop ? 1 : smooth(0, .5, c / K) * smooth(0, .5, (W - c) / K);
    for (let j = 0; j <= M; j++) { const u = j / M; cv.getPoint(u, a); out.copy(a).sub(o.o).normalize(); const g = lerp(1, g0, smooth(.0, .30, u)), tp = o.point ? 1 - .75 * smooth(.62, 1, u) : 1; a.addScaledVector(out, th * ((g - 1) * .62 * tp - (1 - edge) * .9 - (inn ? .55 * tp : 0))); P.push(a.x, a.y, a.z); const v = clamp((o.v0 ?? .1) + u * .66 + tn[q] * smooth(0, .3, u) + (g - .6) * .16); k.copy(k1).lerp(k2, v); if (inn) k.multiplyScalar(.55); else k.multiplyScalar(1 - (o.eg ?? .60) * Math.pow(1 - g, 1.35) + .10 * smooth(.55, 1, u)); C.push(k.r, k.g, k.b); L.push(sd, u * (o.sw ?? .5), c / K); }
  }
  const R = M + 1, B = (W + 1) * R, F = (a, b, c, d) => o.flip ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); for (let c = 0; c < W; c++) { for (let j = 0; j < M; j++) { const A = c * R + j; F(A, A + 1, A + R, A + R + 1); F(B + A, B + A + R, B + A + 1, B + A + R + 1); } const A = c * R + M; F(A, B + A, A + R, B + A + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('lk', new THREE.Float32BufferAttribute(L, 3)); g.setIndex(ix); g.computeVertexNormals(); const nr = g.attributes.normal, t = V();
  if (o.loop) for (const b of [0, B]) for (let j = 0; j <= M; j++) { const x = b + j, y = b + W * R + j; t.set(nr.getX(x) + nr.getX(y), nr.getY(x) + nr.getY(y), nr.getZ(x) + nr.getZ(y)).normalize(); nr.setXYZ(x, t.x, t.y, t.z); nr.setXYZ(y, t.x, t.y, t.z); }
  for (let i = 0; i < nr.count; i++) { a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(o.o); a.y += .02; a.normalize(); t.set(nr.getX(i), nr.getY(i), nr.getZ(i)); if (!(t.lengthSq() > .01)) t.copy(a).multiplyScalar(i >= B ? -1 : 1); if (i < B) t.lerp(a, o.nb ?? .5); t.normalize(); nr.setXYZ(i, t.x, t.y, t.z); } return g;
}
export const HAIRV = `{ float hk=pow(lk.y,1.5); transformed+=uSwH*hk; transformed+=vec3(sin(uTime*2.3+lk.x*31.),sin(uTime*3.1+lk.x*17.)*.4,cos(uTime*1.9+lk.x*23.))*hk*.022*uFl; vLk=lk; vHq=position; }`;
export const HAIRC = `{ float a=vLk.z*9.+vLk.x*61.,b=vLk.z*23.+vLk.x*37.; float s1=vn(vec2(a,vLk.y*1.3+vLk.x*7.)),s2=vn(vec2(b,vLk.y*1.8+3.)); float w=clamp(1.4-length(fwidth(vec2(b,vLk.y)))*1.6,0.,1.); diffuseColor.rgb*=mix(.93,1.05,smoothstep(.2,.8,s1)); diffuseColor.rgb*=1.-.30*smoothstep(.40,.22,s2)*w*smoothstep(.02,.2,vLk.y+.1); diffuseColor.rgb*=1.+.16*smoothstep(.62,.80,s2)*w; float s3=vn(vec2(vLk.z*52.+vLk.x*19.,vLk.y*2.2)); diffuseColor.rgb*=1.+(s3-.5)*.20*clamp(1.3-fwidth(vLk.z*52.)*1.5,0.,1.); diffuseColor.rgb*=mix(vec3(.86,.80,.84),vec3(1.05,1.03,1.),smoothstep(-.9,.75,(vHq.y-uHr.x)/uHr.y)); }`;
const HAIRP = `{ float a=vLk.z*3.+vLk.x*61.; float s1=vn(vec2(a,vLk.y*1.1+vLk.x*7.)); diffuseColor.rgb*=mix(.90,1.06,smoothstep(.30,.62,s1)); float fz=fwidth(vLk.z); for(int i=0;i<2;i++){ float fi=float(i),q=vLk.z*(1.6+fi*1.3)+vLk.x*17.+fi*.37; float d=abs(fract(q)-.5-.16*sin(vLk.y*4.+floor(q)*2.4)); float on=smoothstep(.55,.70,h21(vec2(floor(q),fi+floor(vLk.x*97.)))); diffuseColor.rgb*=1.-(.40+.12*smoothstep(.35,.8,diffuseColor.g))*on*(1.-smoothstep(0.,fz*2.2+.014,d))*smoothstep(1.2,.2,fz*9.); } { float qf=vLk.z*2.3+vLk.x*23.,id=floor(qf),u=fract(qf)-.5,yc=.20+.36*h21(vec2(id,floor(vLk.x*97.)+3.)),on=step(.42,h21(vec2(id+7.,floor(vLk.x*89.)))); float d=length(vec2(u*2.4,(vLk.y-yc)/.040)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.75,1.9)+vec3(.05,.035,.03),on*(1.-smoothstep(.55,.85,d))*.85*(1.-smoothstep(.05,.12,fz))*(1.-smoothstep(.30,.60,diffuseColor.g))); } diffuseColor.rgb*=mix(vec3(.84,.76,.78),vec3(1.04,1.02,1.),smoothstep(-.95,.35,(vHq.y-uHr.x)/uHr.y)); }`;
export const HAIRF = `{ vec3 sd=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); vec3 hv=normalize(normalize(vViewPosition)+sd*.7+vec3(0.,.55,0.)); float hb=dot(normal,hv); float br=.05*sin(vLk.x*40.)+.10*(vn(vec2(vLk.z*13.+vLk.x*51.,1.))-.5); hb=normal.y*.86+dot(normal,sd)*.16; float tk=vn(vec2(vLk.z*30.+vLk.x*83.,2.)); br+=.09*(tk-.5); float ring=smoothstep(.47+br,.56+br,hb)*smoothstep(.80+br*1.8,.70+br*1.8,hb)*(.45+.55*smoothstep(-.2,.7,dot(normal,sd)))*(.6+.4*smoothstep(.3,.6,tk)); outgoingLight+=(diffuseColor.rgb*1.9+vec3(.24,.19,.14))*ring*(uSunCol*.40+uAmb*.32); float nl=dot(normal,sd); outgoingLight+=diffuseColor.rgb*uSunCol*vec3(.5,.2,.08)*exp(-nl*nl*9.)*.35; }`;
// Gestures: values are poses to blend toward (arms) or offsets to add (body and head)
// Response order from the collarbone out. Free arms take a curved path;
// props, hand targets and collision correction are applied on top of it.
const ARM_RATE = {
  uL: 23, uR: 24, aL: 15, aR: 16, aLy: 15, aRy: 16, aLz: 15, aRz: 16,
  fL: 13, fR: 14, wL: 11, wR: 12, rollL: 12, rollR: 13, overL: 17, over: 17
};
const GESTURE_JOINTS = Object.keys(ARM_RATE).filter(n => !n.startsWith('roll') && !n.startsWith('over'));
function armArc(p, a, side, weight) {
  const s = side === 'L' ? -1 : 1, key = 'a' + side, out = key + 'z', elbow = 'f' + side;
  const c = p.cur, v = p.cv, pitch = c[key], spread = c[out] * s;
  if (!weight || pitch == null || !v) return;
  const forward = clamp(v[key] * .12, -1, 1), outward = clamp(v[out] * s * .12, -1, 1);
  const transit = Math.min(1, Math.hypot(forward, outward)) * weight;
  // Fold on the way up, trail on the way down. Clear the coat on return.
  const fold = .26 * transit * smooth(1.45, .23, c[elbow]);
  a[elbow] += fold;
  a[key] -= .48 * fold;
  a[out] += s * transit * smooth(1.7, .25, spread) * (.15 - .05 * forward);
  a['w' + side] -= weight * (.24 * forward + .065 * v[elbow] / (1 + Math.abs(v[elbow]) * .25));
  a['roll' + side] -= s * .32 * outward * weight;
}
function poseSprings(p, a, dt, rate, motion) {
  const c = p.cur, velocities = p.cv ||= {}, drive = p.armDrive ||= {};
  for (const n in a) {
    const speed = ARM_RATE[n];
    let target = a[n], w = rate;
    if (speed) {
      // Ease into a new gesture before accelerating the limb. Keep the
      // authored gait timing at speed, and retain the pace of short clips.
      const free = speed * (p.clip ? 1.24 : 1);
      w = lerp(Math.min(rate, free), rate, motion);
      const alpha = (1 - motion) * Math.exp(-free * 1.4 * dt);
      target = drive[n] = target + ((drive[n] ?? target) - target) * alpha;
    }
    if (c[n] == null) { c[n] = target; velocities[n] = 0; continue; }
    const d = c[n] - target, v = velocities[n] || 0, q = (v + w * d) * dt;
    const x = w * dt, decay = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
    velocities[n] = (v - w * q) * decay;
    c[n] = target + (d + q) * decay;
  }
}
const ABS = new Set(['aL', 'aR', 'aLy', 'aRy', 'aLz', 'aRz', 'fL', 'fR', 'wL', 'wR']), ACT = {
  calm: (t, kid, old, m) => old ? { aL: .55, aR: .62, aLy: -.35, aRy: .30, fL: 1.25, fR: 1.35, wR: -.3 } : m ? { aR: .42, fR: 1.22, aRy: .05, aRz: .22, wR: -.35, aL: .06, fL: .35, nz: .05 } : { aL: .42, fL: 1.22, aLy: -.05, aLz: -.22, wL: -.35, aR: .06, fR: .35, nz: -.05 },
  happy: (t, kid) => ({ aL: .46, aR: .46, aLy: .10, aRy: -.10, aLz: -.34, aRz: .34, fL: 1.42, fR: 1.42, wL: -.4, wR: -.4, uL: .08, uR: .08, sx: -.05, nx: -.04, nz: Math.sin(t * 2.2) * .09, hy: (kid ? .016 : .006) * Math.abs(Math.sin(t * 4.4)) }),
  joy: (t, kid, old) => old ? { aL: .86, aR: .86, aLy: -.42, aRy: .42, aLz: -.05, aRz: .05, fL: 1.85, fR: 1.85, uL: .16, uR: .16, sx: -.04, nx: -.06, nz: Math.sin(t * 3) * .08 } : { aL: 1.05, aR: 1.05, aLy: .0, aRy: .0, aLz: -.42, aRz: .42, fL: 1.75 + Math.sin(t * 9) * .12, fR: 1.75 - Math.sin(t * 9) * .12, uL: .22, uR: .22, sx: -.10, nx: -.10, nz: Math.sin(t * 3.6) * .08, hy: (kid ? .042 : .016) * Math.abs(Math.sin(t * 6.4)) },
  wow: () => ({ aL: 1.02, aR: 1.02, aLy: -.34, aRy: .34, aLz: -.04, aRz: .04, fL: 2.0, fR: 2.0, wL: .15, wR: .15, uL: .20, uR: .20, sx: -.12, hx: -.05, nx: -.03 }),
  sad: t => ({ aL: .40, aLy: -.86, aLz: .0, fL: 1.42, aR: .14, aRy: .10, aRz: .06, fR: .42, uL: .10, uR: .10, sx: .10, nx: .16, nz: .06, sy: Math.sin(t * .8) * .06 }),
  worry: (t, kid, old) => {
    // Leave room for Juniper's sleeves when the dialogue beat folds
    // the forearms in towards her coat. Keep her elbows slightly apart.
    const turn = kid || old ? .60 : .30, elbow = kid || old ? .02 : .10;
    return { aL: .56, aR: .56, aLy: -turn, aRy: turn, aLz: -elbow, aRz: elbow, fL: 1.72, fR: 1.72, uL: .18, uR: .18, sx: .07, nx: .02, sy: Math.sin(t * 1.4) * .10, nz: Math.sin(t * 1.1) * .06 };
  },
  brave: () => ({ aR: .42, aRy: .58, aRz: .10, fR: 1.88, wR: .2, aL: -.10, aLz: -.26, fL: .50, uL: .05, uR: .05, sx: -.12, hx: -.03, nx: -.02 }),
  tender: (t, kid, old) => ({ aR: .36, aRy: kid || old ? .72 : .52, aRz: kid || old ? .04 : .14, fR: 1.74, aL: old ? .52 : .22, aLy: old ? -.5 : -.2, fL: old ? 1.2 : .62, sx: .03, nx: .05, nz: .11 + Math.sin(t * .9) * .03 }),
  cry: t => ({ aL: 1.30, aR: 1.22, aLy: -.44, aRy: .44, aLz: .0, aRz: .0, fL: 2.12 + Math.sin(t * 3.1) * .05, fR: 2.12 - Math.sin(t * 3.1) * .05, uL: .16 + Math.sin(t * 8.5) * .05, uR: .16 + Math.sin(t * 8.5) * .05, sx: .12 + Math.sin(t * 8.5) * .012, nx: .18 })
}; ACT.calm.rest = .25; ACT.happy.rest = .45; ACT.joy.rest = .55; ACT.wow.rest = .5; ACT.sad.rest = .8; ACT.worry.rest = .85; ACT.brave.rest = .7; ACT.tender.rest = .8; ACT.cry.rest = .9; ACT.sad.keep = .55; ACT.worry.keep = .75; ACT.cry.keep = .8; ACT.tender.keep = .55; ACT.wow.keep = .3; ACT.brave.keep = .25; for (const [n, a, r, kp] of [['mask', 'happy', .22, 0], ['low', 'sad', .30, .10], ['empty', 'sad', .45, .25], ['soft', 'tender', .55, .30], ['silly', 'joy', .4, 0], ['shout', 'brave', .5, 0], ['hurt', 'worry', .6, .5]]) { const f = ACT[a]; ACT[n] = (...x) => f(...x); ACT[n].rest = r; ACT[n].keep = kp; }
// Actions: short things anyone can do on top of standing about. [seconds, how it looks]; u runs 0..1 and k is its strength.
// Arm angles are taken over, everything else is added
const bell = (u, a, b, c, d) => smooth(a, b, u) * smooth(d, c, u), mix = (A, q, k) => { if (k > .001) for (const n in q) A[n] = ABS.has(n) ? lerp(A[n], q[n], Math.min(1, k)) : (A[n] || 0) + q[n] * k; };
const CLIPS = {
  stretch: [2.8, (A, u, k, t) => mix(A, { aL: .1, aR: .1, aLy: 0, aRy: 0, aLz: -2.75 + Math.sin(t * 9) * .02, aRz: 2.75, fL: .22, fR: .22, uL: .30, uR: .30, sx: -.17, hx: .03, nx: -.24, hy: .030, sz: Math.sin(u * 9) * .10, m: .35 }, k * bell(u, 0, .28, .72, 1))],
  yawn: [2.6, (A, u, k) => mix(A, { aR: 1.02, aRy: .44, aRz: .02, fR: 2.18, wR: .1, aL: -.05, aLz: -.30, fL: .5, uL: .14, uR: .22, sx: -.10, nx: -.24, nz: .06, m: 1.1, sh: 1 }, k * bell(u, 0, .28, .70, 1))],
  look: [3.4, (A, u, k) => mix(A, { aR: 1.52, aRy: .30, aRz: .42, fR: 2.02, wR: -.35, aL: -.06, aLz: -.24, fL: .4, uR: .12, sx: -.02, nx: -.05, ny: Math.sin(u * PI * 2) * .62, sy: Math.sin(u * PI * 2) * .30, hy: .012 }, k * bell(u, 0, .14, .84, 1))],
  kick: [1.5, (A, u, k) => { const b = bell(u, .08, .32, .38, .50), f = bell(u, .40, .52, .60, .90); mix(A, { qR: -.13, yR: .05, sy: -.18, hx: .06, aL: .55, aR: -.45, aLz: -.3, aRz: .3, fL: .5, fR: .4, nx: .24 }, k * b); mix(A, { qR: .21, yR: .055, sy: .20, hx: -.12, aL: -.45, aR: .55, aLz: -.4, aRz: .35, fL: .4, fR: .5, nx: .10 }, k * f); }],
  throw: [.62, (A, u, k) => { mix(A, { aR: 2.7, aRy: .1, aRz: .35, fR: 1.4, uR: .2, sy: -.34, sx: -.14, nx: -.18, m: .35 }, k * bell(u, 0, .22, .26, .42)); mix(A, { aR: 1.15, aRy: -.25, aRz: .1, fR: .15, uR: .15, sy: .40, sx: .20, nx: -.05, m: .5 }, k * bell(u, .28, .42, .60, 1)); }],
  twirl: [1.5, (A, u, k) => { A.spin = TAU * smooth(.10, .86, u); mix(A, { aL: .1, aR: .1, aLz: -1.35, aRz: 1.35, aLy: 0, aRy: 0, fL: .28, fR: .28, hy: .028, nx: -.12, nz: .08, qL: .02, qR: -.02 }, k * bell(u, 0, .22, .72, 1)); }],
  hop: [.62, (A, u, k) => { const j = bell(u, .22, .48, .52, .80); mix(A, { off: -.05 }, k * (bell(u, 0, .16, .18, .30) + bell(u, .72, .84, .86, 1))); mix(A, { off: .13, uL: .16, uR: .16, aLz: -.75, aRz: .75, fL: .7, fR: .7, nx: -.08, lift: 1 }, k * j); }],
  nod: [1.0, (A, u, k) => mix(A, { nx: .30 * Math.abs(Math.sin(u * PI * 2)) }, k * bell(u, 0, .1, .9, 1))],
  shake: [1.2, (A, u, k) => mix(A, { ny: Math.sin(u * PI * 5) * .42, nx: .05 }, k * bell(u, 0, .12, .8, 1))],
  clap: [1.7, (A, u, k) => { const c = Math.abs(Math.sin(u * PI * 6)); mix(A, { aL: 1.08, aR: 1.08, aLy: -.52 + c * .34, aRy: .52 - c * .34, aLz: 0, aRz: 0, fL: 1.05, fR: 1.05, wL: .1, wR: .1, uL: .12, uR: .12, sx: -.05, hy: .012 * c, nx: -.06 }, k * bell(u, 0, .12, .86, 1)); }],
  // The kind that gets out before you can stop it: head back, then folded up round her own middle
  hearty: [3.4, (A, u, k, t) => { const s = Math.abs(Math.sin(t * 10.5)), b = bell(u, .02, .16, .34, .52), d = bell(u, .40, .58, .84, 1); mix(A, { aL: .34, aR: .30, aLy: -.20, aRy: .20, aLz: -.36, aRz: .36, fL: .75, fR: .80, uL: .22 + s * .14, uR: .22 + s * .14, sx: -.12 - s * .04, hx: -.05, nx: -.30 + s * .06, nz: .10, m: .75 + s * .25 }, k * b); mix(A, { aL: .52, aR: .50, aLy: -.72, aRy: .72, fL: 1.42, fR: 1.48, uL: .16 + s * .16, uR: .16 + s * .16, sx: .20 + s * .07, hx: .10, nx: -.06 + s * .08, nz: -.10, m: .55 + s * .4 }, k * d); }],
  laugh: [2.0, (A, u, k, t) => { const s = Math.abs(Math.sin(t * 11)); mix(A, { aR: 1.02, aRy: .46, aRz: .02, fR: 2.10, aL: .56, aLy: -.39, aLz: -.165, fL: 1.39, uL: .10 + s * .14, uR: .10 + s * .14, sx: .04 + s * .05, hx: .05, nx: -.10 + s * .06, nz: .08, m: .5 + s * .4 }, k * bell(u, 0, .14, .82, 1)); }],
  gasp: [1.3, (A, u, k) => mix(A, { aL: 1.02, aR: 1.02, aLy: -.40, aRy: .40, aLz: 0, aRz: 0, fL: 2.12, fR: 2.12, uL: .26, uR: .26, sx: -.17, hx: -.07, nx: -.04, hy: .016, qL: -.04, m: .7 }, k * bell(u, 0, .10, .66, 1))],
  wipe: [2.2, (A, u, k) => mix(A, { aR: 1.30, aRy: .50 + Math.sin(u * PI * 5) * .10, aRz: .02, fR: 2.18, wR: .35, aL: .12, aLz: -.10, fL: .5, sx: .10, nx: .14, ny: Math.sin(u * PI * 5) * -.10, sh: .7 }, k * bell(u, 0, .16, .82, 1))],
  // A bucketful down the back of the neck: everything goes stiff and sticks out
  drench: [1.7, (A, u, k, t) => { const e = bell(u, 0, .05, .80, 1), q = Math.sin(t * 40) * .02; mix(A, { off: -.075, nx: .30, sx: .10 }, k * bell(u, 0, .04, .07, .18)); mix(A, { aL: .30, aR: .30, aLz: -1.02 + q, aRz: 1.02 + q, fL: .34, fR: .34, wL: -.5, wR: -.5, uL: .62, uR: .62, sx: -.06, nx: .06, hx: .04, off: .012, lift: .5, m: .8 }, k * e); }],
  shiver: [2.4, (A, u, k, t) => mix(A, { aL: .50, aR: .46, aLy: -.70, aRy: .70, aLz: .02, aRz: -.02, fL: 1.60, fR: 1.60, uL: .24, uR: .24, sx: .10, nx: .10, sz: Math.sin(t * 46) * .055, hz: Math.sin(t * 46 + 1) * .03, off: -.02, hug: 1 }, k * bell(u, 0, .14, .84, 1))],
  catch: [3.6, (A, u, k) => mix(A, { aR: 1.30, aRy: -.12, aRz: .22, fR: .42, wR: -.7, aL: .04, aLz: -.2, fL: .5, uR: .08, sx: -.06, nx: -.34, nz: .06, hy: .010 }, k * bell(u, 0, .18, .84, 1))],
  scratch: [1.9, (A, u, k) => mix(A, { aR: 2.05, aRy: .32, aRz: .55, fR: 2.05 + Math.sin(u * 46) * .16, wR: .2, aL: -.05, fL: .4, nz: .16, ny: -.12, uR: .24 }, k * bell(u, 0, .16, .82, 1))],
  dust: [1.9, (A, u, k) => mix(A, { aL: .52 + Math.sin(u * 30) * .16, aR: .52 - Math.sin(u * 30) * .16, aLy: -.18, aRy: .18, aLz: -.05, aRz: .05, fL: .62, fR: .62, hx: .16, sx: .12, nx: .24 }, k * bell(u, 0, .14, .84, 1))],
  pick: [1.7, (A, u, k) => { mix(A, { off: -.17, hx: .55, sx: .34, nx: -.30, qL: .07, qR: -.05, aL: .35, aLz: -.35, fL: .7 }, k * bell(u, 0, .30, .46, .74)); mix(A, { aR: 1.10, aRy: .20, aRz: .04, fR: 1.35, nx: .14 }, k * bell(u, .55, .74, .90, 1)); }],
  bend: [2.0, (A, u, k) => mix(A, { off: -.15, hx: .50, sx: .28, nx: -.34, qL: .07, qR: -.05, aL: .30, aLz: -.30, fL: .8 }, k * bell(u, 0, .22, .74, 1))],
  skid: [.62, (A, u, k) => mix(A, { hx: -.22, sx: -.05, off: -.045, qL: .15, qR: .06, aL: .55, aR: .40, aLz: -.95, aRz: .95, fL: .6, fR: .6, nx: .14 }, k * bell(u, 0, .16, .40, 1))],
  // A knee up high and the whole foot down flat
  stamp: [.46, (A, u, k) => { mix(A, { yR: .19, qR: .07, off: .010, sx: -.06, nx: .22, hz: .07, aL: .35, aR: .25, aLz: -.95, aRz: .95, fL: .8, fR: .8 }, k * bell(u, 0, .22, .30, .44)); mix(A, { off: -.055, qR: .06, sx: .16, hx: .10, nx: .20, aL: -.25, aR: -.25, aLz: -.75, aRz: .75, fL: .4, fR: .4 }, k * bell(u, .38, .50, .66, 1)); }],
  thud: [.75, (A, u, k) => mix(A, { off: -.13, hx: .36, sx: .16, nx: -.26, aL: -.25, aR: -.25, aLz: -.95, aRz: .95, fL: .55, fR: .55 }, k * bell(u, 0, .10, .22, 1))],
  startle: [1.3, (A, u, k, t) => { mix(A, { off: .055, lift: 1 }, k * bell(u, 0, .06, .10, .22)); const q = Math.sin(t * 34) * .05 * (1 - u); mix(A, { aL: .82, aR: .82, aLy: .06, aRy: -.06, aLz: -.74, aRz: .74, fL: 1.92 + q, fR: 1.92 - q, wL: -.42, wR: -.42, uL: .36, uR: .36, sx: -.13, hx: -.09, nx: .10, off: -.040, qL: -.07, m: .55 }, k * bell(u, .02, .10, .66, 1)); }],
  heel: [3.0, (A, u, k, t) => mix(A, { aL: -.52, aR: -.52, aLy: .72, aRy: -.72, aLz: -.04, aRz: .04, fL: .95, fR: .95, hy: Math.max(0, Math.sin(t * 4.2)) * .030, hx: Math.sin(t * 4.2) * -.03, nz: Math.sin(t * 2.1) * .12, sx: -.05 }, k * bell(u, 0, .16, .84, 1))],
  whistle: [1.5, (A, u, k) => mix(A, { sx: -.12 + .10 * bell(u, .2, .35, .7, .9), nx: -.10, aL: .05, aLz: -.24, fL: .5, uR: .14, hy: .010, ro: 1 }, k * bell(u, 0, .14, .80, 1))],
  // Lost: hands round her mouth to call, a hand behind her ear, looking all about, arms round herself, everything sinking
  call: [1.9, (A, u, k) => { const c = bell(u, .22, .34, .66, .84); mix(A, { aL: 1.34, aR: 1.34, aLy: -.40, aRy: .40, aLz: 0, aRz: 0, fL: 2.06, fR: 2.06, wL: .12, wR: .12, uL: .20, uR: .20, sx: -.13 + .24 * c, hx: .05 * c, nx: -.12, hy: .014 * c, m: 1.15 * c }, k * bell(u, 0, .16, .84, 1)); }],
  listen: [3.0, (A, u, k) => mix(A, { aR: 1.20, aRy: -.10, aRz: .72, fR: 2.28, wR: .1, aL: .02, aLz: -.20, fL: .45, uR: .16, sx: .07, hx: .06, sz: -.10, sy: -.22 + Math.sin(u * PI * 1.6) * .22, ny: -.20 + Math.sin(u * PI * 1.6) * .28, nz: -.17, sh: u > .45 && u < .70 ? .8 : 0 }, k * bell(u, 0, .16, .86, 1))],
  search: [3.2, (A, u, k) => { const w = Math.sin(u * PI * 3.2); mix(A, { aL: .30, aR: .30, aLz: -.62, aRz: .62, aLy: 0, aRy: 0, fL: .95, fR: .95, uL: .16, uR: .16, sy: w * .24, ny: w * .62, nx: -.06, sx: .05, hy: .010 * Math.abs(Math.cos(u * PI * 3.2)) }, k * bell(u, 0, .10, .86, 1)); }],
  stagger: [1.7, (A, u, k) => { const w = Math.sin(u * PI * 3.4) * (1 - u); mix(A, { aL: .25, aR: .35, aLz: -.85 - w * .3, aRz: .85 - w * .3, fL: .6, fR: .6, hz: w * .16, sz: -w * .22, hx: .16 * (1 - u), sx: .12, nx: -.10, off: -.05 * (1 - u), qL: w * .07, qR: -w * .07 }, k * bell(u, 0, .10, .70, 1)); }],
  hugself: [6.5, (A, u, k, t) => mix(A, { aL: .50, aR: .46, aLy: -.70, aRy: .70, aLz: .02, aRz: -.02, fL: 1.60, fR: 1.60, uL: .24, uR: .24, sx: .13, nx: .20, sz: Math.sin(t * 40) * .018, off: -.03, sy: Math.sin(t * .9) * .05, hug: 1, rub: Math.sin(t * 2.6) * .10 }, k * bell(u, 0, .10, .90, 1))],
  slump: [2.6, (A, u, k) => mix(A, { aL: .12, aR: .12, aLz: -.06, aRz: .06, aLy: 0, aRy: 0, fL: .18, fR: .18, uL: .22 * bell(u, 0, .15, .2, .35) - .10, uR: .22 * bell(u, 0, .15, .2, .35) - .10, sx: -.08 * bell(u, 0, .15, .2, .35) + .22 * smooth(.25, .5, u), nx: .36 * smooth(.25, .55, u), off: -.025 }, k * bell(u, 0, .10, .84, 1))],
  // Osk's bell, up over her head, and a good hard shake from the elbow (bellring.js knows the time it keeps)
  ring: [2.7, (A, u, k) => { const T = u * 2.7, on = smooth(.16, .34, T) * smooth(2.45, 1.95, T), s = Math.sin((T - .34) * Math.PI / .38 + Math.PI / 2) * on; mix(A, { aRz: 1.95 + s * .22, aR: .42, aRy: .10, fR: .42 + s * .34, wR: s * .5, uR: .34, aL: .06, aLz: -.30, fL: .55, sx: -.09, sz: -.05 + s * .03, nx: -.16, nz: .05, hz: s * .02, hy: .014 + Math.abs(s) * .006, q: 0 }, k * bell(u, 0, .10, .84, 1)); }],
  hi: [2.0, (A, u, k, t) => mix(A, { aRz: 2.45 + Math.sin(t * 10) * .14, aR: .1, aRy: 0, fR: .38, wR: 0, uR: .2, sz: -.07, nz: .09, hy: .012 }, k * bell(u, 0, .16, .82, 1))],
  shade: [1.4, (A, u, k) => mix(A, { sy: Math.sin(u * PI) * .3, ny: Math.sin(u * PI) * .5 }, k)],
  hips: [3.6, (A, u, k) => mix(A, { aL: -.32, aR: -.32, aLy: -.25, aRy: .25, aLz: -.92, aRz: .92, fL: 1.62, fR: 1.62, wL: .2, wR: .2, sx: -.06, ny: Math.sin(u * PI * 2) * .25 }, k * bell(u, 0, .14, .86, 1))],
  back: [3.0, (A, u, k) => mix(A, { aL: -.62, aR: -.62, aLy: -.10, aRy: .10, aLz: -.30, aRz: .30, fL: 1.35, fR: 1.35, sx: -.22, hx: -.05, nx: -.14, m: .2, sh: .6 }, k * bell(u, 0, .22, .74, 1))],
  // Pulling: v.pull goes from leaning in (0) to leaning right back (1)
  tug: [99, (A, u, k, t, v) => { const p = v.pull || 0; mix(A, { off: -.035 - .055 * p, hx: .16 - .52 * p, sx: .08 - .16 * p, nx: .02 + .30 * p, nz: .05, qL: .10 + .07 * p, qR: -.08 + .11 * p, uL: .16, uR: .16, sh: .55 * p, hz: Math.sin(t * 31) * .012 * p }, k); if (v.brace) mix(A, { qL: .20, yL: .17 }, k * Math.min(1, v.t * 2.5)); }],
  // Acting for the big scenes
  sigh: [3.0, (A, u, k) => mix(A, { sx: -.12 * bell(u, 0, .22, .30, .48) + .13 * smooth(.34, .62, u), uL: .22 * bell(u, 0, .22, .32, .5) - .10 * smooth(.4, .65, u), uR: .22 * bell(u, 0, .22, .32, .5) - .10 * smooth(.4, .65, u), nx: -.10 * bell(u, 0, .22, .30, .46) + .20 * smooth(.36, .66, u), m: .16 * bell(u, .30, .42, .6, .8), hy: .008 * bell(u, 0, .22, .30, .46), sh: u > .36 && u < .72 ? .8 : 0 }, k * bell(u, 0, .08, .84, 1))],
  // She purses her lips, and only breath comes out. Then a hand goes up to her mouth, as if to see whether it is still there
  breath: [3.4, (A, u, k) => { mix(A, { sx: -.12 + .12 * smooth(.16, .40, u), nx: -.10, uL: .12 * bell(u, 0, .12, .2, .4), uR: .12 * bell(u, 0, .12, .2, .4), hy: .008, ro: 1 }, k * bell(u, 0, .10, .40, .52)); mix(A, { aR: 1.10, aRy: .52, aRz: .04, fR: 2.18, wR: .15, sx: .10, nx: .20, uR: .08 }, k * bell(u, .46, .64, .88, 1)); }],
  // Pulling a face: thumbs in her ears, fingers waggling, rocking from foot to foot
  face: [2.8, (A, u, k, t) => { const w = Math.sin(t * 19) * .22; mix(A, { aL: 1.52, aR: 1.52, aLy: -.02, aRy: .02, aLz: -.95, aRz: .95, fL: 2.22, fR: 2.22, wL: -.5 + w, wR: -.5 - w, uL: .22, uR: .22, sx: .13, hx: .10, nx: -.20, nz: Math.sin(t * 7) * .20, hz: Math.sin(t * 7) * .06, hy: .02 * Math.abs(Math.sin(t * 7)) }, k * bell(u, 0, .14, .86, 1)); }],
  offer: [4.0, (A, u, k) => mix(A, { aL: 1.06, aR: 1.06, aLy: -.16, aRy: .16, aLz: 0, aRz: 0, fL: .62, fR: .62, wL: -.45, wR: -.45, sx: .06, hx: .07, nx: -.18, hy: .012 }, k * bell(u, 0, .12, .90, 1))],
  flinch: [1.9, (A, u, k) => { mix(A, { sx: -.10, hx: -.13, nx: .16, uL: .30, uR: .30, qL: -.09, aL: .70, aR: .92, aLy: -.50, aRy: .55, fL: 1.7, fR: 1.95 }, k * bell(u, 0, .07, .34, .72)); mix(A, { sx: .10, nx: .26, uL: -.06, uR: -.06, aR: .74, aRy: .80, fR: 1.80 }, k * bell(u, .30, .56, .86, 1)); }],
  // Fists down, up on her toes, the whole of her thrown into it
  shout: [1.9, (A, u, k, t) => { mix(A, { sx: -.16, nx: -.16, uL: .26, uR: .26, aL: .30, aR: .30, aLz: -.30, aRz: .30, fL: 1.3, fR: 1.3 }, k * bell(u, 0, .12, .16, .26)); mix(A, { sx: .24, hx: .14, nx: -.30, uL: .24, uR: .24, aL: -.46, aR: -.46, aLz: -.46, aRz: .46, fL: .34, fR: .34, hy: .030, nz: Math.sin(t * 38) * .02, m: 1.0 }, k * bell(u, .16, .27, .58, .80)); mix(A, { sx: .10, nx: .16, uL: .12, uR: .12 }, k * bell(u, .62, .80, .9, 1)); }],
  // Arms folded tight and chin down: for turning your back on somebody
  fold: [99, (A, u, k, t) => mix(A, { aL: .50, aR: .44, aLy: -.66, aRy: .66, aLz: .02, aRz: -.02, fL: 1.55, fR: 1.55, uL: .20, uR: .20, sx: .10, nx: .22, sy: Math.sin(t * .7) * .03, hug: 1, rub: .26 }, k)],
  buckle: [1.7, (A, u, k) => { const s = Math.sin(u * PI * 5) * (1 - u); mix(A, { off: -.06 - .10 * smooth(.3, .9, u), hx: .20, sx: .16, nx: .10, hz: s * .10, sz: -s * .14, qL: .06 + s * .05, qR: -.05 - s * .05, aL: .45, aR: .45, aLz: -.55, aRz: .55, fL: .7, fR: .7 }, k * smooth(0, .15, u)); }],
  // Feeling in her pocket, and an empty hand held out to look at
  pocket: [5.2, (A, u, k, t) => { mix(A, { aR: -.10, aRy: .30, aRz: .16, fR: .86 + Math.sin(t * 7) * .06, uR: .12, sx: .06, sz: -.05, nx: .20, ny: -.24 }, k * bell(u, 0, .10, .30, .42)); mix(A, { aR: .86, aRy: .34, aRz: .02, fR: 1.02, wR: -.95, aL: .52, aLy: -.42, fL: 1.1, uL: .06, uR: .06, sx: .10, nx: .32 }, k * bell(u, .34, .50, .90, 1)); }],
  // Down on her mark for a race
  mark: [99, (A, u, k, t) => mix(A, { off: -.055, hx: .34, sx: .16, nx: -.42, qL: .13, qR: -.13, aL: .95, aR: -.55, fL: 1.35, fR: .95, hy: .006 * Math.sin(t * 6), hz: Math.sin(t * 5) * .03 }, k)],
  // Handling light. gather: two hands scoop it up and hold it close. toss: up and away with both. sling: a big round-arm throw off the left. blow: off the palm, like a dandelion
  gather: [1.3, (A, u, k) => { mix(A, { aL: .95, aR: .95, aLy: .10, aRy: -.10, aLz: -.30, aRz: .30, fL: .40, fR: .40, wL: -.5, wR: -.5, sx: .16, nx: .10 }, k * bell(u, 0, .22, .30, .52)); mix(A, { aL: .84, aR: .84, aLy: -.52, aRy: .52, aLz: 0, aRz: 0, fL: 1.72, fR: 1.72, wL: -.3, wR: -.3, uL: .16, uR: .16, sx: .02, nx: .20 }, k * bell(u, .30, .56, .88, 1)); }],
  toss: [.86, (A, u, k) => { mix(A, { aL: .42, aR: .42, aLy: -.34, aRy: .34, fL: .95, fR: .95, wL: -.4, wR: -.4, sx: .22, nx: .06, off: -.03 }, k * bell(u, 0, .22, .28, .44)); mix(A, { aL: 2.05, aR: 2.05, aLy: .25, aRy: -.25, aLz: -.72, aRz: .72, fL: .16, fR: .16, wL: -.5, wR: -.5, uL: .30, uR: .30, sx: -.18, nx: -.26, hy: .02, m: .55 }, k * bell(u, .30, .46, .64, 1)); }],
  sling: [.74, (A, u, k) => { mix(A, { aL: -.55, aLz: -1.35, aLy: .5, fL: .75, uL: .16, sy: .46, sx: -.06, nx: -.08, aR: .55, aRz: .55, fR: .6, m: .3 }, k * bell(u, 0, .24, .30, .46)); mix(A, { aL: 1.40, aLz: -.30, aLy: -.62, fL: .12, uL: .20, sy: -.46, sx: .18, nx: -.06, aR: -.25, aRz: .6, fR: .5, m: .5 }, k * bell(u, .30, .44, .62, 1)); }],
  blow: [1.5, (A, u, k) => { mix(A, { aR: 1.02, aRy: .30, aRz: .02, fR: 1.50, wR: -1.0, sx: -.12, nx: -.06, uL: .14, uR: .14 }, k * bell(u, 0, .22, .92, 1)); mix(A, { sx: .22, nx: .06, ro: 1.0 }, k * bell(u, .34, .46, .70, .84)); }],
  prize: [2.6, (A, u, k) => mix(A, { sx: -.06, nx: .10, nz: -.06, hy: .006 }, k * bell(u, 0, .16, .84, 1))]
};
// Expressions: eyes open, smile in the eyes, brow height, brow slant (+ worried, - fierce), mouth curve, width, open, round, blush, tears, pupil
// mask: a smile that stops at the mouth. low: nobody is looking, so there isn't one. empty: the same, on a face that isn't used to it. soft: small, tired and real
const EX = { mask: [.95, .16, .26, .66, .95, .205, .26, 0, .20, 0, .98], low: [.76, .02, -.06, .62, -.16, .100, 0, 0, .04, 0, .96], empty: [.86, 0, .10, .95, -.34, .090, 0, 0, 0, .16, 1.02], soft: [.83, .31, .22, .42, .17, .123, 0, 0, .55, .22, 1.06], silly: [1.16, 0, 1.5, -.9, 1.0, .24, 1.0, 0, .8, 0, .62], shout: [.62, .10, -.25, -1.2, -.80, .215, 1.18, 0, .8, .7, .92], hurt: [1.02, 0, .55, 1.35, -.40, .080, .16, .3, .10, .45, 1.10],
  worry: [1.03, .02, .70, 1.10, -.50, .088, .10, .25, .3, .18, 1.08], laugh: [.91, .35, .60, .10, 1.0, .243, .99, 0, .9, 0, 1.03], bliss: [0, 1, .30, .20, .95, .20, 0, 0, .8, 0, 1], calm: [.95, .05, 0, .05, 0, .117, 0, 0, .15, 0, 1], happy: [1.0, .30, .42, .04, 1.0, .187, .49, 0, .85, 0, 1.04], joy: [0, 1, .6, .1, 1.1, .215, .85, 0, .9, 0, 1], wow: [1.12, 0, 1.15, .15, .1, .10, .55, 1, .4, 0, 1.1], sad: [.90, .10, .30, 1.45, -.85, .098, 0, 0, .35, .62, 1.13], brave: [.84, .02, -.35, -1.05, -.08, .122, 0, 0, .45, 0, .97], sleep: [0, 0, -.1, .2, 0, .087, 0, 0, .35, 0, 1], cry: [.80, .34, .50, 1.75, -.95, .135, .26, .35, 1, 1, 1.14], tender: [.82, .42, .35, .75, .31, .13, 0, 0, .7, .45, 1.1] };
// A smile is a gesture within the mood. Let the lips meet first, then
// soften the corners while the eyes and brows retain the emotion.
const SMILE = {
  happy:  { hold: .68, settle: 2.28, curve: .11 },
  laugh:  { hold: .87, settle: 2.52, curve: .16 },
  joy:    { hold: .89, settle: 2.65, curve: .17 },
  soft:   { hold: .58, settle: 1.71, curve: .02 },
  tender: { hold: .82, settle: 1.98, curve: .08 },
  bliss:  { hold: 1.13, settle: 2.65, curve: .25 },
  // Juniper puts on a smile for Tansy. Let it falter slowly.
  mask:   { hold: 1.74, settle: 3.66, curve: .29 }
};
// Plan a few gestures from the words, once per line. Neighbouring short
// phrases share a gesture, with a stronger beat on a stressed word.
function speechBeats(text) {
  const beats = [];
  let start = 0;
  for (const m of text.matchAll(/[a-z]+(?:['’][a-z]+)*/gi)) {
    const word = m[0], loud = word.length > 1 && word === word.toUpperCase();
    const phrase = text.slice(start, m.index);
    start = m.index + word.length;
    const last = beats[beats.length - 1];
    if (last && !loud && !/[,.:;!?…—]/.test(phrase) && m.index - last.at < 42) continue;
    const weight = loud ? 1 : !last ? .83 : /[.!?]/.test(phrase) ? .73 : .56;
    if (last && m.index - last.at < 18) last.weight = Math.max(last.weight, weight);
    else beats.push({ at: m.index + 1, weight });
  }
  return beats;
}
// Keep repeated vowels together, close on the lips and take a breath at commas.
// Each key is [letter, opening, width, roundness].
function speechKeys(text) {
  const keys = [];
  for (const m of text.toLowerCase().matchAll(/[bmp]+|[ouw]+|a+|[eiy]+|[fv]+|[,.:;!?…—]+/g)) {
    const at = m.index + m[0].length * .5, c = m[0][0];
    if ('bmp'.includes(c)) keys.push([at, 0, .119, 0]);
    else if ('ouw'.includes(c)) keys.push([at, .51, .107, .88]);
    else if (c === 'a') keys.push([at, .79, .169, .10]);
    else if ('eiy'.includes(c)) keys.push([at, .42, .179, 0]);
    else if ('fv'.includes(c)) keys.push([at, .13, .139, 0]);
    else if (keys.length && m.index + m[0].length < text.length) keys.push([at, 0, .119, 0]);
  }
  return keys;
}
// Lip closures are brief. Hold vowels long enough to read at 20 fps.
function speechHold(key) { return key?.[1] > .2 ? .072 : .032; }
// At the regular reveal speed several letters can pass in one update.
// Preserve a recent lip closure between two vowels (or the vowel
// between two closures) without playing back a queue of old syllables.
function advanceSpeech(line, dt) {
  const k = line.keys, start = line.index;
  const ended = line.shown >= line.text.length;
  // Allow the last consonant to land for at most 140 ms after reveal.
  if (ended && !line.release) line.tail += dt;
  if (!line.release && line.hold <= 0 && !line.skipped) {
    let next = start;
    while (next + 1 < k.length && line.shown >= (k[next][0] + k[next + 1][0]) * .5) next++;
    if (next > start) {
      const open = k[start][1] > .2;
      for (let i = start + 1; i < next; i++) {
        if (line.shown - k[i][0] <= 4 && (k[i][1] > .2) !== open) { next = i; break; }
      }
      line.index = next;
      line.hold = speechHold(k[next]);
    }
  }
  if (ended && (line.skipped || line.index === k.length - 1 || line.tail >= .14)) line.release += dt;
  line.hold -= dt;
  return k[line.index];
}
function blinkOpen(t) {
  // A quick downstroke, brief contact and a slower lift.
  return 1 - smooth(0, .062, t) + smooth(.115, .224, t);
}
// Weights --------------------------------------------------------------------
const one = n => () => [[BI[n], 1]];
// A bend is shared out over the limb above it, a joint of its own that turns half as far, and the limb below: knees and elbows stay round instead of folding flat
const SOCK = col('#a9492f');
const half = e => [Math.max(0, 1 - 2 * e), 1 - Math.abs(2 * e - 1), Math.max(0, 2 * e - 1)];
const armW = (o, k) => v => { const ye = o.sho - o.ua, e = half(smooth(ye + .046, ye - .046, v.y)), w = smooth(ye - o.fa + .014, ye - o.fa - .012, v.y), s = smooth(o.sho - .015, o.sho + .02, v.y) * .75; return [[BI['sh' + k], s], [BI['arm' + k], e[0] * (1 - s)], [BI['elb' + k], e[1] * (1 - s)], [BI['fore' + k], e[2] * (1 - w)], [BI['hand' + k], e[2] * w]]; };
const legW = (o, k, up = 1) => v => { const kn = o.hip - o.th, an = kn - o.sh, h = smooth(o.hip - .055, o.hip + .035, v.y) * up, e = half(smooth(kn + .058, kn - .058, v.y)), f = smooth(an + .03, an - .01, v.y); return [[BI.hips, h], [BI['leg' + k], (1 - h) * e[0]], [BI['kne' + k], (1 - h) * e[1]], [BI['shin' + k], e[2] * (1 - f)], [BI['foot' + k], e[2] * f]]; };
const torW = (o, arm = 0) => (v, a, t) => { const x = Math.abs(v.x), k = v.x < 0 ? 'L' : 'R', w1 = smooth(o.spine - .04, o.spine + .06, v.y), w2 = smooth(o.chest - .06, o.chest + .05, v.y), w3 = smooth(o.neck - .02, o.neck + .035, v.y), q = smooth(.03, o.sx * 1.05, x) * smooth(o.chest, o.sho, v.y) * .6, r = arm * smooth(.05, .15, x) * t; const c = w2 * (1 - w3); return [[BI.hips, 1 - w1], [BI.spine, w1 * (1 - w2)], [BI.chest, c * (1 - q) * (1 - r)], [BI['sh' + k], c * q * (1 - r)], [BI['arm' + k], c * r], [BI.neck, w3]]; };
const skirtW = (g, lo) => (v, a, t) => { const w = g * smooth(0, .75, t), s = smooth(.05, -.05, v.x), q = (lo || 0) * smooth(.55, 1, t); return [[BI.hips, 1 - w], [BI.legL, w * s * (1 - q)], [BI.legR, w * (1 - s) * (1 - q)], [BI.shinL, w * s * q], [BI.shinR, w * (1 - s) * q]]; };
// Fold helpers: ripples that deepen toward the hem, darker in the valleys
const folds = (n, amt, ph = 0, n2 = 0) => (a, t) => 1 + amt * t * (Math.sin(a * n + ph) * .7 + Math.sin(a * (n2 || n * 1.7 | 0) + ph * 2 + t * 1.5) * .3);
const shade = (C, a, t, f, k = .3) => { const v = (f(a, t) - 1) / Math.max(.001, .1); return C.multiplyScalar(1 + clamp(v * 2.2, -1, .6) * k * .55); };
function shoe(c, sole, o = {}) {
  const g = new THREE.SphereGeometry(1, 26, 18), p = g.attributes.position, L = o.l || 1, k = col(c), ks = col(sole), a = new Float32Array(p.count * 3), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const toe = smooth(.1, -1, z), heel = smooth(.2, 1, z); const w = .031 + .008 * smooth(.3, -.5, z) - .004 * heel; const top = lerp(.062, .040, toe) + .008 * smooth(-.55, -.8, z); const Y = y > 0 ? .012 + y * top : .012 + Math.max(y * .3, -.012); const flat = y < 0 ? 1.03 : 1; p.setXYZ(i, x * w * flat * (o.w || 1), Y, (z < 0 ? z * .088 : z * .040) * flat * L); t.copy(y < .06 ? ks : k); if (y >= .06) t.multiplyScalar(1 + .22 * smooth(.3, .9, y) * toe - .12 * smooth(.4, .06, y)); a.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g;
}
// A pair of shoes with nobody in them: [left, right], toes pointing along -z, standing on the floor
export function emptyShoes(who) {
  const kid = who === 'tansy', k = kid ? 1.026 : 1.24, dent = (g, cut, c) => { const p = g.attributes.position, a = g.attributes.color, q = col(c); for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), w = smooth(-.050, -.022, z); if (w > 0 && y > cut) { const d = (y - cut) * 2.1 * w; p.setY(i, y - d); const e = smooth(.002, .008, d); a.setXYZ(i, lerp(a.getX(i), q.r, e), lerp(a.getY(i), q.g, e), lerp(a.getZ(i), q.b, e)); } } return g; };
  return [-1, 1].map(s => { let l; if (kid) l = [place(dent(shoe('#d8332b', '#f4e6cc'), .046, '#6b1f1a'), 0, 0, -.004, 0, 0, 0, 1.20, 1.18, 1.20), paint(place(new THREE.TorusGeometry(.0355, .0078, 7, 22, PI), 0, .036, -.036, .12, 0, 0, 1, .80, 1.5), '#c42a24'), paint(place(new THREE.SphereGeometry(.0080, 8, 6), s * .034, .046, -.037), '#f2dba0')];
    else { const sh = [[.030, .030], [.0345, .05], [.0345, .09], [.038, .13], [.0425, .18], [.0435, .214], [.0505, .218], [.0515, .244], [.0475, .255], [.042, .250], [.037, .20], [.031, .12], [0, .11]], t = new THREE.LatheGeometry(sh.map(q => new THREE.Vector2(...q)), 26); paint(t, '#7a4c30', (c, x, y, z) => { const r = Math.hypot(x, z); if (y > .212 && r > .043) c.set('#9a6a44'); if (y < .2499 && r < .0421 && y > .109 && r < .029 + (y - .11) * .085) c.set('#3a2318'); }); const p = t.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) + Math.sin(y * 40) * .0012, y, p.getZ(i) * 1.13 + .003 * smooth(.05, .2, y)); } t.computeVertexNormals(); l = [place(shoe('#7a4c30', '#33201a', { l: 1.06, w: 1.04 }), 0, 0, -.002), t, paint(place(new THREE.TorusGeometry(.0375, .005, 6, 20), 0, .078, .001, PI / 2 + .1, 0, 0, 1, 1.18, 1), '#4f2e20'), paint(place(new THREE.TorusGeometry(.0415, .0042, 6, 22), 0, .165, .0045, PI / 2, 0, 0, 1, 1.15, 1), '#4f2e20')]; }
    for (const q of l) { q.deleteAttribute('uv'); q.computeVertexNormals(); } const g = merge(l); g.scale(k, k, k); return mesh(g, mat()); });
}
const mv = (g, x, y, z, rx, ry, rz, sx, sy, sz) => place(g, x, y, z, rx, ry, rz, sx, sy, sz);
function hand(S, o, k, x) {
  const n = 'hand' + k, y = o.sho - o.ua - o.fa, q = o.HR / .13 * 1.04, inn = -Math.sign(x), c1 = col(o.skin).multiply(col('#f7cbbb'));
  const pt = (a, b, c) => V(x + inn * a * q, y + b * q, c * q), rosy = (g, y0, y1) => paint(g, o.skin, (c, X, Y) => c.lerp(c1, .75 * smooth(y0, y1, Y)));
  // A continuous wrist, heel and thumb pad. The thumb web used to be
  // another sphere with a hard seam through the middle of the palm.
  const first = S.p.length;
  const profile = [
    [.006, .012, .015], [-.006, .013, .0175], [-.015, .013, .0205],
    [-.026, .012, .024], [-.037, .010, .0255], [-.043, .008, .0248],
    [-.048, .0055, .0215], [-.050, .002, .014]
  ];
  S.loft(profile.map(([h, w, d]) => [y + h * q, w * q, d * q, x]), {
    n: 22, sub: 18, cap1: true, b: () => [[BI[n], 1]],
    col: (a, t, v, C) => C.set(o.skin).lerp(c1, .35 * smooth(.47, 1, t))
  });
  for (let i = first; i < S.p.length; i += 3) {
    const h = (y - S.p[i + 1]) / q, z = S.p[i + 2] / q;
    const inside = smooth(-.007, .009, (S.p[i] - x) * inn / q);
    const heel = Math.exp(-(((h - .022) / .014) ** 2 + ((z + .011) / .011) ** 2));
    const cup = .0026 * (z / .025) ** 2 * smooth(.008, .039, h);
    const little = smooth(.004, .025, z);
    S.p[i] += inn * q * (cup + .0048 * inside * heel);
    S.p[i + 1] += q * .0045 * little * smooth(.022, .046, h);
  }
  fingers(S, k, pt, q, rosy);
}
// A strand of points in the world that swings, trails and catches the wind; it drives a small chain of bones
const SF = V(), SE = V(), SC = V(), SX = V(), SG = V(), UP3 = new THREE.Vector3(0, 1, 0);
// A braid or a scarf end. Every link leans toward where gravity, wind and her own movement would settle it, a little later than the link
// above, and swings past it once at most. Links never push each other, so there is nothing that could build up into a whirl.
class Strand {
  constructor(n, L, o = {}) { this.n = n; this.L = L; this.o = o; this.P = Array.from({ length: n + 1 }, () => V()); this.D = this.P.map(() => V(0, -1, 0)); this.W = this.P.map(() => V()); this.on = false; this.la = V(); this.av = V(); this.aa = V(); this.wd = new THREE.Vector2(); this.bones = Array.from({ length: n }, (_, i) => { const b = new THREE.Bone(); b.position.y = -i * L; return b; }); }
  w(v) { const x = clamp(-v.y / this.L - .5, 0, this.n - 1.001), i = x | 0, f = x - i; return [[i, 1 - f], [i + 1, f]]; }
  // a: where it hangs from, dir: which way it leaves her, rv: how fast she is travelling, yaw: which way she faces
  step(dt, a, dir, wind, t, caps, s, inv, rv, yaw) {
    const { P, D, W, n, o } = this, L = this.L * s, ph = o.ph || 0; if (!this.on || this.la.distanceToSquared(a) > 1.5) { for (let i = 1; i <= n; i++) { D[i].copy(dir).lerp(SE.set(0, -1, 0), smooth(0, .5, i / n)).normalize(); W[i].setScalar(0); } this.on = true; this.go = 0; this.yw = yaw; this.la.copy(a); this.av.setScalar(0); this.aa.setScalar(0); }
    // Carry the knot around with the head. The loose end follows a
    // little later. Fade out that delay for a cut or an instant pivot.
    const dyaw = angDiff(this.yw, yaw), slip = 1 - smooth(.32, .78, Math.abs(dyaw));
    this.yw = yaw;
    if (dyaw) for (let i = 1; i <= n; i++) {
      const angle = dyaw * (1 - slip * (.035 + .22 * i / n));
      D[i].applyAxisAngle(UP3, angle);
      W[i].applyAxisAngle(UP3, angle);
    }
    // The jolts of her head and shoulders
    { const h = Math.max(dt, .008); SF.copy(a).sub(this.la).divideScalar(h).sub(rv); this.la.copy(a); SE.copy(this.av); this.av.lerp(SF, 1 - Math.exp(-12 * dt)); SE.sub(this.av).divideScalar(h).clampLength(0, 5); this.aa.lerp(SE, 1 - Math.exp(-14 * dt)); }
    const wet = o.soak.value, w0 = Math.hypot(wind.x, wind.z), wm = Math.min(w0, 7) * (1 - .35 * wet);
    // Let the transverse flutter die away as the wind reverses. Normalising
    // after every step locked it to the old direction in an exact reversal.
    const wd = this.wd, air = 1 - Math.exp(-5 * dt), magnitude = Math.max(.15, w0);
    wd.x += (wind.x / magnitude - wd.x) * air;
    wd.y += (wind.z / magnitude - wd.y) * air;
    const go = this.go = lerp(this.go || 0, smooth(2.6, 5.6, Math.hypot(rv.x, rv.z)), 1 - Math.exp(-2.2 * dt)), bx = Math.sin(yaw), bz = Math.cos(yaw), Gv = (o.g || 9) * (1 - .55 * go * (o.run ? 1 : 0) + .30 * wet); if (o.run && go > 0) dir = SG.copy(dir).lerp(SE.set(bx, -.10, bz), go * .62).normalize(); /* always behind her back, however she turns */ const N = Math.max(1, Math.ceil(dt * 60)), h = dt / N, sx = w0 > .001 ? wind.x / w0 * wm : 0, sz = w0 > .001 ? wind.z / w0 * wm : 0, bp = (o.run || 0) * go * 6 * (1 - .35 * wet); P[0].copy(a);
    // Row Y of the inverse transform gives the floor plane beneath her.
    // On a rolling boat its world Y intercept can be far from the seat.
    const m = inv.elements, up = (this.up ||= V()).set(m[1], m[5], m[9]);
    const recline = smooth(.86, 1.46, Math.abs(o.hips.rotation.x)) * smooth(.38, .15, o.hips.position.y);
    // The plait is thickest at the nape. A flat constraint on the
    // centreline leaves its roots inside the ground and the tip hovering.
    const scale = 1 / up.length();
    const base = ((o.tail ? .052 - .020 * recline : .065 - .003 * recline) - m[13]) * scale;
    const taper = o.tail ? 0 : .028 * recline * scale;
    up.multiplyScalar(scale);
    // On her back, the hidden tie sinks just below the resting height of
    // the braid. Seat it on the same local plane as the first free link.
    P[0].addScaledVector(up, Math.max(0, base - P[0].dot(up)));
    for (let i = 1; i <= n; i++) {
      const u = i / n, d = D[i], w = W[i], gu = .66 + .24 * Math.sin(t * 1.7 - u * 1.6 + ph) + .10 * Math.sin(t * 4.3 - u * 3 + ph), rp = Math.sin(t * 6.4 - i * .95 + ph * 2) * o.fl * (.10 + .26 * wm) * u; const F = SF.set((sx + bx * bp) * gu * o.wind - wd.y * rp, clamp(wind.y, -3, 5) * o.wind * .5 - Gv, (sz + bz * bp) * gu * o.wind + wd.x * rp).multiplyScalar(.35 + .65 * u).addScaledVector(this.aa, .55); F.y += (o.rip || 0) * Math.sin(t * 5.2 - i * 1.05 + ph) * (.6 + 1.5 * wm) * u; F.y -= Gv * .65 * (1 - u); F.divideScalar(9); F.addScaledVector(dir, (o.hold || 1.5) * Math.pow(1 - u, 1.6)).normalize();
      const om = lerp(13, o.slow || 6.2, u), z2 = (1.6 + .32 * wet) * om, mx = lerp(o.cone[0], o.cone[1], u) + .30 * go * (o.run ? 1 : 0), cm = Math.cos(mx); for (let k = 0; k < N; k++) { w.addScaledVector(SE.copy(F).sub(d), om * om * h).multiplyScalar(1 / (1 + z2 * h)).clampLength(0, 5); d.addScaledVector(w, h).normalize(); w.addScaledVector(d, -w.dot(d)); }
      const cs = d.dot(dir); if (cs < cm) { d.addScaledVector(dir, -cs); if (d.lengthSq() < 1e-6) d.set(0, -1, 0); d.normalize().multiplyScalar(Math.sin(mx)).addScaledVector(dir, cm); w.multiplyScalar(.4); }
      // Running: it may lift and fall as it likes, but only swing a little to either side, so it can never wind round in a circle
      if (o.run && (o.side || go > .01)) { const nx = -bz, nz = bx, lt = d.x * nx + d.z * nz, lm = lerp(o.side ? o.side * (.45 + .55 * u) : 1, .08 + .10 * u, Math.min(1, go * 1.6)), lw = w.x * nx + w.z * nz, kd = 1 - Math.exp(-(10 * go + (o.side ? 3 : 0)) * dt); w.x -= nx * lw * kd; w.z -= nz * lw * kd; if (Math.abs(lt) > lm) { const c = Math.sign(lt) * lm - lt; d.x += nx * c; d.z += nz * c; d.normalize(); if (lw * lt > 0) { const l2 = w.x * nx + w.z * nz; w.x -= nx * l2; w.z -= nz * l2; } } }
      // Let each scarf end stream on its own side of the braid. A slight
      // outward bias at the neck stops the two ribbons folding together.
      if (o.tail) {
        const lateral = (d.x * bz - d.z * bx) * o.tail;
        const desired = .24 * (1 - u) ** 2 - .045 * u;
        const correction = Math.max(0, desired - lateral) * o.tail;
        d.x += bz * correction;
        d.z -= bx * correction;
        d.normalize();
      }
      const p = P[i].copy(P[i - 1]).addScaledVector(d, L);
      for (const q of caps) {
        SC.copy(q.b).sub(q.a);
        const v = clamp(SX.copy(p).sub(q.a).dot(SC) / Math.max(1e-6, SC.lengthSq()));
        SX.copy(p).sub(q.a).addScaledVector(SC, -v);
        const l = SX.length(), radius = q.r + s * (o.tail ? .017 : .028);
        if (l < radius) {
          if (l < .001) SX.set(bx, 0, bz);
          p.addScaledVector(SX.normalize(), radius - l);
          d.copy(p).sub(P[i - 1]).normalize();
          p.copy(P[i - 1]).addScaledVector(d, L);
          w.multiplyScalar(.6);
        }
      }
      // Behind the waist, allow for the flare of the coat beneath the
      // scarf. At ground level it rests on the spread hem and braid.
      SX.copy(p).applyMatrix4(inv);
      const hipY = o.hips.position.y;
      const below = hipY - SX.y;
      const clearance = smooth(-.05, .17, below) * smooth(.23, .10, Math.abs(SX.x));
      if (clearance > 0 && SX.z < .26) {
        const gap = Math.max(0, .105 + .15 * clearance - SX.z) * s;
        d.x += bx * gap / L;
        d.z += bz * gap / L;
        d.normalize();
        p.copy(P[i - 1]).addScaledVector(d, L);
      }
      // Keep the scarves outside the braid through turns. Propagate the
      // bend over several links so the cloth never snaps across the plait.
      if (o.braid) {
        const q = o.braid.P[Math.min(o.braid.n, Math.round(i * this.L / o.braid.L))];
        const width = ((p.x - q.x) * bz - (p.z - q.z) * bx) * o.tail;
        const push = Math.max(0, (.060 + .030 * u) * s - width) * o.tail / L;
        if (push) {
          d.x += bz * push * .48;
          d.z -= bx * push * .48;
          d.normalize();
          p.copy(P[i - 1]).addScaledVector(d, L);
        }
      }
      const floor = base - taper * u;
      if (p.dot(up) < floor) {
        const dy = clamp((floor - P[i - 1].dot(up)) / L, -1, 0);
        // The two sisters lie head-to-head in the field. Fan the fabric
        // out along the shoulders, and lay the braid away from Tansy.
        const across = (o.tail ? o.tail * 1.45 : .98) * recline;
        const fold = o.tail ? .60 * Math.sin(5.2 * u - .4) - .24 * o.tail : .87;
        const along = lerp(.65, fold, recline);
        d.x += bx * along + bz * across; d.z += bz * along - bx * across;
        d.addScaledVector(up, -d.dot(up)).setLength(Math.sqrt(1 - dy * dy)).addScaledVector(up, dy);
        p.copy(P[i - 1]).addScaledVector(d, L);
        w.addScaledVector(up, -Math.min(0, w.dot(up)));
      }
    }
    const dn = SE.set(0, -1, 0), p0 = SF.copy(P[0]).applyMatrix4(inv);
    for (let i = 0; i < n; i++) {
      const p1 = SC.copy(P[i + 1]).applyMatrix4(inv), b = this.bones[i];
      b.position.copy(p0);
      b.quaternion.setFromUnitVectors(dn, SX.copy(p1).sub(p0).normalize());
      if (o.tail) {
        const u = i / (n - 1), wave = Math.sin(t * 4.8 - u * 5 + ph);
        const roll = (.25 + .72 * go) * (1 - .32 * wet) + wave * (.11 + .15 * go);
        // Lay the broad face of the ribbon flat when it comes to rest.
        // Tangent alone would stand a sideways ribbon on its narrow edge.
        let twist = o.tail * roll * smooth(0, .67, u);
        const rest = smooth(.14, .055, Math.min(p0.y, p1.y));
        if (rest) {
          const { x, y, z, w } = b.quaternion;
          const flat = Math.atan2(x * y + z * w, y * z - x * w);
          twist += angDiff(twist, flat) * rest;
        }
        b.rotateY(twist);
      }
      p0.copy(p1);
    }
  }
}
export class Person {
  constructor(who) {
    const o = this.o = LOOK[who]; this.who = who; this.root = new THREE.Group(); this.g = new THREE.Group(); this.root.add(this.g); this.s = o.h / (o.head + 2.03 * o.HR); this.g.scale.setScalar(this.s);
    const J = this.J = {}, B = (n, p, x, y, z = 0) => { const b = new THREE.Bone(), w = p ? J[p].userData.w : [0, 0, 0]; b.name = n; b.rotation.order = 'YXZ'; b.userData.w = [x, y, z]; b.position.set(x - w[0], y - w[1], z - w[2]); (p ? J[p] : this.g).add(b); J[n] = b; };
    const lx = this.lx = who === 'tansy' ? .050 : .05; B('hips', null, 0, o.hip); B('spine', 'hips', 0, o.spine); B('chest', 'spine', 0, o.chest); B('neck', 'chest', 0, o.neck); B('head', 'neck', 0, o.head);
    for (const [k, s] of [['L', -1], ['R', 1]]) { B('sh' + k, 'chest', s * .03, o.sho - .01); B('arm' + k, 'sh' + k, s * o.sx, o.sho - .012); B('fore' + k, 'arm' + k, s * o.sx, o.sho - o.ua); B('hand' + k, 'fore' + k, s * o.sx, o.sho - o.ua - o.fa); B('leg' + k, 'hips', s * lx, o.hip); B('shin' + k, 'leg' + k, s * lx, o.hip - o.th); B('foot' + k, 'shin' + k, s * lx, o.hip - o.th - o.sh); B('kne' + k, 'leg' + k, s * lx, o.hip - o.th); B('elb' + k, 'arm' + k, s * o.sx, o.sho - o.ua); }
    this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(BN.map(n => J[n]));
    const v4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) }), cl = c => ({ value: col(c) });
    this.hairTurn = new HairTurn();
    const u = this.u = { uTurn: { value: V() }, uSwB: { value: V() }, uSwH: { value: V() }, uFl: { value: .4 }, uRn: { value: 0 }, uSoak: { value: 0 }, uEy: v4(1, 1, 0, 0), uGz: v4(0, 0, 1, 0), uBr: v4(0, 0, 0, 0), uMo: v4(...EX.calm.slice(4, 8)), uFx: v4(.2, 0, 0, 0), uTear: { value: 0 }, uSk: cl(o.skin), uI1: cl(o.i1), uI2: cl(o.i2), uBC: cl(o.brow), uLC: cl(o.lash), uOld: { value: o.old || 0 }, uEs: { value: o.es || .75 }, uFreck: { value: o.freck }, uFr: { value: who === 'gran' ? -3 : 1 }, uHr: { value: new THREE.Vector2(o.HR * .985, o.HR) }, uCgO: { value: null }, uCgN: { value: null }, uCgS: { value: new THREE.Vector2(1, 1) } }; const cape = true; /* all three of them have something that hangs: a cape, a shawl, the skirts of a coat */ this.cape = cape;
    const SH = 'attribute float sway;uniform vec3 uSwB;uniform float uFl,uRn;varying vec3 vHP;', FH = 'varying vec3 vHP;';
    this.mSkin = toon({ key: 'skin', soak: u.uSoak, wsc: 26, wdk: .10, wgl: .72, vc: true, uniforms: u, vhead: 'varying vec3 vHP;', vert: 'vHP=position;', fhead: FH, post: CEL(1, '1.,.90,.80', '.35'), rim: .5 });
    this.fab = FAB[who] ||= new Fabric(2048, { tansy: 2048, juniper: 2560, gran: 2560 }[who]); this.mCloth = toon({ key: cape ? 'clothC' : 'cloth', soak: u.uSoak, wsc: 17, wdk: .40, wgl: .62, vskin: cape ? CAPEV : '', vc: true, map: this.fab.tex, side: THREE.DoubleSide, uniforms: u, vhead: (cape ? '#define CAPEN\n' + CAPEH : '') + SH, vert: 'vHP=position;' + SWAY, fhead: FH, frag: 'diffuseColor.rgb*=.965+.07*vn(vHP.xy*vec2(26.,17.)+vHP.z*21.);', post: CEL(0, '1.,.93,.86', '.55'), back: .12 });
    this.fmat = toon({ key: 'face2', soak: u.uSoak, wsc: 4.2, wdk: .06, wgl: .42, uniforms: u, vhead: 'varying vec3 vHP;varying vec3 vCam;', vert: 'vHP=position; vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;', vshadow: '\n#ifdef USE_SHADOWMAP\nworldPosition.xyz+=uSunDir*.46;\n#endif', fhead: FACE, frag: 'gND=dot(normalize(vNormal),normalize(vViewPosition)); gFE=smoothstep(.00,.11,gND); diffuseColor.rgb=faceCol(vHP);', post: CEL(3, '1.,.90,.80', '.35*smoothstep(.015,.27,dot(A,W3))'), rim: .4 });
    this.mHair = toon({ key: 'hair2', soak: u.uSoak, wsc: 24, wdk: .46, wgl: .60, vc: true, uniforms: u, soft: true, vhead: 'attribute vec4 lk;uniform vec3 uSwH,uTurn;uniform vec2 uHr;uniform float uFl,uRn,uSoak;varying vec4 vLk;varying vec3 vHq;', vert: HV, fhead: 'varying vec4 vLk;varying vec3 vHq;uniform vec2 uHr;', frag: HP, post: CEL(2, '1.,.62,.36', '.80'), rim: .6, back: .35 });
    const S = new Skin(), K = new Skin(this.fab); this.dress(who, o, S, K); const mS = this.skinned(S, this.mSkin, .0062, { key: 'cs', cel: 1 }), mK = this.cloth = this.skinned(K, this.mCloth, .0068, { cel: 1, key: cape ? 'swC' : 'sw', vhead: 'attribute float sway;uniform vec3 uSwB;uniform float uFl,uRn;' + (cape ? CAPEH : ''), vert: SWAY, vskin: cape ? CAPEV : '', uniforms: u });
    const HR = o.HR; this.HY = HR * .985; this.headM = mesh(expressiveHead(who), this.fmat); this.headM.scale.setScalar(HR); this.headM.position.y = this.HY; J.head.add(this.headM); { const k = ink(this.headM, .0062 / HR, { key: 'hd', cel: 1 }); k.geometry = k.geometry.clone(); k.morphTargetInfluences = this.headM.morphTargetInfluences; paint(k.geometry, o.skin); }
    this.hair(who, o); this.strands = []; if (who === 'juniper') this.trail(o);
    this.digits = { geometry: mS.geometry, poses: S.fingers };
    this.limbs = new Limbs(this, BN, mS.geometry, mK.geometry, cape ? { ...K.cape, BN } : null); if (cape) { const c = this.limbs.net; u.uCgO.value = c.tO; u.uCgN.value = c.tN; u.uCgS.value.set(1 / c.NA, c.NT); }
    this.hands = { L: null, R: null }; this.hw = { L: 0, R: 0 }; this.hl = { L: null, R: null }; this.clip = null; this.cur = {}; this.expr = 'calm'; this.faceAge = 0; this.ex = EX.calm.slice(); this.ph = Math.random(); this.t = Math.random() * 20; this.talk = 0; this.blinkT = 1 + Math.random() * 2; this.pose = 'idle'; this.ik = 1; this.lp = V(); this.vel = V(); this.acc = V(); this.sq = 0; this.sqV = 0; this.hp = V(); this.hv = V(); this.bp = V(); this.bv = V(); this.lean = 0; this.look = null; this.gy = 0; this.gp = 0; this.ey = 0; this.ep = 0; this.sT = 0; this.sx = 0; this.sy = 0; this.settle = 1; this.wv = V(); this.air = 0; this.gd = { L: 0, R: 0 };
  }
  // Sitting on a seat. A long skirt can't just follow the bones: the front of it lies along her thighs and drops from the knee, and she sits on the rest
  lapOf(q, S) {
    const o = this.o, G = q.geometry, P = G.attributes.position, W = G.attributes.skinWeight, X = G.attributes.skinIndex, kn = o.hip - o.th, list = []; for (const [a, b, k] of S.laps) for (let i = a; i < b; i++) list.push([i, k]);
    const p0 = P.array.slice(), w0 = W.array.slice(), x0 = X.array.slice(), n0 = G.attributes.normal.array.slice(), p1 = p0.slice(), w1 = w0.slice(), x1 = x0.slice(), hem = .115;
    for (const [i, k] of list) { const x = p0[i * 3], y = p0[i * 3 + 1], z = p0[i * 3 + 2], u = clamp((.60 - y) / (.60 - .095)), f = smooth(.03, -.05, z), d = smooth(0, .22, u); // u: how far down the skirt, f: front or back of her
      const Y = lerp(.60, hem, u), sx = lerp(1, .86, d), th = smooth(o.hip + .03, o.hip - .05, Y), sh = smooth(kn + .035, kn - .035, Y), fold = (Math.hypot(x / .2, z / .19) - lerp(.5, 1, u)) * .02;
      // front: a hand's breadth above the thigh, and as far in front of the shin; back: flat under her, tucked in short of the knee
      const zf = -lerp(Math.abs(z), .074 + .012 * k * 2 - .024 + fold + .010 * Math.sin(x * 60) * d, d), zb = lerp(z, .052 + fold * .5, d), yb = lerp(Y, Math.max(Y, kn + .055), 1); p1[i * 3] = x * sx * (1 + .10 * sh); p1[i * 3 + 1] = lerp(yb, Y, f) + (f > .5 ? 0 : 0); p1[i * 3 + 2] = lerp(zb, zf - (k > 1 ? .014 : 0), f);
      const s = smooth(.05, -.05, x), t2 = lerp(th * .96, th, f), q2 = sh * f, w = [[BI.hips, 1 - t2], [BI.legL, t2 * s * (1 - q2)], [BI.legR, t2 * (1 - s) * (1 - q2)], [q2 > 0 && s >= .5 ? BI.shinL : BI.shinR, 0]]; if (q2 > 0) { w[3][1] = t2 * q2; } for (let c = 0; c < 4; c++) { x1[i * 4 + c] = w[c][0]; w1[i * 4 + c] = w[c][1]; } }
    this.lap = { k: 0, on: false, P: [p0, p1], set: v => { if (v === this.lap.on) return; this.lap.on = v; P.array.set(v ? p1 : p0); W.array.set(v ? w1 : w0); X.array.set(v ? x1 : x0); P.needsUpdate = W.needsUpdate = X.needsUpdate = true; if (v && !this.lap.n1) { const t = G.clone(); t.computeVertexNormals(); this.lap.n1 = t.attributes.normal.array.slice(); for (const w of S.wl.reduce((l, a, j) => (j % 2 ? l.at(-1).push(a) : l.push([a]), l), [])) for (let c = 0; c < 3; c++) { const m = (this.lap.n1[w[0] * 3 + c] + this.lap.n1[w[1] * 3 + c]) / 2; this.lap.n1[w[0] * 3 + c] = this.lap.n1[w[1] * 3 + c] = m; } } const N = G.attributes.normal; N.array.set(v ? this.lap.n1 : n0); N.needsUpdate = true; } };
  }
  skinned(S, m, w, io) { const q = new THREE.SkinnedMesh(S.build(), m); if (S.laps) this.lapOf(q, S); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.g.add(q); q.updateMatrixWorld(true); q.bind(this.skel, q.matrixWorld); if (w) { const k = ink(q, w, io); k.updateMatrixWorld(true); } return q; }
  // Shoes off: they fold away to nothing, and there was a sock under each of them all along
  barefoot(v) { v = !!v; if (v === !!this.bf || !this.shoes) return; this.bf = v; const A = this.cloth.geometry.attributes.position, q = this.p00 ||= A.array.slice(); for (const P of [A.array, ...(this.lap?.P || [])]) for (const [a, b, x] of this.shoes) for (let i = a; i < b; i++) { P[i * 3] = v ? x : q[i * 3]; P[i * 3 + 1] = v ? .030 : q[i * 3 + 1]; P[i * 3 + 2] = v ? -.012 : q[i * 3 + 2]; } A.needsUpdate = true; }
  speak(text, shown) {
    // Keep the speaking pose while the player reads. Only the reveal cursor
    // advances the lips, so pausing, skipping and replay cannot start a loop.
    this.talk = .2;
    if (!this.line || this.line.text !== text || shown < this.line.shown) {
      const keys = speechKeys(text);
      this.line = { text, keys, index: 0, hold: speechHold(keys[0]), release: 0, tail: 0, skipped: false, shown: 0,
        beats: speechBeats(text), next: 0, age: Infinity, weight: 0, question: /[?]\s*$/.test(text) };
      this.holdEyes(.32);
    }
    // Borrow a blink that's nearly due for a breath between phrases.
    // Skipping the reveal must not play every missed reaction at once.
    const prev = Math.floor(this.line.shown), next = Math.floor(shown);
    if (this.blinkT > 0 && this.blinkT < .78 && !this.eyeHold && next > prev &&
        next - prev <= 4 && /[,.:;!?…—]/.test(text.slice(prev, next))) this.blinkT = 0;
    const line = this.line;
    while (line.next < line.beats.length && line.beats[line.next].at <= next) {
      const beat = line.beats[line.next++];
      if (next - prev <= 4) {
        line.age = 0;
        line.weight = beat.weight;
      }
    }
    if (shown === text.length && next - prev > 4) line.skipped = true;
    line.shown = shown;
  }
  holdEyes(seconds) {
    this.eyeHold = Math.max(this.eyeHold || 0, seconds);
    // A blink already in motion still needs to finish.
    if (this.blinkT > 0) this.blinkT = Math.max(this.blinkT, seconds);
  }
  setFace(e) {
    if (e === 'blink') {
      if (this.blinkT >= 0) this.blinkT = 0;
      return;
    }
    if (e !== this.expr && (e === 'wow' || e === 'hurt' || e === 'worry' || e === 'brave')) {
      this.holdEyes(.56);
      this.reaction = 1;
    }
    // Riding and walking can reaffirm a mood every frame. Only a new
    // reaction should lift the corners and open the jaw again.
    if (e !== this.expr) {
      this.faceAge = 0;
      this.jawReleased = false;
    }
    this.expr = e;
    this.faceN = (this.faceN || 0) + 1;
  }
  dress(who, o, S, K) {
    // A sewn detail needs the same skin, wind and collision offsets as
    // its anchor. Binding a button to the chest left it floating in a run.
    const anchor = (r, c) => K.cape.base + r * K.cape.m + c;
    const sew = (i, geo) => {
      const start = K.p.length / 3;
      K.geo(geo, 'chest', K.wy[i]);
      for (let j = start; j < K.p.length / 3; j++) {
        for (let k = 0; k < 4; k++) {
          K.si[j * 4 + k] = K.si[i * 4 + k];
          K.sw[j * 4 + k] = K.sw[i * 4 + k];
        }
        K.cg[j * 2] = K.cg[i * 2];
        K.cg[j * 2 + 1] = K.cg[i * 2 + 1];
      }
    };
    const skin = col(o.skin), sk2 = col(o.skin).multiply(col('#f6c7b2')), lx = this.lx, E = [['L', -1], ['R', 1]]; const flesh = (a, t, v, C) => C.copy(skin);
    S.loft([[o.neck - .05, .056, .046, 0, .004], [o.neck - .012, .042, .039, 0, .005], [o.neck + .014, .0355, .0365, 0, .006], [o.neck + .04, .0345, .037, 0, .007], [o.head + .035, .038, .044, 0, .010], [o.head + .058, .042, .050, 0, .014]], { n: 16, b: v => { const a = smooth(o.neck - .02, o.neck + .02, v.y), c = smooth(o.neck + .015, o.head + .012, v.y); return [[BI.chest, 1 - a], [BI.neck, a * (1 - c)], [BI.head, a * c]]; }, col: (a, t, v, C) => C.copy(skin).lerp(TMPS.copy(skin).multiply(TMPQ.set('#f6dcd2')), .8 * smooth(o.neck - .004, o.head + .01, v.y) * smooth(-.4, .7, -Math.sin(a))) });
    for (const s of [-1, 1]) {
      const y = o.head + o.HR * .93, r = o.HR * (who === 'juniper' ? .93 : 1);
      const ear = earGeo(s, r, y, o.skin);
      // Gran's temples tuck behind the hair at the upper rim of each ear.
      if (who === 'gran') ear.translate(-s * .042 * r, -.111 * r, -.320 * r);
      S.geo(ear, 'head');
    }
    for (const [k, s] of E) hand(S, o, k, s * o.sx);
    if (who === 'tansy') {
      for (const [k, s] of E) {
        const x = s * o.sx, ye = o.sho - o.ua, yw = ye - o.fa; S.loft([[ye + .050, .020, .021, x], [ye + .046, .0290, .0300, x], [ye + .02, .0305, .032, x], [ye - .015, .0305, .033, x], [ye - .05, .028, .030, x], [yw + .032, .021, .024, x], [yw + .008, .016, .021, x], [yw - .005, .014, .019, x], [yw - .016, .011, .015, x], [yw - .022, .007, .012, x]], { n: 14, b: armW(o, k), col: (a, t, v, C) => C.copy(skin).lerp(sk2, .5 * Math.exp(-(((v.y - ye) / .02) ** 2))) });
        S.loft([[.4872, .054, .060, s * lx], [.4143, .051, .056, s * lx], [.3465, .0425, .046, s * lx], [.3100, .0415, .045, s * lx, -.003], [.2738, .0395, .044, s * lx, .003], [.2170, .041, .047, s * lx, .008], [.1447, .032, .037, s * lx, .005], [.0827, .025, .030, s * lx, .002], [.0465, .024, .029, s * lx]], { n: 18, b: legW(o, k), col: (a, t, v, C) => C.copy(skin).lerp(sk2, .75 * Math.exp(-(((v.y - .31) / .022) ** 2)) * smooth(.2, -.8, Math.sin(a))) });
        // Slouched socks: three fat rolls
        const scr = (a, t) => 1 + .115 * Math.sin(t * 20 + Math.sin(a + s) * 1.1) * smooth(.10, .28, t) * smooth(1, .84, t) + .02 * Math.sin(a * 5 + t * 9) * t; K.loft([[.1881, .033, .038, s * lx, .006], [.1963, .044, .049, s * lx, .006], [.1777, .0515, .058, s * lx, .006], [.1509, .0510, .058, s * lx, .005], [.1219, .0495, .057, s * lx, .004], [.0951, .0455, .053, s * lx, .002], [.0723, .040, .048, s * lx, 0], [.0465, .031, .038, s * lx]], { n: 26, sub: 50, dir: -1, b: legW(o, k), mod: scr, tx: { n: 'sock', d: 1700, f: TANSY.sock }, col: (a, t, v, C) => C.set(WH).multiplyScalar(1 + (scr(a, t) - 1) * 1.5) });
        const f = 'foot' + k; K.geo(place(shoe('#f8f2e7', '#e4d9c6'), s * lx, .002, -.004, 0, 0, 0, 1.03, .97, 1.04), f); /* a sock, for when the shoes are off */ const b0 = K.p.length / 3; K.geo(place(shoe('#d8332b', '#f4e6cc'), s * lx, 0, -.004, 0, 0, 0, 1.20, 1.18, 1.20), f); K.geo(paint(place(new THREE.TorusGeometry(.0355, .0078, 7, 22, PI), s * lx, .040, -.036, .12, 0, 0, 1, .94, 1.5), '#c42a24'), f); K.geo(paint(place(new THREE.SphereGeometry(.0080, 8, 6), s * (lx + .034), .050, -.037), '#f2dba0'), f); (this.shoes ||= []).push([b0, K.p.length / 3, s * lx]);
        // Wide shorts with a deep turned-up cuff
        const F = folds(4, .045, s);
        const inseam = (a, t) => F(a, t) * (1 - .195 * smooth(-.45, -1, s * Math.cos(a)) * smooth(.20, .54, t));
        K.loft([[.5747, .046, .062, s * .042], [.5289, .066, .084, s * .050], [.4768, .0735, .090, s * .058], [.4377, .0770, .0925, s * .062], [.4367, .0830, .0985, s * .063], [.4101, .0862, .1015, s * .064], [.3726, .0868, .1020, s * .065], [.3694, .0760, .0900, s * .064], [.3934, .058, .068, s * .060]], { n: 34, sub: 40, dir: -1, sq: .86, b: legW(o, k), nm: v => [v.x / .0085, .06, v.z / .0064, smooth(.465, .52, v.y)], mod: inseam,
          dy: (a, t) => .004 * smooth(.12, .51, t) * (s * Math.cos(a) + .6 * Math.sin(3 * a + .8)),
          sw: t => .12 * smooth(.3, .8, t), tx: { n: 'leg' + k, d: 1700, f: TANSY.leg(s) },
          col: (a, t, v, C) => C.set(WH).multiplyScalar(1 + 2.8 * (F(a, t) - 1) - .36 * smooth(.76, .91, t)) });
        // Keep the puff above the elbow. A bulky roll below the
        // joint cut through the cape on the backswing of a run.
        K.loft([[.790, .030, .034, x], [.775, .041, .045, x], [.745, .046, .050, x], [.715, .045, .048, x],
          [.695, .039, .042, x], [.694, .043, .046, x], [.666, .044, .047, x], [.664, .038, .042, x], [.676, .023, .026, x]], {
          n: 24, sub: 26, dir: -1, b: armW(o, k),
          mod: (a, t) => 1 + .05 * Math.sin(a * 6) * Math.sin(t * PI),
          tx: { n: 'slv', d: 1700, f: TANSY.sleeve }, col: WH
        });
      }
      const D = { b: torW(o), n: 30 }; K.loft([[.5738, .068, .053], [.5926, .071, .057], [.6208, .074, .059], [.6536, .088, .072], [.70, .086, .068], [.77, .086, .064], [.808, .070, .054], [.832, .043, .041], [.848, .038, .038]], { ...D, sub: 30, tx: { n: 'shirt', d: 1200, f: TANSY.shirt }, col: WH });
      const Fh = folds(6, .02); K.loft([[.6217, .084, .070], [.6198, .0905, .0765], [.6048, .092, .078], [.6020, .091, .077], [.5738, .098, .084], [.5414, .097, .078], [.5081, .076, .060], [.4872, .02, .03]], { n: 36, sub: 26, cap1: 1, dir: -1, b: (v) => { const w = smooth(.58, .47, v.y) * .55, s = smooth(.05, -.05, v.x); return [[BI.hips, 1 - w], [BI.legL, w * s], [BI.legR, w * (1 - s)]]; }, nm: v => [v.x / .0085, .06, v.z / .0064, smooth(.595, .56, v.y)], mod: Fh, tx: { n: 'top', d: 1700, f: TANSY.top }, col: WH });
      K.geo(paint(place(new THREE.TorusGeometry(.0120, .0030, 6, 4), 0, .6135, -.0805, 0, 0, PI / 4, 1.15, 1, 1), '#e0b04a'), 'hips');
      // Capelet: a flared circle of plain mustard wool with a thick cream band rolled round the hem, open below the buttons
      // Broad folds off each shoulder die away at the placket, leaving
      // a flat seat for the buttons and a softer, uneven roll at the hem.
      const flares = folds(5, .064, .6, 8);
      const Fc = (a, t) => flares(a, t) + .036 * Math.sin(9 * a + t * 2)
        * smooth(.14, .62, t) * smooth(-.94, -.36, Math.sin(a));
      K.loft([[.8480, .040, .040], [.8430, .064, .056], [.8317, .106, .078], [.8073, .144, .102], [.7673, .178, .136], [.7203, .205, .168], [.6838, .222, .188], [.6803, .2325, .1985], [.6594, .2385, .2045], [.6420, .2340, .2000], [.6394, .2150, .1830]], { n: 76, sub: 54, dir: -1, b: torW(o, .86), mod: Fc, dy: (a, t) => {
          const front = Math.abs((a > PI ? a - TAU : a) + PI / 2);
          // Keep the arch broad enough to resolve across the collision
          // net. A sharp V folded the outline over her fingers when seated.
          const opening = .048 * Math.exp(-((front / .22) ** 2));
          const sleeves = .023 * Math.exp(-(((front - .58) / .35) ** 2));
          // The wool hangs from her shoulders. Turn the hem back up over
          // the two sleeves without pulling the placket off the chest.
          const shoulder = .022 * Math.cos(a) ** 4 * smooth(.23, .77, t);
          return shoulder + t * t * (opening + sleeves - .018 * smooth(.2, 1, Math.sin(a)) - .009 * Math.sin(a * 5 + .6));
        }, sw: (t, a) => 1.15 * Math.min(1, t / .60) ** 1.5, tx: { n: 'cape', d: 1500, f: TANSY.cape }, cape: 1,
        col: (a, t, v, C) => {
          // Tint the raised ridges and warm the hollows. Keep it subtle
          // on the cream binding and darken only the turned-under lip.
          const q = (smooth(-.046, .046, Fc(a, t) - 1) - .5) * (1 - .6 * smooth(.6, .7, t));
          const shadow = smooth(.34, .14, t) + smooth(.86, 1, t);
          return C.setRGB(1 + .17 * q - .08 * shadow, 1 + .42 * q - .24 * shadow, 1 + .32 * q - .22 * shadow);
        }
      });
      // Two collar points fold over the cape either side of the opening.
      const notch = a => Math.exp(-((Math.sin(a / 2 + PI / 4) / .080) ** 2));
      const collarTip = a => Math.exp(-((Math.sin(a / 2 + PI / 4 - .17) / .19) ** 2))
        + Math.exp(-((Math.sin(a / 2 + PI / 4 + .17) / .19) ** 2));
      K.loft([[.858, .038, .038], [.861, .045, .044], [.853, .068, .061], [.842, .088, .077], [.840, .091, .080], [.836, .090, .079], [.832, .080, .070]], { n: 48, sub: 14, dir: -1, b: torW(o, .1), mod: (a, t) => 1 + smooth(.24, .72, t) * (.26 * collarTip(a) - .32 * notch(a) - .06 * notch(a + PI)),
        dy: (a, t) => -.016 * smooth(.14, .82, t) * collarTip(a), sw: t => .1 * t, tx: { n: 'collar', d: 1300, f: TANSY.collar }, col: WH });
      for (const row of [17, 24]) {
        const i = anchor(row, K.cape.n * .75), centre = V().fromArray(K.p, 3 * i);
        const tangent = V().fromArray(K.p, 3 * (i - K.cape.m)).sub(V().fromArray(K.p, 3 * (i + K.cape.m))).normalize();
        const a = Math.atan2(tangent.z, tangent.y);
        const brass = (geo, height, color, rotation = 0) => {
          const { x, y, z } = centre;
          sew(i, paint(place(geo, x, y + height * Math.sin(a), z - height * Math.cos(a), a + rotation), color));
        };
        brass(new THREE.CylinderGeometry(.0105, .0115, .0055, 18), .002, '#8c541e', -PI / 2);
        brass(new THREE.TorusGeometry(.009, .0024, 6, 18), .005, '#e9b44d');
        brass(new THREE.SphereGeometry(.0034, 8, 6), .004, '#4e2b19');
      }
    }
    if (who === 'juniper') {
      const cream = col('#f3e8d2'), blue = col('#3558a6'), blue2 = col('#22386f'), gold = col('#eeb443'), lea = col('#7a4c30'), lea2 = col('#4f2e20');
      for (const [k, s] of E) {
        const x = s * o.sx, ye = o.sho - o.ua, yw = ye - o.fa; S.loft([[yw + .03, .021, .023, x], [yw + .01, .017, .020, x], [yw - .003, .014, .017, x], [yw - .013, .009, .013, x], [yw - .020, .007, .011, x]], { n: 12, b: armW(o, k), col: flesh });
        // Bias the gathers towards the outside of the elbow and ease
        // them into the smooth, reinforced cuff.
        const Fs = (a, t) => 1 + .054 * Math.sin(t * 28 + Math.sin(a) * 1.6 + s * .3)
          * Math.exp(-(((t - .46) / .13) ** 2)) + .023 * Math.sin(a * 4)
          + .062 * Math.sin(a * 7 + s * .7 + 2 * t) * Math.exp(-(((t - .58) / .09) ** 2));
        K.loft([[yw + .10, .026, .029, x], [yw + .062, .0315, .035, x], [yw + .036, .0305, .034, x], [yw + .035, .0345, .038, x], [yw + .010, .0350, .0385, x], [yw + .009, .029, .032, x], [yw + .016, .020, .023, x]], { n: 18, sub: 20, dir: -1, b: armW(o, k), col: (a, t, v, C) => C.set('#fbf0dc').multiplyScalar(1 - .10 * (.5 + .5 * Math.sin(a * 9))) }); K.loft([[o.sho + .020, .018, .020, x * .60], [o.sho + .010, .036, .040, x * .83], [o.sho - .025, .0470, .051, x * .97], [o.sho - .08, .0475, .052, x], [ye + .03, .0470, .052, x], [ye - .02, .0520, .057, x], [ye - .054, .0575, .063, x], [yw + .081, .0530, .058, x], [yw + .070, .0460, .051, x], [yw + .068, .0505, .0555, x], [yw + .050, .0515, .0565, x], [yw + .049, .044, .048, x], [yw + .060, .030, .034, x]], { n: 28, sub: 52, dir: -1, b: armW(o, k), mod: Fs, tx: { n: 'slv', d: 1700, f: JUNIPER.sleeve, x: { yw } }, col: (a, t, v, C) => C.set(WH).multiplyScalar(v.y < yw + .072 ? 1 : 1 + (Fs(a, t) - 1) * 4.5) });
        const Ft = (a, t) => 1 + .05 * Math.sin(a * 5 + t * 5) * t + .05 * Math.sin(t * 30 + a) * smooth(.62, .85, t); K.loft([[.655, .034, .043, s * .028], [.60, .046, .054, s * .039], [.53, .049, .058, s * .046], [.43, .053, .058, s * .050], [.335, .058, .063, s * .052, -.003], [.28, .063, .068, s * .052], [.248, .064, .069, s * .052, .002], [.222, .052, .056, s * lx, .002], [.215, .036, .04, s * lx]], { n: 22, sub: 40, dir: -1, b: legW(o, k), mod: Ft, sw: t => .05 * t, tx: { n: 'legs', d: 1100, f: JUNIPER.legs }, col: (a, t, v, C) => C.set(WH).multiplyScalar(1 + (Ft(a, t) - 1) * 3.4) });
        // A ribbed sock and then the boot over it
        K.loft([[.270, .030, .034, s * lx], [.262, .0345, .0385, s * lx, .002], [.20, .0345, .0385, s * lx, .003], [.14, .030, .0345, s * lx, .004], [.085, .026, .0315, s * lx, .002], [.046, .027, .035, s * lx]], { n: 20, sub: 26, dir: -1, b: legW(o, k), mod: (a, t) => 1 + .022 * Math.sin(a * 10), col: (a, t, v, C) => C.set('#d8c39a').lerp(SOCK, smooth(.010, .006, Math.abs(v.y - .205)) + smooth(.010, .006, Math.abs(v.y - .172)) + smooth(.010, .006, Math.abs(v.y - .139))).multiplyScalar(1 + .09 * Math.sin(a * 10)) }); K.geo(paint(place(shoe('#d8c39a', '#c4ad82'), s * lx, .002, -.002, 0, 0, 0, .96, .91, 1.0), '#d8c39a', (c, x, y, z) => c.lerp(SOCK, Math.max(smooth(-.046, -.056, z), smooth(.014, .022, z) * smooth(.050, .036, y)))), 'foot' + k); const b0 = K.p.length / 3;
        K.loft([[.252, .036, .04, s * lx], [.256, .046, .050, s * lx, .002], [.245, .0495, .054, s * lx, .002], [.218, .0485, .053, s * lx, .002], [.214, .0425, .047, s * lx, .002], [.17, .0405, .047, s * lx, .004], [.11, .0335, .040, s * lx, .003], [.07, .0335, .040, s * lx], [.045, .034, .042, s * lx]], { n: 20, sub: 30, dir: -1, b: legW(o, k), mod: (a, t) => 1 + .018 * Math.sin(t * 28) * smooth(.4, .7, t), tx: { n: 'boot', d: 1700, f: JUNIPER.boot }, col: (a, t, v, C) => C.set(WH) });
        K.geo(place(shoe('#7a4c30', '#33201a', { l: 1.06, w: 1.04 }), s * lx, 0, -.002), 'foot' + k); K.geo(paint(place(new THREE.TorusGeometry(.0375, .005, 6, 20), s * lx, .078, .001, PI / 2 + .1, 0, 0, 1, 1.18, 1), '#4f2e20'), 'foot' + k); K.geo(paint(place(new THREE.TorusGeometry(.0075, .0022, 5, 4), s * (lx + .0385), .079, -.004, 0, PI / 2, PI / 4), '#ffd36b'), 'foot' + k); K.geo(paint(place(new THREE.TorusGeometry(.0415, .0042, 6, 22), s * lx, .165, .0045, PI / 2, 0, 0, 1, 1.15, 1), '#4f2e20'), 'shin' + k); (this.shoes ||= []).push([b0, K.p.length / 3, s * lx]);
      }
      const fr = a => { let d = a + PI / 2; if (d > PI) d -= TAU; return d; };
      const bodyStart = K.p.length / 3, panels = 44, torso = torW(o);
      K.loft([[.655, .066, .056], [.674, .066, .056], [.690, .082, .069], [.712, .090, .074], [.78, .0935, .0755], [.85, .0965, .0735], [.892, .080, .058], [.914, .052, .046], [.93, .044, .042], [.955, .047, .045], [.958, .043, .041]], { n: panels, sub: 34, b: torso, tx: { n: 'body', d: 1700, f: JUNIPER.body }, mod: (a, t) => 1 + .032 * Math.sin(a * 8 + 2 * t) * smooth(.2, .31, t) * smooth(.45, .31, t),
        col: (a, t, v, C) => C.set(WH).multiplyScalar(1 - .16 * smooth(.78, .66, v.y) - .23 * smooth(.799, .86, v.y)) });
      // One continuous trouser yoke under the open coat, including the
      // inside of each leg when a high step pulls the two legs apart.
      K.loft([[.664, .058, .048], [.624, .081, .066], [.587, .090, .067], [.555, .080, .059], [.53, .023, .030]], {
        n: 28, dir: -1, b: one('hips'), cap1: 1,
        col: (a, t, v, C) => C.copy(cream).multiplyScalar(.92 - .3 * Math.exp(-((v.x / .002) ** 2)))
      });
      // A turned brass lip and a recessed face, seated along each
      // panel's local normal. Leave the diagonal between rows clear
      // for the leather strap and anchor each stud to the coat itself.
      const profile = [[6, -2], [8, 0], [8, 3], [7, 4.8], [5.4, 4.6], [4.6, 3.4], [0, 3.8]];
      const finish = ['#7f4823', '#9e6126', '#d89832', '#ffda79', '#ffcd62', '#b57628', '#e9aa42'];
      const at = i => V().fromArray(K.p, 3 * i);
      for (const [side, rows] of [[1, [15, 17]], [-1, [10, 12, 14]]]) for (const r of rows) {
        const i = bodyStart + r * (panels + 1) + panels * .75 + side * 3;
        const normal = at(i + panels + 1).sub(at(i - panels - 1)).cross(at(i + 1).sub(at(i - 1))).normalize();
        const stud = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)), 12);
        paint(stud, '#fff', (c, x, y, z, j) => c.set(finish[j % finish.length]));
        stud.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), normal));
        sew(i, stud.translate(...at(i).toArray()));
      }
      // Strap and toggles flex with the same spine/chest blend as the
      // coat. A rigid chest attachment slid over the belt in a deep bend.
      const strapWeight = v => torso(v, 0, 0);
      // A flat leather strap with a rolled, burnished edge. Build the
      // section across the chest, independent of the curve's torsion.
      const path = new THREE.CatmullRomCurve3([[-.066, .898, -.034], [-.050, .872, -.066],
        [-.014, .822, -.083], [.024, .768, -.084], [.058, .712, -.070], [.080, .676, -.040]].map(p => V(...p)));
      const strap = new THREE.TubeGeometry(path, 36, .0066, 8);
      const leather = ['#713d25', '#c28653', '#8a5232', '#b57141', '#6a321b', '#572e1e', '#472219', '#572e1e', '#713d25'];
      for (let i = 0; i <= 36; i++) {
        const p = path.getPointAt(i / 36), tangent = path.getTangentAt(i / 36);
        const normal = V(p.x * .64, 0, p.z).normalize(), side = V().crossVectors(tangent, normal).normalize();
        normal.crossVectors(side, tangent);
        for (let j = 0; j <= 8; j++) {
          const angle = j * PI / 4;
          const v = p.clone().addScaledVector(side, .009 * Math.cos(angle)).addScaledVector(normal, .0036 * Math.sin(angle));
          strap.attributes.position.setXYZ(i * 9 + j, v.x, v.y, v.z);
        }
      }
      K.geo(paint(strap, '#fff', (c, x, y, z, i) => c.set(leather[i % leather.length])), strapWeight);
      for (const [x, y, z] of [[-.010, .817, -.0905], [.028, .762, -.0915]]) {
        K.geo(paint(place(new THREE.CapsuleGeometry(.0062, .013, 4, 10), x, y, z, 0, 0, .62), '#f0bb4c'), strapWeight);
        for (const q of [-1, 1]) K.geo(paint(place(new THREE.TorusGeometry(.0088, .0026, 6, 16),
          x + q * .0135, y + q * .0110, z + .003, 0, 0, .7, 1.25, .8, 1), '#d8962f'), strapWeight);
      }
      K.loft([[.688, .064, .054], [.690, .0735, .0625], [.650, .0755, .0645], [.648, .066, .056]], {
        n: 36, sub: 10, dir: -1, b: torso, tx: { n: 'belt', d: 1600, f: JUNIPER.belt }, col: WH
      });
      const frame = new THREE.CatmullRomCurve3([[-16, 17], [16, 17], [21, 15], [22, 11], [22, -11], [21, -15],
        [16, -17], [-16, -17], [-21, -15], [-22, -11], [-22, 11], [-21, 15]].map(([x, y]) => V(.001 * x, .67 + .001 * y, -.067)), true, 'catmullrom', .14);
      K.geo(paint(new THREE.TubeGeometry(frame, 36, .004, 6, true), '#ffcf64',
        (c, x, y, z) => c.lerp(lea, smooth(-.071, -.063, z))), strapWeight);
      K.geo(paint(place(new THREE.CapsuleGeometry(.0024, .019, 3, 6), -.012, .670, -.070, 0, 0, PI / 2), '#f2c766'), strapWeight);
      // Pouch sits above the skirt on a short loop, fastened to the belt.
      K.geo(paint(place(new THREE.BoxGeometry(.025, .034, .020), .083, .668, -.025), '#68402b'), 'hips');
      K.geo(paint(place(new THREE.SphereGeometry(1, 18, 12), .106, .646, -.021, 0, 0, .28, .018, .034, .032), '#8d5a38'), 'hips');
      K.geo(paint(place(new THREE.SphereGeometry(1, 18, 10, 0, TAU, 0, 1.66), .108, .652, -.021, 0, 0, .28, .019, .030, .033), '#6b4029'), 'hips');
      K.geo(paint(new THREE.SphereGeometry(.0052, 8, 6).translate(.126, .652, -.021), '#ffd36b'), 'hips');
      // Coat skirt, open at the front, with deep folds and gold piping
      const Fk = folds(7, .125, .4, 11), gp = .17; K.loft([[.662, .070, .059], [.650, .080, .068], [.61, .108, .095], [.53, .146, .136], [.44, .180, .174], [.36, .206, .201], [.318, .217, .213], [.312, .216, .212]], { n: 84, sub: 40, dir: -1, a0: -PI / 2 + gp, a1: -PI / 2 + TAU - gp, cape: 2, b: one('hips'), mod: Fk, dy: (a, t) => { const d = Math.abs(fr(a)); return .062 * t * t * Math.exp(-((d / .55) ** 2)); }, col: (a, t, v, C) => { C.set(WH).multiplyScalar(1 - .14 * smooth(.4, 0, t)); shade(C, a, t, Fk, .8); return C; }, tx: { n: 'skirt', d: 1680, f: JUNIPER.skirt } });
      // Scarf wrap
      const cr = (a, t) => 4.1 * t + JUNIPER.wrap(a);
      const Fw = (a, t) => 1 + (.132 * Math.pow(Math.abs(Math.sin(PI * cr(a, t))), .6) - .10) * smooth(0, .12, t) * smooth(1, .90, t) + .03 * Math.sin(a * 3 + t * 5) * Math.sin(t * PI);
      K.loft([[.920, .035, .035, 0, .004], [.886, .078, .070, 0, .002], [.872, .104, .092, 0, -.004], [.876, .120, .108, 0, -.008], [.893, .124, .112, 0, -.010], [.912, .117, .107, 0, -.007], [.930, .107, .099, 0, -.004], [.947, .096, .089, 0, 0], [.961, .080, .076, 0, .003], [.965, .063, .061, 0, .005], [.960, .036, .035, 0, .004]], { n: 64, sub: 56, dy: (a, t) => (-.030 * Math.exp(-((fr(a) + .35) ** 2) / .7) + .012 * Math.sin(a + .4)) * Math.sin(PI * Math.min(1, t * 1.25)), dir: 1, b: v => [[BI.chest, .78], [BI.neck, .22]], mod: Fw, tx: { n: 'scarf', d: 1500, f: JUNIPER.scarf },
        col: (a, t, v, C) => {
          const crest = Math.abs(Math.sin(PI * cr(a, t))) - .52;
          return C.setRGB(1 + .14 * crest, 1 + .45 * crest, 1 + .38 * crest);
        }
      });
    }
    if (who === 'gran') {
      const ros = col('#b0485a'), ro2 = col('#7d2f45'), cre = col('#fff5e2'), mus = col('#ffb950'), mu2 = col('#e07f2a');
      for (const [k, s] of E) {
        const x = s * o.sx, ye = o.sho - o.ua, yw = ye - o.fa; S.loft([[yw + .03, .021, .023, x], [yw + .01, .017, .020, x], [yw - .003, .014, .017, x], [yw - .013, .009, .013, x], [yw - .020, .007, .011, x]], { n: 12, b: armW(o, k), col: flesh });
        const Fs = (a, t) => 1 + .05 * Math.sin(t * 24 + Math.sin(a) * 1.4) * Math.exp(-(((t - .52) / .2) ** 2)) + .02 * Math.sin(a * 5); K.loft([[o.sho + .004, .012, .014, x * .80], [o.sho - .004, .030, .034, x * .92], [o.sho - .028, .041, .046, x], [o.sho - .08, .044, .048, x], [ye + .01, .040, .045, x], [yw + .05, .042, .047, x], [yw + .028, .037, .041, x], [yw + .024, .030, .033, x], [yw + .020, .035, .038, x], [yw + .008, .036, .039, x], [yw + .006, .026, .029, x]], { n: 22, sub: 40, dir: -1, b: armW(o, k), mod: Fs, tx: { n: 'slv', d: 1500, f: GRAN.sleeve, x: { yw } }, col: (a, t, v, C) => C.set(WH).multiplyScalar(v.y < yw + .026 ? 1 : 1 + (Fs(a, t) - 1) * 4) });
        K.loft([[.5, .044, .048, s * lx], [.3, .036, .038, s * lx], [.2, .034, .038, s * lx], [.1, .026, .03, s * lx], [.045, .025, .031, s * lx]], { n: 14, dir: -1, b: legW(o, k), col: '#efe0cc' }); K.geo(place(shoe('#6a3d36', '#3a2420'), s * lx, 0, -.002), 'foot' + k);
      }
      K.loft([[.60, .098, .086], [.66, .100, .089], [.73, .104, .092], [.79, .100, .080], [.836, .080, .060], [.858, .052, .047], [.872, .042, .041], [.892, .044, .043], [.896, .038, .037]], { n: 40, sub: 30, b: torW(o), tx: { n: 'bodice', d: 1000, f: GRAN.bodice }, col: WH }); for (let i = 0; i < 3; i++) K.geo(paint(new THREE.SphereGeometry(.0072, 10, 8).translate(0, .82 - i * .038, -.071 - i * .009), '#ffe3b0'), 'chest');
      const Fd = folds(11, .075, .3, 17); K.loft([[.625, .099, .087], [.60, .108, .096], [.54, .130, .116], [.42, .158, .147], [.28, .186, .178], [.15, .207, .201], [.098, .212, .207], [.092, .206, .201]], { n: 84, sub: 46, dir: -1, lap: 1, b: skirtW(.6, .4), mod: Fd, sw: t => .75 * t ** 1.7, tx: { n: 'skirt', d: 1440, f: GRAN.skirt }, col: (a, t, v, C) => shade(C.set(WH), a, t, Fd, .75) });
      const Fa = (a, t) => Fd(a, t * .96) + .02, m = PI / 2, hw = .82; K.loft([[.628, .101, .089], [.60, .111, .099], [.54, .133, .119], [.42, .161, .150], [.28, .189, .181], [.215, .200, .193]], { n: 48, sub: 48, dir: -1, a0: -m - hw, a1: -m + hw, lap: 1.02, b: skirtW(.6, .4), mod: Fa, dy: (a, t) => { const d = Math.abs(a + m) / hw; return .07 * t * t * smooth(.55, 1, d) ** 1.4 - .006 * Math.abs(Math.sin(a * 16)) * smooth(.9, 1, t); }, sw: t => .7 * t ** 1.7, tx: { n: 'apron', d: 1700, f: GRAN.apron }, col: (a, t, v, C) => shade(C.set(WH), a, t, Fd, .45) });
      K.loft([[.640, .096, .084], [.641, .104, .092], [.612, .110, .098], [.610, .100, .088]], { n: 32, sub: 8, dir: -1, b: torW(o), col: (a, t, v, C) => C.copy(cre).multiplyScalar(.95) }); for (const s of [-1, 1]) { K.geo(paint(place(new THREE.SphereGeometry(1, 12, 8), s * .034, .632, .112, 0, s * .3, s * .35, .036, .019, .011), '#fff5e2'), 'hips', .1); K.geo(paint(place(new THREE.BoxGeometry(.024, .15, .005, 1, 6), s * .026, .545, .135, .22, 0, s * .16), '#fff5e2'), 'hips', .5); }
      // Knitted shawl with a pointed back, a loose knot and a fringe
      const Fh = folds(6, .07, .9, 10), hem = a => { const c = Math.sin(a); let d = a + PI / 2; if (d > PI) d -= TAU; return (c > 0 ? -.075 * c ** 3 : 0) + .150 * Math.exp(-((Math.abs(d) / .62) ** 2.2)); }; K.loft([[.884, .040, .040], [.880, .060, .055], [.870, .116, .090], [.840, .158, .116], [.785, .176, .137], [.715, .184, .152], [.668, .190, .162], [.663, .188, .160]], { n: 96, sub: 44, dir: -1, b: torW(o, .5), mod: Fh, dy: (a, t) => hem(a) * t * t, sw: t => .85 * t ** 1.6, cape: 1, tx: { n: 'shawl', d: 1720, f: GRAN.shawl }, col: (a, t, v, C) => shade(C.set(WH), a, t, Fh, .7) });
      for (let i = 0; i < K.cape.n; i++) {
        const id = anchor(K.cape.sub, i), a = i * TAU / K.cape.n;
        const { x, y, z } = V().fromArray(K.p, id * 3);
        const drop = .032 + .007 * (.5 + .5 * Math.sin(a * 7)) - .014 * smooth(-.68, -1, Math.sin(a));
        const tuft = new THREE.LatheGeometry([
          [0, .004], [.005, .003], [.004, -.005], [.0066, -drop * .76],
          [.0055, -drop], [.003, -drop - .0015], [0, -drop - .002]
        ].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 7);
        sew(id, paint(place(tuft, x, y, z, .12 * Math.cos(a), 0, .13 * Math.sin(3 * a)), ['#eebb59', '#dda94b'][i & 1]));
      }
      K.geo(paint(place(new THREE.SphereGeometry(1, 14, 10), 0, .838, -.074, .3, 0, 0, .0155, .0155, .009), '#d8a23c'), 'chest');
    }
  }
  hair(who, o) {
    const HR = o.HR, HY = this.HY, L = [], c1 = o.h1, c2 = o.h2;
    // Fit a stationary layer to the face itself. Raise only the crown under
    // the part, keeping the edge buried in the forehead and behind the ears.
    const cap = headGeo(who), cp = cap.attributes.position, ix = [];
    const old = who === 'gran', braid = who === 'juniper';
    const low = old ? -.14 : braid ? -.44 : -.60;
    const edge = new Float32Array(cp.count);
    for (let k = 0; k < cp.count; k++) {
      const x = cp.getX(k), y = cp.getY(k), z = cp.getZ(k);
      const front = 1 - smooth(-.80, -.26, z);
      const part = Math.abs(x - (braid ? .25 : .10));
      const hairline = (old ? .82 : .64) + front * (.088 - .15 * part + .025 * Math.sin(16 * x + .6));
      const ear = .55 * smooth(-.35, .16, z) - (braid ? .16 * smooth(-.25, 0, z) : 0);
      edge[k] = Math.min(Math.max(z - (braid ? .20 : .16), y - hairline + ear), y - low + .10 * z);
      const crown = smooth(.67, 1.055, y) * smooth(0, .16, edge[k]);
      const radius = 1 + .03 * clamp(edge[k] / .07, -1.6, 1) + (old ? .09 : .14) * crown;
      cp.setXYZ(k, x * radius, y * radius, z * radius);
    }
    const indices = cap.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      if (Math.max(edge[a], edge[b], edge[c]) > -.02) ix.push(a, b, c);
    }
    cap.setIndex(ix);
    cap.computeVertexNormals();
    // Blend the coincident pole vertices into a smooth crown.
    const normal = cap.attributes.normal;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const blend = smooth(.83, 1.175, y);
      normal.setXYZ(i, lerp(normal.getX(i), x, blend), lerp(normal.getY(i), y, blend), lerp(normal.getZ(i), z, blend));
    }
    cap.normalizeNormals();
    cap.scale(HR, HR, HR).translate(0, HY, 0);
    cap.deleteAttribute('uv');
    paint(cap, col(c1).lerp(col(c2), old ? .42 : .22));
    L.push(cap);
    if (who === 'tansy') {
      tansyHair(this.hs = new Hair(HR, HY, c1, c2, { seed: 4021 }));
    }
    if (who === 'juniper') {
      juniperHair(this.hs = new Hair(HR, HY, c1, c2, { seed: 977 }));
    }
    if (who === 'gran') {
      granHair(this.hs = new Hair(HR, HY, c1, c2, { seed: 311, taper: .56 })); const bc = this.hs.H(.06, 1.50, .26);
      { const E = new THREE.Euler(.10, .30, 1.42), y0 = bc.y - HR * .28; L.push(this.deco(place(new THREE.CylinderGeometry(.0046, .0046, .36, 10), bc.x, y0, bc.z - .02, .10, .30, 1.42), '#c08a3a')); for (const q of [-1, 1]) { const e = V(0, .180 * q, 0).applyEuler(E); L.push(this.deco(new THREE.SphereGeometry(.0112, 12, 10).translate(bc.x + e.x, y0 + e.y, bc.z - .02 + e.z), '#e0aa48')); } }
      // A high hinge keeps the wire above each pupil in profile.
      const frame = [], wire = '#6b5a4c';
      const pt = (x, y, z) => V(x * HR, HY + y * HR, z * HR);
      const bend = (points, radius, n) => this.deco(new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points), n, radius, 6), wire);
      for (const q of [-1, 1]) {
        frame.push(this.deco(place(new THREE.TorusGeometry(.218 * HR, .00175, 8, 48),
          q * .372 * HR, HY - .108 * HR, -1.022 * HR, 0, q * -.20, 0), wire));
        const hinge = pt(q * .532, .037, -.99);
        frame.push(this.deco(new THREE.SphereGeometry(.0033, 8, 6).translate(...hinge), '#c59755'));
        frame.push(bend([hinge, pt(q * .79, .064, -.82), pt(q * .945, .096, -.53),
          pt(q * .988, .103, -.23), pt(q * 1.02, .069, -.09), pt(q * 1.01, -.061, .03)], .0015, 24));
      }
      frame.push(bend([pt(-.158, -.108, -1.065), pt(0, -.062, -1.108),
        pt(.158, -.108, -1.065)], .00170, 12));
      this.J.head.add(mesh(mergeGeometries(frame), this.mHair));
    }
    const hs = this.hs || new Hair(HR, HY, c1, c2); for (const g of L) { const k = g.attributes.lk; hs.geo(g); if (k) { const l = g.attributes.lk; for (let i = 0; i < k.count; i++) l.setXYZW(i, k.getX(i), k.getY(i), k.getZ(i), k.getY(i)); } } const [G, Gk] = hs.build(), m = mesh(G, this.mHair); this.J.head.add(m); ink(m, .0041, { cel: 1, key: 'hr', uniforms: this.u, vhead: 'attribute vec4 lk;uniform vec3 uSwH,uTurn;uniform vec2 uHr;uniform float uFl,uRn,uSoak;', vert: HV.replace('vLk=lk; vHq=position;', '') }).geometry = Gk; this.hs = null; this.hairM = m;
  }
  deco(g, c) { paint(g, c); if (g.attributes.uv) g.deleteAttribute('uv'); g.setAttribute('lk', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; }
  // Juniper's braid and the two ends of her scarf
  trail(o) {
    const h1 = col(o.h1), h2 = col(o.h2), rope = (S, build, a, dir, io) => { for (const b of S.bones) this.g.add(b); this.root.updateMatrixWorld(true); const K = new Skin(this.fab); build(K, v => S.w(v)); const g = K.build(); g.setAttribute('cg', new THREE.Float32BufferAttribute(K.cg, 2)); const q = new THREE.SkinnedMesh(g, this.mCloth), sk = new THREE.Skeleton(S.bones); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.g.add(q); q.updateMatrixWorld(true); q.bind(sk, q.matrixWorld); ink(q, .0064, { cel: 1, key: 'sw', vhead: 'attribute float sway;uniform vec3 uSwB;uniform float uFl,uRn;', vert: SWAY, uniforms: this.u }); this.strands.push({ S, q, a, dir, ...io }); };
    const NB = 10, LB = .049, T = NB * LB; rope(new Strand(NB, LB, { soak: this.u.uSoak, hips: this.J.hips, wind: 1.5, run: 1.7, side: .30, fl: .6, hold: 1.7, slow: 6.8, cone: [.34, .98] }), (K, b) => {
      // Gather all three plaits into the same ribbon before the free
      // hairs fan out. This keeps their ends inside the tie in a turn.
      const len = T * .86;
      for (let k = 0; k < 3; k++) {
        const keys = [], M = 60;
        for (let i = 0; i <= M; i++) {
          const u = i / M, gather = smooth(.909, 1, u);
          const r = lerp(.030, .015, u) * smooth(-.12, .06, u) * (1 - .72 * gather);
          const th = u * 4.85 * PI + k * TAU / 3;
          const size = lerp(1, .56, u) * (1 - .23 * gather);
          keys.push([-u * len, .0265 * size, .0235 * size, Math.sin(th) * r, Math.sin(th * 2) * r * .55]);
        }
        K.loft(keys, { n: 13, sub: M, dir: -1, lin: 1, b, mod: a => 1 + .05 * Math.sin(a * 6),
          col: (a, t, v, C) => {
            const edge = Math.sin(a * 2 + k);
            const sheen = Math.max(0, Math.sin(4.85 * TAU * t + 2 * k + .38 * Math.cos(a))) ** 6;
            return C.copy(h1).lerp(h2, clamp(.46 + .21 * edge + .22 * sheen + .1 * t))
              .multiplyScalar(.93 + .21 * sheen + .08 * Math.sin(6 * a + 1.4));
          } });
      }
      K.loft([[-len + .011, .009, .009], [-len + .007, .022, .022], [-len, .023, .023],
        [-len - .002, .020, .020], [-len - .007, .022, .022], [-len - .014, .009, .009]], {
        n: 14, sub: 12, dir: -1, b, dy: (a, t) => .003 * Math.cos(a + t),
        col: (a, t, v, C) => C.set('#d34431').multiplyScalar(.99 + .24 * Math.sin(10 * t - 1)) });
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9, x = Math.cos(a), z = Math.sin(a);
        const end = T - .009 * (1 + Math.sin(a * 3 + .55));
        K.loft([[-len - .006, .006, .006, x * .004, z * .004],
          [-len - .027, .010, .009, x * .015, z * .014],
          [-end + .014, .007, .006, x * .017 + .004, z * .016],
          [-end, .0005, .0005, x * .022 + .011, z * .015]], {
          n: 6, sub: 7, dir: -1, b, col: (q, t, v, C) => C.copy(h1).lerp(h2, .30 + .40 * t + .13 * x) });
      }
    }, V(0, this.HY - o.HR * .74, o.HR * 1.0), V(0, -.75, .66), { bone: 'head', caps: 1 });
    for (const s of [-1, 1]) {
      const n = 10, l = s < 0 ? .054 : .044;
      const tail = new Strand(n, l, { soak: this.u.uSoak, hips: this.J.hips, braid: this.strands[0].S,
        tail: s, wind: 2.3, run: .8, fl: 1.45, rip: .68, g: 10.5, hold: 1.45, slow: 6, ph: s * .85, cone: [.75, 1.55] });
      rope(tail, (K, b) => {
        const L = n * l * .985;
        // Bias-cut ends, with a lengthwise fold easing out below the
        // knot. Shape the cloth before weighting it to the trailing bones.
        const start = K.p.length;
        K.loft([[.004, .018, .011], [-L * .12, .030, .010], [-L * .4, .044, .0066],
          [-L * .7, .053, .005], [-L * .92, .056, .004], [-L * .986, .055, .003], [-L, .055, 0]], {
          n: 16, sub: 36, dir: -1, b, lin: 1,
          dy: (a, t) => {
            const x = s * Math.cos(a);
            return smooth(.38, 1, t) * (.009 + .014 * x + .007 * x * x + .005 * Math.sin(x * 4.4));
          },
          tx: { n: 'tail', d: 1200, f: JUNIPER.tail },
          col: (a, t, v, C) => C.set(WH).multiplyScalar(.91 + .09 * Math.sin(v.x * 158 + t * 4)) });
        for (let i = start; i < K.p.length; i += 3) {
          const t = -K.p[i + 1] / L, x = K.p[i] / .056;
          K.p[i + 2] += (.007 * Math.sin(x * 4.4 + 3 * t + s)
            + .008 * x * x * s) * smooth(0, .23, t);
        }
      }, V(s * .058, o.neck - o.chest - .008, .082), V(s * .30, -.35, .90), { bone: 'chest', caps: 1, scarf: 1 });
    }
  }
  attachScarf() { return this; }
  updScarf(dt, wind) { this.wv.copy(wind); }
  update(dt, st = {}) {
    dt = Math.min(dt, .06); const J = this.J, o = this.o, C = this.cur, pose = st.pose || 'idle', sp = st.speed || 0, S = this.s, w = this.who, kid = w === 'tansy', old = w === 'gran'; this.t += dt; const t = this.t, R = this.root; const calm = GROUND.has(pose); if (this.lap) this.lap.set(pose === 'sit' && !st.flat);
    // How the body is really moving
    const h = Math.max(dt, .004);
    // Stairs: the ground under her goes up in jumps, so her body follows it smoothly while each foot finds its own step
    if (this.cN !== CUTS.n) { this.cN = CUTS.n; this.cw = .12; } else this.cw = Math.max(0, (this.cw || 0) - dt);
    // Put somewhere else by a cut? Then she is there already, sitting or lying or whatever it is, and nobody sees her fold up out of the last picture
    {
      const q = R.position, first = !this.at0;
      const k = this.at0 ||= { x: q.x, y: q.y, z: q.z, mx: 0, my: 0, mz: 0 };
      const mx = q.x - k.x, my = q.y - k.y, mz = q.z - k.z;
      const far = Math.hypot(mx - k.mx, my - k.my, mz - k.mz) > .5;
      if (first || (far && this.cw > 0)) {
        this.hairTurn.ready = false;
        for (const n in C) delete C[n];
        this.cv = {};
        this.armDrive = null;
        // A seated cut starts with the palms already on the knees. Only
        // the continuous transition from standing should blend into it.
        const seated = pose === 'sit' && st.flat && !st.free && !this.clip;
        if (seated) {
          this.ik = 0;
          this.sho = null;
          this.cu = null;
        }
        for (const n of ['L', 'R']) if (!this.hands[n]) {
          this.hw[n] = seated ? 1 : 0;
          this.hl[n] = null;
        }
      }
      k.x = q.x; k.y = q.y; k.z = q.z;
      k.mx = far ? 0 : mx; k.my = far ? 0 : my; k.mz = far ? 0 : mz;
    }
    { const Y = R.position.y; if (this.fY == null) { this.fY = this.fO = Y; this.fV = this.fW = this.fJ = this.fj = 0; } const j = Y - this.fO; this.fO = Y; this.fL = damp(this.fL ?? .36, Math.abs(j) > .2 && Math.abs(this.jj || 0) > .2 ? 0 : .36, Math.abs(j) > .2 ? 16 : 5, dt); this.jj = j; if (Math.abs(j) > .75 || this.cw > 0 || !calm || pose !== this.pose && AIR.has(this.pose)) { this.fY = Y; this.fV = this.fW = this.fJ = 0; this.fR = 0; } else {
      // fV: how fast the stairs climb on average; fJ: how tall one step is. Her body rides the straight line through the middles of the steps
      const on = sp > .2, a = Math.abs(j), w = on ? 9 : 13; this.fV = damp(this.fV, clamp(j / h, -9, 9), on ? 3.2 : 12, dt); this.fJ = a > .05 && this.fj < .03 ? lerp(this.fJ, a, .6) : damp(this.fJ, 0, on ? 1.2 : 8, dt); this.fj = a;
      const T = Y + clamp(this.fV * 2 / w - Math.sign(this.fV) * this.fJ * .5, -.4, .4); this.fW += (w * w * (T - this.fY) - 2 * w * this.fW) * dt; this.fY += this.fW * dt; this.fY = clamp(this.fY, Y - this.fL, Y + this.fL); this.fR = damp(this.fR || 0, sp > .3 ? clamp(this.fW / sp, -1, 1) : 0, 8, dt); if (Math.abs(j) > .015) { this.gd.L -= j / S; this.gd.R -= j / S; } } this.fU = (this.fY - Y) / S; }
    { const x = R.position.x - this.lp.x, y = this.fY - this.lp.y, z = R.position.z - this.lp.z; if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 2.5) { this.vel.set(0, 0, 0); this.acc.set(0, 0, 0); this.hp.set(0, 0, 0); this.bp.set(0, 0, 0); this.hv.set(0, 0, 0); this.bv.set(0, 0, 0); this.hairTurn.ready = false; for (const s of this.strands) s.S.on = false; } else { const nx = x / h, ny = y / h, nz = z / h, k = 1 - Math.exp(-18 * dt); const ax = (nx - this.vel.x) * k, ay = (ny - this.vel.y) * k, az = (nz - this.vel.z) * k; this.vel.x += ax; this.vel.y += ay; this.vel.z += az; this.acc.set(ax / h, ay / h, az / h).clampLength(0, 60); } this.lp.copy(R.position); this.lp.y = this.fY; }
    const yaw = R.rotation.y, cy = Math.cos(yaw), sy = Math.sin(yaw), fwd = v => -v.x * sy - v.z * cy, rgt = v => v.x * cy - v.z * sy; const yr = clamp(st.yawRate || 0, -6, 6);
    const landing = st.vy != null && !st.air && AIR.has(this.pose) && calm;
    if (landing) {
      // The stairs filter was treating a whole leap as a flight of steps.
      // Rebase it on the actual landing instead of carrying that drop over.
      this.fY = this.fO = R.position.y;
      this.fW = this.fV = this.fJ = this.fD = this.fU = this.fR = 0;
      this.gd.L = this.gd.R = 0;
      this.ik = 1;
      // Start with the foot that reached down, even when a spring pad
      // changed the time in the air. Don't add a step to the landing sound.
      this.ph = this.jumpSide === 1 ? .5 : 0;
    }
    if (st.vy != null && (pose === 'jump' || pose === 'fall') && !AIR.has(this.pose)) {
      this.jumpSide = this.ph < .5 ? 1 : -1;
    }
    if (pose !== this.pose) { this.settle = 0; if (this.pose === 'lie' && this.cw <= 0) this.woke = 1.1; if (AIR.has(this.pose) && !AIR.has(pose) && this.air > .12) this.sqV -= clamp(2 + this.air * 5, 2, 7.5); if (pose === 'jump') this.sqV += 3.4; this.pose = pose; } this.air = AIR.has(pose) ? this.air + dt : 0; this.settle = Math.min(1, this.settle + dt * 3.6); this.sqV += (-this.sq * 210 - this.sqV * 17) * dt; this.sq = clamp(this.sq + this.sqV * dt, -.5, .4);
    // Derive the planted part of the stride from speed and cadence. A
    // short walk used to take more steps per second than a brisk one.
    const LW = (o.th + o.sh) * S, q0 = sp * .47 / LW;
    const turn = calm && sp < .4 ? Math.min(1, Math.abs(yr) * .3) : 0;
    const q = Math.max(q0, turn * .7), run = smooth(3.7, 5.6, q0), mv = clamp(q / 1.1);
    const duty = .63 - .28 * smooth(.68, 3.1, q) - .15 * smooth(3.2, 6.2, q);
    const rate = .82 + 1.34 * smooth(0, 1.4, q0) + .59 * smooth(1.4, 3.85, q0);
    const last = this.ph;
    if (q > .04) this.ph = (last + (turn > q0 ? 1.6 : rate) * dt) % 1;
    const E = turn > q0 ? .04 : Math.min(sp * duty / (rate * S), (o.th + o.sh) * 1.1);
    this.stance = duty;
    const ph = this.ph, cs = Math.cos(ph * TAU), sn = Math.sin(ph * TAU), bob = Math.cos((ph - duty / 2) * TAU * 2);
    this.strike = calm && sp >= .5 && !st.air && !this.cw && !landing
      ? (ph < last ? 'L' : last < .5 && ph >= .5 ? 'R' : null) : null;
    this.lean = damp(this.lean, clamp(fwd(this.acc) * .016, -.2, .24), 9, dt); const side = clamp(yr * Math.min(sp, 6.5) * .017, -.24, .24);
    // lo: how much of the gladness has gone out of them. It drags at the feet, lets the arms hang and brings the head down
    const lo = this.lo = damp(this.lo || 0, clamp(1 - (this.glad ?? 1)), 1.6, dt); void lo;
    const n1 = Math.sin(t * .47 + 2) * .6 + Math.sin(t * .29) * .4, n2 = Math.sin(t * .36 + 1), still = 1 - mv, br = Math.sin(this.brP = (this.brP || 0) + dt * (1.9 + run * 2)) * (.022 + .02 * run);
    if (!calm) this.fromGesture = null;
    const A = { off: 0, hy: 0, px: 0, hx: 0, hz: 0, ht: 0, sx: 0, sy: 0, sz: 0, nx: 0, ny: 0, nz: 0, lL: 0, lR: 0, kL: -.05, kR: -.05, tL: 0, tR: 0, lLz: 0, lRz: 0, aL: 0, aR: 0, aLz: -.13, aRz: .13, aLy: 0, aRy: 0, fL: .2, fR: .2, uL: 0, uR: 0, wL: 0, wR: 0, rollL: 0, rollR: 0, overL: 0, over: 0 };
    let ik = calm ? 1 : 0; const talk = this.talk > 0;
    // Follow the reveal cursor, not the length of time the text stays
    // on screen. Lead with the shoulder, then unfold the elbow and wrist.
    const phrase = talk && this.line;
    if (phrase) phrase.age += dt;
    const age = phrase ? phrase.age * (kid ? 1.13 : old ? .81 : 1) : 0;
    const strength = phrase ? phrase.weight : 0;
    const beat = strength * smooth(0, .22, age) * smooth(.95, .36, age);
    const trail = strength * smooth(.08, .36, age) * smooth(1.04, .46, age);
    const accent = beat - .62 * trail;
    let catchAir = 0;
    const liftHand = pose === 'sit' && !st.restKnees && !this.hands.R && !this.clip
      ? beat * (1 - smooth(.35, .65, this.cu || 0)) : 0;
    const prop = J.handR.children.find(o => o.visible && o.userData.grip);
    if (calm) {
      const amp = lerp(.52, 1.06, smooth(1.7, 5.4, q0)) * mv, jog = smooth(1.8, 3.4, q0);
      // By sprint speed the knee is already forward in the last quarter
      // of the stride. Lead with the opposite shoulder, then elbow and wrist.
      const swing = ph + .065 + .13 * jog + .055 * run;
      const ca = Math.cos(swing * TAU), cf = Math.cos((swing - .050) * TAU), ch = Math.cos((swing - .110) * TAU);
      const bk = lerp(0, lerp(.18, .36, run), jog) * mv; A.aL = -ca * amp + .05 - bk; A.aR = ca * amp + .05 - bk; const el = lerp(.20, lerp(1.06, kid ? 1.41 : 1.55, run), jog) * mv + .2 * still, eo = lerp(.16, lerp(.32, .31, run), jog) * mv; A.fL = Math.max(.08, el - cf * eo); A.fR = Math.max(.08, el + cf * eo); A.aLz = -(.15 + .115 * mv + .07 * jog) - (kid ? .072 * jog : 0); A.aRz = -A.aLz;
      // Let the sleeve clear the hip as each hand passes the shorts.
      if (kid) {
        A.aLz -= run * .23 * smooth(-.58, .28, ca);
        A.aRz += run * .23 * smooth(-.58, .28, -ca);
      }
      A.aLy = -.075 * jog - clamp(-ca) * .19 * jog; A.aRy = .075 * jog + clamp(ca) * .19 * jog; A.wL = .12 + ch * .30 * mv; A.wR = .12 - ch * .30 * mv;
      // Put the weight over the bent support leg before pushing off.
      A.hy = -bob * lerp(-.010, .018, jog) * mv - .018 * mv - .028 * smooth(1.25, 3.7, q0); A.px = -sn * .014 * mv * (1 - run * .5); A.hz = -sn * lerp(.075, .06, run) * mv; A.ht = ca * lerp(.11, .20, run) * mv; A.sy = -ca * lerp(.21, .385, run) * mv; A.sz = sn * lerp(.075, .05, run) * mv; A.nz = -sn * (kid ? .055 : .025) * mv; const sh = lerp(.05, .13, jog) * mv; A.uL = -ca * sh; A.uR = ca * sh;
      if (lo > .02) { const k = 1 - .52 * lo; A.aL *= k; A.aR *= k; A.hy *= 1 - .45 * lo; A.sy *= k; A.ht *= k; A.uL -= .07 * lo; A.uR -= .07 * lo; }
      A.hx = (lerp(.03, .10, jog) + .13 * run) * mv; A.sx = (.05 + .16 * run) * mv + br - bob * .035 * jog * mv; A.nx = -(A.hx + A.sx) * .74 - br * .5 + Math.cos((ph - duty / 2 - .09) * TAU * 2) * lerp(.02, .05, jog) * mv; A.ny = 0; if (lo > .02) { const k = lo * (talk ? .45 : 1); A.sx += .10 * k; A.nx += .20 * k; A.off -= .010 * k; }
      // Skipping: a hop on every step, arms swinging wide and the head going from side to side
      const kw = this.kw = damp(this.kw || 0, st.skip ? 1 : 0, 4, dt), bw = this.bw = damp(this.bw || 0, st.bal ? 1 : 0, 6, dt), pw = this.pw = damp(this.pw || 0, st.plane ? 1 : 0, 5, dt);
      if (kw > .01) { A.hy += kw * (.050 * (1 - bob) - .022) * mv; A.aL = lerp(A.aL, -ca * 1.22 + .18, kw); A.aR = lerp(A.aR, ca * 1.22 + .18, kw); A.aLz -= .24 * kw; A.aRz += .24 * kw; A.fL = lerp(A.fL, .42, kw); A.fR = lerp(A.fR, .42, kw); A.nz -= sn * .11 * kw; A.nx -= .07 * kw; A.sx -= .05 * kw; A.ht += cs * .10 * kw; A.uL += .05 * kw; A.uR += .05 * kw; }
      // Arms out to keep her balance, with a wobble now and then
      if (bw > .01) { const wb = Math.sin(t * 2.3) * .10 + Math.sin(t * 5.1) * .07 * (.4 + .6 * Math.sin(t * .7) ** 2); A.aLz = lerp(A.aLz, -1.42 + wb * 1.6, bw); A.aRz = lerp(A.aRz, 1.42 + wb * 1.6, bw); A.aL = lerp(A.aL, .06, bw); A.aR = lerp(A.aR, .06, bw); A.aLy *= 1 - bw; A.aRy *= 1 - bw; A.fL = lerp(A.fL, .16, bw); A.fR = lerp(A.fR, .16, bw); A.wL = lerp(A.wL, -.35, bw); A.wR = lerp(A.wR, -.35, bw); A.sz += wb * .55 * bw; A.hz -= wb * .30 * bw; A.nx += .10 * bw; A.nz -= wb * .4 * bw; }
      // A hand trailing over the tops of the grass, fingers rising and dipping, and her head turned to watch it
      { const T = st.trail, tl = this.tl = damp(this.tl || 0, T ? T.L : 0, 6, dt), tr = this.tr = damp(this.tr || 0, T ? T.R : 0, 6, dt); if (tl + tr > .01) { const wv = Math.sin(t * 3.4) * .07 + Math.sin(t * 5.9 + 1) * .04, wo = Math.sin(t * 3.1 + 2) * .07 + Math.sin(t * 5.2) * .04; A.aRz = lerp(A.aRz, .84 + wv, tr); A.aR = lerp(A.aR, -.34 + ca * .10, tr); A.aRy = lerp(A.aRy, .25, tr); A.fR = lerp(A.fR, .14 + wv, tr); A.wR = lerp(A.wR, -.62 + wv * 2.4, tr); A.aLz = lerp(A.aLz, -.84 - wo, tl); A.aL = lerp(A.aL, -.34 - ca * .10, tl); A.aLy = lerp(A.aLy, -.25, tl); A.fL = lerp(A.fL, .14 + wo, tl); A.wL = lerp(A.wL, -.62 + wo * 2.4, tl); const one = tr - tl, k = Math.max(tl, tr); A.sz += .055 * one; A.nz += .05 * one; A.ny -= .34 * one * (.6 + .4 * Math.sin(t * .7)); A.nx += .10 * k * Math.abs(one); A.uL += .05 * tl; A.uR += .05 * tr; } }
      // An aeroplane, banking into every turn
      if (pw > .01) { const f = Math.sin(t * 7) * .04; A.aLz = lerp(A.aLz, -1.52 + side * 1.7 + f, pw); A.aRz = lerp(A.aRz, 1.52 + side * 1.7 - f, pw); A.aL = lerp(A.aL, -.30 + ca * .20, pw); A.aR = lerp(A.aR, .22 - ca * .20, pw); A.aLy *= 1 - pw; A.aRy *= 1 - pw; A.fL = lerp(A.fL, .10, pw); A.fR = lerp(A.fR, .10, pw); A.wL = lerp(A.wL, 0, pw); A.wR = lerp(A.wR, 0, pw); A.sy *= 1 - .75 * pw; A.hz += side * .7 * pw; A.nx -= .08 * pw; A.m = Math.max(A.m || 0, .45 * pw); }
      // Standing about: weight drifts from foot to foot
      A.px += n1 * .02 * still; A.hz += -n1 * .035 * still; A.sz += n1 * .045 * still; A.sy += n2 * .05 * still; A.uL += br * .9; A.uR += br * .9;
      // Idle flourishes can take a prop behind the back or up to the face
      // even when the carrying arm has a scripted elbow angle.
      const idle = talk || this.listening || this.inScene || st.scene || this.clip || prop ? 0 : still;
      if (kid) { A.aLz -= .05 * still; A.aRz += .05 * still; A.hx += .02 * still; const b = this.fid(t, 9.5, 0); if (idle > .9 && b > 0 && lo < .35) { A.hy += .03 * Math.abs(Math.sin(b * 9)); A.aLz -= .3 * Math.sin(b * PI); A.aRz += .3 * Math.sin(b * PI); } const hb = this.fid(t, 23, 14, 6.5), hk = smooth(0, .14, hb) * smooth(1, .86, hb) * idle * (lo < .35 ? 1 : 0); if (hk > 0 && !talk) { const r = Math.sin(hb * 24) * hk; A.aL -= .58 * hk; A.aR -= .58 * hk; A.aLy += .75 * hk; A.aRy -= .75 * hk; A.fL -= .3 * hk; A.fR -= .3 * hk; A.uL += .07 * hk; A.uR += .07 * hk; A.sy += r * .30; A.sx -= .07 * hk; A.hy += .010 * r; A.nx -= .16 * hk; A.nz += r * .10; } } else if (old) { A.hx += .1; A.nx -= .06; A.aL += .42 * still; A.aR += .42 * still; A.aLy -= .55 * still; A.aRy += .55 * still; A.fL += .95 * still; A.fR += .95 * still; } else { const b = Math.sin(clamp(this.fid(t, 13, 3)) * PI) * idle; A.aR += .25 * b; A.fR += 1.9 * b; A.aRy += .75 * b; const c = Math.sin(clamp(this.fid(t, 17, 9)) * PI) ** .5 * idle; A.aLz -= .55 * c; A.fL += 1.35 * c; A.aL -= .35 * c; A.aLy -= .7 * c; }
      // Acting: each feeling has its own gesture. It lands with the line, eases, and comes back now and then for emphasis
      {
        const e = this.expr, F = ACT[e] || ACT.calm, scene = this.inScene || st.scene;
        if ((talk && !this.wasTalk) || e !== this.actE) {
          // The old line can still have its full gesture weight when the
          // next expression starts. Blend the targets before the shoulder
          // springs and contact solver, including when the actor turns.
          this.fromGesture = null;
          if (scene && this.actW > .04 && this.actE && !this.clip && C.aL != null) {
            const from = this.gesturePose ||= {};
            for (const n of GESTURE_JOINTS) from[n] = C[n];
            this.fromGesture = from;
          }
          this.actT = 0;
          this.actN = (this.actN || 0) + 1;
          this.actE = e;
        }
        this.wasTalk = talk;
        this.actT += dt;
        const rest = scene ? F.keep || 0 : 0;
        const speaking = phrase && phrase.next && phrase.shown < phrase.text.length;
        const base = speaking ? Math.max(rest, .72 * F.rest) : rest;
        const goal = lerp(base, 1, beat);
        const w = this.actW = damp(this.actW || 0, goal * still, goal > this.actW ? 9 : 4.7, dt);
        if (w > .004) {
          const a = F(t, kid, old, this.actN & 1);
          for (const n in a) A[n] = ABS.has(n) ? lerp(A[n], a[n], w) : A[n] + a[n] * w;
          if (talk && !this.clip) {
            const right = (a.fR || 0) >= (a.fL || 0);
            const sign = right ? 1 : -1;
            const arm = accent * w;
            A.fR += (right ? .16 : -.055) * arm;
            A.fL += (right ? -.055 : .16) * arm;
            A.wR -= (right ? .20 : .07) * trail * w;
            A.wL -= (right ? .07 : .20) * trail * w;
            A.sy += sign * .06 * arm;
            A.nz += sign * .045 * trail * still;
          }
        }
        if (this.fromGesture) {
          const mix = smooth(0, .32, this.actT);
          if (!scene || mix === 1) this.fromGesture = null;
          else for (const n of GESTURE_JOINTS) A[n] = lerp(this.fromGesture[n], A[n], mix);
        }
      }
    }
    const waveLeft = pose === 'wave' && !!prop && !this.hands.L;
    const hipG = o.hip - .08; // how far the hips drop to sit on the ground
    switch (pose) {
      case 'wave': {
        // Juniper's umbrella stays in the right hand at the lily pond.
        // Lead with the free shoulder, then the forearm, wrist and fingers.
        const side = waveLeft ? 'L' : 'R', sign = waveLeft ? -1 : 1, phase = t * 8.5;
        A['a' + side + 'z'] = sign * (2.38 + Math.sin(phase) * .11);
        A['a' + side] = .18;
        A['a' + side + 'y'] = sign * .06;
        A['f' + side] = .45 + .095 * Math.sin(phase - .55);
        A[waveLeft ? 'overL' : 'over'] = sign * Math.sin(phase - .32) * .42;
        A['roll' + side] = sign * .32 * Math.sin(phase - 1.12);
        A['u' + side] = .2;
        A.sz -= sign * .07;
        A.nz += sign * .09;
        if (kid) A.hy += Math.abs(Math.sin(phase)) * .022;
        break;
      }
      case 'cheer': { const b = Math.abs(Math.sin(t * 6.4));
        const l = Math.sin(t * 6.4 - .5), r = Math.sin(t * 6.4 + .34);
        A.aLz = -2.37 - l * .20;
        A.aRz = 2.48 + r * .15;
        A.aL = .19; A.aR = .11;
        A.fL = .48 - l * .21; A.fR = .40 - r * .19;
        A.uL = .20 + l * .07; A.uR = .22 + r * .06;
        A.nx = -.2; A.sx = -.08; A.off = -.035 + b * .1; ik = b > .35 ? .35 : 1; A.lL = .25; A.lR = -.15; A.kL = -.75; A.kR = -.6; A.tL = A.tR = -.6; break; }
      case 'point': A.aR = 1.5; A.fR = .06; A.aRz = .04; A.uR = .1; A.sy += .16; A.wR = 0; A.hx += .04; break;
      case 'reach': A.aR = 1.75 + Math.sin(t * 1.4) * .04; A.fR = .22; A.aRz = .02; A.wR = -.45; A.uR = .16; A.sy += .2; A.hx += .1; A.nx -= .26; A.aL = -.15; A.hy += .012; break;
      case 'hug': A.aL = 1.3; A.aR = 1.2; A.aLy = -.55; A.aRy = .55; A.aLz = -.05; A.aRz = .05; A.fL = .95; A.fR = 1.05; A.sx = .1 + br; A.nx = .06; A.nz = .24; A.sz = Math.sin(t * 1.1) * .035; A.hz = Math.sin(t * 1.1) * .02; A.uL = A.uR = .12; break;
      case 'lantern': A.aR = 1.55 + Math.sin(t * 1.3) * .03; A.fR = .3; A.aRz = .16; A.uR = .12; A.aL = .25; A.fL = .6; A.sy += .12; A.nx -= .03; break;
      case 'shy': A.nx += .26; A.aL = A.aR = .42; A.fL = A.fR = 1.15; A.aLy = -.62; A.aRy = .62; A.nz = Math.sin(t * .8) * .08; A.sy += Math.sin(t * 1.1) * .16; A.uL = A.uR = .1; break;
      case 'kneel': ik = 0; A.off = -(o.hip - o.th - .073); A.lL = .1; A.lR = .02; A.kL = -1.59; A.kR = -1.51; A.tL = A.tR = -.95; A.lLz = -.1; A.lRz = .1; A.aL = .5; A.aR = .5; A.fL = A.fR = .8; A.aLy = -.3; A.aRy = .3; A.sx = .08 + br; A.sz = Math.sin(t * .8) * .02; break;
      case 'kneelhug': ik = 0; A.off = -(o.hip - o.th - .073); A.lL = .1; A.lR = .02; A.kL = -1.59; A.kR = -1.51; A.tL = A.tR = -.95; A.lLz = -.14; A.lRz = .14; A.aL = 1.32; A.aR = 1.22; A.aLy = -.55; A.aRy = .55; A.fL = .95; A.fR = 1.1; A.sx = .12 + br; A.nx = .1; A.nz = .26; A.sz = Math.sin(t * 1.0) * .04; break;
      case 'jump':
      case 'fall': {
        if (st.vy == null) {
          // The scripted leaps set their own timing and leading foot.
          if (pose === 'jump') {
            A.lL = 1.15; A.lR = -.2; A.kL = -1.45; A.kR = -.55; A.tL = -.35; A.tR = -.75;
            A.aL = -.55; A.aR = 1.25; A.aLz = -.75; A.aRz = .5; A.fL = .7; A.fR = .55;
            A.hx = .1; A.sx = -.05; A.nx = -.18; A.uL = A.uR = .15;
          } else {
            const f = Math.sin(t * 12);
            A.lL = .55; A.lR = -.05; A.kL = -.85; A.kR = -.6; A.tL = A.tR = -.5;
            A.aLz = -1.75 + f * .16; A.aRz = 1.75 - f * .16;
            A.fL = A.fR = .4; A.uL = A.uR = .22; A.hx = .1; A.nx = .12;
          }
          break;
        }
        // Let the leading knee float up before the hands open out for
        // balance. Time extension by the remaining drop, including bounces.
        const side = this.jumpSide || -1;
        const coast = smooth(5, -2, st.vy);
        const down = Math.max(0, -st.vy);
        const gravity = 21; // same descent as Player.onFoot
        const contact = (Math.sqrt(down * down + 2 * gravity * st.clearance) - down) / gravity;
        const reach = smooth(.34, .045, contact) * smooth(0, -2, st.vy);
        const rise = 1 - coast, open = coast * (1 - .8 * reach);
        catchAir = open;
        const power = .65 + .35 * mv;
        A.hx = .10 + .06 * reach;
        A.sx = -.064 * rise + .085 * reach;
        A.nx = -.17 * rise + .09 * open;
        A.sy = side * .17 * rise * power;
        A.sz = side * .064 * open;
        for (const k of ['L', 'R']) {
          const sign = k === 'L' ? -1 : 1, lead = sign === side;
          A['l' + k] = lead ? .19 + power * (1.04 * rise + .64 * open) : -.27 * rise + .10 * reach;
          A['k' + k] = lead ? -.31 - power * (1.12 * rise + .72 * open) : -.32 - .53 * rise - .69 * open;
          A['t' + k] = lead ? -.16 * rise + .11 * reach : -.62 * rise - .35 * open;
          A['a' + k] = (lead ? -.54 : 1.32) * rise * power + (lead ? .12 : .31) * open + .27 * reach;
          A['a' + k + 'z'] = sign * ((lead ? .70 : .42) + .96 * open + .08 * reach);
          A['u' + k] = .13 * rise + .19 * open;
          A['f' + k] = .34 + (lead ? .32 : .47) * rise + .17 * reach;
          A['w' + k] = -.27 * open - (lead ? .15 : .06) * rise;
          A['roll' + k] = -sign * .33 * open;
        }
        break;
      }
      case 'glide': { const f = Math.sin(t * 2.1), g = clamp(sp / 6); A.aR = 2.8; A.fR = .1; A.aRz = .58; A.uR = .35; A.aLz = -1.35 + f * .12; A.aL = .25; A.fL = .3; A.wL = -.3; A.lL = .15 - g * .5 + f * .13; A.lR = -.25 - g * .5 - Math.sin(t * 2.6) * .15; A.kL = -.95 - f * .1; A.kR = -.42 + f * .12; A.tL = A.tR = -.65; A.hx = .1 + .28 * g; A.sx = -.12; A.nx = -.22; A.hz = Math.sin(t * 1.6) * .05 + side * 1.3; A.sz = -.06 + Math.sin(t * 1.6 + .8) * .04; break; }
      case 'crouch': A.off = -o.hip * .33; A.hx = .55; A.sx = .28; A.nx = -.68; A.aL = .62 - cs * .35 * mv; A.aR = .62 + cs * .35 * mv; A.fL = A.fR = .95; A.sy = -cs * .16 * mv; A.hz = 0; break;
      case 'climb': { this.ph = (this.ph + (st.climb || 0) * dt * .56 + 1) % 1; const k = Math.sin(this.ph * TAU); A.aL = 2.42 + k * .5; A.aR = 2.42 - k * .5; A.fL = .62 - k * .5; A.fR = .62 + k * .5; A.lL = 1.0 - k * .52; A.lR = 1.0 + k * .52; A.kL = -1.45 + k * .5; A.kR = -1.45 - k * .5; A.tL = .35; A.tR = .35; A.lLz = -.22; A.lRz = .22; A.nx = -.38; A.sz = k * .09; A.hz = -k * .08; A.uL = .15 + k * .2; A.uR = .15 - k * .2; break; }
      case 'slide': { const f = Math.sin(t * 8); A.off = -hipG; A.hx = -.42 + br; A.sx = .16; A.lL = 1.62; A.lR = 1.42; A.kL = -.22; A.kR = -.55; A.tL = .2; A.tR = .15; A.lLz = -.12; A.lRz = .1; A.aLz = -1.5 - f * .12; A.aRz = 1.5 + f * .12; A.aL = A.aR = -.25; A.fL = A.fR = .35; A.uL = A.uR = .2; A.nx = .24; A.hz = side * 1.5; A.sz = -side; break; }
      case 'push': A.aL = 1.62; A.aR = 1.62; A.fL = A.fR = .22; A.aLy = -.08; A.aRy = .08; A.wL = A.wR = .95; A.hx = .28 + .12 * mv; A.sx = .16; A.nx = -.42; A.off = -.05; A.sy = -cs * .12 * mv; A.uL = A.uR = .1; break;
      case 'swim': { const f = Math.sin(t * 3), k = Math.sin(t * 6.4); A.off = -.30 + Math.sin(t * 2.2) * .022; A.hx = .6 * mv; A.sx = .05; A.nx = -.55 * mv; A.aL = A.aR = 1.15 + f * .42; A.aLz = -.75 - Math.cos(t * 3) * .5; A.aRz = -A.aLz; A.fL = A.fR = .4 - f * .25; A.lL = k * .5; A.lR = -k * .5; A.kL = -.4 - clamp(-k) * .5; A.kR = -.4 - clamp(k) * .5; A.tL = A.tR = -.7; break; }
      case 'ride': { const f = st.fast || 0, b = Math.sin(t * 2.7); A.off = (kid ? -.025 : -.060) + b * .006; A.hx = (kid ? .17 : .29) + f * .10; A.sx = (kid ? .25 : .40) + f * .10 + b * .025; A.lL = A.lR = 1.12; A.lLz = -.68; A.lRz = .68; A.kL = A.kR = -1.3; A.tL = A.tR = .2; A.aL = .95 + f * .32; A.aR = .9 + f * .32; A.aLy = -.12; A.aRy = .12; A.aLz = -.12; A.aRz = .12; A.fL = A.fR = .5 - f * .2; A.nx = (kid ? -.36 : -.58) - f * .18; A.sz = Math.sin(t * 1.35) * .03; break; }
      case 'sit': this.seatOn = !!st.seat; if (st.flat) { ik = 0; // on level ground: knees drawn up, arms round them
        // cu: 0 is a comfortable sit with the legs half out in front and a hand on each knee; 1 is curled up small behind them
        const cg = st.curl ?? (this.lo > .30 || /^(low|sad|cry|hurt|empty)$/.test(this.expr) ? 1 : 0), cu = this.cu = this.cu == null || this.settle < .05 ? cg : damp(this.cu, cg, 1.8, dt), w = Math.sin(t * .9) * .012, sw = Math.sin(t * .62), q = 1 - cu; Object.assign(A, onGround(o, cu, { tL: (.46 + .16 * sw) * q, tR: (.20 - .12 * sw) * q })); A.sx = lerp(.10, .22, cu) + br + w; A.nx += lerp(-.03, .04, cu);
        A.lLz = lerp(-.13, -.05, cu); A.lRz = lerp(.13, .05, cu); A.aL = .95; A.aR = .90; A.aLy = .10; A.aRy = -.10; A.aLz = -.20; A.aRz = .20; A.fL = .55; A.fR = .60; A.sz = Math.sin(t * .5) * .02;
        // Use the same envelope to lift the arm and ease off its knee
        // target. The left palm stays planted through the whole line.
        A.aR += liftHand * (.12 + .08 * accent);
        A.aRy += liftHand * .06;
        A.aRz += liftHand * .16;
        A.fR += liftHand * (.73 + .16 * accent);
        A.wR -= liftHand * (.19 + .16 * trail);
        break; }
        A.off = -hipG + (kid ? .075 : .14); A.hx = -.04; A.sx = .06 + br; A.lL = 1.5; A.lR = 1.38; A.kL = -1.35 + Math.sin(t * 1.6) * .08; A.kR = -1.5 - Math.sin(t * 1.6 + 1) * .08; A.lLz = -.08; A.lRz = .08; A.tL = A.tR = -.1; A.aL = .52; A.aR = .48; A.aLy = -.2; A.aRy = .2; A.fL = A.fR = .62; A.sz = Math.sin(t * .5) * .03; if (st.seat) { const r = old ? .064 : .052, drop = clamp((st.seat / S + r - (o.hip - o.th)) / o.th, -.2, .9), a = Math.acos(drop); A.off = -o.hip + .008 + r; A.hx = -.02; A.sx = .09 + br; A.lL = a + .015; A.lR = a - .015; A.kL = -a + .10; A.kR = -a - .06; A.tL = -.10; A.tR = .06; } if (!st.seat) { A.aR += .34 * liftHand; A.fR += .66 * liftHand; } break;
      case 'lie': A.hx = -1.5; A.off = -(o.hip - .1); A.aLz = -.75; A.aRz = 1.9; A.fR = .5; A.aL = .15; A.lL = .28; A.kL = -.62; A.lR = -.02; A.kR = -.1; A.tL = A.tR = -.4; A.nz = .22; A.nx = .1; A.sx = br * 1.4; break;
      case 'cling': A.aL = A.aR = 2.55; A.fL = A.fR = .2; A.uL = A.uR = .3; A.lL = .35 + Math.sin(t * 4.4) * .3; A.lR = .1 - Math.sin(t * 4.4) * .3; A.kL = A.kR = -.7; A.tL = A.tR = -.5; A.nx = .25; A.sz = Math.sin(t * 2.2) * .08; break;
    }
    if (st.vy != null && calm && !st.air) {
      // Carry the compression up through the shoulders, then let the
      // forearms swing forward as the knees absorb the landing.
      const load = clamp(-this.sq * 6);
      A.hx += .11 * load;
      A.sx += .12 * load;
      A.nx -= .085 * load;
      A.fL += .18 * load;
      A.fR += .18 * load;
    }
    // A question lifts the chin. Give the listener one delayed response,
    // after the emphasis, while the speaker's eyes hold the same target.
    if ((pose === 'idle' || pose === 'talk' || pose === 'sit') && !this.clip) {
      if (phrase) {
        const asking = phrase.question && phrase.next === phrase.beats.length;
        A.nx += still * (asking ? -.082 * trail : .105 * accent);
      } else if (this.listening && this.heard) {
        const reply = this.heard, delay = reply.age - (kid ? .22 : old ? .40 : .30);
        const nod = smooth(0, .19, delay) * smooth(.62, .21, delay) * reply.weight * still;
        if (reply.question) A.nz += .075 * nod;
        else A.nx += .085 * nod;
      }
    }
    { const l = this.lnW = damp(this.lnW || 0, st.lean || 0, 1.7, dt); if (Math.abs(l) > .004) { A.sz += -l * .15; A.nz += -l * .34; A.nx += .07 * Math.abs(l); A.hz += -l * .03; } }
    A.m = A.m || 0; A.hug = A.hug || 0; A.rub = A.rub || 0; A.sh = A.sh || 0; A.ro = A.ro || 0; A.qL = A.qL || 0; A.qR = A.qR || 0; A.yL = A.yL || 0; A.yR = A.yR || 0; let spin = 0, lift = 0;
    { const q = this.clip; this.clipW = damp(this.clipW || 0, q && !q.off && (calm || q.any) ? 1 : 0, 9, dt); if (q) { q.t += dt; const u = Math.min(1, q.t / q.d); if (q.idle && (sp > .5 || !calm)) q.off = true; CLIPS[q.n][1](A, u, this.clipW * q.k, t, q); spin = A.spin || 0; lift = A.lift || 0; delete A.spin; delete A.lift; if (u >= 1 || q.off && this.clipW < .02) this.clip = null; } }
    if (prop?.userData.grip === 'lantern') {
      // Keep the lamp outboard of the coat and clear of a seated knee.
      const high = pose === 'lantern' || pose === 'ride' || pose === 'sit';
      A.aR = high ? 1.85 : .70;
      A.aRy = -.12;
      A.aRz = high ? .68 : .36;
      A.fR = high ? .46 : .78;
      A.uR = high ? .16 : .04;
      A.wR = -.20;
    }
    if (lift > .3 && ik) ik = .35;
    this.g.rotation.set(0, spin, 0);
    if (st.ride) this.g.quaternion.premultiply(st.ride.tilt);
    // Roll out of the saddle grip along a shallow arc. The elbows
    // straighten last and soften again before the fingers land.
    const spread = smooth(.04, .94, st.spread || 0);
    if (spread && st.ride) {
      const turn = clamp(st.bank || 0, -.8, .8), sway = t * 1.94 + (kid ? 1.7 : .2);
      const bend = 4 * spread * (1 - spread);
      A.sx = lerp(A.sx, -.06, spread);
      A.nx = lerp(A.nx, -.24, spread);
      for (const k of ['L', 'R']) {
        const side = k === 'L' ? -1 : 1, phase = sway + side * .53;
        const lift = 1.45 + .08 * Math.sin(phase) + .03 * Math.sin(t * 3.3 + side);
        const a = 'a' + k, f = 'f' + k;
        A[a + 'z'] = lerp(A[a + 'z'], side * lift + turn * .31, spread);
        A[a + 'y'] = lerp(A[a + 'y'], -.045 * side, spread);
        A[a] = lerp(A[a], .12 + .07 * Math.sin(phase - .4), spread) + .21 * bend;
        A[f] = lerp(A[f], .23 + .06 * Math.sin(phase - .65), spread) + .23 * bend;
        A['u' + k] = lerp(A['u' + k], .14, spread);
        A['w' + k] = spread * (-.10 + .10 * Math.sin(phase - .94)) - .15 * bend;
      }
    }
    if (st.over) Object.assign(A, st.over);
    if (st.add) for (const n in st.add) A[n] = (A[n] || 0) + st.add[n];
    // The gust from the lighthouse runs along the landing, in the same
    // direction as its stream of petals. Brace without moving either foot.
    const restored = clamp(this.restoredWind || 0);
    if (restored) {
      const brace = restored * (old ? .044 : .079);
      const across = brace * (.93 * cy - .37 * sy);
      const along = brace * (.93 * sy + .37 * cy);
      A.sz += across;
      A.sx += along;
      A.nx -= .45 * along;
    }
    const constrained = pose === 'ride' || pose === 'cling' || pose === 'climb' || pose === 'push' ||
      pose === 'hug' || pose === 'kneelhug' || pose === 'sit' && st.flat || pose === 'swim';
    const motion = constrained ? 1 : calm ? mv : 0;
    const free = (1 - motion) * (1 - clamp(A.hug * 3));
    armArc(this, A, 'L', free * (1 - this.hw.L));
    armArc(this, A, 'R', prop ? 0 : free * (1 - this.hw.R));
    const kk = calm ? lerp(9, 26, this.settle * mv + (1 - mv) * .15) : pose === 'climb' ? 20 : lerp(9, 15, this.settle);
    poseSprings(this, A, dt, 2 * kk * (this.woke > 0 ? .45 : 1), motion);
    this.woke = Math.max(0, (this.woke || 0) - dt);
    this.ik = damp(this.ik, ik, ik ? 16 : 18, dt);
    // Gaze: eyes first, then the head
    let gy = 0, gp = 0, attention = 0; if (this.look && !['lie', 'climb', 'slide'].includes(pose)) { const hy = (o.head + this.HY + C.off + C.hy) * S, dx = this.look.x - R.position.x, dy = this.look.y - R.position.y - hy, dz = this.look.z - R.position.z; gy = -Math.atan2(rgt({ x: dx, z: dz }), fwd({ x: dx, z: dz })); gp = Math.atan2(dy, Math.hypot(dx, dz) + .01); attention = smooth(2.26, 1.83, Math.abs(gy)); gy = clamp(gy, -1.15, 1.15) * attention; gp = clamp(gp, -.6, .75) * attention; } else if (calm) gy = -yr * .1;
    if ((this.sT -= dt) < 0) {
      const f = this.look ? .35 : 1;
      this.sT = .5 + Math.random() * 2.6;
      this.sx = (Math.random() * 2 - 1) * .55 * f;
      this.sy = (Math.random() * 2 - 1) * .3 * f;
    }
    if (!this.look && still > .5 && calm) { gy += this.sx * .7; gp += this.sy * .35; } this.gy = damp(this.gy, gy * .74, 5.5, dt); this.gp = damp(this.gp, gp * .7, 5.5, dt);
    // Body
    const sq = this.sq, sc = 1 + sq * .13; this.g.scale.set(S / Math.sqrt(sc), S * sc, S / Math.sqrt(sc)); const lean = calm ? this.lean + clamp(this.fR || 0, -.35, .6) * .30 : 0, hx = C.hx + lean * .55, hz = C.hz + (st.bank || 0) + (calm ? side * .55 : 0); let gl = 0, gr = 0; if (calm && this.ground && ik && !st.air) { const f = this.footAt || (this.footAt = { L: 0, R: 0 }); for (const [n, s] of [['L', -1], ['R', 1]]) { const lxw = s * (this.lx + .012) * S, swg = (n === 'L' ? ph : (ph + .5) % 1) >= duty, fz = f[n] * S + (swg && this.fR > .06 ? .13 : 0); const wx = R.position.x + cy * lxw - sy * fz, wz = R.position.z - sy * lxw - cy * fz; const g = this.ground(wx, R.position.y + .3, wz) - R.position.y; const v = g > -.46 && g < .42 ? g / S : 0; this.gd[n] = damp(this.gd[n], v, swg ? 22 : 34, dt); } gl = this.gd.L; gr = this.gd.R; }
    const up = calm ? this.fU : 0, step = clamp(Math.abs(this.fR || 0) * 3), dr = this.fD = damp(this.fD || 0, Math.min(0, Math.min(gl, gr) - up) * lerp(1, .42, step), lerp(16, 7, step), dt), drop = up + dr * this.ik; J.hips.position.set(C.px, o.hip + C.hy + C.off + drop + Math.min(0, sq) * .22 * (calm ? 1 : 0) - .008, 0);
    { const root = R.position.y, raw = J.hips.position.y * S, k = this.hk ||= { d: raw, v: 0, w: 0, p: pose, f: st.flat, r: root, x: R.position.x, z: R.position.z }, mx = R.position.x - k.x, mz = R.position.z - k.z, /* a jump, not a ride: further than it has just been going */ far = hyp(mx - (k.mx || 0), mz - (k.mz || 0)) > .5 || Math.abs(root - k.r - (k.my || 0)) > .9, /* only the part of the step that was not already under way */ jy = root - k.r - (k.my || 0); k.mx = far ? 0 : mx; k.mz = far ? 0 : mz; k.my = far ? 0 : root - k.r;
      if (this.cw > 0 || far) k.w = 0; else if (k.p !== pose || !!k.f !== !!st.flat) { if (!st.held && (AIR.has(pose) || AIR.has(k.p))) k.w = 0; else { if (Math.abs(jy) < .3) k.d -= jy; if (k.w <= 0) k.v = 0; k.w = .9; } }
      if (k.w > 0) { k.w -= dt; const n = Math.max(1, Math.ceil(dt / .012)), e = dt / n; /* down is quick, up is an effort */ const u = raw > k.d + .02 && !AIR.has(pose), K = u ? 78 : 150, B = u ? 17 : 23; for (let i = 0; i < n; i++) { k.v += ((raw - k.d) * K - k.v * B) * e; k.d += k.v * e; } J.hips.position.y = lerp(raw, k.d, smooth(0, .22, k.w)) / S; } else { k.d = raw; k.v = 0; }
      k.p = pose; k.f = st.flat; k.r = root; k.x = R.position.x; k.z = R.position.z; }
    J.hips.rotation.set(-hx, C.ht, hz); const hd = this.gy, hpch = this.gp;
    J.spine.rotation.set(-C.sx * .5 - lean * .3, C.sy * .45 - C.ht * .6, C.sz * .5 - (calm ? side * .2 : 0)); J.chest.rotation.set(-C.sx * .5, C.sy * .55 - C.ht * .4 + hd * .16, C.sz * .5 - hz * .35); J.neck.rotation.set(-C.nx * .4 + hpch * .35 + sq * .25, C.ny * .4 + hd * .36 - C.sy * .35, C.nz * .4 - C.sz * .3); J.head.rotation.set(-C.nx * .6 + hpch * .6 + sq * .3, C.ny * .6 + hd * .5 - C.sy * .35, C.nz * .6 - hz * .4 - C.sz * .3 + hd * -.06);
    const shoulder = o.sho - .01 - o.chest;
    J.shL.rotation.z = -C.uL * .9;
    J.shR.rotation.z = C.uR * .9;
    J.shL.position.y = shoulder + .024 * C.uL;
    J.shR.position.y = shoulder + .024 * C.uR;
    J.armL.rotation.set(C.aL, C.aLy, C.aLz);
    J.armR.rotation.set(C.aR, C.aRy, C.aRz);
    J.foreL.rotation.set(C.fL, 0, C.overL);
    J.foreR.rotation.set(C.fR, 0, C.over);
    this.grip = damp(this.grip || 0, prop?.userData.grip === 'umbrella' ? -.20 : 0, 9, dt);
    J.handL.rotation.set(C.wL, 0, C.rollL);
    J.handR.rotation.set(C.wR, 0, C.rollR + this.grip);
    // Solve in the direction of travel while striding. Hip twist and
    // lean still move the hip sockets, but shouldn't steer a planted boot.
    const stride = calm && !st.air ? smooth(.10, .95, mv) * this.ik : 0;
    const axis = IK[0].set(1, 0, 0).applyQuaternion(J.hips.quaternion);
    const unturn = IQ[0].copy(J.hips.quaternion).invert();
    for (const [n, s, p0] of [['L', -1, ph], ['R', 1, (ph + .5) % 1]]) {
      const L = J['leg' + n], K = J['shin' + n], F = J['foot' + n];
      let a = C['l' + n], b = C['k' + n], f = C['t' + n], z = C['l' + n + 'z'], r = 0;
      if (this.ik > .01) {
        const an = o.hip - o.th - o.sh, amp = clamp(q * 3);
        const heel = .23 * amp, toe = lerp(.55, .99, run) * amp;
        let fz, fy, pt;
        if (p0 < duty) {
          const u = p0 / duty;
          fz = E * (.44 - u);
          pt = heel * smooth(.20, 0, u) - toe * smooth(.48, 1, u);
          fy = 0;
        } else {
          const u = (p0 - duty) / (1 - duty);
          // Preserve the velocity of the planted foot at both ends of the
          // swing and roll through the sole before lifting the knee.
          const travel = (1 - duty) / duty;
          const roll = u * (1 - u) * (1 - 2 * u) * Math.exp(-10 * u * (1 - u));
          fz = E * (lerp(-.56, .44, smooth(0, 1, u)) - travel * roll);
          const height = lerp(.15, .52, run) + Math.abs(this.fR || 0) * .22 * (1 - run * .7) + .15 * (this.kw || 0);
          const arc = Math.sin(PI * (u + .068 * Math.sin(PI * u)));
          fy = (o.th + o.sh) * height * arc * arc * amp * (1 - .5 * lo);
          pt = lerp(-toe, heel, smooth(.22, .94, u)) - .24 * run * Math.sin(PI * smooth(0, .56, u));
        }
        // Rock around the actual toe or heel. The sole of Tansy's
        // shoe extends farther from the ankle than Juniper's boot does.
        const redShoes = kid && !this.bf;
        const edge = pt < 0 ? (redShoes ? .110 : old ? .090 : .096) : (redShoes ? .044 : .040);
        fy += edge * Math.abs(Math.sin(pt)) - an * (1 - Math.cos(pt));
        fz += C['q' + n]; fy += C['y' + n]; if (still > 0) { fz += (s * .010 + (s * n1 > 0 ? 0 : .022 * Math.abs(n1))) * still; } (this.footAt || (this.footAt = { L: 0, R: 0 }))[n] = fz;
        const hip = s * this.lx, g = n === 'L' ? gl : gr;
        const dx = hip + s * (.010 * still + .004) - (hip * lerp(Math.cos(hz), axis.x, stride) + C.px);
        const dy = J.hips.position.y + hip * lerp(Math.sin(hz), axis.y, stride) - (an + fy + g);
        fz += hip * axis.z * stride;
        const length = Math.hypot(fz, dy, dx);
        const reach = o.th + o.sh - .0015;
        // Round off the last bit of extension so the knee never locks
        // abruptly as it comes forward before the heel touches down.
        const band = .018 * stride, room = reach - length;
        const soften = band && Math.abs(room) < band ? (band - Math.abs(room)) ** 2 / (4 * band) : 0;
        const d = clamp(length, .12, reach) - soften;
        const kn = PI - Math.acos(clamp((o.th ** 2 + o.sh ** 2 - d * d) / (2 * o.th * o.sh), -1, 1));
        const th = Math.atan2(fz, dy) + Math.acos(clamp((o.th ** 2 + d * d - o.sh ** 2) / (2 * o.th * d), -1, 1));
        let W = this.ik;
        if (calm && W < .999) {
          const u = o.th * Math.cos(a) + o.sh * Math.cos(a + b) - dy;
          W = Math.max(W, smooth(0, .05, u));
        }
        const tilt = Math.atan2(dx, dy);
        a = lerp(a + hx * (pose === 'cheer' ? 1 : 0), th + hx, W);
        b = lerp(b, -kn, W);
        f = lerp(f, pt - (th - kn), W);
        z = lerp(z, tilt - hz, W);
        r = (s * -.14 * still - C.ht) * W;
        if (stride) {
          // HIP * LEG = roll toward the ankle, then bend in its plane.
          // Undo that roll at the ankle to keep the sole level.
          const target = IQ[1].setFromEuler(legEuler.set(th, 0, tilt, 'ZXY')).premultiply(unturn);
          L.rotation.set(a, r, z);
          L.quaternion.slerp(target, stride);
          K.rotation.x = b;
          F.rotation.set(f, 0, 0);
          target.setFromEuler(legEuler.set(kn - th, 0, -tilt, 'XYZ'));
          target.multiply(IQ[2].setFromAxisAngle(legX, pt));
          F.quaternion.slerp(target, stride);
          continue;
        }
      }
      // On the doorstep, linear interpolation from one knee to both would
      // drive the moving foot through the boards. Keep its forward travel
      // and pitch, solving the thigh and shin under the already eased hip.
      if (kid && this.bf && pose === 'sit' && st.flat && st.free) {
        const thigh = a - hx, shin = thigh + b, pitch = shin + f;
        const up = J.hips.position.y, ankle = up - o.th * Math.cos(thigh) - o.sh * Math.cos(shin);
        const c = Math.cos(pitch), t = Math.sin(pitch);
        // The heel, toe and instep of the soft sock turn through the fold.
        const sole = Math.max(.065 * c + (t < 0 ? -.097 : .040) * t,
          .037 * c - .092 * t, .017 * c - .073 * t);
        if (ankle < sole) {
          const forward = o.th * Math.sin(thigh) + o.sh * Math.sin(shin);
          [a, b] = legTo(o, up, forward, sole, hx);
          f = pitch + hx - a - b;
        }
      }
      L.rotation.set(a, r, z); K.rotation.x = b; F.rotation.set(f, 0, 0);
    }
    // Aim the palms after posing both legs. On a cut to a seated pose,
    // last frame's standing shins can be half a metre below the new knees.
    // On a ledge the shins hang free, but the palms can still rest
    // on the knees. Forget any curl from the last floor sit.
    if (st.rim) this.cu = 0;
    const hug = pose === 'sit' && (st.flat || st.rim) && !this.clip && !st.free;
    if (hug && !this.hugH) this.hugH = Object.fromEntries(['L', 'R'].map(k => [k, this.kneeH(k)]));
    for (const k of ['L', 'R']) {
      const h = this.hands[k] || (hug ? this.hugH[k] : null);
      if (hug && !this.hands[k]) h.w = k === 'R' ? 1 - .94 * liftHand : 1;
      this.hw[k] = damp(this.hw[k], h ? h.w ?? 1 : 0, h ? h.rate : this.hl[k]?.back ?? 8, dt);
      if (h) this.hl[k] = h;
      // A riding hand is the base pose. Authored gestures, props and reaches
      // lift just the hands they need, then settle back onto the same scale.
      if (st.ride) {
        const grip = st.ride[k], clip = this.clip?.any && !this.clip.off ? this.clip.n : null;
        const free = (k === 'R' && (prop || clip === 'throw' || clip === 'wave')) ||
          (k === 'L' && clip === 'sling') || ['gasp', 'toss', 'pocket', 'gather', 'blow'].includes(clip) ||
          Math.abs(st.over?.['a' + k + 'z'] || 0) > .8;
        const release = free ? 1 : smooth(0, .54, spread);
        grip.free = damp(grip.free, release, release > grip.free ? 18 : 11, dt);
        const weight = st.ride.weight * (1 - smooth(.005, .995, grip.free));
        if (weight > .001 && this.hw[k] < .985) this.aim(k, grip, weight);
      }
      if (this.hw[k] > .004 && this.hl[k]) this.aim(k, this.hl[k], Math.min(1, this.hw[k] * 1.015)); }
    if (C.hug > .02) for (const k of ['L', 'R']) if (!(this.hw[k] > .3)) this.aim(k, this.own(k), Math.min(1, C.hug * 1.04));
    if (R.visible) {
      // A walking hand closes a little behind the wrist on the forward
      // swing and relaxes as it drops. Leave placed hands to their grips.
      const stride = pose === 'idle' && !this.clip && !st.ride
        ? mv * (1 - Math.max(this.pw || 0, this.bw || 0, this.kw || 0)) : 0;
      // Let the fingers relax after the wrist. Placed hands and prop
      // grips retain their authored shapes.
      const gesture = !this.clip && !st.ride && (pose === 'idle' || pose === 'talk')
        ? trail * still : 0;
      const curl = stride * (.074 + .12 * smooth(.9, 3.9, q0) + .40 * run)
        + gesture * (this.expr === 'worry' || this.expr === 'sad' ? .36 : .14);
      const splay = .52 * catchAir + .25 * gesture;
      const follow = stride * (.042 + .05 * run) * Math.cos(TAU * (ph + .17 * run - .08));
      const waveFan = pose === 'wave' || this.clip?.n === 'wave' ? .76 + .16 * Math.sin(t * 8.5 - 1.2) : 0;
      curlHand(this, 'L', this.hands.L?.curl ?? st.curlL ?? (curl - follow) * (1 - clamp(this.hw.L)),
        dt, false, this.hands.L || this.hw.L > .01 ? 0 : waveLeft ? waveFan : splay);
      const freeR = !prop && !this.hands.R && !st.ride;
      const fan = freeR && this.hw.R < .01 ? waveFan || splay : 0;
      curlHand(this, 'R', prop ? 1 : this.hands.R?.curl ?? (curl + follow) * (1 - clamp(this.hw.R)),
        dt, freeR && pose === 'point', fan);
      this.limbs.update(dt);
      if (prop) carry(this, prop, dt);
      else this.lampYaw = null;
    }
    this.joints();
    // Face
    const X = EX[this.expr] || EX.calm, e = this.ex, u = this.u;
    // The brows lead a change of expression. Colour and the lower lids
    // settle a beat later, even when the jaw is busy with a spoken line.
    const ek = 1 - Math.exp(-dt * 9), lead = 1 - Math.exp(-dt * 15), settle = 1 - Math.exp(-dt * 6.4);
    const smilePose = SMILE[this.expr];
    const faceTime = this.faceAge += dt;
    const rest = smilePose ? smooth(smilePose.hold, smilePose.settle, faceTime) : 0;
    // Once speech takes over the jaw, don't reopen into the old grin
    // when the reveal ends or the player advances the conversation.
    if (phrase || this.listening) this.jawReleased = true;
    for (let i = 0; i < X.length; i++) {
      let target = X[i];
      if (smilePose) {
        if (i === 4) target = lerp(target, smilePose.curve, rest);
        if (i === 5) target = lerp(target, EX.calm[5], rest);
        if (i === 6) target *= this.jawReleased ? 0 : 1 - smooth(smilePose.hold * .69, smilePose.hold + .61, faceTime);
        if (this.expr === 'joy' && i < 2) target = lerp(target, EX.happy[i], smooth(.66, 1.23, faceTime));
      }
      const rate = i === 2 || i === 3 ? lead : i === 8 || i === 1 ? settle : ek;
      e[i] += (target - e[i]) * rate;
    }
    this.eyeHold = Math.max(0, (this.eyeHold || 0) - dt);
    this.reaction = damp(this.reaction || 0, 0, 4.5, dt);
    this.blinkT -= dt;
    if (this.blinkT < -.23) {
      this.blinkT = !this.eyeHold && !talk && !this.listening && Math.random() < .09 ? .16 : 1.9 + Math.random() * 3.4;
    }
    // Negative time is elapsed blink time, including the fractional first
    // frame. A newly scheduled blink must not retain a previous lid pose.
    const blinkAge = Math.max(0, -this.blinkT), blink = blinkOpen(blinkAge);
    // The neck turns from the body centre. Aim the eyes from the moving
    // face instead, so a bow, a tilt or a close prop doesn't break focus.
    let eh = (gy - this.gy) * 1.6, ev = (gp - this.gp) * 1.8, near = 0;
    if (attention > 0) {
      const v = this.headM.worldToLocal((this.eyeTarget ||= V()).copy(this.look));
      const depth = Math.max(.45, -v.z - .65);
      const focus = attention * smooth(.2, 1.5, -v.z);
      near = focus * smooth(8, 1.75, v.length());
      eh = lerp(eh, Math.atan2(-v.x, depth) * 1.75, focus);
      ev = lerp(ev, Math.atan2(v.y + .072, Math.hypot(v.x, depth)) * 1.95, focus);
    }
    // A target can change sides in one frame. Travel ahead of the neck,
    // but limit the angular step rather than teleporting the pupils.
    const glance = (talk || this.listening ? .58 : 1) * (1 - .64 * attention);
    const chase = 1 - Math.exp(-24 * dt), stepEye = 12 * dt;
    this.ey += clamp((clamp(eh + this.sx * .35 * glance, -1, 1) - this.ey) * chase, -stepEye, stepEye);
    this.ep += clamp((clamp(ev + this.sy * .30 * glance, -1, 1) - this.ep) * chase, -stepEye, stepEye);
    u.uGz.value.set(-this.ey, this.ep, e[10], this.lo || 0);
    let mo = e[6], mw = e[5], ro = e[7], voice = 0;
    if (!talk) this.line = null;
    const line = this.line;
    if (line && line.keys.length) {
      const key = advanceSpeech(line, dt);
      voice = 1 - smooth(.035, .15, line.release);
      mo = lerp(mo, key[1] * (.89 + .25 * e[6]), voice);
      mw = lerp(mw, key[2] + .15 * (e[5] - .125), voice);
      ro = lerp(ro, key[3], voice);
    }
    mo = Math.max(mo, C.m); ro = Math.max(ro, C.ro);
    if (C.ro > .1) { mw = lerp(mw, .055, C.ro); mo = Math.max(mo, .30 * C.ro); }
    // Seal M, B and P before opening into the next sound.
    const seal = 1 - smooth(0, .10, mo);
    this.mo = damp(this.mo ?? e[6], mo, 10 + (17 + 25 * seal) * voice, dt);
    this.mw = damp(this.mw ?? e[5], mw, 16 + 6 * voice, dt);
    this.ro = damp(this.ro ?? e[7], ro, 16 + 8 * voice, dt);
    // A rounded vowel releases the smile before the next syllable.
    const smile = e[4] * (1 - .79 * this.ro) * (e[4] > 0 ? 1 - .55 * voice : 1);
    u.uMo.value.set(smile, this.mw, this.mo, this.ro);
    this.accent = damp(this.accent || 0, voice * (mo - .21), 8, dt);
    // Lower the upper lid on a close or downward look. Let the brows dip
    // with the blink and the pupils recover just after a startle.
    const convergence = damp(u.uFx.value.y, near, 14, dt);
    const lids = 1 - .061 * convergence - .058 * Math.max(0, -this.ep) + .095 * this.accent;
    const open = e[0] * (1 - .92 * clamp(C.sh)) * lids;
    this.browDip = damp(this.browDip || 0, 1 - blink, 17, dt);
    const brow = e[2] + .35 * this.accent + .13 * this.ep - .19 * this.browDip;
    u.uBr.value.set(brow, e[3], .22 * this.accent, -.16 * this.ey);
    u.uEy.value.set(open * blink, open * blinkOpen(blinkAge - .004), e[1], Math.max(0, e[0] - 1) * 3);
    const pupil = -.042 * convergence - .088 * this.reaction + .021 * e[8];
    u.uFx.value.set(e[8], convergence, damp(u.uFx.value.z, pupil, 11, dt), e[9]);
    // Start at the lid on each new cry, independent of the world clock.
    // Continue a falling drop across dialogue lines and blink reactions.
    u.uTear.value = e[9] > .71 ? u.uTear.value + dt : 0;
    const shape = this.headM.morphTargetInfluences;
    shape[0] = damp(shape[0], clamp(this.mo) * (1 - .35 * this.ro), 28, dt);
    shape[1] = clamp(smile) * clamp(e[8]);
    shape[2] = clamp(this.ro);
    this.talk = Math.max(0, this.talk - dt);
    // Hair and cloth lag behind the body, then swing past it
    if (!R.visible) { this.hairTurn.ready = false; return; }
    R.updateMatrixWorld(true);
    const wi = U.uWind.value, driven = this.wv.lengthSq() > 0;
    const wx = driven ? this.wv.x : wi * .9, wz = driven ? this.wv.z : wi * .4;
    const gust = .6 + .4 * Math.sin(t * 1.3) + .2 * Math.sin(t * 3.1);
    // Keep the panel pulse separate from ambient wind. Otherwise it can
    // disappear at a lull. The lighter locks respond before the heavier hem.
    const updraft = restored * (1 - .38 * u.uSoak.value);
    const sweep = updraft ? updraft * (7.2 + 1.1 * Math.sin(t * 6.2)) : 0;
    u.uFl.value = clamp(.25 + wi * .25 + sp * .07 + (st.wind || 0) * .09 + .92 * restored, 0, 1.6) * (1 - .62 * u.uSoak.value);
    const spr = (P, Vv, kx, c, gA, gV, gW, cap, rise) => {
      const tx = clamp(-this.vel.x * gV + wx * gW * gust + sweep * gW * .93, -cap, cap);
      const ty = clamp(-this.vel.y * gV * 1.4 + updraft * rise, -cap, cap);
      const tz = clamp(-this.vel.z * gV + wz * gW * gust + sweep * gW * .37, -cap, cap);
      const steps = Math.max(1, Math.ceil(dt * 90)), h = dt / steps;
      for (let i = 0; i < steps; i++) {
        Vv.x += ((tx - P.x) * kx - Vv.x * c - this.acc.x * gA) * h;
        Vv.y += ((ty - P.y) * kx - Vv.y * c - this.acc.y * gA) * h;
        Vv.z += ((tz - P.z) * kx - Vv.z * c - this.acc.z * gA) * h;
        P.addScaledVector(Vv, h).clampLength(0, cap * 1.25);
      } };
    spr(this.hp, this.hv, 90, 9, .10, .014, .007, .11, old ? .015 : .038);
    spr(this.bp, this.bv, 70, 9, .08, .012, .006, .10, kid ? .065 : .038);
    const Q = TQ; u.uSwB.value.copy(this.bp).applyQuaternion(J.hips.getWorldQuaternion(Q).invert()).divideScalar(S); if (w === 'juniper') { u.uSwB.value.multiplyScalar(1 + 2.3 * run); u.uRn.value += (run * mv - u.uRn.value) * (1 - Math.exp(-5 * dt)); } u.uSwB.value.y += Math.cos((ph - duty / 2 - .13) * TAU * 2) * lerp(.012, .034, run) * mv;
    this.hairTurn.step(u.uTurn.value, J.head.getWorldQuaternion(Q), dt);
    u.uSwH.value.copy(this.hp).applyQuaternion(Q.invert()).divideScalar(S);
    if (!old) { u.uSwH.value.multiplyScalar(1 + (kid ? .70 : .45) * run); u.uSwH.value.y += ((kid ? .066 : .055) + .018 * Math.sin(t * 7.3)) * run; }
    if (this.strands.length) { const inv = TM.copy(this.g.matrixWorld).invert(), c0 = J.chest.getWorldPosition(CP[0].a), h0 = J.hips.getWorldPosition(CP[0].b); CP[0].r = .098 * S; c0.y += .06 * S; CP[1].a.copy(h0); CP[1].b.copy(h0); CP[1].b.y -= .22 * S; CP[1].r = .15 * S; const wind = V(wx * 1.1 + .93 * sweep, 0, wz * 1.1 + .37 * sweep).addScaledVector(this.vel, -.95); wind.y = clamp(-this.vel.y * .6 + 2.4 * updraft, -3, 6); for (const s of this.strands) { const vis = !(s.scarf && this.noScarf); s.q.visible = vis; if (!vis) { s.S.on = false; continue; } const b = J[s.bone], a = b.localToWorld(V().copy(s.a)), d = V().copy(s.dir).applyQuaternion(b.getWorldQuaternion(Q)).normalize();
      // Hung from where she is heading, not from every bob and twist of her walk: only the root of it feels those
      d.applyAxisAngle(UP, -yaw); if (!s.S.on || !s.dl) (s.dl ||= V()).copy(d); else s.dl.lerp(d, 1 - Math.exp(-6 * dt)).normalize(); d.copy(s.dl).applyAxisAngle(UP, yaw); s.S.step(dt, a, d, wind, t, CP, S, inv, this.vel, yaw); } }
  }
  // The small joints: half the bend, and a little fuller at the point of it
  joints() { const J = this.J; for (const k of ['L', 'R']) { const K = J['kne' + k], b = J['shin' + k].rotation.x, u = clamp(-b / 2.2); K.rotation.x = b * .5; if (this.who === 'juniper') K.scale.set(1 - .12 * u, 1 + .02 * u, 1 - .03 * u); else K.scale.set(1 + .02 * u, 1 + .10 * u, 1 + .06 * u); const E = J['elb' + k], q = J['fore' + k].quaternion; E.quaternion.identity().slerp(q, .5); const w = clamp((1 - Math.abs(q.w)) * 3.2); E.scale.set(1, 1 + .10 * w, 1 + .08 * w); } }
  // Play one of the actions above. Idle ones stop as soon as the person walks off
  play(n, o = {}) { if (!CLIPS[n]) return 0; this.clip = { n, t: 0, d: o.d || CLIPS[n][0], k: 1, ...o }; return this.clip.d; }
  stop(n) { if (this.clip && (!n || this.clip.n === n)) this.clip.off = true; }
  // Put a hand somewhere in the world and keep it there. p: the point to touch, n: which way that surface faces, f: which way the fingers point. All may be functions
  // In front of her own shins, one hand over the other: where they go when she sits with her knees drawn up
  // Where a hand rests when she is sitting on the ground: on top of its own knee, or, curled up, round the front of the shin. On the cloth, not in it
  kneeH(k) {
    const s = k === 'L' ? -1 : 1, K = V(), F = V(), H = V(), n = V(), f = V(), p = V(), J = this.J, x = V(), z = V(), y = V(0, 1, 0), y0 = V(), a0 = V(); const frame = () => { J['shin' + k].getWorldPosition(K); J['foot' + k].getWorldPosition(F); J['leg' + k].getWorldPosition(H); const r = this.root.rotation.y; z.set(-Math.sin(r), 0, -Math.cos(r)); x.set(Math.cos(r) * s, 0, -Math.sin(r) * s); };
    return { rate: 5, pc: .038, up: -.55, p: () => { frame(); const L = this.limbs, c1 = this.cu || 0; n.copy(y).multiplyScalar(lerp(.92, .30, c1)).addScaledVector(z, lerp(.36, .90, c1)).addScaledVector(x, lerp(.10, .26, c1)).normalize();
      // Leaning the other way, one arm is too far off to go round: that hand comes up and rests on top of the knee
      J['arm' + k].getWorldPosition(y0); a0.copy(K).lerp(F, lerp(.02, .20, c1)).addScaledVector(n, L.rS * this.s); const u = clamp((y0.distanceTo(a0) / this.s - (this.o.ua + this.o.fa) * .93) / .05 + Math.max(0, (this.lnW || 0) * -s * 1.9 - .25)), sv = this.sho ||= {}; sv[k] = lerp(sv[k] ?? u, u, .12); const v = sv[k], c = c1 * (1 - v); if (v > .002) { K.lerp(H, v * .22); n.copy(y).multiplyScalar(lerp(.92, .30, c)).addScaledVector(z, lerp(.36, .90, c)).addScaledVector(x, lerp(.10, .26, c)).normalize(); }
      p.copy(K).lerp(F, lerp(.02, .20, c)).addScaledVector(n, (lerp(L.rK, L.rS, c) + .006) * this.s); f.copy(z).multiplyScalar(lerp(.80, .25, c)).addScaledVector(y, lerp(-.50, -.35, c)).addScaledVector(x, lerp(-.22, -.85, c)); return p; }, n: () => n, f: () => f };
  }
  // Her other arm, just below the shoulder: where a hand goes when she puts her arms round herself
  own(k) { const J = this.J, q = k === 'L' ? 'R' : 'L', s = k === 'L' ? 1 : -1, H = this.oh ||= { L: { p: V(), n: V(), f: V(), pc: .05 }, R: { p: V(), n: V(), f: V(), pc: .05 } }, h = H[k], r = this.root.rotation.y, fx = -Math.sin(r), fz = -Math.cos(r), sx = Math.cos(r) * s, sz = -Math.sin(r) * s; J['arm' + q].getWorldPosition(h.p).lerp(J['fore' + q].getWorldPosition(this.s2 ||= V()), (k === 'L' ? .40 : .74) + this.cur.rub * (k === 'L' ? 1 : -1)); h.n.set(fx * .82 + sx * .55, .12, fz * .82 + sz * .55).normalize(); h.p.addScaledVector(h.n, (this.limbs.cape ? .066 : .056) * this.s); h.f.set(sx * .8 - fx * .55, .22, sz * .8 - fz * .55); return h; }
  reach(k, p, o = {}) { const h = this.hands[k], q = { rate: 7, ...o, p }; this.hands[k] = q; if (!h && !this.hl[k]) this.hw[k] = 0; return q; }
  letGo(k) { if (k) this.hands[k] = null; else this.hands.L = this.hands.R = null; }
  // Abrupt scene changes have no frames to blend out the old targets.
  clearReach() {
    this.letGo();
    this.hw.L = this.hw.R = 0;
    this.hl.L = this.hl.R = null;
  }
  // Where the palm is right now
  palm(k, out = V()) { const o = this.o, q = o.HR / .13 * 1.04, s = k === 'L' ? -1 : 1; return this.J['hand' + k].localToWorld(out.set(-s * .014 * q, -.042 * q, 0)); }
  // Two-bone reach: shoulder, elbow and wrist are solved so the palm lies on the point
  aim(k, h, w) {
    const o = this.o, S = this.s, J = this.J, s = k === 'L' ? -1 : 1, A = J['arm' + k], F = J['fore' + k], H = J['hand' + k], g = v => typeof v === 'function' ? v() : v, T = g(h.p); if (!T) return; const q = o.HR / .13 * 1.04 * S, a = A.getWorldPosition(IK[0]);
    const n = IK[1].copy(g(h.n) || IK[2].copy(a).sub(T)), f = IK[2];
    if (n.lengthSq() < 1e-10) n.set(0, 0, 1);
    n.normalize();
    if (h.f) f.copy(g(h.f));
    else f.copy(T).sub(a).normalize().addScaledVector(UP, .5);
    projectTangent(f, n);
    const W = IK[3].copy(T).addScaledVector(f, -(h.pc ?? .042) * q).addScaledVector(n, .0135 * q);
    const L1 = this.limbs.L1 * S, L2 = this.limbs.L2 * S, d = IK[4].copy(W).sub(a);
    const distance = d.length(), D = clamp(distance, Math.abs(L1 - L2) + .004, (L1 + L2) * .997);
    if (distance < 1e-6) d.set(0, -1, 0);
    d.normalize();
    h.gap = Math.max(0, distance - D);
    W.copy(a).addScaledVector(d, D);
    const yw = this.root.rotation.y, pole = IK[5].set(Math.cos(yw) * s * .75 + Math.sin(yw) * .35, h.up ?? -1, -Math.sin(yw) * s * .75 + Math.cos(yw) * .35);
    if (h.pole) pole.copy(h.pole);
    projectTangent(pole, d);
    const u = (L1 * L1 - L2 * L2 + D * D) / (2 * D), e = Math.sqrt(Math.max(0, L1 * L1 - u * u)), E = IK[6].copy(a).addScaledVector(d, u).addScaledVector(pole, e);
    const d1 = IK[7].copy(E).sub(a).normalize(), d2 = IK[8].copy(W).sub(E).normalize(), X = IK[9].copy(pole).cross(d).normalize(), basis = (x, y, qt) => { IM.makeBasis(x, y, IK[10].copy(x).cross(y)); return qt.setFromRotationMatrix(IM); };
    const put = (b, wq) => { b.parent.getWorldQuaternion(IQ[0]).invert(); b.quaternion.slerp(IQ[0].multiply(wq), w); b.updateWorldMatrix(false, false); };
    put(A, basis(X, IK[11].copy(d1).negate(), IQ[1]));
    const Xh = IK[12].copy(n).multiplyScalar(s), Xp = IK[13].copy(Xh).addScaledVector(d2, -Xh.dot(d2));
    if (Xp.lengthSq() > 1e-4) {
      Xp.normalize();
      const align = X.dot(Xp);
      let twist = clamp(Math.atan2(IK[14].copy(X).cross(Xp).dot(d2), align), -2.4, 2.4);
      // Across a partner's back, the thumb turns in as the elbow opens.
      // Choose that side before atan2 changes sign at the half-turn.
      if (h.wrap) twist = lerp(twist, -s * 2.4, smooth(-.84, -.97, align));
      X.applyAxisAngle(d2, twist * .5);
    }
    put(F, basis(X, IK[11].copy(d2).negate(), IQ[1]));
    const hand = basis(Xh, IK[11].copy(f).negate(), IQ[2]);
    if (h.wrap) {
      // During a hug the palm can turn almost backwards relative to
      // the resting forearm. Use the target forearm's frame throughout
      // the blend, so the wrist never flips across the half-turn.
      H.quaternion.slerp(IQ[1].invert().multiply(hand), w);
      H.updateWorldMatrix(false, false);
    } else put(H, hand);
  }
  // A small habit that happens now and then: 0 at rest, runs 0..1 while it plays
  fid(t, every, off, d = 1.6) { const x = (t + off) % every; return x < d ? x / d : 0; }
}
// At a vertical reach the suggested palm or elbow direction can be
// parallel to the surface normal. Keep the joint basis orthonormal.
function projectTangent(v, normal) {
  v.addScaledVector(normal, -v.dot(normal));
  if (v.lengthSq() < 1e-4) {
    if (Math.abs(normal.y) < .95) v.set(0, 1, 0);
    else v.set(0, 0, 1);
    v.addScaledVector(normal, -v.dot(normal));
  }
  v.normalize();
}
const legEuler = new THREE.Euler(), legX = V(1, 0, 0);
const IK = Array.from({ length: 15 }, () => V()), IQ = Array.from({ length: 3 }, () => new THREE.Quaternion()), IM = new THREE.Matrix4(), UP = V(0, 1, 0);
// A leg put where it should be: hip joint `up` above the ground, ankle `f` in front of it and `an` high, knee up. Gives the angles of thigh and knee
const legTo = (o, up, f, an, hx = 0) => { const d = up - an, D = Math.min(Math.hypot(f, d), (o.th + o.sh) * .995), a = clamp((o.th * o.th + D * D - o.sh * o.sh) / (2 * o.th * D), -1, 1), b = clamp((o.th * o.th + o.sh * o.sh - D * D) / (2 * o.th * o.sh), -1, 1); return [Math.atan2(f, d) + Math.acos(a) + hx, Math.acos(b) - PI]; };
// Sitting on the ground, really on it. cu 0: legs out in front, heels down; 1: curled up small. fL, fR: how far out each foot is, as a share of a whole leg
export function onGround(o, cu, { up = 0, fL = lerp(.74, .57, cu), fR = lerp(.66, .535, cu), tL = lerp(.46, 0, cu), tR = lerp(.20, 0, cu), hx = lerp(-.06, .02, cu) } = {}) {
  const j = (o.h > 1.45 ? .080 : o.old ? .085 : .056) + up, T = o.th + o.sh, an = t => .066 * Math.cos(t) + .034 * Math.abs(Math.sin(t)), [a, b] = legTo(o, j, T * fL, an(tL), hx), [c, d] = legTo(o, j, T * fR, an(tR), hx); return { off: j + .008 - o.hip, hx, lL: a, kL: b, lR: c, kR: d, tL: tL - (a - hx + b), tR: tR - (c - hx + d) };
}
const GROUND = new Set(['idle', 'talk', 'wave', 'cheer', 'point', 'reach', 'hug', 'lantern', 'shy', 'crouch', 'push']), AIR = new Set(['jump', 'fall', 'glide']), TQ = new THREE.Quaternion(), TM = new THREE.Matrix4(), CP = [{ a: V(), b: V(), r: .1 }, { a: V(), b: V(), r: .1 }];
// Tansy's red umbrella (canopy + handle), sits in her right hand
export function brolly(map, r = .62, spokes = 8, handle = true) {
  const g = new THREE.Group(), c = new THREE.SphereGeometry(r * 1.18, spokes * 4, 10, 0, TAU, 0, 1.02), p = c.attributes.position; const top = r * 1.18; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.hypot(p.getX(i), p.getZ(i)) / r, k = 1 - .1 * d * d * Math.abs(Math.sin(a * spokes / 2 + Math.PI / 2)) ** .7; p.setXYZ(i, p.getX(i) * k, p.getY(i) - top - .06 * d * d * Math.abs(Math.sin(a * spokes / 2)) * -1 * .6, p.getZ(i) * k); } c.computeVertexNormals(); const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i)); const can = mesh(c, toon({ key: 'brolly', map, side: THREE.DoubleSide, back: .5, rim: .3 })); g.add(can); outline(can, .008); const l = []; if (handle) l.push(place(cyl(.009, .009, 1.0, 10, '#5a3a2a'), 0, -.5, 0), tube([V(0, -1, 0), V(0, -1.045, -.025), V(0, -1.048, -.069), V(0, -1.009, -.088)], .017, '#7a4a30', 8, 6)); l.push(place(cyl(.006, .02, .09, 6, '#5a3a2a'), 0, .04, 0)); for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; l.push(tube([V(0, -.34, 0), V(Math.cos(a) * r * .55, -.17 * r / .62, Math.sin(a) * r * .55)], .005, '#5a3a2a', 2, 4)); } g.add(mesh(merge(l), mat())); g.userData.can = can; if (handle) g.userData.grip = 'umbrella'; return g;
}
// The same umbrella rolled up: soft pleats wound round the shaft, a strap with a button, a hooked handle. The tip is at y = 0
export function furled(map, H = 1.06, mounted = false) {
  const g = new THREE.Group(), n = 44, r = 26, c = new THREE.CylinderGeometry(1, 1, 1, n, r, true), p = c.attributes.position, uv = c.attributes.uv, y0 = .09 * H, y1 = .70 * H;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), tie = Math.exp(-(((v - .60) / .055) ** 2)), body = (.014 + .050 * Math.sin(Math.min(1, v * 1.12) * Math.PI * .60) ** .9 * (1 - .36 * tie)) * H, tw = a * 8 + v * 5.2, k = 1 + (.17 * Math.sin(tw) + .07 * Math.sin(tw * 2 + 1)) * smooth(0, .25, v) * (1 - .55 * tie), hem = v > .97 ? 1.10 : 1; p.setXYZ(i, Math.cos(a) * body * k * hem, lerp(y0, y1, v) + (v > .97 ? .014 * Math.sin(a * 8) * H : 0), Math.sin(a) * body * k * hem); uv.setXY(i, (a / TAU + .5) * 1 + v * .35, .15 + v * .8); } c.computeVertexNormals();
  const can = mesh(c, toon({ key: 'brolly', map, side: THREE.DoubleSide, back: .5, rim: .3 })); g.add(can); outline(can, .005);
  const s = H, l = [place(cyl(.011 * s, .011 * s, .92 * s, 8, '#5a3a2a'), 0, .47 * s, 0), place(cyl(.012 * s, .005 * s, .10 * s, 8, '#c9a04a'), 0, .05 * s, 0), place(cyl(.018 * s, .018 * s, .02 * s, 10, '#d8ab4e'), 0, .735 * s, 0), tube([V(0, .86 * s, 0), V(0, .96 * s, 0), V(0, 1.02 * s, .022 * s), V(0, 1.035 * s, .062 * s), V(0, 1.01 * s, .100 * s), V(0, .965 * s, .108 * s)], .0175 * s, '#8a5636', 20, 9), place(ball(.0185 * s, '#d8ab4e', 10, 8), 0, .962 * s, .108 * s), place(new THREE.TorusGeometry(.0565 * s, .0075 * s, 6, 30).scale(1, 1, 1.9), 0, .457 * s, 0, Math.PI / 2), place(ball(.013 * s, '#f0c566', 10, 8), 0, .457 * s, .066 * s)]; paint(l[5], '#8f2424');
  if (mounted) {
    // Two leather keepers loop around the furled canopy and fasten to
    // the cape. Bake them into the handle mesh, including the brass snaps.
    for (const [y, r] of [[.215, .034], [.369, .046]]) {
      const path = [V(.115, y, -.055), V(0, y, -r), V(-r, y, 0), V(0, y, r), V(.12, y, -.005)];
      l.push(tube(path, .0075, '#7b3923', 18, 6), place(ball(.010, '#f7c65e', 8, 5), -r, y, .006));
    }
  }
  g.add(mesh(merge(l), mat())); return g;
}
export function handLantern() {
  const g = new THREE.Group(), bronze = '#663718', gold = '#f6b952', trim = '#b77329';
  g.userData.grip = 'lantern';
  const body = [], ring = (y, r, h, colour) => body.push(place(cyl(r, r, h, 24, colour), 0, y, 0));
  ring(-.123, .084, .009, gold);
  ring(-.111, .080, .017, bronze);
  ring(-.101, .075, .006, trim);
  ring(.075, .078, .007, gold);
  body.push(place(cyl(.042, .081, .030, 24, bronze), 0, .093, 0));
  ring(.109, .045, .006, gold);
  ring(.119, .029, .014, trim);
  ring(.128, .032, .006, bronze);
  // The bail pivots at two rivets, its top at the grip in carry().
  body.push(tube([V(-.049,.097,0), V(-.055,.153,0), V(-.040,.185,0),
    V(0,.19,0), V(.040,.185,0), V(.055,.153,0), V(.049,.097,0)], .006, bronze, 28, 8));
  for (const sign of [-1, 1]) {
    body.push(place(ball(.011, gold), sign * .05, .10, 0));
    body.push(tube([V(sign*.071,-.106,0), V(sign*.096,-.073,0),
      V(sign*.088,.053,0), V(sign*.063,.09,0)], .006, trim, 14, 6));
    for (const other of [-1, 1]) {
      const x = sign * .048, z = other * .048;
      body.push(place(cyl(.004,.005,.18,6,bronze), x,-.012,z));
      body.push(tube([V(x,-.10,z), V(0,-.016,other*.070), V(-x,.075,z)], .0015, gold, 12, 4));
    }
  }
  g.add(mesh(merge(body), mat()));
  const globe = new THREE.LatheGeometry([[0,-.10],[.043,-.10],[.059,-.074],[.064,-.028],
    [.056,.040],[.042,.075],[0,.075]].map(([x,y]) => new THREE.Vector2(x,y)), 22);
  const glass = new THREE.MeshBasicMaterial({color: 0xffb442, transparent: true, opacity: .32, depthWrite: false});
  g.add(mesh(globe, glass, false, false));
  const flame = mesh(new THREE.SphereGeometry(.046, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, .8), fog: false }), false, false);
  flame.scale.set(.80, 1.34, .80);
  flame.position.y = -.026;
  g.add(flame);
  return g;
}
