// What can be chosen under Design. The values themselves are explained in render.js (LOOK) and assets/looks.css.
import { LOOK, contrast, wordsOn } from './render.js';
import { slug } from './pictures.js';
export const WHOLE = [
  ['The first one', {}],
  ['Night', { paper: '#0e1016', accent: '#9db4ff', screen: 'dots' }],
  ['Under water', { screen: 'sea', accent: '#ffffff', menu: 'top', art: 'rows', films: 'roll' }],
  ['White room', { paper: '#ffffff', ink: '#17171c', accent: '#17171c', screen: 'plain', letters: 'times', title: 'times', caps: 'no', menu: 'top', works: 'grid', art: 'names', films: 'grid' }],
  ['Poster', { paper: '#ffd21f', ink: '#e8301c', accent: '#e8301c', screen: 'large', letters: 'helvetica', title: 'helvetica', name: 'large', menu: 'word', works: 'grid', art: 'names', films: 'grid' }],
  ['Letter', { paper: '#e9e4d8', ink: '#5a4632', accent: '#17171c', screen: 'plain', letters: 'courier', title: 'courier', caps: 'no', size: 'small', works: 'roll', art: 'rows', films: 'grid' }],
];
const LETTERS = [['jost', 'Jost'], ['work', 'Work'], ['helvetica', 'Helvetica'], ['times', 'Times'], ['courier', 'Courier']];
/** key, question, answers, the page where one sees it */
export const ASK = {
  menu: ['Menu', [['left', 'On the left'], ['top', 'In a row at the top'], ['word', 'Only the word Menu']]],
  name: ['Your name on the front page', [['small', 'In the corner'], ['large', 'Large, over the water']], ''],
  caps: ['Your name is written', [['yes', 'IN CAPITALS'], ['no', 'As usual']]],
  title: ['Letters of your name', LETTERS], letters: ['Letters of all other words', LETTERS],
  size: ['Size of the words', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']]],
  screen: ['Behind the pages', [['dots', 'Fine dots'], ['large', 'Large dots'], ['squares', 'Squares'], ['water', 'Soft water'], ['sea', 'The film itself'], ['plain', 'Nothing, only colour']], 'design'],
  works: ['Design works and exhibitions', [['one', 'One at a time'], ['grid', 'All at once'], ['roll', 'One under the other']], 'design'],
  art: ['The Art page', [['wall', 'A wall'], ['rows', 'One large picture under the other'], ['names', 'A list of names']], 'art'],
  films: ['Films', [['slits', 'Narrow openings'], ['grid', 'Side by side'], ['roll', 'Large, one under the other']], 'music-video-work'],
};
const any = l => l[Math.floor(Math.random() * l.length)], hsl = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
/** a design nobody has seen before. colours are drawn again until everything can be read */
export function surprise(film) {
  const o = { ...LOOK, film }; for (const k of Object.keys(ASK)) o[k] = any(ASK[k][1])[0]; if (Math.random() < .5) o.letters = o.title;
  const h = Math.random() * 360, dark = Math.random() < .35, loud = Math.random() < .4; o.paper = Math.random() < .2 ? '' : hsl(h, loud ? .8 : .25, dark ? .1 : loud ? .72 : .93);
  const p = o.paper || '#f1f0ea'; let n = 0; do { o.accent = hsl(Math.random() * 360, .9, .2 + Math.random() * .6); } while (contrast(o.accent, p) < 4.5 && ++n < 300); if (n >= 300) o.accent = wordsOn(p);
  if (o.paper) o.ink = hsl((h + any([0, 150, 180, 210])) % 360, .7, dark ? .6 : .42); return o;
}
/** a film for the front page: is it one that every browser can play, how light is it, and one picture from it */
export async function frontFilm(file) {
  if (file.size > 20e6) throw new Error(`The film is ${Math.round(file.size / 1e6)} MB. It should be under 20 MB, best under 10, so the front page opens quickly.`);
  const bytes = new Uint8Array(await file.arrayBuffer()), has = w => { const c = [...w].map(x => x.charCodeAt(0)); for (let i = bytes.indexOf(c[0]); i >= 0; i = bytes.indexOf(c[0], i + 1)) if (c.every((x, k) => bytes[i + k] === x)) return true; return false; };
  if (!has('ftyp') || !has('avc1')) throw new Error('This film would not play for everyone. Please save it as MP4 with H.264.');
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: URL.createObjectURL(file) }), when = e => new Promise((ok, no) => { v.addEventListener(e, ok, { once: true }); v.addEventListener('error', () => no(new Error('The film could not be opened.')), { once: true }); setTimeout(() => no(new Error('The film could not be opened.')), 15000); });
  await when('loadeddata'); const W = v.videoWidth, H = v.videoHeight, c = document.createElement('canvas'), p = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), all = []; if (!W || !isFinite(v.duration)) throw new Error('The film could not be opened.'); c.width = c.height = 48; p.width = W; p.height = H;
  for (let i = 0; i < 5; i++) { const s = when('seeked'); v.currentTime = v.duration * (i + .5) / 5; await s; if (!i) p.getContext('2d').drawImage(v, 0, 0); x.drawImage(v, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; for (let k = 0; k < d.length; k += 4) all.push((d[k] * .3 + d[k + 1] * .6 + d[k + 2] * .1) / 255); }
  all.sort((a, b) => a - b); const lo = all[Math.floor(all.length * .12)], hi = Math.max(all[Math.floor(all.length * .9)], lo + .08), id = `${slug(file.name.replace(/\.\w+$/, ''))}-${Math.random().toString(36).slice(2, 7)}`; URL.revokeObjectURL(v.src);
  return { film: { src: `video/${id}.mp4`, pic: `video/${id}.jpg`, lo: +lo.toFixed(3), hi: +hi.toFixed(3) }, size: { [`video/${id}.jpg`]: [W, H] }, files: { [`video/${id}.mp4`]: file.slice(0, file.size, 'video/mp4'), [`video/${id}.jpg`]: await new Promise(ok => p.toBlob(ok, 'image/jpeg', .85)) } };
}
