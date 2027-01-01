// The lily pond: springy pads and flowers, the frogs who live on them, and the score.
import { keep } from './memory.js';
import { Bloom, PAIRS } from './bloom.js';
import { Flutter } from './flutter.js';
import * as THREE from 'three';
import { fwd } from './player.js';
import { tailK } from './newt.js';
import { toon, mesh, place, ball, merge, tube, paint } from './gfx.js';
import { Skin, ink } from './people.js';
import { V, clamp, lerp, damp, smooth, hyp, TAU, dampAng } from './util.js';
import { heightAt } from './terrain.js';
import { lotus, lilyPad, lilyMat, plainMat } from './flora.js';
export const PAD = '<svg viewBox="0 0 40 30"><path fill="#79d17a" d="M20 15 34 5C39 9 40 21 29 26 17 31 1 26 1 15 1 5 14 0 27 2Z"/><path fill="none" stroke="#d6f5b0" stroke-width="1.6" d="M20 15 8 10M20 15 6 19M20 15 17 26M20 15 29 23M20 15 17 4"/></svg>';
const PADS = [[-21.4, -159.8, 1.9], [-19.5, -154.5, 1.7], [-14.5, -159, 1.9], [-6.5, -160.5, 1.7], [1, -163.5, 1.9], [8, -168, 1.7], [17, -170, 2], [26, -170.5, 1.8], [35, -166, 1.9], [42, -158, 2.1], [45, -148, 1.8], [41, -139, 1.9], [34, -132, 1.7], [24, -128, 2], [13, -128.5, 1.8], [3, -132, 1.9], [-5, -138, 1.8], [-12, -145, 2], [11.2, -143.4, 2.6], [-17.5, -166.6, 1.9], [-10.5, -170, 2], [36.6, -157, 1.9], [31, -144, 2], [22.5, -137.5, 1.9], [4, -141, 2], [-14, -136, 1.9], [33, -174, 1.9], [41, -169, 2]];
const FLOWERS = [[-1, -154, 2.3, 1.9, 12.5, '#ff8fbc', '#fff0f5'], [30, -160, 3.2, 2, 13.5, '#b58cff', '#f6ecff'], [37, -147, 5, 2, 14, '#ff8fbc', '#fff0f5'], [29, -138, 3.6, 2, 13.5, '#7fd6ff', '#eefaff'], [9, -138, 4.6, 2, 13.5, '#ffb46b', '#fff4e2'], [-3, -146, 3, 1.8, 13, '#b58cff', '#f6ecff']];

// A tree frog, facing +z and about 40 cm long. k = 0 sits, k = 1 is stretched out in a leap; t puffs the throat; b shuts the eyes.
// Every version has the same points in the same order, so the differences can be mixed on the graphics card
function frogParts(k, t, b) {
  const G = '#5fbf4a', G2 = '#3f9a45', C = '#f7f3cf', TOE = '#ffb347', l = [], L = (a, c) => lerp(a, c, k), rx = L(-.42, -.95);
  const P = (x, y, z) => { const c = Math.cos(rx + .42), s = Math.sin(rx + .42), Y = y - .15; return V(x, .15 + Y * c - z * s, Y * s + z * c); };
  const at = (geo, x, y, z, a, sx, sy, sz) => { const p = P(x, y, z); l.push(place(geo, p.x, p.y, p.z, a + rx + .42, 0, 0, sx, sy, sz)); };
  at(ball(1, G, 20, 14), 0, .135, -.01, -.42, L(.135, .115), L(.105, .095), L(.170, .19)); at(ball(1, C, 18, 12), 0, .112, .035, -.5, .118, .092, .135);
  at(ball(1, G, 20, 14), 0, .225, .095, -.1, .128, .078, .108); at(ball(1, C, 18, 10), 0, .200, .100, -.05, .119, .060, .106);
  at(ball(1, '#fbf0c8', 14, 10), 0, lerp(.172, .165, t), lerp(.135, .185, t), 0, lerp(.070, .115, t), lerp(.040, .092, t), lerp(.045, .092, t));
  l.push(tube([-1, -.66, -.33, 0, .33, .66, 1].map(u => P(u * .098, .212 + u * u * .028 - .004, .098 + Math.sqrt(1 - u * u * .72) * .106)), .0042, '#4a5a2c', 14, 4));
  for (const s of [-1, 1]) {
    at(ball(1, '#ffa79a', 10, 6), s * .090, .213, .163, .1, .020, .013, .012); at(ball(1, G, 14, 10), s * .080, .290, .085, 0, .052, .050, .050); at(ball(1, '#ffd45e', 14, 10), s * .092, .298, .102, 0, .043, .043, .043);
    at(ball(1, '#1c1a22', 12, 8), s * .104, .298, .124, 0, .026, .019, .023); at(ball(1, '#ffffff', 8, 6), s * .106, .308, .143, 0, .0085, .0085, .0065); at(ball(1, G2, 14, 10), s * .092, lerp(.312, .299, b), .101, 0, lerp(.040, .046, b), lerp(.030, .0455, b), lerp(.040, .046, b));
    at(ball(1, G2, 6, 4), s * .018, .252, .196, 0, .0045, .0045, .0035);
    // Front legs
    { const h = [L(s * .150, s * .13), L(.012, .05), L(.150, -.02)], a = P(s * .090, .150, .070), m = P(L(s * .165, s * .16), L(.10, .11), L(.075, .01)), H = k ? P(...h) : V(...h); l.push(tube([a, m, H], .021, G, 8, 6)); for (const q of [-1, 0, 1]) { const e = V(H.x + q * .024 + s * .006, H.y - .002, H.z + L(.036, -.036)); l.push(tube([H, e], .0075, G, 3, 5), place(ball(.0125, TOE, 8, 6), e.x, e.y, e.z)); } }
    // Back legs: folded into a Z when sitting, trailing out straight when it leaps
    { const a = P(s * .090, .10, -.10), kn = k ? P(s * .15, .06, -.27) : V(s * .190, .135, .035), an = k ? P(s * .11, .03, -.44) : V(s * .150, .030, -.125), f = k ? P(s * .13, -.01, -.58) : V(s * .215, .012, .055); const th = a.clone().lerp(kn, .5); l.push(tube([a, th, kn], .040, G, 8, 8), tube([kn, kn.clone().lerp(an, .5), an], .024, G2, 8, 7), tube([an, an.clone().lerp(f, .5), f], .015, G, 6, 6)); for (const q of [-1, 0, 1]) { const e = f.clone().add(k ? V(q * .035, -.012, -.05) : V(q * .034 + s * .010, -.002, .050)); l.push(tube([f, e], .008, G, 3, 5), place(ball(.0135, TOE, 8, 6), e.x, e.y, e.z)); } }
  }
  // Freckles down the back
  for (const [x, y, z, r] of [[.03, .238, -.03, .017], [-.045, .226, -.05, .020], [.055, .208, -.09, .015], [-.012, .205, -.105, .018], [-.02, .300, .075, .013], [.03, .296, .055, .015]]) at(ball(1, '#8fdc5c', 8, 6), x, y, z, L(-.5, -.3), r, r * .35, r);
  return merge(l);
}
let FROG, FMAT;
function frogGeo() { if (FROG) return FROG; const a = frogParts(0, 0, 0), s = [frogParts(1, 0, 0), frogParts(0, 1, 0), frogParts(0, 0, 1)], p = a.attributes.position.array; s.forEach((q, i) => { const d = q.attributes.position.array.slice(); for (let j = 0; j < d.length; j++) d[j] -= p[j]; a.setAttribute('aD' + i, new THREE.BufferAttribute(d, 3)); }); return FROG = a; }
const frogMat = () => FMAT ||= toon({ key: 'frog', vc: true, rim: .7, back: .25, vhead: 'attribute vec3 aD0,aD1,aD2,iK;', vert: 'transformed+=aD0*iK.x+aD1*iK.y+aD2*iK.z;', post: 'outgoingLight+=diffuseColor.rgb*vec3(.05,.07,.05);' });
const TINT = ['#ffffff', '#ffe9a8', '#c8f0ff', '#ffffff', '#ffd2b8', '#e2ffc0'];

// One frog gets a close-up on the step. Unlike the pond flock he needs to
// brace on a small curved toe box, with each leg folding around a planted foot.
let doorstepMat;
export class DoorstepFrog {
  constructor(g) {
    const root = this.root = new THREE.Group(), bones = [], skin = new Skin();
    root.name = 'doorstep-frog';
    const joint = (parent = root) => {
      const b = new THREE.Bone();
      b.index = bones.length;
      bones.push(b);
      parent.add(b);
      return b;
    };
    const add = (b, geo) => {
      const weight = [[b.index, 1]];
      skin.geo(geo, () => weight);
    };
    const oval = (b, color, x, y, z, w, h, d, pitch = 0, detail = 12) =>
      add(b, place(ball(1, color, detail, Math.round(detail * .7)), x, y, z, pitch, 0, 0, w, h, d));
    const leaf = '#67bd50', shade = '#349051', lime = '#b9e86b', cream = '#fff2bc';
    const dark = '#32322d', toes = '#ffb449';
    const spine = this.spine = joint(), head = this.head = joint(), sac = this.sac = joint(head);
    const dorsal = new THREE.Color(lime), flank = new THREE.Color(shade), belly = new THREE.Color(cream);
    const back = paint(new THREE.SphereGeometry(1, 32, 20), leaf, (c, x, y, z) => {
      const band = y + .055 * Math.sin(9 * z);
      c.lerp(flank, smooth(.53, .10, band)).lerp(belly, smooth(.05, -.24, band));
      c.lerp(dorsal, smooth(.24, .06, Math.abs(x)) * smooth(.3, .8, y));
    });
    add(spine, place(back, 0, 0, 0, -.31, 0, 0, .124, .103, .148));
    // A broad, flattened muzzle with a continuous upturned lip.
    const headWeight = [[head.index, 1]];
    skin.loft([[-.073, .026, .035, 0, .014], [-.056, .104, .094],
      [-.021, .139, .116], [.008, .143, .117], [.046, .124, .097],
      [.069, .083, .061, 0, -.013], [.074, .026, .028, 0, -.015]], {
      n: 40, b: () => headWeight, cap0: true, cap1: true,
      col: (a, t, p, c) => c.set(leaf).lerp(belly, smooth(-.006, -.021, p.y))
    });
    const lip = [];
    for (let i = -9; i <= 9; i++) {
      const a = i * .145;
      lip.push(V(.144 * Math.sin(a), -.014 + .018 * (1 - Math.cos(a)), .118 * Math.cos(a)));
    }
    add(head, tube(lip, .003, dark, 28, 6, t => .5 + .5 * Math.sin(t * Math.PI)));
    oval(sac, '#fff2bf', 0, 0, 0, .070, .034, .049, 0, 20);
    this.sides = [-1, 1].map(s => {
      oval(head, dark, s * .022, .026, .110, .004, .003, .003);
      oval(head, '#fda68a', s * .102, .013, .079, .018, .009, .010);
      oval(head, lime, s * .112, .028, .065, .006, .005, .006);
      oval(head, leaf, s * .082, .065, .008, .057, .057, .065, 0, 20);
      const eye = joint(head), lid = joint(eye);
      oval(eye, '#643e22', 0, 0, 0, .044, .044, .044, 0, 20);
      oval(eye, '#ffbd3d', 0, 0, .004, .041, .041, .042, 0, 20);
      oval(eye, '#221b24', 0, .001, .024, .034, .028, .025, 0, 18);
      oval(eye, '#fffefa', -.010, .012, .045, .008, .009, .004);
      oval(eye, '#ffeba9', .014, -.009, .044, .003, .003, .002);
      add(lid, paint(new THREE.SphereGeometry(.054, 24, 9, 0, TAU, 0, Math.PI / 2), leaf,
        (c, x, y) => c.lerp(flank, smooth(.019, .001, y))));
      const rim = [], fold = [];
      for (let i = -8; i <= 8; i++) {
        rim.push(V(.054 * Math.sin(i * .18), 0, .054 * Math.cos(i * .18)));
        const x = i * .0044, z = .017 - .005 * (i / 8) ** 2;
        fold.push(V(x, Math.sqrt(.054 ** 2 - z * z - x * x), z));
      }
      add(lid, tube(rim, .0018, '#32613e', 16, 5));
      add(lid, tube(fold, .0020, '#32613e', 16, 5, t => .36 + .64 * Math.sin(t * Math.PI)));
      const leg = (rear, upper, lower, w, r) => {
        const thigh = joint(), shin = joint(), foot = joint(), ankle = rear ? joint() : foot;
        foot.name = (rear ? 'hind' : 'fore') + (s < 0 ? 'L' : 'R');
        oval(thigh, leaf, 0, upper / 2, 0, w, upper * .63, w * 1.1);
        oval(shin, rear ? shade : leaf, 0, lower / 2, 0, r, lower * .60, r);
        oval(foot, leaf, 0, 0, 0, .020, .010, .019);
        if (rear) {
          oval(ankle, leaf, 0, .06, 0, .014, .073, .014);
          oval(thigh, lime, 0, .47 * upper, .96 * w, .017, .024, .009);
          oval(thigh, lime, 0, .71 * upper, .86 * w, .010, .014, .008);
        }
        // Spread the toes into separate amber discs, flush to the supporting surface.
        for (const i of [-1, 0, 1]) {
          const tip = V(i * .025, -.008, .041 - .010 * i * i);
          add(foot, tube([V(.009 * i, 0, 0), V(i * .018, .001, .022), tip], .0055, leaf, 5, 6));
          oval(foot, toes, tip.x, tip.y, tip.z, .010, .006, .012);
        }
        return { thigh, shin, foot, ankle, upper, lower, pivot: V(), pole: V(), knee: V() };
      };
      return { s, eye, lid, arm: leg(false, .086, .102, .023, .018), leg: leg(true, .125, .135, .043, .024) };
    });
    // All shapes use joint-local coordinates, so bind with the joints at the origin.
    doorstepMat ||= toon({ key: 'doorstep-frog', vc: true, rim: .62, back: .22,
      post: 'outgoingLight+=diffuseColor.rgb*vec3(.08,.09,.06);' });
    const body = new THREE.SkinnedMesh(skin.build(), doorstepMat);
    body.frustumCulled = false;
    body.castShadow = body.receiveShadow = true;
    root.add(body);
    body.bind(new THREE.Skeleton(bones));
    ink(body, .0028);
    body.geometry.addEventListener('dispose', () => body.skeleton.dispose());
    this.axis = V(); this.up = V(0, 1, 0);
    this.pose();
    g.add(root);
  }

  // A two-link chain bends toward its pole without changing bone lengths.
  bend({ thigh, shin, ankle, upper, lower, pivot, pole, knee }) {
    const axis = this.axis.subVectors(ankle.position, pivot);
    const d = axis.length();
    axis.multiplyScalar(1 / d);
    const along = (d * d + upper * upper - lower * lower) / (2 * d);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    knee.copy(pivot).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - along * along)));
    thigh.position.copy(pivot);
    thigh.quaternion.setFromUnitVectors(this.up, axis.subVectors(knee, pivot).normalize());
    shin.position.copy(knee);
    shin.quaternion.setFromUnitVectors(this.up, axis.subVectors(ankle.position, knee).normalize());
  }

  // The shot owns root travel. Both ends of flight return the pads to the
  // same anchors, so the anticipation and settling poses never slide.
  pose({ time = 0, flight = 0, squash = 0, croak = 0, look = 0, tilt = 0, perch = 0 } = {}) {
    const air = Math.sin(Math.PI * flight), load = clamp(squash, -.22, 1);
    const kick = smooth(0, .34, flight) * smooth(.93, .45, flight);
    const reach = smooth(.34, .7, flight) * smooth(1, .73, flight);
    const breath = Math.sin(4.6 * time + .24 * Math.sin(1.7 * time)) * (1 - air);
    const puff = clamp(croak), rise = .003 * breath + .010 * puff;
    const turn = Math.sin(TAU * flight);
    const { spine, head, sac } = this;
    spine.position.set(0, .128 + rise - .015 * load + .013 * air, -.033 - .012 * load);
    spine.rotation.x = -.22 * turn;
    spine.scale.set(1 + .055 * load - .07 * air, 1 - .12 * load + breath * .02, 1 + .13 * air);
    head.position.set(0, .215 + rise - .043 * load + .030 * turn, .086 + .036 * air - .014 * load);
    head.rotation.set(-tilt - .082 * puff - .135 * turn, look, -.12 * look, 'YXZ');
    sac.position.set(0, -.062 - .032 * puff, .050 + .028 * puff);
    sac.scale.set(1 + .46 * puff, 1 + 1.45 * puff + .10 * breath, 1 + .63 * puff);
    const phase = (time + .24 * Math.sin(time * .82)) % 3.63;
    const blink = smooth(1.53, 1.60, phase) * smooth(1.73, 1.62, phase);
    for (const { s, eye, lid, arm, leg } of this.sides) {
      eye.position.set(s * .082, .074, .042);
      eye.rotation.y = s * .21;
      lid.rotation.x = lerp(-1.05, 1.37, Math.max(blink, .32 * puff, .45 * load));
      arm.pivot.set(s * .080, .143 + rise - .027 * load + .014 * turn, .050 + .016 * air);
      arm.foot.position.set(s * (.122 - .018 * kick), .014 + .074 * kick + .032 * reach, .120 - .103 * kick + .071 * reach);
      // Cup the shoe on the last descent. Roll the pads down its sides
      // and lower the shoulders to keep the elbows soft over the toe box.
      arm.pivot.y -= .028 * perch;
      arm.foot.position.x -= s * .014 * perch;
      arm.foot.position.y -= .051 * perch;
      arm.foot.rotation.set(.60 * kick + .2 * reach + .29 * perch, 0, -s * .42 * perch);
      arm.pole.set(s, -.32, -.68);
      this.bend(arm);
      // As the hind feet sweep back, unfold the long ankle through the
      // outside of the kick. Interpolating the toes directly would fold
      // them through the shin halfway through each stroke.
      const sweep = 2.98 * kick, arc = Math.sin(sweep), heel = leg.ankle.position;
      leg.pivot.set(s * .072, .103 + rise - .019 * load, -.09 - .014 * load);
      heel.set(s * (.147 - .043 * kick), .026 + .034 * kick, -.120 - .207 * kick);
      leg.foot.position.set(heel.x + s * (.015 + .105 * arc), .014 + .029 * kick + .023 * arc, heel.z + .119 * Math.cos(sweep));
      leg.foot.position.x -= s * .016 * perch;
      leg.foot.position.y -= .028 * perch;
      leg.foot.rotation.set(.40 * arc + .29 * kick - .03 * perch, s * sweep, -s * .64 * perch, 'YXZ');
      leg.ankle.quaternion.setFromUnitVectors(this.up, this.axis.subVectors(leg.foot.position, heel).normalize());
      leg.pole.set(s * .74, .24, 1);
      this.bend(leg);
    }
  }
}

export class Frogs {
  constructor(g, spots) {
    this.g = g; const n = spots.length; this.F = spots.map((s, i) => { const a = i * 2.399 + .6; return { q: s, a, d: s.r * .66, sc: [1.05, .78, 1.3, .9, 1.15, .7][i % 6], yaw: a + 1.2, t: 0, hop: 0, puff: 0, cr: 0, blink: 2 + i * .37 % 3, idle: 1.5 + i * 1.1 % 7, x: 0, z: 0, y: 0, vy: 0 }; });
    const geo = frogGeo().clone(); geo.setAttribute('iK', this.K = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); this.m = new THREE.InstancedMesh(geo, frogMat(), n); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; const c = new THREE.Color(); this.F.forEach((f, i) => { this.m.setColorAt(i, c.set(TINT[i % 6])); this.spot(f); }); g.add(this.m); this.M = new THREE.Object3D();
  }
  spot(f) { f.x = f.x0 = f.x1 = f.q.x + Math.cos(f.a) * f.d; f.z = f.z0 = f.z1 = f.q.z + Math.sin(f.a) * f.d; }
  // Hop to another place on the same pad
  hop(f, a, h = .75) { f.a = a; f.x0 = f.x; f.z0 = f.z; f.x1 = f.q.x + Math.cos(a) * f.d; f.z1 = f.q.z + Math.sin(a) * f.d; f.h = h; f.t = 0; f.hop = 1; const dx = f.x1 - f.x0, dz = f.z1 - f.z0; if (hyp(dx, dz) > .1) f.to = Math.atan2(dx, dz); }
  croak(f, v = 1) { const p = this.g.pl.pos, d = hyp(f.x - p.x, f.z - p.z), k = clamp(1.25 - d / 34); if (k <= .04) return; f.cr = 1; const c = this.g.cam.yaw; this.g.audio.s('frog', { f: 1.18 / f.sc, v: v * k * k, pan: clamp(((f.x - p.x) * Math.cos(c) - (f.z - p.z) * Math.sin(c)) / 14, -.8, .8) }); }
  // Somebody landed on this pad
  startle(q) { const f = this.F.find(e => e.q === q) || this.F.reduce((a, b) => hyp(a.x - q.x, a.z - q.z) < hyp(b.x - q.x, b.z - q.z) ? a : b); const p = this.g.pl.pos; if (f.q === q) this.hop(f, Math.atan2(q.z - p.z, q.x - p.x) + (Math.random() - .5) * .8, .95); f.wait = .07; f.idle = 3 + Math.random() * 4; const g = this.g; if (f.q === q && !g.cut && (this.kp = (this.kp || 0) + 1) % 4 === 1) g.later(.24, () => keep(g, 'frog', [[g.pl.p.root, 'tansy'], [this.m, 'frog', { inst: this.F.indexOf(f), k: 1.5 }]], { at: V((q.x + p.x) / 2, q.m.position.y, (q.z + p.z) / 2) })); }
  update(dt) {
    const p = this.g.pl.pos, o = this.M; this.F.forEach((f, i) => {
      if (f.wait != null && (f.wait -= dt) <= 0) { f.wait = null; this.croak(f); }
      const near = hyp(f.x - p.x, f.z - p.z); if ((f.idle -= dt) < 0) { f.idle = 5 + Math.random() * 9; if (Math.random() < .45) this.hop(f, f.a + (Math.random() - .5) * 2.4, .35); else if (near < 26 && Math.random() < .7) this.croak(f, .42); }
      let k = 0, sq = 0; if (f.hop) { f.t += dt * 1.55; const u = Math.min(1, f.t); f.x = lerp(f.x0, f.x1, u); f.z = lerp(f.z0, f.z1, u); f.y = Math.sin(u * Math.PI) * f.h; k = Math.sin(u * Math.PI) ** .6; f.yaw = dampAng(f.yaw, f.to ?? f.yaw, 10, dt); if (u >= 1) { f.hop = 0; f.sq = 1; f.q.k = Math.max(f.q.k, .25); } } else { f.y = 0; if (near < 9) f.yaw = dampAng(f.yaw, f.face ?? Math.atan2(p.x - f.x, p.z - f.z), 2.2, dt); } f.sq = damp(f.sq || 0, 0, 7, dt); sq = f.sq * Math.cos(f.sq * 6) * .25;
      f.cr = Math.max(0, f.cr - dt * 1.5); const c = f.cr > 0 ? Math.max(0, Math.sin((1 - f.cr) * Math.PI * 2.6)) * smooth(0, .15, f.cr) : 0; f.puff = damp(f.puff, Math.max(c, .10 + .10 * Math.sin(this.g.t * 5 + i)), 18, dt); f.blink -= dt; if (f.blink < -.16) f.blink = 1.6 + Math.random() * 4;
      this.K.array.set([k, f.puff, f.blink < 0 ? 1 : f.cr > .2 ? .75 : 0], i * 3); o.position.set(f.x, f.q.m.position.y + f.q.top + f.y, f.z); o.rotation.set(0, f.yaw, 0); const s = f.sc * 1.45; o.scale.set(s * (1 + sq * .6), s * (1 - sq), s * (1 + sq * .6)); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix);
    }); this.K.needsUpdate = this.m.instanceMatrix.needsUpdate = true;
  }
}

// Rings of light that spread from wherever she lands
class Rings {
  constructor(g) { this.g = g; const geo = new THREE.RingGeometry(.86, 1, 56, 1).rotateX(-Math.PI / 2); this.r = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0, fog: false })); m.visible = false; g.add(m); return { m, t: 1 }; }); this.i = 0; }
  go(p, c, R, d = .8) { const q = this.r[this.i = (this.i + 1) % 8]; q.m.position.copy(p); q.m.material.color.set(c); q.t = 0; q.R = R; q.d = d; q.m.visible = true; }
  update(dt) { for (const q of this.r) if (q.m.visible) { q.t += dt / q.d; const u = Math.min(1, q.t), e = 1 - (1 - u) ** 3; q.m.scale.setScalar(.25 + q.R * e); q.m.material.opacity = (1 - u) * .85; if (u >= 1) q.m.visible = false; } }
}
const HUE = ['#8fe3ff', '#9dffc8', '#fff0a0', '#ffc08a', '#ff9fce', '#d0a4ff'];

export function pondKit(g) {
  const spots = [], lil = lilyMat(), rings = new Rings(g), flut = new Flutter(g, 170, { glow: .22 }), blooms = new Map(); const S = g.pond = { n: 0, run: 0, best: 0, score: 0, seen: new Set(), last: null, record: g.save.pond || 0, html: () => S.n ? `<span>${PAD}${S.n}</span><span class="pts">${S.score.toLocaleString('en')}</span>` : '', sum: () => `${S.n} pad${S.n === 1 ? '' : 's'} bounced, best run ${S.best}, ${S.score.toLocaleString('en')} points` };
  const landed = (q, flower) => {
    q.k = 1; const fresh = !S.seen.has(q), same = S.last === q; S.last = q; S.n++; if (!same) S.run++; S.best = Math.max(S.best, S.run); const mul = Math.min(10, Math.max(1, S.run)), pts = same ? 5 : (flower ? 20 : 10) * mul + (fresh ? 25 : 0); S.score += pts; S.seen.add(q);
    const c = HUE[(S.run + 5) % 6], p = V(q.x, q.m.position.y + q.top + .1, q.z); g.audio.s('pad', { n: Math.min(S.run - 1, 13), fresh, flower }); rings.go(p, c, q.r * 1.7); g.later(.10, () => rings.go(p, '#ffffff', q.r * 1.15, .7)); const cc = new THREE.Color(c); g.fx.burst(p, fresh ? 26 : 14, [cc.r * 1.8, cc.g * 1.8, cc.b * 1.8], 3.6, .085); { const b = blooms.get(q); if (b) b.land(); else { blooms.set(q, new Bloom(g, q, flower ? q.pair : S.tint?.(q) || PAIRS[(blooms.size * 5 + (q.x > 14 ? 1 : 0)) % 6], flut)); const f = frogs.F.find(e => e.q === q); if (f) f.d = q.r * .93; } } frogs.startle(q); S.hit?.(q);
    g.ui.pop(`+${pts}${mul > 1 && !same ? `<small>${S.run} in a row</small>` : ''}`, p.clone().add(V(0, 1.1, 0)), g.gfx.cam, c); g.onPad?.();
    if (S.seen.size === spots.length && !S.all) { S.all = true; S.score += 500; g.audio.s('big'); g.ui.hint('Every pad and flower in the pond! 500 bonus points, and the frogs are very impressed.', 6); frogs.F.forEach((f, i) => g.later(i * .11, () => { frogs.hop(f, f.a, .9); frogs.croak(f, .5); })); [...blooms.values()].forEach((b, i) => g.later(i * .07, () => b.cheer())); }
    if (S.score > S.record) { S.record = g.save.pond = S.score; clearTimeout(S.st); S.st = setTimeout(() => g.store(), 1200); }
  };
  const add = (m, x, y, z, r, top, h, b, flower) => { const q = { m, k: 0, y, x, z, r, top, flower, dip: 0 }; const c = g.col(g.phys.cyl(x, h, z, r * (flower ? .95 : .96), flower ? .55 : .5, { bounce: b, cam: false, unsafe: true, firm: !!flower })); q.c = c; c.onBounce = () => landed(q, flower); spots.push(q); return q; };
  PADS.forEach(([x, z, r]) => { const m = mesh(lilyPad(r), lil); m.position.set(x, .1, z); m.rotation.y = x * 3; g.add(m); add(m, x, .1, z, r, .01, -.4, 8.4, false); });
  const pads = spots.slice(); FLOWERS.forEach(([x, z, h, r, b, c1, c2]) => { const f = lotus(r * .82, c1, c2, .12); f.position.set(x, h - .35 * r, z); g.add(f); g.add(mesh(tube([V(x, -3, z), V(x + .5, h * .4, z + .3), V(x, h - .2, z)], .22, '#4f8f45', 12, 8), plainMat)); add(f, x, h - .35 * r, z, r, .35 * r, h - .5, b, true).pair = [c1, c2]; });
  S.blooms = blooms; S.pads = pads; S.flowers = spots.slice(pads.length); g.scn.koi.cover.push(...pads);
  const frogs = g.frogs = new Frogs(g, pads);
  // The water itself: she can't sink here. It sends her back up, and nudges her toward the closest pad
  g.springy = (x, z) => x > -60 && x < 62 && z > -192 && z < -108; g.onSpring = () => { S.run = 0; S.last = null; const p = g.pl.pos; let b = null, bd = 9; for (const q of pads) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } if (b && bd > .1) { const v = Math.min(3.4, bd * .75); g.pl.drift = V((b.x - p.x) / bd * v, 0, (b.z - p.z) / bd * v); } rings.go(V(p.x, g.water.level + .06, p.z), '#8fe3ff', 2.2, .9); g.scn.koi.scare(p.x, p.z); g.onPad?.(); if (!S.told) { S.told = true; g.ui.hint('The pond is springy too, but touching the water starts your run again.', 6); } };
  g.landing = () => { S.run = 0; S.last = null; };
  // Morrow swims under the pads: they duck beneath her and bob up again in her wake
  const nw = g.newt, press = q => { if (nw.mode === 'off' || q.flower || nw.air && nw.y > .8) return 0; const dx = q.x - nw.x, dz = q.z - nw.z, d = fwd(nw.yaw), a = -(dx * d.x + dz * d.z), s = Math.abs(dx * -d.z + dz * d.x - nw.bx * tailK(a)), z = clamp(a, -8.5, 17), w = z > 5 ? 1.6 : 2.7; return Math.max(s - w, Math.abs(a - z)) < q.r ? 1 : 0; };
  g.each(dt => { const t = g.t; for (const q of spots) { const P = press(q); q.dv = ((q.dv || 0) + ((P - q.dip) * (P ? 60 : 22) - (q.dv || 0) * (P ? 12 : 2.6)) * dt); q.dip = clamp(q.dip + q.dv * dt, -.12, 1.1); q.c.on = q.dip < .35; q.k = Math.max(0, q.k - dt * 2.4); q.m.position.y = q.y + Math.sin(t * 1.4 + q.x) * .035 - Math.sin(q.k * Math.PI) * .32 - q.dip * 1.9; } for (const b of blooms.values()) b.upd(dt, S.hk ?? 1); frogs.update(dt); rings.update(dt); });
  return S;
}
