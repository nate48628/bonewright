import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, openPack } from '../js/core/game.js';
import { checkSave, exportSave, importSave, load, SAVE_KEY, store, TEST_KEY } from '../js/core/save.js';
import { baseOf, keyFor, raceOf } from '../js/core/copies.js';
import { memoryStorage } from './helpers.js';

const k = (id, race = 'knight') => keyFor(id, race);
const played = () => {
  const s = newGame();
  s.packs.gilded = 3;
  openPack(s);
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
  delete old.found;
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(old));
  const { state, problem } = load(storage, SAVE_KEY);
  assert.equal(problem, null);
  const { found, version, ...rest } = plain(state);
  const { version: _, ...before } = old;
  assert.deepEqual(rest, before);
  assert.equal(version, 2);
  assert.deepEqual([...found].sort(), Object.keys(old.cards).sort());
  assert.ok(new Set(Object.keys(state.cards).map(raceOf)).size > 1);
  assert.deepEqual(load(storage, SAVE_KEY).state, state, 'not drawn again');
  assert.deepEqual(Object.keys(state.cards).map(baseOf), Object.keys(old.cards));
});
