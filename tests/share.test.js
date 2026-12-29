import test from 'node:test';
import assert from 'node:assert/strict';
import { PACK_TYPES } from '../data/odds.js';
import { newGame, openPack } from '../js/core/game.js';
import { oneIn, rollPack } from '../js/core/packs.js';
import { checkSave } from '../js/core/save.js';

test('a Legendary or Mythic remembers its pack, and the odds shown are those of that pack', () => {
  assert.equal(oneIn('standard', 'legendary'), '1 in 1,000');
  assert.equal(oneIn('gilded', 'legendary'), '1 in 100');
  assert.equal(oneIn('standard', 'mythic'), '1 in 10,000');
  assert.equal(oneIn('gilded', 'mythic'), '1 in 1,000');
  for (const type of Object.keys(PACK_TYPES)) {
    const s = newGame();
    s.packs[type] = 1;
    openPack(s, type, { roll: (t) => rollPack(t, () => 0) }); // 0 always rolls the rarest
    assert.ok(s.legends.length && s.legends.every((l) => l.type === type));
    assert.deepEqual(checkSave(structuredClone(s)).legends, s.legends);
    // An older save: known while the pack is open, left out afterwards.
    for (const l of s.legends) delete l.type;
    assert.ok(checkSave(structuredClone(s)).legends.every((l) => l.type === type));
    s.reveal = null;
    assert.ok(checkSave(structuredClone(s)).legends.every((l) => !('type' in l)));
  }
});
