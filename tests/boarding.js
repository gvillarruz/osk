// Run the real cockpit and arm rigs on a moving ferry, without a renderer.
import { Group, Texture } from 'three';
import { Newt } from '../src/newt.js';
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
  return { fps, skip, frames, peak, reach, passenger, impact };
}

export async function testBoarding() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const ferry = new Ferry(), p = new Person('tansy'), rider = new Person('juniper'), results = [];
    for (const fps of [20, 30, 60]) results.push(await run(ferry, p, rider, fps));
    results.push(await run(ferry, p, rider, 20, true));
    return results;
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
