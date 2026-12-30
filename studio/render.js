// Turns content.json into the pages of the site. The same code runs in the studio (in the browser) and in _source/build.mjs.
export const NAME = 'Sigurlaug Gísladóttir';
const NAV = [['mr-silla', 'Mr. Silla'], ['art', 'Art'], ['music-video-work', 'Music Video Work'], ['design', 'Design'], ['commercial-music', 'Commercial music'], ['about', 'About / Contact']];
const GROUND = { '': 'sea', about: 'flat', 'mr-silla': 'flat', 'mr-silla/videos': 'silla', art: 'art', 'art/video-works': 'lines', 'music-video-work': 'lines', design: 'print', 'commercial-music': 'groove' };
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const PLACE = { sleeve: 'Album and single artwork', poster: 'Posters' };
export const h = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
export const link = u => /^(https?:|mailto:)/i.test(u || '') ? u : u ? 'https://' + String(u).replace(/^[a-z]+:\/*/i, '') : '';
export const day = d => `${+d.slice(8)} ${MONTHS[d.slice(5, 7) - 1]}`;
/** the pictures that can stand for Mr. Silla in the menu: the portraits and the stills of the songs */
export const menuPics = C => [...new Set([...Object.values(C.faces).map(f => f.id), ...C.songs.map(s => s.pic)].filter(Boolean))];
export const thumb = i => `img/t/${i.split('/').pop().split('.')[0]}.jpg`;
export const card = i => `img/share/${i.split('/').pop().split('.')[0].replace(/-900$/, '')}.jpg`;
/** the design. these are the values of the site as it was first made; content.json only needs what differs. '' for a colour: each page has its own, and the name follows the other words */
export const LOOK = { menu: 'left', name: 'small', caps: 'yes', title: 'work', letters: 'jost', size: 'normal', accent: '', paper: '', ink: '', screen: 'dots', works: 'one', art: 'wall', films: 'slits', film: null };
const hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '', lin = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
export const light = c => { const [r, g, b] = lin(c); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
/** the words are always readable: dark on a light colour, light on a dark one */
export const wordsOn = c => light(c) > .18 ? '#17171c' : '#f6f5f1';
// SILLA lies inside the name, in the right order: SIgurLaug GísLAdóttir. those letters (k) stay when it folds (assets/site.js)
const letters = ['Sigurlaug', 'Gísladóttir'].map((w, r) => `<span class="row" aria-hidden="true">${[...w].map((c, i) => `<i${(r ? [3, 4] : [0, 1, 5]).includes(i) ? ' class="k"' : ''}>${c}</i>`).join('')}</span>`).join('');
export const shown = { film: x => !!(x.pic && (x.yt || x.vimeo || x.file)), work: x => !!x.id, show: x => /^\d{4}-\d\d-\d\d$/.test(x.date || '') && !!x.city, exhibition: e => !!e.name && e.works.some(shown.work) };

/** returns { path: { html, title } }. edit: marks every text and work, so the studio knows what was clicked */
export function render(C, { edit = false, address = 'https://www.making-records.com/', hidden = true, today = '' } = {}) {
  const pages = {}, size = C.size, K = { ...LOOK, ...C.look }, sheet = K.works !== 'one';
  const wear = ['menu', 'name', 'caps', 'title', 'letters', 'size', 'works', 'art', 'films'].filter(k => K[k] !== LOOK[k] && /^[a-z]+$/.test(K[k])).map(k => ` ${k}-${K[k]}`).join('');
  const T = (k, s) => edit ? `<span data-k="${k}">${h(s)}</span>` : h(s);
  const at = k => edit ? ` data-item="${k}"` : '';
  const live = (list, k, ok) => list.map((x, i) => ({ ...x, k: `${k}.${i}` })).filter(ok);
  const EX = live(C.exhibitions, 'exhibitions', shown.exhibition).map(e => ({ ...e, works: live(e.works, e.k + '.works', shown.work), title: `${e.name} ${e.year}`.trim() }));
  const VI = live(C.videos, 'videos', shown.film), SO = live(C.songs, 'songs', shown.film), VW = live(C.visuals, 'visuals', shown.film), CO = live(C.commercial.films, 'commercial.films', shown.film), DE = live(C.design, 'design', shown.work);
  const SUBS = {
    'mr-silla': [['listen/', 'Listen + Shop'], ['videos/', 'Videos'], ['shows/', 'Tour'], ['photos/', 'Photos']],
    art: [...EX.map(e => [e.slug + '/', e.title]), ...(VW.length ? [['video-works/', 'Video works']] : [])],
    'music-video-work': VI.map(v => [v.slug + '/', v.t, v.by]), design: [['artwork/', PLACE.sleeve], ['posters/', PLACE.poster]], 'commercial-music': CO.map((c, n) => [`#w${n + 1}`, c.t]) };
  const src = (r, w) => w.file ? `data-film="${r}video/${w.file}.mp4"` : w.vimeo ? `data-embed="https://player.vimeo.com/video/${h(w.vimeo)}?autoplay=1&amp;dnt=1"` : `data-embed="https://www.youtube-nocookie.com/embed/${h(w.yt)}?autoplay=1&amp;rel=0&amp;playsinline=1"`;
  const big = (r, i) => i.includes('/') ? r + i : `${r}img/${i}-1800.jpg`, small = (r, i) => i.includes('/') ? r + i : `${r}img/${i}-900.jpg`;
  const face = (r, k, alt = NAME) => { const f = C.faces[k]; return `<img class="w face ${k === 'whole' || f.whole ? 'whole' : h(k)}" data-tone="${f.tone}" data-src="${r}${f.src}" width="${f.size[0]}" height="${f.size[1]}" alt="${h(alt)}"${at('face:' + k)}>`; };
  const head = (title, sub = '') => `<div class="head${NAV.some(n => n[1] === title) ? ' same' : ''}"><h1>${h(title)}</h1>${sub ? `<p>${h(sub)}</p>` : ''}</div>`;
  const img = (r, i, alt = '') => `<img class="w" data-src="${big(r, i)}" alt="${h(alt)}">`;
  /* films as lines, one under the other: one can open while the others stay in sight */
  const slits = (r, works, title, { sub = '', under = '' } = {}) => {
    let o = head(title, sub) + `<section class="slits closed">`;
    works.forEach((w, n) => {
      const [x, y] = size[w.pic] || [1280, 720];
      o += `<div class="slit" id="w${n + 1}" style="--a:${(x / y).toFixed(3)}"${at(w.k)}><button class="hole" ${src(r, w)} aria-label="Play ${h(w.t)}"><img src="${big(r, w.pic)}" alt="" width="${x}" height="${y}"></button><div class="cap"><div class="say">${T(w.k + '.t', w.t)}<div class="told">` + (w.d ? `<span class="long">${T(w.k + '.d', w.d)}<br></span>` : w.by ? `${T(w.k + '.by', w.by)}<br>` : '') + '<button class="play">Play</button>' + (w.slug ? ` <a class="more-on" href="${w.slug}/">Credits</a>` : '') + '</div></div></div></div>';
    });
    return o + '</section>' + (under ? `<section class="under">${under}</section>` : '');
  };
  /* works one at a time, with the strip below */
  const stage = (r, works, title = '', sub = '', subk = '') => {
    let o = subk && edit ? head(title, ' ').replace('<p> </p>', `<p>${T(subk, sub)}</p>`) : head(title, sub);
    if (sheet) return o + '<section class="sheet">' + works.map((w, n) => {
      const [x, y] = size[w.id] || [900, 900], t = w.t || '', pic = `<img src="${K.works === 'grid' ? small(r, w.id) : big(r, w.id)}" alt="${h(t)}" width="${x}" height="${y}"${n > 3 ? ' loading="lazy"' : ''}>`;
      return `<figure id="w${n + 1}" style="--a:${(x / y).toFixed(4)}"${at(w.k)}>${K.works === 'grid' ? `<button class="nearer" data-big="${big(r, w.id)}" aria-label="${h(t || 'Work')}, larger">${pic}</button>` : pic}<figcaption>${t === title ? '' : T(w.k + '.t', t)}${w.d ? `<br>${T(w.k + '.d', w.d)}` : ''}</figcaption></figure>`;
    }).join('') + '</section>';
    works.forEach((w, n) => {
      const t = w.t || '', box = works.length > 1 ? `<button class="box next" aria-label="Next work">${img(r, w.id, t)}</button>` : `<div class="box">${img(r, w.id, t)}</div>`;
      o += `<section class="work" id="w${n + 1}"${at(w.k)}><figure>${box}<figcaption>${t === title ? '' : T(w.k + '.t', t)}${w.d ? `<br>${T(w.k + '.d', w.d)}` : ''}</figcaption></figure></section>`;
    });
    if (works.length > 1) o += '<nav class="strip" aria-label="Works on this page">' + works.map((w, n) => { const [x, y] = size[w.id] || [96, 96]; return `<a href="#w${n + 1}" aria-label="${h(w.t)}"><img src="${r}${thumb(w.id)}" alt="" width="${Math.max(1, Math.round(x * 96 / y))}" height="96"></a>`; }).join('') + '</nav>';
    return o;
  };
  // what the menu shows of each page while the hand is on its name: small picture | large picture | thumbnail
  const FP = k => C.faces[k]?.id, first = l => l[0]?.id;
  const PEEK = { 'mr-silla': menuPics(C).includes(C.silla.menu) ? C.silla.menu : FP(C.silla.face), 'mr-silla/listen/': FP(C.listen.face), 'mr-silla/videos/': (SO.find(v => /^underneath/i.test(v.t)) || SO[0])?.pic, 'mr-silla/shows/': FP(C.tour.face), 'mr-silla/photos/': FP(C.photos.find(k => C.faces[k]?.original)), art: (EX[2] || EX[0])?.cover, 'art/video-works/': VW.at(-1)?.pic, 'music-video-work': (VI.find(v => v.slug === 'give-in') || VI[0])?.pic, design: (DE[1] || DE[0])?.id, 'design/artwork/': (DE.find(d => /^hands on hands/i.test(d.t || '')) || DE.find(d => d.kind !== 'poster'))?.id, 'design/posters/': first(DE.filter(d => d.kind === 'poster')), 'commercial-music': CO[0]?.pic, about: (SO.find(v => /^underneath/i.test(v.t)) || SO[0])?.pic };
  EX.forEach(e => { PEEK[`art/${e.slug}/`] = e.cover || e.works[0].id; }); VI.forEach(v => { PEEK[`music-video-work/${v.slug}/`] = v.pic; }); CO.forEach((c, n) => { PEEK[`commercial-music/#w${n + 1}`] = c.pic; });
  const UNDER = k => (k === 'mr-silla/videos/' || k === 'about') && /underneath/.test(PEEK[k] || ''); // both eyes in view, and a little deeper: a pale picture
  const peek = (r, k) => PEEK[k] ? ` data-peek="${small(r, PEEK[k])}|${big(r, PEEK[k])}|${PEEK[k].includes("/") ? r + PEEK[k] : r + thumb(PEEK[k])}|${UNDER(k) ? '.25,0,.75,1' : Object.values(C.faces).find(f => f.near && f.id === PEEK[k])?.near.join() || ''}|${UNDER(k) ? 1.4 : /^(art|commercial-music)\b/.test(k) ? .45 : ''}|1"` : '';
  const menu = (r, path) => {
    const cur = path.split('/')[0]; let o = '';
    for (const [s, n] of NAV) {
      let subs = '';
      if (SUBS[s]?.length) subs = `<button class="more" aria-expanded="false" aria-label="${h(n)}, sub pages"></button><ul${SUBS[s].length > 9 ? ' class="many"' : ''}>` + SUBS[s].map(([u, t, by], i) => `<li style="--i:${i}"><a href="${r}${s}/${u}"${path === `${s}/${u}`.replace(/\/$/, '') ? ' class="now" aria-current="page"' : ''}${peek(r, `${s}/${u}`)}>${h(t)}${by ? `<small>${h(by)}</small>` : ''}</a></li>`).join('') + '</ul>';
      o += `<li><a href="${r}${s}/"${s === cur ? ' class="now"' : ''}${s === path ? ' aria-current="page"' : ''}${peek(r, s)}>${n}</a>${subs}</li>`;
    }
    return `<nav id="menu" aria-label="Main"><button class="burger" aria-expanded="false" aria-label="Menu"><span>Menu</span><i></i></button><ul class="m">${o}</ul></nav>`;
  };
  function page(path, title, main, { cls = '', desc = '', image = 'video/sea.jpg', ground = '', portrait = '' } = {}) {
    const r = path ? '../'.repeat(path.split('/').length) : '', t = title ? `${title} – ${NAME}` : NAME, tone = portrait && C.faces[portrait] ? C.faces[portrait].tone : '';
    const bg = K.screen === 'sea' && !tone ? 'sea' : ground || GROUND[path] || GROUND[path.split('/')[0]], printed = bg !== 'sea' && !tone, paper = hex(K.paper), own = hex(K.accent), accent = own && bg === 'sea' && contrast(own, '#56626a') < 2 ? '#ffffff' : own, film = K.film?.src ? K.film : null; cls ||= 'stage';
    const style = [tone ? `--paper:${tone}` : '', printed && paper ? `--paper:${paper};--ink:${wordsOn(paper)}` : '', accent ? `--name:${accent}` : ''].filter(Boolean).join(';');
    const data = printed ? (paper ? ` data-paper="${paper}"` : '') + (hex(K.ink) ? ` data-ink="${K.ink}"` : '') + (K.screen !== 'dots' ? ` data-screen="${h(K.screen)}"` : '') : '';
    if (film && image === 'video/sea.jpg') image = film.pic; desc ||= 'Sigurlaug Gísladóttir is an Icelandic artist, musician and video director.';
    let nm = `<a class="name${/^mr-silla/.test(path) ? ' silla' : ''}" href="${r || './'}" aria-label="${NAME}"><b class="mr" aria-hidden="true">Mr.</b>${letters}</a>`; if (!path) nm = `<h1>${nm}</h1>`;
    pages[path] = { title: title || 'Front page', image, html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(t)}</title><meta name="description" content="${h(desc)}">${hidden ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${h(t)}"><meta property="og:description" content="${h(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${NAME}"><meta property="og:url" content="${address}${path ? path + '/' : ''}"><meta property="og:image" content="${address}${card(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="96x96" href="${r}img/icon-wink.png"><link rel="apple-touch-icon" href="${r}img/icon-wink-touch.png"><link rel="preload" href="${r}fonts/work.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}assets/site.css"><link rel="stylesheet" href="${r}assets/looks.css"><script src="${r}assets/grounds.js" defer></script><script src="${r}assets/site.js" defer></script></head>
<body class="${cls}${wear}" data-bg="${bg}"${tone ? ` data-tone="${tone}"` : ''}${data}${style ? ` style="${style}"` : ''}><a class="skip" href="#main">Skip to content</a>
<div id="sea" aria-hidden="true"><video muted loop playsinline autoplay ${film ? `poster="${r}${h(film.pic)}" data-big="${r}${h(film.src)}" data-small="${r}${h(film.src)}" data-levels="${+film.lo},${+film.hi}"` : `poster="${r}video/sea.jpg" data-big="${r}video/sea.mp4" data-small="${r}video/sea-small.mp4"`}></video><canvas></canvas></div>
<header class="corner">${nm}${menu(r, path)}</header>
<main id="main" tabindex="-1">${main(r)}</main>
</body></html>` };
  }
  const og = i => i ? `img/${i}-900.jpg` : undefined, og2 = k => og(C.faces[k]?.id), out = 'target="_blank" rel="noopener"';
  const mail = u => `<a href="mailto:${h(u)}">${h(u)}</a>`, links = (list, k) => list.filter(l => l.u && l.t).map((l, i) => `<a href="${h(link(l.u))}" ${out}>${T(`${k}.${list.indexOf(l)}.t`, l.t)}</a>`).join('<br>');

  page('', '', () => '', { cls: 'home' });
  const A = C.about;
/* like the words on the wall beside a painting: who it is, large; then the story, small; and how to write, along the floor */
  page('about', 'About / Contact', r => {
    // a film named “in quotes” leads to its page, and so does the first Mr. Silla
    let silla = 0; const told = (i, p) => edit ? T('about.text.' + i, p) : h(p).replace(/“([^”]+)”/g, (q, t) => { const v = VI.find(v => h(v.t).toLowerCase() === t.toLowerCase()); return v ? `“<a href="${r}music-video-work/${v.slug}/">${t}</a>”` : q; }).replace(/Mr\. Silla/, m => silla++ ? m : `<a href="${r}mr-silla/">${m}</a>`);
    const [who = '', ...rest] = A.text, story = rest.map((p, i) => [i + 1, p]).filter(([, p]) => p || edit), way = (t, x) => x ? `<div><h2>${t}</h2><p>${x}</p></div>` : '';
    return `<section class="flow bio"><h1 hidden>About / Contact</h1><p class="who">${T('about.text.0', who)}</p><div class="story">${story.map(([i, p]) => `<p>${told(i, p)}</p>`).join('')}</div><div class="write">${way('Contact', A.mails.map(mail).join('<br>'))}${way('Booking', A.booking && mail(A.booking))}${way('Elsewhere', links(A.links, 'about.links'))}</div></section>${face(r, A.face)}`;
  }, { cls: 'mixed', desc: A.text.slice(0, 2).join(' '), image: og2(A.face), portrait: A.face });

  page('mr-silla', 'Mr. Silla', r => head('Mr. Silla') + face(r, C.silla.face, 'Mr. Silla') + '<nav class="onward" aria-label="Mr. Silla">' + SUBS['mr-silla'].map(([u, t]) => `<a href="${u}">${h(t)}</a>`).join('') + '</nav>', { cls: 'mixed', desc: 'Mr. Silla: listen, watch and shop.', image: og2(C.silla.face), portrait: C.silla.face });
  const spotify = u => (/open\.spotify\.com\/(?:intl-\w+\/)?(?:embed\/)?((?:album|playlist|track|artist)\/\w+)/.exec(u) || [])[1];
  page('mr-silla/listen', 'Listen + Shop, Mr. Silla', r => `<section class="flow shop"><h1 hidden>Listen + Shop</h1><div class="albums">${C.listen.players.filter(p => spotify(p.u)).map(p => `<div class="album"><iframe title="${h(p.t)} on Spotify" loading="lazy" src="https://open.spotify.com/embed/${spotify(p.u)}" allow="encrypted-media; fullscreen"></iframe></div>`).join('')}</div><p class="doors">${links(C.listen.links, 'listen.links')}</p>
</section>${face(r, C.listen.face)}`, { cls: 'mixed', desc: 'Listen to Mr. Silla.', image: og2(C.listen.face), portrait: C.listen.face });
  page('mr-silla/videos', 'Videos, Mr. Silla', r => slits(r, SO, 'Videos', { sub: 'Mr. Silla' }), { cls: 'mixed', desc: 'Videos by Mr. Silla.', image: og2('videos') });
  /* every show is written down once; the browser moves a show to the past when its day is over (assets/site.js) */
  page('mr-silla/shows', 'Tour, Mr. Silla', r => {
    const now = today || new Date().toLocaleDateString('sv'), all = live(C.tour.shows, 'tour.shows', shown.show).sort((a, b) => a.date < b.date ? -1 : 1), next = all.filter(s => s.date >= now), past = all.filter(s => s.date < now).reverse();
    const rows = list => { let y = ''; return list.map(s => { const n = s.date.slice(0, 4), b = n === y ? '' : n; y = n; return `<li${at(s.k)}><b>${b}</b><time datetime="${s.date}">${day(s.date)}</time><span>${T(s.k + '.city', s.city)}</span><span>${T(s.k + '.venue', s.venue)}${s.note ? `<i>${T(s.k + '.note', s.note)}</i>` : ''}${s.tickets ? `<a href="${h(link(s.tickets))}" ${out}>Tickets</a>` : ''}</span></li>`; }).join(''); };
    return `<section class="flow tour"><h1 hidden>Tour</h1><div class="none"${next.length ? ' hidden' : ''}>${C.tour.quiet.map((p, i) => `<p>${T('tour.quiet.' + i, p)}</p>`).join('')}</div><ul class="dates next">${rows(next)}</ul><p>booking: ${mail(A.booking)}</p></section>${face(r, C.tour.face)}<section class="gone"><h2>Past shows</h2><ul class="dates past">${rows(past)}</ul></section>`;
  }, { cls: 'mixed', desc: 'Mr. Silla live: coming and past shows.', image: og2(C.tour.face), portrait: C.tour.face });
  const PH = C.photos.filter(k => C.faces[k]?.original);
  page('mr-silla/photos', 'Photos, Mr. Silla', r => head('Photos', 'Mr. Silla') + PH.map((k, n) => {
    const o = C.faces[k].original, mb = o.bytes / 1e6, get = `href="${r}${o.src}" download="Mr-Silla-${n + 1}.jpg"`;
    return `<section class="work" id="w${n + 1}"${at('face:' + k)}><figure><a class="take" ${get} aria-label="Download photo ${n + 1} in full size">${face(r, k)}</a><figcaption><a class="take" ${get}>Download original</a><br><span>${o.size[0]} × ${o.size[1]} px, ${mb.toFixed(mb >= 2 ? 0 : 1)} MB</span></figcaption></figure></section>`;
  }).join('') + '<nav class="strip" aria-label="Photos">' + PH.map((k, n) => { const i = C.faces[k].id, [x, y] = size[i]; return `<a href="#w${n + 1}" aria-label="Photo ${n + 1}"><img src="${r}${thumb(i)}" alt="" width="${Math.max(1, Math.round(x * 96 / y))}" height="96"></a>`; }).join('') + '</nav>', { desc: 'Photos of Mr. Silla.', image: og2(PH[0]), portrait: PH[0] });

  /* art is one passage through all works (assets/rooms.js): every page of it carries the whole list. the plain list is for browsers that cannot draw it.
     in the studio, and with the other designs, the works stand one at a time or all at once as before */
  const fly = !edit && EX.length && K.works === 'one' && K.art === 'wall';
  const passage = JSON.stringify({ at: 'art/', ex: EX.map(e => ({ slug: e.slug, t: e.title, place: e.place || '', works: e.works.map(w => ({ id: w.id, t: w.t || '', d: w.d || '', asp: +((size[w.id] || [1, 1])[1] / (size[w.id] || [1, 1])[0]).toFixed(4) })) })) }).replace(/</g, '\\u003c');
  const through = (r, title, sub, rows) => head(title, sub) + `<section class="plain">${rows}</section><script type="application/json" class="passage">${passage}</script>`;
  const plainly = (r, e) => e.works.map((w, n) => { const [x, y] = size[w.id] || [900, 900]; return `<figure id="w${n + 1}"><img src="${small(r, w.id)}" alt="${h(w.t)}" width="${x}" height="${y}" loading="lazy"><figcaption>${h(w.t)}${w.d ? `<br>${h(w.d)}` : ''}</figcaption></figure>`; }).join('');

  /* the other designs: the Art page is a wall, one large work from each exhibition */
  page('art', 'Art', r => {
    if (fly) return through(r, EX[0].title, EX[0].place, plainly(r, EX[0])); // art begins at the first work
    const hang = (u, t, d, ims, first, k) => {
      const n = Math.max(0, ims.findIndex(i => i[0] === first)), i = ims[n][0], [x, y] = size[i];
      return [y / x, `<figure class="hang" style="--a:${(x / y).toFixed(4)}"${at(k)}><a class="leaf" href="${u}/" aria-label="${h(t)}"><img src="${big(r, i)}" alt="" width="${x}" height="${y}"></a><div class="scrub" role="slider" tabindex="0" aria-label="Works in ${h(t)}" aria-valuemin="1" aria-valuemax="${ims.length}" aria-valuenow="${n + 1}" data-first="${n}" data-leaves="${ims.map(q => small(r, q[0])).join('|')}" data-names="${ims.map(q => h(q[1])).join('|')}">${ims.map((_, q) => q === n ? '<i class="on"></i>' : '<i></i>').join('')}</div><figcaption><a href="${u}/">${h(t)}</a><span class="which" aria-hidden="true"></span><br><span class="where">${h(d)}</span></figcaption></figure>`];
    };
    const plain = t => /^(Installation view|Exhibition poster)$/.test(t) ? '' : t || '';
    const figs = EX.map(e => hang(e.slug, e.title, e.place, e.works.map(w => [w.id, plain(w.t)]), e.wall, e.k)); if (VW.length) figs.push(hang('video-works', 'Video works', '', VW.map(v => [v.pic, v.t]), C.visualsWall, 'visuals'));
    // two columns that end on the same line: their widths follow from the shapes of the works. each new work goes where there is most room
    let half = Math.ceil(figs.length / 2), sum = l => l.reduce((a, f) => a + f[0], 0) || 1; const a = figs.slice(0, half), b = figs.slice(half), L = sum(a), q = L / sum(b);
    if (K.art === 'wall') {
      const walk = (u, t, d, ims, first, k) => `<figure class="walk"${at(k)}><div class="way" data-first="${Math.max(0, ims.findIndex(i => i[0] === first))}">${ims.map(([i, n], q) => { const [x, y] = size[i] || [4, 3]; return `<a class="stand" href="${u}/#w${q + 1}" style="--a:${(x / y).toFixed(4)}${i.includes('/') ? '' : `;background-image:url(${r}${thumb(i)})`}" aria-label="${h([t, n || q + 1].join(', '))}" data-t="${h(n)}"><img ${q < 3 ? '' : 'loading="lazy" '}src="${small(r, i)}" alt="" width="${x}" height="${y}"></a>`; }).join('')}</div><div class="dots" aria-hidden="true">${'<i></i>'.repeat(ims.length)}</div><figcaption><span class="which" aria-hidden="true"></span><a class="t" href="${u}/">${h(t)}</a><span class="where">${h(d)}</span></figcaption></figure>`;
      return head('Art') + '<section class="walks">' + EX.map(e => walk(e.slug, e.title, e.place, e.works.map(w => [w.id, plain(w.t)]), e.wall, e.k)).join('') + (VW.length ? walk('video-works', 'Video works', '', VW.map(v => [v.pic, v.t]), C.visualsWall, 'visuals') : '') + '</section>';
    }
    return head('Art') + `<section class="wall" style="--l:${L.toFixed(4)};--q:${q.toFixed(4)}${a.length > 2 ? `;--more:${a.length - 2}` : ''}"><div>${a.map(f => f[1]).join('')}</div><div>${b.map(f => f[1]).join('')}</div></section>`;
  }, { cls: fly ? 'mixed bare' : 'mixed', desc: 'Exhibitions and video works by Sigurlaug Gísladóttir.', image: og((EX[2] || EX[0])?.cover) });
  for (const e of EX) page('art/' + e.slug, e.title, r => fly ? through(r, e.title, e.place, plainly(r, e)) : stage(r, e.works, e.title, e.place, e.k + '.place'), { cls: fly ? 'mixed bare' : sheet ? 'mixed' : '', desc: e.place, image: og(e.cover || e.works[0].id), ground: fly ? 'art' : e.ground || 'art' });
  if (VW.length) page('art/video-works', 'Video works', r => slits(r, VW, 'Video works'), { cls: fly ? 'mixed bare' : 'mixed', desc: 'Video works by Sigurlaug Gísladóttir.', image: VW.at(-1).pic });

  page('music-video-work', 'Music Video Work', r => slits(r, VI, 'Music Video Work'), { cls: 'mixed', desc: 'Music videos directed by Sigurlaug Gísladóttir.', image: (VI.find(v => v.slug === 'give-in') || VI[0])?.pic });
  VI.forEach((v, n) => {
    const x = VI[(n + 1) % VI.length], cr = v.cr.filter(Boolean);
    page('music-video-work/' + v.slug, `${v.t}, ${v.by}`, r => `<section class="flow"${at(v.k)}><div class="film"><button ${src(r, v)} aria-label="Play ${h(v.t)}">${img(r, v.pic, v.t)}</button></div><h1>${T(v.k + '.t', v.t)}. ${T(v.k + '.by', v.by)}${v.year ? `, ${T(v.k + '.year', v.year)}` : ''}</h1><p><button class="play">Play</button></p>${v.note ? `<p>${T(v.k + '.note', v.note)}</p>` : ''}<p>${v.cr.map((c, i) => c ? T(`${v.k}.cr.${i}`, c) : '').filter(Boolean).join('<br>')}</p>${v.quote ? `<p>“${T(v.k + '.quote', v.quote)}”<br>${T(v.k + '.quoteBy', v.quoteBy)}</p>` : ''}<p>Next: <a href="../${x.slug}/">${h(x.t)}, ${h(x.by)}</a></p></section>`, { cls: 'mixed', desc: `${v.t} by ${v.by}.${cr[0] ? ` ${cr[0]}.` : ''}`, image: v.pic });
  });

  for (const [u, t, ws] of [['design', 'Design', DE], ['design/artwork', PLACE.sleeve, DE.filter(d => d.kind !== 'poster')], ['design/posters', PLACE.poster, DE.filter(d => d.kind === 'poster')]]) page(u, t, r => stage(r, ws, t), { cls: sheet ? 'mixed' : '', desc: t + ' by Sigurlaug Gísladóttir.', image: og((ws[1] || ws[0])?.id) });
  page('commercial-music', 'Commercial music', r => slits(r, CO, 'Commercial music', { under: C.commercial.intro.map((p, i) => `<p>${T('commercial.intro.' + i, p)}</p>`).join('') }), { cls: 'mixed', desc: C.commercial.intro[0], image: CO[0]?.pic });
  return pages;
}
