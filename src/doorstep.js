// One wet Tuesday. It is one of the other ones. There is no music, and nothing to be done about it. Somebody has opened the big door and put the old quilt down
// in front of it, and is sitting there watching it rain. Their shoes are outside on the step, because that is where shoes go
import * as THREE from 'three';
import { U, mesh, outline, glowSprite, tex } from './gfx.js';
import { V, lerp, ease, TAU, clamp, damp, smooth } from './util.js';
import { DoorstepFrog } from './pond.js';
import { flower } from './home.js';
import { emptyShoes, handLantern } from './people.js';
import { limber, shuffle, sink, scoot, curl } from './settle.js';
import { doorstepQuilt } from './quilt.js';
const R = Math.random;
// A toe-sized frog. Keep its gaze, throat pulses, foot contacts and the
// little give of the red shoe on one clock, including during frame stepping.
function visitor(g, floor, shoe) {
  const frog = new DoorstepFrog(g), body = frog.root;
  const from = V(), to = V();
  // Settle astride the strap with the forefeet on the rounded toe box.
  const toe = V(0, .069, -.029).applyQuaternion(shoe.quaternion).add(shoe.position);
  const perchYaw = shoe.rotation.y - Math.PI;
  const pos = body.position.set(.55, floor, 5.75);
  body.scale.setScalar(.195);
  // Keep a contact shadow even when the porch roof hides the sun.
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { alpha: { value: 0 } },
      vertexShader: `varying vec2 p;
        void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float alpha;varying vec2 p;
        void main(){gl_FragColor=vec4(.034,.012,.025,alpha*(1.-smoothstep(.12,1.,length(p))));}`
    }));
  g.add(shade);
  shade.geometry.addEventListener('dispose', () => shade.material.dispose());
  let time = 0, call = -1, move = null, landed = false, perch = 0;
  let yaw = 2.1, look = 0, tilt = 0, watch = 0, up = 0;
  const cues = [];
  let next = 0;
  const croak = (v, at = time) => {
    call = at;
    g.audio.s('frog', { f: 2.2, v, pan: -.1 });
  };
  const pose = {};
  const pulse = (a, b, c, age) => smooth(a, b, age) * (1 - smooth(b, c, age));
  const follow = dt => {
    look = damp(look, watch, 10, dt);
    tilt = damp(tilt, up, 9, dt);
  };
  const update = dt => {
    let sampled = time;
    time += dt;
    while (next < cues.length && time >= cues[next].at) {
      const cue = cues[next++];
      follow(cue.at - sampled);
      sampled = cue.at;
      cue.play(cue.at);
    }
    follow(time - sampled);
    let flight = 0, squash = 0;
    if (move) {
      const m = move, age = time - m.start, t = age - m.windup;
      const u = clamp(t / m.air), since = t - m.air;
      const prep = smooth(0, m.windup, age);
      const turn = m.perch ? smooth(.16, .96, u) : 0;
      yaw = lerp(m.yaw, m.heading, prep) + (perchYaw - m.heading) * turn;
      perch = m.perch ? smooth(.72, .98, u) : 0;
      flight = u;
      pos.lerpVectors(from, to, u);
      pos.y += .5 * 9.81 * m.air * m.air * u * (1 - u);
      squash = .84 * prep * (1 - smooth(-.052, .024, t))
        + smooth(-.015, .055, since) * (1 - smooth(.055, .22, since));
      if (since >= 0 && !landed) {
        landed = true;
        g.audio.s(m.perch ? 'pat' : 'squish', { v: m.perch ? .26 : .13 });
      }
      if (m.perch && since >= 0) {
        const give = Math.sin(since * 24) * Math.exp(-since * 10);
        shoe.scale.y = 1 - .102 * give;
        shoe.rotation.z = .035 * give;
        pos.y = floor + (toe.y - floor) * shoe.scale.y;
      }
      if (since >= .35) {
        pos.copy(to); move = null;
        shoe.scale.y = 1; shoe.rotation.z = 0;
      }
    }
    const clearance = smooth(0, .16, pos.y - floor);
    shade.position.set(pos.x, floor + .003, pos.z);
    shade.scale.setScalar(.058 + .038 * clearance);
    shade.material.uniforms.alpha.value = .56 - .43 * clearance;
    const age = time - call;
    const puff = .78 * pulse(0, .075, .19, age) + pulse(.19, .29, .51, age);
    body.rotation.y = yaw;
    pose.time = time; pose.flight = flight; pose.squash = squash;
    pose.croak = puff; pose.perch = perch; pose.look = look; pose.tilt = tilt + puff * .07;
    frog.pose(pose);
  };
  update(0);
  g.each(update);
  return {
    pos, croak,
    // Each cue is relative to the start of the shot. A long frame may
    // cross a cue, but its extra time still counts toward the next arc.
    visit() {
      let cursor = 0, previous = pos;
      const cue = play => cues.push({ at: time + cursor, play });
      const turn = (angle, pitch, duration) => {
        cue(() => { watch = angle; up = pitch; });
        cursor += duration;
      };
      const sing = (v, duration) => {
        cue(at => croak(v, at));
        cursor += duration;
      };
      const hop = (target, height, windup) => {
        const air = Math.sqrt(2 * height / 9.81) + Math.sqrt(2 * (height + previous.y - target.y) / 9.81);
        const heading = Math.atan2(target.x - previous.x, target.z - previous.z);
        cue(start => {
          from.copy(pos); to.copy(target);
          move = { air, windup, heading, yaw, start, perch: target === toe };
          landed = false; watch = up = 0;
        });
        previous = target;
        cursor += windup + air + .36;
      };
      turn(.24, .10, .55);
      hop(V(.98, floor, 5.42), .126, .19);
      turn(-.46, .16, .33); sing(.66, .62);
      hop(V(1.285, floor, 4.96), .084, .15);
      turn(-.49, .18, .60);
      hop(toe, .155, .26);
      turn(-.35, .14, .94); turn(.13, .05, .58);
      turn(-.19, .17, .32); sing(1.1, 1.3);
      turn(0, .05, .38);
      return cursor;
    },
    finish() {
      cues.length = next = 0;
      move = null; perch = 1; yaw = perchYaw; pos.copy(toe);
      shoe.scale.y = 1; shoe.rotation.z = 0;
    }
  };
}

export async function frogVisit(g, dy, shoe, fr = visitor(g, dy, shoe)) {
  const sh = shoe.position, narrow = g.gfx.cam.aspect < .9, duration = fr.visit();
  // One continuous track. Lead the jumps in profile, then push in
  // once the pads have come down on the shoe, without a lens cut.
  g.camFn((p, l, e, t) => {
    const a = smooth(.06, 1.56, t), b = smooth(1.8, 3.38, t), c = smooth(3.4, 4.85, t);
    const close = smooth(4.28, 6.55, t), settle = smooth(5.68, duration, t);
    l.set(lerp(.65 + .36 * a + .29 * b + .27 * c, sh.x + .026 - .014 * settle, close),
      dy + lerp(.085 + .04 * c, .088 + .002 * settle, close),
      lerp(5.68 - .29 * a - .41 * b + .014 * c, sh.z + .024, close));
    const track = smooth(0, 4.9, t);
    const angle = lerp(.76, -.44, smooth(.65, 5.82, t)) + .08 * settle;
    const d = lerp(lerp(.86, .638, track) * (narrow ? 1.16 : 1), .454 - .074 * settle, close);
    p.set(l.x + d * Math.sin(angle), dy + lerp(lerp(.305, .256, track), .22 - .043 * settle, close), l.z + d * Math.cos(angle));
  }, duration, narrow ? 56 : 42, narrow ? 32 : 30);
  g.cam.shot.low = 1;
  await g.wait(duration);
  fr.finish();
}

// Gran's lamp. Take the long way round so neither the lamp nor Tansy's
// trailing foot passes through Juniper. The light stays for the whole visit.
export async function leaveLamp(g, lamp, floor) {
  const { pl } = g, P = pl.p, at = (x, y, z) => V(x, floor + y, z);
  const low = (...args) => { g.shot(...args); g.cam.shot.low = 1; };
  const narrow = g.gfx.cam.aspect < .85;
  low(at(3.7, 1.42, 1.3), at(1.16, .60, 2.48), at(3.72, 1.21, 2.17), at(1.93, .56, 3.11), 3.7, ease.io, narrow ? 68 : 54, narrow ? 62 : 46);
  await pl.to(at(2.29, 0, 2.36), 1.13);
  await pl.to(at(2.32, 0, 3.27), .87);
  pl.yawT = Math.PI; P.gaze = at(2.05, .17, 3.42);
  await g.wait(.42);
  low(at(1.84, .68, 5.05), at(1.86, .52, 3.38), at(1.98, .37, 4.47), at(2.02, .27, 3.42), 2.6, ease.io, narrow ? 56 : 46, narrow ? 46 : 34);

  const L = limber(g, pl);
  // Start in the walking carry. Keep the first knee inside the arc of
  // the descending lamp, lean onto the other one and straighten the wrist.
  Object.assign(pl.st.over, { aR: .70, aRy: -.12, aRz: .36, fR: .78, uR: .04, wR: -.20 });
  Object.assign(L.S.half, { lRz: .012 });
  Object.assign(L.S.kneel, { sx: .51, nx: -.20, sz: -.22 });
  const start = P.palm('R'), palm = start.clone();
  const foot = .1275 * P.s, wrist = .0085 * P.o.HR / .13 * 1.04 * P.s;
  const end = at(2.045, foot + .19 * P.s + wrist + .0018, 3.418);
  P.reach('R', () => palm, { n: V(0, 1, 0), f: V(0, 0, 1), rate: 6, back: 4 });
  let t = 0;
  const lower = g.each(dt => {
    const k = smooth(.06, 1.48, t += dt), arc = Math.sin(k * Math.PI);
    palm.lerpVectors(start, end, k);
    palm.y += .056 * arc; palm.x -= .052 * arc;
  });
  await L.go('half', .8, { pos: at(2.32, 0, 3.18), yaw: Math.PI });
  await L.go('kneel', .56);
  await g.wait(.18);
  g.off(lower);
  // The handle is still in her fingers as the brass foot meets the boards.
  // Explicit final transform also covers skipping directly to the quilt.
  g.scene.add(lamp);
  lamp.scale.setScalar(P.s);
  lamp.rotation.set(0, P.lampYaw ?? Math.PI, 0);
  lamp.position.set(end.x, floor + foot, 3.42);
  g.audio.s('pat', { v: .23 });
  await g.wait(.18);
  t = 0;
  const lift = g.each(dt => {
    const k = smooth(0, .44, t += dt);
    palm.set(end.x + .108 * k, end.y + .122 * k, end.z - .069 * k);
  });
  await g.wait(.48);
  g.off(lift);
  P.gaze = () => g.juni.p.J.head.getWorldPosition(V());
  low(at(1.92, .63, 5.36), at(1.86, .48, 3.28), at(1.51, .78, 5.56), at(1.53, .52, 3.28), 5, ease.io, narrow ? 61 : 43, narrow ? 55 : 38);
  await L.go('half', .58);
  P.letGo('R');
  await L.go('stand', .82);
  pl.held = false; pl.pose = 'idle'; pl.st = {};
  await pl.to(at(1.57, 0, 2.25), .92);
  pl.face(g.juni.pos);
  await g.wait(.61);
}

export async function wetTuesday(g) {
  const { pl, juni, gran } = g, P = pl.p, Q = juni.p, S = g.audio; g.cut = true; g.ui.hud(false); g.ui.goal(); g.stg.set(2); g.sky.set('rain'); g.b.grey(true); S.level(0, .5); S.full(1); g.spark.set(.56); Q.glad = .25; g.jRide = false; g.oskScript = false; pl.setMode('foot'); pl.brolly = false; g.putOsk(9, 12, 22, 0, 'sleep'); gran.p.root.visible = false;
  for (const a of [pl, juni]) { a.p.root.visible = true; a.held = true; a.goal = null; a.auto = null; a.p.letGo(); a.p.stop(); a.p.gaze = null; a.st = {}; a.p.barefoot(true); g.soak.force(a.p, 0); } g.soak.snap = 3;
  const fy = g.phys.floor(1.2, 13.4, 3.4).y, top = fy + .045, dy = g.phys.floor(1.2, 13.4, 5.2).y, cx = 1.18, cz = 3.38, F = (x, y, z) => V(cx + x, top + y, cz + z), J0 = F(.24, 0, .02), T0 = F(-.22, 0, .06), out = F(.1, .34, 9), jh = () => Q.J.head.getWorldPosition(V()), th = () => P.J.head.getWorldPosition(V()), sit = (a, p) => { a.held = true; a.pos.copy(p); a.yaw = a.yawT = Math.PI; a.p.root.rotation.y = Math.PI; a.pose = 'sit'; a.st = { flat: true }; };
  const q = doorstepQuilt(); q.position.set(cx - .06, fy, cz + .02); q.rotation.y = .03; g.add(q);
  // A jam jar with a daisy in it, by the doorpost
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(.045, .042, .11, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#cfe6ee', transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false })); jar.position.set(2.26, fy + .055, 4.05); g.add(jar); const fl = flower(); fl.position.set(2.27, fy + .03, 4.05); fl.rotation.set(-.16, .4, .12); g.add(fl);
  // Two pairs on the step: big brown boots, one of them fallen over, and a small red pair put down very close beside them, very straight
  const shoes = (who, x, z, ry, over) => emptyShoes(who).map((m, i) => { const s = i ? 1 : -1; m.position.set(x + s * (who === 'tansy' ? .068 : .075), dy, z); m.rotation.set(0, ry + s * .05, 0); if (over && i) { m.rotation.set(0, ry + .55, 1.42); m.position.set(x + .16, dy + .05, z + .05); } g.add(m); outline(m, .005); return m; }); shoes('juniper', 1.93, 4.98, Math.PI + .1, true); const red = shoes('tansy', 1.64, 4.97, Math.PI);
  // Rain off the eaves, all along
  let dt0 = 0; g.each(dt => { dt0 += dt * 20; while (dt0 > 1) { dt0--; const i = Math.floor(R() * 17); g.soak.dp.add(V(-.9 + i * .28 + (R() - .5) * .03, dy + 2.62, 6.62 + (R() - .5) * .05), V(0, -.3, 0), .012 + R() * .012, 12.03, 1.3); } });
  // And somebody small who is having a lovely day
  const fr = visitor(g, dy, red[0]);
  const lamp = g.add(handLantern()), light = V();
  lamp.name = 'tuesday-lamp';
  lamp.add(glowSprite('#ffb660', 1.12, .46));
  P.J.handR.add(lamp);
  // The pool of light tightens on the floor as the lamp comes down.
  const pool = g.add(mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: tex.glow, color: 0xffa447, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }), false, false));
  pool.rotation.x = -Math.PI / 2;
  const shine = g.each(() => {
    lamp.getWorldPosition(light);
    U.uLamp.value.set(light.x, light.y, light.z, .58);
    const high = smooth(.13, .56, light.y - fy);
    pool.position.set(light.x, fy + .002, light.z);
    pool.scale.setScalar(1.25 + .76 * high);
    pool.material.opacity = .43 - .32 * high;
  });
  g.fade(1, .01); await g.ui.card('', 'One wet Tuesday', '', 2.4, s => g.wait(s));
  await g.scene_(async () => {
    pl.held = false;
    sit(juni, J0); Q.gaze = out; Q.setFace('empty'); pl.put(-.75, fy, .45, -2.4); pl.pos.y = g.phys.floor(-.75, 13.4, .45).y; pl.yaw = pl.yawT = -2.4; P.setFace('calm'); g.fade(0, 2.2); g.shot(V(.30, fy + 1.52, .35), F(.12, .62, 1.6), V(.52, fy + 1.36, .75), F(.12, .60, 1.6), 11, ease.io, 54, 50); await g.wait(4.8);
    // Tansy, who has been looking for her
    pl.to(V(.34, fy, 1.72), 1.3); P.gaze = jh(); await g.wait(2.0); g.shot(V(.98, fy + 1.06, 3.02), V(.34, fy + .74, 1.7), V(.90, fy + 1.04, 2.90), V(.34, fy + .76, 1.7), 7, ease.io, 42, 38); P.setFace('worry'); await g.wait(2.4); P.setFace('tender'); await g.wait(1.4);
    await leaveLamp(g, lamp, fy);
  }, 'tuesday');
  const seated = () => { pl.held = true; pl.pose = 'sit'; };
  pl.held = true; sit(juni, J0); Q.setFace('empty'); Q.gaze = out; P.setFace('tender'); g.goal('', '', null, ''); await g.only('Sit with her', [V(.10, fy + 1.34, .62), F(.10, .58, .9), V(.30, fy + 1.28, .85), F(.10, .58, .9), 50, 18]);
  let L;
  await g.scene_(async () => {
    // She goes over. Juniper doesn't look round
    sit(juni, J0); Q.gaze = out; Q.setFace('empty'); pl.held = false; pl.pose = 'idle'; pl.st = {}; P.gaze = jh(); P.setFace('worry'); g.shot(F(.46, .78, 1.62), F(-.26, .53, -.15), F(.38, .77, 1.56), F(-.22, .53, -.10), 9, ease.io, 54, 50); await g.wait(.5); await pl.to(V(cx - .40, 12.7, cz - .62), .85); await g.wait(1.1);
    // Down on her knees on the edge of the quilt, and along it
    g.shot(F(-1.62, .66, .74), F(-.40, .40, -.18), F(-1.42, .64, .88), F(-.28, .42, -.06), 7, ease.io, 48, 44); L = limber(g, pl); P.gaze = null; await L.go('half', .8, { yaw: Math.PI, pos: F(-.40, 0, -.46) }); S.s('pat', { v: .4 }); await L.go('kneel', .55); S.s('pat', { v: .3 }); await shuffle(g, pl, L, F(-.42, 0, .02), -Math.PI / 2 - .5, 2);
    // She nearly puts a hand on her arm. Then she doesn't
    P.gaze = jh(); P.setFace('tender'); g.shot(F(-.44, .68, 1.60), F(-.08, .49, 0), F(-.36, .67, 1.50), F(-.06, .50, 0), 8, ease.io, 50, 47); await g.wait(1.0);
    {
      const left = Q.J.foreL.getWorldPosition(V()), right = Q.J.foreR.getWorldPosition(V());
      const shoulder = P.J.armR.getWorldPosition(V());
      const sleeve = shoulder.distanceTo(left) < shoulder.distanceTo(right) ? left : right;
      // Her fingers hover short of the sleeve. Measure from the reaching
      // shoulder, leaving some flex instead of locking the elbow for a beat.
      const toward = sleeve.clone().sub(shoulder);
      const reach = (P.limbs.L1 + P.limbs.L2) * P.s * .93;
      const near = shoulder.clone().add(toward.multiplyScalar(.74).clampLength(0, reach));
      const rest = P.J.chest.getWorldPosition(V()).add(V(.10, -.16, .10)), palm = rest.clone();
      let t = 0;
      const move = g.each(dt => {
        t += dt;
        const k = t < 1.5 ? ease.io(Math.min(1, t / .9)) : 1 - ease.io(Math.min(1, (t - 1.5) / .8));
        palm.lerpVectors(rest, near, k);
        palm.y += .03 * Math.sin(k * Math.PI);
      });
      P.reach('R', () => palm, { rate: 5, n: V(0, 1, 0), f: toward });
      await g.wait(1.5);
      P.setFace('worry');
      await g.wait(.9);
      P.letGo('R');
      g.off(move);
    }
    await g.wait(.6); P.setFace('low'); P.gaze = out; await g.wait(.4);
    // So she gets down instead, and looks where Juniper is looking
    g.shot(F(-.46, .74, 1.60), F(-.10, .47, 0), F(-.34, .73, 1.54), F(-.06, .48, 0), 7, ease.io, 51, 48); await sink(g, pl, L, F(-.46, 0, .06), Math.PI, { hard: .45 }); P.setFace('calm'); await g.wait(1.0); S.s('breath', { v: .4 }); await g.wait(1.2);
  }, 'quilt');
  seated(); g.goal('', '', null, ''); await g.only('Shuffle closer', [F(-.30, .74, 1.58), F(-.05, .48, 0), F(-.24, .72, 1.52), F(-.04, .48, 0), 51, 12]);
  // Direct review skips the wait on the quilt. Ease into both starting
  // poses off camera, including the hands resting against the knees.
  if (g.reviewTarget === 'stay') {
    for (const a of [pl, juni]) {
      a.p.root.rotation.y = a.yaw;
      for (let i = 0; i < 12; ++i) a.p.update(.05, { pose: 'sit', held: true, ...a.st });
    }
  }
  await g.scene_(async () => {
    seated(); P.gaze = null; await scoot(g, pl, L, T0.clone().sub(pl.pos), 2); Q.gaze = th().add(V(-.1, -.12, .15)); await g.wait(.5); await curl(g, pl, L); P.gaze = out; P.setFace('calm'); await g.wait(.9); Q.gaze = out; Q.setFace('low');
    g.shot(F(-.35, .82, 1.54), F(0, .52, 0), F(-.25, .79, 1.44), F(0, .53, 0), 14, ease.io, 49, 46); await g.wait(3.2); await g.say('Juniper', 'You don’t have to stay.', 'low'); await g.wait(1.4); await g.say('Tansy', 'I know.', 'calm'); await g.wait(3.6);
    // Nothing happens, for some time
    g.shot(V(.42, fy + 1.22, .95), F(.02, .50, 1.1), V(.70, fy + 1.08, 1.35), F(.02, .50, 1.1), 14, ease.io, 48, 44); await g.wait(2.4); juni.st = { flat: true, lean: .85 }; await g.wait(1.4); pl.st = { flat: true, curl: 1, lean: -.55 }; g.spark.to(.66, 8); await g.wait(4.4);
    g.shot(F(-.30, .76, 1.36), F(0, .55, 0), F(-.22, .74, 1.26), F(0, .55, 0), 20, ease.io, 47, 42); Q.setFace('soft'); await g.wait(2.4); fr.croak(.95); await g.wait(.8); const eye = V(); P.gaze = Q.gaze = () => eye.set(fr.pos.x, fr.pos.y + .056, fr.pos.z); P.setFace('wow'); await g.wait(.5); Q.setFace('wow'); await g.wait(1.0);
    await frogVisit(g, dy, red[0], fr);
    // It is only a breath. But it is a laugh
    g.shot(F(-.12, .72, 1.20), F(.06, .58, 0), F(-.08, .70, 1.10), F(.06, .58, 0), 12, ease.io, 43, 39);
    const release = juni.st.add = {}, answer = pl.st.add = {};
    let t = 0;
    const pulse = (a, b, c) => smooth(a, b, t) * smooth(c, b, t);
    const laugh = g.each(dt => {
      t += dt;
      // The breath catches twice. Her chin follows the shoulders, and
      // Tansy responds a beat later, once she's seen Juniper's smile.
      release.sx = -.046 * pulse(.06, .48, .77) + .081 * pulse(.5, .75, 1.06) + .047 * pulse(.92, 1.12, 1.76);
      release.nx = .041 * pulse(.68, .89, 1.24) - .054 * pulse(1.32, 2.23, 3.61);
      answer.sx = -.052 * pulse(1.62, 2.22, 3.42);
      // Tansy is curled over her knees. Lift her chin to meet the
      // higher eye line before the little nod, then unwind a little.
      answer.nx = -.29 * pulse(1.65, 2.27, 3.92) + .057 * pulse(2.4, 2.67, 3.13);
      pl.st.curl = 1 - .37 * smooth(1.92, 4.76, t);
    });
    await g.wait(.5); Q.setFace('soft'); Q.setFace('blink'); S.s('breath', { v: .7 });
    await g.wait(.35); Q.setFace('happy'); await g.wait(1);
    P.gaze = jh(); P.setFace('tender'); await g.wait(.45); Q.gaze = th();
    await g.wait(.95); Q.gaze = out; await g.wait(.42); P.gaze = out;
    await g.wait(2.98); g.off(laugh); delete juni.st.add; delete pl.st.add;
    await g.fade(1, 2.4);
  }, 'stay');
  g.off(shine); g.drop(pool); g.drop(lamp); U.uLamp.value.set(0, -999, 0, 0);
  for (const a of [pl, juni]) { a.held = false; a.pose = 'idle'; a.st = {}; a.p.gaze = null; a.p.barefoot(false); g.soak.w.find(q => q.p === a.p).to = null; } g.b.grey(false); g.cut = true; g.ui.hud(false);
}
void TAU;
