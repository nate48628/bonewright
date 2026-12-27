// The four tabs.
import { CARDS, CARD_BY_ID } from '../../data/cards.js';
import { SLOTS } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { RARITIES, SHOP_LINES, SLOT_NAMES } from '../../data/theme.js';
import { keyFor, raceOf } from '../core/copies.js';
import { canSell, payment, powerAt, sellPrice, statsAt, totalStats } from '../core/game.js';
import { game } from '../store.js';
import { builder, statList } from './builder.js';
import { askToSell, priceOf } from './sale.js';
import { matchupLine } from './race.js';
import { createCard, describe, el, emblem, lookOf, rarityIcon, rarityOf } from './card.js';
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
const filter = { rarity: 'all', kind: 'all', race: 'all' };
const KINDS = [['all', 'All'], ...SLOTS.map((s) => [s, SLOT_NAMES[s]]), ['ability', 'Abilities']];
let selling = null; // the copies picked for sale, or null outside sell mode
const rerender = () => window.dispatchEvent(new Event('render'));

export function collectionScreen() {
  const { cards, found } = game.state;
  const shown = CARDS.filter((c) => (filter.rarity === 'all' || c.rarity === filter.rarity) && (filter.kind === 'all' || (filter.kind === 'ability' ? c.kind === 'ability' : c.slot === filter.kind)));
  const races = filter.race === 'all' ? Object.keys(RACES) : [filter.race];
  // One cell for each copy you have. A card with none keeps one empty cell.
  const cells = shown.flatMap((c) => {
    const keys = races.map((r) => keyFor(c.id, r)).filter((key) => cards[key] && (!selling || canSell(game.state, key)));
    return keys.length || selling ? keys.map((key) => ({ card: c, key })) : [{ card: c, key: null }];
  });
  if (selling) selling = new Set([...selling].filter((key) => canSell(game.state, key)));
  const grid = el('div', 'grid');
  // Cards are only built as they come near the screen.
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      const { card, key } = target.cell;
      if (key) target.append(createCard(card, 'thumb', lookOf(game.state, key)), el('span', 'thumb__level', selling ? `${sellPrice(key).toLocaleString()} shards` : `Level ${cards[key]}`));
      else {
        const known = found.includes(card.id);
        target.append(createCard(card, 'thumb', { known }));
        if (known) target.append(el('span', 'thumb__level', filter.race === 'all' ? 'Sold' : `No ${RACES[filter.race].name} copy`));
      }
    }
  }, { root: grid, rootMargin: '300px 0px' });
  for (const cell of cells) {
    const { card, key } = cell;
    const node = el('button', key ? 'thumb' : 'thumb thumb--none');
    node.type = 'button';
    node.cell = cell;
    node.disabled = !key;
    node.setAttribute('aria-label', key ? `${card.name}, ${RACES[raceOf(key)].name}, ${rarityOf(card).name}, ${describe(card)}, level ${cards[key]}` : found.includes(card.id) ? `${card.name}, none owned` : `Undiscovered ${rarityOf(card).name} card`);
    node.addEventListener('click', () => {
      if (!selling) return openDetails(key);
      if (!selling.delete(key)) selling.add(key);
      showSale();
    });
    grid.append(node);
    seen.observe(node);
  }
  if (selling && !cells.length) grid.append(el('p', 'grid__empty', 'Nothing to sell here. Equipped cards are never listed.'));
  const pick = (key, value, content, label) => {
    const b = button(content, () => {
      filter[key] = value;
      rerender();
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
  const raceRow = el('div', 'filters', pick('race', 'all', 'All'), ...Object.entries(RACES).map(([id, r]) => pick('race', id, emblem(id), r.name)));

  const here = cells.map((c) => c.key).filter(Boolean);
  const all = button('', () => {
    const every = here.every((key) => selling.has(key));
    for (const key of here) every ? selling.delete(key) : selling.add(key);
    showSale();
  });
  const go = button('', () => askToSell([...selling], () => {
    selling = null;
    rerender();
  }), 'button button--main');
  function showSale() {
    for (const node of grid.children) if (node.cell) node.setAttribute('aria-pressed', selling.has(node.cell.key));
    all.textContent = here.length && here.every((key) => selling.has(key)) ? 'Clear shown' : 'Pick all shown';
    all.disabled = !here.length;
    go.disabled = !selling.size;
    go.textContent = selling.size ? `Sell ${selling.size} for ${priceOf([...selling]).toLocaleString()}` : 'Sell';
  }
  if (selling) showSale();
  const mode = button(selling ? 'Cancel' : 'Sell cards', () => {
    selling = selling ? null : new Set();
    rerender();
  }, 'chip');
  const title = selling ? 'Tap cards to sell' : filter.race === 'all' ? `${shown.filter((c) => found.includes(c.id)).length} of ${shown.length} found` : `${here.length} of ${shown.length} ${RACES[filter.race].name}`;
  return el('section', 'screen', el('header', 'topbar', el('p', 'topbar__title', title), el('div', 'topbar__buttons', mode, ...(selling ? [] : [button('Settings', openSettings, 'chip')]))), grid,
    el('div', 'filterbar', raceRow, rarities, el('div', 'filters', ...KINDS.map(([v, t]) => pick('kind', v, t)))),
    ...(selling ? [el('div', 'actions actions--sale', all, go)] : []));
}

// ---------- character ----------
export const characterScreen = () => el('section', 'screen', topbar(el('p', 'topbar__title', 'Your character')), ...builder());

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
    const race = game.state.foeRaces[foe.id];
    title.replaceChildren(el('h1', '', foe.name), el('p', '', emblem(race), `Level ${foe.level} ${RACES[race].name}`));
    const { shards, packs } = foe.reward;
    const prizes = Object.entries(packs).map(([t, n]) => `${n} ${PACK_TYPES[t].name.toLowerCase()}${n > 1 ? 's' : ''}`);
    info.replaceChildren(
      statList(totalStats(SLOTS.map((s) => statsAt(CARD_BY_ID.get(foe.loadout[s][0]), foe.cardLevel)))),
      ...(game.state.race ? [matchupLine(game.state.race, race)] : []),
      el('p', 'foe__reward', `Win: ${prizes.join(', ')} and ${shards} shards`),
    );
  };
  show();
  const fight = button('Battles come soon', () => {}, 'button button--main');
  fight.disabled = true;
  return el('section', 'screen foe', stage, info, el('div', 'faces', ...faces), el('div', 'actions', button('See cards', openLoadout), fight));
}
