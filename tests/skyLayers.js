import { Group, Mesh, Scene } from 'three';
import { CloudSea } from '../src/cloudsea.js';

// Normal descent and switching cutscenes mid-flight must both restore
// the valley, including objects that use more than one render layer.
export function testSkyLayers() {
  const scene = new Scene(), dome = new Mesh(), valley = new Mesh();
  const g = { scene, sky: { dome } };
  const sea = { g, m: new Group(), puffs: { m: new Group() }, y0: 100, world: CloudSea.prototype.world };
  const sky = dome.material;
  valley.layers.mask = 5;
  scene.add(dome, valley);
  for (const skip of [false, true]) {
    scene.add(sea.m);
    sea.world(false);
    if (valley.layers.mask || !dome.layers.mask || dome.material !== sky) throw Error('Unexpected sky or valley');
    if (skip) scene.remove(sea.m);
    else sea.world(true);
    if (valley.layers.mask !== 5 || sea.hid) throw Error('Missing valley on exit');
    scene.remove(sea.m);
  }
  return { frames: 0 };
}
