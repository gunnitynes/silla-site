// Pictures are made ready in the browser: the sizes the site needs, right way up, never altered.
import { thumb, card } from './render.js';
export const slug = s => String(s).replace(/[ðÐ]/g, 'd').replace(/[þÞ]/g, 'th').replace(/[æÆ]/g, 'ae').replace(/[øØ]/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'work';
const rand = () => Math.random().toString(36).slice(2, 7), name = f => `${slug((f.name || 'picture').replace(/\.\w+$/, ''))}-${rand()}`;
async function read(f) { try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw new Error(`“${f.name || 'This file'}” could not be opened. JPG, PNG and WebP always work.`); } }
function paint(w, h, draw, type = 'image/jpeg', q = .87) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; draw(x, c.width, c.height); return new Promise(ok => c.toBlob(b => ok(Object.assign(b, { px: [c.width, c.height] })), type, q)); }
const white = (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); };
function within(im, max) { const s = Math.min(1, max / Math.max(im.width, im.height)); return paint(im.width * s, im.height * s, (x, w, h) => { white(x, w, h); x.drawImage(im, 0, 0, w, h); }); }
function cover(im, W, H, fy = .5) { const s = Math.max(W / im.width, H / im.height), w = im.width * s, h = im.height * s; return paint(W, H, x => { white(x, W, H); x.drawImage(im, (W - w) / 2, (H - h) * fy, w, h); }); }
const strip = im => paint(im.width * 96 / im.height, 96, (x, w, h) => { white(x, w, h); x.drawImage(im, 0, 0, w, h); });
/** the picture beside a shared link: artworks whole on paper, photographs and films fill it */
export async function share(im, whole) { if (im instanceof Blob) im = await read(im); if (!whole) return cover(im, 1200, 630, .3); const s = Math.min(1080 / im.width, 570 / im.height), w = im.width * s, h = im.height * s; return paint(1200, 630, x => { x.fillStyle = '#f1f0ea'; x.fillRect(0, 0, 1200, 630); x.drawImage(im, (1200 - w) / 2, (630 - h) / 2, w, h); }); }

export async function work(file) {
  const im = await read(file), id = name(file), [b, s, t, c] = [await within(im, 1800), await within(im, 900), await strip(im), await share(im, true)];
  return { id, size: { [id]: s.px }, files: { [`img/${id}-1800.jpg`]: b, [`img/${id}-900.jpg`]: s, [thumb(id)]: t, [card(id)]: c } };
}
export async function film(file, title) {
  const im = await read(file), pic = `img/film/${slug(title || file.name || 'film')}-${rand()}.jpg`;
  return { pic, size: { [pic]: [1280, 720] }, files: { [pic]: await cover(im, 1280, 720), [card(pic)]: await share(im, false) } };
}
/** a portrait melts into the page: its wall colour becomes the page, and the left side dissolves. whole: fills the window, untouched */
export async function portrait(file, whole) {
  const w = await work(file), im = await read(file), key = w.id, probe = document.createElement('canvas'); probe.width = 40; probe.height = 40; const p = probe.getContext('2d', { willReadFrequently: true }); p.drawImage(im, 0, 0, 40, 40);
  const d = p.getImageData(0, 0, 40, 40).data, edge = []; for (let y = 0; y < 26; y++) for (let x = 0; x < 5; x++) edge.push([0, 1, 2].map(c => d[(y * 40 + x) * 4 + c]));
  const mid = c => edge.map(e => e[c]).sort((a, b) => a - b)[edge.length >> 1], tone = '#' + [0, 1, 2].map(c => mid(c).toString(16).padStart(2, '0')).join(''), s = Math.min(1, (whole ? 3000 : 1800) / Math.max(im.width, im.height));
  const f = await paint(im.width * s, im.height * s, (x, W, H) => { if (whole) white(x, W, H); x.drawImage(im, 0, 0, W, H); if (whole) return; x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, W * .32, 0); for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, `rgba(0,0,0,${t * t * (3 - 2 * t)})`); } x.fillStyle = g; x.fillRect(0, 0, W, H); }, whole ? 'image/jpeg' : 'image/webp', .86);
  const src = `img/face/${key}.${f.type.split('/')[1].replace('jpeg', 'jpg')}`, original = `img/original/${key}.${(file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
  return { key, size: w.size, face: { src, tone, size: f.px, id: w.id, ...(whole && { whole: true }), original: { src: original, size: [im.width, im.height], bytes: file.size } }, files: { ...w.files, [src]: f, [original]: file, [card(w.id)]: await share(im, false) } };
}

/** a pasted link: what film is it, what is it called, and its picture */
export function filmLink(s) {
  s = String(s || '').trim(); let m;
  if ((m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(s)) || (m = /^([\w-]{11})$/.exec(s))) return { yt: m[1] };
  if ((m = /vimeo\.com\/(?:.*\/)?(\d{6,})/.exec(s))) return { vimeo: m[1] };
  return null;
}
export async function filmFrom(f) {
  const page = f.yt ? `https://www.youtube.com/watch?v=${f.yt}` : `https://vimeo.com/${f.vimeo}`, r = await fetch(`${f.yt ? 'https://www.youtube.com/oembed' : 'https://vimeo.com/api/oembed.json'}?format=json&url=${encodeURIComponent(page)}`).catch(() => null), info = r?.ok ? await r.json() : {};
  let blob = null; for (const u of f.yt ? [`https://i.ytimg.com/vi/${f.yt}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${f.yt}/hqdefault.jpg`] : [info.thumbnail_url?.replace(/_\d+(x\d+)?(?=$|\?|\.)/, '_1280')]) { if (!u) continue; const q = await fetch(u).catch(() => null); if (q?.ok) { blob = await q.blob(); break; } }
  return { found: !!r?.ok, title: info.title || '', blob };
}
