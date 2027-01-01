// Cross-character clearance is evaluated after everyone has moved. Never push
// the roots apart during a hug or a hand-off. Re-solve just the affected arms.
import { Matrix4 } from 'three';
import { V } from './util.js';

const point = V(), normal = V(), sample = V(), delta = V(), axis = V();
const sides = ['L', 'R'];
const heldLamp = o => o.visible && o.userData.grip === 'lantern';

// An arm can enter a neighbour’s sleeve without ever reaching their torso.
// The two end points come from the already solved arm in model space.
function sleeve(from, to, radius, back, out) {
  normal.subVectors(point, from);
  if (normal.lengthSq() > .12) return 0;
  axis.subVectors(to, from);
  const u = Math.min(1, Math.max(0, normal.dot(axis) / Math.max(1e-8, axis.lengthSq())));
  normal.addScaledVector(axis, -u);
  const d = radius - normal.length();
  if (d <= 0) return 0;
  out.add(normal.setLength(d * d).transformDirectionKeep(back));
  return d;
}

class Pair {
  constructor(a, b) {
    this.a = a;
    this.b = b;
    this.into = new Matrix4();
    this.back = new Matrix4();
    this.scale = b.s / a.s;
    this.hip = V();
    this.chest = V();
    this.head = V();
    this.lamp = V();
  }

  prepare() {
    const { a, b } = this;
    if (!b.root.visible || b.cur.aL == null || a.root.position.distanceToSquared(b.root.position) > 2.89) return false;
    b.g.updateWorldMatrix(true, false);
    // A two-handed hold already supplies its own route around the partner's
    // arms. The jacket, head, legs and prop checks still apply.
    this.testSleeves = !(a.hands.L && a.hands.R);
    this.into.copy(b.g.matrixWorld).invert().multiply(a.g.matrixWorld);
    this.back.copy(this.into).invert();
    const m = b.limbs.M;
    this.hip.setFromMatrixPosition(m.hips);
    this.chest.setFromMatrixPosition(m.chest);
    this.head.copy(b.limbs.HC).applyMatrix4(m.head);
    const lamp = b.J.handR.children.find(heldLamp);
    this.radius = lamp ? lamp.scale.y * .09 : 0;
    if (lamp) this.lamp.copy(lamp.position).applyMatrix4(m.handR);
    return true;
  }

  // Transform the sample to the other rig. Reuse its actual posed head,
  // shirt, coat, skirt and leg shells, including when kneeling or sitting.
  depth(p, out) {
    point.copy(p).applyMatrix4(this.into);
    let d = 0;
    if (point.distanceToSquared(this.chest) < .19 || point.distanceToSquared(this.hip) < .49 ||
        point.distanceToSquared(this.head) < .085) {
      normal.set(0, 0, 0);
      d = this.b.limbs.out(point, 0, normal);
      if (d > 0) out.add(normal.transformDirectionKeep(this.back));
    }
    if (this.testSleeves) {
      const { arm, rF } = this.b.limbs;
      const cuff = Math.min(.043, rF);
      for (const k of sides) {
        const a = arm[k];
        d = Math.max(d, sleeve(a.a, a.E, .040, this.back, out), sleeve(a.E, a.W, cuff, this.back, out));
      }
    }
    if (this.radius) {
      normal.subVectors(point, this.lamp);
      const h = this.radius - normal.length();
      if (h > 0) {
        out.add(normal.setLength(h * h).transformDirectionKeep(this.back));
        d = Math.max(d, h);
      }
    }
    return d * this.scale;
  }
}

export class Contacts {
  constructor(people) {
    this.cast = people.map(a => ({
      person: a,
      pairs: people.filter(b => b !== a).map(b => new Pair(a, b))
    }));
    this.near = [];
  }

  depth(p, out) {
    let d = 0;
    for (const pair of this.near) d = Math.max(d, pair.depth(p, out));
    return d;
  }

  // Most frames need no extra solve. Only test samples near another rig.
  measure(limbs) {
    delta.set(0, 0, 0);
    let d = 0;
    for (const k of sides) {
      const a = limbs.arm[k];
      for (const p of limbs.hp[k]) d = Math.max(d, this.depth(sample.copy(p).applyQuaternion(a.hq).add(a.W), delta));
      for (const p of limbs.fp[k]) d = Math.max(d, this.depth(sample.copy(p).applyQuaternion(a.fq).add(a.E), delta));
    }
    return d;
  }

  update() {
    this.before = this.after = 0;
    for (const {person, pairs} of this.cast) {
      if (!person.root.visible || person.cur.aL == null) continue;
      this.near.length = 0;
      person.g.updateWorldMatrix(true, false);
      for (const pair of pairs) if (pair.prepare()) this.near.push(pair);
      if (!this.near.length) continue;
      const limbs = person.limbs;
      const d = this.measure(limbs) * person.s;
      this.before = Math.max(this.before, d);
      if (d > .002) limbs.solve(false, this);
      this.after = Math.max(this.after, d > .002 ? this.measure(limbs) * person.s : d);
    }
  }
}
