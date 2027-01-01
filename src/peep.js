// Somebody small lives behind the wardrobe. They were here first, as Gran says, and they are in the middle of something.
import { V, clamp, lerp, smooth, ease, TAU, damp, dampAng } from './util.js';
import { toon, mesh, merge, place, cyl, ball, tube, outline } from './gfx.js';
// One of Gran's big red buttons
function button() {
  const ring = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU; ring.push(V(Math.cos(a) * .088, 0, Math.sin(a) * .088)); }
  const m = mesh(merge([cyl(.088, .088, .018, 30, '#d8402f'), tube(ring, .014, '#f0654c', 40, 8), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => place(ball(.013, '#4a130e', 10, 8), x * .024, .006, z * .024, 0, 0, 0, 1, .6, 1))]), toon({ key: 'button', vc: true, rim: .5 })); outline(m, .006, 0x4a1a12); return m;
}
export async function peep(g, s, Y) {
  const slim = g.gfx.cam.aspect < .8, B = g.add(button()), k0 = s.root.scale.x, at = V(-4.72, Y, -2.92), crack = V(-5.66, Y, -2.66), from = V(-4.25, Y, -.55); let t = 0, held = 0, thin = 0, said = 0, look = null, stuck = 0, gone = false;
  s.root.visible = true; s.pos.copy(from); s.root.rotation.y = Math.PI; s.target = null; s.joy = 0; s.speed = 3.0; const A = V(-4.35, Y, -1.15), up = V(), R = .102;
  const u = g.each(dt => {
    t += dt; const e = s.root.scale;
    // It comes rolling round the corner of the wardrobe, tips, rattles round on its rim and lies down
    if (!held) { const k = clamp(t / .95), q = 1 - (1 - k) * (1 - k), lie = smooth(.95, 1.55, t), w = Math.sin(t * 30) * .30 * smooth(1.55, 1.0, t) * smooth(.9, 1.0, t); B.position.set(lerp(A.x, at.x, q), Y + lerp(R, .016, lie) + Math.abs(w) * .05, lerp(A.z, at.z, q)); B.rotation.order = 'YXZ'; B.rotation.set(w, .12 - q * .2, lerp(Math.PI / 2, 0, lie) + w * .6); if (k < 1) B.rotateY(-q * 20); if (t > .98 && said < 1) { said = 1; g.audio.s('pat', { v: .6 }); g.audio.s('skitter', { v: 1.4 }); } }
    else { held = Math.min(1, held + dt / .28); const top = s.pos.y + (.40 * e.y + s.b.position.y * e.y) + .02; up.set(s.pos.x, top, s.pos.z); B.rotation.set(0, B.rotation.y, Math.sin(g.t * 9) * .05 * (1 - thin)); B.position.lerp(up, 1 - Math.exp(-22 * dt)); }
    if (look) s.root.rotation.y = dampAng(s.root.rotation.y, Math.atan2(-(look.x - s.pos.x), -(look.z - s.pos.z)), 13, dt);
    e.set(k0 * lerp(1, .20, thin), k0 * lerp(1, 1.28, thin), k0 * lerp(1, 1.12, thin));
    // In at the crack, as thin as a leaf. The button is not
    if (stuck > 0) { stuck += dt; const pull = Math.max(0, Math.sin(stuck * 7.4)), go = smooth(1.28, 1.42, stuck); thin = damp(thin, 1, 11, dt); s.pos.x = damp(s.pos.x, -5.86, 9, dt); s.pos.z = lerp(-2.52, -2.36, smooth(0, .3, stuck)) + go * .75; s.root.rotation.y = Math.PI; B.position.set(-5.72, Y + .22 + .03 * pull, lerp(-2.78, -2.66, smooth(.2, .5, stuck)) + pull * .03 + go * .85); B.rotation.set(Math.PI / 2 * (1 - go), 0, lerp(.35, 1.45, go) + pull * .12); if (go >= 1 && !gone) { gone = true; s.root.visible = B.visible = false; } }
  });
  const cam = V(-3.44, Y + .46, -3.66); g.shot(cam, V(-4.55, Y + .26, slim ? -2.45 : -2.35), V(-3.56, Y + .42, -3.62), V(-4.78, Y + .26, -2.78), 2.6, ease.io, slim ? 56 : 47, slim ? 46 : 38); g.cam.shot.low = 1; g.audio.s('pat', { v: .5 });
  await g.wait(.35); s.target = at.clone().add(V(.02, 0, .24)); for (const d of [0, .34, .68]) g.later(d, () => g.audio.s('step', { surf: 'wood', v: .22 })); await g.wait(1.35);
  // Got it. Up over its head, and a little dance
  look = at; await g.wait(.25); s.sv -= 4; held = .01; g.audio.s('sprout', { pan: 0 }); await g.wait(.18); look = cam.clone().add(V(-1.2, 0, 1.4)); s.joy = .85; await g.wait(1.15);
  // And then it sees that somebody is looking
  look = cam; s.joy = 0; s.blT = 9; g.shot(V(-3.55, Y + .44, -3.66), V(-4.72, Y + .33, -2.70), V(-3.70, Y + .42, -3.56), V(-4.72, Y + .33, -2.70), 1.5, ease.io, slim ? 46 : 38, slim ? 42 : 35); g.cam.shot.low = 1; await g.wait(.5); s.sv -= 7; g.audio.s('shock', { v: .35 }); s.bl = .01; await g.wait(.75);
  look = null; g.shot(V(-3.55, Y + .62, -3.62), V(-4.95, Y + .28, -2.72), V(-3.75, Y + .55, -3.55), V(-5.45, Y + .26, -2.55), .8, ease.out, slim ? 50 : 42, slim ? 44 : 36); g.cam.shot.low = 1; s.speed = 3.8; s.target = crack.clone(); g.audio.s('sprout', { pan: -.4 }); await g.until(() => g.skipping || !s.target); s.target = null; stuck = .001; for (const d of [.1, .62, 1.04]) g.later(d, () => g.audio.s('creak', { v: .3 })); await g.until(() => g.skipping || gone); g.audio.s('pop'); await g.wait(.45);
  g.off(u); g.drop(B); s.root.scale.setScalar(k0); s.root.visible = false; s.target = null; s.joy = 0;
}
