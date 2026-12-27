import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { greetingAt } from '../greeting.js';
import { EDITION } from '../idioms/logic.js';
import { PREFIXES } from '../shared/records.js';
import { VERSION } from '../shared/version.js';

const root = new URL('../', import.meta.url);

test('the version is only a number', () => {
  assert.match(VERSION, /^v\d+$/);
});

test('every file of the games is kept for offline play', () => {
  const list = readFileSync(new URL('sw.js', root), 'utf8').match(/const FILES = \[(.*?)\]/s)[1];
  const kept = [...list.matchAll(/'(.*?)'/g)].map(([, file]) => file);
  const files = ['shared', 'blocks', 'numbers', 'sudoku', 'idioms', 'sayings', 'scores'].flatMap((folder) => readdirSync(new URL(folder, root)).map((name) => `${folder}/${name}`));
  for (const file of ['home.css', 'greeting.js', ...files]) assert.ok(kept.includes(file.replace('index.html', '')), `${file} is missing from sw.js`);
});

test('the greeting suits the time of day', () => {
  const words = [...Array(24).keys()].map((hour) => greetingAt(hour).words);
  assert.deepEqual([0, 4, 5, 11, 12, 17, 18, 23].map((hour) => words[hour]), ['晚上好', '晚上好', '早晨', '早晨', '午安', '午安', '晚上好', '晚上好']);
});

test('the idiom times that count are those of the newest edition', () => {
  assert.equal(PREFIXES.idioms, `idioms${EDITION}-`);
});
