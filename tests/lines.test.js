// The parts under an online fight: signatures, the lock, and the languages of the servers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MQTT, NOSTR, NOSTR_USED } from '../data/online.js';
import { newCode } from '../js/core/versus.js';
import { checkServers } from '../js/online/check.js';
import { MqttLine } from '../js/online/mqtt.js';
import { createSigner, NostrLine } from '../js/online/nostr.js';
import { lockOf, serversFor } from '../js/online/room.js';
import { createKey, hex, sign, unhex } from '../js/online/sign.js';
import { complaints, internet, MqttServer, NostrServer, player, sleep, socketsTo, until } from './servers.js';

// ---------- signatures, locks and servers ----------
test('signatures match the official examples of BIP 340', async () => {
  const examples = `
    0000000000000000000000000000000000000000000000000000000000000003,F9308A019258C31049344F85F89D5229B531C845836F99B08601F113BCE036F9,0000000000000000000000000000000000000000000000000000000000000000,0000000000000000000000000000000000000000000000000000000000000000,E907831F80848D1069A5371B402410364BDF1C5F8307B0084C55F1CE2DCA821525F66A4A85EA8B71E482A74F382D2CE5EBEEE8FDB2172F477DF4900D310536C0
    B7E151628AED2A6ABF7158809CF4F3C762E7160F38B4DA56A784D9045190CFEF,DFF1D77F2A671C5F36183726DB2341BE58FEAE1DA2DECED843240F7B502BA659,0000000000000000000000000000000000000000000000000000000000000001,243F6A8885A308D313198A2E03707344A4093822299F31D0082EFA98EC4E6C89,6896BD60EEAE296DB48A229FF71DFE071BDE413E6D43F917DC8DCF8C78DE33418906D11AC976ABCCB20B091292BFF4EA897EFCB639EA871CFA95F6DE339E4B0A
    C90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B14E5C9,DD308AFEC5777E13121FA72B9CC1B7CC0139715309B086C960E18FD969774EB8,C87AA53824B4D7AE2EB035A2B5BBBCCC080E76CDC6D1692C4B0B62D798E6D906,7E2D58D8B3BCDF1ABADEC7829054F90DDA9805AAB56C77333024B9D0A508B75C,5831AAEED7B44BB74E5EAB94BA9D4294C49BCF2A60728D8B4C200F50DD313C1BAB745879A5AD954A72C45A91C3A51D3C7ADEA98D82F8481E0E1E03674A6F3FB7
    0B432B2677937381AEF05BB02A66ECD012773062CF3FA2549E44F58ED2401710,25D1DFF95105F5253C4022F628A996AD3A0D95FBF21D468A1B33F8C160D8F517,FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF,FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF,7EB0509757E246F19449885651611CB965ECC1A187DD51B64FDA1EDC9637D5EC97582B9CB13DB3933705B32BA982AF5AF25FD78881EBB32771FC5922EFC66EA3`;
  for (const line of examples.trim().split('\n')) {
    const [secret, id, salt, message, expected] = line.trim().toLowerCase().split(',');
    const key = createKey(unhex(secret));
    assert.equal(hex(key.id), id);
    assert.equal(hex(await sign(unhex(message), key, unhex(salt))), expected);
  }
});

test('only the same code opens a page, and nobody can change it', async () => {
  const code = newCode(), [lock, same, other] = await Promise.all([lockOf(code), lockOf(code), lockOf(newCode())]);
  const text = JSON.stringify({ player: player('orc', 'Zoë ⚔').repeat(2) }), sealed = await lock.seal(text);
  assert.equal(await same.unseal(sealed), text);
  assert.notEqual(sealed, await lock.seal(text));
  assert.equal(lock.tag, same.tag);
  assert.notEqual(lock.tag, other.tag);
  assert.match(lock.tag, /^[0-9a-f]{32}$/);
  assert.ok(sealed.length < text.length * 0.6, `${sealed.length} of ${text.length}`);
  await assert.rejects(other.unseal(sealed));
  await assert.rejects(same.unseal(`${sealed.slice(0, 40)}${sealed[40] === 'A' ? 'B' : 'A'}${sealed.slice(41)}`));
});

test('both phones choose the same servers, and different fights different ones', () => {
  const lists = Array.from({ length: 200 }, () => {
    const code = newCode(), urls = serversFor(code).map(([url]) => url);
    assert.deepEqual(serversFor(code).map(([url]) => url), urls);
    assert.equal(new Set(urls).size, MQTT.length + NOSTR_USED);
    return urls;
  });
  for (const url of NOSTR) assert.ok(lists.filter((l) => l.includes(url)).length > 50, url);
});

// ---------- the two languages ----------
/** One line to one server, and what it hears. */
async function lineTo(server, Kind, tag = 'a'.repeat(32), url = Kind === MqttLine ? 'wss://one.example:8084/mqtt' : 'wss://one.example') {
  const map = globalThis.WebSocket?.map ?? new Map();
  map.set(new URL(url).host, server);
  globalThis.WebSocket = Object.assign(socketsTo(map), { map });
  const key = createKey(), room = { tag, id: hex(key.id).slice(0, 16), keepSeconds: 172_800, sign: createSigner(key, tag, 172_800) };
  const heard = [], line = new Kind(url, room, { ready: () => {}, text: (t) => heard.push(t), change: () => {} });
  line.heard = heard;
  line.open();
  return line;
}

for (const [name, options, version, keeps] of [
  ['version 5', {}, 5, true],
  ['version 4 only', { versions: [4] }, 4, false],
  ['version 4 only, which hangs up without a word', { versions: [4], rude: true }, 4, false],
  ['version 5 that keeps nothing', { keeps: false }, 5, false],
]) {
  test(`MQTT: ${name}`, async () => {
    const server = new MqttServer(options), a = await lineTo(server, MqttLine), b = await lineTo(server, MqttLine), stranger = await lineTo(server, MqttLine, 'b'.repeat(32));
    await until(() => a.ready && b.ready && stranger.ready, 'all are connected');
    assert.equal(a.version, version);
    const long = 'x'.repeat(7000);
    await a.say(long);
    if (!keeps && version === 5) {
      await until(() => !a.keeps && a.ready, 'it connects again');
      await a.say(long);
    }
    await until(() => b.heard.length, 'the message arrives');
    assert.equal(b.heard[0], long);
    await a.say('second');
    await until(() => b.heard.length > 1, 'the second one arrives');
    const late = await lineTo(server, MqttLine);
    await until(() => late.ready, 'a late one is connected');
    await sleep(30);
    assert.deepEqual(late.heard, keeps ? ['second'] : []);
    assert.deepEqual(stranger.heard, []);
    if (version === 5) assert.deepEqual(a.heard, []);
    assert.deepEqual(server.errors, []);
    for (const line of [a, b, late, stranger]) line.close();
  });
}

test('MQTT: a login in the address, and a server that wants another one', async () => {
  const url = 'wss://me:secret@two.example/', server = new MqttServer({ login: 'me:secret' }), line = await lineTo(server, MqttLine, undefined, url);
  await until(() => line.ready, 'it is let in');
  line.close();
  const strict = new MqttServer({ login: 'me:other' }), out = await lineTo(strict, MqttLine, undefined, url);
  await until(() => strict.visits > 1, 'it tries again');
  assert.equal(out.ready, false);
  assert.deepEqual([server.errors, strict.errors], [[], []]);
  out.close();
});

test('Nostr: the last message is kept, others hear it at once, strangers do not', async () => {
  const server = new NostrServer(), a = await lineTo(server, NostrLine), b = await lineTo(server, NostrLine), stranger = await lineTo(server, NostrLine, 'b'.repeat(32));
  await until(() => a.ready && b.ready && stranger.ready, 'all are connected');
  for (const text of ['one', 'two', 'three']) {
    a.say(text);
    await until(() => b.heard.includes(text), text);
  }
  const late = await lineTo(server, NostrLine);
  await until(() => late.ready, 'a late one is connected');
  assert.deepEqual(late.heard, ['three']);
  assert.deepEqual(stranger.heard, []);
  const [event] = server.events.values();
  assert.ok(Number(event.tags.find(([t]) => t === 'expiration')[1]) - Date.now() / 1000 > 172_000);
  assert.deepEqual(server.errors, []);
  for (const line of [a, b, late, stranger]) line.close();
});

test('Nostr: a server that keeps nothing still passes messages on', async () => {
  const server = new NostrServer({ refuse: (e) => e.kind >= 30000 && 'blocked: kind not allowed' }), a = await lineTo(server, NostrLine), b = await lineTo(server, NostrLine);
  await until(() => a.ready && b.ready, 'both are connected');
  a.say('one');
  await until(() => b.heard.includes('one'), 'one');
  a.say('two');
  await until(() => b.heard.includes('two'), 'two');
  assert.equal(server.taken, 2);
  assert.deepEqual(server.errors, []);
  a.close();
  b.close();
});

test('Nostr: after "too much" it waits, and then sends only the newest', async () => {
  let left = 1;
  const server = new NostrServer({ refuse: () => left-- <= 0 && ['rate-limited: slow down', 200] }), a = await lineTo(server, NostrLine), b = await lineTo(server, NostrLine);
  await until(() => a.ready && b.ready, 'both are connected');
  a.say('one');
  await until(() => b.heard.length, 'one');
  a.say('two');
  await sleep(40);
  a.say('three');
  a.say('four');
  await sleep(40);
  left = 1;
  await until(() => b.heard.length > 1, 'the newest');
  assert.deepEqual(b.heard, ['one', 'four']);
  a.close();
  b.close();
});

test('Nostr: a server that refuses everything is left alone', async () => {
  const server = new NostrServer({ refuse: () => 'restricted: members only' }), a = await lineTo(server, NostrLine);
  await until(() => a.ready, 'it is connected');
  a.say('one');
  await until(() => !a.ready, 'it gives up');
  await sleep(1300);
  assert.equal(server.visits, 1);
  a.close();
});

for (const [Kind, Server] of [[MqttLine, MqttServer], [NostrLine, NostrServer]]) {
  test(`${Kind.name}: a dead connection is noticed and replaced, less and less often`, async (t) => {
    // Only the timers are pretended. Sockets and signatures need a little real time, and
    // more of it on a busy computer.
    const settle = async (ms = 4) => {
      const end = performance.now() + ms;
      do for (let i = 0; i < 40; i++) await new Promise((done) => setImmediate(done));
      while (performance.now() < end);
    };
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
    const pass = async (ms) => {
      for (let i = 0; i < ms; i += 500) {
        t.mock.timers.tick(500);
        await settle();
      }
    };
    const server = new Server(), line = await lineTo(server, Kind);
    await settle();
    assert.ok(line.ready);
    await pass(120_000);
    assert.equal(server.visits, 1, 'signs of life keep it open');
    server.silent = true;
    line.say('hello');
    await settle(80);
    await pass(8000);
    assert.ok(!line.ready, 'an answer is missed soon after a message');
    const before = server.visits;
    await pass(120_000);
    assert.ok(server.visits - before >= 3 && server.visits - before <= 9, `${server.visits - before} tries in two minutes`);
    server.silent = false;
    await pass(40_000);
    assert.ok(line.ready, 'it works again');
    if (Kind === MqttLine) assert.deepEqual(server.errors, []);
    line.close();
    const after = server.visits;
    await pass(120_000);
    assert.equal(server.visits, after);
  });
}

test('the check in Settings tells which servers work', async () => {
  const slow = internet((host, i) => (i === 1 ? new MqttServer({ versions: [4] }) : i === 5 ? new NostrServer({ refuse: (e) => e.kind >= 30000 && 'blocked: no' }) : null));
  const down = [...slow.keys()][0];
  slow.get(down).down = true;
  const results = [], stop = new AbortController();
  const done = checkServers((r) => {
    results.push(r);
    if (results.length === MQTT.length + NOSTR.length - 1) stop.abort(); // the one that is down would take its full time
  }, stop.signal);
  await done;
  assert.equal(results.length, MQTT.length + NOSTR.length);
  const of = (i) => results.find((r) => r.name === new URL([...MQTT, ...NOSTR][i]).hostname);
  assert.deepEqual([of(0).works, of(1).works, of(3).works, of(4).works, of(5).works], [false, true, true, true, true]);
  assert.deepEqual([of(1).keeps, of(3).keeps, of(4).keeps, of(5).keeps], [false, true, true, false]);
  assert.deepEqual(complaints(slow), []);
});
