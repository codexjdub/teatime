import assert from 'node:assert/strict';
import test from 'node:test';
import { makePuzzle, placedIn, take } from '../jigsaw/logic.js';
import { adopt, begunWith, forget, keep, unfinished } from '../jigsaw/unfinished.js';

const kept = new Map();
globalThis.localStorage = {
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
  setItem: (key, value) => kept.set(key, value),
};

// A puzzle with this many pieces in their place
function begun(picture, pieces, level = 'expert') {
  const puzzle = makePuzzle(level, false);
  for (let i = 0; i < pieces; i++) puzzle.loose = take(puzzle.loose, puzzle.loose[0]);
  return JSON.parse(JSON.stringify({ picture, puzzle, seconds: 60 })); // as it comes back
}

test('every picture keeps its own unfinished puzzle, the latest first', () => {
  kept.clear();
  assert.deepEqual(unfinished(), []);
  const [creek, own] = [begun('creek', 45), begun(3, 7, 'easy')];
  keep(creek);
  keep(own);
  assert.deepEqual(unfinished(), [own, creek]);
  const further = begun('creek', 46);
  keep(further);
  assert.deepEqual(unfinished(), [further, own]);
  assert.equal(placedIn(begunWith('creek').puzzle), 46);
  assert.deepEqual(begunWith(3), own);
  assert.equal(begunWith('3'), undefined);
});

test('one without a single piece in place gives way to the next', () => {
  kept.clear();
  const [untouched, creek] = [begun('wave', 0), begun('creek', 1)];
  keep(untouched);
  assert.deepEqual(unfinished(), [untouched]); // it can still be gone on with
  assert.equal(begunWith('wave'), undefined);
  keep(creek);
  assert.deepEqual(unfinished(), [creek]);
});

test('a finished one is forgotten, and the others stay', () => {
  kept.clear();
  const creek = begun('creek', 45);
  keep(creek);
  keep(begun('wave', 107));
  forget('wave');
  assert.deepEqual(unfinished(), [creek]);
});

test('the one that was kept with the level until v33 goes on', () => {
  kept.clear();
  const creek = begun('creek', 45);
  const wave = begun('wave', 3);
  keep(wave);
  kept.set('teatime.jigsaw', JSON.stringify({ level: 'expert', ...creek }));
  adopt();
  assert.deepEqual(unfinished(), [creek, wave]);
  assert.deepEqual(JSON.parse(kept.get('teatime.jigsaw')), { level: 'expert' });
  adopt();
  assert.deepEqual(unfinished(), [creek, wave]);
});

test('damaged ones are left out, and the others stay', () => {
  const creek = begun('creek', 45);
  for (const damaged of ['not json', 'null', '7', '{}', '"creek"']) {
    kept.set('teatime.jigsaw-unfinished', damaged);
    assert.deepEqual(unfinished(), []);
    kept.set('teatime.jigsaw', damaged);
    adopt();
  }
  const bad = [null, 7, {}, { ...creek, picture: null }, { ...creek, seconds: '9' }, { ...creek, puzzle: { ...creek.puzzle, loose: [500] } }];
  kept.set('teatime.jigsaw-unfinished', JSON.stringify([...bad, creek]));
  assert.deepEqual(unfinished(), [creek]);
  kept.set('teatime.jigsaw', JSON.stringify({ level: 'expert', picture: 'wave', puzzle: {}, seconds: 5 }));
  adopt();
  assert.deepEqual(unfinished(), [creek]);
});
