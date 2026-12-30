// Fights over the internet, against stand-ins for the message servers (tests/servers.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MQTT } from '../data/online.js';
import { newCode, viewOf } from '../js/core/versus.js';
import { Match } from '../js/online/match.js';
import { MqttLine } from '../js/online/mqtt.js';
import { createSigner, NostrLine } from '../js/online/nostr.js';
import { lockOf, Room, serversFor } from '../js/online/room.js';
import { createKey, hex } from '../js/online/sign.js';
import { complaints, internet, keeping, MqttServer, NostrServer, player, sleep, until } from './servers.js';

const open = [];
/** A phone in a fight, and what its storage holds. */
function phone(start) {
  const match = new Match(start), seen = { ready: 0, saved: null };
  Object.assign(match, { seen });
  open.push(match);
  match.open({ onSave: () => match.mine && (seen.saved = JSON.stringify(match.saved)), onReady: () => seen.ready++ });
  return match;
}
const reopen = (match) => {
  match.release();
  return phone(JSON.parse(match.seen.saved));
};
test.afterEach(() => open.splice(0).forEach((m) => m.release()));

async function twoPlayers() {
  const host = phone({ side: 'host' });
  host.join(player('knight', 'Ann'));
  const guest = phone({ side: 'guest', code: host.code });
  await until(() => guest.phase === 'invited', 'the invite is found');
  assert.equal(guest.opponent.name, 'Ann');
  guest.join(player('orc', 'Bo'));
  await until(() => host.fight && guest.fight, 'the fight begins');
  return { host, guest };
}
const turns = ({ host, guest }) => (host.battle.turn === 'you' ? [host, guest] : [guest, host]);
const ready = (battle) => battle.wait.you.findIndex((w) => !w);
async function playOn(both, most = 300) {
  for (let i = 0; i < most && !both.host.battle.result; i++) {
    const [now, other] = turns(both), theirs = other.theirs(), mine = now.play(ready(now.battle)), shown = await theirs;
    assert.equal(mine.index, shown.index);
    assert.equal(mine.events.length, shown.events.length);
    assert.deepEqual(both.host.battle, viewOf(both.guest.battle, false));
  }
}

test('two phones play a whole fight and always agree', async () => {
  const servers = internet(), both = await twoPlayers();
  await playOn(both);
  assert.notEqual(both.host.battle.result, both.guest.battle.result);
  assert.deepEqual([both.host.seen.ready, both.guest.seen.ready], [1, 1]);
  assert.deepEqual(complaints(servers), []);
});

test('one working server is enough, whichever it is', async () => {
  for (const Kind of [MqttServer, NostrServer]) {
    const servers = internet();
    const code = newCode(), chosen = serversFor(code).map(([url]) => new URL(url).host).filter((host) => servers.get(host) instanceof Kind);
    for (const [host, server] of servers) server.down = host !== chosen[0];
    const host = phone({ side: 'host', code });
    host.join(player('knight', 'Ann'));
    const guest = phone({ side: 'guest', code });
    await until(() => guest.phase === 'invited', 'the invite is found');
    guest.join(player('orc', 'Bo'));
    await until(() => host.fight && guest.fight, 'the fight begins');
    await playOn({ host, guest });
    assert.ok(host.battle.result);
    assert.ok(host.online && guest.online);
    assert.deepEqual(complaints(servers), []);
    for (const m of [host, guest]) m.release();
  }
});

test('servers that keep nothing are enough while both games are open', async () => {
  const servers = internet((host, i) => (i < MQTT.length ? new MqttServer({ keeps: false }) : new NostrServer({ keeps: false })));
  const both = await twoPlayers();
  await playOn(both, 6);
  assert.deepEqual(complaints(servers), []);
});

test('an invite can be opened and accepted while the other game is closed, but nobody fights alone', async () => {
  const servers = internet();
  let host = phone({ side: 'host' });
  host.join(player('knight', 'Ann'));
  // The one with a password only speaks version 4, which cannot forget, so it is never asked to keep anything.
  const { length } = serversFor(host.code).filter(([url]) => !new URL(url).username);
  await until(() => keeping(servers) === length, 'the invite is sent');
  host.release();
  const guest = phone({ side: 'guest', code: host.code });
  await until(() => guest.phase === 'invited', 'the invite is found');
  guest.join(player('orc', 'Bo'));
  await until(() => keeping(servers, 2) === length, 'the answer is sent');
  assert.equal(guest.phase, 'waiting');
  guest.release();
  host = phone(JSON.parse(host.seen.saved));
  await until(() => host.opponent, 'the answer is found');
  assert.equal(host.opponent.name, 'Bo');
  await sleep(300);
  assert.equal(host.phase, 'waiting', 'the friend is not there now');
  const back = phone(JSON.parse(guest.seen.saved));
  await until(() => host.fight && back.fight, 'both are there');
  assert.deepEqual(host.battle, viewOf(back.battle, false));
});

test('a phone that was closed goes on where it was, and is shown what it missed', async () => {
  internet();
  const both = await twoPlayers();
  await playOn(both, 6);
  while (both.host.battle.turn !== 'you') await playOn(both, 1);
  both.guest.release();
  const { wait } = both.host.battle, mine = both.host.play(ready({ wait }));
  await sleep(150);
  const guest = reopen(both.guest);
  assert.ok(guest.fight, 'the fight is there at once');
  const shown = [];
  while (guest.battle.turn === 'foe') shown.push(await guest.theirs());
  assert.equal(shown.at(-1).index, mine.index);
  both.guest = guest;
  assert.deepEqual(both.host.battle, viewOf(guest.battle, false));
  await playOn(both);
  assert.ok(guest.battle.result);
});

test('moves made without a connection arrive once it is back', async () => {
  const servers = internet(), both = await twoPlayers();
  for (const server of servers.values()) {
    server.down = true;
    server.cut();
  }
  await until(() => !both.host.online && !both.guest.online, 'the connection is lost');
  const [now, other] = turns(both), theirs = other.theirs(), mine = now.play(ready(now.battle));
  assert.ok(mine);
  for (const server of servers.values()) server.down = false;
  assert.equal((await theirs).index, mine.index);
  await until(() => both.host.online && both.guest.online, 'both are back');
  assert.deepEqual(both.host.battle, viewOf(both.guest.battle, false));
});

test('an invite is for one other player', async () => {
  internet();
  const host = phone({ side: 'host' });
  host.join(player('knight', 'Ann'));
  const guests = ['Bo', 'Cy'].map(() => phone({ side: 'guest', code: host.code }));
  await until(() => guests.every((g) => g.phase === 'invited'), 'both find the invite');
  guests.forEach((g, i) => g.join(player('orc', ['Bo', 'Cy'][i])));
  await until(() => host.fight && guests.some((g) => g.fight) && guests.some((g) => g.problem), 'one is in and one is told');
  const [late] = guests.filter((g) => !g.fight);
  assert.match(late.problem, /already joined/);
  const third = phone({ side: 'guest', code: host.code });
  await until(() => third.problem, 'a third one is told');
  assert.match(third.problem, /already joined/);
});

test('whoever only looks, however often, does not keep the friend out', async () => {
  internet();
  const host = phone({ side: 'host' });
  host.join(player('knight', 'Ann'));
  for (let i = 0; i < 15; i++) {
    const looker = phone({ side: 'guest', code: host.code });
    await until(() => looker.phase === 'invited', 'the invite is found');
    looker.quit();
  }
  assert.equal(host.phase, 'waiting');
  assert.equal(host.opponent, null);
  const guest = phone({ side: 'guest', code: host.code });
  await until(() => guest.phase === 'invited', 'the invite is found');
  guest.join(player('orc', 'Bo'));
  await until(() => host.fight && guest.fight, 'the fight begins');
});

test('cancelled, old, and from another version: the friend is told why', async () => {
  internet();
  const invite = async (change, wait = 0) => {
    const host = phone({ side: 'host' });
    change(host);
    host.join(player('knight', 'Ann'));
    await until(() => host.room.lines.some((l) => l.ready), 'it is sent');
    await sleep(200 + wait);
    return host;
  };
  const look = async (code) => {
    const guest = phone({ side: 'guest', code });
    await until(() => guest.problem, 'there is a reason');
    return guest.problem;
  };
  const cancelled = await invite(() => {});
  cancelled.quit();
  assert.match(await look(cancelled.code), /cancelled/);
  assert.match(await look((await invite((h) => (h.page.at -= 25 * 3_600_000))).code), /too old/);
  assert.match(await look((await invite((h) => (h.page.v = '0.0.1'))).code), /same version/);
  const damaged = await invite((h) => (h.join = () => {
    h.page.games = [{ n: 1, player: '{}', moves: [], end: false }];
    h.change(true);
  }));
  assert.match(await look(damaged.code), /damaged/);
});

test('giving up ends the fight for both, also while the other is waiting', async () => {
  internet();
  const both = await twoPlayers(), [now, other] = turns(both), theirs = other.theirs();
  now.giveUp();
  assert.equal(await theirs, null);
  assert.equal(now.battle.result, 'lost');
  assert.equal(other.battle.result, 'won');
  assert.equal(other.gaveUp, 'foe');
  assert.equal(other.left, false);
});

test('leaving is seen by the other, and a rematch starts once both want it', async () => {
  internet();
  const both = await twoPlayers();
  await playOn(both);
  both.host.again(player('wizard', 'Ann'));
  await until(() => both.guest.rematch, 'the question arrives');
  assert.equal(both.host.phase, 'waiting');
  both.guest.again(player('archer', 'Bo'));
  await until(() => both.host.fight && both.guest.fight, 'the rematch begins');
  assert.equal(both.host.foe.race, 'archer');
  assert.equal(both.guest.foe.race, 'wizard');
  assert.equal(both.host.battle.round, 1);
  assert.deepEqual([both.host.seen.ready, both.guest.seen.ready], [2, 2]);
  await playOn(both);
  both.guest.quit();
  await until(() => both.host.left, 'leaving is noticed');
  assert.ok(both.host.battle.result);
  assert.equal(both.host.gaveUp, null);
});

test('a move that breaks the rules stops the fight', async () => {
  internet();
  const both = await twoPlayers(), [now, other] = turns(both), theirs = other.theirs();
  now.mine.moves.push(8);
  now.change();
  assert.equal(await theirs, null);
  assert.match(other.problem, /no longer agree/);
});

test('messages from strangers are ignored', async () => {
  const servers = internet(), both = await twoPlayers();
  const lock = await lockOf(newCode()), { tag } = both.host.room.lock;
  const lines = await Promise.all([...servers].slice(0, 8).map(async ([host, server]) => {
    const mqtt = server instanceof MqttServer, key = createKey(), room = { tag, id: hex(key.id).slice(0, 16), keepSeconds: 60, sign: createSigner(key, tag, 60) };
    if (server.login) return null;
    const line = new (mqtt ? MqttLine : NostrLine)(`wss://${host}`, room, { ready: () => {}, text: () => {}, change: () => {} });
    line.open();
    await until(() => line.ready, 'the stranger is connected');
    for (const text of ['', 'hello', '{}', 'A'.repeat(7000), await lock.seal('{"id":"0123456789abcdef"}')]) {
      line.say(text);
      await sleep(5);
    }
    return line;
  }));
  await playOn(both, 8);
  lines.forEach((l) => l?.close());
  assert.equal(both.host.room.pages.size, 1);
});

test('a page is repeated in case it was lost, but less and less often', async (t) => {
  internet();
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });
  const room = new Room(newCode(), undefined, { onPage: () => {}, onOnline: () => {} });
  let said = 0;
  const { say } = room;
  room.say = (...lines) => {
    if (!lines.length) said += 1;
    return say.apply(room, lines);
  };
  room.page = { seq: 1, side: 'host', games: [] };
  await room.open();
  const pass = async (minutes) => {
    said = 0;
    for (let i = 0; i < minutes * 12; i++) {
      t.mock.timers.tick(5000);
      for (let n = 0; n < 8; n++) await new Promise((done) => setImmediate(done));
    }
    return said;
  };
  const first = await pass(2), hour = await pass(60);
  room.page.seq += 1; // something new to say
  room.say();
  const again = await pass(2);
  room.close();
  assert.deepEqual([first, hour, again, await pass(10)].map((n) => (n > 4 ? 'often' : n)), [3, 4, 2, 0]);
});
