// Names, colours and icons. Change the look of the game here.
export const GAME = {
  // Also in index.html and manifest.webmanifest, and printed on the packs in the
  // shop picture (see README). Saves are stored under an older name on purpose.
  title: 'Bone-er-Battles',
  version: '0.15.0',
};

// Ordered lowest to highest. `icon` is SVG path data in a 24 x 24 box: every
// rarity has its own silhouette, so it never depends on colour alone.
// `tilt` is the largest angle, in degrees, the focused card turns when dragged.
export const RARITIES = [
  { id: 'common', name: 'Common', color: '#a39c8f', tilt: 0,
    icon: 'M12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z' },
  { id: 'uncommon', name: 'Uncommon', color: '#5fc29a', tilt: 7,
    icon: 'M12 2L20 12L12 22L4 12Z' },
  { id: 'rare', name: 'Rare', color: '#6db7ff', tilt: 13,
    icon: 'M12 1.5L22 20.5H2Z' },
  { id: 'epic', name: 'Epic', color: '#e07bff', tilt: 13,
    icon: 'M12 0.5L15.4 8.6L23.5 12L15.4 15.4L12 23.5L8.6 15.4L0.5 12L8.6 8.6Z' },
  { id: 'legendary', name: 'Legendary', color: '#ffc648', tilt: 15,
    icon: 'M1 5.5L6.8 11L12 1.5L17.2 11L23 5.5L20.6 21.5H3.4Z' },
  { id: 'mythic', name: 'Mythic', color: '#ff6a70', tilt: 15,
    icon: 'M12 .8C5.6.8 1.800 4.800 1.800 10c0 3.300 1.500 5.600 4 7v6h12.400v-6c2.500-1.400 4-3.700 4-7C22.200 4.800 18.400.8 12 .8zM7.900 8.500a2.700 2.700 0 1 1 0 5.400a2.700 2.700 0 1 1 0-5.400zM16.100 8.500a2.700 2.700 0 1 1 0 5.400a2.700 2.700 0 1 1 0-5.400zM12 14l1.700 3.200h-3.400zM8.900 19.800h1.300V23H8.900zM13.800 19.800h1.300V23h-1.300z' },
];

export const SLOT_NAMES = { head: 'Head', torso: 'Torso', arms: 'Arms', legs: 'Legs' };
/** Every place a card can be equipped. */
export const PLACE_NAMES = { ...SLOT_NAMES, companion: 'Companion', passive: 'Passive' };

// What the shopkeeper says. One line is picked each visit. {found} and {left} are how
// many different cards the player has and how many are missing, and {god} is the chance of
// a god pack.
export const SHOP_LINES = [
  'Red ones are cheap. Gold ones are better. Choose.',
  'No refunds. No arguments. No ghosts, mostly.',
  'Some come back for the odds. Most just come back.',
  'Mind the edges. The last customer left a finger.',
  'The odds are printed right there. Read them.',
  '{found} found, {left} missing. I am not saying which.',
  'Still {left} cards short? Then why are you standing there?',
  'Nobody has ever finished the collection. {left} to go.',
  '{god} of these is a god pack. No, I cannot tell which.',
  'Lights went out last week. Somebody had torn a god pack.',
  'Something in the back row is meowing. Packs do not meow.',
];
