import { Texture, Triangle } from 'three';
import { Osk } from '../src/osk.js';
import { Person } from '../src/people.js';
import { Player } from '../src/player.js';
import { tex } from '../src/gfx.js';
import { V, damp } from '../src/util.js';

function brace(osk, fps) {
  const dt = 1 / fps, at = V(), origin = V(), st = { pose: 'low', speed: 0 };
  let frames = 0, maxSweep = 0;
  for (let i = -3 * fps; i < 2 * fps; i++) {
    if (i === 0 || i === fps) osk.play('flinch', { k: .27, d: .8, braced: true });
    osk.update(dt, st);
    frames++;
    osk.J.t4.getWorldPosition(at);
    if (i === 0) origin.copy(at);
    if (i > 0) maxSweep = Math.max(maxSweep, Math.hypot(at.x - origin.x, at.z - origin.z));
  }
  if (!(maxSweep < .075)) throw Error('Tail pulled the thorn out of reach by ' + maxSweep);
  return { fps, frames, maxSweep };
}

// Check inside the fabric cells too. Two rows of vertices can clear a
// forearm while the band connecting them cuts straight through it.
function capeProbe({ P, NA, NT, ex }) {
  const tri = new Triangle(), sample = V(), nearest = V();
  let gap = Infinity;
  return () => {
    for (const arm of [ex.R, ex.L]) for (let i = 0; i <= 8; i++) {
      if (i < 5) sample.lerpVectors(arm.E, arm.W, i / 4);
      else sample.lerpVectors(arm.W, arm.K, (i - 4) / 4);
      const radius = i === 0 ? .043 : i < 4 ? .032 - i * .002 : .022;
      for (let r = 4; r < NT - 1; r++) for (let c = 0; c < NA; c++) {
        const j = (r * NA + c) * 3, k = (r * NA + (c + 1) % NA) * 3;
        tri.a.fromArray(P, j);
        tri.b.fromArray(P, j + NA * 3);
        tri.c.fromArray(P, k);
        tri.closestPointToPoint(sample, nearest);
        gap = Math.min(gap, sample.distanceTo(nearest) - radius);
        tri.a.fromArray(P, k + NA * 3);
        tri.closestPointToPoint(sample, nearest);
        gap = Math.min(gap, sample.distanceTo(nearest) - radius);
      }
    }
    return gap;
  };
}

function release(osk, who, fps) {
  const rear = who === 'juniper', seat = rear ? osk.seat2 : osk.seat;
  const p = new Person(who), player = { g: { osk, t: 0, tok: 1 }, mode: 'fly', fly: { speed: 16 } };
  const actor = Object.assign(rear ? {} : player, { p, pos: p.root.position, yaw: 0, st: { spread: 0, bank: .12 } });
  const dt = 1 / fps, last = V();
  const probe = !rear && capeProbe(p.limbs.net);
  let capeGap;
  let frames = 0, travel = 0, maxSpeed = 0;
  for (let i = -fps; i < 4 * fps; i++) {
    player.g.t = i * dt;
    actor.st.spread = damp(actor.st.spread, i >= 0 && i < 2 * fps ? 1 : 0, 2.7, dt);
    seat.getWorldPosition(actor.pos);
    actor.pos.y -= rear ? .62 : .52;
    Player.prototype.ridePose.call(player, actor, dt);
    if (probe) capeGap = probe();
    const palm = p.palm('R');
    if (i >= 0) maxSpeed = Math.max(maxSpeed, palm.distanceTo(last) * fps);
    travel = Math.max(travel, palm.distanceTo(actor.rider.R.p));
    last.copy(palm);
    frames++;
  }
  const gap = last.distanceTo(actor.rider.R.p);
  if (!(maxSpeed < 4 && travel > .24 && gap < .05))
    throw Error(who + ' release ' + JSON.stringify({ fps, travel, maxSpeed, gap }));
  if (probe) {
    // The over-the-side reach takes one hand off the leaf. Keep the
    // other elbow clear even at the deepest point of the lean.
    actor.st.over = { hx: .24, sx: .38, off: .014, sz: -.34, nx: -.57, hz: -.08 };
    actor.st.bank = -.06;
    p.reach('R', () => seat.localToWorld(V(.95, -.50, -.30)), {
      rate: 2.2, n: V(0, 1, 0), f: V(1, -.55, -.30),
    });
    for (let i = 0; i < 2 * fps; i++) {
      player.g.t += dt;
      seat.getWorldPosition(actor.pos);
      actor.pos.y -= .52;
      Player.prototype.ridePose.call(player, actor, dt);
      capeGap = probe();
      frames++;
    }
    if (!(capeGap > 0)) throw Error('Rider clipped the cape ' + JSON.stringify({ fps, capeGap }));
  }
  return { who, frames, fps, maxSpeed, travel, gap, capeGap };
}

export function testRiders() {
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const osk = new Osk();
    const result = [brace(osk, 20), brace(osk, 60)];
    // Isolate hand movement from the flight path and wing beat.
    for (let i = 0; i < 90; i++) osk.update(1 / 30, { pose: 'fly', pitch: 0, bank: .12, flap: .1 });
    osk.root.updateMatrixWorld(true);
    for (const who of ['tansy', 'juniper']) for (const fps of [24, 60]) result.push(release(osk, who, fps));
    return result;
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
