// The pictures to choose from: those that come with the game, and the player's own photos, which
// are kept on this device and never leave it.

// Drawn for the game; each is a file in this folder.
export const PICTURES = { harbour: '維港', dimsum: '點心', moon: '中秋', pond: '金魚' };

const LONGEST = 1600; // pixels along the longer side, enough for a whole iPad
const SMALL = 480;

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
    await use('readonly', (photos, smalls) => {
      const request = smalls.openCursor(null, 'prev');
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        found.push([cursor.key, cursor.value]);
        cursor.continue();
      };
      return request;
    });
    return found;
  } catch (error) {
    return []; // private browsing: the other pictures are still there
  }
}

// Loads a picture by its name in PICTURES, or a photo by its number.
export async function loadPicture(name) {
  if (PICTURES[name]) return loadImage(`${name}.svg`);
  const photo = await use('readonly', (photos) => photos.get(name));
  if (!photo) throw new Error('This photo is gone');
  return loadImage(photo);
}
