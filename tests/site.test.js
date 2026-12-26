import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { VERSION } from '../shared/version.js';

const root = new URL('../', import.meta.url);

test('the version is a day and a number', () => {
  assert.match(VERSION, /^\d{4}-\d{2}-\d{2} v\d+$/);
});

test('every file of the games is kept for offline play', () => {
  const list = readFileSync(new URL('sw.js', root), 'utf8').match(/const FILES = \[(.*?)\]/s)[1];
  const kept = [...list.matchAll(/'(.*?)'/g)].map(([, file]) => file);
  const files = ['shared', 'blocks', 'numbers', 'sudoku', 'idioms'].flatMap((folder) => readdirSync(new URL(folder, root)).map((name) => `${folder}/${name}`));
  for (const file of files) assert.ok(kept.includes(file.replace('index.html', '')), `${file} is missing from sw.js`);
});
