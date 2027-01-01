// Battle rules. The damage shown is the damage dealt, except for a rare critical hit,
// which is the only thing left to chance once a fight has begun.
//
// Only what changes is kept in state.battle. Both fighters are worked out again
// from the cards, so a saved battle stays small and cannot disagree with them.
import { CRIT_DAMAGE } from '../../data/balance.js';
import { SHARE_OF_HIT } from '../../data/effects.js';
import { OPPONENTS } from '../../data/opponents.js';
import { foeFighter, yourFighter } from './fighter.js';
import { foeBuild, healthScale, levelUp, recordWin, shardsFor, timesBeaten } from './levels.js';
import { randomRace, secureRandom } from './packs.js';
import { matchup } from './game.js';

export const SIDES = ['you', 'foe'];
export const otherSide = (side) => (side === 'you' ? 'foe' : 'you');
const DAMAGE_OVER_TIME = ['poison', 'burn', 'bleed'];
// These wear off after their holder's own turn. The rest wear off after the
// other side's turn, so each helps for as many turns as its card says.
const OWN_TURN = [...DAMAGE_OVER_TIME, 'weaken'];

export const foeById = (id) => OPPONENTS.find((o) => o.id === id);

export function fighters(state) {
  const { foe, race, rival } = state.battle;
  const all = { you: yourFighter(state), foe: foeFighter(foeById(foe), race, foeBuild(foeById(foe), rival)) };
  for (const side of SIDES) all[side].maxHp = Math.round(all[side].stats.health * healthScale(rival));
  return all;
}

/** A fighter's stats right now, with effects counted. They can fall below 0, so every effect counts in full. */
export function statsNow(battle, all, side) {
  const { attack, defense, speed } = all[side].stats;
  const sum = (type) => battle.effects[side].filter((e) => e.type === type).reduce((n, e) => n + e.amount, 0);
  return { attack: attack - sum('weaken'), defense: defense - sum('sunder') + sum('guard'), speed: speed - sum('slow') };
}

/** How strong a permanent passive of this type is on a fighter, or 0. */
const passiveOf = ({ passive }, type) => (passive?.[0] === type ? passive[1] : 0);

export function damageOf(battle, all, side, move) {
  const to = otherSide(side);
  const { attack } = statsNow(battle, all, side), { defense } = statsNow(battle, all, to);
  return Math.max(1, Math.round(move.power * matchup(all[side].race, all[to].race) * (1 + attack / 100) * (100 / (100 + defense)) * (1 + passiveOf(all[side], 'might') / 100)));
}

/** How much a critical hit of this damage deals. */
export const critOf = (damage) => Math.round(damage * CRIT_DAMAGE);

/** What a move's effect does after a hit of this damage: [type, amount, turns], or null. */
export function effectOf({ effect }, damage) {
  if (!effect || !SHARE_OF_HIT.includes(effect[0])) return effect;
  const [type, percent, turns] = effect;
  return [type, Math.max(1, Math.round((damage * percent) / 100)), turns];
}

/** The faster side goes first each round. The player wins ties, unless ties says otherwise. */
function faster(battle, all) {
  const lead = statsNow(battle, all, 'you').speed - statsNow(battle, all, 'foe').speed;
  return lead > 0 || (lead === 0 && battle.ties !== 'foe') ? 'you' : 'foe';
}

/** Whether this side's companion strikes after its turn in this round. */
export const companionActs = ({ round }, { companion }) => Boolean(companion) && round % companion.every === 0;

/** In how many rounds it strikes: 0 is with this side's next turn. */
export function companionWaits({ round, second, turn }, { companion }, side) {
  const next = second && turn !== side ? round + 1 : round; // it has already had its turn in this round
  return (companion.every - (next % companion.every)) % companion.every;
}

/** What changes in a fight, as it is before the first turn. */
export function begin(battle, all) {
  Object.assign(battle, { round: 1, turn: 'you', second: false, hp: {}, wait: {}, effects: { you: [], foe: [] }, result: null });
  for (const side of SIDES) {
    battle.hp[side] = all[side].maxHp;
    battle.wait[side] = all[side].moves.map(() => 0);
  }
  battle.turn = faster(battle, all);
  return battle;
}

/** The opponent's race is drawn here, so nobody can know it before the fight. */
export function startBattle(state, foeId, race = randomRace()) {
  const foe = foeById(foeId);
  if (!foe || state.battle || state.reveal || !state.race) return false;
  // before is how many wins over it this level already counts with the player's race.
  state.battle = { foe: foeId, race, level: state.level, rival: state.rival, before: timesBeaten(state, foeId) };
  begin(state.battle, fighters(state));
  return true;
}

function addEffect(battle, side, [type, amount, turns]) {
  const mine = battle.effects[side], old = mine.find((e) => e.type === type);
  // The same effect does not stack. The stronger one stays, or a tie starts over.
  if (old && old.amount > amount) return;
  if (old) mine.splice(mine.indexOf(old), 1);
  mine.push({ type, amount, turns, fresh: true });
}

/**
 * One turn: the side to move uses a move. Returns what happened, in order, or
 * false if the move cannot be used. Used as it is when two players fight, and through
 * act() against the game's own opponents.
 */
export function takeTurn(battle, all, index, random) {
  if (battle.result) return false;
  const side = battle.turn, to = otherSide(side), move = all[side].moves[index];
  if (!move || battle.wait[side][index] > 0) return false;
  const events = [];
  /** Takes the damage of a hit, and does what its effect says. */
  const land = (by, full, event) => {
    const damage = Math.min(battle.hp[to], full);
    battle.hp[to] -= damage;
    events.push({ ...event, side, to, amount: damage });
    if (!by.effect) return;
    const [type, amount, turns] = effectOf(by, damage);
    if (type === 'heal') {
      const healed = Math.min(all[side].maxHp - battle.hp[side], amount);
      battle.hp[side] += healed;
      if (healed) events.push({ type: 'heal', to: side, amount: healed });
    } else if (battle.hp[to] > 0) {
      const holder = type === 'guard' ? side : to;
      addEffect(battle, holder, [type, amount, turns]);
      events.push({ type: 'effect', to: holder, effect: type, amount });
    }
  };
  const critical = random() < move.crit, full = damageOf(battle, all, side, move);
  land(move, critical ? critOf(full) : full, { type: 'hit', index, critical });
  // The companion joins in. It is never critical, so nothing about it is left to chance.
  const { companion } = all[side];
  if (battle.hp[to] > 0 && companionActs(battle, all[side])) land(companion, damageOf(battle, all, side, companion), { type: 'companion' });
  if (battle.hp[to] > 0) {
    // Damage over time lands at the end of its holder's turn.
    for (const e of battle.effects[side]) {
      if (!DAMAGE_OVER_TIME.includes(e.type) || battle.hp[side] === 0) continue;
      const tick = Math.min(battle.hp[side], Math.round(e.amount / e.turns));
      e.amount -= tick;
      battle.hp[side] -= tick;
      events.push({ type: e.type, to: side, amount: tick });
    }
    // A healing passive works at the end of every one of its holder's turns.
    const mended = battle.hp[side] && Math.min(all[side].maxHp - battle.hp[side], Math.round((all[side].maxHp * passiveOf(all[side], 'mend')) / 100));
    if (mended) {
      battle.hp[side] += mended;
      events.push({ type: 'mend', to: side, amount: mended });
    }
    const wear = (holder, own) => {
      battle.effects[holder] = battle.effects[holder].filter((e) => {
        if (OWN_TURN.includes(e.type) === own && !e.fresh) e.turns -= 1;
        return e.turns > 0;
      });
    };
    wear(side, true);
    wear(to, false);
  }
  for (const s of SIDES) for (const e of battle.effects[s]) delete e.fresh;
  battle.wait[side] = battle.wait[side].map((n, i) => (i === index ? move.cooldown : Math.max(0, n - 1)));

  if (battle.hp.foe === 0) battle.result = 'won';
  else if (battle.hp.you === 0) battle.result = 'lost';
  else if (battle.second) {
    battle.round += 1;
    battle.second = false;
    battle.turn = faster(battle, all);
  } else {
    battle.second = true;
    battle.turn = to;
  }
  return events;
}

/**
 * One turn against an opponent of the game. Whether it is a critical hit is rolled here,
 * so it is saved with the turn before anything is shown.
 */
export function act(state, index, random = secureRandom) {
  if (!state.battle) return false;
  const events = takeTurn(state.battle, fighters(state), index, random);
  if (events && state.battle.result) finish(state);
  return events;
}

/** Pays at once, so closing the game on the last hit loses nothing. */
function finish(state) {
  const { battle } = state, foe = foeById(battle.foe), won = battle.result === 'won';
  state.shards += shardsFor(foe, battle.level, won);
  if (!won) return;
  state.wins[foe.id] = (state.wins[foe.id] ?? 0) + 1;
  if (recordWin(state, foe.id)) for (const [type, n] of Object.entries(foe.reward.packs)) state.packs[type] += n;
  levelUp(state);
}

/** Leaves the result screen, or gives up, which costs and pays nothing. */
export function leaveBattle(state) {
  if (!state.battle) return false;
  state.battle = null;
  return true;
}

/**
 * What an opponent does: finish the fight if it can, else the most useful move. Everything a
 * move does is counted in health, its own that is saved or the other side's that is lost.
 */
export function chooseMove(battle, all, side = 'foe') {
  const to = otherSide(side);
  /** The biggest hit a side could make now, also with other effects than there are. */
  const biggest = (who, effects = battle.effects) => Math.max(...all[who].moves.map((m, i) => (battle.wait[who][i] ? 0 : damageOf({ effects }, all, who, m))));
  const mine = biggest(side), theirs = biggest(to);
  // What the companion adds this turn, whichever move it is.
  const helped = companionActs(battle, all[side]) ? damageOf(battle, all, side, all[side].companion) : 0;
  const worthOf = ([type, amount, turns], left) => {
    if (type === 'heal') return Math.min(all[side].maxHp - battle.hp[side], amount);
    const holder = type === 'guard' ? side : to, old = battle.effects[holder].find((e) => e.type === type);
    if (old && old.amount > amount) return 0;
    if (DAMAGE_OVER_TIME.includes(type)) return Math.min(left, amount) - Math.min(left, old?.amount ?? 0);
    if (type === 'slow') {
      // Moving first only pays once somebody is about to fall.
      const closing = battle.hp[to] <= 2 * mine || battle.hp[side] <= 2 * theirs;
      const lead = statsNow(battle, all, to).speed - statsNow(battle, all, side).speed;
      return lead >= 0 && lead < amount && closing ? theirs : 0;
    }
    const after = { ...battle.effects, [holder]: [...battle.effects[holder].filter((e) => e !== old), { type, amount, turns }] };
    return (type === 'sunder' ? biggest(side, after) - mine : theirs - biggest(to, after)) * turns;
  };
  let pick = -1, top = -Infinity;
  all[side].moves.forEach((move, i) => {
    if (battle.wait[side][i]) return;
    const damage = damageOf(battle, all, side, move), left = battle.hp[to] - damage - helped;
    // A long cooldown is a small cost, which settles close calls.
    const worth = (left <= 0 ? 10_000 : damage + (move.effect ? worthOf(effectOf(move, damage), left) : 0)) - move.cooldown * 0.5;
    if (worth > top) [pick, top] = [i, worth];
  });
  return pick;
}
