// Run from the game page with await (await import('./tests/coat.js')).testCoat()
import { DataUtils, Matrix4 } from 'three';
import { Person } from '../src/people.js';
import { carryCase } from '../src/field.js';
import { V } from '../src/util.js';

// Reconstruct the actual vertices, including interpolated half-float
// displacements between the much coarser collision samples.
function measureCoat(p) {
  const L = p.limbs, net = L.net, { cg, position } = p.cloth.geometry.attributes;
  const { NA, NT } = net, data = net.tO.image.data, points = [];
  const sample = DataUtils.fromHalfFloat, row = NA * 4;
  for (let i = 0; i < cg.count; i++) {
    if (cg.getX(i) < 0) continue;
    const x = Math.min(NA - 1, cg.getX(i) * NA), y = cg.getY(i) * (NT - 1);
    const c = Math.min(NA - 2, Math.floor(x)), r = Math.min(NT - 2, Math.floor(y));
    const a = x - c, b = y - r;
    const bind = V().fromBufferAttribute(position, i).sub(L.bind.hips);
    points.push({ bind, start: (r * NA + c) * 4, aa: (1 - a) * (1 - b), ab: a * (1 - b), ba: (1 - a) * b, bb: a * b });
  }
  if (!points.length) throw Error('No coat vertices');
  const pt = V(), normal = V();
  return () => {
    let peak = 0;
    for (const v of points) {
      pt.copy(v.bind).applyMatrix4(L.M.hips);
      for (let j = 0; j < 3; j++) {
        const i = v.start + j;
        const d = v.aa * sample(data[i]) + v.ab * sample(data[i + 4])
          + v.ba * sample(data[i + row]) + v.bb * sample(data[i + row + 4]);
        pt.setComponent(j, pt.getComponent(j) + d);
      }
      if (!Number.isFinite(pt.lengthSq())) throw Error('Non-finite coat position');
      for (const k of ['L', 'R']) for (let j = 0; j < 2; j++) {
        peak = Math.max(peak, L.leg(pt, k, j, normal));
      }
    }
    return peak * p.s * 1000;
  };
}

export async function testCoat() {
  const p = new Person('juniper'), measure = measureCoat(p);
  p.t = 2; p.ph = .24; p.sT = 99; p.blinkT = 99;
  let frames = 0, peak = 0, worst = '';
  for (const [pose, speed, n, fps] of [
    ['idle', 1.8, 64, 60], ['idle', 4, 48, 60], ['idle', 8, 90, 60],
    ['ride', 0, 30, 60], ['jump', 2, 30, 60], ['sit', 0, 36, 60],
    ['idle', 6, 45, 30], ['glide', 6, 32, 30], ['crouch', 1, 42, 30],
    ['ride', 6, 30, 30], ['sit', 0, 50, 30], ['lie', 0, 40, 30], ['kneel', 0, 50, 30]
  ]) {
    for (let i = 0; i < n; i++) {
      p.root.position.z -= speed / fps;
      if (fps === 30) { p.root.rotation.y += .06; p.u.uSoak.value = .5; }
      p.update(1 / fps, { pose, speed, flat: fps === 30 });
      const depth = measure();
      if (depth > peak) { peak = depth; worst = pose + ' frame ' + i; }
      frames++;
    }
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  // Pivot in place across the angle wrap, reverse, stop, then cut.
  // The free hem follows the pivot even when linear velocity is zero.
  const net = p.limbs.net, state = net.motion;
  const back = ((net.NT - 1) * net.NA + Math.floor(net.NA / 2)) * 3;
  const hem = V();
  let before, reversal, after;
  for (const rate of [0, 4, -4, 0]) {
    for (let i = 0; i < 24; i++) {
      p.root.rotation.y = Math.atan2(Math.sin(p.root.rotation.y + rate / 30), Math.cos(p.root.rotation.y + rate / 30));
      p.update(1 / 30, { pose: 'idle', speed: 0, yawRate: rate });
      // Measure the centre stitch in belt space rather than counting
      // hip rotation as a swing of the hem. After reversing, the heavy
      // edge should keep moving on the old side for at least 100 ms.
      hem.fromArray(net.P, back).applyMatrix4(p.limbs.I.hips);
      if (rate === 4 && i === 23) before = hem.x;
      if (rate === -4 && i === 2) reversal = hem.x;
      if (rate === -4 && i === 23) after = hem.x;
      const depth = measure();
      if (depth > peak) { peak = depth; worst = 'pivot frame ' + i; }
      frames++;
    }
    if (rate ? state.twist * Math.sign(rate) < .10 : Math.abs(state.twist) > .002) throw Error('Coat failed to follow pivot');
  }
  if (!(before < -.01 && reversal < -.005 && after > .01 && Math.abs(hem.x) < .007))
    throw Error('Coat snapped or failed to settle after turning');
  p.root.rotation.y += Math.PI;
  p.update(1 / 30, { pose: 'idle', speed: 0 });
  if (state.twist !== 0 || state.trail !== 0 || state.drift !== 0) throw Error('Hard cut spun the hem');
  frames++;
  if (peak > 2) throw Error(`Juniper ${worst}: leg through coat by ${peak.toFixed(2)} mm`);
  // Scene 4. Check the moving coat against the actual handle frame,
  // including the breath that lifts Juniper's shoulders near the cut.
  let follow, clearance = Infinity;
  const g = { scope: { o: [] }, each(f) { return follow = f; },
    off(f) { if (follow === f) follow = null; }, drop(o) { o.removeFromParent(); } };
  const actor = { p, yaw: p.root.rotation.y }, putDown = carryCase(g, actor);
  const bag = g.scope.o[0], relative = new Matrix4();
  p.glad = .35;
  for (let i = 0; i < 135; i++) {
    if (i === 30) p.play('sigh', { any: true });
    p.update(1 / 30, { pose: 'idle', held: true, ...actor.st });
    follow();
    frames++;
    if (i < 24) continue;
    if (p.digits.poses.L.amount < .99 || bag.parent !== p.J.handL) throw Error('Dropped the case');
    bag.updateWorldMatrix(true, false);
    relative.copy(bag.matrixWorld).invert().multiply(p.g.matrixWorld);
    for (let j = 0; j < net.P.length; j += 3) {
      hem.fromArray(net.P, j).applyMatrix4(relative);
      if (hem.y < -.334 || hem.y > -.074 || Math.abs(hem.z) > .19) continue;
      clearance = Math.min(clearance, hem.x - .069);
    }
  }
  putDown();
  if (bag.parent || follow || actor.st.curlL) throw Error('Case carried over into the next shot');
  if (!(clearance > .002 && clearance < .10)) throw Error('Case clearance ' + clearance);
  return { who: p.who, frames, maxDepthMm: peak, caseGapMm: 1000 * clearance * p.s };
}
