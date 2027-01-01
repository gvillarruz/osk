// Exercise the actual frog, shoe mesh, camera and shot clock without WebGL.
import { PerspectiveCamera, Raycaster } from 'three';
import { Game } from '../src/game.js';
import { Cam } from '../src/player.js';
import { frogVisit } from '../src/doorstep.js';
import { emptyShoes } from '../src/people.js';
import { V } from '../src/util.js';

export async function testFrog() {
  const runs = [];
  for (const [aspect, fps] of [[16 / 9, 60], [9 / 16, 24]]) {
    const floor = 12.66, dt = 1 / fps, camera = new PerspectiveCamera(42, aspect, .01, 200);
    const [shoe] = emptyShoes('tansy');
    shoe.position.set(1.572, floor, 4.97);
    shoe.rotation.y = Math.PI - .05;
    const ray = new Raycaster(V(), V(0, -1, 0)), q = V(), contacts = [], peaks = [];
    let frog, step, frames = 0, peak = 0, edge = 0, gap = 0, perched = 0;
    const g = {
      gfx: { cam: camera, focus() {}, invalidateView() {} }, input: { look: () => [0, 0] },
      cut: true, shot: Game.prototype.shot, camFn: Game.prototype.camFn,
      add(o) { if (o.name === 'doorstep-frog') frog = o; },
      each(fn) { step = fn; },
      audio: { s(k) {
        if (k !== 'pat' && k !== 'squish') return;
        contacts.push(k);
        peaks.push(peak);
        peak = 0;
      } },
      wait(seconds) {
        for (let i = 0; i < seconds * fps; i++) {
          step(dt);
          this.cam.update(dt);
          camera.updateMatrixWorld();
          frog.updateMatrixWorld();
          frames++;
          peak = Math.max(peak, frog.position.y - floor);
          // Keep all joints in frame, including hind feet at full extension.
          for (const b of frog.children) if (b.isBone) {
            q.setFromMatrixPosition(b.matrixWorld).project(camera);
            edge = Math.max(edge, Math.abs(q.x), Math.abs(q.y));
            if (!(q.z > -1 && q.z < 1)) throw Error('Frog behind camera');
          }
          const onShoe = contacts.length === 3;
          if (onShoe) {
            // Include the squash and rebound, then sample the close-up.
            if (perched++ > fps / 2 && frames % 10) continue;
          }
          shoe.updateMatrixWorld();
          for (const name of ['foreL', 'foreR', 'hindL', 'hindR']) {
            const foot = frog.getObjectByName(name);
            for (const toe of [-1, 0, 1]) {
              q.set(.025 * toe, -.014, .041 - .010 * toe * toe).applyMatrix4(foot.matrixWorld);
              let y = floor;
              if (onShoe || Math.abs(q.x - shoe.position.x) < .05) {
                ray.ray.origin.set(q.x, floor + .2, q.z);
                const hit = ray.intersectObject(shoe, false)[0];
                if (onShoe && !hit) throw Error('Frog toe overhangs shoe');
                if (hit) y = hit.point.y;
              }
              // Feet may lift during a hop, but must clear the surface.
              if (onShoe || frog.position.y <= floor + .0001) gap = Math.max(gap, Math.abs(q.y - y));
              else if (q.y < y - .001) throw Error('Frog toe clips on approach');
            }
          }
        }
      }
    };
    g.cam = new Cam(g);
    await frogVisit(g, floor, shoe);
    if (contacts.join() !== 'squish,squish,pat' || !(peaks[0] > .11 && peaks[1] > .07 && peaks[2] > .14))
      throw Error('Missing frog hop or landing ' + peaks);
    if (!(edge < .96 && gap < .003 && perched > 2 * fps)) throw Error('Frog framing or contact ' + [edge, gap, perched]);
    runs.push({ fps, frames, peaks, edge, gap });
  }
  return runs;
}
