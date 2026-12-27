// The unfinished puzzles are kept on this device, one for each picture, with the latest first:
// [{ picture, puzzle, seconds }]. `picture` is a name or a number, see photos.js.

import { load, save } from '../shared/storage.js';
import { isValidPuzzle, placedIn } from './logic.js';

const KEY = 'jigsaw-unfinished';

const isWhole = (one) => Boolean(one) && ['string', 'number'].includes(typeof one.picture)
  && isValidPuzzle(one.puzzle) && Number.isInteger(one.seconds);

export function unfinished() {
  const saved = load(KEY);
  return Array.isArray(saved) ? saved.filter(isWhole) : [];
}

// The one with this picture, if any piece of it was placed yet.
export const begunWith = (picture) => unfinished().find((one) => one.picture === picture && placedIn(one.puzzle) > 0);

// Others without a single piece in place are not worth keeping.
export function keep(one) {
  save(KEY, [one, ...unfinished().filter((other) => other.picture !== one.picture && placedIn(other.puzzle) > 0)]);
}

export function forget(picture) {
  save(KEY, unfinished().filter((one) => one.picture !== picture));
}

// Until v33 there was only one, and it was kept together with the level.
export function adopt() {
  const { level, picture, puzzle, seconds } = load('jigsaw') || {};
  if (!puzzle) return;
  const one = { picture, puzzle, seconds };
  if (isWhole(one)) keep(one);
  save('jigsaw', { level });
}
