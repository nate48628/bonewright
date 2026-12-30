// The character builder: your race, your totals, four body slots, and a picker
// for each space that shows what would change before you equip.
import { PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { RACES } from '../../data/races.js';
import { passiveShort, passiveText } from '../../data/effects.js';
import { PLACE_NAMES, SLOT_NAMES } from '../../data/theme.js';
import { bestBuild, equipBest, sameBuild } from '../core/best.js';
import { healthScale } from '../core/levels.js';
import { cardOf, raceOf } from '../core/copies.js';
import { abilityPowerIn, abilityWorth, equip, findEquipped, isMatched, levelScale, partStats, passiveAt, totalStats, unequip } from '../core/game.js';
import { oneIn, RARITY_ORDER } from '../core/packs.js';
import { yourFighter } from '../core/fighter.js';
import { strengthOf, yourStrength } from '../core/strength.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { bodyOf, pop } from './body.js';
import { createCard, critOdds, describe, el, emblem, lookOf, rarityOf } from './card.js';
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
function figure({ loadout, passive }) {
  const body = bodyOf(loadout, 'Your', passive);
  body.addEventListener('click', (e) => {
    const slot = e.target.closest('.limb')?.dataset.slot;
    if (slot) openPicker(slot, -1);
  });
  const parts = Object.fromEntries(SLOTS.map((slot) => [slot, cardOf(loadout[slot].part).id]));
  if (lastParts && !quality.still) for (const slot of SLOTS) if (parts[slot] !== lastParts[slot]) pop(body, slot);
  lastParts = parts;
  return body;
}

let undo = null; // what was equipped before and after a best button was last used

/** One tap for the best cards of the player's race or of any, and one to go back. */
function bestBar({ race, loadout, passive, cards }) {
  const now = { loadout, passive };
  const apply = (change) => {
    const done = game.commit(change);
    if (done) play('equip');
    return done;
  };
  const builds = [true, false].map((raceFirst) => {
    const build = bestBuild(game.state, raceFirst);
    return { isBest: sameBuild(build, now), strength: strengthOf(yourFighter({ ...game.state, ...build })) };
  });
  // The stronger of the two stands out: with few cards that is seldom one race alone.
  const strongest = builds[0].strength >= builds[1].strength ? 0 : 1;
  const best = (raceFirst, label, done, kind) => {
    const i = raceFirst ? 0 : 1, { isBest, strength } = builds[i];
    const b = button([isBest ? done : label, el('span', 'button__more', `Strength ${strength}`)], () => {
      undo = null;
      if (apply((s) => equipBest(s, raceFirst))) {
        undo = { before: now, after: { loadout: game.state.loadout, passive: game.state.passive } };
        window.dispatchEvent(new Event('render')); // to show the way back
      }
    }, `button ${kind} ${i === strongest ? 'button--main' : ''}`);
    b.disabled = isBest;
    return b;
  };
  // Only while nothing else has changed, and none of the old cards were sold.
  const canUndo = undo && sameBuild(undo.after, now) && [undo.before.passive, ...SLOTS.flatMap((s) => [undo.before.loadout[s].part, ...undo.before.loadout[s].abilities])].every((key) => !key || cards[key]);
  return el('div', 'actions actions--best',
    ...(canUndo ? [button('Undo', () => apply((s) => void Object.assign(s, structuredClone(undo.before))), 'button button--undo')] : []),
    best(true, `Equip best ${RACES[race].name}`, `Best ${RACES[race].name} equipped`, 'button--race'),
    best(false, 'Equip strongest overall', 'Strongest equipped', 'button--any'));
}

export function builder() {
  const { cards, loadout, passive, race, rival } = game.state;
  const rows = SLOTS.map((slot) => {
    const { part, abilities } = loadout[slot];
    const spaces = abilities.map((id, index) => {
      if (id) return cardButton(id, `Power ${abilityPowerIn(game.state, id, slot)}`, () => openPicker(slot, index));
      return button('Add ability', () => openPicker(slot, index), 'socket');
    });
    return el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), el('p', 'loadout__bonus', `Abilities deal ×${PART_MULTIPLIER[cardOf(part).rarity]}, critical ${critOdds(cardOf(part))}`), cardButton(part, `Level ${cards[part]}`, () => openPicker(slot, -1)), ...spaces);
  });
  const owned = Object.keys(cards).some((key) => cardOf(key).kind === 'passive');
  const yourPassive = passive && passiveAt(cardOf(passive), cards[passive], isMatched(game.state, passive));
  const always = el('div', 'loadout__row loadout__row--passive', el('h2', '', PLACE_NAMES.passive), el('p', 'loadout__bonus', 'Always on in battle'),
    passive ? cardButton(passive, passiveShort(yourPassive), () => openPicker('passive', 0)) : button(owned ? 'Add passive' : 'No Mythic yet', () => openPicker('passive', 0), 'socket socket--mythic'),
    el('p', 'loadout__about', passive ? passiveText(yourPassive) : 'Mythic cards go here: a permanent passive that heals you every turn, or one that raises all your damage.'));
  const equipped = [passive, ...SLOTS.flatMap((s) => [loadout[s].part, ...loadout[s].abilities])].filter(Boolean);
  const total = totalStats(SLOTS.map((s) => partStats(game.state, loadout[s].part)));
  const matched = equipped.filter((key) => isMatched(game.state, key)).length;
  return [
    el('div', 'hero', figure(game.state), el('div', 'hero__side',
      ...(race ? [el('div', 'you', emblem(race), el('p', '', el('strong', '', RACES[race].name), el('span', '', `Strength ${yourStrength(game.state)}`)), button('Change', chooseRace, 'chip')),
        el('p', 'hero__text', `Beats ${RACES[RACES[race].beats].name}. Loses to ${RACES[losesTo(race)].name}.`),
        el('p', 'hero__text', `${matched} of ${equipped.length} equipped cards match.`)] : []),
      statList(rival ? { ...total, health: Math.round(total.health * healthScale(rival)) } : total))),
    el('div', 'loadout', ...(owned ? [always, ...rows] : [...rows, always])),
    ...(race ? [bestBar(game.state)] : []),
  ];
}

/** index -1 is the body part, 0 and 1 are its ability spaces. The passive is 'passive', 0. */
function openPicker(slot, index) {
  const isPart = index < 0, isPassive = slot === 'passive';
  const what = isPassive ? 'passive' : isPart ? 'body part' : 'ability';
  const strength = (key) => passiveAt(cardOf(key), game.state.cards[key], isMatched(game.state, key));
  const here = () => (isPassive ? game.state.passive : isPart ? game.state.loadout[slot].part : game.state.loadout[slot].abilities[index]);
  const fits = (c) => (isPassive ? c.kind === 'passive' : isPart ? c.slot === slot : c.kind === 'ability' && c.slots.includes(slot));
  const worth = (key) => (isPassive ? levelScale(game.state.cards[key]) * (isMatched(game.state, key) ? 2 : 1) : isPart ? RARITY_ORDER.indexOf(cardOf(key).rarity) * 1000 + Object.values(partStats(game.state, key)).reduce((a, b) => a + b) : abilityWorth(game.state, key));
  const ids = Object.keys(game.state.cards).filter((key) => fits(cardOf(key))).sort((a, b) => worth(b) - worth(a) || a.localeCompare(b));
  let picked = here() ?? ids[0];
  const grid = el('div', 'grid'), info = el('div', 'info'), actions = el('div', 'actions');
  const label = (id) => {
    const now = findEquipped(game.state, id);
    if (id === here()) return 'Equipped';
    if (now?.key === id) return now.slot === slot ? 'Other space' : `On ${SLOT_NAMES[now.slot].toLowerCase()}`;
    if (isPassive) return passiveShort(strength(id));
    return isPart ? `Level ${game.state.cards[id]}` : `Power ${abilityPowerIn(game.state, id, slot)}`;
  };
  const dialog = el('dialog', 'full picker', el('h1', '', isPassive ? 'Permanent passive' : `${SLOT_NAMES[slot]} ${isPart ? 'part' : 'ability'}`), grid, info, actions);
  dialog.setAttribute('aria-label', isPassive ? 'Choose a permanent passive' : `Choose a ${what} for ${SLOT_NAMES[slot].toLowerCase()}`);

  const change = (action) => {
    if (!game.commit(action)) return;
    play('equip');
    dialog.close();
  };
  const show = () => {
    if (!picked) {
      info.replaceChildren(el('p', 'info__status', isPassive ? `Only Mythic cards fit here. Each card has a chance of ${oneIn('standard', 'mythic')} in a Standard pack and ${oneIn('gilded', 'mythic')} in a Gilded pack.` : 'You have no ability that fits here yet.'));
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
