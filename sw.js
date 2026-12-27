// Keeps the games playable offline. The newest files are used when there is a
// connection, and the saved copies when there is none or it is too slow.

const CACHE = 'teatime-v2';
const SLOW_MS = 3000;

// Add the files of each new game here.
const FILES = [
  './',
  'home.css',
  'greeting.js',
  'home.js',
  'festivals/birthday.js',
  'festivals/birthday-left.svg',
  'festivals/birthday-right.svg',
  'festivals/festivals.js',
  'festivals/new-year-left.svg',
  'festivals/new-year-right.svg',
  'festivals/spring-left.svg',
  'festivals/spring-right.svg',
  'festivals/lanterns-left.svg',
  'festivals/lanterns-right.svg',
  'festivals/mothers-left.svg',
  'festivals/mothers-right.svg',
  'festivals/dragon-boats-left.svg',
  'festivals/dragon-boats-right.svg',
  'festivals/moon-left.svg',
  'festivals/moon-right.svg',
  'festivals/solstice-left.svg',
  'festivals/solstice-right.svg',
  'festivals/christmas-left.svg',
  'festivals/christmas-right.svg',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'shared/style.css',
  'shared/puzzle.css',
  'shared/celebration.js',
  'shared/crossword.css',
  'shared/crossword.js',
  'shared/dialog.js',
  'shared/finish.js',
  'shared/kai.css',
  'shared/levels.js',
  'shared/offline.js',
  'shared/records.js',
  'shared/shuffle.js',
  'shared/sounds.js',
  'shared/speech.js',
  'shared/storage.js',
  'shared/version.js',
  'blocks/',
  'blocks/art.svg',
  'blocks/blocks.css',
  'blocks/effects.js',
  'blocks/game.js',
  'blocks/logic.js',
  'blocks/sounds.js',
  'numbers/',
  'numbers/art.svg',
  'numbers/game.js',
  'numbers/logic.js',
  'sudoku/',
  'sudoku/art.svg',
  'sudoku/sudoku.css',
  'sudoku/game.js',
  'sudoku/logic.js',
  'idioms/',
  'idioms/art.svg',
  'idioms/idioms.css',
  'idioms/game.js',
  'idioms/list.js',
  'idioms/logic.js',
  'idioms/others.js',
  'sayings/',
  'sayings/art.svg',
  'sayings/sayings.css',
  'sayings/game.js',
  'sayings/list.js',
  'sayings/logic.js',
  'jigsaw/',
  'jigsaw/art.svg',
  'jigsaw/dimsum.svg',
  'jigsaw/game.js',
  'jigsaw/harbour.svg',
  'jigsaw/jigsaw.css',
  'jigsaw/logic.js',
  'jigsaw/moon.svg',
  'jigsaw/photos.js',
  'jigsaw/pond.svg',
  'scores/',
  'scores/scores.css',
  'scores/scores.js',
  'fonts/kai.woff2',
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
