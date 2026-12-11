// Builds tools/skins/<theme>.json: one entry per picture a painted theme needs,
// with the exact prompt it is painted from. Run: node tools/skins/build_manifest.js
// The pictures were made with Higgsfield (GPT Image 2.6, medium, 1k) from these prompts.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const ctx = {}; vm.createContext(ctx);
const data = fs.readFileSync(path.join(root, 'js/themes.js'), 'utf8').split('/* ---------- runtime')[0]; // the theme data, not the browser code
vm.runInContext(data + '\nthis.THEMES = THEMES;', ctx);
const THEMES = ctx.THEMES;
const COLORS = ['nova', 'comet', 'aurora', 'lunar', 'nebula'];
const NO_TEXT = 'Full-bleed portrait illustration for a trading card, NO border, NO frame, NO text, NO numbers, NO letters, NO watermark.';
const CALM = 'Keep the top 20% and the bottom-left corner calm and darker (game numbers sit there). Centered subject.';

const STYLE = {
  arcanum: {
    art: 'Style: dark occult engraving-meets-oil-painting, black lacquer background, tarnished gold leaf linework, candle glow, rich chiaroscuro, Victorian esoteric illustration.',
    tier: {
      1: 'Scene: a small ritual object on an altar or stone ledge in a dark lodge room (candles, relics, chalk sigils, incense).',
      2: 'Scene: a sacred structure: an obelisk, temple pillar, shrine, or sacred tree, with an all-seeing eye or sigil motif.',
      3: 'Scene: a grand alchemical cosmic vision: gilded spheres, eye-in-triangle sun rays, sacred geometry across the sky, the Great Work.' },
    hue: { nova: 'oxblood red and ember orange', comet: 'deep sapphire blue', aurora: 'verdigris green', lunar: 'bone white, ivory and pale silver', nebula: 'royal violet and amethyst' },
  },
  tengriheim: {
    art: 'Style: painterly saga illustration, Turkic steppe meets Viking north, crisp detail, night or dusk sky with aurora, snow, warm firelight accents.',
    tier: {
      1: 'Scene: a carved standing stone, runestone, balbal statue, cairn or small shrine on the snowy steppe or a northern shore.',
      2: 'Scene: a great sacred tree or grove (Bayterek / Yggdrasil kin) under a huge aurora, with ribbons, runes or ancestor stones.',
      3: 'Scene: an epic sky realm: the sun disc of Tengri, yurt encampments, longships, golden halls, aurora filling the sky.' },
    hue: { nova: 'ember red-orange', comet: 'icy blue and frost white', aurora: 'turquoise and steppe green', lunar: 'bone white, birch and moonlight silver', nebula: 'violet and amethyst shaman-light' },
  },
  hyperbloom: {
    art: 'Style: visionary psychedelic art, blacklight day-glo neon on deep black, fine sacred-geometry linework, fractal detail, glowing.',
    tier: {
      1: 'Scene: glowing mushrooms, fractal sprouts or small psychedelic plants on a little floating island.',
      2: 'Scene: a fractal tree or towering plant with many eyes, lotus blossoms and sacred geometry, hyperspace behind.',
      3: 'Scene: a kaleidoscopic mandala planet or cosmic vision, a vast third eye, DMT hyperspace tunnel and chrysanthemum patterns.' },
    hue: { nova: 'hot red and magenta', comet: 'electric cyan', aurora: 'acid green', lunar: 'pearl white and prismatic crystal', nebula: 'ultraviolet purple' },
  },
};

const SPIRITS = {
  arcanum: [
    'a robed hierophant with a triple crown and raised hand of blessing, between two pillars',
    'a magus at a table holding a wand to the sky, the four elemental tools before him',
    'a hooded alchemist pouring glowing liquid between flasks before a furnace',
    'a veiled oracle with a glowing crystal ball, smoke curling around her',
    'the grand architect: a cloaked figure holding a golden compass over a starry blueprint of the cosmos',
    'a keeper of keys: an old guardian holding a great ring of golden keys before a sealed door',
    'a veiled lady seated between curtains, a scroll in her lap, a crescent moon at her feet',
    'a hermit holding a lantern with a six-pointed star inside, on a dark mountain path',
    'a great serpent coiled around a tree, ouroboros, wise golden eyes',
    'a glowing rose blooming at the center of a golden cross, petals of light' ],
  tengriheim: [
    'a great grey she-wolf (Asena) howling on a rock under the aurora',
    'two black ravens perched on a carved post, one whispering, runes glowing',
    'a golden eagle with spread wings on a hunter’s leather glove, steppe below',
    'the Tulpar: a winged white horse galloping across the aurora sky',
    'a huge cave bear rising on its hind legs before a fire, breath steaming',
    'a golden stag with antlers curling into spiral ornament (Scythian animal style)',
    'the world serpent coiling around the world in the dark sea, aurora above',
    'a snow leopard on a mountain ledge, thick tail curled, pale eyes',
    'Umay the mother goddess, robed in white and gold, sheltering a cradle and a birch tree',
    'a Turkic shaman (kam) with a feathered headdress and a painted drum, sparks rising' ],
  hyperbloom: [
    'THE JESTER: the grinning cosmic jester entity of DMT hyperspace, harlequin diamonds and bells, shifting geometric body, beckoning welcome gesture',
    'THE MACHINE ELVES: a crowd of small self-transforming jeweled machine elves, made of shifting geometric gems, offering glowing objects, chattering joyfully',
    'THE MANTIS: a tall insectoid mantis being in a surgical lab of light, calm huge eyes, delicate instruments, operating on a glowing aura',
    'THE OPHANIM: a biblically accurate angel: interlocking golden wheels within wheels, covered in countless open eyes, blazing with fire',
    'THE SERAPH: a biblically accurate seraph with six wings covering its face and feet, eyes on every feather, surrounded by fire, "be not afraid"',
    'THE BLUE LADY: a serene blue-skinned feminine entity, made of light and geometry, arms open in welcome',
    'THE COSMIC SERPENT: a vast luminous serpent spiralling through hyperspace, scales of sacred geometry, double-helix body',
    'THE GATEKEEPER: a monumental geometric entity guarding a glowing doorway, many arms holding keys of light',
    'THE TENTACLED ONES: benevolent many-tentacled octopus-like beings of light, tentacles curling into fractal spirals',
    'MOTHER AYA: grandmother ayahuasca, a wise woman made of jungle vines and serpents, glowing green, cradling the cosmos' ],
};
const SPIRIT_STYLE = { arcanum: 'Style: occult engraving-meets-oil-painting, black lacquer and gold leaf, candle glow, Victorian esoteric illustration.', tengriheim: 'Style: painterly saga illustration, Turkic steppe and Viking north, aurora night, crisp detail.', hyperbloom: 'Style: visionary psychedelic DMT art, neon blacklight colours on deep black, sacred geometry, hyper-detailed.' };

const DECK = {
  arcanum: t => `Ornate tarot card back, symmetric, black lacquer with gold filigree and a central ${['', 'single candle flame sigil', 'all-seeing eye in a triangle', 'radiant alchemical sun wheel'][t]}, deep ${['', 'oxblood', 'indigo', 'violet'][t]} tones.`,
  tengriheim: t => `Ornate card back, symmetric, carved ${['', 'birch wood', 'iron and bronze', 'gold'][t]} with interlaced Norse knotwork merged with Kazakh ram-horn ornament, a central ${['', 'runestone', 'world tree', 'sun disc'][t]} emblem, ${['', 'icy blue', 'amber', 'deep red'][t]} tones.`,
  hyperbloom: t => `Psychedelic card back, perfectly symmetric mandala, neon on black, central ${['', 'mushroom', 'all-seeing eye lotus', 'cosmic chrysanthemum'][t]}, ${['', 'cyan and blue', 'acid green and gold', 'magenta and violet'][t]} tones, holographic shimmer.`,
};
const TOKEN = {
  arcanum: { nova: 'an oxblood-red wax seal stamped with the gold alchemical fire symbol (upward triangle)', comet: 'a deep blue wax seal stamped with the gold alchemical water symbol (downward triangle)', aurora: 'a verdigris green wax seal stamped with the gold alchemical air symbol (upward triangle with a bar)', lunar: 'an ivory bone-white wax seal stamped with the gold alchemical salt symbol (circle with a horizontal bar)', nebula: 'a violet wax seal stamped with the gold alchemical mercury symbol', star: 'a solid gold coin seal stamped with the alchemical sun symbol (circle with a dot), radiant' },
  tengriheim: { nova: 'a round red felt and bronze disc with a carved fire rune', comet: 'a round lapis-blue stone disc carved with a wave tamga', aurora: 'a round turquoise stone disc carved with a ram-horn tamga', lunar: 'a round white bone disc carved with a rune', nebula: 'a round amethyst disc carved with a knot rune, faint glow', star: 'a round gold sun disc with radiating rays, Tengri sun' },
  hyperbloom: { nova: 'a round iridescent token with a glowing red-magenta mushroom mandala', comet: 'a round iridescent token with a glowing cyan eye mandala', aurora: 'a round iridescent token with a glowing acid-green vine spiral mandala', lunar: 'a round iridescent token with a clear prismatic crystal mandala', nebula: 'a round iridescent token with a glowing ultraviolet hypnotic spiral', star: 'a round rainbow sun token, radiant, every colour' },
};
const BG = {
  arcanum: 'Wide dark atmospheric background for a game UI: a dim velvet-draped occult lodge room, faint golden sacred geometry on the walls, a few candles far away, very dark overall, low contrast, no text, nothing in the center.',
  tengriheim: 'Wide dark atmospheric background for a game UI: a night steppe under a vast soft aurora, snow on the ground, distant yurts and a silhouetted world tree at the edges, very dark and low contrast in the middle, no text.',
  hyperbloom: 'Wide dark atmospheric background for a game UI: a soft swirling psychedelic fractal tunnel in deep purples with faint neon colour waves, dark and low contrast in the middle, no text.',
};

// single pictures repainted with their own prompt (reason in the note)
const OVERRIDES = {
  'hyperbloom/card-comet-1-1': { note: 'repainted 2026-12-11: first take looked like the Yellow Submarine Blue Meanie',
    prompt: `${NO_TEXT.replace('NO watermark.', 'NO watermark, NO characters or creatures.')} ${STYLE.hyperbloom.art} Scene: a cluster of glowing blue-capped psilocybin mushrooms with bruised indigo stems on a little floating island, fractal tendrils and cyan spores drifting. Dominant accent colour: electric cyan. Keep the top 20% and the bottom-left corner calm and darker. Centered subject.` },
};

for (const id of ['arcanum', 'tengriheim', 'hyperbloom']) {
  const T = THEMES[id], S = STYLE[id], items = [];
  for (const c of COLORS) for (const t of [1, 2, 3]) T.cards[c][t].forEach((name, k) => items.push({
    key: `card-${c}-${t}-${k}`, aspect_ratio: '2:3',
    prompt: `${NO_TEXT} ${S.art} ${S.tier[t]} Subject: "${name}". Dominant accent colour: ${S.hue[c]}. ${CALM}` }));
  T.spirits.forEach((name, i) => items.push({ key: `spirit-s${i}`, aspect_ratio: '1:1',
    prompt: `Square portrait for a game patron card, NO text, NO border, NO letters. ${SPIRIT_STYLE[id]} Subject: ${SPIRITS[id][i]}. Dominant colour: ${S.hue[COLORS[i % 5]]}. Keep the top-left and top-right corners calm (numbers sit there).` }));
  for (const t of [1, 2, 3]) items.push({ key: `deck-${t}`, aspect_ratio: '2:3', prompt: `${DECK[id](t)} NO text, NO numbers, NO letters, full-bleed, game-ready.` });
  for (const c of [...COLORS, 'star']) items.push({ key: `token-${c}`, aspect_ratio: '1:1', background: 'transparent',
    prompt: `Single round game token on a transparent background: ${TOKEN[id][c]}. Top-down view, soft lighting, centered, fills 92% of the frame, nothing else, no text.` });
  items.push({ key: 'bg', aspect_ratio: '16:9', resolution: '2k', prompt: BG[id] });
  for (const it of items) Object.assign(it, OVERRIDES[id + '/' + it.key] || {});
  fs.writeFileSync(path.join(__dirname, id + '.json'), JSON.stringify({ theme: id, model: 'gpt_image_2_6', items }, null, 1));
  console.log(id, items.length);
}
