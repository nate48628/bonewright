// Test mode only. Builds packs with chosen rarities. Nothing outside js/dev may
// import this file: tests/fairness.test.js checks.
import { CARDS } from '../../data/cards.js';
import { PACK_TYPES } from '../../data/odds.js';
import { keyFor } from '../core/copies.js';
import { randomRace, RARITY_ORDER, rollPack } from '../core/packs.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** choice is a rarity, 'mixed' to cycle through every rarity, 'companion', or 'god' for god packs. */
export const forcedRoll = (choice) => (type) => {
  if (choice === 'god') {
    const first = [0]; // this roll decides whether it is one
    return rollPack(type, () => first.pop() ?? Math.random());
  }
  return Array.from({ length: PACK_TYPES[type].size }, (_, i) => {
    const wanted = choice === 'mixed' ? RARITY_ORDER[i % RARITY_ORDER.length] : choice;
    return keyFor(pick(CARDS.filter((c) => [c.rarity, c.kind].includes(wanted))).id, randomRace());
  });
};
