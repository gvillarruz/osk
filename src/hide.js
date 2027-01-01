// Osk asleep, and not wanting to be found: a bank of moss that has grown over him, with grass and ferns in it and last year's leaves on top.
// It is laid over the shape he is really lying in, a little lower than his highest scales, so that here and there a leaf shows that is not quite a leaf
import * as THREE from 'three';
import { toon, tex, paint, merge, mesh, place, cyl } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth, rng, hyp, noise, fbm } from './util.js';
import { heightAt } from './terrain.js';
import { CAMO, CAMH, leafGeo } from './osk.js';

const uGo = { value: 0 }, T3 = new THREE.Color();
// The forest floor, just as the ground around it is painted
const mossMat = () => toon({ key: 'hidemoss', rim: .05, side: THREE.DoubleSide, uniforms: { ...CAMO, uGo }, fhead: CAMH + 'uniform float uGo;', frag: `{ vec3 a=facing(vWP); float e=tri(vWP,a,1.7)*.6+tri(vWP,a,6.3)*.4; if(e<uGo*1.02) discard; vec3 f=mossy(vWP); f+=vec3(.9,.7,.2)*smoothstep(.06,.0,e-uGo*1.02)*step(.02,uGo)*.6; diffuseColor.rgb=f; }` });
const greenMat = () => toon({ key: 'hidegreen', vc: true, side: THREE.DoubleSide, wind: 'plant', back: .45, rim: .05 });

export class Hide {
  constructor(g, osk) {
    this.g = g; this.osk = osk; this.t = 0; this.go = 0; this.k = 1; uGo.value = 0; const R = rng(77), rr = (a, b) => a + (b - a) * R(), root = this.root = new THREE.Group(); g.add(root); this.mat = mossMat(); this.gm = greenMat();
    // Where is he? Drop his own skin onto a grid and keep the highest point in every square
    osk.root.updateMatrixWorld(true); const C = osk.root.position, D = .19, N = 58, G = new Float32Array(N * N).fill(-1e3), at = (i, j) => [C.x + (i - N / 2 + .5) * D, C.z + (j - N / 2 + .5) * D], q = V();
    for (const m of osk.hideable) { const n = m.geometry.attributes.position.count, st = Math.max(1, n / 16000 | 0); m.updateMatrixWorld(true); for (let i = 0; i < n; i += st) { m.getVertexPosition(i, q); q.applyMatrix4(m.matrixWorld); const a = Math.floor((q.x - C.x) / D + N / 2), b = Math.floor((q.z - C.z) / D + N / 2); if (a >= 0 && b >= 0 && a < N && b < N) G[b * N + a] = Math.max(G[b * N + a], q.y); } }
    const gy = new Float32Array(N * N); let H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, z] = at(i, j), k = j * N + i; gy[k] = heightAt(x, z); let h = G[k]; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < N && J < N) h = Math.max(h, G[J * N + I] - hyp(a, b) * .06); } H[k] = Math.max(0, h - gy[k]); }
    // Rounded off, and running out into the ground on every side
    for (let p = 0; p < 9; p++) { const n = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const I = i + a, J = j + b, u = a || b ? 1 : 1.5; w += u; if (I >= 0 && J >= 0 && I < N && J < N) s += H[J * N + I] * u; } n[j * N + i] = s / w; } H = n; }
    const top = new Float32Array(N * N), pos = [], ix = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, z] = at(i, j), k = j * N + i, h = H[k], b = (fbm(x * .55, z * .55) - .5) * .85 + (noise(x * 2.6, z * 2.6) - .5) * .16; top[k] = h < .03 ? -.12 : h * .97 + (b - .10) * smooth(.05, .8, h) + .02; pos.push(x, gy[k] + top[k], z); if (i && j) { const a = k - N - 1; if (Math.max(H[a], H[a + 1], H[k - 1], h) > .03) ix.push(a, k - 1, a + 1, a + 1, k - 1, k); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals(); root.add(mesh(geo, this.mat)); this.base = gy[(N / 2 | 0) * N + (N / 2 | 0)];
    this.hAt = (x, z) => { const i = Math.floor((x - C.x) / D + N / 2), j = Math.floor((z - C.z) / D + N / 2); if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) return null; const k = j * N + i; return H[k] < .12 ? null : Math.max(gy[k] + top[k], G[k] > -1e2 ? Math.min(G[k], gy[k] + top[k] + .25) : -1e3); };
    // Things that have grown on it. Grass breaks up the outline, ferns hang down the sides
    const f = [], spots = []; for (let i = 0; i < 900 && spots.length < 330; i++) { const x = C.x + rr(-5, 5), z = C.z + rr(-5, 5), y = this.hAt(x, z); if (y == null) continue; spots.push([x, y, z]); }
    const blade = (x, y, z, h, w, a, l, c1, c2) => { const c = Math.cos(a), s = Math.sin(a), b = new THREE.BufferGeometry(), p = []; for (let k = 0; k <= 3; k++) { const t = k / 3, W = w * (1 - t * t), o = l * t * t; p.push(x - c * W - s * o, y + h * t, z + s * W - c * o, x + c * W - s * o, y + h * t, z - s * W - c * o); } b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7]); b.computeVertexNormals(); f.push(paint(b, c1, (k, X, Y) => k.lerp(T3.set(c2), clamp((Y - y) / h)))); };
    const grass = (x, y, z, s) => { const n = 5 + (R() * 5 | 0); for (let i = 0; i < n; i++) blade(x + rr(-.16, .16), y - .05, z + rr(-.16, .16), rr(.20, .46) * s, rr(.012, .022), rr(0, TAU), rr(.05, .22), '#4f6a22', R() < .3 ? '#c9b04a' : '#93a83a'); };
    const fern = (x, y, z, s) => { const n = 7, a0 = rr(0, TAU); for (let i = 0; i < n; i++) { const L = leafGeo(2, 6, .10, .9), u = rr(.55, .85) * s; L.scale(u, u, u); L.rotateX(-.55); L.rotateY(a0 + i / n * TAU); f.push(place(paint(L, '#40631f', (c, X, Y, Z) => c.lerp(T3.set('#a3b848'), clamp(hyp(X, Z) * 1.3))), x, y - .04, z)); } };
    const dry = (x, y, z) => { const L = leafGeo(2, 4, .42, .3), s = rr(.12, .22); L.scale(s, s, s); L.rotateX(rr(-.3, .3)); L.rotateZ(rr(-.4, .4)); L.rotateY(rr(0, TAU)); f.push(place(paint(L, ['#c4622a', '#d98a2e', '#a8552a', '#c9a03a', '#8a5a30'][R() * 5 | 0]), x, y + .05, z)); };
    const cap = (x, y, z, s) => f.push(place(cyl(.030 * s, .045 * s, .22 * s, 8, '#f0e2c4'), x, y + .08 * s, z), paint(place(new THREE.SphereGeometry(.13 * s, 14, 8, 0, TAU, 0, Math.PI / 2), x, y + .17 * s, z, rr(-.15, .15), 0, rr(-.15, .15), 1, .72, 1), '#e2a53a', (c, X, Y) => c.lerp(T3.set('#a8622a'), clamp((y + .2 * s - Y) * 8))));
    spots.forEach(([x, y, z], i) => { if (i % 11 === 0) fern(x, y, z, rr(.8, 1.25)); else if (i % 41 === 5) { cap(x, y, z, 1.2); cap(x + .16, y - .02, z + .1, .7); } else if (i % 3 === 1) dry(x, y, z); else grass(x, y, z, rr(.8, 1.3)); });
    // The same things round about on the flat, so there is no telling where he begins
    for (let i = 0; i < 90; i++) { const a = rr(0, TAU), r = rr(2.6, 5.4), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; if (this.hAt(x, z) != null) continue; const y = heightAt(x, z); if (i % 9 === 0) fern(x, y, z, rr(.8, 1.2)); else if (i % 4 === 0) dry(x, y, z); else grass(x, y, z, rr(.7, 1.2)); }
    this.green = mesh(merge(f), this.gm); root.add(this.green); CAMO.uCamo.value = 1;
  }
  // Other hummocks near by, that really are only hummocks
  static hummocks(g, list) {
    const R = rng(5), rr = (a, b) => a + (b - a) * R(), geos = [], m = mossMat(); void m; for (const [x, z, r, h] of list) { const p = [], ix = [], n = 26, k = 11, y0 = heightAt(x, z); for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, t = j / k, q = r * (1 + .22 * Math.sin(a * 2 + x)) * t, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; p.push(X, Math.max(heightAt(X, Z), y0 - .3) - .06 + h * Math.pow(Math.max(0, 1 - t * t), .7) * (.82 + .5 * fbm(X * .8, Z * .8)), Z); if (i && j) { const c = j * (n + 1) + i, b = c - n - 1; ix.push(b - 1, b, c - 1, b, c, c - 1); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); geos.push(q); g.col(g.phys.cyl(x, y0 - .5, z, r * .72, h * .8 + .5)); }
    const mt = toon({ key: 'hummock', rim: .05, side: THREE.DoubleSide, uniforms: { ...CAMO }, fhead: CAMH, frag: '{ diffuseColor.rgb=mossy(vWP); }' }), G = mesh(merge(geos), mt); g.add(G); void rr; return G;
  }
  // It breathes with him, and when he stirs it comes away
  update(dt) {
    this.t += dt; const b = 1 + Math.sin((this.osk.t ?? this.t) * 1.1) * (.018 + (this.deep || 0)); this.root.position.y = this.base * (1 - b); this.root.scale.y = b;
    this.p = damp(this.p || 0, this.part || 0, 1.1, dt); uGo.value = this.p; if (this.go) { this.k = Math.max(0, this.k - dt / this.go); uGo.value = Math.max(this.p, 1 - this.k); this.green.position.y = -(1 - this.k) * 1.6; CAMO.uCamo.value = Math.max(0, this.k * 1.25 - .25); if (this.k <= 0) this.off(); }
  }
  // Each tune he hears, a little more of it slips
  slip(k) { this.part = k; }
  wake(sec = 1.6) { this.go = sec; }
  off() { this.done = true; this.root.visible = false; CAMO.uCamo.value = 0; }
}
