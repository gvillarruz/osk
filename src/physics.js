// Analytic colliders (yawed boxes and upright cylinders) over a heightfield. Small, predictable and cheap.
import { V, clamp, hyp } from './util.js';
const CELL = 8, key = (i, j) => i * 73856093 ^ j * 19349663;
export class Physics {
  constructor(height) { this.height = height; this.grid = new Map(); this.dyn = new Set(); this.water = 0; }
  box(x, y, z, w, h, d, yaw = 0, o = {}) { return this.add({ t: 'b', x, y, z, hx: w / 2, hy: h / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), yaw, ...o }); }
  cyl(x, y0, z, r, h, o = {}) { return this.add({ t: 'c', x, z, r, y: y0 + h / 2, hy: h / 2, ...o }); }
  add(c) { c.on = true; const r = c.t === 'c' ? c.r : hyp(c.hx, c.hz); c.R = r; if (c.dyn) { this.dyn.add(c); return c; } c.cells = []; for (let i = Math.floor((c.x - r) / CELL); i <= Math.floor((c.x + r) / CELL); i++) for (let j = Math.floor((c.z - r) / CELL); j <= Math.floor((c.z + r) / CELL); j++) { const k = key(i, j); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c); c.cells.push(k); } return c; }
  // A pitched roof: steps small enough to walk up, following the same curve as the roof you see. w runs along the ridge
  roof(x, y, z, w, d, h, yaw = 0, over = .9, curve = 1.42) { const n = Math.ceil(h / .38), D = d / 2 + over; for (let i = 0; i < n; i++) { const t = i / n, v = 1 - Math.pow(t, 1 / curve); this.box(x, y + (t + .5 / n) * h - .1, z, w + over * 1.7, h / n + .2, Math.max(.35, 2 * D * v), yaw, { cam: t > .3 ? undefined : false }); } }
  remove(c) { c.on = false; this.dyn.delete(c); for (const k of c.cells || []) { const a = this.grid.get(k), i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } }
  *near(x, z, r = 1) { const seen = new Set(); for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const c of this.grid.get(key(i, j)) || []) if (c.on && !seen.has(c)) { seen.add(c); yield c; } for (const c of this.dyn) if (c.on && !(this.hide && this.hide(c)) && hyp(c.x - x, c.z - z) < c.R + r + 1) yield c; }
  // Signed horizontal distance and outward normal.
  sd(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    if (c.t === 'c') { const d = hyp(dx, dz) || 1e-4; return { d: d - c.r, nx: dx / d, nz: dz / d }; }
    const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c, qx = Math.abs(lx) - c.hx, qz = Math.abs(lz) - c.hz; let nx = 0, nz = 0, d;
    if (qx > 0 && qz > 0) { d = hyp(qx, qz); nx = qx / d * Math.sign(lx); nz = qz / d * Math.sign(lz); } else if (qx > qz) { d = qx; nx = Math.sign(lx) || 1; } else { d = qz; nz = Math.sign(lz) || 1; }
    return { d, nx: nx * c.c + nz * c.s, nz: -nx * c.s + nz * c.c };
  }
  // Where feet belong at a spot nobody gave a height for: the ground, or the deck, step or flat stone lying on it
  stand(x, z, up = 1.25) { const h = this.height(x, z); let top = h, hit = null; for (const c of this.near(x, z, 1)) { if (c.ghost || c.dyn || c.npc || c.osk || c.newt || c.soft || c.bounce || c.pad) continue; if (c.t === 'c' ? c.r < .3 : Math.min(c.hx, c.hz) < .22) continue; const t = c.y + c.hy; if (t > top && t <= h + up && this.sd(c, x, z).d < .1) { top = t; hit = c; } } return { y: top, c: hit }; }
  // The nearest open, level patch of ground with room for something R across
  clearing(x, z, R, reach = 14) { let b = null, bs = 1e9; for (let r = 0; r <= reach; r += 1) for (let i = 0, n = r ? Math.ceil(r * 2.4) + 4 : 1; i < n; i++) { const a = i / n * 6.2832, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, h = this.height(X, Z); let s = r * .12; for (let k = 0; k < 8; k++) s += Math.max(0, Math.abs(this.height(X + Math.cos(k * .785) * R, Z + Math.sin(k * .785) * R) - h) - R * .10) * 1.6; for (const c of this.near(X, Z, R)) { if (c.ghost || c.npc || c.osk || c.newt) continue; const d = this.sd(c, X, Z).d; if (d < R && c.y + c.hy > h + .06 && c.y - c.hy < h + 3) s += 2 + R - d; } if (s < bs) { bs = s; b = { x: X, z: Z, y: h, s }; } if (s < r * .12 + .05) return b; } return b; }
  // A slanting log: how far its top at this spot lies above or below its middle
  lean(c, x, z) { const dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.s, a = clamp(dx * c.s + dz * c.c, -c.hz, c.hz), q = Math.min(Math.abs(u), c.rr * .84); return a * c.sl - (c.rr - Math.sqrt(c.rr * c.rr - q * q)) * c.sk; }
  floor(x, y, z, step = .45, r = .12) { let top = this.height(x, z), hit = null; for (const c of this.near(x, z, 1)) { if (c.ghost) continue; const t = c.y + c.hy + (c.rr ? this.lean(c, x, z) : 0); if (t > top && t <= y + (c.rr && step > .4 ? .85 : step) && this.sd(c, x, z).d < r) { top = t; hit = c; } } return { y: top, c: hit }; }
  move(b, dt) {
    // b: {pos, vel, r, h, grounded}
    const p = b.pos, v = b.vel, n = Math.max(1, Math.ceil(v.length() * dt / .3)), h = dt / n; b.wall = null; b.landed = null; b.floorC = null;
    for (let i = 0; i < n; i++) {
      p.x += v.x * h; p.z += v.z * h;
      for (let k = 0; k < 2; k++) for (const c of this.near(p.x, p.z, b.r)) {
        if (c.ghost) continue; const ln = c.rr ? this.lean(c, p.x, p.z) : 0, top = c.y + c.hy + ln, bot = c.y - c.hy + ln; if (p.y + (b.grounded ? c.rr ? .85 : .45 : .22) >= top || p.y + b.h <= bot) continue;
        const s = this.sd(c, p.x, p.z), pen = b.r - s.d; if (pen > 0) { p.x += s.nx * pen; p.z += s.nz * pen; const vn = v.x * s.nx + v.z * s.nz; b.wall = { c, nx: s.nx, nz: s.nz, push: -vn }; if (vn < 0 && !c.soft) { v.x -= vn * s.nx; v.z -= vn * s.nz; } }
      }
      const was = p.y; p.y += v.y * h; const f = this.floor(p.x, Math.max(was, p.y), p.z, b.grounded ? .45 : .22, b.r * .6);
      if (v.y > 0) for (const c of this.near(p.x, p.z, b.r)) { if (c.ghost) continue; const bot = c.y - c.hy + (c.rr ? this.lean(c, p.x, p.z) : 0); if (was + b.h <= bot + .05 && p.y + b.h > bot && this.sd(c, p.x, p.z).d < b.r * .5) { p.y = bot - b.h; v.y = 0; } }
      const snap = b.grounded && v.y <= 0 ? .42 : 0;
      if (p.y <= f.y + snap && v.y <= 0.01) { if (!b.grounded) b.landed = { v: v.y, c: f.c }; p.y = f.y; if (v.y < 0) v.y = 0; b.grounded = true; b.floorC = f.c; } else if (p.y > f.y + .02) b.grounded = false;
      else if (p.y < f.y) p.y = f.y;
    }
  }
  slope(x, z) { const e = .8, dx = this.height(x + e, z) - this.height(x - e, z), dz = this.height(x, z + e) - this.height(x, z - e); return { x: -dx / (2 * e), z: -dz / (2 * e), m: hyp(dx, dz) / (2 * e) }; }
  // Distance the camera can sit from `a` in unit direction d before it hits something.
  // Keep the same sample positions on long sightlines, but query only
  // the cells along the ray. A framing check can stop at its cutoff.
  ray(a, d, max, pad = .3, until = max) {
    const n = Math.ceil(max / .3);
    const end = Math.min(n, Math.ceil((until + .35) / max * n));
    const list = [];
    for (let start = 0; start < end; start += 40) {
      const stop = Math.min(end, start + 40);
      const mid = (start + stop) / (2 * n) * max;
      const r = (stop - start) / (2 * n) * max;
      const y = a.y + d.y * mid;
      list.length = 0;
      for (const c of this.near(a.x + d.x * mid, a.z + d.z * mid, r + 1)) {
        if (c.cam !== false && !c.ghost && Math.abs(y - c.y) <= c.hy + pad * .6 + Math.abs(d.y) * r) list.push(c);
      }
      for (let i = start + 1; i <= stop; i++) {
        const t = i / n * max, x = a.x + d.x * t, y = a.y + d.y * t, z = a.z + d.z * t;
        if (y < this.height(x, z) + pad) return Math.max(.6, t - .35);
        for (const c of list) if (Math.abs(y - c.y) < c.hy + pad * .6 && this.sd(c, x, z).d < pad * .6) return Math.max(.6, t - .35);
      }
    }
    return max;
  }
}
