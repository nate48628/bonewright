// Saving, loading, exporting and importing.
import { CARD_BY_ID } from '../../data/cards.js';
import { ABILITIES_PER_PART, MAX_LEVEL, SLOTS } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { newGame, SAVE_VERSION } from './game.js';

export const SAVE_KEY = 'bonewright.save';
export const TEST_KEY = 'bonewright.test'; // test mode never touches the real save

const whole = (n) => Number.isSafeInteger(n) && n >= 0;
const isCard = (id, kind) => typeof id === 'string' && CARD_BY_ID.has(id) && (!kind || CARD_BY_ID.get(id).kind === kind);
const need = (ok, what) => {
  if (!ok) throw new Error(what);
};

/** Returns a clean copy of a save, or throws if anything in it is not valid. */
export function checkSave(data) {
  need(data && typeof data === 'object' && !Array.isArray(data), 'This is not a Bonewright save.');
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
  // Older saves have no races, or ones that no longer exist: those are asked for
  // or drawn again.
  const isRace = (r) => typeof r === 'string' && Object.hasOwn(RACES, r);
  const race = isRace(data.race) ? data.race : null;
  const foeRaces = Object.fromEntries(OPPONENTS.filter((o) => isRace(data.foeRaces?.[o.id])).map((o) => [o.id, data.foeRaces[o.id]]));
  const used = new Set();
  const loadout = {};
  for (const slot of SLOTS) {
    const { part, abilities } = data.loadout?.[slot] ?? {};
    need(isCard(part, 'part') && CARD_BY_ID.get(part).slot === slot && cards[part], `The ${slot} slot is damaged.`);
    need(Array.isArray(abilities) && abilities.length === ABILITIES_PER_PART, `The ${slot} slot is damaged.`);
    for (const id of abilities) {
      if (id === null) continue;
      need(isCard(id, 'ability') && CARD_BY_ID.get(id).slots.includes(slot) && cards[id] && !used.has(id), `The ${slot} slot is damaged.`);
      used.add(id);
    }
    loadout[slot] = { part, abilities: [...abilities] };
  }
  need(Array.isArray(data.legends), 'The Legendary record is damaged.');
  const legends = data.legends.map((l) => {
    need(isCard(l?.id) && whole(l.pack) && typeof l.date === 'string' && !Number.isNaN(Date.parse(l.date)), 'The Legendary record is damaged.');
    return { id: l.id, pack: l.pack, date: l.date };
  });
  let reveal = null;
  if (data.reveal) {
    const r = data.reveal;
    need(whole(r.pack) && Object.hasOwn(PACK_TYPES, r.type) && Array.isArray(r.cards) && r.cards.length === PACK_TYPES[r.type].size && whole(r.next) && r.next <= r.cards.length, 'The pack being opened is damaged.');
    reveal = { pack: r.pack, type: r.type, next: r.next, cards: r.cards.map((c) => {
      need(isCard(c?.id) && whole(c.level) && whole(c.shards), 'The pack being opened is damaged.');
      return { id: c.id, isNew: Boolean(c.isNew), raised: Boolean(c.raised ?? (!c.isNew && !c.shards)), level: c.level, shards: c.shards };
    }) };
  }
  return { version: SAVE_VERSION, shards: data.shards, packs, opened: data.opened, race, foeRaces, cards, loadout, legends, reveal };
}

/** Throws if the browser refuses to store it, so callers can undo. */
export const store = (storage, key, state) => storage.setItem(key, JSON.stringify(state));

/** Loads a save. A damaged one is set aside, never deleted. */
export function load(storage, key) {
  const text = storage.getItem(key);
  if (text === null) return { state: newGame(), problem: null };
  try {
    return { state: checkSave(JSON.parse(text)), problem: null };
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
    throw new Error('This file is not a Bonewright save.');
  }
  need(file?.game === 'bonewright', 'This file is not a Bonewright save.');
  return checkSave(file.state);
}
