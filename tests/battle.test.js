import test from 'node:test';
import assert from 'node:assert/strict';
import { CRIT_CHANCE, CRIT_DAMAGE, FULL_BATTLE_SHARDS, WINS_EACH } from '../data/balance.js';
import { EFFECTS, SHARE_OF_HIT } from '../data/effects.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { act, chooseMove, damageOf, effectOf, fighters, leaveBattle, startBattle, statsNow } from '../js/core/battle.js';
import { foeFighter, foeLoadout } from '../js/core/fighter.js';
import { cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { equip, newGame, packCount, setRace } from '../js/core/game.js';
import { checkSave, load, SAVE_KEY, store } from '../js/core/save.js';
import { memoryStorage } from './helpers.js';

const begin = (foe = 'baker', race = 'knight', theirs = 'knight') => {
  const s = newGame();
  setRace(s, race);
  assert.equal(startBattle(s, foe, theirs), true);
  return s;
};
/** Never a critical hit, for tests that need the plain damage. */
const plainly = () => 1;
/** Plays a whole fight, both sides choosing as an opponent would. */
const finish = (s, each = () => {}) => {
  for (let i = 0; i < 500 && !s.battle.result; i++) {
    assert.ok(act(s, chooseMove(s.battle, fighters(s), s.battle.turn), plainly));
    each(s);
  }
  assert.ok(s.battle.result);
  return s;
};

test('damage follows the published formula', () => {
  const s = begin('baker', 'orc', 'succubus');
  const all = fighters(s);
  all.you.stats.attack = 50;
  all.foe.stats.defense = 25;
  const hit = (power) => damageOf(s.battle, all, 'you', { power });
  assert.equal(hit(40), 60); // 40 x 1.25 x 1.5 x 100/125
  all.foe.race = 'wizard';
  assert.equal(hit(40), 38); // 40 x 0.8 x 1.5 x 0.8 = 38.4
  all.foe.race = 'orc';
  assert.equal(hit(40), 48);
  // A Legendary part doubles its abilities, and a matching race adds 20%.
  const t = newGame();
  setRace(t, 'orc');
  t.cards[keyFor('hollow-king', 'knight')] = 1;
  equip(t, keyFor('hollow-king', 'knight'));
  startBattle(t, 'baker');
  assert.equal(fighters(t).you.moves[0].power, 33.6); // 14 x 1.2 x 2
});

test('the damage shown is the damage dealt, and cooldowns hold', () => {
  const s = begin();
  let turns = 0;
  while (!s.battle.result && turns++ < 200) {
    const { battle } = s, all = fighters(s), side = battle.turn, to = side === 'you' ? 'foe' : 'you';
    const open = all[side].moves.map((_, i) => i).filter((i) => !battle.wait[side][i]);
    assert.ok(open.includes(all[side].moves.length - 1), 'the basic attack is always ready');
    for (const i of all[side].moves.keys()) if (!open.includes(i)) assert.equal(act(structuredClone(s), i), false);
    const pick = open[turns % open.length];
    const expected = Math.min(battle.hp[to], damageOf(battle, all, side, all[side].moves[pick]));
    const events = act(s, pick, plainly);
    assert.equal(events[0].amount, expected);
    assert.equal(s.battle.wait[side][pick], all[side].moves[pick].cooldown);
  }
  assert.ok(s.battle.result);
  assert.equal(act(s, 0), false, 'nothing happens after the end');
});

test('a critical hit deals half as much again, as often as the limb allows, for both sides', () => {
  const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  assert.deepEqual(rarities.map((r) => CRIT_CHANCE[r]), [...rarities.map((r) => CRIT_CHANCE[r])].sort((a, b) => a - b), 'rarer limbs have a higher chance');
  assert.ok(CRIT_CHANCE.legendary <= 0.05, 'and it stays rare');
  const s = begin('demon');
  s.cards[keyFor('hollow-king', 'knight')] = 1;
  equip(s, keyFor('hollow-king', 'knight'));
  for (const side of ['you', 'foe']) {
    for (const [i, move] of fighters(s)[side].moves.entries()) {
      const loadout = side === 'you' ? s.loadout : foeLoadout(OPPONENTS.find((o) => o.id === 'demon'), 'knight');
      assert.equal(move.crit, CRIT_CHANCE[cardOf(loadout[move.slot].part).rarity]);
      const hit = (random) => {
        const t = structuredClone(s);
        t.battle.turn = side;
        return act(t, i, random)[0];
      };
      const plain = hit(() => move.crit), lucky = hit(() => move.crit - 1e-9);
      assert.deepEqual([plain.critical, lucky.critical], [false, true]);
      assert.equal(lucky.amount, Math.round(plain.amount * CRIT_DAMAGE));
    }
  }
});

test('critical hits are left to the secure generator, and do not come in every fight', () => {
  let hits = 0, critical = 0;
  for (let n = 0; n < 400; n++) {
    const s = begin('baker', 'orc', 'orc');
    while (!s.battle.result) {
      critical += act(s, chooseMove(s.battle, fighters(s), s.battle.turn))[0].critical;
      hits++;
    }
  }
  const p = CRIT_CHANCE.common;
  assert.ok(Math.abs(critical - hits * p) < 5 * Math.sqrt(hits * p), `${critical} of ${hits}`);
});

test('the faster side goes first each round, and the player wins ties', () => {
  const s = begin();
  const speed = (you, foe) => {
    const t = structuredClone(s);
    t.battle = null;
    startBattle(t, 'baker');
    const all = fighters(t);
    t.battle.effects.you = [{ type: 'slow', amount: all.you.stats.speed - you, turns: 9 }];
    t.battle.effects.foe = [{ type: 'slow', amount: all.foe.stats.speed - foe, turns: 9 }];
    t.battle.turn = 'you';
    t.battle.second = true;
    const last = fighters(t).you.moves.length - 1;
    act(t, last);
    return t.battle.turn;
  };
  assert.equal(speed(5, 4), 'you');
  assert.equal(speed(4, 5), 'foe');
  assert.equal(speed(5, 5), 'you');
});

test('every effect does what its card says, for as long as it says', () => {
  for (const type of Object.keys(EFFECTS)) {
    const s = begin();
    s.battle.turn = 'you';
    s.battle.hp.you = 50;
    // Give the first ability this effect by using a card that has it.
    const card = [...OPPONENTS.flatMap((o) => Object.values(o.loadouts[0]).flat()), 'old-curse', 'tin-bell', 'cold-stare', 'grave-dirt', 'worm-bite'].map(cardOf).find((c) => c.effect?.[0] === type);
    const slot = card.slots[0];
    s.cards[keyFor(card.id, 'knight')] = 1;
    s.loadout[slot].abilities = [keyFor(card.id, 'knight'), null];
    const index = fighters(s).you.moves.findIndex((m) => m.name === card.name);
    s.battle.wait.you = fighters(s).you.moves.map(() => 0);
    const [, written, turns] = card.effect;
    const plain = statsNow(s.battle, fighters(s), 'foe'), mine = statsNow(s.battle, fighters(s), 'you');
    const events = act(s, index, plainly);
    // What a card gives as a percentage is a share of the damage it dealt.
    const amount = SHARE_OF_HIT.includes(type) ? Math.round((events[0].amount * written) / 100) : written;
    if (type === 'heal') {
      assert.deepEqual(events[1], { type: 'heal', to: 'you', amount });
      assert.equal(s.battle.hp.you, 50 + amount);
      continue;
    }
    assert.deepEqual(events[1], { type: 'effect', to: type === 'guard' ? 'you' : 'foe', effect: type, amount });
    let ticks = 0, helped = 0;
    for (let i = 0; i < 12; i++) {
      const all = fighters(s), side = s.battle.turn;
      const foe = statsNow(s.battle, all, 'foe'), you = statsNow(s.battle, all, 'you');
      if (type === 'weaken' && side === 'foe' && foe.attack < plain.attack) helped++;
      if (type === 'guard' && side === 'foe' && you.defense === mine.defense + amount) helped++;
      if (type === 'sunder' && side === 'you' && foe.defense < plain.defense) helped++;
      if (type === 'slow' && side === 'you' && foe.speed < plain.speed) helped++;
      s.battle.hp = { you: 200, foe: 200 };
      for (const e of act(s, all[side].moves.length - 1)) if (e.type === type) [ticks, helped] = [ticks + e.amount, helped + 1];
    }
    assert.equal(helped, turns, `${type} helps for ${turns} turns`);
    if (['poison', 'burn', 'bleed'].includes(type)) assert.equal(ticks, amount, type);
    assert.deepEqual(s.battle.effects, { you: [], foe: [] });
  }
});

test('poison, burns, bleeding and healing grow with the hit, and are what the button shows', () => {
  for (const id of ['worm-bite', 'candle-burn', 'hungry-rat', 'bitter-broth']) {
    const { slots, effect: [type, share] } = cardOf(id), [slot] = slots, key = keyFor(id, 'knight');
    const use = ({ part, level = 1, random = plainly }) => {
      const s = newGame('knight');
      s.race = 'knight';
      s.cards[key] = level;
      if (part) {
        s.cards[keyFor(part, 'knight')] = 1;
        equip(s, keyFor(part, 'knight'));
      }
      for (const other of Object.values(s.loadout)) other.abilities = other.abilities.map((k) => (k === key ? null : k));
      s.loadout[slot].abilities = [key, null];
      startBattle(s, 'baker', 'knight'); // little defense, so rounding hides nothing
      Object.assign(s.battle, { turn: 'you', hp: { ...s.battle.hp, you: 1 } });
      const all = fighters(s), i = all.you.moves.findIndex((m) => m.key === key);
      const shown = effectOf(all.you.moves[i], damageOf(s.battle, all, 'you', all.you.moves[i]));
      const [hit, caused] = act(s, i, random);
      assert.equal(caused.amount, Math.round((hit.amount * share) / 100), `${id}: the share its card gives`);
      return { shown, caused: caused.amount };
    };
    const plain = use({});
    assert.deepEqual(plain.shown.slice(0, 2), [type, plain.caused]);
    const part = { head: 'hollow-king', torso: 'burning-reliquary', arms: 'hands-of-the-maker', legs: 'worldstrider' }[slot];
    assert.ok(use({ part }).caused > plain.caused * 1.8, `${id} on a Legendary part`);
    assert.ok(use({ level: 5 }).caused > plain.caused, `${id} at level 5`);
    assert.ok(use({ random: () => 0 }).caused > plain.caused, `${id} with a critical hit`);
  }
});

test('the same effect does not stack', () => {
  const s = begin();
  s.battle.turn = 'you';
  s.battle.effects.foe = [{ type: 'bleed', amount: 30, turns: 3 }];
  const rat = fighters(s).you.moves.findIndex((m) => m.name === 'Hungry Rat');
  act(s, rat);
  assert.deepEqual(s.battle.effects.foe, [{ type: 'bleed', amount: 30, turns: 3 }], 'the stronger one stays');
});

test('every battle fought to the end pays once, a win more, and giving up nothing', () => {
  for (const [foe, result] of [['demon', 'lost'], ['oracle', 'won']]) {
    const s = begin(foe);
    const { reward } = OPPONENTS.find((o) => o.id === foe);
    const before = s.shards;
    s.battle.hp[result === 'won' ? 'foe' : 'you'] = 1;
    s.battle.turn = result === 'won' ? 'you' : 'foe';
    act(s, 0);
    assert.equal(s.battle.result, result);
    assert.equal(s.shards - before, FULL_BATTLE_SHARDS + (result === 'won' ? reward.shards : 0));
    assert.equal(packCount(s), 0, 'packs only come with the last win');
    assert.deepEqual(s.wins, result === 'won' ? { [foe]: 1 } : {});
    const paid = structuredClone(s);
    assert.equal(act(s, 0), false);
    assert.equal(startBattle(s, foe), false, 'the result has to be closed first');
    assert.deepEqual(s, paid);
    assert.equal(leaveBattle(s), true);
    assert.deepEqual(s, { ...paid, battle: null });
  }
  const s = begin('baker', 'orc', 'archer'), before = s.shards;
  leaveBattle(s);
  assert.deepEqual([s.shards, s.battle], [before, null], 'giving up pays nothing');
});

test('the last win that counts with a race pays the packs, once on each level and for each race', () => {
  const beat = (s, foe) => {
    startBattle(s, foe, 'orc');
    const { before } = s.battle, had = structuredClone(s.packs);
    s.battle.hp.foe = 1;
    s.battle.turn = 'you';
    act(s, 0);
    assert.equal(s.battle.result, 'won');
    assert.deepEqual(checkSave(structuredClone(s)), s);
    leaveBattle(s);
    return [before, Object.fromEntries(Object.entries(s.packs).map(([t, n]) => [t, n - had[t]]).filter(([, n]) => n))];
  };
  for (const { id, reward } of OPPONENTS) {
    const s = newGame('knight');
    s.race = 'knight';
    for (const _ of [1, 2]) {
      for (let i = 1; i <= WINS_EACH + 2; i++) assert.deepEqual(beat(s, id), [Math.min(i - 1, WINS_EACH), i === WINS_EACH ? reward.packs : {}], `${id}, win ${i} as ${s.race}`);
      s.race = 'wizard';
    }
    assert.deepEqual(s.beaten, { knight: { [id]: WINS_EACH }, wizard: { [id]: WINS_EACH } });
  }
});

test('opponents have the promised number of cards for their race', () => {
  for (const o of OPPONENTS) for (const race of Object.keys(RACES)) for (const cards of o.loadouts) {
    const keys = Object.values(foeLoadout(o, race, cards)).flatMap((x) => [x.part, ...x.abilities]);
    assert.equal(keys.filter((key) => raceOf(key) === race).length, o.attuned, `${o.id} ${race}`);
    assert.ok(keys.every((key) => !['legendary', 'mythic'].includes(cardOf(key).rarity)));
  }
});

test('an opponent’s race is drawn as the fight starts, and nothing gives it away before', () => {
  for (const o of OPPONENTS) {
    const seen = new Set(), stats = new Set();
    for (let i = 0; i < 120; i++) {
      const s = newGame();
      setRace(s, 'orc');
      assert.doesNotMatch(JSON.stringify(s), /foeRace/);
      startBattle(s, o.id);
      assert.equal(checkSave(structuredClone(s)).battle.race, s.battle.race, 'closing the game keeps it');
      seen.add(s.battle.race);
    }
    assert.equal(seen.size, 5, o.id);
    for (const race of Object.keys(RACES)) {
      const { stats: now, moves } = foeFighter(o, race);
      stats.add(JSON.stringify([now, moves.map((m) => m.power)]));
    }
    assert.equal(stats.size, 1, `${o.id} has the same stats as any race`);
  }
});

test('a fight survives closing the game after any turn', () => {
  const s = begin();
  const storage = memoryStorage();
  finish(s, () => {
    store(storage, SAVE_KEY, s);
    const { state, problem } = load(storage, SAVE_KEY);
    assert.equal(problem, null);
    assert.deepEqual(state, s);
  });
});

test('a damaged fight is dropped and the rest of the game kept', () => {
  const ok = begin();
  for (const spoil of [(b) => (b.hp.you = 9999), (b) => (b.hp.foe = 0), (b) => b.wait.you.pop(), (b) => (b.foe = 'x'), (b) => (b.race = 'constructor'), (b) => (b.effects.you = [{ type: 'toString', amount: 1, turns: 1 }]), (b) => (b.result = 'won'), (b) => delete b.hp]) {
    const s = structuredClone(ok);
    spoil(s.battle);
    assert.deepEqual(checkSave(s), { ...ok, battle: null });
  }
});

test('new players can beat the first opponent', () => {
  // Even race, both sides played by the same simple rules.
  assert.equal(finish(begin('baker', 'orc', 'orc')).battle.result, 'won');
});

test('a new player who only taps the biggest number beats the first opponent', () => {
  for (const [you, foe] of [['knight', 'knight'], ['knight', 'archer'], ['orc', 'knight']]) {
    const s = newGame();
    setRace(s, you);
    startBattle(s, 'baker', foe);
    while (!s.battle.result) {
      const all = fighters(s), side = s.battle.turn;
      const damage = all[side].moves.map((m, i) => (s.battle.wait[side][i] ? -1 : damageOf(s.battle, all, side, m)));
      act(s, side === 'you' ? damage.indexOf(Math.max(...damage)) : chooseMove(s.battle, all), plainly);
    }
    assert.equal(s.battle.result, 'won', `${you} against ${foe}`);
  }
});

test('a strong build with no Legendaries beats the last opponent', () => {
  const s = newGame();
  setRace(s, 'orc');
  const build = {
    head: ['jester-of-ruin', 'raven-eclipse', 'moonlit-maw'], torso: ['candle-choir', 'sapphire-wyrm', 'midnight-hourglass'],
    arms: ['puppeteers-hands', 'soul-harvest', 'crimson-grimoire'], legs: ['widows-legs', 'widows-web', 'drowned-anchor'],
  };
  for (const [slot, ids] of Object.entries(build)) {
    const [part, ...abilities] = ids.map((id) => keyFor(id, 'orc'));
    for (const key of [part, ...abilities]) s.cards[key] = 2;
    s.loadout[slot] = { part, abilities };
  }
  startBattle(s, 'demon', 'orc');
  assert.equal(finish(s).battle.result, 'won');
});
