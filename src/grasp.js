// The fingers share the skin mesh with the arms. Only their small ranges
// change between poses, so ink, shadows and the contact solver see one shape.
import * as THREE from 'three';
import { V, angDiff, clamp, damp, lerp, smooth } from './util.js';
import { tube } from './gfx.js';

export function fingers(skin, side, point, scale, colour, rosy) {
  const name = 'hand' + side;
  const first = skin.p.length, half = [], closed = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4;
    const rings = thumb ? 10 : 9, radius = [.0066, .0068, .0065, .0057, .0077][i] * scale;
    const shape = curl => {
      const pts = [];
      if (thumb) {
        pts.push(point(.004, -.012, -.0135), point(.007, -.025, -.023),
          point(.010 + .012 * curl, -.038 + .012 * curl, -.030 + .007 * curl),
          point(.012 + .021 * curl, -.050 + .018 * curl, -.032 + .016 * curl),
          point(.013 + .025 * curl, -.058 + .017 * curl, -.031 + .025 * curl));
      } else {
        const len = [.0455, .0505, .0470, .0365][i], bend = .20 + i * .13;
        let x = .0008, y = -.0455 + Math.abs(i - 1.2) * .0026, z = -.0172 + i * .0113;
        pts.push(point(.0004, y + .010, z * .92), point(x, y, z));
        for (const [fraction, open, grip] of [[.36, .91, .53], [.34, 1.59, 1.54], [.30, 2.09, 2.74]]) {
          const a = lerp(bend * open, grip + i * .033, curl);
          x += Math.sin(a) * len * fraction;
          y -= Math.cos(a) * len * fraction;
          z += (i - 1.4) * .034 * (1 - curl) * len * fraction;
          pts.push(point(x, y, z));
        }
      }
      const g = tube(pts, radius, colour, 16, rings, t => 1.06 - .12 * t - .93 * smooth(.84, 1.01, t) ** 2);
      return rosy(g, pts[2].y, pts[4].y);
    };
    skin.geo(shape(0), name);
    half.push(...shape(.52).attributes.position.array);
    closed.push(...shape(1).attributes.position.array);
  }
  (skin.fingers ||= {})[side] = { first, open: new Float32Array(skin.p.slice(first)), half: new Float32Array(half), closed: new Float32Array(closed), amount: 0 };
}

export function curlHand(person, side, target, dt) {
  const { geometry, poses } = person.digits;
  const hand = poses[side], { first, open, half, closed } = hand;
  if (target === hand.amount) return;
  hand.amount = damp(hand.amount, target, target > .9 ? 28 : 15, dt);
  if (Math.abs(target - hand.amount) < .002) hand.amount = target;
  const low = hand.amount < .5, u = low ? hand.amount * 2 : hand.amount * 2 - 1;
  const a = low ? open : half, b = low ? half : closed;
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < open.length; i++) position.array[first + i] = lerp(a[i], b[i], u);

  // Rebuild just the finger normals about the centre of each tube ring.
  let j = first / 3;
  for (let finger = 0; finger < 5; finger++) {
    const n = finger === 4 ? 10 : 9;
    for (let row = 0; row <= 16; row++, j += n + 1) {
      centre.set(0, 0, 0);
      for (let i = 0; i < n; i++) centre.add(vertex.fromBufferAttribute(position, j + i));
      centre.divideScalar(n);
      for (let i = 0; i <= n; i++) {
        vertex.fromBufferAttribute(position, j + i).sub(centre).normalize();
        normal.setXYZ(j + i, vertex.x, vertex.y, vertex.z);
      }
    }
  }
  for (const attr of [position, normal]) {
    // Hidden actors may update for many frames between draws.
    if (!attr.updateRanges.some(r => r.start === first)) attr.addUpdateRange(first, open.length);
    attr.needsUpdate = true;
  }
  const L = person.limbs;
  for (const p of L.hp[side]) if (p.vertex != null) p.fromBufferAttribute(position, p.vertex).sub(L.bind['hand' + side]);
}

const centre = V(), vertex = V(), axis = V(), offset = V(), inverse = new THREE.Quaternion();
const frame = new THREE.Matrix4(), sideways = V(), across = V();

// Anchors are measured from the wrist bone. Keep the handle pinned to the
// curled fingers while gravity or the wind turns the object about the grip.
export function carry(person, prop, dt) {
  const lantern = prop.userData.grip === 'lantern', wrist = person.J.handR;
  const q = person.o.HR / .13 * 1.04, yaw = person.root.rotation.y;
  const target = lantern ? .018 : -.048;
  const motion = person.carryMotion ||= V();
  const amount = lantern ? .008 : .002;
  const x = clamp(person.acc.x * amount, -.14, .14) + Math.cos(yaw) * target;
  const z = clamp(person.acc.z * amount, -.14, .14) - Math.sin(yaw) * target;
  motion.x = damp(motion.x, x, 7, dt);
  motion.z = damp(motion.z, z, 7, dt);
  axis.set(motion.x, 1, motion.z).normalize();
  wrist.getWorldQuaternion(inverse);
  if (lantern) {
    sideways.set(0, 0, 1).applyQuaternion(inverse);
    sideways.addScaledVector(axis, -axis.dot(sideways));
    // The round handle can turn in the hand. When a wrist rolls past
    // vertical, follow the nearest end of the bail without flipping the lamp.
    const last = person.lampYaw;
    const angle = sideways.lengthSq() < .001 ? (last ?? yaw) : Math.atan2(-sideways.z, sideways.x);
    const delta = angDiff((last ?? angle) * 2, angle * 2) * .5;
    const turn = person.lampYaw = (last ?? angle) + clamp(damp(0, delta, 16, dt), -4 * dt, 4 * dt);
    sideways.set(Math.cos(turn), 0, -Math.sin(turn));
  } else {
    person.lampYaw = null;
    sideways.set(Math.cos(yaw), 0, -Math.sin(yaw));
  }
  across.crossVectors(sideways, axis).normalize();
  sideways.crossVectors(axis, across);
  prop.quaternion.setFromRotationMatrix(frame.makeBasis(sideways, axis, across)).premultiply(inverse.invert());
  offset.set(0, (lantern ? -.19 : .975) * prop.scale.y, 0).applyQuaternion(prop.quaternion);
  prop.position.set(-.022 * q, -.044 * q, 0).add(offset);
}
