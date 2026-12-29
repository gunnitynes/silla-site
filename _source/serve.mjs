#!/usr/bin/env node
/* The site and its studio on this computer: node _source/serve.mjs
     http://localhost:8871/silla-site/          the site
     http://localhost:8871/silla-site/studio/   the studio
   The studio talks to GitHub. Here a small stand-in answers instead (/_github): publishing changes the files in this folder, nothing goes online.
   Drafts and earlier versions are kept in .studio/ */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const R = path.resolve(new URL('../', import.meta.url).pathname), PORT = +(process.env.PORT || 8871), S = path.join(R, '.studio'), TOKEN = process.env.STUDIO_TOKEN || '';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', woff2: 'font/woff2', md: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8' };

/* ---------- the stand-in for GitHub: blobs, trees, commits and branches, as in the real one ---------- */
fs.mkdirSync(S + '/blobs', { recursive: true });
const sha = (kind, d) => createHash('sha1').update(`${kind} ${d.length}\0`).update(d).digest('hex');
let G = { refs: {}, commits: {}, trees: {}, disk: {} }; try { G = JSON.parse(fs.readFileSync(S + '/git.json')); } catch {}
const keep = () => { fs.writeFileSync(S + '/git.new', JSON.stringify(G)); fs.renameSync(S + '/git.new', S + '/git.json'); };
const putBlob = d => { const s = sha('blob', d), f = `${S}/blobs/${s}`; if (!fs.existsSync(f)) fs.writeFileSync(f, d); return s; };
const getBlob = s => { for (const f of [`${S}/blobs/${s}`, G.disk[s] && path.join(R, G.disk[s])]) if (f && fs.existsSync(f)) return fs.readFileSync(f); return null; };
const putTree = t => { const s = sha('tree', Buffer.from(JSON.stringify(t))); G.trees[s] = t; return s; };
const putCommit = (message, tree, parents) => { const c = { message, tree, parents, date: new Date().toISOString() }, s = sha('commit', Buffer.from(JSON.stringify(c))); G.commits[s] = c; return s; };
const walk = (d = '') => fs.readdirSync(path.join(R, d), { withFileTypes: true }).filter(e => !/^(\.|_|node_modules)/.test(e.name)).flatMap(e => e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]);
function sync() { // "main" follows the files in this folder
  const old = G.commits[G.refs.main] && G.trees[G.commits[G.refs.main].tree], t = {}, seen = G.seen ||= {};
  for (const p of walk()) { const st = fs.statSync(path.join(R, p)), mark = `${st.size}-${st.mtimeMs}`; if (seen[p]?.[0] !== mark) { const d = fs.readFileSync(path.join(R, p)); seen[p] = [mark, /\.(html|json)$/.test(p) ? putBlob(d) : sha('blob', d)]; } t[p] = seen[p][1]; G.disk[t[p]] = p; }
  if (JSON.stringify(old) !== JSON.stringify(t)) { G.refs.main = putCommit(old ? 'Changed on this computer' : 'The beginning', putTree(t), G.refs.main ? [G.refs.main] : []); keep(); }
}
function checkout(from, to) {
  for (const p of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (from[p] === to[p]) continue; const f = path.resolve(R, p); if (!f.startsWith(R + path.sep) || /(^|\/)[._]/.test(p) || (/^(studio|assets)\//.test(p) && p !== 'studio/key.json')) throw new Error('not allowed: ' + p);
    if (to[p]) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, getBlob(to[p])); } else { fs.rmSync(f); try { fs.rmdirSync(path.dirname(f)); } catch {} }
  }
}
function github(m, p, q, body, raw) {
  const no = (c, message) => [c, { message }], tree = r => G.trees[G.commits[G.refs[r] || r]?.tree]; let x;
  if ((x = /^\/git\/ref\/heads\/(\w+)$/.exec(p))) return G.refs[x[1]] ? [200, { object: { sha: G.refs[x[1]] } }] : no(404, 'Not Found');
  if ((x = /^\/git\/commits\/(\w+)$/.exec(p))) { const c = G.commits[x[1]]; return c ? [200, { sha: x[1], message: c.message, tree: { sha: c.tree } }] : no(404, 'Not Found'); }
  if ((x = /^\/git\/blobs\/(\w+)$/.exec(p))) { const d = getBlob(x[1]); return d ? [200, d] : no(404, 'Not Found'); }
  if (p === '/git/blobs' && m === 'POST') return [201, { sha: putBlob(Buffer.from(body.content, body.encoding)) }];
  if (p === '/git/trees' && m === 'POST') {
    const t = { ...G.trees[body.base_tree] };
    for (const e of body.tree) { if ('content' in e) t[e.path] = putBlob(Buffer.from(e.content)); else if (e.sha === null) { if (!t[e.path]) return no(422, 'GitRPC::BadObjectState'); delete t[e.path]; } else if (getBlob(e.sha)) t[e.path] = e.sha; else return no(422, 'tree.sha is not a valid blob'); }
    return [201, { sha: putTree(Object.fromEntries(Object.entries(t).sort())) }];
  }
  if ((x = /^\/git\/trees\/(\w+)$/.exec(p))) return G.trees[x[1]] ? [200, { tree: Object.entries(G.trees[x[1]]).map(([path, sha]) => ({ path, sha, type: 'blob' })) }] : no(404, 'Not Found');
  if (p === '/git/commits' && m === 'POST') return [201, { sha: putCommit(body.message, body.tree, body.parents) }];
  if (p === '/git/refs' && m === 'POST') { const n = body.ref.replace('refs/heads/', ''); if (G.refs[n]) return no(422, 'Reference already exists'); G.refs[n] = body.sha; return [201, {}]; }
  if ((x = /^\/git\/refs\/heads\/(\w+)$/.exec(p)) && m === 'PATCH') { const c = G.commits[body.sha]; if (!c) return no(422, 'Object does not exist'); if (!body.force && !c.parents.includes(G.refs[x[1]])) return no(422, 'Update is not a fast forward'); if (x[1] === 'main') checkout(tree('main'), G.trees[c.tree]); G.refs[x[1]] = body.sha; return [200, {}]; }
  if (x && m === 'DELETE') { delete G.refs[x[1]]; return [204, null]; }
  if ((x = /^\/contents\/(.+)$/.exec(p))) { const s = tree(q.get('ref') || 'main')?.[decodeURI(x[1])]; return s ? [200, raw ? getBlob(s) : { sha: s }] : no(404, 'Not Found'); }
  if (p === '/commits') { const o = []; for (let c = G.refs.main; c && o.length < 40; c = G.commits[c].parents[0]) { const k = G.commits[c], f = q.get('path'); if (G.trees[k.tree][f] !== G.trees[G.commits[k.parents[0]]?.tree]?.[f]) o.push({ sha: c, commit: { message: k.message, author: { date: k.date } } }); } return [200, o]; }
  return no(404, 'Not Found');
}

http.createServer(async (req, res) => {
  const say = (c, d, h = {}) => { res.writeHead(c, { 'Cache-Control': 'no-cache', ...h }); res.end(d); };
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return say(403, 'local only');
  const u = new URL(req.url, 'http://localhost'), p = decodeURIComponent(u.pathname.replace(/^\/silla-site(?=\/|$)/, '')) || '/';
  if (p.startsWith('/_github/')) {
    if (!req.headers['x-github-api-version']) return say(403, 'the studio only'); // another website cannot send this without being asked first, and nobody answers
    if (TOKEN && req.headers.authorization !== 'Bearer ' + TOKEN) return say(401, '{"message":"Bad credentials"}');
    try {
      const parts = []; for await (const c of req) parts.push(c); const raw = /raw/.test(req.headers.accept || ''); if (req.method === 'GET') sync();
      const [c, d] = github(req.method, p.replace(/^\/_github\/[^/]+\/[^/]+/, ''), u.searchParams, parts.length ? JSON.parse(Buffer.concat(parts)) : null, raw); if (req.method !== 'GET') { keep(); if (/main$/.test(p)) sync(); }
      return say(c, d === null ? undefined : Buffer.isBuffer(d) ? d : JSON.stringify(d), { 'Content-Type': 'application/json' });
    } catch (e) { console.error(e); return say(500, JSON.stringify({ message: e.message })); }
  }
  let f = path.join(R, p); if (!f.startsWith(R) || /\/\./.test(p)) return say(404, 'not found');
  try { if (fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) return say(301, '', { Location: '/silla-site' + p + '/' }); f = path.join(f, 'index.html'); } const n = fs.statSync(f).size, type = TYPES[f.split('.').pop()] || 'application/octet-stream', m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    const a = m ? +m[1] : 0, z = m ? Math.min(+(m[2] || n - 1), n - 1) : n - 1; if (m && a >= n) return say(416);
    res.writeHead(m ? 206 : 200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes', 'Content-Length': n ? z - a + 1 : 0, ...(m && { 'Content-Range': `bytes ${a}-${z}/${n}` }) });
    if (req.method === 'HEAD' || !n) return res.end(); fs.createReadStream(f, { start: a, end: z }).on('error', () => res.destroy()).pipe(res);
  } catch { say(404, fs.readFileSync(R + '/404.html'), { 'Content-Type': TYPES.html }); }
}).listen(PORT, '127.0.0.1', () => console.log('http://localhost:' + PORT + '/silla-site/studio/'));
