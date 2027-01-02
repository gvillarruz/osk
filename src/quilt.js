// The old quilt on the doorstep. The same piece of cotton runs across
// all the patches, with the batting pinched down at each line of stitches.
import * as THREE from 'three';
import { canvas, mesh, toon } from './gfx.js';
import { smooth, TAU } from './util.js';

const nx = 7, nz = 3, size = .215;
const fabric = ['#627e9c', '#f6deb0', '#b65446', '#799374', '#dda151', '#495c83', '#e7a897', '#528581'];
let cotton;

function pattern(c, w, h) {
  c.lineCap = 'round';
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    c.save();
    c.translate(i * 96 + 48, j * 96 + 48);
    const k = (i * 3 + j * 5 + (i * j) % 3) % 8;
    c.fillStyle = fabric[k];
    c.fillRect(-48, -48, 96, 96);
    c.strokeStyle = '#3b20384a';
    c.lineWidth = 4; c.strokeRect(-47, -47, 94, 94);
    const light = k === 1 || k === 4 || k === 6;
    c.strokeStyle = light ? '#73393782' : '#fff4c6aa';
    c.lineWidth = 1.5;
    c.setLineDash([4, 4]); c.strokeRect(-41, -41, 82, 82); c.setLineDash([]);
    c.rotate((i * 2 + j) * .45);
    // The daisies and the two leaves on the sprouts' heads.
    if (k === 2 || k === 5 || k === 7) {
      c.fillStyle = '#fff0ce';
      for (let p = 0; p < 8; p++) {
        c.rotate(TAU / 8);
        c.beginPath(); c.ellipse(0, -15, 4.5, 10, 0, 0, TAU); c.fill();
      }
      c.fillStyle = '#e6a346'; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill();
    } else if (k === 1 || k === 4) {
      c.strokeStyle = '#5e6544'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(2, 17); c.quadraticCurveTo(6, 9, 0, -3); c.stroke();
      for (const s of [-1, 1]) {
        c.fillStyle = s > 0 ? '#5a7047' : '#839052';
        c.beginPath(); c.ellipse(11 * s, -8, 14, 6, -s * .64, 0, TAU); c.fill();
      }
    } else {
      c.beginPath();
      for (let p = 0; p < 8; p++) {
        const r = p % 2 ? 7 : 23;
        c.lineTo(r * Math.sin(TAU * p / 8), r * Math.cos(TAU * p / 8));
      }
      c.closePath(); c.lineWidth = 2; c.stroke();
    }
    c.restore();
  }
  c.lineWidth = 19; c.strokeStyle = '#9c4a3f'; c.strokeRect(0, 0, w, h);
  c.lineWidth = 2; c.strokeStyle = '#e7b684'; c.strokeRect(7, 7, w - 14, h - 14);
}

export function doorstepQuilt() {
  const geo = new THREE.PlaneGeometry(nx * size, nz * size, nx * 12, nz * 12);
  geo.rotateX(-Math.PI / 2);
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i) * nx, v = uv.getY(i) * nz;
    const edge = Math.min(u, v, nx - u, nz - v);
    const fill = Math.abs(Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    const rise = smooth(0, .095, edge);
    const y = .001 + rise * (.035 + .011 * Math.sqrt(fill) + .0017 * Math.sin(u * 4 + v));
    const round = 1 - smooth(0, .27, Math.hypot(Math.min(u, nx - u), Math.min(v, nz - v)));
    p.setXYZ(i, p.getX(i) * (1 - round * .016) + .003 * Math.cos(v * 5), y,
      p.getZ(i) * (1 - round * .042) + .003 * Math.sin(u * 4));
  }
  geo.computeVertexNormals();
  cotton ||= toon({ key: 'doorstepQuilt', map: canvas(nx * 96, nz * 96, pattern), rim: .12 });
  return mesh(geo, cotton);
}
