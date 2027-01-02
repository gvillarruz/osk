// The last bounce on the pond. Let the flower take their weight before
// the wind catches them. Osk flies underneath and gathers them up.
import * as THREE from 'three';
import { V, lerp, smooth, rng, TAU } from './util.js';

const pulse = (t, a, b, c, d) => smooth(a, b, t) * smooth(d, c, t);
const spring = .72, catchAt = 5.49, delay = .06;

// The two launches are a few frames apart. Drift into the same pocket
// of wind for one palm tap, then let the sisters spin away separately.
const together = t => pulse(t, 1.65, 2.76, 3.27, 4.26);

// A short acceleration into a parabolic flight. The second push off the
// same flower trails the first by a few frames.
function height(t) {
  const s = Math.max(0, t - spring);
  const u = s < .18 ? s * s / .36 : s - .09;
  return 2.26 + 22 * u * (1 - u / 8.4);
}

function rider(actor, seat, side) {
  const kid = side > 0, pose = {}, landing = V(), look = V();
  actor.held = true;
  actor.p.stop();
  actor.p.letGo();
  actor.p.gaze = look;
  // The landing trigger sits above the flower. Plant on the moving petals
  // so the feet follow the seed head as it compresses.
  actor.st = { over: pose, air: true };
  actor.pose = 'idle';
  let expression;
  return (time, center, other, yaw, press) => {
    const t = time - (kid ? 0 : delay);
    const gather = pulse(t, 0, .41, .48, .71);
    const launch = smooth(.42, .96, t), lift = smooth(.88, 1.56, t);
    const float = pulse(t, 1.2, 2.1, 4.38, 5.25);
    const reach = pulse(t, 2, 2.7, 3.32, 4.08);
    const land = smooth(4.66, catchAt, t), fold = smooth(4.43, 5.19, t);
    const kick = Math.sin(t * (kid ? 4.3 : 3.5) + side) * float;
    const wave = Math.sin(t * (kid ? 3.38 : 2.76) + 1.1) * float;
    const spread = smooth(.60, 1.85, t) - .51 * reach;
    const face = t < .55 ? 'happy' : t < 1.65 ? 'wow' : t < 3.6 ? 'joy' :
      t < 4.7 ? 'wow' : t < 5.46 ? 'brave' : 'happy';
    if (expression !== face) actor.p.setFace(expression = face);
    // Keep the soles planted while the knees bend. Let go of the
    // ground solver only once they are leaving the seed head.
    actor.pose = t < spring ? 'idle' : time < catchAt - .26 ? 'jump' : 'ride';
    actor.pos.set(center.x + side * (.46 + .76 * spread + .12 * kick),
      height(t) - press * .135, center.z + side * (.07 + float * .30));
    const close = together(time);
    if (close > 0) {
      actor.pos.x = lerp(actor.pos.x, center.x + side * .32, close);
      actor.pos.z = lerp(actor.pos.z, center.z + side * .045, close);
      actor.pos.y = lerp(actor.pos.y, height(time) - (kid ? 0 : .278), close);
    }
    if (land > 0) {
      seat.getWorldPosition(landing);
      landing.y -= kid ? .52 : .62;
      actor.pos.lerp(landing, land);
    }
    actor.yaw = lerp(side * (.29 + reach * .82 + .16 * kick), yaw, smooth(3.48, 5.3, t));
    actor.yaw = lerp(actor.yaw, side * 1.03, close);
    actor.p.root.rotation.y = actor.yaw;
    look.set(.5, 3.7, -3.4).add(actor.pos);
    look.lerp(other.pos, reach);
    look.y += reach * (kid ? 1.2 : .95);
    look.lerp(landing, pulse(t, 4.68, 5, 5.12, 5.59));
    look.x += 4 * fold;
    // Keep the eyelines together even when the other rider is still
    // being moved from the previous frame's height.
    if (close > 0) look.y = lerp(look.y, actor.pos.y + (kid ? 1.06 : 1.34), close);

    // The outer arm leads, the other swings across towards her sister.
    // As Osk approaches they curl into his forward-leaning riding pose.
    pose.off = -.16 * gather - (kid ? .025 : .060) * fold;
    pose.hx = .22 * gather - .18 * launch + .16 * lift + (kid ? .19 : .31) * fold;
    pose.sx = .26 * gather - .12 * launch + .15 * lift + (kid ? .22 : .37) * fold;
    pose.hz = side * (.15 * launch - .25 * lift + .24 * reach + .18 * kick) * (1 - fold);
    pose.sy = side * (.18 * gather + .20 * kick - .25 * reach);
    pose.nx = -.22 * gather - .22 * launch + .15 * lift + .29 * float - (kid ? .29 : .51) * fold;
    for (const k of ['L', 'R']) {
      const sign = k === 'L' ? -1 : 1, outer = sign === side;
      const up = smooth(outer ? .4 : .54, outer ? 1.12 : 1.38, t);
      const sweep = (outer ? .31 : -.32) * kick;
      pose['a' + k] = lerp(-.18 - .64 * gather + .36 * up + sweep + (outer ? 0 : 1.04) * reach, .94, fold);
      const arc = outer ? 2.06 * up - .43 * lift + .41 * wave :
        1.15 * up - .46 * lift - .45 * wave * (1 - reach) - .52 * reach;
      pose['a' + k + 'z'] = sign * lerp(.31 + arc + .22 * gather, .12, fold);
      pose['a' + k + 'y'] = sign * .12 * fold;
      pose['f' + k] = lerp(.36 + .12 * gather - .24 * up + .17 * float, .5, fold);
      pose['w' + k] = lerp(-.22 * up + .17 * kick, 0, fold);
      pose['u' + k] = .15 * up * (1 - fold);
      const tuck = outer ? lift * .15 - kick * .28 : lift * .94 + kick * .32;
      pose['l' + k] = lerp(.50 * gather - .35 * launch + tuck, 1.12, fold);
      pose['l' + k + 'z'] = sign * (.12 * launch + .56 * fold);
      pose['k' + k] = lerp(-gather - .34 * launch - (outer ? .46 : .85) * lift - .22 * kick, -1.30, fold);
      pose['t' + k] = lerp(-.67 * launch + .13 * kick, .20, fold);
    }
  };
}

// Four narrow brush strokes of wind, and cupped petals turning in the
// updraft. All of them share a single dynamic mesh and one draw call.
function updraft(g, center) {
  const random = rng(31), segments = 32, ribbons = 4;
  const petals = Array.from({ length: 46 }, () => ({
    a: random() * TAU, radius: 1.35 + random() * 1.65, phase: random(),
    speed: 1.2 + random() * 1.65, scale: .048 + random() * .09
  }));
  const geom = new THREE.BufferGeometry(), indices = [], colors = [];
  function strip(n, red, green, blue) {
    for (let i = 0; i <= n; i++) {
      const j = colors.length / 3;
      if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      colors.push(red, green, blue, red, green, blue);
    }
  }
  for (let i = 0; i < ribbons; i++) strip(segments, 1, .83, .51);
  for (const p of petals) strip(4, 1.45, .35 + p.phase * .56, .72 + p.phase * .45);
  const vertices = new THREE.BufferAttribute(new Float32Array(colors.length), 3);
  vertices.setUsage(THREE.DynamicDrawUsage);
  geom.setIndex(indices);
  geom.setAttribute('position', vertices);
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, forceSinglePass: true });
  geom.addEventListener('dispose', () => mat.dispose());
  const mesh = g.add(new THREE.Mesh(geom, mat));
  mesh.position.copy(center);
  mesh.frustumCulled = false;
  return (t, y) => {
    const air = pulse(t, .45, 1.18, 3.66, 5.21);
    mesh.visible = air > 0;
    if (!mesh.visible) return;
    mat.opacity = .82 * air;
    let j = 0;
    for (let n = 0; n < ribbons; n++) {
      for (let i = 0; i <= segments; i++) {
        const u = i / segments, a = n * 1.57 + u * 2.45 - t * 2.9;
        const r = (1.65 + .33 * Math.sin(a + n)) * (1.33 - u * .40);
        const h = y + (u - .67) * (4 + 1.3 * n) + .58 * Math.sin(t * 3 + n);
        const w = .043 * Math.sin(u * Math.PI) ** 2 * (1 - .13 * n);
        for (let s = -1; s <= 1; s += 2) vertices.setXYZ(j++, Math.sin(a) * (r + s * w), h - s * w, Math.cos(a) * (r + s * w));
      }
    }
    for (const p of petals) {
      const a = p.a + p.speed * t, h = y + 9 * (p.phase - .62) + Math.sin(a);
      const x = p.radius * Math.sin(a), z = p.radius * Math.cos(a);
      for (let i = 0; i <= 4; i++) {
        const u = i * .5 - 1, w = .48 * Math.sin(i * Math.PI * .25);
        const tilt = a * 2.6 + u * .65;
        for (let s = -1; s <= 1; s += 2) vertices.setXYZ(j++, x + p.scale * (u * Math.cos(tilt) + s * w * Math.sin(a)),
          h + p.scale * u * Math.sin(tilt), z + p.scale * s * w * Math.cos(a));
      }
    }
    vertices.needsUpdate = true;
  };
}

export async function lotusLeap(g, center, lotus, glow) {
  const { pl, juni, osk, oskA: o, fx, audio } = g;
  osk.setUmbrella(false);
  osk.act = null;
  g.sky.to('moonlit', 5);
  const air = updraft(g, center), u = lotus.userData.u;
  const tansy = rider(pl, osk.seat, 1), juniper = rider(juni, osk.seat2, -1);
  const foot = center.clone().setY(2.25), spark = V(), v = V();
  const random = rng(131);
  tansy(0, center, juni, 0, 0);
  juniper(0, center, pl, 0, 0);
  let tap;
  // The gesture belongs to the moving roots. A target fixed to last
  // frame’s midpoint makes their hands cross on a fast approach.
  const meet = (actor, k, sign, x, y, z) => {
    const at = V(), offset = V(x, y, z);
    return actor.p.reach(k, () => at.copy(actor.pos).add(offset), {
      n: V(sign, 0, 0), f: V(0, 1, -.25), pole: V(sign * .1, -1, -.25),
      rate: 18, back: 9, curl: .02
    });
  };
  let t = 0, next = spring;
  const up = g.each(dt => {
    const before = t;
    t += dt;
    const press = pulse(t, .04, .53, .57, .84);
    // Keep the seed head solid as the petals bow beneath their weight.
    // Let the rim spring back only once both faces are clear of it.
    lotus.children[0].scale.y = .56 - .12 * press + .44 * smooth(.76, 1.24, t);
    lotus.position.y = .78 - press * .135;
    glow.material.opacity = .05 + .12 * smooth(.58, .84, t);
    lotus.userData.mat.emissiveIntensity = .10;
    u.uPress.value = press;
    u.uLit.value = .17 * pulse(t, .1, .7, .94, 1.65);
    u.uWv.value = (t - .72) * 2.3;
    if (before < spring && t >= spring) {
      audio.s('whoosh');
      fx.burst(foot, 52, [1.7, .74, 1.18], 7, .13);
      fx.ring(foot, 8, 1.55);
    }
    // Osk climbs in from the pond and levels his back under their feet.
    const rise = smooth(5.46, 7.3, t);
    o.yaw = -1.57 + .5 * smooth(3.8, 6.7, t);
    o.pos.set(center.x + (t - catchAt) * 5.65, 44 + (t - catchAt) * 8 + 7 * rise,
      center.z - 2 + 2.55 * smooth(0, 5.36, t) - rise * 3.3);
    osk.root.rotation.y = o.yaw;
    osk.update(dt, { pose: 'fly', speed: 0, flap: 1,
      pitch: .44 - .39 * pulse(t, 3.84, 5.14, 5.5, 6.92), bank: -.19 * Math.sin(t * 1.5) * (1 - pulse(t, 4, 5, 5.7, 6.6)) });
    if (osk.beat && t > 3.5) audio.s('flap', { v: .8 });
    if (t < catchAt + delay) {
      tansy(t, center, juni, o.yaw, press);
      juniper(t, center, pl, o.yaw, press);
    }
    if (before < 1.84 && t >= 1.84) {
      tap = [meet(pl, 'L', 1, -.262, .795, -.007), meet(juni, 'R', -1, .344, 1.073, .083)];
    }
    if (tap) {
      for (const h of tap) h.w = pulse(t, 1.84, 2.48, 3.24, 3.95);
      if (t >= 3.95) { pl.p.letGo('L'); juni.p.letGo('R'); tap = null; }
    }
    // Let the palms take the weight on the leaves just before contact.
    // Hand over to the regular flight controller without changing seats.
    if (t >= catchAt - .26) {
      if (!g.jRide) {
        g.jRide = true;
        g.mount(true);
        // Actor.update has already advanced both poses for this frame.
        // Give the controller ownership starting on the next tick.
        pl.satT = g.t;
        pl.held = false;
        pl.st = {};
        juni.st = {};
        pl.pose = juni.pose = 'ride';
      } else if (t < catchAt + delay) {
        osk.root.updateMatrixWorld(true);
        pl.ridePose(pl, dt, smooth(catchAt - .26, catchAt, t));
        pl.ridePose(juni, dt, smooth(catchAt - .26, catchAt, t - delay));
      } else {
        pl.seat(dt);
        const sky = pl.p.gaze.set(8, 7, -5).add(pl.pos);
        juni.p.gaze.copy(sky);
      }
    }
    if (before < catchAt && t >= catchAt) { audio.s('land'); osk.happy = .95; }
    const y = (pl.pos.y + juni.pos.y) * .5;
    air(t, y);
    while (next < t && next < 5.1) {
      const a = random() * TAU, r = 1.25 + random() * 1.4;
      spark.set(center.x + Math.cos(a) * r, y + random() * 2, center.z + Math.sin(a) * r);
      v.set(Math.sin(a) * 2, 4 + random() * 9, -Math.cos(a) * 2);
      fx.add(spark, v, .74, .04 + random() * .075, [2, 1.43, .61, .85], -5, .55);
      next += .014;
    }
  });
  // Crane from above the seed head to just below the sisters. Pull wide
  // as Osk flies into frame, then bank with him into the clouds.
  await g.camFn((p, l) => {
    const crane = smooth(.50, 1.98, t), wide = smooth(3.3, 5.52, t);
    const a = .44 - .62 * crane + .78 * wide, r = 3.22 + .96 * crane + 5.31 * wide - together(t) * 1.22;
    l.lerpVectors(pl.pos, juni.pos, .5);
    l.y += .48 + .31 * crane - 1.38 * wide;
    p.set(l.x + Math.sin(a) * r, l.y + 2.28 - 3.19 * crane + 2.87 * wide, l.z - Math.cos(a) * r);
  }, 6.46, 45, 42);
  await g.fade(1, .92);
  g.off(up);
  if (tap) { pl.p.letGo('L'); juni.p.letGo('R'); }
  pl.held = true;
  pl.p.gaze = juni.p.gaze = null;
  pl.st = {};
  juni.st = {};
}
