// How attacks look and sound. js/ui/attacks.js moves the pictures.
//
// The way an ability attacks. hit is when it lands, in milliseconds. figure is how the
// attacker moves and recoil how the target does, see the end of this file. sound is played
// on the way, see js/audio.js, and weight is how much the screen shakes.
export const WAYS = {
  punch: { hit: 300, figure: 'lunge', recoil: 'back' }, // the basic attack
  slash: { hit: 340, figure: 'lunge', recoil: 'back', sound: 'swing' },
  stab: { hit: 300, figure: 'lunge', recoil: 'back', sound: 'swing' },
  smash: { hit: 440, figure: 'leap', recoil: 'squash', sound: 'swing', weight: 1.7 },
  lash: { hit: 360, figure: 'hurl', recoil: 'back', sound: 'swing' },
  throw: { hit: 460, figure: 'hurl', recoil: 'back', sound: 'hurl' },
  volley: { hit: 400, figure: 'hurl', recoil: 'shudder', sound: 'hurl' },
  bite: { hit: 400, figure: 'lunge', recoil: 'shudder', sound: 'snap' },
  swoop: { hit: 470, figure: 'hurl', recoil: 'back', sound: 'wings' },
  flame: { hit: 450, figure: 'hurl', recoil: 'shudder', sound: 'whoosh' },
  gaze: { hit: 440, figure: 'aim', recoil: 'shudder', sound: 'stare', weight: 0.7 },
  ring: { hit: 460, figure: 'rock', recoil: 'shudder', sound: 'chime', weight: 0.7 },
  spell: { hit: 500, figure: 'float', recoil: 'toss', sound: 'hex' },
  snare: { hit: 420, figure: 'hurl', recoil: 'bind', sound: 'hurl', weight: 0.7 },
  rise: { hit: 420, figure: 'float', recoil: 'toss', sound: 'rumble', weight: 1.3 }, // out of the ground
  drop: { hit: 440, figure: 'float', recoil: 'squash', sound: 'rumble', weight: 1.9 }, // out of the sky
};

// Every ability. The way moves its own card picture, so it has to know how that is drawn:
// aim is where the picture points, in degrees (0 is right, 90 down), grip the place it is
// held by, in percent, and flip says that it looks to the left. size is its width in
// figure heights. burst is the picture in art/fx/ that something thrown breaks into, and
// pitch how high a bell rings.
export const ATTACKS = {
  // Common
  'rusted-cleave': { way: 'slash', aim: -61, grip: [32, 90] },
  'stone-toss': { way: 'throw', burst: 'dust' },
  'bone-club': { way: 'smash', aim: -66, grip: [32, 88] },
  'hungry-rat': { way: 'bite', flip: true },
  'grave-dirt': { way: 'rise', grip: [50, 92] },
  'cold-stare': { way: 'gaze' },
  'crow-peck': { way: 'swoop', flip: true },
  'candle-burn': { way: 'flame' },
  'nail-jab': { way: 'stab', aim: 90 },
  'old-curse': { way: 'spell' },
  'chain-lash': { way: 'lash', aim: 8, grip: [12, 15] },
  'moth-swarm': { way: 'volley', sound: 'wings', flutter: true },
  'tin-bell': { way: 'ring', pitch: 880 },
  'spade-swing': { way: 'smash', aim: 56, grip: [28, 17] },
  'worm-bite': { way: 'rise', grip: [83, 92] },
  'bitter-broth': { way: 'throw', burst: 'splash-green', spin: 150, size: 0.62 },
  // Uncommon
  'bog-venom': { way: 'throw', burst: 'splash-green' },
  'serpent-kiss': { way: 'bite' },
  'hex-pins': { way: 'spell' },
  'lantern-flare': { way: 'flame' },
  'howling-bell': { way: 'ring', pitch: 466 },
  'web-snare': { way: 'snare' },
  'ravens-quill': { way: 'stab', aim: 117 },
  'toad-chorus': { way: 'ring', sound: 'croak' },
  'thorn-volley': { way: 'volley', aim: -44 },
  'mirror-shard': { way: 'throw', burst: 'star', spin: 900 },
  'hooked-harpoon': { way: 'stab', aim: -53 },
  'leech-kiss': { way: 'bite' },
  'black-ink': { way: 'throw', burst: 'splash-ink' },
  'iron-maw': { way: 'bite' },
  // Rare
  'winters-needle': { way: 'stab', aim: 121 },
  'reapers-crescent': { way: 'slash', aim: -58, grip: [30, 95] },
  'tempest-jar': { way: 'throw', burst: 'bolt' },
  'drowned-anchor': { way: 'drop' },
  'moonlit-maw': { way: 'bite' },
  'frost-key': { way: 'stab', aim: 110, twist: 90 },
  'weeping-eye': { way: 'gaze' },
  'sapphire-wyrm': { way: 'bite' },
  'midnight-hourglass': { way: 'spell', twist: 180 },
  'ghost-lantern': { way: 'flame', fire: 'flame-blue' },
  // Epic
  'raven-eclipse': { way: 'swoop', flip: true, size: 1 },
  'soul-harvest': { way: 'slash', aim: -58, grip: [30, 95] },
  'widows-web': { way: 'snare' },
  'cathedral-bell': { way: 'ring', pitch: 196 },
  'abyssal-eye': { way: 'gaze' },
  'crimson-grimoire': { way: 'flame', shots: 3 },
  // Legendary
  'last-sunfall': { way: 'drop', size: 0.76 },
  'final-toll': { way: 'ring', pitch: 110 },
  'moon-devourer': { way: 'bite' },
  'the-blank-page': { way: 'spell' },
};

// How the attacker's whole figure moves. Each step is [when, x, y, turn]: when is a share
// of the attack, which hits at LANDS, x and y are percents of the figure's size, towards
// the other one and down, and turn is in degrees.
export const LANDS = 0.55;
export const FIGURES = {
  lunge: [[0.3, -12, 0, -5], [LANDS, 62, 0, 9], [0.66, 62, 0, 9]],
  leap: [[0.2, -10, 3, -7], [0.42, 36, -30, -12], [LANDS, 58, 0, 13], [0.7, 58, 0, 11]],
  hurl: [[0.3, -16, 0, -13], [0.5, 18, 0, 14], [0.66, 18, 0, 12]],
  aim: [[0.22, -5, 0, -4], [0.45, 10, 0, 6], [0.75, 10, 0, 6]],
  rock: [[0.18, -5, 0, -8], [0.34, 6, 0, 8], [0.5, -5, 0, -8], [0.68, 5, 0, 7], [0.84, -2, 0, -3]],
  float: [[0.34, 2, -10, -4], [LANDS, 6, -12, 5], [0.7, 6, -10, 4]],
};

// How the one that is hit takes it. Each step is [x, y, turn, width, height].
export const RECOILS = {
  back: [[16, 0, 11], [11, 0, 7], [-3, 0, -2]],
  squash: [[2, 0, 0, 1.24, 0.62], [3, 0, 2, 1.16, 0.74], [0, 0, -1, 0.94, 1.07]],
  shudder: [[9, 0, 5], [-6, 0, -4], [7, 0, 4], [-4, 0, -2], [2, 0, 1]],
  toss: [[5, -15, 9], [9, -11, 13], [6, 1, 4, 1.1, 0.9], [0, 0, 0, 0.98, 1.03]],
  bind: [[4, 0, 3, 0.78, 1.04], [-3, 0, -3, 0.9, 1], [3, 0, 3, 0.8, 1.03], [0, 0, -1, 0.96, 1]],
};
