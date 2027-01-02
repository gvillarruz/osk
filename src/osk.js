// Osk, the leaf-scaled guardian: one skinned body from nose to tail, five hundred overlapping leaves,
// soft cream fur, floppy ears and a face that can smile, worry, doze and light up.
import * as THREE from 'three';
import { toon, tex, paint, merge, mesh, place, tube, ball, cyl, outline, U, GLSL } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth, rng, col, hyp } from './util.js';
import { VOX, curve } from './voice.js';
import { Skin, ink, lock, fixN, KNEE, HAIRV, HAIRF } from './people.js';
const R = rng(23), rr = (a, b) => a + (b - a) * R(), PI = Math.PI;
// When he does not want to be seen he takes the colours of whatever he is lying on. The same sums paint the moss that grows over him, so the two run together
export const CAMO = { uCamo: { value: 0 }, uMossT: { value: null }, uMossM: { value: new THREE.Vector3(1, 1, 1) } };
export const CAMH = `uniform float uCamo;uniform sampler2D uMossT;uniform vec3 uMossM;
// Laid on from three sides, so that nothing smears down a slope
float tri(vec3 w,vec3 a,float s){ return vn(w.xz*s)*a.y+vn(w.xy*s+3.)*a.z+vn(w.zy*s+7.)*a.x; }
vec3 facing(vec3 w){ vec3 a=abs(normalize(cross(dFdx(w),dFdy(w)))); a=pow(a,vec3(3.)); return a/(a.x+a.y+a.z); }
vec3 floorTone(vec3 w,vec3 a){ float n=fb((w.xz+w.y*vec2(.5,.4))*.35+3.); vec3 m=(texture2D(uMossT,w.xz*.2).rgb*a.y+texture2D(uMossT,w.xy*.2+.3).rgb*a.z+texture2D(uMossT,w.zy*.2+.6).rgb*a.x)/uMossM; return mix(vec3(.17,.27,.10),vec3(.34,.38,.13),smoothstep(.35,.7,n))*mix(vec3(1.),m,.92)*mix(vec3(1.),grassTint(w.xz),.8); }
vec3 mossy(vec3 w){ vec3 a=facing(w),f=floorTone(w,a); f*=.72+.50*tri(w,a,5.2); return mix(f,vec3(.60,.30,.10),smoothstep(.66,.76,tri(w,a,3.7))*.5); }
`;
const HID = '{ if(uCamo>.004){ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)),e=smoothstep(0.,.3,uCamo*1.3-vn(vWP.xz*1.7+vWP.y)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,floorTone(vWP,facing(vWP))*(.52+1.45*l),e*.84); } }';
const skinned = o => toon({ ...o, uniforms: { ...(o.uniforms || {}), ...CAMO }, fhead: CAMH + (o.fhead || ''), frag: (o.frag || '') + HID });
const BONES = ['body', 'chest', 'neck', 'head', 'hip', 't0', 't1', 't2', 't3', 't4', 't5', 'legFL', 'shinFL', 'legFR', 'shinFR', 'legBL', 'shinBL', 'legBR', 'shinBR', 'pawFL', 'pawFR', 'pawBL', 'pawBR'], B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const FRONT = [[-1.0, .5, 'chest'], [-2.35, .42, 'neck'], [-3.2, .2, 'head']], REAR = [[1.0, .5, 'hip'], [2.35, .42, 't0'], [3.25, .34, 't1'], [4.09, .32, 't2'], [4.86, .3, 't3'], [5.57, .28, 't4'], [6.21, .24, 't5']];
// Weights along the spine
const spineW = z => { const ch = z < 0 ? FRONT : REAR, s = z < 0 ? -1 : 1, f = ch.map(([b, h]) => smooth(s * b - h, s * b + h, s * z)), w = [[B.body, 1 - f[0]]]; for (let i = 0; i < ch.length; i++) w.push([B[ch[i][2]], f[i] * (1 - (f[i + 1] ?? 0))]); return w; };
// Body outline along z: [z, half width, half height, centre height]
const BODY = [[-3.42, .40, .38, 2.13], [-3.1, .60, .56, 2.10], [-2.7, .72, .71, 2.05], [-2.2, .88, .90, 1.95], [-1.6, 1.07, 1.07, 1.88], [-.9, 1.18, 1.15, 1.85], [0, 1.24, 1.18, 1.85], [.8, 1.22, 1.15, 1.84], [1.5, 1.09, 1.04, 1.81], [2.15, .92, .85, 1.76], [2.8, .75, .66, 1.73], [3.6, .58, .49, 1.73], [4.4, .44, .365, 1.73], [5.2, .32, .265, 1.73], [6.0, .215, .175, 1.73], [6.7, .12, .10, 1.73], [7.0, .05, .04, 1.73]];
const prof = z => { let i = 0; while (i < BODY.length - 2 && BODY[i + 1][0] < z) i++; const a = BODY[Math.max(0, i - 1)], b = BODY[i], c = BODY[i + 1], d = BODY[Math.min(BODY.length - 1, i + 2)], f = clamp((z - b[0]) / (c[0] - b[0])); return [1, 2, 3].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - 3 * c[q] + d[q] - a[q]) * f * f * f)); };
// One leaf: cupped, with a midrib and a softly drooping tip. Base at the origin, tip toward +Z, up is +Y
export function leafGeo(cols = 4, rows = 7, wide = .5, droop = .22) { const p = [], ix = [], uv = []; for (let i = 0; i <= rows; i++) { const t = i / rows, w = (Math.pow(Math.sin(PI * Math.pow(t * .985 + .015, .74)), .78) * wide + (i === 0 ? .1 : 0)) * (1 + .035 * Math.sin(t * 26)) + .012; for (let j = 0; j <= cols; j++) { const s = j / cols * 2 - 1, y = .17 * Math.sin(t * PI * .8) - droop * t * t - Math.abs(s) ** 1.6 * .13 * Math.sin(t * PI) + (Math.abs(s) < .01 ? -.018 * Math.sin(t * PI) : 0); p.push(s * w, y, t); uv.push(s, t); } } for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return fixN(g); }
// A folded shell for each pinna. The lining and rolled edge share the same
// indexed rings so the blush cannot cut through the back as the ear turns.
function earGeo() {
  const n = 20, rows = 13, p = [0, -.026, -.14], ix = [], colors = [];
  const root = col('#92683f'), honey = col('#ca8d56'), rim = col('#ffe0a2');
  const inside = col('#963d31'), rose = col('#ffac83'), c = new THREE.Color();
  root.toArray(colors, 0);
  for (let i = 0; i < rows; i++) {
    const t = i / rows, span = Math.sin(PI * (.14 + t * .86)) ** .65;
    const width = .31 * span, arc = .105 * Math.sin(t * PI) - .31 * t * t;
    for (let j = 0; j < n; j++) {
      const a = j * TAU / n, x = Math.cos(a), y = Math.sin(a);
      const ridge = smooth(.42, .8, Math.abs(x)) * smooth(1, .81, Math.abs(x));
      const fold = .116 * x * x + .067 * y + .031 * ridge * Math.max(0, y);
      p.push(width * x, arc + span * fold, .74 * t);
      c.copy(root).lerp(honey, .24 + .76 * t);
      c.lerp(rim, smooth(.76, 1, Math.abs(x)) * .73 + .15 * t);
      const lining = smooth(.36, .82, y) * smooth(.03, .26, t) * smooth(.97, .75, t);
      c.lerp(TMPC.copy(inside).lerp(rose, clamp(.82 * t + .13 * x * x)), lining);
      c.lerp(rim, .35 * ridge * Math.max(0, y));
      c.toArray(colors, p.length - 3);
      const v = 1 + i * n + j, next = 1 + i * n + (j + 1) % n;
      if (!i) ix.push(0, next, v);
      if (i < rows - 1) ix.push(v, next, v + n, next, next + n, v + n);
      else ix.push(v, next, 1 + rows * n);
    }
  }
  p.push(0, -.31, .74);
  rim.toArray(colors, p.length - 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  // The rim and lining flex together. Leave the root fixed and roll
  // just the soft outer half down, shading it with the bent normals.
  const curl = new THREE.BufferGeometry().setIndex(g.index);
  const pos = g.attributes.position.clone();
  for (let i = 0; i < pos.count; i++) {
    const k = Math.max(0, (pos.getZ(i) - .24) / .50) ** 2;
    pos.setY(i, pos.getY(i) - .105 * k);
    pos.setZ(i, pos.getZ(i) - .067 * k);
  }
  curl.setAttribute('position', pos);
  curl.computeVertexNormals();
  g.morphAttributes.position = [pos];
  g.morphAttributes.normal = [curl.attributes.normal];
  return g;
}
// Leaf colours: spring green at the shoulders, emerald on the flanks, turning to autumn gold down the tail
const PAL = { fresh: ['#1f4a2c', '#3f8a3a', '#8cc24a', '#e2ea86'], emerald: ['#17402f', '#2b7548', '#5fae52', '#c9e07a'], sea: ['#173f41', '#2a7a68', '#66b48a', '#d2e9a0'], gold: ['#5a4a1f', '#a8862c', '#e6b93f', '#ffeaa0'], rust: ['#5c2a1c', '#b0512a', '#ef9440', '#ffd98a'], blush: ['#6a2b33', '#c55a55', '#f39a7a', '#ffdfb0'] };
const PC = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.map(col)]));
function tint(c, a, b, mixv, t, s, tone) { const u = clamp(t * 1.04 + tone * .22 - .06) * 3, i = Math.min(2, u | 0), f = u - i; c.copy(PC[a][i]).lerp(PC[a][i + 1], f); if (mixv > 0) c.lerp(TMPC.copy(PC[b][i]).lerp(PC[b][i + 1], f), mixv); if (Math.abs(s) < .01) c.lerp(TMPC.set('#e9f0a4'), .16); else c.multiplyScalar(1 - .10 * Math.abs(s)); return c.multiplyScalar(.9 + tone * .28); }
const TMPC = new THREE.Color(), LEAF = leafGeo();
const bell = (u, a, b, c, d) => smooth(a, b, u) * smooth(d, c, u), add = (K, q, k) => { for (const n in q) K[n] = (K[n] || 0) + q[n] * k; };
const OACT = {
  shakeoff: [2.2, (K, u, k, t) => { const e = bell(u, .02, .16, .62, 1), w = t * 27; add(K, { hz: Math.sin(w) * .34, bz: Math.sin(w - .8) * .10, chy: Math.sin(w - .5) * .08, hpy: Math.sin(w - 1.6) * .11, ty: Math.sin(w - 2.4) * .16, nx: -.10, fan: .5, by: -.05 }, k * e); }],
  yawn: [3.2, (K, u, k) => { K.lid = u > .15 && u < .8 ? 'happy' : undefined; add(K, { nx: .34, hx: .30, br: .05, fan: .5, ty: .05, by: .04 }, k * bell(u, 0, .32, .62, 1)); }],
  // Waking up: he shakes with the growl, then stretches the way a cat does, front paws out and tail up, mouth as wide as it goes, and shivers at the top of it
  wake: [6.0, (K, u, k, t) => { const gr = bell(u, 0, .08, .24, .34), y = bell(u, .26, .50, .66, .84), sh = bell(u, .52, .60, .66, .74), e = bell(u, .86, .90, .92, .98); K.lid = u < .84 ? 'yawn' : u < .97 ? 'calm' : undefined; add(K, { hz: Math.sin(t * 23) * .022, nx: .05, by: Math.sin(t * 21) * .008 }, k * gr); add(K, { nx: .52, hx: .34, hz: .10, chx: -.06, by: -.06, bx: -.05, FL: -.24, FR: -.24, kFL: .16, kFR: .16, tx: .10, fan: .9, br: .05, open: .30, el: .3 }, k * y); add(K, { hz: Math.sin(t * 40) * .03, ty: Math.sin(t * 34) * .05, hpy: Math.sin(t * 37) * .02 }, k * sh); add(K, { hx: -.10, nx: -.06, hz: .12 }, k * e); }],
  sniff: [2.8, (K, u, k, t) => add(K, { nx: -.46, hx: -.16 - Math.max(0, Math.sin(t * 5.2)) ** 2 * .055, ny: Math.sin(u * 9) * .20, by: -.06 }, k * bell(u, 0, .22, .80, 1))],
  scratch: [2.6, (K, u, k, t) => add(K, { BL: 1.25 + Math.sin(t * 24) * .22, kBL: -.8 + Math.sin(t * 24 + 1) * .3, sBL: -.35, bz: .12, hy: .42, hz: -.30, ny: .25, by: -.10, hpy: .10 }, k * bell(u, 0, .16, .82, 1))],
  bowplay: [2.0, (K, u, k, t) => add(K, { by: -.18, bx: -.16, FL: .55, FR: .55, nx: .26, hx: .16, ty: Math.sin(t * 13) * .30, tx: -.05, fan: .7 }, k * bell(u, 0, .2, .76, 1))],
  wag: [2.2, (K, u, k, t) => add(K, { ty: Math.sin(t * 11) * .30, hpy: Math.sin(t * 11 + .7) * .07, hz: Math.sin(t * 5.5) * .10, fan: .5 }, k * bell(u, 0, .15, .8, 1))],
  tilt: [2.4, (K, u, k) => add(K, { hz: .34, nx: .05, ny: .06 }, k * bell(u, 0, .16, .78, 1))],
  // Out of the roll and open, everything at once; and what happens to him if he meets a wind with everything already open
  burst: [1.3, (K, u, k, t) => { const e = bell(u, 0, .10, .34, 1); K.lid = u < .7 ? 'happy' : undefined; add(K, { nx: .34, hx: .28, by: .10, FL: .55, FR: .55, BL: -.4, BR: -.4, tx: .28, fan: 1.3, open: .25, br: .05, ty: Math.sin(t * 9) * .12 }, k * e); }],
  blown: [1.7, (K, u, k, t) => { const e = bell(u, 0, .06, .45, 1), w = t * 24; K.lid = u < .6 ? 'ouch' : undefined; add(K, { nx: -.30, hx: -.34, hz: Math.sin(w) * .16, bz: Math.sin(w - .7) * .12, FL: -.7 + Math.sin(w) * .25, FR: -.7 + Math.sin(w + 1) * .25, BL: .5, BR: .5, tx: -.4, ty: Math.sin(w - 2) * .3, fan: 1.2 }, k * e); }],
  // Everything open, and it all comes down again under the weight of the water
  drip: [3.6, (K, u, k, t) => { const e = bell(u, 0, .16, .34, .54), d = bell(u, .46, .62, .86, 1); K.lid = d > .4 ? 'tender' : undefined; add(K, { open: .92, lz: .10, nx: .22, hx: .16, by: .16, fan: .5 }, k * e); add(K, { open: .30, lz: -.55, nx: -.30, hx: -.12, by: -.20, hz: .08, ty: -.06 }, k * d); add(K, { bz: Math.sin(t * 26) * .07, hz: Math.sin(t * 26) * .14 }, k * bell(u, .22, .28, .34, .42)); }],
  flinch: [1.5, (K, u, k, t, act) => { const e = bell(u, 0, .07, .16, .62); K.lid = u < .4 ? 'ouch' : undefined; add(K, { nx: .20, hx: .16, by: .06, hz: Math.sin(t * 30) * .05, ty: act.braced ? 0 : .24, fan: .6, bz: .03 }, k * e); }],
  relax: [2.8, (K, u, k) => { K.lid = u > .1 && u < .85 ? 'tender' : undefined; add(K, { by: -.07, nx: -.10, hx: .05, br: .045, hz: .10 }, k * bell(u, .05, .4, .7, 1)); }],
  paw: [2.4, (K, u, k, t) => add(K, { FR: 1.05 + Math.sin(t * 9) * .10, kFR: -.75 + Math.sin(t * 9 + .7) * .3, bz: -.05, hz: -.10, nx: .08 }, k * bell(u, 0, .2, .8, 1))],
  sneeze: [1.7, (K, u, k) => { K.lid = u < .75 ? 'happy' : undefined; add(K, { nx: .26, hx: .22, br: .04 }, k * bell(u, 0, .42, .46, .52)); add(K, { nx: -.40, hx: -.22, by: -.10, ty: .16, fan: .8 }, k * bell(u, .48, .54, .60, .95)); }],
  // Feet down: legs take the weight, chest follows, a bounce, then he settles and his sails fold
  touch: [1.5, (K, u, k, t) => { const e = bell(u, 0, .10, .14, .42), b = Math.sin(clamp((u - .30) / .5) * PI * 2) * (1 - u); add(K, { by: -.50 * e + b * .10, bx: .10 * e - .05 * b, chx: -.14 * e, nx: -.20 * e + .10 * b, hx: .12 * e, FL: .50 * e, FR: .46 * e, kFL: -.75 * e, kFR: -.70 * e, BL: .55 * e, BR: .60 * e, kBL: -.95 * e, kBR: -1.0 * e, tx: .06 * e - .05 * b, ty: Math.sin(t * 9) * .10 * (1 - u), fan: .7 * (1 - u), br: .03 * e }, k); }],
  // Up: he sinks, gathers himself, and jumps
  crouch: [.62, (K, u, k) => { const e = bell(u, 0, .55, .70, 1), j = bell(u, .66, .82, .86, 1); add(K, { by: -.62 * e + .30 * j, bx: .06 * e + .22 * j, nx: -.10 * e + .12 * j, hx: .10 * e, FL: .5 * e - .5 * j, FR: .5 * e - .5 * j, kFL: -.95 * e, kFR: -.95 * e, BL: .55 * e - .7 * j, BR: .55 * e - .7 * j, kBL: -1.1 * e, kBR: -1.1 * e, open: .9 * e, el: .85 * e - .3 * j, cu: .5 * e, tx: -.05 * e, fan: .6 * e }, k); }],
  nudge: [1.8, (K, u, k) => add(K, { nx: -.06, hx: .15, chx: -.04 }, k * (bell(u, .05, .25, .3, .48) + .7 * bell(u, .5, .66, .7, .92)))]
};
class Leaves {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.wy = []; this.ix = []; this.lv = []; }
  add(P, N, T, s, w, colr, lift = .26, geo = LEAF, wide = 1) { const X = V(), Y = N.clone().normalize(), Z = T.clone().addScaledVector(Y, -T.dot(Y)).normalize().addScaledVector(Y, lift).normalize(); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); const gp = geo.attributes.position, gu = geo.attributes.uv, b = this.p.length / 3, W = w.filter(q => q[1] > .004).sort((a, d) => d[1] - a[1]).slice(0, 4), S = W.reduce((a, q) => a + q[1], 0), c = new THREE.Color(), id = R(); for (let i = 0; i < gp.count; i++) { this.lv.push(gu.getX(i), gu.getY(i), id); const x = gp.getX(i) * s * wide, y = gp.getY(i) * s, z = gp.getZ(i) * s; this.p.push(P.x + X.x * x + Y.x * y + Z.x * z, P.y + X.y * x + Y.y * y + Z.y * z, P.z + X.z * x + Y.z * y + Z.z * z); colr(c, gu.getY(i), gu.getX(i)); this.c.push(c.r, c.g, c.b); for (let k = 0; k < 4; k++) { this.si.push(W[k] ? W[k][0] : 0); this.sw.push(W[k] ? W[k][1] / S : 0); } this.wy.push(gu.getY(i) ** 1.5 * s); } for (const i of geo.index.array) this.ix.push(b + i); }
  build() { const g = Skin.prototype.build.call(this); g.setAttribute('lv', new THREE.Float32BufferAttribute(this.lv, 3)); return g; }
}
// Leaf surface: a pale midrib, side veins with soft quilting between them, a light edge and patches of sun-bleach
export const VEIN = `{ float as=abs(vLv.x),t=vLv.y; float vq=t*6.5-as*2.1+(vLv.x>0.?.42:0.)+vLv.z*3.,vw=fwidth(vq),vf=min(fract(vq),1.-fract(vq)),vk=clamp(1.35-vw*2.6,0.,1.); vec3 c=diffuseColor.rgb; c*=.86+.26*vn(vec2(vLv.x*1.8+vLv.z*37.,t*3.+vLv.z*11.)); c*=mix(1.,.86+.24*smoothstep(.0,.42,vf),vk); float rib=smoothstep(.075+fwidth(vLv.x),.02,as)*smoothstep(1.,.75,t),ve=smoothstep(.085+vw*.6,.02,vf)*vk*smoothstep(.02,.12,as)*smoothstep(1.,.7,as); vec3 pale=c*1.42+vec3(.055,.065,.012); c=mix(c,pale,rib*.75+ve*.42); c=mix(c,c*1.30+vec3(.03,.035,.0),smoothstep(.78,.96,as)*.55*vk); c*=mix(.62,1.,smoothstep(.02,.42,t)); diffuseColor.rgb=c; }`;
// Use one stable vein pattern per leaf. Position-derived values interpolated
// across triangles made the light stripe on each brow look like broken glass.
function headLeaf(geo, phase) {
  const uv = geo.attributes.uv;
  const data = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
  for (let i = 0; i < uv.count; i++) data.setXYZ(i, uv.getX(i), uv.getY(i), phase);
  return geo.setAttribute('lv', data);
}
// Pinned at the stem. A ruffle travels back from the forehead, while the
// tips respond to the same wind and head inertia as the cream fringe.
const CROWNV = `
  vLv = lv;
  float phase = 6.28*lv.z - 2.4*position.z - 1.1*lv.y;
  float tip = lv.y*lv.y;
  float lift = uRf*(.48+.13*sin(uTime*6.+phase)) + .006*uFl*sin(uTime*3.7+phase);
  transformed += tip*(normal*((1.-.65*uSoak)*lift-.016*uSoak) + .17*uSwH);
`;
// Little pointed ticks, the way fur is drawn with a brush
const TICK = `float tick(vec2 p){ p.y+=.5*mod(floor(p.x),2.); vec2 i=floor(p),f=fract(p)-.5; float h=h21(i),aa=fwidth(p.x)*.8+.01; f.x+=(h-.5)*.45+f.y*f.y*(h-.5)*1.6; float w=.12*smoothstep(-.44,.21,f.y)*(1.-smoothstep(.22,.4,f.y)); return (1.-smoothstep(w-aa,w+aa,abs(f.x)))*smoothstep(-.43,-.18,f.y)*(1.-smoothstep(.26,.41,f.y))*step(.30,h)*clamp(1.5-fwidth(p.x)*2.6,0.,1.); }`;
const FURF = 'float f1=vn(vec2(atan(vHP.x,vHP.y-1.7)*19.,vHP.z*7.)); float f2=vn(vHP.xy*21.+vHP.zz*vec2(9.,17.)); diffuseColor.rgb*=.88+.14*f1+.12*f2; { float tk=tick(vec2(atan(vHP.x,vHP.y-1.7)*7.,vHP.z*3.4))*step(.75,vHP.y)+tick(vec2(atan(vHP.x-sign(vHP.x)*.85,vHP.z-sign(vHP.z)*1.6)*3.4,-vHP.y*4.6))*step(vHP.y,.75); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.80,.62,.48),tk*.55); }';
// The eye: amber iris, wide pupil, soft lids that can smile or droop
export const eyeU = (la, lb, ia, ib) => ({ uLa: { value: col(la) }, uLb: { value: col(lb) }, uIa: { value: col(ia) }, uIb: { value: col(ib) } });
// Flatten the lighting of the outer lid into the cheek. The globe still
// rounds over at the limbus, without a second dark ring under the lash.
function socketGeo() {
  const geo = new THREE.SphereGeometry(1, 40, 30);
  const normal = geo.attributes.normal, v = V();
  for (let i = 0; i < normal.count; i++) {
    v.fromBufferAttribute(normal, i);
    const k = smooth(-.73, -.28, v.z);
    v.set(v.x, v.y, v.z - k * 1.45).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

export const EYE = `varying vec3 vHP;
uniform vec3 uLa,uLb,uIa,uIb;
uniform vec4 uE,uG;
uniform float uSide;
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,d);}
float cornea;
vec3 eyeCol(vec3 q){
  vec2 p=vec2(atan(q.x,-q.z),asin(clamp(q.y,-1.,1.)));
  float aa=max(fwidth(p.x),fwidth(p.y))+.002;
  vec3 lid=mix(uLa,uLb,smoothstep(-.9,.9,p.y));
  float w=.98,t=clamp(p.x/w,-1.,1.),a=sqrt(1.-t*t),op=uE.x;
  float cl=mix(-.16-.26*a,.34*a-.24,uE.y);
  float hu=.86*pow(a,.75)-uE.z*t*uSide*.30*a,hl=-.74*pow(a,.85);
  float up=mix(cl,hu,op),lo=mix(cl,hl+uE.y*.34*a,op);
  float edge=ln(abs(p.x),w,aa);
  float ins=smoothstep(-aa,aa,up-p.y)*smoothstep(-aa,aa,p.y-lo)*edge*smoothstep(.0,.085,op);
  cornea=ins;
  vec3 c=lid*(1.-.17*ln(abs(p.y-(up+.17)),.05,.075+aa)*op*a);
  if(ins>0.){
    // Only Osk has outward-tilted sockets. Re-centre his resting gaze.
    vec2 g=p-uG.xy*vec2(.24,.18)+vec2(.23*uSide*uE.w,.09*min(1.,uE.w));
    float d=length(g/vec2(1.,1.06));
    float angle=atan(g.y,g.x);
    float fibre=sin(angle*23.+sin(angle*7.)*2.);
    vec3 ir=mix(uIa,uIb,smoothstep(-.45,.55,g.y));
    ir*=1.+.17*fibre*(1.-smoothstep(.035,.115,aa));
    // A crescent of honey catches the light under the pupil.
    float caustic=ln(abs(d-.525),.028,.065+aa)*(1.-smoothstep(-.48,.08,g.y));
    ir+=vec3(.35,.24,.09)*caustic;
    ir=mix(ir,uIb*.31,smoothstep(.55,.66,d));
    vec3 outer=vec3(.10,.045,.03);
    if(uE.w>0.){
      // The crease is deepest at the top. A warm bounce from the
      // muzzle softens the dark edge below the amber iris.
      outer+=vec3(.20,.095,.055)*(1.-smoothstep(-.8,.4,p.y));
      ir=mix(ir,outer,.54*smoothstep(.55,.69,d));
      float lower=1.-smoothstep(-.54,-.12,g.y);
      ir+=vec3(.42,.25,.052)*lower*ln(abs(d-.57),.04,.045+aa);
      ir*=1.-.36*smoothstep(.0,.42,g.y);
    }
    vec3 y=mix(outer,ir,ln(d,.68,aa));
    float pr=.37*uG.z;
    y=mix(y,vec3(.02,.01,.012),ln(d,pr,aa*1.5));
    y*=.45+.55*smoothstep(0.,.30,up-p.y);
    // Cool sky reflected across both pupil and iris. Keep the tiny
    // highlights attached to the cornea when the pupil tracks a target.
    vec2 glass=mix(g,p,.52);
    float sky=ln(length((glass-vec2(-.05,.45))/vec2(1.,.5)),.36,.20);
    y+=vec3(.11,.17,.24)*sky;
    y=mix(y,vec3(1.7),ln(length((glass-vec2(-.24,.30))/vec2(1.,1.15)),.16,aa));
    y=mix(y,vec3(1.35),ln(length(glass-vec2(.25,-.26)),.075,aa));
    float wt=ln(p.y-lo,.082,.084+aa)*uG.w;
    y=mix(y,vec3(1.4,1.45,1.55),wt*.8);
    c=mix(c,y,ins);
  }
  float sl=abs(up-p.y),sb=abs(p.y-lo);
  c=mix(c,vec3(.16,.07,.045),ln(sl,.024+.04*a,aa*1.2)*edge);
  c=mix(c,vec3(.30,.15,.09),ln(sb,.029,aa*1.5)*edge*min(1.,op));
  if(uE.w>0.){
    // Broken glint along the lower waterline and a tapered upper lash.
    float rim=ln(abs(p.y-lo+.055),.024,aa)*a*min(op,1.);
    c=mix(c,vec3(1.15,.91,.62),.68*rim);
    float lash=ln(abs(p.y-up-.023),.025+.052*a,aa)*edge;
    c=mix(c,vec3(.088,.029,.022),lash*(.55+.33*op));
  }
  return c;
}`;
// Measure lip weights in the rest pose. The mesh has sixteen close rows at
// this curve. Chasing the changing smile with the hinge made it skip across
// sparse rows, especially when a call interrupted an expression.
const GAPE = .63, JAW0 = .4;
const LIP = `float lipY(float u) {
  float corner = 1. - clamp(u,0.,1.);
  return -.345 + .03*u + ${JAW0}*(.17*corner*corner - .02);
}`;
const JAW = LIP + `
uniform float uJ;
uniform vec4 uM;
varying float vJw;
vec3 jaw(vec3 p){
  float u=(-p.z-.66)/.86, dy=lipY(u)-p.y;
  float L=smoothstep(-.006,.006,dy);
  vJw=L;
  if(u<-.60) return p;
  // Lift the corners along the cheeks, leaving the nose and eye sockets still.
  float corner=1.-clamp(u,0.,1.);
  p.y+=(uM.x-${JAW0})*.13*corner*corner*smoothstep(-.60,-.08,u)
    *(1.-smoothstep(.01,.42,abs(dy)));
  float m=smoothstep(-.04,.59,u);
  // Round the underside of the lip instead of folding it into a sharp point.
  float roll=smoothstep(.006,.060,dy)*(1.-smoothstep(.06,.19,dy));
  p.z-=.048*roll*smoothstep(.32,.82,u);
  float a=uJ*${GAPE}*L*m,c=cos(a),s=sin(a),y=p.y+.26,z=p.z+.52;
  // Draw the lining inwards as the lips part.
  float t=4.*L*(1.-L)*m*min(1.,uJ*2.2);
  p.y=y*c+z*s-.26;
  p.z=-y*s+z*c-.52+t*.40*smoothstep(-.1,1.,u);
  p.x*=1.-t*.16;
  return p;
}`;
const lipY = z => { const u = (-z - .66) / .86; return -.345 + .03 * u + JAW0 * .17 * (1 - clamp(u)) ** 2 - JAW0 * .02; };
// The ball his head is modelled from, with its rows crowded together along the mouth
function headBall() {
  const NC = 96, U1 = 34, NB = 16, D1 = 20, P = [], ix = [], rows = U1 + NB + D1, uv = []; for (let j = 0; j <= NC; j++) { const a = j / NC * TAU, sx = Math.sin(a), cz = Math.cos(a), at = y => { const r = Math.sqrt(Math.max(0, 1 - y * y)); return sculpt(sx * r, y, cz * r); }; const find = off => { let lo = -.85, hi = .1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, q = at(m); if (q.y > lipY(q.z) + off) hi = m; else lo = m; } return (lo + hi) / 2; }, ya = Math.acos(find(.0075)), yb = Math.acos(find(-.0075)); for (let i = 0; i <= rows; i++) { const th = i <= U1 ? ya * i / U1 : i <= U1 + NB ? lerp(ya, yb, (i - U1) / NB) : lerp(yb, PI, (i - U1 - NB) / D1), q = at(Math.cos(th)); P[(i * (NC + 1) + j) * 3] = q.x; P[(i * (NC + 1) + j) * 3 + 1] = q.y; P[(i * (NC + 1) + j) * 3 + 2] = q.z; } }
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= NC; j++) uv.push(j / NC, 1 - i / rows); for (let i = 0; i < rows; i++) for (let j = 0; j < NC; j++) { const a = i * (NC + 1) + j, b = a + NC + 1; if (i) ix.push(a, b, a + 1); if (i < rows - 1) ix.push(a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= rows; i++) { const a = i * (NC + 1), b = a + NC, x = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, x.x, x.y, x.z); n.setXYZ(b, x.x, x.y, x.z); } return g;
}
// Paint the nostril hollows and the two wet glints directly on the nose.
// The old separate balls poked out in profile and through the palms.
const NOSE = `varying vec3 vSnout; uniform vec4 uM;
vec3 snout(vec3 p){
  float aa=max(.001,fwidth(p.x)+fwidth(p.y));
  float d=abs(p.x);
  vec3 c=mix(vec3(.17,.018,.024),vec3(.48,.059,.052),smoothstep(-.13,.03,p.y));
  c=mix(c,vec3(.97,.30,.22),smoothstep(.006,.15,p.y)*.62);
  c*=.92+.13*vn(p.xy*112.+p.z*41.);
  vec2 n=vec2(d-.094,p.y+.037);
  n.y+=n.x*(.34+n.x*6.);
  // Flare the nostrils on the intake of breath, under the fixed bridge.
  float r=length(n*vec2(.67,1.-.24*uM.w));
  float k=1.-smoothstep(-.09,-.045,p.z);
  float rim=(1.-smoothstep(.0,.013+aa,abs(r-.030)))*k;
  c=mix(c,vec3(.97,.36,.24),rim*(.26+.23*smoothstep(-.02,.013,n.y)));
  c*=1.-.22*k*(1.-smoothstep(.024,.054,r));
  c=mix(c,mix(vec3(.032,.004,.009),vec3(.16,.018,.02),1.-smoothstep(-.018,.011,n.y)),
    k*(1.-smoothstep(.021-aa,.021+aa,r)));
  c*=1.-.28*k*(1.-smoothstep(.001,.006+aa,d))*(1.-smoothstep(-.10,-.055,p.y));
  vec2 a=p.xy-vec2(-.056,.085);
  a.y+=a.x*(a.x*4.-.19);
  float light=1.-smoothstep(.011-aa*.6,.015+aa*.6,length(a*vec2(.38,1.)));
  float dew=1.-smoothstep(.006-aa*.5,.011+aa*.5,length(p.xy-vec2(-.108,.056)));
  return mix(c,vec3(1.43,1.15,.89),max(light,dew*.85)*k);
}`;
// Soft, swept markings follow the face, clear of the stretch band at the lips.
const CHEEK = `
  vec2 cheek=vec2(q.z,q.y);
  float guard=smoothstep(.34,.56,ax);
  float plume=almond(cheek,vec2(-.44,-.070),1.13,vec2(.029,.119));
  plume=max(plume,almond(cheek,vec2(-.395,-.146),1.38,vec2(.022,.084)));
  plume=max(plume,almond(cheek,vec2(-.383,-.207),1.63,vec2(.017,.054)));
  vec2 flush=(cheek-vec2(-.66,-.128))*vec2(4.,7.);
  c=mix(c,vec3(1.,.39,.25),(.20+.20*uM.z)*exp(-dot(flush,flush))*guard);
  c=mix(c,vec3(.74,.29,.095),plume*.54*guard);
  vec2 muzzle=vec2(-q.z-.99,q.y+.147);
  float freckles=min(length(muzzle),min(length(muzzle-vec2(.09,.025)),length(muzzle-vec2(.046,-.048))));
  c=mix(c,vec3(.39,.16,.064),.62*(1.-smoothstep(.011-aa,.016+aa,freckles)));
`;
// A chased band of tiny leaves, echoing his forehead, around the brass cap.
const BELL = `{
  float t = atan(vBell.x, vBell.z) * 1.90986;
  float y = (vBell.y + .128) * 12.;
  vec2 p = vec2(fract(t) - .5, y);
  float leaf = abs(p.x - .19*p.y) + .68*p.y*p.y;
  float aa = max(fwidth(y), .015);
  float band = 1. - smoothstep(.54, .84, abs(y));
  float shade = 1. - smoothstep(.17-aa*.4,.21+aa*.4,leaf);
  float glint = 1. - smoothstep(.01,.04+aa*.4,abs(leaf-.24));
  diffuseColor.rgb *= 1. + (.32*glint - .34*shade)*band*(1.-smoothstep(.28,1.2,aa));
  // The two sound holes connect under the bell. Draw the inset along
  // the actual shell so the dark slot cannot stick out or disappear.
  vec2 slot = vec2(abs(vBell.x), vBell.y+.289);
  float hole = min(length(slot*vec2(1.,1.12))-.032, max(slot.x-.011,slot.y));
  float pen = clamp(fwidth(hole)*.64,.0008,.022);
  float lip = 1.-smoothstep(.001,.008+pen,abs(hole-.005));
  diffuseColor.rgb += lip*vec3(.49,.34,.10)*smoothstep(-.02,.02,slot.y+slot.x);
  diffuseColor.rgb = mix(vec3(.046,.011,.004),diffuseColor.rgb,smoothstep(-pen,pen,hole));
  // Amber bounce from the rolled hem.
  diffuseColor.rgb *= 1.-.29*(1.-smoothstep(.0,.042,abs(vBell.y+.239)));
}`;
// Head paint: blush, nose bridge and a mouth line that curls or opens
const HEADF = TICK + LIP + `float almond(vec2 p,vec2 c,float a,vec2 r){ p-=c; p=vec2(cos(a)*p.x-sin(a)*p.y,sin(a)*p.x+cos(a)*p.y)/r; float w=1.-p.y*p.y; float aa=.12; return smoothstep(w+aa,w-aa,abs(p.x))*step(abs(p.y),1.); }
varying vec3 vHP;uniform vec4 uM;uniform float uJ;varying float vJw;float ln(float d,float w,float a){return smoothstep(w+a,w-a,d);}
vec3 headCol(vec3 q,vec3 b){ vec3 c=b; float ax=abs(q.x),aa=max(fwidth(q.y),fwidth(q.z))*1.2+.002; float f=vn(vec2(atan(q.x,q.y+.2)*22.,q.z*9.))*.6+vn(q.xy*24.+q.z*13.)*.4; c*=.90+.18*f; { float an=atan(ax,q.y+.25); float tk=tick(vec2(an*6.5,q.z*5.2+an*.6)); c=mix(c,c*vec3(.80,.62,.47),tk*.55*smoothstep(-1.5,-1.15,q.z)); vec2 m=(vec2(ax,q.y)-vec2(.52,.16))/vec2(.34,.36); c=mix(c,vec3(.86,.60,.38),exp(-dot(m,m)*1.6)*.42*step(q.z,-.1)); c=mix(c,vec3(.93,.70,.48),smoothstep(-.95,-1.5,q.z)*.45); if(q.y>.0){ vec2 p=vec2(q.x,q.z+.02); float lf=almond(p,vec2(0.,-.70),0.,vec2(.060,.20)); vec2 pa=vec2(ax,p.y); lf=max(lf,almond(pa,vec2(.150,-.60),.55,vec2(.050,.165))); lf=max(lf,almond(pa,vec2(.250,-.44),1.0,vec2(.038,.12))); c=mix(c,mix(vec3(.30,.47,.17),vec3(.62,.70,.24),smoothstep(-.95,-.35,q.z)),lf*.80); } float fk=step(.62,h21(floor(vec2(an*15.,q.z*15.))))*smoothstep(.30,.16,length(fract(vec2(an*15.,q.z*15.))-.5)); c=mix(c,vec3(.62,.36,.20),fk*.45*smoothstep(.16,.0,abs(q.z+1.02))*step(q.y,.08)*step(-.32,q.y)); } vec3 k=(vec3(ax,q.y,q.z)-vec3(.60,-.20,-.62))/vec3(.22,.17,.24); c=mix(c,vec3(.96,.38,.30),exp(-dot(k,k))*(.34+.34*uM.z)); ${CHEEK}
  float u=(-q.z-.66)/.86,dy=q.y-lipY(u);
  float width=clamp(aa*.66,.003,.042);
  float edge=smoothstep(-.03-width,.022+width,u);
  vec2 corner=vec2(q.z+.66,dy);
  c=mix(c,vec3(.72,.36,.24),exp(-dot(corner,corner)*290.)*.68);
  // The soft lower roll and fine dark seam continue around the tip.
  float lip=1.-smoothstep(.008-width,.015+width,abs(dy));
  float chin=1.-smoothstep(.0,.038+width,abs(dy+.036));
  c=mix(c,vec3(.98,.68,.45),chin*edge*.34);
  c=mix(c,vec3(.19,.051,.045),lip*edge);
  c=mix(c,vec3(.26,.10,.07),ln(ax,.009,width)*step(q.z,-1.4)*step(-.003,dy)*step(q.y,-.16));
  // Shade the folds towards the throat. Keep the lip border when the jaw opens.
  float w=vJw,e=clamp(fwidth(w),.015,.35);
  float lining=smoothstep(.012,.045+e,w)*(1.-smoothstep(.91-e,.99,w));
  vec3 palate=mix(vec3(.48,.11,.095),vec3(.12,.018,.026),smoothstep(.03,.35,w));
  vec3 bed=mix(vec3(.12,.018,.026),vec3(.66,.19,.19),smoothstep(.53,.95,w));
  return mix(c,mix(palate,bed,smoothstep(.42,.58,w)),
    lining*smoothstep(.01,.075,uJ)*smoothstep(.0,.30,u));
}`;
const sculpt = (x, y, z) => { const f = Math.max(0, -z), k = smooth(.22, 1, f), ax = Math.abs(x), ck = Math.exp(-((ax - .72) ** 2) / .06 - ((y + .28) ** 2) / .08 - ((z + .45) ** 2) / .16); return V(x * .83 * (1 - .49 * k) + Math.sign(x) * ck * .10, y * .77 * (1 - .47 * k) - .17 * k + .05 * Math.exp(-((z + .9) ** 2) / .03), z * .82 - k * .80 - ck * .03); };
// Moods: eye open, smile in the eyes, brow slant (+ worried), pupil, mouth curl, mouth open, blush, ears (+ up, - drooped), leaf ruffle, wet eyes
const MOOD = { yawn: [0, .55, .5, 1, .4, 0, .7, -.55, .30, .15], ouch: [0, .25, 1.2, 1, -.6, .30, .2, -.8, .28, .3], calm: [1.0, .04, .08, 1.08, .5, 0, .2, 0, 0, 0], happy: [.0, 1, .1, 1, 1.15, .35, 1, .5, .32, 0], glad: [1.02, .20, .16, 1.18, 1, .25, .8, .4, .15, 0], wow: [1.1, 0, .35, 1.22, .3, .55, .4, .85, .4, 0], sad: [.62, .06, 1.1, 1.18, -.75, 0, .15, -1, -.02, .85], worry: [.94, 0, .95, 1.18, -.3, 0, .1, -.45, .1, .2], sleep: [0, 0, 0, 1, .55, 0, .45, -.25, 0, 0], brave: [.88, 0, -.7, .95, .3, 0, .2, .55, .3, 0], tender: [0, .95, .35, 1.1, .95, 0, .8, -.1, .08, .35] };
// Walk and gallop in the slope frame, independent of the rider and
// collision rig. A separate ankle lets the sole stay flat during support.
class Paw {
  constructor(J, name) {
    this.name = name;
    this.front = name[0] === 'F';
    this.left = name[1] === 'L';
    this.leg = J['leg' + name];
    this.shin = J['shin' + name];
    this.paw = J['paw' + name];
    this.length = -this.paw.position.y;
    this.inv = new THREE.Matrix4();
    this.ankle = V();
    this.knee = V();
    this.down = V(0, -1, 0);
    this.turn = new THREE.Quaternion();
    this.lower = new THREE.Quaternion();
    this.sole = new THREE.Quaternion();
    this.axis = V(1, 0, 0);
  }
  step(K, rest, phase) {
    const { name, leg, shin, paw, front, left, length } = this;
    leg.rotation.set(K[name], 0, K['s' + name]);
    shin.rotation.set(K['k' + name], 0, 0);
    paw.quaternion.identity();
    shin.position.y = -.85;
    paw.position.y = -length;
    // Release just the affected limb for a paw wave, scratch or jump.
    const gesture = Math.abs(K[name] - rest[name]) + Math.abs(K['k' + name] - rest['k' + name]);
    const blend = K.planted * (1 - smooth(0, .34, gesture));
    if (blend < .001) return;
    const { stepLength: stride, stepLift: move, gallop: run } = K;
    const offset = front ? (left ? 0 : lerp(.5, .12, run)) : (left ? lerp(.75, .52, run) : lerp(.25, .62, run));
    const p = phase + offset - Math.floor(phase + offset);
    const duty = Math.min(.62, 1.19 / Math.max(.1, stride));
    const q = clamp((p - duty) / (1 - duty));
    const lift = Math.sin(q * PI) ** 2 * move;
    // Match both position and speed as the heel leaves the ground.
    const z = stride * (p - .5 * duty - q*q*(3 - 2*q));
    const roll = lift * (.64 * q - .45);
    const parent = leg.parent, spine = parent.parent;
    // Cancel the breathing scale at the pad, not just at the ankle.
    // Reach forward as the chest comes down. The back legs fold under
    // him, keeping all the pads on the same plane through the flinch.
    const low = K.lying;
    const height = .312 * spine.scale.y + lift * lerp(.36, .53, run);
    this.inv.multiplyMatrices(spine.matrix, parent.matrix).invert();
    const goal = this.ankle.set(leg.position.x * (1 + low * .19), height,
      (front ? -1.6 - .89 * low : 1.5 - .60 * low) + z)
      .applyMatrix4(this.inv).sub(leg.position);
    // Bend the front elbow back and the hind knee forward. The crook
    // deepens as the leg shortens, without a snap at full extension.
    const reach = Math.max(.001, goal.length()), f = .85 / (.85 + length);
    const bend = (.025 + .15 * lift + .14 * smooth(1.14, .68, reach)) * (front ? 1 : -1);
    const knee = this.knee.copy(goal).multiplyScalar(f);
    knee.z += bend * -goal.y / reach;
    knee.y += bend * goal.z / reach;
    shin.position.y = lerp(-.85, -knee.length(), blend);
    paw.position.y = lerp(-length, -goal.sub(knee).length(), blend);
    const upper = this.turn.setFromUnitVectors(this.down, knee.normalize());
    const lower = this.lower.setFromUnitVectors(this.down, goal.normalize());
    leg.quaternion.slerp(upper, blend);
    shin.quaternion.slerp(upper.invert().multiply(lower), blend);
    const flat = this.sole.copy(spine.quaternion).multiply(parent.quaternion).multiply(lower).invert();
    flat.multiply(upper.setFromAxisAngle(this.axis, roll));
    paw.quaternion.slerp(flat, blend);
  }
}

const SAIL_ROWS = 16, SAIL_COLS = 10;

export class Osk {
  constructor() {
    const root = this.root = new THREE.Group(), J = this.J = {}, j = (n, p, x, y, z) => { const q = new THREE.Bone(); q.position.set(x, y, z); q.rotation.order = 'YXZ'; (p ? J[p] : lie).add(q); J[n] = q; return q; }; const lie = this.lie = new THREE.Group(); lie.rotation.order = 'YXZ'; root.add(lie); this.gd = { p: 0, r: 0, y: 0, t: 0, h: 0, x: 1e9, z: 0 };
    j('body', null, 0, 1.85, 0); j('chest', 'body', 0, .02, -1.0); j('neck', 'chest', 0, .1, -1.35); j('head', 'neck', 0, .16, -.95); j('hip', 'body', 0, 0, 1.0); { let par = 'hip', z = 1.35; for (let i = 0; i < 6; i++) { j('t' + i, par, 0, i ? 0 : -.12, z); par = 't' + i; z = (.98 - i * .07) * .92; } j('fan', par, 0, .02, .62); }
    for (const [n, x, z, p] of [['FL', -1, -.6, 'chest'], ['FR', 1, -.6, 'chest'], ['BL', -1, .5, 'hip'], ['BR', 1, .5, 'hip']]) { j('leg' + n, p, x * .8, -.45, z); j('shin' + n, 'leg' + n, 0, -.85, 0); j('paw' + n, 'shin' + n, 0, p === 'chest' ? -.27 : -.25, 0); }
    root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(BONES.map(n => J[n])); const u = this.u = { uSoak: { value: 0 }, uRf: { value: 0 }, uSwH: { value: V() }, uFl: { value: .5 }, uE: { value: new THREE.Vector4(1, 0, 0, 0) }, uG: { value: new THREE.Vector4(0, 0, 1, 0) }, uM: { value: new THREE.Vector4(.4, 0, .2, 0) }, uJ: { value: 0 } };
    const lit = 'outgoingLight+=diffuseColor.rgb*(uAmb*.16+uSunCol*.03);' + KNEE;
    const fur = this.fur = skinned({ key: 'oskfur', soak: this.u.uSoak, wsc: 6, wdk: .34, wgl: .34, vc: true, rim: .55, uniforms: u, vhead: 'varying vec3 vHP;', vert: 'vHP=position;', fhead: 'varying vec3 vHP;' + TICK, frag: FURF, post: lit });
    const sc = this.sc = skinned({ key: 'oskleaf', soak: this.u.uSoak, wsc: 5, wdk: .22, wgl: .80, vc: true, rim: .35, side: THREE.DoubleSide, back: .55, uniforms: u, vhead: 'attribute float sway;attribute vec3 lv;varying vec3 vLv;uniform float uRf,uSoak;', fhead: 'varying vec3 vLv;', frag: VEIN, vert: 'vLv=lv; transformed-=normal*sway*uSoak*.050; transformed+=normal*sway*(1.-.6*uSoak)*(uRf*(.7+.3*sin(uTime*11.+position.z*3.+position.x*5.))+.055*uWind*sin(uTime*2.3+position.z*1.6+position.x*2.1));', post: lit }), scP = skinned({ key: 'oskplain', soak: this.u.uSoak, wsc: 5, wdk: .22, wgl: .80, vc: true, rim: .35, side: THREE.DoubleSide, back: .55, post: lit });
    this.hideable = []; CAMO.uMossT.value = tex.gMoss; CAMO.uMossM.value.copy(tex.gMoss.mean); const skin = (S, m, w) => { const q = new THREE.SkinnedMesh(S.build(), m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; root.add(q); q.updateMatrixWorld(true); q.bind(this.skel, q.matrixWorld); this.hideable.push(q); if (w) ink(q, w, { key: 'osk' }); return q; };
    // Body -------------------------------------------------------------------------
    const S = new Skin(), CR = col('#f8e6c4'), PE = col('#f3b98d'), GR = col('#3d5a2c'), MX = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1); S.loft(BODY.map(([z, a, b, y]) => [z, a, b, 0, -y]), { n: 40, sub: 96, m: MX, cap0: 1, cap1: 1, b: v => spineW(v.z), col: (a, t, v, C) => { const q = prof(v.z), up = (v.y - q[2]) / q[1], lim = -.40 + .55 * smooth(-1.9, -2.7, v.z); C.copy(CR).lerp(PE, smooth(-.35, -1, up) * .55 * smooth(-2.6, -1, v.z)); return C.lerp(GR, smooth(lim, lim + .12, up)); } });
    for (const [n, s, x, z, up] of [['FL', -1, -.8, -1.6, 'chest'], ['FR', 1, .8, -1.6, 'chest'], ['BL', -1, -.8, 1.5, 'hip'], ['BR', 1, .8, 1.5, 'hip']]) {
      const f = n[0] === 'F', w = v => { const a = smooth(1.55, 1.15, v.y), k = smooth(.82, .45, v.y), pad = smooth(.47, .18, v.y); return [[B[up], 1 - a], [B['leg' + n], a * (1 - k)], [B['shin' + n], a * k * (1 - pad)], [B['paw' + n], pad]]; }, g = f ? 1 : 1.1; S.loft([[1.95, .30, .42, x * .85, z], [1.65, .43 * g, .54 * g, x * .98, z], [1.3, .45 * g, .53 * g, x * 1.04, z], [.95, .385 * g, .45 * g, x * 1.05, z], [.60, .335, .37, x * 1.06, z], [.38, .35, .39, x * 1.06, z - .03], [.20, .40, .49, x * 1.06, z - .13], [.07, .405, .51, x * 1.06, z - .15], [.0, .34, .44, x * 1.06, z - .14]], { n: 24, sub: 40, dir: -1, cap1: 1, b: w, col: (a, t, v, C) => C.copy(CR).lerp(PE, .25 + .35 * smooth(.35, .0, v.y)) });
      // Paired heel lobes and toe pads show from below in flight. Keep
      // them on the same skin and material as the cream fur.
      const paw = B['paw' + n];
      const pad = (X, Z, rx, rz) => bone(S, paint(place(new THREE.SphereGeometry(1, 10, 6),
        X, .028, Z, 0, 0, 0, rx, .040, rz), '#844035', (c, a, b, d) => {
          const f = 1 - smooth(0, .021, b + .012);
          c.lerp(TMPC.set('#d88670'), f * (.74 + .25 * (Z - d) / rz));
        }), paw);
      for (const side of [-1, 1]) pad(x * 1.06 + side * .084, z - .024, .166, .191);
      for (let i = -1; i <= 1; i++) {
        const X = x * 1.06 + i * .235, Z = z - (i ? .49 : .565);
        bone(S, paint(place(new THREE.SphereGeometry(1, 14, 10), X, .135, Z,
          0, -.09 * i, 0, .14, .139, .178), '#daa078', (c, a, b, d) => {
            c.lerp(TMPC.set('#fff0cf'), smooth(.045, .24, b));
            // Soft shadow around the root of the curved claw.
            const dist = Math.hypot(a - X, b - .16);
            c.lerp(TMPC.set('#9c5540'), .66 * smooth(.14, .046, dist) * smooth(Z, Z - .10, d));
          }), paw);
        pad(X, Z + .048, .091, .117);
        const L = f ? .36 : .265;
        const claw = tube([V(X, .15, Z - .09), V(X + i * .02, .18, Z - .09 - L * .45),
          V(X + i * .048, .074, Z - .09 - L)], .061, '#6b4a3a', 10, 8, t => 1.05 - t * .92);
        paint(claw, '#6b4a3a', (c, a, b, d) => {
          const f = smooth(Z - .12, Z - .09 - L, d);
          c.lerp(TMPC.set('#f2dcb6'), f * .84);
          c.lerp(TMPC.set('#ffefce'), .44 * smooth(.18, .24, b));
        });
        bone(S, claw, paw);
      }
    }
    skin(S, fur, .016);
    // Leaves -----------------------------------------------------------------------
    const L = new Leaves(), T = V(0, 0, 1); let row = 0; for (let z = -2.98; z < 6.75;) {
      const [a, b, cy] = prof(z), r = (a + b) / 2, s = clamp(r * .58, .15, .66) * lerp(1, 1.12, smooth(2, 4, z)), tail = smooth(1.8, 3.4, z), cover = lerp(lerp(1.42, 1.98, smooth(-2.9, -1.8, z)), 2.5, tail), n = Math.max(4, Math.round(2 * cover * r / (s * .60))); for (let k = 0; k <= n; k++) {
        const h = ((k + (row % 2) * .5) / n * 2 - 1) * cover + rr(-.035, .035); if (Math.abs(h) > cover * 1.02) continue; const P = V(Math.sin(h) * a * .985, cy + Math.cos(h) * b * .985, z + rr(-.03, .03)), N = V(Math.sin(h) / a, Math.cos(h) / b, 0), d = prof(Math.min(6.9, z + .25)), d0 = prof(z - .05); N.normalize(); N.z = -(d[0] - d0[0]) / .3; const sp = Math.abs(h), tone = rr(-1, 1), e = R(); const A = z > 3.1 + rr(-.6, .6) ? 'gold' : z > 1.6 + rr(-.8, .8) ? 'fresh' : e < .42 ? 'emerald' : e < .62 ? 'sea' : 'fresh', Bq = sp < .42 ? 'rust' : z > 2 ? 'rust' : 'gold', mx = sp < .42 ? smooth(.46, .12, sp) * (.75 + .25 * e) : e > .93 ? .65 : z > 4.8 ? .35 * e : 0;
        L.add(P, N, T, s * rr(.92, 1.14) * (1 - .12 * sp / cover), spineW(z + .12), (c, t, x) => tint(c, A, e > .985 && z < 2 ? 'blush' : Bq, mx, t, x, tone), rr(.17, .29)); }
      z += s * .455; row++; }
    // Shoulder and haunch leaves ride on the legs
    for (const [n, s, x, z, up] of [['FL', -1, -.8, -1.6, 'chest'], ['FR', 1, .8, -1.6, 'chest'], ['BL', -1, -.8, 1.5, 'hip'], ['BR', 1, .8, 1.5, 'hip']]) for (let i = -2; i < 5; i++) for (let k = 0; k < 6 - (i > 2); k++) { const y = 1.62 - i * .215, h = ((k + (i % 2) * .5) / 5 * 2 - 1) * 1.45, r0 = lerp(.49, .40, clamp(i / 4)) * (i < 0 ? 1 + i * .02 : 1) * (n[0] === 'B' ? 1.08 : 1); if (Math.abs(h) > 1.5) continue; const N = V(s * Math.cos(h), .12, Math.sin(h)), P = V(x * 1.03 + s * Math.cos(h) * r0 * .92, y, z + Math.sin(h) * r0 * 1.12), tone = rr(-1, 1), e = R(); const a = smooth(1.55, 1.15, y); L.add(P, N, V(0, -1, .28), .40 * rr(.9, 1.1), [[B[up], 1 - a], [B['leg' + n], a]], (c, t, q) => tint(c, e < .5 ? 'emerald' : 'fresh', 'gold', e > .85 ? .6 : 0, t, q, tone), .2); }
    // Shallow hollows where the riders sit. Compress the scale tips over
    // the flanks, leaving the raised row in front for their palms.
    for (let i = 0; i < L.wy.length; i++) {
      const j = 3 * i, x = Math.abs(L.p[j]), y = L.p[j+1], z = L.p[j+2];
      if (y < 2.80 || x >= .66) continue;
      const front = z < -.95, dz = z - (front ? -1.65 : -.055);
      const seat = (1 - smooth(.12, .45, Math.abs(dz))) * (1 - smooth(.34, .66, x));
      if (seat <= 0) continue;
      const [rx, ry, cy] = prof(z);
      const skinY = cy + ry * Math.sqrt(Math.max(0, 1 - x*x/(rx*rx)));
      const pad = seat * smooth(.11, .30, dz + .27 + .75*Math.max(0, x-.18));
      L.p[j+1] -= .61 * pad * Math.max(0, y - skinY - .023);
      L.wy[i] *= 1 - .77 * pad;
    }
    skin(L, sc, 0);
    // Ginkgo fan at the tail tip, flank sails for flight
    this.buildSails(J, lit);
    this.buildHead(J, fur, scP, lit, skinned({ key: 'oskleaf2', soak: this.u.uSoak, wsc: 6, wdk: .22, wgl: .80, vc: true, rim: .35, side: THREE.DoubleSide, back: .55,
      uniforms: u, vhead: 'attribute vec3 lv;varying vec3 vLv;uniform float uFl,uRf,uSoak;uniform vec3 uSwH;',
      fhead: 'varying vec3 vLv;', vert: CROWNV, frag: VEIN, post: lit
    }));
    this.trim(J);
    this.garden(J);
    this.seat = new THREE.Object3D(); this.seat.position.set(0, 1.12, -.75); J.chest.add(this.seat); this.seat2 = new THREE.Object3D(); this.seat2.position.set(0, 1.22, -.1); J.body.add(this.seat2);
    this.umb = blossom(); this.umb.visible = false; root.add(this.umb);
    this.paws = ['FL', 'FR', 'BL', 'BR'].map(n => new Paw(J, n));
    this.tailYaw = new Float32Array(6);
    this.pose = 'stand'; this.cur = {}; this.t = 0; this.ph = 0; this.speed = 0; this.happy = 0; this.mood = null; this.md = MOOD.calm.slice(); this.gazePoint = V(); this.gx = 0; this.gy = 0; this.sT = 0; this.ox = 0; this.oy = 0; this.lp = V(); this.hv = V(); this.hp = V(); this.lag = [0, 0]; this.lagV = [0, 0]; this.bl = 0; this.blT = 2; this.lidMin = 0; this.root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  }
  // One skin for the seven leaves on each flank and the nine gold leaves
  // of the tail. The ribs carry the normals, shadows and rain contacts too.
  buildSails(J, lit) {
    const bones = [], leaves = [];
    const joint = (parent, x, y, z) => {
      const b = new THREE.Bone();
      b.position.set(x, y, z);
      b.rotation.order = 'YXZ';
      parent.add(b);
      bones.push(b);
      return b;
    };
    const addLeaf = (parent, x, y, z, length, base, tip, tail = false) => {
      const first = bones.length;
      const rib = joint(parent, x, y, z);
      const mid = tail ? null : joint(rib, 0, 0, length * .33);
      const end = tail ? null : joint(mid, 0, 0, length * .34);
      const g = new THREE.PlaneGeometry(1, 1, SAIL_COLS, SAIL_ROWS);
      const p = g.attributes.position, uv = g.attributes.uv, indices = [], weights = [];
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i) * 2 - 1, v = Math.abs(u), t = uv.getY(i);
        const arc = Math.sin(PI * t), ridge = Math.sin(40 * t - 9 * v);
        // Ginkgo leaves fan out into two rounded lobes with a little notch.
        // The larger flight leaves curl up on either side of a deep midrib.
        const width = tail ? .034 + .25 * smooth(.05, .98, t) :
          .054 + .56 * Math.sin(PI * t ** .85) ** .84 * (1 + .055 * ridge * t);
        const edge = tail ? (.13 * v * v + .086 * Math.exp(-v * v * 28)) * t ** 3 : 0;
        const depth = tail ? .038 * Math.cos(3 * PI * v) * t :
          .13 * (1 + v * v) * arc + .02 * ridge * v - .033 * (1 - v) ** 8;
        p.setXYZ(i, u * width, depth, length * (t - edge));
        uv.setX(i, u);
        const a = tail ? 0 : smooth(.20, .47, t), b = tail ? 0 : smooth(.53, .81, t);
        indices.push(first, tail ? first : first + 1, tail ? first : first + 2, 0);
        weights.push(1 - a, a - b, b, 0);
      }
      const tipColor = col(tip), rootColor = col(tail ? '#ab4a1f' : '#214c33');
      paint(g, base, (c, x, y, z, i) => {
        const t = uv.getY(i), v = Math.abs(uv.getX(i));
        c.lerp(rootColor, .75 * smooth(.4, 0, t));
        c.lerp(tipColor, (.62 + .18 * v) * smooth(.16, 1, t));
        c.multiplyScalar(.92 + .08 * v + .05 * Math.cos(21 * t - 9 * v));
      });
      g.computeVertexNormals();
      rib.updateWorldMatrix(true, false);
      g.applyMatrix4(rib.matrixWorld);
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
      const offset = leaves.length * p.count;
      leaves.push(g);
      return { rib, mid, end, offset };
    };
    this.fan = [];
    for (let i = -4; i <= 4; i++) {
      const q = i / 4;
      const leaf = addLeaf(J.fan, 0, -.012 * Math.abs(i), 0, 1.76 - .22 * Math.abs(q),
        '#d98126', '#ffdf72', true);
      this.fan.push({ ...leaf, q });
    }
    const greens = ['#2f7a46', '#3f8a3a', '#2a7a68', '#4d9440'];
    this.sails = [];
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const leaf = addLeaf(J.body, side * 1.05, .42 - .012 * i, -1.5 + i * .5,
        3.5 - Math.abs(i - 2) * .32, greens[i % 4], '#cde979');
      this.sails.push({ ...leaf, i, side });
    }
    const material = skinned({
      key: 'osksails', soak: this.u.uSoak, wsc: 4, wdk: .22, wgl: .80,
      vc: true, rim: .35, side: THREE.DoubleSide, back: .55, post: lit,
      vhead: 'varying vec3 vLv;', fhead: 'varying vec3 vLv;',
      vert: 'vLv=vec3(uv,fract(skinIndex.x*.37));', frag: VEIN
    });
    const skin = this.sailSkin = new THREE.SkinnedMesh(mergeGeometries(leaves), material);
    this.root.add(skin);
    this.root.updateMatrixWorld(true);
    skin.bind(new THREE.Skeleton(bones), skin.matrixWorld);
    skin.castShadow = skin.receiveShadow = true;
  }

  // A point on the fully posed sail. UV rows run from the tip to the root.
  sailPoint(leaf, u, t, out) {
    const row = Math.round((1 - clamp(t)) * SAIL_ROWS);
    const col = Math.round(clamp(.5 + u * .5) * SAIL_COLS);
    this.sailSkin.getVertexPosition(leaf.offset + row * (SAIL_COLS + 1) + col, out);
    return out.applyMatrix4(this.sailSkin.matrixWorld);
  }
  buildHead(J, fur, sc, lit, lf) {
    const u = this.u, g = headBall(), p = g.attributes.position; paint(g, '#fbeccd', (c, x, y, z) => { c.lerp(TMPC.set('#f2bd93'), smooth(-.18, -.62, y) * .45); c.lerp(TMPC.set('#f4c59c'), smooth(-1.05, -1.6, z) * .45); c.lerp(TMPC.set('#8a9a4a'), smooth(.42, .68, y) * smooth(-.75, -.2, z) * .8); c.lerp(TMPC.set('#4a6a32'), smooth(.0, .45, z) * smooth(-.3, .2, y)); });
    { const T = this.ridge = []; for (let z = -1.62; z < .1; z += .06) { let y = -9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < .13 && Math.abs(p.getZ(i) - z) < .05 && p.getY(i) > y) y = p.getY(i); if (y > -9) T.push([z, y]); } }
    const hm = this.headM = mesh(g, skinned({ key: 'oskhead', soak: this.u.uSoak, wsc: 6, wdk: .20, wgl: .40, vc: true, rim: .45, uniforms: u, vhead: 'varying vec3 vHP;' + JAW, vert: 'vHP=position;transformed=jaw(transformed);', fhead: HEADF, frag: 'diffuseColor.rgb=headCol(vHP,diffuseColor.rgb);', post: lit })); J.head.add(hm); this.hideable.push(hm); ink(hm, .015, { key: 'oskh', uniforms: u, vhead: JAW, vert: 'transformed=jaw(transformed);' });
    // A rounded tongue resting on the floor of the mouth. Rotate around
    // the same hinge as the chin so the tip never shoots past the lower lip.
    const T = this.tongue = new THREE.Group(), q = new THREE.SphereGeometry(1, 24, 16);
    const w = q.attributes.position;
    for (let i = 0; i < w.count; i++) {
      const x = w.getX(i), y = w.getY(i), t = (1 - w.getZ(i)) / 2;
      const groove = smooth(.27, 0, Math.abs(x)) * Math.max(0, y);
      w.setXYZ(i, x * (.17 - .03 * t), -.047 + y * .070 + .027 * t * t - .014 * groove, -.39 - t * .46);
    }
    q.computeVertexNormals();
    paint(q, '#a5374c', (c, x, y, z) => {
      c.lerp(TMPC.set('#fc9990'), smooth(-.58, -.83, z));
      c.lerp(TMPC.set('#922f49'), .45 * smooth(.025, 0, Math.abs(x)) * smooth(-.82, -.72, z));
    });
    T.add(mesh(q, sc));
    T.position.set(0, -.26, -.52);
    T.visible = false;
    J.head.add(T);
    // Keep the snout surface shared with the two hand targets in First Touch.
    const ns = new THREE.SphereGeometry(1, 36, 24), np = ns.attributes.position;
    for (let i = 0; i < np.count; i++) {
      const x = np.getX(i), y = np.getY(i), z = np.getZ(i);
      const sx = x * .215 * (1 + .22 * y), sy = y * .15 + .02 * Math.abs(x);
      const dx = Math.abs(sx) - .094, dy = sy + .037 + dx * (.34 + dx * 6);
      const bowl = smooth(.049, .009, Math.hypot(dx * .67, dy)) * smooth(-.32, -.66, z);
      np.setXYZ(i, sx, sy, z * .15 + bowl * .014);
    }
    ns.computeVertexNormals();
    this.nose = new THREE.Group();
    this.nose.position.set(0, -.115, -1.6);
    const nose = mesh(ns, skinned({
      key: 'oskNose', rim: .22, soak: this.u.uSoak, wsc: 6, wgl: .35, wdk: .14,
      uniforms: u, vhead: 'varying vec3 vSnout;', vert: 'vSnout=position;', fhead: NOSE,
      frag: 'diffuseColor.rgb=snout(vSnout);', post: lit
    }));
    this.nose.add(nose);
    outline(nose, .016, 0x3a1a1c);
    J.head.add(this.nose);
    // Match the slope of the cheek so the inner corner of each eye stays
    // above the snout even when its lids meet in a downward sleeping arc.
    const socket = socketGeo();
    this.eyes = [-1, 1].map(s => {
      const e = new THREE.Group();
      e.position.set(s * .484, .188, -.712);
      e.rotation.set(.25, s * -.835, s * -.04, 'YXZ');
      const q = mesh(socket, skinned({ key: 'oskeye', rim: .15, uniforms: { ...u, ...eyeU('#fce0bf', '#fff1d8', '#ffce62', '#b56a22'), uSide: { value: s } }, vhead: 'varying vec3 vHP;', vert: 'vHP=position;', fhead: EYE, frag: 'diffuseColor.rgb=eyeCol(vHP);', post: `
        vec3 glassLight=mix(outgoingLight,diffuseColor.rgb*(uAmb*.5+uSunCol*.25+.22),.5);
        ${lit}
        outgoingLight=mix(outgoingLight,glassLight,cornea);
      ` }));
      q.rotation.set(.15, -s * .117, 0, 'YXZ');
      q.scale.set(.262, .262, .149);
      q.position.z = .018;
      e.add(q);
      J.head.add(e);
      return e;
    });
    // Leaf brows: two leaves that rise, slant and worry
    this.brows = [-1, 1].map(s => {
      const b = new THREE.Group();
      b.position.set(s * .43, .475, -.70);
      const l = leafGeo(6, 9, .37, .28), uv = l.attributes.uv, pos = l.attributes.position;
      place(l, 0, 0, 0, 0, 0, 0, .34, .4, .42);
      l.rotateX(-.3);
      l.rotateY(s * 1.95);
      // Curl the stem down into the forehead even at the highest brow pose.
      for (let i = 0; i < pos.count; i++) {
        const t = uv.getY(i), base = 1 - smooth(0, .4, t);
        pos.setXYZ(i, pos.getX(i) - s * .044 * base,
          pos.getY(i) - .132 * base + .015 * Math.sin(t * PI), pos.getZ(i) + .10 * base);
      }
      l.computeVertexNormals();
      fixN(l);
      paint(l, '#8da34b', (c, x, y, z, i) => {
        tint(c, 'fresh', 'gold', .25, uv.getY(i), uv.getX(i), .2);
        c.lerp(TMPC.set('#eed975'), .3 * (1 - smooth(.0, .32, Math.abs(uv.getX(i)))));
      });
      b.add(mesh(headLeaf(l, .5 + .11 * s), lf));
      J.head.add(b);
      return b;
    });
    // Crown of autumn leaves sweeping back over the skull
    const cr = [], C = new THREE.Color(); for (let i = 0; i < 6; i++) for (let k = 0; k < 8; k++) { const ph = -.30 + i * .37 + rr(-.03, .03), h = ((k + (i % 2) * .5) / 7.5 * 2 - 1) * (i < 1 ? .85 : 1.45); if (Math.abs(h) > 1.5) continue; const d = V(Math.sin(h) * Math.cos(ph), Math.cos(h) * Math.cos(ph), Math.sin(ph)), P = sculpt(d.x, d.y, d.z).multiplyScalar(.98), N = V(d.x / .83, d.y / .77, d.z / .9).normalize(), Z = V(0, .15, 1).addScaledVector(N, -V(0, .15, 1).dot(N)).normalize().addScaledVector(N, .34 + (i < 1 ? .3 : 0)).normalize(), X = V().crossVectors(N, Z).normalize(), Y = V().crossVectors(Z, X), s = (i < 1 ? .36 : .42) * rr(.9, 1.15), l = LEAF.clone(), uv = l.attributes.uv, a = new Float32Array(uv.count * 3), tone = rr(-1, 1), mid = Math.abs(h) < .5, e = R(); for (let q = 0; q < uv.count; q++) { tint(C, mid ? 'rust' : e < .5 ? 'fresh' : 'emerald', 'gold', mid ? .25 * e : e * .4, uv.getY(q), uv.getX(q), tone); a.set([C.r, C.g, C.b], q * 3); } l.setAttribute('color', new THREE.BufferAttribute(a, 3)); l.applyMatrix4(new THREE.Matrix4().makeBasis(X.multiplyScalar(s), Y.multiplyScalar(s), Z.multiplyScalar(s)).setPosition(P)); cr.push(headLeaf(l, e)); }
    J.head.add(mesh(mergeGeometries(cr), lf));
    const pinna = earGeo();
    this.ears = [-1, 1].map(s => {
      const e = new THREE.Group(), m = mesh(pinna, sc);
      e.position.set(s * .66, .40, .02);
      e.rotation.set(-.48, -s * .55, s * .12, 'ZYX');
      m.rotation.y = s * PI / 2;
      e.add(m);
      J.head.add(e);
      return e;
    });
    // Cheek, chin and chest fluff
    const hm2 = skinned({ key: 'oskfluff', soak: this.u.uSoak, wsc: 8, wdk: .38, wgl: .45, vc: true, soft: true, uniforms: u, vhead: 'attribute vec3 lk;uniform vec3 uSwH;uniform float uFl;varying vec3 vLk;varying vec3 vHq;', vert: HAIRV, fhead: 'varying vec3 vLk;varying vec3 vHq;', frag: '{ float st=vn(vec2(vLk.z*7.+vLk.x*61.,vLk.y*3.)); diffuseColor.rgb*=mix(.86,1.06,st); }', post: HAIRF.replace('*ring*', '*ring*.35*') + lit, rim: .4, back: .35 });
    const tuft = (P, D, l, w, o, curl = 0) => lock([
      P, P.clone().addScaledVector(D, l * .45).add(V(0, l * .06, 0)),
      P.clone().addScaledVector(D, l).add(V(0, l * (curl - .22), 0))
    ], w, w * .48, { c1: '#eac493', c2: '#fff7e8', o, s: 5, sw: .7, st: .1, nb: .65 });
    // Two overlapping fans, with the upper tips curling up behind his ear.
    const fl = [];
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) {
      const under = i % 2, a = i / 15, phi = -.85 + 1.23 * a;
      const z = -.205 + .22 * under + rr(-.04, .04);
      const P = sculpt(s * Math.cos(phi) * .96, Math.sin(phi), z).multiplyScalar(.975);
      const D = V(s * (.52 + under * .22), -.42 + .73 * a, .87).normalize();
      const curl = -.04 + a * .24 + .065 * Math.sin(3.6 * i + s * .4);
      fl.push(tuft(P, D, rr(.30, .42), .105 - .025 * under, V(), curl));
    }
    // Root the short tufts under the stationary part of the chin so none
    // appear as detached slivers when the jaw opens.
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) / 4;
      const root = V(x * .31, -.555 + .04 * Math.abs(x), -.37 + rr(-.045, .045));
      fl.push(tuft(root, V(x * .46, -.80, .6).normalize(), rr(.31, .36), .085, V()));
    }
    // Stagger the soft cheek fringe and blend the underside into the ruff.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const phi = -.57 + i * .185 + .018 * Math.sin(2 * i + s);
        const root = sculpt(s * Math.cos(phi) * .915, Math.sin(phi), -.31);
        fl.push(tuft(root, V(s * (.36 + .07 * Math.sin(i * 2)), phi * .60, 1).normalize(), .32 + .039 * Math.cos(i * 2.5 + .4 * s), .073 - .004 * i, V()));
      }
      fl.push(tuft(V(s * .325, -.542, -.45), V(s * .59, -.54, .83), .285, .066, V()));
    }
    this.fluffs = []; const fm = mesh(mergeLk(fl), hm2); J.head.add(fm); const ch = []; for (let i = 0; i < 74; i++) { const a = rr(-1.25, 1.25), z = rr(-.72, 1.02), wz = -2.35 + z, q = prof(wz); const P = V(Math.sin(a) * q[0] * .96, q[2] - 1.97 - Math.cos(a) * q[1] * .96, z); ch.push(tuft(P, V(Math.sin(a) * .75, -Math.cos(a) * .8, .25 + .35 * R()).normalize(), rr(.30, .52), .115, V(0, 0, z))); } J.neck.add(mesh(mergeLk(ch), hm2));
  }
  trim(J) {
    // Braided red cord, bronze bell and two tassels
    const rope = (k, c, r) => { const pts = []; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU, q = a * 13 + k * TAU / 3; pts.push(V(Math.cos(a) * (.90 + Math.cos(q) * .032), Math.sin(a) * (.90 + Math.cos(q) * .032) - .02, Math.sin(q) * .032 + .10 * -Math.sin(a))); } return paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 260, r, 7, true), c); }; const cm = toon({ key: 'oskCord', vc: true, side: THREE.DoubleSide }), cd = mesh(merge([rope(0, '#d8382f', .042), rope(1, '#b8262a', .042), rope(2, '#f0b84a', .026)]), cm); cd.position.z = -.30; J.neck.add(cd);
    this.bellV = V();
    this.bell = new THREE.Group(); this.bell.position.set(0, -.93, -.38);
    const bp = new THREE.SplineCurve([
      [0, -.21], [.09, -.192], [.165, -.139], [.203, -.074], [.213, 0], [.19, .10],
      [.13, .17], [.06, .20], [.045, .235], [0, .24]
    ].map(q => new THREE.Vector2(...q))).getPoints(18);
    this.bell.add(mesh(merge([paint(place(new THREE.LatheGeometry(bp, 32), 0, -.20, 0), '#e8ab38', (c, x, y) => c.lerp(TMPC.set('#fff0a8'), smooth(-.2, 0, y) * .5)), paint(place(new THREE.TorusGeometry(.214, .017, 6, 32), 0, -.20, 0, PI / 2), '#c98524'), paint(place(new THREE.TorusGeometry(.212, .012, 6, 32), 0, -.225, 0, PI / 2), '#ffdf7a'), ...[-1, 1].flatMap(s => [paint(place(new THREE.SphereGeometry(1, 12, 8), s * .14, .045, 0, 0, 0, s * .45, .135, .075, .06), '#e23f36'), paint(place(new THREE.CapsuleGeometry(.028, .22, 4, 8), s * .10, -.10, .03, 0, 0, s * .42), '#c42d2c')]), paint(place(new THREE.SphereGeometry(.055, 14, 10), 0, .045, -.015), '#b8262a')]), toon({ key: 'oskBell', vc: true, rim: 1.2, vhead: 'varying vec3 vBell;', vert: 'vBell=position;', fhead: 'varying vec3 vBell;', frag: BELL }))); J.neck.add(this.bell);
  }
  garden(J) {
    // A small garden lives on his back: ferns, moss flowers and toadstools, all low and leafy
    const gd = [], top = (x, z) => { const q = prof(z); return q[2] - 1.85 + q[1] * Math.sqrt(Math.max(.05, 1 - (x / q[0]) ** 2)); }; for (let i = 0; i < 64; i++) { const a = rr(-.85, .85), z = rr(-.25, 1.25), y = top(a, z) + .02; if (Math.abs(a) < .42 && z < .35) continue; if (i % 3 === 0) for (let k = 0; k < 6; k++) { const f = leafGeo(2, 5, .11, .75), s = rr(.42, .62); f.scale(s, s, s); f.rotateX(-.75); f.rotateY(k * 1.05 + a); gd.push(place(paint(f, '#3f8a3a', (c, X, Y, Z) => c.lerp(TMPC.set('#d2ea7a'), clamp(Math.hypot(X, Z) * 1.9))), a, y, z)); } else if (i % 7 === 1) { gd.push(place(paint(new THREE.CylinderGeometry(.022, .032, .15, 8), '#fff4dc'), a, y + .09, z), paint(place(new THREE.SphereGeometry(.085, 14, 8, 0, TAU, 0, PI / 2), a, y + .15, z, .1, 0, .1, 1, .85, 1), '#e2523f'), ...[0, 1, 2, 3].map(k => place(ball(.013, '#fff8ea', 6, 5), a + Math.cos(k * 1.6) * .055, y + .20, z + Math.sin(k * 1.6) * .055, 0, 0, 0, 1, .5, 1))); } else { const c = ['#fffaf0', '#ffc6da', '#ffe27a', '#c9d6ff'][i % 4], h = rr(.14, .28); for (let k = 0; k < 6; k++) { const f = new THREE.SphereGeometry(1, 8, 5); place(f, .045, 0, 0, 0, 0, .35, .042, .009, .024); f.rotateY(k * 1.047); gd.push(place(paint(f, c), a, y + h, z)); } gd.push(place(ball(.022, '#ffb63a', 8, 6), a, y + h + .008, z, 0, 0, 0, 1, .7, 1), place(cyl(.007, .009, h, 4, '#5c9440'), a, y + h / 2, z)); } }
    for (let i = 0; i < 16; i++) R(); // where a sapling once stood: nothing tall and stalky here, or it would be taken for a thorn
    J.body.add(mesh(merge(gd), skinned({ key: 'oskplant', vc: true, side: THREE.DoubleSide, wind: 'plant', back: .4 })));
  }
  // The great blossom he carries on the pond
  setUmbrella(on) { this.umb.visible = on; }
  // A spot on his side in a bone's own space: z along the bone, a round the body (0 = his right, a quarter turn = the top). Gives the point and the way out
  skin(b, z, a) { const q = prof(Z0[b] + z), cy = q[2] - (Y0[b] ?? 1.73), c = Math.cos(a), s = Math.sin(a); return [V(c * q[0], cy + s * q[1], z), V(c / q[0], s / q[1], 0).normalize()]; }
  // A spot on top of his snout, z along it (-1.6 is the nose, 0 the brow) and x to the side: the point on the fur and which way it faces, in the world
  snout(z, x, P, N) { const T = this.ridge; let i = 0; while (i < T.length - 2 && T[i + 1][0] < z) i++; const [z0, y0] = T[i], [z1, y1] = T[i + 1], f = clamp((z - z0) / (z1 - z0)), sl = (y1 - y0) / (z1 - z0), w = lerp(.26, .62, clamp((z + 1.6) / 1.3)); P.set(x, lerp(y0, y1, f) - x * x / (w * 1.7), z); N?.set(x / (w * .85), 1, -sl).normalize(); const h = this.J.head; h.updateWorldMatrix(true, false); P.applyMatrix4(h.matrixWorld); N?.transformDirection(h.matrixWorld); return P; }
  // How he feels. Now and then you can hear it
  get mood() { return this._m; }
  set mood(m) { if (m !== this._m) { this._m = m; if (m) this.onFeel?.(m); } }
  // Things he does on top of a pose. [seconds, shape]
  play(n, o = {}) { if (!OACT[n]) return 0; this.onAct?.(n, o); this.act = { n, t: 0, d: OACT[n][0], k: 1, ...o }; return this.act.d; }
  // Which way the hill goes under him: the ground at his four feet, under the end of his nose and along his tail. (ground is set by the game)
  hill(dt, pose) {
    const G = this.gd, H = this.ground, r = this.root, R0 = r.position, T = { p: 0, r: 0, y: 0, t: 0, h: 0 }; const w = { stand: 1, sleep: 1, low: 1, rest: 1, bow: 1, nuzzle: 1, shelter: 1, sit: .55, umbrella: .55, tall: .25 }[pose] || 0;
    if (H && w && r.visible) { const c = Math.cos(r.rotation.y), n = Math.sin(r.rotation.y), at = (x, z) => H(R0.x + x * c + z * n, R0.z - x * n + z * c), h0 = at(0, 0); if (Math.abs(R0.y - h0) < .9) { const fl = at(-.8, -1.7), fr = at(.8, -1.7), bl = at(-.8, 1.55), br = at(.8, 1.55), F = (fl + fr) / 2, B = (bl + br) / 2, sl = (F - B) / 3.25, mid = (F + B) / 2 + sl * -.075; T.p = clamp(Math.atan(sl), -.66, .66) * w; T.r = clamp(Math.atan((fr + br - fl - bl) / 3.2), -.55, .55) * w; T.y = clamp(Math.max(mid, h0 - .25) - R0.y, -.8, .8) * w; const nose = at(0, -4.1) - (mid + sl * 4.1); T.h = clamp(nose * .32, 0, .8) - Math.min(0, T.p) * .32 + Math.max(0, T.p) * .10; const t1 = at(0, 4.4) - (mid - sl * 4.4), t2 = at(0, 6.3) - (mid - sl * 6.3); T.t = clamp(Math.max(t1 / 2.2, t2 / 4), -.22, .75); } }
    const jump = hyp(R0.x - G.x, R0.z - G.z) > 2.5, k = jump ? 1 : 1 - Math.exp(-dt * (pose === 'fly' ? 3 : 7)); G.x = R0.x; G.z = R0.z; for (const n in T) G[n] += (T[n] - G[n]) * k; this.lie.rotation.set(G.p, 0, G.r); this.lie.position.y = G.y;
  }
  update(dt, s = {}) {
    dt = Math.min(dt, .08); const J = this.J; this.t += dt; const t = this.t, pose = s.pose || this.pose, sp = this.speed = s.speed ?? this.speed, asp = Math.abs(sp), run = smooth(4, 8, asp);
    // Stride by distance on the ground; breathing and wing beats by time (periods from the supplied motion kit)
    const rate = pose === 'fly' ? 1 / 2.992 : clamp(asp / lerp(2.1, 5.2, smooth(1, 8, asp)), 1 / 3.927, 2.35); this.ph += dt * rate * TAU * (sp < 0 ? -1 : 1); const a = this.ph, S = Math.sin(a), C = Math.cos(a), mv = clamp(asp / 1.5), still = 1 - mv;
    const placed = this.cur.by === undefined;
    if (placed) {
      // A cut to a different location isn't a burst of forward speed.
      this.lp.copy(this.root.position);
      this.hp.set(0, 0, 0);
      this.hv.set(0, 0, 0);
    }
    const feetFree = !s.afloat && s.over?.FL == null && s.over?.FR == null && s.over?.BL == null && s.over?.BR == null;
    const ground = pose === 'stand' && feetFree, lying = pose === 'low' && feetFree;
    const A = {
      tailStand: pose === 'stand' ? 1 : 0,
      planted: ground || lying ? 1 : 0,
      lying: lying ? 1 : 0,
      stepLength: ground ? Math.min(5.6, asp / rate) : 0,
      stepLift: ground ? mv : 0,
      gallop: ground ? run : 0,
      by: 1.85, bx: 0, bz: 0, bY: 0, px: 0, chx: 0, chy: 0, nx: 0, ny: 0, hx: 0, hy: 0, hz: 0, hpx: 0, hpy: 0, tx: -.04, ty: 0, tw: .045, FL: 0, FR: 0, BL: 0, BR: 0, kFL: 0, kFR: 0, kBL: 0, kBR: 0, sFL: 0, sFR: 0, sBL: 0, sBR: 0, open: 0, lz: 0, el: 0, sw: 0, cu: 0, am: 0, rip: 0, pl: 0, tb: 0, fan: .25, br: Math.sin(t * 1.6) * .016 };
    if (pose === 'stand') {
      // Each leg: an even push through the stance, then a quick lifted swing
      const duty = lerp(.62, .42, run), w = lerp(.40, .80, run) * mv, leg = (k, h) => { const p = (((a / TAU + h) % 1) + 1) % 1; if (p < duty) A[k] = lerp(w, -w * 1.1, p / duty); else { const q = (p - duty) / (1 - duty), e = q * q * (3 - 2 * q); A[k] = lerp(-w * 1.1, w, e); A['k' + k] = -Math.sin(q * PI) * lerp(.62, 1.25, run) * mv * (k[0] === 'F' ? 1 : .9); } }; leg('FL', 0); leg('FR', lerp(.5, .12, run)); leg('BL', lerp(.75, .52, run)); leg('BR', lerp(.25, .62, run));
      A.by += (-Math.abs(S) * .05 + .02) * mv * (1 - run) + (Math.max(0, Math.sin(a + 2.2)) * .34 - .06) * run; A.bz = S * .045 * mv * (1 - run) + (s.bank || 0); A.px = C * .05 * mv * (1 - run); A.bx = Math.sin(a + .9) * .12 * run; A.chx = -Math.sin(a + .4) * .17 * run; A.hpx = Math.sin(a + .2) * .24 * run; A.chy = -S * .07 * mv * (1 - run); A.hpy = S * .09 * mv * (1 - run);
      A.nx = .06 - .14 * run + Math.sin(a * 2 + .6) * .035 * mv * (1 - run) + Math.sin(t * .8) * .02 * still; A.hx = -.10 - A.bx * .6 + Math.sin(a * 2) * .04 * mv; A.ny = Math.sin(t * .4) * .10 * still; A.hz = Math.sin(t * .53) * .05 * still; { const cu = smooth(.55, .9, Math.sin(t * .23 + 1.3)) * still, sn = Math.max(0, Math.sin(t * .31 + 4)) ** 8 * still; A.hz += cu * .20; A.hx += cu * .06 - sn * .20; A.nx -= sn * .10; A.ny += cu * -.12; } A.br -= Math.cos(a * 2 + .4) * .012 * mv * (1 - run); A.ty = Math.sin(t * .9) * .10 * still + S * .10 * mv; A.tx = -.05 + .05 * run; A.tw = .05 + .03 * mv; A.fan = .25 + .15 * Math.sin(t); }
    if (pose === 'fly') {
      // Wing beats: a strong quick pull down, a slower lift, in twos and threes when he's working, with long glides between. pitch, bank and turn come
      // from the steering; flare (0..1) is the braking before a landing; the rest of him follows a moment later, chest first and tail last
      const F = this.fl ||= { ph: 0, amp: .2, surge: 0, t: 0, yr: 0, ry: this.root.rotation.y, pi: 0, d: 0, fr: 0 }, pit = s.pitch || 0, bk = s.bank || 0, fr = F.fr = damp(F.fr, s.flare || 0, 5, dt), dv = F.d = damp(F.d, smooth(.16, .50, -pit) * (1 - fr), 3, dt); if (this.lastPose !== 'fly') { F.ry = this.root.rotation.y; F.yr = 0; F.surge = 1; F.t = 1.6; }
      const yr = clamp(Math.atan2(Math.sin(this.root.rotation.y - F.ry), Math.cos(this.root.rotation.y - F.ry)) / Math.max(dt, .004), -2, 2); F.ry = this.root.rotation.y; F.yr = damp(F.yr, yr, 3.2, dt); const pv = clamp((pit - F.pi) / Math.max(dt, .004), -2, 2); F.pi = pit; F.pv = damp(F.pv || 0, pv, 4, dt);
      if ((F.t -= dt) < 0) { F.surge = F.surge ? 0 : 1; F.t = F.surge ? 1.7 + Math.random() * 1.6 : 1.5 + Math.random() * 2.4; } const work = clamp(Math.max(s.flap || 0, Math.max(0, pit) * 1.7, F.surge * .52) * (1 - dv)); F.amp = damp(F.amp, lerp(lerp(.07, .66, work), .42, fr), 2.4, dt); F.ph += dt * TAU * lerp(lerp(.40, .82, work), 1.5, fr); const m = F.amp, ph = F.ph, th = ph + .38 * Math.sin(ph), W = q => Math.sin(th - q); this.beat = W(0) < -.2 && this.lastW >= -.2 ? m : 0; this.lastW = W(0);
      A.by = 1.75 - W(.5) * m * .62 + fr * .1; A.bx = pit + Math.cos(th - .9) * m * .10 + fr * .52; A.bz = bk; A.chx = Math.cos(th - .4) * m * .17 - fr * .10 + F.pv * .05; A.hpx = -Math.cos(th - 1.5) * m * .22 - fr * .16 - F.pv * .07; A.chy = F.yr * .13; A.hpy = -F.yr * .20;
      A.nx = -Math.cos(th - .7) * m * .16 - .04 - fr * .34 + pit * .06; A.hx = .12 - pit * .42 - Math.cos(th - .9) * m * .05 - fr * .18; A.ny = F.yr * .20; A.hy = bk * -.30 + F.yr * .20; A.hz = bk * -.42;
      // Front paws tucked under his chin, back legs streaming out behind and swinging a little; all four reach for the ground when he brakes
      const L1 = Math.sin(th - 1.7) * m, L2 = Math.sin(th - 2.2) * m; A.FL = lerp(.62 + L1 * .20 - dv * .25, .50, fr); A.FR = lerp(.56 + L2 * .20 - dv * .25, .62, fr); A.kFL = lerp(-1.85 + L1 * .15, -.35, fr); A.kFR = lerp(-1.78 + L2 * .15, -.45, fr); A.BL = lerp(-1.18 - L2 * .24 - dv * .12, .72, fr); A.BR = lerp(-1.12 - L1 * .24 - dv * .12, .60, fr); A.kBL = lerp(-.30 + L1 * .30, -.20, fr); A.kBR = lerp(-.34 + L2 * .30, -.30, fr); A.sFL = .10; A.sFR = -.10; A.sBL = lerp(-.05, -.12, fr); A.sBR = lerp(.05, .12, fr);
      A.open = 1; A.lz = 0; A.fan = lerp(lerp(.72, .25, dv), 1.15, fr); A.ty = -F.yr * .13 + bk * .06; A.tx = -Math.cos(th - 2.4) * m * .085 - F.pv * .05 - fr * .085; A.tw = .035 + m * .02; A.el = lerp(.10, .02, dv) + fr * .34; A.sw = dv * .85 + work * .04 - fr * .22; A.cu = -Math.cos(th - .9) * m * .95 + (1 - work) * .16 + fr * .42; A.am = m; A.rip = clamp((asp || 14) / 26) * .5 + dv * .6; }
    this.lastPose = pose;
    if (pose === 'sleep') { A.by = 1.02; A.chy = .62; A.ny = .72; A.hy = .5; A.hx = .1; A.nx = -.1; A.hpy = -.66; A.ty = -.5; A.tx = .015; A.tw = 0; A.FL = .9; A.FR = .7; A.kFL = A.kFR = 1.1; A.BL = 1; A.BR = .8; A.kBL = A.kBR = -1.5; A.br = Math.sin(t * 1.1) * .042; A.fan = .7; }
    if (pose === 'sit') { A.by = 2.05; A.bx = .92; A.chx = -.02; A.nx = -.42; A.hx = -.48; A.hpx = -.35; A.tx = -.16; A.FL = .06 + Math.sin(t * 1.4) * .04; A.FR = .02 + Math.sin(t * 1.4 + .8) * .04; A.kFL = -1.22; A.kFR = -1.16; A.sFL = .10; A.sFR = -.10; A.BL = A.BR = .98; A.kBL = A.kBR = -1.28; A.ty = Math.sin(t * .8) * .10; A.ny = Math.sin(t * .5) * .10; A.hz = Math.sin(t * .37) * .09; A.fan = .6; }
    // Up on his hind legs, the way his kind really do it: soles flat, tail along the ground for a prop, front paws folded and hanging
    if (pose === 'tall') { const w = Math.sin(t * .62); A.by = 2.9; A.pl = 1; A.bx = 1.20 + Math.sin(t * 1.1) * .012; A.hpx = -.25; A.chx = .06; A.nx = -.70; A.hx = -.80; A.bz = w * .018; A.BL = A.BR = -.50; A.kBL = A.kBR = -.45; A.sBL = -.07; A.sBR = .07; A.FL = -.28 + Math.sin(t * 1.3) * .035; A.FR = -.34 + Math.sin(t * 1.3 + .7) * .035; A.kFL = -1.34; A.kFR = -1.28; A.sFL = .12; A.sFR = -.12; A.tb = -.44; A.tx = 0; A.ty = Math.sin(t * .7) * .06; A.ny = Math.sin(t * .45) * .07; A.hz = Math.sin(t * .37) * .07; A.fan = .8; }
    if (pose === 'umbrella') { A.by = 1.75; A.bx = .70; A.nx = -.36; A.hx = -.36; A.hpx = -.35; A.tx = -.14; A.FR = .28; A.kFR = -.36; A.sFR = .20; A.FL = .08 + Math.sin(t * 1.2) * .04; A.kFL = -1.15; A.sFL = .10; A.BL = A.BR = .98; A.kBL = A.kBR = -1.16; A.ny = Math.sin(t * .6) * .1; A.hz = Math.sin(t * .9) * .08; A.fan = .6; }
    if (pose === 'bow') { A.by = 1.45; A.chx = -.22; A.nx = -.16; A.hx = .06; A.FL = A.FR = .55; A.kFL = A.kFR = -.7; A.BL = A.BR = .3; A.kBL = A.kBR = -.5; A.ty = Math.sin(t * 2.2) * .14; A.hz = Math.sin(t * .7) * .06; A.fan = .8; }
    // Nose down to a child's height, very still; and hunched over someone to keep the rain off
    if (pose === 'nuzzle') { A.by = 1.68; A.chx = -.17; A.nx = -.33; A.hx = .16; A.FL = A.FR = .42; A.kFL = A.kFR = -.55; A.BL = A.BR = .15; A.kBL = A.kBR = -.25; A.hz = Math.sin(t * .9) * .10; A.ny = Math.sin(t * .7) * .04; A.ty = Math.sin(t * 1.6) * .10; A.fan = .5; }
    // Down on his belly with his tail along the ground, so that somebody small can walk up it
    if (pose === 'low') { A.by = 1.20; A.nx = -.13; A.hx = .10; A.FL = A.FR = 1.02; A.kFL = A.kFR = .62; A.BL = A.BR = .92; A.kBL = A.kBR = -1.5; A.sFL = -.16; A.sFR = .16; A.hz = Math.sin(t * .6) * .05; A.ny = Math.sin(t * .43) * .07; A.tx = .058; A.tw = .002; A.ty = 0; A.fan = .35; A.br = Math.sin(t * 1.3) * .012; }
    // Lying down after a long night: chin on his paws, tail pulled in round him. If somebody he likes comes over, up comes the head
    if (pose === 'rest') { const w = this.wk = damp(this.wk || 0, this.wake || 0, 2.2, dt), br = Math.sin(t * 1.1); A.by = 1.03 + w * .05; A.chy = .30 - w * .12; A.ny = .40 - w * .16; A.hy = .26 - w * .14; A.nx = -.30 + w * .30 + br * .010; A.hx = -.02 + w * .08 - br * .012; A.hz = (1 - w) * .07 + Math.sin(t * .5) * .03 * w; A.hpy = -.52; A.ty = -.44; A.tx = .015; A.tw = .006 + w * .01; A.FL = 1.02; A.FR = .92; A.kFL = .62; A.kFR = .74; A.sFL = -.10; A.sFR = .12; A.BL = 1; A.BR = .8; A.kBL = A.kBR = -1.5; A.br = br * .034; A.fan = .55 + w * .15; }
    if (pose === 'shelter') { A.by = 1.25; A.bx = .10; A.chx = -.10; A.chy = .35; A.ny = .5; A.nx = -.30; A.hy = .35; A.hx = -.05; A.hpy = -.35; A.ty = -.32; A.tw = .01; A.FL = .7; A.FR = .8; A.kFL = A.kFR = -1.0; A.BL = A.BR = .8; A.kBL = A.kBR = -1.2; A.fan = 1; A.open = .35; A.lz = .1; }
    if (s.look) { const w = J.neck.getWorldPosition(V()), d = s.look.clone().sub(w), yaw = Math.atan2(-d.x, -d.z) - this.root.rotation.y, y = clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -1.1, 1.1); const lx = clamp(Math.atan2(d.y, hyp(d.x, d.z)), -.8, .7); A.ny += y * .42; A.hy += y * .38; A.nx += lx * .25; A.hx += lx * .5; }
    let mood = MOOD[s.mood || this.mood] || (pose === 'sleep' ? MOOD.sleep : MOOD.calm); if (this.happy > 0) { this.happy -= dt; mood = MOOD.happy; A.hz += Math.sin(t * 8) * .13; A.ty += Math.sin(t * 8) * .24; A.by += Math.abs(Math.sin(t * 8)) * .06 * still; } Object.assign(A, s.over || {});
    const K0 = this.cur, rise = this.riseT = pose === 'tall' ? (this.riseT || 0) + dt : 0, k = 1 - Math.exp(-dt * (pose === 'tall' ? 2.9 * smooth(-.1, .9, rise) : (K0.pl || 0) > .15 ? 3.2 : s.rate || 5)); for (const n in A) { const K = K0; K[n] = K[n] === undefined ? A[n] : K[n] + (A[n] - K[n]) * (pose === 'stand' && mv > .2 && /^k?[FB][LR]$/.test(n) ? 1 - Math.exp(-dt * 22) : k); }
    let K = K0; if (this.act) { const q = this.act; q.t += dt; const u = Math.min(1, q.t / q.d); K = { ...K0 }; OACT[q.n][1](K, u, q.k, t, q); if (K.lid !== undefined) mood = MOOD[K.lid] || mood; if (u >= 1) { this.act = null; const D = q.done; D?.(); } }
    this.hill(dt, s.afloat ? 'swim' : pose); if (this.scent > .01 || Math.abs(this.gd.h) > .004) { const c = this.scent || 0, w = Math.min(1, asp * .3), q = Math.sin(this.swp = (this.swp || 0) + dt * (1.7 + w * .7)) * .26 + (this.cast || 0), sf = this.snf = damp(this.snf || 0, Math.max(0, Math.sin(this.swp * 2.4)) ** 2, 9, dt); /* a slow sweep, and a soft little dip of the nose for each sniff */ if (K === K0) K = { ...K0 }; const cl = clamp(1 - this.gd.h * 1.6, .15, 1); add(K, { nx: -.60 * cl, hx: (-.26 - sf * .055) * cl, ny: q * .62, hy: q * .50, chx: -.07, by: -.11, tx: -.10, ty: -q * .25, fan: .25 }, c); K.nx += this.gd.h * .62; K.hx += this.gd.h * .30; }
    const e = this.md, mk = 1 - Math.exp(-dt * 7); for (let i = 0; i < 10; i++) e[i] += (mood[i] - e[i]) * mk;
    // On his hind legs the back feet stay exactly where they stood, and everything else is worked out from them
    let by = K.by, pz = 0; if (K.pl > .002) { const f = K.bx + K.hpx, foot = n => { const a = f + K[n], c = a + K['k' + n]; return [.85 * Math.cos(a) + .55 * Math.cos(c) + Math.max(.32 * Math.sin(c), -.60 * Math.sin(c)), -.85 * Math.sin(a) - .55 * Math.sin(c)]; }, L = foot('BL'), Q = foot('BR'); by = lerp(by, Math.sin(K.bx) + .45 * Math.cos(f) + .5 * Math.sin(f) + Math.max(L[0], Q[0]), K.pl); pz = K.pl * (1.5 - (Math.cos(K.bx) - .45 * Math.sin(f) + .5 * Math.cos(f) + (L[1] + Q[1]) / 2)); }
    J.body.position.set(K.px, by, pz); J.body.rotation.set(K.bx, K.bY, K.bz); const b = 1 + K.br; J.body.scale.set(b, b, 1 + K.br * .3); J.chest.rotation.set(K.chx, K.chy, 0); J.neck.rotation.set(K.nx, K.ny, 0); J.hip.rotation.set(K.hpx, K.hpy, 0);
    // Pass the turn from the hips to the fan. Smooth the standing tail
    // bend with the pose too, so the tip cannot pop at takeoff or landing.
    const tv = [K.ty - (K.hy + K.ny) * .04, K.tx - e[7] * .03];
    if (placed) {
      this.tailYaw.fill(tv[0]);
      this.lag[0] = tv[0];
      this.lag[1] = tv[1];
      this.lagV.fill(0);
    }
    for (let i = 0; i < 2; i++) {
      this.lagV[i] += ((tv[i] - this.lag[i]) * 26 - this.lagV[i] * 4.2) * dt;
      this.lag[i] += this.lagV[i] * dt;
    }
    const drag = 1 - Math.exp(-dt * 16);
    for (let i = 0; i < this.tailYaw.length; i++) {
      this.tailYaw[i] = i ? lerp(this.tailYaw[i], this.tailYaw[i-1], drag) : this.lag[0];
      const lift = i < 2 ? K.tb - this.gd.t * .5 - .05 * K.tailStand : .05 * K.tailStand;
      J['t' + i].rotation.set(
        this.lag[1] + lift + Math.sin(t * 1.3 - i * .7) * K.tw * .35,
        this.tailYaw[i] + Math.sin(t * 1.7 - i * .62) * K.tw, 0);
    }
    // Target in the plane already fitted to the slope. The spine and
    // saddle may twist and breathe without displacing a planted paw.
    if (K.planted > .0009) { J.body.updateMatrix(); J.chest.updateMatrix(); J.hip.updateMatrix(); }
    for (const paw of this.paws) paw.step(K, K0, a / TAU);
    this.animateSails(dt, K, this.fl ? this.fl.ph + .38 * Math.sin(this.fl.ph) : a);
    // Head with a small spring of its own
    const h = J.head, root = this.root; h.rotation.set(K.hx, K.hy, K.hz); const vx = (root.position.x - this.lp.x) / Math.max(dt, .004), vy = (root.position.y - this.lp.y) / Math.max(dt, .004), vz = (root.position.z - this.lp.z) / Math.max(dt, .004); this.lp.copy(root.position); const ry = root.rotation.y, fw = clamp(-vx * Math.sin(ry) - vz * Math.cos(ry), -30, 30), W = U.uWind.value; this.hv.x += ((W * .03 - this.hp.x) * 60 - this.hv.x * 7) * dt; this.hv.z += ((clamp(fw * .012, -.05, .22) + W * .015 - this.hp.z) * 60 - this.hv.z * 7) * dt; this.hv.y += ((clamp(-vy * .012, -.1, .12) - this.hp.y) * 60 - this.hv.y * 7) * dt; this.hp.addScaledVector(this.hv, dt); const u = this.u; u.uSwH.value.copy(this.hp); u.uFl.value = clamp(.6 + W * .5 + asp * .06 + (pose === 'fly' ? 1.4 : 0), 0, 3); u.uRf.value = damp(u.uRf.value, e[8] * .32 + (pose === 'fly' ? .05 : 0), 8, dt);
    this.animateFace(dt, s.look, e, a, pose === 'stand' ? (.08 + .105 * run) * mv : 0, pose === 'fly' ? .35 : 0);
    this.animateMuzzle(dt, e, K.br);
    this.swingBell(dt, K, a, mv, placed);
    if (this.umb.visible) { const q = J.shinFR.localToWorld(V(0, -.4, -.3)); this.root.worldToLocal(q); this.umb.position.set(q.x + .88, q.y + 3.16, q.z - .06); // the stem runs through his right paw
      this.umb.rotation.set(-.06 + Math.sin(t) * .02, 0, -.13 + Math.sin(t * .8 + 1) * .02); }
  }
  swingBell(dt, K, stride, moving, placed) {
    // A hanging weight follows the collar on a nod, then settles under
    // gravity. Use the closed-form damped spring so a long frame can't
    // launch it, even when a happy shake cuts off partway through.
    const angle = this.bell.rotation, v = this.bellV;
    const x = -K.nx - K.chx - K.bx + Math.sin(stride * 2) * .15 * moving + clamp(this.hv.z * .24, -.16, .16);
    const z = -K.bz + Math.sin(stride * 2 + 1) * .11 * moving + Math.sin(this.t * 15) * .18 * smooth(0, .12, this.happy);
    if (placed) {
      angle.set(-K.nx - K.chx - K.bx, 0, -K.bz);
      v.set(0, 0, 0);
      return;
    }
    const dx = angle.x - x, dz = angle.z - z;
    const decay = Math.exp(-7 * dt), c = decay * Math.cos(12 * dt), s = decay * Math.sin(12 * dt) / 12;
    angle.x = x + (c + 7*s)*dx + s*v.x;
    angle.z = z + (c + 7*s)*dz + s*v.z;
    v.x = (c - 7*s)*v.x - 193*s*dx;
    v.z = (c - 7*s)*v.z - 193*s*dz;
  }
  animateSails(dt, K, phase) {
    const t = this.t, o = clamp(K.open);
    const brake = o * smooth(.74, 1.15, K.fan), spread = lerp(.12, 1.15, K.fan);
    for (const { rib, q } of this.fan) {
      // Outside leaves flare a little later, then trail the turn.
      const edge = Math.abs(q);
      rib.rotation.y = q * spread;
      rib.rotation.x = -.08 * edge + Math.sin(t * 2.1 + q * 2) * .04
        + o * (Math.sin(phase - 2.4 - edge) * K.am * .14 - .22 * brake);
      rib.rotation.z = -q * (.15 + .34 * brake) - K.bz * .23;
    }
    // Exact damped spring for the shelter wing. Do not lose part of the
    // motion on long frames or let this wing drive the other side's curl.
    const goal = this.wing || 0, delta = (this.roof || 0) - goal, speed = this.rfv || 0;
    const w = Math.sqrt(11 - 2.6 ** 2), decay = Math.exp(-2.6 * dt);
    const c = Math.cos(w * dt), s = Math.sin(w * dt) / w;
    this.rfv = decay * (speed * c - (speed * 2.6 + delta * 11) * s);
    this.roof = Math.max(0, goal + decay * (delta * c + (speed + delta * 2.6) * s));
    if (!goal && this.roof < .002) this.roof = this.rfv = 0;
    const arch = Math.sin(clamp(this.roof) * PI);
    for (const { rib, mid, end, side, i } of this.sails) {
      const phi = phase - i * .17, beat = Math.sin(phi) * K.am, recover = Math.cos(phi) * K.am;
      const wave = Math.sin(t * 1.1 + i * .8 + side);
      // Blade length points along local Z. Elevate at the shoulder on X,
      // then feather slightly around Z to shed air on the return stroke.
      const lift = K.el + beat * (1.06 - i * .05) + side * K.bz * .16 + K.lz + wave * .017;
      const sweep = 1.62 - i * .165 - K.sw * (1 - i * .07) + recover * .09;
      const r = side < 0 ? smooth(0, 1, this.roof * 1.55 - i * .09) : 0;
      const breeze = Math.sin(t * .9 - i * .35) * .025;
      rib.rotation.set(
        lerp(lerp(.10, -lift, o), -.20 - arch * .49 + breeze, r),
        lerp(side * lerp(.10, sweep, o), -1.86 + i * .125, r),
        lerp(side * lerp(-1.15, .22 * recover - .045, o), .10, r)
      );
      rib.scale.setScalar(lerp(lerp(.30, 1, o), 1, r));
      // Wave through the blade, from the firm base to the yielding tip.
      const curl = o * (recover * .28 - K.cu * .18 - .035);
      const ripple = K.rip * Math.sin(t * 7.5 - i * .83 + side);
      mid.rotation.x = lerp(curl + .016 * ripple, .22 - breeze, r);
      end.rotation.x = lerp(curl * .58 + beat * .18 + ripple * .055, .29 - breeze + this.rfv * .08, r);
      end.rotation.z = side * (o * (.13 * recover + .04 * ripple) + r * breeze);
    }
  }
  animateMuzzle(dt, e, breath) {
    const x = this.vox;
    let call = 0;
    if (x) {
      x.t += dt;
      call = curve(VOX[x.k].o, x.t / x.len) * (x.j ?? 1);
      if (x.t > VOX[x.k].d * x.len) this.vox = null;
    }
    // Keep the smile through a call. Even a quiet expression parts the
    // actual lips, then the voice opens them further without a painted gap.
    const { uJ, uM } = this.u;
    const rest = e[5] * .245;
    const gape = uJ.value = damp(uJ.value, rest + (1 - rest) * clamp(call), 20, dt);
    const sniff = (this.scent || 0) * (this.snf || 0);
    const inhale = damp(uM.value.w, clamp(.32 + breath * 16 + sniff * .76), 9, dt);
    uM.value.set(e[4], e[5], e[6], inhale);
    // A small lateral swell follows the chest. Keep the nose tip planted.
    this.nose.scale.set(1 + .024 * inhale, 1 + .010 * inhale, 1);
    const T = this.tongue;
    T.visible = gape > .24;
    if (T.visible) {
      // Retract just before the lips meet. At half-gape the tongue still
      // covers the floor of the mouth while its root stays inside.
      const rise = smooth(.24, .54, gape);
      T.scale.set(.85 + .15 * rise, 1, .70 + .30 * rise);
      T.rotation.x = -gape * GAPE;
    }
  }
  // Measure from between the eyes after the complete neck, roll and body
  // pose. Positive yaw turns his -Z snout to -X, opposite iris texture X.
  animateFace(dt, look, e, stride, gait, flight) {
    const { t, u } = this;
    let x = 0, y = 0, near = 0;
    if (look) {
      const v = this.J.head.worldToLocal(this.gazePoint.copy(look));
      const centre = this.eyes[0].position;
      const forward = Math.max(.28, centre.z - v.z);
      near = 1 - smooth(1, 4, Math.hypot(v.x, v.y - centre.y, forward));
      x = Math.atan2(v.x, forward) * 1.5;
      y = Math.atan2(v.y - centre.y, hyp(v.x, forward)) * 1.55;
    }
    if ((this.sT -= dt) < 0) {
      this.sT = .8 + R() * 2.4;
      this.ox = rr(-.32, .32);
      this.oy = rr(-.21, .21);
    }
    const drift = look ? .15 : 1;
    this.gx = damp(this.gx, clamp(x + this.ox * drift, -1, 1), 18, dt);
    this.gy = damp(this.gy, clamp(y + this.oy * drift, -1, 1), 16, dt);

    // Close quickly, hold the lids together, then ease them open. Chapter
    // cues can start a blink with blT=0 or hold the eyes shut with lidMin.
    this.blT -= dt;
    if (this.blT < 0) {
      this.bl = -this.blT / .24;
      if (this.bl >= 1) {
        this.bl = 0;
        this.blT = R() < .25 ? .2 : 2.2 + R() * 4;
      }
    }
    const squeeze = bell(this.bl, 0, .30, .46, 1);
    const shut = this.lidMin || 0;
    const op = this.open = e[0] * (1 - squeeze) * (1 - shut);
    // First Touch holds already smiling eyes closed. Let the curve of
    // the lashes relax gradually when the bell rings.
    this.lidRelax = damp(this.lidRelax || 0, shut, 10, dt);
    // A nearby hand draws the pupils slightly inward. Accommodation
    // follows the glance so looking back up doesn't snap the irises.
    const focus = this.focus = damp(this.focus || 0, near, 8, dt);
    const breath = clamp(this.cur.br * 38, -1, 1);
    u.uE.value.set(op, lerp(e[1], 0, this.lidRelax), e[2], 1 + focus * .36);
    u.uG.value.set(this.gx, this.gy, e[3] * (1 - .055 * focus + .014 * breath), e[9]);

    // A blink doesn't interrupt the turn of a listening ear.
    const aperture = smooth(0, 1, op), alert = smooth(.12, .8, e[0]) * (1 - this.lidRelax);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, brow = this.brows[i], ear = this.ears[i];
      const attend = side * this.gx * alert;
      const globe = this.eyes[i].children[0];
      // As the lids close, flatten the bulge against the cheek, keeping
      // both ends of the lash just above the surface.
      globe.scale.z = lerp(.132, .149, aperture);
      brow.position.y = .475 + (e[0] - .86) * .10 + e[1] * .03
        + .018 * attend - .018 * squeeze * e[0] + .01 * this.gy * alert;
      brow.rotation.z = side * (.1 - e[2] * .42);

      // A listening ear turns towards the glance. One soft flick, with a
      // longer release, replaces the hard on/off high frequency vibration.
      const phase = (t * (i ? .146 : .17) + i * .48) % 1;
      const flick = alert * (.16 * bell(phase, .31, .334, .341, .39)
        - .034 * bell(phase, .37, .399, .402, .45));
      const lift = .12 + e[7] * .62 - clamp(this.hp.y, -.1, .1) * 2.8
        + .10 * attend + flick + .028 * breath + .012 * Math.sin(t * 1.9 + i * 2)
        + Math.sin(stride * 2 - 1.1 + i * .5) * gait;
      const sweep = .55 + this.hp.z * 2.4 + flight - .13 * attend;
      ear.rotation.z = damp(ear.rotation.z, side * lift, 13, dt);
      ear.rotation.y = damp(ear.rotation.y, -side * sweep, 10, dt);
      ear.rotation.x = damp(ear.rotation.x, -.48 - .23 * e[7] + .12 * flight, 13, dt);
      const tip = ear.children[0].morphTargetInfluences;
      const lag = lift - side * ear.rotation.z;
      tip[0] = damp(tip[0], clamp(.34 - .22 * e[7] + 1.8 * lag + .2 * flight), 10, dt);
    }
  }
}
// A huge upturned flower, torn once and mended with patchwork: eight cupped petals, a golden heart, a green stem
function blossom() {
  const g = new THREE.Group(), N = 128, M = 16, P = [], uv = [], ix = [], C = [], c = new THREE.Color();
  for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const a = j / N * TAU, q = Math.abs(Math.cos(a * 4)), R0 = 3.75 * (1 - .30 * q ** 2.6), t = i / M, r = R0 * (.05 + .95 * t); const y = -.42 + .36 * t * t + .62 * t ** 5 + .34 * q ** 2 * t ** 3 - .05 * Math.cos(a * 16) * t * t * (1 - t); P.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push((j / N + .0625) % 1.0001, t); c.set('#ffffff').lerp(col('#ffd9a6'), smooth(.45, 0, t)).multiplyScalar(1 - .22 * q ** 6 * t); C.push(c.r, c.g, c.b); }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  // u wraps at one seam: keep each quad on one side of it
  for (let k = 0; k < uv.length; k += 2) { const j = (k / 2) % (N + 1); uv[k] = j / N; }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); f.setIndex(ix); f.rotateY(-PI / 8); f.computeVertexNormals();
  const can = mesh(f, toon({ key: 'blossom', map: tex.patchwork, vc: true, side: THREE.DoubleSide, back: .55, rim: .35 })); g.add(can); outline(can, .012);
  const l = [tube([V(0, -.42, 0), V(-.05, -1.5, .06), V(-.40, -2.8, 0), V(-.62, -4.2, -.04)], .12, '#5f9a45', 16, 9, t => 1.25 - t * .4)]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, s = new THREE.SphereGeometry(1, 12, 8); place(s, .78, -.42, 0, 0, 0, .16, .85, .035, .30); s.rotateY(a); l.push(paint(s, '#6fae4d', (k, x, y, z) => k.lerp(col('#b7dc72'), clamp(Math.hypot(x, z) * .55)))); }
  l.push(place(ball(.42, '#ffcf5a', 22, 12), 0, -.38, 0, 0, 0, 0, 1, .34, 1)); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .20 + .34 * Math.sqrt(i / 26); l.push(place(ball(.055, i % 3 ? '#ffe9a0' : '#e98a34', 8, 6), Math.cos(a) * r, -.24 - r * .12, Math.sin(a) * r)); }
  g.add(mesh(merge(l), toon({ key: 'plain', vc: true, side: THREE.DoubleSide }))); return g;
}
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function mergeLk(l) { return mergeGeometries(l); }
const bone = (S, g, b) => { const n = S.wy.length; S.geo(g, 'hips'); for (let i = n; i < S.wy.length; i++) S.si[i * 4] = b; };

// What you bump into: his whole length as a row of round steps that follow the bones, so he is solid from every side,
// the camera stays outside him, and you can stand on him and be carried
const SEG = [['head', -1.35, .34], ['head', -.75, .52], ['head', -.1, .70], ['neck', -.25, .86], ['chest', -.75, 1.0], ['chest', 0, 1.0], ['body', 0, 1], ['hip', 0, 1], ['hip', .75, 1], ['t0', .1, 1], ['t0', .75, 1], ['t1', .45, 1], ['t2', .4, 1], ['t3', .4, 1], ['t4', .35, 1], ['t5', .35, 1]];
const Y0 = { head: 2.13, neck: 1.97, chest: 1.87, body: 1.85, hip: 1.85 }, Z0 = { head: -3.3, neck: -2.35, chest: -1, body: 0, hip: 1, t0: 2.35, t1: 3.25, t2: 4.09, t3: 4.86, t4: 5.57, t5: 6.21 };
// Curled up tight in the air: nothing to see but leaves, five rings of them overlapping like roof tiles
export function leafBall(r = 2.35) {
  const Q = rng(606), L = new Leaves(), c = new THREE.Color(), rows = 13; for (let i = 0; i < rows; i++) { const a = (i + .5) / rows * PI, n = Math.max(5, Math.round(Math.sin(a) * 19)); for (let j = 0; j < n; j++) { const q = (j + (i % 2) * .5) / n * TAU, N = V(Math.cos(a), Math.sin(a) * Math.cos(q), Math.sin(a) * Math.sin(q)), T = V(0, -Math.sin(q), Math.cos(q)), tone = Q(), band = Math.abs(Math.cos(a)); L.add(N.clone().multiplyScalar(r * .86), N, T, 1.28 + tone * .22, [[0, 1]], (C, t, s) => tint(C, band > .62 ? 'gold' : band > .3 ? 'fresh' : 'emerald', 'fresh', tone * .4, t, s, tone), .24, LEAF, 1.05); } }
  const g = L.build(), G = new THREE.Group(); for (const k of ['skinIndex', 'skinWeight', 'sway']) g.deleteAttribute(k); G.add(mesh(g, toon({ key: 'oskball', vc: true, rim: .5, side: THREE.DoubleSide, back: .55, vhead: 'attribute vec3 lv;varying vec3 vLv;', fhead: 'varying vec3 vLv;', vert: 'vLv=lv;', frag: VEIN, post: 'outgoingLight+=diffuseColor.rgb*(uAmb*.22+uSunCol*.05)+vec3(.55,.42,.12)*pow(rv,3.)*.5;' })), mesh(ball(r * .84, '#1d3f26'), toon({ key: 'plain', vc: true }))); return G;
}
export class OskBody {
  constructor(phys, osk) {
    this.osk = osk; this.on = false; this.c = []; const y0 = Y0, z0 = Z0;
    for (const [b, z, f] of SEG) { const q = b === 'head' ? [z < -1 ? .30 : z < -.4 ? .50 : .66, z < -1 ? .28 : z < -.4 ? .48 : .60, 2.13 + (z < -1 ? -.10 : 0)] : prof(z0[b] + z), cy = q[2] - (y0[b] ?? 1.73); [[1, .30], [.80, .62], [.52, .90]].forEach(([r, t], i) => { const c = phys.add({ t: 'c', dyn: true, x: 0, y: -999, z: 0, r: q[0] * r + (i ? 0 : .05), hy: .5, surf: 'grass', osk: true, cam: true }); c.on = false; this.c.push({ c, b, p: V(0, cy, z), hh: q[1], t, i, low: !/^(head|neck)$/.test(b) }); }); }
  }
  set(on, ground = -999) {
    const J = this.osk.J, fresh = !this.on; this.on = on; for (const s of this.c) s.c.on = on; if (!on) return; this.osk.root.updateMatrixWorld(true);
    for (const s of this.c) { const w = TMPV.copy(s.p).applyMatrix4(J[s.b].matrixWorld), top = w.y + s.hh * s.t; let bot = w.y - s.hh * (s.i ? 0 : .9); if (!s.i && s.low && bot - ground < .95) bot = ground - .3; const y = (top + bot) / 2, c = s.c; if (fresh || c.y < -900) { c.dx = c.dy = c.dz = 0; } else { c.dx = w.x - c.x; c.dz = w.z - c.z; c.dy = top - c.y - c.hy; if (Math.abs(c.dx) + Math.abs(c.dz) + Math.abs(c.dy) > .6) c.dx = c.dy = c.dz = 0; } c.x = w.x; c.z = w.z; c.y = y; c.hy = Math.max(.02, (top - bot) / 2); }
  }
}
const TMPV = V();
