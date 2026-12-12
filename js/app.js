'use strict';
/* =========================================================================
   STARBLOOM — UI, animation, sound, and phone/TV networking
   ========================================================================= */
/* COLORS, GOLD, TOKENS, CINFO, CARDS, SPIRITS, ROMAN, TIER_NAMES are globals from engine.js */
const PEER_PREFIX = 'starbloom-v1-';
const AVATARS = [['#ff9a8b', '#ff5277'], ['#7afcff', '#3b82f6'], ['#d4fc79', '#10b981'], ['#ffe08a', '#c98500']];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(k); } catch { } },
};

const app = {
  mode: null,          // 'local' | 'host' | 'phone' | null
  layout: 'stage',     // 'stage' (TV/tablet) | 'compact' (phone)
  state: null, seat: null, sel: [], scale: 1,
  prevBoard: null, turnKey: null, host: null, client: null, incoming: {},
  botTimer: null, modal: null, discard: null, pending: false, resMode: false, overShown: false,
};

/* ======================================================================= */
/* Sound — tiny WebAudio synth (no audio files)                             */
/* ======================================================================= */
const Sound = {
  ctx: null, on: store.get('starbloom-sound', true), _m: null,
  unlock() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  },
  master() {
    if (this._m) return this._m;
    const c = this.ctx; const m = c.createGain(); m.gain.value = .8;
    const dl = c.createDelay(); dl.delayTime.value = .19; const fb = c.createGain(); fb.gain.value = .3;
    const lp = c.createBiquadFilter(); lp.frequency.value = 2600;
    m.connect(c.destination); m.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(c.destination);
    return this._m = m;
  },
  note(fr, t = 0, d = .5, type = 'sine', v = .1) {
    if (!this.on || !this.ctx || Cast.audio()) return; // while casting, the TV page makes the sound
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + t;
    o.type = type; o.frequency.value = fr;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .012); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(g); g.connect(this.master()); o.start(t0); o.stop(t0 + d + .05);
  },
  chime(fr, t = 0, v = .09) { this.note(fr, t, 1.3, 'sine', v); this.note(fr * 2, t, .6, 'triangle', v * .3); this.note(fr * 3.01, t, .35, 'sine', v * .15); },
  take(n) { const sc = [659.25, 783.99, 880, 1046.5]; for (let i = 0; i < n; i++) this.chime(sc[i % 4], i * .09); },
  buy() { [523.25, 659.25, 783.99, 1046.5].forEach((fr, i) => this.chime(fr, i * .07)); },
  reserve() { this.chime(440); this.chime(659.25, .1); },
  spirit() { [392, 493.88, 587.33, 783.99].forEach(fr => this.chime(fr, 0, .07)); this.chime(987.77, .3); this.chime(1174.66, .45); },
  turn() { this.note(880, 0, .3, 'sine', .1); this.note(1318.5, .09, .5, 'sine', .08); },
  tick() { this.note(1250, 0, .08, 'triangle', .04); },
  error() { this.note(190, 0, .22, 'sawtooth', .04); this.note(150, .08, .25, 'sawtooth', .04); },
  final() { [261.63, 329.63, 392, 523.25].forEach(fr => this.chime(fr / 2, 0, .08)); this.chime(523.25, .4); },
  win() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((fr, i) => this.chime(fr, i * .14, .08)); },
};

/* ======================================================================= */
/* Graphics level: 'auto' | 'high' | 'fast'                                  */
/* ======================================================================= */
const Gfx = {
  pref: store.get('starbloom-gfx', 'auto'),
  slow: store.get('starbloom-slow2', false), // remembered result of the speed check
  checked: false,
  oldPhone() {
    const m = /(?:iPhone )?OS (\d+)_/.exec(navigator.userAgent);
    return (m && +m[1] < 16) || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 3;
  },
  /* The web browser built into a TV is far weaker than a phone, so it gets still pictures and recorded music. */
  tvBrowser: /smart-?tv|smarttv|tizen|web0s|webos|netcast|vidaa|hisense|hbbtv|bravia|viera|aquos|philipstv|googletv|android ?tv|\baft[a-z0-9]{1,5}\b|crkey|roku/i.test(navigator.userAgent),
  slowTV: store.get('starbloom-slow-tv', false), // a big screen that failed the speed check
  tv() { return !Cast.isTV && (this.tvBrowser || (this.slowTV && Math.min(screen.width, screen.height) >= 600)); },
  /* Smooth: keeps the moves and celebrations but nothing that moves all the time, so the picture is cheap to send to a TV. */
  smooth() { return this.pref === 'smooth' || (this.pref === 'auto' && /^host/.test(app.mode || '')) || Cast.isTV; },
  fast() { return Cast.on() || this.pref === 'fast' || (this.pref === 'auto' && this.tv()) || (this.pref === "auto" && Math.min(screen.width, screen.height) < 600 && (this.slow || this.oldPhone())); },
  apply() {
    const c = document.documentElement.classList;
    c.toggle('gfx-fast', this.fast());
    c.toggle('gfx-tv', this.tv() && this.fast() && !Cast.on());
    c.toggle('gfx-smooth', this.smooth() && !this.fast());
    c.toggle('ui-compact', !!app.mode && app.layout === 'compact');
  },
  cycle() {
    this.pref = { auto: 'smooth', smooth: 'fast', fast: 'high', high: 'auto' }[this.pref] || 'auto'; store.set('starbloom-gfx', this.pref);
    if (this.pref === 'auto') { this.slow = this.slowTV = false; this.checked = false; store.del('starbloom-slow2'); store.del('starbloom-slow-tv'); }
    this.apply();
  },
  label() { return { auto: 'Auto' + (this.fast() ? ' (fast)' : this.smooth() ? ' (smooth)' : ''), smooth: 'Smooth (best for casting)', fast: 'Fast', high: 'High' }[this.pref]; },
  /* A few seconds into a phone game, count frames. If it is choppy, switch to fast. */
  check() {
    if (this.checked || this.pref !== 'auto' || this.fast() || Cast.isTV || Cast.on()) return;
    this.checked = true;
    setTimeout(() => {
      if (document.hidden) { this.checked = false; return; }
      let n = 0, moved = false; const t0 = performance.now();
      const away = () => { moved = true; document.removeEventListener('visibilitychange', away); };
      document.addEventListener('visibilitychange', away);
      const tick = t => {
        if (document.hidden) { this.checked = false; return; }
        n++;
        if (t - t0 < 2000) { requestAnimationFrame(tick); return; }
        if (t - t0 > 4000 || moved) { this.checked = false; return; } // the page was hidden meanwhile: no verdict
        const big = app.layout === 'stage' && Math.min(screen.width, screen.height) >= 600;
        if (Cast.on() || this.pref !== 'auto') return;
        if (n / ((t - t0) / 1000) < (big ? 25 : 28)) { if (big) { this.slowTV = true; store.set('starbloom-slow-tv', true); } else { this.slow = true; store.set('starbloom-slow2', true); } this.apply(); if (app.state) renderGame(); }
      };
      requestAnimationFrame(tick);
    }, 3500);
  },
};

/* ======================================================================= */
/* Animated starfield background                                             */
/* ======================================================================= */
function startBackground() {
  const cv = $('#bg'), ctx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W, H, still = '';
  const size = () => { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; still = ''; };
  size(); addEventListener('resize', size);
  const DEF = { motes: ['255,106,61', '58,168,255', '47,227,154', '230,240,255', '179,107,255', '255,207,63'], rise: 1, stars: 1, size: [10, 38] };
  let sky = null, skyId = '', sprites = [];
  const glow = c => {
    const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${c},1)`); gr.addColorStop(.2, `rgba(${c},.5)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return s;
  };
  const few = innerWidth < 700;
  const stars = Array.from({ length: few ? 90 : 170 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + .3, p: Math.random() * 6.28, s: .4 + Math.random() * 1.6 }));
  /* motes rise (embers, spores) or fall (snow), as the theme says */
  const mk = () => { const [a, b] = sky.size, up = sky.rise > 0; return { x: Math.random(), y: up ? 1.1 : -.1, r: a + Math.random() * (b - a), vy: (up ? -1 : 1.6) * (0.00004 + Math.random() * 0.00012), vx: (Math.random() - .5) * 0.00006, c: Math.floor(Math.random() * 6), a: .15 + Math.random() * .4, p: Math.random() * 6.28 }; };
  let motes = [];
  const reskin = () => {
    skyId = Theme.id; sky = { ...DEF, ...(Theme.t.sky || {}) };
    sprites = sky.motes.map(glow);
    motes = Array.from({ length: few ? 22 : 44 }, () => { const m = mk(); m.y = Math.random(); return m; });
    still = '';
  };
  reskin();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastT = 0;
  function frame(t) {
    const cl = document.documentElement.classList;
    if (cl.contains('gfx-fast') && !reduce) { still = ''; ctx.clearRect(0, 0, W, H); setTimeout(() => requestAnimationFrame(frame), 1000); return; }
    if (cl.contains('gfx-smooth')) { // one still picture of the sky
      if (still === W + 'x' + H) { setTimeout(() => requestAnimationFrame(frame), 500); return; }
      still = W + 'x' + H;
    } else still = '';
    if (cl.contains('ui-compact') && !reduce && t - lastT < 48) { requestAnimationFrame(frame); return; }
    if (skyId !== Theme.id) reskin();
    const dt = Math.min(50, t - lastT || 16); lastT = t;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of stars) {
      const a = .25 + .75 * Math.abs(Math.sin(t * .0006 * s.s + s.p));
      ctx.fillStyle = `rgba(255,255,255,${a * .8 * sky.stars})`;
      ctx.fillRect(s.x * W, s.y * H, s.r * dpr, s.r * dpr);
    }
    for (const m of motes) {
      m.y += m.vy * dt; m.x += m.vx * dt + Math.sin(t * .0004 + m.p) * 0.00004 * dt;
      if (m.y < -0.1 || m.y > 1.1) Object.assign(m, mk());
      const rr = m.r * dpr * (1 + .15 * Math.sin(t * .002 + m.p));
      ctx.globalAlpha = m.a; ctx.drawImage(sprites[m.c], m.x * W - rr, m.y * H - rr, rr * 2, rr * 2);
    }
    ctx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ======================================================================= */
/* Small UI helpers                                                          */
/* ======================================================================= */
function toast(msg, kind = '') {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.innerHTML = msg;
  box.appendChild(el);
  while (box.children.length > (compact() ? 1 : 3)) box.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3100);
}
function banner(title, sub = '') {
  $$('.banner').forEach(b => b.remove());
  const el = document.createElement('div'); el.className = 'banner';
  el.innerHTML = `<div class="b-title">${title}</div>${sub ? `<div class="b-sub">${sub}</div>` : ''}`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 2100);
}
function openModal(html, info = {}) {
  const was = app.modal, cur = $('#overlay .backdrop > .modal'); app.modal = info;
  /* same pop-up, new numbers: update it in place so it does not blink or lose its scroll */
  if (cur && was && ((info.kind === 'garden' && was.kind === 'garden' && was.i === info.i) || (info.kind === 'spiritInfo' && was.kind === 'spiritInfo' && was.id === info.id) || (info.kind === 'moves' && was.kind === 'moves'))) {
    const t = document.createElement('template'); t.innerHTML = html.trim(); morph(cur, t.content.firstElementChild); return;
  }
  $('#overlay').innerHTML = `<div class="backdrop" data-act="backdrop">${html}</div>`;
}
function closeModal() { app.modal = null; $('#overlay').innerHTML = ''; }
function avatarHTML(i, name, cls = '') {
  const [a, b] = AVATARS[i % 4];
  return `<span class="avatar ${cls}" style="--a1:${a};--a2:${b}">${esc(((name || '?').trim()[0] || '?').toUpperCase())}</span>`;
}
/* ---------- full screen ---------- */
const fsSupported = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const FS_IN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const FS_OUT = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
function fsBtnHTML(cls = 'iconbtn') {
  if (!fsSupported()) return '';
  const on = isFs();
  return `<button class="${cls} fsbtn" data-act="fullscreen" title="${on ? 'Exit full screen' : 'Full screen'}" aria-label="${on ? 'Exit full screen' : 'Full screen'}">${on ? FS_OUT : FS_IN}</button>`;
}
function toggleFullscreen() {
  try {
    if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const el = document.documentElement;
      const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => toast('Full screen isn’t available here', 'err'));
    }
  } catch { toast('Full screen isn’t available here', 'err'); }
}
function updateFsButtons() {
  const on = isFs();
  $$('.fsbtn').forEach(b => { b.innerHTML = on ? FS_OUT : FS_IN; b.title = b.ariaLabel = on ? 'Exit full screen' : 'Full screen'; });
  if (app.modal?.kind === 'menu') openMenu();
}
document.addEventListener('fullscreenchange', updateFsButtons);
document.addEventListener('webkitfullscreenchange', updateFsButtons);
const screenTools = (cast = false) => `<div class="screen-tools">${cast ? Cast.btn() : ""}${fsBtnHTML()}${Music.btn()}</div>`;

async function keepAwake() {
  try { if ('wakeLock' in navigator && !app.wake) { app.wake = await navigator.wakeLock.request('screen'); app.wake.addEventListener('release', () => app.wake = null); } } catch { }
}

/* ======================================================================= */
/* Components                                                                */
/* ======================================================================= */
const compact = () => app.layout === 'compact';
const rasterArt = () => compact() || (Gfx.tv() && Gfx.fast()); // one ready-made picture instead of hundreds of live shapes
const picCard = card => rasterArt() ? Art.img('c-' + card.id, () => Art.cardArt(card), 360, 504) : Art.cardArt(card);
const picDeck = t => rasterArt() ? Art.img('d-' + t, () => Art.deckArt(t), 300, 420) : Art.deckArt(t);
const picSpirit = sp => rasterArt() ? Art.img('s-' + sp.id, () => Art.spiritArt(sp), 300, 300) : Art.spiritArt(sp);
function tokenHTML(c, n, cls = '') {
  let sh = '';
  if (n != null && n > 0) { const L = []; for (let k = 1; k <= Math.min(n, 7); k++) L.push(`0 ${(k * .2).toFixed(2)}em 0 ${k % 2 ? CINFO[c].dark : '#05060f'}`); sh = L.join(',') + ','; }
  return `<div class="token ${n === 0 ? 'empty' : ''} ${cls}" data-c="${c}" style="box-shadow:${sh}0 ${n ? 1.6 : .4}em 1.2em rgba(0,0,0,.55)">${Art.gem(c)}${n != null ? `<span class="count">${n}</span>` : ''}</div>`;
}
function cardHTML(card, o = {}) {
  const cost = COLORS.filter(c => card.cost[c]).map(c => `<div class="pip" data-c="${c}"><span>${card.cost[c]}</span></div>`).join('');
  const attrs = o.src === 'board' ? `data-act="card" data-tier="${o.tier}" data-slot="${o.slot}"` : o.src === 'reserve' ? `data-act="rcard" data-id="${card.id}"` : '';
  let style = '';
  if (o.deal) style += `--d:${o.dealDelay || 0}ms;`;
  return `<div class="card t${card.tier} ${o.afford ? 'afford' : ''} ${o.deal ? 'deal' : ''} ${o.cls || ''}" data-c="${card.color}" ${o.noanim ? '' : `data-anim="card-${card.id}"`} ${attrs} style="${style}">
    ${o.pic || picCard(card)}
    <div class="band">${card.points ? `<span class="pts">${card.points}</span>` : '<span></span>'}${Art.gem(card.color, 'bonus')}</div>
    <div class="cost">${cost}</div>
    <div class="cname">${esc(card.name)}</div>
    ${o.afford ? '<div class="afford-tag">✓</div>' : ''}
  </div>`;
}
function deckHTML(s, t) {
  const n = s.decks[t].length;
  return `<div class="deck t${t} ${n ? '' : 'empty'}" data-anim="deck-${t}" ${n ? `data-act="deck" data-tier="${t}"` : ''}>${picDeck(t)}<div class="roman">${ROMAN[t]}</div><div class="dcount">${n}</div></div>`;
}
function spiritHTML(sp, o = {}) {
  return `<div class="spirit ${o.cls || ''}" data-c="${sp.primary}" ${o.noanim ? '' : `data-anim="spirit-${sp.id}"`} ${o.pick ? `data-act="spiritPick" data-id="${sp.id}"` : ''}>
    ${o.pic || picSpirit(sp)}<div class="ppts">3</div>
    <div class="preq">${Object.entries(sp.req).map(([c, n]) => `<div class="rq" data-c="${c}"><span>${n}</span></div>`).join('')}</div>
    <div class="pname">${esc(sp.name)}</div></div>`;
}
function isMyTurn() {
  const s = app.state; if (!s || s.phase === 'over') return false;
  if (app.mode === 'local') return !s.players[s.current].bot;
  if (app.mode === 'phone') return s.current === app.seat && !app.pending;
  return false;
}
function viewerSeat() {
  const s = app.state; if (!s) return null;
  if (app.mode === 'phone') return app.seat;
  if (app.mode === 'local') return s.players[s.current].bot ? null : s.current;
  return null;
}
function boardHTML(s) {
  const vs = viewerSeat(); const me = vs != null ? s.players[vs] : null; const my = isMyTurn() && s.phase === 'play';
  const first = !app.prevBoard; const prev = app.prevBoard || new Set();
  let k = 0;
  return `<div class="spirits-row">${s.spirits.map(id => spiritHTML(SPIRITS[id])).join('')}</div>` +
    [3, 2, 1].map(t => `<div class="tier-row" data-tier="${t}">${deckHTML(s, t)}${s.board[t].map((id, slot) => {
      if (!id) return `<div class="card empty"></div>`;
      const deal = !prev.has(id);
      return cardHTML(CARDS[id], { tier: t, slot, src: 'board', afford: my && me && Engine.canAfford(me, id), deal, dealDelay: first ? 120 + (k++) * 70 : 520 });
    }).join('')}</div>`).join('');
}
function bankHTML(s) {
  const my = isMyTurn() && s.phase === 'play';
  return TOKENS.map(c => {
    const seln = app.sel.filter(x => x === c).length; const shown = s.bank[c] - seln;
    const res = c === GOLD && app.resMode;
    return `<div class="pile ${seln || res ? 'sel' : ''} ${my && (c === GOLD ? Engine.canReserve(s, s.players[s.current]) : shown > 0) ? 'can' : ''}" data-c="${c}" data-anim="bank-${c}" data-act="bank" data-color="${c}">
      ${tokenHTML(c, shown - (res && shown > 0 ? 1 : 0))}${seln ? `<span class="selbadge">+${seln}</span>` : res && shown > 0 ? '<span class="selbadge">+1</span>' : ''}<div class="plabel">${CINFO[c].name}</div></div>`;
  }).join('');
}
function panelHTML(s, i) {
  const p = s.players[i]; const b = Engine.bonuses(p); const pts = Engine.points(p);
  const active = s.current === i && s.phase !== 'over';
  const isMe = viewerSeat() === i;
  let conn = '';
  if (app.host) { const seat = app.host.seats[i]; if (seat && !seat.bot && !seat.connected) conn = '<span class="tag off">offline</span>'; }
  if (app.mode === 'phone' && app.client) { const seat = app.client.seats[i]; if (seat && !seat.on) conn = '<span class="tag off">offline</span>'; }
  const winner = s.phase === 'over' && s.winners?.includes(i);
  return `<div class="panel ${active ? 'active' : ''} ${isMe ? 'me' : ''} ${winner ? 'winner' : ''}" data-anim="player-${i}">
    <div class="ph">${avatarHTML(p.avatar, p.name)}
      <div class="pn"><div class="name">${esc(p.name)}${p.bot ? ' <span class="tag">bot</span>' : ''}${conn}${isMe && app.mode === 'phone' ? ' <span class="tag you">you</span>' : ''}</div>
      <div class="sub">${p.cards.length} worlds · ${Engine.tokenTotal(p)}${Engine.seedLimit(s) === Infinity ? "" : "/" + Engine.seedLimit(s)} seeds</div></div>
      <div class="pspirits">${p.spirits.map(id => `<span class="mini-spirit" data-c="${SPIRITS[id].primary}" title="${esc(SPIRITS[id].name)}">✦</span>`).join('')}</div>
      <div class="glory"><span>${pts}</span><small>★</small></div></div>
    <div class="pbody"><div class="res-row">${TOKENS.map(c => `<div class="res" data-c="${c}">
        ${c !== GOLD ? `<div class="bon ${b[c] ? '' : 'zero'}" data-anim="pbon-${i}-${c}">${b[c]}</div>` : '<div class="bon ghost"></div>'}
        <div class="tok ${p.tokens[c] ? '' : 'zero'}" data-anim="ptok-${i}-${c}">${Art.gem(c)}<b>${p.tokens[c]}</b></div></div>`).join('')}</div>
      <div class="reserved">${[0, 1, 2].map(k => {
        const id = p.reserved[k]; if (!id) return '<div class="rslot"></div>';
        if (isMe) return cardHTML(CARDS[id], { src: 'reserve', cls: 'mini', afford: isMyTurn() && s.phase === 'play' && Engine.canAfford(p, id) });
        return `<div class="rback t${CARDS[id].tier}" data-anim="card-${id}">${picDeck(CARDS[id].tier)}<span>${ROMAN[CARDS[id].tier]}</span></div>`;
      }).join('')}</div></div>
  </div>`;
}
function selectionHTML() {
  const err = Engine.validateTake(app.state, app.sel);
  return `<div class="selwrap"><div class="selchips">${app.sel.map((c, i) => `<button class="selchip" data-act="unsel" data-i="${i}">${tokenHTML(c, null)}</button>`).join('')}</div>
    <button class="btn gold" data-act="take" ${err ? 'disabled' : ''}>Gather</button><button class="btn ghost" data-act="clear">Clear</button></div>
    ${err ? `<span class="hint">${esc(err)}</span>` : ''}`;
}
function statusHTML() {
  const s = app.state, p = s.players[s.current];
  let left = `<span class="roundchip">Round ${s.round}${Engine.goal(s) !== Engine.WIN_POINTS ? ` · ${Engine.goal(s)} ★ to win` : ''}</span>${s.finalRound && s.phase !== 'over' ? '<span class="badge-final">Final round</span>' : ''}`;
  if (s.phase === 'over') return left + `<span class="who">The gardens are complete</span><button class="btn gold" data-act="results">Results</button>`;
  if (app.mode === 'phone' && app.pending) return left + `<span class="hint">Sending…</span>`;
  if (isMyTurn()) {
    if (app.resMode) return left + `<span class="who">Reserve</span><span class="hint">Tap a world, or a deck for a hidden one</span><button class="btn ghost" data-act="clear">Cancel</button>`;
    if (app.sel.length) return left + selectionHTML();
    if (s.phase === 'discard') return left + `<span class="who">Too many seeds</span><button class="btn gold" data-act="openDiscard">Return ${s.discardNeed}</button>`;
    if (s.phase === 'spirit') return left + `<span class="who">Two spirits want to visit!</span><button class="btn gold" data-act="openSpirit">Choose</button>`;
    const me = s.players[s.current];
    const pass = !Engine.hasAnyMove(s, me) ? `<button class="btn" data-act="pass">Pass</button>` : '';
    const who = app.mode === 'phone' ? '<span class="who">Your turn</span>' : `${avatarHTML(p.avatar, p.name, 'sm')}<span class="who">${esc(p.name)}</span>`;
    return left + who + `<span class="hint">Tap seeds to gather · tap a world to grow · tap ${esc(CINFO[GOLD].name)} to reserve</span>${pass}`;
  }
  return left + `${avatarHTML(p.avatar, p.name, 'sm')}<span class="who">${esc(p.name)}</span><span class="hint">${p.bot ? 'is thinking…' : 'is choosing…'}</span>`;
}

/* ======================================================================= */
/* Screens                                                                   */
/* ======================================================================= */
/* A "party" is a room run by one of the players' phones, with no TV. That phone also plays, in seat 0. */
const party = () => !!(app.host && app.host.party);
const hosting = () => app.mode === 'host' || (party() && app.mode === 'phone');
function clearJoinLink() { if (!app.tv && new URLSearchParams(location.search).has('join')) history.replaceState(null, '', location.pathname); }
function saveParty() {
  const h = app.host; if (!party() || !h.code) return;
  const old = store.get('starbloom-party', null), live = h.started && app.state;
  if (!live && old && old.state && old.state.phase !== 'over' && old.code !== h.code) return; // keep an unfinished game until a new one starts
  store.set('starbloom-party', { code: h.code, seats: h.seats.filter((x, i) => live || x.bot || i === 0).map(x => ({ name: x.name, cid: x.cid, bot: x.bot })), limit: h.limit, goal: h.goal, state: live ? app.state : null });
}
function showTitle() {
  if (party() && store.get('starbloom-party', null)?.code === app.host.code) store.del('starbloom-party');
  clearJoinLink();
  cleanupNet(); clearTimeout(app.botTimer);
  Object.assign(app, { mode: null, state: null, seat: null, sel: [], prevBoard: null });
  closeModal();
  if (Theme.restore()) { Art.reset(); Music.retheme(); } // left a room that had another theme
  const saved = store.get('starbloom-local', null), savedP = store.get('starbloom-party', null);
  $('#app').innerHTML = `<div class="screen title">${screenTools()}
    <div class="logo-wrap">
      <div class="orbit">${TOKENS.map((c, i) => `<div class="orb" style="--i:${i}" data-c="${c}">${Art.gem(c)}</div>`).join('')}</div>
      <h1 class="logo">${Theme.logo()}</h1>
      <p class="tagline">${Theme.t.tagline}</p>
    </div>
    <div class="menu">
      ${saved && saved.phase !== 'over' ? `<button class="btn big gold" data-act="resume"><span class="ic">↻</span><span><b>Resume game</b><small>${saved.players.map(p => esc(p.name)).join(' · ')}</small></span></button>` : ''}
      ${savedP ? `<button class="btn big gold" data-act="partyResume"><span class="ic">↻</span><span><b>${savedP.state ? 'Back to our phone game' : 'Reopen my room'}</b><small>Room ${esc(savedP.code)} · ${savedP.seats.map(p => esc(p.name)).join(' · ')}</small></span></button>` : ''}
      <button class="btn big" data-act="partySetup"><span class="ic">👥</span><span><b>Play together on phones</b><small>No TV needed: start a room on this phone</small></span></button>
      <button class="btn big" data-act="join"><span class="ic">📱</span><span><b>Join a game</b><small>Enter the room code from the TV or a friend’s phone</small></span></button>
      <button class="btn big" data-act="local"><span class="ic">✿</span><span><b>Share one device</b><small>Pass one phone or tablet around</small></span></button>
      <button class="btn big" data-act="host"><span class="ic">📺</span><span><b>Host on the TV</b><small>Everyone plays on their phone</small></span></button>
      ${Cast.supported() ? `<button class="btn big" data-act="cast"><span class="ic">📡</span><span><b>${Cast.label()}</b><small>Show the game on a Chromecast or Google TV</small></span></button>` : ''}
      <div class="row-ghost"><button class="btn ghost" data-act="themes">🎨 Theme: ${Theme.t.title}</button><button class="btn ghost" data-act="rules">How to play</button></div>
    </div>
    <footer>2–4 players · about 30 minutes</footer>
  </div>`;
}

const setup = { players: store.get('starbloom-setup', [
  { name: 'Player 1', kind: 'human' }, { name: 'Player 2', kind: 'human' }, { name: 'Player 3', kind: 'off' }, { name: 'Player 4', kind: 'off' }]) };
/* ---------- seed limit: chosen before a game, remembered on this device, off by default ---------- */
const okLimit = v => Engine.LIMITS.includes(v);
function savedLimit() { const v = store.get('starbloom-limit', null); return okLimit(v) ? v : null; }
const limitName = v => v === null ? 'No limit' : String(v);
const limitHTML = (cur, act) => `<div class="optrow"><span>Seed limit</span><div class="seg">${Engine.LIMITS.map(v => `<button class="${v === cur ? 'on' : ''}" ${v === cur ? 'aria-pressed="true"' : ''} data-act="${act}" data-v="${v === null ? '' : v}">${limitName(v)}</button>`).join('')}</div></div>`;
const limitOf = el => el.dataset.v === '' ? null : +el.dataset.v;
/* points to win: same idea, 15 by default */
function savedGoal() { const v = store.get('starbloom-goal', null); return Engine.GOALS.includes(v) ? v : Engine.WIN_POINTS; }
const goalHTML = (cur, act) => `<div class="optrow"><span>Points to win</span><div class="seg">${Engine.GOALS.map(v => `<button class="${v === cur ? 'on' : ''}" ${v === cur ? 'aria-pressed="true"' : ''} data-act="${act}" data-v="${v}">${v} ★</button>`).join('')}</div></div>`;
function hostSetGoal(v) { const h = app.host; if (!h || h.started || !Engine.GOALS.includes(v)) return; h.goal = v; store.set('starbloom-goal', v); hostRefresh(); }
const curGoal = () => app.state ? Engine.goal(app.state) : app.host && app.host.goal ? app.host.goal : app.client && app.client.goal ? app.client.goal : savedGoal();
function hostSetLimit(v) { const h = app.host; if (!h || h.started || !okLimit(v)) return; h.limit = v; store.set('starbloom-limit', v); hostRefresh(); }
function showLocalSetup() {
  Cast.stop();
  $('#app').innerHTML = `<div class="screen setup"><button class="back" data-act="back">← Menu</button>${screenTools()}
    <h2 class="h-title">Who's playing?</h2>
    <div class="setup-list glass">${setup.players.map((p, i) => `<div class="setup-row ${p.kind === 'off' ? 'off' : ''}">
      ${avatarHTML(i, p.name)}<input class="field" data-i="${i}" maxlength="14" value="${esc(p.name)}" ${p.kind === 'off' ? 'disabled' : ''} aria-label="Player ${i + 1} name">
      <div class="seg">${['human', 'bot', 'off'].map(k => `<button class="${p.kind === k ? 'on' : ''}" data-act="kind" data-i="${i}" data-k="${k}">${{ human: 'Player', bot: 'Bot', off: '—' }[k]}</button>`).join('')}</div>
    </div>`).join('')}${limitHTML(savedLimit(), 'limitLocal')}${goalHTML(savedGoal(), 'goalLocal')}</div>
    <button class="btn gold xl" data-act="startLocal">Begin</button></div>`;
}
function startLocal() {
  const ps = setup.players.filter(p => p.kind !== 'off');
  if (ps.length < 2) { toast('You need at least 2 players', 'err'); Sound.error(); return; }
  store.set('starbloom-setup', setup.players);
  app.mode = 'local'; resetView(); keepAwake();
  setState(Engine.newGame(ps.map(p => ({ name: p.name.trim() || 'Gardener', bot: p.kind === 'bot' })), undefined, { maxSeeds: savedLimit(), goal: savedGoal() }));
}
function resumeLocal() {
  const s = store.get('starbloom-local', null); if (!s) return showTitle();
  Cast.stop();
  app.mode = 'local'; resetView(); keepAwake(); setState(s);
}
function resetView() { landAll(); clearTimeout(app.spotT); clearTimeout(app.spotT2); app.spotUntil = 0; if (typeof Phone !== "undefined") Phone.hideSpot(true); app.state = null; app.lastSeat = null; app.prevBoard = null; app.sel = []; app.resMode = false; app.turnKey = null; app.overShown = false; app.pending = false; closeModal(); }

function rulesHTML() {
  const cur = app.state ? Engine.seedLimit(app.state) : app.host ? app.host.limit : app.client && app.client.limit !== undefined ? app.client.limit : savedLimit();
  const lim = cur === Infinity ? null : cur;
  return `<div class="modal rules"><button class="x" data-act="closeModal">✕</button>
    <h2>How to play</h2>
    <p class="lead">You are cosmic gardeners. Gather starseeds, grow worlds, and attract constellation spirits.
    The first gardener to reach <b>${curGoal()} ★ Radiance</b> triggers the final round — finish the round, and the most radiant garden wins (tie: fewest worlds).</p>
    <div class="legend">${TOKENS.map(c => `<div data-c="${c}">${Art.gem(c)}<b>${CINFO[c].name}</b><small>${CINFO[c].desc}</small></div>`).join('')}</div>
    <div class="rules-grid">
      <div><h3>On your turn, do one thing</h3><ul>
        <li><b>Gather 3 different seeds.</b></li>
        <li><b>Gather 2 of the same seed</b> — only from a pile with 4 or more.</li>
        <li><b>Reserve a world</b> from the table or a deck (max 3) and gain 1 ★ Starlight, the wild seed.</li>
        <li><b>Grow a world</b> — pay its seed cost, from the table or your reserve.</li></ul></div>
      <div><h3>Worlds</h3><p>Each world you grow gives a <b>permanent seed</b> of its kind: a discount on every future world. Many give ★ Radiance too.</p>
        <h3>Constellation spirits</h3><p>When your worlds match a spirit's requirements, it visits you at the end of your turn: <b>+3 ★</b>.</p>
        <h3>Seed limit</h3><p>${lim === null ? "There is no limit on how many seeds you can hold." : `Hold at most ${lim} seeds at the end of your turn.`} You can change this, and the points to win, before a game starts.</p></div>
    </div></div>`;
}

/* ======================================================================= */
/* Game rendering                                                            */
/* ======================================================================= */
function chooseLayout() {
  if (app.mode === 'phone') return 'compact';
  if (app.mode === 'host') return 'stage';
  return (innerWidth < 900 && innerHeight > innerWidth) || innerWidth < 600 ? 'compact' : 'stage';
}
/* Update only the parts of the page that changed, so a tap never rebuilds the whole board. */
function morph(old, nu) {
  if (old.id === 'fx') return;
  for (const a of [...old.attributes]) if (!nu.hasAttribute(a.name)) old.removeAttribute(a.name);
  for (const a of [...nu.attributes]) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
  const A = [...old.childNodes], B = [...nu.childNodes];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const a = A[i], b = B[i];
    if (!a) old.appendChild(b);
    else if (!b) a.remove();
    else if (a.id === 'fx' && b.id === 'fx') continue;
    else if (a.isEqualNode(b)) continue;
    else if (a.nodeType !== 1 || b.nodeType !== 1 || a.tagName !== b.tagName || a.namespaceURI !== 'http://www.w3.org/1999/xhtml' || a.dataset.anim !== b.dataset.anim) a.replaceWith(b);
    else morph(a, b);
  }
}
function paint(html) {
  const root = $('#app'), t = document.createElement('template'); t.innerHTML = html.trim();
  const nu = t.content.firstElementChild, cur = root.firstElementChild;
  const same = cur && root.children.length === 1 && cur.tagName === nu.tagName && cur.id === nu.id && cur.className === nu.className;
  if (same) morph(cur, nu); else { root.innerHTML = ''; root.appendChild(nu); };
}
function renderGame() {
  const s = app.state; if (!s) return;
  app.layout = chooseLayout(); Gfx.apply(); document.documentElement.classList.toggle('resmode', !!app.resMode);
  if (Cast.on() && app.mode === 'host') paint(Cast.panelHTML()); else if (app.layout === 'stage') renderStage(); else renderCompact();
  app.prevBoard = new Set([1, 2, 3].flatMap(t => s.board[t].filter(Boolean)));
}
function renderStage() {
  const s = app.state;
  paint(`<div id="stage-wrap"><div id="stage" class="n${s.players.length}">
    <div class="topbar">
      <div class="brand">${Theme.logo()}</div>
      <div class="status">${statusHTML()}</div>
      <div class="tools">${app.mode === 'host' ? `<div class="roomchip">Room <b>${esc(app.host.code)}</b></div>` : ''}
        ${app.mode === 'host' ? Cast.btn() : ''}${fsBtnHTML()}${Music.btn()}<button class="iconbtn" data-act="sound" title="Sound effects">${Sound.on ? '🔊' : '🔇'}</button>
        <button class="iconbtn" data-act="menu" title="Menu">☰</button></div>
    </div>
    <div class="board">${boardHTML(s)}</div>
    <div class="bank">${bankHTML(s)}</div>
    <div class="players">${s.players.map((p, i) => panelHTML(s, i)).join('')}</div>
    <div id="fx"></div>
  </div></div>`);
  fitStage();
  Gfx.check();
}
function fitStage() {
  const st = $('#stage'); if (!st) return;
  app.scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  st.style.transform = `translate(-50%,-50%) scale(${app.scale})`;
  document.documentElement.style.setProperty('--stage-scale', ((innerHeight - 1080 * app.scale) / 2 / 96 + app.scale).toFixed(3));
}
function renderCompact() {
  const root = $('#app'), y = root.scrollTop;
  paint(Phone.html(app.state));
  if (root.scrollTop !== y) root.scrollTop = y;
  Gfx.check();
}

/* ======================================================================= */
/* State changes, animation, bots                                            */
/* ======================================================================= */
function snapshot() {
  const m = {};
  $$('[data-anim]').forEach(el => { m[el.dataset.anim] = { r: el.getBoundingClientRect(), html: /^(card|deck|spirit)-/.test(el.dataset.anim) ? el.outerHTML : '', fs: getComputedStyle(el).fontSize }; });
  return m;
}
function setState(ns) {
  const prev = app.state;
  const snap = prev && $('#fx') && !(Gfx.fast() && (Gfx.tv() || Cast.on() || app.layout === 'stage')) ? snapshot() : null;
  if (prev && prev.seed !== ns.seed) { resetView(); }
  const changed = !prev || !prev.last || !ns.last || prev.last.seq !== ns.last.seq;
  app.state = ns;
  if (app.sel.length && (Engine.validateTake(ns, app.sel) && app.sel.some(c => ns.bank[c] < app.sel.filter(x => x === c).length) || !isMyTurn() || ns.phase !== 'play')) app.sel = [];
  if (app.resMode && (!isMyTurn() || ns.phase !== 'play' || changed)) app.resMode = false;
  if (snap && prev && ns.last && changed) expectChips(ns, snap);
  if (changed && app.modal && !['rules', 'menu', 'garden', 'spiritInfo', 'moves'].includes(app.modal.kind)) closeModal();
  renderGame();
  if (app.modal?.kind === 'garden') Phone.openGarden(app.modal.i); else if (app.modal?.kind === 'spiritInfo') Phone.openSpiritInfo(app.modal.id); else if (app.modal?.kind === 'moves') Phone.openMoves();
  /* on a player's own phone, another player's move pops up as a card for a moment */
  app.spotted = !!(prev && ns.last && changed && Phone.watch() && ns.last.seat !== app.seat && ns.phase !== 'over' && !Cast.on());
  if (app.spotted) app.spotUntil = Phone.spot(ns, 600);
  if (prev && ns.last && changed) { if (snap) animateLast(ns, snap); soundFor(ns); }
  if (changed && ns.last && ns.log.length && ns.phase !== 'over' && !Cast.on() && !app.spotted) toast(esc(ns.log[ns.log.length - 1]));
  if (app.mode === 'local') { if (ns.phase === 'over') store.del('starbloom-local'); else store.set('starbloom-local', ns); }
  if (hosting()) { hostBroadcast(); saveParty(); }
  announceTurn(ns, !!prev);
  scheduleBot();
  phaseModals();
}
function soundFor(s) {
  const L = s.last;
  if (L.type === 'take') Sound.take(L.colors.length);
  else if (L.type === 'buy') Sound.buy();
  else if (L.type === 'reserve') Sound.reserve();
  else if (L.type === 'discard') Sound.tick();
  if (L.spirit) setTimeout(() => Sound.spirit(), 550);
  if (L.triggeredFinal) setTimeout(() => { Sound.final(); if (!app.spotted) banner('Final round!', `${esc(s.players[L.seat].name)} reached ${Engine.goal(s)} ★`); }, 900);
}
function announceTurn(s, hadPrev) {
  if (s.phase === 'over') return;
  const key = s.current + ':' + s.round;
  if (key === app.turnKey) return; app.turnKey = key;
  const p = s.players[s.current];
  const delay = hadPrev ? Math.max(950, (app.spotUntil || 0) - Date.now() + 100) : 600; // the turn sound waits for the move card; phones get no banner (the coloured pill says whose turn it is)
  setTimeout(() => {
    if (app.state !== s && app.state?.current !== s.current) return;
    if (app.mode === 'phone') {
      if (s.current === app.seat && !app.pending) { navigator.vibrate?.([70, 50, 70]); Sound.turn(); }
    } else if (!p.bot || app.mode === 'host') {
      if (!Cast.on() && app.layout === 'stage') banner(`${esc(p.name)}`, p.bot ? 'bot is playing' : 'your turn'); Sound.turn();
    }
  }, delay);
}
function scheduleBot() {
  clearTimeout(app.botTimer);
  if (app.tv) return; // the computer plays the bots
  const s = app.state; if (!s || s.phase === 'over') return;
  if (app.mode !== 'local' && !hosting()) return;
  if (!s.players[s.current].bot) return;
  const seq = s.seq;
  app.botTimer = setTimeout(() => {
    if (!app.state || app.state.seq !== seq) return;
    let ns;
    try { ns = Engine.apply(app.state, app.state.current, Engine.botAction(app.state)); }
    catch (e) { console.warn('bot fallback', e); try { ns = Engine.apply(app.state, app.state.current, { type: 'pass' }); } catch (e2) { console.error(e2); return; } }
    setState(ns);
  }, s.phase === 'play' ? 1500 : 800);
}
function act(a) {
  const s = app.state; if (!s) return;
  if (party() && s.current !== app.seat) return;
  if (app.mode === 'phone' && !party()) {
    if (app.pending) return;
    app.pending = true; app.sel = []; app.resMode = false; closeModal(); renderGame();
    clientSend({ t: 'action', action: a });
    setTimeout(() => { if (app.pending) { app.pending = false; renderGame(); } }, 6000);
    return;
  }
  try { const ns = Engine.apply(s, s.current, a); app.sel = []; app.resMode = false; closeModal(); setState(ns); }
  catch (e) { if (e.game) { toast(esc(e.message), 'err'); Sound.error(); } else throw e; }
}

/* phones: chips that will fly into a stack stay hidden there until each one lands */
function expectChips(s, snap) {
  if (app.layout === 'stage') return;
  const L = s.last, inc = app.incoming, add = (k, n) => { if (n > 0) inc[k] = (inc[k] || 0) + n; };
  if (L.type === 'take') L.colors.forEach(c => add(`ptok-${L.seat}-${c}`, 1));
  if (L.type === 'reserve' && L.gold) add(`ptok-${L.seat}-${GOLD}`, 1);
  if (L.type === 'buy') TOKENS.forEach(c => snap[`ptok-${L.seat}-${c}`] && add(`bank-${c}`, Math.min(L.pay?.[c] || 0, 3)));
  const bk = CARDS[L.cardId] && `pbon-${L.seat}-${CARDS[L.cardId].color}`; // the worlds count goes up when the card lands on it
  if (L.type === 'buy' && bk && snap[bk] && snap[`card-${L.cardId}`]) add(bk, 1);
  if (L.type === 'discard') TOKENS.forEach(c => snap[`ptok-${L.seat}-${c}`] && add(`bank-${c}`, Math.min(L.tokens?.[c] || 0, 3)));
  clearTimeout(app.incomingT); app.incomingT = setTimeout(landAll, 3200); // a flight that never started must not leave a chip hidden
}
function land(k) {
  if (!app.incoming[k]) return;
  if (--app.incoming[k] <= 0) delete app.incoming[k];
  if (k.startsWith('pbon-')) { showBon(k, true); return; }
  const el = $(`.ch.inc[data-inc="${k}"]`); if (el) el.classList.remove('inc');
}
/* a worlds count drawn lower while its card is still flying: show the real value (minus any still in the air) */
function showBon(k, pop) {
  const n = $(`[data-anim="${k}"]`); if (!n) return;
  const v = +n.dataset.real - (app.incoming[k] || 0);
  n.textContent = v; n.classList.toggle('no', v === 0);
  if (pop) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
}
function landAll() {
  clearTimeout(app.incomingT);
  const ks = Object.keys(app.incoming).filter(k => k.startsWith('pbon-'));
  app.incoming = {};
  $$('.ch.inc').forEach(el => el.classList.remove('inc'));
  ks.forEach(k => showBon(k, false));
}
function fly(html, fromSnap, toRect, delay = 0, o = {}) {
  const fx = $('#fx'); if (!fx || !fromSnap || !toRect) return;
  const box = fx.getBoundingClientRect(); const sc = app.layout === 'stage' ? app.scale : 1;
  const L = r => ({ x: (r.left - box.left) / sc, y: (r.top - box.top) / sc, w: r.width / sc, h: r.height / sc });
  const a = L(fromSnap.r), b = L(toRect);
  if (!a.w || !b.w) return;
  const el = document.createElement('div'); el.className = 'flyer';
  el.style.cssText = `left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px;font-size:${o.fs || fromSnap.fs}`;
  el.innerHTML = html;
  el.querySelectorAll('.deal,.afford').forEach(n => n.classList.remove('deal', 'afford'));
  fx.appendChild(el);
  const dx = b.x + b.w / 2 - (a.x + a.w / 2), dy = b.y + b.h / 2 - (a.y + a.h / 2);
  const end = Math.max(.18, Math.min(1, b.w / a.w, b.h / a.h));
  const dx0 = b.x + b.w / 2 - (a.x + a.w / 2), dy0 = b.y + b.h / 2 - (a.y + a.h / 2);
  if (o.lift === 'me') {
    /* my chip: up off its stack, close to the camera in the middle of the screen, then down into my chips */
    const cx = box.width / sc / 2 + (o.spread || 0) * a.w * 2.6 - (a.x + a.w / 2), cy = box.height / sc * .42 - (a.y + a.h / 2);
    el.animate([
      { transform: 'translate(0,0) scale(1)', offset: 0 },
      { transform: `translate(0,${-a.h * .5}px) scale(1.25)`, offset: .12 },
      { transform: `translate(${cx}px,${cy}px) scale(2.7) rotate(-8deg)`, offset: .42 },
      { transform: `translate(${cx}px,${cy + 6}px) scale(2.6) rotate(4deg)`, offset: .62 },
      { transform: `translate(${dx0}px,${dy0}px) scale(${Math.max(.4, b.w / a.w)})`, offset: 1 },
    ], { duration: 1450, delay, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' }).onfinish = () => { el.remove(); if (o.land) land(o.land); burst(b, o.color); };
    return;
  }
  if (o.lift === 'away') {
    /* someone else's chip: lifts off the stack, then flies off to them */
    el.animate([
      { transform: 'translate(0,0) scale(1)', offset: 0 },
      { transform: `translate(0,${-a.h * .7}px) scale(1.45) rotate(-10deg)`, offset: .3 },
      { transform: `translate(0,${-a.h * .8}px) scale(1.5) rotate(6deg)`, offset: .42 },
      { transform: `translate(${dx0}px,${dy0}px) scale(.45) rotate(0)`, opacity: .5, offset: 1 },
    ], { duration: 1100, delay, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' }).onfinish = () => { el.remove(); if (o.land) land(o.land); burst(b, o.color); };
    return;
  }
  const anim = el.animate([
    { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
    { transform: `translate(${dx * .45}px,${dy * .45 - (o.card ? 60 : 90)}px) scale(${o.card ? 1.08 : 1.3}) rotate(${o.card ? -5 : 25}deg)`, opacity: 1, offset: .45 },
    { transform: `translate(${dx}px,${dy}px) scale(${end}) rotate(0)`, opacity: .2 },
  ], { duration: o.card ? 900 : 720, delay, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' });
  anim.onfinish = () => { el.remove(); if (o.land) land(o.land); burst(b, o.color); };
}
function burst(b, color = '#ffe9a8') {
  const fx = $('#fx'); if (!fx) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let i = 0; i < (compact() ? 5 : 10); i++) {
    const sp = document.createElement('div'); sp.className = 'spark';
    sp.style.cssText = `left:${cx}px;top:${cy}px;background:${color};box-shadow:0 0 10px ${color}`;
    fx.appendChild(sp);
    const ang = Math.random() * 6.28, d = 30 + Math.random() * 50;
    sp.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px),calc(-50% + ${Math.sin(ang) * d}px)) scale(.2)`, opacity: 0 }],
      { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => sp.remove();
  }
}
function animateLast(s, snap) {
  const L = s.last, seat = L.seat;
  const rect = k => { const el = $(`[data-anim="${k}"]`); return el ? el.getBoundingClientRect() : null; };
  const panel = rect(`player-${seat}`);
  const tokFly = (c, from, to, d, o = {}) => { if (from) fly(tokenHTML(c, null), from, to, d, Object.assign({ color: CINFO[c].hex }, o)); };
  /* phones: taken chips lift off the pick area; mine come close to the camera, others' fly to that player */
  const mine = app.mode === 'phone' ? seat === app.seat : !s.players[seat].bot;
  const lift = () => app.layout === 'stage' ? '' : mine ? 'me' : 'away';
  switch (L.type) {
    case 'take': {
      const n = L.colors.length;
      L.colors.forEach((c, i) => { const to = rect(`ptok-${seat}-${c}`); tokFly(c, snap[`bank-${c}`], to || panel, i * 140, { lift: lift(), spread: i - (n - 1) / 2, land: `ptok-${seat}-${c}` }); });
      break;
    }
    case 'reserve': {
      const src = L.fromDeck ? snap[`deck-${L.tier}`] : snap[`card-${L.cardId}`];
      if (src) fly(src.html, src, rect(`card-${L.cardId}`) || panel, 0, { card: true, color: '#fff' });
      if (L.gold) { const to = rect(`ptok-${seat}-${GOLD}`); tokFly(GOLD, snap[`bank-${GOLD}`], to || panel, 260, { lift: lift(), land: `ptok-${seat}-${GOLD}` }); }
      break;
    }
    case 'buy': {
      const card = CARDS[L.cardId]; const src = snap[`card-${L.cardId}`];
      if (src) fly(src.html, src, rect(`pbon-${seat}-${card.color}`) || panel, 0, { card: true, color: CINFO[card.color].hex, land: `pbon-${seat}-${card.color}` });
      let k = 0;
      TOKENS.forEach(c => { for (let n = 0; n < Math.min(L.pay?.[c] || 0, 3); n++) tokFly(c, snap[`ptok-${seat}-${c}`], rect(`bank-${c}`), 200 + (k++) * 90, { land: `bank-${c}` }); });
      break;
    }
    case 'discard': {
      let k = 0;
      TOKENS.forEach(c => { for (let n = 0; n < Math.min(L.tokens?.[c] || 0, 3); n++) tokFly(c, snap[`ptok-${seat}-${c}`], rect(`bank-${c}`), (k++) * 90, { land: `bank-${c}` }); });
      break;
    }
  }
  if (L.spirit) { const src = snap[`spirit-${L.spirit}`]; if (src) fly(src.html, src, panel, 450, { card: true, color: '#f6d47a' }); }
  setTimeout(() => { const el = $(`[data-anim="player-${seat}"]`); if (el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); } }, 650);
}

/* ======================================================================= */
/* Interaction: seeds, cards, modals                                         */
/* ======================================================================= */
function tokenClick(c) {
  const s = app.state;
  if (!isMyTurn() || s.phase !== 'play') { if (s.phase === 'play' && app.mode !== 'host') toast('Wait for your turn'); return; }
  if (c === GOLD) {
    if (!app.resMode && !Engine.canReserve(s, s.players[s.current])) { toast(s.players[s.current].reserved.length >= Engine.MAX_RESERVE ? 'You can hold at most 3 reserved worlds' : 'Nothing left to reserve'); Sound.error(); return; }
    app.resMode = !app.resMode; app.sel = []; Sound.tick(); renderGame(); return;
  }
  app.resMode = false;
  const sel = app.sel; const cnt = sel.filter(x => x === c).length;
  if (cnt === 1 && sel.length === 1) {
    if (s.bank[c] >= 4) sel.push(c);
    else { sel.length = 0; toast('Two of a kind needs 4 or more in the pile'); }
  } else if (cnt >= 1) sel.splice(sel.indexOf(c), 1);
  else {
    if ((sel.length === 2 && sel[0] === sel[1]) || sel.length >= 3) { toast('That’s all you can gather — tap Gather'); Sound.error(); return; }
    if (s.bank[c] <= 0) return;
    sel.push(c);
  }
  Sound.tick(); renderGame();
}
function cardRefCard(ref) { const s = app.state; return ref.src === 'board' ? s.board[ref.tier][ref.slot] : ref.id; }
function openCardModal(ref) {
  const s = app.state; const id = cardRefCard(ref); if (!id) return;
  const card = CARDS[id]; const vs = viewerSeat(); const me = vs != null ? s.players[vs] : null;
  const my = isMyTurn() && s.phase === 'play';
  const pm = me ? Engine.payment(me, card) : null;
  const canBuy = my && pm.ok, canRes = my && ref.src === 'board' && me.reserved.length < Engine.MAX_RESERVE;
  let spend = '';
  if (me) {
    const parts = TOKENS.filter(c => pm.pay[c]).map(c => `<span class="spend" data-c="${c}">${Art.gem(c)}<b>×${pm.pay[c]}</b></span>`).join('');
    const b = Engine.bonuses(me); const saved = COLORS.reduce((t, c) => t + Math.min(b[c], card.cost[c] || 0), 0);
    spend = `<div class="paybox"><div class="pl">${pm.ok ? 'You would spend' : 'You still need'}</div>
      <div class="spends">${pm.ok ? (parts || '<span class="free">Nothing — it’s free!</span>') : `<span class="short">${pm.short} more seed${pm.short > 1 ? 's' : ''}</span>`}</div>
      ${saved ? `<div class="saved">Your worlds save you ${saved} seed${saved > 1 ? 's' : ''}</div>` : ''}</div>`;
  }
  openModal(`<div class="modal cardmodal"><button class="x" data-act="closeModal">✕</button>
    <div class="mc-card">${compact() ? `<div class="bigk">${Phone.card(card)}</div>` : cardHTML(card, { cls: 'big', noanim: true })}</div>
    <div class="mc-info"><div class="eyebrow">${TIER_NAMES[card.tier]} · Tier ${ROMAN[card.tier]}</div>
      <h2>${esc(card.name)}</h2>
      <p>Grows a permanent <b class="cc" data-c="${card.color}">${CINFO[card.color].name}</b> seed${card.points ? ` and <b class="gold">${card.points} ★ Radiance</b>` : ''}.</p>
      ${spend}
      <div class="mc-btns">
        <button class="btn gold" data-act="buy" ${canBuy ? '' : 'disabled'}>Grow world</button>
        ${ref.src === 'board' ? `<button class="btn" data-act="reserve" ${canRes ? '' : 'disabled'}>Reserve${s.bank[GOLD] > 0 ? ' +1 ★' : ''}</button>` : ''}
      </div>
      ${!my ? '<p class="note">You can act on your turn</p>' : (ref.src === 'board' && me.reserved.length >= Engine.MAX_RESERVE ? '<p class="note">Your reserve is full (3)</p>' : '')}
    </div></div>`, { kind: 'card', ref });
}
function openDeckModal(t) {
  const s = app.state; const vs = viewerSeat(); const me = vs != null ? s.players[vs] : null;
  const can = isMyTurn() && s.phase === 'play' && me && me.reserved.length < Engine.MAX_RESERVE;
  openModal(`<div class="modal cardmodal"><button class="x" data-act="closeModal">✕</button>
    <div class="mc-card"><div class="deck big t${t}">${picDeck(t)}<div class="roman">${ROMAN[t]}</div><div class="dcount">${s.decks[t].length} left</div></div></div>
    <div class="mc-info"><div class="eyebrow">${TIER_NAMES[t]} deck</div><h2>Reserve blind</h2>
      <p>Take the top world of this deck into your hand without showing it. You also gain 1 ★ Starlight if any remain.</p>
      <div class="mc-btns"><button class="btn gold" data-act="reserveDeck" ${can ? '' : 'disabled'}>Reserve top world</button></div>
      ${!isMyTurn() ? '<p class="note">You can act on your turn</p>' : ''}</div></div>`, { kind: 'deck', tier: t });
}
function phaseModals() {
  const s = app.state; if (!s) return;
  if (s.phase === 'over') { if (!app.overShown) { app.overShown = true; setTimeout(openGameOver, 1300); } return; }
  if (!isMyTurn()) return;
  if (s.phase === 'discard') setTimeout(() => { if (app.state === s) openDiscard(); }, 900);
  if (s.phase === 'spirit') setTimeout(() => { if (app.state === s) openSpirit(); }, 900);
}
function openDiscard() {
  const s = app.state; if (s.phase !== 'discard' || !isMyTurn()) return;
  if (!app.discard || app.discard.seq !== s.seq) app.discard = { seq: s.seq, t: {} };
  const p = s.players[s.current]; const d = app.discard.t;
  const chosen = TOKENS.reduce((n, c) => n + (d[c] || 0), 0); const left = s.discardNeed - chosen;
  openModal(`<div class="modal discard"><h2>Too many seeds</h2><p>You can hold ${Engine.seedLimit(s)}. Tap seeds to return <b>${s.discardNeed}</b> to the bank.</p>
    <div class="dz"><div class="dl">Keep</div><div class="drow">${TOKENS.map(c => { const n = p.tokens[c] - (d[c] || 0); return n > 0 ? `<button class="dtok" data-act="dAdd" data-c="${c}">${tokenHTML(c, n)}</button>` : ''; }).join('')}</div></div>
    <div class="dz ret"><div class="dl">Return</div><div class="drow">${TOKENS.map(c => d[c] ? `<button class="dtok" data-act="dSub" data-c="${c}">${tokenHTML(c, d[c])}</button>` : '').join('') || '<span class="muted">nothing yet</span>'}</div></div>
    <div class="mc-btns"><button class="btn gold" data-act="dGo" ${left === 0 ? '' : 'disabled'}>${left > 0 ? `Pick ${left} more` : 'Return seeds'}</button></div></div>`, { kind: 'discard' });
}
function openSpirit() {
  const s = app.state; if (s.phase !== 'spirit' || !isMyTurn()) return;
  openModal(`<div class="modal spiritpick"><h2>Spirits are drawn to your garden</h2><p>Choose one to welcome (+3 ★).</p>
    <div class="spchoices">${s.spiritChoices.map(id => compact() ? `<div class="bigsp" data-act="spiritPick" data-id="${id}">${Phone.spirit(SPIRITS[id], Engine.bonuses(s.players[s.current]))}<b>${esc(SPIRITS[id].name)}</b></div>` : spiritHTML(SPIRITS[id], { pick: true, cls: 'big' })).join('')}</div></div>`, { kind: 'spirit' });
}
function openGameOver() {
  const s = app.state; if (!s || s.phase !== 'over') return;
  const captain = app.mode === 'phone' && app.client && app.client.seats.findIndex(x => !x.bot) === app.seat;
  let btns = '';
  if (app.mode === 'local') btns = `<button class="btn gold" data-act="again">Play again</button><button class="btn" data-act="back">Main menu</button>`;
  else if (hosting()) btns = `<button class="btn gold" data-act="rematch">Rematch</button><button class="btn" data-act="toLobby">Back to lobby</button>`;
  else btns = captain ? `<button class="btn gold" data-act="phoneRematch">Rematch</button>` : `<p class="note">Waiting for the captain to start a rematch…</p>`;
  openModal(Results.html(s, btns), { kind: 'over' });
  Results.wire();
  if (app.celebrated !== s.seed) { app.celebrated = s.seed; Sound.win(); confetti(); }
}
function confetti() {
  const layer = document.createElement('div'); layer.className = 'confetti'; document.body.appendChild(layer);
  for (let i = 0; i < (Gfx.fast() ? 12 : compact() ? 26 : 46); i++) {
    const c = TOKENS[i % 6]; const el = document.createElement('div'); el.className = 'cf'; el.innerHTML = Art.gem(c);
    el.style.left = Math.random() * 100 + 'vw'; el.style.width = el.style.height = (14 + Math.random() * 22) + 'px';
    layer.appendChild(el);
    el.animate([{ transform: `translateY(-10vh) rotate(0)`, opacity: 1 }, { transform: `translateY(110vh) rotate(${Math.random() * 720 - 360}deg)`, opacity: .8 }],
      { duration: 2800 + Math.random() * 2400, delay: Math.random() * 900, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' });
  }
  setTimeout(() => layer.remove(), 6500);
}
/* ---------- themes: a new look and name, same game ---------- */
function openThemes() {
  Theme.loadFonts();
  const tiles = Theme.list().map(T => `<button class="theme-tile ${T.id === Theme.id ? 'on' : ''}" data-act="pickTheme" data-id="${T.id}" data-theme-tile="${T.id}">
    <img alt="" src="skins/${T.id}/preview.webp"><span><b>${T.title}</b><small>${T.tagline}</small><em>${T.blurb}</em></span></button>`).join('');
  openModal(`<div class="modal themes-modal"><button class="x" data-act="closeModal">✕</button><h2>Choose a theme</h2>
    <p class="note">Same rules, new look. Each device picks its own; a cast TV follows this one.</p><div class="theme-grid">${tiles}</div></div>`, { kind: 'themes' });
}
function applyTheme(id) {
  if (id === Theme.id) { closeModal(); return; }
  Theme.set(id); Art.reset(); Music.retheme(); closeModal();
  if (app.state) renderGame(); else if (!app.mode) showTitle(); else if (app.mode === 'host-lobby') renderHostLobby();
  if (app.host) hostBroadcast(); else Cast.push(); // the room's phones follow
}

function openMenu() {
  const items = [`<button class="btn" data-act="rules">How to play</button>`, `<button class="btn" data-act="sound">${Sound.on ? 'Mute sound effects' : 'Turn sound effects on'}</button>`, `<button class="btn" data-act="musicLevel">Music: ${Music.label()}</button>`];
  if (!app.client) items.push(`<button class="btn" data-act="themes">Theme: ${Theme.t.title}</button>`); // a joined phone follows the room
  items.push(`<button class="btn" data-act="gfx">Graphics: ${Gfx.label()}</button>`);
  if (fsSupported()) items.push(`<button class="btn" data-act="fullscreen">${isFs() ? 'Exit full screen' : 'Full screen'}</button>`);
  if (app.mode === 'local') items.push(`<button class="btn" data-act="again">Restart with same players</button>`);
  if (app.mode === 'phone' && app.state) items.push(`<button class="btn" data-act="moves">Recent moves</button>`);
  if (hosting()) items.push(`<button class="btn" data-act="toLobby">End game · back to lobby</button>`);
  items.push(`<button class="btn danger" data-act="quit">${app.mode === 'phone' && !party() ? 'Leave game' : 'Quit to main menu'}</button>`);
  openModal(`<div class="modal menu-modal"><button class="x" data-act="closeModal">✕</button><h2>Menu</h2>${app.mode === 'local' ? '<p class="note">Your game is saved automatically.</p>' : ''}<div class="mlist">${items.join('')}</div></div>`, { kind: 'menu' });
}

/* ======================================================================= */
/* Networking — host (TV) is authoritative; phones send actions              */
/* ======================================================================= */
function randCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
const isLocalHost = () => ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
/* Phones can't open "localhost" (that means the phone itself). When the TV page is served from this PC,
   ask the local server (serve.ps1) for the PC's Wi-Fi address and build the link with that instead. */
async function findLanBase() {
  if (!isLocalHost()) return null;
  try {
    const r = await fetch('/lan.json', { cache: 'no-store' }); if (!r.ok) return null;
    const j = await r.json(); const ip = (j.ips || [])[0];
    return ip ? `http://${ip}:${j.port || location.port || 80}` : null;
  } catch { return null; }
}
function joinURL(code) {
  const base = isLocalHost() ? app.lanBase : location.origin;
  return base ? base + location.pathname + '?join=' + code : null;
}
function netOK() { if (typeof Peer === 'undefined') { toast('Online play needs an internet connection (could not load PeerJS)', 'err'); return false; } return true; }
function cleanupNet() {
  if (app.host?.peer) try { app.host.peer.destroy(); } catch { }
  if (app.client?.peer) try { app.client.peer.destroy(); } catch { }
  if (app.host?.relay) app.host.relay.stop();
  if (app.client?.rtry) app.client.rtry.close();
  if (app.client?.conn?.relay) app.client.conn.close();
  if (app.client) clearTimeout(app.client.retry);
  app.host = null; app.client = null;
  Cast.push();
}

function hostStart() {
  if (!netOK()) return;
  cleanupNet(); resetView(); app.mode = 'host-lobby'; keepAwake();
  app.host = { peer: null, code: null, seats: [], conns: new Map(), started: false, status: 'connecting', limit: savedLimit(), goal: savedGoal() };
  hostOpen(); renderHostLobby();
  if (isLocalHost()) findLanBase().then(b => { app.lanBase = b; if (app.mode === 'host-lobby') renderHostLobby(); });
}
function hostOpen() {
  const h = app.host; const code = h.code || h.nextCode || (h.nextCode = randCode()); // once a room has a code it keeps it
  const peer = new Peer(PEER_PREFIX + code, { debug: 1 });
  h.peer = peer;
  hostRelay(code);
  peer.on('open', () => { if (app.host !== h || h.peer !== peer) return; h.code = code; h.status = 'ready'; saveParty(); if (!h.started) renderHostLobby(); });
  peer.on('error', e => {
    if (app.host !== h) return;
    if (e.type === 'unavailable-id') { try { peer.destroy(); } catch { } h.nextCode = null; if (h.code) setTimeout(() => { if (app.host === h && h.peer === peer) hostOpen(); }, 3000); else hostOpen(); return; }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { if (!h.relay?.up) toast('Connection trouble — retrying…', 'err'); setTimeout(() => { if (app.host !== h || h.peer !== peer) return; if (peer.destroyed) hostOpen(); else if (peer.disconnected) try { peer.reconnect(); } catch { } }, h.relay?.up ? 15000 : 2000); }
    console.warn('host peer error', e.type, e);
  });
  peer.on('disconnected', () => { if (app.host === h && !peer.destroyed) setTimeout(() => { if (app.host === h && h.peer === peer && !peer.destroyed) try { peer.reconnect(); } catch { } }, h.relay?.up ? 15000 : 1500); });
  peer.on('connection', conn => { if (app.host === h && h.peer === peer) hostConn(conn); });
}
function hostConn(conn) {
  conn.on('data', m => hostOnMsg(conn, m));
  conn.on('close', () => hostOnClose(conn));
  conn.on('error', () => hostOnClose(conn));
}
/* The backup connection, for phones that cannot reach this one directly. */
function hostRelay(code) {
  const h = app.host;
  if (h.relay && h.relayCode === code) return;
  if (h.relay) h.relay.stop();
  h.relayCode = code;
  const rl = h.relay = Relay.host(code, {
    open() { // if the usual service is blocked here, the room still opens
      setTimeout(() => { if (app.host !== h || h.relay !== rl || h.code) return; h.code = code; h.status = 'ready'; saveParty(); if (!h.started) renderHostLobby(); }, 3500);
    },
    taken() { if (app.host !== h || h.relay !== rl || h.code) return; try { h.peer.destroy(); } catch { } h.nextCode = null; hostOpen(); }, // someone else has this code
    conn(c) { if (app.host === h && h.relay === rl) hostConn(c); else c.close(); },
  });
}
function captainSeat(seats) { return seats.findIndex(x => !x.bot); }
function hostOnMsg(conn, m) {
  const h = app.host; if (!h || !m || typeof m !== 'object') return;
  if (m.t === 'ping') { try { conn.send({ t: 'pong' }); } catch { } return; }
  if (m.t === 'join') {
    const cid = String(m.cid || '').slice(0, 40); const name = String(m.name || 'Gardener').slice(0, 14);
    if (h.party && cid === h.seats[0].cid) { conn.send({ t: 'full', msg: 'This phone is already running the room. Go back to its other tab.' }); return; }
    let seat = h.seats.findIndex(x => x.cid === cid);
    if (seat < 0) {
      if (h.started) { conn.send({ t: 'full', msg: 'A game is already in progress in this room.' }); return; }
      if (h.seats.length >= 4) { conn.send({ t: 'full', msg: 'This room is full (4 players).' }); return; }
      h.seats.push({ name, cid, bot: false, connected: true }); seat = h.seats.length - 1;
      Sound.chime(880);
    } else if (!h.started) h.seats[seat].name = name;
    const old = h.conns.get(cid);
    conn.cid = cid; h.conns.set(cid, conn); h.seats[seat].connected = true;
    if (old && old !== conn) try { old.close(); } catch { } // after the new one is in place, so the seat is kept
    hostRefresh(); return;
  }
  const seat = h.seats.findIndex(x => x.cid === conn.cid); if (seat < 0) return;
  if (m.t === 'action' && h.started && app.state) {
    try { setState(Engine.apply(app.state, seat, m.action)); }
    catch (e) { conn.send({ t: 'error', msg: e.game ? e.message : 'Something went wrong' }); hostBroadcast(); }
  } else if (m.t === 'start' && seat === captainSeat(h.seats)) hostBeginGame();
  else if (m.t === 'addbot' && seat === captainSeat(h.seats)) hostAddBot();
  else if (m.t === 'limit' && seat === captainSeat(h.seats)) hostSetLimit(m.v);
  else if (m.t === 'goal' && seat === captainSeat(h.seats)) hostSetGoal(m.v);
  else if (m.t === 'rematch' && seat === captainSeat(h.seats) && app.state?.phase === 'over') hostBeginGame();
}
function hostOnClose(conn) {
  const h = app.host; if (!h || !conn.cid) return;
  if (h.conns.get(conn.cid) !== conn) return;
  h.conns.delete(conn.cid);
  const seat = h.seats.findIndex(x => x.cid === conn.cid); if (seat < 0) return;
  if (h.party && seat === 0) return;
  if (!h.started) h.seats.splice(seat, 1); else h.seats[seat].connected = false;
  hostRefresh();
}
function hostRefresh() { const h = app.host; if (!h) return; if (h.started && app.state) { renderGame(); hostBroadcast(); saveParty(); } else { renderHostLobby(); hostBroadcast(); saveParty(); } }
function hostBroadcast() {
  const h = app.host; if (!h) return;
  Cast.push();
  const seats = h.seats.map(x => ({ name: x.name, bot: x.bot, on: x.bot || x.connected }));
  for (const [cid, conn] of h.conns) {
    if (!conn.open) continue;
    const seat = h.seats.findIndex(x => x.cid === cid);
    try { conn.send({ t: 'sync', code: h.code, started: h.started, limit: h.limit, goal: h.goal, seats, seat, theme: Theme.id, state: h.started ? app.state : null }); } catch { }
  }
}
function hostAddBot() {
  const h = app.host; if (!h || h.started || h.seats.length >= 4) return;
  const names = ['Nova Bot', 'Comet Bot', 'Aurora Bot', 'Lunar Bot'];
  h.seats.push({ name: names.find(n => !h.seats.some(x => x.name === n)) || 'Bot', cid: 'bot-' + Math.random().toString(36).slice(2), bot: true, connected: true });
  hostRefresh();
}
function hostKick(i) {
  const h = app.host; if (!h || h.started) return;
  const seat = h.seats[i]; if (!seat || (h.party && i === 0)) return;
  const conn = h.conns.get(seat.cid); if (conn) { try { conn.send({ t: 'full', msg: 'You were removed from the room.' }); } catch { } h.conns.delete(seat.cid); setTimeout(() => { try { conn.close(); } catch { } }, 300); }
  h.seats.splice(i, 1); hostRefresh();
}
function hostBeginGame() {
  const h = app.host; if (!h) return;
  if (h.seats.length < 2) { toast('Need at least 2 players', 'err'); Sound.error(); return; }
  h.started = true; app.mode = h.party ? 'phone' : 'host'; resetView(); if (h.party) app.seat = 0;
  setState(Engine.newGame(h.seats.map(x => ({ name: x.name, bot: x.bot })), undefined, { maxSeeds: h.limit, goal: h.goal }));
}
function hostToLobby() { const h = app.host; if (!h) return showTitle(); clearTimeout(app.botTimer); h.started = false; h.seats = h.seats.filter((x, i) => x.bot || x.connected || (h.party && i === 0)); app.mode = h.party ? 'phone-host' : 'host-lobby'; resetView(); saveParty(); hostRefresh(); }

function renderHostLobby() {
  const h = app.host; if (!h) return;
  if (h.party) return renderPartyLobby();
  const typed = $('#hname'), keep = typed && { v: typed.value, f: document.activeElement === typed };
  Cast.push(); Gfx.apply();
  const url = h.code ? joinURL(h.code) : null;
  const lanPending = isLocalHost() && app.lanBase === undefined;
  let qr = '<div class="spinner"></div>';
  if (url && typeof qrcode !== 'undefined') { try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = `<img alt="QR code to join" src="${q.createDataURL(8, 2)}">`; } catch { } }
  else if (h.code && !lanPending) qr = '<div class="noqr">✦</div>';
  let fileWarn = '';
  if (location.protocol === 'file:') fileWarn = `<p class="warn">You opened this game from a file on this computer, so phones can't load it. Start serve.ps1, or put the Starbloom folder online (for example on GitHub Pages).</p>`;
  else if (isLocalHost() && !lanPending && !app.lanBase) fileWarn = `<p class="warn">Phones can't open “localhost”. Open this page on the TV using this computer's Wi-Fi address (serve.ps1 prints it), or put the game online.</p>`;
  else if (isLocalHost() && app.lanBase) fileWarn = `<p class="hint center">Phones must be on the same Wi-Fi as this computer.</p>`;
  $('#app').innerHTML = `<div class="screen lobby"><button class="back" data-act="back">← Menu</button>${screenTools(true)}
    <div class="lobby-grid">
      <div class="joinbox glass">
        <h2>Join on your phone</h2>
        <div class="qr">${qr}</div>
        <div class="url">${url ? esc(url.replace(/^https?:\/\//, '')) : h.code ? (lanPending ? 'Finding this computer on your Wi-Fi…' : 'Enter the room code below') : 'Opening room…'}</div>
        <div class="code-label">Room code</div>
        <div class="code">${(h.code || '····').split('').map(ch => `<span>${ch}</span>`).join('')}</div>
        ${fileWarn}
      </div>
      <div class="seats glass">
        <h2>Gardeners <small>${h.seats.length}/4</small></h2>
        <div class="seatlist">${[0, 1, 2, 3].map(i => {
          const x = h.seats[i];
          if (!x) return `<div class="seat empty"><span class="avatar ghost">+</span><span>Waiting for a player…</span></div>`;
          return `<div class="seat">${avatarHTML(i, x.name)}<span class="nm">${esc(x.name)}</span>${x.bot ? '<span class="tag">bot</span>' : i === captainSeat(h.seats) ? '<span class="tag cap">captain</span>' : ''}${!x.bot && !x.connected ? '<span class="tag off">offline</span>' : ''}<button class="iconbtn sm" data-act="kick" data-i="${i}" title="Remove">✕</button></div>`;
        }).join('')}</div>
        ${hostPlayHTML()}${limitHTML(h.limit, 'limitHost')}${goalHTML(h.goal, 'goalHost')}
        <div class="row"><button class="btn" data-act="hostAddBot" ${h.seats.length >= 4 ? 'disabled' : ''}>+ Add bot</button>
          <button class="btn gold" data-act="hostStartGame" ${h.seats.length < 2 ? 'disabled' : ''}>Start game</button></div>
        <p class="hint">The first phone to join is the <b>captain</b> and can start the game from their phone.</p>
      </div>
    </div></div>`;
  if (keep && $('#hname')) { $('#hname').value = keep.v; if (keep.f) $('#hname').focus(); }
}

/* ---------- phones only: this phone runs the room and plays too ---------- */
function showPartySetup() {
  Cast.stop();
  $('#app').innerHTML = `<div class="screen join party"><button class="back" data-act="back">← Menu</button>${screenTools()}
    <div class="logo-wrap small"><h1 class="logo">${Theme.logo()}</h1></div>
    <div class="glass joinform"><h2 class="h-title">Play together on phones</h2>
      <p class="hint center">Start a room here. The others join on their own phones. Every phone needs internet.</p>
      <label>Your name<input class="field" id="pname" maxlength="14" value="${esc(store.get('starbloom-name', ''))}" placeholder="e.g. Maya" autocomplete="nickname"></label>
      <button class="btn gold xl" data-act="partyGo">Start a room</button></div></div>`;
}
function partyGo() {
  const name = ($('#pname')?.value || '').trim();
  if (!name) { toast('Enter your name', 'err'); return; }
  if (!netOK()) return;
  store.set('starbloom-name', name);
  partyStart({ seats: [{ name, cid: getCid(), bot: false, connected: true }], limit: savedLimit(), goal: savedGoal() });
}
function partyStart(o) {
  Cast.stop(); cleanupNet(); clearJoinLink(); resetView(); app.mode = 'phone-host'; app.seat = 0; keepAwake();
  app.host = { peer: null, code: o.code || null, seats: o.seats, conns: new Map(), started: false, status: 'connecting', limit: o.limit, goal: o.goal || savedGoal(), party: true };
  if (o.state) {
    app.host.started = true; app.mode = 'phone'; hostOpen(); setState(o.state);
  } else { hostOpen(); renderPartyLobby(); }
  if (isLocalHost()) findLanBase().then(b => { app.lanBase = b; if (app.mode === 'phone-host') renderPartyLobby(); });
}
function partyResume() {
  const p = store.get('starbloom-party', null); if (!p) return showTitle();
  if (!netOK()) return;
  partyStart({ code: p.code, limit: p.limit, goal: p.goal, state: p.state, seats: p.seats.map((x, i) => ({ ...x, connected: x.bot || i === 0 })) });
}
/* Someone opened a TV room on a phone: let that phone play too. The room and everyone in it stay. */
const canHostPlay = () => { const h = app.host; return !!h && !h.party && !h.started && !app.tv && !Cast.on() && h.seats.length < 4 && Math.min(screen.width, screen.height) < 900; };
const hostPlayHTML = () => canHostPlay() ? `<div class="hostplay"><input class="field" id="hname" maxlength="14" value="${esc(store.get('starbloom-name', ''))}" placeholder="Your name" aria-label="Your name" autocomplete="nickname"><button class="btn gold" data-act="hostPlay">Play on this device too</button></div>` : '';
function hostPlay() {
  if (!canHostPlay()) return;
  const name = ($('#hname')?.value || '').trim(), h = app.host;
  if (!name) { toast('Enter your name', 'err'); $('#hname')?.focus(); return; }
  store.set('starbloom-name', name);
  h.party = true; app.mode = 'phone-host'; app.seat = 0;
  h.seats.unshift({ name, cid: getCid(), bot: false, connected: true });
  Gfx.apply(); hostRefresh();
}
function partyShare() {
  const url = joinURL(app.host?.code); if (!url) return;
  if (navigator.share) navigator.share({ title: Theme.t.title, text: `Join my ${Theme.t.title} game`, url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Link copied'), () => toast('Couldn’t copy the link', 'err'));
}
function renderPartyLobby() {
  const h = app.host; if (!party() || app.mode !== 'phone-host') return;
  const url = h.code ? joinURL(h.code) : null;
  let qr = '<div class="spinner"></div>';
  if (url && typeof qrcode !== 'undefined') { try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = `<img alt="QR code to join" src="${q.createDataURL(8, 2)}">`; } catch { } }
  $('#app').innerHTML = `<div class="screen plobby"><button class="back" data-act="back">← Close room</button>${screenTools()}
    <div class="glass joinbox"><h2>Scan to join</h2><div class="qr">${qr}</div>
      <div class="code-label">Room code</div><div class="code">${(h.code || '····').split('').map(ch => `<span>${ch}</span>`).join('')}</div>
      ${url && (navigator.share || navigator.clipboard) ? '<button class="btn" data-act="partyShare">Send the link</button>' : ''}</div>
    <div class="glass seats"><h2>Gardeners <small>${h.seats.length}/4</small></h2>
      <div class="seatlist">${h.seats.map((x, i) => `<div class="seat ${i === 0 ? 'me' : ''}">${avatarHTML(i, x.name)}<span class="nm">${esc(x.name)}</span>${x.bot ? '<span class="tag">bot</span>' : ''}${i === 0 ? '<span class="tag you">you</span>' : `<button class="iconbtn sm" data-act="kick" data-i="${i}" title="Remove">✕</button>`}</div>`).join('')}</div>
      ${limitHTML(h.limit, 'limitHost')}${goalHTML(h.goal, 'goalHost')}
      <div class="row"><button class="btn" data-act="hostAddBot" ${h.seats.length >= 4 ? 'disabled' : ''}>+ Add bot</button><button class="btn gold" data-act="hostStartGame" ${h.seats.length < 2 ? 'disabled' : ''}>Start game</button></div>
      <p class="hint center">Keep this page open and your phone unlocked while you play. It runs the game.</p></div></div>`;
}

/* ---------- phone client ---------- */
function getCid() { let c = store.get('starbloom-cid', null); if (!c) { c = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('starbloom-cid', c); } return c; }
function showJoin(code = '') {
  Cast.stop();
  cleanupNet(); resetView(); app.mode = null;
  $('#app').innerHTML = `<div class="screen join"><button class="back" data-act="back">← Menu</button>${screenTools()}
    <div class="logo-wrap small"><h1 class="logo">${Theme.logo()}</h1></div>
    <div class="glass joinform">
      <label>Your name<input class="field" id="jname" maxlength="14" value="${esc(store.get('starbloom-name', ''))}" placeholder="e.g. Maya" autocomplete="nickname"></label>
      <label>Room code<input class="field code-in" id="jcode" maxlength="4" value="${esc(code)}" placeholder="ABCD" autocapitalize="characters" autocomplete="off"></label>
      <button class="btn gold xl" data-act="joinGo">Join game</button>
    </div></div>`;
  setTimeout(() => (store.get('starbloom-name', '') ? $('#jcode') : $('#jname'))?.focus(), 50);
}
function joinGo() {
  const name = ($('#jname')?.value || '').trim(); const code = ($('#jcode')?.value || '').trim().toUpperCase();
  if (!name) { toast('Enter your name', 'err'); return; }
  if (!/^[A-Z]{4}$/.test(code)) { toast('Room codes are 4 letters', 'err'); return; }
  store.set('starbloom-name', name);
  if (!netOK()) return;
  history.replaceState(null, '', location.pathname + '?join=' + code);
  clientStart(code, name);
}
function clientStart(code, name) {
  cleanupNet(); resetView(); app.mode = 'phone-lobby'; keepAwake();
  const c = app.client = { code, name, cid: getCid(), peer: null, conn: null, seats: [], started: false, status: 'connecting', retry: null, tries: 0, since: Date.now() };
  renderPhoneLobby();
  clientPeer();
}
function clientPeer() {
  const c = app.client; if (!c) return;
  const peer = new Peer({ debug: 1 }); c.peer = peer;
  peer.on('open', () => { if (app.client === c && c.peer === peer) clientConnect(); });
  peer.on('error', e => {
    if (app.client !== c || c.peer !== peer) return;
    if (c.conn?.open) return; // already connected another way
    if (e.type === 'peer-unavailable') { c.status = 'notfound'; if (!c.started) renderPhoneLobby(); clientRetry(4000); }
    else { console.warn('client peer error', e.type); clientRetry(2500); }
  });
  peer.on('disconnected', () => { if (app.client === c && !peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch { } }, 1200); });
}
/* If the room's phone was locked for a while, the link can look open but be dead. Check it and reconnect. */
setInterval(() => {
  const c = app.client; if (!c || !c.conn?.open || document.hidden) return;
  if (c.conn.relay) return; // the relay itself reports a lost link
  if (c.pong && Date.now() - c.pong > 13000) { c.pong = 0; const old = c.conn; c.conn = null; try { old.close(); } catch { } c.status = 'reconnecting'; if (c.started) toast('Reconnecting…'); clientConnect(); return; }
  try { c.conn.send({ t: 'ping' }); } catch { }
}, 4000);
/* No direct link after a few seconds? Try the backup connection too. Whichever opens first is used. */
setInterval(() => {
  const c = app.client; if (!c || document.hidden) return;
  if (c.conn?.open) { c.since = Date.now(); if (c.rtry) { c.rtry.close(); c.rtry = null; } return; }
  if (c.rtry || Date.now() - c.since < 4000 || Date.now() < (c.rnext || 0)) return;
  const L = c.rtry = Relay.guest(c.code, { fail() { if (c.rtry === L) { c.rtry = null; c.rnext = Date.now() + 4000; } } });
  L.on('open', () => {
    if (app.client !== c || c.conn?.open) { L.close(); return; }
    const old = c.conn; c.rtry = null; c.conn = L; try { old?.close(); } catch { }
    clientUse(L);
  });
}, 1000);
function clientUse(conn) {
  const c = app.client;
  conn.on('data', m => { if (app.client === c && c.conn === conn) clientOnMsg(m); });
  conn.on('close', () => { if (app.client !== c || c.conn !== conn) return; c.status = 'reconnecting'; c.since = Date.now(); if (!c.started) renderPhoneLobby(); else toast('Reconnecting…'); clientRetry(1500); });
  const go = () => { if (app.client !== c || c.conn !== conn) { conn.close(); return; } clearTimeout(c.retry); c.status = 'connected'; c.tries = 0; c.pong = 0; conn.send({ t: 'join', name: c.name, cid: c.cid }); };
  if (conn.open) go(); else conn.on('open', go);
}
function clientRetry(ms) { const c = app.client; if (!c) return; clearTimeout(c.retry); c.retry = setTimeout(clientConnect, ms); }
function clientConnect() {
  const c = app.client; if (!c || !c.peer) return;
  if (c.peer.destroyed) { clientPeer(); return; }
  if (!c.peer.open && !c.peer.disconnected) return; // still connecting
  if (c.peer.disconnected) { try { c.peer.reconnect(); } catch { } clientRetry(1500); return; }
  if (c.conn?.open) return;
  try { c.conn?.close(); } catch { }
  const conn = c.peer.connect(PEER_PREFIX + c.code, { reliable: true }); c.conn = conn;
  clientUse(conn);
  setTimeout(() => { if (app.client === c && c.conn === conn && !conn.open) { c.tries++; clientConnect(); } }, 12000);
}
function clientSend(m) { const c = app.client; if (c?.conn?.open) c.conn.send(m); else { toast('Not connected — reconnecting…', 'err'); app.pending = false; clientConnect(); } }
function clientOnMsg(m) {
  const c = app.client;
  if (m.t === 'pong') { c.pong = Date.now(); return; }
  if (m.t === 'sync') {
    c.seats = m.seats || []; c.limit = m.limit; c.goal = m.goal; c.started = m.started; app.seat = m.seat;
    if (m.theme && Theme.follow(m.theme)) { Art.reset(); Music.retheme(); } // a joined phone shows the room's theme
    if (m.started && m.state) {
      if (app.mode !== 'phone') { app.mode = 'phone'; resetView(); }
      app.pending = false;
      if (!app.state || app.state.seq !== m.state.seq || app.state.seed !== m.state.seed) setState(m.state); else renderGame();
    } else {
      if (app.mode === 'phone') { resetView(); }
      app.mode = 'phone-lobby'; renderPhoneLobby();
    }
  } else if (m.t === 'error') { app.pending = false; toast(esc(m.msg), 'err'); Sound.error(); renderGame(); }
  else if (m.t === 'full') { toast(esc(m.msg), 'err'); const code = c.code; cleanupNet(); showJoin(code); }
}
function renderPhoneLobby() {
  const c = app.client; if (!c || app.mode !== 'phone-lobby') return;
  const captain = c.seats.length && captainSeat(c.seats) === app.seat;
  const status = { connecting: 'Connecting to the room…', reconnecting: 'Reconnecting…', notfound: `Looking for room ${esc(c.code)}… make sure the room is open on the TV or the host’s phone.`, connected: '' }[c.status] || '';
  $('#app').innerHTML = `<div class="screen plobby"><button class="back" data-act="back">← Leave</button>${screenTools()}
    <div class="logo-wrap small"><h1 class="logo">${Theme.logo()}</h1><p class="tagline">Room ${esc(c.code)}</p></div>
    <div class="glass seats">
      ${status ? `<p class="hint center"><span class="spinner sm"></span> ${status}</p>` : `<h2>You're in, ${esc(c.name)}!</h2>`}
      <div class="seatlist">${c.seats.map((x, i) => `<div class="seat ${i === app.seat ? 'me' : ''}">${avatarHTML(i, x.name)}<span class="nm">${esc(x.name)}</span>${x.bot ? '<span class="tag">bot</span>' : ''}${i === app.seat ? '<span class="tag you">you</span>' : ''}</div>`).join('')}</div>
      ${c.status === 'connected' ? (captain ? `${c.limit === undefined ? '' : limitHTML(c.limit, 'limitPhone')}${c.goal ? goalHTML(c.goal, 'goalPhone') : ''}<div class="row"><button class="btn" data-act="phoneAddBot" ${c.seats.length >= 4 ? 'disabled' : ''}>+ Add bot</button><button class="btn gold" data-act="phoneStart" ${c.seats.length < 2 ? 'disabled' : ''}>Start game</button></div><p class="hint">You're the captain — start when everyone has joined.</p>` : `${c.limit === undefined ? '' : `<p class="hint center">Seed limit: ${limitName(c.limit).toLowerCase()}${c.goal ? ` · ${c.goal} ★ to win` : ''}</p>`}<p class="hint center">Waiting for the captain to start…</p>`) : ''}
    </div></div>`;
}

/* ======================================================================= */
/* Event wiring                                                              */
/* ======================================================================= */
const ACT = {
  backdrop(el, e) { if (e.target === el && !['discard', 'spirit', 'over'].includes(app.modal?.kind)) closeModal(); },
  closeModal, back() { if (app.host && app.host.seats.some((x, i) => !x.bot && !(app.host.party && i === 0)) && !confirm('Close the room? Phones will be disconnected.')) return; showTitle(); },
  hostPlay, partySetup: showPartySetup, partyGo, partyResume, partyShare,
  resume: resumeLocal, local: showLocalSetup, host: hostStart, join: () => showJoin(),
  rules() { openModal(rulesHTML(), { kind: 'rules' }); },
  kind(el) { const i = +el.dataset.i; setup.players[i].kind = el.dataset.k; showLocalSetup(); },
  startLocal,
  limitLocal(el) { store.set('starbloom-limit', limitOf(el)); showLocalSetup(); },
  limitHost(el) { hostSetLimit(limitOf(el)); },
  limitPhone(el) { clientSend({ t: 'limit', v: limitOf(el) }); },
  goalLocal(el) { store.set('starbloom-goal', +el.dataset.v); showLocalSetup(); },
  goalHost(el) { hostSetGoal(+el.dataset.v); },
  goalPhone(el) { clientSend({ t: 'goal', v: +el.dataset.v }); },
  bank(el) { tokenClick(el.dataset.color); },
  unsel(el) { app.sel.splice(+el.dataset.i, 1); renderGame(); },
  take() { act({ type: 'take', colors: app.sel.slice() }); },
  clear() { app.sel = []; app.resMode = false; renderGame(); },
  pass() { act({ type: 'pass' }); },
  card(el) { if (app.resMode) return act({ type: 'reserve', tier: +el.dataset.tier, slot: +el.dataset.slot }); openCardModal({ src: 'board', tier: +el.dataset.tier, slot: +el.dataset.slot }); },
  rcard(el) { openCardModal({ src: 'reserve', id: el.dataset.id }); },
  deck(el) { if (app.resMode) return act({ type: 'reserve', tier: +el.dataset.tier, deck: true }); openDeckModal(+el.dataset.tier); },
  buy() { const r = app.modal?.ref; if (!r) return; act(r.src === 'board' ? { type: 'buy', from: 'board', tier: r.tier, slot: r.slot } : { type: 'buy', from: 'reserve', id: r.id }); },
  reserve() { const r = app.modal?.ref; if (!r) return; act({ type: 'reserve', tier: r.tier, slot: r.slot }); },
  reserveDeck() { const t = app.modal?.tier; if (!t) return; act({ type: 'reserve', tier: t, deck: true }); },
  openDiscard, openSpirit, results: () => openGameOver(),
  dAdd(el) { const c = el.dataset.c, d = app.discard.t, s = app.state; const sum = TOKENS.reduce((n, k) => n + (d[k] || 0), 0); if (sum >= s.discardNeed) return; d[c] = (d[c] || 0) + 1; Sound.tick(); openDiscard(); },
  dSub(el) { const c = el.dataset.c, d = app.discard.t; if (d[c]) d[c]--; Sound.tick(); openDiscard(); },
  dGo() { act({ type: 'discard', tokens: { ...app.discard.t } }); },
  spiritPick(el) { if (app.modal?.kind === 'spirit') act({ type: 'spirit', id: el.dataset.id }); },
  sound() { Sound.on = !Sound.on; store.set('starbloom-sound', Sound.on); Cast.push(); if (app.modal?.kind === 'menu') openMenu(); if (app.state) renderGame(); },
  cast: () => Cast.start(),
  music: () => Music.toggle(),
  musicLevel() { Music.cycle(); openMenu(); },
  menu: openMenu,
  themes: openThemes,
  pickTheme(el) { applyTheme(el.dataset.id); },
  garden(el) { Phone.openGarden(+el.dataset.i); }, moves() { Phone.openMoves(); }, spiritInfo(el) { Phone.openSpiritInfo(el.dataset.id); },
  fullscreen: toggleFullscreen,
  gfx() { Gfx.cycle(); if (app.state) renderGame(); openMenu(); },
  quit() { if (app.mode === 'local' || confirm(app.mode === 'phone' && !party() ? 'Leave this game?' : 'End the game for everyone?')) showTitle(); },
  again() { const s = app.state; if (!s) return; resetView(); setState(Engine.newGame(s.players.map(p => ({ name: p.name, bot: p.bot })), undefined, { maxSeeds: Engine.seedLimit(s) === Infinity ? null : Engine.seedLimit(s), goal: Engine.goal(s) })); },
  rematch: () => hostBeginGame(), toLobby: hostToLobby,
  hostAddBot, hostStartGame: () => hostBeginGame(), kick(el) { hostKick(+el.dataset.i); },
  joinGo, phoneStart() { clientSend({ t: 'start' }); }, phoneAddBot() { clientSend({ t: 'addbot' }); },
  phoneRematch() { clientSend({ t: 'rematch' }); closeModal(); },
};
/* hold a world for half a second to grow it straight away (a short tap still opens its card) */
const HOLD_MS = 480;
let hold = null;
function holdEnd() { if (!hold) return; clearTimeout(hold.t); hold.el.classList.remove('holding'); hold = null; }
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-act="card"],[data-act="rcard"]'); holdEnd();
  const s = app.state; if (!el || !s || app.resMode || !isMyTurn() || s.phase !== 'play' || (e.button && e.button !== 0)) return;
  const vs = viewerSeat(); const me = vs != null ? s.players[vs] : null; if (!me) return;
  const board = el.dataset.act === 'card', id = board ? s.board[+el.dataset.tier]?.[+el.dataset.slot] : el.dataset.id; if (!id) return;
  hold = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => {
    const h = hold; holdEnd(); app.skipClick = Date.now();
    if (!Engine.canAfford(me, id)) { Sound.error(); el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); return; }
    if (navigator.vibrate) navigator.vibrate(18);
    act(board ? { type: 'buy', from: 'board', tier: +h.el.dataset.tier, slot: +h.el.dataset.slot } : { type: 'buy', from: 'reserve', id });
  }, HOLD_MS) };
  el.classList.add('holding');
});
document.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) holdEnd(); });
['pointerup', 'pointercancel', 'scroll'].forEach(t => document.addEventListener(t, holdEnd, true));
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-act="card"],[data-act="rcard"]')) e.preventDefault(); });
document.addEventListener('click', e => {
  if (app.skipClick && Date.now() - app.skipClick < 700) { app.skipClick = 0; return; } // the click that ends a long hold
  Sound.unlock(); Music.sync();
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const f = ACT[el.dataset.act]; if (f) { f(el, e); }
  Music.sync();
});
document.addEventListener('input', e => {
  if (e.target.matches('.setup-row .field')) { const i = +e.target.dataset.i; setup.players[i].name = e.target.value; const av = e.target.previousElementSibling; if (av) av.textContent = (e.target.value.trim()[0] || '?').toUpperCase(); }
  if (e.target.id === 'jcode') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.target.id === 'jcode' || e.target.id === 'jname')) joinGo();
  if (e.key === 'Escape' && app.modal && !['discard', 'spirit'].includes(app.modal.kind)) closeModal();
});
addEventListener('resize', () => { if (!app.state) return; if (chooseLayout() !== app.layout) renderGame(); else { fitStage(); Phone.fit(); } });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  app.wake = null; if (app.mode) keepAwake();
  const c = app.client; if (c) { if (c.pong) c.pong = Date.now(); if (c.conn?.relay && c.conn.open) c.conn.poke(); if (!c.conn?.open) clientConnect(); }
  if (app.host?.relay) app.host.relay.poke();
  const h = app.host; if (h && h.peer && !app.tv) { if (h.peer.destroyed) hostOpen(); else if (h.peer.disconnected) try { h.peer.reconnect(); } catch { } }
});

addEventListener('online', () => { if (app.host?.relay) app.host.relay.poke(); if (app.client?.conn?.relay && app.client.conn.open) app.client.conn.poke(); });

/* Keep the lobby's link current if the PC moves to another Wi-Fi. */
setInterval(async () => {
  if (app.tv || app.mode !== 'host-lobby' || !isLocalHost()) return;
  const b = await findLanBase();
  if (b !== app.lanBase && app.mode === 'host-lobby') { app.lanBase = b; renderHostLobby(); }
}, 4000);

/* ---------- boot ---------- */
Art.buildSprite();
Gfx.apply();
document.addEventListener('touchstart', () => {}, { passive: true }); // lets iPhones show the pressed look
startBackground();
(() => {
  if (Cast.isTV) return Cast.bootTV();
  Cast.warm();
  const code = new URLSearchParams(location.search).get('join');
  if (code) {
    const name = store.get('starbloom-name', '');
    if (name && /^[A-Z]{4}$/i.test(code) && typeof Peer !== 'undefined') clientStart(code.toUpperCase(), name);
    else showJoin(code.toUpperCase());
  } else showTitle();
})();
