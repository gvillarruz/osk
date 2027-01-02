// Freeze wind and translate a top-down camera. Shift its orthographic
// projection back by the same amount so every pixel sees the same patch.
// Only the level transitions should produce small differences.
import { Scene, OrthographicCamera, Vector3, WebGLRenderTarget, Color } from 'three';
import { CloudSea } from '../src/cloudsea.js';

export function testClouds(renderer) {
  const scene = new Scene(), width = 320, height = 180, frames = 20;
  const previous = renderer.getRenderTarget(), clear = renderer.getClearColor(new Color());
  const alpha = renderer.getClearAlpha();
  const target = new WebGLRenderTarget(width, height);
  const camera = new OrthographicCamera(-80, 80, 45, -45, .2, 700);
  camera.up.set(0, 0, -1);
  const sea = new CloudSea({ add: o => scene.add(o), each() {}, gfx: { r: renderer } });
  sea.m.visible = true;
  sea.u.uSunDir = { value: new Vector3(.68, .42, -.42).normalize() };
  let pixels = new Uint8Array(width * height * 4), last = pixels.slice(), sum = 0, spikes = 0, holes = 0;
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    for (let i = 0; i < frames; i++) {
      const x = -3.2 + i * .41, z = 2.4 - i * .24;
      camera.position.set(x, 312, z);
      camera.lookAt(x, 0, z);
      camera.left = -80 - x; camera.right = 80 - x;
      camera.top = 45 + z; camera.bottom = -45 + z;
      camera.updateProjectionMatrix();
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      for (let j = 0; j < pixels.length; j += 4) {
        if (pixels[j + 3] !== 255) holes++;
        if (i === 0) continue;
        const delta = Math.abs(pixels[j] - last[j]);
        sum += delta;
        if (delta > 16) spikes++;
      }
      [last, pixels] = [pixels, last];
    }
    const samples = (frames - 1) * width * height;
    const error = sum / samples;
    if (holes || error > .14 || spikes > samples * .0001)
      throw Error('Cloud motion or seam ' + [error, spikes, holes]);
    return { frames, error, spikes, holes, triangles: sea.m.geometry.index.count / 3 };
  } finally {
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear, alpha);
    target.dispose();
    for (const m of scene.children) { m.material.dispose(); m.geometry.dispose(); }
  }
}
