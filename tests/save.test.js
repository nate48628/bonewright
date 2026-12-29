import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, openPack, SAVE_VERSION } from '../js/core/game.js';
import { checkSave, exportSave, importSave, load, SAVE_KEY, store, TEST_KEY } from '../js/core/save.js';
import { baseOf, keyFor, raceOf } from '../js/core/copies.js';
import { CARDS } from '../data/cards.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { WINS_EACH } from '../data/balance.js';
import { startBattle } from '../js/core/battle.js';
import { finishSets, openPacks, SET_IDS } from '../js/core/sets.js';
import { memoryStorage } from './helpers.js';

const k = (id, race = 'knight') => keyFor(id, race);
const played = () => {
  const s = newGame();
  s.packs.gilded = 3;
  openPacks(s);
  s.reveal.next = 4;
  s.shards = 77;
  return s;
};

test('closing in the middle of a reveal keeps the same cards and place', () => {
  const storage = memoryStorage();
  const s = played();
  store(storage, SAVE_KEY, s);
  const { state, problem } = load(storage, SAVE_KEY);
  assert.equal(problem, null);
  assert.deepEqual(state, s);
  assert.equal(state.reveal.next, 4);
});

test('several packs opened together are kept too, and a pack from an older save still opens', () => {
  const s = newGame();
  s.packs.gilded = 12;
  openPack(s, 'gilded', { count: 12 });
  s.reveal.next = 31;
  assert.deepEqual(checkSave(structuredClone(s)), s);
  for (const spoil of [(r) => r.cards.pop(), (r) => (r.packs = 11), (r) => (r.packs = 0), (r) => (r.cards[3].pack = 13), (r) => (r.next = 61)]) {
    const bad = structuredClone(s);
    spoil(bad.reveal);
    assert.throws(() => checkSave(bad));
  }
  const old = played(), kept = structuredClone(old);
  delete old.reveal.packs;
  for (const c of old.reveal.cards) delete c.pack;
  assert.deepEqual(checkSave(old), kept);
  // Before version 0.11.0 it was not kept what the pack did for the collection.
  for (const key of ['found', 'sets', 'level']) delete old.reveal[key];
  assert.deepEqual(checkSave(old).reveal, { ...kept.reveal, found: kept.found.length });
});

test('the first visit starts a new game', () => assert.deepEqual(load(memoryStorage(), SAVE_KEY).state, newGame()));

test('a damaged save is set aside, not deleted', () => {
  for (const bad of ['{oops', '{"version":1}', JSON.stringify({ ...played(), shards: -5 })]) {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, bad);
    const { state, problem } = load(storage, SAVE_KEY);
    assert.ok(problem);
    assert.deepEqual(state, newGame());
    assert.equal(storage.getItem(`${SAVE_KEY}.damaged`), bad);
  }
});

test('export and import give back the same game', () => {
  const s = played();
  assert.deepEqual(importSave(exportSave(s)), s);
});

test('imports with bad values are refused', () => {
  const spoil = (change) => {
    const s = played();
    change(s);
    return JSON.stringify({ game: 'bonewright', state: s });
  };
  const bad = [
    'hello', '[]', '{}', 'null', JSON.stringify({ game: 'other', state: played() }),
    spoil((s) => (s.version = 99)), spoil((s) => (s.shards = 1.5)), spoil((s) => (s.shards = '9')),
    spoil((s) => (s.cards[k('ashen-hood')] = 6)), spoil((s) => (s.cards['<img src=x>'] = 1)), spoil((s) => (s.cards['ashen' + '-hood'] = 1)), spoil((s) => (s.cards[k('ashen-hood', 'elf')] = 1)),
    spoil((s) => {
      s.cards[k('bone-club', 'orc')] = 1;
      s.loadout.arms.abilities[1] = k('bone-club', 'orc');
    }),
    spoil((s) => (s.loadout.head.part = k('worn-boots'))), spoil((s) => (s.loadout.head.abilities = [k('bone-club'), null])),
    spoil((s) => (s.loadout.legs = null)), spoil((s) => s.reveal.cards.pop()), spoil((s) => (s.reveal.type = 'constructor')),
    spoil((s) => (s.legends = [{ id: k('hollow-king'), pack: 1, date: 'x' }])),
  ];
  for (const text of bad) assert.throws(() => importSave(text), undefined, text.slice(0, 60));
});

test('a full storage error reaches the caller, and test mode is separate', () => {
  assert.throws(() => store(memoryStorage(10), SAVE_KEY, newGame()));
  assert.notEqual(SAVE_KEY, TEST_KEY);
});

test('unknown extra fields are dropped', () => assert.equal('hack' in checkSave({ ...newGame(), hack: 1 }), false));

test('a half-shown Gilded pack and an older save without that pack both load', () => {
  const s = newGame();
  s.shards = 200;
  openPack(s, 'gilded');
  assert.deepEqual(checkSave(structuredClone(s)), s);
  const old = structuredClone(newGame());
  delete old.packs.gilded;
  old.packs.standard = 1;
  assert.equal(checkSave(old).packs.gilded, 0);
});

test('races are saved, and older or unknown ones are dropped', () => {
  const s = newGame();
  s.race = 'orc';
  assert.deepEqual(checkSave(structuredClone(s)), s);
  const old = structuredClone(newGame());
  delete old.race;
  assert.deepEqual(checkSave(old), newGame());
  assert.equal(checkSave({ ...s, race: 'fae' }).race, null);
  // Before version 0.5.5 the next race of each opponent was saved. It is dropped.
  assert.deepEqual(checkSave({ ...structuredClone(s), foeRaces: { baker: 'human', demon: 'orc' } }), s);
});

test('a game from before attuned cards keeps every card, level and place, and draws races once', () => {
  const now = played();
  now.race = 'orc';
  now.cards[k('hollow-king')] = 4;
  now.loadout.head.part = k('hollow-king');
  now.legends.push({ id: k('hollow-king'), pack: 1, date: '2026-12-27T10:00:00.000Z', type: 'standard' });
  // Version 1 had one of each card, with plain ids.
  const plain = (x) => JSON.parse(JSON.stringify(x).replace(/@[a-z]+/g, ''));
  const old = plain(now);
  old.version = 1;
  for (const key of ['found', 'sets']) delete old[key];
  for (const key of ['found', 'sets', 'level']) delete old.reveal[key];
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(old));
  const { state, problem } = load(storage, SAVE_KEY);
  assert.equal(problem, null);
  const { found, version, sets, ...rest } = plain(state);
  const { version: _, ...before } = old;
  assert.deepEqual(rest, { ...before, reveal: { ...before.reveal, found: found.length, sets: [], level: null } });
  assert.deepEqual([version, sets], [SAVE_VERSION, []]);
  assert.deepEqual([...found].sort(), Object.keys(old.cards).sort());
  assert.ok(new Set(Object.keys(state.cards).map(raceOf)).size > 1);
  assert.deepEqual(load(storage, SAVE_KEY).state, state, 'not drawn again');
  assert.deepEqual(Object.keys(state.cards).map(baseOf), Object.keys(old.cards));
});

/** The same game as version 2 kept it: opponents beaten as a list, and no card sets. */
const asVersion2 = (s) => {
  const old = structuredClone(s);
  old.version = 2;
  old.beaten = Object.fromEntries(Object.entries(s.beaten).map(([race, foes]) => [race, Object.keys(foes)]));
  delete old.sets;
  if (old.reveal) for (const key of ['found', 'sets', 'level']) delete old.reveal[key];
  if (old.battle) delete old.battle.before;
  return old;
};

test('a game from before the longer levels keeps everything, and each win counts as one', () => {
  const s = played(), storage = memoryStorage();
  s.race = 'orc';
  s.beaten = { orc: { baker: 1, demon: 1 }, knight: { baker: 1 } };
  Object.assign(s, { level: 4, rival: 500, shards: 98_765, packs: { standard: 2, gilded: 61 } });
  storage.setItem(SAVE_KEY, JSON.stringify(asVersion2(s)));
  const { state, problem } = load(storage, SAVE_KEY);
  assert.equal(problem, null);
  assert.deepEqual(state, { ...s, reveal: { ...s.reveal, found: s.found.length } });
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).version, SAVE_VERSION, 'kept in the new form');
  // Everything but one win was the most that version 2 ever held.
  const all = Object.fromEntries(Object.keys(RACES).map((r) => [r, Object.fromEntries(OPPONENTS.map((o) => [o.id, 1]))]));
  delete all.knight.baker;
  assert.deepEqual(checkSave(asVersion2({ ...s, beaten: all })).beaten, all);
});

test('a fight in progress from before the longer levels goes on', () => {
  const s = newGame('orc');
  s.race = 'orc';
  s.beaten = { orc: { baker: 1 } };
  startBattle(s, 'baker', 'knight');
  assert.equal(s.battle.before, 1);
  assert.deepEqual(checkSave(asVersion2(s)), s);
  // One that was already won was paid by the old rules, so its result is not shown again.
  const won = structuredClone(s);
  won.battle.hp.foe = 0;
  won.battle.result = 'won';
  assert.equal(checkSave(asVersion2(won)).battle, null);
  assert.deepEqual(checkSave(won), won, 'one from today is');
  for (const before of [-1, 1.5, '1', WINS_EACH + 1]) assert.equal(checkSave({ ...structuredClone(s), battle: { ...s.battle, before } }).battle, null);
});

test('sets that were complete before there were sets count as finished, without a prize', () => {
  const s = newGame('knight');
  s.race = 'knight';
  for (const c of CARDS.filter((x) => ['common', 'mythic'].includes(x.rarity))) for (const r of ['knight', 'orc']) s.cards[k(c.id, r)] = 1;
  delete s.cards[k('hollow-king', 'orc')];
  const now = checkSave(asVersion2(s));
  assert.deepEqual([now.sets, now.packs.gilded], [['common@knight', 'common@orc', 'mythic@knight', 'mythic@orc'], 0]);
  assert.deepEqual([finishSets(now), now.packs.gilded], [[], 0], 'and are not paid later');
  // A save of today that misses one is still owed it.
  assert.deepEqual(checkSave({ ...now, sets: ['common@knight', 'nonsense', 'common@knight'] }).sets, ['common@knight']);
  assert.deepEqual(checkSave({ ...now, sets: 'x' }).sets.length, 4);
  assert.ok(now.sets.every((id) => SET_IDS.includes(id)));
});

test('what a half-shown pack did for the collection is kept, and nonsense in it is dropped', () => {
  const s = newGame('knight');
  s.race = 'knight';
  const commons = CARDS.filter((c) => c.rarity === 'common').map((c) => k(c.id));
  for (const key of commons.slice(1)) s.cards[key] = 1;
  s.found = commons.slice(1).map(baseOf);
  openPacks(s, 'standard', { roll: () => Array(10).fill(commons[0]) });
  assert.deepEqual([s.reveal.found, s.reveal.sets, s.reveal.level], [31, ['common@knight'], null]);
  assert.deepEqual(checkSave(structuredClone(s)), s);
  const { reveal } = checkSave({ ...structuredClone(s), reveal: { ...structuredClone(s.reveal), found: 900, sets: ['common@knight', 7, 'x@y'], level: 'nine' } });
  assert.deepEqual([reveal.found, reveal.sets, reveal.level], [s.found.length, ['common@knight'], null]);
});
