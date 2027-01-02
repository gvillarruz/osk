// Exercise the actual dialogue cursor and face rig without WebGL.
import { Person } from '../src/people.js';
import { V } from '../src/util.js';

export async function testExpressions() {
  const results = [];
  for (const who of ['tansy', 'juniper', 'gran']) {
    const p = new Person(who), face = p.headM, ink = face.userData.ink;
    p.root.visible = false; // no cloth or IK needed for these checks
    p.sT = p.blinkT = 100;
    const pos = face.geometry.attributes.position;
    let chin = 0, nose = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < pos.getY(chin)) chin = i;
      if (pos.getZ(i) < pos.getZ(nose)) nose = i;
    }
    const tip = V().fromBufferAttribute(pos, nose), point = V(), outline = V();
    for (const fps of [20, 30, 60]) {
      const dt = 1 / fps;
      let frames = 0;
      const check = (ok, msg) => { if (!ok) throw Error(who + ' ' + fps + ' fps: ' + msg); };
      const tick = () => {
        p.update(dt); frames++;
        face.getVertexPosition(chin, point);
        ink.getVertexPosition(chin, outline);
        check(point.distanceToSquared(outline) < 1e-10, 'jaw detached from ink');
        check(face.getVertexPosition(nose, outline).distanceToSquared(tip) < 1e-10, 'nose moved with jaw');
      };
      function say(text, skip = false) {
        let open = 0, round = 0, width = 0, drop = 0;
        const end = skip ? 1 : Math.ceil(fps * text.length / 46);
        for (let i = 0; i <= end + fps; i++) {
          p.speak(text, i >= end ? text.length : i * 46 / fps);
          tick();
          open = Math.max(open, p.mo);
          round = Math.max(round, p.ro);
          width = Math.max(width, p.mw);
          drop = Math.max(drop, pos.getY(chin) - point.y);
          if (i >= end + .65 * fps) check(p.mo < .004 && p.ro < .004, 'kept speaking after reveal');
        }
        return { open, round, width, drop };
      }
      const oh = say('Oh!'), ee = say('E'), ah = say('Aah!');
      check(oh.round > .62 && ee.width > oh.width + .025 && ah.open > .5, 'lost a short vowel');
      check(ah.drop > .008 && ah.drop > oh.drop, 'chin did not follow opening');
      check(say('Mmm…').open < .004 && say('…').open < .004, 'lips opened during closure or silence');
      check(say('Osk, I can see the lighthouse!', true).round > .25, 'skipped line lost its onset');
      check(say('Osk, I can see the lighthouse!').open > .2, 'line did not restart');
      p.talk = 0;
      p.setFace('blink');
      let shut = false;
      for (let i = 0; i < .26 * fps; i++) {
        tick();
        const { x, y } = p.u.uEy.value;
        if (x < .01 && y < .01) shut = true;
        check(Math.abs(x - y) < .13, 'eyelids out of sync');
      }
      check(shut && p.u.uEy.value.x > .9, 'missed blink or failed to reopen');
      p.blinkT = 100;
      results.push({ who, fps, frames, jawTravelMm: ah.drop * p.o.HR * 1000 });
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  return results;
}
