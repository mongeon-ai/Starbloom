'use strict';
/* =========================================================================
   STARBLOOM — themes (skins). Rules never change; only names, colours, fonts,
   pictures, sky and music mood. 'starbloom' is the original look.
   A theme's card/spirit/deck pictures live in skins/<id>/ and come from
   tools/skins/<id>.json (the prompts they were painted from).
   ========================================================================= */
const THEMES = {
  starbloom: {
    id: 'starbloom', title: 'Starbloom', tagline: 'Gardens of the Cosmos',
    blurb: 'The original: seeds, star groves and planet gardens.',
  },

  arcanum: {
    track: 'music.mp3', // ElevenLabs Music v2.5 via Higgsfield; prompts in tools/skins/music.json
    id: 'arcanum', title: 'Arcanum', tagline: 'Rites of the Hidden Lodge',
    blurb: 'Occult lodge: candles, sigils, the Great Work.',
    painted: true,
    fonts: { url: 'https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=IM+Fell+English+SC&display=swap', logo: "'UnifrakturMaguntia', serif", head: "'IM Fell English SC', serif" },
    colors: {
      nova:   { name: 'Ignis',     hex: '#c8322a', light: '#ffb199', dark: '#4a0a0c', desc: 'the fire of the rite' },
      comet:  { name: 'Aqua',      hex: '#2f5fc4', light: '#b9cdff', dark: '#0b1a4a', desc: 'the water of the deep' },
      aurora: { name: 'Aer',       hex: '#2f9a6e', light: '#bdf0d6', dark: '#083a28', desc: 'the breath of the lodge' },
      lunar:  { name: 'Sal',       hex: '#e8dfc8', light: '#ffffff', dark: '#7a6c52', desc: 'the salt of the earth' },
      nebula: { name: 'Mercurius', hex: '#8a3fc4', light: '#e2c6ff', dark: '#2a0c45', desc: 'quicksilver, the hidden' },
      star:   { name: 'Aurum',     hex: '#e0a92e', light: '#fff0b8', dark: '#7a4a06', desc: 'the gold, wild' },
    },
    tiers: { 1: 'Altar', 2: 'Temple', 3: 'Great Work' },
    spirits: ['The Hierophant', 'The Magus', 'The Alchemist', 'The Oracle', 'The Grand Architect', 'The Keeper of Keys', 'The Veiled Lady', 'The Hermit', 'The Serpent of Wisdom', 'The Rose Cross'],
    cards: {
      nova: {
        1: ['Ritual Altar', 'Ember Censer', 'Black Candle', 'Brimstone Bowl', 'Salamander Lamp', 'Blood Seal', 'Smoking Brazier', 'Scarlet Grimoire'],
        2: ['Temple of Flame', 'Red Obelisk', 'Pillar of Boaz', 'Furnace of Art', 'Phoenix Shrine', 'Hall of Torches'],
        3: ['Eye of the Sun', 'The Red Work', 'Phoenix Ascendant', 'Crown of Fire'] },
      comet: {
        1: ['Scrying Bowl', 'Chalice of Tears', 'Moonwater Flask', 'Drowned Relic', 'Silver Ewer', 'Font of Vows', 'Mirror Pool', 'Sealed Vial'],
        2: ['Temple of Waters', 'Well of Initiation', 'Blue Obelisk', 'Sunken Sanctum', 'Fountain Court', 'Pillar of Jachin'],
        3: ['The Philosopher’s Sphere', 'Aetheric Globe', 'The Great Flood', 'Ocean of Mysteries'] },
      aurora: {
        1: ['Circle Stones', 'Incense of Aer', 'Feathered Quill', 'Herb Bundle', 'Wind Chime Relic', 'Mandrake Root', 'Green Lamp', 'Verdigris Key'],
        2: ['Sacred Tree', 'Grove of Whispers', 'Temple of Winds', 'Tree of Knowledge', 'Green Lodge', 'Ivy Colonnade'],
        3: ['Alchemical Sphere', 'Garden of the Adepts', 'The Emerald Tablet', 'World Tree Arcane'] },
      lunar: {
        1: ['Offering Stones', 'Salt Circle', 'Bone Dice', 'Skull of Memento', 'Pale Candles', 'Chalk Pentacle', 'Ossuary Lamp', 'Ivory Wand'],
        2: ['Moon Obelisk', 'White Lodge', 'Crypt of the Order', 'Marble Sanctum', 'Pillar of Salt', 'Hall of Mirrors'],
        3: ['The White Work', 'Pale Moon Rite', 'Elixir Moon', 'Crown of Salt'] },
      nebula: {
        1: ['Sanctum Candles', 'Quicksilver Dish', 'Violet Sigil', 'Veiled Mirror', 'Planchette', 'Hourglass of Hours', 'Tarot Spread', 'Amethyst Skull'],
        2: ['Star Obelisk', 'Veiled Temple', 'Eye of the Circle', 'Astral Chapel', 'Hall of Shadows', 'Chamber of Reflection'],
        3: ['The Hidden Star', 'Mercurial Wheel', 'Eclipse Rite', 'Throne of the Unseen'] },
    },
    sky: { motes: ['255,120,60', '255,170,80', '255,200,120', '255,90,40', '230,170,255', '255,220,140'], rise: 1, stars: .45, size: [2, 7] },
    music: 'phrygian',
  },

  tengriheim: {
    track: 'music.mp3', // ElevenLabs Music v2.5 via Higgsfield; prompts in tools/skins/music.json
    id: 'tengriheim', title: 'Tengriheim', tagline: 'Sagas of the Steppe and the North',
    blurb: 'Turkic steppe meets the Viking north: runestones, the World Tree, the Sky Father.',
    painted: true,
    fonts: { url: 'https://fonts.googleapis.com/css2?family=Metamorphous&family=Cormorant+SC:wght@600;700&display=swap', logo: "'Metamorphous', serif", head: "'Cormorant SC', serif" },
    colors: {
      nova:   { name: 'Ember',    hex: '#d8452b', light: '#ffc2a6', dark: '#5a1206', desc: 'hearth-fire of the yurt' },
      comet:  { name: 'Frost',    hex: '#3d8fe0', light: '#cfe6ff', dark: '#0c2c5c', desc: 'fjord ice and sky' },
      aurora: { name: 'Steppe',   hex: '#22b58a', light: '#c4f5e2', dark: '#06432f', desc: 'turquoise of the grassland' },
      lunar:  { name: 'Bone',     hex: '#ece4d2', light: '#ffffff', dark: '#7d735f', desc: 'carved bone and birch' },
      nebula: { name: 'Seiðr',    hex: '#9b5de5', light: '#e5d2ff', dark: '#2c1252', desc: 'the shaman’s magic' },
      star:   { name: 'Sun-Gold', hex: '#f2b631', light: '#fff1bf', dark: '#8a5300', desc: 'Tengri’s gold, wild' },
    },
    tiers: { 1: 'Runestone', 2: 'World Tree', 3: 'Sky Realm' },
    spirits: ['The Grey Wolf', 'The Two Ravens', 'The Golden Eagle', 'The Tulpar', 'The Cave Bear', 'The Golden Stag', 'The World Serpent', 'The Snow Leopard', 'Umay the Mother', 'The Kam'],
    cards: {
      nova: {
        1: ['Kurgan Balbal', 'Hearth Stone', 'Fire Rune', 'Ember Cairn', 'Smith’s Anvil', 'Sacrifice Stone', 'Burning Ship Stone', 'Torch Menhir'],
        2: ['Forge Ash Tree', 'Hall of Embers', 'Red Felt Grove', 'Muspel Oak', 'Firebird Larch', 'Beacon Birch'],
        3: ['Heart of Tengri', 'Hall of the Fire Mother', 'Sunfire Khaganate', 'Ragnarök Sky'] },
      comet: {
        1: ['Tamga Stone', 'Frost Rune', 'Fjord Marker', 'Ice Cairn', 'Whale Bone Arch', 'River Ford Stone', 'Drowned Anchor', 'Rime Menhir'],
        2: ['Frost Willow', 'Glacier Spruce', 'Aurora Grove', 'Well of Mímir', 'Blue Lake Birch', 'Rimeleaf Pine'],
        3: ['Hall of the Sky Father', 'Longship Fleet', 'Northern Fleet', 'Bifröst Crossing'] },
      aurora: {
        1: ['Rune Stone', 'Horse Post', 'Steppe Cairn', 'Feather Totem', 'Grassland Ovoo', 'Eagle Perch', 'Moss Menhir', 'Mare’s Stone'],
        2: ['Bayterek Rising', 'Worldtree Roots', 'Turquoise Grove', 'Sacred Larch', 'Ribbon Tree', 'Steppe Elm'],
        3: ['Yurt Circle', 'The Eternal Steppe', 'Asgard of the Plains', 'Golden Horde Meadow'] },
      lunar: {
        1: ['Ancestral Kurgan', 'Bone Oracle', 'Antler Shrine', 'Birch Idol', 'Snow Cairn', 'Moon Rune', 'Skull Pole', 'Ivory Stele'],
        2: ['Silver Birch', 'White Yew', 'Grove of Ancestors', 'Snowfield Pine', 'Moon Larch', 'Ash of Bones'],
        3: ['Halls of the Ancestors', 'Valhalla in Snow', 'Silver Moon Khanate', 'Crown of Winter'] },
      nebula: {
        1: ['Shaman’s Drum', 'Seiðr Staff', 'Spirit Stone', 'Violet Cairn', 'Dream Rune', 'Fly Agaric Ring', 'Raven Shrine', 'Völva’s Seat'],
        2: ['Yggdrasil Watch', 'Shaman Tree', 'Twilight Larch', 'Spirit Grove', 'Norn’s Well Tree', 'Dreaming Ash'],
        3: ['Realm of Erlik', 'Hall of the Norns', 'Aurora Throne', 'The Nine Worlds'] },
    },
    sky: { motes: ['230,240,255', '210,230,255', '255,255,255', '200,225,255', '180,255,220', '255,240,200'], rise: -1, stars: 1, size: [1.5, 5] },
    music: 'pentatonic',
  },

  hyperbloom: {
    track: 'music.mp3', // ElevenLabs Music v2.5 via Higgsfield; prompts in tools/skins/music.json
    id: 'hyperbloom', title: 'Hyperbloom', tagline: 'Gardens Beyond the Veil',
    blurb: 'Psychedelic hyperspace: neon mushrooms, eye-trees, and the entities who live there.',
    painted: true,
    fonts: { url: 'https://fonts.googleapis.com/css2?family=Shrikhand&family=Righteous&display=swap', logo: "'Shrikhand', serif", head: "'Righteous', sans-serif" },
    colors: {
      nova:   { name: 'Shroom',  hex: '#ff3d6e', light: '#ffc2d3', dark: '#6a0425', desc: 'the cap that opens doors' },
      comet:  { name: 'Eye',     hex: '#19c8ff', light: '#c2f2ff', dark: '#03406a', desc: 'the eye that sees itself' },
      aurora: { name: 'Vine',    hex: '#7dff3a', light: '#dcffc4', dark: '#1d5a04', desc: 'the vine of the soul' },
      lunar:  { name: 'Crystal', hex: '#f0f4ff', light: '#ffffff', dark: '#7d87b8', desc: 'clear light' },
      nebula: { name: 'Spiral',  hex: '#b14dff', light: '#ead0ff', dark: '#320a5c', desc: 'the turning tunnel' },
      star:   { name: 'Rainbow', hex: '#d6c2ff', light: '#f3ecff', dark: '#33224f', desc: 'every colour in one metal, wild' },
    },
    tiers: { 1: 'Come-Up', 2: 'Peak', 3: 'Breakthrough' },
    spirits: ['The Jester', 'The Machine Elves', 'The Mantis', 'The Ophanim', 'The Seraph', 'The Blue Lady', 'The Cosmic Serpent', 'The Gatekeeper', 'The Tentacled Ones', 'Mother Aya'],
    cards: {
      nova: {
        1: ['Sunspot Shroom', 'Ember Cap', 'Liberty Cap', 'Flare Toadstool', 'Glowing Gill', 'Fire Spore', 'Red Fly Agaric', 'Lava Puffball'],
        2: ['Shroom Cathedral', 'Mycelium Heart', 'Ember Eye Tree', 'Fractal Flame Oak', 'Phoenix Lotus', 'Solar Spore Tower'],
        3: ['Heart of the Sun', 'The Supernova Mind', 'Phoenix Mandala', 'Crimson Hyperspace'] },
      comet: {
        1: ['Dewdrop Eye', 'Blue Meanie', 'Ice Spiral Sprout', 'Wavecap', 'Tear of Glass', 'Azure Puffball', 'Ripple Bud', 'Ocean Spore'],
        2: ['Lucent Eye Orchard', 'Rainbow Cedar', 'Thousand-Eye Willow', 'Tidal Lotus', 'Liquid Light Tree', 'Cyan Cascade'],
        3: ['Sapphire Giant', 'The Ocean That Watches', 'Eye of Everything', 'Liquid Sky Planet'] },
      aurora: {
        1: ['Twinfern Bed', 'Vine Sprout', 'Acid Moss', 'Neon Fiddlehead', 'Chacruna Leaf', 'Glow Clover', 'Lime Spiral', 'Jungle Bud'],
        2: ['Ayahuasca Arch', 'Serpent Vine Tree', 'Emerald Fractal Grove', 'Jungle Mandala', 'Green Eye Canopy', 'Vine of Souls'],
        3: ['Emerald Planet', 'The Infinite Lotus Planet', 'Jungle of Mirrors', 'The Green Singularity'] },
      lunar: {
        1: ['Pale Psilocap', 'Crystal Sprout', 'Quartz Mushroom', 'Prism Pod', 'Clear Light Bud', 'Opal Spore', 'Diamond Dew', 'Ghost Cap'],
        2: ['Silver Birch of Eyes', 'Crystal Lattice Tree', 'Prism Grove', 'White Lotus Tower', 'Moon Fractal', 'Halo Tree'],
        3: ['Jungle Moon', 'The Diamond Mind', 'Clear Light Sphere', 'Crown of Prisms'] },
      nebula: {
        1: ['Wobble Cap','Spiral Sprout', 'Violet Wavecap', 'Ultraviolet Bud', 'Vortex Seed', 'Purple Haze Pod', 'Hypno Fern', 'Dream Spore'],
        2: ['Velvet Cedar', 'Spiral Eye Tree', 'Kaleido Grove', 'Vortex Lotus', 'Ultraviolet Willow', 'The Waiting Room'],
        3: ['The Chrysanthemum', 'Hyperspace Tunnel', 'The Dome', 'Infinite Fractal Mind'] },
    },
    sky: { motes: ['255,61,110', '25,200,255', '125,255,58', '240,244,255', '177,77,255', '255,210,58'], rise: 1, stars: .7, size: [8, 30], hue: true },
    music: 'drone',
  },
};

/* ---------- runtime: switch the names, colours, fonts and pictures ---------- */
const Theme = (() => {
  const ver = f => { const v = (window.SKINV || {})[f]; return v ? `?v=${v}` : ""; };
  const base = {
    cinfo: JSON.parse(JSON.stringify(CINFO)), tiers: { ...TIER_NAMES },
    cards: Object.fromEntries(Object.values(CARDS).map(c => [c.id, c.name])),
    spirits: Object.fromEntries(Object.values(SPIRITS).map(s => [s.id, s.name])),
  };
  const KEY = 'starbloom-theme';
  let cur = THEMES.starbloom;
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const lum = hex => { const [r, g, b] = rgb(hex); return (.2126 * r + .7152 * g + .0722 * b) / 255; };
  function css(T) {
    let s = '';
    if (T.colors) for (const c of TOKENS) {
      const { hex, light, dark } = CINFO[c], [r, g, b] = rgb(hex);
      s += `[data-c=${c}]{--c:${hex};--cl:${light};--cd:${dark};--cg:rgba(${r},${g},${b},.65);--ct:${lum(hex) > .55 ? '#1a1206' : '#fff'}}`;
    }
    let el = document.getElementById('theme-colors');
    if (!el) { el = document.createElement('style'); el.id = 'theme-colors'; document.head.appendChild(el); }
    el.textContent = s;
  }
  function fonts(T, only) {
    const root = document.documentElement.style;
    if (!only) root.setProperty('--fl', T.fonts ? T.fonts.logo : "'Cinzel Decorative', Cinzel, serif");
    if (!only) root.setProperty('--fh', T.fonts ? T.fonts.head : 'Cinzel, serif');
    if (T.fonts && !document.querySelector(`link[data-font="${T.id}"]`)) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = T.fonts.url; l.dataset.font = T.id; document.head.appendChild(l);
    }
  }
  /* keep = false: a room's theme, shown only while in that room (this device's own choice is not changed) */
  function set(id, keep = true) {
    const T = THEMES[id] || THEMES.starbloom; cur = T;
    for (const c of TOKENS) Object.assign(CINFO[c], base.cinfo[c], (T.colors && T.colors[c]) || {});
    for (const t of [1, 2, 3]) TIER_NAMES[t] = (T.tiers && T.tiers[t]) || base.tiers[t];
    for (const k in CARDS) { const [c, t, i] = k.split('-'); CARDS[k].name = (T.cards && T.cards[c][t][i]) || base.cards[k]; }
    for (const k in SPIRITS) SPIRITS[k].name = (T.spirits && T.spirits[+k.slice(1)]) || base.spirits[k];
    document.documentElement.dataset.theme = T.id;
    css(T); fonts(T);
    document.title = T.title;
    if (keep) { mine = T.id; try { localStorage.setItem(KEY, JSON.stringify(T.id)); } catch { } }
  }
  let mine = 'starbloom'; try { mine = JSON.parse(localStorage.getItem(KEY)) || 'starbloom'; } catch { }
  const forced = new URLSearchParams(location.search).get('theme');
  set(THEMES[forced] ? forced : mine);
  if (forced !== null) { // applied and remembered: drop it from the address, so a reload keeps a later choice
    const q = new URLSearchParams(location.search); q.delete('theme');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  }
  return {
    set, list: () => Object.values(THEMES),
    /* follow a room's theme; true if the look changed */
    follow: id => { if (!THEMES[id] || id === cur.id) return false; set(id, false); return true; },
    /* back to this device's own theme after leaving a room; true if the look changed */
    restore: () => { if (mine === cur.id) return false; set(mine, false); return true; },
    loadFonts: () => Object.values(THEMES).forEach(T => T.fonts && fonts.call(null, T, true)),
    get id() { return cur.id; }, get t() { return cur; },
    painted: () => !!cur.painted,
    /* the upload adds skins/v.js: a fingerprint per picture, so a repainted one is fetched again (the host caches pictures for days) */
    pic: key => `skins/${cur.id}/${key}.webp${ver(`${cur.id}/${key}.webp`)}`,
    /* the painted title logo, or the name in the theme font */
    logo: () => cur.painted ? `<img class="logo-img" src="skins/${cur.id}/logo.webp${ver(`${cur.id}/logo.webp`)}" alt="${cur.title}">` : cur.title,
    music: () => cur.track ? `skins/${cur.id}/${cur.track}${ver(`${cur.id}/${cur.track}`)}` : '',
  };
})();
