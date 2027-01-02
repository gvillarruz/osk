// Run the real cockpit and arm rigs on a moving ferry, without a renderer.
import { Group, Texture } from 'three';
import { DRAFT, Newt } from '../src/newt.js';
import { berthDistance } from '../src/farewell.js';
import { Ferry } from '../src/creatures.js';
import { Person, handLantern } from '../src/people.js';
import { Player } from '../src/player.js';
import { Physics } from '../src/physics.js';
import { hangLantern, swingLantern, leapFromFerry } from '../src/boarding.js';
import { passengerGrip } from '../src/cabin.js';
import { tex } from '../src/gfx.js';
import { V } from '../src/util.js';

async function run(ferry, p, rider, fps, skip = false) {
  const root = ferry.root, hl = handLantern(), lamp = hl.clone(), dt = 1 / fps;
  const pl = { p, pos: p.root.position, st: {} };
  const g = {
    ferry, hl, pl, cut: true, t: 0, scene: new Group(), phys: new Physics(() => -5),
    scope: { o: [] }, audio: { s() {} },
    each(fn) { return this.step = fn; }, off() { this.step = null; },
    async wait(duration) {
      if (!skip) for (let t = 0; t < duration; t += dt) frame();
    }
  };
  const nw = g.newt = new Newt(g);
  p.clearReach();
  p.J.handR.add(hl);
  nw.yaw = 1.1;
  root.rotation.set(.04, nw.yaw, -.02, 'YXZ');
  root.position.set(60, 1, -10);
  for (let i = 0; i < fps; i++) nw.seat(dt);
  const scale = hl.getWorldScale(V()).y;
  const last = root.worldToLocal(p.palm('R'));
  let frames = 0, peak = 0, reach = 0, passenger = 0;
  let sweep = 0, grip = 0, clip = 0, look = 0;
  function frame() {
    frames++;
    g.t += dt;
    root.position.y = 1 + .1 * Math.sin(g.t);
    root.rotation.z = .07 * Math.sin(g.t);
    nw.seat(dt);
    g.step?.(dt);
    const palm = root.worldToLocal(p.palm('R'));
    peak = Math.max(peak, palm.distanceTo(last) * root.scale.y);
    last.copy(palm);
    reach = Math.max(reach, p.hands.R?.gap || 0);
    const light = hl.visible ? hl : lamp;
    if (Math.abs(light.getWorldScale(V()).y - scale) > .0001) throw Error('Lamp resized on transfer');
    if (hl.visible && hl.localToWorld(V(0, .19, 0)).distanceTo(p.palm('R')) > .014) throw Error('Hand lost bail');
    if (!hl.visible && lamp.getWorldPosition(V()).distanceTo(p.palm('R')) < .127) throw Error('Hand in glass');
  }
  await hangLantern(g, lamp);
  if (hl.visible || !lamp.visible || nw.free || g.step || ferry.hookStem.scale.y !== 1) throw Error('Incomplete transfer');
  swingLantern(ferry, lamp, .18, -.24);
  if (lamp.localToWorld(V(0, .19, 0)).distanceTo(root.localToWorld(ferry.hook.clone())) > .0001) throw Error('Bail detached');
  if (!skip) {
    nw.two = { p: rider, pos: rider.root.position };
    for (let i = 0; i < fps * 2; i++) {
      frame();
      if (i < fps) continue;
      for (const [key, side] of [['L', -1], ['R', 1]]) {
        const rail = root.localToWorld(passengerGrip(side));
        passenger = Math.max(passenger, rail.distanceTo(rider.palm(key)));
      }
    }
    if (passenger > .005 || reach > .008 || peak * fps > 1.6) throw Error(JSON.stringify({ fps, passenger, reach, peak }));
    // Look over both shoulders, then rise over a wave and bank into the landing.
    // Measure hand velocity in the boat's frame, independent of its own flight.
    const prior = { L: root.worldToLocal(p.palm('L')), R: root.worldToLocal(p.palm('R')) };
    for (let i = 0; i < fps * 4; i++) {
      const t = i * dt, phase = (t - 2) * Math.PI / 1.5;
      g.t += dt;
      nw.lookBack = t < .8 ? 1 : t < 1 ? 0 : t < 1.9 ? -1 : 0;
      nw.air = t > 2 && t < 3.5;
      nw.y = nw.air ? 3.6 * Math.sin(phase) : 0;
      nw.vy = nw.air ? 7.54 * Math.cos(phase) : 0;
      nw.yr = nw.air ? .45 * Math.sin(phase * 2) : 0;
      root.rotation.z = .1 * Math.sin(t * 3);
      root.position.y = 1 + nw.y;
      nw.seat(dt);
      for (const k of ['L', 'R']) {
        const at = root.worldToLocal(p.palm(k));
        sweep = Math.max(sweep, at.distanceTo(prior[k]) * root.scale.y * fps);
        prior[k].copy(at);
        grip = Math.max(grip, p.hands[k].gap || 0);
      }
      clip = Math.max(clip, ...Object.values(p.limbs.clipDepth()), ...Object.values(rider.limbs.clipDepth()));
      look = Math.max(look, Math.abs(p.cur.ny));
      frames++;
    }
    if (!(sweep < .65 && grip < .008 && clip < .003 && look > .85)) {
      throw Error(JSON.stringify({ fps, sweep, grip, clip, look }));
    }
  }
  lamp.removeFromParent();
  hl.removeFromParent();
  let impact = 0;
  if (!skip) {
    const actor = g.pl = new Player(g, p);
    actor.yaw = nw.yaw;
    g.dtNow = dt;
    p.letGo();
    const land = actor.pos.clone().add(V(-3.5, -.7, 1.2));
    const leap = leapFromFerry(g, land);
    while (actor.arc) {
      const y = actor.pos.y, start = actor.arc.t === 0;
      actor.arcing(dt);
      frames++;
      if (start || !actor.arc) impact = Math.max(impact, Math.abs(y - actor.pos.y));
    }
    await leap;
    if (impact > .06 || actor.pos.distanceTo(land) > 1e-5) throw Error('Abrupt ferry dismount');
  }
  return { fps, skip, frames, peak, reach, passenger, impact, sweep, grip, clip, look };
}

// Sweep the real head from the level approach through the embrace.
function checkBerth(ferry) {
  const point = V(), pos = ferry.faceM.geometry.attributes.position;
  let clearance = Infinity;
  ferry.head.rotation.set(-.03, 0, .02);
  for (let i = 0; i <= 130; ++i) {
    const pitch = i * .002;
    // Lowest point in the bob, maximum bow-down roll. In the local
    // shore frame the shelf ends at z=.525, .386 m above the water.
    ferry.root.rotation.set(pitch - .006, 0, .012);
    ferry.root.position.set(0, -DRAFT - .035 * (1 - Math.min(1, pitch * 5) * .7), berthDistance(pitch));
    ferry.faceM.updateWorldMatrix(true, false);
    for (let j = 0; j < pos.count; ++j) {
      point.fromBufferAttribute(pos, j).applyMatrix4(ferry.faceM.matrixWorld);
      clearance = Math.min(clearance, Math.max(point.z - .525, point.y - .386));
    }
  }
  if (!(clearance > .01)) throw Error('Morrow struck the landing shelf: ' + clearance);
  return { frames: 131, clearance };
}

export async function testBoarding() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const ferry = new Ferry(), p = new Person('tansy'), rider = new Person('juniper'), results = [];
    for (const fps of [20, 30, 60]) results.push(await run(ferry, p, rider, fps));
    results.push(await run(ferry, p, rider, 20, true));
    results.push(checkBerth(ferry));
    return results;
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
