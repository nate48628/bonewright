import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../js/core/game.js';
import { CODE_LENGTH, findCode, newCode, packPlayer, readPlayer, sharedRoll, showCode, startVersus, tidyName, viewOf } from '../js/core/versus.js';
import { place } from '../js/online/relay.js';
import { Match } from '../js/online/match.js';
import { GAME } from '../data/theme.js';

const player = (race, name) => packPlayer({ ...newGame(race), race }, name);
const wait = () => new Promise((done) => setImmediate(done));

/** The database, kept in memory, with the rule that nothing is written twice. */
function memory() {
  let tree = null;
  const watchers = new Set();
  const at = (path) => path.split('/').reduce((t, k) => t?.[k] ?? null, tree);
  const tell = () => watchers.forEach(([path, onTree]) => onTree(at(path)));
  return {
    get: async (path) => at(path),
    put: async (path, value) => {
      if (at(path) !== null) return false;
      tree = place(tree, path, value.host ? { ...value, at: Date.now() } : value);
      tell();
      return true;
    },
    remove: async (path) => {
      tree = place(tree, path, null);
      tell();
      return true;
    },
    watch(path, onTree) {
      const entry = [path, onTree];
      watchers.add(entry);
      onTree(at(path));
      return () => watchers.delete(entry);
    },
  };
}
async function twoPlayers(relay = memory()) {
  const host = await Match.host(relay, player('knight', 'Ann')), guest = await Match.join(relay, host.code, player('orc', 'Bo'));
  host.open(() => {});
  guest.open(() => {});
  return { relay, host, guest };
}
const ready = (battle) => battle.wait.you.findIndex((w) => !w);

test('an invite code is found in whatever somebody pastes', () => {
  for (let i = 0; i < 50; i++) {
    const code = newCode();
    assert.equal(code.length, CODE_LENGTH);
    for (const text of [code, showCode(code), ` ${showCode(code).toLowerCase()} `, `Fight me! Code: ${showCode(code)}\nhttps://example.com/game/#join=${code}`]) assert.equal(findCode(text), code);
  }
  for (const text of ['', 'hello', 'ABCD-234', 'ABCD-23456', 'ABCD-1234', 'ABCD-O234']) assert.equal(findCode(text), null, text);
});

test('names are short and have no surprises in them', () => {
  assert.equal(tidyName('  Ann \n the\tGreat '), 'Ann the Great');
  assert.equal(tidyName('x'.repeat(99)).length, 16);
  for (const name of ['', '   ', null, undefined, '\u202e']) assert.equal(tidyName(name), 'Player');
});

test('a player sent to another phone arrives whole, and nothing else is sent', () => {
  const state = { ...newGame('wizard'), race: 'wizard', shards: 777 };
  const text = packPlayer(state, 'Ann'), data = JSON.parse(text);
  assert.deepEqual(Object.keys(data).sort(), ['cards', 'cheer', 'loadout', 'name', 'passive', 'race', 'seed']);
  assert.ok(text.length < 2500);
  const read = readPlayer(text);
  assert.equal(read.race, 'wizard');
  assert.deepEqual(read.loadout, state.loadout);
  assert.equal(read.strength, 100);
});

test('a player that was tampered with is refused', () => {
  const change = (f) => {
    const data = JSON.parse(player('knight', 'Ann'));
    f(data);
    return JSON.stringify(data);
  };
  assert.throws(() => readPlayer('not a player'));
  assert.throws(() => readPlayer(change((d) => (d.race = 'dragon'))));
  assert.throws(() => readPlayer(change((d) => (d.seed = 'mine'))));
  assert.throws(() => readPlayer(change((d) => (d.loadout.head.part = 'sword-of-doom@knight'))));
  assert.throws(() => readPlayer(change((d) => (d.cards[d.loadout.head.part] = 99))));
  assert.equal(readPlayer(change((d) => (d.cheer = '<b>'))).cheer, null);
});

test('rolls are shared, even, and different each turn', () => {
  const rolls = Array.from({ length: 20000 }, (_, i) => sharedRoll('0123456789abcdef', i));
  assert.equal(rolls[7], sharedRoll('0123456789abcdef', 7));
  assert.ok(rolls.every((r) => r >= 0 && r < 1));
  assert.ok(Math.abs(rolls.reduce((a, b) => a + b) / rolls.length - 0.5) < 0.01);
  assert.ok(Math.abs(rolls.filter((r) => r < 0.02).length / rolls.length - 0.02) < 0.004);
});

test('ties in speed are settled by lot, not by who made the invite', () => {
  let first = 0;
  for (let i = 0; i < 300; i++) if (startVersus(readPlayer(player('knight', 'A')), readPlayer(player('knight', 'B'))).battle.turn === 'you') first++;
  assert.ok(first > 100 && first < 200, String(first));
});

test('two phones play a whole fight and always agree', async () => {
  for (let i = 0; i < 10; i++) {
    const { host, guest } = await twoPlayers();
    for (let turn = 0; !host.battle.result; turn++) {
      assert.ok(turn < 200);
      const [now, other] = host.battle.turn === 'you' ? [host, guest] : [guest, host];
      assert.equal(other.battle.turn, 'foe');
      const theirs = other.theirs(), mine = await now.play(ready(now.battle)), seen = await theirs;
      assert.equal(mine.index, seen.index);
      assert.equal(mine.events.length, seen.events.length);
      assert.deepEqual(host.battle, viewOf(guest.battle, false));
    }
    assert.notEqual(host.battle.result, guest.battle.result);
  }
});

test('a phone that was closed catches up, and a move cannot be changed', async () => {
  const { relay, host, guest } = await twoPlayers();
  for (let i = 0; i < 5; i++) {
    const [now, other] = host.battle.turn === 'you' ? [host, guest] : [guest, host];
    const theirs = other.theirs();
    await now.play(ready(now.battle));
    await theirs;
  }
  const again = new Match(relay, guest.code, 'guest');
  again.open(() => {});
  assert.deepEqual(again.battle, guest.battle);
  assert.equal(await relay.put(`rooms/${host.code}/turns/t002`, 0), false);
});

test('an invite is for one other player', async () => {
  const { relay, host } = await twoPlayers();
  await assert.rejects(Match.look(relay, host.code), /already joined/);
  await assert.rejects(Match.join(relay, host.code, player('orc', 'Cy')), /already joined/);
  await assert.rejects(Match.look(relay, newCode()), /no fight/);
  const old = await Match.host(relay, player('orc', 'Di'));
  await relay.remove(`rooms/${old.code}`);
  await assert.rejects(Match.look(relay, old.code), /cancelled/);
});

test('another version, an old invite and a damaged one are explained', async () => {
  const room = { v: GAME.version, at: Date.now(), host: player('knight', 'Ann') };
  const look = (changes) => Match.look({ get: async () => ({ ...room, ...changes }) }, 'ABCD2345');
  assert.equal((await look({})).name, 'Ann');
  await assert.rejects(look({ v: '0.0.1' }), /same version/);
  await assert.rejects(look({ at: Date.now() - 25 * 3_600_000 }), /too old/);
  await assert.rejects(look({ host: '{}' }), /damaged/);
});

test('giving up ends the fight for both, also while the other is waiting', async () => {
  const { host, guest } = await twoPlayers();
  const [now, other] = host.battle.turn === 'you' ? [host, guest] : [guest, host];
  const theirs = other.theirs();
  await now.giveUp();
  assert.equal(await theirs, null);
  assert.equal(now.battle.result, 'lost');
  assert.equal(other.battle.result, 'won');
  assert.equal(other.gaveUp, 'foe');
});

test('a move that breaks the rules stops the fight', async () => {
  const { relay, host, guest } = await twoPlayers();
  const other = host.battle.turn === 'you' ? guest : host;
  const theirs = other.theirs();
  await relay.put(`rooms/${host.code}/turns/t000`, 8);
  assert.ok(!(await theirs));
  assert.match(other.problem, /no longer agree/);
  await wait();
});

test('changes in the stream are put in the right place', () => {
  let tree = place(null, '/', { host: 'a' });
  tree = place(tree, '/turns/t000', 3);
  assert.deepEqual(tree, { host: 'a', turns: { t000: 3 } });
  tree = place(tree, '/turns/t000', null);
  assert.deepEqual(tree, { host: 'a' });
  assert.equal(place(tree, '/', null), null);
});
