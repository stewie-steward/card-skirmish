# Card Skirmish

A card duel for the browser, in a futuristic samurai world: two ready-made 40-card decks, one against the computer. Made for phones (iPhone home-screen app too) and desktop. No installation, no accounts.

**Play:** https://stewie-steward.github.io/card-skirmish/

**Theme:** Settings > Video: Future samurai (default, plasma katana and neon on a rainy night), Samurai (a Sengoku battlefield in the late afternoon sun, the Samurai Empire against a Ming-style dynasty), Oil painting or Retro. In Samurai and Future samurai the units stand on the battlefield as figures; the rules and card names are the same in every theme.

## How to play
Bring the opponent from 20 life to 0, or make them unable to draw.

- **Start:** shuffle, draw 7 cards. You may change the hand once. The new hand has as many lands as your deck has on average, or one more (16 lands in 40 cards: 3 or 4). The starting player is random and skips the draw on turn 1.
- **Your turn:** your lands and units ready up, you draw 1 card, play at most 1 land, deploy units and play actions, then attack. Tap **End turn** when you are done, or **Reset** to take the whole turn back.
- **First match:** short hints explain land, units, attack and block at the moment you can use them. Settings > Game > Hints switches them off, or on again for one match.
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

Each deck: 16 lands, 6 unit types x3, 2 actions x3 (40 cards). Each side has a second deck (Settings, Game): *Samurai, sky* drops the tanks for one more gunship, railgun and fighter; *Dragon, iron* drops the jets for one more tank, arsenal and colossus.

**Spare lands:** with six lands on the table, a land in the hand can be traded for a new card, once a turn.

## Multiplayer
Two players against each other, each on their own device, when the game is opened from a play hub. Each picks a deck; who starts is drawn at random. The page shows the match from your side.

- 90 seconds for a turn, 30 seconds for the first hand and for blocks. The last 20 seconds are shown. When the time is up the hand is kept, nothing blocks and the turn ends.
- Nothing can be taken back, so there is no Reset. Ending a turn with moves left, or blocking nothing, asks for a second tap.
- Leaving the match (menu button) gives it to the other player.
- The other hand is never shown during the match. What travels over the network is only lightly scrambled: this keeps honest players honest and is no protection against someone who digs into the code.
- A match is not saved and does not count for the leaderboard.

## Computer opponent
Easy plays at random. Normal plays by simple rules (trades, safe attacks, blocks). Hard thinks its turn through: for each possible move it plays the match on a few turns, ten times, and takes the move that did best on average. In these trials all hidden cards are dealt at random from the two deck lists, so it knows no more than a person at the table. No level sees your hand or gets extra cards. Scores are multiplied by 0.6, 1 or 1.4.

## Score, leaderboard, replays
Score = 10 per damage dealt (max 200) + for a win 500, 20 per life left and 15 per turn under 30, times the difficulty factor. The best 20 games are kept on your device with a replay code. Paste a code under Settings > Replay, or tap the play button in the leaderboard. A running game is saved all the time (**Continue**).

Rules 4 (code `SK4`) brought the trade of spare lands and the second decks. Rules 3 (code `SK3`) brought the new starting hand and the planning hard level. Matches and codes of rules 2 (`SK2`) still work: they go on under the rules they were started with.

## Sound
Cards, blows, turns and the end of a match have sounds, made in the browser without files. The loudspeaker button switches them off, Settings > Audio sets the volume.

## Run it yourself
Plain files, no build step: open `index.html` through any static web server. Rules live in `sim.js` and run in node: `node test/rules.js`, `node test/match.js`, `node test/balance.js`.

To look at the pictures without playing: `index.html?demo` shows every card, figure, icon and effect, `index.html?demo=scene` one fixed moment of a match (`&theme=future`, `samurai`, `painted` or `classic`).

## Art
Retro: the unit pictures are original concept renders; land and action pictures are drawn in code (`art.js`). Oil painting, Samurai and Future samurai use original renders in `assets/` (`scene.js` fits the painted battlefield to the screen and draws light, weather and effects).

## Development

This repository is a mirror: the game is developed elsewhere and published here as full source, so changes made directly here are not kept.

No build step: serve the folder and open it (`python3 -m http.server`). Tests run with Node:

```sh
node test/rules.js
node test/match.js
```
