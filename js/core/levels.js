// The game level. It goes up once every opponent has been beaten with every race,
// and the opponents are then matched to how strong the player has become.
//
// Everything here is measured with strengthOf, for the player and the opponents
// alike, so a level is as hard for a player with few cards as for one with many.
import { LEVEL_REWARD } from '../../data/balance.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { firstBuild } from './fighter.js';
import { bestStrength, foeStrength } from './strength.js';

const races = Object.keys(RACES);
export const WINS_PER_LEVEL = OPPONENTS.length * races.length;

/** Races the player has beaten an opponent with on this level. */
export const beatenWith = (state, foeId) => races.filter((race) => state.beaten[race]?.includes(foeId));
export const winsThisLevel = (state) => OPPONENTS.reduce((sum, foe) => sum + beatenWith(state, foe.id).length, 0);

/**
 * The player's strength over all five races. Each counts halfway between what the
 * two best buttons on the Character screen give, so a level is fair with either.
 */
export const allRaceStrength = (state) => races.reduce((sum, race) => sum + (bestStrength(state, race) + bestStrength(state, race, false)) / 2, 0) / races.length;

export const MAX_RIVAL = 5000; // far above what every card in the game can reach

const known = new Map();
/**
 * What an opponent fights with. On level 1 that is always the same. After that it
 * is matched to rival, the player's strength when the level began: it takes the
 * best of its loadouts that is not too strong for its share of that, and then the
 * level of its cards makes up the rest.
 */
export function foeBuild(foe, rival) {
  if (!rival) return firstBuild(foe);
  const id = `${foe.id} ${rival}`;
  if (!known.has(id)) {
    const target = Math.max(rival * foe.share, foeStrength(foe));
    const off = (build) => Math.abs(foeStrength(foe, build) - target);
    let build = firstBuild(foe);
    for (const cards of foe.loadouts.slice(1)) if (foeStrength(foe, { cards, cardLevel: 1 }) <= target * 1.03) build = { cards, cardLevel: 1 };
    for (let next = build; off(next) <= off(build); next = { ...next, cardLevel: next.cardLevel + 1 }) build = next;
    known.set(id, build);
  }
  return known.get(id);
}

/**
 * Stronger cards raise damage much more than health, so fights would get shorter
 * and shorter. Both sides have this much more health instead, which keeps them at
 * about five rounds without helping either.
 */
export const healthScale = (rival) => Math.max(1, Math.round(Math.sqrt(rival / 230) * 20) / 20);

/** What a win pays. It grows with the level. */
export function rewardOf({ reward }, level) {
  const times = 1 + LEVEL_REWARD * (level - 1);
  return { shards: Math.round(reward.shards * times), packs: Object.fromEntries(Object.entries(reward.packs).map(([type, n]) => [type, Math.round(n * times)])) };
}

/** Notes a win with the player's race. Returns true if it finished the level. */
export function recordWin(state, foeId) {
  const list = (state.beaten[state.race] ??= []);
  if (!list.includes(foeId)) list.push(foeId);
  if (winsThisLevel(state) < WINS_PER_LEVEL) return false;
  state.level += 1;
  state.beaten = {};
  // Never lower than before, so selling cards does not make opponents weaker.
  state.rival = Math.min(MAX_RIVAL, Math.max(state.rival, Math.round(allRaceStrength(state))));
  return true;
}
