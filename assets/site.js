/* A sea, and works that come up through it one at a time. A work at rest is never altered. */
(() => {
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const root = document.documentElement, body = document.body, vid = $('#sea video'), cv = $('#sea canvas');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const film = v => new URL(v.dataset[Math.min(innerWidth, innerHeight) < 700 ? 'small' : 'big'], v.base || location.href).href; vid.src = film(vid);
const run = () => { if (still) vid.pause(); else vid.play().catch(() => {}); };
run(); addEventListener('pointerdown', () => { if (vid.paused) run(); }, { passive: true });

/* ---------- drawing ---------- */
const opt = { antialias: false, alpha: false, powerPreference: 'low-power' };
const gl = cv.getContext('webgl2', opt) || cv.getContext('webgl', opt), mips = !!gl && 'createVertexArray' in gl;
let ready = false, tv, frame = -1, plate, facing, held = 0, shade, pour, grounds = {}, pools = [], pool = 0, poured = 1, ground = 'sea';
const COMMON = `precision highp float;varying vec2 u;uniform sampler2D v,t;uniform vec2 res,vs;uniform float T,dpr;uniform vec4 box;
vec2 at(vec2 px){float s=max(res.x/vs.x,res.y/vs.y);return (px-res*.5)/(vs*s)+.5;}
float L3(vec3 c){return dot(c,vec3(.3,.6,.1));}
float one(vec2 q){return min(L3(texture2D(v,q).rgb),.47);}
float lum(vec2 q){vec2 k=vec2(5.)/vs;return (one(q)+one(q+k)+one(q-k)+one(q+vec2(k.x,-k.y))+one(q+vec2(-k.x,k.y)))*.2;}
vec2 slope(vec2 q){vec2 e=vec2(9.)/vs;return clamp(vec2(lum(q+vec2(e.x,0.))-lum(q-vec2(e.x,0.)),lum(q+vec2(0.,e.y))-lum(q-vec2(0.,e.y))),-.08,.08);}
`;
const VFULL = 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const VBOX = 'attribute vec2 p;varying vec2 u;uniform vec2 res;uniform vec4 box;void main(){u=p*.5+.5;vec2 w=box.xy+u*box.zw;gl_Position=vec4(w.x/res.x*2.-1.,1.-w.y/res.y*2.,0.,1.);}';
const HERE = 'vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),q=at(px);';
// one ground flows over the last one, along the light of the sea
const FPOUR = COMMON + `uniform sampler2D old;uniform float m;void main(){${HERE}vec3 c=texture2D(t,u).rgb;if(m<1.){float f=smoothstep(.2,.47,lum(q))*.5+u.y*.35;c=mix(texture2D(old,u).rgb,c,smoothstep(f*.8,f*.8+.3,m));}
 gl_FragColor=vec4(c+(fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.6,1.);}`;
const FSHADE = COMMON + `uniform float a;void main(){vec2 d=(u-.5)*box.zw,b=box.zw*.5-vec2(48.*dpr);vec2 e=max(abs(d)-b+18.*dpr,0.);float l=length(e)/(62.*dpr);gl_FragColor=vec4(0.,0.,0.,a*exp(-l*l*3.2)*smoothstep(1.02,.7,l));}`;
// a work: at up=1 it is the photograph itself, nothing added
const FPLATE = COMMON + `uniform float up;void main(){
 if(up>.998){gl_FragColor=texture2D(t,u);return;}
 ${HERE}float f=smoothstep(.2,.47,lum(q));vec4 k=texture2D(t,clamp(u+slope(q)*170.*(1.-up)*(1.-up)*dpr/box.zw,0.,1.));gl_FragColor=vec4(k.rgb,1.)*smoothstep(f*.55,f*.55+.45,up);}`;
// a portrait is painted into the ground itself, so wall and face are always one picture
const FFACE = COMMON + `uniform float up,top;void main(){gl_FragColor=texture2D(t,u)*up*(mod(top,2.)>.5?smoothstep(0.,.22,1.-u.y):1.)*(top>1.5?smoothstep(0.,.25,u.y):1.);}`;
function prog(vs, fs) {
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw gl.getProgramInfoLog(p);
  const c = {}; return { p, u: n => n in c ? c[n] : c[n] = gl.getUniformLocation(p, n) };
}
function texture(src) {
  const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, x);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, w] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', mips ? 'LINEAR_MIPMAP_LINEAR' : 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[w]);
  return x;
}
if (gl) try {
  plate = prog(VBOX, FPLATE); facing = prog(VBOX, FFACE); shade = prog(VBOX, FSHADE); pour = prog(VFULL, FPOUR);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  tv = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tv);
  for (const [k, w] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[w]);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); ready = true;
} catch (e) { console.warn('plain video instead of drawn water:', e); }
const giveUp = () => { ready = false; root.classList.remove('gl'); };
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); giveUp(); });

/* ---------- the ground under the page ---------- */
const drops = Array.from({ length: 6 }, () => [0, 0, -99]); let di = 0;
let hand = [-999, -999], soft = [-999, -999], clock = 0;
let tone = null, calm = 0;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function groundProgram(name) {
  if (grounds[name]) return grounds[name]; const g = GROUNDS[name];
  return grounds[name] = { ...g, ...prog(VFULL, GROUND_COMMON + g.code + GROUND_MAIN) };
}
function makePool(i, W, H, k) {
  const o = pools[i] ||= {}; const w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)); if (o.w === w && o.h === h) return o;
  if (o.tex) { gl.deleteTexture(o.tex); gl.deleteFramebuffer(o.fb); }
  o.w = w; o.h = h; o.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k2, v] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k2], gl[v]);
  o.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0); return o;
}

/* ---------- the works ---------- */
let works = [];
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function gather() {
  works.forEach(w => w.tex && gl.deleteTexture(w.tex));
  works = $$('.w').map(img => ({ img, sec: img.closest('.work'), fig: img.closest('.work figure'), face: img.matches('.face'), up: 0, goal: 0, tex: null }));
  const had = !!tone; tone = body.dataset.tone ? rgb(body.dataset.tone) : null; const b = body.dataset.bg || 'sea'; if (b !== ground || (tone && had)) { ground = b; pool = 1 - pool; poured = pools[1 - pool]?.tex && !still ? 0 : 1; }
}
const load = w => { if (w && !w.img.src) w.img.src = w.img.dataset.src; };
function choose() {
  const h = innerHeight; let best = -1, most = .02;
  works.forEach((w, i) => {
    if (w.face && !w.sec) { load(w); w.goal = 1; }
    else if (w.sec) { const r = w.sec.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - h / 2) / h; w.goal = smooth(.62, .2, d); if (d < 2.6) load(w); if (w.goal > most) { most = w.goal; best = i; } }
    else { const r = w.img.getBoundingClientRect(); load(w); w.goal = r.top < h * .95 && r.bottom > 0 ? 1 : 0; }
  });
  if (away()) works.forEach(w => { w.goal = 0; });
  return best;
}
const away = () => { const m = $('#menu'); return m.classList.contains('out') || m.classList.contains('full'); };
let shown = -2;
function settle(best) {
  if (best === shown) return; shown = best;
  works.forEach((w, i) => { if (!w.fig) return; w.fig.classList.toggle('on', i === best); if (i !== best) w.img.closest('.box')?.undo?.(); });
  const st = $('.strip'); if (st) $$('a', st).forEach((a, i) => { const on = i === best; a.classList.toggle('on', on); if (on) { a.setAttribute('aria-current', 'true'); st.scrollTo({ left: a.offsetLeft - st.clientWidth / 2 + a.offsetWidth / 2, behavior: still ? 'instant' : 'smooth' }); } else a.removeAttribute('aria-current'); });
}
const fit = w => { const i = w.img, r = i.getBoundingClientRect(), s = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight), a = i.naturalWidth * s, b = i.naturalHeight * s; return [w.sec ? r.left + (r.width - a) / 2 : r.left, w.sec ? r.top + (r.height - b) / 2 : r.top, a, b]; };

/* ---------- every frame ---------- */
let last = performance.now(), blank, glow = null;
function draw(t) {
  requestAnimationFrame(draw);
  const dt = Math.min(1, (t - last) / 1000), h = innerHeight; last = t; if (!still) clock += Math.min(dt, .1); const T = clock + 20;
  settle(choose());
  for (const w of works) { const ok = w.img.complete && w.img.naturalWidth && (!ready || w.tex), g = ok ? w.goal : 0; w.up += (g - w.up) * (1 - Math.exp(-dt * (g < w.up ? 7 : 3.4))); if (w.up > .985 && g === 1) w.up = 1; if (w.face && ready && poured < 1) w.up = g; if (!ready) w.img.style.opacity = w.up; }
  if (!ready || vid.readyState < 2) return;
  const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * d), H = Math.round(cv.clientHeight * d);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  if (frame !== vid.currentTime) { frame = vid.currentTime; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tv); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, vid); } catch { giveUp(); return; } }
  let fresh = false;
  works.forEach((w, i) => { if (!w.tex) { if (!fresh && w.goal > 0 && w.img.complete && w.img.naturalWidth) { w.tex = texture(w.img); fresh = true; } } else if (w.up < .004 && !w.goal && works.length > 3 && Math.abs(i - Math.max(shown, 0)) > 2) { gl.deleteTexture(w.tex); w.tex = null; } });

  // the ground
  const e = 1 - Math.exp(-dt * 5); soft = soft.map((x, i) => hand[i] < -900 ? -999 : x < -900 ? hand[i] : x + (hand[i] - x) * e);
  const own = GROUNDS[ground], look = body.dataset; let G; try { G = groundProgram(own.paper && GROUNDS[look.screen] ? look.screen : ground); } catch (err) { console.warn(err); giveUp(); return; }
  if (!blank) { const c = document.createElement('canvas'); c.width = c.height = 1; blank = texture(c); }
  const P = makePool(pool, W, H, G.scale * Math.min(1, (tone ? 2 : 1.5) / d)); gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.viewport(0, 0, P.w, P.h); gl.disable(gl.BLEND); gl.useProgram(G.p);
  gl.uniform1i(G.u('v'), 0); gl.uniform1i(G.u('t'), 1); gl.uniform2f(G.u('R'), innerWidth, H / d); gl.uniform2f(G.u('M'), ...soft); gl.uniform2f(G.u('vs'), vid.videoWidth, vid.videoHeight); gl.uniform1f(G.u('T'), T); gl.uniform1f(G.u('S'), /(menu|works|films)-/.test(body.className) ? .55 : 1);
  gl.uniform2f(G.u('lv'), ...(vid.dataset.levels || '.27,.52').split(',').map(Number)); if (own.paper) { gl.uniform3f(G.u('PAPER'), ...(look.paper ? rgb(look.paper) : own.paper)); gl.uniform3f(G.u('INK'), ...(look.ink ? rgb(look.ink) : own.ink)); }
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank);
  calm += ((away() ? 1 : 0) - calm) * (1 - Math.exp(-dt * 5));
  if (tone) { const w = works[shown], to = w?.face && w.img.dataset.tone ? rgb(w.img.dataset.tone) : rgb(body.dataset.tone); tone = tone.map((x, i) => x + (to[i] - x) * (1 - Math.exp(-dt * 4))); gl.uniform3f(G.u('tone'), ...tone); }
  if (ground === 'flat') gl.uniform1f(G.u('calm'), calm);
  if (ground === 'sea') gl.uniform1f(G.u('calm'), calm), gl.uniform1f(G.u('deep'), body.matches('.home') ? 0 : 1), gl.uniform1f(G.u('own'), vid.dataset.levels ? 1 : 0), drops.forEach((p, i) => gl.uniform3f(G.u(`dr[${i}]`), ...p));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  if (tone) {
    gl.enable(gl.BLEND); gl.useProgram(facing.p); gl.uniform1i(facing.u('t'), 1); gl.uniform1i(facing.u('v'), 0); gl.uniform2f(facing.u('res'), W, H);
    for (const w of works) { if (!w.face || !w.tex || w.up < .004 || !w.img.isConnected) continue; const [x, y, a, b] = fit(w).map(n => n * d); if (y > H || y + b < 0) continue; gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.uniform4f(facing.u('box'), x, y, a, b); gl.uniform1f(facing.u('up'), w.up); gl.uniform1f(facing.u('top'), (y > d || (!wide() && !w.img.matches('.whole')) ? 1 : 0) + (!wide() && w.img.nextElementSibling?.matches('.gone') ? 2 : 0)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.BLEND);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  // the change waits (a moment at most) until the portrait is there
  if (poured === 0 && held < 1.5 && works.some(w => w.face && w.goal > .5 && w.up < 1)) held += dt; else { held = 0; poured = Math.min(1.001, poured + Math.min(dt, .1) / 1.3); }
  for (const g of [pour, shade, plate]) { gl.useProgram(g.p); gl.uniform1i(g.u('v'), 0); gl.uniform1i(g.u('t'), 1); gl.uniform2f(g.u('res'), W, H); gl.uniform2f(g.u('vs'), vid.videoWidth, vid.videoHeight); gl.uniform1f(g.u('T'), T); gl.uniform1f(g.u('dpr'), d); }
  gl.useProgram(pour.p); gl.uniform1i(pour.u('old'), 2); gl.uniform1f(pour.u('m'), poured); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pools[1 - pool]?.tex || P.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.BLEND);
  for (const w of works) {
    if (w.face || !w.tex || w.up < .004 || !w.img.isConnected) continue; const [x, y, a, b] = fit(w).map(n => Math.round(n * d)); if (y > H || y + b < 0) continue;
    if (G.shadow) { const m = 48 * d; gl.useProgram(shade.p); gl.uniform4f(shade.u('box'), x - m + 5 * d, y - m + 13 * d, a + 2 * m, b + 2 * m); gl.uniform1f(shade.u('a'), G.shadow * w.up * w.up); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.useProgram(plate.p); gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.uniform4f(plate.u('box'), x, y, a, b); gl.uniform1f(plate.u('up'), w.up); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  root.classList.add('gl');
}
let lx = 0, ly = 0;
const drop = (x, y) => { drops[di++ % 6] = [x, y, clock + 20]; lx = x; ly = y; };
addEventListener('pointermove', e => {
  if (still) return; hand = [e.clientX, e.clientY]; if (Math.hypot(e.clientX - lx, e.clientY - ly) > 150) drop(e.clientX, e.clientY);
}, { passive: true });
addEventListener('pointerdown', e => { if (!still) { hand = [e.clientX, e.clientY]; drop(e.clientX, e.clientY); } }, { passive: true });

/* ---------- the menu ---------- */
const wide = () => innerWidth > 820, side = () => wide() && !body.matches('.menu-word'), opens = () => wide() && !/films-/.test(body.className); // side: the menu folds out beside its words. opens: films are narrow openings
 let intent, open = null;
function unfold(li) {
  clearTimeout(intent); if (li && !$('ul', li)) li = null; if (li === open) return; open = li;
  $$('#menu .m>li').forEach(x => { x.classList.toggle('open', x === li); $('.more', x)?.setAttribute('aria-expanded', x === li); });
  $('#menu').classList.toggle('out', !!li && side());
  if (li && side()) { const u = $('ul', li); u.style.top = Math.min(0, innerHeight - 6 - li.getBoundingClientRect().top - u.offsetHeight + 20) + 'px'; }
}
const phone = on => { $('#menu').classList.toggle('full', on); root.classList.toggle('held', on); $('.burger').setAttribute('aria-expanded', on); $('.burger').setAttribute('aria-label', on ? 'Close' : 'Menu'); $('.burger span').textContent = on ? 'Close' : 'Menu'; if (!on) unfold(null); else unfold($('#menu .now')?.closest('.m>li') || null); };
// a chosen word closes the menu, and it stays closed until the hand has left that word
let hush = '', px = 0, toward = false;
const key = li => li?.firstElementChild.textContent || '';
addEventListener('pointermove', e => { toward = e.clientX > px; px = e.clientX; }, { passive: true });
addEventListener('pointerover', e => {
  if (!side() || e.pointerType !== 'mouse') return; const li = e.target.closest?.('.m>li'); clearTimeout(intent);
  if (hush && key(li) === hush) return; hush = '';
  if (li) { if (li !== open) intent = setTimeout(() => unfold(li), open ? (toward ? 340 : 110) : 90); } else if (open) intent = setTimeout(() => unfold(null), 320);
});
document.documentElement.addEventListener('pointerleave', () => { hand = [-999, -999]; if (side()) intent = setTimeout(() => unfold(null), 260); });
addEventListener('focusin', e => { if (!side() || !e.target.matches(':focus-visible')) return; unfold(e.target.closest('.m>li')); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#menu.full')) phone(false); else unfold(null); } });
addEventListener('resize', () => { if (side() && $('#menu.full')) phone(false); });

/* ---------- films: one opens at a time ---------- */
const slats = (row, k, i) => { const n = row.querySelectorAll('.slit').length, d = Math.abs(i - k); return { delay: d * Math.min(38, 340 / n), shut: i === k ? 'inset(0 50%)' : i > k ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)', from: i === k ? 0 : i > k ? -26 : 26 }; };
/** every opening turns to its own part of one film, first the one under the hand and then outwards */
function spread(row, x) {
  const all = $$('.slit', row), k = all.indexOf(x), src = $('.hole img', x).src, was = $$('.blind', row), b = document.createElement('div'); b.className = 'blind'; b.setAttribute('aria-hidden', 'true'); was.slice(0, -1).forEach(o => o.remove());
  all.forEach((_, i) => { const p = document.createElement('b'), im = new Image(), a = slats(row, k, i), t = { duration: still ? 0 : 620, delay: still ? 0 : a.delay, easing: 'cubic-bezier(.3,.6,.1,1)', fill: 'both' }; im.src = src; im.alt = ''; p.style.setProperty('--i', i); p.append(im); b.append(p); p.animate([{ clipPath: a.shut }, { clipPath: 'inset(0 0%)' }], t); im.animate([{ transform: `translateX(${a.from}px)` }, { transform: 'none' }], t); });
  row.append(b); clearTimeout(row.clean); row.clean = setTimeout(() => $$('.blind', row).slice(0, -1).forEach(o => o.remove()), 1100);
}
/** and back: the farthest opening first */
function fold(row) {
  const b = $$('.blind', row), last = b.pop(); b.forEach(o => o.remove()); clearTimeout(row.clean); const k = $$('.slit', row).findIndex(y => y.matches('.open')); if (!last) return; const all = [...last.children], most = Math.max(...all.map((_, i) => slats(row, k, i).delay));
  Promise.all(all.map((p, i) => { const a = slats(row, k, i); return p.animate([{ clipPath: 'inset(0 0%)' }, { clipPath: a.shut }], { duration: still ? 0 : 480, delay: still ? 0 : (most - a.delay) * .6, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' }).finished; })).then(() => last.remove(), () => last.remove());
}
let wait;
function widen(x) {
  if (!x || x.matches('.open')) return; const row = x.parentElement;
  $$('.slit', row).forEach(y => { y.classList.toggle('open', y === x); if (y !== x) y.undo?.(); });
  row.classList.add('live'); spread(row, x); const t = $('.say', x); t.style.setProperty('--dx', '0px'); const over = t.getBoundingClientRect().right - row.getBoundingClientRect().right; t.style.setProperty('--dx', Math.min(0, -over) + 'px');
}
// only a hand that really moves opens a film, never the strips sliding under a resting one
let over = null, mx = -1, my = -1;
const writing = () => !!document.activeElement?.isContentEditable; // in the studio a text is being written
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !opens() || writing() || (e.clientX === mx && e.clientY === my)) return; mx = e.clientX; my = e.clientY;
  const x = e.target.closest?.('.slit') || null; if (x === over && !(x && !x.matches('.open'))) return; if (x !== over) { clearTimeout(wait); wait = 0; } over = x;
  if (x && !wait && !x.matches('.open') && !$('.screen')) wait = setTimeout(() => { wait = 0; if (x.isConnected && !$('.screen')) widen(x); }, 80);
}, { passive: true });
addEventListener('focusin', e => { if (opens() && e.target.matches(':focus-visible')) widen(e.target.closest('.slit')); });
// some rows close again when the hand has left (never while a film plays)
let shut;
addEventListener('pointerover', e => {
  const f = $('.slits.closed.live'); if (e.pointerType !== 'mouse' || !opens() || !f) return; clearTimeout(shut);
  if (!f.contains(e.target)) shut = setTimeout(() => { if ($('video,iframe', f) || writing()) return; fold(f); $$('.open', f).forEach(y => y.classList.remove('open')); f.classList.remove('live'); over = null; }, 600);
});

/* ---------- the wall: the strip below a picture leafs through that exhibition; the picture keeps the work one stopped at ---------- */
const leafing = new WeakMap();
function leaf(bar, i) {
  const fig = bar.closest('.hang'), a = $('.leaf', fig); let L = leafing.get(bar);
  if (!L) { L = { names: bar.dataset.names.split('|'), first: +bar.dataset.first, at: +bar.dataset.first, img: $('img', a), pics: bar.dataset.leaves.split('|').map(u => { const p = new Image(); p.src = u; return p; }) }; L.home = L.img.src; leafing.set(bar, L); }
  i = Math.max(0, Math.min(L.pics.length - 1, i)); if (L.want === i) return; L.want = i; const p = L.pics[i];
  $$('i', bar).forEach((x, n) => x.classList.toggle('on', n === i)); bar.setAttribute('aria-valuenow', i + 1); bar.setAttribute('aria-valuetext', `${i + 1} of ${L.pics.length}${L.names[i] ? ', ' + L.names[i] : ''}`);
  $('.which', fig).textContent = `${i + 1}/${L.pics.length}${L.names[i] ? '  ' + L.names[i] : ''}`; a.href = a.href.split('#')[0] + '#w' + (i + 1);
  const put = () => { if (L.want !== i || L.at === i) return; L.at = i; L.img.width = p.naturalWidth; L.img.height = p.naturalHeight; L.img.src = i === L.first ? L.home : p.src; };
  if (p.complete && p.naturalWidth) put(); else p.onload = put;
}
let scrubbing = null;
const along = (bar, x) => { const r = bar.getBoundingClientRect(); leaf(bar, Math.floor((x - r.left) / r.width * $$('i', bar).length)); };
addEventListener('pointerdown', e => { const b = e.target.closest?.('.scrub'); if (b) { scrubbing = b; b.setPointerCapture?.(e.pointerId); along(b, e.clientX); } });
addEventListener('pointermove', e => { const b = scrubbing || (e.pointerType === 'mouse' && e.target.closest?.('.scrub')); if (b) along(b, e.clientX); }, { passive: true });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { scrubbing = null; });
addEventListener('keydown', e => { const b = e.target.closest?.('.scrub'), d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (b && d) { e.preventDefault(); leaf(b, +b.getAttribute('aria-valuenow') - 1 + d); } });

/* ---------- all works at once: a click brings one near, another click puts it back ---------- */
function near(f) {
  const was = $('.near'); if (was) was.classList.remove('near'); const on = f && f !== was; root.classList.toggle('held', !!on); if (!on) return;
  f.classList.add('near'); const i = $('img', f), u = $('.nearer', f).dataset.big, p = new Image(); p.onload = () => { i.src = p.src; }; p.src = u;
}
addEventListener('keydown', e => { if (e.key === 'Escape') near(null); });

/* ---------- the name ---------- */
// the letters carry the light of the sea, and SILLA lies folded up in SIgurLaug GísLAdóttir. under Mr. Silla it stays folded, elsewhere it folds under the hand
let folded = null, nameWait, nameHand = false; const light = document.createElement('canvas'), lit = []; light.width = 44; light.height = 8; const lx2 = light.getContext('2d', { willReadFrequently: true });
const rests = () => $('.name').matches('.silla');
function measure() { const n = $('.name'), k = $$('.k', n); if (!k.length) return; let x = k[0].offsetLeft; const y = k[0].offsetTop; k.forEach(l => { l.style.setProperty('--x', x - l.offsetLeft + 'px'); l.style.setProperty('--y', y - l.offsetTop + 'px'); x += l.offsetWidth; }); }
const setFold = on => { folded = on; $('.name').classList.toggle('fold', on); };
function title() {
  const n = $('.name'); $$('i', n).forEach((l, i) => { l.style.setProperty('--n', i); l.style.setProperty('--g', (lit[i] ?? .3).toFixed(2)); }); n.classList.add('now-still'); clearTimeout(nameWait); nameHand = false;
  const first = folded === null; setFold(first ? rests() || body.matches('.home') : folded); measure(); void n.offsetWidth; n.classList.remove('now-still'); if (folded !== rests()) nameWait = setTimeout(() => setFold(rests()), first ? 1300 : 60);
}
document.fonts?.ready.then(measure); document.fonts?.addEventListener?.('loadingdone', measure); addEventListener('resize', measure);
for (const [ev, on] of [['pointerover', true], ['pointerout', false]]) addEventListener(ev, e => { const n = e.target.closest?.('.name'); if (!n || e.pointerType !== 'mouse' || (e.relatedTarget && n.contains(e.relatedTarget)) || nameHand === on) return; nameHand = on; clearTimeout(nameWait); nameWait = setTimeout(() => setFold(on ? !rests() : rests()), on ? 130 : 350); });
let low = 0, high = 1;
function glow2() { // the glitter on the water, read a few times a second
  try { lx2.drawImage(vid, 0, vid.videoHeight * .5, vid.videoWidth * .7, vid.videoHeight * .4, 0, 0, 44, 8); } catch { return; }
  const d = lx2.getImageData(0, 0, 44, 8).data, l = $$('.name i'), v = l.map((_, i) => { let m = 0; for (let y = 0; y < 8; y++) for (let x = i * 2; x < i * 2 + 3; x++) { const q = (y * 44 + x) * 4; m = Math.max(m, d[q] * .3 + d[q + 1] * .6 + d[q + 2] * .1); } return m / 255; });
  low += (Math.min(...v) - low) * .1; high += (Math.max(...v) - high) * .1; l.forEach((e, i) => { const g = Math.min(1, Math.max(0, (v[i] - low) / Math.max(.06, high - low))); lit[i] = (lit[i] ?? .3) + (g - (lit[i] ?? .3)) * .16; e.style.setProperty('--g', lit[i].toFixed(2)); });
}
if (!still) setInterval(() => { if (!document.hidden && vid.readyState > 1) glow2(); }, 66);

/* ---------- moving about ---------- */
const jump = i => { const s = works.filter(w => w.sec); if (s.length) s[(i + s.length) % s.length].sec.scrollIntoView({ behavior: 'instant' }); };
addEventListener('keydown', e => { if (e.altKey || e.metaKey || e.ctrlKey || /VIDEO|INPUT/.test(e.target.tagName) || writing() || away()) return; const row = $('.slits'); if (row && opens() && /^Arrow(Left|Right)$/.test(e.key)) { const l = $$('.slit', row), i = l.findIndex(x => x.matches('.open')); e.preventDefault(); widen(l[(i + (e.key === 'ArrowRight' ? 1 : i < 0 ? 0 : -1) + l.length) % l.length]); return; } if (shown < 0) return; if (e.key === 'ArrowRight') { e.preventDefault(); jump(shown + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); jump(shown - 1); } });
function start(b) {
  let el; const box = b.closest('.box,.film,.slit'), row = opens() && box.matches('.slit') && box.parentElement, had = row ? [] : [...box.children].filter(n => !n.matches('.cap')); // a film in a row plays over the whole row
  if (b.dataset.film) { el = document.createElement('video'); el.controls = el.autoplay = el.playsInline = true; el.src = b.dataset.film; }
  else { el = document.createElement('iframe'); el.src = b.dataset.embed; el.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; el.referrerPolicy = 'strict-origin-when-cross-origin'; el.title = b.getAttribute('aria-label'); }
  // the film takes the exact place of its picture; "Play" becomes "Stop"
  const p = $('.play', b.closest('figure,.flow,.slit')); if (p) p.textContent = 'Stop';
  had.forEach(n => { n.hidden = true; }); if (row) { el.className = 'screen'; row.append(el); } else box.prepend(el); el.focus({ preventScroll: true });
  box.undo = () => { el.remove(); had.forEach(n => { n.hidden = false; }); if (p) p.textContent = 'Play'; delete box.undo; };
}
addEventListener('click', e => {
  const b = e.target.closest('button'), a = e.target.closest('a'), x = e.target.closest('.slit');
  if (x && opens() && !x.matches('.open')) { e.preventDefault(); const on = tapped === 'touch' && e.target.closest('.hole') && $('.open .hole', x.parentElement); if (on) start(on); else widen(x); return; } // a finger on the open picture plays it, wherever it lands
  if (b) {
    if (b.matches('.next')) jump(shown + 1);
    else if (b.matches('.nearer')) near(b.closest('figure'));
    else if (b.matches('.burger')) phone(!$('#menu.full'));
    else if (b.matches('.more')) { const li = b.closest('li'); unfold(li === open ? null : li); }
    else if (b.dataset.film || b.dataset.embed) start(b);
    else if (b.matches('.play')) { const f = b.closest('figure,.flow,.slit'), k = f.matches('.slit') ? f : $('.box,.film', f); if (k.undo) k.undo(); else start($('[data-film],[data-embed]', k)); }
    return;
  }
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
  if (a.pathname === location.pathname && a.hash) { const s = $(a.hash); if (s) { e.preventDefault(); if (side() && a.closest('#menu')) hush = key(a.closest('.m>li')); phone(false); if (opens()) widen(s.closest('.slit')); s.scrollIntoView({ behavior: 'instant' }); history.replaceState(history.state, '', a.hash); } return; }
  e.preventDefault(); if (side() && tapped === 'touch' && a.parentElement.matches('.m>li') && $('ul', a.parentElement) && a.parentElement !== open) { unfold(a.parentElement); return; }
  if (side() && a.closest('#menu')) { hush = key(a.closest('.m>li')); unfold(null); }
  if (a.pathname === location.pathname && !a.hash) { phone(false); scrollTo({ top: 0, behavior: 'instant' }); return; }
  go(a.href, true);
});
let tapped = ''; addEventListener('pointerdown', e => { tapped = e.pointerType; if (side() && open && !e.target.closest?.('#menu')) unfold(null); }, true);
history.scrollRestoration = 'manual';
let trip = 0, here = location.pathname;
addEventListener('refresh', () => go(location.href, false, scrollY, true)); // the studio: the same page, with new words
async function go(url, push, y = 0, quiet = false) {
  const n = ++trip; let doc;
  try { const r = await fetch(url); if (!r.ok) throw 0; doc = new DOMParser().parseFromString(await r.text(), 'text/html'); } catch { location.href = url; return; }
  const f = $('.face', doc); // have the portrait ready before anything changes
  if (f) { const i = new Image(); i.src = new URL(f.dataset.src, new URL(url, location.href)).href; await Promise.race([i.decode().catch(() => {}), new Promise(r => setTimeout(r, 2500))]); }
  if (n !== trip) return; if (!$('main', doc)) { location.href = url; return; }
  if (push) { history.replaceState({ y: scrollY }, ''); history.pushState({ y: 0 }, '', url); }
  here = location.pathname; document.title = doc.title; body.className = doc.body.className; body.style.cssText = doc.body.style.cssText; for (const k of Object.keys(body.dataset)) delete body.dataset[k]; Object.assign(body.dataset, doc.body.dataset);
  const sea = $('#sea video', doc); sea.base = new URL(url, location.href).href; if (film(sea) !== vid.src) { vid.poster = new URL(sea.getAttribute('poster'), sea.base).href; delete vid.dataset.levels; Object.assign(vid.dataset, sea.dataset); vid.src = film(sea); run(); } root.classList.remove('held'); open = null; clearTimeout(intent);
  for (const s of ['.corner', 'main']) $(s).replaceWith(document.adoptNode($(s, doc)));
  root.classList.remove('come'); void root.offsetWidth; if (!quiet) root.classList.add('come');
  page(); if (quiet) poured = 1.001; const to = location.hash && $(location.hash); if (to && !y) to.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: y, behavior: 'instant' }); if (!quiet) $('main').focus({ preventScroll: true });
}
addEventListener('popstate', e => { if (location.pathname !== here) go(location.href, false, e.state?.y || 0); });
/* a show whose day is over moves to the past by itself */
function tour() {
  const next = $('.next'), past = $('.past'); if (!next || !past) return; const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const over = $$('li', next).filter(li => $('time', li).dateTime < today); if (!over.length) return; over.forEach(li => past.prepend(li));
  for (const ul of [next, past]) { let year = ''; $$('li', ul).forEach(li => { const y = $('time', li).dateTime.slice(0, 4); $('b', li).textContent = y === year ? '' : y; year = y; }); }
  $('.none').hidden = !!$('li', next);
}
function page() { shown = -2; tour(); gather(); title(); const f = $('.slits'); if (f && opens()) setTimeout(() => { if (f.isConnected && !f.matches('.live')) widen((location.hash && $(location.hash)?.closest('.slit')) || (f.matches('.closed') ? null : $('.slit', f))); }, still ? 0 : 900); }
page(); requestAnimationFrame(draw);
if (!body.dataset.tone) addEventListener('load', () => setTimeout(() => { const l = $('.m a[href$="mr-silla/"]'); if (l) new Image().src = new URL('../img/face/whole.webp', l.href).href; }, 1500));
})();
