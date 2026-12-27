// Balance numbers. More are added as later milestones need them.
export const PART_MULTIPLIER = { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 2 }; // no body part is Mythic

export const MAX_LEVEL = 5;
export const LEVEL_BONUS = 0.05; // per level above 1

// A duplicate (same card, same race) is sold for this at once, and also raises
// the card's level.
export const EXTRA_SHARDS = { common: 5, uncommon: 10, rare: 25, epic: 100, legendary: 1000, mythic: 5000 };

// Selling a card by hand pays this: a fifth of the above.
export const SELL_SHARDS = { common: 1, uncommon: 2, rare: 5, epic: 20, legendary: 200, mythic: 1000 };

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
  shards: 200, // enough for one Gilded pack
  loadout: {
    head: { part: 'burlap-visage', abilities: ['crow-peck', null] },
    torso: { part: 'gravediggers-coat', abilities: ['bone-club', null] },
    arms: { part: 'splinted-arms', abilities: ['stone-toss', null] },
    legs: { part: 'worn-boots', abilities: ['hungry-rat', null] },
  },
};
