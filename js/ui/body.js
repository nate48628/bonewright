// A character, yours or an opponent's, built from its body parts, with its companion. Each
// limb is its card's own drawing, and moves and glows according to its rarity.
import { FIGURES, LANDS, RECOILS } from '../../data/attacks.js';
import { FIGURE, FIT } from '../../data/body.js';
import { SLOTS } from '../../data/balance.js';
import { cardOf } from '../core/copies.js';
import { el, rarityOf } from './card.js';
import { createCompanion } from './companion.js';

function limb(slot, card, mirrored) {
  const box = FIGURE[slot], fit = FIT[card.id] ?? {};
  const img = el('img');
  img.src = `art/body/${card.id}.webp`;
  img.alt = '';
  img.draggable = false;
  img.style.objectPosition = `50% ${{ top: '0%', center: '50%', bottom: '100%' }[box.hold]}`;
  const rarity = rarityOf(card);
  // Outside to inside: place, idle movement, attack movement, picture.
  const strike = el('div', 'limb__strike', card.rarity === 'common' ? null : el('div', 'limb__aura'), img, ...(card.rarity === 'legendary' ? [0, 1, 2].map((i) => el('i', `spark spark--${i}`)) : []));
  const node = el('div', `limb limb--${slot} limb--${card.rarity}${fit.behind ? ' limb--behind' : ''}${fit.wing ? ' limb--wing' : ''}`, el('div', 'limb__idle', strike));
  for (const side of ['left', 'top', 'width', 'height']) node.style[side] = `${box[side]}%`;
  if (mirrored) node.style.left = `${100 - box.left - box.width}%`;
  const turn = slot === 'arms' ? fit.turn ?? -157 : fit.turn ?? 0;
  node.style.transform = `${mirrored ? 'scaleX(-1) ' : ''}translate(${fit.x ?? 0}%, ${fit.y ?? 0}%) rotate(${turn}deg) scale(${fit.scale ?? 1})`;
  node.style.setProperty('--rarity', rarity.color);
  node.dataset.slot = slot;
  return node;
}

/** Draws what a player or an opponent has equipped. A passive glows behind the limbs. */
export function bodyOf({ loadout, companion = null, passive = null }, whose) {
  const parts = Object.fromEntries(SLOTS.map((slot) => [slot, loadout[slot].part]));
  const node = el('div', 'body', el('div', 'body__shadow'), ...(passive ? [el('div', `body__passive body__passive--${cardOf(passive).passive[0]}`)] : []));
  const names = SLOTS.map((slot) => {
    const card = cardOf(parts[slot]);
    return `${rarityOf(card).name} ${card.name}`;
  });
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', `${whose} character: ${names.join(', ')}${companion ? `, with ${cardOf(companion).name}` : ''}`);
  const figure = el('div', 'body__figure');
  for (const slot of Object.keys(FIGURE)) {
    const card = cardOf(parts[slot]);
    figure.append(limb(slot, card, false));
    if (slot === 'arms') figure.append(limb(slot, card, true));
  }
  node.append(figure, ...(companion ? [createCompanion(companion)] : []));
  return node;
}

const figureOf = (body) => body.querySelector('.body__figure');

// How each limb strikes: how it winds up, then where it lands. The figure moves with it.
const STRIKES = {
  head: ['translateY(8%) rotate(-10deg)', 'translateY(-26%) scale(1.22) rotate(8deg)'],
  torso: ['translateY(5%) scale(.95)', 'translateY(-16%) scale(1.2)'],
  arms: ['rotate(-24deg)', 'rotate(118deg) scale(1.15)'],
  wing: ['rotate(28deg)', 'rotate(-34deg) scale(1.1)'],
  legs: ['translateY(3%)', 'translateY(-20%) scale(1.1) rotate(-9deg)'],
};
/** toward is the side the other fighter stands on: -1 for left, 1 for right. It lands after hit milliseconds. */
export function strike(body, slot, toward, { figure, hit }) {
  const time = { duration: hit / LANDS, easing: 'ease-in-out' };
  body.style.zIndex = 1; // in front of the one it hits
  figureOf(body).animate([{ transform: 'none' }, ...FIGURES[figure].map(([offset, x, y, turn]) => ({ offset, transform: `translate(${x * toward}%, ${y}%) rotate(${turn * toward}deg)` })), { transform: 'none' }], time).finished.catch(() => {}).then(() => body.style.removeProperty('z-index'));
  for (const node of body.querySelectorAll(`.limb--${slot} .limb__strike`)) {
    const [back, forward] = STRIKES[node.closest('.limb--wing') ? 'wing' : slot];
    node.animate([{ transform: 'none' }, { transform: back, offset: 0.3 }, { transform: forward, offset: LANDS }, { transform: forward, offset: 0.68 }, { transform: 'none' }], time);
  }
}
export function flinch(body, away, recoil) {
  const steps = [[0, 0, 0], ...RECOILS[recoil], [0, 0, 0]].map(([x, y, turn, wide = 1, tall = 1]) => ({ transform: `translate(${x * away}%, ${y}%) rotate(${turn * away}deg) scale(${wide}, ${tall})` }));
  figureOf(body).animate(steps, { duration: recoil === 'back' ? 420 : 500, easing: 'ease-out' });
}

/** Walks in from its own side of the screen, -1 for left and 1 for right, and the companion hops after it. */
export function walkIn(body, from) {
  const step = (x, turn) => ({ transform: `translateX(${x * from}%) rotate(${turn}deg)` });
  figureOf(body).animate([step(170, 0), step(126, 4), step(84, -4), step(42, 4), step(0, 0)], { duration: 620, easing: 'ease-out', fill: 'backwards' });
  const hop = (x, y) => ({ transform: `translate(${x * from}%, ${y}%)` });
  body.querySelector('.pet__move')?.animate([hop(330, 0), hop(270, -26), hop(200, 0), hop(135, -24), hop(68, 0), hop(32, -16), hop(0, 0)], { duration: 760, delay: 90, easing: 'ease-out', fill: 'backwards' });
}
/** A card that was just swapped springs into place. */
export function pop(body, slot) {
  for (const node of body.querySelectorAll(slot === 'companion' ? '.pet__move' : `.limb--${slot} .limb__strike`)) {
    node.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.45 }, { transform: 'scale(.94)', offset: 0.7 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
  }
}
