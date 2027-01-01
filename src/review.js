import { REVIEW_SCENES } from './reviewCatalog.js';
import { reviewSeek } from './reviewSeek.js';
import { reviewUI } from './reviewUI.js';

const $ = id => document.getElementById(id);
const scenes = REVIEW_SCENES;

// A chapter owns the props, actors and closure variables for its scenes.
// Rebuild that context when jumping, then let just one scene run normally.
export class CutsceneReview {
  constructor(g, title) {
    this.g = g;
    this.title = title;
    this.index = -1;
    this.rate = 1;
    this.auto = false;
    this.ui = reviewUI(g, scenes, {
      clearIssues: () => g.collisions.clear(),
      list: () => this.list(), back: () => this.back(), exit: () => this.exit(),
      select: i => this.select(i), prev: () => this.select(this.index - 1),
      next: () => this.select(this.index + 1), replay: () => this.select(this.index),
      toggle: () => this.toggle(), step: () => this.step(),
      speed: rate => { this.rate = rate; this.draw(); },
      autoplay: auto => { this.auto = auto; this.draw(); }
    });
    g.collisions.notify = this.ui.issues;
    $('tScenes').onclick = $('mScenes').onclick = () => this.list();
    window.addEventListener('keydown', e => this.key(e), true);
  }
  get active() { return this.listed || this.index >= 0; }

  // A link to one scene can be opened without unlocking its chapter.
  startFromURL() {
    const id = new URLSearchParams(location.search).get('scene');
    if (!id) return;
    const index = scenes.findIndex(s => s.id === id);
    if (index < 0) this.list();
    else this.select(index);
  }
  link(id) {
    const url = new URL(location.href);
    if (id) url.searchParams.set('scene', id);
    else url.searchParams.delete('scene');
    try { history.replaceState(history.state, '', url); } catch { /* Embedded pages may disallow URL changes. */ }
  }
  list() {
    this.listed = true;
    this.g.input.unlock();
    this.ui.open(this.index);
    this.link('all');
  }
  back() {
    this.listed = false;
    this.resetInput();
    if (this.index < 0) {
      this.link(null);
      this.ui.hide();
    } else {
      this.link(scenes[this.index].id);
      this.draw();
    }
  }
  resetInput() {
    const g = this.g;
    g.last = performance.now();
    g.input.k = {};
    g.input.hit = {};
    g.input.gpHold();
  }
  exit() {
    if (this.index < 0) return this.back();
    const g = this.g;
    this.cancel();
    this.index = -1;
    this.listed = false;
    this.auto = false;
    this.ui.hide();
    this.resetInput();
    this.link(null);
    g.review = null;
    g.save = this.storySave;
    g.memo = this.storyMemo;
    this.title();
  }
  cancel() {
    this.g.collisions.finish();
    this.token = null;
    this.seek?.dispose(false);
    this.seek = null;
    this.g.ui.verse('');
    this.g.ui.solo(false);
  }
  draw() {
    if (this.index >= 0 && !this.listed) {
      this.ui.update(this);
      this.ui.issues(this.g.collisions.records);
    }
  }

  async select(index) {
    const target = scenes[index];
    if (!target) return;
    const g = this.g;
    this.cancel();
    if (this.index < 0) {
      this.storySave = g.save;
      this.storyMemo = g.memo;
      g.memo = { ...g.memo };
    }
    const token = this.token = {};
    this.index = index;
    this.listed = this.paused = this.ended = false;
    this.loading = true;
    this.error = '';
    this.link(target.id);
    this.draw();
    g.review = this;
    g.audio.start();
    g.input.unlock();
    g.paused = false;
    for (const id of ['title', 'credits', 'menu']) $(id).hidden = true;
    // Let the overlay paint before a chapter builds its scenery.
    await new Promise(resolve => requestAnimationFrame(resolve));
    if (token !== this.token) return;
    try {
      g.save = { ...this.storySave, wish: [...this.storySave.wish] };
      g.reset();
      g.ch = target.chapter;
      g.stg.set(g.ch);
      g.ui.hud(false);
      this.seek = reviewSeek(g, g.ch, target);
      g.chapters[g.ch](g).then(() => {
        if (this.loading && this.token === token) this.fail(new Error('Chapter ended before ' + target.id));
      }).catch(error => { if (this.token === token) this.fail(error); });

      // Give the scene scripts their normal async yield points, without
      // simulating minutes of gameplay or rendering unselected scenes.
      for (let tick = 0; this.loading && this.token === token; tick++) {
        if (tick >= 4000) throw Error('Could not reach ' + target.id);
        this.seek.step(.05);
        if (tick % 64 === 63) await new Promise(resolve => setTimeout(resolve, 0));
        else await Promise.resolve();
      }
    } catch (error) {
      if (this.token === token) this.fail(error);
    }
  }
  fail(error) {
    console.error('Cutscene review', scenes[this.index]?.id, error);
    this.cancel();
    this.loading = false;
    this.error = 'Unable to load this scene. Try Replay or choose another scene.';
    this.ended = true;
    this.draw();
  }
  async scene(fn, id) {
    const g = this.g, token = this.token;
    if (!token || !this.loading) return new Promise(() => {});
    if (id !== scenes[this.index].id) {
      g.cut = g.skipping = true;
      await fn();
      g.cut = false;
      return;
    }
    this.seek.dispose();
    this.seek = null;
    this.loading = false;
    g.blinking = false;
    g.ui.verse('');
    this.resetInput();
    this.draw();
    try {
      await g.playScene(fn, id);
      if (this.token === token) {
        this.ended = true;
        this.draw();
        if (this.auto && !this.paused && !this.listed && this.index + 1 < scenes.length) this.select(this.index + 1);
      }
    } catch (error) {
      if (token === this.token) this.fail(error);
    }
    // Do not let the chapter resume travel, finish the game or start a
    // second scene. Its local state is discarded on the next selection.
    return new Promise(() => {});
  }
  toggle() {
    if (this.ended) return this.select(this.index);
    if (this.loading) return;
    this.paused = !this.paused;
    this.resetInput();
    this.draw();
  }
  step() {
    if (this.loading || this.ended) return;
    this.paused = true;
    this.draw();
    this.advance(1 / 30);
  }
  advance(dt, frameMs) {
    const g = this.g;
    // Hold the fully revealed caption briefly, or advance immediately on tap.
    if (g.ui.full && g.ui.ts > Math.min(2.8, .94 + g.ui.full.length * .013)) g.input.hit.act = true;
    // Measure once per displayed frame, irrespective of playback speed.
    for (let remaining = dt; remaining > 1e-6; remaining -= .05) {
      g.step(Math.min(.05, remaining), frameMs);
      frameMs = undefined;
    }
    g.gfx.render(dt);
  }
  frame(now) {
    const g = this.g, frameMs = now - g.last, dt = Math.max(.001, Math.min(.05, frameMs / 1000));
    g.last = now;
    if (this.listed || this.loading || this.paused || this.ended) {
      g.audio.sit(dt, { menu: 1 });
      return;
    }
    this.advance(dt * this.rate, frameMs);
  }
  key(e) {
    if (!this.active || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.listed ? this.back() : this.list();
      return;
    }
    if (this.listed) return;
    if (e.target.closest?.('input, select, textarea')) return;
    if (e.code === 'Space' && e.target.closest?.('#reviewBar button')) return;
    const handle = {
      ArrowLeft: () => this.select(this.index - 1), ArrowRight: () => this.select(this.index + 1),
      Space: () => this.toggle(), KeyP: () => this.toggle(), Period: () => this.step(),
      KeyR: () => this.select(this.index), KeyX: () => this.select(this.index + 1)
    }[e.code];
    if (!handle) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat || e.code === 'Period') handle();
  }
}
