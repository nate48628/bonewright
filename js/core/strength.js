// One number for how good a build is in a fight, for the player and opponents.
import { CRIT_DAMAGE } from '../../data/balance.js';
import { bestBuild } from './best.js';
import { cardOf } from './copies.js';
import { foeFighter, yourFighter } from './fighter.js';
import { effectWorth } from './game.js';
import { RACES } from '../../data/races.js';

const TURNS = 8; // about as many turns as a hard fight gives a side
const ROUNDS = 5; // how often a healing passive helps in a usual one
const SCALE = 1.31; // a new player's build comes to 96, and one with every card at level 5 to about 900

/** Damage per turn, using the best ability that is ready each time. */
function damagePerTurn({ moves, stats }) {
  const worth = moves.map((m) => m.power * (1 + (m.effect ? effectWorth(cardOf(m.key)) : 0)) * (1 + stats.attack / 100) * (1 + m.crit * (CRIT_DAMAGE - 1)));
  const wait = moves.map(() => 0);
  let sum = 0;
  for (let turn = 0; turn < TURNS; turn++) {
    let pick = -1;
    moves.forEach((_, i) => {
      if (!wait[i] && (pick < 0 || worth[i] > worth[pick])) pick = i;
    });
    sum += worth[pick];
    moves.forEach((m, i) => (wait[i] = i === pick ? m.cooldown : Math.max(0, wait[i] - 1)));
  }
  return sum / TURNS;
}

/**
 * Of two fighters, the one with the higher damage x toughness usually wins. The
 * square root makes a build that is twice as good at both count as twice as strong.
 */
export function strengthOf(fighter) {
  const [type, amount] = fighter.passive ?? [];
  const damage = damagePerTurn(fighter) * (type === 'might' ? 1 + amount / 100 : 1);
  const toughness = fighter.stats.health * (1 + fighter.stats.defense / 100) * (type === 'mend' ? 1 + (amount * ROUNDS) / 100 : 1);
  return Math.round(SCALE * Math.sqrt(damage * toughness));
}

/** The strength of what the player has equipped now. */
export const yourStrength = (state) => strengthOf(yourFighter(state));

/** An opponent's average over every race it can turn out to be. */
export function foeStrength(foe, build) {
  const all = Object.keys(RACES).map((race) => strengthOf(foeFighter(foe, race, build)));
  return Math.round(all.reduce((a, b) => a + b) / all.length);
}

/** The strength of what a best button would give the player as another race. */
export function bestStrength(state, race, raceFirst = true) {
  const as = { ...state, race };
  return strengthOf(yourFighter({ ...as, ...bestBuild(as, raceFirst) }));
}
