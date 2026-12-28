import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { festivalOn } from '../festivals/festivals.js';
import { greetingAt } from '../greeting.js';
import { EDITION } from '../idioms/logic.js';
import { EDITION as JIGSAW_EDITION } from '../jigsaw/logic.js';
import { PREFIXES } from '../shared/records.js';
import { VERSION } from '../shared/version.js';

const root = new URL('../', import.meta.url);

test('the version is only a number', () => {
  assert.match(VERSION, /^v\d+$/);
});

const worker = readFileSync(new URL('sw.js', root), 'utf8');

test('a new version is fetched as a whole', () => {
  assert.equal(worker.match(/const VERSION = '(.*?)'/)[1], VERSION);
});

test('every file of the games is kept for offline play', () => {
  const list = worker.match(/const FILES = \[(.*?)\]/s)[1];
  const kept = [...list.matchAll(/'(.*?)'/g)].map(([, file]) => file);
  const files = ['shared', 'festivals', 'blocks', 'numbers', 'sudoku', 'idioms', 'sayings', 'riddles', 'jigsaw', 'jigsaw/pictures', 'scores'].flatMap((folder) => readdirSync(new URL(folder, root), { withFileTypes: true })
    .filter((entry) => entry.isFile() && (folder !== 'jigsaw/pictures' || entry.name.endsWith('-small.jpg')))
    .map(({ name }) => `${folder}/${name}`));
  for (const file of ['home.css', 'home.js', 'greeting.js', 'begun.js', ...files]) assert.ok(kept.includes(file.replace('index.html', '')), `${file} is missing from sw.js`);
});

test('the greeting suits the time of day', () => {
  const words = [...Array(24).keys()].map((hour) => greetingAt(new Date(2027, 2, 10, hour, 30)).words);
  assert.deepEqual([0, 4, 5, 11, 12, 17, 18, 23].map((hour) => words[hour]), ['晚安', '晚安', '早晨', '早晨', '午安', '午安', '晚安', '晚安']);
});

// The first of several days, and the only one of the others, as month/day.
function festivalsIn(year) {
  const found = {};
  for (let day = new Date(year, 0, 1, 9); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
    const festival = festivalOn(day);
    if (festival) (found[festival.sky] = found[festival.sky] || []).push(`${day.getMonth() + 1}/${day.getDate()}`);
  }
  return found;
}

test('the festivals fall on the right days', () => {
  assert.deepEqual(festivalsIn(2027), {
    'new-year': ['1/1'],
    spring: ['2/6', '2/7', '2/8', '2/9', '2/10', '2/11', '2/12'],
    lanterns: ['2/20'],
    mothers: ['5/9'],
    'dragon-boats': ['6/9'],
    moon: ['9/15'],
    solstice: ['12/22'],
    christmas: ['12/24', '12/25', '12/26'],
  });
  const { spring, lanterns, mothers } = festivalsIn(2031);
  assert.deepEqual([spring[0], spring[6], lanterns[0], mothers[0]], ['1/23', '1/29', '2/6', '5/11']);
});

test('no festival is missing or hides another, as long as the table lasts', () => {
  for (let year = 2027; year <= 2060; year++) {
    assert.deepEqual(Object.values(festivalsIn(year)).map((days) => days.length), [1, 7, 1, 1, 1, 1, 1, 3], `${year}`);
  }
  assert.deepEqual(Object.keys(festivalsIn(2061)), ['new-year', 'mothers', 'christmas']);
});

test('a festival greets all day, with its own sky', () => {
  const css = readFileSync(new URL('home.css', root), 'utf8');
  assert.deepEqual([0, 9, 23].map((hour) => greetingAt(new Date(2027, 1, 6, hour, 59)).words), ['身體健康', '身體健康', '身體健康']);
  assert.equal(greetingAt(new Date(2027, 1, 5, 23, 59)).words, '晚安');
  for (const sky of Object.keys(festivalsIn(2027))) {
    assert.ok(css.includes(`.sky[data-sky="${sky}"]::before`), `${sky} has no colours`);
    for (const side of ['left', 'right']) assert.ok(existsSync(new URL(`festivals/${sky}-${side}.svg`, root)), `${sky} has no picture on the ${side}`);
  }
});

test('the times that count are those of the newest edition', () => {
  assert.equal(PREFIXES.idioms, `idioms${EDITION}-`);
  assert.equal(PREFIXES.jigsaw, `jigsaw${JIGSAW_EDITION}-`);
});
