// From the game page, run await (await import('./tests/hair.js')).testHair()
import { BufferGeometry, Mesh, Raycaster } from 'three';
import { Person } from '../src/people.js';
import { V, smooth } from '../src/util.js';

// The hair shader multiplies every wind, flutter and soak displacement by
// a function of lk.y that vanishes at zero. Check only anchored triangles
// so passing never depends on a loose lock temporarily hiding a gap.
function fixedHair(person, maxSway = 0) {
  const { index, attributes: { position, lk } } = person.hairM.geometry;
  const faces = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (Math.max(lk.getY(a), lk.getY(b), lk.getY(c)) <= maxSway) faces.push(a, b, c);
  }
  return new Mesh(new BufferGeometry().setAttribute('position', position).setIndex(faces), person.mHair);
}

// The pulse must reach the springs even between ambient gusts. Exercise
// the turning cape as well as the stationary braid, scarf and pinned bun.
function checkPanelWind(p) {
  const dt = .05, frames = 90, tip = V();
  p.root.rotation.y = p.who === 'tansy' ? -1.41 : -.5;
  p.t = 0;
  p.wv.set(.001, 0, 0);
  let hair = 0, hem = 0, flick = 0, link = 0, flutter = 0;
  const ends = p.strands.map(() => V());
  for (let i = 0; i < frames; i++) {
    const t = i * dt;
    p.restoredWind = smooth(.6, 1, t) * smooth(2.75, 2.1, t);
    if (i === 14 && p.who === 'tansy') p.play('twirl', { any: true });
    p.update(dt, { pose: 'idle', held: true });
    hair = Math.max(hair, p.hp.y);
    hem = Math.max(hem, p.bp.y);
    flutter = Math.max(flutter, p.u.uFl.value);
    p.strands.forEach(({ S }, j) => {
      if (i === 11) ends[j].copy(S.P[S.n]);
      if (i >= 12) flick = Math.max(flick, tip.copy(S.P[S.n]).distanceTo(ends[j]));
      for (let n = 1; n <= S.n; n++)
        link = Math.max(link, Math.abs(S.P[n].distanceTo(S.P[n - 1]) - S.L * p.s));
    });
  }
  if (!(hair > .012 && hem > .032 && flutter > 1 && link < .00001))
    throw Error('Missing or stretched wind response ' + p.who + ' ' + [hair, hem, flutter, link]);
  if (p.strands.length && !(flick > .10)) throw Error('Scarf stood still');
  if (!(p.hp.length() < .002 && p.bp.length() < .002))
    throw Error('Gust did not settle ' + p.who);
  return { frames, hair, hem, flick };
}

export function testHair() {
  return ['tansy', 'juniper', 'gran'].map(who => {
    const p = new Person(who), hair = fixedHair(p), skin = p.headM;
    const ray = new Raycaster(), centre = V(0, p.HY, 0), radius = p.o.HR;
    skin.updateMatrix();
    skin.matrixWorld.copy(skin.matrix); // head-local, like hair
    let probes = 0, crown = Infinity;
    function clearance(tilt, azimuth, layer = hair) {
      const t = tilt * Math.PI / 180, a = azimuth * Math.PI / 180;
      const dir = V(Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a));
      ray.set(centre.clone().addScaledVector(dir, 3 * radius), dir.negate());
      const head = ray.intersectObject(skin, false)[0], root = ray.intersectObject(layer, false)[0];
      if (!head) throw Error(who + ' missing head geometry');
      probes++;
      return root ? (head.distance - root.distance) / radius : -Infinity;
    }
    // Sample both sides of the part and around to the back. Leave the
    // forehead free below the fringe and Gran's higher hairline. At ear
    // height check only the back of the head.
    for (const tilt of [1, 5, 15, 25, 30, 41, 62, 74]) {
      for (let a = -179; a < 180; a += 20) {
        if (tilt > (who === 'gran' ? 30 : 41) && Math.abs(a) < (tilt === 74 ? 110 : 90)) continue;
        const d = clearance(tilt, a);
        if (tilt <= 15) crown = Math.min(crown, d);
        if (!(d >= (tilt <= 15 ? .05 : .01))) {
          throw Error(`${who} thin hair at ${tilt}° from crown, azimuth ${a}°`);
        }
      }
    }
    for (const a of [-12, 0, 12]) {
      if (clearance(who === 'gran' ? 55 : 68, a) > 0) throw Error(who + ' hair covers forehead');
    }
    // Check the roots of the swept fringe, where a sliver of scalp can
    // appear between the part and the temple even with a covered crown.
    if (who !== 'gran') {
      const fringe = fixedHair(p, .32);
      for (let a = -54; a <= 54; a += 3) {
        if (clearance(54, a, fringe) <= 0) throw Error(who + ' gap at the part at ' + a);
      }
    }
    if (who === 'tansy') {
      // With the long ends swept up, the shorter curls should cover
      // the back of the head all the way down to the nape.
      const inner = fixedHair(p, .35);
      for (let i = -6; i <= 6; i++) {
        ray.set(V(.1 * i * radius, p.HY - .68 * radius, 2 * radius), V(0, 0, -1));
        const hit = ray.intersectObject(inner, false)[0];
        if (!hit || hit.point.z < radius) throw Error('Exposed nape at ' + i);
        probes++;
      }
    }
    const wind = checkPanelWind(p);
    return { who, frames: 1 + wind.frames, probes, minCrownMm: crown * radius * 1000, wind };
  });
}

// Exercise the assembled strands. The local floor must follow the set
// when the actor sits well above sea level or the deck rolls beneath her.
export function testTrails() {
  const p = new Person('juniper'), [braid, left, right] = p.strands.map(q => q.S);
  const inv = p.g.matrixWorld.clone(), here = V(), tip = V(), dt = 1 / 30;
  p.root.position.set(4, 18, -3);
  p.t = 2; p.ph = .24; p.sT = 99; p.blinkT = 99;
  let frames = 0, gap = Infinity, low = Infinity, step = 0, meshFloor = Infinity;
  function play(pose, count, turn, wind) {
    p.wv.set(wind, 0, .001);
    for (let i = 0; i < count; i++) {
      p.root.rotation.y += turn * dt;
      p.root.rotation.z = pose === 'sit' ? .19 * Math.sin(i * .15) : 0;
      p.update(dt, { pose, speed: 0, flat: true, yawRate: turn });
      inv.copy(p.g.matrixWorld).invert();
      for (const s of [braid, left, right]) {
        for (let j = 1; j <= s.n; j++) {
          const pt = s.P[j];
          if (Math.abs(pt.distanceTo(s.P[j - 1]) - s.L * p.s) > 1e-5) throw Error('Stretched strand');
          low = Math.min(low, here.copy(pt).applyMatrix4(inv).y);
          if (turn && j >= 2 && s !== braid) for (let k = 2; k <= braid.n; k++) {
            gap = Math.min(gap, pt.distanceTo(braid.P[k]) / p.s);
          }
        }
      }
      // A centreline clear of the floor can still bury the wide braid
      // at the nape. Test the deformed surface in the seat's local frame.
      if (pose === 'lie') {
        p.root.updateMatrixWorld(true);
        for (const { q } of p.strands) {
          const count = q.geometry.attributes.position.count;
          for (let j = 0; j < count; j++) {
            q.getVertexPosition(j, here);
            meshFloor = Math.min(meshFloor, here.y);
          }
        }
      }
      here.copy(braid.P[braid.n]).applyMatrix4(inv);
      if (pose === 'lie' && i > 0) step = Math.max(step, here.distanceTo(tip));
      tip.copy(here);
      frames++;
    }
  }
  play('idle', 21, 0, 5);
  play('idle', 21, 0, -5);
  if (braid.wd.x > -.85) throw Error('Wind stayed stuck after reversing');
  play('idle', 45, 6, 0);
  play('idle', 45, -6, 0);
  play('sit', 44, 0, 0);
  play('lie', 40, 0, 0);
  for (const s of [left, right]) {
    const width = here.set(1, 0, 0).applyQuaternion(s.bones.at(-1).quaternion);
    if (Math.abs(width.y) > .05) throw Error('Scarf edge turned through the floor');
  }
  if (!(low > .025 && step < .23)) throw Error('Strands crossed the floor or snapped into place');
  if (!(gap > .055)) throw Error('Scarf crossed the braid in a turn');
  if (!(meshFloor > .001 && meshFloor < .018)) throw Error('Hair or scarf did not rest on the grass: ' + meshFloor);
  return { who: p.who, frames, clearance: gap, lowestLink: low, lowestVertex: meshFloor, largestStep: step };
}
