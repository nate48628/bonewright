// What a card would change if equipped, shown before the player commits.
import { PART_MULTIPLIER } from '../../data/balance.js';
import { PASSIVES } from '../../data/effects.js';
import { PLACE_NAMES, SLOT_NAMES } from '../../data/theme.js';
import { RACES } from '../../data/races.js';
import { cardOf, raceOf } from '../core/copies.js';
import { abilityPowerIn, equip, equipTarget, findEquipped, isMatched, partStats, passiveAt, swapsBack } from '../core/game.js';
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

function comparePassives(state, id) {
  const old = state.passive;
  const amount = (key, type) => {
    const [kind, n] = key ? passiveAt(cardOf(key), state.cards[key], isMatched(state, key)) : [];
    return kind === type ? n : 0;
  };
  const rows = Object.entries(PASSIVES).filter(([type]) => amount(old, type) || amount(id, type)).map(([type, { compare }]) => change(compare, amount(old, type), amount(id, type), '', '%'));
  const title = !old ? 'Goes in your passive space' : cardOf(old) === cardOf(id) ? `Replaces the ${RACES[raceOf(old)].name} copy` : `Replaces ${cardOf(old).name}`;
  const target = { slot: 'passive', index: 0, replaces: old };
  return { equipped: false, target, node: el('div', 'compare', el('p', 'compare__title', title), el('dl', 'changes', ...rows), compareStrength(state, id, target)) };
}

/** Without a target, this is about the place "Equip now" would choose. */
export function comparison(state, id, chosen) {
  const card = cardOf(id);
  const place = findEquipped(state, id);
  const now = place?.key === id ? place : null;
  if (now && !chosen) return { equipped: true, node: el('p', 'compare__title', `Equipped: ${PLACE_NAMES[now.slot].toLowerCase()}`) };
  if (card.kind === 'passive') return comparePassives(state, id);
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
    if (old) list.append(change('Cooldown', old.cooldown, card.cooldown));
    // A longer cooldown is the worse direction.
    const cooldown = list.children[1];
    if (cooldown && old.cooldown !== card.cooldown) {
      cooldown.className = `change ${card.cooldown < old.cooldown ? 'is-better' : 'is-worse'}`;
    }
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
