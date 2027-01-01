// A local review log, independent of the physics and IK solvers. Keep an
// overlap as one incident through small dips below the sampling threshold.
import { REVIEW_SCENES } from './reviewCatalog.js';
import { ferryClearance } from './ferryContact.js';

const MAX_ISSUES = 250, RELEASE = .16;

export class CollisionReport {
  constructor() {
    this.records = [];
    this.active = new Map();
  }

  begin(id) {
    this.finish();
    this.index = REVIEW_SCENES.findIndex(s => s.id === id);
    this.scene = REVIEW_SCENES[this.index];
    this.time = this.nextProbe = 0;
    return this.take = {};
  }

  finish(take = this.take) {
    if (take !== this.take) return;
    this.take = this.scene = null;
    if (this.active.size) this.dirty = true;
    this.active.clear();
    this.flush();
  }

  clear() {
    this.active.clear();
    this.records.length = 0;
    this.dirty = true;
    this.flush();
  }

  hit(a, b, depth) {
    if (!this.scene || !Number.isFinite(depth) || depth <= .002) return;
    const key = a + '|' + b, t = this.time;
    let r = this.active.get(key);
    if (!r || t - r.end > RELEASE) {
      const { id, title } = this.scene;
      r = { number: this.index + 1, id, title, a, b, start: t, end: t, worst: t, depth, samples: 0 };
      if (this.records.length >= MAX_ISSUES) this.records.shift();
      this.records.push(r);
      this.active.set(key, r);
      this.dirty = true;
    }
    if (depth > r.depth) { r.depth = depth; r.worst = t; }
    r.end = t;
    r.samples++;
  }

  flush() {
    if (this.dirty) this.notify?.(this.records);
    this.dirty = false;
  }

  update(g, dt) {
    if (!this.scene) return;
    this.time += dt;
    if (g.skipping || g.reviewSeeking || g.ui.fadeV >= .99) return;
    ferryClearance(g, this);
    // Only sample the fine arm/clothing shells at 20 Hz. Ferry motion can
    // span metres per step, so the broad-phase check above runs every tick.
    if (this.time >= this.nextProbe) {
      this.nextProbe = this.time + .05 - 1e-6;
      g.contacts.inspect(this);
      for (const [key, r] of this.active) {
        if (this.time - r.end > RELEASE) { this.active.delete(key); this.dirty = true; }
      }
    }
    this.flush();
  }
}
