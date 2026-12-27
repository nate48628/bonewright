// The five opponents, weakest first. Saved games refer to them by id, so change
// the name and leave the id alone.
//
// They have no fixed race: each draws one at random, which is saved and shown
// before the player commits (see drawRace in js/core/game.js).
// loadout lists, for each slot, the body part and then its abilities.
// attuned is how many of those cards, in order, match the race it drew.
// reward is what a win pays. packs uses the pack types in data/odds.js.
// appearance.art names the pictures: art/foe-<art>.webp (the figure), -bg (what is
// behind), -lids (closed eyes) and -face (small). Positions are fractions of the
// picture. neck is where the head turns, sway and speed set how much and how fast
// it moves, and glow is an optional pulsing light: x, y, size, color, strength.
// zoom is for pictures that show more than head and shoulders: how many times
// wider the picture is than a head-and-shoulders one, and how far its top moved.
export const OPPONENTS = [
  {
    id: 'baker', name: 'Erica', level: 1, cardLevel: 1, attuned: 2,
    loadout: { head: ['ashen-hood', 'candle-burn'], torso: ['moth-eaten-vest', 'bitter-broth'], arms: ['ragged-mitts', 'stone-toss'], legs: ['worn-boots', 'worm-bite'] },
    reward: { shards: 50, packs: { gilded: 1 } },
    appearance: { art: 'baker', neck: [0.568, 0.474], zoom: [1.352, 0], sway: 0.8, speed: 1.35 },
  },
  {
    id: 'countess', name: 'Britt', level: 2, cardLevel: 1, attuned: 4,
    loadout: { head: ['briar-crown', 'ravens-quill'], torso: ['thornmail', 'leech-kiss'], arms: ['bat-wing-sleeves', 'serpent-kiss'], legs: ['muddy-trousers', 'iron-maw'] },
    reward: { shards: 100, packs: { gilded: 1 } },
    appearance: { art: 'countess', neck: [0.455, 0.5], zoom: [1.652, -0.087], sway: 1, speed: 0.7, glow: [0.807, 0.628, 0.333, '#ff8a3c', 0.32] },
  },
  {
    id: 'fighter', name: 'Molly', level: 3, cardLevel: 1, attuned: 5,
    loadout: { head: ['stag-skull', 'ghost-lantern'], torso: ['beetle-shell', 'tempest-jar'], arms: ['glass-knuckles', 'reapers-crescent'], legs: ['wolfstride-legs', 'thorn-volley'] },
    reward: { shards: 150, packs: { gilded: 2 } },
    appearance: { art: 'fighter', neck: [0.496, 0.512], zoom: [1.524, 0], sway: 0.9, speed: 0.9 },
  },
  {
    id: 'oracle', name: 'Greta', level: 4, cardLevel: 1, attuned: 6,
    loadout: { head: ['thousand-eye-cowl', 'raven-eclipse', 'weeping-eye'], torso: ['clockheart-cage', 'cathedral-bell'], arms: ['moonsilver-claws', 'winters-needle'], legs: ['comet-spurs', 'midnight-hourglass'] },
    reward: { shards: 250, packs: { gilded: 3 } },
    appearance: { art: 'oracle', neck: [0.5, 0.551], zoom: [1.38, 0], sway: 0.7, speed: 0.6, glow: [0.486, 0.71, 0.217, '#b04dff', 0.6] },
  },
  {
    id: 'demon', name: 'Maura', level: 5, cardLevel: 2, attuned: 9,
    loadout: { head: ['thousand-eye-cowl', 'abyssal-eye'], torso: ['nightmare-cradle', 'cathedral-bell'], arms: ['tide-tentacles', 'crimson-grimoire', 'reapers-crescent'], legs: ['stormglass-greaves', 'widows-web'] },
    reward: { shards: 500, packs: { gilded: 5 } },
    appearance: { art: 'knight', neck: [0.56, 0.574], zoom: [1.289, 0], sway: 0.8, speed: 0.65, glow: [0.537, 0.466, 0.124, '#ff2a1a', 0.42] },
  },
];
