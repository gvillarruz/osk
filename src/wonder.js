// Across the cloud line. The moon, stars and bands of light live on the
// sky sphere, so the garden islands can pass underneath them in parallax.
import * as THREE from 'three';
import { GLSL } from './gfx.js';
import { rng, V } from './util.js';
import { skyGardens } from './skyGardens.js';

const heaven = GLSL + /* glsl */`
varying vec3 vD;
uniform sampler2D tCa, tCb;
uniform float flight;

float bell(float x) { return exp(-x*x); }

// Light through a moving fold. The same fold ripples along its whole
// length. Sampling a closed path round the sphere avoids a wrap seam.
vec3 veil(vec3 d, float t) {
  float x=dot(d.xz,vec2(.51,.86)), z=dot(d.xz,vec2(.86,-.51));
  float a=x+.14*sin(4.*z+t)+.08*sin(x*6.+z*3.-t*.4);
  float h=.30+.14*sin(a*4.1+z*2.9-.7*t)+.065*sin(a*7.2+t);
  float y=d.y-h;
  float fold=vn(vec2(a*29.+z*5.-2.*t,d.y*1.1+t));
  float harp=vn(vec2(a*120.+z*30.+t*3.,d.y+t));
  float power=(.28+.62*fold+.15*harp)*smoothstep(.035,.21,d.y);
  float silk=bell((y-.045)*9.)*.55+bell(y*43.)*.28+bell((y-.16)*5.)*.26;
  vec3 tint=mix(vec3(.018,.62,.64),vec3(.33,.11,.49),smoothstep(-.3,.35,x+.35*z));
  return power*(silk*tint + vec3(.44,.19,.26)*bell((y+.050+.025*fold)*55.)*.35);
}

// A sliver of warm light around the blue shadow of a moon. Project onto
// its tangent plane so the circle stays round as the camera banks.
vec3 moon(vec3 c,vec3 d,float px) {
  vec3 sun=uSunDir;
  float facing=dot(d,sun);
  if(facing<.68) return c;
  vec3 right=normalize(cross(sun,vec3(0.,1.,0.)));
  vec2 q=vec2(dot(d,right),dot(d,cross(right,sun)))/.120;
  float r=length(q), aa=max(.004,px/.120);
  float cut=length(q-vec2(.28,.245));
  vec3 honey=vec3(1.,.57,.21);
  float edge=1.-smoothstep(1.-aa,1.+aa,r);
  float crescent=smoothstep(.995-aa,1.01+aa,cut);
  float glow=bell((r-1.)*2.1)*smoothstep(.68,1.4,cut);
  c+=honey*(.32*glow+.11*bell(r*.55));
  vec3 shade=mix(vec3(.075,.080,.31),vec3(.54,.28,.46),smoothstep(.10,1.35,cut));
  float grain=fb(q*5.+3.8);
  shade*=.8+.45*grain;
  vec3 face=mix(mix(c,shade,.78),vec3(1.95,1.30,.61)*(.91+.22*grain),crescent);
  face+=vec3(.98,.68,.45)*(.23+.6*crescent)*bell((r-.989)/(.011+aa));
  c=mix(c,face,edge);
  // A fine double ring, partly eclipsed by the moon.
  vec2 p=mat2(.937,-.349,.349,.937)*q;
  float orbit=length(vec2(p.x,p.y*4.7));
  float w=.010+aa*2.6;
  float halo=(bell((orbit-1.78)/w)+.42*bell((orbit-1.94)/w))*(.017/w);
  float silk=bell((orbit-1.84)*11.)*.14;
  c+=vec3(1.,.73,.38)*(halo+silk)*max(1.-edge,step(p.y,0.));
  return c;
}

vec3 cloudBank(sampler2D map,vec3 c,float az,float y,float lod,float light,float haze) {
  vec4 k=textureLod(map,vec2(az/6.2831853,y/.74),lod);
  vec2 n=k.xy*2.-1.;
  float shade=dot(n,vec2(.48,.76))+.34*k.z;
  vec3 cloud=mix(vec3(.20,.124,.405),vec3(.68,.31,.46),smoothstep(-.25,.48,shade));
  cloud=mix(cloud,vec3(1.,.67,.50),smoothstep(.48,.87,shade));
  cloud+=light*vec3(.32,.15,.08)*smoothstep(.18,.76,k.z);
  return mix(c,cloud,k.a*haze*(1.-smoothstep(.55,.73,y)));
}

void main() {
  vec3 d=normalize(vD);
  float t=flight*.055, h=d.y;
  float px=max(length(dFdx(d)),length(dFdy(d)));
  float az=atan(d.x,d.z), light=pow(max(0.,dot(d,uSunDir)),6.);
  float clouds=fb(d.xz*3.3+vec2(h*3.6,t*.12));
  float y=h+.075*(clouds-.5);
  vec3 dawn=mix(vec3(1.04,.51,.39),vec3(1.35,.77,.35),light);
  vec3 c=mix(dawn,vec3(.37,.18,.49),smoothstep(-.023,.19,y));
  c=mix(c,vec3(.046,.094,.34),smoothstep(.085,.35,y));
  c=mix(c,vec3(.010,.016,.12),smoothstep(.30,.85,y));
  c+=veil(d,t);
  float band=bell((h-.42+.29*d.x+.13*d.z)*5.);
  c+=band*clouds*vec3(.15,.065,.23);
  c+=light*vec3(.26,.12,.055)*bell((h-.15)*3.5);
  c=moon(c,d,px);
  if(h>-.03 && h<.55) {
    float lod=clamp(log2(max(1.,px*652.))-.45,0.,3.);
    c=cloudBank(tCa,c,az+1.33+t*.017,h*1.48,lod,light,.68);
    c=cloudBank(tCb,c,az+2.07+t*.032,h*1.66,lod,light,.94);
  }
  c=mix(dawn,c,smoothstep(-.044,.069,h));
  gl_FragColor=vec4(c,1.);
}`;

// On the reverse angle the First Moth is still with them. The threads
// and their stars share directions, even as the camera wheels round.
function firstMoth(pos, light, clock, portrait) {
  const az = -1.32 - .12 * portrait, el = .275;
  const centre = V(Math.sin(az)*Math.cos(el), Math.sin(el), Math.cos(az)*Math.cos(el));
  const right = V(-Math.cos(az), 0, Math.sin(az));
  const up = right.clone().cross(centre);
  const lines = [], edge = [];
  function star(x, y, size) {
    const p = centre.clone().addScaledVector(right, x + .16*y).addScaledVector(up, y - .16*x).normalize();
    pos.push(...p);
    light.push(.94, .84 + .16 * size, .34 + x);
    return p;
  }
  function thread(...knots) {
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i-1], b = knots[i];
      const normal = a.clone().cross(b).setLength(.003);
      for (const [p, s] of [[a,-1],[a,1],[b,1],[a,-1],[b,1],[b,-1]]) {
        lines.push(...p.clone().addScaledVector(normal, s));
        edge.push(s);
      }
    }
  }
  const head = star(0, .038, .98), heart = star(0, -.006, 1), tail = star(0, -.073, .75);
  thread(head, heart, tail);
  for (const s of [-1, 1]) {
    const tip = star(.188*s, .088, .98), notch = star(.083*s, -.014, .82);
    thread(head, star(.09*s, .079, .71), tip, star(.151*s, .016, .75), notch, heart);
    thread(notch, star(.119*s, -.061, .62), star(.063*s, -.10, .94), tail);
    thread(head, star(.024*s, .081, .57), star(.055*s, .101, .76));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  geo.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  const threads = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { flight: clock }, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      attribute float edge;
      varying float v;
      void main() {
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=.99997*gl_Position.w;
        v=edge;
      }`,
    fragmentShader: `
      varying float v;
      uniform float flight;
      void main() {
        float k=max(0.,1.-abs(v))*(.27+.06*sin(.73*flight));
        gl_FragColor=vec4(1.,.70,.40,k);
      }`
  }));
  threads.frustumCulled = false;
  return threads;
}

// A thin, irregular river of stars. Only the large lights have rays.
// Each star has a fixed direction and a slow, independent pulse.
function starlight(clock, portrait, palette) {
  const geometry = new THREE.BufferGeometry();
  const pos = [], light = [];
  const rand = rng(84);
  const threads = firstMoth(pos, light, clock, portrait);
  const moon = V().setFromSphericalCoords(1, Math.PI / 2 - palette.el, palette.az);
  for (let i = 0; i < 1220; i++) {
    const az = rand() * Math.PI * 2;
    const h = i < 630 ? .085 + .9 * rand() : .42 - .29 * Math.sin(az) - .13 * Math.cos(az) + (rand() + rand() - 1) * .20;
    const r = Math.sqrt(1 - h*h), x = r * Math.sin(az), z = r * Math.cos(az);
    if (h < .115 || x * moon.x + h * moon.y + z * moon.z > .990) continue;
    pos.push(x, h, z);
    light.push(rand(), rand() ** 6, rand());
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(light, 3));
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { flight: clock, pixelScale: { value: 1 } },
    vertexShader: `
      attribute vec3 seed;
      varying vec3 v;
      uniform float flight, pixelScale;
      void main(){
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p; gl_Position.z=p.w*.99997;
        float hero=smoothstep(.83,1.,seed.y);
        gl_PointSize=(3.+3.*seed.y+hero*14.)*clamp(projectionMatrix[1][1]*.52,.8,1.5)*mix(1.,pixelScale,hero);
        float pulse=.78+.22*sin(flight*(.66+seed.z)+seed.x*30.);
        v=vec3(seed.x,hero,(.18+seed.y*.82)*pulse*smoothstep(.105,.32,position.y));
      }`,
    fragmentShader: `
      varying vec3 v;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=length(q), k=max(0.,1.-r);
        float crosslight=pow(max(0.,1.-min(abs(q.x),abs(q.y))*10.),2.)*k*k;
        float point=exp(-r*r*mix(19.,85.,v.y))+.14*k*k+v.y*crosslight;
        gl_FragColor=vec4(mix(vec3(.64,.9,1.),vec3(1.,.78,.48),v.x),point*v.z);
      }`
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -5;
  stars.onBeforeRender = renderer => {
    stars.material.uniforms.pixelScale.value = THREE.MathUtils.clamp(renderer.domElement.height / 600, 1, 2.5);
  };
  stars.add(threads);
  return stars;
}

export function aboveClouds(g, sea, W, e, n) {
  const sky = g.sky, dome = sky.dome, old = dome.material, order = dome.renderOrder;
  const light = sky.cur, clock = { value: 0 };
  // Compose for the opening shot once. Banking, cuts and turning a
  // phone sideways must not slide the moon against the star field.
  const portrait = THREE.MathUtils.smoothstep(1.15 - g.gfx.cam.aspect, 0, .55);
  const palette = sky.clone(light);
  palette.az = 1.64 + .32 * portrait;
  palette.el = .32;
  const garden = skyGardens(W, e, n);
  const stars = starlight(clock, portrait, palette);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...sky.u, flight: clock }, vertexShader: old.vertexShader,
    fragmentShader: heaven, side: THREE.BackSide, depthWrite: false
  });
  palette.fog.set('#faafbd'); palette.fogS.set('#ffda98');
  palette.hs.set('#c1cfff'); palette.hg.set('#cc86bf'); palette.sunC.set('#ffe3af');
  palette.shaft = .08; palette.exp = .94; palette.sat = 1.11; palette.sunI = 3.1;
  sky.cur = palette;
  sky.apply(palette);
  dome.material = material;
  dome.renderOrder = 50;
  sea.m.add(garden, stars);
  const tick = g.each(dt => {
    clock.value += dt;
    garden.update(clock.value);
  });
  // Leaving midway via the scene list removes the sea without running
  // the final dive. Restore the valley lights and layer masks in both cases.
  let active = true;
  function leave() {
    if (!active) return;
    active = false;
    sea.m.removeEventListener('removed', leave);
    if (dome.material === material) {
      dome.material = old;
      dome.renderOrder = order;
    }
    if (sky.cur === palette) { sky.cur = light; sky.apply(light); }
    g.off(tick);
    sea.world(true);
    sea.m.remove(garden, stars);
    for (const group of [garden, stars]) group.traverse(m => {
      m.geometry?.dispose(); m.material?.dispose();
    });
    material.dispose();
  }
  sea.m.addEventListener('removed', leave);
  return leave;
}
