// The player's character is put together from art/body/<card id>.webp, one
// picture for each body part. Every slot has a box, and pictures are fitted
// inside it. left, top, width and height are percentages of the figure. hold is
// the edge of the box the picture sticks to.
export const FIGURE = {
  arms: { left: 14, top: 9, width: 24, height: 30, hold: 'bottom' },
  legs: { left: 5, top: 57, width: 90, height: 42, hold: 'top' },
  torso: { left: 27, top: 29, width: 46, height: 34, hold: 'center' },
  head: { left: 26, top: 1, width: 48, height: 33, hold: 'bottom' },
};

// Parts that need something else: scale, x and y (moved by, in percent of the
// box), turn in degrees (arms hang down at -157), behind for a head whose
// shoulders belong at the back, and wing for arms that flap instead of punching.
export const FIT = {
  'bat-wing-sleeves': { turn: -32, scale: 1.14, x: -16, y: 12, wing: true },
  'hollow-king': { scale: 1.24, y: 6, behind: true },
  'jester-of-ruin': { scale: 1.2 },
  'stag-skull': { scale: 1.22 },
  'briar-crown': { scale: 1.06 },
};
