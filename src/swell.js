// The shape of rough water: swells, storm hills, standing waves, whirlpools, and one very big wave. Worked out twice, here and on the card, so things float on what you see.
import * as THREE from 'three';
import { GLSL, U } from './gfx.js';
import { clamp, lerp, hyp } from './util.js';
import { waterSrc } from './terrain.js';
export const NR = 6, NW = 3;
// ---- The shape of the water ----------------------------------------------------------------------------
// Long swells out at sea and a chop on the lake, standing waves to jump from, whirlpools, and one very big wave. The same sums are done here and on the card
export const SWELL = `uniform vec4 uP,uB,uR[${NR}],uV[${NW}],uMa; uniform vec3 uBk; uniform float uSt,uCalm;
float swell(vec2 p,out float cr){ float f=(1.-smoothstep(.74,.985,max(abs(p.x-uP.x),abs(p.y-uP.y))/max(uP.z,1.)))*uP.w; float M=mix(.17,1.,smoothstep(-292.,-332.,p.y));
  float a=.5+.5*sin(dot(p,vec2(.118,.116))+uTime*1.05),b=.5+.5*sin(dot(p,vec2(-.085,.205))+uTime*1.3+1.7); float h=(1.55*(pow(a,1.5)*2.-.85)+.55*(pow(b,1.5)*2.-.85))*M; cr=smoothstep(.80,1.,a)*M*.8; h*=1.-.86*uCalm; cr*=1.-uCalm;
  // Out in the storm the sea gets up into hills, sharp at the top and long in the trough
  if(uSt>.001){ float S=uSt*smoothstep(-352.,-398.,p.y),A=.5+.5*sin(dot(p,vec2(.071,.058))+uTime*.86),B=.5+.5*sin(dot(p,vec2(-.030,.094))+uTime*.98+2.1); float hA=pow(A,2.3),hB=pow(B,2.1); h=h*(1.-.35*S)+S*(6.6*(hA-.34)+3.0*(hB-.35)); cr=max(cr,S*(smoothstep(.62,.97,hA)*.95+smoothstep(.75,1.,hB)*.35)); }
  // The great whirlpool: a hole with the sea running round and down it
  if(uMa.w>.01){ vec2 q=p-uMa.xy; float r=length(q),a=atan(q.y,q.x); h*=1.-.80*smoothstep(uMa.z*3.1,uMa.z*1.9,r); h-=uMa.w*exp(-pow(r/uMa.z,1.5)); float g=smoothstep(uMa.z*2.6,uMa.z*1.5,r)*smoothstep(1.,7.,r); h+=.42*g*sin(a*3.+log(r+1.)*9.+uTime*3.); }
  { vec2 q=p-uB.xy; float s=dot(q,uB.zw),l=abs(dot(q,vec2(-uB.w,uB.z))),w=s>0.?uBk.y:uBk.z,k=exp(-s*s/(w*w))*smoothstep(62.,26.,l); h+=uBk.x*k; cr+=min(uBk.x*.2,1.)*(smoothstep(.90,1.,k)*.95+(s>0.?.42*smoothstep(.15,.8,k):.0)); }
  for(int i=0;i<${NR};i++){ vec2 q=p-uR[i].xy; float c=cos(uR[i].z),s=sin(uR[i].z),al=-(q.x*s+q.y*c),la=(q.x*c-q.y*s)/9.,w=al>0.?2.6:8.; float k=exp(-al*al/(w*w))*exp(-la*la*la*la); float rw=max(uR[i].w,0.); h+=rw*k; cr+=min(rw,1.)*smoothstep(.55,1.,k); }
  for(int i=0;i<${NW};i++){ float r=distance(p,uV[i].xy)/max(uV[i].z,.1); h-=uV[i].w*exp(-r*r*3.4); }
  return h*f; }`;
export class Swell {
  constructor(g) {
    this.g = g; const W = g.water, n = 124, geo = new THREE.BufferGeometry(), P = new Float32Array((n + 1) * (n + 1) * 3), ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { P[(i * (n + 1) + j) * 3] = j / n * 2 - 1; P[(i * (n + 1) + j) * 3 + 2] = i / n * 2 - 1; if (i < n && j < n) { const a = i * (n + 1) + j; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(ix);
    const v4 = k => Array.from({ length: k }, () => new THREE.Vector4()); this.R = v4(NR); this.V = v4(NW); this.B = new THREE.Vector4(0, 0, 0, 1); this.K = new THREE.Vector3(0, 11, 24); this.P = W.u.uP.value; this.P.set(0, 0, 175, 0); this.Ma = new THREE.Vector4(0, 0, 20, 0); this.St = { value: 0 };
    this.u = { ...W.u, uB: { value: this.B }, uBk: { value: this.K }, uR: { value: this.R }, uV: { value: this.V }, uLv: { value: 0 }, uMa: { value: this.Ma }, uSt: this.St, uCalm: this.Calm = { value: 0 } };
    this.m = g.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, vertexShader: GLSL + SWELL + `uniform float uLv; varying vec3 wp,vS; void main(){ vec2 s=position.xz,p=uP.xy+sign(s)*pow(abs(s),vec2(1.6))*uP.z; float c,c1,h=swell(p,c),e=.55; float hx=swell(p+vec2(e,0.),c1),hz=swell(p+vec2(0.,e),c1); vS=vec3((h-hx)/e,(h-hz)/e,c); wp=vec3(p.x,uLv+h,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader: GLSL + waterSrc() + SWELL.replace(/float swell[\s\S]*/, '') + `uniform float uLv; varying vec3 wp,vS; void main(){ float d=wp.y-bedAt(wp.xz); if(d<-.05)discard; float mr=uMa.w>.01?length(wp.xz-uMa.xy):999.; d+=smoothstep(uMa.z*2.2,uMa.z,mr)*14.; gTilt=vS.xy; gRuf=mix(1.35,.38,uCalm); vec4 c=water(wp,d,vec2(.25,.1),1.); vec2 p=wp.xz; float hi=wp.y-uLv,L=distance(wp,cameraPosition); vec3 lt=min(uAmb*.95+uSunCol*.42+.10,vec3(1.25)),vd=normalize(wp-cameraPosition); float far=smoothstep(-300.,-345.,p.y); vec2 q0=vec2(dot(p,vec2(.774,.633)),dot(p,vec2(-.633,.774)));
        // Where a wave stands up thin against the sky its light comes through, green as glass
        float face=max(dot(vS.xy,-vd.xz),0.),thin=smoothstep(.2,5.2,hi)*(.16+.84*smoothstep(.05,.60,face)); c.rgb=mix(c.rgb,fogged(vec3(.035,.34,.36)*lt*1.35,wp),thin*.62); c.rgb*=1.-.30*smoothstep(.0,-4.5,hi);
        // White water: fresh where a crest topples, then strung out down its back in long threads by the wind
        vec2 dr=vec2(uTime*.010,-uTime*.006); float cap=pow(clamp(vS.z,0.,1.),1.8)*(.30+.75*smoothstep(.30,.72,vn(p*.16+uTime*.07))),fo=foamAt(q0*vec2(.085,.048)+dr,cap*.82); float th=foamAt(q0*vec2(.022,.092)+dr*.6,(.07+.13*smoothstep(-2.,4.,hi)+.20*cap)*far*(1.-uCalm)*(.5+.8*vn(p*.05+uTime*.03)))*smoothstep(190.,60.,L); fo=max(fo,th*.62);
        float gl=smoothstep(.62,.95,vn(p*.30+vec2(-uTime*.12,uTime*.1)))*smoothstep(.45,.85,vn(p*2.1+uTime*.4))*far*(.12+.55*uCalm);
        for(int i=0;i<${NW};i++) if(uV[i].w>0.){ vec2 q=p-uV[i].xy; float r=length(q),R=uV[i].z; if(r<R*1.25){ float a=atan(q.y,q.x),k=smoothstep(R*1.2,R*.70,r),lr=log(r+.35),ph=(a*2.+lr*6.+uTime*4.2)/6.2831853; fo=max(fo,foamLod(vec2(ph,lr*.55+uTime*.1),.14+.34*(.5+.5*sin(ph*6.2831853))*smoothstep(.0,.9,r),clamp(L*.03,0.,4.))*k); c.rgb*=1.-.62*smoothstep(R*.5,0.,r); } }
        // Round and round and down: threads of foam wound into the hole, black glass between them
        if(mr<uMa.z*3.2&&uMa.w>.01){ vec2 q=p-uMa.xy; float a=atan(q.y,q.x),R=uMa.z,k=smoothstep(R*3.1,R*1.5,mr)*clamp(uMa.w/15.,0.,1.),lr=log(mr+1.),lod=clamp(log2(L*.045),0.,5.); float dk=smoothstep(R*1.25,R*.10,mr),ph=(a*3.+lr*9.+uTime*3.)/6.2831853,arm=.5+.5*sin(ph*6.2831853);
          float f1=foamLod(vec2(ph*2.,lr*.62+uTime*.05),clamp((.09+.36*arm*arm)*(1.-.25*dk)+.07*smoothstep(R*2.,R,mr),0.,1.),lod),f2=foamLod(vec2(ph*3.+.4,lr*1.1-uTime*.07),.10+.15*arm,lod);
          c.rgb=mix(c.rgb,fogged(mix(vec3(.030,.23,.27),vec3(.004,.022,.040),dk)*lt*1.3,wp),k*(.35+.60*dk)); c.rgb+=fogged(vec3(.03,.19,.20)*lt,wp)*k*(1.-dk)*arm*.45; float rim=smoothstep(R*1.7,R*1.25,mr)*smoothstep(R*.8,R*1.15,mr); c.rgb+=lt*rim*k*.05; fo=max(fo*(1.-k*.8),max(f1,f2*.55)*k*smoothstep(1.2,6.,mr)*(1.-.45*dk)); }
        c.rgb+=vec3(.02,.46,.56)*gl*smoothstep(150.,30.,L)*.50; float lum=texture2D(uLace,q0*.13+dr).b*.6+texture2D(uLace,q0*.41).b*.4; vec3 fc=mix(vec3(.42,.56,.70),vec3(1.02,1.04,1.06),smoothstep(.18,.62,lum+face*.12))*lt+uFlash*.12; vec3 ld=uLamp.xyz-wp; fc+=uLampCol*uLamp.w*.9/(1.+dot(ld,ld)*.010); c.rgb=mix(c.rgb,fogged(fc,wp),clamp(fo,0.,1.)*.92); c.a=max(c.a,max(fo*.95,smoothstep(.5,4.,hi))); gl_FragColor=c; }` }))); this.m.frustumCulled = false; this.m.renderOrder = -4; W.sea = this;
  }
  h(x, z) {
    const P = this.P, t = U.uTime.value, ss = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); }; const f = (1 - ss(.74, .985, Math.max(Math.abs(x - P.x), Math.abs(z - P.y)) / P.z)) * P.w; if (f <= 0) return 0; const M = lerp(.17, 1, 1 - ss(-332, -292, z)), a = .5 + .5 * Math.sin(x * .118 + z * .116 + t * 1.05), b = .5 + .5 * Math.sin(x * -.085 + z * .205 + t * 1.3 + 1.7); let h = (1.55 * (a ** 1.5 * 2 - .85) + .55 * (b ** 1.5 * 2 - .85)) * M * (1 - .86 * this.Calm.value);
    if (this.St.value > .001) { const S = this.St.value * (1 - ss(-398, -352, z)), A = (.5 + .5 * Math.sin(x * .071 + z * .058 + t * .86)) ** 2.3, C = (.5 + .5 * Math.sin(x * -.030 + z * .094 + t * .98 + 2.1)) ** 2.1; h = h * (1 - .35 * S) + S * (6.6 * (A - .34) + 3 * (C - .35)); }
    const O = this.Ma; if (O.w > .01) { const X = x - O.x, Z = z - O.y, r = hyp(X, Z), R = O.z; h *= 1 - .8 * (1 - ss(R * 1.9, R * 3.1, r)); h -= O.w * Math.exp(-((r / R) ** 1.5)); h += .42 * (1 - ss(R * 1.5, R * 2.6, r)) * ss(1, 7, r) * Math.sin(Math.atan2(Z, X) * 3 + Math.log(r + 1) * 9 + t * 3); }
    const B = this.B, K = this.K; if (K.x > .001) { const s = (x - B.x) * B.z + (z - B.y) * B.w, l = Math.abs(-(x - B.x) * B.w + (z - B.y) * B.z), w = s > 0 ? K.y : K.z; h += K.x * Math.exp(-s * s / (w * w)) * (1 - ss(26, 62, l)); }
    for (const r of this.R) if (r.w) { const X = x - r.x, Z = z - r.y, c = Math.cos(r.z), s = Math.sin(r.z), al = -(X * s + Z * c), la = (X * c - Z * s) / 9, w = al > 0 ? 2.6 : 8; h += Math.abs(r.w) * Math.exp(-al * al / (w * w)) * Math.exp(-(la ** 4)); } // less than nothing: somebody's back, which is really there, and not a hump of water
    for (const v of this.V) if (v.w) { const r = hyp(x - v.x, z - v.y) / v.z; h -= v.w * Math.exp(-r * r * 3.4); } return h * f;
  }
  // How the surface leans at a point, for anything floating on it
  lean(x, z, o) { const e = .8, h = this.h(x, z); return o.set(h - this.h(x + e, z), e, h - this.h(x, z + e)).normalize(); }
  at(x, z) { this.P.x = x; this.P.y = z; this.u.uLv.value = this.g.water.level; }
  end() { this.P.w = 0; this.P.z = 0; if (this.g.water.sea === this) this.g.water.sea = null; this.m.visible = false; }
}
