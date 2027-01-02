// Trees, bushes, rocks, ferns, lilies. Instanced and split into cells for culling.
import * as THREE from 'three';
import { U, toon, tex, paint, merge, mesh, place, tube, ball, cyl } from './gfx.js';
import { V, rng, TAU, smooth, hyp, polyDist, noise, clamp, lerp, col } from './util.js';
import { plantWood, inWay } from './wildwood.js';
import { heightAt, FARMS, PLACES, PATHS, RIVER, STREAM, inZone, HTEX } from './terrain.js';
import { twigs } from './blight.js';

let R = rng(42); const rr = (a, b) => a + (b - a) * R();
// Shapes added later draw from their own numbers, so everything already planted stays where it is
const own = (seed, f) => { const k = R; R = rng(seed); const o = f(); R = k; return o; };
// Break a few big masses into cumulus-like lumps, so crowns read as piled clumps of leaves
export const lumps = (blobs, n = 6, k = .52) => { const out = []; for (const b of blobs) { out.push([b[0], b[1], b[2], b[3] * .84, b[4] * .84, b[5] * .84, b]); for (let i = 0; i < n; i++) { const u = 1 - (i + .4) / n * 1.35, a = i * 2.39996 + R() * .8, q = Math.sqrt(Math.max(0, 1 - u * u)), s = k * rr(.82, 1.2); out.push([b[0] + Math.cos(a) * q * b[3] * .74, b[1] + u * b[4] * .74, b[2] + Math.sin(a) * q * b[5] * .74, b[3] * s, Math.max(b[4] * s, Math.min(b[3], b[5]) * s * .72), b[5] * s, b]); } } return out; };
export function canopy(blobs, n, size, c1, c2, needle) {
  // blobs: [x,y,z,rx,ry,rz, parent]; leaf cards on the lumps, lit from the lump and from the mass it belongs to
  const pos = [], nor = [], uv = [], cl = [], ac = [], a = col(c1), b = col(c2), t = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = V(), nn = V(), w1 = V(), w2 = V(); let y0 = 1e9, y1 = -1e9;
  for (const k of blobs) { y0 = Math.min(y0, k[1] - k[4]); y1 = Math.max(y1, k[1] + k[4]); }
  const tot = blobs.reduce((s, k) => s + k[3] * k[5], 0);
  for (const k of blobs) { const tone = rr(-.1, .1); for (let i = 0, m = Math.max(4, Math.round(n * k[3] * k[5] / tot)); i < m; i++) {
    const u = 1 - 2 * (i + .5) / m, ph = i * 2.39996 + R(), s = Math.sqrt(1 - u * u), inn = i % 5 === 4 ? .5 : .86; nn.set(Math.cos(ph) * s, u, Math.sin(ph) * s); const c = V(k[0] + nn.x * k[3] * inn, k[1] + nn.y * k[4] * inn, k[2] + nn.z * k[5] * inn);
    if (needle) e.set(rr(-.5, .1), Math.atan2(nn.x, nn.z), rr(-.2, .2), 'YXZ'); else e.set(-Math.asin(clamp(nn.y, -1, 1)) + rr(-.5, .5), Math.atan2(nn.x, nn.z) + rr(-.5, .5), rr(-.7, .7), 'YXZ'); q.setFromEuler(e);
    const sz = size * rr(.78, 1.22), P = k[6], ty = clamp((c.y - y0) / (y1 - y0)); w1.set(nn.x, nn.y * .9 + .16, nn.z).normalize(); let deep = 1; if (P) { w2.set((c.x - P[0]) / P[3], (c.y - P[1]) / P[4], (c.z - P[2]) / P[5]); deep = smooth(.45, 1.12, w2.length()); w2.normalize(); w1.multiplyScalar(.5).add(w2).normalize(); }
    t.copy(a).lerp(b, clamp(ty * .62 + w1.y * .3 + tone + rr(-.07, .07))); const occ = (.56 + .44 * smooth(-.9, .45, w1.y)) * (inn < .6 ? .62 : 1) * (.62 + .38 * deep), roll = needle ? rr(-.03, .03) : rr(-.13, .13);
    for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(px * sz * .5, py * sz * .5, 0).applyQuaternion(q); pos.push(v.x + c.x, v.y + c.y, v.z + c.z); ac.push(-v.x, -v.y, -v.z, roll); nor.push(w1.x, w1.y, w1.z); uv.push(px * .5 + .5, py * .5 + .5); cl.push(t.r * occ, t.g * occ, t.b * occ); }
  } }
  const g = new THREE.BufferGeometry(), at = (k, x, w) => g.setAttribute(k, new THREE.Float32BufferAttribute(x, w)); at('position', pos, 3); at('normal', nor, 3); at('uv', uv, 2); at('color', cl, 3); at('aC', ac, 4); return g;
}
// Leaf cards swing round to face the viewer, so a crown never shows the thin edge of a card. aC points from a corner to the middle of its card.
const FACEFN = `attribute vec4 aC; vec3 leafFace(vec3 p,vec2 q,mat4 M,vec3 eye,float flut,float k){ float L=length(aC.xyz); if(L<1e-5) return p; vec3 c=p+aC.xyz; vec3 w=(M*vec4(c,1.)).xyz,d=normalize(eye-w); d.y*=.75; d=normalize(d); vec3 r=normalize(cross(vec3(0.,1.,.0001),d)),u=cross(d,r); float a=aC.w*6.2832+flut*sin(uTime*(2.1+aC.w*3.)+aC.w*90.+w.x*.7+w.z*.5),ca=cos(a),sa=sin(a); vec2 o=(q-.5)*2.; o=vec2(o.x*ca-o.y*sa,o.x*sa+o.y*ca); mat3 m=mat3(M); float s2=dot(m[0],m[0]); vec3 off=(r*o.x+u*o.y)*L*.70711; return mix(p,c+(transpose(m)*off)/sqrt(s2),k); }`;
const FACE = `{ mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
  #endif
  transformed+=leafFace(position,uv,M,cameraPosition,.07*min(uWind,1.5),.86)-position;
  vTw=vec4(0.); float cw2=dot(aC.xyz,aC.xyz); bool bare=false; if(uBlK.x>0.&&cw2<=1e-8){ vTw=vec4(uv*7.,-1.,dead((M*vec4(position,1.)).xz,.4,2.6,.8,3.)); }
  // The withering: every leaf has its own moment to let go and its own way down, and half the cards stay behind as bare twigs, pointing away from
  // the heart of the crown. When life comes back they bud, overshoot and settle, a few at a time
  if(uBlK.x>0.&&cw2>1e-8){ vec3 cw=(M*vec4(position+aC.xyz,1.)).xyz; float ga=gone(cw.xz),bo=born(cw.xz),q1=fract(aC.w*531.7),q2=fract(aC.w*1913.3); bare=ga>.05&&bo<4.5;
    if(bare){ vec3 off=transformed-position-aC.xyz,dw=vec3(0.); float s2=dot(M[0].xyz,M[0].xyz),up=bo-.5-q1*1.7-cw2*.02,s=1.; vTw.w=smoothstep(.0,.9,ga-q1*1.2);
      if(up>0.){ s=1.-exp(-3.2*up)*cos(4.8*up); vTw.w=-exp(-up*1.1); }
      else if(q2<.14){ float t=ga-.3-q1*1.9; s=1.-.55*smoothstep(0.,.5,t); if(t>.5){ vec3 d=cameraPosition-cw; d.y*=.75; d=normalize(d); vec3 r=normalize(cross(vec3(0.,1.,.0001),d)),u=cross(d,r),N=normalize(mat3(M)*normal),ow=mat3(M)*off; vec2 D=vec2(dot(N,r),dot(N,u))+vec2(.0,.12),o=vec2(dot(ow,r),dot(ow,u))/(sqrt(s2*cw2)*.7071); D/=max(length(D),.05); vTw.xy=vec2(o.x*D.y-o.y*D.x,dot(o,D))*.5+.5; vTw.z=1.; s=(1.15+.75*q1)*smoothstep(.5,1.,t); } }
      else { float f=clamp((ga-.25-q1*2.5)/2.6,0.,1.),h=max(cw.y-hT(cw.xz).r-.05,0.); s=1.-smoothstep(.88,1.,f); dw=vec3(sin(f*9.+q2*6.3)*1.5*f,-h*f*f,cos(f*7.+q1*6.3)*1.5*f); }
      transformed=position+aC.xyz+off*s+(transpose(mat3(M))*dw)/s2; } }
  // Leaves on the far side of the crown are hidden by the near side: fold them away
  if(!bare&&cw2>1e-8){ vec3 e=cameraPosition-(M*vec4(position+aC.xyz,1.)).xyz; float ed=length(e); if(ed>7.&&dot(normalize(mat3(M)*normal),e)<-.42*ed) transformed=position+aC.xyz; } }`;
export let leafMat, needleMat, barkMat, rootMat, rockMat, cragMat, stackMat, isleMat, plainMat, plantMat, culmMat, fernMat;
const LM = {}, LT = {};
// Seasonal repaint shared by every tree with the same leaves: colour, and how far to go toward it
export const leafTint = t => LT[t] ||= { value: new THREE.Vector4(1, 1, 1, 0) };
const GLOW = { sakura: .5, hydra: .34, wist: .4, momiji: .24, ginkgo: .22 }; // how much light petals let through
const LUM = { leaves: .2, momiji: .24, ginkgo: .46, sakura: .62, hydra: .4, wist: .52, pine: .26, needles: .15, bamboo: .34 };
// What is left on the branches, the colour leaves go before they fall, and how new ones look for their first few seconds
const BARE = `float wz=vTw.w; if(vTw.z<-.5){ if(vn(vTw.xy+vWP.y)<wz*1.02) discard; } else if(vTw.z>.5){ vec2 q=vTw.xy; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) discard; float cd=distance(vWP,cameraPosition); diffuseColor.a=texture2D(uTwg,q).r*(1.+1.1*smoothstep(12.,70.,cd)); diffuseColor.rgb=mix(vec3(.072,.062,.062),vec3(.140,.122,.120),q.y)*(.8+.4*h21(floor(vWP.xz*.5))); }
  else if(wz>0.) diffuseColor.rgb=mix(diffuseColor.rgb,ashen(diffuseColor.rgb,1.)*vec3(1.18,.98,.74),wz);
  else if(wz<0.) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+vec3(.13,.17,.02)*dot(diffuseColor.rgb,vec3(1.)),-wz);`;
// Leaf-card material for one species' painted texture
// A passing gust bends each tree in the same world-space direction from
// roots to tips. Share the bend with the distant cards. uPush.z measures
// the distance travelled by the front in metres, at 15 m/s.
const TREE_BEND = `
vec2 treeBend(vec2 base, float h) {
  vec2 d = base - uPush.xy;
  float r = length(d), age = (uPush.z - r) / 15.;
  if (age < -1.4 || age > 3. || r < .01) return vec2(0.);
  float flex = bump((age-.13)/.50) - .41*bump((age-.88)/.36) + .14*bump((age-1.54)/.41);
  vec2 dir = d/r;
  float high = clamp(h,0.,14.);
  return (vec2(.932,.362) + dir*.19) * (.138*uPush.w*flex*high*smoothstep(.1,4.,high));
}
`;
const bendAt = height => `
  #ifdef USE_INSTANCING
  if (uPush.w > 0.) {
    // Undo the individual tree's rotation and scale. The two horizontal
    // axes have the same scale, and the trunk stays planted at y = 0.
    vec2 dx = treeBend(instanceMatrix[3].xz, (${height}) * instanceMatrix[1].y);
    vec2 ex = instanceMatrix[0].xz, ez = instanceMatrix[2].xz;
    transformed.xz += vec2(dot(ex,dx),dot(ez,dx)) / max(.001,dot(ex,ex));
  }
  #endif
`;

export const leafOf = (t = 'leaves') => LM[t] ||= (tex[t].anisotropy = 1, 0) || toon({ key: 'leaf', vhead: TREE_BEND + HTEX + 'varying vec4 vTw;' + FACEFN, vert: FACE + bendAt('position.y+aC.y'), uniforms: { uTwg: twigs(), uLT: leafTint(t), uLN: { value: 1 / LUM[t] }, uLU: { value: GLOW[t] ?? .1 } }, post: 'outgoingLight+=diffuseColor.rgb*(uAmb*.45+uSunCol*.4)*uLU;', fhead: 'varying vec4 vTw;uniform sampler2D uTwg;uniform vec4 uLT;uniform float uLN,uLU;', frag: '{ vec3 vc0=diffuseColor.rgb; float lm=uLT.w*(1.-wave(vWP.xz)); float ll=dot(diffuseColor.rgb,vec3(.3,.55,.15))*uLN; diffuseColor.rgb=mix(diffuseColor.rgb,uLT.rgb*min(ll,1.9),lm)+vec3(1.,.7,.3)*wedge(vWP.xz)*.5; if(uBlK.x>0.){ ' + BARE + ' } }', map: tex[t], vc: true, alphaTest: .42, side: THREE.DoubleSide, soft: true, wind: 'leaf', rim: .1, back: t === 'ginkgo' || t === 'momiji' ? .8 : .55 });
// Low plants shrivel where they stand, and come up again from the root
const DROOP = `if(uBlK.x>0.){
  #ifdef USE_INSTANCING
  float rg=regrow(instanceMatrix[3].xz,.8+.9*fract(instanceMatrix[3].x*7.3)); transformed*=vec3(mix(.55,1.,rg),mix(.16,1.,rg),mix(.55,1.,rg));
  #endif
}`;
export function initMats() {
  const MOSS = 'vec2 mp=mat2(.8,.6,-.6,.8)*(vWP.xz+vWP.yy*vec2(.41,.27)); mp+=.24*vec2(vn(mp*2.3+3.),vn(mp.yx*2.9+7.)); float ma=smoothstep(.22,.74,fb(mp*1.8)*.62+vn(mat2(.5,.87,-.87,.5)*mp*7.3)*.38),mc=vn(mat2(.31,.95,-.95,.31)*mp*31.)*.6+vn(mp*61.)*.4; '; // soft clumps and fine stipple, warped so no grid shows
  leafMat = leafOf('leaves'); needleMat = leafOf('needles'); const tri = (n, sc, k = '1.') => `vec3 ng=normalize(mix(normalize(cross(dFdx(vWP),dFdy(vWP))),inverseTransformDirection(normalize(vNormal),viewMatrix),.88)); vec3 rp=rlTri(tRl,ng,${sc},uDp,${k}); vec3 q1=texture2D(tD,rp.xy*${sc}).rgb,q2=texture2D(tD,rp.zy*${sc}).rgb,q3=texture2D(tD,rp.xz*${sc}).rgb; float wx=smoothstep(.35,.65,abs(ng.x)/(abs(ng.x)+abs(ng.z)+.001)),wy=smoothstep(.62,.9,abs(ng.y)); vec3 ${n}=mix(mix(q1,q2,wx),q3,wy)/mD;`;
  const tm = t => ({ uniforms: { tD: { value: tex[t] }, mD: { value: tex[t].mean }, tRl: { value: tex[t].rel }, uDp: { value: tex[t].dep } }, fhead: 'uniform sampler2D tD,tRl;uniform vec3 mD;uniform float uDp;' });
  barkMat = toon({ key: 'bark', vhead: TREE_BEND, vert: bendAt('position.y'), vc: true, rim: .2, ...tm('bark'), frag: MOSS + tri('bk', '.36') + 'float bn=vn(vWP.xz*1.3+vWP.y*.8); diffuseColor.rgb*=mix(vec3(1.),bk,.92)*1.12; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.30,.09),vec3(.45,.57,.18),ma)*(.74+.42*mc),smoothstep(.3,.8,ng.y+bn*.5-.2)*.88);' });
  rootMat = toon({ key: 'root', vc: true, rim: .25, ...tm('bark'), vhead: 'varying vec2 vTU;', vert: 'vTU=uv;', fhead: 'uniform sampler2D tD,tRl;uniform vec3 mD;uniform float uDp;varying vec2 vTU;', frag: 'vec3 ng=normalize(mix(normalize(cross(dFdx(vWP),dFdy(vWP))),inverseTransformDirection(normalize(vNormal),viewMatrix),.88)); vec2 tu=vTU; { vec2 dx=dFdx(vTU),dy=dFdy(vTU); vec3 P1=dFdx(vWP),P2=dFdy(vWP),Ng=normalize(cross(P1,P2)),E=cameraPosition-vWP; float cd=length(E); E/=max(cd,.001); if(dot(Ng,E)<0.) Ng=-Ng; vec3 c1=cross(P2,Ng),c2=cross(Ng,P1),T=c1*dx.x+c2*dy.x,B=c1*dx.y+c2*dy.y; float dt=dot(P1,c1),lt=length(T),lb=length(B),su=max(lt,lb); if(su>1e-9&&abs(dt)>1e-12){ T*=sign(dt)/su; B*=sign(dt)/su; float near=smoothstep(18.,8.,cd); tu=rlUv(tRl,vTU,vec3(dot(T,E),dot(B,E),dot(Ng,E)),uDp,dx,dy,near); rlS=rlSun(tRl,tu,vec3(dot(T,uSunDir),dot(B,uSunDir),dot(Ng,uSunDir)),uDp,dx,dy,near); vec3 n=rlTan(tRl,tu,dx,dy); rlN0=ng; rlW=normalize(T*n.x+B*n.y+ng*n.z); } } vec3 b1=texture2D(tD,tu).rgb/mD,b2=texture2D(tD,tu*vec2(2.,1.7)+.37).rgb/mD; vec3 bk=mix(b1,b2,.35); float bn=vn(vWP.xz*1.3+vWP.y*.8),bf=fb(vWP.xz*3.1+vWP.y*2.3); diffuseColor.rgb*=mix(vec3(1.),bk,.95)*1.10; float ms=smoothstep(.22,.72,ng.y+(bn-.5)*.7+(bf-.5)*.5); float m1=vn(vWP.xz*9.+vWP.y*7.),m2=vn(vWP.zx*26.+vWP.y*19.); vec3 mc=mix(vec3(.15,.27,.07),vec3(.47,.60,.18),clamp(bf*.75+m1*.55-.18,0.,1.))*(.90+.12*bk); mc*=.80+.42*smoothstep(.30,.72,m2); mc=mix(mc,vec3(.66,.72,.26),smoothstep(.74,.86,m2)*smoothstep(.45,.7,m1)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,mc,ms*.92); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.72,.60)*(.7+.4*bk),smoothstep(.60,.80,vn(vWP.xz*6.3+vWP.y*7.1))*smoothstep(.45,.7,bn)*(1.-ms)*.10);' });
  rockMat = toon({ key: 'rock', vc: true, rim: .2, ...tm('gRock'), frag: MOSS + tri('rk', '.42') + 'float rn=fb(vWP.xz*.9+vWP.y*.7); diffuseColor.rgb*=mix(vec3(1.),rk,.9)*(.86+.3*rn); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.18,.32,.10),vec3(.49,.60,.20),ma)*(.74+.42*mc),smoothstep(.45,.85,ng.y+(rn-.5)*.7));' });
  cragMat = toon({ key: 'crag', vc: true, rim: .2, ...tm('gRock'), frag: MOSS + tri('rk', '.15', '1.25') + 'vec2 cq=(vWP.xz+vWP.yy*vec2(.77,.64)); float s1=fb(cq*.21+4.),bd=fb(vec2((vWP.x-vWP.z)*.05,vWP.y*.42+s1*2.2)); diffuseColor.rgb*=mix(mix(vec3(.72,.72,.95),vec3(1.),smoothstep(.3,.55,bd)),vec3(1.22,1.08,.92),smoothstep(.50,.74,bd))*mix(vec3(1.),rk,.76); diffuseColor.rgb*=1.-.42*smoothstep(2.2,.2,vWP.y); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.15,.29,.09),vec3(.44,.58,.18),ma)*(.74+.42*mc)*grassTint(vWP.xz),smoothstep(.50,.80,ng.y+(s1-.5)*.8+(ma-.5)*.2)*.95);' });
  // Rock that has stood in the sea: long upright flutes and cracks where water runs, crossed by soft bands
  stackMat = toon({ key: 'seastack', vc: true, rim: .22, ...tm('bark'), frag: MOSS + tri('bk', '.095', '1.3') + 'vec2 cq=(vWP.xz+vWP.yy*vec2(.77,.64)); float s1=fb(cq*.21+4.),bd=fb(vec2((vWP.x-vWP.z)*.06,vWP.y*.55+s1*1.8)),fi=vn(vec2((vWP.x+vWP.z)*2.6,vWP.y*.5))*.6+vn(vec2((vWP.x-vWP.z)*6.,vWP.y*1.6))*.4; diffuseColor.rgb*=mix(mix(vec3(.74,.74,.96),vec3(1.),smoothstep(.3,.55,bd)),vec3(1.20,1.08,.93),smoothstep(.50,.74,bd))*mix(vec3(1.),bk,.62)*(.84+.30*fi); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.15,.29,.09),vec3(.44,.58,.18),ma)*(.74+.42*mc)*grassTint(vWP.xz),smoothstep(.50,.80,ng.y+(s1-.5)*.8+(ma-.5)*.2)*.95);' });
  isleMat = toon({ key: 'islerock', vc: true, rim: .2, ...tm('gRock'), frag: MOSS + tri('rk', '.42') + 'float rn=fb(vWP.xz*.9+vWP.y*.7); diffuseColor.rgb*=mix(vec3(1.),rk,.9)*(.86+.3*rn); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.18,.32,.10),vec3(.49,.60,.20),ma)*(.74+.42*mc),smoothstep(.45,.85,ng.y+(rn-.5)*.7));' , post: '{ float dn=smoothstep(.35,-.75,inverseTransformDirection(normal,viewMatrix).y); outgoingLight+=diffuseColor.rgb*(uAmb*vec3(.62,.74,.95)*.85+uSunCol*vec3(.30,.34,.44)*.55)*(.12+.62*dn); }' });
  plantMat = toon({ key: 'plantg', vc: true, side: THREE.DoubleSide, wind: 'plant', back: .4, vert: DROOP, frag: 'diffuseColor.rgb*=grassTint(vWP.xz);' }); culmMat = toon({ key: 'culm', vhead: TREE_BEND, vert: bendAt('position.y'), vc: true, rim: .5, wind: 'canopy', frag: 'float cg=vn(vec2(vWP.x*30.+vWP.z*30.,vWP.y*.8)); diffuseColor.rgb*=.86+.24*cg;' });
  plainMat = toon({ key: 'plainw', vc: true }); fernMat = toon({ key: 'fern', map: tex.wilds, alphaTest: .4, vc: true, side: THREE.DoubleSide, soft: true, wind: 'plant', back: .45, rim: .05, vert: DROOP, frag: 'diffuseColor.rgb*=grassTint(vWP.xz)*1.1;' });
}
// A crag: a slab of layered stone, stepped back ledge by ledge and split by upright cracks
function cragGeo(seed) {
  const g0 = new THREE.BoxGeometry(2, 2, 2, 5, 9, 4), p = g0.attributes.position, K = Array.from({ length: 11 }, (_, i) => [.74 + .34 * noise(i * 1.7 + seed * 5, seed), (noise(i * 2.3, seed * 3 + 9) - .5) * .34, (noise(i * 1.9 + 4, seed * 7) - .5) * .34]);
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const L = clamp((y + 1) / 2 * 9, 0, 9) | 0, [k, ox, oz] = K[L], a = Math.atan2(z, x), r = Math.hypot(x, z), sq = Math.pow(Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), .45), t = (y + 1) / 2, R = r * sq * k * (1.06 - .30 * t * t), n = (noise(x * 1.9 + seed * 9, z * 1.9 + y * .7) - .5) * .34; p.setXYZ(i, Math.cos(a) * (R + n) + ox * t, y * 1.45 + (noise(x * 2 + 5, z * 2 + seed) - .5) * .22 + (t > .99 ? -.22 * r * r * .4 : 0), Math.sin(a) * (R + n) + oz * t); }
  const g = g0.toNonIndexed(); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, '#a49a98', (c, x, y) => c.lerp(col(noise(seed * 3, Math.floor((y + 1) * 4.5) * 1.3) > .5 ? '#c3ad96' : '#837e92'), .55).multiplyScalar(.80 + .22 * clamp((y + 1) / 2)));
}
export function rockGeo(seed, c = '#8d8794', sq = .7) { const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), n = .72 + .5 * noise(v.x * 1.4 + seed * 7, v.y * 1.4 + v.z * 1.9 + seed); p.setXYZ(i, v.x * n, v.y * n * sq, v.z * n); } g.computeVertexNormals(); return paint(g, c); }
function trunk(h, r, c = '#6e4f3c', lean = .3, br = 5) {
  const top = V(rr(-lean, lean), h, rr(-lean, lean)), l = [tube([V(0, -.6, 0), V(rr(-.1, .1), h * .35, rr(-.1, .1)), top], r, c, 8, 7, t => 1.5 - 1.1 * t + (t < .12 ? (.12 - t) * 6 : 0))];
  for (let i = 0; i < br; i++) { const a = i / br * TAU + R() * .7, y = h * rr(.5, .82); l.push(tube([V(0, y, 0), V(Math.cos(a) * h * .11, y + h * .13, Math.sin(a) * h * .11), V(Math.cos(a) * h * .24, y + h * .42, Math.sin(a) * h * .24)], r * .42, c, 5, 5, t => 1.1 - .95 * t)); } return merge(l);
}
// How bare the trees round the camera are, 0 to 1: their shadows thin out with them
export const BARENESS = { v: 0 };
export const arch = {};
export function makeArchetypes() {
  const T = arch;
  T.oak = { t: trunk(4.2, .34), c: canopy(lumps([[0, 6.2, 0, 2.6, 2, 2.6], [1.7, 5.2, .6, 1.8, 1.3, 1.7], [-1.6, 5.4, -.7, 1.9, 1.4, 1.8], [.2, 5, 1.8, 1.7, 1.2, 1.5], [-.3, 5.1, -1.8, 1.7, 1.2, 1.5]], 5), 330, 1.32, '#3f7a2c', '#c8dc58'), r: .5 };
  T.elm = { t: trunk(5.4, .3, '#7a604c'), c: canopy(lumps([[0, 8, 0, 2.1, 2.2, 2.1], [1.3, 6.4, .8, 1.6, 1.3, 1.5], [-1.4, 6.7, -.5, 1.6, 1.3, 1.6], [0, 5.9, -1.4, 1.4, 1, 1.3]], 6), 320, 1.25, '#2f7442', '#a6d25e'), r: .45 };
  T.maple = { t: trunk(3.2, .26, '#5f4338'), c: canopy(lumps([[0, 4.7, 0, 2.2, 1.4, 2.2], [1.6, 4, .3, 1.5, 1, 1.4], [-1.3, 4.1, .9, 1.4, .9, 1.4]], 7), 270, 1.15, '#7a9c2a', '#f6e45e'), r: .4, leaf: 'momiji' };
  T.momiji = { t: trunk(3.3, .25, '#5a3d36', .5, 4), c: canopy(lumps([[0, 4.9, 0, 2.3, 1.2, 2.3], [2, 3.9, .4, 1.7, .8, 1.5], [-1.7, 4.1, 1, 1.6, .8, 1.5], [.1, 3.7, -1.8, 1.5, .7, 1.4]], 6), 310, 1.15, '#b82c22', '#ffa64a'), r: .4, leaf: 'momiji' };
  T.ginkgo = { t: trunk(5.2, .3, '#77604d', .15, 4), c: canopy(lumps([[0, 8.2, 0, 1.6, 1.9, 1.6], [.7, 6.6, .5, 1.9, 1.4, 1.8], [-.8, 6.2, -.5, 1.9, 1.4, 1.9], [.2, 4.9, .9, 1.7, 1, 1.5], [-.2, 4.8, -1, 1.6, 1, 1.5]], 5), 340, 1.15, '#dc941c', '#fff07c'), r: .45, leaf: 'ginkgo' };
  const pt = [V(0, -.6, 0), V(.5, 1.6, .1), V(-.35, 3.2, .3), V(.7, 4.9, -.1), V(.2, 6.3, .2)]; T.pine = { t: merge([tube(pt, .3, '#8a5a44', 14, 8, t => 1.4 - 1.05 * t), tube([V(.3, 2.3, .1), V(1.4, 3.1, .5), V(2.5, 3.3, .7)], .13, '#8a5a44', 6, 6, t => 1.1 - .7 * t), tube([V(-.2, 3.4, .3), V(-1.4, 4.2, -.3), V(-2.3, 4.4, -.5)], .12, '#8a5a44', 6, 6, t => 1.1 - .7 * t), tube([V(.5, 4.6, 0), V(1.2, 5.2, -.9), V(1.7, 5.4, -1.5)], .1, '#8a5a44', 6, 6, t => 1.1 - .7 * t)]), c: canopy(lumps([[.2, 6.7, .2, 1.6, .5, 1.5], [2.4, 3.8, .7, 1.45, .4, 1.25], [-2.2, 4.9, -.5, 1.5, .42, 1.3], [1.7, 5.8, -1.5, 1.2, .36, 1.1], [-.5, 5.6, 1.2, 1.2, .36, 1]], 5, .42), 230, .95, '#2f7250', '#c0e488'), r: .45, leaf: 'pine' };
  { const cu = [], lv = []; for (let i = 0; i < 6; i++) { const a = i * 1.05, r = .35 + (i % 3) * .28, h = rr(8, 11.5), x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a) * rr(.8, 2), dz = Math.sin(a) * rr(.8, 2); cu.push(paint(tube([V(x, -.3, z), V(x + dx * .12, h * .4, z + dz * .12), V(x + dx * .5, h * .78, z + dz * .5), V(x + dx * 1.2, h, z + dz * 1.2)], .085, '#7fa648', 14, 6, t => 1.1 - .7 * t), '#6f9a40', (c, X, Y) => { c.lerp(col('#b9cf6e'), clamp(Y / 11)); const n = Math.abs((Y / .62) % 1 - .5); if (n > .42) c.lerp(col('#e6e8b8'), .7); })); for (let k = 0; k < 4; k++) { const t = .5 + k * .15; lv.push([x + dx * t * t * 1.2, h * t + .3, z + dz * t * t * 1.2, 1.15 - k * .14, .75, 1.1 - k * .14]); } } T.bamboo = { t: merge(cu), c: canopy(lv, 150, 1.3, '#4f8a34', '#cfe07a', true), r: .7, leaf: 'bamboo', culm: true }; }
  { const hang = [], pos = V(); for (let i = 0; i < 70; i++) { const a = i * 2.4, r = Math.sqrt(i / 70) * 3.1, g = new THREE.PlaneGeometry(1.15, 1.9); g.translate(0, -.95, 0); hang.push(place(paint(g, i % 3 ? '#cdb2f4' : '#f2e2ff', (c, X, Y) => c.lerp(col('#fff'), clamp(-Y * .28))), Math.cos(a) * r, 3.9 - r * r * .07 + (i % 4) * .08, Math.sin(a) * r, 0, a * 1.7)); } T.wisteria = { t: merge([tube([V(0, -.5, 0), V(.4, 1.2, .2), V(-.2, 2.6, -.1), V(.1, 3.9, 0)], .32, '#7a6252', 12, 8, t => 1.4 - .5 * t), ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.26; return tube([V(0, 3.1, 0), V(Math.cos(a) * 1.3, 4, Math.sin(a) * 1.3), V(Math.cos(a) * 2.7, 3.8, Math.sin(a) * 2.7)], .12, '#7a6252', 6, 6, t => 1.1 - .6 * t); })]), c: canopy(lumps([[0, 4.2, 0, 2.9, .6, 2.9]], 8, .4), 130, 1.1, '#6f944a', '#d8e08a'), c2: merge(hang), leaf2: 'wist', r: .45 }; }
  const cb = [], cp = [0, 6, 0, 2.6, 6.4, 2.6]; for (let i = 0; i < 11; i++) { const w = (2.55 - i * .21) * (i % 2 ? .86 : 1.05); cb.push([Math.cos(i * 2.4) * .22, 2 + i * .98, Math.sin(i * 2.4) * .22, w, .62, w, cp]); } T.cedar = { t: trunk(11, .32, '#5d4134', .1, 0), c: canopy(cb, 270, 1.5, '#24603f', '#86bb60', true), r: .5, needle: true };
  T.blossom = { t: trunk(3, .24, '#604638'), c: canopy(lumps([[0, 4.6, 0, 1.9, 1.3, 1.9], [1.75, 3.9, .7, 1.45, .95, 1.4], [-1.65, 4, -.5, 1.5, 1, 1.45], [.2, 3.9, -1.7, 1.3, .85, 1.25], [-.4, 3.7, 1.6, 1.2, .8, 1.2]], 6), 340, 1.05, '#f5a3c4', '#fff7fa'), r: .4, leaf: 'sakura' };
  T.bush = { c: canopy(lumps([[0, .5, 0, 1, .72, 1], [.75, .38, .3, .7, .5, .7], [-.5, .35, -.55, .65, .45, .65]], 5), 110, .62, '#3f7a30', '#b8de54') };
  T.hydrangea = { c: canopy(lumps([[0, .52, 0, 1, .72, 1], [.65, .42, .45, .72, .52, .7], [-.6, .36, .1, .62, .46, .62]], 6, .4), 120, .56, '#5f74dc', '#ecd6ff'), leaf: 'hydra' };
  T.azalea = { c: canopy(lumps([[0, .48, 0, 1.1, .64, 1], [-.65, .38, .45, .72, .5, .7], [.6, .34, -.5, .62, .42, .62]], 5), 120, .56, '#d65592', '#ffcfe0'), leaf: 'sakura' };
  { const F = []; for (let i = 0; i < 11; i++) { const L = rr(.95, 1.4) * (i > 7 ? .7 : 1), g = new THREE.PlaneGeometry(L * .62, L, 2, 6), p = g.attributes.position, u = g.attributes.uv, up = i > 7 ? 1.05 : .72; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / L + .5, x = p.getX(k); u.setXY(k, (2.02 + u.getX(k) * .96) / 4, (.02 + u.getY(k) * .96) / 2); p.setXYZ(k, x, t * L * up - t * t * L * .52 - Math.abs(x) * .22, t * L * .82); } g.computeVertexNormals(); const N = g.attributes.normal; for (let k = 0; k < N.count; k++) { const v = V(N.getX(k), Math.abs(N.getY(k)) + .8, N.getZ(k)).normalize(); N.setXYZ(k, v.x, v.y, v.z); } g.rotateY(i * 2.39996 + R() * .4); F.push(paint(g, '#c9dcae', (c, x, y, z) => c.lerp(col('#fffbe0'), clamp(hyp(x, z) * .9)))); } T.fern = { c: merge(F), plain: 'plant', mat: fernMat }; }
  T.rock = { t: rockGeo(1), rock: true, r: .8 }; T.rock2 = { t: rockGeo(4, '#9a8f8a', .95), rock: true, r: .75 };
  { const Q = []; for (let i = 0; i < 20; i++) { const h = rr(1.1, 2.3), w = rr(.014, .026), c = rr(.05, .34), g = new THREE.PlaneGeometry(1, h, 1, 4), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / h + .5; p.setXYZ(k, p.getX(k) * 2 * w * (1 - t * t * .92), h * t * (1 - c * t * .3), c * t * t * h * .8); } g.computeVertexNormals(); g.rotateY(R() * TAU); const a = i * 2.4, r = Math.sqrt(i / 20) * .5; g.translate(Math.cos(a) * r, 0, Math.sin(a) * r); Q.push(paint(g, '#466b33', (k, x, y) => k.lerp(col(i % 4 ? '#93a852' : '#c9b873'), clamp(y / 1.9)))); } for (let i = 0; i < 4; i++) { const h = rr(1.5, 2.2), a = i * 1.9, x = Math.cos(a) * .3, z = Math.sin(a) * .3; Q.push(place(cyl(.007, .011, h, 5, '#7c9147'), x, h / 2, z), place(tube([V(0, 0, 0), V(0, .13, 0), V(0, .26, 0)], .032, '#7a4a2c', 5, 7, t => t < .05 || t > .95 ? .3 : 1), x, h - .02, z), place(cyl(.002, .006, .16, 4, '#b99a62'), x, h + .3, z)); } T.reed = { c: merge(Q), plain: 'plant' }; }
  T.crag = { t: cragGeo(1), rock: true, r: .8, cliff: true }; T.crag2 = { t: cragGeo(2), rock: true, r: .8, cliff: true }; T.crag3 = { t: cragGeo(3), rock: true, r: .8, cliff: true }; oldTrees();
}
// The big round-headed trees again, as old trees grow: crowns of piled clumps that reach low on one side, thick spreading limbs, no two outlines alike
function limbs(h, r, c, L, seedLean = .25) {
  const top = V(rr(-seedLean, seedLean), h, rr(-seedLean, seedLean)), l = [tube([V(0, -.7, 0), V(rr(-.12, .12), h * .3, rr(-.12, .12)), V(top.x * .6, h * .68, top.z * .6), top], r, c, 12, 9, t => 1.45 - 1.12 * t + (t < .16 ? (.16 - t) ** 2 * 46 : 0))];
  for (const [y0, x, y, z, w] of L) { const b = V(top.x * y0 / h * .7, y0, top.z * y0 / h * .7); l.push(tube([b, V(b.x + x * .30, y0 + (y - y0) * .22, b.z + z * .30), V(b.x + x * .68, y0 + (y - y0) * .62, b.z + z * .68), V(x, y, z)], r * w, c, 9, 6, t => 1.15 - .95 * t)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + rr(-.3, .3), k = rr(.8, 1.25); l.push(tube([V(0, .30, 0), V(Math.cos(a) * r * 1.6 * k, .06, Math.sin(a) * r * 1.6 * k), V(Math.cos(a) * r * 3.2 * k, -.3, Math.sin(a) * r * 3.2 * k)], r * .42, c, 5, 5, t => 1.1 - .7 * t)); }
  return merge(l);
}
// The great tree in the Long Field: far wider than it is tall, on limbs as thick as other trees
export function greatTree() {
  return own(909, () => { const t = limbs(9.4, 1.02, '#64483a', [[3.0, 8.2, 8.0, -1.4, .44], [3.5, -7.8, 8.8, 2.3, .46], [4.2, -2.2, 9.4, -7.6, .42], [4.7, 2.6, 9.6, 7.2, .42], [5.8, 5.4, 11.8, 4.6, .34], [6.2, -5.0, 12.2, -4.0, .34], [6.8, 3.6, 13.2, -4.4, .30], [7.2, -3.2, 13.4, 4.6, .30], [2.5, -10.6, 6.0, -2.6, .24]]);
    const c = canopy(lumps([[0, 14.6, 0, 5.6, 3.0, 5.4], [5.4, 13.0, 3.6, 4.6, 2.5, 4.2], [-5.0, 13.4, -3.4, 4.8, 2.6, 4.4], [3.6, 13.8, -4.6, 4.4, 2.4, 4.2], [-3.4, 13.8, 4.8, 4.4, 2.4, 4.2], [8.8, 9.6, -1.4, 4.2, 2.1, 3.8], [-8.6, 10.4, 2.4, 4.3, 2.2, 3.9], [-2.4, 10.8, -8.4, 4.1, 2.1, 3.9], [2.8, 11.0, 8.0, 4.1, 2.1, 3.9], [8.6, 10.8, 5.8, 3.4, 1.8, 3.2], [-7.6, 11.0, -6.6, 3.5, 1.8, 3.3], [7.0, 11.2, -6.6, 3.3, 1.7, 3.1], [-6.4, 10.8, 7.8, 3.3, 1.7, 3.1], [-11.6, 7.0, -2.8, 2.3, 1.3, 2.1], [11.6, 7.6, 1.4, 2.0, 1.1, 1.9]], 6, .54), 3000, 1.75, '#2f6a2c', '#cfe262'); return [mesh(t, barkMat), mesh(c, leafOf())]; });
}
function oldTrees() {
  const T = arch, O = ['#336c2b', '#cfe05c'], E = ['#276a44', '#a9d765'];
  own(501, () => { T.oak = { ...T.oak, t: limbs(4.4, .38, '#6a4b38', [[1.9, 2.3, 4.3, .5, .46], [2.3, -2.2, 4.7, -.8, .5], [2.6, .5, 4.4, 2.2, .4], [2.9, -.4, 4.8, -2.2, .4]]), c: canopy(lumps([[.1, 6.5, 0, 2.9, 2.1, 2.8], [2.5, 4.7, .6, 2.0, 1.4, 1.9], [-2.4, 5.0, -.9, 2.1, 1.5, 2.0], [.5, 4.5, 2.3, 1.9, 1.25, 1.7], [-.5, 4.9, -2.3, 1.9, 1.3, 1.8], [-2.3, 3.5, 1.5, 1.35, .85, 1.3], [1.9, 3.5, -1.7, 1.3, .8, 1.25]], 6), 400, 1.42, ...O) }; });
  own(502, () => { T.oak2 = { t: limbs(3.7, .46, '#64483a', [[1.5, 3.2, 3.6, -.4, .5], [1.8, -3.0, 4.0, .9, .52], [2.0, -.7, 3.8, -2.7, .42], [2.2, .9, 4.1, 2.6, .42]], .4), c: canopy(lumps([[-.4, 5.9, .1, 2.7, 1.7, 2.5], [1.9, 5.3, -.7, 2.1, 1.4, 1.9], [3.5, 3.9, -.3, 1.8, 1.05, 1.6], [-3.2, 4.4, 1.0, 1.9, 1.2, 1.7], [-1.0, 4.0, -2.9, 1.8, 1.05, 1.6], [1.0, 4.3, 2.8, 1.8, 1.1, 1.6], [-2.4, 3.1, -1.4, 1.2, .72, 1.1], [2.6, 3.0, 1.7, 1.15, .7, 1.1]], 6), 410, 1.42, ...O), r: .55 }; });
  own(503, () => { T.elm = { ...T.elm, t: limbs(6.2, .34, '#75594a', [[2.7, 1.8, 4.9, .7, .42], [3.3, -1.9, 5.6, -.5, .44], [4.1, .2, 6.2, -1.8, .4]]), c: canopy(lumps([[0, 8.9, 0, 2.0, 1.9, 2.0], [1.4, 7.3, .7, 2.0, 1.5, 1.8], [-1.5, 7.0, -.6, 2.0, 1.5, 1.9], [.2, 6.1, -1.7, 1.8, 1.2, 1.6], [1.9, 5.1, .9, 1.6, 1.0, 1.4], [-1.8, 4.9, .9, 1.6, 1.0, 1.5], [.1, 4.4, 1.8, 1.3, .8, 1.2]], 6), 400, 1.38, ...E) }; });
  own(504, () => { T.elm2 = { t: limbs(5.6, .36, '#70564a', [[2.2, 2.2, 4.2, -.6, .44], [2.9, -1.7, 5.2, 1.0, .44], [3.6, .6, 5.9, 1.7, .4]], .5), c: canopy(lumps([[-.6, 7.9, .2, 2.1, 1.6, 2.0], [1.2, 7.2, -.6, 1.9, 1.4, 1.8], [2.6, 5.2, -.7, 1.8, 1.15, 1.6], [-2.0, 6.0, 1.0, 1.8, 1.2, 1.7], [.6, 5.6, 2.0, 1.7, 1.1, 1.5], [-.4, 5.3, -2.0, 1.7, 1.1, 1.5], [-2.0, 4.1, -.9, 1.3, .8, 1.2], [1.5, 3.8, 1.2, 1.2, .72, 1.1]], 6), 400, 1.38, ...E), r: .48 }; });
  own(505, () => { T.blossom = { ...T.blossom, t: limbs(3.1, .27, '#5a4136', [[1.3, 2.2, 3.5, .6, .5], [1.5, -2.1, 3.7, -.6, .5], [1.9, .3, 3.6, -2.0, .42], [2.0, -.5, 3.4, 1.9, .42]], .35), c: canopy(lumps([[0, 4.9, 0, 2.1, 1.35, 2.0], [2.2, 3.9, .7, 1.7, .95, 1.5], [-2.1, 4.1, -.6, 1.8, 1.05, 1.6], [.2, 3.9, -2.1, 1.6, .9, 1.4], [-.5, 3.7, 2.0, 1.5, .85, 1.4], [2.7, 3.0, -.7, 1.0, .55, .9], [-2.4, 2.9, .9, 1.05, .58, .95]], 6), 380, 1.12, '#ef8fb8', '#fff4f8') }; });
  own(506, () => { T.maple = { ...T.maple, t: limbs(3.3, .28, '#5a4036', [[1.4, 2.0, 3.6, .4, .46], [1.8, -1.8, 3.8, 1.0, .46], [2.0, .1, 3.9, -1.9, .4]]), c: canopy(lumps([[0, 5.0, 0, 2.2, 1.35, 2.1], [2.0, 4.0, .4, 1.7, .95, 1.5], [-1.8, 4.2, 1.0, 1.7, .95, 1.5], [.1, 4.1, -1.9, 1.6, .9, 1.4], [-1.7, 3.2, -1.0, 1.1, .6, 1.0], [1.3, 3.0, 1.5, 1.05, .58, 1.0]], 6), 320, 1.2, '#6d9428', '#f8e862') }; });
  own(507, () => { T.momiji = { ...T.momiji, t: limbs(3.4, .27, '#55392f', [[1.3, 2.4, 3.5, .5, .48], [1.6, -2.1, 3.8, 1.0, .48], [2.0, .2, 3.4, -2.0, .4]], .5), c: canopy(lumps([[0, 5.1, 0, 2.2, 1.1, 2.1], [2.4, 3.9, .5, 1.8, .72, 1.5], [-2.0, 4.2, 1.1, 1.8, .75, 1.6], [.2, 3.7, -2.1, 1.7, .68, 1.5], [3.0, 3.0, -.4, 1.05, .42, .95], [-2.6, 3.1, -.4, 1.1, .45, 1.0]], 6), 350, 1.18, '#ae2620', '#ffab4c') }; });
  own(508, () => { const cb = [], cp = [0, 6.2, 0, 2.7, 6.8, 2.7]; for (let i = 0; i < 12; i++) { const w = (2.9 - i * .225) * (i % 2 ? .80 : 1.08), a = i * 2.4; cb.push([Math.cos(a) * .34, 1.5 + i * 1.0, Math.sin(a) * .34, w, .58, w * .94, cp]); } T.cedar = { ...T.cedar, c: canopy(cb, 300, 1.6, '#1f5a40', '#8cc265', true) }; });
}
export const partsOf = a => [[a.t, a.cliff ? cragMat : a.rock ? rockMat : a.culm ? culmMat : barkMat], [a.c, a.plain ? a.mat || plantMat : a.needle ? needleMat : leafOf(a.leaf)], [a.c2, a.c2 && leafOf(a.leaf2)]];
// Middle distance: a third of the leaf cards, each drawn larger
const thin = g => { const n = g.attributes.position.count / 6, out = new THREE.BufferGeometry(), K = 1.6, A = g.attributes, C = A.aC, take = (k, w, f) => { const r = []; for (let i = 0; i < n; i += 3) for (let j = 0; j < 6; j++) f(r, i * 6 + j); out.setAttribute(k, new THREE.Float32BufferAttribute(r, w)); };
  take('position', 3, (r, i) => { for (let q = 0; q < 3; q++) { const o = C.array[i * 4 + q]; r.push(A.position.array[i * 3 + q] + o - o * K); } }); take('aC', 4, (r, i) => r.push(C.array[i * 4] * K, C.array[i * 4 + 1] * K, C.array[i * 4 + 2] * K, C.array[i * 4 + 3])); for (const [k, w] of [['normal', 3], ['uv', 2], ['color', 3]]) take(k, w, (r, i) => { for (let q = 0; q < w; q++) r.push(A[k].array[i * w + q]); }); return out; };
// Far away every plant is one small painting of itself: colour and surface direction, seen level, from above and from high above
const ELEV = [0, .56, 1.13], CELL = 256;
function paintFar(r, a) {
  const parts = partsOf(a).filter(p => p[0]), bb = new THREE.Box3(); for (const [g] of parts) { g.computeBoundingBox(); bb.union(g.boundingBox); } bb.min.y = Math.max(bb.min.y, -.1); const cy = (bb.min.y + bb.max.y) / 2, half = Math.max(bb.max.y - bb.min.y, (bb.max.x - bb.min.x) * 1.02, (bb.max.z - bb.min.z) * 1.02) / 2 * 1.07;
  const mean = V(), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 400); let mc = 0;
  const bareMat = leafy => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, tM: twigs(), uLeafy: { value: leafy } }, vertexShader: `attribute vec3 color; varying vec3 vT; uniform float uTime; ${FACEFN} void main(){ vT=vec3(0.,0.,-1.); vec3 p=position; float c2=dot(aC.xyz,aC.xyz),q1=fract(aC.w*531.7); if(c2>1e-8){ p=position+aC.xyz; if(fract(aC.w*1913.3)<.10){ vec3 off=(leafFace(position,uv,mat4(1.),cameraPosition,0.,.9)-p)*(1.15+.75*q1),d=cameraPosition-p; d.y*=.75; d=normalize(d); vec3 r=normalize(cross(vec3(0.,1.,.0001),d)),u=cross(d,r); vec2 D=vec2(dot(normal,r),dot(normal,u))+vec2(.0,.12),o=vec2(dot(off,r),dot(off,u))/(sqrt(c2)*.7071*(1.15+.75*q1)); D/=max(length(D),.05); vT=vec3(vec2(o.x*D.y-o.y*D.x,dot(o,D))*.5+.5,1.); p+=off; } } else vT=vec3(color); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D tM; varying vec3 vT; uniform float uLeafy; void main(){ vec3 c; if(uLeafy>.5){ vec2 q=vT.xy; if(vT.z<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.||texture2D(tM,q).r<.30) discard; c=mix(vec3(.072,.062,.062),vec3(.140,.122,.120),q.y); } else { float l=dot(vT,vec3(.3,.56,.14)); c=l*vec3(1.15,1.06,1.0); } gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),1.); }` });
  const mk = mode => mode === 2 ? parts.map(([g, m]) => { return new THREE.Mesh(g, bareMat(m.userData.def.uniforms?.uLT ? 1 : 0)); }) : parts.map(([g, m], i) => { const leaf = !!m.userData.def.uniforms?.uLT, tx = m.map; return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, tM: { value: tx } }, vertexShader: `attribute vec3 color; varying vec2 vU;varying vec3 vC,vN; uniform float uTime; ${leaf ? FACEFN : ''} void main(){ vU=uv;vC=color; vN=(viewMatrix*vec4(normal,0.)).xyz; vec3 p=position; ${leaf ? 'p=leafFace(position,uv,mat4(1.),cameraPosition,0.,.9);' : ''} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D tM; varying vec2 vU;varying vec3 vC,vN; void main(){ vec4 t=${tx ? 'texture2D(tM,vU)' : 'vec4(1.)'}; if(t.a<.42) discard; ${mode ? `vec3 n=normalize(vN); ${leaf ? '' : 'if(n.z<0.) n=-n;'} gl_FragColor=vec4(n*.5+.5,${leaf ? '1.' : '.5'});` : 'gl_FragColor=vec4(sqrt(clamp(t.rgb*vC,0.,1.)),1.);'} }` })); });
  { const c = (parts.find(p => p[0].attributes.aC) || parts[0])[0].attributes.color; for (let i = 0; i < c.count; i += 6) { mean.x += c.getX(i); mean.y += c.getY(i); mean.z += c.getZ(i); mc++; } mean.multiplyScalar(1 / mc); } const LT = a.leaf ? LUM[a.leaf] : a.c ? .22 : 1;
  const old = r.getRenderTarget(), oc = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha(), ac = r.autoClear, tm = r.outputColorSpace, out = []; r.autoClear = false;
  for (const mode of a.rock || a.plain ? [0, 1] : [0, 1, 2]) { const rt = new THREE.WebGLRenderTarget(CELL * 3, CELL, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 2; const l = mk(mode); for (const m of l) { m.frustumCulled = false; sc.add(m); } r.setRenderTarget(rt); mode === 2 ? r.setClearColor(new THREE.Color(.55, .52, .5), 0) : mode ? r.setClearColor(new THREE.Color(.5, .7, .8), 0) : r.setClearColor(new THREE.Color(Math.sqrt(mean.x * LT), Math.sqrt(mean.y * LT), Math.sqrt(mean.z * LT)), 0); r.clear();
    ELEV.forEach((e, i) => { cam.position.set(0, cy + Math.sin(e) * 120, Math.cos(e) * 120); cam.lookAt(0, cy, 0); cam.updateMatrixWorld(); r.setViewport(i * CELL, 0, CELL, CELL); rt.viewport.set(i * CELL, 0, CELL, CELL); r.setRenderTarget(rt); r.render(sc, cam); }); rt.viewport.set(0, 0, CELL * 3, CELL); for (const m of l) { sc.remove(m); m.material.dispose(); } out.push(rt.texture); }
  r.setRenderTarget(old); r.setClearColor(oc, oa); r.autoClear = ac; r.outputColorSpace = tm; return { map: out, cy, half };
}
const farMat = (F, a, lod) => toon({ key: 'impostor', imp: true, lod, rim: 0, back: .3, side: THREE.DoubleSide, uniforms: { tA: { value: F.map[0] }, tN: { value: F.map[1] }, tB: { value: F.map[2] || F.map[0] }, uHasB: { value: F.map[2] ? 1 : 0 }, uB: { value: new THREE.Vector2(F.cy, F.half) }, uLT: a.leaf || a.c && !a.plain ? leafTint(a.leaf || (a.needle ? 'needles' : 'leaves')) : leafTint('none'), uLN: { value: 1 / LUM[a.leaf || (a.needle ? 'needles' : 'leaves')] }, uLU: { value: GLOW[a.leaf] ?? .1 } }, post: 'outgoingLight+=diffuseColor.rgb*(uAmb*.45+uSunCol*.4)*uLU;',
  vhead: TREE_BEND + 'uniform float uHasB;attribute vec4 iP;attribute vec3 iC;uniform vec2 uB,uLod;varying vec3 vQ,vI;varying vec2 vBr;', vert: `{ vBr=vec2(dead(iP.xz,.5,3.2,.5,2.8),flow(iP.xz)); float s=abs(iP.w); vec3 c=iP.xyz+vec3(0.,uB.x*s,0.),d=cameraPosition-c; vLd=distance(iP.xyz,uFloraLock.w == 0. ? cameraPosition : uFloraLock.xyz); float e=asin(clamp(d.y/max(length(d),.01),0.,1.)); d.y=max(d.y,0.); d=normalize(d); vec3 r=normalize(cross(vec3(0.,1.,.0001),d)),u=cross(d,r); vQ=vec3(position.x*sign(iP.w)*.5+.5,position.y*.5+.5,clamp(e/.565,0.,1.999)); vI=iC; float sw=sin(uTime*1.1+iP.x*.21+iP.z*.17)*.012*uWind*vQ.y*uHasB;
    // The far batch contains every plant. Hide precisely the ones drawn in 3D.
    bool hidden = vLd < uLod.x - (uFloraLock.w == 0. ? 3.5 : max(0.,uFloraLock.w));
    transformed=hidden?vec3(0.,-900.,0.):c+(r*(position.x+sw)+u*position.y)*uB.y*s;
    if (!hidden && uHasB>0. && uPush.w>0.) transformed.xz+=treeBend(iP.xz,transformed.y-iP.y);
  }`,
  fhead: 'uniform sampler2D tA,tN,tB;uniform vec4 uLT;uniform float uLN,uLU,uHasB;varying vec3 vQ,vI;varying vec2 vBr; vec4 gN;', frag: `{ float i=floor(vQ.z),t=fract(vQ.z),x=clamp(vQ.x,.012,.988); vec2 p=vec2((i+x)/3.,vQ.y),q=vec2((i+1.+x)/3.,vQ.y); vec4 a=mix(texture2D(tA,p),texture2D(tA,q),t); gN=mix(texture2D(tN,p),texture2D(tN,q),t); float br=0.; if(vBr.x>.001&&uHasB>.5){ float n=vn(vQ.xy*vec2(26.,22.)+vI.xy*90.); br=step(n,vBr.x*1.02); if(br>.5){ a=mix(texture2D(tB,p),texture2D(tB,q),t); a.a*=1.05; gN.a=0.; gN.xyz=mix(gN.xyz,vec3(.5,.7,.8),.4); } } if(a.a<mix(.42,.26,smoothstep(90.,320.,vLd))) discard; diffuseColor.rgb=a.rgb*a.rgb*vI; float lf=smoothstep(.55,.95,gN.a/max(a.a,.01)); diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.70,.84,.98),vec3(1.20,1.13,.90),smoothstep(.18,.92,vQ.y)),lf*.85); float lm=uLT.w*(1.-wave(vWP.xz))*lf,ll=dot(diffuseColor.rgb,vec3(.3,.55,.15))*uLN; diffuseColor.rgb=mix(diffuseColor.rgb,uLT.rgb*min(ll,1.9),lm)+vec3(1.,.7,.3)*wedge(vWP.xz)*.5*lf; if(uBlK.x>0.){ if(br<.5) diffuseColor.rgb=ashen(diffuseColor.rgb,vBr.x); diffuseColor.rgb*=1.+vBr.y*.6; } }`,
  fnormal: '{ vec3 d=normalize(vViewPosition),r=normalize(cross((viewMatrix*vec4(0.,1.,0.,0.)).xyz,d)),u=cross(d,r),n=gN.xyz*2.-1.; normal=normalize(r*n.x+u*n.y+d*max(n.z,.05)); }' });
// Outer leaves first, in shuffled order: what they hide is then skipped, and the first half alone still makes a whole crown (for its shadow)
const OC = new WeakMap(), ordered = g => { if (OC.has(g)) return OC.get(g); const A = g.attributes, n = A.position.count / 6, c = []; g.computeBoundingBox(); const m = g.boundingBox.getCenter(V()), h = g.boundingBox.getSize(V()).multiplyScalar(.5); for (let i = 0; i < n; i++) { const j = i * 6, P = A.position.array, C = A.aC.array, d = Math.hypot((P[j * 3] + C[j * 4] - m.x) / h.x, (P[j * 3 + 1] + C[j * 4 + 1] - m.y) / h.y, (P[j * 3 + 2] + C[j * 4 + 2] - m.z) / h.z), q = Math.sin(i * 12.9898) * 43758.5453; c.push([(q - Math.floor(q)) * .7 - d, i]); } c.sort((a, b) => a[0] - b[0]); const o = new THREE.BufferGeometry(); for (const k in A) { const w = A[k].itemSize, S = A[k].array, D = new Float32Array(S.length); c.forEach(([, i], t) => D.set(S.subarray(i * 6 * w, (i + 1) * 6 * w), t * 6 * w)); o.setAttribute(k, new THREE.BufferAttribute(D, w)); } OC.set(g, o); return o; };
// Leaf shadows only need to know where the leaf is: a small, plainly filtered copy of each texture is plenty
const SM = new Map(), shadeMap = t => { if (!SM.has(t)) { const s = t.image, c = document.createElement('canvas'), k = Math.max(1, s.width / 128); c.width = s.width / k; c.height = s.height / k; c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); const q = new THREE.CanvasTexture(c); q.minFilter = THREE.LinearMipmapNearestFilter; q.wrapS = t.wrapS; q.wrapT = t.wrapT; SM.set(t, q); SM.set(q, q); } return SM.get(t); };
// Spots where a wall or a stone shrine stands
const BUILT = [[-140.9, -275.5], [212.7, -256.7], [-148.9, -264.9], [-187.5, -291.7], [-182.6, -292.4], [236.3, -166.7], [155.3, -230.5], [155.5, -195.8], [-141.2, -161.8], [-144.9, -264.6], [-137.2, -279.9], [151.9, -262.1], [149.1, -257.8], [201.9, -205.9]];
// The way Juniper went in the storm. Osk has to be seen following it, so no branches hang across it
export const SCENT = [[-73, -240], [-66, -228], [-78, -222], [-92, -218], [-97, -206], [-86, -196], [-72, -200], [-60, -204], [-50, -197], [-45, -191]];
export class Flora {
  constructor(scene, phys, terrain, r) {
    this.scene = scene; this.r = r; this.near = new Map(); this.phys = phys; this.items = {}; this.terrain = terrain;
    const pathD = (x, z) => { let d = 1e9; for (const k in PATHS) d = Math.min(d, polyDist(x, z, PATHS[k]).d); return d; };
    const D = (k, x, z) => hyp(x - PLACES[k][0], z - PLACES[k][1]);
    const farm = (x, z) => FARMS.some(f => hyp(f[0] - x, f[1] - z) < 11); const free = (x, z, r = 1) => !farm(x, z) && pathD(x, z) > 3.2 + r && D('house', x, z) > 17 + r && D('hollow', x, z) > 27 && D('ember', x, z) > 13 && D('head', x, z) > 23 && D('landing', x, z) > 7 && D('gate', x, z) > 10 && D('bridge', x, z) > 24 && polyDist(x, z, STREAM).d > 4 + r && D('terrace', x, z) > 52 && heightAt(x, z) > 1.8;
    // Forest and hills
    for (let i = 0; i < 9000; i++) {
      const x = rr(-308, 308), z = rr(-330, 112), f = terrain.forest(x, z), h = heightAt(x, z); const lone = h > 24 ? .2 : noise(x * .02 + 40, z * .02) > .66 ? .14 : .02; if (h > 21 || Math.abs(x) > 212 || z > 74 || R() > f * .42 + lone || !free(x, z, 1.5) || ['pampas', 'canola', 'nemo', 'cosmos', 'lily', 'lav', 'ginkgo', 'maple'].some(k => inZone(k, x, z) > .05) || polyDist(x, z, PATHS.chute).d < 19) continue; const m = D('pond', x, z); if (m < 72) continue; const mm = polyDist(x, z, PATHS.meadow).d; if (mm < 22 && x > -74) continue;
      if (this.crowd(x, z, f > .5 ? 4.2 : h > 24 ? 5 : 6)) continue; const hill = h > 26 || Math.abs(x) > 225; const q = R(), k = hill ? (q < .56 ? 'cedar' : q < .74 ? 'elm' : q < .85 ? 'blossom' : q < .94 ? 'ginkgo' : 'momiji') : R() < .42 ? 'oak' : R() < .6 ? 'elm' : R() < .6 ? 'maple' : R() < .7 ? 'cedar' : 'blossom'; this.add(k, x, z, rr(.85, 1.45) * (f > .5 ? 1.18 : 1));
    }
    // The hillsides: close-set woods with clearings, in broad drifts of one kind at a time
    for (let i = 0; i < 42000; i++) { const x = rr(-312, 312), z = rr(-330, 116), h = heightAt(x, z); if (h < 21 && Math.abs(x) < 212 && z < 74) continue; if (h < 2) continue; const cover = noise(x * .016 + 11, z * .016 + 5) * .7 + noise(x * .05, z * .05 + 8) * .3; if (cover < .33 || this.crowd(x, z, rr(2.3, 3.9)) || !free(x, z, 3) || polyDist(x, z, PATHS.chute).d < 19) continue; const p = noise(x * .013 + 70, z * .013 + 31) + (R() - .5) * .2, dep = Math.max(Math.abs(x) - 212, z - 74); this.hush = h < 21 && dep < 62 * noise(x * .021 + 80, z * .021 + 17) - 8 + 16 * noise(x * .13 + 9, z * .13); /* the wood's lower edge wanders in and out */ this.add(p < .43 || R() < .16 ? 'cedar' : p < .57 ? 'elm' : p < .69 ? 'oak' : p < .75 ? 'blossom' : p < .84 ? 'maple' : R() < .5 ? 'ginkgo' : 'momiji', x, z, rr(.85, 1.3) * (R() < .2 ? 1.4 : 1)); this.hush = false; }
    // Groves of a single colour, a bamboo tunnel over the slide, cherry rows along the race path, wind-bent pines
    const grove = (kind, zone, n, gap, s0, s1) => { for (let i = 0; i < n; i++) { const x = rr(-160, -40), z = rr(-200, -130); if (inZone(zone, x, z) < .35 || pathD(x, z) < 3.6 || D('hollow', x, z) < 29 || D('pond', x, z) < 66 || heightAt(x, z) < 2 || this.crowd(x, z, gap)) continue; this.add(kind, x, z, rr(s0, s1)); } }; grove('ginkgo', 'ginkgo', 900, 4.4, 1, 1.5); grove('momiji', 'maple', 900, 4.4, 1, 1.5);
    for (let i = 0; i < 1500; i++) { const t = R(), P = PATHS.chute, k = Math.min(P.length - 2, t * (P.length - 1) | 0), f = t * (P.length - 1) - k, x = lerp(P[k][0], P[k + 1][0], f) + rr(-19, 19), z = lerp(P[k][1], P[k + 1][1], f) + rr(-19, 19), d = pathD(x, z); if (d < 5.6 || d > 19 || D('gate', x, z) < 9 || D('hollow', x, z) < 28 || this.crowd(x, z, 2.5)) continue; this.add('bamboo', x, z, rr(.85, 1.25)); }
    for (let i = 0; i < 22; i++) { const t = (i + .5) / 22, P = PATHS.meadow, k = Math.min(P.length - 2, t * (P.length - 1) | 0), f = t * (P.length - 1) - k, dx = P[k + 1][0] - P[k][0], dz = P[k + 1][1] - P[k][1], L = hyp(dx, dz), s = i % 2 ? 1 : -1, o = rr(6, 8.5); this.add('blossom', lerp(P[k][0], P[k + 1][0], f) - dz / L * o * s, lerp(P[k][1], P[k + 1][1], f) + dx / L * o * s, rr(1.05, 1.5)); }
    for (const [x, z, s] of [[192, -342, 1.5], [166, -366, 1.3], [195, -362, 1.1], [68, -128, 1.4], [-22, -106, 1.5], [72, -166, 1.2], [-34, -126, 1.1], [118, -240, 1.4], [70, -276, 1.5], [128, -318, 1.2], [-96, -262, 1.2], [-64, -266, 1.5], [34, -214, 1.2], [-6, -202, 1.4]]) this.add('pine', x, z, s);
    for (const [x, z, s] of [[-58, -152, 1.5], [54, -104, 1.6], [-24, -204, 1.3], [160, -332, 1.4], [-3, -34, 1.5]]) this.add('wisteria', x, z, s);
    for (let i = 0; i < 26; i++) { const t = .15 + i / 26 * .8, P = PATHS.shore, k = Math.min(P.length - 2, t * (P.length - 1) | 0), f = t * (P.length - 1) - k, dx = P[k + 1][0] - P[k][0], dz = P[k + 1][1] - P[k][1], L = hyp(dx, dz), s = i % 2 ? 1 : -1, x = lerp(P[k][0], P[k + 1][0], f) - dz / L * 5 * s, z = lerp(P[k][1], P[k + 1][1], f) + dx / L * 5 * s; if (heightAt(x, z) > 1.6 && polyDist(x, z, RIVER).d > 12 && !this.crowd(x, z, 4)) this.add(i % 3 ? 'blossom' : 'momiji', x, z, rr(1, 1.4)); }
    // Undergrowth
    for (let i = 0; i < 4200; i++) { const x = rr(-250, 215), z = rr(-318, 60), f = terrain.forest(x, z); if (!free(x, z, .2) || heightAt(x, z) > 40 || ['pampas', 'canola', 'nemo', 'cosmos', 'lily', 'lav'].some(k => inZone(k, x, z) > .3)) continue; const q = R(), dr = noise(x * .045 + 60, z * .045 + 20), hu = noise(x * .02 + 9, z * .02 + 44); if (f > .3 && q < .55) this.add('fern', x, z, rr(.7, 1.6)); else if (q < .72) { if (f < .3 && dr < .5) continue; this.add(R() < .3 ? 'bush' : hu < .5 ? 'azalea' : 'hydrangea', x, z, rr(.6, 1.7)); } else if (q < .82) this.add(R() < .5 ? 'rock' : 'rock2', x, z, rr(.35, 1.3)); }
    for (let i = 0; i < 420; i++) { const a = R() * TAU, r = rr(44, 60), x = 20 + Math.cos(a) * r, z = -150 + Math.sin(a) * r, h = heightAt(x, z); if (h > -.7 && h < .9) this.add('reed', x, z, rr(.8, 1.4), true); }
    // Framing: azaleas around the house and garden, ferns and mossy stones round the hollow
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = rr(14, 21); const x = Math.cos(a) * r, z = Math.sin(a) * r; if (polyDist(x, z, STREAM).d > 4 && pathD(x, z) > 2.5) this.add(R() < .5 ? 'azalea' : 'hydrangea', x, z, rr(.8, 1.4)); }
    for (let i = 0; i < 110; i++) { const a = R() * TAU, r = rr(17, 29), x = -165 + Math.cos(a) * r, z = -132 + Math.sin(a) * r; if (pathD(x, z) > 3.4) this.add(R() < .68 ? 'fern' : R() < .5 ? 'rock' : 'bush', x, z, rr(.6, 1.3)); }
    // Hydrangeas that only flower for the rain, thick round the pond and down the ride path
    for (let i = 0; i < 520; i++) { const a = R() * TAU, r = rr(47, 74), x = 20 + Math.cos(a) * r, z = -150 + Math.sin(a) * r, h = heightAt(x, z); if (h > 1 && h < 22 && pathD(x, z) > 2.6 && D('landing', x, z) > 9 && noise(x * .07 + 9, z * .07) > .42) this.add(R() < .85 ? 'hydrangea' : 'azalea', x, z, rr(.9, 1.9), 'hyd'); }
    for (const [x, z, s] of [[-14, 13, 1.5], [13, 14, 1.3], [-19, 4, 1.2]]) this.add('blossom', x, z, s);
    // Crags: real stone standing out of the headland and the other bare steep faces, big ones first and smaller ones crowding round them
    own(601, () => { const E = .9, [hx, hz] = PLACES.head, go = (tries, most, pick, s0, s1, gap) => { const put = []; for (let i = 0; i < tries && put.length < most; i++) { const [x, z] = pick(), h = heightAt(x, z); if (h < -1.2 || h > 26) continue; const gx = (heightAt(x + E, z) - heightAt(x - E, z)) / (2 * E), gz = (heightAt(x, z + E) - heightAt(x, z - E)) / (2 * E), sl = hyp(gx, gz); if (sl < .95 || pathD(x, z) < 4.6 || D('landing', x, z) < 9 || D('gate', x, z) < 9 || D('house', x, z) < 24 || D('bridge', x, z) < 10 || D('terrace', x, z) < 60 || polyDist(x, z, STREAM).d < 3.4) continue;
        const u = i / tries, s = lerp(s1, s0, Math.pow(u, .55)) * rr(.85, 1.15) * smooth(.75, 1.35, sl); if (s < .5 || put.some(q => hyp(q[0] - x, q[1] - z) < (q[2] + s) * gap)) continue; put.push([x, z, s]); (this.items[['crag', 'crag2', 'crag3'][R() * 3 | 0]] ||= []).push([x, h - s * .62, z, s, Math.atan2(gx, gz) + rr(-.45, .45)]); this.phys.cyl(x, h - s * 2, z, s * .84, s * 2.75, { cam: false }); } return put.length; };
      this.crags = [go(5200, 210, () => { const a = R() * TAU, d = rr(20, 39); return [hx + Math.cos(a) * d, hz + Math.sin(a) * d]; }, .8, 3.0, .56), go(9000, 150, () => [rr(-208, 208), rr(-430, 70)], .8, 2.2, .66)]; });
    { const k = R; R = rng(4418); plantWood(this); R = k; }
    this.bake();
  }
  crowd(x, z, r) { const c = 8, n = Math.ceil(r / c), i = Math.floor(x / c), j = Math.floor(z / c); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const q of this.near.get((i + a) * 4096 + j + b) || []) if (Math.abs(q[0] - x) < r && Math.abs(q[1] - z) < r) return true; return false; }
  add(k, x, z, s, grp) { const was = this.hush; if (/^(cedar|oak|elm|maple|blossom|momiji|ginkgo|pine|bush|azalea|hydrangea)/.test(k)) { const d = polyDist(x, z, SCENT).d; if (d < (k === 'cedar' ? 9.5 : /^(bush|azalea|hyd)/.test(k) ? 2.4 : 7)) this.hush = true; } this.put(k, x, z, s, grp); this.hush = was; }
  put(k, x, z, s, grp) { if ((k === 'oak' || k === 'elm') && Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 > .5) k += '2'; const a = arch[k], y = heightAt(x, z) - (a.rock ? .15 * s : .05); const turn = R() * TAU; if (typeof grp !== 'string' && inWay(x, z)) grp = 'open'; if (BUILT.some(b => hyp(b[0] - x, b[1] - z) < 1)) return; if (!this.hush) (this.items[typeof grp === 'string' ? k + '@' + grp : k] ||= []).push([x, y, z, s, turn]); if (a.r && !this.hush) { const c = this.phys.cyl(x, y - 1, z, a.r * s, a.rock ? 1 + .62 * s : 7, a.rock ? {} : { cam: false }); if (typeof grp === 'string') ((this.cols ||= {})[grp] ||= []).push(c); } if (a.r && !a.rock) { const id = Math.floor(x / 8) * 4096 + Math.floor(z / 8); if (!this.near.has(id)) this.near.set(id, []); this.near.get(id).push([x, z]); } }
  stage(show) { for (const S of this.sets) S.on = !S.grp || show.includes(S.grp); for (const k in this.cols) for (const c of this.cols[k]) c.on = show.includes(k); this.at = null; }
  quality(q) { const [a, b] = { low: [17, 46], med: [36, 82], high: [50, 112] }[q]; for (const S of this.sets) { const k = S.k; S.u[0].value.set(-99, a * k); S.u[1].value.set(a * k, b * k); S.u[2].value.set(b * k, 1e6); } this.shR = 34; this.at = null; }
  bake() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), quad = new THREE.PlaneGeometry(2, 2); this.sets = [];
    for (const key in this.items) { const [kn, grp] = key.split('@'), a = arch[kn], L = this.items[key], n = L.length, S = { grp, on: true, n, P: new Float32Array(n * 3), M: new Float32Array(n * 16), C: new Float32Array(n * 3), k: a.plain ? .62 : a.cliff ? 1.6 : a.rock ? .8 : a.r ? 1 : .72, u: [0, 1, 2].map(() => ({ value: new THREE.Vector2(0, 0) })), lod: [[], []], sh: [0, 0] };
      const iP = new Float32Array(n * 4), iC = new Float32Array(n * 3); L.forEach((it, i) => { m.compose(V(it[0], it[1], it[2]), q.setFromAxisAngle(up, it[4]), V(it[3], it[3] * (1 + Math.sin(it[4] * 7) * .1), it[3])).toArray(S.M, i * 16); S.P.set([it[0], it[1], it[2]], i * 3); const d = .86 + .24 * Math.abs(Math.sin(it[4] * 13)), wm = (a.r && !a.rock ? .13 : .06) * Math.sin(it[4] * 31 + it[0] * .05) + (a.r && !a.rock ? .07 * Math.sin(it[0] * .035 + it[2] * .051) : 0), tn = [d * (1 + wm), d * (1 + wm * .25), d * (1 - wm * .9)]; S.C.set(tn, i * 3); iP.set([it[0], it[1], it[2], it[3] * (it[4] > Math.PI ? 1 : -1)], i * 4); iC.set(tn, i * 3); });
      for (const l of [0, 1]) for (const [g0, mat] of partsOf(a)) { if (!g0) continue; const geo = g0.attributes.aC && !g0.index ? ordered(g0) : g0, g = l && geo.attributes.aC ? thin(geo) : geo, im = new THREE.InstancedMesh(g, toon({ ...mat.userData.def, lod: S.u[l] }), n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.castShadow = !a.plain && (l === 0 || !!a.r); im.receiveShadow = true; im.frustumCulled = false; if (im.castShadow) { const cut = geo.attributes.aC && !l ? Math.ceil(g.attributes.position.count / 12) * 6 : Infinity; let c = 0; im.onBeforeShadow = (r, o, cam, sc, G, dm) => { if (dm.map) dm.map = shadeMap(dm.map); c = im.count; im.count = Math.min(c, S.sh[l]); const lk = geo.attributes.aC ? BARENESS.v : 0, all = Math.min(cut, g.attributes.position.count); g.setDrawRange(0, lk > .01 ? Math.ceil(all * (1 - .88 * lk) / 6) * 6 : cut); }; im.onAfterShadow = () => { im.count = c; g.setDrawRange(0, Infinity); }; } this.scene.add(im); S.lod[l].push(im); }
      const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('normal', quad.attributes.normal); g.setAttribute('uv', quad.attributes.uv); g.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(iC, 3)); g.instanceCount = n; const F = a.far ||= paintFar(this.r, a); S.far = mesh(g, farMat(F, a, S.u[2]), false, false); S.far.frustumCulled = false; this.scene.add(S.far); this.sets.push(S); }
    this.near = null; this.items = null; this.quality('high');
  }
  // Which plants are close enough to be drawn in full; only when the view has moved
  update(dt, camera, anchor, travel = 0) {
    const c = anchor || camera, locked = !!anchor, tracking = locked && travel > 0;
    // w = 0 for gameplay, -1 for a fixed selection, otherwise the half
    // width of the moving blend. The GPU follows every frame while the CPU
    // only refills the padded instance buffers after ~2.45 m of travel.
    U.uFloraLock.value.set(c.x, c.y, c.z, tracking ? 5 * travel : locked ? -1 : 0);
    if (this.at && this.locked === locked && this.tracking === tracking &&
        (locked && !tracking ? this.at.equals(c) : this.at.distanceToSquared(c) < 6)) return;
    (this.at ||= V()).copy(c);
    this.locked = locked;
    this.tracking = tracking;
    const pad = tracking ? 8 : locked ? 0 : 6;
    for (const S of this.sets) {
      S.far.visible = S.on;
      const { x: near, y: far } = S.u[1].value;
      const r0 = (near + pad) ** 2, r1 = Math.max(0, near - pad) ** 2, r2 = (far + pad) ** 2;
      const n = [0, 0], P = S.P, rs = (this.shR * 1.35 + 7) ** 2;
      const hit = []; if (S.on) for (let i = 0; i < S.n; i++) { const x = P[i * 3] - c.x, y = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z, d = x * x + y * y + z * z; if (d < r2) hit.push([d, i]); }
      // Nearest first, so what a tree hides is never painted; those that can reach the shadow map therefore come first too
      hit.sort((p, q) => p[0] - q[0]); S.sh = [0, 0];
      for (const [d, i] of hit) for (let l = d < r0 ? 0 : 1, e = d < r1 ? 0 : 1; l <= e; l++) { const o = n[l]++; if (d < rs) S.sh[l] = n[l]; for (const im of S.lod[l]) { const A = im.instanceMatrix.array, B = im.instanceColor.array; for (let q = 0; q < 16; q++) A[o * 16 + q] = S.M[i * 16 + q]; B[o * 3] = S.C[i * 3]; B[o * 3 + 1] = S.C[i * 3 + 1]; B[o * 3 + 2] = S.C[i * 3 + 2]; } }
      for (const l of [0, 1]) for (const im of S.lod[l]) { im.count = n[l]; im.visible = n[l] > 0; if (n[l]) for (const [t, w] of [[im.instanceMatrix, 16], [im.instanceColor, 3]]) { t.clearUpdateRanges(); t.addUpdateRange(0, n[l] * w); t.needsUpdate = true; } } }
  }
}
// Lotus blossom: opens with .setOpen(0..1)
// Lotus: pointed, cupped petals in four rings, all in one mesh. Each petal swings on its own hinge as the flower opens
// Petals are turned a little on their own axis, so each lies over the next like roof tiles instead of cutting through it
const LRING = [[9, 1.07, 1, 0], [8, .82, .95, .35], [7, .56, .86, .1], [5, .28, .72, .5]], LAXIS = V(0, 1, 0), LGEO = new Map();
function lotusGeo(c1, c2, NU = 6, NV = 9) {
  const id = `${c1}:${c2}:${NU}:${NV}`; if (LGEO.has(id)) return LGEO.get(id); const P = [], C = [], T = [], A = [], ix = [], a = col(c1), b = col(c2), c = new THREE.Color(), v = V(), Y = V(0, 1, 0), X = V(1, 0, 0);
  LRING.forEach(([n, tilt, s, off], ring) => { for (let q = 0; q < n; q++) { const yaw = (q + off) / n * TAU + ring, base = P.length / 3, jit = 1 + .07 * Math.sin(q * 5.3 + ring * 2); for (let i = 0; i <= NV; i++) for (let j = 0; j <= NU; j++) { const y = i / NV, u = j / NU * 2 - 1, w = .40 * Math.pow(Math.sin(Math.PI * Math.min(1, y * .80 + .09)), .85) * (1 - Math.pow(y, 5) * .82), cup = .20 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, y * .9 + .05)); v.set(u * w, y * 1.18 * jit, cup + y * y * .24 - .05 * Math.pow(y, 6)).applyAxisAngle(LAXIS, .34 * smooth(0, .25, y)).multiplyScalar(s).applyAxisAngle(X, tilt); v.y += .03 + ring * .015; v.z += .1; v.applyAxisAngle(Y, yaw); P.push(v.x, v.y, v.z); c.copy(b).lerp(a, smooth(.12, 1.0, y) * .92 + .08 * u * u); C.push(c.r, c.g, c.b); T.push(u, y); A.push(yaw, tilt); } for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const e = base + i * (NU + 1) + j, f = e + NU + 1; ix.push(e, e + 1, f, e + 1, f + 1, f); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(ix); g.computeVertexNormals(); LGEO.set(id, g); return g;
}
// uSeq: open petal by petal, the outside ring first and round each ring in turn, every petal swinging a little too far and back. uPress: bowed out by a weight
const LOTV = '{ float ow=uOpen; if(uSeq>.5){ float rk=(1.07-aP.y)/.79,x=clamp(uOpen*1.72-rk*.46-fract(aP.x/6.28318+rk*.4)*.26,0.,1.); ow=1.-exp(-5.2*x)*cos(8.*x)*(1.-x); ow=mix(ow,x*x*(3.-2.*x)*1.0,.25); transformed*=mix(.42,1.,smoothstep(0.,.45,x)); ow+=.28*x*(1.-.4*rk); } ow+=uPress*(.30+.08*sin(aP.x*3.)); float dh=(mix(.05,aP.y,ow)-aP.y),cy=cos(aP.x),sy=sin(aP.x),ch=cos(dh),sh=sin(dh); vec3 v=vec3(transformed.x*cy-transformed.z*sy,transformed.y,transformed.x*sy+transformed.z*cy-.1); v=vec3(v.x,v.y*ch-v.z*sh,v.y*sh+v.z*ch+.1); transformed=vec3(v.x*cy+v.z*sy,v.y,-v.x*sy+v.z*cy); vPU=uv; if(uBlK.x>0.) transformed*=clamp(regrow(modelMatrix[3].xz,1.6),0.,1.3); }';
const LOTF = '{ float u=vPU.x,y=vPU.y,q=u/(.35+.65*sin(3.1416*min(1.,y*.8+.12)))*5.5,w=fwidth(q),f=min(fract(q),1.-fract(q)),k=clamp(1.3-w*2.,0.,1.); vec3 c=diffuseColor.rgb; c*=1.-.13*smoothstep(.16+w,.03,f)*k*smoothstep(.02,.3,y); c*=.93+.13*smoothstep(.0,.5,f)*k; c*=mix(.80,1.,smoothstep(.0,.30,y)); c=mix(c,c*vec3(1.10,.82,.92),smoothstep(.72,1.,y)*.55); c=mix(c,vec3(1.),smoothstep(.80,.97,abs(u))*.16); diffuseColor.rgb=c; }';
export function lotus(scale = 1, c1 = '#ff9cc2', c2 = '#fff0f4', glow = 0, seq = false) {
  const g = new THREE.Group(), uo = { value: 1 }, un = g.userData.u = { uOpen: uo, uSeq: { value: seq ? 1 : 0 }, uPress: { value: 0 }, uLit: { value: 0 }, uWv: { value: 9 } }, mat = toon({ key: 'lotus', vc: true, side: THREE.DoubleSide, rim: .5, back: .6, emissive: c1, ei: glow, uniforms: un, vhead: 'attribute vec2 aP;uniform float uOpen,uSeq,uPress;varying vec2 vPU;', vert: LOTV, fhead: 'varying vec2 vPU;uniform float uLit,uWv;', frag: LOTF, post: 'outgoingLight+=diffuseColor.rgb*(uLit*(.40+.55*smoothstep(.70,.0,vPU.y))+.42*bump((vPU.y-uWv)*5.));' }); g.userData.mat = mat; g.add(mesh(lotusGeo(c1, c2), mat));
  // Seed head with a ring of golden threads
  const l = [place(cyl(.20, .11, .22, 14, '#e2b83e'), 0, .20, 0)]; for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, r = i < 6 ? .115 : 0; l.push(place(ball(.028, '#8fae3e', 7, 5), Math.cos(a) * r, .315, Math.sin(a) * r)); } for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + (i % 2) * .1, r = .20 + (i % 3) * .035, y = .27 + (i % 2) * .05; l.push(tube([V(Math.cos(a) * .13, .12, Math.sin(a) * .13), V(Math.cos(a) * r, y, Math.sin(a) * r)], .009, '#ffdc6a', 2, 4), place(ball(.020, '#ffb52e', 6, 4), Math.cos(a) * r, y + .01, Math.sin(a) * r)); }
  g.add(mesh(LHEART ||= merge(l), plainMat)); g.scale.setScalar(scale); g.userData.open = o => { uo.value = o; }; return g;
}
let LHEART;

// A wave of blooms follows the flight across the pond. The small flowers
// are scenery only. They share the same petal hinges as the playable lotuses.
export function lotusDrift(g, pond, phase) {
  const random = rng(831), occupied = [...pond.pads, ...pond.flowers];
  const extras = [], colours = ['#ff6392', '#ff72ab', '#ffb397', '#fff5db', '#e887cf', '#ff9ab4'];
  for (let i = 0; i < 700 && extras.length < 72; i++) {
    const x = -26 + random() * 81, z = -178 + random() * 53;
    const r = .86 + .95 * random();
    if (heightAt(x, z) > -.65 || occupied.some(q => hyp(x - q.x, z - q.z) < q.r + r + .45)) continue;
    const spot = { x, z, r };
    occupied.push(spot);
    extras.push(spot);
  }
  const places = pond.pads.concat(extras);
  const buds = lotusGeo('#fffafa', '#fff3de', 4, 5).clone();
  const sweep = { value: -100 };
  const petals = new THREE.InstancedMesh(buds, toon({
    key: 'pondLotus', vc: true, side: THREE.DoubleSide, back: .42, rim: .35, uniforms: { uSweep: sweep },
    vhead: 'uniform float uSweep; attribute vec2 aP; attribute vec4 aBud; varying vec3 vTip; varying vec2 vPU;',
    vert: `
      vTip=aBud.rgb;
      float uOpen=clamp((uSweep-aBud.w+23.)/32.,0.,1.);
      const float uSeq=1., uPress=0.;
      ${LOTV}
      transformed.y*=1.-.30*smoothstep(.25,.96,uOpen);
      transformed.y+=.026*sin(1.7*uTime+aBud.w);
    `,
    fhead: 'varying vec3 vTip; varying vec2 vPU;',
    frag: `diffuseColor.rgb*=mix(vec3(1.),vTip,smoothstep(.10,.97,vPU.y)); ${LOTF}`,
    post: 'outgoingLight+=diffuseColor.rgb*vec3(.28,.17,.11)*(1.-smoothstep(.08,.85,vPU.y));'
  }), places.length);
  const pads = new THREE.InstancedMesh(lilyPad(1), lilyMat(), extras.length);
  const hearts = new THREE.InstancedMesh(ball(1, '#ffb331', 10, 6), plainMat, places.length);
  // Pack the petal tint and opening time together, once per flower.
  const bud = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 4), 4);
  buds.setAttribute('aBud', bud);
  const at = new THREE.Object3D(), water = g.water.level;
  places.forEach(({ x, z, r }, i) => {
    at.rotation.y = random() * TAU;
    at.position.set(x, water + .1, z);
    at.scale.setScalar(r);
    at.updateMatrix();
    if (i >= pond.pads.length) pads.setMatrixAt(i - pond.pads.length, at.matrix);
    const size = r * (.68 + .16 * random());
    at.scale.setScalar(size);
    at.position.y += .027;
    at.updateMatrix();
    petals.setMatrixAt(i, at.matrix);
    const c = col(colours[Math.floor(random() * colours.length)]);
    bud.setXYZW(i, c.r, c.g, c.b, phase(places[i]));
    at.position.y += size * .16;
    at.scale.set(.17 * size, .13 * size, .17 * size);
    at.updateMatrix();
    hearts.setMatrixAt(i, at.matrix);
  });
  const drift = g.add(new THREE.Group());
  drift.name = 'lotus-drift';
  drift.add(pads, petals, hearts);
  drift.visible = false;
  // GPU instance buffers are owned by the meshes, separate from geometry.
  drift.addEventListener('removed', () => {
    for (const m of drift.children) m.dispose();
    petals.material.dispose();
    pads.material.dispose();
  });
  return { drift, sweep };
}

// Lily pad: a wavy, upturned rim, rounded lobes at the notch, and a painted surface with branching veins and beads of rain
export function lilyPad(r = 1.4) {
  const NA = 56, NR = 9, P = [], T = [], C = [], ix = [], c = new THREE.Color(), sd = r * 7.3; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const d = i / NR, e = Math.min(j, NA - j) / NA, notch = lerp(.30, .10, d) * (1 - .55 * smooth(.75, 1, d)), a = notch + (TAU - 2 * notch) * j / NA, R1 = r * d * (1 - .10 * smooth(.035, 0, e) * d + .012 * Math.sin(a * 9 + sd)), rim = smooth(.86, 1, d); P.push(Math.cos(a) * R1, rim * r * (.055 + .018 * Math.sin(a * 7 + sd)) + .012 * r * Math.sin(a * 4 + sd) * d * d - .02 * r * smooth(.5, .86, d) * (1 - rim), Math.sin(a) * R1); T.push(Math.cos(a) * d, Math.sin(a) * d); c.set('#ffffff'); C.push(c.r, c.g, c.b); }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const lilyMat = u => toon({ key: 'lily', vc: true, side: THREE.DoubleSide, rim: .4, uniforms: u || { uCurl: { value: 0 }, uR: { value: 1 } }, vhead: 'varying vec2 vPU;varying vec2 vPW;uniform float uCurl,uR;', vert: 'vPU=uv;vPW=modelMatrix[3].xz;if(uBlK.x>0.){ float rg=regrow(vPW,1.); transformed*=vec3(mix(.3,1.,rg),1.,mix(.3,1.,rg)); transformed.y+=(1.-min(rg,1.))*uR*(.5*length(position.xz)/uR-.28); }{ float d2=dot(position.xz,position.xz)/(uR*uR); transformed.y+=uCurl*d2*uR*.62*(1.+.13*sin(atan(position.z,position.x)*9.)); transformed.xz*=1.-max(uCurl,0.)*d2*.30; }', fhead: 'varying vec2 vPU;varying vec2 vPW;float vline(float a,float n,float d,float w){ float f=a*n/6.28318; f=min(fract(f),1.-fract(f))*6.28318/n*d; float aa=fwidth(d)*1.2+.0015; return smoothstep(w+aa,w-aa*.3,f)*clamp(1.5-aa/w*.6,0.,1.); }',
  frag: '{ vec2 p=vPU,s=vPW*.37; float d=length(p),a=atan(p.y,p.x)+.05*sin(d*7.+s.x); float n=fb(p*2.6+s),n2=vn(p*13.+s*3.); vec3 c=mix(vec3(.055,.26,.15),vec3(.26,.56,.20),clamp(n*1.15-.05,0.,1.)); c=mix(c,vec3(.52,.68,.24),smoothstep(.45,.0,d)*.35); c*=.90+.2*n2; float f=a*13./6.28318; f=min(fract(f),1.-fract(f)); c*=.84+.28*smoothstep(.02,.42,f); float v=vline(a,13.,d,.0145*(1.25-d)); v=max(v,vline(a+.2417+.10*(d-.7),13.,d,.0075)*smoothstep(.34,.46,d)); v=max(v,vline(a+.12-.10*(d-.7),26.,d,.0055)*smoothstep(.62,.74,d)*.8); c=mix(c,vec3(.60,.78,.36),v*.62); c=mix(c,vec3(.80,.86,.46),smoothstep(.085,.05,d)*.8); c=mix(c,vec3(.62,.20,.24),smoothstep(.90,.985,d+.018*sin(a*11.))*.75); c=mix(c,vec3(.66,.30,.20),smoothstep(.66,.80,vn(p*5.+s*2.))*smoothstep(.55,.95,d)*.35); vec2 g=p*6.5+s*5.,id=floor(g),q=fract(g)-.5; float h=h21(id),r=.10+.17*h21(id+3.); q+=(vec2(h,h21(id+8.))-.5)*.4; float l=length(q),aa=fwidth(l)+.01,on=step(.70,h)*step(d,.93); c=mix(c,c*mix(.62,1.55,smoothstep(-r,r,-q.x-q.y)),smoothstep(r+aa,r-aa,l)*on); c=mix(c,vec3(1.3),smoothstep(r*.28+aa,r*.28-aa,length(q-vec2(r*.35)))*on*.9); diffuseColor.rgb=c; }' });
