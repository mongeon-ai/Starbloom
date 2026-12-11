'use strict';
/* =========================================================================
   STARBLOOM — procedural SVG art (seeds, garden worlds, spirits, deck backs)
   ========================================================================= */
const Art = (() => {
  const { COLORS, TOKENS, CINFO } = Engine;
  const f = n => (+n).toFixed(1);
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
  const rngFor = id => Engine.mulberry32(hash(id));

  /* ---------- seed icon shapes (viewBox 0 0 100 100) ---------- */
  function seedShape(c) {
    const fill = `url(#gg-${c})`, dk = CINFO[c].dark;
    switch (c) {
      case 'nova': { // sun-flower
        let s = '';
        for (let i = 0; i < 8; i++) s += `<ellipse cx="50" cy="24" rx="11" ry="21" transform="rotate(${i * 45} 50 50)" fill="${fill}" stroke="${dk}" stroke-width="1.6"/>`;
        for (let i = 0; i < 8; i++) s += `<ellipse cx="50" cy="31" rx="5" ry="12" transform="rotate(${i * 45 + 22.5} 50 50)" fill="#ffe3b8" opacity=".55"/>`;
        s += `<circle cx="50" cy="50" r="15" fill="url(#gcore-nova)" stroke="${dk}" stroke-width="1.6"/>`;
        s += `<circle cx="45" cy="45" r="4" fill="#fff" opacity=".8"/>`;
        return s;
      }
      case 'comet': { // ice-drop comet
        return `<g transform="rotate(40 50 54)"><path d="M50 4 C50 4 84 44 84 63 A34 34 0 0 1 16 63 C16 44 50 4 50 4Z" fill="${fill}" stroke="${dk}" stroke-width="2"/>
          <path d="M50 18 C46 30 32 46 30 60" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
          <circle cx="40" cy="66" r="6" fill="#fff" opacity=".75"/><circle cx="58" cy="74" r="3" fill="#fff" opacity=".45"/></g>`;
      }
      case 'aurora': { // leaf
        return `<g transform="rotate(32 50 50)"><path d="M50 3 C88 24 90 72 50 97 C10 72 12 24 50 3Z" fill="${fill}" stroke="${dk}" stroke-width="2"/>
          <path d="M50 12 L50 92" stroke="#eafff4" stroke-width="2.4" opacity=".75"/>
          ${[30, 46, 62, 76].map(y => `<path d="M50 ${y} Q62 ${y - 8} 72 ${y - 14}" fill="none" stroke="#eafff4" stroke-width="1.6" opacity=".55"/><path d="M50 ${y} Q38 ${y - 8} 28 ${y - 14}" fill="none" stroke="#eafff4" stroke-width="1.6" opacity=".55"/>`).join('')}
          <ellipse cx="38" cy="32" rx="5" ry="10" fill="#fff" opacity=".35"/></g>`;
      }
      case 'lunar': { // crescent moon
        return `<g transform="translate(10 0)"><path d="M60 6 A45 45 0 1 0 60 94 A31 44 0 0 1 60 6Z" fill="${fill}" stroke="${dk}" stroke-width="2"/>
          <circle cx="22" cy="54" r="5" fill="${dk}" opacity=".35"/><circle cx="32" cy="74" r="3.5" fill="${dk}" opacity=".3"/><circle cx="30" cy="30" r="3" fill="${dk}" opacity=".3"/>
          <path d="M44 14 A38 38 0 0 0 18 42" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>`;
      }
      case 'nebula': { // spiral spore
        let s = `<circle cx="50" cy="50" r="42" fill="${fill}" stroke="${dk}" stroke-width="2"/>`;
        for (let i = 0; i < 3; i++) s += `<path d="M50 50 C58 36 80 36 86 54" transform="rotate(${i * 120} 50 50)" fill="none" stroke="#f1e4ff" stroke-width="6" stroke-linecap="round" opacity=".7"/>`;
        s += `<circle cx="50" cy="50" r="9" fill="#fff" opacity=".9"/><circle cx="36" cy="30" r="4" fill="#fff" opacity=".5"/>`;
        return s;
      }
      case 'star': { // wild starlight
        const pts = []; const R = [47, 13, 27, 13];
        for (let i = 0; i < 16; i++) { const a = (i * 22.5 - 90) * Math.PI / 180; const r = R[i % 4]; pts.push(f(50 + r * Math.cos(a)) + ',' + f(50 + r * Math.sin(a))); }
        return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${CINFO.star.dark}" stroke-width="1.8" stroke-linejoin="round"/>
          <circle cx="50" cy="50" r="9" fill="#fff"/><circle cx="50" cy="50" r="16" fill="#fff" opacity=".25"/>`;
      }
    }
  }

  let spriteInner = '';
  function buildSprite() {
    let defs = '';
    for (const c of TOKENS) {
      const { hex, light, dark } = CINFO[c];
      defs += `<radialGradient id="gg-${c}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${hex}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
      <radialGradient id="glow-${c}"><stop offset="0" stop-color="${hex}" stop-opacity=".75"/><stop offset=".35" stop-color="${hex}" stop-opacity=".28"/><stop offset="1" stop-color="${hex}" stop-opacity="0"/></radialGradient>
      <linearGradient id="bg-${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04050f"/><stop offset=".55" stop-color="#0b0d22"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="rib-${c}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${hex}" stop-opacity="0"/><stop offset=".5" stop-color="${light}" stop-opacity=".9"/><stop offset="1" stop-color="${hex}" stop-opacity="0"/></linearGradient>
      <radialGradient id="atm-${c}" cx="50%" cy="50%" r="50%"><stop offset=".86" stop-color="${hex}" stop-opacity="0"/><stop offset=".93" stop-color="${hex}" stop-opacity=".55"/><stop offset="1" stop-color="${hex}" stop-opacity="0"/></radialGradient>
      <radialGradient id="planet-${c}" cx="34%" cy="26%" r="80%"><stop offset="0" stop-color="${light}"/><stop offset=".38" stop-color="${hex}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
      <radialGradient id="rock-${c}" cx="38%" cy="25%" r="85%"><stop offset="0" stop-color="#5a5f80"/><stop offset=".35" stop-color="#2a2e4a"/><stop offset=".8" stop-color="#11132a"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
    }
    defs += `<radialGradient id="gcore-nova" cx="40%" cy="35%"><stop offset="0" stop-color="#fff6d0"/><stop offset=".5" stop-color="#ffb347"/><stop offset="1" stop-color="#c2410c"/></radialGradient>
      <linearGradient id="trunk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a1430"/><stop offset=".5" stop-color="#4a3a6a"/><stop offset="1" stop-color="#120e22"/></linearGradient>
      <radialGradient id="spbg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#1d1b4a"/><stop offset=".6" stop-color="#0b0a22"/><stop offset="1" stop-color="#05040f"/></radialGradient>`;
    let syms = '';
    for (const c of TOKENS) syms += `<symbol id="seed-${c}" viewBox="0 0 100 100">${Theme.painted() ? `<image href="${Theme.pic('token-' + c)}" x="-4" y="-4" width="108" height="108"/>` : seedShape(c)}</symbol>`;
    spriteInner = `<defs>${defs}</defs>${syms}`;
    const old = document.getElementById('sprite'); if (old) old.remove();
    const svg = `<svg id="sprite" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${defs}</defs>${syms}</svg>`;
    document.body.insertAdjacentHTML('afterbegin', svg);
  }

  const gem = (c, cls = '') => `<svg class="gem ${cls}" viewBox="0 0 100 100"><use href="#seed-${c}"/></svg>`;
  const seedAt = (c, x, y, size, rot = 0) => `<use href="#seed-${c}" x="${f(x - size / 2)}" y="${f(y - size / 2)}" width="${f(size)}" height="${f(size)}"${rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : ''}/>`;
  const sparkle = (x, y, r, cls = 'tw', delay = 0) => `<path class="${cls}" style="animation-delay:${f(delay)}s" d="M${f(x)} ${f(y - r)} L${f(x + r * .22)} ${f(y - r * .22)} L${f(x + r)} ${f(y)} L${f(x + r * .22)} ${f(y + r * .22)} L${f(x)} ${f(y + r)} L${f(x - r * .22)} ${f(y + r * .22)} L${f(x - r)} ${f(y)} L${f(x - r * .22)} ${f(y - r * .22)}Z" fill="#fff"/>`;

  function stars(r, n, maxY = 100) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = r() * 100, y = r() * maxY, rad = r() * .7 + .2, op = .3 + r() * .7;
      s += r() < .25 ? `<circle class="tw" style="animation-delay:${f(r() * 4)}s" cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="#fff" opacity="${f(op)}"/>`
                     : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="#fff" opacity="${f(op)}"/>`;
    }
    return s;
  }
  function stem(c, x0, y0, x1, y1, bend, size, rot) {
    const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2;
    return `<path d="M${f(x0)} ${f(y0)} Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}" fill="none" stroke="${CINFO[c].light}" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>
      <ellipse cx="${f((x0 + mx) / 2 + 2)}" cy="${f((y0 + my) / 2)}" rx="2.6" ry="1.1" transform="rotate(-30 ${f((x0 + mx) / 2 + 2)} ${f((y0 + my) / 2)})" fill="${CINFO[c].hex}" opacity=".7"/>
      <circle cx="${f(x1)}" cy="${f(y1)}" r="${f(size * .9)}" fill="url(#glow-${c})"/>${seedAt(c, x1, y1, size, rot)}`;
  }

  /* ---------- world cards (viewBox 0 0 100 140) ---------- */
  const artCache = {};
  const painted = key => `<img class="art" alt="" draggable="false" decoding="async" src="${Theme.pic(key)}">`;
  function cardArt(card) {
    if (Theme.painted()) return painted('card-' + card.id);
    if (artCache[card.id]) return artCache[card.id];
    const r = rngFor(card.id), c = card.color, t = card.tier, C = CINFO[c];
    let s = `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice"><rect width="100" height="140" fill="url(#bg-${c})"/>`;
    // nebula haze
    for (let i = 0; i < 2 + t; i++) s += `<ellipse cx="${f(r() * 100)}" cy="${f(20 + r() * 70)}" rx="${f(25 + r() * 30)}" ry="${f(12 + r() * 18)}" fill="url(#glow-${c})" opacity="${f(.25 + r() * .25)}"/>`;
    s += stars(r, 14 + t * 8, 120);

    if (t === 1) {
      // floating asteroid seedling
      const cx = 50 + (r() - .5) * 10, cy = 92 + (r() - .5) * 6, rx = 27 + r() * 5, ry = 14 + r() * 3;
      const pts = [];
      for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; const k = .85 + r() * .25; const yy = Math.sin(a) > 0 ? 1.35 : 1; pts.push(f(cx + Math.cos(a) * rx * k) + ',' + f(cy + Math.sin(a) * ry * k * yy)); }
      s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx + 14)}" ry="${f(ry + 18)}" fill="url(#glow-${c})" opacity=".55"/>`;
      s += `<polygon points="${pts.join(' ')}" fill="url(#rock-${c})" stroke="${C.hex}" stroke-opacity=".5" stroke-width=".7" stroke-linejoin="round"/>`;
      s += `<ellipse cx="${f(cx)}" cy="${f(cy - ry * .55)}" rx="${f(rx * .8)}" ry="${f(ry * .3)}" fill="${C.light}" opacity=".12"/>`;
      // small debris
      for (let i = 0; i < 3; i++) s += `<circle cx="${f(cx + (r() - .5) * 70)}" cy="${f(cy + 14 + r() * 14)}" r="${f(1 + r() * 2)}" fill="url(#rock-${c})"/>`;
      const n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const x0 = cx + (i / (n - 1) - .5) * rx * 1.3 + (r() - .5) * 4;
        const y0 = cy - ry * Math.sqrt(Math.max(0, 1 - Math.pow((x0 - cx) / rx, 2))) * .85;
        const h = 14 + r() * 22 * (1 - Math.abs(i / (n - 1) - .5));
        const x1 = x0 + (r() - .5) * 12, y1 = y0 - h;
        s += stem(c, x0, y0, x1, y1, (r() - .5) * 8, 8 + r() * 5, r() * 40 - 20);
      }
      s += sparkle(cx + rx * .6, cy - 36, 2.6, 'tw', r() * 3);
    } else if (t === 3) {
      // ringed planet: the last stage
      for (let i = 0; i < 18; i++) { const a = i * 20 * Math.PI / 180; s += `<path d="M50 86 L${f(50 + Math.cos(a - .04) * 120)} ${f(86 + Math.sin(a - .04) * 120)} L${f(50 + Math.cos(a + .04) * 120)} ${f(86 + Math.sin(a + .04) * 120)}Z" fill="${C.light}" opacity=".07"/>`; }
      const cx = 50 + (r() - .5) * 8, cy = 86, R = 29 + r() * 3, tilt = -14 + r() * 10;
      s += `<circle cx="${f(18 + r() * 14)}" cy="${f(38 + r() * 8)}" r="${f(5 + r() * 3)}" fill="url(#planet-${c})" stroke="${C.light}" stroke-opacity=".35" stroke-width=".5"/>`;
      s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 1.35)}" fill="url(#glow-${c})" opacity=".7"/>`;
      s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(R * 1.6)}" ry="${f(R * .3)}" transform="rotate(${f(tilt)} ${f(cx)} ${f(cy)})" fill="none" stroke="${C.light}" stroke-opacity=".35" stroke-width="2.2"/>`;
      s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R)}" fill="url(#planet-${c})"/>`;
      s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 1.08)}" fill="url(#atm-${c})"/>`;
      for (let i = 0; i < 5; i++) { const a = r() * Math.PI * 2, d = r() * R * .7; s += `<ellipse cx="${f(cx + Math.cos(a) * d)}" cy="${f(cy + Math.sin(a) * d)}" rx="${f(2 + r() * 3.5)}" ry="${f(1.5 + r() * 2.5)}" fill="${C.dark}" opacity=".4"/>`; }
      // vines wrapping
      s += `<path d="M${f(cx - R)} ${f(cy + 4)} Q${f(cx - R * .3)} ${f(cy - R * .5)} ${f(cx + R * .2)} ${f(cy - R * .2)} T${f(cx + R)} ${f(cy - 6)}" fill="none" stroke="${C.dark}" stroke-opacity=".7" stroke-width="1.6"/>`;
      // front of ring
      const a1 = tilt * Math.PI / 180;
      const rx = R * 1.6, ry = R * .3;
      const p1 = [cx - rx * Math.cos(a1), cy - rx * Math.sin(a1)], p2 = [cx + rx * Math.cos(a1), cy + rx * Math.sin(a1)];
      s += `<path d="M${f(p1[0])} ${f(p1[1])} A${f(rx)} ${f(ry)} ${f(tilt)} 0 0 ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="${C.light}" stroke-opacity=".75" stroke-width="2.2"/>`;
      // flowers on top
      const n = 5 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (i / (n - 1) - .5) * 2.1;
        const x0 = cx + Math.cos(ang) * R * .97, y0 = cy + Math.sin(ang) * R * .97;
        const h = 9 + r() * 16;
        const x1 = x0 + Math.cos(ang) * h, y1 = y0 + Math.sin(ang) * h;
        s += stem(c, x0, y0, x1, y1, (r() - .5) * 8, 7 + r() * 5, r() * 60);
      }
      s += sparkle(cx - R - 6, cy - R - 10, 3, 'tw', r() * 3) + sparkle(cx + R + 4, cy - R, 2, 'tw', r() * 3);
    } else {
      // star grove: aurora sky, horizon, one tree
      for (let i = 0; i < 3; i++) {
        const y = 34 + i * 10 + r() * 6;
        s += `<path d="M-5 ${f(y)} C25 ${f(y - 14 - r() * 10)} 55 ${f(y + 12)} 105 ${f(y - 8)}" fill="none" stroke="url(#rib-${c})" stroke-width="${f(4 + r() * 4)}" opacity="${f(.35 + r() * .2)}"/>`;
      }
      s += `<circle cx="50" cy="196" r="92" fill="url(#atm-${c})" transform="scale(1)"/>`;
      s += `<circle cx="50" cy="196" r="86" fill="url(#rock-${c})"/>`;
      s += `<path d="M-2 112 Q50 104 102 112" fill="none" stroke="${C.light}" stroke-opacity=".5" stroke-width="1"/>`;
      // tree
      const tx = 50, ty = 112, th = 52 + r() * 6;
      s += `<circle cx="${tx}" cy="${f(ty - th)}" r="38" fill="url(#glow-${c})"/>`;
      s += `<path d="M${tx - 6} ${ty} C${tx - 3} ${ty - 20} ${tx - 4} ${ty - th * .7} ${tx - 1.5} ${f(ty - th)} L${tx + 1.5} ${f(ty - th)} C${tx + 4} ${ty - th * .7} ${tx + 3} ${ty - 20} ${tx + 6} ${ty}Z" fill="url(#trunk)" stroke="${C.light}" stroke-opacity=".4" stroke-width=".5"/>`;
      s += `<path d="M${tx - 6} ${ty} Q${tx - 14} ${ty + 2} ${tx - 20} ${ty + 6} M${tx + 6} ${ty} Q${tx + 14} ${ty + 2} ${tx + 21} ${ty + 5}" stroke="#2a2350" stroke-width="2" fill="none"/>`;
      const branches = 7;
      for (let i = 0; i < branches; i++) {
        const by = ty - th * (.45 + i / branches * .5), side = i % 2 ? 1 : -1;
        const bx2 = tx + side * (14 + r() * 14), by2 = by - 8 - r() * 12;
        s += `<path d="M${tx} ${f(by)} Q${f(tx + side * 6)} ${f(by - 2)} ${f(bx2)} ${f(by2)}" stroke="#3b2f5e" stroke-width="${f(2.2 - i * .2)}" fill="none" stroke-linecap="round"/>`;
      }
      // canopy blossoms
      const cyc = ty - th - 2;
      for (let i = 0; i < 22; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 26;
        const x = tx + Math.cos(a) * d * 1.15, y = cyc + Math.sin(a) * d * .8 + 6;
        s += seedAt(c, x, y, 5 + r() * 6, r() * 90);
      }
      for (let i = 0; i < 6; i++) s += sparkle(tx + (r() - .5) * 70, cyc + (r() - .5) * 50, 1.5 + r() * 2, 'tw', r() * 3);
      // small flowers on horizon
      for (let i = 0; i < 4; i++) { const x0 = 16 + r() * 68; if (Math.abs(x0 - 50) < 10) continue; s += stem(c, x0, 108 + Math.abs(x0 - 50) * .04, x0 + (r() - .5) * 4, 98 - r() * 6, 2, 5 + r() * 3, 0); }
    }
    s += '</svg>';
    return artCache[card.id] = s;
  }

  /* ---------- constellation spirits ---------- */
  const spiritCache = {};
  function spiritArt(sp) {
    if (Theme.painted()) return painted('spirit-' + sp.id);
    if (spiritCache[sp.id]) return spiritCache[sp.id];
    const r = rngFor(sp.id + 'x'), c = sp.primary, C = CINFO[c];
    let s = `<svg class="art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><rect width="100" height="100" fill="url(#spbg)"/>`;
    s += `<circle cx="58" cy="46" r="46" fill="url(#glow-${c})" opacity=".65"/>`;
    s += stars(r, 26, 100);
    for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; s += `<line x1="${f(58 + Math.cos(a) * 31)}" y1="${f(46 + Math.sin(a) * 31)}" x2="${f(58 + Math.cos(a) * 44)}" y2="${f(46 + Math.sin(a) * 44)}" stroke="#f6d47a" stroke-opacity=".35" stroke-width=".6"/>`; }
    s += `<circle cx="58" cy="46" r="30" fill="none" stroke="#f6d47a" stroke-opacity=".75" stroke-width="1"/><circle cx="58" cy="46" r="26.5" fill="none" stroke="#f6d47a" stroke-opacity=".4" stroke-width=".5" stroke-dasharray="1.5 2"/>`;
    // constellation
    const pts = []; for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, d = 6 + r() * 17; pts.push([58 + Math.cos(a) * d, 46 + Math.sin(a) * d]); }
    pts.sort((a, b) => Math.atan2(a[1] - 46, a[0] - 58) - Math.atan2(b[1] - 46, b[0] - 58));
    s += `<polyline points="${pts.map(p => f(p[0]) + ',' + f(p[1])).join(' ')}" fill="none" stroke="${C.light}" stroke-opacity=".7" stroke-width=".7"/>`;
    s += `<line x1="${f(pts[0][0])}" y1="${f(pts[0][1])}" x2="${f(pts[3][0])}" y2="${f(pts[3][1])}" stroke="${C.light}" stroke-opacity=".5" stroke-width=".6"/>`;
    pts.forEach((p, i) => { s += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${i % 3 === 0 ? 1.8 : 1.1}" fill="#fff"/>`; if (i % 3 === 0) s += sparkle(p[0], p[1], 4, 'tw', r() * 3); });
    s += `<text x="58" y="54" text-anchor="middle" font-family="Cinzel, serif" font-weight="900" font-size="22" fill="#fff" opacity=".18">${sp.name.replace('The ', '')[0]}</text>`;
    s += '</svg>';
    return spiritCache[sp.id] = s;
  }

  /* ---------- deck backs ---------- */
  const deckCache = {};
  function deckArt(t) {
    if (Theme.painted()) return painted('deck-' + t);
    if (deckCache[t]) return deckCache[t];
    const tc = { 1: '#9fc2ff', 2: '#ffd98a', 3: '#d6b0ff' }[t];
    const bg = { 1: ['#0f1a3a', '#060a1a'], 2: ['#2b1c0a', '#0d0904'], 3: ['#1f0f3a', '#09051a'] }[t];
    let s = `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="db${t}" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient></defs><rect width="100" height="140" fill="url(#db${t})"/>`;
    const r = rngFor('deck' + t); s += stars(r, 30, 140);
    const petals = 8 + t * 4;
    for (let ring = 0; ring < 3; ring++) {
      const rr = 14 + ring * 11;
      for (let i = 0; i < petals; i++) s += `<ellipse cx="50" cy="${f(70 - rr)}" rx="${f(3 + ring)}" ry="${f(8 + ring * 2)}" transform="rotate(${f(i * 360 / petals + ring * 7)} 50 70)" fill="none" stroke="${tc}" stroke-opacity="${f(.55 - ring * .12)}" stroke-width=".7"/>`;
    }
    s += `<circle cx="50" cy="70" r="44" fill="none" stroke="${tc}" stroke-opacity=".3" stroke-width=".6" stroke-dasharray="2 2"/>`;
    s += `<rect x="5" y="5" width="90" height="130" rx="6" fill="none" stroke="${tc}" stroke-opacity=".35" stroke-width=".8"/>`;
    s += '</svg>';
    return deckCache[t] = s;
  }

  /* ---------- pre-drawn pictures for phones ----------
     Each drawing is turned into one small picture, once, instead of hundreds of live shapes.
     Pictures are made one at a time so the phone stays responsive. */
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const pics = {}, queue = []; let busy = false, canvas = null;
  function img(key, svgFn, w, h) {
    if (Theme.painted()) return svgFn(); // already a ready-made picture
    if (!pics[key]) { pics[key] = { url: BLANK }; queue.push({ key, svgFn, w, h }); if (!busy) { busy = true; setTimeout(nextPic, 0); } }
    return `<img class="art" alt="" draggable="false" data-pic="${key}" src="${pics[key].url}">`;
  }
  function nextPic() {
    const job = queue.shift(); if (!job) { busy = false; return; }
    const { key, w, h } = job;
    const svg = job.svgFn()
      .replace('<svg class="art"', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`)
      .replace('>', '>' + spriteInner);
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const done = url => {
      if (!pics[key]) { setTimeout(nextPic, 30); return; } // the theme changed meanwhile
      pics[key].url = url;
      document.querySelectorAll(`img[data-pic="${key}"]`).forEach(el => { el.src = url; });
      setTimeout(nextPic, 30);
    };
    const im = new Image();
    im.onload = () => {
      try {
        canvas = canvas || document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(im, 0, 0, w, h);
        canvas.toBlob(b => done(b ? URL.createObjectURL(b) : src), 'image/jpeg', .88);
      } catch (e) { done(src); }
    };
    im.onerror = () => done(src);
    im.src = src;
  }

    /* a new theme: forget the drawings made for the old one (the original's names and colours live in them) */
  function reset() {
    for (const o of [artCache, spiritCache, deckCache, pics]) for (const k in o) delete o[k];
    queue.length = 0; buildSprite();
  }

  return { buildSprite, reset, img, gem, cardArt, spiritArt, deckArt };
})();
