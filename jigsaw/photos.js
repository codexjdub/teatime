// The pictures to choose from: those that come with the game, and the player's own photos, which
// are kept on this device and never leave it.

import { NATURE, PAINTINGS, VIEWS } from './pictures.js';

const PICTURES = [VIEWS, NATURE, PAINTINGS].flatMap((group) => Object.keys(group));
const fileOf = (name) => `pictures/${name}.jpg`;
const fineFileOf = (name) => `pictures/${name}-fine.jpg`;
const LONGEST = 1600; // pixels along the longer side, enough for a whole iPad
const SMALL = 480;
const PATIENCE_MS = 3000;

let database = null;

function open() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('teatime', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('photos', { autoIncrement: true });
        request.result.createObjectStore('small'); // the same photos for the album, under the same numbers
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.catch(() => { database = null; }); // so that it is tried again
  }
  return database;
}

// Runs `work` with the two stores, and gives what its request found once all is safely kept.
async function use(mode, work) {
  const transaction = (await open()).transaction(['photos', 'small'], mode);
  return new Promise((resolve, reject) => {
    const request = work(transaction.objectStore('photos'), transaction.objectStore('small'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

// Gives up on something that hangs.
export const inTime = (work) => Promise.race([
  work,
  new Promise((_, reject) => setTimeout(reject, PATIENCE_MS, new Error('This takes too long'))),
]);

export function loadImage(address) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This is not a picture'));
    image.src = address;
  });
}

export const isTall = (image) => image.naturalHeight > image.naturalWidth;

// The photo cut to 3 by 4 or 4 by 3, as most cameras take them, and no larger than needed. What
// has to go goes from both sides, or more from below than from above, where the faces are.
function shrink(image, longest) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const ratio = isTall(image) ? 3 / 4 : 4 / 3;
  const cutWidth = Math.min(width, height * ratio);
  const cutHeight = cutWidth / ratio;
  const scale = Math.min(1, longest / Math.max(cutWidth, cutHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cutWidth * scale);
  canvas.height = Math.round(cutHeight * scale);
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff'; // behind pictures that can be seen through
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(image, (width - cutWidth) / 2, (height - cutHeight) / 3, cutWidth, cutHeight, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.86);
}

// Keeps a photo that was chosen from the device.
export async function addPhoto(file) {
  const address = URL.createObjectURL(file);
  try {
    const image = await loadImage(address);
    const photo = shrink(image, LONGEST);
    const small = shrink(image, SMALL);
    await use('readwrite', (photos, smalls) => {
      const request = photos.add(photo);
      request.onsuccess = () => smalls.add(small, request.result);
      return request;
    });
  } finally {
    URL.revokeObjectURL(address);
  }
  // Asks the browser not to throw the photos away when it runs out of room.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

export const removePhoto = (number) => use('readwrite', (photos, smalls) => {
  smalls.delete(number);
  return photos.delete(number);
});

// The player's own photos, the newest first, as [number, small picture].
export async function ownPhotos() {
  try {
    const found = [];
    await inTime(use('readonly', (photos, smalls) => {
      const request = smalls.openCursor(null, 'prev');
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        found.push([cursor.key, cursor.value]);
        cursor.continue();
      };
      return request;
    }));
    return found;
  } catch (error) {
    return []; // private browsing: the other pictures are still there
  }
}

// Loads a picture that comes with the game by its name, or a photo by its number.
export async function loadPicture(name) {
  if (PICTURES.includes(name)) return loadImage(fileOf(name));
  const photo = await use('readonly', (photos) => photos.get(name));
  if (!photo) throw new Error('This photo is gone');
  return loadImage(photo);
}

// Loads the same picture in more detail, to look at closely, or gives null for a photo, which has
// no more than what is kept.
export async function loadFine(name) {
  if (!PICTURES.includes(name)) return null;
  const image = await loadImage(fineFileOf(name));
  // Unpacked already, so that it does not hold up the picture that glides. Browsers may refuse to do
  // so for a large picture, and can show it all the same.
  if (image.decode) await image.decode().catch(() => {});
  return image;
}

// Fetches the pictures that have never been opened, one after another, so that sw.js keeps them
// for playing without a connection. They are too large to be fetched before the first game.
export async function keepPictures() {
  if (!('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) return; // the next visit
  for (const name of PICTURES) {
    if (!(await caches.match(new URL(fileOf(name), location)))) await fetch(fileOf(name));
  }
}
