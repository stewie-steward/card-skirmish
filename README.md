# Card Skirmish

A card duel for the browser, in a futuristic samurai world: two ready-made 40-card decks, one against the computer. Made for phones (iPhone home-screen app too) and desktop. No installation, no accounts.

**Play:** https://stewie-steward.github.io/card-skirmish/

**Theme:** Settings > Video: Future samurai (default, plasma katana and neon on a rainy night), Samurai (a Sengoku battlefield in the late afternoon sun, the Samurai Empire against a Ming-style dynasty), Oil painting or Retro. In Samurai and Future samurai the units stand on the battlefield as figures; the rules and card names are the same in every theme.

## How to play
Bring the opponent from 20 life to 0, or make them unable to draw.

- **Start:** shuffle, draw 7 cards. If your hand has 0, 1, 6 or 7 lands you may draw a fresh 7, once. The starting player is random and skips the draw on turn 1.
- **Your turn:** your lands and units ready up, you draw 1 card, play at most 1 land, deploy units and play actions, then attack. Tap **End turn** when you are done.
- **Supply:** every land gives 1 supply of its faction. Paying a cost exhausts that many lands (they ready again on your next turn).
- **Units** have attack / defence. A new unit cannot attack until your next turn (**Charge**: at once).
- **Attack:** drag your units up to the enemy (or tap them, then **Attack**). Attackers exhaust. Each ready defender may block one attacker (one blocker per attacker). Unblocked attackers hit the player. A unit that takes damage equal to its defence is destroyed. Damage stays on a unit until it is destroyed (an until-end-of-turn bonus that kept it alive leaves it with 1 defence).
- **Actions** are played on your own turn, then discarded.
- Tap a card for details, or press and hold any card on the table.

### Keywords
| | |
|---|---|
| **Air** | can only be blocked by Air or Anti-air units |
| **Anti-air** | can block Air units |
| **Charge** | can attack the turn it arrives |
| **Snipe** | exhaust to deal 1 damage to a unit or the opponent (not on the turn it arrives) |
| **Deploy** | happens when the unit arrives (Heavenly Arsenal: up to one unit takes 2 damage) |

### Decks
| Samurai Empire | cost | A/D | | Celestial Dragon Dynasty | cost | A/D |
|---|---|---|---|---|---|---|
| Yumi Archer, Anti-air | 1 | 1/1 | | Phoenix Sentinel, Anti-air | 1 | 1/2 |
| Plasma Samurai, Charge | 2 | 2/2 | | Imperial Guard | 2 | 2/3 |
| Hayate Gunship, Air | 3 | 2/2 | | Celestial Jet, Air | 3 | 3/2 |
| Tetsu-O Tank | 3 | 3/4 | | Dragon Tank | 3 | 4/3 |
| Tetsuryu Railgun, Snipe | 4 | 2/3 | | Heavenly Arsenal, Anti-air, Deploy | 4 | 2/3 |
| Hayabusa Fighter, Air | 5 | 4/4 | | Jade Colossus | 5 | 5/5 |
| Code of Bushido: your units get +1/+1 until end of turn | 2 | | | Propaganda: take control of an enemy unit with cost 3 or less until end of turn, ready it | 3 | |
| Air Strike: 3 damage to a unit | 3 | | | Artillery Barrage: 2 damage to every unit without Air (yours too) | 4 | |

Each deck: 16 lands, 6 unit types x3, 2 actions x3 (40 cards).

## Computer opponent
Easy plays at random. Normal plays by simple rules (trades, safe attacks, blocks). Hard tries every set of attackers and blockers against a copy of the table. It does not see your hand and has no bonuses. Scores are multiplied by 0.6, 1 or 1.4.

## Score, leaderboard, replays
Score = 10 per damage dealt (max 200) + for a win 500, 20 per life left and 15 per turn under 30, times the difficulty factor. The best 20 games are kept on your device with a replay code. Paste a code under Settings > Replay, or tap the play button in the leaderboard. A running game is saved when you leave the page (**Continue**).

## Run it yourself
Plain files, no build step: open `index.html` through any static web server. Rules live in `sim.js` and run in node: `node test/rules.js`, `node test/balance.js`.

## Art
Retro: the unit pictures are original concept renders; land and action pictures are drawn in code (`art.js`). Oil painting, Samurai and Future samurai use original renders in `assets/` (`scene.js` fits the painted battlefield to the screen and draws light, weather and effects).
