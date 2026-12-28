// The only odds in the game. Every pack reads this file, and so does the odds
// page players see. The odds of a pack must add up to 1.
const STANDARD = { common: 0.6499, uncommon: 0.25, rare: 0.085, epic: 0.014, legendary: 0.001, mythic: 0.0001 };

// The most that can be bought at once: every card is saved, and shown one by one.
export const MOST_BOUGHT = 100;

// price is in shards. Won packs are opened without paying.
// art is the pack's picture: art/pack-<art>.webp and art/pack-<art>-glint.webp.
export const PACK_TYPES = {
  standard: { name: 'Standard pack', size: 10, price: 50, art: 'standard', odds: STANDARD },
  gilded: { name: 'Gilded pack', size: 5, price: 200, art: 'gilded', odds: { common: 0, uncommon: 0.699, rare: 0.22, epic: 0.07, legendary: 0.01, mythic: 0.001 } },
};
