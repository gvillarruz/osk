import { V } from './util.js';

// Leave Tansy enough elbow bend to hold on even when a line turns her
// shoulders away. Keep the same marks in both camera setups and rig tests.
export function danceMarks(g, at, after) {
  g.pl.pos.copy(at(.05, after ? -.308 : -.302, 0));
  g.juni.pos.copy(at(after ? 0 : -.022, after ? .30 : .313, 0));
}

// Both actors use the same moving target. Reading the other actor's palm
// left one wrist a frame behind, then pulled it away when Tansy ran off.
export function joinHands(g, at, forward, side) {
  const { pl, juni } = g, start = g.t;
  const centre = at(.082, -.018, .889);
  for (const [actor, k, sign] of [[pl, 'R', -1], [juni, 'L', 1]]) {
    const point = V();
    const n = V(0, sign, 0).addScaledVector(side, .17 * sign).normalize();
    const f = forward.clone().multiplyScalar(.55).addScaledVector(side, -sign).normalize();
    actor.p.reach(k, () => {
      const t = g.t - start;
      point.copy(centre).addScaledVector(n, .012).addScaledVector(forward, .009 * Math.sin(t * 1.95));
      point.y += .017 * Math.sin(t * 2.35) + .006 * Math.sin(t * 4.65);
      return point;
    }, { n, f, rate: 6, back: 6, up: -.6, curl: .26 });
  }
}
