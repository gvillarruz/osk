// Geometry and lighting checks that do not require loading a chapter.
import { landingTread } from '../src/buildings.js';
import { glowMask } from '../src/textures.js';
import { Audio } from '../src/audio.js';
import { mural } from '../src/murals.js';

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
  const names = ['run', 'flower', 'spiders', 'pal', 'osk', 'frog', 'dance', 'fly', 'wings', 'soup', 'curl', 'sit'];
  const shapes = new Set();
  for (const key of names) {
    const { n, pos } = mural(key, true).illustration;
    if (n < 700 || !pos.every(Number.isFinite)) throw Error('Empty light mural ' + key);
    shapes.add([n, pos[1], pos[3], pos[5]].join(','));
  }
  if (shapes.size !== names.length) throw Error('Repeated light mural');
  return { frames: 0, seams, murals: shapes.size, neutralPixels: data.length / 4, peaks };
}
