// Offline support.
// Code and data: newest version when online, saved copy when offline or slow.
// Art, fonts and icons: saved copy at once, refreshed in the background, so a
// replaced picture appears the second time the game is opened.
const CACHE = 'bonewright-v27';
const SLOW_MS = 4000;

const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'art/list.json',
  'css/base.css', 'css/cards.css', 'css/app.css',
  'data/theme.js', 'data/attacks.js', 'data/balance.js', 'data/body.js', 'data/cards.js', 'data/celebrations.js', 'data/effects.js', 'data/items.js', 'data/odds.js', 'data/online.js', 'data/opponents.js', 'data/races.js',
  'js/main.js', 'js/music.js', 'js/store.js', 'js/settings.js', 'js/tilt.js', 'js/audio.js', 'js/share.js',
  'js/core/battle.js', 'js/core/best.js', 'js/core/copies.js', 'js/core/fighter.js', 'js/core/items.js', 'js/core/levels.js', 'js/core/game.js', 'js/core/packs.js', 'js/core/save.js', 'js/core/sets.js', 'js/core/strength.js', 'js/core/versus.js',
  'js/online/check.js', 'js/online/line.js', 'js/online/lobby.js', 'js/online/match.js', 'js/online/mqtt.js', 'js/online/nostr.js', 'js/online/room.js', 'js/online/sign.js',
  'js/dev/panel.js', 'js/dev/forced.js',
  'js/ui/attacks.js', 'js/ui/body.js', 'js/ui/builder.js', 'js/ui/card.js', 'js/ui/celebrate.js', 'js/ui/compare.js', 'js/ui/details.js', 'js/ui/dom.js', 'js/ui/fight.js', 'js/ui/focus-card.js', 'js/ui/foil.js',
  'js/ui/motion.js', 'js/ui/pack.js', 'js/ui/pile.js', 'js/ui/panels.js', 'js/ui/particles.js', 'js/ui/portrait.js', 'js/ui/prize.js', 'js/ui/progress.js', 'js/ui/quality.js', 'js/ui/race.js', 'js/ui/reveal.js', 'js/ui/sale.js', 'js/ui/screens.js', 'js/ui/servers.js', 'js/ui/sets.js', 'js/ui/shards-shop.js', 'js/ui/versus.js',
  'fonts/grenze-gotisch-latin-600-normal.woff2', 'fonts/grenze-latin-400-normal.woff2', 'fonts/grenze-latin-600-normal.woff2',
  'icons/sabre-180.png', 'icons/sabre-192.png', 'icons/sabre-512.png', 'icons/sabre-maskable-512.png',
];

// Card art is saved after the game itself, a few files at a time. Anything
// missed on a poor connection is picked up the next time the game opens.
async function saveArt() {
  const cache = await caches.open(CACHE);
  const names = await (await cache.match('art/list.json')).json();
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = names.map((n) => new URL(`art/${n}`, self.registration.scope).href).filter((url) => !have.has(url));
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (todo.length) await cache.add(todo.pop()).catch(() => {});
  }));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'save-art') event.waitUntil(saveArt());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Other sites can share this address on GitHub Pages: only touch our own.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bonewright-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function refresh(request) {
  const response = await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' });
  if (response.ok) await (await caches.open(CACHE)).put(request.url, response.clone());
  return response;
}

async function networkFirst(request) {
  const cached = await (await caches.open(CACHE)).match(request, { ignoreSearch: true });
  const network = refresh(request);
  if (!cached) return network;
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, cached));
  return Promise.race([network.then((r) => (r.ok ? r : cached)).catch(() => cached), slow]);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (/\.(webp|woff2|png)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cached = await (await caches.open(CACHE)).match(request);
      const fresh = refresh(request);
      if (!cached) return fresh;
      event.waitUntil(fresh.catch(() => {}));
      return cached;
    })());
  } else {
    event.respondWith(networkFirst(request));
  }
});
