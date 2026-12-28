// Works out a fighter, yours or an opponent, from its cards.
import { BASIC_ATTACK, CRIT_CHANCE, MAX_LEVEL, PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { RACES } from '../../data/races.js';
import { cardOf, keyFor, raceOf } from './copies.js';
import { passiveAt, powerAt, statsAt, totalStats } from './game.js';

/**
 * An opponent's cards as copies: the first `attuned` ones match its race. The same
 * cards match whichever race it is, so its stats never give the race away.
 */
export function foeLoadout(foe, race, cards = foe.loadouts[0]) {
  const races = Object.keys(RACES);
  let n = 0;
  const attune = (id) => {
    const other = races[(races.indexOf(race) + 1 + (n % (races.length - 1))) % races.length];
    return keyFor(id, n++ < foe.attuned ? race : other);
  };
  return Object.fromEntries(SLOTS.map((slot) => {
    const [part, ...abilities] = cards[slot].map(attune);
    return [slot, { part, abilities }];
  }));
}

function fighter({ loadout, passive = null }, race, levelOf) {
  const matched = (key) => raceOf(key) === race;
  const crit = (slot) => CRIT_CHANCE[cardOf(loadout[slot].part).rarity];
  const moves = SLOTS.flatMap((slot) => {
    const part = cardOf(loadout[slot].part);
    return loadout[slot].abilities.filter(Boolean).map((key) => {
      const card = cardOf(key);
      return { key, slot, name: card.name, power: powerAt(card, levelOf(key), matched(key)) * PART_MULTIPLIER[part.rarity], cooldown: card.cooldown, effect: card.effect, crit: crit(slot) };
    });
  });
  moves.push({ key: null, slot: 'arms', ...BASIC_ATTACK, cooldown: 0, effect: null, crit: crit('arms') });
  const stats = totalStats(SLOTS.map((slot) => statsAt(cardOf(loadout[slot].part), levelOf(loadout[slot].part), matched(loadout[slot].part))));
  return { race, stats, moves, passive: passive && passiveAt(cardOf(passive), levelOf(passive), matched(passive)) };
}
/** What an opponent has on level 1: which cards, and the level of all of them. */
export const firstBuild = (foe) => ({ cards: foe.loadouts[0], cardLevel: foe.cardLevel });
/** build is that, or a stronger one from foeBuild in levels.js. */
export function foeFighter(foe, race, { cards, cardLevel } = firstBuild(foe)) {
  const loadout = foeLoadout(foe, race, cards), made = fighter({ loadout }, race, () => cardLevel);
  // Its cards can pass the player's highest level, but its speed cannot follow, or
  // it would always go first.
  if (cardLevel > MAX_LEVEL) made.stats.speed = fighter({ loadout }, race, () => MAX_LEVEL).stats.speed;
  return made;
}
export const yourFighter = (state) => fighter(state, state.race, (key) => state.cards[key] ?? 1);
