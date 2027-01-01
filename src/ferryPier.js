// Night Ferry. The deck runs along local X, with the signal lamp by the shore.
import * as THREE from 'three';
import { box, canvas, cyl, glowSprite, merge, mesh, paint, place, tex, toon, tube } from './gfx.js';
import { TAU, V, rng } from './util.js';

const iron = '#38434a', brass = '#e3a947', teal = '#286467', line = '#d5a463', cream = '#ffe5ad';

function ferrySign() {
  const map = canvas(768, 288, c => {
    c.fillStyle = '#143d47'; c.fillRect(0, 0, 768, 288);
    c.strokeStyle = '#e7b45d'; c.lineWidth = 7; c.strokeRect(14, 14, 740, 260);
    c.strokeStyle = '#548985'; c.lineWidth = 3; c.strokeRect(27, 27, 714, 234);
    c.fillStyle = '#fff1c8'; c.textAlign = 'center';
    c.font = 'bold 91px Georgia, serif'; c.fillText('Night Ferry', 430, 124);
    c.font = 'bold 45px Georgia, serif'; c.fillText('Light the lamp and wait', 427, 210);
    // Crescent and three little waves are legible in the rain.
    c.fillStyle = '#ffd575'; c.beginPath(); c.arc(112, 111, 52, 0, TAU); c.fill();
    c.fillStyle = '#143d47'; c.beginPath(); c.arc(135, 92, 47, 0, TAU); c.fill();
    c.strokeStyle = '#84cfc4'; c.lineWidth = 6; c.lineCap = 'round';
    for (let y = 181; y < 229; y += 19) {
      c.beginPath(); c.moveTo(58, y);
      c.bezierCurveTo(86, y - 18, 138, y + 18, 166, y); c.stroke();
    }
  });
  // Two painted faces so the writing also reads from the flooded path.
  const face = new THREE.PlaneGeometry(1.68, .63).translate(0, 0, .076);
  const sign = mesh(merge([face, face.clone().rotateY(Math.PI)]), toon({
    key: 'ferrySign', map, post: 'outgoingLight+=diffuseColor.rgb*.30;'
  }), false);
  sign.position.set(.74, 2.64, -1.37);
  return sign;
}

export function ferryPier() {
  const g = new THREE.Group(), wood = [], trim = [], glass = [], R = rng(917);
  const board = (w, h, depth, color, x, y, z, tilt = 0) => {
    const q = box(w, h, depth, color);
    // One strip of the painted five-board texture per timber.
    const uv = q.attributes.uv, p = q.attributes.position, u = (.04 + Math.floor(R() * 5)) / 5;
    for (let i = 0; i < uv.count; i++) {
      const a = w > depth ? p.getZ(i) / depth : p.getX(i) / w;
      const b = w > depth ? p.getX(i) : p.getZ(i);
      uv.setXY(i, u + (a + .5) * .184, b * .38 + .5);
    }
    wood.push(place(q, x, y, z, 0, 0, tilt));
  };
  const cap = (x, y, z, r, h, c, rb = r) => trim.push(place(cyl(r, rb, h, 10, c), x, y, z));
  const ring = (x, y, z, r, w, c) => trim.push(place(paint(new THREE.TorusGeometry(r, w, 5, 14), c), x, y, z, Math.PI / 2));
  const cord = (a, b, sag, r, c) => {
    const mid = a.clone().lerp(b, .5); mid.y -= sag;
    trim.push(tube([a, mid, b], r, c, 12, 5));
  };

  // Keep the existing walking surface, with shadows in the seams instead of gaps.
  const step = 10.08 / 26;
  board(10.04, .085, 3.04, '#4b3732', 4.68, -.045, 0);
  for (let i = 0; i < 26; i++) {
    const x = -.36 + (i + .5) * step, z = (R() - .5) * .035, y = .12 + (R() - .5) * .006;
    board(step - .018, .14, 3.2 + R() * .035, ['#d09968', '#c08557', '#dda878', '#d79b64'][i % 4], x, y - .07, z);
    for (const side of [-1, 1]) cap(x, y, side * 1.18, .023, .012, iron);
  }
  for (const s of [-1, 1]) {
    board(10.01, .27, .24, '#744837', 4.68, -.16, s * 1.18);
    trim.push(place(box(9.78, .082, .075, teal), 4.68, -.11, s * 1.56));
    for (let i = 0; i < 4; i++) {
      const x = i * 3.06, z = s * 1.5;
      wood.push(place(cyl(.151, .185, 7.94, 10, '#976344'), x, -3.33, z));
      if (s > 0) board(.31, .2, 3.42, '#86583c', x, -.20, 0);
      cap(x, .605, z, .175, .105, teal);
      cap(x, .67, z, .177, .035, brass);
      cap(x, -.31, z, .176, .075, iron);
      for (let j = 0; j < 3; j++) ring(x, .376 + j * .057, z, .158, .03, j === 1 ? '#b28049' : line);
      if (i) {
        board(1.13, .15, .145, '#915a38', x - .55, -.57, s * 1.47, -.59);
        board(1.13, .15, .145, '#915a38', x - 2.51, -.57, s * 1.47, .59);
        cord(V(x - 2.94, .46, z), V(x - .12, .46, z), .15 + R() * .04, .034, line);
      }
      if (s > 0) {
        // Hooded lamps cast low pools along the deck. Keep the last one
        // below Tansy's waist in the side-on shot of Morrow's arrival.
        glass.push(place(cyl(.104, .13, .165, 8, '#ffca78'), x, .767, z));
        cap(x, .88, z, .068, .082, teal, .166);
        cap(x, .935, z, .041, .04, brass);
        for (let j = 0; j < 4; j++) cap(x + Math.cos(j * TAU / 4) * .12, .77, z + Math.sin(j * TAU / 4) * .12, .012, .185, iron);
      }
    }
  }
  // A painted cork float hangs outboard from two short bridles.
  const fx = 7.57, fz = 1.73, fy = -.24;
  for (let i = 0; i < 8; i++) {
    const q = new THREE.TorusGeometry(.335, .084, 8, 5, TAU / 8);
    trim.push(place(paint(q, i % 2 ? '#d3442e' : cream), fx, fy, fz, 0, 0, i * TAU / 8));
  }
  for (const k of [-1, 1]) cord(V(fx + k * .52, .32, 1.52), V(fx + k * .22, fy + .24, fz), .022, .019, line);
  for (const [x, z, end] of [[3.56, -1.24, -1], [8.69, 1.24, 1]]) {
    for (let j = 0; j < 4; j++) ring(x, .152 + j * .005, z, .085 + j * .044, .024, line);
    cord(V(x + end * .18, .17, z), V(x + end * .46, .37, Math.sign(z) * 1.51), .04, .024, line);
  }

  // Carved sign, hanging beam and lamp. Existing festival strings run
  // just behind this beam on the far side of the pier.
  board(.135, 3.29, .135, '#815334', .86, 1.60, -1.37);
  board(2.47, .14, .205, '#854c31', .94, 3.22, -1.37);
  board(.65, .1, .11, '#936648', 1.13, 2.955, -1.37, .76);
  trim.push(place(box(1.76, .71, .134, '#a87139'), .74, 2.64, -1.37));
  for (const x of [.05, 1.4, 1.9]) cap(x, 3.065, -1.37, .024, .24, brass);
  const lamp = new THREE.Group(), glow = glowSprite('#ffc35e', 4.5, 0);
  lamp.position.set(1.9, 2.7, -1.35); lamp.add(glow);
  glass.push(place(cyl(.159, .182, .4, 10, '#ffcf74'), 1.9, 2.7, -1.35));
  cap(1.9, 2.48, -1.35, .21, .075, brass, .17);
  cap(1.9, 2.97, -1.35, .055, .15, teal, .245);
  for (let i = 0; i < 5; i++) cap(1.9 + Math.cos(i * TAU / 5) * .176, 2.7, -1.35 + Math.sin(i * TAU / 5) * .176, .014, .43, iron);

  // Read the signal sprite's existing state, including review seeks. Local
  // illumination needs no extra shadow passes or scene lights.
  const uniforms = { uPierLit: { get value() { return glow.material.opacity; } } };
  const deck = toon({
    key: 'ferryDeck', map: tex.wood, vc: true, uniforms,
    vhead: 'varying vec3 vDeck;', vert: 'vDeck=position;',
    fhead: 'varying vec3 vDeck; uniform float uPierLit;',
    post: `{
      vec3 delta = vDeck - vec3(1.9, 2.7, -1.35);
      vec2 marker = vec2(mod(vDeck.x+1.53,3.06)-1.53, vDeck.z-1.5);
      float pool = 1.6/(1.+dot(delta,delta)*.34) + 1.25/(1.+dot(marker,marker)*2.4);
      outgoingLight += diffuseColor.rgb*vec3(1.,.51,.22)*pool*uPierLit;
    }`
  });
  const glaze = toon({ key: 'ferryGlass', vc: true, uniforms, fhead: 'uniform float uPierLit;',
    post: 'outgoingLight+=vec3(1.65,.72,.14)*uPierLit;' });
  g.add(mesh(merge(wood), deck), mesh(merge(trim), toon({ key: 'ferryTrim', vc: true, rim: .42 }), false),
    mesh(merge(glass), glaze, false), ferrySign(), lamp);
  return { g, lamp, glow };
}
