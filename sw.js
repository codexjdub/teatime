// Keeps the games playable offline. The newest files are used when there is a
// connection, and the saved copies when there is none or it is too slow.

const CACHE = 'teatime-v2';
const SLOW_MS = 3000;

// Add the files of each new game here. The large pictures of the jigsaw are fetched by its own page.
const FILES = [
  './',
  'home.css',
  'greeting.js',
  'home.js',
  'festivals/birthday.js',
  'festivals/birthday-left.svg',
  'festivals/birthday-right.svg',
  'festivals/festivals.js',
  'festivals/opening.js',
  'festivals/packets.css',
  'festivals/packets.js',
  'festivals/packet.svg',
  'festivals/packet-open.svg',
  'festivals/packet-opened.svg',
  'festivals/coin.svg',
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
  'riddles/',
  'riddles/art.svg',
  'riddles/game.js',
  'riddles/list.js',
  'riddles/logic.js',
  'riddles/riddles.css',
  'jigsaw/',
  'jigsaw/art.svg',
  'jigsaw/game.js',
  'jigsaw/jigsaw.css',
  'jigsaw/logic.js',
  'jigsaw/photos.js',
  'jigsaw/pictures.js',
  'jigsaw/seals.js',
  'jigsaw/unfinished.js',
  'jigsaw/viewer.js',
  'jigsaw/pictures/almond-small.jpg',
  'jigsaw/pictures/alpenglow-small.jpg',
  'jigsaw/pictures/apricot-small.jpg',
  'jigsaw/pictures/aspens-small.jpg',
  'jigsaw/pictures/blossom-small.jpg',
  'jigsaw/pictures/bridge-small.jpg',
  'jigsaw/pictures/brook-small.jpg',
  'jigsaw/pictures/canyon-small.jpg',
  'jigsaw/pictures/cascade-small.jpg',
  'jigsaw/pictures/chrysanthemums-small.jpg',
  'jigsaw/pictures/clownfish-small.jpg',
  'jigsaw/pictures/cottage-small.jpg',
  'jigsaw/pictures/cove-small.jpg',
  'jigsaw/pictures/crater-small.jpg',
  'jigsaw/pictures/creek-small.jpg',
  'jigsaw/pictures/daffodils-small.jpg',
  'jigsaw/pictures/daisies-small.jpg',
  'jigsaw/pictures/desert-small.jpg',
  'jigsaw/pictures/fireweed-small.jpg',
  'jigsaw/pictures/flowers-small.jpg',
  'jigsaw/pictures/fort-small.jpg',
  'jigsaw/pictures/fuji-small.jpg',
  'jigsaw/pictures/garden-small.jpg',
  'jigsaw/pictures/grunts-small.jpg',
  'jigsaw/pictures/guilin-small.jpg',
  'jigsaw/pictures/harbour-small.jpg',
  'jigsaw/pictures/heather-small.jpg',
  'jigsaw/pictures/holiday-small.jpg',
  'jigsaw/pictures/immortals-small.jpg',
  'jigsaw/pictures/island-small.jpg',
  'jigsaw/pictures/lighthouse-small.jpg',
  'jigsaw/pictures/lily-small.jpg',
  'jigsaw/pictures/lychees-small.jpg',
  'jigsaw/pictures/maple-small.jpg',
  'jigsaw/pictures/market-small.jpg',
  'jigsaw/pictures/monarch-small.jpg',
  'jigsaw/pictures/nebula-small.jpg',
  'jigsaw/pictures/palms-small.jpg',
  'jigsaw/pictures/parasol-small.jpg',
  'jigsaw/pictures/peaches-small.jpg',
  'jigsaw/pictures/phoenix-small.jpg',
  'jigsaw/pictures/poppies-small.jpg',
  'jigsaw/pictures/rafts-small.jpg',
  'jigsaw/pictures/rainbow-small.jpg',
  'jigsaw/pictures/redrocks-small.jpg',
  'jigsaw/pictures/reef-small.jpg',
  'jigsaw/pictures/rivers-small.jpg',
  'jigsaw/pictures/spoonbills-small.jpg',
  'jigsaw/pictures/starry-night-small.jpg',
  'jigsaw/pictures/summer-small.jpg',
  'jigsaw/pictures/sunrise-small.jpg',
  'jigsaw/pictures/sunset-small.jpg',
  'jigsaw/pictures/sunshine-small.jpg',
  'jigsaw/pictures/susans-small.jpg',
  'jigsaw/pictures/swallowtail-small.jpg',
  'jigsaw/pictures/thaxter-small.jpg',
  'jigsaw/pictures/tulips-small.jpg',
  'jigsaw/pictures/valley-small.jpg',
  'jigsaw/pictures/venice-small.jpg',
  'jigsaw/pictures/wave-small.jpg',
  'jigsaw/pictures/willow-small.jpg',
  'jigsaw/pictures/woods-small.jpg',
  'jigsaw/pictures/zinnias-small.jpg',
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
  // A picture never changes under the same name, so a kept one need not be asked for again.
  const picture = request.url.includes('/jigsaw/pictures/') && await cache.match(request);
  if (picture) return picture;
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
  // The finest pictures are left to the browser: together they would take too much room.
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope) && !request.url.endsWith('-fine.jpg')) {
    event.respondWith(respond(event));
  }
});
