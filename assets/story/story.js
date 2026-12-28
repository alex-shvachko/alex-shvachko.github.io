// Scroll tells the story: it moves one camera around one avatar and lands the patches.
const canvas = document.querySelector('.stage'), ground = document.querySelector('.ground'), solid = document.querySelector('.solid');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tall = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t);

// x, y, z: what the camera looks at. d: distance. ox, oy: where that sits on screen, from the
// middle, as a share of it. head: follow the head. lookX, lookY: which way Alex turns.
const base = { x: 0, y: 1.2, z: 0, d: 2.6, yaw: 0, pitch: .04, ox: 0, oy: 0, head: 0, lookX: 0, lookY: 0 };
const face = { head: 1, y: 1.49, pitch: .02 };
const WIDE = {
  home: { y: 1.24, d: 2.7, ox: .25, oy: .07, yaw: -.16 },
  path: { y: .92, d: 4.3, oy: .02, ox: .2, yaw: .2 },
  python: { ...face, d: 1.34, ox: .18, oy: .05, lookX: .42 },
  university: { ...face, d: 1.3, ox: .18, oy: .05, lookY: -.16 },
  teaching: { ...face, d: 1.3, ox: .18, oy: .04, lookY: .2, lookX: .06 },
  medical: { ...face, d: 1.24, ox: .18, oy: .05 },
  games: { ...face, d: 1.34, ox: .18, oy: .05, lookX: -.42 },
  desk: { y: .66, d: 3.7, ox: .2, oy: .05, yaw: -.72 },
  contact: { y: 1.24, d: 2.6, ox: .24, oy: .07 }
};
const TALL = {
  home: { y: 1.38, d: 3.2, ox: 0, oy: -.155, yaw: -.1 },
  path: { y: .9, d: 7.4, ox: 0, oy: -.14, yaw: .2 },
  python: { d: 1.9, ox: 0, oy: -.14 }, university: { d: 1.9, ox: 0, oy: -.14 }, teaching: { d: 2, ox: 0, oy: -.175 }, medical: { d: 2, ox: 0, oy: -.175 }, games: { d: 2, ox: 0, oy: -.175 },
  desk: { d: 6.4, ox: 0, oy: -.14 },
  contact: { y: 1.38, d: 3.3, ox: 0, oy: -.17 }
};
// Dark grounds and label colours taken from each patch.
const TINT = { python: ['#10262e', '#ffd045'], university: ['#35200f', '#ffb27a'], teaching: ['#10291f', '#8fe3c3'], medical: ['#35171b', '#8fd9cf'], games: ['#141d3d', '#a9c0ff'] };

const scenes = [...document.querySelectorAll('[data-shot]')], stops = [...document.querySelectorAll('.stop')];
stops.forEach(s => s.style.setProperty('--patch', TINT[s.id][1]));
const navLinks = [...document.querySelectorAll('.top nav a')], sections = navLinks.map(a => document.querySelector(a.hash));

const earned = document.querySelector('.earned');
let links = [], rooms = [], fade = 0;
let avatar, tops = [], stopTops = [], solidTop = 0, solidEnd = 0, vh = innerHeight, tint = '', part = '', current = -2, frame = 0, last = 0, seen = '';

function measure() {
  vh = innerHeight;
  const top = el => el.getBoundingClientRect().top + scrollY;
  tops = scenes.map(top); stopTops = stops.map(top);
  solidTop = top(solid); solidEnd = solidTop + solid.offsetHeight;
  // On tall screens the words sit under the figure. This is the share of the screen left above them.
  rooms = scenes.map(s => {
    const heading = s.querySelector('h1, h2, h3'), box = s.querySelector('.stop-copy') || s;
    return /home|contact/.test(s.id) || s.matches('.stop') ? clamp(1 - (box.getBoundingClientRect().bottom - heading.getBoundingClientRect().top) / vh, .32, .6) : .6;
  });
  avatar?.resize(canvas.clientWidth, canvas.clientHeight);
  update();
}

function shotFor(i) {
  const name = scenes[i].dataset.shot;
  if (!tall.matches) return { ...base, ...WIDE[name] };
  const shot = { ...base, ...WIDE[name], ...TALL[name] }, fit = .6 / rooms[i];
  shot.d *= fit; shot.oy = (shot.oy + .5) / fit - .5;
  return shot;
}

// Words leave before they pass over the face or the menu.
const leaving = [...document.querySelectorAll('.opening, .path-opening, .stop-copy, .desk')];

function update() {
  const y = scrollY;
  // Page chrome
  const covered = y >= solidTop - 40 && y < solidEnd - 40;
  document.body.classList.toggle('on-solid', covered);
  document.body.classList.toggle('away', y > vh * .5);
  let here = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * .5) here = i; });
  navLinks.forEach((a, i) => i === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));

  for (const el of leaving) {
    const o = clamp((el.getBoundingClientRect().bottom / vh - .62) / .3).toFixed(2);
    if (el.style.opacity !== o) el.style.opacity = o;
  }

  // Which stop is on, and the ground behind it
  const lands = stopTops.map(t => clamp((y + vh * .8 - t) / (vh * .6)));
  let now = lands.findLastIndex(t => t >= .6);
  const next = now >= 0 && y < solidTop - vh * 1.75 ? stops[now].id : '';
  if (next !== tint) { tint = next; ground.style.backgroundColor = TINT[next]?.[0] || ''; earned.classList.toggle('on', !!next); }
  markEarned(now, lands);

  if (!avatar) return;
  // Camera: ease between the shots of the two nearest scenes
  let i = 0;
  while (i < tops.length - 1 && y > tops[i + 1] - vh) i++;
  const a = shotFor(i);
  // Contact is reached behind the projects, so it cuts there instead of travelling.
  const from = i > 0 && scenes[i].dataset.shot !== 'contact' ? shotFor(i - 1) : a, t = i > 0 ? smooth(clamp((y - tops[i] + vh) / (vh * .85))) : 1;
  for (const k in a) avatar.wanted[k] = from[k] + (a[k] - from[k]) * t;

  const room = Math.round((i > 0 ? rooms[i - 1] + (rooms[i] - rooms[i - 1]) * t : rooms[i]) * 100);
  if (room !== fade) { fade = room; canvas.style.setProperty('--room', `${room}%`); }

  lands.forEach((v, n) => avatar.patches[n].set(reduced ? +(v >= .6) : smooth(v)));
  avatar.patches[5].set(reduced ? +(y > solidEnd - vh) : smooth(clamp((y - solidEnd + vh * .5) / (vh * .4))));

  // What Alex is doing
  const act = y > solidEnd - vh * .45 ? 'contact' : y > solidEnd - vh * 1.4 ? 'stand' : y > tops[scenes.findIndex(s => s.dataset.shot === 'desk')] - vh * .75 ? 'desk' : 'stand';
  if (act !== part) {
    if (act === 'desk') avatar.play('Laptop', { from: 3.2, loop: [3.2, 7.2] });
    else if (act === 'contact') avatar.play('Wave', { once: true, from: reduced ? 1.4 : 0 });
    else if (part) avatar.play('Idle');
    part = act;
  }
  if (now !== current) {
    if (now >= 0 && act === 'stand') avatar.play('Idle');
    if (!reduced && current !== -2 && now > current && now >= 0 && act === 'stand' && y < solidTop) avatar.face.set(stops[now].dataset.face, 1.5);
    current = now;
  }
  wake();
}

/* ---- the row of earned patches ---- */
function fillEarned(pictures) {
  const list = document.createElement('ul');
  links = stops.map(stop => {
    const li = document.createElement('li'), a = document.createElement('a'), img = document.createElement('img');
    a.href = `#${stop.id}`; img.src = pictures[stop.id]; img.alt = stop.querySelector('h3').textContent; a.title = img.alt;
    a.append(img); li.append(a); list.append(li); return a;
  });
  earned.append(list);
}
function markEarned(now, lands) {
  const key = now + lands.map(t => +(t >= .6)).join('');
  if (key === seen || !links.length) return; seen = key;
  links.forEach((a, i) => { a.classList.toggle('has', lands[i] >= .6); i === now ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'); });
}

/* ---- the loop sleeps when Alex is covered, the tab is hidden, or motion is reduced ---- */
const showing = () => !document.hidden && !(scrollY > solidTop && scrollY < solidEnd - innerHeight);
function wake() { if (!frame && avatar && showing()) { last = 0; if (scrollY > solidEnd - innerHeight * 1.2) avatar.cut(); frame = requestAnimationFrame(tick); } }
function tick(time) {
  frame = 0;
  avatar.step(reduced ? 0 : Math.min(last ? (time - last) / 1000 : 1 / 60, .05));
  last = time; avatar.render();
  if (!reduced && showing()) frame = requestAnimationFrame(tick);
}

addEventListener('scroll', update, { passive: true });
addEventListener('resize', measure);
document.addEventListener('visibilitychange', wake);
new ResizeObserver(measure).observe(document.querySelector('main'));
if (!reduced) addEventListener('pointermove', e => avatar?.aimAt(e.clientX, e.clientY), { passive: true });
document.fonts.ready.then(measure);
measure();

try {
  const { createAvatar } = await import('./avatar.js');
  avatar = await createAvatar(canvas, { reduced, small: tall.matches });
  fillEarned(avatar.pictures());
  measure();
  avatar.step(0); avatar.render();
  if (scrollY < vh * .5 && !reduced) avatar.play('Wave', { once: true });
  document.body.classList.add('ready');
} catch (error) {
  console.warn('The 3D avatar could not start, so the still picture stays.', error);
}

/* ---- copy email ---- */
const copy = document.querySelector('.copy'), status = document.querySelector('#copy-status');
copy.addEventListener('click', async () => {
  let text = 'Email copied';
  try { await navigator.clipboard.writeText('alex.shvachko.wrk@gmail.com'); if (!reduced) avatar?.face.set('Laugh', 1.6); }
  catch { text = 'Select the address to copy it'; }
  copy.textContent = status.textContent = text;
  setTimeout(() => { copy.textContent = 'Copy email'; status.textContent = ''; }, 2400);
});
