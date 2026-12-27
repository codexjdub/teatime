import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { EDITION, KNOB, LEVELS, finishesLine, gridOf, isValidPuzzle, makePuzzle, piecesIn, sidesOf, take, trace } from '../jigsaw/logic.js';
import { NATURE, PAINTINGS, VIEWS } from '../jigsaw/pictures.js';

const LEVEL_KEYS = Object.keys(LEVELS);
const shapes = LEVEL_KEYS.flatMap((level) => [false, true].map((isTall) => ({ level, isTall })));

// Writes down the points a piece is drawn with, rounded so that they can be compared.
function pointsOf(puzzle, piece, size = 100) {
  const { across } = gridOf(puzzle);
  const points = [];
  const keep = (...numbers) => {
    for (let i = 0; i < numbers.length; i += 2) points.push(`${Math.round(numbers[i] * 10)},${Math.round(numbers[i + 1] * 10)}`);
  };
  const pen = { moveTo: keep, lineTo: keep, bezierCurveTo: keep, closePath() {} };
  trace(pen, sidesOf(puzzle, piece), (piece % across) * size, Math.floor(piece / across) * size, size, size);
  return points;
}

test('the levels have more and more pieces', () => {
  assert.deepEqual(LEVEL_KEYS.map(piecesIn), [20, 35, 63, 108]);
  assert.deepEqual(gridOf({ level: 'easy', isTall: false, edition: EDITION }), { across: 5, down: 4 });
  assert.deepEqual(gridOf({ level: 'easy', isTall: true, edition: EDITION }), { across: 4, down: 5 });
});

test('the faint picture is only at the two easier levels', () => {
  assert.deepEqual(LEVEL_KEYS.map((level) => LEVELS[level].isFaint), [true, true, false, false]);
});

test('the looks at the whole picture are counted only at the hardest level', () => {
  assert.deepEqual(LEVEL_KEYS.map((level) => makePuzzle(level, false).looks), [undefined, undefined, undefined, 3]);
});

test('a puzzle that was begun in the first edition can be finished', () => {
  const counts = { easy: [4, 3], medium: [5, 4], hard: [7, 5], expert: [8, 6] };
  for (const [level, [long, short]] of Object.entries(counts)) {
    const puzzle = { level, isTall: true, right: Array((short - 1) * long).fill(1), down: Array(short * (long - 1)).fill(-1), loose: [long * short - 1] };
    assert.deepEqual(gridOf(puzzle), { across: short, down: long });
    assert.ok(isValidPuzzle(puzzle), level);
    assert.ok(!isValidPuzzle({ ...puzzle, edition: EDITION }), level);
  }
});

test('a new puzzle has every piece on the tray once', () => {
  for (const { level, isTall } of shapes) {
    const puzzle = makePuzzle(level, isTall);
    assert.ok(isValidPuzzle(puzzle));
    assert.deepEqual([...puzzle.loose].sort((a, b) => a - b), [...Array(piecesIn(level)).keys()]);
  }
});

test('neighbours fit: the knob of one is the hole of the other, on the very same line', () => {
  for (const { level, isTall } of shapes) {
    const puzzle = makePuzzle(level, isTall);
    const { across, down } = gridOf(puzzle);
    for (let piece = 0; piece < across * down; piece++) {
      const sides = sidesOf(puzzle, piece);
      const isLast = piece % across === across - 1;
      const isLowest = piece >= across * (down - 1);
      assert.equal(sides.right === 0, isLast);
      assert.equal(sides.bottom === 0, isLowest);
      assert.equal(sides.left === 0, piece % across === 0);
      assert.equal(sides.top === 0, piece < across);
      const shared = (other) => pointsOf(puzzle, other).filter((point) => pointsOf(puzzle, piece).includes(point));
      if (!isLast) {
        assert.equal(sides.right, -sidesOf(puzzle, piece + 1).left);
        assert.ok(shared(piece + 1).length >= 12);
      }
      if (!isLowest) {
        assert.equal(sides.bottom, -sidesOf(puzzle, piece + across).top);
        assert.ok(shared(piece + across).length >= 12);
      }
    }
  }
});

test('a knob stands out as far as the game makes room for', () => {
  const heights = [];
  let at = [0, 0];
  const pen = {
    moveTo(x, y) { at = [x, y]; },
    lineTo(x, y) { at = [x, y]; },
    bezierCurveTo(ax, ay, bx, by, x, y) {
      for (let t = 0; t <= 1; t += 0.01) {
        const s = 1 - t;
        heights.push(s ** 3 * at[1] + 3 * s * s * t * ay + 3 * s * t * t * by + t ** 3 * y);
      }
      at = [x, y];
    },
    closePath() {},
  };
  trace(pen, { top: 1, right: 0, bottom: 0, left: 0 }, 0, 0, 1, 1);
  assert.ok(Math.abs(Math.min(...heights) + KNOB) < 0.001, `${Math.min(...heights)}`);
});

test('taking a piece leaves the others where they are', () => {
  assert.deepEqual(take([5, 3, 8, 1], 3), [5, 1, 8]);
  assert.deepEqual(take([5, 3, 8, 1], 1), [5, 3, 8]);
  assert.deepEqual(take([4], 4), []);
});

test('a finished row or column is noticed', () => {
  const puzzle = makePuzzle('easy', false); // 5 across, 4 down
  assert.ok(finishesLine({ ...puzzle, loose: [5, 6, 7, 8, 9, 10] }, 2)); // the top row
  assert.ok(finishesLine({ ...puzzle, loose: [0, 2, 3, 4, 5] }, 6)); // the second column
  assert.ok(!finishesLine({ ...puzzle, loose: [1, 5] }, 6));
});

test('damaged saved games are refused', () => {
  const puzzle = makePuzzle('medium', true);
  assert.ok(isValidPuzzle(JSON.parse(JSON.stringify(puzzle))));
  for (const damage of [
    { level: 'huge' }, { isTall: 1 }, { right: [1] }, { down: puzzle.down.map(() => 0) }, { loose: [] },
    { loose: [1, 1] }, { loose: [35] }, { loose: [0.5] }, { loose: null }, { isTall: false }, { looks: -1 }, { looks: 'x' }, { edition: 1 },
  ]) assert.ok(!isValidPuzzle({ ...puzzle, ...damage }), JSON.stringify(damage));
  assert.ok(!isValidPuzzle(null));
});

// The width and height written in a JPEG file.
function sizeOf(file) {
  const bytes = readFileSync(new URL(`../jigsaw/pictures/${file}`, import.meta.url));
  let at = 2;
  while (![0xc0, 0xc2].includes(bytes[at + 1])) at += 2 + bytes.readUInt16BE(at + 2);
  return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
}

// These have no fine file yet; the game then stays with the large one.
const NOT_YET_FINE = ['almond', 'blossom', 'bridge', 'fuji', 'guilin', 'harbour', 'market', 'palms', 'poppies', 'rafts', 'rivers', 'starry-night', 'tulips', 'wave'];

test('every picture has its three files, a name and its credit', () => {
  const pictures = { ...VIEWS, ...NATURE, ...PAINTINGS };
  const names = Object.keys(pictures);
  assert.equal(names.length, [VIEWS, NATURE, PAINTINGS].reduce((sum, group) => sum + Object.keys(group).length, 0));
  assert.deepEqual(readdirSync(new URL('../jigsaw/pictures/', import.meta.url)).sort(), names.flatMap((name) => [`${name}.jpg`, `${name}-small.jpg`, ...(NOT_YET_FINE.includes(name) ? [] : [`${name}-fine.jpg`])]).sort());
  assert.equal(new Set(Object.values(pictures).map(([title]) => title)).size, names.length);
  for (const words of Object.values(PAINTINGS)) assert.equal(words.length, 2, `${words}`);
  const credits = readFileSync(new URL('../CREDITS.md', import.meta.url), 'utf8');
  for (const name of names) {
    assert.ok(credits.includes(`| ${pictures[name][0]} | \`${name}\` |`), `${name} has no credit`);
    const [width, height] = sizeOf(`${name}.jpg`);
    assert.deepEqual([width, height].sort((a, b) => b - a), [1600, 1200], name);
    assert.deepEqual(sizeOf(`${name}-small.jpg`), [width / 4, height / 4], name);
    if (NOT_YET_FINE.includes(name)) continue;
    const [fineWidth, fineHeight] = sizeOf(`${name}-fine.jpg`);
    assert.equal(fineWidth / fineHeight, width / height, name);
    assert.ok(fineWidth > width && fineWidth <= width * 2, `${name} is ${fineWidth} wide`);
  }
});
