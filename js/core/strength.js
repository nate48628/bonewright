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

// What a companion's effect adds to its hit, as a share of what its card says. It gets no time
// to run out at the end of a fight, and does not add up with the same effect of an ability.
const COUNTS = { poison: 0.5, burn: 0.5, bleed: 0.5, heal: 0.95 };

/**
 * What a companion is worth: its damage per turn, and how much harder its owner hits and how
 * much more it can take, because of a changed stat. The other side's stats are taken to be
 * like the owner's. Measured like effectWorth in game.js, and right to about 1% of strength.
 */
function helpOf({ companion, stats }) {
  const help = { damage: 0, harder: 1, tougher: 1 };
  if (!companion) return help;
  const { power, every, effect } = companion, [type, amount = 0, turns = 0] = effect ?? [];
  const changed = (stat) => 1 + (0.5 * Math.min(1, turns / every) * amount) / (100 + stat);
  if (type === 'sunder') help.harder = changed(stats.defense);
  else if (type === 'guard') help.tougher = changed(stats.defense);
  else if (type === 'weaken') help.tougher = changed(stats.attack);
  const share = type === 'slow' ? 0.15 : ((COUNTS[type] ?? 0) * amount) / 100;
  // Most fights end before the next strike of a slow one is due.
  help.damage = (power * (1 + share) * (1 + stats.attack / 100) * (1.3 - 0.1 * every)) / every;
  return help;
}

/**
 * Of two fighters, the one with the higher damage x toughness usually wins. The
 * square root makes a build that is twice as good at both count as twice as strong.
 */
export function strengthOf(fighter) {
  const [type, amount] = fighter.passive ?? [];
  const help = helpOf(fighter);
  const damage = (damagePerTurn(fighter) + help.damage) * help.harder * (type === 'might' ? 1 + amount / 100 : 1);
  const toughness = fighter.stats.health * (1 + fighter.stats.defense / 100) * help.tougher * (type === 'mend' ? 1 + (amount * ROUNDS) / 100 : 1);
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
