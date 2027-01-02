import { Person } from '../src/people.js';
import { V } from '../src/util.js';

// Check the actual palms and fingertips. Accurate wrist targets alone did
// not detect their fingers weaving through each other on the approach.
function surface(person, side) {
  const skin = person.g.children.find(m => m.material === person.mSkin);
  const { position, skinIndex, skinWeight } = skin.geometry.attributes;
  const name = 'hand' + side, points = [], bind = person.limbs.bind[name];
  for (let i = 0; i < position.count; i++) {
    if (skinWeight.getX(i) > .999 && person.skel.bones[skinIndex.getX(i)].name === name)
      points.push({ local: V().fromBufferAttribute(position, i).sub(bind), world: V() });
  }
  if (!points.length) throw Error('Missing hand surface');
  return () => {
    for (const p of points) p.world.copy(p.local).applyMatrix4(person.J[name].matrixWorld);
    return points.sort((a, b) => a.world.x - b.world.x);
  };
}

function separation(top, base) {
  let start = 0, gap = Infinity;
  for (const { world: a } of top) {
    while (start < base.length && base[start].world.x < a.x - .0025) start++;
    for (let j = start; j < base.length; j++) {
      const b = base[j].world;
      if (b.x > a.x + .0025) break;
      if (Math.abs(b.z - a.z) < .0025) gap = Math.min(gap, a.y - b.y);
    }
  }
  return gap;
}

export async function testHomeAgain() {
  await import('../src/game.js');
  const { holdHands } = await import('../src/ending.js');
  return [20, 30, 60].map(hz => {
    const pl = { p: new Person('tansy'), pos: V(0, 0, -.6) };
    const gran = { p: new Person('gran'), pos: V() };
    pl.p.root.position.copy(pl.pos);
    pl.p.root.rotation.y = Math.PI;
    const a = { pose: 'idle', held: true, scene: true }, b = { ...a };
    const tick = () => { pl.p.update(1 / hz, a); gran.p.update(1 / hz, b); };
    for (let i = 0; i < hz; i++) tick();
    b.pose = 'kneel';
    const move = holdHands(pl, gran, V(0, 0, -1));
    const pairs = ['L', 'R'].map(side => [surface(pl.p, side), surface(gran.p, side === 'L' ? 'R' : 'L')]);
    let closest = Infinity, widest = -Infinity, rise = 0, rest = 0;
    const frames = 4 * hz;
    for (let i = 0; i < frames; i++) {
      const t = i / hz;
      move(t, t - 2); tick();
      const y = pl.p.palm('R').y;
      if (i === 2 * hz) rest = y;
      if (t > 2) rise = Math.max(rise, y - rest);
      for (const { p } of [pl, gran]) {
        if (Math.max(...Object.values(p.limbs.clipDepth())) > .002) throw Error('Arm through body at ' + t);
        if (t > .8 && Math.max(p.hands.L.gap, p.hands.R.gap) > .002) throw Error('Unreachable hand at ' + t);
      }
      if (t > .8 && i % Math.round(hz / 10)) continue;
      for (const [top, base] of pairs) {
        const gap = separation(top(), base());
        closest = Math.min(closest, gap);
        if (t > .8) widest = Math.max(widest, gap);
        if (gap < -.001 || (t > .8 && gap > .002))
          throw Error('Hand separation ' + gap + ' at ' + t + 's, ' + hz + ' Hz');
      }
    }
    for (let i = 1; i <= Math.ceil(.34 * hz); i++) {
      move(4 + i / hz, 2 + i / hz, i / hz); tick();
      for (const [top, base] of pairs) {
        if (separation(top(), base()) < -.001) throw Error('Fingers crossed on release');
      }
    }
    for (const { p } of [pl, gran]) p.letGo();
    for (let i = 0; i < Math.ceil(.56 * hz); i++) tick();
    for (const { p } of [pl, gran]) {
      if (Math.max(p.hw.L, p.hw.R) > .004) throw Error('Reach carried across the wide cut');
    }
    if (rise < .019 || rise > .042) throw Error('Missing or abrupt hand lift');
    return { hz, frames: frames + Math.ceil(.34 * hz) + Math.ceil(.56 * hz), closest, widest, rise };
  });
}
