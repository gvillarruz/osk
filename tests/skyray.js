// Exercise the animated vertices in the same coordinate system as the rider.
import { Group } from 'three';
import { RayFlock } from '../src/skyray.js';
import { V } from '../src/util.js';

export function testRay() {
  const island = { pos: V(), y: 12, r: 6 };
  const scene = new Group();
  const g = { t: 0, b: { isles: [island] }, add: o => scene.add(o), each() {} };
  const ray = new RayFlock(g, [2.3]).rays[0];
  const q = { p: V(), v: 16, amp: .09, dust: false };
  const pos = ray.body.geometry.attributes.position;
  // Find the shared vertex on both skins. A visible gap here leaves the
  // glider open in the side close-up even if the animation is perfect.
  let seam = 0;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getX(i) + 1.8) > 1e-5 || Math.abs(pos.getZ(i) - .51) > 1e-5) continue;
    if (Math.abs(pos.getY(i)) > 1e-5) throw Error('Open wingtip');
    seam++;
  }
  if (seam < 2) throw Error('Expected two surfaces at the held wingtip');

  let frames = 0, miss = 0;
  for (const fps of [24, 60]) {
    for (let i = 0; i < fps * 5; i++) {
      const t = g.t = i / fps;
      q.p.set(248 - t * q.v, 88 + .06 * Math.sin(3 * t), 10 * Math.sin(t));
      q.yaw = 1.3 + Math.sin(t) * .4;
      q.pitch = Math.cos(t * 2) * .2;
      q.ph = t * 3.8;
      q.bank = .34 + .3 * Math.cos(t * 2);
      q.lift = .15 - .03 * Math.cos(t);
      ray.lead(1 / fps, q, true);
      miss = Math.max(miss, q.p.distanceTo(ray.under(-1.8, .51)));
      frames++;
    }
  }
  if (!(miss < .0001)) throw Error('The ray left the hand by ' + miss);
  ray.lead(.02, q);
  if (ray.pos.distanceTo(q.p) > 1e-6) throw Error('Visitor constraint leaked into free flight');
  return { frames, miss };
}
