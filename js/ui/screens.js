// The four tabs.
import { CARDS, CARD_BY_ID } from '../../data/cards.js';
import { SLOTS } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { RARITIES, SHOP_LINES, SLOT_NAMES } from '../../data/theme.js';
import { payment, powerAt, totalStats } from '../core/game.js';
import { game } from '../store.js';
import { createCard, describe, el, rarityIcon, rarityOf } from './card.js';
import { openDetails } from './details.js';
import { button, openPanel } from './dom.js';
import { showPortrait } from './portrait.js';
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
  scene = el('div', 'scene', el('div', 'scene__keeper', layer('body'), el('div', 'keeper__turn', layer('lock'), layer('head'), layer('lids'))), el('div', 'scene__counter'));
  scene.setAttribute('aria-hidden', 'true');
  // All her layers appear together.
  const parts = [...scene.querySelectorAll('img')];
  Promise.allSettled(parts.map((img) => img.decode())).then(() => scene.classList.add('is-ready'));
  return scene;
}

export function packsScreen({ onOpen }) {
  const { state } = game;
  const types = Object.keys(PACK_TYPES);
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
  };
  const screen = el('section', 'screen shop', shopScene(), topbar(shardCount()), el('p', 'shop__line', line), el('div', 'shop__space'), el('div', 'wares', ...packs),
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
  const total = totalStats(SLOTS.map((slot) => loadout[slot].part), (id) => cards[id]);
  const tile = (id, empty) => {
    if (!id) return el('div', 'socket', empty);
    const card = CARD_BY_ID.get(id);
    const b = button(createCard(card, 'thumb', { level: cards[id] }), () => openDetails(id), 'thumb');
    b.setAttribute('aria-label', `${card.name}, ${rarityOf(card).name}, ${describe(card)}`);
    return b;
  };
  const stats = el('dl', 'totals', ...Object.entries(total).map(([k, v]) => el('div', '', el('dt', '', k[0].toUpperCase() + k.slice(1)), el('dd', '', String(v)))));
  return el('section', 'screen', topbar(el('p', 'topbar__title', 'Your loadout')), stats,
    el('div', 'loadout', ...SLOTS.map((slot) => el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), tile(loadout[slot].part), ...loadout[slot].abilities.map((a) => tile(a, 'Free ability space'))))),
    el('p', 'note', 'Equip cards from a pack or the Collection. Races and the full builder come next.'));
}

// ---------- battle ----------
let foe = OPPONENTS[0];

function openLoadout() {
  const row = (slot) => el('div', 'loadout__row', el('h2', '', SLOT_NAMES[slot]), ...foe.loadout[slot].map((id) => {
    const card = CARD_BY_ID.get(id);
    const node = el('div', 'thumb', createCard(card, 'thumb', { level: foe.cardLevel }));
    node.append(el('span', 'thumb__level', card.kind === 'part' ? rarityOf(card).name : `Power ${powerAt(card, foe.cardLevel)}`));
    return node;
  }));
  openPanel(`${foe.name}'s cards`, el('div', 'panel__scroll loadout--foe', ...SLOTS.map(row)));
}

export function battleScreen() {
  const strongestAgainst = (race) => Object.keys(RACES).find((r) => RACES[r].beats === race);
  const title = el('div', 'foe__title'), stage = el('div', 'foe__stage'), info = el('div', 'foe__info');
  const faces = OPPONENTS.map((o) => {
    const img = el('img');
    img.src = `art/foe-${o.appearance.art}-face.webp`;
    img.alt = '';
    img.draggable = false;
    const b = button([img, el('span', '', String(o.level))], () => {
      foe = o;
      show();
    }, 'face');
    b.setAttribute('aria-label', `${o.name}, level ${o.level}`);
    return b;
  });
  const show = () => {
    faces.forEach((b, i) => b.setAttribute('aria-pressed', OPPONENTS[i] === foe));
    stage.replaceChildren(showPortrait(foe.appearance), title);
    title.replaceChildren(el('h1', '', foe.name), el('p', '', `Level ${foe.level} ${RACES[foe.race].name}`));
    const { shards, packs } = foe.reward;
    const prizes = Object.entries(packs).map(([t, n]) => `${n} ${PACK_TYPES[t].name.toLowerCase()}${n > 1 ? 's' : ''}`);
    info.replaceChildren(
      el('dl', 'totals', ...Object.entries(totalStats(SLOTS.map((s) => foe.loadout[s][0]), () => foe.cardLevel)).map(([k, v]) => el('div', '', el('dt', '', k[0].toUpperCase() + k.slice(1)), el('dd', '', String(v))))),
      el('p', '', `Strong against ${RACES[RACES[foe.race].beats].name}. Weak against ${RACES[strongestAgainst(foe.race)].name}.`),
      el('p', 'foe__reward', `Win: ${prizes.join(', ')} and ${shards} shards`),
    );
  };
  show();
  const fight = button('Battles come soon', () => {}, 'button button--main');
  fight.disabled = true;
  return el('section', 'screen foe', stage, info, el('div', 'faces', ...faces), el('div', 'actions', button('See cards', openLoadout), fight));
}
