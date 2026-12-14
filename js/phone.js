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
    const st = o.deal ? `--d:${o.delay || 0}ms;` : '';
    return `<div class="k ${o.ok ? 'ok' : ''} ${o.deal ? 'deal' : ''}" data-c="${d.color}" ${o.attrs || ''} ${st ? `style="${st}"` : ''}>${picCard(d)}
      <div class="hd"><b>${d.points || ''}</b>${Art.gem(d.color)}</div>${costs(d)}</div>`;
  }

  /* ---------- what the other players did (phones only: each player on their own phone) ---------- */
  const watch = () => app.mode === 'phone';
  /* one turn = the main move, plus any seeds given back and the spirit that came after it */
  function turns(s, n = 8) {
    const out = [];
    for (const m of s.moves || []) {
      const t = out[out.length - 1];
      if ((m.type === 'discard' || m.type === 'spirit') && !(t && t.seat === m.seat)) continue; // its main move fell off the list
      if ((m.type === 'discard' || m.type === 'spirit') && t && t.seat === m.seat && t.type !== 'discard' && t.type !== 'spirit') {
        if (m.tokens) t.ret = m.tokens;
        if (m.spirit) t.spirit = m.spirit;
        if (m.triggeredFinal) t.triggeredFinal = true;
      } else out.push(Object.assign({}, m));
    }
    return out.reverse().slice(0, n);
  }
  /* the turns played by others since my own last turn, newest first */
  const turnPts = t => (t.type === 'buy' && CARDS[t.cardId] ? CARDS[t.cardId].points || 0 : 0) + (t.spirit && SPIRITS[t.spirit] ? SPIRITS[t.spirit].points : 0);
  const VERB = { take: 'gathered', buy: 'grew', reserve: 'saved', pass: 'passed', discard: 'returned seeds', spirit: 'welcomed a spirit' };
  const retN = t => t.ret ? TOKENS.reduce((n, c) => n + (t.ret[c] || 0), 0) : 0;
  const mt = c => `<span class="mt">${tokenHTML(c, null)}</span>`;
  const colorOf = i => AVATARS[i % 4][0];
  /* small icons for one turn: the seeds, the world (face down if it came off a deck), the spirit, the stars */
  function recap(t, size) {
    const d = CARDS[t.cardId];
    let h = '';
    if (t.type === 'take') h = (t.colors || []).map(mt).join('');
    else if ((t.type === 'buy' || t.type === 'reserve') && d) h = t.fromDeck ? `<i class="mk hid">${ROMAN[t.tier]}</i>` : `<i class="mk ${t.type === 'reserve' ? 'sv' : ''}" style="--c:${CINFO[d.color].hex}">${Art.gem(d.color)}</i>`;
    if (t.gold) h += mt(GOLD);
    if (t.type === 'discard' && t.tokens) h += TOKENS.filter(c => t.tokens[c]).map(mt).join('');
    if (retN(t)) h += size === 'row' ? `<em class="ret">returned</em>${TOKENS.filter(c => t.ret[c]).map(mt).join('')}` : `<em class="ret">−${retN(t)}</em>`;
    if (t.spirit) h += '<i class="spm">✦</i>';
    const p = turnPts(t);
    if (p) h += `<b class="rpts">+${p}★</b>`;
    return h;
  }
  /* the pop-up card after someone else's move */
  function spotHTML(s, t) {
    const p = s.players[t.seat], d = CARDS[t.cardId], k = size().k;
    let body = '';
    if ((t.type === 'buy' || t.type === 'reserve') && d) body = `<div class="spk" style="--k:${(k * 1.1).toFixed(3)}">${t.fromDeck ? `<div class="dk hid"><b>${ROMAN[t.tier]}</b><small>hidden</small></div>` : card(d)}</div>`;
    else if (t.type === 'take') body = `<div class="spt">${(t.colors || []).map(c => tokenHTML(c, null)).join('')}</div>`;
    else if (t.type === 'discard' && t.tokens) body = `<div class="spt sm">${TOKENS.filter(c => t.tokens[c]).map(c => tokenHTML(c, null)).join('')}</div>`;
    const side = [];
    const pts = t.type === 'buy' && d && d.points ? d.points : 0;
    if (pts) side.push(`<b class="big">+${pts}★</b>`);
    if (t.type === 'buy' && d) side.push(`<small>${esc(d.name)}</small>`);
    if (t.gold) side.push(`<span class="ln">+ ${mt(GOLD)} <small>Starlight</small></span>`);
    if (retN(t)) side.push(`<span class="ln"><small>returned</small> ${TOKENS.filter(c => t.ret[c]).map(mt).join('')}</span>`);
    if (t.spirit && SPIRITS[t.spirit]) side.push(`<span class="ln"><i class="spm">✦</i><small>${esc(SPIRITS[t.spirit].name)}</small> <b>+${SPIRITS[t.spirit].points}★</b></span>`);
    const verb = t.type === 'reserve' && t.fromDeck ? 'saved a hidden world' : t.type === 'reserve' ? 'saved a world' : t.type === 'buy' ? 'grew a world' : VERB[t.type] || '';
    return `<div class="sh">${avatarHTML(p.avatar, p.name, 'xs')}<b>${esc(p.name)}</b><span>${verb}</span></div>
      ${body || side.length ? `<div class="sb">${body}${side.length ? `<div class="ss">${side.join('')}</div>` : ''}</div>` : ''}
      ${t.triggeredFinal ? '<div class="fin">Final round!</div>' : ''}`;
  }
  /* shows the pop-up a moment after the move lands; returns when it will be gone */
  function spot(s, delay) {
    clearTimeout(app.spotT); clearTimeout(app.spotT2);
    const dur = s.current === app.seat ? 1500 : 2200;
    app.spotT = setTimeout(() => {
      if (!app.state || app.state.seq !== s.seq || !watch()) return;
      const t = turns(s, 1)[0], fx = $('.phone1 > #fx'), rows = $('.phone1 .rows');
      if (!t || t.seat === app.seat || !fx || !rows) return;
      let el = fx.querySelector('.spot'); const fresh = !el;
      if (fresh) { el = document.createElement('div'); el.className = 'spot'; fx.appendChild(el); }
      el.style.top = Math.round(rows.getBoundingClientRect().top - fx.getBoundingClientRect().top + 6) + 'px';
      el.style.setProperty('--a1', colorOf(s.players[t.seat].avatar));
      el.innerHTML = spotHTML(s, t);
      if (fresh) el.animate([{ opacity: 0, transform: 'translateX(-50%) translateY(14px) scale(.92)' }, { opacity: 1, transform: 'translateX(-50%)' }], { duration: Gfx.fast() ? 150 : 300, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
      app.spotT2 = setTimeout(hideSpot, dur);
    }, delay);
    return Date.now() + delay + dur;
  }
  /* it shrinks into the bottom bar, where the same move stays written */
  function hideSpot(now) {
    clearTimeout(app.spotT2);
    const el = $('.phone1 > #fx .spot'); if (!el) return;
    if (now === true) { el.remove(); return; }
    const r = $('.phone1 .recap'), calm = Gfx.fast() || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let to = { opacity: 0, transform: 'translateX(-50%) scale(.9)' };
    if (r && !calm) {
      const a = el.getBoundingClientRect(), b = r.getBoundingClientRect();
      to = { opacity: 0, transform: `translate(calc(-50% + ${Math.round(b.left + b.width / 2 - (a.left + a.width / 2))}px), ${Math.round(b.top + b.height / 2 - (a.top + a.height / 2))}px) scale(.2)` };
    }
    el.classList.add('going');
    el.animate([{ opacity: 1, transform: 'translateX(-50%)' }, to], { duration: calm ? 200 : 420, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).onfinish = () => el.remove();
  }
  function openMoves() {
    const s = app.state; if (!s) return;
    const rows = turns(s, 8).map(t => {
      const p = s.players[t.seat]; if (!p) return '';
      const me = watch() && t.seat === app.seat;
      return `<div class="mv ${me ? 'me' : ''} ${t.triggeredFinal ? 'fin' : ''}">${avatarHTML(p.avatar, p.name, 'xs')}<span class="who"><b>${me ? 'You' : esc(p.name)}</b><small>${VERB[t.type] || ''}</small></span><span class="ri">${recap(t, 'row')}</span><small class="rd">R${t.round || ''}</small></div>`;
    }).join('');
    openModal(`<div class="modal movesmodal"><button class="x" data-act="closeModal" aria-label="Close">✕</button><h2>Recent moves</h2>${rows || '<p class="note">No moves yet.</p>'}</div>`, { kind: 'moves' });
  }
  function saved(d, ok, mine) {
    return `<div class="rc ${ok ? 'ok' : ''}" data-anim="card-${d.id}" ${mine ? `data-act="rcard" data-id="${d.id}"` : ''}><span class="rp"><b>${d.points || ''}</b>${Art.gem(d.color)}</span>${costs(d)}</div>`;
  }
  /* sharing a device: while a bot plays, the phone is changing hands, so saved cards turn face down */
  const hidden = id => `<div class="rc back" data-anim="card-${id}"><b>${ROMAN[CARDS[id].tier]}</b></div>`;
  function spirit(sp, bon, o = {}) {
    const e = Object.entries(sp.req), need = e.reduce((n, x) => n + x[1], 0), got = e.reduce((n, [c, v]) => n + Math.min(v, bon[c] || 0), 0);
    return `<div class="sp" ${o.attrs || ''}>${Theme.painted() ? picSpirit(sp) : ''}<span class="pt">${sp.points}</span><div class="rqs">${e.map(([c, n]) => `<span>${Art.gem(c)}<b>${n}</b></span>`).join('')}</div>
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
  /* seeds are real chips in stacks: the top of each stack is where flights start and land */
  const chip = (c, i, cls = '', anim = '') => `<i class="ch ${cls}" style="--i:${i}" ${anim ? `data-anim="${anim}"` : ''}>${tokenHTML(c, null)}</i>`;
  /* chips still flying in (app.incoming) are drawn but hidden until they land */
  function stack(c, n, up, anim, key) {
    const inc = key ? Math.min(app.incoming[key] || 0, n) : 0;
    let h = '';
    for (let i = 0; i < n + up; i++) h += chip(c, i, i >= n ? 'up' : i >= n - inc ? `inc" data-inc="${key}` : '', i === n + up - 1 ? anim : '');
    return `<div class="stk" style="--cd:${CINFO[c].dark}">${h || chip(c, 0, 'ghost', anim)}</div>`;
  }
  /* the pick area at the top: one stack per colour; chips I picked float up off their stack */
  function bank(s, p, my) {
    return TOKENS.map(c => {
      const sel = app.sel.filter(x => x === c).length, res = c === GOLD && app.resMode && s.bank[c] > 0 ? 1 : 0, up = sel + res;
      return `<div class="col ${up ? 'sel' : ''} ${my && (c === GOLD ? Engine.canReserve(s, p) : s.bank[c] - sel > 0) ? 'can' : ''}" data-c="${c}" data-act="bank" data-color="${c}" aria-label="${CINFO[c].name}: ${s.bank[c]} left">
        ${stack(c, s.bank[c] - up, up, `bank-${c}`, `bank-${c}`)}</div>`;
    }).join('');
  }
  /* my holding area at the bottom: my chips, and the worlds I grew */
  function hold(p, seat, b, lim) {
    return TOKENS.map(c => `<div class="col" data-c="${c}">${stack(c, p.tokens[c], 0, `ptok-${seat}-${c}`, `ptok-${seat}-${c}`)}
      ${c === GOLD ? lim || '<span class="n ghost"></span>' : (v => `<span class="n w ${v ? '' : 'no'}" data-anim="pbon-${seat}-${c}" data-real="${b[c]}">${v}</span>`)(b[c] - Math.min(app.incoming[`pbon-${seat}-${c}`] || 0, b[c]))}</div>`).join('');
  }
  /* the bottom bar shows only when there is something to press; whose turn it is lives in the top bar */
  function bar(s) {
    const p = s.players[s.current];
    const say = (big, small) => `<div class="say"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</div>`;
    if (s.phase === 'over') return say('The gardens are complete') + '<button class="btn go" data-act="results">Results</button>';
    if (!isMyTurn() || (app.mode === 'phone' && app.pending)) return '';
    if (app.resMode) return say('Reserve', 'Tap a world, or a deck for a hidden one') + '<button class="btn" data-act="clear">Cancel</button>';
    if (app.sel.length) {
      const err = Engine.validateTake(s, app.sel);
      return `<div class="chips">${app.sel.map((c, i) => `<button class="chip" data-act="unsel" data-i="${i}" aria-label="Remove ${CINFO[c].name}">${tokenHTML(c, null)}</button>`).join('')}</div>
        <small class="why">${err ? app.sel.length < 3 ? 'Pick 3 different or 2 alike' : esc(err) : ''}</small><button class="btn" data-act="clear">Clear</button><button class="btn go" data-act="take" ${err ? 'disabled' : ''}>Gather</button>`;
    }
    if (s.phase === 'discard') return say('Too many seeds') + `<button class="btn go" data-act="openDiscard">Return ${s.discardNeed}</button>`;
    if (s.phase === 'spirit') return say('Choose a spirit') + '<button class="btn go" data-act="openSpirit">Choose</button>';
    if (!Engine.hasAnyMove(s, p)) return say('No move left') + '<button class="btn go" data-act="pass">Pass</button>';
    return '';
  }
  /* top bar: the player whose turn it is lights up and says so, "Your turn" included (owner, 2026-12-13: on your own turn the pill stayed narrow and you couldn't tell it was yours) */
  function pill(s, q, i, seat) {
    const on = s.current === i && s.phase !== 'over', me = on && isMyTurn() && !q.bot;
    const doing = !on ? '' : app.mode === 'phone' && app.pending && me ? 'sending…' : s.phase === 'discard' ? 'returning seeds' : s.phase === 'spirit' ? 'choosing a spirit' : me ? '' : q.bot ? 'thinking…' : 'choosing…';
    const name = me && (app.mode === 'phone' || s.players.filter(x => !x.bot).length < 2) ? 'Your turn' : esc(q.name) + (me ? '’s turn' : '');
    return `<button class="pl ${on ? 'on' : ''} ${me ? 'me' : ''} ${i === seat ? 'self' : ''} ${offline(i) ? 'off' : ''}" data-anim="player-${i}" data-act="garden" data-i="${i}" aria-label="${esc(q.name)}: ${Engine.points(q)} points. See garden">${avatarHTML(q.avatar, q.name)}${on ? `<span class="who"><i>${name}</i>${doing ? `<small>${doing}</small>` : ''}</span>` : ''}<b>${Engine.points(q)}</b></button>`;
  }
  function roundTag(s) {
    if (s.phase === 'over') return '<span class="rd"><b>Game over</b></span>';
    const tight = s.players.length > 3, G = Engine.goal(s);
    const g = G !== Engine.WIN_POINTS ? `<small>${G}★${tight ? '' : ' wins'}</small>` : '';
    return s.finalRound ? `<span class="rd fin"><b>${tight ? 'Final' : 'Final round'}</b>${g}</span>` : `<span class="rd"><b>${tight ? 'R' : 'Round '}${s.round}</b>${g}</span>`;
  }
  const offline = i => (app.host && app.host.seats[i] && !app.host.seats[i].bot && !app.host.seats[i].connected) || (app.mode === 'phone' && app.client && app.client.seats[i] && !app.client.seats[i].on);

  function html(s) {
    const seat = owner(s), p = s.players[seat], b = Engine.bonuses(p), mine = viewerSeat() === seat, my = mine && isMyTurn() && s.phase === 'play';
    const lim = isFinite(Engine.seedLimit(s)) ? Engine.seedLimit(s) : null, held = Engine.tokenTotal(p), hide = !mine && s.players.filter(q => !q.bot).length > 1;
    const pc = AVATARS[s.players[s.current].avatar % 4][1], dk = f => '#' + [1, 3, 5].map(i => Math.round(parseInt(pc.slice(i, i + 2), 16) * f + 14 * (1 - f)).toString(16).padStart(2, '0')).join('');
    return `<div class="phone1" style="${style()};--pc:${dk(.55)};--pcg:${pc}66">
      <div class="top">${s.players.map((q, i) => pill(s, q, i, seat)).join('')}${roundTag(s)}
        <button class="ib" data-act="menu" aria-label="Menu">☰</button></div>
      <div class="pick">${bank(s, p, my)}</div>
      <div class="mine">${hold(p, seat, b, lim != null ? `<span class="lim ${held >= lim ? 'full' : ''}" aria-label="Seeds held">${held}/${lim}</span>` : '')}</div>
      <div class="rows">${board(s, p, my)}</div>
      <div class="sps n${s.spirits.length}">${s.spirits.map(id => spirit(SPIRITS[id], b, { attrs: `data-anim="spirit-${id}" data-act="spiritInfo" data-id="${id}"` })).join('')}</div>
      <div class="rv">${[0, 1, 2].map(i => { const id = p.reserved[i]; return !id ? '<div class="rc e"></div>' : hide ? hidden(id) : saved(CARDS[id], my && Engine.canAfford(p, id), mine); }).join('')}</div>
      ${(b2 => `<div class="act ${b2 ? '' : 'none'} ${isMyTurn() ? 'mineturn' : ''}">${b2}</div>`)(bar(s))}
      <div id="fx"></div></div>`;
  }
  /* ---------- pop-ups ---------- */
  function openGarden(i) {
    const s = app.state; if (!s || !s.players[i]) return;
    const p = s.players[i];
    const sp = p.spirits.length ? `<p class="note">Spirits: ${p.spirits.map(id => esc(SPIRITS[id].name)).join(', ')}</p>` : '';
    const lt = watch() ? turns(s, 16).find(t => t.seat === i) : null;
    const last = lt ? `<div class="note lastturn">Last turn: ${VERB[lt.type] || ''} <span class="ri">${recap(lt, 'row')}</span> · R${lt.round || ''}</div>` : '';
    openModal(`<div class="modal gardenmodal"><button class="x" data-act="closeModal">✕</button><div class="phone">${panelHTML(s, i).replace(/ data-anim="[^"]*"/g, '')}</div>${last}${sp}</div>`, { kind: 'garden', i });
  }
  function openSpiritInfo(id) {
    const s = app.state, sp = SPIRITS[id]; if (!s || !sp) return;
    if (!s.spirits.some(x => String(x) === String(id))) { if (app.modal && app.modal.kind === 'spiritInfo') closeModal(); return; }
    const p = s.players[owner(s)], b = Engine.bonuses(p);
    openModal(`<div class="modal spiritinfo"><button class="x" data-act="closeModal">✕</button><div class="bigsp">${spirit(sp, b)}</div><h2>${esc(sp.name)}</h2>
      <p>Visits the first garden with these worlds and gives <b class="gold">${sp.points} ★</b>.</p>
      <div class="have">${Object.entries(sp.req).map(([c, n]) => `<span>${Art.gem(c)}<b>${Math.min(b[c], n)} of ${n}</b></span>`).join('')}</div></div>`, { kind: 'spiritInfo', id });
  }
  return { html, fit, card, spirit, openGarden, openSpiritInfo, openMoves, spot, hideSpot, watch };
})();
