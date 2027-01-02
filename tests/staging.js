// Geometry and lighting checks that do not require loading a chapter.
import { landingTread } from '../src/buildings.js';
import { glowMask } from '../src/textures.js';
import { Audio } from '../src/audio.js';
import { mural } from '../src/murals.js';
import { Moment } from '../src/memory.js';
import { V } from '../src/util.js';
import { testDoorstep } from './doorstep.js';

// Exercise the actual playback decoder without a renderer or chapter clock.
function checkMurals() {
  const active = new Set(), shapes = new Set();
  const stage = { add() {}, each(f) { active.add(f); return f; }, off(f) { active.delete(f); } };
  for (const [i, key] of ['flower', 'osk', 'sit'].entries()) {
    const capture = mural(key);
    if (!capture?.d || shapes.has(capture.d)) throw Error('Missing or repeated 3D capture ' + key);
    shapes.add(capture.d);
    const anchor = V((1 - i) * 3.45, .38, i === 1 ? 4.85 : 4.2);
    const memory = new Moment(stage, capture, anchor, (1 - i) * .22).show();
    memory.o.updateMatrix();
    const frame = memory.o.matrix.clone();
    try {
      const geo = memory.o.geometry, points = geo.attributes.position;
      if (points.count < 700 || points.count > 3000 || !points.array.every(Number.isFinite)) throw Error('Invalid firefly density ' + key);
      // Ignore stray points at either extreme. The figures themselves must have depth.
      const z = Array.from({ length: points.count }, (_, i) => points.getZ(i)).sort((a, b) => a - b);
      const { x, y } = geo.boundingBox.getSize(V());
      if (z[Math.floor(.95 * z.length)] - z[Math.floor(.05 * z.length)] < .09 * Math.max(x, y)) {
        throw Error('Flat light mural ' + key);
      }
      memory.update(.05);
      const motion = memory.u.tM.value?.image.data, start = motion?.slice();
      memory.update(.55);
      if (!motion?.every(Number.isFinite) || !motion.some((v, i) => Math.abs(v - start[i]) > .0001)) {
        throw Error('Missing movement in light mural ' + key);
      }
      if (i < 2) {
        memory.dim();
        memory.update(.75);
        memory.o.updateMatrix();
        if (!frame.equals(memory.o.matrix) || !(memory.u.uOp.value < 1)) throw Error('Memory moved during the pan ' + key);
      }
      const pose = motion.slice();
      memory.settle();
      memory.o.updateMatrix();
      if (memory.u.uK.value !== 1 || !frame.equals(memory.o.matrix) ||
          motion.some((v, j) => v !== pose[j])) throw Error('Seek moved the recorded pose in ' + key);
      memory.dim(false);
      if (i === 0) memory.update(3.2);
      else memory.settle();
      memory.o.updateMatrix();
      if (memory.u.uOp.value !== 1 || !frame.equals(memory.o.matrix)) throw Error('Wide shot lost a memory ' + key);
      // Normal release, skip during a delayed release, skip at its start.
      let disposals = 0;
      geo.addEventListener('dispose', () => disposals++);
      stage.skipping = i === 2;
      memory.go(3.4, i * .12);
      if (!stage.skipping) {
        memory.update(.05);
        if ((memory.u.uGo.value > 0) !== (i === 0)) throw Error('Wrong release timing in ' + key);
        memory.update(.25);
        if (!(memory.u.uGo.value > 0)) throw Error('Missing release in ' + key);
        stage.skipping = i === 1;
        memory.update(stage.skipping ? .05 : 3.2);
      }
      if (active.size || disposals !== 1) throw Error('Mural survived release ' + key);
      memory.drop();
      if (disposals !== 1) throw Error('Mural disposed twice ' + key);
    } finally {
      memory.drop();
      stage.skipping = false;
    }
  }
  return shapes.size;
}

export async function testStaging() {
  let seams = 0;
  for (const centre of [30, 62, 94]) {
    let last;
    for (let i = centre - 3; i <= centre + 3; i++) {
      const mesh = landingTread(5, 2.8, 14, i, centre, 2.6 * Math.PI * 2 / 117);
      const { position: p, normal: n, uv } = mesh.attributes, corners = new Set();
      for (let v = 0; v < p.count; v++) {
        if (n.getY(v) > .99) corners.add([p.getX(v), p.getY(v), p.getZ(v), uv.getX(v), uv.getY(v)].join(','));
      }
      if (corners.size !== 4) throw Error('Landing tread has no level top');
      if (last) {
        if ([...last].filter(c => corners.has(c)).length !== 2) throw Error('Split tower landing ' + centre);
        seams++;
      }
      last = corners;
      mesh.dispose();
    }
  }
  const mask = glowMask(), { data, width } = mask.image;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255) throw Error('Tint in lamp mask');
    if ((i / 4) % width > width / 2 && data[i + 3] > data[i - 1]) throw Error('Speck in lamp mask');
  }
  mask.dispose();

  // Render only the effects, through the same stereo mixer as the game.
  const peaks = {};
  for (const k of ['wingWash', 'mothBreath', 'lampDraw', 'lampOut', 'wither']) {
    const c = new OfflineAudioContext(2, 36000, 24000);
    const mix = new Audio();
    mix.start(c);
    mix.ring = () => { throw Error('Instrument note in ' + k); };
    if (k === 'mothBreath' || k === 'lampDraw') {
      mix.tone = () => { throw Error('Pitched attack in ' + k); };
    }
    mix.s(k);
    const b = await c.startRendering();
    let peak = 0, width = 0;
    const l = b.getChannelData(0), r = b.getChannelData(1);
    for (let i = 0; i < l.length; i++) {
      peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
      width += Math.abs(l[i] - r[i]);
    }
    if (!(peak > .001 && peak < .99 && width > 0)) throw Error(k + ' silent, mono or clipped: ' + peak);
    peaks[k] = peak;
  }
  const doorstep = await testDoorstep();
  return { frames: doorstep.reduce((sum, run) => sum + run.frames, 0), doorstep, seams, murals: checkMurals(), neutralPixels: data.length / 4, peaks };
}
