// From the game page, run await (await import('./tests/hair.js')).testHair()
import { BufferGeometry, Mesh, Raycaster } from 'three';
import { Person } from '../src/people.js';
import { V } from '../src/util.js';

// The hair shader multiplies every wind, flutter and soak displacement by
// a function of lk.y that vanishes at zero. Check only anchored triangles
// so passing never depends on a loose lock temporarily hiding a gap.
function fixedHair(person) {
  const { index, attributes: { position, lk } } = person.hairM.geometry;
  const faces = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (lk.getY(a) === 0 && lk.getY(b) === 0 && lk.getY(c) === 0) faces.push(a, b, c);
  }
  return new Mesh(new BufferGeometry().setAttribute('position', position).setIndex(faces), person.mHair);
}

export function testHair() {
  return ['tansy', 'juniper', 'gran'].map(who => {
    const p = new Person(who), hair = fixedHair(p), skin = p.headM;
    const ray = new Raycaster(), centre = V(0, p.HY, 0), radius = p.o.HR;
    skin.updateMatrix();
    skin.matrixWorld.copy(skin.matrix); // head-local, like hair
    let probes = 0, crown = Infinity;
    function clearance(tilt, azimuth) {
      const t = tilt * Math.PI / 180, a = azimuth * Math.PI / 180;
      const dir = V(Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a));
      ray.set(centre.clone().addScaledVector(dir, 3 * radius), dir.negate());
      const head = ray.intersectObject(skin, false)[0], root = ray.intersectObject(hair, false)[0];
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
    return { who, frames: 1, probes, minCrownMm: crown * radius * 1000 };
  });
}
