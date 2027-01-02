import { Audio } from '../src/audio.js';

// Check the actual Web Audio sends with a constant signal. A queue-only
// reset would leave the late source audible even though no new notes play.
export async function testScore() {
  const c = new OfflineAudioContext(2, 12000, 24000), a = new Audio();
  a.play('sky', 'B');
  a.level(0);
  a.start(c);
  const m = a.m, old = m.gate;
  if (m.S.form[m.i][0] !== 'B' || a.duck.gain.value !== 0) throw Error('Unlock lost section or mute');
  for (let i = 0; i < 500; i++) a.sit(.05, { menu: 1 });
  if (a.lv !== 0) throw Error('Music returned during silence');
  a.level(.12);
  for (let i = 0; i < 200; i++) a.sit(.05, { cut: true });
  if (a.lv !== .12) throw Error('Music swelled without a cue');
  a.play('sky');
  if (m.gate !== old) throw Error('Same chapter restarted a continuous cue');

  const channels = c.createChannelMerger(2);
  channels.connect(c.destination);
  for (const [i, send] of [old.dry, old.wet].entries()) {
    send.disconnect();
    send.connect(channels, 0, i);
    for (const time of [0, .18]) {
      const source = c.createConstantSource();
      source.connect(send);
      source.start(time);
    }
  }
  m.from = 0;
  a.play('sky', 'C');
  if (m.gate === old || m.S.form[m.i][0] !== 'C') throw Error('Section did not change');
  m.queue.push([.2, () => { throw Error('Previous timeline fired'); }]);
  a.dip(9, 4);
  a.full(.2);
  a.resetScore();
  m.tick();
  if (m.gate || m.queue.length || m.S || a.song || a.piece || a.section || a.dpD || m.full !== 1) {
    throw Error('Score state survived a jump');
  }
  a.play('sky', 'B');
  if (m.gate === old || m.S.form[m.i][0] !== 'B') throw Error('Could not replay');
  a.play(null);
  if (m.S || m.gate || a.piece) throw Error('Stop left a cue playing');
  const out = await c.startRendering();
  for (let i = 0; i < 2; i++) {
    const samples = out.getChannelData(i);
    if (!(samples[100] > .5) || samples.subarray(2400).some(x => Math.abs(x) > .00001)) {
      throw Error('Old music leaked on ' + (i ? 'room' : 'dry') + ' channel');
    }
  }
  return { frames: 700, sends: 2, silenceSeconds: 25 };
}
