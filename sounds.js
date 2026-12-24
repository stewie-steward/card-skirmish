/* Sounds of Card Skirmish as data for audio.js (format at the top of that file). Plain names: cards, steel and drums; f_ = Future samurai. */
window.SOUNDS = (function () {
  const n = (f, to, t, v, type, d, q) => ({ w: 'noise', f, to, t, v, type, d, q }), o = (w, f, to, t, v, d) => ({ w, f, to, t, v, d });
  return {
    // cards and the table
    pick: { layers: [o('triangle', 620, 740, .04, .07)], prio: 0 },
    draw: { layers: [n(2600, 1200, .09, .1, 'bandpass')], prio: 0, gap: .1 },
    land: [n(700, 200, .1, .22), o('sine', 196, 0, .3, .14, .03), o('sine', 294, 0, .4, .09, .08)],
    card: [n(2200, 700, .07, .16, 'bandpass'), o('sine', 150, 70, .16, .26, .05), n(500, 160, .1, .14, 'lowpass', .05)],
    cast: [n(900, 3200, .22, .12, 'bandpass'), o('triangle', 440, 660, .24, .1, .06), o('triangle', 880, 0, .3, .05, .2)],
    no: { layers: [o('square', 180, 150, .07, .04), o('square', 150, 120, .09, .04, .09)], gap: .2 },
    turn: { layers: [o('sine', 98, 82, .5, .24), o('triangle', 392, 0, .3, .08, .05), o('triangle', 523, 0, .4, .07, .16)], prio: 2, gap: .6 },
    foe: { layers: [o('sine', 98, 74, .4, .16)], gap: .6 },
    // the fight
    attack: { layers: [o('sawtooth', 147, 0, .22, .07), o('sawtooth', 196, 0, .4, .07, .2), o('sine', 73, 0, .5, .2)], prio: 2, gap: .5 },
    blow: { layers: [n(3600, 5000, .05, .12, 'bandpass', 0, 3), n(1200, 260, .1, .18), o('triangle', 1900, 1500, .07, .03)], gap: .12 },
    shot: { layers: [n(1800, 300, .12, .2), o('sine', 140, 60, .14, .2)], gap: .12 },
    fall: { layers: [n(700, 120, .24, .2), o('sine', 110, 45, .24, .22)], gap: .15 },
    hurt: { layers: [o('sine', 120, 48, .24, .34), n(600, 140, .14, .16)], prio: 2, gap: .25 },
    strike: { layers: [o('sine', 160, 70, .16, .24), n(1400, 400, .1, .14)], gap: .15 },
    f_card: [o('sawtooth', 1200, 240, .1, .04), o('sine', 170, 70, .16, .26, .04), n(3000, 900, .08, .08, 'bandpass')],
    f_land: [o('sine', 220, 0, .34, .13), o('sine', 330, 0, .44, .08, .06), n(1200, 300, .12, .1)],
    f_attack: { layers: [o('sawtooth', 110, 220, .4, .07), o('square', 440, 0, .08, .03, .1), o('square', 440, 0, .08, .03, .24), o('sine', 65, 0, .5, .2)], prio: 2, gap: .5 },
    f_blow: { layers: [o('sawtooth', 1500, 300, .1, .06), n(4200, 1400, .08, .12, 'bandpass')], gap: .12 },
    f_shot: { layers: [o('square', 1300, 220, .13, .06), n(2600, 500, .1, .13)], gap: .12 },
    // the end
    win: { layers: [[392, 0], [494, .13], [587, .26], [784, .4]].map(([f, d]) => o('triangle', f, 0, .5, .13, d)).concat([o('sine', 98, 0, .9, .2, .4)]), prio: 2 },
    lose: { layers: [o('triangle', 294, 0, .45, .14), o('triangle', 247, 0, .45, .14, .32), o('triangle', 196, 0, 1, .15, .64), o('sine', 65, 40, 1.2, .2, .1)], prio: 2 }
  };
})();
