// Game rules. Functions change the state they are given and return what
// happened. They never touch the screen or storage.
import { CARD_BY_ID } from '../../data/cards.js';
import { EXTRA_SHARDS, LEVEL_BONUS, MAX_LEVEL, PACK_PRICE, PART_MULTIPLIER, SLOTS, STARTER } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { RARITY_ORDER, rollPack } from './packs.js';

export const SAVE_VERSION = 1;

export function newGame() {
  const loadout = structuredClone(STARTER.loadout);
  const cards = {};
  for (const slot of SLOTS) {
    for (const id of [loadout[slot].part, ...loadout[slot].abilities]) if (id) cards[id] = 1;
  }
  return {
    version: SAVE_VERSION,
    shards: 0,
    packs: { ...Object.fromEntries(Object.keys(PACK_TYPES).map((t) => [t, 0])), standard: STARTER.packs },
    opened: 0,
    cards, // id: level, 1 to 5
    loadout,
    legends: [], // every Legendary ever pulled: { id, pack, date }
    reveal: null, // a pack whose cards are saved but not all shown yet
  };
}

// ---------- cards ----------
export const levelScale = (level) => 1 + LEVEL_BONUS * (level - 1);
const tidy = (n) => Math.round(n * 10) / 10;
export const statsAt = (card, level) => Object.fromEntries(Object.entries(card.stats).map(([k, v]) => [k, tidy(v * levelScale(level))]));
export const powerAt = (card, level) => tidy(card.power * levelScale(level));

/** Adds one copy. Returns what it did: new, upgraded, or turned into shards. */
export function addCard(state, id) {
  const level = state.cards[id] ?? 0;
  if (level >= MAX_LEVEL) {
    const shards = EXTRA_SHARDS[CARD_BY_ID.get(id).rarity];
    state.shards += shards;
    return { id, isNew: false, level, shards };
  }
  state.cards[id] = level + 1;
  return { id, isNew: level === 0, level: level + 1, shards: 0 };
}

// ---------- packs ----------
export function buyPack(state) {
  if (state.shards < PACK_PRICE) return false;
  state.shards -= PACK_PRICE;
  state.packs.standard += 1;
  return true;
}

export const packCount = (state) => Object.values(state.packs).reduce((a, b) => a + b, 0);

/** Opens one pack. The cards are owned as soon as this returns. */
export function openPack(state, type = 'standard', { roll = rollPack, now = new Date() } = {}) {
  if (state.reveal || !(state.packs[type] > 0)) return null;
  const ids = roll(type);
  state.packs[type] -= 1;
  state.opened += 1;
  const results = ids.map((id) => addCard(state, id));
  for (const id of ids) {
    if (CARD_BY_ID.get(id).rarity === 'legendary') state.legends.push({ id, pack: state.opened, date: now.toISOString() });
  }
  // Shown lowest rarity first. The sort is stable, so copies of a card stay in
  // the order they were added and their levels still count upwards.
  const rank = (r) => RARITY_ORDER.indexOf(CARD_BY_ID.get(r.id).rarity);
  results.sort((a, b) => rank(a) - rank(b));
  state.reveal = { pack: state.opened, type, cards: results, next: 0 };
  return state.reveal;
}

// ---------- equipping ----------
export function findEquipped(state, id) {
  for (const slot of SLOTS) {
    const { part, abilities } = state.loadout[slot];
    if (part === id) return { slot, index: -1 };
    const index = abilities.indexOf(id);
    if (index >= 0) return { slot, index };
  }
  return null;
}

/** Power of an ability once the body part it sits on is counted. */
export function abilityPowerIn(state, id, slot) {
  const part = CARD_BY_ID.get(state.loadout[slot].part);
  return tidy(CARD_BY_ID.get(id).power * levelScale(state.cards[id] ?? 1) * PART_MULTIPLIER[part.rarity]);
}

/** Where "Equip now" would put a card: a free space first, else the weakest. */
export function equipTarget(state, id) {
  const card = CARD_BY_ID.get(id);
  if (card.kind === 'part') return { slot: card.slot, index: -1, replaces: state.loadout[card.slot].part };
  const places = card.slots.flatMap((slot) => state.loadout[slot].abilities.map((replaces, index) => ({ slot, index, replaces })));
  const worth = (p) => (p.replaces ? abilityPowerIn(state, p.replaces, p.slot) : -1);
  const bonus = (p) => PART_MULTIPLIER[CARD_BY_ID.get(state.loadout[p.slot].part).rarity];
  return places.sort((a, b) => worth(a) - worth(b) || bonus(b) - bonus(a))[0];
}

export function equip(state, id, target = equipTarget(state, id)) {
  const card = CARD_BY_ID.get(id);
  if (!state.cards[id] || findEquipped(state, id)) return false;
  const fits = card.kind === 'part' ? target.index === -1 && target.slot === card.slot : target.index >= 0 && card.slots.includes(target.slot);
  if (!fits) return false;
  if (card.kind === 'part') state.loadout[target.slot].part = id;
  else state.loadout[target.slot].abilities[target.index] = id;
  return true;
}
