import { Contacts } from '../src/contacts.js';
// Run on the game page with await (await import('./tests/embrace.js')).testEmbrace()
import { Matrix4 } from 'three';
import { Person } from '../src/people.js';
import { Actor } from '../src/player.js';
import { rescueHug, familyHug } from '../src/embrace.js';
import { U } from '../src/gfx.js';
import { swing, lie } from '../src/field.js';
import { V } from '../src/util.js';

// Sample the animated fingers against the other actor's body, in that
// actor's scaled model space. World-space distances below are in metres.
function handProbe(p, side) {
  const { position, skinIndex, skinWeight } = p.g.children.find(m => m.material === p.mSkin).geometry.attributes;
  const name = 'hand' + side, indices = [], matrix = new Matrix4(), pt = V(), delta = V();
  for (let i = 0; i < position.count; i++) {
    if (skinWeight.getX(i) > .999 && p.skel.bones[skinIndex.getX(i)].name === name) indices.push(i);
  }
  if (!indices.length) throw Error('Missing hand geometry');
  return other => {
    matrix.copy(other.g.matrixWorld).invert().multiply(p.J[name].matrixWorld);
    let peak = 0;
    for (const i of indices) {
      pt.fromBufferAttribute(position, i).sub(p.limbs.bind[name]).applyMatrix4(matrix);
      peak = Math.max(peak, other.limbs.out(pt, 0, delta));
    }
    return peak * other.s;
  };
}

export async function testEmbrace() {
  const report = [], updates = new Set(), waits = new Set(), dt = 1 / 30;
  const g = {
    cut: true, autumn: true, fx: { add() {} },
    each(f) { updates.add(f); return f; }, off(f) { updates.delete(f); },
    until(fn) { return new Promise(resolve => waits.add({ fn, resolve })); },
    wait(t) { return this.until(h => (t -= h) <= 0); }
  };
  const actor = who => {
    const p = new Person(who), a = new Actor(g, p);
    a.probes = { L: handProbe(p, 'L'), R: handProbe(p, 'R') };
    return a;
  };
  const pl = g.pl = actor('tansy'), juni = g.juni = actor('juniper'), gran = g.gran = actor('gran');
  for (const name of ['rescue', 'family', 'swing']) {
    const family = name === 'family', lift = name === 'swing';
    const actors = family ? [pl, juni, gran] : [pl, juni];
    pl.put(family ? .35 : 0, 0, family ? .55 : lift ? .85 : .50, family ? .70 : 0);
    juni.put(family ? -.50 : 0, 0, family ? .56 : 0, family ? -.35 : Math.PI);
    gran.put(0, 0, 0, Math.PI);
    const contacts = new Contacts(actors.map(a => a.p));
    juni.p.glad = lift ? 1 : .35;
    for (const a of actors) {
      const p = a.p;
      p.t = 1; p.ph = 0; p.sT = 100; p.blinkT = 100;
      a.pose = a === gran ? 'wave' : a === juni && name === 'rescue' ? 'kneel' : 'idle';
      for (let i = 0; i < 36; i++) p.update(dt, { pose: a.pose, held: true });
    }
    let done = false, frames = 0, peak = 0, gap = 0, clearance = Infinity;
    const wrists = new Map();
    const rescue = name === 'rescue';
    let jump = 0, twist = 0, elbowStep = 0, releaseStep = 0;
    function sample(p) {
      for (const k of ['L', 'R']) {
        const palm = p.palm(k).sub(p.J['arm' + k].getWorldPosition(V()));
        const elbow = p.J['fore' + k].getWorldPosition(V()).sub(p.J['arm' + k].getWorldPosition(V()));
        const wrist = p.J['hand' + k], prev = wrists.get(wrist);
        if (prev) {
          const step = palm.distanceTo(prev.palm);
          jump = Math.max(jump, step);
          elbowStep = Math.max(elbowStep, elbow.distanceTo(prev.elbow));
          if (done) releaseStep = Math.max(releaseStep, step);
          twist = Math.max(twist, wrist.quaternion.angleTo(prev.rotation));
        }
        wrists.set(wrist, { palm, elbow, rotation: wrist.quaternion.clone() });
      }
    }
    if (!lift) for (const a of actors) sample(a.p);
    const land = () => {
      if (actors.some(({ p }) => p.hl.L || p.hl.R || p.hw.L || p.hw.R)) throw Error('Swing grips survived cut to grass');
      const flat = U.uFlat.value.clone();
      lie(g, pl, juni, V(-38.4, 0, -91.6), 1.1);
      U.uFlat.value.copy(flat);
      done = true;
    };
    if (rescue) for (const { p } of actors) {
      p.inScene = true;
      p.setFace('cry');
    }
    const action = family ? familyHug(g, V()) : lift ? swing(g, juni, pl, V(), Math.PI, land) : rescueHug(g, () => g.wait(1.5));
    action.then(() => { done = true; });
    while (!done && frames < 180) {
      for (const a of actors) if (a.held) { a.p.look = a.p.gaze(); a.update(dt); }
      for (const update of updates) update(dt);
      for (const w of waits) if (w.fn(dt)) { waits.delete(w); w.resolve(); }
      contacts.update();
      for (const a of actors) a.p.root.updateMatrixWorld(true);
      for (const a of actors) {
        const p = a.p, head = p.headM.getWorldPosition(V());
        if (!lift) sample(p);
        for (const b of actors) if (b !== a) {
          const q = b.p;
          clearance = Math.min(clearance, head.distanceTo(q.headM.getWorldPosition(V())) - p.o.HR * p.s - q.o.HR * q.s);
          peak = Math.max(peak, a.probes.L(q), a.probes.R(q));
        }
        // Keep measuring the spin through the descent, when the distance
        // between Juniper's shoulders and Tansy's waist is greatest.
        if (lift ? frames * dt >= .56 : frames >= 30 && frames < 48) for (const k of ['L', 'R']) gap = Math.max(gap, p.palm(k).distanceTo(p.hands[k].p()));
      }
      frames++;
      // The review player may advance again after just one microtask.
      if (lift) {
        await Promise.resolve();
        if (actors.some(a => !a.held || a.pose === 'idle')) throw Error('Idle frame between spin and landing');
      } else await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (!done || (!lift && updates.size) || waits.size || actors.some(a => (lift ? a.pose !== 'lie' : a.held) || a.p.hands.L || a.p.hands.R)) throw Error(name + ' failed to release');
    // The first dialogue frames used to pop both arms up again. The
    // original contact test stopped on the frame the grips were released.
    if (rescue) {
      for (let i = 0; i < 14; i++) {
        for (const a of actors) a.p.update(dt, { pose: a.pose, scene: true });
        contacts.update();
        for (const { p } of actors) sample(p);
      }
      for (const { p } of actors) { p.inScene = false; p.setFace('calm'); }
      if (!(elbowStep < .040 && releaseStep < .045)) throw Error('Rescue arm twitch ' + [elbowStep, releaseStep]);
    }
    if (!(peak < .005 && clearance > 0 && gap < .012)) throw Error(name + ' contact failure ' + JSON.stringify({ peak, clearance, gap }));
    if (!(jump < .095 && twist < 1.35)) throw Error(name + ' abrupt reach ' + [jump, twist]);
    report.push({ name, frames, maxDepthMm: peak * 1000, maxHoldGapMm: gap * 1000, minHeadClearanceMm: clearance * 1000,
      ...(rescue ? { maxElbowStepMm: elbowStep * 1000, maxReleaseStepMm: releaseStep * 1000 } : {}),
      ...(lift ? {} : { maxPalmStepMm: jump * 1000, maxWristDegrees: twist * 180 / Math.PI }) });
  }
  // The cut after the swing must open on the grass immediately. A
  // stale standing pose sweeps a forearm across the other sister.
  const fall = new Contacts([pl.p, juni.p]);
  let penetration = 0;
  for (let i = 0; i < 40; i++) {
    for (const actor of [pl, juni]) actor.update(dt);
    for (const update of updates) update(dt);
    fall.update();
    fall.inspect({ hit(a, b, d) { penetration = Math.max(penetration, d); } });
    for (const { p, pos } of [pl, juni]) {
      if (p.headM.getWorldPosition(V()).y - pos.y > .26 || p.ik > .01) throw Error('Stood up during the cut');
      if (i > 34 && p.palm('R').y - pos.y > .10) throw Error('Raised wrist after settling');
    }
  }
  if (penetration > .002 || updates.size) throw Error('Field landing ' + penetration);
  report.push({ name: 'field landing', frames: 40, maxDepthMm: penetration * 1000 });
  // Deliberately put a pointing hand inside the other actor's jacket.
  // A test with no initial penetration would pass even with the solver off.
  const a = pl.p, b = juni.p, pair = new Contacts([a, b]);
  a.root.position.set(0, 0, 0);
  a.root.rotation.set(0, 0, 0);
  b.root.position.set(0, 0, -.435);
  b.root.rotation.set(0, Math.PI, 0);
  for (const p of [a, b]) {
    p.clearReach();
    p.t = 1; p.ph = 0; p.look = p.gaze = null;
    p.setFace('calm');
  }
  let initial = 0, final = 0;
  for (let i = 0; i < 75; i++) {
    a.update(dt, { pose: 'point' });
    b.update(dt, { pose: 'idle' });
    pair.update();
    if (i > 45) {
      initial = Math.max(initial, pair.before);
      final = Math.max(final, pair.after);
    }
  }
  if (!(initial > .007 && final < .007 && final < initial * .5)) throw Error('Unresolved reach ' + [initial, final]);
  report.push({ name: 'blocked reach', frames: 75, initialMm: initial * 1000, finalMm: final * 1000 });
  return report;
}
