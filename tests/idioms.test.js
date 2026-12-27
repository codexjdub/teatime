import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { COMMON, IDIOMS, RARE } from '../idioms/list.js';
import { LEVELS, SIZES, countAnswers, firstSight, isRight, isValidPuzzle, makePuzzle } from '../idioms/logic.js';
import OTHERS from '../idioms/others.js';

// The same random numbers every time, so a failure can be repeated.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const puzzles = Object.keys(LEVELS).flatMap((level) => Object.keys(SIZES)
  .flatMap((size) => Array.from({ length: 40 }, (_, i) => ({ level, size, puzzle: makePuzzle(level, size, [], seeded(i * 7919 + 1)) }))));
const idiomsIn = ({ numbers, sums }) => sums.map(({ at }) => at.map((i) => numbers[i].value).join(''));
const blanksIn = (puzzle) => puzzle.numbers.filter(({ given }) => !given).length;

test('every idiom has four Chinese characters and a short meaning', () => {
  const list = Object.entries(IDIOMS);
  assert.equal(list.length, 611);
  for (const [idiom, meaning] of list) {
    assert.match(idiom, /^[\u4e00-\u9fff]{4}$/, idiom);
    assert.match(meaning, /^[\u4e00-\u9fff，；]{2,14}$/, `${idiom} ${meaning}`);
  }
});

test('no idiom is listed twice', () => {
  const lines = readFileSync(new URL('../idioms/list.js', import.meta.url), 'utf8').match(/^ {2}.{4}: /gm);
  assert.equal(lines.length, Object.keys(IDIOMS).length);
});

test('the other real idioms use the same characters and are not in the list', () => {
  const characters = new Set(Object.keys(IDIOMS).join(''));
  assert.ok(OTHERS.length > 3000);
  assert.equal(new Set(OTHERS).size, OTHERS.length);
  for (const idiom of OTHERS) {
    assert.ok(/^[\u4e00-\u9fff]{4}$/.test(idiom) && !IDIOMS[idiom], idiom);
    assert.ok([...idiom].every((character) => characters.has(character)), idiom);
  }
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
    const { idioms, blanks, empty, extras, sure, rare } = LEVELS[level];
    assert.equal(puzzle.sums.length, idioms[size]);
    assert.equal(puzzle.extras.length, extras[size]);
    assert.ok(firstSight(puzzle).filter(({ length }) => length === 1).length <= sure * idioms[size]);
    assert.ok(rare || idiomsIn(puzzle).every((idiom) => COMMON[idiom]));
    assert.ok(puzzle.width <= SIZES[size].across && puzzle.height <= SIZES[size].down);
    assert.ok(blanksIn(puzzle) + extras[size] <= SIZES[size].loose);
    const missingIn = puzzle.sums.map(({ at }) => at.filter((i) => !puzzle.numbers[i].given).length);
    assert.ok(Math.min(...missingIn) >= 1);
    assert.ok(missingIn.filter((n) => n > blanks[1]).length <= empty, `${level}: ${missingIn} missing`);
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

test('the harder levels leave more to think about', () => {
  const share = (level) => {
    const choices = puzzles.filter((one) => one.level === level).flatMap(({ puzzle }) => firstSight(puzzle));
    return choices.filter(({ length }) => length === 1).length / choices.length;
  };
  const [easy, medium, hard, expert] = Object.keys(LEVELS).map(share);
  assert.ok(easy > medium && medium > hard && hard > expert, [easy, medium, hard, expert].join());
  assert.ok(expert < 0.35);
});

test('less common idioms come up at the harder levels', () => {
  const words = (level) => puzzles.filter((one) => one.level === level)
    .flatMap(({ puzzle }) => idiomsIn(puzzle));
  assert.ok(words('hard').some((idiom) => RARE[idiom]) && words('expert').some((idiom) => RARE[idiom]));
});

test('idioms rest after they are used', () => {
  for (const level of Object.keys(LEVELS)) {
    let recent = [];
    const history = [];
    const random = seeded(5);
    for (let i = 0; i < 40; i++) {
      const used = idiomsIn(makePuzzle(level, 'small', recent, random));
      recent = [...recent.filter((idiom) => !used.includes(idiom)), ...used];
      history.push(used);
    }
    // Hardly any come back within ten puzzles.
    const back = history.flatMap((used, i) => used.filter((idiom) => history.slice(Math.max(0, i - 10), i).flat().includes(idiom)));
    assert.ok(back.length <= 3, `${level}: ${back}`);
    assert.ok(new Set(history.flat()).size > history.flat().length * 0.9);
  }
});

test('a puzzle can be made when every idiom was used lately', () => {
  assert.equal(makePuzzle('easy', 'small', Object.keys(IDIOMS), seeded(3)).sums.length, LEVELS.easy.idioms.small);
});

test('idioms that share no character with another come up too, apart from the rest', () => {
  const random = seeded(11);
  const isAlone = ({ sums }, sum) => sums.every((other) => other === sum || !other.at.some((square) => sum.at.includes(square)));
  const alone = [];
  for (let i = 0; i < 250; i++) {
    const puzzle = makePuzzle('hard', i % 2 ? 'small' : 'large', [], random);
    const apart = puzzle.sums.filter((sum) => isAlone(puzzle, sum));
    assert.ok(apart.length <= 1);
    alone.push(...apart.map(({ at }) => at.map((square) => puzzle.numbers[square].value).join('')));
  }
  assert.ok(alone.includes('魑魅魍魎') && alone.includes('亡羊補牢'), alone.join());
  assert.ok(alone.length < 60);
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

test('real idioms are right, listed or not', () => {
  assert.ok(isRight({}, [...'風和日麗']));
  assert.ok(isRight({}, [...'百無一失']));
  assert.ok(!isRight({}, [...'風和日山']));
});
