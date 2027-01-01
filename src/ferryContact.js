// Osk and Morrow can both move after the player's physics step. Compare
// their final poses in the ferry's own axes, with distances in metres.
import * as THREE from 'three';
import { V, smooth } from './util.js';

import { neckK, tailK } from './newt.js';
import { NK } from './creatures.js';
import { screen } from './cabin.js';

const inv = new THREE.Matrix4(), p = V(), point = V();
const rigs = new WeakMap();

// Most forward vertex of the sculpted face (before root scale and head animation).
const tip = V(0, -.05, -2.61), capPoint = V(), capNormal = V();
export function morrowTip(ferry, out) {
  return ferry.head.localToWorld(out.copy(tip));
}

// Smooth support of the nose in the direction of Morrow's muzzle. Match the
// tapered ellipsoid in Osk.buildHead, including its small upward curl. The
// broad sphere alone would leave daylight between their noses in profile.
const back = V(), support = V();
export function noseContact(osk, direction, out) {
  const m = osk.nose.matrixWorld.elements, { x, y, z } = direction;
  const a = .215 * (m[0] * x + m[1] * y + m[2] * z);
  const b = .15 * (m[4] * x + m[5] * y + m[6] * z);
  const c = .15 * (m[8] * x + m[9] * y + m[10] * z);
  out.set(a, b, c).normalize();
  // Two normal refinements for the taper. No vertex search or frame history.
  for (let i = 0; i < 2; i++) {
    out.set(a * (1 + .22 * out.y) + Math.sign(a) * b * (.02 / .15), b + .22 * a * out.x, c).normalize();
  }
  return out.set(.215 * out.x * (1 + .22 * out.y), .15 * out.y + .02 * Math.abs(out.x), .15 * out.z)
    .applyMatrix4(osk.nose.matrixWorld);
}

function proxies(g) {
  const { osk, ferry } = g, balls = [], hull = [];
  const sphere = (joint, x, y, z, r, part = 'head') => balls.push({ joint, at: V(x, y, z), r, part });
  // Use the same bone stations as the walking collision mesh, once per
  // section. Keep the nose separate from the fur and the moving jaw.
  for (const q of g.oskBody.c) if (!q.i && q.b !== 'head')
    sphere(osk.J[q.b], q.p.x, q.p.y, q.p.z, Math.max(q.hh, q.c.r), q.b);
  sphere(osk.nose, 0, 0, 0, .22, 'nose');
  sphere(osk.J.head, 0, -.14, -1.31, .37);
  sphere(osk.J.head, 0, -.05, -.85, .55);
  sphere(osk.J.head, 0, 0, -.25, .74);
  for (const side of ['FL', 'FR', 'BL', 'BR']) {
    sphere(osk.J['leg' + side], 0, -.46, 0, .43, side + ' leg');
    sphere(osk.J['shin' + side], 0, -.48, -.14, .42, side + ' paw');
  }
  // Reuse the hull sections, seat backs and articulated legs. The world
  // physics boxes are upright. Their source dimensions also work in a roll.
  for (const s of g.newt.body.c) {
    const { c } = s;
    hull.push({ s, at: V(), x: c.hx ?? c.r, z: c.hz ?? c.r, y: (s.y1 - s.y0) * NK / 2 });
  }
  // Include the thin curled ends of the screen beside the driver's seat.
  for (const side of [-1, 1]) for (let i = 0; i <= 5; ++i) {
    const u = side * (.8 + .037 * i), at = screen(u, .5, ferry.back).multiplyScalar(NK);
    const y = screen(u, 1, ferry.back).y * NK - at.y;
    hull.push({ at, x: .046, z: .085, y: y + .025 });
  }
  const rig = { balls, hull };
  rigs.set(g, rig);
  return rig;
}

function prepare(g) {
  const { osk, ferry: f } = g;
  if (!f.root.visible || !osk.root.visible || f.root.position.distanceToSquared(osk.root.position) > 18 * 18) return;
  const rig = rigs.get(g) || proxies(g);
  f.root.updateWorldMatrix(true, true);
  osk.root.updateWorldMatrix(true, true);
  inv.copy(f.root.matrixWorld).invert();
  // The upright boxes used for walking extend 27 cm past the face. Bound the two
  // front sections by the actual moving muzzle plane for nose-to-nose contact.
  capPoint.copy(tip).applyMatrix4(f.head.matrix).multiplyScalar(NK);
  capNormal.set(0, 0, -1).applyQuaternion(f.head.quaternion);
  const tail = f.uBe.value, neck = f.uNk.value;
  for (const { s, at } of rig.hull) {
    if (!s) continue;
    if (s.leg) at.copy(s.at).applyMatrix4(s.leg.matrixWorld).applyMatrix4(inv);
    else {
      const z = s.z, a = tailK(z), b = neckK(z), w = smooth(6, 18, z);
      at.set(s.ox + tail.x * a + neck.x * b + Math.sin(z * .38 - f.swim.value) * w * f.sway.value * 2.6,
        tail.y * a + neck.y * b + Math.sin(z * .34 - f.swim.value * .92 + 1) * w * tail.z, z);
    }
    at.y += (s.y1 + s.y0) * .5;
    at.multiplyScalar(NK);
  }
  return rig;
}

// Read the two final poses once. Never project a character out of a proxy.
// The next pose (and the camera following it) must see the authored path.
export function ferryClearance(g, report) {
  const rig = prepare(g);
  if (!rig) return Infinity;
  let gap = Infinity, ball, hull;
  for (const b of rig.balls) {
    p.copy(b.at).applyMatrix4(b.joint.matrixWorld).applyMatrix4(inv).multiplyScalar(NK);
    let cap = point.subVectors(p, capPoint).dot(capNormal);
    if (b.part === 'nose') {
      back.copy(capNormal).negate().applyQuaternion(g.ferry.root.quaternion);
      noseContact(g.osk, back, support).sub(point.setFromMatrixPosition(b.joint.matrixWorld));
      cap += b.r - support.dot(back);
    }
    for (const h of rig.hull) {
      const u = Math.abs(p.x - h.at.x) - h.x, v = Math.abs(p.y - h.at.y) - h.y, w = Math.abs(p.z - h.at.z) - h.z;
      const d = Math.max(u, v, w);
      if (d >= gap + b.r) continue;
      let dist = d > 0 ? point.set(Math.max(0, u), Math.max(0, v), Math.max(0, w)).length() : d;
      if (h.s && h.s.z < -7) dist = Math.max(dist, cap);
      if (dist - b.r >= gap) continue;
      gap = dist - b.r;
      ball = b;
      hull = h;
    }
  }
  if (report && gap < -.002) {
    const part = !hull.s ? 'windscreen' : hull.s.leg ? 'leg' : hull.s.z < -7 ? 'muzzle' :
      hull.s.z > 8 ? 'tail' : 'hull';
    report.hit('Osk · ' + ball.part, 'Morrow · ' + part, -gap);
  }
  return gap;
}
