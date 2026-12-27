// The four tabs.
import { CARDS, CARD_BY_ID } from '../../data/cards.js';
import { SLOTS } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { RARITIES, SHOP_LINES, SLOT_NAMES } from '../../data/theme.js';
import { payment, statsAt } from '../core/game.js';
import { game } from '../store.js';
import { createCard, describe, el, rarityIcon, rarityOf } from './card.js';
import { openDetails } from './details.js';
import { button } from './dom.js';
import { createPack } from './pack.js';
import { openOdds, openSettings } from './panels.js';

const line = SHOP_LINES[Math.floor(Math.random() * SHOP_LINES.length)];

function shardCount() {
  return el('p', 'shards', el('span', 'shards__icon'), `${game.state.shards.toLocaleString()} shards`);
}
const topbar = (...middle) => el('header', 'topbar', ...middle, button('Settings', openSettings, 'chip'));

// ---------- packs ----------
let chosen = 'standard';

/** The shopkeeper, in layers so she can breathe, blink and look around. */
let scene;
function shopScene() {
  if (scene) return scene; // reused, so her pictures never reload
  const layer = (name) => {
    const img = el('img', `keeper__${name}`);
    img.src = `art/keeper-${name}.webp`;
    img.alt = '';
    img.draggable = false;
    return img;
  };
  scene = el('div', 'scene', el('div', 'scene__keeper', layer('body'), el('div', 'keeper__turn', layer('lock'), layer('head'), layer('lids'))), el('div', 'scene__counter'), el('div', 'scene__glow scene__glow--left'), el('div', 'scene__glow scene__glow--right'));
  scene.setAttribute('aria-hidden', 'true');
  // All her layers appear together.
  const parts = [...scene.querySelectorAll('img')];
  Promise.allSettled(parts.map((img) => img.decode())).then(() => scene.classList.add('is-ready'));
  return scene;
}

export function packsScreen({ onOpen }) {
  const { state } = game;
  const types = Object.keys(PACK_TYPES).filter((t) => PACK_TYPES[t].price !== null || state.packs[t]);
  if (!types.includes(chosen)) chosen = 'standard';
  const main = button('', () => onOpen(chosen), 'button button--main');
  const packs = types.map((type) => {
    const { name, size, price } = PACK_TYPES[type];
    const cost = state.packs[type] && price !== 0 ? `${state.packs[type]} owned` : price ? `${price} shards` : 'free';
    const node = button([createPack(type), el('span', 'ware__name', name), el('span', 'ware__cost', `${size} cards, ${cost}`)], () => {
      if (chosen === type) return payment(state, type) && onOpen(type);
      chosen = type;
      show();
    }, 'ware');
    node.dataset.type = type;
    return node;
  });
  // Changes the choice in place, so the shopkeeper does not start over.
  const show = () => {
    for (const p of packs) p.setAttribute('aria-pressed', p.dataset.type === chosen);
    const { name, price } = PACK_TYPES[chosen];
    const paid = payment(state, chosen);
    main.disabled = !paid;
    main.textContent = paid === 'shards' ? `Open ${name.toLowerCase()} for ${price} shards` : paid ? `Open ${name.toLowerCase()}` : `You need ${price - state.shards} more shards`;
    packs.find((p) => p.dataset.type === chosen).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const screen = el('section', 'screen shop', shopScene(), topbar(shardCount()), el('p', 'shop__line', line), el('div', 'shop__space'), el('div', `wares ${types.length > 2 ? 'wares--many' : ''}`, ...packs),
    el('div', 'shop__actions', main, button('See the odds', openOdds)));
  show();
  return screen;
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
