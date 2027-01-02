import { Person } from '../src/people.js';

// The viewer may leave a line open indefinitely. A new phrase should
// prompt a gesture and a held line should let it finish only once.
export function testDialogue() {
  const report = [];
  for (const who of ['tansy', 'juniper', 'gran']) {
    const p = new Person(who);
    p.inScene = true;
    p.ground = () => 0;
    p.sT = p.blinkT = 100;
    p.root.visible = false;
    for (const fps of [20, 60]) {
      let frames = 0;
      const check = (ok, msg) => { if (!ok) throw Error(who + ' at ' + fps + ' fps ' + msg); };
      const tick = (pose, text, i, skip = false) => {
        if (i < 0) p.talk = 0;
        else p.speak(text, skip ? text.length : Math.min(text.length, i * 46 / fps));
        p.update(1 / fps, { pose, flat: true });
        frames++;
      };
      p.setFace('happy');
      let peak = 0;
      for (let i = -fps; i < fps * 5; i++) {
        tick('idle', 'That’s OUR tune. How does the wind know our tune?', i);
        if (i >= 0 && i < fps) peak = Math.max(peak, p.actW);
        if (i >= fps * 3) check(p.actW < .01, 'replayed a gesture while reading');
      }
      check(peak > .45, 'missed emphasis');
      for (const text of ['…', 'I’ll leave a light on. Back by breakfast.']) {
        for (let i = 0; i < fps; i++) {
          tick('idle', text, i, text.length > 1);
          check(p.actW < .01, 'played a gesture on silence or skip');
        }
      }
      let lift = 1;
      for (let i = -fps * 2; i < fps * 5; i++) {
        tick('sit', 'Shall we go?', i);
        if (i < 0) continue;
        check(p.hw.L > .98, 'lifted the supporting hand');
        lift = Math.min(lift, p.hw.R);
        if (i >= fps * 2) check(p.hw.R > .98, 'hand did not return to knee');
      }
      check(lift < .7, 'no seated response');
      report.push({ who, fps, frames, peak, lift });
    }
  }
  return report;
}
