import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, SIZES, isRight, isValidPuzzle, makePuzzle, solve } from '../numbers/logic.js';

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('sums are checked properly', () => {
  assert.ok(isRight(['+'], [2, 3, 5]) && isRight(['−'], [9, 4, 5]) && isRight(['×'], [6, 7, 42]) && isRight(['÷'], [42, 6, 7]));
  assert.ok(isRight(['−', '+'], [17, 4, 23, 36]));
  assert.ok(!isRight(['+'], [2, 3, 6]) && !isRight(['÷'], [43, 6, 7]) && !isRight(['−', '+'], [17, 4, 23, 35]));
});

for (const level of Object.keys(LEVELS)) {
  for (const size of Object.keys(SIZES)) {
    test(`${level}, ${size}: puzzles are sound and have one answer`, () => {
      for (let seed = 1; seed <= 60; seed++) {
        const puzzle = makePuzzle(level, size, seeded(seed * 7919));
        const { numbers, signs, sums, width, height } = puzzle;
        const { across, down, blanks } = SIZES[size];
        assert.ok(isValidPuzzle(puzzle));
        assert.ok(width <= across * 2 - 1 && height <= down * 2 - 1);
        assert.equal(sums.length, LEVELS[level].sums[size]);
        assert.ok(numbers.every((n) => n.value >= 1 && n.value <= LEVELS[level].most));
        assert.ok(sums.every((sum) => sum.ops.every((op) => LEVELS[level].ops.includes(op))));
        const loose = numbers.filter((n) => !n.given);
        assert.ok(loose.length >= 4 && loose.length <= blanks, `${loose.length} blanks`);

        const places = [...numbers, ...signs].map(({ x, y }) => `${x},${y}`);
        assert.equal(new Set(places).size, places.length, 'two things share a square');

        const { solutions, complete } = solve(puzzle, 2, 100000);
        assert.ok(complete && solutions.length === 1, `seed ${seed} has ${solutions.length} answers`);
        assert.deepEqual(solutions[0], numbers.map((n) => n.value));
      }
    });
  }
}

test('damaged puzzles are refused', () => {
  const puzzle = makePuzzle('medium', 'small', seeded(5));
  const damage = (change) => { const copy = JSON.parse(JSON.stringify(puzzle)); change(copy); return copy; };
  assert.ok(isValidPuzzle(damage(() => {})));
  assert.ok(!isValidPuzzle(null) && !isValidPuzzle({}));
  assert.ok(!isValidPuzzle(damage((p) => { p.numbers[p.sums[0].at[0]].value++; })));
  assert.ok(!isValidPuzzle(damage((p) => { p.sums[0].at[0] = 99; })));
  assert.ok(!isValidPuzzle(damage((p) => { p.level = 'other'; })));
});
