import { Quaternion } from 'three';
import { V, smooth, lerp } from './util.js';
import { flower } from './home.js';

export async function keptDaisy(g, at, n, w, face) {
  const P = g.pl.p, Q = g.juni.p, bloom = g.add(flower(true));
  bloom.name = 'kept-daisy';
  bloom.visible = false;
  g.shot(at(1.92, .38, .90), at(.07, -.16, .62), at(1.75, .30, .78), at(.07, -.16, .61), 6);
  P.gaze = face;
  await g.say('Tansy', 'I gave you one like that. It didn’t work.', 'low');
  const wrist = V(), pocket = V(), heart = V(), pin = V(), centre = V(), fingers = w.clone();
  // The stem runs across the curled fingers along local -Z. Anchor
  // inside the grip, not on the palm's skin, as the wrist turns.
  const grip = new Quaternion().setFromAxisAngle(V(0, 1, -1).normalize(), Math.PI);
  const look = V();
  const start = g.t;
  let fold = Infinity;
  const hand = Q.reach('L', () => {
    const rise = smooth(.65, 1.98, g.t - start) * (1 - smooth(0, 1.22, g.t - fold));
    Q.J.chest.localToWorld(pocket.set(-.112, -.016, -.126));
    Q.J.chest.getWorldPosition(heart);
    wrist.copy(heart).addScaledVector(n, .119).addScaledVector(w, .33);
    wrist.y -= .022;
    fingers.copy(w).setY(lerp(-.6, .22, rise));
    return wrist.lerpVectors(pocket, wrist, rise).addScaledVector(n, .046 * Math.sin(Math.PI * rise));
  }, { rate: 7, n, f: fingers, curl: 0 });
  Q.gaze = pocket;
  const follow = g.each(() => {
    const t = g.t - start, back = g.t - fold;
    hand.curl = smooth(.31, .7, t) * (1 - smooth(1.15, 1.45, back));
    const open = smooth(.72, 1.36, t) * (1 - smooth(.72, 1.15, back));
    bloom.visible = open > 0;
    Q.J.handL.getWorldQuaternion(bloom.quaternion).multiply(grip);
    bloom.scale.setScalar(open);
    Q.J.handL.localToWorld(pin.set(.018, -.042, 0));
    // The head emerges above the fingers. Feed the last centimetres
    // of stem down into her grasp as she unfolds it.
    centre.set(.012 * open, .165 * open - .041 * (1 - open), 0);
    bloom.position.copy(pin).sub(centre.applyQuaternion(bloom.quaternion));
    look.set(0, .30, .01).multiplyScalar(open).applyQuaternion(bloom.quaternion).add(bloom.position);
  });
  await g.wait(.69);
  // Look down across the hand. The ground fills the space behind
  // the petals, leaving Osk and the sisters to the wider angles.
  g.shot(at(.79, .04, 1.185), at(.07, -.257, .638), at(.625, -.025, 1.13), at(.043, -.21, .67), 4, undefined, 31, 27);
  g.cam.shot.low = true;
  P.gaze = Q.gaze = look;
  await g.wait(1.66);
  await g.say('Juniper', 'I kept it, though.', 'tender');
  await g.wait(.62);
  g.shot(at(1.57, -.69, .82), at(.04, .02, .61), at(1.46, -.62, .78), at(.05, .08, .60), 5, undefined, 43, 39);
  P.gaze = () => Q.J.head.getWorldPosition(V());
  P.setFace('tender');
  await g.wait(.76);
  fold = g.t;
  await g.wait(1.48);
  g.off(follow);
  bloom.visible = false;
  Q.letGo('L');
  P.gaze = Q.gaze = face;
  await g.wait(.65);
}
