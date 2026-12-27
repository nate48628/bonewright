// The only odds in the game. Every pack, bought or won, reads this file, and so
// does the odds page players see.
export const PACK_SIZE = 10;

export const BASE_ODDS = {
  common: 0.65,
  uncommon: 0.25,
  rare: 0.085,
  epic: 0.014,
  legendary: 0.001,
};

// Packs won from level 3 to 5 opponents multiply Rare and Epic odds. The extra
// comes out of Common. Legendary never changes.
export const PACK_TYPES = {
  standard: { name: 'Standard pack', source: 'Bought, or won from level 1 and 2 opponents', boost: 1 },
  level3: { name: 'Level 3 pack', source: 'Won from level 3 opponents', boost: 1.25 },
  level4: { name: 'Level 4 pack', source: 'Won from level 4 opponents', boost: 1.5 },
  level5: { name: 'Level 5 pack', source: 'Won from level 5 opponents', boost: 2 },
};
