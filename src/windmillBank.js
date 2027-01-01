// The grassy lip of the windmill island, where the sisters watch Gran's light.
import * as THREE from 'three';
import { mesh, toon } from './gfx.js';
import { V, col, lerp, noise, rng, smooth, TAU } from './util.js';

export function windmillBank(top, towardLight) {
  // X runs along the rim and Z back into the island. Follow the actual
  // polygon edges so that the roots and the girls share the same ground.
  const d = towardLight.setY(0).normalize(), side = V(-d.z, 0, d.x);
  const ring = [], p = top.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (v.y > -.01 && v.dot(d) > 0) ring.push([v.dot(side), -v.dot(d)]);
  }
  ring.sort((a, b) => a[0] - b[0]);
  const rim = x => {
    let i = 1;
    while (i < ring.length - 1 && ring[i][0] < x) i++;
    const [a, u] = ring[i - 1], [b, w] = ring[i];
    return lerp(u, w, (x - a) / (b - a));
  };
  const rand = rng(3741), range = (lo, hi) => lerp(lo, hi, rand());
  const P = [], C = [], W = [], index = [];
  function point(x, y, z, c, wind = 0) {
    P.push(x, y, z); C.push(c.r, c.g, c.b); W.push(wind);
    return W.length - 1;
  }
  const quad = (a, b, c, e) => index.push(a, c, b, b, c, e);
  const grass = col('#618c40'), light = col('#c7d963'), moss = col('#315531'), earth = col('#77574c');
  const shade = (a, b, t) => a.clone().lerp(b, t);

  // Leave a worn strip under their seats and along Tansy's walk uphill.
  const clearance = (x, z) => {
    const seat = Math.hypot(Math.max(0, Math.abs(x) - .38), z - .18);
    const path = Math.abs(z + x * .47 - .25) + Math.max(0, x, -x - 2.48);
    const stand = Math.hypot(x - .69, z - .86);
    return smooth(.26, .72, Math.min(seat, path, stand));
  };
  const extent = (x, z) => smooth(5, 3.7, Math.abs(x)) * smooth(5.6, 4.2, z);
  const height = (x, z) => {
    const m = noise(x * 1.4, z * 1.6) * .09 + noise(x * 4.2, z * 4.8) * .038;
    return -.019 + extent(x, z) * (.024 + m * clearance(x, z));
  };
  // Continuous raised turf turns down over the cut face in broken layers.
  const nx = 80, nz = 23;
  for (let i = 0; i <= nx; i++) {
    const x = (i / nx - .5) * 10, edge = rim(x);
    const k = extent(x, 0) * clearance(x, 0), h = height(x, 0);
    const drop = .11 + .22 * noise(x * 3.7, 1) + .07 * rand();
    for (let j = -3; j <= nz; j++) {
      const z = Math.max(0, j) * 5.6 / nz;
      let y = height(x, z), offset = z;
      const n = noise(x * 2.6, z * 3.5), c = shade(grass, light, n * .65 + rand() * .18);
      c.lerp(moss, (1 - clearance(x, z)) * .2);
      if (j < 0) {
        if (j === -3) { y = -drop; offset = drop * .32; c.copy(earth); }
        if (j === -2) { y = -drop * .58; offset = -.022 * k; c.lerp(moss, .84); }
        if (j === -1) { y = h - .035; offset = -.075 * k; c.lerp(moss, .42); }
        offset += .26 * (1 - extent(x, 0));
      }
      const b = point(x, y, edge + offset, c);
      if (i && j > -3) quad(b - nz - 5, b - 1, b - nz - 4, b);
    }
  }

  // Blades are bent ribbons. Their tips and flower heads move in the same breeze.
  const firstPlant = W.length;
  function blade(x, y, z, dx, h, dz, w, base, tip) {
    const a = Math.atan2(dz, dx), u = Math.sin(a) * w, v = -Math.cos(a) * w;
    const b = point(x - u, y, z - v, base);
    point(x + u, y, z + v, base);
    const middle = shade(base, tip, .62);
    point(x + dx * .32 - u * .76, y + h * .59, z + dz * .32 - v * .76, middle, h * .43);
    point(x + dx * .32 + u * .76, y + h * .59, z + dz * .32 + v * .76, middle, h * .43);
    point(x + dx, y + h, z + dz, tip, h);
    quad(b, b + 1, b + 2, b + 3);
    index.push(b + 2, b + 3, b + 4);
  }
  const stems = col('#48733e'), gold = col('#e1cc6b');
  for (let i = 0; i < 790; i++) {
    const x = range(-4.6, 4.6), z = .02 + rand() ** 1.95 * 4.8;
    const k = clearance(x, z) * extent(x, z), patch = noise(x * 2.7, z * 2.1);
    if (rand() > k * (.4 + patch)) continue;
    const h = (.08 + patch * .16) * k, y = height(x, z) - .038;
    const tip = shade(light, gold, Math.max(0, patch - .48) * 1.3);
    for (let j = 0; j < 6; j++) {
      const a = rand() * TAU, r = range(.3, .96) * h;
      blade(x, y, rim(x) + z, Math.cos(a) * r + h * .19, h * range(.62, 1.32), Math.sin(a) * r, range(.015, .028), moss, tip);
    }
  }
  // Very short, wind-combed grass around the worn patch.
  for (let i = 0; i < 280; i++) {
    const x = range(-1.85, 1.85), z = range(.02, 1.65);
    const k = clearance(x, z);
    if (k < .025) continue;
    const y = height(x, z) - .017;
    for (let j = 0; j < 3; j++) {
      blade(x, y, rim(x) + z, range(-.05, .10), range(.04, .076) + k * .042, range(-.068, .068), .015, stems, j ? grass : light);
    }
  }
  const petals = ['#fff6d0', '#ffc984', '#ff9290', '#b8b3ff'].map(col);
  const centre = col('#ffa93d');
  for (const [cx, cz, kind] of [[-.99, .11, 0], [1.36, .12, 2], [1, 1.34, 0],
    [-1.84, .38, 3], [2.03, .42, 0], [-1.33, 2.55, 1], [1.68, 2.9, 3],
    [-2.83, 1.08, 1], [2.9, 1.96, 1], [-.58, 3.5, 0], [3.7, .77, 2],
    [-1.21, .18, 1], [.95, .13, 0]]) {
    for (let i = 0; i < 9; i++) {
      const x = cx + range(-.38, .38), q = Math.max(.04, cz + range(-.24, .24)), z = rim(x) + q;
      if (clearance(x, q) < .65) continue;
      const y = height(x, q) - .026, h = range(.17, .36), u = range(-.065, .11), size = range(.035, .067);
      const c = petals[kind], tilt = range(-1.15, 1.15), a = rand() * TAU;
      const b = point(x - .005, y, z, moss);
      point(x + .005, y, z, moss);
      point(x + u - .004, y + h, z, stems, h);
      point(x + u + .004, y + h, z, stems, h);
      quad(b, b + 1, b + 2, b + 3);
      for (let k = 0; k < 4; k++) {
        const f = a + k * 1.57;
        blade(x, y, z, Math.cos(f) * .14, .11 + .02 * k, Math.sin(f) * .14, .038, moss, grass);
      }
      const petal = (r, t, dy, color) => {
        const dz = r * Math.sin(t);
        return point(x + u + r * Math.cos(t), y + h + dy + dz * Math.sin(tilt), z + dz * Math.cos(tilt), color, h);
      };
      const heart = petal(0, 0, size * .29, centre);
      for (let j = 0; j < 5; j++) {
        const t = a + j * TAU / 5;
        const w = petal(size * .35, t - .63, 0, centre);
        petal(size * .35, t + .63, 0, centre);
        petal(size, t - .32, size * .22, c);
        petal(size, t + .32, size * .22, c);
        index.push(heart, w, w + 1);
        quad(w, w + 1, w + 2, w + 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('bend', new THREE.Float32BufferAttribute(W, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Shade each tuft as a soft mass like the island meadow. Individual
  // triangle normals flash dark as narrow blades turn across the camera.
  const normals = geo.attributes.normal;
  for (let i = firstPlant; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  const m = mesh(geo, toon({
    key: 'fieldWindmill', side: THREE.DoubleSide, vc: true, soft: true, rim: .22, back: .16,
    vhead: 'attribute float bend;',
    vert: '{ float sway = sin(uTime * 1.8 + position.x * 1.2 + position.z * .74); transformed.x += sway * uWind * bend * .09; }'
  }), false);
  m.rotation.y = Math.atan2(-d.x, -d.z);
  return m;
}
