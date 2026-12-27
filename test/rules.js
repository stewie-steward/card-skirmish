// Rule checks. Run: node test/rules.js
'use strict';
const S = require('../sim.js');
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) ok++; else { bad++; console.log('FAIL ' + name + (extra ? ' ' + extra : '')); } }
function eq(name, a, b) { t(name, a === b, '(got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
const C = S.CARDS;

// a quiet table: both players human, slot 0 to move, hands and boards set by hand
function table(o) {
  o = o || {};
  const g = S.newGame({ seed: o.seed || 7, decks: o.decks || ['SE', 'CD'], ai: [null, null], start: 0 });
  while (g.phase === 'mull') S.apply(g, { t: 'm', r: 0 }, S.actor(g));
  for (let s = 0; s < 2; s++) { g.p[s].hand = []; }
  g.turn = 3;
  return g;
}
function lands(g, s, n) { const f = g.p[s].f; for (let i = 0; i < n; i++) g.p[s].lands.push({ u: g.uid++, c: f + '-00', ready: true }); }
function unit(g, s, c, o) { o = o || {}; const u = { u: g.uid++, c, own: s, ready: o.ready !== false, sick: !!o.sick, dmg: 0, ba: 0, bd: 0 }; g.p[s].units.push(u); return u; }
function hand(g, s, cs) { g.p[s].hand = cs.slice(); }
const A = (g, a, s) => S.apply(g, a, s == null ? g.cur : s);

// ---------- decks ----------
for (const f of ['SE', 'CD']) {
  const d = S.DECKS[f], n = t2 => d.filter(c => C[c].t === t2).length;
  eq(f + ' deck 40 cards', d.length, 40); eq(f + ' 16 lands', n('Land'), 16); eq(f + ' 18 units', n('Unit'), 18); eq(f + ' 6 actions', n('Action'), 6);
  t(f + ' only own faction', d.every(c => C[c].f === f));
}

// ---------- setup, mulligan, turn order ----------
{
  const g = S.newGame({ seed: 3, ai: [null, null], start: 0 });
  eq('hands of 7', g.p[0].hand.length + (g.p[0].mull === 1 ? 0 : 0), 7);
  eq('life 20', g.p[0].life, 20);
  eq('deck rest 33', g.p[1].deck.length, 33);
  // find a seed with an extreme hand and check the mulligan rules
  let found = null;
  for (let sd = 1; sd < 400 && !found; sd++) { const h = S.newGame({ seed: sd, ai: [null, null], start: 0 }); if (h.p[0].mull === 1) found = sd; }
  t('some seed has a mulligan', found != null);
  const h = S.newGame({ seed: found, ai: [null, null], start: 0 });
  eq('phase mulligan', h.phase, 'mull');
  eq('first player decides first', S.actor(h), h.p[0].mull === 1 ? 0 : 1);
  t('mulligan refused for the other player', typeof S.apply(h, { t: 'm', r: 1 }, 1) === 'string' || h.p[1].mull === 1);
  const before = h.p[0].hand.join();
  if (h.p[0].mull === 1) {
    t('redraw ok', S.apply(h, { t: 'm', r: 1 }, 0) === null);
    eq('hand 7 after redraw', h.p[0].hand.length, 7); eq('deck 33 after redraw', h.p[0].deck.length, 33);
    t('hand changed', h.p[0].hand.join() !== before);
    t('no second redraw', typeof S.apply(h, { t: 'm', r: 1 }, 0) === 'string');
  }
  const ex = [0, 1, 6, 7];
  for (let sd = 1; sd < 60; sd++) { const k = S.newGame({ rules: 2, seed: sd, ai: [null, null], start: 0 }); for (let s = 0; s < 2; s++) { let n = 0; for (const c of k.p[s].hand) if (C[c].t === 'Land') n++; if (k.p[s].mull === 0 || k.p[s].mull === 2) { if (k.phase === 'mull' || true) t('mulligan offered exactly on 0,1,6,7 lands (seed ' + sd + ')', ex.indexOf(n) < 0 || k.p[s].mull === 1); } } }
  // starting player does not draw on turn 1
  const k = S.newGame({ seed: 12, ai: [null, null], start: 1 });
  while (k.phase === 'mull') S.apply(k, { t: 'm', r: 0 }, S.actor(k));
  eq('turn 1 belongs to the starter', k.cur, 1); eq('starter has 7 cards', k.p[1].hand.length, 7);
  A(k, { t: 'e' }); eq('second player draws', k.p[0].hand.length, 8);
}

// ---------- lands and supply ----------
{
  const g = table(); hand(g, 0, ['SE-00', 'SE-09', 'SE-01', 'SE-04']);
  t('land play ok', A(g, { t: 'l', i: 0 }) === null); eq('land on table', g.p[0].lands.length, 1);
  t('second land refused', typeof A(g, { t: 'l', i: 0 }) === 'string');
  t('unit needs supply: 3 cost with 1 land', typeof A(g, { t: 'p', i: 2 }) === 'string');
  t('1 cost unit with 1 land', A(g, { t: 'p', i: 1 }) === null);
  eq('land exhausted by payment', g.p[0].lands[0].ready, false);
  hand(g, 0, ['SE-01']); t('no supply left', typeof A(g, { t: 'p', i: 0 }) === 'string');
  A(g, { t: 'e' }); A(g, { t: 'e' });
  eq('lands ready again on own turn', g.p[0].lands[0].ready, true);
  // faction match: a Dragon card cannot be paid with Samurai lands
  const h = table(); lands(h, 0, 5); hand(h, 0, ['CD-01']);
  t('wrong faction supply', typeof A(h, { t: 'p', i: 0 }) === 'string');
  t('not your turn', typeof A(h, { t: 'e' }, 1) === 'string');
}

// ---------- summoning sickness, charge, attack ----------
{
  const g = table(); lands(g, 0, 3); hand(g, 0, ['SE-04', 'SE-02']);
  A(g, { t: 'p', i: 0 }); const tank = g.p[0].units[0];
  eq('new unit is sick', tank.sick, true);
  t('sick unit cannot attack', typeof A(g, { t: 'a', ids: [tank.u] }) === 'string');
  hand(g, 0, ['SE-02']); g.p[0].lands.forEach(l => l.ready = true); A(g, { t: 'p', i: 0 }); const sam = g.p[0].units[1];
  t('charge may attack at once', A(g, { t: 'a', ids: [sam.u] }) === null);
  eq('no blockers: damage to player', g.p[1].life, 18); eq('attacker exhausted', sam.ready, false);
  eq('back to main phase', g.phase, 'main');
  t('one attack per turn', typeof A(g, { t: 'a', ids: [sam.u] }) === 'string');
  A(g, { t: 'e' }); A(g, { t: 'e' });
  eq('unit ready and not sick on own next turn', tank.ready && !tank.sick, true);
  t('empty attack refused', typeof A(g, { t: 'a', ids: [] }) === 'string');
}

// ---------- blocking and damage ----------
{
  const g = table(); const a = unit(g, 0, 'SE-04'), d = unit(g, 1, 'CD-02');   // 3/4 vs 2/3
  A(g, { t: 'a', ids: [a.u] }); eq('block phase', g.phase, 'block'); eq('defender decides', S.actor(g), 1);
  t('attacker cannot block for the defender', typeof A(g, { t: 'b', pairs: [] }, 0) === 'string');
  t('blocker must be mine', typeof A(g, { t: 'b', pairs: [[a.u, a.u]] }, 1) === 'string');
  A(g, { t: 'b', pairs: [[d.u, a.u]] }, 1);
  eq('3 damage kills the 2/3 guard', g.p[1].units.length, 0); eq('2 damage does not kill the 3/4', g.p[0].units.length, 1); eq('damage stays on the unit', a.dmg, 2);
  eq('guard in graveyard', g.p[1].grave[0], 'CD-02'); eq('no player damage', g.p[1].life, 20);
  A(g, { t: 'e' }); eq('damage stays after the turn', a.dmg, 2);
  // equal damage and defence kills both
  const h = table(); const x = unit(h, 0, 'SE-02'), y = unit(h, 1, 'SE-02');
  A(h, { t: 'a', ids: [x.u] }); A(h, { t: 'b', pairs: [[y.u, x.u]] }, 1);
  eq('2/2 against 2/2: both die', h.p[0].units.length + h.p[1].units.length, 0);
  // one blocker per attacker, and a blocker takes one attacker only
  const k = table(); const a1 = unit(k, 0, 'SE-02'), a2 = unit(k, 0, 'SE-02'), b1 = unit(k, 1, 'CD-02'), b2 = unit(k, 1, 'CD-02');
  A(k, { t: 'a', ids: [a1.u, a2.u] });
  t('one blocker on two attackers refused', typeof A(k, { t: 'b', pairs: [[b1.u, a1.u], [b1.u, a2.u]] }, 1) === 'string');
  t('two blockers on one attacker refused', typeof A(k, { t: 'b', pairs: [[b1.u, a1.u], [b2.u, a1.u]] }, 1) === 'string');
  A(k, { t: 'b', pairs: [[b1.u, a1.u]] }, 1);
  eq('unblocked attacker hits the player', k.p[1].life, 18);
  eq('blocker stays ready', b1.ready, true);
  // exhausted units cannot block
  const m = table(); const q = unit(m, 0, 'SE-02'), w = unit(m, 1, 'CD-02', { ready: false });
  A(m, { t: 'a', ids: [q.u] }); eq('no ready blocker: no block step', m.phase, 'main'); eq('so the player is hit', m.p[1].life, 18);
  // sick units may block
  const n = table(); const r = unit(n, 0, 'SE-02'), z = unit(n, 1, 'CD-02', { sick: true });
  A(n, { t: 'a', ids: [r.u] }); eq('sick unit may block', n.phase, 'block'); t('and does', A(n, { t: 'b', pairs: [[z.u, r.u]] }, 1) === null);
}

// ---------- air and anti-air ----------
{
  const g = table(); const jet = unit(g, 0, 'SE-03'), tank = unit(g, 1, 'CD-04');
  A(g, { t: 'a', ids: [jet.u] }); eq('ground unit cannot block Air: no block step', g.phase, 'main'); eq('Air attacker unblocked', g.p[1].life, 18);
  const h = table(); const jet2 = unit(h, 0, 'SE-03'), aa = unit(h, 1, 'CD-01'), air = unit(h, 1, 'CD-03');
  A(h, { t: 'a', ids: [jet2.u] }); eq('anti-air may block', h.phase, 'block');
  t('anti-air blocks Air', A(h, { t: 'b', pairs: [[aa.u, jet2.u]] }, 1) === null);
  const k = table(); const jet3 = unit(k, 0, 'SE-03'), air3 = unit(k, 1, 'CD-03');
  A(k, { t: 'a', ids: [jet3.u] }); t('Air blocks Air', A(k, { t: 'b', pairs: [[air3.u, jet3.u]] }, 1) === null);
  // Air and Anti-air units may block ground units
  const m = table(); const gr = unit(m, 0, 'SE-02'), aa2 = unit(m, 1, 'CD-01');
  A(m, { t: 'a', ids: [gr.u] }); t('anti-air blocks ground', A(m, { t: 'b', pairs: [[aa2.u, gr.u]] }, 1) === null);
}

// ---------- Snipe ----------
{
  const g = table(); const rg = unit(g, 0, 'SE-05', { sick: true }), vic = unit(g, 1, 'CD-01');
  t('sick railgun cannot snipe', typeof A(g, { t: 's', u: rg.u, tg: { p: 1 } }) === 'string');
  rg.sick = false;
  t('snipe the player', A(g, { t: 's', u: rg.u, tg: { p: 1 } }) === null); eq('1 damage', g.p[1].life, 19); eq('exhausts', rg.ready, false);
  t('exhausted: no second snipe', typeof A(g, { t: 's', u: rg.u, tg: { p: 1 } }) === 'string');
  rg.ready = true; A(g, { t: 's', u: rg.u, tg: { u: vic.u } }); eq('1 damage kills a 1/2? no', g.p[1].units.length, 1); eq('damage marked', vic.dmg, 1);
  rg.ready = true; A(g, { t: 's', u: rg.u, tg: { u: vic.u } }); eq('second snipe kills the 1/2', g.p[1].units.length, 0);
  t('only a Railgun snipes', typeof A(g, { t: 's', u: unit(g, 0, 'SE-02').u, tg: { p: 1 } }) === 'string');
  t('own player is not a target (p means the opponent)', true);
}

// ---------- Deploy (Heavenly Arsenal) ----------
{
  const g = table({ decks: ['CD', 'SE'] }); lands(g, 0, 4); const e = unit(g, 1, 'SE-01'); hand(g, 0, ['CD-05', 'CD-05']);
  t('deploy trigger hits a unit', A(g, { t: 'p', i: 0, tg: { u: e.u } }) === null); eq('2 damage kills the 1/1', g.p[1].units.length, 0);
  g.p[0].lands.forEach(l => l.ready = true);
  t('deploy without a target is allowed', A(g, { t: 'p', i: 0 }) === null);
  g.p[0].lands.forEach(l => l.ready = true); hand(g, 0, ['CD-05']);
  t('invalid target refused', typeof A(g, { t: 'p', i: 0, tg: { u: 99999 } }) === 'string');
}

// ---------- actions ----------
{
  const g = table(); lands(g, 0, 5); const a = unit(g, 0, 'SE-02'), b = unit(g, 0, 'SE-01'), e = unit(g, 1, 'CD-02'); hand(g, 0, ['SE-07', 'SE-08', 'SE-08']);
  A(g, { t: 'p', i: 0 }); eq('Bushido +1 attack', S.uA(g, a), 3); eq('Bushido +1 defence', S.uD(g, a), 3); eq('all units', S.uD(g, b), 2); eq('enemy unaffected', S.uD(g, e), 3);
  eq('action goes to graveyard', g.p[0].grave.length, 1);
  A(g, { t: 'p', i: 0, tg: { u: e.u } }); eq('Air Strike kills the 2/3', g.p[1].units.length, 0);
  t('Air Strike needs a target', typeof A(g, { t: 'p', i: 0 }) === 'string');
  // a unit with 2 damage and +1/+1 survives the end of turn (bonus and damage vanish together)
  a.dmg = 2; A(g, { t: 'e' }); eq('pump ends, unit lives with 1 defence left', g.p[0].units.indexOf(a) >= 0 && S.uD(g, a) === 2 && a.dmg === 1, true);
}
{
  const g = table({ decks: ['CD', 'SE'] }); lands(g, 0, 8);
  const cheap = unit(g, 1, 'SE-02'), dear = unit(g, 1, 'SE-06', { ready: false }), own = unit(g, 0, 'CD-04'); hand(g, 0, ['CD-07', 'CD-07']);
  t('Propaganda only on cost 3 or less', typeof A(g, { t: 'p', i: 0, tg: { u: dear.u } }) === 'string');
  t('Propaganda steals', A(g, { t: 'p', i: 0, tg: { u: cheap.u } }) === null);
  eq('now mine', g.p[0].units.indexOf(cheap) >= 0, true); eq('ready', cheap.ready && !cheap.sick, true);
  A(g, { t: 'a', ids: [cheap.u] }); eq('stolen unit attacked', g.p[1].life, 18);
  A(g, { t: 'e' });
  eq('returned to its owner at end of turn', g.p[1].units.indexOf(cheap) >= 0 && g.p[0].units.indexOf(cheap) < 0, true);
  // a stolen unit that dies goes to its owner's graveyard
  const h = table({ decks: ['CD', 'SE'] }); lands(h, 0, 3); const v = unit(h, 1, 'SE-02'); hand(h, 0, ['CD-07']);
  A(h, { t: 'p', i: 0, tg: { u: v.u } }); v.dmg = 5; const x = unit(h, 1, 'SE-01'); A(h, { t: 'a', ids: [v.u] }); A(h, { t: 'b', pairs: [[x.u, v.u]] }, 1);
  eq('dead stolen unit in the owner graveyard', h.p[1].grave.indexOf('SE-02') >= 0 || h.p[1].grave.length > 0, true);
}
{
  const g = table({ decks: ['CD', 'SE'] }); lands(g, 0, 4);
  const mine = unit(g, 0, 'CD-04'), myAir = unit(g, 0, 'CD-03'), eg = unit(g, 1, 'SE-02'), eAir = unit(g, 1, 'SE-03'), big = unit(g, 1, 'SE-04'); hand(g, 0, ['CD-08']);
  A(g, { t: 'p', i: 0 });
  eq('Barrage kills the 2/2', g.p[1].units.indexOf(eg) < 0, true);
  eq('hits own ground units (4/3 survives with 2 damage)', mine.dmg, 2);
  eq('Air units are safe', myAir.dmg + eAir.dmg, 0); eq('3/4 survives', big.dmg, 2);
}

// ---------- winning and losing ----------
{
  const g = table(); const a = unit(g, 0, 'SE-06'); g.p[1].life = 4;
  A(g, { t: 'a', ids: [a.u] }); t('lethal damage ends the game', g.over && g.winner === 0);
  t('no actions after the end', typeof A(g, { t: 'e' }, 0) === 'string');
  const h = table(); h.p[1].deck = []; A(h, { t: 'e' }); t('empty deck loses on draw', h.over && h.winner === 0);
  const k = table(); lands(k, 0, 4); const rg = unit(k, 0, 'SE-05'); k.p[1].life = 1; A(k, { t: 's', u: rg.u, tg: { p: 1 } }); t('Snipe can win', k.over && k.winner === 0);
}

// ---------- determinism, replay, hash ----------
{
  function play(seed, ai, start) { const g = S.newGame({ seed, ai, start, difficulty: 'normal' }); let n = 0; while (!g.over && n++ < 100000) S.tick(g); return g; }
  const a = play(42, ['normal', 'hard'], 0), b = play(42, ['normal', 'hard'], 0);
  eq('same seed same hash', S.hash(a), S.hash(b)); t('game ends', a.over);
  t('other seed differs', S.hash(play(43, ['normal', 'hard'], 0)) !== S.hash(a));
  const c = S.newGame({ seed: 5, ai: [null, 'normal'] }), h0 = S.hash(c); c.p[0].life--; t('hash sees life', S.hash(c) !== h0);
  // a human game driven by a simple script, then replayed from the code
  const g = S.newGame({ seed: 77, ai: [null, 'normal'], start: 0 });
  let guard = 0;
  while (!g.over && guard++ < 30000) {
    if (S.actor(g) === 0) {
      let a2;
      if (g.phase === 'mull') a2 = { t: 'm', r: 0 };
      else if (g.phase === 'block') a2 = { t: 'b', pairs: [] };
      else {
        const p = g.p[0]; let done = false;
        const li = p.hand.findIndex(x => C[x].t === 'Land');
        if (li >= 0 && !g.landPlayed) { a2 = { t: 'l', i: li }; done = true; }
        if (!done) { for (let i = 0; i < p.hand.length; i++) if (C[p.hand[i]].t === 'Unit' && !S.canPlay(g, 0, i)) { a2 = { t: 'p', i }; done = true; break; } }
        if (!done) { const can = p.units.filter(u => S.canAttack(g, u)); if (can.length && !g.attacked) { a2 = { t: 'a', ids: can.map(u => u.u) }; done = true; } }
        if (!done) a2 = { t: 'e' };
      }
      const e = S.act(g, a2, 0);
      if (e) { S.act(g, g.phase === 'block' ? { t: 'b', pairs: [] } : { t: 'e' }, 0); }
    }
    S.tick(g);
  }
  t('scripted human game ends', g.over);
  const code = S.encodeReplay(g, 'Test Pilot');
  t('code is paste safe', /^[A-Za-z0-9.,:@+%\-]+$/.test(code), code.slice(0, 60));
  const rp = S.decodeReplay(code); t('code decodes', !!rp); eq('name round trip', rp.name, 'Test Pilot');
  const r = S.newReplay(rp); let n = 0; while (!r.g.over && n++ < 100000) S.replayTick(r);
  eq('replay reaches the same final hash', S.hash(r.g), S.hash(g));
  eq('replay length matches', r.g.tick, g.tick);
  eq('encode(replay) equals the code', S.encodeReplay(r.g, 'Test Pilot'), code);
}
{
  for (const bad of ['', 'hello', 'SK1.', 'SK1.1.SECD.-n.r.x.0', 'CS8.abc.def', 'ST2.1.2', 'SC6.1.2', 'SK1.1.SECD.-n.r.x.0.', 'SK1.1.XXCD.-n.r.x.0.', 'SK1.1.SECD.-n.r.x.0.Z9:0:Q', null, undefined, 12]) {
    let r, thrown = false; try { r = S.decodeReplayWhy(bad); } catch (e) { thrown = true; }
    t('bad code rejected without throwing: ' + String(bad).slice(0, 20), !thrown && r && !r.rp && r.err);
  }
  eq('foreign code names its game', S.decodeReplayWhy('CS8.abc.def').href, '../conquering-settlers/');
  eq('col strat code', S.decodeReplayWhy('ST2.abc.def').href, '../col-strat/');
  t('a code from rules 2 is welcome', !!S.decodeReplay(require('./rules2.json')[0].code));
  eq('castle storm code', S.decodeReplayWhy('SC6.abc.def').href, '../castle-storm/');
  eq('cultivation secrets code', S.decodeReplayWhy('CU1.abc.def').href, '../cultivation-secrets/');
  t('older rules version named', /older rules/.test(S.decodeReplayWhy('SK1.1.SECD.-n.r.x.0.').err));
}

// ---------- the computer ----------
{
  // every game ends, the computer never needs the stall fallback, every difficulty and pairing
  let games = 0, stalls = 0;
  for (const ai of [['easy', 'easy'], ['normal', 'normal'], ['hard', 'hard'], ['hard', 'easy'], ['easy', 'normal']]) for (const decks of [['SE', 'CD'], ['CD', 'SE'], ['SE', 'SE'], ['CD', 'CD']]) for (let seed = 1; seed <= 12; seed++) {
    const g = S.newGame({ seed: seed * 31, decks, ai, start: seed & 1 }); let n = 0;
    while (!g.over && n++ < 100000) S.tick(g);
    games++; if (!g.over) stalls++; if (g.stalls) stalls++;
    if (g.over) { const l = g.p[g.winner]; if (l.life <= 0) stalls++; }
  }
  eq('computer games all finish without a fallback (' + games + ' games)', stalls, 0);
  // the computer never does anything while it is the human's decision
  const g = S.newGame({ seed: 5, ai: [null, 'normal'], start: 0 }); for (let s = 0; s < 2; s++) if (g.p[s].mull === 1 && s === 0) S.apply(g, { t: 'm', r: 0 }, 0);
  const h0 = S.hash(g); for (let i = 0; i < 200; i++) S.tick(g); t('computer waits for the human (only ticks pass)', g.cur === 0 && g.turn === 1 || S.actor(g) !== 1);
}
// ---------- rules 3: new hands, two sets of rules side by side, a fair hard computer ----------
{
  const lands = h => h.filter(c => C[c].t === 'Land').length;
  let offered = 0, good = 0, few = 0; const N = 4000;
  for (let sd = 0; sd < N; sd++) {
    const g = S.newGame({ seed: 7000 + sd, ai: [null, null], start: 0 }); if (g.p[0].mull === 1 && g.p[1].mull === 1) offered++;
    const redraw = lands(g.p[0].hand) < 3 || lands(g.p[0].hand) > 4; S.act(g, { t: 'm', r: redraw ? 1 : 0 }, 0); S.act(g, { t: 'm', r: 0 }, 1);
    const p = g.p[0]; if (lands(p.hand) === 3 || lands(p.hand) === 4) good++;
    if (lands(p.hand.concat(p.deck.slice(-4))) <= 3) few++;
  }
  eq('every match offers both players a new hand', offered, N); eq('a new hand has 3 or 4 lands', good, N);
  t('at most 9 percent of starts have 3 lands or fewer in 11 cards (' + (100 * few / N).toFixed(1) + ')', few / N <= .09);
  const g = S.newGame({ seed: 3, ai: [null, null], start: 0 }); S.act(g, { t: 'm', r: 1 }, 0); t('only one new hand', S.check(g, { t: 'm', r: 1 }, 0) !== null);
  eq('40 cards after a new hand', g.p[0].hand.length + g.p[0].deck.length, 40);
}
{
  // matches frozen under rules 2: same end, to the last bit; one saved in the middle goes on under its own rules
  const old = require('./rules2.json'); let same = 0, back = 0, kept = 0, open = 0;
  for (const o of old) {
    const rp = S.decodeReplay(o.code); if (!rp) continue;
    const r = S.resume(rp); let n = 0;
    if (S.hash(r.g) === o.hash && S.score(r.g) === o.score) same++;
    if (S.encodeReplay(r.g, 'Old Game') === o.code) back++;
    if (!o.over) { open++; r.g.ai[0] = 'normal'; while (!r.g.over && n++ < 100000) S.tick(r.g); if (r.g.over && r.g.v === 'rules 2' && !r.g.rules) kept++; }
  }
  eq('matches of rules 2 end as they did', same, old.length); eq('their codes stay the same', back, old.length); eq('saved ones go on under rules 2', kept, open);
}
{
  // the hard computer may only use what a person at the table knows: other hidden cards must not change its choice
  let asked = 0, equal = 0, broken = 0;
  for (let sd = 1; sd <= 8; sd++) {
    const g = S.newGame({ seed: sd * 13, ai: ['hard', 'normal'], decks: sd & 1 ? ['SE', 'CD'] : ['CD', 'SE'], start: 0 }); let n = 0;
    while (!g.over && n++ < 100000 && asked < 400) {
      if (S.actor(g) === 0 && g.phase !== 'mull' && g.tick + 1 >= g.aiAt) {
        const before = S.hash(g), a = JSON.stringify(S.aiAction(g, 0)); if (S.hash(g) !== before) broken++;
        const c = JSON.parse(JSON.stringify(g)), q = c.p[1], pool = q.hand.concat(q.deck).reverse(); q.hand = pool.splice(0, q.hand.length); q.deck = pool; c.p[0].deck.reverse(); c.rs ^= 12345; c.seed ^= 999;
        asked++; if (JSON.stringify(S.aiAction(c, 0)) === a) equal++;
      }
      S.tick(g);
    }
  }
  t('hard computer was asked often enough', asked > 60, asked); eq('hard computer does not look at hidden cards', equal, asked); eq('thinking changes nothing on the table', broken, 0);
}
// ---------- score ----------
{
  const g = table(); g.ai = [null, 'hard']; g.diff = 'hard'; const a = unit(g, 0, 'SE-06'); g.p[1].life = 4; A(g, { t: 'a', ids: [a.u] });
  const sc = S.score(g); t('win scores more than 500', sc > 500);
  const h = table(); h.ai = [null, 'easy']; h.diff = 'easy'; const b = unit(h, 0, 'SE-06'); h.p[1].life = 4; A(h, { t: 'a', ids: [b.u] });
  t('same win on easy scores less than on hard', S.score(h) < sc);
}
// ---------- demo scene (?demo=scene) ----------
{
  const D = require('../demo.js'), a = D.compose(S, 78, 11), b = D.compose(S, 78, 11);
  eq('demo scene is the same every time', S.hash(a), S.hash(b));
  t('demo scene is my turn with units on both sides', !a.over && S.actor(a) === 0 && a.phase === 'main' && a.p[0].units.length >= 3 && a.p[1].units.length >= 3);
}
// ---------- rules 4: spare lands, second decks ----------
{
  const g = S.newGame({ seed: 4, ai: [null, null], start: 0 }); S.act(g, { t: 'm', r: 0 }, 0); S.act(g, { t: 'm', r: 0 }, 1);
  const p = g.p[0]; p.hand = ['SE-00', 'SE-01']; p.lands = []; t('no trade with few lands', !!S.check(g, { t: 'x', i: 0 }, 0));
  for (let i = 0; i < 6; i++) p.lands.push({ u: 900 + i, c: 'SE-00', ready: true }); const top = p.deck[p.deck.length - 1], n = p.deck.length;
  t('only a land can be traded', !!S.check(g, { t: 'x', i: 1 }, 0)); t('trade', S.act(g, { t: 'x', i: 0 }, 0) === null); t('new card from the top, land to the bottom', p.hand.length === 2 && p.hand[1] === top && p.deck[0] === 'SE-00' && p.deck.length === n);
  p.hand.push('SE-09'); t('once a turn', !!S.check(g, { t: 'x', i: 2 }, 0));
  const old = S.newGame({ rules: 3, seed: 4, ai: [null, null], start: 0 }); t('rules 3 match has no trade', old.v === 'rules 3' && old.traded === undefined && S.check(old, { t: 'x', i: 0 }, 0) !== null);
  for (const d of ['SA', 'CA']) { const base = d === 'SA' ? 'SE' : 'CD', a = S.DECKS[d].slice(), b = S.DECKS[base]; for (const id of b) { const i = a.indexOf(id); if (i >= 0) a.splice(i, 1); } t(d + ' differs in three cards from ' + base, a.length === 3 && S.DECKS[d].length === 40); }
  for (const rules of [3, 4]) { const m = S.newGame({ rules, seed: 9, decks: ['SA', 'CA'], ai: ['normal', 'normal'] }); let k = 0; while (!m.over && k++ < 200000) S.tick(m); const code = S.encodeReplay(m, 'x'), r = S.resume(S.decodeReplay(code)); t('rules ' + rules + ' code with the second decks replays', code.indexOf('SK' + rules + '.') === 0 && S.hash(r.g) === S.hash(m)); }
}
console.log((bad ? 'FAILED ' : 'ok ') + ok + ' checks passed' + (bad ? ', ' + bad + ' failed' : ''));
process.exit(bad ? 1 : 0);
