// The shards shop: things that only change how your character looks.
import { ITEM_KINDS, ITEMS } from '../../data/items.js';
import { buyItem, useItem } from '../core/items.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { bodyOf } from './body.js';
import { el } from './card.js';
import { celebrate } from './celebrate.js';
import { button } from './dom.js';
import { quality } from './quality.js';

export const shards = (n) => el('span', 'price', el('span', 'shards__icon'), n.toLocaleString());

export function openShardsShop() {
  const { state } = game;
  let picked = ITEMS.find((i) => i.id === state.wearing.celebration) ?? ITEMS[0], stop = null;
  const body = bodyOf(state.loadout, 'Your', state.passive);
  const purse = el('p', 'shards'), about = el('div', 'info'), actions = el('div', 'actions');
  const tiles = ITEMS.map((item) => {
    const b = button('', () => {
      picked = item;
      show();
      preview();
    }, 'item');
    b.item = item;
    return b;
  });
  const preview = () => {
    stop?.();
    stop = celebrate(body, picked.id);
  };
  const change = (action, sound) => {
    if (!game.commit((s) => action(s, picked.id))) return;
    play(sound);
    show();
  };
  function show() {
    const now = game.state;
    purse.replaceChildren(el('span', 'shards__icon'), `${now.shards.toLocaleString()} shards`);
    for (const b of tiles) {
      const { id, kind, name, price } = b.item, owned = now.items.includes(id);
      b.replaceChildren(el('strong', '', name), owned ? el('span', 'item__owned', now.wearing[kind] === id ? 'In use' : 'Owned') : shards(price));
      b.setAttribute('aria-pressed', b.item === picked);
    }
    const owned = now.items.includes(picked.id), used = now.wearing[picked.kind] === picked.id, short = picked.price - now.shards;
    about.replaceChildren(el('p', 'info__status', picked.name), el('p', '', picked.about),
      el('p', 'compare__title', `${ITEM_KINDS[picked.kind].about}${quality.still ? ' With full effects off, it holds a pose.' : ''}`));
    const main = owned ? button(used ? 'Stop using' : 'Use', () => change(useItem, 'equip'), 'button button--main')
      : button(short > 0 ? `You need ${short.toLocaleString()} more shards` : `Buy for ${picked.price.toLocaleString()} shards`, () => change(buyItem, 'shards'), 'button button--main');
    main.disabled = !owned && short > 0;
    actions.replaceChildren(button('Back', () => dialog.close()), main);
  }
  const dialog = el('dialog', 'full boutique', el('header', 'topbar', el('h1', '', 'Shards shop'), purse),
    el('div', 'boutique__stage', body), el('h2', 'boutique__kind', ITEM_KINDS.celebration.name), el('div', 'items', ...tiles), about, actions);
  dialog.setAttribute('aria-label', 'Shards shop');
  show();
  dialog.addEventListener('close', () => dialog.remove());
  document.querySelector('.app').append(dialog);
  dialog.showModal();
  preview();
}
