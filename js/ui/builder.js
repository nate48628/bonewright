// The character builder: your race, your totals, four body slots, and a picker
// for each space that shows what would change before you equip.
import { PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { RACES } from '../../data/races.js';
import { SLOT_NAMES } from '../../data/theme.js';
import { bestLoadout, equipBest, sameLoadout } from '../core/best.js';
import { cardOf, raceOf } from '../core/copies.js';
import { abilityPowerIn, equip, findEquipped, isMatched, partStats, totalStats, unequip } from '../core/game.js';
import { RARITY_ORDER } from '../core/packs.js';
import { yourStrength } from '../core/strength.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { bodyOf, pop } from './body.js';
import { createCard, describe, el, emblem, lookOf, rarityOf } from './card.js';
import { comparison } from './compare.js';
import { openDetails } from './details.js';
import { button } from './dom.js';
import { quality } from './quality.js';
import { chooseRace, losesTo } from './race.js';

export function statList(total) {
  return el('dl', 'totals', ...Object.entries(total).map(([k, v]) => el('div', '', el('dt', '', k[0].toUpperCase() + k.slice(1)), el('dd', '', String(v)))));
}

function cardButton(id, label, onClick) {
  const card = cardOf(id);
  const b = button([createCard(card, 'thumb', lookOf(game.state, id)), el('span', 'thumb__level', label)], onClick, 'thumb');
  b.setAttribute('aria-label', `${card.name}, ${RACES[raceOf(id)].name}, ${rarityOf(card).name}, ${describe(card)}, ${label}`);
  return b;
}

let lastParts = null; // what the figure wore when it was last shown

/** The player's figure. Tapping a limb opens the cards for it. */
function figure(loadout) {
  const body = bodyOf(loadout);
  body.addEventListener('click', (e) => {
    const slot = e.target.closest('.limb')?.dataset.slot;
    if (slot) openPicker(slot, -1);
  });
  const parts = Object.fromEntries(SLOTS.map((slot) => [slot, cardOf(loadout[slot].part).id]));
  if (lastParts && !quality.still) for (const slot of SLOTS) if (parts[slot] !== lastParts[slot]) pop(body, slot);
  lastParts = parts;
  return body;
}

let undo = null; // the loadouts before and after a best button was last used

/** One tap for the best cards of the player's race or of any, and one to go back. */
function bestBar({ race, loadout, cards }) {
  const apply = (change) => {
    const done = game.commit(change);
    if (done) play('equip');
    return done;
  };
  const best = (raceFirst, label, done, kind) => {
    const isBest = sameLoadout(bestLoadout(game.state, raceFirst), loadout);
    const b = button(isBest ? done : label, () => {
      undo = null;
      if (apply((s) => equipBest(s, raceFirst))) {
        undo = { before: loadout, after: game.state.loadout };
        window.dispatchEvent(new Event('render')); // to show the way back
      }
    }, `button ${kind}`);
    b.disabled = isBest;
    return b;
  };
  // Only while nothing else has changed, and none of the old cards were sold.
  const canUndo = undo && sameLoadout(undo.after, loadout) && SLOTS.every((s) => [undo.before[s].part, ...undo.before[s].abilities].every((key) => !key || cards[key]));
  return el('div', 'actions actions--best',
    ...(canUndo ? [button('Undo', () => apply((s) => void (s.loadout = structuredClone(undo.before))), 'button button--undo')] : []),
    best(true, `Equip best ${RACES[race].name}`, `Best ${RACES[race].name} equipped`, 'button--main'),
    best(false, 'Equip strongest overall', 'Strongest equipped', 'button--any'));
}

export function builder() {
  const { cards, loadout, race } = game.state;
  const rows = SLOTS.map((slot) => {
    const { part, abilities } = loadout[slot];
    const spaces = abilities.map((id, index) => {
      if (id) return cardButton(id, `Power ${abilityPowerIn(game.state, id, slot)}`, () => openPicker(slot, index));
      return button('Add ability', () => openPicker(slot, index), 'socket');
    });
    return el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), el('p', 'loadout__bonus', `Abilities here deal ×${PART_MULTIPLIER[cardOf(part).rarity]}`), cardButton(part, `Level ${cards[part]}`, () => openPicker(slot, -1)), ...spaces);
  });
  const equipped = SLOTS.flatMap((s) => [loadout[s].part, ...loadout[s].abilities]).filter(Boolean);
  const matched = equipped.filter((key) => isMatched(game.state, key)).length;
  return [
    el('div', 'hero', figure(loadout), el('div', 'hero__side',
      ...(race ? [el('div', 'you', emblem(race), el('p', '', el('strong', '', RACES[race].name), el('span', '', `Strength ${yourStrength(game.state)}`)), button('Change', chooseRace, 'chip')),
        el('p', 'hero__text', `Beats ${RACES[RACES[race].beats].name}. Loses to ${RACES[losesTo(race)].name}.`),
        el('p', 'hero__text', `${matched} of ${equipped.length} equipped cards match.`)] : []),
      statList(totalStats(SLOTS.map((s) => partStats(game.state, loadout[s].part)))))),
    el('div', 'loadout', ...rows),
    ...(race ? [bestBar(game.state)] : []),
  ];
}

/** index -1 is the body part, 0 and 1 are its ability spaces. */
function openPicker(slot, index) {
  const isPart = index < 0;
  const here = () => (isPart ? game.state.loadout[slot].part : game.state.loadout[slot].abilities[index]);
  const fits = (c) => (isPart ? c.slot === slot : c.kind === 'ability' && c.slots.includes(slot));
  const worth = (key) => (isPart ? RARITY_ORDER.indexOf(cardOf(key).rarity) * 1000 + Object.values(partStats(game.state, key)).reduce((a, b) => a + b) : abilityPowerIn(game.state, key, slot));
  const ids = Object.keys(game.state.cards).filter((key) => fits(cardOf(key))).sort((a, b) => worth(b) - worth(a) || a.localeCompare(b));
  let picked = here() ?? ids[0];
  const grid = el('div', 'grid'), info = el('div', 'info'), actions = el('div', 'actions');
  const label = (id) => {
    const now = findEquipped(game.state, id);
    if (id === here()) return 'Equipped';
    if (now?.key === id) return now.slot === slot ? 'Other space' : `On ${SLOT_NAMES[now.slot].toLowerCase()}`;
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
    info.replaceChildren(el('p', 'info__status', cardOf(picked).name), current ? el('p', 'compare__title', 'Equipped here') : comparison(game.state, picked, target).node);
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
