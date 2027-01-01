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
export const EXTRA_SHARDS = { common: 1, uncommon: 1, rare: 3, epic: 10, legendary: 50, mythic: 250 };

// Selling a card by hand pays this: a fifth of the above, and at least 1.
export const SELL_SHARDS = { common: 1, uncommon: 1, rare: 1, epic: 2, legendary: 10, mythic: 50 };

// Battles. Everyone has this much health before body parts are added.
export const BASE_HEALTH = 150;
export const BASIC_ATTACK = { name: 'Basic attack', power: 8 }; // always ready
export const FULL_BATTLE_SHARDS = 5; // for every battle fought to the end, won or lost. A win pays its reward on top

// Game levels. Each takes this many wins over every opponent with every race, and this
// many different cards found: one number for each level, and the last for all that follow.
// 102 is every card up to Epic, so no level ever waits for a Legendary or a Mythic.
// After changing these, look at how long whole games take with tools/balance.mjs.
export const WINS_EACH = 3;
export const CARDS_NEEDED = [90, 98, 102];
export const LEVEL_REWARD = 0.2; // how many more shards battles pay on each level

// Card sets: all cards of one rarity, attuned to one race. Owning a whole set pays this
// many Gilded packs, once. So does finding every card in the game, of any race.
export const SET_PRIZES = { common: 1, uncommon: 2, rare: 3, epic: 5, legendary: 10, mythic: 20 };
export const EVERY_CARD_PRIZE = 25;

// A card attuned to the player's race: part stats and ability power are multiplied.
export const ATTUNED = 1.2;

export const SLOTS = ['head', 'torso', 'arms', 'legs'];
export const ABILITIES_PER_PART = 2;

export const STARTER = {
  shards: 100, // enough for two Standard packs
  loadout: {
    head: { part: 'burlap-visage', abilities: ['crow-peck', null] },
    torso: { part: 'gravediggers-coat', abilities: ['bone-club', null] },
    arms: { part: 'splinted-arms', abilities: ['stone-toss', null] },
    legs: { part: 'worn-boots', abilities: ['hungry-rat', null] },
  },
};
