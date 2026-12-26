// Puzzle maker and rules for 成語填字. No DOM in here, so it can be tested in Node.
//
// A puzzle has the same shape as in 數學填字, so that shared/crossword.js can play both:
//   numbers  [{ x, y, value, given }]  squares holding a character; blank when not given
//   sums     [{ at }]                  the idioms: four indexes into numbers
//   signs    []                        only for 數學填字
//   extras   [character]               loose characters that belong nowhere
//   edition  2                         see EDITION

import { shuffled } from '../shared/shuffle.js';
import { COMMON, IDIOMS } from './list.js';
import OTHERS from './others.js';

// How a level is made:
//   idioms   how many idioms
//   blanks   the fewest and most characters missing from one idiom
//   empty    how many idioms may miss all four
//   extras   how many loose characters belong nowhere
//   tricky   the extras are chosen to almost complete another idiom
//   sure     the share of idioms that may have only one possible answer at first sight
//   rare     less common idioms join in
export const LEVELS = {
  easy: { name: '簡單', idioms: { large: 8, small: 6 }, blanks: [2, 2], empty: 0, extras: { large: 0, small: 0 }, tricky: false, sure: 1, rare: false },
  medium: { name: '普通', idioms: { large: 10, small: 8 }, blanks: [2, 3], empty: 0, extras: { large: 4, small: 4 }, tricky: true, sure: 1, rare: false },
  hard: { name: '困難', idioms: { large: 11, small: 8 }, blanks: [3, 3], empty: 0, extras: { large: 5, small: 4 }, tricky: true, sure: 0.5, rare: true },
  expert: { name: '專家', idioms: { large: 12, small: 8 }, blanks: [3, 3], empty: 3, extras: { large: 6, small: 4 }, tricky: true, sure: 0.35, rare: true },
};

// How many squares fit across and down, and how many loose characters fit under the grid.
export const SIZES = {
  large: { across: 10, down: 10, loose: 40 },
  small: { across: 8, down: 8, loose: 27 },
};

// Puzzles of the first edition, before v12, were easier. Their times are kept apart.
export const EDITION = 2;

const EFFORT = 1000; // steps before a puzzle counts as too hard to check

const ALL = Object.keys(IDIOMS);
const KNOWN = [...ALL, ...OTHERS]; // every idiom the game accepts
const IS_KNOWN = new Set(KNOWN);

// The known idioms with a character in a place: KNOWN_AT[place][character]
const KNOWN_AT = [0, 1, 2, 3].map((place) => {
  const found = {};
  KNOWN.forEach((idiom) => { (found[idiom[place]] = found[idiom[place]] || []).push(idiom); });
  return found;
});

// Where each character can be found: { character: [[idiom, place], …] }
const PLACES = {};
ALL.forEach((idiom) => [...idiom].forEach((character, i) => {
  (PLACES[character] = PLACES[character] || []).push([idiom, i]);
}));

const pick = (list, random) => list[Math.floor(random() * list.length)];

export const isRight = (sum, values) => IS_KNOWN.has(values.join(''));

/* Laying out */

// The four squares of an idiom that starts at x, y
const squaresOf = ({ idiom, x, y, down }) => [...idiom].map((character, i) => ({
  x: down ? x : x + i,
  y: down ? y + i : y,
  character,
}));

// Crosses idioms from `pool`, a Set, at characters they share. Gives { cells, placed, left, top, width, height }, or
// null when it gets stuck.
function layOut(count, { across, down: most }, pool, random) {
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

  put({ idiom: pick([...pool], random), x: 0, y: 0, down: random() < 0.5 });
  while (placed.length < count) {
    const used = new Set(placed.map(({ idiom }) => idiom));
    const choices = placed.flatMap((place) => squaresOf(place).flatMap(({ x, y, character }) => PLACES[character]
      .filter(([idiom]) => !used.has(idiom) && pool.has(idiom))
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

// The loose characters of a puzzle: { character: how many }
function looseIn({ numbers, extras }) {
  const loose = {};
  [...numbers.filter(({ given }) => !given).map(({ value }) => value), ...extras]
    .forEach((character) => { loose[character] = (loose[character] || 0) + 1; });
  return loose;
}

// Whether an idiom fits these four squares, next to what is written and with what is loose.
function fits(idiom, at, values, loose) {
  for (let i = 0; i < 4; i++) {
    const written = values[at[i]];
    if (written ? written !== idiom[i] : !loose[idiom[i]]) return false;
  }
  for (let i = 0; i < 4; i++) { // the same character more than once
    if (values[at[i]] || idiom.indexOf(idiom[i]) === i) continue;
    let needed = 0;
    for (let k = 0; k < 4; k++) if (!values[at[k]] && idiom[k] === idiom[i]) needed++;
    if (needed > loose[idiom[i]]) return false;
  }
  return true;
}

// The idioms that fit each place at first sight.
export function firstSight(puzzle) {
  const values = puzzle.numbers.map(({ given, value }) => (given ? value : ''));
  const loose = looseIn(puzzle);
  return puzzle.sums.map(({ at }) => {
    const place = at.findIndex((square) => values[square]);
    const list = place < 0 ? KNOWN : KNOWN_AT[place][values[at[place]]];
    return list.filter((idiom) => fits(idiom, at, values, loose));
  });
}

// Counts the ways to fill the blanks with loose characters, up to `wanted`. A puzzle that takes
// too long to check counts as having too many.
export function countAnswers(puzzle, wanted = 2) {
  const values = puzzle.numbers.map(({ given, value }) => (given ? value : ''));
  const loose = looseIn(puzzle);
  let effort = EFFORT;

  // `open` holds the unfinished idioms, each with the idioms that may still go there.
  const search = (open) => {
    if (!open.length) return 1;
    effort--;
    if (effort < 0) return wanted;
    const next = open.reduce((best, sum) => (sum.choices.length < best.choices.length ? sum : best));
    let found = 0;
    for (const idiom of next.choices) {
      const filled = next.at.map((square, i) => [square, idiom[i]]).filter(([square]) => !values[square]);
      filled.forEach(([square, character]) => { values[square] = character; loose[character]--; });
      const left = [];
      const goesOn = open.every((sum) => {
        if (sum === next) return true;
        const choices = sum.choices.filter((choice) => fits(choice, sum.at, values, loose));
        left.push({ at: sum.at, choices });
        return choices.length > 0;
      });
      if (goesOn) found += search(left);
      filled.forEach(([square, character]) => { values[square] = ''; loose[character]++; });
      if (found >= wanted) break;
    }
    return found;
  };
  const choices = firstSight(puzzle);
  if (choices.some((list) => !list.length)) return 0;
  return Math.min(search(puzzle.sums.map(({ at }, i) => ({ at, choices: choices[i] }))), wanted);
}

/* Making */

// Takes characters away until every idiom misses as many as the level wants.
function chooseBlanks({ numbers, sums }, { blanks: [fewest, most], empty }, random) {
  const blanksIn = ({ at }) => at.filter((square) => !numbers[square].given).length;
  const order = shuffled(sums, random);
  const mostIn = (sum) => (order.indexOf(sum) < empty ? 4 : most);
  order.forEach((sum, i) => {
    const wanted = i < empty ? 4 : fewest + Math.floor(random() * (most - fewest + 1));
    shuffled(sum.at, random).forEach((square) => {
      if (blanksIn(sum) >= wanted || !numbers[square].given) return;
      if (sums.every((other) => !other.at.includes(square) || blanksIn(other) < mostIn(other))) numbers[square].given = false;
    });
  });
}

// Adds loose characters that belong nowhere. Tricky ones are the only character missing for
// another of the game's idioms to fit somewhere.
function addExtras(puzzle, count, tricky, random) {
  const loose = looseIn(puzzle);
  const wanted = !tricky ? [] : puzzle.sums.flatMap(({ at }) => {
    const blank = at.map((square) => (puzzle.numbers[square].given ? puzzle.numbers[square].value : ''));
    return ALL.filter((idiom) => blank.every((written, i) => !written || written === idiom[i]))
      .map((idiom) => [...new Set([...idiom].filter((character, i) => !blank[i]))]);
  });
  while (puzzle.extras.length < count) {
    const near = wanted.map((characters) => characters.filter((character) => !loose[character])).filter(({ length }) => length === 1);
    const extra = near.length ? pick(near, random)[0] : pick([...pick(ALL, random)], random);
    if (!loose[extra]) {
      loose[extra] = 1;
      puzzle.extras.push(extra);
    }
  }
}

export function makePuzzle(level, size, random = Math.random) {
  const { idioms, extras, tricky, sure, rare } = LEVELS[level];
  const pool = new Set(rare ? ALL : Object.keys(COMMON));
  for (;;) {
    const crossword = layOut(idioms[size], SIZES[size], pool, random);
    if (!crossword) continue;
    const { cells, placed, left, top, right, bottom } = crossword;
    const keys = [...cells.keys()];
    const puzzle = {
      level,
      edition: EDITION,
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
    chooseBlanks(puzzle, LEVELS[level], random);
    if (puzzle.numbers.filter(({ given }) => !given).length + extras[size] > SIZES[size].loose) continue;
    if (puzzle.sums.some(({ at }) => at.every((square) => puzzle.numbers[square].given))) continue;
    addExtras(puzzle, extras[size], tricky, random);
    const obvious = firstSight(puzzle).filter(({ length }) => length === 1).length;
    if (obvious <= sure * puzzle.sums.length && countAnswers(puzzle) === 1) return puzzle;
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
