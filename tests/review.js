// From the console of a freshly opened /?scene=all page, run
// await (await import('./tests/review.js')).testReview()
// The viewer runs the chapter scripts with no GPU render between jumps.
import { REVIEW_SCENES as scenes } from '../src/reviewCatalog.js';
import { V } from '../src/util.js';
import { U } from '../src/gfx.js';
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

export async function testReview({ full = false } = {}) {
  const g = window.__game;
  if (!g?.start || g.ch !== -1 || document.body.dataset.review !== 'list') {
    throw Error('Open /?scene=all from the title screen before running these checks.');
  }
  if (new Set(scenes.map(s => s.id)).size !== scenes.length) throw Error('Duplicate scene ID');
  checkTracking();
  const before = JSON.stringify(g.save), original = g.manual, report = [];
  const tutorials = [...g.said];
  g.manual = true;
  try {
    document.querySelector('#reviewList button[data-scene]').click();
    const viewer = g.review;
    // Interrupt a jump before the next paint. Only the most recent choice
    // should set up its chapter, with no unfinished pose from the prior one.
    const first = viewer.select(scenes.length - 1);
    g.juni.p.root.rotation.set(.4, 0, .3, 'YXZ');
    g.pl.yawT = -2.75;
    g.rumble = 1;
    g.sky.seaOp = U.uFlash.value = 1;
    g.sky.bolt.visible = true;
    U.uSR.value.x = 15;
    await Promise.all([first, viewer.select(0)]);
    if (g.sky.bolt.visible || U.uFlash.value || g.sky.seaOp || U.uSR.value.x) {
      throw Error('Previous weather or reflection leaked into the next chapter.');
    }
    const rotation = g.juni.p.root.rotation;
    if (viewer.index !== 0 || rotation.x || rotation.z || g.rumble || g.pl.yawT === -2.75) {
      throw Error('Jump left stale character or scene state.');
    }
    for (const [i, scene] of scenes.entries()) {
      await viewer.select(i);
      if (viewer.loading || viewer.error || g.reviewSeeking || g.ch !== scene.chapter) {
        throw Error('Failed to reach ' + scene.id);
      }
      let fixed = null;
      const tick = async () => {
        if (g.ui.full && g.ui.ts > .5) g.input.hit.act = true;
        g.step(.05);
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
      for (let step = 0; step < 10 && !viewer.ended; step++) await tick();
      if (scene.id === 'mill-house') await checkApproach(g);
      if (scene.id === 'flower') await checkFlower(g);
      if (full) {
        fixed = null;
        for (let step = 0; step < 6000 && !viewer.ended && !viewer.error; step++) await tick();
        if (!viewer.ended) throw Error(scene.id + ' did not finish');
      }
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
