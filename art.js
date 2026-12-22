/* Card Skirmish art: faction symbols and the drawn pictures for lands and actions (SVG, no files).
   Unit pictures are small JPEGs in assets/art. Render-only: nothing here touches the rules. */
(function (root) {
  'use strict';
  const COL = { SE: '#9d1f27', CD: '#a8740c' }, GOLD = '#f2cf6b';
  const UNIT_IMG = 'SE-01 SE-02 SE-03 SE-04 SE-05 SE-06 SE-08 CD-01 CD-02 CD-03 CD-04 CD-05 CD-06'.split(' ');

  // ----- faction symbol: round badge, radius 10 around (0,0) -----
  function emblem(f) {
    if (f === 'SE') {   // cherry blossom crest
      const petal = 'M0 .8C-2.2 2.6-5 6-2 8.4L0 6L2 8.4C5 6 2.2 2.6 0 .8Z';
      let s = '';
      for (let i = 0; i < 5; i++) s += `<path d="${petal}" transform="rotate(${i * 72})" fill="${GOLD}"/>`;
      return s + `<circle r="2.3" fill="${GOLD}"/><circle r="1.1" fill="${COL.SE}"/>`;
    }
    // flaming pearl of the imperial dragon
    return `<path d="M-6.4 .6C-7.2 -3.4-5.4 -5.4-4.6 -6.6C-4.4 -4.4-3.4 -3.8-2.6 -3.6C-3.4 -6-1.4 -7.4 .6 -8.6C0 -6 2.2 -5.4 2.8 -3.6C3.6 -4 4.4 -4.8 4.6 -6.4C6 -4.8 7.2 -2.6 6.4 .6C5.4 9-5.4 9-6.4 .6Z" fill="${GOLD}"/>` +
      `<circle cy="1.6" r="3.9" fill="${COL.CD}"/><circle cy="1.6" r="2.5" fill="${GOLD}"/>`;
  }
  function symbol(f, size) {
    const c = COL[f];
    return `<svg class="sym" width="${size}" height="${size}" viewBox="-10.5 -10.5 21 21" aria-hidden="true"><circle r="9.6" fill="${c}" stroke="${GOLD}" stroke-width=".9"/>${emblem(f)}</svg>`;
  }
  // the cost badge shows the emblem faintly behind the number
  function badge(f, cost, size) {
    const c = COL[f];
    return `<svg class="sym" width="${size}" height="${size}" viewBox="-10.5 -10.5 21 21" aria-hidden="true"><circle r="9.6" fill="${c}" stroke="${GOLD}" stroke-width=".9"/><g opacity=".5">${emblem(f)}</g><circle r="7" fill="${c}" opacity=".55"/>` +
      `<text y="4.1" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" stroke="${c}" stroke-width="1.1" paint-order="stroke" font-family="system-ui,sans-serif">${cost}</text></svg>`;
  }

  // ----- scene helpers (viewBox 0 0 384 288) -----
  function sky(id, stops) { return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map((s, i) => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('')}</linearGradient></defs><rect width="384" height="288" fill="url(#${id})"/>`; }
  function hills(col, y, amp, seed, w) {
    let d = `M0 288L0 ${y}`; const n = 8;
    for (let i = 1; i <= n; i++) { const x = i * 384 / n, yy = y - amp * (((i * seed) % 5) / 4 - .3); d += `L${x - 24} ${yy - amp * .35}L${x} ${yy + (i % 2 ? 4 : -6)}`; }
    return `<path d="${d}L384 288Z" fill="${col}"/>`;
  }
  function roof(cx, y, w, h, col) { return `<path d="M${cx - w} ${y + h}Q${cx - w * .55} ${y + h * .95} ${cx - w * .3} ${y + h * .45}L${cx} ${y}L${cx + w * .3} ${y + h * .45}Q${cx + w * .55} ${y + h * .95} ${cx + w} ${y + h}Q${cx} ${y + h * .72} ${cx - w} ${y + h}Z" fill="${col}"/>`; }
  function pagoda(cx, base, w, tiers, body, rf, glow) {
    let s = '', y = base;
    for (let i = 0; i < tiers; i++) {
      const tw = w * (1 - i * .15), th = w * .19;
      s += `<rect x="${cx - tw * .62}" y="${y - th}" width="${tw * 1.24}" height="${th}" fill="${body}"/>`;
      if (glow) s += `<rect x="${cx - tw * .18}" y="${y - th * .85}" width="${tw * .36}" height="${th * .6}" fill="${glow}"/>`;
      s += roof(cx, y - th - w * .12, tw, w * .16, rf);
      y -= th + w * .11;
    }
    return s + `<rect x="${cx - 1.2}" y="${y - w * .22}" width="2.4" height="${w * .22}" fill="${rf}"/>`;
  }
  function sun(cx, cy, r, col, glow) { return `<circle cx="${cx}" cy="${cy}" r="${r * 1.7}" fill="${glow}" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="${r * 1.3}" fill="${glow}" opacity=".3"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>`; }
  function stars(n, seed) { let s = ''; for (let i = 0; i < n; i++) { const x = (i * 97 + seed * 31) % 384, y = (i * 53 + seed * 17) % 150; s += `<circle cx="${x}" cy="${y}" r="${i % 4 ? .8 : 1.5}" fill="#fff" opacity="${.5 + (i % 3) * .2}"/>`; } return s; }
  function tree(x, y, s, col) {
    let b = '';
    [[0, -34, 20], [-16, -22, 17], [15, -24, 17], [-6, -44, 14], [8, -40, 14]].forEach(c => { b += `<circle cx="${x + c[0] * s}" cy="${y + c[1] * s}" r="${c[2] * s}" fill="${col}"/>`; });
    return `<path d="M${x - 3 * s} ${y}Q${x} ${y - 20 * s} ${x - 1 * s} ${y - 30 * s}L${x + 3 * s} ${y - 30 * s}Q${x + 2 * s} ${y - 18 * s} ${x + 4 * s} ${y}Z" fill="#2a1a18"/>` + b;
  }
  function lantern(x, y, s, col) { return `<line x1="${x}" y1="${y - 16 * s}" x2="${x}" y2="${y - 8 * s}" stroke="#222" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="${14 * s}" fill="${col}" opacity=".28"/><ellipse cx="${x}" cy="${y}" rx="${5 * s}" ry="${7 * s}" fill="${col}"/><rect x="${x - 3 * s}" y="${y - 8 * s}" width="${6 * s}" height="${2 * s}" fill="#222"/>`; }
  function house(x, y, w, h, body, rf, lit) { return `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${body}"/>` + roof(x + w / 2, y - h - w * .22, w * .75, w * .28, rf) + (lit ? `<rect x="${x + w * .3}" y="${y - h * .6}" width="${w * .18}" height="${h * .3}" fill="${lit}"/><rect x="${x + w * .58}" y="${y - h * .6}" width="${w * .18}" height="${h * .3}" fill="${lit}"/>` : ''); }

  const SCENES = {
    'SE-00'() {   // Shogun Castle at sunset
      return sky('sg0', [[0, '#3b0d24'], [.45, '#9d2a2e'], [.8, '#f08a3a'], [1, '#ffd27a']]) + sun(250, 150, 34, '#ffe9a8', '#ff9a4a') + hills('#3a1626', 190, 40, 3) + hills('#241020', 222, 26, 7) +
        `<path d="M60 262L120 232L276 232L330 262Z" fill="#1a0e18"/>` + `<rect x="130" y="200" width="140" height="34" fill="#2a1626"/>` +
        pagoda(200, 202, 100, 3, '#2a1626', '#12080f', '#6fe3ff') + `<path d="M120 232L120 252M150 232L150 256M250 232L250 256M280 232L280 252" stroke="#12080f" stroke-width="4"/>` +
        `<circle cx="200" cy="224" r="3" fill="#6fe3ff"/>` + `<rect x="0" y="262" width="384" height="26" fill="#120810"/>`;
    },
    'SE-09'() {   // Sakura District
      let s = sky('sg9', [[0, '#f6d0dc'], [.6, '#fbe7e1'], [1, '#fff3de']]) + hills('#d9a7b4', 180, 22, 5) +
        `<rect x="0" y="236" width="384" height="52" fill="#c9a08f"/><rect x="0" y="246" width="384" height="42" fill="#b88a7a"/>`;
      s += `<g fill="#8f1d24"><rect x="150" y="150" width="8" height="90"/><rect x="226" y="150" width="8" height="90"/><rect x="136" y="150" width="112" height="9"/><rect x="144" y="166" width="96" height="6"/></g><path d="M130 148Q192 128 254 148L250 152Q192 138 134 152Z" fill="#2a1a18"/>`;
      s += tree(60, 244, 1.5, '#f19db8') + tree(322, 246, 1.6, '#f4a9c1') + tree(108, 250, 1, '#e98aa8') + tree(280, 252, 1, '#e98aa8');
      s += lantern(30, 150, 1.2, '#ff5a4a') + lantern(354, 150, 1.2, '#ff5a4a') + lantern(110, 180, .8, '#ff7a5a') + lantern(276, 180, .8, '#ff7a5a');
      for (let i = 0; i < 26; i++) s += `<ellipse cx="${(i * 71) % 384}" cy="${(i * 43) % 260}" rx="3" ry="1.8" fill="#f5a3be" opacity=".8" transform="rotate(${i * 40} ${(i * 71) % 384} ${(i * 43) % 260})"/>`;
      return s;
    },
    'SE-10'() {   // Moonlit Village
      let s = sky('sg10', [[0, '#050a22'], [.6, '#16295c'], [1, '#2c3f7a']]) + stars(40, 3) + sun(270, 80, 30, '#f4f1dc', '#9fb6ff') + hills('#0e1a3c', 190, 44, 4) + hills('#091226', 222, 24, 2);
      s += house(30, 262, 54, 36, '#0b1430', '#060b1c', '#ffc866') + house(98, 268, 44, 30, '#0b1430', '#060b1c', '#ffc866') + house(250, 264, 60, 38, '#0b1430', '#060b1c', '#ffc866') + house(324, 268, 44, 30, '#0b1430', '#060b1c', '#ffc866');
      s += `<rect x="176" y="150" width="30" height="116" fill="#0b1430"/><rect x="183" y="160" width="16" height="96" fill="#5fe0ff" opacity=".85"/><circle cx="191" cy="146" r="12" fill="#5fe0ff" opacity=".35"/><circle cx="191" cy="146" r="6" fill="#bdf4ff"/>`;
      return s + `<rect x="0" y="266" width="384" height="22" fill="#060b1c"/>`;
    },
    'CD-00'() {   // Imperial City
      let s = sky('cg0', [[0, '#2c2060'], [.4, '#c3596a'], [.75, '#ffb85c'], [1, '#ffe3a0']]) + sun(192, 170, 40, '#fff1c0', '#ffd27a') + hills('#5a3a5a', 196, 30, 3);
      s += pagoda(100, 250, 70, 4, '#7a1c24', '#d9a521') + pagoda(290, 250, 70, 4, '#7a1c24', '#d9a521') + pagoda(192, 250, 108, 5, '#8f1d24', '#f2cf6b', '#ffe9a8');
      s += `<rect x="0" y="250" width="384" height="38" fill="#4a1a2a"/><path d="M0 250H384" stroke="#f2cf6b" stroke-width="3"/>`;
      for (let i = 0; i < 9; i++) s += `<rect x="${20 + i * 42}" y="258" width="6" height="22" fill="#f2cf6b" opacity=".7"/>`;
      return s;
    },
    'CD-09'() {   // Jade Palace
      let s = sky('cg9', [[0, '#0f3a3a'], [.5, '#2e8a7a'], [1, '#bfe9d0']]) + hills('#1d5a54', 180, 34, 4) + sun(300, 70, 22, '#fff3c8', '#d5ffe8');
      s += `<path d="M96 262L128 226L256 226L288 262Z" fill="#e6efe0"/><path d="M110 262L136 236L248 236L274 262Z" fill="#cfdccf"/>`;
      s += `<rect x="130" y="170" width="124" height="58" fill="#8f1d24"/>` + roof(192, 126, 108, 34, '#1f8f78') + roof(192, 152, 128, 36, '#17725f') + roof(192, 100, 52, 24, '#1f8f78');
      s += `<rect x="176" y="190" width="32" height="38" fill="#2a0c10"/><rect x="146" y="184" width="14" height="22" fill="#f2cf6b"/><rect x="224" y="184" width="14" height="22" fill="#f2cf6b"/>`;
      s += lantern(112, 200, 1, '#ffd36a') + lantern(272, 200, 1, '#ffd36a') + `<rect x="0" y="262" width="384" height="26" fill="#123c36"/>`;
      return s;
    },
    'CD-10'() {   // Cliffside Temple
      let s = sky('cg10', [[0, '#2a3f7a'], [.55, '#ef8e6a'], [1, '#ffd89a']]) + sun(90, 120, 26, '#fff0c4', '#ffb878');
      s += `<ellipse cx="300" cy="90" rx="60" ry="14" fill="#fff" opacity=".35"/><ellipse cx="60" cy="190" rx="70" ry="12" fill="#fff" opacity=".3"/>`;
      s += `<path d="M120 288L150 200L160 150L230 140L300 150L330 210L384 230L384 288Z" fill="#3a2e3a"/><path d="M200 288L230 200L240 148L300 150L330 210L384 230L384 288Z" fill="#2a2030"/>`;
      s += pagoda(232, 142, 70, 3, '#8f1d24', '#2a1a2a') + `<rect x="0" y="224" width="130" height="8" fill="#5a3a2a" transform="rotate(-3 0 224)"/>` +
        `<path d="M0 232L130 206" stroke="#3a2a22" stroke-width="5"/><path d="M0 250L120 214" stroke="#3a2a22" stroke-width="3"/>` +
        `<rect x="292" y="104" width="2" height="38" fill="#222"/><path d="M280 108Q293 90 306 108Z" fill="#cfe9ff"/><circle cx="293" cy="108" r="2" fill="#6fe3ff"/>` + hills('#1a1426', 262, 16, 6);
      return s;
    },
    'SE-07'() {   // Code of Bushido: the blade
      let s = sky('sg7', [[0, '#1a0510'], [.6, '#5d1020'], [1, '#a82a2a']]) + sun(192, 150, 62, '#ffd9a0', '#ff7a4a');
      s += `<path d="M184 18L200 18L204 220L180 220Z" fill="#dff8ff"/><path d="M192 18L200 18L204 220L192 220Z" fill="#9fe8ff"/><path d="M192 18L192 220" stroke="#5fd0ff" stroke-width="1.5"/>` +
        `<rect x="172" y="220" width="40" height="8" fill="#f2cf6b"/><rect x="186" y="228" width="12" height="52" fill="#1a1a22"/><path d="M186 234L198 240M186 246L198 252M186 258L198 264" stroke="#9d1f27" stroke-width="2"/>`;
      s += `<circle cx="192" cy="130" r="120" fill="none" stroke="#5fd0ff" stroke-width="1" opacity=".25"/>`;
      for (let i = 0; i < 18; i++) s += `<ellipse cx="${(i * 83) % 384}" cy="${(i * 47) % 280}" rx="3.4" ry="2" fill="#f5a3be" opacity=".8" transform="rotate(${i * 50} ${(i * 83) % 384} ${(i * 47) % 280})"/>`;
      return s;
    },
    'CD-07'() {   // Propaganda: loudspeaker over a crowd
      let s = sky('cg7', [[0, '#3a0c18'], [.5, '#8f1d24'], [1, '#d9a521']]) + `<g opacity=".18" stroke="#ffe9a8" stroke-width="3"><path d="M192 288L0 150M192 288L384 150M192 288L100 0M192 288L284 0M192 288L192 0"/></g>`;
      s += `<path d="M120 150L190 110L190 200L120 170Z" fill="#f2cf6b"/><rect x="92" y="148" width="32" height="24" fill="#c28a10"/><path d="M190 110Q214 154 190 200L204 206Q238 154 204 104Z" fill="#ffe9a8"/>`;
      for (let i = 1; i <= 4; i++) s += `<path d="M${214 + i * 24} ${154 - i * 24}Q${244 + i * 26} 154 ${214 + i * 24} ${154 + i * 24}" fill="none" stroke="#ffe9a8" stroke-width="${5 - i * .8}" opacity="${1 - i * .2}"/>`;
      s += `<rect x="40" y="120" width="3" height="110" fill="#2a1a18"/><path d="M43 124H100L88 142L100 160H43Z" fill="#8f1d24" stroke="#f2cf6b" stroke-width="2"/>`;
      for (let i = 0; i < 14; i++) { const x = 8 + i * 28; s += `<circle cx="${x}" cy="${252 - (i % 3) * 6}" r="9" fill="#1d0a10"/><path d="M${x - 13} 288Q${x} ${252 - (i % 3) * 6} ${x + 13} 288Z" fill="#1d0a10"/>`; }
      return s;
    },
    'CD-08'() {   // Artillery Barrage
      let s = sky('cg8', [[0, '#1a1228'], [.55, '#7a2a3a'], [1, '#f09a4a']]) + hills('#201424', 214, 26, 4);
      for (let i = 0; i < 7; i++) { const x = 40 + i * 52, y = 30 + (i * 37) % 80; s += `<line x1="${x - 40}" y1="${y - 50}" x2="${x}" y2="${y}" stroke="#ffd27a" stroke-width="2.4" opacity=".7"/><circle cx="${x}" cy="${y}" r="5" fill="#fff6c8"/><circle cx="${x}" cy="${y}" r="11" fill="#ffb04a" opacity=".4"/>`; }
      [[80, 232], [200, 240], [300, 230]].forEach(b => { s += `<circle cx="${b[0]}" cy="${b[1]}" r="30" fill="#ff8a3a" opacity=".45"/><circle cx="${b[0]}" cy="${b[1]}" r="17" fill="#ffd27a"/><circle cx="${b[0]}" cy="${b[1]}" r="8" fill="#fff"/>`; });
      s += `<rect x="0" y="250" width="384" height="38" fill="#120a16"/><path d="M20 250L50 226L110 222L120 236L160 230L168 250Z" fill="#241a2a"/><rect x="104" y="214" width="56" height="5" fill="#241a2a" transform="rotate(-22 104 214)"/>`;
      return s;
    }
  };

  function has(id) { return !!SCENES[id] || UNIT_IMG.indexOf(id) >= 0; }
  function art(id) {
    if (UNIT_IMG.indexOf(id) >= 0) return `<img src="assets/art/${id}.jpg" alt="" draggable="false">`;
    if (SCENES[id]) return `<svg viewBox="0 0 384 288" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENES[id]()}</svg>`;
    return '';
  }
  root.Art = { art, symbol, badge, has, COL, GOLD };
})(typeof self !== 'undefined' ? self : this);
