// The same lamp stays lit on the headland until the girls come home.
import { handLantern } from './people.js';
import { glowSprite } from './gfx.js';

export function granLamp(g) {
  const lamp = handLantern();
  lamp.scale.setScalar(1.14);
  lamp.name = 'gran-night-light';
  // The wrist rig carries the handle and keeps the flame upright.
  g.gran.p.J.handR.add(lamp);
  g.scope.o.push(lamp);
  const bloom = glowSprite('#ffb760', 1.16, .46);
  bloom.position.y = -.022;
  lamp.add(bloom);
  return () => lamp.removeFromParent();
}
