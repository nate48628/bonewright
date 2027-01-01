// The four tabs.
import { CARDS } from '../../data/cards.js';
import { ATTUNED, SLOTS, WINS_EACH } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { PLACE_NAMES, RARITIES, SHOP_LINES, SLOT_NAMES } from '../../data/theme.js';
import { everyText } from '../../data/effects.js';
import { foeCompanion, foeFighter, foeLoadout } from '../core/fighter.js';
import { foeBuild, healthScale, shardsFor, timesBeaten } from '../core/levels.js';
import { SET_IDS } from '../core/sets.js';
import { foeStrength, yourStrength } from '../core/strength.js';
import { cardOf, keyFor, raceOf } from '../core/copies.js';
import { GOD_PACK_ONE_IN } from '../core/packs.js';
import { canBuy, canSell, costOf, payment, powerAt, sellPrice } from '../core/game.js';
import { game } from '../store.js';
import { bodyOf } from './body.js';
import { builder, statList } from './builder.js';
import { askToSell, priceOf } from './sale.js';
import { createCard, describe, el, emblem, lookOf, rarityIcon, rarityOf } from './card.js';
import { openDetails } from './details.js';
import { button, openPanel } from './dom.js';
import { packText, shardText } from './prize.js';
import { showPortrait } from './portrait.js';
import { createPack } from './pack.js';
import { bar, levelButton, nextGoal, pips, racesBeaten } from './progress.js';
import { aRace } from './race.js';
import { openSets, setsDone } from './sets.js';
import { openOdds, openSettings } from './panels.js';
import { openShardsShop } from './shards-shop.js';

const linePicked = Math.random();
function shopLine() {
  const found = game.state.found.length, left = CARDS.length - found;
  const lines = SHOP_LINES.filter((l) => left > 1 || !l.includes('{left}'));
  return lines[Math.floor(linePicked * lines.length)].replace('{found}', found).replace('{left}', left).replace('{god}', GOD_PACK_ONE_IN);
}

function shardCount() {
  return el('p', 'shards', el('span', 'shards__icon'), `${game.state.shards.toLocaleString()} shards`);
}
const topbar = (...middle) => el('header', 'topbar', ...middle, button('Settings', openSettings, 'chip'));

// ---------- packs ----------
let chosen = 'standard';
let amount = 1; // how many to buy, or 'max'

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

export function packsScreen({ onOpen, onBattle }) {
  const { state } = game;
  const types = Object.keys(PACK_TYPES);
  if (!types.includes(chosen)) chosen = 'standard';
  // Packs that are already owned are opened first, one or all. Then they are bought.
  const owned = () => state.packs[chosen];
  const buying = () => {
    const most = canBuy(state, chosen);
    return amount === 'max' ? Math.max(1, most) : amount <= most ? amount : 1;
  };
  const one = button('Open one', () => onOpen(chosen, 1));
  const main = button('', () => (payment(state, chosen) ? onOpen(chosen, owned() || buying()) : onBattle()), 'button button--main');
  const amounts = [1, 5, 10, 'max'].map((n) => {
    const b = button('', () => {
      amount = n;
      show();
    }, 'amount');
    b.amount = n;
    return b;
  });
  const howMany = el('div', 'amounts', ...amounts), note = el('p', 'shop__note');
  const packs = types.map((type) => {
    const { name, size, price } = PACK_TYPES[type];
    const cost = state.packs[type] ? `${state.packs[type].toLocaleString()} owned` : `${price} shards`;
    const node = button([createPack(type), el('span', 'ware__name', name), el('span', 'ware__cost', `${size} cards, ${cost}`)], () => {
      if (chosen === type) return payment(state, type) && onOpen(type, owned() ? 1 : buying());
      chosen = type;
      show();
    }, 'ware');
    node.dataset.type = type;
    return node;
  });
  // Changes the choice in place, so the shopkeeper does not start over.
  const show = () => {
    for (const p of packs) p.setAttribute('aria-pressed', p.dataset.type === chosen);
    const { name, price } = PACK_TYPES[chosen], most = canBuy(state, chosen), have = owned(), count = buying();
    howMany.hidden = have > 0 || most < 2;
    note.hidden = !howMany.hidden;
    note.textContent = have ? 'Open these first, then you can buy more.' : nextGoal(state);
    for (const b of amounts) {
      const max = b.amount === 'max';
      b.textContent = max ? (most > 1 ? `Max ${most}` : 'Max') : b.amount;
      b.setAttribute('aria-label', max ? `As many as you can pay for: ${most}` : `${b.amount} ${b.amount === 1 ? 'pack' : 'packs'}`);
      b.disabled = max ? !most : b.amount > most;
      b.setAttribute('aria-pressed', !b.disabled && (max ? amount === 'max' : amount !== 'max' && b.amount === count));
    }
    one.hidden = have < 2;
    main.textContent = have > 1 ? `Open all ${have.toLocaleString()}` : have ? `Open ${name.toLowerCase()}` : most ? `Buy ${count} for ${costOf(state, chosen, count).toLocaleString()} shards` : `Win ${price - state.shards} more shards`;
  };
  const screen = el('section', 'screen shop', shopScene(), topbar(shardCount()), el('p', 'shop__line', shopLine()), el('div', 'shop__space'), el('div', 'wares', ...packs),
    el('div', 'shop__actions', howMany, note, el('div', 'shop__open', one, main), el('div', 'shop__open', button('See the odds', openOdds), button('Shards shop', openShardsShop))));
  show();
  return screen;
}

// ---------- collection ----------
const filter = { rarity: 'all', kind: 'all', race: 'all' };
// The short names fit seven in a row. Passives need none: they are the Mythic cards.
const KINDS = [['all', 'All'], ...SLOTS.map((s) => [s, SLOT_NAMES[s]]), ['ability', 'Abilities'], ['companion', 'Pets', 'Companions']];
let selling = null; // the copies picked for sale, or null outside sell mode
const rerender = () => window.dispatchEvent(new Event('render'));

export function collectionScreen() {
  const { cards, found } = game.state;
  const shown = CARDS.filter((c) => (filter.rarity === 'all' || c.rarity === filter.rarity) && (filter.kind === 'all' || [c.kind, c.slot].includes(filter.kind)));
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
      if (key) target.append(createCard(card, 'thumb', lookOf(game.state, key)), el('span', 'thumb__level', selling ? shardText(sellPrice(key)) : `Level ${cards[key]}`));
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
  const have = filter.race === 'all' ? shown.filter((c) => found.includes(c.id)).length : here.length;
  const title = selling ? el('p', 'topbar__title', 'Tap cards to sell')
    : el('div', 'topbar__title topbar__title--bar', el('p', '', `${have} of ${shown.length} ${filter.race === 'all' ? 'found' : RACES[filter.race].name}`), bar(shown.length ? have / shown.length : 0));
  const sets = button(`Sets ${setsDone(game.state)}/${SET_IDS.length}`, () => openSets((rarity, race) => {
    Object.assign(filter, { rarity, race, kind: 'all' });
    grid.scrollTop = 0;
    rerender();
  }), 'chip');
  sets.setAttribute('aria-label', `Card sets, ${setsDone(game.state)} of ${SET_IDS.length} finished`);
  return el('section', 'screen', el('header', 'topbar', title, el('div', 'topbar__buttons', mode, ...(selling ? [] : [sets]))), grid,
    el('div', 'filterbar', raceRow, rarities, el('div', 'filters', ...KINDS.map(([v, ...names]) => pick('kind', v, ...names)))),
    ...(selling ? [el('div', 'actions actions--sale', all, go)] : []));
}

// ---------- character ----------
export const characterScreen = () => el('section', 'screen', topbar(el('p', 'topbar__title', 'Your character')), ...builder());

// ---------- battle ----------
let foe = OPPONENTS[0];
// An opponent's race is only drawn when the fight starts. Its cards, looks and stats
// are the same as any race, so they are shown as this one, without naming it.
const ANY_RACE = Object.keys(RACES)[0];

function openLoadout() {
  const { cards, cardLevel } = foeBuild(foe, game.state.rival), loadout = foeLoadout(foe, ANY_RACE, cards), companion = foeCompanion(ANY_RACE, cards);
  const row = (place, keys, ...more) => el('div', 'loadout__row', el('h2', '', PLACE_NAMES[place]), ...keys.map((key) => {
    const card = cardOf(key), matched = raceOf(key) === ANY_RACE;
    return el('div', 'thumb', createCard(card, 'thumb', { level: cardLevel }), el('span', 'thumb__level', card.kind === 'part' ? rarityOf(card).name : `Power ${powerAt(card, cardLevel, matched)}`));
  }), ...more);
  openPanel(`${foe.name}'s cards`, el('div', 'panel__scroll loadout--foe', el('p', '', `All level ${cardLevel}. ${foe.attuned} of them match ${foe.name}’s race, whichever it turns out to be, and are ${Math.round((ATTUNED - 1) * 100)}% stronger.`),
    ...(companion ? [row('companion', [companion], el('p', 'loadout__about', `Strikes by itself ${everyText(cardOf(companion).every)}.`))] : []),
    ...SLOTS.map((slot) => row(slot, [loadout[slot].part, ...loadout[slot].abilities]))));
}

export function battleScreen({ onFight }) {
  const title = el('div', 'foe__title'), stage = el('div', 'foe__stage'), info = el('div', 'foe__info');
  const { rival, level, race } = game.state;
  const faces = OPPONENTS.map((o) => {
    const img = el('img');
    img.src = `art/foe-${o.appearance.art}-face.webp`;
    img.alt = '';
    img.draggable = false;
    const wins = timesBeaten(game.state, o.id);
    const b = button([img, pips(wins)], () => {
      foe = o;
      show();
    }, 'face');
    b.setAttribute('aria-label', `${o.name}${race ? `, ${wins} of ${WINS_EACH} wins as ${aRace(race)}` : ''}`);
    return b;
  });
  const show = () => {
    faces.forEach((b, i) => b.setAttribute('aria-pressed', OPPONENTS[i] === foe));
    const wins = game.state.wins[foe.id], build = foeBuild(foe, rival), { stats } = foeFighter(foe, ANY_RACE, build);
    stage.replaceChildren(showPortrait(foe.appearance), title, bodyOf({ loadout: foeLoadout(foe, ANY_RACE, build.cards), companion: foeCompanion(ANY_RACE, build.cards) }, `${foe.name}’s`), levelButton());
    title.replaceChildren(el('h1', '', foe.name), el('p', '', `Unknown race${wins ? `, beaten ${wins}×` : ''}`), racesBeaten(foe));
    info.replaceChildren(
      statList({ ...stats, health: Math.round(stats.health * healthScale(rival)) }),
      el('p', 'foe__strength', 'Average strength ', el('b', '', String(foeStrength(foe, build))), ...(game.state.race ? [' · Yours ', el('b', '', String(yourStrength(game.state)))] : [])),
      el('p', 'foe__reward', `Win: ${shardText(shardsFor(foe, level, true))} · Loss: ${shardText(shardsFor(foe, level, false))}`),
      ...(race ? [nextPrize()] : []),
    );
  };
  /** How far the packs are that the last win with this race pays. */
  function nextPrize() {
    const left = WINS_EACH - timesBeaten(game.state, foe.id);
    if (left) return el('p', 'foe__prize', `${left} more ${left === 1 ? 'win' : 'wins'} as ${aRace(race)}: ${packText(foe.reward.packs)}`);
    const all = Object.keys(RACES).every((r) => timesBeaten(game.state, foe.id, r) === WINS_EACH);
    return el('p', 'foe__prize is-done', all ? 'Done with every race on this level.' : `Done as ${aRace(race)}. Another race pays packs again.`);
  }
  show();
  const fight = button('Fight', () => onFight(foe.id), 'button button--main');
  return el('section', 'screen foe', stage, info, el('div', 'faces', ...faces), el('div', 'actions', button('See cards', openLoadout), fight));
}
