// End the flight normally, then leave via the cutscene picker mid-turn.
// Both exits must put the original sky and every hidden layer back.
import { Scene, Group, Mesh, Color, ShaderMaterial } from 'three';
import { V } from '../src/util.js';
import { CloudSea } from '../src/cloudsea.js';
import { aboveClouds } from '../src/wonder.js';

export function testWonder() {
  const scene = new Scene(), dome = new Mesh(), valley = new Mesh(), callbacks = new Set();
  const original = dome.material = new ShaderMaterial();
  const light = { fog: new Color(), fogS: new Color(), sunC: new Color(), hs: new Color(), hg: new Color() };
  const sky = {
    dome, cur: light, u: {},
    clone: p => Object.fromEntries(Object.entries(p).map(([k,c]) => [k, c.clone()])),
    apply(p) { this.applied = p; }
  };
  const g = { scene, sky, gfx: { cam: { aspect: 16 / 9 } }, each(f) { callbacks.add(f); return f; }, off(f) { callbacks.delete(f); } };
  const sea = { g, m: new Group(), puffs: { m: new Group() }, y0: 100, world: CloudSea.prototype.world };
  const check = (v, msg) => { if (!v) throw Error(msg); };
  dome.renderOrder = -10;
  valley.layers.mask = 5;
  scene.add(dome, valley);
  let frames = 0, pattern;
  for (const skip of [false, true]) {
    scene.add(sea.m);
    sea.world(false);
    const leave = aboveClouds(g, sea, V(92, 118, -418), V(.909, 0, -.416), V(.416, 0, .909));
    check(!valley.layers.mask && sky.applied !== light && dome.material !== original, 'Sky did not take over');
    const resources = new Set([dome.material]);
    const sample = [];
    sea.m.traverse(o => {
      if (!o.geometry) return;
      resources.add(o.geometry);
      resources.add(o.material);
      for (const a of Object.values(o.geometry.attributes)) {
        check(a.count > 0 && a.array.every(Number.isFinite), 'Invalid sky geometry');
      }
      sample.push(o.geometry.attributes.position.count, ...o.geometry.attributes.position.array.slice(0, 12));
    });
    const layout = JSON.stringify(sample);
    check(sample.length && (!pattern || pattern === layout), 'Sky changed layout on replay');
    pattern = layout;
    let released = 0;
    for (const r of resources) r.addEventListener('dispose', () => released++);
    const dt = skip ? 1/30 : 1/60;
    for (let i = 0; i < 120; ++i) {
      for (const f of callbacks) f(dt);
      frames++;
      check(Math.abs(dome.material.uniforms.flight.value - (i+1)*dt) < 1e-6, 'Sky clock drifted');
    }
    if (skip) scene.remove(sea.m);
    else leave();
    check(sky.applied === light && sky.cur === light && dome.material === original && dome.renderOrder === -10, 'Valley sky lost');
    check(valley.layers.mask === 5 && !callbacks.size && !sea.m.children.length, 'Stale flight state');
    leave();
    scene.remove(sea.m);
    check(released === resources.size, 'Sky resources leaked or disposed twice');
  }
  return { frames };
}
