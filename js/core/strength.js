// One number for how good a build is in a fight, shown on the race screen.
import { bestLoadout, effectWorth } from './best.js';
import { yourFighter } from './battle.js';

const TURNS = 8; // about as long as a fight lasts
const SCALE = 1.36; // makes a new player's build 100

/** Damage per turn, using the best ability that is ready each time. */
function damagePerTurn({ moves, stats }) {
  const worth = moves.map((m) => m.power * (1 + stats.attack / 100) + effectWorth(m.effect ?? undefined, m.power));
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
  const toughness = fighter.stats.health * (1 + fighter.stats.defense / 100);
  return Math.round(SCALE * Math.sqrt(damagePerTurn(fighter) * toughness));
}

/** The strength of what "Equip best" would give the player as another race. */
export function bestStrength(state, race) {
  const as = { ...state, race };
  return strengthOf(yourFighter({ ...as, loadout: bestLoadout(as) }));
}
