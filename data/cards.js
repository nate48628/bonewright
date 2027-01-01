// All 114 cards: 100 parts and abilities, 12 companions, and 2 Mythic passives. After
// changing numbers, run  node tools/balance.mjs  to see whether any card has become too
// strong or too weak.
//
// Pictures live in art/<id>.webp, with a small copy in art/small/<id>.webp for
// grids. The rarer a card, the more its background is its own: Commons share three scenes
// and Uncommons six, Rares name one that two of them share, and every other card has one
// to itself. OWN gives a Common or Uncommon its own, too.
const OWN = true, SHARED = { common: 3, uncommon: 6 };
let count = {};
function make(rarity, kind, id, name, rest, scene) {
  count[rarity] = (count[rarity] ?? 0) + 1;
  const isOwn = scene === OWN || !(rarity === 'rare' || rarity in SHARED);
  const background = isOwn ? `${id}-bg` : `scene-${rarity}-${scene ?? (count[rarity] % SHARED[rarity]) + 1}`;
  return { id, name, rarity, kind, ...rest, art: { background, subject: id } };
}
// id, name, slot, health, attack, defense, speed
const part = (rarity) => (id, name, slot, health, attack, defense, speed, scene) =>
  make(rarity, 'part', id, name, { slot, stats: { health, attack, defense, speed } }, scene);
// id, name, slots it fits, power, cooldown in turns, [effect, amount, turns]. The amount of poison,
// burn, bleed and heal is a percentage of the hit, see effects.js.
const ability = (rarity) => (id, name, slots, power, cooldown, effect = null, scene) =>
  make(rarity, 'ability', id, name, { slots: slots.split(' '), power, cooldown, effect }, scene);

// id, name, power, every how many rounds it strikes, [effect, amount, turns], health. A companion
// strikes by itself after its owner's turn, and its health is added to its owner's.
// Companions are Rare or better. How they look and move is in companions.js.
const companion = (rarity) => (id, name, power, every, effect, health, scene) =>
  make(rarity, 'companion', id, name, { power, every, effect, stats: { health } }, scene);

// id, name, [passive, amount], see PASSIVES in effects.js
const passive = (id, name, what) => make('mythic', 'passive', id, name, { passive: what });

const cp = part('common'), up = part('uncommon'), rp = part('rare'), ep = part('epic'), lp = part('legendary');
const ca = ability('common'), ua = ability('uncommon'), ra = ability('rare'), ea = ability('epic'), la = ability('legendary');
const rf = companion('rare'), ef = companion('epic'), lf = companion('legendary');

export const CARDS = [
  // ----- Common: 16 body parts, 4 per slot -----
  cp('ashen-hood', 'Ashen Hood', 'head', 14, 2, 3, 2, OWN),
  cp('dented-pot-helm', 'Dented Pot Helm', 'head', 16, 1, 5, 0),
  cp('burlap-visage', 'Burlap Visage', 'head', 12, 4, 2, 2),
  cp('cracked-jawbone', 'Cracked Jawbone', 'head', 11, 5, 1, 2),
  cp('gravediggers-coat', 'Gravedigger’s Coat', 'torso', 22, 1, 4, 1),
  cp('moth-eaten-vest', 'Moth-Eaten Vest', 'torso', 18, 2, 2, 4),
  cp('barrel-cuirass', 'Barrel Cuirass', 'torso', 23, 0, 6, 0),
  cp('rope-bound-ribs', 'Rope-Bound Ribs', 'torso', 19, 4, 2, 1),
  cp('splinted-arms', 'Splinted Arms', 'arms', 11, 4, 3, 1),
  cp('ragged-mitts', 'Ragged Mitts', 'arms', 9, 4, 2, 3),
  cp('crooked-hooks', 'Crooked Hooks', 'arms', 8, 8, 1, 1),
  cp('mudclay-fists', 'Mudclay Fists', 'arms', 11, 4, 4, 0),
  cp('worn-boots', 'Worn Boots', 'legs', 10, 1, 3, 6),
  cp('peg-stilts', 'Peg Stilts', 'legs', 7, 2, 1, 8),
  cp('muddy-trousers', 'Muddy Trousers', 'legs', 13, 1, 3, 4),
  cp('bandaged-shins', 'Bandaged Shins', 'legs', 11, 2, 3, 4),
  // ----- Common: 16 abilities -----
  ca('rusted-cleave', 'Rusted Cleave', 'arms torso', 15, 1, null, OWN),
  ca('stone-toss', 'Stone Toss', 'arms', 13, 0),
  ca('bone-club', 'Bone Club', 'arms torso', 16, 1),
  ca('hungry-rat', 'Hungry Rat', 'legs torso', 10, 1, ['bleed', 75, 2]),
  ca('grave-dirt', 'Grave Dirt', 'arms legs', 13, 1, ['slow', 6, 2]),
  ca('cold-stare', 'Cold Stare', 'head', 13, 2, ['weaken', 15, 2]),
  ca('crow-peck', 'Crow Peck', 'head', 14, 1),
  ca('candle-burn', 'Candle Burn', 'head arms', 9, 1, ['burn', 90, 2]),
  ca('nail-jab', 'Nail Jab', 'arms legs', 14, 1),
  ca('old-curse', 'Old Curse', 'head torso', 12, 2, ['sunder', 20, 2]),
  ca('chain-lash', 'Chain Lash', 'arms torso', 15, 1),
  ca('moth-swarm', 'Moth Swarm', 'torso head', 13, 1, ['slow', 5, 2]),
  ca('tin-bell', 'Tin Bell', 'head legs', 12, 2, ['guard', 22, 2]),
  ca('spade-swing', 'Spade Swing', 'arms legs', 18, 2),
  ca('worm-bite', 'Worm Bite', 'torso legs', 9, 1, ['poison', 90, 2]),
  ca('bitter-broth', 'Bitter Broth', 'torso head', 10, 2, ['heal', 60]),

  // ----- Uncommon: 14 body parts -----
  up('plague-beak', 'Plague Beak', 'head', 17, 5, 4, 4),
  up('lantern-skull', 'Lantern Skull', 'head', 15, 8, 3, 3),
  up('briar-crown', 'Briar Crown', 'head', 18, 6, 5, 1),
  up('owl-mask', 'Owl Mask', 'head', 16, 5, 3, 8),
  up('bell-chest', 'Bell Chest', 'torso', 31, 2, 7, 1),
  up('thornmail', 'Thornmail', 'torso', 27, 7, 6, 1),
  up('coffin-plate', 'Coffin Plate', 'torso', 34, 0, 9, 0),
  up('beetle-shell', 'Beetle Shell', 'torso', 27, 3, 7, 3),
  up('bronze-grasp', 'Bronze Grasp', 'arms', 12, 7, 4, 2, OWN),
  up('bat-wing-sleeves', 'Bat-Wing Sleeves', 'arms', 11, 5, 2, 8),
  up('vine-fists', 'Vine Fists', 'arms', 16, 6, 4, 1),
  up('goat-hooves', 'Goat Hooves', 'legs', 14, 5, 3, 10),
  up('spider-stilts', 'Spider Stilts', 'legs', 12, 3, 3, 12),
  up('clockwork-shins', 'Clockwork Shins', 'legs', 17, 2, 6, 6),
  // ----- Uncommon: 14 abilities -----
  ua('bog-venom', 'Bog Venom', 'head arms', 10, 2, ['poison', 120, 2], OWN),
  ua('serpent-kiss', 'Serpent Kiss', 'arms head', 12, 1, ['poison', 80, 2]),
  ua('hex-pins', 'Hex Pins', 'arms torso', 15, 1, ['weaken', 18, 2]),
  ua('lantern-flare', 'Lantern Flare', 'arms head', 11, 2, ['burn', 100, 2]),
  ua('howling-bell', 'Howling Bell', 'torso head', 17, 2, ['slow', 9, 2]),
  ua('web-snare', 'Web Snare', 'legs arms', 17, 1, ['slow', 8, 2]),
  ua('ravens-quill', 'Raven’s Quill', 'head arms', 19, 1),
  ua('toad-chorus', 'Toad Chorus', 'torso legs', 14, 2, ['weaken', 22, 2]),
  ua('thorn-volley', 'Thorn Volley', 'torso legs', 12, 1, ['bleed', 75, 2]),
  ua('mirror-shard', 'Mirror Shard', 'head torso', 13, 2, ['guard', 28, 2]),
  ua('hooked-harpoon', 'Hooked Harpoon', 'arms', 21, 2),
  ua('leech-kiss', 'Leech Kiss', 'torso legs', 13, 1, ['heal', 50]),
  ua('black-ink', 'Black Ink', 'head torso', 14, 2, ['sunder', 24, 2]),
  ua('iron-maw', 'Iron Maw', 'legs', 11, 2, ['bleed', 100, 2]),

  // ----- Rare: 10 body parts -----
  rp('drowned-helm', 'Drowned Helm', 'head', 30, 6, 12, 2, 'sunken'),
  rp('stag-skull', 'Stag Skull', 'head', 22, 12, 5, 6, 'forest'),
  rp('frozen-reliquary', 'Frozen Reliquary', 'torso', 45, 4, 14, 2, 'ice'),
  rp('clockheart-cage', 'Clockheart Cage', 'torso', 36, 9, 8, 6, 'clock'),
  rp('moonsilver-claws', 'Moonsilver Claws', 'arms', 16, 15, 4, 6, 'moon'),
  rp('tide-tentacles', 'Tide Tentacles', 'arms', 26, 11, 8, 3, 'tide'),
  rp('glass-knuckles', 'Glass Knuckles', 'arms', 17, 18, 3, 4, 'glass'),
  rp('stormglass-greaves', 'Stormglass Greaves', 'legs', 21, 6, 7, 11, 'storm'),
  rp('wolfstride-legs', 'Wolfstride Legs', 'legs', 17, 9, 4, 13, 'forest'),
  rp('comet-spurs', 'Comet Spurs', 'legs', 16, 7, 3, 17, 'comet'),
  // ----- Rare: 10 abilities -----
  ra('winters-needle', 'Winter’s Needle', 'arms legs', 26, 2, ['slow', 8, 2], 'snow'),
  ra('reapers-crescent', 'Reaper’s Crescent', 'arms', 29, 2, null, 'comet'),
  ra('tempest-jar', 'Tempest Jar', 'arms torso', 21, 2, ['weaken', 24, 2], 'storm'),
  ra('drowned-anchor', 'Drowned Anchor', 'arms legs', 27, 3, ['slow', 9, 2], 'sunken'),
  ra('moonlit-maw', 'Moonlit Maw', 'head legs', 27, 1, null, 'moon'),
  ra('frost-key', 'Frost Key', 'torso head', 21, 2, ['sunder', 24, 2], 'ice'),
  ra('weeping-eye', 'Weeping Eye', 'head torso', 17, 2, ['heal', 70], 'glass'),
  ra('sapphire-wyrm', 'Sapphire Wyrm', 'torso arms', 16, 2, ['poison', 120, 3], 'tide'),
  ra('midnight-hourglass', 'Midnight Hourglass', 'torso legs', 18, 2, ['guard', 34, 2], 'clock'),
  ra('ghost-lantern', 'Ghost Lantern', 'head arms', 16, 1, ['burn', 100, 2], 'snow'),
  // ----- Rare: 6 companions -----
  rf('coffin-cat', 'Coffin Cat', 11, 2, ['bleed', 70, 2], 12, 'crypt'),
  rf('grave-toad', 'Grave Toad', 17, 3, ['poison', 110, 2], 12, 'pond'),
  rf('cinder-bat', 'Cinder Bat', 11, 2, ['burn', 80, 2], 12, 'rafters'),
  rf('tomb-tortoise', 'Tomb Tortoise', 10, 2, ['guard', 16, 2], 12, 'crypt'),
  rf('skull-snail', 'Skull Snail', 13, 2, ['slow', 8, 2], 12, 'pond'),
  rf('grim-goose', 'Grim Goose', 19, 3, ['weaken', 22, 2], 12, 'rafters'),

  // ----- Epic: 6 body parts -----
  ep('thousand-eye-cowl', 'Thousand-Eye Cowl', 'head', 35, 16, 11, 12),
  ep('jester-of-ruin', 'Jester of Ruin', 'head', 29, 21, 7, 14),
  ep('candle-choir', 'Candle Choir', 'torso', 52, 11, 15, 4),
  ep('nightmare-cradle', 'Nightmare Cradle', 'torso', 52, 16, 12, 2),
  ep('puppeteers-hands', 'Puppeteer’s Hands', 'arms', 26, 24, 7, 9),
  ep('widows-legs', 'Widow’s Legs', 'legs', 24, 11, 8, 20),
  // ----- Epic: 6 abilities -----
  ea('raven-eclipse', 'Raven Eclipse', 'head torso', 26, 3, ['heal', 70]),
  ea('soul-harvest', 'Soul Harvest', 'arms', 29, 3, ['heal', 50]),
  ea('widows-web', 'Widow’s Web', 'legs torso', 33, 2, ['slow', 15, 2]),
  ea('cathedral-bell', 'Cathedral Bell', 'torso head', 31, 3, ['weaken', 34, 2]),
  ea('abyssal-eye', 'Abyssal Eye', 'head', 30, 3, ['sunder', 30, 2]),
  ea('crimson-grimoire', 'Crimson Grimoire', 'head arms', 23, 2, ['burn', 110, 2]),
  // ----- Epic: 4 companions -----
  ef('bone-hound', 'Bone Hound', 13, 2, ['heal', 70], 18),
  ef('hungry-chest', 'Hungry Chest', 36, 3, null, 18),
  ef('mourning-moth', 'Mourning Moth', 14, 2, ['sunder', 20, 2], 18),
  ef('forgotten-doll', 'Forgotten Doll', 21, 3, ['bleed', 110, 2], 18),

  // ----- Legendary: 4 body parts, 1 per slot -----
  lp('hollow-king', 'The Hollow King', 'head', 44, 20, 16, 9),
  lp('burning-reliquary', 'The Burning Reliquary', 'torso', 74, 18, 22, 5),
  lp('hands-of-the-maker', 'Hands of the Maker', 'arms', 36, 32, 14, 11),
  lp('worldstrider', 'Worldstrider', 'legs', 38, 16, 14, 26),
  // ----- Legendary: 4 abilities -----
  la('last-sunfall', 'Last Sunfall', 'arms torso', 36, 4, ['burn', 130, 3]),
  la('final-toll', 'The Final Toll', 'torso head', 41, 3, ['weaken', 45, 3]),
  la('moon-devourer', 'Moon Devourer', 'head legs', 35, 3, ['heal', 90]),
  la('the-blank-page', 'The Blank Page', 'head arms', 40, 3, ['sunder', 36, 3]),
  // ----- Legendary: 2 companions -----
  lf('crypt-dragon', 'Crypt Dragon', 34, 3, ['burn', 130, 2], 28),
  lf('little-cerberus', 'Little Cerberus', 13, 1, null, 28),

  // ----- Mythic: 2 permanent passives, one for healing and one for damage -----
  passive('undying-heart', 'The Undying Heart', ['mend', 5]),
  passive('endless-wrath', 'The Endless Wrath', ['might', 25]),
];
count = null;

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
