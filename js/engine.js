'use strict';
/* =========================================================================
   STARBLOOM — game engine (pure state + rules + bot)
   State is plain JSON so it can be saved and sent over the network.
   ========================================================================= */

const COLORS = ['nova', 'comet', 'aurora', 'lunar', 'nebula'];
const GOLD = 'star';
const TOKENS = [...COLORS, GOLD];
const WIN_POINTS = 15, MAX_TOKENS = 10, MAX_RESERVE = 3, SPIRIT_POINTS = 3;
const ROMAN = { 1: 'I', 2: 'II', 3: 'III' };
const TIER_NAMES = { 1: 'Seedling', 2: 'Star Grove', 3: 'Planet Garden' };

const CINFO = {
  nova:   { name: 'Nova',      hex: '#ff6a3d', light: '#ffd0a8', dark: '#7a1020', desc: 'sun-flower seed' },
  comet:  { name: 'Comet',     hex: '#3aa8ff', light: '#c4ecff', dark: '#0a2a72', desc: 'ice-flower seed' },
  aurora: { name: 'Aurora',    hex: '#2fe39a', light: '#c8ffe6', dark: '#064f37', desc: 'leaf seed' },
  lunar:  { name: 'Lunar',     hex: '#e6f0ff', light: '#ffffff', dark: '#6f80a6', desc: 'moon-petal seed' },
  nebula: { name: 'Nebula',    hex: '#b36bff', light: '#e6d0ff', dark: '#2a1052', desc: 'dream spore' },
  star:   { name: 'Starlight', hex: '#ffcf3f', light: '#fff4c0', dark: '#a35a00', desc: 'wild seed' },
};

/* Cost templates: array index = colour offset from the card's own colour. */
const TEMPLATES = {
  1: [[[0,1,1,1,1],0],[[0,1,2,1,1],0],[[0,2,2,0,1],0],[[1,3,0,0,1],0],
      [[0,0,2,2,0],0],[[0,0,0,3,0],0],[[0,2,0,0,1],0],[[0,0,0,0,4],1]],
  2: [[[2,2,0,3,0],1],[[0,3,0,2,3],1],[[0,0,1,4,2],2],[[0,5,0,0,0],2],
      [[0,0,5,3,0],2],[[6,0,0,0,0],3]],
  3: [[[0,3,3,5,3],3],[[0,0,7,0,0],4],[[3,0,6,3,0],4],[[3,0,7,0,0],5]],
};

const CARD_NAMES = {
  nova: {
    1: ['Cinder Sprout','Flare Bud','Ashpetal Rock','Kindle Moss','Sunspot Seedling','Ember Fern','Spark Thistle','Glow Poppy'],
    2: ['Solar Orchard','Phoenix Tree','Flare Grove','Corona Cedar','Blazebloom Maple','Sunfire Willow'],
    3: ['Heart of the Sun','Supernova World','Phoenix Planet','Crimson Star Garden'] },
  comet: {
    1: ['Frost Lily','Comet Kelp','Dew Pod','Driftweed','Tailwind Sprout','Rain Orchid','Iceflower Rock','Mist Clover'],
    2: ['Comet Tail Orchard','Frost Willow','Tidepool Grove','Raindrop Cedar','Cascade Birch','Azure Pine'],
    3: ['World of Endless Rain','The Great Ocean Planet','Leviathan World','Sapphire Giant'] },
  aurora: {
    1: ['Moss Pebble','Sprig Asteroid','Clover Rock','Fernling','Vine Seed','Glade Pod','Leafdrift','Thicket Bud'],
    2: ['Jungle Grove','Canopy Oak','Verdant Orchard','Mosswood','Hanging Willow','Aurora Elm'],
    3: ['Jungle Moon','Emerald Planet','World of a Thousand Forests','The Eternal Green'] },
  lunar: {
    1: ['Moonpetal','Silverbud','Pale Puffball','Ghost Lily','Starlight Daisy','Frostcap','Dusk Bloom','Pearl Sprout'],
    2: ['Silver Birch','Crescent Orchard','Snowfield Pine','Ivory Willow','Moonwell Tree','Pale Rose Grove'],
    3: ['Silver Moon Garden','World of White Fire','Halo World','Crown of the Moon'] },
  nebula: {
    1: ['Void Mushroom','Dream Bud','Twilight Fern','Shade Orchid','Gloomcap','Violet Seed','Nightshade Pod','Dusk Thistle'],
    2: ['Nebula Heartwood','Twilight Grove','Dreamvine Tree','Starless Willow','Mirage Orchard','Velvet Cedar'],
    3: ['Cradle of Stars','The Dreaming World','Eclipse Planet','Twilight Giant'] },
};

const CARDS = {};
for (const t of [1, 2, 3]) {
  COLORS.forEach((c, ci) => {
    TEMPLATES[t].forEach(([cost, pts], k) => {
      const cc = {};
      cost.forEach((n, off) => { if (n) cc[COLORS[(ci + off) % 5]] = n; });
      const id = `${c}-${t}-${k}`;
      CARDS[id] = { id, tier: t, color: c, points: pts, cost: cc, name: CARD_NAMES[c][t][k] };
    });
  });
}

const SPIRIT_NAMES = ['The Stag','The Moth','The Whale','The Heron','The Fox','The Owl','The Serpent','The Bee','The Lantern Keeper','The Gardener'];
const SPIRITS = {};
for (let i = 0; i < 5; i++) {
  const a = { [COLORS[i]]: 4, [COLORS[(i + 1) % 5]]: 4 };
  SPIRITS['s' + i] = { id: 's' + i, name: SPIRIT_NAMES[i], req: a, primary: COLORS[i], points: SPIRIT_POINTS };
  const b = { [COLORS[i]]: 3, [COLORS[(i + 2) % 5]]: 3, [COLORS[(i + 4) % 5]]: 3 };
  SPIRITS['s' + (i + 5)] = { id: 's' + (i + 5), name: SPIRIT_NAMES[i + 5], req: b, primary: COLORS[i], points: SPIRIT_POINTS };
}

/* ---------- utilities ---------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(arr, rng) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function zero(keys) { const o = {}; keys.forEach(k => o[k] = 0); return o; }
function fail(msg) { const e = new Error(msg); e.game = true; throw e; }

function bonuses(p) { const b = zero(COLORS); for (const id of p.cards) b[CARDS[id].color]++; return b; }
function points(p) { let s = 0; for (const id of p.cards) s += CARDS[id].points; return s + p.spirits.length * SPIRIT_POINTS; }
function tokenTotal(p) { return TOKENS.reduce((s, c) => s + p.tokens[c], 0); }
function payment(p, card) {
  const b = bonuses(p); const pay = zero(TOKENS); let gold = 0;
  for (const c of COLORS) {
    const need = Math.max(0, (card.cost[c] || 0) - b[c]);
    const use = Math.min(need, p.tokens[c]);
    pay[c] = use; gold += need - use;
  }
  pay[GOLD] = Math.min(gold, p.tokens[GOLD]);
  return { pay, ok: gold <= p.tokens[GOLD], short: Math.max(0, gold - p.tokens[GOLD]) };
}
function canAfford(p, id) { return payment(p, CARDS[id]).ok; }
function requiredDistinct(bank) { return Math.min(3, COLORS.filter(c => bank[c] > 0).length); }
function validateTake(s, colors) {
  if (!Array.isArray(colors) || !colors.length) return 'Pick some seeds first';
  if (colors.some(c => !COLORS.includes(c))) return 'Starlight is only gained by reserving';
  if (colors.length === 2 && colors[0] === colors[1])
    return s.bank[colors[0]] >= 4 ? null : 'Taking two of a kind needs 4+ in the pile';
  if (new Set(colors).size !== colors.length) return 'Take different seeds, or exactly two of one kind';
  if (colors.length > 3) return 'At most three seeds';
  if (colors.some(c => s.bank[c] <= 0)) return 'That pile is empty';
  const req = requiredDistinct(s.bank);
  if (colors.length < req) return `Take ${req} different seeds (or 2 of a kind)`;
  return null;
}
function canReserve(s, p) { return p.reserved.length < MAX_RESERVE && [1, 2, 3].some(t => s.decks[t].length || s.board[t].some(Boolean)); }
function hasAnyMove(s, p) {
  if (requiredDistinct(s.bank) > 0) return true;
  if (canReserve(s, p)) return true;
  for (const t of [1, 2, 3]) for (const id of s.board[t]) if (id && canAfford(p, id)) return true;
  return p.reserved.some(id => canAfford(p, id));
}
function fmtColors(cols) {
  if (cols.length === 2 && cols[0] === cols[1]) return `2 ${CINFO[cols[0]].name}`;
  return cols.map(c => CINFO[c].name).join(', ');
}
function log(s, msg) { s.log.push(msg); if (s.log.length > 40) s.log.shift(); }

/* Remember who scored what, and in which round, for the end screen. */
function scored(s, seat, id, p) { if (s.events) s.events.push({ r: s.round, s: seat, id, p }); }

/* ---------- game setup ---------- */
/* Most seeds a player may hold. null means no limit; games saved before this was an option use 10. */
function seedLimit(s) { return s.maxSeeds === undefined ? MAX_TOKENS : s.maxSeeds === null ? Infinity : s.maxSeeds; }
const LIMITS = [null, 10, 12, 15];
/* Radiance that starts the final round. Games saved before this was an option use 15. */
const GOALS = [15, 20, 30, 40];
function goal(s) { return GOALS.includes(s.goal) ? s.goal : WIN_POINTS; }
function newGame(players, seed, opts = {}) {
  seed = seed ?? ((Math.random() * 4294967296) >>> 0);
  const rng = mulberry32(seed); const n = players.length;
  const per = n === 2 ? 4 : n === 3 ? 5 : 7;
  const bank = {}; COLORS.forEach(c => bank[c] = per); bank[GOLD] = 5;
  const decks = {}, board = {};
  for (const t of [1, 2, 3]) {
    decks[t] = shuffle(Object.values(CARDS).filter(c => c.tier === t).map(c => c.id), rng);
    board[t] = decks[t].splice(0, 4);
  }
  return {
    seq: 0, seed, maxSeeds: LIMITS.includes(opts.maxSeeds) ? opts.maxSeeds : MAX_TOKENS, goal: GOALS.includes(opts.goal) ? opts.goal : WIN_POINTS, bank, decks, board,
    spirits: shuffle(Object.keys(SPIRITS), rng).slice(0, n + 1),
    players: players.map((p, i) => ({ name: p.name, bot: !!p.bot, avatar: i, tokens: zero(TOKENS), cards: [], reserved: [], spirits: [] })),
    current: 0, round: 1, phase: 'play', finalRound: false, winners: null,
    discardNeed: 0, spiritChoices: null, last: null, log: [], events: [],
  };
}

/* ---------- rules ---------- */
function apply(state, seat, a) {
  const s = JSON.parse(JSON.stringify(state));
  if (s.phase === 'over') fail('The game is over');
  if (seat !== s.current) fail("It's not your turn");
  const p = s.players[seat];
  const last = s.last = { seat, type: a.type, seq: ++s.seq };
  /* the last few moves, so every phone can show what the others did */
  last.round = s.round; s.moves = s.moves || []; s.moves.push(last); if (s.moves.length > 16) s.moves.shift();

  if (s.phase === 'discard') {
    if (a.type !== 'discard') fail('Return seeds first');
    const t = a.tokens || {}; let sum = 0;
    for (const c of TOKENS) { const n = t[c] || 0; if (n < 0 || n > p.tokens[c] || n !== Math.floor(n)) fail('Invalid return'); sum += n; }
    if (sum !== s.discardNeed) fail(`Return exactly ${s.discardNeed} seed${s.discardNeed > 1 ? 's' : ''}`);
    for (const c of TOKENS) { const n = t[c] || 0; p.tokens[c] -= n; s.bank[c] += n; }
    last.tokens = t; s.discardNeed = 0; s.phase = 'play';
    log(s, `${p.name} returned ${sum} seed${sum > 1 ? 's' : ''}`);
    checkSpirits(s, p); return s;
  }
  if (s.phase === 'spirit') {
    if (a.type !== 'spirit') fail('Choose a spirit first');
    if (!s.spiritChoices.includes(a.id)) fail('That spirit cannot visit you');
    awardSpirit(s, p, a.id); s.spiritChoices = null; endTurn(s); return s;
  }

  switch (a.type) {
    case 'take': {
      const err = validateTake(s, a.colors); if (err) fail(err);
      for (const c of a.colors) { s.bank[c]--; p.tokens[c]++; }
      last.colors = a.colors.slice();
      log(s, `${p.name} gathered ${fmtColors(a.colors)}`);
      break;
    }
    case 'reserve': {
      if (p.reserved.length >= MAX_RESERVE) fail('You can hold at most 3 reserved worlds');
      const t = a.tier; if (![1, 2, 3].includes(t)) fail('Bad tier');
      let id;
      if (a.deck) { id = s.decks[t].shift(); if (!id) fail('That deck is empty'); last.fromDeck = true; }
      else { id = s.board[t][a.slot]; if (!id) fail('No world there'); s.board[t][a.slot] = s.decks[t].shift() || null; last.slot = a.slot; }
      last.tier = t; last.cardId = id; p.reserved.push(id);
      if (s.bank[GOLD] > 0) { s.bank[GOLD]--; p.tokens[GOLD]++; last.gold = true; }
      log(s, `${p.name} reserved ${a.deck ? 'a hidden Tier ' + ROMAN[t] + ' world' : CARDS[id].name}`);
      break;
    }
    case 'buy': {
      let id;
      if (a.from === 'reserve') {
        id = a.id; const i = p.reserved.indexOf(id); if (i < 0) fail('Not in your reserve');
        const pm = payment(p, CARDS[id]); if (!pm.ok) fail(`You need ${pm.short} more seed${pm.short > 1 ? 's' : ''}`);
        p.reserved.splice(i, 1); payTo(s, p, pm.pay); last.pay = pm.pay; last.fromReserve = true;
      } else {
        if (![1, 2, 3].includes(a.tier)) fail('Bad tier');
        id = s.board[a.tier][a.slot]; if (!id) fail('No world there');
        const pm = payment(p, CARDS[id]); if (!pm.ok) fail(`You need ${pm.short} more seed${pm.short > 1 ? 's' : ''}`);
        payTo(s, p, pm.pay); last.pay = pm.pay;
        s.board[a.tier][a.slot] = s.decks[a.tier].shift() || null; last.tier = a.tier; last.slot = a.slot;
      }
      p.cards.push(id); last.cardId = id;
      const card = CARDS[id];
      if (card.points) scored(s, seat, id, card.points);
      log(s, `${p.name} grew ${card.name}${card.points ? ` (+${card.points}★)` : ''}`);
      break;
    }
    case 'pass': {
      if (hasAnyMove(s, p)) fail('You still have a legal move');
      log(s, `${p.name} passed`);
      break;
    }
    default: fail('Unknown action');
  }
  // after main action
  const total = tokenTotal(p);
  const limit = seedLimit(s);
  if (total > limit) { s.phase = 'discard'; s.discardNeed = total - limit; return s; }
  checkSpirits(s, p);
  return s;
}
function payTo(s, p, pay) { for (const c of TOKENS) { p.tokens[c] -= pay[c]; s.bank[c] += pay[c]; } }
function spiritEligible(s, p) {
  const b = bonuses(p);
  return s.spirits.filter(id => Object.entries(SPIRITS[id].req).every(([c, n]) => b[c] >= n));
}
function checkSpirits(s, p) {
  const el = spiritEligible(s, p);
  if (el.length === 0) return endTurn(s);
  if (el.length === 1) { awardSpirit(s, p, el[0]); return endTurn(s); }
  s.phase = 'spirit'; s.spiritChoices = el;
}
function awardSpirit(s, p, id) {
  s.spirits = s.spirits.filter(x => x !== id); p.spirits.push(id); s.last.spirit = id; scored(s, s.current, id, SPIRIT_POINTS);
  log(s, `${SPIRITS[id].name} visited ${p.name} (+3★)`);
}
function endTurn(s) {
  const p = s.players[s.current];
  if (!s.finalRound && points(p) >= goal(s)) { s.finalRound = true; s.last.triggeredFinal = true; log(s, `${p.name} reached ${goal(s)}★ — final round!`); }
  s.phase = 'play';
  /* everyone had to pass in a row: nobody can ever move again, so the game ends here */
  s.passes = s.last.type === 'pass' ? (s.passes || 0) + 1 : 0;
  if (s.passes >= s.players.length) { s.phase = 'over'; s.winners = winners(s); log(s, 'Nobody can move. Game over'); return; }
  s.current = (s.current + 1) % s.players.length;
  if (s.current === 0) {
    if (s.finalRound) { s.phase = 'over'; s.winners = winners(s); log(s, `Game over`); return; }
    s.round++;
  }
}
function winners(s) {
  const sc = s.players.map((p, i) => ({ i, pts: points(p), cards: p.cards.length }));
  const best = Math.max(...sc.map(x => x.pts));
  const top = sc.filter(x => x.pts === best);
  const fewest = Math.min(...top.map(x => x.cards));
  return top.filter(x => x.cards === fewest).map(x => x.i);
}
function standings(s) {
  return s.players.map((p, i) => ({ i, name: p.name, pts: points(p), cards: p.cards.length, spirits: p.spirits.length }))
    .sort((a, b) => b.pts - a.pts || a.cards - b.cards);
}

/* ---------- bot ---------- */
function botWant(s, p) {
  const b = bonuses(p); const w = zero(COLORS);
  const add = (id, mult) => { const card = CARDS[id]; const wt = (card.points + 1) * mult; for (const c of COLORS) w[c] += Math.max(0, (card.cost[c] || 0) - b[c]) * wt / 10; };
  for (const t of [1, 2, 3]) for (const id of s.board[t]) if (id) add(id, 1);
  for (const id of p.reserved) add(id, 2);
  return w;
}
function botAction(s) {
  const p = s.players[s.current];
  if (s.phase === 'discard') {
    const want = botWant(s, p); const t = { ...p.tokens }; const out = {}; let need = s.discardNeed;
    while (need > 0) {
      let best = null, bv = Infinity;
      for (const c of TOKENS) { if (t[c] <= 0) continue; const v = (c === GOLD ? 1000 : want[c] * 3) - t[c]; if (v < bv) { bv = v; best = c; } }
      t[best]--; out[best] = (out[best] || 0) + 1; need--;
    }
    return { type: 'discard', tokens: out };
  }
  if (s.phase === 'spirit') return { type: 'spirit', id: s.spiritChoices[0] };

  const b = bonuses(p); const myPts = points(p);
  const cands = [];
  for (const t of [1, 2, 3]) s.board[t].forEach((id, slot) => { if (id) cands.push({ id, tier: t, slot, src: 'board' }); });
  p.reserved.forEach(id => cands.push({ id, src: 'reserve' }));
  for (const c of cands) {
    const card = CARDS[c.id];
    let v = card.points * 3 + 1.2;
    for (const sid of s.spirits) { const r = SPIRITS[sid].req[card.color]; if (r && b[card.color] < r) v += 1.2; }
    if (myPts + card.points >= goal(s)) v += 50;
    if (c.src === 'reserve') v += 0.8;
    let short = 0, spend = 0;
    for (const col of COLORS) { const need = Math.max(0, (card.cost[col] || 0) - b[col]); spend += need; short += Math.max(0, need - p.tokens[col]); }
    c.v = v; c.short = Math.max(0, short - p.tokens[GOLD]); c.spend = spend;
  }
  const aff = cands.filter(c => c.short === 0);
  if (aff.length) {
    aff.sort((x, y) => (y.v - y.spend * 0.15) - (x.v - x.spend * 0.15));
    const c = aff[0];
    return c.src === 'reserve' ? { type: 'buy', from: 'reserve', id: c.id } : { type: 'buy', from: 'board', tier: c.tier, slot: c.slot };
  }
  cands.forEach(c => c.score = c.v / Math.pow(c.short + 1, 1.3));
  cands.sort((x, y) => y.score - x.score);
  const target = cands[0];
  const req = requiredDistinct(s.bank);
  if (target) {
    const card = CARDS[target.id]; const need = {};
    for (const col of COLORS) need[col] = Math.max(0, (card.cost[col] || 0) - b[col] - p.tokens[col]);
    if (tokenTotal(p) >= seedLimit(s) - 1 && target.src === 'board' && p.reserved.length < MAX_RESERVE)
      return { type: 'reserve', tier: target.tier, slot: target.slot };
    if (req > 0) {
      const needCols = COLORS.filter(c => need[c] > 0 && s.bank[c] > 0).sort((x, y) => need[y] - need[x]);
      if (needCols.length === 1 && need[needCols[0]] >= 2 && s.bank[needCols[0]] >= 4)
        return { type: 'take', colors: [needCols[0], needCols[0]] };
      const pick = needCols.slice(0, 3);
      if (pick.length < req) {
        const want = botWant(s, p);
        const rest = COLORS.filter(c => !pick.includes(c) && s.bank[c] > 0).sort((x, y) => want[y] - want[x]);
        while (pick.length < req && rest.length) pick.push(rest.shift());
      }
      if (!validateTake(s, pick)) return { type: 'take', colors: pick };
    }
    if (p.reserved.length < MAX_RESERVE && target.src === 'board') return { type: 'reserve', tier: target.tier, slot: target.slot };
  }
  if (req > 0) return { type: 'take', colors: COLORS.filter(c => s.bank[c] > 0).slice(0, req) };
  if (p.reserved.length < MAX_RESERVE) {
    for (const t of [3, 2, 1]) { const slot = s.board[t].findIndex(Boolean); if (slot >= 0) return { type: 'reserve', tier: t, slot }; }
    for (const t of [3, 2, 1]) if (s.decks[t].length) return { type: 'reserve', tier: t, deck: true };
  }
  return { type: 'pass' };
}

const Engine = { COLORS, GOLD, TOKENS, CINFO, CARDS, SPIRITS, ROMAN, TIER_NAMES, WIN_POINTS, MAX_TOKENS, MAX_RESERVE,
  newGame, apply, botAction, bonuses, points, tokenTotal, payment, canAfford, validateTake, requiredDistinct, canReserve,
  hasAnyMove, seedLimit, LIMITS, goal, GOALS, standings, mulberry32 };
if (typeof module !== 'undefined') module.exports = Engine;
