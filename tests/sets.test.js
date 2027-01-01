import test from 'node:test';
import assert from 'node:assert/strict';
import { EVERY_CARD_PRIZE, SET_PRIZES } from '../data/balance.js';
import { CARDS } from '../data/cards.js';
import { RACES } from '../data/races.js';
import { baseOf, cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { newGame, openPack, sell } from '../js/core/game.js';
import { RARITY_ORDER, rollPack } from '../js/core/packs.js';
import { checkSave } from '../js/core/save.js';
import { ALL_SETS, EVERY_CARD, finishSets, firstFinds, isComplete, openPacks, SET_IDS, setCount, setPrize, setSize } from '../js/core/sets.js';
import { seeded } from './helpers.js';

const races = Object.keys(RACES);
const knight = () => Object.assign(newGame('knight'), { race: 'knight' });
const cardsOf = (id) => CARDS.filter((c) => c.rarity === baseOf(id)).map((c) => keyFor(c.id, raceOf(id)));
/** Owns every card of a set but the last `left`, without a pack. */
const own = (s, id, left = 0) => {
  const all = cardsOf(id);
  for (const key of all.slice(0, all.length - left)) {
    s.cards[key] ??= 1;
    if (!s.found.includes(baseOf(key))) s.found.push(baseOf(key));
  }
  return all.at(-1);
};

test('every card is in one set for each race, and rarer sets pay more', () => {
  assert.equal(SET_IDS.length, RARITY_ORDER.length * races.length);
  assert.equal(SET_IDS.reduce((sum, id) => sum + setSize(id), 0), CARDS.length * races.length);
  assert.equal(new Set(SET_IDS.flatMap(cardsOf)).size, CARDS.length * races.length);
  for (const id of SET_IDS) assert.deepEqual([setSize(id), setPrize(id)], [cardsOf(id).length, SET_PRIZES[baseOf(id)]]);
  const prizes = RARITY_ORDER.map((r) => SET_PRIZES[r]);
  assert.deepEqual(prizes, [...prizes].sort((a, b) => a - b));
  assert.ok(prizes.every((n) => Number.isInteger(n) && n > 0));
  assert.deepEqual([setSize(EVERY_CARD), setPrize(EVERY_CARD), ALL_SETS.length], [CARDS.length, EVERY_CARD_PRIZE, SET_IDS.length + 1]);
});

test('the card that completes a set pays its prize at once, and only once', () => {
  for (const id of SET_IDS) {
    const s = knight(), last = own(s, id, 1);
    assert.deepEqual([setCount(s, id), isComplete(s, id), finishSets(s)], [setSize(id) - 1, false, []]);
    s.packs.gilded = 1;
    const reveal = openPacks(s, 'gilded', { roll: () => Array(5).fill(last) });
    assert.deepEqual([reveal.sets, s.sets, s.packs.gilded], [[id], [id], SET_PRIZES[baseOf(id)]], id);
    assert.deepEqual(checkSave(structuredClone(s)), s);
    s.reveal = null;
    assert.deepEqual(openPacks(s, 'gilded', { roll: () => Array(5).fill(last) }).sets, []);
    assert.equal(s.packs.gilded, SET_PRIZES[baseOf(id)] - 1);
  }
});

test('a finished set stays finished when its cards are sold, and is not paid twice', () => {
  const s = knight(), id = 'rare@orc', last = own(s, id, 1);
  s.packs.gilded = 1;
  openPacks(s, 'gilded', { roll: () => Array(5).fill(last) });
  s.reveal = null;
  assert.ok(sell(s, cardsOf(id)));
  assert.deepEqual([setCount(s, id), s.sets, checkSave(structuredClone(s)).sets], [0, [id], [id]]);
  own(s, id);
  assert.deepEqual(finishSets(s), []);
});

test('selling the last card of a set before it is finished does not count as owning it', () => {
  const s = knight(), id = 'epic@wizard', last = own(s, id, 1), [first] = cardsOf(id);
  sell(s, [first]);
  s.packs.gilded = 1;
  assert.deepEqual(openPacks(s, 'gilded', { roll: () => Array(5).fill(last) }).sets, [], 'all have to be owned together');
  assert.ok(s.found.includes(baseOf(first)));
});

test('finding every card pays as well, whatever race each is for', () => {
  const s = knight(), at = CARDS.findIndex((c) => c.rarity === 'mythic'), missing = CARDS[at].id;
  CARDS.forEach((c, i) => {
    if (c.id === missing) return;
    s.cards[keyFor(c.id, races[i % races.length])] = 1;
    if (!s.found.includes(c.id)) s.found.push(c.id);
  });
  assert.deepEqual([setCount(s, EVERY_CARD), finishSets(s)], [CARDS.length - 1, []]);
  s.packs.gilded = 1;
  assert.deepEqual(openPacks(s, 'gilded', { roll: () => Array(5).fill(keyFor(missing, races[at % races.length])) }).sets, [EVERY_CARD]);
  assert.equal(s.packs.gilded, EVERY_CARD_PRIZE);
});

test('the first find of each card is marked once, in the order the cards are shown', () => {
  const random = seeded(11), s = knight();
  s.packs.standard = 40;
  for (const count of [1, 3, 12, 1]) {
    const before = new Set(s.found);
    openPacks(s, 'standard', { count, roll: (t) => rollPack(t, random) });
    const marks = firstFinds(s), seen = new Set(before);
    s.reveal.cards.forEach((c, i) => {
      assert.equal(marks[i], !seen.has(baseOf(c.id)));
      seen.add(baseOf(c.id));
    });
    assert.deepEqual([s.reveal.found, before.size + marks.filter(Boolean).length], [before.size, s.found.length]);
    assert.deepEqual(firstFinds(checkSave(structuredClone(s))), marks, 'also after closing the game');
    s.reveal = null;
  }
});

test('sets change nothing about what is in a pack, and a refused pack changes nothing', () => {
  const a = knight(), b = knight();
  for (const id of ['common@knight', 'uncommon@orc']) own(a, id), own(b, id);
  a.packs.gilded = b.packs.gilded = 5;
  const one = openPacks(a, 'gilded', { count: 5, roll: ((r) => (t) => rollPack(t, r))(seeded(3)) });
  const two = openPack(b, 'gilded', { count: 5, roll: ((r) => (t) => rollPack(t, r))(seeded(3)) });
  assert.deepEqual(one.cards, two.cards);
  const before = structuredClone(a);
  assert.equal(openPacks(a, 'gilded'), null, 'one is still being shown');
  a.reveal = before.reveal = null;
  Object.assign(a, { shards: 0 }), Object.assign(a.packs, { gilded: 0 });
  const poor = structuredClone(a);
  assert.equal(openPacks(a, 'gilded'), null);
  assert.deepEqual(a, poor);
});

test('every set can be finished, and all prizes together are a small part of a collection', () => {
  const s = knight();
  for (const id of SET_IDS) own(s, id);
  assert.deepEqual(finishSets(s), ALL_SETS);
  assert.equal(s.packs.gilded, races.length * Object.values(SET_PRIZES).reduce((a, b) => a + b) + EVERY_CARD_PRIZE);
  assert.ok(Object.keys(s.cards).every((key) => cardOf(key)));
});
