// Drive the actual flight and swimming rigs without a renderer. A straight
// stretch of sea isolates their relative motion from cuts and camera shake.
import { Group, Matrix4, Raycaster, Texture } from 'three';
import { Newt, DRAFT } from '../src/newt.js';
import { Osk, OskBody } from '../src/osk.js';
import { Ferry } from '../src/creatures.js';
import { Physics } from '../src/physics.js';
import { tex } from '../src/gfx.js';
import { V } from '../src/util.js';
import { morrowPass } from '../src/morrowPass.js';
import { ferryClearance } from '../src/ferryContact.js';
import { CollisionReport } from '../src/collisionReport.js';
import { REVIEW_SCENES } from '../src/reviewCatalog.js';

function checkSwim(ferry) {
  const p = V(), ray = new Raycaster(), local = new Matrix4();
  const speed = 6, dt = 1 / 30;
  ferry.blT = 0;
  let sealed = false;
  for (let i = 0; i < 120; i++) {
    ferry.update(dt, { speed });
    if (ferry.uE.value.x === 0 && ferry.beamU.op.value === 0) sealed = true;
    if (i < 60) continue;
    for (const side of [-1, 1]) {
      const hip = ferry.legs[side < 0 ? 2 : 3];
      hip.updateMatrix();
      local.copy(hip.matrix).invert();
      // Sweep the three hind ribs past the upper leg, allowing for
      // their thickness and the extra ripple applied in the shader.
      for (let u = 4; u <= 6; u++) for (let j = 1; j <= 12; j++) {
        ferry.fins.at(u, j / 12, side, p).applyMatrix4(local);
        if (Math.hypot(p.x - side * .55, p.y - .10, p.z - .08) < .77)
          throw Error('Folded fin inside rear leg');
      }
    }
  }
  if (!sealed) throw Error('Blink left a headlamp on');
  // Cast through the undeformed midsection at each attachment point.
  ferry.root.updateMatrixWorld(true);
  for (const side of [-1, 1]) for (let u = 0; u <= 6; u++) {
    const seam = ferry.root.localToWorld(ferry.fins.at(u, 0, side, p));
    const inward = V(-side, 0, 0).transformDirection(ferry.root.matrixWorld);
    ray.set(seam.addScaledVector(inward, -1), inward);
    const hit = ray.intersectObject(ferry.body, false)[0];
    if (!hit || hit.distance >= 1) throw Error('Fin seam detached from flank');
  }
}

// Move the *test fixture* into a known overlap. The live monitor may log
// the problem but must leave both poses and their passengers exactly alone.
function checkReport(g) {
  const { osk, ferry } = g, log = new CollisionReport();
  const rider = V(2, 3, 4), passenger = V(5, 6, 7);
  const fixture = { ...g, contacts: { inspect() {} }, ui: { fadeV: 0 }, pl: { mode: 'fly', pos: rider },
    juni: { pos: passenger }, jRide: true };
  const from = osk.root.position.clone(), target = ferry.root.position.clone();
  osk.root.position.copy(target);
  log.begin('breakfast');
  for (let i = 0; i < 30; i++) log.update(fixture, 1 / 60);
  const [first] = log.records;
  if (log.records.length !== 1 || first.number !== REVIEW_SCENES.findIndex(s => s.id === 'breakfast') + 1 || first.samples !== 30 || !(first.depth > 0) ||
      !first.a.startsWith('Osk') || !first.b.startsWith('Morrow')) throw Error('Missing or repeated collision report');
  if (!osk.root.position.equals(target) || !ferry.root.position.equals(target) ||
      !rider.equals(V(2, 3, 4)) || !passenger.equals(V(5, 6, 7))) throw Error('Collision report moved a rig');
  osk.root.position.x += 40;
  log.update(fixture, .3);
  log.update(fixture, .2);
  osk.root.position.copy(target);
  log.update(fixture, .05);
  if (log.records.length !== 2 || log.records[1].start <= first.end) throw Error('Two separate incidents merged');
  log.clear();
  log.update({ ...fixture, skipping: true }, .04);
  log.update({ ...fixture, reviewSeeking: true }, .04);
  log.finish();
  log.update(fixture, .04);
  if (log.records.length) throw Error('Reported an unplayed frame');
  osk.root.position.copy(from);
}

function run(osk, ferry, fps, skip = false) {
  const F = V(-1, 0, 0), R = V(0, 0, -1), yaw = Math.PI / 2;
  const s = { s: 78, v: 18.5 }, pos = osk.root.position;
  const phys = new Physics(() => -50);
  let calls = 0, replies = 0, impacts = 0;
  const g = {
    osk, ferry, phys, oskBody: new OskBody(phys, osk), oskA: { pos, yaw }, pl: { target: pos },
    t: 0, sky: {}, scene: new Group(), water: { level: 0, lv: () => 0 },
    fx: { splash() {}, add() {}, burst() {}, ring() {} },
    oskV(name) { if (name === 'purr') replies++; },
    audio: { s(name) { if (name === 'pat') impacts++; if (name === 'morrow') calls++; } }
  };
  osk.root.rotation.y = ferry.root.rotation.y = yaw;
  ferry.root.position.set(160 - s.s - 16, -DRAFT, -495);
  const n = g.newt = new Newt(g), pass = morrowPass(g, s, { F, R }, 0);
  n.begin('swim', s.v);
  n.auto = pass;
  const last = V(), lastNose = V(), nose = V(), relative = V();
  let minSide = Infinity, wingGap = Infinity;
  let frames = 0, crossed = false, airborne = 0, held = 0, minGap = Infinity, peak = 0;
  const fail = msg => { throw Error(msg + ' at ' + fps + ' Hz, frame ' + frames); };
  while (s.s < 300 && frames < fps * 20) {
    const dt = (g.slo ?? 1) / fps, prior = s.s;
    g.t += dt;
    n.update(dt);
    s.s += s.v * dt;
    pos.set(160 - s.s, 8 + .45 * Math.sin(g.t), -500);
    osk.update(dt, { pose: 'fly', pitch: .04, bank: Math.sin(g.t) * .25, look: pass.gaze() });
    if (prior < 122 && s.s >= 122) pass.launch();
    if (prior < 224 && s.s >= 224) pass.greet();
    ferry.update(dt, g.ferrySt);
    n.auto?.posed();
    const gap = ferryClearance(g), side = relative.subVectors(ferry.root.position, pos).dot(R);
    minGap = Math.min(minGap, gap);
    if (!(gap > .30)) fail('Flyby lost clearance');
    if (s.s > 122 && s.s < 214 && Math.abs(side) < 1) {
      if (relative.y < 6 || gap < 2) fail('Low crossing over the riders');
      crossed = true;
    }
    osk.nose.getWorldPosition(nose);
    if (frames > fps) {
      peak = Math.max(peak, last.distanceTo(ferry.root.position) / dt, lastNose.distanceTo(nose) / dt);
      if (!(peak < 34)) fail('A rig jumped between poses');
    }
    last.copy(ferry.root.position);
    lastNose.copy(nose);
    if (s.s > 224 && n.air) {
      minSide = Math.min(minSide, side);
      if (side < 8.95 || Math.cos(n.yaw - yaw) < .98) fail('Morrow turned in toward Osk');
      if (g.slo != null) fail('Unexpected slow motion in parallel flight');
      if (calls) {
        airborne += dt;
        if (n.open) {
          // Project both animated wing edges onto the common lateral axis.
          // Check even when the two heads are at slightly different heights.
          let sail = 0, fin = 0;
          osk.root.updateMatrixWorld(true);
          for (const leaf of osk.sails) {
            for (const u of [-.75, 0, .75]) sail = Math.max(sail, osk.sailPoint(leaf, u, 1, relative).sub(pos).dot(R));
          }
          for (const { h } of ferry.fins.S) {
            const edge = h.attributes.position;
            for (let i = 0; i < edge.count; i++) {
              relative.fromBufferAttribute(edge, i).applyMatrix4(ferry.root.matrixWorld).sub(ferry.root.position);
              fin = Math.max(fin, -relative.dot(R));
            }
          }
          wingGap = Math.min(wingGap, side - sail - fin);
          relative.subVectors(ferry.root.position, pos);
        }
        if (side <= 9.1 && n.open && Math.abs(relative.y) < 3 && Math.abs(relative.dot(F)) < 3) held += dt;
        if (skip) break;
      }
    }
    frames++;
  }
  if (!crossed || impacts || calls !== 1 || replies !== (skip ? 0 : 1) || !airborne) fail('Missing or repeated greeting');
  if (!skip && (!Number.isFinite(wingGap) || wingGap < .2)) fail('Insufficient wing clearance');
  if (!skip && (held < 1 || held > 1.55 || g.slo != null || s.s < 300)) fail('Greeting timing');
  pass.finish();
  if (g.slo != null || n.auto || pass.gaze() || n.st.greeting) fail('Stale choreography after exit');
  if (skip) checkReport(g);
  return { fps, skip, frames, minGap, minSide, wingGap, held, peak };
}

export function testFlyby() {
  // The standalone test page has no texture loader.
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const osk = new Osk(), ferry = new Ferry();
    const results = [...[20, 30, 60].map(fps => run(osk, ferry, fps)), run(osk, ferry, 20, true)];
    checkSwim(ferry);
    return results;
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
