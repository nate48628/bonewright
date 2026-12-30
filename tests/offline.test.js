// sw.js, run with a pretend browser store and a site that can be slow, changed or gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coreFiles, hash } from '../tools/offline.mjs';

const HOME = 'https://example.test/game/';
const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const VERSION = /VERSION = '(\w+)'/.exec(source)[1];
const text = async (answer) => (await answer).text();
const slow = () => new Promise((done) => setTimeout(done, 400)); // four times as long as sw.js waits here

/** The site as it is in this folder, with some files replaced by a text or a function. */
function site(changes = {}) {
  const asked = [];
  const answer = async (path, signal) => {
    asked.push(path);
    const change = changes[path];
    const body = typeof change === 'function' ? await Promise.race([change(), new Promise((_, stop) => signal?.addEventListener('abort', () => stop(signal.reason)))]) : change;
    return new Response(body ?? readFileSync(new URL(`../${path || 'index.html'}`, import.meta.url)));
  };
  return { asked, answer, changes };
}

/** A phone's browser. It keeps what is saved when the game or the site changes. */
function phone() {
  const stores = new Map();
  const full = (request) => new URL(typeof request === 'string' ? request : request.url, HOME).href;
  const store = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const files = stores.get(name);
    return {
      match: async (request, { ignoreSearch } = {}) => {
        const key = ignoreSearch ? [...files.keys()].find((k) => k.split('?')[0] === full(request)) : full(request);
        return files.get(key)?.clone();
      },
      put: async (request, response) => files.set(full(request), response),
      delete: async (request) => files.delete(full(request)),
      keys: async () => [...files.keys()].map((url) => ({ url })),
    };
  };
  const caches = { open: async (name) => store(name), keys: async () => [...stores.keys()], delete: async (name) => stores.delete(name) };
  /** Runs a version of sw.js. Waits are a hundred times shorter than in the game. */
  const run = (code, from) => {
    const on = {};
    const self = { registration: { scope: HOME }, clients: { claim: async () => {} }, skipWaiting: async () => {}, addEventListener: (type, f) => { on[type] = f; } };
    const fetch = (request, { signal } = {}) => from.answer(full(request).slice(HOME.length), signal);
    new Function('self', 'caches', 'fetch', 'location', code.replace(/(_MS = \d+)00/g, '$1'))(self, caches, fetch, new URL(HOME));
    const send = (type, event = {}) => {
      let result;
      on[type]({ waitUntil: (p) => { result = p; }, respondWith: (p) => { result = p; }, ...event });
      return result;
    };
    return {
      install: async () => { await send('install'); await send('activate'); },
      open: (id) => send('fetch', { request: { method: 'GET', mode: 'navigate', url: HOME }, resultingClientId: id }),
      get: (path, clientId) => send('fetch', { request: { method: 'GET', mode: 'cors', url: HOME + path }, clientId }),
      saveArt: () => send('message', { data: 'save-art' }),
      failed: () => send('message', { data: 'failed' }), // what a page says that could not start
    };
  };
  return { run, stores };
}

test('a version is saved whole, or not at all', async () => {
  const { run, stores } = phone();
  await run(source, site()).install();
  assert.deepEqual([...stores.keys()], [`bonewright-${VERSION}`]);
  assert.equal(stores.get(`bonewright-${VERSION}`).size, coreFiles().length);
  const other = phone();
  await assert.rejects(run(source, site({ 'js/core/game.js': 'an older file' })).install());
  assert.equal(other.stores.size, 0);
});

test('without an update only sw.js is asked for, and nothing at all is needed from a slow or missing connection', async () => {
  const { run } = phone(), now = site();
  await run(source, now).install();
  for (const changes of [{}, { 'sw.js': slow }, { 'sw.js': async () => { throw new Error('offline'); } }]) {
    const from = site(changes), sw = run(source, from);
    assert.match(await text(sw.open('a')), /<title>/);
    assert.match(await text(sw.get('js/main.js', 'a')), /TABS/);
    assert.deepEqual(from.asked, ['sw.js']);
  }
});

test('an update comes from the network as a whole, and after a failed start the saved copy opens', async () => {
  const { run } = phone();
  await run(source, site()).install();
  const codes = { ...JSON.parse(readFileSync(new URL('../art/list.json', import.meta.url), 'utf8')), 'shop.webp': hash('new picture') };
  const from = site({ 'sw.js': source.replace(VERSION, 'abc'), '': 'new page', 'js/main.js': 'new code', 'art/list.json': JSON.stringify(codes), 'art/shop.webp': 'new picture' });
  const sw = run(source, from);
  await sw.saveArt(); // with the new picture, as the site has no other
  await sw.get('art/card-back.webp', 'a');
  from.asked.length = 0;
  assert.equal(await text(sw.open('a')), 'new page');
  assert.equal(await text(sw.get('js/main.js', 'a')), 'new code');
  assert.equal(await text(sw.get('art/shop.webp', 'a')), 'new picture');
  await sw.get('art/card-back.webp', 'a');
  assert.deepEqual(from.asked, ['sw.js', '', 'js/main.js', 'art/list.json'], 'pictures the phone has are not loaded again');
  assert.match(await text(sw.get('js/main.js', 'other page')), /TABS/);
  from.changes['js/store.js'] = slow;
  await assert.rejects(sw.get('js/store.js', 'a'));
  sw.failed();
  assert.match(await text(sw.open('b')), /<title>/);
  assert.match(await text(sw.get('js/main.js', 'b')), /TABS/);
  assert.equal(await text(sw.open('c')), 'new page');
  // Browsers that do not tell which page is opening get the update once it is saved.
  assert.match(await text(sw.open(undefined)), /<title>/);
});

test('an update only downloads the pictures that changed, and an older one will do without a connection', async () => {
  const { run, stores } = phone(), pictures = (from) => from.asked.filter((f) => f.endsWith('.webp'));
  const first = site(), sw = run(source, first);
  await sw.install();
  await Promise.all([sw.saveArt(), sw.saveArt()]);
  const count = stores.get('bonewright-pictures').size;
  assert.equal(pictures(first).length, count, 'each picture once');

  // The next version: one picture replaced, one removed.
  const codes = JSON.parse(readFileSync(new URL('../art/list.json', import.meta.url), 'utf8'));
  delete codes['card-back.webp'];
  codes['shop.webp'] = hash('new picture');
  const changes = { 'art/list.json': JSON.stringify(codes), 'art/shop.webp': 'new picture' };
  const parts = coreFiles().map((f) => hash(changes[f] ?? readFileSync(new URL(`../${f === './' ? 'index.html' : f}`, import.meta.url))));
  const next = site({ ...changes, 'art/shop.webp': async () => { throw new Error('offline'); } });
  const newer = run(source.replace(VERSION, hash(parts.join(''))), next);
  await newer.install();
  assert.equal(stores.size, 2, 'the old version is gone, the pictures are not');
  assert.ok((await (await newer.get('art/shop.webp', 'a')).arrayBuffer()).byteLength > 1000, 'the older picture');
  await newer.saveArt();
  assert.equal(stores.get('bonewright-pictures').size, count, 'nothing goes until all new ones are here');
  next.changes['art/shop.webp'] = 'new picture';
  next.asked.length = 0;
  await newer.saveArt();
  assert.deepEqual(pictures(next), ['art/shop.webp']);
  assert.equal(await text(newer.get('art/shop.webp', 'a')), 'new picture');
  assert.equal(stores.get('bonewright-pictures').size, count - 1);
});
