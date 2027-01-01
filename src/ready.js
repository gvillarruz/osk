// Getting things ready before they are needed. Every kind of surface has a small program that the graphics card must build before it can draw it, and every
// shape has to be sent over once. Left alone, that happens at the moment a thing first comes into view, and the picture stops while it does. Here it is all
// done ahead of time, behind a chapter card or a dark screen, a little in each frame.
import * as THREE from 'three';
const nap = ms => new Promise(r => setTimeout(r, ms)), drawable = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
const seen = new WeakMap(); // object -> material it was last rehearsed with
let busy = null;
// objs: things that are hidden for now but are going to be wanted (all their shapes go over too). Everything else in the world only gets one of each surface drawn
export function ready(g, objs = [], { ms = 9000, all = false } = {}) { const p = (busy || Promise.resolve()).then(() => go(g, objs, ms, all)).catch(e => console.warn('ready', e)); busy = p; return p; }
async function go(g, objs, ms, all) {
  const G = g.gfx, r = G.r, end = performance.now() + ms, rt = G.composer.renderTarget1, old = r.getRenderTarget(), tr = [G.scene, ...objs.filter(o => { let k = o; while (k.parent) k = k.parent; return k !== G.scene; })];
  // 1. Ask for every program at once. The card builds them side by side while the game goes on
  const sets = []; r.setRenderTarget(rt); try { for (const o of tr) sets.push(r.compile(o, G.cam, G.scene)); } finally { r.setRenderTarget(old); }
  const mats = new Set(sets.flatMap(s => [...s])); if (r.extensions.get('KHR_parallel_shader_compile')) while (mats.size && performance.now() < end) { for (const m of mats) { const p = r.properties.get(m).currentProgram; if (!p || p.isReady()) mats.delete(m); } if (mats.size) await nap(12); }
  // 2. Draw each of them once, in a corner nobody sees
  const list = [], one = new Map(), want = new Set(); for (const o of objs) o.traverse(m => { if (drawable(m)) want.add(m); });
  const size = m => (m.geometry?.attributes.position?.count || 4) * (m.isInstancedMesh ? m.count : 1), key = m => (Array.isArray(m.material) ? m.material : [m.material]).map(q => q.uuid).join() + (m.isInstancedMesh ? 'i' : '') + (m.isSkinnedMesh ? 's' : '') + (m.castShadow ? 'c' : '');
  G.scene.traverse(m => { if (!drawable(m) || !m.material || !m.geometry && !m.isSprite) return; if (seen.get(m) === m.material) return; if (want.has(m) || all && shown(m)) { list.push(m); return; } const k = key(m), q = one.get(k); if (!q || size(m) < size(q)) one.set(k, m); }); for (const m of want) if (!list.includes(m) && seen.get(m) !== m.material) list.push(m); list.push(...one.values());
  const S = new THREE.Scene(), lights = []; S.matrixWorldAutoUpdate = false; S.fog = G.scene.fog; S.environment = G.scene.environment; G.scene.traverseVisible(o => { if (o.isLight) lights.push(o); });
  const vp = rt.viewport.clone(), sc = rt.scissor.clone(), st = rt.scissorTest, au = r.shadowMap.autoUpdate; let i = 0;
  while (i < list.length && performance.now() < end) {
    const t = performance.now(), part = []; let n = 0; while (i < list.length && part.length < 14 && n < 160000) { const m = list[i++]; n += size(m); part.push(m); }
    const was = part.map(m => [m.visible, m.frustumCulled, m.children, m.isInstancedMesh ? m.count : 0]); part.forEach(m => { m.visible = true; m.frustumCulled = false; m.children = []; if (m.isInstancedMesh && !m.count) m.count = 1; seen.set(m, m.material); });
    S.children = [...lights, ...part]; rt.viewport.set(0, 0, 8, 8); rt.scissor.set(0, 0, 8, 8); rt.scissorTest = true; r.shadowMap.autoUpdate = true;
    try { const o2 = r.getRenderTarget(); r.setRenderTarget(rt); r.render(S, G.cam); r.setRenderTarget(o2); } catch (e) { console.warn('ready', e); }
    part.forEach((m, k) => { [m.visible, m.frustumCulled, m.children] = was[k]; if (m.isInstancedMesh) m.count = was[k][3]; }); rt.viewport.copy(vp); rt.scissor.copy(sc); rt.scissorTest = st; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = true;
    if (performance.now() - t > 5) await nap(0);
  }
  S.children = [];
}
const shown = m => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; };
// Things built early and kept out of the way until their moment: out of sight, and nothing bumps into them
export class Kept {
  constructor(g, make) { const S = g.scope, n = S.o.length, c = S.c.length; this.it = make(); this.o = S.o.slice(n); this.c = S.c.slice(c); this.vis = this.o.map(o => o.visible); this.on = this.c.map(q => q.on); for (const o of this.o) o.visible = false; for (const q of this.c) q.on = false; }
  show() { if (this.up) return this.it; this.up = true; this.o.forEach((o, i) => { o.visible = this.vis[i]; }); this.c.forEach((q, i) => { q.on = this.on[i]; }); return this.it; }
}
