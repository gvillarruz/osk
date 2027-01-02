// The top side of the clouds, on a clear morning: an ocean with nothing in it. Great soft heads of cloud, lit low from one side, that open when something
// swims along the top of them and close up again behind it
import * as THREE from 'three';
import { U, GLSL, tex } from './gfx.js';
import { V, clamp, lerp, smooth, hyp, TAU } from './util.js';
const N = 512, BODIES = 8;
// Three layers of the same heap of cloud, each finer than the last, and turned, so that it never comes round again. Metres across, and metres high
const LA = 236, HA = 30, LB = 71, HB = 6.5, LC = 980, HC = 26, CA = .8253, SA = .5646;
// Heaps on heaps of round heads. Worked out once, at the start: height, which way it slopes, and the height with all the small ones left out
const BAKE = `
vec2 hh(vec2 p){ return vec2(h21(p),h21(p+17.31)); }
float heads(vec2 u,float n,float sd,float deep){ vec2 p=u*n,i=floor(p),f=p-i; float m=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),c=mod(i+g,n)+sd; vec2 d=g+hh(c)*.86+.07-f; float r=.56+.52*h21(c+5.7),v=max(0.,1.-dot(d,d)/(r*r)); m=max(m,pow(v,deep)*(r*.72+.24)); } return m; }
float big(vec2 u){ return heads(u,3.,1.,.8)*.62+heads(u,7.,31.,.72)*.38; }
float H(vec2 u){ vec2 w=u+(vec2(heads(u,5.,77.,1.),heads(u,5.,99.,1.))-.5)*.022; float b=big(w); return b*.70+heads(w,15.,3.,.66)*.17+heads(w+.013,33.,9.,.66)*.082+heads(w,70.,13.,.7)*.042; }`;
let BK = null;
function bake(r) {
  if (BK) return BK; const rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: GLSL + BAKE + `varying vec2 v;void main(){ float e=1./${N}.,a=H(v); gl_FragColor=vec4(a,(H(v+vec2(e,0.))-a)/e*.030+.5,(H(v+vec2(0.,e))-a)/e*.030+.5,big(v)); }` }));
  q.frustumCulled = false; sc.add(q); const was = r.getRenderTarget(); r.setRenderTarget(rt); r.render(sc, new THREE.Camera()); const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(was); q.geometry.dispose(); q.material.dispose();
  // The same shape for whoever is flying over it, and a much blurred one for the long swell
  const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = px[i * 4] / 255; const M = 16, k = N / M, lo = new Float32Array(M * M); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) lo[(y / k | 0) * M + (x / k | 0)] += h[y * N + x] / (k * k); return BK = { tex: rt.texture, h, lo };
}
const pick = (a, n, u, v) => { u = (u - Math.floor(u)) * n - .5; v = (v - Math.floor(v)) * n - .5; const x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, q = (i, j) => a[((j + n) % n) * n + ((i + n) % n)]; return lerp(lerp(q(x, y), q(x + 1, y), f), lerp(q(x, y + 1), q(x + 1, y + 1), f), g); };
const HEAD = `uniform sampler2D tH;uniform vec4 isle,bod[${BODIES}],way[${BODIES}];uniform float y0;uniform vec2 drift;
vec2 uA(vec2 p){ return (p+drift)/${LA}.; } vec2 uB(vec2 p){ p+=drift*1.6; return vec2(p.x*${CA}-p.y*${SA},p.x*${SA}+p.y*${CA})/${LB}.+.37; } vec2 uC(vec2 p){ return (p+drift*.4)/${LC}.+.21; }
float shore(vec2 p){ return isle.w<=0.?1.:smoothstep(isle.w+3.,isle.w+62.,distance(p,isle.xy)); }
// What each of them leaves behind it: a long soft trough, with the cloud heaped up either side, bending the way it came
float wake(vec2 p){ float s=0.; for(int i=0;i<${BODIES};i++){ vec4 b=bod[i],w=way[i]; if(b.w<=.01) continue; vec2 d=p-b.xy,rt=vec2(-w.y,w.x); float f=-dot(d,w.xy),r=dot(d,rt),fd=1.; if(abs(w.z)>.016){ float R=1./w.z,Q=abs(R); vec2 q=d-rt*R; r=length(q)-Q; f=atan(-dot(q,w.xy),-dot(q,rt)*sign(R)); if(f<-.45) f+=6.2831853; fd=1.-smoothstep(3.4,5.6,f); f*=Q; } else r-=w.z*f*f*.5; if(f<-b.z*2.||f>120.) continue; float a=b.z*(1.+max(f,0.)*.022),q=r/a; s+=b.w*fd*smoothstep(-b.z*1.2,b.z*.7,f)*exp(-max(f,0.)*.024)*(exp(-q*q*1.5)*1.25-exp(-(abs(q)-1.75)*(abs(q)-1.75)*2.6)*.36); } return clamp(s,-.55,2.2); }
float top(vec2 p,float lod){ return ((textureLod(tH,uA(p),lod).r*${HA}.+textureLod(tH,uB(p),lod).r*${HB.toFixed(1)})*shore(p)+textureLod(tH,uC(p),5.).r*${HC}.); }`;
// Square rings of successively larger cells. Share an edge with the
// next ring at 16, 32, ... 512 metres. Y stores the cell spacing here.
const RADIUS = 32;
export function cloudGrid() {
  const points = [], indices = [];
  for (let size = .5; size <= 32; size *= 2) {
    const side = RADIUS * 2 + 1, base = points.length / 3;
    for (let z = -RADIUS; z <= RADIUS; z++) for (let x = -RADIUS; x <= RADIUS; x++) {
      points.push(x, size, z);
      if (x === RADIUS || z === RADIUS) continue;
      if (size > .5 && Math.max(Math.abs(x + .5), Math.abs(z + .5)) < RADIUS / 2) continue;
      const a = base + (z + RADIUS) * side + x + RADIUS, b = a + side;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  return geometry;
}

export class CloudSea {
  constructor(g, y0 = 104) {
    this.g = g; this.y0 = y0; this.B = bake(g.gfx.r); const u = this.u = { ...U, tH: { value: this.B.tex }, y0: { value: y0 }, isle: { value: new THREE.Vector4(0, 0, 0, 0) }, drift: { value: new THREE.Vector2() }, bod: { value: Array.from({ length: BODIES }, () => new THREE.Vector4()) }, way: { value: Array.from({ length: BODIES }, () => new THREE.Vector4(0, 1, 0, 0)) }, cA: { value: new THREE.Color('#ffe8de') }, cB: { value: new THREE.Color('#edabcc') }, cC: { value: new THREE.Color('#6562bc') } };
    const G = cloudGrid();
    this.m = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
      vertexShader: GLSL + HEAD + `varying vec3 wp;
        void main(){
          // Anchor samples to the world. At the outer edge collapse odd
          // vertices onto the next lattice before recycling a row.
          float cell=position.y;
          vec2 eye=cameraPosition.xz/cell;
          vec2 grid=floor(eye)+position.xz;
          vec2 d=abs(grid-eye);
          float morph=smoothstep(${RADIUS-9}.,${RADIUS-2}.,max(d.x,d.y));
          vec2 p=cell*(grid-mod(grid,2.)*morph);
          float r=length(p-cameraPosition.xz);
          float h=top(p,clamp(log2(r*.035+.001),0.,4.))-wake(p)*2.6;
          wp=vec3(p.x,y0+h,p.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
        }`,
      fragmentShader: GLSL + HEAD + `varying vec3 wp;uniform vec3 cA,cB,cC;void main(){ vec2 p=wp.xz; float sh=shore(p),dist=length(wp-cameraPosition);
        vec4 a=texture2D(tH,uA(p)),b=texture2D(tH,uB(p)); { vec4 a2=texture2D(tH,uA(p),2.6),b2=texture2D(tH,uB(p),2.); a=mix(a,a2,.52); b=mix(b,b2,.45); } vec2 ga=(a.yz-.5)/.030*${(HA / LA).toFixed(5)},gb=(b.yz-.5)/.030*${(HB / LB).toFixed(5)}; gb=vec2(gb.x*${CA}+gb.y*${SA},-gb.x*${SA}+gb.y*${CA});
        vec2 pd=p+vec2(3.1,-7.7); vec4 d=texture2D(tH,pd/23.); vec2 gd=(d.yz-.5)/.030*.034*smoothstep(150.,20.,dist);
        float e=.8,k0=wake(p); vec2 gk=vec2(wake(p+vec2(e,0.))-k0,wake(p+vec2(0.,e))-k0)/e*2.6; vec2 gr=(ga+gb)*sh+gd-gk;
        vec3 n=normalize(vec3(-gr.x,1.,-gr.y)),L=uSunDir; float l=dot(n,L);
        // One head of cloud puts the next in shade, and the edge of the shade is soft
        float h=(a.r*${HA}.+b.r*${HB.toFixed(1)})*sh+textureLod(tH,uC(p),5.).r*${HC}.-k0*2.6;
        float hx=max(.001,length(L.xz)),s1=top(p+L.xz/hx*8.,0.)-h-8.*L.y/hx,s2=top(p+L.xz/hx*19.,1.)-h-19.*L.y/hx,s3=top(p+L.xz/hx*42.,1.)-h-42.*L.y/hx; float shd=smoothstep(3.6,-3.4,s1)*smoothstep(6.,-5.,s2)*mix(.35,1.,smoothstep(8.,-6.,s3));
        float lit=clamp(l*.80+.24,0.,1.)*mix(.30,1.,shd); float hollow=smoothstep(.05,.62,a.r*.72+b.r*.34-k0*.25);
        vec3 c=mix(cC,cB,smoothstep(.06,.30,lit+.08*hollow)); c=mix(c,mix(cB,cA,.70),smoothstep(.20,.42,lit)); c=mix(c,cA,smoothstep(.44,.80,lit)); c=mix(c,mix(cC,cB,.45),(1.-hollow)*.50); c=mix(c,cB,(1.-smoothstep(.30,.86,a.r*.80+b.r*.36))*.46);
        // Thin at the edges, so the sun comes through them
        vec3 vd=normalize(wp-cameraPosition); float sd=max(dot(vd,L),0.),thin=pow(1.-abs(dot(vd,n)),3.); c+=uFogSun*(pow(sd,5.)*thin*.42+pow(sd,2.)*thin*.10);
        // The rays comb light into the hollows. Use the same troughs
        // that displace the clouds, including the arcs in the wheel.
        float trail=smoothstep(.03,.53,k0);
        float foam=smoothstep(.015,.19,-k0);
        c=mix(c,vec3(.068,.37,.59),trail*.70);
        c+=vec3(.12,.60,.58)*trail*(.4+d.r)+vec3(.94,.56,.15)*foam*.60;
        c=mix(c,mix(uFogCol,uFogSun,pow(sd,4.)),smoothstep(260.,1050.,dist)*.86); gl_FragColor=vec4(safe3(c*(uSunCol*.24+.66)),1.); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = -3; g.add(this.m); this.t = 0; this.puffs = new Puffs(g, this.u); this.on(false); this.upd = g.each(dt => this.update(dt));
  }
  on(v) { this.m.visible = this.puffs.m.visible = v; this.live = v; if (!v) this.puffs.clear(); }
  top(x, z) { const { h, lo } = this.B, D = this.u.drift.value, I = this.u.isle.value, sh = I.w <= 0 ? 1 : smooth(I.w + 3, I.w + 62, hyp(x - I.x, z - I.y)), a = x + D.x, b = z + D.y, c = x + D.x * 1.6, d = z + D.y * 1.6; return this.y0 + (pick(h, N, a / LA, b / LA) * HA + pick(h, N, (c * CA - d * SA) / LB + .37, (c * SA + d * CA) / LB + .37) * HB) * sh + pick(this.B.lo, 16, (x + D.x * .4) / LC + .21, (z + D.y * .4) / LC + .21) * HC; }
  // Nobody can see the ground from up here, so there is no need to paint it
  world(v) {
    if (v) { for (const [m, k] of this.hid || []) m.layers.mask = k; this.hid = null; return; } if (this.hid) return; const L = this.hid = [], s = new THREE.Sphere(), keep = new Set([this.m, this.puffs.m, this.g.sky.dome]); this.g.scene.updateMatrixWorld();
    for (const c of this.g.scene.children) { if (keep.has(c) || c.isLight) continue; let top = -1e9, wide = 0; c.traverse(m => { if (!m.geometry) return; if (m.isInstancedMesh) { if (!m.boundingSphere) m.computeBoundingSphere(); s.copy(m.boundingSphere); } else { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); s.copy(m.geometry.boundingSphere); } s.applyMatrix4(m.matrixWorld); const t = s.center.y + s.radius; if (t > top) top = t; if (s.radius > wide) wide = s.radius; }); if (top < this.y0 - 8 && top > -1e8 || wide > 380 || c === this.g.ter?.group) c.traverse(m => { L.push([m, m.layers.mask]); m.layers.mask = 0; }); }
  }
  // Who is swimming through it just now: where, which way, how wide, how deep, and how hard they are turning
  body(i, p, yaw, wide, deep, turn = 0) { const b = this.u.bod.value[i], w = this.u.way.value[i]; b.set(p.x, p.z, wide, deep); w.set(-Math.sin(yaw), -Math.cos(yaw), turn, 0); }
  update(dt) { if (!this.live) return; this.t += dt; this.u.drift.value.set(this.t * .5, this.t * .22); this.puffs.update(dt); }
}
// Loose cloud, thrown up. Soft, lit from the same side as all the rest of it
class Puffs {
  constructor(g, u) {
    this.n = 420; this.i = 0; this.q = Array.from({ length: this.n }, () => ({ p: V(), v: V(), t: 9, l: 1, s: 1, g: 1, a: 1 })); const G = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); G.index = pl.index; G.setAttribute('position', pl.attributes.position); G.setAttribute('uv', pl.attributes.uv); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.C = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 2), 2).setUsage(THREE.DynamicDrawUsage); G.setAttribute('a', this.A); G.setAttribute('b', this.C); G.instanceCount = this.n;
    this.m = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: tex.puff } }, transparent: true, depthWrite: false,
      vertexShader: GLSL + 'attribute vec4 a;attribute vec2 b;varying vec2 vU;varying vec3 wp;varying float al,sd,sg;void main(){ vU=uv; sd=b.y; vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float c=cos(b.y*6.28),s=sin(b.y*6.28); vec2 q=vec2(c*position.x-s*position.y,s*position.x+c*position.y)*a.w; wp=a.xyz+r*q.x+u*q.y; sg=dot(normalize(r*q.x+u*q.y+.0001),uSunDir)*length(position.xy)*2.; al=b.x*smoothstep(.8,4.5,length(a.xyz-cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); if(b.x<=.003) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: GLSL + 'varying vec2 vU;varying vec3 wp;varying float al,sd,sg;uniform sampler2D map;uniform vec3 cA,cB,cC;void main(){ float a=texture2D(map,vU).a; a*=al*(.75+.5*vn(vU*5.+sd*40.)); if(a<.006) discard; vec3 c=mix(mix(cC,cB,.72),cA*1.06,smoothstep(-.55,.55,sg)); vec3 vd=normalize(wp-cameraPosition); float s=max(dot(vd,uSunDir),0.); c+=uFogSun*pow(s,5.)*.45; gl_FragColor=vec4(safe3(c*(uSunCol*.24+.66)),min(a,.96)); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; g.add(this.m);
  }
  clear() { for (const q of this.q) q.t = 99; this.C.array.fill(0); this.C.needsUpdate = true; }
  add(p, v, s, l = 2, a = .6, grow = 1.6) { const q = this.q[this.i = (this.i + 1) % this.n]; q.p.copy(p); q.v.copy(v); q.s = s; q.l = l; q.t = 0; q.a = a; q.g = grow; q.r = Math.random(); }
  // Straight up out of it, or back down in
  burst(p, n, r, up, dir = null, s = 2.4) { const o = V(), v = V(); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, k = Math.sqrt(Math.random()); o.set(p.x + Math.cos(a) * r * k, p.y + (Math.random() - .6) * 1.4, p.z + Math.sin(a) * r * k); v.set(Math.cos(a) * (1.4 + k * 3.4), up * (.35 + Math.random() * .9) * (1.15 - k * .6), Math.sin(a) * (1.4 + k * 3.4)); if (dir) v.addScaledVector(dir, .3 + Math.random() * .35); this.add(o, v, s * (.55 + Math.random() * .8), 1.7 + Math.random() * 1.5, .62, 1.9); } }
  update(dt) { const A = this.A.array, C = this.C.array; for (let i = 0; i < this.n; i++) { const q = this.q[i]; if (q.t >= q.l) { C[i * 2] = 0; continue; } q.t += dt; const u = clamp(q.t / q.l), d = Math.exp(-dt * 1.5); q.v.multiplyScalar(d); q.v.y -= dt * 1.5; q.p.addScaledVector(q.v, dt); A[i * 4] = q.p.x; A[i * 4 + 1] = q.p.y; A[i * 4 + 2] = q.p.z; A[i * 4 + 3] = q.s * (1 + (q.g - 1) * (1 - Math.pow(1 - u, 2))); C[i * 2] = q.a * smooth(0, .10, u) * (1 - smooth(.35, 1, u)); C[i * 2 + 1] = q.r + u * .05; } this.A.needsUpdate = this.C.needsUpdate = true; }
}
