import { RARITIES, SLOT_NAMES } from '../../data/theme.js';
import { ATTUNED, CRIT_CHANCE, PART_MULTIPLIER } from '../../data/balance.js';
import { effectText, PASSIVES, passiveText, roundsText } from '../../data/effects.js';
import { RACES } from '../../data/races.js';
import { raceOf } from '../core/copies.js';
import { isMatched, passiveAt, powerAt, statsAt } from '../core/game.js';
import { icon } from './dom.js';
import { FOILS } from './foil.js';

export const rarityOf = (card) => RARITIES.find((r) => r.id === card.rarity);

export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
}

export function emblem(race) {
  const node = el('span', 'emblem', icon(RACES[race].icon));
  node.style.color = RACES[race].color;
  return node;
}

/** How createCard should show a copy the player has. */
export const lookOf = (state, key, level = state.cards[key] ?? 1) => ({ level, race: raceOf(key), matched: isMatched(state, key) });

export function rarityIcon(rarity) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-1.5 -1.5 27 27');
  svg.setAttribute('class', 'rarity-icon');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(NS, 'path');
  shape.setAttribute('d', rarity.icon);
  shape.setAttribute('fill-rule', 'evenodd');
  svg.append(shape);
  return svg;
}

function image(src, className) {
  const img = el('img', className);
  img.src = src;
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  return img;
}

// Layers that slide as the card turns. The number is how far, as a percentage
// of the layer's own size. Only the focused card ever moves them.
function depth(node, amount) {
  node.dataset.depth = amount;
  return node;
}

export const artUrl = (name, small = false) => `art/${small ? 'small/' : ''}${name}.webp`;

export const critOdds = (card) => `${Number((CRIT_CHANCE[card.rarity] * 100).toFixed(1))}%`;

export const slotList = (card) => card.slots.map((s) => SLOT_NAMES[s].toLowerCase()).join(' or ');

export function describe(card) {
  return card.kind === 'part' ? `${SLOT_NAMES[card.slot]} part` : { passive: 'Permanent passive', companion: 'Companion' }[card.kind] ?? 'Ability';
}

function numbers(card, level, matched) {
  const stats = card.stats && statsAt(card, level, matched);
  const [type, amount] = card.passive ? passiveAt(card, level, matched) : [];
  const pairs = type ? PASSIVES[type].numbers(amount) : card.kind === 'part'
    ? [['Health', stats.health], ['Attack', stats.attack], ['Defense', stats.defense], ['Speed', stats.speed]]
    : card.kind === 'companion' ? [['Power', powerAt(card, level, matched)], ['Rounds', roundsText(card.every)], ['Health', `+${stats.health}`]]
    : [['Power', powerAt(card, level, matched)], ['Cooldown', card.cooldown ? `${card.cooldown} ${card.cooldown === 1 ? 'turn' : 'turns'}` : 'None']];
  const list = el('dl', 'card__numbers');
  for (const [label, value] of pairs) list.append(el('div', '', el('dt', '', label), el('dd', '', String(value))));
  return list;
}

function raceNote(race, matched) {
  const bonus = `+${Math.round((ATTUNED - 1) * 100)}%`, { name } = RACES[race];
  return matched ? el('span', 'card__match', `${name}: ${bonus} for you.`) : el('span', '', `${bonus} for ${/^[AO]/.test(name) ? 'an' : 'a'} ${name}.`);
}

function rules(card, level, race, matched) {
  const note = race ? raceNote(race, matched) : null;
  if (card.kind === 'passive') return [el('p', '', passiveText(passiveAt(card, level, matched))), el('p', 'card__fits', 'Always on. ', note)];
  if (card.kind === 'part') return [el('p', '', `Abilities deal ×${PART_MULTIPLIER[card.rarity]}, critical chance ${critOdds(card)}.`), note && el('p', 'card__fits', note)];
  return [card.effect ? el('p', '', effectText(card.effect)) : null, el('p', 'card__fits', card.kind === 'companion' ? 'Strikes by itself. ' : `Fits ${slotList(card)}. `, note)];
}

// Frame shapes are painted over the picture instead of clipping it, because a
// clipped picture that moves must be cut out again on every frame.
// Units are 1% of the card's width, from the window's top left corner.
const MATS = {
  rare: ['0 0 90 77', 'M0 0H7L0 7ZM90 0H83L90 7Z'],
  epic: ['0 0 90 72', 'M0 0H90V28.8L86.4 18.7L77.4 10L63 4.3L45 0L27 4.3L12.6 10L3.6 18.7L0 28.8Z'],
};
function mat([box, d]) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', box);
  svg.setAttribute('class', 'card__mat');
  const shape = document.createElementNS(NS, 'path');
  shape.setAttribute('d', d);
  svg.append(shape);
  return svg;
}

function foil(name, full, amount) {
  if (!full) return el('div', `card__bands card__bands--${name}`);
  const canvas = FOILS[name]();
  canvas.className = 'card__bands';
  return depth(canvas, amount);
}

/** mode 'full' has every layer and the rules text. 'thumb' is static. */
export function createCard(card, mode = 'full', { level = 1, known = true, race = null, matched = false } = {}) {
  const rarity = rarityOf(card);
  const full = mode === 'full';
  const is = (id) => card.rarity === id;
  const subject = depth(image(artUrl(card.art.subject, !full), 'card__subject'), -1.8);
  const frame = el('div', 'card__window', depth(image(artUrl(card.art.background, !full), 'card__bg'), 1.6));
  const body = el('div', 'card__body', el('div', 'card__glow'), el('div', 'card__plate'), frame);

  if (is('epic')) {
    // The one subject that leaves its frame.
    if (full) frame.append(el('div', 'card__mist'));
    body.append(mat(MATS.epic), subject);
  } else {
    if (is('legendary')) frame.append(foil('spectrum', full, 14));
    if (is('mythic')) frame.append(foil('blood', full, 14));
    frame.append(subject);
    if (is('rare')) frame.append(foil('rare', full, 16));
    if ((is('legendary') || is('mythic')) && full) frame.append(foil('glints', full, -16));
    if (is('rare')) body.append(mat(MATS.rare));
    if (is('legendary')) body.append(el('div', 'card__filigree'));
    if (is('mythic')) body.append(image(artUrl('frame-mythic', !full), 'card__frame'));
  }

  const info = el('div', 'card__info', el('h2', `card__name${card.name.length > 18 ? ' card__name--long' : ''}`, known ? card.name : 'Undiscovered'));
  if (full) info.append(el('p', 'card__type', `${rarity.name} · ${describe(card)} · Level ${level}`), numbers(card, level, matched), el('div', 'card__rules', ...rules(card, level, race, matched).filter(Boolean)));
  body.append(info, el('div', 'card__gem', rarityIcon(rarity)));
  if (race && known) {
    const badge = emblem(race);
    badge.classList.add('card__race');
    if (matched) badge.classList.add('is-matched');
    body.append(badge);
  }

  const node = el('article', `card card--${mode} card--${card.rarity}${known ? '' : ' card--unknown'}`, body);
  node.style.setProperty('--rarity', rarity.color);
  return node;
}
