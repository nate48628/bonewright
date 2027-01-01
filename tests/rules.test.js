import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../data/cards.js';
import { baseOf, cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { ATTUNED, EXTRA_SHARDS, SELL_SHARDS, SLOTS, STARTER } from '../data/balance.js';
import { abilityPowerIn, addCard, canBuy, costOf, equip, equipTarget, findEquipped, newGame, openPack, packCount, payment, powerAt, statsAt, totalStats, matchup, unequip, setRace, sell, canSell, partStats } from '../js/core/game.js';
import { GOD_PACK, PACK_TYPES } from '../data/odds.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { checkSave } from '../js/core/save.js';
import { RARITY_ORDER, rollPack } from '../js/core/packs.js';
import { gift, seeded } from './helpers.js';

const k = (id, race = 'knight') => keyFor(id, race);
const first = (rarity, kind) => k(CARDS.find((c) => c.rarity === rarity && (!kind || c.kind === kind)).id);

test('a new player has a Common part in every slot, 4 Common abilities and shards for a few packs', () => {
  const s = newGame();
  const slots = Object.values(s.loadout);
  assert.equal(slots.length, 4);
  const equipped = slots.flatMap((x) => [x.part, ...x.abilities]).filter(Boolean);
  assert.equal(equipped.length, 8);
  assert.ok(equipped.every((id) => cardOf(id).rarity === 'common' && s.cards[id] === 1));
  assert.equal(slots.flatMap((x) => x.abilities).filter(Boolean).length, 4);
  assert.deepEqual([s.shards, s.opened, packCount(s)], [STARTER.shards, 0, 0]);
  assert.ok(openPack(structuredClone(s), 'standard', { count: 2 }), 'enough for two Standard packs');
  const { cards } = openPack(s);
  assert.equal(cards.length, 10);
  assert.equal(s.shards, STARTER.shards - 50 + cards.reduce((a, c) => a + c.shards, 0));
  for (const [slot, x] of Object.entries(s.loadout)) {
    assert.equal(cardOf(x.part).slot, slot);
    for (const id of x.abilities.filter(Boolean)) assert.ok(cardOf(id).slots.includes(slot), `${id} in ${slot}`);
  }
});

test('every copy pays shards at once, and raises the level to 5', () => {
  for (const rarity of RARITY_ORDER) {
    const s = newGame();
    s.shards = 0;
    const id = k(CARDS.find((c) => c.rarity === rarity && !s.cards[k(c.id)]).id);
    const shards = EXTRA_SHARDS[rarity];
    assert.deepEqual(addCard(s, id), { id, isNew: true, raised: false, level: 1, shards: 0 });
    for (const level of [2, 3, 4, 5]) assert.deepEqual(addCard(s, id), { id, isNew: false, raised: true, level, shards });
    assert.deepEqual(addCard(s, id), { id, isNew: false, raised: false, level: 5, shards });
    assert.deepEqual([s.shards, s.cards[id]], [shards * 5, 5]);
  }
  assert.deepEqual(EXTRA_SHARDS, { common: 1, uncommon: 1, rare: 3, epic: 10, legendary: 50, mythic: 250 });
});

test('no pack pays for itself, even if every card in it is a duplicate', () => {
  for (const [type, { price, size, odds }] of Object.entries(PACK_TYPES)) {
    const paid = (mix, cards) => cards * Object.entries(mix).reduce((sum, [rarity, p]) => sum + p * EXTRA_SHARDS[rarity], 0);
    const god = paid({ legendary: 1 }, GOD_PACK.legendaries) + paid(GOD_PACK.odds, size - GOD_PACK.legendaries);
    const back = paid(odds, size) * (1 - GOD_PACK.chance) + god * GOD_PACK.chance;
    assert.ok(back < price * 0.35, `${type} costs ${price} and pays back ${back}`);
  }
  for (const r of RARITY_ORDER) assert.ok(SELL_SHARDS[r] <= EXTRA_SHARDS[r], 'selling a new card never pays more');
});

test('each level adds 5% of the original value', () => {
  const card = { power: 100, stats: { health: 200 } };
  assert.deepEqual([1, 2, 3, 4, 5].map((l) => powerAt(card, l)), [100, 105, 110, 115, 120]);
  assert.equal(statsAt(card, 5).health, 240);
});

test('a Gilded pack costs 200 shards and holds 5 cards', () => {
  const s = newGame();
  const roll = () => ['uncommon', 'rare', 'epic', 'legendary'].map((x) => first(x, 'part')).concat(first('uncommon', 'ability'));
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
  assert.deepEqual([s.shards, s.packs.gilded], [500 + 4 * EXTRA_SHARDS.legendary, 0]);
});

test('opening adds all 10 cards at once, lowest rarity first', () => {
  const s = newGame();
  const ids = ['legendary', 'common', 'epic', 'common', 'rare', 'uncommon', 'common', 'common', 'uncommon', 'common'].map((r) => first(r));
  const reveal = openPack(s, 'standard', { roll: () => ids, now: new Date('2026-12-27T10:00:00Z') });
  const ranks = reveal.cards.map((c) => RARITY_ORDER.indexOf(cardOf(c.id).rarity));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.deepEqual([s.opened, reveal.next], [1, 0]);
  for (const id of ids) assert.ok(s.cards[id]);
  assert.deepEqual(s.legends, [{ id: ids[0], pack: 1, date: '2026-12-27T10:00:00.000Z', type: 'standard' }]);
  const commons = reveal.cards.filter((c) => c.id === ids[1]).map((c) => c.level);
  assert.deepEqual(commons, [1, 2, 3, 4, 5]);
});

test('opening several packs is the same as opening them one by one, shown in one order', () => {
  const rolls = (seed) => {
    const random = seeded(seed);
    return { roll: (t) => rollPack(t, random), now: new Date('2026-12-27T10:00:00Z') };
  };
  const rank = (c) => RARITY_ORDER.indexOf(cardOf(c.id).rarity);
  for (let seed = 1; seed <= 20; seed++) {
    const together = newGame(), single = newGame(), cards = [];
    together.packs.gilded = single.packs.gilded = 40;
    const all = openPack(together, 'gilded', { ...rolls(seed), count: 38 });
    const options = rolls(seed);
    for (let i = 0; i < 38; i++) {
      cards.push(...openPack(single, 'gilded', options).cards);
      single.reveal = null;
    }
    assert.deepEqual(all.cards, cards.sort((a, b) => rank(a) - rank(b)));
    assert.deepEqual([all.pack, all.packs, all.next, all.cards.length], [1, 38, 0, 190]);
    assert.deepEqual({ ...together, reveal: null }, single);
    assert.equal(together.packs.gilded, 2);
    for (const l of together.legends) assert.ok(all.cards.some((c) => c.id === l.id && c.pack === l.pack));
  }
});

test('several packs can be bought together, after those already owned', () => {
  const roll = (type) => Array.from({ length: PACK_TYPES[type].size }, (_, i) => k(CARDS.filter((c) => c.rarity === 'rare')[i].id));
  const s = newGame();
  s.packs.gilded = 3;
  s.shards = 999;
  const before = structuredClone(s);
  for (const count of [0, -1, 1.5, 8, NaN, Infinity, '2']) assert.equal(openPack(s, 'gilded', { count }), null);
  assert.equal(openPack(s, 'standard', { count: 20 }), null);
  assert.deepEqual(s, before);
  assert.deepEqual([costOf(s, 'gilded', 3), costOf(s, 'gilded', 7), costOf(s, 'standard', 19), canBuy(s, 'standard')], [0, 800, 950, 19]);
  assert.deepEqual([payment(s, 'gilded', 3), payment(s, 'gilded', 4), payment(s, 'gilded', 8)], ['owned', 'shards', null]);
  const { cards, packs } = openPack(s, 'gilded', { count: 7, roll });
  assert.deepEqual([packs, cards.length, s.opened, s.packs.gilded], [7, 35, 7, 0]);
  assert.equal(s.shards, 199 + cards.reduce((a, c) => a + c.shards, 0));
});

test('no pack opens without enough shards, or while another is being shown', () => {
  const s = newGame();
  s.shards = 0;
  assert.equal(openPack(s, 'gilded'), null);
  s.shards = 49;
  assert.equal(openPack(s, 'standard'), null);
  s.shards = 50;
  assert.ok(openPack(s, 'standard', { roll: () => RARITY_ORDER.concat(RARITY_ORDER).slice(0, 10).map((r) => first(r)) }));
  s.shards = 200;
  assert.equal(openPack(s, 'gilded'), null);
  assert.equal(s.shards, 200);
});

test('cards are neither lost nor invented over 500 packs', () => {
  const s = newGame();
  const random = seeded(5);
  for (let i = 0; i < 500; i++) {
    const before = structuredClone(s);
    const cards = gift(s, { roll: (t) => rollPack(t, random) });
    assert.equal(cards.length, 10);
    const levels = Object.values(s.cards).reduce((a, b) => a + b, 0) - Object.values(before.cards).reduce((a, b) => a + b, 0);
    assert.equal(levels + cards.filter((c) => !c.isNew && !c.raised).length, 10);
    assert.equal(s.shards - before.shards, cards.reduce((a, c) => a + c.shards, 0));
  }
});

test('equipping swaps parts and keeps their abilities', () => {
  const s = newGame();
  const before = [...s.loadout.head.abilities];
  s.cards[k('hollow-king')] = 1;
  assert.equal(equip(s, k('hollow-king')), true);
  assert.equal(s.loadout.head.part, k('hollow-king'));
  assert.deepEqual(s.loadout.head.abilities, before);
  assert.equal(abilityPowerIn(s, k('crow-peck'), 'head'), 28); // 14 x 2
});

test('abilities use a free space first, then replace the weakest, and never repeat', () => {
  const s = newGame();
  for (const id of [k('old-curse'), k('abyssal-eye'), k('crow-peck')]) s.cards[id] = 1;
  assert.deepEqual(equipTarget(s, k('abyssal-eye')), { slot: 'head', index: 1, replaces: null });
  equip(s, k('old-curse'));
  // It has less power than Crow Peck, but its effect makes up for that.
  assert.equal(equipTarget(s, k('abyssal-eye')).replaces, k('crow-peck'));
  equip(s, k('abyssal-eye'));
  assert.equal(findEquipped(s, k('crow-peck')), null);
  assert.equal(equip(s, k('abyssal-eye')), false);
  assert.equal(equip(s, k('raven-eclipse')), false, 'not owned');
  assert.equal(equip(s, k('old-curse'), { slot: 'legs', index: 0 }), false, 'wrong slot');
});

test('opponents are valid, get stronger, and pay more', () => {
  const total = (o) => totalStats(SLOTS.map((slot) => statsAt(cardOf(o.loadouts[0][slot][0]), o.cardLevel)));
  for (const o of OPPONENTS) {
    for (const { companion, ...loadout } of o.loadouts) {
      const ids = Object.values(loadout).flat();
      assert.equal(new Set(ids).size, ids.length, `${o.id} uses a card twice`);
      assert.ok(!companion || (cardOf(companion)?.kind === 'companion' && cardOf(companion).rarity !== 'legendary'), `${o.id} ${companion}`);
      assert.deepEqual(Object.keys(loadout), SLOTS);
      for (const [slot, [part, ...abilities]] of Object.entries(loadout)) {
        assert.equal(cardOf(part)?.slot, slot, `${o.id} ${part}`);
        assert.ok(abilities.length >= 1 && abilities.length <= 2);
        for (const a of abilities) assert.ok(cardOf(a)?.slots?.includes(slot), `${o.id} ${a} in ${slot}`);
      }
    }
    for (const [t, n] of Object.entries(o.reward.packs)) assert.ok(PACK_TYPES[t] && n >= 1);
  }
  for (let i = 1; i < 5; i++) {
    const [a, b] = [OPPONENTS[i - 1], OPPONENTS[i]];
    assert.ok(b.share > a.share, `${b.id} share`);
    const worth = ({ reward }) => Object.entries(reward.packs).reduce((sum, [t, n]) => sum + n * PACK_TYPES[t].price, 0);
    assert.ok(b.reward.shards > a.reward.shards && worth(b) >= worth(a));
    for (const k of ['health', 'attack']) assert.ok(total(b)[k] > total(a)[k], `${b.id} ${k}`);
  }
});

test('the five races form one loop, with damage to match', () => {
  const ids = Object.keys(RACES);
  assert.equal(ids.length, 5);
  const loop = [ids[0]];
  while (RACES[loop.at(-1)].beats !== ids[0]) loop.push(RACES[loop.at(-1)].beats);
  assert.equal(new Set(loop).size, 5);
  for (const a of ids) {
    assert.deepEqual(ids.map((b) => matchup(a, b)).sort(), [0.8, 1, 1, 1, 1.25]);
    assert.deepEqual([matchup(a, RACES[a].beats), matchup(RACES[a].beats, a)], [1.25, 0.8]);
  }
});

test('an ability moves between spaces and is never in two places', () => {
  const s = newGame();
  const count = (id) => Object.values(s.loadout).flatMap((x) => x.abilities).filter((a) => a === id).length;
  // bone-club fits arms and torso, and starts on the torso.
  assert.equal(equip(s, k('bone-club')), false, 'already equipped');
  assert.equal(equip(s, k('bone-club'), { slot: 'torso', index: 0 }), false, 'already there');
  assert.equal(equip(s, k('bone-club'), { slot: 'head', index: 0 }), false, 'does not fit');
  assert.equal(equip(s, k('bone-club'), { slot: 'arms', index: 2 }), false, 'no such space');
  s.cards[k('rusted-cleave')] = 1;
  s.loadout.arms.abilities[0] = k('rusted-cleave');
  assert.equal(equip(s, k('bone-club'), { slot: 'arms', index: 0 }), true);
  // rusted-cleave, which was there, also fits the torso, so they swap.
  assert.deepEqual([s.loadout.arms.abilities[0], s.loadout.torso.abilities[0]], [k('bone-club'), k('rusted-cleave')]);
  assert.equal(equip(s, k('bone-club'), { slot: 'torso', index: 1 }), true);
  assert.deepEqual([s.loadout.arms.abilities, s.loadout.torso.abilities], [[null, null], [k('rusted-cleave'), k('bone-club')]]);
  assert.equal(count(k('bone-club')), 1);
  // crow-peck only fits the head, so it cannot swap back.
  s.cards[k('raven-eclipse')] = 1;
  equip(s, k('raven-eclipse'), { slot: 'torso', index: 0 });
  equip(s, k('raven-eclipse'), { slot: 'head', index: 0 });
  assert.deepEqual([s.loadout.head.abilities[0], s.loadout.torso.abilities[0]], [k('raven-eclipse'), null]);
  assert.equal(unequip(s, 'head', 0), true);
  assert.equal(unequip(s, 'head', 0), false);
  assert.equal(equip(s, k('raven-eclipse'), { slot: 'head', index: 1 }), true);
  checkSave(s);
});

test('a card is 20% stronger for its own race only, and the bonus follows a race change', () => {
  assert.equal(ATTUNED, 1.2);
  const s = newGame();
  assert.equal(setRace(s, 'orc'), true);
  assert.ok(Object.keys(s.cards).every((key) => raceOf(key) === 'orc'), 'starting cards take the first race');
  assert.equal(abilityPowerIn(s, k('crow-peck', 'orc'), 'head'), 16.8);
  assert.equal(partStats(s, k('burlap-visage', 'orc')).health, 14.4);
  const before = structuredClone(s.cards);
  assert.equal(setRace(s, 'orc'), false);
  assert.equal(setRace(s, 'elf'), false);
  assert.equal(setRace(s, 'wizard'), true);
  assert.deepEqual(s.cards, before, 'cards keep their own race');
  assert.equal(abilityPowerIn(s, k('crow-peck', 'orc'), 'head'), 14);
  assert.equal(partStats(s, k('burlap-visage', 'orc')).health, 12);
  checkSave(s);
});

test('the same card for another race is a separate card, but both cannot be equipped', () => {
  const s = newGame();
  s.race = 'knight';
  const orc = k('bone-club', 'orc'), knight = k('bone-club');
  const { isNew, shards } = addCard(s, orc);
  assert.deepEqual([isNew, shards, s.cards[knight]], [true, 0, 1]);
  const worn = () => Object.values(s.loadout).flatMap((x) => x.abilities).filter((a) => a && baseOf(a) === 'bone-club');
  assert.deepEqual(equipTarget(s, orc), { slot: 'torso', index: 0, replaces: knight });
  assert.equal(equip(s, orc), true);
  assert.deepEqual(worn(), [orc]);
  assert.equal(equip(s, knight, { slot: 'arms', index: 1 }), true);
  assert.deepEqual([worn(), s.loadout.arms.abilities[1], s.loadout.torso.abilities[0]], [[knight], knight, null]);
  addCard(s, k('burlap-visage', 'orc'));
  assert.equal(equip(s, k('burlap-visage', 'orc')), true);
  assert.equal(s.loadout.head.part, k('burlap-visage', 'orc'));
  checkSave(s);
});

test('selling pays the listed price, once, and never touches equipped cards', () => {
  const s = newGame();
  s.shards = 0;
  const king = k('hollow-king', 'orc'), club = k('bone-club', 'orc');
  addCard(s, king);
  addCard(s, club);
  assert.equal(canSell(s, k('bone-club')), false, 'equipped');
  assert.equal(canSell(s, club), true, 'only the other copy is equipped');
  const before = structuredClone(s);
  for (const bad of [[], [k('bone-club')], [club, k('bone-club')], [k('ashen-hood')]]) {
    assert.equal(sell(s, bad), false);
    assert.deepEqual(s, before);
  }
  const price = SELL_SHARDS.legendary + SELL_SHARDS.common;
  assert.equal(sell(s, [king, club, king]), price);
  assert.deepEqual([s.shards, s.cards[king], s.cards[club]], [price, undefined, undefined]);
  for (const r of RARITY_ORDER) assert.equal(SELL_SHARDS[r], Math.max(1, Math.round(EXTRA_SHARDS[r] / 5)));
  assert.ok(s.found.includes('hollow-king'), 'still counts as found');
  assert.equal(sell(s, [king]), false);
  checkSave(s);
});
