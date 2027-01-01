// What a card would change if equipped, shown before the player commits.
import { PART_MULTIPLIER } from '../../data/balance.js';
import { PASSIVES } from '../../data/effects.js';
import { PLACE_NAMES, SLOT_NAMES } from '../../data/theme.js';
import { RACES } from '../../data/races.js';
import { cardOf, raceOf } from '../core/copies.js';
import { abilityPowerIn, equip, equipTarget, findEquipped, isMatched, OWN_SPACE, partStats, passiveAt, powerAt, swapsBack } from '../core/game.js';
import { yourStrength } from '../core/strength.js';
import { critOdds, el } from './card.js';

const way = (before, after) => ['is-worse', '', 'is-better'][Math.sign(after - before) + 1];
const mark = (before, after) => (before === after ? null : el('span', 'change__mark', after > before ? ' ▲' : ' ▼'));

function change(label, before, after, prefix = '', suffix = '') {
  return el('div', `change ${way(before, after)}`,
    el('dt', '', label),
    el('dd', '', `${prefix}${before}${suffix} → ${prefix}${after}${suffix}`, mark(before, after)));
}

/** What it does to the whole build. Power alone says little about a card with an effect. */
function compareStrength(state, id, target, ...first) {
  const next = { ...state, loadout: structuredClone(state.loadout) };
  equip(next, id, target);
  const before = yourStrength(state), after = yourStrength(next);
  if (before === after && !target.replaces) return null; // one more choice, in a space that was empty
  return el('p', 'compare__title', ...first, 'Strength ', el('span', way(before, after), `${before} → ${after}`, mark(before, after)));
}

/** A number where less is better. */
function lessIsBetter(row, before, after) {
  if (before !== after) row.className = `change ${after < before ? 'is-better' : 'is-worse'}`;
  return row;
}

// What changes for each kind of card that has a space of its own.
const OWN_ROWS = {
  passive(state, old, id) {
    const amount = (key, type) => {
      const [kind, n] = key ? passiveAt(cardOf(key), state.cards[key], isMatched(state, key)) : [];
      return kind === type ? n : 0;
    };
    return Object.entries(PASSIVES).filter(([type]) => amount(old, type) || amount(id, type)).map(([type, { compare }]) => change(compare, amount(old, type), amount(id, type), '', '%'));
  },
  companion(state, old, id) {
    const power = (key) => (key ? powerAt(cardOf(key), state.cards[key], isMatched(state, key)) : 0), health = (key) => (key ? partStats(state, key).health : 0);
    const [before, after] = [old ?? id, id].map((key) => cardOf(key).every);
    return [change('Power', power(old), power(id)), lessIsBetter(change('Rounds apart', before, after), before, after), change('Health', health(old), health(id), '+')];
  },
};
function compareOwn(state, id) {
  const { kind } = cardOf(id), old = state[kind];
  const title = !old ? `Goes in your ${kind} space` : cardOf(old) === cardOf(id) ? `Replaces the ${RACES[raceOf(old)].name} copy` : `Replaces ${cardOf(old).name}`;
  const target = { slot: kind, index: 0, replaces: old };
  return { equipped: false, target, node: el('div', 'compare', el('p', 'compare__title', title), el('dl', 'changes', ...OWN_ROWS[kind](state, old, id)), compareStrength(state, id, target)) };
}

/** Without a target, this is about the place "Equip now" would choose. */
export function comparison(state, id, chosen) {
  const card = cardOf(id);
  const place = findEquipped(state, id);
  const now = place?.key === id ? place : null;
  if (now && !chosen) return { equipped: true, node: el('p', 'compare__title', `Equipped: ${PLACE_NAMES[now.slot].toLowerCase()}`) };
  if (OWN_SPACE.includes(card.kind)) return compareOwn(state, id);
  const target = chosen ?? equipTarget(state, id);
  const old = target.replaces ? cardOf(target.replaces) : null;
  const list = el('dl', 'changes');
  const crit = [];
  if (card.kind === 'part') {
    const before = partStats(state, target.replaces), after = partStats(state, id);
    for (const [k, label] of [['health', 'Health'], ['attack', 'Attack'], ['defense', 'Defense'], ['speed', 'Speed']]) list.append(change(label, before[k], after[k]));
    list.append(change('Abilities', PART_MULTIPLIER[old.rarity], PART_MULTIPLIER[card.rarity], '×'));
    if (old.rarity !== card.rarity) crit.push(`Critical ${critOdds(old)} → ${critOdds(card)} · `);
  } else {
    list.append(change('Power', old ? abilityPowerIn(state, target.replaces, target.slot) : 0, abilityPowerIn(state, id, target.slot)));
    if (old) list.append(lessIsBetter(change('Cooldown', old.cooldown, card.cooldown), old.cooldown, card.cooldown));
  }
  const where = SLOT_NAMES[target.slot].toLowerCase();
  const other = place && !now ? `the ${RACES[raceOf(place.key)].name} copy` : null;
  let title = old ? `Replaces ${old.name} (${where})` : `Goes in a free ${where} space`;
  if (other && place.slot === target.slot && place.index === target.index) title = `Replaces ${other} (${where})`;
  else if (other) title = `Replaces ${old ? `${old.name} and ` : ''}${other} (${SLOT_NAMES[place.slot].toLowerCase()})`;
  if (now) {
    const back = swapsBack(state, id, target);
    const from = SLOT_NAMES[now.slot].toLowerCase();
    title = back ? `Swaps places with ${old.name} (${from})` : `Moves here from ${from}${old ? `, replacing ${old.name}` : ''}`;
  }
  return { equipped: false, target, node: el('div', 'compare', el('p', 'compare__title', title), list, compareStrength(state, id, target, ...crit)) };
}
