// Hair, built the way it is drawn: a soft base shape with a few broad, curving pieces laid over it. Each piece
// hugs the head, swells, and tapers to a flicked tip that can part in two. Ink runs along the edges and with the flow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, TAU, clamp, lerp, col, smooth, rng } from './util.js';
const PI = Math.PI;
// The angular displacement of the free ends follows the actual head bone.
// Integrating a constant angular speed over dt keeps the same delay at low fps.
export class HairTurn {
  previous = new THREE.Quaternion();
  delta = new THREE.Quaternion();
  ready = false;
  step(out, head, dt) {
    const d = this.delta.copy(head).invert().multiply(this.previous);
    this.previous.copy(head);
    // Do not turn a cut, camera reset or newly visible actor into an impulse.
    if (!this.ready || dt <= 0 || Math.abs(d.w) < .925) {
      this.ready = true;
      return out.set(0, 0, 0);
    }
    const k = -Math.expm1(-11 * dt);
    const scale = (d.w < 0 ? -1 : 1) * .98 * k / (11 * dt);
    return out.multiplyScalar(1 - k)
      .set(out.x + d.x * scale, out.y + d.y * scale, out.z + d.z * scale)
      .clampLength(0, .18);
  }
}

// lk: which piece, how freely it swings, across it, along it
// Locks share the motion of the head at their roots. Bend into the
// slipstream over their length, with a little more delay at the tips.
export const HV = `{
  float along=clamp(lk.y,0.,1.);
  float freeEnd=along*along*(1.55-.55*along);
  float tail=smoothstep(-.065,.095,position.z);
  // Adjacent locks share a wave. Keep the root of each split in phase
  // with its parent and let the ends respond independently.
  // The heavier curls rise first. Let the thinner ends take a slightly
  // longer path as the wave travels outwards. Both passes share this bend.
  float wave=position.x*6.5+position.z*8.;
  float gust=sin(uTime*3.8-4.*along+position.x*7.);
  float flutter=sin(uTime*6.2-5.*along+wave+.5*gust);
  float wet=uSoak*freeEnd, swing=freeEnd*(1.-.46*uSoak);
  vec3 drift=uSwH;
  // Even in a sudden crosswind the bob cannot travel a whole head radius.
  drift.x=clamp(drift.x*.84,-.56*uHr.y,.56*uHr.y);
  drift.z=clamp(drift.z,-.054,.16);
  drift.y=clamp(drift.y,-.058,.12);
  drift*=mix(.50,1.,tail);
  float sweep=smoothstep(.01,.10,drift.z)*tail;
  drift.y+=.028*sweep*along;
  drift.z+=.035*sweep*(1.-along*.3);
  // Rotate around the crown. Locks on opposite sides of the part trail in
  // opposite directions. Keep bangs close to the brow and all roots fixed.
  vec3 offset=position-vec3(0.,uHr.x,0.);
  // Let an inward gust slide a lock around the scalp. The same bend
  // drives the ink silhouette and the coloured mesh, from a fixed root.
  float inward=min(0.,dot(offset,drift))/max(dot(offset,offset),.004);
  drift-=.84*inward*offset;
  drift+=cross(uTurn,offset)*mix(.35,1.,tail);
  // A gust lifts the bob into an arc. Limit the combined travel of the
  // tips so that a simultaneous bank and updraft doesn't stretch the
  // hair past the nape or expose the back of the scalp.
  float lift=dot(drift,drift)/(uHr.y*uHr.y);
  drift*=inversesqrt(1.+lift*.33);
  transformed+=drift*swing;
  // In a run the ends trail backwards and open a little at the sides.
  // Lift them into shallow S curves rather than translating the whole bob.
  float flow=sweep*swing;
  transformed+=vec3(.011*gust,.006*flutter,.007*gust+.004*flutter)*swing*uFl;
  transformed.x+=offset.x*flow*(.09+.036*gust);
  transformed.y+=flow*(.009*gust+.006*flutter-.012);
  transformed.z+=flow*(.019-.012*flutter);
  transformed.y-=wet*(.016+.010*fract(lk.x*7.3));
  transformed.xz*=1.-wet*(.035+.10*(1.-smoothstep(-.02,.16,position.y)));
  vLk=lk; vHq=position;
}`;
// Paint in lock space so the strokes stay attached through turns and gusts.
// The broad, warm band brightens in the sunlight. Fine strokes
// narrow at both ends and fade out before they turn into one-pixel dots.
export const HP = `{
  float id=floor(vLk.x*600.+.5)/600., z=vLk.z, u=vLk.w;
  vec3 local=(vHq-vec3(0.,uHr.x,0.))/uHr.y;
  float hy=local.y;
  if(id>0.){
    float aa=max(fwidth(z),.001);
    float near=1.-smoothstep(.07,.25,aa);
    float pale=smoothstep(.30,.60,diffuseColor.g);
    float light=clamp(uSunCol.r*.74+uAmb.r*.24,.20,1.);
    float seed=h21(vec2(id*29.,7.)), pick=h21(vec2(id*83.,13.));
    float edge=abs(z-.5)*2.;
    float brush=vn(vec2(z*2.2+id*61.,u*1.7+id*7.));
    float flow=sin(u*5.+id*9.);
    diffuseColor.rgb*=mix(.86,1.08,smoothstep(.32,.66,brush));

    // Crown and nape get distinct palettes in the same light.
    float cut=.31+.27*seed+.18*edge*edge-.067*sin(z*13.+id*50.);
    float crown=smoothstep(cut-.02,cut+.05,hy)*(1.-.55*pale);
    diffuseColor.rgb+=crown*(diffuseColor.rgb*vec3(.20,.28,.20)+vec3(.013,.009,.007));
    float arch=.80+.115*sin(3.4*local.x+.8)+.09*local.z;
    float d=abs(hy-arch+.03*sin(z*7.+id*28.));
    float swath=(1.-smoothstep(.028,.082,d))*smoothstep(.16,.48,z)*(1.-smoothstep(.69,.92,z));
    float halo=1.-smoothstep(.10,.38,d);
    float faceLight=light*smoothstep(.08,.28,u)*(1.-pale);
    diffuseColor.rgb+=faceLight*(.35*swath+.05*halo)*(diffuseColor.rgb*vec3(1.20,1.15,.84)+vec3(.066,.035,.026));

    // Alternate dark strokes with the glints on a few raised ridges.
    for(int i=0;i<2;i++){
      float j=float(i), h=h21(vec2(id*97.,j+3.)), h2=h21(vec2(id*53.+2.,j+11.));
      float path=.26+.42*j+.15*(h-.5)+.04*flow;
      float taper=smoothstep(.2*h,.2*h+.30,u)*(1.-smoothstep(.58+.13*h2,.83+.15*h2,u));
      float line=abs(z-path);
      float ink=1.-smoothstep(.006*taper,.012*taper+aa*1.25+.002,line);
      diffuseColor.rgb*=1.-(.31+.12*pale)*ink*taper*near*step(.2,h);
      float span=(u-(.32+.16*h))/(.065+.16*h2);
      float width=max(0.,1.-span*span);
      float ridge=abs(z-path+.072+.06*span);
      float glint=1.-smoothstep(.028*width,.045*width+aa+.003,ridge);
      float stroke=step(.47,h2)*glint*min(1.,5.*width)*near*faceLight*smoothstep(-.12,.50,hy);
      diffuseColor.rgb+=stroke*(diffuseColor.rgb*vec3(.75,.91,.89)+vec3(.071,.042,.024));
    }
    float tip=smoothstep(.12,.39,u)*(1.-smoothstep(.61,.93,u));
    float ridge=abs(z-.30-.39*seed-.05*flow);
    float strand=(1.-smoothstep(.048*tip,.068*tip+aa,ridge))*tip*step(.60,pick);
    diffuseColor.rgb+=strand*near*faceLight*(diffuseColor.rgb*vec3(.29,.44,.35)+vec3(.022,.013,.011));
  }
  diffuseColor.rgb*=mix(vec3(.74,.65,.69),vec3(1.04,1.02,1.),smoothstep(-1.10,.12,hy));
}`;

export class Hair {
  // HR: radius of the head, HY: height of its middle, c1 and c2: colour at the root and the tip
  constructor(HR, HY, c1, c2, o = {}) { Object.assign(this, { HR, HY, o }); this.k1 = col(c1); this.k2 = col(c2); this.R = rng(o.seed || 4021); this.L = []; this.zc = (o.zc ?? .10) * HR; this.nx = 0; this.taper = o.taper || 0; }
  rr(a, b) { return a + (b - a) * this.R(); }
  H(x, y, z) { return V(x * this.HR, this.HY + y * this.HR, z * this.HR); }
  // A point round the head: az from the face (0) to her left (+), el down from the crown; below the ears hair hangs straight
  at(az, el, r) {
    // Keep the roots close to the skull. Release volume towards the back
    // so the bob can lift in the wind and the braid still meets the nape.
    const front = smooth(-.85, .72, Math.cos(az));
    const fit = smooth(.10, .77, el) * (1 - smooth(1.45, 2.3, el));
    r -= Math.max(0, r - 1.055) * fit * lerp(.13, .40, front);
    const top = el < PI / 2;
    const s = top ? Math.sin(el) : 1 - this.taper * (el - PI / 2);
    const y = top ? Math.cos(el) * r * 1.03 : -(el - PI / 2) * .92;
    return this.H(Math.sin(az) * s * r, y, -Math.cos(az) * s * r * (.99 - .02 * Math.cos(az)));
  }
  // Straight away from the head: round over the top, level below the ears
  away(p, v) { if (this.ctr) return v.copy(p).sub(this.ctr).normalize(); const y = p.y - this.HY; return v.set(p.x, y > 0 ? y : y * .22, p.z - this.zc).normalize(); }
  push(P, C, L, ix, nb) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('lk', new THREE.Float32BufferAttribute(L, 4)); g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal, a = V(), b = V(), q = V(); g.setAttribute('nI', new THREE.BufferAttribute(new Float32Array(n.count * 3), 3)); const nI = g.attributes.nI;
    for (let i = 0; i < n.count; i++) { a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); this.away(a, b); q.set(n.getX(i), n.getY(i), n.getZ(i)); if (!(q.lengthSq() > .01)) q.copy(b); nI.setXYZ(i, q.x, q.y, q.z); q.lerp(b, q.dot(b) < -.2 ? 0 : nb).normalize(); n.setXYZ(i, q.x, q.y, q.z); }
    this.L.push(g); return g;
  }
  // One piece. pts: its spine. w, th: half width and thickness. o: rt where it reaches full width, r0 width at the root,
  // m where it starts to taper, p how bluntly, v0 colour at the root, sw swing, fk: parted tips [[side, from, length, spread, width]]
  piece(pts, w, th, o = {}) {
    const { HR, k1, k2 } = this, c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), S = o.s || 24, N = o.n || 12, P = [], C = [], L = [], ix = [], id = (1 + (this.R() * 598 | 0)) / 600, a = V(), t = V(), out = V(), sd = V(), k = new THREE.Color(), tone = this.rr(-.05, .05), rt = o.rt ?? .30, r0 = o.r0 ?? .35, m = o.m ?? .46, pw = o.p ?? 1.8, wr = o.wr ?? .9, fr = []; w *= HR; th *= HR;
    const sway = o.sw ?? .5;
    // A split starts partway down a moving lock. Match its motion at the
    // junction and stop at the parent length, even on a shorter branch.
    const weight = o.y0 == null ? u => u * smooth(.04, .38, u) * sway : u => o.y0 + u * sway;
    const prof = u => (r0 + (1 - r0) * smooth(0, rt, u)) * (u < m ? 1 : Math.pow(Math.max(0, 1 - Math.pow((u - m) / (1 - m), pw)), o.q ?? .95));
    for (let i = 0; i <= S; i++) {
      const u = i / S; c.getPointAt(u, a); c.getTangentAt(u, t); this.away(a, out); const rad = this.ctr ? a.distanceTo(this.ctr) : Math.max(.7 * HR, Math.hypot(a.x, a.y > this.HY ? a.y - this.HY : 0, a.z - this.zc)); out.addScaledVector(t, -out.dot(t)).normalize(); sd.crossVectors(t, out).normalize(); if (o.tw) { const q = o.tw * smooth(.2, 1, u); sd.applyAxisAngle(t, q); out.applyAxisAngle(t, q); }
      const pr = prof(u), W = w * pr + .00040, H = th * (.30 + .70 * smooth(0, rt, u)) * Math.pow(pr, .7) + .00042; fr.push([a.clone(), sd.clone(), out.clone(), W, H]);
      for (let j = 0; j < N; j++) { const q = j / N * TAU, cs = Math.cos(q), sn = Math.sin(q), x = cs * W, y = (sn > 0 ? H * Math.pow(sn, .85) : H * .45 * sn) - x * x / (2 * rad) * wr; P.push(a.x + sd.x * x + out.x * y, a.y + sd.y * x + out.y * y, a.z + sd.z * x + out.z * y); k.copy(k1).lerp(k2, clamp((o.v0 ?? .30) + u * (o.v1 ?? .42) + tone + sn * .07)); k.multiplyScalar(sn < -.25 ? .60 : 1 - .16 * smooth(.80, 1, Math.abs(cs)) * (1 - smooth(.8, 1, u))); C.push(k.r, k.g, k.b); L.push(id, weight(u), cs * .5 + .5, u); }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) { const A = i * N + j, B = i * N + (j + 1) % N; ix.push(A, A + N, B, B, A + N, B + N); }
    { const A = S * N; for (let j = 1; j < N - 1; j++) ix.push(0, j, j + 1, A, A + j + 1, A + j); } this.push(P, C, L, ix, o.nb ?? .70);
    for (const [side, u0, len, spread, wf, lift] of o.fk || []) { const q = [], sp = f => { const x = clamp(f) * S, i = Math.min(S - 1, x | 0), e = x - i; return [0, 1, 2].map(n => fr[i][n].clone().lerp(fr[i + 1][n], e)).concat(lerp(fr[i][3], fr[i + 1][3], e)); }; const w0 = sp(u0)[3]; for (let i = 0; i <= 5; i++) { const v = i / 5, e = sp(u0 + v * (1 - u0) * Math.min(1, len)); q.push(e[0].addScaledVector(e[1], side * (Math.min(e[3], w0) * .42 + spread * HR * Math.pow(v, 1.7))).addScaledVector(e[2], (lift ?? .02) * HR * (.4 + v)).addScaledVector(e[1], 0)); if (i === 5 && len > 1) q[5].addScaledVector(q[5].clone().sub(q[4]), len - 1); } this.piece(q, w / HR * (wf || .5), th / HR * .8, { ...o, fk: null, rt: .2, r0: .5, m: .34, s: 14, n: 10, v0: (o.v0 ?? .30) + u0 * (o.v1 ?? .42), v1: (o.v1 ?? .42) * (1 - u0), y0: weight(u0), sw: sway * (1 - u0) * Math.min(1, len) }); }
    return this;
  }
  // A smooth skin of hair under the pieces. f(c, u) gives a point: c runs round the head, u from the crown down
  skin(f, o = {}) {
    const { HR, k1, k2 } = this, W = o.w || 48, M = o.m || 18, P = [], C = [], L = [], ix = [], a = V(), out = V(), k = new THREE.Color(), th = (o.th ?? .10) * HR;
    for (const inn of [0, 1]) for (let i = 0; i <= W; i++) for (let j = 0; j <= M; j++) { const u = j / M, c = i / W; a.copy(f(c, u)); this.away(a, out); const e = o.loop ? 1 : smooth(0, .06, c) * smooth(1, .94, c); a.addScaledVector(out, -th * (inn ? 1 : 1 - e) * .9); P.push(a.x, a.y, a.z); k.copy(k1).lerp(k2, clamp((o.v0 ?? .22) + u * (o.v1 ?? .30))).multiplyScalar(inn ? .5 : 1); C.push(k.r, k.g, k.b); L.push(-1, u * smooth(.06, .43, u) * (o.sw ?? .4), c, u); }
    const R = M + 1, B = (W + 1) * R, F = (a, b, c, d) => o.flip ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); for (let i = 0; i < W; i++) { for (let j = 0; j < M; j++) { const A = i * R + j; F(A, A + 1, A + R, A + R + 1); F(B + A, B + A + R, B + A + 1, B + A + R + 1); } const A = i * R + M; F(A, B + A, A + R, B + A + R); }
    this.push(P, C, L, ix, o.nb ?? .75); return this;
  }
  // Anything else that belongs with it: the scalp, bands and pins
  geo(g, sway = 0) { if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); const n = g.attributes.position.count, l = new Float32Array(n * 4); for (let i = 0; i < n; i++) { l[i * 4] = -1; l[i * 4 + 1] = sway; } g.setAttribute('lk', new THREE.BufferAttribute(l, 4)); g.setAttribute('nI', g.attributes.normal.clone()); this.L.push(g); return this; }
  // The finished hair, and the same shape with its true normals for the ink line
  build() { const g = mergeGeometries(this.L), k = new THREE.BufferGeometry(); for (const n of ['position', 'color', 'lk']) k.setAttribute(n, g.attributes[n]); k.setAttribute('normal', g.attributes.nI); k.setIndex(g.index); g.deleteAttribute('nI'); return [g, k]; }
}

// A flattened band fitted to the crown. Two folded loops are pinched
// under the centre wrap. Only their free ends move in the slipstream.
function ribbon(h) {
  const p = V(), n = V(), side = V(), c = col('#c32d27');
  function sweep(rows, count, shape) {
    const points = [], colors = [], locks = [], indices = [];
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, section = shape(u);
      for (let j = 0; j < count; j++) {
        const a = j * TAU / count, weight = section(Math.cos(a), Math.sin(a));
        points.push(p.x, p.y, p.z);
        colors.push(c.r, c.g, c.b);
        locks.push(-1, weight, 0, u);
        if (i === rows) continue;
        const x = i * count + j, y = i * count + (j + 1) % count;
        indices.push(x, y, x + count, y, y + count, x + count);
      }
    }
    const end = rows * count;
    for (let j = 1; j < count - 1; j++) {
      indices.push(0, j + 1, j, end, end + j, end + j + 1);
    }
    h.push(points, colors, locks, indices, 0);
  }
  const fit = angle => {
    const e = Math.abs(angle), az = 1.24 + .20 * smooth(.86, 1.32, e);
    const r = 1.212 + .19 * smooth(.125, .5, e) + .17 * smooth(.42, .95, e)
      - .39 * smooth(1.08, 1.25, e);
    return h.at(Math.sign(angle) * az, e, r);
  };
  const band = new THREE.CatmullRomCurve3(Array.from({ length: 37 }, (_, i) => fit((i - 18) * .07)));
  sweep(60, 10, u => {
    const center = band.getPoint(u), tangent = band.getTangent(u);
    h.away(center, n);
    side.crossVectors(n, tangent).normalize();
    n.crossVectors(tangent, side);
    return (x, y) => {
      p.copy(center).addScaledVector(side, .0083 * x).addScaledVector(n, .00465 * y);
      c.set(x < -.72 ? '#e3533a' : '#b42a23').multiplyScalar(.84 + .16 * y);
      return 0;
    };
  });
  const seat = fit(1.09), out = h.away(seat, V());
  const along = V(0, .28, 1);
  along.addScaledVector(out, -along.dot(out)).normalize();
  const up = V().crossVectors(along, out), knot = seat.clone().addScaledVector(out, .009);
  for (const sign of [-1, 1]) sweep(13, 16, u => {
    const arch = Math.sin(PI * u);
    const width = (.0048 + .0128 * smooth(0, .78, u)) * Math.sqrt(1.006 - u ** 15);
    const depth = .0036 + .0054 * arch;
    return (x, y) => {
      const high = x * sign, pleat = Math.exp(-9 * (high + .38 * u) ** 2) * arch;
      p.copy(knot).addScaledVector(along, sign * (.002 + u * (.033 + .002 * sign) + .003 * high * arch))
        .addScaledVector(up, .002 * arch + high * width)
        .addScaledVector(out, .002 * arch - .002 * u - y * depth - .005 * pleat);
      c.set(y < 0 ? '#e03a2e' : '#a82928').multiplyScalar(1 + .40 * high - .69 * pleat + .22 * u ** 6);
      return .15 * u * u;
    };
  });
  sweep(8, 12, u => {
    const k = .82 + .18 * Math.sin(PI * u);
    return (x, y) => {
      p.copy(knot).addScaledVector(along, (u - .5) * .015)
        .addScaledVector(up, x * .0085 * k).addScaledVector(out, -y * .0096 * k);
      c.set('#d33025').multiplyScalar(.96 + .34 * x - .25 * u);
      return 0;
    };
  });
}

// Tansy: a big soft bob that sweeps back off her face, tucks behind the ears and flicks out at the ends
export function tansyHair(h) {
  ribbon(h);
  const A = (...p) => p.map(q => h.at(...q));
  h.skin((c, u) => { const s = c < .5 ? 1 : -1, d = Math.min(c, 1 - c) * 2, e = u * 2.42, az0 = lerp(1.05, 1.96, smooth(.55, 1.45, e)), az = lerp(az0, PI, d) * s; return h.at(az, .02 + e, lerp(1.16, 1.44, smooth(0, .95, e)) + .06 * smooth(.9, 1.6, e) * d - .26 * smooth(1.75, 2.42, e)); }, { w: 48, m: 17, sw: .42, v0: .04, v1: .10 });
  for (const s of [1, -1]) {
    // Under the ear and round the nape, curling in
    for (const [a, a2, e, r2, w] of [[1.92, 1.58, 2.58, 1.08, .25], [2.28, 1.98, 2.70, 1.24, .30], [2.72, 2.46, 2.64, 1.32, .32]]) h.piece(A([s * a, .9, 1.34], [s * a, 1.4, 1.40], [s * a, 1.95, 1.38], [s * lerp(a, a2, .6), 2.35, 1.31], [s * a2, e, r2]), w, .09, { v0: .0, v1: .22, sw: .68, fk: a > 2 ? [[s, .48, 1, .20, .55]] : null });
    // Long arcs turn under at the nape. Stagger the lengths on either side
    // so the bob keeps its sweep in silhouette, even with no wind.
    for (const [az, end, len, width] of [[1.83, 1.88, 2.51, .36], [2.24, 2.12, 2.65, .41], [2.68, 2.51, 2.59, .45]]) {
      const a = az * s, e = end * s, t = len + .052 * Math.sin(az * 6 + s);
      h.piece(A([a * .63, .10, 1.18], [a * .85, .48, 1.37], [a, .98, 1.47],
        [a + s * .13, 1.48, 1.52], [a + s * .16, 1.94, 1.58],
        [e + s * .20, t - .20, 1.54], [e + s * .10, t, 1.39], [e, t + .018, 1.19]),
        width, .13, { v0: .22, sw: .92, m: .56, p: 1.55, s: 32, fk: [[s, .46, .91, .16, .47]] });
    }
    // Drawn from the temple over the top of the ear and away behind it
    h.piece(A([s * .80, .30, 1.17], [s * 1.10, .66, 1.37], [s * 1.46, .98, 1.42], [s * 1.88, 1.32, 1.43], [s * 2.05, 1.82, 1.52], [s * 1.92, 2.27, 1.40], [s * 1.67, 2.48, 1.12]), .27, .10, { v0: .20, sw: .69, m: .5 });
    // A wavy lock before the ear, down to the jaw
    h.piece(A([s * .74, .40, 1.18], [s * .98, .82, 1.29], [s * 1.14, 1.22, 1.25], [s * 1.20, 1.60, 1.11], [s * 1.17, 1.84, 1.055], [s * 1.25, 1.98 + s * .06, 1.06]), .120, .050, { v0: .24, sw: .34, m: .40, fk: [[-s, .46, .80, .11, .55]] });
  }
  h.piece(A([PI, .10, 1.18], [PI + .05, .50, 1.38], [PI + .02, 1.0, 1.52], [PI - .05, 1.5, 1.66], [PI + .04, 1.98, 1.68], [PI + .16, 2.36, 1.56], [PI + .24, 2.55, 1.28]), .40, .12, { v0: .24, sw: .96, m: .5, p: 2.1, fk: [[-1, .48, 1, .34, .55]] });
  // Shorter pieces that lift away higher up, one above the other
  for (const [a0, a, a2, e, r2, w, f] of [[1.9, 2.30, 2.56, 2.13, 1.70, .28, -1], [2.7, 2.98, 2.74, 2.30, 1.82, .31, 1], [-2.4, -2.70, -2.44, 2.04, 1.90, .29, -1], [-1.75, -2.12, -2.38, 2.04, 1.74, .26, 1], [3.1, 3.34, 3.56, 1.84, 1.82, .26, -1]]) h.piece(A([a0, .14, 1.18], [lerp(a0, a, .6), .46, 1.38], [a, .84, 1.52], [lerp(a, a2, .25), lerp(.84, e, .55), 1.65], [lerp(a, a2, .60), lerp(.84, e, .88), lerp(1.65, r2, .42)], [lerp(a, a2, .92), e, lerp(1.65, r2, .82)], [a2 - (a2 - a) * -.12, e - .06, r2 + .06]), w, .085, { v0: .30, v1: .5, sw: .86, m: .44, p: 1.65, s: 28, fk: w > .285 ? [[f, .48, .92, .18, .5]] : null });
  // A few longer, finer strands trace the slipstream above the bob.
  for (const sign of [-1, 1]) {
    h.piece([[1.19,.41,.48],[1.30,.09,.82],[1.30,-.12,1.09],[1.23,-.28,1.32],
      [1.09,-.34,1.57],[.94,-.30,1.68],[.90,-.21,1.72]].map(([x,y,z])=>h.H(sign*x,y,z)),
      .068,.031,{ sw:.9,n:8,s:20,v0:.35,v1:.46,m:.26,p:1.5 });
  }
  // The fringe falls both ways from just off the middle
  for (const [a0, a, a2, e, r, w, v, f] of [[-.10, -.98, -1.24, 1.70, 1.17, .19, .22, 0], [.10, -.62, -.86, 1.47, 1.155, .26, .28, 1], [.16, -.23, -.45, 1.30, 1.10, .25, .24, 0], [.28, .12, -.07, 1.27, 1.105, .16, .32, 0], [.32, .50, .59, 1.19, 1.12, .23, .26, 1], [.30, .70, .92, 1.46, 1.155, .26, .22, 0], [.40, 1.04, 1.24, 1.64, 1.17, .22, .28, 0]]) h.piece(A([a0, .12, 1.155], [lerp(a0, a, .52), .46, 1.30], [lerp(a0, a, .91), .82, 1.32], [lerp(a, a2, .46), lerp(.84, e, .68), 1.22], [a2, e, r]), w, .065, { v0: v, v1: .34, sw: .23, m: .38, p: 1.52, rt: .42, fk: f ? [[f, .50, .86, .12, .5, .0]] : null });
  // The strand that never lies down, and the little ones round it
  h.piece([[.08,1.15,-.15],[.16,1.33,-.31],[.24,1.52,-.27],[.35,1.61,-.09],
    [.47,1.62,.15],[.58,1.56,.39],[.64,1.45,.53]].map(p => h.H(...p)),
    .068,.038,{ v0:.28,v1:.55,sw:.59,m:.15,p:1.23,q:1.16,rt:.27,r0:.6,wr:0,s:28 });
  for (const [P, w] of [
    [[[-.01,1.13,.04],[-.15,1.32,-.15],[-.27,1.29,-.43],[-.39,1.12,-.72],[-.48,.92,-.74]],.045],
    [[[.09,1.15,-.06],[.15,1.26,-.24],[.26,1.21,-.54],[.33,.94,-.72]],.042],
    [[[-.05,1.16,.14],[-.15,1.27,.38],[-.26,1.19,.66],[-.36,.94,.82]],.044]
  ]) h.piece(P.map(p => h.H(...p)),w,w*.6,{v0:.38,v1:.5,sw:.29,s:16,n:8,m:.15,p:1.2,q:1.1,wr:0});
  // Two fine flicks that lift off the back of her head
  for (const s of [1,-1]) {
    h.piece([[.71,1.00,.34],[.86,.90,.65],[.97,.70,.97],[1.00,.58,1.23],
      [.85,.52,1.49],[.71,.53,1.62],[.60,.57,1.72],[.53,.66,1.78]].map(([x,y,z])=>h.H(s*x,y+.05*s,z)),
      .059,.026,{ v0:.32,v1:.42,sw:.64,s:22,n:8,m:.31,p:1.28,q:1.15,wr:0 });
  }
  // Vary the spacing of the fringe and tuck a short strand over each ear.
  h.piece(A([.24,.56,1.16], [.16,.86,1.21], [.05,1.03,1.18], [-.19,1.24,1.13]),
    .18, .042, { v0:.14,sw:.2,n:8,s:16,m:.4,p:1.41 });
  for (const s of [-1,1]) {
    h.piece(A([s*1.14,.88,1.22], [s*1.37,1.19,1.27], [s*1.35,1.38,1.16],
      [s*1.29,1.55,1.095], [s*1.31,1.70 + .06*s,1.085]),
      .091, .041, { v0: .16, sw: .20, n: 8, s: 14, m: .26, p: 1.55 });
    // A short, inward turn beneath each ear. Stagger the tips so the
    // shorter, darker roots show only when the outer layer lifts.
    h.piece(A([s*1.68,1.19,1.20], [s*1.81,1.52,1.22], [s*1.84,1.87,1.23],
      [s*1.79,2.11,1.20], [s*1.65,2.27,1.11], [s*1.50,2.32+.06*s,1.01]),
      .146,.057,{ v0:.10,v1:.22,sw:.36,n:8,s:16,m:.45,p:1.45 });
  }
  // The outside lengths can lift clear of the neck in flight. The shorter
  // inner curls stay closer, with uneven ends over the soft base.
  for (const [az, tip, length] of [[-2.8,-2.54,2.56],[3.12,3.23,2.59],[2.84,2.61,2.51]]) {
    h.piece(A([az,1.40,1.29], [az,1.81,1.46], [az+.03,2.16,1.49],
      [lerp(az,tip,.61),length-.14,1.36], [tip,length,1.06]),
      .31,.075,{ v0:.02,v1:.24,sw:.34,n:8,s:15,m:.44,p:1.65 });
  }
  // A narrower curl breaks the centre of the fringe.
  h.piece(A([-.28,.50,1.19],[-.36,.79,1.31],[-.30,1.04,1.27],
    [-.22,1.18,1.20],[-.19,1.31,1.09]),
    .088,.040,{ v0:.21,sw:.22,n:8,s:14,m:.31,p:1.4 });
  // Short underlocks bridge the part without squaring off the lower edge
  // of the fringe. Each ends beneath the neighbouring, longer sweep.
  h.piece(A([.16,.61,1.11], [.22,.82,1.13], [.36,1.03,1.14], [.49,1.13,1.11]),
    .133,.034,{ v0:.05,v1:.12,sw:.13,n:6,s:9,m:.52 });
  h.piece(A([.16,.61,1.11], [.03,.83,1.13], [-.14,1.08,1.14], [-.34,1.23,1.11]),
    .16,.034,{ v0:.05,v1:.12,sw:.13,n:6,s:9,m:.52 });
}

// Juniper: parted to one side, swept in long waves over the ears and gathered at the nape into her braid
export function juniperHair(h) {
  const A = (...p) => p.map(q => Array.isArray(q) ? h.at(...q) : q), N = (x, y = -.80, z = 1.02) => h.H(x, y, z), p0 = .30;
  h.skin((c, u) => { const s = c < .5 ? 1 : -1, d = Math.min(c, 1 - c) * 2, e = u * 2.36, az0 = lerp(1.00, 1.90, smooth(.50, 1.40, e)), az = lerp(az0, PI, Math.pow(d, .9)) * s, p = h.at(az, .02 + e, lerp(1.205, 1.36, smooth(.1, .95, e)) + .08 * smooth(.6, 1.5, e) * d); return p.lerp(h.H(Math.sin(az) * .24, -.78, .98 + .20 * smooth(.4, 1, d)), smooth(1.40, 2.34, e) * .96); }, { w: 46, m: 17, sw: .10, v0: .02, v1: .12 });
  for (const s of [1, -1]) {
    // Long waves from the parting, one under the other, over the ear and down to the braid
    for (const [P, nx, ny, w, v] of [
      [[[s * .30 + .12, .08, 1.20], [s * .98, .40, 1.335], [s * 1.70, .74, 1.42], [s * 2.24, 1.16, 1.48], [s * 2.62, 1.68, 1.45], [s * 2.86, 2.10, 1.32]], .06, -.78, .37, .26],
      [[[s * .46 + .08, .26, 1.16], [s * 1.02, .66, 1.30], [s * 1.56, .98, 1.38], [s * 2.00, 1.40, 1.45], [s * 2.36, 1.88, 1.42], [s * 2.66, 2.24, 1.28]], .14, -.84, .33, .18],
      [[[s * .74, .44, 1.14], [s * 1.12, .88, 1.24], [s * 1.50, 1.16, 1.29], [s * 1.86, 1.52, 1.36], [s * 2.10, 1.98, 1.34], [s * 2.42, 2.38, 1.22]], .20, -.92, .25, .28]]) h.piece(A(...P, N(s * nx, ny)), w, .11, { v0: v, v1: .26, sw: .12, m: .62, p: 2.6, rt: .24, s: 30 });
    // Loose lengths that have slipped out behind the ear
    h.piece(A([s*1.46,1.02,1.32], [s*1.80,1.42,1.40], [s*1.94,1.90,1.36],
      [s*1.90,2.06,1.34], [s*1.78,2.30,1.25], [s*1.74,2.43,1.20],
      [s*1.78,2.56,1.19], [s*1.92,2.65+.04*s,1.23]),
      .157,.061,{ v0:.16,sw:.5,m:.34,p:1.33,s:28,fk:[[s,.56,.9,.09,.39]] });
    { const q = s > 0 ? 1 : .55; h.piece(A([s * 2.10, .70, 1.38], [s * 2.36, 1.14, 1.50], [s * 2.46, 1.62, 1.55], [s * 2.40, 2.06, 1.54], [s * 2.29, 2.31, 1.56 + .06 * q], [s * 2.12, 2.49 + s * .06, 1.63 + .08 * q], [s * 1.97, 2.47 + s * .09, 1.70 + .11 * q]), .22, .08, { v0: .26, sw: .60, m: .40, p: 1.9, s: 28, fk: [[-s, .48, .90, .16, .5]] }); }
    // The long lock beside her face, turning out at the jaw
    h.piece(A([s*.58+.06,.30,1.17], [s*.98,.74,1.32], [s*1.23,1.22,1.30],
      [s*1.27,1.56,1.18], [s*1.24,1.83,1.10], [s*1.27,2.00,1.12],
      [s*1.37,2.16+s*.04,1.13], [s*1.50,2.23+s*.04,1.14]),
      .129,.056,{ v0:.18,sw:.47,m:.37,p:1.45,s:30,
        fk:[[-s,.44,.75,.087,.42],[s,.56,.84,.084,.30]] });
    // A little one before the ear
    h.piece(A([s * .92, .60, 1.16], [s * 1.20, 1.02, 1.25], [s * 1.30, 1.40, 1.17], [s * 1.27, 1.74, 1.08], [s * 1.34, 2.02, 1.08]), .095, .045, { v0: .10, sw: .16, m: .35 });
  }
  // Down the back
  for (const [a, w, v, q] of [[PI - .40, .38, .16, 0], [PI + .40, .38, .22, 0], [PI, .46, .26, .03]]) h.piece(A([a * (q ? 0 : 1), q ? .16 : .03, 1.20 + q], ...(q ? [[PI, .10, 1.27]] : []), [a, .46, 1.41 + q], [a, 1.02, 1.51 + q], [a, 1.52, 1.54], [lerp(a, PI, .5), 2.00, 1.44], N((a - PI) * .3, -.72, 1.14), N(0, -.90, 1.08)), w, .11, { v0: v, v1: .24, sw: .10, m: .58, p: 2.4, r0: .6 });
  // The fringe, swept both ways from the parting in broad curves
  for (const [a, k, e, r, w, v, f] of [[-1.09, -.19, 1.82, 1.13, .218, .16, 0], [-.77, -.27, 1.47, 1.12, .25, .24, 1], [-.28, -.46, 1.36, 1.11, .29, .18, 0], [.02, -.30, 1.26, 1.11, .24, .28, 0], [1.065, .21, 1.69, 1.12, .21, .16, 0], [.63, .27, 1.385, 1.13, .265, .24, -1]]) { const d = a - p0; h.piece(A([p0 + d * .06, .15, 1.15], [p0 + d * .46, .44, 1.285], [p0 + d * .84, .82, 1.310], [p0 + d * 1.0, lerp(.82, e, .60), 1.235], [a + k * .55, lerp(.82, e, .86), 1.165], [a + k, e, r + .02]), w, .068, { v0: v, v1: .32, sw: .26, m: .38, p: 1.55, rt: .40, fk: f ? [[f, .48, .86, .13, .5, 0]] : null }); }
  // An inner sweep from the part, covering the hard edge of the hairline.
  h.piece(A([.4,.28,1.17], [.25,.62,1.22], [.12,.86,1.19], [-.14,1.06,1.18], [-.55,1.24,1.12]),
    .25, .064, { v0: .14, v1: .24, sw: .14, m: .55, rt: .2 });
  // Strands the wind has got hold of
  h.piece([[.06, 1.10, .04], [.05, 1.34, .14], [-.04, 1.48, .06], [-.16, 1.46, -.14], [-.24, 1.32, -.30]].map(p => h.H(...p)), .062, .034, { v0: .30, v1: .45, sw: .36, m: .15, p: 1.2, q: 1.1, wr: 0, s: 24, n: 8 });
  // Soft arcs at the crown. Their tails fold back into the main locks.
  for (const [P, w] of [
    [[[.10,1.10,-.02],[.24,1.22,-.16],[.45,1.14,-.39],[.54,1.05,-.55],[.54,.86,-.62]],.039],
    [[[.0,1.12,.20],[-.14,1.31,.49],[-.29,1.30,.74],[-.48,1.14,.94],[-.59,.90,1.05]],.044],
    [[[.10,1.08,.24],[.25,1.22,.48],[.45,1.18,.72],[.59,.93,.87]],.036]
  ]) h.piece(P.map(p=>h.H(...p)), w, w*.6, { v0:.30,v1:.45,sw:.29,s:20,n:8,m:.18,p:1.28,q:1.08,wr:0 });
  // Overlap the part and the waves at the back. These short locks stay
  // close to the roots, with their ends buried under the gathered hair.
  for (const s of [-1, 1]) {
    h.piece(A([s*1.64,.08,1.14], [s*1.89,.25,1.265], [s*2.10,.48,1.36],
      [s*2.31,.74,1.43], [s*2.50,1.05,1.44], [s*2.69,1.39,1.30]),
      .21, .07, { v0: .18, v1: .17, sw: .05, m: .64, rt: .31, p: 1.85, n: 10, s: 18 });
  }
  // Fine tapered pieces split away from the thicker swept fringe.
  for (const s of [-1,1]) {
    // Tuck the longer side of the part beneath its neighbouring lock.
    const tuck = s > 0 ? .14 : 0;
    h.piece(A([s*.75,.70,1.19], [s*(.935 - tuck),1.07,1.226], [s*(1.05 - tuck),1.32,1.186],
      [s*1.21,1.56,1.13], [s*1.24,1.76 + s*.06,1.09]),
      .123, .036, { v0: .22, sw: .29, m: .25, p: 1.2, n: 8, s: 16 });
  }
  h.piece(A([.09,.55,1.17], [-.17,.78,1.20], [-.42,.96,1.18], [-.57,1.14,1.16], [-.73,1.25,1.10]),
    .167, .04, { v0: .14, sw: .18, n: 8, s: 16, m: .50, p: 1.52 });
  // Narrow, overlapping waves sweep back into the base of the braid.
  // They are gathered at the ends, so they travel with the larger locks.
  for (const s of [-1, 1]) {
    const az = 2.59 + .07*s;
    h.piece(A([s*1.57,.48,1.27], [s*2.03,.72,1.43], [s*2.32,1.05,1.53],
      [s*az,1.43,1.54], [s*(az+.18),1.83,1.52], [s*(az+.36),2.11,1.36],
      N(.14*s,-.77,1.12)), .115,.049,{v0:.19,v1:.36,sw:.13,n:8,s:22,m:.52,p:1.75});
  }
  // Loose hair tucked behind the ear catches the light as she turns.
  for (const s of [-1, 1]) {
    h.piece(A([s*1.23,.76,1.27], [s*1.49,1.03,1.36], [s*1.69,1.29,1.41],
      [s*1.78,1.51,1.37], [s*1.79,1.74,1.22], [s*1.69,1.97+.05*s,1.08]),
      .137,.057,{v0:.20,v1:.29,sw:.22,n:8,s:16,m:.34,p:1.49});
  }
}

// Gran: great soft waves drawn up off the forehead and round the sides into a knot
export function granHair(h) {
  // Soften the silhouette around the temples and bring the waves
  // closer to the ears as they spiral towards the bun.
  const around = (az, el, radius) => {
    const q = h.at(az, el, radius), side = smooth(.48, 1.55, el);
    q.x *= 1 - .104 * side;
    q.y += h.HR * .052 * Math.sin(az * 2 + el) * side;
    return q;
  };
  const A = (...p) => p.map(q => around(...q)), hl = f => { const a = Math.acos(clamp(f, -1, 1)); return a < 1.30 ? 1.10 + .72 * Math.pow(a / 1.30, 2.1) : lerp(1.82, 2.24, smooth(1.30, 2.3, a)); };
  h.skin((c, u) => { const az = c * TAU - PI, cf = Math.cos(az), e = hl(cf) + .05 * Math.exp(-((az / .22) ** 2)); return around(az, .02 + e * u, u < .64 ? lerp(1.12, 1.29 + .04 * smooth(-.4, .9, cf), Math.sin(u / .64 * PI / 2) ** .8) : lerp(1.29 + .04 * smooth(-.4, .9, cf), .955, Math.pow((u - .64) / .36, 1.15))); }, { loop: 1, w: 60, m: 22, sw: .05, v0: .30, v1: .20 });
  for (const s of [1, -1]) {
    for (const [P, w, v] of [
      [[[s * .04 - .06, 1.13, .955], [s * .08 - .05, .96, 1.16], [s * .26, .72, 1.40], [s * .66, .50, 1.49], [s * 1.26, .40, 1.42], [s * 2.1, .26, 1.22]], .25, .60],
      [[[s * .30 - .04, 1.14, .955], [s * .36, .98, 1.17], [s * .60, .78, 1.43], [s * 1.02, .64, 1.52], [s * 1.58, .54, 1.46], [s * 2.3, .32, 1.24]], .27, .46],
      [[[s * .60, 1.23, .955], [s * .68, 1.10, 1.17], [s * .94, .96, 1.43], [s * 1.36, .86, 1.53], [s * 1.88, .72, 1.47], [s * 2.5, .40, 1.25]], .27, .60],
      [[[s * .88, 1.40, .958], [s * .98, 1.31, 1.15], [s * 1.24, 1.20, 1.40], [s * 1.66, 1.12, 1.52], [s * 2.14, .92, 1.47], [s * 2.68, .48, 1.26]], .28, .48],
      [[[s * 1.14, 1.64, .97], [s * 1.26, 1.60, 1.13], [s * 1.52, 1.52, 1.36], [s * 1.92, 1.42, 1.48], [s * 2.36, 1.14, 1.46], [s * 2.80, .60, 1.27]], .29, .60],
      [[[s * 1.20, 1.72, .985], [s * 1.40, 1.86, 1.13], [s * 1.74, 1.96, 1.29], [s * 2.14, 1.86, 1.41], [s * 2.56, 1.48, 1.43], [s * 2.92, .76, 1.29]], .33, .46],
      [[[s * 1.94, 2.12, 1.00], [s * 2.10, 2.14, 1.17], [s * 2.36, 2.02, 1.31], [s * 2.66, 1.68, 1.40], [s * 2.90, 1.18, 1.40], [s * 3.06, .60, 1.26]], .29, .58],
      [[[s * 2.52, 2.24, 1.00], [s * 2.64, 2.18, 1.17], [s * 2.80, 1.94, 1.32], [s * 2.94, 1.50, 1.40], [s * 3.04, 1.02, 1.38], [s * 3.12, .54, 1.25]], .28, .46]]) h.piece(A(...P), w, .105, { v0: v, v1: .10, sw: .05, m: .60, p: 2.6, rt: .22, r0: .70, s: 28, nb: .58 });
    // A little curl at the nape
    for (const [P, w] of [[[[s * 2.44, 2.0, 1.14], [s * 2.50, 2.32, 1.20], [s * 2.42, 2.58, 1.16], [s * 2.30, 2.70, 1.26], [s * 2.20, 2.62, 1.36]], .056]]) h.piece(A(...P), w, w * .6, { v0: .5, v1: .2, sw: .55, s: 22, n: 8, m: .22, p: 1.3 });
    // Wisps that spring out all round
    for (const [a, e, l, r2] of s > 0 ? [[1.02, .60, .36, 1.66], [2.10, 1.22, .40, 1.66]] : [[1.50, .78, .40, 1.68], [2.50, 1.12, .36, 1.62]]) h.piece(A([s * a, e - .22, 1.30], [s * (a + .06), e - .02, 1.50], [s * (a + .16), e + l * .40, r2], [s * (a + .24), e + l * .90, r2 + .01], [s * (a + .26), e + l * 1.25, r2 - .10], [s * (a + .22), e + l * 1.40, r2 - .20]), .024, .018, { v0: .75, v1: .2, sw: .8, s: 22, n: 7, m: .1, p: 1.1, wr: 0 });
  }
  h.piece(A([PI, 2.24, 1.0], [PI, 2.08, 1.17], [PI, 1.80, 1.33], [PI, 1.36, 1.40], [PI, .90, 1.36], [PI, .46, 1.20], [PI, .2, 1.10]), .27, .10, { v0: .46, v1: .1, sw: .05, m: .6, p: 2.6, r0: .55, nb: .62 });
  // The knot: loops of hair fanned out from under the pins
  const bc = h.H(.06, 1.50, .26), ax = V(.42, -.34, -.84).normalize(), e1 = V(0, 1, 0).cross(ax).normalize(), e2 = V().crossVectors(ax, e1), HR = h.HR, on = (f, t, r) => bc.clone().addScaledVector(ax, Math.cos(t) * r * 1.02).addScaledVector(e1, Math.cos(f) * Math.sin(t) * r * 1.10).addScaledVector(e2, Math.sin(f) * Math.sin(t) * r * .96);
  h.ctr = bc; { const g = new THREE.SphereGeometry(HR * .43, 20, 16).translate(bc.x, bc.y, bc.z), c = new Float32Array(g.attributes.position.count * 3), k = h.k1.clone().lerp(h.k2, .25); for (let i = 0; i < c.length; i += 3) c.set([k.r, k.g, k.b], i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); h.geo(g); }
  for (let k = 0; k < 9; k++) { const f = k / 9 * TAU, r = HR * (.49 + .035 * Math.sin(k * 2.1)); h.piece([.12, .45, .95, 1.5, 2.05, 2.55, 2.95].map((t, i) => on(f + .10 * i, t, r * (i === 0 ? .86 : i === 6 ? .9 : 1))), .205, .085, { v0: k % 2 ? .56 : .42, v1: .08, sw: .04, m: .62, p: 2.6, rt: .30, r0: .4, s: 22, nb: .55, wr: .8 }); }
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .5, r = HR * .50, q = (x, y, w) => V(bc.x + Math.cos(a + x) * r * w, bc.y + y * r, bc.z + Math.sin(a + x) * r * w); h.piece([q(0, .35, .88), q(.20, .82, 1.02), q(.55, .84, 1.26), q(.95, .46, 1.40), q(1.25, .04, 1.34), q(1.4, -.20, 1.22)], .022, .016, { v0: .75, v1: .2, sw: .6, s: 20, n: 7, m: .1, p: 1.1, wr: 0 }); }
  h.ctr = null;
  // Wisps follow the hairline beside the glasses and turn back to the bun.
  for (const s of [-1, 1]) {
    h.piece(A([s*1.62,1.04,1.28], [s*1.13,1.15,1.36], [s*1.04,1.37,1.27],
      [s*1.13,1.50,1.19], [s*1.21,1.65 + s*.06,1.15]),
      .095, .04, { v0: .29, sw: .09, n: 8, s: 16, m: .28, p: 1.35 });
    h.piece(A([s*.80,.65,1.29], [s*.65,.91,1.36], [s*.58,1.08,1.17], [s*.65,1.16 + s*.035,1.085]),
      .066, .032, { v0: .34, sw: .07, n: 8, s: 14, m: .28, p: 1.36 });
  }
}
