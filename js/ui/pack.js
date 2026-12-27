// A foil pack. Its highlights are a second picture, lit from the other side,
// which fades as the light moves. Only opacity and transforms ever change.
import { PACK_TYPES } from '../../data/odds.js';
import { tilt } from '../tilt.js';
import { el } from './card.js';
import { quality } from './quality.js';

const half = (name, art, plain) => {
  const layers = (plain ? [art] : [art, `${art}-glint`]).map((file, i) => {
    const node = el('div', i ? 'pack__glint' : 'pack__art');
    node.style.backgroundImage = `url("art/${file}.webp")`;
    return node;
  });
  return el('div', `pack__${name}`, el('div', 'pack__sheet', ...layers, ...(plain ? [] : [el('div', 'pack__sheen')])));
};

/** A plain pack has no moving light, for those behind another. */
export function createPack(type, plain = false) {
  const art = `pack-${PACK_TYPES[type].art}`;
  return el('div', 'pack', half('rest', art, plain), half('top', art, plain));
}

/** Lets a drag, or tilting the phone, move the light. Without either, it drifts. */
export function lightPack(pack) {
  const glints = pack.querySelectorAll('.pack__glint'), sheens = pack.querySelectorAll('.pack__sheen');
  let at = 0.5, goal = null;
  const frame = (ms) => {
    if (!pack.isConnected) return;
    requestAnimationFrame(frame);
    const drift = quality.still ? 0.5 : 0.5 + Math.sin(ms / 1500) * 0.5;
    const next = at + ((goal ?? (tilt.active ? 0.5 + tilt.x / 2 : drift)) - at) * 0.12;
    if (Math.abs(next - at) < 0.0005 && ms > 0 && pack.dataset.lit) return;
    at = next;
    pack.dataset.lit = '1';
    for (const n of glints) n.style.opacity = (0.08 + 0.92 * Math.abs(at * 2 - 1)).toFixed(3);
    for (const n of sheens) n.style.transform = `translateX(${(at * 200 - 100).toFixed(1)}%)`;
  };
  requestAnimationFrame(frame);
  return (x) => (goal = x === null ? null : Math.max(0, Math.min(1, x)));
}
