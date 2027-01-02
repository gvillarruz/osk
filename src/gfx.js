// Renderer, shared uniforms, painterly toon material, post-processing and mesh helpers.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from './util.js';

const u = v => ({ value: v });
export const U = { uSea: { value: 0 },
  uFloraLock: u(new THREE.Vector4(0, 0, 0, 0)),
  uTime: u(0), uWind: u(1), uPush: u(new THREE.Vector4()), uSunDir: u(new THREE.Vector3(.4, .7, .3)), uSunCol: u(new THREE.Color(1, 1, 1)),
  uFogCol: u(new THREE.Color(.7, .8, .9)), uFogSun: u(new THREE.Color(1, .9, .7)), uFogDen: u(.004), uClear: u(1), uFogBase: u(0), uFogFall: u(.012),
  uCloudSh: u(.4), uRimCol: u(new THREE.Color(1, 1, 1)), uPlayer: u(new THREE.Vector3()), uAmb: u(new THREE.Color(.5, .5, .5)),
  uHeight: u(null), uRip: u(null), uLace: u(null), uPrev: u(null), uPV: u(new THREE.Matrix4()), uSR: u(new THREE.Vector4(0, 1, 0, 0)), uLamp: u(new THREE.Vector4(0, -999, 0, 0)), uBrook: u(Array.from({ length: 6 }, () => new THREE.Vector2())), uLpP: u([0, 1, 2].map(() => new THREE.Vector4())), uLpC: u([0, 1, 2].map(() => new THREE.Vector4())), uLpD: u(new THREE.Vector4(0, 0, 1, 2)), uLpI: u(1), uLampCol: u(new THREE.Color(1, .7, .3)), uGlow: u(new THREE.Vector4(0, 0, 0, 0)), uGlowCol: u(new THREE.Color(1, .66, .30)), uFlash: u(0), uWet: u(0), uMist: u(0), uGrass: u(new THREE.Color(1, 1, 1)), uWave: u(new THREE.Vector4()), uSee: u([0, 1, 2].map(() => new THREE.Vector4())), uLow: u(0), uFA: u(new THREE.Vector4(1, 1, 1, 1)), uFB: u(new THREE.Vector4(1, 1, 1, 1)), uFocus: u(new THREE.Vector4()), uRel: u(new THREE.Vector3(18, 6, 1)), uMoth: u(new THREE.Vector4(0, 0, 1, 0)), uMothA: u(new THREE.Vector2(0, 1)), uPH: u(1080), uHead: u(new THREE.Vector4(0, -999, 0, 0)), uHdir: u(new THREE.Vector2(0, -1)), uJoy: u(new THREE.Vector2(0, 0)), uTall: u(new THREE.Vector4(0, 0, 1, 0)), uFlat: u(new THREE.Vector4(0, 0, 1, 0)),
  // The withering (blight.js). A: where dying starts, how many seconds ago, how slowly it spreads. B: the same for life coming back. K: on, and how wide each starts
  uBlA: u(new THREE.Vector4(0, 0, 0, 4)), uBlB: u(new THREE.Vector4(0, 0, -1e4, 4)), uBlK: u(new THREE.Vector4(0, 16, 16, 0))
};
// One invalid pixel (NaN or infinity) would be smeared into a black box by the glow passes. The test reads the raw bits,
// because graphics drivers are free to optimise an ordinary NaN test away.
export const SAFE = 'vec3 safe3(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return any(equal(b,uvec3(0x7f800000u)))?vec3(0.):clamp(c,0.,64.); }\n';
// A power or root of a number that has slipped a hair below zero is invalid on many graphics cards, so every shader here floors it at zero
const FLOORED = '\n#define pow(a,b) pow(max(a,0.),b)\n#define sqrt(a) sqrt(max(a,0.))\n';
export const GLSL = FLOORED + SAFE + /* glsl */`
uniform float uTime,uWind,uFogDen,uClear,uFogBase,uFogFall,uCloudSh,uFlash,uWet,uMist; uniform vec3 uSunDir,uSunCol,uFogCol,uFogSun,uRimCol,uPlayer,uAmb,uLampCol,uGrass; uniform vec4 uHead; uniform vec2 uHdir; uniform vec4 uLamp,uWave,uFA,uFB,uFocus,uMoth,uTall,uFlat,uPush,uLpD; uniform vec4 uLpP[3],uLpC[3]; uniform float uLpI; uniform vec2 uMothA,uJoy; uniform vec4 uBlA,uBlB,uBlK;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08;}
// Wind you can see: long bands that roll across the valley, pale where they press the grass down
float bump(float x){ return exp(-x*x); }
float gustAt(vec2 p){ vec2 q=vec2(dot(p,vec2(.932,.362)),dot(p,vec2(-.362,.932))); float a=vn(vec2(q.x*.085-uTime*.85,q.y*.030+uTime*.03)),b=vn(vec2(q.x*.26-uTime*1.5,q.y*.09)); return a*.72+b*.28+(uPush.w<=0.?0.:uPush.w*bump((distance(p,uPush.xy)-uPush.z)/8.)); }
float sheen(vec2 p){ return smoothstep(.52,.82,gustAt(p))*min(uWind,1.6); }
// The finale's returning colour: 1 inside the ring, and a bright band on its edge
float wave(vec2 p){ return uWave.z<=0.?0.:smoothstep(uWave.z,uWave.z-38.,distance(p,uWave.xy)+(vn(p*.06)-.5)*34.); }
float wedge(vec2 p){ if(uWave.z<=0.) return 0.; float d=distance(p,uWave.xy)+(vn(p*.06)-.5)*34.; return smoothstep(uWave.z+6.,uWave.z-8.,d)*smoothstep(uWave.z-60.,uWave.z-14.,d); }
vec3 grassTint(vec2 p){ return mix(uGrass,vec3(1.02,1.03,.92),wave(p)); }
// When the life is drunk out of the valley. Both rings run faster the wider they get, and everything is timed in seconds since the ring went by,
// so grass, flowers and leaves can each take their own moment to wither, and to come back. Ragged at the edge, like a tide
float blN(vec2 p){ return (vn(p*.045+11.)-.5)*1.7+(vn(p*.19+5.)-.5)*.8; }
float gone(vec2 p){ return uBlA.z-uBlA.w*log(1.+distance(p,uBlA.xy)/uBlK.y)-blN(p); }
float born(vec2 p){ return uBlB.z-uBlB.w*log(1.+distance(p,uBlB.xy)/uBlK.z)-blN(p)*.6; }
float dead(vec2 p,float a0,float a1,float b0,float b1){ return uBlK.x<=0.?0.:smoothstep(a0,a1,gone(p))*(1.-smoothstep(b0,b1,born(p))); }
// 1 alive, 0 gone; on the way back it shoots up, sways past its height and settles
float regrow(vec2 p,float lag){ if(uBlK.x<=0.) return 1.; float d=smoothstep(.15,1.5,gone(p)-lag*.4),b=born(p)-lag; return mix(1.,b<=0.?0.:1.-exp(-3.6*b)*cos(5.2*b),d); }
// The moment itself: the last of the glow being pulled out of things, and the first of it coming home
float ebb(vec2 p){ return uBlK.x<=0.?0.:bump((gone(p)-.25)/.42); }
float flow(vec2 p){ return uBlK.x<=0.?0.:bump((born(p)-.55)/.62)*smoothstep(0.,1.,gone(p)); }
vec3 ashen(vec3 c,float k){ float l=dot(c,vec3(.30,.56,.14)); return mix(c,l*vec3(1.02,.94,.88)*.86+vec3(.020,.018,.022),k); }
// The shadow of something with wings, sliding over the ground. x,z, half its width, how dark; then which way it is going and how far the wings are out
float mothShade(vec2 p){ if(uMoth.w<=.001) return 1.; p-=uMoth.xy; if(dot(p,p)>uMoth.z*uMoth.z*2.6) return 1.; float c=cos(uMothA.x),s=sin(uMothA.x); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)/uMoth.z; p.x=abs(p.x)/max(uMothA.y,.2);
  vec2 a=p-vec2(.46,-.20); a=vec2(.94*a.x-.34*a.y,.34*a.x+.94*a.y)/vec2(.54,.21); vec2 b=(p-vec2(.27,.16))/vec2(.29,.25),t=(p-vec2(.24,.50))/vec2(.055,.30),o=p/vec2(.075,.30); float d=min(min(length(a),length(b)),min(length(t),length(o)*1.05)); return 1.-uMoth.w*smoothstep(1.16,.86,d); }
float cloudShade(vec3 w){return (1.-uCloudSh*smoothstep(.45,.62,fb(w.xz*.011+vec2(uTime*.012,uTime*.005))))*mothShade(w.xz);}
vec3 fogged(vec3 c,vec3 w){
  vec3 r=w-cameraPosition;float d=length(r);r/=max(d,.001);
  float f=1.-exp(-pow(d*uFogDen,1.35));
  f*=mix(.35,1.,exp(-max(w.y-uFogBase,0.)*uFogFall)); f=max(f,.40*smoothstep(70.,430.,d));
  if(uMist>.001){ float mf=uMist*smoothstep(16.,120.,d)*exp(-max(w.y-6.,0.)*.11)*(.45+1.1*vn(w.xz*.017+vec2(uTime*.018,uTime*.007))); f=1.-(1.-f)*(1.-clamp(mf,0.,.75)); }
  float s=pow(max(dot(r,uSunDir),0.),5.);
  return mix(c,mix(uFogCol,uFogSun,s),clamp(f,0.,1.)*uClear);
}
`;
// Relief: walk the view ray into the height map until it meets the surface, then walk towards the sun to see whether
// something taller stands in the light. v and l point to the eye and the sun, in the texture's own directions.
export const RELIEF = /* glsl */`
uniform vec3 uRel; vec3 rlW=vec3(0.),rlN0=vec3(0.,1.,0.); float rlS=1.,rlA=1.,rlH=1.;
float rlLod(sampler2D s,vec2 dx,vec2 dy){ float S=float(textureSize(s,0).x); return max(0.,.25*log2(max(dot(dx,dx)*dot(dy,dy),1e-16)*S*S*S*S)); }
vec2 rlUv(sampler2D s,vec2 uv,vec3 v,float dep,vec2 dx,vec2 dy,float near){
  rlH=.8; if(uRel.x<.5||near<.01||v.z<.03) return uv; float lo=rlLod(s,dx,dy); rlH=textureLod(s,uv,lo).a;
  float n=ceil(mix(uRel.x,uRel.x*.4,clamp(v.z,0.,1.))*(.5+.5*near)*clamp(dep*34.,.4,1.)),st=1./n; vec2 q=-v.xy/max(v.z,.22)*dep*near*st,p=uv; float H=1.,a=rlH,pa=a,pH=1.; 
  for(int i=0;i<32;i++){ if(a>=H||float(i)>=n) break; pH=H; pa=a; H-=st; p+=q; a=textureLod(s,p,lo).a; }
  if(H<1.){ float e=pH-pa,f=a-H,k=clamp(e/max(e+f,.0001),0.,1.); p-=q*(1.-k); rlH=mix(pH,H,k); } return p; }
float rlSun(sampler2D s,vec2 uv,vec3 l,float dep,vec2 dx,vec2 dy,float near){
  if(uRel.y<.5||near<.01||l.z<.02) return 1.; vec2 q=l.xy/max(l.z,.16)*dep*(1.-rlH); float m=0.,lo=rlLod(s,dx,dy),n=max(3.,floor(uRel.y*clamp(dep*34.,.5,1.)+.5)); if(rlH>.93) return 1.;
  for(int i=1;i<=8;i++){ if(float(i)>n) break; float k=float(i)/n; k*=k; m=max(m,(textureLod(s,uv+q*k,lo).a-mix(rlH,1.,k)-.03)*(1.15-k)); } return 1.-clamp(m*7.,0.,1.)*near; }
vec3 rlTan(sampler2D s,vec2 uv,vec2 dx,vec2 dy);
// Carve one world plane. T and B are its axes, N the surface normal; returns how far the hit point slid along the plane, in metres
vec3 rlPlane(sampler2D s,vec3 P,vec3 T,vec3 B,vec3 N,float sc,float dep,float amt){ vec3 X=dFdx(vWP)*sc,Y=dFdy(vWP)*sc; vec2 dx=vec2(dot(X,T),dot(X,B)),dy=vec2(dot(Y,T),dot(Y,B)),u=vec2(dot(P,T),dot(P,B))*sc; vec3 E=cameraPosition-P,F=cross(T,B); float cd=length(E); E/=max(cd,.001); F*=dot(F,N)<0.?-1.:1.;
  float near=smoothstep(20.,8.,cd)*amt; vec2 v=rlUv(s,u,vec3(dot(T,E),dot(B,E),abs(dot(F,E))),dep,dx,dy,near); rlS=mix(1.,rlSun(s,v,vec3(dot(T,uSunDir),dot(B,uSunDir),dot(F,uSunDir)),dep,dx,dy,near),amt); vec2 d=(v-u)/sc; return T*d.x+B*d.y; }
vec3 rlBump(sampler2D s,vec3 P,vec3 T,vec3 B,float sc){ vec3 X=dFdx(vWP)*sc,Y=dFdy(vWP)*sc; vec4 t=textureGrad(s,vec2(dot(P,T),dot(P,B))*sc,vec2(dot(X,T),dot(X,B)),vec2(dot(Y,T),dot(Y,B))); vec2 n=t.rg*2.-1.; rlA=t.b; rlH=t.a; return T*n.x+B*n.y; }
const vec3 rX=vec3(1.,0.,0.),rY=vec3(0.,1.,0.),rZ=vec3(0.,0.,1.);
// Three-way carving for rocks, bark and cliffs. Weights match the way the paint is blended
vec3 rlTri(sampler2D s,vec3 N,float sc,float dep,float k){ float cd=distance(vWP,cameraPosition)/uRel.z,wx=smoothstep(.35,.65,abs(N.x)/(abs(N.x)+abs(N.z)+.001)),wy=smoothstep(.62,.9,abs(N.y)); vec3 P=vWP; rlN0=N; if(cd>95.){ vec4 t=textureLod(s,vec2(.5),20.); rlA=t.b; rlH=t.a; rlW=N; return P; }
  if(cd>20.||uRel.x<.5) ; else if(wy>.5) P+=rlPlane(s,P,rX,rZ,N,sc,dep,smoothstep(.5,.8,wy)); else if(wx>.5) P+=rlPlane(s,P,rZ,rY,N,sc,dep,smoothstep(.5,.8,wx)*(1.-wy*2.)); else P+=rlPlane(s,P,rX,rY,N,sc,dep,smoothstep(.5,.2,wx)*(1.-wy*2.));
  vec3 a=vec3(0.); float A=0.,H=0.,w=(1.-wx)*(1.-wy); if(w>.002){ a+=rlBump(s,P,rX,rY,sc)*w; A+=rlA*w; H+=rlH*w; } w=wx*(1.-wy); if(w>.002){ a+=rlBump(s,P,rZ,rY,sc)*w; A+=rlA*w; H+=rlH*w; } if(wy>.002){ a+=rlBump(s,P,rX,rZ,sc)*wy; A+=rlA*wy; H+=rlH*wy; } float fade=smoothstep(70.,95.,cd);
  if(fade>0.){vec4 avg=textureLod(s,vec2(.5),20.); A=mix(A,avg.b,fade); H=mix(H,avg.a,fade);}
  rlA=A; rlH=H; rlW=normalize(N+a*k*(1.-fade)); return P; }
vec3 rlTan(sampler2D s,vec2 uv,vec2 dx,vec2 dy){ vec4 t=textureGrad(s,uv,dx,dy); rlA=t.b; vec2 n=t.rg*2.-1.; return vec3(n,sqrt(max(1.-dot(n,n),.02))); }
`;
// Soft three-tone ramp: broad painted shadow, short transition, flat light.
const ramp = (() => {
  const n = 64, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1), s = (a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const v = .2 + .33 * s(.34, .46) + .47 * s(.52, .68);
    d.set([v * 255, v * 255, v * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();

// Anything standing between the camera and the player dissolves in a soft dither
/* somebody else standing between the lens and Tansy while you are steering her: see through them, never through her */ const PEOPLE = /^(skin|cloth|face2|hair2)/; export const PFADE = `if(uFocus.w>0.&&uFocus.w<1.5){ vec3 a=vWP-cameraPosition,b=uFocus.xyz-cameraPosition; float t=dot(a,b)/max(dot(b,b),.01),r=length(a-b*t); float k=min(1.,uFocus.w)*smoothstep(.8,1.2,length(vWP.xz-uFocus.xz))*max(smoothstep(.52,.24,r)*smoothstep(.9,.75,t)*step(0.,t),smoothstep(1.5,.7,length(a))); if(k>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))) discard; }
`;
const NOFADE = /^(osk|brolly|terrain|impostor|grass|flower|field|water|skin|cloth|face2|hair2)/, FADE = `if(uFocus.w>0.){ vec3 a=vWP-cameraPosition,b=uFocus.xyz-cameraPosition; float R0=max(1.,uFocus.w),t=dot(a,b)/max(dot(b,b),.01),r=length(a-b*t)/R0; float k=min(1.,uFocus.w)*max(smoothstep(1.15,.55,r)*smoothstep(.84,.68,t)*step(0.,t),smoothstep(1.9,.8,length(a)/R0)); if(k>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))) discard; }
`;
// Three sizes of the same plant trade places through a dither: x and y are where this one fades in and out
const LODV = `
  #ifdef USE_INSTANCING
  vLd=distance(instanceMatrix[3].xyz,uFloraLock.w == 0. ? cameraPosition : uFloraLock.xyz);
  #endif
`, LODF = `if (uFloraLock.w >= 0.) { float band=uFloraLock.w == 0. ? 3. : max(.001,uFloraLock.w); float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(smoothstep(uLod.x-band,uLod.x+band,vLd)<=n||smoothstep(uLod.y-band,uLod.y+band,vLd)>n) discard; }
`;
// Wet through. Cloth and hair go dark first in blotches and then all over; then there is a skin of water on top that throws back the sky in
// hard little lights, with threads of it running down whatever is upright. vSk is where on the thing we are, so the threads stay put on it
const WETH = 'uniform float uSoak;varying vec3 vSk;\nfloat wetK(){ return smoothstep(.0,.42,uSoak*1.42-.42*vn(vSk.xy*WSC*.9+vSk.z*WSC*.7)); }\n';
const WETC = '{ float wk=wetK(); vec3 w0=max(diffuseColor.rgb,0.); float wl=dot(w0,vec3(.3,.55,.15)); diffuseColor.rgb=mix(w0,mix(vec3(wl),w0,1.22)*(1.-WDK),wk); }\n';
const WETP = '{ float wk=wetK(); if(wk>.002){ vec3 wV=normalize(vWP-cameraPosition),wN=normalize((vec4(normal,0.)*viewMatrix).xyz); if(dot(wN,wV)>0.) wN=-wN; float up=1.-smoothstep(.55,.95,abs(wN.y)); vec2 wq=vec2((vSk.x+vSk.z*.8)*WSC*4.4,vSk.y*WSC*.55); wq.x+=.42*sin(wq.y*2.3+wq.x*.7)+.25*sin(wq.y*5.1+1.7+wq.x*1.3); float n0=vn(wq+vec2(0.,uTime*1.05)),n1=vn(wq*1.9+vec2(7.3,uTime*1.7)); float run=max(smoothstep(.66,.92,n0),smoothstep(.72,.96,n1)*.8)*up; vec3 q9=vSk*WSC*1.9; q9+=1.3*sin(q9.yzx*1.31+vec3(1.,2.6,4.1)); vec3 wB=wN+vec3(sin(q9.x+q9.z*.6),sin(q9.y*1.2+q9.x*.5),sin(q9.z+q9.y*.7))*.17*WGL+vec3(run*.25,run*.18,0.); wB=normalize(wB); vec3 wR=reflect(wV,wB); float fr=pow(1.-clamp(-dot(wV,wN),0.,1.),2.6),sk=smoothstep(.22,.62,wR.y)*.5+smoothstep(.62,.95,wR.y)*.5; vec3 sky=uAmb*.55+uFogCol*.42+uSunCol*.10; sky*=mix(vec3(1.),diffuseColor.rgb/max(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),.04),.62); outgoingLight+=sky*wk*WGL*(sk*(.09+.58*fr)+run*(.13+.22*sk)+fr*.18); float hs=smoothstep(.925,.985,dot(wR,normalize(uSunDir+vec3(0.,.35,0.)))); hs*=hs; outgoingLight+=(uSunCol*.45+.10)*hs*wk*WGL*.62; outgoingLight+=vec3(.85,.92,1.1)*uFlash*wk*WGL*(sk*.7+hs*2.); { vec3 lD=uLamp.xyz-vWP; float lq=dot(lD,lD); outgoingLight+=uLampCol*uLamp.w*smoothstep(.86,.95,dot(wR,lD/sqrt(lq+.01)))*wk*WGL*1.4/(1.+lq*.05); } } }\n';
// Lamps that come and go. If these were three's own lights, every surface in the world would have to be built again each time one of them was lit or
// left (the number of lights is part of the program), and the picture would stop while it was. So they are only numbers: 0 and 1 are round, 2 is a beam.
// What belongs to the valley goes grey with it, and by how much
const ASH = { plainw: .85, bark: .95, root: .95, rock: .9, crag: .9, seastack: .5, islerock: .8, culm: .96, plantg: 1, fern: 1, lily: 1, lotus: .9, hill: .92, islef: 1, isletuft: 1, straw: .8, homeleaf: 1, iv: 1, ivy: 1, islevine: 1, isleTop: .95, sunf: 1, plantvc: 1, tx: .5, txg: .5, hummock: 1, hidegreen: 1, hidemoss: 1, fieldWindmill: .6, linen: .5, streamer: .7, pinw: .7 };
const LAMPS = [];
export class Lamp extends THREE.Object3D {
  constructor(i, color, intensity, reach, decay, beam) { super(); Object.assign(this, { i, color: new THREE.Color(color), intensity, reach, decay }); if (beam) { this.angle = beam[0]; this.penumbra = beam[1]; this.target = new THREE.Object3D(); } LAMPS[i] = this; }
}
export function lampsU() {
  LAMPS.forEach((L, i) => { let on = L.intensity > 0; for (let o = L; o && on; o = o.parent) { on = o.visible; if (!o.parent && !o.isScene) on = false; } const c = U.uLpC.value[i], p = U.uLpP.value[i]; if (!on) { c.w = 0; return; } L.updateWorldMatrix(true, false); p.setFromMatrixPosition(L.matrixWorld); p.w = L.decay; c.set(L.color.r * L.intensity, L.color.g * L.intensity, L.color.b * L.intensity, L.reach);
    if (L.target) { const D = U.uLpD.value, t = L.target.position, x = t.x - p.x, y = t.y - p.y, z = t.z - p.z, l = Math.hypot(x, y, z) || 1; D.set(x / l, y / l, z / l, Math.cos(L.angle)); U.uLpI.value = Math.max(D.w + 1e-4, Math.cos(L.angle * (1 - L.penumbra))); } });
}
export function toon(o = {}) {
  const m = new THREE.MeshToonMaterial({
    color: o.color ?? 0xffffff, map: o.map || null, vertexColors: !!o.vc, gradientMap: ramp, side: o.side ?? THREE.FrontSide,
    alphaTest: o.alphaTest || 0, transparent: !!o.transparent, opacity: o.opacity ?? 1, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1, emissiveMap: o.emissiveMap || null,
    depthWrite: o.depthWrite ?? true
  });
  m.fog = false; m.userData.def = o; const rel = o.relief ?? (o.map && o.map.rel ? o.map : null); const lod = o.lod ? 'uniform vec2 uLod;uniform vec4 uFloraLock;varying float vLd;' : '';
  const rim = (o.rim ?? .35).toFixed(3), back = (o.back ?? 0).toFixed(3);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {}); if (rel) { s.uniforms.tRel = { value: rel.rel }; s.uniforms.uDep = { value: rel.dep * (o.deep ?? 1) }; } if (o.lod) s.uniforms.uLod = o.lod; if (o.soak) s.uniforms.uSoak = o.soak; const wsub = t => t.replace(/WSC/g, (o.wsc ?? 21).toFixed(2)).replace(/WDK/g, (o.wdk ?? .3).toFixed(3)).replace(/WGL/g, (o.wgl ?? 1).toFixed(3));
    s.vertexShader = 'varying vec3 vWP;\n' + GLSL + lod.replace('uniform vec2 uLod;', '') + (o.soak ? 'varying vec3 vSk;\n' : '') + (o.vhead || '') + '\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vnormal || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.soak ? '\n#ifdef USE_INSTANCING\nvSk=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvSk=position;\n#endif\n' : '') + (o.wind ? WIND[o.wind] : '') + (o.vert || '') + (o.lod && !o.imp ? LODV : ''))
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + (o.vskin || ''))
      .replace('#include <shadowmap_vertex>', (o.vshadow || '') + '\n#include <shadowmap_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wp4=instanceMatrix*wp4;
        #endif
        vWP=(modelMatrix*wp4).xyz;`);
    s.fragmentShader = 'varying vec3 vWP;\n' + GLSL + RELIEF + (rel ? 'uniform sampler2D tRel;uniform float uDep;' : '') + lod + (o.soak ? wsub(WETH) : '') + (o.fhead || '') + '\n' + s.fragmentShader
      .replace('#include <map_fragment>', rel ? MAPREL : '#include <map_fragment>')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (o.soft ? 'normal=normalize(vNormal);' : '') + (o.fnormal || '') + ' if(dot(rlW,rlW)>.5) normal=normalize((viewMatrix*vec4(rlW,0.)).xyz);')
      .replace('#include <color_fragment>', (o.lod ? LODF : '') + (PEOPLE.test(o.key || '') ? PFADE : NOFADE.test(o.key || '') ? '' : o.wind ? FADE.replace('smoothstep(.84,.68,t)', 'max(smoothstep(.84,.68,t),smoothstep(.99,.93,t)*smoothstep(.75,.40,r))') : FADE) + '#include <color_fragment>\n' + (o.frag || '') + (o.soak ? '\n' + wsub(WETC) : '') + '\n diffuseColor.rgb=safe3(diffuseColor.rgb);' + (ASH[o.key] ? `\n if(uBlK.x>0.) diffuseColor.rgb=ashen(diffuseColor.rgb,dead(vWP.xz,0.,1.6,.1,1.9)*${ASH[o.key].toFixed(2)});` : ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        for(int i=0;i<3;i++) if(uLpC[i].w>0.){ vec3 lL=uLpP[i].xyz-vWP; float ld=length(lL); if(ld<uLpC[i].w){ float la=ld/uLpC[i].w; la*=la; la=1.-la*la; la=la*la/max(pow(ld,uLpP[i].w),.01); if(i==2) la*=smoothstep(uLpD.w,uLpI,-dot(lL,uLpD.xyz)/max(ld,1e-4)); if(la>1e-4) reflectedLight.directDiffuse+=getGradientIrradiance(normal,(viewMatrix*vec4(lL/ld,0.)).xyz)*uLpC[i].rgb*la*diffuseColor.rgb*RECIPROCAL_PI; } }
        reflectedLight.directDiffuse*=cloudShade(vWP); if(dot(rlW,rlW)>.5){ vec3 dn=rlW-rlN0; float s0=step(-.05,dot(rlN0,uSunDir));
          reflectedLight.directDiffuse*=rlS*mix(1.,rlA,.45)*clamp(1.+dot(dn,uSunDir)*.95*s0,.45,1.4); reflectedLight.indirectDiffuse*=rlA*clamp(1.+dot(dn,normalize(uSunDir*vec3(.6,.2,.6)+vec3(0.,.8,0.)))*.75,.5,1.45); }`)
      .replace('#include <opaque_fragment>', `
        { float rv=1.-abs(dot(normalize(vViewPosition),normal));
          outgoingLight+=diffuseColor.rgb*uRimCol*smoothstep(.5,1.,rv)*${rim};
          vec3 vd=normalize(vWP-cameraPosition);
          outgoingLight+=diffuseColor.rgb*uSunCol*pow(max(dot(vd,uSunDir),0.),3.)*${back};
          outgoingLight+=diffuseColor.rgb*uFlash*.6;
          if(abs(vWP.x)<5.93&&abs(vWP.z)<4.43&&vWP.y>12.5&&vWP.y<16.17){ vec3 q=vWP-vec3(0.,15.1,0.),nW=normalize((vec4(normal,0.)*viewMatrix).xyz),dw=vec3(1.2,13.7,6.2)-vWP; float lw=dot(nW,-normalize(q))*.5+.5; outgoingLight=outgoingLight*vec3(1.02,.90,.78)*(.80+.20*lw)+diffuseColor.rgb*(vec3(.80,.50,.24)*(.16+.98*lw*lw)/(1.+dot(q,q)*.055)+vec3(.13,.20,.25)*max(dot(nW,normalize(dw)),0.)/(1.+dot(dw,dw)*.03)); } ${o.post || ''} ${o.soak ? wsub(WETP) : ''} }
        outgoingLight*=mix(.50,1.,mothShade(vWP.xz));
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', (o.noFog ? '' : 'gl_FragColor.rgb=fogged(gl_FragColor.rgb,vWP);') + ' gl_FragColor.rgb=safe3(gl_FragColor.rgb);'
        // Opaque character pixels mark the existing scene target. Coverage
        // survives MSAA resolve, without another mask texture or scene pass.
        + (PEOPLE.test(o.key || '') ? ' if(uJoy.y>.01) gl_FragColor.a=0.;' : ''));
  };
  const key = [o.key || '', o.wind || '', rim, back, o.soft ? 1 : 0, o.noFog ? 1 : 0, o.lod ? 'L' : '', rel ? 'R' : '', o.soak ? 'W' + [o.wsc ?? 21, o.wdk ?? .3, o.wgl ?? 1] : ''].join('|');
  m.customProgramCacheKey = () => key;
  return m;
}
// A texture laid out by uv: build its directions from how uv changes across the screen, then carve
const MAPREL = `
  { vec2 u0=vMapUv,dx=dFdx(u0),dy=dFdy(u0); vec3 P1=dFdx(vWP),P2=dFdy(vWP),N=normalize(cross(P1,P2)); vec3 E=cameraPosition-vWP; float cd=length(E); E/=max(cd,.001); if(dot(N,E)<0.) N=-N;
    vec3 Nv=inverseTransformDirection(normalize(vNormal),viewMatrix); if(dot(Nv,E)<-.2||dot(Nv,N)<0.) Nv=dot(Nv,N)<0.?-Nv:Nv; vec3 c1=cross(P2,N),c2=cross(N,P1); vec3 T=c1*dx.x+c2*dy.x,B=c1*dx.y+c2*dy.y; float dt=dot(P1,c1),su=max(length(T),length(B)); vec2 uv=u0; 
    if(su>1e-9&&abs(dt)>1e-12){ T*=sign(dt)/su; B*=sign(dt)/su; float near=smoothstep(20.,9.,cd); uv=rlUv(tRel,u0,vec3(dot(T,E),dot(B,E),dot(N,E)),uDep,dx,dy,near); rlS=rlSun(tRel,uv,vec3(dot(T,uSunDir),dot(B,uSunDir),dot(N,uSunDir)),uDep,dx,dy,near); vec3 n=rlTan(tRel,uv,dx,dy); rlN0=Nv; rlW=normalize(T*n.x+B*n.y+Nv*n.z); }
    diffuseColor*=textureGrad(map,uv,dx,dy); }`;
const WIND = {
  canopy: `{ vec3 wo=vec3(0.);
    #ifdef USE_INSTANCING
    wo=instanceMatrix[3].xyz;
    #endif
    float hy=1.3;
    #ifdef USE_INSTANCING
    hy=1.+clamp(position.y,0.,14.)*.12;
    #endif
    float st=uWind/(1.+max(uWind-1.2,0.)*.62); float ph=wo.x*.13+wo.z*.17+position.y*.2,a=.035*st*hy; vec2 ln=vec2(.932,.362)*(gustAt(wo.xz)-.36)*a*4.;
    transformed.x+=sin(uTime*1.3+ph)*a*1.4+ln.x; transformed.z+=cos(uTime*1.1+ph*1.2)*a*1.1+ln.y; }`,
  // Leaves: every card moves as one piece, so nothing stretches. A gust leans the whole crown over and it swings back when the gust has passed
  leaf: `{ vec3 wo=vec3(0.); float hy=1.3;
    #ifdef USE_INSTANCING
    wo=instanceMatrix[3].xyz; hy=1.+clamp(position.y,0.,14.)*.12;
    #endif
    vec3 pc=position+aC.xyz; float st=uWind/(1.+max(uWind-1.2,0.)*.62); float ph=wo.x*.13+wo.z*.17+pc.x*.32+pc.z*.27+pc.y*.18,a=.035*st*hy; vec2 ln=vec2(.932,.362)*(gustAt(wo.xz+pc.xz*.7)-.36)*a*4.6;
    transformed.x+=sin(uTime*1.3+ph)*a*1.3+sin(uTime*3.1+ph*2.3+aC.w*6.)*a*.32+ln.x; transformed.z+=cos(uTime*1.1+ph*1.2)*a+ln.y; transformed.y+=sin(uTime*2.3+ph*1.7+aC.w*9.)*a*.34-abs(ln.x)*.25; }`,
  plant: `{ vec3 wo=vec3(0.);
    #ifdef USE_INSTANCING
    wo=instanceMatrix[3].xyz;
    #endif
    float k=min(max(position.y,0.),3.); float ph=wo.x*.35+wo.z*.3;
    transformed.x+=(sin(uTime*1.7+ph)*.06+sin(uTime*4.1+ph*3.)*.02)*uWind*k; transformed.z+=cos(uTime*1.4+ph)*.05*uWind*k; }`,
  cloth: `{ float k=1.-uv.y; transformed.z+=(sin(uTime*2.6+position.x*2.)*.16+sin(uTime*4.3+position.x*5.)*.05)*k*uWind; }`
};
const outlineMat = new Map();
export function outline(mesh, w = .012, color = 0x2a1a22) {
  const k = w + ':' + color;
  if (!outlineMat.has(k)) {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }); m.fog = false;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vWP;' + GLSL + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;
        float od=length((modelViewMatrix*vec4(position,1.)).xyz); transformed+=normalize(normal)*${w.toFixed(4)}*clamp(od*.14,.5,3.);`)
        .replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vWP;' + GLSL + s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb=fogged(gl_FragColor.rgb*(uAmb*1.2+uSunCol*.25),vWP);');
    };
    m.customProgramCacheKey = () => 'ol' + k; outlineMat.set(k, m);
  }
  const o = new THREE.Mesh(mesh.geometry, outlineMat.get(k)); o.castShadow = false; mesh.add(o); return mesh;
}

export const tex = {};
export function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Geometry helpers ---------------------------------------------------------
export function paint(geo, c, fn) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c), t = new THREE.Color(), p = geo.attributes.position;
  for (let i = 0; i < n; i++) { t.copy(k); if (fn) fn(t, p.getX(i), p.getY(i), p.getZ(i), i); a[i * 3] = t.r; a[i * 3 + 1] = t.g; a[i * 3 + 2] = t.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
export function place(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); const c = geo.attributes.aC; if (c) { for (let i = 0; i < c.count; i++) { S.set(c.getX(i), c.getY(i), c.getZ(i)).applyMatrix4(M).sub(P); c.setXYZ(i, S.x, S.y, S.z); } } return geo.applyMatrix4(M); }
export const merge = list => {
  const C = list.some(x => x.attributes.aC), g = list.map(x => { let y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color', 'aC'].includes(k)) y.deleteAttribute(k); if (C && !y.attributes.aC) y.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(y.attributes.position.count * 4), 4)); if (!y.attributes.color) paint(y, 0xffffff); if (!y.attributes.uv) y.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(y.attributes.position.count * 2), 2)); return y; });
  return mergeGeometries(g);
};
export const box = (w, h, d, c) => paint(new THREE.BoxGeometry(w, h, d), c ?? 0xffffff);
export const cyl = (a, b, h, n = 12, c, open) => paint(new THREE.CylinderGeometry(a, b, h, n, 1, !!open), c ?? 0xffffff);
export const ball = (r, c, w = 16, h = 12) => paint(new THREE.SphereGeometry(r, w, h), c ?? 0xffffff);
export const tube = (pts, r, c, seg = 20, rad = 8, taper) => {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, r, rad, false);
  if (taper) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const c0 = curve.getPointAt(i / seg), k = taper(i / seg); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; v.fromBufferAttribute(p, q).sub(c0).multiplyScalar(k).add(c0); p.setXYZ(q, v.x, v.y, v.z); } } g.computeVertexNormals(); }
  return paint(g, c ?? 0xffffff);
};
export function mesh(geo, mat, cast = true, recv = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
// A glow is a flat card facing the camera, and water would slice it off in a straight line. So the part of it that hangs below
// the water is leaned towards the eye until it lies along the top: it looks the same, and nothing cuts it
const OVER = m => { m.onBeforeCompile = s => { s.uniforms.uSea = U.uSea; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uSea;\nvoid main() {').replace('gl_Position = projectionMatrix * mvPosition;', `gl_Position = projectionMatrix * mvPosition;
    { vec3 wo = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz; float up = cameraPosition.y - uSea; if (wo.y < uSea && up > .3 && (modelMatrix * vec4(0., 0., 0., 1.)).y > uSea - .5) { vec4 q = projectionMatrix * vec4(mvPosition.xyz * clamp(up / (cameraPosition.y - wo.y), .02, 1.), 1.); gl_Position.z = q.z / q.w * gl_Position.w; } }`); }; m.customProgramCacheKey = () => 'over'; return m; };
// The card is cut into strips, so that only the strips below the water lean. All in one piece, its whole face tipped forward and lay across whoever was standing in front of it
let CARD = null; const card = () => { if (CARD) return CARD; const N = 12, p = [], u = [], ix = []; for (let i = 0; i <= N; i++) { const y = i / N; p.push(-.5, y - .5, 0, .5, y - .5, 0); u.push(0, y, 1, y); if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } } CARD = new THREE.BufferGeometry(); CARD.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); CARD.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); CARD.setIndex(ix); return CARD; };
export function glowSprite(color, size, op = .8) { const s = new THREE.Sprite(OVER(new THREE.SpriteMaterial({ map: tex.glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }))); s.geometry = card(); s.material.fog = false; s.scale.setScalar(size); return s; }

// A small copy of the picture just drawn, with the distance of every point beside its colour. The lake looks into it for its reflections
class Keep {
  constructor(g, div) {
    Object.assign(this, { g, div, enabled: true, needsSwap: false, clear: false, renderToScreen: false }); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tZ: { value: null }, uNF: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SAFE + 'uniform sampler2D tC;uniform highp sampler2D tZ;uniform vec2 uNF;varying vec2 vUv;void main(){ float z=texture2D(tZ,vUv).r; gl_FragColor=vec4(min(safe3(texture2D(tC,vUv).rgb),vec3(5.)),min(uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)),6e4)); }' }));
  }
  setSize(w, h) { this.rt.setSize(Math.max(4, w / this.div | 0), Math.max(4, h / this.div | 0)); }
  render(r, wb, rb) { const c = this.g.cam, m = this.q.material.uniforms; if (!this.g.mirror || !rb.depthTexture) { U.uSR.value.x = 0; return; } m.tC.value = rb.texture; m.tZ.value = rb.depthTexture; m.uNF.value.set(c.near, c.far); const old = r.getRenderTarget(); r.setRenderTarget(this.rt); this.q.render(r); r.setRenderTarget(old); U.uPV.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uPrev.value = this.rt.texture; U.uSR.value.x = this.g.steps; }
  dispose() { this.rt.dispose(); this.q.material.dispose(); this.q.dispose(); }
}
// Renderer + post ----------------------------------------------------------
// Additive lights share the depth of the surface behind them. At six
// focus distances the background is already well out of focus. Treat it
// as one layer so a mountain edge cannot split a moth's glow. Keep the
// actual distances for the blur radius and the near-focus silhouette.
const LENS_LAYERS = `
  uniform vec4 uLens;
  float lensLayer(float z){ return min(z,6.*uLens.y); }
  float layerWeight(float layer, float z){
    float edge=max(.05,layer*.12);
    return 1.-smoothstep(edge,2.*edge,abs(lensLayer(z)-layer));
  }
`;
// A third-size copy of the finished picture for the lens blur: every spot in it is the average of nine, with its distance beside it. Blurring this one
// turns a tiny light into a soft round glow. Blurring the full-size picture leaves a cluster of dots
class Soft {
  constructor(g) {
    Object.assign(this, { g, enabled: true, needsSwap: false, clear: false, renderToScreen: false }); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tC: u(null), tZ: u(null), uLens: u(null), uE: u(new THREE.Vector2()) },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: SAFE + LENS_LAYERS + `
        uniform sampler2D tC;
        uniform highp sampler2D tZ;
        uniform vec2 uE;
        varying vec2 vUv;
        float zz(vec2 p){
          return uLens.z*uLens.w/(uLens.w-texture2D(tZ,p).r*(uLens.w-uLens.z));
        }
        void main(){
          float z=zz(vUv),layer=lensLayer(z),w=0.;
          vec3 s=vec3(0.);
          for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){
            vec2 p=vUv+vec2(i,j)*uE;
            float k=layerWeight(layer,zz(p));
            s+=min(safe3(texture2D(tC,p).rgb),vec3(4.))*k;
            w+=k;
          }
          gl_FragColor=vec4(s/w,layer);
        }`
    }));
  }
  setSize(w, h) { this.rt.setSize(Math.max(4, w / 3 | 0), Math.max(4, h / 3 | 0)); this.q.material.uniforms.uE.value.set(1.6 / w, 1.6 / h); }
  render(r, wb, rb) { const F = this.g.final.uniforms, L = F.uLens.value, m = this.q.material.uniforms; if (L.x < .01 || !rb.depthTexture) return; m.tC.value = rb.texture; m.tZ.value = rb.depthTexture; m.uLens.value = L; const old = r.getRenderTarget(); r.setRenderTarget(this.rt); this.q.render(r); r.setRenderTarget(old); F.tSoft.value = this.rt.texture; }
  dispose() { this.rt.dispose(); this.q.material.dispose(); this.q.dispose(); }
}
export class Gfx {
  constructor(el) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .12, 1600);
    this.grade = {
      uniforms: { tDiffuse: u(null), uExp: u(1), uSat: u(1.1), uTint: u(new THREE.Color(1, 1, 1)), uVig: u(.35), uT: u(0), uRes: u(new THREE.Vector2(1, 1)), uPaint: u(1), uCrisp: u(0), uCon: u(.10), uSun: u(new THREE.Vector3(.5, .5, 0)), uSunC: u(new THREE.Color(1, .9, .7)), tDepth: u(null), uLens: u(new THREE.Vector4(0, 5, .12, 1600)), uDread: u(0), tSoft: u(null), uDrain: u(0), uAsh: u(0), uSpk: u(new THREE.Vector4(0, 0, 0, 0)), uPool: u(Array.from({ length: 12 }, () => new THREE.Vector4(0, -999, 0, 0))), uIVP: u(new THREE.Matrix4()), uHasZ: u(1) },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: SAFE + LENS_LAYERS + `uniform sampler2D tDiffuse; vec3 tap(vec2 p){ return safe3(texture2D(tDiffuse,p).rgb); } float dh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float dn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+vec2(1,1)),f.x),f.y); } uniform float uDread,uExp,uSat,uVig,uT,uPaint,uCrisp,uCon;uniform vec3 uTint,uSun,uSunC;uniform vec2 uRes;uniform highp sampler2D tDepth;uniform sampler2D tSoft;uniform float uDrain,uHasZ,uAsh;uniform vec4 uSpk,uPool[12];uniform mat4 uIVP;varying vec2 vUv;
        float cz(float z){
          float f=uLens.y;
          return clamp((z>f?.9:1.15)*(abs(z-f)-f*.10)/max(z,.3),0.,1.)*uLens.x;
        }
        vec3 lens(vec2 uv,vec3 c0,float actor){
          float z=uLens.z*uLens.w/(uLens.w-texture2D(tDepth,uv).r*(uLens.w-uLens.z));
          float R=cz(z);
          // A sharp foreground must not gather distant bokeh or nearer
          // grass. Keep the existing sample budget for out-of-focus areas.
          if(R<.015 || actor>.98) return c0;
          vec4 centre=texture2D(tSoft,uv);
          float layer=lensLayer(z);
          float centreWeight=layerWeight(layer,centre.a);
          vec3 s=mix(c0,min(centre.rgb,vec3(3.)),smoothstep(.12,.4,R)*centreWeight);
          float w=1.,px=uRes.y*.0125;
          float a0=6.2832*fract(52.98*fract(dot(floor(uv*uRes),vec2(.0671,.00584))))*.16;
          for(int i=1;i<30;i++){
            float a=a0+float(i)*2.39996,r=sqrt(float(i)/30.);
            vec2 q=uv+vec2(cos(a),sin(a))*r*px/uRes;
            vec4 T=texture2D(tSoft,q);
            // Filter the bounded layer as well, so interpolating the
            // sky with a nearby face cannot bleed skin into the sky.
            float radius=mix(min(cz(T.a),R),R,smoothstep(5.*uLens.y,6.*uLens.y,T.a));
            float k=smoothstep(r-.12,r+.04,radius);
            k*=layerWeight(layer,T.a);
            vec3 t=min(T.rgb,vec3(3.));
            k*=1.+dot(t,vec3(.25));
            s+=t*k;
            w+=k;
          }
          return mix(c0,s/w,smoothstep(.015,.12,R)*(1.-actor));
        }
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        // Adjacent quadrants share their centre and axes. Read each pixel
        // once and blend by variance so nearby patches don't swap on a pan.
        vec3 kuw(vec2 uv,vec3 centre){
          vec2 px=1.35/uRes;
          vec3 axis[4],square[4];
          for(int i=0;i<4;i++){
            vec2 d=px*(i==0?vec2(-1,0):i==1?vec2(1,0):i==2?vec2(0,-1):vec2(0,1));
            vec3 a=min(tap(uv+d),vec3(4.)),b=min(tap(uv+2.*d),vec3(4.));
            axis[i]=a+b; square[i]=a*a+b*b;
          }
          vec3 c=min(centre,vec3(4.)),sum=vec3(0.);
          float weight=0.;
          for(int q=0;q<4;q++){
            int x=q%2,y=2+q/2;
            vec2 d=px*vec2(x==0?-1.:1.,y==2?-1.:1.);
            vec3 m=c+axis[x]+axis[y],s=c*c+square[x]+square[y];
            for(int i=1;i<=2;i++)for(int j=1;j<=2;j++){
              vec3 t=min(tap(uv+d*vec2(i,j)),vec3(4.)); m+=t;s+=t*t;
            }
            m/=9.; s=abs(s/9.-m*m);
            float w=.001/(.001+s.r+s.g+s.b); w*=w;
            weight+=w; sum+=m*w;
          }
          return sum/weight;
        }
        void main(){
          vec4 centre=texture2D(tDiffuse,vUv);
          vec3 c=safe3(centre.rgb);
          float actor=(1.-smoothstep(.01,.97,centre.a))*smoothstep(.5,.85,uDrain);
          if(uPaint>.5){ float z=texture2D(tDepth,vUv).r; z=uLens.z*uLens.w/(uLens.w-z*(uLens.w-uLens.z)); float k=mix(.16,.70,smoothstep(3.5,15.,z)); c=mix(c,kuw(vUv,c),k); } if(uCrisp>.01){ vec2 e=.9/uRes; vec3 s=(tap(vUv+vec2(e.x,0.))+tap(vUv-vec2(e.x,0.))+tap(vUv+vec2(0.,e.y))+tap(vUv-vec2(0.,e.y)))*.25,d=c-s; float m=max(max(abs(d.r),abs(d.g)),abs(d.b)); c=max(c+d*uCrisp/(1.+m*5.),0.); } if(uLens.x>.01) c=lens(vUv,c,actor);
          if(uSun.z>.004&&uLens.y>0.){ vec2 st=(uSun.xy-vUv)/15.,q=vUv+st*h(floor(vUv*uRes)+.5); float ac=0.,w=1.; for(int i=0;i<14;i++){ vec2 e=(q-uSun.xy)*vec2(uRes.x/uRes.y,1.); float b=dot(min(tap(clamp(q,.002,.998)),vec3(2.)),vec3(.36,.5,.14)); ac+=smoothstep(.55,1.15,b)*smoothstep(.85,.05,length(e))*w; w*=.95; q+=st; } c+=uSunC*min(ac,4.2)*.075*uSun.z; }
          c*=uExp*uTint; float l=dot(c,vec3(.2126,.7152,.0722)); float mxc=max(c.r,max(c.g,c.b)),mnc=min(c.r,min(c.g,c.b)); c=max(mix(vec3(l),c,uSat+.22*(1.-(mxc-mnc)/max(mxc,.001))),0.);
          // In the last few metres of the colour wash, use the actual
          // silhouette. A small sphere would relight grass under her feet.
          if(uDrain>.002){
            float wm=clamp((c.r-c.b*1.7)*2.,0.,1.)*clamp((c.r-c.g*1.12)*6.,0.,1.)*smoothstep(.62,1.2,c.r);
            float rr=uSpk.w;
            float in1=clamp(1.15-uDrain,0.,1.);
            if(uHasZ>.5){
              float dz=texture2D(tDepth,vUv).r;
              vec4 w=uIVP*vec4(vUv*2.-1.,dz*2.-1.,1.);
              w.xyz/=w.w;
              float n=dn(w.xz*.55+w.y*.4)*.6+dn(w.xz*2.3-w.y*1.7)*.4;
              in1=0.;
              float e=0.;
              if(rr>.02){
                vec3 q=(w.xyz-uSpk.xyz)*vec3(1.,.8,1.);
                float d=length(q)/rr+(n-.5)*.42;
                float wash=smoothstep(1.10,3.4,rr);
                float onActor=actor*(1.-smoothstep(.72,1.10,length(q)));
                in1=mix(onActor*smoothstep(.02,.44,rr),1.-smoothstep(.62,1.,d),wash);
                e=(1.-smoothstep(0.,.16,abs(d-.93)))*wash;
              }
              for(int i=0;i<12;i++){
                vec4 P=uPool[i];
                if(P.w<.05) continue;
                float d=length((w.xyz-P.xyz)*vec3(1.,.7,1.))/P.w+(n-.5)*.42;
                in1=max(in1,1.-smoothstep(.62,1.,d));
                e=max(e,1.-smoothstep(0.,.16,abs(d-.93)));
              }
              c*=1.+e*step(dz,.99999)*.10*uDrain;
            }else{
              in1=max(in1,actor*smoothstep(.02,.44,rr)*(1.-smoothstep(1.10,3.4,rr)));
            }
            float lg=dot(c,vec3(.27,.58,.15));
            vec3 gy=vec3(lg)*vec3(.90,.965,1.09)*mix(1.,.86,uDrain);
            gy=mix(gy,vec3(.40,.43,.47)*.62,.10*uDrain);
            c=mix(c,gy,uDrain*(1.-in1)*(1.-.75*wm));
          }
          // Near the First Moth the colour runs out of things, all but what is lit by a flame, and the dark comes in from the sides like smoke
          if(uDread>.002){ float lg=dot(c,vec3(.3,.55,.15)),wm=clamp((c.r-c.b)*2.2,0.,1.); c=mix(c,vec3(lg)*vec3(.72,.62,1.08),uDread*.58*(1.-wm)); vec2 q=(vUv-.5)*vec2(1.,.92); float a=atan(q.y,q.x),s=dn(vec2(cos(a),sin(a))*2.4+vec2(uT*.13,-uT*.21))*.6+dn(q*9.+vec2(-uT*.3,uT*.24))*.4; float e=smoothstep(.30,.74,length(q)+(s-.5)*.34); c*=1.-uDread*e*.93; c+=vec3(.010,.008,.030)*uDread*e; }
          { float gn=clamp((c.g-c.b)*2.2,0.,1.)*clamp((c.g-c.r*.82)*4.,0.,1.); float gl=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(gl)*vec3(.70,1.06,.36)+c*vec3(.14,.06,.10),gn*smoothstep(.30,.95,c.g)*.55); }
          float pk=max(c.r,max(c.g,c.b)); { float hot=smoothstep(1.1,3.6,pk); vec3 wm=mix(vec3(1.,.97,.9),uSunC/max(uSunC.r,max(uSunC.g,uSunC.b)),.55); c=mix(c,vec3(1.1+.22*log(max(pk,1.)))*wm,hot*.8); } vec3 k=.62+.38*(1.-exp(-max(c-.62,0.)/.38)); c=mix(c,k,step(.62,c));
          // The last wave takes colour from the whole landscape, including
          // sky, reflections, lit windows, bloom and the balcony underfoot.
          // The existing character mask also works without a depth texture.
          if(uAsh>.001){
            float scenery=smoothstep(.01,.97,centre.a);
            float grey=dot(c,vec3(.27,.58,.15));
            c=mix(c,vec3(grey),uAsh*scenery);
          }
          vec2 q=vUv-.5; c*=1.-uVig*smoothstep(.25,.95,length(q*vec2(1.,.86))*1.25);
          c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
          c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),uCon); c+=(h(floor(vUv*uRes*.5)+.5)-.5)*.014; gl_FragColor=vec4(c,1.); }`
    };
    this.setQuality('high');
  }
  setQuality(q) {
    this.q = q; const r = this.r, dpr = window.devicePixelRatio || 1;
    // A phone's screen is small and very fine: it wants sharp pixels and firm colour far more than brushwork, which only smears faces at that size
    const ph = this.phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 620;
    this.base = (ph ? { low: Math.min(1.2, dpr), med: Math.min(1.6, dpr), high: Math.min(2.1, dpr) } : { low: Math.min(1, dpr) * .8, med: Math.min(1.25, dpr), high: Math.min(1.75, dpr) })[q]; this.scale = this.base * (this.adapt ??= 1);
    U.uRel.value.set(...{ low: [0, 0, .32], med: [12, 5, 1], high: [20, 7, 1] }[q]); r.shadowMap.autoUpdate = q !== 'low'; this.half = q === 'low'; this.fr = 0; const samples = { low: ph ? 2 : 0, med: 2, high: 4 }[q];
    this.composer?.dispose();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); if (q !== 'low') rt.depthTexture = new THREE.DepthTexture(4, 4);
    this.composer = new EffectComposer(r, rt); this.composer.addPass(new RenderPass(this.scene, this.cam)); this.keep?.dispose(); this.keep = null; U.uSR.value.x = 0; this.mirror ??= true; if (q !== 'low') { this.steps = q === 'high' && !ph ? 20 : 15; this.composer.addPass(this.keep = new Keep(this, ph ? 3 : 2.5)); }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .75, .82); { const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = SAFE + hp.fragmentShader.replace(/vec4 texel = texture2D\( ?tDiffuse, vUv ?\);/, 'vec4 texel = vec4(safe3(texture2D(tDiffuse,vUv).rgb),1.);'); }
    // Keep additive bloom in RGB without adding its glow to the coverage channel.
    Object.assign(this.bloom.blendMaterial, {
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
    });
    this.composer.addPass(this.bloom);
    this.soft?.dispose(); this.soft = null; if (q !== 'low') this.composer.addPass(this.soft = new Soft(this));
    const keep = this.final?.uniforms; this.final = new ShaderPass(this.grade); if (keep) for (const k in keep) if (k !== 'tDiffuse') this.final.uniforms[k].value = keep[k].value;
    this.final.uniforms.uPaint.value = q === 'low' || ph ? 0 : 1; this.final.uniforms.uHasZ.value = q === 'low' ? 0 : 1; this.final.uniforms.uCrisp.value = ph ? .55 : q === 'low' ? .35 : .12; this.final.uniforms.uCon.value = ph ? .34 : .16; this.composer.addPass(this.final); this.resize();
  }
  rescale() { this.scale = this.base * this.adapt; this.resize(); }
  // The lake samples the previous picture. A cut or resize invalidates
  // both that picture and the half-rate shadow map on low settings.
  invalidateView() {
    U.uSR.value.x = U.uSR.value.y = 0;
    this.r.shadowMap.needsUpdate = true;
  }
  resize() {
    this.invalidateView();
    const w = window.innerWidth, h = window.innerHeight; this.r.setPixelRatio(this.scale); this.r.setSize(w, h, false);
    this.composer.setPixelRatio(this.scale); this.composer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.final.uniforms.uRes.value.set(w * this.scale, h * this.scale);
  }
  // Focus on what a scene is looking at; amount 0 is a deep, sharp picture
  focus(dist, amount) { const L = this.final.uniforms.uLens.value; L.x = this.q === 'low' ? 0 : amount; L.y = Math.max(.4, dist); L.z = this.cam.near; L.w = this.cam.far; }
  render(dt) { this.r.info.reset(); lampsU(); if (this.half && this.fr++ % 2 === 0) this.r.shadowMap.needsUpdate = true;
    if (U.uSR.value.x > 0) U.uSR.value.y = Math.min(1, U.uSR.value.y + dt * 8);
    this.final.uniforms.uT.value += dt; this.final.uniforms.tDepth.value = this.composer.readBuffer.depthTexture; U.uPH.value = this.composer.readBuffer.height; this.composer.render(dt); }
}
