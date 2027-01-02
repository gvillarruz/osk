import { V, smooth } from './util.js';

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
      // Tansy offers her palm from below. Give Juniper room to bring
      // her cuff over the fingertips before their palms settle together.
      const approach = sign * .060 * (1 - smooth(0, .52, t));
      point.copy(centre).addScaledVector(n, .012).addScaledVector(forward, .009 * Math.sin(t * 1.95));
      point.addScaledVector(side, approach);
      point.y += approach + .017 * Math.sin(t * 2.35) + .006 * Math.sin(t * 4.65);
      return point;
    }, { n, f, rate: 6, back: 6, up: -.6, curl: .26 });
  }
}

// They circle one another in a side skip. The downbeat travels from the
// planted foot through the shoulders before the wrists follow through.
export function circleStep(actor, centre, time, second) {
  const phase = time * 5.2 + (second ? -.54 : 0);
  const weight = Math.sin(phase), high = weight * weight;
  const swing = time * 1.43 + (second ? -.36 : 0);
  const angle = time * 1.25 + .07 * Math.sin(phase * 2) + (second ? Math.PI : 0);
  const radius = .50 + .034 * Math.sin(swing);
  const hop = (second ? .080 : .102) * high;
  actor.pos.set(centre.x + Math.cos(angle) * radius, centre.y + hop, centre.z + Math.sin(angle) * radius);
  actor.yaw = Math.PI / 2 - angle + .24 * Math.sin(swing - .35);
  const A = actor.st.over;
  A.hz = -.062 * weight;
  A.sz = .11 * Math.sin(phase - .48);
  A.sy = .18 * Math.sin(swing + .35);
  A.nx = (second ? .12 : -.19) - .06 * high;
  A.nz = -.07 * Math.sin(phase - .85);
  A.sx = .065 - .12 * high;
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1;
    const free = .5 + sign * weight * .5;
    const bend = .24 * (1 - high) + free * (.35 + .72 * high);
    A['l' + side] = bend * .49;
    A['k' + side] = -bend;
    A['t' + side] = bend * .42 - .38 * high;
    A['l' + side + 'z'] = sign * .12 - .18 * Math.cos(phase);
    // Sweep up and out, then fold gently into the next turn. Leave the
    // inside of the circle clear even at full extension.
    const beat = swing + sign * .52;
    const rise = .5 + .5 * Math.sin(beat);
    A['a' + side + 'z'] = sign * (.57 + 1.55 * rise + .12 * Math.sin(phase - .33));
    A['a' + side] = .48 - .34 * rise + .07 * sign * weight;
    A['a' + side + 'y'] = sign * (.23 - .16 * rise);
    A['u' + side] = .08 + .15 * rise;
    A['f' + side] = .66 - .36 * Math.sin(beat - .31) + .085 * Math.cos(phase - .6);
    A['w' + side] = -.14 + .18 * Math.cos(beat - .65);
    A['roll' + side] = sign * .16 * Math.sin(beat - .48);
  }
}
