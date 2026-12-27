// Test mode only. Builds packs with chosen rarities. Nothing outside js/dev may
// import this file: tests/fairness.test.js checks.
import { CARDS } from '../../data/cards.js';
import { PACK_TYPES } from '../../data/odds.js';
import { keyFor } from '../core/copies.js';
import { randomRace, RARITY_ORDER } from '../core/packs.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** choice is a rarity, or 'mixed' to cycle through every rarity. */
export const forcedRoll = (choice) => (type) => Array.from({ length: PACK_TYPES[type].size }, (_, i) => {
  const rarity = choice === 'mixed' ? RARITY_ORDER[i % RARITY_ORDER.length] : choice;
  return keyFor(pick(CARDS.filter((c) => c.rarity === rarity)).id, randomRace());
});
