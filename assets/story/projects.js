// Projects: filters, a preview beside the pointer, short looping videos and the viewer.
const rows = [...document.querySelectorAll('.rows li')], media = window.projectMedia || {};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- filters ---- */
const filters = document.querySelector('.filters'), count = document.querySelector('#index-count');
const names = ['All', ...new Set(rows.map(r => r.dataset.category))];
const buttons = names.map(name => {
  const b = document.createElement('button'), n = name === 'All' ? rows.length : rows.filter(r => r.dataset.category === name).length;
  b.type = 'button'; b.textContent = `${name} (${n})`; b.setAttribute('aria-pressed', name === 'All');
  b.addEventListener('click', () => {
    buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
    rows.forEach(r => { r.hidden = name !== 'All' && r.dataset.category !== name; });
    count.textContent = `${n} ${n === 1 ? 'project' : 'projects'} shown`;
  });
  filters.append(b); return b;
});

/* ---- previews ---- */
const peek = document.querySelector('.peek'), peekImage = peek.querySelector('img');
for (const row of rows) {
  const button = row.querySelector('button'), thumb = document.createElement('img');
  thumb.className = 'thumb'; thumb.alt = ''; thumb.loading = 'lazy'; thumb.src = button.dataset.image; button.append(thumb);
  button.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (peekImage.getAttribute('src') !== button.dataset.image) peekImage.src = button.dataset.image;
    const w = peek.offsetWidth, h = peek.offsetHeight;
    peek.style.transform = `translate(${innerWidth - w - innerWidth * .038}px, ${Math.min(Math.max(e.clientY - h / 2, 80), innerHeight - h - 16)}px)`;
    peek.classList.add('on');
  });
  button.addEventListener('pointerleave', () => peek.classList.remove('on'));
}
addEventListener('scroll', () => peek.classList.remove('on'), { passive: true });

/* ---- videos on the wall play only in view, and can be paused ---- */
const videos = [...document.querySelectorAll('.wall video')], toggle = document.querySelector('.motion-toggle');
let paused = reduced; const inView = new Set();
const sync = () => videos.forEach(v => !paused && inView.has(v) && !viewer.open ? v.play().catch(() => {}) : v.pause());
const label = () => { toggle.textContent = paused ? 'Play the videos' : 'Pause the videos'; toggle.removeAttribute('aria-pressed'); };
toggle.addEventListener('click', () => { paused = !paused; label(); sync(); });
const viewer = document.querySelector('.viewer');
const watch = new IntersectionObserver(entries => { entries.forEach(e => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)); sync(); }, { threshold: .2 });
videos.forEach(v => watch.observe(v)); label();

/* ---- viewer ---- */
const stage = viewer.querySelector('.viewer-media'), list = viewer.querySelector('.viewer-list'), title = viewer.querySelector('h2');
let dispose = null, turn = 0, opener = null;
function clear() { turn++; dispose?.(); dispose = null; stage.querySelectorAll('video').forEach(v => v.pause()); stage.replaceChildren(); }
function show(item, alt) {
  clear(); const mine = turn;
  if (item.type === 'image') { const img = new Image(); img.src = item.src; img.alt = alt; stage.append(img); }
  else if (item.type === 'video') { const v = document.createElement('video'); Object.assign(v, { src: item.src, poster: item.poster || '', controls: true, loop: true, muted: true, playsInline: true, autoplay: !reduced }); v.setAttribute('aria-label', alt); stage.append(v); }
  else if (item.type === 'experience') { const f = document.createElement('iframe'); f.src = item.src; f.title = item.label; stage.append(f); }
  else {
    const host = document.createElement('div'); host.className = 'model'; host.textContent = 'Loading the 3D model'; stage.append(host);
    import('../motion/model-viewer.js').then(m => m.showModel(host, item.src)).then(off => { if (mine === turn && host.isConnected) dispose = off; else off(); }).catch(() => { if (host.isConnected) host.textContent = 'The 3D model could not load. Close this and try again.'; });
  }
}
function open(id, from) {
  const row = rows.map(r => r.querySelector('button')).find(b => b.dataset.open === id), { text, image, full, video } = row.dataset;
  opener = from; title.textContent = row.querySelector('b').textContent; viewer.querySelector('.viewer-text').textContent = text;
  const own = media[id] || [], items = [...(video ? [{ type: 'video', src: video, poster: image }] : []), ...(own.length ? own : [{ type: 'image', src: full || image }])];
  list.replaceChildren(...(items.length > 1 ? items : []).map((item, i) => {
    const b = document.createElement('button'), kind = { video: 'Video', model: '3D', experience: 'Interactive', image: 'Image' }[item.type];
    b.type = 'button'; b.setAttribute('aria-pressed', i === 0);
    if (item.type === 'experience') { b.className = 'named'; b.textContent = item.label; }
    else {
      const img = new Image(); img.loading = 'lazy'; img.src = item.poster || item.src; img.alt = `${kind} ${i + 1} of ${items.length}`; b.append(img);
      if (item.type !== 'image') { const s = document.createElement('small'); s.textContent = kind; s.setAttribute('aria-hidden', 'true'); b.append(s); }
    }
    b.addEventListener('click', () => { [...list.children].forEach(x => x.setAttribute('aria-pressed', x === b)); show(item, `${title.textContent}, ${i + 1} of ${items.length}`); });
    return b;
  }));
  peek.classList.remove('on'); viewer.showModal(); viewer.querySelector('.viewer-close').focus(); document.documentElement.style.overflow = 'hidden'; viewer.querySelector('.viewer-side').scrollTop = 0;
  show(items[0], title.textContent); sync();
}
document.querySelectorAll('main [data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open, b)));
viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => { clear(); document.documentElement.style.overflow = ''; opener?.focus({ preventScroll: true }); sync(); });
