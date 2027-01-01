// Wind you can see and ride. Each one is a path through the air: ribbons of light stream along it, petals tumble in it, and with her umbrella
// up it carries Tansy from one end to the other. She can lean about inside it, and fold the umbrella to drop out.
import * as THREE from 'three';
import { U, glowSprite } from './gfx.js';
import { V, TAU, clamp, lerp, damp, smooth, hyp } from './util.js';
const N = 200, A = V(), B = V(), M = new THREE.Object3D(), UP = V(0, 1, 0);
const VS = 'attribute vec3 aT;attribute vec4 aS;varying vec4 v;varying float vD;void main(){v=aS;vec3 p=position;vec3 d=normalize(cameraPosition-p);vec3 s=cross(aT,d);s/=max(length(s),.05);float dist=length(cameraPosition-p);p+=s*aS.y*abs(aS.w)*(1.+dist*.022);vD=dist;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}';
// Each streak is a comet: fine at the tail, full at the head, so it always shows which way it is going
const FS = 'varying vec4 v;varying float vD;uniform float uTime,uOn,uLen,uV,uFar;uniform vec3 uA,uB;void main(){float n=max(1.,floor(uLen/9.));float f=fract(v.x*n-uTime*uV/9.+v.z);float a=smoothstep(0.,.72,f)*smoothstep(1.,.95,f);float e=abs(v.y);float body=smoothstep(a+.02,a*.35,e)*step(.02,a);float ends=smoothstep(0.,.03,v.x)*smoothstep(1.,.93,v.x);float o=body*ends*(.18+.82*a*a)*uOn*smoothstep(3.,11.,vD)*smoothstep(mix(24.,95.,uFar),mix(9.,48.,uFar),vD)*mix(.6,1.,uFar);if(o<.012)discard;vec3 c=mix(mix(uA,uB,fract(v.z*3.7))*.80,vec3(.80,.83,.86),smoothstep(.45,1.,a)*(1.-e*.6));gl_FragColor=vec4(c,o*.66);}';
const petalG = (() => { const g = new THREE.PlaneGeometry(.20, .13, 4, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .10, y = p.getY(i) / .065; p.setXYZ(i, p.getX(i), p.getY(i) * Math.sqrt(Math.max(.02, 1 - x * x * .92)), .035 * x * x - .02 * y * y); } g.computeVertexNormals(); return g; })();
export class Wind {
  constructor(g) { this.g = g; this.s = []; }
  // pts: where it goes. r: how wide. v: how fast. swirl: where it starts there is an eddy to show the way in
  add(pts, { r = 2.4, v = 10, a = '#8fe6ff', b = '#ffd0ec', petals = ['#ffb3d1', '#ffe9f2', '#ffd98a'], swirl = true, n = 15, on = 1 } = {}) {
    const g = this.g, c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'centripetal'), len = c.getLength(), P = c.getSpacedPoints(N), T = P.map((_, i) => c.getTangentAt(i / N)), X = [], Y = [];
    // A frame that never twists suddenly, carried along the path
    let x = V().crossVectors(T[0], Math.abs(T[0].y) > .9 ? V(1, 0, 0) : UP).normalize(); for (let i = 0; i <= N; i++) { x = x.clone().addScaledVector(T[i], -x.dot(T[i])).normalize(); X.push(x); Y.push(V().crossVectors(T[i], x)); }
    const S = { c, len, P, T, X, Y, r, v, on, k: on, uOn: { value: on }, i: this.s.length }, pos = [], tan = [], as = [], ix = [];
    const strip = (at, m, seed, w) => { const b = pos.length / 3, q = []; for (let i = 0; i <= m; i++) q.push(at(i / m)); for (let i = 0; i <= m; i++) { const t = A.subVectors(q[Math.min(m, i + 1)], q[Math.max(0, i - 1)]).normalize(); for (const s of [-1, 1]) { pos.push(q[i].x, q[i].y, q[i].z); tan.push(t.x, t.y, t.z); as.push(i / m, s, seed, w); } } for (let i = 0; i < m; i++) { const o = b + i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } };
    const at = (u, rad, an) => { const f = clamp(u) * N, i = Math.min(N - 1, f | 0), k = f - i, o = V().lerpVectors(P[i], P[i + 1], k); return o.addScaledVector(B.lerpVectors(X[i], X[i + 1], k), Math.cos(an) * rad).addScaledVector(B.lerpVectors(Y[i], Y[i + 1], k), Math.sin(an) * rad); }; S.at = at;
    for (let i = 0; i < n; i++) { const h = (i * .618) % 1, rad = r * lerp(.28, 1, Math.sqrt((i + .5) / n)), tw = lerp(1.2, 2.6, h) * (i % 2 ? 1 : .8) * len / 40; strip(u => at(u, rad * (1 + .10 * Math.sin(u * 20 + i)), i * 2.4 + u * tw * TAU * .5), 190, h, lerp(.026, .062, (i * .37) % 1)); }
    if (swirl) for (let i = 0; i < 5; i++) { const h = (i * .618 + .3) % 1; strip(u => { const a = i / 5 * TAU + u * TAU * 1.6, rr = lerp(r * 1.75, r * .75, u); return V(P[0].x + Math.cos(a) * rr, P[0].y - .55 + u * 3.4, P[0].z + Math.sin(a) * rr); }, 72, h, .045); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aT', new THREE.Float32BufferAttribute(tan, 3)); geo.setAttribute('aS', new THREE.Float32BufferAttribute(as, 4)); geo.setIndex(ix);
    const m = S.m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uOn: S.uOn, uFar: this.far ||= { value: 0 }, uLen: { value: len }, uV: { value: v * 1.25 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 6; g.add(m);
    const np = Math.round(len * .75), pm = S.pm = new THREE.InstancedMesh(petalG, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }), np); pm.frustumCulled = false; const cc = new THREE.Color(); S.q = Array.from({ length: np }, (_, i) => { pm.setColorAt(i, cc.set(petals[i % petals.length])); return { u: (i * .618) % 1, r: r * Math.sqrt(((i * .377) % 1)) * .95, a: i * 2.4, w: .8 + (i * .29) % 1, s: .8 + (i * .47) % .8 }; }); g.add(pm);
    if (swirl) { const gl = S.gl = glowSprite(a, r * 2.4, .3); gl.position.copy(P[0]); g.add(gl); }
    this.s.push(S); return S;
  }
  // Is this point in the wind? A stream you are already in holds on to you a little longer. Returns how far along and where the middle is
  find(p, cur) {
    let best = null; for (const s of this.s) { if (s.k < .5) continue; let bi = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const q = s.P[i], d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; bi = i; } } const u = bi / N, R = s.r * (cur === s ? 1.7 : u < .12 ? 1.35 : 1); if (u > .985 || bd > R * R) continue; if (!best || cur === s) best = { s, u, i: bi, d: Math.sqrt(bd) }; if (cur === s) break; } return best;
  }
  update(dt) {
    const g = this.g, c = g.gfx.cam.position, t = g.t; /* From afar the winds only show while she is actually flying them; otherwise they stay a local surprise */ (this.far ||= { value: 0 }).value = damp(this.far.value, !g.roam || g.pl?.windy || g.pl?.glide ? 1 : 0, 1.5, dt); for (const s of this.s) {
      s.k = damp(s.k, s.on, 2.2, dt); s.uOn.value = s.k; s.m.visible = s.pm.visible = s.k > .02; if (s.gl) s.gl.material.opacity = .28 * s.k * (.75 + .25 * Math.sin(t * 3)); if (!s.m.visible) continue;
      const mid = s.P[N >> 1], distance = hyp(mid.x - c.x, mid.z - c.z);
      if (distance > 130) { s.pm.visible = false; continue; }
      const fade = g.cut || g.cam.shot ? smooth(130, 100, distance) : 1;
      s.pm.material.opacity = clamp(s.k * 1.3 - .2) * fade;
      s.q.forEach((q, i) => { q.u += dt * s.v * q.w / s.len; if (q.u > 1) q.u -= 1; const o = s.at(q.u, q.r, q.a + q.u * 5), e = smooth(0, .06, q.u) * smooth(1, .90, q.u) * smooth(1.6, 4, o.distanceTo(c)); M.position.copy(o); M.rotation.set(t * 2.3 * q.w + i, t * 3.1 * q.s + i * 2, t * 1.7 + i); M.scale.setScalar(q.s * 1.5 * e + .001); M.updateMatrix(); s.pm.setMatrixAt(i, M.matrix); }); s.pm.instanceMatrix.needsUpdate = true;
    }
  }
}
// The four winds over the lily pond. Each sets her down a hop away from where the next begins, and the last one ends in the garden
export const POND_WINDS = [
  [[-19.5, .9, -154.5], [-19.3, 6, -154.4], [-16, 11.6, -153.4], [-8.6, 14, -153], [0, 12.6, -157.4], [8, 9.6, -163], [16.5, 6.8, -167.4], [23.5, 4, -170], [26, 2.2, -170.5]],
  [[35, .9, -166], [35.4, 5.5, -165.6], [38.6, 10.6, -162.6], [44, 12.4, -156], [47.2, 10.6, -149], [45.6, 6.6, -142.8], [42, 3.4, -139.6], [41, 2.0, -139]],
  [[34, .9, -132], [33.6, 6, -131.8], [30.6, 11, -128.8], [25.4, 10.4, -125.8], [20.6, 5.6, -127.6], [16.4, 6.2, -132], [12.4, 11.6, -134.4], [7.6, 11.4, -133.6], [4, 5.6, -132.2], [3, 2.0, -132]],
  [[-5, .9, -138], [-5.2, 6.4, -138.2], [-1, 12.4, -139.8], [8, 16, -138.4], [20, 17.4, -136], [31, 16.4, -141.6], [34, 14.6, -152], [27, 13, -161.6], [15, 11.6, -160.6], [8.6, 10.2, -151], [13, 8.8, -141.8], [22.6, 7.6, -141.4], [26.6, 6.6, -148.4], [22, 5.4, -152.4], [19.4, 4.4, -149.6]],
];
