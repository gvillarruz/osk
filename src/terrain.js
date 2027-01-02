// The valley: height function, terrain mesh, water, GPU-placed grass and wildflowers.
import * as THREE from 'three';
import { U, GLSL, toon, tex, paint, merge, mesh, place } from './gfx.js';
import { SKYFN } from './sky.js';
import { RIPPLE, makeWater } from './ripple.js';
import { fbm, smooth, lerp, clamp, hyp, polyDist, rng, noise, TAU } from './util.js';

export const SIZE = 640, N = 320, CX = 0, CZ = -200, CELLS = SIZE / N;
export const PLACES = {
  house: [0, 0, 12], gate: [-92, -62, 15], hollow: [-165, -132, 7], pond: [20, -150, 0], ember: [-78, -252, 38],
  bridge: [92, -262, 6.4], head: [178, -352, 15], landing: [-44, -190, 5.4], terrace: [122, -84, 8]
};
// The mill's gable overhang, sloping veranda and small west lean-to in
// Buildings.house(). Measure cover in the world, even on a reverse shot
// through the open door with the camera standing outside the room.
export const MILL_COVER = `
  bool underMillRoof(vec3 world) {
    vec3 p = world - vec3(${PLACES.house[0]}, ${PLACES.house[2]}, ${PLACES.house[1]});
    if (p.y > 4.2) return false;
    if (abs(p.x) < 7.35 && abs(p.z) < 5.85) return true;
    if (abs(p.x) < 7.6 && p.z > 4.42 && p.z < 6.62)
      return p.y < 3.65 - (p.z - 5.52) * .30934;
    return abs(p.x + 7.9) < 1.85 && abs(p.z + 1.45) < 1.2 && p.y < 1.95;
  }`;
export const PATHS = {
  meadow: [[-9, -10], [-26, -20], [-44, -38], [-64, -44], [-90, -61]],
  chute: [[-99, -67], [-112, -80], [-122, -94], [-138, -106]],
  hollow: [[-138, -106], [-150, -118], [-165, -132]],
  ride: [[-150, -148], [-128, -166], [-96, -160], [-66, -168], [-36, -160]],
  ember: [[-36, -160], [-46, -186], [-60, -212], [-72, -236], [-78, -250]],
  shore: [[-46, -186], [-20, -214], [12, -222], [38, -242], [60, -262], [77, -273]],
  bridge: [[107, -250], [120, -262], [132, -284], [148, -312], [166, -336], [176, -346]],
  terrace: [[8, -10], [40, -34], [74, -62], [96, -78]]
};
export const RIVER = [[20, -150], [50, -208], [92, -262], [112, -330]];
export const GULLY = [[118, -306], [134, -296], [152, -286], [170, -282]];
export const STREAM = [[30, 28], [15, 9], [14, -8], [25, -34], [16, -66], [22, -104]];
// Fields of one colour and groves of one tree: [x, z, radius x, radius z]
export const ZONES = {
  pampas: [[-54, -106, 32, 25], [64, -214, 28, 18], [-96, -238, 20, 22]], canola: [[52, -66, 30, 24]], nemo: [[-14, -62, 24, 18]], cosmos: [[150, -316, 26, 20], [-126, -208, 34, 17]],
  lily: [[-77, -251, 17, 15], [-152, -110, 9, 9], [-104, -170, 14, 8]], lav: [[80, -172, 19, 24]], ginkgo: [[-122, -164, 25, 19]], maple: [[-74, -172, 23, 17]]
};
// Farmhouse sites round the paddies: x, z, yaw, height
export const FARMS = [[176, -70, -1.25, 16], [173, -114, -1.0, 13.2], [150, -28, -2.6, 11.7], [190, -92, -1.4, 12.9]]; // the last number is the level of the yard
export const inZone = (k, x, z) => { let m = 0; for (const [a, b, r, s] of ZONES[k]) m = Math.max(m, smooth(1.12, .72, hyp((x - a) / r, (z - b) / s))); return m; };
const f1 = v => v.toFixed(1);
export const ZGL = Object.entries(ZONES).map(([k, l]) => `float z_${k}(vec2 p,float n){ return smoothstep(1.12,.72,${l.map(([a, b, r, s]) => `length((p-vec2(${f1(a)},${f1(b)}))/vec2(${f1(r)},${f1(s)}))`).reduce((a, b) => `min(${a},${b})`)}+n)*max(${{ canola: 'uFA.x', nemo: 'uFA.y', cosmos: 'uFA.z', lily: 'uFA.w', lav: 'uFB.x', pampas: 'uFB.y', ginkgo: 'uFB.z', maple: 'uFB.w' }[k]},wave(p)); }`).join('\n') + `
float zn(vec2 p){ return (vn(p*.09)-.5)*.5; }
vec4 fieldTint(vec2 p){ float n=zn(p); vec4 c=vec4(0.); float a;
  a=z_canola(p,n); c=mix(c,vec4(.93,.74,.09,1.),a); a=z_nemo(p,n); c=mix(c,vec4(.34,.50,.90,1.),a); a=z_cosmos(p,n); c=mix(c,vec4(.90,.89,.82,1.),a);
  a=z_lily(p,n); c=mix(c,vec4(.80,.13,.08,1.),a); a=z_lav(p,n); c=mix(c,vec4(.58,.42,.84,1.),a); a=z_pampas(p,n); c=mix(c,vec4(.82,.69,.42,1.),a); return c; }`;
const cap = (h, y, d, r, s) => lerp(h, y, 1 - smooth(r, r + s, d));
// Coordinates along the Night Ferry jetty and across its mooring.
export const PIER_YAW = -.75;
const pc = Math.cos(PIER_YAW), ps = Math.sin(PIER_YAW);
function pierAt(x, z) {
  x -= PLACES.landing[0]; z -= PLACES.landing[1];
  return [x * pc - z * ps, Math.abs(x * ps + z * pc)];
}
function H(x, z) {
  const n = fbm(x * .012 + 5, z * .012, 4) * 11 + fbm(x * .05, z * .05, 3) * 2.2; let h = 5 + n;
  const e = Math.max(smooth(196, 312, Math.abs(x)), smooth(34, 116, z)); h += e * e * 78 * (.6 + .8 * fbm(x * .018, z * .018 + 9, 4));
  const coast = -302 + (fbm(x * .013, 3.3, 3) - .5) * 56; h = lerp(-12, h, smooth(coast - 30, coast + 10, z));
  const D = (k, a = 0, b = 0) => hyp(x - PLACES[k][0] - a, z - PLACES[k][1] - b);
  h = lerp(h, 1.7 + n * .1, .94 * (1 - smooth(62, 118, D('pond'))));
  h = cap(h, 1.4, polyDist(x, z, RIVER).d, 16, 26);
  h = cap(h, 38 + (fbm(x * .1, z * .1) - .5) * 1.4, D('ember'), 13, 62);
  h = cap(h, 12, D('house'), 24, 34);
  const m = polyDist(x, z, PATHS.meadow); h = cap(h, 12 + 3 * m.t + 1.8 * Math.sin(m.t * Math.PI * 3) * (1 - m.t), m.d, 14, 30);
  h = cap(h, 15, D('gate'), 8, 20);
  h = cap(h, 7.2 + 1.2 * smooth(16, 30, D('hollow')), D('hollow'), 26, 34);
  const c = polyDist(x, z, PATHS.chute); if (c.d < 26) { const y = lerp(16.5, 8.2, smooth(.04, .96, c.t)) + (c.d > 3.2 ? smooth(3.2, 7, c.d) * 2.6 : 0); h = cap(h, y, c.d, 8, 16); }
  h = cap(h, 7.6, D('gate', 6, 5) > 1e3 ? 0 : polyDist(x, z, PATHS.hollow).d, 4, 9);
  const rd = polyDist(x, z, PATHS.ride); h = cap(h, 7.6 - 5.2 * rd.t + .9 * Math.sin(rd.t * 26), rd.d, 7, 14);
  const te = D('terrace'); if (te < 78) { const a = 3 + (x - 74) * .135 + (z + 84) * .02 + Math.sin(z * .07) * 1.2, s = 1.55, k = Math.floor(a / s), f = a / s - k; h = lerp(h, (k + smooth(.86, 1, f)) * s, 1 - smooth(46, 74, te)); }
  for (const [fx, fz, , fy] of FARMS) h = cap(h, fy, hyp(x - fx, z - fz), 7.5, 8);
  for (const s of [-1, 1]) h = cap(h, PLACES.bridge[2], hyp(x - PLACES.bridge[0] - s * 17.5 * .79, z - PLACES.bridge[1] - s * 17.5 * .61), 6, 12);
  const br = polyDist(x, z, PATHS.bridge); h = cap(h, 6.6 + 8.4 * smooth(.25, .95, br.t) + (fbm(x * .2, z * .2) - .5) * .8, br.d, 7, 15);
  const hd = D('head'); h = cap(h, 15 + (fbm(x * .12, z * .12) - .5) * .8, hd + (fbm(x * .05, z * .05) - .5) * 10, 21, 13);
  const landing = D('landing');
  h = cap(h, 5.2, landing, 5, 14);
  if (landing < 26) {
    // Keep the path and signal lamp on the bank. The outer piles stand in
    // water deep enough for Morrow to swim up to the end of the boards.
    const [along, across] = pierAt(x, z);
    h = lerp(h, Math.min(h, 2.2), smooth(4, 10, along) * smooth(23, 16, along) * smooth(9, 3, across));
  }
  h = lerp(h, -2.8, 1 - smooth(7, 15, polyDist(x, z, RIVER).d)); h = lerp(h, -3.2, 1 - smooth(37, 57, D('pond') + (noise(x * .06, z * .06) - .5) * 12));
  h = lerp(h, -2, 1 - smooth(2.6, 6.4, polyDist(x, z, GULLY).d));
  const st = polyDist(x, z, STREAM); h -= 1.5 * (1 - smooth(1.6, 4.6, st.d));
  return h;
}
export const heights = new Float32Array((N + 1) ** 2), lush = new Float32Array((N + 1) ** 2);
// How thick the grass stands here, 0 to 1
export const grassAt = (x, z) => { const i = Math.round((x - CX + SIZE / 2) / CELLS), j = Math.round((z - CZ + SIZE / 2) / CELLS); return i < 0 || j < 0 || i > N || j > N ? 0 : lush[j * (N + 1) + i]; };
export function heightAt(x, z) {
  const u = clamp((x - CX + SIZE / 2) / CELLS, 0, N - .001), v = clamp((z - CZ + SIZE / 2) / CELLS, 0, N - .001), i = u | 0, j = v | 0, f = u - i, g = v - j, w = N + 1;
  const a = heights[j * w + i], b = heights[j * w + i + 1], c = heights[(j + 1) * w + i], d = heights[(j + 1) * w + i + 1];
  return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}
export const HTEX = `uniform sampler2D uHeight; vec4 hT(vec2 p){ return texture2D(uHeight,(p-vec2(${CX}.,${CZ}.))/${SIZE}.*${(N / (N + 1)).toFixed(6)}+.5); }`;

export class Terrain {
  constructor(scene) {
    const w = N + 1, data = new Uint16Array(w * w * 4), hf = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) heights[j * w + i] = H(CX - SIZE / 2 + i * CELLS, CZ - SIZE / 2 + j * CELLS); U.uBrook.value = STREAM.map(p => new THREE.Vector2(...p));
    this.forest = (x, z) => { const a = 1 - smooth(48, 92, hyp(x + 158, (z + 108) * .95)); return clamp(a + smooth(200, 250, Math.abs(x)) * .7 + smooth(46, 80, z) * .7); };
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const x = CX - SIZE / 2 + i * CELLS, z = CZ - SIZE / 2 + j * CELLS, h = heights[j * w + i];
      let path = 0; for (const k in PATHS) path = Math.max(path, 1 - smooth(1.1, 2.7, polyDist(x, z, PATHS[k]).d + (noise(x * .5, z * .5) - .5) * 1.2)); path = Math.max(path, 1 - smooth(4, 6, Math.hypot((x - .6) * .8, (z - 9) * 1.15) + (noise(x * .5, z * .5) - .5) * 1.6));
      path = Math.max(path, 1 - smooth(2, 5, hyp(x - PLACES.ember[0], z - PLACES.ember[1])), .8 * (1 - smooth(6, 10, hyp(x, z + 1))));
      const i0 = Math.max(0, i - 1), i1 = Math.min(N, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(N, j + 1), sl = hyp(heights[j * w + i1] - heights[j * w + i0], heights[j1 * w + i] - heights[j0 * w + i]) / (4 * CELLS / 2);
      const fo = this.forest(x, z), pad = (1 - smooth(42, 60, hyp(x - PLACES.terrace[0], z - PLACES.terrace[1]))) * (1 - smooth(.12, .3, sl)) * smooth(9, 14, Math.min(...FARMS.map(f => hyp(f[0] - x, f[1] - z))));
      let g = (1 - smooth(.55, .95, sl)) * smooth(.7, 1.8, h) * (1 - path) * (1 - pad) * (1 - .72 * fo); g *= smooth(2.9, 4.3, polyDist(x, z, STREAM).d + (noise(x * .7, z * .7) - .5) * .5);
      g *= .55 + .6 * smooth(.3, .6, noise(x * .11, z * .11));
      if (hyp(x - PLACES.landing[0], z - PLACES.landing[1]) < 21) {
        // Clear the deck and berth once in the shared grass/flower mask.
        const [along, across] = pierAt(x, z);
        g *= 1 - smooth(-3, -.5, along) * smooth(19, 13, along) * smooth(5.6, 3.8, across);
      }
      const k = (j * w + i) * 4; data[k] = hf(h); data[k + 1] = hf(path); data[k + 2] = hf(clamp(g)); lush[j * w + i] = clamp(g); data[k + 3] = hf(pad > .02 ? -pad : fo);
    }
    const t = this.tex = new THREE.DataTexture(data, w, w, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uHeight.value = t;
    // Mesh, split 8x8 for culling
    const T = { tG: 'gGrass', tM: 'gMoss', tP: 'gPath', tR: 'gRock', tS: 'stone' }, tu = {}; for (const k in T) { tu[k] = { value: tex[T[k]] }; tu['m' + k] = { value: tex[T[k]].mean }; tu[k + 'R'] = { value: tex[T[k]].rel }; }
    this.mat = toon({ key: 'terrain', rim: .05, uniforms: tu, fhead: `uniform vec2 uBrook[${STREAM.length}]; float brook(vec2 p){ float d=1e9; for(int i=0;i<${STREAM.length - 1};i++){ vec2 a=uBrook[i],b=uBrook[i+1]-a; d=min(d,distance(p,a+b*clamp(dot(p-a,b)/dot(b,b),0.,1.))); } return d; }` + Object.keys(T).map(k => `uniform sampler2D ${k},${k}R;uniform vec3 m${k};`).join('') + HTEX + ZGL + `
      // The valley floor with the life gone out of it: pale dust over dark earth, split into plates that curl at the edges. Returns the colour; y.a is how deep the crack is
      vec4 waste(vec2 p,float cd,float up,float n2,vec3 tp){ float a=fb(p*.021+2.),b=fb(p*.11+9.); vec3 c=mix(vec3(.175,.150,.140),vec3(.345,.315,.295),smoothstep(.30,.66,a*.55+b*.45)); c=mix(c,vec3(.47,.44,.415),smoothstep(.56,.78,b*.7+n2*.3)*.75); c=mix(c,vec3(.120,.105,.108),smoothstep(.62,.42,a)*smoothstep(.50,.66,n2)*.55); c*=mix(vec3(dot(tp,vec3(.33))),vec3(1.),.25); float cr=0.;
        if(cd<85.){ float fd=smoothstep(85.,30.,cd); for(int k=0;k<2;k++){ float sc=k==0?.62:1.75; vec2 q=p*sc+vec2(vn(p*.9+float(k)*7.),vn(p*.9+31.))*.55,ic=floor(q),f=q-ic; float d1=9.,d2=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)),h=vec2(h21(ic+o+float(k)*17.),h21(ic+o+43.)); float d=length(o+h*.86+.07-f); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; } float e=d2-d1,w=(k==0?.085:.07)+.0016*cd*sc; float K=smoothstep(w,w*.25,e)*(k==0?1.:.6*smoothstep(26.,8.,cd)*smoothstep(.42,.6,n2+b*.2)); cr=max(cr,K*fd); c*=1.+(k==0?.16:.08)*smoothstep(w*2.6,w,e)*fd*(1.-K); } cr*=smoothstep(.72,.90,up)*smoothstep(.34,.50,b+.12); }
        c=mix(c,c*vec3(1.10,.98,.88),smoothstep(.93,.75,up)*.6); c*=1.-.22*smoothstep(.95,.78,up)*vn(vec2(p.x+p.y,p.x-p.y)*.22); return vec4(c*(1.-.80*cr),cr); }
      vec3 det(sampler2D s,vec3 mn,vec2 p,float sc,float d){ vec3 a=texture2D(s,p*sc).rgb/mn,b=texture2D(s,mat2(.8,.6,-.6,.8)*p*sc*.23+.31).rgb/mn; return mix(a*mix(vec3(1.),b,.5),b,smoothstep(16.,85.,d)); }`, frag: `
      { vec4 m=hT(vWP.xz); vec3 gn=normalize(mix(normalize(cross(dFdx(vWP),dFdy(vWP))),inverseTransformDirection(normalize(vNormal),viewMatrix),.92)); if(gn.y<0.) gn=-gn; float up=abs(gn.y),cd=distance(vWP,cameraPosition); vec3 wp=vWP; vec2 p=vWP.xz;
        // Which kind of ground this is decides what gets carved: trodden earth, stone terraces, cliff, or turf and moss
        float n20=fb(p*.35+3.),pm=smoothstep(.25,.7,m.g+(n20-.5)*.35)*smoothstep(.60,.80,up),rm=smoothstep(.64,.44,up+(n20-.5)*.24),tr=smoothstep(58.,46.,distance(p,vec2(${PLACES.terrace[0]}.,${PLACES.terrace[1]}.)))*smoothstep(.95,.86,up);
        if(tr>.5) wp=rlTri(tSR,gn,.3,.026,1.); else if(rm>.35) wp=rlTri(tRR,gn,.13,.034,1.25); else if(pm>.4&&up>.6) { if(cd<20.&&uRel.x>.5) wp+=rlPlane(tPR,wp,rX,rZ,gn,.26,.0085,pm)*vec3(1.,0.,1.); vec3 q=rlBump(tPR,wp,rX,rZ,.26); rlN0=gn; rlA=mix(1.,rlA,pm); rlW=normalize(gn+q*1.15*pm); }
        else if(m.a>=-.05){ float fo=clamp(m.a,0.,1.),A=0.; vec3 q=vec3(0.); rlN0=gn; float cq=cd/uRel.z; if(cq<60.){ if(fo<.998){ q+=rlBump(tGR,wp,rX,rZ,.2)*(1.-fo); A+=rlA*(1.-fo); } if(fo>.002){ q+=rlBump(tMR,wp,rX,rZ,.17)*fo; A+=rlA*fo; } float av=mix(textureLod(tGR,vec2(.5),20.).b,textureLod(tMR,vec2(.5),20.).b,fo); A=mix(av,A,smoothstep(60.,45.,cq)); } else A=mix(textureLod(tGR,vec2(.5),20.).b,textureLod(tMR,vec2(.5),20.).b,fo); rlA=mix(1.,A,.8); rlW=normalize(gn+q*.8*smoothstep(60.,20.,cq)); } p=wp.xz;
        float n1=fb(p*.05),n2=fb(p*.35+3.),n3=vn(p*2.6);
        vec3 tg=det(tG,mtG,p,.2,cd),tm=det(tM,mtM,p,.17,cd),tp=texture2D(tP,p*.26).rgb/mtP; tp=mix(tp,vec3(1.),smoothstep(30.,110.,cd)*.8)*(.86+.28*fb(p*.9+7.));
        vec3 grass=mix(vec3(.105,.29,.10),vec3(.275,.50,.155),smoothstep(.3,.7,n1)); grass=mix(grass,vec3(.50,.63,.25),smoothstep(.55,.85,n2)*.45); vec3 gt=grassTint(p); grass*=mix(vec3(1.),tg,.8)*gt; grass*=1.+.30*sheen(p)*smoothstep(.1,.5,m.b)-.05;
        vec3 floorC=mix(vec3(.17,.27,.10),vec3(.34,.38,.13),smoothstep(.35,.7,n2))*mix(vec3(1.),tm,.92)*mix(vec3(1.),gt,.8);
        vec3 c=mix(grass,floorC,clamp(m.a,0.,1.)*.85); float zz=zn(p),fl=smoothstep(.12,.5,m.b);
        vec4 ft=fieldTint(p); float spk=smoothstep(.3,.62,vn(p*3.1)*.6+vn(p*7.3)*.4); c=mix(c,ft.rgb*(.82+.34*n3),ft.a*fl*mix(.05+.17*spk,.5+.3*spk,smoothstep(14.,55.,cd)));
        float gk=z_ginkgo(p,zz),mp=z_maple(p,zz); vec3 lt=mix(vec3(1.),tm,.55); c=mix(c,vec3(.94,.66,.12)*lt,gk*smoothstep(.25,.6,n2+.12*n3)*.9); c=mix(c,vec3(.74,.21,.09)*lt,mp*smoothstep(.25,.6,n2+.12*n3)*.88);
        vec3 dirt=mix(vec3(.37,.245,.145),vec3(.54,.385,.225),smoothstep(.3,.75,n2))*mix(vec3(1.),tp,.95); dirt=mix(dirt,dirt*vec3(1.25,.95,.45),gk*.45); c=mix(c,dirt,pm);
        if(p.x>5.&&p.x<39.&&p.y>-113.&&p.y<36.){ float bk=brook(p),bm=smoothstep(3.25,2.3,bk+(n20-.5)*1.1+(n3-.5)*.5); if(bm>.002){ vec2 q=p*2.1+vec2(fb(p*.7),fb(p*.7+9.))*.9,ic=floor(q); float bd=9.,id=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=ic+vec2(float(i),float(j)); float h=fract(sin(dot(o,vec2(127.1,311.7)))*43758.5),h2=fract(h*57.31); vec2 v=(q-o-.5-(vec2(h,h2)-.5)*.62); float a=h*3.1; v=vec2(v.x*cos(a)-v.y*sin(a),v.x*sin(a)+v.y*cos(a))*vec2(1.,1.35); float d=length(v)/mix(.22,.56,h2*h2+.15); if(d<bd){ bd=d; id=h; } }
          vec3 sd=mix(vec3(.36,.29,.19),vec3(.60,.50,.33),.5*n2+.5*vn(p*5.))*(.86+.28*vn(p*19.)),pb=mix(mix(vec3(.30,.33,.34),vec3(.62,.60,.54),id),vec3(.55,.40,.30),step(.78,id)); pb*=mix(1.12,.70,smoothstep(.1,1.,bd))*(.88+.24*vn(p*11.+id*9.)); pb=mix(pb,vec3(.20,.32,.13),smoothstep(.45,.75,fb(p*1.3+id*3.))*.55); vec3 bc=mix(sd*(1.-.35*smoothstep(1.45,1.,bd)),pb,smoothstep(1.06,.94,bd)); float cs=pow(1.-abs(2.*vn(p*1.9+vec2(uTime*.35,uTime*.5))-1.),5.)+pow(1.-abs(2.*vn(p*2.7-vec2(uTime*.4,uTime*.2))-1.),6.); bc*=1.+.30*cs; c=mix(c,bc,bm); } }
        float ax=smoothstep(.3,.7,gn.x*gn.x/(gn.x*gn.x+gn.z*gn.z+.0001)),hb=rm>.35?(rlH-.5)*.55:0.,rk=smoothstep(.68,.50,up+(n20-.5)*.24-hb*.22)*.97; vec3 dX=dFdx(vWP),dY=dFdy(vWP); if(rk>.002){ vec3 rt=mix(textureGrad(tR,vec2(p.x,wp.y)*.13,dX.xy*.13,dY.xy*.13).rgb,textureGrad(tR,vec2(p.y,wp.y)*.13,dX.zy*.13,dY.zy*.13).rgb,ax)/mtR,rb=mix(textureGrad(tR,vec2(p.x,vWP.y)*.027,dX.xy*.027,dY.xy*.027).rgb,textureGrad(tR,vec2(p.y,vWP.y)*.027,dX.zy*.027,dY.zy*.027).rgb,ax)/mtR;
        // Layers of old stone, warm over cool, with moss that gathers on the ledges and hangs down from the turf above. Everything is laid on from the side, so nothing smears down the face
        vec2 sq=p*.82+vWP.y*vec2(.77,.64); float s1=fb(sq*.21+4.),s2=vn(sq*1.9),bd=fb(vec2((p.x-p.y)*.05,vWP.y*.42+s1*2.2)); vec3 ts=mix(textureGrad(tM,vec2(p.x,wp.y)*.21,dX.xy*.21,dY.xy*.21).rgb,textureGrad(tM,vec2(p.y,wp.y)*.21,dX.zy*.21,dY.zy*.21).rgb,ax)/mtM;
        vec3 rock=mix(mix(vec3(.31,.30,.38),vec3(.50,.45,.47),smoothstep(.3,.55,bd)),vec3(.76,.66,.54),smoothstep(.50,.74,bd))*mix(rt*rb,rb,smoothstep(40.,150.,cd)); rock*=1.-.42*smoothstep(2.4,.3,vWP.y+(s2-.5)*1.2);
        float mo=smoothstep(.50,.70,s1*.62+s2*.20+up*.30+(rm>.35?(rlH-.5)*.34:0.)); rock=mix(rock,mix(vec3(.15,.29,.09),vec3(.42,.57,.17),clamp(s2*.7+s1*.5-.1,0.,1.))*ts*gt,mo*.86);
        c=mix(c,rock,rk); } c=mix(c,mix(vec3(.72,.60,.42),vec3(.92,.82,.62),n2)*mix(vec3(1.),tp,.6),smoothstep(1.5,.5,vWP.y+(n2-.5)*.8)*smoothstep(.6,.85,up));
        float te=smoothstep(58.,46.,distance(p,vec2(${PLACES.terrace[0]}.,${PLACES.terrace[1]}.))); te*=smoothstep(.95,.86,up)*.9; if(te>.002){ vec3 st=mix(textureGrad(tS,vec2(p.x,wp.y)*.3,dX.xy*.3,dY.xy*.3).rgb,textureGrad(tS,vec2(p.y,wp.y)*.3,dX.zy*.3,dY.zy*.3).rgb,ax)/mtS; c=mix(c,vec3(.50,.47,.45)*st,te); }
        float gd=uBlK.x>0.?dead(p,-.15,1.5,.1,1.5):0.; if(gd>.002){ vec4 w=waste(p,cd,up,n2,tp); float bed=smoothstep(-326.,-302.,p.y),k=gd*(1.-.65*te)*(1.-.62*rk)*max(smoothstep(-.6,.5,vWP.y),bed); w.rgb*=mix(1.,.50,bed*smoothstep(.9,-1.6,vWP.y)); c=mix(ashen(c,gd*.9),w.rgb,k); rlA=mix(rlA,rlA*(1.-.6*w.a),k); } if(uBlK.x>0.){ float fl2=flow(p); c=mix(c,c*1.5+vec3(.16,.19,.03),fl2*.55); c+=vec3(.55,.50,.30)*ebb(p)*.16; }
        float pad=clamp(-m.a,0.,1.)*(uBlK.x>0.?1.-dead(p,.2,2.,1.,3.4):1.); pad*=smoothstep(.80,.93,up); if(pad>.05){ float rip=vn(p*1.6+uTime*.5)*.6+vn(p*4.3-uTime*.7)*.4; vec3 vd=normalize(vWP-cameraPosition); float fr=pow(1.-max(-vd.y,0.),3.); vec3 sk=mix(mix(uFogCol,uAmb,.45)*vec3(.62,.78,.92),uFogSun*.85,.25+.5*pow(max(dot(normalize(vec3(vd.x,-vd.y,vd.z)),uSunDir),0.),6.)); vec3 mud=vec3(.30,.27,.19)*(uAmb*.7+uSunCol*.4); vec3 w=mix(mud,sk,.42+.5*fr+.12*(rip-.5)); w+=uSunCol*smoothstep(.72,.86,rip)*.12; c=mix(c,w/(uAmb*.62+uSunCol*.46+.08),pad); }
        c*=mix(1.,.66,uWet*.6); diffuseColor.rgb=c+vec3(1.,.72,.3)*wedge(p)*.9; }` });
    this.group = new THREE.Group(); scene.add(this.group); const B = 8, s = N / B;
    for (let bj = 0; bj < B; bj++) for (let bi = 0; bi < B; bi++) {
      const pos = [], nor = [], idx = [], q = s + 1;
      for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) { const I = bi * s + i, J = bj * s + j, h = heights[J * w + I]; pos.push(CX - SIZE / 2 + I * CELLS, h, CZ - SIZE / 2 + J * CELLS); const a = heights[J * w + Math.max(0, I - 1)], b = heights[J * w + Math.min(N, I + 1)], c = heights[Math.max(0, J - 1) * w + I], d = heights[Math.min(N, J + 1) * w + I], l = Math.hypot(a - b, 2 * CELLS, c - d); nor.push((a - b) / l, 2 * CELLS / l, (c - d) / l); }
      for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = j * q + i, b = a + 1, c = a + q, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); const m = mesh(g, this.mat, false, true); this.group.add(m);
    }
    // Far hills beyond the playable bowl
    const far = []; for (let k = 0; k < 3; k++) { const pos = [], idx = [], n = 120, R = 430 + k * 170; for (let i = 0; i <= n; i++) { const a = i / n * TAU, x = Math.sin(a) * R, z = CZ + 40 + Math.cos(a) * R, open = k ? smooth(.5, .92, -Math.cos(a)) : smooth(.22, .58, -Math.cos(a)); const h = (55 + k * 46) * (.45 + 1.1 * lerp(fbm(i * .16 + k * 9, k * 3, 4), fbm((i - n) * .16 + k * 9, k * 3, 4), smooth(n - 16, n, i))) * (1 - open) - 18 * smooth(.45, .95, open); /* and under the sea where the view is */ pos.push(x, h, z, x * 1.02, -30, CZ + 40 + Math.cos(a) * R * 1.02); if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); far.push(paint(g, ['#5d8a4a', '#557f63', '#5b8290'][k])); }
    for (const g of far) scene.add(mesh(g, toon({ key: 'hill', vc: true, side: THREE.DoubleSide, rim: 0 }), false, false));
  }
}

export class Water {
  constructor(scene, sky) {
    makeWater(); this.level = 0; const uu = this.u = { ...U, zen: sky.u.zen, mid: sky.u.mid, hor: sky.u.hor, uP: { value: new THREE.Vector4() }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, moon: sky.u.moon };
    const g = new THREE.PlaneGeometry(2600, 2600, 1, 1); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uu, transparent: true, vertexShader: 'varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GLSL + waterSrc() + `
      varying vec3 wp; uniform vec4 uP; uniform float uIn; void main(){ if(uBlK.x>0.&&uIn<.5&&wp.x>-60.&&wp.x<140.&&wp.z>-322.&&wp.z<-88.) discard; if(uP.z>0.&&max(abs(wp.x-uP.x),abs(wp.z-uP.y))<uP.z-.02) discard; float d=wp.y-bedAt(wp.xz); if(d<-.05)discard; gl_FragColor=water(wp,d,vec2(.25,.1),1.); }` })); this.mesh.position.set(0, 0, CZ); this.mesh.renderOrder = -4; /* before anything else you can see through, or it would be painted over them */ scene.add(this.mesh); this.sky = sky; uu.uIn = { value: 0 };
    // The lake and the river again, in a piece of their own that can sink when the valley dries out and rise when it fills
    { const a = new THREE.PlaneGeometry(200, 234, 50, 58); a.rotateX(-Math.PI / 2); a.translate(40, 0, -205); const m = this.lake = new THREE.Mesh(a, new THREE.ShaderMaterial({ uniforms: { ...uu, uIn: { value: 1 } }, transparent: true, fragmentShader: this.mesh.material.fragmentShader, vertexShader: GLSL + `varying vec3 wp; void main(){ vec4 w=modelMatrix*vec4(position,1.); float z=max(smoothstep(-322.,-292.,w.z)*smoothstep(82.,92.,w.x)*(1.-smoothstep(126.,140.,w.x)),smoothstep(-262.,-240.,w.z)),a=uBlA.z-uBlA.w*log(1.+distance(w.xz,uBlA.xy)/uBlK.y),b=uBlB.z-uBlB.w*log(1.+distance(w.xz,uBlB.xy)/uBlK.z); w.y-=uBlK.w*z*smoothstep(.5,4.,a)*(1.-smoothstep(1.2,5.,b)); wp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }` })); m.renderOrder = -4; m.frustumCulled = false; m.visible = false; scene.add(m); }
    // Mill stream
    const pos = [], uv = [], idx = [], c = new THREE.CatmullRomCurve3(STREAM.map(p => new THREE.Vector3(p[0], 0, p[1]))), n = 90; let y = 99;
    for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); y = Math.min(y, heightAt(p.x, p.z) + .62); if (y < .02) y = .02; for (const s of [-1, 1]) { pos.push(p.x - t.z * s * 3.4, y, p.z + t.x * s * 3.4); uv.push(s, i / n * 34); } if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    this.sq = Array.from({ length: n + 1 }, (_, i) => [(pos[i * 6] + pos[i * 6 + 3]) / 2, pos[i * 6 + 1], (pos[i * 6 + 2] + pos[i * 6 + 5]) / 2]);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx);
    this.stream = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: uu, transparent: true, side: THREE.DoubleSide, vertexShader: GLSL + 'varying vec3 wp;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.); w.y-=.78*dead(w.xz,.2,2.6,.2,2.2); wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GLSL + SKYFN + HTEX + WATERFN + `varying vec3 wp;varying vec2 vU; void main(){ float d=wp.y-hT(wp.xz).r; if(d<-.02)discard; vec3 n=normalize(cross(dFdx(wp),dFdy(wp))); float st=1.-abs(n.y); vec4 c=water(wp,d*.9,vec2(0.,0.),.8); float fl=vU.y*1.1-uTime*1.9; float s=vn(vec2(vU.x*13.+vn(vec2(vU.x*4.,fl*.8))*2.2,fl))*.7+vn(vec2(vU.x*29.,fl*2.3))*.3; float far=smoothstep(30.,110.,distance(wp,cameraPosition)); float fo=smoothstep(.70-st*2.,.86-st*2.,s)*(1.-.75*far); c.rgb=mix(c.rgb,(uAmb+uSunCol*.6)*.9,fo*.5); c.a=max(c.a,fo*.55)*smoothstep(.03,.30,wp.y); gl_FragColor=c; }` })); this.stream.renderOrder = -3; scene.add(this.stream);
  }
  // How high the water stands at a point: flat, unless there is a swell running
  lv(x, z) { const l = this.fall ? this.level - this.fall(x, z) : this.level; return this.sea ? l + this.sea.h(x, z) : l; }
  // The top of whatever water there is at a point: the sea and the pond, or the mill stream, which runs downhill and so stands higher
  top(x, z) {
    const l = this.lv(x, z); if (this.fall || x < 8 || x > 36 || z < -110 || z > 33) return l; let b = 1e9, k = 0; const S = this.sq; for (let i = 0; i < S.length; i++) { const d = (S[i][0] - x) ** 2 + (S[i][2] - z) ** 2; if (d < b) { b = d; k = i; } } if (b > 11.56) return l;
    const a = S[Math.max(0, k - 1)], c = S[Math.min(S.length - 1, k + 1)], tx = c[0] - a[0], tz = c[2] - a[2], u = clamp(((x - a[0]) * tx + (z - a[2]) * tz) / (tx * tx + tz * tz)), y = lerp(a[1], c[1], u); return y > l && y > heightAt(x, z) ? y : l;
  }
  calm() { this.sea = null; this.u.uP.value.set(0, 0, 0, 0); }
  update(dt) { const p = this.sky.cur; this.u.deep.value.copy(p.water); this.u.shal.value.copy(p.shallow); this.mesh.position.y = this.lake.position.y = this.level; this.lake.visible = this.mesh.visible && U.uBlK.value.x > 0; U.uSea.value = this.mesh.visible ? this.level + (this.sea ? .9 : .12) : -1e4; }
}
const WATERFN = RIPPLE + `uniform vec4 uGlow; uniform vec3 uGlowCol; uniform vec3 deep,shal; uniform float moon; vec2 gTilt=vec2(0.); float gRuf=1.;
float bedAt(vec2 p){ vec2 a=abs(p-vec2(${CX}.,${CZ}.)); return max(a.x,a.y)<${SIZE / 2}.?hT(p).r:-14.; }
// Hills and woods mirrored in the lake: walk the reflected ray across the height map
vec3 mirror(vec3 o,vec3 r,vec3 sky){ float t=3.; for(int i=0;i<11;i++){ t*=1.5; vec3 q=o+r*t; if(abs(q.x)>310.||q.z>110.||q.z<-505.) break; vec4 m=hT(q.xz); float wood=max(clamp(m.a,0.,1.),smoothstep(17.,25.,m.r)*.85),top=m.r+wood*(5.5+3.*vn(q.xz*.32)); if(top>q.y&&m.r>.6){ vec3 g=mix(vec3(.21,.42,.13),mix(vec3(.10,.24,.10),vec3(.20,.38,.13),vn(q.xz*.18)),wood)*grassTint(q.xz); if(uBlK.x>0.){ float dd=dead(q.xz,0.,1.6,.2,2.); g=ashen(g,dd)*(1.+.25*dd); } return mix(sky,fogged(g*(uAmb*.62+uSunCol*.42),q),smoothstep(0.,1.6,top-q.y)); } } return sky; }
// The near world mirrored in the lake: follow the ray across the last picture until something in it stands in the way
uniform sampler2D uPrev; uniform mat4 uPV; uniform vec4 uSR;
vec4 scr(vec3 q){ vec4 c=uPV*vec4(q,1.); return vec4(c.xy/max(c.w,.01)*.5+.5,c.w,0.); }
vec4 seen(vec3 o,vec3 r,float L){ const vec4 no=vec4(0.); if(uSR.x<.5) return no; int N=int(uSR.x); float t=.30+L*.012,k0=N>16?1.32:1.44,far=mix(90.,1500.,smoothstep(12.,110.,L)),k=max(k0,pow(far/t,1./float(N-1))),end=t*pow(k,float(N-1)),p=0.; vec4 s=vec4(0.); bool hit=false;
  for(int i=0;i<20;i++){ if(i>=N) break; s=scr(o+r*t); if(s.z<.15||s.x<0.||s.x>1.||s.y>1.||s.y<0.) return no; float z=texture2D(uPrev,s.xy).a,g=s.z-z; if(g>.02+.004*z&&g<(t-p)*1.5+.6){ hit=true; break; } p=t; t=t*k+.12; }
  if(!hit) return no; float a=p,b=t; for(int i=0;i<4;i++){ float m=(a+b)*.5; vec4 q=scr(o+r*m); if(q.z-texture2D(uPrev,q.xy).a>.02) { b=m; s=q; } else a=m; }
  vec4 c=texture2D(uPrev,s.xy); vec2 e=smoothstep(vec2(0.),vec2(.10,.07),s.xy)*smoothstep(vec2(1.),vec2(.90,.90),s.xy); float w=e.x*e.y*smoothstep(1.4+b*.12,.5+b*.05,s.z-c.a)*uSR.y*smoothstep(end*.95,end*.35,b); return vec4(c.rgb,w); }
vec4 water(vec3 wp,float d,vec2 flow,float sc){ vec3 vd=wp-cameraPosition; float L=length(vd); vd/=L; float t=uTime,dp=max(d,0.); vec2 p=wp.xz;
  // The lean of the surface: four sizes of ripple, livelier where gusts touch down, quieter in the shallows
  float gust=smoothstep(.30,.72,vn(p*vec2(.021,.034)+vec2(t*.055,t*.03))); float ruf=(.46+.62*gust)*(.55+.45*min(uWind,2.4))*gRuf*mix(.45,1.,smoothstep(.0,1.6,dp)); vec2 g=ripples(p*sc)*ruf*.62; vec3 n=normalize(vec3(g.x+gTilt.x,1.,g.y+gTilt.y));
  if(uWet>.02&&L<60.){ float fade=1./(1.+L*.018); for(int i=0;i<2;i++){ vec2 q=p*(.9+float(i)*.45)+float(i)*7.3; vec2 c=floor(q),f=fract(q)-.5; float r=h21(c+float(i)*13.),tt=fract(t*(.8+r*.5)+r*9.); vec2 o=f-(vec2(h21(c+5.),h21(c+8.))-.5)*.5; float dd=length(o); float w=sin((dd-tt*.45)*50.)*smoothstep(.06,0.,abs(dd-tt*.45))*(1.-tt)*step(r,uWet*.9); n.xz+=o/max(dd,.02)*w*.55*fade; } n=normalize(n); }
  // What is mirrored. Far off, the ripples are too small to see one by one, so the mirror is stretched and dulled instead
  vec3 lit=uAmb*.62+uSunCol*.42; float sg=.10+.16*ruf*smoothstep(6.,90.,L),cs=max(dot(-vd,n),.0),fr=.022+.978*pow(1.-cs,5.*exp(-1.7*sg))/(1.+9.*pow(sg,1.5)); vec3 r=reflect(vd,n); r.y=abs(r.y)+.02+sg*.12; r=normalize(r); float got=0.; vec3 sky=skyGrad(r); { float kk=mix(.40,.13,smoothstep(5.,60.,L)); vec3 nm=normalize(vec3(n.x*kk,1.,n.z*kk)),m=reflect(vd,nm); m.y=max(abs(m.y),.012); m=normalize(m); sky=mirror(wp,m,sky); vec4 s4=seen(wp,m,L); sky=mix(sky,s4.rgb,s4.a); got=s4.a; }
  // Light that goes in: soaked up by depth, scattered back greener where a ripple stands up against it
  vec3 ab=exp(-dp*vec3(.62,.30,.22)); vec3 body=mix(deep*.86,shal,ab)*lit; float murk=uBlK.x<=0.?0.:dead(p,.2,2.4,.3,2.6)*smoothstep(-318.,-286.,p.y); if(murk>.001) body=mix(body,mix(vec3(.060,.058,.062),vec3(.16,.148,.138),ab.g)*lit,murk*.92); float hh=texture2D(uRip,p*.041+vec2(t*.006)).b; body+=shal*lit*(.10+.55*pow(max(dot(vd,vec3(uSunDir.x,.0,uSunDir.z)),0.),3.))*max(dot(n.xz,-vd.xz)+.02,0.)*1.1*(.5+hh); body*=.90+.22*hh;
  { vec2 q=p*.19+n.xz*.10,w=vec2(t*.013,t*.009); q+=.045*(texture2D(uLace,p*.07-w*.6).ba-.5); float a=texture2D(uLace,q*.62+w).b,b=texture2D(uLace,q*.80-w.yx*1.3+.31).b,c1=texture2D(uLace,q*1.33+w.yx*1.6+.6).b; float ca=pow(clamp(1.-abs(a-b)*2.6,0.,1.),6.)*.75+pow(clamp(1.-abs(b-c1)*2.4,0.,1.),7.)*.55; body+=(shal*.6+.30)*uSunCol*ca*exp(-dp*.55)*smoothstep(.03,.4,dp)*.62*(1.-uWet)*smoothstep(80.,16.,L); }
  if(murk>.001) sky*=mix(1.,.52,murk); vec3 c=mix(body,sky,clamp(fr*1.05+.045+got*.16*(1.-fr),0.,.96));
  // The sun: a hard spark on every facet that catches it, spreading into a glittering road
  { float pw=mix(moon>.5?260.:620.,moon>.5?60.:90.,smoothstep(4.,120.,L)); vec3 hv=normalize(uSunDir-vd); float sp=pow(max(dot(n,hv),0.),pw)*mix(3.2,1.15,smoothstep(4.,120.,L)); c+=min(uSunCol,vec3(1.3))*sp*(moon>.5?1.1:1.)*smoothstep(.0,.2,uSunDir.y+.1)*(1.-uWet*.8); }
  c*=mix(.40,1.,mothShade(wp.xz)); vec3 ld=uLamp.xyz-wp; float lp=uLamp.w/(1.+dot(ld,ld)*.02)*pow(max(dot(normalize(ld),normalize(reflect(vd,n))),0.),9.); c+=uLampCol*lp*2.4;
  if(uGlow.w>.001){ vec3 gd=uGlow.xyz-wp; float gl=length(gd); gd/=gl; vec3 h=gd-vd; vec2 sl=h.xz/max(h.y,.02)-n.xz/n.y*.8; float q=dot(sl,sl); c+=uGlowCol*uGlow.w*(exp(-q/.012)*.85+exp(-q/.09)*.22)*(.35+.65*fr)*(.55+.9*hh)*smoothstep(1400.,200.,gl); }
  // Two headlamps laid across the water: broad pools that run together ahead, broken up by every ripple that faces them
  if(uHead.w>.01){ vec2 hr=wp.xz-uHead.xz; float al=dot(hr,uHdir),sd=abs(dot(hr,vec2(-uHdir.y,uHdir.x))); if(al>.2&&al<64.){ float wd=.45+al*.105,pl=bump((sd-.42-al*.035)/wd)*smoothstep(.3,3.,al)*smoothstep(60.,10.,al)*uHead.w; vec3 hd=normalize(vec3(uHdir.x,-.10,uHdir.y)),rv=reflect(hd,n); float fw=max(dot(n,-hd),0.),gt=pow(max(dot(rv,-vd),0.),14.); c+=vec3(1.,.74,.40)*pl*(.10+.80*fw+1.2*gt)*(.55+.9*hh)*mix(.55,1.,smoothstep(2.,12.,al)); } }
  // The edge: a thin sheet slides up the sand and draws back, leaving its lace behind
  float nz=fb(p*.32+t*.02),sw=.5+.5*sin(t*.62+nz*9.+dot(p,vec2(.05,.03))),lap=dp+(nz-.5)*.30; float cov=smoothstep(.10+.22*sw,.0,lap)*.95+smoothstep(.55+.35*sw,.12,lap)*(.30+.25*(1.-sw)); vec2 fq=p*.17+g*.05+vec2(t*.006,-t*.004); float foam=foamAt(fq,clamp(cov,0.,1.))*smoothstep(170.,60.,L)*min(gRuf,1.); vec3 fcol=min(lit*(1.0+.30*texture2D(uLace,fq*1.7).b),vec3(1.02,1.03,1.05)); foam*=1.-murk; c=mix(c,fcol,foam*.88);
  c+=uFlash*fr*.8; float al=clamp((1.-ab.g*.98)*1.05+fr*.55+foam*.8+smoothstep(.8,3.2,d)*.35+murk*smoothstep(.0,.5,d),0.,1.)*smoothstep(-.05,.04,d); c=fogged(c,wp); { float up=max(-vd.y,0.),hz=smoothstep(140.,900.,L)*exp(-up*17.); if(hz>.004){ vec3 q=normalize(vec3(vd.x,0.,vd.z)); c=mix(c,mix(skyGrad(q),mix(uFogCol,uFogSun,pow(max(dot(q,uSunDir),0.),5.)),.5),hz*.94); } } return vec4(c,al); }`;
export const waterSrc = () => SKYFN + HTEX + WATERFN;

// Nobody gets lost in the flowers. Between the camera and each person there is a line of sight: whatever grows there lies down just far enough
// to stay underneath it, parting to either side. Close to the lens it also stays below eye level while somebody is playing
const SEE = `uniform vec4 uSee[3]; uniform float uLow, uMeadow;
// Only the integer tile changes as the camera moves. Each root stays at the
// same world coordinate until it has faded out at the edge of the tile.
vec2 plantRoot(vec2 seed){ return (seed-.5-floor(seed-uC/uL))*uL; }
float grow(float seed, float cover){ return smoothstep(0.,.07,cover-seed*.93); }
float seeCap(vec3 f,out vec2 sd){ float cap=9.; sd=vec2(0.); vec3 C=cameraPosition; vec2 a=f.xz-C.xz; for(int i=0;i<3;i++){ if(uSee[i].w<.01) continue; vec2 b=uSee[i].xz-C.xz; float L=max(length(b),.2),t=dot(a,b)/(L*L); vec2 o=a-b*t; float r=length(o),w=.30+.34*clamp(t,0.,1.); float k=(1.-smoothstep(w,w+.55,r))*(1.-smoothstep(1.+.30/L,1.+1.0/L,t))*smoothstep(-.4/L,.1/L,t)*uSee[i].w; if(k<=0.) continue; float c=max(mix(C.y-.16,uSee[i].y,clamp(t,0.,1.))-f.y,.10); cap=min(cap,c+(1.-k)*(1.-k)*2.6); sd+=o/max(r,.08)*k; }
  float d=length(a); if(uLow>0.) cap=min(cap,max(C.y-.12-.15*d-f.y,.14)+smoothstep(2.6,4.4,d)*4.+(1.-uLow)*9.); return cap; }
`;
// Grass and flowers: a tile of instances that wraps around the camera and reads the height texture.
export class Meadow {
  constructor(scene, tint) {
    this.scene = scene; const RG = rng(5), rg = (a, b) => a + (b - a) * RG();
    // A tuft of curved blades. uv.y runs up the blade, uv.x is that blade's own number, normals lean a little so light breaks up
    const tuft = (n, segs, w, spread, curl) => { const p = [], nr = [], uv = []; for (let i = 0; i < n; i++) { const a = i * 2.39996 + rg(-.4, .4), r = spread * Math.sqrt((i + .3) / n), x = Math.cos(a) * r, z = Math.sin(a) * r, y = rg(0, TAU), cx = Math.cos(y), cz = Math.sin(y), h = rg(.62, 1.1), c = curl * rg(.4, 1.3), id = RG(), W = w * rg(.75, 1.2);
      const at = t => { const o = c * t * t, k = W * (1 - t * t * .55) * (t < .999 ? 1 : 0); return [[x - cx * k - cz * o, h * t * (1 - .16 * c * t), z - cz * k + cx * o], [x + cx * k - cz * o, h * t * (1 - .16 * c * t), z + cz * k + cx * o]]; };
      for (let j = 0; j < segs; j++) { const t0 = j / segs, t1 = (j + 1) / segs, [A, B] = at(t0), [D, E] = at(t1), last = j === segs - 1, f = (v, t) => { p.push(...v); uv.push(id, t); const l = [-cz * .5, 1, cx * .5], L = Math.hypot(...l); nr.push(l[0] / L, l[1] / L, l[2] / L); }; f(A, t0); f(B, t0); f(E, t1); if (!last) { f(A, t0); f(E, t1); f(D, t1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
    this.forward = new THREE.Vector3();
    this.uMeadow = { value: 1 };
    this.uC = { value: new THREE.Vector2() }; this.uL = { value: 60 }; this.sets = [];
    // Three rings: fine curved tufts at your feet, simpler ones behind, broad wisps on the far slopes. Each starts where the last one thins out.
    this.rings = [[tuft(5, 3, .017, .16, .5), 'a'], [tuft(6, 1, .030, .34, .34), 'b'], [tuft(5, 1, .085, .8, .3), 'c']].map(([geo, id], i) => { const uC = { value: new THREE.Vector2() }, uL = { value: 0 }; return { geo, uC, uL, i }; });
    this.tiles = [...this.rings, { uC: this.uC, uL: this.uL }];
    // Every vertex of a tuft shares g. Reject empty instances before doing
    // the wind, character clearance, bending and colour calculations.
    const empty = 'if(g<=.02){gl_Position=vec4(2.,2.,2.,1.);return;}';
    this.rings.forEach((r, i) => { const inn = i ? this.rings[i - 1] : null; r.mat = toon({ key: 'grass' + (i ? 'far' : ''), side: THREE.DoubleSide, soft: true, rim: 0, back: .34, uniforms: { uMeadow: this.uMeadow, uC: r.uC, uL: r.uL, uCi: inn ? inn.uC : { value: new THREE.Vector2() }, uLi: inn ? inn.uL : { value: 0 } }, vhead: 'attribute vec4 aO;varying vec3 vG;uniform vec2 uC,uCi;uniform float uL,uLi;' + HTEX + ZGL + SEE, fhead: 'varying vec3 vG;', vert: `
      { vec2 b=plantRoot(aO.xy); vec4 m=hT(b); float d=distance(b,uC); float g=m.b*step(aO.z*.92,m.b)*(1.-smoothstep(uL*.36,uL*.5,d)); ${i ? 'g*=smoothstep(uLi*.34,uLi*.47,distance(b,uCi));' : ''} ${empty} float rg=1.,wi=0.; if(uBlK.x>0.){ float q9=fract(aO.z*57.3+aO.w*13.1); wi=step(q9,.16); rg=regrow(b,.05+q9*.75); rg=max(rg,wi*.5*dead(b,.2,1.,.0,.6)); if(rg<.012){ gl_Position=vec4(2.,2.,2.,1.); return; } } float cl=vn(b*.75+3.7),hh=(.30+.42*aO.w)*(.45+.75*m.b)*(.62+.5*fb(b*.12)+.38*cl); { float n=zn(b); hh*=1.-.5*max(z_nemo(b,n),max(z_cosmos(b,n)*.5,max(z_lav(b,n)*.6,z_lily(b,n)*.5))); hh*=1.+.35*z_pampas(b,n); } hh*=1.+uTall.w*smoothstep(uTall.z,uTall.z*.62,distance(b,uTall.xy)+(vn(b*.11)-.5)*14.)*(.55+.75*vn(b*.21+4.)); hh*=rg; hh*=1.-.86*uFlat.w*smoothstep(uFlat.z,uFlat.z*.72,distance(b,uFlat.xy)+(vn(b*2.3)-.5)*.5); vec2 sd; float hc=seeCap(vec3(b.x,m.r,b.y),sd)*(.84+.22*aO.w),lie=1.-min(1.,hc/max(hh,.05)); hh=min(hh,hc);
        float a=aO.z*40.,ca=cos(a),sa=sin(a); vec3 q=vec3(position.x*ca-position.z*sa,position.y*hh,position.x*sa+position.z*ca); q.xz*=(.55+.6*hh)*${i === 2 ? '1.15' : '1.'};
        float k=uv.y*uv.y; float gu=gustAt(b),lg=vn(b*.55+9.)*6.2832; vec2 wd=vec2(.932,.362)*(gu*1.05-.16)*uWind+vec2(sin(uTime*2.3+b.x*1.7+uv.x*9.),cos(uTime*1.9+b.y*1.5+uv.x*7.))*.07*(.5+uWind*.5); vec2 lean=vec2(cos(lg),sin(lg))*.30;
        vec2 aw=b-uPlayer.xz; float pd=length(aw); vec2 psh=aw/max(pd,.05)*smoothstep(.95,.1,pd)*.9*step(abs(m.r-uPlayer.y),1.2); vec2 bend=(wd+lean+psh+sd*lie*1.1)*k; { float bl=length(bend); bend*=(bl<.55?1.:(.55+.55*(1.-exp(-(bl-.55)*1.3)))/bl); } q.xz+=bend*hh; q.y-=min(dot(bend,bend)*.42,.62)*hh*uv.y;
        q*=uMeadow*smoothstep(.02,.2,g)*smoothstep(.55,1.5,distance(cameraPosition,vec3(b.x,m.r+hh*.6,b.y)));
        transformed=vec3(b.x,m.r-.03,b.y)+q;
        float n1=fb(b*.05),n2=fb(b*.35+3.); vec3 c=mix(vec3(.105,.29,.10),vec3(.275,.50,.155),smoothstep(.3,.7,n1)); c=mix(c,vec3(.50,.63,.25),smoothstep(.55,.85,n2)*.45); c*=grassTint(b); c=mix(c,vec3(.80,.62,.16),z_ginkgo(b,zn(b))*.6); c=mix(c,vec3(.62,.30,.12),z_maple(b,zn(b))*.5); c=mix(c,vec3(.66,.60,.30),z_pampas(b,zn(b))*.7); float tn=.84+.32*uv.x; vG=mix(c*.50,c*1.22+vec3(.045,.05,0.),smoothstep(0.,.95,uv.y))*tn; vG=mix(vG,vec3(.88,.84,.42)*grassTint(b)*uv.y,.3*step(.93,fract(uv.x*7.+aO.w))); vG*=1.+(.10+.42*uv.y)*sheen(b)-.05; vG+=vec3(1.,.72,.3)*wedge(b)*uv.y; if(uBlK.x>0.){ float dg=dead(b,.0,1.,.0,.9); vG=mix(vG,mix(vec3(.150,.125,.110),vec3(.44,.385,.315),uv.y)*(.75+.5*uv.x),dg); vG=mix(vG,vG*1.25+vec3(.20,.24,.03)*uv.y,flow(b)*.8); vG+=vec3(.85,.80,.50)*ebb(b)*uv.y*.30; } }`, frag: 'diffuseColor.rgb=vG;' }); });
    // Wildflowers cut from a painted atlas: open faces on thin stems, and tall spires with whorled leaves
    const WU = (g, i) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, ((i % 4) + .02 + u.getX(k) * .96) / 4, ((i < 4 ? 1 : 0) + .02 + u.getY(k) * .96) / 2); return g; };
    const stalk = (h, w, bx, bz) => { const l = []; for (const y of [0, Math.PI / 2]) { const g = WU(new THREE.PlaneGeometry(w, h, 1, 3), 7), p = g.attributes.position; g.translate(0, h / 2, 0); g.rotateY(y); for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setXYZ(i, p.getX(i) + bx * t * t, p.getY(i), p.getZ(i) + bz * t * t); } l.push(g); } return l; };
    const face = (cell, r, x, y, z, tx, tz, cup) => { const g = WU(new THREE.PlaneGeometry(r * 2, r * 2, 2, 2), cell), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const e = Math.hypot(p.getX(i), p.getY(i)) / r; p.setZ(i, cup * r * Math.min(e, 1.15)); } g.rotateX(-Math.PI / 2); g.rotateY(rg(0, TAU)); return place(g, x, y, z, tx, 0, tz); };
    const blooms = (n, cell, r, h0, h1, R0, cup, leafy) => { const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rg(0, 1), q = R0 * Math.sqrt((i + .2) / n), x = Math.cos(a) * q, z = Math.sin(a) * q, h = rg(h0, h1), bx = rg(-.09, .09), bz = rg(-.09, .09); for (const s of stalk(h, .013, bx, bz)) l.push(place(s, x, 0, z)); l.push(face(cell, r * rg(.82, 1.15), x + bx, h, z + bz, rg(.05, .55), rg(-.35, .35), cup)); if (leafy) l.push(place(WU(new THREE.PlaneGeometry(.2, .2), 5), x, .06, z, -1.2, a, 0)); } return flat(l); };
    const spires = (n, cell, w, h0, h1, R0) => { const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rg(0, 1), q = R0 * Math.sqrt((i + .2) / n), x = Math.cos(a) * q, z = Math.sin(a) * q, h = rg(h0, h1), bx = rg(-.08, .08), bz = rg(-.08, .08); for (const s of stalk(h * .5, .016, bx * .3, bz * .3)) l.push(place(s, x, 0, z)); for (const y of [0, Math.PI / 3, Math.PI / 1.5]) { const g = WU(new THREE.PlaneGeometry(w, h * .72, 1, 3), Array.isArray(cell) ? cell[i % cell.length] : cell), p = g.attributes.position; g.translate(0, h * .36, 0); g.rotateY(y + a); for (let k = 0; k < p.count; k++) { const t = p.getY(k) / h; p.setXYZ(k, p.getX(k) + bx * (.3 + t * t), p.getY(k), p.getZ(k) + bz * (.3 + t * t)); } l.push(place(g, x, h * .30, z)); } for (let k = 0; k < 2; k++) l.push(place(WU(new THREE.PlaneGeometry(.3, .3), 5), x, h * (.1 + k * .13), z, -1.25 + k * .3, a + k * 2, 0)); } return flat(l); };
    const flat = l => { const g = merge(l), N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); return g; };
    const F = [[blooms(4, 0, .058, .30, .50, .22, .12), .30, .0, 1.5], [blooms(3, 1, .072, .32, .52, .2, .42), .7, 5.1, .7], [spires(2, 0, .27, .72, 1.0, .20), .5, 9.3, 1, 1], [spires(2, [2, 1], .30, .85, 1.25, .24), .62, 13.7, .6, 1], [blooms(5, 4, .036, .22, .40, .2, .3), .42, 21.3, 1.1]];
    const top = g => { g.computeBoundingBox(); return g.boundingBox.max.y.toFixed(3); };
    this.uw = F.map(() => ({ value: 1 })); this.flowers = F.map(([geo, th, off, dens, sp], k) => ({ geo, dens, uw: this.uw[k], mat: toon({ key: 'flower' + k, map: sp ? tex.spire : tex.wilds, alphaTest: .4, vc: true, side: THREE.DoubleSide, soft: true, rim: .06, back: .3, uniforms: { uMeadow: this.uMeadow, uC: this.uC, uL: this.uL, uW: this.uw[k] }, vhead: 'attribute vec4 aO;uniform vec2 uC;uniform float uL,uW;' + HTEX + ZGL + SEE, vert: `
      { vec2 b=plantRoot(aO.xy); vec4 m=hT(b); float d=distance(b,uC); float cl=max(uW,wave(b))*(1.-.85*fieldTint(b).a)*smoothstep(${th.toFixed(2)},${(th + .14).toFixed(2)},fb(b*.07+${off.toFixed(1)})*.75+vn(b*.45+${off.toFixed(1)})*.4); float pn=distance(b,uPlayer.xz),nr=smoothstep(5.5+aO.w*2.,1.2,pn)*uJoy.x,own=grow(aO.z,cl); cl=max(cl,nr*.55*step(aO.z,.34)*(1.-.85*fieldTint(b).a)); float g=m.b*cl*step(.3,m.b)*grow(aO.z,cl)*(1.-smoothstep(uL*.4,uL*.5,d)); ${empty} float s=(.75+.6*aO.w)*uMeadow*smoothstep(.02,.25,g)*smoothstep(.7,2.6,distance(vec3(b.x,m.r+.45,b.y),cameraPosition)); s*=mix(nr*nr*(3.-2.*nr),1.+.30*nr,own)*(1.-.45*uJoy.y*smoothstep(7.,1.5,pn)); s*=1.+${sp ? '.36' : '.70'}*uTall.w*smoothstep(uTall.z,uTall.z*.62,distance(b,uTall.xy)); s*=1.-.9*uFlat.w*smoothstep(uFlat.z*.72,uFlat.z*.5,distance(b,uFlat.xy)); if(uBlK.x>0.){ s*=max(regrow(b,1.1+aO.w*1.5),0.); if(s<.01){ gl_Position=vec4(2.,2.,2.,1.); return; } } vec2 sd; float hc=seeCap(vec3(b.x,m.r,b.y),sd)*(.9+.2*aO.w),H=${top(geo)},f=clamp(hc/max(H*s,.01),0.,1.); s*=sqrt(f); float sink=max(0.,H*s-hc);
        float a=aO.z*40.; vec3 q=position*s; q.y-=sink; q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz; float gust=gustAt(b); vec2 aw=b-uPlayer.xz; float pd=length(aw); q.xz+=(vec2(.55,.2)*(gust-.2)*min(uWind,1.5)*.6+vec2(sin(uTime*2.+b.x),cos(uTime*1.7+b.y))*.05+aw/max(pd,.05)*smoothstep(1.,.1,pd)*.6+sd*(1.-f)*.5)*max(q.y,0.);
        transformed=vec3(b.x,m.r-.02,b.y)+q; }` }) }));
    // One-colour fields: small bunches cut from the bloom atlas, planted only inside their zones
    const RB = rng(31), rb = (a, b) => a + (b - a) * RB(), cell = (g, i) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, ((i % 4) + .02 + u.getX(k) * .96) / 4, ((i < 4 ? 1 : 0) + .02 + u.getY(k) * .96) / 2); return g; };
    const bunch = (n, c, R, h0, h1, w, hh, face, stemW = .014) => { const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rb(0, 1), r = R * Math.sqrt((i + .4) / n), x = Math.cos(a) * r, z = Math.sin(a) * r, h = rb(h0, h1), y = rb(0, TAU), lx = rb(-.06, .06), lz = rb(-.06, .06); const st = cell(new THREE.PlaneGeometry(stemW, h), 7); st.translate(0, h / 2, 0); st.rotateY(y); l.push(place(st, x, 0, z, lz, 0, -lx)); for (let k = 0; k < (face ? 1 : 2); k++) { const s = rb(.85, 1.2), q = cell(new THREE.PlaneGeometry(w * s, hh * s), Array.isArray(c) ? c[i % c.length] : c); if (face) q.rotateX(-1.05); else q.translate(0, hh * s * .36, 0); q.rotateY(y + k * Math.PI / 2); l.push(place(q, x + lx * h, h, z + lz * h, face ? lz : 0, 0, face ? -lx : 0)); } } const g = merge(l), N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); return g; };
    const plume = () => { const l = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, L = rb(.95, 1.5), y = rb(0, TAU), g = cell(new THREE.PlaneGeometry(.24, .62, 1, 3), 6); { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) + .31; p.setXYZ(k, p.getX(k), t - t * t * .28, t * t * .5); } } l.push(place(cell(new THREE.PlaneGeometry(.014, L), 7), Math.cos(a) * .1, L / 2, Math.sin(a) * .1, 0, y), place(g, Math.cos(a) * .1, L - .06, Math.sin(a) * .1, 0, y)); } for (let i = 0; i < 9; i++) { const g = cell(new THREE.PlaneGeometry(.03, rb(.6, 1), 1, 3), 7), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) + .45; p.setXYZ(k, p.getX(k) * (1.1 - t * .8), t * .9, t * t * .42); } l.push(place(g, 0, 0, 0, 0, i * .7 + rb(0, .5))); } const g = merge(l), N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); return g; };
    // Rapeseed: branching stems, each carrying a domed head of little four-petalled flowers with buds in the middle
    const rape = () => { bunch(5, 2, .34, .5, .85, .24, .24, false); const l = [], K = rng(313), k = (a, b) => a + (b - a) * K(); for (let i = 0; i < 5; i++) { const a = i * 2.4 + k(0, 1), r = .36 * Math.sqrt((i + .4) / 5), x = Math.cos(a) * r, z = Math.sin(a) * r, h = k(.5, .92), y = k(0, TAU), lx = k(-.07, .07), lz = k(-.07, .07), w = k(.85, 1.15), st = cell(new THREE.PlaneGeometry(.013, h), 7); st.translate(0, h / 2, 0); st.rotateY(y); l.push(place(st, x, 0, z, lz, 0, -lx));
      for (let j = 0; j < 2; j++) { const q = cell(new THREE.PlaneGeometry(.21 * w, .23 * w), 4); q.translate(0, .035, 0); q.rotateY(y + j * Math.PI / 2); l.push(paint(place(q, x + lx * h, h, z + lz * h), '#fff', (c, X, Y) => c.setScalar(.70 + .34 * clamp((Y - h + .06) * 5)))); }
      const t = cell(new THREE.PlaneGeometry(.20 * w, .20 * w), 3); t.rotateX(-Math.PI / 2 + k(-.3, .3)); t.rotateY(y); l.push(paint(place(t, x + lx * h, h + .085, z + lz * h), '#ffffff')); if (i % 2) { const q = cell(new THREE.PlaneGeometry(.13, .14), 4); q.rotateY(y + 1); l.push(paint(place(q, x + Math.cos(y) * .09, h * .74, z + Math.sin(y) * .09), '#d8d8d8')); } }
      const g = merge(l), N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); return g; };
    const FF = [['canola', rape(), 3.4], ['nemo', bunch(9, 1, .36, .1, .22, .15, .15, true, .01), 4], ['cosmos', bunch(6, [0, 0, 4, 0, 0, 0], .38, .32, .62, .19, .19, true), 3.4], ['lily', bunch(4, 3, .32, .34, .58, .32, .3, false), 3], ['lav', bunch(9, 5, .34, .2, .4, .13, .34, false, .01), 3.2], ['pampas', plume(), 1.9]];
    this.fields = FF.map(([z, geo, dens]) => ({ geo, dens, zone: z, mat: toon({ key: 'field' + z, map: z === 'canola' ? tex.spire : tex.blooms, vc: true, alphaTest: .42, side: THREE.DoubleSide, soft: true, rim: .06, back: z === 'pampas' ? .9 : z === 'canola' ? .12 : .32, uniforms: { uMeadow: this.uMeadow, uC: this.uC, uL: this.uL }, vhead: 'attribute vec4 aO;uniform vec2 uC;uniform float uL;' + HTEX + ZGL + SEE, vert: `
      { vec2 b=plantRoot(aO.xy); vec4 m=hT(b); float d=distance(b,uC); float zf=z_${z}(b,zn(b)); float g=smoothstep(.2,.5,m.b+.25*clamp(m.a,0.,1.))*(1.-smoothstep(.1,.4,m.g))*grow(aO.z*.9+.05,zf)*(1.-smoothstep(uL*.42,uL*.5,d))*step(0.,m.a+.01); ${empty} float s=(.8+.5*aO.w)*uMeadow*smoothstep(.02,.3,g)*smoothstep(.6,2.2,distance(vec3(b.x,m.r+.45,b.y),cameraPosition)); s*=1.-.94*uFlat.w*smoothstep(uFlat.z*1.15,uFlat.z*.85,distance(b,uFlat.xy)); if(uBlK.x>0.){ s*=max(regrow(b,.9+aO.w*1.7),0.); if(s<.01){ gl_Position=vec4(2.,2.,2.,1.); return; } } vec2 sd; float hc=seeCap(vec3(b.x,m.r,b.y),sd)*(.9+.2*aO.w),H=${top(geo)},f=clamp(hc/max(H*s,.01),0.,1.); s*=sqrt(f); float sink=max(0.,H*s-hc);
        float a=aO.z*40.; vec3 q=position*s; q.y=max(q.y-sink,-.3); q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz; float gust=gustAt(b); vec2 aw=b-uPlayer.xz; float pd=length(aw); float k=q.y*q.y*${z === 'pampas' ? '.62' : '.9'}+q.y*.12; q.xz+=(vec2(.92,.36)*(gust*1.25-.25)*min(uWind,1.4)*.8+vec2(sin(uTime*2.2+b.x*1.7),cos(uTime*1.8+b.y*1.3))*.09+aw/max(pd,.05)*smoothstep(1.1,.1,pd)*1.2+sd*(1.-f)*.6)*k; q.y-=k*gust*.22;
        transformed=vec3(b.x,m.r-.02,b.y)+q; }`, frag: `diffuseColor.rgb*=${z === 'pampas' ? 'vec3(1.25,1.08,.86)' : z === 'canola' ? 'vec3(.98,.95,.9)' : 'vec3(1.05)'};` }) }));
  }
  build(ng, nFlower, L, near, far) {
    for (const m of this.sets) { this.scene.remove(m); m.geometry.dispose(); } this.sets = []; this.uL.value = L; const R = rng(77); [near, L, far].forEach((l, i) => this.rings[i].uL.value = l);
    const mk = (geo, mat, n, zone, wild) => { const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = mesh(g, mat, false, true); m.frustumCulled = false; m.userData.zone = zone; m.userData.wild = wild; this.scene.add(m); this.sets.push(m); };
    this.rings.forEach((r, i) => { if (ng[i]) mk(r.geo, r.mat, ng[i]); }); for (const f of this.flowers) mk(f.geo, f.mat, Math.round(nFlower * f.dens), null, f.uw); for (const f of this.fields) mk(f.geo, f.mat, Math.round(nFlower * f.dens), f.zone);
  }
  stage(f, wild, waving) { this.zf = f; wild.forEach((w, i) => this.uw[i].value = w); this.waving = waving; }
  update(cam, anchor) {
    const c = cam.position;
    // Fade to the terrain's painted field colours instead of hiding every
    // tuft at once when an aerial shot passes the old height limit.
    this.uMeadow.value = smooth(60, 40, c.y - heightAt(c.x, c.z));
    if (!this.uMeadow.value) {
      for (const m of this.sets) m.visible = false;
      return;
    }
    const d = this.forward;
    if (!anchor) cam.getWorldDirection(d);
    const dx = anchor ? anchor.x - c.x : d.x, dz = anchor ? anchor.z - c.z : d.z;
    const dist = hyp(dx, dz);
    for (const ring of this.tiles) {
      // Keep each ring still around the subject where its extent permits.
      // Long tracks keep near coverage and overhead views have no yaw flip.
      const reach = ring.uL.value * .36;
      const t = anchor ? Math.min(1, reach / Math.max(dist, .001)) : reach / Math.max(dist, .35);
      ring.uC.value.set(c.x + dx * t, c.z + dz * t);
    }
    const centre = this.uC.value, radius = this.uL.value * .5;
    // Bound regrow() over the whole flower tile. Keep the grass rings
    // for dry stubble and leave every partially growing tile intact.
    const a = U.uBlA.value, b = U.uBlB.value, k = U.uBlK.value;
    let barren = false;
    if (k.x > 0) {
      const far = hyp(centre.x - a.x, centre.y - a.y) + radius;
      const near = Math.max(0, hyp(centre.x - b.x, centre.y - b.y) - radius);
      // blN is bounded by 1.25. Flower lags range from .9 to 2.6 s.
      const goneMin = a.z - a.w * Math.log1p(far / k.y) - 1.25;
      const bornMax = b.z - b.w * Math.log1p(near / k.z) + .75;
      barren = goneMin >= 1.5 + 2.6 * .4 && bornMax <= .9;
    }
    for (const m of this.sets) {
      const { zone: z, wild } = m.userData;
      // Even an inactive flower can bloom in a wave or near Tansy.
      if ((barren && (z || wild)) || (wild?.value === 0 && !U.uWave.value.z && !U.uJoy.value.x)) {
        m.visible = false;
        continue;
      }
      // Bound the actual flower tile, including the full noisy zone rim
      // (1.12 + .25). Cull only when the two cannot overlap.
      m.visible = !z || this.zf?.[z] !== 0 && ZONES[z].some(([x, y, rx, ry]) => {
        const dx = Math.max(0, Math.abs(centre.x - x) - 1.37 * rx);
        const dy = Math.max(0, Math.abs(centre.y - y) - 1.37 * ry);
        return dx * dx + dy * dy < radius * radius;
      });
    }
  }
}
