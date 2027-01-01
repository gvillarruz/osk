// The lantern road: a long string of little paper lamps hung across the sky from island to island, every one of them gone out.
// Some he only has to brush past; some are knotted up in thorns; and some hang so far to the side that somebody will have to throw.
import * as THREE from 'three';
import { mesh, merge, place, paint, toon, tube, ball, cyl, glowSprite, U } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth } from './util.js';
import { Brambles, cueRoll } from './firstmoth.js';
import { thread } from './aloft.js';
let LG; const lampGeo = () => LG ||= (() => { const b = new THREE.SphereGeometry(1, 30, 22), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = (1 + .045 * Math.cos(y * 24)) * (.92 + .08 * Math.cos(y * 2)); p.setXYZ(i, p.getX(i) * f, y * 1.18, p.getZ(i) * f); } b.computeVertexNormals();
  const petal = a => { const g = new THREE.SphereGeometry(.52, 10, 8, 0, TAU, 0, 1.4); g.scale(.62, .34, 1); return place(paint(g, '#f2a6bd', (c, x, y, z) => c.lerp(new THREE.Color('#fff2e8'), smooth(.1, .5, Math.abs(z)))), Math.cos(a) * .50, 1.12, Math.sin(a) * .50, .34, -a + Math.PI / 2, 0); };
  return { paper: b, trim: merge([place(cyl(.42, .50, .13, 20, '#8a5a34'), 0, 1.16, 0), place(cyl(.50, .40, .13, 20, '#8a5a34'), 0, -1.16, 0), ...Array.from({ length: 6 }, (_, i) => petal(i / 6 * TAU)), tube([V(0, 1.1, 0), V(.05, 1.7, 0), V(0, 2.2, .05)], .035, '#d8b070', 8, 6), place(ball(.11, '#e8c070', 10, 8), 0, 2.22, .05), ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU; return tube([V(Math.cos(a) * .16, -1.2, Math.sin(a) * .16), V(Math.cos(a) * .2, -1.7, Math.sin(a) * .2), V(Math.cos(a) * .10 + .06, -2.25, Math.sin(a) * .10)], .045, i % 2 ? '#e06a62' : '#f0c26a', 7, 5, t => 1 - t * .6); }), place(ball(.13, '#e06a62', 10, 8), 0, -1.32, 0)]) }; })();
export class Road {
  constructor(g, list, { onLight } = {}) {
    this.g = g; this.onLight = onLight; this.n = 0; const G = lampGeo(); this.o = list.map(([p, kind], i) => { const o = new THREE.Group(), mt = toon({ key: 'skylamp', color: '#efe2c8', emissive: '#ff9c3a', ei: 0, rim: .8, soft: true }), a = mesh(G.paper, mt), b = mesh(G.trim, toon({ key: 'skytrim', vc: true, rim: .6 })), gl = glowSprite('#ffb45a', 9, 0), hint = glowSprite(kind === 'far' ? '#ffd45e' : '#9fc4ff', 3.4, .22); o.add(a, b, gl, hint); o.position.copy(p); o.scale.setScalar(1.25); g.add(o); const q = { i, kind, p: o.position, p0: p.clone(), o, mt, gl, hint, k: 0, on: false, r: 1.7, ph: i * 1.7 }; q.hit = () => this.light(q); return q; });
    const th = this.o.filter(q => q.kind === 'thorn'); this.br = new Brambles(g, th.map(q => [q.p0, .78]), { onSmash: b => { const q = th[this.br.o.indexOf(b)]; g.later(.12, () => this.light(q)); this.onSmash?.(); }, onBump: () => this.onBump?.() });
    // The string they hang on. It is only a thread until the lamps at either end are awake
    { const C = new THREE.CatmullRomCurve3(this.o.map(q => q.p0.clone().add(V(0, 2.7, 0))), false, 'centripetal'), N = (list.length - 1) * 14, P = [], A = [], I = []; for (let i = 0; i <= N; i++) { const t = i / N, p = C.getPoint(t), d = C.getTangent(t), s = V(-d.z, 0, d.x).normalize(), f = t * (list.length - 1) % 1; p.y -= Math.sin(f * Math.PI) * 1.6; for (const k of [-1, 1]) for (const e of [0, 1]) { const q = p.clone().addScaledVector(e ? V(0, 1, 0) : s, k * .16); P.push(q.x, q.y, q.z); A.push(t * (list.length - 1), k); } if (i < N) { const a = i * 4; I.push(a, a + 2, a + 4, a + 4, a + 2, a + 6, a + 1, a + 3, a + 5, a + 5, a + 3, a + 7); } } const B = new THREE.BufferGeometry(); B.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); B.setAttribute('a', new THREE.Float32BufferAttribute(A, 2)); B.setIndex(I);
      this.uL = { value: new Float32Array(20) }; const m = this.line = new THREE.Mesh(B, new THREE.ShaderMaterial({ uniforms: { ...U, uL: this.uL }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uL[20];uniform float uTime;varying vec2 v;void main(){int i=int(floor(v.x));float f=fract(v.x),k0=0.,k1=0.;for(int j=0;j<20;j++){if(j==i)k0=uL[j];if(j==i+1)k1=uL[j];}float k=max(smoothstep(k0*1.4,k0*1.4-.4,f)*k0,smoothstep(k1*1.4,k1*1.4-.4,1.-f)*k1)*step(.01,k0+k1);float e=1.-abs(v.y),b=pow(.5+.5*sin(v.x*26.-uTime*5.),8.);gl_FragColor=vec4(mix(vec3(.25,.32,.55)*.35,vec3(2.1,1.35,.5)*(.55+b),k)*pow(e,1.5),1.);}' })); m.frustumCulled = false; m.renderOrder = 4; g.add(m); }
    g.each(dt => this.update(dt));
  }
  get next() { return this.o.find(q => !q.on); }
  get far() { return this.o.filter(q => q.kind === 'far' && !q.on); }
  light(q, kind) {
    if (q.on) return; q.on = true; this.n++; const g = this.g; g.audio.s('chime', { n: this.n % 3 }); g.audio.s('collect', { n: Math.min(13, this.n) }); g.fx.burst(q.p, 34, [2.1, 1.4, .5], 7, .14); g.osk.happy = .8; for (const d of [-1, 1]) { const b = this.o[q.i + d]; if (b?.on) for (let i = 0; i < 12; i++) thread(g, b.p.clone().add(V(0, 2.5, 0)), q.p.clone().add(V(0, 2.5, 0)), .3 + Math.random() * .5); }
    this.onLight?.(this.n, q, kind);
  }
  update(dt) {
    const g = this.g, o = g.oskA, fly = g.pl.mode === 'fly' && !g.cut, last = this.o.reduce((m, q) => q.on ? Math.max(m, q.i) : m, -1); for (const q of this.o) {
      q.k = damp(q.k, q.on ? 1 : 0, 3.4, dt); q.p.y = q.p0.y + Math.sin(g.t * .9 + q.ph) * .45; q.o.rotation.set(Math.sin(g.t * .8 + q.ph) * .10, q.ph + g.t * .12, Math.cos(g.t * .7 + q.ph) * .10); q.mt.emissiveIntensity = q.k * (1.75 + .12 * Math.sin(g.t * 7 + q.ph)); q.gl.material.opacity = q.k * .72; q.hint.material.opacity = (1 - q.k) * (.18 + .10 * Math.sin(g.t * 3 + q.ph)); this.uL.value[q.i] = q.k; if (q.on || !fly) continue;
      const d = hyp3(o.pos.x - q.p.x, o.pos.y + 1.8 - q.p.y, o.pos.z - q.p.z); if (q.kind === 'near' && d < 9.5) this.light(q);
      // Nobody has to go back for one: when the road is lit on both sides of it, the light runs along the string by itself
      else if (last > q.i + 1) { q.w = (q.w || 0) + dt; if (q.w > 2.2) { if (q.kind === 'thorn') { const b = this.br.o[this.o.filter(x => x.kind === 'thorn').indexOf(q)]; if (!b.st) this.br.smash(b); } else this.light(q, 'run'); } }
    }
  }
}
const hyp3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c);
// Snuffs that are so cold they have packed themselves into a ball. Nothing thrown will reach the ones in the middle: somebody has to roll through and shake them loose
export class Huddle {
  constructor(g, sn, at, n, { onLoose } = {}) {
    this.g = g; this.at = at; this.loose = 0; this.onLoose = onLoose; const c = this.c = at.clone(); this.o = Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, h = V(Math.cos(a) * r, y, Math.sin(a) * r), out = V(Math.cos(a * 1.7) * (11 + i % 3 * 4), (i % 4 - 1.2) * 4.4, Math.sin(a * 1.7) * (11 + i % 3 * 4)), T = V(); const q = sn.add(at.clone().addScaledVector(h, 2.6), (q, dt) => { const t = g.t; if (!this.loose) { const b = 2.1 + .35 * Math.sin(t * 3 + i); T.copy(h).applyAxisAngle(V(.3, 1, .2).normalize(), t * 1.1).multiplyScalar(b).add(c); q.v.copy(T.sub(q.p).multiplyScalar(6)); } else { const w = (i % 2 ? 1 : -1) * .28; T.copy(out).applyAxisAngle(V(0, 1, 0), t * w).add(at); T.y += Math.sin(t * .9 + i) * 1.5; q.v.lerp(T.sub(q.p).multiplyScalar(1.5).clampLength(0, 15), Math.min(1, dt * 2)); } }, { s: 1.75 }); if (q) { q.r = 1.9; q.tight = true; q.hit = () => sn.wake(q); } return q; }).filter(Boolean);
    const cl = this.cold = glowSprite('#6f8cff', 15, .28); cl.position.copy(at); g.add(cl); g.each(dt => this.update(dt));
  }
  update(dt) {
    const g = this.g, o = g.oskA, p = V(o.pos.x, o.pos.y + 1.7, o.pos.z), d = p.distanceTo(this.c); this.c.copy(this.at).add(V(Math.sin(g.t * .5) * 2, Math.sin(g.t * .8) * 1.4, Math.cos(g.t * .4) * 2)); this.cold.position.copy(this.c); this.cold.material.opacity = damp(this.cold.material.opacity, this.loose ? 0 : .28 + .10 * Math.sin(g.t * 3), 3, dt); if (this.loose || g.cut || g.pl.mode !== 'fly') return;
    if (d < 32 && p.clone().sub(this.c).dot(V(Math.sin(o.yaw), 0, Math.cos(o.yaw))) > 0) cueRoll(g); if (d > 7.5) return;
    if (g.pl.ball > 0 || (g.pl.bk || 0) > .3) { this.loose = 1; for (const q of this.o) { q.tight = false; q.v.copy(q.p.clone().sub(this.c).normalize().multiplyScalar(24)); } g.fx.burst(this.c, 50, [.6, .75, 1.6], 14, .16); g.audio.s('sprout'); g.audio.s('whoosh'); g.audio.s('good'); g.cam.shake = .3; this.onLoose?.(); }
    else if (!(this.bt > g.t)) { this.bt = g.t + 1.2; g.pl.fly.speed *= .5; g.audio.s('hiss'); g.ui.hint('They’re packed too tight! Press {roll} and roll right through, to shake them loose.', 5); }
  }
}
