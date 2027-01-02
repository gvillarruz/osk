import { Quaternion } from 'three';
import { HairTurn } from '../src/hair.js';
import { V } from '../src/util.js';

export function testTurns() {
  const rest = V(0, 0, 1), results = [];
  for (const fps of [20, 30, 60, 120]) {
    const lag = new HairTurn(), amount = V(), yaw = V(0, 1, 0), q = new Quaternion();
    let frames = 0;
    const step = a => {
      frames++;
      lag.step(amount, q.setFromAxisAngle(yaw, a), 1 / fps);
      if (!Number.isFinite(amount.length()) || amount.length() > .180001) throw Error('Unbounded turn');
    };
    step(3);
    if (amount.length()) throw Error('Impulse on first frame');
    for (let i = 1; i <= fps / 2; i++) step(3 + 2 * i / fps);
    const peak = amount.y;
    if (Math.abs(peak + .98 / 11 * (1 - Math.exp(-5.5))) > .0001 ||
        rest.clone().crossVectors(amount, rest).x >= 0) throw Error('Wrong direction or timing at ' + fps);
    for (let i = 0; i < fps; i++) step(4);
    if (amount.length() > .000002) throw Error('Did not settle');
    step(4 - 2 / fps);
    if (amount.y <= 0) throw Error('Reversed turn');
    step(-.2);
    if (amount.length()) throw Error('Impulse on hard cut');
    q.set(-q.x, -q.y, -q.z, -q.w);
    lag.step(amount, q, 1 / fps);
    if (amount.length() > 1e-6) throw Error('Equivalent quaternion caused movement');
    results.push({ fps, frames: frames + 1, peak });
  }
  return results;
}
