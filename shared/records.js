// The best score, the fastest times and how many games were finished, kept on this device.

import { load, save } from './storage.js';

export const timeText = (time) => [Math.floor(time / 60), time % 60].map((n) => String(n).padStart(2, '0')).join(':');

// The best result so far, or null if there is none yet.
export function best(name) {
  const value = (load('records') || {})[name];
  return Number.isFinite(value) && value >= 0 ? value : null;
}

// In the puzzle games, the level's best result is kept under one of these and the level. The
// sums came first and have nothing in front; the idioms and the jigsaw have their edition, see
// their logic.js.
export const PREFIXES = { numbers: '', sudoku: 'sudoku-', idioms: 'idioms2-', sayings: 'sayings-', riddles: 'riddles-', jigsaw: 'jigsaw2-' };
const EARLIER = ['jigsaw-']; // easier than now, but a rank that was reached there stays

// The last of `levels` that was finished in any puzzle game, or null if there is none yet.
export function highest(levels) {
  const isFinished = (level) => Object.values(PREFIXES).concat(EARLIER).some((prefix) => best(prefix + level) !== null);
  return levels.filter(isFinished).pop() || null;
}

// Keeps `value` if it is the best so far. Gives the earlier best, and whether it was beaten;
// a first result beats nothing. `lowest` is for times, where less is better.
export function keepBest(name, value, lowest = false) {
  const before = best(name);
  const better = before === null || (lowest ? value < before : value > before);
  if (better) save('records', { ...load('records'), [name]: value });
  return { before, beaten: better && before !== null };
}

// How many games of 'numbers', 'sudoku', 'idioms', 'sayings', 'riddles' or 'jigsaw' were finished. Counting began
// with v23, so there can be a best result without any.
export function finished(game) {
  const count = (load('finished') || {})[game];
  return Number.isInteger(count) && count > 0 ? count : 0;
}

export function countFinished(game) {
  save('finished', { ...load('finished'), [game]: finished(game) + 1 });
}
