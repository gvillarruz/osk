// Sky dome, sun/moon light, chapter atmospheres, rain, lightning, cloud sea.
import * as THREE from 'three';
import { U, GLSL, tex, toon } from './gfx.js';
import { HTEX, MILL_COVER } from './terrain.js';
import { V, lerp, clamp, rng, smooth, TAU, ease } from './util.js';

// Palettes follow the swatches on the concept board, one per chapter.
export const ATMOS = {
  sunny:   { zen: '#1f78e0', mid: '#62b8f4', hor: '#c8ecf6', sunC: '#fff0c8', az: .75, el: .8, sunI: 3.7, hs: '#b4dcff', hg: '#c2bd86', hemi: 2.05, fog: '#9fd2ee', fogS: '#fff0c4', den: .00165, cl: '#ffffff', cs: '#86b4e6', amt: .6, star: 0, moon: 0, rain: 0, wind: 1, exp: 1.0, sat: 1.22, tint: '#fffdf6', bloom: .26, csh: .34, water: '#0f86b8', shallow: '#6fe0cc', mist: .1, shaft: .35 },
  golden:  { zen: '#3a86d8', mid: '#8fcbd6', hor: '#ffd48c', sunC: '#ffc47c', az: 2.0, el: .42, sunI: 4.0, hs: '#b6cdfa', hg: '#c08a4e', hemi: 1.9, fog: '#eec690', fogS: '#ffd27c', den: .0031, cl: '#fff0d4', cs: '#d89c8c', amt: .5, star: 0, moon: 0, rain: 0, wind: .8, exp: 1.02, sat: 1.2, tint: '#fff8ee', bloom: .42, csh: .22, water: '#2f8a98', shallow: '#b4d08c', mist: .38, shaft: 1 },
  rain:    { zen: '#3a3f86', mid: '#7a68c0', hor: '#f79cc8', sunC: '#e6b8f4', az: 3.0, el: .55, sunI: 2.2, hs: '#b4b4f8', hg: '#5f7f7e', hemi: 2.2, fog: '#9a86d0', fogS: '#f2a2cc', den: .0040, cl: '#dca8e2', cs: '#54489a', amt: .82, star: 0, moon: 0, rain: .75, wind: 1.3, exp: 1.05, sat: 1.26, tint: '#fdf6ff', bloom: .58, csh: .08, water: '#4b7d9c', shallow: '#a9c4de', mist: .34, shaft: .22 },
  moonlit: { zen: '#081a56', mid: '#1f55b4', hor: '#8cbcf2', sunC: '#c4deff', az: 2.75, el: .55, sunI: 2.8, hs: '#7a9ef4', hg: '#34508a', hemi: 1.75, fog: '#4c82d0', fogS: '#d0e6ff', den: .0014, cl: '#e6f0ff', cs: '#3156b4', amt: .46, star: 1, moon: 1, rain: 0, wind: 1.1, exp: 1.1, sat: 1.2, tint: '#f6f8ff', bloom: .52, csh: 0, water: '#103c8c', shallow: '#3a86d0', mist: .3, shaft: .3 },
  storm:   { zen: '#101a4a', mid: '#2b3a80', hor: '#6c72b8', sunC: '#a0b4f4', az: 2.4, el: .7, sunI: 1.8, hs: '#6f88d0', hg: '#2f4a5a', hemi: 1.95, fog: '#364a86', fogS: '#6c7cc0', den: .0054, cl: '#6c78b4', cs: '#1a2458', amt: .94, star: 0, moon: 0, rain: 1, wind: 2.4, exp: 1.14, sat: 1.2, tint: '#f4f6ff', bloom: .72, csh: 0, water: '#16266a', shallow: '#3f5aa0', mist: .2, shaft: 0 },
  // After the storm: a violet night, washed clean
  late:    { zen: '#0c1046', mid: '#37409c', hor: '#a486dc', sunC: '#cfc4ff', az: 2.95, el: .42, sunI: 2.4, hs: '#8c8cf0', hg: '#4a4a80', hemi: 1.8, fog: '#7468c8', fogS: '#d8b4f0', den: .0022, cl: '#cdb8f0', cs: '#4a429c', amt: .42, star: .95, moon: 1, rain: 0, wind: .8, exp: 1.1, sat: 1.2, tint: '#fbf6ff', bloom: .55, csh: 0, water: '#2c3a98', shallow: '#7a80d8', mist: .5, shaft: .25 },
  // With every light in it swallowed
  dread:   { zen: '#07071c', mid: '#241c5a', hor: '#8a3f86', sunC: '#a4aef0', az: 2.6, el: .5, sunI: 1.7, hs: '#525ab0', hg: '#20224a', hemi: 1.3, fog: '#2a2260', fogS: '#7c4490', den: .0024, cl: '#5a4690', cs: '#141034', amt: .74, star: .12, moon: .45, rain: 0, wind: 1.9, exp: 1.16, sat: 1.15, tint: '#f4f2ff', bloom: .7, csh: 0, water: '#0c1236', shallow: '#2c3a78', mist: .25, shaft: 0 },
  // Inside
  heart:   { zen: '#04040d', mid: '#070718', hor: '#0b0b22', sunC: '#8a90d8', az: 2.6, el: .9, sunI: .55, hs: '#3c4288', hg: '#1a1c3c', hemi: .95, fog: '#060616', fogS: '#0a0a20', den: .020, cl: '#101028', cs: '#05050f', amt: 0, star: 0, moon: 0, rain: 0, wind: .5, exp: 1.2, sat: 1.15, tint: '#f8f4ff', bloom: .75, csh: 0, water: '#0c1236', shallow: '#2c3a78', mist: 0, shaft: 0 },
  // And then every light in it given back
  // The valley with the life drunk out of it: dust hanging in the air, and a dull moon behind it
  ashen:   { zen: '#0d0c1c', mid: '#2f2c44', hor: '#8b7078', sunC: '#e6dccf', az: 2.75, el: .5, sunI: 2.35, hs: '#8e8cae', hg: '#4a423e', hemi: 1.28, fog: '#4d485a', fogS: '#927f86', den: .0021, cl: '#6c6270', cs: '#211e30', amt: .7, star: .1, moon: .55, rain: 0, wind: .55, exp: 1.12, sat: .95, tint: '#fdf8f4', bloom: .42, csh: .16, water: '#1a1a26', shallow: '#3d3b42', mist: .2, shaft: 0 },
  lanterns:{ zen: '#03051c', mid: '#0f1a5c', hor: '#6a4488', sunC: '#a8b6ff', az: 2.75, el: .55, sunI: 1.35, hs: '#5c68d0', hg: '#6a4a52', hemi: 1.20, fog: '#1d2260', fogS: '#8a5a86', den: .0013, cl: '#6e5a9c', cs: '#1c1c56', amt: .36, star: 1.5, moon: .62, rain: 0, wind: .7, exp: 1.10, sat: 1.22, tint: '#fffaf4', bloom: .52, csh: 0, water: '#0a1244', shallow: '#26327c', mist: .28, shaft: .05 },
  predawn: { zen: '#22357c', mid: '#7a70c4', hor: '#ffae9e', sunC: '#f4c4d8', az: 2.95, el: .3, sunI: 2.2, hs: '#a2aeee', hg: '#6a6078', hemi: 1.85, fog: '#a090d0', fogS: '#ffc49c', den: .0026, cl: '#f6b8c4', cs: '#6460ac', amt: .58, star: .5, moon: 0, rain: 0, wind: .8, exp: 1.07, sat: 1.22, tint: '#fff8fa', bloom: .55, csh: 0, water: '#3a5cac', shallow: '#949ae0', mist: .55, shaft: .3 },
  // The same gold with every bit of haze blown out of it. You can see all the way to the end of everything
  glory:   { zen: '#2c78de', mid: '#a4d8e6', hor: '#ffdca2', sunC: '#ffcf8a', az: 2.0, el: .42, sunI: 4.1, hs: '#c2d2fb', hg: '#c09a5e', hemi: 2.0, fog: '#dcc4cc', fogS: '#ffd9a4', den: .00105, cl: '#fff4de', cs: '#d8a0b0', amt: .52, star: 0, moon: 0, rain: 0, wind: 1.0, exp: 1.02, sat: 1.25, tint: '#fffaf2', bloom: .36, csh: .22, water: '#2486a8', shallow: '#8ccfb0', mist: .14, shaft: .8 },
  sunrise: { zen: '#3f86e6', mid: '#f3b2c0', hor: '#ffd592', sunC: '#ffd8a8', az: 2.95, el: .24, sunI: 4.0, hs: '#d6ccff', hg: '#a8a066', hemi: 2.1, fog: '#f0b6b8', fogS: '#ffd694', den: .0011, cl: '#ffeacb', cs: '#c890bc', amt: .6, star: 0, moon: 0, rain: 0, wind: .9, exp: 1.03, sat: 1.24, tint: '#fff9f2', bloom: .3, csh: .1, water: '#3a78d0', shallow: '#86c4d8', mist: .2, shaft: .7 }
};
// The same storm before the rain has started: everything black and violet, and you can see a long way
ATMOS.squall = { ...ATMOS.storm, rain: 0, wind: 2.6, den: .0036, fog: '#33427e', hemi: 2.1, moon: .15 };
// The windmill lookout faces the distant beacon. The moon stays in
// the same place as the light drains, instead of swinging across the shot.
ATMOS.outlook = { ...ATMOS.moonlit, az: 1.265, el: .203,
  zen: '#0d1042', mid: '#323b94', hor: '#e4a3a4', fog: '#665ea2', fogS: '#eca6a1',
  cl: '#b0bce8', cs: '#42408f', amt: .23, star: 1.28, shaft: .10, bloom: .42 };
ATMOS.eclipse = { ...ATMOS.dread, az: ATMOS.outlook.az, el: ATMOS.outlook.el };
// The last light over the cloud sea keeps the same bearing as the flight.
ATMOS.afterglow = { ...ATMOS.glory, el: .195, zen: '#536dc1', mid: '#ffbc99',
  hor: '#ffe4a8', sunC: '#ffca8c', fogS: '#ffcd83', fog: '#da9fb5',
  cl: '#fff3d6', cs: '#c67d91', amt: .30, bloom: .26, shaft: .09,
  openSun: 1, sunI: 3.45, hemi: 1.35, den: .00055, sat: 1.14 };
const COLS = ['zen', 'mid', 'hor', 'sunC', 'hs', 'hg', 'fog', 'fogS', 'cl', 'cs', 'tint', 'water', 'shallow'];
const parse = a => { const o = { openSun: 0, ...a }; for (const k of COLS) o[k] = new THREE.Color(a[k]); return o; };

// Summer clouds. Hundreds of soft balls are stacked into towers once, at start-up, and only their shape is kept
// (which way each bit faces, how high it sits). The sky shader lights them live, so one set serves every hour of the day.
const EH = .74; // the band of sky they cover, in sin(elevation)
function bakeClouds(r, seed, W, H, plan) {
  const R = rng(seed), rr = (a, b) => a + (b - a) * R(), P = [];
  for (const [cx, w, h, n] of plan(rr)) {
    const peaks = Array.from({ length: 2 + (R() * 3 | 0) }, (_, i) => [i ? rr(-.75, .75) : rr(-.2, .2), i ? rr(.45, .85) : 1, rr(.22, .42)]), top = u => { let m = .16 * (1 - u * u); for (const [a, b, c] of peaks) m = Math.max(m, b * Math.exp(-(((u - a) / c) ** 2))); return m * h * smooth(1.05, .8, Math.abs(u)); };
    const L = []; for (let i = 0; i < n; i++) { const u = clamp((R() + R() + R()) / 1.5 - 1, -1, 1) * 1.02, t = top(u), k = Math.sqrt(R()), y = t * k, s = lerp(.105, .035, k) * (.55 + h * 2.4) * rr(.7, 1.25); L.push([cx + u * w, Math.max(0, y - s * .35), s, (1 - k) + rr(0, .5), u, k * t / h]); }
    for (let i = 0; i < n * .8; i++) { const u = rr(-1, 1), t = top(u), s = rr(.012, .032) * (.6 + h * 1.6); L.push([cx + u * w, t * rr(.8, 1.03), s, rr(0, .55), u, t / h]); }
    L.sort((a, b) => a[3] - b[3]); for (const [x, y, s, , u, k] of L) for (const o of [-TAU, 0, TAU]) if (x + o > -.4 && x + o < TAU + .4) P.push([x + o, y, s, u, k, R()]);
  }
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(P.flatMap(p => p.slice(0, 3))), 3)); g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(P.flatMap(p => p.slice(3))), 3)); g.instanceCount = P.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 a,b;varying vec2 p;varying vec3 v,q;void main(){ p=position.xy*1.25; v=b; q=vec3(a.xy+p*a.z,a.z); vec2 w=a.xy+vec2(0.,.03)+p*a.z; gl_Position=vec4(w.x/${TAU.toFixed(6)}*2.-1.,w.y/${EH.toFixed(3)}*2.-1.,0.,1.); }`,
    fragmentShader: GLSL + `varying vec2 p;varying vec3 v,q;void main(){ vec2 s=q.xy/q.z*1.5+v.z*37.; vec2 wv=vec2(fb(s*1.4),fb(s*1.4+9.))-.5; vec2 e=p+wv*.62+(vec2(vn(s*7.),vn(s*7.+5.))-.5)*.13; float d=length(e); if(d>1.)discard; float z=sqrt(1.-d*d); vec3 n=normalize(vec3(e,z)*.72+vec3(v.x*.55,(v.y-.4)*.75,.3)); gl_FragColor=vec4(n.xy*.5+.5,clamp(v.y+e.y*.12,0.,1.),smoothstep(1.,.86,d)); }` }));
  m.frustumCulled = false; const sc = new THREE.Scene(); sc.add(m); const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping }), c0 = new THREE.Color(), a0 = r.getClearAlpha(); r.getClearColor(c0); r.setRenderTarget(rt); r.setClearColor(0x808000, 0); r.clear(); r.render(sc, new THREE.Camera()); r.setRenderTarget(null); r.setClearColor(c0, a0); g.dispose(); m.material.dispose(); return rt.texture;
}
export class Sky {
  constructor(gfx) {
    this.g = gfx; this.scene = gfx.scene;
    this.P = Object.fromEntries(Object.entries(ATMOS).map(([k, v]) => [k, parse(v)]));
    this.cur = parse(ATMOS.sunny); this.name = 'sunny';
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.camera.near = 1; s.camera.far = 260; s.bias = -.0006; s.normalBias = .06; s.radius = 3; this.shadowSize(34);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888866, 1.5); this.scene.add(this.sun, this.sun.target, this.hemi);
    const uu = this.u = { ...U, zen: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, cl: { value: new THREE.Color() }, cs: { value: new THREE.Color() }, amt: { value: .5 }, openSun: { value: 0 }, star: { value: 0 }, moon: { value: 0 }, below: { value: 0 }, tCa: { value: null }, tCb: { value: null } };
    uu.tCa.value = bakeClouds(gfx.r, 11, 4096, 512, rr => { const L = []; for (let x = 0; x < TAU; x += rr(.16, .42)) L.push([x, rr(.16, .4), rr(.05, .15), 46]); return L; });
    uu.tCb.value = bakeClouds(gfx.r, 29, 4096, 512, rr => [[.55, .40, .40, 210], [1.35, .26, .15, 80], [2.05, .52, .30, 200], [2.95, .30, .13, 80], [3.65, .46, .46, 240], [4.45, .30, .18, 90], [5.05, .50, .33, 200], [5.85, .26, .20, 90]].map(([x, w, h, n]) => [x + rr(-.1, .1), w, h, n]));
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 32), new THREE.ShaderMaterial({
      uniforms: uu, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: GLSL + SKYFN + `varying vec3 vD;uniform vec3 cl,cs;uniform float amt,star,moon,below,openSun;uniform sampler2D tCa,tCb;
        vec3 cumulus(sampler2D t,vec3 c,float az,float v,float sd,float haze,float near,float lod){ vec4 k=textureLod(t,vec2(az/6.2831853,v/0.74),lod); if(k.a<.004) return c; vec2 n=k.xy*2.-1.; float z=sqrt(max(0.,1.-dot(n,n))); float az0=az-(near>.5?1.7+uTime*.0022:uTime*.0009); float ds=atan(uSunDir.x,uSunDir.z)-az0; float sn=sin(ds); vec3 L=normalize(vec3(clamp(sn*4.,-1.,1.)*max(abs(sn),.55),.42+uSunDir.y*.7,min(.22,cos(ds)*-.75+.1))); float l=dot(vec3(n,z),L); float br=vn(vec2(az*90.,v*150.))*.5+vn(vec2(az*34.,v*60.))*.5-.5; l=l*.74+.30*k.z-.02+br*.17; vec3 q=mix(cs,mix(cs,cl,.58),smoothstep(.12,.36,l)); q=mix(q,mix(cs,cl,.88),smoothstep(.38,.52,l)); q=mix(q,cl*1.08,smoothstep(.60,.76,l)); q+=uFogSun*pow(sd,7.)*(1.-z)*.55; vec3 hz=mix(uFogCol,uFogSun,pow(sd,5.)); q=mix(q,mix(hz,hor,.35),clamp(haze+smoothstep(.16,.0,v)*.62,0.,.92)); q=mix(q,mix(mid,cs,.4),smoothstep(.7,.84,amt)*(1.-smoothstep(.86,.94,amt))*.55); q+=uFlash*(.25+.6*k.z)*vec3(.8,.85,1.2); return mix(c,q,k.a*(near>.5?1.:.9)); }
        float bil(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*(1.-abs(vn(p)*2.-1.));p=p*2.1+vec2(3.1,1.7);a*=.5;}return s;}
        float dens(float az,float el){ float H=.05+amt*.42*pow(fb(vec2(az*1.7+uTime*.0025,2.)),1.35); float n=bil(vec2(az*4.2+uTime*.006,el*6.2)); return smoothstep(.0,.16,(n*.55-.12)*amt*1.55-(el-H*.5)*2.2/(H+.25)+amt*.35-.42); }
        // The two ends of the painting meet out over the sea: near the join, each is faded into the other
        float densW(float az,float el){ float a=dens(az,el),e=smoothstep(.5,0.,3.14159265-abs(az))*.5; if(e>.002) a=mix(a,dens(az-sign(az)*6.2831853,el),e); return a; }
        void main(){ vec3 d=normalize(vD); vec3 c=skyGrad(d); float sd=max(dot(d,uSunDir),0.);
          if(star>.01){ vec2 p=vec2(atan(d.x,d.z)*40.,d.y*70.);vec2 i=floor(p),f=fract(p)-.5; float r=h21(i); float s=smoothstep(.16*r+.02,0.,length(f+vec2(h21(i+3.)-.5,h21(i+9.)-.5)*.6))*step(.72,r); c+=s*star*(.6+.4*sin(uTime*(1.+r*3.)+r*40.))*smoothstep(-.02,.35,d.y)*vec3(.9,.95,1.2)*1.3;
            float mw=fb(vec2(dot(d,vec3(.6,.5,.2))*7.,dot(d,vec3(-.4,.7,.5))*3.)); c+=star*mix(vec3(.10,.22,.55),vec3(.55,.22,.62),smoothstep(.35,.7,fb(d.xz*5.+2.)))*smoothstep(.4,.8,mw)*smoothstep(0.,.35,d.y)*.8; }
          if(moon>.01){ float m=smoothstep(.9958,.9964,sd); vec3 q=d-uSunDir; float cr=fb(q.xy*42.+4.); c=mix(c,vec3(1.25,1.28,1.2)*(.86+.24*cr),m*moon); c+=moon*vec3(.45,.6,1.)*(pow(sd,60.)*.5+pow(sd,9.)*.16); }
          else { c+=uSunCol*(smoothstep(.9990,.9996,sd)*1.6+pow(sd,220.)*.55+pow(sd,14.)*.16)*(1.-amt*.6); }
          // high wisps
          if(d.y>.02){ vec2 w=d.xz/(d.y+.18); float wi=smoothstep(.52,.86,fb(w*vec2(.7,2.1)+uTime*.004)); c=mix(c,cl,wi*.34*smoothstep(.02,.4,d.y)); }
          // painted cumulus: a hazy far bank, then the great towers in front
          float el=d.y, az=atan(d.x,d.z); float ov=smoothstep(.7,.86,amt); if(ov>.01&&el>-.06){ float a=densW(az,el)*ov; if(a>.002){ vec2 sdl=vec2(clamp(sin(atan(uSunDir.x,uSunDir.z)-az)*4.,-1.,1.),1.); float b=densW(az+sdl.x*.035,el+.045); float lit=clamp(1.-b*.82+.25*bil(vec2(az*9.,el*13.))-.12,0.,1.); lit=smoothstep(.12,.95,lit); vec3 cc=mix(cs,cl,lit); cc+=uFogSun*pow(sd,8.)*.35; cc=mix(cc,mix(uFogCol,uFogSun,pow(sd,5.)),smoothstep(.13,-.02,el)*.75); c=mix(c,cc,a*.96); c+=uFlash*a*(.3+.7*vn(vec2(az*3.,el*4.+uTime)))*vec3(.8,.85,1.2); } }
          // Measure the angular footprint before wrapping the azimuth. A
          // derivative of atan itself would blur a seam across the sky.
          vec2 pixel=max(abs(dFdx(d.xz)),abs(dFdy(d.xz)));
          float footprint=length(pixel)*652./max(.62,length(d.xz));
          float lod=clamp(log2(max(1.,footprint))-.34,0.,3.);
          if(el>-.03&&el<.72){
            float kk=.62+amt*.62;
            // Lower the painted cloud banks along the final bearing.
            // Their wind drift can continue without hiding the sun.
            if(openSun>0.){
              float side=abs(d.x*uSunDir.z-d.z*uSunDir.x);
              float gap=(1.-smoothstep(.04,.46,side))*smoothstep(.3,.8,sd);
              kk*=1.-.78*openSun*gap;
            }
            c=cumulus(tCa,c,az+uTime*.0009,el/(kk*.9),sd,.55,.0,lod);
            c=cumulus(tCb,c,az+1.7+uTime*.0022,el/kk,sd,.16,1.,lod);
          }
          c=mix(c,mix(uFogCol,uFogSun,pow(sd,5.)),smoothstep(.05,-.05,d.y)); gl_FragColor=vec4(c,1.); }`
    })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.scene.add(this.dome);

    // Rain: wrapped around the camera on the GPU.
    const n = 5200, R = rng(3), pos = new Float32Array(n * 6), seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = R(), y = R(), z = R(), s = R(); pos.set([x, y, z, x, y, z], i * 6); seed.set([s, s + 2], i * 2); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); rg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.rainU = { ...U, amt: { value: 0 }, shed: { value: new THREE.Vector4() } };
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ uniforms: this.rainU, transparent: true, depthWrite: false,
      vertexShader: GLSL + `
        attribute float seed;
        uniform float amt;
        uniform vec4 shed;
        varying float a;
        varying vec3 dropPosition;
        void main(){
          float e=step(1.5,seed),s=fract(seed);
          vec3 L=vec3(46.,30.,46.);
          vec3 v=vec3(3.2*uWind*.6,-26.-s*9.,1.);
          vec3 p=position*L+v*uTime;
          p=mod(p-cameraPosition+L*.5,L)-L*.5+cameraPosition;
          p-=e*v*.028;
          a=(1.-e*.9)*step(s,amt)*smoothstep(23.,12.,length(p.xz-cameraPosition.xz))*smoothstep(.6,2.5,length(p-cameraPosition));
          if(shed.w>.05) a*=1.-step(p.y,shed.y)*smoothstep(shed.w,shed.w*.8,length(p.xz-shed.xz));
          dropPosition=p;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      // A streak can span the eave. Clip its covered portion, leaving the
      // outdoor rain and the separate drops falling off the tiles intact.
      fragmentShader: GLSL + MILL_COVER + `
        varying float a;
        varying vec3 dropPosition;
        void main(){
          if(a<.01 || underMillRoof(dropPosition)) discard;
          gl_FragColor=vec4(mix(uFogCol,vec3(.85,.92,1.1),.55)+uFlash,a*.42);
        }` }));
    this.rain.frustumCulled = false; this.scene.add(this.rain);

    // Lightning bolt
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.6, 3.6), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.bolt.material.fog = false; this.bolt.visible = false; this.bolt.frustumCulled = false; this.scene.add(this.bolt);
    this.nextBolt = 4; this.boltOn = false; this.onThunder = null;

    // Cloud sea (chapter 4 / free roam flight)
    this.cloudU = { ...U, cl: uu.cl, cs: uu.cs, op: { value: 0 } };
    this.cloudCell = 1700 / 190;
    const cg = new THREE.PlaneGeometry(1700, 1700, 190, 190); cg.rotateX(-Math.PI / 2);
    this.cloudSea = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: this.cloudU, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: GLSL + CLOUDH + `varying vec3 wp;varying float hh;void main(){ vec4 w=modelMatrix*vec4(position,1.); hh=cH(w.xz); w.y+=hh*15.; wp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLSL + HTEX + CLOUDH + `varying vec3 wp;varying float hh;uniform vec3 cl,cs;uniform float op;void main(){ float gh=wp.y-hT(wp.xz).r; if(gh<0.)discard; float e=3.; float a=cH(wp.xz),b=cH(wp.xz+vec2(e,0.)),c=cH(wp.xz+vec2(0.,e)); vec3 n=normalize(vec3((a-b)*15./e,1.,(a-c)*15./e)); float l=dot(n,uSunDir)*.6+.4*a; l+=(fb(wp.xz*.09)-.5)*.5; vec3 k=mix(cs,cl,smoothstep(.12,.82,l)); vec3 vd=normalize(wp-cameraPosition); k+=uSunCol*pow(max(dot(reflect(vd,n),uSunDir),0.),6.)*.12+uFlash*.5; float al=smoothstep(.10,.39,a+.105*(fb(wp.xz*.05)-.5)); al*=smoothstep(3.,26.,length(wp-cameraPosition))*smoothstep(0.,7.,gh); gl_FragColor=vec4(fogged(k,wp),al*op); }` }));
    this.cloudSea.position.y = 74; this.cloudSea.visible = false; this.cloudSea.renderOrder = -2; this.scene.add(this.cloudSea);
    // Billowing puffs on top of the sea
    const pg = new THREE.PlaneGeometry(1, 1), im = this.puffs = new THREE.InstancedMesh(pg, new THREE.ShaderMaterial({ uniforms: { ...this.cloudU, map: { value: tex.puff } }, transparent: true, depthWrite: false,
      vertexShader: GLSL + 'varying vec2 vU;varying vec3 wp;varying float k;void main(){ vU=uv; vec3 c=instanceMatrix[3].xyz; float s=length(instanceMatrix[0].xyz); k=fract(c.x*.37); c.x+=sin(uTime*.05+k*9.)*6.; vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); wp=c+(r*position.x+u*position.y*.7)*s; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }',
      fragmentShader: GLSL + HTEX + 'varying vec2 vU;varying vec3 wp;varying float k;uniform sampler2D map;uniform vec3 cl,cs;uniform float op;void main(){ float a=texture2D(map,vU).a*smoothstep(0.,16.,wp.y-hT(wp.xz).r); vec3 c=mix(cs,cl,smoothstep(.15,.75,vU.y+(a-.5)*.3)); a*=op*.8*smoothstep(8.,40.,length(wp-cameraPosition)); if(a<.002)discard; gl_FragColor=vec4(fogged(c+uFlash*.3,wp),a); }' }), 230);
    const m4 = new THREE.Matrix4(), R2 = rng(8); for (let i = 0; i < 230; i++) { const a = R2() * TAU, r = 40 + Math.sqrt(R2()) * 560, s = 40 + R2() * 70; m4.makeScale(s, s, s).setPosition(60 + Math.cos(a) * r, 80 + R2() * 7, -300 + Math.sin(a) * r); im.setMatrixAt(i, m4); }
    im.frustumCulled = false; im.visible = false; im.renderOrder = -1; this.scene.add(im); this.seaOp = 0; this.seaTarget = 0;
    this.apply(this.cur);
  }
  resetWeather() {
    this.seaTarget = this.seaOp = this.cloudU.op.value = 0;
    this.cloudSea.visible = this.puffs.visible = false;
    this.boltOn = this.bolt.visible = false;
    this.boltT = U.uFlash.value = 0;
    this.nextBolt = 4;
    this.rainU.shed.value.w = 0;
    this.indoor = false;
  }
  shadowSize(s) { const c = this.sun.shadow.camera; this.shR = s; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); }
  set(name) { this.name = name; this.cur = this.clone(this.P[name]); this.tw = null; this.apply(this.cur); }
  clone(p) { const o = { ...p }; for (const k of COLS) o[k] = p[k].clone(); return o; }
  to(name, dur = 6) { this.name = name; this.tw = { a: this.clone(this.cur), b: this.P[name], t: 0, dur }; }
  apply(p) {
    const u = this.u; for (const k of ['zen', 'mid', 'hor', 'cl', 'cs']) u[k].value.copy(p[k]); u.amt.value = p.amt; u.openSun.value = p.openSun; u.star.value = p.star; u.moon.value = p.moon;
    U.uSunDir.value.set(Math.sin(p.az) * Math.cos(p.el), Math.sin(p.el), Math.cos(p.az) * Math.cos(p.el)).normalize();
    this.sun.color.copy(p.sunC); this.sun.intensity = p.sunI; this.hemi.color.copy(p.hs); this.hemi.groundColor.copy(p.hg); this.hemi.intensity = p.hemi;
    U.uSunCol.value.copy(p.sunC).multiplyScalar(p.sunI / 3.4); U.uAmb.value.copy(p.hs).multiplyScalar(p.hemi / 3.1); U.uFogCol.value.copy(p.fog); U.uFogSun.value.copy(p.fogS); U.uFogDen.value = p.den; U.uWind.value = p.wind; U.uCloudSh.value = p.csh; U.uRimCol.value.copy(p.sunC).lerp(p.hs, .4).multiplyScalar(.55); U.uWet.value = p.rain; U.uMist.value = p.mist; this.g.final.uniforms.uSunC.value.copy(p.fogS);
    this.rainU.amt.value = p.rain; this.rain.visible = p.rain > .01; const f = this.g.final.uniforms; f.uExp.value = p.exp; f.uSat.value = p.sat; f.uTint.value.copy(p.tint); this.g.bloom.strength = p.bloom;
  }
  strike(pos, big = 1) {
    const R = Math.random, pts = [], top = V(pos.x + (R() - .5) * 30, 190, pos.z + (R() - .5) * 30), seg = 14, verts = [];
    const strand = (a, b, w, n) => { let p = a.clone(); for (let i = 1; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t); if (i < n) q.add(V((R() - .5) * 14, (R() - .5) * 5, (R() - .5) * 14)); const s = w * (1 - t * .6); verts.push(p.x - s, p.y, p.z, p.x + s, p.y, p.z, q.x + s, q.y, q.z, p.x - s, p.y, p.z, q.x + s, q.y, q.z, q.x - s, q.y, q.z, p.x, p.y, p.z - s, p.x, p.y, p.z + s, q.x, q.y, q.z + s, p.x, p.y, p.z - s, q.x, q.y, q.z + s, q.x, q.y, q.z - s); if (w > .35 && R() < .4 && i > 2) strand(p, p.clone().add(V((R() - .5) * 60, -30 - R() * 26, (R() - .5) * 60)), w * .4, 5); p = q; } };
    strand(top, pos, .8 * big, seg); const g = this.bolt.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.attributes.position.needsUpdate = true; this.bolt.visible = true; this.boltT = .28; U.uFlash.value = 1.1 * big;
  }
  update(dt, focus, cam) {
    if (this.tw) { const w = this.tw; w.t = Math.min(1, w.t + dt / w.dur); const e = ease.io(w.t); for (const k in w.a) { if (COLS.includes(k)) this.cur[k].lerpColors(w.a[k], w.b[k], e); else this.cur[k] = lerp(w.a[k], w.b[k], e); } this.apply(this.cur); if (w.t >= 1) this.tw = null; }
    this.dome.position.copy(cam.position); { const v = this.sv ||= V(), s = this.g.final.uniforms.uSun.value; const f = cam.getWorldDirection(this.sw ||= V()).dot(U.uSunDir.value); v.copy(cam.position).addScaledVector(U.uSunDir.value, 200).project(cam); s.set(v.x * .5 + .5, v.y * .5 + .5, this.cur.shaft * smooth(.25, .75, f) * (this.indoor ? .3 : 1)); }
    // Quantize in the light's image plane, including vertical tracking.
    // Rounding world X/Z drifts across texels when the sun is at an angle.
    const d = U.uSunDir.value, px = 2 * this.shR / this.sun.shadow.mapSize.x;
    const right = (this.right ||= V()).crossVectors(this.sun.up, d).normalize();
    const up = (this.up ||= V()).crossVectors(d, right);
    const x = focus.dot(right), y = focus.dot(up);
    const t = this.sun.target.position.copy(focus)
      .addScaledVector(right, Math.round(x / px) * px - x)
      .addScaledVector(up, Math.round(y / px) * px - y);
    this.sun.position.copy(t).addScaledVector(d, 120);
    U.uFlash.value = Math.max(0, U.uFlash.value - dt * 3.2); if (this.bolt.visible) { this.boltT -= dt; this.bolt.material.opacity = Math.random() * .5 + .5; if (this.boltT < 0) this.bolt.visible = false; }
    if (this.boltOn) { this.nextBolt -= dt; if (this.nextBolt < 0) { this.nextBolt = 5 + Math.random() * 9; const a = Math.random() * TAU, r = 190 + Math.random() * 160; this.strike(V(focus.x + Math.cos(a) * r, 0, focus.z + Math.sin(a) * r), 1.2); const far = Math.random(); this.onThunder?.(.25 + far * .4, .5 + far); } }
    this.seaOp = lerp(this.seaOp, this.seaTarget, 1 - Math.exp(-dt * .9)); this.cloudU.op.value = this.seaOp; this.cloudSea.visible = this.puffs.visible = this.seaOp > .02;
    // Recycle whole mesh cells so the world-space cloud noise stays aligned.
    const cell = this.cloudCell;
    this.cloudSea.position.x = Math.round(cam.position.x / cell) * cell;
    this.cloudSea.position.z = Math.round(cam.position.z / cell) * cell;
  }
}
export const SKYFN = `uniform vec3 zen,mid,hor; vec3 skyGrad(vec3 d){ float y=max(d.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.26,y)); c=mix(c,zen,smoothstep(.16,.85,y)); float s=max(dot(d,uSunDir),0.); return mix(c,uFogSun,pow(s,6.)*.35*(1.-y*.5)); }`;
const CLOUDH = `float cH(vec2 p){ vec2 q=p*.0075+uTime*.004; float n=0.,a=.55; for(int i=0;i<4;i++){ n+=a*(1.-abs(vn(q)*2.-1.)); q=q*2.07+vec2(5.2,1.3); a*=.45; } return clamp(n-.12,0.,1.); }`;
