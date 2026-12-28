// The highest level at which each picture was finished, kept on this device: { picture: level }.
// `picture` is a name or a number, see photos.js.

import { load, save } from '../shared/storage.js';
import { LEVELS } from './logic.js';

const KEY = 'jigsaw-seals';
const ORDER = Object.keys(LEVELS);

function seals() {
  const saved = load(KEY);
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}

// The level of the seal on this picture, or null while it was never finished.
export function sealOf(picture) {
  const level = seals()[picture];
  return ORDER.includes(level) ? level : null;
}

// Puts a seal on a finished picture, unless there is a better one already.
export function seal(picture, level) {
  if (ORDER.indexOf(level) > ORDER.indexOf(sealOf(picture))) save(KEY, { ...seals(), [picture]: level });
}

export function unseal(picture) {
  const others = seals();
  delete others[picture];
  save(KEY, others);
}
