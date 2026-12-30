/* Art: one passage through all exhibitions. A work hangs whole and still; click, scroll or pinch and it opens (the opening is
   taken from the work itself, see openings.json), and the next work is behind it. Art in the menu
   leads to the first work, and after the last one the first comes again.
   One canvas, two planes: A the wall where one stands, B the wall behind the opening. site.js loads this file when it is needed. */
const ROOT = new URL('../', import.meta.url).href, TILE = 128, COLS = 10, RNG = .4;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const get = async (u, f) => { const r = await fetch(ROOT + u); if (!r.ok) throw Error(u); return r[f](); };

const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;
uniform vec2 V,cam,aim,slant,look;uniform float dpr,d,Dn,T,lvl,fade,clock,tEnd;
uniform sampler2D holes,tA,tB;
uniform vec4 hole;      // centre x,y, side, tile
uniform vec3 edge,a0,a1,b0,b1;
uniform vec4 rA,rB,mA,mB; // place of the picture; way of hanging, width in px, ready
out vec4 o;
vec4 w(float v){vec4 n=vec4(1.,2.,3.,4.)-v,s=n*n*n;float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x;return vec4(x,y,z,6.-x-y-z)/6.;}
float tile(vec2 q){ // smooth reading: the cut stays clean however close you come
  vec2 org=vec2(mod(hole.w,${COLS}.),floor(hole.w/${COLS}.))*${TILE}.;
  vec2 c=clamp(q*${TILE}.,2.,${TILE-2}.)+org-.5,f=fract(c);c-=f;
  vec4 x=w(f.x),y=w(f.y),k=c.xxyy+vec2(-.5,1.5).xyxy,s=vec4(x.xz+x.yw,y.xz+y.yw),p=(k+vec4(x.yw,y.yw)/s)/${TILE*COLS}.;
  float a=s.x/(s.x+s.y),b=s.z/(s.z+s.w);
  return mix(mix(textureLod(holes,p.yw,0.).r,textureLod(holes,p.xw,0.).r,a),mix(textureLod(holes,p.yz,0.).r,textureLod(holes,p.xz,0.).r,a),b);}
float sd(vec2 p){vec2 q=(p-hole.xy)/hole.z+.5,e=max(abs(q-.5)-.5,0.);return tile(q)*${RNG}*hole.z-length(e)*hole.z;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec3 wall(vec2 p,vec3 c0,vec3 c1){vec3 c=mix(c0,c1,smoothstep(-.62,.62,p.y/V.y));
  float n=noise(p*.55)*.5+noise(p*.13)*.3+noise(p*.021)*.5-.65;return c*(1.-.09*dot(p/V,p/V))*(1.+n*.035);}
vec3 pic(sampler2D t,vec2 uv,vec4 r,vec4 m,float foot,float extra){
  float l=max(0.,log2(m.y/(r.z*dpr)*foot*dpr))+extra;return textureLod(t,uv,l).rgb;}
vec3 plane(sampler2D t,vec2 p,float foot,vec4 r,vec4 m,vec3 c0,vec3 c1){
  vec2 uv=(p-r.xy)/r.zw,c=clamp(uv,0.,1.);float mode=m.x;
  vec3 base=wall(p,c0,c1);float out_=length((uv-c)*r.zw);
  if(mode<.1){ // hangs on the wall, with a shadow
    vec2 h=r.zw*.5,sp=p-(r.xy+h)-vec2(0.,h.y*.03);float sh=length(max(abs(sp)-h,0.));base*=1.-.34*exp(-sh/(V.y*.022))-.12*exp(-sh/(V.y*.09));}
  vec3 col=pic(t,c,r,m,foot,0.);
  if(mode>.4){ // the photographed wall goes on
    float k=out_/r.z;bool sheet=mode<.45;vec3 far=pic(t,c,r,m,foot,log2(1.+out_*(sheet?.05:.16)));
    return mix(base,out_>0.?mix(far,c0,smoothstep(0.,sheet?.07:.42,k)):col,m.z);}
  float aa=clamp(.5-(max(abs(uv.x-.5)-.5,0.)*r.z+max(abs(uv.y-.5)-.5,0.)*r.w)/foot,0.,1.);
  return mix(base,col,(out_>0.?aa*2.:1.)*m.z);}
void main(){
  vec2 px=vec2(gl_FragCoord.x/dpr-V.x*.5,V.y*.5-gl_FragCoord.y/dpr);
  float g=(hash(gl_FragCoord.xy+fract(clock)*91.)-.5)*.022;vec3 col;
  if(fade>=0.){col=mix(plane(tA,px,1./dpr,rA,mA,a0,a1),plane(tB,px,1./dpr,rB,mB,b0,b1),fade);o=vec4(col+g,1);return;}
  vec2 P=cam+px*d;float foot=d/dpr,h=sd(P)-lvl,a=smoothstep(-foot*.7,foot*.7,h);
  if(a<1.) col=plane(tA,P,foot,rA,mA,a0,a1);
  if(a>0.){
    vec3 b=vec3(0);bool side=false;float last=h,z0=0.;
    for(int i=1;i<=10;i++){float z=T*float(i)/10.;vec2 S=cam+px*(d+z)+slant*z;float hh=sd(S)-lvl;
      if(hh<0.){float f=last/(last-hh);z=mix(z0,z,f);S=cam+px*(d+z)+slant*z;float e=hole.z*.012;
        vec2 n=normalize(vec2(sd(S+vec2(e,0))-sd(S-vec2(e,0)),sd(S+vec2(0,e))-sd(S-vec2(0,e)))+1e-5);
        b=edge*(.80+.26*dot(n,normalize(vec2(.45,.9))))*(1.-.38*z/T);side=true;break;}
      last=hh;z0=z;}
    if(!side){vec2 S=cam+px*(d+T)+slant*T;float in_=sd(S)-lvl;
      vec2 Q=cam+px*(d+Dn)+slant*Dn-aim+look;b=plane(tB,Q,(d+Dn)/dpr,rB,mB,b0,b1);
      b*=mix(1.-.5*exp(-max(in_,0.)/(hole.z*.05+1.)),1.,tEnd)*mix(.86,1.,tEnd);}
    col=mix(col,b,a);}
  o=vec4(col+g,1);}`;

/** resolves to the passage, or throws when this browser cannot draw it (the page then stays a plain list of works) */
export async function make({ away, moved }) {
  const cv = el('canvas', 'view'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2');
  const box = el('div', 'fly', '<div class="head"><h2></h2><p></p></div><div class="tells"><span></span><p></p></div><p class="say" aria-live="polite"></p>'), $ = s => box.querySelector(s);
  box.prepend(cv); const head = $('.head'), told = $('.tells');
  const [O, atlas] = await Promise.all([get('assets/openings.json', 'json'), get('assets/openings.webp', 'blob').then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))]);

  /* ---------- the shader ---------- */
  let U, holes, blank, lost = false;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  const tex = lin => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
  const c0 = new OffscreenCanvas(atlas.width, atlas.height).getContext('2d'); c0.drawImage(atlas, 0, 0); const raw = c0.getImageData(0, 0, atlas.width, atlas.height).data, dist = new Float32Array(raw.length / 4); for (let i = 0; i < dist.length; i++) dist[i] = (raw[i * 4] * 256 + raw[i * 4 + 1] - 32768) / 32000;
  function setup() {
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    U = new Proxy({}, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(pr, k) }); gl.uniform1i(U.holes, 0); gl.uniform1i(U.tA, 1); gl.uniform1i(U.tB, 2); gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    blank = tex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([80, 95, 95, 255]));
    holes = tex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, atlas.width, atlas.height, 0, gl.RED, gl.FLOAT, dist);
  }

  /* ---------- the rooms ---------- */
  let R = [], N = 0, by = new Map(), on = false, W = 0, H = 0, dpr = 1, small = false, dirty = true;
  let cur = 0, nxt = 1, t = 0, want = 0, fly = null, idle = 0, mx = 0, my = 0, sx = 0, sy = 0, lastDir = 1;
  /** a work without an opening of its own (added in the studio): an arch in its middle, and a quiet wall in its own tone */
  function simple(r) {
    const A = O.arch, k = Math.min(.55, r.asp * .5) , p = i => (A.aim[i] - A.c[i]) * k; Object.assign(r, { n: A.n, c: [.5, r.asp / 2], s: A.s * k, aim: [.5 + p(0), r.asp / 2 + p(1)], inr: A.inr * k, g: A.g, w: 'hang', a: [226, 224, 218], b: [212, 210, 203], e: [240, 226, 200], ink: 0 });
    const i = new Image(); i.onload = () => { const x = new OffscreenCanvas(1, 1).getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 1, 1); const m = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); r.a = m.map(v => mix(228, v, .22)); r.b = m.map(v => mix(212, v, .26)); r.e = m.map(v => v * .8); dirty = true; }; i.src = ROOT + r.src[0];
  }
  function fill(list) { // from the page: every work of every exhibition
    R = []; for (const e of list.ex) e.works.forEach((w, n) => { const r = { id: w.id, ex: e.t, slug: e.slug, place: e.place, n1: n, url: ROOT + list.at + e.slug + '/' + (n ? '#w' + (n + 1) : ''), t: w.t, d: w.d, asp: w.asp, src: [`img/${w.id}-900.jpg`, O[w.id] && innerWidth > 820 ? `img/deep/${w.id}.webp` : `img/${w.id}-1800.jpg`] }; if (O[w.id]) Object.assign(r, O[w.id]); else simple(r); R.push(r); });
    N = R.length; by = new Map(); R.forEach((r, i) => { r.i = i; by.set(r.url, i); if (r.n1 === 0) by.set(r.url + '#w1', i); }); by.set(ROOT + list.at, 0);
  }
  const find = u => { u = new URL(u, location.href); const k = u.origin + u.pathname.replace(/index\.html$/, ''); return by.get(k + u.hash) ?? by.get(k); };

  /* ---------- pictures ---------- */
  const pics = new Map(); let used = 0;
  async function bring(r, size) { // 0 the small one, 1 the large one
    if (!r.src) return; let p = pics.get(r.id); if (!p) pics.set(r.id, p = { size: -1, want: {} }); p.used = ++used; if (p.want[size] || p.size >= size) return; p.want[size] = 1;
    try {
      const b = await createImageBitmap(await get(r.src[size], 'blob')); if (pics.get(r.id) !== p || p.size > size || lost) return b.close();
      const was = p.t; gl.activeTexture(gl.TEXTURE1); p.t = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); p.w = b.width; p.size = size; p.t0 ??= performance.now(); b.close(); if (was) gl.deleteTexture(was); dirty = true;
      if (pics.size > 12) { const o = [...pics].filter(([k]) => k !== R[cur].id && k !== R[nxt].id).sort((a, b) => a[1].used - b[1].used)[0]; if (o) { o[1].t && gl.deleteTexture(o[1].t); pics.delete(o[0]); } }
    } catch { p.want[size] = 0; }
  }

  /* ---------- where things hang: beside the menu, above the words ---------- */
  let room = [0, 0, 0, 0];
  function resize() {
    W = innerWidth; H = innerHeight; small = W <= 820; dpr = Math.min(devicePixelRatio || 1, 2); if (W * H * dpr * dpr > 7e6) dpr = Math.sqrt(7e6 / (W * H)); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height);
    const s = getComputedStyle(document.body), v = k => parseFloat(s.getPropertyValue(k)) || 0, L = v('--side'), P = v('--pad'); room = small ? [16, 116, W - 32, H - 116 - 158] : [L + 6, Math.max(34, v('--top') + 6), W - L - P - 12, H - Math.max(34, v('--top') + 6) * 2]; shown = -1; dirty = true;
  }
  function place(r) { // from the middle of the window
    const [x, y, bw, bh] = room, w = Math.min(bw, bh / r.asp), h = w * r.asp; return [x + (bw - w) / 2 - W / 2, y + (bh - h) / 2 - H / 2, w, h];
  }
  const M = { hang: 0, paper: .42, blend: .5 };
  function side(i) {
    const r = R[i], q = place(r);
    const p = pics.get(r.id), ready = p?.t ? (still ? 1 : clamp((performance.now() - p.t0) / 260)) : 0; if (p?.t && ready < 1) dirty = true; return { r, q, t: p?.t || blank, m: [M[r.w], p?.w || 1, ready, 0] };
  }
  function opening(i) {
    const r = R[i], q = place(r), f = v => [q[0] + v[0] * q[2], q[1] + v[1] * q[2]]; return { c: f(r.c), s: r.s * q[2], tile: r.n, aim: f(r.aim), inr: r.inr * q[2] };
  }
  function geom(o) { const q = o.inr / (Math.hypot(W, H) * .52), de = Math.min(.6 * q, .7); return { K: -Math.log(de), de, T: Math.min(.38 * q, .085) }; }

  /* ---------- moving ---------- */
  const chain = i => (i + N) % N, long = () => still ? .6 : geom(opening(cur)).K;
  function go(i, push = true) { // through the opening, straight to any work
    if (i === cur && t < .01) return; if (t > .5 && nxt !== i) arrive(nxt); else if (t > 0 && nxt !== i) t = 0;
    if (i === cur) { fly = { from: t, to: 0, at: performance.now(), ms: 500 }; return; }
    nxt = i; bring(R[i], 0); bring(R[i], 1); fly = { from: t, to: 1, at: performance.now(), ms: (still ? 500 : 900 + long() * 330) * (1 - t * .5), push }; want = 0;
  }
  function arrive(i, push) { cur = i; nxt = chain(i + 1); t = 0; want = 0; fly = null; settle(push); }
  function settle(push) { const r = R[cur], same = location.href === r.url; if (!same) { history[push ? 'pushState' : 'replaceState']({ y: 0 }, '', r.url); } moved(r); $('.say').textContent = [r.ex, r.t].filter(Boolean).join(', '); words(); near(); }
  let soon; function near() { clearTimeout(soon); bring(R[cur], 0); bring(R[nxt], 0); soon = setTimeout(() => { bring(R[cur], 1); bring(R[nxt], 1); bring(R[chain(cur - 1)], 0); bring(R[chain(cur + 2)], 0); }, 140); }
  function walk(px) { if (fly?.auto) fly = null; if (fly) return; idle = performance.now(); lastDir = Math.sign(px) || lastDir; want += px / (560 + 90 * long()); }
  function back() { nxt = cur; cur = chain(cur - 1); }
  function step(dt) {
    const now = performance.now();
    if (fly) { const k = clamp((now - fly.at) / fly.ms), e = still ? k : k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; t = mix(fly.from, fly.to, e); if (k >= 1) { const p = fly.push; fly = null; if (t >= 1) arrive(nxt, p); else { t = 0; want = 0; settle(); } } return true; }
    let moving = false;
    if (Math.abs(want) > 1e-4) { const s = want * (1 - Math.exp(-dt * 9)); want -= s; t += clamp(s, -dt * 3, dt * 3); moving = true; if (t >= 1) { const o = t - 1, w = want; arrive(nxt); t = Math.min(o, .2); want = w; } else if (t < 0) { const o = t, w = want; back(); t = 1 + Math.max(o, -.2); want = w; near(); words(); } }
    if (t > 0 && now - idle > 170 && Math.abs(want) < .02 && !drag) { const f = lastDir > 0 ? t > .1 : t > .9; want = 0; fly = { from: t, to: f ? 1 : 0, at: now, ms: mix(380, 1000, f ? 1 - t : t), auto: 1 }; }
    return moving;
  }

  /* ---------- words ---------- */
  let shown = -1;
  function words() {
    const i = t < .5 ? cur : nxt, r = R[i]; if (shown === i) return; shown = i; document.body.classList.toggle('lit', !!r.ink);
    head.firstChild.textContent = r.ex; head.lastChild.textContent = r.place || ''; told.firstChild.textContent = r.t === r.ex ? '' : r.t; told.lastChild.textContent = r.d;
  }
  /* ---------- hands ---------- */
  const free = () => on && !away(), scrolls = (e, dy) => e && e.scrollHeight > e.clientHeight + 2 && (dy > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 2 : e.scrollTop > 1);
  addEventListener('wheel', e => { if (!free()) return; if (e.ctrlKey) { e.preventDefault(); walk(clamp(-e.deltaY, -30, 30) * 11); return; } // pinching a trackpad is zooming in, and so is walking
    const dy = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? H : 1); if (t < .02 && scrolls(e.target.closest?.('.tells'), dy)) return; e.preventDefault(); walk(dy); }, { passive: false });
  let gs = 1; addEventListener('gesturestart', e => { if (free()) { e.preventDefault(); gs = 1; } }); addEventListener('gesturechange', e => { if (!free()) return; e.preventDefault(); if (fingers.size < 2) walk((e.scale - gs) * 900); gs = e.scale; });
  let drag = null, pinch = 0; const fingers = new Map(), apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener('pointerdown', e => { if (!free()) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch {} if (fingers.size === 2) { pinch = apart(); if (drag) drag.x0 = -1e4; return; } drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, v: 0 }; });
  addEventListener('pointermove', e => { if (on && e.pointerType === 'mouse') { mx = e.clientX / W - .5; my = e.clientY / H - .5; } }, { passive: true });
  cv.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size > 1) { const p = apart(); walk((p - pinch) * 3.4); pinch = p; if (drag) { drag.x = e.clientX; drag.y = e.clientY; drag.v = 0; } return; }
    if (drag && e.pointerType !== 'mouse') { const d = (drag.y - e.clientY) + (drag.x - e.clientX) * .6; drag.v = d; drag.x = e.clientX; drag.y = e.clientY; walk(d * 2.6); } else if (!drag) cv.classList.toggle('go', t < .02 && within(e.clientX, e.clientY));
  });
  const within = (x, y) => { const q = place(R[cur]); x -= W / 2; y -= H / 2; return x > q[0] && x < q[0] + q[2] && y > q[1] && y < q[1] + q[3]; };
  const up = e => { fingers.delete(e.pointerId); if (fingers.size) { const f = [...fingers.values()][0]; if (drag) { drag.x = f.x; drag.y = f.y; } return; } if (!drag) return; const d = drag; drag = null; if (e.type === 'pointerup' && free() && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) { if (t < .02) go(nxt); } else if (e.pointerType !== 'mouse' && Math.abs(d.v) > 4) walk(d.v * 7); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  addEventListener('keydown', e => {
    if (!free() || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key; if ((k === ' ' || k === 'Enter') && e.target.closest('a,button')) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) { e.preventDefault(); if (fly?.to === 1) arrive(nxt); go(nxt, false); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); if (fly) return; back(); t = 1; near(); fly = { from: 1, to: 0, at: performance.now(), ms: still ? 500 : 900 + long() * 250 }; }
  });

  /* ---------- drawing ---------- */
  const put = (s, k) => { gl.activeTexture(gl.TEXTURE1 + k); gl.bindTexture(gl.TEXTURE_2D, s.t); const n = 'AB'[k], c = 'ab'[k]; gl.uniform4fv(U['r' + n], s.q); gl.uniform4fv(U['m' + n], s.m); gl.uniform3fv(U[c + '0'], s.r.a.map(v => v / 255)); gl.uniform3fv(U[c + '1'], s.r.b.map(v => v / 255)); };
  let prev = 0, words0 = -1;
  let loop = 0; const run = () => { const me = ++loop, f = now => { if (on && me === loop) { requestAnimationFrame(f); frame(now); } }; requestAnimationFrame(f); };
  function frame(now) {
    const dt = Math.min(.05, (now - prev) / 1000); prev = now; if (lost || !W) return;
    let act = step(dt); t = Math.min(t, 1);
    const px = sx, py = sy; sx += (mx - sx) * (1 - Math.exp(-dt * 5)); sy += (my - sy) * (1 - Math.exp(-dt * 5)); if (t > 0 && Math.abs(sx - px) + Math.abs(sy - py) > 1e-5) act = true;
    words(); const mid = Math.min(t, 1 - t), v = clamp(1 - mid * 5); // the words fade out, change, and fade in
    if (v !== words0) { words0 = v; head.style.opacity = told.style.opacity = v; const corner = document.querySelector('.corner'); corner.style.opacity = v < 1 ? v : ''; corner.style.visibility = v ? '' : 'hidden'; }
    if (!act && !dirty) return; dirty = false; const A = side(cur), B = side(nxt); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, holes); put(A, 0); put(B, 1); gl.uniform2f(U.V, W, H); gl.uniform1f(U.dpr, cv.width / W); gl.uniform1f(U.clock, now / 1000 % 7);
    if (still) { gl.uniform1f(U.fade, ease(t)); gl.drawArrays(gl.TRIANGLES, 0, 3); return; }
    const o = opening(cur), G = geom(o), e = ease(clamp(t * 1.45)), d = Math.exp(-G.K * t), op = ease(clamp(t / .24)), drift = small ? 0 : 1 - t, turn = .8 * (1 - ease(clamp(t * 1.3))), k = 1 - ease(clamp(t * 1.15)), E = R[cur].e;
    gl.uniform1f(U.fade, -1); gl.uniform1f(U.d, d); gl.uniform1f(U.Dn, 1 - G.de); gl.uniform1f(U.T, G.T); gl.uniform1f(U.lvl, op >= .999 ? 0 : mix(o.inr * 1.02 + 1, 0, op)); gl.uniform1f(U.tEnd, ease(clamp((t - .25) / .75)));
    gl.uniform2f(U.cam, ...o.aim.map(v => v * (1 - (1 - e) * d))); gl.uniform2f(U.aim, ...o.aim); gl.uniform2f(U.slant, sx * W * .09 * drift - o.aim[0] * turn, sy * H * .09 * drift - o.aim[1] * turn); gl.uniform2f(U.look, (B.q[0] + B.q[2] / 2) * k, (B.q[1] + B.q[3] / 2) * k);
    gl.uniform4f(U.hole, o.c[0], o.c[1], o.s, o.tile); gl.uniform3f(U.edge, E[0] / 255, E[1] / 255, E[2] / 255); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { pics.clear(); setup(); lost = false; resize(); near(); });
  addEventListener('resize', () => { if (on) resize(); }); setup();

  return {
    get on() { return on; }, find: u => on ? find(u) : undefined, go,
    /** the page is there: main holds the list of works */
    enter(main) { fill(JSON.parse(main.querySelector('.passage').textContent)); cur = find(location.href) ?? 0; nxt = chain(cur + 1); t = want = 0; fly = drag = null; fingers.clear(); words0 = shown = -1; main.append(box); main.classList.add('flying'); document.body.classList.add('covered'); if (!on) { on = true; run(); } resize(); settle(); },
    /** the page is about to change */ rest() { on = false; },
    leave() { on = false; box.remove(); document.body.classList.remove('covered', 'lit'); },
    state: () => ({ id: R[cur].id, url: R[cur].url, i: cur, nxt, t, fly: !!fly, N }), at: (i, x) => { cur = i; nxt = chain(i + 1); t = x; want = 0; fly = null; drag = {}; near(); dirty = true; }, R: () => R,
  };
}
