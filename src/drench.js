// A lily leaf that has been filling up with rain for an hour, and the person underneath it
import * as THREE from 'three';
import { mesh, U } from './gfx.js';
import { V, TAU, clamp, damp, lerp, smooth } from './util.js';
const R = Math.random;
// Proper drops: little beads of glass that stretch out when they are going fast, and hop once where they land
export class Drops {
  constructor(g, n = 260, stay) {
    this.g = g; this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ p: V(), v: V(), l: 0, s: 1, y: -99 })); const q = new THREE.SphereGeometry(1, 8, 6), m = this.m = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 vN2,vE; void main(){ mat4 i=modelMatrix*instanceMatrix; vec4 m=viewMatrix*i*vec4(position,1.); vN2=normalize(mat3(viewMatrix)*mat3(i)*normal); vE=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 vN2,vE; void main(){ vec3 n=normalize(vN2); float f=1.-abs(dot(n,vE)); float s=smoothstep(.86,.97,dot(n,normalize(vec3(-.4,.75,.55)))); vec3 c=mix(vec3(.62,.86,1.02),vec3(.30,.52,.86),smoothstep(.25,.95,f)); c=mix(c,vec3(1.5),s); gl_FragColor=vec4(c,mix(.62,.95,f)+s*.3); }' }), n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); this.U = V(0, 1, 0); this.M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, this.M); stay ? stay.add(m) : g.add(m);
  }
  add(p, v, s, y = -99, l = 1.2) { const o = this.d[this.i = (this.i + 1) % this.n]; o.p.copy(p); o.v.copy(v); o.s = s; o.l = l; o.y = y; }
  upd(dt) { const { M, Q, S } = this; this.d.forEach((o, i) => { if (o.l <= 0 && !o.on) return; o.l -= dt; o.v.y -= 9.2 * dt; o.p.addScaledVector(o.v, dt); const hit = o.p.y < o.y; if (hit && o.l > 0) { if (o.s > .011 && R() < .5) { o.p.y = o.y; o.v.set((R() - .5) * 1.1, .7 + R() * .7, (R() - .5) * 1.1); o.s *= .55; } else o.l = 0; } o.on = o.l > 0; const sp = o.v.length(), k = o.on ? o.s * Math.min(1, o.l * 5) : 0; Q.setFromUnitVectors(this.U, S.copy(o.v).multiplyScalar(1 / Math.max(sp, .01))); const e = 1 + Math.min(2.2, sp * .42); M.compose(o.p, Q, S.set(k / Math.sqrt(e), k * e, k / Math.sqrt(e))); this.m.setMatrixAt(i, M); }); this.m.instanceMatrix.needsUpdate = true; }
}
// The first drops take 0.30 s to cross the lip and fall to the hair.
// Use the same travel time for the stream front, its tail and the reaction.
const FLIGHT = .30, DRAIN = .76;
const streamVertex = `
  uniform vec3 uA,uB;
  uniform float uT,uH,uE;
  varying vec3 vN2,vE;
  varying float vK,vA;
  void main(){
    // Each ring represents an age of the flow. Move both ends of the mesh,
    // so nothing is ever drawn through the head or underneath the leaf.
    float k=mix(uE,uH,-position.y);
    vK=k;
    vA=uv.x*6.2831853;
    vec3 p=mix(uA,uB,vec3(k,k*(.36+.64*k),k));
    float pulse=1.+.10*sin(vA*3.+k*9.-uT*21.)+.08*sin(vA*5.-k*12.+uT*19.);
    float r=mix(.092,.050,k)+.029*smoothstep(.82,1.,k);
    float tip=1.-smoothstep(.79,1.,-position.y)*(1.-smoothstep(.88,1.,uH));
    float tail=mix(1.,smoothstep(0.,.30,-position.y),smoothstep(0.,.13,uE));
    p.xz+=position.xz*r*pulse*tip*tail;
    vec4 m=modelViewMatrix*vec4(p,1.);
    vN2=normalize(normalMatrix*vec3(position.x,0.,position.z));
    vE=normalize(-m.xyz);
    gl_Position=projectionMatrix*m;
  }`;
const streamFragment = `
  uniform float uT,uE;
  varying vec3 vN2,vE;
  varying float vK,vA;
  void main(){
    float streak=.5+.5*sin(vA*8.+sin(vK*7.-uT*14.)*1.2);
    streak*=.7+.3*sin(vK*21.-uT*37.+vA*4.);
    float rim=pow(max(0.,1.-abs(dot(normalize(vN2),normalize(vE)))),1.5);
    float shine=smoothstep(.63,.93,streak);
    vec3 c=mix(vec3(.25,.58,.77),vec3(.68,.88,1.),streak*.45+rim*.55)+vec3(.38)*shine;
    gl_FragColor=vec4(c,(.41+.28*rim+.25*shine)*(1.-smoothstep(.74,1.,uE)));
  }`;
export class Drench {
  constructor(g, leaf) {
    this.g = g;
    this.leaf = leaf;
    this.y0 = leaf.position.y;
    this.sag = this.tip = this.sg = this.wP = this.dr = this.spray = 0;
    this.t = 0;
    this.w = [];
    this.dp = new Drops(g);
    // Water standing in the leaf: a bulging, wobbling, shining puddle
    const N = 40, M = 8, P = [], ix = []; for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) P.push(Math.cos(j / N * TAU) * i / M, 0, Math.sin(j / N * TAU) * i / M); for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(ix);
    const u = this.u = { uT: U.uTime, uV: { value: 1 }, uS: { value: 0 }, uTip: { value: 0 } }, sm = 'float s3(vec3 p){return sin(p.x*9.+p.y*3.)*sin(p.z*8.-p.y*4.);} ';
    this.pool = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `uniform float uT,uV,uS,uTip;varying vec3 vN2,vE;varying float vR; ${sm} float h(vec2 p){ float r=length(p); return (1.-r*r)*.115*uV+(.011+.02*uS)*sin(p.x*7.+uT*7.)*(1.-r)*uV+(.008+.02*uS)*sin(p.y*9.-uT*8.3)*(1.-r)*uV; } void main(){ vec2 p=position.xz; float e=.02; vec3 n=normalize(vec3(h(p)-h(p+vec2(e,0.)),e,h(p)-h(p+vec2(0.,e)))); float rad=.5*sqrt(uV);
      float z=p.y*rad+uTip*(.645-rad);
      vec3 q=vec3(p.x*rad,.014+h(p)+.055*smoothstep(.46,.61,z),z); vec4 m=modelViewMatrix*vec4(q,1.); vN2=normalize(normalMatrix*n); vE=normalize(-m.xyz); vR=length(p); gl_Position=projectionMatrix*m; }`, fragmentShader: 'varying vec3 vN2,vE;varying float vR; void main(){ vec3 n=normalize(vN2); float f=pow(1.-abs(dot(n,vE)),2.); float s=pow(max(0.,dot(reflect(-vE,n),normalize(vec3(.3,.8,.35)))),40.); vec3 c=mix(vec3(.30,.62,.80),vec3(.86,.96,1.05),f)+s*1.4+smoothstep(.90,.99,vR)*.25; gl_FragColor=vec4(c,mix(.50,.92,f)+s); }' })); leaf.add(this.pool);
    const tube = new THREE.CylinderGeometry(1, 1, 1, 16, 18, true);
    tube.translate(0, -.5, 0);
    this.fu = { uT: U.uTime, uA: { value: V() }, uB: { value: V() }, uH: { value: 0 }, uE: { value: 0 } };
    this.fall = new THREE.Mesh(tube, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.fu,
      vertexShader: streamVertex, fragmentShader: streamFragment
    }));
    this.fall.frustumCulled = this.fall.visible = false;
    g.add(this.fall);
    g.each(dt => this.upd(dt));
  }
  pour(actor) { this.actor = actor; }
  get hit() { return this.t >= FLIGHT - 1e-6; }
  upd(dt) {
    const g = this.g, L = this.leaf;
    if (L) {
      if (this.actor) this.t += dt;
      const t = this.t;
      this.tip = damp(this.tip, this.actor && t < .94 ? 1 : 0, t < .94 ? 13 : 5, dt);
      this.sg = damp(this.sg, t > .8 ? 0 : this.sag, 4, dt);
      this.wP += dt * (2.2 + this.sg * 3);
      this.u.uS.value = damp(this.u.uS.value, Math.min(1, this.sg * .5), 3, dt);
      L.rotation.x = this.sg * .10 + this.tip * .60 + Math.sin(this.wP) * (.02 + this.sg * .012) * (1 - this.tip);
      L.position.y = this.y0 - this.sg * .035;
      if (this.actor && t < 1.45 && this.fall.parent) {
        this.u.uTip.value = smooth(0, .095, t);
        this.u.uV.value = 1 - smooth(.04, DRAIN, t);
        this.pool.visible = this.u.uV.value > .001;
        const F = this.fu, p = this.actor;
        F.uH.value = clamp((t - .045) / (FLIGHT - .045));
        F.uE.value = clamp((t - DRAIN) / (FLIGHT - .045));
        this.fall.visible = F.uH.value > F.uE.value;
        // The head pivot is at the neck. Sample the scaled, tilted crown
        // after the pose update, including Juniper's flinch at impact.
        L.localToWorld(F.uA.value.set(0, .062, .52 + .116 * this.u.uTip.value));
        const hit = p.J.head.localToWorld(F.uB.value.set(0, p.HY + 1.31 * p.o.HR, 0));
        if (this.hit && this.fall.visible) {
          // An outward burst and a lighter cascade. Keep the drop count per
          // second independent of refresh rate, using the existing pool.
          const age = t - FLIGHT, y = p.root.position.y + .01;
          this.spray += dt * (190 + 180 * (1 - smooth(0, .12, age))) * (1 - smooth(.42, .72, age));
          while (this.spray >= 1) {
            this.spray--;
            const a = R() * TAU, x = Math.cos(a), z = Math.sin(a), speed = .62 + R() * 1.40;
            const rise = R() * (age < .12 ? 2.1 : 1.25);
            this.dp.add(V(hit.x + .075 * x, hit.y, hit.z + .075 * z),
              V(x * speed, rise, z * speed), .008 + R() * .015, y);
          }
        }
        if (this.hit && t < 1.4 && t > .78 && R() < dt * 13) {
          g.fx.splash(V(hit.x + (R() - .5) * .85, p.root.position.y + .02, hit.z + (R() - .5) * .85), 3);
        }
      }
    }
    this.dp.upd(dt);
    // Whoever is wet goes on dripping, from the ends of the hair, the nose, the elbows and the hem
    for (const w of this.w) { const p = w.p; w.k = damp(w.k, w.to, w.to ? 9 : .35, dt);  if ((w.dr = (w.dr || 0) - dt * w.k * w.rate) < 0) { w.dr = .05 + R() * .05; const h = p.J.head.getWorldPosition(V()), a = R() * TAU, k = R(); const at = k < .6 ? h.clone().add(V(Math.cos(a) * p.o.HR * 1.05, -p.o.HR * (.1 + R() * .7), Math.sin(a) * p.o.HR * 1.05)) : k < .8 ? p.palm(R() < .5 ? 'L' : 'R') : p.root.position.clone().add(V(Math.cos(a) * .26, .42, Math.sin(a) * .26)); this.dp.add(at, V(0, -.25, 0), .007 + R() * .007, p.root.position.y + .01); } w.rate = damp(w.rate, 1.2, .5, dt); }
  }
  // Hair and coat go dark and heavy
  wet(p, k) { this.w.push({ p, k: 0, to: k, rate: 5 }); this.g.soak.force(p, k); }
  // Quick little clouds: it is cold enough to see her breath
  breath(dt, a) { if ((this.dr -= dt) > 0) return; this.dr = .62; const p = a.p, r = p.o.HR;
    const h = p.J.head.localToWorld(V(0, p.HY - .54 * r, -1.03 * r));
    const f = V(0, 0, -1).transformDirection(p.J.head.matrixWorld);
    const s = V(1, 0, 0).transformDirection(p.J.head.matrixWorld);
    for (let i = 0; i < 10; i++) this.g.fx.add(h.clone().add(V((R() - .5) * .03, (R() - .5) * .02, (R() - .5) * .03)), f.clone().multiplyScalar(.12 + R() * .22).addScaledVector(s, .30 + R() * .45).add(V((R() - .5) * .10, .02 + R() * .16, (R() - .5) * .10)), .5 + R() * .5, .10 + R() * .10, [.80, .90, 1.05, .055], -.12, .9); }
  // The dancing dries her off; the leaf and its water can go
  free() {
    this.g.drop(this.fall);
    this.actor = null;
    this.leaf = null;
    for (const w of this.w) w.to = .35;
  }
}
