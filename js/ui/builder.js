// The character builder: your race, your totals, four body slots, and a picker
// for each space that shows what would change before you equip.
import { PART_MULTIPLIER, SLOTS } from '../../data/balance.js';
import { CARDS } from '../../data/cards.js';
import { RACES } from '../../data/races.js';
import { effectText, everyText, passiveShort, passiveText } from '../../data/effects.js';
import { PLACE_NAMES, SLOT_NAMES } from '../../data/theme.js';
import { bestBuild, buildOf, equipBest, sameBuild } from '../core/best.js';
import { healthScale } from '../core/levels.js';
import { cardOf, raceOf } from '../core/copies.js';
import { abilityPowerIn, abilityWorth, equip, findEquipped, isMatched, levelScale, OWN_SPACE, partStats, passiveAt, powerAt, totalStats, unequip } from '../core/game.js';
import { kindOdds, oneIn, RARITY_ORDER } from '../core/packs.js';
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

/** The player's figure. Tapping a limb or the companion opens the cards for it. */
function figure(state) {
  const body = bodyOf(state, 'Your');
  body.addEventListener('click', (e) => {
    if (e.target.closest('.pet')) return openPicker('companion', 0);
    const slot = e.target.closest('.limb')?.dataset.slot;
    if (slot) openPicker(slot, -1);
  });
  const parts = { ...Object.fromEntries(SLOTS.map((slot) => [slot, cardOf(state.loadout[slot].part).id])), companion: state.companion && cardOf(state.companion).id };
  if (lastParts && !quality.still) for (const slot of Object.keys(parts)) if (parts[slot] !== lastParts[slot]) pop(body, slot);
  lastParts = parts;
  return body;
}

const equippedIn = ({ loadout, ...build }) => [...OWN_SPACE.map((space) => build[space]), ...SLOTS.flatMap((s) => [loadout[s].part, ...loadout[s].abilities])].filter(Boolean);

let undo = null; // what was equipped before and after a best button was last used

/** One tap for the best cards of the player's race or of any, and one to go back. */
function bestBar({ race, cards }) {
  const now = buildOf(game.state);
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
        undo = { before: now, after: buildOf(game.state) };
        window.dispatchEvent(new Event('render')); // to show the way back
      }
    }, `button ${kind} ${i === strongest ? 'button--main' : ''}`);
    b.disabled = isBest;
    return b;
  };
  // Only while nothing else has changed, and none of the old cards were sold.
  const canUndo = undo && sameBuild(undo.after, now) && equippedIn(undo.before).every((key) => cards[key]);
  return el('div', 'actions actions--best',
    ...(canUndo ? [button('Undo', () => apply((s) => void Object.assign(s, structuredClone(undo.before))), 'button button--undo')] : []),
    best(true, `Equip best ${RACES[race].name}`, `Best ${RACES[race].name} equipped`, 'button--race'),
    best(false, 'Equip strongest overall', 'Strongest equipped', 'button--any'));
}

export function builder() {
  const { cards, loadout, companion, passive, race, rival } = game.state;
  const rows = SLOTS.map((slot) => {
    const { part, abilities } = loadout[slot];
    const spaces = abilities.map((id, index) => {
      if (id) return cardButton(id, `Power ${abilityPowerIn(game.state, id, slot)}`, () => openPicker(slot, index));
      return button('Add ability', () => openPicker(slot, index), 'socket');
    });
    return el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), el('p', 'loadout__bonus', `Abilities deal ×${PART_MULTIPLIER[cardOf(part).rarity]}, critical ${critOdds(cardOf(part))}`), cardButton(part, `Level ${cards[part]}`, () => openPicker(slot, -1)), ...spaces);
  });
  // The companion and the passive have a space of their own. Without a card for it, a row moves to the end.
  const at = (key, scale) => key && scale(cardOf(key), cards[key], isMatched(game.state, key)), strength = at(passive, passiveAt);
  const friend = companion && cardOf(companion);
  const own = [
    ['companion', 'Fights by itself', `Power ${at(companion, powerAt)}`, ['Add companion', 'None found yet'],
      friend ? [`Strikes ${everyText(friend.every)}, whatever you do yourself.`, effectText(friend.effect)].filter(Boolean).join(' ') : 'A creature that stands at your side and joins every fight by itself. Rare, Epic and Legendary cards can be one.'],
    ['passive', 'Always on in battle', passive && passiveShort(strength), ['Add passive', 'No Mythic yet'],
      passive ? passiveText(strength) : 'Mythic cards go here: a permanent passive that heals you every turn, or one that raises all your damage.'],
  ].map(([space, bonus, label, empty, about]) => {
    const key = game.state[space], owned = Object.keys(cards).some((k) => cardOf(k).kind === space), choose = () => openPicker(space, 0);
    const row = el('div', 'loadout__row', el('h2', '', PLACE_NAMES[space]), el('p', 'loadout__bonus', bonus),
      key ? cardButton(key, label, choose) : button(empty[owned ? 0 : 1], choose, `socket socket--${space}`), el('p', 'loadout__about', about));
    return { owned, row };
  });
  const equipped = equippedIn(buildOf(game.state));
  const total = totalStats([...SLOTS.map((s) => loadout[s].part), companion].filter(Boolean).map((key) => partStats(game.state, key)));
  const matched = equipped.filter((key) => isMatched(game.state, key)).length;
  return [
    el('div', 'hero', figure(game.state), el('div', 'hero__side',
      ...(race ? [el('div', 'you', emblem(race), el('p', '', el('strong', '', RACES[race].name), el('span', '', `Strength ${yourStrength(game.state)}`)), button('Change', chooseRace, 'chip')),
        el('p', 'hero__text', `Beats ${RACES[RACES[race].beats].name}. Loses to ${RACES[losesTo(race)].name}.`),
        el('p', 'hero__text', `${matched} of ${equipped.length} equipped cards match.`)] : []),
      statList(rival ? { ...total, health: Math.round(total.health * healthScale(rival)) } : total))),
    el('div', 'loadout', ...own.filter((o) => o.owned).map((o) => o.row), ...rows, ...own.filter((o) => !o.owned).map((o) => o.row)),
    ...(race ? [bestBar(game.state)] : []),
  ];
}

const percent = (n) => `${(n * 100).toFixed(1)}%`;
// How the cards for a space of their own are shown and ordered, and what is said without any.
const OWN_CARDS = {
  companion: {
    title: 'Companion',
    label: (card, level, matched) => `Power ${powerAt(card, level, matched)}`,
    worth: (key) => strengthOf(yourFighter({ ...game.state, companion: key })),
    none: () => `You have not found a companion yet. They are Rare, Epic and Legendary cards: ${percent(kindOdds('standard', 'companion'))} of the cards in a Standard pack, and ${percent(kindOdds('gilded', 'companion'))} in a Gilded pack.`,
  },
  passive: {
    title: 'Permanent passive',
    label: (card, level, matched) => passiveShort(passiveAt(card, level, matched)),
    worth: (key) => levelScale(game.state.cards[key]) * (isMatched(game.state, key) ? 2 : 1),
    none: () => `Only Mythic cards fit here. Each card has a chance of ${oneIn('standard', 'mythic')} in a Standard pack and ${oneIn('gilded', 'mythic')} in a Gilded pack.`,
  },
};

/** index -1 is the body part, 0 and 1 are its ability spaces. A space of its own is its name and 0. */
function openPicker(slot, index) {
  const isPart = index < 0, own = OWN_CARDS[slot];
  const here = () => (own ? game.state[slot] : isPart ? game.state.loadout[slot].part : game.state.loadout[slot].abilities[index]);
  const fits = (c) => (own ? c.kind === slot : isPart ? c.slot === slot : c.kind === 'ability' && c.slots.includes(slot));
  const worth = (key) => (own ? own.worth(key) : isPart ? RARITY_ORDER.indexOf(cardOf(key).rarity) * 1000 + Object.values(partStats(game.state, key)).reduce((a, b) => a + b) : abilityWorth(game.state, key));
  const ids = Object.keys(game.state.cards).filter((key) => fits(cardOf(key))).sort((a, b) => worth(b) - worth(a) || a.localeCompare(b));
  let picked = here() ?? ids[0];
  const grid = el('div', 'grid'), info = el('div', 'info'), actions = el('div', 'actions');
  const label = (id) => {
    const now = findEquipped(game.state, id);
    if (id === here()) return 'Equipped';
    if (now?.key === id) return now.slot === slot ? 'Other space' : `On ${SLOT_NAMES[now.slot].toLowerCase()}`;
    if (own) return own.label(cardOf(id), game.state.cards[id], isMatched(game.state, id));
    return isPart ? `Level ${game.state.cards[id]}` : `Power ${abilityPowerIn(game.state, id, slot)}`;
  };
  const dialog = el('dialog', 'full picker', el('h1', '', own ? own.title : `${SLOT_NAMES[slot]} ${isPart ? 'part' : 'ability'}`), grid, info, actions);
  dialog.setAttribute('aria-label', own ? `Choose a ${own.title.toLowerCase()}` : `Choose ${isPart ? 'a body part' : 'an ability'} for ${SLOT_NAMES[slot].toLowerCase()}`);

  const change = (action) => {
    if (!game.commit(action)) return;
    play('equip');
    dialog.close();
  };
  const show = () => {
    if (!picked) {
      info.replaceChildren(el('p', 'info__status', own ? own.none() : 'You have no ability that fits here yet.'));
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
  // Without any, their outlines show what there is to find.
  if (own && !ids.length) grid.append(...CARDS.filter(fits).map((c) => el('div', 'thumb', createCard(c, 'thumb', { known: game.state.found.includes(c.id) }))));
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
