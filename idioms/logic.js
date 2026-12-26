// Puzzle maker and rules for 成語填字. No DOM in here, so it can be tested in Node.
//
// A puzzle has the same shape as in 數學填字, so that shared/crossword.js can play both:
//   numbers  [{ x, y, value, given }]  squares holding a character; blank when not given
//   sums     [{ at }]                  the idioms: four indexes into numbers
//   signs    []                        only for 數學填字
//   extras   [character]               loose characters that belong nowhere

import { shuffled } from '../shared/shuffle.js';
import { IDIOMS } from './list.js';

// `blanks` is the fewest and most characters missing from one idiom.
export const LEVELS = {
  easy: { name: '簡單', idioms: { large: 5, small: 4 }, blanks: [1, 1], extras: 0 },
  medium: { name: '普通', idioms: { large: 7, small: 6 }, blanks: [1, 2], extras: 0 },
  hard: { name: '困難', idioms: { large: 9, small: 7 }, blanks: [2, 2], extras: 2 },
  expert: { name: '專家', idioms: { large: 11, small: 8 }, blanks: [2, 2], extras: 3 },
};

// How many squares fit across and down, and how many loose characters fit under the grid.
export const SIZES = {
  large: { across: 10, down: 10, loose: 20 },
  small: { across: 8, down: 9, loose: 16 },
};

const ALL = Object.keys(IDIOMS);
const EFFORT = 20000; // steps before a puzzle counts as too hard to check

// Where each character can be found: { character: [[idiom, place], …] }
const PLACES = {};
ALL.forEach((idiom) => [...idiom].forEach((character, i) => {
  (PLACES[character] = PLACES[character] || []).push([idiom, i]);
}));

const pick = (list, random) => list[Math.floor(random() * list.length)];

export const isRight = (sum, values) => IDIOMS[values.join('')] !== undefined;

/* Laying out */

// The four squares of an idiom that starts at x, y
const squaresOf = ({ idiom, x, y, down }) => [...idiom].map((character, i) => ({
  x: down ? x : x + i,
  y: down ? y + i : y,
  character,
}));

// Crosses idioms at characters they share. Gives { cells, placed, left, top, width, height }, or
// null when it gets stuck.
function layOut(count, { across, down: most }, random) {
  const cells = new Map(); // 'x,y' → character
  const placed = [];
  let edges = { left: 0, top: 0, right: 0, bottom: 0 };

  // The edges of the puzzle with this idiom in it, or null if it does not fit.
  const tryOut = (place) => {
    const { x, y, down } = place;
    const [dx, dy] = down ? [0, 1] : [1, 0];
    const at = (column, row) => cells.get(`${column},${row}`);
    if (at(x - dx, y - dy) || at(x + 4 * dx, y + 4 * dy)) return null;
    const fits = squaresOf(place).every((square) => {
      const here = at(square.x, square.y);
      // Away from a crossing, nothing may touch its sides.
      return here ? here === square.character : !at(square.x + dy, square.y + dx) && !at(square.x - dy, square.y - dx);
    });
    if (!fits) return null;
    const next = {
      left: Math.min(edges.left, x),
      top: Math.min(edges.top, y),
      right: Math.max(edges.right, x + 3 * dx),
      bottom: Math.max(edges.bottom, y + 3 * dy),
    };
    return next.right - next.left < across && next.bottom - next.top < most ? next : null;
  };
  const put = (place) => {
    edges = tryOut(place);
    squaresOf(place).forEach(({ x, y, character }) => cells.set(`${x},${y}`, character));
    placed.push(place);
  };

  put({ idiom: pick(ALL, random), x: 0, y: 0, down: random() < 0.5 });
  while (placed.length < count) {
    const used = new Set(placed.map(({ idiom }) => idiom));
    const choices = placed.flatMap((place) => squaresOf(place).flatMap(({ x, y, character }) => PLACES[character]
      .filter(([idiom]) => !used.has(idiom))
      .map(([idiom, i]) => ({ idiom, x: place.down ? x - i : x, y: place.down ? y : y - i, down: !place.down }))))
      .filter(tryOut);
    if (!choices.length) return null;
    // Idioms that cross more than one other make a better puzzle.
    const crossings = (place) => squaresOf(place).filter(({ x, y }) => cells.has(`${x},${y}`)).length;
    const ranked = choices.map((place) => ({ place, rank: crossings(place) + random() }));
    put(ranked.reduce((best, choice) => (choice.rank > best.rank ? choice : best)).place);
  }
  return { cells, placed, ...edges };
}

/* Solving */

// Counts the ways to fill the blanks with loose characters, up to `wanted`. A puzzle that takes
// too long to check counts as having too many.
export function countAnswers({ numbers, sums, extras }, wanted = 2) {
  const values = numbers.map(({ given, value }) => (given ? value : ''));
  const loose = {};
  [...numbers.filter(({ given }) => !given).map(({ value }) => value), ...extras]
    .forEach((character) => { loose[character] = (loose[character] || 0) + 1; });
  let effort = EFFORT;

  const fitting = ({ at }) => ALL.filter((idiom) => {
    const needed = {};
    return at.every((square, i) => {
      if (values[square]) return values[square] === idiom[i];
      needed[idiom[i]] = (needed[idiom[i]] || 0) + 1;
      return needed[idiom[i]] <= (loose[idiom[i]] || 0);
    });
  });
  const search = () => {
    effort--;
    if (effort < 0) return wanted;
    let next = null; // the unfinished idiom with the fewest choices
    for (const sum of sums) {
      const isFull = sum.at.every((square) => values[square]);
      const choices = fitting(sum);
      if (!choices.length) return 0;
      if (!isFull && (!next || choices.length < next.choices.length)) next = { sum, choices };
    }
    if (!next) return 1;
    let found = 0;
    for (const idiom of next.choices) {
      const filled = next.sum.at.map((square, i) => [square, idiom[i]]).filter(([square]) => !values[square]);
      filled.forEach(([square, character]) => { values[square] = character; loose[character]--; });
      found += search();
      filled.forEach(([square, character]) => { values[square] = ''; loose[character]++; });
      if (found >= wanted) break;
    }
    return found;
  };
  return Math.min(search(), wanted);
}

/* Making */

function chooseBlanks({ numbers, sums }, [fewest, most], random) {
  const blanksIn = ({ at }) => at.filter((square) => !numbers[square].given).length;
  shuffled(sums, random).forEach((sum) => {
    const wanted = fewest + Math.floor(random() * (most - fewest + 1));
    shuffled(sum.at, random).forEach((square) => {
      if (blanksIn(sum) >= wanted || !numbers[square].given) return;
      if (sums.every((other) => !other.at.includes(square) || blanksIn(other) < most)) numbers[square].given = false;
    });
  });
}

export function makePuzzle(level, size, random = Math.random) {
  const { idioms, blanks, extras } = LEVELS[level];
  for (;;) {
    const crossword = layOut(idioms[size], SIZES[size], random);
    if (!crossword) continue;
    const { cells, placed, left, top, right, bottom } = crossword;
    const keys = [...cells.keys()];
    const puzzle = {
      level,
      width: right - left + 1,
      height: bottom - top + 1,
      numbers: keys.map((key) => {
        const [x, y] = key.split(',').map(Number);
        return { x: x - left, y: y - top, value: cells.get(key), given: true };
      }),
      signs: [],
      sums: placed.map((place) => ({ at: squaresOf(place).map(({ x, y }) => keys.indexOf(`${x},${y}`)), ops: [], signs: [] })),
      extras: [],
    };
    chooseBlanks(puzzle, blanks, random);
    const missing = puzzle.numbers.filter(({ given }) => !given).map(({ value }) => value);
    if (missing.length + extras > SIZES[size].loose) continue;
    if (puzzle.sums.some(({ at }) => at.every((square) => puzzle.numbers[square].given))) continue;
    while (puzzle.extras.length < extras) {
      const extra = pick([...pick(ALL, random)], random);
      if (!missing.includes(extra) && !puzzle.extras.includes(extra)) puzzle.extras.push(extra);
    }
    if (countAnswers(puzzle) === 1) return puzzle;
  }
}

// Checks a saved puzzle before it is used.
export function isValidPuzzle(puzzle) {
  const whole = (n, from, to) => Number.isInteger(n) && n >= from && n <= to;
  const isCharacter = (value) => typeof value === 'string' && value.length === 1 && PLACES[value] !== undefined;
  if (!puzzle || !LEVELS[puzzle.level] || !whole(puzzle.width, 1, 10) || !whole(puzzle.height, 1, 10)) return false;
  const { width, height, numbers, signs, sums, extras } = puzzle;
  if (![numbers, signs, sums, extras].every(Array.isArray) || !numbers.length || !sums.length || signs.length) return false;
  if (!numbers.every((n) => n && whole(n.x, 0, width - 1) && whole(n.y, 0, height - 1) && isCharacter(n.value) && typeof n.given === 'boolean')) return false;
  if (!extras.every(isCharacter)) return false;
  return sums.every((sum) => sum && Array.isArray(sum.at) && Array.isArray(sum.signs) && !sum.signs.length && sum.at.length === 4
    && sum.at.every((i) => whole(i, 0, numbers.length - 1)) && isRight(sum, sum.at.map((i) => numbers[i].value)));
}
