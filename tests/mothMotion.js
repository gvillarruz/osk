// Exercise the actual skinned legs of both moths in the moth's local space.
import { Vector3 } from 'three';
import { FirstMoth } from '../src/firstmoth.js';

export function testMothMotion() {
  const results = [];
  for (const small of [false, true]) {
    const moth = new FirstMoth({ small }), feet = moth.legs;
    const { position, skinWeight } = feet.geometry.attributes;
    const stride = position.count / 6;
    const point = (i, p = new Vector3()) => feet.getVertexPosition(i, p);
    const roots = [], tips = [], at = new Vector3();
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) > 1e-5) throw Error('Detached leg weight');
    }
    for (let i = 0; i < 6; i++) {
      roots.push(point(i * stride));
      tips.push(point((i + 1) * stride - 1));
    }
    for (const hz of [20, 30, 60]) {
      moth.calm();
      moth.root.position.set(2, 4, 5);
      moth.root.scale.setScalar(small ? .045 : 1);
      moth.root.rotation.y = 1.1;
      const dt = 1 / hz, last = tips.map(p => p.clone());
      let speed = 0, closed = false, opened = false, frames = 0;
      for (let f = 0; f < 4 * hz; f++) {
        const t = f * dt;
        moth.update(dt, { pose: t < .5 ? 'fly' : t < 2 ? 'glide' : 'rest' });
        moth.root.updateMatrixWorld(true);
        const lid = moth.w.uEy.value.x;
        if (lid < .001) closed = true;
        if (closed && lid > .7) opened = true;
        for (let i = 0; i < 6; i++) {
          if (point(i * stride, at).distanceTo(roots[i]) > .0001) throw Error('Foot pulled out of ruff');
          point((i + 1) * stride - 1, at);
          speed = Math.max(speed, last[i].distanceTo(at) / dt);
          last[i].copy(at);
          if (f === 2 * hz - 1 && at.z - tips[i].z < .29) throw Error('Foot did not tuck in flight');
          if (f === 4 * hz - 1 && at.distanceTo(tips[i]) > .09) throw Error('Foot did not settle');
        }
        frames++;
      }
      if (!(speed < 5 && opened)) throw Error('Lost blink or snapped foot at ' + hz + ' Hz');
      results.push({ small, hz, frames, speed });
    }
  }
  return results;
}
