// Geometry and lighting checks that do not require loading a chapter.
import { landingTread } from '../src/buildings.js';
import { glowMask } from '../src/textures.js';
import { Audio } from '../src/audio.js';
import { mural } from '../src/murals.js';
import { Moment } from '../src/memory.js';
import { V } from '../src/util.js';
import { testFrog } from './frog.js';

// Exercise the actual playback decoder without a renderer or chapter clock.
function checkMurals() {
  const stage = { add() {}, each() {}, off() {} }, shapes = new Set();
  for (const key of ['flower', 'osk', 'sit']) {
    const capture = mural(key);
    if (!capture?.d || shapes.has(capture.d)) throw Error('Missing or repeated 3D capture ' + key);
    shapes.add(capture.d);
    const memory = new Moment(stage, capture, V()).show();
    try {
      const geo = memory.o.geometry, points = geo.attributes.position;
      if (points.count < 700 || !points.array.every(Number.isFinite)) throw Error('Empty light mural ' + key);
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
    } finally {
      memory.drop();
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
  for (const k of ['wingWash', 'lampDraw', 'lampOut']) {
    const c = new OfflineAudioContext(2, 36000, 24000);
    const mix = new Audio();
    mix.start(c);
    mix.s(k, { progress: .8 });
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
  const frog = await testFrog();
  return { frames: frog.reduce((sum, run) => sum + run.frames, 0), frog, seams, murals: checkMurals(), neutralPixels: data.length / 4, peaks };
}
