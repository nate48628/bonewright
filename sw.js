// Offline support.
// Code and data always belong to one version. Opening the game asks for the newest sw.js. If
// that is another version, the page gets all of its files from the network, while the browser
// saves the new version for the next time. If it is the same, or no answer comes soon, all
// files come from the saved copy.
// Pictures are saved under their content, so an update only downloads those that changed.

// Stands for the content of all files in CORE. Written by: node tools/offline.mjs
const VERSION = 'b5a9bd8ee137';
const SAVED = `bonewright-${VERSION}`, PICTURES = 'bonewright-pictures';
const ASK_MS = 3000, LOAD_MS = 10000; // how long to wait for the newest sw.js, and for other code

const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'art/list.json',
  'css/base.css', 'css/cards.css', 'css/app.css',
  'data/theme.js', 'data/attacks.js', 'data/balance.js', 'data/body.js', 'data/cards.js', 'data/celebrations.js', 'data/companions.js', 'data/effects.js', 'data/items.js', 'data/odds.js', 'data/online.js', 'data/opponents.js', 'data/races.js',
  'js/main.js', 'js/music.js', 'js/store.js', 'js/settings.js', 'js/tilt.js', 'js/audio.js', 'js/share.js',
  'js/core/battle.js', 'js/core/best.js', 'js/core/copies.js', 'js/core/fighter.js', 'js/core/items.js', 'js/core/levels.js', 'js/core/game.js', 'js/core/packs.js', 'js/core/save.js', 'js/core/sets.js', 'js/core/strength.js', 'js/core/versus.js',
  'js/online/check.js', 'js/online/line.js', 'js/online/lobby.js', 'js/online/match.js', 'js/online/mqtt.js', 'js/online/nostr.js', 'js/online/room.js', 'js/online/sign.js',
  'js/dev/panel.js', 'js/dev/forced.js',
  'js/ui/attacks.js', 'js/ui/body.js', 'js/ui/builder.js', 'js/ui/card.js', 'js/ui/celebrate.js', 'js/ui/companion.js', 'js/ui/compare.js', 'js/ui/details.js', 'js/ui/dom.js', 'js/ui/fight.js', 'js/ui/focus-card.js', 'js/ui/foil.js',
  'js/ui/motion.js', 'js/ui/pack.js', 'js/ui/pile.js', 'js/ui/panels.js', 'js/ui/particles.js', 'js/ui/portrait.js', 'js/ui/prize.js', 'js/ui/progress.js', 'js/ui/quality.js', 'js/ui/race.js', 'js/ui/reveal.js', 'js/ui/sale.js', 'js/ui/screens.js', 'js/ui/servers.js', 'js/ui/sets.js', 'js/ui/shards-shop.js', 'js/ui/versus.js',
  'fonts/grenze-gotisch-latin-600-normal.woff2', 'fonts/grenze-latin-400-normal.woff2', 'fonts/grenze-latin-600-normal.woff2',
  'icons/sabre-180.png', 'icons/sabre-192.png', 'icons/sabre-512.png', 'icons/sabre-maskable-512.png',
];

const updating = new Set(); // pages that load a newer version than this one
let failed = false; // the last page could not start, so the next one gets the saved copy

async function hash(data) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
}

/** A whole file, and never the browser's own copy unseen, which may be ten minutes old. */
async function load(url, { cache = 'no-cache', ms } = {}) {
  const response = await fetch(url, { cache, signal: ms && AbortSignal.timeout?.(ms) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return { data: await response.arrayBuffer(), type: response.headers.get('Content-Type') };
}

/** Pages have to ask for code every time, since the next page may need another version. */
const answer = ({ data, type }, keep = 'no-cache') => new Response(data, { headers: { 'Content-Type': type, 'Cache-Control': keep } });

const saved = async (request) => (await caches.open(SAVED)).match(request);

/** All of this version or nothing: just after an update, some files can still be old ones. */
async function saveVersion() {
  const files = await Promise.all(CORE.map((url) => load(url, { cache: 'reload' })));
  const parts = await Promise.all(files.map(({ data }) => hash(data)));
  if (await hash(new TextEncoder().encode(parts.join(''))) !== VERSION) throw new Error('Some files are of another version');
  const cache = await caches.open(SAVED);
  await Promise.all(CORE.map((url, i) => cache.put(url, answer(files[i]))));
}

async function isOutdated() {
  try {
    const { data } = await load('sw.js', { ms: ASK_MS });
    const newest = /VERSION = '(\w+)'/.exec(new TextDecoder().decode(data));
    return Boolean(newest) && newest[1] !== VERSION;
  } catch {
    return false;
  }
}

async function openPage({ request, resultingClientId: id }) {
  const copy = await saved(request.url.split(/[?#]/)[0]), retry = failed;
  failed = false;
  if (!copy) return fetch(request);
  if (retry || !id || !(await isOutdated())) return copy;
  updating.add(id);
  try {
    return answer(await load(request.url, { ms: LOAD_MS }));
  } catch {
    updating.delete(id);
    return copy;
  }
}

async function openFile({ request, clientId }) {
  return updating.has(clientId) ? answer(await load(request.url, { ms: LOAD_MS })) : (await saved(request)) ?? fetch(request);
}

// A picture is saved as art/name.webp?code, with the code of its content in art/list.json.
const ART = new URL('art/', self.registration.scope).href;
let codes, newCodes;
function codesFor(clientId) {
  if (updating.has(clientId)) return (newCodes ??= load('art/list.json').then((file) => answer(file).json()).catch(() => ({})));
  return (codes ??= saved('art/list.json').then((copy) => copy?.json() ?? {}));
}

async function savePicture(url) {
  const file = await load(url), cache = await caches.open(PICTURES), keep = 'max-age=600';
  // On a full phone the picture is still shown, it just cannot be kept.
  await cache.put(`${url}?${await hash(file.data)}`, answer(file, keep)).catch(() => {});
  return answer(file, keep);
}

async function openPicture({ request: { url }, clientId }) {
  const cache = await caches.open(PICTURES), code = (await codesFor(clientId))[url.slice(ART.length)];
  const copy = await cache.match(`${url}?${code}`);
  if (copy) return copy;
  return savePicture(url).catch(async (error) => {
    const older = await cache.match(url, { ignoreSearch: true });
    if (older) return older;
    throw error;
  });
}

/** A few at a time, after the game itself. What a poor connection misses comes next time. */
async function savePictures() {
  const cache = await caches.open(PICTURES), have = new Set((await cache.keys()).map((r) => r.url));
  const wanted = new Set(Object.entries(await codesFor()).map(([name, code]) => `${ART}${name}?${code}`));
  const todo = [...wanted].filter((name) => !have.has(name));
  let missed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (todo.length) await savePicture(todo.pop().split('?')[0]).catch(() => missed++);
  }));
  // Old pictures stay until all the new ones are here.
  if (!missed) for (const name of have) if (!wanted.has(name)) await cache.delete(name);
}

async function takeOver() {
  // Other sites can share this address on GitHub Pages: only touch our own.
  const old = (await caches.keys()).filter((name) => name.startsWith('bonewright-') && name !== SAVED && name !== PICTURES);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
}

self.addEventListener('install', (event) => event.waitUntil(saveVersion().then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(takeOver()));

let saving = null;
self.addEventListener('message', (event) => {
  if (event.data === 'failed') failed = true;
  if (event.data !== 'save-art' || updating.size) return; // a newer version will save its own
  saving ??= savePictures().finally(() => {
    saving = null;
  });
  event.waitUntil(saving);
});

self.addEventListener('fetch', (event) => {
  const { method, mode, url } = event.request;
  if (method !== 'GET' || new URL(url).origin !== location.origin) return;
  const isPicture = url.startsWith(ART) && !url.endsWith('.json');
  event.respondWith((mode === 'navigate' ? openPage : isPicture ? openPicture : openFile)(event));
});
