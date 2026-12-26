import test from 'node:test';
import assert from 'node:assert/strict';
import { COLUMNS, ROWS, SHAPES, drop, eachBlock, isResting, isValidGame, land, landingPiece, lower, move, newGame, turn } from '../blocks/logic.js';

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const place = (game, kind, x = 3, y = 0) => { game.piece = { kind, cells: SHAPES[kind], x, y }; };
const count = (game) => game.grid.flat().filter(Boolean).length;

test('pieces stop at the walls and the floor', () => {
  const game = newGame(seeded(1));
  place(game, 1);
  while (move(game, -1));
  assert.equal(game.piece.x, 0);
  while (move(game, 1));
  assert.equal(game.piece.x, COLUMNS - 2);
  while (lower(game));
  assert.equal(game.piece.y, ROWS - 2);
  assert.ok(isResting(game));
});

test('four turns bring a piece back, and pieces can turn against a wall', () => {
  for (let kind = 0; kind < SHAPES.length; kind++) {
    const game = newGame(seeded(2));
    place(game, kind, 3, 5);
    for (let i = 0; i < 4; i++) assert.ok(turn(game));
    assert.deepEqual(game.piece.cells, SHAPES[kind]);
    for (const way of [-1, 1]) {
      turn(game);
      while (move(game, way));
      assert.ok(turn(game), `kind ${kind} is stuck at a wall`);
      eachBlock(game.piece, (x) => assert.ok(x >= 0 && x < COLUMNS));
    }
  }
});

test('full lines are cleared, scored, and the rest moves down', () => {
  const game = newGame(seeded(3));
  game.grid[ROWS - 1] = [1, 1, 1, 1, 0, 0, 1, 1, 1, 1];
  game.grid[ROWS - 2] = [1, 1, 1, 1, 0, 0, 1, 1, 1, 1];
  game.grid[ROWS - 3] = [2, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  place(game, 1, 4);
  assert.equal(landingPiece(game).y, ROWS - 2);
  assert.equal(drop(game, seeded(3)), 2);
  assert.equal(game.lines, 2);
  assert.equal(game.score, 310);
  assert.equal(count(game), 1);
  assert.equal(game.grid[ROWS - 1][0], 2);
});

test('a piece sticking out of the top ends the game unless a line clears', () => {
  const upright = SHAPES[0].map((row, j) => row.map((_, i) => Number(i === 2 && j < 4)));
  for (const gap of [true, false]) {
    const game = newGame(seeded(6));
    for (let y = 3; y < ROWS; y++) game.grid[y] = [1, 0, 1, 1, 1, 1, 1, 1, 1, 1];
    game.grid[2] = gap ? [1, 1, 1, 1, 1, 1, 1, 1, 1, 0] : [1, 0, 1, 1, 1, 1, 1, 1, 1, 0];
    game.piece = { kind: 0, cells: upright, x: 7, y: -1 };
    land(game, seeded(6));
    assert.equal(game.lines, gap ? 1 : 0);
    assert.equal(game.over, !gap);
  }
});

test('every piece comes once in each round of seven', () => {
  const random = seeded(4);
  const game = newGame(random);
  const kinds = [game.piece.kind];
  for (let i = 1; i < 21; i++) {
    game.grid = game.grid.map((row) => row.fill(0));
    land(game, random);
    kinds.push(game.piece.kind);
  }
  for (let i = 0; i < 21; i += 7) assert.equal(new Set(kinds.slice(i, i + 7)).size, 7);
});

test('random games stay sound until they end, and saves are checked', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const random = seeded(seed * 7919);
    const game = newGame(random);
    for (let pieces = 0; !game.over; pieces++) {
      assert.ok(pieces < 2000);
      for (let i = 0; i < 6; i++) [() => move(game, -1), () => move(game, 1), () => turn(game), () => lower(game)][Math.floor(random() * 4)]();
      assert.ok(isValidGame(JSON.parse(JSON.stringify(game))));
      const before = count(game);
      const cleared = drop(game, random);
      if (!game.over) assert.equal(count(game), before + 4 - cleared * COLUMNS);
    }
    assert.ok(!isValidGame(game), 'a finished game is not continued');
  }
  assert.ok(!isValidGame(null) && !isValidGame({ grid: [] }));
});
