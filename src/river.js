// The wild ride: a flood with a current in it, waves big enough to leap from, and everything there is to dodge, light and look at on the way.
import * as THREE from 'three';
import { Eye } from './whales.js';
import { U, GLSL, toon, mesh, glowSprite, merge, place, paint, cyl, ball, box, tube } from './gfx.js';
import { V, clamp, lerp, damp, angDiff, smooth, hyp, TAU, rng } from './util.js';
import { Swell, SWELL } from './swell.js';
import { fishGeo, join, SWIM } from './fish.js';
import { GreatWave, straight } from './claw.js';
import { rockGeo, stackMat, rootMat, plainMat, partsOf, arch } from './flora.js';
import { stack, grip, driftLog, logMat } from './drift.js';
// ---- The way -------------------------------------------------------------------------------------------
const LAKE = [[-27, -181], [-14, -172], [-1, -157], [2, -138], [14, -121], [36, -113], [58, -119], [71, -136], [66, -156], [48, -165], [30, -172], [24, -188], [34, -203], [52, -213], [66, -229], [79, -245], [92, -262]];
// Out past the lighthouse, south among the big waves, west along the inside of one, round and round the hole in the sea, and home with the
// greatest of them all behind her
const HOLE = { x: -66, z: -528, R: 20, D: 15.5 };
const SEA = [[102, -277], [109, -296], [116, -316], [127, -336], [138, -357], [147, -380], [152, -406], [152, -436], [146, -468], [134, -500], [112, -528], [84, -547], [52, -556], [22, -559], [-8, -560], [-37, -561],
  ...[34, 32, 30, 28, 26, 24.5, 23, 21.5, 20.5, 19.5, 19, 20, 23].map((q, i) => { const a = -Math.PI / 2 - i * Math.PI / 4; return [HOLE.x + Math.cos(a) * q, HOLE.z + Math.sin(a) * q]; }),
  [-42, -505], [-20, -503], [6, -506], [36, -506], [66, -498], [94, -480], [112, -452], [115, -420], [101, -392], [74, -379], [45, -379], [23, -396], [21, -424], [40, -444], [52, -466], [39, -486], [15, -490], [-3, -476], [-5, -450], [-11, -421], [-21, -398], [-24, -375], [-22, -352], [-15, -334], [4, -322], [30, -320], [56, -323], [80, -318], [97, -304], [103, -288], [101, -274]];
const LAMPS = [[2, -138], [36, -113], [71, -136], [30, -172], [52, -213], [116, -316], [147, -380], [138, -492], [-42, -528], [37, -506], [115, -430], [60, -378], [47, -455], [-5, -450], [4, -322], [80, -318]];
const UP = new THREE.Vector3(0, 1, 0), ZZ = new THREE.Vector3(0, 0, 1), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), N1 = V(), M4 = new THREE.Matrix4(), S1 = V(), P1 = V();
export class Ride {
  constructor(g) {
    this.g = g; this.sw = new Swell(g); const c = this.c = new THREE.CatmullRomCurve3([...LAKE, ...SEA].map(([x, z]) => V(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 1600; const L = this.L = c.getLength(), N = this.N = Math.ceil(L); this.pt = Array.from({ length: N + 1 }, (_, i) => { const p = c.getPointAt(i / N), t = c.getTangentAt(i / N); return { x: p.x, z: p.z, tx: t.x, tz: t.z, y: Math.atan2(-t.x, -t.z) }; });
    this.s = 0; this.lat = 0; this.lt = 0; this.sx = 0; this.shove = 0; this.on = false; this.lit = 0; this.combo = 0; this.R = rng(97); this.sB = this.near(92, -262); this.sArch = this.near(-22, -352); this.sSea = this.near(109, -296); this.boost = 0; this.said = {}; this.bore = 0; this.cues = [];
    { const n = (x, z) => this.near(x, z); this.sStorm = n(147, -380); this.sT0 = n(88, -544.5); this.sT1 = n(-22, -560.5); this.sH0 = n(-66, -562); this.sH1 = n(-66, -505); this.sFling = n(-40, -505); this.sEye0 = n(6, -506); this.sEye1 = n(24, -491.5); this.sChase = this.sEye1 + 14; this.view = { p: .15, y: 0, f: 0 }; }
    this.inv = 0; this.lv = 0; this.carry = 0;
    // How hard each bend throws her towards its outer bank
    this.kp = this.pt.map((_, i) => { const a = this.pt[Math.max(0, i - 9)].y, b = this.pt[Math.min(N, i + 9)].y; return angDiff(a, b) / 18; });
    this.lamps(); this.rocks(); this.pools(); this.ramps(); this.drift(); this.woods(); this.ribbon(); this.fish(); this.waves(); this.wrecks(); this.eye = new Eye(g, this); this.place(0);
  }
  // Distances past the whirlpool were measured before there was an eye to the storm: they count back from the end
  X(s) { return s > 1100 ? this.N - (1420 - s) : s; }
  near(x, z, a = 0, b = this.N) { let k = 0, d = 1e9; for (let i = Math.max(0, a | 0); i <= Math.min(this.N, b | 0); i++) { const p = this.pt[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; k = i; } } return k; }
  p(s, o = 0, out = V()) { const u = clamp(s / this.N) * this.N, i = Math.min(this.N - 1, u | 0), f = u - i, a = this.pt[i], b = this.pt[i + 1], tx = lerp(a.tx, b.tx, f), tz = lerp(a.tz, b.tz, f); return out.set(lerp(a.x, b.x, f) - tz * o, 0, lerp(a.z, b.z, f) + tx * o); }
  dir(s) { return this.pt[clamp(Math.round(s), 0, this.N)]; }
  width(s) { return s > this.sT0 + 8 && s < this.sT1 + 14 ? 2.5 : s > this.sH0 - 20 && s < this.sH1 ? 4 : s >= this.sH1 && s < this.sFling + 24 ? 1.5 : s > this.sChase - 10 && s < this.sArch - 20 ? 6 : s > this.sB - 34 && s < this.sB + 26 ? 3.2 : Math.abs(s - this.sArch) < 22 ? 2.6 : s > this.N - 60 ? 4.5 : s < 45 ? 3 : s > this.sB + 60 ? 12.5 : 9.5; }
  lv(x, z) { return this.g.water.lv(x, z); }
  float(o, x, z, dy, yaw, k = 1) { const w = this.g.water; o.position.set(x, w.lv(x, z) + dy, z); this.sw.lean(x, z, N1); Q1.setFromUnitVectors(UP, N1); Q2.setFromAxisAngle(UP, yaw); o.quaternion.copy(Q1).multiply(Q2); }
  // Something long lies along the water, not on one point of it
  raft(o, x, z, dy, yaw, l = 2.7) { const w = this.g.water, c = Math.cos(yaw) * l, s = -Math.sin(yaw) * l, a = w.lv(x + c, z + s), b = w.lv(x - c, z - s), m = w.lv(x, z); o.position.set(x, (a + b + 2 * m) / 4 + dy, z); o.quaternion.copy(Q1.setFromAxisAngle(UP, yaw)).multiply(Q2.setFromAxisAngle(ZZ, Math.atan2(a - b, 2 * l) * .9)); }
  // Lamps in pairs, like little gates. Tansy's light wakes them as she comes
  lamps() {
    const g = this.g, wood = merge([place(cyl(.62, .50, .46, 16, '#8a5a3c'), 0, .02, 0), place(new THREE.TorusGeometry(.62, .075, 8, 24), 0, .20, 0, Math.PI / 2), place(new THREE.TorusGeometry(.58, .06, 8, 24), 0, -.06, 0, Math.PI / 2), place(cyl(.055, .085, 3.1, 8, '#6b432f'), 0, 1.6, 0), tube([V(0, 3.02, 0), V(.10, 3.34, 0), V(.42, 3.42, 0), V(.62, 3.22, 0)], .045, '#6b432f', 14, 7), tube([V(0, 2.4, 0), V(.22, 2.75, 0), V(.42, 3.38, 0)], .028, '#8a5a3c', 8, 6), place(cyl(.10, .10, .06, 10, '#c9a04a'), .62, 3.10, 0), place(cyl(.10, .10, .06, 10, '#c9a04a'), .62, 2.26, 0), ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU; return place(ball(.15, ['#e98aa6', '#fff0d8', '#f2b45c'][i % 3], 8, 6), Math.cos(a) * .56, .30, Math.sin(a) * .56, 0, 0, 0, 1, .55, 1); }), ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU + .3; return place(ball(.24, i % 2 ? '#5f9a4c' : '#7fb35a', 8, 5), Math.cos(a) * .66, .22, Math.sin(a) * .66, 0, -a, .2, 1.2, .16, .8); })]);
    const lg = new THREE.SphereGeometry(.36, 20, 16); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + .05 * Math.cos(p.getY(i) * 46); p.setXYZ(i, p.getX(i) * f, p.getY(i) * 1.12, p.getZ(i) * f); } lg.computeVertexNormals(); } paint(lg, '#ffb45c');
    this.gates = LAMPS.map(([x, z], i) => { const s = this.near(x, z), W = s > this.N - 90 ? 8 : s > this.sSea ? 10.5 : 8.4; return { s, on: false, i, posts: [-1, 1].map(k => { const p = this.p(s, k * W), o = new THREE.Group(); o.scale.setScalar(1.35); const mt = toon({ key: 'buoy', vc: true, emissive: '#ffa63e', ei: 0, rim: .5 }), l = mesh(lg, mt); l.position.set(.62, 2.68, 0); o.add(mesh(wood, plainMat), l); const gs = glowSprite('#ffb04e', 13, 0), g2 = glowSprite('#ffe2a8', 3.4, 0), wait = glowSprite('#cfe0ff', 1.3, 0); for (const q of [gs, g2, wait]) q.position.copy(l.position); o.add(gs, g2, wait); g.add(o); const col = g.col(g.phys.cyl(p.x, 1, p.z, .5, 7, { cam: false, soft: true })); return { o, mt, gs, g2, wait, h: 0, x: p.x, z: p.z, col, yaw: this.dir(s).y + (k < 0 ? 0 : Math.PI), ph: i * 1.7 + k }; }) }; });
  }
  // Teeth in the water, each in a collar of foam. There is always a wide way round
  rocks() {
    const g = this.g, R = this.R, sB = this.sB, at = (x, z) => this.near(x, z), list = []; const row = (x, z, L) => L.forEach(([ds, o, r, h]) => list.push([at(x, z) + ds, o, r, h]));
    row(58, -119, [[-6, 7.5, 1.5, 3.2], [4, -7, 1.7, 3.8], [13, 7.8, 1.9, 4.4], [24, -7.6, 1.5, 3.0]]); row(48, -165, [[2, 8, 1.8, 4], [13, -7.4, 1.6, 3.4]]); row(24, -188, [[-2, -8, 2, 4.6], [9, 10.5, 1.7, 3.6], [22, -8.6, 1.5, 3]]); row(66, -229, [[-6, 8.6, 1.8, 3.6], [2, -8.8, 1.6, 3.2]]);
    row(127, -336, [[-6, 10.5, 2, 5], [6, 12, 2.6, 7], [20, 12, 3.2, 9], [34, 12.5, 2.4, 6], [13, -10, 1.8, 3.8]]); row(152, -441, [[-3, 10.5, 3.2, 14], [7, -11, 2.8, 11]]); row(138, -492, [[-13, -11, 3.4, 15], [10, 11.5, 3.0, 12]]); row(30, -320, [[-10, 12, 2.4, 6], [16, -11, 2.2, 5], [38, 12, 2.6, 7]]);
    // And teeth right in the middle of the way: she has to be steered round these
    const n0 = list.length, R2 = rng(401); list.push([170, 2.5, 1.2, 2.6], [218, -4, 1.4, 3], [230, 3, 1.5, 3.2], [484, -4, 2.0, 5.2], [507, -1, 1.8, 5], [530, 3, 2.0, 5.6], [538, -4, 1.6, 4.6], [588, -3, 2.0, 5.6], [598, 6, 1.8, 5], [1166, 3, 1.7, 6], [1186, -3, 1.7, 6], [1206, 2.6, 1.7, 6]); for (let i = n0; i < list.length; i++) list[i][0] = this.X(list[i][0]);
    const big = [], roots = []; this.rk = list.map(([s, o, r, h], i) => { const p = this.p(s, o), wl = 4.5, S = stack(i + 1, r, p.z < -384 ? -6.5 : 1.0, wl + h, wl), tall = h > 6.5; S.g.translate(p.x, 0, p.z); big.push(S.g);
      // The tall ones have a tree on them, standing on the rock itself, with its roots over the edge
      if (tall) { const n = i % 2 ? 'pine' : 'blossom', k = Math.min(.34 + r * .075, S.flat * .62); for (const [geo, mt] of partsOf(arch[n])) if (geo) { const t = mesh(geo, mt); t.position.set(p.x + S.top.x, S.top.y - .10 * k, p.z + S.top.z); t.rotation.y = i; t.scale.setScalar(k); g.add(t); } const G = grip(S, i, k * 1.7); G.translate(p.x, 0, p.z); roots.push(G);
        for (let q = 0; q < 3; q++) { const a = i * 2.1 + q * 2.3, e = S.on(a, S.top.y - .32), z = .26 + .09 * ((i + q) % 3); for (const [geo, mt] of partsOf(arch.bush)) if (geo) { const t = mesh(geo, mt); t.position.set(p.x + lerp(S.top.x, e.x, .74), S.top.y - .26, p.z + lerp(S.top.z, e.z, .74)); t.rotation.y = a; t.scale.setScalar(z); g.add(t); } } }
      g.col(g.phys.cyl(p.x, 0, p.z, r * 1.02, 4.5 + h, { cam: false })); return { x: p.x, z: p.z, r, s, o }; });
    const m = g.add(mesh(merge(big), stackMat)); m.frustumCulled = false; if (roots.length) g.add(mesh(merge(roots), rootMat)).frustumCulled = false;
    // Foam that heaves up and down round each foot
    const N = this.rk.length, fg = new THREE.RingGeometry(.86, 1.75, 40, 4); fg.rotateX(-Math.PI / 2); this.col = new THREE.InstancedMesh(fg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec3 w;varying vec2 q;void main(){q=position.xz;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: GLSL + 'varying vec3 w;varying vec2 q;void main(){float r=length(q),n=vn(w.xz*1.5+uTime*.4)*.55+vn(w.xz*4.2-uTime*.8)*.45,e=.5+.5*sin(uTime*1.7+w.x);float a=smoothstep(1.72,1.05,r+e*.16)*smoothstep(.40,.66,n+smoothstep(1.35,.95,r)*.42);if(a<.02)discard;gl_FragColor=vec4(fogged(min(uAmb*.95+uSunCol*.42+.10,vec3(1.25)),w),a*.92);}' }), N); this.col.frustumCulled = false; this.col.renderOrder = 4; g.add(this.col);
  }
  pools() { this.pl = [[66, -156, -5.4, 5.6], [150, -396, 5, 7], [-14, -333, -5, 6]].map(([x, z, o, r], i) => { const s = this.near(x, z), p = this.p(s, o); this.sw.V[i].set(p.x, p.z, r, r * .42); return { s, x: p.x, z: p.z, r, o }; }); }
  // Standing waves. She goes up the back of one and off the top
  ramps() { this.rp = [[50, -115.5, 1.5, 8.6], [31, -200, 1.7, 9], [0, 0, 3.1, 14.6], [134, -350, 2.4, 10.6], [-41, -505, 4.6, 15.5], [17, -321, 2.2, 9.6]].map(([x, z, a, v], i) => { const s = i === 2 ? this.sB - 24 : this.near(x, z), p = this.p(s), y = this.dir(s).y; this.sw.R[i].set(p.x, p.z, y, a); return { s, v, a, i, done: false }; }); }
  drift() {
    const g = this.g, geos = [1, 2, 3].map(driftLog);
    this.reefs(); this.logs = [[76, 0], [187, -12], [187, -4], [187, 4], [187, 12], [556, 0], [622, -12], [622, -4], [622, 4], [622, 12]].map(([s, o], i) => { const p = this.p(s, o), m = mesh(geos[i % 3], logMat()); g.add(m); return { m, s, x: p.x, z: p.z, x0: p.x, z0: p.z, vx: 0, vz: 0, yaw: this.dir(s).y + (i % 2 ? .14 : -.12), on: true, dn: 0 }; });
    this.lc = new THREE.InstancedMesh(this.col.geometry, this.col.material, this.logs.length); this.lc.frustumCulled = false; this.lc.renderOrder = 4; g.add(this.lc);
  }
  // Reefs that lie right across the way, too shallow to swim: she has to be up in the air for the whole length of them. Rings of light hang where her fins will carry her
  reefs() {
    const g = this.g, R = rng(733), big = []; this.rf = [[246, 283], [392, 419], [1311, 1361]].map(q => q.map(s => this.X(s))).map(([a, b]) => { const st = []; for (let s = a + 1.5; s < b - 1; s += 2.6) for (let k = 0; k < 4; k++) { const o = -11.5 + k * 7.4 + (R() - .5) * 5.4, p = this.p(s + (R() - .5) * 2.2, o); if (g.phys.height(p.x, p.z) > 4.2) continue; const h = 1.0 + R() * 1.25, r = .55 + R() * .75; st.push([p.x, p.z, r]); big.push(place(rockGeo(st.length * 5 + a, ['#5f6478', '#6e6a80', '#565f70'][(k + st.length) % 3], .95), p.x, 4.5 + h * .1, p.z, (R() - .5) * .7, R() * 6, (R() - .5) * .7, r * .85, h * 1.05, r)); } return { a, b, st, told: false }; }); const m = g.add(mesh(merge(big), stackMat)); m.frustumCulled = false;
    const n = this.nS = Math.max(...this.rf.map(q => q.st.length)); this.cs = new THREE.InstancedMesh(this.col.geometry, this.col.material, n); this.cs.frustumCulled = false; this.cs.renderOrder = 4; this.cs.count = 0; g.add(this.cs);
    const T = new THREE.TorusGeometry(5.6, .10, 8, 72), pl = [T, ...Array.from({ length: 24 }, (_, i) => place(ball(i % 3 ? .13 : .24, '#ffffff', 10, 8), Math.cos(i / 24 * TAU) * 5.6, Math.sin(i / 24 * TAU) * 5.6, 0))]; for (const q of pl) if (!q.attributes.color) paint(q, '#ffffff'); const rg = merge(pl);
    this.rings = [[133, 4.0], [259, 4.6], [404, 2.9], [443, 5.4], [635, 3.0], [1088, 11.5], [1322, 4.7], [1343, 4.3], ...[44, 112, 180, 246, 312].flatMap(d => [[-this.sEye0 - d - 15, 6.0], [-this.sEye0 - d - 38, 5.0]])].map(([s, y]) => [s < 0 ? -s : this.X(s), y]).map(([s, y], i) => { const p = this.p(s), mt = new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, 1.55, 1.75), transparent: true, opacity: .95, vertexColors: true, fog: false }), o = new THREE.Group(), m = new THREE.Mesh(rg, mt), gl = glowSprite('#8fe9ff', 17, .30); m.frustumCulled = false; o.add(m, gl); o.rotation.y = this.dir(s).y; g.add(o); return { s, y, x: p.x, z: p.z, o, m, mt, gl, k: 1, got: false }; });
  }
  // The drowned wood: wisteria and willow standing up to their knees in the lake, with lanterns still hanging in some of them
  woods() {
    const g = this.g, R = this.R, L = [[18, 15], [30, -14], [47, 16], [62, -15], [80, 15.5], [96, -15], [119, 19], [150, 16], [163, -15.5], [178, 15], [196, -14.5], [214, 14.5], [228, -14]], gl = []; this.tr = []; L.forEach(([s, o], i) => { const p = this.p(s, o), h = g.phys.height(p.x, p.z); if (h > 3 || h < -7) return; const n = ['wisteria', 'willow', 'blossom'][i % 3], a = arch[n]; if (!a) return; const k = 1.15 + R() * .35, y = Math.max(h, 2.6); for (const [geo, mt] of partsOf(a)) if (geo) { const t = mesh(geo, mt); t.position.set(p.x, y, p.z); t.rotation.y = R() * 6; t.scale.setScalar(k); g.add(t); } g.col(g.phys.cyl(p.x, 0, p.z, .7, 12, { cam: false })); for (let q = 0; q < 2; q++) { const b = R() * TAU, s1 = glowSprite('#ffb45a', 2.6, .8); s1.position.set(p.x + Math.cos(b) * 2.1, y + 4.6 + R() * 1.2, p.z + Math.sin(b) * 2.1); g.add(s1); gl.push(place(ball(.2, '#ffc46a', 12, 9), s1.position.x, s1.position.y, s1.position.z, 0, 0, 0, 1, 1.25, 1)); } }); if (gl.length) g.add(mesh(merge(gl), toon({ key: 'plE', vc: true, emissive: '#ff9a3a', ei: 1 }), false));
  }
  // The current itself: bright streaks down the middle of the way, so the eye always knows where the water is going
  ribbon() {
    const n = 5, st = 2.5, M = Math.ceil(this.N / st), P = [], A = [], ix = []; for (let i = 0; i <= M; i++) { const s = Math.min(this.N, i * st); for (let j = 0; j < n; j++) { const k = j / (n - 1) * 2 - 1, p = this.p(s, k * Math.min(5.2, this.width(s) + 1.2)); P.push(p.x, 0, p.z); A.push(k, s); if (i < M && j < n - 1) { const a = i * n + j; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } } } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('a', new THREE.Float32BufferAttribute(A, 2)); geo.setIndex(ix);
    this.uS = { value: 0 }; const m = this.rb = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...this.sw.u, uS: this.uS }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: GLSL + SWELL + 'attribute vec2 a;uniform float uLv;varying vec2 v;varying vec3 w;void main(){v=a;float c;w=vec3(position.x,uLv+swell(position.xz,c)+.07,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: GLSL + 'uniform float uS;varying vec2 v;varying vec3 w;void main(){float e=1.-abs(v.x),f=v.y-uTime*15.,wv=v.x+.05*sin(v.y*.35)+.03*sin(v.y*.9+2.),n=vn(vec2(wv*15.+3.,f*.055))*.55+vn(vec2(wv*41.,f*.13))*.45,br=smoothstep(.30,.62,vn(vec2(wv*60.,f*.8)));float a=smoothstep(.60,.78,n+e*.07)*(.35+.65*br)*smoothstep(0.,.35,e)*smoothstep(uS-6.,uS+10.,v.y)*smoothstep(uS+120.,uS+55.,v.y);if(a<.01)discard;float nr=smoothstep(3.,16.,distance(w,cameraPosition));gl_FragColor=vec4(mix(vec3(.46,.86,.95),vec3(.86,.97,1.),smoothstep(.75,.95,n))*(uAmb*1.1+.36),a*.60*nr);}' })); m.frustumCulled = false; m.renderOrder = 3; this.g.add(m);
  }
  // Glowing flying fish keep her company
  fish() {
    const n = this.nF = 34, g = join(fishGeo({ nz: 18, na: 12, wing: [.50, .10], dorsal: .05, tail: [.15, .25, .12], eye: .019, prof: [[0, .010, .008, .010], [.02, .026, .022, .024], [.07, .040, .036, .036], [.16, .054, .052, .054], [.30, .060, .060, .064], [.44, .054, .056, .060], [.58, .042, .044, .046], [.70, .028, .032, .032], [.80, .016, .024, .022], [.86, .009, .024, .024]] }));
    // One draw for the school. Each active fish carries its own fin spread,
    // tail phase and bank, independent of the order in the instance buffer.
    const phase = this.fishPhase = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('aFlight', phase.setUsage(THREE.DynamicDrawUsage));
    const vary = 'varying vec4 vF; varying vec3 vP, vFlight; varying vec2 vQ;';
    this.fm = new THREE.InstancedMesh(g, toon({
      key: 'river-fish', side: THREE.DoubleSide, rim: .85, back: .48,
      vhead: 'attribute vec4 aF, aFlight;' + vary + SWIM,
      vnormal: `
        vec3 sn=objectNormal, finP=position;
        float fan=aFlight.x, beat=aFlight.y;
        if (aF.x==1. && aF.w!=0.) {
          // Sweep the long rays back along the flank under water. The
          // smaller pelvic fins open a fraction later and trail the bank.
          float rear=step(.05,position.z), side=aF.w;
          vec2 root=mix(vec2(.052,-.215+.035*uv.x),vec2(.034,.065+.02*uv.x),rear);
          vec2 ray=vec2(abs(position.x),position.z)-root;
          float len=length(ray), openFin=fan*mix(1.,fan,rear);
          vec2 folded=vec2(.20-.12*uv.x,.975)*len;
          vec2 sweep=mix(folded,ray,openFin);
          float flex=.22+.13*sin(beat*.65-uv.y*1.8-rear*.7)+.09*aFlight.z*side;
          finP.x=side*(root.x+sweep.x);
          finP.z=root.y+sweep.y;
          finP.y=mix(-.030,-.060,rear)+sweep.x*flex*openFin*(1.-1.38*rear);
          sn=normalize(vec3(-side*flex*openFin*(1.-1.38*rear),1.,0.))*sign(sn.y);
        }
        vec3 sq=swim(finP,sn,vec4(aF.xyz,0.),beat,mix(.145,.047,fan),.09*aFlight.z,0.);
        objectNormal=sn;
        vF=aF; vP=position; vQ=uv;
        vFlight=vec3(fan,fract(aFlight.w*.618034),beat*.33+aFlight.w);
      `,
      vert: 'transformed=sq;', fhead: vary,
      frag: `
        vec3 moonGlow=vec3(0.);
        {
          float hue=vFlight.y, fan=vFlight.x;
          vec3 sky=mix(vec3(.19,.71,1.),vec3(.17,.98,.83),hue);
          vec3 deep=mix(vec3(.023,.08,.33),vec3(.015,.25,.32),hue);
          vec3 pearl=vec3(.86,1.,1.);
          // Broad highlights travel across a whole fin, with no random flashes.
          float shine=pow(max(0.,cos(vFlight.z-vF.y*6.-vQ.y*.9)),8.);
          vec3 c;
          if (vF.x<.5) {
            c=mix(pearl,deep,smoothstep(-.041,.033,vP.y));
            vec2 rows=vec2(vF.y*39.,vQ.x*18.);
            float detail=1.-smoothstep(.23,.96,length(fwidth(rows)));
            rows.y+=.5*mod(floor(rows.x),2.);
            float scale=length(fract(rows)-vec2(0.,.5));
            float scallop=1.-smoothstep(.028,.10,abs(scale-.47));
            c+=sky*scallop*detail*smoothstep(.15,.21,vF.y)*(.23+.26*shine);
            float edge=abs(vP.y-.005-.005*cos(vF.y*8.));
            float aa=clamp(fwidth(vP.y),.002,.024);
            float stripe=(1.-smoothstep(.003,.008+aa,edge))*smoothstep(.11,.20,vF.y);
            moonGlow=sky*(.052+stripe*(.67+shine*.66)*(.012/(.012+aa)));
          } else if (vF.x<1.5) {
            float tip=smoothstep(.72,1.,vQ.y);
            float rays=.5+.5*cos(vQ.x*43.98);
            float detail=1.-smoothstep(.04,.17,fwidth(vQ.x));
            c=mix(deep,sky,.18+.57*vQ.y);
            c=mix(c,pearl,.4*rays*rays*detail+.29*tip);
            float rim=smoothstep(.905,.995,vQ.y);
            vec3 trim=mix(pearl,vec3(1.,.71,.39),.35+.45*hue);
            moonGlow=sky*(.07+.22*vQ.y+.11*detail*rays)+trim*(rim*.4+shine*tip*.52)*fan;
          } else {
            vec2 eye=vec2(vP.y-.014,vP.z+.315);
            c=mix(vec3(.01,.018,.048),vec3(1.,.76,.36),smoothstep(.009,.014,length(eye)));
            moonGlow=pearl*(1.-smoothstep(.002,.005,length(eye-vec2(.005,-.004))));
          }
          diffuseColor.rgb=c;
        }
      `,
      post: 'outgoingLight+=moonGlow;'
    }), n);
    this.fm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fm.frustumCulled = false;
    this.fm.count = 0;
    this.g.add(this.fm);
    this.F = Array.from({ length: n }, (_, i) => ({
      random: rng(1741 + i * 947), side: i % 2 ? -1 : 1, wait: (i * .381966 % 1) * 1.45,
      age: 0, duration: 0, featured: false
    }));
  }
  updateFish(dt, f) {
    const { g, s, fm, fishPhase } = this, { newt: nw, water } = g;
    // Let the school land before the whirlpool, the hard turn into the
    // breaking wave and the final arch. Keep the water clear for those beats.
    const sea = this.on && s > this.sSea - 6 && !(s > this.sH0 - 30 && s < this.sFling)
      && !(s > this.sEye1 - 174 && s < this.sChase + 28) && !(s > this.N - 98);
    // Two staggered files open out either side of the rings in the
    // moonlit eye, just as Tansy spots them. Keep the centre lane clear.
    const cue = this.sEye0 + 140;
    let count = 0;
    for (let i = 0; i < this.F.length; i++) {
      const q = this.F[i], side = q.side, pair = i >> 1;
      if (!sea && q.age >= q.duration) continue;
      q.age += dt;
      if (q.age >= q.duration) {
        if (!sea) continue;
        const fan = s > cue - 58 && s < cue + 60;
        if (fan) {
          if (i >= 16 || q.featured || s < cue - 9 + 2.7 * pair + (side < 0 ? 1 : 0)) {
            q.age = q.duration;
            continue;
          }
          q.featured = true;
        } else if (q.age < q.duration + q.wait) continue;
        const R = q.random, lane = pair % 5;
        q.age = 0;
        q.duration = fan ? 1.84 + .16 * R() : 1.16 + .46 * R();
        q.wait = .28 + .84 * R();
        q.size = fan ? 1.65 + .35 * R() : 1.05 + .64 * R();
        q.height = fan ? 6.7 - .27 * pair + .34 * R() : 2.55 + 1.83 * R();
        // Stagger neighbours so their wing tips have room to unfold.
        q.offset = side * (fan ? 7 + pair * .96 : 7.1 + lane * 2.12 + .38 * R());
        const lead = fan ? 13 - 1.66 * pair : -4 + 7.2 * Math.floor(pair / 5) + (lane % 2) * 2.4 + 1.25 * R();
        q.x = nw.x + f.x * lead - f.z * q.offset;
        q.z = nw.z + f.z * lead + f.x * q.offset;
        q.yaw = nw.yaw;
        q.start = s + lead;
        q.length = Math.max(12, nw.sp) * q.duration * (fan ? 1.06 : .98 + R() * .105);
        q.follow = this.pt && q.start + q.length < this.N - 1;
        q.bow = (fan ? 2.2 : R() * .96 - .36) * side;
        q.beat = TAU * R();
        q.wet = true;
      }
      const u = q.age / q.duration, arc = 4 * u * (1 - u);
      const along = q.length * u, drift = q.bow * u * u;
      // Follow the bend on the actual course. The newt's bearing alone
      // would send the outside file straight across the steering lane.
      let yaw = q.yaw;
      if (q.follow) {
        const at = q.start + along;
        this.p(at, q.offset + drift, P1);
        this.p(at + .6, q.offset + drift, N1);
        yaw = Math.atan2(P1.x - N1.x, P1.z - N1.z);
      } else {
        const sn = Math.sin(yaw), cs = Math.cos(yaw);
        P1.set(q.x - sn * along + cs * drift, 0, q.z - cs * along - sn * drift);
      }
      const level = water.lv(P1.x, P1.z);
      if (!q.age) q.level = level;
      const rise = q.height * arc * (1.28 - .28 * arc);
      const height = rise - .70 + clamp(q.level - level, -1, 1) * arc * .58;
      P1.y = level + height;
      const proximity = g.cam.shot ? smooth(7, 13, P1.distanceTo(g.gfx.cam.position)) : 1;
      if (q.wet !== (height < 0)) {
        q.wet = height < 0;
        if (proximity > .5 && (!q.wet || i % 3 === 0)) g.fx.splash(V(P1.x, level, P1.z), 1);
      }
      if (!proximity) continue;
      const spread = smooth(.03, .26, u) * smooth(.96, .72, u);
      const pitch = Math.atan2(4 * q.height * (1 - 2 * u) * (1.28 - .56 * arc), q.length);
      const bank = Math.sin(q.beat + u * 4.6) * .22 - q.bow * .076;
      yaw -= Math.atan2(2 * q.bow * u, q.length);
      Q1.setFromEuler(E1.set(pitch, yaw, bank * arc, 'YXZ'));
      fm.setMatrixAt(count, M4.compose(P1, Q1, S1.setScalar(q.size * proximity)));
      fishPhase.setXYZW(count++, spread, q.beat + q.age * 13 + .9 * Math.sin(TAU * u), bank, i);
    }
    fm.count = count;
    if (count) fm.instanceMatrix.needsUpdate = fishPhase.needsUpdate = true;
  }
  place(s) { this.s = s; this.sw.at(this.p(s).x, this.p(s).z); }
  // ---- Steering: the river pushes, and it does not care where. Every bend throws her at its outer bank, and only the reins keep her off it ----
  rim(s) { return s < 45 ? 99 : s > this.sT0 - 16 && s < this.sT1 + 6 ? lerp(15.5, 5.3, smooth(this.sT0 - 16, this.sT0 + 30, s)) : s > this.sH0 && s < this.sH1 ? 6.8 : s >= this.sH1 - 1 && s < this.sFling + 40 ? 99 : s > this.sChase && s < this.sArch - 26 ? 11 : Math.abs(s - this.sArch) <= 27 || s > this.N - 60 || s > this.sB - 36 && s < this.sB + 34 ? 99 : s > this.sB + 60 ? 15.5 : 11.5; }
  get safe() { const s = this.s; return !this.on || this.hush || this.inv > 0 || this.g.cam.shot || s < 40 || s > this.N - 45 || s > this.sB - 34 && s < this.sB + 26 || Math.abs(s - this.sArch) < 28; }
  pull(s, sp) { if (s < 34 || s > this.sB - 40 && s < this.sB + 26 || Math.abs(s - this.sArch) < 34 || s > this.N - 60) return 0; if (s > this.sH0 && s < this.sH1) return -1.9; if (s > this.sT0 && s < this.sT1) return 1.0; return clamp(this.kp[clamp(Math.round(s + 6), 0, this.N)] * sp * sp * .13, -1.9, 1.9); }
  // Push, and she turns that way at once; let go, and she straightens up and keeps to the line she is on. Nothing slides
  steer(nw, I, dt) {
    const s = this.s = this.near(nw.x, nw.z, this.s - 4, this.s + 26), W = this.width(s), p = this.dir(s), lat = this.now = -(nw.x - p.x) * p.tz + (nw.z - p.z) * p.tx, air = nw.air, sp = Math.max(9, nw.sp);
    // Wedged against something? Then the river takes over for a moment and sweeps her back into the middle
    this.help(dt); this.pace = damp(this.pace ?? 9, clamp((s - (this.sl ?? s)) / Math.max(dt, .001), -30, 40), 3, dt); this.sl = s; this.jam = s > 24 && s < this.N - 40 && !(this.slack > .2) && (nw.sp < 7 && !air || this.pace < 2.5) ? (this.jam || 0) + dt : Math.max(0, (this.jam || 0) - dt * 2); if (this.jam > .55 && !(this.free > 0)) { this.free = 1.1; this.jam = 0; this.pace = 9; g0(this, nw); if (Math.abs(s - this.sB) < 18) { nw.sp = Math.max(nw.sp, 16); nw.launch(14); } } this.free = Math.max(0, (this.free || 0) - dt);
    const led = this.free > 0 || this.hush, E = this.rim(s), M = E > 90 ? W + 1 : E + 3, over = Math.abs(lat) - E, x = led ? 0 : Math.sign(I.x) * Math.pow(clamp((Math.abs(I.x) - .05) / .95), 1.25);
    this.sx = damp(this.sx, x, Math.abs(x) > Math.abs(this.sx) && x * this.sx >= 0 ? 12 : 17, dt); this.shove = damp(this.shove, 0, 3, dt); if (Math.abs(this.shove) < .05) this.shove = 0;
    const lv = this.lv = (lat - (this.ll ?? lat)) / Math.max(dt, .001); this.ll = lat; const hand = Math.abs(this.sx);
    // The line she keeps is wherever she was when the push stopped. In the bends the river leans on her a little, and a whirlpool pulls
    if (led) this.lat = damp(this.lat, 0, 5, dt); else { if (hand > .05) this.lat = lerp(this.lat, lat + clamp(lv, -14, 14) * .11, Math.min(1, hand * 3)); this.lat += (this.pull(s, nw.sp) * (1 - hand * .7) + this.shove) * (air ? .3 : 1) * dt; this.lat = clamp(this.lat, -M, M); }
    if (over > 0 && !this.safe) { g0e(this, nw, dt); this.lat = damp(this.lat, Math.sign(lat) * (E - 2.5), 1.5, dt); }
    // Which way that means she should be pointing: along the river, turned by the push, and never far enough to run her out of the water
    let off = this.sx * (air ? .34 : .60) + clamp((this.lat - lat) * (led ? .11 : .15), -.5, .5) * (1 - hand) + clamp(this.shove / sp, -.4, .4); const edge = smooth(E - 2.6, E + .8, Math.sign(off) * lat); off *= 1 - edge * .94; if (E > 90 && Math.abs(lat) > W && off * lat > 0) off *= clamp(1 - (Math.abs(lat) - W) / 1.6);
    const at = s + sp * .10, want = this.dir(at).y - off, a = angDiff(nw.yaw, want), bend = angDiff(this.dir(at - 3).y, this.dir(at + 3).y) / 6 * sp, end = this.N - 26, hole = s > this.sH0 - 14 && s < this.sH1 + 8;
    this.boost = Math.max(0, this.boost - dt); const base = this.bore > .3 || hole ? 25 : s < 30 ? lerp(8, 18, s / 30) : 18 + (I.b.run ? 5.5 : 0) + (I.y < -.3 && !(s > this.sB - 50 && s < this.sB + 10) ? -6.5 : 0) + (this.boost > 0 ? 4.5 : 0), pace = this.carry ? Math.max(base, 20) : lerp(base, .15, this.slack || 0);
    return { x: clamp(-a * 2.0, -1.1, 1.1), yr: clamp(bend + a * (air ? 5 : 8), -2.8, 2.8), y: 1, v: s > end ? Math.max(2.5, 15 * (this.N - s) / 26) : pace, run: I.b.run, jump: I.b.jump || this.carry > 0, hit: I.h.jump, k: 1.1 };
  }
  // The way the picture faces: down the river, leaning a little into her turns, so that a quick dodge doesn't swing the whole world about
  look(nw) { const y = this.dir(this.s + 5).y; return y + angDiff(this.dir(this.s).y, nw.yaw) * .34; }
  // Morrow sees them over the hard bit; and with nobody holding the reins she only dawdles, looking about her, until somebody does
  help(dt) {
    const nw = this.g.newt, I = this.g.input, s = this.s, busy = nw.air || this.hush || this.carry || this.bore > .05 || s < 40 || s > this.sB - 50 && s < this.sB + 26 || s > this.sT0 - 20 && s < this.sFling + 40 || s > this.sArch - 40;
    this.idle = Math.abs(I.x) > .15 || Math.abs(I.y) > .15 || I.b.jump || I.b.run ? 0 : (this.idle || 0) + (busy ? 0 : dt); { const w = this.idle > 3.2 && !busy; this.slack = damp(this.slack || 0, w ? 1 : 0, w ? 1.6 : 5, dt); } if (this.slack > .8) this.g.once('reins', 'Morrow is waiting for you. {move} to steer her.');
    if (!this.carry) return; if (s > this.carry) { this.carry = 0; return; } nw.sp = Math.max(nw.sp, 18); nw.wing = 1; if (!nw.air && this.rf.some(r => s > r.a - 5 && s < r.b - 4)) nw.launch(12);
  }
  // Knocked: a splash, a wobble, a little speed lost, and on she goes. Nothing on this river ever sends anybody back
  bump(kind, sd) {
    const g = this.g, nw = g.newt; if (this.safe || this.carry) return; this.inv = 1.2; if (sd) this.shove = sd * 7; nw.sp *= .78; g.cam.kick = .26; g.audio.s('land'); g.audio.s('bigsplash', { v: .5 }); nw.f.squash = 1; nw.splash(-6, 2.2, 2.2, 1.4, 20);
  }
  // Didn't leap, or came down too soon: Morrow gathers herself, hops up over the rocks and glides the rest of the way on her own
  lift(r) { const g = this.g, nw = g.newt; this.carry = r.b + 3; nw.launch(nw.air ? 8 : 12); nw.wing = 1; nw.splash(-6, 2.2, 1.8, 1.4, 20); g.audio.s('whoosh'); g.audio.s('bigsplash', { v: .4 }); }
  cue(id, s, fn) { this.cues.push({ id, s, fn }); }
  update(dt) {
    const g = this.g, nw = g.newt, w = g.water, F = nw.focus, d = this.dir(this.s), s = this.s; this.inv = Math.max(0, this.inv - dt); this.over(dt); this.sw.P.w = damp(this.sw.P.w, this.on ? 1 : 0, 1.1, dt); this.sw.at(nw.x, nw.z); this.uS.value = s;
    for (const c of this.cues) if (!c.done && s >= c.s && this.on) { c.done = true; c.fn(); }
    this.storm(dt);
    // Lamps
    let nx = null; for (const G of this.gates) { const ds = G.s - s, wake = this.on && ds < 22 && ds > -9 && Math.abs(this.now || 0) < 8.8; let n = 0; for (const q of G.posts) { q.h = clamp(q.h + (wake || G.on ? dt * 3 : -dt)); const y = w.lv(q.x, q.z); this.float(q.o, q.x, q.z, -.02 + Math.sin(g.t * 1.2 + q.ph) * .05, q.yaw); q.col.y = y + 1; const cd = hyp(q.x - g.gfx.cam.position.x, q.z - g.gfx.cam.position.z), e = q.h * (1 + .06 * Math.sin(g.t * 7 + q.ph)), fd = smooth(9, 24, cd); q.mt.emissiveIntensity = e * 2.3; q.gs.material.opacity = e * .95 * fd; q.g2.material.opacity = e * (.35 + .65 * fd); q.wait.material.opacity = q.h > .1 || Math.abs(ds) > 150 ? 0 : .35 + .3 * Math.sin(g.t * 4 + q.ph); if (q.h >= 1) n++; }
      if (n === 2 && !G.on) { G.on = true; this.lit++; g.audio.s('chime', { n: G.i % 3 }); g.audio.s('good'); for (const q of G.posts) g.fx.burst(V(q.x, w.lv(q.x, q.z) + 2.7, q.z), 24, [2.1, 1.35, .5], 5); this.onLamp?.(this.lit, G); } if (!G.on && !nx && ds > -2) nx = G; if (this.on && !G.past && ds < 0) { G.past = true; if (Math.abs(this.now || 0) < 8.5) { this.combo++; this.boost = 1.5; g.audio.s('collect', { n: Math.min(10, this.combo * 2) }); g.audio.s('whoosh'); } } } this.next = nx;
    // Rocks wear a collar of foam at whatever height the water is just now
    this.rk.forEach((r, i) => { if (Math.abs(r.s - s) > 130) { if (!r.far) { r.far = true; this.col.setMatrixAt(i, M4.makeScale(0, 0, 0)); } return; } r.far = false; this.sw.lean(r.x, r.z, N1); Q1.setFromUnitVectors(UP, N1); M4.compose(P1.set(r.x, w.lv(r.x, r.z) + .06, r.z), Q1, S1.set(r.r * 1.12, 1, r.r * 1.12)); this.col.setMatrixAt(i, M4); }); this.col.instanceMatrix.needsUpdate = true;
    // Whirlpools swing her round and spit her out faster than she went in
    for (const q of this.pl) { const D = hyp(nw.x - q.x, nw.z - q.z); if (this.on && !nw.air && D < q.r * 1.1) { const k = 1 - D / (q.r * 1.1); this.shove += (Math.sign(q.o - (this.now || 0)) * 5.5 - this.shove) * Math.min(1, dt * 4 * k); if (D < q.r * .42) this.bump('pool', -Math.sign(q.o)); nw.yr += Math.sin(g.t * 9) * k * dt * 5; g.cam.kick = Math.max(g.cam.kick || 0, .10 * k); if (!q.in) { q.in = true; g.audio.s('whoosh'); g.audio.s('bigsplash', { v: .4 }); g.ui.pop('Whoooa!', nw.local(0, 7.6, -6), g.gfx.cam, '#9ff0ff'); } } else if (q.in && !q.out && D > q.r * 1.1) { q.out = true; this.boost = 2; nw.st.joy = 1; nw.joyT = 1.5; } }
    // Standing waves
    if (this.on) for (const r of this.rp) if (!r.done && s >= r.s - 1.5) { r.done = true; if (s < r.s + 12) { nw.launch(r.v); g.cam.kick = .16; this.onLeap?.(r); } }
    // Driftwood
    const f = { x: -Math.sin(nw.yaw), z: -Math.cos(nw.yaw) }; let li = 0; this.lc.instanceMatrix.needsUpdate = true; for (const l of this.logs) { l.x += l.vx * dt; l.z += l.vz * dt; l.vx *= Math.exp(-dt * .7); l.vz *= Math.exp(-dt * .7); l.dn = damp(l.dn, 0, 1.6, dt); this.raft(l.m, l.x, l.z, .17 - l.dn, l.yaw); this.lc.setMatrixAt(li++, M4.compose(P1.set(l.x, l.m.position.y - .10 + l.dn, l.z), l.m.quaternion, S1.set(3.15, 1, .72))); l.m.rotateX(l.roll = (l.roll || 0) + hyp(l.vx, l.vz) * dt * 1.6); const dx = l.x - nw.x, dz = l.z - nw.z, a = dx * f.x + dz * f.z, b = Math.abs(dx * -f.z + dz * f.x); if (!this.on || !l.on) continue; if (!this.told && a > 0 && a < 40) { this.told = 1; g.ui.hint('Driftwood! Press {jump} to leap over it.', 4); } if (b < 3.2 && a < 4.0 && a > -2.8) { if (nw.air && nw.y > .3 || nw.y > .9) l.air = true; else if (a > -2.0 && !(l.air && a < 1.2)) { l.on = false; this.bump('log', 0); const sg = Math.sign(dx * -f.z + dz * f.x) || 1; l.vx = f.x * 9 - f.z * sg * 7; l.vz = f.z * 9 + f.x * sg * 7; l.dn = .8; } } else if (l.air && a < -2.8) { l.on = false; g.audio.s('good'); g.ui.pop('Cleared it!', nw.local(0, 7.6, -6), g.gfx.cam, '#fff0a0'); nw.st.joy = 1; nw.joyT = 1.8; } }
    // The great wave comes up behind and carries her
    { const a0 = this.sChase - 6, a1 = this.sArch - 14, want = this.on && s > a0 && s < a1 ? 1 : 0; this.bore = damp(this.bore, want, want ? .75 : 1.1, dt); const q = this.sw; if (this.bore > .004) { const p = this.dir(s + 4); this.bd = this.bd == null ? p.y : this.bd + angDiff(this.bd, p.y) * (1 - Math.exp(-dt * 2.2)); const bx = -Math.sin(this.bd), bz = -Math.cos(this.bd), back = lerp(30, 6.5, smooth(0, .75, this.bore)); q.B.set(nw.x - bx * back, nw.z - bz * back, bx, bz); q.K.x = this.bore * 5.2; if (Math.random() < dt * 30 * this.bore) { const o = (Math.random() - .5) * 44, x = nw.x - bx * (back - 1) - bz * o, z = nw.z - bz * (back - 1) + bx * o; g.fx.add(V(x, w.lv(x, z) + .2, z), V(bx * 16 + (Math.random() - .5) * 3, 2.5 + Math.random() * 3, bz * 16 + (Math.random() - .5) * 3), .9 + Math.random() * .5, .10 + Math.random() * .20, [.86, .94, 1, .9], -9, .3); } } else q.K.x = 0; }
    // Spray flying past: the faster she goes the more of it there is
    if (this.on && Math.random() < dt * smooth(12, 24, nw.sp) * 46) { const o = (3.5 + Math.random() * 13) * (Math.random() < .5 ? -1 : 1), a = 14 + Math.random() * 16, x = nw.x + f.x * a - f.z * o, z = nw.z + f.z * a + f.x * o; g.fx.add(V(x, w.lv(x, z) + .6 + Math.random() * 5.5, z), V(-f.x * 9, -.4 + Math.random(), -f.z * 9), 1.1, .05 + Math.random() * .09, [.72, .92, 1, .85], -2, .1); }
    // Fish
    this.updateFish(dt, f);
  }
  // Reefs, and the rings that hang over them
  over(dt) {
    const g = this.g, nw = g.newt, s = this.s, w = g.water, near = this.rf.find(r => s > r.a - 110 && s < r.b + 30); if (near) { near.st.forEach(([x, z, r], i) => { this.sw.lean(x, z, N1); Q1.setFromUnitVectors(UP, N1); M4.compose(P1.set(x, w.lv(x, z) + .07, z), Q1, S1.set(r * 1.5, 1, r * 1.5)); this.cs.setMatrixAt(i, M4); }); this.cs.count = near.st.length; this.cs.instanceMatrix.needsUpdate = true; } this.cs.visible = !!near;
    for (const r of this.rings) { const d = r.s - s; r.o.visible = d < 120 && d > -14; if (!r.o.visible) continue; r.o.position.set(r.x, w.level + r.y + .8 + Math.sin(g.t * 1.6 + r.s) * .18, r.z); r.m.rotation.z += dt * .5; r.k = damp(r.k, r.got ? 0 : 1, 5, dt); const p = 1 + .05 * Math.sin(g.t * 5); r.o.scale.setScalar(r.got ? 1 + (1 - r.k) * .7 : p); r.mt.opacity = r.k * .95; r.gl.material.opacity = r.k * .30 * smooth(9, 26, d + 6);
      if (this.on && !r.got && Math.abs(d) < 2.2 && nw.air && Math.abs(this.now || 0) < 6 && Math.abs(nw.y - r.y) < 5) { r.got = true; nw.wing = 1; nw.vy = Math.max(nw.vy, 3.4); this.boost = 1.4; this.hoops = (this.hoops || 0) + 1; g.audio.s('collect', { n: Math.min(10, this.hoops + 2) }); g.audio.s('whoosh'); g.fx.burst(nw.local(0, 3, -6), 34, [.7, 1.5, 1.7], 8, .14); nw.st.joy = 1; nw.joyT = 1.6; nw.st.flap = 1; } }
    if (!this.on || this.hush || this.carry) return; for (const r of this.rf) if (s < r.b - 3 && (nw.air ? s > r.a - 1 && nw.y < .9 && nw.vy < 0 : s > r.a - 3.5 && !(nw.coil > 0))) this.lift(r);
  }
  // ---- The storm at sea --------------------------------------------------------------------------------------
  waves() {
    const g = this.g, near = (x, z) => this.near(x, z), up = (L, H, seed) => { const w = new GreatWave(this.sw, this.wg ||= g.add(new THREE.Group()), straight(L, H), H, { seed }); w.k = 0; return w; };
    // Ones that rear up beside the way and come down across half of it
    const put = (w, s, sd, o, tilt = .35) => { const p = this.p(s, sd * o), d = this.dir(s); let nx = sd * d.tz - d.tx * tilt, nz = -sd * d.tx - d.tz * tilt; const l = hyp(nx, nz); w.s = s; w.sd = sd; w.stand(p.x, p.z, nx / l, nz / l); return w; };
    this.falls = [[152, -418, -1, 14.5, 3], [146, -468, 1, 15.5, 9], [118, -520, -1, 15, 14]].map(([x, z, sd, H, q]) => put(up(50, H, q), near(x, z), sd, H * 1.46));
    // Two that lean together over the way out of the whirlpool
    this.gate2 = [-1, 1].map(sd => Object.assign(put(up(38, 13.5, 20 + sd), this.sFling + 12, sd, 19.5, .1), { gate: true }));
    // One so long that she can run down the inside of it
    { const n = Math.round((this.sT1 - this.sT0) / 1.6), H = 20, c = Array.from({ length: n + 1 }, (_, i) => { const s = this.sT0 + i * 1.6, a = Math.max(0, 1 - i * 1.6 / 34), b = Math.max(0, 1 - (n - i) * 1.6 / 26), p = this.p(s, 8.4 + 15 * a * a + 7 * b * b), d = this.dir(s), q = -a * .8 + b * .5, c = Math.cos(q), k = Math.sin(q); return { x: p.x, z: p.z, nx: d.tz * c + d.tx * k, nz: -d.tx * c + d.tz * k }; }); this.pipe = new GreatWave(this.sw, this.wg, c, H, { tube: true, seed: 31 }); }
    // The greatest of them, and some that come and go in the distance
    this.big = up(136, 26, 40); this.far = [0, 1].map(i => Object.assign(up(44, 12 + i * 2, 50 + i * 7), { k: 9, far: true }));
  }
  // Things the whirlpool has already caught
  wrecks() {
    const g = this.g, bar = merge([place(cyl(.52, .52, 1.5, 14, '#9a6a44'), 0, 0, 0), place(cyl(.58, .58, .5, 14, '#a87650'), 0, 0, 0), ...[-.5, 0, .5].map(y => place(new THREE.TorusGeometry(y ? .55 : .60, .045, 6, 18), 0, y, 0, Math.PI / 2))]), plank = merge([place(box(4.2, .16, .6, '#8a5f40'), 0, 0, 0), place(box(.5, .18, 1.6, '#7a5236'), 1.1, .1, 0)]), crate = place(box(1.3, 1.3, 1.3, '#b08555'), 0, 0, 0), log = place(driftLog(4), 0, 0, 0, 0, 0, 0, .74);
    this.junk = Array.from({ length: 15 }, (_, i) => { const m = mesh([bar, plank, crate, log, bar][i % 5], i % 5 === 3 ? logMat() : plainMat); g.add(m); m.visible = false; return { m, a: i * 2.4, r: 6 + (i * 7 % 13), y: i, k: i % 5 }; });
    const b = this.boats = g.b.boats; this.moor = [[172, -432], [118, -478], [150, -512]].map(([x, z], i) => ({ o: b[i], x, z, y: i * 2 + .6 })); b.slice(3).forEach((o, i) => this.junk.push({ m: o, a: 1 + i * 3, r: 14 + i * 2, y: 0, boat: true }));
  }
  boom(p, n, sp = 1) { const g = this.g; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.random() * 3; g.fx.add(V(p.x + Math.cos(a) * r, p.y + Math.random() * 2, p.z + Math.sin(a) * r), V(Math.cos(a) * 5 * sp, (4 + Math.random() * 11) * sp, Math.sin(a) * 5 * sp), 1.1 + Math.random() * .9, .14 + Math.random() * .42, [.88, .95, 1, .92], -11, .5); } }
  storm(dt) {
    const g = this.g, nw = g.newt, s = this.s, sw = this.sw, W = g.water, cx = g.gfx.cam.position; if (!this.on) return; const H = HOLE, inPipe = smooth(this.sT0 - 30, this.sT0 + 20, s) * smooth(this.sT1 + 30, this.sT1, s), inHole = smooth(this.sH0 - 46, this.sH0 - 6, s) * smooth(this.sFling + 6, this.sH1 - 8, s);
    const run = smooth(this.sStorm - 24, this.sStorm + 44, s), want = run * (1 - .72 * inPipe) * (1 - .7 * inHole) * (s > this.sFling ? .55 : 1) * (1 - .97 * this.eye.calm) * (1 - .9 * smooth(this.sArch - 30, this.sArch + 20, s)); sw.St.value = damp(sw.St.value, want, .9, dt); sw.Ma.set(H.x, H.z, H.R, H.D * smooth(this.sT0 - 60, this.sT0 + 10, s) * smooth(this.sEye0 + 74, this.sEye0 + 14, s)); this.eye.update(dt);
    this.view.p = lerp(lerp(.15, .10, inPipe), .40, inHole) + .07 * nw.gl; this.view.y = .30 * inHole; this.view.f = 7 * inPipe + 8 * inHole + 7 * nw.gl;
    // Waves beside the way
    const crash = (w, loud) => { const n = 7; for (let i = 0; i < n; i++) this.boom(w.tip(w.len * (.22 + .56 * i / (n - 1))), 13, 1); const p = w.tip(w.len / 2), D = hyp(p.x - nw.x, p.z - nw.z), v = clamp(1.25 - D / 90, 0, 1) * loud, rel = angDiff(g.cam.yaw, Math.atan2(-(p.x - nw.x), -(p.z - nw.z))); g.audio.s('breaker', { v, pan: clamp(-Math.sin(rel)) * .7 }); g.cam.kick = Math.max(g.cam.kick || 0, .34 * v); };
    const T = [[78, 0], [46, 1], [25, 1.75], [9, 2.2], [-3, 3.05], [-15, 4], [-44, 5]], T2 = [[80, 0], [44, 1.1], [20, 1.9], [-4, 2.2], [-14, 2.8], [-26, 4], [-50, 5]], tab = (t, d) => { for (let i = 1; i < t.length; i++) if (d > t[i][0]) return lerp(t[i][1], t[i - 1][1], clamp((d - t[i][0]) / (t[i - 1][0] - t[i][0]))); return 5; };
    for (const w of [...this.falls, ...this.gate2]) { const d = w.s - s; w.m.visible = w.k < 5 && d < 82; if (!w.m.visible) continue; w.k = Math.max(w.k + (w.k > 1.2 ? dt * (w.k > 3.7 ? .95 : w.k > 3 ? .6 : .06) : 0), tab(w.gate ? T2 : T, d)); w.u.uK.value = w.k; w.u.uOff.value = lerp(-9, 0, smooth(70, 8, d)); if (!w.warn && d < 78 && !w.gate) { w.warn = true; g.audio.s('rear', { v: .8 }); this.onRear?.(w); }
      if (!w.fell && w.k > 3.2) { w.fell = true; crash(w, 1); if (!w.gate) { if ((this.now || 0) * w.sd > 1.6 && Math.abs(d) < 24) this.swept(w.sd); else { this.boost = 1.6; g.ui.pop('Missed us!', nw.local(0, 7.6, -6), g.gfx.cam, '#fff0a0'); nw.st.joy = 1; nw.joyT = 1.8; g.audio.s('collect', { n: 6 }); } } } }
    // The pipe breaks along its length, always just behind her
    { const w = this.pipe, d = this.sT0 - s; w.m.visible = d < 92 && s < this.sT1 + 80; if (w.m.visible) { w.u.uAt.value = damp(w.u.uAt.value < -900 ? s - this.sT0 : w.u.uAt.value, s - this.sT0, 6, dt); if (inPipe > .5 && Math.random() < dt * 26) { const a = s - this.sT0 - 30 - Math.random() * 14; if (a > 6) this.boom(w.tip(a), 3, .8); } if (inPipe > .5 && Math.random() < dt * 30) { const a = clamp(s - this.sT0 + 4 + Math.random() * 30, 2, w.len - 2), p = w.tip(a); g.fx.add(p, V(0, -1, 0), 1.3, .08 + Math.random() * .16, [.9, .96, 1, .95], -9, .2); } if (!this.out && s > this.sT1 - 4) { this.out = true; this.boost = 2.4; for (let i = 0; i < 6; i++) this.boom(nw.local((i - 2.5) * 3, 1, 6), 12, 1); g.audio.s('breaker', { v: .9 }); g.cam.kick = .3; nw.st.joy = 1; nw.joyT = 2.6; this.onOut?.(); } } }
    // The one that follows her home
    { const w = this.big, ch = this.bore; if (s > this.sChase - 8 && w.k < 5) { const p = this.dir(s); w.m.visible = true; w.t = (w.t || 0) + dt; const far = s > this.sArch - 26; if (far && !w.stop) { w.stop = { t: 0 }; } if (!w.stop) { const bx = -Math.sin(this.bd ?? p.y), bz = -Math.cos(this.bd ?? p.y), back = (g.cam.shot ? lerp(74, 45, smooth(0, 4, w.t)) : 66) + Math.sin(w.t * .8) * 2; w.stand(nw.x - bx * back, nw.z - bz * back, bx, bz); w.k = 2.02 * smooth(-.4, 3.0, w.t) + Math.sin(w.t * 1.3) * .10 * smooth(3, 5, w.t); } else { const m = w.mv; if (!w.stop.x0) { w.stop.x0 = m.x; w.stop.z0 = m.y; w.stop.k = w.k; } w.stop.t += dt; const u = smooth(0, 1.6, w.stop.t); m.x = lerp(w.stop.x0, -23, u); m.y = lerp(w.stop.z0, -381, u); m.z = lerp(m.z, .06, Math.min(1, dt * 3)); m.w = Math.sqrt(1 - m.z * m.z); w.k = w.stop.k + (5.02 - w.stop.k) * Math.max(0, w.stop.t - .7) / 2.6; if (!w.fell && w.k > 3) { w.fell = true; crash(w, 1.2); for (let i = 0; i < 9; i++) this.boom(V(-22 + (i - 4) * 5, W.level + 3 + Math.random() * 9, -354), 18, 1.25); g.cam.kick = .5; this.onSmash?.(); } } w.u.uK.value = w.k; if (Math.random() < dt * 34 && w.k > 1.4) { const q = w.tip(w.len * (.3 + .4 * Math.random())); g.fx.add(q, V(0, 0, 0), 1.5, .12 + Math.random() * .3, [.92, .97, 1, .95], -9, .2); } } else w.m.visible = false; }
    // And others, further off, rising and falling
    for (const [i, w] of this.far.entries()) { if (w.k >= 5) { w.m.visible = false; w.wait = (w.wait ?? i * 2) - dt; if (w.wait < 0 && run > .5 && s < this.sArch - 60 && this.eye.calm < .05) { const a = s + 55 + Math.random() * 50, sd = Math.random() < .5 ? -1 : 1, o = 50 + Math.random() * 26, p = this.p(a, sd * o), q = this.pt.some(v => (v.x - p.x) ** 2 + (v.z - p.z) ** 2 < 1700), rk = this.rk.some(v => hyp(v.x - p.x, v.z - p.z) < 34); if (!q && !rk && hyp(p.x - H.x, p.z - H.z) > 84 && g.phys.height(p.x, p.z) < -11 && g.phys.height(p.x, p.z + 30) < -10) { put2(w, p, nw); w.k = 0; w.fell = false; w.wait = .6; } } continue; } w.k += dt * (w.k < 2 ? .62 : w.k < 2.4 ? .28 : .9); w.m.visible = true; w.u.uK.value = w.k; if (!w.fell && w.k > 3.1) { w.fell = true; crash(w, .5); } }
    // Boats and barrels
    this.moor.forEach(q => { const v = run > .02 && s < this.sH0; if (v) { q.o.userData.free = true; this.float(q.o, q.x, q.z, .25, q.y); q.o.scale.setScalar(1.25); } });
    const hv = sw.Ma.w > 1; for (const q of this.junk) { if (q.boat && hv) q.m.userData.free = true; if (!q.boat || hv) q.m.visible = hv || !!q.boat; if (!hv) continue; q.a -= dt * 2.1 * Math.pow(18 / q.r, 1.15); q.r -= dt * (q.boat ? .12 : .55); if (q.r < 3) { q.r = 17 + Math.random() * 3; } const x = H.x + Math.cos(q.a) * q.r, z = H.z + Math.sin(q.a) * q.r; this.float(q.m, x, z, q.boat ? .2 : -.1 + Math.sin(g.t * 3 + q.y) * .15, -q.a + (q.boat ? Math.PI : q.y)); if (q.boat) q.m.scale.setScalar(1.35); else if (q.k !== 1) q.m.rotateZ(g.t * .8 + q.y); }
    // The noise of it all
    if ((this.nT = (this.nT || 0) - dt) < 0 && run > .1) { this.nT = 1.5 + Math.random(); g.audio.s('surge', { v: .22 + .5 * Math.max(inHole, inPipe, this.bore) }); }
  }
  // Under it when it came down: a soaking and a shove, and on she goes
  swept(sd) { const g = this.g, nw = g.newt; nw.sp *= .7; this.inv = 1.2; this.shove = -sd * 11; nw.vy -= 5; g.cam.kick = .45; for (let i = 0; i < 5; i++) this.boom(nw.local((i - 2) * 2, 3, -6 + i * 3), 14, .9); g.audio.s('bigsplash', { v: 1 }); g.ui.pop('Soaked!', nw.local(0, 7.6, -6), g.gfx.cam, '#9ff0ff'); }
  get done() { return this.s > this.N - 9; }
  end() { this.on = false; this.sw.end(); this.rb.visible = this.fm.visible = false; this.wg.visible = false; for (const q of this.junk) if (!q.boat) q.m.visible = false; this.g.b.moor(); }
}
const put2 = (w, p, nw) => { const a = Math.atan2(nw.x - p.x, nw.z - p.z) + (Math.random() - .5) * .9; w.stand(p.x, p.z, Math.sin(a), Math.cos(a)); };
const g0 = (r, nw) => { r.g.audio.s('whoosh'); nw.splash(-6, 1.8, 1.4, .9, 14); };
const g0e = (r, nw, dt) => { r.g.cam.kick = Math.max(r.g.cam.kick || 0, .12); nw.sp *= 1 - dt * .5; if (Math.random() < dt * 9) nw.splash(-4 + Math.random() * 6, 1.6, 1.4, .9, 9); };
const E1 = new THREE.Euler();
