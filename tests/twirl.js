import { Person } from '../src/people.js';
import { riseFromTwirl } from '../src/home.js';
import { V } from '../src/util.js';

// Scene 14. A wrist can stay outside the body yet reverse abruptly as
// its moving knee target passes under the shoulder. Check both arms in
// shoulder space so the body rising doesn't hide a reversal.
export async function testTwirl() {
  const p = new Person('tansy'), results = [];
  for (const fps of [20, 30, 60]) {
    const dt = 1 / fps, previous = {};
    p.root.position.set(0, 0, 0);
    p.setFace('worry');
    p.t = 14; p.ph = 0; p.blinkT = p.sT = 99;
    const pl = { p, pos: p.root.position, yaw: 0, held: true, pose: 'sit', st: { flat: true } };
    let frames = 0, speed = 0, reverse = 0, depth = 0;
    const ankle = V();
    let tick, lowest = Infinity, highest = -Infinity;
    const g = {
      t: 0,
      each(fn) { tick = fn; return fn; },
      off() { tick = null; },
      async wait(seconds) {
        for (let i = 0; i < Math.round(seconds * fps); i++) {
          this.t += dt;
          p.update(dt, { pose: pl.pose, held: pl.held, ...pl.st });
          for (const side of ['L', 'R']) {
            const arm = p.limbs.arm[side], last = previous[side];
            const point = arm.W.clone().sub(arm.a).multiplyScalar(p.s);
            const delta = last ? point.clone().sub(last.point) : V();
            if (last) {
              speed = Math.max(speed, delta.length() * fps);
              if (delta.dot(last.delta) < 0) reverse = Math.max(reverse, Math.min(delta.length(), last.delta.length()));
            }
            previous[side] = { point, delta };
            const height = p.J['foot' + side].getWorldPosition(ankle).y - pl.pos.y;
            lowest = Math.min(lowest, height);
            highest = Math.max(highest, height);
          }
          const contact = p.limbs.clipDepth();
          depth = Math.max(depth, contact['hand in body'], contact['hand in leg']);
          tick?.(dt);
          frames++;
        }
      }
    };
    for (let i = 0; i < fps * 1.5; i++) p.update(dt, { pose: 'sit', held: true, flat: true });
    await g.wait(.1);
    await riseFromTwirl(g, pl);
    await g.wait(.64);
    const result = { fps, frames, speed, maxReversalMm: reverse * 1000, maxDepthMm: depth * 1000, ankleRangeMm: [lowest * 1000, highest * 1000] };
    if (!(speed < 2 && reverse < .015 && depth < .002 && lowest > .05 && highest < .095 && !pl.held && pl.pose === 'idle')) {
      throw Error('Twirl recovery ' + JSON.stringify(result));
    }
    results.push(result);
  }
  return results;
}
