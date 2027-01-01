import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { SELL_SHARDS } from '../data/balance.js';
import { CARDS } from '../data/cards.js';
import { COMPANIONS as LOOKS } from '../data/companions.js';
import { SHARE_OF_HIT } from '../data/effects.js';
import { OPPONENTS } from '../data/opponents.js';
import { act, chooseMove, companionActs, damageOf, effectOf, fighters, startBattle } from '../js/core/battle.js';
import { bestBuild, bestCompanion, equipBest } from '../js/core/best.js';
import { canSell, equip, equipTarget, findEquipped, newGame, sell, setRace, unequip } from '../js/core/game.js';
import { baseOf } from '../js/core/copies.js';
import { checkSave } from '../js/core/save.js';
import { strengthOf, yourStrength } from '../js/core/strength.js';
import { packPlayer, readPlayer, startVersus } from '../js/core/versus.js';
import { yourFighter } from '../js/core/fighter.js';

const COMPANIONS = CARDS.filter((c) => c.kind === 'companion');
const orc = (cards = {}) => {
  const s = newGame();
  setRace(s, 'orc');
  Object.assign(s.cards, cards);
  s.found.push(...Object.keys(cards).map(baseOf));
  return s;
};
const withOne = (id, race = 'orc', level = 1) => {
  const s = orc({ [`${id}@${race}`]: level });
  assert.equal(equip(s, `${id}@${race}`), true);
  return s;
};
const plainly = () => 1; // never a critical hit
/** The turn of a side in some round, with both at full health unless told otherwise. */
const turnIn = (s, round, side = 'you', move = 4, hp = {}) => {
  const all = fighters(s);
  Object.assign(s.battle, { round, turn: side, second: false, effects: { you: [], foe: [] }, hp: { you: all.you.maxHp, foe: all.foe.maxHp, ...hp }, wait: { you: all.you.moves.map(() => 0), foe: all.foe.moves.map(() => 0) } });
  return act(s, move, plainly);
};

test('there is one space for a companion, and nothing else fits it', () => {
  const s = orc({ 'coffin-cat@orc': 1, 'bone-hound@knight': 1, 'undying-heart@orc': 1 });
  assert.equal(s.companion, null);
  assert.deepEqual(equipTarget(s, 'coffin-cat@orc'), { slot: 'companion', index: 0, replaces: null });
  assert.equal(equip(s, 'coffin-cat@orc'), true);
  assert.equal(equip(s, 'coffin-cat@orc'), false, 'already there');
  assert.deepEqual(findEquipped(s, 'coffin-cat@knight'), { slot: 'companion', index: 0, key: 'coffin-cat@orc' });
  assert.equal(canSell(s, 'coffin-cat@orc'), false);
  assert.equal(equipTarget(s, 'bone-hound@knight').replaces, 'coffin-cat@orc');
  for (const [key, to] of [['bone-hound@knight', { slot: 'head', index: 0 }], ['bone-hound@knight', { slot: 'passive', index: 0 }], ['undying-heart@orc', { slot: 'companion', index: 0 }], ['crow-peck@orc', { slot: 'companion', index: 0 }]]) assert.equal(equip(s, key, to), false, `${key} in ${to.slot}`);
  assert.equal(equip(s, 'undying-heart@orc'), true);
  assert.equal(equip(s, 'bone-hound@knight'), true);
  assert.deepEqual([s.companion, s.passive], ['bone-hound@knight', 'undying-heart@orc']);
  assert.equal(sell(s, ['coffin-cat@orc']), SELL_SHARDS.rare);
  assert.deepEqual(checkSave(structuredClone(s)), s);
  assert.equal(unequip(s, 'companion', 0), true);
  assert.equal(unequip(s, 'companion', 0), false);
  assert.deepEqual([s.companion, s.passive], [null, 'undying-heart@orc']);
  for (const companion of ['crow-peck@orc', 'coffin-cat@orc', 'undying-heart@orc', 'x', 5]) assert.throws(() => checkSave({ ...structuredClone(s), companion }), /companion/);
  const old = structuredClone(s);
  delete old.companion;
  assert.equal(checkSave(old).companion, null, 'a save from before there were companions');
});

test('a companion strikes by itself after its owner’s turn, in every round its card says', () => {
  for (const card of COMPANIONS) {
    const s = withOne(card.id);
    startBattle(s, 'demon', 'orc');
    for (let round = 1; round <= 7; round++) {
      const events = turnIn(s, round), strikes = events.filter((e) => e.type === 'companion');
      assert.equal(strikes.length, round % card.every ? 0 : 1, `${card.id} in round ${round}`);
      assert.deepEqual([events[0].type, events[0].index], ['hit', 4], 'the chosen move comes first');
      if (strikes.length) assert.ok(strikes[0].amount > 0 && strikes[0].side === 'you' && strikes[0].to === 'foe' && events[1] === strikes[0]);
    }
  }
});

test('its damage follows the published formula with its own power, and its effect counts', () => {
  for (const card of COMPANIONS) {
    for (const [race, level] of [['orc', 1], ['knight', 1], ['orc', 5]]) {
      const s = withOne(card.id, race, level);
      startBattle(s, 'demon', 'succubus');
      const all = fighters(s), { companion } = all.you, before = all.foe.maxHp;
      assert.ok(Math.abs(companion.power - card.power * (race === 'orc' ? 1.2 : 1) * (1 + 0.05 * (level - 1))) < 0.06, `${card.id} ${companion.power}`);
      const events = turnIn(s, card.every, 'you', 4, { you: 20 }), hit = events.find((e) => e.type === 'companion');
      assert.equal(hit.amount, damageOf({ effects: { you: [], foe: [] } }, all, 'you', companion));
      assert.equal(s.battle.hp.foe, before - events[0].amount - hit.amount);
      if (!card.effect) {
        assert.equal(events.length, 2);
        continue;
      }
      const [type, amount, turns] = effectOf(companion, hit.amount);
      assert.equal(amount, SHARE_OF_HIT.includes(type) ? Math.round((hit.amount * card.effect[1]) / 100) : card.effect[1]);
      if (type === 'heal') {
        assert.deepEqual(events[2], { type: 'heal', to: 'you', amount });
        assert.equal(s.battle.hp.you, 20 + amount);
      } else {
        const holder = type === 'guard' ? 'you' : 'foe';
        assert.deepEqual(events[2], { type: 'effect', to: holder, effect: type, amount });
        assert.deepEqual(s.battle.effects[holder].map((e) => [e.type, e.amount, e.turns]), [[type, amount, turns]]);
      }
    }
  }
});

test('its health is added to its owner’s, and no body part changes what it does', () => {
  const s = withOne('coffin-cat');
  startBattle(s, 'baker', 'orc');
  const alone = orc();
  startBattle(alone, 'baker', 'orc');
  const [one, none] = [s, alone].map((x) => fighters(x).you);
  assert.ok(Math.abs(one.maxHp - none.maxHp - 12 * 1.2) < 0.6, `${one.maxHp} ${none.maxHp}`);
  assert.equal(none.companion, null);
  s.cards['hollow-king@orc'] = 1;
  equip(s, 'hollow-king@orc');
  assert.equal(fighters(s).you.companion.power, one.companion.power);
});

test('it is the same for both sides, and never critical', () => {
  const s = orc();
  startBattle(s, 'demon', 'orc');
  const { companion } = fighters(s).foe;
  assert.ok(companion && companion.every > 1);
  const strike = (round, random) => {
    turnIn(s, round, 'foe', 0);
    Object.assign(s.battle, { round, turn: 'foe', second: false, effects: { you: [], foe: [] } });
    s.battle.hp.you = fighters(s).you.maxHp;
    s.battle.wait.foe = s.battle.wait.foe.map(() => 0);
    return act(s, 0, random).filter((e) => e.type === 'companion');
  };
  assert.equal(strike(companion.every - 1, plainly).length, 0);
  const [plain] = strike(companion.every, plainly), [lucky] = strike(companion.every, () => 0);
  assert.deepEqual([plain.side, plain.to], ['foe', 'you']);
  assert.equal(plain.amount, lucky.amount);
  assert.ok(!('critical' in lucky));
});

test('it cannot strike when the fight is over, and can win it', () => {
  const s = withOne('little-cerberus');
  startBattle(s, 'baker', 'orc');
  const hit = damageOf(s.battle, fighters(s), 'you', fighters(s).you.moves[4]), shards = s.shards;
  assert.deepEqual(turnIn(structuredClone(s), 1, 'you', 4, { foe: hit }).map((e) => e.type), ['hit']);
  const events = turnIn(s, 1, 'you', 4, { foe: hit + 3 });
  assert.deepEqual(events.map((e) => [e.type, e.amount]), [['hit', hit], ['companion', 3]]);
  assert.deepEqual([s.battle.result, s.wins.baker, s.shards > shards], ['won', 1, true]);
  assert.deepEqual(checkSave(structuredClone(s)), s);
  // Damage over time does not hurt the winner any more.
  const t = withOne('little-cerberus');
  startBattle(t, 'baker', 'orc');
  const all = fighters(t);
  Object.assign(t.battle, { round: 1, turn: 'you', hp: { you: 5, foe: hit + 3 }, effects: { you: [{ type: 'burn', amount: 9, turns: 1 }], foe: [] } });
  act(t, all.you.moves.length - 1, plainly);
  assert.deepEqual([t.battle.result, t.battle.hp.you], ['won', 5]);
});

test('an opponent sees that its companion will finish the fight', () => {
  const s = orc();
  startBattle(s, 'demon', 'orc');
  const all = fighters(s), { every } = all.foe.companion;
  Object.assign(s.battle, { round: every, turn: 'foe', effects: { you: [], foe: [] } });
  const helped = damageOf(s.battle, all, 'foe', all.foe.companion), hits = all.foe.moves.map((m) => damageOf(s.battle, all, 'foe', m));
  s.battle.hp.you = Math.max(...hits) + helped;
  assert.ok(companionActs(s.battle, all.foe));
  const pick = chooseMove(s.battle, all);
  assert.equal(hits[pick], Math.max(...hits));
  act(s, pick, plainly);
  assert.equal(s.battle.result, 'lost');
});

test('every companion makes its owner stronger, about equally within a rarity, and rarer ones more', () => {
  const s = orc(), base = yourStrength(s);
  const gain = (id) => strengthOf(yourFighter({ ...s, companion: `${id}@orc`, cards: { ...s.cards, [`${id}@orc`]: 1 } })) / base;
  const range = (rarity) => {
    const all = COMPANIONS.filter((c) => c.rarity === rarity).map((c) => gain(c.id));
    return [Math.min(...all), Math.max(...all)];
  };
  const [rare, epic, legendary] = ['rare', 'epic', 'legendary'].map(range);
  assert.ok(rare[0] > 1.1 && rare[1] < epic[0] && epic[1] < legendary[0], `${rare} ${epic} ${legendary}`);
  for (const [low, high] of [rare, epic, legendary]) assert.ok(high / low < 1.07, `${low} to ${high}`);
});

test('the best buttons choose the companion that makes the build strongest, and put a matching one first', () => {
  const s = orc({ 'coffin-cat@orc': 1, 'crypt-dragon@knight': 1, 'bone-hound@orc': 1 });
  assert.equal(bestCompanion(s, s.loadout), 'bone-hound@orc', 'matching');
  assert.equal(bestCompanion(s, s.loadout, false), 'crypt-dragon@knight', 'strongest');
  const before = structuredClone(s);
  const { companion } = bestBuild(s);
  assert.deepEqual(s, before);
  assert.equal(equipBest(s), true);
  assert.equal(s.companion, companion);
  assert.equal(equipBest(s), false, 'nothing left to improve');
  assert.equal(equipBest(s, false), true);
  assert.equal(s.companion, 'crypt-dragon@knight');
  assert.equal(bestCompanion(orc(), orc().loadout), null);
});

test('a companion comes along to a multiplayer fight, and both phones see the same', () => {
  const a = withOne('crypt-dragon'), b = withOne('grave-toad', 'knight', 3);
  const [one, two] = [a, b].map((s, i) => packPlayer(s, `P${i}`)).map(readPlayer);
  assert.deepEqual([one.companion, two.companion], ['crypt-dragon@orc', 'grave-toad@knight']);
  const here = startVersus(one, two), there = startVersus(two, one);
  assert.equal(here.all.you.companion.key, 'crypt-dragon@orc');
  assert.deepEqual(here.all.you, there.all.foe);
  assert.throws(() => readPlayer(packPlayer({ ...a, companion: 'bone-hound@orc' }, 'P')));
});

test('a fight that was going on when companions arrived goes on', () => {
  const s = orc();
  startBattle(s, 'demon', 'orc');
  const old = structuredClone(s);
  delete old.companion;
  const { maxHp, stats } = fighters(s).foe, { health } = CARDS.find((c) => c.id === OPPONENTS.at(-1).loadouts[0].companion).stats;
  assert.ok(stats.health > health);
  old.battle.hp.foe = maxHp - health; // as much as it had without one
  assert.deepEqual(checkSave(old).battle, old.battle);
});

test('every companion has pictures of its parts, and strikes with things that exist', () => {
  const root = new URL('../', import.meta.url), source = (f) => readFileSync(new URL(f, root), 'utf8');
  const strikes = source('js/ui/attacks.js').split('const STRIKES')[1], sounds = source('js/audio.js');
  assert.deepEqual(Object.keys(LOOKS).sort(), COMPANIONS.map((c) => c.id).sort());
  const pictures = Object.entries(LOOKS).flatMap(([id, { parts }]) => parts.map(([name]) => `${id}-${name}.webp`));
  assert.deepEqual(readdirSync(new URL('art/pet', root)).sort(), pictures.sort());
  for (const [id, { parts, strike }] of Object.entries(LOOKS)) {
    for (const [name, pivot, seconds, move] of parts) if (pivot) assert.ok(pivot.length === 2 && seconds > 0 && Object.keys(move).every((k) => ['turn', 'x', 'y', 'wide', 'tall'].includes(k)), `${id} ${name}`);
    assert.ok(parts.some(([, pivot]) => pivot), `${id} stands still`);
    assert.ok(strike.hit >= 280 && strike.hit <= 500, id);
    assert.match(strikes, new RegExp(`\\n  ${strike.way}\\(s`), id);
    assert.match(sounds, new RegExp(`\\n  ${strike.sound}: \\(hit`), id);
    assert.equal(strike.mouth?.length, strike.way === 'pounce' ? undefined : 2, id);
    for (const name of [strike.piece, strike.mark]) if (name) assert.ok(existsSync(new URL(`art/fx/${name}.webp`, root)), `${id}: ${name}`);
  }
});
