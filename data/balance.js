// Balance numbers. More are added as later milestones need them.
export const PART_MULTIPLIER = { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 2 }; // no body part is Mythic

// Critical hits. Every hit made with a limb has a small chance to deal CRIT_DAMAGE times
// its damage, set by the rarity of that body part. A side makes four or five hits in a
// usual fight, so about 1 fight in 8 has one with Common limbs, and 1 in 4 with
// the best. Opponents follow the same rule.
export const CRIT_CHANCE = { common: 0.01, uncommon: 0.015, rare: 0.02, epic: 0.03, legendary: 0.04 };
export const CRIT_DAMAGE = 1.5;

export const MAX_LEVEL = 5;
export const LEVEL_BONUS = 0.05; // per level above 1

// A duplicate (same card, same race) is sold for this at once, and also raises
// the card's level. A pack full of duplicates must pay less than the pack costs, or
// packs would pay for themselves forever: the tests check this.
export const EXTRA_SHARDS = { common: 2, uncommon: 4, rare: 10, epic: 40, legendary: 400, mythic: 2000 };

// Selling a card by hand pays this: a fifth of the above, and at least 1.
export const SELL_SHARDS = { common: 1, uncommon: 1, rare: 2, epic: 8, legendary: 80, mythic: 400 };

// Battles. Everyone has this much health before body parts are added.
export const BASE_HEALTH = 160;
export const BASIC_ATTACK = { name: 'Basic attack', power: 8 }; // always ready
export const LOSS_SHARDS = 10;
export const LEVEL_REWARD = 0.25; // how much more a win pays on each game level

// A card attuned to the player's race: part stats and ability power are multiplied.
export const ATTUNED = 1.2;

export const SLOTS = ['head', 'torso', 'arms', 'legs'];
export const ABILITIES_PER_PART = 2;

export const STARTER = {
  shards: 200, // enough for four Standard packs, or one Gilded
  loadout: {
    head: { part: 'burlap-visage', abilities: ['crow-peck', null] },
    torso: { part: 'gravediggers-coat', abilities: ['bone-club', null] },
    arms: { part: 'splinted-arms', abilities: ['stone-toss', null] },
    legs: { part: 'worn-boots', abilities: ['hungry-rat', null] },
  },
};
