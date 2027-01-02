// Run from the game page with await (await import('./tests/outfits.js')).testOutfits()
import { Person } from '../src/people.js';
import { V } from '../src/util.js';

// Record the source ranges before skinning combines the pieces into a
// single mesh. No extra names, geometry or per-frame probes in the game.
class Fitting extends Person {
  dress(who, o, skin, cloth) {
    const buttons = this.buttons = [], panel = this.panel = {};
    const { loft, geo } = cloth;
    cloth.loft = function (keys, options) {
      const start = this.p.length / 3, result = loft.call(this, keys, options);
      if (options.tx?.n === (who === 'tansy' ? 'cape' : 'body')) {
        panel.start = start;
        panel.end = this.p.length / 3;
      }
      return result;
    };
    cloth.geo = function (g, ...args) {
      const start = this.p.length / 3, result = geo.call(this, g, ...args);
      if (panel.end && g.type === (who === 'tansy' ? 'TorusGeometry' : 'LatheGeometry')) {
        g.computeBoundingBox();
        buttons.push({ start, end: this.p.length / 3, centre: g.boundingBox.getCenter(V()) });
      }
      return result;
    };
    super.dress(who, o, skin, cloth);
  }
}

export function testOutfits() {
  return ['tansy', 'juniper'].map(who => {
    const p = new Fitting(who), a = p.cloth.geometry.attributes;
    if (p.buttons.length !== (who === 'tansy' ? 2 : 5)) throw Error(who + ' missing buttons');
    const point = V(), anchors = new Set();
    for (const { start, end, centre } of p.buttons) {
      let closest = Infinity, seat;
      for (let i = p.panel.start; i < p.panel.end; i++) {
        const d = point.fromBufferAttribute(a.position, i).distanceTo(centre);
        if (d < closest) { closest = d; seat = i; }
      }
      if (closest > .006 || anchors.has(seat)) throw Error(who + ' misplaced button');
      anchors.add(seat);
      // Equal bone weights and simulation coordinates ensure that the
      // whole rim follows the same point, even when the cape is lifted.
      for (const attr of [a.skinIndex, a.skinWeight, a.sway, a.cg]) {
        for (let i = start; i < end; i++) for (let j = 0; j < attr.itemSize; j++) {
          if (attr.getComponent(i, j) !== attr.getComponent(seat, j)) throw Error(who + ' detached rim');
        }
      }
    }
    return { who, frames: 1, anchors: anchors.size };
  });
}
