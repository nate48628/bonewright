// Rolling packs. One roll decides whether a pack is a god pack, and then each card is one
// independent roll: nothing here looks at past packs, the collection, or the other cards in
// the pack.
import { GOD_PACK, PACK_TYPES } from '../../data/odds.js';
import { CARDS } from '../../data/cards.js';
import { RACES } from '../../data/races.js';
import { cardOf, keyFor } from './copies.js';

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

const inWords = (chance) => `1 in ${Math.round(1 / chance).toLocaleString('en-US')}`;
/** The chance of a rarity on each card of a pack, as in "1 in 1,000". */
export const oneIn = (type, rarity) => inWords(oddsFor(type)[rarity]);
/** The chance that a pack is a god pack. */
export const GOD_PACK_ONE_IN = inWords(GOD_PACK.chance);

/** The chance that one card of an ordinary pack is of this kind. */
export const kindOdds = (type, kind) => RARITY_ORDER.reduce((sum, r) => sum + (oddsFor(type)[r] * POOLS[r].filter((c) => c.kind === kind).length) / POOLS[r].length, 0);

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
  const god = random() < GOD_PACK.chance;
  const odds = (i) => (!god ? oddsFor(type) : i < GOD_PACK.legendaries ? { legendary: 1 } : GOD_PACK.odds);
  return Array.from({ length: PACK_TYPES[type].size }, (_, i) => rollCard(odds(i), random));
}

/**
 * Whether these are the cards of a god pack. What is in it says enough, so nothing else has to
 * be saved: an ordinary pack holds cards like these less than once in a million times.
 */
export function isGodPack(ids) {
  const count = (rarity) => ids.filter((id) => cardOf(id).rarity === rarity).length;
  return count('legendary') >= GOD_PACK.legendaries && Object.keys(GOD_PACK.odds).reduce((sum, r) => sum + count(r), 0) === ids.length;
}
/** The numbers of the god packs among packs opened together. */
export function godPacks({ cards }) {
  const packs = new Map();
  for (const { id, pack } of cards) packs.set(pack, [...(packs.get(pack) ?? []), id]);
  return [...packs].filter(([, ids]) => isGodPack(ids)).map(([pack]) => pack).sort((a, b) => a - b);
}
