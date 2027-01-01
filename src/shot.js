// A camera move can contain many frames but should normally select just
// one set of trees and shadow casters. Long tracking shots keep the same
// bounded neighbourhood as gameplay, with a gradual handover at its edge.
import { V, smooth } from './util.js';

export class ShotScenery {
  constructor() {
    this.eye = V();
    this.subject = V();
    this.origin = V();
    this.anchor = V();
    this.focus = V();
    this.offset = V();
    this.initialOffset = V();
    this.reset();
  }
  reset() {
    this.shot = null;
    this.segment = null;
    this.active = false;
    this.cut = true;
    this.travel = 0;
  }
  update(shot, inScene, camera, look, dt) {
    const active = !!(shot || inScene);
    const changed = shot !== this.shot;
    // A montage can cut inside a single callback. Do not run callbacks
    // speculatively to find the next pose: some of them also drive actors.
    const jump = this.eye.distanceToSquared(camera) > Math.max(8, 180 * dt) ** 2;
    this.cut = active !== this.active || (active && (
      shot?.segment !== this.segment || jump ||
      (changed && (this.eye.distanceToSquared(camera) > .25 || this.subject.distanceToSquared(look) > .25))
    ));
    this.active = active;
    this.shot = shot;
    this.segment = shot?.segment;
    if (!active) return;

    this.eye.copy(camera);
    this.subject.copy(look);
    if (this.cut) {
      this.travel = 0;
      this.origin.copy(camera);
      this.focus.copy(look);
      if (shot?.floraAnchor) {
        this.anchor.copy(shot.floraAnchor);
        this.focus.copy(shot.l1);
        return;
      }
      if (shot?.p0 && shot.p0.distanceToSquared(shot.p1) < 32 ** 2) {
        this.origin.lerpVectors(shot.p0, shot.p1, .5);
        this.focus.lerpVectors(shot.l0, shot.l1, .5);
      }
      // A look-at point can be on the horizon. Keep detail around the
      // camera and foreground instead of loading the other side of the map.
      this.offset.subVectors(this.focus, this.origin).clampLength(0, 16);
      this.initialOffset.copy(this.offset);
      this.focus.copy(this.origin).add(this.offset);
      this.anchor.lerpVectors(this.origin, this.focus, .5);
    }
    if (shot?.floraAnchor) return;
    const distance = this.origin.distanceTo(camera);
    // First soften the tier boundaries, then let the camera carry them.
    this.travel = Math.max(this.travel, smooth(10, 16, distance));
    if (this.travel) {
      this.offset.subVectors(look, camera).clampLength(0, 16);
      const move = smooth(10, 24, distance);
      this.offset.lerp(this.initialOffset, 1 - move);
      this.anchor.lerpVectors(this.origin, camera, move).addScaledVector(this.offset, .5);
      this.focus.copy(this.anchor).addScaledVector(this.offset, .5);
    }
  }
}
