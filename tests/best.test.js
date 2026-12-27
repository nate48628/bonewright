import test from 'node:test';
import assert from 'node:assert/strict';
import { PART_MULTIPLIER, SLOTS } from '../data/balance.js';
import { RACES } from '../data/races.js';
import { abilityWorth, bestLoadout, equipBest, sameLoadout } from '../js/core/best.js';
import { baseOf, cardOf, raceOf } from '../js/core/copies.js';
import { newGame, openPack, setRace } from '../js/core/game.js';
import { rollPack } from '../js/core/packs.js';
import { checkSave } from '../js/core/save.js';
import { seeded } from './helpers.js';

const k = (id, race = 'orc') => `${id}@${race}`;
const orc = (...ids) => {
  const s = newGame();
  setRace(s, 'orc');
  for (const id of ids) s.cards[id.includes('@') ? id : k(id)] = 1;
  return s;
};
const all = (loadout) => SLOTS.flatMap((slot) => [loadout[slot].part, ...loadout[slot].abilities]).filter(Boolean);

test('equip best picks the highest rarity and level of the active race', () => {
  const s = orc('owl-mask', 'stag-skull', 'moonlit-maw', 'reapers-crescent');
  assert.equal(equipBest(s), true);
  assert.equal(s.loadout.head.part, k('stag-skull'));
  assert.ok(all(s.loadout).includes(k('moonlit-maw')) && all(s.loadout).includes(k('reapers-crescent')));
  assert.equal(equipBest(s), false, 'nothing left to improve');
  s.cards[k('dented-pot-helm')] = 5;
  assert.equal(equipBest(s), false, 'a Common never replaces a Rare');
});

test('cards of the active race come before stronger cards of another', () => {
  const s = orc(k('hollow-king', 'knight'), k('raven-eclipse', 'knight'), 'cold-stare', 'crow-peck');
  equipBest(s);
  assert.equal(raceOf(s.loadout.head.part), 'orc');
  assert.deepEqual([...s.loadout.head.abilities].sort(), [k('cold-stare'), k('crow-peck')]);
  // With no Orc card for a space, the best of the others fills it.
  assert.ok(s.loadout.torso.abilities.includes(k('raven-eclipse', 'knight')));
});

test('every loadout it makes is legal, and no swap of two cards improves it', () => {
  const random = seeded(7), races = Object.keys(RACES);
  for (let game = 0; game < 40; game++) {
    const s = newGame();
    setRace(s, races[game % 5]);
    for (let i = 0; i < 1 + (game % 12); i++) {
      openPack(s, 'standard', { roll: (type) => rollPack(type, random) });
      s.reveal = null;
    }
    const best = bestLoadout(s), used = all(best);
    s.loadout = best;
    checkSave(structuredClone(s)); // throws if a card is missing, repeated or in the wrong place
    assert.equal(new Set(used.map(baseOf)).size, used.length);
    const spaces = SLOTS.flatMap((slot) => best[slot].abilities.map((key) => ({ slot, key })));
    const worth = ({ slot }, key) => (key ? abilityWorth(s, key) * PART_MULTIPLIER[cardOf(best[slot].part).rarity] : 0);
    const fits = ({ slot }, key) => !key || cardOf(key).slots.includes(slot);
    for (const a of spaces) {
      for (const b of spaces) {
        if (fits(a, b.key) && fits(b, a.key)) assert.ok(worth(a, a.key) + worth(b, b.key) >= worth(a, b.key) + worth(b, a.key) - 1e-6);
      }
      // No unused card of the race would be better in this space.
      for (const key of Object.keys(s.cards)) {
        if (raceOf(key) !== s.race || used.some((u) => baseOf(u) === baseOf(key)) || !cardOf(key).slots?.includes(a.slot)) continue;
        assert.ok(a.key && raceOf(a.key) === s.race && worth(a, a.key) >= worth(a, key) - 1e-6, `${key} in ${a.slot}`);
      }
    }
    assert.ok(sameLoadout(best, bestLoadout(s)));
  }
});

test('strongest overall takes better cards of any race, and matching ones when they are stronger', () => {
  const s = orc(k('hollow-king', 'knight'), k('raven-eclipse', 'knight'), 'cold-stare', 'crow-peck');
  assert.equal(equipBest(s, false), true);
  assert.equal(s.loadout.head.part, k('hollow-king', 'knight'));
  assert.ok(all(s.loadout).includes(k('raven-eclipse', 'knight')));
  assert.equal(equipBest(s, false), false, 'nothing left to improve');
  // The same card in both races: the matching copy is 20% stronger.
  s.cards[k('hollow-king')] = 1;
  equipBest(s, false);
  assert.equal(s.loadout.head.part, k('hollow-king'));
  checkSave(structuredClone(s));
});
