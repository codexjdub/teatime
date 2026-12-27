// The player's birthday. It is kept only on this device, never in these files, and is set by
// holding the version number on the home page.

import { load, save } from '../shared/storage.js';

// { month, day }, or null if it was never set.
export function birthday() {
  const { month, day } = load('birthday') || {};
  return Number.isInteger(month) && Number.isInteger(day) ? { month, day } : null;
}

// Null forgets it. Setting it brings the card again, even if it came this year.
export function keepBirthday(date) {
  save('birthday', date);
}

export function isBirthday(date) {
  const own = birthday();
  if (!own || date.getMonth() + 1 !== own.month) return false;
  const last = new Date(date.getFullYear(), own.month, 0).getDate(); // for one born on 29 February
  return date.getDate() === Math.min(own.day, last);
}

// The card comes once on each birthday, until the player has thanked for it.
export const isCardDue = (date) => isBirthday(date) && load('birthday').thanked !== date.getFullYear();

export function thank(date) {
  save('birthday', { ...load('birthday'), thanked: date.getFullYear() });
}
