// Saving, loading, exporting and importing.
import { CARD_BY_ID, CARDS } from '../../data/cards.js';
import { ABILITIES_PER_PART, MAX_LEVEL, SLOTS, WINS_EACH } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { baseOf, cardOf, isCopy, keyFor } from './copies.js';
import { EFFECTS } from '../../data/effects.js';
import { fighters, SIDES } from './battle.js';
import { ITEMS } from '../../data/items.js';
import { nothingWorn } from './items.js';
import { levelUp, MAX_RIVAL, timesBeaten } from './levels.js';
import { newGame, SAVE_VERSION } from './game.js';
import { randomRace } from './packs.js';
import { ALL_SETS, isComplete } from './sets.js';

export const SAVE_KEY = 'bonewright.save';
export const TEST_KEY = 'bonewright.test'; // test mode never touches the real save

const whole = (n) => Number.isSafeInteger(n) && n >= 0;
const isCard = (key, kind) => isCopy(key) && (!kind || cardOf(key).kind === kind);
const need = (ok, what) => {
  if (!ok) throw new Error(what);
};

/** Version 1 had no attuned cards: each one owned then draws a race. */
function fromVersion1(old) {
  const data = structuredClone(old);
  const races = Object.fromEntries(CARDS.map((c) => [c.id, randomRace()]));
  const attune = (id) => (CARD_BY_ID.has(id) ? keyFor(id, races[id]) : id);
  data.version = 2;
  data.cards = Object.fromEntries(Object.entries(data.cards ?? {}).map(([id, level]) => [attune(id), level]));
  for (const x of Object.values(data.loadout ?? {})) {
    if (!x) continue;
    x.part = attune(x.part);
    if (Array.isArray(x.abilities)) x.abilities = x.abilities.map(attune);
  }
  for (const list of [data.legends, data.reveal?.cards]) {
    if (Array.isArray(list)) for (const c of list) if (c) c.id = attune(c.id);
  }
  return data;
}

/**
 * Version 2 only noted whether an opponent was beaten with a race, which now counts as one
 * win. It had no card sets: the ones already complete count as finished, but pay nothing,
 * because they were collected when packs were plentiful.
 */
function fromVersion2(old) {
  const data = structuredClone(old);
  data.version = 3;
  data.beaten = Object.fromEntries(Object.entries(data.beaten ?? {}).map(([race, ids]) => [race, Object.fromEntries((Array.isArray(ids) ? ids : []).map((id) => [id, 1]))]));
  data.sets = null;
  // A result still on the screen was paid by the old rules, so it cannot be shown any more.
  if (data.battle?.result) data.battle = null;
  return data;
}

/**
 * A fight in progress, or null if it no longer fits the cards, for example after
 * an update changed them. Dropping it costs nothing, so it is not an error.
 */
function checkBattle(b, state) {
  if (!b || !state.race || !Object.hasOwn(RACES, b.race) || !OPPONENTS.some((o) => o.id === b.foe)) return null;
  const result = b.result ?? null;
  if (![null, 'won', 'lost'].includes(result) || !SIDES.includes(b.turn) || !whole(b.round)) return null;
  // Fights begun before there were levels have neither number.
  const { level = state.level, rival = 0 } = b;
  if (!whole(level) || level < 1 || !whole(rival) || rival > MAX_RIVAL) return null;
  // Before version 0.11.0 nothing said how many wins came before this one.
  const { before = timesBeaten(state, b.foe) } = b;
  if (!whole(before) || before > WINS_EACH) return null;
  const battle = { foe: b.foe, race: b.race, level, rival, before, round: b.round, turn: b.turn, second: Boolean(b.second), hp: {}, wait: {}, effects: {}, result };
  const all = fighters({ ...state, battle });
  for (const side of SIDES) {
    const hp = b.hp?.[side], wait = b.wait?.[side], effects = b.effects?.[side];
    if (!whole(hp) || hp > all[side].maxHp || (hp === 0) !== (result === (side === 'you' ? 'lost' : 'won'))) return null;
    if (!Array.isArray(wait) || wait.length !== all[side].moves.length || !wait.every((n) => whole(n) && n < 10)) return null;
    if (!Array.isArray(effects) || !effects.every((e) => Object.hasOwn(EFFECTS, e?.type ?? '') && whole(e.amount) && whole(e.turns) && e.turns > 0)) return null;
    battle.hp[side] = hp;
    battle.wait[side] = [...wait];
    battle.effects[side] = effects.map(({ type, amount, turns }) => ({ type, amount, turns }));
  }
  return battle;
}

/** Returns a clean copy of a save, or throws if anything in it is not valid. */
export function checkSave(data) {
  need(data && typeof data === 'object' && !Array.isArray(data), 'This is not a Bone-er-Battles save.');
  if (data.version === 1) data = fromVersion1(data);
  if (data.version === 2) data = fromVersion2(data);
  need(data.version === SAVE_VERSION, 'This save is from a different version of the game.');
  need(whole(data.shards) && whole(data.opened), 'The shard or pack count is damaged.');
  const packs = {};
  for (const type of Object.keys(PACK_TYPES)) {
    packs[type] = data.packs?.[type] ?? 0;
    need(whole(packs[type]), 'The pack count is damaged.');
  }
  const cards = {};
  for (const [id, level] of Object.entries(data.cards ?? {})) {
    need(isCard(id) && whole(level) && level >= 1 && level <= MAX_LEVEL, `The card "${id}" is damaged.`);
    cards[id] = level;
  }
  const known = new Set(Array.isArray(data.found) ? data.found : []);
  for (const key of Object.keys(cards)) known.add(baseOf(key));
  // Older saves have no race, or one that no longer exists: it is asked for again.
  const race = typeof data.race === 'string' && Object.hasOwn(RACES, data.race) ? data.race : null;
  const used = new Set();
  const loadout = {};
  for (const slot of SLOTS) {
    const { part, abilities } = data.loadout?.[slot] ?? {};
    need(isCard(part, 'part') && cardOf(part).slot === slot && cards[part], `The ${slot} slot is damaged.`);
    need(Array.isArray(abilities) && abilities.length === ABILITIES_PER_PART, `The ${slot} slot is damaged.`);
    for (const id of abilities) {
      if (id === null) continue;
      need(isCard(id, 'ability') && cardOf(id).slots.includes(slot) && cards[id] && !used.has(baseOf(id)), `The ${slot} slot is damaged.`);
      used.add(baseOf(id));
    }
    loadout[slot] = { part, abilities: [...abilities] };
  }
  const companion = data.companion ?? null; // new in version 0.15.0
  need(companion === null || (isCard(companion, 'companion') && cards[companion]), 'The companion space is damaged.');
  const passive = data.passive ?? null;
  need(passive === null || (isCard(passive, 'passive') && cards[passive]), 'The Mythic space is damaged.');
  need(Array.isArray(data.legends), 'The Legendary record is damaged.');
  const legends = data.legends.map((l) => {
    need(isCard(l?.id) && whole(l.pack) && typeof l.date === 'string' && !Number.isNaN(Date.parse(l.date)), 'The Legendary record is damaged.');
    // Before version 0.5.3 the type was not recorded. It is only known for a pack
    // that is still being opened.
    const type = l.type ?? (data.reveal?.pack === l.pack ? data.reveal.type : undefined);
    return { id: l.id, pack: l.pack, date: l.date, ...(Object.hasOwn(PACK_TYPES, type) ? { type } : {}), ...(l.god === true ? { god: true } : {}) };
  });
  for (const l of legends) known.add(baseOf(l.id));
  const found = [...known].filter((id) => CARD_BY_ID.has(id));
  let reveal = null;
  if (data.reveal) {
    const r = data.reveal;
    const many = r.packs ?? 1; // before version 0.7.0 packs were only opened one by one
    need(whole(r.pack) && whole(many) && many >= 1 && Object.hasOwn(PACK_TYPES, r.type) && Array.isArray(r.cards) && r.cards.length === PACK_TYPES[r.type].size * many && whole(r.next) && r.next <= r.cards.length, 'The pack being opened is damaged.');
    reveal = { pack: r.pack, packs: many, type: r.type, next: r.next, found: whole(r.found) ? Math.min(r.found, found.length) : found.length, sets: Array.isArray(r.sets) ? r.sets.filter((id) => ALL_SETS.includes(id)) : [], level: whole(r.level) ? r.level : null, cards: r.cards.map((c) => {
      const pack = c?.pack ?? r.pack;
      need(isCard(c?.id) && whole(c.level) && whole(c.shards) && whole(pack) && pack >= r.pack && pack < r.pack + many, 'The pack being opened is damaged.');
      return { id: c.id, pack, isNew: Boolean(c.isNew), raised: Boolean(c.raised ?? (!c.isNew && !c.shards)), level: c.level, shards: c.shards };
    }) };
  }
  const wins = Object.fromEntries(OPPONENTS.filter((o) => whole(data.wins?.[o.id]) && data.wins[o.id]).map((o) => [o.id, data.wins[o.id]]));
  // Saves from before there were levels start on the first one.
  const { level = 1, rival = 0 } = data;
  need(whole(level) && level >= 1 && whole(rival) && rival <= MAX_RIVAL && (level === 1) === (rival === 0), 'The game level is damaged.');
  const beaten = {};
  for (const r of Object.keys(RACES)) {
    const wins = OPPONENTS.map(({ id }) => [id, data.beaten?.[r]?.[id] ?? 0]).filter(([, n]) => n);
    need(wins.every(([, n]) => whole(n)), 'The game level is damaged.');
    if (wins.length) beaten[r] = Object.fromEntries(wins.map(([id, n]) => [id, Math.min(n, WINS_EACH)]));
  }
  // Items are only for show, so one that is unknown is left out instead of failing.
  const items = ITEMS.map((i) => i.id).filter((id) => Array.isArray(data.items) && data.items.includes(id));
  const wearing = nothingWorn();
  for (const { id, kind } of ITEMS) if (items.includes(id) && data.wearing?.[kind] === id) wearing[kind] = id;
  const state = { version: SAVE_VERSION, shards: data.shards, packs, opened: data.opened, race, cards, found, loadout, companion, passive, legends, reveal, battle: null, wins, level, beaten, rival, sets: [], items, wearing };
  state.sets = ALL_SETS.filter((id) => (Array.isArray(data.sets) ? data.sets.includes(id) : isComplete(state, id)));
  state.battle = checkBattle(data.battle, state);
  // Nothing may be left to do on a level after an update that makes levels shorter.
  if (!state.battle) levelUp(state);
  return state;
}

/** Throws if the browser refuses to store it, so callers can undo. */
export const store = (storage, key, state) => storage.setItem(key, JSON.stringify(state));

/** Loads a save. A damaged one is set aside, never deleted. */
export function load(storage, key) {
  const text = storage.getItem(key);
  if (text === null) return { state: newGame(), problem: null };
  try {
    const data = JSON.parse(text);
    const state = checkSave(data);
    // Races drawn for an older save are kept at once, so they are only drawn once.
    if (data.version !== SAVE_VERSION) store(storage, key, state);
    return { state, problem: null };
  } catch (error) {
    storage.setItem(`${key}.damaged`, text);
    return { state: newGame(), problem: error.message };
  }
}

export const exportSave = (state) => JSON.stringify({ game: 'bonewright', saved: new Date().toISOString(), state });

export function importSave(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Bone-er-Battles save.');
  }
  need(file?.game === 'bonewright', 'This file is not a Bone-er-Battles save.');
  return checkSave(file.state);
}
