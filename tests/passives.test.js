import test from 'node:test';
import assert from 'node:assert/strict';
import { passiveText } from '../data/effects.js';
import { RACES } from '../data/races.js';
import { act, damageOf, fighters, startBattle } from '../js/core/battle.js';
import { bestPassive, equipBest } from '../js/core/best.js';
import { cardOf } from '../js/core/copies.js';
import { SELL_SHARDS } from '../data/balance.js';
import { canSell, equip, equipTarget, findEquipped, newGame, openPack, sell, setRace, unequip } from '../js/core/game.js';
import { rollPack } from '../js/core/packs.js';
import { checkSave } from '../js/core/save.js';
import { yourStrength } from '../js/core/strength.js';

const HEART = 'undying-heart', WRATH = 'endless-wrath';
const orc = (cards = {}) => {
  const s = newGame();
  setRace(s, 'orc');
  Object.assign(s.cards, cards);
  return s;
};

test('both passives can be pulled attuned to every race', () => {
  const pulled = new Set();
  for (const which of [0, 0.6]) for (const race of [0, 0.2, 0.4, 0.6, 0.8]) {
    let n = -1; // after the one for the pack, a roll asks for the rarity, the card and then the race
    rollPack('standard', () => (n++ < 0 ? 0.5 : [0, which, race][(n - 1) % 3])).forEach((key) => pulled.add(key));
  }
  assert.deepEqual([...pulled].sort(), [HEART, WRATH].flatMap((id) => Object.keys(RACES).map((race) => `${id}@${race}`)).sort());
});

test('there is one space for a passive, and body parts and abilities do not fit it', () => {
  const s = orc({ [`${HEART}@orc`]: 1, [`${WRATH}@knight`]: 1, 'crow-peck@knight': 1 });
  assert.deepEqual(equipTarget(s, `${HEART}@orc`), { slot: 'passive', index: 0, replaces: null });
  assert.equal(equip(s, `${HEART}@orc`), true);
  assert.equal(equip(s, `${HEART}@orc`), false, 'already there');
  assert.deepEqual(findEquipped(s, `${HEART}@orc`), { slot: 'passive', index: 0, key: `${HEART}@orc` });
  assert.equal(canSell(s, `${HEART}@orc`), false);
  assert.equal(equipTarget(s, `${WRATH}@knight`).replaces, `${HEART}@orc`);
  assert.equal(equip(s, `${WRATH}@knight`, { slot: 'head', index: 0 }), false);
  assert.equal(equip(s, 'crow-peck@orc', { slot: 'passive', index: 0 }), false);
  assert.equal(equip(s, `${WRATH}@knight`), true);
  assert.equal(sell(s, [`${HEART}@orc`]), SELL_SHARDS.mythic);
  assert.equal(checkSave(structuredClone(s)).passive, `${WRATH}@knight`);
  assert.equal(unequip(s, 'passive', 0), true);
  assert.equal(unequip(s, 'passive', 0), false);
  for (const passive of ['crow-peck@orc', `${HEART}@orc`, 'x', 5]) assert.throws(() => checkSave({ ...structuredClone(s), passive }), /Mythic/);
});

test('the best buttons choose a passive, by race and level', () => {
  const s = orc({ [`${WRATH}@knight`]: 5, [`${HEART}@orc`]: 1 });
  assert.equal(bestPassive(s), `${HEART}@orc`, '1.2 and matched');
  s.cards[`${HEART}@orc`] = 1;
  s.cards[`${WRATH}@orc`] = 2;
  assert.equal(bestPassive(s), `${WRATH}@orc`);
  assert.equal(equipBest(s), true);
  assert.equal(s.passive, `${WRATH}@orc`);
  assert.equal(equipBest(s), false);
  assert.equal(bestPassive(orc()), null);
});

test('the damage passive raises every hit by what its card says, and the buttons show it', () => {
  for (const [race, level, percent] of [['knight', 1, 25], ['orc', 1, 30], ['orc', 5, 36]]) {
    const s = orc();
    startBattle(s, 'demon', 'orc');
    const all = fighters(s), plain = all.you.moves.map((m) => damageOf(s.battle, all, 'you', { ...m, power: m.power * 1000 }));
    s.passive = `${WRATH}@${race}`;
    s.cards[s.passive] = level;
    const now = fighters(s);
    assert.deepEqual(now.you.passive, ['might', percent]);
    assert.match(passiveText(now.you.passive), new RegExp(`${percent}%`));
    now.you.moves.forEach((m, i) => assert.ok(Math.abs(damageOf(s.battle, now, 'you', { ...m, power: m.power * 1000 }) / plain[i] - (1 + percent / 100)) < 0.001));
    s.battle.turn = 'you';
    const shown = damageOf(s.battle, now, 'you', now.you.moves[0]);
    assert.equal(act(s, 0, () => 1)[0].amount, shown, 'when it is no critical hit');
  }
});

test('the healing passive works after each of your turns, without using one', () => {
  const s = orc({ [`${HEART}@orc`]: 1 });
  equip(s, `${HEART}@orc`);
  startBattle(s, 'demon', 'orc');
  const { maxHp } = fighters(s).you, each = Math.round(maxHp * 0.06);
  s.battle.turn = 'you';
  assert.ok(!act(s, 4).some((e) => e.type === 'mend'), 'nothing to heal at full health');
  const turn = (hp, effects = []) => {
    Object.assign(s.battle, { turn: 'you', second: false });
    s.battle.hp.you = hp;
    s.battle.effects.you = effects;
    return act(s, 4).filter((e) => e.to === 'you').map((e) => [e.type, e.amount]);
  };
  assert.deepEqual(turn(50), [['mend', each]]);
  assert.equal(s.battle.hp.you, 50 + each);
  assert.deepEqual(turn(maxHp - 2), [['mend', 2]], 'never above full');
  assert.deepEqual(turn(50, [{ type: 'burn', amount: 8, turns: 1 }]), [['burn', 8], ['mend', each]]);
  assert.deepEqual(turn(5, [{ type: 'burn', amount: 8, turns: 1 }]), [['burn', 5]], 'it does not bring anyone back');
  assert.equal(s.battle.result, 'lost');
  // The opponent’s turn heals nobody.
  const t = orc({ [`${HEART}@orc`]: 1 });
  equip(t, `${HEART}@orc`);
  startBattle(t, 'demon', 'orc');
  Object.assign(t.battle, { turn: 'foe' });
  assert.ok(!act(t, 0).some((e) => e.type === 'mend'));
});

test('a passive adds to strength, the two about equally', () => {
  const s = orc({ [`${HEART}@orc`]: 1, [`${WRATH}@orc`]: 1 }), plain = yourStrength(s);
  const [heart, wrath] = [HEART, WRATH].map((id) => {
    s.passive = `${id}@orc`;
    return yourStrength(s) / plain;
  });
  assert.ok(heart > 1.08 && wrath > 1.08 && Math.abs(heart - wrath) < 0.03, `${heart} ${wrath}`);
});

test('a Mythic pull is remembered like a Legendary', () => {
  const s = newGame();
  s.packs.gilded = 1;
  const { cards } = openPack(s, 'gilded', { roll: () => [`${HEART}@orc`, ...Array(4).fill('bone-club@orc')] });
  assert.equal(cardOf(cards.at(-1).id).rarity, 'mythic', 'shown last');
  assert.deepEqual(s.legends.map((l) => [l.id, l.type]), [[`${HEART}@orc`, 'gilded']]);
});
