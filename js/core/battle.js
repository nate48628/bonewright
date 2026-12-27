// Battle rules. Nothing here is random: the damage shown is the damage dealt.
//
// Only what changes is kept in state.battle. Both fighters are worked out again
// from the cards, so a saved battle stays small and cannot disagree with them.
import { BASIC_ATTACK, LOSS_SHARDS, PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { cardOf, keyFor, raceOf } from './copies.js';
import { randomRace } from './packs.js';
import { matchup, powerAt, statsAt, totalStats } from './game.js';

export const SIDES = ['you', 'foe'];
export const otherSide = (side) => (side === 'you' ? 'foe' : 'you');
const DAMAGE_OVER_TIME = ['poison', 'burn', 'bleed'];
// These wear off after their holder's own turn. The rest wear off after the
// other side's turn, so each helps for as many turns as its card says.
const OWN_TURN = [...DAMAGE_OVER_TIME, 'weaken'];

export const foeById = (id) => OPPONENTS.find((o) => o.id === id);

/**
 * An opponent's cards as copies: the first `attuned` ones match its race. The same
 * cards match whichever race it is, so its stats never give the race away.
 */
export function foeLoadout(foe, race) {
  const races = Object.keys(RACES);
  let n = 0;
  const attune = (id) => {
    const other = races[(races.indexOf(race) + 1 + (n % (races.length - 1))) % races.length];
    return keyFor(id, n++ < foe.attuned ? race : other);
  };
  return Object.fromEntries(SLOTS.map((slot) => {
    const [part, ...abilities] = foe.loadout[slot].map(attune);
    return [slot, { part, abilities }];
  }));
}

function fighter(loadout, race, levelOf) {
  const matched = (key) => raceOf(key) === race;
  const moves = SLOTS.flatMap((slot) => {
    const part = cardOf(loadout[slot].part);
    return loadout[slot].abilities.filter(Boolean).map((key) => {
      const card = cardOf(key);
      return { key, slot, name: card.name, power: powerAt(card, levelOf(key), matched(key)) * PART_MULTIPLIER[part.rarity], cooldown: card.cooldown, effect: card.effect };
    });
  });
  moves.push({ key: null, slot: 'arms', ...BASIC_ATTACK, cooldown: 0, effect: null });
  const stats = totalStats(SLOTS.map((slot) => statsAt(cardOf(loadout[slot].part), levelOf(loadout[slot].part), matched(loadout[slot].part))));
  return { race, stats, moves, maxHp: Math.round(stats.health) };
}
export const foeFighter = (foe, race) => fighter(foeLoadout(foe, race), race, () => foe.cardLevel);
export const yourFighter = (state) => fighter(state.loadout, state.race, (key) => state.cards[key] ?? 1);
export const fighters = (state) => ({ you: yourFighter(state), foe: foeFighter(foeById(state.battle.foe), state.battle.race) });

/** A fighter's stats right now, with effects counted. */
export function statsNow(battle, all, side) {
  const { attack, defense, speed } = all[side].stats;
  const sum = (type) => battle.effects[side].filter((e) => e.type === type).reduce((n, e) => n + e.amount, 0);
  return {
    attack: Math.max(0, attack - sum('weaken')),
    defense: Math.max(0, defense - sum('sunder') + sum('guard')),
    speed: Math.max(0, speed - sum('slow')),
  };
}

export function damageOf(battle, all, side, move) {
  const to = otherSide(side);
  const { attack } = statsNow(battle, all, side), { defense } = statsNow(battle, all, to);
  return Math.max(1, Math.round(move.power * matchup(all[side].race, all[to].race) * (1 + attack / 100) * (100 / (100 + defense))));
}

/** The faster side goes first each round. The player wins ties. */
const faster = (battle, all) => (statsNow(battle, all, 'foe').speed > statsNow(battle, all, 'you').speed ? 'foe' : 'you');

/** The opponent's race is drawn here, so nobody can know it before the fight. */
export function startBattle(state, foeId, race = randomRace()) {
  const foe = foeById(foeId);
  if (!foe || state.battle || state.reveal || !state.race) return false;
  state.battle = { foe: foeId, race, round: 1, turn: 'you', second: false, hp: {}, wait: {}, effects: { you: [], foe: [] }, result: null };
  const { battle } = state, all = fighters(state);
  for (const side of SIDES) {
    battle.hp[side] = all[side].maxHp;
    battle.wait[side] = all[side].moves.map(() => 0);
  }
  battle.turn = faster(battle, all);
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
 * false if the move cannot be used.
 */
export function act(state, index) {
  const { battle } = state;
  if (!battle || battle.result) return false;
  const all = fighters(state), side = battle.turn, to = otherSide(side), move = all[side].moves[index];
  if (!move || battle.wait[side][index] > 0) return false;
  const events = [];
  const damage = Math.min(battle.hp[to], damageOf(battle, all, side, move));
  battle.hp[to] -= damage;
  events.push({ type: 'hit', side, to, index, amount: damage });
  if (move.effect) {
    const [type, amount, turns] = move.effect;
    if (type === 'heal') {
      const healed = Math.min(all[side].maxHp - battle.hp[side], Math.round((damage * amount) / 100));
      battle.hp[side] += healed;
      if (healed) events.push({ type: 'heal', to: side, amount: healed });
    } else if (battle.hp[to] > 0) {
      const holder = type === 'guard' ? side : to;
      addEffect(battle, holder, [type, amount, turns]);
      events.push({ type: 'effect', to: holder, effect: type });
    }
  }
  if (battle.hp[to] > 0) {
    // Damage over time lands at the end of its holder's turn.
    for (const e of battle.effects[side]) {
      if (!DAMAGE_OVER_TIME.includes(e.type) || battle.hp[side] === 0) continue;
      const tick = Math.min(battle.hp[side], Math.round(e.amount / e.turns));
      e.amount -= tick;
      battle.hp[side] -= tick;
      events.push({ type: e.type, to: side, amount: tick });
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

  if (battle.hp.you === 0 || battle.hp.foe === 0) finish(state, battle.hp.foe === 0);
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

/** Pays at once, so closing the game on the last hit loses nothing. */
function finish(state, won) {
  const { battle } = state, foe = foeById(battle.foe);
  battle.result = won ? 'won' : 'lost';
  state.shards += won ? foe.reward.shards : LOSS_SHARDS;
  if (won) {
    for (const [type, n] of Object.entries(foe.reward.packs)) state.packs[type] += n;
    state.wins[foe.id] = (state.wins[foe.id] ?? 0) + 1;
  }
}

/** Leaves the result screen, or gives up, which pays nothing. */
export function leaveBattle(state) {
  if (!state.battle) return false;
  state.battle = null;
  return true;
}

/** What an opponent does: finish the fight if it can, else the most useful move. */
export function chooseMove(battle, all, side = 'foe') {
  const to = otherSide(side);
  const has = (who, type, amount) => battle.effects[who].some((e) => e.type === type && e.amount >= amount);
  const best = (who) => Math.max(...all[who].moves.map((m, i) => (battle.wait[who][i] ? 0 : damageOf(battle, all, who, m))));
  let pick = -1, top = -1;
  all[side].moves.forEach((move, i) => {
    if (battle.wait[side][i]) return;
    const damage = damageOf(battle, all, side, move);
    let worth = damage >= battle.hp[to] ? 10_000 : damage;
    if (worth < 10_000 && move.effect) {
      const [type, amount, turns] = move.effect;
      if (type === 'heal') worth += Math.min(all[side].maxHp - battle.hp[side], (damage * amount) / 100);
      else if (!has(type === 'guard' ? side : to, type, amount)) {
        const share = Math.min(0.5, amount / 100);
        if (DAMAGE_OVER_TIME.includes(type)) worth += amount * 0.9;
        if (type === 'weaken' || type === 'guard') worth += best(to) * share * turns;
        if (type === 'sunder') worth += best(side) * share * turns;
        if (type === 'slow') {
          const mine = statsNow(battle, all, side).speed, theirs = statsNow(battle, all, to).speed;
          // Moving first only pays once somebody is about to fall.
          const closing = battle.hp[to] <= 2 * best(side) || battle.hp[side] <= 2 * best(to);
          if (theirs >= mine && theirs - amount < mine) worth += best(to) * (closing ? 0.5 : 0.1);
        }
      }
    }
    // A long cooldown is a small cost, which settles close calls.
    worth -= move.cooldown * 0.5;
    if (worth > top) [pick, top] = [i, worth];
  });
  return pick;
}
