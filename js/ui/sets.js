// The card sets: every rarity for every race, how much of each is collected, and what
// finishing it pays.
import { CARDS } from '../../data/cards.js';
import { RACES } from '../../data/races.js';
import { RARITIES } from '../../data/theme.js';
import { raceOf, baseOf, keyFor } from '../core/copies.js';
import { EVERY_CARD, SET_IDS, setCount, setPrize, setSize } from '../core/sets.js';
import { game } from '../store.js';
import { el, emblem, rarityIcon } from './card.js';
import { button, openPanel } from './dom.js';
import { packPictures, packText } from './prize.js';
import { bar, tick } from './progress.js';

/** "All Knight Commons", or for the last goal "All 102 cards". */
export const setName = (id) => (id === EVERY_CARD ? `All ${setSize(id)} cards` : `All ${RACES[raceOf(id)].name} ${RARITIES.find((r) => r.id === baseOf(id)).name}s`.replace(/ys$/, 'ies'));
export const setPrizeText = (id) => `${setName(id)}: ${packText({ gilded: setPrize(id) })}`;
export const setsDone = (state) => state.sets.filter((id) => id !== EVERY_CARD).length;

/** onPick(rarity, race) is called to show the cards of a set. */
export function openSets(onPick) {
  const { state } = game, races = Object.keys(RACES);
  const all = setCount(state, EVERY_CARD);
  const table = el('table', 'progress progress--sets',
    el('thead', '', el('tr', '', el('td'), ...races.map((r) => {
      const cell = el('th', '', emblem(r), el('span', '', RACES[r].name));
      cell.scope = 'col';
      return cell;
    }))),
    el('tbody', '', ...RARITIES.map((rarity) => {
      const name = el('th', '', rarityIcon(rarity), rarity.name, packPictures({ gilded: setPrize(keyFor(rarity.id, races[0])) }));
      name.scope = 'row';
      name.style.setProperty('--rarity', rarity.color);
      return el('tr', '', name, ...races.map((race) => {
        const id = keyFor(rarity.id, race), count = setCount(state, id), size = setSize(id), done = state.sets.includes(id);
        const b = button(done ? tick() : [el('span', '', `${count}/${size}`), bar(count / size)], () => {
          panel.close();
          onPick(rarity.id, race);
        }, 'set');
        b.setAttribute('aria-label', `${setName(id)}: ${done ? 'finished' : `${count} of ${size}`}. Show them`);
        return el('td', done ? 'is-done' : '', b);
      }));
    })));
  const copies = SET_IDS.reduce((sum, id) => sum + setCount(state, id), 0), most = SET_IDS.reduce((sum, id) => sum + setSize(id), 0);
  const panel = openPanel('Card sets', el('div', 'panel__scroll',
    el('p', '', 'Own every card of one rarity for one race, and the packs next to that rarity are yours. Tap a set to see what is missing.'),
    table,
    el('div', `every ${state.sets.includes(EVERY_CARD) ? 'is-done' : ''}`, el('strong', '', `${all} of ${CARDS.length} cards found`), packPictures({ gilded: setPrize(EVERY_CARD) }), bar(all / CARDS.length)),
    el('p', 'note', `Any race counts here. Counting each race, you have ${copies} of ${most}.`)));
}
