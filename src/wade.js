// What water does when somebody walks about in it. Every foot that comes down throws up a little crown and leaves a ring behind it, a wave runs off both
// sides of whoever is pushing through, and if you stand still it settles round your legs and keeps very gently going
import * as THREE from 'three';
import { U, GLSL } from './gfx.js';
import { V, TAU, clamp, lerp, smooth, hyp } from './util.js';
import { fwd } from './player.js';
const R = Math.random;
// A crown: a thin wall of water that leans outwards, rises, tears along its edge into drops, and falls in again
export class Crowns {
  constructor(g, n = 14, op = 1) {
    this.n = n; this.i = 0; const c = new THREE.CylinderGeometry(1, .62, 1, 30, 5, true).translate(0, .5, 0), G = new THREE.InstancedBufferGeometry(); G.index = c.index; for (const k of ['position', 'uv']) G.setAttribute(k, c.attributes[k]);
    this.a = new Float32Array(n * 4).fill(-999); this.b = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.b.set([9, 1, 1, 0], i * 4); G.setAttribute('ca', new THREE.InstancedBufferAttribute(this.a, 4)); G.setAttribute('cb', new THREE.InstancedBufferAttribute(this.b, 4)); // place and width; age, life, height, which
    this.m = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: { ...U, op: { value: op } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 ca,cb;varying vec2 q;varying float k,s;varying vec3 W;void main(){ k=clamp(cb.x/cb.y,0.,1.); s=cb.w; q=uv; float a=uv.x*6.2832,e=1.-pow(1.-k,2.2),r=ca.w*mix(.30,1.,e)*(1.+.30*position.y*(1.-k*.4)+.07*sin(a*3.+s*9.)); float h=cb.z*sin(pow(k,.62)*3.1416)*position.y*(.72+.28*sin(a*5.+s*17.)+.16*sin(a*9.-s*5.)); W=ca.xyz+vec3(position.x/mix(.62,1.,position.y)*r,h,position.z/mix(.62,1.,position.y)*r); gl_Position=projectionMatrix*viewMatrix*vec4(W,1.); }', fragmentShader: GLSL + 'uniform float op;varying vec2 q;varying float k,s;varying vec3 W;void main(){ float a=q.x*6.2832; vec2 w=vec2(cos(a),sin(a)); float n=fb(w*2.6+vec2(s*7.,q.y*1.6-k*1.5)),m=vn(w*9.+vec2(s*3.,q.y*4.)); float edge=.98-.62*k-.55*(n-.5); float body=smoothstep(edge,edge-.10,q.y),rim=smoothstep(.16,.0,abs(q.y-edge+.05)); float drops=step(.80-.25*k,m)*smoothstep(1.,.5,q.y)*step(edge,q.y); float al=(body*(.30+.30*q.y)+rim*.75+drops*.8)*(1.-smoothstep(.62,1.,k))*op*mix(.45,1.,smoothstep(1.5,5.,distance(W,cameraPosition))+step(.99,op)); if(al<.02) discard; vec3 c=min(uAmb*.85+uSunCol*.55+.10,vec3(1.25)); gl_FragColor=vec4(safe3(fogged(c*mix(.80,1.06,rim+drops),W)),min(al,.92)); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; g.scene.add(this.m);
  }
  add(x, y, z, r, h, life) { const i = this.i = (this.i + 1) % this.n; this.a.set([x, y, z, r], i * 4); this.b.set([0, life, h, R()], i * 4); }
  update(dt) { let on = false; for (let i = 0; i < this.n; i++) { if (this.b[i * 4] < this.b[i * 4 + 1]) on = true; this.b[i * 4] += dt; } this.m.visible = on; if (on) { const q = this.m.geometry.attributes; q.ca.needsUpdate = q.cb.needsUpdate = true; } }
}
// Where the surface meets somebody: a thin bright edge that wobbles round them, with a little foam caught in it
const collar = g => { const u = { ...U, k: { value: 0 }, r: { value: .2 }, v: { value: 0 }, sd: { value: R() * 9 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 q;varying vec3 W;void main(){ q=position.xz; vec4 w=modelMatrix*vec4(position,1.); W=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: GLSL + 'uniform float k,r,v,sd;varying vec2 q;varying vec3 W;void main(){ float l=length(q),a=atan(q.y,q.x); if(l>1.) discard; vec2 w=vec2(cos(a),sin(a)); /* local -z is the way they are going */ float fr=smoothstep(.2,-1.,q.y/max(l,.01)),n=fb(w*1.9+vec2(sd,uTime*.55)),m=fb(q*5.+vec2(uTime*.3,-uTime*(.3+v*1.4))); float e=r*(1.+.20*(n-.5)*2.+.22*v*fr); float ring=smoothstep(.065,.0,abs(l-e))*(.55+.45*m),out2=smoothstep(.045,.0,abs(l-e*(1.55+.12*sin(uTime*2.1+n*5.))))*.34*smoothstep(.35,.65,n+.1); float tail=v*smoothstep(.55,.0,abs(abs(q.x)-(l-e)*.42-e*.6))*smoothstep(0.,.35,q.y)*smoothstep(1.,.35,l)*smoothstep(.42,.66,m)*.55; float al=(ring+out2+tail)*k*smoothstep(1.,.8,l); if(al<.01) discard; vec3 c=min(uAmb*.85+uSunCol*.55+.10,vec3(1.25)); gl_FragColor=vec4(safe3(fogged(c,W)),min(al,.9)); }' })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; g.scene.add(m); return { m, u }; };
export class Wading {
  constructor(g) { this.g = g; this.cr = new Crowns(g); this.co = [1, 1, 1, 1].map(() => collar(g)); this.w = [[g.pl, 1], [g.juni, 1.2], [g.gran, 1.2]].map(([a, s]) => ({ a, s, p: V(), d: 0, st: 0, side: 1, bow: 0, calm: 0, drip: 0, n: 0 })); this.o = { osk: true, s: 2.9, p: V(), d: 0, st: 0, side: 1, bow: 0, calm: 0, drip: 0, n: 0 }; }
  // How deep somebody's feet are. Nothing at all if they are on a boat, a bridge or a back
  depth(a) { return this.w.find(q => q.a === a)?.d || 0; }
  drop(x, y, z, v, s, l = .5) { const a = U.uAmb.value, c = U.uSunCol.value; this.g.fx.add(V(x, y, z), v, l, s, [Math.min(1.1, a.r * .9 + c.r * .35 + .15), Math.min(1.15, a.g * .9 + c.g * .35 + .2), Math.min(1.2, a.b * .9 + c.b * .35 + .25), .92], -11, .3); }
  splash(x, z, y, k, f, sp, s = 1) { // k: how hard
    const g = this.g, w = lerp(.16, .42, k) * s; this.cr.add(x, y - .01, z, w * 1.5, lerp(.10, .46, k) * s ** .7, lerp(.34, .62, k)); g.fx.ring(V(x, y, z), lerp(.55, 1.7, k) * s ** .8, lerp(1.0, 1.7, k)); const n = Math.round(lerp(4, 22, k) * Math.min(1.7, s ** .5));
    for (let i = 0; i < n; i++) { const e = R() * TAU, o = lerp(.5, 1.7, k) * (.4 + R()) * s ** .4; this.drop(x + Math.cos(e) * w * .6, y + .02, z + Math.sin(e) * w * .6, V(Math.cos(e) * o + f.x * sp * .35, lerp(1.1, 3.0, k) * (.5 + R() * .8) * s ** .3, Math.sin(e) * o + f.z * sp * .35), (.018 + R() * .030) * s ** .5, .35 + R() * .3 + k * .15); }
  }
  one(q, pos, yaw, ok, dt) {
    const g = this.g, W = g.water, top = W.top(pos.x, pos.z), d0 = q.d, D = ok ? clamp(top - pos.y, 0, 9) : 0; { const c = q.co, u = c.u, hip = smooth(.25, .55, D / q.s); u.k.value += ((D > .03 && D < 1.2 * q.s ? 1 : 0) - u.k.value) * Math.min(1, dt * 7); c.m.visible = u.k.value > .01; if (c.m.visible) { const R0 = (q.osk ? .46 : lerp(.105, .185, hip)) * q.s; c.m.position.set(pos.x, top + .018, pos.z); c.m.rotation.y = yaw; c.m.scale.setScalar(R0 * 3.2); u.r.value = 1 / 3.2; u.v.value += (clamp((q.sp || 0) / 4) - u.v.value) * Math.min(1, dt * 4); } } const dx = pos.x - q.p.x, dz = pos.z - q.p.z, l = hyp(dx, dz), vy = (pos.y - q.p.y) / Math.max(dt, .004); q.p.copy(pos); q.d = D; if (l > 2.5 || !ok) { q.d = D; q.sp = 0; return; } const sp = q.sp = lerp(q.sp || 0, l / Math.max(dt, .004), .25), f = fwd(yaw), s = q.s, me = q.a === g.pl;
    if (D < .03) { // out again, and dripping
      if (q.drip > 0 && d0 >= 0) { q.drip -= dt; if (R() < dt * 26 * q.drip / 2) { const e = R() * TAU; this.drop(pos.x + Math.cos(e) * .11 * s, pos.y + .10 + R() * .34 * s, pos.z + Math.sin(e) * .11 * s, V(f.x * sp * .4, -.2, f.z * sp * .4), .012 + R() * .012, .3); } } return; }
    q.drip = Math.min(2.4, q.drip + dt * 2); const big = q.osk ? 1 : 0;
    // Jumped in, or fell in
    if (d0 < .03 && vy < -2.2) { const k = clamp(-vy / 9, .3, 1); this.splash(pos.x, pos.z, top, k, f, 0, s * 1.15); g.fx.ring(V(pos.x, top, pos.z), 2.3 * s ** .6, 2.1); g.audio.s('splash', { v: lerp(.35, 1, k) * (me ? 1 : .5) }); q.st = 0; return; }
    const swim = D > .78 * (q.osk ? 2.2 : q.a.p.s || 1); if (sp > .35) {
      q.calm = .9;
      const run = smooth(3.4, 6, sp), walking = !q.osk && !swim;
      const hit = walking && q.a.footTime === q.a.p.t && q.lastStep !== q.a.footTime;
      q.st = walking ? 0 : q.st + l;
      if (hit || q.st > (q.osk ? 1.25 : lerp(.46, .95, run) * (.85 + .15 * s))) {
        q.st = 0;
        if (hit) q.lastStep = q.a.footTime;
        else q.side = -q.side;
        const b = (q.osk ? .62 : .085 * s) * q.side, a = (q.osk ? .8 : .16) * (.6 + run);
        const x = hit ? q.a.footprint.x : pos.x - f.z * b + f.x * a;
        const z = hit ? q.a.footprint.z : pos.z + f.x * b + f.z * a;
        const k = clamp(.10 + sp * .085 + run * .25, 0, 1) * (swim ? .6 : 1) * (1 - .35 * smooth(.35, .8, D) * (1 - big));
        this.splash(x, z, top, k, f, sp, q.osk ? 2.3 : s);
        if (swim && !q.osk) g.audio.s('stroke', { v: me ? .5 : .25 });
        else if (q.osk) g.audio.s('splash', { v: .22 });
      }
      // The wave in front, and the long one running off to each side
      q.bow -= dt * sp; if (q.bow < 0 && D > .07) { q.bow = .62 * s ** .5; g.fx.ring(V(pos.x - f.x * .1, top, pos.z - f.z * .1), lerp(.75, 1.5, smooth(1, 6, sp)) * s ** .7, 1.5); }
      if (D > .06) for (const e of [-1, 1]) if (R() < dt * (6 + sp * 9)) { const b = .10 * s * e * (.6 + R()), x = pos.x - f.z * b + f.x * .09 * s, z = pos.z + f.x * b + f.z * .09 * s; g.fx.add(V(x, top + .012, z), V(-f.z * e * (.5 + R() * .7) + f.x * sp * .45, .05 + R() * .5 * run, f.x * e * (.5 + R() * .7) + f.z * sp * .45), .4 + R() * .35, .014 + R() * .022, [1.0, 1.05, 1.1, .8], -.8, 2.6); } }
    else if ((q.calm -= dt) < 0) { q.calm = 1.5 + R() * 1.1; g.fx.ring(V(pos.x, top, pos.z), (.55 + R() * .2) * s ** .8, 2.2); }
  }
  update(dt) {
    const g = this.g, far = V(), near = p => far.copy(p).sub(g.gfx.cam.position).lengthSq() < 2500; this.cr.update(dt); if (dt <= 0) return;
    this.w.concat(this.o).forEach((q, i) => { q.co ||= this.co[i]; }); for (const q of this.w) { const a = q.a; this.one(q, a.pos, a.yaw, a.p.root.visible && near(a.pos) && !(a === g.pl && a.mode !== 'foot') && !(a === g.juni && (g.jRide || g.pl.mode === 'newt')) && !/glide|ride|fall|jump/.test(a.pose || ''), dt); }
    { const o = g.oskA; this.one(this.o, o.pos, o.yaw, g.osk.root.visible && near(o.pos) && g.pl.mode !== 'fly' && !g.oskScript, dt); }
  }
}
void smooth;
