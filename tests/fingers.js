import { Person } from '../src/people.js';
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
    let frames = 0, minWidth = 1, minGap = Infinity, maxAsymmetry = 0;
    for (let frame = 0; frame <= 32; frame++) {
      const amount = frame / 32, pads = [];
      for (const side of ['L', 'R']) curlHand(p, side, amount, 1);
      for (const [i, { start, sides, tip }] of poses.R.spans.entries()) {
        const left = probe.fromBufferAttribute(position, poses.L.spans[i].tip).sub(p.limbs.bind.handL);
        left.x *= -1;
        const right = joint.fromBufferAttribute(position, tip).sub(p.limbs.bind.handR);
        maxAsymmetry = Math.max(maxAsymmetry, left.distanceTo(right) / scale);
        // Exclude the rounded cap and the roots that intentionally join the palm.
        const rings = (tip - start) / sides;
        for (let row = Math.floor(rings / 2); row < rings - 2; row++) {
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
    const result = { who, frames, minWidth, minPadGapMm: minGap * 1000, maxAsymmetryMm: maxAsymmetry * 1000 };
    if (!(minWidth > .86 && minGap > 0 && maxAsymmetry < .00001)) throw Error('Finger deformation ' + JSON.stringify(result));
    results.push(result);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return results;
}
