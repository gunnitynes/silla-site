// Shows the draft as if it were the site: studio/live/... is the draft where there is one, and the real file otherwise.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const LIVE = new URL('live/', self.registration.scope).href, ROOT = new URL('../', self.registration.scope).href;
self.addEventListener('fetch', e => {
  const u = e.request.url.split(/[?#]/)[0]; if (!u.startsWith(LIVE)) return;
  e.respondWith((async () => {
    const hit = await (await caches.open('silla-draft')).match(u); const range = e.request.headers.get('range');
    if (hit && range) { const b = await hit.blob(), m = /bytes=(\d+)-(\d*)/.exec(range), a = +(m?.[1] || 0), z = Math.min(m?.[2] ? +m[2] : b.size - 1, b.size - 1); return new Response(b.slice(a, z + 1, b.type), { status: 206, headers: { 'Content-Type': b.type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${z}/${b.size}`, 'Content-Length': z - a + 1 } }); }
    if (hit) return hit;
    return fetch(ROOT + u.slice(LIVE.length), { headers: range ? { range } : {}, cache: 'no-cache' });
  })());
});
