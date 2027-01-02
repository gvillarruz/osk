// Gran's actual tower lies beneath the cloud deck. Give the glimmer on
// the horizon a distant headland and the silhouette of her lantern room.
import * as THREE from 'three';
import { box, cyl, place, merge, glowSprite } from './gfx.js';
import { V, rng, smooth } from './util.js';

function headland() {
  const rand = rng(37), pieces = [];
  // Local +Z looks out over the valley. Let the cliffs dissolve into
  // cloud before they meet the cloud deck, even when it rolls away.
  const coast = new THREE.PlaneGeometry(142, 42, 112, 9);
  const p = coast.attributes.position, colors = [];
  const foot = new THREE.Color('#959ae0'), crest = new THREE.Color('#343c71');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), v = .5 + p.getY(i) / 42;
    const a = Math.abs(x), fold = Math.sin(.34*x) * 1.5 + Math.sin(.83*x) * .51;
    const line = -16.7 - Math.pow(a / 8, 1.73) + smooth(5, 19, a) * (fold + Math.sin(.13*x) * 3.4);
    const y = line - 38 * (1 - v);
    p.setXYZ(i, x, y, 3 - 15 * (1 - v) + Math.cos(x * .39) * 1.4);
    const tint = foot.clone().lerp(crest, smooth(-43, -16, y)).multiplyScalar(.93 + rand() * .12 + fold * .045);
    colors.push(tint.r, tint.g, tint.b, smooth(-44 + fold, -21, y));
    if (v > .99 && (x < -10 || x > 4) && y > -23.6 && rand() > .16) {
      const h = 1.7 + rand() * 4.9;
      for (let j = 0; j < 3; j++) {
        pieces.push(place(cyl(0, (.24 - .04*j)*h, h*.63, 5, j === 2 ? '#39467c' : '#33376c'),
          x, line + (.10 + .24*j)*h, 1 + rand()*.25));
      }
    }
  }
  coast.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const ridge = new THREE.Mesh(coast, new THREE.MeshBasicMaterial({
    side: THREE.BackSide, vertexColors: true, transparent: true, depthWrite: false, fog: false
  }));
  ridge.renderOrder = -3;
  const stone = (y, top, bottom, h, color) => pieces.push(place(cyl(top, bottom, h, 16, color), 0, y, 0));
  stone(-10.2, 1.55, 2.94, 17.6, '#a0add5');
  stone(-5, 1.9, 2.08, 2.15, '#893c60');
  stone(-1.6, 2.56, 1.76, .9, '#343363');
  stone(0, 1.46, 1.46, 2.5, '#393866');
  stone(2, .27, 2.22, 1.75, '#583155');
  stone(3.6, .06, .17, 1.9, '#343363');
  for (let i = 0; i < 3; i++) {
    pieces.push(place(box(.56, 1, .38, '#364171'), -.42, -3 - 4.5*i, -1.68 - .38*i));
  }
  // The little red keeper's cottage at the foot of the tower.
  pieces.push(place(box(6, 3.4, 4, '#8e90b5'), -5, -15.7, .4),
    place(cyl(.07, 4.6, 2.45, 4, '#673356'), -5, -12.9, .4, 0, Math.PI/4),
    place(box(1, 2.5, 1, '#444069'), -6.5, -12.7, .7));
  const tower = new THREE.Mesh(merge(pieces), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  tower.add(ridge);
  return tower;
}

export function outlook(g, edge, direction) {
  const group = g.add(new THREE.Group());
  group.name = 'windmill-outlook';
  group.position.copy(edge).addScaledVector(direction, 143);
  group.position.y += 7;
  group.rotation.y = Math.atan2(direction.x, direction.z);
  group.add(headland());
  // Reuse the lighthouse's scattering shader, with an independent fade so
  // that skipping, replaying or swallowing the light never changes its source.
  const source = g.b.beam.children[0];
  const mat = new THREE.ShaderMaterial({
    vertexShader: source.material.vertexShader, fragmentShader: source.material.fragmentShader,
    uniforms: { op: { value: 1 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false
  });
  const sweep = new THREE.Mesh(source.geometry.clone(), mat);
  sweep.name = 'gran-beam';
  sweep.scale.set(.54, .50, .63);
  sweep.rotation.y = .79;
  sweep.renderOrder = 6;
  group.add(sweep);
  const halos = [glowSprite('#ff914a', 44, .48), glowSprite('#ffbd62', 17, .91), glowSprite('#fff3be', 6, 1)];
  const levels = halos.map(o => o.material.opacity);
  for (const h of halos) { h.position.z = -1.7; h.renderOrder = 7; group.add(h); }
  const tick = g.each(dt => { sweep.rotation.y += dt * .19; });
  return {
    lamp: group.localToWorld(V(0, 0, -1.7)),
    light(k) {
      mat.uniforms.op.value = k;
      for (let i = 0; i < halos.length; i++) halos[i].material.opacity = k * levels[i];
    },
    close() { g.off(tick); g.drop(group); }
  };
}
