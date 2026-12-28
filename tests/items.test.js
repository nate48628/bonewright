import test from 'node:test';
import assert from 'node:assert/strict';
import { CELEBRATIONS } from '../data/celebrations.js';
import { ITEM_KINDS, ITEMS } from '../data/items.js';
import { fighters, startBattle } from '../js/core/battle.js';
import { newGame, setRace } from '../js/core/game.js';
import { buyItem, useItem } from '../js/core/items.js';
import { checkSave } from '../js/core/save.js';
import { yourStrength } from '../js/core/strength.js';

const rich = () => Object.assign(newGame(), { shards: 100_000 });

test('an item is paid for once, used at once, and can be taken off', () => {
  for (const { id, kind, price } of ITEMS) {
    const s = newGame();
    s.shards = price - 1;
    assert.equal(buyItem(s, id), false);
    assert.equal(useItem(s, id), false, 'not owned');
    s.shards = price + 7;
    assert.equal(buyItem(s, id), true);
    assert.deepEqual([s.shards, s.items, s.wearing[kind]], [7, [id], id]);
    assert.equal(buyItem(s, id), false);
    assert.equal(useItem(s, id), true);
    assert.equal(s.wearing[kind], null);
    assert.equal(useItem(s, id), true);
    assert.equal(s.wearing[kind], id);
  }
  assert.equal(buyItem(rich(), 'constructor'), false);
});

test('one item of each kind is in use at a time, and all are kept in the save', () => {
  const s = rich();
  for (const { id } of ITEMS) assert.equal(buyItem(s, id), true);
  for (const kind of Object.keys(ITEM_KINDS)) assert.equal(s.wearing[kind], ITEMS.filter((i) => i.kind === kind).at(-1).id);
  assert.deepEqual(checkSave(structuredClone(s)), s);
});

test('an older save has no items, and an unknown item is left out', () => {
  const s = newGame(), old = structuredClone(s);
  delete old.items;
  delete old.wearing;
  assert.deepEqual(checkSave(old), s);
  const odd = { ...structuredClone(s), items: ['x', ITEMS[0].id, ITEMS[0].id], wearing: { celebration: ITEMS[1].id, hat: 'x' } };
  assert.deepEqual([checkSave(odd).items, checkSave(odd).wearing], [[ITEMS[0].id], { celebration: null }]);
  assert.deepEqual(checkSave({ ...structuredClone(s), items: 5, wearing: 'x' }), s);
});

test('every celebration has its movement, in order from start to end', () => {
  assert.deepEqual(Object.keys(CELEBRATIONS).sort(), ITEMS.filter((i) => i.kind === 'celebration').map((i) => i.id).sort());
  for (const [id, { ms, pose, ...limbs }] of Object.entries(CELEBRATIONS)) {
    assert.ok(ms > 0 && pose >= 0 && pose < 1);
    for (const [limb, frames] of Object.entries(limbs)) {
      const offsets = frames.map((f) => f.offset);
      assert.equal(offsets[0], 0);
      assert.ok(offsets.every((o, i) => o <= 1 && (!i || o > offsets[i - 1])), `${id} ${limb}: ${offsets}`);
    }
  }
});

test('items never change a battle', () => {
  const plain = rich(), dressed = rich();
  for (const s of [plain, dressed]) setRace(s, 'orc');
  for (const { id } of ITEMS) buyItem(dressed, id);
  assert.equal(yourStrength(dressed), yourStrength(plain));
  for (const s of [plain, dressed]) startBattle(s, 'demon', 'knight');
  assert.deepEqual(fighters(dressed), fighters(plain));
  assert.deepEqual(dressed.battle, plain.battle);
});
