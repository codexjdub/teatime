import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { EASY, EXPERT, HARD, MEDIUM } from '../riddles/list.js';
import { LEVELS, RIDDLES, ROUND, hintFor, isRight, isValidRound, makeRound, writeOn } from '../riddles/logic.js';

const seeded = (seed) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const all = Object.entries(RIDDLES);
const inOrder = (text) => [...text].sort().join('');

test('every riddle is complete, and none is there twice', () => {
  assert.equal(all.length, 490);
  assert.equal(all.length, [EASY, MEDIUM, HARD, EXPERT].reduce((sum, list) => sum + list.length, 0));
  for (const [riddle, { kind, answer, why }] of all) {
    assert.match(riddle, /^[\u4e00-\u9fff0-9０-９，、；：？＋－＝×÷./]+$/, riddle);
    assert.match(answer, /^[\u4e00-\u9fff]{1,5}$/, riddle);
    assert.match(why, /^[\u4e00-\u9fff0-9，、；：。「」《》（）…./]{2,30}$/, riddle);
    assert.match(hintFor(kind), /^猜[\u4e00-\u9fff]{3,10}$/, riddle);
  }
});

test('the wrong choices differ from each other and from the answer', () => {
  for (const [riddle, { level, others }] of all.filter(([, { level }]) => !LEVELS[level].spells)) {
    assert.equal(new Set(others).size, 3, `${level} ${riddle}`);
    for (const other of others) {
      assert.ok(!isRight(riddle, other), riddle);
      assert.match(other, /^[\u4e00-\u9fff]{1,5}$/, riddle);
    }
  }
});

test('the loose characters fill two rows, and none of them makes a second answer', () => {
  for (const [riddle, { answer, also, others }] of all.filter(([, { level }]) => LEVELS[level].spells)) {
    assert.equal(answer.length + others.length, answer.length === 1 ? 10 : 12, riddle);
    assert.equal(new Set([...answer, ...others]).size, new Set(answer).size + others.length, riddle);
    if (also) assert.equal(inOrder(also), inOrder(answer), riddle);
  }
});

test('where a wrong answer may be tried again, the answer is one character', () => {
  for (const { level, answer } of Object.values(RIDDLES)) {
    if (LEVELS[level].spells && !LEVELS[level].once) assert.equal(answer.length, 1);
  }
});

test('an answer in another order counts too', () => {
  assert.ok(isRight('照相底片', '顛倒黑白'));
  assert.ok(isRight('照相底片', '黑白顛倒'));
  assert.ok(!isRight('照相底片', '黑白分明'));
});

test('a round has ten riddles of its level, with ten different answers', () => {
  const random = seeded(1);
  for (const level of Object.keys(LEVELS)) {
    for (let i = 0; i < 100; i++) {
      const round = makeRound(level, [], random);
      assert.equal(round.length, ROUND);
      assert.ok(round.every(({ riddle }) => RIDDLES[riddle].level === level));
      assert.equal(new Set(round.map(({ riddle }) => RIDDLES[riddle].answer)).size, ROUND);
      assert.ok(isValidRound(round, level));
      if (!LEVELS[level].spells) assert.ok(round.every(({ riddle, choices }) => choices.length === 4 && choices.includes(RIDDLES[riddle].answer)));
    }
  }
});

test('riddles used lately rest, and all of them come up in the end', () => {
  const random = seeded(2);
  for (const level of Object.keys(LEVELS)) {
    let recent = [];
    const seen = new Set();
    for (let i = 0; i < 100; i++) {
      const used = makeRound(level, recent, random).map(({ riddle }) => riddle);
      assert.equal(used.length, ROUND, `${level} ${i}`);
      assert.ok(used.every((riddle) => !recent.slice(-60).includes(riddle)), level);
      used.forEach((riddle) => seen.add(riddle));
      recent = [...recent.filter((riddle) => !used.includes(riddle)), ...used];
    }
    assert.equal(seen.size, all.filter(([, riddle]) => riddle.level === level).length, level);
  }
});

test('every riddle fits on the lantern, whole and large enough', () => {
  for (const [riddle] of all) {
    const { size, lines } = writeOn(riddle);
    assert.equal(lines.join(''), riddle);
    assert.ok(size >= (riddle.length > 60 ? 55 : 60), `${riddle} ${size}`);
    assert.ok(lines.every((line) => !/^[，、；：？]/.test(line)), riddle);
  }
});

test('a damaged or outdated round is not played', () => {
  const round = makeRound('easy', [], seeded(3));
  assert.ok(isValidRound(JSON.parse(JSON.stringify(round)), 'easy'));
  assert.ok(!isValidRound(round, 'medium'));
  const [first, ...rest] = round;
  for (const damaged of [null, 5, [], rest, [null, ...rest], [{ ...first, riddle: '冇呢個' }, ...rest], [{ ...first, riddle: 'constructor' }, ...rest],
    [{ ...first, choices: undefined }, ...rest], [{ ...first, choices: ['一', '二', '三', '四'] }, ...rest]]) assert.equal(isValidRound(damaged, 'easy'), false);
});

test('the brush font has every character of the riddles and answers', () => {
  const kept = readFileSync(new URL('../fonts/characters.txt', import.meta.url), 'utf8');
  const needed = all.flatMap(([riddle, { answer, others }]) => [riddle, answer, ...others]).join('');
  assert.deepEqual([...new Set(needed)].filter((character) => !kept.includes(character)), []);
});
