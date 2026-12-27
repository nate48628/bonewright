import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, CARD_BY_ID } from '../data/cards.js';
import { EXTRA_SHARDS } from '../data/balance.js';
import { abilityPowerIn, addCard, equip, equipTarget, findEquipped, newGame, openPack, packCount, powerAt, statsAt } from '../js/core/game.js';
import { RARITY_ORDER } from '../js/core/packs.js';
import { seeded } from './helpers.js';

const first = (rarity, kind) => CARDS.find((c) => c.rarity === rarity && (!kind || c.kind === kind)).id;

test('a new player has a Common part in every slot, 4 Common abilities and a free pack to open', () => {
  const s = newGame();
  const slots = Object.values(s.loadout);
  assert.equal(slots.length, 4);
  const equipped = slots.flatMap((x) => [x.part, ...x.abilities]).filter(Boolean);
  assert.equal(equipped.length, 8);
  assert.ok(equipped.every((id) => CARD_BY_ID.get(id).rarity === 'common' && s.cards[id] === 1));
  assert.equal(slots.flatMap((x) => x.abilities).filter(Boolean).length, 4);
  assert.deepEqual([s.shards, s.opened, packCount(s)], [0, 0, 0]);
  assert.equal(openPack(s).cards.length, 10);
  assert.equal(s.shards, 0);
  for (const [slot, x] of Object.entries(s.loadout)) {
    assert.equal(CARD_BY_ID.get(x.part).slot, slot);
    for (const id of x.abilities.filter(Boolean)) assert.ok(CARD_BY_ID.get(id).slots.includes(slot), `${id} in ${slot}`);
  }
});

test('copies raise the level to 5, then become shards', () => {
  for (const rarity of RARITY_ORDER) {
    const s = newGame();
    const id = CARDS.find((c) => c.rarity === rarity && !s.cards[c.id]).id;
    assert.deepEqual(addCard(s, id), { id, isNew: true, level: 1, shards: 0 });
    for (const level of [2, 3, 4, 5]) assert.deepEqual(addCard(s, id), { id, isNew: false, level, shards: 0 });
    assert.equal(s.shards, 0);
    assert.deepEqual(addCard(s, id), { id, isNew: false, level: 5, shards: EXTRA_SHARDS[rarity] });
    assert.equal(s.shards, EXTRA_SHARDS[rarity]);
    assert.equal(s.cards[id], 5);
  }
  assert.deepEqual(EXTRA_SHARDS, { common: 5, uncommon: 10, rare: 25, epic: 100, legendary: 1000 });
});

test('each level adds 5% of the original value', () => {
  const card = { power: 100, stats: { health: 200 } };
  assert.deepEqual([1, 2, 3, 4, 5].map((l) => powerAt(card, l)), [100, 105, 110, 115, 120]);
  assert.equal(statsAt(card, 5).health, 240);
});

test('a Gilded pack costs 200 shards and holds 5 cards', () => {
  const s = newGame();
  const roll = () => [first('common'), first('uncommon'), first('uncommon'), first('rare'), first('epic')].map((id) => ((s.cards[id] = 1), id));
  s.shards = 199;
  assert.equal(openPack(s, 'gilded', { roll }), null);
  assert.deepEqual([s.shards, s.opened], [199, 0]);
  s.shards = 200;
  assert.equal(openPack(s, 'gilded', { roll }).cards.length, 5);
  assert.deepEqual([s.shards, s.opened], [0, 1]);
  assert.equal(openPack({ ...newGame(), shards: 200 }, 'gilded').cards.length, 5);
});

test('a Gilded pack that was won is used before shards are spent', () => {
  const s = newGame();
  Object.assign(s, { shards: 500 });
  s.packs.gilded = 1;
  openPack(s, 'gilded', { roll: () => Array(5).fill(first('legendary')) });
  assert.deepEqual([s.shards, s.packs.gilded], [500, 0]);
});

test('opening adds all 10 cards at once, lowest rarity first', () => {
  const s = newGame();
  const ids = ['legendary', 'common', 'epic', 'common', 'rare', 'uncommon', 'common', 'common', 'uncommon', 'common'].map((r) => first(r));
  const reveal = openPack(s, 'standard', { roll: () => ids, now: new Date('2026-12-27T10:00:00Z') });
  const ranks = reveal.cards.map((c) => RARITY_ORDER.indexOf(CARD_BY_ID.get(c.id).rarity));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.deepEqual([s.opened, reveal.next], [1, 0]);
  for (const id of ids) assert.ok(s.cards[id]);
  assert.deepEqual(s.legends, [{ id: ids[0], pack: 1, date: '2026-12-27T10:00:00.000Z' }]);
  const commons = reveal.cards.filter((c) => c.id === ids[1]).map((c) => c.level);
  assert.deepEqual(commons, [1, 2, 3, 4, 5]);
});

test('a pack that must be won cannot be bought, and none opens while another is being shown', () => {
  const s = newGame();
  s.shards = 9999;
  assert.equal(openPack(s, 'level5'), null);
  assert.ok(openPack(s, 'standard'));
  s.shards = 200;
  assert.equal(openPack(s, 'gilded'), null);
  assert.equal(s.shards, 200);
});

test('cards are neither lost nor invented over 500 packs', () => {
  const s = newGame();
  const random = seeded(5);
  const { rollPack } = globalThis.packs;
  for (let i = 0; i < 500; i++) {
    const before = structuredClone(s);
    const { cards } = openPack(s, 'standard', { roll: (t) => rollPack(t, random) });
    assert.equal(cards.length, 10);
    const levels = Object.values(s.cards).reduce((a, b) => a + b, 0) - Object.values(before.cards).reduce((a, b) => a + b, 0);
    assert.equal(levels + cards.filter((c) => c.shards).length, 10);
    assert.equal(s.shards - before.shards, cards.reduce((a, c) => a + c.shards, 0));
    s.reveal = null;
  }
});
globalThis.packs = await import('../js/core/packs.js');

test('equipping swaps parts and keeps their abilities', () => {
  const s = newGame();
  const before = [...s.loadout.head.abilities];
  s.cards['hollow-king'] = 1;
  assert.equal(equip(s, 'hollow-king'), true);
  assert.equal(s.loadout.head.part, 'hollow-king');
  assert.deepEqual(s.loadout.head.abilities, before);
  assert.equal(abilityPowerIn(s, 'crow-peck', 'head'), 28); // 14 x 2
});

test('abilities use a free space first, then replace the weakest, and never repeat', () => {
  const s = newGame();
  for (const id of ['cold-stare', 'abyssal-eye', 'crow-peck']) s.cards[id] = 1;
  assert.deepEqual(equipTarget(s, 'abyssal-eye'), { slot: 'head', index: 1, replaces: null });
  equip(s, 'cold-stare');
  assert.equal(equipTarget(s, 'abyssal-eye').replaces, 'cold-stare');
  equip(s, 'abyssal-eye');
  assert.equal(findEquipped(s, 'cold-stare'), null);
  assert.equal(equip(s, 'abyssal-eye'), false);
  assert.equal(equip(s, 'raven-eclipse'), false, 'not owned');
  assert.equal(equip(s, 'cold-stare', { slot: 'legs', index: 0 }), false, 'wrong slot');
});
