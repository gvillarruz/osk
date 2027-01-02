// Small islands seen only from the cloud sea. Work in metres along the
// route (+X) and to the right (+Z), keeping the whole flight corridor open.
import * as THREE from 'three';
import { V, TAU, rng, lerp, col } from './util.js';
import { U } from './gfx.js';

const horizon = `
  uniform vec3 uFogCol,uFogSun,uSunDir;
  vec3 haze(vec3 world,vec3 pigment){
    vec3 v=world-cameraPosition;
    float d=length(v),sun=max(0.,dot(v/d,uSunDir));
    vec3 air=mix(uFogCol,uFogSun,pow(sun,4.));
    return mix(pigment,air,.065+.79*smoothstep(145.,870.,d));
  }`;

export function skyGardens(W, e, n) {
  const root = new THREE.Group(), time = { value: 0 };
  root.name = 'Gardens above the cloud sea';
  root.position.set(W.x, 0, W.z);
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, V(0, 1, 0), n));
  const random = rng(8409), range = (a, b) => lerp(a, b, random());
  const pos = [], rgb = [], wind = [], ix = [];
  const falls = [], flow = [], fi = [], mist = [], motes = [];
  const stone = [0x44416e, 0x504879, 0x65598d, 0x6976a3, 0x94a8ba].map(col);
  const leaf = [0x1b5a64, 0x297a74, 0x53a883, 0x99c668, 0xdbdd91].map(col);
  const bloom = [0xb65781, 0xe1839c, 0xffadb7, 0xffc9bc, 0xffebcd].map(col);
  const gold = [0x9e5249, 0xde9249, 0xffbe52, 0xffdb78, 0xffedac].map(col);
  const bark = col(0x684255), lichen = col(0x4d8873);
  function point(x, y, z, c, light, flex) {
    pos.push(x, y, z);
    rgb.push(c.r * light, c.g * light, c.b * light);
    wind.push(flex);
  }
  // Connect neighbouring rings, closing the seam with the first vertex.
  function join(count, pole = 0) {
    const start = wind.length - count;
    for (let i = 0; i < count; i++) {
      const a = start + i, b = start + (i + 1) % count;
      if (pole !== -1) ix.push(a - count, b - count, a);
      if (pole !== 1) ix.push(a, b - count, b);
    }
  }
  // A tapered bough, fine hanging root, or trailing vine.
  function stem(path, color, sway = 0) {
    const tangent = V(), across = V(), up = V(), count = 5;
    for (let i = 0; i < path.length; i++) {
      const [x, y, z, width] = path[i];
      const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
      tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      // Parallel transport keeps the ribbon from twisting at a bend.
      if (!i) across.set(1, 0, 0);
      across.addScaledVector(tangent, -across.dot(tangent)).normalize();
      up.crossVectors(tangent, across);
      for (let j = 0; j < count; j++) {
        const angle = TAU * j / count, u = Math.cos(angle), v = Math.sin(angle);
        point(x + width * (across.x * u + up.x * v), y + width * (across.y * u + up.y * v),
          z + width * (across.z * u + up.z * v), color, .91 + u * .32, sway * i / (path.length - 1));
      }
      if (i) join(count);
    }
  }
  // Paint a broken edge of lighter colour along each crown.
  function tuft(x, y, z, w, h, palette, tone, spread = 1, flex = .16) {
    const count = w < 2.4 ? 5 : w < 4 ? 6 : 8, turn = random() * TAU;
    const bottom = wind.length;
    point(x, y - h * .9, z, palette[Math.max(0,tone-2)], 1, flex);
    for (let row = 1; row <= 3; row++) {
      const width = w * (row === 2 ? 1 : row === 1 ? .80 : .73);
      const c = palette[Math.min(4, tone + row - 2)];
      for (let i = 0; i < count; i++) {
        const a = turn + TAU * i / count, r = width * range(.83, 1.16);
        point(x + r * Math.cos(a), y + h * ((row - 2) * .45 + range(-.18, .18)),
          z + spread * r * Math.sin(a), c, 1 + .19 * Math.cos(a) + range(-.10, .10), flex);
      }
      if (row > 1) join(count);
    }
    const top = wind.length;
    point(x, y + h * .9, z, palette[Math.min(4,tone+2)], 1, flex);
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      ix.push(bottom, bottom + next + 1, bottom + i + 1, top + i - count, top + next - count, top);
    }
  }

  function crag(x, y, z, r, depth, long, count = 16) {
    const outline = Array.from({ length: count }, () => range(.82, 1.12));
    const tilt = range(-.42, .28), lean = range(-.38, .41);
    for (const [drop, width, paint] of [[1,0,1],[.67,.38,2],[.43,.67,1],[.18,.92,2],
      [.055,1,3],[0,.97,5],[-.048,.85,6],[-.095,0,7]]) {
      for (let i = 0; i < count; i++) {
        const a = TAU * i / count, w = r * width * outline[i] * range(.92, 1.06);
        const height = y - depth * drop * (width ? range(.81, 1.19) : 1);
        const c = paint < 5 ? stone[paint + (random() > .58 ? 1 : 0)] : leaf[paint - 5];
        point(x + (Math.cos(a) * w + depth * tilt * drop) * long, height,
          z + Math.sin(a) * w + depth * lean * drop, c, .91 + .29 * Math.cos(a) + range(-.13, .15), 0);
      }
      if (drop !== 1) join(count, drop === .67 ? -1 : width ? 0 : 1);
    }
  }

  function tree(x, y, z, size, willow) {
    const palette = willow ? gold : bloom, s = willow ? -1 : 1;
    // One twisted main trunk with two low branches silhouetted against the sky.
    const p = (a, b, c, w) => [x + (a + c * .52) * size, y + b * size, z + c * s * size, w * size];
    stem([p(0, -2, 0, 3.1), p(0, 5, -2, 1.9), p(-1, 9, 1, 1.45), p(0, 15, 2, .95), p(0, 21, 8, .5)], bark);
    for (const [a, b, c, w] of [[1, 13, -10, 6], [-4, 17, -6, 6], [3, 21, 0, 7], [-1, 25, 6, 8],
      [3, 23, 12, 7], [-3, 19, 17, 6], [-1, 14, 12, 4], [6, 17, 8, 5]]) {
      const start = b > 19 ? p(0, 14, 2, 1.02) : p(-1, 8, 0, 1.25);
      stem([start, p(a * .4, b - 5, c * .65, .72), p(a, b, c, .23)], bark);
      const [cx, cy, cz] = p(a, b, c, w);
      tuft(cx, cy, cz, w * size, w * .76 * size, palette, 2, 1.21, .35);
      for (let i = 0; i < 10; i++) {
        const ang = i * TAU / 10, rad = range(.52, .87) * w;
        const [tx, ty, tz] = p(a + rad * Math.cos(ang), b + range(-1.1, 1.7), c + rad * Math.sin(ang), 1);
        tuft(tx, ty, tz, range(1.5, 3.6) * size, range(1.1, 2.35) * size, palette, i % 3 === 0 ? 3 : 2, 1.25, .47);
        if (willow && i % 4 !== 1) {
          const len = range(.5, 1.2) * size * 12;
          stem([[tx, ty, tz, .55], [tx + .45, ty - len * .34, tz - 1.3, .46],
            [tx + 1, ty - len * .7, tz - 1, .31], [tx + .6, ty - len, tz - 2.7, .06]], palette[2 + i % 3], 1.25);
        }
      }
    }
    for (let i = 0; i < 65; i++) {
      mist.push(x + range(-8, 8), y + range(6, 25), z + range(-14, 18));
      motes.push(random(), -size, willow ? 1 : 0);
    }
  }

  function waterfall(x, y, z, side, width, length) {
    // Round the lip, split the stream into silver threads and let it
    // drift away in the same wind as the crowns.
    const base = falls.length / 3;
    for (let row = 0; row <= 20; row++) {
      const t = row / 20, fall = t * t;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8, span = (u - .5) * width * (1 - .39 * t + .47 * fall);
        falls.push(x + span + fall * 4, y - length * fall, z + side * (11 * t - 5 * fall - 1.2 * (u - .5) ** 2));
        flow.push(u, fall);
        if (i && row) {
          const a = base + row * 9 + i;
          fi.push(a - 10, a - 1, a, a - 10, a, a - 9);
        }
      }
    }
    for (let i = 0; i < 110; i++) {
      mist.push(x + range(-.5, .5) * width, y, z + side * 5 + range(-1.1, 1.1));
      motes.push(random(), length, random());
    }
  }

  function garden(x, y, z, r, depth, long, kind) {
    const side = -Math.sign(z);
    crag(x, y, z, r, depth, long, 23);
    for (let i = 0; i < 26; i++) {
      const a = TAU * i / 26, d = r * range(.72, .94), dx = d * Math.cos(a) * long, dz = d * Math.sin(a);
      const w = r * range(.12, .24);
      tuft(x + dx, y, z + dz, w, w * range(.54, .88), leaf, 2);
      if (i % 3 === 0) {
        crag(x + dx * .78, y - r * .10, z + dz * .78, w * 1.2, depth * range(.40, .88), 1, 7);
        tuft(x + dx, y + w * .5, z + dz, w * .56, w * .39, i % 2 ? bloom : gold, 2);
      }
      const len = range(.23, .84) * depth;
      stem([[x + dx * .91, y + 1, z + dz * .91, .68], [x + dx * 1.07, y - len * .28, z + dz * 1.07, .42],
        [x + dx * .93, y - len * .61, z + dz * .95, .24], [x + dx * .96 + 1.6, y - len, z + dz * .98, .04]], i % 3 ? lichen : leaf[1], .58);
      // Fingers of moss hanging over the edge, with a few pink bells.
      if (i % 2) {
        for (let k = 0; k < 4; k++) {
          const taper = 1 - k * .2;
          tuft(x + dx * (1.06 - k * .017), y - 1.7 - k * 1.68, z + dz * (1.06 - k * .017), 2.65 * taper, 2.45 * taper,
            k === 3 && i % 5 === 0 ? bloom : leaf, k % 2 + 1, 1, .18);
        }
      }
    }
    if (kind) {
      tree(x, y + 1, z - side * 4, r / 25, kind === 'willow');
      waterfall(x - r * .36, y + 1.1, z + side * r * .86, side, r * .29, y - 130);
      if (kind === 'cherry') waterfall(x + r * .51, y, z + side * r * .77, side, r * .12, y - 141);
    } else {
      // Low evergreen silhouettes on the two outer reefs.
      for (let i = 0; i < 10; i++) {
        const px = x + range(-.57, .57) * r * long, pz = z + range(-.36, .36) * r, h = range(.32, .86) * r;
        stem([[px, y, pz, .57], [px, y + h, pz, .08]], bark);
        for (let j = 0; j < 3; j++) tuft(px, y + h * (.36 + j * .24), pz, h * (.28 - j * .061), h * .36, leaf, 1 + Math.floor(j * .5), .97);
      }
    }
  }

  // The reefs sit farther out than the two trees to leave open sky
  // between their silhouettes as the camera banks past the mill.
  garden(-225, 185, -158, 25, 33, 1.43, 'cherry');
  garden(48, 217, 236, 16, 42, 1.32);
  garden(275, 197, 158, 29, 37, 1.08, 'willow');
  garden(565, 211, -198, 22, 26, 1.71);
  crag(-264, 174, -123, 7, 13, 1.14, 10);
  crag(23, 205, 218, 8, 21, 1, 9);
  crag(313, 188, 178, 9, 17, 1.15, 10);
  for (const [x, y, z] of [[-264, 174, -123], [23, 205, 218], [313, 188, 178]]) {
    tuft(x, y, z, 6.8, 2.8, leaf, 2);
    tuft(x + 2, y + 1.8, z, 3.6, 2.6, bloom, 2);
    tuft(x - 3, y + 1, z - 1, 2.6, 1.9, leaf, 3);
  }

  function geometry(vertices, indices, attributes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    if (indices) g.setIndex(indices);
    for (const [name, data, count] of attributes) g.setAttribute(name, new THREE.Float32BufferAttribute(data, count));
    return g;
  }
  const uniforms = { t:time, uFogCol:U.uFogCol, uFogSun:U.uFogSun, uSunDir:U.uSunDir };
  const islands = new THREE.Mesh(geometry(pos,ix,[['pigment',rgb,3],['wind',wind,1]]), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: horizon + `
      uniform float t;
      attribute float wind;
      attribute vec3 pigment;
      varying vec3 paint;
      varying vec3 local;
      void main(){
        vec3 p=position;
        local=position;
        float a=t*1.24+p.z*.17+p.y*.24;
        p.x+=wind*(.73*sin(a)+.24*sin(a*1.7));
        p.z+=wind*.50*cos(a*.69);
        vec4 w=modelMatrix*vec4(p,1.);
        paint=haze(w.xyz,pigment);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      varying vec3 paint,local;
      float hash(vec2 p){
        vec3 r=fract(p.xyx*vec3(.1031,.103,.0973));
        r+=dot(r,r.yzx+33.33);
        return fract((r.x+r.y)*r.z);
      }
      float dab(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      void main(){
        // Keep dabs on the model as the camera flies by. Feather the
        // smallest marks away before they slip under pixel size.
        vec2 p=vec2(local.x+local.z*.65,local.y+local.z*.27);
        float px=length(fwidth(p));
        float brush=(dab(p*vec2(.45,.87))-.5)*(1.-smoothstep(.45,1.7,px));
        float flakes=smoothstep(.52,.84,dab(p*1.25))*(1.-smoothstep(.22,.82,px));
        vec3 c=paint*(1.+brush*.36+flakes*.24);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  const ribbons = new THREE.Mesh(geometry(falls,fi,[['stream',flow,2]]),new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    vertexShader: horizon+`
      uniform float t;
      attribute vec2 stream;
      varying vec2 uvFlow;
      varying vec3 paint;
      void main(){
        uvFlow=stream;
        vec3 p=position;
        p.x+=stream.y*1.3*sin(p.y*.19+t*1.35);
        vec4 w=modelMatrix*vec4(p,1.);
        paint=haze(w.xyz,vec3(.72,1.41,1.64));
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform float t;
      varying vec2 uvFlow;
      varying vec3 paint;
      void main() {
        float u=uvFlow.x, v=uvFlow.y, shaft=smoothstep(0.,.15,min(u,1.-u));
        float phase=sqrt(v)*26.-t*6.;
        float strand=.50+.15*sin(27.*u+1.4*sin(phase*.32))+.14*sin(19.*u-phase);
        float fade=1.-smoothstep(.26+.13*sin(24.*u),.90,v);
        gl_FragColor=vec4(paint*(.87+.17*sin(phase*.75+u*6.)),strand*shaft*fade);
      }`
  }));
  const sparks = new THREE.Points(geometry(mist,null,[['drift',motes,3]]), new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      uniform float t;
      attribute vec3 drift;
      varying vec4 light;
      void main(){
        vec3 p=position;
        float water=step(0.,drift.y);
        float age=fract(drift.x+t*mix(.095,.29,water));
        float q=age*age;
        p.y-=mix(14.*age,drift.y*q,water);
        p.x+=mix(32.*age,5.*q,water)+sin(age*10.+17.*drift.x)*2.;
        p.z+=cos(age*7.+drift.z*13.)*age*5.;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float alpha=smoothstep(.15,.47,age)*(1.-smoothstep(.68,1.,age))*(1.-smoothstep(315.,740.,-eye.z));
        light=vec4(mix(mix(vec3(1.,.43,.51),vec3(1.,.82,.37),drift.z),vec3(.54,.93,1.),water),alpha*.56);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((350.+230.*drift.x)/max(1.,-eye.z),1.,5.);
      }`,
    fragmentShader: `
      varying vec4 light;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(light.rgb,light.a*max(0.,1.-dot(p,p)));
      }`
  }));
  ribbons.renderOrder = 1;
  sparks.renderOrder = 2;
  root.add(islands,ribbons,sparks);
  root.update = seconds => { time.value = seconds; };
  return root;
}
