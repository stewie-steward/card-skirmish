/* scene.js: the "Samurai" and "Future samurai" looks. A painted battlefield fitted to the page zones, units standing
   on it as figures, card paintings, light and weather. Render-only: never touches the game state. */
(function (root) {
  'use strict';
  const P = root.Paint, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
  const UNITS = ['01', '02', '03', '04', '05', '06'], CARDS = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  const AIR = { 'SE-03': 1, 'SE-06': 1, 'CD-03': 1 };
  // one scale on the field: foot soldiers smaller than riders, carts and the colossus (height in % of the unit's box)
  const SIZE = { 'SE-01': 80, 'SE-02': 84, 'SE-04': 98, 'SE-05': 90, 'CD-01': 82, 'CD-02': 86, 'CD-04': 94, 'CD-05': 92, 'CD-06': 100 };
  // Board picture: bands top to bottom (source px), matched to the real zones. Same numbers as art/layout.py.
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

  let look = null, board = null, boardKey = '', cv = null, atmo = null, lastNow = 0;
  const parts = P.Particles(420), petals = [], drops = [];
  const imgs = {};
  function img(src) { if (!imgs[src]) { const im = new Image(); im.onload = () => { im.ok = true; if (src === boardSrc()) { boardKey = ''; layout(lastSides); } }; im.src = src; imgs[src] = im; } return imgs[src]; }
  const boardSrc = () => look ? look.dir + 'board.webp' : '';
  const ART0 = { SE: '#9d1f27', CD: '#a8740c' };

  function set(key) {
    const L = LOOKS[key] || null;
    if (look) document.body.classList.remove('scene', look.cls);
    look = L; boardKey = ''; parts.clear(); petals.length = 0;
    if (root.Art) Object.assign(root.Art.COL, L ? L.col : ART0);
    if (!cv) { cv = document.getElementById('scene'); atmo = document.getElementById('atmo'); }
    if (!L) { if (cv) cv.style.display = 'none'; if (atmo) atmo.className = ''; return; }
    document.body.classList.add('scene', L.cls);
    cv.style.display = 'block'; atmo.className = L.cls;
    img(boardSrc());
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

  // ---------- effects ----------
  function petal(ps, x, y, v) { if (petals.length < 40) petals.push({ x, y, vx: v, vy: rand(6, 18), a: rand(0, TAU), va: rand(-2, 2), r: rand(2.4, 4.2), c: look.petals[Math.random() * look.petals.length | 0], t: 0 }); }
  const mid = r => [r.left + r.width / 2, r.top + r.height * .6];
  function burst(r, c, n, speed, o) {
    if (!look || !r) return; const [x, y] = mid(r);
    parts.emit(x, y, n, Object.assign({ v0: 30, v1: speed, g: 160, c, r0: 2, r1: 6, l0: .3, l1: .9, jx: r.width * .25, jy: r.height * .2 }, o || {}));
  }
  function event(e, rect, facOf) {
    if (!look) return;
    const fc = u => look.spark[facOf(u) || 'SE'];
    if (e.k === 'deploy') setTimeout(() => {
      const r = rect(e.u); if (!r) return; const [x] = mid(r);
      parts.emit(x, r.bottom - r.height * .15, 18, { a: -1.57, spread: 1.4, v0: 20, v1: 90, flat: .35, c: look.smoke, add: false, r0: 6, r1: 12, grow: 14, drag: 2, l0: .5, l1: 1.1 });
      burst(r, fc(e.u), 22, 120, { g: -40 });
    }, 30);
    else if (e.k === 'dmg') burst(rect(e.u), look.hit, 20, 190);
    else if (e.k === 'die') { const r = rect(e.u); burst(r, look.hit, 40, 240); if (r) { const [x, y] = mid(r); parts.emit(x, y, 16, { v0: 10, v1: 60, c: look.smoke, add: false, r0: 10, r1: 22, grow: 26, drag: 1.5, l0: .7, l1: 1.6 }); } }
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
    parts.draw(ctx, dt);
  }
  root.Scene = { LOOKS, set, on, has, art, fig, air, layout, event, hit, draw };
})(window);
