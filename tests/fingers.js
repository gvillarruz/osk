import { Person, brolly } from '../src/people.js';
import { curlHand } from '../src/grasp.js';
import { V } from '../src/util.js';

// Measure the moving mesh, including intermediate angles. A correct open
// hand and fist can still pinch flat or twist halfway between them.
export async function testFingers() {
  const results = [];
  for (const who of ['tansy', 'juniper', 'gran']) {
    const p = new Person(who), { geometry, poses } = p.digits;
    const { position, normal } = geometry.attributes;
    const scale = p.o.HR / .13 * 1.04, probe = V(), joint = V();
    let frames = 0, minWidth = 1, minGap = Infinity, maxAsymmetry = 0, minShaft = Infinity;
    for (let frame = 0; frame <= 32; frame++) {
      const amount = frame / 32, pads = [], previous = [];
      for (const side of ['L', 'R']) curlHand(p, side, amount, 1);
      for (const [i, { start, sides, tip }] of poses.R.spans.entries()) {
        const left = probe.fromBufferAttribute(position, poses.L.spans[i].tip).sub(p.limbs.bind.handL);
        left.x *= -1;
        const right = joint.fromBufferAttribute(position, tip).sub(p.limbs.bind.handR);
        maxAsymmetry = Math.max(maxAsymmetry, left.distanceTo(right) / scale);
        // Exclude the rounded cap and the roots that intentionally join the palm.
        const rings = (tip - start) / sides, shaft = [];
        for (let row = 4; row < rings - 2; row++) {
          const from = start + row * sides;
          joint.set(0, 0, 0);
          for (let j = from; j < from + sides; j++) joint.add(probe.fromBufferAttribute(position, j));
          joint.divideScalar(sides);
          let min = Infinity, max = 0;
          for (let j = from; j < from + sides; j++) {
            const d = joint.distanceTo(probe.fromBufferAttribute(position, j));
            min = Math.min(min, d);
            max = Math.max(max, d);
          }
          minWidth = Math.min(minWidth, min / max);
          for (const other of previous) {
            const gap = joint.distanceTo(other.center) - max - other.radius;
            minShaft = Math.min(minShaft, gap / scale);
          }
          shaft.push({ center: joint.clone(), radius: max });
          // The last full-width ring is the centre of the fingertip pad.
          // Compare every pair, including the thumb as it crosses the index.
          if (row === rings - 3) {
            for (const pad of pads) {
              const gap = joint.distanceTo(pad.center) - max - pad.radius;
              minGap = Math.min(minGap, gap / scale);
            }
            pads.push({ center: joint.clone(), radius: max });
          }
        }
        previous.push(...shaft);
        // In the full grip, each finger should wrap a nominal 6 mm radius
        // handle. Check the entire pad in wrist space including its cap.
        if (frame === 32 && i < 4) {
          let radius = Infinity;
          for (let j = start; j <= tip; j++) {
            probe.fromBufferAttribute(position, j).sub(p.limbs.bind.handR).divideScalar(scale);
            radius = Math.min(radius, Math.hypot(probe.x + .022, probe.y + .044));
          }
          if (!(radius > .005 && radius < .0076)) throw Error(who + ' finger ' + i + ' grip radius ' + radius);
        }
        if (!(probe.fromBufferAttribute(normal, tip).length() > .99)) throw Error(who + ' lost fingertip normal');
      }
      frames++;
    }
    // A free pointing hand extends only the index, then releases completely.
    for (const pose of ['point', 'idle']) {
      for (let i = 0; i < 18; i++) { p.update(1 / 30, { pose }); frames++; }
      const [index, middle] = poses.R.spans;
      const lead = (position.getY(middle.tip) - position.getY(index.tip)) / scale;
      if (pose === 'point' ? !(lead > .02) : !(lead < 0)) throw Error(who + ' failed ' + pose);
    }
    const span = () => position.getZ(poses.R.spans[3].tip) - position.getZ(poses.R.spans[0].tip);
    const relaxed = span();
    for (let i = 0; i < 18; i++) { p.update(1 / 30, { pose: 'wave' }); frames++; }
    if (!(span() > 1.12 * relaxed)) throw Error(who + ' wave did not spread');
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < 36; i++) {
      p.update(1 / 30, { pose: 'idle', speed: 2.5 });
      frames++;
      const delta = poses.L.amount - poses.R.amount;
      low = Math.min(low, delta);
      high = Math.max(high, delta);
    }
    if (!(low < -.035 && high > .035)) throw Error(who + ' walk did not alternate ' + [low, high]);
    if (who === 'juniper') {
      const umbrella = brolly();
      p.J.handR.add(umbrella);
      // Cross the t=10 hand-to-cheek flourish while her free hand waves.
      p.t = 8.2;
      const over = { aR: 2.75, aRz: .54, fR: .15 };
      let width = 0, peak = 0, drift = 0;
      for (let i = 0; i < 80; i++) {
        p.update(1 / 30, { pose: i < 30 ? 'idle' : 'wave', over, held: true });
        if (i === 29) joint.copy(p.palm('R'));
        if (i >= 45) {
          width = Math.max(width, poses.L.fan);
          peak = Math.max(peak, p.palm('L').y - p.J.shL.getWorldPosition(probe).y);
          drift = Math.max(drift, joint.distanceTo(p.palm('R')));
        }
        frames++;
      }
      umbrella.removeFromParent();
      if (!(width > .65 && peak > .18 && drift < .10 && poses.R.amount > .96))
        throw Error('Juniper lost the umbrella wave ' + JSON.stringify({ width, peak, drift, grip: poses.R.amount }));
    }
    const result = { who, frames, minWidth, minPadGapMm: minGap * 1000, minShaftMm: minShaft * 1000, maxAsymmetryMm: maxAsymmetry * 1000 };
    if (!(minWidth > .86 && minGap > 0 && minShaft > 0 && maxAsymmetry < .00001)) throw Error('Finger deformation ' + JSON.stringify(result));
    results.push(result);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return results;
}
