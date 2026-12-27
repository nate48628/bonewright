import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../data/cards.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { act, chooseMove, fighters, leaveBattle, startBattle } from '../js/core/battle.js';
import { equipBest } from '../js/core/best.js';
import { newGame, openPack, setRace } from '../js/core/game.js';
import { allRaceStrength, beatenWith, foeBuild, healthScale, recordWin, rewardOf, WINS_PER_LEVEL, winsThisLevel } from '../js/core/levels.js';
import { rollPack } from '../js/core/packs.js';
import { checkSave } from '../js/core/save.js';
import { foeStrength } from '../js/core/strength.js';
import { seeded } from './helpers.js';

const races = Object.keys(RACES);
const player = (packs, seed = 7) => {
  const s = newGame(), random = seeded(seed);
  setRace(s, 'orc');
  for (let i = 0; i < packs; i++) {
    openPack(s, 'standard', { roll: (type) => rollPack(type, random) });
    s.reveal = null;
  }
  return s;
};
/** Beats everyone with every race, except the last `left` of the 25 wins. */
const clear = (s, left = 0) => {
  const all = races.flatMap((race) => OPPONENTS.map((o) => [race, o.id]));
  return all.slice(0, all.length - left).map(([race, id]) => {
    s.race = race;
    return recordWin(s, id);
  }).at(-1);
};

test('a level takes a win over every opponent with every race, and nothing less', () => {
  const s = player(5);
  assert.equal(WINS_PER_LEVEL, 25);
  for (let i = 0; i < 30; i++) recordWin(s, 'baker');
  assert.deepEqual([s.level, winsThisLevel(s), beatenWith(s, 'baker')], [1, 1, ['orc']], 'the same win counts once');
  assert.equal(clear(s, 1), false);
  assert.deepEqual([s.level, winsThisLevel(s)], [1, 24]);
  const before = allRaceStrength(s);
  assert.equal(recordWin(s, 'demon'), true);
  assert.deepEqual([s.level, winsThisLevel(s), s.beaten, s.rival], [2, 0, {}, Math.round(before)]);
});

test('only a real win counts, with the race it was won with', () => {
  const s = player(40);
  equipBest(s);
  assert.ok(startBattle(s, 'baker', 'orc'));
  while (!s.battle.result) act(s, chooseMove(s.battle, fighters(s), s.battle.turn));
  assert.equal(s.battle.result, 'won');
  assert.deepEqual(s.beaten, { orc: ['baker'] });
  leaveBattle(s);
  startBattle(s, 'countess');
  leaveBattle(s);
  assert.deepEqual(s.beaten, { orc: ['baker'] }, 'giving up does not');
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

test('both sides get the same extra health, and wins pay more', () => {
  assert.deepEqual([0, 100, 230, 460, 920].map(healthScale), [1, 1, 1, 1.4, 2]);
  const s = player(30);
  clear(s);
  startBattle(s, 'demon', 'orc');
  const { you, foe } = fighters(s), scale = healthScale(s.rival);
  assert.deepEqual([you.maxHp, foe.maxHp], [you, foe].map((f) => Math.round(f.stats.health * scale)));
  const maura = OPPONENTS.at(-1);
  assert.deepEqual(rewardOf(maura, 1), maura.reward);
  assert.deepEqual(rewardOf(maura, 3), { shards: 750, packs: { gilded: 8 } });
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
  assert.deepEqual([s.level, s.battle.level, s.battle.rival, s.shards - shards], [3, 2, rival, 625]);
  assert.equal(fighters(s).foe.maxHp, hp);
  assert.deepEqual(checkSave(structuredClone(s)), s);
});

test('saves from before there were levels start on level 1, and damaged ones are refused', () => {
  const old = player(3);
  for (const key of ['level', 'beaten', 'rival', 'passive']) delete old[key];
  startBattle(Object.assign(old, { rival: 0, level: 1 }), 'baker', 'orc');
  for (const key of ['level', 'rival']) delete old[key], delete old.battle[key];
  const s = checkSave(old);
  assert.deepEqual([s.level, s.beaten, s.rival, s.passive, s.battle?.foe], [1, {}, 0, null, 'baker']);
  for (const change of [{ level: 0 }, { level: 2 }, { rival: 300 }, { level: 2, rival: 1e9 }, { level: 2, rival: -4 }, { beaten: Object.fromEntries(races.map((r) => [r, OPPONENTS.map((o) => o.id)])) }]) {
    assert.throws(() => checkSave({ ...player(3), ...change }), /level is damaged/);
  }
  assert.deepEqual(checkSave({ ...player(3), beaten: { orc: ['baker', 'nobody', 'baker'], elf: ['demon'] } }).beaten, { orc: ['baker'] });
});
