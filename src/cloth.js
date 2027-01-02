// Fabric for everyone's clothes: each garment is laid out flat and painted at high resolution,
// with real weaves, stitching, embroidery and knitting, then wrapped back onto the body.
import * as THREE from 'three';
import { rng, TAU, lerp, clamp } from './util.js';
const PI = Math.PI, SMALL = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export class Fabric {
  constructor(S = 2048, SH = 2048) {
    this.S = S; this.SH = SH; this.c = document.createElement('canvas'); const k = this.k = SMALL ? .5 : 1; this.c.width = S * k; this.c.height = SH * k; const g = this.g = this.c.getContext('2d'); g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, S, SH); this.x = 32; this.y = 0; this.row = 32; this.m = new Map(); this.white = [12 / S, 1 - 12 / SH];
    const t = this.tex = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  }
  // Reserve a rectangle and paint it once; both legs or sleeves may share one
  area(n, w, h, f, X, Y, T, d) {
    let r = this.m.get(n); if (r) return r; w = Math.min(Math.round(w), this.S - 10); h = Math.round(h); const P = 5; if (this.x + w + P * 2 > this.S) { this.x = 0; this.y += this.row; this.row = 0; } if (this.y + h + P * 2 > this.SH) console.error('fabric sheet full', n, this.y + h);
    r = { x: this.x + P, y: this.y + P, w, h }; this.x += w + P * 2; this.row = Math.max(this.row, h + P * 2); this.m.set(n, r); const g = this.g; g.save(); g.beginPath(); g.rect(r.x - P, r.y - P, w + P * 2, h + P * 2); g.clip(); g.translate(r.x, r.y); g.lineCap = g.lineJoin = 'round'; f({ g, W: w, H: h, d, X: a => X(a) * w, Y: y => Y(y) * h, T: t => T(t) * h }); g.restore(); this.tex.needsUpdate = true; return r;
  }
  uv(r, u, v) { return [(r.x + u * r.w) / this.S, 1 - (r.y + v * r.h) / this.SH]; }
}
// Threads -----------------------------------------------------------------
const tiles = {}, tile = (n, w, h, f) => { if (tiles[n]) return tiles[n]; const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h, rng(n.length * 71 + w)); return tiles[n] = c; };
const THREADS = {
  twill: () => tile('twill', 96, 96, (g, w, h, R) => { for (let i = -w; i < w * 2; i += 4) { g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.strokeStyle = 'rgba(10,20,60,.20)'; g.beginPath(); g.moveTo(i + 2, 0); g.lineTo(i + 2 + h, h); g.stroke(); } for (let i = 0; i < 26; i++) { const x = R() * w | 0; g.fillStyle = `rgba(${R() > .45 ? '255,255,255' : '10,20,60'},${.05 + R() * .08})`; g.fillRect(x, 0, 1 + (R() * 2 | 0), h); } }),
  linen: () => tile('linen', 128, 128, (g, w, h, R) => { for (let i = 0; i < w; i += 3) { g.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '120,84,50'},${.04 + R() * .09})`; g.fillRect(i, 0, 2, h); g.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '120,84,50'},${.04 + R() * .09})`; g.fillRect(0, i, w, 2); } }),
  wool: () => tile('wool', 128, 128, (g, w, h, R) => { g.lineWidth = 1.2; for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = 4 + R() * 7; g.strokeStyle = `rgba(${R() > .5 ? '255,255,255' : '10,8,40'},${.05 + R() * .09})`; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l * .5 + 2, y + dy + Math.sin(a) * l * .5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); } } }),
  cord: () => tile('cord', 12, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(110,80,50,.26)'); q.addColorStop(.3, 'rgba(255,255,255,.10)'); q.addColorStop(.55, 'rgba(255,255,255,.26)'); q.addColorStop(1, 'rgba(110,80,50,.26)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }),
  rib: () => tile('rib', 14, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(90,60,60,.22)'); q.addColorStop(.35, 'rgba(255,255,255,.2)'); q.addColorStop(.7, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(90,60,60,.22)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }),
  hide: () => tile('hide', 160, 160, (g, w, h, R) => { for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, r = 1 + R() * 4; g.fillStyle = `rgba(${R() > .5 ? '255,210,160' : '30,10,0'},${.04 + R() * .07})`; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { g.beginPath(); g.ellipse(x + dx, y + dy, r * 1.6, r, R() * 3, 0, TAU); g.fill(); } } })
};
export const weave = (p, c, kind, c2, k = .16) => { const { g, W, H } = p, R = rng(W + H); if (Array.isArray(c)) { const q = g.createLinearGradient(0, 0, 0, H); c.forEach((x, i) => q.addColorStop(i / (c.length - 1), x)); g.fillStyle = q; } else g.fillStyle = c; g.fillRect(-6, -6, W + 12, H + 12);
  if (c2) for (let i = 0; i < W * H / 26000; i++) { const x = R() * W, y = R() * H, r = 50 + R() * 130, cc = c2[R() * c2.length | 0]; for (const dx of [0, -W, W]) { if (x + dx + r < 0 || x + dx - r > W) continue; const q = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); q.addColorStop(0, cc); q.addColorStop(1, cc + '00'); g.globalAlpha = k; g.fillStyle = q; g.fillRect(x + dx - r, y - r, r * 2, r * 2); } } g.globalAlpha = 1; if (kind) { g.fillStyle = g.createPattern(THREADS[kind](), 'repeat'); g.fillRect(-6, -6, W + 12, H + 12); } };
const path = (g, P) => { g.beginPath(); if (typeof P === 'function') return P(g); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
// A row of hand stitches with a tiny shadow under the thread
export const stitch = (p, P, c = '#f6cf7a', w = 2.6, dash = [9, 6]) => { const { g } = p; g.setLineDash(dash); g.lineWidth = w; g.save(); g.translate(1.2, 1.8); g.strokeStyle = 'rgba(30,14,30,.34)'; path(g, P); g.stroke(); g.restore(); g.strokeStyle = c; path(g, P); g.stroke(); g.setLineDash([]); };
// A seam: a pressed groove with a lit edge
export const seam = (p, P, k = 1) => { const { g } = p; g.lineWidth = 3.4; g.strokeStyle = `rgba(18,10,36,${.34 * k})`; path(g, P); g.stroke(); g.save(); g.translate(2.6, 1); g.lineWidth = 2; g.strokeStyle = `rgba(255,255,255,${.22 * k})`; path(g, P); g.stroke(); g.restore(); };
export const cordLine = (p, P, c, w = 6) => { const { g } = p; g.lineWidth = w + 3; g.strokeStyle = 'rgba(24,12,30,.32)'; g.save(); g.translate(1.5, 2.2); path(g, P); g.stroke(); g.restore(); g.lineWidth = w; g.strokeStyle = c; path(g, P); g.stroke(); g.setLineDash([3, 4]); g.lineWidth = w * .5; g.strokeStyle = 'rgba(255,255,255,.42)'; path(g, P); g.stroke(); g.setLineDash([]); };
const petal = (g, r, w) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * .25, -w * .7, r * .72, -w * 1.15, r * .98, -w * .3); g.quadraticCurveTo(r * 1.05, 0, r * .98, w * .3); g.bezierCurveTo(r * .72, w * 1.15, r * .25, w * .7, 0, 0); };
// Satin-stitch flower: padded petals with visible threads and a cluster of knots in the middle
export const flower = (p, x, y, r, n, c, c2, cc = '#f8b53a', rot = 0) => { const { g } = p; g.save(); g.translate(x, y); g.rotate(rot); for (const sh of [1, 0]) for (let i = 0; i < n; i++) { g.save(); if (sh) g.translate(1.6, 2.6); g.rotate(i / n * TAU); const w = r * Math.sin(PI / n) * .92; petal(g, r, w); if (sh) { g.fillStyle = 'rgba(50,20,40,.30)'; g.fill(); g.restore(); continue; } const q = g.createLinearGradient(0, 0, r, 0); q.addColorStop(.12, c2); q.addColorStop(.75, c); g.fillStyle = q; g.fill(); g.save(); g.clip(); g.lineWidth = Math.max(1, r * .035); for (let k = -5; k <= 5; k++) { g.strokeStyle = k & 1 ? 'rgba(255,255,255,.34)' : c2; g.globalAlpha = .55; g.beginPath(); g.moveTo(r * .1, k * w * .05); g.lineTo(r * 1.05, k * w * .24); g.stroke(); } g.restore(); g.lineWidth = 1.3; g.strokeStyle = 'rgba(80,30,50,.30)'; petal(g, r, w); g.stroke(); g.restore(); }
  const m = r > 14 ? 7 : 1; for (let i = 0; i < m; i++) { const a = i / 6 * TAU, d = i === 6 || m === 1 ? 0 : r * .16, q = m === 1 ? r * .3 : r * .115; g.fillStyle = 'rgba(70,30,10,.45)'; g.beginPath(); g.arc(Math.cos(a) * d + 1, Math.sin(a) * d + 1.4, q, 0, TAU); g.fill(); g.fillStyle = cc; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(Math.cos(a) * d - q * .3, Math.sin(a) * d - q * .3, q * .35, 0, TAU); g.fill(); } g.restore(); };
export const leafS = (p, x, y, L, rot, c, c2 = 'rgba(255,255,220,.4)', w = .30) => { const { g } = p; g.save(); g.translate(x, y); g.rotate(rot); const f = () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .45, -L * w * 1.5, L, 0); g.quadraticCurveTo(L * .45, L * w * 1.5, 0, 0); }; g.save(); g.translate(1.4, 2.2); f(); g.fillStyle = 'rgba(40,20,40,.28)'; g.fill(); g.restore(); f(); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.strokeStyle = c2; g.lineWidth = Math.max(1, L * .035); for (let i = 0; i < 9; i++) { const t = i / 9 * L; g.beginPath(); g.moveTo(t, 0); g.lineTo(t + L * .2, -L * .3); g.moveTo(t, 0); g.lineTo(t + L * .2, L * .3); g.globalAlpha = .6; g.stroke(); } g.restore(); g.strokeStyle = 'rgba(20,50,20,.45)'; g.lineWidth = Math.max(1, L * .04); g.beginPath(); g.moveTo(0, 0); g.lineTo(L * .92, 0); g.stroke(); g.restore(); };
export const berry = (p, x, y, r, c) => { const { g } = p; g.fillStyle = 'rgba(30,10,40,.32)'; g.beginPath(); g.arc(x + 1.2, y + 2, r, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x - r * .3, y - r * .35, r * .3, 0, TAU); g.fill(); };
export const stem = (p, P, c, w = 4) => { const { g } = p; g.lineWidth = w; g.save(); g.translate(1.3, 2); g.strokeStyle = 'rgba(40,20,40,.28)'; path(g, P); g.stroke(); g.restore(); g.strokeStyle = c; path(g, P); g.stroke(); g.setLineDash([5, 4]); g.lineWidth = w * .4; g.strokeStyle = 'rgba(255,255,210,.5)'; path(g, P); g.stroke(); g.setLineDash([]); };
// Knitting: little V stitches, coloured row by row
export const knit = (p, sw, sh, f) => { const { g, W, H } = p, nx = Math.max(2, Math.round(W / sw)), w = W / nx, ny = Math.ceil(H / sh); for (let j = -1; j <= ny; j++) { for (let i = -1; i <= nx; i++) { const x = i * w, y = j * sh, c = f(clamp((j + .5) / ny), ((i + nx) % nx) / nx, i, j); g.fillStyle = c; g.fillRect(x, y, w + 1, sh + 1); g.fillStyle = 'rgba(120,40,6,.34)'; g.fillRect(x, y, w + 1, sh + 1); for (const s of [0, 1]) { g.save(); g.translate(x + w * (s ? .74 : .26), y + sh * .5); g.rotate(s ? .50 : -.50); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, w * .20, sh * .74, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.ellipse(-w * .05, -sh * .12, w * .08, sh * .42, 0, 0, TAU); g.fill(); g.restore(); } } } };
const curve = (f, n = 80) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), hl = (p, y) => [[-8, y], [p.W + 8, y]], vl = (x, y0, y1) => [[x, y0], [x, y1]];
const button = (p, x, y, r, c) => { berry(p, x, y, r, c); const { g } = p; g.fillStyle = 'rgba(60,30,10,.6)'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x + a * r * .28, y + b * r * .28, r * .13, 0, TAU); g.fill(); } g.lineWidth = 1.4; g.strokeStyle = 'rgba(60,30,10,.35)'; g.beginPath(); g.arc(x, y, r * .72, 0, TAU); g.stroke(); };
const pocket = (p, x, y, w, h, fill, c = '#f6cf7a', flap) => { const { g } = p, f = q => { q.moveTo(x - w / 2, y); q.lineTo(x + w / 2, y); q.lineTo(x + w * .47, y + h * .72); q.quadraticCurveTo(x + w * .3, y + h * .96, x, y + h); q.quadraticCurveTo(x - w * .3, y + h * .96, x - w * .47, y + h * .72); q.closePath(); }; g.save(); g.translate(2, 5); path(g, f); g.fillStyle = 'rgba(14,8,40,.34)'; g.fill(); g.restore(); path(g, f); g.fillStyle = fill; g.fill(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(14,8,40,.35)'; g.stroke(); g.save(); g.translate(x, y + h * .46); g.scale(.88, .88); g.translate(-x, -y - h * .46); stitch(p, f, c, 2.4, [7, 5]); g.restore(); if (flap) { const k = q => { q.moveTo(x - w * .54, y - 2); q.lineTo(x + w * .54, y - 2); q.lineTo(x + w * .54, y + h * .26); q.quadraticCurveTo(x, y + h * .46, x - w * .54, y + h * .26); q.closePath(); }; g.save(); g.translate(1, 5); path(g, k); g.fillStyle = 'rgba(14,8,40,.36)'; g.fill(); g.restore(); path(g, k); g.fillStyle = flap; g.fill(); stitch(p, q => { q.moveTo(x - w * .48, y + h * .22); q.quadraticCurveTo(x, y + h * .40, x + w * .48, y + h * .22); }, c, 2.4, [7, 5]); } };
const sprig = (p, x, y, L, rot, k = 1) => { const { g } = p; g.save(); g.translate(x, y); g.rotate(rot); stem(p, q => { q.moveTo(0, 0); q.quadraticCurveTo(L * .5, -L * .16, L, 0); }, '#e6bd5c', 3); for (let i = 1; i < 8; i++) { const t = i / 8, yy = -L * .16 * 2 * t * (1 - t); for (const s of [-1, 1]) leafS(p, t * L, yy, L * .24 * (1 - t * .45), s * .75, i & 1 ? '#8fc39a' : '#e9c869', 'rgba(255,255,230,.4)', .16); } leafS(p, L * .97, 0, L * .2, 0, '#e9c869', undefined, .16); for (const [t, s] of [[.22, 1], [.45, -1], [.62, 1]]) berry(p, t * L, s * L * .17 - L * .06, L * .055 * k, '#bcd2ff'); g.restore(); };
// Long soft shadows and lights where cloth hangs in folds, brushed in rather than printed
const drape = (p, R, n, y0, y1, dk, lt) => { const { g, W } = p; for (let i = 0; i < n; i++) { const x = R() * W, a = y0 + R() * (y1 - y0) * .5, b = lerp(a, y1, .5 + R() * .5), w = 5 + R() * 16, sw = (R() - .5) * 60; for (const d of [-W, 0, W]) { g.fillStyle = i % 3 ? dk : lt; g.beginPath(); g.moveTo(x + d, a); g.quadraticCurveTo(x + d + sw * .3 + w, (a + b) / 2, x + d + sw, b); g.quadraticCurveTo(x + d + sw * .3 - w * .4, (a + b) / 2, x + d, a); g.fill(); } } };
// Thick cream felted edging
const fleece = (p, y0, y1, R) => { const { g, W } = p; g.save(); g.beginPath(); g.rect(-6, y0, W + 12, y1 - y0); g.clip(); g.fillStyle = '#f5ead0'; g.fillRect(-6, y0, W + 12, y1 - y0); for (let i = 0; i < W * (y1 - y0) / 95; i++) { const x = R() * W, y = lerp(y0, y1, R()), r = 3 + R() * 5, a = R() * TAU; g.lineWidth = 2 + R() * 1.6; g.strokeStyle = R() > .46 ? 'rgba(255,252,240,.55)' : 'rgba(176,140,96,.20)'; g.beginPath(); g.arc(x, y, r, a, a + 2.2 + R() * 2); g.stroke(); } g.restore(); };
// People wear flat painted colour: hardly any weave, just a breath of brushwork
const wash = (p, c, kind, c2, k = .16) => weave(p, c, null, c2, k * .42);
// Folds as an animator draws them: a tapering shadow, and an ink line down the deeper ones
const fold = (p, R, n, y0, y1, dk, ink) => { const { g, W } = p; for (let i = 0; i < n; i++) { const x = (i + .2 + R() * .6) / n * W, up = R() > .5, l = (y1 - y0) * (.30 + R() * .45), a = up ? y0 + R() * (y1 - y0) * .12 : y1 - l, b = up ? a + l : y1, w = 9 + R() * 15, sw = (R() - .5) * 70, tip = up ? b : a, base = up ? a : b; for (const d of [-W, 0, W]) { g.fillStyle = dk; g.beginPath(); g.moveTo(x + d - w * .55, base); g.quadraticCurveTo(x + d + sw * .35 - w * .2, (a + b) / 2, x + d + sw, tip); g.quadraticCurveTo(x + d + sw * .35 + w * .8, (a + b) / 2, x + d + w * .75, base); g.fill(); if (R() > .38 || d) { g.strokeStyle = ink; g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + d - w * .5, base); g.quadraticCurveTo(x + d + sw * .35 - w * .2, (a + b) / 2, x + d + sw * .8, lerp(base, tip, .78)); g.stroke(); } } } };
// Thick smooth cream trim with a few flecks in it
const trim = (p, y0, y1, R) => {
  const { g, W } = p;
  // A warm highlight along the rolled lip gives way to the underside.
  const edge = g.createLinearGradient(0, y0, 0, y1);
  edge.addColorStop(0, '#f4dac2');
  edge.addColorStop(.062, '#fff0da');
  edge.addColorStop(.42, '#f8e4d0');
  edge.addColorStop(.71, '#efd6c2');
  edge.addColorStop(.74, '#e1bca3');
  edge.addColorStop(1, '#dbb395');
  g.fillStyle = edge;
  g.fillRect(-6, y0, W + 12, y1 - y0);
  g.fillStyle = 'rgba(150,104,60,.42)'; for (let i = 0; i < W / 46; i++) { g.beginPath(); g.ellipse(R() * W, lerp(y0, y1, .15 + R() * .7), 1.4 + R() * 1.6, 1.2 + R(), 0, 0, TAU); g.fill(); } };
// On clothes a seam is one thin drawn line
const crease = (p, P, k = 1) => { const { g } = p; g.lineWidth = 2.8; g.strokeStyle = `rgba(30,14,24,${.50 * k})`; path(g, P); g.stroke(); };
// Two tapered brush strokes model a fold under tension. Wrap strokes
// around the UV join so the crease continues onto the other shoulder.
function tuck({ g, W }, x, y, u, v, w, shadow, light) {
  const a = Math.atan2(v - y, u - x), l = Math.hypot(u - x, v - y);
  for (const offset of [-W, 0, W]) {
    g.save();
    g.translate(x + offset, y);
    g.rotate(a);
    for (const [width, ink] of [[w, shadow], [-.65 * w, light]]) {
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(l * .36, w, l, 0);
      g.quadraticCurveTo(l * .46, w + width, 0, 0);
      g.fill();
    }
    g.restore();
  }
}
// Tansy -------------------------------------------------------------------
export const TANSY = {
  cape: p => {
    const { g, W, H, X, T } = p, R = rng(5);
    wash(p, ['#e99b23', '#ffb326', '#f8ab22', '#e99516'], 'wool', ['#f6c95a', '#cf8a1a', '#eeb63c'], .30);
    // Each side gathers just under the collar and fans out at the sleeve.
    for (const side of [-1, 1]) {
      const x = a => X(-PI / 2) + side * W * a;
      crease(p, vl(x(.25), T(.10), T(.61)), .41);
      const amber = 'rgba(170,64,7,.24)', honey = 'rgba(255,235,134,.32)';
      tuck(p, x(.060), T(.215), x(.126), T(.404), side * 28, amber, honey);
      tuck(p, x(.226), T(.266), x(.173), T(.612), side * 42, amber, honey);
      tuck(p, x(.304), T(.257), x(.362), T(.612), -side * 34, amber, honey);
      tuck(p, x(.455), T(.235), x(.392), T(.526), -side * 23, amber, honey);
    }
    // The overlap at the front, held by two buttons and open below
    const x = X(-PI / 2);
    const overlap = q => {
      q.moveTo(x + 22, 0);
      q.quadraticCurveTo(x + 15, T(.42), x + 18, T(.50));
      q.quadraticCurveTo(x + 20, T(.565), x + 47, T(.62));
    };
    g.save();
    g.translate(4, 2);
    g.strokeStyle = 'rgba(113,54,6,.22)';
    g.lineWidth = 9;
    path(g, overlap);
    g.stroke();
    g.restore();
    crease(p, overlap, .95);
    // Narrow shadows cast by the raised brass rims.
    for (const t of [17 / 54, 24 / 54]) {
      g.fillStyle = 'rgba(106,48,8,.24)';
      g.beginPath();
      g.ellipse(x + 3, T(t) + 6, 19, 17, 0, 0, TAU);
      g.fill();
    }
    const yh = T(.612); g.fillStyle = 'rgba(100,46,4,.42)'; g.fillRect(-6, yh - 6, W + 12, 10); trim(p, yh, H + 6, R);
    // Topstitching follows the rolled edge, including the lifted front.
    stitch(p, hl(p, yh + 10), '#e6bb86', 2.2, [8, 6]);
    // A centre seam and two darts from the collar hold the cape over
    // her shoulders. The hem stays one continuous strip.
    const back = X(PI / 2);
    seam(p, vl(back, T(.07), yh), .9);
    for (const s of [-1, 1]) {
      const dart = q => {
        q.moveTo(back + s * 66, T(.11));
        q.quadraticCurveTo(back + s * 93, T(.32), back + s * 179, T(.495));
      };
      crease(p, dart, .38);
      stitch(p, vl(back + s * 8, T(.09), yh - 6), '#ffd881', 2.7, [9, 6]);
    }
    // A small pair of wheat sprigs worked in gold near the fastening.
    for (const side of [-1, 1]) {
      g.save();
      g.translate(x + side * 90, yh - 20);
      g.scale(side, 1);
      stem(p, [[0, 0], [25, -4], [48, -14]], '#bd791f', 2.8);
      leafS(p, 9, -2, 23, -.93, '#ffe098');
      leafS(p, 25, -4, 21, .17, '#f8cc6d');
      leafS(p, 31, -7, 26, -.49, '#ffe098');
      g.restore();
    }
  },
  shirt: p => { const { g, W, H, X } = p; wash(p, '#fbe9d8', 'linen', ['#f3d9c0', '#fff4ea'], .3); for (const a of [-.62, -.5, .5, .62]) crease(p, vl(X(-PI / 2 + a), 0, H), .5); const x = X(-PI / 2); crease(p, vl(x - 20, 0, H), .5); for (let i = 0; i < 6; i++) button(p, x, H * (i + .4) / 6, 7, '#e8dcc0'); },
  sleeve: p => { const { g, W, H, T } = p, R = rng(8); wash(p, ['#f4ae26', '#f2a922', '#eea01c'], 'wool', ['#f6c95a', '#cf8a1a', '#eeb63c'], .30); fold(p, R, 4, 0, T(.52), 'rgba(120,58,4,.20)', 'rgba(54,23,1,.62)'); const y = T(.575); g.fillStyle = 'rgba(100,46,4,.42)'; g.fillRect(-6, y - 5, W + 12, 7); trim(p, y, H + 6, R);
    stitch(p, hl(p, y + 10), '#e6bb86', 2.2, [8, 6]);
  },
  collar: p => { const { g, W, H } = p; wash(p, '#fdeede', 'linen'); g.fillStyle = 'rgba(150,104,60,.28)'; g.fillRect(-6, H * .92, W + 12, H * .1);
    stitch(p, hl(p, H * .61), '#f7ce9b', 1.9, [6, 5]);
  },
  top: p => { const { g, W, H, X, Y } = p, F = X(-PI / 2), B = X(PI / 2), yb = Y(.6032), yt = Y(.6206); wash(p, '#3d5483', 'twill', ['#4c6596', '#30466f', '#455e90'], .3);
    g.fillStyle = '#7d3a26'; g.fillRect(-6, 0, W + 12, yb);  g.fillStyle = 'rgba(10,10,50,.45)'; g.fillRect(-6, yb, W + 12, 5); stitch(p, hl(p, yb + 12), '#6f8cc0', 2.2);
    crease(p, vl(F, yb, H)); crease(p, vl(B, yb, H)); stitch(p, vl(B - 7, yb, H), '#6f8cc0', 2.4); stitch(p, z => { z.moveTo(F - 26, yb + 6); z.lineTo(F - 26, yb + 74); z.quadraticCurveTo(F - 24, yb + 100, F, yb + 108); }, '#6f8cc0', 2.6);
    for (const s of [-1, 1]) { const a = -PI / 2 + s * .50, b = -PI / 2 + s * 1.18, f = z => { z.moveTo(X(a), yb + 4); z.quadraticCurveTo(X(a) + (X(b) - X(a)) * .25, yb + 62, X(b), yb + 78); }; g.save(); path(g, z => { f(z); z.lineTo(X(b), yb); z.closePath(); }); g.fillStyle = 'rgba(20,34,84,.24)'; g.fill(); g.restore(); crease(p, f); g.save(); g.translate(0, 8); stitch(p, f, '#6f8cc0', 2.4); g.restore(); for (const [x, y] of [[X(a), yb + 12], [X(b), yb + 80]]) berry(p, x, y, 4.6, '#5b77ab'); crease(p, vl(X(s > 0 ? 0 : PI), yb, H)); const bx = X(PI / 2 + s * .58); pocket(p, bx, yb + 30, 104, 112, '#3c5d98', '#6f8cc0'); for (const c of [-PI / 2 + s * .36, PI / 2 + s * .95]) { const lx = X(c); g.fillStyle = 'rgba(10,10,50,.4)'; g.fillRect(lx - 6, yt + 1, 16, yb - yt + 6); g.fillStyle = '#3f619d'; g.fillRect(lx - 8, yt - 2, 15, yb - yt + 6); stitch(p, vl(lx - 1, yt, yb), '#6f8cc0', 2, [5, 4]); } } },
  leg: s => p => { const { g, W, H, X, Y } = p, o = X(s > 0 ? .001 : PI), yc = Y(.4372), wrapX = (x, f) => { for (const d of [-W, 0, W]) { g.save(); g.translate(d, 0); f(x); g.restore(); } }; wash(p, '#3d5483', 'twill', ['#4c6596', '#30466f', '#455e90'], .3); wrapX(X(-PI / 2), x => { const q = g.createRadialGradient(x, yc * .66, 0, x, yc * .66, 96); q.addColorStop(0, 'rgba(196,224,255,.12)'); q.addColorStop(1, 'rgba(196,224,255,0)'); g.fillStyle = q; g.fillRect(x - 150, 0, 300, yc); }); wrapX(o, x => { crease(p, vl(x, 0, yc)); stitch(p, vl(x - 8, 0, yc), '#6f8cc0', 2.6); stitch(p, vl(x + 9, 0, yc), '#6f8cc0', 2.6); });
    const dark = 'rgba(11,26,66,.33)', light = 'rgba(158,192,236,.23)';
    tuck(p, o, yc * .42, o + s * 206, yc * .70, s * 24, dark, light);
    tuck(p, o, yc * .63, o + s * 117, yc * .77, s * 9, dark, light);
    tuck(p, o, yc * .31, o - s * 170, yc * .59, -s * 24, dark, light);
    g.fillStyle = 'rgba(10,10,50,.42)';
    g.fillRect(-6, yc - 7, W + 12, 9);
    g.save();
    g.beginPath();
    g.rect(-6, yc, W + 12, H);
    g.clip();
    const roll = g.createLinearGradient(0, yc, 0, H);
    roll.addColorStop(0, '#d2daea');
    roll.addColorStop(.26, '#b6bfd9');
    roll.addColorStop(.58, '#a3b1cc');
    roll.addColorStop(.63, '#c6d1e6');
    roll.addColorStop(1, '#7284a6');
    g.fillStyle = roll;
    g.fillRect(-6, yc, W + 12, H);
    stitch(p, hl(p, yc + 14), '#7f95bf', 2.2);
    stitch(p, hl(p, Y(.378)), '#e9ebf7', 2.1, [8, 5]); wrapX(o, x => { crease(p, vl(x, yc, H)); }); g.restore(); },
  sock: p => {
    const { g, W, T } = p;
    wash(p, ['#ebceba', '#fff4e5', '#f9ecdd', '#dcbba7'], 'linen');
    // Ribbing stops at the loose ankle folds.
    const cuff = T(.224);
    g.save();
    g.globalAlpha = .42;
    g.fillStyle = g.createPattern(THREADS.rib(), 'repeat');
    g.fillRect(-6, -6, W + 12, cuff + 6);
    g.restore();
    seam(p, hl(p, cuff), .66);
  }
};
// Juniper -----------------------------------------------------------------
const INDIGO = 'rgba(14,20,60,.28)', SLATE = 'rgba(162,190,234,.18)';
const NAVY = ['#566a92', '#374a72', '#4c608a'], GOLD = '#e3ae48', GOLD2 = '#c98f30';
export const JUNIPER = {
  wrap: a => .79 * Math.sin(a + .7) + .22 * Math.sin(a * 2 + 1.3),
  body: p => { const { g, W, H, X, Y } = p, F = X(-PI / 2), B = X(PI / 2); wash(p, ['#2f4067', '#4b618e', '#41567c'], 'wool', NAVY, .28); for (const s of [-1, 1]) { crease(p, z => { z.moveTo(X(-PI / 2 + s * 1.0), Y(.90)); z.quadraticCurveTo(X(-PI / 2 + s * .72), Y(.80), X(-PI / 2 + s * .80), H); }); crease(p, z => { z.moveTo(X(PI / 2 + s * .95), Y(.90)); z.quadraticCurveTo(X(PI / 2 + s * .45), Y(.79), X(PI / 2 + s * .40), Y(.655)); }); crease(p, vl(X(s > 0 ? .002 : PI), Y(.93), Y(.655))); } crease(p, vl(B, Y(.95), Y(.655)));
    // one closed front with a piped edge
    crease(p, vl(F + 9, Y(.655), Y(.93)), 1);
    for (const s of [-1, 1]) {
      tuck(p, F + 66 * s, Y(.68), F + 99 * s, Y(.770), -26 * s, INDIGO, SLATE);
      tuck(p, B + 71 * s, Y(.676), B + 144 * s, Y(.772), -32 * s, INDIGO, SLATE);
      tuck(p, F + 121 * s, Y(.815), F + 66 * s, Y(.77), -16 * s, INDIGO, SLATE);
    }
    cordLine(p, hl(p, Y(.932)), GOLD, 5); },
  skirt: p => { const { g, W, H, X, Y, T } = p, B = X(PI / 2); wash(p, ['#42567e', '#465a83', '#4a5f89'], 'wool', NAVY, .28); for (const s of [-1, 1]) crease(p, z => { z.moveTo(X(PI / 2 + s * .5), 0); z.quadraticCurveTo(X(PI / 2 + s * .42), H * .5, X(PI / 2 + s * .40), T(.92)); }, .8); crease(p, vl(B, 0, H)); fold(p, rng(13), 14, T(.05), T(.92), 'rgba(8,12,50,.20)', 'rgba(3,4,20,.62)');
    // a broad gold band turns the corner from the front edges round the hem, with brass buttons beside it
    const yh = T(.735), bw = 30, hem = (c, k) => { g.fillStyle = c; g.fillRect(-6, yh + k, W + 12, H); g.fillRect(-6, 0, bw + 6 - k, H); g.fillRect(W - bw + k, 0, bw + 8, H); }; g.fillStyle = 'rgba(8,8,40,.38)'; g.fillRect(-6, yh - 7, W + 12, 9); g.fillRect(bw - 2, 0, 8, yh); g.fillRect(W - bw - 6, 0, 8, yh); hem(GOLD2, 0); hem(GOLD, 3.5); g.globalAlpha = .6; g.fillStyle = g.createPattern(THREADS.twill(), 'repeat'); g.fillRect(-6, yh, W + 12, H); g.fillRect(-6, 0, bw + 6, H); g.fillRect(W - bw, 0, bw + 8, H); g.globalAlpha = 1; for (const t of [.205, .345, .48, .62]) {
      const r = lerp(17, 12, t);
      for (const x of [bw + 32, W - bw - 32]) {
        berry(p, x, T(t), r + 2, '#825122');
        button(p, x, T(t) - 1, r, '#f0bd53');
      }
    }
    // Continue the braid around the two front corners of the coat.
    stitch(p, [[bw - 10, 0], [bw - 10, yh + 10], [W - bw + 10, yh + 10], [W - bw + 10, 0]], '#ffe79a', 2.5, [9, 6]);
    for (const s of [-1, 1]) {
      sprig(p, B + s * 12, yh - 21, 89, s === 1 ? -.36 : PI + .36);
    }
  },
  sleeve: p => { const { g, W, H, Y, X } = p, y1 = Y(p.yw + .056); wash(p, ['#546792', '#465a83', '#3b4e77'], 'wool', NAVY, .28);
    crease(p, vl(X(PI / 2), 0, H));
    // Creases spread from the inside of the elbow, with a second
    // shorter set where the full sleeve is gathered into the cuff.
    for (const s of [-1, 1]) {
      const x = X(-PI / 2);
      tuck(p, x, y1 * .55, x + 189 * s, y1 * .40, 17 * s, INDIGO, SLATE);
      tuck(p, x + 9 * s, y1 * .566, x + 107 * s, y1 * .68, 11 * s, INDIGO, SLATE);
      tuck(p, x + 220 * s, y1 - 19, x + 132 * s, y1 * .69, 29 * s, INDIGO, SLATE);
      tuck(p, x + 83 * s, y1 - 19, x + 51 * s, y1 * .75, 17 * s, INDIGO, SLATE);
    }
    g.fillStyle = 'rgba(8,8,40,.4)'; g.fillRect(-6, y1 - 20, W + 12, 5); g.fillStyle = GOLD2; g.fillRect(-6, y1 - 17, W + 12, 24); g.fillStyle = GOLD; g.fillRect(-6, y1 - 14, W + 12, 17);
    stitch(p, hl(p, y1 - 7), '#ffdc81', 2.2, [7, 4]);
  },
  legs: p => { const { W, H, X } = p; wash(p, '#efe3ca', 'linen', ['#fbf3e0', '#d9c6a0'], .34); fold(p, rng(15), 8, 0, H, 'rgba(120,86,50,.20)', 'rgba(54,34,20,.62)'); crease(p, vl(X(.001), 0, H), .6); },
  boot: p => { const { g, W, H, X, Y, T } = p, F = X(-PI / 2); wash(p, ['#94603c', '#7d4e30', '#6a4028'], 'hide', ['#b57a4c', '#5a3422'], .4); g.fillStyle = '#b98352'; g.fillRect(-6, -6, W + 12, Y(.2135) + 6); g.fillStyle = g.createPattern(THREADS.hide(), 'repeat'); g.fillRect(-6, -6, W + 12, Y(.2135) + 6); g.fillStyle = 'rgba(30,10,0,.45)'; g.fillRect(-6, Y(.2135), W + 12, 6); stitch(p, hl(p, Y(.2135) - 9), '#ffe0b0', 2.4); const y0 = Y(.20), y1 = Y(.06); g.fillStyle = 'rgba(40,16,8,.5)'; g.fillRect(F - 15, y0, 30, y1 - y0); for (const s of [-1, 1]) { crease(p, vl(F + s * 24, y0, y1)); stitch(p, vl(F + s * 31, y0, y1), '#e9c08a', 2, [6, 5]); } for (let i = 0; i < 8; i++) { const y = lerp(y0 + 12, y1 - 8, i / 7), y2 = lerp(y0 + 12, y1 - 8, (i + 1) / 7); for (const s of [-1, 1]) { if (i < 7) cordLine(p, [[F - s * 18, y], [F + s * 18, y2]], '#ffe6bd', 3.6); berry(p, F + s * 19, y, 4, '#ffd36b'); } } for (const x of [0, W]) { crease(p, vl(x, y0, H)); } },
  belt: p => { const { g, W, H } = p; wash(p, ['#4b2b23', '#9d6032', '#71402a', '#46251e'], 'hide', ['#b57a4c', '#5a3422'], .4); stitch(p, hl(p, H * .30), '#ffdca4', 2.2, [7, 5]); stitch(p, hl(p, H * .70), '#ffdca4', 2.2, [7, 5]); g.fillStyle = 'rgba(30,10,0,.65)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(p.X(-PI / 2) - 44 - i * 20, H * .5, 3.4, 0, TAU); g.fill(); } },
  // The creases follow the same spiral as the cloth itself: a soft shadow under each fold and an ink line in the deep of it
  scarf: p => {
    const { g, W, H, T } = p;
    wash(p, ['#d67121', '#ef9222', '#fba43c', '#e38a23'], 'wool', ['#f5a83e', '#dc8420', '#ee9c30'], .3);
    for (let k = 0; k < 5; k++) {
      const pts = curve(u => {
        const a = (1 - u) * TAU;
        return [W * u, T((k - JUNIPER.wrap(a)) / 4.1), .6 + .4 * Math.sin(a * 3 + k)];
      }, 96);
      // Brushed shadow under the next turn, honey highlights above it.
      for (const [h, ink] of [[-.086, 'rgba(143,53,4,.23)'], [-.043, 'rgba(112,39,2,.27)'], [.037, 'rgba(255,218,109,.38)']]) {
        path(g, pts);
        for (let i = pts.length - 1; i >= 0; i--) {
          const [x, y, weight] = pts[i];
          g.lineTo(x, y + h * H * weight);
        }
        g.fillStyle = ink;
        g.fill();
      }
      crease(p, pts, 1.25);
    }
  },
  tail: p => {
    const { g, W, H } = p;
    wash(p, ['#d77524', '#ea942a', '#f3a339'], 'wool', ['#f5a83e', '#dc8420', '#ee9c30'], .3);
    fold(p, rng(4), 5, 0, H, 'rgba(120,44,0,.20)', 'rgba(54,17,0,.62)');
    // Both faces of the scarf turn into view when she runs.
    g.fillStyle = '#c36220';
    g.fillRect(-6, H - 43, W + 12, 5);
    g.fillRect(-6, H - 31, W + 12, 3);
    stitch(p, hl(p, H - 13), '#ffcf71', 2.6, [7, 4]);
    for (const x of [W * .25, W * .75]) {
      flower(p, x, H - 75, 21, 8, '#ffe6a1', '#fff5d9', '#ce6927', .16);
    }
  }
};
// Gran --------------------------------------------------------------------
const ROSE = ['#d4687a', '#8f374c', '#c2546a'];
const print = (p, y0, y1, n, c) => { const { W } = p, w = W / n, R = rng(9); for (let j = 0, y = y0; y < y1; j++, y += w * .62) for (let i = 0; i < n; i++) { const x = (i + (j & 1) * .5 + .25) * w; leafS(p, x + 3, y + 3, 11, .7, '#e9b7a4'); leafS(p, x - 3, y + 3, 11, 2.4, '#e9b7a4'); flower(p, x, y, 7.5, 5, c, '#f3cdb8', '#f8c04a', i); } };
export const GRAN = {
  skirt: p => { const { g, W, H, T } = p; wash(p, ['#84424e', '#8a4652', '#80404c'], 'wool', ['#98525e', '#743642', '#8e4a56'], .32); fold(p, rng(16), 18, T(.03), T(.93), 'rgba(50,4,24,.20)', 'rgba(22,1,9,.62)'); const yh = T(.90); g.fillStyle = 'rgba(40,4,20,.30)'; g.fillRect(-6, yh, W + 12, 5); stitch(p, hl(p, yh + 11), '#b2667a', 2.2); },
  sleeve: p => { const { g, W, H, Y } = p, y = Y(p.yw + .026); wash(p, '#86444f', 'wool', ['#98525e', '#743642', '#8e4a56'], .32); fold(p, rng(17), 4, 0, y, 'rgba(50,4,24,.20)', 'rgba(22,1,9,.62)'); g.fillStyle = 'rgba(50,8,26,.4)'; g.fillRect(-6, y - 4, W + 12, 8); g.fillStyle = '#fbf0dc'; g.fillRect(-6, y, W + 12, H); },
  bodice: p => { const { g, W, H, Y } = p; wash(p, '#86444f', 'wool', ['#98525e', '#743642', '#8e4a56'], .32); fold(p, rng(19), 4, 0, Y(.86), 'rgba(50,4,24,.20)', 'rgba(22,1,9,.62)'); g.fillStyle = '#fbf0dc'; g.fillRect(-6, Y(.873), W + 12, H); },
  apron: p => { const { g, W, H, T } = p; wash(p, '#f6e4d2', 'linen', ['#ead0b8', '#fdf2e6'], .36); fold(p, rng(18), 5, 0, T(.94), 'rgba(130,96,60,.20)', 'rgba(58,38,24,.62)');
    // one pocket with a spray of red flowers she stitched herself
    const x = W * .60, y = H * .30, w = W * .40, h = H * .235; pocket(p, x, y, w, h, '#f7ecd6', '#cbb48c'); for (const [dx, dy, r, a] of [[-.22, .30, 19, 0], [.02, .22, 22, 1], [.24, .34, 18, 2]]) { const fx = x + dx * w, fy = y + dy * h; stem(p, z => { z.moveTo(x + dx * w * .3, y + h * .78); z.quadraticCurveTo(x + dx * w * .4, y + h * .55, fx, fy); }, '#6f9a52', 3.4); flower(p, fx, fy, r, 5, '#dc4a44', '#a8242e', '#ffd45a', a); } for (const [dx, dy, a] of [[-.12, .56, -.5], [.10, .54, -2.4], [.17, .62, -.6], [-.17, .66, -2.5]]) leafS(p, x + dx * w, y + dy * h, 21, a, '#7fae62');
    g.fillStyle = 'rgba(150,112,70,.30)'; g.fillRect(-6, T(.945), W + 12, 4); for (const q of [14, W - 14]) crease(p, vl(q, 0, H), .5); },
  shawl: p => { const { g, W, H, T } = p, R = rng(4); g.fillStyle = '#dcaa48'; g.fillRect(-6, -6, W + 12, H + 12);
    // Crochet: rows of fans, each worked into the one below, with the dress showing through the gaps
    const rh = 19, n = Math.round(W / 36), w = W / n, rows = Math.ceil(H / rh) + 1; for (let j = -1; j < rows; j++) for (let i = -1; i <= n; i++) { const x = (i + (j & 1 ? .5 : 0)) * w, y = j * rh + rh; g.fillStyle = 'rgba(96,40,26,.34)'; for (const d of [-.5, .5]) { g.beginPath(); g.ellipse(x + d * w * .52, y - rh * .52, w * .11, rh * .24, d * .8, 0, TAU); g.fill(); } for (let k = -3; k <= 3; k++) { const a = k * .30, ex = x + Math.sin(a) * w * .56, ey = y - Math.cos(a) * rh * 1.02; for (const [dx, dy, c, lw] of [[1.4, 2.2, 'rgba(130,72,18,.13)', 4.4], [0, 0, ['#ecb84e', '#e6b046', '#f0c05a'][(i * 7 + j * 5 + k + 90) % 3], 4.4], [-.8, -.5, 'rgba(255,238,176,.36)', 1.2]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(ex + dx, ey + dy); g.stroke(); } } g.strokeStyle = 'rgba(110,56,10,.16)'; g.lineWidth = 4.6; g.beginPath(); g.ellipse(x + .8, y + 1.2, w * .55, rh * 1.04, 0, PI * 1.16, PI * 1.84); g.stroke(); g.strokeStyle = '#eab444'; g.lineWidth = 3.6; g.beginPath(); g.ellipse(x, y, w * .55, rh * 1.04, 0, PI * 1.16, PI * 1.84); g.stroke(); g.setLineDash([5, 5]); g.strokeStyle = 'rgba(255,240,186,.55)'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(x, y - 1, w * .55, rh * 1.04, 0, PI * 1.16, PI * 1.84); g.stroke(); g.setLineDash([]); } const fl = Math.round(W / 150), fw = W / fl; for (let j = 0; j < 9; j++) for (let i = 0; i < fl; i++) { const x = (i + (j & 1) * .5 + .25 + (R() - .5) * .2) * fw, y = T(.24 + j * .075) + (R() - .5) * 14; leafS(p, x + 10, y + 5, 15, .6, '#a9864a'); leafS(p, x - 10, y + 6, 15, 2.5, '#a9864a'); flower(p, x, y, 10, 5, ['#b4603c', '#a8504a'][(i + j) & 1], '#e09a5c', '#f6dc9a', i); } }
};
