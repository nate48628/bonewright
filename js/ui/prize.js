import { PACK_TYPES } from '../../data/odds.js';
import { el } from './card.js';

export const shardText = (n) => `${n.toLocaleString()} ${n === 1 ? 'shard' : 'shards'}`;

/** { gilded: 2 } as "2 gilded packs". */
export const packText = (packs) => Object.entries(packs).map(([t, n]) => `${n} ${PACK_TYPES[t].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(' and ');

/** The same as small pictures: one for each pack, or one and a number if there are many. */
export function packPictures(packs) {
  const picture = (type) => {
    const img = el('img');
    img.src = `art/pack-${type}.webp`;
    img.alt = '';
    return img;
  };
  const node = el('span', 'prizes', ...Object.entries(packs).flatMap(([type, n]) => (n > 2 ? [picture(type), `×${n}`] : Array.from({ length: n }, () => picture(type)))));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', packText(packs));
  return node;
}
