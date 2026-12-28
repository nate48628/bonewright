import { openPack } from '../js/core/game.js';

export const memoryStorage = (limit = Infinity) => {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) {
      if (v.length > limit) throw new Error('QuotaExceededError');
      data.set(k, String(v));
    },
  };
};
/** Opens one pack without paying for it, and closes it again. Returns its cards. */
export function gift(state, options, type = 'standard') {
  state.packs[type] += 1;
  const { cards } = openPack(state, type, options);
  state.reveal = null;
  return cards;
}
/** Repeatable random numbers, so a failing test fails the same way twice. */
export const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
