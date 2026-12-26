import assert from 'node:assert/strict';
import test from 'node:test';
import { best, keepBest } from '../shared/records.js';

const kept = new Map();
globalThis.localStorage = {
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
  setItem: (key, value) => kept.set(key, value),
};

test('the first result is kept but beats nothing', () => {
  kept.clear();
  assert.equal(best('blocks'), null);
  assert.deepEqual(keepBest('blocks', 500), { before: null, beaten: false });
  assert.equal(best('blocks'), 500);
});

test('only a higher score beats a score', () => {
  kept.clear();
  keepBest('blocks', 500);
  assert.deepEqual(keepBest('blocks', 500), { before: 500, beaten: false });
  assert.deepEqual(keepBest('blocks', 490), { before: 500, beaten: false });
  assert.equal(best('blocks'), 500);
  assert.deepEqual(keepBest('blocks', 510), { before: 500, beaten: true });
  assert.equal(best('blocks'), 510);
});

test('only a lower time beats a time, and each level has its own', () => {
  kept.clear();
  keepBest('easy', 100, true);
  keepBest('hard', 300, true);
  assert.deepEqual(keepBest('easy', 120, true), { before: 100, beaten: false });
  assert.deepEqual(keepBest('easy', 80, true), { before: 100, beaten: true });
  assert.equal(best('easy'), 80);
  assert.equal(best('hard'), 300);
});

test('damaged records are ignored and replaced', () => {
  for (const damaged of ['not json', 'null', '7', '{"blocks":"9"}', '{"blocks":-1}', '{"blocks":null}']) {
    kept.set('teatime.records', damaged);
    assert.equal(best('blocks'), null);
    keepBest('blocks', 20);
    assert.equal(best('blocks'), 20);
  }
});
