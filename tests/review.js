// From the console of a freshly opened /?scene=all page, run
// await (await import('./tests/review.js')).testReview()
// The viewer runs the chapter scripts with no GPU render between jumps.
import { REVIEW_SCENES as scenes } from '../src/reviewCatalog.js';
import { V } from '../src/util.js';
import { U } from '../src/gfx.js';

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
  if (flora.locked || U.uFloraLock.value.w) throw Error('Foliage still locked after the cut.');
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

export async function testReview() {
  const g = window.__game;
  if (!g?.start || g.ch !== -1 || document.body.dataset.review !== 'list') {
    throw Error('Open /?scene=all from the title screen before running these checks.');
  }
  if (new Set(scenes.map(s => s.id)).size !== scenes.length) throw Error('Duplicate scene ID');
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
    await Promise.all([first, viewer.select(0)]);
    const rotation = g.juni.p.root.rotation;
    if (viewer.index !== 0 || rotation.x || rotation.z || g.rumble || g.pl.yawT === -2.75) {
      throw Error('Jump left stale character or scene state.');
    }
    for (const [i, scene] of scenes.entries()) {
      await viewer.select(i);
      if (viewer.loading || viewer.error || g.reviewSeeking || g.ch !== scene.chapter) {
        throw Error('Failed to reach ' + scene.id);
      }
      for (let step = 0; step < 10 && !viewer.ended; step++) {
        g.step(.05);
        await Promise.resolve();
        for (const v of [g.gfx.cam.position, g.pl.pos, g.juni.pos, g.gran.pos]) {
          if (!Number.isFinite(v.lengthSq())) throw Error(scene.id + ' invalid position');
        }
      }
      if (scene.id === 'mill-house') await checkApproach(g);
      if (scene.id === 'flower') await checkFlower(g);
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
