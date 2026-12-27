// The four tabs.
import { CARDS, CARD_BY_ID } from '../../data/cards.js';
import { PACK_PRICE, SLOTS } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { RARITIES, SHOP_EMPTY_LINE, SHOP_LINES, SLOT_NAMES } from '../../data/theme.js';
import { buyPack, packCount, statsAt } from '../core/game.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { createCard, describe, el, rarityIcon, rarityOf } from './card.js';
import { openDetails } from './details.js';
import { button } from './dom.js';
import { openOdds, openSettings } from './panels.js';

const line = SHOP_LINES[Math.floor(Math.random() * SHOP_LINES.length)];

function shardCount() {
  return el('p', 'shards', el('span', 'shards__icon'), `${game.state.shards.toLocaleString()} shards`);
}
const topbar = (...middle) => el('header', 'topbar', ...middle, button('Settings', openSettings, 'chip'));

// ---------- packs ----------
let chosen = 'standard';
export function packsScreen({ onOpen }) {
  const { state } = game;
  const owned = Object.keys(PACK_TYPES).filter((t) => state.packs[t]);
  if (!state.packs[chosen]) chosen = owned[0] ?? 'standard';
  const total = packCount(state);
  const pack = el('div', `shop__pack ${total ? '' : 'is-empty'}`, ...(total ? [el('div', 'pack', el('div', 'pack__rest'), el('div', 'pack__top'))] : []));
  if (total) pack.addEventListener('click', () => onOpen(chosen));
  const types = owned.length > 1 ? [el('div', 'shop__types', ...owned.map((t) => {
    const b = button(`${PACK_TYPES[t].name.replace(' pack', '')} (${state.packs[t]})`, () => {
      chosen = t;
      window.dispatchEvent(new Event('render'));
    }, 'chip');
    b.setAttribute('aria-pressed', t === chosen);
    return b;
  }))] : [];
  const open = button(total ? `Open ${PACK_TYPES[chosen].name.toLowerCase()} (${state.packs[chosen]})` : 'No packs to open', () => onOpen(chosen), 'button button--main');
  open.disabled = !total;
  const buy = button(`Buy for ${PACK_PRICE} shards`, () => game.commit(buyPack) && play('shards'));
  buy.disabled = state.shards < PACK_PRICE;
  return el('section', 'screen shop', topbar(shardCount()), el('p', 'shop__line', total ? line : SHOP_EMPTY_LINE), pack, ...types,
    el('div', 'shop__actions', open, el('div', 'actions actions--flat', buy, button('See the odds', openOdds))));
}

// ---------- collection ----------
const filter = { rarity: 'all', kind: 'all' };
const KINDS = [['all', 'All'], ...SLOTS.map((s) => [s, SLOT_NAMES[s]]), ['ability', 'Abilities']];

export function collectionScreen() {
  const { cards } = game.state;
  const shown = CARDS.filter((c) => (filter.rarity === 'all' || c.rarity === filter.rarity) && (filter.kind === 'all' || (filter.kind === 'ability' ? c.kind === 'ability' : c.slot === filter.kind)));
  const found = shown.filter((c) => cards[c.id]).length;
  const grid = el('div', 'grid');
  // Cards are only built as they come near the screen.
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      const card = CARD_BY_ID.get(target.dataset.id);
      const level = cards[card.id];
      target.append(createCard(card, 'thumb', { level: level ?? 1, known: Boolean(level) }));
      if (level) target.append(el('span', 'thumb__level', `Level ${level}`));
    }
  }, { root: grid, rootMargin: '300px 0px' });
  for (const card of shown) {
    const known = Boolean(cards[card.id]);
    const cell = el('button', 'thumb');
    cell.type = 'button';
    cell.dataset.id = card.id;
    cell.disabled = !known;
    cell.setAttribute('aria-label', known ? `${card.name}, ${rarityOf(card).name}, ${describe(card)}, level ${cards[card.id]}` : `Undiscovered ${rarityOf(card).name} card`);
    cell.addEventListener('click', () => openDetails(card.id));
    grid.append(cell);
    seen.observe(cell);
  }
  const pick = (key, value, content, label) => {
    const b = button(content, () => {
      filter[key] = value;
      window.dispatchEvent(new Event('render'));
    }, 'filter');
    b.setAttribute('aria-pressed', filter[key] === value);
    if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const rarities = el('div', 'filters', pick('rarity', 'all', 'All'), ...RARITIES.map((r) => {
    const b = pick('rarity', r.id, rarityIcon(r), r.name);
    b.style.setProperty('--rarity', r.color);
    return b;
  }));
  return el('section', 'screen', topbar(el('p', 'topbar__title', `${found} of ${shown.length} found`)), grid,
    el('div', 'filterbar', rarities, el('div', 'filters', ...KINDS.map(([v, t]) => pick('kind', v, t)))));
}

// ---------- character ----------
export function characterScreen() {
  const { cards, loadout } = game.state;
  const total = { health: 0, attack: 0, defense: 0, speed: 0 };
  for (const slot of SLOTS) for (const [k, v] of Object.entries(statsAt(CARD_BY_ID.get(loadout[slot].part), cards[loadout[slot].part]))) total[k] += v;
  const tile = (id, empty) => {
    if (!id) return el('div', 'socket', empty);
    const card = CARD_BY_ID.get(id);
    const b = button(createCard(card, 'thumb', { level: cards[id] }), () => openDetails(id), 'thumb');
    b.setAttribute('aria-label', `${card.name}, ${rarityOf(card).name}, ${describe(card)}`);
    return b;
  };
  const stats = el('dl', 'totals', ...Object.entries(total).map(([k, v]) => el('div', '', el('dt', '', k[0].toUpperCase() + k.slice(1)), el('dd', '', String(Math.round(v * 10) / 10)))));
  return el('section', 'screen', topbar(el('p', 'topbar__title', 'Your loadout')), stats,
    el('div', 'loadout', ...SLOTS.map((slot) => el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), tile(loadout[slot].part), ...loadout[slot].abilities.map((a) => tile(a, 'Free ability space'))))),
    el('p', 'note', 'Equip cards from a pack or the Collection. Races and the full builder come next.'));
}

export function battleScreen() {
  return el('section', 'screen', topbar(shardCount()), el('div', 'soon', el('h1', '', 'The arena is closed'), el('p', '', 'Opponents arrive in a later update. Until then, build your collection.')));
}
