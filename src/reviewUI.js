// Scene selection and playback share the same catalogue. Indexes always
// refer to story order, even when the list is filtered.
const icons = {
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  play: '<path d="M6 4.5v15L19 12z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
  prev: '<path d="m18 5-10 7 10 7zM5 5v14" fill="currentColor"/>',
  next: '<path d="m6 5 10 7-10 7zM19 5v14" fill="currentColor"/>',
  replay: '<path d="M4 10a8 8 0 1 1 1 6M4 4v6h6"/>',
  step: '<path d="m5 5 10 7-10 7zM19 5v14"/>',
  search: '<circle cx="10" cy="10" r="6.7"/><path d="m15 15 6 6"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
  more: '<path d="M5 12h.1m6.9 0h.1m6.9 0h.1" stroke-width="4"/>',
  exit: '<path d="M6 6l12 12M6 18 18 6"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const button = (action, label, symbol = action) => `<button type="button" data-action="${action}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;
const num = i => String(i + 1).padStart(2, '0');
const words = text => text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function reviewUI(g, scenes, actions) {
  const local = location.protocol === 'file:';
  const copyLabel = local ? 'Copy scene ID' : 'Copy scene link';
  document.body.insertAdjacentHTML('beforeend', `
    <section id="reviewList" role="dialog" aria-modal="true" aria-labelledby="reviewHeading" hidden>
      <div class="rv-inner">
        <header>
          <button type="button" data-action="back">${icon('back')} Back</button>
          <h1 id="reviewHeading">Cutscenes</h1>
          <button type="button" id="reviewPlayAll">${icon('play')} Play all</button>
        </header>
        <p class="rv-note">Playing a scene leaves the current game. Your save stays unchanged.</p>
        <div class="rv-tools">
          <label>${icon('search')}<input id="reviewSearch" type="search" placeholder="Find a scene" aria-label="Search cutscenes" autocomplete="off" enterkeyhint="search"></label>
          <select id="reviewChapter" aria-label="Filter by chapter"><option value="">All chapters</option></select>
          <span id="reviewCount" role="status"></span>
        </div>
        <div id="reviewRows"></div>
        <div id="reviewEmpty" hidden><p>No scenes match your search.</p><button type="button">Clear filters</button></div>
      </div>
    </section>
    <section id="reviewBar" aria-label="Cutscene playback" tabindex="-1" hidden>
      <button type="button" data-action="list" aria-label="All cutscenes" title="All cutscenes (Esc)">${icon('list')}<span>Scenes</span></button>
      <div class="rv-now" aria-live="polite" aria-atomic="true"><small><span></span><span></span></small><strong></strong></div>
      <div class="rv-transport">
        ${button('prev', 'Previous scene (←)')}
        <button type="button" id="reviewPause" data-action="toggle" aria-keyshortcuts="Space">${icon('pause')}${icon('play')}</button>
        ${button('next', 'Next scene (→)')}
        ${button('replay', 'Replay scene (R)')}
        ${button('step', 'Advance one frame (.)')}
      </div>
      <button type="button" id="reviewMore" aria-label="Playback options" aria-expanded="false" aria-controls="reviewOptions">${icon('more')}</button>
      <div id="reviewOptions">
        <label><span>Speed</span><select id="reviewSpeed" aria-label="Playback speed"></select></label>
        <label title="Automatically play the next scene"><input id="reviewAuto" type="checkbox">Autoplay</label>
        <button type="button" data-action="copy" aria-label="${copyLabel}" title="${copyLabel}">${icon('link')}<span>${copyLabel}</span></button>
        <button type="button" data-action="exit" aria-label="Exit to title" title="Exit to title">${icon('exit')}<span>Exit to title</span></button>
      </div>
      <div id="reviewMessage" role="status" hidden></div>
    </section>
    <div id="reviewCopy" role="status" hidden><span></span><input aria-label="${local ? 'Scene ID' : 'Scene link'}" readonly hidden>${button('dismiss', 'Dismiss', 'exit')}</div>
  `);
  const $ = id => document.getElementById('review' + id);
  const list = $('List'), bar = $('Bar'), search = $('Search'), chapter = $('Chapter'), speed = $('Speed');
  const pause = $('Pause'), more = $('More'), toast = $('Copy'), link = toast.querySelector('input');
  const groups = new Map(), entries = [];
  let active = -1, ended = false, timer, origin, copyControl;
  const rates = [.25, .5, 1, 1.5, 2];
  for (const r of rates) speed.add(new Option(r + '×', String(r)));

  for (const [index, scene] of scenes.entries()) {
    const ch = scene.chapter, [title, time, a, b] = g.names[ch];
    if (!groups.has(ch)) {
      const group = document.createElement('section');
      group.style.setProperty('--rv-a', a);
      group.style.setProperty('--rv-b', b);
      group.innerHTML = '<h2><em></em><span></span><small></small></h2><ol></ol>';
      group.querySelector('em').textContent = num(ch);
      group.querySelector('span').textContent = title;
      group.querySelector('small').textContent = time;
      $('Rows').append(group);
      groups.set(ch, group);
      chapter.add(new Option((ch + 1) + ' · ' + title, String(ch)));
    }
    const row = document.createElement('li');
    row.innerHTML = `<button type="button"><span>${num(index)}</span><b></b>${icon('play')}</button>${button('copy', copyLabel, 'link')}`;
    const [play, copy] = row.querySelectorAll('button');
    play.dataset.scene = scene.id;
    play.querySelector('b').textContent = scene.title;
    play.onclick = () => actions.select(index);
    copy.setAttribute('aria-label', copyLabel + ' for ' + scene.title);
    copy.onclick = () => copyLink(index, copy);
    groups.get(ch).lastElementChild.append(row);
    entries.push({ row, play, ch, key: words([scene.title, scene.id, title, time, num(index)].join(' ')) });
  }

  function filter() {
    const query = words(search.value).split(' '), visible = new Set();
    let count = 0;
    for (const { row, ch, key } of entries) {
      row.hidden = (chapter.value !== '' && ch !== +chapter.value) || !query.every(q => key.includes(q));
      if (!row.hidden) { visible.add(ch); count++; }
    }
    for (const [ch, group] of groups) group.hidden = !visible.has(ch);
    $('Count').textContent = count + (count === 1 ? ' scene' : ' scenes');
    $('Empty').hidden = count !== 0;
  }
  search.oninput = chapter.onchange = filter;
  search.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const matches = entries.filter(item => !item.row.hidden);
    if (matches.length === 1) matches[0].play.click();
    else matches[0]?.play.focus();
  };
  const reset = () => { search.value = chapter.value = ''; filter(); };
  $('Empty').querySelector('button').onclick = () => { reset(); search.focus(); };
  $('PlayAll').onclick = () => { reset(); actions.autoplay(true); actions.select(0); };
  $('PlayAll').disabled = !scenes.length;

  function dismiss() {
    if (toast.contains(document.activeElement)) {
      (copyControl?.offsetParent ? copyControl : more).focus({ preventScroll: true });
    }
    copyControl = null;
    toast.hidden = true;
    clearTimeout(timer);
  }
  async function copyLink(i, control) {
    dismiss();
    copyControl = control;
    const url = new URL(location.href);
    url.hash = '';
    url.search = new URLSearchParams({ scene: scenes[i].id });
    const value = local ? scenes[i].id : url.href;
    try {
      await navigator.clipboard.writeText(value);
      if (copyControl !== control) return;
      toast.firstElementChild.textContent = local ? 'Scene ID copied' : 'Scene link copied';
      link.hidden = true;
      timer = setTimeout(dismiss, 2200);
    } catch {
      // Clipboard access may be unavailable on HTTP or inside an embed.
      if (copyControl !== control) return;
      toast.firstElementChild.textContent = local ? 'Copy this scene ID' : 'Copy this link';
      link.value = value;
      link.hidden = false;
    }
    if (list.hidden && bar.hidden) return;
    toast.hidden = false;
    if (!link.hidden) { link.focus(); link.select(); }
  }
  toast.querySelector('button').onclick = dismiss;
  toast.addEventListener('keydown', e => {
    if (e.key === 'Tab' && (e.shiftKey ? e.target === link || link.hidden : e.target === toast.lastElementChild)) {
      e.preventDefault();
      dismiss();
    }
  });
  link.onclick = () => link.select();
  function options(open) { more.setAttribute('aria-expanded', String(open)); }
  more.onclick = () => options(more.getAttribute('aria-expanded') !== 'true');
  document.addEventListener('pointerdown', e => {
    if (!bar.hidden && !bar.contains(e.target)) options(false);
    if (!toast.hidden && !toast.contains(e.target)) dismiss();
  });
  bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget)) options(false); });
  for (const root of [list, bar]) root.addEventListener('click', e => {
    const control = e.target.closest('[data-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.action;
    if (action === 'copy') { if (root === bar) copyLink(active, control); return; }
    options(false);
    actions[action === 'toggle' && ended ? 'replay' : action]();
  });
  speed.onchange = () => actions.speed(+speed.value);
  $('Auto').onchange = () => actions.autoplay($('Auto').checked);
  list.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focusable = [...list.querySelectorAll('button, input, select')].filter(el => !el.disabled && el.getClientRects().length);
    const edge = e.shiftKey ? focusable[0] : focusable.at(-1);
    if (e.target === edge) { e.preventDefault(); (e.shiftKey ? focusable.at(-1) : focusable[0]).focus(); }
  });

  function open(index = -1) {
    if (!document.body.dataset.review) origin = document.activeElement;
    dismiss();
    document.body.dataset.review = 'list';
    bar.hidden = true;
    list.hidden = false;
    active = index;
    if (!entries[index] || entries[index].row.hidden) reset();
    else filter();
    for (const [i, { play }] of entries.entries()) {
      if (i === index) play.setAttribute('aria-current', 'true');
      else play.removeAttribute('aria-current');
    }
    const current = entries[index]?.play;
    if (current) current.scrollIntoView({ block: 'nearest' });
    else list.scrollTop = 0;
    (current || list.querySelector('button')).focus({ preventScroll: true });
  }

  function hide() {
    dismiss();
    delete document.body.dataset.review;
    list.hidden = bar.hidden = true;
    origin?.focus({ preventScroll: true });
    origin = null;
  }

  function update({ index, paused, rate, auto, loading, ended: done, error }) {
    const scene = scenes[index];
    if (!scene) return;
    const changed = bar.hidden || active !== index;
    document.body.dataset.review = 'playing';
    list.hidden = true;
    bar.hidden = false;
    active = index;
    ended = done || !!error;
    if (changed) {
      dismiss(); options(false);
      bar.querySelector('strong').textContent = scene.title;
      bar.querySelector('strong').title = scene.title;
      bar.focus({ preventScroll: true });
    }
    const status = error ? 'Unavailable' : loading ? 'Loading…' : done ? 'Finished' : paused ? 'Paused' : g.names[scene.chapter][0];
    const counter = bar.querySelector('small');
    counter.firstElementChild.textContent = num(index) + ' / ' + scenes.length;
    counter.lastElementChild.textContent = ' · ' + status;
    counter.lastElementChild.classList.toggle('rv-chapter', !(paused || loading || done || error));
    pause.dataset.play = String(!!(paused || ended));
    pause.title = (ended ? 'Replay' : paused ? 'Play' : 'Pause') + ' (Space)';
    pause.setAttribute('aria-label', pause.title);
    pause.disabled = !!loading;
    bar.querySelector('[data-action="step"]').disabled = loading || ended;
    bar.querySelector('[data-action="prev"]').disabled = index === 0;
    bar.querySelector('[data-action="next"]').disabled = index === scenes.length - 1;
    speed.value = String(rate);
    $('Auto').checked = auto;
    $('Message').hidden = !error && !loading && !done;
    $('Message').textContent = error || (loading ? 'Loading ' + scene.title + '…' : 'Scene finished');
  }
  return { open, hide, update };
}
