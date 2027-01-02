import { Line3, Quaternion } from 'three';
import { Person, brolly, furled, handLantern } from '../src/people.js';
import { V } from '../src/util.js';

// Play the wardrobe scene against the mill's raised boards. Check the
// rolled rim and the narrow slot at the corner using the actual vertices.
async function testButton(fps) {
  const { Sprout } = await import('../src/creatures.js');
  const { peep } = await import('../src/peep.js');
  const s = new Sprout(), dt = 1 / fps, floor = 12.67, pt = V(), prev = V();
  let button, tick, frames = 0, floating = 0, clearance = Infinity, speed = 0;
  s.root.scale.setScalar(1.3); // tallest sprout, longest drop if a hop snaps
  const g = {
    t: 0, gfx: { cam: { aspect: 1.78 } }, cam: { shot: {} }, audio: { s() {} },
    phys: { floor: () => ({ y: floor }) }, later() {}, shot() {},
    add(o) { return button = o; }, drop() {}, each(f) { return tick = f; }, off() { tick = null; },
    wait(seconds) { this.until(() => (seconds -= dt) <= 0); },
    until(done) {
      for (;;) {
        if (++frames > 10 * fps) throw Error('Sprout stuck at wardrobe');
        this.t += dt;
        tick(dt);
        const end = done();
        s.update(dt, () => floor);
        if (button.visible) {
          button.updateMatrixWorld();
          const p = button.geometry.attributes.position;
          let bottom = Infinity;
          for (let j = 0; j < p.count; j++) {
            pt.fromBufferAttribute(p, j).applyMatrix4(button.matrixWorld);
            bottom = Math.min(bottom, pt.y);
            if (pt.x < -5 && pt.z > -2.325) clearance = Math.min(clearance, -5.82 - pt.x, pt.x + 5.89);
          }
          floating = Math.max(floating, floor - bottom, this.t < 1.85 ? bottom - floor : 0);
          if (frames > 1) speed = Math.max(speed, button.position.distanceTo(prev) / dt);
          prev.copy(button.position);
        }
        if (end) return;
      }
    }
  };
  await peep(g, s, 12.6);
  const result = { scene: 15, fps, frames, floating, clearance, speed };
  if (tick || button.visible || !(floating < .002 && clearance > .01 && clearance < .035 && speed < 6)) {
    throw Error('Wardrobe button ' + JSON.stringify(result));
  }
  return result;
}

// The folded umbrella moves independently of both hands during pickup.
// Include the turn toward Juniper as the supporting hand comes in.
async function testPickup() {
  const { umbrellaPickup } = await import('../src/chapters.js');
  const { Actor } = await import('../src/player.js');
  const p = new Person('tansy'), pl = new Actor({}, p), um = furled(null, .92);
  const pickup = umbrellaPickup(pl, um, 0), { stand } = pickup;
  pl.put(stand.x, 0, stand.z, -Math.PI);
  const dt = 1 / 20, frames = 80, pt = V();
  p.t = 1; p.ph = 0; p.inScene = true;
  pickup.take();
  let gap = 0, stretch = 0, clearance = Infinity;
  for (let i = 0; i < frames; i++) {
    if (i > 11) pickup.lift(dt);
    if (i >= 34) pl.turn(1.915, 7.5, 8, dt);
    if (i === 36) pickup.support();
    p.root.rotation.y = pl.yaw;
    p.update(dt, { pose: 'idle', yawRate: pl.yv || 0, held: true });
    stretch = Math.max(stretch, p.hands.R.gap, p.hands.L?.gap ?? 0);
    if (i >= 11) gap = Math.max(gap, p.palm('R').distanceTo(um.localToWorld(pt.set(0, .75, 0))));
    if (i >= 50) gap = Math.max(gap, p.palm('L').distanceTo(um.localToWorld(pt.set(0, .445, -.046))));
    for (let j = 0; j < 10; j++) {
      um.localToWorld(pt.set(0, j * .08, 0));
      if (pt.y < .56) clearance = Math.min(clearance, Math.hypot(pt.x - 2.75, pt.z - 4.05) - .20 - Math.min(.06, .01 + j * .01));
    }
  }
  if (!(stretch < .001 && gap < .002 && clearance > 0))
    throw Error('Umbrella pickup ' + JSON.stringify({ stretch, gap, clearance }));
  return { who: 'tansy', pose: 'pickup', frames, maxGripGapMm: gap * 1000, minClearanceMm: clearance * 1000 };
}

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
  results.push(await testPickup());
  for (const fps of [20, 30, 60]) results.push(await testButton(fps));
  return results;
}
