// The rules of 數獨 and the puzzle maker. Squares are numbered 0 to 80, row by row, and the
// digits a square can still take are kept as bits: 1 << digit.

// `given` is how many numbers are printed. `skill` is the hardest reasoning a level can ask
// for: 1 finds a digit's only place, 2 also rules digits out with pairs, 3 with threes and
// crosses. `hard` is how many times at least a puzzle asks for more than 1.
export const LEVELS = {
  easy: { name: '簡單', given: 42, skill: 1, hard: 0 },
  medium: { name: '普通', given: 34, skill: 1, hard: 0 },
  hard: { name: '困難', given: 29, skill: 2, hard: 1 },
  expert: { name: '專家', given: 27, skill: 3, hard: 3 },
};

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const DIGITS = NINE.map((n) => n + 1);
const ALL = DIGITS.reduce((bits, digit) => bits | (1 << digit), 0);
const ROWS = NINE.map((y) => NINE.map((x) => y * 9 + x));
const COLUMNS = NINE.map((x) => NINE.map((y) => y * 9 + x));
const BOXES = NINE.map((b) => NINE.map((i) => (Math.floor(b / 3) * 3 + Math.floor(i / 3)) * 9 + (b % 3) * 3 + (i % 3)));
export const UNITS = [...ROWS, ...COLUMNS, ...BOXES];

// For each square, the 20 others in its row, column and box.
export const PEERS = Array.from({ length: 81 }, (_, i) => (
  [...new Set(UNITS.filter((unit) => unit.includes(i)).flat())].filter((other) => other !== i)
));

// Every pair of units that share squares, for ruling digits out of one through the other.
const CROSSINGS = UNITS.flatMap((unit) => UNITS
  .filter((other) => other !== unit && unit.filter((i) => other.includes(i)).length > 1)
  .map((other) => [unit, other]));

const choose = (list, count) => (count === 0 ? [[]] : list.flatMap((item, i) => choose(list.slice(i + 1), count - 1).map((rest) => [item, ...rest])));
const PAIRS = choose(NINE, 2);
const TRIPLES = choose(NINE, 3);

const size = (bits) => {
  let count = 0;
  for (let rest = bits; rest; rest &= rest - 1) count++;
  return count;
};
const digitOf = (bits) => 31 - Math.clz32(bits);

export function shuffled(list, random = Math.random) {
  const mixed = list.slice();
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

/* Solving like a person. A state is { values, can }, where `can` has the digits left for each
   square. Each step below returns whether it got any further. */

function place(state, square, digit) {
  state.values[square] = digit;
  state.can[square] = 0;
  for (const peer of PEERS[square]) state.can[peer] &= ~(1 << digit);
}

function start(values) {
  const state = { values: Array(81).fill(0), can: Array(81).fill(ALL) };
  values.forEach((digit, i) => { if (digit) place(state, i, digit); });
  return state;
}

// The first square whose digit is certain, as [square, digit]: a digit with one place left in
// a box, row or column, or a square with one digit left.
function findSingle({ can }) {
  for (let u = 26; u >= 0; u--) { // boxes first, as they are the easiest to see
    let once = 0;
    let more = 0;
    for (const i of UNITS[u]) {
      more |= once & can[i];
      once |= can[i];
    }
    once &= ~more;
    if (once) {
      const digit = digitOf(once);
      return [UNITS[u].find((i) => can[i] & (1 << digit)), digit];
    }
  }
  const square = can.findIndex((bits) => bits && !(bits & (bits - 1)));
  return square < 0 ? null : [square, digitOf(can[square])];
}

function removeFrom(state, squares, bits) {
  let further = false;
  for (const i of squares) {
    if (state.can[i] & bits) {
      state.can[i] &= ~bits;
      further = true;
    }
  }
  return further;
}

// When a digit's places in one unit all lie in another, the rest of that other unit loses it.
function useCrossings(state) {
  let further = false;
  for (const [unit, other] of CROSSINGS) {
    let inside = 0;
    let outside = 0;
    for (const i of unit) {
      if (other.includes(i)) inside |= state.can[i];
      else outside |= state.can[i];
    }
    const locked = inside & ~outside;
    if (locked && removeFrom(state, other.filter((i) => !unit.includes(i)), locked)) further = true;
  }
  return further;
}

// Two squares that share two digits, or three that share three: the rest of the unit loses
// them. And the reverse: digits that fit only in as many squares leave no room for others.
function useGroups(state, groups) {
  for (const unit of UNITS) {
    const places = [0, ...DIGITS.map((digit) => unit.reduce((bits, i, n) => (state.can[i] & (1 << digit) ? bits | (1 << n) : bits), 0))];
    for (const group of groups) {
      if (group.every((n) => state.can[unit[n]])) {
        const digits = group.reduce((bits, n) => bits | state.can[unit[n]], 0);
        if (size(digits) === group.length && removeFrom(state, unit.filter((_, n) => !group.includes(n)), digits)) return true;
      }
      if (group.every((n) => places[n + 1])) {
        const squares = group.reduce((bits, n) => bits | places[n + 1], 0);
        const digits = group.reduce((bits, n) => bits | (1 << (n + 1)), 0);
        if (size(squares) === group.length && removeFrom(state, unit.filter((_, n) => squares & (1 << n)), ALL & ~digits)) return true;
      }
    }
  }
  return false;
}

// A digit with the same two places in two rows takes those two columns, and the reverse.
function useCrosses(state) {
  for (const [lines, across] of [[ROWS, COLUMNS], [COLUMNS, ROWS]]) {
    for (const digit of DIGITS) {
      const places = lines.map((line) => line.reduce((bits, i, n) => (state.can[i] & (1 << digit) ? bits | (1 << n) : bits), 0));
      for (const [a, b] of PAIRS) {
        if (places[a] && places[a] === places[b] && size(places[a]) === 2) {
          const rest = NINE.filter((n) => places[a] & (1 << n)).flatMap((n) => across[n].filter((_, k) => k !== a && k !== b));
          if (removeFrom(state, rest, 1 << digit)) return true;
        }
      }
    }
  }
  return false;
}

// Fills every square by reasoning up to `skill`, and counts the times that takes more than
// finding a digit's only place. Gives -1 if it gets stuck. It never guesses, so when it gets
// through there is exactly one answer.
export function countHardSteps(values, skill) {
  const state = start(values);
  let count = 0;
  for (;;) {
    const single = findSingle(state);
    if (single) place(state, ...single);
    else if (!state.values.includes(0)) return count;
    else if (skill < 2) return -1;
    else {
      count++;
      const further = useCrossings(state) || useGroups(state, PAIRS)
        || (skill > 2 && (useGroups(state, TRIPLES) || useCrosses(state)));
      if (!further) return -1;
    }
  }
}

// The square that is easiest to work out next from `values`, which must all be right.
export function easiestSquare(values) {
  const single = findSingle(start(values));
  return single ? single[0] : values.indexOf(0);
}

/* Making puzzles */

function makeSolution(random) {
  const values = Array(81).fill(0);
  const fill = (can) => {
    let square = -1;
    for (let i = 0; i < 81; i++) {
      if (!values[i] && (square < 0 || size(can[i]) < size(can[square]))) square = i;
    }
    if (square < 0) return true;
    for (const digit of shuffled(DIGITS.filter((d) => can[square] & (1 << d)), random)) {
      values[square] = digit;
      const next = can.slice();
      for (const peer of PEERS[square]) next[peer] &= ~(1 << digit);
      if (fill(next)) return true;
    }
    values[square] = 0;
    return false;
  };
  fill(Array(81).fill(ALL));
  return values;
}

// Takes numbers away two by two, so that the pattern looks the same upside down, as long as
// the rest can still be worked out.
function takeAway(solution, { given, skill }, random) {
  const values = solution.slice();
  let left = 81;
  for (const square of shuffled(Array.from({ length: 41 }, (_, i) => i), random)) {
    const both = square === 40 ? [40] : [square, 80 - square];
    if (left - both.length < given) continue;
    both.forEach((i) => { values[i] = 0; });
    if (countHardSteps(values, skill) >= 0) left -= both.length;
    else both.forEach((i) => { values[i] = solution[i]; });
  }
  return values;
}

// A puzzle is { level, solution, given }: all 81 digits, and which of them are printed.
export function makePuzzle(level, random = Math.random) {
  const wanted = LEVELS[level];
  let best = null;
  for (let attempt = 1; ; attempt++) {
    const solution = makeSolution(random);
    const values = takeAway(solution, wanted, random);
    const hard = countHardSteps(values, wanted.skill);
    const puzzle = { level, solution, given: values.map(Boolean) };
    if (hard >= wanted.hard && values.filter(Boolean).length <= wanted.given + 1) return puzzle;
    if (!best || hard > best.hard) best = { puzzle, hard };
    // After a while, the hardest so far will do.
    if (attempt >= 80 && (best.hard > 0 || wanted.hard === 0)) return best.puzzle;
  }
}

export const isSolution = (values) => Array.isArray(values) && values.length === 81
  && UNITS.every((unit) => unit.reduce((bits, i) => bits | (1 << values[i]), 0) === ALL);

// For saved games, which may be damaged or from an older version.
export function isValidPuzzle(puzzle) {
  if (!puzzle || !LEVELS[puzzle.level] || !isSolution(puzzle.solution)) return false;
  return Array.isArray(puzzle.given) && puzzle.given.length === 81
    && puzzle.given.every((given) => typeof given === 'boolean') && puzzle.given.includes(false);
}
