import { RARITIES, SLOT_NAMES } from '../../data/theme.js';
import { PART_MULTIPLIER } from '../../data/balance.js';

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

/** mode 'full' has every layer and the rules text. 'thumb' is static. */
export function createCard(card, mode = 'full') {
  const rarity = rarityOf(card);
  const full = mode === 'full';
  const frame = el('div', 'card__window', depth(image(card.art.background, 'card__bg'), 1.6));
  if (card.rarity === 'epic' && full) frame.append(el('div', 'card__mist'), el('div', 'card__mist card__mist--back'));

  const body = el('div', 'card__body',
    el('div', 'card__glow'),
    el('div', 'card__plate'),
    frame,
    depth(image(card.art.subject, 'card__subject'), -1.8),
  );

  if (card.rarity === 'rare' || card.rarity === 'legendary') {
    const foil = el('div', 'card__foil', depth(el('div', 'card__bands'), 22));
    if (full) foil.append(depth(el('div', 'card__glare'), 30));
    body.append(foil);
  }
  if (card.rarity === 'legendary') body.append(el('div', 'card__filigree'));

  const info = el('div', 'card__info', el('h2', 'card__name', card.name));
  if (full) info.append(el('p', 'card__type', `${rarity.name} · ${describe(card)}`), numbers(card), el('div', 'card__rules', ...rules(card)));
  body.append(info, el('div', 'card__gem', rarityIcon(rarity)));

  const node = el('article', `card card--${mode} card--${card.rarity}`, body);
  node.style.setProperty('--rarity', rarity.color);
  return node;
}
