// How companions look and move next to their owner. Their strength is in cards.js, and the
// pictures of their parts are made by tools/art-pets.mjs.
//
// parts are pictures in art/pet/, from back to front. Each one can move by itself, without
// end: [name, the point it turns around in percent of its square, seconds, movement]. turn
// is in degrees to either side, x and y are percents of its size, and wide and tall say how
// much it stretches. hovers is for those that fly.
//
// strike is how it attacks. A pounce jumps at the target itself and leaves a mark there, up
// is how high, in figure heights. A spit throws a piece from its mouth, and a breath many.
// hit is when it lands, in milliseconds, and sound is played on the way, see js/audio.js.
// Marks and pieces are pictures in art/fx/.
export const COMPANIONS = {
  // Rare
  'coffin-cat': {
    parts: [['tail', [81, 60], 1.5, { turn: 7 }], ['body'], ['head', [32, 57], 2.3, { turn: 3, y: -1.2 }]],
    strike: { way: 'pounce', hit: 380, up: 0.3, mark: 'claws', sound: 'swing' },
  },
  'grave-toad': {
    parts: [['body'], ['throat', [50, 68], 0.9, { wide: 1.07, tall: 1.16 }], ['face', [50, 92], 1.8, { y: -1.6 }]],
    strike: { way: 'spit', hit: 440, up: 0.3, mouth: [34, 66], piece: 'bubble', mark: 'splash-green', sound: 'croak' },
  },
  'cinder-bat': {
    parts: [['left', [44, 48], 0.24, { turn: 15 }], ['right', [56, 48], 0.24, { turn: -15 }], ['body']],
    hovers: true,
    strike: { way: 'spit', hit: 420, up: 0, mouth: [46, 52], piece: 'flame', mark: 'star', sound: 'whoosh' },
  },
  'tomb-tortoise': {
    parts: [['body'], ['head', [30, 72], 2.6, { turn: 2, x: 5, y: -1 }]],
    strike: { way: 'pounce', hit: 400, up: 0.05, mark: 'star', sound: 'rumble' },
  },
  'skull-snail': {
    parts: [['body'], ['head', [34, 90], 2.2, { turn: 3, x: -2 }]],
    strike: { way: 'spit', hit: 440, up: 0.1, mouth: [50, 52], piece: 'swirl', mark: 'ring', sound: 'stare' },
  },
  'grim-goose': {
    parts: [['body'], ['head', [43, 62], 1.4, { turn: 4, y: -1 }]],
    strike: { way: 'pounce', hit: 380, up: 0.24, mark: 'feather', sound: 'wings' },
  },
  // Epic
  'bone-hound': {
    parts: [['tail', [85, 52], 0.34, { turn: 12 }], ['body'], ['jaw', [41, 46], 0.5, { turn: -3 }], ['head', [46, 42], 1.9, { turn: 2, y: -1 }]],
    strike: { way: 'pounce', hit: 380, up: 0.2, mark: 'jaw', sound: 'snap' },
  },
  'hungry-chest': {
    parts: [['lid', [88, 53], 0.62, { turn: 4 }], ['box'], ['tongue', [41, 62], 0.9, { turn: 5, tall: 1.06 }]],
    strike: { way: 'pounce', hit: 440, up: 0.5, mark: 'jaw', sound: 'snap' },
  },
  'mourning-moth': {
    parts: [['left', [48, 54], 0.46, { wide: 0.66 }], ['right', [52, 54], 0.46, { wide: 0.66 }], ['body']],
    hovers: true,
    strike: { way: 'pounce', hit: 440, up: 0.42, mark: 'dust', sound: 'wings' },
  },
  'forgotten-doll': {
    parts: [['body'], ['arm', [40, 54], 1.1, { turn: 6 }], ['head', [50, 50], 2.1, { turn: 5 }]],
    strike: { way: 'pounce', hit: 380, up: 0.16, mark: 'slash', sound: 'swing' },
  },
  // Legendary
  'crypt-dragon': {
    parts: [['wing', [61, 52], 0.7, { turn: 7 }], ['tail', [76, 80], 1.3, { turn: 7 }], ['body'], ['head', [55, 58], 2, { turn: 3, y: -1 }]],
    strike: { way: 'breath', hit: 470, mouth: [18, 46], piece: 'flame', mark: 'star', sound: 'whoosh' },
  },
  'little-cerberus': {
    parts: [['tail', [81, 66], 0.4, { turn: 9 }], ['body'], ['back', [74, 58], 1.5, { turn: 4 }], ['left', [34, 66], 1.9, { turn: -4, y: 1 }], ['middle', [56, 56], 1.2, { turn: 3, y: -1.5 }]],
    strike: { way: 'pounce', hit: 360, up: 0.14, mark: 'jaw', sound: 'snap' },
  },
};
