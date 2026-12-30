/* Card Skirmish rules. No DOM, no randomness except the seeded RNG, fixed tick.
   A game is a function of (options, seed, ordered actions with tick numbers). The computer opponent
   is part of the sim and decides only from the public table and its own hand, so replays need the
   human actions only. */
(function (root) {
  'use strict';
  // Two sets of rules live side by side: a match keeps the rules it was started with, in its save and in its replay code.
  // rules 4: from the sixth land on, a land in the hand can be traded once a turn for a new card; two more decks.
  // rules 3: every first hand may be changed once and the new hand has the land share of its deck; the hard computer plans ahead.
  const RULES = 4, VERSION = 'rules ' + RULES, CODE = 'SK' + RULES, DT = 0.1;
  const rulesOf = g => g.rules || 2;      // rules 2 matches have no such field, so their state stays the same to the last bit
  const TRADE_AT = 6;             // rules 4: with this many lands on the table a spare land can be traded
  const PACE = 7;                 // ticks between two computer actions (0.7 s)
  const LIFE = 20, HAND = 7;
  // only in a multiplayer match (g.mp): the turn clock, in ticks
  const TURN_TICKS = 900, DECIDE_TICKS = 300;     // 90 s for a turn; 30 s for the first hand and for blocks
  const AFTER_BLOCK = 100;                        // after a block the attacker has at least 10 s left

  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // the RNG state lives in the game (g.rs) so that it is part of the hashed state
  function rnd(g) {
    g.rs = (g.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(g.rs ^ (g.rs >>> 15), 1 | g.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rint(g, n) { return Math.floor(rnd(g) * n); }
  function shuffle(g, arr) { for (let i = arr.length - 1; i > 0; i--) { const j = rint(g, i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  // ---------- cards ----------
  const FACTIONS = { SE: 'Samurai Empire', CD: 'Celestial Dragon Dynasty' };
  const SUPPLY = { SE: 'Samurai', CD: 'Dragon' };
  function K(id, f, t, n, c, a, d, kw, ab, flavour, q) { return { id, f, t, n, c, a, d, kw, ab, flavour, q }; }
  const CARDS = {};
  [
    K('SE-00', 'SE', 'Land', 'Shogun Castle', null, null, null, [], [], 'Sixteenth-century walls, rebuilt in smart alloy. Twelve sieges have come and gone. The gardeners barely looked up.', 6),
    K('SE-09', 'SE', 'Land', 'Sakura District', null, null, null, [], [], 'The blossoms are real. The lanterns are not.', 5),
    K('SE-10', 'SE', 'Land', 'Moonlit Village', null, null, null, [], [], 'When the reactor hums at midnight, iron horses keep watch and the villagers sleep with their windows open.', 5),
    K('SE-01', 'SE', 'Unit', 'Yumi Archer', 1, 1, 1, ['aa'], [['Anti-air', '']], 'She hears the engine long before she sees the wing. By then her arrow is already on its way.', 3),
    K('SE-02', 'SE', 'Unit', 'Plasma Samurai', 2, 2, 2, ['charge'], [['Charge', '']], 'The blade is new. The oath is old.', 3),
    K('SE-03', 'SE', 'Unit', 'Hayate Gunship', 3, 2, 2, ['air'], [['Air', '']], 'First comes the mountain wind, then the sound of rotors, then very little else.', 3),
    K('SE-04', 'SE', 'Unit', 'Tetsu-O Tank', 3, 3, 4, [], [], 'Each Iron King carries a name, handed down like a family sword. It bows to the clan banner and to nothing else.', 3),
    K('SE-05', 'SE', 'Unit', 'Tetsuryu Railgun', 4, 2, 3, ['snipe'], [['Snipe', 'Exhaust to deal 1 damage to a unit or player.']], 'Patience, then thunder.', 3),
    K('SE-06', 'SE', 'Unit', 'Hayabusa Fighter', 5, 4, 4, ['air'], [['Air', '']], 'Once a samurai was measured by his horse. Today the elite ride falcons of black steel.', 3),
    K('SE-07', 'SE', 'Action', 'Code of Bushido', 2, null, null, ['pump'], [['Action', 'Your units get +1/+1 until end of turn.']], 'The sword may evolve. The warrior must never lose his soul.', 3),
    K('SE-08', 'SE', 'Action', 'Air Strike', 3, null, null, ['strike'], [['Action', 'Deal 3 damage to a unit.']], 'Coordinates sent. Honour can wait on the ground.', 3),
    K('CD-00', 'CD', 'Land', 'Imperial City', null, null, null, [], [], 'Order creates prosperity. Prosperity creates power. Power keeps the lights on all night.', 6),
    K('CD-09', 'CD', 'Land', 'Jade Palace', null, null, null, [], [], 'Where the ministries never sleep, and every request is stamped in triplicate.', 5),
    K('CD-10', 'CD', 'Land', 'Cliffside Temple', null, null, null, [], [], 'Old stones, new sensors.', 5),
    K('CD-01', 'CD', 'Unit', 'Phoenix Sentinel', 1, 1, 2, ['aa'], [['Anti-air', '']], 'Red wings above the palace gates. Nothing crosses that sky without an invitation.', 3),
    K('CD-02', 'CD', 'Unit', 'Imperial Guard', 2, 2, 3, [], [], 'Ceremony in peace, a wall in war. The armour is polished for both, and he has never been asked to choose which one he prefers.', 3),
    K('CD-03', 'CD', 'Unit', 'Celestial Jet', 3, 3, 2, ['air'], [['Air', '']], 'Seen once, usually too late.', 3),
    K('CD-04', 'CD', 'Unit', 'Dragon Tank', 3, 4, 3, [], [], 'The ground shakes in gold and red. Parade or invasion? From the front it is hard to tell.', 3),
    K('CD-05', 'CD', 'Unit', 'Heavenly Arsenal', 4, 2, 3, ['aa', 'deploy'], [['Anti-air', ''], ['Deploy', 'Deal 2 damage to a unit.']], 'Heaven answers every request. Loudly.', 3),
    K('CD-06', 'CD', 'Unit', 'Jade Colossus', 5, 5, 5, [], [], 'Forged in the imperial foundries over nine years. Prosperity creates power, and here it walks.', 3),
    K('CD-07', 'CD', 'Action', 'Propaganda', 3, null, null, ['steal'], [['Action', 'Take control of an enemy unit with cost 3 or less until end of turn. Ready it; it may attack.']], 'Your soldiers heard a better offer.', 3),
    K('CD-08', 'CD', 'Action', 'Artillery Barrage', 4, null, null, ['barrage'], [['Action', 'Deal 2 damage to all units without Air.']], 'No favourites. No survivors on the road.', 3)
  ].forEach(c => { CARDS[c.id] = c; });
  const DECKS = {};
  for (const f in FACTIONS) {
    DECKS[f] = [];
    Object.keys(CARDS).filter(id => CARDS[id].f === f).forEach(id => { for (let i = 0; i < CARDS[id].q; i++) DECKS[f].push(id); });
  }
  // rules 4: a second deck for each side, three cards different from the first
  const DECK_SIDE = { SE: 'SE', CD: 'CD', SA: 'SE', CA: 'CD' };
  const DECK_NAMES = { SE: 'Samurai', CD: 'Dragon', SA: 'Samurai, sky', CA: 'Dragon, iron' };
  function variant(base, out, ins) { const d = DECKS[base].filter(id => id !== out); for (const id of ins) d.push(id); return d; }
  DECKS.SA = variant('SE', 'SE-04', ['SE-03', 'SE-05', 'SE-06']);
  DECKS.CA = variant('CD', 'CD-03', ['CD-04', 'CD-05', 'CD-06']);
  const DIFFS = { easy: 0.6, normal: 1, hard: 1.4 };
  const has = (c, k) => c.kw.indexOf(k) >= 0;

  // ---------- helpers ----------
  function ev(g, o) { o.q = ++g.evn; g.ev.push(o); if (g.ev.length > 80) g.ev.shift(); }
  const opp = s => 1 - s;
  function uA(g, u) { return CARDS[u.c].a + u.ba; }
  function uD(g, u) { return CARDS[u.c].d + u.bd; }
  function findUnit(g, uid) {
    for (let s = 0; s < 2; s++) { const us = g.p[s].units; for (let i = 0; i < us.length; i++) if (us[i].u === uid) return { s, i, u: us[i] }; }
    return null;
  }
  function readyLands(g, s, f) { let n = 0; const ls = g.p[s].lands; for (let i = 0; i < ls.length; i++) if (ls[i].ready && CARDS[ls[i].c].f === f) n++; return n; }
  function canBlock(blk, att) { const ac = CARDS[att.c], bc = CARDS[blk.c]; return !has(ac, 'air') || has(bc, 'air') || has(bc, 'aa'); }
  function canAttack(g, u) { return u.ready && (!u.sick || has(CARDS[u.c], 'charge')); }
  function winner(g, s) { if (!g.over) { g.over = true; g.winner = s; ev(g, { k: 'win', s }); } }
  // remove units whose damage reached their defence
  function sweep(g) {
    for (let s = 0; s < 2; s++) {
      const us = g.p[s].units;
      for (let i = us.length - 1; i >= 0; i--) {
        const u = us[i];
        if (u.dmg >= uD(g, u)) { us.splice(i, 1); g.p[u.own].grave.push(u.c); ev(g, { k: 'die', s: u.own, c: u.c, u: u.u }); }
      }
    }
  }
  function hurt(g, u, n) { u.dmg += n; ev(g, { k: 'dmg', u: u.u, n }); }
  function hurtPlayer(g, s, n, by) { g.p[s].life -= n; if (by >= 0) g.p[by].dealt += n; ev(g, { k: 'hit', s, n }); if (g.p[s].life <= 0) winner(g, opp(s)); }
  function pay(g, s, card) {
    let n = card.c;
    const ls = g.p[s].lands;
    for (let i = 0; i < ls.length && n > 0; i++) if (ls[i].ready && CARDS[ls[i].c].f === card.f) { ls[i].ready = false; n--; }
  }
  function newUnit(g, s, c) { return { u: g.uid++, c, own: s, ready: true, sick: true, dmg: 0, ba: 0, bd: 0 }; }

  // ---------- game setup ----------
  function newGame(opts) {
    opts = opts || {};
    const seed = opts.seed != null ? opts.seed >>> 0 : (Math.random() * 4294967296) >>> 0; // seed
    const decks = opts.decks || (opts.deck === 'CD' ? ['CD', 'SE'] : ['SE', 'CD']);
    const diff = opts.difficulty || 'normal';
    const ai = opts.ai || [null, diff];
    const rules = opts.rules >= 2 && opts.rules <= RULES ? opts.rules : RULES, old = rules === 2;
    const g = { v: 'rules ' + rules, seed, rs: seed, tick: 0, turn: 0, cur: -1, phase: 'mull', decks, diff, ai, p: [], uid: 1, log: [], ev: [], evn: 0, over: false, winner: -1,
      first: 0, landPlayed: false, attacked: false, noAtk: false, combat: null, aiAt: PACE, ts: [0, 0], opts: { decks, diff, ai, start: opts.start == null ? -1 : opts.start } };
    if (!old) g.rules = rules;
    if (rules >= 4) g.traded = false;
    // tl: what is left of the running turn (it stands still during a block), dl: what is left to decide a first hand or a block
    if (opts.mp) { g.mp = true; g.tl = TURN_TICKS; g.dl = DECIDE_TICKS; }
    g.first = opts.start != null && opts.start >= 0 ? opts.start : rint(g, 2);
    for (let s = 0; s < 2; s++) {
      const p = { f: DECK_SIDE[decks[s]], life: LIFE, deck: shuffle(g, DECKS[decks[s]].slice()), hand: [], lands: [], units: [], grave: [], mull: 0, dealt: 0 };
      for (let i = 0; i < HAND; i++) p.hand.push(p.deck.pop());
      g.p.push(p);
    }
    for (let s = 0; s < 2; s++) { const n = landCount(g, s); g.p[s].mull = (!old || n === 0 || n === 1 || n === 6 || n === 7) ? 1 : 2; }
    advanceMull(g);
    return g;
  }
  function landCount(g, s) { let n = 0; for (const c of g.p[s].hand) if (CARDS[c].t === 'Land') n++; return n; }
  // rules 3: a new hand holds as many lands as the deck has on average, or one more (16 lands in 40 cards: 3 or 4)
  function handLands(g, s) {
    const all = g.p[s].hand.concat(g.p[s].deck); let n = 0; for (const c of all) if (CARDS[c].t === 'Land') n++;
    return Math.round(HAND * n / all.length);
  }
  function newHand(g, s) {
    const p = g.p[s], want = handLands(g, s);
    for (let n = 0; n < 200; n++) {
      for (const c of p.hand) p.deck.push(c);
      p.hand = []; shuffle(g, p.deck);
      for (let i = 0; i < HAND; i++) p.hand.push(p.deck.pop());
      const l = landCount(g, s); if (rulesOf(g) < 3 || l === want || l === want + 1) return;
    }
  }
  function advanceMull(g) {
    if (g.p[0].mull === 1 || g.p[1].mull === 1) return;
    g.phase = 'main'; g.cur = g.first;
    startTurn(g, g.first);
  }
  function startTurn(g, s) {
    const p = g.p[s];
    g.turn++; g.ts[s]++; g.cur = s; g.phase = 'main';
    if (g.mp) g.tl = TURN_TICKS;
    if (rulesOf(g) >= 4) g.traded = false;
    g.landPlayed = false; g.attacked = false; g.noAtk = false; g.combat = null;
    for (const l of p.lands) l.ready = true;
    for (const u of p.units) { u.ready = true; u.sick = false; }
    ev(g, { k: 'turn', s, n: g.ts[s] });
    if (!(g.turn === 1)) {
      if (!p.deck.length) { winner(g, opp(s)); return; }
      p.hand.push(p.deck.pop()); ev(g, { k: 'draw', s });
    }
    g.aiAt = g.tick + PACE;
  }
  function endTurn(g, s) {
    const p = g.p[s];
    for (let i = p.units.length - 1; i >= 0; i--) {       // stolen units go home
      const u = p.units[i];
      if (u.own !== s) { p.units.splice(i, 1); u.sick = false; g.p[u.own].units.push(u); ev(g, { k: 'return', u: u.u, s: u.own }); }
    }
    // damage stays on a unit; only until-end-of-turn bonuses end. A unit that lived through damage
    // thanks to a bonus stays with 1 defence left.
    for (let q = 0; q < 2; q++) for (const u of g.p[q].units) { u.ba = 0; u.bd = 0; u.dmg = Math.min(u.dmg, uD(g, u) - 1); }
    startTurn(g, opp(s));
  }

  // ---------- actions ----------
  // m mulligan {r}, l land {i}, p play {i, tg}, s snipe {u, tg}, a attack {ids}, b block {pairs:[[blocker, attacker]]}, e end, n no attack (computer only)
  // tg: {u: unitId} or {p: 1} (the opposing player)
  function actor(g) {
    if (g.over) return -1;
    if (g.phase === 'mull') return g.p[g.first].mull === 1 ? g.first : (g.p[opp(g.first)].mull === 1 ? opp(g.first) : -1);
    if (g.phase === 'block') return opp(g.cur);
    return g.cur;
  }
  function tgUnit(g, tg) { return tg && tg.u != null ? findUnit(g, tg.u) : null; }
  function allUnits(g) { const r = []; for (let s = 0; s < 2; s++) for (const u of g.p[s].units) r.push({ s, u }); return r; }

  function targetsFor(g, s, card, snipe) {
    const r = [];
    if (snipe) { for (const e of allUnits(g)) r.push({ u: e.u.u }); r.push({ p: 1 }); return r; }
    if (has(card, 'strike')) { for (const e of allUnits(g)) r.push({ u: e.u.u }); }
    else if (has(card, 'steal')) { for (const u of g.p[opp(s)].units) if (CARDS[u.c].c <= 3) r.push({ u: u.u }); }
    else if (has(card, 'deploy')) { for (const e of allUnits(g)) r.push({ u: e.u.u }); }
    return r;
  }
  function needsTarget(card) { return has(card, 'strike') || has(card, 'steal') || has(card, 'deploy'); }

  function check(g, a, s) {
    if (g.over) return 'game over';
    if (g.mp && a.t === 'q') return s === 0 || s === 1 ? null : 'not a player';   // surrender, at any moment
    if (s !== actor(g)) return 'not your decision';
    const p = g.p[s];
    switch (a.t) {
      case 'm': return g.phase === 'mull' ? null : 'no mulligan now';
      case 'l': {
        if (g.phase !== 'main') return 'not now';
        if (g.landPlayed) return 'one land per turn';
        const c = p.hand[a.i]; if (!c || CARDS[c].t !== 'Land') return 'not a land';
        return null;
      }
      case 'x': {
        if (rulesOf(g) < 4) return 'unknown action';
        if (g.phase !== 'main') return 'not now';
        if (p.lands.length < TRADE_AT) return 'needs ' + TRADE_AT + ' lands on the table';
        if (g.traded) return 'one trade per turn';
        const c = p.hand[a.i]; if (!c || CARDS[c].t !== 'Land') return 'not a land';
        if (!p.deck.length) return 'no card left to draw';
        return null;
      }
      case 'p': {
        if (g.phase !== 'main') return 'not now';
        const c = p.hand[a.i], card = c && CARDS[c];
        if (!card || card.t === 'Land') return 'not a spell';
        if (readyLands(g, s, card.f) < card.c) return 'not enough supply';
        if (needsTarget(card)) {
          const ts = targetsFor(g, s, card, false);
          if (card.t === 'Unit') { if (a.tg && !ts.some(t => t.u === a.tg.u)) return 'invalid target'; }
          else if (!(a.tg && ts.some(t => t.u === a.tg.u))) return 'invalid target';
        }
        return null;
      }
      case 's': {
        if (g.phase !== 'main') return 'not now';
        const f = findUnit(g, a.u);
        if (!f || f.s !== s || f.u.own !== s) return 'not your unit';
        if (!has(CARDS[f.u.c], 'snipe')) return 'no such ability';
        if (!f.u.ready || f.u.sick) return 'not ready';
        if (!a.tg || (a.tg.p !== 1 && !tgUnit(g, a.tg))) return 'invalid target';
        return null;
      }
      case 'a': {
        if (g.phase !== 'main') return 'not now';
        if (g.attacked) return 'already attacked this turn';
        if (!a.ids || !a.ids.length) return 'no attackers';
        const seen = {};
        for (const id of a.ids) {
          const f = findUnit(g, id);
          if (!f || f.s !== s || seen[id] || !canAttack(g, f.u)) return 'cannot attack';
          seen[id] = 1;
        }
        return null;
      }
      case 'b': {
        if (g.phase !== 'block') return 'not now';
        const ub = {}, ua = {};
        for (const pr of a.pairs || []) {
          const b = findUnit(g, pr[0]), at = findUnit(g, pr[1]);
          if (!b || b.s !== s || !b.u.ready || !at || g.combat.ids.indexOf(pr[1]) < 0 || ub[pr[0]] || ua[pr[1]] || !canBlock(b.u, at.u)) return 'illegal block';
          ub[pr[0]] = 1; ua[pr[1]] = 1;
        }
        return null;
      }
      case 'e': return g.phase === 'main' ? null : 'not now';
      case 'n': return g.phase === 'main' ? null : 'not now';
    }
    return 'unknown action';
  }

  function apply(g, a, s) {
    const err = check(g, a, s);
    if (err) return err;
    const p = g.p[s], q = g.p[opp(s)];
    switch (a.t) {
      case 'm':
        if (a.r) newHand(g, s);
        p.mull = 2; ev(g, { k: 'mull', s, r: a.r ? 1 : 0 });
        if (g.mp) g.dl = DECIDE_TICKS;
        advanceMull(g);
        break;
      case 'l': {
        const c = p.hand.splice(a.i, 1)[0];
        p.lands.push({ u: g.uid++, c, ready: true }); g.landPlayed = true; ev(g, { k: 'land', s, c });
        break;
      }
      case 'x': {
        const c = p.hand.splice(a.i, 1)[0]; g.traded = true; p.hand.push(p.deck.pop()); p.deck.unshift(c); ev(g, { k: 'trade', s, c }); ev(g, { k: 'draw', s });
        break;
      }
      case 'p': {
        const c = p.hand.splice(a.i, 1)[0], card = CARDS[c];
        pay(g, s, card);
        if (card.t === 'Unit') {
          const ts = needsTarget(card) ? targetsFor(g, s, card, false) : [];
          const u = newUnit(g, s, c); p.units.push(u); ev(g, { k: 'deploy', s, c, u: u.u });
          if (a.tg && ts.length) { const f = tgUnit(g, a.tg); if (f) { ev(g, { k: 'trigger', s, c, u: f.u.u }); hurt(g, f.u, 2); sweep(g); } }
        } else {
          ev(g, { k: 'cast', s, c, u: a.tg ? a.tg.u : 0 });
          p.grave.push(c);
          if (has(card, 'pump')) { for (const u of p.units) { u.ba++; u.bd++; } }
          else if (has(card, 'strike')) { const f = tgUnit(g, a.tg); hurt(g, f.u, 3); }
          else if (has(card, 'steal')) {
            const f = tgUnit(g, a.tg);
            q.units.splice(f.i, 1); f.u.ready = true; f.u.sick = false; p.units.push(f.u); ev(g, { k: 'steal', s, u: f.u.u });
          } else if (has(card, 'barrage')) { for (let t = 0; t < 2; t++) for (const u of g.p[t].units) if (!has(CARDS[u.c], 'air')) hurt(g, u, 2); }
          sweep(g);
        }
        break;
      }
      case 's': {
        const f = findUnit(g, a.u); f.u.ready = false; ev(g, { k: 'snipe', s, u: f.u.u });
        if (a.tg.p === 1) hurtPlayer(g, opp(s), 1, s); else { hurt(g, tgUnit(g, a.tg).u, 1); sweep(g); }
        break;
      }
      case 'a': {
        g.attacked = true;
        for (const id of a.ids) findUnit(g, id).u.ready = false;
        g.combat = { ids: a.ids.slice() };
        ev(g, { k: 'attack', s, ids: a.ids.slice() });
        g.phase = 'block';
        let any = false;                                // no possible blocker: no block step
        for (const b of q.units) if (b.ready) for (const id of a.ids) if (canBlock(b, findUnit(g, id).u)) any = true;
        if (!any) resolveCombat(g, []);
        else if (g.mp) g.dl = DECIDE_TICKS;
        break;
      }
      case 'b': resolveCombat(g, a.pairs || []); if (g.mp) g.tl = Math.max(g.tl, AFTER_BLOCK); break;
      case 'q': g.quit = s; winner(g, opp(s)); break;
      case 'n': g.noAtk = true; break;
      case 'e': endTurn(g, s); break;
    }
    g.aiAt = g.tick + PACE;
    return null;
  }
  function resolveCombat(g, pairs) {
    const att = g.cur, def = opp(att), blockOf = {};
    for (const pr of pairs) blockOf[pr[1]] = pr[0];
    ev(g, { k: 'block', pairs: pairs.map(x => x.slice()) });
    for (const id of g.combat.ids) {
      const f = findUnit(g, id); if (!f) continue;
      const b = blockOf[id] != null ? findUnit(g, blockOf[id]) : null;
      if (b) { const da = uA(g, f.u), db = uA(g, b.u); hurt(g, f.u, db); hurt(g, b.u, da); }
      else hurtPlayer(g, def, uA(g, f.u), att);
      if (g.over) return;
      sweep(g);
    }
    g.combat = null; g.phase = 'main';
  }
  function act(g, a, slot) {
    const t = g.tick;
    const err = apply(g, a, slot);
    if (err) return err;
    g.log.push([t, slot, a]);
    return null;
  }

  // ---------- computer opponent ----------
  const PAR = { easy: { lenient: 2, margin: 0, chumpLife: 0, lowLife: 4, strike: 0, barrage: 99 }, normal: { lenient: 2, margin: 0, chumpLife: 0, lowLife: 4, strike: 5, barrage: 8 }, hard: { lenient: 2, margin: 0, chumpLife: 0, lowLife: 4, strike: 5, barrage: 8 } };
  const cost = u => CARDS[u.c].c;
  function value(u) { const c = CARDS[u.c]; let v = c.c * 2 + c.a + c.d; if (has(c, 'air')) v += 2; if (has(c, 'snipe')) v += 3; if (has(c, 'aa')) v += 1; return v; }
  function aiMulligan(g, s) {
    if (rulesOf(g) < 3) return { t: 'm', r: 1 };
    const l = landCount(g, s), want = handLands(g, s);
    return { t: 'm', r: l < want || l > want + 1 ? 1 : 0 };
  }

  function mine(g, s) { return g.p[s].units; }
  function potentialBlockers(g, defSlot, att) { return g.p[defSlot].units.filter(b => b.ready && canBlock(b, att)); }
  function aiBlock(g, s, level) {
    const att = g.combat.ids.map(id => findUnit(g, id).u).sort((x, y) => uA(g, y) - uA(g, x));
    const blockers = g.p[s].units.filter(b => b.ready);
    const used = {}, pairs = [];
    const life = g.p[s].life;
    let incoming = 0; for (const a of att) incoming += uA(g, a);
    const desperate = () => { let inc = 0; for (const a of att) if (!pairs.some(pr => pr[1] === a.u)) inc += uA(g, a); return inc >= life - PAR[level].chumpLife; };
    if (level === 'easy') {
      for (const a of att) { const bs = blockers.filter(b => !used[b.u] && canBlock(b, a)); if (bs.length && rnd(g) < 0.45) { const b = bs[rint(g, bs.length)]; used[b.u] = 1; pairs.push([b.u, a.u]); } }
      return { t: 'b', pairs };
    }
    for (const a of att) {
      const bs = blockers.filter(b => !used[b.u] && canBlock(b, a));
      if (!bs.length) continue;
      const kills = b => uA(g, b) >= uD(g, a) - a.dmg;
      const survives = b => uA(g, a) < uD(g, b) - b.dmg;
      let pick = null, best = 1e9;
      for (const b of bs) if (kills(b) && survives(b) && cost(b) < best) { best = cost(b); pick = b; }
      if (!pick) {
        best = 1e9;
        for (const b of bs) if (kills(b) && value(b) <= value(a) + (life <= 10 ? PAR[level].lowLife : 0) && value(b) < best) { best = value(b); pick = b; }
      }
      if (!pick) {
        best = 1e9;
        for (const b of bs) if (survives(b) && value(b) < best) { best = value(b); pick = b; }
      }
      if (pick) { used[pick.u] = 1; pairs.push([pick.u, a.u]); }
    }
    // not dead yet? chump block the biggest remaining attackers with the cheapest units
    let guard = 6;
    while (guard-- > 0 && desperate()) {
      let done = false;
      for (const a of att) {
        if (pairs.some(pr => pr[1] === a.u)) continue;
        const bs = blockers.filter(b => !used[b.u] && canBlock(b, a)).sort((x, y) => value(x) - value(y));
        if (bs.length) { used[bs[0].u] = 1; pairs.push([bs[0].u, a.u]); done = true; break; }
      }
      if (!done) break;
    }
    // low life: block everything that can safely or equally be blocked
    return { t: 'b', pairs };
  }

  function lethalDamage(g, s, attackers, snipes) {
    // damage that gets through if the defender blocks the biggest attackers it can
    const d = opp(s), bl = g.p[d].units.filter(b => b.ready);
    const sorted = attackers.slice().sort((x, y) => uA(g, y) - uA(g, x));
    const used = {}; let dmg = snipes;
    for (const a of sorted) {
      const b = bl.find(x => !used[x.u] && canBlock(x, a));
      if (b) used[b.u] = 1; else dmg += uA(g, a);
    }
    return dmg;
  }
  function aiAttack(g, s, level) {
    const me = g.p[s], op = g.p[opp(s)];
    const can = me.units.filter(u => canAttack(g, u));
    if (!can.length) return null;
    let sn = 0; for (const u of me.units) if (has(CARDS[u.c], 'snipe') && u.ready && !u.sick) sn++;
    if (lethalDamage(g, s, can, 0) >= op.life) return { t: 'a', ids: can.map(u => u.u) };
    if (level === 'easy') {
      const ids = can.filter(u => potentialBlockers(g, opp(s), u).length === 0 || rnd(g) < 0.3).map(u => u.u);
      return ids.length ? { t: 'a', ids } : null;
    }
    const pick = [];
    const nbl = op.units.filter(b => b.ready).length;
    for (const a of can) {
      const bs = potentialBlockers(g, opp(s), a);
      if (!bs.length) { pick.push(a); continue; }
      const dies = bs.some(b => uA(g, b) >= uD(g, a) - a.dmg);            // some blocker kills it
      const eats = bs.some(b => uA(g, b) >= uD(g, a) - a.dmg && uA(g, a) < uD(g, b) - b.dmg);  // and survives
      if (eats) continue;
      if (!dies) { pick.push(a); continue; }                      // nobody can kill it
      // a trade: accept it when we lose less than we could take
      const cheapest = Math.min.apply(null, bs.filter(b => uA(g, b) >= uD(g, a) - a.dmg).map(b => value(b)));
      if (value(a) <= cheapest + PAR[level].lenient && (nbl < can.length || value(a) < cheapest)) pick.push(a);
    }
    if (!pick.length) return null;
    // keep enough defenders at home so that the counter attack is not lethal
    const home = me.units.filter(u => pick.indexOf(u) < 0);
    const margin = PAR[level].margin;
    for (;;) {
      const oc = op.units.slice().sort((x, y) => uA(g, y) - uA(g, x));
      const blockedN = home.length;
      let dmg = 0; for (let i = blockedN; i < oc.length; i++) dmg += uA(g, oc[i]);
      if (dmg < me.life - margin || !pick.length) break;
      let w = 0; for (let i = 1; i < pick.length; i++) if (value(pick[i]) < value(pick[w])) w = i;
      home.push(pick.splice(w, 1)[0]);
    }
    return pick.length ? { t: 'a', ids: pick.map(u => u.u) } : null;
  }

  function deployTarget(g, s, card) {
    if (!has(card, 'deploy')) return undefined;
    const en = targetsFor(g, s, card, false).map(t => findUnit(g, t.u)).filter(f => f.s !== s).map(f => f.u).sort((x, y) => value(y) - value(x));
    if (!en.length) return undefined;
    const kill = en.find(u => uD(g, u) - u.dmg <= 2);
    return { u: (kill || en[0]).u };
  }

  // hard level: try every set of attackers against a copy of the table, let the opponent block the way the
  // computer blocks, and keep the set with the best board, life and counter attack picture
  function cloneG(g) { const c = JSON.parse(JSON.stringify(g, (k, v) => (k === 'log' || k === 'ev' || k === 'row') ? undefined : v)); c.log = []; c.ev = []; return c; }
  function evalTable(g, s) {
    const me = g.p[s], op = g.p[opp(s)];
    if (op.life <= 0) return 1e6;
    let e = 0;
    for (const u of me.units) e += value(u) - u.dmg; for (const u of op.units) e -= value(u) - u.dmg;
    e += 1.0 * (me.life - op.life);
    let crack = 0;
    const ou = op.units.filter(u => u.own === opp(s));
    crack = lethalDamage(g, opp(s), ou, 0);
    if (crack >= me.life) e -= 1000; else e -= 0.8 * crack;
    return e;
  }
  function aiAttackHard(g, s) {
    const me = g.p[s], can = me.units.filter(u => canAttack(g, u));
    if (!can.length) return null;
    const n = Math.min(can.length, 7);
    let best = -1e9, bestIds = null;
    for (let m = 0; m < (1 << n); m++) {
      const ids = []; for (let i = 0; i < n; i++) if (m & (1 << i)) ids.push(can[i].u);
      const c = cloneG(g);
      if (ids.length) {
        if (apply(c, { t: 'a', ids }, s)) continue;
        if (c.phase === 'block' && !c.over) apply(c, aiBlock(c, opp(s), 'normal'), opp(s));
      }
      const e = evalTable(c, s) + (ids.length ? 0.01 * ids.length : 0);
      if (e > best) { best = e; bestIds = ids; }
    }
    return bestIds && bestIds.length ? { t: 'a', ids: bestIds } : null;
  }


  function aiBlockHard(g, s) {
    let best = aiBlock(g, s, 'normal').pairs;
    const att = g.combat.ids.slice(), bl = g.p[s].units.filter(b => b.ready);
    const sc = pairs => { const c = cloneG(g); if (apply(c, { t: 'b', pairs }, s)) return -1e9; return evalTable(c, s); };
    let cur = sc(best);
    for (let pass = 0; pass < 2; pass++) {
      let improved = false;
      for (const a of att) {
        const opts = [null].concat(bl.map(b => b.u));
        for (const o of opts) {
          const np = best.filter(pr => pr[1] !== a && pr[0] !== o);
          if (o !== null) np.push([o, a]);
          const e = sc(np);
          if (e > cur + 1e-9) { cur = e; best = np; improved = true; }
        }
      }
      if (!improved) break;
    }
    return { t: 'b', pairs: best };
  }

  function aiMain(g, s, level) {
    const me = g.p[s], op = g.p[opp(s)];
    const pre = !g.attacked && !g.noAtk;
    // land
    if (!g.landPlayed) {
      const i = me.hand.findIndex(c => CARDS[c].t === 'Land');
      if (i >= 0) return { t: 'l', i };
    }
    if (rulesOf(g) >= 4 && !g.traded && me.lands.length >= TRADE_AT && me.deck.length) {
      const i = me.hand.findIndex(c => CARDS[c].t === 'Land');
      if (i >= 0) return { t: 'x', i };
    }
    const hand = me.hand.map((c, i) => ({ c, i, card: CARDS[c] })).filter(h => h.card.t !== 'Land' && readyLands(g, s, h.card.f) >= h.card.c);
    const enemy = op.units;
    const attackers = me.units.filter(u => canAttack(g, u));
    // actions
    for (const h of hand) {
      const card = h.card;
      if (has(card, 'strike')) {
        let best = null;
        for (const e of allUnits(g)) if (e.s !== s && uD(g, e.u) - e.u.dmg <= 3 && (!best || value(e.u) > value(best))) best = e.u;
        if (best && value(best) >= (level === 'easy' ? 0 : PAR[level].strike)) return { t: 'p', i: h.i, tg: { u: best.u } };
        if (level === 'easy' && enemy.length && rnd(g) < 0.3) return { t: 'p', i: h.i, tg: { u: enemy[rint(g, enemy.length)].u } };
      } else if (has(card, 'barrage')) {
        let gain = 0, loss = 0;
        for (const e of allUnits(g)) { const c = CARDS[e.u.c]; if (has(c, 'air') || uD(g, e.u) - e.u.dmg > 2) continue; if (e.s === s) loss += value(e.u); else gain += value(e.u); }
        if (gain - loss >= PAR[level].barrage) return { t: 'p', i: h.i };
      } else if (has(card, 'steal') && pre) {
        const ts = targetsFor(g, s, card, false).map(t => findUnit(g, t.u).u).sort((x, y) => value(y) - value(x));
        if (ts.length) {
          const t = ts[0];
          const total = attackers.concat([t]);
          const lethal = lethalDamage(g, s, total, 0) >= op.life && lethalDamage(g, s, attackers, 0) < op.life;
          const idle = hand.every(x => x === h || has(x.card, 'steal') || x.card.c > readyLands(g, s, x.card.f) - card.c);
          if (lethal || (level !== 'easy' && value(t) >= 7 && idle)) return { t: 'p', i: h.i, tg: { u: t.u } };
        }
      } else if (has(card, 'pump') && pre && level !== 'easy' && attackers.length) {
        const blockers = enemy.filter(b => b.ready).length;
        let lethal = false;
        if (lethalDamage(g, s, attackers, 0) < op.life) {
          for (const u of attackers) u.ba++;
          lethal = lethalDamage(g, s, attackers, 0) >= op.life;
          for (const u of attackers) u.ba--;
        }
        if (lethal || (attackers.length >= 2 && blockers >= 1 && me.units.length >= 3 && hand.every(x => x === h || x.card.t === 'Action'))) return { t: 'p', i: h.i };
      }
    }
    // units: charge before combat, everything else after combat (information, and Air Strike first)
    const units = hand.filter(h => h.card.t === 'Unit');
    const ordered = units.slice().sort((x, y) => y.card.c - x.card.c || (value({ c: y.c }) - value({ c: x.c })));
    if (level === 'easy') { for (let i = ordered.length - 1; i > 0; i--) { const j = rint(g, i + 1), t = ordered[i]; ordered[i] = ordered[j]; ordered[j] = t; } }
    for (const h of ordered) {
      return { t: 'p', i: h.i, tg: deployTarget(g, s, h.card) };
    }
    // snipe
    for (const u of me.units) {
      if (!has(CARDS[u.c], 'snipe') || !u.ready || u.sick) continue;
      let best = null;
      for (const e of enemy) if (uD(g, e) - e.dmg <= 1 && (!best || value(e) > value(best))) best = e;
      if (best) return { t: 's', u: u.u, tg: { u: best.u } };
      if (!pre || level === 'easy' || !attackers.length) return { t: 's', u: u.u, tg: { p: 1 } };
    }
    if (pre) {
      const at = level === 'hard' ? aiAttackHard(g, s) : aiAttack(g, s, level);
      if (at) return at;
      return { t: 'n' };
    }
    return { t: 'e' };
  }

  // ---------- hard level, rules 3: think the turn through ----------
  // For every move it considers, the computer plays the match on a few times on a copy (both sides by the simple rules of the normal
  // level) and takes the move with the best average. It knows what a person at the table knows: the table, its own hand and the two
  // deck lists. The opponent's hand and both decks are dealt anew at random from the cards not seen yet, for every trial.
  const THINK = { tries: 10, turns: 5, cands: 14 };
  const ORDER = Object.keys(CARDS);
  function tableCopy(g) {
    const u = x => ({ u: x.u, c: x.c, own: x.own, ready: x.ready, sick: x.sick, dmg: x.dmg, ba: x.ba, bd: x.bd });
    const p = q => ({ f: q.f, life: q.life, deck: q.deck.slice(), hand: q.hand.slice(), lands: q.lands.map(l => ({ u: l.u, c: l.c, ready: l.ready })), units: q.units.map(u), grave: [], mull: q.mull, dealt: 0 });
    return { v: g.v, rules: g.rules, seed: 0, rs: 1, tick: 0, turn: g.turn, cur: g.cur, phase: g.phase, decks: g.decks, diff: g.diff, ai: ['normal', 'normal'], p: [p(g.p[0]), p(g.p[1])], uid: g.uid, log: [], ev: [], evn: 0, over: g.over, winner: g.winner,
      first: g.first, traded: g.traded, landPlayed: g.landPlayed, attacked: g.attacked, noAtk: g.noAtk, combat: g.combat ? { ids: g.combat.ids.slice() } : null, aiAt: 0, ts: g.ts.slice(), opts: g.opts };
  }
  function deal(g, s, seed) {                  // hidden cards at random: sorted first, so that the real order can have no influence
    const c = tableCopy(g), r = mulberry32(seed), sort = a => a.sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    const me = c.p[s], op = c.p[opp(s)], n = op.hand.length;
    me.deck = mix(sort(me.deck)); const pool = mix(sort(op.hand.concat(op.deck))); op.hand = pool.splice(0, n); op.deck = pool;
    return c;
  }
  function worth(c, s) {                       // how good a table is for side s, from 0 (lost) to 1 (won)
    if (c.over) return c.winner === s ? 1 : 0;
    const me = c.p[s], op = c.p[opp(s)]; let e = 0;
    for (const u of me.units) e += value(u) - u.dmg; for (const u of op.units) e -= value(u) - u.dmg;
    e += me.life - op.life + 2.5 * (me.hand.length - op.hand.length);
    return .5 + .5 * e / (Math.abs(e) + 14);
  }
  function playOn(c, a, s) {
    if (apply(c, a, s)) return -1;
    const end = c.turn + THINK.turns; let n = 0;
    while (!c.over && c.turn < end && n++ < 400) {
      const w = actor(c), b = c.phase === 'block' ? aiBlock(c, w, 'normal') : aiMain(c, w, 'normal');
      if (apply(c, b, w)) apply(c, c.phase === 'block' ? { t: 'b', pairs: [] } : { t: 'e' }, w);
    }
    return worth(c, s);
  }
  function bestOf(g, s, cands) {
    const list = [], seen = {};
    for (const a of cands) { const k = JSON.stringify(a); if (a && !seen[k] && !check(g, a, s)) { seen[k] = 1; list.push({ a, sum: 0 }); } }
    if (list.length < 2) return list.length ? list[0].a : null;
    const seed = Math.imul(g.turn + 1, 7919) ^ Math.imul(g.evn + 1, 104729);
    let left = list.slice(0, THINK.cands);
    for (let i = 0; i < THINK.tries; i++) {
      const base = deal(g, s, seed + i * 31337);
      for (const x of left) x.sum += playOn(tableCopy(base), x.a, s);
      if (i === (THINK.tries >> 1) - 1 && left.length > 4) left = left.slice().sort((x, y) => y.sum - x.sum).slice(0, 4);   // only the best go on
    }
    let best = left[0]; for (const x of left) if (x.sum > best.sum + 1e-9) best = x;
    return best.a;
  }
  function attackSets(g, s, keep) {            // the most promising sets of attackers by the picture right after the fight
    const can = g.p[s].units.filter(u => canAttack(g, u)).sort((x, y) => value(y) - value(x)), n = Math.min(can.length, 6), r = [];
    for (let m = 1; m < (1 << n); m++) {
      const ids = []; for (let i = 0; i < n; i++) if (m & (1 << i)) ids.push(can[i].u);
      const c = tableCopy(g); if (apply(c, { t: 'a', ids }, s)) continue;
      if (c.phase === 'block' && !c.over) apply(c, aiBlock(c, opp(s), 'normal'), opp(s));
      r.push({ a: { t: 'a', ids }, e: evalTable(c, s) });
    }
    r.sort((x, y) => y.e - x.e); const out = r.slice(0, keep).map(x => x.a); if (can.length > 1) out.push({ t: 'a', ids: can.map(u => u.u) });
    return out;
  }
  function aiHard3(g, s) {
    const me = g.p[s], op = g.p[opp(s)];
    if (g.phase === 'block') {
      const c = [aiBlock(g, s, 'normal'), aiBlockHard(g, s), { t: 'b', pairs: [] }], base = c[1].pairs, bl = me.units.filter(b => b.ready);
      for (const b of bl) for (const id of g.combat.ids) c.push({ t: 'b', pairs: base.filter(x => x[0] !== b.u && x[1] !== id).concat([[b.u, id]]) });
      for (const x of base) c.push({ t: 'b', pairs: base.filter(y => y !== x) });
      return bestOf(g, s, c) || c[0];
    }
    const plain = aiMain(g, s, 'normal');
    if (plain.t === 'l' || plain.t === 'x') return plain;
    const c = [plain], pre = !g.attacked && !g.noAtk, got = {};
    if (pre) { for (const a of attackSets(g, s, 4)) c.push(a); c.push({ t: 'n' }); }
    me.hand.forEach((id, i) => {
      const card = CARDS[id]; if (got[id] || card.t === 'Land' || readyLands(g, s, card.f) < card.c) return; got[id] = 1;
      if (!needsTarget(card)) { c.push({ t: 'p', i }); return; }
      const ts = targetsFor(g, s, card, false).map(t => findUnit(g, t.u)).filter(f => f.s !== s).sort((x, y) => value(y.u) - value(x.u)).slice(0, 4);
      for (const f of ts) c.push({ t: 'p', i, tg: { u: f.u.u } });
      if (card.t === 'Unit') c.push({ t: 'p', i });
    });
    for (const u of me.units) if (has(CARDS[u.c], 'snipe') && u.ready && !u.sick) {
      c.push({ t: 's', u: u.u, tg: { p: 1 } }); for (const e of op.units) if (uD(g, e) - e.dmg <= 2) c.push({ t: 's', u: u.u, tg: { u: e.u } });
      break;
    }
    if (!pre) c.push({ t: 'e' });
    return bestOf(g, s, c) || plain;
  }
  function aiAction(g, s) {
    const level = g.ai[s] || 'normal';
    if (g.phase === 'mull') return aiMulligan(g, s);
    if (level === 'hard' && rulesOf(g) >= 3) return aiHard3(g, s);
    if (g.phase === 'block') return level === 'hard' ? aiBlockHard(g, s) : aiBlock(g, s, level);
    const a = aiMain(g, s, level);
    return a;
  }

  // ---------- tick, score, hash ----------
  function tick(g) {
    if (g.over) return;
    g.tick++;
    const s = actor(g);
    if (s >= 0 && g.ai[s] && g.tick >= g.aiAt) {
      const a = aiAction(g, s);
      const err = apply(g, a, s);
      if (err) { apply(g, g.phase === 'block' ? { t: 'b', pairs: [] } : { t: 'e' }, s); }   // safety net: never stall
    }
    if (g.mp) clock(g);
  }
  // nobody can hold up a match: keep the hand, block nothing, end the turn
  function clock(g) {
    const s = actor(g); if (s < 0) return;
    if (g.phase === 'main' ? --g.tl > 0 : --g.dl > 0) return;
    const what = g.phase;
    ev(g, { k: 'timeout', s, what });
    apply(g, what === 'mull' ? { t: 'm', r: 0 } : what === 'block' ? { t: 'b', pairs: [] } : { t: 'e' }, s);
  }
  // ticks left for whoever has to decide now (match only)
  const timeLeft = g => (g.phase === 'main' ? g.tl : g.dl);

  // ---------- match inputs ----------
  // What goes over the wire is lightly scrambled: a player who looks at the network frames sees no card names and
  // no positions. This is no protection against someone who reads the source (every client has the seed).
  function stream(seed, slot, k) { return mulberry32((seed ^ Math.imul(k + 1, 0x9E3779B1) ^ Math.imul(slot + 1, 0x85EBCA6B)) >>> 0); }
  const PAD = 96;                  // every input has the same length, so that the length says nothing either
  function wrap(seed, slot, k, text) {
    const r = stream(seed, slot, k); let out = '';
    while (text.length % PAD || !text.length) text += ' ';
    for (let i = 0; i < text.length; i++) out += String.fromCharCode((text.charCodeAt(i) ^ (r() * 256)) & 255);
    return { k, d: btoa(out) };
  }
  function unwrap(seed, slot, m) {
    try {
      if (!m || !Number.isInteger(m.k) || typeof m.d !== 'string' || m.d.length > 2000) return null;
      const r = stream(seed, slot, m.k), bin = atob(m.d); let out = '';
      for (let i = 0; i < bin.length; i++) out += String.fromCharCode((bin.charCodeAt(i) ^ (r() * 256)) & 255);
      return out.trimEnd();
    } catch (e) { return null; }
  }
  // "turn;card;move": the turn drops an input that arrives after its turn was over, the card one that
  // means a hand position which holds another card by now
  const usesCard = t => t === 'l' || t === 'p' || t === 'x';
  function packMove(g, a, slot, k) {
    const card = usesCard(a.t) ? g.p[slot].hand[a.i] : '';
    return wrap(g.seed, slot, k, g.turn + ';' + (card || '') + ';' + (a.t === 'q' ? 'Q' : encAct(a)));
  }
  // the only way a match input reaches the game; returns why it was refused (or null), never throws
  function matchInput(g, m, slot) {
    if (!g.mp || (slot !== 0 && slot !== 1)) return 'not a player';
    const text = unwrap(g.seed, slot, m), f = text === null ? null : /^(\d+);([A-Z]{2}-\d\d)?;([A-Z][^;]*)$/.exec(text);
    const a = !f ? null : f[3] === 'Q' ? { t: 'q' } : decAct(f[3]);
    if (!a) return 'unreadable';
    if (a.t !== 'q') {
      if (+f[1] !== g.turn) return 'too late';
      if (usesCard(a.t) && g.p[slot].hand[a.i] !== f[2]) return 'that card has moved';
    }
    return apply(g, a, slot);
  }
  function humanSlot(g) { return g.ai[0] ? (g.ai[1] ? 0 : 1) : 0; }
  function score(g) {
    const h = humanSlot(g), d = g.p[h].dealt;
    let sc = Math.min(200, d * 10);
    if (g.over && g.winner === h) sc += 500 + Math.max(0, g.p[h].life) * 20 + Math.max(0, 30 - g.ts[h]) * 15;
    return Math.round(sc * (DIFFS[g.diff] || 1));
  }
  function hash(g) {
    const str = JSON.stringify(g, (k, v) => (k === 'log' || k === 'ev' || k === 'row') ? undefined : v);
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // ---------- replay codes ----------
  const tgTok = tg => tg ? (tg.p ? 'p' : 'u' + tg.u) : '';
  const tokTg = t => !t ? undefined : (t === 'p' ? { p: 1 } : { u: +t.slice(1) });
  function encAct(a) {
    switch (a.t) {
      case 'm': return 'M' + (a.r ? 1 : 0);
      case 'l': return 'L' + a.i;
      case 'x': return 'X' + a.i;
      case 'p': return 'P' + a.i + (a.tg ? '@' + tgTok(a.tg) : '');
      case 's': return 'S' + a.u + '@' + tgTok(a.tg);
      case 'a': return 'A' + a.ids.join('+');
      case 'b': return 'B' + a.pairs.map(x => x[0] + '-' + x[1]).join('+');
      case 'e': return 'E';
      case 'n': return 'N';
    }
    return '?';
  }
  function decAct(t) {
    const k = t[0], r = t.slice(1);
    const num = /^\d+$/;
    switch (k) {
      case 'M': return r === '0' || r === '1' ? { t: 'm', r: +r } : null;
      case 'L': return num.test(r) ? { t: 'l', i: +r } : null;
      case 'X': return num.test(r) ? { t: 'x', i: +r } : null;
      case 'P': { const m = /^(\d+)(?:@(p|u\d+))?$/.exec(r); return m ? { t: 'p', i: +m[1], tg: tokTg(m[2]) } : null; }
      case 'S': { const m = /^(\d+)@(p|u\d+)$/.exec(r); return m ? { t: 's', u: +m[1], tg: tokTg(m[2]) } : null; }
      case 'A': return /^\d+(\+\d+)*$/.test(r) ? { t: 'a', ids: r.split('+').map(Number) } : null;
      case 'B': { if (r === '') return { t: 'b', pairs: [] }; if (!/^\d+-\d+(\+\d+-\d+)*$/.test(r)) return null; return { t: 'b', pairs: r.split('+').map(x => x.split('-').map(Number)) }; }
      case 'E': return r === '' ? { t: 'e' } : null;
    }
    return null;
  }
  function encodeReplay(g, name) {
    const o = g.opts;
    const nm = encodeURIComponent(String(name || '').slice(0, 12)).replace(/\./g, '%2E');
    const head = ['SK' + rulesOf(g), g.seed.toString(36), o.decks.join(''), (o.ai[0] ? o.ai[0][0] : '-') + (o.ai[1] ? o.ai[1][0] : '-'), o.start < 0 ? 'r' : o.start, nm, g.tick.toString(36)];
    let last = 0;
    const acts = g.log.filter(e => e[2].t !== 'n').map(e => { const dt = e[0] - last; last = e[0]; return dt.toString(36) + ':' + e[1] + ':' + encAct(e[2]); });
    return head.join('.') + '.' + acts.join(',');
  }
  function decodeReplayWhy(code) {
    code = String(code || '').trim();
    const pre = /^([A-Z]{2,3})(\d+)\./.exec(code);
    if (!pre) return { err: 'Not a replay code.' };
    if (pre[1] !== 'SK') {
      const sib = { CS: ['conquering-settlers', 'Conquering Settlers'], ST: ['col-strat', 'Col Strat'], SC: ['castle-storm', 'Castle Storm'], CU: ['cultivation-secrets', 'Cultivation Secrets'] }[pre[1]];
      return sib ? { err: 'This is a ' + sib[1] + ' code. Open it in that game.', href: '../' + sib[0] + '/', hrefText: 'Open ' + sib[1] } : { err: 'Unknown replay code.' };
    }
    if (!(+pre[2] >= 2 && +pre[2] <= RULES)) return { err: 'This code is from an older rules version (' + pre[1] + pre[2] + '); it cannot be replayed with ' + VERSION + '.' };
    const f = code.split('.');
    if (f.length !== 8) return { err: 'The code is damaged (wrong number of parts).' };
    try {
      const seed = parseInt(f[1], 36), decks = [f[2].slice(0, 2), f[2].slice(2, 4)];
      if (!isFinite(seed) || !DECK_SIDE[decks[0]] || !DECK_SIDE[decks[1]] || f[2].length !== 4) return { err: 'The code is damaged (deck or seed).' };
      const lv = { e: 'easy', n: 'normal', h: 'hard' }, ai = [lv[f[3][0]] || null, lv[f[3][1]] || null];
      if (f[3].length !== 2) return { err: 'The code is damaged (players).' };
      const start = f[4] === 'r' ? -1 : +f[4];
      if (!(start === -1 || start === 0 || start === 1)) return { err: 'The code is damaged (start).' };
      const end = parseInt(f[6], 36);
      if (!isFinite(end)) return { err: 'The code is damaged (length).' };
      const acts = []; let t = 0;
      if (f[7]) for (const e of f[7].split(',')) {
        const m = /^([0-9a-z]+):([01]):(.+)$/.exec(e); if (!m) return { err: 'The code is damaged (move list).' };
        t += parseInt(m[1], 36); const a = decAct(m[3]); if (!a) return { err: 'The code is damaged (a move).' };
        acts.push([t, +m[2], a]);
      }
      const diff = ai[1] || ai[0] || 'normal';
      return { rp: { rules: +pre[2], seed: seed >>> 0, decks, ai, start, diff, name: decodeURIComponent(f[5]), acts, end } };
    } catch (e) { return { err: 'The code is damaged.' }; }
  }
  function decodeReplay(code) { try { return decodeReplayWhy(code).rp || null; } catch (e) { return null; } }
  function newReplay(rp) {
    return { g: newGame({ rules: rp.rules, seed: rp.seed, decks: rp.decks, ai: rp.ai, difficulty: rp.diff, start: rp.start }), rp, i: 0 };
  }
  function replayTick(r) {
    const g = r.g;
    while (r.i < r.rp.acts.length && r.rp.acts[r.i][0] <= g.tick) { const e = r.rp.acts[r.i++]; if (!apply(g, e[2], e[1])) g.log.push([g.tick, e[1], e[2]]); }
    tick(g);
  }
  // rebuild a saved match from its code: every tick up to the end, then the moves made in that very moment
  function resume(rp) {
    const r = newReplay(rp); let n = 0;
    while (r.g.tick < rp.end && !r.g.over && n++ < 2000000) replayTick(r);
    while (r.i < rp.acts.length && rp.acts[r.i][0] <= r.g.tick) { const e = rp.acts[r.i++]; if (!apply(r.g, e[2], e[1])) r.g.log.push([r.g.tick, e[1], e[2]]); }
    return r;
  }

  // information for the screen
  function secs(g) { return g.tick * DT; }
  function canPlay(g, s, i) {
    const c = g.p[s].hand[i]; if (!c) return 'no card';
    if (g.phase !== 'main' || s !== g.cur) return 'not your turn';
    const card = CARDS[c];
    if (card.t === 'Land') return g.landPlayed ? 'one land per turn' : null;
    if (readyLands(g, s, card.f) < card.c) return 'not enough supply';
    if (card.t === 'Action' && needsTarget(card) && !targetsFor(g, s, card, false).length) return 'no target';
    return null;
  }

  const api = { RULES, VERSION, CODE, TRADE_AT, DECK_SIDE, DECK_NAMES, rulesOf, THINK, handLands, DT, PACE, LIFE, CARDS, DECKS, FACTIONS, SUPPLY, DIFFS, newGame, tick, act, apply, check, score, hash, mulberry32, encodeReplay, decodeReplay, decodeReplayWhy, newReplay, replayTick, resume,
    TURN_TICKS, DECIDE_TICKS, timeLeft, wrap, unwrap, packMove, matchInput,
    actor, targetsFor, needsTarget, canPlay, canAttack, canBlock, readyLands, findUnit, uA, uD, secs, humanSlot, has, aiAction };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
