// Sky rays: gentle night-coloured gliders that live around the floating islands. Each has its own size, pace and temper, picks its
// own way through the sky, and only now and then drifts over to look at who is passing.
import * as THREE from 'three';
import { toon, mesh, ball, place, merge, paint, tube, glowSprite, U } from './gfx.js';
import { V, clamp, lerp, damp, smooth, hyp, TAU, angDiff, col } from './util.js';
const rnd = (a, b) => a + Math.random() * (b - a);
const NU = 48, NV = 16, SPAN = 1.8;
// Outline of the wing at a (0 = spine, 1 = tip): leading edge, trailing edge, half thickness
const lead = a => lerp(-.98, .46, Math.pow(a, 1.55)) + .16 * Math.exp(-Math.pow((a - .13) / .075, 2)) * -1 + .10 * Math.exp(-Math.pow(a / .07, 2)), trail = a => .84 - 1.72 * a + 1.44 * a * a - .10 * Math.sin(a * Math.PI * 5) * a * (1 - a), thick = a => .235 * Math.pow(1 - a, 1.9) + .035 * (1 - a) + .004 * smooth(1, .95, a);
// CPU counterpart of WAVE and VERT for contact points. The secondary
// ripple, lean and span contraction matter on a wing several metres long.
function wavePoint(out, x, y, z, w) {
  const a = Math.abs(x) / SPAN;
  const beat = Math.sin(w.x - a * 1.9 - z * .75) * w.y + w.z * .55 + Math.sign(x) * w.w * .30;
  const dy = beat * Math.pow(a, 1.7) * 1.15 + Math.sin(w.x * 1.9 - a * 7 - z * 3.2) * .030 * a * (.4 + w.y);
  return out.set(x * (1 - Math.abs(dy) * .30 * Math.abs(x) * .16), y + dy, z);
}
// Centre vertex of the closed left selvedge (u = -1, v = .5).
const tipZ = lerp(lead(1), trail(1), .5);
function bodyGeo() {
  const parts = []; for (const side of [1, -1]) { const P = [], A = [], ix = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU * 2 - 1, a = Math.abs(u), v = j / NV, vv = v * v * (3 - 2 * v) * .35 + v * .65, z0 = lead(a), z1 = trail(a), pr = Math.pow(Math.sin(Math.PI * Math.pow(v, .62)), .8), ridge = side > 0 ? 1 + .22 * Math.exp(-Math.pow(a / .06, 2)) * smooth(.1, .5, v) : .72; P.push(u * SPAN, side * thick(a) * pr * ridge + .05 * (1 - a), lerp(z0, z1, vv)); A.push(u, v, side > 0 ? 0 : 1); } for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; side > 0 ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); paint(g, '#ffffff'); parts.push([g, ix.flatMap(q => [A[q * 3], A[q * 3 + 1], A[q * 3 + 2]])]); }
  // Curled horn-fins at the mouth, quiet eyes set wide, little fins by the tail
  const X = []; for (const s of [-1, 1]) { X.push(tube([V(s * .20, .02, -1.00), V(s * .235, -.01, -1.22), V(s * .20, -.05, -1.40), V(s * .12, -.06, -1.45), V(s * .10, -.03, -1.37)], .055, '#8fb2f2', 16, 8, t => .55 + .75 * Math.sin(Math.min(1, t * 1.1 + .1) * Math.PI)));
    X.push(place(ball(.085, '#4a62b8', 16, 12), s * .315, .085, -.80, 0, 0, 0, .8, .9, 1.1), place(ball(.060, '#141433', 16, 12), s * .352, .090, -.815), place(ball(.020, '#ffffff', 8, 6), s * .392, .122, -.838), place(ball(.010, '#bfe4ff', 8, 6), s * .400, .078, -.800), place(ball(.074, '#6f8fe0', 16, 10), s * .338, .120, -.808, 0, 0, s * .5, .92, .62, 1.06));
    X.push(place(ball(.16, '#7f9ff0', 14, 8), s * .13, .03, .84, 0, s * .35, 0, .52, .13, 1.35)); }
  const x = merge(X), all = merge([...parts.map(p => p[0]), x]), k = new Float32Array(all.attributes.position.count * 3); let o = 0; for (const [g, A] of parts) { k.set(A, o * 3); o += A.length / 3; } for (; o < k.length / 3; o++) k[o * 3 + 2] = 2; all.setAttribute('aR', new THREE.BufferAttribute(k, 3)); return all;
}
// The beat runs out along the wing and back from the shoulder; the tips lag behind and curl. uW: phase, strength, lift, lean
const WAVE = 'uniform vec4 uW;float rayY(vec2 p){ float a=abs(p.x)/1.8,s=sign(p.x),q=pow(a,1.7); return (sin(uW.x-a*1.9-p.y*.75)*uW.y+uW.z*.55+s*uW.w*.30)*q*1.15+sin(uW.x*1.9-a*7.-p.y*3.2)*.030*a*(.4+uW.y); }';
const VERT = 'vR=aR; { vec2 q=transformed.xz; float y=rayY(q),k=abs(y)*.30; transformed.y+=y; transformed.x*=1.-k*abs(q.x)*.16; }';
const VN = '{ vec2 q=position.xz; float e=.02,b=rayY(q),fx=(rayY(q+vec2(e,0.))-b)/e,fz=(rayY(q+vec2(0.,e))-b)/e; objectNormal=normalize(vec3(objectNormal.x-objectNormal.y*fx,objectNormal.y,objectNormal.z-objectNormal.y*fz)); }';
const STAR = 'float rayStar(vec2 p,out float tw){ vec2 g=p*vec2(11.,7.),id=floor(g),f=fract(g)-.5; float h=h21(id+uSeed); f+=(vec2(h21(id+3.1),h21(id+7.7))-.5)*.62; tw=.55+.45*sin(uTime*(1.2+h*2.6)+h*40.); float r=.05+.10*h*h,l=length(f*vec2(1.,1.25)); return step(.52,h)*(smoothstep(r,r*.25,l)+.28*smoothstep(r*3.4,0.,l)); }';
const FRAG = `{ float u=vR.x,v=vR.y,a=abs(u); if(vR.z<.5){ vec3 c=mix(vec3(.075,.10,.36),uTint,smoothstep(.02,.95,a+.35*(v-.4))); c=mix(c,uTint*1.55+.08,smoothstep(.80,1.,v)*.62*smoothstep(0.,.2,a)); c=mix(c,vec3(.80,.90,1.),smoothstep(.10,.0,v)*.45);
  float m=smoothstep(.150,.130,length(vec2(a-.27,(v-.36)*.62)))*smoothstep(.115,.140,length(vec2(a-.315,(v-.30)*.62))); c=mix(c,vec3(1.,.95,.80),m*.95); float rb=abs(fract(a*13.-v*2.2)-.5); c*=.90+.20*smoothstep(.05,.35,rb)*smoothstep(.15,.5,v); float w=sin(v*34.+sin(a*15.+uSeed)*1.6-a*9.); c=mix(c,uTint*1.7,smoothstep(.72,.95,w)*smoothstep(.52,.9,v)*.38); c*=.88+.24*vn(vec2(u*7.,v*5.)+uSeed); diffuseColor.rgb=c; }
  else if(vR.z<1.5){ vec3 c=mix(vec3(1.,.95,.90),uTint*.9+.34,smoothstep(.22,.98,a)); c=mix(c,vec3(1.,.76,.80),smoothstep(.22,.0,length(vec2(a-.17,(v-.30)*.7)))*.40); for(int i=0;i<5;i++){ float k=float(i); vec2 q=vec2(a-.125-.006*k,(v-.36-k*.050)*.9); q.y-=q.x*.35; c=mix(c,vec3(.45,.42,.70),smoothstep(.0065,.003,abs(q.y))*smoothstep(.055,.035,abs(q.x))*.75); } float sm=abs(v-.165-.45*a*a*4.*.12+.018); c=mix(c,vec3(.35,.28,.52),smoothstep(.0085,.004,sm)*smoothstep(.115,.10,a)*.85); float w=sin(a*46.+v*5.); c=mix(c,uTint+.2,smoothstep(.6,.95,w)*smoothstep(.55,.95,a)*.35); diffuseColor.rgb=c; } }`;
const POST = '{ float a=abs(vR.x); if(vR.z<.5){ float tw,s=rayStar(vR.xy,tw)*smoothstep(.99,.86,vR.y)*smoothstep(.03,.12,vR.y); outgoingLight+=s*tw*vec3(1.05,1.25,1.6)*uGlow; outgoingLight+=uTint*(smoothstep(.55,1.,a)*.22+smoothstep(.86,1.,vR.y)*.30)*uGlow; } else if(vR.z<1.5) outgoingLight+=diffuseColor.rgb*vec3(.16,.16,.24)*uGlow; else outgoingLight+=diffuseColor.rgb*vec3(.34,.36,.42)*smoothstep(.02,.3,diffuseColor.b); }';
let GEO; const TINTS = ['#3f7fe0', '#7a5fe0', '#2fa7c8', '#c066c8', '#4a68e8', '#3cb59a'];

// A ribbon of points that is towed through the air
class Tail {
  constructor(g, n, len, w, c0, c1, tip) { this.n = n; this.L = len / n; this.w = w; this.tip = tip; this.P = Array.from({ length: n + 1 }, () => V()); this.on = false; const G = this.geo = new THREE.BufferGeometry(), N = (n + 1) * 4, C = [], ix = [], a = col(c0), b = col(c1), c = new THREE.Color(); for (let i = 0; i <= n; i++) for (let k = 0; k < 4; k++) { c.copy(a).lerp(b, smooth(.1, 1, i / n)); C.push(c.r, c.g, c.b); } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const e = i * 4 + k, f = i * 4 + (k + 1) % 4; ix.push(e, f, e + 4, f, f + 4, e + 4); } this.p = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.q = new THREE.BufferAttribute(new Float32Array(N * 3), 3); G.setAttribute('position', this.p); G.setAttribute('normal', this.q); G.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(ix); this.m = mesh(G, toon({ key: 'raytail', vc: true, side: THREE.DoubleSide, rim: .8, post: 'outgoingLight+=diffuseColor.rgb*vec3(.20,.24,.34);' }), false, false); this.m.frustumCulled = false; g.add(this.m); }
  update(dt, a, back, right, up, t, ph) {
    const { P, n, L } = this, d = V(), T = V(); if (!this.on || P[0].distanceToSquared(a) > 900) { P.forEach((p, i) => p.copy(a).addScaledVector(back, i * L)); this.on = true; } P[0].copy(a);
    for (let i = 1; i <= n; i++) { const u = i / n, s = Math.sin(t * 1.7 + ph - i * .42) * L * .16 * u, h = Math.cos(t * 1.2 + ph * 1.7 - i * .34) * L * .12 * u; d.copy(P[i]).addScaledVector(right, s).addScaledVector(up, h - .5 * dt * u); if (i < 4) d.lerp(T.copy(P[i - 1]).addScaledVector(back, L), .5 - i * .12); d.sub(P[i - 1]); const l = d.length(); if (l > 1e-5) P[i].copy(P[i - 1]).addScaledVector(d, L / l); }
    const A = this.p.array, B = this.q.array, D = V(), S = V(), W = V(); for (let i = 0; i <= n; i++) { const u = i / n; D.copy(P[Math.min(n, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); S.crossVectors(D, up); if (S.lengthSq() < 1e-4) S.copy(right); S.normalize(); W.crossVectors(S, D).normalize(); const w = this.w * (lerp(1, .22, smooth(0, .75, u)) + (this.tip ? this.tip * Math.exp(-Math.pow((u - .93) / .045, 2)) : 0)) * (i === n ? .05 : 1), h = this.w * lerp(.7, .10, u); [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, y], k) => { const o = (i * 4 + k) * 3, p = P[i]; A[o] = p.x + S.x * x * w + W.x * y * h; A[o + 1] = p.y + S.y * x * w + W.y * y * h; A[o + 2] = p.z + S.z * x * w + W.z * y * h; B[o] = S.x * x * .5 + W.x * (y || .8); B[o + 1] = S.y * x * .5 + W.y * (y || .8); B[o + 2] = S.z * x * .5 + W.z * (y || .8); }); } this.p.needsUpdate = this.q.needsUpdate = true;
  }
}

class Ray {
  constructor(flock, i, s) {
    const g = flock.g; this.f = flock; this.i = i; this.s = s; const tint = col(TINTS[i % TINTS.length]); this.u = { uW: { value: new THREE.Vector4(i * 2, .2, 0, 0) }, uTint: { value: tint }, uSeed: { value: i * 7.3 + 1 }, uGlow: { value: 1 } };
    this.body = mesh(GEO ||= bodyGeo(), toon({ key: 'ray2', vc: true, side: THREE.DoubleSide, rim: 1.0, uniforms: { ...this.u, uTime: U.uTime }, vhead: 'attribute vec3 aR;varying vec3 vR;' + WAVE, vnormal: VN, vert: VERT, fhead: 'varying vec3 vR;uniform vec3 uTint;uniform float uSeed,uGlow;' + STAR, frag: FRAG, post: POST }), true, false); this.root = new THREE.Group(); this.root.add(this.body); this.root.scale.setScalar(s); this.root.rotation.order = 'YXZ'; this.body.frustumCulled = false; g.add(this.root); this.tails = [new Tail(g, 30, 4.6 * s, .062 * s, '#8fa9f0', '#ffe9b8', 2.1), new Tail(g, 18, 2.1 * s, .026 * s, '#9fc0ff', '#f0d0ff', 0), new Tail(g, 18, 2.1 * s, .026 * s, '#9fc0ff', '#f0d0ff', 0)]; this.tipS = glowSprite('#ffe6a8', 1.1 * s, .55); g.add(this.tipS);
    // Temper: big ones are slow and steady, small ones quick and curious
    const k = clamp((s - 2) / 5); this.cruise = lerp(10.5, 7, k) * rnd(.9, 1.1); this.agile = lerp(1.05, .42, k); this.beat = lerp(2.5, 1.15, k); this.nosy = lerp(1.2, .55, k) * rnd(.8, 1.2); this.pos = V(); this.yaw = rnd(0, TAU); this.pitch = 0; this.bank = 0; this.yr = 0; this.v = this.cruise; this.ph = rnd(0, 9); this.amp = .3; this.tgt = V(); this.mode = 'roam'; this.t = rnd(2, 9); this.cool = rnd(3, 16) / this.nosy; this.trick = null; this.lift = 0; this.surge = 0; this.beatT = 0;
  }
  // Somewhere else to be: a wide stretch of sky round one of the islands, high or low
  wander() { const L = this.f.isles, I = L[Math.random() * L.length | 0], a = rnd(0, TAU), r = I.r + rnd(16, 52); this.tgt.set(I.pos.x + Math.cos(a) * r, I.y + rnd(-9, 26), I.pos.z + Math.sin(a) * r); this.t = rnd(9, 18); }
  start(mode) {
    this.mode = mode; const o = this.f.who(); if (mode === 'roam') this.wander(); else if (mode === 'visit') { this.t = rnd(6, 11); this.side = Math.random() < .5 ? -1 : 1; this.off = V(rnd(9, 15), rnd(-3, 6), rnd(-4, 12)); this.sw = rnd(.35, .6); this.wd = rnd(3, 6); this.met = false; }
    else if (mode === 'peel') { this.t = rnd(3.5, 5); const d = V(this.pos.x - o.pos.x, 0, this.pos.z - o.pos.z).normalize(); this.tgt.copy(this.pos).addScaledVector(d, 70).add(V(rnd(-20, 20), rnd(-18, 24), rnd(-20, 20))); if (Math.random() < .75) this.play('roll', Math.sign(angDiff(this.yaw, Math.atan2(-d.x, -d.z))) || 1); }
    else if (mode === 'chase') { this.t = rnd(8, 14); const L = this.f.rays.filter(r => r !== this && r.mode !== 'chase'); this.pal = L[Math.random() * L.length | 0]; if (!this.pal) this.start('roam'); }
    else if (mode === 'loop') { this.t = 4; this.play('loop', 1); } else if (mode === 'bask') { this.t = rnd(9, 15); this.ca = Math.random() < .5 ? -1 : 1; }
  }
  play(k, s) { if (!this.trick) this.trick = { k, s, t: 0, d: (k === 'loop' ? 3.4 : 2.2) * lerp(.85, 1.35, clamp((this.s - 2) / 5)) }; }
  update(dt) {
    const f = this.f, o = f.who(), p = this.pos, want = V(), P = V(); let top = this.cruise; this.t -= dt; this.cool -= dt; const far = p.distanceTo(o.pos);
    if (this.mode === 'visit') { // comes alongside in its own time, weaving nearer and further, never on the same line for long
      const T = f.g.t, back = o.v.lengthSq() > 9 ? o.v.clone().setY(0).normalize() : fwdOf(this.yaw), rt = V(-back.z, 0, back.x), w = Math.sin(T * this.sw + this.i * 2.1) * this.wd, w2 = Math.sin(T * this.sw * .63 + this.i) * this.wd; P.copy(o.pos).addScaledVector(rt, this.side * (this.off.x + w)).addScaledVector(back, this.off.z + w2 * 1.6 + (f.guide ? 7 : 0)); P.y += this.off.y + Math.sin(T * this.sw * .8 + this.i * 3) * 3.4; if (f.guide && far < 60) P.addScaledVector(V(f.guide.x - o.pos.x, (f.guide.y - o.pos.y) * .4, f.guide.z - o.pos.z).normalize(), 9); const d = P.distanceTo(p); top = Math.min(31, Math.max(this.cruise, o.v.length() * .92 + clamp((d - 5) * .42, -5, 13))); if (!this.met) { this.t += dt; if (far < 24) { this.met = true; f.call(this); } else if (far > 170) this.start('roam'); } if (this.t < 0) { this.cool = rnd(18, 40) / this.nosy; this.start('peel'); } }
    else if (this.mode === 'chase' && this.pal) { const q = this.pal, a = f.g.t * 1.1 + this.i * 2; const b = fwdOf(q.yaw); P.copy(q.pos).addScaledVector(b, -4 * q.s * .5).add(V(-b.z * Math.cos(a) * 6, Math.sin(a) * 5, b.x * Math.cos(a) * 6)); top = clamp(q.v + (P.distanceTo(p) - 7) * .35, this.cruise * .8, this.cruise * 1.9); if (this.t < 0) this.start(Math.random() < .5 ? 'loop' : 'roam'); }
    else if (this.mode === 'bask') { const a = this.yaw + this.ca * .55; P.copy(p).addScaledVector(fwdOf(a), 20); P.y += 2.2; top = this.cruise * .72; if (this.t < 0) this.start('roam'); }
    else { P.copy(this.tgt); if (this.mode === 'peel') top = this.cruise * 1.7; if (this.t < 0 || P.distanceTo(p) < 14) { const r = Math.random(); this.start(this.cool < 0 && far < 150 && f.rays.filter(q => q.mode === 'visit').length < 2 ? 'visit' : r < .24 ? 'chase' : r < .40 ? 'loop' : r < .62 ? 'bask' : 'roam'); if (this.mode === 'loop') this.wander(); } }
    want.copy(P).sub(p); const dist = want.length() || 1; want.divideScalar(dist);
    // Keep clear of the islands, of each other and of whoever is flying
    const shy = (x, y, z, r, k) => { const dx = p.x - x, dy = p.y - y, dz = p.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; if (d < r) { const w = (1 - d / r) * k / d; want.x += dx * w; want.y += dy * w * .8; want.z += dz * w; } }; for (const I of f.isles) { const R = I.r + 5 + this.s * 2, y = clamp(p.y, I.y - I.r * 1.5, I.y + 9); shy(I.pos.x, y, I.pos.z, R + 13, 4.6); const h = hyp(p.x - I.pos.x, p.z - I.pos.z); if (h < R && p.y > y - 1 && p.y < I.y + 12 + this.s) want.y += 1.2; if (h < I.r + this.s * 1.6 && p.y > I.y - I.r * 1.5 * (1 - h / (I.r + this.s * 1.6)) && p.y < I.y + 5) { const n = Math.max(h, .1); p.x += (p.x - I.pos.x) / n * dt * 12; p.z += (p.z - I.pos.z) / n * dt * 12; } }
    for (const r of f.rays) if (r !== this) shy(r.pos.x, r.pos.y, r.pos.z, (this.s + r.s) * 2.3 + 2, 2.2); shy(o.pos.x, o.pos.y + 1, o.pos.z, 6.5 + this.s * 1.9, 5); if (p.y < f.floor + 8) want.y += (f.floor + 8 - p.y) * .2; want.normalize();
    const ty = Math.atan2(-want.x, -want.z), dy = angDiff(this.yaw, ty), haste = this.mode === 'visit' ? 1.5 : this.mode === 'peel' ? 1.35 : 1; this.yr = damp(this.yr, clamp(dy * 1.2, -1, 1) * this.agile * haste, 1.9, dt); this.yaw += this.yr * dt; const tp = clamp(Math.asin(clamp(want.y, -1, 1)), -.62, .55); this.pitch = damp(this.pitch, tp, .95 * haste, dt);
    // Beat when climbing or hurrying, otherwise long glides with a lazy beat or two between
    const work = clamp((top - this.v) * .16 + Math.max(0, this.pitch) * 1.5 + Math.abs(this.yr) * .22); if ((this.beatT -= dt) < 0) { this.surge = this.surge ? 0 : 1; this.beatT = this.surge ? rnd(1.6, 3.6) / this.beat * 1.6 : rnd(1.8, 5); } const a = clamp(Math.max(work, this.surge * .55), 0, 1); this.amp = damp(this.amp, .05 + a * .50, 1.7, dt); this.ph += dt * this.beat * (1.15 + a * 1.9); this.lift = damp(this.lift, .30 * (1 - a) - .1 + Math.max(0, -this.pitch) * .35, 1.5, dt); this.v = damp(this.v, top * (1 - this.pitch * .30), .8 * haste, dt);
    const fw = fwdOf(this.yaw).multiplyScalar(Math.cos(this.pitch)); fw.y = Math.sin(this.pitch); let roll = 0, flip = 0; const tr = this.trick; if (tr) { tr.t += dt / tr.d; const u = clamp(tr.t), e = u * u * (3 - 2 * u); if (tr.k === 'roll') { roll = e * TAU * tr.s; this.amp = damp(this.amp, .1, 6, dt); } else { flip = e * TAU; const R = this.v * tr.d / TAU; const q = V(); q.copy(fwdOf(this.yaw)).multiplyScalar(Math.cos(flip) - 1); q.y = Math.sin(flip); p.addScaledVector(q, this.v * dt * (R > 0 ? 1 : 1)); } if (tr.t >= 1) this.trick = null; } p.addScaledVector(fw, this.v * dt);
    this.bank = damp(this.bank, clamp(this.yr / this.agile, -1.2, 1.2) * .85, 2.4, dt); this.draw(dt, fw, roll, flip, clamp(-this.yr / this.agile, -1, 1) * .5, this.mode === 'visit' && this.met ? 1.5 : 1, far < 60);
  }
  // Put it where it is
  draw(dt, fw, roll = 0, flip = 0, lean = 0, glow = 1, dust = true, byTip = false) {
    const f = this.f, p = this.pos, bob = -Math.sin(this.ph - .6) * this.amp * .22 * this.s; this.root.position.set(p.x, p.y + bob, p.z); this.root.rotation.set(this.pitch * .9 + flip + Math.cos(this.ph - .4) * this.amp * .10, this.yaw, this.bank + roll); this.u.uW.value.set(this.ph, this.amp, this.lift, lean); this.u.uGlow.value = damp(this.u.uGlow.value, glow, 1.2, dt);
    // The visit is scripted at the wingtip. Resolve its centre from this
    // frame's pose before drawing the body, towed tails or cloud wake.
    if (byTip) {
      const offset = wavePoint(this.offset ||= V(), -SPAN, 0, tipZ, this.u.uW.value)
        .multiplyScalar(this.s).applyQuaternion(this.root.quaternion);
      this.root.position.copy(p).sub(offset);
      p.copy(this.root.position);
      p.y -= bob;
    }
    this.root.updateMatrixWorld(true); const M = this.root.matrixWorld, bk = V(0, 0, 1).transformDirection(M), rg = V(1, 0, 0).transformDirection(M), up = V(0, 1, 0).transformDirection(M); [[0, .84], [-.17, 1.0], [.17, 1.0]].forEach(([x, z], k) => this.tails[k].update(dt, V(x, .05, z).applyMatrix4(M), bk, rg, up, f.g.t * (1 + this.agile * .5), this.i * 1.9 + k * 2.1)); this.tipS.position.copy(this.tails[0].P[27]); if (dust && Math.random() < dt * 5) { const s = Math.random() < .5 ? -1 : 1; f.g.fx.add(V(s * 1.7, rnd(0, .1), .45).applyMatrix4(M), fw.clone().multiplyScalar(this.v * .15), 1.6, .10, [.7, 1.0, 1.6], .15, 1.2); }
  }
  // Led through the air by somebody else: where it is, which way it is pointing, how it leans, and where it is in its beat
  lead(dt, q, byTip = false) { this.pos.copy(q.p); this.yaw = q.yaw; this.pitch = q.pitch; this.bank = q.bank; this.ph = q.ph; this.amp = q.amp; this.lift = q.lift; this.v = q.v; const fw = fwdOf(q.yaw).multiplyScalar(Math.cos(q.pitch)); fw.y = Math.sin(q.pitch); this.draw(dt, fw, q.roll || 0, 0, clamp(-q.bank, -1, 1) * .5, q.glow || 1, q.dust !== false, byTip); }
  // A spot on its underside, wherever the wing happens to be just now
  under(x, z, out = V()) { const a = Math.abs(x) / SPAN, v = clamp((z - lead(a)) / (trail(a) - lead(a))), w = this.u.uW.value, pr = Math.pow(Math.sin(Math.PI * Math.pow(v, .62)), .8); return wavePoint(out, x, -thick(a) * pr * .72 + .05 * (1 - a), z, w).applyMatrix4(this.root.matrixWorld); }
}
const fwdOf = y => V(-Math.sin(y), 0, -Math.cos(y));
export class RayFlock {
  constructor(g, sizes = [2.1, 2.6, 3.3, 4.6, 6.4, 2.3, 3.9]) { this.g = g; g.flock = this; this.isles = g.b.isles; this.floor = this.isles[0].y - 34; this.guide = null; this.o = { pos: V(), v: V() }; this.rays = []; sizes.forEach((s, i) => { const r = new Ray(this, i, s), I = this.isles[i % 3], a = i * 2.4 + .7; r.pos.set(I.pos.x + Math.cos(a) * (I.r + 26 + i * 4), I.y + 4 + i * 3, I.pos.z + Math.sin(a) * (I.r + 26 + i * 4)); r.wander(); this.rays.push(r); }); this.callT = 0; g.each(dt => this.update(dt)); }
  who() { return this.o; }
  // A long, sleepy whale-note as one comes near
  call(r) { if (this.callT > 0) return; this.callT = 6; const p = this.o.pos, c = this.g.cam.yaw; this.g.audio.s('ray', { f: lerp(1.5, .7, clamp((r.s - 2) / 5)), pan: clamp(((r.pos.x - p.x) * Math.cos(c) - (r.pos.z - p.z) * Math.sin(c)) / 20, -.8, .8) }); }
  show(r, v) { r.root.visible = r.tipS.visible = v; for (const t of r.tails) { t.m.visible = v; if (!v) t.on = false; } }
  update(dt) { if (this.led) return; const g = this.g, ride = g.pl.mode === 'fly'; this.callT -= dt; this.o.pos.copy(ride ? g.oskA.pos : g.pl.pos); if (!ride) this.o.pos.y += 12; if (ride) this.o.v.copy(fwdOf(g.oskA.yaw)).multiplyScalar(g.pl.fly.speed); else this.o.v.set(0, 0, 0); const near = this.isles.some(I => hyp(I.pos.x - this.o.pos.x, I.pos.z - this.o.pos.z) < 420) && this.o.pos.y > this.isles[0].y - 90 && !this.off; for (const r of this.rays) { const on = near && !r.away; this.show(r, on); if (on) r.update(dt); } }
}
