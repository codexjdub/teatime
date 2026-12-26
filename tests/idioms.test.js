import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { IDIOMS } from '../idioms/list.js';
import { LEVELS, SIZES, countAnswers, isRight, isValidPuzzle, makePuzzle } from '../idioms/logic.js';

// The same random numbers every time, so a failure can be repeated.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const puzzles = Object.keys(LEVELS).flatMap((level) => Object.keys(SIZES)
  .flatMap((size) => Array.from({ length: 40 }, (_, i) => ({ level, size, puzzle: makePuzzle(level, size, seeded(i * 7919 + 1)) }))));
const blanksIn = (puzzle) => puzzle.numbers.filter(({ given }) => !given).length;

test('every idiom has four Chinese characters and a short meaning', () => {
  const list = Object.entries(IDIOMS);
  assert.ok(list.length >= 300);
  for (const [idiom, meaning] of list) {
    assert.match(idiom, /^[\u4e00-\u9fff]{4}$/, idiom);
    assert.match(meaning, /^[\u4e00-\u9fff，；]{2,14}$/, `${idiom} ${meaning}`);
  }
});

test('no idiom is listed twice', () => {
  const lines = readFileSync(new URL('../idioms/list.js', import.meta.url), 'utf8').match(/^ {2}.{4}: /gm);
  assert.equal(lines.length, Object.keys(IDIOMS).length);
});

test('the brush font has every character', () => {
  const kept = readFileSync(new URL('../fonts/characters.txt', import.meta.url), 'utf8');
  for (const character of Object.keys(IDIOMS).join('')) assert.ok(kept.includes(character), `renew the font for ${character}`);
});

test('every puzzle has exactly one answer', () => {
  for (const { level, size, puzzle } of puzzles) assert.equal(countAnswers(puzzle), 1, `${level} ${size}`);
});

test('a puzzle with two answers is noticed', () => {
  const square = (value, x, given) => ({ value, x, y: 0, given });
  const row = [square('山', 0, true), square('明', 1, false), square('水', 2, true), square('秀', 3, true)];
  const puzzle = { numbers: row, sums: [{ at: [0, 1, 2, 3] }], extras: [] };
  assert.equal(countAnswers(puzzle), 1);
  assert.equal(countAnswers({ ...puzzle, extras: ['清'] }), 2);
});

test('puzzles suit their level and fit the screen', () => {
  for (const { level, size, puzzle } of puzzles) {
    const { idioms, blanks, extras } = LEVELS[level];
    assert.equal(puzzle.sums.length, idioms[size]);
    assert.equal(puzzle.extras.length, extras);
    assert.ok(puzzle.width <= SIZES[size].across && puzzle.height <= SIZES[size].down);
    assert.ok(blanksIn(puzzle) + extras <= SIZES[size].loose);
    for (const { at } of puzzle.sums) {
      const missing = at.filter((i) => !puzzle.numbers[i].given).length;
      assert.ok(missing >= 1 && missing <= blanks[1], `${level}: ${missing} missing`);
    }
    const missing = puzzle.numbers.filter(({ given }) => !given).map(({ value }) => value);
    for (const extra of puzzle.extras) assert.ok(!missing.includes(extra));
  }
});

test('squares that touch always belong to the same idiom', () => {
  for (const { puzzle } of puzzles) {
    puzzle.numbers.forEach((a, i) => puzzle.numbers.forEach((b, j) => {
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return;
      assert.ok(puzzle.sums.some(({ at }) => at.includes(i) && at.includes(j)));
    }));
  }
});

test('puzzles differ', () => {
  const all = new Set(puzzles.map(({ puzzle }) => JSON.stringify(puzzle)));
  assert.equal(all.size, puzzles.length);
});

test('saved puzzles are checked', () => {
  const copy = () => JSON.parse(JSON.stringify(puzzles[0].puzzle));
  assert.ok(puzzles.every(({ puzzle }) => isValidPuzzle(puzzle)));
  assert.ok(!isValidPuzzle(null));
  const spoil = [(p) => { p.level = 'x'; }, (p) => { p.numbers[0].value = 7; }, (p) => { p.numbers[0].value = '天地'; }, (p) => { p.sums[0].at = [0, 1]; }, (p) => { p.sums[0].at.reverse(); }, (p) => { delete p.extras; }, (p) => { p.width = 99; }];
  for (const change of spoil) {
    const puzzle = copy();
    change(puzzle);
    assert.ok(!isValidPuzzle(puzzle), String(change));
  }
});

test('only listed idioms are right', () => {
  assert.ok(isRight({}, [...'風和日麗']));
  assert.ok(!isRight({}, [...'風和日山']));
});
