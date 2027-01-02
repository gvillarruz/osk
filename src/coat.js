// Juniper's coat is one garment. Driving its two halves with opposite shin
// rotations pulled the back inside out at the passing position of a run.
import { angDiff, clamp, damp, smooth, V } from './util.js';

// The seam placement, radius and fold of each stitch are fixed on the
// pattern. Cache them once so only the animated angles need evaluating.
function cutPanels({ B, N }) {
  const cut = new Float32Array(N * 6);
  for (let j = 0; j < N; j++) {
    const x = B[j * 3], z = B[j * 3 + 2], a = Math.atan2(x, -z);
    const u = Math.abs(a) / Math.PI, k = 6 * j;
    cut[k] = a;
    cut[k + 1] = Math.hypot(x, z);
    cut[k + 2] = smooth(.24, .89, u);
    cut[k + 3] = -.060 * Math.cos(a);
    cut[k + 4] = Math.sign(a) * (1 - u);
    cut[k + 5] = Math.sign(a);
  }
  return cut;
}

export function swingCoat(net, dt) {
  const { B, P, L, NA, NT } = net, { M, I, o } = L, actor = L.P;
  const state = net.motion ||= { lift: 0, part: 0, pt: V(), knee: V(), heel: V(), cut: cutPanels(net) };
  const { pt, knee, heel, cut } = state;
  let front = 0, back = 0, splay = 0;
  for (const k of ['L', 'R']) {
    knee.setFromMatrixPosition(M['shin' + k]).applyMatrix4(I.hips);
    heel.setFromMatrixPosition(M['foot' + k]).applyMatrix4(I.hips);
    front = Math.max(front, -knee.z);
    splay = Math.max(splay, smooth(.085, .17, Math.abs(knee.x)));
    back = Math.max(back, knee.z, heel.z * .68);
  }
  // Open the front before the knee arrives, then let the panels settle
  // more slowly. A turn, gust or footfall travels from waist to hem.
  const breeze = actor.u.uSwB.value, wet = actor.u.uSoak.value;
  const speed = Math.hypot(actor.vel.x, actor.vel.z);
  const run = smooth(.7, 6.5, speed);
  const part = Math.max(run, smooth(.045, .195, front), smooth(.10, .245, back));
  const lift = Math.max(run * (1 - .13 * wet), smooth(.09, .31, back));
  state.part = damp(state.part, part, part > state.part ? 40 : 5.5, dt);
  state.lift = damp(state.lift, lift, lift > state.lift ? 28 : 5, dt);
  const wave = (.2 + .8 * actor.u.uFl.value) * (1 - wet * .55);
  const cross = clamp(breeze.x, -.13, .13);
  const gust = clamp(breeze.z, -.05, .1);
  const pivot = B[1] - o.hip;
  const ground = M.hips.elements[13] < .34;
  // The belt turns with her, the back hem trails the pivot. Use the
  // body's yaw so a stationary turn works too, even with no crosswind.
  const yaw = actor.root.rotation.y, angle = angDiff(state.yaw ?? yaw, yaw);
  state.yaw = yaw;
  const rate = clamp(angle / Math.max(.001, dt), -5, 5);
  const reset = net.first || Math.abs(angle) > .78;
  state.twist = reset ? 0
    : damp(state.twist || 0, rate * .049 * (1 - .48 * wet), 9, dt);
  // The weight of the rolled hem carries it through a stop, then back
  // against the panels. Use the exact damped spring over the frame so
  // a slow device and a fast one settle at the same pace.
  const target = state.twist, drag = 9 + wet * 4, hz = 12 - wet * 5;
  const x0 = (state.trail || 0) - target, v0 = state.drift || 0;
  const decay = Math.exp(-drag * dt), cos = Math.cos(hz * dt), sin = Math.sin(hz * dt) / hz;
  state.trail = reset ? 0 : target + decay * (x0 * cos + (v0 + drag * x0) * sin);
  state.drift = reset ? 0 : decay * (v0 * cos - (drag * v0 + (drag * drag + hz * hz) * x0) * sin);
  const turn = smooth(.30, .52, M.hips.elements[13]);
  const lifted = smooth(.01, .09, Math.max(M.shinL.elements[13], M.shinR.elements[13]) - M.hips.elements[13]);
  const away = Math.max(state.part, lifted);
  for (let r = 0; r < NT; r++) {
    const t = r / (NT - 1), free = t * t;
    const hip = smooth(.025, .26, t) * smooth(.64, .30, t);
    const phase = actor.t * 6.5 - 4.2 * t;
    const twist = (target + (state.trail - target) * free) * turn * free;
    const rise = .045 * lifted * smooth(0, .18, t);
    const split = away * smooth(0, .42 - .225 * lifted, t);
    for (let c = 0; c < NA; c++) {
      const i = (r * NA + c) * 3, k = i * 2;
      const y = B[i + 1] - B[1], a = cut[k], radius = cut[k + 1], tail = cut[k + 2];
      const theta = a + cut[k + 4] * split * 1.03 + twist * tail;
      const ripple = Math.sin(phase + a * 4) * wave;
      const swing = state.lift * (.16 + .69 * tail) * smooth(0, .42, t)
        + free * (.06 * ripple + gust * .58);
      const cs = Math.cos(swing), sn = Math.sin(swing);
      const rx = radius * Math.sin(theta), rz = -radius * Math.cos(theta);
      const rootZ = cut[k + 3];
      const opening = cut[k + 5] * ((.026 + .057 * splay) * hip * away + rise) * (1 - tail);
      pt.set(rx + opening + free * (cross * .36 + .006 * ripple),
        pivot + y * cs + (rz - rootZ) * sn + breeze.y * free * .15,
        rootZ + (rz - rootZ) * cs - y * sn);
      pt.applyMatrix4(M.hips);
      if (ground) {
        // Dress the train outwards in soft folds as it meets the floor.
        const extra = Math.max(0, .023 - pt.y);
        pt.x += extra * .40 * Math.sin(theta);
        pt.z -= extra * .40 * Math.cos(theta);
        pt.y = Math.max(.018 + .010 * Math.sin(a * 8 + t * 2), pt.y);
      }
      pt.toArray(P, i);
    }
  }
}

// Smoothing the panel motion can move a seam back into a knee for a frame.
// Project only the affected stitches, leaving a margin for the fine mesh.
export function clearCoat(net) {
  const { P, S, Of, L, NA, N, motion } = net, { pt, knee } = motion;
  const hips = L.M.hips.elements;
  for (let i = 0; i < N; i++) {
    const offset = 3 * i, col = i % NA;
    pt.fromArray(P, offset);
    const side = col < NA / 2 ? 1 : -1;
    const edge = smooth(10, 1, Math.min(col, NA - col - 1));
    // When she lies down her back pins the centre panel beneath
    // her. Keep the free edges above the ground, letting that fold tuck.
    const tucked = hips[10] < .85 && edge < .25;
    let moved = !tucked && pt.y < .009;
    if (moved) pt.y = .009;
    // In the first stride after sitting, the ankle may already be high
    // behind her. Lay the whole back panel over it, rather than letting
    // neighbouring stitches escape to opposite sides of the leg.
    if (pt.z > .07 && hips[10] > .80 && motion.lift > .06) {
      for (const k of ['L', 'R']) {
        const a = L.M['shin' + k].elements, b = L.M['foot' + k].elements;
        const dx = b[12] - a[12], dz = b[14] - a[14];
        if (dz < .085) continue;
        const t = clamp(((pt.x - a[12]) * dx + (pt.z - a[14]) * dz) / (dx * dx + dz * dz));
        const x = pt.x - a[12] - dx * t, z = pt.z - a[14] - dz * t;
        const span = .084 ** 2 - x * x - z * z;
        if (span <= 0) continue;
        const y = a[13] + t * (b[13] - a[13]) + Math.sqrt(span);
        if (pt.y < y) { pt.y = y; moved = true; }
      }
    }
    // At the centre-back the legs can cross the centre line in a turn.
    const checks = Math.abs(col - NA / 2) < 4 ? 4 : 2;
    for (let link = 0; link < checks; link++) {
      const j = link % 2, k = (side === 1) === (link < 2) ? 'R' : 'L';
      if (j && L.stand > .98 && motion.lift < .005) continue;
      for (let pass = 0; pass < 3; pass++) {
        const depth = L.leg(pt, k, j, knee) + .011;
        if (depth < .0002) break;
        knee.transformDirectionKeep(L.M[(j ? 'shin' : 'leg') + k]);
        // Slide the front edges to either side of a raised thigh.
        const out = (knee.x * hips[0] + knee.y * hips[1] + knee.z * hips[2]) * side;
        const push = edge * Math.max(0, .62 - out) * motion.part * side;
        knee.x += hips[0] * push;
        knee.y += hips[1] * push;
        knee.z += hips[2] * push;
        if (!tucked && pt.y < .022 && knee.y < 0) {
          knee.y = 0;
          if (knee.lengthSq() < .16) knee.x += side * .55;
        }
        pt.addScaledVector(knee.normalize(), depth * 1.06);
        moved = true;
      }
    }
    if (!moved) continue;
    pt.toArray(P, offset);
    for (let j = offset; j < offset + 3; j++) Of[j] = P[j] - S[j];
  }
}
