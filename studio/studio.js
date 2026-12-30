import { render, LOOK, contrast, wordsOn, shown, thumb, menuPics, card, day, h } from './render.js';
import { SITE, REPO } from './config.js';
import { Store, Conflict, KeyError, memory, lockFrom, newPassword, seal, open as unseal } from './store.js';
import * as P from './pictures.js';
import { WHOLE, ASK, surprise, frontFilm } from './design.js';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], wait = ms => new Promise(r => setTimeout(r, ms));
const ROOT = new URL('../', location.href).href, LIVE = new URL('live/', location.href.split('#')[0]).href, body = $('.body'), top = $('.panel header'), frame = $('iframe'), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !new URLSearchParams(location.search).has('door'); // ?door: with the password also on this computer, to try that part
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'list') n[k] = v; else if (v !== false && v != null) n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null && k !== false)); return n; };

/* ---------- what there is ---------- */
let store, C, site, past = [], future = [], path = '', item = null, view = null;
const at = k => k.split('.').reduce((o, p) => o?.[p], C), put = (k, v) => { const p = k.split('.'), l = p.pop(); at2(p)[l] = v; }, at2 = p => p.reduce((o, x) => o[x], C);
const whole = c => { c.look = { ...LOOK, ...c.look }; c.looks ||= []; return c; }; // the design, and designs kept for later
const bare = c => JSON.stringify({ ...c, rev: 0, size: 0 }), up = (k, n = 1) => k.split('.').slice(0, -n).join('.'), nr = k => +k.split('.').pop();
const film = x => x.pic, no = 'Untitled';
const SHOW = [['date', 'Date', 'date'], ['city', 'City and country', 'text', 'For example: Berlin, Germany'], ['venue', 'Venue', 'text'], ['note', 'Together with, or festival', 'text', 'Can be left out'], ['tickets', 'Link to tickets', 'text', 'Can be left out']];
/** every list on the site: what one is called, how it looks in a row, and what can be written about it */
const LISTS = {
  'tour.shows': { one: 'show', add: 'Add a show', make: () => ({ date: '', city: '', venue: '', note: '', tickets: '' }), title: s => s.city || 'New show', sub: s => [s.date && `${day(s.date)} ${s.date.slice(0, 4)}`, s.venue].filter(Boolean).join(', '), fields: SHOW, ok: shown.show, need: 'It appears on the site once it has a date and a city.' },
  songs: { one: 'video', add: 'Add a video', film: true, title: s => s.t || no, pic: film, fields: [['t', 'Title', 'text']], ok: shown.film },
  videos: { one: 'music video', add: 'Add a music video', film: true, title: v => v.t || no, sub: v => v.by, pic: film, fields: [['t', 'Title', 'text'], ['by', 'Artist', 'text'], ['year', 'Year', 'text'], ['cr', 'Credits', 'lines', 'One on each line'], ['note', 'A sentence about it', 'area', 'Can be left out'], ['quote', 'Quote', 'area', 'Can be left out'], ['quoteBy', 'Who said it', 'text']], ok: shown.film, page: v => 'music-video-work/' + v.slug },
  visuals: { one: 'video', add: 'Add a video', film: true, title: v => v.t || no, pic: film, fields: [['t', 'Title', 'text'], ['d', 'About it', 'area']], ok: shown.film },
  'commercial.films': { one: 'film', add: 'Add a film', film: true, title: v => v.t || no, pic: film, fields: [['t', 'Title', 'text'], ['d', 'About it, and credits', 'area']], ok: shown.film },
  exhibitions: { one: 'exhibition', add: 'Add an exhibition', make: () => ({ slug: '', name: '', year: String(new Date().getFullYear()), place: '', ground: 'art', cover: '', wall: '', works: [] }), title: e => `${e.name || 'New exhibition'} ${e.year}`, sub: e => `${e.works.length} ${e.works.length === 1 ? 'picture' : 'pictures'}`, pic: e => e.works.length && thumb(e.wall || e.works[0].id), ok: shown.exhibition, page: e => 'art/' + e.slug },
  design: { one: 'work', add: 'Add works', pictures: true, tiles: true, title: w => w.t || no, pic: w => thumb(w.id), fields: [['t', 'Title', 'text'], ['d', 'Details', 'area', 'For example: Album artwork. Mr. Silla, 2027.'], ['kind', 'Belongs to', 'choice', { sleeve: 'Album and single artwork', poster: 'Posters' }]], ok: shown.work },
  works: { one: 'picture', add: 'Add pictures', pictures: true, tiles: true, title: w => w.t || no, pic: w => thumb(w.id), fields: [['t', 'Title', 'text'], ['d', 'Details', 'area', 'Material, size, year']], ok: shown.work },
  photos: { one: 'photo', add: 'Add photos', pictures: true, tiles: true, title: (k, i) => `Photo ${i + 1}`, pic: k => thumb(C.faces[k].id), ok: k => !!C.faces[k]?.original },
  'about.links': { one: 'link', add: 'Add a link', make: () => ({ t: '', u: '' }), title: l => l.t || 'New link', sub: l => l.u.replace(/^https?:\/\/(www\.)?/, ''), fields: [['t', 'Words', 'text'], ['u', 'Address', 'text']], ok: l => l.t && l.u },
  'listen.players': { one: 'player', add: 'Add music from Spotify', make: () => ({ t: '', u: '' }), title: l => l.t || 'New player', fields: [['t', 'Name', 'text'], ['u', 'Spotify link', 'text', 'In Spotify: Share, then Copy link']], ok: l => /open\.spotify\.com/.test(l.u) },
};
LISTS['listen.links'] = LISTS['about.links'];
const listOf = k => LISTS[k] || LISTS[k.split('.').pop()];

/* ---------- the pages, and what can be changed on each ---------- */
const NAMES = { '': 'Front page', 'mr-silla': 'Mr. Silla', 'mr-silla/listen': 'Listen + Shop', 'mr-silla/videos': 'Videos', 'mr-silla/shows': 'Tour', 'mr-silla/photos': 'Photos', art: 'Art', 'art/video-works': 'Video works', 'music-video-work': 'Music Video Work', design: 'Design', 'design/artwork': 'Album and single artwork', 'design/posters': 'Posters', 'commercial-music': 'Commercial music', about: 'About / Contact' };
const HOME = ['', 'mr-silla', 'mr-silla/listen', 'mr-silla/videos', 'mr-silla/shows', 'mr-silla/photos', 'art', 'music-video-work', 'design', 'commercial-music', 'about'];
const exAt = p => C.exhibitions.findIndex(e => e.slug && 'art/' + e.slug === p), viAt = p => C.videos.findIndex(v => v.slug && 'music-video-work/' + v.slug === p);
const nameOf = p => NAMES[p] ?? (exAt(p) >= 0 ? LISTS.exhibitions.title(C.exhibitions[exAt(p)]) : viAt(p) >= 0 ? C.videos[viAt(p)].t : p);
function blocks(p) {
  const list = (k, title, o) => listBlock(k, title, o), photo = (k, whole) => faceBlock(k, whole);
  switch (p) {
    case '': return [el('p', { className: 'hint' }, 'The front page is only the sea and your name. It moves by itself, so there is nothing to look after here. To make it look different, or to use another film, open the design.'), el('button', { className: 'plain', onclick: () => openView('design') }, 'Design')];
    case 'about': return [fields('about', [['text', 'About you', 'paras', 'The first paragraph is shown large. An empty line starts a new one'], ['mails', 'Email addresses', 'lines', 'One on each line'], ['booking', 'Booking', 'text', 'Also shown on the Tour page']]), list('about.links', 'Links'), photo('about.face')];
    case 'mr-silla': return [photo('silla.face', true), menuBlock(), el('p', { className: 'hint' }, 'The words on this page lead to the four pages below.'), pageRows(['mr-silla/listen', 'mr-silla/videos', 'mr-silla/shows', 'mr-silla/photos'])];
    case 'mr-silla/listen': return [list('listen.players', 'Music'), list('listen.links', 'Links'), photo('listen.face')];
    case 'mr-silla/videos': return [list('songs')];
    case 'mr-silla/shows': return [showsBlock(), fields('tour', [['quiet', 'When there are no coming shows, the page says', 'lines']]), photo('tour.face')];
    case 'mr-silla/photos': return [el('p', { className: 'hint' }, 'Anyone can download these in full size.'), list('photos')];
    case 'art': return [list('exhibitions', 'Exhibitions'), el('div', { className: 'block' }, el('h2', {}, 'Moving pictures'), pageRows(['art/video-works']))];
    case 'art/video-works': return [list('visuals')];
    case 'music-video-work': return [list('videos')];
    case 'design': case 'design/artwork': case 'design/posters': return [list('design', '', { only: p === 'design/artwork' ? w => w.kind !== 'poster' : p === 'design/posters' ? w => w.kind === 'poster' : null, make: p === 'design/posters' ? { kind: 'poster' } : null })];
    case 'commercial-music': return [list('commercial.films', 'Films'), fields('commercial', [['intro', 'The text below', 'paras', 'An empty line starts a new paragraph']])];
  }
  if (exAt(p) >= 0) return exhibition('exhibitions.' + exAt(p)); if (viAt(p) >= 0) return itemForm('videos.' + viAt(p));
  return [el('p', { className: 'hint' }, 'There is nothing to change on this page.')];
}

/* ---------- changing things: every step can be undone ---------- */
let typing = null, typed;
const snap = () => { past.push(JSON.stringify(C)); if (past.length > 200) past.shift(); future = []; typing = null; };
function change(fn, { refresh = true, redraw = true } = {}) { snap(); fn(); tidy(); touched(); if (refresh) paint(true); if (redraw) draw(); }
/** a text is being written: the page follows letter by letter, and the whole text is one step to undo */
function write(k, v, from) {
  if (typing !== k) { snap(); typing = k; } put(k, v); touched();
  const marks = Array.isArray(v) ? [] : $$(`[data-k="${k}"]`, frame.contentDocument || document), had = marks.length && v; if (had) marks.forEach(m => { if (m !== from && m.textContent !== v) m.textContent = v; });
  if (from) { const f = $(`[data-f="${k}"]`, body), a = !f && $(`[data-f="${up(k)}"]`, body); if (f) f.value = v; else if (a) a.value = at(up(k)).join(a.dataset.join); }
  const need = $('.need', body); if (need && item) need.hidden = !!listOf(up(item)).ok(at(item)); clearTimeout(typed); typed = setTimeout(() => paint(!had && !from), 500);
}
function travel(a, b) { if (!a.length) return; b.push(JSON.stringify(C)); C = JSON.parse(a.pop()); typing = null; if (item && !at(item)) item = null; touched(); paint(true); draw(); }
const undo = () => travel(past, future), redo = () => travel(future, past);
/** new works get their address from their title, once; after that it never changes, so links keep working */
function tidy() {
  for (const [list, name] of [['exhibitions', 'name'], ['videos', 't']]) for (const x of C[list]) if (!x.slug && x[name] && (list === 'videos' || x.works.length)) { let s = P.slug(x[name]), n = 2; const taken = new Set([...C[list].map(y => y.slug), 'video-works']); while (taken.has(s)) s = `${P.slug(x[name])}-${n++}`; x.slug = s; }
  for (const e of C.exhibitions) if (e.works.length) { if (!e.works.some(w => w.id === e.wall)) e.wall = e.works[0].id; e.cover ||= e.wall; }
  if (C.visuals.length && !C.visuals.some(v => v.pic === C.visualsWall)) C.visualsWall = C.visuals[0].pic;
}

/* ---------- the site on the left shows the draft ---------- */
let pages = {}, cache;
async function paint(refresh) {
  const now = render(C, { ...SITE, edit: true }), todo = []; for (const [p, x] of Object.entries(now)) if (pages[p]?.html !== x.html) todo.push(cache.put(LIVE + (p && p + '/'), new Response(x.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
  for (const p of Object.keys(pages)) if (!now[p]) todo.push(cache.delete(LIVE + p + '/')); pages = now; await Promise.all(todo);
  if (refresh) { if (!now[path]) visit(path.split('/')[0]); else frame.contentWindow.dispatchEvent(new Event('refresh')); }
}
function visit(p) { const w = frame.contentWindow, d = frame.contentDocument; if (!d?.body || !w.location.href.startsWith(LIVE)) { frame.src = LIVE + (p && p + '/'); return; } if (p === path) { item = null; view = null; draw(); return; } press(LIVE + (p && p + '/')); }
function press(href) { const d = frame.contentDocument, a = d.createElement('a'); a.href = href; a.dataset.studio = 1; a.hidden = true; d.body.append(a); a.click(); a.remove(); }
/** brings the work one is writing about into view on the page */
function reveal() {
  const d = frame.contentDocument; if (!d) return; $$('.studio-on', d).forEach(x => x.classList.remove('studio-on')); if (!item) return;
  const k = item.startsWith('photos.') ? 'face:' + at(item) : item, n = $(`[data-item="${CSS.escape(k)}"]`, d); if (!n) return; n.classList.add('studio-on');
  if (n.matches('.slit')) { if (!n.matches('.open')) press(frame.contentWindow.location.href.split('#')[0] + '#' + n.id); } else if (n.matches('.work')) n.scrollIntoView({ behavior: 'instant' }); else { const r = n.getBoundingClientRect(); if (r.top < 0 || r.bottom > frame.clientHeight) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
const DRESS = `[data-k]{cursor:text}[data-k]:hover{outline:1px dashed #00f;outline-offset:3px}[data-k][contenteditable]{outline:1px solid #00f;outline-offset:3px;cursor:text;user-select:text;-webkit-user-select:text}[data-k]:empty::before{content:"\\2026"}.hole,.box,.leaf,.take,.on .take .face{cursor:pointer!important}.slit .hole:hover,.leaf:hover,.film button:hover{outline:2px solid #00f;outline-offset:-2px}.dates li[data-item]{cursor:pointer}.dates li.studio-on{outline:1px solid #00f;outline-offset:3px}.looking *{outline:0!important}`;
function dress() {
  const w = frame.contentWindow, d = frame.contentDocument; if (!w.location.href.startsWith(LIVE)) return; d.head.append(Object.assign(d.createElement('style'), { textContent: DRESS })); d.documentElement.classList.toggle('looking', looking() || !!view?.stay);
  d.addEventListener('click', pointed, true); d.addEventListener('keydown', keys, true); w.addEventListener('dragover', e => { if (targetList()) { e.preventDefault(); body.classList.add('over'); } }); w.addEventListener('drop', dropped);
  new MutationObserver(l => l.some(m => [...m.addedNodes].some(n => n.id === 'main')) && arrived()).observe(d.body, { childList: true }); arrived();
}
function arrived() {
  const w = frame.contentWindow, p = decodeURI(w.location.href.split(/[?#]/)[0].slice(LIVE.length)).replace(/\/$/, ''), moved = p !== path; path = p; history.replaceState(null, '', '#/' + p);
  if (moved && hold === p) { if (item && !view) header(heading(), nameOf(path), back); } else if (moved && view?.stay) bar(); else if (moved) { leaving(); item = null; view = null; draw(); } if (moved) hold = null; setTimeout(reveal, 60);
}
let hold = null; // the page we are on the way to with something already open in the panel
const looking = () => document.body.classList.contains('look');
/** a click on the page: a text can be written in, a work opens on the right. the menu and the strips work as always */
function pointed(e) {
  if (looking() || view?.stay) return; const t = e.target, w = frame.contentWindow; if (t.closest('[data-studio]')) return; if (t.closest('[contenteditable]')) { e.stopPropagation(); e.preventDefault(); return; }
  const text = t.closest('[data-k]'), it = t.closest('[data-item]'), a = t.closest('a');
  if (!text && (t.closest('.corner,.strip,.scrub,.onward,.play,.more-on') || (a && !a.target && !a.matches('.take,.leaf') && a.origin === w.location.origin))) return;
  if (!text && !it && !a) return; e.preventDefault(); e.stopPropagation();
  let k = it?.dataset.item; if (k?.startsWith('face:')) { const i = C.photos.indexOf(k.slice(5)); k = path === 'mr-silla/photos' && i >= 0 ? 'photos.' + i : null; if (!k) { $('.block.face', body)?.scrollIntoView({ behavior: 'smooth' }); return; } }
  if (k === 'visuals') return visit('art/video-works'); if (!it && text && LISTS[up(text.dataset.k, 2)]) k = up(text.dataset.k);
  if (k && k !== item && !(viAt(path) >= 0)) { leaving(); item = k; view = null; draw(); if (!text) reveal(); }
  if (text) inline(text);
}
function inline(n) {
  const k = n.dataset.k, before = at(k); n.setAttribute('contenteditable', 'plaintext-only'); if (n.contentEditable !== 'plaintext-only') n.setAttribute('contenteditable', 'true'); n.focus();
  const input = () => write(k, n.textContent.replace(/\s*\n\s*/g, ' ').replace(/\u00a0/g, ' '), n), key = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); n.blur(); } if (e.key === 'Escape') { n.textContent = before; input(); n.blur(); } };
  const paste = e => { e.preventDefault(); n.ownerDocument.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' ')); };
  n.addEventListener('input', input); n.addEventListener('keydown', key); n.addEventListener('paste', paste);
  n.addEventListener('blur', () => { n.removeAttribute('contenteditable'); n.removeEventListener('input', input); n.removeEventListener('keydown', key); n.removeEventListener('paste', paste); if (at(k) !== before) { typing = null; clearTimeout(typed); paint(true); } }, { once: true });
}

/* ---------- the panel on the right ---------- */
function header(title, back, go) { top.replaceChildren(...(back ? [el('button', { className: 'up', onclick: go }, '‹ ' + back)] : []), el('h1', {}, title)); }
const heading = () => { const o = listOf(up(item)).one; return o[0].toUpperCase() + o.slice(1); }, back = () => { leaving(); item = null; draw(); reveal(); };
function draw() {
  const y = body.scrollTop, was = body.dataset.view || '', now = view?.stay ? view.name : `${path}|${item}|${view?.name || ''}`; if (!looking()) frame.contentDocument?.documentElement?.classList.toggle('looking', !!view?.stay); body.classList.remove('over');
  if (view) { header(view.title, 'Back', () => { view = null; draw(); }); body.replaceChildren(...view.draw().filter(Boolean)); }
  else if (item && at(item)) { header(heading(), nameOf(hold ?? path), back); body.replaceChildren(...(up(item) === 'exhibitions' ? exhibition(item) : itemForm(item))); }
  else { const parent = path.includes('/') ? path.split('/')[0] : null; header(nameOf(path), parent ? nameOf(parent) : 'All pages', () => parent ? visit(parent) : openView('home')); body.replaceChildren(...blocks(path)); }
  body.scrollTop = was === now ? y : 0; body.dataset.view = now; $$('textarea', body).forEach(grow); bar();
}
const grow = t => { if (!CSS.supports('field-sizing', 'content')) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; } };
function fields(k, defs) {
  return el('div', { className: 'block' }, defs.map(([f, label, kind, hint]) => {
    const key = `${k}.${f}`, v = at(key) ?? ''; let n;
    if (kind === 'choice') return el('label', {}, el('span', {}, label), el('select', { onchange: e => change(() => put(key, e.target.value), { redraw: false }) }, Object.entries(hint).map(([o, t]) => el('option', { value: o, selected: o === v }, t))));
    const join = kind === 'paras' ? '\n\n' : '\n', many = kind === 'lines' || kind === 'paras';
    if (kind === 'text' || kind === 'date') n = el('input', { type: kind, value: v, oninput: e => write(key, e.target.value) });
    else n = el('textarea', { rows: 1, value: many ? v.join(join) : v, oninput: e => { grow(n); write(key, many ? e.target.value.split(kind === 'paras' ? /\n\s*\n/ : '\n').map(s => kind === 'paras' ? s.replace(/\s*\n\s*/g, ' ') : s) : e.target.value.replace(/\n/g, ' ')); } });
    n.dataset.f = key; n.dataset.join = join; n.addEventListener('change', () => { typing = null; if (many) put(key, at(key).map(s => s.trim()).filter(Boolean)); tidy(); clearTimeout(typed); paint(true); });
    return el('label', {}, el('span', {}, label), n, hint && el('small', {}, hint));
  }));
}
function pageRows(list) { return el('ul', { className: 'rows' }, list.map(p => el('li', {}, el('button', { className: 'go', onclick: () => { view = null; visit(p); } }, el('span', {}, el('b', {}, nameOf(p))))))); }
const picture = (src, cls) => el('img', { src: LIVE + src, alt: '', className: cls || '', loading: 'lazy' });
function row(k, l, x, tiles, grip = true) {
  const i = nr(k), ok = l.ok(x), sub = ok ? l.sub?.(x) : 'Not on the site yet', pic = l.pic?.(x);
  const li = el('li', { 'data-key': k }, el('button', { className: 'go', onclick: () => openItem(k), title: tiles ? l.title(x, i) : '' }, pic && picture(pic), tiles ? null : el('span', {}, el('b', {}, l.title(x, i)), sub && el('small', {}, sub))), grip && el('button', { className: 'grip', 'aria-label': `Move ${l.title(x, i)}. Use the arrow keys, or drag`, title: 'Drag to move' }));
  if (tiles) $('.go', li).setAttribute('aria-label', l.title(x, i)); return li;
}
function listBlock(k, title = '', { only = null, make = null } = {}) {
  const l = listOf(k), all = at(k), ul = el('ul', { className: l.tiles ? 'tiles' : 'rows' }, all.map((x, i) => only && !only(x) ? null : row(`${k}.${i}`, l, x, l.tiles))); sortable(ul, k);
  const box = el('div', { className: 'block', 'data-list': k }, title && el('h2', {}, title), l.film || l.make ? el('button', { className: 'word', onclick: () => add(k) }, '+ ' + l.add) : null, ul);
  if (l.pictures) box.append(el('button', { className: 'drop', onclick: () => choose(true, f => addPictures(k, f, make)) }, el('span', {}, '+ ' + l.add, el('br'), el('span', { className: 'quiet' }, 'Choose them, or drop them here')))); return box;
}
function showsBlock() {
  const l = LISTS['tour.shows'], today = new Date().toLocaleDateString('sv'), all = C.tour.shows.map((s, i) => [s, 'tour.shows.' + i]).sort((a, b) => (b[0].date || '9') < (a[0].date || '9') ? -1 : 1), next = all.filter(([s]) => !s.date || s.date >= today).reverse(), old = all.filter(([s]) => s.date && s.date < today);
  const ul = list => el('ul', { className: 'rows' }, list.map(([s, k]) => row(k, l, s, false, false)));
  return el('div', { className: 'block' }, el('button', { className: 'big', onclick: () => add('tour.shows') }, 'Add a show'), el('p', { className: 'year' }, 'Coming'), next.length ? ul(next) : el('p', {}, 'None right now.'), el('p', { className: 'year' }, 'Past. A show moves here by itself the day after.'), ul(old));
}
function itemForm(k) {
  const l = listOf(up(k)), x = at(k), out = [], list = up(k);
  if (list === 'photos') { const o = C.faces[x].original; return [picture(C.faces[x].src, 'see'), el('p', { className: 'hint' }, `${o.size[0]} × ${o.size[1]} px`), after(k, l)]; }
  if (l.pictures) out.push(picture(`img/${x.id}-900.jpg`, 'see'), el('button', { className: 'word', onclick: () => choose(false, f => swapWork(k, f[0])) }, 'Use another picture'));
  if (l.film) out.push(x.pic && picture(x.pic, 'see'), el('div', { className: 'words' }, el('button', { className: 'word', onclick: () => openView('film', { list, k }) }, 'Use another film'), el('button', { className: 'word', onclick: () => choose(false, f => swapStill(k, f[0])) }, 'Use another picture')));
  if (!l.ok(x) && l.need) out.push(el('p', { className: 'hint need' }, l.need)); out.push(fields(k, l.fields));
  if (list.startsWith('exhibitions.')) { const e = at(up(list)); out.push(e.wall === x.id ? el('p', { className: 'hint' }, 'This work hangs on the Art page.') : el('button', { className: 'word', onclick: () => change(() => { e.wall = e.cover = x.id; }) }, 'Hang this one on the Art page')); }
  if (list === 'visuals') out.push(C.visualsWall === x.pic ? el('p', { className: 'hint' }, 'This one hangs on the Art page.') : el('button', { className: 'word', onclick: () => change(() => { C.visualsWall = x.pic; }) }, 'Hang this one on the Art page'));
  if (list === 'videos' && x.slug && path === 'music-video-work') out.push(el('button', { className: 'word', onclick: () => visit(l.page(x)) }, 'See its own page')); out.push(after(k, l)); return out;
}
const after = (k, l) => el('div', { className: 'words' }, el('button', { className: 'word bad', onclick: () => remove(k) }, `Remove this ${l.one}`));
const INKS = { art: '#1f8c75', breath: '#ed9e1f', wool: '#858719', wood: '#e0663d', lines: '#2b2645', groove: '#e04d70', print: '#3345ed', silla: '#85335c' };
function exhibition(k) {
  const e = at(k); return [!shown.exhibition(e) && el('p', { className: 'hint need' }, 'It appears on the site once it has a name and one picture.'), fields(k, [['name', 'Name', 'text'], ['year', 'Year', 'text'], ['place', 'Where and when', 'text', 'For example: Solo exhibition in Gallery Port, August 2027.']]), listBlock(k + '.works', 'Pictures'),
    el('div', { className: 'block' }, el('h2', {}, 'Colour of the sea behind it'), el('div', { className: 'grounds' }, Object.entries(INKS).map(([g, c]) => el('button', { style: `--c:${c}`, 'aria-pressed': String(e.ground === g), 'aria-label': 'Colour ' + c, onclick: () => change(() => { e.ground = g; }) })))), after(k, LISTS.exhibitions)].filter(Boolean);
}
/** the picture behind the menu while the hand is on Mr. Silla; the page keeps its own photograph */
function menuBlock() {
  const l = menuPics(C), now = l.includes(C.silla.menu) ? C.silla.menu : C.faces[C.silla.face]?.id;
  return el('div', { className: 'block' }, el('h2', {}, 'Picture in the menu'), el('div', { className: 'menupics' }, l.map((p, i) => el('button', { 'aria-pressed': String(p === now), 'aria-label': 'Picture ' + (i + 1), onclick: () => change(() => { C.silla.menu = p; }) }, picture(p.includes('/') ? p : thumb(p))))), el('p', { className: 'hint' }, 'It shows behind the menu when someone points at Mr. Silla. The photograph on the page stays the same.'));
}
function faceBlock(k, whole) { const f = C.faces[at(k)]; return el('div', { className: 'block face' }, el('h2', {}, 'Photograph'), picture(f.src, 'see'), el('button', { className: 'word', onclick: () => choose(false, files => swapFace(k, files[0], whole)) }, 'Use another photograph'), el('p', { className: 'hint' }, whole ? 'It fills the whole window. An upright photograph works best.' : 'The page takes its colour from the wall behind you. A photograph with a plain wall works best.')); }

/* ---------- opening, adding, removing, moving ---------- */
function openItem(k) { const l = listOf(up(k)), x = at(k); if (up(k) === 'exhibitions' && x.slug && shown.exhibition(x)) return visit(l.page(x)); leaving(); item = k; view = null; draw(); reveal(); body.focus(); }
/** a new entry that was left empty is not kept */
function leaving() { if (!item) return; const l = up(item), x = at(item), m = listOf(l)?.make; if (!x || !m) return; const e = m(); if (Object.keys(x).every(f => JSON.stringify(x[f]) === JSON.stringify(e[f]))) { at(l).splice(nr(item), 1); touched(); } }
const PLACES = { 'tour.shows': 'mr-silla/shows', videos: 'music-video-work', songs: 'mr-silla/videos', exhibitions: 'art', design: 'design', photos: 'mr-silla/photos', visuals: 'art/video-works', 'commercial.films': 'commercial-music' };
function goFor(list) { const p = PLACES[list]; if (p !== undefined && !(path === p || (list === 'design' && path.startsWith('design')))) { hold = p; visit(p); } }
function add(list) {
  const l = listOf(list); goFor(list); if (l.film) return openView('film', { list }); if (l.pictures) { item = null; view = null; draw(); return choose(true, f => addPictures(list, f)); }
  leaving(); snap(); at(list).unshift(l.make()); item = list + '.0'; view = null; touched(); draw(); $('input', body)?.focus();
}
function remove(k) { const l = listOf(up(k)), name = l.title(at(k), nr(k)); item = null; change(() => at(up(k)).splice(nr(k), 1)); if (exAt(path) < 0 && viAt(path) < 0 && !NAMES[path] && path) visit(path.split('/')[0]); toast(`“${name}” is removed.`, 'Undo', undo); }
function move(list, a, b) { if (a === b || b < 0 || b >= at(list).length) return; change(() => { const l = at(list), [x] = l.splice(a, 1); l.splice(b, 0, x); }); }
function sortable(ul, list) {
  ul.addEventListener('keydown', e => { const g = e.target.closest('.grip'), d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (!g || !d) return; e.preventDefault(); const kids = [...ul.children], i = kids.indexOf(g.closest('li')), to = kids[i + d]; if (!to) return; const n = nr(to.dataset.key); move(list, nr(kids[i].dataset.key), n); $(`[data-key="${list}.${n}"] .grip`, body)?.focus(); });
  ul.addEventListener('pointerdown', e => {
    const g = e.target.closest('.grip'); if (!g || e.button) return; e.preventDefault(); const li = g.closest('li'), r = li.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, before = li.nextElementSibling; let last = e; li.classList.add('lift'); document.body.classList.add('sorting'); g.setPointerCapture(e.pointerId);
    const place = () => { li.style.transform = ''; const q = li.getBoundingClientRect(); li.style.transform = `translate(${last.clientX - dx - q.left}px,${last.clientY - dy - q.top}px)`; };
    const mv = e => { last = e; li.style.pointerEvents = 'none'; const o = document.elementFromPoint(e.clientX, e.clientY)?.closest('li'); if (o && o !== li && o.parentElement === ul) { const kids = [...ul.children]; if (kids.indexOf(o) > kids.indexOf(li)) o.after(li); else o.before(li); } place(); const b = body.getBoundingClientRect(); if (e.clientY < b.top + 40) body.scrollTop -= 9; if (e.clientY > b.bottom - 40) body.scrollTop += 9; };
    const end = e => { if (e.type === 'pointerup') mv(e); g.removeEventListener('pointermove', mv); document.body.classList.remove('sorting'); li.classList.remove('lift'); li.style.cssText = ''; if (e.type === 'pointercancel') { ul.insertBefore(li, before); return; } if (li.nextElementSibling === before) return; const nx = li.nextElementSibling, pv = li.previousElementSibling, from = nr(li.dataset.key); let to = nx ? nr(nx.dataset.key) : nr(pv.dataset.key) + 1; if (to > from) to--; move(list, from, to); };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', end, { once: true }); g.addEventListener('pointercancel', end, { once: true });
  });
}

/* ---------- pictures ---------- */
function choose(many, then) { const i = el('input', { type: 'file', accept: 'image/*', multiple: many }); i.addEventListener('change', () => i.files.length && then([...i.files])); i.click(); }
const queue = []; let running = 0, failed = false;
async function ready(r) { Object.assign(C.size, r.size); await Promise.all(Object.entries(r.files).map(([p, b]) => cache.put(LIVE + p, new Response(b, { headers: { 'Content-Type': b.type } })))); queue.push(...Object.entries(r.files)); send(); }
async function send() {
  if (running >= 2 || !queue.length) return; const job = queue.shift(); running++; bar();
  try { await store.upload(...job); failed = false; } catch (e) { queue.unshift(job); if (e instanceof KeyError) { running--; return trouble(e); } failed = true; bar(); await wait(6000); }
  running--; send(); if (!queue.length && !running) save(); bar(); if (running < 2) send();
}
async function each(files, make) { let n = 0; for (const f of files) { n++; state(files.length > 1 ? `Getting picture ${n} of ${files.length} ready` : 'Getting the picture ready'); try { if (f.size > 40e6) throw new Error(`“${f.name}” is larger than 40 MB. Please save a smaller copy first.`); await make(f); } catch (e) { toast(e.message); } } bar(); }
async function addPictures(list, files, extra) {
  const got = []; files = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|avif)$/i.test(f.name)); if (!files.length) return toast('Only pictures can be added here.');
  if (list === 'photos') await each(files, async f => { const r = await P.portrait(f, false); await ready(r); got.push(r); }); else await each(files, async f => { const r = await P.work(f); await ready(r); got.push({ id: r.id, t: '', d: '', ...(list === 'design' && { kind: 'sleeve' }), ...extra }); });
  if (!got.length) return; const first = list === 'design', n = at(list).length;
  change(() => { if (list === 'photos') got.forEach(r => { C.faces[r.key] = r.face; C.photos.push(r.key); }); else at(list)[first ? 'unshift' : 'push'](...got); });
  if (list !== 'photos') { const e = list.startsWith('exhibitions.') && at(up(list)); if (e && e.slug && path !== 'art/' + e.slug) { item = null; visit('art/' + e.slug); } else if (got.length === 1 && !e) openItem(`${list}.${first ? 0 : n}`); }
  toast(got.length === 1 ? 'The picture is in. Now give it a title.' : `${got.length} pictures are in. Click one to give it a title.`);
}
const swapWork = (k, f) => each([f], async f => { const r = await P.work(f); await ready(r); change(() => { const x = at(k), e = k.startsWith('exhibitions.') && at(up(k, 2)); if (e) for (const c of ['wall', 'cover']) if (e[c] === x.id) e[c] = r.id; x.id = r.id; }); });
const swapStill = (k, f) => each([f], async f => { const r = await P.film(f, at(k).t); await ready(r); change(() => { const x = at(k); if (C.visualsWall === x.pic) C.visualsWall = r.pic; x.pic = r.pic; }); });
const swapFace = (k, f, whole) => each([f], async f => { const r = await P.portrait(f, whole); await ready(r); change(() => { C.faces[r.key] = r.face; put(k, r.key); }); });
const targetList = () => { if (view || looking()) return null; const l = $('[data-list]', body)?.dataset.list; return l && listOf(l).pictures ? l : $$('[data-list]', body).map(b => b.dataset.list).find(k => listOf(k).pictures) || null; };
function dropped(e) { const l = targetList(); if (!e.dataTransfer?.files.length) return; e.preventDefault(); body.classList.remove('over'); if (l) addPictures(l, [...e.dataTransfer.files], path === 'design/posters' ? { kind: 'poster' } : null); }
addEventListener('dragover', e => { e.preventDefault(); if (targetList()) body.classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) body.classList.remove('over'); }); addEventListener('drop', e => { e.preventDefault(); dropped(e); });

/* ---------- the design: one choice changes every page ---------- */
const setLook = (o, where) => { change(() => Object.assign(C.look, JSON.parse(JSON.stringify(o)))); if (where !== undefined && where !== path && !(where === 'design' && /^(design|art\/)/.test(path))) { hold = where; visit(where); } };
/** a colour is being chosen: the page follows, and the whole search is one step to undo */
let mixing; function tint(k, v) { if (typing !== k) { snap(); typing = k; } C.look[k] = v; touched(); clearTimeout(mixing); mixing = setTimeout(() => paint(true), 120); warn(); }
function warn() { const n = $('.unread', body); if (!n) return; const L = C.look, p = L.screen === 'sea' ? '#3c474e' : L.paper || '#f1f0ea'; n.hidden = !L.accent || contrast(L.accent, p) >= 3; }
const mini = (o, name) => { const L = { ...LOOK, ...o }, p = L.screen === 'sea' ? '#46525a' : L.paper || '#f1f0ea'; return el('i', { className: `mini m-${L.menu} s-${L.screen} ${L.name === 'large' ? 'huge' : ''} letters-${L.letters}`, style: `--p:${p};--a:${L.accent || wordsOn(p)};--k:${L.ink || '#3345ed'};--w:${wordsOn(p)}`, 'aria-hidden': 'true' }, el('b', { className: 'f-' + L.title }, L.caps === 'yes' ? 'SIG' : 'Sig'), el('u'), el('s')); };
const keepLook = name => C.looks.some(x => alike(x.look, C.look)) || C.looks.unshift({ name: name || 'Design from ' + new Date().toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), look: JSON.parse(JSON.stringify(C.look)) });
const alike = (a, b) => JSON.stringify({ ...LOOK, ...a }) === JSON.stringify({ ...LOOK, ...b });
function design() {
  const L = C.look, ask = k => { const [q, list, where] = ASK[k]; return el('fieldset', { className: 'ask' }, el('legend', {}, q), list.map(([v, t]) => el('button', { type: 'button', className: /^(letters|title)$/.test(k) ? 'f-' + v : '', 'aria-pressed': String(L[k] === v), onclick: () => { setLook({ [k]: v }, where); $(`[data-ask="${k}-${v}"]`, body)?.focus(); }, 'data-ask': `${k}-${v}` }, t))); };
  const colour = (k, q, auto, first) => el('div', { className: 'hue' }, el('span', {}, q), auto && el('button', { type: 'button', 'aria-pressed': String(!L[k]), onclick: () => setLook({ [k]: '' }) }, auto), el('label', { className: L[k] ? 'on' : '', style: `--c:${L[k] || first}` }, el('input', { type: 'color', value: L[k] || first, 'aria-label': q, oninput: e => { e.target.parentNode.style.setProperty('--c', e.target.value); e.target.parentNode.classList.add('on'); e.target.parentNode.parentNode.querySelector('[aria-pressed]')?.setAttribute('aria-pressed', 'false'); tint(k, e.target.value); }, onchange: () => { typing = null; draw(); } }))); 
  setTimeout(warn);
  return [el('p', { className: 'hint' }, 'Try anything. Walk around on the site to see it; visitors see nothing until you publish, and every step can be undone.'),
    el('div', { className: 'block' }, el('h2', {}, 'Whole designs'), el('div', { className: 'wholes' }, WHOLE.map(([t, o]) => el('button', { 'aria-pressed': String(alike({ ...o, film: L.film }, L)), onclick: () => setLook({ ...LOOK, ...o, film: L.film }) }, mini(o), t))), el('button', { className: 'plain', onclick: () => setLook(surprise(L.film)) }, 'Surprise me')),
    el('div', { className: 'block' }, el('h2', {}, 'Your designs'), el('button', { className: 'word', onclick: () => C.looks.some(x => alike(x.look, C.look)) ? toast('This design is already kept.') : change(() => keepLook()) }, '+ Keep the design as it is now'),
      C.looks.length ? el('ul', { className: 'rows' }, C.looks.map((x, i) => el('li', {}, el('button', { className: 'go', onclick: () => setLook({ ...LOOK, ...x.look }) }, mini(x.look), el('span', {}, el('b', {}, x.name), alike(x.look, L) && el('small', {}, 'This one'))), el('button', { className: 'word quiet', 'aria-label': 'Remove ' + x.name, onclick: () => { change(() => C.looks.splice(i, 1)); toast('The design is removed.', 'Undo', undo); } }, 'Remove')))) : null,
      !alike(L, site.look) && el('button', { className: 'word', onclick: () => setLook({ ...LOOK, ...site.look }) }, 'Back to the design on the site')),
    el('div', { className: 'block' }, el('h2', {}, 'Colours'), colour('accent', 'Your name', 'As the other words', '#17171c'), colour('paper', 'Pages', 'Each its own', '#f1f0ea'), colour('ink', 'Behind the works', 'Each its own', '#3345ed'), el('p', { className: 'hint unread', hidden: true }, 'Your name is hard to read in this colour.'), el('p', { className: 'hint' }, 'All other words turn dark or light by themselves. Pages with a photograph of you keep the colour of its wall.')),
    el('div', { className: 'block' }, el('h2', {}, 'Front page film'), el('p', { className: 'hint' }, L.film ? 'Your own film is there now.' : 'The sea is there now. The pattern behind all other pages is made from the same film.'), el('div', { className: 'words' }, el('button', { className: 'word', onclick: () => chooseFilm() }, 'Use another film'), L.film && el('button', { className: 'word', onclick: () => setLook({ film: null }, '') }, 'Back to the sea')), el('p', { className: 'hint' }, 'MP4, under 20 MB. It plays round and round without sound.')),
    ...Object.keys(ASK).map(ask)];
}
function chooseFilm() { const i = el('input', { type: 'file', accept: 'video/mp4,video/quicktime' }); i.addEventListener('change', async () => { if (!i.files[0]) return; state('Getting the film ready'); try { const r = await frontFilm(i.files[0]); await ready(r); setLook({ film: r.film }, ''); toast('Your film is on the front page.', 'Undo', undo); } catch (e) { toast(e.message); } bar(); }); i.click(); }

/* ---------- the password ---------- */
function passwords(forgot) {
  const box = el('div', {});
  const show = (title, text, pw, next) => box.replaceChildren(el('h2', {}, title), el('p', { className: 'secret' }, pw), el('div', { className: 'words' }, el('button', { className: 'word', onclick: e => navigator.clipboard.writeText(pw).then(() => { e.target.textContent = 'Copied'; }, () => {}) }, 'Copy'), next && el('button', { className: 'word', onclick: next }, 'Another one')), ...text.filter(Boolean));
  const turn = async (b, spare, pw) => {
    b.disabled = true; b.textContent = 'One moment';
    try {
      const old = await store.key(), sealed = await seal(pw, store.token), now = spare ? { ...old, spare: sealed } : { ...sealed, ...(old.spare && { spare: old.spare }) }; await store.putKey(now);
      if (!spare) { const known = await memory.get('lock'); if (known || spared) { await memory.set('before', known); await memory.set('lock', await lockFrom(pw, sealed)); } spared = false; }
      show(spare ? 'The new spare password' : 'Your new password', [el('p', { className: 'hint', role: 'status' }, spare ? 'It is in use in about a minute. Give it to someone you trust. It is not shown again.' : 'It is in use in about a minute; the old one then stops working. Write it down, it is not shown again.')], pw);
    } catch (e) { b.disabled = false; b.textContent = 'Try again'; if (e instanceof KeyError) return trouble(e); toast('The password was not changed: ' + e.message); }
  };
  const offer = spare => { const pw = newPassword(); show(spare ? 'A spare password' : 'A new password', [el('p', { className: 'hint' }, 'Write it down first. Nothing has changed yet.'), el('button', { className: 'big', onclick: e => turn(e.target, spare, pw) }, spare ? 'I have it, use it as the spare' : 'I have it, change my password'), !forgot && el('button', { className: 'plain', onclick: () => { view = null; openView('password'); } }, 'Keep it as it was')], pw, () => offer(spare)); };
  if (forgot) { offer(false); return [el('p', { className: 'hint' }, 'You came in with the spare password. Here is a new one of your own; the spare stays as it is.'), box]; }
  box.append(el('div', { className: 'block' }, el('h2', {}, 'Change the password'), el('p', { className: 'hint' }, 'You do not need the old one, as you are already inside. The studio makes the new one, because it has to be impossible to guess.'), el('button', { className: 'plain', onclick: () => offer(false) }, 'Make a new password')),
    el('div', { className: 'block' }, el('h2', {}, 'If you forget it'), el('p', { className: 'hint' }, 'A spare password opens the studio on the day the real one is lost. Give it to someone you trust. A new spare replaces the one before.'), el('button', { className: 'plain', onclick: () => offer(true) }, 'Make a spare password')),
    el('div', { className: 'block' }, el('h2', {}, 'If someone else has seen it'), el('p', { className: 'hint' }, 'Then a new password is not enough. Ask the person who set up the site to delete the key on GitHub and make a new one.'))); return [box];
}

/* ---------- views that cover the panel ---------- */
const VIEWS = {
  home: () => ({ title: 'Studio', draw: () => [el('p', { className: 'hint' }, (matchMedia('(max-width:820px)').matches ? 'Choose a page to change it.' : 'Click on anything on the page to change it.') + ' Nothing changes on the site until you publish.'), el('div', { className: 'block' }, el('h2', {}, 'Add something new'), el('div', { className: 'words' }, [['tour.shows', 'Show'], ['videos', 'Music video'], ['songs', 'Mr. Silla video'], ['exhibitions', 'Exhibition'], ['design', 'Design work'], ['photos', 'Photo']].map(([k, t]) => el('button', { className: 'word', onclick: () => add(k) }, '+ ' + t)))), el('div', { className: 'block' }, el('h2', {}, 'Pages'), pageRows(HOME)), el('div', { className: 'block' }, el('h2', {}, 'How it looks'), el('p', { className: 'hint' }, 'Colours, letters, menu, backgrounds and how the works are shown.'), el('button', { className: 'plain', onclick: () => openView('design') }, 'Design')), el('div', { className: 'words' }, el('button', { className: 'word quiet', onclick: () => openView('history') }, 'Earlier versions'), !local && el('button', { className: 'word quiet', onclick: () => openView('password') }, 'Password'), !local && el('button', { className: 'word quiet', onclick: async () => { await memory.set('lock'); await memory.set('before'); location.reload(); } }, 'Lock the studio'))] }),
  design: () => ({ title: 'Design', stay: true, draw: design }),
  password: ({ forgot } = {}) => ({ title: 'Password', draw: () => passwords(forgot) }),
  film: ({ list, k }) => ({ title: k ? 'Use another film' : listOf(list).add, draw: () => {
    const say = el('p', { className: 'hint', role: 'status' }, 'The title and the picture come by themselves.'), input = el('input', { type: 'text', placeholder: 'https://', inputMode: 'url', autocapitalize: 'off', oninput: go }); let busy = false; setTimeout(() => input.focus(), 50);
    async function go() {
      const f = P.filmLink(input.value); if (busy) return; if (!f) { say.textContent = input.value.length > 8 ? 'That does not look like a link to a YouTube or Vimeo film.' : 'The title and the picture come by themselves.'; return; }
      busy = true; input.disabled = true; say.textContent = 'Looking for the film'; const got = await P.filmFrom(f); if (!got.found) { say.textContent = 'The film was not found. Is the link right, and is the film public?'; busy = false; input.disabled = false; input.focus(); return; }
      const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(got.title), clean = s => s.replace(/\s*[([][^)\]]*(official|video|audio|lyric|remaster|\b4k\b|\bhd\b)[^)\]]*[)\]]\s*/gi, ' ').trim(), t = clean(m ? m[2] : got.title), by = m ? clean(m[1]) : ''; let pic = '';
      if (got.blob) { const r = await P.film(got.blob, t); await ready(r); pic = r.pic; }
      change(() => { if (k) { const x = at(k); delete x.yt; delete x.vimeo; delete x.file; Object.assign(x, f, pic && { pic }); item = k; } else { at(list).unshift({ t, ...(list === 'videos' ? { slug: '', by, year: '', cr: [], note: '', quote: '', quoteBy: '' } : list === 'songs' ? {} : { d: '' }), ...f, pic }); item = list + '.0'; } view = null; });
      if (!pic) toast('The film has no picture. Please choose one with “Use another picture”.');
    }
    return [el('label', {}, el('span', {}, 'Paste the link from YouTube or Vimeo'), input), say]; } }),
  publish: () => ({ title: 'Publish', draw: () => {
    const ch = changes(), both = ch.length > 1 && ch[0].look; if (!ch.length && plainly(C) !== plainly(site)) return [el('p', { className: 'hint' }, 'You have kept a design for later. Visitors do not see it, so there is nothing to publish.')]; if (!ch.length) return [el('p', { className: 'hint' }, 'Everything you have done is already on the site.')];
    return [el('p', { className: 'hint' }, ch.length === 1 ? 'This will change:' : 'These will change:'), el('ul', { className: 'rows' }, ch.map(c => el('li', {}, el('button', { className: 'go', disabled: c.gone, onclick: () => { if (c.look) return openView('design'); view = null; path === c.path ? draw() : visit(c.path); } }, el('span', {}, el('b', {}, c.name), el('small', {}, c.what)))))), el('br'), el('button', { className: 'big', onclick: publish }, both ? 'Publish everything' : 'Publish now'), both && el('button', { className: 'plain', onclick: () => { change(() => { keepLook(); C.look = JSON.parse(JSON.stringify(site.look)); }, { redraw: false }); publish(); } }, 'Publish all but the new design'), both && el('p', { className: 'hint after' }, 'The new design is then kept for later, under Design.'), el('button', { className: 'plain', onclick: () => { view = null; item = null; change(() => { const s = C.size; const l = C.looks; C = JSON.parse(JSON.stringify(site)); C.size = { ...s, ...C.size }; C.looks = l; }); toast('The draft is now the same as the site.', 'Undo', undo); } }, 'Leave these changes out')]; } }),
  history: () => ({ title: 'Earlier versions', draw: () => { const box = el('div', {}, 'One moment');
    store.history().then(list => box.replaceChildren(el('p', { className: 'hint' }, 'Choose one to see it here. The site itself does not change until you publish.'), el('ul', { className: 'rows' }, list.map((v, i) => el('li', {}, el('button', { className: 'go', onclick: async () => { const old = await store.text('content.json', v.sha); item = null; view = null; change(() => { old.size = { ...C.size, ...old.size }; old.faces = { ...C.faces, ...old.faces }; old.looks = C.looks; C = whole(old); }); toast('This is how it was. Publish to keep it.', 'Undo', undo); } }, el('span', {}, el('b', {}, new Date(v.date).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + (i ? '' : ', on the site now')), el('small', {}, v.text)))))))).catch(trouble); return [box]; } }),
  trouble: ({ title, text, buttons }) => ({ title, draw: () => [el('p', { className: 'hint' }, text), ...buttons.map(([t, f], i) => el('button', { className: i ? 'plain' : 'big', onclick: f }, t))] }),
};
function openView(name, o = {}) { leaving(); view = { name, ...VIEWS[name](o) }; if (name !== 'film') item = null; draw(); if (name === 'home') $('.up', top)?.remove(); }

/* ---------- saving happens by itself; publishing is a choice ---------- */
let dirty = false, saving = false, timer, publishing = false, live = '';
const plainly = c => bare({ ...c, looks: 0 }), main = s => s.slice(s.indexOf('<main'));
function changes() {
  const a = render({ ...site, look: C.look }, SITE), b = render(C, SITE), out = []; if (JSON.stringify(site.look) !== JSON.stringify(C.look)) out.push({ look: true, name: 'The design', what: 'All pages' });
  for (const [p, x] of Object.entries(b)) if (!a[p]) out.push({ path: p, name: nameOf(p), what: 'New page' }); else if (main(a[p].html) !== main(x.html) || a[p].html.match(/data-bg="\w+"/)[0] !== x.html.match(/data-bg="\w+"/)[0]) out.push({ path: p, name: nameOf(p), what: p.includes('/') && NAMES[p.split('/')[0]] ? NAMES[p.split('/')[0]] : '' });
  for (const p of Object.keys(a)) if (!b[p]) out.push({ path: p, name: a[p].title, what: 'Taken away', gone: true }); return out;
}
function touched() { dirty = true; live = ''; clearTimeout(timer); timer = setTimeout(save, 1500); bar(); }
async function save() {
  if (!dirty || saving || publishing) return; if (queue.length || running) return; saving = true; dirty = false; bar(); const now = JSON.stringify(C);
  try { if (bare(C) === bare(site)) { if (store.draft) await store.discard(); } else await store.save(JSON.parse(now)); failed = false; }
  catch (e) { dirty = true; if (e instanceof Conflict || e instanceof KeyError) { saving = false; return trouble(e); } failed = true; clearTimeout(timer); timer = setTimeout(save, 8000); }
  saving = false; bar(); if (dirty && !failed) { clearTimeout(timer); timer = setTimeout(save, 600); }
}
const state = (t, bad) => { const s = $('.state'); s.textContent = t; s.classList.toggle('bad', !!bad); };
function bar() {
  if (!C) return; const same = plainly(C) === plainly(site); $('[data-do=undo]').disabled = !past.length; $('[data-do=redo]').disabled = !future.length; $('.publish').disabled = publishing || same;
  if (failed) state('No connection. Trying again, please keep this open.', true); else if (publishing) state(live || 'Publishing'); else if (queue.length || running) state(`Saving pictures, ${queue.length + running} to go`); else if (dirty || saving) state('Saving'); else state(live || (same ? 'Everything is on the site' : 'Saved. Not on the site yet'));
}
function trouble(e) {
  console.warn(e);
  if (e instanceof Conflict) return openView('trouble', { title: 'Changed on another device', text: 'The studio was used somewhere else after you opened it here, so saving has stopped to protect that work.', buttons: [['Get the newest', async () => { dirty = false; location.reload(); }], ['Keep what I have here', async () => { store.draft = await store.ref('draft'); dirty = true; view = null; draw(); save(); }]] });
  if (e instanceof KeyError) return openView('trouble', { title: 'The key no longer works', text: 'GitHub does not accept the key of this studio any more. It has probably run out. Please ask the person who set up the site for a new one. Keep this window open if you have unsaved changes.', buttons: [['Try again', () => { view = null; draw(); dirty = true; send(); save(); }]] });
  toast('Something went wrong: ' + e.message);
}
async function publish(_, sure) {
  if (publishing) return; clearTimeout(timer); while (saving || queue.length || running) await wait(200); if (dirty) await save(); if (dirty || failed) return; publishing = true; view = null; bar(); draw();
  try {
    if (!sure && await store.moved()) { publishing = false; return openView('trouble', { title: 'The site was changed elsewhere', text: 'Someone has changed the site itself since you began. If you publish, your version replaces theirs.', buttons: [['Publish mine', () => publish(null, true)], ['Get the newest instead', async () => { await store.discard(); location.reload(); }]] }); }
    const out = render(C, SITE), old = new Set(Object.values(render(site, SITE)).map(p => p.image)), faces = new Set(Object.values(C.faces).map(f => f.id)), names = changes().map(c => c.name);
    for (const i of new Set(Object.values(out).map(p => p.image))) if (!old.has(i) && !(await store.has(card(i)))) { const b = await (await fetch(LIVE + i)).blob(); await store.upload(card(i), await P.share(b, /-900\.jpg$/.test(i) && !faces.has(i.slice(4, -8)))); }
    C.rev = Date.now(); await store.publish(C, out, 'Studio: ' + (names.slice(0, 6).join(', ') + (names.length > 6 ? ' and more' : '') || 'small changes')); site = JSON.parse(JSON.stringify(C));
    live = 'Published. It takes about a minute to appear.'; publishing = false; bar(); arriving(C.rev);
  } catch (e) { publishing = false; if (e instanceof Conflict || e instanceof KeyError) return trouble(e); toast('It was not published: ' + e.message, 'Try again', publish); bar(); }
}
async function arriving(rev) { for (let i = 0; i < 60; i++) { await wait(i ? 5000 : 800); if (C.rev !== rev) return; try { const j = await (await fetch(`${ROOT}content.json?${Date.now()}`, { cache: 'no-store' })).json(); if (j.rev === rev) { live = local ? 'Published on this computer' : 'It is on the site now'; bar(); toast(live + '.', 'See it', () => window.open(ROOT + (path && path + '/'), '_blank')); return; } } catch {} } }
let tick; function toast(text, act, fn) { const t = $('.toast'); clearTimeout(tick); t.replaceChildren(el('span', {}, text), act ? el('button', { onclick: () => { t.hidden = true; fn(); } }, act) : ''); t.hidden = false; tick = setTimeout(() => { t.hidden = true; }, 9000); }

/* ---------- buttons and keys ---------- */
function keys(e) { const m = e.metaKey || e.ctrlKey; if (m && e.key.toLowerCase() === 'z' && !e.target.closest?.('input,textarea,[contenteditable]')) { e.preventDefault(); e.shiftKey ? redo() : undo(); } if (m && e.key === 's') { e.preventDefault(); save(); } }
addEventListener('keydown', keys);
function look(on) { document.body.classList.toggle('look', on); frame.contentDocument?.documentElement.classList.toggle('looking', on); if (!on) draw(); }
$('.panel footer').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; ({ undo, redo, publish: () => openView('publish'), look: () => look(true), phone: () => b.setAttribute('aria-pressed', document.body.classList.toggle('phone')) })[b.dataset.do](); });
$('.back-to').addEventListener('click', () => look(false));
addEventListener('beforeunload', e => { if (dirty || saving || queue.length || running) e.preventDefault(); });

/* ---------- the door ---------- */
let spared = false; // opened with the spare password
async function key() {
  if (local) return ''; const got = await fetch('key.json', { cache: 'no-store' }); if (got.status === 404) throw new Error('The studio has no key yet. The person who sets up the site makes it, together with the password.'); const sealed = await got.json(), known = [await memory.get('lock'), await memory.get('before')].filter(Boolean); // just after a new password the old key can still be online for a minute
  for (const l of known) try { return await unseal(l, sealed); } catch {} if (known.length) { await memory.set('lock'); await memory.set('before'); }
  const door = $('.door'); door.hidden = false; door.password.focus();
  return new Promise(ok => door.addEventListener('submit', async e => { e.preventDefault(); const say = $('[role=alert]', door), b = $('button', door); b.disabled = true; say.textContent = ''; try { let t, lock = await lockFrom(door.password.value, sealed); try { t = await unseal(lock, sealed); if (door.stay.checked) await memory.set('lock', lock); } catch (x) { if (!sealed.spare) throw x; t = await unseal(await lockFrom(door.password.value, sealed.spare), sealed.spare); spared = true; } door.hidden = true; ok(t); } catch { say.textContent = 'That is not the password.'; door.password.select(); } b.disabled = false; }));
}
async function begin() {
  store = new Store(local ? new URL('../_github/local/site', location.href).href : 'https://api.github.com/repos/' + REPO, await key());
  if (!navigator.serviceWorker || !window.caches) throw new Error('This browser window cannot show the draft. A private window can be the reason; please use an ordinary one.');
  await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; await caches.delete('silla-draft'); cache = await caches.open('silla-draft');
  const got = await store.load(); site = whole(got.site); C = got.draft ? whole(got.draft) : JSON.parse(JSON.stringify(site)); if (got.draft) C.size = { ...site.size, ...C.size };
  await Promise.all(Object.keys(store.files).map(async p => { const b = await store.file(p); if (b) await cache.put(LIVE + p, new Response(b, { headers: { 'Content-Type': { jpg: 'image/jpeg', mp4: 'video/mp4', webp: 'image/webp', png: 'image/png' }[p.split('.').pop()] || 'image/jpeg' } })); }));
  const want = decodeURI(location.hash.slice(2)); await paint(false); path = pages[want] ? want : ''; frame.addEventListener('load', dress); frame.src = LIVE + (path && path + '/'); document.body.classList.remove('shut'); if (spared) openView('password', { forgot: true }); else if (path) draw(); else openView('home');
}
begin().catch(e => { console.error(e); $('.panel footer').hidden = true; document.body.classList.remove('shut'); header('The studio could not open'); body.replaceChildren(el('p', { className: 'hint' }, e instanceof KeyError ? 'The key no longer works. Please ask the person who set up the site for a new one.' : e.message), el('button', { className: 'big', onclick: () => location.reload() }, 'Try again')); });
