// A companion, standing at the feet of its owner. It is put together from the parts in
// art/pet/, looks to the left, and moves as data/companions.js says.
import { COMPANIONS } from '../../data/companions.js';
import { cardOf } from '../core/copies.js';
import { el, rarityOf } from './card.js';

/** From percent of the companion's square to percent of its pictures, which are 2% larger on every side. */
const inPicture = (percent) => `${((percent + 2) / 1.04).toFixed(1)}%`;

/** How a companion strikes: a way, with the pictures and the sound that belong to it. */
export const strikeOf = (key) => COMPANIONS[cardOf(key).id].strike;

function part(id, [name, pivot, seconds, move = {}]) {
  const img = el('img', pivot ? 'is-moving' : '');
  Object.assign(img, { src: `art/pet/${id}-${name}.webp`, alt: '', draggable: false });
  if (!pivot) return img;
  img.style.transformOrigin = pivot.map(inPicture).join(' ');
  img.style.animationDuration = `${seconds}s`;
  for (const [k, v] of Object.entries(move)) img.style.setProperty(`--${k}`, `${v}${{ turn: 'deg', x: '%', y: '%' }[k] ?? ''}`);
  return img;
}

export function createCompanion(key) {
  const card = cardOf(key), { parts, hovers } = COMPANIONS[card.id];
  // Outside to inside: place, jumps, the side it looks to, idle movement, pictures.
  const node = el('div', `pet pet--${card.rarity}${hovers ? ' pet--hovers' : ''}`, el('div', 'pet__shadow'),
    el('div', 'pet__move', el('div', 'pet__turn', el('div', 'pet__aura'), el('div', 'pet__idle', ...parts.map((p) => part(card.id, p))))));
  node.style.setProperty('--rarity', rarityOf(card).color);
  return node;
}

/** Jumps at the target or leans towards it, so that it lands or spits after hit milliseconds. */
export function leap(pet, target, { way, hit, up }) {
  const owner = pet.parentElement, [a, b] = [pet, target].map((n) => n.getBoundingClientRect());
  const across = b.left + b.width / 2 - (a.left + a.width / 2), toward = Math.sign(across);
  const step = (offset, x, y, turn, wide = 1, tall = 1, easing = 'ease-in-out') => ({ offset, easing, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn * toward}deg) scale(${wide}, ${tall})` });
  let frames, lasts = 2;
  if (way === 'pounce') {
    // It stops in front of the target's middle, and bounces back.
    const x = across - toward * (b.width * 0.16 + a.width * 0.2), y = b.top + b.height * 0.56 - (a.top + a.height / 2), high = up * b.height;
    frames = [step(0, 0, 0, 0), step(0.16, -toward * a.width * 0.08, 0, -6, 1.14, 0.8, 'ease-out'), step(0.33, x * 0.5, y * 0.5 - high, -10, 0.95, 1.1, 'ease-in'),
      step(0.5, x, y, 14, 1.16, 1.1), step(0.6, x, y, 12, 1.16, 1.1, 'ease-out'), step(0.78, x * 0.5, y * 0.4 - high * 0.6, -4, 1, 1, 'ease-in'), step(0.92, 0, 0, 0, 1.12, 0.84), step(1, 0, 0, 0)];
  } else {
    const w = a.width;
    lasts = 1.7;
    frames = [step(0, 0, 0, 0), step(0.18, -toward * w * 0.14, 0, -11, 1.07, 0.93, 'ease-in'), step(0.28, toward * w * 0.1, -w * 0.06, 9, 1.06, 1.05), step(0.68, toward * w * 0.1, -w * 0.04, 7, 1.04, 1.03), step(1, 0, 0, 0)];
  }
  owner.style.zIndex = 1; // in front of the one it jumps at
  pet.querySelector('.pet__move').animate(frames, { duration: hit * lasts }).finished.catch(() => {}).then(() => owner.style.removeProperty('z-index'));
}
