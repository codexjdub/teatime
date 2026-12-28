// Keeps the games on the device, so that they open at once, also without a connection. Every version
// is fetched as a whole while the one before is still in use, so that files of two versions never
// meet. shared/offline.js says when the new one takes over.

// These two lines are written by tools/seal.mjs: the version, and a sum over all files but the pictures.
const VERSION = 'v43';
const SUM = '355377387ad2a740efaec5679df7a5007fda9c4a34138aa85142e2a6cd5a6a60';
const CACHE = `teatime-${VERSION}`;
// The pictures of the jigsaw stay from one version to the next, as a picture never changes under the
// same name. (Until v39 everything was kept under this one name.)
const PICTURES = 'teatime-v2';
const isPicture = (address) => address.includes('jigsaw/pictures/');

// Every file but the large pictures of the jigsaw, which its own page fetches.
const FILES = [
  './',
  'home.css',
  'begun.js',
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
  'shared/steady.js',
  'shared/storage.js',
  'shared/version.js',
  'blocks/',
  'blocks/art.svg',
  'blocks/blocks.css',
  'blocks/effects.js',
  'blocks/game.js',
  'blocks/logic.js',
  'blocks/sounds.js',
  'blocks/stick.js',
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

async function sumOf(bodies) {
  const digest = await crypto.subtle.digest('SHA-256', await new Response(new Blob(bodies)).arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function keepAll() {
  const pictures = await caches.open(PICTURES);
  await Promise.all(FILES.filter(isPicture).map(async (file) => (await pictures.match(file)) || pictures.add(file)));

  const files = FILES.filter((file) => !isPicture(file));
  const responses = await Promise.all(files.map((file) => fetch(file, { cache: 'no-cache' })));
  if (!responses.every(({ ok }) => ok)) throw new Error('A file is missing');
  const bodies = await Promise.all(responses.map((response) => response.blob()));
  // Just after an update the server may still give an old file. Then it is tried again at the next visit.
  if (await sumOf(bodies) !== SUM) throw new Error('A file belongs to another version');
  const cache = await caches.open(CACHE);
  await Promise.all(files.map((file, i) => {
    const headers = { 'Content-Type': responses[i].headers.get('Content-Type') };
    return cache.put(file, new Response(bodies[i], { headers }));
  }));
}

self.addEventListener('install', (event) => event.waitUntil(keepAll()));

self.addEventListener('message', (event) => {
  if (event.data === 'take over') self.skipWaiting();
});

async function tidyUp() {
  // Other projects share this web address, so only caches that belong to teatime go.
  const old = (await caches.keys()).filter((name) => name.startsWith('teatime-') && name !== CACHE && name !== PICTURES);
  await Promise.all(old.map((name) => caches.delete(name)));
  const pictures = await caches.open(PICTURES);
  const others = (await pictures.keys()).filter(({ url }) => !isPicture(url));
  await Promise.all(others.map((request) => pictures.delete(request)));
}

self.addEventListener('activate', (event) => event.waitUntil(tidyUp().then(() => self.clients.claim())));

async function respond(event) {
  const { request } = event;
  const cache = await caches.open(isPicture(request.url) ? PICTURES : CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  if (saved) return saved;
  const response = await fetch(request);
  if (isPicture(request.url) && response.ok) event.waitUntil(cache.put(request, response.clone()));
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // The finest pictures are left to the browser: together they would take too much room.
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope) && !request.url.endsWith('-fine.jpg')) {
    event.respondWith(respond(event));
  }
});
