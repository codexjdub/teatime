import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVELS, PEERS, UNITS, countHardSteps, easiestSquare, isSolution, isValidPuzzle, makePuzzle } from '../sudoku/logic.js';

// The same "random" numbers every time.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const printed = (puzzle) => puzzle.solution.map((digit, i) => (puzzle.given[i] ? digit : 0));

// Counts answers by trying everything, without the reasoning of the puzzle maker. Stops at two.
function countAnswers(values) {
  let square = -1;
  let options = null;
  for (let i = 0; i < 81; i++) {
    if (values[i]) continue;
    const left = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => PEERS[i].every((peer) => values[peer] !== digit));
    if (!options || left.length < options.length) {
      square = i;
      options = left;
    }
  }
  if (!options) return 1;
  let count = 0;
  for (const digit of options) {
    values[square] = digit;
    count += countAnswers(values);
    values[square] = 0;
    if (count > 1) break;
  }
  return count;
}

test('every row, column and box has nine squares, and each square sees twenty others', () => {
  assert.equal(UNITS.length, 27);
  assert.ok(UNITS.every((unit) => new Set(unit).size === 9));
  assert.ok(PEERS.every((peers) => peers.length === 20));
});

for (const level of Object.keys(LEVELS)) {
  test(`${level} puzzles have exactly one answer and suit their level`, () => {
    const random = seeded(2026);
    const seen = new Set();
    for (let i = 0; i < 25; i++) {
      const puzzle = makePuzzle(level, random);
      const values = printed(puzzle);
      const { given, skill } = LEVELS[level];
      const count = values.filter(Boolean).length;
      assert.ok(isValidPuzzle(puzzle));
      assert.ok(count >= given && count <= given + 6, `${count} printed numbers`);
      assert.ok(countHardSteps(values, skill) >= 0, 'can be solved without guessing');
      assert.equal(countAnswers(values), 1);
      if (skill > 1) assert.equal(countHardSteps(values, 1), -1, 'is harder than the easy levels');
      seen.add(values.join(''));
    }
    assert.equal(seen.size, 25);
  });
}

test('a puzzle with two answers is never called solvable', () => {
  const { solution } = makePuzzle('easy', seeded(5));
  // Two rows of one band swap two digits: taking those four squares away leaves two answers.
  for (let a = 0; a < 81; a++) {
    for (const b of PEERS[a]) {
      if (Math.floor(a / 9) !== Math.floor(b / 9)) continue;
      const c = solution.findIndex((digit, i) => i % 9 === a % 9 && digit === solution[b]);
      const d = Math.floor(c / 9) * 9 + (b % 9);
      if (solution[d] !== solution[a] || new Set([a, b, c, d]).size < 4) continue;
      const values = solution.map((digit, i) => ([a, b, c, d].includes(i) ? 0 : digit));
      if (countAnswers(values.slice()) !== 2) continue;
      assert.equal(countHardSteps(values, 3), -1);
      return;
    }
  }
  assert.fail('no such squares in this grid');
});

test('the hint square is empty and can be worked out', () => {
  const puzzle = makePuzzle('medium', seeded(9));
  const values = printed(puzzle);
  while (values.includes(0)) {
    const square = easiestSquare(values);
    assert.equal(values[square], 0);
    values[square] = puzzle.solution[square];
  }
  assert.ok(isSolution(values));
});

test('damaged puzzles are refused', () => {
  const puzzle = makePuzzle('easy', seeded(3));
  assert.ok(isValidPuzzle(JSON.parse(JSON.stringify(puzzle))));
  assert.ok(!isValidPuzzle(null));
  assert.ok(!isValidPuzzle({ ...puzzle, level: 'none' }));
  assert.ok(!isValidPuzzle({ ...puzzle, solution: puzzle.solution.slice(1) }));
  assert.ok(!isValidPuzzle({ ...puzzle, solution: puzzle.solution.map((d, i) => (i ? d : (d % 9) + 1)) }));
  assert.ok(!isValidPuzzle({ ...puzzle, given: puzzle.given.map(Number) }));
  assert.ok(!isValidPuzzle({ ...puzzle, given: puzzle.given.map(() => true) }));
});
