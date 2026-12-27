import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, openPack } from '../js/core/game.js';
import { checkSave, exportSave, importSave, load, SAVE_KEY, store, TEST_KEY } from '../js/core/save.js';
import { memoryStorage } from './helpers.js';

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
    spoil((s) => (s.cards['ashen-hood'] = 6)), spoil((s) => (s.cards['<img src=x>'] = 1)),
    spoil((s) => (s.loadout.head.part = 'worn-boots')), spoil((s) => (s.loadout.head.abilities = ['bone-club', null])),
    spoil((s) => (s.loadout.legs = null)), spoil((s) => s.reveal.cards.pop()), spoil((s) => (s.reveal.type = 'constructor')),
    spoil((s) => (s.legends = [{ id: 'hollow-king', pack: 1, date: 'x' }])),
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
  s.foeRaces = { baker: 'wizard', demon: 'archer' };
  assert.deepEqual(checkSave(structuredClone(s)), s);
  const old = structuredClone(newGame());
  delete old.race;
  delete old.foeRaces;
  assert.deepEqual(checkSave(old), newGame());
  const { race, foeRaces } = checkSave({ ...s, race: 'fae', foeRaces: { baker: 'human', demon: 'orc' } });
  assert.deepEqual([race, foeRaces], [null, { demon: 'orc' }]);
});
