// The only odds in the game. Every pack reads this file, and so does the odds
// page players see. The five odds of a pack must add up to 1.
const STANDARD = { common: 0.65, uncommon: 0.25, rare: 0.085, epic: 0.014, legendary: 0.001 };

// Packs won from level 3 to 5 opponents multiply Rare and Epic odds. The extra
// comes out of Common. Legendary does not change.
const boosted = (by) => {
  const { uncommon, legendary } = STANDARD;
  const rare = STANDARD.rare * by, epic = STANDARD.epic * by;
  return { common: 1 - uncommon - rare - epic - legendary, uncommon, rare, epic, legendary };
};

// price is in shards. 0 is free, and null cannot be bought, only won.
// art is the pack's picture: art/pack-<art>.webp and art/pack-<art>-glint.webp.
export const PACK_TYPES = {
  standard: { name: 'Standard pack', size: 10, price: 0, art: 'standard', odds: STANDARD },
  gilded: { name: 'Gilded pack', size: 5, price: 200, art: 'gilded', odds: { common: 0.3, uncommon: 0.4, rare: 0.22, epic: 0.07, legendary: 0.01 } },
  level3: { name: 'Level 3 pack', size: 10, price: null, source: 'Won from level 3 opponents', art: 'standard', odds: boosted(1.25) },
  level4: { name: 'Level 4 pack', size: 10, price: null, source: 'Won from level 4 opponents', art: 'standard', odds: boosted(1.5) },
  level5: { name: 'Level 5 pack', size: 10, price: null, source: 'Won from level 5 opponents', art: 'standard', odds: boosted(2) },
};
