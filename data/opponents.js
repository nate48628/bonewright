// The five opponents, weakest first. Saved games refer to them by id, so change
// the name and leave the id alone.
//
// They have no fixed race: one is drawn at random when a fight starts, and cannot
// be known before (see startBattle in js/core/battle.js).
//
// On level 1 an opponent uses the first of its loadouts with cards of level cardLevel.
// On later levels it is matched to the player: share is its part of the player's
// strength, and it takes the strongest of its loadouts that fits in that (3% over is fine), then
// raises the level of those cards to close the gap (see js/core/levels.js). List
// loadouts from weakest to strongest, and keep Legendaries and Mythics out of them.
// A loadout lists, for each slot, the body part and then its abilities.
// attuned is how many of those cards, in order, match the race it drew. companion is the
// creature that fights along, if it has one. It never matches.
// reward.shards is what every win pays on level 1, on top of what any full battle pays
// (FULL_BATTLE_SHARDS in data/balance.js). reward.packs comes with the last win that a level
// needs with each race (WINS_EACH), with the pack types in data/odds.js.
// appearance.art names the pictures: art/foe-<art>.webp (the figure), -bg (what is
// behind), -lids (closed eyes) and -face (small). Positions are fractions of the
// picture. neck is where the head turns, sway and speed set how much and how fast
// it moves, and glow is an optional pulsing light: x, y, size, color, strength.
// zoom is for pictures that show more than head and shoulders: how many times
// wider the picture is than a head-and-shoulders one, and how far its top moved.
export const OPPONENTS = [
  {
    id: 'baker', name: 'Erica', cardLevel: 1, share: 0.8, attuned: 2,
    loadouts: [
      { head: ['ashen-hood', 'candle-burn'], torso: ['moth-eaten-vest', 'bitter-broth'], arms: ['ragged-mitts', 'stone-toss'], legs: ['worn-boots', 'worm-bite'] },
      { head: ['lantern-skull', 'lantern-flare'], torso: ['bell-chest', 'leech-kiss'], arms: ['bronze-grasp', 'ravens-quill'], legs: ['goat-hooves', 'toad-chorus'] },
      { head: ['drowned-helm', 'ghost-lantern', 'weeping-eye'], torso: ['candle-choir', 'sapphire-wyrm'], arms: ['glass-knuckles', 'reapers-crescent'], legs: ['comet-spurs', 'midnight-hourglass'], companion: 'coffin-cat' },
    ],
    reward: { shards: 5, packs: { standard: 1 } },
    appearance: { art: 'baker', neck: [0.568, 0.474], zoom: [1.352, 0], sway: 0.8, speed: 1.35 },
  },
  {
    id: 'countess', name: 'Britt', cardLevel: 1, share: 0.87, attuned: 4,
    loadouts: [
      { head: ['briar-crown', 'ravens-quill'], torso: ['thornmail', 'leech-kiss'], arms: ['bat-wing-sleeves', 'serpent-kiss'], legs: ['muddy-trousers', 'iron-maw'] },
      { head: ['stag-skull', 'moonlit-maw'], torso: ['thornmail', 'leech-kiss', 'thorn-volley'], arms: ['bat-wing-sleeves', 'serpent-kiss', 'ghost-lantern'], legs: ['wolfstride-legs', 'iron-maw'], companion: 'skull-snail' },
      { head: ['stag-skull', 'raven-eclipse', 'moonlit-maw'], torso: ['nightmare-cradle', 'weeping-eye'], arms: ['moonsilver-claws', 'crimson-grimoire'], legs: ['widows-legs', 'widows-web'], companion: 'mourning-moth' },
    ],
    reward: { shards: 10, packs: { standard: 1 } },
    appearance: { art: 'countess', neck: [0.455, 0.5], zoom: [1.652, -0.087], sway: 1, speed: 0.7, glow: [0.807, 0.628, 0.333, '#ff8a3c', 0.32] },
  },
  {
    id: 'fighter', name: 'Molly', cardLevel: 1, share: 0.94, attuned: 5,
    loadouts: [
      { head: ['stag-skull', 'ghost-lantern'], torso: ['beetle-shell', 'tempest-jar'], arms: ['glass-knuckles', 'reapers-crescent'], legs: ['wolfstride-legs', 'thorn-volley'], companion: 'grim-goose' },
      { head: ['jester-of-ruin', 'abyssal-eye'], torso: ['clockheart-cage', 'tempest-jar', 'frost-key'], arms: ['puppeteers-hands', 'soul-harvest', 'reapers-crescent'], legs: ['wolfstride-legs', 'drowned-anchor'], companion: 'hungry-chest' },
    ],
    reward: { shards: 15, packs: { gilded: 1 } },
    appearance: { art: 'fighter', neck: [0.496, 0.512], zoom: [1.524, 0], sway: 0.9, speed: 0.9 },
  },
  {
    id: 'oracle', name: 'Greta', cardLevel: 1, share: 0.97, attuned: 4,
    loadouts: [
      { head: ['thousand-eye-cowl', 'raven-eclipse', 'weeping-eye'], torso: ['clockheart-cage', 'tempest-jar'], arms: ['moonsilver-claws', 'winters-needle'], legs: ['comet-spurs', 'midnight-hourglass'], companion: 'grave-toad' },
      { head: ['thousand-eye-cowl', 'raven-eclipse', 'abyssal-eye'], torso: ['candle-choir', 'cathedral-bell', 'frost-key'], arms: ['moonsilver-claws', 'winters-needle', 'soul-harvest'], legs: ['widows-legs', 'midnight-hourglass', 'widows-web'], companion: 'forgotten-doll' },
    ],
    reward: { shards: 20, packs: { gilded: 1 } },
    appearance: { art: 'oracle', neck: [0.5, 0.551], zoom: [1.38, 0], sway: 0.7, speed: 0.6, glow: [0.486, 0.71, 0.217, '#b04dff', 0.6] },
  },
  {
    id: 'demon', name: 'Maura', cardLevel: 1, share: 1.06, attuned: 6,
    loadouts: [
      { head: ['thousand-eye-cowl', 'abyssal-eye'], torso: ['nightmare-cradle', 'cathedral-bell'], arms: ['tide-tentacles', 'crimson-grimoire', 'reapers-crescent'], legs: ['goat-hooves', 'widows-web'], companion: 'cinder-bat' },
      { head: ['jester-of-ruin', 'abyssal-eye', 'raven-eclipse'], torso: ['nightmare-cradle', 'cathedral-bell'], arms: ['puppeteers-hands', 'crimson-grimoire', 'soul-harvest'], legs: ['widows-legs', 'widows-web', 'drowned-anchor'], companion: 'bone-hound' },
    ],
    reward: { shards: 25, packs: { gilded: 2 } },
    appearance: { art: 'knight', neck: [0.56, 0.574], zoom: [1.289, 0], sway: 0.8, speed: 0.65, glow: [0.537, 0.466, 0.124, '#ff2a1a', 0.42] },
  },
];
