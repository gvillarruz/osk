// There is no elapsed play time when jumping over a long stretch of the
// same music. Give those scenes different entry points within their theme.
// A section explicitly requested by the story always takes precedence.
const ENTRY = {
  field: { 'cloud-shapes': 'A', whistle: 'B', 'this-summer': 'C' },
  home: {
    spiders: 'A', note: 'A', 'red-umbrella': 'C', 'front-step': 'B',
    'silly-face': 'A', flower: 'B', twirl: 'C', peep: 'A', sprouts: 'B',
    'oak-race': 'C', 'race-finish': 'B', rain: 'B', sky: 'C', beacon: 'A'
  },
  hollow: { 'sleeping-hill': 'A', yawn: 'B' },
  hush: { 'thorn-tail': 'B', 'thorn-back': 'B', knots: 'B' },
  rain: { shadow: 'B', 'rain-dance': 'C' },
  sky: { 'cloud-break': 'A', islands: 'B', 'first-lantern': 'C', 'first-light': 'A', 'mill-lantern': 'B' },
  ferry: { 'all-aboard': 'B', thanks: 'C' },
  within: { 'memory-light': 'B', 'memory-words': 'B' },
  lanterns: { lanterns: 'A', feeling: 'B', farewell: 'C' }
};

// Build the selected scene with the chapter's own setup code. While seeking,
// finish the script's waits, shots and travel at their next yield. Nothing
// renders or reads gameplay input until the original methods are restored.
export function reviewSeek(g, chapter, target) {
  const restore = [];
  function replace(object, key, value) {
    const original = Object.getOwnPropertyDescriptor(object, key);
    restore.push(() => {
      if (original) Object.defineProperty(object, key, original);
      else delete object[key];
    });
    object[key] = value;
  }

  const noop = () => {};
  const next = () => new Promise(resolve => g.waits.push({ fn: () => true, res: resolve }));
  const { audio } = g;
  let track = null, level = 1, disposed = false;
  replace(g, 'reviewSeeking', true);
  replace(g, 'reviewTarget', target.id);
  g.skipping = true;
  // The mill-house chapter already supports entering after the field.
  if (chapter === 0) {
    const field = ['last-summer', 'cloud-shapes', 'whistle'].includes(target.id);
    replace(g, 'noField', field ? false : target.id === 'this-summer' ? 'this' : true);
  }
  replace(g, 'until', next);
  replace(g, 'wait', next);
  replace(g, 'later', noop);
  replace(g.sky, 'strike', noop);
  replace(g, 'say', next);
  replace(g.ui, 'card', next);
  replace(g, 'fade', value => { g.dark = value > .9; return next(); });
  for (const method of ['shot', 'camFn']) {
    const original = g[method];
    replace(g, method, (...args) => {
      const promise = original.apply(g, args);
      g.cam.shot.done();
      return promise;
    });
  }
  replace(g.pl, 'leap', p => {
    g.pl.put(p.x, p.y, p.z);
    return next();
  });
  // Leave room to face an interaction. The memories in the hollow derive
  // their camera and walk-in direction from the last approach vector.
  function approach(p, distance, onFloor) {
    const v = g.pl.pos.clone().sub(p).setY(0);
    if (v.lengthSq() < 1e-6) v.set(0, 0, 1);
    v.setLength(distance);
    const x = p.x + v.x, z = p.z + v.z;
    const y = onFloor ? g.phys.floor(x, p.y + 1, z).y : p.y;
    g.pl.yawT = null;
    g.pl.put(x, y, z, Math.atan2(v.x, v.z));
  }
  replace(g, 'near', (p, r = 2) => {
    if (p && g.pl.mode === 'foot') approach(p, Math.min(2.75, .9 * r), false);
    return next();
  });
  replace(g, 'press_', (label, at, r = 2) => {
    const p = typeof at === 'function' ? at() : at;
    if (p && p !== g.pl.pos && g.pl.mode === 'foot' && !g.pl.held) {
      approach(p, Math.min(.75, .65 * r), true);
    }
    return next();
  });
  replace(g, 'oskTo', p => { g.oskA.pos.copy(p); return next(); });
  for (const key of ['s', 'dip', 'blip', 'step']) replace(audio, key, noop);
  // A skipped scene can save its current cue, play a detour, then restore it.
  // Keep that lookup local to this seek. Schedule only the destination.
  replace(audio, 'song', null);
  replace(audio, 'play', (name, section) => {
    if (name === audio.song && !section) return;
    audio.song = name;
    track = [name, section];
  });
  replace(audio, 'level', v => { level = v; });
  for (const key of ['burst', 'add', 'dust', 'splash']) replace(g.fx, key, noop);

  return {
    step() {
      if (disposed) return;
      g.skipping = true;
      for (const waiter of g.waits.splice(0)) waiter.res();
    },
    dispose(playTrack = true) {
      if (disposed) return;
      disposed = true;
      for (const fn of restore.reverse()) fn();
      g.waits.length = 0;
      g.skipping = g.dark = false;
      // A prompt such as "Sit down" composes the opening shot of the
      // following scene. Keep that framing, drop completed travelling shots.
      if (g.cam.shot?.done) g.cam.shot = null;
      g.cam.shake = 0;
      // No time elapsed for these short actions during the seek. Carrying
      // one into a later shot can send Tansy jumping across the entire map.
      g.pl.hopOn = g.pl.hopJ = g.juni.hop = null;
      for (const { p } of [g.pl, g.juni, g.gran]) {
        p.clip = null;
        p.clipW = 0;
      }
      g.ui.fade(0);
      g.ui.hint();
      g.ui.tally('');
      g.ui.meter(null);
      if (playTrack) {
        audio.level(level, .08);
        if (track) {
          const [name, section] = track;
          audio.play(name, section ?? ENTRY[name]?.[target.id]);
        }
      }
    }
  };
}
