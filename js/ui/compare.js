// What a card would change if equipped, shown before the player commits.
import { CARD_BY_ID } from '../../data/cards.js';
import { PART_MULTIPLIER } from '../../data/balance.js';
import { SLOT_NAMES } from '../../data/theme.js';
import { abilityPowerIn, equipTarget, findEquipped, statsAt, swapsBack } from '../core/game.js';
import { el } from './card.js';

function change(label, before, after, prefix = '') {
  const better = Math.sign(after - before);
  const row = el('div', `change ${['is-worse', '', 'is-better'][better + 1]}`,
    el('dt', '', label),
    el('dd', '', `${prefix}${before} → ${prefix}${after}`, better ? el('span', 'change__mark', better > 0 ? ' ▲' : ' ▼') : null));
  return row;
}

/** Without a target, this is about the place "Equip now" would choose. */
export function comparison(state, id, chosen) {
  const card = CARD_BY_ID.get(id);
  const now = findEquipped(state, id);
  if (now && !chosen) return { equipped: true, node: el('p', 'compare__title', `Equipped: ${SLOT_NAMES[now.slot].toLowerCase()}`) };
  const target = chosen ?? equipTarget(state, id);
  const old = target.replaces ? CARD_BY_ID.get(target.replaces) : null;
  const list = el('dl', 'changes');
  if (card.kind === 'part') {
    const before = statsAt(old, state.cards[old.id]), after = statsAt(card, state.cards[id]);
    for (const [k, label] of [['health', 'Health'], ['attack', 'Attack'], ['defense', 'Defense'], ['speed', 'Speed']]) list.append(change(label, before[k], after[k]));
    list.append(change('Abilities', PART_MULTIPLIER[old.rarity], PART_MULTIPLIER[card.rarity], '×'));
  } else {
    list.append(change('Power', old ? abilityPowerIn(state, old.id, target.slot) : 0, abilityPowerIn(state, id, target.slot)));
    if (old) list.append(change('Cooldown', old.cooldown, card.cooldown));
    // A longer cooldown is the worse direction.
    const cooldown = list.children[1];
    if (cooldown && old.cooldown !== card.cooldown) {
      cooldown.className = `change ${card.cooldown < old.cooldown ? 'is-better' : 'is-worse'}`;
    }
  }
  const where = SLOT_NAMES[target.slot].toLowerCase();
  let title = old ? `Replaces ${old.name} (${where})` : `Goes in a free ${where} space`;
  if (now) {
    const back = swapsBack(state, id, target);
    const from = SLOT_NAMES[now.slot].toLowerCase();
    title = back ? `Swaps places with ${old.name} (${from})` : `Moves here from ${from}${old ? `, replacing ${old.name}` : ''}`;
  }
  return { equipped: false, target, node: el('div', 'compare', el('p', 'compare__title', title), list) };
}
