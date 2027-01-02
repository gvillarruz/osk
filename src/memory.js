// The game keeps a few small moments of the player's own: who was standing where, and just how they were holding their arms. Much later,
// in the dark, they come back, drawn in dust of light. Each one is a very small picture taken at the time, a hundred-odd dots across, and
// every dot of it remembers its colour and how far away it was. It is taken from three sides at once, with a closer look at each face, and
// for the next two seconds the game goes on watching how everybody moves, so that when it comes back it is not a statue.
import * as THREE from 'three';
import { U, GLSL } from './gfx.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { V, clamp, lerp, ease, rng } from './util.js';
const col = c => new THREE.Color(c);
const KEY = 'tansy-moments-1', SC = 4000, AREA = new WeakMap(), A = V(), B = V(), C = V(), P = V();
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode(...u8.subarray(i, i + 4096)); return btoa(s); }, un64 = s => {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const bytes = atob(s), data = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
  return data;
};
export const TINT = { tansy: '#ffb648', juniper: '#7fa2ff', osk: '#b6e07a', spider: '#c79bff', frog: '#8ff08a', hare: '#ffe2bd', flower: '#ff9cc4', newt: '#ff9a72', gran: '#ffd9e6' };
export function recall(g) { const o = {}; try { const r = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in r) if (r[k]?.p) o[k] = r[k]; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(KEY + ':')) { const m = JSON.parse(localStorage.getItem(k)); if (m?.d) o[k.slice(KEY.length + 1)] = m; } } } catch {} g.memo = o; }
const store = (g, name) => { if (g.review) return; const m = g.memo[name]; if (!m || m.tmp) return; try { localStorage.setItem(KEY + ':' + name, JSON.stringify(m)); } catch { try { localStorage.setItem(KEY + ':' + name, JSON.stringify({ ...m, mv: undefined, f: 0 })); } catch {} } };
// How much skin each triangle has, so that the dust falls evenly over somebody and does not all gather on her eyelashes
function weights(geo) { let w = AREA.get(geo); if (w) return w; const p = geo.attributes.position, ix = geo.index, n = Math.floor((ix ? ix.count : p.count) / 3), c = new Float32Array(n), hat = geo.attributes.aT, id = geo.attributes.aG; let s = 0; for (let i = 0; i < n; i++) { const j = i * 3; if (hat && hat.getX(j) < -.5 && id.getX(j) !== 9) { c[i] = s; continue; } const a = ix ? ix.getX(j) : j, b = ix ? ix.getX(j + 1) : j + 1, d = ix ? ix.getX(j + 2) : j + 2; A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b).sub(A); C.fromBufferAttribute(p, d).sub(A); s += B.cross(C).length() * .5; c[i] = s; } w = { c, s, n }; AREA.set(geo, w); return w; }
// parts: [thing, tint, { r: only what is this near to her, inst: which one of many }]
// The first one is slow, so it's done once behind the black at the start of a chapter, where nobody can feel it
let warmed = false; export function warm(g) { if (warmed) return; warmed = true; const J = g.juni.p.root, O = g.osk.root, v = [J.visible, O.visible], p = J.position.clone(); J.visible = O.visible = true; J.position.copy(g.pl.p.root.position); J.position.x += .8; O.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry.attributes.position) weights(m.geometry); }); keep(g, 'warm', [[g.pl.p.root, 'tansy'], [J, 'juniper']], { tmp: true }); delete g.memo.warm; J.position.copy(p); [J.visible, O.visible] = v; }
export function keep(g, name, parts, { s = 1, at, yaw, tmp, sec = 2.2 } = {}) {
  // Unused encounters need no GPU readback, motion tracking or save space.
  if (!tmp && (g.review || !['flower', 'osk', 'sit'].includes(name))) return;
  try {
    const o = (at || g.pl.pos).clone(), cam = g.gfx.cam, d = cam.getWorldDirection(V()), a = yaw ?? Math.atan2(d.x, d.z), pts = []; const list = []; let all = 0;
    for (const [q, , op = {}] of parts) { if (!q) continue; if (q.isInstancedMesh) { const m = new THREE.Matrix4(); q.getMatrixAt(op.inst || 0, m); m.premultiply(q.matrixWorld); const w = weights(q.geometry), z = m.getMaxScaleOnAxis(); list.push({ m: q, w, mx: m, inst: op.inst || 0, a: w.s * z * z * (op.k || 1), op }); all += list.at(-1).a; continue; } q.updateMatrixWorld(true); q.traverseVisible(m => { if (!m.isMesh || m.isInstancedMesh || m.material.side === THREE.BackSide || m.material.transparent || m.material.blending === THREE.AdditiveBlending || !m.geometry.attributes.position) return; const w = weights(m.geometry), z = m.matrixWorld.getMaxScaleOnAxis(), k = w.s * z * z * (op.k || 1); if (!(k > 0)) return; list.push({ m, w, a: k, op }); all += k; }); }
    if (!list.length) return; let guard = 0, R = 7.8 / s, far = 0; const ctl = []; for (const L of list) if (L.op.r) far = Math.max(far, L.op.r); if (far) R = Math.min(R, far);
    // How big is all this? A few hundred points here and there are enough to tell
    while (pts.length < 1200 && guard++ < 4000) {
      let r = Math.random() * all, L = list[0]; for (const q of list) { L = q; if ((r -= q.a) <= 0) break; } const { m, w } = L, ix = m.geometry.index, u = Math.random() * w.s; let lo = 0, hi = w.n - 1; while (lo < hi) { const k = lo + hi >> 1; if (w.c[k] < u) lo = k + 1; else hi = k; }
      const n = ix ? ix.getX(lo * 3) : lo * 3; (L.mx ? P.fromBufferAttribute(m.geometry.attributes.position, n) : m.getVertexPosition(n, P)).applyMatrix4(L.mx || m.matrixWorld).sub(o); if (P.length() > R) continue; pts.push(P.x, P.y, P.z); if (ctl.length < NC) ctl.push({ L, n }); }
    if (pts.length < 60) return; { let q = 0; for (let i = 0; i < pts.length; i += 3) q = Math.max(q, Math.hypot(pts[i], pts[i + 1], pts[i + 2])); R = Math.min(R, q * 1.06); }
    const an = yaw ?? (name === 'osk' ? a - .44 : a), faces = [g.pl, g.juni, g.gran].filter(w => w && parts.some(p => p[0] === w.p.root)).slice(0, 2).map(w => ({ c: w.p.J.head.getWorldPosition(V()).add(V(0, w.p.o.HR * w.p.s * .95, 0)), r: w.p.o.HR * w.p.s * 1.5 })), q = shoot(g, list, o, an, pts, R, s, !!far, faces); if (!q) return; g.memo[name] = { ...q, tmp }; store(g, name); watch(g, name, ctl, o, an, s, sec);
  } catch (e) { console.warn('moment', name, e); }
}
// Watching them for a moment longer: a few hundred places on their skin, ten times a second. Wherever they were going, they stay here
const NC = 340, STEP = .11;
function watch(g, name, ctl, o, a, s, sec) {
  const me = g.memo[name], ca = Math.cos(a), sa = Math.sin(a), m = ctl.length, N = Math.round(sec / STEP), out = [], M = new THREE.Matrix4(); if (m < 40) return; const see = () => { const q = new Float32Array(m * 3); let mx = 0, mz = 0; for (let i = 0; i < m; i++) { const { L, n } = ctl[i], G = L.m.geometry.attributes.position; if (L.mx) { L.m.getMatrixAt(L.inst, M); P.fromBufferAttribute(G, n).applyMatrix4(M.premultiply(L.m.matrixWorld)); } else L.m.getVertexPosition(n, P).applyMatrix4(L.m.matrixWorld); P.sub(o).multiplyScalar(s); q[i * 3] = P.x * ca - P.z * sa; q[i * 3 + 1] = P.y; q[i * 3 + 2] = P.x * sa + P.z * ca; mx += q[i * 3] / m; mz += q[i * 3 + 2] / m; } return { q, mx, mz }; };
  const r0 = see(), rest = r0.q; let t = 0, end = false; const fin = () => { if (end) return; end = true; g.off(f); if (out.length < 6 || g.memo[name] !== me) return; let top = .02; for (const d of out) for (const v of d) top = Math.max(top, Math.abs(v)); const mv = new Int8Array(out.length * m * 3); out.forEach((d, j) => { for (let i = 0; i < d.length; i++) mv[j * m * 3 + i] = Math.round(d[i] / top * 127); }); const cp = new Int16Array(rest.length); for (let i = 0; i < cp.length; i++) cp[i] = clamp(Math.round(rest[i] * SC), -32767, 32767); Object.assign(me, { f: out.length, m, ms: +(top / 127).toPrecision(5), cp: b64(new Uint8Array(cp.buffer)), mv: b64(new Uint8Array(mv.buffer)) }); store(g, name); };
  const f = g.each(dt => { if (end) return; t += dt; if (g.skipping) return fin(); if (t < STEP * (out.length + 1)) return; try { const c = see(), dx = c.mx - r0.mx, dz = c.mz - r0.mz, d = new Float32Array(m * 3), was = out.at(-1); let hop = 0; for (let i = 0; i < m; i++) { d[i * 3] = c.q[i * 3] - rest[i * 3] - dx; d[i * 3 + 1] = c.q[i * 3 + 1] - rest[i * 3 + 1]; d[i * 3 + 2] = c.q[i * 3 + 2] - rest[i * 3 + 2] - dz; for (let k = 0; k < 3; k++) hop = Math.max(hop, Math.abs(d[i * 3 + k] - (was ? was[i * 3 + k] : 0))); } if (hop > .62 || !Number.isFinite(hop)) return fin(); out.push(d); if (out.length >= N) fin(); } catch { fin(); } });
}
// Pictures: the front, large; round the two sides, smaller, for whatever the front cannot see; and each face again from closer to
let RT = null, RZ, ZQ, ZC; const LAY = 9, RA = 184, RB = 96, RF = 72, AW = RA + RB + RF, AH = 192;
function shoot(g, list, o, a, pts, R, s, soft, faces = []) {
  const r = g.gfx.r, sc = g.gfx.scene; if (!RT) { const op = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; RT = new THREE.WebGLRenderTarget(AW, AH, op); RT.depthTexture = new THREE.DepthTexture(AW, AH); RZ = new THREE.WebGLRenderTarget(AW, AH, op); ZC = new THREE.PerspectiveCamera(20, 1, 1, 100); ZC.layers.set(LAY); ZQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: RT.depthTexture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform highp sampler2D t;varying vec2 u;void main(){ highp float d=texture2D(t,u).r; if(d>=.9999999){ gl_FragColor=vec4(0.); return; } d*=255.; highp float a=floor(d); d=(d-a)*255.; highp float b=floor(d); d=(d-b)*255.; gl_FragColor=vec4(a/255.,b/255.,floor(d)/255.,1.); }' })); }
  const ca = Math.cos(a), sa = Math.sin(a), T = Math.tan(10 * Math.PI / 180), Z0 = V(0, 0, 0);
  const plan = (an, box, down, fc) => { const c = Math.cos(an), q = Math.sin(an); let C, h, Rr = R; if (fc) { C = fc.c.clone(); h = fc.r; Rr = fc.r * 1.3; } else { let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9; for (let i = 0; i < pts.length; i += 3) { const x = pts[i] * c - pts[i + 2] * q, y = pts[i + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; h = Math.max(x1 - x0, y1 - y0) / 2 * 1.07; C = V(o.x + mx * c, o.y + my, o.z - mx * q); } const D = h / T + Rr * .6, dir = V(q, down, c).normalize(), pos = C.clone().addScaledVector(dir, -D), n = Math.max(.3, D - Rr * 2.2), f = D + Rr * 2.2, M = new THREE.Matrix4().lookAt(pos, C, V(0, 1, 0)), X = V().setFromMatrixColumn(M, 0), Y = V().setFromMatrixColumn(M, 1), Z = V().setFromMatrixColumn(M, 2); return { box, pos, C, n, f, X, Y, Z, cell: 2 * T * D / box[2], face: !!fc }; };
  const VW = [plan(a, [0, 0, RA], -.10), plan(a + 1.95, [RA, 0, RB], -.16), plan(a - 1.95, [RA, RB, RB], -.16), ...faces.map((q, i) => plan(a, [RA + RB, i * RF, RF], -.02, q))]; void Z0;
  const lit = [], old = r.getRenderTarget(), bg = sc.background, fog = U.uFocus.value.w, au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate, cc = r.getClearColor(new THREE.Color()), caa = r.getClearAlpha(), dr = U.uFogDen.value, ac = r.autoClear; sc.traverse(q => { if (q.isLight) q.layers.enable(LAY); }); for (const L of list) { L.m.layers.enable(LAY); lit.push(L.m); }
  const c8 = new Uint8Array(AW * AH * 4), z8 = new Uint8Array(AW * AH * 4);
  try {
    sc.background = null; U.uFocus.value.w = 0; U.uFogDen.value = 0; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; RT.scissorTest = false; RT.viewport.set(0, 0, AW, AH); r.setRenderTarget(RT); r.setClearColor(0, 0); r.clear(); r.autoClear = false; RT.scissorTest = true;
    for (const v of VW) { const [x, y, z] = v.box; RT.viewport.set(x, y, z, z); RT.scissor.set(x, y, z, z); r.setRenderTarget(RT); ZC.position.copy(v.pos); ZC.near = v.n; ZC.far = v.f; ZC.up.set(0, 1, 0); ZC.lookAt(v.C); ZC.updateProjectionMatrix(); ZC.updateMatrixWorld(true); r.render(sc, ZC); }
    r.setRenderTarget(RZ); r.clear(); ZQ.render(r); r.readRenderTargetPixels(RT, 0, 0, AW, AH, c8); r.readRenderTargetPixels(RZ, 0, 0, AW, AH, z8);
  } finally { r.autoClear = ac; RT.scissorTest = false; RT.viewport.set(0, 0, AW, AH); r.setRenderTarget(old); sc.background = bg; U.uFocus.value.w = fog; U.uFogDen.value = dr; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; r.setClearColor(cc, caa); for (const m of lit) m.layers.disable(LAY); }
  const depth = (v, i, j) => { const k = ((v.box[1] + j) * AW + v.box[0] + i) * 4; if (!z8[k + 3]) return 0; const d = z8[k] / 255 + z8[k + 1] / 65025 + z8[k + 2] / 16581375; return v.n * v.f / (v.f - d * (v.f - v.n)); };
  // Can this other camera already see this very spot?
  const seen = (v, p, e) => { const q = B.copy(p).sub(v.pos), z = -q.dot(v.Z); if (z < v.n) return false; const i = Math.floor((q.dot(v.X) / (T * z) + 1) / 2 * v.box[2]), j = Math.floor((q.dot(v.Y) / (T * z) + 1) / 2 * v.box[2]); if (i < 1 || j < 1 || i >= v.box[2] - 1 || j >= v.box[2] - 1) return false; const w = depth(v, i, j); return w > 0 && Math.abs(w - z) < e; };
  const pos = [], col = [], sz = [], lum = [], hd = VW.slice(3), c0 = VW[0].cell;
  VW.forEach((v, vi) => { const [bx, by, n] = v.box; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = depth(v, i, j); if (!z) continue; const k = ((by + j) * AW + bx + i) * 4; P.copy(v.pos).addScaledVector(v.X, ((i + .5) / n * 2 - 1) * T * z).addScaledVector(v.Y, ((j + .5) / n * 2 - 1) * T * z).addScaledVector(v.Z, -z); if (v.face) { if (P.distanceTo(v.C) > v.cell * RF * .47) continue; } else { let dup = false; for (const h of hd) if (P.distanceTo(h.C) < h.cell * RF * .47 && seen(h, P, h.cell * 3)) { dup = true; break; } if (dup) continue; if (vi && (seen(VW[0], P, c0 * 3.2) || vi === 2 && seen(VW[1], P, v.cell * 2.2))) continue; }
    P.sub(o); const L = P.length() / R; if (L > 1 || soft && Math.random() < (L - .72) / .28) continue; P.multiplyScalar(s); pos.push(P.x * ca - P.z * sa, P.y, P.x * sa + P.z * ca); col.push(c8[k], c8[k + 1], c8[k + 2]); lum.push(Math.max(c8[k], c8[k + 1], c8[k + 2])); sz.push(clamp(Math.round(v.cell / c0 * 100), 1, 255)); } });
  const n = sz.length; if (n < 300) return null; lum.sort((x, y) => x - y); const ex = clamp(236 / Math.max(8, lum[lum.length * .9 | 0]), .7, 9), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); } const sp = lo.map((q, k) => Math.max(.01, hi[k] - q)), D = new DataView(new ArrayBuffer(n * 7)), e8 = q => clamp(q * ex / 255) ** (1 / 2.2);
  for (let i = 0; i < n; i++) { const q = [0, 1, 2].map(k => (pos[i * 3 + k] - lo[k]) / sp[k]); D.setUint32(i * 7, (Math.round(q[0] * 2047) << 21 | Math.round(q[1] * 2047) << 10 | Math.round(q[2] * 1023)) >>> 0); D.setUint16(i * 7 + 4, Math.round(e8(col[i * 3]) * 31) << 11 | Math.round(e8(col[i * 3 + 1]) * 63) << 5 | Math.round(e8(col[i * 3 + 2]) * 31)); D.setUint8(i * 7 + 6, sz[i]); }
  return { d: b64(new Uint8Array(D.buffer)), n, b: [...lo, ...sp].map(q => +q.toFixed(4)), c: +(c0 * s).toFixed(5) };
}
// Either kind of picture, unpacked: the small early ones from before they learned to move, and these
function* open(m) {
  const n = m.n, pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n).fill(1), put = (i, v) => { const g0 = (v[0] + v[1] + v[2]) / 3; for (let k = 0; k < 3; k++) cl[i * 3 + k] = Math.max(0, g0 + (v[k] - g0) * 1.25) + [.060, .052, .085][k]; };
  if (m.d) { const D = new DataView(un64(m.d).buffer), b = m.b; for (let i = 0; i < n; i++) { if (i % 512 === 0) yield; const w = D.getUint32(i * 7), c = D.getUint16(i * 7 + 4); pos[i * 3] = b[0] + (w >>> 21) / 2047 * b[3]; pos[i * 3 + 1] = b[1] + (w >>> 10 & 2047) / 2047 * b[4]; pos[i * 3 + 2] = b[2] + (w & 1023) / 1023 * b[5]; put(i, [(c >> 11) / 31, (c >> 5 & 63) / 63, (c & 31) / 31].map(q => q ** 2.2)); sz[i] = D.getUint8(i * 7 + 6) / 100; } }
  else { const q = new Int16Array(un64(m.p).buffer), c = un64(m.k); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = q[i * 3 + k] / SC; put(i, [0, 1, 2].map(k => (c[i * 3 + k] / 255) ** 2.2)); } }
  return { n, pos, cl, sz };
}
// Each firefly carries one real, moving point. The three views and face
// close-ups overlap heavily. Pick one point per patch from the watching
// side, retaining its real depth. A little variation breaks up the grid.
function* fireflies(data, bounds, random) {
  if (!bounds || data.n < 2400) return data;
  const [x, y, , width, height] = bounds, grid = 64, step = Math.max(width, height) / (grid - 1);
  const cells = new Int32Array(grid * grid).fill(-1);
  const depth = new Float32Array(cells.length).fill(Infinity);
  let n = 0;
  for (let i = 0; i < data.n; i++) {
    if (i % 1024 === 0) yield;
    const px = (data.pos[i * 3] - x) / step, py = (data.pos[i * 3 + 1] - y) / step;
    const row = Math.round(py), cell = Math.floor(px + .25 + .5 * (row % 2)) + grid * row;
    const z = data.pos[i * 3 + 2] + step * random() * .45;
    if (z < depth[cell]) {
      if (cells[cell] < 0) n++;
      depth[cell] = z;
      cells[cell] = i;
    }
  }
  const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n);
  let j = 0;
  for (const i of cells) if (i >= 0) {
    for (let k = 0; k < 3; k++) {
      pos[j * 3 + k] = data.pos[i * 3 + k];
      cl[j * 3 + k] = data.cl[i * 3 + k];
    }
    sz[j++] = .90 + random() * .20;
  }
  return { n, pos, cl, sz, step };
}

// Bind only the chosen lights to the nearest three motion samples.
export function* prepareMoment(m) {
  const random = rng(431 + m.n);
  const data = yield* fireflies(yield* open(m), m.b, random);
  if (!(m.f > 5)) return data;
  const { n, pos } = data;
  data.random = new Float32Array(n * 4);
  const cp = new Int16Array(un64(m.cp).buffer);
  const cx = Float32Array.from(cp, x => x / SC);
  const bi = data.bi = new Float32Array(n * 3), bw = data.bw = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (i % 192 === 0) yield;
    for (let k = 0; k < 4; k++) data.random[i * 4 + k] = random();
    let a = Infinity, b = Infinity, c = Infinity, ia = 0, ib = 0, ic = 0;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    for (let j = 0; j < m.m; j++) {
      const d = (cx[j * 3] - x) ** 2 + (cx[j * 3 + 1] - y) ** 2 + (cx[j * 3 + 2] - z) ** 2;
      if (d < a) { c = b; ic = ib; b = a; ib = ia; a = d; ia = j; }
      else if (d < b) { c = b; ic = ib; b = d; ib = j; }
      else if (d < c) { c = d; ic = j; }
    }
    const wa = 1 / (a + 2e-4), wb = 1 / (b + 2e-4), wc = 1 / (c + 2e-4), w = wa + wb + wc;
    bi.set([ia, ib, ic], i * 3);
    bw.set([wa / w, wb / w, wc / w], i * 3);
  }
  return data;
}

// A direct jump to the next scene has no opening frames to work with.
function complete(job) {
  let result;
  do { result = job.next(); } while (!result.done);
  return result.value;
}

// One of them, hanging in the air. yaw: the way whoever is looking at it faces
export class Moment {
  constructor(g, m, at, yaw = 0, size = 1, sec = 5, prepared = null) {
    this.g = g; this.k = 0; this.sec = sec; this.want = 0; this.t = 0;
    const { n, pos, cl, sz, bi, bw, random, step } = prepared?.data || complete(prepared?.job || prepareMoment(m));
    const r = random || Float32Array.from({ length: n * 4 }, () => Math.random());
    if (bi) {
      this.M = m.m;
      this.mv = new Int8Array(un64(m.mv).buffer);
      this.F = m.f;
      this.ms = m.ms;
      this.mt = new THREE.DataTexture(new Float32Array(m.m * 4), m.m, 1, THREE.RGBAFormat, THREE.FloatType);
      this.mt.minFilter = this.mt.magFilter = THREE.NearestFilter;
      this.mt.needsUpdate = true;
    }
    // Big things and small things all have to fit in the same bit of dark: stood on the ground, in the middle, and never larger than this
    { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); } const c = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; for (let i = 0; i < pos.length; i++) pos[i] -= c[i % 3]; this.lim = Math.min(2.55 / (hi[1] - lo[1]), 3.9 / (hi[0] - lo[0]), 4.2 / (hi[2] - lo[2])); size = Math.min(size, this.lim); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aC', new THREE.BufferAttribute(cl, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(r, 4)); geo.setAttribute('aS', new THREE.BufferAttribute(sz, 1)); if (bi) { geo.setAttribute('aN', new THREE.BufferAttribute(bi, 3)); geo.setAttribute('aW', new THREE.BufferAttribute(bw, 3)); } this.s0 = size; this.fade = null; this.dot = (step || m.c) * 2.35; this.u = { ...U, uK: { value: 0 }, uGo: { value: 0 }, uOp: { value: 1 }, uDot: { value: this.dot * size }, uH: { value: 1 }, uSp: { value: 1 / size }, tM: { value: this.mt || null } }; geo.computeBoundingBox(); this.u.uH.value = Math.max(.2, geo.boundingBox.max.y);
    const o = this.o = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: this.u, defines: bi ? { MOVES: 1 } : {}, transparent: true, depthWrite: false, blending: THREE.NormalBlending, vertexShader: GLSL + `uniform float uK,uGo,uPH,uDot,uH,uSp;attribute vec3 aC;attribute vec4 aR;attribute float aS;varying vec3 vC;varying float a;
      #ifdef MOVES
      uniform highp sampler2D tM; attribute vec3 aN,aW;
      #endif
      void main(){ float hy=clamp(position.y/uH,0.,1.);
      // A few bright scouts rise from the grass. Close behind them a
      // softer wave fills each contour, from the shoes up to the faces.
      float w=6.283*aR.z, scout=step(.89,aR.y);
      float mark=.235+.48*hy+.19*aR.x+.035*sin(6.*position.x/uH+hy*4.)-.105*scout;
      float flight=.085+scout*(.13+.065*aR.w);
      float k=clamp(1.+(uK-mark)/flight,0.,1.);
      float e=k*k*(3.-2.*k), go=clamp(uGo*1.5-aR.y*.5,0.,1.);
      vec3 p=position;
      #ifdef MOVES
      p+=aW.x*texelFetch(tM,ivec2(int(aN.x+.5),0),0).xyz+aW.y*texelFetch(tM,ivec2(int(aN.y+.5),0),0).xyz+aW.z*texelFetch(tM,ivec2(int(aN.z+.5),0),0).xyz;
      #else
      p.xz+=vec2(sin(uTime*1.1+hy*1.6),cos(uTime*.8+hy*1.2)*.6)*.030*hy*hy*uH; p.y+=sin(uTime*1.5)*.008*hy*uH;
      #endif
      vec3 drift=vec3(sin(uTime*1.15+w),cos(uTime*.89+17.*aR.y),sin(uTime*.95+15.*aR.w));
      vec3 start=vec3(cos(w)*(1.8+1.6*aR.x),.14+.55*aR.w,sin(w)*1.3)*uSp;
      start=mix(p+vec3(.18*cos(w),-.27,.12*sin(w))*uSp,start,scout);
      vec3 arc=vec3(sin(w+3.*e),.82+.26*cos(w),cos(w+2.*e));
      p=mix(start,p,e)+(arc*(.055+.48*scout)*sin(e*3.14159)+drift*(.006+.11*(1.-e)*scout))*uSp;
      p.y+=go*go*(1.6+aR.w*2.4); p.xz+=vec2(sin(w+go*3.),cos(w+go*2.))*go*(.5+aR.x);
      vec4 v=viewMatrix*modelMatrix*vec4(p,1.);
      // Hold on to a little of the captured colour in the afterglow.
      // The brighter fireflies pulse slowly, rather than flashing in sync.
      float pulse=.5+.5*sin(uTime*(1.5+.75*aR.x)+w);
      float flash=scout*(1.-smoothstep(.57,1.,e))*(.55+.45*pulse);
      float lum=dot(aC,vec3(.28,.57,.15));
      vec3 amber=vec3(1.,.59,.16);
      vec3 pigment=aC*.79+amber*(.07+.47*lum);
      vC=mix(pigment,amber*(.42+1.42*flash),1.-smoothstep(.57,1.,e));
      vC+=amber*scout*(.06+.31*pulse*pulse);
      a=smoothstep(0.,.08,uK)*smoothstep(0.,.34,k)*(.88+.12*pulse)*(1.-smoothstep(.14,.95,go));
      float size=uDot*aS*projectionMatrix[1][1]*uPH*.5/max(-v.z,.2);
      gl_PointSize=clamp(size,3.6,28.)*(1.+.64*flash);
      gl_Position=projectionMatrix*v; }`,
      fragmentShader: GLSL + `uniform float uOp;varying vec3 vC;varying float a;
      void main(){
        vec2 q=2.*gl_PointCoord-1.; float r2=dot(q,q);
        if(r2>1. || a<.01) discard;
        float core=1.-smoothstep(.021,.165,r2);
        float halo=.32*exp(-4.4*r2)*(1.-r2);
        gl_FragColor=vec4(safe3(vC*(.74+.44*core)),a*uOp*(core+(1.-core)*halo));
      }` })); o.position.copy(at); o.rotation.y = yaw; o.scale.setScalar(size); o.frustumCulled = false; o.renderOrder = 6; g.add(o); this.f = g.each(dt => this.update(dt));
    // Jumping straight to another scene can bypass the scripted release.
    const release = () => {
      geo.removeEventListener('dispose', release);
      o.material.dispose();
      this.mt?.dispose();
    };
    geo.addEventListener('dispose', release);
  }
  // Two seconds, there and back again, slowing at either end as if it were being held on to
  play(dt) {
    const { M, F, mv, ms, mt } = this, L = F - 1.001;
    this.t += dt / STEP / L * .80;
    const w = this.t % 2, u = w < 1 ? w : 2 - w;
    const q = lerp(u, u * u * (3 - 2 * u), .8) * L;
    const i = Math.min(F - 2, q | 0), f = q - i;
    const a = i * M * 3, b = a + M * 3, D = mt.image.data;
    // One point on a withdrawing hand can control part of the flower or
    // the other child's sleeve. Ease long displacements into a gentle sway
    // to preserve the contact where two figures share a silhouette.
    const cap = this.u.uH.value * .047;
    for (let j = 0; j < M; j++) {
      const m = j * 3;
      const x = lerp(mv[a + m], mv[b + m], f) * ms;
      const y = lerp(mv[a + m + 1], mv[b + m + 1], f) * ms;
      const z = lerp(mv[a + m + 2], mv[b + m + 2], f) * ms;
      const falloff = cap / Math.sqrt(cap * cap + x * x + y * y + z * z);
      D[j * 4] = x * falloff;
      D[j * 4 + 1] = y * falloff;
      D[j * 4 + 2] = z * falloff;
    }
    mt.needsUpdate = true;
  }
  // A seek completes assembly and dimming. Keep the gesture on its
  // current frame, including a capture that has just been decoded.
  settle() { this.update(0, true); }
  update(dt, settle = false) {
    this.o.visible = this.want > 0;
    if (!this.want) return;
    if (this.gone && this.g.skipping) return this.drop();
    if (this.mv) this.play(dt);
    this.u.uK.value = this.k = settle ? 1 : Math.min(1, this.k + dt / this.sec);
    if (this.fade != null && this.fade < 1) {
      this.fade = settle ? 1 : Math.min(1, this.fade + dt / 2.1);
      this.u.uOp.value = lerp(this.from, this.to, ease.io(this.fade));
    }
    if (this.gone) {
      this.release += dt;
      this.u.uGo.value = clamp(this.release / this.gone);
      if (this.release >= this.gone) this.drop();
    }
  }
  show() { this.want = 1; return this; }
  // Fall quiet in place when the audience turns to the next memory.
  dim(low = true) {
    this.from = this.u.uOp.value;
    this.to = low ? .4 : 1;
    this.fade = 0;
  }
  // The same clock handles the first release and the two delayed ones.
  // No pending callbacks survive a cut or a skip.
  go(sec = 2.6, delay = 0) {
    if (this.gone || this.dropped) return;
    if (this.g.skipping) return this.drop();
    this.gone = sec;
    this.release = -delay;
  }
  drop() {
    if (this.dropped) return;
    this.dropped = true;
    this.want = 0;
    this.g.off(this.f);
    this.o.removeFromParent();
    this.o.geometry.dispose();
  }
}
