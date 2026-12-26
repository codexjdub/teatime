// Puzzle maker and rules for 數學填字. No DOM in here, so it can be tested in Node.
//
// A puzzle is { level, width, height, numbers, signs, sums }:
//   numbers  [{ x, y, value, given }]  squares holding a number; blank when not given
//   signs    [{ x, y, text }]          squares holding + − × ÷ =
//   sums     [{ at, ops, signs }]      at: indexes into numbers, the last one is the answer
// Numbers sit on even rows and columns, so two sums can only meet at a number.

export const LEVELS = {
  easy: { name: '簡單', ops: '+−', most: 20, sums: { large: 7, small: 6 }, given: 0.45, long: 0 },
  medium: { name: '普通', ops: '+−×', most: 50, sums: { large: 9, small: 7 }, given: 0.36, long: 0 },
  hard: { name: '困難', ops: '+−×÷', most: 100, sums: { large: 11, small: 8 }, given: 0.28, long: 0.1 },
  expert: { name: '專家', ops: '+−×÷', most: 150, sums: { large: 13, small: 9 }, given: 0.18, long: 0.25 },
};

// How many numbers fit across and down, and how many loose numbers fit under the grid.
export const SIZES = {
  large: { across: 7, down: 7, blanks: 20 },
  small: { across: 5, down: 6, blanks: 16 },
};

const pick = (list, random) => list[Math.floor(random() * list.length)];
const between = (from, to, random) => from + Math.floor(random() * (to - from + 1));

export function shuffled(list, random = Math.random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* Arithmetic. Long sums only use + and −, so they simply read from left to right. */

const signed = (op, n) => (op === '−' ? -n : n);

export function isRight(ops, values) {
  const answer = values[values.length - 1];
  if (ops[0] === '×') return values[0] * values[1] === answer;
  if (ops[0] === '÷') return values[1] * answer === values[0];
  return ops.reduce((total, op, i) => total + signed(op, values[i + 1]), values[0]) === answer;
}

// The value the one missing number must have, or null when no whole number from 1 up works.
function missingValue(ops, values, missing) {
  const [a, b, c] = values;
  let found;
  if (ops[0] === '×') found = [c / b, c / a, a * b][missing];
  else if (ops[0] === '÷') found = [b * c, a / c, a / b][missing];
  else {
    const last = values.length - 1;
    const total = values.reduce((sum, n, i) => {
      if (i === missing) return sum;
      if (i === last) return sum - n;
      return sum + (i === 0 ? n : signed(ops[i - 1], n));
    }, 0);
    // total + (sign of the missing number) × found = 0
    found = missing === last || (missing > 0 && ops[missing - 1] === '−') ? total : -total;
  }
  return Number.isInteger(found) && found >= 1 ? found : null;
}

/* Solving */

// Finds up to `wanted` different ways to fill the blanks with the loose numbers.
// `complete` is false when the search was cut short.
export function solve(puzzle, wanted = 2, effort = 2500) {
  const values = puzzle.numbers.map((n) => (n.given ? n.value : 0));
  const left = new Map();
  puzzle.numbers.forEach((n) => { if (!n.given) left.set(n.value, (left.get(n.value) || 0) + 1); });
  const loose = [...left.keys()];
  const solutions = [];
  let steps = 0;

  const put = (i, value) => { values[i] = value; left.set(value, left.get(value) - 1); };
  const lift = (i) => { left.set(values[i], left.get(values[i]) + 1); values[i] = 0; };
  const available = (value) => value !== null && left.get(value) > 0;

  // The ways to fill a sum with two blanks, as pairs of values.
  function optionsFor(sum, blanks) {
    const trial = sum.at.map((i) => values[i]);
    const options = [];
    for (const value of loose) {
      if (!available(value)) continue;
      trial[blanks[0]] = value;
      const other = missingValue(sum.ops, trial, blanks[1]);
      if (available(other) && (other !== value || left.get(value) > 1)) options.push([value, other]);
    }
    return options;
  }

  function search() {
    if (++steps > effort) return;
    let best = null;
    for (const sum of puzzle.sums) {
      const blanks = [];
      sum.at.forEach((i, n) => { if (!values[i]) blanks.push(n); });
      let options;
      if (blanks.length === 0) {
        if (!isRight(sum.ops, sum.at.map((i) => values[i]))) return;
        continue;
      } else if (blanks.length === 1) {
        const value = missingValue(sum.ops, sum.at.map((i) => values[i]), blanks[0]);
        options = available(value) ? [[value]] : [];
      } else if (blanks.length === 2) {
        options = optionsFor(sum, blanks);
      } else {
        if (!best) best = { sum, blanks: blanks.slice(0, 1), options: null };
        continue;
      }
      if (options.length === 0) return;
      if (!best || !best.options || options.length < best.options.length) best = { sum, blanks, options };
      if (options.length === 1) break;
    }
    if (!best) {
      solutions.push(values.slice());
      return;
    }
    const options = best.options || loose.filter(available).map((value) => [value]);
    const squares = best.blanks.map((n) => best.sum.at[n]);
    for (const option of options) {
      option.forEach((value, n) => put(squares[n], value));
      search();
      squares.forEach(lift);
      if (solutions.length >= wanted || steps > effort) return;
    }
  }

  search();
  return { solutions, complete: steps <= effort };
}

/* Making puzzles */

// Chooses signs and values for a sum whose crossing numbers are already known (0 = free).
function fillSum(known, level, random) {
  const { ops: allowed, most } = LEVELS[level];
  for (let attempt = 0; attempt < 40; attempt++) {
    const values = known.slice();
    const ops = values.length === 4
      ? [pick('+−', random), pick('+−', random)]
      : [pick(allowed, random)];
    const free = values.flatMap((n, i) => (n ? [] : [i]));
    if (free.length) {
      // Leave one number to be worked out. For × and ÷ that is the biggest one if possible.
      const biggest = { '×': 2, '÷': 0 }[ops[0]];
      const last = free.includes(biggest) ? biggest : pick(free, random);
      for (const i of free) if (i !== last) values[i] = biggest === undefined ? between(1, Math.ceil(most / 2), random) : between(2, 12, random);
      values[last] = missingValue(ops, values, last) || 0;
    }
    const lowest = ops[0] === '×' || ops[0] === '÷' ? 2 : 1;
    const fine = values.every((n, i) => n >= (known[i] ? 1 : lowest) && n <= most)
      && (values.length < 4 || values[0] + signed(ops[0], values[1]) > 0);
    if (fine && isRight(ops, values)) return { ops, values };
  }
  return null;
}

// Grows a crossword of sums, each new one crossing the ones before it.
function layOut(level, size, random) {
  const { across, down } = SIZES[size];
  const target = LEVELS[level].sums[size];
  const squares = new Map(); // "column,row" → { value, across, down }: which directions use it
  const sums = [];
  const key = (column, row) => `${column},${row}`;

  function tryAt(column, row, direction, length) {
    const keys = [];
    for (let i = 0; i < length; i++) {
      const c = column + (direction === 'across' ? i : 0);
      const r = row + (direction === 'down' ? i : 0);
      if (c < 0 || r < 0 || c >= across || r >= down) return false;
      const square = squares.get(key(c, r));
      if (square && square[direction]) return false;
      keys.push(key(c, r));
    }
    const known = keys.map((k) => (squares.has(k) ? squares.get(k).value : 0));
    if (sums.length && !known.some(Boolean)) return false;
    const filled = fillSum(known, level, random);
    if (!filled) return false;
    keys.forEach((k, i) => {
      if (!squares.has(k)) squares.set(k, { value: filled.values[i] });
      squares.get(k)[direction] = true;
    });
    sums.push({ keys, direction, ops: filled.ops });
    return true;
  }

  for (let attempt = 0; attempt < 500 && sums.length < target; attempt++) {
    const length = random() < LEVELS[level].long ? 4 : 3;
    const direction = pick(['across', 'down'], random);
    tryAt(between(0, across - 1, random), between(0, down - 1, random), direction, length);
  }
  return sums.length === target ? { squares, sums } : null;
}

// Turns the crossword into squares on the grid, trimmed to the part in use.
function toPuzzle(level, { squares, sums }) {
  const places = [...squares.keys()].map((k) => k.split(',').map(Number));
  const left = Math.min(...places.map(([c]) => c));
  const top = Math.min(...places.map(([, r]) => r));
  const index = new Map([...squares.keys()].map((k, i) => [k, i]));
  const numbers = [...squares.values()].map(({ value }, i) => (
    { x: (places[i][0] - left) * 2, y: (places[i][1] - top) * 2, value, given: false }));
  const signs = [];
  const finished = sums.map(({ keys, direction, ops }) => {
    const at = keys.map((k) => index.get(k));
    const own = [...ops, '='].map((text, i) => {
      const { x, y } = numbers[at[i]];
      signs.push(direction === 'across' ? { x: x + 1, y, text } : { x, y: y + 1, text });
      return signs.length - 1;
    });
    return { at, ops, signs: own };
  });
  return {
    level,
    width: Math.max(...numbers.map((n) => n.x)) + 1,
    height: Math.max(...numbers.map((n) => n.y)) + 1,
    numbers,
    signs,
    sums: finished,
  };
}

// Shows a few numbers, then more until there is exactly one way to fill in the rest.
function chooseGivens(puzzle, size, random) {
  const { numbers } = puzzle;
  const order = shuffled(numbers, random);
  const start = Math.max(Math.round(numbers.length * LEVELS[puzzle.level].given), numbers.length - SIZES[size].blanks);
  order.slice(0, start).forEach((n) => { n.given = true; });
  for (;;) {
    const { solutions, complete } = solve(puzzle);
    if (complete && solutions.length === 1) return;
    // Show a number that the two answers disagree on, which rules one of them out.
    const differs = solutions.length === 2 ? numbers.filter((n, i) => solutions[0][i] !== solutions[1][i]) : [];
    pick(differs.length ? differs : numbers.filter((n) => !n.given), random).given = true;
  }
}

export function makePuzzle(level, size, random = Math.random) {
  for (;;) {
    const crossword = layOut(level, size, random);
    if (!crossword) continue;
    const puzzle = toPuzzle(level, crossword);
    chooseGivens(puzzle, size, random);
    return puzzle;
  }
}

// Checks a saved puzzle before it is used.
export function isValidPuzzle(puzzle) {
  const whole = (n, from, to) => Number.isInteger(n) && n >= from && n <= to;
  if (!puzzle || !LEVELS[puzzle.level] || !whole(puzzle.width, 1, 13) || !whole(puzzle.height, 1, 13)) return false;
  const { width, height, numbers, signs, sums } = puzzle;
  if (![numbers, signs, sums].every((list) => Array.isArray(list) && list.length > 0)) return false;
  const inside = (square) => square && whole(square.x, 0, width - 1) && whole(square.y, 0, height - 1);
  if (!numbers.every((n) => inside(n) && whole(n.value, 1, 999) && typeof n.given === 'boolean')) return false;
  if (!signs.every((s) => inside(s) && typeof s.text === 'string' && '+−×÷='.includes(s.text))) return false;
  return sums.every((sum) => sum && Array.isArray(sum.at) && Array.isArray(sum.ops) && Array.isArray(sum.signs)
    && sum.at.every((i) => whole(i, 0, numbers.length - 1)) && sum.signs.every((i) => whole(i, 0, signs.length - 1))
    && sum.at.length === sum.ops.length + 2 && isRight(sum.ops, sum.at.map((i) => numbers[i].value)));
}
