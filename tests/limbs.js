// Run in the browser from the game page:
// await (await import('./tests/limbs.js')).testLimbs()
import { Person } from '../src/people.js';
import { V } from '../src/util.js';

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
    if (peak > 2) throw Error(`${who} ${worst}: hand penetrated a body shell by ${peak.toFixed(2)} mm`);
    if (step > .012) throw Error(`${who} folded arms jumped by ${(step * 1000).toFixed(2)} mm`);
    report.push({ who, frames, maxDepthMm: peak, maxFoldStepMm: step * 1000 });
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return report;
}
