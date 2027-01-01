// From the console of a freshly opened /?scene=all page, run
// await (await import('./tests/review.js')).testReview()
// The viewer runs the chapter scripts with no GPU render between jumps.
import { REVIEW_SCENES as scenes } from '../src/reviewCatalog.js';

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
