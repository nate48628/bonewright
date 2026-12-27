import { RARITIES, SLOT_NAMES } from '../../data/theme.js';
import { PART_MULTIPLIER } from '../../data/balance.js';
import { FOILS } from './foil.js';

export const rarityOf = (card) => RARITIES.find((r) => r.id === card.rarity);

export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
}

export function rarityIcon(rarity) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-1.5 -1.5 27 27');
  svg.setAttribute('class', 'rarity-icon');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(NS, 'path');
  shape.setAttribute('d', rarity.icon);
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

const slotList = (card) => card.slots.map((s) => SLOT_NAMES[s].toLowerCase()).join(' or ');

export function describe(card) {
  return card.kind === 'part' ? `${SLOT_NAMES[card.slot]} part` : 'Ability';
}

function numbers(card) {
  const pairs = card.kind === 'part'
    ? [['Health', card.stats.health], ['Attack', card.stats.attack], ['Defense', card.stats.defense], ['Speed', card.stats.speed]]
    : [['Power', card.power], ['Cooldown', `${card.cooldown} ${card.cooldown === 1 ? 'turn' : 'turns'}`]];
  const list = el('dl', 'card__numbers');
  for (const [label, value] of pairs) list.append(el('div', '', el('dt', '', label), el('dd', '', String(value))));
  return list;
}

function rules(card) {
  if (card.kind === 'part') return [el('p', '', `Attached abilities deal ×${PART_MULTIPLIER[card.rarity]} damage.`)];
  return [card.effect ? el('p', '', card.effect.text) : null, el('p', 'card__fits', `Fits ${slotList(card)}.`)];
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
export function createCard(card, mode = 'full') {
  const rarity = rarityOf(card);
  const full = mode === 'full';
  const is = (id) => card.rarity === id;
  const subject = depth(image(card.art.subject, 'card__subject'), -1.8);
  const frame = el('div', 'card__window', depth(image(card.art.background, 'card__bg'), 1.6));
  const body = el('div', 'card__body', el('div', 'card__glow'), el('div', 'card__plate'), frame);

  if (is('epic')) {
    // The one subject that leaves its frame.
    if (full) frame.append(el('div', 'card__mist'));
    body.append(mat(MATS.epic), subject);
  } else {
    if (is('legendary')) frame.append(foil('spectrum', full, 14));
    frame.append(subject);
    if (is('rare')) frame.append(foil('rare', full, 16));
    if (is('legendary') && full) frame.append(foil('glints', full, -16));
    if (is('rare')) body.append(mat(MATS.rare));
    if (is('legendary')) body.append(el('div', 'card__filigree'));
  }

  const info = el('div', 'card__info', el('h2', 'card__name', card.name));
  if (full) info.append(el('p', 'card__type', `${rarity.name} · ${describe(card)}`), numbers(card), el('div', 'card__rules', ...rules(card)));
  body.append(info, el('div', 'card__gem', rarityIcon(rarity)));

  const node = el('article', `card card--${mode} card--${card.rarity}`, body);
  node.style.setProperty('--rarity', rarity.color);
  return node;
}
