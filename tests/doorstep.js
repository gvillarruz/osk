// A single push-in on the sprout and the umbrella it makes from its leaves.
import { PerspectiveCamera } from 'three';
import { Game } from '../src/game.js';
import { Cam } from '../src/player.js';
import { sproutVisit } from '../src/doorstep.js';
import { V } from '../src/util.js';

export async function testDoorstep() {
  const runs = [];
  for (const [aspect, fps, variable = false] of [[16 / 9, 60], [9 / 16, 24], [16 / 9, 20], [9 / 16, 30, true]]) {
    const camera = new PerspectiveCamera(42, aspect, .01, 200), at = V(1.327, 12.66, 5.02);
    const last = V(), q = V(), cadence = [1 / 60, 1 / 30, 1 / 20], hits = [], props = new Set();
    let elapsed = 0, maxSpeed = 0, step, sprout, frames = 0, edge = 0, gap = 0;
    const g = {
      gfx: { cam: camera, focus() {}, invalidateView() {} }, input: { look: () => [0, 0] },
      cut: true, waits: [], shot: Game.prototype.shot,
      add(o) { props.add(o); if (o.name === 'doorstep-sprout') sprout = o; },
      drop(o) { props.delete(o); },
      each(fn) { return step = fn; },
      off(fn) { if (step === fn) step = null; },
      audio: { s(k) { if (k === 'pat') hits.push(elapsed); } },
      wait(seconds) {
        while (elapsed < seconds) {
          const dt = variable ? cadence[frames % cadence.length] : 1 / fps;
          elapsed += dt;
          step(dt);
          this.cam.update(dt);
          camera.updateMatrixWorld();
          sprout.updateMatrixWorld();
          if (frames++) maxSpeed = Math.max(maxSpeed, camera.position.distanceTo(last) / dt);
          last.copy(camera.position);
          const body = sprout.children[0];
          for (const tip of [V(), V(-.22, .33, 0), V(.22, .33, 0), V(0, .53, 0)]) {
            q.copy(tip).applyMatrix4(body.matrixWorld).project(camera);
            edge = Math.max(edge, Math.abs(q.x), Math.abs(q.y));
            if (!(q.z > -1 && q.z < 1)) throw Error('Sprout behind camera');
          }
          for (const side of [-1, 1]) {
            q.set(side * .078, -.025, -.035).applyMatrix4(body.matrixWorld);
            gap = Math.max(gap, Math.abs(q.y - at.y));
          }
        }
      }
    };
    g.cam = new Cam(g);
    await sproutVisit(g, at);
    if (props.size || step) throw Error('Left a visitor on the step');
    if (hits.length !== 3 || hits.some((t, i) => Math.abs(t - [1.08, 2.64, 4.87][i]) > .051))
      throw Error('Rain tap timing ' + hits);
    if (!(edge < .96 && gap < .003 && maxSpeed < .3))
      throw Error('Sprout framing, foot contact or camera speed ' + [edge, gap, maxSpeed]);
    runs.push({ fps, variable, frames, edge, gap, maxSpeed });
  }
  return runs;
}
