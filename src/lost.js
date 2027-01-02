// Chapter seven. The oldest moth in the world, what it was afraid of, and the way home.
import * as THREE from 'three';
import { GLSL, U, glowSprite, mesh, toon, tex, tube, merge, paint } from './gfx.js';
import { V, clamp, lerp, smooth, hyp, ease, damp, dampAng, angDiff, TAU, rng } from './util.js';
import { PLACES } from './terrain.js';
import { Moths } from './creatures.js';
import { handLantern } from './people.js';
import { fwd } from './player.js';
import { Snuffs, Seeds, Gusts, brambleGeo } from './firstmoth.js';
import { chat, Leader, thread } from './aloft.js';
import { finale, homeAgain } from './ending.js';
import { Moment, prepareMoment } from './memory.js';
import { mural } from './murals.js';
import { wetTuesday } from './doorstep.js';
import { limber, shuffle, sink, curl } from './settle.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
import { nextAutumn } from './field.js';
import { soar } from './soar.js';
import { dragged } from './drag.js';
import { greyHill } from './barren.js';
import { daybreak } from './daybreak.js';

// Round and round over the sea, because it does not know where to go
const RING = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + 1.9; return V(40 + Math.cos(a) * 128, 52 + Math.sin(a * 2) * 7, -505 - Math.sin(a) * 104); });
// Where the knots are, on each side: which wing, how far along it, how far back
const KNOT = [[0, 6.6, -1.4], [0, 12.6, -2.2], [0, 17.6, -4.6], [1, 7.6, 7.2]];

// The place inside ----------------------------------------------------------------------------------------------------------------------
// A hollow the size of a church, made of folded wings. The floor is fur. All the lights it ever swallowed are asleep in it
const O = V(60, 300, -480), RAD = 36, singer = { x: -1, z: -19.5 };
class Hollow {
  constructor(g) {
    this.g = g; const Q = rng(415), L = this.L = { value: 0 }, sh = { ...U, uLt: L, uO: { value: O } }, S = this.o = new THREE.Group(); S.position.copy(O); g.add(S); this.lt = 0; this.col = g.phys.cyl(O.x, O.y - 3, O.z, RAD + 3, 3); g.scope.c.push(this.col);
    // The walls: great soft pleats drawn together overhead. Dark, they are only a feeling of something breathing; lit, it is like being inside a paper lantern
    const wall = new THREE.Mesh(new THREE.SphereGeometry(RAD + 2, 96, 48, 0, TAU, 0, Math.PI * .56), new THREE.ShaderMaterial({ uniforms: sh, side: THREE.BackSide, vertexShader: GLSL + `varying vec3 p0,vP;void main(){ vec3 p=position; float a=atan(p.z,p.x),h=clamp(p.y/${(RAD + 2).toFixed(1)},0.,1.); float f=sin(a*22.+sin(h*5.+a*2.)*1.2); p.xz*=1.-.045*f*(1.-h*.5)-.02*sin(uTime*.7+h*3.); p.y*=.86+.02*sin(uTime*.7); p0=vec3(a,h,f); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLSL + `uniform float uLt;uniform vec3 uO;varying vec3 p0,vP;void main(){ float a=p0.x,h=p0.y,f=p0.z; float br=.5+.5*sin(uTime*.7); float v=smoothstep(.10,.0,abs(fract(a*7.0028+sin(h*9.+a*3.)*.10)-.5)); float v2=smoothstep(.16,.0,abs(fract(a*21.008+sin(h*14.)*.22)-.5))*smoothstep(.95,.5,h); float n=fb(vec2(a*6.,h*9.)); vec3 l=uLamp.xyz-vP; float lp=uLamp.w*6./(6.+dot(l,l)*.10);
        vec3 d=vec3(.018,.014,.040)*(.6+.5*f)+vec3(.05,.05,.13)*(v*.8+v2*.4)*(.35+.4*br)*(1.-h*.5)+vec3(.10,.06,.05)*lp*(.6+.5*f+.6*v);
        // Two of the wing's own eyes, shut, folded into the walls
        for(int i=0;i<4;i++){ float ca=-2.6+float(i)*1.57; vec2 q=vec2((a-ca)*2.1*(1.-h*.45),(h-.46)*3.1); float r=length(q); d+=vec3(.10,.10,.24)*smoothstep(.06,.0,abs(r-.52))*.5+vec3(.07,.07,.18)*smoothstep(.05,.0,abs(r-.34))*.5; }
        vec3 c=mix(vec3(1.35,.78,.42),vec3(1.5,1.16,.78),smoothstep(-.6,.9,f+n-.4)); c=mix(c,vec3(1.35,.56,.52),smoothstep(.35,.0,h)*.6); c=mix(c,vec3(.72,.30,.12),(v*.65+v2*.35)*.75); for(int i=0;i<4;i++){ float ca=-2.6+float(i)*1.57; vec2 q=vec2((a-ca)*2.1*(1.-h*.45),(h-.46)*3.1); float r=length(q); c=mix(c,vec3(2.2,1.6,.7),smoothstep(.36,.30,r)); c=mix(c,vec3(.55,.16,.14),smoothstep(.05,.02,abs(r-.40))); c=mix(c,vec3(1.5,1.2,.9),smoothstep(.05,.02,abs(r-.52))); }
        // Light comes up from the middle of the floor and climbs
        float k=smoothstep(h*.75-.05,h*.75+.30,uLt*1.15); vec3 o=mix(d,c*(.80+.10*br),k)+vec3(1.6,.9,.35)*k*(1.-k)*1.8; gl_FragColor=vec4(safe3(o),1.); }` })); wall.position.y = -1; S.add(wall);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(RAD + 2.5, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: sh, vertexShader: 'varying vec3 vP;void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: GLSL + `uniform float uLt;uniform vec3 uO;varying vec3 vP;void main(){ float n=fb(vP.xz*.5),m=fb(vP.xz*3.),r=length(vP.xz-uO.xz)/${RAD.toFixed(1)}; vec3 l=uLamp.xyz-vP; float lp=uLamp.w*3./(3.+dot(l,l)*.45); vec3 d=vec3(.013,.010,.036)*(.5+n)+vec3(.13,.065,.055)*lp*(.4+.6*m); float k=smoothstep(r-.12,r+.18,uLt*1.4); vec3 c=mix(vec3(.80,.44,.30),vec3(1.10,.80,.50),n); gl_FragColor=vec4(safe3(mix(d,c*(.6+.4*m),k)),1.); }` })); floor.position.y = .01; S.add(floor);
    // Fur underfoot, knee deep in places. It leans away from her and closes again behind
    { const n = g.save.q === 'low' ? 24000 : 46000, geo = new THREE.InstancedBufferGeometry(), P = [], K = 3; for (let i = 0; i < K; i++) { const a = i / K, b = (i + 1) / K, w = t => .024 * (1 - t * t) + .001; for (const q of [[-w(a), a], [w(a), a], [w(b), b], [-w(a), a], [w(b), b], [-w(b), b]]) P.push(q[0], q[1], 0); } geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const A = new Float32Array(n * 4), B = new Float32Array(n * 2);
      // Press a shallow nest into the fur. The low pile clears even the fully spread wings.
      // The gradual rise beyond it keeps all the low camera angles clear when the fur blows inward.
      for (let i = 0; i < n; i++) {
        const r = Math.pow(Q(), .56) * (RAD - .5), a = Q() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
        const angle = Q() * TAU, height = .24 + Q() * .30 + .30 * Math.pow(.5 + .5 * Math.sin(x * .5) * Math.cos(z * .43), 2);
        const pile = lerp(.043, 1, smooth(1.3, 6.5, hyp(x - singer.x, z - singer.z)));
        A.set([x, z, angle, height * pile], i * 4); B.set([Q(), Q()], i * 2);
      }
      geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 2)); geo.instanceCount = n;
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: sh, side: THREE.DoubleSide, vertexShader: GLSL + `attribute vec4 aA;attribute vec2 aB;uniform vec3 uO;varying float h,r,q;varying vec3 vP;void main(){ h=position.y; q=aB.x; float c=cos(aA.z),s=sin(aA.z),H=aA.w; vec3 b=vec3(uO.x+aA.x,uO.y,uO.z+aA.y); float w=sin(uTime*.9+b.x*.35+b.z*.28)*.5+sin(uTime*2.1+aB.y*6.)*.12; vec3 p=b+vec3(c*position.x,0.,s*position.x)*(1.+aB.y)*min(1.,.3+5.*H); vec2 d=vec2(-s,c)*(.32+.3*aB.x)+vec2(.35,.2)*w; vec2 e=b.xz-uPlayer.xz; float l=length(e); d+=e/max(l,.1)*1.5*smoothstep(1.15,.2,l)*step(abs(uPlayer.y-uO.y),3.); float t=h*h; p.xz+=d*t*H; p.y+=H*h*(1.-.35*dot(d,d)*h); r=length(aA.xy)/${RAD.toFixed(1)}; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: GLSL + `uniform float uLt;varying float h,r,q;varying vec3 vP;void main(){ vec3 l=uLamp.xyz-vP; float lp=uLamp.w*2.6/(2.6+dot(l,l)*.55); vec3 d=mix(vec3(.012,.010,.034),mix(vec3(.080,.070,.200),vec3(.15,.13,.30),q),h*h)+mix(vec3(.05,.025,.030),mix(vec3(.62,.34,.24),vec3(.50,.30,.42),q),h*h)*lp*(.2+.8*h); float k=smoothstep(r-.12,r+.16,uLt*1.4); vec3 c=mix(vec3(.62,.30,.22),mix(vec3(1.35,1.05,.66),vec3(1.40,.80,.62),step(.72,q)),h); gl_FragColor=vec4(safe3(mix(d,c,k)+vec3(1.4,.8,.3)*k*(1.-k)*1.6*h),1.); }` })); m.frustumCulled = false; S.add(m); m.position.copy(O).negate(); }
    // The lights it swallowed, asleep in the fur. They stir as she goes by
    { const n = 240, geo = new THREE.BufferGeometry(), A = new Float32Array(n * 3), B = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = Math.sqrt(Q()) * (RAD - 3), a = Q() * TAU; A.set([O.x + Math.cos(a) * r, O.y + .10 + Q() * .30, O.z + Math.sin(a) * r], i * 3); B.set([Q(), Q(), Q()], i * 3); } geo.setAttribute('position', new THREE.BufferAttribute(A, 3)); geo.setAttribute('aB', new THREE.BufferAttribute(B, 3)); const pm = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { ...sh, uUp: this.up = { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: GLSL + `uniform float uPH;attribute vec3 aB;uniform float uLt,uUp;varying float k,q;void main(){ vec3 p=position; float d=distance(p.xz,uPlayer.xz),near=smoothstep(5.5,1.,d); k=.16+.10*sin(uTime*.8+aB.x*40.)+near*.75+uLt*.9; float u=max(0.,uUp-aB.y*2.2); p.y+=near*(.25+.12*sin(uTime*2.+aB.y*9.))+u*u*(.5+aB.z*.8)+u*.6; p.xz+=vec2(sin(u*1.3+aB.x*9.),cos(u*1.1+aB.z*9.))*u*.5; q=aB.z; vec4 v=viewMatrix*vec4(p,1.); gl_PointSize=min(90.,(.55+.35*aB.z+near*.35)*projectionMatrix[1][1]*uPH*.5/max(.2,-v.z)); gl_Position=projectionMatrix*v; }`, fragmentShader: GLSL + `varying float k,q;void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float c=smoothstep(.24,.06,r),g=pow(1.-r,2.4); vec3 t=mix(vec3(1.,.62,.24),vec3(1.,.50,.42),step(.7,q)); gl_FragColor=vec4(t*(g*.55+c*1.6)*k,1.); }` })); pm.frustumCulled = false; pm.position.copy(O).negate(); S.add(pm); this.pm = pm; }
    this.want = 0; g.each(dt => { this.lt = damp(this.lt, this.want, .55, dt); L.value = this.want ? Math.max(this.lt, Math.min(this.want, this.lt + .002)) : this.lt; if (this.rise) this.up.value += dt; });
  }
  at(x, z) { return V(O.x + x, O.y, O.z + z); }
}
// A light that remembers something -------------------------------------------------------------------------------------------------------
function memory(g, p, c) { const o = new THREE.Group(); o.position.copy(p); const a = glowSprite(c, 2.6, .6), b = glowSprite('#ffffff', .62, .9), r = new THREE.Mesh(new THREE.RingGeometry(.42, .45, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); o.add(a, b, r); g.add(o); const q = { o, k: 1, a }; g.each(dt => { const t = g.t; o.position.y = p.y + 1.15 + Math.sin(t * 1.4 + p.x) * .10; r.quaternion.copy(g.gfx.cam.quaternion); const s = 1 + (t * .5 % 1) * 1.6; r.scale.setScalar(s); r.material.opacity = .5 * (1 - (s - 1) / 1.6) * q.k; a.material.opacity = (.50 + .12 * Math.sin(t * 2.1 + p.z)) * q.k; b.material.opacity = .9 * q.k; if (Math.random() < dt * 9 * q.k) g.fx.add(o.position.clone().add(V((Math.random() - .5) * .8, (Math.random() - .5) * .8, (Math.random() - .5) * .8)), V(0, .3, 0), 1.4, .035, [1.2, 1.2, 1.6, 1], 0, .2); }); return q; }

export async function firstMoth(g) {
  g.spark.set(.5); g.juni.p.glad = .55; await greyHill(g);
  const { pl, juni, osk, b } = g, o = g.oskA, FM = g.theMoth(); g.spark.set(.5); juni.p.glad = .55; g.sky.set('dread'); g.audio.play('hush'); g.killY = 5; g.canFly = true; g.sky.shadowSize(26); juni.p.root.visible = true; juni.held = true; pl.brolly = true; b.setBeacon(0); b.beacon = 0; b.beamAuto = false; b.beam2.visible = false; osk.setUmbrella(false); osk.mood = 'worry'; b.lamps.forEach(l => l.userData.light(false));
  const board = () => { g.jRide = true; juni.held = true; juni.pose = 'ride'; g.mount(true); pl.fly.speed = 15; pl.fly.pitch = 0; }, lead = new Leader(g, FM, RING, { gap: 40, loop: true }), at = s => lead.c.getPointAt(((s / lead.L) % 1 + 1) % 1), tan = s => lead.c.getTangentAt(((s / lead.L) % 1 + 1) % 1); const place = () => { const q = at(lead.p), t = tan(lead.p); o.pos.copy(q).add(V(0, 15, 0)); o.yaw = osk.root.rotation.y = Math.atan2(-t.x, -t.z); }; lead.s = 40; lead.p = 0; g.putOsk(0, 90, -400, 0, 'stand'); place(); board(); place(); const S = { pose: 'fly', flap: .3, rate: .8 }; FM.core = .55; FM.root.position.copy(at(lead.s)); FM.root.rotation.y = o.yaw; pl.p.setFace('worry'); juni.p.setFace('worry');
  let phase = 0, wind = 0, gt = 9, sp = 12; g.unstick = () => pl.mode === 'foot' ? false : g.blink(() => { place(); if (pl.mode !== 'fly') board(); });
  const move = dt => { lead.update(dt, wind > 0 ? .7 : 1); if (wind > 0) { wind -= dt; S.pose = wind > .3 ? 'rear' : 'throw'; } else S.pose = 'fly'; FM.update(dt, { ...S, bank: lead.bk }); g.dread = FM.fear(g.gfx.cam.position) * .55 * (1 - done / 11); g.rumble = .2 * (1 - done / 9); FM.shadow(null); };
  let turn = 'light', rest = 0, puffs = 0, done = 0; const drive = g.each(dt => { if (phase === 0) move(dt); });
  g.fade(0, 1.8);

  // The knots: throw a light at each until it lets go --------------------------------------------------------------------------------------
  const mt = toon({ key: 'bramble', vc: true, rim: 1.2, post: 'outgoingLight+=diffuseColor.rgb*vec3(.55,.62,1.)*.35+vec3(.16,.19,.46)*pow(rv,2.)*.7;' }), knots = []; for (const side of [-1, 1]) for (const [hind, x, z] of KNOT) { const q = new THREE.Group(), m = mesh(brambleGeo(), mt), h = glowSprite('#ffb050', 7, .75), h2 = glowSprite('#fff0c8', 2.2, .9); m.scale.setScalar(.40); q.add(m, h, h2); g.add(q); const K = { p: q.position, q, m, h, h2, side, hind, x, z, r: 2.6, hp: 2, get verb() { return this.hp > 1 ? 'to loosen the knot' : 'once more to undo it'; }, i: knots.length, k: 0, shake: 0, range: 110 }; K.hit = () => { if (K.gone) return; K.hp--; K.shake = 1; if (K.hp > 0) { g.audio.s('ting', { n: done }); g.fx.burst(K.p, 16, [1.8, 1.2, .5], 7, .16); } else undo(K); }; knots.push(K); }
  const free = new Moths(g.scene, 640); free.u.op.value = .8; free.u.amt.value = 0; free.u.rad.value = 24; free.u.sz.value = .34; g.scope.o.push(free.m); const TUNE = [[0, 1], [0, 2], [1, 3], [2, 4], [0, 3], [2, 5], [3, 5], [0, 5]];
  const undo = K => { K.gone = true; done++; g.fx.burst(K.p, 60, [2.2, 1.55, .6], 15, .24); g.fx.burst(K.p, 24, [.5, .45, 1.1], 10, .22); g.audio.s('good'); g.audio.s('smash', {}); { const [a, z] = TUNE[done - 1]; g.audio.s('moth', { from: a, to: z, v: .55, lit: done > 5, slow: .7 }); } g.ui.sub(`Knots undone ${done} of 8`); if (done === 1 || done === 3 || done === 5) { turn = 'rest'; rest = 1.7; puffs = done === 1 ? 1 : 2; seeds.on = g.armed = false; for (const q of sn.alive) { q.aim = false; q.fn = (q, dt) => { q.v.lerp(V(0, 14, 0), Math.min(1, dt * 2)); if ((q.away = (q.away || 0) + dt) > 1.4) q.end = true; }; } }
    const T = { 1: [['Tansy', 'Look! There’s colour underneath!', 'wow']], 3: [['Juniper', 'Those are our moths! From the lighthouse!', 'joy']], 5: [['Tansy', 'It’s all right. It’s all right, we’re only undoing it.', 'tender']], 6: [['Juniper', 'It’s stopped trying to blow us away.', 'wow']] }[done]; if (T) chat(g, T); if (done === 5) { osk.mood = 'happy'; } };
  const seeds = new Seeds(g, () => [...knots.filter(k => !k.gone && k.seen), ...sn.alive]), sn = new Snuffs(g, 12), gu = new Gusts(g, { onHit: () => g.once('gust7', 'Press {roll} as the ring of wind reaches you, and Osk rolls right through it.') }); seeds.range = 110;
  const kn = g.each(dt => { const c = g.gfx.cam.position; for (const K of knots) { FM.spot(K.side, K.hind, K.x, K.z, K.p); K.p.y += .5; K.seen = true; if (K.gone) { K.k = Math.min(1, K.k + dt * .45); FM.heal(K.i, K.side, K.x, K.z, ease.io(K.k)); K.m.scale.setScalar(.40 * Math.max(.001, 1 - K.k * 5)); K.h.material.opacity = .75 * Math.max(0, 1 - K.k * 2.2); K.h2.material.opacity = Math.max(0, .9 - K.k * 4); K.h.scale.setScalar(7 + K.k * 26); continue; } K.shake = Math.max(0, K.shake - dt * 1.6); K.m.rotation.y += dt * (.3 + K.shake * 9); K.m.rotation.x += dt * .17; K.m.scale.setScalar(.40 * (1 + K.shake * .22 * Math.sin(g.t * 50))); K.h.material.opacity = .55 + .2 * Math.sin(g.t * 2 + K.i) + K.shake * .4; } free.u.c.value.copy(FM.root.position).add(V(0, 9, 0)); free.u.amt.value = damp(free.u.amt.value, done / 8, 1, dt); free.u.tail.value.copy(FM.v).multiplyScalar(-.8); void c;
    if (g.cut || phase) return; { const d = V(o.pos.x, o.pos.y + 1.2, o.pos.z).sub(FM.root.position), l = d.length(); if (l < 9) o.pos.addScaledVector(d.multiplyScalar(1 / Math.max(l, .1)), 9 - l); }
    if (wind > 0) { if (wind <= .3 && !S.gone) { S.gone = true; g.audio.s('beat', { v: 1.1 }); const p = FM.root.position.clone().add(V(0, 3, 0)), q = V(o.pos.x, o.pos.y + 1.6, o.pos.z).addScaledVector(fwd(o.yaw), pl.fly.speed * .5); gu.add(p, q.sub(p), { v: 26, r0: 4 }); } }
    // One thing at a time: knots to throw lights at; or its wings go up, and there is wind to roll through. With a breath in between
    else if (turn !== 'light') { const quiet = !gu.o.some(q => !q.st && q.t < 2.4); if (turn === 'rest' && quiet && (rest -= dt) < 0) { if (puffs) { turn = 'wind'; gt = .5; g.ui.sub('Roll through the wind!'); g.ui.hint('Its wings are going up. Get ready to roll!', 3.5); } else { turn = 'light'; seeds.on = g.armed = true; g.ui.sub(`Knots undone ${done} of 8`); } } else if (turn === 'wind' && quiet && (gt -= dt) < 0) { if (puffs-- > 0) { gt = 1.5; wind = 1.05; S.gone = false; } else { puffs = 0; turn = 'rest'; rest = 1.1; } } }
    if (turn === 'light' && (sp -= dt) < 0 && done < 6 && sn.alive.length < 4) { sp = 11; for (const k of [-1, 1]) { const q = sn.add(FM.root.position.clone().add(V(k * 7, 1, 2)), (q, dt) => { const T = V(o.pos.x, o.pos.y + 2, o.pos.z).addScaledVector(fwd(o.yaw), 7); q.v.lerp(T.sub(q.p).multiplyScalar(1.4).clampLength(3, 21), Math.min(1, dt * 1.6)); if (q.p.distanceTo(V(o.pos.x, o.pos.y + 2, o.pos.z)) < 3.4) { if (pl.ball > 0) sn.wake(q); else { q.end = true; g.audio.s('hiss'); g.cam.shake = .3; pl.fly.speed *= .75; g.fx.burst(q.p, 12, [.4, .4, .9], 6, .16); } } if (q.t > 16) q.end = true; }, { s: 1.8 }); if (q) { q.r = 1.8; q.pri = 1.5; q.hit = () => sn.wake(q); } } } });
  // Going round and round -----------------------------------------------------------------------------------------------------------------
  await g.scene_(async () => {
    g.oskScript = true; const f = g.each(dt => { const v = 15; lead.p += 0; const q = at(lead.p + v * dt), t = tan(lead.p); lead.p += v * dt; o.pos.copy(q).add(V(0, 15 + Math.sin(g.t * .8), 0)); const ny = Math.atan2(-t.x, -t.z); pl.fly.bank = damp(pl.fly.bank, clamp(angDiff(o.yaw, ny) * 6, -.4, .4), 2, dt); o.yaw = dampAng(o.yaw, ny, 3, dt); osk.root.rotation.y = o.yaw; osk.update(dt, { pose: 'fly', bank: pl.fly.bank }); pl.seat(dt); }), R = () => V(Math.cos(o.yaw), 0, -Math.sin(o.yaw)), F = () => fwd(o.yaw);
    g.camFn((p, l, k, tt) => { const m = FM.root.position; p.copy(m).addScaledVector(F(), 34 - tt * 1.6).addScaledVector(R(), -26 + tt * 1.4).add(V(0, 12 - tt * .4, 0)); l.copy(m).add(V(0, 3, 0)); }, 60, 52, 48); await g.wait(1.6); g.audio.s('mothBreath', { v: .9 }); await g.wait(5.2);
    g.camFn((p, l, k, tt) => { p.copy(o.pos).addScaledVector(F(), 6.4).addScaledVector(R(), 2.8 - tt * .1).add(V(0, 4.0, 0)); l.copy(o.pos).add(V(0, 2.7, 0)); }, 60, 40, 38); await g.lines([['Juniper', 'It’s the wings. Every time they beat, the wind drags us round again.', 'worry'], ['Tansy', 'Osk can’t get out of it! He’s trying and trying!', 'worry']]);
    FM.veil = .22; FM.edge = 2; g.camFn((p, l, k, tt) => { const q = Math.min(tt, 9), m = FM.root.position; p.copy(m).addScaledVector(F(), -19 + q * .7).addScaledVector(R(), 11 - q * .9).add(V(0, 12.5 - q * .45, 0)); l.copy(m).addScaledVector(R(), 2 + q * .15).add(V(0, 1, 0)); }, 60, 50, 44); await g.lines([['Juniper', 'Look at its wings. They’re all tied up in knots.', 'wow'], ['Tansy', 'There’s light in them! That’s where everything went. It’s holding on so tight, it can’t let go.', 'worry']]); g.off(f); await g.fade(1, .35); g.oskScript = false; g.fade(0, .5);
  }, 'knots');
  seeds.on = g.armed = g.canCurl = true; FM.veil = .34; FM.edge = 1.8; g.see = () => V(FM.root.position.x, FM.root.position.y + 1.5, FM.root.position.z);
  g.aid = () => at(lead.p + 34).add(V(0, 12.5, 0)); g.audio.play('mothrun'); g.audio.level(.95, 1); g.ui.hint('Fly along beside its wings. Throw a light whenever you see the gold star on a knot. Two and it comes undone.', 10); g.goal('Undo the knots', 'Knots undone 0 of 8', () => { const l = knots.filter(k => !k.gone); return l.length ? (l.find(k => k === seeds.ret) || l[0]).p : null; }, 'Every light it ever swallowed is tied up in its wings'); g.input.labels({ crouch: 'Curl', act: 'Light', jump: 'Up' });
  await g.until(() => done >= 8); g.see = null; FM.veil = 1; seeds.on = g.armed = false; sn.o.length = 0; gu.o.forEach(q => { q.t = 99; }); await g.wait(1.4);

  // It folds itself up ----------------------------------------------------------------------------------------------------------------------
  const C = V(); phase = 1; await g.scene_(async () => {
    g.oskScript = true; g.aid = null; g.audio.play('hush'); g.audio.level(.7, 1.5); C.copy(FM.root.position); FM.edge = .6; FM.w.uEdg.value = 1; C.y = Math.max(C.y, 50); const y0 = FM.root.rotation.y, d = fwd(o.yaw), rt = V(-d.z, 0, d.x), hov = C.clone().addScaledVector(d, -30).add(V(0, 2, 0)); let t = 0, w = 0; o.yaw = Math.atan2(-d.x, -d.z); const W = { pose: 'fly', flap: .3, eyes: 1 };
    const f = g.each(dt => { t += dt; FM.root.position.lerp(C, 1 - Math.exp(-dt * 1.4)); FM.root.position.y += Math.sin(g.t * .7) * .01; if (w) FM.update(dt, { pose: 'wrap', k: 1.1, eyes: Math.max(0, 1 - w * .35), droop: 1 }); else FM.update(dt, W); if (w) w += dt; FM.core = damp(FM.core, .25, .6, dt); o.pos.lerp(hov, 1 - Math.exp(-dt * 1.3)); osk.root.rotation.y = o.yaw; osk.update(dt, { pose: 'fly', flap: .35, bank: Math.sin(g.t * .9) * .05 }); pl.seat(dt); g.dread = .3; g.rumble = .12; });
    g.camFn((p, l, k, tt) => { p.copy(C).addScaledVector(d, -47 + tt * .5).addScaledVector(rt, 21).add(V(0, 11, 0)); l.copy(FM.root.position).addScaledVector(d, -6); }, 60, 54, 50); await g.wait(1.2); g.audio.s('mothBreath', { v: 1 }); await g.wait(1.4); w = .001; g.audio.s('gale', { v: .6 }); await g.wait(4.2);
    const h1 = V(), h2 = V(), c = () => { pl.p.J.head.getWorldPosition(h1); juni.p.J.head.getWorldPosition(h2); return h1.lerp(h2, .5); }, tall = g.gfx.cam.aspect < .8; g.camFn((p, l, k, tt) => { const m = c(); p.copy(m).addScaledVector(d, (tall ? 4.9 : 4.1) - tt * .04).addScaledVector(rt, tall ? -1.5 : -2.3).add(V(0, .55, 0)); l.copy(m).add(V(0, tall ? -.35 : -.18, 0)); }, 60, 42, 38); await g.lines([['Juniper', 'We did it. We got every one. Why isn’t it flying?', 'worry'], ['Tansy', 'It’s hiding.', 'sad'], ['Tansy', 'I do that. Under the covers, with my knees up.', 'sad'], ['Tansy', 'Does it want to be left alone?', 'worry'], ['Juniper', 'I always said I did.', 'soft']]); juni.p.gaze = juni.p.J.head.getWorldPosition(V()).addScaledVector(d, 6).add(V(0, -1.6, 0)); await g.wait(1.5); await g.say('Juniper', '…I didn’t.', 'low'); pl.p.setFace('worry'); pl.p.gaze = juni.p.J.head.getWorldPosition(V()); await g.wait(2.0); pl.p.gaze = juni.p.gaze = null; await g.wait(.7);
    osk.lookAt = false; await dragged(g, C, d, rt, () => g.off(f)); g.oskScript = false;
  }, 'folded-wings');
  g.off(kn); g.off(drive); knots.forEach(k => k.q.visible = false); free.u.amt.value = 0;
  pl.unball(); await inside(g); await opened(g, FM, C); await finale(g, FM); await daybreak(g); await homeAgain(g); g.ui.goal(); await wetTuesday(g); await nextAutumn(g, async () => { await g.fade(1, 1.6); }); await theEnd(g);
}

// The last thing: round the whole valley with their arms out, and then wherever you like
export async function theEnd(g) {
  const fly = await soar(g), $ = i => document.getElementById(i); g.save.done = true; g.save.last = 0; g.store(); g.soaring = fly; $('crT').textContent = `Juniper won by a mile. She always does. You found ${g.save.wish.length} of 24 wish-moths.`; const e = $('credits'); e.hidden = false; e.classList.add('soar'); g.input.unlock(); g.ends?.(); await new Promise(() => {});
}

// Inside -------------------------------------------------------------------------------------------------------------------------------------
// Three memories of reaching out. In the viewer there may be no earlier
// chapters, so use depth and motion recorded from the same three scenes.
const DAY = [
  { key: 'flower', face: 'soft', sound(g) { g.audio.s('boing', { n: 3 }); return g.later(.7, () => { if (!g.skipping) g.audio.s('pat'); }); } },
  { key: 'osk', face: 'tender', sound(g) { g.audio.s('bell'); g.audio.s('stroke'); } },
  { key: 'sit', face: 'cry', sound(g) { g.audio.s('sigh', { v: .7 }); } }
];

function prepareDay(g) {
  if (g.reviewSeeking && g.reviewTarget !== 'letting-go') return [];
  const items = DAY.map(({ key }) => {
    const saved = !g.review && g.memo[key];
    const capture = saved?.d && saved.f > 5 && saved.mv && saved.cp ? saved : mural(key);
    return { capture, job: prepareMoment(capture) };
  });
  if (!g.skipping) {
    const work = g.each(() => {
      const item = items.find(q => q.job);
      if (!item) return g.off(work);
      const start = performance.now();
      do {
        const next = item.job.next();
        if (next.done) { item.data = next.value; item.job = null; break; }
      } while (performance.now() - start < .9);
    });
  }
  return items;
}

async function remember(g, W, items, { ms, see, lamp }) {
  // Only the following shot still needs the assembled memories.
  if (g.reviewSeeking && g.reviewTarget !== 'letting-go') return [];
  const P = g.pl.p, mid = W(3.45, 1.6, 4.2), all = [];
  g.audio.play('beside'); g.audio.full(.15); g.audio.level(.7, 2.5);
  g.spark.pool(() => mid, 3.4, 2);
  // Keep every pool of light rooted in the grass. Only the camera and
  // the two watchers travel between them, with their gaze leading the pan.
  let eye, target;
  const pan = async (to, look, sec, fov = 46) => {
    const from = target.clone();
    let t = 0;
    const follow = g.each(dt => {
      t = Math.min(1, t + dt / (sec * .84));
      mid.lerpVectors(from, look, ease.io(t));
      P.gaze = mid; see(mid);
    });
    g.shot(eye, target, to, look, sec, ease.io, 46, fov);
    g.cam.shot.low = 1;
    await g.wait(sec);
    g.off(follow);
    eye = to; target = look;
    mid.copy(look); P.gaze = mid; see(mid);
  };

  for (const [i, { key, face, sound }] of DAY.entries()) {
    const last = i === DAY.length - 1, progress = (i + 1) / DAY.length;
    const item = items[i], side = 1 - i;
    const form = [8.2, 7.9, 8.6][i], hold = last ? 4.1 : 3.1;
    const x = side * 3.45, z = side ? 4.2 : 4.85;
    const q = new Moment(g, item.capture, W(x, .38, z), side * .22, 2.5, form, item);
    item.job = item.data = null;
    q.o.name = 'memory-' + key;
    q.o.visible = false;
    const height = .38 + q.u.uH.value * q.s0 * .52;
    const focus = W(x, height, z);
    const start = W(x * .48 + .48, height + .37, -3.25);
    if (i) {
      all[i - 1].dim();
      await pan(start, focus, 2.55);
    } else {
      eye = start; target = focus;
      mid.copy(focus); P.gaze = mid; see(mid);
      g.camHold = 0;
    }
    all.push(q.show());
    ms.eyes = .7 + progress * .3;
    // Drift across the figures as each gesture comes into view.
    const end = W(x * .48 - .48, height + .25, -2.95);
    g.shot(eye, target, end, target, form + hold, ease.io, 46, 46);
    g.cam.shot.low = 1;
    eye = end;
    P.setFace(i ? 'soft' : 'wow');
    if (!g.skipping && !g.reviewSeeking) g.audio.s('wingWash', { v: .12, pan: -.18 * side });
    await g.wait(form * .84);
    const tail = !g.skipping && !g.reviewSeeking ? sound(g) : null;
    lamp(W(0, .42, 2), .5 + .7 * progress);
    g.spark.to(.62 * progress, 1.6); g.audio.full(.15 + .7 * progress);
    P.setFace(face);
    await g.wait(form * .16 + hold);
    if (tail) g.off(tail);
  }
  P.setFace('soft');
  // Let the audience see all three memories together before turning back.
  for (const q of all) {
    q.dim(false);
    if (g.skipping) q.settle();
  }
  await pan(W(0, 1.82, -6.8), W(0, 1.6, 4.35), 4.6, 55);
  await g.wait(3.2);
  g.shot(W(.3, .78, 1.85), W(0, .50, 0), W(.21, .74, 1.6), W(0, .50, 0), 9, ease.io, 36, 33);
  return all;
}
// Let the palms roll out from the knees, then meet just beyond the cape.
function cradleMoth(P, seat, forewings) {
  const c = { open: 0 }, work = V();
  // The rolled border gathers at the forearms as the hands come out.
  const trim = net => {
    const gather = smooth(.04, .68, c.open);
    if (!gather) return;
    const { P: pos, Of, S, NA, N, L } = net;
    const left = L.M.handL.elements[14], right = L.M.handR.elements[14];
    for (let i = NA * 2; i < N; i++) {
      const j = i * 3, x = pos[j], z = pos[j + 2];
      const wrist = lerp(left, right, smooth(-.07, .07, x));
      const amount = Math.min(1, smooth(-.06, -.18, z), smooth(.26, .18, Math.abs(x)));
      if (amount === 0 || z >= wrist + .052) continue;
      const tuck = (wrist + .052 - z) * amount * gather;
      pos[j + 2] += tuck; pos[j + 1] += tuck * .18;
      Of[j + 2] = pos[j + 2] - S[j + 2]; Of[j + 1] = pos[j + 1] - S[j + 1];
    }
  };
  for (const [k, s] of [['R', -1], ['L', 1]]) {
    const rest = P.kneeH(k), p = V(), n = V(), f = V();
    const to = seat.clone().add(V(s * .039, .338, .282)), down = V(s * .25, -1, .11), forward = V(-s * .34, .23, 1);
    P.reach(k, () => {
      const t = c.open, lift = Math.sin(Math.PI * t);
      p.copy(rest.p()).lerp(to, t); p.y += lift * .036; p.x += s * lift * .044;
      n.copy(rest.n()).lerp(down, t); n.x += s * lift;
      f.copy(rest.f()).lerp(forward, t);
      return p;
    }, { n, f, pc: .038, pole: V(s * .90, -.45, -.15), curl: .11, cloth: trim });
  }
  const tip = V(), perch = V();
  c.at = () => {
    perch.copy(P.palm('R', work)).lerp(P.palm('L', tip), .5);
    perch.y += .082; perch.z += .091;
    return perch;
  };
  c.fold = t => {
    for (const wing of forewings)
      wing.rotation.y = -Math.sign(wing.position.x) * .80 * t;
  };
  return c;
}

async function inside(g) {
  const { pl, juni, osk, b } = g, o = g.oskA, FM = g.moth, H = new Hollow(g), m = g.theMothlet(); void b; g.dread = 0; g.rumble = 0; g.sky.set('heart'); g.sky.seaTarget = g.sky.seaOp = 0; g.canCurl = false; g.canFly = false; g.dismount(); pl.setMode('foot'); pl.brolly = false; g.killY = O.y - 30; FM.root.visible = false; g.audio.ambient('fly', 0); juni.held = false; juni.auto = null; osk.lookAt = false;
  const P = H.at(1.2, 23), J = H.at(2.5, 24), K = H.at(6, 27.5); pl.put(P.x, P.y, P.z, 0); juni.put(J.x, J.y, J.z, .2); g.putOsk(K.x, K.y, K.z, .45, 'rest'); osk.wake = osk.wk = 1; osk.mood = 'worry'; juni.p.root.visible = true; for (const q of [pl, juni]) q.pos.y = O.y; o.pos.y = O.y;
  // A small moth, as small as moths are
  const SC = .030, mp = H.at(singer.x, singer.z); m.root.scale.setScalar(SC); m.scare = 0; m.lit(.24); m.halo.forEach(h => { h.scale.setScalar(h.scale.x * (m.hs ? 1 : .42)); }); m.hs = 1; m.root.position.set(mp.x, O.y + .16, mp.z); m.root.rotation.y = Math.PI;
  const forewings = m.wings.children.filter(w => w.material === m.mats[0]);
  for (const wing of forewings) wing.rotation.y = 0;
  m.ph = 0;
  let shiver = 1, flight = null;
  const ms = { pose: 'rest', eyes: .55 }, mothU = g.each(dt => {
    if (flight) flight(dt);
    else m.root.position.x = mp.x + Math.sin(g.t * 47) * .004 * shiver;
    m.update(dt, ms); m.w.uSmk.value = 0; m.smoke.visible = false;
  });
  // One light left, cupped in her hand
  const seed = new THREE.Group(), s1 = glowSprite('#ffc66a', .74, .8), s2 = glowSprite('#fff4d2', .20, 1);
  seed.add(s1, s2); g.add(seed); g.scope.o.push(seed);
  let carry = true, lampK = 1, low = 0;
  const hp = V(), forward = V(), right = V();
  function hand() {
    fwd(pl.yaw, forward);
    right.set(-forward.z, 0, forward.x);
    hp.copy(pl.pos).addScaledVector(forward, .302);
    // As she turns to follow the tune, keep the light below her eyes.
    hp.y += .716 - low + .009 * Math.sin(pl.p.t * 2.4);
    return hp;
  }
  function hold() {
    for (const [k, sign] of [['R', 1], ['L', -1]]) {
      const target = V(), normal = V(), fingers = V();
      pl.p.reach(k, () => {
        target.copy(hand()).addScaledVector(right, sign * .048);
        normal.copy(right).multiplyScalar(sign * .42).setY(-1);
        fingers.copy(forward).addScaledVector(right, -sign * .26).setY(.27);
        return target;
      }, { n: normal, f: fingers, pc: .038, curl: .14, rate: 9 });
    }
  }
  hold(); g.seed = seed;
  seed.position.copy(hand()); seed.position.y += .085;
  const lampU = g.each(dt => {
    if (carry) {
      hand();
      hp.y += .085 + Math.sin(g.t * 2.2) * .009;
      seed.position.lerp(hp, 1 - Math.exp(-dt * 20));
      s1.material.opacity = .6 + .08 * Math.sin(g.t * 3.1);
    }
    if (Math.random() < dt * 5) g.fx.add(seed.position, V((Math.random() - .5) * .3, .25, (Math.random() - .5) * .3), 1.5, .025, [1.9, 1.3, .5, 1], 0, .3); U.uLamp.value.set(seed.position.x, seed.position.y + .35, seed.position.z, 1.7 * lampK); const rx = pl.pos.x - O.x, rz = pl.pos.z - O.z, r = hyp(rx, rz); if (r > RAD - 5) { pl.pos.x = O.x + rx / r * (RAD - 5); pl.pos.z = O.z + rz / r * (RAD - 5); } });
  const jl = handLantern(); juni.p.J.handR.add(jl); g.scope.o.push(jl); const jg = glowSprite('#ffb860', 2.4, .55); g.add(jg); const jU = g.each(() => { jl.getWorldPosition(jg.position); }); g.unstick = () => g.blink(() => { pl.put(P.x, O.y, P.z, 0); pl.pos.y = O.y; });
  const wl = (g.scn || g.scenery).wM; wl.visible = false;
  g.spark.set(.34); await g.wait(.4); pl.held = juni.held = false; pl.put(P.x, P.y, P.z, 0); juni.put(J.x, J.y, J.z, .2); pl.pos.y = juni.pos.y = O.y; hold(); g.audio.play('within'); g.audio.full(.3); g.audio.level(.75, 2); g.fade(0, 2.4);
  await g.scene_(async () => {
    const c = V((P.x + J.x) / 2, O.y + .8, P.z); g.shot(c.clone().add(V(-9, 3.4, -10)), c.clone().add(V(0, 1.2, 0)), c.clone().add(V(-6.5, 1.8, -8)), c.clone().add(V(0, .7, 0)), 7, ease.io, 54, 46); await g.wait(4.4); g.shot(c.clone().add(V(-1.9, .45, -2.4)), c.clone().add(V(.1, .05, 0)), c.clone().add(V(-1.6, .35, -2.1)), c.clone().add(V(.1, .05, 0)), 12, ease.io, 44, 40);
    juni.p.gaze = H.at(-6, 12).setY(O.y + 3); juni.p.setFace('low'); await g.say('Juniper', 'It’s so quiet.', 'low'); await g.wait(1.5); juni.p.setFace('empty'); await g.wait(.5); await g.say('Juniper', 'This is it, Tansy.', 'soft'); pl.p.gaze = juni.p.J.head.getWorldPosition(V()); pl.p.setFace('worry'); await g.wait(.6); await g.say('Juniper', 'This is what it’s like.', 'soft'); await g.wait(1.9);
    g.shot(c.clone().add(V(-1.2, .20, -1.75)), c.clone().add(V(.15, .10, .1)), c.clone().add(V(-1.05, .18, -1.55)), c.clone().add(V(.18, .10, .1)), 16, ease.io, 38, 34); await g.wait(.6); await g.say('Tansy', '…All the time?', 'worry'); juni.p.gaze = pl.p.J.head.getWorldPosition(V()); await g.wait(1.2); await g.say('Juniper', 'Nearly.', 'soft'); await g.wait(2.2); g.audio.s('tune', { v: .8, pan: -.4, n: 3 }); await g.wait(1.6); pl.p.gaze = juni.p.gaze = null; pl.yawT = .5; pl.p.setFace('wow'); juni.p.setFace('wow'); await g.wait(1.2); await g.say('Tansy', 'That’s our TUNE.', 'wow'); await g.wait(.4); await g.say('Juniper', 'Go on. Somebody’s lost. I’ll put a light on, and I’ll be right here.', 'tender');
  }, 'hollow');
  hold(); g.cam.behind(0, .16); g.ui.hint('{move} to walk. Follow the tune.', 7);
  // Three things it remembers
  const X = [[H.at(-9, 11), '#9fb6ff', 2], [H.at(9.5, 1), '#c8a4ff', 3], [H.at(-7.5, -9), '#ffb27a', 4]]; for (const [i, [p, c, n]] of X.entries()) {
    const M = memory(g, p, c); let tt = 1.2; const sing = g.each(dt => { if (g.cut) return; if ((tt -= dt) < 0) { tt = 5.2; const v = V(p.x - pl.pos.x, 0, p.z - pl.pos.z), a = Math.atan2(v.x, v.z) - g.cam.yaw; g.audio.s('tune', { n, v: .45 + .4 * smooth(16, 3, v.length()), pan: clamp(-Math.sin(a), -.8, .8) }); } }); g.goal('Follow the tune', ['Something is singing in the dark', 'There it is again, a little further', 'Nearly all of it now'][i], () => p.clone().add(V(0, 1.6, 0)), ['Somebody in here knows your song', 'It’s the same few notes, over and over', 'Somebody has been singing this for a very long time'][i]); await g.near(p, 2.1, 5); g.off(sing);
    await g.scene_(async () => {
      const f = V(p.x - pl.pos.x, 0, p.z - pl.pos.z).normalize(), r = V(-f.z, 0, f.x), q = p.clone().addScaledVector(f, -1.5); pl.to(q, 2); pl.yawT = Math.atan2(-f.x, -f.z); const T = V(p.x, O.y + 1.0, p.z), c0 = T.clone().addScaledVector(r, 3.0).addScaledVector(f, 1.3).add(V(0, .5, 0)); g.shot(c0, T.clone().addScaledVector(f, -.8), c0.clone().addScaledVector(r, -.5), T.clone().addScaledVector(f, -.7), 14, ease.io, 48, 42); await g.wait(1.4); pl.p.setFace('wow'); const sp = V(p.x, O.y + 1.15, p.z);
      if (i === 0) { // One light, and it goes round all the others, and one after another they catch
        const me = glowSprite('#ffd48a', .9, 1), rg = []; me.position.copy(sp); g.add(me); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, s = glowSprite('#ffb85c', .42, 0); s.position.copy(sp).addScaledVector(r, Math.cos(a) * .95).add(V(0, Math.sin(a) * .72, 0)); s.on = 0; g.add(s); rg.push(s); } let u = 0, n = 0, fly = 0; const w = g.each(dt => { u += dt; const a = u * 2.6, q = Math.min(1, u / .5); if (!fly) me.position.copy(sp).addScaledVector(r, Math.cos(a) * .72 * q).add(V(0, Math.sin(a) * .54 * q, 0)); else { me.position.lerp(sp.clone().add(V(0, -.55, 0)), 1 - Math.exp(-dt * .8)); fly += dt; } rg.forEach((s, k) => { if (!fly && a > (k / 14 + .02) * TAU && !s.on) { s.on = 1; g.audio.s('ting', { n: n++, v: .5 }); } s.material.opacity = damp(s.material.opacity, fly ? .9 * smooth(5, 2.5, fly) : s.on * .95, 6, dt); if (fly) { s.position.addScaledVector(f, dt * (.8 + k % 3 * .35) * Math.min(1, fly)).add(V(0, dt * (.55 + (k * 7 % 5) * .16) * Math.min(1, fly), 0)); s.position.addScaledVector(r, Math.cos(k * 2.4) * dt * .4); } }); if (!fly && a > TAU + .4) fly = .01; }); pl.p.setFace('wow'); await g.wait(6.5); pl.p.setFace('worry'); await g.wait(1.0); g.off(w); g.moteA = me; rg.forEach(s => { s.visible = false; }); }
      if (i === 1) { // And there it is again, by itself, waiting for somebody to come back round
        g.moteA && (g.moteA.visible = false); const me = glowSprite('#ffd48a', .9, 1); me.position.copy(sp); g.add(me); let u = 0; const w = g.each(dt => { u += dt; const k = smooth(1.2, 7.5, u); me.material.opacity = 1 - k * .97; me.material.color.setRGB(lerp(1, .42, k), lerp(.83, .46, k), lerp(.54, .95, k)); me.scale.setScalar(.9 - k * .5); me.position.y = sp.y + Math.sin(u * 1.3) * .05 - k * .35; }); g.audio.s('tune', { v: .5, n: 5 }); await g.wait(3.4); pl.p.setFace('sad'); g.audio.s('tune', { v: .28, n: 4, up: -1 }); await g.wait(3.8); pl.p.setFace('sad'); await g.wait(4.2); g.off(w); me.visible = false; }
      if (i === 2) { M.k = 1; const a = glowSprite('#ffc46a', .7, .9), e = glowSprite('#9fc4ff', .8, .9); g.add(a); g.add(e); let u = 0; const w = g.each(dt => { u += dt; const k = smooth(1.4, 5.5, u); a.position.copy(sp).addScaledVector(f, -.22).add(V(0, Math.sin(u * 2) * .05, 0)); e.position.copy(sp).addScaledVector(f, .22 + k * 2.0).add(V(0, .1 - k * .2, 0)); e.material.opacity = .9 * (1 - k); }); await g.wait(1); await g.say('Tansy’s own voice', 'Then do it AGAIN! You’re not even TRYING!'); pl.p.setFace('hurt'); pl.p.play('flinch', { any: true }); g.audio.s('hiss', { v: .3 }); await g.wait(2.2); pl.p.setFace('low'); await g.say('Tansy', '…That’s me.', 'low'); await g.wait(2.0); g.off(w); a.visible = e.visible = false; }
    }, ['memory-light', 'memory-alone', 'memory-words'][i]);
    hold(); const fd = g.each(dt => { M.k = Math.max(0, M.k - dt); if (!M.k) { M.o.visible = false; g.off(fd); } });
  }
  // And there it is -----------------------------------------------------------------------------------------------------------------------
  let tt = .8; const sing = g.each(dt => { if (!g.cut && (tt -= dt) < 0) { tt = 5.5; g.audio.s('tune', { v: .7, up: 5 }); } }); g.goal('Find who is singing', 'Very small, and very close', () => V(mp.x, O.y + 1.1, mp.z), 'It has been calling and calling, and nobody ever whistled back'); await g.near(mp, 3.2, 5); g.off(sing);
  const n = V(0, 0, 1), face = V(mp.x, O.y, mp.z).addScaledVector(n, .74); g.spark.to(.24, 3); await g.scene_(async () => {
    g.audio.level(.35, 1.5); pl.to(face.clone().addScaledVector(n, 1.5), 1.5); const T = V(mp.x, O.y + .26, mp.z); g.shot(T.clone().add(V(1.0, .40, 1.5)), T, T.clone().add(V(.62, .24, .95)), T, 5.5, ease.io, 38, 30); await g.wait(3.6); ms.eyes = 1; m.look = pl.p.J.head.getWorldPosition(V()); await g.wait(1.4);
    pl.pos.copy(face); pl.yaw = pl.yawT = 0; pl.pose = 'kneel'; low = .30; pl.held = true; const c = V(mp.x, O.y + .55, mp.z + .45); g.shot(c.clone().add(V(-2.1, .35, .10)), c, c.clone().add(V(-1.75, .22, 0)), c, 14, ease.io, 40, 36); await g.say('Tansy', 'Hello.', 'tender'); await g.wait(1.1); await g.lines([['Tansy', 'It’s you. All that dark, and it’s only you.', 'wow']]); shiver = 2.2; g.audio.s('hiss', { v: .4 }); await g.wait(.9); await g.say('Tansy', 'Don’t be frightened. I know your song.', 'tender'); await g.wait(.5);
    // The last of them, held out in both hands
    const give = V(mp.x, O.y + .50, mp.z + .40); carry = false; { const h0 = seed.position.clone(); let u = 0; const f = g.each(dt => { u = Math.min(1, u + dt / 1.1); if (seed.visible) seed.position.lerpVectors(h0, give, ease.io(u)); }); for (const [k, x] of [['R', .09], ['L', -.09]]) pl.p.reach(k, () => give.clone().add(V(x, -.12, .10)), { rate: 7 }); g.shot(c.clone().add(V(-1.15, .30, -.45)), c.clone().add(V(0, -.02, 0)), c.clone().add(V(-1.0, .26, -.4)), c.clone().add(V(0, -.04, 0)), 16, ease.io, 38, 33); await g.wait(1.5); shiver = .5; m.look = give; await g.wait(.9);
      // It gives a jump, and another, and it goes out
      let v = 0; const die = g.each(dt => { v += dt; const fl = v < 1.5 ? .45 + .55 * Math.abs(Math.sin(v * 13) * Math.sin(v * 5.1)) : Math.max(0, 1 - (v - 1.5) / .9); s1.material.opacity = .8 * fl; s2.material.opacity = fl; lampK = Math.max(.13, fl); seed.scale.setScalar(.4 + .6 * fl); if (v > 2.5) { seed.visible = false; } }); pl.p.setFace('wow'); await g.wait(1.5); g.audio.s('douse', { v: .6 }); g.audio.level(0, 1.2); pl.p.setFace('worry'); await g.wait(1.1); g.off(die); g.off(f); lampK = .13; g.spark.to(0, 1.5); for (let q = 0; q < 8; q++) g.fx.add(give.clone(), V((Math.random() - .5) * .08, .22 + Math.random() * .14, (Math.random() - .5) * .08), 2.8, .035, [.32, .32, .40, .6], -.02, .6); }
    await g.wait(1.4); pl.p.letGo(); pl.p.play('pocket', { any: true }); pl.p.setFace('empty'); await g.wait(2.9); await g.say('Tansy', 'I haven’t got any left.', 'low'); await g.wait(1.7); g.shot(c.clone().add(V(-.95, .34, -.85)), c.clone().add(V(0, .20, .28)), c.clone().add(V(-.85, .32, -.75)), c.clone().add(V(0, .20, .28)), 10, ease.io, 36, 32); pl.p.setFace('low'); await g.wait(.8); await g.say('Tansy', 'I can’t fix it.', 'cry'); await g.wait(.9); await g.say('Tansy', 'I’m sorry.', 'cry'); ms.eyes = .35; await g.wait(2.0);
  }, 'singer');
  // There is one thing left --------------------------------------------------------------------------------------------------------------
  pl.held = true; pl.pose = 'kneel'; pl.pos.copy(face); pl.yaw = pl.yawT = 0; const mid = V(mp.x + .35, O.y, mp.z + .02), seat = V(mp.x + .70, O.y, mp.z + .02), W = (x, h, z) => mid.clone().add(V(x, h, z)); g.goal(''); await g.only('Sit down', [W(-2.5, .95, .9), W(0, .42, .25), W(-2.2, .82, .8), W(0, .42, .25), 40, 16]);
  let memories;
  await g.scene_(async () => {
    const day = prepareDay(g);
    // Round beside it, on her knees; and down; and she doesn't look at it, because sometimes you'd rather nobody did
    pl.p.setFace('low'); m.look = null; ms.eyes = .4; shiver = .8; low = 0; { const L = limber(g, pl, 'kneel'), y1 = yawTo(seat, V(mp.x, 0, mp.z)); g.shot(W(-1.9, .80, 1.9), W(.05, .34, .1), W(-1.3, .72, 2.4), W(.05, .38, .05), 7, ease.io, 40, 37); await g.wait(.7); g.audio.s('grass', { v: .5 }); await shuffle(g, pl, L, V(seat.x + .06, O.y, Math.max(face.z, seat.z + .42)), y1 * .55, 3); await shuffle(g, pl, L, seat.clone().add(V(.10, 0, .04)), y1, 2); pl.p.gaze = V(mp.x, O.y + .35, mp.z); await g.wait(1.3); pl.p.gaze = null; await sink(g, pl, L, seat, Math.PI, { slow: 1.15, hard: .35 }); g.audio.s('grass', { v: .5 }); await g.wait(.5); await curl(g, pl, L); }
    pl.held = true; pl.pos.copy(seat); pl.yaw = pl.yawT = Math.PI; pl.pose = 'sit'; pl.st = { flat: true }; pl.p.gaze = W(.2, .1, 6);
    // Nobody says anything at all
    g.shot(W(-.2, .78, 3.6), W(0, .42, 0), W(-.1, .66, 2.9), W(0, .42, 0), 12, ease.io, 38, 34); g.audio.s('grass'); g.cam.also = () => m.root.position; await g.wait(3.6); shiver = .4; await g.wait(2.4); shiver = 0; pl.p.setFace('empty'); g.audio.s('breath', { v: .5 }); await g.wait(1.6); ms.eyes = .7; m.look = pl.p.J.head.getWorldPosition(V()); await g.wait(1.7);
    const all = await remember(g, W, day, { ms, see: v => { m.look = v; }, lamp: (p, k) => { if (p) seed.position.copy(p); lampK = k; } });
    pl.p.setFace('tender'); await g.wait(.6); await g.say('Tansy', 'It was a good day.', 'tender'); await g.wait(1.8); await g.say('Tansy', 'Even the bad bits.', 'soft'); await g.wait(1.6);
    // She hums the beginning of it. After a while, somebody hums the end
    g.shot(W(-.15, .74, 1.75), W(0, .46, 0), W(-.1, .70, 1.55), W(0, .47, 0), 14, ease.io, 36, 32); pl.p.setFace('soft'); pl.p.gaze = W(-.35, .3, .1); g.audio.level(.25, 1); await g.wait(.9); if (!g.skipping) g.audio.s('hum', { n: 3, v: .8 }); await g.wait(3.0); ms.eyes = 1; ms.pose = 'glide'; m.look = pl.p.J.head.getWorldPosition(V()); await g.wait(.7); if (!g.skipping) g.audio.s('moth', { from: 3, to: 5, up: 12, v: .7, slow: .8 }); pl.p.setFace('wow'); await g.wait(2.8); pl.p.setFace('tender'); await g.wait(.5); memories = all;
  }, 'day');
  // Whistle
  pl.held = true; pl.pose = 'sit'; pl.st = { flat: true }; { const p0 = W(-.6, .8, 1.9), l0 = W(0, .46, 0); g.cam.shot = { p0, l0, p1: W(-.5, .76, 1.7), l1: l0, dur: 14, t: 0, ease: ease.io, f0: 38, f1: 35 }; } g.goal('Whistle', `Press ${g.input.key('call')}`, null, 'It’s still waiting for your answer'); await g.until(() => g.input.h?.call || g.input.h?.act); g.goal('');
  await g.scene_(async () => {
    pl.held = true; pl.pose = 'sit'; pl.st = { flat: true, restKnees: true };
    const all = memories, cradle = cradleMoth(pl.p, seat, forewings), h1 = V();
    g.shot(W(-.5, .72, 1.6), W(.12, .56, .1), W(-.4, .72, 1.4), W(.14, .60, .12), 8, ease.io, 36, 33); g.audio.level(0, .4); pl.p.gaze = W(.4, 1.0, 5); pl.p.play('whistle', { any: true }); g.audio.s('whistle', { v: .22 }); await g.wait(3.1); g.audio.s('moth', { up: 12, v: .8, slow: .75 }); m.look = pl.p.J.head.getWorldPosition(V()); pl.p.gaze = W(-.35, .3, .1); pl.p.setFace('joy'); await g.wait(3.2);
    // And a long way off, by the light, somebody else
    g.audio.s('whistle', { v: .09, pan: .6 }); pl.p.setFace('tender'); g.spark.to(1, 3); g.audio.play('lull'); g.audio.full(1); g.audio.level(.9, 2); await g.wait(2.6);
    // It climbs into her hands
    // Follow the approach from above, settling level with her hands by touchdown.
    // In profile the antennae clear her eyes and the folded wings reveal her palms.
    const perchEye = W(-1.22, .79, .42), perchLook = W(.35, .46, .27);
    g.shot(W(-.67, 1.34, 1.82), W(.05, .27, .19), perchEye, perchLook, 3.4, ease.io, 49, 36);
    const origin = m.root.position.clone();
    let clock = 0;
    m.look = null; pl.p.gaze = m.root.position;
    flight = dt => {
      clock = Math.min(3.2, clock + dt);
      cradle.open = smooth(0, 1.2, clock);
      // Circle out from her knees, turn back to face her and fold the forewings over the tails.
      const u = clamp((clock - .85) / 2.35), arc = Math.sin(Math.PI * u);
      cradle.fold(smooth(.24, .60, u));
      m.root.rotation.y = Math.PI * (1 + smooth(.14, .70, u));
      h1.copy(cradle.at());
      m.root.position.lerpVectors(origin, h1, ease.io(u));
      m.root.position.x -= .19 * arc;
      m.root.position.z += .27 * arc;
      m.root.position.y += .135 * arc;
      ms.pose = u <= 0 ? 'glide' : u < .68 ? 'fly' : 'rest';
      ms.flap = .64;
    };
    await g.wait(3.4); m.look = pl.p.J.head.getWorldPosition(V());
    g.shot(perchEye, perchLook, W(-1.15, .66, .52), W(.35, .5, .275), 18.6, ease.io, 36, 31);
    await g.say('Tansy', 'You weren’t bad.', 'tender'); await g.wait(.7); await g.say('Tansy', 'You were only by yourself.', 'tender'); await g.wait(1.0);
    // It lights, all on its own ----------------------------------------------------------------------------------------------------------------
    { let q = 0; const f = g.each(dt => { q = Math.min(1, q + dt / 3.4); m.lit(lerp(.3, 1, ease.io(q))); m.w.uGlow.value = .55; seed.position.copy(h1); lampK = lerp(.3, 1.5, ease.io(q)); }); void f; } g.audio.s('good'); g.audio.s('moth', { lit: true, v: .5, slow: .7 }); pl.p.setFace('wow'); g.fx.burst(h1.clone(), 40, [2, 1.5, .6], 1.6, .05); await g.wait(2.8); pl.p.setFace('tender'); await g.say('Tansy', 'You can let go of them, you know.', 'tender'); await g.wait(.6); await g.say('Tansy', 'They’ll come back.', 'joy'); await g.wait(.5);
    // Everything lets go at once
    all.forEach((q, i) => q.go(3.4, i * .12));
    H.want = 1.05; H.rise = true; g.cam.also = null; juni.p.setFace('wow'); g.audio.play('lanterns'); g.audio.level(1.1, 2); await g.wait(.8);
    g.camFn((p, l, e, tt) => { const a = -.55 + tt * .16, r = lerp(2.0, 13, ease.io(clamp(tt / 6))); p.set(mp.x + .35 + Math.sin(a) * r, O.y + lerp(1.54, 7.6, ease.io(clamp(tt / 6))), mp.z + .2 + Math.cos(a) * r); l.set(mp.x + .35, O.y + lerp(.6, 3.6, smooth(1, 6, tt)), mp.z + .1); }, 60, 40, 64); pl.p.setFace('joy'); await g.wait(6.6);
    // White gold, all the way across
    const veil = g.veil = new THREE.Mesh(new THREE.SphereGeometry(.6, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe9bd', side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); veil.renderOrder = 60; veil.frustumCulled = false; g.add(veil); let v = 0; g.veilT = 1; const vf = g.each(dt => { v = damp(v, g.veilT, g.veilT ? 1.9 : 1.1, dt); veil.material.opacity = v > .985 ? 1 : v; veil.position.copy(g.gfx.cam.position); if (!g.veilT && v < .01) { veil.visible = false; g.off(vf); } }); void vf; g.audio.s('big'); await g.wait(2.6); flight = null; cradle.fold(0); all.forEach(q => q.drop()); pl.st = {}; pl.p.gaze = null;
  }, 'letting-go');
  for (const f of [mothU, lampU, jU]) g.off(f); wl.visible = true; pl.p.letGo(); pl.held = false; pl.pose = 'idle'; jl.removeFromParent(); jg.visible = false; seed.visible = false; m.root.visible = false; U.uLamp.value.set(0, -999, 0, 0); H.o.visible = false; g.phys.remove(H.col); g.scope.c = g.scope.c.filter(c => c !== H.col); FM.root.visible = true;
}

// The dark comes undone -----------------------------------------------------------------------------------------------------------------------
async function opened(g, FM, C) {
  const { pl, juni, osk } = g, o = g.oskA; await g.scene_(async () => {
    const d = V(.72, 0, -.69).normalize(), rt = V(-d.z, 0, d.x); g.jRide = true; juni.held = true; juni.pose = 'ride'; g.canFly = true; g.killY = 5; pl.brolly = true; o.pos.copy(C).addScaledVector(d, -34).add(V(0, -1, 0)); o.yaw = Math.atan2(-d.x, -d.z); g.mount(true); g.oskScript = true; osk.root.visible = true; osk.mood = 'happy'; pl.p.setFace('wow'); juni.p.setFace('wow');
    FM.calm(); FM.root.position.copy(C); FM.root.rotation.y = Math.atan2(d.x, d.z) + .35; g.sky.set('dread'); let st = 0, t = 0, q = 0; const hov = o.pos.clone(), W = { pose: 'wrap', eyes: 0, droop: 1, k: 30 }; for (let i = 0; i < 30; i++) FM.update(.05, W); const riv = new Moths(g.scene, 2600); g.scope.o.push(riv.m); riv.u.c.value.copy(C); riv.u.rad.value = 5; riv.u.sz.value = .42; riv.u.op.value = .8; let rad = 5;
    const f = g.each(dt => { t += dt; o.pos.copy(hov).add(V(0, Math.sin(g.t * .8) * .5, 0)); osk.root.rotation.y = o.yaw; osk.update(dt, { pose: 'fly', flap: .3, bank: Math.sin(g.t * .7) * .04 }); pl.seat(dt); if (st) { q = Math.min(1, q + dt / 2.6); const e = ease.io(q); FM.L.set(smooth(.1, .8, q), smooth(.1, .8, q), smooth(0, .5, q), smooth(.25, .9, q)); FM.scare = 1 - smooth(0, .35, q); FM.w.uGlow.value = 1 + 1.5 * Math.sin(Math.PI * clamp(e)) ; rad = damp(rad, 46, .8, dt); riv.u.rad.value = rad; riv.u.amt.value = damp(riv.u.amt.value, 1, 1.4, dt); if (q < .9) for (let i = 0; i < 7; i++) { const a = Math.random() * TAU, b = Math.acos(2 * Math.random() - 1), v = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); g.fx.add(FM.root.position.clone().addScaledVector(v, 5 + q * 14), v.multiplyScalar(9 + Math.random() * 12), 2.2, .32, Math.random() < .3 ? [.10, .08, .22, 1] : [2.3, 1.5, .55, 1], 1.5, .8); } } U.uLamp.value.set(FM.root.position.x, FM.root.position.y + 4, FM.root.position.z, 3 * smooth(.2, 1, q)); FM.update(dt, W); g.dread = 0; });
    const c0 = C.clone().addScaledVector(d, -46).addScaledVector(rt, 7).add(V(0, 3.5, 0)); g.camFn((p, l, k, tt) => { p.copy(c0).addScaledVector(d, tt * .7); l.copy(C).add(V(0, lerp(-1, 4, smooth(2, 7, tt)), 0)); }, 60, 56, 62); g.veilT = 0; g.audio.level(.35, .4); await g.wait(2.6); FM.core = 1; g.audio.s('moth', { lit: true, v: 1, slow: .85 }); await g.wait(1.0); st = 1; W.pose = 'rear'; W.k = 1.7; W.eyes = 1; g.audio.s('gong'); g.audio.s('big'); g.audio.level(1.3, .8); g.cam.shake = .4; g.sky.to('lanterns', 4); await g.wait(2.1); W.pose = 'fly'; W.k = 2.2; W.flap = .35; W.droop = 0; FM.core = 0; g.audio.s('beat', { v: .7 }); await g.wait(3.6);
    // Face to face, the other way round
    FM.look = V(o.pos.x, o.pos.y + 3, o.pos.z); const hd = () => FM.head.getWorldPosition(V()), fd = () => V(o.pos.x, o.pos.y + 2.8, o.pos.z); g.camFn((p, l, k, tt) => { p.copy(hd()).addScaledVector(d, -13.5 + tt * .5).addScaledVector(rt, 3.4).add(V(0, .3, 0)); l.copy(hd()).add(V(0, .9, 0)); }, 60, 50, 44); await g.wait(4.2);
    g.camFn((p, l, k, tt) => { p.copy(fd()).addScaledVector(d, 4.3).addScaledVector(rt, -1.5 + tt * .06).add(V(0, .7, 0)); l.copy(fd()); }, 60, 42, 37); await g.lines([['Juniper', 'Oh, Tansy.', 'wow'], ['Tansy', 'That’s what it looked like. Before.', 'joy']]); await g.wait(.5);
    g.camFn((p, l, k, tt) => { p.copy(o.pos).addScaledVector(d, -12).addScaledVector(rt, 6).add(V(0, 5.6, 0)); l.copy(FM.root.position).add(V(0, 1.5, 0)); }, 60, 56, 52); await g.lines([['Juniper', 'It’s got all of them with it. Every light it ever took.', 'tender'], ['Tansy', 'It’s going to give them back.', 'happy']]); W.flap = .7; g.audio.s('beat', { v: .8 }); await g.wait(1.4); await g.fade(1, .9); g.off(f); g.hush(); riv.m.visible = false;
  }, 'wings');
}
