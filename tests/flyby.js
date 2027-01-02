// Drive the actual flight and swimming rigs without a renderer. A straight
// stretch of sea isolates their relative motion from cuts and camera shake.
import { Group, Matrix4, Texture } from 'three';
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
  const last = V(), lastNose = V(), nose = V(), relative = V(), toFace = new Matrix4();
  const mesh = ferry.faceM.geometry.attributes.position;
  const snout = osk.nose.children[0].geometry.attributes.position, point = V();
  let front = Infinity, minAir = Infinity;
  for (let i = 0; i < mesh.count; i++) front = Math.min(front, mesh.getZ(i));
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
    if (s.s > 224 && g.slo != null && g.slo < .95) {
      // Prove a separating plane between the sculpted meshes. The nearest
      // point to the tip alone would miss a scrape along a cheek.
      toFace.copy(ferry.faceM.matrixWorld).invert().multiply(osk.nose.matrixWorld);
      let nearest = -Infinity;
      for (let j = 0; j < snout.count; j++) {
        point.fromBufferAttribute(snout, j).applyMatrix4(toFace);
        nearest = Math.max(nearest, point.z);
      }
      const air = (front - nearest) * ferry.faceM.getWorldScale(point).z;
      minAir = Math.min(minAir, air);
      if (!(air > .30)) fail('Nose gap closed');
      if (calls) {
        airborne += dt;
        if (air < .46) held += dt;
        if (skip) break;
      }
    }
    frames++;
  }
  if (!crossed || impacts || calls !== 1 || replies !== (skip ? 0 : 1) || !airborne) fail('Missing or repeated greeting');
  if (!skip && (held < .70 || held > .85 || g.slo != null || s.s < 300)) fail('Greeting timing');
  pass.finish();
  if (g.slo != null || n.auto || pass.gaze()) fail('Stale choreography after exit');
  if (skip) checkReport(g);
  return { fps, skip, frames, minGap, minAir, held, peak };
}

export function testFlyby() {
  // The standalone test page has no texture loader.
  const { gMoss, glow } = tex;
  tex.gMoss ??= { mean: V(.2, .2, .2) };
  tex.glow ??= new Texture();
  try {
    const osk = new Osk(), ferry = new Ferry();
    return [...[20, 30, 60].map(fps => run(osk, ferry, fps)), run(osk, ferry, 20, true)];
  } finally {
    tex.gMoss = gMoss;
    tex.glow = glow;
  }
}
