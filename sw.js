// Offline support.
// Code and data: newest version when online, saved copy when offline or slow.
// Art, fonts and icons: saved copy at once, refreshed in the background, so a
// replaced picture appears the second time the game is opened.
const CACHE = 'bonewright-v3';
const SLOW_MS = 4000;

const CODE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/cards.css', 'css/showcase.css',
  'data/theme.js', 'data/balance.js', 'data/cards.js',
  'js/main.js', 'js/settings.js', 'js/tilt.js',
  'js/ui/card.js', 'js/ui/motion.js', 'js/ui/particles.js', 'js/ui/fps.js', 'js/ui/foil.js',
];
const CARD_ART = [
  'ashen-hood', 'rusted-cleave', 'bronze-grasp', 'bog-venom', 'stormglass-greaves',
  'winters-needle', 'candle-choir', 'raven-eclipse', 'hollow-king', 'last-sunfall',
];
const MEDIA = [
  ...CARD_ART.flatMap((name) => [`art/${name}.webp`, `art/${name}-bg.webp`]),
  'fonts/grenze-gotisch-latin-600-normal.woff2', 'fonts/grenze-latin-400-normal.woff2', 'fonts/grenze-latin-600-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll([...CODE, ...MEDIA].map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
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
  if (/\/(art|fonts|icons)\//.test(url.pathname)) {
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
