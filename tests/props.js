import { Line3, Quaternion } from 'three';
import { Person, brolly, handLantern } from '../src/people.js';
import { V } from '../src/util.js';

// Test the anchors in world space while the arms, props and player root
// move independently. The canopy also changes scale as it opens.
export async function testProps() {
  const results = [];
  for (const who of ['tansy', 'juniper']) {
    const p = new Person(who), hand = p.J.handR;
    const lantern = handLantern(), umbrella = brolly(null);
    hand.add(lantern, umbrella);
    p.blinkT = p.sT = 100;
    p.t = 1; p.ph = 0;
    const q = p.o.HR / .13 * 1.04;
    for (const fps of [20, 30, 60]) {
      let frames = 0, gap = 0, depth = 0, minUp = 1, maxSpin = 0, clearance = Infinity;
      const dt = 1 / fps;
      for (const prop of [lantern, umbrella]) {
        const light = prop === lantern, prev = new Quaternion(), rotation = new Quaternion();
        lantern.visible = light;
        umbrella.visible = !light;
        const pose = light ? 'lantern' : 'glide';
        for (let i = 0; i < fps * 2; i++) {
          const t = i * dt, open = Math.min(1, .05 + 4.5 * t);
          umbrella.scale.set(open, 1.25 - open * .25, open);
          p.root.rotation.y = .8 * Math.sin(t * 2);
          p.root.position.set(.4 * Math.sin(t * 2), .12 * Math.cos(t * 3), -t * 2);
          p.update(dt, { pose, speed: 2, wind: 4 });
          const grip = hand.localToWorld(V(-.022 * q, -.044 * q, 0));
          const anchor = prop.localToWorld(V(0, light ? .19 : -.975, 0));
          gap = Math.max(gap, grip.distanceTo(anchor));
          minUp = Math.min(minUp, V(0, 1, 0).transformDirection(prop.matrixWorld).y);
          prop.getWorldQuaternion(rotation);
          if (light && i) maxSpin = Math.max(maxSpin, prev.angleTo(rotation) * fps);
          prev.copy(rotation);
          const head = p.headM.getWorldPosition(V()), centre = prop.localToWorld(V());
          const distance = light ? centre.distanceTo(head) - .113
            : new Line3(centre, anchor).closestPointToPoint(head, true, V()).distanceTo(head) - .009;
          clearance = Math.min(clearance, distance - p.o.HR * p.s * 1.11);
          const d = p.limbs.clipDepth();
          depth = Math.max(depth, d['hand in body'], d['hand in leg']);
          frames++;
        }
        if (!(p.digits.poses.R.amount > .98)) throw Error(who + ' missed grip');
      }
      lantern.visible = umbrella.visible = false;
      p.root.rotation.y = 0;
      for (const side of [-1, 1]) {
        p.look = p.root.position.clone().add(V(side, 1.7, -2));
        for (let i = 0; i < fps; i++) { p.update(dt, { pose: 'idle' }); frames++; }
        if (!(p.gy * side < 0 && p.u.uGz.value.x * side > 0)) throw Error(who + ' averted gaze');
      }
      if (!(p.digits.poses.R.amount < .01 && gap < .0001 && depth < .002 && minUp > .94 && clearance > 0 && maxSpin < 6)) {
        throw Error('Prop contact failure ' + JSON.stringify({ who, fps, gap, depth, minUp, clearance, maxSpin }));
      }
      results.push({ who, fps, frames, maxGripGapMm: gap * 1000, maxDepthMm: depth * 1000, minUp, minClearanceMm: clearance * 1000, maxSpin });
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  return results;
}
