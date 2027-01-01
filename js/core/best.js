// Fills every space with the best cards owned, either of the player's race first or
// of any race. Used by the two buttons on the Character screen.
import { ABILITIES_PER_PART, ATTUNED, PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { baseOf, cardOf } from './copies.js';
import { yourFighter } from './fighter.js';
import { abilityWorth, isMatched, levelScale, OWN_SPACE, partStats } from './game.js';
import { strengthOf } from './strength.js';

const MATCHED = 1e6; // a card of the player's race always comes before any other

/** How good a body part is: its rarity first, since that multiplies abilities. */
export function partWorth(state, key) {
  const { health, attack, defense, speed } = partStats(state, key);
  return PART_MULTIPLIER[cardOf(key).rarity] * 60 + health + attack * 1.5 + defense + speed * 0.5;
}

/**
 * Gives each row a different column so that the total worth is as high as it can
 * be (the Hungarian method). There must be at least as many columns as rows.
 */
function assign(worth) {
  const rows = worth.length, columns = worth[0].length;
  const u = Array(rows + 1).fill(0), v = Array(columns + 1).fill(0), row = Array(columns + 1).fill(0);
  for (let r = 1; r <= rows; r++) {
    const least = Array(columns + 1).fill(Infinity), done = Array(columns + 1).fill(false), from = Array(columns + 1).fill(0);
    let at = 0;
    row[0] = r;
    do {
      done[at] = true;
      let step = Infinity, next = 0;
      for (let c = 1; c <= columns; c++) {
        if (done[c]) continue;
        const cost = -worth[row[at] - 1][c - 1] - u[row[at]] - v[c];
        if (cost < least[c]) [least[c], from[c]] = [cost, at];
        if (least[c] < step) [step, next] = [least[c], c];
      }
      for (let c = 0; c <= columns; c++) {
        if (done[c]) {
          u[row[c]] += step;
          v[c] -= step;
        } else least[c] -= step;
      }
      at = next;
    } while (row[at]);
    for (; at; at = from[at]) row[at] = row[from[at]];
  }
  const picks = Array(rows);
  for (let c = 1; c <= columns; c++) if (row[c]) picks[row[c] - 1] = c - 1;
  return picks;
}

/**
 * The best loadout from the cards owned. With raceFirst, cards attuned to the
 * player's race come first and others only fill what is left. Without it, only
 * strength counts, and that already includes the bonus for a matching race.
 */
export function bestLoadout(state, raceFirst = true) {
  const keys = Object.keys(state.cards);
  const rank = (key, worth) => worth + (raceFirst && isMatched(state, key) ? MATCHED : 0);
  const parts = Object.fromEntries(SLOTS.map((slot) => {
    const all = keys.filter((key) => cardOf(key).slot === slot);
    return [slot, all.sort((a, b) => rank(b, partWorth(state, b)) - rank(a, partWorth(state, a)) || a.localeCompare(b))[0] ?? state.loadout[slot].part];
  }));
  // Only one copy of a card can be equipped, so keep the best one of each.
  const copies = new Map();
  for (const key of keys.filter((k) => cardOf(k).kind === 'ability').sort()) {
    const old = copies.get(baseOf(key));
    if (!old || rank(key, abilityWorth(state, key)) > rank(old, abilityWorth(state, old))) copies.set(baseOf(key), key);
  }
  const abilities = [...copies.values()];
  const spaces = SLOTS.flatMap((slot) => Array(ABILITIES_PER_PART).fill(slot));
  // The empty columns at the end let a space stay empty if nothing fits it.
  const picks = assign(spaces.map((slot) => [
    ...abilities.map((key) => (cardOf(key).slots.includes(slot) ? rank(key, abilityWorth(state, key) * PART_MULTIPLIER[cardOf(parts[slot]).rarity]) : -MATCHED * 100)),
    ...spaces.map(() => 0),
  ]));
  const chosen = picks.map((i) => abilities[i] ?? null);
  return Object.fromEntries(SLOTS.map((slot, i) => {
    const mine = chosen.slice(i * ABILITIES_PER_PART, (i + 1) * ABILITIES_PER_PART);
    return [slot, { part: parts[slot], abilities: [...mine.filter(Boolean), ...mine.filter((x) => !x)] }];
  }));
}

/** Whether two loadouts hold the same cards, in any order within a body part. */
export const sameLoadout = (a, b) => SLOTS.every((slot) => a[slot].part === b[slot].part && [...a[slot].abilities].sort().join() === [...b[slot].abilities].sort().join());

/** The best permanent passive owned, or null. Both kinds are worth the same. */
export function bestPassive(state, raceFirst = true) {
  const worth = (key) => levelScale(state.cards[key]) * (isMatched(state, key) ? ATTUNED + (raceFirst ? MATCHED : 0) : 1);
  const all = Object.keys(state.cards).filter((key) => cardOf(key).kind === 'passive');
  return all.sort((a, b) => worth(b) - worth(a) || (b === state.passive) - (a === state.passive) || a.localeCompare(b))[0] ?? null;
}

/** The companion that makes this loadout the strongest, or null if none is owned. */
export function bestCompanion(state, loadout, raceFirst = true) {
  const worth = (companion) => strengthOf(yourFighter({ ...state, loadout, companion, passive: null })) + (raceFirst && isMatched(state, companion) ? MATCHED : 0);
  const all = Object.keys(state.cards).filter((key) => cardOf(key).kind === 'companion').map((key) => [key, worth(key)]);
  return all.sort(([a, x], [b, y]) => y - x || (b === state.companion) - (a === state.companion) || a.localeCompare(b))[0]?.[0] ?? null;
}

/** Everything a player can equip: the loadout, the companion and the passive. */
export function bestBuild(state, raceFirst = true) {
  const loadout = bestLoadout(state, raceFirst);
  return { loadout, companion: bestCompanion(state, loadout, raceFirst), passive: bestPassive(state, raceFirst) };
}
export const buildOf = ({ loadout, companion, passive }) => ({ loadout, companion, passive });
export const sameBuild = (a, b) => OWN_SPACE.every((space) => a[space] === b[space]) && sameLoadout(a.loadout, b.loadout);

/** Equips the best cards. Returns false if they already are. */
export function equipBest(state, raceFirst = true) {
  const best = bestBuild(state, raceFirst);
  if (sameBuild(best, state)) return false;
  Object.assign(state, best);
  return true;
}
