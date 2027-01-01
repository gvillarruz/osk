// Osk and Morrow can both move after the player's physics step. Compare
// their final poses in the ferry's own axes, with distances in metres.
import * as THREE from 'three';
import { V, clamp, smooth } from './util.js';

import { neckK, tailK } from './newt.js';
import { NK } from './creatures.js';
import { screen } from './cabin.js';

const inv = new THREE.Matrix4(), p = V(), point = V(), normal = V(), offset = V();
const rigs = new WeakMap();

function proxies(g) {
  const { osk, ferry } = g, balls = [], hull = [];
  const sphere = (joint, x, y, z, r) => balls.push({ joint, at: V(x, y, z), r });
  // Use the same bone stations as the walking collision mesh, once per
  // section. Keep the nose separate from the fur and the moving jaw.
  for (const q of g.oskBody.c) if (!q.i && q.b !== 'head')
    sphere(osk.J[q.b], q.p.x, q.p.y, q.p.z, Math.max(q.hh, q.c.r));
  sphere(osk.nose, 0, 0, 0, .22);
  sphere(osk.J.head, 0, -.14, -1.31, .37);
  sphere(osk.J.head, 0, -.05, -.85, .55);
  sphere(osk.J.head, 0, 0, -.25, .74);
  for (const side of ['FL', 'FR', 'BL', 'BR']) {
    sphere(osk.J['leg' + side], 0, -.46, 0, .43);
    sphere(osk.J['shin' + side], 0, -.48, -.14, .42);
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

// Signed sphere-to-box distance. Keep the normal of the closest pair for
// projection. If the centre crossed a face, use the nearest exit.
function nearest({ balls, hull }, shift) {
  let gap = Infinity;
  for (const b of balls) {
    p.copy(b.at).applyMatrix4(b.joint.matrixWorld).applyMatrix4(inv).multiplyScalar(NK).add(shift);
    for (const h of hull) {
      const x = p.x - h.at.x, y = p.y - h.at.y, z = p.z - h.at.z;
      const u = Math.abs(x) - h.x, v = Math.abs(y) - h.y, w = Math.abs(z) - h.z;
      const d = Math.max(u, v, w);
      if (d >= gap + b.r) continue;
      point.set(x - clamp(x, -h.x, h.x), y - clamp(y, -h.y, h.y), z - clamp(z, -h.z, h.z));
      const dist = (d > 0 ? point.length() : d) - b.r;
      if (dist >= gap) continue;
      gap = dist;
      if (d > 0) normal.copy(point).normalize();
      else normal.set(d === u ? Math.sign(x) || 1 : 0, d !== u && d === v ? Math.sign(y) || 1 : 0,
        d !== u && d !== v ? Math.sign(z) || 1 : 0);
    }
  }
  return gap;
}

export function ferryClearance(g) {
  const rig = prepare(g);
  return rig ? nearest(rig, offset.set(0, 0, 0)) : Infinity;
}

export function separateFerry(g) {
  const rig = prepare(g);
  if (!rig) return;
  offset.set(0, 0, 0);
  for (let pass = 0; pass < 8; pass++) {
    const gap = nearest(rig, offset);
    if (gap >= .015) break;
    offset.addScaledVector(normal, .016 - gap);
  }
  if (!offset.lengthSq()) return;
  offset.applyQuaternion(g.ferry.root.quaternion);
  g.osk.root.position.add(offset);
  if (g.pl.mode === 'fly' || g.pl.mode === 'osk') {
    g.pl.pos.add(offset);
    if (g.jRide) g.juni.pos.add(offset);
  }
}
