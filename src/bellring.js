// Osk's bell, in somebody's hand. It hangs from its red ribbon and swings against the shake of her wrist; every time the clapper gets to
// the end of its swing it rings, and every ring goes out from it as a thin hoop of gold
import * as THREE from 'three';
import { glowSprite, tube, mesh, toon, U } from './gfx.js';
import { V, clamp, damp, lerp, smooth, TAU } from './util.js';
export const RINGS = [.34, .72, 1.10, 1.48, 1.86];   // when it strikes: the arm in people.js ('ring') keeps the same time
const hoopMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...U, k: { value: 0 }, r: { value: .5 } }, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'float bump(float x){ return exp(-x*x); }uniform float k,r,uTime;varying vec2 q;void main(){float d=length(q),a=atan(q.y,q.x),w=.012+.05*r;float e=bump((d-r)/w)+.30*bump((d-r*.86)/(w*2.2));float s=pow(.5+.5*sin(a*23.+uTime*5.)*sin(a*7.-uTime*3.),6.);gl_FragColor=vec4(vec3(2.2,1.55,.62)*e*k*(.7+1.3*s),1.);}' });
export class BellRing {
  constructor(g) {
    this.g = g; const b = this.b = new THREE.Group(), c = g.osk.bell.clone(true); c.position.set(0, -.115, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(.31); c.visible = true; b.add(c, mesh(tube([V(0, .005, 0), V(-.030, -.012, 0), V(-.018, -.050, 0), V(0, -.058, 0), V(.018, -.050, 0), V(.030, -.012, 0), V(0, .005, 0)], .0065, '#d8382f', 22, 7), toon({ key: 'plain', vc: true, side: THREE.DoubleSide }))); this.c = c; const gl = this.gl = glowSprite('#ffd27a', .62, 0); gl.position.y = -.13; b.add(gl); b.visible = false; b.traverse(o => { o.frustumCulled = false; }); g.scene.add(b);
    const G = new THREE.PlaneGeometry(2, 2); this.h = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(G, hoopMat()); m.visible = false; m.renderOrder = 9; m.frustumCulled = false; g.scene.add(m); return { m, t: 9 }; }); const far = this.far = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2).rotateX(0), hoopMat()); far.geometry = G.clone(); far.rotation.x = -Math.PI / 2; far.visible = false; far.frustumCulled = false; far.renderOrder = 9; g.scene.add(far); this.t = 9; this.a = this.v = 0; this.k = 0;
  }
  // Up goes her arm, and it rings
  start(p, { v = 1, call = true } = {}) {
    // Seeking runs prior chapter callbacks without advancing their clocks.
    // An earlier call must never start ringing on the selected scene's first tick.
    if (this.g.reviewSeeking || this.g.skipping) return;
    this.p = p; this.t = 0; this.n = 0; this.vv = v; this.call = call; this.a = 0; this.v = 0; this.ft = 9; p.play('ring', { any: true }); this.g.audio.dip?.(9, 2.4); }
  hush() { this.t = 9; this.b.visible = this.far.visible = false; for (const q of this.h) { q.t = 9; q.m.visible = false; } this.ft = 9; }
  update(dt) {
    const g = this.g;
    if (g.skipping && (this.b.visible || this.t < 3.2)) { this.hush(); return; }
    if (this.t < 3.2) {
      this.t += dt; const t = this.t, p = this.p, h = p.palm('R', V()), y = p.root.rotation.y, s = V(Math.cos(y), 0, -Math.sin(y)); this.b.visible = p.root.visible && t > .10 && t < 2.72; this.k = smooth(.10, .26, t) * smooth(2.72, 2.52, t);
      // A weight on a ribbon: it lags behind the hand and runs on past it
      const x = h.dot(s), ax = this.x1 == null || t <= dt * 2 ? 0 : clamp(((x - this.x1) / Math.max(dt, .004) - (this.vx || 0)) / Math.max(dt, .004), -60, 60); this.vx = this.x1 == null || t <= dt * 2 ? 0 : (x - this.x1) / Math.max(dt, .004); this.x1 = x; const w = Math.PI / .38, on = smooth(.16, .34, t) * smooth(2.45, 1.95, t); this.v += (-95 * this.a - 5.5 * this.v - ax * 1.1) * dt; this.a = clamp(this.a + this.v * dt, -1.3, 1.3); const sw = this.a * .45 + Math.sin((t - RINGS[0]) * w + Math.PI / 2) * .85 * on;
      this.b.position.copy(h); this.b.rotation.set(0, y, 0); this.b.rotateZ(sw); this.b.scale.setScalar(Math.max(.001, this.k) * clamp(p.o.h, .8, 1.25)); this.c.rotation.z = sw * .35; this.gl.material.opacity = damp(this.gl.material.opacity, .10 * this.k, 5, dt);
      if (this.n < RINGS.length && t >= RINGS[this.n]) { const at = this.b.localToWorld(V(0, -.15, 0)); g.audio.s('ding', { n: this.n, v: this.vv * [1, .82, 1, .82, 1.1][this.n], pan: 0, far: this.call }); this.gl.material.opacity = .95; const q = this.h[this.n % 6]; q.t = 0; q.at = at; for (let i = 0; i < 9; i++) { const a = Math.random() * TAU, c = Math.cos(a), d = Math.sin(a); g.fx.add(at.clone(), V(s.x * c * 1.5, d * 1.5 + .5, s.z * c * 1.5), .55 + Math.random() * .5, .022 + Math.random() * .024, [2.3, 1.6, .6, 1], -.7, 1.7); } this.n++; if (this.n === RINGS.length && this.call) { this.ft = 0; this.far.position.copy(at).y -= .25; } }
    } else if (this.b.visible) this.b.visible = false;
    for (const q of this.h) { if (q.t > 1) { q.m.visible = false; continue; } q.t += dt / .85; const u = clamp(q.t), S = 1.15; q.m.visible = true; q.m.position.copy(q.at); q.m.quaternion.copy(g.gfx.cam.quaternion); q.m.scale.setScalar(S); q.m.material.uniforms.r.value = .06 + .80 * (1 - (1 - u) ** 2.2); q.m.material.uniforms.k.value = (1 - u) ** 1.5; }
    // The last one doesn't stop at arm's length. It goes on out over the grass, and over the hill, to whoever it is for
    if (this.ft < 1) { this.ft += dt / 2.6; const u = clamp(this.ft); this.far.visible = true; this.far.scale.setScalar(lerp(1, 60, u ** 1.35)); this.far.material.uniforms.r.value = .86; this.far.material.uniforms.k.value = .55 * smooth(1, .35, u); } else this.far.visible = false;
  }
}
