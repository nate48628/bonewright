// Every card you own is attuned to a race. A copy is named by both, like
// "crow-peck@orc", so the same card can be owned once for each race.
import { CARD_BY_ID } from '../../data/cards.js';
import { RACES } from '../../data/races.js';

export const keyFor = (id, race) => `${id}@${race}`;
export const baseOf = (key) => key.split('@')[0];
export const raceOf = (key) => key.split('@')[1];
export const cardOf = (key) => CARD_BY_ID.get(baseOf(key));

export function isCopy(key) {
  if (typeof key !== 'string') return false;
  const [id, race, ...rest] = key.split('@');
  return rest.length === 0 && CARD_BY_ID.has(id) && race !== undefined && Object.hasOwn(RACES, race);
}
