'use strict';
/* =========================================================================
   STARBLOOM — end screen: who won, and where every point came from
   ========================================================================= */
const Results = (() => {
  const SRC = [
    { k: 't1', name: 'Seedlings', color: '#3987e5' },
    { k: 't2', name: 'Star Groves', color: '#199e70' },
    { k: 't3', name: 'Planet Gardens', color: '#c98500' },
    { k: 'sp', name: 'Spirits', color: '#d55181' },
  ];
  const LINE = ['#e66767', '#3987e5', '#199e70', '#c98500'];
  const DASH = ['', '7 4', '2 4', '10 3 2 3'];
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  /* Everything we know about one player's points. */
  function breakdown(s, i) {
    const p = s.players[i], src = { t1: 0, t2: 0, t3: 0, sp: 0 }, items = [];
    const when = {};
    (s.events || []).filter(e => e.s === i).forEach(e => { when[e.id] = e.r; });
    p.cards.forEach(id => {
      const c = CARDS[id]; if (!c.points) return;
      src['t' + c.tier] += c.points;
      items.push({ kind: 'card', id, pts: c.points, name: c.name, color: c.color, src: 't' + c.tier, r: when[id] });
    });
    p.spirits.forEach(id => {
      src.sp += 3;
      items.push({ kind: 'spirit', id, pts: 3, name: SPIRITS[id].name, color: SPIRITS[id].primary, src: 'sp', r: when[id] });
    });
    items.sort((a, b) => b.pts - a.pts || (a.r || 0) - (b.r || 0));
    return { i, p, src, items, pts: Engine.points(p), zero: p.cards.filter(id => !CARDS[id].points).length };
  }

  /* Score at the end of each round. Null if the game began before points were recorded. */
  function race(s) {
    const ev = s.events; if (!ev) return null;
    const rows = s.players.map((p, i) => {
      const out = [0];
      for (let r = 1; r <= s.round; r++) out.push(ev.filter(e => e.s === i && e.r <= r).reduce((t, e) => t + e.p, 0));
      return out;
    });
    return rows.every((r, i) => r[s.round] === Engine.points(s.players[i])) ? rows : null;
  }

  function reason(s, st) {
    const w = s.winners.map(i => s.players[i].name);
    if (w.length > 1) return `A perfect tie: ${st[0].pts} ★ and ${plural(st[0].cards, 'world')} each.`;
    const tied = st.filter(x => x.pts === st[0].pts);
    if (tied.length > 1) return `Tied at ${st[0].pts} ★. ${w[0]} wins by growing fewer worlds (${st[0].cards} against ${tied[1].cards}).`;
    return `${w[0]} wins by ${st[0].pts - st[1].pts} ★ after ${plural(s.round, 'round')}.`;
  }

  function highlights(s, bs, rows) {
    const out = [], nm = i => esc(s.players[i].name);
    const all = bs.flatMap(b => b.items.map(x => ({ ...x, i: b.i })));
    const cards = all.filter(x => x.kind === 'card').sort((a, b) => b.pts - a.pts);
    if (cards[0]) {
      const top = cards.filter(x => x.pts === cards[0].pts);
      out.push(['Biggest world', top.length === 1 ? `${esc(top[0].name)}, ${top[0].pts} ★` : `${top.length} worlds at ${top[0].pts} ★`, top.length === 1 ? nm(top[0].i) : 'shared']);
    }
    if (rows) {
      let best = { g: 0 };
      rows.forEach((row, i) => { for (let r = 1; r < row.length; r++) if (row[r] - row[r - 1] > best.g) best = { g: row[r] - row[r - 1], i, r }; });
      if (best.g) out.push(['Best round', `+${best.g} ★ in round ${best.r}`, nm(best.i)]);
      let lead = null, n = 0;
      for (let r = 1; r <= s.round; r++) {
        const mx = Math.max(...rows.map(x => x[r])), who = rows.map((x, i) => x[r] === mx ? i : -1).filter(i => i >= 0);
        if (mx && who.length === 1) { if (lead !== null && who[0] !== lead) n++; lead = who[0]; }
      }
      out.push(['Lead changes', n ? `${n}` : 'None', n ? 'a close race' : 'one leader throughout']);
    }
    const sv = bs.map(b => ({ i: b.i, n: b.p.spirits.length })).sort((a, b) => b.n - a.n);
    if (sv[0].n) { const t = sv.filter(x => x.n === sv[0].n); out.push(['Most spirits', plural(sv[0].n, 'spirit'), t.map(x => nm(x.i)).join(' & ')]); }
    return out.map(([a, b, c]) => `<div class="rs-hl"><small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('');
  }

  function chart(s, rows) {
    const W = 640, H = 230, L = 34, R = 124, T = 14, B = 40, n = s.round;
    const G = Engine.goal(s), top = Math.max(G + 1, ...rows.map(r => r[n]));
    const x = r => L + (W - L - R) * r / n, y = v => T + (H - T - B) * (1 - v / top);
    let g = '';
    for (const v of G > 20 ? [0, 10, 20, 30].filter(v => v < G) : [0, 5, 10]) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="rc-grid"/><text x="${L - 7}" y="${y(v) + 5}" text-anchor="end">${v}</text>`;
    g += `<line x1="${L}" x2="${W - R}" y1="${y(G)}" y2="${y(G)}" class="rc-goal"/><text x="${L - 7}" y="${y(G) + 5}" text-anchor="end">${G}</text>`;
    const step = Math.max(1, Math.ceil(n / 6));
    for (let r = 0; r <= n; r += step) g += `<text x="${x(r)}" y="${H - 14}" text-anchor="middle">${r}</text>`;
    g += `<text x="${W - R + 26}" y="${H - 14}">round</text>`;
    /* name labels at the line ends, pushed apart so they never overlap */
    const ends = rows.map((r, i) => ({ i, y: y(r[n]) })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 22) ends[k].y = ends[k - 1].y + 22;
    const over = ends[ends.length - 1].y - (H - B); if (over > 0) ends.forEach(e => { e.y -= over; });
    rows.forEach((row, i) => {
      g += `<polyline points="${row.map((v, r) => x(r).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}" fill="none" stroke="${LINE[i]}" stroke-width="2.5" stroke-dasharray="${DASH[i]}" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${x(n)}" cy="${y(row[n])}" r="4.5" fill="${LINE[i]}" stroke="#12152e" stroke-width="2"/>`;
    });
    ends.forEach(e => {
      const nm = s.players[e.i].name;
      g += `<circle cx="${W - R + 14}" cy="${e.y}" r="4" fill="${LINE[e.i]}"/><text class="rc-name" x="${W - R + 22}" y="${e.y + 5}">${esc(nm.length > 8 ? nm.slice(0, 7) + '…' : nm)}</text>`;
    });
    return `<div class="rs-chart" data-n="${n}" data-l="${L / W}" data-w="${(W - L - R) / W}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Radiance at the end of each round">${g}<line class="rc-cross" y1="${T}" y2="${H - B}" x1="0" x2="0"/></svg><div class="rc-tip"></div></div>`;
  }

  /* The real card or spirit, drawn as a flat picture so a full screen of them stays light. */
  function tile(x) {
    const q = SRC.find(y => y.k === x.src);
    const pic = x.kind === 'spirit'
      ? spiritHTML(SPIRITS[x.id], { noanim: true, pic: Art.img('s-' + x.id, () => Art.spiritArt(SPIRITS[x.id]), 300, 300) })
      : cardHTML(CARDS[x.id], { noanim: true, pic: Art.img('c-' + x.id, () => Art.cardArt(CARDS[x.id]), 360, 504) });
    return `<figure class="rs-tile" title="${esc(x.name)}" style="--src:${q.color}">${pic}<figcaption><b>+${x.pts}</b>${x.r ? ` Round ${x.r}` : ''}</figcaption></figure>`;
  }

  function html(s, buttons) {
    const st = Engine.standings(s), bs = st.map(x => breakdown(s, x.i)), rows = race(s);
    const max = Math.max(Engine.goal(s), ...bs.map(b => b.pts));
    const names = s.winners.map(i => esc(s.players[i].name));
    const rank = k => st.findIndex(x => x.pts === st[k].pts && x.cards === st[k].cards) + 1;
    const bars = bs.map((b, k) => `<div class="rs-row ${s.winners.includes(b.i) ? 'win' : ''}">
      <span class="rs-rank">${rank(k) === 1 ? '✦' : rank(k)}</span>${avatarHTML(b.p.avatar, b.p.name, 'sm')}
      <div class="rs-main"><div class="rs-name">${esc(b.p.name)}<small>${plural(b.p.cards.length, 'world')} · ${plural(b.p.spirits.length, 'spirit')}</small></div>
        <div class="rs-bar">${SRC.filter(q => b.src[q.k]).map(q => `<i title="${q.name}: ${b.src[q.k]} ★" style="width:${b.src[q.k] / max * 100}%;background:${q.color}">${b.src[q.k]}</i>`).join('')}</div></div>
      <span class="rs-pts">${b.pts}<small>★</small></span></div>`).join('');
    const cols = bs.map(b => `<section class="rs-col ${s.winners.includes(b.i) ? 'win' : ''}">
      <header>${avatarHTML(b.p.avatar, b.p.name, 'sm')}<b>${esc(b.p.name)}</b><span class="rs-sum">${b.pts} ★</span></header>
      <div class="rs-items">${b.items.length ? b.items.map(x => `${tile(x)}`).join('') : '<p class="note">No scoring worlds or spirits</p>'}</div>
      ${b.zero ? `<footer>${plural(b.zero, 'other world')} gave no ★, only discounts</footer>` : ''}</section>`).join('');
    return `<div class="modal results p${s.players.length}">
      <button class="x" data-act="closeModal" title="View the board" aria-label="View the board">✕</button>
      <div class="rs-head"><div class="eyebrow">The gardens are complete</div>
        <h2 class="go-title">${names.join(' & ')} ${names.length > 1 ? 'bloom' : 'blooms'} brightest!</h2>
        <p class="rs-why">${esc(reason(s, st))}</p></div>
      <div class="rs-top"><section class="rs-panel"><h3>Where the points came from</h3>${bars}
          <div class="rs-legend">${SRC.map(q => `<span><i style="background:${q.color}"></i>${q.name}</span>`).join('')}</div></section>
        ${rows ? `<section class="rs-panel"><h3>The race to ${Engine.goal(s)} ★</h3>${chart(s, rows)}</section>` : ''}</div>
      <div class="rs-hls">${highlights(s, bs, rows)}</div>
      <h3 class="rs-h3">Every scoring world and spirit</h3>
      <div class="rs-cols">${cols}</div>
      <div class="mc-btns">${buttons}</div></div>`;
  }

  /* TV and tablet can't easily scroll: shrink the cards until everything fits. */
  function fit() {
    const m = document.querySelector('.modal.results'); if (!m) return;
    m.style.removeProperty('--cs');
    if (innerWidth < 1000 || innerWidth / innerHeight < 1.25) return;
    for (let z = innerWidth / innerHeight * 8; z >= 4.5; z -= .5) {
      m.style.setProperty('--cs', z + 'px');
      if (m.scrollHeight - m.clientHeight < 2) return;
    }
  }
  window.addEventListener('resize', fit);

  /* Touch or point at the race to read every score in that round. */
  function wire() {
    fit();
    const box = $('.rs-chart'), s = app.state; if (!box || !s) return;
    const rows = race(s); if (!rows) return;
    const tip = $('.rc-tip', box), cross = $('.rc-cross', box), n = +box.dataset.n, l = +box.dataset.l, w = +box.dataset.w;
    const move = e => {
      const r = box.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width;
      const k = Math.max(0, Math.min(n, Math.round((f - l) / w * n))), px = l + w * k / n;
      cross.setAttribute('x1', px * 640); cross.setAttribute('x2', px * 640); cross.style.opacity = 1;
      tip.textContent = '';
      const h = document.createElement('div'); h.className = 'rc-th'; h.textContent = k ? 'After round ' + k : 'Start'; tip.appendChild(h);
      rows.map((row, i) => ({ i, v: row[k] })).sort((a, b) => b.v - a.v).forEach(q => {
        const d = document.createElement('div'), key = document.createElement('i'), b = document.createElement('b'), t = document.createElement('span');
        key.style.background = LINE[q.i]; b.textContent = q.v + ' ★'; t.textContent = s.players[q.i].name; d.append(key, b, t); tip.appendChild(d);
      });
      tip.style.opacity = 1; tip.style.left = px * 100 + '%'; tip.style.transform = `translateX(${px > .5 ? 'calc(-100% - 12px)' : '12px'})`;
    };
    const off = () => { tip.style.opacity = 0; cross.style.opacity = 0; };
    box.addEventListener('pointermove', move); box.addEventListener('pointerdown', move); box.addEventListener('pointerleave', off);
  }
  return { html, wire, breakdown, race };
})();
