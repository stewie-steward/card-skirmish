/* Two pages for checking the pictures: ?demo is the asset sheet (every card, figure, icon and effect at the size the
   game draws it), ?demo=scene is one frozen moment of a match. &theme=<id> picks the theme. Both only look: nothing is
   stored, and the rules are used as they are. */
(function (root) {
  'use strict';
  const CSS = `
  body.demo-scene * { animation:none !important; transition:none !important; }
  body.demo-scene #app { pointer-events:none; }
  body.demo-sheet #app, body.demo-sheet #scene, body.demo-sheet #topbar { display:none; }
  #sheet { position:fixed; inset:0; z-index:2; overflow-y:auto; -webkit-overflow-scrolling:touch; touch-action:pan-y; padding:calc(env(safe-area-inset-top) + 10px) calc(env(safe-area-inset-right) + 10px) calc(env(safe-area-inset-bottom) + 30px) calc(env(safe-area-inset-left) + 10px); background:var(--bg) center/cover; }
  #sheet h1 { margin:0 0 8px; font-size:20px; text-transform:uppercase; }
  #sheet h2 { margin:18px 0 6px; font-size:14px; text-transform:uppercase; color:var(--accent); background:rgba(0,0,0,.6); padding:3px 8px; }
  #sheet .bar { display:flex; flex-wrap:wrap; gap:6px; }
  #sheet .bar a { display:flex; align-items:center; text-decoration:none; }
  #sheet .grid { display:flex; flex-wrap:wrap; gap:12px; align-items:flex-end; }
  #sheet .it { display:flex; flex-direction:column; align-items:center; gap:4px; }
  #sheet .it > span { font-size:11px; background:rgba(0,0,0,.7); color:#fff; padding:1px 5px; text-align:center; max-width:150px; }
  #sheet .pair2 { display:flex; gap:8px; align-items:flex-end; }
  #sheet .row { overflow:visible; }
  #sheet .big { max-width:100%; width:360px; height:auto; }
  #sheet .gap { min-width:60px; min-height:60px; outline:2px dashed var(--danger); background:rgba(255,0,0,.25); }
  #sheet .gap::after { content:'missing'; font-size:12px; color:#fff; padding:4px; }
  `;

  // the moment of the demo scene: always the same match, played by the computer on both sides up to this point
  const SEED = 78, TURN = 11;
  function compose(S, seed, turn, step) {
    const g = S.newGame({ seed, difficulty: 'normal', ai: [null, 'normal'], decks: ['SE', 'CD'], start: 0 });
    for (let n = 0; n < 20000 && !g.over; n++) {
      if (S.actor(g) === 0) {
        if (g.phase === 'main' && g.turn >= turn) break;
        if (S.act(g, S.aiAction(g, 0), 0)) S.act(g, g.phase === 'block' ? { t: 'b', pairs: [] } : { t: 'e' }, 0);
      } else S.tick(g);
      if (step) step(g);
    }
    return g;
  }

  function scene(api) {
    const S = api.S;
    document.body.classList.add('demo-scene');
    const g = compose(S, SEED, TURN, x => api.show(x));
    api.show(g);
    api.applyTheme();
    const can = g.p[0].units.filter(u => S.canAttack(g, u));
    if (can.length) api.choose(can[0].u);
    api.clear();
    const fx = document.getElementById('fx');
    function rotors() {
      const dpr = GameUI.dpr();
      fx.width = Math.round(innerWidth * dpr); fx.height = Math.round(innerHeight * dpr);
      const c = fx.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); Scene.rotors(c, 0);
    }
    addEventListener('load', () => Promise.all(Array.from(document.images, i => i.decode().catch(() => {}))).then(rotors));
    addEventListener('resize', () => setTimeout(rotors, 100));
  }

  function sheet(api) {
    const S = api.S, CARDS = S.CARDS, ids = Object.keys(CARDS);
    const g = S.newGame({ seed: 1, ai: [null, null] });
    api.show(g);
    document.body.classList.add('demo-sheet');
    api.applyTheme();
    const look = () => Scene.LOOKS[api.theme()];
    const el = document.createElement('div'); el.id = 'sheet'; document.body.appendChild(el);
    el.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG') { i.parentElement.classList.add('gap'); i.remove(); } }, true);
    const units = f => ids.filter(id => CARDS[id].f === f && CARDS[id].t === 'Unit');
    const fake = {};          // uid -> card id of the units standing on the sheet
    let uid = 1000;
    const unit = (id, extra) => { const u = Object.assign({ u: ++uid, c: id, own: 0, ready: true, sick: false, dmg: 0, ba: 0, bd: 0 }, extra); fake[u.u] = id; return u; };
    const table = (u, cls) => `<div class="row" style="--n:1;min-height:0">${api.cardHTML(u.c, cls || '', `data-u="${u.u}"`, u)}</div>`;
    const item = (html, label) => `<div class="it">${html || '<div class="gap"></div>'}<span>${label}</span></div>`;
    const group = (title, items) => `<h2>${title}</h2><div class="grid">${items.join('')}</div>`;
    const hand = id => api.cardHTML(id, 'hand', `data-c="${id}"`);

    function build() {
      const L = look(), t = api.theme();
      el.style.backgroundImage = L ? `linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.25)),url(${L.dir}board.webp)` : t === 'painted' ? 'url(assets/painted/table.webp)' : 'radial-gradient(120% 80% at 50% 0%,#0c3a44,#06222a 55%,#020c10)';
      let h = '<h1>Asset sheet</h1><div class="bar">' + Object.keys(api.STYLES).map(k => `<button class="btn ${k === t ? 'go' : ''}" data-theme="${k}">${api.STYLES[k]}</button>`).join('') +
        `<a class="btn" href="index.html?demo=scene&theme=${t}">Demo scene</a><a class="btn" href="index.html">Back to game</a></div>`;
      for (const f of ['SE', 'CD']) {
        h += group(S.FACTIONS[f] + ': units (card in hand, on the table; tap the unit on the table to see it fight)', units(f).map(id =>
          item(`<div class="pair2">${hand(id)}${table(unit(id))}</div>`, id + ' ' + CARDS[id].n)));
        h += group(S.FACTIONS[f] + ': lands and actions', ids.filter(id => CARDS[id].f === f && CARDS[id].t !== 'Unit').map(id => item(hand(id), id + ' ' + CARDS[id].n)));
        const land = ids.find(id => CARDS[id].f === f && CARDS[id].t === 'Land'), ld = ex => `<span class="ld f-${f} ${ex}"><span class="li">${api.pic(land)}</span><span class="ls">${Art.symbol(f, 15)}</span></span>`;
        h += group(S.FACTIONS[f] + ': icons', [item(Art.symbol(f, 40), 'faction'), ...[1, 2, 3, 4, 5].map(n => item(Art.badge(f, n, 24), 'cost ' + n)), item(ld(''), 'land'), item(ld('ex'), 'land used')]);
      }
      const some = units('SE')[1], states = [['', 'plain'], ['can', 'can attack'], ['sel', 'chosen'], ['atk', 'attacking'], ['tg', 'target'], ['cur', 'attacker to block'], ['ex', 'used'], ['sick', 'just arrived']];
      h += group('Unit states', states.map(([c, n]) => item(table(unit(some), c), n)).concat([item(table(unit(some, { dmg: 1 })), 'damaged'), item(table(unit(some, { ba: 1, bd: 1 })), 'strengthened')]));
      h += group('Signs', [item('<span class="card" style="width:auto;height:auto;background:none;box-shadow:none"><span class="kw" style="position:static"><i class="air">Air</i> <i class="aa">Anti-air</i> <i class="chg">Charge</i> <i class="snp">Snipe</i> <i class="dep">Deploy</i></span></span>', 'keywords'),
        item('<span class="life">&#9829; 20</span>', 'life'), item('<button class="actBtn" style="width:70px">Snipe</button>', 'snipe button')]);
      h += group('Effects', ['deploy', 'damage', 'destroyed', 'attack', 'player hit'].map(n => item(`<button class="btn" data-fx="${n}">${n}</button>`, 'play')).concat(units('SE').slice(0, 1).concat(units('CD').slice(0, 1)).map(id => item(table(unit(id)).replace('class="row"', 'class="row fxrow"'), 'target'))));
      if (L) {
        const strips = (root.FRAMES && root.FRAMES[L.key]) || {};
        h += group('Pose animations', ids.filter(id => CARDS[id].t === 'Unit').map(id => strips[id]
          ? item(`<canvas data-pose="${id}" width="300" height="260" style="width:150px;height:130px"></canvas>`, id + ' ' + Object.keys(strips[id].f).join(', '))
          : item(`<img src="${L.dir}f/${id}.webp" alt="" style="height:90px">`, id + ' one picture, moves as a whole')));
        h += group('Ground', [item(`<img class="big" src="${L.dir}board.webp" alt="">`, 'battlefield')]);
      } else if (t === 'painted') h += group('Ground', [item('<img class="big" src="assets/painted/table.webp" alt="">', 'war table')]);
      el.innerHTML = h;
      if (L) { Figures.load('assets/', L.key); }
    }

    const rect = u => { const e = el.querySelector(`[data-u="${u}"]`); return e && e.getBoundingClientRect(); };
    el.addEventListener('click', ev => {
      const th = ev.target.closest('[data-theme]');
      if (th) { api.setTheme(th.dataset.theme); history.replaceState(null, '', '?demo&theme=' + th.dataset.theme); build(); return; }
      const fx = ev.target.closest('[data-fx]');
      if (fx) {
        const targets = Array.from(el.querySelectorAll('.fxrow [data-u]'), e => +e.dataset.u), kind = fx.dataset.fx;
        for (const u of targets) {
          const e = kind === 'deploy' ? { k: 'deploy', u } : kind === 'damage' ? { k: 'dmg', u } : kind === 'destroyed' ? { k: 'die', u, c: '-00' } : { k: 'attack', ids: [u], s: 0 };
          if (kind === 'player hit') { const r = rect(u); Painted.hit(r); Scene.hit(r); continue; }
          Painted.event(e, rect);
          Scene.event(e, rect, x => CARDS[fake[x]].f, x => fake[x], () => fx);
        }
        setTimeout(() => { for (const i of el.querySelectorAll('.fg')) i.style.visibility = ''; }, 1500);     // the game redraws the table here, the sheet only shows the figure again
        return;
      }
      const u = ev.target.closest('[data-u]');
      if (u) { const id = +u.dataset.u; Scene.event({ k: 'snipe', u: id }, rect, x => CARDS[fake[x]].f, x => fake[x], () => u); return; }
      const c = ev.target.closest('[data-c]');
      if (c) api.preview(c.dataset.c);
    });

    function frame(now) {
      api.drawFx(now);
      const L = look();
      if (L) for (const cv of el.querySelectorAll('[data-pose]')) {
        const id = cv.dataset.pose, m = Figures.meta(L.key, id);
        if (!m || !Figures.has(L.key, id)) continue;
        const poses = Object.keys(m.f), c = cv.getContext('2d');
        c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 150, 130);
        Figures.draw(c, L.key, id, poses[Math.floor(now / 500) % poses.length], 75, 122, 90, 2, {});
      }
      GameUI.raf(frame);
    }
    build();
    GameUI.raf(frame);
  }

  root.Demo = {
    run(kind, api) {
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      (kind === 'scene' ? scene : sheet)(api);
    },
    compose
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Demo;
})(typeof window !== 'undefined' ? window : globalThis);
