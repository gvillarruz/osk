// Review moves between the moonlit crossing and the sunrise flight without
// ever running the ride controls. Exercise both schools on their own clocks.
import { Matrix4, Scene } from 'three';
import { Shoal } from '../src/flyfish.js';
import { Ride } from '../src/river.js';
import { V } from '../src/util.js';

function game() {
  return {
    scene: new Scene(), scope: { o: [] }, gfx: { cam: { position: V(-12, 3, 0) } },
    water: { lv: () => 0 }, fx: { add() {}, ring() {}, splash() {} },
    audio: { s() {} }, cam: {}, newt: { x: 0, z: 0, yaw: 0, sp: 20 },
    add(o) { this.scene.add(o); this.scope.o.push(o); return o; }
  };
}

export function testShoal() {
  const result = [];
  for (const fps of [20, 30, 60]) {
    const g = game(), group = new Shoal(g), dt = 1 / fps;
    const who = { x: 0, z: 0, yaw: 0, sp: 18.5, metres: -34 };
    const mat = new Matrix4(), prev = V(), point = V();
    group.start(() => who);
    let frames = 0, height = 0, airborne = 0;
    while (who.metres < 120) {
      who.metres += dt * who.sp;
      who.z = -who.metres; g.gfx.cam.position.z = who.z - 4;
      group.update(dt);
      frames++;
      if (who.metres < 10 || who.metres > 60) continue;
      group.m.getMatrixAt(0, mat);
      point.setFromMatrixPosition(mat);
      if (!mat.elements.every(Number.isFinite) || point.x > -6 || mat.determinant() < 1)
        throw Error('Missing lead fish in the tracking shot');
      if (airborne && prev.distanceTo(point) > 22 * dt) throw Error('Fish jumped between frames');
      prev.copy(point);
      height = Math.max(height, point.y);
      airborne++;
    }
    if (height < 2.65 || height > 2.8 || !group.F.slice(0, 6).every(q => q.landed))
      throw Error('Incomplete leading wave');
    group.stop();
    for (let i = 0; i < fps * 5; i++) { group.update(dt); frames++; }
    if (group.m.visible || group.cr.m.visible) throw Error('Frozen splash after the flight');
    group.start(() => who);
    group.update(dt); group.stop(true);
    if (group.m.visible || group.cr.m.visible) throw Error('Flight visible after skip');
    for (const obj of g.scope.o) { obj.removeFromParent(); obj.geometry.dispose(); }
    if (g.scene.children.length) throw Error('Flight objects survived chapter cleanup');

    const ride = Object.assign(Object.create(Ride.prototype), {
      g, sSea: 60, sH0: 400, sFling: 650, sEye0: 1103, sEye1: 1570,
      sChase: 1640, N: 1900, on: true
    });
    ride.fish();
    const forward = V(0, 0, -1);
    let fan = 0;
    for (let i = 0; i < 12 * fps; i++) {
      ride.s = 1170 + g.newt.sp * i * dt; g.newt.z = -ride.s;
      ride.updateFish(dt, forward); frames++;
      if (ride.s > 1243 && ride.s < 1280) fan = Math.max(fan, ride.fm.count);
      for (let j = 0; j < ride.fm.count; j++) {
        ride.fm.getMatrixAt(j, mat);
        if (!mat.elements.every(Number.isFinite) || Math.abs(mat.elements[12]) < 6)
          throw Error('Flying fish drifted into the steering lane');
      }
    }
    if (fan !== 16) throw Error('Missed the moonlit cue');
    result.push({ fps, frames, height, fan });
  }
  return result;
}
