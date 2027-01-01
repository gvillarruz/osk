// Fine detail for every piece of water in the game, worked out once at the start: the ripples of a real surface (many small waves
// crossing, sharp at the crest and round in the trough), and the lace that foam makes as its bubbles burst. Both tile without a seam.
import * as THREE from 'three';
import { U } from './gfx.js';
import { rng } from './util.js';
const tex = (d, n) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
// r, g: how the surface leans. b: height. a: how sharp the crest is there
function ripples(n = 256) {
  const R = rng(71), H = new Float32Array(n * n), T = Math.PI * 2, W = []; for (let i = 0; i < 34; i++) { const m = 2.2 * 1.105 ** i, a = .6 + (R() - .5) * 2.5; let kx = Math.round(Math.cos(a) * m), ky = Math.round(Math.sin(a) * m); if (!kx && !ky) kx = 1; const k = Math.hypot(kx, ky); W.push([kx, ky, R() * T, .9 / k ** 1.12, k]); }
  // Longer waves push the shorter ones about, which is what keeps it from looking like a pattern
  const c = new Float32Array(n * 2), gx = new Float32Array(n * n), gy = new Float32Array(n * n);
  for (const [kx, ky, ph, A, k] of W) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, q = T * (kx * x + ky * y) / n + ph + (gx[i] * kx + gy[i] * ky) * .30, s = Math.sin(q), e = Math.exp(s * 1.15 - 1.15), d = e * Math.cos(q) * A; H[i] += e * A; gx[i] -= d * kx / k; gy[i] -= d * ky / k; }
  let lo = 1e9, hi = -1e9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); } const D = new Uint8Array(n * n * 4), at = (x, y) => (H[((y + n) % n) * n + (x + n) % n] - lo) / (hi - lo), b = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, h = at(x, y), sx = (at(x + 1, y) - at(x - 1, y)) * 6.5, sy = (at(x, y + 1) - at(x, y - 1)) * 6.5, l = 4 * h - at(x + 1, y) - at(x - 1, y) - at(x, y + 1) - at(x, y - 1); D[i] = b(.5 - sx * .5); D[i + 1] = b(.5 - sy * .5); D[i + 2] = b(h); D[i + 3] = b(.25 + l * 7); } return tex(D, n);
}
// r: lace, so that a low threshold leaves threads and a high one leaves sheets with holes. g: fine bubbles. b: soft lumps, for light and shade
function lace(n = 512) {
  const R = rng(37), grid = m => { const p = new Float32Array(m * m * 2); for (let i = 0; i < p.length; i++) p[i] = R(); return p; }, C = [[9, grid(9)], [21, grid(21)], [52, grid(52)]], T = Math.PI * 2, F = [0, 0], cell = (u, v, [m, p]) => { const X = u * m, Y = v * m, x0 = Math.floor(X), y0 = Math.floor(Y); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = ((x0 + i) % m + m) % m, cy = ((y0 + j) % m + m) % m, k = (cy * m + cx) * 2, dx = x0 + i + p[k] - X, dy = y0 + j + p[k + 1] - Y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } F[0] = Math.sqrt(a); F[1] = Math.sqrt(b); return F; };
  const D = new Uint8Array(n * n * 4), b8 = v => Math.max(0, Math.min(255, Math.round(v * 255))); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let u = x / n, v = y / n; const wu = Math.sin(T * (v * 3 + u)) * .016 + Math.sin(T * (u * 5 - v * 7) + 1) * .007 + Math.sin(T * (v * 13 + u * 4) + 2) * .003, wv = Math.sin(T * (u * 3 - v * 2) + 2) * .016 + Math.sin(T * (v * 6 + u * 5)) * .007 + Math.sin(T * (u * 12 - v * 5)) * .003; u += wu; v += wv;
    let f = cell(u, v, C[0]); const e0 = f[1] - f[0], r0 = f[0]; f = cell(u, v, C[1]); const e1 = f[1] - f[0], r1 = f[0]; f = cell(u, v, C[2]); const e2 = f[1] - f[0], r2 = f[0]; const big = .5 + .25 * Math.sin(T * (u * 2 + v)) + .25 * Math.sin(T * (v * 2 - u) + 1.3), th = q => Math.exp(-q * q * 26);
    const L = Math.max(th(e0 * 1.05), th(e1) * .84, th(e2 * .8) * .56) * (.70 + .30 * big) + (1 - Math.min(1, e1 * 1.3)) * .12 + (1 - Math.min(1, e2)) * .08, i = (y * n + x) * 4; D[i] = b8(L * .92); D[i + 1] = b8(1 - r2 * 1.15); D[i + 2] = b8(.5 * (1 - r1 * 1.1) + .28 * (1 - r0) + .22 * (1 - r2)); D[i + 3] = b8(big); } return tex(D, n);
}
export function makeWater() { if (U.uRip.value) return; U.uRip.value = ripples(); U.uLace.value = lace(); }
// Lean of the surface at p, from four sizes of ripple drifting across one another. k: how rough
export const RIPPLE = `uniform sampler2D uRip,uLace;
vec2 ripL(vec2 p,float s,vec2 r,vec2 v){ vec2 q=vec2(r.x*p.x+r.y*p.y,-r.y*p.x+r.x*p.y)*s+v*uTime; vec2 g=(texture2D(uRip,q).rg-.502)*2.; return vec2(r.x*g.x-r.y*g.y,r.y*g.x+r.x*g.y); }
vec2 ripples(vec2 p){ return ripL(p,.0133,vec2(.94,.34),vec2(.0062,.0040))*.75+ripL(p,.041,vec2(.56,-.83),vec2(-.011,.013))*.70+ripL(p,.127,vec2(-.28,.96),vec2(.031,.019))*.62+ripL(p,.39,vec2(.81,.59),vec2(-.060,.075))*.42; }
float foamAt(vec2 q,float cover){ float l=texture2D(uLace,q).r*.62+texture2D(uLace,q*2.31+vec2(.37,.11)).r*.38; float t=1.-cover; return smoothstep(t*.86,t*.86+.17,l+cover*.10)*smoothstep(.0,.06,cover); }
// The same, where the pattern is wound round a point and the card can't work out by itself how fine to go
float foamLod(vec2 q,float cover,float lod){ float l=textureLod(uLace,q,lod).r*.62+textureLod(uLace,q*2.+vec2(.37,.11),lod+1.).r*.38; float t=1.-cover; return smoothstep(t*.86,t*.86+.17,l+cover*.10)*smoothstep(.0,.06,cover); }
`;
