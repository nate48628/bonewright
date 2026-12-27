// Names, colours and icons. Change the look of the game here.
export const GAME = {
  // Also in index.html and manifest.webmanifest, and printed on the packs in the
  // shop picture (see README). Saves are stored under an older name on purpose.
  title: 'Bone-er-Battles',
  version: '0.5.4',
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
];

export const SLOT_NAMES = { head: 'Head', torso: 'Torso', arms: 'Arms', legs: 'Legs' };

// What the shopkeeper says. One line is picked each visit.
export const SHOP_LINES = [
  'Red ones are free. Gold ones are better. Choose.',
  'No refunds. No arguments. No ghosts, mostly.',
  'Some come back for the odds. Most just come back.',
  'Mind the edges. The last customer left a finger.',
  'The odds are printed right there. Read them.',
];
