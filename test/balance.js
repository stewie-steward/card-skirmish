// Bot against bot: win rates by deck, by starting player and by difficulty, game length.
// usage: node test/balance.js [games per pairing]
'use strict';
const S = require('../sim.js');
const N = +process.argv[2] || 100;
function play(seed, decks, ai, start) {
  const g = S.newGame({ seed, decks, ai, start });
  let n = 0;
  while (!g.over && n++ < 200000) S.tick(g);
  if (!g.over) throw new Error('game did not end, seed ' + seed);
  return g;
}
function run(title, decks, ai) {
  let w0 = 0, wFirst = 0, turns = 0, over = 0, life = 0;
  const lens = [];
  for (let i = 0; i < N; i++) {
    const start = i % 2, g = play(1000 + i, decks, ai, start);
    if (g.winner === 0) w0++;
    if (g.winner === g.first) wFirst++;
    turns += g.ts[0] + g.ts[1]; lens.push(g.ts[0] + g.ts[1]);
    life += g.p[g.winner].life;
  }
  lens.sort((a, b) => a - b);
  console.log(title.padEnd(34) + 'slot0 wins ' + (100 * w0 / N).toFixed(0).padStart(3) + '%  first player wins ' + (100 * wFirst / N).toFixed(0).padStart(3) + '%  avg turns/player ' + (turns / N / 2).toFixed(1) + ' (median ' + lens[N >> 1] / 2 + ')  avg winner life ' + (life / N).toFixed(1));
  return { w0 };
}
console.log('games per row: ' + N);
run('SE vs CD, normal vs normal', ['SE', 'CD'], ['normal', 'normal']);
run('SE vs SE, normal mirror', ['SE', 'SE'], ['normal', 'normal']);
run('CD vs CD, normal mirror', ['CD', 'CD'], ['normal', 'normal']);
run('SE vs CD, hard vs hard', ['SE', 'CD'], ['hard', 'hard']);
console.log('-- strength ladder (same deck, slot 0 is the first named level)');
run('SE: hard vs normal', ['SE', 'SE'], ['hard', 'normal']);
run('SE: normal vs easy', ['SE', 'SE'], ['normal', 'easy']);
run('CD: hard vs normal', ['CD', 'CD'], ['hard', 'normal']);
run('CD: normal vs easy', ['CD', 'CD'], ['normal', 'easy']);
run('SE easy vs CD easy', ['SE', 'CD'], ['easy', 'easy']);
