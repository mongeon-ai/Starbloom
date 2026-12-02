'use strict';
/* =========================================================================
   STARBLOOM — the phone screen. Everything fits on one screen: sizes come from
   the space that is really visible (--k), and the cards take what is left.
   Uses helpers from app.js when it runs.
   ========================================================================= */
const Phone = (() => {
  /* 1.00 = a 375 x 667 phone. Short screens shrink; a sideways phone scrolls instead. */
  function size() {
    const root = $('#app'), W = root.clientWidth || innerWidth, H = root.clientHeight || innerHeight;
    if (H < 430) { const k = Math.min(W / 375, 1); return { k, w: 400 * k, h: 600 * k }; }
    const k = Math.max(.7, Math.min(W / 375, H / 667, 1.8));
    return { k, w: Math.min(W, Math.max(420 * k, 400)), h: H };
  }
  const style = () => { const z = size(); return `--k:${z.k.toFixed(3)};width:${Math.floor(z.w)}px;height:${Math.floor(z.h)}px`; };
  function fit() { const el = $('.phone1'); if (el) el.setAttribute('style', style()); }

  /* Whose garden is at the bottom: mine, or (sharing a device) the last person who played here. */
  function owner(s) {
    const vs = viewerSeat();
    if (vs != null) return app.lastSeat = vs;
    if (app.lastSeat != null && s.players[app.lastSeat] && !s.players[app.lastSeat].bot) return app.lastSeat;
    return Math.max(0, s.players.findIndex(p => !p.bot));
  }
  const tok = c => `<span class="tk">${tokenHTML(c, null)}</span>`;
  const costs = d => { const cs = COLORS.filter(c => d.cost[c]); return `<div class="cs q${cs.length}">${cs.map(c => `<span class="c1">${tok(c)}<b>${d.cost[c]}</b></span>`).join('')}</div>`; };

  function card(d, o = {}) {
    return `<div class="k ${o.ok ? 'ok' : ''} ${o.deal ? 'deal' : ''}" data-c="${d.color}" ${o.attrs || ''} ${o.deal ? `style="--d:${o.delay || 0}ms"` : ''}>${picCard(d)}
      <div class="hd"><b>${d.points || ''}</b>${Art.gem(d.color)}</div>${costs(d)}</div>`;
  }
  function saved(d, ok, mine) {
    return `<div class="rc ${ok ? 'ok' : ''}" data-anim="card-${d.id}" ${mine ? `data-act="rcard" data-id="${d.id}"` : ''}><span class="rp"><b>${d.points || ''}</b>${Art.gem(d.color)}</span>${costs(d)}</div>`;
  }
  /* sharing a device: while a bot plays, the phone is changing hands, so saved cards turn face down */
  const hidden = id => `<div class="rc back" data-anim="card-${id}"><b>${ROMAN[CARDS[id].tier]}</b></div>`;
  function spirit(sp, bon, o = {}) {
    const e = Object.entries(sp.req), need = e.reduce((n, x) => n + x[1], 0), got = e.reduce((n, [c, v]) => n + Math.min(v, bon[c] || 0), 0);
    return `<div class="sp" ${o.attrs || ''}><span class="pt">${sp.points}</span><div class="rqs">${e.map(([c, n]) => `<span>${Art.gem(c)}<b>${n}</b></span>`).join('')}</div>
      <i class="pg"><u style="width:${Math.round(got / need * 100)}%"></u></i></div>`;
  }
  function board(s, me, my) {
    const first = !app.prevBoard, prev = app.prevBoard || new Set(); let n = 0;
    return [3, 2, 1].map(t => `<div class="rw"><div class="dk ${s.decks[t].length ? '' : 'none'}" data-anim="deck-${t}" ${s.decks[t].length ? `data-act="deck" data-tier="${t}"` : ''}><b>${ROMAN[t]}</b><small>${s.decks[t].length}</small></div>${s.board[t].map((id, slot) => {
      if (!id) return '<div class="k void"></div>';
      const deal = !prev.has(id);
      return card(CARDS[id], { ok: my && Engine.canAfford(me, id), deal, delay: first ? 120 + (n++) * 50 : 520, attrs: `data-anim="card-${id}" data-act="card" data-tier="${t}" data-slot="${slot}"` });
    }).join('')}</div>`).join('');
  }
  function bank(s, p, seat, b, my) {
    return TOKENS.map(c => {
      const sel = app.sel.filter(x => x === c).length, shown = s.bank[c] - sel;
      return `<div class="col ${sel ? 'sel' : ''} ${my && c !== GOLD && shown > 0 ? 'can' : ''}" data-c="${c}" ${c !== GOLD ? `data-act="bank" data-color="${c}"` : ''}>
        <div class="pile2" data-anim="bank-${c}">${tokenHTML(c, shown)}${sel ? `<span class="selbadge">+${sel}</span>` : ''}</div>
        <span class="n ${p.tokens[c] ? '' : 'no'}" data-anim="ptok-${seat}-${c}">${p.tokens[c]}</span>
        ${c === GOLD ? '<span class="n ghost"></span>' : `<span class="n w ${b[c] ? '' : 'no'}" data-anim="pbon-${seat}-${c}">${b[c]}</span>`}</div>`;
    }).join('');
  }
  function bar(s) {
    const p = s.players[s.current];
    const round = `Round ${s.round}${s.finalRound && s.phase !== 'over' ? ' · <b>Final round</b>' : ''}`;
    const say = (big, small) => `<div class="say"><b>${big}</b><small>${small}</small></div>`;
    if (s.phase === 'over') return say('The gardens are complete', round) + '<button class="btn" data-act="results">Results</button>';
    if (app.mode === 'phone' && app.pending) return say('Sending…', round);
    if (!isMyTurn()) return say(esc(p.name), `${p.bot ? 'is thinking…' : 'is choosing…'} · ${round}`);
    if (app.sel.length) {
      const err = Engine.validateTake(s, app.sel);
      return `<div class="chips">${app.sel.map((c, i) => `<button class="chip" data-act="unsel" data-i="${i}" aria-label="Remove ${CINFO[c].name}">${tokenHTML(c, null)}</button>`).join('')}</div>
        <small class="why">${err ? app.sel.length < 3 ? 'Pick 3 different or 2 alike' : esc(err) : ''}</small><button class="btn" data-act="clear">Clear</button><button class="btn go" data-act="take" ${err ? 'disabled' : ''}>Gather</button>`;
    }
    const who = app.mode === 'phone' ? 'Your turn' : esc(p.name) + '’s turn';
    if (s.phase === 'discard') return say('Too many seeds', round) + `<button class="btn go" data-act="openDiscard">Return ${s.discardNeed}</button>`;
    if (s.phase === 'spirit') return say('Choose a spirit', round) + '<button class="btn go" data-act="openSpirit">Choose</button>';
    return say(who, `Tap seeds or a card · ${round}`) + (Engine.hasAnyMove(s, p) ? '' : '<button class="btn go" data-act="pass">Pass</button>');
  }
  const offline = i => (app.host && app.host.seats[i] && !app.host.seats[i].bot && !app.host.seats[i].connected) || (app.mode === 'phone' && app.client && app.client.seats[i] && !app.client.seats[i].on);

  function html(s) {
    const seat = owner(s), p = s.players[seat], b = Engine.bonuses(p), mine = viewerSeat() === seat, my = mine && isMyTurn() && s.phase === 'play';
    const lim = isFinite(Engine.seedLimit(s)) ? Engine.seedLimit(s) : null, held = Engine.tokenTotal(p), hide = !mine && s.players.filter(q => !q.bot).length > 1;
    return `<div class="phone1" style="${style()}">
      <div class="top">${s.players.map((q, i) => `<button class="pl ${s.current === i && s.phase !== 'over' ? 'on' : ''} ${i === seat ? 'self' : ''} ${offline(i) ? 'off' : ''}" data-anim="player-${i}" data-act="garden" data-i="${i}" aria-label="${esc(q.name)}: ${Engine.points(q)} points. See garden">${avatarHTML(q.avatar, q.name)}<b>${Engine.points(q)}</b></button>`).join('')}
        <button class="ib" data-act="menu" aria-label="Menu">☰</button></div>
      <div class="sps n${s.spirits.length}">${s.spirits.map(id => spirit(SPIRITS[id], b, { attrs: `data-anim="spirit-${id}" data-act="spiritInfo" data-id="${id}"` })).join('')}</div>
      <div class="rows">${board(s, p, my)}</div>
      <div class="mine"><div class="col labels"><span>Take</span><span class="${lim != null && held >= lim ? 'full' : ''}">Seeds${lim != null ? ` <b>${held}/${lim}</b>` : ''}</span><span>Worlds</span></div>${bank(s, p, seat, b, my)}</div>
      <div class="rv"><span class="l">Saved</span>${[0, 1, 2].map(i => { const id = p.reserved[i]; return !id ? '<div class="rc e"></div>' : hide ? hidden(id) : saved(CARDS[id], my && Engine.canAfford(p, id), mine); }).join('')}</div>
      <div class="act ${isMyTurn() ? 'mineturn' : ''}">${bar(s)}</div>
      <div id="fx"></div></div>`;
  }
  /* ---------- pop-ups ---------- */
  function openGarden(i) {
    const s = app.state; if (!s || !s.players[i]) return;
    const p = s.players[i];
    const sp = p.spirits.length ? `<p class="note">Spirits: ${p.spirits.map(id => esc(SPIRITS[id].name)).join(', ')}</p>` : '';
    openModal(`<div class="modal gardenmodal"><button class="x" data-act="closeModal">✕</button><div class="phone">${panelHTML(s, i).replace(/ data-anim="[^"]*"/g, '')}</div>${sp}</div>`, { kind: 'garden', i });
  }
  function openSpiritInfo(id) {
    const s = app.state, sp = SPIRITS[id]; if (!s || !sp) return;
    if (!s.spirits.some(x => String(x) === String(id))) { if (app.modal && app.modal.kind === 'spiritInfo') closeModal(); return; }
    const p = s.players[owner(s)], b = Engine.bonuses(p);
    openModal(`<div class="modal spiritinfo"><button class="x" data-act="closeModal">✕</button><div class="bigsp">${spirit(sp, b)}</div><h2>${esc(sp.name)}</h2>
      <p>Visits the first garden with these worlds and gives <b class="gold">${sp.points} ★</b>.</p>
      <div class="have">${Object.entries(sp.req).map(([c, n]) => `<span>${Art.gem(c)}<b>${Math.min(b[c], n)} of ${n}</b></span>`).join('')}</div></div>`, { kind: 'spiritInfo', id });
  }
  return { html, fit, card, spirit, openGarden, openSpiritInfo };
})();
