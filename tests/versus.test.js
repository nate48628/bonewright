import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../js/core/game.js';
import { yourStrength } from '../js/core/strength.js';
import { CODE_LENGTH, findCode, newCode, packPlayer, readPage, readPlayer, sharedRoll, showCode, startVersus, tidyName } from '../js/core/versus.js';

const player = (race, name) => packPlayer({ ...newGame(race), race }, name);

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
  assert.deepEqual(Object.keys(data).sort(), ['cards', 'cheer', 'companion', 'loadout', 'name', 'passive', 'race', 'seed']);
  assert.ok(text.length < 2500);
  const read = readPlayer(text);
  assert.equal(read.race, 'wizard');
  assert.deepEqual(read.loadout, state.loadout);
  assert.equal(read.strength, yourStrength(state));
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

test('a page with anything unexpected in it is refused', () => {
  const page = { id: '0123456789abcdef', seq: 3, side: 'host', v: '1.0.0', at: 1, guest: null, gone: false, games: [{ n: 1, player: player('knight', 'Ann'), moves: [0, 4], end: false }], seen: { fedcba9876543210: 2, 'not an id': 5 } };
  const read = readPage({ ...page, extra: 1 });
  assert.deepEqual(read, { ...page, seen: { fedcba9876543210: 2 } });
  const bad = [{ id: 'x' }, { seq: -1 }, { seq: 1.5 }, { side: 'both' }, { v: 1 }, { at: '1' }, { guest: 5 }, { gone: 1 }, { games: {} }, { games: [page.games[0], page.games[0], page.games[0]] }, { games: [{ ...page.games[0], moves: ['0'] }] }, { games: [{ ...page.games[0], player: 'x'.repeat(3001) }] }];
  for (const change of bad) assert.throws(() => readPage({ ...page, ...change }), JSON.stringify(change).slice(0, 80));
  assert.throws(() => readPage(null));
});
