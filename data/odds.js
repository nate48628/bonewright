// The only odds in the game. Every pack reads this file, and so does the odds
// page players see. All odds are per card, except that of a god pack, and those of a
// pack must add up to 1.
const STANDARD = { common: 0.6499, uncommon: 0.25, rare: 0.085, epic: 0.014, legendary: 0.001, mythic: 0.0001 };

// Any pack can turn out to be a god pack, whatever its type and whoever opens it. chance is
// for each pack. So many of its cards are always Legendary, and the others have these odds
// instead of those of the pack.
export const GOD_PACK = { chance: 1 / 500, legendaries: 2, odds: { epic: 0.65, legendary: 0.3, mythic: 0.05 } };

// The most that can be bought at once: every card is saved, and shown one by one.
export const MOST_BOUGHT = 100;

// price is in shards. Won packs are opened without paying.
// art is the pack's picture: art/pack-<art>.webp and art/pack-<art>-glint.webp.
export const PACK_TYPES = {
  standard: { name: 'Standard pack', size: 10, price: 50, art: 'standard', odds: STANDARD },
  gilded: { name: 'Gilded pack', size: 5, price: 200, art: 'gilded', odds: { common: 0, uncommon: 0.699, rare: 0.22, epic: 0.07, legendary: 0.01, mythic: 0.001 } },
};
