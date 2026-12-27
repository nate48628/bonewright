// Game rules. Functions change the state they are given and return what
// happened. They never touch the screen or storage.
import { CARD_BY_ID } from '../../data/cards.js';
import { ABILITIES_PER_PART, EXTRA_SHARDS, LEVEL_BONUS, MAX_LEVEL, PART_MULTIPLIER, SLOTS, STARTER } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES, STRONG, WEAK } from '../../data/races.js';
import { RARITY_ORDER, rollPack, secureRandom } from './packs.js';

export const SAVE_VERSION = 1;

export function newGame() {
  const loadout = structuredClone(STARTER.loadout);
  const cards = {};
  for (const slot of SLOTS) {
    for (const id of [loadout[slot].part, ...loadout[slot].abilities]) if (id) cards[id] = 1;
  }
  return {
    version: SAVE_VERSION,
    shards: STARTER.shards,
    packs: Object.fromEntries(Object.keys(PACK_TYPES).map((t) => [t, 0])), // won, not yet opened
    opened: 0,
    race: null, // chosen once, on the first visit
    foeRaces: {}, // opponent id: race
    cards, // id: level, 1 to 5
    loadout,
    legends: [], // every Legendary ever pulled: { id, pack, date }
    reveal: null, // a pack whose cards are saved but not all shown yet
  };
}

// ---------- races ----------
/** What an attacker's damage is multiplied by against a defender. */
export function matchup(attacker, defender) {
  if (RACES[attacker].beats === defender) return STRONG;
  return RACES[defender].beats === attacker ? WEAK : 1;
}

/** Gives an opponent a new race. Every race is equally likely. */
export function drawRace(state, foeId, random = secureRandom) {
  const races = Object.keys(RACES);
  state.foeRaces[foeId] = races[Math.floor(random() * races.length)];
}
/** Draws only the races still missing, so reopening the game rerolls nothing. */
export function fillRaces(state, random) {
  const missing = OPPONENTS.filter((o) => !state.foeRaces[o.id]);
  for (const o of missing) drawRace(state, o.id, random);
  return missing.length > 0;
}

// ---------- cards ----------
export const levelScale = (level) => 1 + LEVEL_BONUS * (level - 1);
const tidy = (n) => Math.round(n * 10) / 10;
export const statsAt = (card, level) => Object.fromEntries(Object.entries(card.stats).map(([k, v]) => [k, tidy(v * levelScale(level))]));
/** Adds up the stats of a set of body parts. */
export function totalStats(parts, levelOf) {
  const total = { health: 0, attack: 0, defense: 0, speed: 0 };
  for (const id of parts) for (const [k, v] of Object.entries(statsAt(CARD_BY_ID.get(id), levelOf(id)))) total[k] = tidy(total[k] + v);
  return total;
}
export const powerAt = (card, level) => tidy(card.power * levelScale(level));

/** Adds one copy. Every duplicate pays shards, and raises the level up to the limit. */
export function addCard(state, id) {
  const level = state.cards[id] ?? 0;
  const isNew = level === 0, raised = !isNew && level < MAX_LEVEL;
  const shards = isNew ? 0 : EXTRA_SHARDS[CARD_BY_ID.get(id).rarity];
  if (isNew || raised) state.cards[id] = level + 1;
  state.shards += shards;
  return { id, isNew, raised, level: state.cards[id], shards };
}

// ---------- packs ----------
/** How a pack would be paid for: 'free', 'owned', 'shards', or null if it cannot. */
export function payment(state, type) {
  const { price } = PACK_TYPES[type];
  if (price === 0) return 'free';
  if (state.packs[type] > 0) return 'owned';
  return state.shards >= price ? 'shards' : null;
}

/** Packs waiting to be opened. Free packs are endless, so they do not count. */
export const packCount = (state) => Object.keys(PACK_TYPES).reduce((sum, t) => sum + (PACK_TYPES[t].price === 0 ? 0 : state.packs[t]), 0);

/** Pays for and opens one pack. The cards are owned as soon as this returns. */
export function openPack(state, type = 'standard', { roll = rollPack, now = new Date() } = {}) {
  const paid = payment(state, type);
  if (state.reveal || !paid) return null;
  const ids = roll(type);
  if (paid === 'owned') state.packs[type] -= 1;
  if (paid === 'shards') state.shards -= PACK_TYPES[type].price;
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

/**
 * Equips a card. With a target, an ability already in use elsewhere moves there,
 * and the one it replaces takes its old place if it fits.
 */
export function equip(state, id, target) {
  const card = CARD_BY_ID.get(id);
  const from = findEquipped(state, id);
  if (!state.cards[id] || (from && !target)) return false;
  const { slot, index } = target ?? equipTarget(state, id);
  if (card.kind === 'part') {
    if (from || index !== -1 || slot !== card.slot) return false;
    state.loadout[slot].part = id;
    return true;
  }
  if (!(index >= 0 && index < ABILITIES_PER_PART) || !card.slots.includes(slot)) return false;
  if (from && from.slot === slot && from.index === index) return false;
  if (from) state.loadout[from.slot].abilities[from.index] = swapsBack(state, id, { slot, index });
  state.loadout[slot].abilities[index] = id;
  return true;
}

/** The ability that would take the old place of one being moved, or null. */
export function swapsBack(state, id, { slot, index }) {
  const from = findEquipped(state, id);
  const old = state.loadout[slot].abilities[index];
  return from && old && CARD_BY_ID.get(old).slots.includes(from.slot) ? old : null;
}

/** Empties an ability space. Body parts can only be swapped. */
export function unequip(state, slot, index) {
  if (!state.loadout[slot].abilities[index]) return false;
  state.loadout[slot].abilities[index] = null;
  return true;
}
