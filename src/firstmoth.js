// The First Moth. Before there was a lighthouse there was a moth that nobody put a light on for. It has been looking ever since, and
// it has grown as big and as dark as all that time. Under the dark it is still the same moth: cream and rose and gold, like a paper lantern.
// Everything here has two states at once, and uL says how far each part of it has come back: left wing, right wing, body, face.
import * as THREE from 'three';
import { Flutter } from './flutter.js';
import { toon, mesh, place, merge, paint, tube, ball, canvas, glowSprite, tex, U, GLSL } from './gfx.js';
import { V, clamp, lerp, damp, smooth, hyp, rng, TAU, col } from './util.js';
import { fwd } from './player.js';
const PI = Math.PI, R = rng(4711), rr = (a, b) => a + (b - a) * R(), T0 = new THREE.Color();
export const DARK = `
vec3 inked(vec3 c,float k){ float l=dot(c,vec3(.3,.5,.2)); vec3 d=mix(vec3(.003,.003,.010),vec3(.030,.026,.074),l*l*.9); return mix(d,c,k); }`;

// Wings ------------------------------------------------------------------------------------------------------------------------------
// Outlines in the moth's own space: she faces -z, the wing root is at the origin and the tip is out along +x
const FORE = [[0, -1.6], [3.2, -3.6], [8, -6.4], [13.5, -8.7], [18.2, -9.3], [21.2, -8.0], [22.3, -5.9], [21.5, -4.2], [20.2, -2.6], [19.4, -.4], [17.6, 1.3], [14.6, 2.3], [11.2, 2.5], [7.6, 2.6], [4, 2.7], [.4, 2.4]];
const HIND = [[.2, -1.6], [5, -1.7], [10, -.9], [13.4, 1.2], [14.6, 4.2], [14.0, 7.0], [12.6, 9.4], [11.4, 11.2], [11.0, 14], [11.3, 18], [12.1, 22.4], [12.4, 25.6], [11.2, 28.2], [9.3, 28.4], [8.1, 26.2], [8.3, 22.4], [8.9, 18], [8.7, 14], [7.7, 11.4], [5.8, 10.2], [3.6, 9.2], [1.6, 7.2], [.5, 4]];
const curve = (P, n) => { const c = new THREE.CatmullRomCurve3(P.map(p => V(p[0], 0, p[1])), false, 'centripetal'); return Array.from({ length: n }, (_, i) => c.getPoint(i / (n - 1))); };
// Every wing is a fan of rings between its root and its outline, so it bends smoothly everywhere and its edge is a real edge
function wingGeo(P, root, side, n, rings, scal) {
  const E = curve(P, n), p = [], uv = [], w = [], ix = []; let L = 0; const D = E.map((e, i) => L += i ? e.distanceTo(E[i - 1]) : 0);
  for (let i = 0; i < n; i++) { const a = E[Math.max(0, i - 1)], b = E[Math.min(n - 1, i + 1)], nx = b.z - a.z, nz = -(b.x - a.x), l = hyp(nx, nz) || 1, far = smooth(2, 6, E[i].distanceTo(root)), s = scal * far * (Math.abs(Math.sin(D[i] * 1.35)) - .5); E[i].e = V(E[i].x + nx / l * s, 0, E[i].z + nz / l * s); }
  for (let j = 0; j <= rings; j++) { const k = Math.pow(j / rings, .8); for (let i = 0; i < n; i++) { const e = E[i].e, x = lerp(root.x, e.x, k), z = lerp(root.z, e.z, k); p.push(x * side, 0, z); uv.push(x / 32 + .02, (z + 10) / 40); w.push(k, D[i] / L, side); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; side > 0 ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('wg', new THREE.Float32BufferAttribute(w, 3)); g.setIndex(ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
}
// How a wing bends: one long arc from root to tip, twisted a little, with the air running through it. The same sums are done again in bendJ
const BEND = `uniform vec4 uA;uniform vec4 uB;uniform float uFlw;
vec3 bendW(vec3 q,float sd,float hind){ float s=abs(q.x),k=uA.y/22.*(hind>.5?.8:1.); k=abs(k)<1e-4?1e-4:k; float a0=uA.x*(hind>.5?.86:1.)+(hind>.5?-.05:0.),a=a0+k*s; float y=(cos(a0)-cos(a))/k,x=(sin(a)-sin(a0))/k; float u=s/22.;
  y+=q.z*uA.z*u*.55; y+=(sin(uTime*2.1+s*.42-q.z*.46)*.30+sin(uTime*3.7-s*.8+q.z*.9)*.10)*u*uFlw; float z=q.z+uB.w*u*u*6.;
  float tl=smoothstep(8.,28.,q.z)*hind; y+=(sin(uTime*1.7-q.z*.30+sd)*2.2*uFlw+uB.y*7.)*tl; x+=(sin(uTime*1.25-q.z*.24+sd*2.)*1.5*uFlw)*tl+sd*uB.x*5.*tl; return vec3(x*sd,y,z); }`;
export function bendJ(m, q, sd, hind, out) { const A = m.w.uA.value, B = m.w.uB.value, F = m.w.uFlw.value, t = U.uTime.value, s = Math.abs(q.x), a0 = A.x * (hind ? .86 : 1) + (hind ? -.05 : 0); let k = A.y / 22 * (hind ? .8 : 1); if (Math.abs(k) < 1e-4) k = 1e-4; const a = a0 + k * s, u = s / 22; let y = (Math.cos(a0) - Math.cos(a)) / k, x = (Math.sin(a) - Math.sin(a0)) / k; y += q.z * A.z * u * .55 + (Math.sin(t * 2.1 + s * .42 - q.z * .46) * .3 + Math.sin(t * 3.7 - s * .8 + q.z * .9) * .1) * u * F; const z = q.z + B.w * u * u * 6, tl = hind ? smooth(8, 28, q.z) : 0; y += (Math.sin(t * 1.7 - q.z * .3 + sd) * 2.2 * F + B.y * 7) * tl; x += Math.sin(t * 1.25 - q.z * .24 + sd * 2) * 1.5 * F * tl + sd * B.x * 5 * tl; return out.set(x * sd, y, z); }

// What the wings look like when nothing is wrong: a wash of cream into rose, gold thread for the veins, a border like the hem of a festival robe
let ART;
function wingArt() {
  if (ART) return ART; const S = 1024, X = x => (x / 32 + .02) * S, Y = z => (z + 10) / 40 * S, Q = rng(812), q = (a, b) => a + (b - a) * Q(), sc = S / 32, scy = S / 40;
  const path = (c, P, n = 220) => { c.beginPath(); curve(P, n).forEach((e, i) => i ? c.lineTo(X(e.x), Y(e.z)) : c.moveTo(X(e.x), Y(e.z))); c.closePath(); }, scale = (P, o, k) => P.map(([x, z]) => [o[0] + (x - o[0]) * k, o[1] + (z - o[1]) * k]);
  const veins = [[[0, -.6], [8, -4.6], [16, -7.9], [21, -7.6]], [[0, -.5], [9, -3.6], [17, -6.2], [22, -5.6]], [[0, -.3], [9, -2.2], [16, -3.6], [21, -3.2]], [[0, 0], [8, -.7], [14, -1], [19.4, -.6]], [[0, .3], [7, .7], [13, 1.1], [17, 1.2]], [[0, .6], [5, 1.4], [9, 2], [12, 2.4]]];
  const hv = [[[0, 0], [5, -.6], [10, .2], [13.6, 2]], [[0, .4], [5, 1.4], [10, 3], [14, 5]], [[0, .8], [4.6, 3], [9, 6], [12.6, 8.8]], [[0, 1.2], [4, 5], [8, 9.6], [9.8, 15], [10.2, 27]], [[0, 1.6], [2.8, 4.6], [5.4, 7.6], [6.6, 10]], [[0, 2], [1.6, 4], [2.6, 6.4], [3.4, 8.8]]];
  const eyes = [[13.4, -3.9, 2.5], [8.6, 4.4, 2.0]];
  const draw = (c, glow) => {
    if (glow) { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); }
    for (const [P, o, V0] of [[HIND, [1, 1], hv], [FORE, [1, 0], veins]]) {
      if (!glow) { path(c, P); c.strokeStyle = '#3d2a66'; c.lineJoin = 'round'; c.lineWidth = 13; c.stroke(); } c.save(); path(c, P); c.clip();
      const g = c.createRadialGradient(X(o[0]), Y(o[1]), 6, X(o[0]), Y(o[1]), sc * 22); if (glow) { g.addColorStop(0, '#9a7a4c'); g.addColorStop(.35, '#6e5636'); g.addColorStop(.7, '#4a3222'); g.addColorStop(1, '#2a1810'); } else { g.addColorStop(0, '#fff8e6'); g.addColorStop(.28, '#fdebc6'); g.addColorStop(.52, '#f9cfa6'); g.addColorStop(.74, '#ee9f94'); g.addColorStop(.92, '#c8698a'); g.addColorStop(1, '#84427c'); } c.fillStyle = g; c.fillRect(0, 0, S, S);
      // Soft washes that dried at different speeds
      if (!glow) for (let i = 0; i < 90; i++) { const x = q(0, 23), z = q(-9, P === HIND ? 27 : 3), r = q(14, 70), h = c.createRadialGradient(X(x), Y(z), r * .2, X(x), Y(z), r), k = ['255,246,220', '255,196,150', '244,150,150', '214,178,226', '255,226,150'][i % 5]; h.addColorStop(0, `rgba(${k},.20)`); h.addColorStop(.86, `rgba(${k},.13)`); h.addColorStop(.93, `rgba(${k},.24)`); h.addColorStop(1, `rgba(${k},0)`); c.fillStyle = h; c.fillRect(0, 0, S, S); }
      // Nested bands that follow the edge, like growth rings, brushed in by hand
      for (const [k, w, a, b] of [[.985, 13, '#3d2a66', '#1a0e10'], [.955, 6, '#f5c65a', '#ffd070'], [.925, 9, '#6a3a78', '#2a1410'], [.80, 4, '#fff3d0', '#c99a58'], [.775, 7, '#d8788c', '#4a2a20'], [.60, 3, '#e8a868', '#8a6438'], [.44, 4, '#e6b07a', '#7a5a34']]) { c.strokeStyle = glow ? b : a; c.lineJoin = 'round'; c.lineWidth = w; path(c, scale(P, o, k)); c.stroke(); if (!glow) { c.globalAlpha = .3; c.lineWidth = w * .4; for (let n = 0; n < 3; n++) { path(c, scale(P, [o[0] + q(-.2, .2), o[1] + q(-.2, .2)], k)); c.stroke(); } c.globalAlpha = 1; } }
      // Little half moons between the veins, all along the hem
      { const E = curve(scale(P, o, .885), 90); for (let i = 5; i < 86; i += 3) { const e = E[i], f = E[i + 1], a = Math.atan2(f.z - e.z, f.x - e.x), far = hyp(e.x - o[0], e.z - o[1]); if (far < 5) continue; c.save(); c.translate(X(e.x), Y(e.z)); c.rotate(a); c.fillStyle = glow ? '#ffc866' : '#ffe39a'; c.beginPath(); c.arc(0, 0, 9, 0, PI); c.arc(0, -2.5, 8.2, PI, 0, true); c.fill(); c.fillStyle = glow ? '#60301c' : '#7a3a6c'; c.beginPath(); c.arc(0, -7, 2.4, 0, TAU); c.fill(); c.restore(); } }
      c.lineCap = 'round'; for (const W of V0) { const E = curve(W.map(p => [p[0], p[1]]), 40); for (const [w, s] of glow ? [[7, 'rgba(255,190,90,.35)'], [2.4, '#ffdf9a']] : [[7, 'rgba(255,248,224,.55)'], [2.6, '#c98f3e']]) { for (let i = 1; i < 40; i++) { c.strokeStyle = s; c.lineWidth = w * (1.25 - i / 40); c.beginPath(); c.moveTo(X(E[i - 1].x), Y(E[i - 1].z)); c.lineTo(X(E[i].x), Y(E[i].z)); c.stroke(); } } for (let i = 12; i < 38; i += 5) { const e = E[i], d = q(.6, 1.5) * (i % 2 ? 1 : -1); c.strokeStyle = glow ? 'rgba(255,205,120,.6)' : 'rgba(201,143,62,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(e.x), Y(e.z)); c.quadraticCurveTo(X(e.x + .7), Y(e.z + d * .4), X(e.x + 1.1), Y(e.z + d)); c.stroke(); } }
      // Scales: thousands of tiny strokes laid from the root outwards
      if (!glow) for (let i = 0; i < 5200; i++) { const x = q(0, 23), z = q(-9, P === HIND ? 28 : 3), a = Math.atan2((z - o[1]) * scy, (x - o[0]) * sc), l = q(3, 8); c.strokeStyle = Q() < .55 ? 'rgba(255,250,232,.20)' : 'rgba(120,60,80,.13)'; c.lineWidth = q(.7, 1.5); c.beginPath(); c.moveTo(X(x), Y(z)); c.lineTo(X(x) + Math.cos(a) * l, Y(z) + Math.sin(a) * l); c.stroke(); }
      c.restore();
    }
    // The eyes on the wings: four round lamps
    for (const [x, z, r] of eyes) { c.save(); c.translate(X(x), Y(z)); c.scale(sc, scy); for (const [k, a, b] of glow ? [[1.22, '#1c0e10'], [1.06, '#c98a3a'], [.94, '#ffdc8c'], [.52, '#fff6d8'], [.3, '#ffffff']] : [[1.22, '#4a2c62'], [1.08, '#f0b84c'], [.96, '#7a3f78'], [.88, '#ffe9b4'], [.52, '#fffbe8'], [.3, '#ffffff']]) { c.fillStyle = a; c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.fill(); void b; } c.restore(); }
  };
  const mk = g => { const t = canvas(S, S, c => draw(c, g)); t.flipY = false; t.anisotropy = 8; return t; }; return ART = { a: mk(false), e: mk(true), eyes };
}
const lids = eyes => eyes.map(([x, z, r]) => `if(distance(vR.xy,vec2(${x.toFixed(2)},${z.toFixed(2)}))<${(r * 1.3).toFixed(2)}){ vec2 e=(vR.xy-vec2(${x.toFixed(2)},${z.toFixed(2)}))/${r.toFixed(2)}; float op=smoothstep(.55,1.,lt),d=length(e); float lid=mix(.10*(1.-e.x*e.x),1.15,op); float shut=smoothstep(lid-.03,lid+.03,abs(e.y))*step(d,1.02); alb=mix(alb,vec3(.55,.33,.45),shut*.85); em*=1.-shut; em+=vec3(.55,.42,.24)*(1.-op)*smoothstep(.10,.02,abs(e.y+.30*(1.-e.x*e.x)-.12))*step(d,.92)*.6; em*=1.+.10*sin(uTime*2.1+e.x); }`).join('\n');
function wingMat(u, hind) {
  const A = wingArt(); return new THREE.ShaderMaterial({ uniforms: { ...U, ...u, tA: { value: A.a }, tE: { value: A.e } }, side: THREE.DoubleSide,
    vertexShader: GLSL + BEND + `attribute vec3 wg;varying vec2 vUv;varying vec3 vP,vN,vR;varying vec3 vG;void main(){ vUv=uv; vG=wg; vR=vec3(abs(position.x),position.z,wg.z); float h=${hind ? '1.' : '0.'}; vec3 q=vec3(abs(position.x),0.,position.z); vec3 p=bendW(q,wg.z,h),a=bendW(q+vec3(.25,0.,0.),wg.z,h)-p,b=bendW(q+vec3(0.,0.,.25),wg.z,h)-p; vN=normalize(mat3(modelMatrix)*cross(b,a))*wg.z; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL + DARK + `uniform sampler2D tA,tE;uniform vec4 uL;uniform float uGlow,uOp,uEdg;uniform vec4 uHit[8];varying vec2 vUv;varying vec3 vP,vN,vR;varying vec3 vG;
    void main(){
      float lit=vG.z<0.?uL.x:uL.y,n=fb(vR.xy*.55),edge=vG.x;
      // Colour comes back from the root outwards, with a bright hem on it, and round every knot that has been undone
      float fr=lit*1.45-.2,dst=edge*.92+(n-.5)*.42; float lt=smoothstep(dst-.06,dst+.10,fr); float hem=smoothstep(.16,.0,abs(fr-dst-.02))*step(.02,lit)*step(lit,.995);
      for(int i=0;i<8;i++){ vec4 h=uHit[i]; if(h.w<=0.) continue; if(h.z*vG.z<0.) continue; float d=distance(vR.xy,h.xy)+(n-.5)*2.6; float r=h.w*4.6; lt=max(lt,smoothstep(r,r-1.6,d)); hem=max(hem,smoothstep(1.1,.0,abs(d-r))*smoothstep(1.,.3,h.w)*.9+smoothstep(1.1,.0,abs(d-r))*.25); }
      // The dark is worn away at the edges, like smoke
      float dk=1.-lt; float tat=fb(vR.xy*.9+vec2(uTime*.12,-uTime*.2)); if(edge>1.-.26*dk*tat-.02*dk) discard; if(uOp<1.&&h21(gl_FragCoord.xy)>uOp) discard;
      vec4 ta=texture2D(tA,vUv); if(ta.a<.5) discard; vec3 alb=ta.rgb/max(ta.a,.01),em=texture2D(tE,vUv).rgb; em*=em; ${lids(A.eyes)}
      vec3 N=normalize(vN); vec3 E=normalize(cameraPosition-vP); if(dot(N,E)<0.) N=-N; float df=dot(N,uSunDir),thr=smoothstep(-.9,.3,df); float rv=1.-abs(dot(N,E));
      vec3 c=inked(alb,lt); float sh=mix(smoothstep(-.1,.25,df),thr*.75,.4*lt); vec3 o=c*(uAmb*.75+uSunCol*sh*.95);
      // Dark: a cold line along the veins and the hem where the moon catches it, and here and there an ember of something it swallowed
      float vein=smoothstep(.35,.8,dot(em,vec3(.4))); o+=dk*(vec3(.075,.070,.22)*vein*.30+vec3(.16,.17,.46)*pow(rv,3.4)*.55+vec3(.16,.14,.42)*smoothstep(.90,.99,edge)*.5*(.4+.6*tat)); if(uEdg>1.){ float x=uEdg-1.; o*=1.-.45*x*dk; o+=dk*x*(vec3(.30,.40,.95)*vein*.42+vec3(.42,.50,1.10)*smoothstep(.62,.80,edge)*(.35+.65*tat)*.62+vec3(.20,.16,.50)*pow(rv,2.)*.35); }
      { vec2 g=vR.xy*.62,i=floor(g); float h=h21(i),t=.5+.5*sin(uTime*(.5+h)+h*40.); vec2 f=fract(g)-.5-(vec2(h21(i+3.),h21(i+7.))-.5)*.6; o+=dk*step(.83,h)*vec3(1.5,.72,.24)*exp(-dot(f,f)*70.)*t*.8; o+=dk*step(.83,h)*vec3(.30,.12,.05)*exp(-dot(f,f)*7.)*t*.6; }
      // Light: paper with a lamp behind it
      vec3 wm=alb*alb*vec3(1.05,.86,.72); o=mix(o,o*vec3(.62,.50,.48),lt*uGlow); o+=lt*(wm*(.40+.05*sin(uTime*.8+vR.x*.2))+em*vec3(.80,.56,.30))*uGlow; o+=lt*wm*pow(rv,2.)*.25*uGlow; o+=hem*vec3(2.6,1.7,.75)*(.7+.6*n); o+=c*uFlash*.5;
      gl_FragColor=vec4(safe3(mix(o,fogged(o,vP),mix(.22,1.,lt))),1.); }` });
}

// Fur --------------------------------------------------------------------------------------------------------------------------------
let TUFT; function tuft() { if (TUFT) return TUFT; const p = [], ix = [], n = 5, k = 3; for (let i = 0; i <= n; i++) { const t = i / n, w = .215 * Math.pow(Math.sin(PI * Math.pow(t * .94 + .06, .62)), .8) * (1 - t * .35) + .004; for (let j = 0; j < k; j++) { const a = j / k * TAU + .5; p.push(Math.cos(a) * w, Math.sin(a) * w * .55 - t * t * .34, t); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; ix.push(a, b, a + k, b, b + k, a + k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return TUFT = g; }
const furMat = (u, ch) => toon({ key: 'mfur' + ch, rim: .5, back: .4, noFog: true, uniforms: u, vhead: 'varying float vT;uniform float uFlw;', vert: 'vT=position.z; { vec3 o=vec3(instanceMatrix[3]); float w=position.z*position.z; transformed.y+=sin(uTime*2.3+o.x*1.7+o.z*1.3)*.10*w*uFlw; transformed.x+=sin(uTime*1.9+o.y*2.+o.z*1.9)*.12*w*uFlw; }', fhead: DARK + 'varying float vT;uniform vec4 uL;uniform float uGlow;', frag: `float lt=smoothstep(0.,1.,uL.${ch}*1.3-(1.-vT)*.3); diffuseColor.rgb*=mix(.62,1.12,vT); diffuseColor.rgb=inked(diffuseColor.rgb,lt);`, post: `outgoingLight+=mix(vec3(.10,.10,.30)*pow(rv,3.)*.6*(.2+vT),diffuseColor.rgb*vec3(1.,.70,.42)*(.20+.16*vT)-outgoingLight*vec3(.10,.26,.44),lt*uGlow);` });
// Rings of an ellipsoid-ish loft with tufts laid over one another from front to back
function pelt(list, u, ch, parent) { const m = new THREE.InstancedMesh(tuft(), furMat(u, ch), list.length), O = new THREE.Object3D(), M4 = new THREE.Matrix4(), X = V(), Y = V(), Z = V(); list.forEach(([p, n, d, s, c, w = 1], i) => { Y.copy(n).normalize(); Z.copy(d).addScaledVector(Y, -d.dot(Y)).normalize().addScaledVector(Y, .42).normalize(); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); M4.makeBasis(X, Y, Z); O.quaternion.setFromRotationMatrix(M4); O.position.copy(p); O.scale.set(s * w, s * .9, s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, T0.set(c)); }); m.frustumCulled = false; m.castShadow = true; parent.add(m); return m; }
const over = (prof, z0, z1, rows, per, f) => { const out = []; for (let i = 0; i < rows; i++) { const t = i / (rows - 1), z = lerp(z0, z1, t), [a, b, y] = prof(z), n = Math.max(6, Math.round(per * (a + b) / 2)); for (let j = 0; j < n; j++) { const q = (j + (i % 2) * .5 + rr(-.2, .2)) / n * TAU, c = Math.cos(q), s = Math.sin(q), p = V(c * a, y + s * b, z + rr(-.1, .1)), nn = V(c / a, s / b, 0).normalize(); f(out, p, nn, t, q, s); } } return out; };

// Eyes: big, round and night-black, with a sky's worth of small lights in them. Lost, they are two pale moons with nothing in them
const eyeMat = (u, sd) => new THREE.ShaderMaterial({ uniforms: { ...U, ...u, uSd: { value: sd } }, vertexShader: 'varying vec3 q,vN,vP;void main(){ q=normalize(position); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: GLSL + DARK + `varying vec3 q,vN,vP;uniform vec4 uL;uniform vec4 uEy;uniform float uGlow,uSd;void main(){ vec3 E=normalize(cameraPosition-vP),N=normalize(vN); float rv=1.-max(dot(N,E),0.),lt=uL.w; vec3 H=reflect(-E,N);
    // Night in them, warmer underneath, with a rim of rose
    vec3 lc=mix(vec3(.020,.012,.030),vec3(.16,.075,.085),smoothstep(.35,-.85,q.y)); lc+=vec3(.55,.30,.28)*pow(rv,3.)*.8; float g1=smoothstep(.24,.19,length(vec2(dot(N,normalize(cross(E,vec3(0.,1.,0.))))-.26,dot(N,vec3(0.,1.,0.))-.42)*vec2(1.,.85))),g2=smoothstep(.10,.07,length(vec2(dot(N,normalize(cross(E,vec3(0.,1.,0.))))+.30,dot(N,vec3(0.,1.,0.))+.18))); vec2 s=vec2(atan(H.x,H.z)*2.4,H.y*3.6); vec2 i=floor(s); float h=h21(i); vec2 f=fract(s)-.5-(vec2(h21(i+2.),h21(i+5.))-.5)*.5; lc+=step(.52,h)*vec3(1.5,1.05,.55)*exp(-dot(f,f)*90.)*(.6+.4*sin(uTime*2.+h*30.))*uEy.w; lc+=vec3(1.7,1.6,1.5)*(g1+g2*.7);
    // Two moons seen through mist
    float ms=fb(q.xy*2.2+vec2(uTime*.10,uTime*.04)); vec3 dc=mix(vec3(.38,.46,.68),vec3(.80,.90,1.10),smoothstep(.25,.75,ms))*(.42+.40*(1.-rv)); dc*=.55+.55*uEy.z; vec3 c=mix(dc,lc,smoothstep(.2,.8,lt));
    // Lids: fur coming down from above, and a little up from below
    float up=mix(-.52,1.05,uEy.x),dn=mix(-.50,-1.05,uEy.x); float y=q.y-uEy.y*q.x*uSd*.9; float sh=max(smoothstep(up-.03,up+.03,y),smoothstep(dn+.03,dn-.03,y)); vec3 fur=inked(mix(vec3(.96,.80,.62),vec3(1.,.90,.76),vn(vec2(atan(q.x,-q.z)*14.,q.y*5.))),lt)*(uAmb*.7+uSunCol*.35*max(dot(N,uSunDir),0.)+.22*lt); fur*=1.-.55*smoothstep(.10,.0,abs(y-up)); c=mix(c,fur,sh); gl_FragColor=vec4(safe3(fogged(c,vP)),1.); }` });

const LIT = { cream: ['#fff6e2', '#fdebcc', '#ffe3bd'], rose: ['#f6b7a4', '#ee9d98', '#f9cbb0'], gold: ['#f2c063', '#ffd98a', '#e8a94c'], plum: ['#8c5686', '#6c3f74'] }, pick = a => a[R() * a.length | 0];
// Six legs share one skinned mesh, including the shadow. Each pair trails the
// previous pair. The roots stay in the ruff while the tapered feet fold back.
function mothLegs(u, small) {
  const parts = [], indices = [], weights = [], bones = [new THREE.Bone()];
  const segments = small ? 16 : 22;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = -3.2 + i * 1.05;
    const knee = V(side * 1.33, -1.75 - i * .08, z - .55 + i * .42);
    const toe = V(side * .75, -2.66 + i * .025, z - 1.24 + i * .85);
    const hinge = new THREE.Bone();
    hinge.position.copy(knee);
    bones[0].add(hinge);
    const bone = bones.push(hinge) - 1;
    const path = [V(side * .7, -.9, z), knee, V(side * .97, -2.29, z - 1.02 + i * .76),
      toe, V(side * .68, toe.y - .075, toe.z - .115)];
    const leg = tube(path, .235, '#f4cfa4', segments, 7, t =>
      (1.06 - .78 * t + .075 * Math.sin(t * PI * 4)) * smooth(1, .89, t));
    parts.push(paint(leg, '#f4cfa4', (c, x, y, z, j) => {
      const t = Math.floor(j / 8) / segments;
      c.lerp(T0.set('#bc7052'), smooth(.44, .93, t));
      c.lerp(T0.set('#ffe198'), smooth(.11, .015, Math.abs(t - .76)));
    }));
    // merge() expands the tube indices. Keep the weights in that same order.
    for (const j of leg.index.array) {
      const w = smooth(.22, .52, Math.floor(j / 8) / segments);
      indices.push(0, bone, 0, 0);
      weights.push(1 - w, w, 0, 0);
    }
  }
  const geo = merge(parts);
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const legs = new THREE.SkinnedMesh(geo, toon({ key: 'mleg', vc: true, rim: .5, uniforms: u,
    fhead: DARK + 'uniform vec4 uL;', frag: 'diffuseColor.rgb=inked(diffuseColor.rgb,uL.z);',
    post: 'outgoingLight+=mix(vec3(.10,.13,.32)*pow(rv,2.)*.6,diffuseColor.rgb*.14,uL.z);' }));
  legs.add(bones[0]);
  legs.bind(new THREE.Skeleton(bones));
  legs.castShadow = legs.receiveShadow = true;
  legs.boundingSphere = new THREE.Sphere(V(0, -1.85, -2.4), 3.2);
  return legs;
}

export class FirstMoth {
  // Lengths are in metres for the big one: 44 across the wings, 13 from nose to tail. The small one is the same moth
  constructor({ small = false } = {}) {
    const root = this.root = new THREE.Group(), u = this.w = { uL: { value: new THREE.Vector4(0, 0, 0, 0) }, uA: { value: new THREE.Vector4(.1, .2, 0, 0) }, uB: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlw: { value: 1 }, uGlow: { value: 1 }, uOp: { value: 1 }, uEdg: { value: 1 }, uEy: { value: new THREE.Vector4(1, 0, 1, 1) }, uHit: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
    this.L = u.uL.value; this.small = small; const body = this.body = new THREE.Group(); body.rotation.order = 'YXZ'; root.add(body); const ws = small ? .62 : 1; this.ws = ws; const wings = this.wings = new THREE.Group(); wings.position.set(0, .55, -1.2); wings.scale.setScalar(ws); body.add(wings); const mf = wingMat(u, false), mh = wingMat(u, true); this.mats = [mf, mh];
    for (const s of [-1, 1]) { const h = new THREE.Mesh(wingGeo(HIND, V(.4, 0, 1), s, small ? 90 : 190, small ? 10 : 20, .34), mh), f = new THREE.Mesh(wingGeo(FORE, V(.4, 0, 0), s, small ? 70 : 140, small ? 10 : 18, .34), mf); h.position.set(s * .55, -.22, 1.5); f.position.set(s * .55, .12, 0); for (const m of [h, f]) { m.frustumCulled = false; m.castShadow = !small; m.customDepthMaterial = this.dep(u, m === h); wings.add(m); } }
    // Thorax and head stay together; the abdomen hangs from them in five soft pieces
    const PR = z => { const t = clamp((z + 4.2) / 4.8); return [1.62 * Math.sin(PI * (.16 + t * .72)) + .1, 1.5 * Math.sin(PI * (.16 + t * .70)) + .1, .05]; }, base = new THREE.MeshBasicMaterial({ color: '#0a0a16' }); base.fog = false; const plug = toon({ key: 'mplug', color: '#f2cfa2', uniforms: u, fhead: DARK + 'uniform vec4 uL;', frag: 'diffuseColor.rgb=inked(diffuseColor.rgb*.8,uL.z);' }); this.plug = plug;
    const D0 = V(0, 0, 1); body.add(mesh(place(new THREE.SphereGeometry(1, 20, 16), 0, .05, -1.8, 0, 0, 0, 1.45, 1.35, 2.25), plug));
    pelt(over(PR, -3.9, .5, small ? 10 : 17, small ? 11 : 19, (o, p, n, t, q, s) => o.push([p, n, D0, rr(1.15, 1.6) * (small ? 1.2 : 1), s < -.55 ? pick(LIT.rose) : Math.abs(Math.sin(q * 3.) * 1) > .93 && t > .5 ? pick(LIT.gold) : pick(LIT.cream), 1.05])), u, 'z', body);
    // Ruff: a great soft collar
    { const o = []; for (let k = 0; k < 3; k++) for (let i = 0, n = small ? 24 : 48; i < n; i++) { const a = (i + k * .33 + rr(-.2, .2)) / n * TAU, c = Math.cos(a), s = Math.sin(a), r = 1.0 + k * .14; o.push([V(c * r, .28 + s * r * .95, -3.75 + k * .34), V(c * .5, s * .5, -.86).normalize(), V(c, s, .55 + k * .3), rr(1.35, 1.75), k === 0 ? pick(LIT.cream) : k === 1 ? pick([...LIT.cream, ...LIT.gold]) : pick(LIT.gold), 1.15]); } pelt(o, u, 'z', body); }
    this.seg = []; let par = body, z = .7; for (let i = 0; i < 5; i++) { const q = new THREE.Group(); q.position.set(0, i ? 0 : -.05, z); par.add(q); par = q; this.seg.push(q); const r0 = [1.32, 1.36, 1.22, .98, .66][i], r1 = [1.36, 1.22, .98, .66, .22][i]; z = 1.42; q.add(mesh(place(new THREE.CylinderGeometry(r1 * .86, r0 * .86, 1.55, 16, 1), 0, 0, .72, PI / 2), plug)); if (i === 4) q.add(mesh(place(new THREE.SphereGeometry(.3, 12, 8), 0, 0, 1.4), plug)); pelt(over(k => [lerp(r0, r1, k / 1.5), lerp(r0, r1, k / 1.5) * .94, 0], .02, 1.35, small ? 2 : 4, small ? 9 : 18, (o, p, n, t, a, s) => o.push([p, n, D0, rr(.85, 1.12) * (small ? 1.25 : 1), t > .55 ? pick(i % 2 ? LIT.gold : LIT.rose) : s < -.5 ? pick(LIT.rose) : pick(LIT.cream), 1.15])), u, 'z', q); if (i === 4) pelt(Array.from({ length: 22 }, (_, k) => { const a = k * 2.4; return [V(Math.cos(a) * .22, Math.sin(a) * .22, 1.0), V(Math.cos(a), Math.sin(a), 0), V(Math.cos(a) * .3, Math.sin(a) * .3, 1), rr(1.1, 1.7), pick(LIT.gold), .9]; }), u, 'z', q); }
    // Head
    const H = this.head = new THREE.Group(); H.position.set(0, .34, -4.35); H.rotation.order = 'YXZ'; body.add(H); const HP = a => a; void HP; const plugH = toon({ key: 'mplugh', color: '#f6d9b0', uniforms: u, fhead: DARK + 'uniform vec4 uL;', frag: 'diffuseColor.rgb=inked(diffuseColor.rgb*.85,uL.w);' }); H.add(mesh(place(new THREE.SphereGeometry(1, 20, 16), 0, .02, -.35, 0, 0, 0, 1.16, 1.06, 1.08), plugH));
    { const o = [], C = V(0, .02, -.35), E1 = V(.84, .10, -.80); for (let i = 0, n = small ? 190 : 430; i < n; i++) { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(Math.cos(a) * r, y, Math.sin(a) * r); if (d.z > .62) continue; const p = V(d.x * 1.14, d.y * 1.04, d.z * 1.06).add(C); if (V(Math.abs(p.x), p.y, p.z).distanceTo(E1) < .74) continue; const front = smooth(-.2, -.95, d.z), k = Math.abs(d.x) < .3 && d.y < .15 && front > .6; o.push([p, d, V(d.x * .4, d.y * .3 + (d.y > 0 ? .5 : -.5) * front, 1 - front * .9), rr(.52, .74) * (k ? .75 : 1) * (small ? 1.15 : 1), k ? pick(LIT.rose) : d.y > .55 ? pick(LIT.gold) : pick(LIT.cream), 1.05]); } pelt(o, u, 'w', H); }
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.68, 28, 22), eyeMat(u, s)); e.position.set(s * .74, .08, -.80); e.rotation.y = -s * .62; e.rotation.z = s * .10; H.add(e); }
    // Feelers like two ferns
    this.ant = [-1, 1].map(s => { const q = new THREE.Group(), l = [], P = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(s * (t * 4.6 + Math.sin(t * 2.4) * .5), Math.sin(t * 2.0) * 3.4, -t * 3.9 + t * t * 3.4); }), c = new THREE.CatmullRomCurve3(P); l.push(paint(tube(P, .10, '#fff', 30, 6, t => 1.1 - t * .85), '#d99a4e')); const N = small ? 34 : 92, pp = [], cc = [], a = V(), b = V(), t = V(), side = V(); for (let i = 2; i < N; i++) for (const k of [-1, 1]) { const f = i / N; c.getPoint(f, a); c.getTangent(f, t); side.crossVectors(t, V(0, 0, 1)).normalize(); const L = 1.45 * Math.sin(PI * Math.pow(f, .75)) + .08; b.copy(a).addScaledVector(side, k * L).addScaledVector(t, L * .45); const w = t.clone().multiplyScalar(.030), dz = V(0, 0, -.16 * L); pp.push(...a.clone().sub(w).toArray(), ...a.clone().add(w).toArray(), ...b.clone().add(dz).toArray()); for (let j = 0; j < 3; j++) { T0.set(j === 2 ? '#ffe9bc' : '#e6b062'); cc.push(T0.r, T0.g, T0.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.computeVertexNormals(); const mt = toon({ key: 'mant', vc: true, side: THREE.DoubleSide, uniforms: u, rim: .4, vhead: 'uniform float uFlw;', vert: '{ float d=length(position)*.16; transformed.y+=sin(uTime*1.6-d*4.+position.x)*.16*d*d*uFlw; transformed.z+=(sin(uTime*1.2-d*3.)*.24+.35)*d*d*uFlw; }', fhead: DARK + 'uniform vec4 uL;', frag: 'diffuseColor.rgb=inked(diffuseColor.rgb,uL.w);', post: 'outgoingLight+=mix(vec3(.07,.09,.22),diffuseColor.rgb*.32,uL.w);' }); q.add(mesh(g, mt, false)); q.add(mesh(l[0], mt, false)); q.position.set(s * .42, .82, -.85); H.add(q); return q; });
    this.legs = mothLegs(u, small);
    body.add(this.legs);
    // A warm bloom round it, once there is any light in it to bloom
    this.halo = [glowSprite('#ffc27a', small ? 34 : 62, 0), glowSprite('#ff9e8a', small ? 18 : 30, 0)]; this.halo.forEach(h => { h.position.set(0, 0, -1); body.add(h); }); this.core = 0; this.heart = [glowSprite('#ffa63c', small ? 2 : 17, 0), glowSprite('#ffe2a0', small ? .8 : 6.5, 0)]; this.heart.forEach((h, i) => { h.position.set(0, .2, 2.2); h.renderOrder = 7; body.add(h); });
    // Lost, it frightens everything: smoke comes off it, colour runs out of the world near it, and two cold lamps look out of the middle
    u.uVel = { value: V() }; u.uSz = { value: ws }; u.uSmk = { value: 1 }; this.smoke = smokeMesh(u, small ? 26 : 150, small); wings.add(this.smoke); this.glare = [-1, 1].map(s => { const q = glowSprite('#b9ccff', small ? 1.0 : 4.6, 0); q.position.set(s * 1.12, .08, -1.6); H.add(q); return q; }); this.scare = 1; this.g0 = this.glare[0].scale.x;
    this.ph = 0; this.flap = 1; this.beat = 0; this.open = 1; this.wide = 1; this.pose = 'fly'; this.a = [.1, .2, 0, 0]; this.tl = V(); this.lp = V(); this.lv = V(); this.v = V(); this.blinkT = 3; this.lid = .8; this.look = null; this.first = true; this.tmp = V(); this.star = 1;
  }
  dep(u, hind) { return new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, side: THREE.DoubleSide, vertexShader: 'uniform float uTime;' + BEND + `attribute vec3 wg;void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(bendW(vec3(abs(position.x),0.,position.z),wg.z,${hind ? '1.' : '0.'}),1.); }`, fragmentShader: '#include <packing>\nvoid main(){ gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }' }); }
  lit(v) { this.L.set(v, v, v, v); return this; }
  // Back to how it was made: dark, whole, and looking at nothing
  calm() {
    // The same moth may have just been folded around the riders in another shot.
    this.ph = this.pc = this.dn = this.beat = 0;
    this.blinkT = 3;
    this.lid = .8;
    this.w.uEy.value.set(.8, 0, 1, 1);
    this.a = [.1, .2, 0, 0];
    this.w.uA.value.set(...this.a);
    this.tl.set(0, 0, 0);
    this.w.uB.value.set(0, 0, 0, 0);
    this.w.uFlw.value = 1;
    this.body.position.y = 0;
    this.head.rotation.set(0, 0, 0);
    for (const q of this.ant) q.rotation.set(0, 0, 0);
    for (const q of this.seg) q.rotation.set(0, 0, 0);
    for (const q of this.legs.skeleton.bones) q.rotation.set(0, 0, 0);
    this.veil = this.edge = 1; this.w.uEdg.value = 1; this.lit(0); this.w.uHit.value.forEach(h => h.set(0, 0, 0, 0)); this.w.uOp.value = 1; this.w.uGlow.value = 1; this.look = null; this.first = true; this.v.set(0, 0, 0); this.scare = 1; this.root.scale.setScalar(1); this.root.rotation.set(0, 0, 0); this.pose = 'fly'; this.flap = 1; this.star = 1; this.core = 0; this.gl = 1; this.body.rotation.set(0, 0, 0); this.shadow(null); if (this.smoke) { this.smoke.visible = true; this.w.uSmk.value = 1; } }
  // Its shadow on the ground underneath
  shadow(k, o = {}) { const U4 = U.uMoth.value; if (k == null) { U4.w = 0; return; } const p = this.root.position; U4.set(p.x, p.z, 22 * (this.root.scale.x || 1) * (o.s || 1), k); U.uMothA.value.set(this.root.rotation.y, clamp(Math.cos(this.a[0] + this.a[1] * .5) * 1.05, .3, 1.05)); }
  // How much of the fear reaches a place
  fear(p) { const m = (this.L.x + this.L.y + this.L.z) / 3; return (1 - smooth(.35, .95, m)) * smooth(150, 38, p.distanceTo(this.root.position)) * this.scare; }
  // Where a spot on a wing really is just now. q is in the outline's space
  spot(side, hind, x, z, out = V()) { bendJ(this, this.tmp.set(x, 0, z), side, hind, out); out.x += side * .55; out.y += hind ? -.22 : .12; out.z += hind ? 1.5 : 0; return this.wings.localToWorld(out); }
  // A knot undone: colour spreads out from it
  heal(i, side, x, z, k) { this.w.uHit.value[i].set(x, z, side, k); }
  update(dt, s = {}) {
    const t = U.uTime.value, W = this.w, pose = s.pose || this.pose, r = this.root; dt = Math.min(dt, .05); let A;
    if (this.first) { this.lp.copy(r.position); this.first = false; } const iv = 1 / Math.max(dt, .004), v = this.v; v.lerp(this.tmp.copy(r.position).sub(this.lp).multiplyScalar(iv), Math.min(1, dt * 3)); this.lp.copy(r.position); r.updateMatrixWorld(); const y = r.rotation.y, sc = r.scale.x || 1, fw = -(v.x * Math.sin(y) + v.z * Math.cos(y)) / sc, sd = (v.x * Math.cos(y) - v.z * Math.sin(y)) / sc, vy = v.y / sc;
    if (pose === 'fly') { const f = s.flap ?? this.flap; this.ph += dt * lerp(1.05, 3.1, f) * (s.rate || 1); const S = Math.sin(this.ph), C = Math.cos(this.ph), am = lerp(.20, .62, f); A = [.12 + S * am, .10 - C * am * .95, C * .12 * (.4 + f), .05 - S * .05]; this.dn = Math.max(0, -C); this.beat = C < 0 && this.pc >= 0 ? 1 : 0; this.pc = C; }
    else if (pose === 'glide') A = [.20 + Math.sin(t * .9) * .05, .16 + Math.sin(t * .9 - 1) * .08, 0, .05];
    else if (pose === 'rear') A = [.95 + Math.sin(t * 9) * .02, .55, .25, -.1]; // wings right up, before a great beat
    else if (pose === 'throw') A = [-.55, -.35, -.2, .15];
    else if (pose === 'wrap') A = [-.42 + Math.sin(t * 1.1) * .03, -2.75 + Math.sin(t * 1.1) * .05, 0, .04]; // everything drawn in round itself
    else if (pose === 'hug') A = [-.10 + Math.sin(t * .9) * .03, -1.75 + Math.sin(t * .9) * .06, 0, .05]; // round something, not round itself
    else if (pose === 'maw') A = [.66 + Math.sin(t * 2.4) * .07, .30 + Math.sin(t * 2.4 - .8) * .10, .22, -.05]; // open as wide as it goes, and drawing breath
    else if (pose === 'shut') A = [.98, 1.42, 0, .02]; // both hands closing over something
    else if (pose === 'rest') A = [.34 + Math.sin(t * 1.3) * .06, .10, .12, .22]; // like a roof
    else A = [.1, .2, 0, 0];
    const k = 1 - Math.exp(-dt * (s.k || (pose === 'fly' ? 9 : pose === 'throw' ? 11 : 2.4))); for (let i = 0; i < 4; i++) this.a[i] += (A[i] - this.a[i]) * k; W.uA.value.set(...this.a);
    W.uFlw.value = damp(W.uFlw.value, s.flow ?? clamp(.7 + Math.abs(fw) * .02, .4, 1.5), 2, dt); this.tl.x = damp(this.tl.x, clamp(-sd * .03, -.5, .5), 1.6, dt); this.tl.y = damp(this.tl.y, clamp(-vy * .06, -.6, .6), 1.6, dt); W.uB.value.set(this.tl.x, this.tl.y, 0, this.a[3]);
    // The body rises as the wings go down, and the abdomen follows late
    const bob = pose === 'fly' ? this.a[1] * .55 : Math.sin(t * .9) * .12; this.body.position.y = damp(this.body.position.y, bob, 8, dt); this.body.rotation.x = damp(this.body.rotation.x, (s.pitch || 0) + (pose === 'fly' ? this.a[1] * .05 : 0), 3, dt); this.body.rotation.z = damp(this.body.rotation.z, s.bank || 0, 2.4, dt); this.seg.forEach((q, i) => { q.rotation.x = damp(q.rotation.x, (pose === 'wrap' ? .30 : pose === 'rest' ? -.03 : -.05) + Math.sin(this.ph - .9 - i * .45) * .045 * (pose === 'fly' ? 1 : .3) + Math.sin(t * .8 - i * .5) * .02 - clamp(vy * .01, -.08, .08), 5, dt); q.rotation.y = damp(q.rotation.y, Math.sin(t * .63 - i * .6) * .03 + this.tl.x * .12, 3, dt); });
    // Head: looks where it is told, and always a little as if listening
    let hy = Math.sin(t * .37) * .10, hx = Math.sin(t * .53) * .05 + (s.nod || 0); if (this.look) { const q = this.body.worldToLocal(this.tmp.copy(this.look)).sub(this.head.position); hy = clamp(Math.atan2(-q.x, -q.z), -.7, .7); hx = clamp(Math.atan2(q.y, hyp(q.x, q.z)), -(s.neck || .6), .5); } this.head.rotation.y = damp(this.head.rotation.y, hy, 2.6, dt); this.head.rotation.x = damp(this.head.rotation.x, hx, 2.6, dt); this.head.rotation.z = damp(this.head.rotation.z, (s.tilt || 0) + Math.sin(t * .41) * .04, 2, dt); const droop = s.droop ?? 0; this.ant.forEach((q, i) => { const g = i ? 1 : -1; q.rotation.z = damp(q.rotation.z, g * (-droop * .7 + Math.sin(t * 1.1 + i * 2) * .06), 2, dt); q.rotation.x = damp(q.rotation.x, .15 + droop * .5 + clamp(fw * .010, 0, .4), 2, dt); });
    // In a glide the feet stream back. At a hover they uncurl in sequence.
    const tuck = pose === 'glide' ? .50 : pose === 'wrap' || pose === 'shut' ? .32 : 0;
    const trail = Math.max(tuck, smooth(1, 20, fw) * .58);
    const bones = this.legs.skeleton.bones;
    for (let i = 1; i < bones.length; i++) {
      const pair = (i - 1) % 3, side = i < 4 ? -1 : 1, q = bones[i].rotation;
      const swing = pose === 'fly' ? .09 * Math.sin(this.ph - .6 - pair * .52) : 0;
      q.x = damp(q.x, -trail + swing - clamp(vy * .012, -.09, .09), 6 - pair, dt);
      q.z = damp(q.z, side * (.05 + .24 * trail) - this.tl.x * .21, 4.8 - pair, dt);
    }
    // Keep the scripted expression under a quick close and slower reopen.
    // A blink crosses zero even if a frame lands on neither edge of the hold.
    if ((this.blinkT -= dt) < 0) this.blinkT += 2.5 + Math.random() * 4;
    const bl = smooth(.185, .29, this.blinkT) + smooth(.13, 0, this.blinkT);
    const E = W.uEy.value;
    this.lid = damp(this.lid, s.eyes ?? lerp(.76, .80, this.L.w), 8, dt);
    E.x = this.lid * bl;
    E.y = damp(E.y, s.brow ?? (1 - smooth(.2, .8, this.L.w)) * this.scare * -.75, 3, dt);
    E.z = damp(E.z, s.stare ?? 1, 3, dt);
    E.w = this.star;
    const m = (this.L.x + this.L.y + this.L.z) / 3, g = W.uGlow.value; W.uVel.value.copy(this.v); { const k = (1 - smooth(.45, 1, m)) * this.scare * (this.veil ?? 1); W.uEdg.value = damp(W.uEdg.value, this.edge ?? 1, 1.5, dt); W.uSmk.value = damp(W.uSmk.value, k, 3, dt); this.smoke.visible = W.uSmk.value > .02; const e = E.x * (1 - smooth(.2, .8, this.L.w)) * this.scare; this.heart.forEach((h, i) => { h.material.opacity = this.core * [.55, .85][i] * (.86 + .14 * Math.sin(t * 2.3 + i)); }); const gl = damp(this.gl || 1, s.glare || 1, 2, dt); this.gl = gl; this.glare.forEach((q, i) => { q.scale.setScalar(this.g0 * gl); q.material.opacity = Math.min(1, gl) * e * (.34 + .10 * Math.sin(t * 1.7 + i * .3) + .08 * Math.sin(t * 23)); }); } this.halo[0].material.opacity = .13 * smooth(.3, 1, m) * g; this.halo[1].material.opacity = .10 * smooth(.2, 1, this.L.z) * g;
  }
}

// Black smoke ------------------------------------------------------------------------------------------------------------------------
// It boils off the wings of the lost moth and is left hanging in the air behind it. The same sums that bend the wings place every puff
function smokeMesh(u, n, small) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), Q = rng(99), a = new Float32Array(n * 4), b = new Float32Array(n * 2); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < n; i++) { a.set([Q() < .5 ? -1 : 1, Math.pow(Q(), .7), Q(), Q()], i * 4); b.set([Q(), Q() < .62 ? 0 : 1], i * 2); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, transparent: true, depthWrite: false, vertexShader: GLSL + BEND + `attribute vec4 aS;attribute vec2 aT;uniform vec3 uVel;uniform float uSz;uniform vec4 uL;varying vec2 q;varying float al,sd,ed;void main(){
      float h=aT.y,s=aS.x,side=s<0.?uL.x:uL.y,rt=.26+.16*aT.x,ag=fract(uTime*rt+aS.w); vec3 r=vec3(h<.5?mix(1.,21.5,aS.y):mix(1.,13.,aS.y),0.,h<.5?mix(-1.-aS.y*6.,2.6,aS.z):mix(0.,16.,aS.z)); vec3 p=bendW(r,s,h); vec4 w=modelMatrix*vec4(p,1.); float lf=ag/rt;
      w.xyz-=uVel*lf*.62; vec3 cu=vec3(sin(aS.w*40.+lf*1.3),cos(aS.z*50.+lf*1.1),sin(aS.y*60.-lf*1.2)); w.xyz+=(cu*1.5+vec3(0.,1.7,0.))*lf*uSz; float sz=mix(1.4,7.4,pow(ag,.6))*(.7+.6*aT.x)*uSz; al=smoothstep(0.,.10,ag)*pow(1.-ag,1.3)*(1.-smoothstep(.2,.9,side)); sd=aS.w*31.+aT.x*17.; q=position.xy; ed=1.-ag;
      float an=aS.w*6.28+lf*.5*(aT.x-.5),c=cos(an),n=sin(an); vec2 o=vec2(c*position.x-n*position.y,n*position.x+c*position.y)*sz; vec4 v=viewMatrix*w; v.xy+=o; al*=smoothstep(3.,16.,-v.z); gl_Position=al<.004?vec4(2.,2.,2.,1.):projectionMatrix*v; }`,
    fragmentShader: GLSL + `varying vec2 q;varying float al,sd,ed;uniform float uSmk;void main(){ float r=length(q); if(r>1.) discard; float n=fb(q*1.7+sd+vec2(0.,-uTime*.35)),m=fb(q*3.6-sd+vec2(uTime*.25,0.)); vec2 wq=q*1.1+sd+(vec2(n,m)-.5)*1.3; float k=fb(wq+vec2(0.,-uTime*.2)); float d=smoothstep(1.,.05,r+(k-.5)*.8); float a=d*(.62+.45*k)*al*uSmk; if(a<.008) discard; vec3 c=mix(vec3(.004,.003,.014),vec3(.045,.032,.105),smoothstep(.40,.75,k)); c+=vec3(.09,.07,.24)*smoothstep(.45,.10,d)*.35; c+=vec3(1.5,.42,.10)*smoothstep(.70,.86,m)*ed*ed*ed*.30; gl_FragColor=vec4(safe3(c),clamp(a,0.,.93)); }` })); m.frustumCulled = false; m.renderOrder = 5; void small; return m;
}
// Snuffs ------------------------------------------------------------------------------------------------------------------------------
// What is left of a moth when its light has gone out: a scrap of dark with two pale eyes, always hungry, always cold. Touch one with a light and
// it remembers what it was. Nothing in this game is killed.
export class Snuffs {
  constructor(g, n = 40) {
    this.g = g; this.n = n; this.o = []; const p = [], s = [], uv = [], fan = (P, k) => { for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { p.push(q[0] * k, 0, q[1]); s.push(k); uv.push(q[0], q[1]); } };
    for (const k of [-1, 1]) { fan([[.06, -.10], [.30, -.52], [.78, -.86], [1.22, -.74], [1.02, -.52], [1.16, -.34], [.86, -.20], [.92, .02], [.50, .06], [.08, .12]], k); fan([[.06, .04], [.52, .06], [.80, .26], [.62, .38], [.74, .60], [.44, .56], [.40, .86], [.22, .56], [.06, .34]], k); }
    const w = p.length / 3, B = merge([place(ball(.17, '#fff', 10, 8), 0, .02, -.05, 0, 0, 0, 1, .95, 2.1), place(ball(.185, '#fff', 12, 9), 0, .05, -.46)]), bp = B.attributes.position; for (let i = 0; i < bp.count; i++) { p.push(bp.getX(i), bp.getY(i), bp.getZ(i)); s.push(0); uv.push(0, 0); } void w;
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g0.setAttribute('sd', new THREE.Float32BufferAttribute(s, 1)); g0.setAttribute('wv', new THREE.Float32BufferAttribute(uv, 2)); this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g0.setAttribute('at', this.at);
    this.m = new THREE.InstancedMesh(g0, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: GLSL + `attribute float sd;attribute vec2 wv,at;varying float e,k;varying vec2 q;varying vec3 vP,L;void main(){ float f=sin(uTime*13.+at.x*40.)*.85+.15,a=f*abs(sd); vec3 p=vec3(position.x*cos(a),position.y+abs(position.x)*sin(a),position.z); e=abs(sd); k=at.y; q=wv; L=position; /* never right across the lens */ p*=smoothstep(2.2,6.,distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz,cameraPosition)); vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLSL + `varying float e,k;varying vec2 q;varying vec3 vP,L;void main(){ float r=length(q); vec3 c=mix(vec3(.012,.012,.036),vec3(.09,.07,.20),smoothstep(.3,1.3,r)); c+=vec3(.20,.24,.56)*smoothstep(.95,1.35,r)*.55*e; c+=vec3(.12,.10,.30)*smoothstep(.045,.0,abs(fract(atan(q.y,q.x)*2.2+.5)-.5)-.02)*e*.5; if(e<.5){ c=vec3(.03,.03,.075); vec2 d=vec2(abs(L.x)-.085,L.y-.10); if(L.z<-.52) c=mix(c,vec3(1.05,1.25,1.65),smoothstep(.062,.045,length(d))); } c=mix(c,vec3(2.4,1.7,.8),k); gl_FragColor=vec4(safe3(fogged(c,vP)),1.); }` }), n); this.m.frustumCulled = false; this.m.count = 0; g.add(this.m); this.T = new THREE.Object3D(); this.T.rotation.order = 'YXZ'; g.each(dt => this.update(dt));
  }
  // fn(o, dt) is what this one is doing: it moves o.v, and the rest looks after itself
  add(p, fn, o = {}) { if (this.o.length >= this.n) return null; const q = { p: p.clone(), v: V(), s: 1.5, id: Math.random(), t: 0, hot: 0, fn, aim: true, ...o }; this.o.push(q); return q; }
  // Touched by a light: it flares, and there is a little gold moth where it was, going up
  wake(q, quiet) { if (q.gone) return; q.gone = true; this.g.fx.burst(q.p, quiet ? 6 : 16, [2, 1.45, .6], 5, .13); if (!quiet) this.g.audio.s('sprout', {}); this.onWake?.(q); }
  update(dt) {
    const a = this.at.array; this.o = this.o.filter(q => !q.end); this.o.forEach((q, i) => { q.t += dt; if (q.gone) { q.hot = Math.min(1, q.hot + dt * 6); q.gt = (q.gt || 0) + dt; q.v.lerp(V(0, 7, 0), Math.min(1, dt * 2)); if (q.gt > .55) { q.end = true; } } else q.fn(q, dt); q.p.addScaledVector(q.v, dt); const T = this.T, h = hyp(q.v.x, q.v.z); T.position.copy(q.p); T.position.y += Math.sin(q.t * 5 + q.id * 9) * .16; if (h > .4) q.yaw = Math.atan2(-q.v.x, -q.v.z); T.rotation.set(clamp(q.v.y * .05, -.7, .7) + .2, q.yaw || 0, Math.sin(q.t * 3 + q.id * 20) * .35); T.scale.setScalar(q.s * (q.gone ? Math.max(.05, 1 - q.gt * 1.6) : Math.min(1, q.t * 3))); T.updateMatrix(); this.m.setMatrixAt(i, T.matrix); a[i * 2] = q.id; a[i * 2 + 1] = q.hot; }); this.m.count = this.o.length; this.m.instanceMatrix.needsUpdate = this.at.needsUpdate = true;
  }
  get alive() { return this.o.filter(q => !q.gone); }
}

// Light seeds -------------------------------------------------------------------------------------------------------------------------
// Like the parachutes of a dandelion with a spark for a seed. They know where they are going: throw one anywhere near the right way and it finds it
// Blue means roll. Anything that wants rolling through says so for as long as it wants it
export const cueRoll = (g, s = .12) => { g.rollUntil = g.t + s; };
export class Seeds {
  constructor(g, targets) { this.g = g; this.targets = targets; this.o = []; this.cool = 0; this.on = false; this.range = 95; this.ret = null; this.thrown = 0; this.idle = 0; this.want = 0;  const lg = new THREE.Group(); this.mark = lg; { const star = (a, b, c, dir) => { const n = 16; return Array.from({ length: n }, (_, k) => { const r = k % 2 ? b : k % 4 ? c : a, q = k / n * TAU; return new THREE.Vector2(Math.sin(q) * r, Math.cos(q) * r); }); }, sh = new THREE.Shape(star(1.36, .80, 1.00)); sh.holes.push(new THREE.Path(star(1.15, .725, .89))); const M = (o, c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }); const back = new THREE.Shape(star(1.45, .825, 1.055)); back.holes.push(new THREE.Path(star(1.08, .70, .84))); lg.add(new THREE.Mesh(new THREE.ShapeGeometry(back), M(.40, '#5a2f08')), new THREE.Mesh(new THREE.ShapeGeometry(sh), M(.95, '#ffdc74'))); const s = glowSprite('#ffc84a', 2.7, .10); s.material.depthTest = false; lg.add(s); } lg.visible = false; lg.renderOrder = 40; lg.traverse(q => q.renderOrder = 40); g.add(lg); this.pool = Array.from({ length: 7 }, () => { const s = new THREE.Group(), h = glowSprite('#ffd27a', 3.4, .85), c = glowSprite('#fff6da', 1.2, 1); s.add(h, c); s.visible = false; g.add(s); return s; }); g.each(dt => this.update(dt)); }
  // The one most nearly in front, with a preference for close, and a strong one for what can be seen. Anything within a wide cone will do
  pick() { if (this.force) return this.force; const o = this.g.oskA.pos, c = this.g.gfx.cam, d = c.getWorldDirection(V()); let b = null, bs = 1e9; for (const q of this.targets()) { const p = q.p, l = p.distanceTo(o); if (l > (q.range || this.range) || l < 1) continue; const e = p.clone().sub(c.position).normalize().dot(d); if (e < .60) continue; const n = p.clone().project(c), s = l * (1 + (1 - e) * 5) * (q.pri || 1) * (Math.max(Math.abs(n.x), Math.abs(n.y)) > .92 ? 4 : 1); if (s < bs) { bs = s; b = q; } } return b; }
  label() { const g = this.g, c = g.gfx.cam, T = this.ret; const seen = T && (T !== this.force || T.p.clone().sub(c.position).normalize().dot(c.getWorldDirection(V())) > .72); g.ui.aim(T && (seen ? T.p.clone().addScaledVector(V(0, 1, 0).applyQuaternion(c.quaternion), -(this.mark.scale.x * 1.15 + T.p.distanceTo(c.position) * .055)) : g.oskA.pos.clone().add(V(0, 4.4, 0))), c, g.input.key('throw'), T?.verb || 'Light!', !(this.thrown < 4 || this.idle > 5)); }
  throw_() { const g = this.g, pl = g.pl; if (this.cool > 0 || !this.on || g.cut || pl.mode !== 'fly') return false; const T = this.ret, s = this.pool.find(q => !q.visible); if (!s) return false; this.cool = .26; this.thrown++; this.idle = 0; const a = pl.p.J.head.getWorldPosition(V()).add(V(0, .5, 0)), f = T ? T.p.clone().sub(a).normalize() : g.gfx.cam.getWorldDirection(V()); s.visible = true; s.position.copy(a); this.o.push({ s, T, v: f.multiplyScalar(34).add(V((Math.random() - .5) * 14, 9, (Math.random() - .5) * 14)), t: 0 }); pl.p.play(['throw', 'sling', 'throw', 'toss'][this.thrown % 4], { any: true }); this.glow = 1; g.audio.s('seed'); return true; }
  update(dt) {
    const g = this.g; this.cool -= dt; { /* what she is holding shows between her fingers, and flares as it leaves them */ const h = this.palm ||= (() => { const s = glowSprite('#ffd27a', 1, 0); g.add(s); return s; })(), on = this.on && g.pl.mode === 'fly'; this.glow = damp(this.glow || 0, on ? .30 : 0, this.glow > .3 ? 5 : 2, dt); h.visible = this.glow > .01; if (h.visible) { g.pl.p.J.handR.getWorldPosition(h.position); h.material.opacity = Math.min(1, this.glow * 1.3); h.scale.setScalar(.5 + this.glow * 1.6); } } const live = this.on && !g.cut && g.pl.mode === 'fly'; this.ret = live && !g.rollCue ? this.pick() : null; if (live) g.seeds = this; const M = this.mark; M.visible = !!this.ret; if (this.ret) { const c = g.gfx.cam, l = this.ret.p.distanceTo(c.position), s = (this.ret.r || 1.6) * .60 + l * .0085; if (this.last !== this.ret) { this.last = this.ret; this.pop = 1; } this.pop = damp(this.pop || 0, 0, 9, dt); M.position.copy(this.ret.p); M.quaternion.copy(c.quaternion); M.rotateZ(Math.sin(g.t * 1.8) * .14 + this.pop * 1.1); M.scale.setScalar(s * (1 + this.pop * .5) * (1 + .05 * Math.sin(g.t * 5))); }
    // Which button, written on the ring itself. In full until she has the knack of it, and again if she seems to have forgotten; the very first time, the world waits for her
    if (g.seeds === this) { this.idle += this.ret ? dt : 0; if (this.teach && this.ret && !this.thrown && (this.tt = (this.tt || 0) + dt) < 1.7) g.slo = .32; else if (this.teach && this.tt) { this.teach = false; g.slo = null; } }
    if (live && (g.input.h?.act || g.input.h?.click && g.input.mode === 'kb' || g.input.h?.tap || g.input.b?.act && this.cool < -.12)) this.want = .3; if ((this.want -= dt) > 0 && this.throw_()) this.want = 0; // a press a moment too soon is kept, not lost
    this.o = this.o.filter(q => { q.t += dt; const T = q.T && !q.T.gone ? q.T : null; if (T) { const d = T.p.clone().sub(q.s.position), l = d.length(); if (l < 2.2 + (T.r || 1) * .5 || l < q.v.length() * dt * 1.2) { q.s.visible = false; g.fx.burst(T.p, 14, [2.2, 1.6, .7], 6, .13); T.hit?.(); return false; } d.multiplyScalar(1 / l); q.v.lerp(d.multiplyScalar(lerp(38, 86, smooth(.1, .8, q.t))), 1 - Math.exp(-dt * lerp(3, 13, smooth(.1, .7, q.t)))); } else q.v.y -= 6 * dt; q.s.position.addScaledVector(q.v, dt); if (Math.random() < dt * 70) g.fx.add(q.s.position, V((Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2), .7, .11, [2, 1.4, .55, .9], -.6, 1.4); if (q.t > (q.T && q.T === this.force ? 7 : 2.6)) { q.s.visible = false; return false; } return true; });
  }
}

// Bramble clouds ----------------------------------------------------------------------------------------------------------------------
// The same cold thorns that held Osk down, grown wild on the dark, knotted round nothing
let BR; export function brambleGeo() {
  if (BR) return BR; const Q = rng(551), q = (a, b) => a + (b - a) * Q(), l = [], dirs = Array.from({ length: 11 }, (_, i) => { const y = 1 - (i + .5) / 11 * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; return V(Math.cos(a) * r, y, Math.sin(a) * r); });
  for (const [i, d] of dirs.entries()) { const P = [], ax = V(q(-1, 1), q(-1, 1), q(-1, 1)).normalize(), n = 13; for (let k = 0; k <= n; k++) { const t = k / n, a = t * q(4.4, 4.7) + i; const e = d.clone().applyAxisAngle(ax, a * .8); P.push(e.multiplyScalar(lerp(2.6, 5.6, .5 + .5 * Math.sin(t * 7 + i * 2)))); } l.push(paint(tube(P, .34, '#fff', 60, 7, t => .35 + Math.sin(t * PI) * .75), '#2a2146', (c, x, y, z) => c.lerp(T0.set('#5a4a86'), clamp(y * .10 + .3)))); const c = new THREE.CatmullRomCurve3(P); for (let k = 1; k < 13; k++) { const p = c.getPoint(k / 13), o = p.clone().normalize().add(V(q(-.6, .6), q(-.6, .6), q(-.6, .6))).normalize(), L = q(1.1, 2.0), w = p.clone().addScaledVector(o, L * .6).addScaledVector(c.getTangent(k / 13), .35), e = p.clone().addScaledVector(o, L).addScaledVector(c.getTangent(k / 13), 1.0); l.push(paint(tube([p, w, e], .24, '#fff', 6, 5, t => 1.1 - t * 1.08), '#4a3d78', (cc, x, y, z) => cc.lerp(T0.set('#a9b6ee'), smooth(.4, 1, V(x, y, z).distanceTo(p) / L)))); } }
  return BR = merge(l);
}
export class Brambles {
  constructor(g, list, { onSmash, onBump } = {}) { this.g = g; this.onSmash = onSmash; this.onBump = onBump; const mt = toon({ key: 'bramble', vc: true, rim: 1.2, post: 'outgoingLight+=diffuseColor.rgb*vec3(.55,.62,1.)*.35+vec3(.16,.19,.46)*pow(rv,2.)*.7;' }); this.o = list.map(([p, s = 1], i) => { const q = new THREE.Group(), m = mesh(brambleGeo(), mt); q.position.copy(p); m.rotation.set(i * 1.7, i * 2.3, i); m.scale.setScalar(s); q.add(m); const smoke = Array.from({ length: 5 }, (_, k) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.puff || tex.glow, color: '#1a1840', transparent: true, opacity: .5, depthWrite: false })); h.material.fog = false; h.scale.setScalar((9 + k * 1.6) * s); h.position.set(Math.cos(k * 2.2) * 2.4 * s, Math.sin(k * 3.1) * 1.8 * s, Math.sin(k * 2.2) * 2.4 * s); q.add(h); return h; }), heart = glowSprite('#ffb45a', 5 * s, .30); q.add(heart); g.add(q); return { p: q.position, q, m, smoke, heart, r: 5.6 * s, s, t: 0, st: 0 }; }); g.each(dt => this.update(dt)); }
  get left() { return this.o.filter(b => !b.st); }
  smash(b) { const g = this.g; if (b.st) return; b.st = 1; b.t = 0; g.fx.burst(b.p, 46, [.55, .50, 1.25], 15, .26); g.fx.burst(b.p, 34, [2.1, 1.5, .55], 11, .20); for (let i = 0; i < 26; i++) g.fx.add(b.p, V((Math.random() - .5) * 20, (Math.random() - .2) * 16, (Math.random() - .5) * 20), 1.6, .30, Math.random() < .6 ? [.62, .86, .26, 1] : [1.1, .78, .25, 1], -5, 1.2); g.audio.s('smash'); g.cam.shake = Math.max(g.cam.shake, .5); this.onSmash?.(b); }
  update(dt) { const g = this.g, o = g.oskA, fly = g.pl.mode === 'fly' && !g.cut; for (const b of this.o) { b.m.rotation.y += dt * .16; b.m.rotation.x += dt * .07; if (b.st) { b.t += dt; const k = b.t / .5; b.m.scale.setScalar(b.s * (1 + k * .9)); b.q.visible = k < 1; b.m.visible = k < .35; b.smoke.forEach(h => h.material.opacity = .5 * Math.max(0, 1 - k)); b.heart.material.opacity = Math.max(0, 1 - k); b.heart.scale.setScalar(5 * b.s * (1 + k * 4)); continue; } b.heart.material.opacity = .22 + .12 * Math.sin(g.t * 2.2 + b.r); if (!fly) continue; { const f = fwd(o.yaw), x = b.p.x - o.pos.x, z = b.p.z - o.pos.z, a = x * f.x + z * f.z; if (a > 0 && a < 11 + g.pl.fly.speed * .75 && Math.abs(x * -f.z + z * f.x) < b.r + 1 && Math.abs(b.p.y - o.pos.y - 1.4) < b.r + 2) cueRoll(g); } const d = V(o.pos.x - b.p.x, o.pos.y + 1.4 - b.p.y, o.pos.z - b.p.z), l = d.length(), R0 = b.r + 2.4; if (g.pl.ball > 0) { if (l < R0 + 1.6) this.smash(b); } else if (l < R0) { d.multiplyScalar(1 / Math.max(l, .01)); o.pos.addScaledVector(d, R0 - l); if (!(b.bt > 0)) { b.bt = 1; g.pl.fly.speed *= .3; g.audio.s('prick'); g.cam.shake = .5; g.osk.play('flinch'); this.onBump?.(b); } } b.bt = (b.bt || 0) - dt; } }
}

// The wind off its wings -------------------------------------------------------------------------------------------------------------
// One beat of those wings pushes a great smoking ring of cold air across the sky. Uncurled, Osk is knocked back by it. Curled, he goes through like a stone through a paper screen
// What the wind meets when he is curled up is a ball of shut scales with nothing on it to get hold of. It parts, and he comes out of the far side of it
// opening, leaves and all; and what it meets when he is not is two great sails
export class Gusts {
  burst(q) {
    const g = this.g, o = g.oskA, pl = g.pl, c = o.pos.clone().add(V(0, 1.7, 0)), f = fwd(o.yaw); g.audio.s('through'); g.audio.s('whoosh'); pl.fly.boost = 1.35; pl.ball = Math.min(pl.ball, .16); pl.ballCd = Math.min(pl.ballCd, .7);
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, s = V(-f.z * Math.cos(a), Math.sin(a), f.x * Math.cos(a)); g.fx.add(c.clone().addScaledVector(s, 2.4), s.multiplyScalar(17 + Math.random() * 9).addScaledVector(f, -6), .75, .12 + Math.random() * .22, [.75, 1.15, 1.4, .95], 0, 1.4); }
    this.fl.burst(c, 60, ['#a8d850', '#e8d25a', '#7cc05a', '#f4b04a'], { r: 2.4, up: 4, out: 9, s: .62, l: 3.4, dir: f.clone().multiplyScalar(pl.fly.speed * .75) }); g.later(.22, () => { pl.whirl = { t: 0, d: .95, n: 1, dir: Math.random() < .5 ? 1 : -1 }; g.osk.play('burst'); g.osk.happy = 1; g.oskV('joy', { v: .7 }); });
    { let t = 0; const u = g.each(dt => { t += dt / Math.max(.2, g.slo ?? 1); g.slo = t < .30 ? .38 : lerp(.38, 1, smooth(.30, .62, t)); if (t > .62 || g.cut) { g.slo = null; g.off(u); } }); } g.cam.kick = .3; for (const [p, a] of [[pl.p, 'prize'], [g.jRide ? g.juni.p : null, 'gasp']]) if (p) { const was = p.face; p.setFace('joy'); g.later(.35, () => p.play(a, { any: true })); g.later(1.7, () => !g.cut && p.setFace(was || 'brave')); }
  }
  blown(q) {
    const g = this.g, o = g.oskA, pl = g.pl, c = o.pos.clone().add(V(0, 1.7, 0)); pl.whirl = { t: 0, d: 1.5, n: 2, dir: Math.random() < .5 ? 1 : -1, wob: 1 }; g.osk.play('blown'); g.oskV('yelp', { v: .9 }); this.fl.burst(c, 34, ['#7cc05a', '#5a9a48', '#c8b84a'], { r: 2, up: 3, out: 6, s: .5, l: 3.4, dir: q.d.clone().multiplyScalar(16) }); for (const p of [pl.p, g.jRide ? g.juni.p : null]) if (p) { const was = p.face; p.setFace('shout'); g.later(1.5, () => !g.cut && p.setFace(was || 'brave')); }
  }
  constructor(g, { onThrough, onHit, rip } = {}) { this.g = g; this.rip = rip; this.fl = new Flutter(g, 170, { leaf: true, glow: .25 }); this.onThrough = onThrough; this.onHit = onHit; this.o = []; this.push = V(); this.pool = Array.from({ length: 5 }, () => { const k = { value: 0 }, sd = { value: 0 }, op = { value: 0 }, m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.2), new THREE.ShaderMaterial({ uniforms: { ...U, k, sd, op }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 q0;void main(){ q0=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLSL + `uniform float k,sd,op;varying vec2 q0;void main(){ vec2 q=q0; if(op>0.){ if(abs(q.x)<op*(1.-.25*q.y*q.y)) discard; q.x-=sign(q.x)*op; q.y*=1.+op*.25; } float r=length(q),a=atan(q.y,q.x); if(r>1.6) discard; vec2 w=vec2(cos(a),sin(a)); float n=fb(w*2.2+vec2(sd,r*3.-uTime*1.6)),ph=a*3.+log(r+.08)*5.2+uTime*11.+n*2.6; float arm=pow(.5+.5*cos(ph),1.7),th=pow(.5+.5*cos(ph*3.+n*5.),6.); float b=smoothstep(.16,.52,r)*smoothstep(1.55,.70,r+(n-.5)*.5); vec3 c=mix(vec3(.05,.16,.42),vec3(.42,.86,1.25),arm); c+=vec3(.75,.95,1.1)*th*arm*.8; float al=b*(arm*.62+th*arm*.38); if(al<.01) discard; gl_FragColor=vec4(safe3(c),clamp(al,0.,.92)*k); }` })); m.visible = false; m.frustumCulled = false; m.renderOrder = 6; g.add(m); const m2 = new THREE.Mesh(m.geometry, m.material); m2.scale.set(-.62, .62, 1); m2.position.z = -.42; m2.frustumCulled = false; m2.renderOrder = 6; m.add(m2); return { m, k, sd, op }; }); g.each(dt => this.update(dt)); }
  add(p, dir, { v = 34, r0 = 5, r1 = 15, life = 3.4 } = {}) { const q = this.pool.find(o => !o.m.visible); if (!q) return; const d = dir.clone().normalize(); q.m.visible = true; q.m.position.copy(p); q.m.lookAt(p.clone().add(d)); q.sd.value = Math.random() * 40; q.op.value = 0; this.o.push({ ...q, d, v, r0, r1, life, t: 0, pa: null }); }
  update(dt) {
    const g = this.g, o = g.oskA, pl = g.pl, live = pl.mode === 'fly' && !g.cut; if (this.push.lengthSq() > .01) { if (live) o.pos.addScaledVector(this.push, dt); this.push.multiplyScalar(Math.exp(-dt * 2.4)); }
    let cue = false; this.o = this.o.filter(q => { q.t += dt; q.m.position.addScaledVector(q.d, q.v * dt); const R = lerp(q.r0, q.r1, smooth(0, 1.4, q.t)); q.m.scale.setScalar(R); q.m.rotateZ(dt * 1.3); q.k.value = smooth(0, .25, q.t) * (1 - smooth(q.life - .6, q.life, q.t)) * (q.st ? Math.max(0, 1 - (q.t - q.st) * (q.won ? 1.5 : 3)) : 1); if (q.won) q.op.value = .85 * smooth(0, .5, q.t - q.st);
      // It takes whatever it meets: rags of cloud go round and round in it, and thorns come apart like wet paper
      if (!q.st) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, r = R * (.4 + Math.random() * .7), c = Math.cos(a), s = Math.sin(a), X = V(c, s, 0).applyQuaternion(q.m.quaternion), Y = V(-s, c, 0).applyQuaternion(q.m.quaternion); g.fx.add(q.m.position.clone().addScaledVector(X, r), Y.multiplyScalar(22).addScaledVector(q.d, q.v * .8), .5, .10 + Math.random() * .22, [.65, 1.0, 1.35, .7], 0, .6); } if (this.rip) for (const b of this.rip().left) if (b.p.distanceTo(q.m.position) < R * .9 + b.r) { this.rip().smash(b); q.t0 = 1; this.onRip?.(b); }
      const x = V(o.pos.x, o.pos.y + 1.6, o.pos.z).sub(q.m.position), a = x.dot(q.d), l = Math.sqrt(Math.max(0, x.lengthSq() - a * a)); if (live && !q.st && q.pa != null && q.pa > 0 && a <= 0 && l < R * 1.12) { q.st = q.t; if (pl.ball > 0 || (pl.bk || 0) > .3) { q.won = true; q.v *= .25; this.burst(q); this.onThrough?.(); } else { this.push.addScaledVector(q.d, 20); pl.fly.speed *= .3; g.cam.shake = 1.1; g.audio.s('gale'); this.blown(q); this.onHit?.(); } } q.pa = a; if (live && !q.st && a > 0 && a < Math.max(q.v, (q.v + pl.fly.speed) * .92) && l < R * 1.3) { cue = true; if (!q.told) { q.told = true; g.audio.s('gust', { v: 1 }); } }
      if (q.t > q.life) { q.m.visible = false; return false; } return true; });
    g.rollCue = cue; if (cue) cueRoll(g);
  }
}
