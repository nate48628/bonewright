import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS_NEEDED, FULL_BATTLE_SHARDS, WINS_EACH } from '../data/balance.js';
import { CARDS } from '../data/cards.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { act, chooseMove, fighters, leaveBattle, startBattle } from '../js/core/battle.js';
import { equipBest } from '../js/core/best.js';
import { newGame, setRace } from '../js/core/game.js';
import { allRaceStrength, cardsNeeded, foeBuild, healthScale, levelUp, recordWin, shardsFor, timesBeaten, WINS_PER_LEVEL, winsThisLevel } from '../js/core/levels.js';
import { rollPack } from '../js/core/packs.js';
import { checkSave } from '../js/core/save.js';
import { openPacks } from '../js/core/sets.js';
import { foeStrength } from '../js/core/strength.js';
import { gift, seeded } from './helpers.js';

const races = Object.keys(RACES);
const player = (packs, seed = 7) => {
  const s = newGame(), random = seeded(seed);
  setRace(s, 'orc');
  for (let i = 0; i < packs; i++) {
    gift(s, { roll: (type) => rollPack(type, random) });
  }
  return s;
};
/** Finds cards without owning them, until this many are known. */
const find = (s, count) => {
  for (const { id } of CARDS) if (s.found.length < count && !s.found.includes(id)) s.found.push(id);
};
/** Finds the cards a level takes, and beats everyone as often as it takes, except the last `left` wins. */
const clear = (s, left = 0) => {
  find(s, cardsNeeded(s.level));
  const all = races.flatMap((race) => OPPONENTS.flatMap((o) => Array(WINS_EACH).fill([race, o.id])));
  for (const [race, id] of all.slice(0, all.length - left)) {
    s.race = race;
    recordWin(s, id);
  }
  return levelUp(s);
};

test('a level takes every win with every race, and nothing less', () => {
  const s = player(5);
  assert.equal(WINS_PER_LEVEL, 75);
  assert.deepEqual(Array.from({ length: 30 }, () => recordWin(s, 'baker')).map((last, i) => last && i + 1).filter(Boolean), [WINS_EACH], 'only one of them is the last');
  assert.deepEqual([winsThisLevel(s), timesBeaten(s, 'baker'), timesBeaten(s, 'baker', 'wizard'), timesBeaten(s, 'demon')], [WINS_EACH, WINS_EACH, 0, 0], 'more wins count for nothing');
  assert.equal(clear(s, 1), false);
  assert.deepEqual([s.level, winsThisLevel(s)], [1, 74]);
  const before = allRaceStrength(s);
  assert.equal(recordWin(s, 'demon'), true);
  assert.equal(levelUp(s), true);
  assert.deepEqual([s.level, winsThisLevel(s), s.beaten, s.rival], [2, 0, {}, Math.round(before)]);
  assert.equal(levelUp(s), false, 'once');
});

test('a level also takes different cards, and the pack that holds the last one finishes it', () => {
  assert.deepEqual([1, 2, 3, 4, 50].map(cardsNeeded), [...CARDS_NEEDED, CARDS_NEEDED.at(-1), CARDS_NEEDED.at(-1)]);
  // Never more than there are cards up to Epic, or luck alone could hold a player back for good.
  const usual = CARDS.filter((c) => !['legendary', 'mythic'].includes(c.rarity));
  assert.ok(CARDS_NEEDED.every((n, i) => n <= usual.length && n >= (CARDS_NEEDED[i - 1] ?? 0)));
  const s = newGame('orc');
  s.race = 'orc';
  find(s, CARDS_NEEDED[0] - 1);
  for (const r of races) s.beaten[r] = Object.fromEntries(OPPONENTS.map((o) => [o.id, WINS_EACH]));
  assert.equal(levelUp(s), false);
  assert.deepEqual(checkSave(structuredClone(s)), s, 'waiting for a card is a normal state');
  const [last] = CARDS.filter((c) => !s.found.includes(c.id)), known = CARDS.find((c) => s.found.includes(c.id));
  s.packs.standard = 2;
  assert.equal(openPacks(s, 'standard', { roll: () => Array(10).fill(`${known.id}@orc`) }).level, null);
  s.reveal = null;
  const reveal = openPacks(s, 'standard', { roll: () => [`${last.id}@orc`, ...Array(9).fill(`${known.id}@orc`)] });
  assert.deepEqual([reveal.level, s.level, s.beaten, s.rival > 0], [2, 2, {}, true]);
  assert.deepEqual(checkSave(structuredClone(s)), s);
});

test('a save that has done everything after the rules got easier moves on by itself', () => {
  const s = player(200);
  find(s, CARDS.length);
  for (const r of races) s.beaten[r] = Object.fromEntries(OPPONENTS.map((o) => [o.id, WINS_EACH + 4]));
  const now = checkSave(s);
  assert.deepEqual([now.level, now.beaten, now.rival], [2, {}, Math.round(allRaceStrength(s))]);
});

test('only a real win counts, with the race it was won with', () => {
  const s = player(40);
  equipBest(s);
  assert.ok(startBattle(s, 'baker', 'orc'));
  while (!s.battle.result) act(s, chooseMove(s.battle, fighters(s), s.battle.turn));
  assert.equal(s.battle.result, 'won');
  assert.deepEqual(s.beaten, { orc: { baker: 1 } });
  leaveBattle(s);
  startBattle(s, 'countess');
  leaveBattle(s);
  assert.deepEqual(s.beaten, { orc: { baker: 1 } }, 'giving up does not');
});

test('on level 1 opponents are what they always were', () => {
  for (const o of OPPONENTS) assert.deepEqual(foeBuild(o, 0), { cards: o.loadouts[0], cardLevel: o.cardLevel });
});

test('from level 2 opponents match the player, in order, and never get weaker', () => {
  let last = OPPONENTS.map((o) => foeStrength(o));
  for (const rival of [150, 260, 300, 400, 550, 700, 885, 1500]) {
    const now = OPPONENTS.map((o) => foeStrength(o, foeBuild(o, rival)));
    OPPONENTS.forEach((o, i) => {
      const target = Math.max(rival * o.share, foeStrength(o));
      assert.ok(Math.abs(now[i] / target - 1) < 0.05, `${o.name} at ${rival}: ${now[i]} for ${target}`);
      assert.ok(now[i] >= last[i], `${o.name} at ${rival} is weaker than before`);
    });
    assert.deepEqual(now, [...now].sort((a, b) => a - b));
    last = now;
  }
});

test('selling cards never makes the next level easier', () => {
  const s = player(60);
  clear(s);
  const { rival } = s;
  const poor = newGame('orc');
  Object.assign(s, { cards: poor.cards, loadout: poor.loadout, passive: null });
  clear(s);
  assert.deepEqual([s.level, s.rival], [3, rival]);
});

test('a player stays about as likely to win on every level, and fights stay as long', () => {
  // The same opponents against a small, a large and a complete collection.
  const complete = player(0);
  for (const c of CARDS) for (const race of races) complete.cards[`${c.id}@${race}`] = 5;
  for (const [name, ...players] of [['small', player(40), player(40, 8)], ['large', player(400), player(400, 8)], ['complete', complete]]) {
    let won = 0, turns = 0, count = 0;
    for (const s of players) {
      s.rival = Math.round(allRaceStrength(s));
      for (const mine of races) {
        s.race = mine;
        equipBest(s, false);
        for (const o of OPPONENTS) for (const theirs of races) {
          s.beaten = {};
          startBattle(s, o.id, theirs);
          while (!s.battle.result) {
            act(s, chooseMove(s.battle, fighters(s), s.battle.turn));
            turns++;
          }
          won += s.battle.result === 'won';
          count++;
          s.battle = null;
        }
      }
    }
    assert.ok(won / count > 0.6 && won / count < 0.92, `${name}: won ${won} of ${count}`);
    assert.ok(turns / count > 7 && turns / count < 13, `${name}: ${turns / count} turns`);
  }
});

test('both sides get the same extra health, and battles pay more shards', () => {
  assert.deepEqual([0, 100, 260, 520, 1040].map(healthScale), [1, 1, 1, 1.4, 2]);
  const s = player(30);
  clear(s);
  startBattle(s, 'demon', 'orc');
  const { you, foe } = fighters(s), scale = healthScale(s.rival);
  assert.deepEqual([you.maxHp, foe.maxHp], [you, foe].map((f) => Math.round(f.stats.health * scale)));
  for (const o of OPPONENTS) {
    assert.deepEqual([true, false].map((won) => shardsFor(o, 1, won)), [FULL_BATTLE_SHARDS + o.reward.shards, FULL_BATTLE_SHARDS]);
    for (const won of [true, false]) for (let level = 1; level < 40; level++) assert.ok(shardsFor(o, level + 1, won) > shardsFor(o, level, won));
  }
  // Losing to the strongest on purpose must never pay as well as beating the weakest.
  for (let level = 1; level < 40; level++) assert.ok(shardsFor(OPPONENTS.at(-1), level, false) * 2 <= shardsFor(OPPONENTS[0], level, true));
  assert.deepEqual([true, false].map((won) => shardsFor(OPPONENTS.at(-1), 3, won)), [42, 7]);
});

test('the last win of a level keeps its fight as it was, also after closing the game', () => {
  const s = player(120);
  clear(s);
  clear(s, 1);
  s.race = races.at(-1);
  equipBest(s, false);
  const rival = s.rival;
  startBattle(s, 'demon', RACES[s.race].beats);
  const hp = fighters(s).foe.maxHp, shards = s.shards;
  s.battle.hp.foe = 1;
  s.battle.turn = 'you';
  act(s, 0);
  assert.deepEqual([s.level, s.battle.level, s.battle.rival, s.battle.before, s.shards - shards], [3, 2, rival, WINS_EACH - 1, 36]);
  assert.equal(fighters(s).foe.maxHp, hp);
  assert.deepEqual(checkSave(structuredClone(s)), s);
});

test('saves from before there were levels start on level 1, and damaged ones are refused', () => {
  const old = player(3);
  startBattle(old, 'baker', 'orc');
  old.version = 2;
  for (const key of ['level', 'beaten', 'rival', 'passive', 'sets']) delete old[key];
  for (const key of ['level', 'rival', 'before']) delete old.battle[key];
  const s = checkSave(old);
  assert.deepEqual([s.level, s.beaten, s.rival, s.passive, s.battle?.foe], [1, {}, 0, null, 'baker']);
  for (const change of [{ level: 0 }, { level: 2 }, { rival: 300 }, { level: 2, rival: 1e9 }, { level: 2, rival: -4 }, { beaten: { orc: { baker: -1 } } }, { beaten: { orc: { baker: 1.5 } } }, { beaten: { orc: { baker: '1' } } }]) {
    assert.throws(() => checkSave({ ...player(3), ...change }), /level is damaged/);
  }
  assert.deepEqual(checkSave({ ...player(3), beaten: { orc: { baker: 2, nobody: 3, demon: 0, fighter: 99 }, elf: { demon: 1 }, knight: {} } }).beaten, { orc: { baker: 2, fighter: WINS_EACH } });
});
