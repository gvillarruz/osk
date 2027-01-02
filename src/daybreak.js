// Morning, and everything it drank comes back. They are sitting where they always sit, and one daisy is holding on. The light the First Moth let go of
// comes down out of the sky like snow; the sun gets up; and the life goes out from that one flower over the hill, the great tree, the lake, the mill,
// and every tree and field there is, until the whole valley is brighter than it ever was. Nobody did it. It was only waiting.
import * as THREE from 'three';
import { granLamp } from './granLamp.js';
import { gatherHem } from './limbs.js';
import { V, TAU, clamp, damp, lerp, smooth, hyp, ease, rng } from './util.js';
import { U, mesh, toon, paint } from './gfx.js';
import { heightAt, PLACES } from './terrain.js';
import { Flutter } from './flutter.js';
import { Meadow } from './daisy.js';
import { lotus } from './flora.js';
import { lastDaisy, SPOT, TREE } from './barren.js';
import { flat } from './field.js';
import { Sprout } from './creatures.js';
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

// A flight of white birds: wings that really beat, each in its own time
export class Skein {
  constructor(g, n = 34, seed = 5) {
    const Q = rng(seed), P = [], F = [], I = [], C = [];
    // A curved leading edge, raised shoulder and swept primaries. All the
    // feather tips deform with the wing in the same instanced draw.
    const profile = [
      [.024, -.087, .103], [.15, -.112, .110], [.26, -.128, .094], [.34, -.134, .063],
      [.45, -.115, .048], [.56, -.085, .058], [.61, -.063, .054], [.66, -.036, .076],
      [.68, -.026, .065], [.72, -.007, .088], [.74, .008, .082], [.80, .068, .072]
    ];
    for (const side of [-1, 1]) {
      const base = F.length;
      profile.forEach(([x, leading, trailing], i) => {
        for (let j = 0; j <= 2; j++) {
          const camber = Math.sin(x * 4) * (j === 1 ? .029 : .013);
          P.push(x * side, camber, lerp(leading, trailing, j / 2)); F.push(x);
          const shade = smooth(.52, .78, x) * (j === 0 ? .49 : .67) + (j === 2 ? .085 : 0);
          C.push(1 - shade, .98 - shade * .92, .94 - shade * .71);
          if (!i || !j) continue;
          const v = base + i * 3 + j;
          if (side > 0) I.push(v - 4, v - 3, v, v - 4, v, v - 1);
          else I.push(v - 4, v, v - 3, v - 4, v - 1, v);
        }
      });
    }
    const plumage = (geom, color) => {
      const base = F.length, q = geom.attributes.position;
      for (let i = 0; i < q.count; i++) {
        P.push(q.getX(i), q.getY(i), q.getZ(i)); F.push(0); C.push(...color);
      }
      for (const index of geom.index.array) I.push(index + base);
      geom.dispose();
    };
    plumage(new THREE.SphereGeometry(1, 8, 6).scale(.058, .053, .225), [1, .98, .95]);
    plumage(new THREE.SphereGeometry(.043, 7, 4).translate(0, .032, -.199), [1, .99, .96]);
    plumage(new THREE.ConeGeometry(.017, .072, 5).rotateX(-Math.PI / 2).translate(0, .029, -.266), [.91, .46, .096]);
    const tail = F.length;
    for (const [x, z] of [[0, .14], [-.094, .344], [0, .306], [.094, .344]]) {
      P.push(x, .006, z); F.push(0); C.push(.91, .92, .98);
    }
    I.push(tail, tail + 1, tail + 2, tail, tail + 2, tail + 3);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals(); const ph = new Float32Array(n * 2); this.b = Array.from({ length: n }, (_, i) => { ph[i * 2] = Q() * TAU; ph[i * 2 + 1] = lerp(.85, 1.2, Q()); const r = Math.sqrt((i + .5) / n), a = i * 2.4; return { o: V(Math.cos(a) * r * 17, (Q() - .5) * 7, Math.sin(a) * r * 14), w: Q() * 9, s: lerp(.85, 1.25, Q()) }; }); G.setAttribute('aW', new THREE.InstancedBufferAttribute(ph, 2));
    this.g = g; this.u = { uFl: { value: 0 } }; const m = this.m = new THREE.InstancedMesh(G, toon({ key: 'skein', vc: true, side: THREE.DoubleSide, back: .8, rim: .4, uniforms: this.u, vhead: 'attribute float aF; attribute vec2 aW; uniform float uFl;', vert: '{ float q=uFl*aW.y+aW.x,gl=smoothstep(-.3,.5,sin(uFl*.11+aW.x*3.)),a=(sin(q)*.85+.18)*mix(.25,1.,gl)+.10*(1.-gl); float i=min(aF,.34),o=max(aF-.34,0.); float a2=a+(sin(q-1.1)*.55*mix(.3,1.,gl)); float s=sign(transformed.x); if(aF>.0){ transformed.x=s*(cos(a)*i+cos(a2)*o); transformed.y+=sin(a)*i+sin(a2)*o; } }' }), n); m.frustumCulled = false; m.castShadow = false; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.S = V(); this.P = V(); g.add(m);
  }
  // Where the middle of them is, and the way they are going
  at(p, yaw, dt, k = 1, pitch = 0, s = 1, bank = 0) { this.u.uFl.value += dt * 11; const t = this.g.t, c = Math.cos(yaw), q = Math.sin(yaw); this.b.forEach((b, i) => { const x = (b.o.x + Math.sin(t * .7 + b.w) * 1.1) * k, z = (b.o.z + Math.cos(t * .5 + b.w * 2) * 1.2) * k, y = b.o.y * k + Math.sin(t * 1.1 + b.w * 3) * .5; this.P.set(p.x + x * c + z * q, p.y + y, p.z - x * q + z * c); this.E.set(pitch + Math.cos(t * 1.1 + b.w * 3) * .08, yaw, bank + Math.sin(t * .7 + b.w) * .22); this.m.setMatrixAt(i, this.M.compose(this.P, this.Q.setFromEuler(this.E), this.S.setScalar(b.s * 1.5 * s))); }); this.m.instanceMatrix.needsUpdate = true; }
}

// The seated rig already has a fully weighted knee hold. Move that contact
// itself so changing targets never snaps her wrist over, even on a long line.
export function catchSunlight(g, P, D, R) {
  const knee = P.kneeH('R'), left = P.kneeH('L'), start = g.t, p = V(), n = V(), f = V(), down = V(0, -1, 0);
  const fingers = D.clone().addScaledVector(R, -.13);
  let release = Infinity, gather = 0;
  // Gather the front of the cape along both forearms. Her left hand
  // slides over the crown of the knee as she shifts her weight onto it.
  const sleeve = cloth => gatherHem(cloth, gather, .029, .052);
  const lift = () => smooth(.08, 1.75, g.t - start) * (1 - smooth(.12, 1.52, g.t - release));
  P.reach('L', () => {
    const k = lift(), palm = left.p().addScaledVector(D, .032 * k);
    palm.y -= .009 * k;
    return palm;
  }, left);
  P.reach('R', () => {
    const t = g.t - start, k = lift();
    const arc = 4 * k * (1 - k), rest = knee.p();
    gather = smooth(0, .13, k);
    // Roll through an open, inward-facing palm as her wrist clears her knee.
    n.copy(knee.n()).lerp(down, k).addScaledVector(R, arc * .84);
    f.copy(knee.f()).lerp(fingers, k);
    P.J.chest.getWorldPosition(p).addScaledVector(R, .14).addScaledVector(D, .262);
    p.y += .143 + .006 * Math.sin(t * 1.7) - .024 * smooth(2.3, 2.62, t);
    p.lerp(rest, 1 - k).addScaledVector(R, .057 * arc);
    p.y += .026 * arc;
    return p;
  }, { n, f, pc: knee.pc, up: knee.up, cloth: sleeve });
  return () => { release = g.t; };
}

// A seated gasp. Keep both knee contacts live through the torso animation
// so the elbows never switch back to the standing gesture on the last beat.
export function lookAtSunrise(g, P) {
  const start = g.t, yaw = P.root.rotation.y;
  const out = V(Math.cos(yaw), 0, -Math.sin(yaw)), front = V(-Math.sin(yaw), 0, -Math.cos(yaw));
  const left = P.kneeH('L'), right = P.kneeH('R');
  let gather = 0;
  P.reach('L', left.p, left);
  P.reach('R', () => {
    const time = g.t - start;
    const k = smooth(.04, .66, time) * (1 - smooth(.89, 1.88, time));
    gather = smooth(0, .33, k);
    const palm = right.p().addScaledVector(out, .051 * k).addScaledVector(front, .023 * k);
    palm.y += .14 * k;
    right.f().y += .62 * k;
    return palm;
  }, { ...right, cloth: cloth => gatherHem(cloth, gather, .029, .052) });
  P.play('gasp', { any: true });
  return () => P.letGo();
}

// Each shot inherits the actual wavefront, including any fractional frame
// left by the previous shot. Reading a line slowly cannot rewind the valley.
export function sunriseWave(B) {
  let from = B.life, to = from, elapsed = 0, duration = 1;
  return {
    advance(target, seconds) {
      from = B.life;
      to = Math.max(from, target);
      elapsed = 0;
      duration = seconds;
    },
    update(dt) {
      elapsed = Math.min(duration, elapsed + dt);
      const u = elapsed / duration;
      B.life = lerp(from, to, .35 * u + .65 * smooth(0, 1, u));
    }
  };
}

// Integrate a smooth acceleration once. The camera and the flock reach
// the lake together without running into the end of the track and stopping.
export function lakeProgress(seconds) {
  const k = 3.6, u = clamp(seconds / 6.6);
  return (k * u + Math.expm1(-k * u)) / (k + Math.expm1(-k));
}

// The first one hears the others stir, then looks from one to the other.
// All motion is relative to each shoot's own patch of ground.
export function firstSprouts(g, at, yaw) {
  const shoots = [[1.04, 1.06, .82, .08, 1, .067], [.91, .55, .95, .92, .91, .039], [.84, 1.58, .88, 1.55, 1.13, .092]]
    .map(([f, r, size, delay, speed, lift], i) => {
      const s = new Sprout();
      s.root.name = 'dawn-sprout';
      s.b.rotation.order = 'YXZ';
      s.pos.copy(at(f, r));
      s.root.scale.setScalar(size);
      s.root.rotation.y = yaw + (r - 1.06) * .42;
      // Match the little patch of hillside under both feet before rising.
      const across = at(f, r + .08).sub(at(f, r - .08));
      const forward = at(f + .08, r).sub(at(f - .08, r));
      const normal = across.cross(forward).normalize();
      s.root.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), normal));
      s.root.visible = false;
      g.add(s.root);
      return { s, y: s.pos.y, size, delay, speed, lift, i, called: false };
    });
  let t = 0;
  const pulse = (u, a, b, c) => smooth(a, b, u) * smooth(c, b, u);
  const run = g.each(dt => {
    t += dt;
    for (const shoot of shoots) {
      const { s, y, size, delay, speed, lift, i } = shoot;
      const u = (t - delay) * speed;
      if (u < 0) continue;
      s.root.visible = true;
      if (!shoot.called && u >= .78) {
        shoot.called = true;
        g.audio.s('sprout', { v: .24 });
      }
      // The leaves part, eyes blink awake, then a small dip loads the jump.
      const peek = smooth(0, .52, u), press = pulse(u, .54, .71, .89);
      const rise = smooth(.70, .95, u), jump = clamp((u - .90) / .38);
      const flight = 4 * jump * (1 - jump);
      const land = pulse(u, 1.23, 1.36, 1.58), settle = pulse(u, 1.40, 1.59, 1.86);
      const stretch = pulse(u, .72, .94, 1.21);
      const phase = u * 2.8 + i * 1.8;
      const height = 1 - .10 * press + .12 * stretch - .15 * land + .042 * settle + .012 * Math.sin(phase);
      const width = 1 / Math.sqrt(height);
      s.b.scale.set(width, height, width);
      // Keep the soles planted even as the bulb squashes and breathes.
      const tilt = .10 * rise - .18 * land;
      s.b.position.y = .025 * height * Math.cos(tilt) - .035 * width * Math.sin(tilt);
      s.pos.y = y + size * (-.60 + .47 * peek - .035 * press + .13 * rise + lift * flight);
      const look = i ? (i === 1 ? -1 : 1) * .35 * pulse(u, .42, .76, 1.62)
        : .47 * pulse(t, 1.13, 1.64, 2.15) - .51 * pulse(t, 1.94, 2.38, 3.31);
      s.b.rotation.set(tilt, look + .07 * Math.sin(phase * .57), .035 * Math.sin(phase));
      const blink = pulse(u % (3.7 + i * .47), 1.21, 1.32, 1.48);
      s.u.uS.value.set(smooth(.35, .56, u) * (1 - .98 * blink), .3 + .32 * rise, .38 * flight, 0);
      for (let j = 0; j < 2; j++) {
        const side = 2 * j - 1, age = u - .07 * ((i + j) % 2);
        const unfold = smooth(.12, .64, age);
        const wobble = Math.max(0, age - 1.27);
        const flick = Math.sin(18 * wobble) * Math.exp(-5 * wobble);
        s.lv[j].rotation.z = side * (.59 * (1 - unfold) - .29 * stretch + .31 * flight
          - .47 * flick + .065 * Math.sin(phase + j));
        s.ar[j].rotation.z = side * (.35 * rise + .61 * flight - .19 * land + .09 * Math.sin(phase + j));
      }
    }
  });
  return () => { g.off(run); for (const { s } of shoots) g.drop(s.root); };
}

export async function daybreak(g) {
  const { pl, juni, gran, osk, b } = g, P = pl.p, Q = juni.p, B = g.blight, S = g.audio, tall = () => g.gfx.cam.aspect < .8, gate = s => g.wait(s), spot = g.at(...SPOT), reach = r => 2.2 * Math.log(1 + Math.max(0, r) / 1.2);
  // They look out over the slope, to where the sun is going to be
  const D = V(.45, 0, -.893).normalize(), R = V(-D.z, 0, D.x), yw = Math.atan2(-D.x, -D.z), at = (f, r, h = 0) => { const q = spot.clone().addScaledVector(D, f).addScaledVector(R, r); q.y = heightAt(q.x, q.z) + h; return q; };
  // Keep grass off the little faces and both seated silhouettes.
  const clearing = at(.57, .61);
  g.cut = true; g.ui.hud(false); g.jRide = false; g.oskScript = false; pl.setMode('foot'); { const F0 = g.stg.constructor.full; /* new grass, not hay */ g.stg.apply({ ...F0, grass: [.70, 1.10, .74], f: { ...F0.f, pampas: 0 }, wild: [1, .45, .8, 1, .8] }); } g.spark.set(.62); g.sky.set('predawn'); B.waste(); B.dark = B.darkT = 0; B.patch(SPOT[0], SPOT[1], 2.1); B.stay = true; b.setBeacon(1); g.killY = -20; U.uTall.value.w = 0; flat(clearing.x, clearing.z, 2.25, .99); g.nearSea?.(); g.ferry.root.visible = false;
  const one = lastDaisy(g, { lit: 1.0 }); one.o.position.copy(at(.62, 0)); one.o.rotation.y = Math.atan2(-D.x, -D.z) + .30; one.open = .55; one.sad = .22;
  // Everything that is waiting under the ground
  const Z = rng(4711), seeds = []; for (let i = 0; seeds.length < 300 && i < 2400; i++) { const a = Z() * TAU, r = .75 + Math.pow(Z(), .62) * 11, x = spot.x + Math.cos(a) * r, z = spot.z + Math.sin(a) * r, q = V(x - spot.x, 0, z - spot.z), f = q.dot(D), s = q.dot(R); if (Math.abs(s) < 1.0 && f > -.55 && f < .42 || hyp(x - one.o.position.x, z - one.o.position.z) < .17 || f < 1.4 && f > -6.4 && s > -5.4 && s < -1.9 || hyp(x - TREE[0], z - TREE[1]) < 2.2 || Math.abs(s) < 1.25 && f < 0 && f > -1.2) continue; seeds.push([x, heightAt(x, z) - .01, z, lerp(.20, .40, Z()), Z() < .6 ? yw + Math.PI + (Z() - .5) * 1.4 : Z() * TAU, ['#ffffff', '#ffffff', '#fff3d6', '#ffe3ee', '#f4ecff'][Z() * 5 | 0]]); }
  // Leave room for the three sprouts and the one surviving daisy.
  // No other seed should be within reach of the initial patch of light.
  const field = new Meadow(g, seeds.filter(([x, , z]) => {
    const f = (x - spot.x) * D.x + (z - spot.z) * D.z;
    const r = (x - spot.x) * R.x + (z - spot.z) * R.z;
    return B.born(x, z) <= .75 && (f < .5 || f > 1.48 || r < .24 || r > 1.94);
  })), flut = new Flutter(g, 260), birds = new Skein(g, 36), L = g.water.level; birds.m.visible = false;
  field.h.visible = field.s.visible = false;
  // And on the lake
  const lots = [[9, -128, 2.4, '#ff86ba', '#fff0f6'], [16, -122, 1.7, '#ffb35c', '#fff5df'], [2.5, -121, 1.9, '#b384ff', '#f5eaff'], [24, -131, 2.1, '#ff86ba', '#fff0f6'], [13, -139, 2.6, '#6fcfff', '#ecfaff'], [-3, -133, 1.8, '#ffd257', '#fffbe0'], [29, -142, 2.3, '#ff7894', '#ffe6ea'], [3, -146, 2.2, '#ffb35c', '#fff5df'], [20, -152, 2.6, '#b384ff', '#f5eaff']].map(([x, z, r, a, c], i) => { const f = lotus(r, a, c, .10, true); f.position.set(x, L, z); f.rotation.y = i * 1.3; f.visible = false; g.add(f); return { f, x, z, r, t: 0, lag: (i % 4) * .22 }; });
  const sun = at(60, 0).add(V(0, 12, 0)); const wave = sunriseWave(B); let gleam = 0, gleamT = 0; const tick = g.each(dt => {
    wave.update(dt);
    if (one.o.visible) one.update();
    if (field.h.visible) field.update();
    gleam = damp(gleam, gleamT, 1.4, dt); U.uLamp.value.set(one.o.position.x + D.x * .3, spot.y + .9, one.o.position.z + D.z * .3, gleam);
    for (const q of lots) { const k = B.born(q.x, q.z) - 2.25 - q.lag; if (k > 0) { if (!q.f.visible) { q.f.visible = true; g.fx.ring(V(q.x, L + .05, q.z), q.r * 2.2, 2.2); } const z = smooth(0, .9, k), e = 1 + .12 * Math.sin(clamp(k / 1.5) * Math.PI); q.f.scale.setScalar(q.r * lerp(.2, 1, 1 - (1 - z) ** 3) * e); q.f.userData.u.uOpen.value = clamp((k - .15) / 1.7); q.f.userData.u.uLit.value = .25 * smooth(.2, 1, k) * smooth(3.4, 1.4, k) + .05; q.f.position.y = L + .10 + Math.sin(g.t * 1.1 + q.x) * .03; } }
  });
  const place = (a, q) => { a.p.root.visible = true; a.goal = null; a.auto = null; a.held = true; a.pose = 'sit'; a.st = { flat: true, restKnees: true }; a.pos.copy(q).add(V(0, .02, 0)); a.yaw = a.yawT = yw; a.p.stop(); a.p.letGo(); a.p.root.rotation.set(0, yw, 0); a.p.root.position.copy(a.pos); };
  const sit = () => { place(pl, at(0, -.44)); place(juni, at(-.04, .46)); }; pl.brolly = false; g.brolly.visible = false; gran.p.root.visible = false; const flower = () => one.face(V());
  const op = at(-2.9, -3.5); g.putOsk(op.x, op.y, op.z, yw - .25, 'rest'); osk.setUmbrella(false); osk.wake = osk.wk = .8; osk.lookAt = false; osk.mood = 'tender';
  let clearSprouts;
  await g.scene_(async () => {
    sit();
    // Grey, and quiet, with one thin line of light along the hills
    S.play('daybreak', 'A'); S.level(.85, .1); S.ambient('fly', 0); P.setFace('low'); Q.setFace('soft'); P.gaze = at(40, -6, 3); Q.gaze = at(40, 8, 4);
    g.shot(at(-3.9, .9, 1.55), at(14, tall() ? -2.6 : -.4, tall() ? .2 : .9), at(-3.2, .75, 1.45), at(14, tall() ? -2.6 : -.4, tall() ? .6 : 1.4), 11, ease.io, tall() ? 52 : 50, tall() ? 48 : 45); if (g.gfx.cam.aspect < 1.45) g.cam.shot.low = 1; /* on a narrow screen this is a picture of the two of them, with only his nose in it */ g.fade(0, 2.6); await gate(4.0); await g.say('Tansy', 'They’ve all gone home.', 'soft'); await gate(1.6);
    g.shot(at(2.9, .25, .86), at(0, 0, .74), at(2.55, .2, .82), at(0, 0, .74), 16, ease.io, tall() ? 46 : 38, tall() ? 42 : 34); g.cam.shot.low = 1; await gate(.9); P.setFace('worry'); P.gaze = () => Q.J.head.getWorldPosition(V()); await g.say('Tansy', 'So why’s it still grey?', 'worry'); await gate(1.1); Q.gaze = () => P.J.head.getWorldPosition(V()); await g.say('Juniper', 'Give it a minute.', 'soft'); await gate(.6);
    g.sky.to('sunrise', 15);
    clearSprouts = firstSprouts(g, at, yw);
    g.shot(at(2.52, 1.01, .60), at(.96, 1.06, .18), at(2.44, .98, .50), at(.96, 1.06, .21), 3.6, ease.io, 43);
    g.cam.shot.low = 1;
    g.cam.shot.fv = 360 / Math.PI * Math.atan(Math.max(.39, .64 / g.gfx.cam.aspect));
    await gate(.56); Q.gaze = at(1.04, 1.06, .17);
    await gate(.53); P.gaze = Q.gaze; P.setFace('soft');
    await gate(2.51);
    // Only then does the light come down like snow.
    g.shot(at(2.55, .20, .82), at(0, 0, .74), at(2.45, .18, .78), at(0, 0, .81), 3, ease.io, tall() ? 46 : 38, tall() ? 44 : 36);
    g.cam.shot.low = 1;
    B.gold(1); Q.gaze = at(3, .4, 3.2); await gate(1.0); P.gaze = at(3, -.6, 3.4); P.setFace('wow'); await gate(1.5);
    g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 8)); p.copy(at(1.64, -.92, lerp(.49, .46, e))); l.copy(at(-.1, -.06, lerp(.77, .60, e))); }, 60, tall() ? 58 : 50, tall() ? 54 : 46); g.cam.shot.low = 1;
    const release = catchSunlight(g, P, D, R), mote = at(.28, -.28, 1.47), high = mote.clone(), hand = V(), zero = V();
    const gold = [2.4, 1.8, .7, 1];
    let drift = 0, tick = 0;
    const shimmer = dt => {
      tick -= dt;
      if (tick <= 0) { tick = 1 / 30; g.fx.add(mote, zero, .22, .039, gold, 0, 0); }
    };
    const catchLight = g.each(dt => {
      drift += dt;
      const k = smooth(.08, 2.32, drift);
      P.palm('R', hand); hand.y += .021;
      mote.copy(high).lerp(hand, k).addScaledVector(R, Math.sin(drift * 3) * .065 * (1 - k));
      shimmer(dt);
    });
    P.gaze = () => mote;
    await gate(1.0); await g.say('Tansy', 'It’s snowing.', 'wow'); await gate(.7);
    Q.gaze = P.gaze; Q.setFace('wow'); await g.say('Juniper', 'No, it isn’t.', 'wow'); await gate(1.4);
    await g.say('Tansy', 'It’s giving it all BACK.', 'wow'); await gate(.9);
    // Follow that same spark from her open hand to the centre of the flower.
    g.off(catchLight); release();
    const fl = one.o.position, near = (f, r, h) => V(fl.x, fl.y + h, fl.z).addScaledVector(D, f).addScaledVector(R, r);
    const from = mote.clone(); let m0 = 0;
    g.camFn((p, l, k, tt) => {
      const e = ease.io(clamp(tt / 7));
      // Look between their shoulders. The former offset put the lens in Juniper's sleeve.
      p.copy(near(lerp(-.79, -.64, e), .008, lerp(.55, .45, e)));
      l.copy(flower()).lerp(mote, .66 * (1 - smooth(0, 2.5, tt)));
    }, 60, tall() ? 48 : 40, tall() ? 42 : 34); g.cam.shot.low = 1;
    const fall = g.each(dt => {
      m0 += dt;
      const k = smooth(0, 2.5, m0), arc = Math.sin(Math.PI * k);
      mote.copy(from).lerp(flower(), k).addScaledVector(R, arc * .055);
      mote.y += arc * .13; shimmer(dt);
    });
    one.nod = .10; await gate(2.5); g.off(fall); P.letGo(); P.gaze = Q.gaze = flower;
    S.s('seed'); gleamT = .8; S.s('unfold', { v: .8 }); { const q = flower(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; g.fx.add(q, V(Math.cos(a) * .32, .12 + Math.random() * .25, Math.sin(a) * .32), 1.2, .016, [2.1, 1.6, .7, .9], .1, 1.2); } }
    let up = 0; const wake = g.each(dt => { up += dt; one.sad = damp(one.sad, 0, 2.0, dt); one.nod = damp(one.nod, -.22, 1.6, dt); one.open = clamp(.55 + ease.io(clamp(up / 1.7)) * .60 - .10 * smooth(1.7, 2.5, up), .5, 1.2); }); g.spark.to(1, 9); await gate(1.3); gleamT = .25; S.level(1.0, 1.0); S.play('daybreak', 'B'); await gate(1.1);
    // And then it goes outwards
    field.h.visible = field.s.visible = true;
    wave.advance(5.6, 5.3); S.s('regrow', { v: .8 }); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 6)); p.copy(at(lerp(2.5, 4.8, e), lerp(.34, 1.1, e), lerp(.50, 1.05, e))); l.copy(at(0, 0, lerp(.60, .62, e))); }, 60, tall() ? 58 : 48, tall() ? 62 : 52); g.cam.shot.low = 1; P.setFace('wow'); Q.setFace('wow'); await gate(1.2); P.gaze = at(1.5, -3, 0); Q.gaze = at(1.5, 3, 0); await gate(.5); g.say('Tansy', 'Juni. Juni, LOOK!', 'wow'); const settle = lookAtSunrise(g, P);
    await gate(2.5); settle(); osk.wake = 1; osk.mood = 'happy'; osk.lookAt = true; g.oskV('ask', { v: .9 }); await gate(1.1); g.hush();
    // Up the old tree, out along every branch of it
    const T = V(TREE[0], heightAt(...TREE), TREE[1]); wave.advance(8.9, 5.8); S.s('leafout'); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 6.4)), a = lerp(-.62, -.22, e); p.set(T.x + Math.sin(a) * lerp(5.6, 9.5, e), 0, T.z + Math.cos(a) * lerp(5.6, 9.5, e)); p.y = heightAt(p.x, p.z) + lerp(.8, 1.6, e); l.set(T.x, T.y + lerp(3.2, 8.2, e), T.z); }, 60, tall() ? 72 : 64, tall() ? 76 : 70); g.cam.shot.low = 1; await gate(2.2); for (let i = 0; i < 5; i++) g.later(.05 + i * .5, () => flut.burst(V(T.x + (Math.random() - .5) * 8, T.y + 9 + Math.random() * 3, T.z + 3 + Math.random() * 5), 14, ['#ffd1e2', '#fff3d2', '#bfe07a', '#ffe08a'], { r: 3, up: 1, out: 2, s: .16, l: 7 })); await gate(3.6);
    // Down the hill after it, faster and faster, and out over the lake
    const A = at(7, 1.5), E = V(23, 0, -172), dir = E.clone().sub(A).setY(0), DL = dir.length(); dir.normalize();
    let dd = 0, elapsed = 0, ring = 0;
    const head = A.clone();
    wave.advance(12.55, 5.4);
    // Average the terrain across a short stretch of the flight path so
    // individual ground triangles do not kick the lens as it skims the hill.
    g.camFn((p, l) => {
      let h = 0;
      for (let j = -4; j <= 4; j++) {
        const y = heightAt(head.x + dir.x * j, head.z + dir.z * j);
        h += (5 - Math.abs(j)) * Math.max(y, L);
      }
      p.copy(head);
      p.y = h / 25 + lerp(2, 3.6, smooth(0, 16, dd)) + 3 * smooth(30, 95, dd);
      l.copy(p).addScaledVector(dir, 24);
      l.y -= lerp(1.6, 3.2, smooth(10, 90, dd));
    }, 6.6, tall() ? 76 : 64, tall() ? 82 : 74);
    g.cam.shot.low = 1;
    const side = V(-dir.z, 0, dir.x), flock = V(), heading = Math.atan2(-dir.x, -dir.z);
    const run = g.each(dt => {
      elapsed += dt;
      dd = DL * lakeProgress(elapsed);
      head.copy(A).addScaledVector(dir, dd);
      // Enter from beyond the right edge. Bank along the arc into the climb
      // instead of appearing mid-frame, tail-first, as the camera catches up.
      birds.m.visible = true;
      const q = smooth(26, DL, dd), u = clamp((dd - 9) / 49), bank = 4 * u * (1 - u);
      flock.copy(A).addScaledVector(dir, dd + lerp(16, 34, q)).addScaledVector(side, lerp(44, -3, smooth(0, 1, u)));
      flock.y = L + lerp(3.65, 15, q * q);
      birds.at(flock, heading + Math.atan(1.24 * bank), dt, lerp(.35, .9, q), q * .12, 1, bank * -.23);
      if (dd > 34 && (ring -= dt) < 0) { ring = .16; g.fx.ring(V(head.x + dir.x * 12 + (Math.random() - .5) * 9, L + .05, head.z + dir.z * 12 + (Math.random() - .5) * 9), 2 + Math.random() * 2, 1.8); } }); S.s('wingWash', { v: .5 }); g.later(2.4, () => S.s('fill', { v: .9 })); await gate(6.6); g.off(run); birds.m.visible = false;
    // The mill, and the wheel that stopped
    // These shots face away from the hill. Rest the seated rigs and
    // the 300 animated daisies until we cut back to the aerial view.
    P.root.visible = Q.root.visible = osk.root.visible = false;
    field.h.visible = field.s.visible = one.o.visible = false;
    wave.advance(12.92, 5.4); S.s('creak', { v: .5 }); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 6)); p.set(lerp(25, 22, e), heightAt(25, 15) + lerp(1.3, 3.4, e), lerp(15, 19, e)); l.set(7, heightAt(7, 1) + lerp(2.4, 3.6, e), 0); }, 60, tall() ? 62 : 50, tall() ? 66 : 54); await gate(2.0); flut.burst(V(16, heightAt(16, 8) + 2, 8), 40, ['#ffb7d2', '#fff3d2', '#ffd86a', '#ffffff'], { r: 5, up: 2.4, out: 3, s: .18, l: 6 }); S.s('fill', { v: .5 }); await gate(3.4);
    // And somebody on the headland, with her lamp
    const [hx, hz] = PLACES.head, gr = g.at(hx - 9, hz + 15), W = V(SPOT[0] - gr.x, 0, SPOT[1] - gr.z).normalize(), X = V(-W.z, 0, W.x), ga = (f, r, h) => { const q = gr.clone().addScaledVector(W, f).addScaledVector(X, r); q.y = heightAt(q.x, q.z) + h; return q; }; gran.p.root.visible = true; gran.goal = null; gran.auto = null; gran.held = false; gran.pose = 'idle'; gran.st = {}; gran.put(gr.x, null, gr.z, yawTo(gr, spot)); gran.yawT = gran.yaw; gran.p.setFace('worry'); gran.p.gaze = ga(40, 6, 2); flat(gr.x, gr.z, 2.2, .5); pl.pos.copy(gr); P.root.visible = false; // the ground cover grows round whoever is being looked at
    const unlight = granLamp(g);
    wave.advance(14.05, 6.6); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 7)); p.copy(ga(lerp(3.4, 2.7, e), lerp(1.5, 1.0, e), lerp(1.25, 1.45, e))); l.copy(ga(0, .05, lerp(1.0, 1.18, e))); }, 60, tall() ? 50 : 42, tall() ? 42 : 34); await gate(1.5); gran.p.setFace('wow'); // Gran raises a hand to her heart, then opens it towards the butterflies.
    const palm = V(), normal = W.clone(), fingers = V(), start = g.t;
    gran.p.reach('L', () => {
      const k = smooth(1.85, 3.4, g.t - start);
      normal.copy(W).multiplyScalar(1 - k).setY(-k);
      fingers.copy(X).multiplyScalar(.55 * (1 - k)).addScaledVector(W, k).setY(.74 * (1 - k));
      gran.p.J.chest.getWorldPosition(palm).addScaledVector(X, -.053 - k * .10).addScaledVector(W, .173 + k * .118);
      palm.y += .066 + .052 * Math.sin(Math.PI * k) - .093 * k;
      return palm;
    }, { rate: 2.65, n: normal, f: fingers, back: 4 }); await gate(2.0); flut.burst(ga(.6, .3, .6), 30, ['#ffb7d2', '#fff3d2', '#ffffff'], { r: 1.6, up: 2, out: 1.6, s: .12, l: 5 }); gran.p.setFace('cry'); await gate(.9); gran.p.setFace('tender'); await g.say('Gran', 'Oh, THERE you are.', 'tender'); await gate(1.2); unlight(); gran.p.letGo(); gran.p.gaze = null; gran.p.root.visible = false; sit(); flat(clearing.x, clearing.z, 2.25, .99);
    // All of it, from as high as the birds go
    osk.root.visible = field.h.visible = field.s.visible = one.o.visible = true;
    S.level(1.15, 2); wave.advance(reach(520) + 2.2, 10.2); U.uClear.value = .40; birds.m.visible = true; let ft = 0; const over = g.each(dt => { ft += dt; birds.at(V(lerp(-66, 24, ft / 11), lerp(44, 58, ft / 11), lerp(-26, -196, ft / 11)), -.49, dt, .9, .072, 1.2); }); g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 11)); p.set(lerp(-58, -72, e), lerp(50, 92, e), lerp(-22, 46, e)); l.set(lerp(-4, 22, e), lerp(6, 10, e), lerp(-130, -205, e)); }, 11, tall() ? 74 : 56, tall() ? 78 : 62); g.cam.shot.low = 1; S.s('big'); await gate(10.2); g.off(over); birds.m.visible = false; U.uClear.value = 1;
    // Where it started
    g.off(wake); one.nod = 0; one.open = 1; gleamT = .12; wave.advance(20, 22); S.play('daybreak', 'Z'); S.level(1, 3); P.setFace('joy'); Q.setFace('happy'); P.gaze = at(30, -4, 4); Q.gaze = at(30, 4, 4); g.shot(at(3.5, -.9, .62), at(0, 0, .70), at(2.9, -.65, .68), at(0, 0, .72), 18, ease.io, tall() ? 50 : 42, tall() ? 44 : 36); g.cam.shot.low = 1; await gate(1.8); P.setFace('soft'); await g.say('Tansy', 'It wasn’t gone.', 'tender'); await gate(1.2); await g.say('Juniper', 'No.', 'tender'); await gate(1.5); Q.gaze = at(.9, .6, .2); await g.say('Juniper', 'It was only waiting.', 'tender'); await gate(1.5);
    // She looks down for it. And there are hundreds
    P.gaze = at(.7, -.9, .2); P.setFace('worry'); await gate(.8); P.gaze = at(.9, .2, .2); await gate(.6); await g.say('Tansy', 'Which one’s OURS?', 'worry'); P.gaze = () => Q.J.head.getWorldPosition(V()); Q.gaze = () => P.J.head.getWorldPosition(V()); Q.setFace('happy'); await gate(.7); await g.say('Juniper', 'All of them, I think.', 'happy'); P.setFace('joy'); await gate(1.0);
    g.camFn((p, l, k, tt) => { const e = ease.io(clamp(tt / 9)); p.copy(at(lerp(-3.3, -6.4, e), lerp(.7, 1.5, e), lerp(1.35, 2.7, e))); l.copy(at(14, tall() ? -2.7 : -.4, lerp(1.6, 2.2, e))); }, 60, tall() ? 52 : 50, tall() ? 56 : 56); if (g.gfx.cam.aspect < 1.45) g.cam.shot.low = 1; P.gaze = Q.gaze = sun; pl.st = { flat: true, lean: .22 }; osk.play('sneeze'); g.oskV('sneeze', { v: .8 }); g.later(.75, () => flut.burst(osk.J.head.getWorldPosition(V()).addScaledVector(D, .9), 46, ['#ffb7d2', '#fff3d2', '#ffffff', '#ffe08a'], { r: .8, up: 3.4, out: 3.2, s: .16, l: 7 })); await gate(6.4); await g.fade(1, 2.4);
  }, 'daybreak');
  clearSprouts?.();
  g.off(tick); one.o.visible = false; field.h.visible = field.s.visible = false; birds.m.visible = false; for (const q of lots) q.f.visible = false; for (const a of [pl, juni]) { a.p.letGo(); a.p.gaze = null; a.pose = 'idle'; a.st = {}; a.held = false; } gran.p.letGo(); gran.p.gaze = null; flat(0, 0, 0, 0); U.uLamp.value.set(0, -999, 0, 0); U.uClear.value = 1; osk.lookAt = true; B.stay = false; B.gold(0); B.clear(); g.spark.set(1); g.oskScript = false; g.sky.set('sunrise');
}
