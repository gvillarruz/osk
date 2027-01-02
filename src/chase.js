// The chase after the First Moth, from the first beat of its wings to the moment she very nearly has the light in her hand.
// Six parts, and each of them asks for one thing: roll; dodge; throw; dive, and weave between the waterspouts; roll and dodge by turns; and at the very end, reach.
// Nobody is fighting anybody. It is running away as fast as it can, and bits of it are coming off.
import * as THREE from 'three';
import { U, GLSL } from './gfx.js';
import { V, clamp, lerp, smooth, hyp, ease, damp, dampAng, rng } from './util.js';
import { fwd } from './player.js';
import { Gusts, Brambles } from './firstmoth.js';

// Out over the sea, inland across the whole valley, back to the edge of the clouds, down through them, in and out along the water, up again, and home by the long way
const R0 = [[150, 128, -372], [212, 124, -404], [256, 118, -470], [240, 122, -545], [172, 130, -592], [92, 134, -596], [10, 130, -572], [-66, 126, -530], [-122, 120, -462], [-136, 114, -388], [-150, 112, -310], [-184, 112, -228], [-192, 112, -144], [-144, 114, -72], [-58, 116, -42], [32, 114, -66], [100, 112, -128], [148, 110, -204], [198, 111, -284], [240, 112, -358], [264, 106, -428],
  [262, 92, -492], [240, 54, -548], [204, 24, -592], [152, 17, -618], [104, 16, -588], [70, 16, -532], [18, 16, -516], [-20, 16, -560], [-58, 17, -600], [-102, 19, -574], [-130, 34, -518], [-142, 66, -464], [-138, 100, -412], [-106, 121, -368], [-52, 126, -380], [4, 124, -392], [58, 121, -372], [106, 117, -326], [148, 112, -282], [142, 107, -236], [86, 103, -208], [24, 100, -194], [-38, 98, -186], [-102, 98, -184], [-166, 98, -192]];
export const ROAD = R0.map(p => V(...p)), PART = { dodge: 6, light: 13, dive: 20, sea: 23, climb: 30, both: 34, slip: 43 };

// A moment held for a moment: time slows right down and picks up again
const hush = (g, v, d) => { let t = 0; const u = g.each(dt => { t += dt / Math.max(.15, g.slo ?? 1); g.slo = t < d ? v : lerp(v, 1, smooth(d, d + .28, t)); if (t > d + .28 || g.cut) { g.slo = null; g.off(u); } }); };

// Scales ------------------------------------------------------------------------------------------------------------------------------
// They come loose from the edge of its wings, as long as Osk's leg and as sharp as slate. Each hangs there a moment, turning. Then it has made up its mind, and a pale line shows the way it means to go
let SG; const scaleGeo = () => { if (SG) return SG; const s = new THREE.Shape(), e = []; s.moveTo(0, -3.1); s.bezierCurveTo(.9, -2.4, 1.75, -.6, 1.72, .9); for (const [x, y] of [[1.42, 1.9], [1.16, 1.55], [.86, 2.5], [.52, 2.1], [.10, 3.0], [-.34, 2.2], [-.72, 2.6], [-1.02, 1.7], [-1.44, 1.95]]) s.lineTo(x, y); s.lineTo(-1.72, .9); s.bezierCurveTo(-1.75, -.6, -.9, -2.4, 0, -3.1); void e;
  const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .34 * (p.getX(i) ** 2) * .5 - .05 * p.getY(i) ** 2); return SG = g; };
export class Scales {
  constructor(g, FM, { onClear, onHit } = {}) {
    this.g = g; this.FM = FM; this.onClear = onClear; this.onHit = onHit; this.o = []; this.taught = false; this.yr = 0;
    const mk = (fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, k: { value: 1 }, h: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 P;varying vec2 q;void main(){ P=position; q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLSL + 'uniform float k,h;varying vec3 P;varying vec2 q;void main(){' + fs + '}', ...o });
    this.pool = Array.from({ length: 6 }, () => { const q = new THREE.Group(), a = new THREE.Mesh(scaleGeo(), mk('float r=abs(fract((atan(P.x,P.y+4.4))*13.)-.5)*2.,n=fb(P.xy*1.3); vec3 c=mix(vec3(.004,.003,.012),vec3(.045,.035,.11),smoothstep(.6,1.,r)*.8+n*.2); float e=smoothstep(1.1,1.75,abs(P.x)+max(0.,P.y-.9)*.55); c+=vec3(.50,.40,1.15)*e*(.6+.7*h); c+=vec3(1.9,.62,.16)*smoothstep(.56,.74,n)*.5; gl_FragColor=vec4(safe3(c),k);', { depthWrite: true })), b = new THREE.Mesh(scaleGeo(), mk('gl_FragColor=vec4(vec3(.72,.62,1.35)*(.7+.9*h),.75*k);')); b.scale.set(1.16, 1.11, 1); b.position.z = -.06; a.renderOrder = 6; b.renderOrder = 5; q.add(b, a); q.visible = false; q.traverse(x => { x.frustumCulled = false; }); g.add(q);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mk('float w=1.-abs(q.x*2.-1.),d=fract(q.y*9.-uTime*3.4); float a=(pow(w,3.)*.75+.25*w*smoothstep(.35,.0,abs(d-.5)))*smoothstep(0.,.06,q.y)*smoothstep(1.,.78,q.y); gl_FragColor=vec4(vec3(.80,.66,1.7)*(1.+h),a*k*.85);', { blending: THREE.AdditiveBlending })); l.matrixAutoUpdate = false; l.visible = false; l.frustumCulled = false; l.renderOrder = 7; g.add(l); return { q, a: a.material.uniforms, b: b.material.uniforms, l, lu: l.material.uniforms }; });
    g.each(dt => this.update(dt));
  }
  // sides: which wing each one comes off, one after another
  wave(sides, { every = .95, T = 1.0 } = {}) { sides.forEach((s, i) => { const u = this.pool.find(p => !p.busy); if (!u) return; u.busy = true; this.o.push({ u, s, t: -i * every, T, st: 0, p: V(), B: V(), v: V(), r: V(), sp: Math.random() * 6, sw: 3 + Math.random() * 2 }); }); }
  get busy() { return this.o.length > 0; }
  clear() { for (const q of this.o) { q.u.q.visible = q.u.l.visible = false; q.u.busy = false; } this.o.length = 0; }
  dodged() { for (const q of this.o) if (q.st === 1) q.dg = true; }
  update(dt) {
    const g = this.g, o = g.oskA, pl = g.pl, live = pl.mode === 'fly' && !g.cut, M = this.FM.root, me = V(o.pos.x, o.pos.y + 1.6, o.pos.z); { const y = o.yaw, d = Math.atan2(Math.sin(y - (this.y0 ?? y)), Math.cos(y - (this.y0 ?? y))) / Math.max(dt, .004); this.y0 = y; this.yr = damp(this.yr, clamp(d, -1, 1), 6, dt); }
    if (!live) { if (g.cut) this.clear(); return; } let cue = 0;
    this.o = this.o.filter(q => {
      q.t += dt; const U0 = q.u, G = U0.q; if (q.t < 0) return true; const HANG = .72;
      if (q.st === 0) { // coming loose, and hanging beside the wing
        const k = smooth(0, HANG, q.t), F = fwd(M.rotation.y), R = V(-F.z, 0, F.x); q.p.copy(M.position).addScaledVector(R, q.s * lerp(9, 15, k)).addScaledVector(F, lerp(1, -7, k)).add(V(0, lerp(1, 5.5, k), 0)); G.visible = true; G.position.copy(q.p); if (!q.said) { q.said = 1; g.audio.s('shed', { pan: q.s * .5, v: .9 }); }
        if (q.t >= HANG) { q.st = 1; q.B.copy(me); q.v.copy(o.vel); q.r.copy(q.p).sub(me); q.w = this.yr * .8; q.h = 0; g.audio.s('hiss', { v: .35 }); if (!this.taught) { this.taught = true; this.slow = 2.1; } } }
      else { // and here it comes: at the place where they will be, if nobody does anything about it
        q.h += dt; const a = q.w * dt * Math.max(0, 1 - q.h), c = Math.cos(a), s = Math.sin(a), x = q.v.x; q.v.x = x * c + q.v.z * s; q.v.z = q.v.z * c - x * s; q.B.addScaledVector(q.v, dt); const v = q.h / q.T; q.p.copy(q.B).addScaledVector(q.r, 1 - v).add(V(0, Math.sin(clamp(v) * Math.PI) * 1.2, 0)); G.position.copy(q.p);
        if (!q.done && !q.dg && q.h < q.T - .02) cue = q.s > 0 ? -1 : 1;
        if (!q.done && v >= 1) { q.done = true; const d = me.distanceTo(q.B), safe = d > 3.9 || pl.dg && pl.dg.t < .60 || pl.ball > 0; if (safe) { this.onClear?.(q, d); g.audio.s('whoosh', { pan: q.s * .6 }); for (let i = 0; i < 16; i++) g.fx.add(q.p, V((Math.random() - .5) * 9, (Math.random() - .5) * 9, (Math.random() - .5) * 9).addScaledVector(o.vel, .7), .7, .10 + Math.random() * .14, [1.0, .8, 2.0, 1], 0, 1.2); } else this.onHit?.(q); }
        if (v > 1.55) { G.visible = U0.l.visible = false; U0.busy = false; return false; } }
      const sp = q.st ? 1 : .4; G.rotation.set(q.sp + g.t * q.sw * sp, q.sp * 2 + g.t * 1.1, g.t * (q.st ? 7 : 1.6) * q.s); { const k = q.st ? 1 - smooth(1.2, 1.5, q.h / q.T) : smooth(0, .25, q.t), h = q.st ? smooth(.2, .9, q.h / q.T) : 0; U0.a.k.value = U0.b.k.value = k; U0.a.h.value = U0.b.h.value = h; }
      if (Math.random() < dt * 60) g.fx.add(q.p, V((Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2), .9, .25 + Math.random() * .4, Math.random() < .7 ? [.10, .08, .24, .8] : [.9, .7, 1.9, 1], 0, .8);
      { const l = U0.l, on = q.st === 1 && !q.done; l.visible = on; if (on) { const D = V().copy(q.B).addScaledVector(q.v, .25).sub(q.p), L = D.length() + 7; D.normalize(); const X = V().copy(D).cross(V().copy(g.gfx.cam.position).sub(q.p)).normalize(), Z = V().crossVectors(X, D), w = lerp(.5, 2.0, smooth(0, .35, q.h)); l.matrix.makeBasis(X.multiplyScalar(w), D.multiplyScalar(L), Z).setPosition(q.p); l.matrixWorldNeedsUpdate = true; U0.lu.k.value = smooth(0, .12, q.h); U0.lu.h.value = .5 + .5 * Math.sin(g.t * 22); } }
      return true; });
    if (cue) { g.dodgeUntil = g.t + .10; g.dodgeSide = cue; }
    // The very first time, the world waits for her to find the button
    if (this.slow > 0) { this.slow -= dt / Math.max(.1, g.slo ?? 1); if (pl.dg || this.slow <= 0 || !this.o.some(q => q.st === 1 && !q.done)) { this.slow = 0; g.slo = null; } else g.slo = .16; }
  }
}

// Waterspouts -------------------------------------------------------------------------------------------------------------------------
const TOP = 88, girth = h => 3.0 + 2.4 * Math.exp(-h / 5) + 13 * Math.pow(clamp(h / TOP), 2.1), swayX = (h, t, p) => Math.sin(h * .050 + t * 1.25 + p) * 2.6 * smooth(0, 30, h), swayZ = (h, t, p) => Math.cos(h * .043 + t * 1.05 + p * 1.7) * 2.6 * smooth(0, 30, h);
export class Spouts {
  constructor(g, list, { onClose, onHit } = {}) {
    this.g = g; this.onClose = onClose; this.onHit = onHit; const geo = new THREE.CylinderGeometry(1, 1, 1, 44, 56, true).translate(0, .5, 0), foot = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.o = list.map(([p, n], i) => { const u = { ...U, ph: { value: i * 2.1 }, k: { value: 0 } }, q = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: `uniform float uTime,ph;varying vec3 W,N;varying vec2 A;varying float H;void main(){ float h=position.y*${TOP}.; float r=3.+2.4*exp(-h/5.)+13.*pow(position.y,2.1); float s=smoothstep(0.,30.,h); vec2 b=vec2(sin(h*.050+uTime*1.25+ph),cos(h*.043+uTime*1.05+ph*1.7))*2.6*s; r*=1.+.06*sin(atan(position.z,position.x)*3.+h*.3-uTime*6.); vec4 w=modelMatrix*vec4(position.x*r+b.x,h,position.z*r+b.y,1.); W=w.xyz; N=vec3(position.x,0.,position.z); A=position.xz; H=h; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLSL + `uniform float ph,k;varying vec3 W,N;varying vec2 A;varying float H;void main(){ vec2 w=normalize(A); float an=atan(w.y,w.x),n=fb(w*1.7+vec2(ph,H*.055-uTime*1.5)),m=fb(w*4.+vec2(H*.16-uTime*3.2,ph)); float arm=pow(.5+.5*cos(an*3.+H*.17-uTime*8.5+n*4.),2.2),fi=pow(.5+.5*cos(an*9.+H*.42-uTime*15.+m*6.),4.); vec3 v=normalize(cameraPosition-W); float f=abs(dot(normalize(N),v)),ed=pow(1.-f,2.2);
        vec3 c=mix(vec3(.035,.075,.17),vec3(.20,.33,.56),arm*.8+n*.25); c+=vec3(.55,.72,.95)*fi*arm*.55+vec3(.42,.60,.92)*ed*.75+uFlash*vec3(.5,.55,.7)*(.4+arm); c=mix(c,vec3(.72,.84,1.),smoothstep(9.,.5,H+n*5.)*.75); float d=length(cameraPosition-W),a=(.70+.25*arm+.2*ed)*(1.-smoothstep(62.,86.,H))*smoothstep(2.5,11.,d)*k; gl_FragColor=vec4(safe3(fogged(c,W)),clamp(a,0.,.97)); }` })), fm = new THREE.Mesh(foot, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 q;varying vec3 W;void main(){ q=position.xz; vec4 w=modelMatrix*vec4(position,1.); W=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: GLSL + 'uniform float ph,k;varying vec2 q;varying vec3 W;void main(){ float r=length(q); if(r>1.) discard; vec2 w=q/max(r,.01); float n=fb(w*2.+vec2(ph,r*4.-uTime*.9)),s=pow(.5+.5*cos(atan(w.y,w.x)*4.+r*14.-uTime*6.+n*3.),2.); float a=smoothstep(1.,.35,r+(n-.5)*.3)*(.25+.75*s)*k; gl_FragColor=vec4(safe3(fogged(mix(vec3(.30,.44,.66),vec3(.86,.94,1.),s),W)),a*.8); }' })); m.frustumCulled = fm.frustumCulled = false; m.renderOrder = 4; fm.renderOrder = 3; fm.scale.setScalar(13); fm.position.y = .7; q.add(m, fm); q.position.set(p.x, g.water.level - .4, p.z); q.visible = false; g.add(q); return { p: p.clone(), n, q, u, ph: i * 2.1, i, st: 0 }; }); this.on = 0; this.f = g.each(dt => this.update(dt));
  }
  update(dt) {
    const g = this.g, o = g.oskA, pl = g.pl, fly = pl.mode === 'fly' && !g.cut, d = fwd(o.yaw), t = U.uTime.value; let cue = 0;
    for (const b of this.o) {
      b.u.k.value = damp(b.u.k.value, this.on ? 1 : 0, 1.5, dt); b.q.visible = b.u.k.value > .01; if (!b.q.visible) continue; const w = Math.sin(g.t * .55 + b.ph) * 3.4; b.q.position.x = b.p.x + b.n.x * w; b.q.position.z = b.p.z + b.n.z * w;
      const h = o.pos.y + 1.6 - b.q.position.y, r = girth(h), x = b.q.position.x + swayX(h, t, b.ph) - o.pos.x, z = b.q.position.z + swayZ(h, t, b.ph) - o.pos.z, a = x * d.x + z * d.z, s = x * -d.z + z * d.x, l = hyp(x, z); if (l < 190) for (let i = 0; i < 2; i++) { const k = Math.random() * 6.283, R = 4 + Math.random() * 6, c = Math.cos(k), n = Math.sin(k); g.fx.add(V(b.q.position.x + c * R, b.q.position.y + .8, b.q.position.z + n * R), V(-n * 13, 5 + Math.random() * 9, c * 13), .9, .5 + Math.random() * 1.1, [.62, .76, .95, .55], -9, .7); }
      if (!fly || !this.on) continue; if (a > 0 && a < 8 + pl.fly.speed * .95 && Math.abs(s) < r + 3.2 && !(pl.dgCd > 0)) cue = s > 0 ? -1 : 1;
      if (b.pa > 0 && a <= 0 && !b.st && l < r + 13) { b.st = 1; if (l > r + 1.2) this.onClose?.(b, l - r, s); }
      if (l < r + 1.4 && !(b.cd > 0)) { b.cd = 1.6; b.st = 2; this.onHit?.(b, s > 0 ? -1 : 1); } b.cd = (b.cd || 0) - dt; b.pa = a;
    }
    if (cue) { g.dodgeUntil = g.t + .10; g.dodgeSide = cue; }
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
export async function chaseMoth(g, { FM, sn, seeds, chase, chat }) {
  const { pl, juni, osk } = g, o = g.oskA, S = { pose: 'fly', flap: .75 }, L = chase.L, at = u => chase.c.getPointAt(clamp(u)), ofs = (u, x, y) => { const t = chase.c.getTangentAt(clamp(u)); return at(u).add(V(-t.z * x, y, t.x * x)); };
  const mark = {}; for (const [k, i] of Object.entries(PART)) { let b = 1e9; for (let u = 0; u <= 1; u += .002) { const d = at(u).distanceToSquared(ROAD[i]); if (d < b) { b = d; mark[k] = u; } } } const order = ['wind', 'dodge', 'light', 'dive', 'both', 'slip'], part = u => u >= mark.slip ? 'slip' : u >= mark.both ? 'both' : u >= mark.dive ? 'dive' : u >= mark.light ? 'light' : u >= mark.dodge ? 'dodge' : 'wind';
  // How near they have got. Every thing done well brings them closer, and it is a good deal bigger from closer
  let near = .06, row = 0, turn = 'rest', next = 'wind', rest = 1.3, hits = 0, done = false, gt = 0, wind = 0, n = 0, beat = 0, sp = 0, slip = 0; const gain = k => { near = clamp(near + k, .05, 1); }, pop = (w, c = '#d8ccff') => g.ui.pop(w, V(o.pos.x, o.pos.y + 5.2, o.pos.z), g.gfx.cam, c), face = (f, d = 1.3) => { for (const p of [pl.p, juni.p]) p.setFace(f); g.later(d, () => !g.cut && [pl.p, juni.p].forEach(p => p.setFace('brave'))); };
  const good = (words, c) => { row++; gain(.020 + Math.min(.014, row * .002)); pl.fly.boost = Math.max(pl.fly.boost, 1.1); pop(words[(row - 1) % words.length] + (row > 2 ? `<small>${row} in a row</small>` : ''), c); face(row % 3 ? 'joy' : 'laugh'); };
  const knocked = (side, why) => { row = 0; gain(-.03); pl.whirl = { t: 0, d: 1.25, n: 1, dir: side, wob: 1 }; pl.fly.speed *= .5; g.cam.shake = 1.0; g.osk.play('blown'); g.oskV('yelp', { v: .9 }); g.audio.s('gale'); gu.fl.burst(V(o.pos.x, o.pos.y + 1.7, o.pos.z), 30, ['#7cc05a', '#5a9a48', '#c8b84a'], { r: 2, up: 3, out: 6, s: .5, l: 3.2, dir: o.vel.clone().multiplyScalar(.6) }); face('shout', 1.2); if (hits++ < 4) g.ui.hint(why, 4); };
  const gu = new Gusts(g, { onThrough: () => { row++; gain(.036); if (row > 2) pop(`<small>${row} in a row</small>`, '#bfe8ff'); if (!gu.first) { gu.first = 1; chat(g, [['Tansy', 'Straight through! Again!', 'brave']]); } }, onHit: () => { row = 0; gain(-.03); if (hits++ < 4) g.ui.hint('Press {roll} when it says “Roll!”, and go straight through the wind.', 4.5); } });
  const sc = new Scales(g, FM, { onClear: () => { good(['Dodged!', 'Missed us!', 'Too slow!', 'Ha!', 'Whoosh!']); hush(g, .36, .20); g.osk.happy = 1; if (row % 2) g.oskV('chuff', { v: .6 }); }, onHit: q => knocked(q.s > 0 ? 1 : -1, 'Press {dodge} when it says “Dodge!”, and push the way you want to go.') });
  const rows = [[6, 0], [-8, 1], [9, 0], [-2, 1], [-18, 0], [15, 0], [3, 1], [-9, 0], [11, 1], [0, 0]], sea = [mark.sea + .012, mark.climb - .004], spouts = new Spouts(g, rows.map(([x], i) => { const u = lerp(sea[0], sea[1], i / (rows.length - 1)), t = chase.c.getTangentAt(u); return [ofs(u, x, 0), V(-t.z, 0, t.x).normalize()]; }), { onClose: (b, gap) => { if (gap < 11) { good(['Close!', 'Through!', 'Whee!', 'So close!'], '#bfe8ff'); g.audio.s('whoosh', { v: .9 }); g.fx.burst(V(o.pos.x, o.pos.y + 1, o.pos.z), 16, [.8, .95, 1.2], 8, .18); } }, onHit: (b, side) => { o.pos.addScaledVector(V(Math.cos(o.yaw), 0, -Math.sin(o.yaw)), side * 5); knocked(-side, 'Steer between the waterspouts, or press {dodge} to dodge.'); } });
  const br = new Brambles(g, [[ofs(.05, 7, 1), 1], [ofs(.095, -6, 4), 1.1], [ofs(.105, 8, -2), 1.1]]); void br;
  g.canCurl = g.canDodge = false; g.flyMin = 27; g.rim = 480; FM.edge = 2.1; FM.veil = .45; /* lightning in the edges of its wings, and thinner smoke, or nobody would see what they were chasing */ g.heed = () => FM.root.position; g.flyAssist = () => at((chase.p + 24) / L); g.aid = () => at((chase.p + 26) / L); pl.onDodge = () => { sc.dodged(); }; g.goal('Catch the First Moth', 'Stay close behind it', () => FM.root.position.clone().add(V(0, 9, 0)), 'It has Gran’s light inside it'); g.later(1.0, () => g.ui.hint('{run} to go faster. Stay close behind it!', 4)); chat(g, [['Tansy', 'Look, you can see it shining. Right in the middle of it.', 'worry']], 2.2);
  const HINT = { wind: ['Roll through the wind from its wings', 'Its wings are going up! When it says “Roll!”, press {roll}.'], dodge: ['Dodge the falling scales', 'Scales are coming off its wings! Press {dodge} to dodge out of the way.'], light: ['Throw a light to the snuffs', 'Throw a light whenever you see the gold star.'], dive: ['Follow it down!', 'It’s going down through the clouds. Hold on tight!'], both: ['Roll or dodge: watch for the word', 'It’s getting frantic! Roll through wind, dodge the scales.'], slip: ['Ride in behind its wings', 'We’ve got right up behind it!'] };
  const TALK = { dodge: [['Tansy', 'That’s what was stuck in Osk!', 'wow'], ['Juniper', 'It isn’t throwing them. They’re falling OFF it.', 'worry']], light: [['Tansy', 'Give it BACK! That’s my Gran’s!', 'brave']], dive: [['Juniper', 'It’s going under! Hold ON!', 'shout']], both: [['Juniper', 'It isn’t even fighting us. It’s just running away.', 'worry']], slip: [['Tansy', 'Do you hear that? It’s humming.', 'wow']] };
  const bolt = (far = 70) => { const t = chase.c.getTangentAt(clamp(chase.p / L)), s = Math.random() < .5 ? -1 : 1, q = at((chase.p + 90 + Math.random() * 60) / L).add(V(-t.z * s * far, 0, t.x * s * far)); q.y = 0; g.sky.strike(q, 1.3); g.audio.s('thunder', { v: .6, delay: .25 }); };
  // Through the clouds, down or up: white everywhere, and then suddenly not
  const veil = new THREE.Mesh(new THREE.SphereGeometry(.6, 12, 8), new THREE.MeshBasicMaterial({ color: '#8f9ad8', side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); veil.renderOrder = 55; veil.frustumCulled = false; veil.visible = false; g.add(veil); let vt = 9;
  const punch = up => { vt = 0; g.audio.s('whoosh'); g.audio.s('beat', { v: .66 }); g.cam.shake = .7; g.cam.kick = .35; pl.fly.boost = 1.5; for (let i = 0; i < 40; i++) g.fx.add(V(o.pos.x + (Math.random() - .5) * 14, o.pos.y + (Math.random() - .5) * 8, o.pos.z + (Math.random() - .5) * 14), V((Math.random() - .5) * 16, (up ? 1 : -1) * (4 + Math.random() * 10), (Math.random() - .5) * 16).addScaledVector(o.vel, .35), 1.5, 1.6 + Math.random() * 2.4, [.62, .68, .95, .5], 0, 1.1); g.later(.45, () => { hush(g, .45, .35); face(up ? 'brave' : 'wow', 1.6); g.oskV(up ? 'grunt' : 'joy', { v: .9 }); }); };
  let low = false, deep = 0, lb = 2, smk = 0; const enter = k => { turn = k; gt = .9; n = 0; sp = 0; g.ui.hint(HINT[k][1], 4.5); if (TALK[k]) chat(g, TALK[k], k === 'light' ? 2.4 : .6); g.canCurl = k === 'wind'; g.canDodge = k === 'dodge'; if (k === 'light') { g.seedsOn(true); seeds.thrown = 0; } if (k === 'dive') { g.audio.play('mothrun', 'C'); g.flyMin = 35; g.sky.to('squall', 3); g.sky.boltOn = true; spouts.on = 1; g.killY = -30; S.flap = 1; g.audio.s('mothBreath', { v: .8, slow: .8 }); } if (k === 'both') { g.flyMin = 30; g.audio.play('mothrun', 'B'); g.audio.level(1.2, 2); beat = 0; } if (k === 'slip') { g.flyMin = 30; g.audio.level(.30, 2.5); g.audio.s('mothBreath', { v: .5, slow: 1.1 }); g.sky.boltOn = false; } };
  const leave = () => { g.canCurl = g.canDodge = false; g.seedsOn(false); for (const q of sn.alive) { q.aim = false; q.fn = (q, dt) => { q.v.lerp(FM.root.position.clone().sub(q.p).add(V(0, 14, 0)).clampLength(16, 16), Math.min(1, dt * 2)); if ((q.away = (q.away || 0) + dt) > 1.5) q.end = true; }; } };
  const flapAt = () => { wind = 1.05; S.gone = false; }, clearAir = () => !(wind > 0) && !gu.o.some(q => !q.st && q.t < 2.4) && !sc.busy;
  const run = g.each(dt => {
    veil.position.copy(g.gfx.cam.position); vt += dt; veil.material.opacity = .92 * smooth(0, .12, vt) * (1 - smooth(.20, .75, vt)); veil.visible = vt < .8; if (g.cut || done) return; const u = chase.p / L, want = part(u);
    { const roll = turn === 'wind' || turn === 'both' && g.canCurl; chase.gap = damp(chase.gap, turn === 'slip' ? 15 : Math.max(lerp(42, 24, near), roll ? 38 : turn === 'dodge' || turn === 'both' ? 31 : 24), 1.1, dt); } chase.update(dt, wind > 0 ? .7 : 1);
    // One thing at a time. In between, a breath with nothing in it at all
    if (turn !== want && turn !== 'rest' && clearAir()) { leave(); turn = 'rest'; next = want; rest = want === 'dive' || want === 'slip' ? .3 : 1.3; } else if (turn !== want && turn !== 'rest') { gt = 9; sp = 9; }
    if (turn === 'rest') { next = order.indexOf(want) > order.indexOf(next) ? want : next; if (clearAir() && (rest -= dt) < 0) enter(next); }
    g.ui.sub(turn === 'rest' ? 'Stay close behind it' : turn === 'dive' ? (low ? deep > 1 && chase.p / L > mark.climb ? 'Up, after it!' : 'Steer between the waterspouts' : 'Follow it down!') : HINT[turn][0]); g.ui.meter('Catching up', turn === 'slip' ? 1 : near, true);
    // Wings up; a held breath; down
    if (wind > 0) { wind -= dt; S.pose = wind > .30 ? 'rear' : 'throw'; if (wind <= .30 && !S.gone) { S.gone = true; g.audio.s('beat', { v: 1.2 }); const p = FM.root.position.clone(), q = V(o.pos.x, o.pos.y + 1.6, o.pos.z).addScaledVector(fwd(o.yaw), pl.fly.speed * .7); gu.add(p, q.sub(p), { v: 30 }); } if (wind <= 0) S.pose = 'fly'; }
    if (turn === 'wind' && !(wind > 0) && (gt -= dt) < 0) { flapAt(); gt = [4.2, 3.7, 3.3][Math.min(2, n++)]; }
    if (turn === 'dodge' && !sc.busy && (gt -= dt) < 0) { const W = [[1], [-1], [1, -1], [-1, 1], [1, -1, 1], [-1, -1, 1], [1, -1, 1, -1]]; sc.wave(W[Math.min(W.length - 1, n)], { T: n < 2 ? 1.25 : 1.0, every: n < 4 ? 1.10 : .95 }); S.shed = .8; n++; gt = 1.15; }
    if (turn === 'light' && (sp -= dt) < 0 && sn.alive.length < 5) { sp = 3.0; for (const k of [-1, 1]) { const q = sn.add(FM.root.position.clone().add(V(k * 6, -1, 0)), (q, dt) => { const T = V(o.pos.x, o.pos.y + 2, o.pos.z).addScaledVector(fwd(o.yaw), 9); q.v.lerp(T.sub(q.p).multiplyScalar(1.5).clampLength(4, 24).addScaledVector(o.vel, .35), Math.min(1, dt * 1.7)); const l = q.p.distanceTo(V(o.pos.x, o.pos.y + 2, o.pos.z)); if (l < 3.4) { q.end = true; row = 0; g.audio.s('hiss'); g.cam.shake = .35; pl.fly.speed *= .8; g.fx.burst(q.p, 14, [.4, .4, .9], 6, .16); } if (q.t > 14) q.end = true; }, { s: 2 }); if (q) { q.r = 1.9; q.hit = () => { sn.wake(q); row++; gain(.020); if (row > 2) pop(`<small>${row} in a row</small>`, '#ffe08a'); }; } } }
    // Down, and along the black water, and up
    if (turn === 'dive') {
      const y = o.pos.y; if (!low && y < 76) { low = true; punch(false); g.canDodge = true; g.audio.play('mothrun', 'B'); g.audio.level(1.15, 1); g.ui.hint('Steer between the waterspouts! {dodge} to dodge.', 5); chat(g, [['Tansy', 'We’re UNDER it! Look at the SEA!', 'wow']], 1.6); } if (low && u > mark.climb && !deep) { deep = 1; spouts.on = 0; g.canDodge = false; g.ui.hint('It’s climbing. Up, up, after it!', 4); g.later(.1, () => { deep = 2; }); } if (deep && deep < 3 && y > 74) { deep = 3; punch(true); g.killY = 40; }
      const sl = chase.dir ? chase.dir.y : 0; S.pose = sl < -.35 ? 'glide' : 'fly'; S.pitch = clamp(sl * 1.1, -.8, .6); if (low && !deep && Math.random() < dt * 40) { const m = FM.root.position; g.fx.add(V(m.x + (Math.random() - .5) * 26, g.water.level + .5, m.z + (Math.random() - .5) * 10), V((Math.random() - .5) * 5, 5 + Math.random() * 7, (Math.random() - .5) * 5), 1.1, .5 + Math.random() * .9, [.66, .80, 1.0, .6], -9, .5); }
      if ((lb -= dt) < 0) { lb = 2.2 + Math.random() * 1.8; bolt(60 + Math.random() * 50); } } else S.pitch = 0;
    // And now it has nothing left to do but everything. Still one thing at a time
    if (turn === 'both' && clearAir() && (gt -= dt) < 0) { const B = ['roll', [1], 'roll', [-1, 1], 'roll', [1, -1, 1], 'roll', [-1, 1, -1]][beat++ % 8], r = B === 'roll'; if (g.canCurl !== r || g.canDodge === r) { g.canCurl = r; g.canDodge = !r; } g.later(.25, () => { if (g.cut || turn !== 'both') return; if (r) flapAt(); else sc.wave(B, { T: 1.0, every: 1.0 }); }); gt = r ? 1.7 : 1.15; bolt(80); }
    // Right up behind it, in the quiet place between the beats
    if (turn === 'slip') { slip += dt; S.flap = .55; smk = Math.min(1, smk + dt / 3); for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, F = fwd(o.yaw), R = V(-F.z, 0, F.x); g.fx.add(V(o.pos.x, o.pos.y + 2, o.pos.z).addScaledVector(F, 24).addScaledVector(R, Math.cos(a) * 8).add(V(0, Math.sin(a) * 5, 0)), o.vel.clone().multiplyScalar(-.15), .8, .10, [1.9, 1.35, .6, .8], 0, .1); } FM.core = 1 + .5 * smk; if (slip > 2.2 || u > .992) { done = true; } }
    if (S.shed > 0) { S.shed -= dt; S.flap = 1; } else if (turn !== 'slip') S.flap = turn === 'both' || turn === 'dive' ? .95 : .75;
    FM.update(dt, { ...S, pitch: S.pitch + (S.pose === 'rear' || S.pose === 'throw' ? .1 : .36), bank: chase.bk, droop: turn === 'both' ? .5 : 0 }); g.dread = FM.fear(g.gfx.cam.position) * lerp(.62, .25, smk); g.rumble = lerp(.25, .08, smk); const w = turn === 'dive' || turn === 'both' ? 1.4 : turn === 'slip' ? .3 : 1; g.gust = V(Math.sin(g.t * .9) * 2.4, Math.sin(g.t * 1.3) * 1.2, Math.cos(g.t * .7) * 2.4).multiplyScalar(w);
  });
  await g.until(() => done || g.skipping); g.ui.meter(null); g.off(run); veil.visible = false; spouts.on = 0; sc.clear(); gu.o.forEach(q => { q.t = 99; }); sn.o.length = 0; g.seedsOn(false); g.canCurl = g.canDodge = false; g.flyMin = 0; g.flyAssist = g.aid = g.gust = g.heed = null; pl.onDodge = null; g.slo = null; g.killY = 40; g.rim = 0; await reach(g, FM); g.dread = 0; FM.edge = FM.veil = 1;
}

// She can see it. It is right there ------------------------------------------------------------------------------------------------------
async function reach(g, FM) {
  const { pl, juni, osk } = g, o = g.oskA, P = pl.p, tall = g.gfx.cam.aspect < .8, back = o.pos.clone(), y1 = o.yaw; pl.unball?.(); pl.whirl = null;
  await g.scene_(async () => {
    // High over the water, where there is nothing in the way for a long time
    const y = Math.PI / 2, d = fwd(y), s = V(-d.z, 0, d.x), C = V(170, 139, -446), Q = V(), H = V(), W = { pose: 'glide', bank: 0, droop: .3, pitch: .04 }; let t = 0, k = 0, lean = 0, away = 0, puls = 0, lamp = 0, slide = 0; const brace = V(); o.pos.copy(C); o.yaw = y; osk.root.rotation.set(0, y, 0); osk.root.position.copy(C); osk.root.updateMatrixWorld(true); osk.seat.getWorldPosition(Q); FM.root.position.copy(Q).addScaledVector(d, 9).add(V(0, -9, 0)); FM.root.rotation.y = y; FM.first = true; const v0 = FM.root.position.clone();
    const together = dt => {
      // The two seats are on different bones. Follow Tansy's seat through
      // the wing beat, leaving room for both heads as Tansy turns.
      slide = damp(slide, 1, 3, dt);
      brace.copy(pl.pos).addScaledVector(d, -.40).addScaledVector(s, -.025);
      brace.y -= .147;
      juni.pos.lerp(brace, slide);
    };
    const fly = g.each(dt => {
      t += dt; k = Math.min(1, k + dt / 1.9); C.addScaledVector(d, 19 * dt); o.pos.copy(C).add(V(0, Math.sin(g.t * 1.1) * .22, 0)).addScaledVector(s, -away * 3); o.vel.copy(d).multiplyScalar(19); osk.root.rotation.set(0, y, 0); osk.root.position.copy(o.pos); osk.update(dt, { pose: 'fly', flap: .15, bank: -.06 * lean + away * .5, pitch: 0 }); osk.root.updateMatrixWorld(true); osk.seat.getWorldPosition(Q);
      // It is just underneath them, with all its wings spread, and the light is in the middle of its back
      H.copy(Q).addScaledVector(s, 2.5).addScaledVector(d, .9).add(V(0, -4.3 - away * 9, 0)).addScaledVector(s, away * 7); const r = FM.root, T = V(H.x, H.y - .2, H.z).addScaledVector(d, 2.2); r.position.lerpVectors(v0.addScaledVector(d, 19 * dt), T, ease.io(k)); r.rotation.y = dampAng(r.rotation.y, y, 4, dt); puls += dt * lerp(4.6, 9, away); const b = Math.pow(.5 + .5 * Math.sin(puls), 3); FM.core = .95 + .45 * b; FM.update(dt, W); g.dread = .10; pl.seat(dt, together);
      lamp = damp(lamp, away ? 0 : 1, 2, dt); U.uLamp.value.set(Q.x + s.x * 1.9 + d.x * .7, Q.y - .9, Q.z + s.z * 1.9 + d.z * .7, lamp * (.75 + .35 * b));
      // Warm specks coming up off it, past her hand
      if (!away && Math.random() < dt * 26) g.fx.add(V(H.x, H.y + .6, H.z).addScaledVector(s, (Math.random() - .5) * 2.4).addScaledVector(d, (Math.random() - .5) * 2.4), V(d.x * 19, 1.1 + Math.random() * 1.3, d.z * 19), 2.2, .035 + Math.random() * .05, [2.2, 1.45, .6, .9], 0, .02); });
    // Tansy reaches over his side. Juniper stays upright behind her,
    // bringing her forearms around the cape to steady both upper arms.
    lean = 1;
    pl.st = { over: { hx: .24, sx: .38, off: .014, sz: -.34, nx: -.57, hz: -.08 } };
    juni.st = { over: { hx: .13, sx: .20, nx: -.47, sz: .02 } };
    // The outside of the cape can be a hand's width beyond the ribs.
    // Follow its posed fabric just behind each shoulder, one row lower
    // on the far side. Her elbows open out while she moves forward.
    const cape = P.limbs.cape;
    for (const [side, sign, column, row] of [['R', 1, 1, 4], ['L', -1, Math.round(cape.NA / 2) - 1, 5]]) {
      const n = V(), f = V(), p = V(), i = (row * cape.NA + column) * 3;
      juni.p.reach(side, () => {
        P.g.localToWorld(p.fromArray(cape.P, i));
        n.fromArray(cape.Nm, i).transformDirection(P.g.matrixWorld);
        f.set(-sign * .10, -.22, -1).transformDirection(P.g.matrixWorld);
        return p.addScaledVector(n, .007 + .09 * (1 - slide));
      }, { n, f, rate: 7, up: .23 });
    }
    P.setFace('wow'); juni.p.setFace('worry'); P.reach('R', () => V(Q.x, Q.y - .50, Q.z).addScaledVector(s, .95).addScaledVector(d, .30), { rate: 2.2, n: V(0, 1, 0), f: V(s.x, -.55, s.z).addScaledVector(d, .3) }); P.gaze = () => V(Q.x, Q.y + .58, Q.z).addScaledVector(s, 2.6).addScaledVector(d, 1.9); juni.p.gaze = () => P.J.head.getWorldPosition(V());
    const rel = (c0, l0, c1, l1, T, f0, f1) => { g.camFn((p, l, e) => { const at = (q, a, b) => q.copy(Q).addScaledVector(s, lerp(a[0], b[0], e)).addScaledVector(d, lerp(a[2], b[2], e)).add(V(0, lerp(a[1], b[1], e), 0)); at(p, c0, c1); at(l, l0, l1); }, T, f0, f1); g.cam.shot.low = 1; };
    g.audio.level(.18, 1); if (tall) rel([-15, 17, -17], [1.2, -2.6, 1.5], [-10, 12, -12], [1.4, -2.4, 1], 9, 54, 46); else rel([-14, 10.5, -15], [2.2, -2.4, 2], [-9.5, 7.6, -10.5], [1.8, -2.0, 1.2], 9, 50, 42); await g.wait(3.1);
    rel([2.62, .78, -.22], [.15, .28, -.04], [2.36, .68, -.33], [.14, .28, -.04], 9, tall ? 46 : 37, tall ? 42 : 34); await g.wait(.8); await g.say('Juniper', 'I’ve got you! Go on!', 'brave'); await g.wait(.5);
    P.gaze = () => H.clone(); if (tall) rel([.46, 1.98, -.84], [.56, -.6, .40], [.54, 1.72, -.64], [.78, -1.1, .50], 9, 62, 54); else rel([.60, 1.46, -.86], [.98, -.9, .50], [.72, 1.20, -.62], [1.16, -1.4, .62], 9, 54, 48); for (let i = 0; i < 3; i++) g.later(.3 + i * 1.05, () => g.audio.s('heart')); await g.wait(2.2); await g.say('Tansy', '…It’s warm.', 'wow'); await g.wait(.6);
    rel([2.05, .64, -.32], [.13, .31, -.04], [1.92, .60, -.42], [.13, .31, -.04], 9, tall ? 44 : 35, tall ? 40 : 32); P.setFace('joy'); P.gaze = () => V(Q.x, Q.y + .58, Q.z).addScaledVector(s, 1.8).addScaledVector(d, .55); await g.say('Tansy', 'Juni, it’s still WARM!', 'joy'); await g.wait(.35);
    // And it feels somebody there
    FM.look = P.J.head.getWorldPosition(V()); const look = g.each(() => P.J.head.getWorldPosition(FM.look)), hd = V(); W.droop = 0; g.camFn((p, l, e) => { FM.head.getWorldPosition(hd); p.copy(hd).addScaledVector(d, lerp(7.5, 6.4, e)).addScaledVector(s, lerp(6.5, 5.4, e)).add(V(0, 1.6, 0)); l.copy(hd).add(V(0, .9, 0)); }, 9, tall ? 56 : 46, 40); g.cam.shot.low = 1; g.audio.level(0, .3); P.gaze = () => FM.head.getWorldPosition(V()); await g.wait(1.3); g.audio.s('mothBreath', { v: 1, slow: .6 }); W.pose = 'rear'; P.setFace('wow'); juni.p.setFace('wow');
    // The light flinches away. Draw her palm back on an arc in her own
    // chest frame so the wing beat can't leave it hanging in world space.
    const recoil = g.t, chest = P.J.chest;
    const start = chest.worldToLocal(P.palm('R')), finish = V(.09, .04, -.18);
    const hand = V(), normal = V(), fingers = V();
    P.reach('R', () => {
      const k = smooth(0, .48, g.t - recoil), lift = 4 * k * (1 - k);
      normal.set(0, 1, 0).addScaledVector(d, -.55 * k).normalize();
      fingers.copy(s).multiplyScalar(1 - .68 * k).addScaledVector(d, .30 + .62 * k);
      hand.lerpVectors(start, finish, k);
      hand.x += .045 * lift;
      hand.y += .034 * lift;
      return chest.localToWorld(hand);
    }, { n: normal, f: fingers, up: -.35 });
    pl.st = {};
    await g.wait(.55); W.pose = 'throw'; g.audio.s('beat', { v: 1.2 }); g.cam.shake = 1; const go = g.each(dt => { away = Math.min(1, away + dt / .9); }); await g.wait(.6); g.off(go); g.off(look); g.off(fly);
  }, 'lantern-reach');
  FM.look = null; P.letGo(); juni.p.letGo(); P.gaze = juni.p.gaze = null; pl.st = {}; juni.st = {}; FM.core = 1; U.uLamp.value.set(0, -999, 0, 0); { const r = FM.root.position; r.sub(o.pos).add(back); o.pos.copy(back); o.yaw = y1; osk.root.position.copy(back); osk.root.rotation.set(0, y1, 0); r.copy(back).addScaledVector(fwd(y1), 46).add(V(0, -6, 0)); FM.root.rotation.y = y1; FM.first = true; pl.seat(.016); }
}
