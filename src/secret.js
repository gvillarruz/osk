import { gatherHem } from './limbs.js';
import { Matrix3 } from 'three';
import { V, ease, smooth } from './util.js';
import { fwd } from './player.js';

// The secret in the hollow. The hand starts on the knee, so it is the
// target that must move, even when the arm already has full IK weight.
export function confide(g) {
  const { pl, osk, oskA: o } = g, p = pl.p;
  const d = fwd(o.yaw), side = V(-d.z, 0, d.x);
  const seat = o.pos.clone().addScaledVector(d, 4.79).addScaledVector(side, .482);
  const q = g.at(seat.x, seat.z);
  const at = (f, r, y) => q.clone().addScaledVector(d, f).addScaledVector(side, r).add(V(0, y, 0));
  pl.pos.copy(q);
  pl.held = true;
  pl.pose = 'sit';
  pl.st = { flat: true, restKnees: true };
  pl.yaw = pl.yawT = o.yaw + .22;
  p.setFace('calm');
  p.clearReach();
  osk.mood = 'calm';
  g.oskScript = true;
  const over = {}, away = at(2.2, -.4, .20), eyes = V();
  let turn, reach;
  p.gaze = () => {
    const settle = turn == null ? 0 : smooth(0, 1.05, g.t - turn);
    if (reach != null && g.t - reach > .48) osk.mood = 'tender';
    over.hx = .10 - .043 * settle;
    over.nx = -.295 - .131 * settle;
    over.ny = -.005 * Math.sin(osk.t * .76);
    over.hz = .026 * Math.sin(osk.t * .9);
    osk.update(g.dtNow, { pose: 'low', speed: 0, over });
    osk.nose.updateWorldMatrix(true, false);
    return eyes.set(.39, .22, -.87).applyMatrix4(osk.J.head.matrixWorld).lerp(away, 1 - settle);
  };
  const knee = p.kneeH('L'), pad = V(), pos = V(), normal = V(), fingers = V(), basis = new Matrix3();
  const up = V(0, 1, 0), out = V(), tip = V();
  const slim = g.gfx.cam.aspect < .9;
  return {
    wide() {
      // The cut changes her mark and posture together. Plant the legs
      // before the palms sample the knees for the first wide frame.
      p.root.rotation.y = pl.yaw;
      p.at0 = null;
      p.ik = 0;
      p.sho = null;
      p.look = away;
      const seated = { pose: pl.pose, held: true, ...pl.st };
      p.update(1 / 60, { ...seated, free: true });
      p.hw.L = p.hw.R = 1;
      // Allow the sleeve and two-bone constraints to settle on the shin.
      for (let i = 0; i < 3; i++) p.update(1 / 60, seated);
      g.shot(at(3.45, .49, .94), at(-.55, -.39, .72), at(2.86, .37, .80), at(-.41, -.36, .68), 9, ease.io, 44, 40);
    },
    close() {
      turn = g.t;
      g.shot(at(1.88, .54, .66), at(-.18, -.29, .51), at(1.49, .48, .57), at(-.06, -.29, .53),
        5.5, ease.io, slim ? 48 : 34, slim ? 43 : 31);
    },
    touch() {
      reach = g.t;
      p.reach('L', () => {
        const m = osk.nose.matrixWorld, u = smooth(0, .73, g.t - reach);
        const lift = 4 * u * (1 - u);
        // Upper outside edge of the nose, clear of the nostril. Fingers
        // roll off the knee and over the curve as his breathing continues.
        pad.set(.190, .018, -.077).applyMatrix4(m);
        out.set(.76, -.09, -.63).applyNormalMatrix(basis.getNormalMatrix(m));
        tip.copy(up).addScaledVector(d, .25).addScaledVector(side, -.16);
        pos.copy(knee.p()).lerp(pad, u).addScaledVector(up, .061 * lift).addScaledVector(d, .045 * lift);
        normal.copy(knee.n()).lerp(out, u).normalize();
        fingers.copy(knee.f()).normalize().lerp(tip, u).addScaledVector(d, .38 * lift);
        return pos;
      }, { n: normal, f: fingers, up: -.54,
        cloth: cape => gatherHem(cape, smooth(0, .45, g.t - reach), .04, .019) });
    },
    end() {
      p.clearReach();
      p.gaze = null;
      pl.held = g.oskScript = false;
      pl.pose = 'idle';
      pl.st = {};
    }
  };
}
