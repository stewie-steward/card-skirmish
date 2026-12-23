/* "Painted" art style: paintings on the cards, a war table behind them and effects. Render-only. */
(function (root) {
  const P = root.Paint;
  const parts = P.Particles(400);
  let last = 0, active = false;
  const ids = [];
  for (const f of ['SE', 'CD']) for (let i = 0; i < 11; i++) ids.push(f + '-' + String(i).padStart(2, '0'));
  const has = id => active && ids.indexOf(id) >= 0;
  const art = id => `<img src="assets/painted/${id}.webp" alt="" draggable="false">`;
  function set(on) { active = on; document.body.classList.toggle('painted', on); if (!on) parts.clear(); }

  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  function burst(r, colors, n, speed) {
    if (!active || !r) return; const [x, y] = mid(r);
    parts.emit(x, y, n, { v0: 30, v1: speed, g: 180, c: colors, r0: 2.5, r1: 8, l0: .3, l1: .9, jx: r.width * .25, jy: r.height * .2 });
  }
  function event(e, rect) {
    if (!active) return;
    if (e.k === 'deploy') setTimeout(() => { const r = rect(e.u); burst(r, ['#fff3b0', '#ffd35a', '#7fd8ff'], 30, 150); }, 30);
    else if (e.k === 'dmg') burst(rect(e.u), P.FIRE, 22, 190);
    else if (e.k === 'die') { const r = rect(e.u); burst(r, P.FIRE, 46, 260); if (r) { const [x, y] = mid(r); parts.emit(x, y, 16, { v0: 10, v1: 60, c: P.SMOKE, add: false, r0: 10, r1: 24, grow: 26, drag: 1.5, l0: .7, l1: 1.6 }); } }
    else if (e.k === 'attack') for (const u of e.ids) burst(rect(u), ['#ff8a5a', '#ffd35a'], 12, 110);
  }
  function hit(r) { burst(r, ['#ff5a3c', '#ffb13a', '#ffffff'], 30, 220); }
  function draw(ctx, now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (!active) return;
    // embers drifting up from the table
    if (Math.random() < dt * 5) parts.emit(Math.random() * innerWidth, innerHeight * (.35 + Math.random() * .6), 1, { a: -1.57, spread: .5, v0: 6, v1: 22, c: ['#ffb13a', '#5fd8ff'], r0: 1, r1: 2.6, l0: 1.5, l1: 3.5, alpha: .5 });
    parts.draw(ctx, dt);
  }
  root.Painted = { set, has, art, event, hit, draw };
})(window);
