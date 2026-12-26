/* scene.js: the "Samurai" and "Future samurai" looks. A painted battlefield fitted to the page zones, units standing
   on it as figures, card paintings, light and weather. Render-only: never touches the game state. */
(function (root) {
  'use strict';
  const P = root.Paint, F = root.Figures, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
  const UNITS = ['01', '02', '03', '04', '05', '06'], CARDS = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  const AIR = { 'SE-03': 1, 'SE-06': 1, 'CD-03': 1 };
  // one scale on the field: foot soldiers smaller than riders, carts and the colossus (height in % of the unit's box)
  const SIZE = { 'SE-01': 80, 'SE-02': 84, 'SE-04': 98, 'SE-05': 90, 'CD-01': 82, 'CD-02': 86, 'CD-04': 94, 'CD-05': 92, 'CD-06': 100 };
  // Board picture: bands top to bottom (source px), matched to the real zones.
  const BW = 1088, SAFE = 640, BANDS = [0, 185, 262, 418, 684, 878, 940, 1408], EDGE = 14;
  const LOOKS = {
    samurai: {
      dir: 'assets/samurai/', cls: 'th-samurai', bg: '#1b120b',
      col: { SE: '#8e1a22', CD: '#a8740c' },               // cost badges and land frames
      tint: { SE: '#ff3a2a', CD: '#ffc23a' },              // the light each side throws onto its half of the field
      grade: [['rgba(255,190,110,.10)', 'rgba(60,24,8,.0)', 'rgba(30,12,4,.38)']],
      spark: { SE: ['#ffd9a0', '#ff6a3a', '#fff3d0'], CD: ['#fff1b0', '#ffc23a', '#9fe8b0'] },
      hit: ['#ffd35a', '#ff8a2a', '#fff1c0'], smoke: ['#6b6660', '#837c74', '#5a524a'],
      // ambience: golden dust in the low sun (petals are drawn in draw())
      ambient(ps, dt, w, h) {
        if (Math.random() < dt * 4) ps.emit(rand(0, w), rand(h * .15, h * .9), 1, { a: -1.57, spread: 1.2, v0: 2, v1: 10, c: ['#ffd9a0', '#fff0c8'], r0: .8, r1: 1.8, l0: 2, l1: 4, alpha: .45 });
      },
      petals: ['#ffc4d6', '#f7a8c0', '#ffe0ea'],
    },
    future: {
      dir: 'assets/future/', cls: 'th-future', bg: '#03080d',
      col: { SE: '#0f6f86', CD: '#7a1018' },
      tint: { SE: '#33e6ff', CD: '#ff2a3c' },
      grade: [['rgba(80,200,255,.06)', 'rgba(0,10,20,0)', 'rgba(0,4,10,.42)']],
      spark: { SE: ['#bff8ff', '#33e6ff', '#ffffff'], CD: ['#ffd0a0', '#ff2a3c', '#ffd35a'] },
      hit: ['#ffffff', '#5ff3ff', '#ff5a6a'], smoke: ['#2a3440', '#3a4654', '#1c242c'],
      // ambience: fine rain, cyan sparks rising from the field
      ambient(ps, dt, w, h) {
        if (Math.random() < dt * 3) ps.emit(rand(0, w), rand(h * .2, h * .95), 1, { a: -1.57, spread: .4, v0: 8, v1: 26, c: ['#5ff3ff', '#ff5a8a'], r0: .8, r1: 2, l0: 1.2, l1: 3, alpha: .55 });
      },
      rain: true,
    },
  };
  for (const k in LOOKS) LOOKS[k].key = k;
  // how each unit fights: cut and thrust (poses, runs at its target), bow, gun (kicks back, fires), charge (runs at its target)
  const FIGHT = {
    samurai: { 'SE-01': 'bow', 'SE-02': 'cut', 'SE-03': 'charge', 'SE-04': 'charge', 'SE-05': 'gun', 'SE-06': 'cut', 'CD-01': 'bow', 'CD-02': 'thrust', 'CD-03': 'charge', 'CD-04': 'gun', 'CD-05': 'gun', 'CD-06': 'charge' },
    future: { 'SE-01': 'bow', 'SE-02': 'cut', 'SE-03': 'gun', 'SE-04': 'gun', 'SE-05': 'gun', 'SE-06': 'gun', 'CD-01': 'gun', 'CD-02': 'cut', 'CD-03': 'gun', 'CD-04': 'gun', 'CD-05': 'gun', 'CD-06': 'cut' }
  };
  const LEFT = { 'samurai/CD-01': 1 };                                 // pictures that look to the left
  const ROTOR = { 'future/SE-03': [.517, .145, .5, .24] };               // hub (share of width, height), radius (share of width), flatness
  const EDGES = { SE: ['rgba(47,208,224,.7)', '#e6fdff', true], CD: ['rgba(255,42,74,.7)', '#ffd9de', true] }, STEEL = ['rgba(255,255,255,.30)', 'rgba(255,255,255,.92)', false];

  let look = null, board = null, boardKey = '', cv = null, atmo = null, lastNow = 0;
  const parts = P.Particles(420), petals = [], drops = [];
  const imgs = {};
  function img(src) { if (!imgs[src]) { const im = new Image(); im.onload = () => { im.ok = true; if (src === boardSrc()) { boardKey = ''; layout(lastSides); } }; im.src = src; imgs[src] = im; } return imgs[src]; }
  const boardSrc = () => look ? look.dir + 'board.webp' : '';
  const ART0 = { SE: '#9d1f27', CD: '#a8740c' };

  function set(key) {
    const L = LOOKS[key] || null;
    if (look) document.body.classList.remove('scene', look.cls);
    look = L; boardKey = ''; parts.clear(); petals.length = 0; acts.clear(); shots.length = 0; later.length = 0;
    if (root.Art) Object.assign(root.Art.COL, L ? L.col : ART0);
    if (!cv) { cv = document.getElementById('scene'); atmo = document.getElementById('atmo'); }
    if (!L) { if (cv) cv.style.display = 'none'; if (atmo) atmo.className = ''; return; }
    document.body.classList.add('scene', L.cls);
    cv.style.display = 'block'; atmo.className = L.cls;
    img(boardSrc()); F.load('assets/', L.key);
    for (const f of ['SE', 'CD']) { for (const n of UNITS) img(L.dir + 'f/' + f + '-' + n + '.webp'); for (const n of CARDS) img(L.dir + 'c/' + f + '-' + n + '.webp'); }
  }
  const on = () => !!look;
  const has = id => !!look && /^(SE|CD)-\d\d$/.test(id);
  const art = id => `<img src="${look.dir}c/${id}.webp" alt="" draggable="false">`;
  // a unit on the table: the figure standing on the field
  const fig = id => look && UNITS.indexOf(id.slice(3)) >= 0 ? `<img class="fg" src="${look.dir}f/${id}.webp" alt="" draggable="false"${SIZE[id] ? ` style="height:${SIZE[id]}%"` : ''}>` : '';
  const air = id => !!AIR[id];

  // ---------- board: drawn once per layout into the background canvas ----------
  function zones() {
    const r = id => document.getElementById(id).getBoundingClientRect();
    const ol = r('oppLands'), orow = r('oppRow'), mrow = r('meRow'), ml = r('meLands'), app = r('app');
    return { app, d: [0, ol.top - 2, (ol.bottom + orow.top) / 2, orow.bottom + 1, mrow.top - 1, (mrow.bottom + ml.top) / 2, ml.bottom + 2, innerHeight] };
  }
  let lastSides = null;
  function layout(sides) {
    lastSides = sides;
    if (!look || !cv) return;
    const z = zones(), dpr = Math.min(2, root.GameUI ? GameUI.dpr() : 1), W = innerWidth, H = innerHeight;
    const im = imgs[boardSrc()], key = [W, H, dpr, z.app.left, z.app.width].concat(z.d.map(Math.round), sides || [], im && im.ok ? 1 : 0).join(',');
    if (key === boardKey) return;
    boardKey = key;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = look.bg; ctx.fillRect(0, 0, W, H);
    if (!im || !im.ok) return;
    const s = z.app.width / SAFE, bw = BW * s, x0 = z.app.left + z.app.width / 2 - bw / 2, sx = im.width / BW;   // sx: the picture may be stored at another size
    // each band: thin top and bottom edge strips drawn 1:1, the middle cropped (or stretched if the zone is taller)
    for (let i = 0; i < 7; i++) {
      const sy0 = BANDS[i], sy1 = BANDS[i + 1], dy0 = z.d[i], dy1 = z.d[i + 1];
      if (dy1 - dy0 < 1) continue;
      const e = Math.min(EDGE, (sy1 - sy0) / 3), eD = Math.min(e * s, (dy1 - dy0) / 3);
      const top = i === 0 ? 0 : eD, bot = i === 6 ? 0 : eD;
      const mid = dy1 - dy0 - top - bot, srcMid = sy1 - sy0 - (i === 0 ? 0 : e) - (i === 6 ? 0 : e);
      const use = Math.min(srcMid, mid / s);
      // sky keeps its lower part (next to the terrace), the deck its upper part, other bands crop evenly
      const off = i === 0 ? srcMid - use : i === 6 ? 0 : (srcMid - use) / 2;
      const ms = sy0 + (i === 0 ? 0 : e) + off;
      const draw = (a, b, c, d) => ctx.drawImage(im, 0, a * sx, im.width, b * sx, x0, c, bw, d);
      if (top) draw(sy0, e, dy0, top);
      draw(ms, use, dy0 + top, mid);
      if (bot) draw(sy1 - e, e, dy1 - bot, bot);
    }
    // light from each side onto its half of the field (opponent on top)
    if (sides) {
      const mid = (z.d[3] + z.d[4]) / 2;
      ctx.save(); ctx.globalCompositeOperation = 'soft-light';
      let gr = ctx.createLinearGradient(0, z.d[1], 0, mid); gr.addColorStop(0, look.tint[sides[1]] + '66'); gr.addColorStop(1, look.tint[sides[1]] + '00');
      ctx.fillStyle = gr; ctx.fillRect(0, z.d[1], W, mid - z.d[1]);
      gr = ctx.createLinearGradient(0, mid, 0, z.d[6]); gr.addColorStop(0, look.tint[sides[0]] + '00'); gr.addColorStop(1, look.tint[sides[0]] + '66');
      ctx.fillStyle = gr; ctx.fillRect(0, mid, W, z.d[6] - mid);
      ctx.restore();
    }
    // light grade and vignette, baked (no full-screen pass per frame)
    const g = look.grade[0];
    let gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, g[0]); gr.addColorStop(.45, g[1]); gr.addColorStop(1, g[2]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    gr = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H * .45, Math.max(W, H) * .8);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // wide screens: the picture fades into the page colour at its own edges
    if (x0 > 0) {
      for (const [a, b] of [[x0, x0 + 60 * s], [x0 + bw, x0 + bw - 60 * s]]) {
        gr = ctx.createLinearGradient(a, 0, b, 0); gr.addColorStop(0, look.bg); gr.addColorStop(1, look.bg + '00');
        ctx.fillStyle = gr; ctx.fillRect(Math.min(a, b), 0, Math.abs(b - a), H);
      }
      ctx.fillStyle = look.bg; ctx.fillRect(0, 0, x0, H); ctx.fillRect(x0 + bw, 0, W - x0 - bw, H);
    }
  }

  // ---------- fighting: while a unit acts, its figure is drawn on the effects layer instead of in its card box ----------
  const acts = new Map(), shots = [];
  let attackers = [];
  const figEl = u => document.querySelector('[data-u="' + u + '"] .fg');
  // where the figure stands: middle and foot line on the page, scale of its picture
  function place(a) {
    const el = figEl(a.u); a.el = el;
    if (el && el.naturalWidth) { const r = el.getBoundingClientRect(), s = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight); a.x = r.left + r.width / 2; a.y = r.bottom; a.w = el.naturalWidth * s; a.h = el.naturalHeight * s; }
    return a.h > 0;
  }
  // mode: ready (waits for the blocks), strike, fall. to = [x, y] on the page
  function begin(u, id, mode, to, delay) {
    if (!look || !id || !SIZE_OK(id)) return;
    const old = acts.get(u), a = { u, id, mode, t0: performance.now() / 1000 + (delay || 0), to, side: 1, kind: FIGHT[look.key][id] };
    if (old && old.h) Object.assign(a, { x: old.x, y: old.y, w: old.w, h: old.h });
    if (!place(a)) return;
    a.x0 = a.x; a.y0 = a.y; a.up = a.y > innerHeight * .5 ? -1 : 1; acts.set(u, a);
  }
  const SIZE_OK = id => UNITS.indexOf(id.slice(3)) >= 0;
  const show = a => { const el = a.el || figEl(a.u); if (el) el.style.visibility = ''; };
  function figure(ctx, a, pose, dx, dy, o) {
    const id = a.id, k = look.key, H = AIR[id] ? a.h : a.h / 1.06, foot = a.y + dy - (AIR[id] ? 0 : a.h - H), dpr = Math.min(3, devicePixelRatio || 1);
    if (!AIR[id]) P.shadow(ctx, a.x + dx + H * .05, foot, a.w * .26, H * .07, .6 * (o.alpha === undefined ? 1 : o.alpha));
    const m = F.meta(k, id);
    if (m && F.has(k, id)) { F.draw(ctx, k, id, pose, a.x + dx + (o.flip ? -1 : 1) * m.ox * H, foot, H, dpr, o); return; }
    const im = imgs[look.dir + 'f/' + id + '.webp']; if (!im || !im.ok) return;
    ctx.save(); ctx.translate(a.x + dx, a.y + dy); if (o.angle) ctx.rotate(o.angle); if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha; ctx.drawImage(im, -a.w / 2, -a.h, a.w, a.h); ctx.restore();
    if (ROTOR[k + '/' + id]) rotor(ctx, a.x + dx - a.w / 2, a.y + dy - a.h, a.w, a.h, ROTOR[k + '/' + id], o.alpha);
  }
  function rotor(ctx, x, y, w, h, R, alpha, at) {
    const cx = x + w * R[0], cy = y + h * R[1], rx = w * R[2], ry = rx * R[3], t0 = (at === undefined ? performance.now() / 1000 : at) * 23;
    ctx.save(); ctx.globalAlpha *= alpha === undefined ? 1 : alpha; ctx.fillStyle = 'rgba(190,225,245,.10)'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const t = t0 + i * 1.5708 - j * .13; ctx.strokeStyle = `rgba(${j ? '150,175,195' : '40,50,62'},${[.85, .3, .14][j]})`; ctx.lineWidth = Math.max(1, w * .02); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry); ctx.stroke(); }
    ctx.fillStyle = '#1c242e'; ctx.beginPath(); ctx.ellipse(cx, cy, w * .03, w * .02, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const MEET = .46, GAP = 34, later = [];      // share of the way each side runs, half the gap between them; things to do at a given time
  // where and when unit u gets its blow: a box on the page and the seconds until then
  function blow(u) {
    const a = acts.get(u); if (!a || a.mode !== 'strike' || a.done || !a.h) return null;
    const run = a.kind === 'cut' || a.kind === 'thrust' || a.kind === 'charge', to = a.to || [a.x, a.y], far = Math.min(1, 190 / (Math.hypot(to[0] - a.x, to[1] - a.y) || 1)) * (run ? MEET : 0);
    const x = Math.max(30, Math.min(innerWidth - 30, a.x + (to[0] - a.x) * far + (run ? a.up * GAP * MEET : 0))), y = a.y + (to[1] - a.y) * far; return { left: x - a.w / 2, top: y - a.h, width: a.w, height: a.h, wait: Math.max(0, a.t0 + BLOW - performance.now() / 1000) };
  }
  const BLOW = .3, REST = .85;      // seconds from the start of a strike to the hit and back to its place
  function fight(ctx, now) {
    for (let i = later.length; i--;) if (now >= later[i][0]) later.splice(i, 1)[0][1]();
    for (const [u, a] of acts) {
      const t = now - a.t0, live = place(a) && a.el, fac = a.id.slice(0, 2), face = LEFT[look.key + '/' + a.id];
      if (a.dies && a.mode === 'strike' && t > BLOW + .22) { a.mode = 'fall'; a.t0 = now; }
      if (a.mode === 'fall') {
        const f = now - a.t0; if (f > .9) { acts.delete(u); continue; }
        if (f >= 0 && !a.dust) { a.dust = true; parts.emit(a.x + (a.dx || 0), a.y + (a.dy || 0) - a.h * .2, 12, { v0: 10, v1: 50, flat: .6, c: look.smoke, add: false, alpha: .4, r0: 5, r1: 11, grow: 16, drag: 2, l0: .5, l1: 1.1 }); }
        const q = Math.max(0, f) / .9, tip = Math.min(1, q * 2.4); figure(ctx, a, 'idle', a.dx || 0, a.dy || 0, { angle: -tip * tip * 1.4, alpha: Math.min(1, (1 - q) * 1.7) }); continue;
      }
      if (a.mode === 'strike') { const k = ease((t - .5) / (REST - .5)); a.x = a.x0 + (a.x - a.x0) * k; a.y = a.y0 + (a.y - a.y0) * k; }      // the row may have closed up meanwhile: back to the new place
      if (a.mode === 'ready' ? t > 20 : t > REST) { show(a); acts.delete(u); continue; }
      if (live) a.el.style.visibility = 'hidden';
      const run = a.kind === 'cut' || a.kind === 'thrust' || a.kind === 'charge', to = a.to || [a.x, a.y + a.up * 160], left = to[0] < a.x - 24 || (a.up > 0 && to[0] < a.x + 24), flip = face ? !left : left && run;      // the upper side looks left at an opponent straight ahead
      if (a.mode === 'ready') { figure(ctx, a, a.kind === 'bow' ? 'idle' : 'raise', 0, a.up * a.h * .1 * ease(t * 5), { flip: run && flip }); continue; }
      const since = t - BLOW, pose = a.kind === 'bow' ? (since < 0 ? 'idle' : since < .3 ? 'loose' : 'idle') : since < 0 ? 'raise' : since < .12 ? 'cut' : since < .3 ? 'end' : 'idle';
      let dx = 0, dy = 0;
      if (run) { const k = (t < .14 ? -.08 * ease(t / .14) : t < BLOW ? -.08 + 1.08 * ease((t - .14) / (BLOW - .14)) : 1 - ease((since - .16) / (REST - BLOW - .16))) * MEET, far = Math.min(1, 190 / (Math.hypot(to[0] - a.x, to[1] - a.y) || 1)); dx = (to[0] - a.x) * k * far + a.up * GAP * k; dy = (to[1] - a.y) * k * far; dx = Math.max(30, Math.min(innerWidth - 30, a.x + dx)) - a.x; }
      else { const kick = since < 0 ? 0 : Math.sin(Math.min(1, since / .18 + .2) * Math.PI); dy = -a.up * a.h * (a.kind === 'gun' ? .09 : .03) * kick; }
      a.dx = dx; a.dy = dy;
      if (!a.done && since >= 0) {
        a.done = true;
        if (run) parts.emit(a.x + dx, a.y + dy - a.h * .5, 6, { v0: 40, v1: 170, g: 200, c: look.hit, r0: 1.5, r1: 4, l0: .2, l1: .5 });
        else { shots.push({ x0: a.x + (a.kind === 'bow' ? (face ? -1 : 1) * a.w * .3 : 0), y0: a.y - a.h * (a.kind === 'bow' ? .62 : .5), x1: to[0], y1: to[1], t0: now, kind: a.kind, fac });
          if (a.kind === 'gun') { parts.emit(a.x, a.y - a.h * .5, 14, { v0: 30, v1: 120, c: look.hit, r0: 3, r1: 9, l0: .1, l1: .35 }); parts.emit(a.x, a.y - a.h * .5, 8, { v0: 8, v1: 40, c: look.smoke, add: false, r0: 6, r1: 12, grow: 18, drag: 2, l0: .5, l1: 1.1 }); } }
      }
      figure(ctx, a, pose, dx, dy, { flip: run ? flip : false });
      if (a.kind === 'cut' || a.kind === 'thrust') { const H = a.h / 1.06; F.trail(ctx, a.x + dx, a.y + dy - H * .06, H, flip, since, look.key === 'future' ? EDGES[fac] : STEEL, a.kind === 'thrust'); }
    }
    for (let i = shots.length; i--;) {
      const q = shots[i], d = Math.hypot(q.x1 - q.x0, q.y1 - q.y0), p = (now - q.t0) / Math.max(.12, d / 1100); if (p >= 1) { shots.splice(i, 1); parts.emit(q.x1, q.y1, 12, { v0: 30, v1: 150, g: 160, c: look.hit, r0: 2, r1: 5, l0: .2, l1: .5 }); continue; }
      const arc = look.key === 'samurai' ? Math.min(40, d * .12) : 0, at = k => [q.x0 + (q.x1 - q.x0) * k, q.y0 + (q.y1 - q.y0) * k - Math.sin(k * Math.PI) * arc], [x, y] = at(p), [bx, by] = at(Math.max(0, p - .08)), an = Math.atan2(y - by, x - bx);
      ctx.save(); ctx.translate(x, y); ctx.rotate(an); ctx.lineCap = 'round';
      if (look.key === 'future') { P.light(ctx, look.tint[q.fac], -14, 0, 30, 6, .95); ctx.strokeStyle = '#fff'; ctx.lineWidth = q.kind === 'gun' ? 3.5 : 2; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(4, 0); ctx.stroke(); }
      else if (q.kind === 'gun') { P.light(ctx, '#ff9a2a', -6, 0, 16, 8, .8); ctx.fillStyle = '#1d1a18'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); }
      else { ctx.strokeStyle = '#3a2814'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(3, 0); ctx.stroke(); ctx.fillStyle = '#eef0f4'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(1, -3); ctx.lineTo(1, 3); ctx.fill(); ctx.fillStyle = '#d8452e'; ctx.fillRect(-25, -2.5, 6, 5); }
      ctx.restore();
    }
    rotors(ctx);
  }
  // helicopters at rest: the rotor keeps turning (at: a fixed moment, for the frozen demo scene)
  function rotors(ctx, at) {
    if (look && look.key === 'future') for (const el of document.querySelectorAll('.card.tok .fg')) { const m = /f\/([SC][ED]-\d\d)\.webp$/.exec(el.src), R = m && ROTOR[look.key + '/' + m[1]]; if (!R || el.style.visibility === 'hidden' || !el.naturalWidth) continue;
      const r = el.getBoundingClientRect(), s = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight), w = el.naturalWidth * s, h = el.naturalHeight * s; rotor(ctx, r.left + r.width / 2 - w / 2, r.bottom - h, w, h, R, undefined, at); }
  }
  const heart = el => { const r = el && el.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; };

  // ---------- effects ----------
  function petal(ps, x, y, v) { if (petals.length < 40) petals.push({ x, y, vx: v, vy: rand(6, 18), a: rand(0, TAU), va: rand(-2, 2), r: rand(2.4, 4.2), c: look.petals[Math.random() * look.petals.length | 0], t: 0 }); }
  const mid = r => [r.left + r.width / 2, r.top + r.height * .6];
  function burst(r, c, n, speed, o) {
    if (!look || !r) return; const [x, y] = mid(r);
    parts.emit(x, y, n, Object.assign({ v0: 30, v1: speed, g: 160, c, r0: 2, r1: 6, l0: .3, l1: .9, jx: r.width * .25, jy: r.height * .2 }, o || {}));
  }
  // life: element of the life badge of the side that is attacked by side s
  function event(e, rect, facOf, idOf, life) {
    if (!look) return;
    const spot = u => { const r = rect(u); return r ? [r.left + r.width / 2, r.top + r.height * .55] : null; };
    if (e.k === 'attack') { attackers = e.ids.slice(); attackers.side = e.s; for (const u of e.ids) begin(u, idOf(u), 'ready', heart(life(e.s))); }
    else if (e.k === 'block') {
      const pair = new Map(); for (const [a, b] of e.pairs) { const [x, y] = attackers.indexOf(a) >= 0 ? [a, b] : [b, a]; pair.set(x, y); begin(y, idOf(y), 'strike', spot(x), .1); }
      const h = heart(life(attackers.side));
      attackers.forEach((u, i) => { const s = spot(u), t = pair.has(u) ? spot(pair.get(u)) : h && s ? [s[0] + (h[0] - s[0]) * .2, h[1]] : h; begin(u, idOf(u), 'strike', t, pair.has(u) ? .1 : (i % 5) * .06); }); attackers = [];
    }
    else if (e.k === 'snipe') begin(e.u, idOf(e.u), 'strike', null);
    else if (e.k === 'die') { const u = acts.get(e.u); if (u && u.mode === 'strike') u.dies = true; else begin(e.u, e.c, 'fall', null, .1); }        // it still lands its blow, then falls where it stands
    else if (e.k === 'turn' || e.k === 'win') { for (const [u, a] of acts) if (a.mode === 'ready') { show(a); acts.delete(u); } }
    const fc = u => look.spark[facOf(u) || 'SE'];
    if (e.k === 'deploy') setTimeout(() => {
      const r = rect(e.u); if (!r) return; const [x] = mid(r);
      parts.emit(x, r.bottom - r.height * .15, 18, { a: -1.57, spread: 1.4, v0: 20, v1: 90, flat: .35, c: look.smoke, add: false, r0: 6, r1: 12, grow: 14, drag: 2, l0: .5, l1: 1.1 });
      burst(r, fc(e.u), 22, 120, { g: -40 });
    }, 30);
    else if (e.k === 'dmg') { const b = blow(e.u); if (b) later.push([performance.now() / 1000 + b.wait, () => burst(b, look.hit, 9, 170, { r0: 1.5, r1: 4 })]); else burst(rect(e.u), look.hit, 20, 190); }
    else if (e.k === 'die' && !SIZE_OK(e.c)) { const r = rect(e.u); burst(r, look.hit, 40, 240); if (r) { const [x, y] = mid(r); parts.emit(x, y, 16, { v0: 10, v1: 60, c: look.smoke, add: false, r0: 10, r1: 22, grow: 26, drag: 1.5, l0: .7, l1: 1.6 }); } }
    else if (e.k === 'attack') for (const u of e.ids) burst(rect(u), fc(u), 10, 100, { g: -60 });
  }
  function hit(r) { burst(r, look ? look.hit : P.FIRE, 28, 220); }
  function draw(ctx, now) {
    const dt = Math.min(.05, (now - lastNow) / 1000 || .016); lastNow = now;
    if (!look) return;
    const w = innerWidth, h = innerHeight;
    look.ambient(parts, dt, w, h);
    if (look.petals) {
      if (Math.random() < dt * 1.6) petal(parts, -10, rand(0, h * .85), rand(22, 50));
      ctx.save();
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i]; p.t += dt; p.x += (p.vx + Math.sin(p.t * 1.7 + p.a) * 10) * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.x > w + 20 || p.y > h + 20) { petals.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.t * 2) * .85; ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * Math.abs(Math.cos(p.a)) * .6 + .5, p.a, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (look.rain) {
      while (drops.length < 46) drops.push({ x: rand(0, w), y: rand(-h, h), v: rand(520, 760), l: rand(8, 16) });
      ctx.save(); ctx.strokeStyle = 'rgba(160,220,255,.16)'; ctx.lineWidth = 1; ctx.beginPath();
      for (const d of drops) { d.y += d.v * dt; d.x -= d.v * dt * .12; if (d.y > h) { d.y = rand(-60, -10); d.x = rand(0, w + 60); } ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * .12, d.y - d.l); }
      ctx.stroke(); ctx.restore();
    }
    fight(ctx, now / 1000);
    parts.draw(ctx, dt);
  }
  root.Scene = { LOOKS, set, on, blow: u => (look ? blow(u) : null), has, art, fig, air, layout, event, hit, draw, rotors };
})(window);
