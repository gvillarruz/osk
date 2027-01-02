// From the console of a freshly opened /?scene=all page, run
// await (await import('./tests/review.js')).testReview()
// The viewer runs the chapter scripts with no GPU render between jumps.
import { REVIEW_SCENES as scenes } from '../src/reviewCatalog.js';
import { V } from '../src/util.js';
import { grassAt, heightAt } from '../src/terrain.js';
import { U } from '../src/gfx.js';
import { RINGS } from '../src/bellring.js';
import { ferryClearance, morrowTip } from '../src/ferryContact.js';
import { ShotScenery } from '../src/shot.js';

function checkTracking() {
  const view = new ShotScenery(), camera = V(), look = V();
  const shot = { segment: 0 };
  for (let i = 0; i < 300; i++) {
    const x = i * .4;
    camera.set(x, 12, 0);
    look.set(x, 10, -9);
    const last = view.anchor.clone();
    view.update(shot, true, camera, look, 1 / 60);
    if (i && (view.cut || view.anchor.distanceTo(last) > 1.25)) throw Error('Tracking jumped.');
    if (x < 10 && view.travel) throw Error('Short shot changed detail.');
    if (x > 24 && (view.travel !== 1 || camera.distanceTo(view.anchor) > 10)) throw Error('Detail left behind.');
  }
  shot.segment++;
  view.update(shot, true, camera, look, .05);
  if (!view.cut || view.travel) throw Error('Missed internal montage cut.');
  view.update(null, false, camera, look, .05);
  if (!view.cut || view.active) throw Error('Cinematic detail persisted into gameplay.');
}

function checkMemories(g, present) {
  const art = g.scene.children.filter(o => o.name.startsWith('memory-'));
  const expected = present ? ['memory-flower', 'memory-osk', 'memory-sit'] : [];
  if (art.length !== expected.length || art.some((o, i) => o.name !== expected[i])) {
    throw Error('Unexpected memories in the hollow: ' + art.map(o => o.name).join(', '));
  }
  for (const o of art) {
    if (!o.isPoints || !o.visible || o.material.uniforms.uK.value !== 1 || !o.material.uniforms.tM.value) {
      throw Error('Unfinished or static memory ' + o.name);
    }
  }
}

async function checkApproach(g) {
  const { flora, sky, cam } = g;
  const start = flora.at.clone(), shadow = sky.sun.target.position.clone();
  const shot = cam.shot, from = g.gfx.cam.position.clone();
  for (let i = 0; i < 145 && cam.shot === shot; i++) {
    if (!flora.at.equals(start) || !sky.sun.target.position.equals(shadow) || !U.uFloraLock.value.w) {
      throw Error('Mill house detail or shadows changed during the approach.');
    }
    g.step(.05);
    await Promise.resolve();
  }
  if (shot === cam.shot || from.distanceTo(g.gfx.cam.position) < 20) throw Error('No mill house push-in.');
  g.step(.05);
  await Promise.resolve();
  if (!flora.locked || !U.uFloraLock.value.w || flora.at.equals(start)) throw Error('Next shot kept the previous view.');
}

async function checkFlower(g) {
  const fl = g.scope.o.find(o => o.name === 'daisy');
  const P = g.pl.p, J = g.juni.p, cam = g.gfx.cam;
  const held = (person, side, local) => person.digits.poses[side].amount > .9 &&
    person.palm(side).distanceTo(fl.localToWorld(local)) < .02;
  let together = 0, received = false;
  for (let i = 0; i < 70; i++) {
    g.step(.05);
    await Promise.resolve();
    if (!fl?.visible || fl.parent !== g.scene) throw Error('Daisy missing during handoff.');
    cam.updateMatrixWorld();
    const visible = p => {
      const { x, y, z } = p.project(cam);
      return Math.abs(x) < .92 && Math.abs(y) < .8 && Math.abs(z) < 1;
    };
    if (!visible(fl.localToWorld(V(0, .31, .01)))) throw Error('Daisy out of shot.');
    if (P.palm('R').distanceTo(J.palm('L')) < .075) throw Error('Hands overlap during the offer.');
    const giving = held(P, 'R', V(.007, .070, 0));
    const taking = held(J, 'L', V(.012, .165, 0));
    if (giving && taking && visible(P.palm('R')) && visible(J.palm('L'))) together++;
    if (together && !P.hands.R && taking) received = true;
  }
  if (together < 4 || !received) throw Error('Missing shared grip or release in flower handoff.');
}

async function checkApplause(g) {
  const J = g.juni.p;
  const left = V(), right = V();
  let claps = 0, closed = false;
  // Let Tansy finish her dance, then sample Juniper's response at 30 Hz.
  for (let i = 0; i < 232; i++) {
    g.step(1 / 30);
    await Promise.resolve();
    if (i < 160) continue;
    const l = J.palm('L'), r = J.palm('R'), gap = l.distanceTo(r);
    if (l.x <= r.x || gap < .045) throw Error('Juniper crossed her hands during applause.');
    if (i > 160 && Math.max(l.distanceTo(left), r.distanceTo(right)) > .034) {
      throw Error('Juniper’s hands jumped during applause.');
    }
    if (gap < .068 && !closed) { closed = true; claps++; }
    if (gap > .12) closed = false;
    left.copy(l); right.copy(r);
  }
  if (claps !== 2) throw Error('Expected two seated claps. Saw ' + claps);
}

async function checkLotusLeap(g, tick) {
  const sisters = [g.pl, g.juni];
  const start = g.pl.pos.y;
  let low = start, flying = 0, riding = 0;
  for (let i = 0; i < 126; i++) {
    await tick();
    low = Math.min(low, g.pl.pos.y);
    if (sisters.every(a => a.p.pose === 'jump' && Math.abs(a.p.cur.lL - a.p.cur.lR) > .32)) flying++;
    if (g.jRide && sisters.every(a => a.p.pose === 'ride' && a.rider?.weight > .99)) riding++;
    for (const actor of sisters) {
      const d = actor.p.limbs.clipDepth();
      if (Math.max(d['hand in body'], d['hand in leg'], d['arm in body']) > .006) {
        throw Error(actor.p.who + ' clipped during the lotus leap');
      }
    }
  }
  if (start - low < .08 || g.pl.pos.y - low < 40 || flying < 20 || riding < 10) {
    throw Error('Expected the lotus to compress, both sisters to spring up, then settle on Osk.');
  }
}

export async function testReview({ full = false } = {}) {
  const g = window.__game;
  if (!g?.start || g.ch !== -1 || document.body.dataset.review !== 'list') {
    throw Error('Open /?scene=all from the title screen before running these checks.');
  }
  if (new Set(scenes.map(s => s.id)).size !== scenes.length) throw Error('Duplicate scene ID');
  checkTracking();
  const before = JSON.stringify(g.save), original = g.manual, report = [];
  const tutorials = [...g.said], tip = V(), nose = V();
  g.manual = true;
  try {
    document.querySelector('#reviewList button[data-scene]').click();
    const viewer = g.review;
    // Interrupt a jump before the next paint. Only the most recent choice
    // should set up its chapter, with no unfinished pose from the prior one.
    const first = viewer.select(scenes.length - 1);
    for (const a of [g.pl, g.juni]) a.p.barefoot(true);
    g.juni.p.root.rotation.set(.4, 0, .3, 'YXZ');
    g.pl.yawT = -2.75;
    g.rumble = 1;
    g.sky.seaOp = U.uFlash.value = 1;
    g.sky.bolt.visible = true;
    U.uSR.value.x = 15;
    const cast = [g.pl.p, g.juni.p, g.gran.p];
    U.uPush.value.set(178, -352, 17, 1);
    for (const p of cast) p.restoredWind = 1;
    await Promise.all([first, viewer.select(0)]);
    if (cast.some(p => p.restoredWind) || U.uPush.value.w) throw Error('Gust carried over between chapters.');
    if (g.sky.bolt.visible || U.uFlash.value || g.sky.seaOp || U.uSR.value.x) {
      throw Error('Previous weather or reflection leaked into the next chapter.');
    }
    if (g.pl.p.bf || g.juni.p.bf) throw Error('Doorstep costume carried over on a jump.');
    const rotation = g.juni.p.root.rotation;
    if (viewer.index !== 0 || rotation.x || rotation.z || g.rumble || g.pl.yawT === -2.75) {
      throw Error('Jump left stale character or scene state.');
    }
    const cues = {
      'last-summer': null, 'this-summer': 'field', 'big-spider': 'creep',
      fluff: 'home', note: 'home', flower: 'home', islands: 'sky',
      storm: null, bell: null, tuesday: null, quilt: null, stay: null
    };
    for (const [i, scene] of scenes.entries()) {
      const oldGate = g.audio.m.gate;
      await viewer.select(i);
      if (oldGate && oldGate === g.audio.m.gate) throw Error('Music continued through jump to ' + scene.id);
      if (scene.id in cues && g.audio.song !== cues[scene.id]) throw Error('Wrong music at ' + scene.id);
      if (scene.id === 'islands' && !g.audio.lv) throw Error('Music muted by skipped cloud break');
      if (scene.id === 'flower' && g.audio.section !== 'B') throw Error('Replayed the house intro at the flower');
      if (g.audio.section && !g.audio.m.S?.form.some(part => part[0] === g.audio.section)) {
        throw Error('Unknown score section at ' + scene.id);
      }
      if (viewer.loading || viewer.error || g.reviewSeeking || g.ch !== scene.chapter) {
        throw Error('Failed to reach ' + scene.id);
      }
      const lookout = g.scene.getObjectByName('windmill-outlook');
      if (scene.id === 'quarrel') {
        if (!lookout || g.osk.root.visible) throw Error('Unclear windmill view');
        if (lookout.getObjectByName('gran-beam').material.uniforms.op.value !== 1) throw Error('Beacon failed to reset');
      } else if (lookout || (scene.id === 'lantern-reach' && !g.osk.root.visible)) {
        throw Error('Windmill staging persisted into ' + scene.id);
      }
      if (scene.id === 'letting-go') checkMemories(g, true);
      if (scene.id === 'wings') checkMemories(g, false);
      const outdoors = ['sprouts', 'oak-race', 'race-finish'].includes(scene.id);
      const finish = scene.id === 'race-finish';
      const doorstep = ['tuesday', 'quilt', 'stay'].includes(scene.id);
      const lamp = doorstep && g.scene.getObjectByName('tuesday-lamp');
      if (doorstep && !lamp) throw Error('Missing lamp at the door');
      const floor = lamp && g.phys.floor(1.2, 13.4, 3.4).y;
      let placed = false, sprouts = 0, watching = 0, waving = 0;
      let sweptPines = false, secondGust = false;
      let elapsed = 0, balcony = 0, ebbStart, drop = 0, braced = false, lookedUp = false;
      let sunset = 0, rayLine = 0;
      let pondTime = 0;
      const rayLines = ['Juni… they’re singing to Osk!', 'Listen. He’s singing back.',
        'How do they all know when to turn?', 'I don’t think they do.', 'I think they just stay close.'];
      let fixed = null, last = null, walked = 0, rings = 0, settled = 0;
      const tick = async () => {
        if (g.ui.full && g.ui.ts > .5) g.input.hit.act = true;
        g.step(.05);
        elapsed += .05;
        if (scene.id === 'breakfast') {
          if (g.pl.whirl || Math.abs(g.osk.root.rotation.z) > .01) throw Error('Osk rolled without player input');
          if (g.moth?.root.visible) throw Error('Moth followed the last flight');
          if (g.cam.shot?.segment === 6) {
            const drift = g.scene.getObjectByName('lotus-drift');
            if (!drift?.visible) throw Error('Missing lotus bed');
            const petals = drift.children[1], sweep = petals.material.userData.def.uniforms.uSweep.value;
            if (!(petals.count >= 90 && Number.isFinite(sweep))) throw Error('Incomplete lotus wave');
            // Check the camera during the flyover, excluding the subtitle area.
            const camera = g.gfx.cam;
            camera.updateMatrixWorld();
            let count = 0;
            for (let j = 0; j < petals.count; j++) {
              tip.fromArray(petals.instanceMatrix.array, 16 * j + 12).project(camera);
              if (Math.abs(tip.x) < .94 && tip.y > -.62 && tip.y < .94 && Math.abs(tip.z) < 1) count++;
            }
            if (count >= 9) pondTime += .05;
          }
        }
        if (scene.id === 'farewell') {
          if (g.slo != null) throw Error('Slow motion persisted into the farewell');
          const net = g.pl.p.limbs.net, arm = net.ex.R;
          if (elapsed > 12 && arm.K.y > arm.a.y + .18) {
            waving++;
            for (let j = (net.NT - 1) * net.NA * 3 + 1; j < net.P.length; j += 3) {
              if (net.P[j] > arm.K.y - .07) throw Error('Tansy raised the hem with her waving hand');
            }
          }
        }
        if (doorstep && elapsed < .4) {
          const { rain, rainlow } = g.audio.wantAmb;
          const sheltered = scene.id === 'quilt', wet = g.sky.cur.rain;
          if (!(wet > 0 && Math.abs(rain / wet - (sheltered ? .05 : .12)) < .001 &&
              Math.abs(rainlow / wet - (sheltered ? .088 : .16)) < .001)) {
            throw Error('Incorrect rain mix in ' + scene.id);
          }
        }
        if (scene.id === 'front-step' && elapsed <= .9 && g.juni.p.ik > .01) {
          throw Error('Juniper kept a standing foot target after the cut to the step.');
        }
        if (scene.id === 'withering' && g.ferry.root.visible) {
          const y = g.ferry.root.position.y;
          ebbStart ??= y;
          drop = Math.max(drop, ebbStart - y);
          if (g.ferrySt.nod < -.1) braced = true;
          if (braced && g.ferrySt.nod > .5) lookedUp = true;
        }
        if (scene.id === 'rays' && rayLine < rayLines.length && g.ui.full === rayLines[rayLine]) rayLine++;
        if (scene.id === 'rays' && g.sky.name === 'afterglow' && g.cam.shot?.holdForMenu) {
          const camera = g.gfx.cam;
          if (g.oskA.pos.y < 163 || !g.osk.root.visible || !document.getElementById('credits').hidden)
            throw Error('Final flight must stay above the clouds before the menu');
          if (camera.getWorldDirection(tip).dot(U.uSunDir.value) > .94 && camera.position.distanceTo(g.oskA.pos) > 45) sunset += .05;
        }
        if (scene.id === 'withering' && g.blight.age >= 400) {
          balcony ||= elapsed;
          if (g.spark.ash < .999) throw Error('Colour remained on the balcony cut.');
          if (g.meadow.sets.some(m => m.visible && (m.userData.zone || m.userData.wild))) {
            throw Error('Still drawing dead flowers.');
          }
          if (elapsed - balcony > 4.2 && g.moth.root.visible) throw Error('Offscreen moth still running.');
        }
        if (!Number.isFinite(g.contacts.after)) throw Error(scene.id + ' invalid arm contact');
        if (scene.id === 'wind') {
          const front = U.uPush.value;
          if (front.z >= 17 && front.z <= 20 && front.w > 1 && cast.every(p => p.restoredWind > .6)) {
            sweptPines = true;
          }
          if (sweptPines && front.z > 68 && g.pl.p.restoredWind > .72) secondGust = true;
        }
        if (scene.id === 'osk-returns' && g.bellR.b.visible) rings = g.bellR.n;
        if (lamp) {
          const bottom = lamp.localToWorld(V(0, -.1275, 0)).y - floor;
          if (!(bottom >= -.001)) throw Error('Lamp entered the floor');
          if (lamp.parent === g.scene) {
            placed = true;
            if (bottom > .001 || lamp.position.distanceTo(g.juni.pos) > .8)
              throw Error('Lamp did not settle beside Juniper');
          } else if (scene.id !== 'tuesday' || placed || lamp.parent !== g.pl.p.J.handR) {
            throw Error('Lamp detached or returned to the hand');
          }
        }
        if (scene.id === 'daybreak' && sprouts < 3) {
          const up = g.scope.o.filter(o => o.name === 'dawn-sprout' && o.visible).length;
          if (up > sprouts + 1 || (up < 3 && g.blight.life > 2.1)) throw Error('Sprouts must emerge one by one before the meadow');
          sprouts = up;
        }
        if (scene.id === 'all-aboard' && g.osk.root.visible && !g.oskScript && g.osk.pose === 'sit') {
          const q = g.oskA.pos;
          const local = g.b.landG.worldToLocal(g.osk.nose.getWorldPosition(nose));
          if (!(grassAt(q.x, q.z) > .3 && Math.abs(heightAt(q.x, q.z) - q.y) < .025)) {
            throw Error('Osk lost contact with the grass beside the ferry.');
          }
          if (local.x > -1 && Math.abs(local.z) < 2.1) throw Error('Osk reached through the dock.');
          watching++;
        }
        const gap = ferryClearance(g);
        if (!(gap >= -.002)) throw Error(scene.id + ' Osk crossed the ferry by ' + (-gap).toFixed(3) + ' m');
        // Even a non-penetrating pose can look like their noses touch.
        // Allow for Osk's 22 cm nose, plus at least 20 cm of daylight.
        if (Number.isFinite(gap) && morrowTip(g.ferry, tip).distanceTo(g.osk.nose.getWorldPosition(nose)) < .42) {
          throw Error(scene.id + ' lost the space between Osk and Morrow');
        }
        if (scene.chapter === 4 && scene.id !== 'osk-returns' &&
            (g.bellR.b.visible || g.bellR.far.visible || g.bellR.t < 3.2)) {
          throw Error(scene.id + ' started a bell call from an earlier scene');
        }
        if (outdoors && (g.juni.held || g.juni.pose === 'sit')) {
          throw Error(scene.id + ' kept Juniper seated on the front step');
        }
        if (finish) {
          const distance = last ? last.distanceTo(g.juni.pos) : 0;
          if (distance > .20) throw Error('Juniper jumped on the way to the gate');
          walked += distance;
          (last ||= V()).copy(g.juni.pos);
        }
        // Playing on from the scene before, her arm takes a tenth of a
        // second to arrive.
        if (scene.id === 'first-touch' && ++settled > 3 && g.cut && !viewer.ended) {
          // Measure in the animated nose's frame so a stale world target
          // can't pass while his breathing pulls him away from either palm.
          for (const side of ['R', 'L']) {
            const p = g.osk.nose.worldToLocal(g.pl.p.palm(side));
            const pad = V(side === 'R' ? -.10334 : .10334, .08366, -.1125);
            if (!(p.distanceTo(pad) < .003)) throw Error('Lost ' + side + ' palm contact with Osk.');
          }
        }
        if (scene.id === 'crossing' && (g.hl.visible || g.spot.visible)) {
          throw Error('Boarding lantern reappeared on the crossing.');
        }
        if (scene.id === 'sisters' && Math.abs(g.pl.p.lnW) > .5 && g.pl.p.pose === 'sit') {
          if (g.pl.p.hw.R < .90 || g.juni.p.hw.L < .90 || g.contacts.after > .006) {
            throw Error('Hands left the knees or crossed a sleeve during the lean.');
          }
        }
        const view = g.cam.scenery;
        if (view.active !== g.flora.locked || view.active !== !!U.uFloraLock.value.w) {
          throw Error(scene.id + ' scenery lock mismatch');
        }
        if (view.cut || !view.active || view.travel) fixed = null;
        if (view.active && !view.travel) {
          fixed ||= g.flora.at.clone();
          if (!fixed.equals(g.flora.at)) throw Error(scene.id + ' moved a stationary detail boundary');
        }
        await Promise.resolve();
        for (const v of [g.gfx.cam.position, g.pl.pos, g.juni.pos, g.gran.pos, g.sky.sun.target.position, g.flora.at]) {
          if (!Number.isFinite(v.lengthSq())) throw Error(scene.id + ' invalid position');
        }
      };
      if (scene.id === 'lotus-leap') await checkLotusLeap(g, tick);
      else for (let step = 0; step < 10 && !viewer.ended; step++) await tick();
      if (finish) {
        // Check the full walk even when the viewer test stops before the gale.
        for (let step = 0; step < 190 && !viewer.ended; step++) await tick();
        if (walked < 7) throw Error('Juniper never caught up with Tansy');
      }
      if (scene.id === 'mill-house') await checkApproach(g);
      if (scene.id === 'flower') await checkFlower(g);
      if (scene.id === 'twirl') await checkApplause(g);
      if (full || ['front-step', 'quarrel', 'storm', 'stay', 'first-touch', 'rain-dance', 'lantern-reach',
        'osk-returns', 'listening', 'morrow', 'all-aboard', 'thanks', 'rescue', 'cliff',
        'sisters', 'crossing', 'soup', 'wind', 'withering', 'grey-valley', 'last-daisy',
        'farewell', 'daybreak', 'breakfast', 'rays'].includes(scene.id)) {
        fixed = null;
        for (let step = 0; step < 6000 && !viewer.ended && !viewer.error; step++) await tick();
        if (!viewer.ended) throw Error(scene.id + ' did not finish');
        if (scene.id === 'breakfast' && pondTime < 2) throw Error('Lotuses out of frame during the pass');
        if (scene.id === 'rays') {
          if (rayLine !== rayLines.length) throw Error('Missed the call or the turn exchange');
          if (sunset < 4 || !g.cam.shot?.holdForMenu || !g.cut) throw Error('Lost the final shot before the menu');
        }
        if (scene.id === 'withering' && (!lookedUp || drop < 1.1 || g.ferry.root.visible)) {
          throw Error('Morrow missed the receding lake');
        }
        if (scene.id === 'withering' && !(balcony > 35 && balcony < 37)) {
          throw Error('Withering sequence timing changed at ' + balcony);
        }
        if (scene.id === 'all-aboard' && watching < 70) throw Error('Missed Osk watching the ferry from the bank.');
        if (scene.id === 'wind' && (!secondGust || U.uPush.value.w || cast.some(p => p.restoredWind))) {
          throw Error('Wind failed to reach the trees, catch Tansy or settle at the end.');
        }
        if (lookout && (lookout.parent || !g.osk.root.visible)) throw Error('Missed the remount after the quarrel');
        if (lamp && !placed) throw Error('Tansy kept the lamp');
        if (scene.id === 'farewell' && waving < 40) throw Error('Missing farewell wave');
        if (scene.id === 'daybreak' && sprouts !== 3) throw Error('Missing sprouts at sunrise');
        if (scene.id === 'day') checkMemories(g, true);
        if (scene.id === 'letting-go') checkMemories(g, false);
      }
      if (scene.id === 'osk-returns' && rings !== RINGS.length) throw Error('Missed Osk’s bell call.');
      if (viewer.error || g.bad?.size) throw Error(scene.id + ' ' + [...(g.bad || [])].join(', '));
      report.push(scene.id);
    }
  } finally {
    g.review?.exit();
    g.manual = original;
  }
  if (before !== JSON.stringify(g.save) || g.review || g.reviewSeeking || g.ch !== -1) {
    throw Error('Review left stale state after exiting.');
  }
  if (JSON.stringify([...g.said]) !== JSON.stringify(tutorials)) throw Error('Review consumed a story tutorial.');
  return report;
}
