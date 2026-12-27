// Rolling cards. Each card is one independent roll: nothing here looks at past
// packs, the collection, or the other cards in the pack.
import { BASE_ODDS, PACK_SIZE, PACK_TYPES } from '../../data/odds.js';
import { CARDS } from '../../data/cards.js';

export const RARITY_ORDER = Object.keys(BASE_ODDS);
const POOLS = Object.fromEntries(RARITY_ORDER.map((r) => [r, CARDS.filter((c) => c.rarity === r)]));

// Secure random numbers are fetched in batches, because asking one at a time
// is slow.
const batch = new Uint32Array(1024);
let used = batch.length;

/** A random number from 0 up to 1, from the browser's secure generator. */
export function secureRandom() {
  if (used >= batch.length) {
    crypto.getRandomValues(batch);
    used = 0;
  }
  const high = batch[used++], low = batch[used++];
  return (high * 2 ** 21 + (low >>> 11)) / 2 ** 53;
}

export function oddsFor(type) {
  const { boost } = PACK_TYPES[type];
  const rare = BASE_ODDS.rare * boost;
  const epic = BASE_ODDS.epic * boost;
  const { uncommon, legendary } = BASE_ODDS;
  return { common: 1 - uncommon - rare - epic - legendary, uncommon, rare, epic, legendary };
}

export function rollRarity(odds, random) {
  let at = random();
  for (let i = RARITY_ORDER.length - 1; i > 0; i--) {
    at -= odds[RARITY_ORDER[i]];
    if (at < 0) return RARITY_ORDER[i];
  }
  return 'common';
}

export function rollCard(odds, random) {
  const pool = POOLS[rollRarity(odds, random)];
  return pool[Math.floor(random() * pool.length)].id;
}

export function rollPack(type, random = secureRandom) {
  const odds = oddsFor(type);
  return Array.from({ length: PACK_SIZE }, () => rollCard(odds, random));
}
