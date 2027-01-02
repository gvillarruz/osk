// The fingers share the skin mesh with the arms. Only their small ranges
// change between poses, so ink, shadows and the contact solver see one shape.
import * as THREE from 'three';
import { V, angDiff, clamp, damp, lerp } from './util.js';

// Keep the same topology in every pose. Reserve the final three rings for a
// round pad, so the tip can roll onto a surface instead of ending in a point.
const rows = 16, pad = rows - 3;
function finger(pts, radius, sides) {
  const path = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.BufferGeometry(), positions = [], indices = [];
  const end = 1 - radius * .86 / path.getLength();
  const axis = V(), u = V(), v = V();
  for (let row = 0; row < rows; row++) {
    const t = Math.min(row / pad, 1);
    const arc = Math.max(0, row - pad) / (rows - pad) * Math.PI / 2;
    // Soft knuckles and a slight waist between the joints.
    const r = radius * (1.02 - .16 * t + .044 * Math.sin(t * Math.PI * 4));
    const center = path.getPointAt(t * end);
    path.getTangentAt(t * end, axis);
    if (row > pad) center.lerp(pts[4], Math.sin(arc));
    // Anchor every ring to the same lateral axis. Choosing a new starting
    // angle per pose twists and pinches the thumb halfway through a grip.
    v.set(-axis.y, axis.x, 0).normalize();
    u.crossVectors(axis, v);
    for (let j = 0; j < sides; j++) {
      const angle = j * Math.PI * 2 / sides;
      vertex.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      vertex.multiplyScalar(r * Math.cos(arc)).add(center);
      positions.push(vertex.x, vertex.y, vertex.z);
      const a = row * sides + j, b = row * sides + (j + 1) % sides;
      if (row + 1 === rows) indices.push(a, rows * sides, b);
      else indices.push(a, a + sides, b, a + sides, b + sides, b);
    }
  }
  positions.push(pts[4].x, pts[4].y, pts[4].z);
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  return g;
}

export function fingers(skin, side, point, scale, rosy) {
  const name = 'hand' + side;
  const first = skin.p.length, half = [], closed = [], spans = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4;
    const sides = thumb ? 10 : 9, radius = [.0066, .0068, .0065, .0057, .0077][i] * scale;
    const shape = curl => {
      const pts = [];
      if (thumb) {
        // Pivot from the base of the thumb and sweep outside the index
        // before opposing it. A straight path cuts through the grip.
        const arc = 4 * curl * (1 - curl);
        pts.push(point(.004, -.012, -.0135),
          point(.007 + .005 * curl, -.025 + .003 * curl, -.023 + .004 * curl),
          point(.010 + .014 * curl, -.038 + .012 * curl, -.030 + .010 * curl - .003 * arc),
          point(.012 + .022 * curl + .002 * arc, -.050 + .015 * curl, -.032 + .016 * curl - .004 * arc),
          point(.013 + .027 * curl + .003 * arc, -.058 + .015 * curl - .002 * arc, -.031 + .024 * curl - .002 * arc));
      } else {
        const len = [.0455, .0505, .0470, .0365][i], bend = [.135, .26, .385, .50][i];
        let x = .0008, y = -.0455 + Math.abs(i - 1.2) * .0026, z = -.0188 + i * .0126;
        pts.push(point(.0004, y + .011, z * .80), point(x, y, z));
        for (const [fraction, open, grip] of [[.36, .91, .53], [.34, 1.59, 1.54], [.30, 2.09, 2.74]]) {
          const a = lerp(bend * open, grip + i * .033, curl);
          x += Math.sin(a) * len * fraction;
          y -= Math.cos(a) * len * fraction;
          z += (i - 1.4) * .044 * (1 - curl) * len * fraction;
          pts.push(point(x, y, z));
        }
      }
      const g = finger(pts, radius, sides);
      return curl === 0 ? rosy(g, pts[2].y, pts[4].y) : g;
    };
    const start = skin.p.length / 3;
    skin.geo(shape(0), name);
    spans.push({ start, sides, tip: skin.p.length / 3 - 1 });
    half.push(...shape(.5).attributes.position.array);
    closed.push(...shape(1).attributes.position.array);
  }
  (skin.fingers ||= {})[side] = { first, spans, open: new Float32Array(skin.p.slice(first)), half: new Float32Array(half), closed: new Float32Array(closed), amount: 0, pointing: 0, fresh: true };
}

// The small fingers close first. The thumb comes across last. Authored
// grips still end at exactly the same amount and centre on the same handle.
const lead = [-.24, -.04, .14, .25, -.30];
const pointCurl = [0, .79, .88, .93, .50];
export function curlHand(person, side, target, dt, pointing = false) {
  const { geometry, poses } = person.digits;
  const hand = poses[side], { first, open, half, closed } = hand;
  const point = pointing ? 1 : 0;
  if (!hand.fresh && target === hand.amount && point === hand.pointing) return;
  hand.fresh = false;
  hand.amount = damp(hand.amount, target, target > .9 ? 28 : 15, dt);
  hand.pointing = damp(hand.pointing, point, 18, dt);
  if (Math.abs(target - hand.amount) < .002) hand.amount = target;
  if (Math.abs(point - hand.pointing) < .002) hand.pointing = point;
  const { position, normal } = geometry.attributes;
  for (let digit = 0; digit < 5; digit++) {
    const { start, sides, tip } = hand.spans[digit];
    const a = hand.amount;
    const t = lerp(a + lead[digit] * a * (1 - a), pointCurl[digit], hand.pointing);
    // A continuous quadratic through the three poses keeps the knuckles
    // moving on an arc, without a change in velocity at half curl.
    const w0 = (1 - t) * (1 - 2 * t), w1 = 4 * t * (1 - t), w2 = t * (2 * t - 1);
    const end = (tip + 1) * 3 - first;
    for (let i = start * 3 - first; i < end; i++) position.array[first + i] = w0 * open[i] + w1 * half[i] + w2 * closed[i];
    for (let j = start; j <= tip; j += sides) {
      const n = j === tip ? 1 : sides;
      // The whole fingertip shares the last ring's centre.
      if (j <= start + pad * sides) {
        centre.set(0, 0, 0);
        for (let i = 0; i < n; i++) centre.add(vertex.fromBufferAttribute(position, j + i));
        centre.divideScalar(n);
      }
      for (let i = 0; i < n; i++) {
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
