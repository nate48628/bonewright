// Several packs opened together. They land on a fan one after the other while a
// number counts them. Only transforms and opacity move.
import { PACK_TYPES } from '../../data/odds.js';
import { play } from '../audio.js';
import { el } from './card.js';
import { createPack } from './pack.js';

const MOST_SHOWN = 7; // the number tells the rest
const MOST_STEPS = 20;
const LEAN = 14; // degrees, for the outermost packs

/** packs lists the front one first. settle() ends the counting at once. */
export function createPile(type, count) {
  const shown = Math.min(count, MOST_SHOWN), wide = Math.ceil((shown - 1) / 2);
  const packs = [], fan = el('div', 'pile__fan');
  for (let i = 0; i < shown; i++) {
    const pack = createPack(type, i > 0);
    const place = el('div', 'pile__pack is-waiting', pack);
    place.style.setProperty('--turn', `${i && (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (LEAN / wide)}deg`);
    packs.push(pack);
    fan.prepend(place);
  }
  const number = el('strong', '', '0');
  const total = el('p', 'pile__count', number, el('span', '', `${PACK_TYPES[type].name}s`));
  const node = el('div', 'pile', fan, total);

  const steps = Math.min(count, MOST_STEPS), pause = Math.min(1900, 450 + count * 130) / steps;
  let step = 0, landed = 0, timer = null, settled = false;
  const land = (moving) => {
    // The outermost packs come first, and the front one last.
    const place = packs[shown - 1 - landed].parentElement;
    landed += 1;
    place.classList.remove('is-waiting');
    if (moving) place.firstChild.animate([{ transform: `translateY(-150%) rotate(${landed % 2 ? 16 : -16}deg) scale(1.12)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.3,.7,.4,1)' });
  };
  const finish = () => {
    settled = true;
    number.textContent = count.toLocaleString();
    total.classList.add('is-full');
  };
  const next = () => {
    if (settled || !node.isConnected) return;
    step += 1;
    while (landed < Math.ceil((step * shown) / steps)) land(true);
    play('stack', step / steps);
    if (step === steps) {
      finish();
      play('stacked');
      number.animate([{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      return;
    }
    number.textContent = Math.round((count * step) / steps).toLocaleString();
    number.animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 120, easing: 'ease-out' });
    timer = setTimeout(next, pause);
  };
  return {
    node, packs, total,
    start: next,
    settle() {
      if (settled) return;
      clearTimeout(timer);
      while (landed < shown) land(false);
      finish();
    },
  };
}
