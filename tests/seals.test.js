import assert from 'node:assert/strict';
import test from 'node:test';
import { seal, sealOf, unseal } from '../jigsaw/seals.js';

const kept = new Map();
globalThis.localStorage = {
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
  setItem: (key, value) => kept.set(key, value),
};

test('a picture keeps the seal of the highest level it was finished at', () => {
  kept.clear();
  assert.equal(sealOf('creek'), null);
  seal('creek', 'medium');
  assert.equal(sealOf('creek'), 'medium');
  seal('creek', 'easy');
  assert.equal(sealOf('creek'), 'medium');
  seal('creek', 'expert');
  assert.equal(sealOf('creek'), 'expert');
  seal('creek', 'hard');
  assert.equal(sealOf('creek'), 'expert');
  assert.equal(sealOf('wave'), null);
});

test('photos have theirs as well, until they are removed', () => {
  kept.clear();
  seal(3, 'hard');
  seal(12, 'easy');
  seal('wave', 'easy');
  unseal(3);
  unseal(99);
  assert.deepEqual([3, 12, 'wave'].map(sealOf), [null, 'easy', 'easy']);
});

test('damaged ones are left out, and the others stay', () => {
  for (const damaged of ['not json', 'null', '7', '[]', '"creek"']) {
    kept.set('teatime.jigsaw-seals', damaged);
    assert.equal(sealOf('creek'), null);
    seal('creek', 'easy');
    assert.equal(sealOf('creek'), 'easy');
  }
  kept.set('teatime.jigsaw-seals', JSON.stringify({ creek: 'huge', wave: 'hard', reef: null }));
  assert.deepEqual(['creek', 'wave', 'reef'].map(sealOf), [null, 'hard', null]);
  seal('creek', 'easy');
  assert.deepEqual(['creek', 'wave', 'reef'].map(sealOf), ['easy', 'hard', null]);
});
