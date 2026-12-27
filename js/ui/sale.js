// Selling cards. It cannot be undone, so it always asks first.
import { RARITIES } from '../../data/theme.js';
import { cardOf } from '../core/copies.js';
import { sell, sellPrice } from '../core/game.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { toast } from './dom.js';
import { shardText } from './prize.js';
import { confirmFirst } from './panels.js';

export const priceOf = (keys) => keys.reduce((sum, key) => sum + sellPrice(key), 0);
const cardsText = (n) => `${n.toLocaleString()} ${n === 1 ? 'card' : 'cards'}`;

export function askToSell(keys, done) {
  const total = shardText(priceOf(keys));
  const counts = RARITIES.map((r) => [keys.filter((k) => cardOf(k).rarity === r.id).length, r.name]).filter(([n]) => n).map(([n, name]) => `${n} ${name}`);
  confirmFirst(`Sell ${cardsText(keys.length)}?`, `${counts.join(', ')}. You get ${total}. This cannot be undone.`, `Sell for ${total}`, () => {
    if (!game.commit((s) => sell(s, keys))) return;
    play('shards');
    toast(`Sold ${cardsText(keys.length)} for ${total}.`);
    done?.();
  });
}
