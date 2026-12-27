import test from 'node:test';
import assert from 'node:assert/strict';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { foeFighter, yourFighter } from '../js/core/fighter.js';
import { equipBest } from '../js/core/best.js';
import { newGame, openPack, setRace } from '../js/core/game.js';
import { rollPack } from '../js/core/packs.js';
import { bestStrength, foeStrength, strengthOf, yourStrength } from '../js/core/strength.js';
import { seeded } from './helpers.js';

test('a new player has a strength of 100, and opponents get stronger in order', () => {
  const s = newGame();
  setRace(s, 'orc');
  assert.equal(strengthOf(yourFighter(s)), 100);
  assert.equal(yourStrength(s), 100);
  const foes = OPPONENTS.map((o) => foeStrength(o));
  assert.equal(foes[0], strengthOf(foeFighter(OPPONENTS[0], 'orc')));
  assert.deepEqual(foes, [...foes].sort((a, b) => a - b));
});

test('the race screen shows the strength Equip best really gives, and changes nothing', () => {
  const s = newGame(), random = seeded(3);
  setRace(s, 'orc');
  for (let i = 0; i < 12; i++) {
    openPack(s, 'standard', { roll: (type) => rollPack(type, random) });
    s.reveal = null;
  }
  const before = structuredClone(s);
  const shown = Object.keys(RACES).map((race) => bestStrength(s, race));
  assert.deepEqual(s, before);
  assert.ok(new Set(shown).size > 1);
  Object.keys(RACES).forEach((race, i) => {
    const as = structuredClone(s);
    setRace(as, race);
    equipBest(as);
    assert.equal(strengthOf(yourFighter(as)), shown[i], race);
  });
});

test('better cards of a race raise its strength', () => {
  const s = newGame();
  setRace(s, 'orc');
  const old = bestStrength(s, 'orc');
  s.cards['stag-skull@orc'] = 1;
  const more = bestStrength(s, 'orc');
  assert.ok(more > old);
  s.cards['stag-skull@orc'] = 5;
  assert.ok(bestStrength(s, 'orc') > more);
});
