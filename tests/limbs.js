// Run in the browser from the game page:
// await (await import('./tests/limbs.js')).testLimbs()
import { Person } from '../src/people.js';
import { limber, scoot, curl } from '../src/settle.js';
import { V } from '../src/util.js';
import { Matrix4, Ray } from 'three';

// Independent of the sparse points chosen by the solver. Use all vertices
// bound rigidly to either hand, including the fingers in their current curl.
function handDepth(person) {
  const L = person.limbs, skin = person.g.children.find(m => m.material === person.mSkin);
  const { skinIndex, skinWeight, position } = skin.geometry.attributes;
  const hands = [];
  for (let i = 0; i < position.count; i++) {
    const bone = person.skel.bones[skinIndex.getX(i)].name;
    if (bone.startsWith('hand') && skinWeight.getX(i) > .999) hands.push([i, bone]);
  }
  if (!hands.length) throw Error('Missing hand vertices');
  const pt = V(), d = V();
  return () => {
    let depth = 0;
    for (const [i, bone] of hands) {
      pt.fromBufferAttribute(position, i).sub(L.bind[bone]).applyMatrix4(L.M[bone]);
      if (!Number.isFinite(pt.x + pt.y + pt.z)) return NaN;
      depth = Math.max(depth, L.out(pt, 0, d));
    }
    return depth * person.s * 1000;
  };
}

// In Juniper's forearm frame the exposed face of the sleeve is at -Z.
// Check all the way to the fingertips, using the deformed roll and wool
// triangles rather than the narrower arm used by the contact solver.
function sleeveProbe(gran, juni) {
  const hand = gran.digits.geometry.attributes, coat = juni.cloth.geometry;
  const vertices = (p, a, test) => {
    const ids = [];
    for (let i = 0; i < a.position.count; i++) {
      const bone = p.skel.bones[a.skinIndex.getX(i)].name;
      if (test(bone, a.skinWeight.getX(i))) ids.push(i);
    }
    return ids;
  };
  const tips = vertices(gran, hand, (n, w) => n === 'handR' && w > .999).map(i => ({ i, p: V() }));
  const sleeve = vertices(juni, coat.attributes, n => n === 'foreL' || n === 'elbL');
  const points = [], faces = [], idx = coat.index;
  for (const i of sleeve) points[i] = V();
  for (let i = 0; i < idx.count; i += 3) {
    const a = points[idx.getX(i)], b = points[idx.getX(i + 1)], c = points[idx.getX(i + 2)];
    if (a && b && c) faces.push([a, b, c]);
  }
  const into = new Matrix4(), transform = new Matrix4(), ray = new Ray(V(), V(0, 0, 1)), hit = V();
  return () => {
    gran.J.handR.updateWorldMatrix(true, false);
    juni.root.updateMatrixWorld(true);
    into.copy(juni.J.foreL.matrixWorld).invert();
    transform.multiplyMatrices(into, gran.J.handR.matrixWorld);
    for (const { i, p } of tips) p.fromBufferAttribute(hand.position, i).sub(gran.limbs.bind.handR).applyMatrix4(transform);
    transform.multiplyMatrices(into, juni.cloth.matrixWorld);
    for (const i of sleeve) juni.cloth.applyBoneTransform(i, points[i].fromBufferAttribute(coat.attributes.position, i)).applyMatrix4(transform);
    let gap = Infinity;
    for (const [a, b, c] of faces) {
      if (Math.min(a.z, b.z, c.z) > 0) continue;
      const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x);
      const y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
      for (const { p } of tips) {
        if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
        ray.origin.set(p.x, p.y, -.35);
        if (ray.intersectTriangle(a, b, c, false, hit)) gap = Math.min(gap, hit.z - p.z);
      }
    }
    return gap * juni.s;
  };
}

// Measure cloth and held palms in the moving bowl's coordinates. Include
// the drop of the fringe below Gran's last row of shawl stitches.
async function checkBowl(p) {
  const { bowl, reassureJuniper, SEAT } = await import('../src/home.js');
  const who = p.who, dt = 1 / 24;
  const seated = { pose: 'sit', held: true, seat: SEAT + .03 };
  const actor = { p, st: seated };
  p.inScene = true;
  for (let i = 0; i < 20; i++) p.update(dt, seated);
  const ticks = [];
  let placed = 0;
  const g = { add() {}, drop() {}, each(f) { ticks.push(f); return f; }, off() {},
    audio: { s(key) { if (key === 'pat') placed++; } } };
  if (who === 'gran') g.gran = actor;
  const dish = bowl(g, actor), net = p.limbs.net, local = new Matrix4(), v = V();
  // Gran releases one side of the bowl and touches the moving forearm
  // of her neighbour. Exercise the handoff with both bowls in place.
  const juni = who === 'gran' ? new Person('juniper') : null;
  const last = V();
  let other, peakSpeed = 0;
  if (juni) {
    juni.inScene = true;
    juni.root.position.copy(p.root.localToWorld(V(.50, 0, 0)));
    juni.root.quaternion.copy(p.root.quaternion);
    for (let i = 0; i < 20; i++) juni.update(dt, seated);
    other = bowl(g, { p: juni });
  }
  const checkSleeve = juni && sleeveProbe(p, juni);
  let near = Infinity, far = 0;
  const bowlFrames = juni ? 140 : 150;
  const edge = p.root.localToWorld(V(who === 'tansy' ? -.37 : .38, -.042, -.085));
  const hand = who === 'tansy' ? 'L' : 'R';
  let gap = Infinity, error = 0;
  for (let frame = 0; frame < bowlFrames; frame++) {
    if (frame === 18 && who === 'tansy') dish.sip();
    if (frame === 108) {
      if (juni) { p.letGo('R'); seated.lean = 0; }
      else dish.set(edge, hand);
    }
    if (frame === 45 && juni) {
      dish.lap('L'); seated.lean = -.55;
      reassureJuniper(p, juni);
    }
    if (juni) juni.update(dt, { ...seated, lean: frame >= 45 && frame < 108 ? .30 : 0 });
    p.look = V(2 * Math.sin(frame * .05), .1, p.root.position.z - 1.3);
    p.update(dt, seated);
    if (juni) {
      const palm = p.palm('R');
      if (frame >= 45) peakSpeed = Math.max(peakSpeed, palm.distanceTo(last) / dt);
      last.copy(palm);
      if (frame >= 45 && frame < 120) {
        const d = checkSleeve();
        near = Math.min(near, d);
        if (frame >= 66 && frame < 108) far = Math.max(far, d);
      }
    }
    dish.o.updateMatrixWorld();
    local.copy(dish.o.matrixWorld).invert().multiply(p.g.matrixWorld);
    for (let i = 0; i < net.N; i++) {
      v.fromArray(net.P, i * 3).applyMatrix4(local);
      const drop = who === 'gran' && i >= net.N - net.NA ? .045 : 0;
      const radius = v.y < .018 ? .058 : v.y < .04 ? .088 : v.y < .068 ? .106 : .113;
      gap = Math.min(gap, Math.max(Math.hypot(v.x, v.z) - radius, v.y - drop - .096, -v.y));
    }
    if (!placed) {
      if (!juni && frame >= 108 && !p.hands[hand]) throw Error('Bowl dropped before reaching the bench');
      for (const side of ['L', 'R']) if (p.hands[side])
        error = Math.max(error, p.palm(side).distanceTo(p.hands[side].p()));
    } else if (dish.o.position.distanceTo(edge) > .001) throw Error('Bowl slid after placement');
    for (const tick of ticks) tick(dt);
  }
  if (who !== 'gran' && (placed !== 1 || p.hw[hand] > .05)) throw Error('Bowl was not released once');
  dish.off();
  other?.off();
  if (juni && !(near > -.001 && far < .007)) throw Error('Gran missed or pierced the sleeve ' + [near, far]);
  if (!(peakSpeed < 1.2)) throw Error('Gran jumped from bowl to sleeve at ' + peakSpeed + ' m/s');
  if (!(gap > .004 && error < .009)) throw Error(who + ' bowl clearance or grip: ' + [gap, error]);
  return { bowlFrames, minBowlGapMm: gap * dish.o.scale.x * 1000, maxGripErrorMm: error * 1000,
    ...(juni ? { minSleeveGapMm: near * 1000, maxSleeveGapMm: far * 1000 } : {}) };
}

// Scene 14: a stagger flows straight into a seated pose. Measure the hem
// after fabric follow-through, when the knees used to overtake it.
function checkLanding(p) {
  let frames = 0, peak = 0;
  for (const fps of [20, 30, 60]) {
    p.stop();
    p.play('stagger', { any: true });
    for (let i = 0; i < .8 * fps; ++i) {
      p.update(1 / fps, { pose: 'idle' });
      frames++;
    }
    for (let i = 0; i < .5 * fps; ++i) {
      p.update(1 / fps, { pose: 'sit', flat: true });
      peak = Math.max(peak, p.limbs.clipDepth()['knee in cape'] * p.s);
      frames++;
    }
  }
  if (!(peak < .002)) throw Error('Knee passed through cape on landing by ' + peak + ' m');
  return { frames, maxHemDepthMm: peak * 1000 };
}

// On the quilt, the first knee rises before the other one. Run the
// authored shuffle and curl with the hands still supporting her weight.
async function checkShuffle(p) {
  let frames = 0, peak = 0, step = 0;
  for (const fps of [20, 30, 60]) {
    let previous;
    const dt = 1 / fps, actor = { p, pos: p.root.position, yaw: Math.PI }, steps = new Set();
    const g = {
      t: 0, audio: { s() {} },
      each(f) { steps.add(f); return f; }, off(f) { steps.delete(f); },
      async wait(duration) {
        for (let t = 0; t < duration; t += dt) {
          p.update(dt, { pose: actor.pose, ...actor.st });
          this.t += dt;
          for (const f of steps) f(dt);
          if (this.t > .8) {
            peak = Math.max(peak, p.limbs.clipDepth()['knee in cape'] * p.s);
            const palm = p.palm('L');
            if (previous) step = Math.max(step, previous.distanceTo(palm));
            previous = palm;
          }
          frames++;
        }
      }
    };
    p.root.rotation.y = actor.yaw;
    p.clearReach();
    const poses = limber(g, actor, 'plop');
    for (const k of ['L', 'R']) p.reach(k,
      () => actor.pos.clone().add(V(k === 'L' ? .21 : -.21, .015, -.10)),
      { rate: 7, n: V(0, 1, 0) });
    await g.wait(.8);
    await scoot(g, actor, poses, V(.19, 0, -.06));
    await g.wait(.5);
    await curl(g, actor, poses);
    await g.wait(.9);
  }
  if (!(peak < .002)) throw Error('Knee passed through cape on quilt by ' + peak + ' m');
  if (!(step < .12)) throw Error('Supporting hand snapped to knee by ' + step + ' m');
  return { frames, maxShuffleDepthMm: peak * 1000, maxShuffleStepMm: step * 1000 };
}

// Sample different breathing phases as Juniper breaks into a laugh in the
// opening scene. The fingertips cleared her coat even when the cuff didn't.
function checkLaugh(p) {
  p.inScene = true;
  let frames = 0, peak = 0;
  for (const pose of ['crouch', 'idle']) for (const phase of [0, .69, 1.38, 2.07]) {
    p.t = phase;
    p.setFace('laugh');
    for (let i = -18; i < 50; ++i) {
      if (i === 0) p.play('laugh', { any: true });
      p.update(.05, { pose, held: true });
      if (i >= 0) peak = Math.max(peak, p.limbs.clipDepth()['arm in body'] * p.s);
      frames++;
    }
  }
  if (!(peak < .002)) throw Error('Laugh folded sleeve into coat by ' + peak + ' m');
  return { frames, maxSleeveDepthMm: peak * 1000 };
}

export async function testLimbs() {
  const report = [];
  for (const who of ['tansy', 'juniper', 'gran']) {
    const p = new Person(who), measure = handDepth(p);
    p.t = 1; p.ph = 0; p.sT = 99; p.blinkT = 99;
    let frames = 0, peak = 0, worst = '', step = 0;
    const last = { L: V(), R: V() };
    function check(name, st, n, fps = 60) {
      for (let i = 1; i <= n; i++) {
        p.root.position.z -= (st.speed || 0) / fps;
        p.update(1 / fps, st);
        frames++;
        const depth = measure();
        if (!Number.isFinite(depth)) throw Error(`${who} ${name} frame ${i}: invalid hand position`);
        if (depth > peak) { peak = depth; worst = `${name} frame ${i}`; }
        // No swapping the high and low arms midway through a held fold.
        if (name === 'fold') for (const k of ['L', 'R']) {
          const palm = p.palm(k);
          if (i > fps * .6) step = Math.max(step, palm.distanceTo(last[k]));
          last[k].copy(palm);
        }
      }
    }
    check('run', { speed: 6.3 }, 90);
    check('walk', { speed: 1.55 }, 60);
    check('idle', {}, 20);
    p.play('fold');
    check('fold', {}, 100);
    p.stop();
    check('release', {}, 32);
    p.play('wipe');
    check('wipe', {}, 72, 30);
    check('sit', { pose: 'sit', flat: true, curl: 1 }, 54, 30);
    // Raising and lowering a free arm should bend the elbow en route.
    // Releasing the wave used to discard the whole forearm roll in one tick.
    p.stop();
    check('upright', { pose: 'idle' }, 60);
    let bend = 0, speed = 0, prior = p.palm('R');
    for (const pose of ['wave', 'idle']) for (let i = 0; i < 60; i++) {
      check(pose, { pose }, 1);
      const palm = p.palm('R');
      speed = Math.max(speed, prior.distanceTo(palm) * 60);
      bend = Math.max(bend, p.cur.fR);
      prior = palm;
    }
    if (!(bend > .48 && speed < 6)) throw Error(who + ' stiff or abrupt wave: ' + [bend, speed]);
    if (peak > 2) throw Error(`${who} ${worst}: hand penetrated a body shell by ${peak.toFixed(2)} mm`);
    if (step > .012) throw Error(`${who} folded arms jumped by ${(step * 1000).toFixed(2)} mm`);
    const bowlStats = await checkBowl(p);
    frames += bowlStats.bowlFrames;
    report.push({ who, frames, maxDepthMm: peak, maxFoldStepMm: step * 1000, ...bowlStats });
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  report.push(checkLanding(new Person('tansy')));
  report.push(await checkShuffle(new Person('tansy')));
  report.push(checkLaugh(new Person('juniper')));
  return report;
}
