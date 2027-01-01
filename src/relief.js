// Carved surfaces. Every painted texture gets a height map, so stones stand out of their joints, planks have gaps,
// and tiles throw shadows on the next row. Heights are plain arrays in canvas order (row 0 at the top), 0 = deepest, 1 = highest.
import * as THREE from 'three';
import { tex } from './gfx.js';
import { rng, clamp, lerp } from './util.js';

const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const make = (S, f) => { const h = new Float32Array(S * S); for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) h[i] = f(x, y, i); return h; };
// Box blur that wraps round the edges, run twice for a soft falloff
export function blur(h, S, r) {
  r = Math.max(1, r | 0); let a = h; const w = 2 * r + 1;
  for (let k = 0; k < 2; k++) {
    const b = new Float32Array(S * S), c = new Float32Array(S * S);
    for (let y = 0; y < S; y++) { let s = 0; const o = y * S; for (let i = -r; i <= r; i++) s += a[o + ((i % S) + S) % S]; for (let x = 0; x < S; x++) { b[o + x] = s / w; s += a[o + (x + r + 1) % S] - a[o + (x - r + S) % S]; } }
    for (let x = 0; x < S; x++) { let s = 0; for (let i = -r; i <= r; i++) s += b[(((i % S) + S) % S) * S + x]; for (let y = 0; y < S; y++) { c[y * S + x] = s / w; s += b[((y + r + 1) % S) * S + x] - b[((y - r + S) % S) * S + x]; } }
    a = c;
  } return a;
}
// Smooth noise that tiles: n cells across the texture
export function noiseT(S, n, seed, ny = n) {
  const r = rng(seed), g = Float32Array.from({ length: n * ny }, r), fx = Array.from({ length: S }, (_, x) => { const u = x / S * n, i = u | 0, f = u - i; return [i % n, (i + 1) % n, f * f * (3 - 2 * f)]; });
  return make(S, (x, y) => { const v = y / S * ny, j = v | 0, f = v - j, t = f * f * (3 - 2 * f), a = (j % ny) * n, b = ((j + 1) % ny) * n, [p, q, u] = fx[x]; return lerp(lerp(g[a + p], g[a + q], u), lerp(g[b + p], g[b + q], u), t); });
}
export const fbmT = (S, n, seed, oct = 4) => { const h = new Float32Array(S * S); let a = .5, s = 0; for (let k = 0; k < oct; k++) { const q = noiseT(S, n << k, seed + k * 17); for (let i = 0; i < h.length; i++) h[i] += q[i] * a; s += a; a *= .5; } for (let i = 0; i < h.length; i++) h[i] /= s; return h; };
// How bright the paint is, and the same with everything broader than r taken out: brush marks become ridges
export const lum = (c, S) => { const d = c.getContext('2d').getImageData(0, 0, S, S).data; return make(S, (x, y, i) => (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255); };
export const detail = (l, S, r, k = 4) => { const b = blur(l, S, r); return make(S, (x, y, i) => clamp(.5 + (l[i] - b[i]) * k)); };
// Irregular cells: which one a pixel is in, how far it is from the joint, and where in the cell it lies
export function cells(S, nx, ny, jit, seed, wx = 1) {
  const r = rng(seed), P = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push([(i + .5 + (j % 2) * .45 + (r() - .5) * jit) / nx * S, (j + .5 + (r() - .5) * jit) / ny * S, .85 + r() * .3]);
  const id = new Uint16Array(S * S), ed = new Float32Array(S * S), dx = new Float32Array(S * S), dy = new Float32Array(S * S);
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) {
    let a = 1e9, b = 1e9, k = 0, X = 0, Y = 0; const ci = (x / S * nx) | 0, cj = (y / S * ny) | 0;
    for (let v = -1; v <= 1; v++) for (let u = -2; u <= 1; u++) { const q = ((cj + v + ny) % ny) * nx + (ci + u + nx) % nx, p = P[q]; let ex = x - p[0], ey = y - p[1]; if (ex > S / 2) ex -= S; else if (ex < -S / 2) ex += S; if (ey > S / 2) ey -= S; else if (ey < -S / 2) ey += S; const d = Math.sqrt(ex * ex * wx + ey * ey) / p[2]; if (d < a) { b = a; a = d; k = q; X = ex; Y = ey; } else if (d < b) b = d; }
    id[o] = k; ed[o] = b - a; dx[o] = X; dy[o] = Y;
  } return { id, ed, dx, dy, n: nx * ny };
}
// Turn heights into the texture the shader reads: slope in red and green, how open to the sky in blue, height in alpha
export function carve(name, h, S, depth, k = 1, ao = 1) {
  const d = new Uint8Array(S * S * 4), wide = blur(h, S, Math.max(3, S / 64)), tight = blur(h, S, 2), s = depth * S * k;
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const o = y * S, a = h[o + (x + 1) % S] - h[o + (x + S - 1) % S], b = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], nx = -a * .5 * s, ny = b * .5 * s, l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    const j = ((S - 1 - y) * S + x) * 4; d[j] = clamp(nx * l * .5 + .5) * 255; d[j + 1] = clamp(ny * l * .5 + .5) * 255; d[j + 2] = clamp(1 - (Math.max(0, wide[i] - h[i]) * 1.15 + Math.max(0, tight[i] - h[i]) * 1.2) * ao) * 255; d[j + 3] = clamp(h[i]) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  tex[name].rel = t; tex[name].dep = depth; return t;
}
export { sm };
