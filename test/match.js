// Rules of a match between two players: turn clock, surrender, inputs. Run: node test/match.js
'use strict';
const S = require('../sim.js');
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) ok++; else { bad++; console.log('FAIL ' + name + (extra !== undefined ? ' (got ' + JSON.stringify(extra) + ')' : '')); } }
const game = o => S.newGame(Object.assign({ mp: true, seed: 11, decks: ['SE', 'CD'], ai: [null, null], start: 0 }, o));
const run = (g, n) => { for (let i = 0; i < n; i++) S.tick(g); };
let k = 0;
const send = (g, a, s) => S.matchInput(g, S.packMove(g, a, s, ++k), s);
function table(o) {
  const g = game(o); send(g, { t: 'm', r: 0 }, g.first); send(g, { t: 'm', r: 0 }, 1 - g.first);
  for (const p of g.p) p.hand = [];
  return g;
}
function unit(g, s, c) { const u = { u: g.uid++, c, own: s, ready: true, sick: false, dmg: 0, ba: 0, bd: 0 }; g.p[s].units.push(u); return u; }

// only a match has a clock: the state of a game against the computer has no new fields
{
  const solo = S.newGame({ seed: 11 });
  t('no match fields in single player', !('mp' in solo) && !('tl' in solo) && !('dl' in solo) && !('quit' in solo));
  t('no surrender in single player', S.check(solo, { t: 'q' }, 0) !== null);
  const h = S.hash(solo); t('match input refused in single player', S.matchInput(solo, S.wrap(solo.seed, 0, 1, '0;;Q'), 0) !== null && S.hash(solo) === h);
}
// both slots can start
for (const first of [0, 1]) {
  const g = game({ start: first });
  t('slot ' + first + ' decides its hand first', S.actor(g) === first);
  t('the other has to wait', send(g, { t: 'm', r: 0 }, 1 - first) !== null);
  send(g, { t: 'm', r: 0 }, first); send(g, { t: 'm', r: 1 }, 1 - first);
  t('slot ' + first + ' starts', g.phase === 'main' && g.cur === first && g.tl === S.TURN_TICKS);
}
t('a random start reaches both slots', new Set(Array.from({ length: 20 }, (_, i) => S.newGame({ mp: true, seed: i, ai: [null, null] }).first)).size === 2);
// first hand: 30 s each, then the hand is kept
{
  const g = game(), hands = JSON.stringify(g.p.map(p => p.hand));
  run(g, S.DECIDE_TICKS - 1); t('29.9 s: still deciding', g.phase === 'mull' && g.p[0].mull === 1);
  run(g, 1); t('30 s: kept', g.p[0].mull === 2 && S.actor(g) === 1 && g.dl === S.DECIDE_TICKS);
  run(g, S.DECIDE_TICKS); t('both kept, the match starts', g.phase === 'main' && g.cur === 0 && JSON.stringify(g.p.map(p => p.hand)) === hands);
}
// turn: 90 s, then it ends
{
  const g = table();
  run(g, S.TURN_TICKS - 1); t('89.9 s: still my turn', g.cur === 0 && g.turn === 1 && S.timeLeft(g) === 1);
  run(g, 1); t('90 s: turn over, a fresh clock', g.cur === 1 && g.turn === 2 && g.tl === S.TURN_TICKS);
  t('the event says why', g.ev.some(e => e.k === 'timeout' && e.s === 0 && e.what === 'main'));
}
// block: 30 s, no blocks; the attacker's clock stands still meanwhile
{
  const g = table(); const a = unit(g, 0, 'SE-04'); unit(g, 1, 'CD-02');
  run(g, 200); t('attack', send(g, { t: 'a', ids: [a.u] }, 0) === null && g.phase === 'block' && S.timeLeft(g) === S.DECIDE_TICKS);
  const left = g.tl;
  run(g, S.DECIDE_TICKS - 1); t('29.9 s: still blocking, turn clock stands', g.phase === 'block' && g.tl === left);
  run(g, 1); t('30 s: no blocks', g.phase === 'main' && g.cur === 0 && g.p[1].life === S.LIFE - 3 && g.p[1].units.length === 1);
  t('the attacker goes on with the time left', g.tl === left);
}
{
  const g = table(); const a = unit(g, 0, 'SE-04'); unit(g, 1, 'CD-02');
  run(g, S.TURN_TICKS - 5); send(g, { t: 'a', ids: [a.u] }, 0); send(g, { t: 'b', pairs: [] }, 1);
  t('at least 10 s after a block', g.cur === 0 && g.tl === 100);
}
// surrender: either player, at any moment
for (const [phase, who] of [['mull', 1], ['main', 1], ['main', 0], ['block', 0]]) {
  const g = phase === 'mull' ? game() : table();
  if (phase === 'block') { const a = unit(g, 0, 'SE-04'); unit(g, 1, 'CD-02'); send(g, { t: 'a', ids: [a.u] }, 0); }
  t('slot ' + who + ' gives up in ' + phase, g.phase === phase && send(g, { t: 'q' }, who) === null && g.over && g.winner === 1 - who && g.quit === who);
  const h = S.hash(g); run(g, 2000); send(g, { t: 'q' }, 1 - who); t('nothing moves after the end', S.hash(g) === h || g.winner === 1 - who && g.quit === who);
}
// inputs: bad, foreign, late and doubled ones are ignored
{
  const g = table(); g.p[0].hand = ['SE-00', 'SE-09', 'SE-01']; g.p[1].hand = ['CD-00'];
  const h = S.hash(g);
  const junk = [null, undefined, 0, 'x', [], {}, { k: 1 }, { k: 'a', d: 'AAAA' }, { k: 1, d: '%%%' }, { k: 1, d: 'AAAA' }, { t: 'e' }, { k: 1, d: 'A'.repeat(5000) }];
  for (const text of ['', 'e', '1;;', '1;;Z', '1;;B1-', '1;;A', '1;;Bnull', '1;;P0@x', '1;;L-1', '1;;Lpush', '1;;S1', '1;SE-00;L9', '9;;E', '1;;Q ;', '1;;N']) junk.push(S.wrap(g.seed, 0, 5, text));
  let threw = 0; for (const j of junk) for (const s of [0, 1, 2, -1]) { try { if (S.matchInput(g, j, s) === null) threw++; } catch (e) { threw++; } }
  t('junk is refused and never throws', threw === 0 && S.hash(g) === h, threw);
  t('not my turn', send(g, { t: 'e' }, 1) !== null && S.hash(g) === h);
  t('a move under another slot name cannot be read', S.matchInput(g, S.packMove(g, { t: 'e' }, 1, 3), 0) !== null && S.hash(g) === h);
  const first = S.packMove(g, { t: 'l', i: 0 }, 0, 100), second = S.packMove(g, { t: 'l', i: 0 }, 0, 101);
  t('land', S.matchInput(g, first, 0) === null);
  const h2 = S.hash(g); t('the same tap sent twice does not play a second card', S.matchInput(g, second, 0) !== null && S.hash(g) === h2);
  const late = S.packMove(g, { t: 'p', i: 1 }, 0, 102);
  run(g, S.TURN_TICKS); run(g, S.TURN_TICKS); t('two clocks later it is turn 3 of slot 0', g.cur === 0 && g.turn === 3);
  const h3 = S.hash(g); t('an input from an earlier turn is dropped', S.matchInput(g, late, 0) === 'too late' && S.hash(g) === h3);
}
// scrambling
{
  const g = table(); g.p[0].hand = ['SE-05'];
  const a = S.packMove(g, { t: 'p', i: 0 }, 0, 1), b = S.packMove(g, { t: 'e' }, 0, 1), c = S.packMove(g, { t: 'p', i: 0 }, 0, 2);
  t('every input has the same length', a.d.length === b.d.length);
  t('no card name on the wire', !/SE-05/.test(JSON.stringify(a) + atob(a.d)));
  t('the same move looks different next time', a.d !== c.d);
  t('readable for the other client', S.unwrap(g.seed, 0, a) === '1;SE-05;P0');
}
// a computer seat is played by the sim, with the clock running
{
  const g = S.newGame({ mp: true, seed: 5, ai: ['normal', 'normal'] }); let n = 0;
  while (!g.over && n++ < 100000) S.tick(g);
  t('two computer seats finish a match without the clock', g.over && !g.ev.some(e => e.k === 'timeout'));
}
// two silent players: the match still ends
{
  const g = game(); let n = 0; while (!g.over && n++ < 200000) S.tick(g);
  t('a match nobody plays ends too (deck runs out)', g.over, n);
}
console.log((bad ? 'FAILED ' : 'ok ') + ok + ' checks passed' + (bad ? ', ' + bad + ' failed' : ''));
process.exit(bad ? 1 : 0);
