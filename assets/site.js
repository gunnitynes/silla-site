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
/** a picture for the ground: small and soft, so that the water and the dots can carry it */
function pane(img) {
  const c = document.createElement('canvas'), k = Math.min(1, 760 / Math.max(img.naturalWidth, img.naturalHeight)); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const x = texture(c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return x;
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
  for (const w of peeks.values()) { const g = w.tex ? w.goal : 0; w.up += (g - w.up) * (1 - Math.exp(-dt * (g < w.up ? 4.5 : 3.6))); if (w.up < .003 && !g) w.up = 0; if (w.up > .985 && g) w.up = 1; }
  if (!ready || vid.readyState < 2) return;
  const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * d), H = Math.round(cv.clientHeight * d);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  if (frame !== vid.currentTime) { frame = vid.currentTime; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tv); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, vid); } catch { giveUp(); return; } }
  let fresh = false;
  works.forEach((w, i) => { if (!w.tex) { if (!fresh && w.goal > 0 && w.img.complete && w.img.naturalWidth) { w.tex = texture(w.img); fresh = true; } } else if (w.up < .004 && !w.goal && works.length > 3 && Math.abs(i - Math.max(shown, 0)) > 2) { gl.deleteTexture(w.tex); w.tex = null; } });

  for (const [k, w] of peeks) { if (w.goal && !w.tex && w.img.complete && w.img.naturalWidth) { w.tex = pane(w.img); break; } if (peeks.size > 24 && !w.goal && !w.up) { if (w.tex) gl.deleteTexture(w.tex); peeks.delete(k); break; } }
  const two = [...peeks.values()].filter(w => w.tex && w.up).sort((p, q) => q.up - p.up);

  // the ground
  const e = 1 - Math.exp(-dt * 5); soft = soft.map((x, i) => hand[i] < -900 ? -999 : x < -900 ? hand[i] : x + (hand[i] - x) * e);
  const own = GROUNDS[ground], look = body.dataset; let G; try { G = groundProgram(own.paper && GROUNDS[look.screen] ? look.screen : ground); } catch (err) { console.warn(err); giveUp(); return; }
  if (!blank) { const c = document.createElement('canvas'); c.width = c.height = 1; blank = texture(c); }
  const P = makePool(pool, W, H, G.scale * Math.min(1, (tone ? 2 : 1.5) / d)); gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.viewport(0, 0, P.w, P.h); gl.disable(gl.BLEND); gl.useProgram(G.p);
  gl.uniform1i(G.u('v'), 0); gl.uniform1i(G.u('t'), 1); gl.uniform2f(G.u('R'), innerWidth, H / d); gl.uniform2f(G.u('M'), ...soft); gl.uniform2f(G.u('vs'), vid.videoWidth, vid.videoHeight); gl.uniform1f(G.u('T'), T); gl.uniform1f(G.u('S'), /(menu|works|films)-/.test(body.className) ? .55 : 1);
  gl.uniform2f(G.u('lv'), ...(vid.dataset.levels || '.27,.52').split(',').map(Number)); if (own.paper) { gl.uniform3f(G.u('PAPER'), ...(look.paper ? rgb(look.paper) : own.paper)); gl.uniform3f(G.u('INK'), ...(look.ink ? rgb(look.ink) : own.ink)); }
  for (const n of [0, 1]) { gl.activeTexture(gl.TEXTURE3 + n); gl.bindTexture(gl.TEXTURE_2D, two[n]?.tex || blank); gl.uniform1i(G.u(n ? 'pB' : 'pA'), 3 + n); }
  gl.uniform4f(G.u('pk'), two[0]?.up || 0, two[1]?.up || 0, two[0]?.a || 1, two[1]?.a || 1); gl.uniform1f(G.u('lx'), listEnd);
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
const beside = () => side() && !body.matches('.menu-top'); // the first design: list, thread and picture beside the words
function unfold(li) {
  clearTimeout(intent); if (li && !$('ul', li) && !beside()) li = null; if (li === open) return; open = li; at = null;
  $$('#menu .m>li').forEach(x => { x.classList.toggle('open', x === li); $('.more', x)?.setAttribute('aria-expanded', x === li); });
  $('#menu').classList.toggle('out', !!li && side()); const u = li && $('ul', li);
  if (u && beside()) { // the first page of the list stands level with its word, if there is room below
    const r = li.getBoundingClientRect(), a = $('a', u); $$('a', u).forEach(q => q.style.removeProperty('--off')); u.style.top = Math.max(12 - r.top, Math.min(r.height / 2 - a.offsetTop - a.offsetHeight / 2, innerHeight - 18 - r.top - u.offsetHeight)) + 'px'; listEnd = Math.max(...$$('a', u).map(q => q.getBoundingClientRect().right)) || listEnd; if (ready) $$('a[data-peek]', u).forEach(fetchPeek);
  }
  if (u && !side() && !$('.tiny', u)) $$('a[data-peek]', u).forEach(a => { const i = new Image(); i.className = 'tiny'; i.alt = ''; i.src = a.dataset.peek.split('|')[2]; a.append(i); });
  rise(li && beside() ? li.firstElementChild : null);
}
/* the picture: the ground itself takes on the page under the hand (assets/grounds.js) */
const peeks = new Map(); let listEnd = 400;
const fetchPeek = a => { const u = new URL(a.dataset.peek.split('|')[0], location.href).href; let p = peeks.get(u); if (!p) { p = { img: new Image(), up: 0, goal: 0, tex: null, a: 1 }; p.img.onload = () => { p.a = p.img.naturalWidth / p.img.naturalHeight; }; p.img.src = u; peeks.set(u, p); } return p; };
function rise(a) { for (const p of peeks.values()) p.goal = 0; if (a?.dataset.peek && ready) fetchPeek(a).goal = 1; }
/** the name under the hand is sharp; the others sink, the further away the deeper */
let at = null;
function shine(e) {
  if (!open || !beside() || e.pointerType !== 'mouse') return; const u = $('ul', open); if (!u) return;
  if (!u.contains(e.target)) { if (e.target.closest?.('.m>li>a') && at) { at = null; $$('a', u).forEach(q => q.style.removeProperty('--off')); rise(open.firstElementChild); } return; }
  const all = $$('a', u), mid = q => { const r = q.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - e.clientY); }, best = all.reduce((p, q) => mid(q) < mid(p) ? q : p);
  if (best !== at) { at = best; const k = all.indexOf(best); all.forEach((q, i) => q.style.setProperty('--off', Math.min(1, Math.abs(i - k) ? .45 + .2 * (Math.abs(i - k) - 1) : 0).toFixed(2))); rise(best); }
}
addEventListener('pointermove', shine, { passive: true });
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
addEventListener('focusin', e => { if (!side() || !e.target.matches(':focus-visible')) return; const li = e.target.closest('.m>li'); unfold(li); if (li && beside() && e.target.closest('ul')) rise(e.target); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#menu.full')) phone(false); else unfold(null); } });
addEventListener('resize', () => { if (side() && $('#menu.full')) phone(false); });

/* ---------- films: the page is printed in dots, and the films are dots of the same screen, large enough to look into ---------- */
/** where every film stands. k: the open one (-1: none), part: how wide it opens. the others keep their shape and give way */
function panes(row, k = -1, part = .5, hand = null) {
  const all = $$('.slit', row), n = all.length, W = row.clientWidth, H = row.clientHeight, R = n < 4 ? 1 : n < 9 ? 2 : n < 16 ? 3 : 4; if (!W || !H || !n) return;
  const count = Array(R).fill(Math.floor(n / R)); [...Array(R).keys()].sort((a, b) => a % 2 - b % 2 || a - b).slice(0, n % R).forEach(r => count[r]++);
  const m = Math.max(...count), even = count.every(q => q === m), pitch = W / (m + (even && R > 1 ? .5 : 0)), rh = H / R, big = Math.min(pitch, R > 1 ? Math.hypot(pitch / 2, rh) : H) / 2 - 3, o = [];
  count.forEach((q, r) => { for (let i = 0; i < q; i++) { const x = pitch * (i + .5 + (even ? (r % 2 ? .5 : 0) : (m - q) / 2)), g = .64 + .36 * x / W; o.push({ hx: x, hy: rh * (r + .5), r: Math.min(big, rh * .56) * g }); } }); // small where the paper is light, larger towards the far side, like the dots behind them
  o.forEach(b => { b.x = b.hx; b.y = b.hy = Math.max(b.r, Math.min(H - b.r, b.hy)); }); let box = null;
  if (k >= 0) {
    const a = parseFloat(all[k].style.getPropertyValue('--a')) || 16 / 9; let w = W * part, h = w / a; if (h > H * .9) { h = H * .9; w = h * a; }
    let x = o[k].hx, y = o[k].hy; if (hand) { const q = row.getBoundingClientRect(), hx = hand[0] - q.left, hy = hand[1] - q.top; if (hx > 0 && hx < W && hy > 0 && hy < H) { x = Math.max(hx - w * .42, Math.min(hx + w * .42, x)); y = Math.max(hy - h * .38, Math.min(hy + h * .38, y)); } }
    x = Math.max(w / 2, Math.min(W - w / 2, x)); y = Math.max(h / 2, Math.min(H - h / 2, y)); box = { x, y, w, h };
    const s = part > .6 ? .5 : .84, far = W + Math.max(0, Math.min(150, innerWidth - row.getBoundingClientRect().right - 12)); full = o.map(b => b.r);
    for (let tight = s; tight > s * .4; tight *= .86) { // smaller when it is crowded, until no dot lies on another
    o.forEach((b, i) => { b.r = full[i] * tight; b.x = b.hx; b.y = b.hy; });
    for (let t = 0; t < 420; t++) {
      const pull = t < 340 ? .03 : 0; o.forEach((b, i) => { if (i === k) return; b.x += (b.hx - b.x) * pull; b.y += (b.hy - b.y) * pull; });
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (i === k || j === k) continue; const p = o[i], q = o[j], dx = q.x - p.x || .01, dy = q.y - p.y, d = Math.hypot(dx, dy) || .01, lap = p.r + q.r + 5 - d; if (lap > 0) { const ux = dx / d * lap / 2, uy = dy / d * lap / 2; p.x -= ux; p.y -= uy; q.x += ux; q.y += uy; } }
      o.forEach((b, i) => { if (i === k) return; const L0 = x - w / 2 - b.r - 6, R0 = x + w / 2 + b.r + 6, T0 = y - h / 2 - b.r - 6, B0 = y + h / 2 + b.r + 6;
        b.x = Math.max(b.r, Math.min(far - b.r, b.x)); b.y = Math.max(b.r, Math.min(H - b.r, b.y)); if (b.x <= L0 || b.x >= R0 || b.y <= T0 || b.y >= B0) return;
        const way = [[b.x - L0, 'x', L0, L0 >= b.r], [R0 - b.x, 'x', R0, R0 <= far - b.r], [b.y - T0, 'y', T0, T0 >= b.r], [B0 - b.y, 'y', B0, B0 <= H - b.r]].filter(q => q[3]).sort((p, q) => p[0] - q[0])[0]; if (way) b[way[1]] = way[2]; }); // out of the film's way, to the nearest side that has room
    }
    if (!o.some((p, i) => i !== k && o.some((q, j) => j > i && j !== k && Math.hypot(p.x - q.x, p.y - q.y) < (p.r + q.r) * .93))) break;
    }
  }
  const from = box || row.last; row.last = box;
  all.forEach((el, i) => { const b = o[i], v = i === k ? [box.x - box.w / 2, box.y - box.h / 2, box.w, box.h] : [b.x - b.r, b.y - b.r, b.r * 2, b.r * 2]; ['--x', '--y', '--w', '--h'].forEach((q, z) => el.style.setProperty(q, v[z].toFixed(1) + 'px')); el.style.setProperty('--late', (i === k || !from ? 0 : Math.min(140, Math.hypot(b.hx - from.x, b.hy - from.y) * .16)).toFixed(0) + 'ms'); });
  $$('.titles button', row).forEach((b, j) => b.classList.toggle('on', j === k)); row.style.setProperty('--titles', ($('.titles', row)?.offsetHeight || 0) + 'px');
}
const hang = () => { $$('.slits').forEach(row => { row.classList.add('set'); const k = $$('.slit', row).findIndex(y => y.matches('.open')); panes(row, k, $('.screen', row) ? .74 : .5); void row.offsetWidth; row.classList.remove('set'); }); $$('.walk').forEach(f => { f.classList.add('set'); stroll(f); void f.offsetWidth; f.classList.remove('set'); }); };
addEventListener('resize', () => hang());
let wait;
function widen(x, hand) {
  if (!x || x.matches('.open')) return; const row = x.parentElement, all = $$('.slit', row);
  all.forEach(y => { if (y !== x) y.undo?.(); y.classList.toggle('open', y === x); }); row.classList.add('live'); panes(row, all.indexOf(x), .5, hand);
}
// only a hand that really moves opens a film, never the strips sliding under a resting one
let over = null, mx = -1, my = -1, mt = 0;
const writing = () => !!document.activeElement?.isContentEditable; // in the studio a text is being written
const which = t => { const b = t.closest?.('.titles button'); return b ? $$('.slit', b.closest('.slits'))[[...b.parentElement.children].indexOf(b)] : t.closest?.('.slit') || null; };
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !opens() || writing() || (e.clientX === mx && e.clientY === my)) return; const fast = Math.hypot(e.clientX - mx, e.clientY - my) / Math.max(1, e.timeStamp - mt) > .45; mx = e.clientX; my = e.clientY; mt = e.timeStamp;
  const x = which(e.target); if (x !== over || fast) { clearTimeout(wait); wait = 0; } over = x; // a hand on its way to somewhere else changes nothing
  if (x && !wait && !x.matches('.open') && !$('.screen')) wait = setTimeout(() => { wait = 0; if (x.isConnected && !$('.screen')) widen(x, [mx, my]); }, 90);
}, { passive: true });
addEventListener('focusin', e => { if (opens() && e.target.matches(':focus-visible')) widen(e.target.closest('.slit')); });
// some rows close again when the hand has left (never while a film plays)
let shut;
addEventListener('pointerover', e => {
  const f = $('.slits.closed.live'); if (e.pointerType !== 'mouse' || !opens() || !f) return; clearTimeout(shut);
  if (!f.contains(e.target)) shut = setTimeout(() => { if ($('video,iframe', f) || writing()) return; $$('.open', f).forEach(y => y.classList.remove('open')); f.classList.remove('live'); panes(f); over = null; }, 600);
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

/* ---------- art: every exhibition is a wall with all its works on it, whole. one is always near; a hand on another brings that one near instead ---------- */
const opens2 = () => wide();
function stroll(f, to, hand) {
  const way = $('.way', f), all = $$('.stand', way), W = way.clientWidth; if (!wide() || !W || !all.length) return; const gap = 10, a = all.map(x => parseFloat(x.style.getPropertyValue('--a'))), sum = l => l.reduce((p, q) => p + q, 0);
  const B = Math.max(400, Math.min(innerHeight * .74, 660)), R = Math.max(1, Math.round(Math.sqrt(sum(a) * B * .62 / W) - .2)), rows = []; let i = 0, left = sum(a);
  for (let r = 0; r < R; r++) { const l = [], goal = left / (R - r); let s = 0; while (i < a.length && (r === R - 1 || !l.length || s + a[i] / 2 < goal)) { l.push(i); s += a[i++]; } left -= s; rows.push(l); }
  const rest = rows.map(l => Math.min((W - gap * (l.length - 1)) / sum(l.map(j => a[j])), B * .42)), near = to || $('.near-by', way) || all[+way.dataset.first] || all[0], k = all.indexOf(near), home = rows.findIndex(l => l.includes(k)); way.style.height = B + 'px'; let y = 0;
  rows.forEach((l, r) => {
    const tall = r === home ? B - sum(rest.filter((_, q) => q !== home)) - gap * (R - 1) : rest[r]; let x = 0;
    if (r !== home) l.forEach(j => { put(j, x, y, a[j] * tall, tall); x += a[j] * tall + gap; });
    else {
      const most = W * (l.length > 5 && a[k] < 1.7 ? .46 : .62), wideOf = j => Math.min(a[j] * tall, most), widest = Math.max(...l.map(wideOf)), others = l.length > 1 ? Math.min(rest[r], Math.min(...l.map(j => (W - widest - gap * (l.length + 1)) / (sum(l.map(q => a[q])) - a[j])))) : 0, w = wideOf(k), h = w / a[k];
      const before = sum(l.filter(j => j < k).map(j => a[j] * others + gap)), after = sum(l.filter(j => j > k).map(j => a[j] * others + gap)), room = W - before - after; let nx = before + (l[0] === k ? 0 : (room - w) / 2); if (hand) { const hx = hand[0] - way.getBoundingClientRect().left; nx = Math.max(before, Math.min(before + room - w, Math.max(hx - w + 16, Math.min(hx - 16, nx)))); }
      l.forEach(j => { if (j === k) { put(j, nx, y + (tall - h) / 2, w, h); x = W - after + gap; return; } put(j, x, y + (tall - others) / 2, a[j] * others, others); x += a[j] * others + gap; });
    }
    y += tall + gap;
  });
  function put(j, x, y, w, h) { const s = all[j].style; s.width = w.toFixed(1) + 'px'; s.height = h.toFixed(1) + 'px'; s.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  all.forEach(x => x.classList.toggle('near-by', x === near)); $('.which', f).textContent = `${k + 1}/${all.length}${near.dataset.t ? '  ' + near.dataset.t : ''}`; const img = $('img', near); if (img.loading === 'lazy') img.loading = 'eager';
}
let strollWait, strollTo = null, sx = 0, sy = 0, st = 0;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !opens2()) return; const x = e.target.closest?.('.stand') || null, fast = Math.hypot(e.clientX - sx, e.clientY - sy) / Math.max(1, e.timeStamp - st) > .6; sx = e.clientX; sy = e.clientY; st = e.timeStamp;
  if (x !== strollTo || fast) { clearTimeout(strollWait); strollWait = 0; } strollTo = x; if (x && !strollWait && !x.matches('.near-by')) strollWait = setTimeout(() => { strollWait = 0; if (x.isConnected) stroll(x.closest('.walk'), x, [sx, sy]); }, 80);
}, { passive: true });
addEventListener('focusin', e => { const x = e.target.closest?.('.stand'); if (x && opens2() && e.target.matches(':focus-visible')) stroll(x.closest('.walk'), x); });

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
function measure() { const n = $('.name'), k = $$('.k', n); if (!k.length) return; const spot = l => { let a = 0, b = 0; for (; l && l !== n; l = l.offsetParent) { a += l.offsetLeft; b += l.offsetTop; } return [a, b]; }; let [x, y] = spot(k[0]); k.forEach(l => { const [a, b] = spot(l); l.style.setProperty('--x', x - a + 'px'); l.style.setProperty('--y', y - b + 'px'); x += l.offsetWidth; }); const m = $('.mr', n); if (m) n.style.setProperty('--mr', `calc(${m.offsetWidth}px + .24em)`); }
let calmTill = 0; const setFold = on => { calmTill = performance.now() + 750; folded = on; $('.name').classList.toggle('fold', on); };
function title() {
  const n = $('.name'); $$('i', n).forEach((l, i) => { l.style.setProperty('--n', i); l.style.setProperty('--g', (lit[i] ?? .3).toFixed(2)); }); n.classList.add('now-still'); clearTimeout(nameWait); nameHand = false;
  const first = folded === null; setFold(first ? rests() || body.matches('.home') : folded); measure(); void n.offsetWidth; n.classList.remove('now-still'); if (folded !== rests()) nameWait = setTimeout(() => setFold(rests()), first ? 1500 : 40);
}
document.fonts?.ready.then(measure); document.fonts?.addEventListener?.('loadingdone', measure); addEventListener('resize', measure);
for (const [ev, on] of [['pointerover', true], ['pointerout', false]]) addEventListener(ev, e => { const n = e.target.closest?.('.name'); if (!n || e.pointerType !== 'mouse' || (e.relatedTarget && n.contains(e.relatedTarget)) || nameHand === on) return; nameHand = on; clearTimeout(nameWait); nameWait = setTimeout(() => setFold(on ? !rests() : rests()), on ? 60 : 220); });
let low = 0, high = 1;
function glow2() { // the glitter on the water, read a few times a second
  try { lx2.drawImage(vid, 0, vid.videoHeight * .5, vid.videoWidth * .7, vid.videoHeight * .4, 0, 0, 44, 8); } catch { return; }
  const d = lx2.getImageData(0, 0, 44, 8).data, l = $$('.name i'), v = l.map((_, i) => { let m = 0; for (let y = 0; y < 8; y++) for (let x = i * 2; x < i * 2 + 3; x++) { const q = (y * 44 + x) * 4; m = Math.max(m, d[q] * .3 + d[q + 1] * .6 + d[q + 2] * .1); } return m / 255; });
  low += (Math.min(...v) - low) * .1; high += (Math.max(...v) - high) * .1; l.forEach((e, i) => { const g = Math.min(1, Math.max(0, (v[i] - low) / Math.max(.06, high - low))); lit[i] = (lit[i] ?? .3) + (g - (lit[i] ?? .3)) * .16; e.style.setProperty('--g', lit[i].toFixed(2)); });
}
if (!still) setInterval(() => { if (!document.hidden && performance.now() > calmTill && vid.readyState > 1) glow2(); }, 66);

/* ---------- moving about ---------- */
const jump = i => { const s = works.filter(w => w.sec); if (s.length) s[(i + s.length) % s.length].sec.scrollIntoView({ behavior: 'instant' }); };
addEventListener('keydown', e => { if (e.altKey || e.metaKey || e.ctrlKey || /VIDEO|INPUT/.test(e.target.tagName) || writing() || away()) return; const row = $('.slits'); if (row && opens() && /^Arrow(Left|Right)$/.test(e.key)) { const l = $$('.slit', row), i = l.findIndex(x => x.matches('.open')); e.preventDefault(); widen(l[(i + (e.key === 'ArrowRight' ? 1 : i < 0 ? 0 : -1) + l.length) % l.length]); return; } if (shown < 0) return; if (e.key === 'ArrowRight') { e.preventDefault(); jump(shown + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); jump(shown - 1); } });
function start(b) {
  let el; const box = b.closest('.box,.film,.slit'), row = opens() && box.matches('.slit') && box.parentElement, had = row ? [] : [...box.children].filter(n => !n.matches('.cap')); // a film in the wall gets a larger window; the others still stand around it
  if (b.dataset.film) { el = document.createElement('video'); el.controls = el.autoplay = el.playsInline = true; el.src = b.dataset.film; }
  else { el = document.createElement('iframe'); el.src = b.dataset.embed; el.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; el.referrerPolicy = 'strict-origin-when-cross-origin'; el.title = b.getAttribute('aria-label'); }
  // the film takes the exact place of its picture; "Play" becomes "Stop"
  const p = $('.play', b.closest('figure,.flow,.slit')); if (p) p.textContent = 'Stop';
  had.forEach(n => { n.hidden = true; }); if (row) { el.className = 'screen'; box.append(el); panes(row, $$('.slit', row).indexOf(box), .74); } else box.prepend(el); el.focus({ preventScroll: true });
  box.undo = () => { el.remove(); had.forEach(n => { n.hidden = false; }); if (p) p.textContent = 'Play'; delete box.undo; if (row) panes(row, $$('.slit', row).indexOf(box)); };
}
addEventListener('click', e => {
  const b = e.target.closest('button'), a = e.target.closest('a'), x = which(e.target);
  if (x && opens() && !x.matches('.open')) { e.preventDefault(); widen(x, [e.clientX, e.clientY]); return; } if (b?.closest('.titles')) return;
  const stand = e.target.closest('.stand'); if (stand && opens2() && !stand.matches('.near-by')) { e.preventDefault(); stroll(stand.closest('.walk'), stand, [e.clientX, e.clientY]); return; }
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
  if (a.pathname === location.pathname && a.hash) { const s = $(a.hash); if (s) { e.preventDefault(); if (side() && a.closest('#menu')) hush = key(a.closest('.m>li')); phone(false); if (opens()) widen(s.closest('.slit')); s.scrollIntoView({ behavior: 'instant' }); history.replaceState(history.state, '', a.hash); if (side()) unfold(null); } return; }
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
function page() { shown = -2; tour(); gather(); title(); hang(); const f = $('.slits'); if (f && opens()) setTimeout(() => { if (f.isConnected && !f.matches('.live')) widen((location.hash && $(location.hash)?.closest('.slit')) || (f.matches('.closed') ? null : $('.slit', f))); }, still ? 0 : 900); }
page(); requestAnimationFrame(draw);
if (!body.dataset.tone) addEventListener('load', () => setTimeout(() => { const l = $('.m a[href$="mr-silla/"]'); if (l) new Image().src = new URL('../img/face/whole.webp', l.href).href; }, 1500));
})();
