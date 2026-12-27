// All 100 cards. Numbers are first drafts until the balance pass in Milestone 5.
//
// Pictures live in art/<id>.webp, with a small copy in art/small/<id>.webp for
// grids. Backgrounds are shared scenes unless a card names its own.
let count = {};
function make(rarity, kind, id, name, rest, ownScene) {
  count[rarity] = (count[rarity] ?? 0) + 1;
  const scene = ownScene ? `${id}-bg` : `scene-${rarity}-${(count[rarity] % 3) + 1}`;
  return { id, name, rarity, kind, ...rest, art: { background: scene, subject: id } };
}
// id, name, slot, health, attack, defense, speed
const part = (rarity) => (id, name, slot, health, attack, defense, speed, own) =>
  make(rarity, 'part', id, name, { slot, stats: { health, attack, defense, speed } }, own);
// id, name, slots it fits, power, cooldown in turns, [effect, amount, turns]
const ability = (rarity) => (id, name, slots, power, cooldown, effect = null, own) =>
  make(rarity, 'ability', id, name, { slots: slots.split(' '), power, cooldown, effect }, own);

const cp = part('common'), up = part('uncommon'), rp = part('rare'), ep = part('epic'), lp = part('legendary');
const ca = ability('common'), ua = ability('uncommon'), ra = ability('rare'), ea = ability('epic'), la = ability('legendary');

export const CARDS = [
  // ----- Common: 16 body parts, 4 per slot -----
  cp('ashen-hood', 'Ashen Hood', 'head', 14, 2, 3, 2, true),
  cp('dented-pot-helm', 'Dented Pot Helm', 'head', 16, 1, 5, 0),
  cp('burlap-visage', 'Burlap Visage', 'head', 12, 4, 2, 2),
  cp('cracked-jawbone', 'Cracked Jawbone', 'head', 11, 5, 1, 2),
  cp('gravediggers-coat', 'Gravedigger’s Coat', 'torso', 22, 1, 4, 1),
  cp('moth-eaten-vest', 'Moth-Eaten Vest', 'torso', 18, 2, 2, 4),
  cp('barrel-cuirass', 'Barrel Cuirass', 'torso', 24, 0, 6, 0),
  cp('rope-bound-ribs', 'Rope-Bound Ribs', 'torso', 19, 4, 2, 1),
  cp('splinted-arms', 'Splinted Arms', 'arms', 10, 4, 3, 1),
  cp('ragged-mitts', 'Ragged Mitts', 'arms', 9, 4, 2, 3),
  cp('crooked-hooks', 'Crooked Hooks', 'arms', 7, 7, 1, 1),
  cp('mudclay-fists', 'Mudclay Fists', 'arms', 12, 4, 4, 0),
  cp('worn-boots', 'Worn Boots', 'legs', 9, 1, 2, 6),
  cp('peg-stilts', 'Peg Stilts', 'legs', 7, 2, 1, 8),
  cp('muddy-trousers', 'Muddy Trousers', 'legs', 13, 1, 3, 4),
  cp('bandaged-shins', 'Bandaged Shins', 'legs', 11, 2, 3, 4),
  // ----- Common: 16 abilities -----
  ca('rusted-cleave', 'Rusted Cleave', 'arms torso', 16, 1, null, true),
  ca('stone-toss', 'Stone Toss', 'arms', 12, 0),
  ca('bone-club', 'Bone Club', 'arms torso', 18, 2),
  ca('hungry-rat', 'Hungry Rat', 'legs torso', 11, 1, ['bleed', 4, 2]),
  ca('grave-dirt', 'Grave Dirt', 'arms legs', 10, 1, ['slow', 2, 2]),
  ca('cold-stare', 'Cold Stare', 'head', 9, 2, ['weaken', 4, 2]),
  ca('crow-peck', 'Crow Peck', 'head', 14, 1),
  ca('candle-burn', 'Candle Burn', 'head arms', 10, 1, ['burn', 5, 2]),
  ca('nail-jab', 'Nail Jab', 'arms legs', 13, 1),
  ca('old-curse', 'Old Curse', 'head torso', 9, 2, ['sunder', 5, 2]),
  ca('chain-lash', 'Chain Lash', 'arms torso', 15, 1),
  ca('moth-swarm', 'Moth Swarm', 'torso head', 12, 1, ['slow', 1, 2]),
  ca('tin-bell', 'Tin Bell', 'head legs', 8, 2, ['guard', 6, 2]),
  ca('spade-swing', 'Spade Swing', 'arms legs', 17, 2),
  ca('worm-bite', 'Worm Bite', 'torso legs', 10, 1, ['poison', 5, 2]),
  ca('bitter-broth', 'Bitter Broth', 'torso head', 10, 2, ['heal', 50]),

  // ----- Uncommon: 14 body parts -----
  up('plague-beak', 'Plague Beak', 'head', 17, 5, 4, 4),
  up('lantern-skull', 'Lantern Skull', 'head', 15, 8, 3, 3),
  up('briar-crown', 'Briar Crown', 'head', 18, 6, 5, 1),
  up('owl-mask', 'Owl Mask', 'head', 14, 4, 3, 8),
  up('bell-chest', 'Bell Chest', 'torso', 30, 2, 7, 1),
  up('thornmail', 'Thornmail', 'torso', 25, 6, 6, 1),
  up('coffin-plate', 'Coffin Plate', 'torso', 34, 0, 9, 0),
  up('beetle-shell', 'Beetle Shell', 'torso', 27, 3, 7, 3),
  up('bronze-grasp', 'Bronze Grasp', 'arms', 12, 7, 4, 2, true),
  up('bat-wing-sleeves', 'Bat-Wing Sleeves', 'arms', 11, 5, 2, 8),
  up('vine-fists', 'Vine Fists', 'arms', 17, 6, 5, 1),
  up('goat-hooves', 'Goat Hooves', 'legs', 13, 4, 3, 9),
  up('spider-stilts', 'Spider Stilts', 'legs', 11, 3, 2, 12),
  up('clockwork-shins', 'Clockwork Shins', 'legs', 17, 2, 6, 6),
  // ----- Uncommon: 14 abilities -----
  ua('bog-venom', 'Bog Venom', 'head arms', 14, 2, ['poison', 10, 2], true),
  ua('serpent-kiss', 'Serpent Kiss', 'arms head', 15, 1, ['poison', 5, 2]),
  ua('hex-pins', 'Hex Pins', 'arms torso', 14, 1, ['weaken', 4, 2]),
  ua('lantern-flare', 'Lantern Flare', 'arms head', 16, 2, ['burn', 8, 2]),
  ua('howling-bell', 'Howling Bell', 'torso head', 13, 2, ['slow', 5, 2]),
  ua('web-snare', 'Web Snare', 'legs arms', 12, 1, ['slow', 4, 2]),
  ua('ravens-quill', 'Raven’s Quill', 'head arms', 19, 1),
  ua('toad-chorus', 'Toad Chorus', 'torso legs', 16, 2, ['weaken', 6, 2]),
  ua('thorn-volley', 'Thorn Volley', 'torso legs', 16, 1, ['bleed', 4, 2]),
  ua('mirror-shard', 'Mirror Shard', 'head torso', 14, 2, ['guard', 10, 2]),
  ua('hooked-harpoon', 'Hooked Harpoon', 'arms', 22, 2),
  ua('leech-kiss', 'Leech Kiss', 'torso legs', 15, 1, ['heal', 30]),
  ua('black-ink', 'Black Ink', 'head torso', 13, 2, ['sunder', 9, 2]),
  ua('iron-maw', 'Iron Maw', 'legs', 24, 3, ['bleed', 6, 2]),

  // ----- Rare: 10 body parts -----
  rp('drowned-helm', 'Drowned Helm', 'head', 28, 5, 11, 2),
  rp('stag-skull', 'Stag Skull', 'head', 22, 12, 5, 6),
  rp('frozen-reliquary', 'Frozen Reliquary', 'torso', 42, 3, 13, 2),
  rp('clockheart-cage', 'Clockheart Cage', 'torso', 36, 9, 8, 6),
  rp('moonsilver-claws', 'Moonsilver Claws', 'arms', 16, 15, 4, 6),
  rp('tide-tentacles', 'Tide Tentacles', 'arms', 25, 10, 7, 3),
  rp('glass-knuckles', 'Glass Knuckles', 'arms', 14, 18, 2, 4),
  rp('stormglass-greaves', 'Stormglass Greaves', 'legs', 18, 5, 6, 11, true),
  rp('wolfstride-legs', 'Wolfstride Legs', 'legs', 16, 9, 4, 13),
  rp('comet-spurs', 'Comet Spurs', 'legs', 14, 5, 3, 17),
  // ----- Rare: 10 abilities -----
  ra('winters-needle', 'Winter’s Needle', 'arms legs', 26, 2, ['slow', 5, 2], true),
  ra('reapers-crescent', 'Reaper’s Crescent', 'arms', 30, 2),
  ra('tempest-jar', 'Tempest Jar', 'arms torso', 24, 2, ['weaken', 8, 2]),
  ra('drowned-anchor', 'Drowned Anchor', 'arms legs', 34, 3, ['slow', 6, 2]),
  ra('moonlit-maw', 'Moonlit Maw', 'head legs', 25, 1),
  ra('frost-key', 'Frost Key', 'torso head', 20, 2, ['sunder', 14, 2]),
  ra('weeping-eye', 'Weeping Eye', 'head torso', 20, 2, ['heal', 45]),
  ra('sapphire-wyrm', 'Sapphire Wyrm', 'torso arms', 24, 2, ['poison', 12, 3]),
  ra('midnight-hourglass', 'Midnight Hourglass', 'torso legs', 18, 2, ['guard', 16, 2]),
  ra('ghost-lantern', 'Ghost Lantern', 'head arms', 22, 1, ['burn', 8, 2]),

  // ----- Epic: 6 body parts -----
  ep('thousand-eye-cowl', 'Thousand-Eye Cowl', 'head', 32, 14, 10, 12),
  ep('jester-of-ruin', 'Jester of Ruin', 'head', 28, 20, 6, 14),
  ep('candle-choir', 'Candle Choir', 'torso', 46, 9, 14, 3, true),
  ep('nightmare-cradle', 'Nightmare Cradle', 'torso', 52, 13, 12, 2),
  ep('puppeteers-hands', 'Puppeteer’s Hands', 'arms', 26, 24, 7, 9),
  ep('widows-legs', 'Widow’s Legs', 'legs', 24, 11, 8, 20),
  // ----- Epic: 6 abilities -----
  ea('raven-eclipse', 'Raven Eclipse', 'head torso', 34, 3, ['heal', 33], true),
  ea('soul-harvest', 'Soul Harvest', 'arms', 40, 3, ['heal', 25]),
  ea('widows-web', 'Widow’s Web', 'legs torso', 30, 2, ['slow', 10, 2]),
  ea('cathedral-bell', 'Cathedral Bell', 'torso head', 32, 3, ['weaken', 14, 2]),
  ea('abyssal-eye', 'Abyssal Eye', 'head', 36, 3, ['sunder', 18, 2]),
  ea('crimson-grimoire', 'Crimson Grimoire', 'head arms', 31, 2, ['burn', 14, 2]),

  // ----- Legendary: 4 body parts, 1 per slot -----
  lp('hollow-king', 'The Hollow King', 'head', 44, 20, 16, 9, true),
  lp('burning-reliquary', 'The Burning Reliquary', 'torso', 74, 18, 22, 5),
  lp('hands-of-the-maker', 'Hands of the Maker', 'arms', 36, 32, 14, 11),
  lp('worldstrider', 'Worldstrider', 'legs', 38, 16, 14, 26),
  // ----- Legendary: 4 abilities -----
  la('last-sunfall', 'Last Sunfall', 'arms torso', 48, 4, ['burn', 24, 3], true),
  la('final-toll', 'The Final Toll', 'torso head', 44, 3, ['weaken', 20, 3]),
  la('moon-devourer', 'Moon Devourer', 'head legs', 46, 3, ['heal', 50]),
  la('the-blank-page', 'The Blank Page', 'head arms', 42, 3, ['sunder', 28, 3]),
];
count = null;

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
