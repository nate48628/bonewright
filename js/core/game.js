// Game rules. Functions change the state they are given and return what
// happened. They never touch the screen or storage.
import { ABILITIES_PER_PART, ATTUNED, BASE_HEALTH, EXTRA_SHARDS, LEVEL_BONUS, MAX_LEVEL, PART_MULTIPLIER, SELL_SHARDS, SLOTS, STARTER } from '../../data/balance.js';
import { MOST_BOUGHT, PACK_TYPES } from '../../data/odds.js';
import { RACES, STRONG, WEAK } from '../../data/races.js';
import { baseOf, cardOf, keyFor, raceOf } from './copies.js';
import { nothingWorn } from './items.js';
import { isGodPack, RARITY_ORDER, rollPack } from './packs.js';

export const SAVE_VERSION = 3;

export function newGame(race = 'knight') {
  const loadout = {};
  const cards = {};
  for (const slot of SLOTS) {
    const { part, abilities } = STARTER.loadout[slot];
    loadout[slot] = { part: keyFor(part, race), abilities: abilities.map((id) => id && keyFor(id, race)) };
    for (const key of [loadout[slot].part, ...loadout[slot].abilities]) if (key) cards[key] = 1;
  }
  return {
    version: SAVE_VERSION,
    shards: STARTER.shards,
    packs: Object.fromEntries(Object.keys(PACK_TYPES).map((t) => [t, 0])), // won, not yet opened
    opened: 0,
    race: null, // chosen on the first visit, and changed at any time
    cards, // copy (see copies.js): level, 1 to 5
    found: Object.keys(cards).map(baseOf), // ids of every card ever owned, even if sold
    loadout,
    companion: null, // the creature that fights along
    passive: null, // the permanent passive in use, a Mythic card
    legends: [], // every Legendary and Mythic ever pulled: { id (a copy), pack, date, type (of the pack), god (only if it was a god pack) }
    reveal: null, // packs opened together, whose cards are saved but not all shown yet
    battle: null, // a fight in progress, see battle.js
    wins: {}, // opponent id: times beaten
    level: 1, // see levels.js
    beaten: {}, // race: { opponent id: wins over it with this race on this level }
    rival: 0, // the strength opponents are matched to. 0 on level 1
    sets: [], // ids of the card sets finished and paid for, see sets.js
    items: [], // ids of the cosmetic items owned, see data/items.js
    wearing: nothingWorn(), // the one in use of each kind, or null
  };
}

// ---------- races ----------
/** What an attacker's damage is multiplied by against a defender. */
export function matchup(attacker, defender) {
  if (RACES[attacker].beats === defender) return STRONG;
  return RACES[defender].beats === attacker ? WEAK : 1;
}

/** Changes the player's race. The starting cards take on the first one chosen. */
export function setRace(state, race) {
  if (!Object.hasOwn(RACES, race) || state.race === race) return false;
  if (!state.race && !state.opened) {
    const { cards, loadout } = newGame(race);
    Object.assign(state, { cards, loadout });
  }
  state.race = race;
  return true;
}

// ---------- cards ----------
export const levelScale = (level) => 1 + LEVEL_BONUS * (level - 1);
const tidy = (n) => Math.round(n * 10) / 10;
const scale = (level, matched) => levelScale(level) * (matched ? ATTUNED : 1);
export const statsAt = (card, level, matched = false) => Object.fromEntries(Object.entries(card.stats).map(([k, v]) => [k, tidy(v * scale(level, matched))]));
export const powerAt = (card, level, matched = false) => tidy(card.power * scale(level, matched));
/** A permanent passive as [type, amount], see PASSIVES in data/effects.js. */
export const passiveAt = ({ passive: [type, amount] }, level, matched = false) => [type, tidy(amount * scale(level, matched))];

/** Whether a copy is attuned to the player's race, and so gets the bonus. */
export const isMatched = (state, key) => raceOf(key) === state.race;
/** The stats a body part or a companion gives this player. */
export const partStats = (state, key) => statsAt(cardOf(key), state.cards[key] ?? 1, isMatched(state, key));

/** Adds up the stats of several cards, on top of the health everyone has. */
export function totalStats(all) {
  const total = { health: BASE_HEALTH, attack: 0, defense: 0, speed: 0 };
  for (const stats of all) for (const [k, v] of Object.entries(stats)) total[k] = tidy(total[k] + v);
  return total;
}

/** Adds one copy. Every duplicate pays shards, and raises the level up to the limit. */
export function addCard(state, id) {
  const level = state.cards[id] ?? 0;
  const isNew = level === 0, raised = !isNew && level < MAX_LEVEL;
  const shards = isNew ? 0 : EXTRA_SHARDS[cardOf(id).rarity];
  if (isNew || raised) state.cards[id] = level + 1;
  if (!state.found.includes(baseOf(id))) state.found.push(baseOf(id));
  state.shards += shards;
  return { id, isNew, raised, level: state.cards[id], shards };
}

// ---------- selling ----------
export const sellPrice = (key) => SELL_SHARDS[cardOf(key).rarity];
export const canSell = (state, key) => Boolean(state.cards[key]) && findEquipped(state, key)?.key !== key;

/** Sells whole cards. Returns the shards paid, or false if any cannot be sold. */
export function sell(state, keys) {
  const all = [...new Set(keys)];
  if (!all.length || state.reveal || !all.every((key) => canSell(state, key))) return false;
  const paid = all.reduce((sum, key) => sum + sellPrice(key), 0);
  for (const key of all) delete state.cards[key];
  state.shards += paid;
  return paid;
}

// ---------- packs ----------
/** What this many packs cost in shards. Those already owned are used first. */
export const costOf = (state, type, count = 1) => Math.max(0, count - state.packs[type]) * PACK_TYPES[type].price;

/** How they would be paid for: 'owned', 'shards', or null if they cannot. */
export function payment(state, type, count = 1) {
  const cost = costOf(state, type, count);
  if (!cost) return 'owned';
  return state.shards >= cost ? 'shards' : null;
}

/** Packs that shards alone would buy, up to the most sold at once. */
export const canBuy = (state, type) => Math.min(MOST_BOUGHT, Math.floor(state.shards / PACK_TYPES[type].price));

/** Packs waiting to be opened. */
export const packCount = (state) => Object.keys(PACK_TYPES).reduce((sum, t) => sum + state.packs[t], 0);

export const RECORDED = ['legendary', 'mythic']; // every pull is remembered, and can be shared

/**
 * Pays for and opens one pack, or several of a type together. Each is
 * rolled by itself, exactly as if they were opened one after the other. The cards are
 * owned as soon as this returns.
 */
export function openPack(state, type = 'standard', { roll = rollPack, now = new Date(), count = 1 } = {}) {
  if (state.reveal || !Number.isSafeInteger(count) || count < 1 || !payment(state, type, count)) return null;
  state.shards -= costOf(state, type, count);
  state.packs[type] = Math.max(0, state.packs[type] - count);
  const first = state.opened + 1, found = state.found.length, results = [];
  for (let i = 0; i < count; i++) {
    const pack = ++state.opened, ids = roll(type), god = isGodPack(ids) && { god: true };
    for (const id of ids) {
      results.push({ ...addCard(state, id), pack });
      if (RECORDED.includes(cardOf(id).rarity)) state.legends.push({ id, pack, date: now.toISOString(), type, ...god });
    }
  }
  // Shown lowest rarity first, over all the packs together. The sort is stable, so
  // copies of a card stay in the order they were added and their levels still count
  // upwards.
  const rank = (r) => RARITY_ORDER.indexOf(cardOf(r.id).rarity);
  results.sort((a, b) => rank(a) - rank(b));
  // found is how many different cards were known before. sets and level: see openPacks.
  state.reveal = { pack: first, packs: count, type, cards: results, next: 0, found, sets: [], level: null };
  return state.reveal;
}

// ---------- equipping ----------
/** Kinds of card with one space of their own, which the state keeps under the same name. */
export const OWN_SPACE = ['companion', 'passive'];

/**
 * Where a card is in use, and which copy. Two copies of one card can never be
 * equipped together, so this finds a copy for another race too.
 */
export function findEquipped(state, id) {
  const same = (key) => key !== null && baseOf(key) === baseOf(id);
  for (const slot of OWN_SPACE) if (same(state[slot])) return { slot, index: 0, key: state[slot] };
  for (const slot of SLOTS) {
    const { part, abilities } = state.loadout[slot];
    if (same(part)) return { slot, index: -1, key: part };
    const index = abilities.findIndex(same);
    if (index >= 0) return { slot, index, key: abilities[index] };
  }
  return null;
}

/** What the body part on a limb multiplies its abilities by. */
const partMultiplier = (state, slot) => PART_MULTIPLIER[cardOf(state.loadout[slot].part).rarity];
/** Power of an ability once the body part it sits on is counted. */
export const abilityPowerIn = (state, id, slot) => tidy(cardOf(id).power * scale(state.cards[id] ?? 1, isMatched(state, id)) * partMultiplier(state, slot));

/**
 * About how much an ability's effect adds to its hit, as a share of the hit. Measured by
 * swapping every card for plain attacks in thousands of fights.
 */
export function effectWorth({ power, effect }) {
  const [type, amount, turns] = effect ?? [];
  // Some of it never lands, since the fight ends first.
  if (['poison', 'burn', 'bleed'].includes(type)) return (amount / 100) * (1 - turns * 0.1);
  if (type === 'heal') return (amount / 100) * 0.95;
  // These change every hit alike, so next to a strong hit of their own they add a smaller share.
  if (['weaken', 'sunder', 'guard'].includes(type)) return (turns * amount) / (30 * Math.sqrt(power));
  return type === 'slow' ? 0.15 : 0;
}

/** About how much damage an ability is worth each time, with its effect and cooldown counted. */
export function abilityWorth(state, id) {
  const card = cardOf(id);
  return (powerAt(card, state.cards[id] ?? 1, isMatched(state, id)) * (1 + effectWorth(card))) / (1 + card.cooldown * 0.1);
}

/**
 * Where "Equip now" would put a card: in place of another copy of it, else in a
 * free space, else over the weakest.
 */
export function equipTarget(state, id) {
  const card = cardOf(id);
  if (card.kind === 'part') return { slot: card.slot, index: -1, replaces: state.loadout[card.slot].part };
  if (OWN_SPACE.includes(card.kind)) return { slot: card.kind, index: 0, replaces: state[card.kind] };
  const other = findEquipped(state, id);
  if (other) return { slot: other.slot, index: other.index, replaces: other.key };
  const places = card.slots.flatMap((slot) => state.loadout[slot].abilities.map((replaces, index) => ({ slot, index, replaces })));
  const bonus = (p) => partMultiplier(state, p.slot);
  const worth = (p) => (p.replaces ? abilityWorth(state, p.replaces) * bonus(p) : -1);
  return places.sort((a, b) => worth(a) - worth(b) || bonus(b) - bonus(a))[0];
}

/**
 * Equips a card. With a target, an ability already in use elsewhere moves there,
 * and the one it replaces takes its old place if it fits.
 */
export function equip(state, id, target) {
  const card = cardOf(id);
  const from = findEquipped(state, id);
  if (!state.cards[id] || (from?.key === id && !target)) return false;
  const { slot, index } = target ?? equipTarget(state, id);
  if (OWN_SPACE.includes(card.kind) || OWN_SPACE.includes(slot)) {
    if (card.kind !== slot || from?.key === id) return false;
    state[slot] = id;
    return true;
  }
  if (card.kind === 'part') {
    if (from?.key === id || index !== -1 || slot !== card.slot) return false;
    state.loadout[slot].part = id;
    return true;
  }
  if (!(index >= 0 && index < ABILITIES_PER_PART) || !card.slots.includes(slot)) return false;
  if (from?.key === id && from.slot === slot && from.index === index) return false;
  if (from) state.loadout[from.slot].abilities[from.index] = swapsBack(state, id, { slot, index });
  state.loadout[slot].abilities[index] = id;
  return true;
}

/** The ability that would take the old place of one being moved, or null. */
export function swapsBack(state, id, { slot, index }) {
  const from = findEquipped(state, id);
  const old = state.loadout[slot].abilities[index];
  return from && old && cardOf(old).slots.includes(from.slot) ? old : null;
}

/** Empties the space of an ability, the companion or the passive. Body parts can only be swapped. */
export function unequip(state, slot, index) {
  if (OWN_SPACE.includes(slot)) {
    if (!state[slot]) return false;
    state[slot] = null;
    return true;
  }
  if (!state.loadout[slot].abilities[index]) return false;
  state.loadout[slot].abilities[index] = null;
  return true;
}
