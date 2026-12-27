// Rolling cards. Each card is one independent roll: nothing here looks at past
// packs, the collection, or the other cards in the pack.
import { PACK_TYPES } from '../../data/odds.js';
import { CARDS } from '../../data/cards.js';
import { RACES } from '../../data/races.js';
import { keyFor } from './copies.js';

export const RARITY_ORDER = Object.keys(PACK_TYPES.standard.odds);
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

/** Every race is equally likely, whoever is playing. */
export function randomRace(random = secureRandom) {
  const races = Object.keys(RACES);
  return races[Math.floor(random() * races.length)];
}

export const oddsFor = (type) => PACK_TYPES[type].odds;

/** The chance of a rarity on each card of a pack, as in "1 in 1,000". */
export const oneIn = (type, rarity) => `1 in ${Math.round(1 / oddsFor(type)[rarity]).toLocaleString('en-US')}`;

export function rollRarity(odds, random) {
  let at = random(), likely = null;
  for (const rarity of [...RARITY_ORDER].reverse()) {
    if (!odds[rarity]) continue; // never in this pack
    at -= odds[rarity];
    if (at < 0) return rarity;
    likely = rarity;
  }
  // Only rounding errors in the sum can reach this.
  return likely;
}

export function rollCard(odds, random) {
  const pool = POOLS[rollRarity(odds, random)];
  return keyFor(pool[Math.floor(random() * pool.length)].id, randomRace(random));
}

export function rollPack(type, random = secureRandom) {
  const odds = oddsFor(type);
  return Array.from({ length: PACK_TYPES[type].size }, () => rollCard(odds, random));
}
