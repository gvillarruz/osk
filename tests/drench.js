// Exercise the moving contact without loading a whole chapter or using a camera.
import { Group } from 'three';
import { Drench } from '../src/drench.js';
import { V } from '../src/util.js';

export function testDrench() {
  const report = [];
  for (const fps of [20, 30, 60, 120]) {
    const world = new Group(), leaf = new Group(), head = new Group();
    const p = { root: new Group(), J: { head }, HY: .12, o: { HR: .121 } };
    p.root.scale.setScalar(1.24);
    p.root.add(head);
    world.add(leaf, p.root);
    leaf.position.y = 2.38;
    const drench = new Drench({
      each: () => {}, add: m => world.add(m), drop: m => world.remove(m),
      fx: { splash: () => {} }
    }, leaf);
    drench.sag = 2.2;
    for (let i = 0; i < fps; i++) drench.upd(1 / fps);
    drench.pour(p);
    let impact = null;
    const frames = Math.ceil(1.3 * fps);
    for (let i = 1; i <= frames; i++) {
      const t = i / fps;
      head.position.set(.08 * Math.sin(t * 3), 1.05 - .08 * Math.sin(t * 6), .34);
      head.rotation.x = .16 * Math.sin(t * 5);
      drench.upd(1 / fps);
      const { uA, uB, uH, uE } = drench.fu;
      if (drench.hit && impact === null) impact = t;
      if (!drench.hit && drench.dp.i > 0) throw Error('Early spray');
      if (!drench.fall.visible) continue;
      if (!(uA.value.y > uB.value.y && uE.value < uH.value && uE.value >= 0 && uH.value <= 1)) {
        throw Error('Invalid falling stream');
      }
      // Measured from the crown mesh, including hair, in head-local units.
      const local = head.worldToLocal(uB.value.clone());
      if (local.distanceTo(V(0, .2785, 0)) > .003) throw Error('Stream missed the crown');
    }
    if (Math.abs(impact - .30) > .001 || drench.fall.visible || drench.pool.visible) throw Error('Invalid pour duration');
    if (drench.dp.i < 110 || drench.dp.i > 155) throw Error('Inconsistent splash density');
    drench.free();
    drench.upd(1 / fps);
    report.push({ fps, frames, impact, drops: drench.dp.i });
  }
  return report;
}
