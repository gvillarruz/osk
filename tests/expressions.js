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
    let chin = 0, nose = 0, lip = 0, corner = 0;
    const lipDistance = i => Math.hypot(pos.getX(i), pos.getY(i) + .54, pos.getZ(i) + .90);
    const cornerDistance = i => Math.hypot(pos.getX(i) - .21, pos.getY(i) + .52, pos.getZ(i) + .88);
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < pos.getY(chin)) chin = i;
      if (pos.getZ(i) < pos.getZ(nose)) nose = i;
      if (lipDistance(i) < lipDistance(lip)) lip = i;
      if (cornerDistance(i) < cornerDistance(corner)) corner = i;
    }
    const tip = V().fromBufferAttribute(pos, nose), point = V(), mouth = V(), outline = V();
    for (const fps of [20, 30, 60]) {
      const dt = 1 / fps;
      let frames = 0;
      const check = (ok, msg) => { if (!ok) throw Error(who + ' ' + fps + ' fps: ' + msg); };
      const tick = () => {
        p.update(dt); frames++;
        face.getVertexPosition(chin, point);
        ink.getVertexPosition(chin, outline);
        check(point.distanceToSquared(outline) < 1e-10, 'jaw detached from ink');
        face.getVertexPosition(lip, mouth);
        ink.getVertexPosition(lip, outline);
        check(mouth.distanceToSquared(outline) < 1e-10, 'lips detached from ink');
        check(face.getVertexPosition(nose, outline).distanceToSquared(tip) < 1e-10, 'nose moved with jaw');
      };
      function say(text, skip = false) {
        let open = 0, round = 0, width = 0, drop = 0, pursing = 0;
        const end = skip ? 1 : Math.ceil(fps * text.length / 46);
        for (let i = 0; i <= end + fps; i++) {
          p.speak(text, i >= end ? text.length : i * 46 / fps);
          tick();
          open = Math.max(open, p.mo);
          round = Math.max(round, p.ro);
          width = Math.max(width, p.mw);
          drop = Math.max(drop, pos.getY(chin) - point.y);
          pursing = Math.max(pursing, pos.getZ(lip) - mouth.z);
          if (i >= end + .65 * fps) check(p.mo < .004 && p.ro < .004, 'kept speaking after reveal');
        }
        return { open, round, width, drop, pursing };
      }
      const oh = say('Oh!'), ee = say('E'), ah = say('Aah!');
      check(oh.round > .62 && ee.width > oh.width + .025 && ah.open > .5, 'lost a short vowel');
      check(ah.drop > .008 && ah.drop > oh.drop, 'chin did not follow opening');
      check(oh.pursing > ee.pursing + .012, 'rounded vowel did not move the profile');
      check(say('Mmm…').open < .004 && say('…').open < .004, 'lips opened during closure or silence');
      check(say('Me?').open > .25 && say('Mum').round > .5, 'closed onset swallowed a short reply');
      check(say('Bravo.').open > .45, 'missed the first syllable after a lip closure');
      check(say('Osk, I can see the lighthouse!', true).round > .25, 'skipped line lost its onset');
      check(say('Osk, I can see the lighthouse!').open > .2, 'line did not restart');
      // Between updates a quick reveal can cross an entire consonant
      // or the vowel of a short second word. Sample the actual lip shape.
      for (const text of ['I’m sorry I hid it.', 'My… mum.']) {
        let voiced = false, sealed = false, rounded = false;
        for (let i = 0; i < fps * 1.25; i++) {
          p.speak(text, Math.min(text.length, i * 46 / fps));
          tick();
          if (p.mo > .24) voiced = true;
          if (voiced && p.mo < .08) sealed = true;
          if (sealed && p.mo > .21 && p.ro > .40) rounded = true;
        }
        check(rounded, 'missed lip closure or next vowel in ' + text);
        check(p.mo < .002, 'replayed syllables after the line ended');
      }
      p.talk = 0;
      // Reproduce an idle blink already in progress when a shot or test
      // resets the blink timer. Neither lid may retain its old phase.
      p.blinkT = 0;
      for (let i = 0; i < .075 * fps; i++) tick();
      check(p.u.uEy.value.x < .01 && p.u.uEy.value.y < .01, 'idle blink did not close');
      p.blinkT = 100;
      tick();
      check(p.u.uEy.value.x > .9 && p.u.uEy.value.y > .9, 'rescheduled blink left eyes closed');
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
      // Track a close prop, then follow a distant face across the frame.
      p.t = 2; // keep Tansy's idle stretch out of this sightline
      const eye = (p.o.head + p.HY) * p.s;
      p.look = V(0, eye, -.35);
      tick();
      check(p.u.uFx.value.y > 0 && p.u.uFx.value.y < .6, 'near focus snapped');
      for (let i = 0; i < .5 * fps; i++) tick();
      check(p.u.uFx.value.y > .8, 'pupils did not converge');
      for (const sign of [1, -1]) {
        p.look.set(sign * 3, eye + sign * 2, -4);
        for (let i = 0; i < .5 * fps; i++) {
          const gaze = p.u.uGz.value, x = gaze.x, y = gaze.y;
          tick();
          check(Math.max(Math.abs(gaze.x - x), Math.abs(gaze.y - y)) <= 12 * dt + 1e-6, 'pupils snapped across the eye');
        }
        const { x, y } = p.u.uGz.value;
        check(sign * x > .08 && sign * y > .08 && p.u.uFx.value.y < .01, 'lost distant gaze');
      }
      p.look = null;

      // Don't lose a surprise to a coincident idle blink. A blink due
      // shortly after a phrase break can land on the pause instead.
      p.blinkT = .04;
      p.setFace('wow');
      const phrase = 'Stay right here with me, Juniper.';
      const pause = phrase.indexOf(',') + 1;
      let dipped = false, blinkAt = -1;
      for (let i = 0; i < fps; i++) {
        if (i === Math.floor(fps * .45)) p.blinkT = .78;
        const shown = Math.min(phrase.length, Math.floor(i * 34 / fps));
        p.speak(phrase, shown);
        tick();
        if (p.u.uFx.value.z < -.015) dipped = true;
        if (p.u.uEy.value.x < .01 && blinkAt < 0) blinkAt = shown;
        if (shown < pause) check(p.u.uEy.value.x > .7, 'blink interrupted a reaction');
      }
      check(dipped && p.u.uFx.value.z > -.01, 'pupils did not recover from surprise');
      check(blinkAt >= pause && blinkAt <= pause + 5, 'late blink missed the comma');
      p.talk = 0;
      p.setFace('blink');
      check(p.expr === 'wow', 'explicit blink erased the expression');

      // The lifted cheek should draw the mouth corner up and back. Round
      // vowels release it even if the speaker is still smiling.
      p.setFace('happy');
      for (let i = 0; i < fps; i++) tick();
      const lifted = face.getVertexPosition(corner, V()), smile = p.u.uMo.value.x;
      check(lifted.x > pos.getX(corner) + .007 && lifted.y > pos.getY(corner) + .008 &&
        lifted.z > pos.getZ(corner) + .003, 'smile failed to lift the mouth corner');
      check(ink.getVertexPosition(corner, outline).distanceToSquared(lifted) < 1e-10, 'smile detached from ink');
      for (let i = 0; i < fps / 3; i++) { p.speak('Oh!', 1); tick(); }
      check(p.u.uMo.value.x < .55 * smile && face.getVertexPosition(corner, outline).x < lifted.x - .006,
        'rounded vowel preserved a stretched smile');
      p.talk = 0;
      p.setFace('calm');
      for (let i = 0; i < fps; i++) tick();
      const lips = p.u.uMo.value;
      check(Math.abs(lips.x) < .01 && lips.z < .005, 'smiling at rest');
      // Compare the progress of the expression channels before an idle
      // blink, a glance or the speech solver contributes to the final pose.
      const rest = p.ex.slice();
      p.setFace('happy');
      tick();
      const onset = p.ex.slice();
      for (let i = 1; i < fps / 2; i++) tick();
      const progress = i => (onset[i] - rest[i]) / (p.ex[i] - rest[i]);
      check(progress(2) > progress(4) && progress(4) > progress(8), 'brows and cheeks moved in lockstep');
      p.setFace('calm');
      for (let i = 0; i < fps; i++) tick();
      // Ferry and flight code can repeat the same cue every update. A
      // reaction should peak once and give way to closed lips.
      for (const mood of ['happy', 'laugh', 'joy']) {
        for (let i = 0; i < fps * 3; i++) {
          p.setFace(mood);
          if (i === fps) p.setFace('blink');
          if (i === 2 * fps) p.blinkT = 100; // isolate the pose from random idle blinks
          tick();
          if (i === Math.floor(fps * .42)) {
            check(lips.x > .8 && lips.z > .34, 'lost the initial ' + mood);
          }
          if (i > fps * 1.95) check(lips.z < .01, 'held or repeated the ' + mood);
        }
        check(lips.x > 0 && lips.x < .19 && lips.y < .13, 'frozen smile after ' + mood);
        check(p.u.uEy.value.x > .75, 'eyes stayed squeezed shut after ' + mood);
      }
      p.setFace('happy');
      say('Hi!');
      p.talk = 0;
      for (let i = 0; i < fps; i++) { tick(); check(lips.z < .005, 'jaw reopened after speaking'); }
      for (const mood of ['soft', 'tender', 'brave', 'sleep']) {
        p.setFace(mood);
        for (let i = 0; i < fps * 2.4; i++) tick();
        check(Math.abs(lips.x) < .11 && lips.z < .005, 'grinning during ' + mood);
      }
      p.setFace('mask');
      for (let i = 0; i < fps; i++) tick();
      check(lips.x > .8 && p.u.uEy.value.z < .3, 'lost the forced smile');
      // Tears start under the lid, continue through a blink and fade
      // before a fresh expression, even on a long-running game clock.
      p.t = 183.79;
      p.setFace('cry');
      let age = 0;
      for (let i = 0; i < fps; i++) {
        if (i === Math.floor(.5 * fps)) p.setFace('blink');
        tick();
        check(p.u.uTear.value >= age && p.u.uTear.value <= age + dt + 1e-6, 'tear jumped');
        age = p.u.uTear.value;
      }
      check(age > .78, 'tear did not form');
      p.setFace('calm');
      for (let i = 0; i < fps; i++) tick();
      check(p.u.uTear.value === 0, 'tear survived the transition');
      p.blinkT = 100;
      results.push({ who, fps, frames, jawTravelMm: ah.drop * p.o.HR * 1000 });
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  return results;
}
