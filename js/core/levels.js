// The game level. It goes up once every opponent has been beaten often enough with every
// race and enough different cards have been found. The opponents are then matched to how
// strong the player has become.
//
// Everything here is measured with strengthOf, for the player and the opponents
// alike, so a level is as hard for a player with few cards as for one with many.
import { CARDS_NEEDED, FULL_BATTLE_SHARDS, LEVEL_REWARD, WINS_EACH } from '../../data/balance.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { firstBuild } from './fighter.js';
import { bestStrength, foeStrength } from './strength.js';

const races = Object.keys(RACES);
export const WINS_PER_LEVEL = OPPONENTS.length * races.length * WINS_EACH;

/** Wins over an opponent with a race on this level. More than WINS_EACH are not counted. */
export const timesBeaten = (state, foeId, race = state.race) => state.beaten[race]?.[foeId] ?? 0;
export const winsThisLevel = (state) => OPPONENTS.reduce((sum, foe) => sum + races.reduce((n, race) => n + timesBeaten(state, foe.id, race), 0), 0);
/** How many different cards have to be found to finish a level. */
export const cardsNeeded = (level) => CARDS_NEEDED[Math.min(level, CARDS_NEEDED.length) - 1];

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
export const healthScale = (rival) => Math.max(1, Math.round(Math.sqrt(rival / 260) * 20) / 20);

/** The shards a battle fought to the end pays. They grow with the level. */
export const shardsFor = ({ reward }, level, won) => Math.round((FULL_BATTLE_SHARDS + (won ? reward.shards : 0)) * (1 + LEVEL_REWARD * (level - 1)));

/** Notes a win with the player's race. Returns true if it was the last one needed with it. */
export function recordWin(state, foeId) {
  const wins = timesBeaten(state, foeId) + 1;
  if (wins > WINS_EACH) return false;
  (state.beaten[state.race] ??= {})[foeId] = wins;
  return wins === WINS_EACH;
}

/** Starts the next level if this one has nothing left to do. Returns whether it did. */
export function levelUp(state) {
  if (winsThisLevel(state) < WINS_PER_LEVEL || state.found.length < cardsNeeded(state.level)) return false;
  state.level += 1;
  state.beaten = {};
  // Never lower than before, so selling cards does not make opponents weaker.
  state.rival = Math.min(MAX_RIVAL, Math.max(state.rival, Math.round(allRaceStrength(state))));
  return true;
}
