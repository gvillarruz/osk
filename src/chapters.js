import { outlook } from './outlook.js';
import { circleStep, danceMarks, joinHands } from './rainHands.js';
import { confide } from './secret.js';
import { gatherHem } from './limbs.js';
import { WIND_BEATS } from './audio.js';
import { SCENT } from './flora.js';
// The story: seven chapters, then free roam. The fourth is in aloft.js and the seventh in lost.js.
import { Nose } from './nose.js';
import * as THREE from 'three';
import { Drench } from './drench.js';
import { Wildwood } from './wildwood.js';
import { chat } from './aloft.js';
import { tooBig, minding, flyover, ferryBank } from './staying.js';
import { rescueHug, familyHug } from './embrace.js';
import { elementBack, saltGlass } from './elements.js';
import { toon, mesh, place, cyl, box, ball, merge, paint, tube, glowSprite, tex, U, canvas } from './gfx.js';
import { V, clamp, lerp, smooth, hyp, polyDist, ease, TAU, damp, dampAng, angDiff, col, rng } from './util.js';
import { heightAt, PLACES, PATHS } from './terrain.js';
import { leafGeo, VEIN } from './osk.js';
import { Kept } from './ready.js';
import { lotus, lilyPad, lilyMat, rockGeo, rockMat, rootMat, barkMat, leafMat, plainMat, canopy, arch } from './flora.js';
import { brolly, furled } from './people.js';
import { Moths } from './creatures.js';
import { DRAFT } from './newt.js';
import { Ride } from './river.js';
import { RayFlock } from './skyray.js';
import { hangLantern, swingLantern } from './boarding.js';
import { thankMorrow } from './farewell.js';
import { peep } from './peep.js';
import { fwd } from './player.js';
import { DROP, MOTH } from './ui.js';
import { pondKit } from './pond.js';
import { lotusLeap } from './lotusLeap.js';
import { POND_WINDS } from './wind.js';
import { Course, rings3 } from './course.js';
import { clouds, thread } from './aloft.js';
import { firstMoth } from './lost.js';
import { withering } from './barren.js';
import { limber, sink, scoot, curl, riseFromSeat } from './settle.js';
import { Hide } from './hide.js';
import { Thicket, wingRoof } from './shelter.js';
import { spiders } from './spiders.js';
import { cheer, stove, bench, bowl, reassureJuniper, SEAT } from './home.js';
import { keep } from './memory.js';
import { lastSummer, thisSummer, ALLOFIT, flat } from './field.js';
const along = (pts, t) => { const n = pts.length - 1, k = Math.min(n - 1, t * n | 0), f = t * n - k; return [lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f)]; };
const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const show = (a, on = true) => { a.p.root.visible = on; return a; };

// Long before anyone sees it, its shadow comes over: a pair of great wings sliding along the ground, and nothing in the sky to match
function overhead(g, a, b, dur, { s = 1, k = .85, at } = {}) {
  let t = 0; const yw = Math.atan2(-(b.x - a.x), -(b.z - a.z)), f = g.each(dt => { t += dt / dur; if (t >= 1) { U.uMoth.value.w = g.dread = 0; g.off(f); return; } U.uMoth.value.set(lerp(a.x, b.x, t), lerp(a.z, b.z, t), 22 * s, k * smooth(0, .12, t) * smooth(1, .88, t)); U.uMothA.value.set(yw, .72 + .32 * Math.cos(t * dur * 1.7)); g.dread = .34 * U.uMoth.value.w * smooth(44 * s, 12 * s, hyp(U.uMoth.value.x - (at ? at.x : g.pl.pos.x), U.uMoth.value.y - (at ? at.z : g.pl.pos.z))); }); return { at: () => V(lerp(a.x, b.x, t), 0, lerp(a.z, b.z, t)) };
}
// 1 ------------------------------------------------------------------------------------
// A gust plays the same five notes at both doorways. Drive the swinging
// bells and the sound together so skipping a scene cancels the remaining notes.
async function windTune(g, bells) {
  const strokes = [0, 1, 2, 2, 1];
  for (let beat = 0; beat < WIND_BEATS.length && !g.skipping; beat++) {
    const n = strokes[beat];
    bells[n].ring = 1;
    g.audio.s('chime', { beat, pan: (n - 1) * .34, v: .80 });
    await g.wait(WIND_BEATS[beat]);
  }
}

async function newHome(g) {
  if (!g.noField) await lastSummer(g); else if (g.noField === 'this') await thisSummer(g);
  const { pl, juni, b } = g, Y = 12.6; g.sky.set('sunny'); g.audio.play('home'); pl.put(-1.2, 12, 10.5, 0); show(juni).put(1.6, 12, 10.9, .2); juni.yaw = .2;
  const mk = (w, h, d, x, z, axis, min, max, o, label) => { o.position.set(x, Y + h / 2, z); g.scene.add(o); const col = g.phys.add({ t: 'b', x, y: Y + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, c: 1, s: 0, yaw: 0, dyn: true, cam: false }); const p = { o, col, axis, min, max, w, d, label }; g.pushables.push(p); return p; };
  const ward = mk(.8, 2.3, 1.75, -5.42, -1.45, 'z', -3.42, .50, b.wardrobe(), 'wardrobe'), trunk = mk(1.05, .95, 1.1, -5.25, .62, 'x', -5.25, -2.2, b.trunk(1.05, .95, 1.1), 'travel trunk'), crate = mk(1, 1, 1, -3.95, .62, 'z', .62, 3.1, b.crate(1, 1, 1), 'crate');
  for (const [x, z, w, h] of [[2.2, -3.6, .9, .8], [1.4, -3.9, .7, .6], [2.15, -3.6, .6, .55, .8], [-1.6, 3.6, .8, .7]]) { const o = b.crate(w, h, w, ['#e2b27c', '#d99f72'][x > 2 ? 0 : 1]); const up = w === .6 ? .8 : 0; o.position.set(x, Y + h / 2 + up, z); g.add(o); if (!up) g.col(g.phys.box(x, Y + h / 2, z, w, h, w, 0, { cam: false })); }
  g.add(mesh(place(merge([box(.24, .006, .32, '#fff8e4'), ...[-.115, -.085, -.060, -.035, -.010, .015, .040, .065, .105].map((z, i) => place(box([.09, .18, .17, .18, .15, .18, .17, .11, .08][i], .002, .007, '#5a4a78'), [-.05, 0, -.005, 0, -.015, 0, -.005, -.035, .05][i], .0036, z)), place(ball(.012, '#e0604f', 8, 6), -.075, .003, .115, 0, 0, 0, 1, .3, 1)]), 3.28, 13.166, -.86, 0, 1.35), plainMat)); const s0 = g.sprouts[0];
  await g.intro(0, 'A New Home', 'Sunny afternoon'); g.fade(0, 1.6);
  await g.scene_(async () => {
    g.shot(V(58, 38, 62), V(0, 14, 0), V(26, 21, 29), V(0, 14.5, 2), 7);
    // Keep the avenue and all three garden cherries in 3D from the first frame.
    // The next camera cut replaces the shot and releases the fixed detail.
    const approach = g.cam.shot;
    approach.floraAnchor = approach.p1.clone().lerp(approach.l1, .5);
    await g.wait(6.2);
    await g.shot(V(-3.6, 13.6, 14.4), V(.3, 12.9, 10.4), V(-2.6, 13.4, 13.7), V(.4, 13, 10.4), 1.2); juni.pose = 'point';
    juni.p.setFace('mask'); await g.say('Juniper', 'There it is. Gran’s mill house. The wheel still turns.', 'happy'); juni.pose = 'idle'; juni.face(pl.pos); pl.face(juni.pos);
    await g.say('Tansy', 'And we get to STAY! Not just the summer. Mum and Dad are coming for the snow!', 'joy');
    await g.say('Juniper', 'The snow. That’s a long way off.', 'mask');
    await g.say('Tansy', 'Is Gran in?', 'happy');
    await g.say('Juniper', 'She’s at the lighthouse, lighting the moon-moths home.', 'calm');
    await g.say('Tansy', 'What if one gets lost?', 'worry');
    await g.say('Juniper', 'Gran says one did, once.', 'low');
    await g.wait(.35);
    await g.say('Juniper', 'That’s why we have our rule. When somebody’s lost, you put a light on, and you whistle.', 'soft');
    const eaves = V(-1.25, 14.90, 6.59);
    pl.face(eaves); juni.face(eaves);
    g.shot(V(-.55, 14.28, 9.1), eaves, V(-1.12, 14.49, 8.59), eaves, 3.9, ease.io, 44, 41);
    await g.wait(.32);
    await windTune(g, b.porchChimes);
  }, 'mill-house');
  g.cam.behind(0, .2); juni.face(pl.pos); g.spark.set(.88); juni.p.glad = .35; g.ui.hint(g.input.mode === 'touch' ? 'Left thumb to walk, right thumb to look. Push the stick further to run.' : '{move} to walk, move the mouse to look, {run} to run', 8);

  juni.auto = () => juni.follow(V(1.6, 12, 8.2), .016, 1);
  await spiders(g, Y);
  g.goal('Read Gran’s note', 'It’s on the table', V(3.3, 13.3, -.9), 'She’s at the lighthouse until the moths are home');
  await g.press_('Read Gran’s note', V(3.2, 12.6, -.9), 2.1); g.audio.s('good');
  await g.scene_(async () => {
    pl.put(2.46, 12.85, -.78, -Math.PI / 2);
    pl.yawT = pl.yaw;
    pl.pose = 'kneel';
    pl.p.gaze = V(3.28, 13.16, -.86);
    g.shot(V(4.55, 14.0, -1.75), V(2.75, 13.42, -.80), V(4.15, 13.85, -1.55), V(2.75, 13.45, -.80), 14, ease.io, 44, 38);
    await g.lines([
      ['Gran', '“My dears. Soup’s on the stove. I’ll be at the light until the last moth is home. Leave a lamp in the window after dark, my loves.”'],
      ['Gran', '“The red umbrella by the door is Tansy’s now. It was Juniper’s when she was small. Hold on tight if the wind gets up!”'],
      ['Gran', '“If you hear scratching behind the wardrobe, don’t mind it. They were here first.”'],
      ['Gran', '“Juniper, my love. There’s no hurry about anything. Gran.”']
    ]);
    // Turn to Juniper before standing, so the answer and the change
    // of expression read in the same direction across the camera cut.
    pl.p.gaze = juni.pos.clone().add(V(0, 1.23, 0));
    pl.face(juni.pos);
    g.shot(V(3.76, 13.69, 1.19), V(2.50, 13.46, -.78), V(3.25, 13.66, .94), V(2.46, 13.46, -.78), 2.7, ease.io, 44, 41);
    pl.p.setFace('calm');
    await g.say('Tansy', 'No hurry about what?', 'calm');
    await g.wait(.6);
    await g.say('Juniper', 'Nothing. …Soup.', 'mask');
    await g.wait(.3);
    g.shot(g.gfx.cam.position.clone(), V(2.46, 13.46, -.78), V(3.06, 13.91, .72), V(2.46, 13.79, -.78), 1.1, ease.io, 41, 37);
    pl.pose = 'idle';
    await g.wait(.33);
    await g.say('Tansy', 'Gran gave me an umbrella! My very own!', 'joy');
    pl.p.gaze = null;
  }, 'note');
  await umbrella(g, Y); await cheer(g, Y);
  await g.scene_(async () => { pl.put(1.15, Y, 4.9, 0); pl.yaw = pl.yawT = 0; pl.to(V(-.6, Y, 1.3), 4.2); g.shot(V(-3.6, Y + 1.35, -1.2), V(-.3, Y + .7, 2.4), V(-3.3, Y + 1.25, -.9), V(-.5, Y + .75, 1.5), 2.6, ease.io, 48, 44); await g.wait(1.4); g.audio.s('sprout', { pan: -.7 }); pl.p.play('startle', { any: true }); await g.say('Tansy', 'Wait. What was that?', 'wow'); await peep(g, s0, Y);
    g.shot(V(-3.0, Y + 1.0, .45), V(-.7, Y + .86, 1.25), V(-2.6, Y + .98, .55), V(-.7, Y + .88, 1.25), 3, ease.io, 40, 36); pl.goal = null; pl.face(V(-5.4, Y, -2.2)); pl.p.setFace('wow'); await g.wait(.7); pl.p.play('shake', { any: true }); await g.say('Tansy', 'It had LEAVES on its HEAD!', 'joy'); g.shot(V(-1.6, Y + 1.75, .9), V(-5.2, Y + .85, -1.5), V(-2.0, Y + 1.7, .5), V(-5.3, Y + .85, -1.5), 4, ease.io, 48, 44); await g.say('Tansy', 'It went behind the wardrobe. There has to be a way through.', 'happy'); }, 'peep');
  g.goal('Uncover the passage', 'Slide the wardrobe to either side', () => V(ward.o.position.x, 13.4, ward.o.position.z), 'Somebody small is living behind the wardrobe'); g.once('grab', 'Stand by a box and press {act} to take hold. Then walk to push or pull it.');
  ward.off = .12;
  for (const p of g.pushables) p.it = g.use('Take hold of the ' + p.label, () => p.o.position.clone().setY(Y), () => { pl.takeHold(p); }, p === ward ? 1.75 : 1.6, { if: () => pl.pos.y <= Y + .45 && pl.pos.x > -5.9 });
  // The way is open when enough of the hole shows on either side of the wardrobe. She keeps hold of it, and it can still be moved afterwards
  const open = () => ward.o.position.z > -.06 || ward.o.position.z < -2.80;
  let stuck = 0, shut = false; g.each(dt => { if (open()) { stuck = 0; shut = false; return; } stuck += dt; if (stuck > 45) { stuck = 0; g.ui.hint('The wardrobe slides both ways along the wall. To go left, move the crate, then pull the trunk out of the way.', 9); } });
  await g.until(open); g.audio.s('big'); g.each(() => { if (open()) shut = false; else if (!shut) { shut = true; g.ui.hint('The wardrobe is over the passage again. Slide it aside.', 5); } }); g.goal('Crawl through the passage', '', V(-9.9, 12.6, -1.45), 'See where the little one went'); g.ui.hint('Hold {crouch} to crouch and crawl', 7); s0.root.visible = true; s0.pos.set(-7.4, Y, -1.45); s0.speed = 2.4; s0.target = V(-12, 12, -2);
  // Out of sight beyond the wardrobe, Juniper has left the front step.
  // Release the seated pose here so both the race and a direct scene jump
  // enter the actor's normal walk cycle.
  juni.auto = null;
  juni.held = false;
  juni.pose = 'idle';
  juni.st = {};
  juni.yawT = 1.2;
  juni.put(-12.9, null, -.31, juni.yawT);
  await g.until(() => pl.pos.x < -9.7 && pl.pos.x > -30); for (const p of g.pushables) p.it.off(); pl.grab = null;
  const oak = V(PLACES.gate[0], PLACES.gate[2], PLACES.gate[1]);
  const group = g.sprouts.slice(0, 5), patch = g.at(-14.3, -7.5);
  group.forEach((s, i) => {
    s.root.visible = true;
    s.target = null; // clear the first sprout's run behind the wardrobe
    s.hop = s.ph = s.joy = 0;
    s.pos.copy(g.at(patch.x + (i % 2 ? -.38 : .18), patch.z + (i - 2) * .65));
    s.root.rotation.y = yawTo(s.pos, V(-11.1, 0, -5.8));
    s.speed = 6;
  });
  await g.scene_(async () => {
    pl.put(-11.3, null, -1.5, 1.4);
    pl.face(patch); juni.face(patch);
    // Look up the gap between the bamboo and the race path. The cherry
    // tree and hydrangeas are behind the left edge of the camera here.
    // Part the tall grass once for the whole group, including their feet.
    flat(patch.x, patch.z, 3.35);
    const focus = patch.clone().add(V(0, .25, 0));
    await g.shot(patch.clone().add(V(4.28, 1.82, .94)), focus,
      patch.clone().add(V(3.16, 1.09, .46)), focus, 2, ease.io, 48, 42);
    g.audio.s('sprout');
    const hops = group.map((s, i) => g.later(.01 + i * .075, () => { s.joy = .87; }));
    await g.lines([['Tansy', 'Juni, LOOK! They’ve got leaves on their heads!', 'joy'], ['Juniper', 'How did you get out here? I was only… oh. Oh, hello.', 'wow']]);
    g.audio.s('sprout');
    hops.forEach(h => g.off(h)); // a skip can interrupt the stagger
    group.forEach((s, i) => { s.joy = 0; s.target = g.at(-30 - i * 2, -24 - i); });
    await g.wait(.7);
    juni.face(pl.pos); pl.face(juni.pos);
    flat(0, 0, 0, 0);
    const pair = pl.pos.clone().lerp(juni.pos, .5).add(V(0, .82, 0));
    await g.shot(pair.clone().add(V(-2.9, .30, -3.6)), pair, pair.clone().add(V(-2.6, .24, -3.15)), pair, 1);
    await g.lines([['Tansy', 'They want us to follow! Race you to the oak gate!', 'joy'], ['Juniper', '…All right. Just to the gate.', 'mask']]);
  }, 'sprouts');
  // Race through the wildflowers
  const start = g.at(-10.5, -10.5); g.goal('Race Juniper to the oak gate', 'Meet her at the ribbon', start, 'That’s where the sprouts are going'); juni.auto = null; juni.to(g.at(-12.2, -10), 5);
  const arches = [.0, .22, .43, .64, .84].map((t, i) => { const [x, z] = along(PATHS.meadow, t), [x2, z2] = along(PATHS.meadow, Math.min(1, t + .03)); const y = heightAt(x, z), a = Math.atan2(-(x2 - x), -(z2 - z)), o = new THREE.Group(); for (const q of [-2, 2]) g.col(g.phys.cyl(x + q * Math.cos(a), y - .5, z - q * Math.sin(a), .09, 3.3, { cam: false })); o.position.set(x, y, z); o.rotation.y = a; const l = [place(cyl(.05, .06, 2.9, 7, '#8a5a3c'), -2, 1.4, 0), place(cyl(.05, .06, 2.9, 7, '#8a5a3c'), 2, 1.4, 0), tube([V(-2, 2.75, 0), V(0, 2.35, 0), V(2, 2.75, 0)], .025, '#fff3d8', 12, 5)]; for (let k = 0; k < 9; k++) { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute([-.16, 0, 0, .16, 0, 0, 0, -.36, 0], 3)); s.computeVertexNormals(); const u = (k + .5) / 9; l.push(place(paint(s, ['#d8553f', '#f0b95a', '#6fa3a8', '#fff3d8'][k % 4]), -2 + u * 4, 2.74 - Math.sin(u * Math.PI) * .38, 0)); } o.add(mesh(merge(l), toon({ key: 'iv', vc: true, side: THREE.DoubleSide, back: .6 }))); g.add(o); return { p: V(x, y, z), i }; });
  await g.near(start, 3); await g.scene_(async () => { pl.put(-9.4, null, -10.6, yawTo(pl.pos, arches[1].p)); juni.put(-11.4, null, -9.4, yawTo(juni.pos, arches[1].p)); pl.yaw = juni.yaw = yawTo(arches[0].p, arches[1].p); pl.yawT = juni.yawT = pl.yaw; const f = fwd(pl.yaw), pair = pl.pos.clone().lerp(juni.pos, .5).add(V(0, .85, 0));
    await g.shot(pair.clone().addScaledVector(f, 4.1).add(V(0, .35, 0)), pair,
      pair.clone().addScaledVector(f, 3.75).add(V(0, .25, 0)), pair, .6); pl.p.play('mark', { any: true }); pl.p.setFace('joy'); juni.p.setFace('soft'); await g.wait(.6); await g.say('Tansy', 'Ready… steady…', 'joy'); pl.p.stop(); await g.say('Tansy', 'GO!', 'joy'); }, 'oak-race'); g.spark.to(1, 6); g.glee = true;
  g.cam.behind(pl.yaw, .2); g.once('sprint', (g.input.mode === 'touch' ? 'Push the stick further' : 'Hold {run}') + ' to sprint, {jump} to jump. Press {jump} again in the air to open your umbrella and float.'); let next = 1, t = 0; const J = { t: 0 }; juni.auto = dt => { const v = lerp(1, .22, smooth(.50, .68, J.t)); J.t = Math.min(.80, J.t + dt * .060 * v); const [x, z] = along(PATHS.meadow, Math.min(1, J.t + .012)); juni.goal = J.t < .80 ? { t: V(x, 0, z), speed: lerp(1.5, 6.1, (v - .22) / .78), time: 0 } : null; juni.st = v < .4 ? { trail: { L: 1, R: 0 } } : {}; if (v < .8) juni.p.setFace('low'); }; const race = g.each(dt => { t += dt; g.ui.sub(next < 5 ? `Ribbon ${next} of 5 · ${t.toFixed(1)} s` : `To the gate · ${t.toFixed(1)} s`); if (next < 5 && hyp(pl.pos.x - arches[next].p.x, pl.pos.z - arches[next].p.z) < 3.4) { g.audio.s('collect', { n: next * 2 }); g.fx.burst(arches[next].p.clone().add(V(0, 2, 0)), 20, [1.4, .9, .4]); next++; } }); g.goal('Race Juniper to the oak gate', '', () => next < 5 ? arches[next].p.clone().add(V(0, 2, 0)) : oak);
  await g.until(() => next >= 5 && hyp(pl.pos.x - oak.x, pl.pos.z - oak.z) < 6); g.glee = false; g.off(race); g.audio.s('big');
  juni.auto = null; juni.goal = null; juni.st = {}; await g.scene_(async () => { const me = g.at(-87, -59.8), jf = g.at(-78.3, -54.5), je = g.at(-85.7, -60.7), bk = yawTo(me, jf), bf = fwd(bk), bs = V(-bf.z, 0, bf.x); pl.put(me.x, null, me.z, bk + Math.PI); pl.yaw = pl.yawT = bk + Math.PI; juni.yawT = yawTo(jf, je); juni.put(jf.x, null, jf.z, juni.yawT); juni.p.setFace('low'); pl.p.setFace('joy'); group.forEach((s, i) => { s.pos.copy(g.at(-90 - i * .6, -61.5 - (i % 3) * .7)); s.root.visible = true; s.target = null; }); g.shot(me.clone().addScaledVector(bf, -2.7).addScaledVector(bs, .5).add(V(0, .85, 0)), me.clone().add(V(0, .85, 0)), me.clone().addScaledVector(bf, -2.3).addScaledVector(bs, .5).add(V(0, .8, 0)), me.clone().add(V(0, .92, 0)), 3.4, ease.io, 48, 44); pl.pose = 'cheer'; g.fx.burst(me.clone().add(V(0, 1.2, 0)), 34, [1.5, 1.1, .6], 3.6, .07); await g.wait(.8); await g.say('Tansy', 'I won! I WON! Juni, did you SEE?', 'joy');
    // She turns round. Juniper is still coming up the slope, walking.
    pl.pose = 'idle';
    pl.yawT = bk;
    // Sweep one hand through the grass, keeping the other clear of the coat.
    juni.st = { trail: { L: 1, R: .46 } };
    const arrival = juni.to(je, 1.78);
    // Shorten the last two steps uphill before pivoting towards Tansy.
    const slow = g.each(() => {
      if (juni.goal) juni.goal.speed = lerp(.44, 1.78, smooth(.18, 1.34, juni.pos.distanceTo(je)));
    });
    g.shot(me.clone().addScaledVector(bf, -2.3).addScaledVector(bs, -.75).add(V(0, 1.25, 0)),
      jf.clone().add(V(0, .8, 0)), me.clone().addScaledVector(bf, -1.9).addScaledVector(bs, -.65).add(V(0, 1.18, 0)),
      je.clone().add(V(0, .85, 0)), 5.4, ease.io, 46, 40);
    pl.p.setFace('happy');
    await g.wait(1.5);
    pl.p.setFace('calm');
    g.audio.level(.45, 2);
    g.spark.to(.85, 4);
    await g.wait(2.4);
    await g.say('Tansy', '…You stopped running.', 'worry');
    // The player can advance the line early. Finish the walk before turning.
    await arrival;
    g.off(slow);
    juni.st = {};
    juni.p.setFace('mask');
    juni.face(me);
    pl.face(juni.pos);
    await g.wait(.30);
    g.shot(V(-83.6, 19.35, -57.9), V(-86.3, 18.75, -60.2), V(-84.0, 19.25, -58.2), V(-86.3, 18.78, -60.2), 14, ease.io, 42, 38); await g.wait(.2); await g.say('Juniper', 'You’re too quick for me now.', 'mask'); await g.say('Tansy', 'But you ALWAYS win.', 'worry'); juni.p.setFace('low'); await g.wait(1.4); await g.say('Tansy', 'Again tomorrow? And the day after? And every single day?', 'happy'); await g.wait(.5); await g.say('Juniper', '…Tomorrow. Yes.', 'mask'); g.audio.level(1, 1.5);
    {
      const out = V(-40, 0, -34);
      const n = out.clone().sub(juni.pos).setY(0).normalize(), sd = V(-n.z, 0, n.x);
      g.audio.level(.12, .5);
      g.audio.s('gale', { v: .3 });
      const o = overhead(g, V(-34, 0, -30), V(-150, 0, -98), 8.4, { s: .8, k: .95 });
      pl.face(out);
      juni.face(out);
      pl.p.setFace('wow');
      juni.p.setFace('worry');
      const see = g.each(() => { const q = o.at(); pl.p.gaze = juni.p.gaze = V(q.x, 46, q.z); });
      // Tansy steps closer as the shadow passes. Frame their actual marks.
      g.shot(V(-92, 74, -36), V(-76, 16, -55), V(-97, 66, -40), V(-82, 16, -58.5), 3.5, ease.io, 50, 46);
      await g.wait(.55);
      const beside = juni.pos.clone().addScaledVector(sd, .58).addScaledVector(n, .20);
      const step = pl.to(beside, 1.26).then(() => pl.face(out));
      await Promise.all([step, g.wait(2.75)]);
      g.audio.level(.5, 3);
      const m = pl.pos.clone().lerp(juni.pos, .5);
      const y = pl.pos.y + .95; g.shot(m.clone().addScaledVector(n, 3.1).addScaledVector(sd, .8).setY(y - .22), m.clone().setY(y + .10), m.clone().addScaledVector(n, 2.6).addScaledVector(sd, .6).setY(y - .10), m.clone().setY(y + .08), 12, ease.io, 40, 37); await g.wait(3.6); g.off(see); pl.p.gaze = juni.p.gaze = V(-120, 34, -84); await g.wait(.4); await g.lines([['Tansy', 'Brr. It went all cold.', 'worry'], ['Juniper', 'Only a cloud.', 'calm'], ['Tansy', 'Clouds don’t have wings.', 'wow']]); await g.wait(.5); pl.p.gaze = juni.p.gaze = null; g.audio.level(1); }
    group.forEach((s, i) => { s.speed = 2.6; s.target = g.at(-97 - i * .7, -66.5 - (i % 2) * .5); }); g.audio.s('sprout'); { const hole = V(-96, 0, -65); pl.yawT = yawTo(pl.pos, hole); juni.yawT = yawTo(juni.pos, hole); } await g.shot(V(-87.4, 20.1, -58.2), V(-94.5, 18.9, -64.2), V(-89.2, 19.8, -59.6), V(-95.5, 19.0, -65), 2.8, ease.io, 48, 44); group.forEach(s => s.root.visible = false); g.shot(V(-90.6, 20.1, -62.6), V(-86.2, 19.0, -61.1), V(-90.1, 19.9, -62.4), V(-86.2, 18.95, -61.1), 9, ease.io, 42, 38); await g.lines([['Tansy', 'They went under the roots. All of them. I think they want to show us something!', 'wow'], ['Juniper', 'You go. I’ll walk round and meet you at the pond.', 'mask'], ['Tansy', 'Promise?', 'worry'], ['Juniper', 'Promise. Whistle if you need me.', 'soft']]); await g.fade(1, 1.2); }, 'race-finish');
  await g.outro();
}
// 2 ------------------------------------------------------------------------------------
function hedge(g, x, z, yaw, w, open) { // a bush wall with a gap only a crouching child fits through
  const o = new THREE.Group(), y = heightAt(x, z); o.position.set(x, y, z); o.rotation.y = yaw; const bl = []; for (let i = 0; i <= w / 1.5; i++) { const u = -w / 2 + i * 1.5; bl.push([u, Math.abs(u) < open ? 1.95 : 1.0, 0, 1.15, Math.abs(u) < open ? .8 : 1.35, .95]); } o.add(mesh(canopy(bl, w * 12, 1.15, '#2f5a24', '#92b83e'), leafMat)); g.add(o); const c = Math.cos(yaw), s = Math.sin(yaw), side = (w / 2 - open); for (const k of [-1, 1]) { const u = k * (open + side / 2); g.col(g.phys.box(x + u * c, y + 1.4, z - u * s, side, 3.4, 1.3, yaw, { cam: false })); } g.col(g.phys.box(x, y + 1.98, z, open * 2, 2.2, 1.1, yaw, { cam: false })); return o;
}
// A bank of living roots to climb: thick ones snaking across, thinner ones knotted over them, ferns on top and ivy trailing down
function rootWall(g, x, z, yaw, w, h) {
  const o = new THREE.Group(), y = heightAt(x, z) - .4, H = h + .4, l = [], iv = [], L = rng((x * 7 + z * 13 | 0) & 0xffff), q = (a, b) => a + (b - a) * L(); o.position.set(x, y, z); o.rotation.y = yaw;
  const root = (pts, r, tone, tp) => { const len = pts.reduce((a, p, k) => k ? a + p.distanceTo(pts[k - 1]) : 0, 0), t = tube(pts, r, tone, Math.max(10, len * 2.2 | 0), 10, k => tp(k) * (1 + .13 * Math.sin(k * len * 2.1 + r * 40) + .06 * Math.sin(k * len * 5.3))), uv = t.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k) * Math.max(1, Math.round(TAU * r * .5)), uv.getX(k) * len * .3 + r * 9); l.push(t); };
  const TN = ['#8a6248', '#76523c', '#947052', '#6c4a3a'];
  for (let i = 0; i < 7; i++) { const P = [], n = 7, y0 = H * (i + .35) / 7, a = q(.10, .26), f = q(1.2, 2.4), ph = q(0, 6), s = i % 2 ? 1 : -1; for (let k = 0; k <= n; k++) { const u = k / n - .5; P.push(V(s * u * (w + 3.2), y0 + Math.sin(u * f * 5 + ph) * a * (H / 2.6) - Math.max(0, Math.abs(u) - .40) * 5, .04 + .22 * Math.sin(u * 9 + ph * 2) + (i % 3) * .08)); } root(P, q(.34, .48), TN[i % 4], k => 1.18 - .50 * k); }
  for (let i = 0; i < w * .75; i++) { const u = (i + q(.1, .9)) / (w * .75) - .5, dx = q(-1.7, 1.7), X = u * w; root([V(X, H + q(-.1, .12), -.35), V(X + dx * .15, H * .94, .28), V(X + dx * .45 + q(-.2, .2), H * .62, q(.48, .62)), V(X + dx * .8, H * .30, q(.46, .62)), V(X + dx, -.1, q(.55, .8)), V(X + dx * 1.1, -.9, q(.75, 1.1))], q(.10, .20), TN[(i + 1) % 4], k => .85 + .5 * Math.abs(k - .45)); }
  for (let i = 0; i < 9; i++) { const X = q(-.5, .5) * w, Y = q(.25, .85) * H, r = q(.22, .36); l.push(place(ball(r, TN[i % 4], 12, 9), X, Y, .30, 0, 0, q(-1, 1), 1.25, .85, .9)); }
  // Ivy: trailing stems with cupped, veined leaves that lie against the wood
  const LG = leafGeo(4, 6, .46, .18), C = new THREE.Color(), pal = ['#3f7f3a', '#5c9c3e', '#7fb84a', '#2f6d3c', '#a5c455'].map(c => new THREE.Color(c)); const leaf = (p, s, a, c) => { const m = LG.clone(), n = m.attributes.position.count, K = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const t = m.attributes.uv.getY(k); C.copy(c).multiplyScalar(.72 + .5 * t).toArray(K, k * 3); } m.setAttribute('color', new THREE.BufferAttribute(K, 3)); iv.push(place(m, p.x, p.y, p.z, Math.PI / 2 + q(-.35, .15), 0, a, s, s, s)); };
  for (let i = 0; i < w * 2.1; i++) { const X = ((i + q(0, 1)) / (w * 2.1) - .5) * w, len = q(.45, 1) * H, wv = q(.08, .3), ph = q(0, 6), P = Array.from({ length: 6 }, (_, k) => V(X + Math.sin(k * 1.1 + ph) * wv, H + .06 - k / 5 * len, .60 + .08 * Math.sin(k * 2 + ph) + (k ? 0 : -.35))), cv = new THREE.CatmullRomCurve3(P); iv.push(tube(P, .022, '#5d6b34', 9, 5)); const n = 4 + len * 4 | 0; for (let k = 0; k < n; k++) { const p = cv.getPoint((k + q(.1, .9)) / n); p.z += .05; p.x += (k % 2 ? 1 : -1) * .03; leaf(p, q(.17, .30), (k % 2 ? 1 : -1) * q(.5, 1.25), pal[L() * 5 | 0]); } }
  // Fern tufts and little mushrooms along the top edge
  for (let i = 0; i < w * .8; i++) { const X = ((i + q(.1, .9)) / (w * .8) - .5) * w; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + i, m = LG.clone(), n = m.attributes.position.count, K = new Float32Array(n * 3); for (let z0 = 0; z0 < n; z0++) C.copy(pal[(i + k) % 5]).multiplyScalar(.6 + .7 * m.attributes.uv.getY(z0)).toArray(K, z0 * 3); m.setAttribute('color', new THREE.BufferAttribute(K, 3)); iv.push(place(m, X, H + .12, -.05, -.75 + q(-.2, .2), a, 0, .16, .5, q(.42, .62))); } if (i % 3 === 1) for (const [dx, s] of [[.3, 1], [.48, .7]]) { iv.push(place(cyl(.03 * s, .045 * s, .16 * s, 8, '#f4e6cc'), X + dx, H + .22, .22), place(ball(.11 * s, i % 2 ? '#e8674a' : '#f0b04a', 12, 8), X + dx, H + .22 + .09 * s, .22, 0, 0, 0, 1, .62, 1)); } }
  o.add(mesh(merge(l), rootMat), mesh(merge(iv), toon({ key: 'ivy', vc: true, side: THREE.DoubleSide, back: .6, rim: .2, vhead: 'varying vec3 vLv;', fhead: 'varying vec3 vLv;', vert: 'vLv=vec3(uv,fract(position.x*3.7+position.y*2.3)); transformed.xz+=vec2(sin(uTime*1.7+position.x*2.+position.y),sin(uTime*2.3+position.x*3.))*.016*uWind;', frag: 'if(diffuseColor.g>diffuseColor.r*1.12)' + VEIN }))); g.add(o); g.col(g.phys.box(x, y + H / 2, z, w, H, 1.1, yaw, { cam: false, climb: true })); for (const s of [-1, 1]) { const e = s * (w / 2 + .6); g.col(g.phys.box(x + e * Math.cos(yaw), y + H * .4, z - e * Math.sin(yaw), 1.3, H * .8, .9, yaw, { cam: false })); } return o;
}
// Something that happens over d seconds, and is finished at once when the scene is skipped
const tween = (g, d, fn) => { let t = 0; const f = g.each(dt => { t = Math.min(1, t + dt / d); fn(t); }); return g.wait(d).then(() => { g.off(f); fn(1); }); };
// A briar thorn: a curved, hooked stalk with little prickles, a bare sharp hook for a tip (never a leaf: leaves are his), and a barb that is only seen once it's out
const thornAt = (L, t) => V(.10 * L * t * t, t * L, .05 * L * Math.sin(t * 3)), thornGeo = L => {
  const l = [tube([-.30, 0, .25, .5, .75, 1].map(t => t < 0 ? V(.01, t * L, 0) : thornAt(L, t)), .021 + L * .010, '#7a3a58', 22, 9, t => t < .25 ? .25 + t * 4.2 : 1.35 - t * .75)]; for (let i = 0; i < 13; i++) { const t = .10 + .82 * i / 12, a = i * 2.4, q = new THREE.ConeGeometry(.010 + L * .004, .055 + L * .05, 6); if (t > .39 && t < .92) continue; q.translate(0, .035 + L * .03, 0); q.rotateZ(-1.15); q.rotateY(a); const p = thornAt(L, t); l.push(place(paint(q, i % 2 ? '#d8708e' : '#b84c74'), p.x, p.y, p.z)); }
  for (const s of [-1, 1]) { const q = new THREE.ConeGeometry(.016, .10, 6); q.rotateZ(s * 2.5); l.push(place(paint(q, '#4e2440'), s * .035, -.20 * L, 0)); } { const e = thornAt(L, .985), f = new THREE.ConeGeometry(.0165 + L * .004, .10 + L * .16, 9); f.translate(0, .05 + L * .08, 0); f.rotateZ(-.62); l.push(place(paint(f, '#7a3a58', (c, X, Y) => c.lerp(new THREE.Color('#ffd0dc'), clamp((Y - .02) / (.09 + L * .13)))), e.x, e.y, e.z)); } return mesh(merge(l), plainMat);
};
// Pulling one: she walks up, takes hold with both hands, leans back and tugs until it pops out in her hand. He winces, then lets go of a long breath
async function pullThorn(g, s, i) {
  const { pl, osk } = g, P = pl.p, D = V(0, 1, 0).transformDirection(s.m.matrixWorld), H = V(D.x, 0, D.z).normalize(), mid = s.m.localToWorld(thornAt(s.L, i === 2 ? .5 : .62)), foot = i < 2 ? mid.clone().addScaledVector(H, i ? .2 : .30) : mid.clone().addScaledVector(fwd(g.oskA.yaw), -.265); foot.y = g.phys.floor(foot.x, i < 2 ? pl.pos.y + .3 : s.m.localToWorld(V(0, .3, 0)).y, foot.z).y; const yw = yawTo(foot, mid), rt = V(Math.cos(yw), 0, -Math.sin(yw)), bk = fwd(yw).negate();
  await g.scene_(async () => {
    pl.held = true; const a = pl.pos.clone(), y0 = pl.yaw, far = a.distanceTo(foot), A0 = [[2.1, .70, .50], [2.1, .30, .42], [2.0, -.25, .46]][i], A1 = [[1.62, .02, .24], [1.50, -.20, .18], [1.30, -.80, .16]][i], sideOf = q => Math.min(...[A0, A1].map(([r, b, y]) => { const c = mid.clone().addScaledVector(rt, q * r).addScaledVector(bk, b).add(V(0, y, 0)), v = c.clone().sub(mid), l = v.length(); return g.phys.ray(mid.clone().add(V(0, .15, 0)), v.divideScalar(l), l) + (c.y > heightAt(c.x, c.z) + .3 ? 0 : -9); })), q = sideOf(1) >= sideOf(-1) ? 1 : -1; const cam = (r, b, y) => mid.clone().addScaledVector(rt, q * r).addScaledVector(bk, b).add(V(0, y, 0));
    g.shot(cam(...A0), cam(0, .16, .04), cam(...A1), cam(0, .20, i ? .06 : 0), 3.4, ease.io, 46, 42); P.gaze = mid; pl.st = { speed: Math.min(2.2, far / .6) }; await tween(g, Math.min(1.2, .25 + far * .35), t => { pl.pos.lerpVectors(a, foot, ease.io(t)); pl.yaw = y0 + angDiff(y0, yw) * smooth(0, .7, t); }); pl.st = {}; pl.yaw = yw;
    // The tail magnifies a tiny turn at the hips. While she has both
    // hands on the thorn Osk braces it and flinches through the shoulders.
    const grip = (t, k) => () => s.m.localToWorld(thornAt(s.L, t)).addScaledVector(rt, k * .020);
    const pull = [.51, .60, .70][i];
    const cloth = cape => gatherHem(cape, smooth(.25, .9, P.hw.R), .026, .032);
    P.reach('R', grip([.89, .715, .525][i], 1), { n: rt, rate: 8, curl: .68, cloth });
    await g.wait(.16);
    P.reach('L', grip([.77, .59, .433][i], -1), { n: rt.clone().negate(), rate: 8, curl: .68 }); pl.p.setFace('brave'); await g.wait(.5); g.audio.s('creak'); osk.mood = 'worry'; if (i === 0) await g.wait(.25);
    P.play('tug', { pull: 0, brace: i === 1 }); const clip = P.clip; let out = 0; const set = v => { clip.pull = v * pull; s.m.position.copy(s.p0).addScaledVector(s.d, out + v * .028 * s.L / .56); s.m.position.x += v > .5 ? Math.sin(g.t * 46) * .0035 : 0; };
    for (const [v, d] of [[[.62, .62], [.95, .85]], [[1, .8]], [[.5, .7], [.8, .8], [1, 1.25]]][i]) { g.audio.s('creak', { f: 1 + v * .3 }); osk.play('flinch', { k: v * .28, d: .8, braced: i === 0 }); await tween(g, .26, t => set(v * ease.io(t))); await tween(g, d, () => set(v)); if (v < .9) { out += .035 * s.L; await tween(g, .24, t => set(v * (1 - ease.io(t)))); await g.wait(.12); } }
    // Detach the supporting palm before the thorn changes parent. During
    // release it would otherwise chase the right fist across her chest.
    const start = g.t, release = P.palm('L').sub(pl.pos), free = V();
    const gripL = P.hands.L;
    gripL.p = () => free.copy(pl.pos).add(release)
      .addScaledVector(rt, -.105 * smooth(0, .19, g.t - start));
    gripL.back = 9;
    P.letGo('L');
    const tip = s.m.localToWorld(V(0, 0, 0)); s.gl.removeFromParent(); P.J.handR.attach(s.m); P.stop('tug'); g.audio.s('pop'); g.audio.s('collect', { n: (i + 1) * 2 }); g.fx.burst(tip, 26, [1.7, .8, 1.1], 3.4, .10); g.cam.shake = .12;
    // The first thorn comes out beside her face. A full wag swings the
    // tail through her landing spot, so let the relief show in his eyes.
    osk.mood = i === 0 ? 'happy' : null;
    osk.happy = i === 0 ? 0 : 1.3;
    osk.play('flinch', { k: i === 0 ? .32 : 1, braced: i === 0 });
    pl.p.setFace(i === 1 ? 'brave' : 'wow');
    const fl = lotus(.12, ['#ffd0e4', '#d8c8ff', '#ffe6a8'][i], '#ffffff', .25); fl.position.copy(s.p0).addScaledVector(s.d, .10); fl.quaternion.setFromUnitVectors(V(0, 1, 0), s.d); osk.J[s.b].add(fl); g.scope.o.push(fl); fl.userData.open(.2); fl.scale.setScalar(.001); let ft = 0; g.each(dt => { if (ft < 1) { ft = Math.min(1, ft + dt / 1.6); fl.scale.setScalar(.12 * ease.out(ft) + .001); fl.userData.open(.2 + .8 * ft); } });
    const p1 = pl.pos.clone(), p2 = p1.clone().addScaledVector(bk, [.55, .30, .10][i]);
    {
      const h = p2.clone().add(V(0, i ? .84 : .62, 0));
      const at = (r, b, y) => h.clone().addScaledVector(rt, q * r).addScaledVector(bk, b).add(V(0, y, 0));
      if (i === 2) {
        // Allow space above her for the hooked tip as she straightens.
        g.shot(at(1.86, -.10, .24), at(0, -.16, .10), at(1.65, -.22, .20), at(0, -.18, .12), 4.5, ease.out, 46, 43);
      } else {
        g.shot(at(1.75, -.10, .20), at(0, -.12, 0), at(1.45, -.22, .12), at(0, -.12, .02), 4.5, ease.out, 44, 40);
      }
    }
    if (i < 2) p2.y = g.phys.floor(p2.x, p2.y + .4, p2.z).y;
    if (i === 2) {
      // The long crest thorn must stay upright. Keep the grip frame from
      // the pull, carrying it forward with her as she takes a step back.
      const hand = P.J.handR, from = P.palm('R').sub(pl.pos);
      const fingers = V(0, -1, 0).transformDirection(hand.matrixWorld);
      const to = V(), target = V(), barb = thornAt(s.L, .69), gaze = V();
      P.gaze = () => s.m.localToWorld(gaze.copy(barb));
      P.reach('R', () => {
        const u = smooth(0, .55, g.t - start);
        P.J.chest.localToWorld(to.set(.135, .105, -.235));
        return target.copy(from).add(pl.pos).lerp(to, u);
      }, { n: rt, f: fingers, curl: .68, cloth, back: 4.5 });
    } else {
      P.reach('R', () => P.J.chest.localToWorld(V(.10, .17, -.17)),
        { n: () => rt.clone().multiplyScalar(-1).addScaledVector(bk, .4), rate: 7, up: -.8 });
    }
    if (i === 0) { await tween(g, .34, t => { pl.pos.lerpVectors(p1, p2, ease.out(t)); pl.pos.y = lerp(p1.y, p2.y, t) + Math.sin(t * Math.PI) * .07; if (t > .5) pl.pose = 'sit'; }); g.audio.s('land'); g.fx.dust(pl.pos, 6); await g.wait(.5); pl.p.setFace('joy'); P.play('laugh'); await g.wait(.7); osk.play('relax'); osk.mood = 'tender'; await g.wait(1.0); pl.pose = 'idle'; }
    else { P.play(i === 1 ? 'skid' : 'heel', { d: .7 }); await tween(g, .45, t => pl.pos.lerpVectors(p1, p2, ease.out(t))); await g.wait(.35); pl.p.setFace(i === 1 ? 'happy' : 'joy'); P.play('prize'); osk.play('relax'); osk.mood = 'tender'; await g.wait(i === 1 ? .6 : 1.6); }
    // Out in the light it can't hold together: a bit of the night, gone to dark dust, and a few petals left behind
    g.oskV('sigh'); { const w = i === 2 ? s.m.localToWorld(thornAt(s.L, .55)) : s.m.getWorldPosition(V()); s.m.removeFromParent(); for (let k = 0; k < 14; k++) g.fx.burst(w.clone().add(V(Math.random() * .3 - .15, Math.random() * .3, Math.random() * .3 - .15)), 1, [1.5, .9, 1.1], 1.4, .08); for (let k = 0; k < 44; k++) g.fx.add(w.clone().add(V((Math.random() - .5) * .16, (Math.random() - .5) * .34, (Math.random() - .5) * .16)), V((Math.random() - .5) * .7 + .35, .25 + Math.random() * .8, (Math.random() - .5) * .7), 1.3 + Math.random() * 1.1, .05 + Math.random() * .07, [.10, .08, .24, .85], 0, .7); g.audio.s('sprout'); } P.letGo(); P.gaze = null; if (i === 1) await g.say('Tansy', 'You’re being so brave. One more.', 'tender'); else if (!i) { P.gaze = tip.clone().add(V(0, .6, 0)); await g.say('Tansy', 'It’s freezing! And it’s all gone to dust. Like a little bit of the night.', 'wow'); P.gaze = null; } else await g.wait(.3); osk.mood = null; s.m.removeFromParent(); P.stop(); pl.pose = 'idle'; pl.held = false; pl.st = {};
  }, ['thorn-tail', 'thorn-side', 'thorn-back'][i]);
}
async function guardian(g) {
  const { pl, juni, osk, b } = g, [hx, hz, hy] = PLACES.hollow; g.spark.set(.85); g.sky.set('golden'); g.audio.play('hollow'); pl.put(-94, null, -63.6, 1.0); pl.brolly = true; g.cam.behind(1.0, .15); g.putOsk(hx - 2, heightAt(hx - 2, hz - 5), hz - 5, -.5, 'sleep'); g.killY = -20; osk.update(.05, { pose: 'sleep' }); for (let i = 0; i < 90; i++) osk.update(.05, { pose: 'sleep' }); const hide = new Hide(g, osk); g.each(dt => { if (!hide.done) hide.update(dt); }); Hide.hummocks(g, [[hx - 7.6, hz + 2.6, 2.3, 1.25], [hx + 5.4, hz - 9.5, 2.7, 1.6], [hx + 12.5, hz - 3.5, 1.7, .85]]);
  const S = g.sprouts.slice(0, 6); S.forEach((s, i) => { s.root.visible = true; s.speed = 5.2; const [x, z] = along(PATHS.chute, .02 + i * .02); s.pos.copy(g.at(x + (i % 2) * .8, z)); });
  hedge(g, -144, -112, .785, 15, .85); rootWall(g, -152.5, -120.2, .8, 13, 2.7);
  await g.intro(1, 'The Forest Guardian', 'Golden afternoon'); g.fade(0, 1.4);
  await g.scene_(async () => { pl.yaw = pl.yawT = yawTo(pl.pos, V(-122, 0, -95)); await g.shot(V(-101.5, 25, -70.5), V(-128, 6, -100), V(-97.5, 22, -66.5), V(-122, 9, -95), 3.8, ease.io, 54, 50); pl.p.setFace('wow'); const e = pl.pos.y + 1.02; g.shot(V(-96.5, e + .25, -65.3), V(-93.95, e, -63.55), V(-96.1, e + .2, -65.0), V(-93.95, e, -63.55), 5, ease.io, 36, 34); await g.say('Tansy', 'It’s all moss! And it goes down and down and… whoa!', 'happy'); }, 'moss');
  // Sprouts lead: waypoint list, always ahead of the player
  const way = [along(PATHS.chute, .5), along(PATHS.chute, .97), along(PATHS.hollow, .1), [-146.5, -114.6], [-150, -117.4], [-155.5, -123.4], [-158, -126], [hx + 3, hz + 4]]; let w = 0; g.each(() => { const l = S[0].pos; if (w < way.length && hyp(pl.pos.x - l.x, pl.pos.z - l.z) < 7 && !S[0].target) { const [x, z] = way[w++]; S.forEach((s, i) => { s.target = V(x + Math.cos(i * 2.1) * (.4 + i * .22), 0, z + Math.sin(i * 2.1) * (.4 + i * .22)); }); g.audio.s('sprout', { pan: .2 }); } });
  g.goal('Follow the sprouts', 'Over the edge and down the mossy slope', () => S[0].pos.clone().add(V(0, 1, 0)), 'They want you to find somebody'); g.ui.hint('Step onto the slope to slide. {move} to steer, {jump} to hop.', 7);
  await g.until(() => pl.pos.x < -134 && pl.pos.z < -99); g.goal('Follow the sprouts', 'Squeeze through the bushes', () => S[0].pos.clone().add(V(0, 1, 0)), 'They want you to find somebody'); g.ui.hint('Hold {crouch} to squeeze under the leaves', 7); await g.until(() => (pl.pos.x + 144) * -.707 + (pl.pos.z + 112) * -.707 > .9 || pl.pos.x < -150); g.goal('Follow the sprouts', 'Climb the old roots', () => S[0].pos.clone().add(V(0, 1.4, 0)), 'They want you to find somebody'); g.ui.hint('Walk into the roots to climb them', 7);
  await g.near(V(hx + 2, hy, hz + 2), 15, 8); S.forEach((s, i) => { s.pos.copy(g.at(hx + 8 + i * .9, hz + 11 + (i % 2))); s.target = null; s.root.rotation.y = .6; });
  await g.scene_(async () => {
    pl.put(hx + 7, null, hz + 9.5, .7);
    pl.yawT = pl.yaw;
    // Rise between the blue and green chimes on the garden side of the arch.
    g.shot(V(hx + 7.4, hy + 2.15, hz + 11.65), V(hx - 2, hy + 1.6, hz - 5),
      V(hx + 6.4, hy + 5.2, hz + 7.5), V(hx - 2, hy + 1.5, hz - 5), 6);
    await g.wait(2.2); hide.deep = .05; await g.wait(.4); g.oskV('snore', { v: 1.2 }); await g.wait(1.6); await g.lines([['Tansy', 'That hill just breathed.', 'wow'], ['Tansy', 'It has scales. No, leaves. Leaf scales! It’s asleep.', 'happy']]);
    const bells = V(hx + 3.3, hy + 2.0, hz + 8.3);
    pl.face(bells);
    g.shot(V(hx + 5, hy + 1.42, hz + 18.8), bells, V(hx + 3.4, hy + 1.75, hz + 17.7), bells, 4.4, ease.io, 62, 61);
    await g.wait(.36);
    await windTune(g, b.chimes);
    await g.say('Tansy', 'That’s OUR tune. How does the wind know our tune?', 'wow');
  }, 'sleeping-hill');
  pl.put(hx + 4.6, null, hz + 14.2, .34); pl.yawT = null; g.cam.behind(.34, .14);
  // Wind-chime puzzle
  const seqs = [[0, 1, 2], [2, 1, 0], [0, 1, 2, 1]], stone = g.at(hx + 9.5, hz + 5); const st = g.add(mesh(merge([place(rockGeo(7, '#9a97a6', 1.3), 0, .5, 0, 0, 0, 0, .8), ...[0, 1, 2].map(i => place(new THREE.TorusGeometry(.13 + i * .11, .025, 5, 20), 0, .85, .62 - i * .01))]), rockMat)); st.position.copy(stone); st.rotation.y = -2.2; g.col(g.phys.cyl(stone.x, stone.y, stone.z, .8, 1.4)); let round = 0, busy = false, inp = []; const ring = n => { b.chimes[n].ring = 1; g.audio.s('chime', { beat: n, pan: (n - 1) * .5 }); g.fx.burst(b.chimes[n].pos, 9, [[1.7, 1, .3], [.4, .8, 2], [.5, 1.7, .9]][n], 1.6, .07); };
  // Notes she has right stay right. If she hesitates, or tries the wrong one, the next chime begins to glow
  let idle = 0, help = false; g.each(dt => { idle = busy ? 0 : idle + dt; const n = !busy && !solved && (help || idle > (round === 2 ? 3.5 : 6)) ? seqs[round]?.[inp.length] : -1; b.chimes.forEach((c, i) => { c.hint = lerp(c.hint || 0, i === n ? 1 : 0, 1 - Math.exp(-4 * dt)); }); });
  const playSeq = async () => { busy = true; inp = []; g.audio.s('whoosh'); await g.wait(.8); for (const n of seqs[round]) { ring(n); await g.wait(.80); } busy = false; idle = 0; }; const sub = () => `Tune ${round + 1} of 3   ${seqs[round].map((_, i) => i < inp.length ? '●' : '○').join(' ')}`, upd = () => g.goal('Play the wind’s tune on the chimes', sub(), null, 'It might wake the big sleepy somebody'); upd(); g.once('chime', 'Listen to the wind, then stand by a chime and press {act} to ring it'); let solved = false;
  const uses = b.chimes.map((c, n) => g.use(`Ring the ${c.name.toLowerCase()} chime`, () => V(c.pos.x, hy, c.pos.z), async () => { if (busy || solved) return; ring(n); const s = seqs[round]; idle = 0; if (s[inp.length] !== n) { help = true; g.ui.hint('Not that one. Try the chime that’s glowing.', 3); return; } inp.push(n); help = false; g.ui.sub(sub()); if (inp.length === s.length) { busy = true; await g.wait(.6); g.audio.s('good'); round++; osk.lidMin = 0; if (round >= 3) { solved = true; } else { hide.slip([0, .34, .44][round]); g.fx.burst(g.oskA.pos.clone().add(V(0, 2, 0)), 14, [.9, .66, .22], 2.4, .11); g.oskV('growl', { v: .7, len: .8 }); inp = []; upd(); await g.wait(1); await playSeq(); } } }, 1.9, { hand: () => c.o.localToWorld(V(0, -1.36, .02)) })); uses.push(g.use('Hear the tune again', stone, () => { if (!busy) playSeq(); }, 1.9, { hand: stone.clone().add(V(0, .92, 0)) })); await playSeq(); await g.until(() => solved); uses.forEach(u => u.off()); b.chimes.forEach(c => c.hint = 0);
  await g.scene_(async () => {
    pl.put(hx + 6, null, hz + 7, .75); pl.yawT = .75; const hd = () => osk.J.head.getWorldPosition(V()); g.shot(V(hx + 6.5, hy + 2.6, hz + 8.5), V(hx - 2, hy + 1.8, hz - 4), V(hx + 5, hy + 2.6, hz + 6), V(hx - 2, hy + 2, hz - 4), 5); await g.wait(1); g.oskV('growl', { v: 1.1 }); g.cam.shake = .25; await g.wait(1.2); hide.wake(1.9); await g.wait(.4); osk.pose = 'bow'; g.audio.s('whoosh'); for (let i = 0; i < 40; i++) g.fx.burst(g.oskA.pos.clone().add(V(Math.random() * 4 - 2, 2.5, Math.random() * 4 - 2)), 1, i % 2 ? [.6, .7, .2] : [.9, .66, .22], 5, .13); await g.wait(1.4); // He gets up on his hind legs to see who it is, and up, and up; and when she speaks kindly he comes down again to her height
      const o = g.oskA; o.yaw = yawTo(o.pos, V(hx + 3.4, 0, hz + 1.6)); osk.root.rotation.y = o.yaw; const d = fwd(o.yaw), s = V(-d.z, 0, d.x), T = g.at(o.pos.x + d.x * 8.6, o.pos.z + d.z * 8.6), at = (f, r, y) => T.clone().addScaledVector(d, f).addScaledVector(s, r).add(V(0, y, 0)); pl.p.setFace('wow'); const look = g.each(() => { pl.p.gaze = hd(); }); osk.lookAt = true;
      // …but not before the biggest yawn in the world, which arrives where she is standing a moment later
      { osk.lookAt = false; const leaf = (n, k) => { const h = hd(); for (let i = 0; i < n; i++) g.fx.add(h.clone().addScaledVector(d, 1.3 + Math.random() * .5).add(V((Math.random() - .5) * .5, -.45 + Math.random() * .3, (Math.random() - .5) * .5)), d.clone().multiplyScalar(5 + Math.random() * 5).addScaledVector(s, (Math.random() - .5) * 2.6).add(V(0, .3 + Math.random() * 1.2, 0)), .9 + Math.random() * .6, .05 + Math.random() * .06, Math.random() < .5 ? [.62, .74, .24, .9 * k] : [.95, .72, .28, .9 * k], -1.2, .2); };
        await g.wait(.25); osk.pose = 'stand'; osk.play('wake'); g.oskV('yawn', { v: 1.15 }); g.cam.shake = .12; const hm = hd(), snout = (f0, r, y, f1, y1, z0, z1, du) => g.camFn((p, l, e, tt) => { const k = smooth(0, 1, tt / du); hm.lerp(hd(), .10); p.copy(hm).addScaledVector(d, f0 - k * .45).addScaledVector(s, r).add(V(0, y, 0)); l.copy(hm).addScaledVector(d, f1).add(V(0, y1, 0)); }, du, z0, z1); snout(4.3, 1.75, -.20, .75, .02, 47, 42, 3.5);
        pl.put(T.x, T.y, T.z, o.yaw + Math.PI); pl.yawT = pl.yaw; await g.wait(3.35);
        g.shot(at(-2.7, -1.15, 1.25), at(.1, .05, .86), at(-2.9, -1.05, 1.2), at(.1, .05, .88), 2.2, ease.io, 42, 44); pl.p.setFace('hurt'); pl.p.play('flinch', { any: true }); g.breeze = d.clone().multiplyScalar(17); const bl = g.each(() => leaf(3, 1)); await g.wait(1.15); g.off(bl); g.breeze = null; pl.p.setFace('wow'); await g.wait(.35);
        hm.copy(hd()); snout(4.2, 1.5, .05, .6, .0, 42, 39, 2.2); await g.wait(1.3); osk.mood = 'wow'; await g.wait(.55); osk.mood = null; osk.lookAt = true; }
      g.shot(at(3.5, 1.5, .62), at(-6.6, -.35, 2.0), at(3.1, 1.35, .50), at(-6.6, -.25, 3.35), 4.6, ease.io, 50, 54); await g.wait(.5); osk.pose = 'tall'; g.oskV('ask', { v: 1, len: 1.7, up: .78 }); g.audio.s('creak'); await g.wait(.7); g.audio.s('whoosh'); for (let i = 0; i < 26; i++) g.fx.burst(o.pos.clone().add(V(Math.random() * 3.6 - 1.8, 2 + Math.random() * 3, Math.random() * 3.6 - 1.8)), 1, i % 2 ? [.6, .7, .2] : [.9, .66, .22], 2.6, .12); await g.wait(1.0); g.audio.s('bell'); g.cam.shake = .10; await g.wait(1.5); await g.say('Tansy', 'You’re… enormous.', 'wow');
      osk.mood = 'worry'; await g.wait(1.0); if (g.gfx.cam.aspect < .8) g.shot(at(3.9, 2.5, 1.35), at(-4.4, .1, 2.5), at(3.2, 2.1, 1.15), at(-3.9, .1, 1.65), 4.2, ease.io, 50, 44); else g.shot(at(1.9, 6.6, 1.5), at(-4.7, .2, 2.7), at(.8, 5.2, 1.2), at(-3.6, .1, 1.45), 4.2, ease.io, 50, 42); await g.wait(.5); osk.pose = 'stand'; await g.wait(.5); g.audio.s('land'); await g.say('Tansy', 'It’s all right. I’m new here too.', 'tender'); g.off(look); pl.p.gaze = null; }, 'yawn');
  // Skipping the walk also skips the frames that uncover Osk and settle his rig.
  const settleOsk = () => {
    osk.root.rotation.y = g.oskA.yaw;
    for (let i = 0; i < 40; i++) osk.update(.05, { pose: osk.pose, speed: 0 });
    osk.root.updateMatrixWorld(true);
  };
  if (g.reviewSeeking) { hide.off(); settleOsk(); }
  // The quiet part: hold out a hand and let him decide
  { osk.lookAt = false; osk.pose = 'stand'; const o = g.oskA, f = V(hx + 3.4, 0, hz + 1.6); o.yaw = yawTo(o.pos, f); g.audio.play('hush'); const d = fwd(o.yaw), spot = g.at(o.pos.x + d.x * 7, o.pos.z + d.z * 7); pl.put(spot.x + d.x * 1.6, null, spot.z + d.z * 1.6, o.yaw + Math.PI); g.cam.behind(o.yaw + Math.PI, .12); g.goal('Hold out your hand', 'Slowly. Let him come to you.', spot.clone().add(V(0, 1.4, 0)), 'Show him you’re a friend'); await g.press_('Hold out your hand', spot, 2.4);
    await g.scene_(async () => {
      const sd = V(-d.z, 0, d.x), C = o.pos, F = C.clone().addScaledVector(d, 5.055), P = pl.p;
      C.y = heightAt(C.x, C.z); pl.put(F.x, null, F.z, o.yaw + Math.PI); F.y = pl.pos.y; pl.yawT = pl.yaw;
      P.setFace('wow'); osk.mood = 'wow'; g.audio.level(.5);
      // Cut in on Tansy cupping his nose. Keep his breathing, sniff and
      // nudge within her arm span, even while he settles his weight.
      osk.root.rotation.y = o.yaw; osk.pose = 'nuzzle'; osk.act = null; osk.cur = {}; g.oskScript = true;
      const eyes = V(), normal = new THREE.Matrix3();
      // Gaze is sampled once before her arms. Pose him here so the targets,
      // including the subtle swell of his nose, never lag the rendered frame.
      P.gaze = () => {
        osk.update(g.dtNow, { pose: 'nuzzle', speed: 0, over: { nx: -.305, ny: .009 * Math.sin(osk.t * .7), hz: .055 * Math.sin(osk.t * .9) } });
        osk.nose.updateWorldMatrix(true, false); normal.getNormalMatrix(osk.nose.matrixWorld);
        return osk.J.head.localToWorld(eyes.set(0, .16, -.93));
      };
      // Cup the upper front of the nose. Tip the wrists back a little and
      // allow for the thickness of the palm so curled fingertips stay visible.
      for (const side of ['R', 'L']) {
        const sign = side === 'R' ? -1 : 1, p = V(), n = V();
        const pad = V(sign * .10334, .08366, -.1125);
        const target = pad.addScaledVector(V(sign * .260, .509, -.821), .0025);
        P.reach(side, () => p.copy(target).applyMatrix4(osk.nose.matrixWorld), {
          n: () => n.set(sign * .28, .27, -.82).applyNormalMatrix(normal),
          f: V(0, 1, 0).addScaledVector(sd, -sign * .25), up: -1.2
        });
        P.hw[side] = 1;
      }
      const m = V(C.x + d.x * 4.84, F.y + .92, C.z + d.z * 4.84), cam = (a, b, y) => m.clone().addScaledVector(sd, -a).addScaledVector(d, b).add(V(0, y, 0));
      g.shot(cam(4.2, 1.4, .55), cam(0, -.6, .4), cam(3.4, 1.2, .25), cam(0, -.4, .25), 3.1, ease.io, 42, 38);
      await g.wait(.6); osk.play('sniff', { d: 1.9, k: .025 }); g.audio.s('sniff'); await g.wait(2.4);
      g.shot(cam(1.75, .20, .20), cam(0, .06, .03), cam(1.30, .04, .12), cam(0, .07, .03), 5.2, ease.io, 38, 34); osk.mood = 'tender'; await g.wait(1.7);
      // Capture the eye contact before he closes his eyes. Only the head
      // belongs in this close-up, so the far side of his body stays out.
      keep(g, 'osk', [[P.root, 'tansy', { k: 1.7 }], [osk.J.head, 'osk', { r: 3.47, k: .55 }]], { at: pl.pos.clone(), s: .95 });
      osk.lidMin = 1; pl.p.setFace('tender'); g.audio.s('bell'); g.audio.level(1.1); g.audio.s('big'); for (let i = 0; i < 46; i++) g.fx.burst(m.clone().add(V(Math.random() * 5 - 2.5, Math.random() * 2.2 - .4, Math.random() * 5 - 2.5)), 1, i % 3 ? [1.6, 1.05, .35] : [.8, 1.2, .4], 1.1, .09); await g.wait(1.2); g.oskV('purr', { v: 1 }); await g.wait(2.4);
      if (g.gfx.cam.aspect < .8) g.shot(cam(4.8, .60, .46), cam(0, -.06, -.02), cam(4.4, .48, .36), cam(0, -.08, -.02), 8, ease.io, 45, 43), g.cam.shot.low = 1; else g.shot(cam(2.9, .30, .42), cam(0, -.36, .18), cam(2.45, .16, .32), cam(0, -.30, .16), 8, ease.io, 40, 37);
      osk.play('relax', { k: .20 }); await g.say('Osk', 'Ohhhssssk.'); osk.lidMin = 0;
      await g.say('Tansy', 'Osk. Is that your name? Hello, Osk. I’m Tansy.', 'tender'); osk.play('nudge', { k: .4 }); await g.wait(1.1); osk.mood = 'sad'; P.setFace('worry'); await g.wait(.6);
      await g.say('Tansy', 'Oh… you’re hurting. There are thorns stuck in your scales! Why didn’t you SAY?', 'worry'); await g.wait(.5);
      await g.say('Tansy', 'That’s why they fetched me. Hold still. I’ll be ever so gentle.', 'brave');
      // The viewer freezes the final pose until reset. Only blend out into play.
      if (g.review && !g.skipping) return;
      P.gaze = null; g.oskScript = false;
      if (g.skipping) P.clearReach(); else P.letGo();
    }, 'first-touch'); osk.mood = null; pl.pose = 'idle'; }
  // Trust: three burrs on tail, flank and crest
  osk.pose = 'low'; osk.lookAt = false; g.oskA.yaw = -2.3; await g.wait(.9); let n = 0;
  const spots = [['t4', .15, .20, .56, 'his tail'], ['hip', .45, Math.PI + .30, .60, 'his side'], ['chest', .55, 1.42, .98, 'his back']].map(([b, z, a, L, n]) => { const [p, d] = osk.skin(b, z, a), m = thornGeo(L); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), d); m.rotateY(a > 2 ? 2 : .4);
    // The crest thorn curves away from her face above the grip.
    if (b === 'chest') m.rotateX(-.24);
    osk.J[b].add(m); const gl = glowSprite('#ff8ab0', 1.3, .5); gl.position.y = L * .8; m.add(gl); g.scope.o.push(m); return { m, n, b, d, L, gl, p0: p.clone(), done: false, w: () => m.localToWorld(V(0, L * .6, 0)) }; });
  g.goal('Pull out the three thorns', 'The biggest is up on his back. Walk up along his tail.', () => { const s = spots.find(q => !q.done); return s ? s.w() : null; }, 'He’s hurting, and he can’t reach them himself');
  spots.forEach((s, i) => { s.it = g.use(`Pull the thorn from ${s.n}`, s.w, async () => { s.done = true; s.it.off(); await pullThorn(g, s, i); n++; g.ui.sub(`${n} of 3`); }, i === 2 ? 1.7 : 2.5, { ry: i === 2 ? 1.3 : 2.4 }); });
  if (g.reviewSeeking) for (const spot of spots) {
    // Rebuild the walkable back for the last thorn. pullThorn takes its
    // opening pose and camera from the position where the player arrived.
    settleOsk();
    g.oskBody.set(true, heightAt(g.oskA.pos.x, g.oskA.pos.z));
    const mid = spot.w(), back = spot.b === 'chest';
    const away = back ? fwd(g.oskA.yaw).negate() : V(0, 1, 0).transformDirection(spot.m.matrixWorld).setY(0).normalize();
    const p = mid.clone().addScaledVector(away, back ? .6 : .85);
    pl.put(p.x, g.phys.floor(p.x, back ? mid.y : heightAt(p.x, p.z), p.z).y, p.z, yawTo(p, mid));
    await spot.it.fn();
    g.oskBody.set(false);
  }
  await g.until(() => n >= 3 && !g.cut); await g.wait(.6);
  await g.scene_(async () => { const o = g.oskA.pos; pl.put(hx + 4, null, hz + 3.5, .7); osk.pose = 'stand'; osk.mood = 'happy'; g.later(3.2, () => { if (osk.mood === 'happy') osk.mood = 'glad'; }); g.audio.play('home'); g.oskA.yaw = yawTo(o, pl.pos); osk.lookAt = true; g.oskV('joy', { v: .8, len: .8 }); osk.happy = 2.4; g.shot(V(hx + 9, hy + 2.8, hz + 2), V(hx, hy + 1.8, hz - 1), V(hx + 8, hy + 3, hz + .5), V(hx, hy + 2, hz - 1), 4); await g.wait(1.6); g.audio.s('bell'); await g.lines([['Tansy', 'All better. Your bell’s so pretty. Is that for when somebody needs you?', 'happy'], ['Osk', 'Hrrrm.']]);
    // She tells him the thing she has not told anybody. He puts his chin on the ground so as to be the right height for it
    {
      osk.lookAt = false; osk.pose = 'low'; osk.happy = 0;
      g.audio.play('hush');
      await g.wait(1.3);
      const was = pl.pos.clone(), moment = confide(g);
      g.spark.to(.78, 4);
      try {
        moment.wide();
        await g.wait(2);
        await g.say('Tansy', 'My sister’s gone quiet.', 'low');
        await g.wait(1.1);
        await g.say('Tansy', 'She used to be the loudest person in the whole WORLD.', 'soft');
        await g.wait(.7);
        await g.say('Osk', 'Hrrm?');
        moment.close();
        await g.wait(.4);
        await g.say('Tansy', 'It’s all right. I’m going to fix it.', 'brave');
        moment.touch();
        await g.wait(1.7);
      } finally {
        moment.end();
        pl.pos.copy(was);
        pl.yaw = pl.yawT = yawTo(was, g.oskA.pos);
        osk.pose = 'stand';
      }
      g.audio.play('home');
    }
    // The same shadow again, and he knows what it is
    { osk.lookAt = false; osk.mood = 'worry'; osk.happy = 0; g.audio.level(.12, .5); g.audio.s('gale', { v: .3 }); overhead(g, V(hx + 40, 0, hz + 26), V(hx - 44, 0, hz - 24), 6.6, { s: .62, k: .95 }); pl.p.setFace('worry'); pl.p.gaze = V(o.x, o.y + 40, o.z); g.shot(V(hx + 13, hy + 8.4, hz + 11), V(hx + 1, hy + 1.2, hz - 1), V(hx + 11.6, hy + 7.4, hz + 9.6), V(hx + 1, hy + 1.6, hz - 1), 5.6, ease.io, 52, 48); await g.wait(2.6); osk.play('flinch', { k: .5, d: .9 }); g.oskV('low', { v: 1.2 }); g.cam.shake = .12; await g.wait(2.6);
      const h = pl.pos.clone().add(V(0, .95, 0)), n = V(o.x - pl.pos.x, 0, o.z - pl.pos.z).normalize(), sd = V(-n.z, 0, n.x); osk.lookAt = true; g.shot(h.clone().addScaledVector(n, -3.6).addScaledVector(sd, 2.1).add(V(0, .5, 0)), h.clone().addScaledVector(n, 1.5).add(V(0, .65, 0)), h.clone().addScaledVector(n, -3.1).addScaledVector(sd, 1.8).add(V(0, .35, 0)), h.clone().addScaledVector(n, 1.5).add(V(0, .7, 0)), 12, ease.io, 48, 45); await g.lines([['Tansy', 'You don’t like that one up there. Was that who hurt you?', 'worry'], ['Osk', 'Rrrrm.']]); pl.p.gaze = null; osk.mood = 'happy'; g.audio.level(1); await g.lines([['Tansy', 'Then somebody ought to go up there and tell it off. …Me? You want me to come too? Really?', 'joy']]); g.spark.to(.9, 2); await g.wait(.3); await g.lines([['Tansy', 'Can my sister come? Nobody could be sad and FLY. Not both at the same time.', 'joy']]); }
    osk.lookAt = false; osk.pose = 'bow'; await g.wait(.8); }, 'secret');
  osk.pose = 'bow'; g.goal('Climb onto Osk’s back', '', () => g.oskA.pos.clone().add(V(0, 3, 0)), 'He’s offering you a lift'); await g.press_('Ride Osk', () => g.oskSide(), 3.4, { ry: 5 }); g.spark.to(1, 6); g.mount(false); g.audio.play('ride'); g.ui.hint(g.input.mode === 'touch' ? 'Push the stick further to gallop, {jump} to leap' : '{move} to ride, {run} to gallop, {jump} to leap', 8);
  const end = g.at(-38, -160), WW = new Wildwood(g), W = WW.rings.map(q => q.p), NR = W.length, run = new Course(g, rings3(W, V(-30, W[NR - 1].y, -158)), { r: 3.5, color: '#c98f3a', fly: false, after: V(end.x, end.y + 3, end.z), onHit: n => g.audio.s('collect', { n: (n - 1) % 12 }), onNext: () => g.ui.sub(run.hit === NR ? `All ${NR} rings!` : `Leaf rings ${run.hit} of ${NR}`) }); g.goal('Ride through the wild wood to the pond', `Leaf rings 0 of ${NR}`, () => run.cur?.p || end, 'Juniper said she’d meet you there'); g.b.chimes.forEach(c => c.ring = 0);
  // What there is to say about it, which is not a lot, because she is mostly laughing
  { const T = (d, ...l) => WW.on(d, () => chat(g, l)); T(16, ['Tansy', 'Hold on, me! We’re GOING!', 'joy']); T(66, ['Tansy', 'These trees are OLDER than Gran!', 'wow']); T(108, ['Tansy', 'Osk! Osk, JUMP on it!', 'joy']); T(170, ['Tansy', 'Again! Again!', 'laugh']); T(203, ['Tansy', 'BIRDS! Oh, look at them all go!', 'wow']); T(276, ['Tansy', 'It’s like running through a sunset!', 'joy']); T(330, ['Tansy', 'I can smell rain. That’s the pond!', 'happy']); WW.ev.sort((a, b) => a.d - b.d); }
  await g.until(() => pl.mode === 'osk' && hyp(g.oskA.pos.x - end.x, g.oskA.pos.z - end.z) < 11); g.sky.to('rain', 7); g.audio.s('thunder', { v: .3, delay: .4 });
  await g.scene_(async () => { const o = g.oskA; o.pos.copy(g.at(-42, -160)); o.yaw = -1.5; o.sp = 0; osk.root.rotation.y = o.yaw; pl.seat(.016); g.oskScript = true; g.each(dt => { osk.update(dt, { pose: 'stand', speed: 0 }); if (pl.mode === 'osk') pl.seat(dt); }); await g.shot(V(-33, 8, -151), V(-42, 5, -160), V(-30, 7, -154), V(-42, 5.4, -160), 3); await g.lines([['Tansy', 'That was the best thing that has ever happened. To anyone. Ever.', 'joy'], ['Tansy', 'Oh. A raindrop.', 'wow']]); await g.fade(1, 1.2); }, 'raindrop');
  await g.outro();
}
// 3 ------------------------------------------------------------------------------------
async function rain(g) {
  const { pl, juni, osk } = g; g.spark.set(.85); juni.p.glad = .35; g.sky.set('rain'); g.audio.play('rain'); pl.put(-34, null, -159.5, -1.5); g.cam.behind(-1.5, .2); pl.brolly = true; const oy = -1.9; g.putOsk(-11, oy, -151, -1.35 + Math.PI * 0, 'umbrella'); osk.setUmbrella(true); osk.mood = 'glad'; g.oskScript = true; let ob = 0; const bob = g.each(dt => { osk.root.position.y = oy + Math.sin(g.t * 1.3) * .06 - Math.sin(ob * Math.PI) * .3; ob = Math.max(0, ob - dt * 2.5); osk.root.rotation.y = g.oskA.yaw; osk.update(dt, { pose: 'umbrella', speed: 0 }); });
  pondKit(g); show(juni).put(17, .1, -170, .8); juni.held = true; juni.pos.y = .12; juni.jy = 1; juni.pose = 'idle'; juni.st = { brolly: true, over: { aR: 2.75, aRz: .54, fR: .15 } }; g.jBrolly.visible = true;
  osk.update(.016, { pose: 'umbrella' }); for (let i = 0; i < 40; i++) osk.update(.05, { pose: 'umbrella' }); osk.root.updateMatrixWorld(true); const uw = osk.umb.getWorldPosition(V()); const uc = g.col(g.phys.cyl(uw.x, uw.y - 1.35, uw.z, 3.1, 1.2, { bounce: 17.5, cam: false, unsafe: true })); uc.onBounce = () => { ob = 1; osk.happy = .8; g.oskV('grunt', { v: .5, up: 1.2 }); }; g.col(g.phys.cyl(-11, -3, -151, 1.5, 4.4, { cam: false }));
  // Luminous garden: grows as drops come home
  const C = V(20, 0, -149), garden = new THREE.Group(); garden.position.copy(C); g.add(garden); { const lm = lilyMat(), lf = (r, x, y, z, ry) => { const m = mesh(lilyPad(r), lm); m.position.set(x, y, z); m.rotation.y = ry; garden.add(m); g.scn.koi.cover.push({ x: C.x + x, z: C.z + z, r, m }); }; lf(5.6, 0, .40, 0, .4); for (let i = 0; i < 6; i++) { if (i === 2) continue; const a = i / 6 * TAU + .3; lf(1.9 + (i % 3) * .2, Math.cos(a) * 8.1, .06, Math.sin(a) * 8.1, a * 2.3); } garden.add(mesh(place(rockGeo(9, '#7d7390', .4), 0, -.9, 0, 0, 0, 0, 3.6, 1.9, 3.6), rockMat)); } const isl = g.col(g.phys.cyl(C.x, -1, C.z, 5.3, 1.46, { surf: 'grass' })); const big = lotus(4.4, '#ff86c4', '#fff3ff', .1); big.userData.open(0); big.scale.setScalar(.3); big.position.y = .78; garden.add(big); const minis = Array.from({ length: 10 }, (_, q) => { const i = q < 4 ? q : q + 2, a = i / 12 * TAU + .3, d = i % 2 ? 8.4 : 8.1, l = lotus(.8 + (i % 3) * .3, ['#7fd6ff', '#ff9ccb', '#c49bff'][i % 3], '#ffffff', .5); l.position.set(Math.cos(a) * d, i % 2 ? .05 : .13, Math.sin(a) * d); l.scale.setScalar(.001); garden.add(l); const gl = glowSprite(['#7fd6ff', '#ff9ccb', '#c49bff'][i % 3], 4, 0); gl.position.copy(l.position).add(V(0, .8, 0)); garden.add(gl); return [l, gl, .8 + (i % 3) * .3]; }); const bg = glowSprite('#ff9fe0', 16, 0); bg.position.y = 3; garden.add(bg); let grow = 0, gT = 0, hk = 1, hT = 1; g.each(dt => { hk = damp(hk, hT, hT ? 1.3 : 3.2, dt); grow = damp(grow, gT * hk, hT ? 1.6 : 3, dt); big.scale.setScalar(lerp(1.2, 4.4, grow)); big.userData.open(smooth(.55, 1, grow)); big.userData.mat.emissiveIntensity = .1 + grow * .55; bg.material.opacity = grow * .5; minis.forEach(([l, s, z], i) => { const k = clamp(grow * 1.4 - i / 10 * .5); l.scale.setScalar(z * k + .001); s.material.opacity = k * .5; }); });
  // Four winds to ride, one after the other, each with five drops strung along it and a few gold petals for anyone who leans out to catch them
  const winds = POND_WINDS.map((q, i) => g.wind.add(q, { v: [9.5, 10.5, 11, 11][i], on: 0 })); let wi = 0;
  const spots = winds.flatMap((s, i) => [.20, .36, .52, .68, .84].map((u, k) => s.at(u, .55, k * 1.9 + i).toArray())), WN = V(); let n = 0; const dm = toon({ key: 'drop', color: '#9fe8ff', emissive: '#4fc8ff', ei: 1.3, rim: 1 }), dg = new THREE.SphereGeometry(.26, 14, 12); { const p = dg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - y / .26 * .82; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 2.1); } } dg.computeVertexNormals(); } const drops = spots.map(s => { const m = mesh(dg, dm, false, false); m.position.set(...s); m.add(glowSprite('#7fdcff', 2.4, .6)); g.add(m); return { m, y: s[1], st: 0, t: 0 }; });
  const tally = () => g.ui.tally(`<span>${DROP}${n}/20</span>${g.pond.html()}`); g.onPad = tally; g.each(dt => { drops.forEach((d, i) => { if (d.st === 2) return; if (d.st === 1) { d.t += dt * 1.3; const k = Math.min(1, d.t); d.m.position.lerpVectors(d.a, V(C.x, 2.2, C.z), k * k); d.m.position.y += Math.sin(k * Math.PI) * 5; if (k >= 1) { d.st = 2; d.m.visible = false; g.fx.burst(V(C.x, 2.4, C.z), 12, [.5, 1.3, 1.9], 4); gT = Math.max(gT, Math.floor(n / 5) * 5 / 20 * .86); } return; } d.m.position.y = d.y + Math.sin(g.t * 2 + i) * .16; d.m.rotation.y += dt * 2; const p = pl.pos, w = i / 5 | 0; d.k = damp(d.k || 0, w <= wi ? 1 : 0, 3, dt); d.m.visible = d.k > .02; d.m.scale.setScalar(d.k * (pl.windy ? 1.25 : 1)); if (w <= wi && !g.cut && Math.hypot(d.m.position.x - p.x, d.m.position.z - p.z, d.m.position.y - p.y - .7) < 2.7) { d.st = 1; d.a = d.m.position.clone(); n++; g.audio.s('collect', { n: (n - 1) % 11 }); g.fx.burst(d.a, 12, [.5, 1.3, 1.9], 3); tally(); if (n % 5 === 0 && n < 20) { g.audio.s('good'); wi = n / 5; trail(); if (n === 10) breath(); g.later(1.6, () => g.ui.hint(['', 'The garden is waking up! Bounce on the glowing pads to call the next wind.', 'Halfway there. The garden has colour in it again.', 'One wind left, and it goes right over the top.'][wi], 5)); } } }); });
  // Gold petals weave from side to side. Nobody needs them. They are just nice to catch
  const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, .42), side: THREE.DoubleSide }), gg = leafGeo(4, 6, .5, .5); gg.scale(.42, .42, .42); const gold = winds.flatMap((s, w) => Array.from({ length: w === 3 ? 20 : 11 }, (_, k) => { const u = .15 + k * (w === 3 ? .04 : .073), x = 1.75 * Math.sin(k * 1.15 + w), m = mesh(gg, gm, false, false); m.position.copy(s.at(u, Math.abs(x), x < 0 ? Math.PI : 0)); m.visible = false; g.add(m); return { m, w, k, on: true }; })); let gn = 0; g.each(dt => { const p = pl.pos; for (const q of gold) { q.m.visible = q.on && q.w <= wi; if (!q.m.visible) continue; q.m.rotation.set(g.t * 1.3 + q.k, g.t * 2.2 + q.k, 0); if (!g.cut && Math.hypot(q.m.position.x - p.x, q.m.position.z - p.z, q.m.position.y - p.y - .7) < 1.35) { q.on = false; gn++; g.audio.s('chime', { n: gn % 3 }); g.fx.burst(q.m.position, 9, [1.9, 1.3, .4], 2.6, .08); g.pond.score += 15; g.ui.pop('+15', q.m.position.clone().add(V(0, .6, 0)), g.gfx.cam, '#ffe08a'); tally(); } } });
  // Each wind is asleep until she has bounced on every glowing pad of its trail. The trails are loops that end where the wind comes up,
  // so the final bounce throws her into it, or one hop away. A glowing pad springs higher, and wherever she lands a flower opens and stays
  const K = g.pond, TR = [[0, 19, 20, 3, 2, 1], [7, 26, 27, 9, 21, 8], [11, 22, 23, 13, 12], [15, 24, 16, 17, 25]].map(l => l.map(i => K.pads[i])), lit = new Map(), rg = new THREE.RingGeometry(.84, 1, 64).rotateX(-Math.PI / 2), HU = ['#ffd76a', '#8fe3ff', '#ff9fce', '#b8f58a']; let hops = [];
  const trail = () => { hops = TR[wi].slice(); for (const q of hops) { const c = new THREE.Color(HU[wi]).multiplyScalar(1.5), m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })), s = glowSprite(HU[wi], q.r * 3.4, 0); g.add(m); g.add(s); m.renderOrder = 5; lit.set(q, { m, s, k: 0, w: wi }); if (!q.flower) q.c.bounce = 11.2; } upd(); };
  // The pads of a trail all open in one colour, so that by the end four garlands of flowers run round the pond
  K.tint = q => hops.includes(q) ? [['#ffc94f', '#fffbe2'], ['#6fcfff', '#ecfaff'], ['#ff86ba', '#fff0f6'], ['#b384ff', '#f5eaff']][wi] : null;
  K.hit = q => { const i = hops.indexOf(q); if (i < 0) return; hops.splice(i, 1); K.score += 25; const N = TR[wi].length, k = N - hops.length, p = V(q.x, q.m.position.y + q.top + .1, q.z), c = new THREE.Color(HU[wi]); g.audio.s('collect', { n: k + wi }); g.fx.burst(p, 24, [c.r * 1.8, c.g * 1.8, c.b * 1.8], 4.4, .10);
    if (!hops.length) { winds[wi].on = 1; g.audio.s('good'); g.audio.s('whoosh'); g.ui.hint(wi ? 'Here comes the wind!' : 'Here comes the wind! Your umbrella opens by itself and up you go.', 5); } upd(); };
  let fold = false; g.each(dt => { K.hk = hk; if (hk < .995 || fold) { fold = hk < .995; for (const q of K.flowers) q.m.userData.open?.(fold ? lerp(.04, 1, hk) : 1); } for (const [q, e] of lit) { const i = hops.indexOf(q), on = i >= 0, nx = i === 0; e.k = damp(e.k, on ? 1 : 0, 4, dt); if (!on && e.k < .01) { e.m.removeFromParent(); e.s.removeFromParent(); e.m.material.dispose(); lit.delete(q); continue; } const y = q.m.position.y + q.top + .06, b = .5 + .5 * Math.sin(g.t * 3.4 - i * .8); e.m.position.set(q.x, y, q.z); e.m.scale.setScalar(q.r * (nx ? .86 + .16 * b : .90)); e.m.material.opacity = e.k * (nx ? .75 + .25 * b : .42); e.s.position.set(q.x, y + .5, q.z); e.s.material.opacity = e.k * (nx ? .34 + .16 * b : .16); }
    // Coming down close beside a glowing pad, she is helped onto it
    const p = pl.pos; if (!pl.grounded && !pl.windy && !g.cut && pl.vel.y < 0 && p.y < 3.6) for (const q of hops) { const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz); if (d > q.r * .6 && d < q.r + 1.5) { const v = Math.min(2.4 * dt, d - q.r * .6) / d; p.x += dx * v; p.z += dz * v; break; } } });
  const sub = () => hops.length ? `Bounce on the glowing pads to call the wind. ${TR[wi].length - hops.length} of ${TR[wi].length}` : `Ride the wind and catch the rain-lights. Wind ${wi + 1} of 4`, upd = () => g.goal('Wake the great lotus', sub(), aimAt, 'Its wind can lift Osk above the clouds'), left = () => drops.filter((d, i) => !d.st && (i / 5 | 0) === wi), aimAt = () => { if (hops.length) return hops[0].m.position; const L = left(); if (!L.length) return null; return pl.windy?.s === winds[wi] ? L[0].m.position : winds[wi].P[4]; };
  g.onWind = (s, inn) => { if (inn) { g.once('wind', 'Lean with {move} while the wind carries you'); return; } const w = winds.indexOf(s); if (w < 0) return; if (w < wi || n >= 20) s.on = 0; else if (left().length) { const k = left().length; g.ui.hint(`${k} rain-light${k > 1 ? 's' : ''} left in this wind. Bounce back in where it starts.`, 5); } };
  // Halfway through, something crosses over the pond, and every flower shuts until it has gone by
  const breath = async () => { await g.wait(1.4); await g.until(() => !pl.windy && !g.cut && pl.pos.y < 4.5 && pl.vel.y < 4); await g.scene_(async () => { pl.held = true; { let q = K.pads[0], bd = 1e9; for (const c of K.pads) { const d = hyp(c.x - pl.pos.x, c.z - pl.pos.z); if (d < bd) { bd = d; q = c; } } pl.put(q.x, q.m.position.y + q.top + .02, q.z, yawTo(q, C)); } g.audio.level(.15, .6); g.audio.s('gale', { v: .3 }); overhead(g, V(82, 0, -118), V(-44, 0, -184), 7.4, { s: .95, k: .95, at: C }); g.shot(V(-9, 25, -121), V(24, 0, -150), V(-5, 22, -124), V(20, 0, -152), 7.6, ease.io, 54, 50); await g.wait(2.1); hT = 0; g.audio.s('mothBreath', { v: .35 }); osk.mood = 'worry'; g.oskV('low', { v: 1.2 }); await g.wait(2.5); await g.say('Tansy', 'All the flowers shut! Something went over.', 'worry'); hT = 1; g.audio.level(1); osk.mood = 'glad'; g.audio.s('good'); await g.wait(.7); await g.say('Juniper', 'They’re opening again. See? They were only holding their breath.', 'tender'); await g.wait(.4); }, 'shadow'); hT = 1; pl.held = false; osk.mood = 'glad'; g.audio.level(1); };
  await g.intro(2, 'Dancing in the Rain', 'Rainy twilight'); g.fade(0, 1.4);
  await g.scene_(async () => { pl.yawT = -1.45; g.shot(V(-38, 7, -169), V(-10, 3, -152), V(-31, 5, -166), V(-8, 3.4, -151), 5.5); g.later(1.3, () => { osk.happy = 1; g.oskV('hm', { v: 1.1 }); }); await g.wait(3); await g.say('Tansy', 'He’s got a FLOWER! It’s bigger than our kitchen!', 'joy'); g.oskV('chuff', { v: 1 });
    // Juniper, on the other side of the water, by herself under a leaf. It takes her two goes to hear
    juni.p.setFace('low'); juni.pose = 'idle'; juni.p.gaze = V(12.4, -.5, -171.6); juni.yaw = juni.yawT = yawTo(juni.pos, V(11, 0, -176)); g.audio.level(.55, 1.2); g.audio.s('drops'); g.shot(V(8.6, 1.5, -177.6), V(16.6, 1.15, -170.3), V(12.9, 1.30, -173.9), V(16.9, 1.18, -170), 7.5, ease.io, 44, 38); await g.wait(2.2); await g.say('Tansy', 'JUNI! Juni, over HERE!', 'joy'); await g.wait(1.5); await g.say('Tansy', '…Juni?', 'worry');
    // Her feet stay on the pad, so the normal walking turn is disabled.
    // Look across the water first, then follow with the shoulders.
    juni.p.gaze = pl.pos.clone().add(V(0, 1, 0));
    juni.p.setFace('wow');
    juni.p.play('startle', { any: true });
    const from = juni.yaw, turn = angDiff(from, yawTo(juni.pos, pl.pos));
    let heard = 0;
    await g.until(dt => {
      heard += dt;
      juni.yaw = from + .60 * turn * smooth(.13, .8, heard);
      return heard >= .8 || g.skipping;
    });
    juni.p.setFace('mask'); juni.pose = 'wave'; g.audio.level(1, 1); await g.wait(.6); await g.say('Juniper', 'There you are! And your friend is a… what IS he?', 'mask'); g.oskV('ask', { v: 1.3 }); juni.pose = 'idle';
    // Frame the hop from the bank she actually stands on. Leave room
    // above her during takeoff, then move closer as her smile falls.
    const bank = (x, y, z) => pl.pos.clone().add(V(x, y, z));
    g.shot(bank(2.2, 1.36, 1.42), bank(0, .84, 0), bank(1.64, 1.18, 1.06), bank(0, .85, 0), 7, ease.io, 42, 38);
    pl.p.play('hop', { any: true }); await g.say('Tansy', 'He’s OSK! He can FLY! He’s going to take us right over the clouds, and then you’ll…', 'joy'); g.oskV('joy', { v: .8 }); pl.p.setFace('worry'); await g.wait(.8); await g.say('Tansy', 'But he can’t take off in the rain.', 'calm'); g.oskV('sigh', { v: 1.1 }); g.shot(V(13.4, 1.32, -173.4), V(17, 1.2, -170), V(13.8, 1.3, -173.0), V(17, 1.2, -170), 7, ease.io, 38, 34); await g.say('Juniper', 'And then I’ll what?', 'calm'); await g.say('Tansy', 'NOTHING! You’ll like it!', 'joy'); juni.p.setFace('soft'); await g.wait(1.0);
    g.shot(V(4, 9, -170), V(20, 1.5, -149), V(8, 7, -166), V(20, 2, -149), 11); await g.lines([['Juniper', 'Then he needs the great lotus. Fill it with rain-lights and it opens, and the wind that comes out could lift a house.', 'calm'], ['Juniper', 'Bounce on the glowing pads and the wind will wake up. Then let your umbrella catch it.', 'happy']]); juni.p.gaze = null; juni.yaw = juni.yawT = .8; }, 'far-shore');
  trail(); tally(); g.ui.hint('Hop from glowing pad to glowing pad. Hold {jump} to bounce higher.', 9); g.later(40, () => { if (n < 1) g.ui.hint(hops.length ? 'The arrow points to the next glowing pad. Any order will do.' : 'See the bright ribbons over the lily pad? Bounce into them and they will carry you.', 8); });
  if (g.reviewSeeking) {
    // The shadow passes after the second wind. The garden must already
    // have flowers to close, and the lights she collected should be gone.
    const collected = count => {
      n = count;
      for (const d of drops.slice(0, count)) { d.st = 2; d.m.visible = false; }
    };
    collected(10);
    grow = gT = .86 * n / 20;
    wi = 2;
    trail();
    pl.put(hops[0].x, 0, hops[0].z);
    await breath();
    collected(20);
    hops = [];
  }
  await g.until(() => n >= 20 && drops.every(d => d.st === 2) && !pl.windy && pl.pos.y < 6); gold.forEach(q => q.on = false); gT = 1; isl.on = false; const top = g.col(g.phys.cyl(C.x, 1, C.z, 3.6, 1.6, { bounce: 30, cam: false })); let flung = false; top.onBounce = () => flung = true; g.audio.s('big');
  await g.scene_(async () => { juni.pos.set(16, .7, -145.6); juni.yaw = -2.2; juni.p.root.rotation.y = juni.yaw; g.col(g.phys.cyl(16, 0, -145.6, 1, .7)); await g.shot(V(4, 6, -164), V(20, 3, -149), V(6, 9, -162), V(20, 4, -149), 4.4); juni.st = {}; g.jBrolly.visible = false;
    // "Oh, I'm not really…" And a leaf that has been filling up for an hour chooses that moment
    { const m = V(11.2, .14, -143.4), vw = V(m.x - 3.4, 0, m.z - .9).sub(m).setY(0).normalize(), sd = V(-vw.z, 0, vw.x), at = (f, r, y) => m.clone().addScaledVector(vw, f).addScaledVector(sd, r).add(V(0, y, 0)); pl.held = true; danceMarks(g, at, false); const jy = Math.atan2(-vw.x + sd.x * .7, -vw.z + sd.z * .7), ty = Math.atan2(-vw.x - sd.x * .9, -vw.z - sd.z * .9); juni.yaw = juni.yawT = jy; juni.p.root.rotation.y = jy; pl.yaw = pl.yawT = ty; pl.pose = 'cheer'; pl.p.setFace('joy'); juni.p.setFace('mask');
      const L = new THREE.Group(), leaf = mesh(lilyPad(.62), lilyMat()); L.position.copy(at(-.51, .40, 0)); const st = mesh(tube([V(0, -1.2, 0), V(-.08, .6, 0), V(-.02, 1.8, .04), V(0, 2.36, 0)], .028, '#5f8f45', 14, 6), plainMat); L.add(st); leaf.position.set(0, 2.38, 0); leaf.rotation.order = 'YXZ'; leaf.rotation.y = Math.atan2(vw.x, vw.z); L.add(leaf); g.add(L); const D = new Drench(g, leaf);
      g.shot(at(3.5, -.25, 1.25), at(0, 0, 1.02), at(3.0, -.15, 1.2), at(0, .02, 1.05), 9, ease.io, 44, 40); await g.wait(.5); await g.say('Tansy', 'It’s lit up like a LANTERN! Come on, Juni! DANCE!', 'joy'); pl.pose = 'idle'; await g.wait(.22); joinHands(g, at, vw, sd); await g.wait(.30);
      // Up there, over her head, and nobody has noticed: a leaf as full as it will go
      g.audio.play('mop', 'T'); g.audio.level(1, .3); D.sag = 1; g.audio.s('drops', { v: .7 }); g.shot(at(1.55, .95, 1.30), at(-.62, .42, 2.36), at(1.40, .90, 1.35), at(-.60, .42, 2.42), 4, ease.io, 56, 52); g.cam.shot.low = 1; await g.wait(2.0);
      const wide = [at(3.35, -.02, 1.02), at(0, .16, 1.36), at(3.0, 0, 1.02), at(0, .16, 1.30)]; g.shot(...wide, 6, ease.io, 50, 46); D.sag = 1.6; g.later(1.0, () => { D.sag = 2.2; g.audio.s('creak'); }); await g.say('Juniper', 'Oh, I’m not really…', 'mask');
      // Down it comes, all of it at once
      D.pour(juni.p); g.audio.s('squish'); await g.until(() => D.hit || g.skipping); g.audio.s('bigsplash', { v: .8 }); g.audio.s('splash'); g.audio.play('mop', 'S'); juni.p.gaze = null; juni.p.letGo(); pl.p.letGo(); juni.p.setFace('hurt'); juni.p.play('drench', { any: true }); D.wet(juni.p, 1); g.cam.shake = .05; await g.wait(.18); pl.p.setFace('wow'); pl.p.play('startle', { any: true }); await g.wait(1.25);
      // Water running off her nose, her sleeves, the ends of her hair; elbows in, teeth going
      // Sweep the left elbow forward before the wrists cross. Stagger the
      // cuffs so her upper sleeve clears the coat as she hunches over.
      juni.st.add = { aL: .08, fL: -.06, rub: .10 };
      juni.yaw = juni.yawT = Math.atan2(-vw.x + sd.x * .16, -vw.z + sd.z * .16); juni.p.gaze = at(2.2, .30, 1.15); juni.p.root.rotation.y = juni.yaw; juni.p.stop(); juni.p.setFace('hurt'); juni.p.play('shiver', { any: true, d: 7 }); g.audio.s('chatter'); g.later(1.9, () => g.audio.s('chatter')); const bre = g.each(dt => D.breath(dt, juni)); g.shot(at(2.15, .20, 1.22), at(0, .20, 1.08), at(1.85, .24, 1.22), at(0, .24, 1.12), 7, ease.io, 42, 37); await g.wait(1.0); juni.p.setFace('wow'); g.audio.s('gasp', { who: 'Juniper' }); await g.wait(.45); await g.say('Juniper', 'Oh! That’s COLD!', 'wow'); await g.wait(.5); pl.p.stop(); pl.p.setFace('happy'); pl.p.play('gasp', { any: true }); await g.wait(.45); juni.p.gaze = null; g.off(bre); juni.p.stop('shiver');
      delete juni.st.add;
      // And out it comes, all by itself. Nobody is more surprised than she is
      juni.p.gaze = at(3.2, .1, 1.28); g.shot(at(1.9, .12, 1.22), at(0, .16, 1.14), at(1.5, .12, 1.24), at(0, .16, 1.17), 5, ease.io, 38, 34); juni.p.setFace('laugh'); juni.p.glad = 1; juni.p.play('hearty', { any: true }); g.audio.play('mop', 'D'); g.audio.level(1.1, .6); g.spark.to(1, 1.5); await g.wait(1.3); pl.p.setFace('laugh'); await g.wait(1.5); juni.p.gaze = null; keep(g, 'dance', [[pl.p.root, 'tansy'], [juni.p.root, 'juniper']], { at: V((pl.pos.x + juni.pos.x) / 2, pl.pos.y, (pl.pos.z + juni.pos.z) / 2) }); D.free(); g.drop(L); juni.p.gaze = null; }
    // They dance, and everybody joins in
    { const m = V(11.2, .14, -143.4); osk.mood = 'happy'; pl.held = true; const S = g.sprouts.slice(0, 6); S.forEach((s, i) => { const a = -.6 - 1.5 + i * .6; s.root.visible = true; s.joy = 1; s.target = null; s.pos.set(m.x + Math.cos(a) * 1.95, .12, m.z + Math.sin(a) * 1.95); s.root.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); });
      const dancers = [pl, juni], splash = V();
      for (const actor of dancers) {
        actor.pose = 'dance';
        actor.st = { over: {} };
        actor.p.stop();
      }
      let t = 0;
      const dn = g.each(dt => {
        ob = Math.max(ob, Math.abs(Math.sin(t * 2.1)) * .5);
        for (const actor of dancers) {
          const second = actor === juni, beat = t * 5.2 - (second ? .54 : 0);
          circleStep(actor, m, t, second);
          if (Math.floor(beat / Math.PI) !== Math.floor((beat - dt * 5.2) / Math.PI)) {
            const foot = Math.cos(beat) > 0 ? 'footL' : 'footR';
            actor.p.J[foot].getWorldPosition(splash);
            g.fx.splash(splash.setY(m.y), 6);
          }
        }
        t += dt;
      });
      pl.p.setFace('joy'); juni.p.setFace('joy'); g.audio.play('mop'); g.audio.s('sprout'); g.camFn((p, l, e, tt) => { const a = 2.95 - tt * .055, r = 4.3 - Math.min(tt, 14) * .085; p.set(m.x + Math.cos(a) * r, m.y + .95 + tt * .035, m.z + Math.sin(a) * r); l.set(m.x, m.y + .92, m.z); }, 60, 42, 42); await g.wait(4.6); await g.say('Tansy', 'You look like a MOP!', 'joy'); await g.say('Juniper', 'So do YOU! Oh, I don’t even care!', 'joy'); await g.wait(2.4); g.off(dn); S.forEach(s => s.joy = 0);
      for (const actor of dancers) actor.st = {};
      // Out of breath, holding on to each other
      { const vw = V(m.x - 3.4, 0, m.z - .9).sub(m).setY(0).normalize(), sd = V(-vw.z, 0, vw.x), at = (f, r, y) => m.clone().addScaledVector(vw, f).addScaledVector(sd, r).add(V(0, y, 0)), jy = Math.atan2(-vw.x + sd.x * .8, -vw.z + sd.z * .8), ty = Math.atan2(-vw.x - sd.x * .9, -vw.z - sd.z * .9); danceMarks(g, at, true); pl.pose = juni.pose = 'idle'; juni.yaw = juni.yawT = jy; juni.p.root.rotation.y = jy; pl.yaw = pl.yawT = ty; joinHands(g, at, vw, sd); pl.p.gaze = juni.p.J.head.getWorldPosition(V()); juni.p.gaze = pl.p.J.head.getWorldPosition(V()); juni.p.setFace('happy');
        g.audio.play('mop', 'E'); g.audio.level(1, 1.5); g.shot(at(2.7, .12, 1.12), at(0, .02, 1.02), at(2.3, .10, 1.12), at(0, .04, 1.04), 12, ease.io, 42, 38); await g.wait(1.6); await g.say('Juniper', 'I’d forgotten.', 'soft'); await g.say('Tansy', 'Forgotten what?', 'happy'); await g.wait(1.1); await g.say('Juniper', '…I’m going to remember this one, Tansy. For ever and ever.', 'tender');
        await g.wait(.18);
        pl.p.letGo(); juni.p.letGo();
        await g.wait(.42);
        pl.p.clearReach(); juni.p.clearReach();
        pl.p.gaze = juni.p.gaze = null; pl.pose = 'cheer'; pl.p.setFace('joy'); pl.yawT = Math.atan2(vw.x, vw.z); pl.pos.copy(at(-1.0, -.75, 0));
        // Tansy has already spun away to look at the flower. So only we see it: the smile stays up a breath too long, and then she looks at her own hands
        juni.yaw = juni.yawT = Math.atan2(-vw.x, -vw.z); juni.p.root.rotation.y = juni.yaw; g.shot(at(1.55, .42, 1.22), at(0, .16, 1.12), at(1.35, .40, 1.2), at(0, .20, 1.10), 8, ease.io, 40, 36); juni.p.setFace('happy'); await g.wait(1.7); g.audio.play('mop', 'F'); juni.p.setFace('soft'); await g.wait(.9);
        // She turns each palm over to look at it. Work from her shoulders
        // so the hands stay on their own sides as she catches her breath.
        const palms = V(), raising = g.t;
        for (const side of [-1, 1]) {
          const k = side === 1 ? 'R' : 'L', out = V();
          const forward = vw.clone().addScaledVector(sd, side * .32).normalize();
          const normal = V(0, -1, 0).addScaledVector(sd, -side * .16).normalize();
          juni.p.reach(k, () => {
            const t = g.t - raising, turn = smooth(.1, .9, t);
            juni.p.J['arm' + k].getWorldPosition(out).addScaledVector(vw, .265)
              .addScaledVector(sd, side * (.03 + .028 * turn));
            out.y += -.21 + turn * .075 + .012 * Math.sin(t * 2.3 + side * .68);
            return out;
          }, { rate: side > 0 ? 3.8 : 3, n: normal, f: forward, curl: .12 });
        }
        juni.p.gaze = () => juni.p.palm('R', palms).lerp(juni.p.palm('L'), .55);
        await g.wait(.9); juni.p.setFace('low'); let gd = 1; const f = g.each(dt => { juni.p.glad = gd = damp(gd, .35, 1.2, dt); }); await g.wait(2.0); g.off(f); juni.p.glad = .35; juni.p.letGo(); juni.p.gaze = null; }
      g.cam.shot = null; }
    pl.held = false; pl.pose = 'idle'; juni.pose = 'idle'; juni.pos.set(11.9, .14, -142.6); juni.yaw = -2.2; pl.put(11.0, .2, -143.9, -2.2); osk.mood = 'glad'; g.audio.play('rain', 'C'); g.audio.level(1, 1); await g.shot(V(4, 7, -162), V(20, 4, -149), V(5, 8, -161), V(20, 4.4, -149), 1.4); await g.say('Tansy', 'It’s AWAKE! One more bounce, right in the middle, and up we ALL go!', 'joy'); }, 'rain-dance');
  g.goal('Bounce on the great lotus', g.pond.n ? g.pond.sum() : '', V(C.x, 5, C.z), 'Up above the clouds, all three of you'); g.wind.add([[11.2, .9, -143.4], [11.2, 5, -143.6], [13, 8.6, -145], [16.6, 9.2, -147.2], [19.4, 6.6, -148.8], [20, 4, -149]], { v: 9 }); await g.until(() => flung || (hyp(pl.pos.x - C.x, pl.pos.z - C.z) < 3.4 && pl.pos.y > 2 && pl.pos.y < 5));
  g.audio.play('sky');
  g.off(bob);
  grow = 1; // At a direct review jump the growth animation hasn't run yet.
  await g.scene_(() => lotusLeap(g, C, big, bg), 'lotus-leap');
  await g.wait(.3);
}
// 4 ------------------------------------------------------------------------------------
// Osk comes in to land on an island: up and over the edge, a long glide, sails wide to brake, back feet first, and a settle
// Both of them hop on, he crouches, and with one great beat they are off
export async function takeOff(g, board) {
  const { pl, juni, osk } = g, o = g.oskA; g.oskScript = true; const a = pl.pos.clone(), y0 = pl.yaw, b = juni.pos.clone(); if (pl.pos.distanceTo(o.pos) > 9) a.copy(o.pos); board(); pl.hopOn = { a, yaw: y0, t: 0 }; pl.hopJ = b.distanceTo(o.pos) < 9 ? { a: b, t: -.45 } : null; let st = 0, t = 0; const y1 = o.pos.y, d = fwd(o.yaw), sd = V(-d.z, 0, d.x);
  const f = g.each(dt => { t += dt; if (st === 0) osk.update(dt, { pose: 'stand', speed: 0 }); else { const v = 5 + t * 9; o.pos.addScaledVector(d, v * dt * smooth(0, .5, t)); o.pos.y = y1 + 6.5 * smooth(0, 1.5, t); osk.update(dt, { pose: 'fly', speed: 0, pitch: .42 * bellT(t, 0, .25, .8, 1.7), flap: 1 }); } osk.root.rotation.y = o.yaw; pl.seat(dt); }), bellT = (x, a, b, c, e) => smooth(a, b, x) * (1 - smooth(c, e, x)); const c0 = o.pos.clone().addScaledVector(sd, 9.5).addScaledVector(d, -7).add(V(0, 3.2, 0));
  await g.camFn((p, l, k, tt) => { p.copy(c0).addScaledVector(d, st ? t * 3 : 0); l.copy(o.pos).add(V(0, 2.1, 0)); }, 1.55, 48, 48); osk.play('crouch'); g.camFn((p, l) => { p.copy(c0).addScaledVector(d, st ? t * 3.4 : 0).add(V(0, st ? t * 1.2 : 0, 0)); l.copy(o.pos).add(V(0, 2.1, 0)); }, 60, 48, 56); await g.wait(.52); st = 1; t = 0; osk.act = null; g.audio.s('whoosh'); g.audio.s('flap', { v: 1.2 }); g.landFx(.6); await g.wait(1.6); g.off(f); g.oskScript = false; pl.hopOn = pl.hopJ = null; juni.pose = 'ride'; pl.fly.speed = 15; pl.fly.pitch = .12; pl.fly.bank = 0; g.cam.behind(o.yaw, .2);
}
export async function landAt(g, e, yE, I) {
  const { pl, osk } = g, o = g.oskA, a = o.pos.clone(), y0 = o.yaw, p0 = pl.fly.pitch, v0 = fwd(y0).multiplyScalar(clamp(pl.fly.speed, 8, 17)); g.oskScript = true; const into = fwd(yE), app = e.clone().addScaledVector(into, -11).add(V(0, Math.max(7.5, Math.min(12, a.y - I.y)), 0)), D1 = clamp(a.distanceTo(app) / 11, 1.0, 2.6), D2 = 2.5; let t = 0, down = false; v0.y = Math.sin(p0) * 10; if (a.y < I.y + 2.5) { const r = V(a.x - I.pos.x, 0, a.z - I.pos.z).normalize(); v0.set(r.x * 6, 13, r.z * 6); }
  const v1 = into.clone().multiplyScalar(9).add(V(0, -3.2, 0)), herm = (A, va, B, vb, T, u, out) => { const u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = -2 * u3 + 3 * u2, h4 = u3 - u2; return out.set(h1 * A.x + (h2 * va.x) * T + h3 * B.x + h4 * vb.x * T, h1 * A.y + (h2 * va.y) * T + h3 * B.y + h4 * vb.y * T, h1 * A.z + (h2 * va.z) * T + h3 * B.z + h4 * vb.z * T); }, v2 = into.clone().multiplyScalar(1.2).add(V(0, -1.1, 0)), lp = a.clone(); let bank = pl.fly.bank, py = y0, pit = p0;
  const ln = g.each(dt => { t += dt; const one = t < D1; if (one) herm(a, v0, app, v1, D1, t / D1, o.pos); else { const u = clamp((t - D1) / D2); herm(app, v1, e, v2, D2, u, o.pos); } if (t >= D1 + D2) { o.pos.copy(e); o.yaw = osk.root.rotation.y = yE; if (!down) { down = true; osk.play('touch'); g.landFx(); } osk.update(dt, { pose: 'stand', speed: 0 }); pl.seat(dt); return; }
    const vx = (o.pos.x - lp.x) / dt, vy = (o.pos.y - lp.y) / dt, vz = (o.pos.z - lp.z) / dt, h = hyp(vx, vz); lp.copy(o.pos); const want = one && h > 1.5 ? Math.atan2(-vx, -vz) : yE, dy = angDiff(o.yaw, want); o.yaw += clamp(dy * 3.2, -2.1, 2.1) * dt; if (!one) o.yaw = dampAng(o.yaw, yE, 3.4, dt); bank = damp(bank, clamp(angDiff(py, o.yaw) / dt * .40, -.6, .6), 4, dt); py = o.yaw; pit = damp(pit, clamp(Math.atan2(vy, Math.max(4, h)), -.45, .6), 4, dt); const fr = smooth(D1 + .5, D1 + D2 * .72, t); osk.root.rotation.y = o.yaw; osk.update(dt, { pose: 'fly', speed: 0, pitch: pit * (1 - fr) * .8, bank, flare: fr }); if (osk.beat > .12) g.audio.s('flap', { v: .7 }); pl.seat(dt); });
  const sd = V(-into.z, 0, into.x), q = sd.dot(V(a.x - e.x, 0, a.z - e.z)) > 0 ? 1 : -1, c0 = e.clone().addScaledVector(sd, q * 13).addScaledVector(into, 7).add(V(0, 3.4, 0)); await g.camFn((p, l, k, tt) => { p.copy(c0).addScaledVector(sd, -q * Math.min(tt, 5) * .85).add(V(0, -Math.min(tt, 5) * .22, 0)); l.copy(o.pos).add(V(0, 1.6 - smooth(D1, D1 + D2, tt) * .2, 0)); }, D1 + D2 + 1.5, 52, 44); g.off(ln); g.oskScript = false;
}
// The great wings throw Juniper off. Tansy gets hold of her, and cannot keep hold. Then two umbrellas, a blue one and a red one, going different ways into the dark
export async function thrown(g, FM, fs) {
  const { pl, juni, osk } = g, o = g.oskA; { const y = o.yaw, d = fwd(y), rt = V(Math.cos(y), 0, -Math.sin(y)), J = juni.p.root, P = pl.p.root, H = V(), T = V(), U1 = V(), jv = V(), tv = V(), c = V(), A = V(), HJ = V(), gz = V(), UP = V(0, 1, 0), DN = V(0, -1, 0); let ph = 0, t = 0, tp = 0, roll = 0, slip = 0, spin = 0, bl = 0; J.rotation.order = P.rotation.order = 'YXZ';
    const shoulders = (q, v) => q.p.J.armL.getWorldPosition(v).add(q.p.J.armR.getWorldPosition(U1)).multiplyScalar(.5);
    const liftFrom = V(), seat = V();
    const u = g.each(dt => {
      t += dt; tp += dt; fs.at(dt, ph, tp, d, rt); const go = p => { ph = p; tp = 0; }; o.pos.addScaledVector(d, dt * [9, 5, 4, 7][ph]); o.pos.y -= dt * [1.5, 1.2, 2.5, 7][ph]; roll = damp(roll, ph ? 0 : Math.sin(t * 3) * .6, 3, dt); osk.root.rotation.y = y; osk.update(dt, { pose: 'fly', bank: ph === 3 ? Math.sin(tp * 2.2) * 1.1 : ph ? Math.sin(t * 5) * .22 : roll, pitch: ph === 3 ? -.55 : ph ? -.10 : 0, flap: 1 }); osk.root.updateMatrixWorld(true);
      if (!ph) { pl.seat(dt); return; }
      const rx = Math.sin(t * 5.3), ry = Math.cos(t * 4.1); osk.seat.getWorldPosition(T); T.y += .04;
      if (ph < 3) { pl.pos.copy(T).addScaledVector(rt, rx * .03); P.rotation.y = pl.yaw = y + Math.PI; pl.pose = 'kneel'; P.rotation.x = ph === 1 ? lerp(.10, -.20, slip) : -.34; P.rotation.z = rx * .05; }
      if (ph === 1) { // Flat out on the wind. Each of them has the other by the wrists; everything is worked out from the four hands outwards
        const k = smooth(0, .4, tp);
        juni.yaw = y;
        juni.pose = 'fall';
        J.rotation.x = -(1.70 + ry * .06) * k;
        J.rotation.z = Math.sin(t * 3.7) * .10 * k;
        const w = Math.sin(t * 9.1), O = juni.st.over; Object.assign(O, { lL: -.10 + w * .16, lR: -.02 - w * .16, kL: -.32 - ry * .14, kR: -.24 + ry * .14, sz: rx * .06 }); A.copy(d).negate().addScaledVector(rt, rx * .04); A.y = .10 + ry * .04 - slip * .05; A.normalize(); shoulders(pl, H).addScaledVector(A, .265); HJ.copy(H).addScaledVector(A, slip * .125);
        const an = .40 + ry * .05 - slip * .12;
        T.copy(d).multiplyScalar(-Math.cos(an));
        T.y += Math.sin(an);
        // Roll about her shoulders, not the old foot position inside Osk.
        // Keep the take-off point moving with the saddle until the wrists meet.
        osk.seat2.getWorldPosition(seat).add(liftFrom);
        c.copy(HJ).addScaledVector(T, .335 + slip * .03).lerp(seat, 1 - k);
        c.y += .14 * Math.sin(Math.PI * k);
        juni.pos.copy(c).sub(shoulders(juni, T).sub(J.position));
        juni.p.J.head.getWorldPosition(gz);
        pl.p.gaze = gz;
      }
      else { if (ph === 2 && tp <= dt * 1.5) { jv.copy(d).multiplyScalar(-1.2).addScaledVector(rt, -.8); jv.y = 1.5; }
        const open = ph > 2 || tp > .75; if (open && !bl) { bl = .001; g.audio.s('open'); g.jBrolly.visible = true; juni.pose = 'glide'; } if (bl) bl = Math.min(1, bl + dt * 4); jv.y = open ? damp(jv.y, ph > 2 ? -2.4 : -.7, 3, dt) : jv.y - 5 * dt; jv.x = damp(jv.x, rt.x * -2.6 - d.x, .9, dt); jv.z = damp(jv.z, rt.z * -2.6 - d.z, .9, dt); juni.pos.addScaledVector(jv, dt); spin += dt * (open ? 1.5 : .7); juni.yaw = y + spin; J.rotation.x = damp(J.rotation.x, open ? Math.sin(t * 2.3) * .30 : -.5, 3, dt); J.rotation.z = Math.sin(t * 1.9) * .34 * bl; }
      if (ph === 3) { const open = tp > 1.25; if (tp <= dt * 1.5) { tv.copy(d).multiplyScalar(7).addScaledVector(rt, 3.5); tv.y = 4.2; } if (open && !g.brolly.visible) g.audio.s('open'); g.brolly.visible = open; pl.pose = open ? 'glide' : 'fall'; tv.y = open ? damp(tv.y, -2.6, 5, dt) : tv.y - 9 * dt; tv.x = damp(tv.x, rt.x * 5, open ? 1.4 : .5, dt); tv.z = damp(tv.z, rt.z * 5, open ? 1.4 : .5, dt); pl.pos.addScaledVector(tv, dt); pl.yaw += dt * (open ? 1.1 : 2.6); P.rotation.x = open ? damp(P.rotation.x, Math.sin(t * 2.1) * .30, 5, dt) : P.rotation.x + dt * 4.2; P.rotation.z = open ? Math.sin(t * 1.7) * .36 : rx * .3; }
    }), set = p => { ph = p; tp = 0; };
    await g.scene_(async () => {
      g.oskScript = true; juni.held = pl.held = true; g.camFn((p, l) => { p.copy(o.pos).addScaledVector(d, 14.5).addScaledVector(rt, 3.4).add(V(0, 2.6, 0)); l.copy(o.pos).addScaledVector(d, -8).add(V(0, 6.4, 0)); }, 60, 52, 48); osk.mood = 'worry'; pl.p.setFace('worry'); fs.mode = 'behind'; g.audio.s('mothBreath', { v: .8 }); await g.wait(1.5); await g.say('Tansy', 'Juni, I’m so…', 'worry');
      await g.say('Juniper', 'LATER! Hold ON!', 'shout');
      await g.say('Juniper', 'Hold on to his collar! Tansy, I’m sor…', 'brave'); fs.mode = 'rear'; await g.wait(.55);
      fs.mode = 'throw'; g.audio.s('beat', { v: 1.3 }); g.audio.s('gale', { v: 1.2 }); g.cam.shake = 2.0; for (let i = 0; i < 60; i++) g.fx.add(o.pos.clone().add(V((Math.random() - .5) * 9, Math.random() * 5, (Math.random() - .5) * 9)), d.clone().multiplyScalar(24 + Math.random() * 14).add(V(0, -4, 0)), .8, .3, [.10, .09, .26, .8], 0, .6); g.jRide = false; set(1); pl.p.setFace('wow'); juni.p.setFace('wow'); osk.play('flinch');
      shoulders(juni, liftFrom).sub(osk.seat2.getWorldPosition(seat));
      // Reach toward one another immediately, including the first tick
      // before the new camera has advanced the airborne poses.
      A.copy(d).negate();
      H.lerpVectors(shoulders(pl, H), shoulders(juni, HJ), .5);
      HJ.copy(H);
      juni.st = { over: { sx: -.55, nx: -.95, hx: -.05, tL: -.7, tR: -.7, lLz: -.07, lRz: .07 } }; pl.st = { over: { sx: .06, nx: -.12 } };
      // Palm down over her wrist, palm up under mine. As it slips it goes from wrists, to hands, to fingers
      for (const [q, k, sd, at, sg] of [[pl, 'R', -1, H, 1], [pl, 'L', 1, H, 1], [juni, 'L', -1, HJ, -1], [juni, 'R', 1, HJ, -1]]) q.p.reach(k, () => at.clone().addScaledVector(rt, sd * .080).addScaledVector(A, sg * .034).add(V(0, sg * lerp(.023, .010, slip), 0)), { rate: 12, up: sg > 0 ? -.5 : -.2, n: () => sg > 0 ? UP : DN, f: () => A.clone().multiplyScalar(sg) });
      { const tall = g.gfx.cam.aspect < .8; g.camFn((p, l, e, tt) => { const k = ease.io(Math.min(1, tt / 5.5)); l.copy(pl.pos).addScaledVector(d, tall ? -.42 : -.60).add(V(0, .66, 0)); p.copy(l).addScaledVector(rt, lerp(2.9, tall ? 2.0 : 2.1, k)).addScaledVector(d, lerp(-.7, -.25, k)).add(V(0, lerp(.42, .16, k), 0)); }, 60, 46, 40); g.cam.shot.low = 1; } await g.wait(1.0); g.audio.level(.5, .6); await g.say('Tansy', 'I’ve got you! I’ve got you!', 'brave'); juni.p.setFace('worry'); await g.say('Juniper', 'Don’t let go!', 'worry');
      { let k = 0; const f = g.each(dt => { k = Math.min(1, k + dt / 1.0); slip = k * k; }); g.audio.s('creak'); await g.wait(1.0); g.off(f); }
      // Her hands are empty
      juni.p.letGo(); pl.p.letGo('L'); pl.p.gaze = null; pl.st = {}; juni.st = {}; pl.p.setFace('wow'); juni.p.setFace('wow'); set(2);
      // Keep reaching in Juniper's direction as she falls away, then let
      // the elbow yield. Her chest is soon many metres beyond arm's length.
      const shoulder = V(), out = V(), reach = (pl.p.o.ua + pl.p.o.fa) * pl.p.s;
      pl.p.reach('R', () => {
        pl.p.J.armR.getWorldPosition(shoulder);
        juni.p.J.chest.getWorldPosition(out).sub(shoulder);
        const extension = .94 - .21 * smooth(1.35, 3.95, tp);
        return out.clampLength(0, reach * extension).add(shoulder);
      }, { rate: 9, back: 5, up: -.2 });
      g.audio.level(0, .3); g.audio.s('whoosh');
      g.camFn((p, l, e, tt) => { p.copy(pl.pos).addScaledVector(d, 1.75).addScaledVector(rt, .95).add(V(0, 1.55, 0)); l.copy(pl.pos).add(V(0, .75, 0)).lerp(c.copy(juni.pos).add(V(0, .9, 0)), .55); }, 60, 50, 36); await g.wait(.55); g.say('Tansy', 'JUNIPER!', 'cry'); await g.wait(1.1); fs.mode = 'after'; await g.wait(1.2); g.sky.strike(o.pos.clone().addScaledVector(d, -90).add(V(0, -12, 0)), 1.2); g.audio.s('thunder', { v: .8 }); await g.wait(1.2);
      // And then she is falling too
      g.cam.shake = 1.4; g.audio.s('whoosh'); pl.p.letGo(); g.hush(); set(3); const c0 = pl.pos.clone(); g.camFn((p, l) => { p.copy(c0).addScaledVector(d, 11).addScaledVector(rt, 1.5).add(V(0, 1.6, 0)); l.copy(pl.pos).add(V(0, .7, 0)); }, 60, 40, 40); await g.wait(1.5); g.camFn((p, l, e, tt) => { const s = lerp(4.6, 8.5, smooth(0, 4, tt)); c.copy(pl.pos).sub(juni.pos); c.y *= .3; c.normalize(); p.copy(pl.pos).addScaledVector(c, s).add(V(-c.z * 1.5, 1.7, c.x * 1.5)); l.copy(pl.pos).add(V(0, 1.0, 0)).lerp(U1.copy(juni.pos).add(V(0, 1, 0)), .30); }, 60, 40, 40); await g.wait(1.5); g.audio.s('beat', { v: .8 }); fs.mode = 'under'; await g.wait(1.9); await g.fade(1, 1.3);
    }, 'falling'); g.off(u); for (const q of [pl, juni]) { q.p.letGo(); q.p.gaze = null; q.p.root.rotation.set(0, 0, 0); q.p.root.rotation.order = 'XYZ'; q.held = false; q.pose = 'idle'; } g.brolly.visible = g.jBrolly.visible = false; }
}
// Gran's red umbrella, that was Juniper's, that is Tansy's now.
// Rest the folded canopy against the outside of the pot. Reaching
// over the rim with the whole shaft below her hand is too high.
export function umbrellaPickup(pl, um, Y) {
  const stand = V(2.70, Y, 3.505), at = V(2.53, Y + .004, 3.745);
  um.position.copy(at);
  um.rotation.set(.045, 0, -.105);
  const top = um.localToWorld(V(0, .75, 0)), q0 = um.quaternion.clone();
  const q = new THREE.Quaternion(), turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const grip = V(), shaft = V(), brace = V(), P = pl.p;
  let t = 0;
  // Pivot about the hand. Resolve in the arm pass, after the body
  // has turned, so the handle never trails the wrist by a frame.
  const place = () => {
    const lift = smooth(0, .79, t), roll = smooth(.18, 1.08, t);
    turn.set(.02, pl.yaw + Math.PI, 1.25);
    um.quaternion.slerpQuaternions(q0, q.setFromEuler(turn), roll);
    P.root.localToWorld(grip.set(.10, .847, -.265));
    grip.lerp(top, 1 - lift);
    grip.y += .025 * Math.sin(Math.PI * lift);
    grip.z += .024 * Math.sin(Math.PI * roll);
    um.position.copy(grip).sub(shaft.set(0, .75, 0).applyQuaternion(um.quaternion));
  };
  const fingers = V(), normal = V();
  return {
    stand, at, top,
    take() {
      P.reach('R', () => {
        place();
        fingers.set(0, 0, 1).applyQuaternion(um.quaternion);
        normal.set(-1, 0, 0).applyQuaternion(um.quaternion);
        return grip;
      }, { rate: 11, curl: .92, n: normal, f: fingers });
    },
    lift(dt) { t += dt; },
    support() {
      P.reach('L', () => {
        place();
        return um.localToWorld(brace.set(0, .445, -.046));
      }, { rate: 7, curl: .32, f: () => V(1, 0, 0).applyQuaternion(um.quaternion),
        n: () => V(0, 0, -1).applyQuaternion(um.quaternion) });
    }
  };
}

async function umbrella(g, Y) {
  const { pl, juni } = g, um = furled(tex.brolly, .92);
  const pickup = umbrellaPickup(pl, um, Y), { stand, at, top } = pickup;
  g.add(um); juni.auto = null; juni.goal = null; g.goal('Find the red umbrella', 'Gran says it’s by the door', top.clone().add(V(0, .70, 0)), 'It used to be Juniper’s. Now it’s yours');
  const glint = g.each(() => { if (Math.random() < .10) g.fx.add(at.clone().add(V((Math.random() - .5) * .3, .5 + Math.random() * .6, (Math.random() - .5) * .3)), V(0, .25, 0), 1.2, .035, [1.9, 1.5, .7, 1], 0, .2); });
  await g.press_('Take the red umbrella', () => um.parent ? top : null, 1.7, { hand: () => top }); g.off(glint);
  await g.scene_(async () => {
    pl.put(stand.x, Y, stand.z, -Math.PI); pl.yawT = pl.yaw; juni.put(1.15, null, 6.5, 0); juni.pos.y = g.phys.floor(1.15, Y + .6, 6.5).y; juni.yaw = juni.yawT = 0; juni.pose = 'idle'; const P = pl.p;
    g.shot(V(1.25, Y + 1.25, 2.35), V(2.55, Y + .72, 3.85), V(1.15, Y + 1.15, 2.55), V(2.5, Y + .75, 3.8), 3, ease.io, 44, 40);
    pickup.take();
    await g.wait(.55); g.audio.s('latch'); P.setFace('wow');
    const hold = g.each(pickup.lift);
    await g.wait(1.15);
    pl.yawT = yawTo(stand, V(.9, 0, 4.2));
    await g.wait(.10);
    pickup.support();
    g.shot(V(1.0, Y + .98, 4.35), V(2.62, Y + .80, 3.60), V(1.25, Y + .95, 4.2), V(2.62, Y + .80, 3.60), 5, ease.io, 38, 34); await g.wait(1.3);
    P.setFace('joy'); juni.to(V(1.15, Y, 5.15), 1.6); g.audio.s('step', { surf: 'wood' }); await g.wait(.5);
    g.shot(V(-1.25, Y + 1.10, 2.6), V(1.80, Y + .84, 4.35), V(-.95, Y + 1.06, 2.75), V(1.80, Y + .86, 4.35), 9, ease.io, 42, 39); juni.p.gaze = um.position; await g.say('Juniper', 'Oh, that old thing! I had that when I was your size. It carried me right over the pond, once.', 'happy');
    pl.yawT = yawTo(stand, juni.pos); await g.say('Tansy', 'It carried you? Like a bird?', 'wow'); await g.say('Juniper', 'Like a dandelion seed. I’m too big for it now.', 'tender'); await g.say('Juniper', 'But you’re just right.', 'happy');
    // Up it goes. The wind comes in at the door to say hello
    // The next shot replaces the furled umbrella. Its grip points are
    // in the previous shot's world coordinates, so release them at the cut.
    g.off(hold); P.clearReach(); g.drop(um); const mid = V(1.55, Y, 2.55); pl.put(mid.x, Y, mid.z, 0); pl.yaw = pl.yawT = yawTo(mid, V(-1.5, 0, 2.2)); juni.pos.set(1.75, Y, 4.25); juni.yaw = juni.yawT = yawTo(juni.pos, mid); juni.goal = null; juni.p.gaze = null; g.brolly.scale.setScalar(.05); g.brolly.visible = true; pl.brolly = true; let v = 0, y = 0, tt = 0, open = 0, sw = 0; pl.held = true; pl.pose = 'glide';
    g.shot(V(-1.35, Y + .80, 1.75), V(1.5, Y + .88, 2.75), V(-1.75, Y + .85, 1.6), V(1.55, Y + 1.28, 2.75), 3.0, ease.io, 48, 54); g.audio.s('whoosh'); juni.p.setFace('joy');
    const fly = g.each(dt => { tt += dt; open = Math.min(1, open + dt * 4.5); const b = open < 1 ? open : 1 + Math.sin(Math.min(tt - .2, 1) * 14) * .10 * Math.exp(-(tt - .2) * 5); g.brolly.scale.set(b, lerp(1.25, 1, open), b); g.brolly.visible = true; const lift = smooth(.35, 1.5, tt) * (1 - smooth(2.7, 4.6, tt)); y = lift * .56 + Math.sin(tt * 3.1) * .035 * lift; sw += dt; pl.pos.set(mid.x + Math.sin(sw * 1.5) * .10 * lift, Y + y, mid.z - lift * .25); pl.p.root.rotation.z = Math.sin(sw * 2.1) * .10 * lift; pl.pose = tt > 4.7 ? 'idle' : 'glide'; if (tt < 3 && Math.random() < dt * 26) g.fx.add(V(.3 + Math.random() * 1.7, Y + .3 + Math.random() * 1.8, 4.7), V((Math.random() - .5) * .8, .15 + Math.random() * .5, -2.2 - Math.random() * 1.6), 1.8, .045 + Math.random() * .03, Math.random() < .6 ? [1.5, .85, 1.0, 1] : [1.5, 1.4, 1.1, 1], -.15, .5); });
    await g.wait(.3); P.setFace('wow'); await g.wait(1.0); P.setFace('joy'); g.audio.s('good'); await g.say('Tansy', 'I’m up! Juniper, I’m UP!', 'joy'); await g.wait(.3); juni.pose = 'cheer'; await g.say('Juniper', 'Both hands! It always brings you down soft. That’s the best thing about it.', 'joy'); await g.until(() => g.skipping || tt > 4.8); g.off(fly);
    P.root.rotation.z = 0; pl.pos.set(mid.x, Y, mid.z); pl.held = false; pl.pose = 'idle'; g.brolly.visible = false; g.brolly.scale.setScalar(1); juni.pose = 'idle'; g.audio.s('collect', { n: 6 }); g.later(.1, () => {});
    g.shot(V(.2, Y + 1.15, 4.3), V(1.85, Y + .80, 2.6), V(.35, Y + 1.1, 4.15), V(1.85, Y + .82, 2.6), 5, ease.io, 40, 37); pl.yawT = yawTo(mid, V(.3, 0, 3.6)); juni.pos.set(2.45, Y, 2.75); juni.yawT = yawTo(juni.pos, mid); juni.p.setFace('tender'); await g.say('Tansy', 'Then wherever I go, it’s coming with me.', 'happy');
  }, 'red-umbrella');
  juni.auto = () => juni.follow(V(1.6, 12, 8.2), .016, 1);
}
// Two sisters on the edge of the sky, and the thing Juniper has been putting off
export async function quarrel(g, I) {
  const { pl, juni, osk, b } = g, bp = b.beaconPos, d = V(bp.x - I.pos.x, 0, bp.z - I.pos.z).normalize(), s = V(-d.z, 0, d.x), yw = yawTo(I.pos, bp), tops = []; g.scene.traverse(m => { if (m.isMesh && !m.isInstancedMesh && /^isle(top|rock)/i.test(m.material.userData?.def?.key || '')) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); const w = m.localToWorld(m.geometry.boundingSphere.center.clone()); if (hyp(w.x - I.pos.x, w.z - I.pos.z) < I.r) tops.push(m); } });
  // Where the turf really stops, straight out from here: they sit with their knees just over it
  const rc = new THREE.Raycaster(), top = (x, z) => { rc.set(V(x, I.y + 4, z), V(0, -1, 0)); rc.far = 6; const h = rc.intersectObjects(tops, false)[0]; return h ? h.point.y : null; }, rim = o => { const q = s.clone().multiplyScalar(o); let r = I.r * 1.25; for (; r > 2; r -= .04) { const x = I.pos.x + d.x * r + q.x, z = I.pos.z + d.z * r + q.z, y = top(x, z); if (y != null && y > I.y - 1.1) { const inset = .09, y2 = top(x - d.x * inset, z - d.z * inset) ?? y; return V(x - d.x * inset, Math.max(y, y2), z - d.z * inset); } } return V(I.pos.x + d.x * r, I.y, I.pos.z + d.z * r); }, eT = rim(-.32), eJ = rim(.34), e = eT.clone().add(eJ).multiplyScalar(.5);
  juni.auto = null;
  const view = outlook(g, e, d);
  {
    pl.held = juni.held = true; pl.pos.copy(eT); juni.pos.copy(eJ); pl.yaw = juni.yaw = yw; pl.st = { flat: false, rim: true }; juni.st = { flat: false, rim: true }; pl.pose = juni.pose = 'sit'; pl.p.setFace('wow'); juni.p.setFace('calm'); pl.p.gaze = juni.p.gaze = bp; g.audio.play('hush'); const c = e.clone().add(V(0, .7, 0));
    // Ease from the flower bank into the space between their shoulders.
    g.shot(c.clone().addScaledVector(d, -5.2).addScaledVector(s, -.46).add(V(0, 1.69, 0)),
      c.clone().addScaledVector(d, 30).addScaledVector(s, 1.35).add(V(0, .06, 0)),
      c.clone().addScaledVector(d, -3.16).addScaledVector(s, -.04).add(V(0, .65, 0)),
      c.clone().addScaledVector(d, 30).add(V(0, .56, 0)), 9, ease.io, 53, 47); await g.wait(6); await g.say('Tansy', 'You can see all the way to Gran’s light. It looks like the whole world’s asleep, and somebody left a lamp on for it.', 'tender'); await g.wait(1.8);
    // Tansy has been saving this question up all day
    const P = pl.p, J = juni.p, hT = () => P.J.head.getWorldPosition(V()), hJ = () => J.J.head.getWorldPosition(V()), at = (f, r, y) => c.clone().addScaledVector(d, f).addScaledVector(s, r).add(V(0, y, 0)); g.spark.to(.62, 3); P.gaze = hJ(); g.shot(at(2.3, .5, 0), at(0, 0, .02), at(2.05, .3, 0), at(0, 0, .02), 12, ease.io, 42, 38); P.setFace('happy'); await g.wait(1.0); await g.say('Tansy', 'Is it working?', 'happy'); J.gaze = hT(); await g.say('Juniper', 'Is what working?', 'calm'); await g.wait(.3); await g.say('Tansy', 'All of it! The race, and the dancing, and Osk!', 'joy'); await g.say('Tansy', 'I thought if I found something big ENOUGH, you’d be you again.', 'soft'); J.gaze = null; J.setFace('soft'); await g.wait(1.5); await g.say('Juniper', 'Oh, Tansy.', 'soft'); J.gaze = at(4, .1, -1.6); await g.wait(1.4);
    // She puts the smile down. It has been very heavy
    g.audio.play('lull'); J.setFace('low'); g.spark.to(.46, 9); g.shot(at(1.45, .95, .10), at(0, .34, .10), at(1.15, .82, .10), at(0, .34, .12), 14, ease.io, 38, 33); await g.wait(2.6); await g.say('Juniper', 'I keep waiting to feel it.', 'low'); await g.wait(.6); J.gaze = at(12, 0, 1.2); await g.say('Juniper', 'I look at all this, and I know it’s beautiful.', 'soft'); await g.wait(.5); J.setFace('empty'); await g.say('Juniper', 'And I don’t feel anything.', 'empty'); await g.wait(2.6);
    g.shot(at(1.35, -.75, .06), at(0, -.32, .02), at(1.2, -.70, .06), at(0, -.32, .02), 7, ease.io, 38, 35); P.setFace('worry'); P.gaze = hJ(); await g.wait(.9); await g.say('Tansy', 'Did something happen?', 'worry'); J.gaze = at(1.6, .4, -.5); g.shot(at(2.2, .15, .04), at(0, .02, .02), at(2.05, .10, .04), at(0, .02, .02), 12, ease.io, 40, 37); J.play('sigh', { any: true }); await g.wait(.8); await g.say('Juniper', 'No. That’s the silly part. Nothing happened. It just… went.', 'low'); await g.wait(1.0); await g.say('Juniper', 'I’ve been pretending. So you wouldn’t be sad.', 'low'); P.setFace('hurt'); P.gaze = at(1.2, -.5, -.6); await g.wait(1.5); await g.say('Tansy', 'Even in the rain?', 'hurt'); J.gaze = hT(); J.setFace('tender'); await g.say('Juniper', 'No. That was real.', 'tender'); await g.wait(.5); await g.say('Juniper', 'It was only a minute. But it was real.', 'soft'); g.audio.level(.5, 1);
    // Up on her feet, because she cannot say this sitting down
    osk.mood = 'worry';
    const standT = pl.pos.clone().addScaledVector(d, -.55).addScaledVector(s, -.55);
    P.gaze = hJ(); J.gaze = hT; g.spark.to(.36, 3);
    g.shot(at(1.9, 1.25, .30), at(-.15, -.18, .03), at(1.75, 1.1, .26), at(-.15, -.2, .12), 6, ease.io, 44, 41);
    await riseFromSeat(g, pl, standT, yawTo(standT, juni.pos), 1.28);
    await g.say('Tansy', 'Then do it AGAIN! Just do it again!', 'shout'); await g.say('Juniper', 'I can’t just…', 'hurt'); g.audio.level(0, .12); P.play('shout', { any: true }); await g.say('Tansy', 'You’re not even TRYING!', 'shout'); J.play('flinch', { any: true }); J.setFace('hurt'); J.gaze = null;
    // And there it is, said. Even the wind stops to look
    g.spark.to(.10, 5); await g.wait(.7); P.setFace('wow'); g.shot(at(.35, -1.75, .34), at(-.5, -.5, .22), at(.25, -1.6, .32), at(-.5, -.5, .22), 5, ease.io, 38, 36); await g.wait(1.5); P.setFace('hurt'); P.reach('R', () => P.J.chest.localToWorld(V(.02, .16, -.17)), { rate: 4 }); await g.wait(1.7); g.shot(at(1.6, .95, .10), at(0, .34, .10), at(1.5, .9, .10), at(0, .34, .10), 5, ease.io, 38, 36); J.setFace('low'); await g.wait(1.1); J.gaze = at(3, .5, -1.8); J.setFace('empty'); await g.wait(1.7); P.letGo(); P.gaze = null;
    // Two backs, and a cold bit of wind going between them
    const standJ = juni.pos.clone().addScaledVector(d, -.7).addScaledVector(s, .35);
    pl.yawT = yw + 1.25;
    P.setFace('low'); J.setFace('low'); g.audio.s('gale', { v: .35 });
    // Pull back along Tansy's path. Hold focus between the sisters as
    // they part so the empty horizon doesn't pull both faces out of focus.
    g.shot(at(-5.28, -.24, .82), at(-.85, -.35, .02),
      at(-6.34, -.74, 1.02), at(-1.38, -.79, .04), 5.4, ease.io, 43, 46);
    pl.to(pl.pos.clone().addScaledVector(d, -1.0).addScaledVector(s, -1.5), 1.0);
    await riseFromSeat(g, juni, standJ, yw - 1.05, 1.75);
    await g.wait(.45); P.play('hugself', { any: true }); await g.wait(3.2); g.spark.to(0, 5); g.audio.level(1, 1.5);
  }
  pl.st = {}; juni.st = {}; juni.held = false; juni.pose = 'idle'; juni.p.setFace('low'); pl.p.setFace('low'); pl.p.gaze = juni.p.gaze = null; return { e, d, s, yw, view };
}
// Over one person's shoulder, on the other one's face
function over(g, a, b) { const n = V(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z).normalize(), s = V(-n.z, 0, n.x), hb = b.p.J.head.getWorldPosition(V()), h = V(b.pos.x, hb.y + .06, b.pos.z); g.shot(h.clone().addScaledVector(n, -1.5).addScaledVector(s, .92).add(V(0, .26, 0)), h, h.clone().addScaledVector(n, -1.32).addScaledVector(s, .8).add(V(0, .2, 0)), h, 7, ease.io, 38, 34); }
// 5 ------------------------------------------------------------------------------------
async function rescue(g) {
  const { pl, juni, osk, b, ferry } = g; g.spark.set(0); juni.p.glad = .35; g.sky.set('storm'); g.sky.boltOn = true; g.audio.play('storm'); g.floodT = g.water.level = 4.5; b.setBeacon(0); g.log(false); pl.brolly = true; for (const l of b.lamps) l.userData.light(false); b.ferryGlow.material.opacity = 0; g.osk.root.visible = false; pl.put(-78, null, -252, 2.4); pl.pose = 'lie'; pl.held = true; pl.p.setFace('sleep');
  // The whole ride is built now and put away until she climbs aboard, so that nothing has to stop for it
  const wP = g.water.u.uP.value, rideK = new Kept(g, () => new Ride(g)), rP = wP.clone(); g.water.calm();
  await g.intro(4, 'The Midnight Rescue', 'Stormy night', [...rideK.o, ferry.root]); g.fade(0, 2);
  // Shift onto her feet on the actual slope before handing movement
  // back to the trail controller.
  const getUp = seconds => {
    const to = pl.pos.clone().addScaledVector(fwd(pl.yaw), .24);
    to.y = g.phys.floor(to.x, to.y + .3, to.z).y;
    return riseFromSeat(g, pl, to, pl.yaw, seconds);
  };
  // Alone. No music, no voices, just the rain
  const bush = new Thicket(g, [['bush', -68.9, -247.75, 2.15, .4], ['bush', -68.8, -243.35, 2.1, 2.2], ['bush', -66.3, -248.7, 1.9, 1.1], ['bush', -66.1, -242.0, 1.8, 3.3], ['hydrangea', -70.6, -249.9, 1.25, 0], ['hydrangea', -70.5, -241.6, 1.1, 2], ['azalea', -68.4, -251.2, 1.3, 1]]);
  g.audio.play(null); g.audio.level(0);
  await g.scene_(async () => {
    pl.pose = 'lie'; const q0 = pl.pos.clone(), P = pl.p, y0 = q0.y, gz = (a, h = .9) => { const f = fwd(pl.yaw + a); P.gaze = pl.pos.clone().addScaledVector(f, 5).add(V(0, h, 0)); };
    // Two ways she can run a few steps without meeting anything
    const ways = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, f = fwd(a), e = q0.clone().addScaledVector(f, 2.9), ys = [1, 2, 2.9].map(k => g.phys.stand(q0.x + f.x * k, q0.z + f.z * k).y); return { a, f, e, s: Math.min(4.2, g.phys.ray(q0.clone().add(V(0, .5, 0)), f, 4.2)) - Math.max(...ys.map(h => Math.abs(h - y0))) * 1.6 }; }).sort((a, b) => b.s - a.s), A = ways[0], B = ways.slice(1).filter(w => Math.abs(angDiff(w.a, A.a)) > 1.9)[0] || ways[1];
    const front = fwd(pl.yaw), sideward = V(-front.z, 0, front.x);
    const mark = (f, s, h) => q0.clone().addScaledVector(front, f).addScaledVector(sideward, s).add(V(0, h, 0));
    const palms = [mark(-.04, -.33, .032), mark(-.075, .35, .032)];
    P.reach('L', palms[0], { rate: 8, n: V(0, 1, 0), f: front });
    P.reach('R', palms[1], { rate: 8, n: V(0, 1, 0), f: front });
    // Let the rain wake her first. She tries to open her eyes, squeezes
    // them shut, then turns her cheek and finally lifts her head.
    const close = mark(.42, -1.28, 1.12), cheek = mark(-.45, 0, .19);
    g.shot(q0.clone().add(V(2.6, 3.4, 2.6)), mark(0, 0, .2), close, cheek, 3.7, ease.io, 46, 36);
    await g.wait(2.15);
    const stir = { sh: 1 };
    pl.st = { over: stir };
    P.setFace('calm');
    await tween(g, 2.25, u => {
      stir.sh = 1 - .52 * smooth(.02, .32, u) + .52 * smooth(.33, .43, u) - smooth(.49, .93, u);
      stir.nz = .22 - .15 * smooth(.18, .86, u);
      stir.ny = -.21 * smooth(.25, .8, u);
      stir.nx = .1 + .16 * smooth(.57, 1, u);
      stir.sx = .08 * smooth(.7, 1, u);
    });
    // Carry the lying joint angles into the floor rig. Tuck the chin
    // first, then press through the palms before drawing the knees in.
    g.audio.s('thunder', { v: .52, delay: .15 });
    g.shot(close, cheek, mark(1.25, -1.5, .89), mark(0, 0, .44), 3.1, ease.io, 36, 37);
    const start = { ...P.cur }, seat = limber(g, pl, 'plop'), over = pl.st.over;
    for (const key in over) over[key] = start[key] ?? 0;
    P.setFace('worry');
    const rest = palms.map(p => p.clone()), brace = [mark(-.13, -.21, .024), mark(-.13, .21, .024)];
    await seat.go('plop', 2.75, {
      e: u => smooth(.2, .97, u),
      add: u => {
        palms[0].lerpVectors(rest[0], brace[0], smooth(0, .26, u));
        palms[1].lerpVectors(rest[1], brace[1], smooth(.08, .34, u));
        const push = smooth(.02, .45, u) * (1 - smooth(.55, .99, u));
        return { sx: .17 * push, nx: .22 * push, sz: -.08 * push, nz: .06 * push };
      }
    });
    await g.wait(.34);
    P.letGo('R');
    await seat.go('seat', 1.22, { add: u => {
      if (u >= .11 && P.hands.L) P.letGo('L');
      const lift = Math.sin(Math.PI * u);
      return { aLz: -.37 * lift, aRz: .37 * lift, fL: .3 * lift, fR: .42 * lift };
    } });
    seat.done();
    await g.wait(.48);
    P.play('wipe', { any: true, d: 1.85 });
    await g.wait(2.05);
    g.shot(mark(1.9, .5, .72), mark(0, 0, .56), mark(1.55, .5, .72), mark(0, 0, .56), 5, ease.io, 38, 35);
    gz(.8); await g.wait(1); gz(-.8); await g.wait(.88);
    await g.say('Tansy', 'Juniper?', 'worry'); gz(.3, .3); await g.wait(.65);
    // Up on her feet, not very steadily
    P.gaze = null;
    const side = V(-A.f.z, 0, A.f.x);
    g.camFn((p, l, e, tt) => {
      p.copy(pl.pos).addScaledVector(A.f, 2.7).addScaledVector(side, 1.7).add(V(0, 1.05, 0));
      l.copy(pl.pos).add(V(0, .54 + .18 * smooth(.62, 1.76, tt), 0));
    }, 60, 42, 42);
    await getUp(1.85);
    g.audio.s('step', { surf: 'grass' });
    P.play('stagger'); pl.yawT = A.a;
    await g.wait(.85);
    await pl.to(A.e, 3.4); P.play('skid'); await g.wait(.45); P.setFace('worry'); { const s = g.say('Tansy', 'JUNIPER!', 'worry'); P.play('call'); await s; } P.play('listen'); g.audio.s('thunder', { v: .3, delay: .8 }); await g.wait(2.2);
    // The other way, then round and round. Everything looks the same
    P.play('startle'); pl.yawT = B.a; await g.wait(.55); const mid = q0.clone().addScaledVector(B.f, 2.2); let on = true; const a0 = Math.atan2(g.gfx.cam.position.x - pl.pos.x, g.gfx.cam.position.z - pl.pos.z); g.camFn((p, l, e, tt) => { const a = a0 + smooth(.4, 9, tt) * 3.9, r = lerp(3.0, 2.5, smooth(0, 3, tt)); p.set(pl.pos.x + Math.sin(a) * r, 0, pl.pos.z + Math.cos(a) * r); p.y = Math.max(pl.pos.y + 1.0, g.phys.stand(p.x, p.z).y + .45); l.copy(pl.pos).add(V(0, .74, 0)); }, 60, 46, 46); await pl.to(mid, 3.6); P.play('search'); for (let i = 0; i < 3 && on; i++) { pl.yawT = pl.yaw + [1.7, -2.3, 2.0][i]; await g.wait([.9, 1.1, .9][i]); } on = false; { const s = g.say('Tansy', 'Osk! …Anybody?', 'worry'); P.play('call'); await s; }
    // Nobody. She wraps her arms round herself, and we leave her there, very small
    P.play('hugself'); P.setFace('low'); const n = fwd(pl.yaw), c1 = pl.pos.clone(), g1 = V(-n.z, 0, n.x); g.shot(c1.clone().addScaledVector(n, 2.4).addScaledVector(g1, .7).add(V(0, .9, 0)), c1.clone().add(V(0, .7, 0)), c1.clone().addScaledVector(n, 10).addScaledVector(g1, 4).add(V(0, 7.5, 0)), c1.clone().add(V(0, .9, 0)), 5.4, ease.io, 40, 46); await g.wait(2.6); g.sky.strike(c1.clone().addScaledVector(n, -60), .7); g.audio.s('thunder', { v: .5, delay: .5 }); await g.wait(2.6);
  }, 'storm'); pl.p.gaze = null;
  // The two of them always meet on the open path by the little shrine, wherever she has wandered to in the meantime
  const open = V(-78.5, 0, -252), home = async y => { if (hyp(pl.pos.x - open.x, pl.pos.z - open.z) > 1.6) { await g.fade(1, .35); pl.put(open.x, null, open.z, y); g.fade(0, .6); } pl.yaw = pl.yawT = y; };
  // Twice she tries it. It sets out as it always does, wavers, and goes to air, with the rain coming down on top of it
  let pf = 0; const puffs = async () => { await g.until(() => g.input.h?.call); g.goal(''); const n = ++pf; pl.held = true; pl.p.play('whistle', { any: true }); pl.p.setFace('worry'); g.audio.dip(8, 2.2); g.later(.32, () => g.audio.s('whistle', { crack: n, v: n > 1 ? .17 : .22 })); g.later(n > 1 ? .85 : 1.35, () => { pl.p.play('breath', { any: true }); g.audio.s('breath', { v: .7 }); }); await g.wait(n > 1 ? 3.6 : 4.0); pl.held = false; };
  g.cam.behind(2.4); g.goal('Whistle for Juniper', `Press ${g.input.key('call')}`, null, 'If you ever can’t find her, whistle'); await puffs(); g.goal('Try again', `Press ${g.input.key('call')}`, null, 'It always comes'); await puffs(); pl.p.setFace('hurt'); pl.p.play('slump', { any: true }); await g.wait(1.6);
  await g.scene_(async () => { await home(-1.6); const q = pl.pos.clone(), f = fwd(-1.6), s = V(-f.z, 0, f.x), at = (a, r, y) => q.clone().addScaledVector(f, a).addScaledVector(s, r).add(V(0, y, 0)); pl.p.setFace('low'); g.shot(at(7.5, 2.6, 3.8), at(0, 0, .55), at(2.4, .8, .92), at(0, 0, .54), 6.5, ease.io, 44, 36); pl.p.play('slump'); await g.wait(1.6); pl.pose = 'sit'; pl.st = { flat: true }; await g.wait(3.2); await g.say('Tansy', 'It keeps going to nothing. It ALWAYS comes.', 'low'); await g.wait(1.6); g.shot(at(1.55, -.75, .66), at(0, 0, .56), at(1.35, -.66, .64), at(0, 0, .56), 8, ease.io, 38, 34); await g.say('Tansy', 'And the last thing I said to her was that she wasn’t even TRYING.', 'cry'); await g.wait(2.4); g.audio.s('bell', { pan: 0 }); pl.p.setFace('worry'); await g.wait(.9); await g.lines([['Tansy', '…Osk’s bell. It came off in my hand.', 'low'], ['Tansy', 'He said it’s for when somebody needs him. I do. I need him.', 'brave']]);
    // Keep the camera with her as she uncurls. A pose switch here swept
    // both knees through her cape just before control returned.
    g.shot(at(1.35, -.66, .64), at(0, 0, .56), at(2.45, -.97, 1.12), at(.20, 0, .77), 1.55, ease.io, 34, 40);
    await getUp(1.62);
  }, 'bell');
  g.cam.behind(-1.6); g.goal('Ring Osk’s bell', `Press ${g.input.key('call')}`, null, 'It’s for when somebody needs him'); g.ui.hint('Press {call} to call Osk', 9); await g.until(() => g.input.h?.call); g.goal(''); osk.bell.visible = false;
  await g.scene_(async () => { await home(pl.yaw); { const q = pl.pos.clone(), f = fwd(pl.yaw), s = V(-f.z, 0, f.x), at = (a, r, y) => q.clone().addScaledVector(f, a).addScaledVector(s, r).add(V(0, y, 0)); pl.p.setFace('brave'); if (g.gfx.cam.aspect < .8) { g.shot(at(2.7, -.10, .74), at(0, .26, 1.0), at(2.35, -.04, .64), at(0, .28, 1.08), 3.4, ease.io, 48, 44); g.cam.shot.low = 1; } else g.shot(at(1.75, -.30, .72), at(0, .10, 1.02), at(1.45, -.22, .62), at(0, .14, 1.12), 3.4, ease.io, 48, 44); await g.wait(.25); g.bellR.start(pl.p); await g.wait(2.9); } // He can't fly in this. He has come on foot, the shortest way there is, and that goes through the middle of the bushes
    const e = g.at(-74.2, -246.2), b0 = g.at(-64.8, -245), W = V(e.x - b0.x, 0, e.z - b0.z), far = W.length(); W.normalize(); const sd = V(-W.z, 0, W.x), on = (d, r, y) => b0.clone().addScaledVector(W, d).addScaledVector(sd, r).setY(b0.y + y), q = pl.pos, P = pl.p, tall = g.gfx.cam.aspect < .8;
    { const w = { s: 0, v: 0, to: 0, mx: 0, over: { nx: -.34, by: 1.5 } }, y0 = yawTo(b0, e); g.putOsk(b0.x, b0.y, b0.z, y0); g.oskScript = true; osk.mood = 'worry'; osk.lookAt = false; const u = g.each(dt => { w.v = damp(w.v, clamp((w.to - w.s) * 2.4, 0, w.mx), 5, dt); w.s += w.v * dt; const p = g.oskA.pos; p.x = b0.x + W.x * w.s; p.z = b0.z + W.z * w.s; p.y = g.phys.height(p.x, p.z); osk.root.rotation.y = g.oskA.yaw = y0; osk.update(dt, { pose: 'stand', speed: w.v, over: w.over, look: w.look }); }), mid = on(6.2, 0, 1.3), n = V(mid.x - q.x, 0, mid.z - q.z).normalize(), s = V(-n.z, 0, n.x), at = (a, r, y) => q.clone().addScaledVector(n, a).addScaledVector(s, r).add(V(0, y, 0));
      // Something in there. Something big
      P.gaze = mid; pl.yawT = yawTo(q, mid); g.shot(at(-2.5, 1.0, 1.35), at(6, tall ? .2 : -.1, 1.25), at(-1.9, .8, 1.15), at(6, tall ? .2 : -.1, 1.2), 4.2, ease.io, 44, 38); await g.wait(.9); bush.shake(.55); g.audio.s('thrash', { v: .55, pan: .2 }); await g.wait(.35); P.play('startle'); P.setFace('worry'); await g.wait(.95); bush.shake(1); bush.shed(on(5.4, 0, 1.9), 9, 2.2); g.audio.s('thrash', { v: .9, pan: .2 }); g.oskV('grunt', { v: .7 }); await g.wait(.8);
      // First his nose
      g.shot(on(tall ? 12.6 : 11.5, 2.4, 1.05), on(6.9, 0, 1.45), on(tall ? 15.2 : 14.2, 4.0, 1.2), on(8.8, 0, 1.5), 5.4, ease.io, 44, 42); w.to = 3.9; w.mx = 3.4; await g.wait(.30); g.oskV('heave'); g.audio.s('thrash', { v: 1 }); bush.shake(.5); await g.wait(.45); bush.shed(on(7.4, 0, 1.7), 14, 2.8, W); await g.wait(.7); w.over = { nx: .06, by: 1.62 }; osk.blT = 0; w.look = at(0, 0, .9); g.oskV('huff'); await g.wait(.55); osk.play('sneeze', { k: .8 }); await g.wait(.35); bush.shed(osk.J.head.getWorldPosition(V()).add(V(0, .3, 0)), 8, 1.8, W); await g.wait(.55);
      // And then all the rest of him
      w.to = far; w.mx = 3.6; w.over = null; bush.shake(.6); g.audio.s('thrash', { v: 1 }); g.oskV('grunt'); P.setFace('wow'); await g.wait(1.25); bush.shed(on(7, 0, 1.8), 9, 2, W); await g.wait(.10);
      { const n = V(e.x - q.x, 0, e.z - q.z).normalize(), s = V(-n.z, 0, n.x), y1 = y0 + angDiff(y0, yawTo(e, q)); pl.face(e); P.gaze = () => osk.J.head.getWorldPosition(V()); g.shot(q.clone().addScaledVector(n, -2.6).addScaledVector(s, 1.5).add(V(0, 1.3, 0)), q.clone().addScaledVector(n, 3).add(V(0, 1.6, 0)), q.clone().addScaledVector(n, -2.1).addScaledVector(s, 1.2).add(V(0, 1.1, 0)), q.clone().addScaledVector(n, 3).add(V(0, 1.5, 0)), 7, ease.io, 48, 44); await g.until(() => far - w.s < .25); g.off(u); g.oskScript = false; osk.lookAt = true; let k = 0; g.each(dt => { if (k < 1) { k = Math.min(1, k + dt / 1.2); g.oskA.yaw = lerp(y0, y1, ease.io(k)); osk.speed = Math.max(0, .8 * Math.sin(k * Math.PI)); } }); g.oskV('pant'); await g.wait(1.0); osk.play('shakeoff'); g.oskV('chuff', { v: .8 }); g.audio.s('drops', { v: .8 }); for (let i = 0; i < 4; i++) g.later(.25 + i * .22, () => bush.shed(osk.J.body.getWorldPosition(V()).add(V(0, 1.1, 0)), 6, 3)); await g.wait(1.9); g.oskV('pant'); } P.gaze = null; } await g.say('Osk', 'Hrrrrm…'); await g.say('Tansy', 'You came. You’re soaked right through, and you still came.', 'cry'); await g.wait(.6);
    // She has been brave for exactly as long as she could
    { const q = pl.pos.clone(), n = V(e.x - q.x, 0, e.z - q.z).normalize(), s = V(-n.z, 0, n.x), at = (a, r, y) => q.clone().addScaledVector(n, a).addScaledVector(s, r).add(V(0, y, 0)); pl.yawT = yawTo(q, at(1.6, 1.2, 0)); g.shot(at(1.7, 1.5, .95), at(0, 0, .78), at(1.5, 1.3, .86), at(0, 0, .62), 7, ease.io, 42, 38); await g.say('Tansy', 'We’ve got to go. I’ve got to find her, and I’ve got to say I’m… I’ve got to…', 'brave'); pl.p.play('buckle', { any: true }); pl.p.setFace('low'); g.audio.s('land', { v: .4 }); await g.wait(1.3); pl.held = true; pl.pose = 'kneel'; await g.wait(1.5); } }, 'osk-returns');
  { const q = pl.pos.clone(), e = g.oskA.pos.clone(), n = V(e.x - q.x, 0, e.z - q.z).normalize(), s = V(-n.z, 0, n.x), at = (a, r, y) => q.clone().addScaledVector(n, a).addScaledVector(s, r).add(V(0, y, 0)); pl.pose = 'kneel'; pl.p.setFace('low'); g.goal('Sit down', '', null, 'Just for a minute'); await g.only('Sit down', [at(-3.4, 2.6, 1.5), at(.9, 0, 1.0), at(-3.0, 2.3, 1.35), at(.9, 0, .95), 46]); g.goal(''); }
  await g.scene_(async () => { { const L = limber(g, pl, 'kneel'); g.audio.s('breath', { v: .5 }); await sink(g, pl, L, pl.pos.clone(), pl.yaw, { slow: 1.35, hard: .5 }); await curl(g, pl, L); } await g.wait(1.8); await g.fade(1, .8);
    // He doesn't say it will be all right. He doesn't say anything. He curls round her, holds one big leaf over her head, and stays
    { const c = V(open.x, g.phys.stand(open.x, open.z).y, open.z), y = 2.4; g.putOsk(c.x + 1.5, c.y, c.z + .4, y, 'shelter'); osk.bell.visible = true; osk.mood = 'worry'; osk.lookAt = false; for (let i = 0; i < 50; i++) osk.update(.04, { pose: 'shelter' }); const lp = (a, b, d) => V(g.oskA.pos.x + a * Math.cos(y) + d * Math.sin(y), g.oskA.pos.y + b, g.oskA.pos.z - a * Math.sin(y) + d * Math.cos(y)), t = lp(-1.75, 0, -1.1); g.oskA.pos.y = g.phys.stand(g.oskA.pos.x, g.oskA.pos.z).y; pl.held = true; pl.pos.set(t.x, g.phys.stand(t.x, t.z).y, t.z); pl.yaw = pl.yawT = y + 1.2; pl.pose = 'sit'; pl.st = { flat: true }; pl.p.setFace('low'); pl.p.gaze = lp(-7, .1, -3); let hb = 1.2; const beat = g.each(dt => { if ((hb -= dt) < 0) { hb = 1.62; g.audio.s('heart', { v: .55 }); } }); let dr = .4; const drip = g.each(dt => { if ((dr -= dt) < 0) { dr = 1.1 + Math.random() * 1.6; g.audio.s('drops', { v: .4, pan: Math.random() - .5 }); } });
      const roof = wingRoof(g, pl.p), P = pl.p, tall = g.gfx.cam.aspect < .8, hd = () => osk.J.head.getWorldPosition(V());
      // It is raining on the back of her neck. He looks at that for a bit. Then he does something about it
      g.fade(0, 1.4); const low = () => { g.cam.shot.low = 1; }; g.shot(lp(-9.6, 1.7, tall ? -2.9 : -4.4), lp(-1.8, 1.25, tall ? -2.0 : -1.9), lp(-7.9, .85, tall ? -2.4 : -3.5), lp(-1.8, 1.30, tall ? -1.9 : -1.8), 7, ease.io, tall ? 52 : 44, tall ? 50 : 42); low(); g.oskV('sigh'); await g.wait(2.6); osk.wing = 1; g.audio.s('leaves', { v: .8 }); g.audio.s('open', { v: .5 }); g.oskV('low', { v: .7 }); g.later(.9, () => g.audio.s('drops', { v: .7 })); await g.wait(1.7);
      // No more rain. She looks up to see where it has gone, and puts a hand out to make sure
      P.setFace('worry'); P.gaze = lp(-2.3, 2.0, -1.0); g.shot(lp(tall ? -5.0 : -4.6, .58, -2.1), lp(-1.85, tall ? .92 : .86, -1.15), lp(tall ? -4.5 : -4.1, .56, -1.9), lp(-1.85, tall ? .90 : .82, -1.15), 9, ease.io, 44, 42); low(); await g.wait(1.0); { const f = fwd(pl.yaw), r = V(-f.z, 0, f.x), h = pl.pos.clone().addScaledVector(f, .35).addScaledVector(r, .22).add(V(0, .50, 0)); P.reach('R', h, { rate: 4, n: V(0, 1, 0), f: f.clone().addScaledVector(r, .35).normalize(), up: -.6 }); } await g.wait(1.9); P.setFace('soft'); P.letGo('R'); P.gaze = hd; await g.wait(1.3); g.oskV('purr', { v: .8 }); await g.wait(1.7); P.gaze = lp(-7, .1, -3); P.setFace('low'); g.shot(lp(tall ? -6.6 : -6.2, .80, tall ? -2.3 : -3.0), lp(-1.8, tall ? 1.0 : 1.05, tall ? -1.45 : -1.6), lp(tall ? -5.0 : -4.7, .72, tall ? -1.9 : -2.5), lp(-1.8, tall ? .80 : .85, -1.35), 15, ease.io, tall ? 46 : 42, tall ? 42 : 36); low(); await g.wait(1.6); await g.say('Tansy', 'I don’t know how to fix it, Osk.', 'low'); await g.wait(1.2); osk.mood = 'tender'; await g.say('Osk', 'Hrrm.'); pl.p.gaze = osk.J.head.getWorldPosition(V()); await g.wait(1.3); await g.say('Tansy', 'You’re not going to say anything, are you?', 'low'); g.oskV('huff', { v: .8 }); await g.wait(3.6); pl.p.setFace('soft'); pl.st = { flat: true, lean: -.8 }; g.oskV('purr', { v: .7 }); await g.say('Tansy', '…Good.', 'soft');
      // Nothing has been put right, and there is a very little colour round the two of them
      g.spark.pool(t, 3.4, 9); g.spark.to(.10, 8); await g.wait(4.4); pl.p.gaze = lp(-7, .1, -3); g.shot(lp(-3.55, .86, -2.55), lp(-1.75, .58, -1.1), lp(-3.25, .80, -2.4), lp(-1.75, .58, -1.1), 18, ease.io, 36, 32); keep(g, 'curl', [[pl.p.root, 'tansy', { k: 1.8 }], [osk.root, 'osk', { r: 3.3, k: .5 }]], { at: pl.pos.clone(), s: .72 }); await g.wait(1.4); await g.say('Tansy', 'She asked me that. “Can we just sit for a bit.”', 'low'); await g.wait(1.3); await g.say('Tansy', 'And I pulled a FACE at her.', 'cry'); await g.wait(2.6); await g.say('Tansy', 'She WAS trying. She was trying all day long.', 'cry'); osk.play('nudge'); await g.wait(3.4);
      // And then, because it has gone quiet enough to hear
      g.audio.s('whistle', { pan: -.7, v: .07 }); g.later(.6, () => g.oskV('ask', { v: .7 })); await g.wait(1.7); pl.p.gaze = null; pl.st = { flat: true }; pl.p.setFace('wow'); osk.mood = 'wow'; await g.say('Tansy', '…Did you hear that?', 'wow'); g.off(beat); g.audio.s('whistle', { pan: -.6, v: .15 }); g.spark.pools.at(-1) && (g.spark.pools.at(-1).r = 5); g.spark.to(.20, 3); await g.wait(2.3); g.off(drip); g.audio.play('storm'); g.audio.full(.3); g.audio.level(1, 2); osk.wing = 0; g.audio.s('leaves', { v: .7 }); g.later(.7, roof);
      const q = pl.pos.clone(), n = V(g.gfx.cam.position.x - q.x, 0, g.gfx.cam.position.z - q.z).normalize(), w = V(-n.z, 0, n.x);
      g.shot(q.clone().addScaledVector(n, 2.7).addScaledVector(w, .7).add(V(0, 1.05, 0)), q.clone().add(V(0, .71, 0)),
        q.clone().addScaledVector(n, 2.3).addScaledVector(w, .55).add(V(0, 1.1, 0)), q.clone().add(V(0, .88, 0)), 12, ease.io, 42, 38);
      await getUp(1.36);
      await g.lines([['Tansy', 'That’s her. That’s our TUNE! She’s down there!', 'joy'], ['Tansy', 'You can’t fly with wet sails, can you? That’s all right. You’ve got the best nose in the valley. Which way, Osk?', 'brave']]); osk.pose = 'stand'; osk.mood = 'brave'; }
  }, 'stillness'); pl.p.gaze = null; pl.st = {};
  // Footprints and whistles
  const trail = SCENT, pts = []; const cv = new THREE.CatmullRomCurve3(trail.map(([x, z]) => V(x, 0, z))), L = cv.getLength(), nF = Math.floor(L / .62), fg = new THREE.CircleGeometry(.13, 10); fg.scale(.62, 1.25, 1); fg.rotateX(-Math.PI / 2); const fm = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, .42), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), nF); fm.material.fog = false; fm.frustumCulled = false; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), z0 = V(0, 0, 0); const place1 = (i, s) => { const p = pts[i]; q4.setFromEuler(new THREE.Euler(0, p.a, 0)); m4.compose(p.p, q4, V(s, s, s)); fm.setMatrixAt(i, m4); }; for (let i = 0; i < nF; i++) { const u = i / nF, p = cv.getPointAt(u), t = cv.getTangentAt(u), s = i % 2 ? .16 : -.16; const x = p.x - t.z * s, z = p.z + t.x * s; pts.push({ p: V(x, heightAt(x, z) + .07, z), a: Math.atan2(-t.x, -t.z), s: 0 }); place1(i, .0001); } g.add(fm);
  const cl = [[.2, 'a silver button', '#dfe6ee'], [.52, 'Juniper’s blue umbrella', '#2b3f86'], [.8, 'her orange ribbon', '#f08a28']].map(([u, n, c], i) => { const p = cv.getPointAt(u); p.y = heightAt(p.x, p.z); const o = i === 1 ? brolly(g.navy(), .55) : mesh(i ? tube([V(-.2, .1, 0), V(-.05, .2, .05), V(.08, .08, 0), V(.24, .16, .04)], .035, c, 14, 6) : place(cyl(.12, .12, .04, 16, c), 0, .1, 0, .5), plainMat); if (i === 1) { o.rotation.z = 2.1; o.position.set(p.x, p.y + .4, p.z); } else o.position.copy(p); const s = glowSprite('#ffd98a', 2.4, .55); s.position.y = .2; o.add(s); g.add(o); return { u, n, p, o, got: false }; });
  // He goes first, with his nose down, and the prints come up gold behind it
  let cn = 0, done = false; for (const q of cl) q.o.children.at(-1).material.opacity = 0; const nose = new Nose(g, cv, { items: cl, cold: .665 }); osk.lookAt = false; osk.mood = 'brave';
  g.each(dt => { if (done) return; let ch = false; pts.forEach((p, i) => { const u = i / nF, w = u < nose.prog && !(u > .665 && u < .735) ? 1 : 0; if (p.s !== w) { p.s = w ? Math.min(1, p.s + dt * 3.2) : 0; place1(i, p.s * (1 + .55 * Math.sin(p.s * Math.PI)) + .0001); ch = true; } }); if (ch) fm.instanceMatrix.needsUpdate = true; for (const q of cl) { const s = q.o.children.at(-1).material; if (!q.got) s.opacity = damp(s.opacity, q.found ? .62 + .18 * Math.sin(g.t * 3.4) : 0, 4, dt); } });
  g.goal('Follow Osk’s nose', 'He has got Juniper’s scent', () => cl[cn]?.found && nose.st === 'found' ? cl[cn].p.clone().add(V(0, 1, 0)) : osk.J.head.getWorldPosition(V()).add(V(0, .7, 0)), 'She’s down in the valley, and he can smell the way she went'); g.ui.hint('Osk goes first. Run after him, and look where he points.', 7);
  // The rain has got here first: no prints, and nothing to smell. So this time it has to be ears
  const coldTrail = async () => {
    // The reviewer skips the walk after picking up the umbrella. Start at
    // the washed-out prints, where the actual trail stops, not at the prop.
    if (g.reviewSeeking) {
      const washout = cv.getPointAt(.665);
      pl.put(washout.x, null, washout.z, pl.yaw);
    }
    osk.mood = 'worry'; g.goal('The trail stops', '', null, 'The rain has washed it out'); await g.wait(1.6); await g.say('Tansy', 'It’s all washed away. Oh, Osk. Which way now?', 'worry'); await g.wait(.5); const q = pl.pos.clone(), T = V(-50, 0, -197), f = V(T.x - q.x, 0, T.z - q.z).normalize(), s = V(-f.z, 0, f.x).multiplyScalar(['neck', 'chest', 'body', 'hip'].reduce((m, n) => { const v = osk.J[n].getWorldPosition(V()).sub(q); return m + (v.x * -f.z + v.z * f.x) / (1 + v.lengthSq()); }, 0) > 0 ? -1 : 1), at = (a, r, y) => q.clone().addScaledVector(f, a).addScaledVector(s, r).add(V(0, y, 0)); g.goal('Stand still and listen', '', null, 'She always whistles. You only have to be quiet enough'); nose.keep = true; pl.p.setFace('worry'); await g.only('Listen', [at(-2.5, 1.35, 1.25), at(1.2, 0, .85), at(-2.2, 1.2, 1.2), at(1.4, 0, .85), 46]); g.goal('');
    await g.scene_(async () => {
      const P = pl.p, heading = Math.atan2(-f.x, -f.z), right = Math.sign(-s.x * f.z + s.z * f.x);
      const o = g.oskA, w = at(-6.8, -2.0, 0);
      o.pos.set(w.x, g.phys.height(w.x, w.z), w.z);
      o.yaw = heading;
      nose.c = o.pos.clone();
      nose.y0 = o.yaw;
      pl.held = true;
      pl.yaw = pl.yawT = heading + .58;
      P.play('listen', { any: true });
      // Cup the near ear. The hand follows her head as she turns toward the
      // sound. Ease out of contact before swinging the arm down and forward.
      const ear = V(), normal = V(), fingers = V(), head = P.J.head;
      const cup = P.reach('R', () => head.localToWorld(ear.set(P.o.HR + .049, P.o.HR * .82, -.015)), {
        n: () => normal.set(1, 0, .1).transformDirection(head.matrixWorld),
        f: () => fingers.set(0, 1, .2).transformDirection(head.matrixWorld),
        rate: 11, w: 0, curl: .14
      });
      const A = {};
      pl.st = { over: A };
      let t = 0;
      const animate = g.each(dt => {
        t += dt;
        const beat = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t);
        const listen = beat(0, .56, 2.56, 3.32), turn = smooth(2.56, 3.51, t);
        const pivot = beat(2.38, 2.84, 3.03, 3.65);
        const urge = beat(3.76, 4.24, 4.68, 5.04) + .82 * beat(4.97, 5.27, 5.37, 5.94);
        const windup = beat(3.05, 3.48, 3.71, 4.18);
        // The eyes lead the shoulders. Transfer her weight and pick up the
        // inside foot while pivoting, with the free hand counterbalancing.
        pl.yaw = pl.yawT = heading + .58 * (1 - turn);
        cup.w = beat(.18, .72, 2.49, 3.09);
        A.ny = -.28 * pivot;
        A.sy = -.17 * pivot - .16 * windup + .24 * urge;
        A.hx = .07 * listen + .12 * urge;
        A.sx = .05 * listen + .12 * urge;
        A.nx = -.20 * urge;
        A.px = -.035 * pivot + .025 * urge;
        A.yR = .06 * beat(2.64, 2.92, 3.07, 3.42);
        A.qR = -.08 * turn;
        A.aL = -.17 - .38 * listen + .94 * windup - .61 * urge + .17 * Math.sin(t * 3.6);
        A.aLz = -.48 - .21 * pivot - .14 * urge;
        A.fL = .36 + .49 * windup + .16 * pivot;
        A.wL = .15 * Math.sin(t * 3.6 - .61) - .20 * urge;
        A.aR = -.18 + 1.15 * listen - .55 * windup + 1.69 * urge;
        A.aRz = .49 + .33 * listen + .13 * windup - .26 * urge;
        A.aRy = -.12 * listen;
        A.fR = .40 + 1.74 * listen - .22 * urge;
        A.wR = .09 * listen - .10 * urge;
      });
      g.audio.level(0, .5);
      g.audio.dip(14, 3.5);
      g.shot(at(1.88, right * .82, 1.04), at(0, 0, .80),
        at(1.35, right * 1.79, 1.09), at(.19, 0, .78), 5.6, ease.io, 43, 40);
      await g.wait(2.3);
      g.audio.s('whistle', { pan: .55, v: .19 });
      nose.hear(T);
      await g.wait(.5);
      P.setFace('wow');
      osk.mood = 'wow';
      P.gaze = at(6, 0, 1.4);
      g.oskV('hm', { v: 1, up: 1.3 });
      await g.wait(1.4);
      // Point along the trail. The race-start pose otherwise locks both
      // arms for the walk to the next clue.
      pl.pose = 'point';
      await g.say('Tansy', 'THERE! That was her! Go on, Osk, go ON!', 'joy');
      g.off(animate);
      P.letGo('R');
      P.stop('listen');
      P.gaze = null;
      pl.pose = 'idle';
      pl.st = {};
      osk.mood = 'brave';
      g.oskV('joy', { v: 1 });
    }, 'listening');
    pl.held = false;
    g.audio.level(1, 2);
    nose.keep = false; nose.resume(); g.goal('Follow Osk’s nose', 'He heard it too', () => cl[cn]?.found && nose.st === 'found' ? cl[cn].p.clone().add(V(0, 1, 0)) : osk.J.head.getWorldPosition(V()).add(V(0, .7, 0)), 'Quick, before the rain gets there first'); };
  const lines = [['Tansy', 'A button off her coat. She came this way. She was walking, so she’s all right!', 'happy'], ['Tansy', 'Her umbrella. The wind must have pulled it right out of her hand.', 'sad'], ['Tansy', 'Her ribbon, caught on a twig. It must have come loose in the wind. We’re close, I know we are.', 'brave']]; for (let i = 0; i < 3; i++) { const c = cl[i]; if (i === 2) { await g.until(() => nose.lost); await coldTrail(); } await g.until(() => c.found && nose.sat); await g.press_('Pick up ' + c.n, c.p, 2.5); const put = await g.pickUp(c.o, c.p, { scale: i === 1 ? .55 : .8 }); g.audio.s('good'); c.got = true; cn++; g.spark.add(.04, 3); g.spark.pool(c.p, 6, 2); await g.lines([lines[i]]); put(); nose.next(); }
  await g.near(V(-45, 5, -191), 6); done = true; nose.stop(); const lp = b.landLamp; await g.scene_(async () => { const bank = ferryBank(b); g.putOsk(bank.x, bank.y, bank.z, yawTo(bank, b.landEnd), 'rest'); g.osk.wake = g.osk.wk = 1; g.osk.mood = 'calm'; await g.shot(V(-52, 9, -198), V(-34, 5, -180), V(-49, 8, -195), V(-30, 5, -176), 3); await g.lines([['Tansy', 'The path’s gone. It’s all water! It must have come up behind her. She can’t get back.', 'sad'], ['Osk', 'Hrrm. Ohhsk.'], ['Tansy', 'A ferry stop? “Night Ferry. Light the lamp and wait.” Somebody’s lost, so put a light on. That’s the rule!', 'brave']]); }, 'ferry-stop');
  g.goal('Light the ferry lamp', '', lp.clone().add(V(0, 2.4, 0)), 'The Night Ferry comes to a light'); await g.press_('Light the lamp', lp, 2.6, { hand: lp }); g.spark.pool(lp, 17, 3); g.spark.to(.38, 5); b.ferryGlow.material.opacity = 1; g.audio.s('latch'); g.audio.s('good');
  // Morrow arrives
  const R = new THREE.CatmullRomCurve3([[-27, -181], [-14, -172], [-4, -152], [-12, -128], [14, -116], [50, -117], [78, -134], [74, -160], [44, -160], [16, -172], [22, -198], [48, -212], [66, -230], [82, -247]].map(([x, z]) => V(x, 0, z))), root = ferry.root; const setF = u => { const p = R.getPointAt(clamp(u)), t = R.getTangentAt(clamp(u)); root.position.set(p.x, g.water.level - DRAFT + Math.sin(g.t * 1.1) * .07, p.z); const y = Math.atan2(-t.x, -t.z); root.rotation.set(0, y, 0); root.updateMatrixWorld(true); };
  root.visible = true; ferry.gl = 1; ferry.hlK = .8; let arr = 0, berth = 0; const E = b.landEnd.clone(), D = V(28 - E.x, 0, -148 - E.z).normalize(), from = E.clone().addScaledVector(D, 78), meet = E.clone().addScaledVector(D, 5.6), dock = R.getPointAt(0), dy = Math.atan2(-R.getTangentAt(0).x, -R.getTangentAt(0).z); let sail = false; g.ferrySt = { speed: 0 }; const lampU = () => { const h = ferry.head.getWorldPosition(V()); U.uLamp.value.set(h.x, h.y + .6, h.z, .5); };
  const arrive = g.each(dt => { if (sail) return; { const q = 1 - (1 - clamp(arr)) ** 1.7, bq = smooth(0, 1, berth), x = lerp(lerp(from.x, meet.x, q), dock.x, bq), z = lerp(lerp(from.z, meet.z, q), dock.z, bq); root.position.set(x, g.water.level - DRAFT - (1 - smooth(0, .3, arr)) * 5 + (g.ferrySt.near || 0) * .42 + Math.sin(g.t * 1.1) * .07, z); const inY = yawTo(from, meet); root.rotation.set(0, inY + angDiff(inY, dy) * bq, 0); } g.ferrySt.speed = arr > .02 && arr < .97 ? 6 : berth > .02 && berth < .98 ? 3 : 0; lampU(); if (Math.random() < dt * g.ferrySt.speed * 4) { const s = Math.random() < .5 ? -1 : 1; g.fx.splash(root.localToWorld(V(s * 2.4, 1.4, -5 + Math.random() * 6)), 3); } });
  // Lights in the rain, then a face: the two of them meet nose to nose at the end of the pier
  await g.scene_(async () => {
    const S = V(-D.z, 0, D.x), at = (d, s, h) => E.clone().addScaledVector(D, d).addScaledVector(S, s).add(V(0, h, 0)), hd = V(), st = g.ferrySt; g.audio.s('ferry', { pan: .3 }); pl.pos.copy(E); pl.face(from); pl.p.setFace('worry'); osk.mood = 'calm'; g.audio.play('ferry');
    let t = 0, near = 0; const u = g.each(dt => { t += dt; arr = Math.min(1, t / 9.2); near = damp(near, arr > .72 ? 1 : 0, 1.4, dt); st.nod = near * .15; st.near = near; });
    g.shot(at(-5.4, 1.7, 2.3), at(16, .4, 1.8), at(-4.0, 1.5, 2.0), at(12, .2, 1.6), 5.2, ease.io, 50, 44); await g.wait(5.1); pl.p.setFace('wow'); g.audio.s('ferry');
    g.shot(at(2.5, .75, 1.0), at(0, .02, 1.04), at(2.1, .62, 1.02), at(0, .02, 1.06), 2.3, ease.io, 34, 30); await g.wait(2.2);
    g.shot(at(-2.5, -1.25, 1.75), at(7, .3, .9), at(-2.2, -1.1, 1.65), at(7, .3, .8), 3.2, ease.io, 56, 50); await g.wait(2.6); g.fx.splash(at(2.6, -1, -1), 10); g.fx.splash(at(2.6, 1.2, -1), 10); await g.wait(.9);
    g.shot(at(2.3, 7.8, 1.25), at(2.9, 0, .22), at(2.3, 7.1, 1.15), at(2.8, 0, .24), 9, ease.io, 41, 39); await g.lines([['Tansy', 'You’re… a newt. A newt with lamps for eyes.', 'wow'], ['Morrow', 'Mmmmm-orrow.']]);
    g.shot(at(2.3, -.9, 1.05), at(0, 0, .92), at(2.05, -.8, 1.08), at(0, 0, .95), 6, ease.io, 36, 33); await g.lines([['Tansy', 'Morrow. My sister’s across the water. Will you take me? Please?', 'brave']]);
    g.shot(at(-1.4, .9, 1.7), at(5.5, -.2, .1), at(-1.1, .75, 1.6), at(5.5, -.2, .2), 5, ease.io, 56, 50); await g.wait(.7); st.joy = 1; st.tilt = .10; pl.p.setFace('happy'); await g.lines([['Morrow', 'Mmmm.']]); await g.wait(.7);
    pl.p.setFace('tender'); g.fx.splash(at(3, -2, -1), 8); g.shot(at(-7.5, 6.5, 4.6), dock.clone().add(V(0, 6.4, 0)), at(-6.5, 6.0, 4.2), dock.clone().add(V(0, 6.6, 0)), 3.6, ease.io, 50, 46); let k = .42; const w = g.each(dt => { k = Math.min(1, k + dt / 5.2); berth = k; near = 0; st.nod = 0; }); st.joy = .4; st.tilt = 0; await g.wait(3.6); g.off(w); g.off(u); ferry.hlK = .22; arr = 1; berth = 1; st.nod = 0; st.joy = 0; st.near = 0; }, 'morrow');
  if (g.reviewSeeking) arrive(0);
  // Aboard. There is a hollow in her back with two seats in it, and one of them is exactly Tansy's size
  g.goal('Climb aboard the Night Ferry', '', () => root.position.clone().add(V(0, 2.4, 0)), 'She can take you across to Juniper'); await g.press_('Climb in', b.landEnd, 5.5, { ry: 6 }); osk.lookAt = true; const nw = g.newt, ride = rideK.show(), lan = g.hl.clone(); wP.copy(rP); g.water.sea = ride.sw; ride.moorAll?.(); g.goal('');
  await g.scene_(async () => {
    const lc = (x, y, z) => root.localToWorld(V(x, y, z)); sail = true; g.hl.visible = true; nw.mount(true); nw.auto = { at: () => V(nw.x - Math.sin(nw.yaw) * 9, 0, nw.z - Math.cos(nw.yaw) * 9), stop: 40 }; pl.p.setFace('brave');
    g.shot(lc(-6.4, 7.6, -11.5), lc(0, 3.6, -2.0), lc(-5.6, 6.8, -10.2), lc(0, 3.7, -2.0), 6, ease.io, 46, 40); await g.wait(1.5); pl.p.setFace('happy'); await g.say('Tansy', 'Oh! It’s just my size in here.', 'happy');
    nw.lookBack = 1;
    pl.p.gaze = lc(0, 3.4, 1.2); g.shot(lc(-4.6, 6.4, -5.6), lc(0, 3.4, -.6), lc(-4.2, 6.0, -5.0), lc(0, 3.4, -.3), 4.5, ease.io, 42, 38); await g.wait(.5); pl.p.setFace('tender'); await g.say('Tansy', 'And there’s one behind. That one’s Juniper’s.', 'tender'); pl.p.gaze = null; nw.lookBack = 0; await tooBig(g, lc);
    // The lantern goes on its horn. Up it swings, and the light runs down into her and comes on in her eyes
    g.shot(lc(6.8, 6.6, -8.4), lc(.7, 4.2, -2.2), lc(6.0, 6.2, -7.8), lc(.7, 4.2, -2.4), 3, ease.io, 42, 38);
    await hangLantern(g, lan);
    g.shot(lc(2.6, 2.7, -17.5), lc(0, 2.7, -6.5), lc(1.7, 2.6, -15.6), lc(0, 2.7, -6.5), 6, ease.io, 40, 34); nw.joyT = .7; await g.wait(1.0); ferry.hlK = 1; ferry.hl.value = .6; g.audio.s('good'); for (const s of [-1, 1]) g.fx.burst(lc(s * 1.4, 2.6, -8.6), 16, [1.9, 1.3, .55], 2.2, .06); await g.lines([['Morrow', 'Mmmm-ORROW!'], ['Tansy', 'That’s how you see your way! But all the river lamps have blown out. I’ll light them for you, one by one.', 'brave']]);
    g.shot(lc(1.6, 8.6, 9.5), lc(0, 2.4, -20), lc(1.0, 8.0, 7.5), lc(0, 2.6, -24), 6, ease.io, 52, 56); await g.lines([['Tansy', 'And Juniper will see them, and she’ll know somebody’s coming.', 'tender']]); await minding(g, b);
  }, 'all-aboard');
  // The lantern swings on its horn. Her eyes light whatever is in front of her
  await g.fade(1, .35); g.hl.visible = false; nw.auto = null; setF(0); nw.mount(false); nw.joyT = 0; g.spot.visible = true; g.spot.angle = .36; g.spot.penumbra = .9; g.spot.intensity = 210; g.each(() => { if (lan.parent) swingLantern(ferry, lan, -nw.pitch, -nw.roll * .8 + Math.sin(g.t * 2) * .05); if (!g.spot.visible || !ferry.hd) return; g.spot.intensity = 210 * ferry.hon; g.spot.position.copy(ferry.hp); g.spot.target.position.copy(ferry.hp).addScaledVector(ferry.hd, 20); });
  // Down the river, over the red bridge, round the dark lighthouse and home on the back of a wave
  ride.on = true; nw.run = ride; g.each(dt => ride.update(dt)); const lampsLit = () => `River lamps lit ${ride.lit} of ${ride.gates.length}`, far = V(148, 14, -313);
  g.goal('Cross the flood', lampsLit(), () => { const G = ride.next; if (!G) return ride.p(ride.N).setY(8); return ride.p(G.s).setY(g.water.level + 4); }, 'Every lamp shows Juniper that you’re coming');
  await g.fade(0, .5); g.ui.hint('{move} to steer between the lamps, {jump} to leap.', 8);
  g.unstick = () => { const k = Math.min(ride.N - 12, ride.s + 5), p = ride.p(k); ride.lat = ride.lv = 0; ride.inv = 2; nw.x = p.x; nw.z = p.z; nw.yaw = ride.dir(k).y; nw.sp = 12; nw.y = nw.vy = 0; nw.air = false; nw.pL = null; nw.h.length = 0; nw.wake.clear?.(); g.cam.behind(nw.yaw, .25); };
  ride.onLamp = n => { { const G = ride.gates.filter(q => q.on).at(-1) || ride.next; if (G) g.spark.pool(ride.p(G.s).setY(g.water.level + 2), 26, 1.6); g.spark.to(Math.max(g.spark.goal, lerp(.40, .62, n / ride.gates.length)), 3); g.audio.full(lerp(.45, .95, n / ride.gates.length)); } ferry.gl = 1.5; g.later(1, () => ferry.gl = 1); nw.st.joy = 1; nw.joyT = Math.max(nw.joyT || 0, 1.2); g.ui.sub(lampsLit()); if (n === 1) g.say('Tansy', 'It works! The lamps are waking up!', 'joy'); if (n === 4) g.say('Tansy', 'Can you see them, Juniper? We’re coming!', 'brave'); if (n === ride.gates.length) g.audio.s('big'); };
  ride.cue('glide', ride.rp[0].s - 13, () => g.ui.hint('Up she goes! Hold {jump} in the air to spread her fins and glide.', 6)); nw.onOpen = () => { nw.onOpen = null; g.spark.add(.12, 1.4); g.later(1.1, () => keep(g, 'wings', [[g.ferry.root, 'newt', { r: 7 }], [pl.p.root, 'tansy', { k: 2.4 }]], { at: g.ferry.root.position.clone(), s: .42 })); g.later(.5, () => g.lines([['Tansy', 'They’re WINGS! Morrow, you never SAID!', 'joy'], ['Morrow', 'Mmmm-ORROW!']])); };
  // Told once, in words. After that, just the word when it matters; and if she misses it Morrow hops over by herself
  ride.rf.forEach((r, i) => { ride.cue('reef' + i, r.a - 52, () => { if (!i) { g.ui.hint('Rocks right across! {jump} to leap, then hold it to glide over.', 7); } }); ride.cue('leap' + i, r.a - 17, () => g.ui.pop('Leap!', nw.local(0, 7.6, -6), g.gfx.cam, '#fff0a0')); });
  let leapt = 0; const sB = ride.sB, say = (s, ...l) => ride.cue(l[0][1], s, () => g.lines(l)); say(sB - 98, ['Tansy', 'The red bridge! We’ll have to… JUMP!', 'joy']);
  say(sB + 46, ['Tansy', 'We jumped over a BRIDGE!', 'joy']); say(ride.near(127, -336) + 6, ['Tansy', 'That’s Gran’s lighthouse. I’ve never seen it dark before.', 'sad']); say(ride.sStorm + 16, ['Tansy', 'The waves are getting bigger. Morrow… they’ve got CLAWS!', 'wow']); say(ride.sArch - 64, ['Tansy', 'The big stone arch! It’ll never fit through there. We will!', 'brave']);
  // …and then, all at once, nothing: they have come out in the middle of it
  { const E = ride.eye, a = ride.sEye0; ride.cue('eye', a - 14, () => { g.sky.to('moonlit', 3.4); g.audio.play('sky', 'A'); g.audio.level(.9, 1.5); }); say(a + 4, ['Tansy', 'It’s stopped. Everything’s just… STOPPED.', 'wow']); say(a + 86, ['Tansy', 'Morrow, that wasn’t an island. That was SOMEBODY!', 'joy']); say(a + 140, ['Tansy', 'Look at them! They can fly!', 'joy']); say(a + 196, ['Tansy', 'They’ve got stars on their backs!', 'wow']); say(a + 290, ['Tansy', 'Have you seen my sister? She’s got a blue coat!', 'brave']); ride.cue('song', a + 318, () => g.audio.s('whale', { n: 1, v: 1.1, pan: .5 }));
    ride.cue('hold', a + 26, () => g.ui.hint('Leap from whale to whale! Hold {jump} in the air to glide, and steer through the rings.', 8)); E.onBreach = () => { g.later(1.5, () => keep(g, 'whale', [[E.big.m, 'newt', { r: 12 }], [g.ferry.root, 'newt', { r: 7 }]], { at: g.ferry.root.position.clone(), s: .3 })); }; say(ride.sEye1 - 6, ['Tansy', 'It’s this way! They’re SHOWING us!', 'joy']); ride.cue('back', ride.sChase - 12, () => { g.sky.to('storm', 3); g.audio.play('ferry'); g.audio.level(1, 1); g.audio.s('thunder', { v: .7 }); }); }
  let rears = 0; ride.onRear = w => { const n = rears++; if (!n) g.ui.hint('When a wave is about to break, {move} to swim away from it.', 5); g.ui.pop(w.sd > 0 ? '◀ Swim left!' : 'Swim right! ▶', nw.local(0, 8.5, -8), g.gfx.cam, '#fff0a0'); }; ride.onOut = () => { g.say('Tansy', 'WOOOO-HOOOO!', 'joy'); };
  say(ride.sT0 + 36, ['Tansy', 'We’re INSIDE a wave!', 'joy']); say(ride.sH0 - 22, ['Tansy', 'There’s a HOLE in the sea! Round the edge, Morrow!', 'wow']);
  // One look back, so that she knows what is coming
  ride.cue('look', ride.sChase + 14, () => { ride.hush = true; const F = V(), S = V(); let y = null; g.cam.shot = { fn: (p, k, e, t) => { F.set(-Math.sin(nw.yaw), 0, -Math.cos(nw.yaw)); S.set(-F.z, 0, F.x); p.set(nw.x, 0, nw.z).addScaledVector(F, 30 - t * 1.4).addScaledVector(S, 9 - t * .9); const yy = Math.max(g.water.lv(p.x, p.z) + 1.5, (nw.L ?? 4.5) + 2.2); y = y == null ? yy : damp(y, yy, 5, 1 / 60); p.y = y; k.set(nw.x, (nw.L ?? 4.5) + 5 + t * .4, nw.z).addScaledVector(F, -9); }, t: 0, dur: 0, ease: ease.lin, f0: 60, f1: 60 }; g.audio.s('rear', { v: 1 }); g.sky.strike(V(90, 0, -560), 1); g.audio.s('thunder', { v: .8, delay: .5 }); g.later(3.7, () => { if (ride.hush && ride.s < ride.sArch - 9) { ride.hush = false; g.cam.shot = null; g.cam.behind(nw.yaw, .2); } }); });
  // And one from the far side of the arch, as she shoots out through it and the wave does not
  ride.cue('smash', ride.sArch - 9, () => { ride.hush = true; g.slo = .5; const c = ride.p(ride.sArch + 40, 6.5), l = nw.focus.clone(), T = V(); g.cam.shot = { fn: (p, k, e, t) => { p.set(c.x, Math.max(g.water.lv(c.x, c.z) + 2.4, 6.6), c.z); T.copy(nw.focus); T.y += 3.2; l.lerp(T, .3); k.copy(l); }, t: 0, dur: 0, ease: ease.lin, f0: 58, f1: 58 }; });
  g.each(() => { if (ride.hush && ride.s > ride.sArch + 25) { ride.hush = false; g.cam.shot = null; g.slo = .8; g.cam.behind(nw.yaw, .2); } });
  say(ride.sChase + 10, ['Tansy', 'Um. Morrow? There’s a very, very big wave behind us.', 'wow'], ['Morrow', 'Mmmm-ORROW!']); say(ride.N - 118, ['Tansy', 'I can hear her whistling! She’s seen the lamps!', 'joy']); ride.cue('wh', ride.N - 124, () => g.audio.s('whistle', { pan: .3, v: .14 }));
  for (const [k, x, z] of [[sB - 60, 150, -330], [ride.near(138, -357), 230, -420], [ride.near(146, -468), 40, -640], [ride.sT0 - 10, -60, -680], [ride.sH0 + 60, -190, -560], [ride.sH0 + 150, 40, -610], [ride.sArch - 44, -110, -440]]) ride.cue('bolt' + k, k, () => { g.sky.strike(V(x, 0, z), 1.3); g.audio.s('thunder', { v: .7, delay: .25 }); });
  ride.onLeap = r => { g.audio.s('whoosh'); if (r.i !== 2) { g.ui.pop(['Whee!', 'Up we go!', '', 'Higher!', 'FLY, Morrow!', 'Wheeeee!'][r.i], nw.local(0, 7.6, -6), g.gfx.cam, '#fff0a0'); return; }
    leapt = 1; g.audio.s('big'); g.sky.strike(V(175, 0, -300), 1.5); g.audio.s('thunder', { v: .8, delay: .4 }); const c0 = V(109, 7.0, -271), l = nw.focus.clone(); g.cam.shot = { fn: (p, k, e, t) => { p.copy(c0).add(V(0, t * .35, 0)); l.lerp(nw.focus.clone().add(V(0, 1.2, 0)), .35); k.copy(l); }, t: 0, dur: 0, ease: ease.lin, f0: 62, f1: 62 }; };
  // Time slows a little inside the wave, and at the top of the great leap out of the whirlpool
  g.each(dt => { if (leapt === 1) return; const T = ride.s > ride.sT0 + 26 && ride.s < ride.sT1 - 30 ? .62 : nw.air && Math.abs(ride.s - ride.sFling - 16) < 22 ? .5 : ride.hush && ride.s > ride.sArch - 10 ? .48 : 1; if (T < 1 || g.slo != null) { g.slo = damp(g.slo ?? 1, T, 4, dt / (g.slo ?? 1)); if (T === 1 && g.slo > .985) g.slo = null; } });
  g.each(dt => { if (leapt === 1) { const past = ride.s > sB + 13 || !nw.air; g.slo = damp(g.slo ?? 1, past ? 1 : ride.s > sB - 20 ? .40 : .85, 9, dt / (g.slo ?? 1)); if (past) { leapt = 2; g.slo = null; g.cam.shot = null; g.cam.behind(nw.yaw, .24); } } });
  await g.until(() => ride.done); g.unstick = null; g.slo = null; g.ui.tally(''); nw.onOpen = null; g.ui.sub(''); g.target = null; ride.on = false; nw.run = null; { const e = ride.p(ride.N), t = ride.dir(ride.N); nw.auto = { at: () => V(e.x + t.tx * 3, 0, e.z + t.tz * 3), stop: 5 }; }
  b.lamps.forEach(l => l.userData.light(true)); await g.wait(1.2);
  // Across the bridge and up to her
  const jp = g.at(148, -313); show(juni).put(jp.x, null, jp.z, 2.6); juni.pose = 'sit'; juni.p.setFace('sad');
  await g.scene_(async () => { await g.fade(1, .6); g.spot.visible = false; g.hl.visible = false; pl.setMode('foot'); ride.end(); lan.removeFromParent(); g.fade(0, .9); await thankMorrow(g); }, 'thanks');
  // The whistle. She is almost afraid to try it
  g.audio.play('storm'); g.audio.level(.25, 1); g.cam.behind(yawTo(pl.pos, V(120, 0, -262)), .16); g.goal('Whistle for Juniper', `Press ${g.input.key('call')}`, null, 'She’s up there somewhere, in the dark'); await g.until(() => g.input.h?.call); g.goal('');
  await g.scene_(async () => { const q = pl.pos.clone(), y = yawTo(q, V(124, 0, -268)), f = fwd(y), s = V(-f.z, 0, f.x), at = (a, r, h) => q.clone().addScaledVector(f, a).addScaledVector(s, r).add(V(0, h, 0)); pl.yaw = pl.yawT = y; pl.held = true; g.audio.level(0, .5); pl.p.setFace('worry'); g.shot(at(1.7, .55, 1.0), at(0, 0, .92), at(1.35, .42, .98), at(0, 0, .93), 9, ease.io, 38, 32); pl.p.play('breath', { any: true }); g.later(.7, () => g.audio.s('breath', { catch: 1, v: .8 })); await g.wait(3.1); pl.p.play('whistle', { any: true }); await g.wait(.35); g.audio.s('whistle', { v: .10, up: 5, short: true }); await g.wait(1.5); pl.p.setFace('wow'); await g.wait(.7); pl.p.play('whistle', { any: true }); await g.wait(.3); g.audio.s('whistle', { v: .26, up: 5 }); g.spark.to(.70, 4); g.spark.pool(q, 10, 3); await g.wait(2.5); pl.p.setFace('joy'); await g.say('Tansy', 'It came BACK!', 'joy'); pl.p.play('listen', { any: true }); await g.wait(1.3);
    // And from a long way up, in the dark
    g.audio.s('whistle', { pan: .7, v: .30 }); pl.p.setFace('wow'); g.shot(at(-2.6, -.9, 1.5), at(6, 0, 1.5), at(-2.2, -.7, 1.4), at(8, .4, 2.0), 5, ease.io, 46, 42); await g.wait(2.6); g.audio.level(1, 2); await g.say('Tansy', 'She’s up the cliff path. I’m COMING, Juni!', 'brave'); pl.held = false; }, 'cliff'); g.audio.play('storm');
  rootWall(g, 121.5, -263.8, .52 + Math.PI, 15, 3.4); g.cam.behind(-2.2 + Math.PI * 0, .2); g.cam.yaw = yawTo(pl.pos, V(120, 0, -262)); g.wind.add([[131.4, 8.5, -284.6], [132.4, 11.6, -287], [134.4, 14.2, -292], [136.8, 13.2, -298], [138.8, 11.2, -303], [139.6, 10.8, -305]], { v: 9, r: 2.9, a: '#9fd8ff', b: '#ffe2a8', petals: ['#ffd98a', '#9fd8a0', '#ffe9f2'] }); let wt = 5; const wh = g.each(dt => { if ((wt -= dt) < 0) { wt = 40; const rel = angDiff(g.cam.yaw, yawTo(pl.pos, jp)); g.audio.s('whistle', { pan: clamp(-Math.sin(rel)), v: .16 }); } }); g.goal('Reach Juniper', 'Climb the roots, then ride the wind over the gap', jp.clone().add(V(0, 2, 0)), 'She can see your light. She knows you’re coming'); g.ui.hint('Jump into the wind at the edge. It will carry you over the gap.', 8);
  await g.near(jp, 4.5, 5); g.off(wh); juni.p.glad = .35; g.sky.boltOn = false; for (const w of g.wind.s) w.on = 0; g.audio.play('dawn');
  await g.scene_(async () => { const a = jp, f = V(a.x - 1.0, 0, a.z + .8); pl.put(f.x - 3, null, f.z + 2.6, yawTo(f, a)); juni.pose = 'idle'; juni.yawT = yawTo(a, f); g.shot(V(a.x - 4.6, a.y + 2, a.z - 2.4), V(a.x - .8, a.y + .9, a.z + .5), V(a.x - 3.2, a.y + 1.5, a.z - 2), V(a.x - .5, a.y + 1, a.z + .4), 5); juni.p.setFace('wow'); juni.pose = 'sit'; await g.say('Juniper', '…Tansy?', 'wow'); juni.pose = 'kneel';
    // Stop the running swing clear of Juniper. rescueHug takes the final step as the arms open.
    await pl.to(V(a.x - .35, a.y, a.z + .28), 5.6);
    pl.p.setFace('cry'); juni.p.setFace('cry'); g.audio.s('big'); g.audio.level(1.15); g.shot(V(a.x - 2.5, a.y + 1.15, a.z - 1.2), V(a.x - .16, a.y + .68, a.z + .14), V(a.x - 2.0, a.y + 1.0, a.z - 1.35), V(a.x - .16, a.y + .66, a.z + .14), 9, ease.io, 40, 34);
    await rescueHug(g, async () => { await g.wait(3.8); await g.say('Juniper', 'You came. In the dark. In all of that.', 'cry'); });
    await g.lines([['Tansy', 'You WERE trying. You were trying all day long, and I said you weren’t.', 'cry']], over(g, juni, pl)); await g.lines([['Juniper', 'I saw the lamps come on. One after another, all the way across that awful water. And I thought, that’s Tansy.', 'tender']], over(g, pl, juni)); await g.wait(.5); over(g, juni, pl); await g.say('Tansy', 'I don’t know how to make it better.', 'low'); await g.wait(.8); over(g, pl, juni); await g.say('Juniper', 'I know.', 'soft'); juni.p.setFace('soft'); await g.wait(1.6); await g.say('Juniper', 'Can we just sit for a bit?', 'soft'); await g.wait(.4); }, 'rescue');
  // The same thing she asked for this morning. There is one button
  const sea = V(-48, 0, 45).normalize(), sr = V(-sea.z, 0, sea.x), sy = Math.atan2(-sea.x, -sea.z), sj = g.at(jp.x, jp.z), sp = (f, r, y) => sj.clone().addScaledVector(sea, f).addScaledVector(sr, r).add(V(0, y, 0)); juni.held = true; juni.pose = 'sit'; juni.st = { flat: true, restKnees: true }; juni.pos.copy(sj); juni.yaw = juni.yawT = sy; juni.p.root.rotation.y = sy; juni.p.gaze = sp(20, 0, 1); { const q = g.at(sp(.5, -.95, 0).x, sp(.5, -.95, 0).z); pl.pos.copy(q); pl.yaw = pl.yawT = yawTo(q, sj); } pl.pose = 'idle'; pl.p.setFace('tender'); g.audio.level(0, 1); g.goal('Sit with Juniper', '', null, ''); await g.only('Sit with Juniper', [sp(3.6, -.5, 1.05), sp(0, -.35, .72), sp(3.2, -.45, 1.0), sp(0, -.35, .72), 42]); g.goal('');
  await g.scene_(async () => {
    // Round beside her, a good arm's length off. A look at the sea. A look at her. And down, and closer
    const spot = r => { const p = sp(0, r, 0); return g.at(p.x, p.z); }, q = spot(-.42); g.shot(sp(3.5, -.9, 1.0), sp(0, -.40, .74), sp(2.9, -.8, .92), sp(0, -.36, .66), 9, ease.io, 42, 38); pl.held = false; pl.pose = 'idle'; pl.st = {}; await pl.to(spot(-.72), 1.0); pl.yawT = sy; pl.p.gaze = sp(20, -2, 1); await g.wait(1.5); pl.p.gaze = juni.p.J.head.getWorldPosition(V()); await g.wait(1.1); pl.p.gaze = null; pl.yaw = sy; const L = limber(g, pl); await L.go('squat', .95, { pos: spot(-.70), yaw: sy }); await sink(g, pl, L, spot(-.68), sy, { hard: .4, from: 1 }); g.audio.s('grass', { v: .8 }); pl.p.setFace('low'); pl.p.gaze = sp(20, -2, 1); await g.wait(1.1); g.shot(sp(2.6, -.75, .82), sp(0, -.34, .52), sp(2.35, -.6, .8), sp(0, -.24, .55), 7, ease.io, 38, 36); await g.wait(.5); await scoot(g, pl, L, q.clone().sub(pl.pos), 2); g.audio.s('grass', { v: .5 }); await curl(g, pl, L); await g.wait(1.3);
    pl.held = true; pl.pos.copy(q); pl.yaw = pl.yawT = sy; pl.pose = 'sit'; pl.st = { flat: true, restKnees: true }; pl.p.setFace('low'); pl.p.gaze = sp(20, -2, 1); juni.p.setFace('low'); g.sky.to('late', 16); g.audio.play('beside'); g.audio.level(.8, 5); g.spark.pool(sj, 16, 12);
    // From behind, two small backs and the whole sea
    g.shot(sp(-5.4, .7, 2.2), sp(12, -1.4, .4), sp(-3.4, .15, 1.25), sp(12, -.9, .6), 9.5, ease.io, 48, 42); await g.wait(8.6); g.shot(sp(2.5, -.95, .86), sp(0, -.2, .62), sp(2.1, -.75, .80), sp(0, -.2, .62), 20, ease.io, 40, 34); await g.wait(2.2); await g.say('Juniper', 'I didn’t need you to fix it.', 'soft'); await g.wait(1.5); await g.say('Juniper', 'I just didn’t want to be by myself with it.', 'tender');
    await g.wait(1.0);
    pl.p.gaze = () => juni.p.J.head.getWorldPosition(V());
    await g.say('Tansy', 'I’m sorry I said it.', 'low');
    juni.p.gaze = () => pl.p.J.head.getWorldPosition(V());
    await g.wait(.8);
    await g.say('Juniper', 'I’m sorry I hid it.', 'tender');
    await g.wait(.7);
    pl.p.gaze = sp(20, -2, 1); juni.p.gaze = sp(20, 0, 1);
    pl.p.setFace('tender'); pl.st = { flat: true, restKnees: true, lean: .9 }; g.later(.7, () => { juni.st = { flat: true, restKnees: true, lean: -.75 }; }); g.spark.to(.80, 6); await g.wait(3.6); keep(g, 'sit', [[pl.p.root, 'tansy'], [juni.p.root, 'juniper']], { at: sj.clone().addScaledVector(sr, -.2) }); await g.wait(2.9); g.audio.s('sigh', { v: .8 }); juni.p.setFace('soft'); await g.wait(2.6);
    await g.say('Tansy', '…There’s a newt.', 'calm'); await g.wait(.8); juni.p.setFace('wow'); await g.say('Juniper', 'A what?', 'wow'); g.shot(sp(1.75, .25, .78), sp(0, -.2, .66), sp(1.6, .2, .76), sp(0, -.2, .66), 9, ease.io, 38, 35); await g.say('Tansy', 'She’s got a seat that’s just for you.', 'happy'); await g.wait(.6); juni.p.setFace('happy'); await g.wait(2.6); await g.fade(1, 1.4);
  }, 'sisters'); for (const q of [pl, juni]) { q.held = false; q.pose = 'idle'; q.st = {}; q.p.gaze = null; }
  await crossing(g, ride);
  await g.outro();
}
// Three of them on flat dark water, after the storm. Nobody hurries
async function crossing(g, ride) {
  const { pl, juni, osk, b } = g, nw = g.newt, L = g.water.level, bp = b.beaconPos; g.sky.boltOn = false; g.sky.set('predawn'); g.audio.play('hush'); g.audio.level(.9);
  const p0 = V(80, 0, -506), d0 = V(bp.x - p0.x, 0, bp.z - p0.z).normalize(), S = V(-d0.z, 0, d0.x); g.ferry.root.position.set(p0.x, L - DRAFT, p0.z); g.ferry.root.rotation.set(0, Math.atan2(-d0.x, -d0.z), 0); nw.mount(false); nw.two = juni; nw.auto = { pace: .18, at: () => V(p0.x + d0.x * 200, 0, p0.z + d0.z * 200) }; nw.sp = 2.4; g.ferry.hlK = .8;
  await g.scene_(async () => {
    const F = V(), R = V(), cam = (c0, l0, c1, l1, d, f0, f1) => g.camFn((p, l, e) => { F.set(-Math.sin(nw.yaw), 0, -Math.cos(nw.yaw)); R.set(-F.z, 0, F.x); const q = (o, a, b2) => { const x = lerp(a[0], b2[0], e), y = lerp(a[1], b2[1], e), z = lerp(a[2], b2[2], e); o.set(nw.x, L + y, nw.z).addScaledVector(R, x).addScaledVector(F, z); }; q(p, c0, c1); q(l, l0, l1); }, d, f0, f1); g.fade(0, 1.6);
    cam([8, 3.0, -8], [0, .4, 9], [5.4, 2.4, -5.6], [0, .5, 9], 60, 48, 44); pl.p.setFace('calm'); juni.p.setFace('wow'); await g.wait(3.8); await g.lines([['Juniper', 'There really is a newt.', 'wow'], ['Morrow', 'Mmm… Morrow.'], ['Tansy', 'I told you.', 'happy']]);
    // Look down over the light beads on the windscreen. The side angle
    // then stays abreast of the seats, so the nearest lamp clears her chin.
    cam([-1.86, 2.58, 2.7], [0, .98, .14], [-1.63, 2.4, 2.4], [0, 1, .14], 60, 39, 35);
    await g.wait(1.2); juni.p.setFace('calm');
    nw.lookBack = 1;
    await g.lines([['Juniper', 'Morrow. Like tomorrow.', 'soft'], ['Tansy', 'You said we’d race tomorrow.', 'tender']]);
    nw.lookBack = 0;
    await g.wait(1.2);
    await g.lines([['Juniper', 'When I fell, something caught me. Did you see?', 'calm'], ['Tansy', 'The big dark thing.', 'worry'], ['Juniper', 'It was cold as a cellar. But it put me down on the bank as if I was made of glass.', 'tender']]);
    cam([2.06, 1.67, .22], [0, 1, .22], [1.88, 1.52, .18], [0, 1, .22], 60, 38, 35);
    juni.p.setFace('sad'); await g.lines([['Juniper', 'And it was shaking, Tansy. All over. I think it was crying.', 'sad']]); pl.p.setFace('worry');
    nw.lookBack = -1;
    await g.wait(.8); await g.lines([['Tansy', '…What have monsters got to cry about?', 'worry'], ['Juniper', 'I don’t know. I kept wanting to ask.', 'tender']]);
    nw.lookBack = 0;
    await g.wait(.6);
    g.audio.s('bell', { pan: .2, v: .25 }); cam([1.2, 1.9, -4.8], [0, 4.2, 30], [.8, 2.0, -5.8], [0, 5.0, 30], 60, 52, 50); pl.p.gaze = juni.p.gaze = bp; await g.wait(1.6); await g.say('Juniper', 'Listen. Is that… a bell?', 'wow'); const gone = flyover(g, g.ferry.root.position, bp, L); g.audio.s('bell', { v: .5 }); pl.p.gaze = juni.p.gaze = osk.J.head.getWorldPosition(V()); const up = g.each(() => osk.J.head.getWorldPosition(pl.p.gaze)); cam([1.5, 1.0, 3.3], [.1, 1.9, -3], [1.2, .9, 3.0], [.1, 2.7, -2], 60, 58, 62); g.cam.shot.low = 1; pl.p.setFace('wow'); juni.p.setFace('wow'); await g.wait(1.5); g.oskV('joy', { v: 1 }); pl.p.setFace('joy'); juni.p.setFace('joy'); await g.wait(1.5); g.off(up); cam([.6, 1.7, -5.4], [0, 6.5, 30], [.5, 2.0, -5.8], [0, 5.4, 30], 60, 56, 50); pl.p.gaze = juni.p.gaze = bp; await g.say('Tansy', 'OSK! He’s dry! He’s been minding the lamp all night!', 'joy'); await g.wait(1.6); g.later(6, gone); await g.say('Juniper', 'He’s going to Gran’s. Her light’s still out. And all the little moths are still out there.', 'brave'); await g.say('Tansy', 'Then we’d better go and turn it on.', 'brave'); await g.wait(1.2); await g.fade(1, 1.2);
  }, 'crossing'); pl.p.gaze = juni.p.gaze = null; nw.two = null; for (const a of [pl, juni]) { a.p.letGo(); a.held = false; a.pose = 'idle'; a.p.root.rotation.set(0, 0, 0); }
}
// 6 ------------------------------------------------------------------------------------
// Enamel paintings behind the three puzzles
const mergeIx = q => { const n = q.attributes.position.count; q.setIndex(Array.from({ length: n }, (_, i) => i)); return q; };
const BOARD = {}; const board = kind => BOARD[kind] ||= canvas(1024, 592, (c, W, H) => {
  const L = rng(kind.length * 31 + kind.charCodeAt(0)), q = (a, b) => a + (b - a) * L(), G = (stops, y0 = 0, y1 = H) => { const k = c.createLinearGradient(0, y0, 0, y1); stops.forEach((v, i) => k.addColorStop(i / (stops.length - 1), v)); return k; }, dot = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }; c.lineCap = c.lineJoin = 'round';
  const cloud = (x, y, s, f, hi) => { for (const [dx, dy, k] of [[-1.5, .2, .55], [-.8, -.2, .8], [0, -.45, 1], [.85, -.15, .85], [1.6, .2, .55]]) dot(x + dx * s, y + dy * s, k * s, f); c.fillStyle = f; c.fillRect(x - 1.7 * s, y + .1 * s, 3.4 * s, .62 * s); if (hi) { c.strokeStyle = hi; c.lineWidth = s * .09; for (const [dx, dy, k] of [[-.8, -.2, .62], [0, -.45, .8], [.85, -.15, .66]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, k * s, 3.5, 5.2); c.stroke(); } } };
  if (kind === 'wind') {
    c.fillStyle = G(['#1d4f6e', '#2f7d8c', '#7fbfae', '#f3d9a0']); c.fillRect(0, 0, W, H); dot(820, 470, 74, 'rgba(255,236,176,.35)'); dot(820, 470, 52, '#ffe9ad'); for (const [y, f, a, k] of [[470, '#5f9f8e', 24, .008], [512, '#3f7d6d', 20, .012], [552, '#2a5c54', 14, .017]]) { c.fillStyle = f; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * k + y) * a + Math.sin(x * k * 2.7) * a * .4); c.lineTo(W, H); c.fill(); }
    cloud(170, 330, 34, 'rgba(255,250,235,.55)', 'rgba(255,255,255,.8)'); cloud(640, 250, 26, 'rgba(255,250,235,.45)', 'rgba(255,255,255,.7)'); cloud(900, 330, 30, 'rgba(255,250,235,.5)', 'rgba(255,255,255,.75)');
    for (let i = 0; i < 13; i++) { const y = q(180, 480), x = q(-60, 800), l = q(130, 330), a = q(6, 18); c.strokeStyle = `rgba(255,252,238,${q(.25, .6)})`; c.lineWidth = q(2, 5); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * .3, y - a, x + l * .6, y + a, x + l, y - a * .4); c.arc(x + l, y - a * .4 - 15, 15, 1.57, -2.6, true); c.stroke(); } for (let i = 0; i < 26; i++) { c.save(); c.translate(q(20, W - 20), q(140, 540)); c.rotate(q(-.7, .5)); c.fillStyle = ['#ffb3c6', '#ffd9e2', '#ffcf6a'][i % 3]; c.beginPath(); c.ellipse(0, 0, 9, 4.5, 0, 0, TAU); c.fill(); c.restore(); }
  } else if (kind === 'rain') {
    c.fillStyle = G(['#39306a', '#51518f', '#6f7fb5', '#9fc0d0']); c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { const x = q(0, W), y = q(90, 470), l = q(14, 38); c.strokeStyle = `rgba(210,235,255,${q(.15, .5)})`; c.lineWidth = q(1.5, 3.5); c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * .22, y + l); c.stroke(); } for (const [x, y, k, f] of [[90, 60, 54, '#6d64a3'], [330, 40, 62, '#7b74b4'], [600, 52, 58, '#6d64a3'], [860, 44, 64, '#8a85c2'], [210, 86, 40, '#9a97d0'], [730, 92, 42, '#a5a4da']]) cloud(x, y, k, f, 'rgba(235,235,255,.55)');
    c.fillStyle = '#2f5a5c'; c.fillRect(0, 520, W, 80); for (let i = 0; i < 26; i++) { const x = i / 25 * W + q(-12, 12), y = q(520, 560), f = ['#8f7fe0', '#c39bf0', '#7fa8f0', '#f0a8d8'][i % 4]; for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? '#3f7d5c' : '#356b52'; c.beginPath(); c.ellipse(x + q(-34, 34), y + q(14, 34), 20, 9, q(-1, 1), 0, TAU); c.fill(); } for (let k = 0; k < 24; k++) { const a = q(0, TAU), d = Math.sqrt(L()) * 27; dot(x + Math.cos(a) * d, y + Math.sin(a) * d * .82, 6.4, k % 3 ? f : '#f6ecff'); } }
  } else {
    c.fillStyle = G(['#0f1742', '#1b2766', '#3a3a86', '#6a56a0']); c.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { const x = q(0, W), y = 130 + x * .33 + q(-90, 90), k = q(30, 90), n = c.createRadialGradient(x, y, 0, x, y, k); n.addColorStop(0, 'rgba(170,160,255,.13)'); n.addColorStop(1, 'rgba(170,160,255,0)'); c.fillStyle = n; c.fillRect(x - k, y - k, 2 * k, 2 * k); } for (let i = 0; i < 210; i++) dot(q(0, W), q(0, H), q(.8, 2.8), `rgba(255,${q(225, 250) | 0},${q(190, 255) | 0},${q(.35, 1)})`);
    for (const P of [[[90, 120], [170, 80], [230, 150], [190, 230], [110, 210], [90, 120]], [[800, 90], [860, 150], [940, 130], [900, 230], [960, 300]], [[70, 400], [150, 440], [210, 390], [250, 470]], [[790, 430], [850, 500], [930, 460]]]) { c.strokeStyle = 'rgba(255,226,150,.5)'; c.lineWidth = 2.5; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); for (const [x, y] of P) { c.save(); c.translate(x, y); c.fillStyle = '#ffe9ad'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, d = i % 2 ? 3.4 : 11; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.fill(); c.restore(); } }
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, d = i % 6 ? 238 : 226; c.strokeStyle = i % 6 ? 'rgba(255,226,150,.4)' : '#ffe2a0'; c.lineWidth = i % 6 ? 2 : 4.5; c.beginPath(); c.moveTo(512 + Math.sin(a) * d, 296 - Math.cos(a) * d); c.lineTo(512 + Math.sin(a) * 250, 296 - Math.cos(a) * 250); c.stroke(); }
  }
  // A gilt border with flowers in the corners, and a little age in the enamel
  c.strokeStyle = '#e9bd62'; c.lineWidth = 5; c.strokeRect(22, 22, W - 44, H - 44); c.strokeStyle = 'rgba(255,236,180,.55)'; c.lineWidth = 2; c.strokeRect(33, 33, W - 66, H - 66); for (const [x, y] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]]) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; dot(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 10, '#f6d27e'); } dot(x, y, 8, '#d9643f'); } for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${L() < .5 ? '255,255,255' : '10,10,40'},${q(.01, .05)})`; c.fillRect(q(0, W), q(0, H), q(2, 30), q(1, 3)); }
});
async function panel(g, kind, L, title, sub, why) { // close-up dial puzzles on the tower landings
  const [x, z, y] = PLACES.head, c = V(x, L.p.y + 1.25, z), out = V(Math.cos(L.a), 0, Math.sin(L.a)), rad = lerp(4.3, 2.9, (L.p.y - y) / 24), P = new THREE.Group(); P.position.copy(c).addScaledVector(out, rad + .1); P.rotation.y = Math.atan2(out.x, out.z); g.add(P); const brass = toon({ key: 'bell', vc: true, rim: 1.2 }); P.add(mesh(merge([place(box(2.6, 1.5, .10, '#6a4630'), 0, 0, -.01), ...[-1, 1].flatMap(k => [tube([V(-1.36, k * .78, .02), V(0, k * .80, .03), V(1.36, k * .78, .02)], .062, '#d8ab4e', 24, 10), tube([V(k * 1.34, -.80, .02), V(k * 1.36, 0, .03), V(k * 1.34, .80, .02)], .062, '#d8ab4e', 16, 10), tube([V(-1.28, k * .705, .07), V(1.28, k * .705, .07)], .016, '#f6dc98', 4, 6), tube([V(k * 1.265, -.71, .07), V(k * 1.265, .71, .07)], .016, '#f6dc98', 4, 6), ...[-1, 1].flatMap(m => [place(ball(.115, '#e8bd5e', 16, 12), k * 1.35, m * .79, .03), place(new THREE.TorusGeometry(.10, .022, 8, 20), k * 1.35, m * .79, .10)].map((q, z0) => z0 ? paint(q, '#fff0b8') : q)), ...Array.from({ length: 7 }, (_, m) => place(ball(.026, '#fff0c0', 8, 6), (m - 3) * .36, k * .79, .085))]), ...[-1, 1].map(k => tube([V(k * .62, .86, .02), V(k * .46, 1.04, .03), V(k * .16, 1.00, .03), V(k * .12, .86, .03), V(k * .30, .86, .03)], .032, '#e8bd5e', 18, 8)), place(ball(.085, '#e2574a', 14, 10), 0, .98, .03)]), brass)); { const pic = new THREE.PlaneGeometry(2.56, 1.48), pm = toon({ key: 'tx', map: board(kind), vc: true, rim: .1 }); P.add(mesh(place(paint(pic, '#ffffff'), 0, 0, .046), pm, false)); } const parts = [], st = { wind: [1, 2, 3], rain: [0, 0, 0], sky: [3, 5, 2] }[kind], M = kind === 'sky' ? 8 : 4, want = { wind: [0, 0, 0], rain: [3, 1, 2], sky: [0, 0, 0] }[kind];
  if (kind === 'wind') { P.add(mesh(merge([place(tube([V(-1.1, 0, 0), V(-.3, .06, 0), V(.4, -.05, 0), V(1, .02, 0)], .035, '#cfeaf2', 20, 6), 0, .58, .1), place(paint(new THREE.ConeGeometry(.09, .24, 8), '#cfeaf2'), 1.08, .6, .1, 0, 0, -Math.PI / 2)]), brass)); for (let i = 0; i < 3; i++) { P.add(mesh(merge([paint(new THREE.TorusGeometry(.345, .012, 6, 40), '#e8bd5e'), ...Array.from({ length: 8 }, (_, k) => place(ball(k % 2 ? .012 : .022, '#fff0b8', 8, 6), Math.cos(k / 8 * TAU) * .345, Math.sin(k / 8 * TAU) * .345, .005))]).translate((i - 1) * .82, -.08, .075), brass)); const v = new THREE.Group(); v.position.set((i - 1) * .82, -.08, .13); const fl = new THREE.Shape(); fl.moveTo(-.12, 0); fl.lineTo(-.30, .115); fl.lineTo(-.335, .055); fl.lineTo(-.27, 0); fl.lineTo(-.335, -.055); fl.lineTo(-.30, -.115); fl.lineTo(-.12, 0); const hd = new THREE.Shape(); hd.moveTo(.345, 0); hd.quadraticCurveTo(.24, .05, .165, .135); hd.quadraticCurveTo(.195, .03, .175, 0); hd.quadraticCurveTo(.195, -.03, .165, -.135); hd.quadraticCurveTo(.24, -.05, .345, 0); const ex = { depth: .025, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 8 }, solid = (h, c) => { const q = new THREE.ExtrudeGeometry(h, ex); return paint(q.index ? q : mergeIx(q), c); }; v.add(mesh(merge([tube([V(-.29, 0, .012), V(.22, 0, .012)], .019, '#f2c76b', 4, 10), solid(hd, '#e2574a'), solid(fl, '#f2c76b'), place(ball(.058, '#f6d684', 16, 12), 0, 0, .02), place(ball(.024, '#e2574a', 10, 8), 0, 0, .075), ...[-1, 1].map(k => tube([V(.03, 0, .012), V(.07, k * .07, .012), V(.13, k * .06, .012), V(.12, k * .025, .012)], .010, '#f6d684', 10, 6))]), brass)); P.add(v); parts.push(v); } }
  if (kind === 'rain') for (let i = 0; i < 3; i++) { const X = (i - 1) * .82; P.add(mesh(place(paint(new THREE.CylinderGeometry(.22, .22, 1.1, 18, 1, true), '#ffffff'), X, -.02, .2), toon({ key: 'glass', color: '#d6f2ff', transparent: true, opacity: .25, side: THREE.DoubleSide, rim: 1.2, depthWrite: false }), false)); P.add(mesh(place(new THREE.TorusGeometry(.235, .025, 6, 20), X, -.56 + want[i] * .27, .2, Math.PI / 2), toon({ key: 'pl2', color: '#ffd25e', emissive: '#ffb62e', ei: .5 }))); P.add(mesh(merge([place(cyl(.245, .275, .07, 24, '#e8bd5e'), X, -.60, .2), place(new THREE.TorusGeometry(.222, .02, 8, 28), X, .53, .2, Math.PI / 2), ...[0, 1, 2, 3].map(k => place(box(.07, .012, .012, '#fff0c0'), X - .16, -.56 + k * .27, .37, 0, -.6))].map((q, k) => k === 1 ? paint(q, '#f6d684') : q)), brass)); const w = mesh(place(cyl(.19, .19, 1, 16, '#5fc4f0'), 0, .5, 0), toon({ key: 'plE', vc: true, emissive: '#2f9fe0', ei: .35 })); w.position.set(X, -.56, .2); w.scale.y = .001; P.add(w); parts.push(w); }
  if (kind === 'sky') { P.add(mesh(merge([place(ball(.1, '#fff0b8'), 0, 0, .12), place(paint(new THREE.ConeGeometry(.08, .16, 5), '#ffe08a'), 0, .69, .12, 0, 0, Math.PI)]), toon({ key: 'plE', vc: true, emissive: '#ffd27a', ei: .5 }))); for (let i = 0; i < 3; i++) { const r = .24 + i * .16, v = new THREE.Group(); v.position.z = .1; v.add(mesh(merge([new THREE.TorusGeometry(r, .035, 7, 36), place(ball(.075, '#fff6d0', 10, 8), 0, r, .03)].map((q, k) => k ? q : paint(q, ['#8fb8e8', '#6f8fd0', '#c9a0e0'][i]))), brass)); P.add(v); parts.push(v); } }
  const sel = mesh(new THREE.TorusGeometry(.36, .018, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.7, .9) }), false, false); sel.material.fog = false; P.add(sel); let s = 0; const vis = parts.map((_, i) => st[i]); let turning = null; const K = { whirl: 0, st }; const ok = () => st.every((v, i) => ((v % M) + M) % M === want[i]);
  g.each(dt => { parts.forEach((p, i) => { vis[i] = damp(vis[i], st[i], 9, dt); if (kind === 'rain') p.scale.y = Math.max(.001, vis[i] * .27); else p.rotation.z = -vis[i] * TAU / M - (kind === 'wind' ? K.whirl * (1 + i * .12) : 0); }); if (kind === 'sky') { sel.position.set(0, 0, .16); sel.scale.setScalar((.24 + s * .16) / .36); } else sel.position.set((s - 1) * .82, kind === 'rain' ? -.02 : -.08, .22); sel.material.opacity = 1; sel.visible = turning === true; });
  g.goal(title, sub, L.p.clone().add(V(0, 1.2, 0)), why); let solved = false; while (!solved) {
    await g.press_('Look at the ' + { wind: 'Wind', rain: 'Rain', sky: 'Sky' }[kind] + ' panel', L.p, 2.4, { hand: () => P.localToWorld(V(0, 0, .06)) }); g.pl.held = true; g.pl.pose = 'idle'; g.pl.yaw = yawTo(L.p, c); turning = true; { const p0 = g.gfx.cam.position.clone(), l0 = g.cam.look.clone(), l1 = P.localToWorld(V(0, 0, 0)), p1 = V(), f0 = g.gfx.cam.fov, S = g.cam.shot = { fn: (p, l, e, tt) => { const u = ease.io(clamp(tt / .7)), a = g.gfx.cam.aspect, f = lerp(58, 44, smooth(.7, 1.3, a)), d = Math.max(2.35, 1.66 / (a * Math.tan(f * Math.PI / 360))); P.localToWorld(p1.set(0, .1 + .85 * smooth(2.6, 5, d), d)); p.lerpVectors(p0, p1, u); l.lerpVectors(l0, l1, u); S.fv = lerp(f0, f, u); }, t: 0, dur: 0, ease: ease.lin, f0: 44, f1: 44 }; } g.pl.p.root.visible = false; g.ui.hint({ wind: 'Point every vane the way the wind blows. {move} to choose, {act} to turn. {crouch} to step back.', rain: 'Fill each glass to its gold ring. {move} to choose, {act} to pour. {crouch} to step back.', sky: 'Bring the three pearls under the star. {move} to choose, {act} to turn. {crouch} to step back.' }[kind], 99); g.input.hit = {}; let hold = 0;
    if (g.reviewSeeking) { st.splice(0, 3, ...want); solved = true; }
    else await g.until(dt => { const I = g.input, h = I.h, d = Math.abs(I.x) > .5 ? Math.sign(I.x) : kind === 'sky' && Math.abs(I.y) > .5 ? Math.sign(I.y) : 0; if (d && !hold) { s = (s + d + 3) % 3; g.audio.s('ui'); } hold = d; if (h.act || h.jump) { st[s]++; if (kind === 'rain') { if (st[s] > 3) { st[s] = 0; g.audio.s('splash'); } else g.audio.s('collect', { n: st[s] }); if (s < 2) st[s + 1] = (st[s + 1] + 1) % 4; } else { if (s < 2) st[s + 1] += kind === 'sky' ? -1 : 1; g.audio.s('latch'); } h.act = h.jump = false; } if (ok()) { solved = true; return true; } return h.crouch; });
    g.ui.hint(); if (solved) { await g.wait(.45); g.audio.s('good'); g.fx.burst(P.localToWorld(V(0, 0, .5)), 26, [1.8, 1.4, .6], 3); await g.wait(.45); turning = false; await elementBack(g, kind, P, L, out, K); } turning = false; g.cam.shot = null; g.pl.held = false; g.pl.p.root.visible = true; g.cam.behind(g.pl.yaw, .2);
  }
}
async function light(g) {
  const { pl, juni, gran, osk, b } = g, [x, z, y] = PLACES.head; g.spark.set(.72); juni.p.glad = .45; g.sky.set('late'); g.audio.play('home'); const cq = new THREE.Vector3(Math.cos(.5), 0, -Math.sin(.5)), cf = new THREE.Vector3(Math.sin(.5), 0, Math.cos(.5)), cot = (a, h, d) => { const p = V(x - 13, 0, z + 7).addScaledVector(cq, a).addScaledVector(cf, d); return V(p.x, heightAt(p.x, p.z) + h, p.z); }; b.setBeacon(0); b.beamAuto = false; b.beam.rotation.set(0, 0, 0); b.beam2.visible = false; pl.brolly = true; const at = (dx, dz) => g.at(x + dx, z + dz); pl.put(x - 3, null, z + 17, 0); show(juni).put(x - 4.6, null, z + 16.6, 0); const gp = at(-7.5, 10.5); show(gran).put(gp.x, null, gp.z, Math.PI); const op = at(7, 13); g.putOsk(op.x, op.y, op.z, .6, 'rest');
  await g.intro(5, 'The Light Returns', 'After the storm'); g.fade(0, 1.6);
  await g.scene_(async () => { g.shot(V(x - 34, y + 9, z + 46), V(x, y + 13, z), V(x - 22, y + 5, z + 32), V(x - 1, y + 10, z + 2), 5.6); await g.wait(4.4); const m = V(gp.x, gp.y + 1, gp.z); pl.to(V(gp.x + .9, gp.y, gp.z + 1.5), 4.4); juni.to(V(gp.x - .8, gp.y, gp.z + 1.7), 4); gran.yawT = Math.PI; gran.pose = 'wave'; gran.p.setFace('joy'); await g.shot(V(gp.x + 4.2, gp.y + 2, gp.z + 4.4), m, V(gp.x + 3.3, gp.y + 1.6, gp.z + 3.4), m, 2.4); await g.say('Gran', 'My girls! Oh, look at the state of you. Look at the state of you!', 'joy');
    await Promise.all([pl.to(V(gp.x + .3, gp.y, gp.z + .42), 3), juni.to(V(gp.x - .42, gp.y, gp.z + .48), 3)]);
    pl.p.setFace('tender'); juni.p.setFace('tender'); gran.p.setFace('cry');
    g.shot(V(gp.x + 1.65, gp.y + 1.57, gp.z + 2.45), m, V(gp.x + .92, gp.y + 1.36, gp.z + 2.18), m, 4, ease.io, 39, 34);
    await familyHug(g, gp);
    gran.p.setFace('joy');
    // Keep the last footfalls of the embrace in the reverse shot.
    pl.face(gran.pos); juni.face(gran.pos);
    const m2 = V(gp.x - .08, gp.y + .98, gp.z + .32);
    g.shot(V(gp.x + 2.80, gp.y + 1.61, gp.z - .18), m2,
      V(gp.x + 2.44, gp.y + 1.51, gp.z - .08), m2, 16, ease.io, 40, 37);
    juni.p.gaze = () => osk.J.head.getWorldPosition(V());
    await g.say('Juniper', 'Gran… you know Osk?', 'wow');
    juni.p.gaze = null;
    await g.say('Gran', 'Who do you think stitched his flower back together?', 'joy');
    await g.lines([['Tansy', 'Gran, your light went out!'], ['Gran', 'It didn’t go out. Something came down out of the clouds and drank it. As big as the hill, and as quiet as snow.', 'worry'], ['Juniper', 'The First Moth. So it’s true.', 'worry']]); await g.say('Gran', 'Now. You’re wet to the bone, the pair of you. SOUP first.', 'happy'); pl.pose = juni.pose = gran.pose = 'idle'; }, 'reunion');
  // By the stove, under the lit window ------------------------------------------------------------------------------------------------------
  const ry = Math.atan2(cf.x, cf.z), by = cot(2.3, 0, 2.92).y; { const p = cot(2.3, 0, 4.55); stove(g, p.x, p.y, p.z, ry); g.col(g.phys.cyl(p.x, p.y, p.z, .4, 1.2)); } { const p = cot(2.3, 0, 2.92); bench(g, p.x, by, p.z, ry, 2.3, [-.50, 0, .52]); g.col(g.phys.cyl(p.x, p.y, p.z, .5, .5)); } g.spark.pool(cot(2.3, .6, 4), 8, 4);
  const seated = (o = {}) => ({ flat: false, seat: SEAT + .03, ...o }), sit = (a, d) => { const p = cot(d, 0, 2.94); a.held = true; a.pose = 'sit'; a.st = seated(); a.pos.set(p.x, by + SEAT + .030, p.z); a.yaw = a.yawT = ry + Math.PI; a.p.root.rotation.y = a.yaw; a.goal = null; a.auto = null; }; g.cam.behind(yawTo(pl.pos, cot(2.3, 0, 3)), .16); sit(juni, 1.80); sit(gran, 2.30); const sp = cot(2.84, .9, 3.3); g.goal('Sit by the stove', '', sp, 'Gran says soup comes first'); await g.press_('Sit by the stove', sp, 2.4, { ry: 3 }); g.goal('');
  await g.scene_(async () => {
    sit(pl, 2.82); g.audio.play('beside'); g.audio.level(.75, 3); const B = [pl, juni, gran].map(a => bowl(g, a)), at = (r, h, f) => { const p = cot(2.3 + r, 0, 2.94 + f); p.y = by + h; return p; }, eye = a => a.p.J.head.getWorldPosition(V()); let ck = 1; const crack = g.each(dt => { if ((ck -= dt) < 0) { ck = .5 + Math.random() * 1.6; g.audio.s('pat', { v: .35, pan: .1 }); const q = at(0, .45, 1.35); for (let i = 0; i < 3; i++) g.fx.add(q, V((Math.random() - .5) * .5, .7 + Math.random() * .5, .2), .8, .018, [2.2, 1.2, .4, 1], .2, .6); } });
    pl.p.setFace('happy'); juni.p.setFace('calm'); gran.p.setFace('tender'); g.shot(at(3.2, 1.45, 4.6), at(.1, .72, 0), at(2.5, 1.15, 3.5), at(.1, .80, 0), 8, ease.io, 46, 40); await g.wait(3.4); await g.say('Tansy', 'It’s got the little DUMPLINGS in it!', 'joy'); await g.wait(.4);
    pl.p.gaze = juni.p.gaze = eye(gran);
    gran.p.gaze = eye(pl);
    g.shot(at(.92, 1.22, 2.13), at(.1, .95, 0), at(.58, 1.12, 1.76), at(.06, 1, 0), 12, ease.io, 43, 37);
    await g.say('Gran', 'My own gran used to say that in the beginning, only the First Moth had a light.', 'tender');
    await g.say('Gran', 'It lit every little moth in the sky. And off they all flew, and nobody thought to light it back.', 'low');
    await g.say('Tansy', 'Didn’t it SAY?', 'worry');
    gran.p.gaze = eye(juni);
    await g.wait(.5);
    await g.say('Gran', 'No, my love. They very often don’t.', 'tender');
    g.shot(at(2.15, 1.2, 3.5), at(.1, .84, 0), at(1.92, 1.15, 3.2), at(.1, .84, 0), 5, ease.io, 43, 41);
    B[0].sip(); g.later(1.1, () => g.audio.s('sip', { v: .5 })); pl.p.setFace('happy'); pl.p.gaze = at(.52, .55, .5); /* and she is busy with them, until she hears it */ juni.p.gaze = at(-.85, .3, 1.2); juni.p.setFace('low'); gran.p.gaze = eye(juni); await g.wait(1.6);
    // Gran has been looking at her for some time
    g.shot(at(-1.12, 1.08, 2.05), at(-.36, .97, 0), at(-.98, 1.05, 1.75), at(-.36, .97, 0), 11, ease.io, 38, 34); await g.wait(.9); await g.say('Gran', 'How long have you been carrying that around?', 'tender'); juni.p.gaze = null; juni.p.setFace('wow'); g.later(.7, () => { pl.p.gaze = eye(gran); pl.p.setFace('calm'); }); await g.wait(1.5); juni.p.setFace('low'); juni.p.gaze = at(-.9, .4, 1.1); await g.wait(1.1); pl.p.gaze = eye(juni); await g.say('Juniper', '…Since the winter.', 'low'); pl.p.setFace('worry'); await g.wait(.5);
    // Stay on the small gesture after “Since the winter”. Leave the
    // foreground bowls below the sleeve and both wrists in frame.
    const portrait = g.gfx.cam.aspect < .9;
    const handHeight = at(-.235, .655, .18);
    g.shot(at(-.48, .965, portrait ? 1.49 : 1.16), handHeight,
      at(-.44, .91, portrait ? 1.4 : 1.08), at(-.27, .665, .185),
      2.5, ease.io, portrait ? 43 : 34, portrait ? 42 : 33);
    B[2].lap('L');
    gran.st = seated({ lean: -.55 }); juni.st = seated({ lean: .30 });
    reassureJuniper(gran.p, juni.p);
    await g.wait(2.2);
    // She tells them the way she would tell them about the weather
    gran.p.gaze = at(.2, .5, 1.5); pl.p.gaze = eye(gran); pl.p.setFace('calm'); g.shot(at(.55, 1.12, 2.0), at(0, 1.02, 0), at(.30, 1.10, 1.45), at(0, 1.05, 0), 17, ease.io, 38, 32); await g.wait(1.0); await g.say('Gran', 'Mine went, once. A whole winter.', 'calm'); await g.wait(1.1); await g.say('Gran', 'I could hear the kettle singing, and I couldn’t think what it was FOR.', 'soft'); await g.wait(1.9); juni.p.gaze = eye(gran); pl.p.gaze = eye(gran); pl.p.setFace('worry'); g.shot(at(.95, .98, 1.75), at(.55, .84, 0), at(.85, .96, 1.6), at(.5, .84, 0), 9, ease.io, 40, 37); await g.say('Tansy', 'What did you DO?', 'worry'); gran.p.gaze = eye(pl); await g.wait(.5); await g.say('Gran', 'Nothing. Your grandad came in every evening and sat down.', 'tender'); await g.wait(1.2); await g.say('Tansy', 'Is that ALL?', 'wow'); await g.say('Gran', 'That was all. He wasn’t even QUIET. He whistled through his teeth.', 'happy'); pl.p.setFace('laugh'); await g.wait(1.4);
    keep(g, 'soup', [[pl.p.root, 'tansy'], [gran.p.root, 'gran', { k: .8 }], [juni.p.root, 'juniper']], { at: at(0, 0, 0), s: .95 }); juni.p.gaze = eye(gran); g.shot(at(-1.25, 1.12, 1.55), at(-.55, .98, 0), at(-1.1, 1.08, 1.35), at(-.6, .98, 0), 12, ease.io, 38, 34); await g.wait(1.0); await g.say('Juniper', 'And then it came back?', 'worry'); gran.p.gaze = eye(juni); await g.say('Gran', 'In bits.', 'tender'); await g.wait(.8); await g.say('Gran', 'One morning I was cross about the washing. And I thought, oh! THERE you are.', 'joy'); juni.p.setFace('soft'); g.audio.s('sigh', { v: .5 }); await g.wait(2.4);
    // All three of them look round at the window
    const lamp = at(0, 1.45, -.62); for (const a of [pl, juni, gran]) { a.p.gaze = lamp; a.p.setFace('tender'); } pl.yawT = pl.yaw - .6; g.shot(at(1.05, .86, 2.6), at(-.05, 1.22, -.4), at(.7, .95, 2.0), at(-.05, 1.32, -.5), 8, ease.io, 46, 38); g.cam.shot.fk = .84; await g.wait(1.4); await g.say('Gran', 'That’s what the lamp in the window is for. It was never about seeing in the dark.', 'tender'); await g.wait(3.2); g.spark.to(.82, 5); gran.p.letGo('R'); gran.st = seated(); juni.st = seated(); pl.yawT = pl.yaw = ry + Math.PI; for (const a of [pl, juni, gran]) a.p.gaze = null;
    // And then there is the work
    g.audio.play('home'); g.audio.level(1, 2); g.shot(at(2.5, 1.2, 3.6), at(.05, .84, 0), at(2.15, 1.15, 3.2), at(.05, .84, 0), 14, ease.io, 42, 39); gran.p.setFace('brave'); await g.say('Gran', 'There! Now, there are moths lost at sea tonight, and they need the big light to bring them in.', 'brave'); await g.say('Gran', 'It needs three things put right first: the Wind, the Rain and the Sky. And my knees won’t do those stairs twice in one night.', 'calm');
    const benchEdge = r => {
      const p = cot(r, 0, 3.025);
      p.y = by + SEAT - .012;
      return p;
    };
    B[0].set(benchEdge(3.19), 'L');
    await g.wait(.5);
    await g.say('Tansy', 'MINE will.', 'brave');
    B[1].set(benchEdge(1.42), 'R');
    await g.wait(1.2);
    g.off(crack); await g.fade(1, .5);
    for (const dish of B) dish.off();
  }, 'soup'); for (const a of [pl, juni, gran]) { a.held = false; a.pose = 'idle'; a.st = {}; a.p.gaze = null; } { const p = cot(3.4, 0, 5.4), q = cot(1.0, 0, 4.6), r2 = cot(1.9, 0, 3.6); pl.put(p.x, null, p.z, yawTo(p, b.steps[0])); juni.put(q.x, null, q.z, ry + Math.PI); gran.put(r2.x, null, r2.z, ry + Math.PI); } g.fade(0, .6);
  juni.auto = null; g.salt = saltGlass(g); const [w, r, s] = b.landings; g.cam.behind(yawTo(pl.pos, b.steps[0]), .2); const foot = b.steps[0]; g.goal('Climb the lighthouse', 'The stairs start by the door', foot.clone().add(V(0, 1.5, 0)), 'The moths need Gran’s light to get home'); await g.near(foot, 3.5, 4); g.ui.hint('Some steps have fallen. Jump the gaps, or hold {jump} to glide.', 6);
  await panel(g, 'wind', w, 'Set the Wind', 'Climb to the first landing', 'The wind turns the great lamp'); g.say('Tansy', 'Just like riding the winds on the pond!', 'happy'); await panel(g, 'rain', r, 'Set the Rain', 'Climb to the second landing', 'The rain washes the glass clear'); g.say('Tansy', 'Like filling up the lotus. Drip, drip, drip.', 'happy'); await panel(g, 'sky', s, 'Set the Sky', 'Climb to the third landing', 'The stars tell it where to point'); g.say('Tansy', 'And that’s the way over the clouds. I know this one!', 'joy');
  const top = V(x, y + 24.4, z); g.goal('Relight the beacon', 'Go up to the lamp room', top.clone().add(V(0, 2, 0)), 'Somebody’s lost, so put a light on'); await g.press_('Light the beacon', top, 4.2, { ry: 1.6, hand: top });
  const mo = []; await g.scene_(async () => { pl.put(x, null, z, 0); const pa = V(x + 3.4, 0, z + .3); pl.pos.set(pa.x, y + 24.42, pa.z); pl.yaw = pl.yawT = yawTo(pa, V(x, 0, z)); g.shot(V(x + 7, y + 27.4, z + 6), V(x + 1, y + 25.8, z), V(x + 9, y + 28, z + 8), V(x, y + 26, z), 3.4); await g.wait(1); g.audio.s('latch'); await g.wait(.5); b.setBeacon(1); g.audio.s('gong'); g.audio.s('big'); g.audio.play('dawn'); g.fx.burst(b.beaconPos, 80, [2.2, 1.7, .8], 9, .2); await g.wait(1.4); await g.shot(V(x + 40, y + 34, z + 34), b.beaconPos, V(x + 52, y + 30, z + 40), b.beaconPos, 3.6); await g.say('Gran', 'That’s it, my darling! Now sweep it round. Find them, and bring them in!', 'joy'); }, 'beacon');
  // Guide the moths: aim the beam
  const bp = b.beaconPos, sw = [[-1.2, 95, 4], [-.55, 130, 16], [.1, 110, 2], [.75, 140, 20], [1.4, 100, 8]].map(([a, d, h]) => { const m = new Moths(g.scene, 520); g.scope.o.push(m.m); m.u.amt.value = 1; m.u.rad.value = 11; m.u.sz.value = .42; m.u.op.value = .55; const p = V(bp.x + Math.sin(a) * d * -1, bp.y - 14 + h, bp.z - Math.cos(a) * d); m.u.c.value.copy(p); const gl = glowSprite('#ffd890', 46, .5); gl.position.copy(p); g.add(gl); return { m, p, a, d, gl, h: 0, st: 0, t: 0, ph: a * 9 }; }); let home = 0, idle = 0; const crown = new Moths(g.scene, 2200); g.scope.o.push(crown.m); crown.u.c.value.copy(bp).add(V(0, 1, 0)); crown.u.rad.value = 11; crown.u.sz.value = .3; pl.held = true; pl.pose = 'point'; pl.pos.set(x - 0 + 2.6, y + 24.42, z + 3.3); let ay = 0, ap = -.12; g.input.lx = g.input.ly = 0; g.cam.shot = { fn: (p, l) => { const [lx, ly] = g.cam.lk; ay -= lx + g.input.x * .018; ap = clamp(ap - ly + g.input.y * .010, -.5, .3); ay = clamp(ay, -2.1, 2.1); const d = V(-Math.sin(ay) * Math.cos(ap), Math.sin(ap), -Math.cos(ay) * Math.cos(ap)); b.beam.rotation.order = 'YXZ'; b.beam.rotation.set(ap, ay, 0); p.copy(bp).addScaledVector(d, -13).add(V(0, 11.4, 0)); l.copy(bp).addScaledVector(d, 60).add(V(0, 1.5, 0)); pl.yaw = ay; pl.p.root.visible = false; }, t: 0, dur: 0, ease: ease.lin, f0: 56, f1: 56 }; let seen = null; const next = () => { let b_ = null, bd = 9; for (const q of sw) if (!q.st) { const e = Math.abs(angDiff(ay, q.a)); if (e < bd) { bd = e; b_ = q; } } return b_; }; g.goal('Guide the moths home', 'Sweep the beam onto each cloud of moths', () => (seen ? null : next()?.p), 'They’ve been waiting for a light all night'); g.ui.hint('Look around to aim. Hold the light on them until they follow.', 9);
  const guide = g.each(dt => { const d = V(0, 0, -1).applyEuler(b.beam.rotation); let near = null; idle += dt; const nx = next(); for (const q of sw) { if (q.st === 0) {
      // They drift about on the wind. Leave them long enough and they come in towards the light by themselves
      const w = q === nx ? smooth(9, 22, idle) : 0; q.d = damp(q.d, lerp(q.d, 78, w), .25, dt); const A = q.a + Math.sin(g.t * .23 + q.ph) * .05 * (1 - q.h); q.a = q === nx && w > 0 ? q.a + angDiff(q.a, clamp(ay, -1.5, 1.5)) * (1 - Math.exp(-dt * .30 * w)) : q.a; q.y0 ??= q.p.y; q.y0 = damp(q.y0, Math.max(q.y0, bp.y - 9), .3 * w, dt); q.p.set(bp.x - Math.sin(A) * q.d, q.y0 + Math.sin(g.t * .41 + q.ph) * 1.6, bp.z - Math.cos(A) * q.d); q.m.u.c.value.copy(q.p); q.gl.position.copy(q.p); q.gl.material.opacity = (.34 + .10 * Math.sin(g.t * 2 + q.ph) + (q === nx ? .16 : 0)) + q.h * .3;
      const v = q.p.clone().sub(bp).normalize(), hit = v.dot(d) > .962; q.h = clamp(q.h + (hit ? dt * .62 : -dt * .4)); q.m.u.op.value = .5 + q.h * .9; if (hit) { near = q; idle = Math.min(idle, 8); } if (q.h >= 1) { q.st = 1; idle = 0; g.audio.s('good'); } } else if (q.st === 1) { q.t += dt / 3.6; const k = ease.io(clamp(q.t)); { const o0 = q.m.u.c.value.clone(); q.m.u.c.value.lerpVectors(q.p, bp, k); q.m.u.c.value.y += Math.sin(k * Math.PI) * 9; q.m.u.tail.value.lerp(o0.sub(q.m.u.c.value).multiplyScalar(.85 / Math.max(dt, .004)), Math.min(1, dt * 3)); q.gl.position.copy(q.m.u.c.value); const cd = q.gl.position.distanceTo(g.gfx.cam.position), nr = clamp((cd - 6) / 34); q.gl.material.opacity = .5 * (1 - k) * nr * nr; q.gl.scale.setScalar(lerp(46, 16, k)); q.m.u.op.value = lerp(1.4, .62, Math.min(1, k * 1.6)) * lerp(.5, 1, nr); } q.m.u.rad.value = lerp(11, 6, k); if (q.t >= 1) { q.st = 2; home++; q.m.u.op.value = 0; g.audio.s('collect', { n: home * 2 }); } } } seen = near; if (!g.cut) { g.ui.meter(near ? 'They see it' : null, near ? near.h : 0); g.ui.sub(`Moths home ${home} of 5`); } crown.u.amt.value = damp(crown.u.amt.value, home / 5, .9, dt); if (!g.cut) crown.u.op.value = lerp(1, .62, home / 5); });
  await g.until(() => home >= 5);
  // A direct jump to the balcony also passes this gate. Retire the beam
  // tracker so unseen swarms cannot play their reward sounds under the scene.
  g.off(guide);
  crown.u.amt.value = 1;
  g.ui.meter(null); for (const q of sw) q.gl.visible = q.m.m.visible = false;
  // And then the last one of all comes to the light -----------------------------------------------------------------------------------------
  const FM = g.theMoth(), d = V(.62, 0, -.785).normalize(), s2 = V(-d.z, 0, d.x), gy = y + 24.42, gal = (f, r) => V(x + d.x * f + s2.x * r, gy, z + d.z * f + s2.z * r); await g.scene_(async () => {
    g.audio.level(0, 1.6);
    pl.held = juni.held = true; pl.p.root.visible = true; juni.goal = null; juni.auto = null; g.cam.shot = null; pl.pose = juni.pose = 'idle'; const A = gal(3.75, .45), B = gal(3.75, -.62), yw = Math.atan2(-d.x, -d.z); b.beamAuto = true; b.beam2.visible = true; b.setBeacon(.5); crown.u.op.value = .30; /* two thousand small lights, seen from far off: each has to be faint or together they are only a white ball */ crown.u.rad.value = 14; crown.u.sz.value = .36; g.shot(V(x + 30, y + 40, z + 46), bp, V(x + 44, y + 32, z + 50), V(x, y + 20, z), 6); await g.wait(4.6); pl.pos.copy(A); juni.pos.copy(B); juni.p.root.visible = true; pl.yaw = pl.yawT = yw - .5; juni.yaw = juni.yawT = yw + .5; const T = gal(3.75, -.1).add(V(0, 1.0, 0)), out = (f, r, h) => T.clone().addScaledVector(d, f).addScaledVector(s2, r).add(V(0, h, 0)); b.setBeacon(.42); crown.u.op.value = .42; crown.u.rad.value = 13; crown.u.sz.value = .3; { const c1 = gal(2.75, 2.85).add(V(0, 1.42, 0)), c2 = gal(2.85, 2.6).add(V(0, 1.34, 0)), L = gal(3.7, -.12).add(V(0, .98, 0)); g.shot(c1, L, c2, L, 9, ease.io, 44, 40); }
    pl.p.setFace('joy'); await g.lines([['Juniper', 'You did it! Tansy, look at them! You brought every one of them home!', 'joy']]); await g.wait(.6); if (!g.skipping && !g.reviewSeeking) g.audio.s('wingWash', { v: .20, pan: .4 }); await g.wait(1.8); pl.p.setFace('wow'); pl.yawT = juni.yawT = yw; await g.lines([['Tansy', 'No. There’s one more.', 'worry']]); g.audio.play('hush'); g.audio.level(0, 1.5); g.sky.to('dread', 6);
    // Out of the sea dark, two pale lamps, side by side
    let st = 0, t = 0, eat = 0; const far = V(x + d.x * 190, y + 6, z + d.z * 190), hug = V(x + d.x * 8.6, y + 21.8, z + d.z * 8.6), S = { pose: 'glide', flap: .4, eyes: 1, glare: 2.4 }; FM.root.position.copy(far); FM.root.rotation.y = yw + Math.PI; FM.first = true;
    // Follow the animation clock, including slow frames, skips and replays.
    const sound = (name, options) => {
      if (!g.skipping && !g.reviewSeeking) g.audio.s(name, options);
    };
    const run = g.each(dt => {
      t += dt;
      // Held actors don't normally follow yawT. Turn from one another to the caller.
      pl.yaw = dampAng(pl.yaw, yw, 3, dt);
      juni.yaw = dampAng(juni.yaw, yw, 2.6, dt);
      const p = FM.root.position;
      if (st === 0) p.lerp(V(x + d.x * 74, y + 18, z + d.z * 74), 1 - Math.exp(-dt * .34));
      if (st === 1) p.lerp(hug, 1 - Math.exp(-dt * 1.5));
      if (st === 2) { /* up, and right over the top of them, towards the valley */ p.y += dt * 17 * smooth(0, .7, t); p.addScaledVector(d, -dt * 24 * smooth(.7, 2.0, t)); FM.root.rotation.y = dampAng(FM.root.rotation.y, yw + Math.PI, 1.6, dt); } FM.update(dt, S);
      if (st === 2 && FM.beat) {
        const distance = p.distanceTo(T);
        sound('wingWash', { v: .72 / (1 + distance / 20), pan: .3 });
      }
      g.dread = Math.max(st === 1 ? .55 : 0, FM.fear(g.gfx.cam.position) * .6) * smooth(0, 2, g.t - t00); g.rumble = st === 1 ? .5 : .3; if (eat) { eat += dt; crown.u.rad.value = lerp(11, 2.5, smooth(0, 2.6, eat)); crown.u.op.value = .8 * (1 - smooth(1.6, 3.0, eat)); FM.core = smooth(.6, 3, eat); const h = FM.root.position; crown.u.c.value.lerp(V(h.x, h.y + 1, h.z), 1 - Math.exp(-dt * 1.4)); if (eat < 3) for (let i = 0; i < 5; i++) thread(g, bp.clone().add(V((Math.random() - .5) * 3, (Math.random() - .5) * 2, (Math.random() - .5) * 3)), V(h.x, h.y + 2, h.z), .7 + Math.random() * .5, [2.2, 1.5, .5, 1], .3); } }), t00 = g.t;
    { const c0 = out(-.79, 1.23, .49); g.camFn((p, l, k, tt) => { p.copy(c0).addScaledVector(d, tt * .03); l.copy(FM.root.position).add(V(0, -4, 0)); }, 60, 50, 46); } sound('wingWash', { v: .19, pan: -.32 }); await g.wait(1.8); sound('mothBreath', { v: .48, pan: -.23 }); await g.wait(3.4); st = 1; S.pose = 'hug'; S.pitch = 1.22; S.neck = 1.35; S.glare = 1.3; S.k = 1.5; sound('gale', { v: .58, pan: -.25 }); sound('wingWash', { v: .90 }); const w0 = V(x, y + 20, z).addScaledVector(d, 16).addScaledVector(s2, 46).add(V(0, 9, 0)); g.shot(w0, V(x, y + 21, z), w0.clone().addScaledVector(s2, -7).add(V(0, -3, 0)), V(x, y + 21, z), 9, ease.io, 48, 42); pl.p.setFace('worry'); juni.p.setFace('worry'); await g.wait(5.1);
    // Leave the light burning through the call. Nothing has been taken yet.
    const P = pl.p, Q = juni.p, hd = () => FM.head.getWorldPosition(V());
    const tall = g.gfx.cam.aspect < .85;
    FM.look = T.clone();
    pl.pos.copy(gal(3.95, .1)); juni.pos.copy(gal(3.5, -.75));
    P.gaze = Q.gaze = hd;
    g.camFn((p, l, k) => {
      // The lantern cage ends at radius 2.74. Keep the view over the
      // gallery, between the last steel rib and the outside handrail.
      p.copy(out(lerp(-1.1, -.99, k), 1.78, .38));
      l.copy(hd()).lerp(T, tall ? .48 : .64);
    }, 4.4, tall ? 72 : 62, tall ? 68 : 60);
    // Let the whole five-note call play before the sisters recognise it.
    sound('mothBreath', { v: .82, pan: .09 }); await g.wait(1.25);
    sound('moth', { v: .50, slow: 1.1, pan: -.13 }); await g.wait(3.15);
    g.camFn((p, l, k) => {
      p.copy(out(lerp(-.83, -.72, k), 1.09, .36)); l.copy(hd());
    }, 3.6, 49, 44);
    await g.wait(3.6);
    const middle = out(0, -.075, .11);
    if (tall) g.shot(out(1.66, .34, .82), middle, out(1.54, .35, .73), middle, 7, ease.io, 72, 70);
    else g.shot(out(.82, .12, .24), middle, out(.78, .15, .22), middle, 7, ease.io, 64, 62);
    P.gaze = () => Q.J.head.getWorldPosition(V()); Q.gaze = null;
    // Save the raised hands for the attempted whistle.
    P.setFace('wow');
    await g.say('Tansy', 'Juniper. Who taught you our tune?');
    await g.say('Juniper', 'Nobody. It’s just what the wind plays on Gran’s chimes. It always has.', 'worry');
    P.gaze = Q.gaze = hd;
    await g.say('Tansy', 'It isn’t the wind.', 'worry');
    P.setFace('cry');
    await g.say('Tansy', 'It’s been calling. All this time. And nobody ever whistled back.');

    // The same intake of breath as the whistle inside the moth. This time
    // the hands come up, but the note never does. Hold the silence.
    // Stay inside the brass finials on the 4.85 m railing.
    const hands = () => g.shot(out(.72, .59, .075), out(.25, .2, -.04),
      out(.68, .55, .064), out(.25, .2, -.04), 2, ease.io, tall ? 66 : 57, tall ? 65 : 55);
    const both = () => g.shot(out(.84, tall ? 4.8 : 2.9, .57), out(1.1, .1, .06),
      out(.93, tall ? 4.65 : 2.77, .51), out(1.1, .1, .06), 3, ease.io, tall ? 54 : 43, tall ? 53 : 41);
    hands();
    await g.wait(.4);
    P.setFace('worry'); P.play('whistle', { any: true, d: 3.2 });
    for (const side of [-1, 1]) {
      const palm = V();
      P.reach(side < 0 ? 'L' : 'R', () => P.J.head.localToWorld(palm.set(side * .079, P.HY - .087, -.17)), {
        n: s2.clone().multiplyScalar(side).addScaledVector(d, .46), f: V(0, 1, 0).addScaledVector(d, .24),
        rate: side < 0 ? 4.5 : 5.1, back: 3.5, curl: .20
      });
    }
    await g.wait(.84);
    both();
    // Tip the head forward to listen. The feet and wrapped wings stay anchored.
    FM.look.copy(out(.25, .2, -.03));
    S.pitch = 1.05; S.tilt = -.15; S.brow = .22;
    await g.wait(1.35);
    hands();
    P.setFace('hurt'); Q.setFace('worry');
    await g.wait(.55);
    P.stop('whistle'); P.letGo('L'); await g.wait(.13); P.letGo('R');
    P.gaze = out(.85, .16, -.68); P.setFace('empty');
    await g.wait(.92);
    both(); await g.wait(1.4);
    // It waits for her, then turns away to the lantern.
    FM.look.copy(bp); S.tilt = .06; S.pitch = 1.35; S.eyes = .62; S.droop = .46;
    P.gaze = hd;
    await g.wait(1.35);
    g.shot(w0.clone().addScaledVector(s2, -7), V(x, y + 23, z), w0, V(x, y + 25, z), 4.5, ease.io, 44, 48);
    eat = .001; sound('lampDraw'); b.beamAuto = false; await g.wait(1.9);
    g.spark.to(.48, 4); b.setBeacon(0); b.beam2.visible = false; sound('lampOut'); await g.wait(1.6);
    P.gaze = Q.gaze = FM.look = null;
    st = 2; t = 0; S.pose = 'fly'; S.flap = .9; S.pitch = S.tilt = S.droop = 0; S.eyes = 1; S.k = 0;
    sound('wingWash', { v: 1.05, pan: .08 }); sound('gale', { v: .6, pan: .28 }); g.cam.shake = .26;
    // Stay outside on the same side of the tower as the wide shot above.
    // Crane with it as the wings clear the roof and turn inland.
    g.camFn((p, l, k) => {
      const u = ease.io(k);
      p.copy(w0).addScaledVector(d, -20 * u).addScaledVector(s2, (tall ? 26 : 12) * u);
      p.y += 34 * u;
      l.set(x, y + 25, z).lerp(FM.root.position, smooth(0, .78, k));
    }, 3, 48, 51);
    await g.wait(3); crown.u.op.value = 0; g.off(run); }, 'one-more');
  await withering(g, FM, gal, d, s2);
}
// Free roam -----------------------------------------------------------------------------
async function roam(g) {
  const { pl, juni, gran, osk, b } = g; g.roam = true; g.canFly = g.canCurl = true; pl.brolly = true; g.sky.set('sunrise'); g.audio.play('dawn'); pondKit(g); POND_WINDS.forEach(q => g.wind.add(q)); pl.put(3, null, 13, 2.4); g.cam.behind(.6, .18); const op = g.at(9, 19); g.putOsk(op.x, op.y, op.z, .6); show(juni).put(-1, null, 12, 0); show(gran).put(3.6, 12.6, 5.3, Math.PI); gran.pos.y = 12.6; juni.auto = dt => { if (pl.mode === 'foot' && pl.pos.distanceTo(juni.pos) < 40 && !g.jRide) juni.follow(pl.pos, dt, 3); }; g.wish.forEach((w, i) => w.visible = !g.save.wish.includes(i)); const home = [[-88, -60], [-150, -130], [-172, -124], [-36, -164], [-12, 6], [102, -248], [170, -340], [-70, -246], [40, -100]]; g.sprouts.forEach((s, i) => { s.root.visible = true; s.pos.copy(g.at(...home[i])); s.speed = 2.6; s.h0 = home[i]; }); g.ferry.root.visible = true; g.ferry.root.position.set(47, -DRAFT, -150); g.ferry.root.rotation.set(0, Math.PI, 0);
  // Morrow does laps of the lake and jumps when she feels like it. Come near and she swims over to see you
  const nw = g.newt, laps = () => { nw.auto = { pace: .42, leap: .10, at() { const T = pl.pos, near = pl.mode === 'foot' && !pl.arc && hyp(T.x - nw.x, T.z - nw.z) < 34 && T.y < 9; this.stop = near ? 4.6 : 0; this.leap = near ? 0 : .10; if (near) return T; const a = Math.atan2(nw.z + 150, nw.x - 20) + .55; return V(20 + Math.cos(a) * 29, 0, -150 + Math.sin(a) * 33); } }; }; nw.begin('swim', 3); laps(); let offT = 0, offP = null;
  g.use('Ride Morrow', () => { const d = fwd(nw.yaw), a = clamp((pl.pos.x - nw.x) * d.x + (pl.pos.z - nw.z) * d.z, -4, 3); return V(nw.x + d.x * a, pl.pos.y, nw.z + d.z * a); }, () => { nw.mount(true); if (juni.p.root.visible && juni.pos.distanceTo(pl.pos) < 16) { juni.goal = null; juni.hop = { a: juni.pos.clone(), t: -.7 }; nw.two = juni; } g.ui.hint('{move} to steer. ' + (g.input.mode === 'touch' ? 'Push the stick further' : 'Hold {run}') + ' to skip across the water, {jump} to leap. {act} hops off when she’s slow.', 9); }, 6.0, { ry: 9, if: () => pl.pos.y < 9 });
  g.use('Hop off', () => nw.focus, () => { nw.hopOff(); laps(); }, 99, { mode: 'newt', ry: 99, if: () => !nw.air && !pl.hopOn && Math.abs(nw.sp) < 4.5 });
  g.each(dt => { g.sprouts.forEach(s => { if (!s.target && Math.random() < dt * .4) s.target = V(s.h0[0] + Math.random() * 7 - 3.5, 0, s.h0[1] + Math.random() * 7 - 3.5); if (hyp(s.pos.x - pl.pos.x, s.pos.z - pl.pos.z) < 2 && !s.near) { s.near = true; g.audio.s('sprout'); s.speed = 4.5; s.target = V(s.pos.x * 2 - pl.pos.x, 0, s.pos.z * 2 - pl.pos.z); } else if (hyp(s.pos.x - pl.pos.x, s.pos.z - pl.pos.z) > 5) s.near = false; }); g.ui.tally(`<span>${MOTH}${g.save.wish.length}/24</span>${hyp(g.pl.target.x - 10, g.pl.target.z + 150) < 70 ? g.pond.html() : ''}`); }); new RayFlock(g); g.target = null; g.goal('Free roam', 'Find the wish-moths, or just fly', null, 'Back by breakfast');
  g.use('Ride Osk', () => g.oskSide(), () => { g.mount(false); g.ui.hint('{jump} twice to take off. {act} to land or climb down.', 7); }, 4.2, { ry: 5 }); g.use('Climb down', () => g.oskA.pos, () => g.dismount(), 9, { mode: 'osk', ry: 9, if: () => g.oskA.grounded }); const gap = () => g.oskA.pos.y - g.phys.floor(g.oskA.pos.x, g.oskA.pos.y + 1, g.oskA.pos.z, 1).y; g.use('Land', () => g.oskA.pos, () => { pl.mode = 'osk'; g.oskA.sp = pl.fly.speed * .8; g.oskA.grounded = false; pl.down = { t: 0, vy: Math.sin(pl.fly.pitch) * pl.fly.speed }; g.audio.s('whoosh'); }, 9, { mode: 'fly', ry: 9, if: () => gap() < 13 });
  g.use('Talk to Juniper', () => juni.pos, async () => { await g.say('Juniper', ['You’re looking at me like it’s a race. It is a race.', 'It’s one of the good days. Come on, let’s waste it.', 'When the moon’s up, look over the pond. We get a visitor.', 'If you ring his bell, he comes from anywhere. I’ve tested it. A lot.'][Math.random() * 3 | 0], 'happy'); juni.p.setFace('calm'); }, 1.8, { talk: true }); g.use('Talk to Gran', () => gran.pos, async () => { await g.say('Gran', ['Wish-moths like quiet places: rooftops, bridges, the top of my lighthouse. Look up.', 'Morrow’s been doing laps of the pond since dawn. She likes an audience.', 'Soup’s still on.'][Math.random() * 3 | 0], 'joy'); gran.p.setFace('calm'); }, 2.2, { talk: true });
  g.each(() => { if (g.input.h?.call && pl.mode === 'foot' && !pl.arc) { g.osk.bell.visible = false; g.bellR.start(pl.p); const f = fwd(g.cam.yaw + .9), p = g.indoor ? V(1.5, 0, 10.5) : V(pl.pos.x + f.x * 5, 0, pl.pos.z + f.z * 5); const y = g.phys.floor(p.x, pl.pos.y + 3, p.z, 1).y; if (g.oskA.pos.distanceTo(pl.pos) > 60) g.putOsk(pl.pos.x + f.x * 30, heightAt(pl.pos.x + f.x * 30, pl.pos.z + f.z * 30), pl.pos.z + f.z * 30, 0); if (Math.abs(y - g.oskA.pos.y) > 6) { g.putOsk(p.x, y, p.z, g.cam.yaw); g.fx.burst(V(p.x, y + 2, p.z), 40, [.9, .9, .3], 6, .14); } else g.oskTo(p, 12); } }); g.onWish = () => { if (g.save.wish.length === 24) g.say('Juniper', 'All twenty-four! Gran says that’s never been done. She says you get two breakfasts.', 'joy'); }; g.unstick = () => pl.mode === 'newt' || pl.mode !== 'fly' && g.trail.some(q => q.osk === (pl.mode === 'osk')) ? false : g.blink(() => { pl.setMode('foot'); pl.put(3, null, 13, 0); g.putOsk(op.x, op.y, op.z, .6); });
  // And some nights, very late, when the wind is off the sea, somebody else comes back too
  { let FM = null, a = 0, k = 0, hum = 6, mo = null; g.each(dt => { const on = g.sky.name === 'moonlit' && g.save.done; if (!on && !FM) return; if (!FM) { FM = g.theMoth(); FM.lit(1); FM.scare = 0; FM.smoke.visible = false; k = 0; a = Math.atan2(g.pl.pos.z + 170, g.pl.pos.x - 20) - .9; if (!mo) { mo = new Moths(g.scene, 260); mo.u.op.value = .9; mo.u.rad.value = 17; mo.u.sz.value = .3; g.scope.o.push(mo.m); } g.later(5, () => g.ui.hint('Somebody has come back to visit. Look up.', 7)); }
    k = damp(k, on ? 1 : 0, .5, dt); a += dt * .075; const M = FM.root, r = 104; M.position.set(20 + Math.cos(a) * r, 54 + Math.sin(a * 2.3) * 5 + (1 - k) * 130, -170 + Math.sin(a) * r); M.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a)); FM.update(dt, { pose: Math.sin(a * 5) > -.1 ? 'fly' : 'glide', flap: .3, rate: .8, bank: -.18 }); mo.u.c.value.copy(M.position); mo.u.amt.value = k; mo.u.tail.value.copy(FM.v).multiplyScalar(-.9); if ((hum -= dt) < 0 && on) { hum = 34; g.audio.s('tune', { n: 3, v: .28 }); } if (!on && k < .02) { M.visible = false; mo.u.amt.value = 0; FM = null; } }); }
  // Straight on from the end of the story: still up there, the two of them, and now it's yours to steer
  const from = g.from; g.from = null; if (from) { const o = g.oskA; g.stg.apply(ALLOFIT); g.sky.set('glory'); g.audio.play('soar', 'W'); g.jRide = true; juni.held = true; juni.pose = 'ride'; juni.goal = null; juni.p.setFace('joy'); g.putOsk(from.p.x, from.p.y, from.p.z, from.yaw); g.mount(true); o.pos.copy(from.p); o.yaw = from.yaw; pl.fly.speed = from.v; pl.fly.pitch = pl.fly.bank = 0; g.cam.behind(from.yaw, .2); g.cam.snap = true; pl.p.setFace('joy'); }
  await g.fade(0, from ? .7 : 1.2); g.ui.hud(true); g.ui.hint(from ? '{move} to steer. {act} to land when you’re low. The whole valley is yours.' : '{call} calls Osk. Change the sky from the menu.', 8); await new Promise(() => {});
}
// Title backdrop: the hillside at night with everyone watching the light -----------------
export function titleScene(g) {
  const { pl, juni, osk, ferry } = g; g.stg.set(3); g.sky.set('moonlit'); g.audio.play('title'); g.ui.hud(false); g.cut = true; const [ex, ez] = PLACES.ember, y = p => heightAt(p[0], p[1]); /* Osk lies in the grass, and the two of them sit against his side and watch the moths. The words have the other half of the picture to themselves */
  const A = [ex + 1.72, ez - 5.05], B = [ex + 2.26, ez - 5.62], o = [ex + 1.2, ez - 7.5]; g.putOsk(o[0], y(o), o[1], Math.PI - .55, 'rest'); osk.wake = osk.wk = 1; osk.mood = 'happy'; pl.put(A[0], y(A), A[1], -2.75); show(juni).put(B[0], y(B), B[1], -2.55); for (const [a, l] of [[pl, .30], [juni, -.16]]) { a.yawT = a.yaw; a.held = true; a.pose = 'sit'; a.st = { flat: true, lean: l }; } pl.p.setFace('wow'); juni.p.setFace('happy'); { const up = V(ex - 1.5, y(A) + 3.2, ez - 1.5); let nt = 3; pl.p.gaze = juni.p.gaze = up; g.each(dt => { const t = g.t * .33; up.set(ex - .6 + Math.sin(t) * 2.4, y(A) + 2.5 + Math.sin(t * 1.7) * .6, ez - 1.2 + Math.cos(t * .8) * 1.1); if ((nt -= dt) < 0) { nt = 7 + Math.random() * 5; const q = Math.random(); pl.p.setFace(q < .4 ? 'joy' : q < .7 ? 'happy' : 'wow'); juni.p.setFace(q < .5 ? 'tender' : 'happy'); juni.p.gaze = Math.random() < .35 ? pl.p.J.head.getWorldPosition(V()) : up; } }); }
  ferry.root.visible = true; const f = [ex + 9.5, ez - 13]; ferry.root.position.set(f[0], y(f) - .3, f[1]); ferry.root.rotation.set(0, Math.PI + .6, 0); g.ferrySt = { speed: 0 }; g.b.setBeacon(1); const mo = new Moths(g.scene, 160); mo.u.amt.value = 1; mo.u.c.value.set(ex + .5, y(A) + 4, ez - 8); mo.u.rad.value = 11; mo.u.sz.value = .16; g.scope.o.push(mo.m); g.fade(0, 1.5); g.sprouts.slice(0, 3).forEach((s, i) => { s.root.visible = true; const p = [ex + .2 + i * .8, ez - 5.2 - i * .2]; s.pos.set(p[0], y(p), p[1]); s.root.rotation.y = -.5; }); g.camFn((p, l, e, t) => { const s = Math.sin(t * .12) * .55, a = g.gfx.cam.aspect, w = smooth(.75, 1.5, a); /* beside the words on a wide screen, above them on a tall one */ p.set(ex + lerp(3.4, 2.9, w) + s, y(A) + lerp(1.35, 1.5, w), ez + lerp(2.6, 2.5, w)); l.set(ex + lerp(1.35, -3.75, w) + s * .6, y(A) + lerp(-.25, 1.2, w), ez - 6.5); }, 1e9, 50); g.cam.shot.low = 1;
}
export const chapters = [newHome, guardian, rain, clouds, rescue, light, firstMoth, roam];
