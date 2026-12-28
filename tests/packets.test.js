import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { festivalOn, newYearDayOn } from '../festivals/festivals.js';
import { WISHES, dayName, keepOpened, packetsOn, shortName } from '../festivals/packets.js';

const kept = new Map();
globalThis.localStorage = {
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
  setItem: (key, value) => kept.set(key, value),
};

const day = (n, year = 2027) => new Date(year, year === 2027 ? 1 : 0, (year === 2027 ? 5 : 25) + n, 10); // 初一 is 6 February in 2027 and 26 January in 2028

test('there are fifteen different wishes of four characters, each with a line', () => {
  assert.equal(WISHES.length, 15);
  assert.equal(new Set(WISHES.map(([wish]) => wish)).size, 15);
  for (const [wish, line] of WISHES) {
    assert.match(wish, /^[\u4e00-\u9fff]{4}$/);
    assert.match(line, /^[\u4e00-\u9fff，]{4,10}$/, wish);
  }
});

test('the brush font has every character of the wishes', () => {
  const characters = readFileSync(new URL('../fonts/characters.txt', import.meta.url), 'utf8');
  for (const character of WISHES.map(([wish]) => wish).join('')) assert.ok(characters.includes(character), `renew the font for ${character}`);
});

test('the days have their usual names', () => {
  assert.deepEqual([1, 10, 11, 15].map(dayName), ['年初一', '年初十', '正月十一', '正月十五']);
  assert.deepEqual([1, 10, 11, 15].map(shortName), ['初一', '初十', '十一', '十五']);
});

test('the fifteen days begin on 初一 and end on 十五, as long as the table lasts', () => {
  for (let year = 2027; year <= 2060; year++) {
    const found = [];
    for (let date = new Date(year, 0, 1, 9); date.getFullYear() === year; date.setDate(date.getDate() + 1)) {
      const number = newYearDayOn(date);
      if (!number) continue;
      found.push(number);
      if (number === 1) assert.equal(festivalOn(date).sky, 'spring', `${year}`);
      if (number === 15) assert.equal(festivalOn(date).sky, 'lanterns', `${year}`);
    }
    assert.deepEqual(found, WISHES.map((wish, i) => i + 1), `${year}`);
  }
  assert.equal(newYearDayOn(new Date(2061, 0, 21)), 0);
});

test('a missed packet waits until 十五, and the oldest comes first', () => {
  kept.clear();
  assert.equal(packetsOn(day(0)), null);
  assert.deepEqual(packetsOn(day(1)).waiting, [1]);
  keepOpened(day(1), 1);
  assert.deepEqual(packetsOn(day(1)).waiting, []);
  assert.deepEqual(packetsOn(day(4)).waiting, [2, 3, 4]);
  keepOpened(day(4), 2);
  assert.deepEqual(packetsOn(day(15)).waiting, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(packetsOn(day(15)).isOpened.map(Number).join(''), '110000000000000');
  assert.equal(packetsOn(day(16)), null);
});

test('every year begins with none open', () => {
  kept.clear();
  for (let n = 1; n <= 15; n++) keepOpened(day(15), n);
  assert.deepEqual(packetsOn(day(15)).waiting, []);
  assert.deepEqual(packetsOn(day(2, 2028)).waiting, [1, 2]);
  keepOpened(day(2, 2028), 1);
  assert.deepEqual(packetsOn(day(2, 2028)).waiting, [2]);
});

test('a damaged memory does no harm', () => {
  for (const damaged of ['x', '5', '[]', '{"year":2027}', '{"year":2027,"opened":"1"}', '{"year":2027,"opened":[0,99,null]}']) {
    kept.set('teatime.packets', damaged);
    if (damaged !== 'x') assert.deepEqual(packetsOn(day(2)).waiting, [1, 2], damaged);
    keepOpened(day(2), 1);
    assert.deepEqual(packetsOn(day(2)).waiting, [2], damaged);
  }
});
