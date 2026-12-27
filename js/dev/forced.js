// Test mode only. Builds packs with chosen rarities. Nothing outside js/dev may
// import this file: tests/fairness.test.js checks.
import { CARDS } from '../../data/cards.js';
import { PACK_SIZE } from '../../data/odds.js';
import { RARITY_ORDER } from '../core/packs.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** choice is a rarity, or 'mixed' for two cards of every rarity. */
export const forcedRoll = (choice) => () => Array.from({ length: PACK_SIZE }, (_, i) => {
  const rarity = choice === 'mixed' ? RARITY_ORDER[i % RARITY_ORDER.length] : choice;
  return pick(CARDS.filter((c) => c.rarity === rarity)).id;
});
