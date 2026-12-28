import assert from 'node:assert/strict';
import test from 'node:test';
import { begunLine } from '../begun.js';
import { makePuzzle, take } from '../jigsaw/logic.js';

const kept = new Map();
globalThis.localStorage = {
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
  setItem: (key, value) => kept.set(key, value),
};
const keep = (name, value) => kept.set(`teatime.${name}`, JSON.stringify(value));
const GAMES = ['blocks', 'numbers', 'sudoku', 'idioms', 'sayings', 'riddles', 'jigsaw'];

test('nothing is said of a game that was not begun, or was finished', () => {
  kept.clear();
  assert.deepEqual(GAMES.map(begunLine), GAMES.map(() => null));
  keep('blocks', { speed: 'slow', sound: 'music', game: null });
  for (const game of GAMES.slice(1)) keep(game, { level: 'hard' });
  assert.deepEqual(GAMES.map(begunLine), GAMES.map(() => null));
});

test('a game that was begun says how far it is', () => {
  kept.clear();
  keep('blocks', { game: { score: 1240 } });
  for (const game of ['numbers', 'sudoku', 'idioms']) keep(game, { level: 'hard', puzzle: {}, seconds: 192 });
  for (const game of ['sayings', 'riddles']) keep(game, { level: 'expert', round: [], at: 3 });
  assert.deepEqual(GAMES.slice(0, 6).map(begunLine), [
    '未玩完：1,240 分', '未玩完：進士，03:12', '未玩完：進士，03:12', '未玩完：進士，03:12', '未玩完：狀元，第 4 題', '未玩完：狀元，第 4 個',
  ]);
});

test('the jigsaw counts the pictures that have a piece in place', () => {
  kept.clear();
  const begun = (picture, pieces) => {
    const puzzle = makePuzzle('easy', false);
    for (let i = 0; i < pieces; i++) puzzle.loose = take(puzzle.loose, puzzle.loose[0]);
    return { picture, puzzle, seconds: 60 };
  };
  keep('jigsaw-unfinished', [begun('wave', 0)]);
  assert.equal(begunLine('jigsaw'), null);
  keep('jigsaw-unfinished', [begun('wave', 0), begun('creek', 3), begun(2, 1)]);
  assert.equal(begunLine('jigsaw'), '未砌完：2 幅相');
});

test('damaged games are passed over', () => {
  kept.clear();
  keep('numbers', { puzzle: {}, seconds: 5 });
  keep('sayings', { level: 'no such level', round: [], at: 0 });
  kept.set('teatime.sudoku', '{');
  assert.deepEqual(['numbers', 'sayings', 'sudoku'].map(begunLine), [null, null, null]);
});
