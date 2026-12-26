// Keeps the games playable offline. The newest files are used when there is a
// connection, and the saved copies when there is none or it is too slow.

const CACHE = 'teatime-v1';
const SLOW_MS = 3000;

// Add the files of each new game here.
const FILES = [
  './',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'home.css',
  'home.js',
  'shared/cafe.css',
  'shared/offline.js',
  'shared/fonts/tile-serif.woff2',
  'mahjong/',
  'mahjong/mahjong.css',
  'mahjong/game.js',
  'mahjong/logic.js',
  'mahjong/tiles.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // Other projects share this web address, so only remove caches that belong to teatime.
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('teatime-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function respond(event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(request, response.clone()));
    return response;
  });
  const saved = await cache.match(request, { ignoreSearch: true });
  if (!saved) return network;
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, saved));
  return Promise.race([network.catch(() => saved), slow]);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(respond(event));
  }
});
