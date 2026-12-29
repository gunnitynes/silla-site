// Everything is kept on GitHub: "main" is the site, "draft" is what is not published yet. No other server.
export class Conflict extends Error {}
export class KeyError extends Error {}
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });
export class Store {
  constructor(base, token) { this.base = base; this.token = token; this.draft = null; this.files = {}; this.from = null; }
  async call(path, { method = 'GET', body, raw = false, ok404 = false } = {}) {
    const r = await fetch(this.base + path, { method, cache: 'no-store', headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(this.token && { Authorization: 'Bearer ' + this.token }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    if (r.status === 404 && ok404) return null;
    if (r.status === 401 || r.status === 403) throw new KeyError((await r.json().catch(() => ({}))).message || 'no access');
    if (!r.ok) { const m = (await r.json().catch(() => ({}))).message || r.status; if (r.status === 409 || (r.status === 422 && /fast forward|already exists/i.test(m))) throw new Conflict(m); throw new Error(`${r.status} ${m}`); }
    return raw ? r.blob() : r.status === 204 ? null : r.json();
  }
  ref = async n => (await this.call(`/git/ref/heads/${n}`, { ok404: true }))?.object.sha || null;
  commit = sha => this.call(`/git/commits/${sha}`);
  text = async (path, ref) => JSON.parse(await (await this.call(`/contents/${path}?ref=${ref}`, { raw: true })).text());
  /** the published content, and the draft if there is one */
  async load() {
    const main = await this.ref('main'), d = await this.ref('draft'), site = await this.text('content.json', main); let draft = null; this.draft = d; this.files = {}; this.from = main;
    if (d) { const note = JSON.parse((await this.commit(d)).message); this.files = note.files; this.from = note.from; draft = await this.text('content.json', d); }
    return { site, draft };
  }
  /** a picture goes up at once; it belongs to the draft from the next save on */
  async upload(path, blob) { this.files[path] = (await this.call('/git/blobs', { method: 'POST', body: { content: await b64(blob), encoding: 'base64' } })).sha; }
  file = async path => this.files[path] ? this.call(`/git/blobs/${this.files[path]}`, { raw: true }) : null;
  /** the draft is one commit on top of the site, written anew each time. base: null when it stands on the newest site */
  async save(content) {
    const now = await this.ref('draft'); if (now !== this.draft) throw new Conflict('draft');
    const main = await this.ref('main'), tree = await this.tree(main, content, []);
    const c = await this.call('/git/commits', { method: 'POST', body: { message: JSON.stringify({ files: this.files, from: this.from }), tree, parents: [main] } });
    if (now) await this.call('/git/refs/heads/draft', { method: 'PATCH', body: { sha: c.sha, force: true } }); else await this.call('/git/refs', { method: 'POST', body: { ref: 'refs/heads/draft', sha: c.sha } });
    this.draft = c.sha;
  }
  async tree(main, content, more) {
    const entries = [...Object.entries(this.files).map(([path, sha]) => ({ path, mode: '100644', type: 'blob', sha })), { path: 'content.json', mode: '100644', type: 'blob', content: JSON.stringify(content, null, 1) + '\n' }, ...more];
    return (await this.call('/git/trees', { method: 'POST', body: { base_tree: (await this.commit(main)).tree.sha, tree: entries } })).sha;
  }
  /** has the site itself been changed (from another place) since this draft began? */
  async moved() { const m = await this.ref('main'); if (m === this.from) return false; const [a, b] = await Promise.all([this.call(`/contents/content.json?ref=${m}`), this.call(`/contents/content.json?ref=${this.from}`)]); return a.sha !== b.sha; }
  async publish(content, pages, message) {
    if (await this.ref('draft') !== this.draft) throw new Conflict('draft');
    const main = await this.ref('main'), all = (await this.call(`/git/trees/${(await this.commit(main)).tree.sha}?recursive=1`)).tree.map(t => t.path);
    // pages of removed works go away too: only below art/ and music-video-work/, where the studio makes them
    const gone = all.filter(p => /^(art|music-video-work)\/[^/]+\/index\.html$/.test(p) && !pages[p.slice(0, -11)]);
    const more = [...Object.entries(pages).map(([p, { html }]) => ({ path: p ? p + '/index.html' : 'index.html', mode: '100644', type: 'blob', content: html })), ...gone.map(path => ({ path, mode: '100644', type: 'blob', sha: null }))];
    const c = await this.call('/git/commits', { method: 'POST', body: { message, tree: await this.tree(main, content, more), parents: [main] } });
    await this.call('/git/refs/heads/main', { method: 'PATCH', body: { sha: c.sha, force: false } });
    if (this.draft) await this.call('/git/refs/heads/draft', { method: 'DELETE' }); this.draft = null; this.files = {}; this.from = c.sha;
  }
  async discard() { if (this.draft) await this.call('/git/refs/heads/draft', { method: 'DELETE' }); this.draft = null; this.files = {}; this.from = await this.ref('main'); }
  /** the sealed key is the only file the studio changes outside of a publish. the draft is not touched */
  async putKey(sealed) {
    const main = await this.ref('main'), tree = (await this.call('/git/trees', { method: 'POST', body: { base_tree: (await this.commit(main)).tree.sha, tree: [{ path: 'studio/key.json', mode: '100644', type: 'blob', content: JSON.stringify(sealed) + '\n' }] } })).sha;
    const c = await this.call('/git/commits', { method: 'POST', body: { message: 'Studio: new password', tree, parents: [main] } }); await this.call('/git/refs/heads/main', { method: 'PATCH', body: { sha: c.sha, force: false } });
  }
  key = () => this.text('studio/key.json', 'main');
  has = async path => !!this.files[path] || !!(await this.call(`/contents/${path}?ref=main`, { ok404: true }));
  history = async () => (await this.call('/commits?sha=main&path=content.json&per_page=40')).map(c => ({ sha: c.sha, date: c.commit.author.date, text: c.commit.message.split('\n')[0] }));
}

/* the key to GitHub lies in key.json, sealed with the password. this device can remember the opened lock, never the password */
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), idb = () => new Promise((ok, no) => { const r = indexedDB.open('silla-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = no; });
export const memory = {
  get: async k => { const d = await idb(); return new Promise(ok => { const r = d.transaction('k').objectStore('k').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); }); },
  set: async (k, v) => { const d = await idb(); return new Promise(ok => { const t = d.transaction('k', 'readwrite'); v === undefined ? t.objectStore('k').delete(k) : t.objectStore('k').put(v, k); t.oncomplete = t.onerror = () => ok(); }); } };
export async function lockFrom(password, key) {
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.trim().toLowerCase()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(key.salt), iterations: key.iterations }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** passwords are made here and not chosen: the sealed key can be read by anyone, so it must withstand any amount of guessing (88 bits) */
export function newPassword() {
  const pick = s => { let n; do n = crypto.getRandomValues(new Uint8Array(1))[0]; while (n >= 256 - 256 % s.length); return s[n % s.length]; }, word = n => Array.from({ length: n }, () => pick('bdfghklmnprstvjz') + pick('aeiou')).join('');
  return [word(3), word(4), word(3), word(4)].join('-');
}
export async function seal(password, token) {
  const b = u => btoa(String.fromCharCode(...new Uint8Array(u))), iv = crypto.getRandomValues(new Uint8Array(12)), key = { salt: b(crypto.getRandomValues(new Uint8Array(16))), iterations: 600000, iv: b(iv) };
  return { ...key, data: b(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lockFrom(password, key), new TextEncoder().encode(token))) };
}
export const open = async (lock, key) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(key.iv) }, lock, un(key.data)));
