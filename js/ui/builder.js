// The character builder: your race, your totals, four body slots, and a picker
// for each space that shows what would change before you equip.
import { CARDS, CARD_BY_ID } from '../../data/cards.js';
import { PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { RACES } from '../../data/races.js';
import { SLOT_NAMES } from '../../data/theme.js';
import { abilityPowerIn, equip, findEquipped, totalStats, unequip } from '../core/game.js';
import { RARITY_ORDER } from '../core/packs.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { createCard, describe, el, rarityOf } from './card.js';
import { comparison } from './compare.js';
import { openDetails } from './details.js';
import { button } from './dom.js';
import { emblem, losesTo } from './race.js';

export function statList(total) {
  return el('dl', 'totals', ...Object.entries(total).map(([k, v]) => el('div', '', el('dt', '', k[0].toUpperCase() + k.slice(1)), el('dd', '', String(v)))));
}

function cardButton(id, label, onClick) {
  const card = CARD_BY_ID.get(id);
  const b = button([createCard(card, 'thumb', { level: game.state.cards[id] }), el('span', 'thumb__level', label)], onClick, 'thumb');
  b.setAttribute('aria-label', `${card.name}, ${rarityOf(card).name}, ${describe(card)}, ${label}`);
  return b;
}

export function builder() {
  const { cards, loadout, race } = game.state;
  const rows = SLOTS.map((slot) => {
    const { part, abilities } = loadout[slot];
    const spaces = abilities.map((id, index) => {
      if (id) return cardButton(id, `Power ${abilityPowerIn(game.state, id, slot)}`, () => openPicker(slot, index));
      return button('Add ability', () => openPicker(slot, index), 'socket');
    });
    return el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), el('p', 'loadout__bonus', `Abilities here deal ×${PART_MULTIPLIER[CARD_BY_ID.get(part).rarity]}`), cardButton(part, `Level ${cards[part]}`, () => openPicker(slot, -1)), ...spaces);
  });
  return [
    ...(race ? [el('div', 'you', emblem(race), el('p', '', el('strong', '', RACES[race].name), el('span', '', `Beats ${RACES[RACES[race].beats].name}. Loses to ${RACES[losesTo(race)].name}.`)))] : []),
    statList(totalStats(SLOTS.map((s) => loadout[s].part), (id) => cards[id])),
    el('div', 'loadout', ...rows),
  ];
}

/** index -1 is the body part, 0 and 1 are its ability spaces. */
function openPicker(slot, index) {
  const isPart = index < 0;
  const here = () => (isPart ? game.state.loadout[slot].part : game.state.loadout[slot].abilities[index]);
  const fits = (c) => game.state.cards[c.id] && (isPart ? c.slot === slot : c.kind === 'ability' && c.slots.includes(slot));
  const worth = (c) => (isPart ? RARITY_ORDER.indexOf(c.rarity) * 1000 + Object.values(c.stats).reduce((a, b) => a + b) : abilityPowerIn(game.state, c.id, slot));
  const ids = CARDS.filter(fits).sort((a, b) => worth(b) - worth(a)).map((c) => c.id);
  let picked = here() ?? ids[0];
  const grid = el('div', 'grid'), info = el('div', 'info'), actions = el('div', 'actions');
  const label = (id) => {
    const now = findEquipped(game.state, id);
    if (id === here()) return 'Equipped';
    if (now) return now.slot === slot ? 'Other space' : `On ${SLOT_NAMES[now.slot].toLowerCase()}`;
    return isPart ? `Level ${game.state.cards[id]}` : `Power ${abilityPowerIn(game.state, id, slot)}`;
  };
  const dialog = el('dialog', 'full picker', el('h1', '', `${SLOT_NAMES[slot]} ${isPart ? 'part' : 'ability'}`), grid, info, actions);
  dialog.setAttribute('aria-label', `Choose a ${isPart ? 'body part' : 'ability'} for ${SLOT_NAMES[slot].toLowerCase()}`);

  const change = (action) => {
    if (!game.commit(action)) return;
    play('equip');
    dialog.close();
  };
  const show = () => {
    if (!picked) {
      info.replaceChildren(el('p', 'info__status', 'You have no ability that fits here yet.'));
      actions.replaceChildren(button('Back', () => dialog.close()));
      return;
    }
    for (const b of grid.children) b.setAttribute('aria-pressed', b.dataset.id === picked);
    const current = picked === here();
    const target = { slot, index, replaces: here() };
    info.replaceChildren(el('p', 'info__status', CARD_BY_ID.get(picked).name), current ? el('p', 'compare__title', 'Equipped here') : comparison(game.state, picked, target).node);
    const main = current && !isPart ? button('Remove', () => change((s) => unequip(s, slot, index)), 'button button--main') : button(current ? 'Equipped' : 'Equip', () => change((s) => equip(s, picked, target)), 'button button--main');
    main.disabled = current && isPart;
    actions.replaceChildren(button('Back', () => dialog.close()), button('View card', () => openDetails(picked, { equipping: false })), main);
  };
  grid.append(...ids.map((id) => {
    const b = cardButton(id, label(id), () => {
      picked = id;
      show();
    });
    b.dataset.id = id;
    return b;
  }));
  show();
  dialog.addEventListener('close', () => dialog.remove());
  document.querySelector('.app').append(dialog);
  dialog.showModal();
}
