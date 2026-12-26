import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, LAYOUTS, TREATS, deal, findHint, freePairs, freeSlots, isFree, reshuffle, take, tilesLeft } from '../mahjong/logic.js';
import { face, label } from '../mahjong/tiles.js';

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const layouts = Object.values(LAYOUTS);
const countKinds = (board) => {
  const counts = {};
  board.filter(Boolean).forEach((kind) => { counts[kind] = (counts[kind] || 0) + 1; });
  return counts;
};

// Follows hints to the end of the board and returns how many tiles are left.
function playWithHints(layout, board, random) {
  for (let hint = findHint(layout, board, random); hint; hint = findHint(layout, board, random)) {
    assert.equal(board[hint[0]], board[hint[1]]);
    assert.ok(isFree(layout, board, hint[0]) && isFree(layout, board, hint[1]));
    board = take(board, hint[0], hint[1]);
  }
  return tilesLeft(board);
}

// Plays random matches until no pair is left, which often ends stuck.
function playCarelessly(layout, board, random) {
  for (let pairs = freePairs(layout, board); pairs.length; pairs = freePairs(layout, board)) {
    const [a, b] = pairs[Math.floor(random() * pairs.length)];
    board = take(board, a, b);
  }
  return board;
}

for (const layout of layouts) {
  test(`${layout.id}: layout is sound`, () => {
    assert.equal(layout.slots.length % 2, 0);
    assert.ok(layout.columns <= (layout.size === 'small' ? 7 : 10));
    layout.slots.forEach((a, i) => {
      layout.slots.forEach((b, j) => {
        if (i < j && a.layer === b.layer) {
          assert.ok(Math.abs(a.x - b.x) >= 1 || Math.abs(a.y - b.y) >= 1, `slots ${i} and ${j} overlap`);
        }
      });
      if (a.layer > 0) {
        assert.ok(layout.slots.some((b, j) => b.layer === a.layer - 1 && layout.above[j].includes(i)), `slot ${i} floats`);
      }
    });
  });

  test(`${layout.id}: a new board starts with plenty to pick from`, () => {
    const free = freeSlots(layout, layout.slots.map(() => true)).length;
    assert.ok(free >= layout.slots.length / 4, `only ${free} of ${layout.slots.length} tiles are free`);
  });

  test(`${layout.id}: new boards can be cleared by following hints`, () => {
    for (let seed = 1; seed <= 150; seed++) {
      const random = seeded(seed * 7919);
      const board = deal(layout, random);
      assert.equal(tilesLeft(board), layout.slots.length);
      const counts = countKinds(board);
      assert.ok(Object.values(counts).every((n) => n === 2 || n === 4));
      assert.ok(TREATS.every((kind) => counts[kind]));
      assert.equal(playWithHints(layout, board, random), 0, `seed ${seed}`);
    }
  });

  test(`${layout.id}: shuffling rescues a stuck board and keeps the same tiles`, () => {
    let stuck = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const random = seeded(seed * 104729);
      const board = playCarelessly(layout, deal(layout, random), random);
      if (tilesLeft(board) === 0) continue;
      stuck++;
      const mixed = reshuffle(layout, board, random);
      assert.deepEqual(countKinds(mixed), countKinds(board));
      assert.equal(playWithHints(layout, mixed, random), 0, `seed ${seed}`);
    }
    assert.ok(stuck > 0, 'no stuck boards were tried');
  });
}

test('two tiles stacked on each other can still be shuffled', () => {
  const layout = LAYOUTS.tray;
  const top = layout.slots.findIndex((slot) => slot.layer === 1);
  const bottom = layout.above.findIndex((above, i) => layout.slots[i].layer === 0 && above.includes(top));
  const board = layout.slots.map((_, i) => (i === top || i === bottom ? 'c1' : null));
  assert.equal(findHint(layout, board), null);
  const mixed = reshuffle(layout, board);
  assert.equal(tilesLeft(mixed), 2);
  assert.equal(freePairs(layout, mixed).length, 1);
});

test('every kind has its own drawing and name', () => {
  assert.equal(new Set(KINDS.map(face)).size, KINDS.length);
  assert.equal(new Set(KINDS.map(label)).size, KINDS.length);
});
