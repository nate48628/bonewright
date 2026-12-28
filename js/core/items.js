// Buying and wearing cosmetic items. They never change a battle.
import { ITEM_KINDS, itemById } from '../../data/items.js';

export const nothingWorn = () => Object.fromEntries(Object.keys(ITEM_KINDS).map((kind) => [kind, null]));

/** Pays for an item and puts it to use at once. */
export function buyItem(state, id) {
  const item = itemById(id);
  if (!item || state.items.includes(id) || state.shards < item.price) return false;
  state.shards -= item.price;
  state.items.push(id);
  state.wearing[item.kind] = id;
  return true;
}

/** Puts an owned item to use, or takes it off if it already is. One of each kind. */
export function useItem(state, id) {
  const item = itemById(id);
  if (!item || !state.items.includes(id)) return false;
  state.wearing[item.kind] = state.wearing[item.kind] === id ? null : id;
  return true;
}
