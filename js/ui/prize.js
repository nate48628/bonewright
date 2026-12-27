import { PACK_TYPES } from '../../data/odds.js';

export const shardText = (n) => `${n.toLocaleString()} ${n === 1 ? 'shard' : 'shards'}`;

/** "2 gilded packs and 150 shards" */
export function prizeText({ shards, packs }) {
  const list = Object.entries(packs).map(([t, n]) => `${n} ${PACK_TYPES[t].name.toLowerCase()}${n > 1 ? 's' : ''}`);
  return `${list.join(', ')} and ${shardText(shards)}`;
}
