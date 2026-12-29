// Card sets, and opening packs with everything that comes of it. A set is all cards of
// one rarity, attuned to one race, and is named by both, like "rare@orc".
import { EVERY_CARD_PRIZE, SET_PRIZES } from '../../data/balance.js';
import { CARDS } from '../../data/cards.js';
import { RACES } from '../../data/races.js';
import { baseOf, keyFor } from './copies.js';
import { openPack } from './game.js';
import { levelUp } from './levels.js';

const COPIES = Object.fromEntries(Object.keys(SET_PRIZES).flatMap((rarity) => Object.keys(RACES).map((race) => [keyFor(rarity, race), CARDS.filter((c) => c.rarity === rarity).map((c) => keyFor(c.id, race))])));
export const SET_IDS = Object.keys(COPIES);

/** One more: every card in the game found, whatever race it is attuned to. */
export const EVERY_CARD = 'every-card';
export const ALL_SETS = [...SET_IDS, EVERY_CARD];

export const setSize = (id) => (id === EVERY_CARD ? CARDS.length : COPIES[id].length);
/** How many cards of a set the player has now. */
export const setCount = (state, id) => (id === EVERY_CARD ? state.found.length : COPIES[id].filter((key) => state.cards[key]).length);
/** What finishing a set pays, in Gilded packs. */
export const setPrize = (id) => (id === EVERY_CARD ? EVERY_CARD_PRIZE : SET_PRIZES[baseOf(id)]);
export const isComplete = (state, id) => setCount(state, id) === setSize(id);

/** Pays for each set that has just been completed. It stays finished if cards are sold. */
export function finishSets(state) {
  const done = ALL_SETS.filter((id) => !state.sets.includes(id) && isComplete(state, id));
  for (const id of done) state.packs.gilded += setPrize(id);
  state.sets.push(...done);
  return done;
}

/**
 * Opens packs like openPack does. Sets they complete pay at once, and the level goes up if
 * cards were all it still needed. The reveal remembers both, to show them after the cards.
 */
export function openPacks(state, type, options) {
  const reveal = openPack(state, type, options);
  if (!reveal) return null;
  reveal.sets = finishSets(state);
  if (levelUp(state)) reveal.level = state.level;
  return reveal;
}

/** For each card being shown, whether it is the first of its kind the player ever found. */
export function firstFinds({ found, reveal }) {
  const unseen = new Set(found.slice(reveal.found));
  return reveal.cards.map((c) => unseen.delete(baseOf(c.id)));
}
