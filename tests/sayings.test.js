import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { IDIOMS } from '../idioms/list.js';
import { ALIKE, COUPLETS, GAPS, RIDDLES } from '../sayings/list.js';
import { LEVELS, ROUND, SAYINGS, isValidRound, makeRound } from '../sayings/logic.js';

const seeded = (seed) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const all = Object.values(SAYINGS);

test('every saying is complete, and none is there twice', () => {
  assert.equal(all.length, RIDDLES.length + COUPLETS.length + GAPS.length);
  for (const { rarity, before, answer, after, meaning, picture } of all) {
    assert.ok([1, 2, 3].includes(rarity), before);
    assert.match(before + answer + after, /^[\u4e00-\u9fff]{3,18}$/);
    assert.ok(answer.length <= 8, answer);
    assert.match(meaning, /^[\u4e00-\u9fff，；「」]{2,22}$/, before + meaning);
    assert.match(picture, /^\D+$|^\d\ufe0f\u20e3$/u, before);
  }
});

test('the wrong choices for a gap are as long as the right one, and differ', () => {
  for (const { before, answer, wrong } of all.filter(({ kind }) => kind === 'gap')) {
    assert.equal(new Set([answer, ...wrong]).size, 4, before + answer);
    assert.ok(wrong.every((choice) => choice.length === answer.length), before + answer);
  }
});

test('the list of endings that are alike only has real endings', () => {
  const endings = [...RIDDLES, ...COUPLETS].map(([, , ending]) => ending);
  for (const ending of ALIKE.flat()) assert.ok(endings.includes(ending), ending);
});

test('a round has ten different sayings, with four choices each', () => {
  const random = seeded(1);
  for (const level of Object.keys(LEVELS)) {
    for (let i = 0; i < 100; i++) {
      const round = makeRound(level, [], random);
      assert.equal(round.length, ROUND);
      assert.equal(new Set(round.map(({ saying }) => saying)).size, ROUND);
      assert.ok(isValidRound(round));
      for (const [rarity, count] of Object.entries(LEVELS[level].mix)) {
        assert.equal(round.filter(({ saying }) => SAYINGS[saying].rarity === Number(rarity)).length, count);
      }
    }
  }
});

test('two endings that suit the same saying are not offered together', () => {
  const random = seeded(2);
  for (let i = 0; i < 400; i++) {
    for (const { saying, choices } of makeRound(i % 2 ? 'medium' : 'expert', [], random)) {
      const { answer } = SAYINGS[saying];
      const group = ALIKE.filter((endings) => endings.includes(answer)).flat();
      assert.deepEqual(choices.filter((choice) => group.includes(choice) && choice !== answer), [], saying);
    }
  }
});

test('sayings used lately rest, and all of them come up in the end', () => {
  const random = seeded(3);
  for (const [level, { mix }] of Object.entries(LEVELS)) {
    let recent = [];
    const seen = new Set();
    for (let i = 0; i < 80; i++) {
      const used = makeRound(level, recent, random).map(({ saying }) => saying);
      assert.ok(used.every((saying) => !recent.slice(-20).includes(saying)), level);
      used.forEach((saying) => seen.add(saying));
      recent = [...recent.filter((saying) => !used.includes(saying)), ...used];
    }
    const possible = all.filter(({ rarity }) => mix[rarity]).length;
    assert.ok(seen.size > possible * 0.98, `${level}: ${seen.size} of ${possible}`);
  }
});

test('a damaged or outdated round is not played', () => {
  const round = makeRound('easy', [], seeded(4));
  assert.ok(isValidRound(JSON.parse(JSON.stringify(round))));
  const [first, ...rest] = round;
  for (const damaged of [null, 5, [], rest, [null, ...rest], [{ ...first, saying: '冇呢句' }, ...rest], [{ ...first, saying: 'constructor' }, ...rest],
    [{ ...first, choices: undefined }, ...rest], [{ ...first, choices: ['一', '二', '三', '四'] }, ...rest]]) assert.equal(isValidRound(damaged), false);
});

test('the brush font has every character of the idioms and sayings', () => {
  const kept = readFileSync(new URL('../fonts/characters.txt', import.meta.url), 'utf8');
  const needed = [...Object.keys(IDIOMS), ...all.flatMap(({ before, answer, after, wrong = [] }) => [before, answer, after, ...wrong])].join('');
  assert.deepEqual([...new Set(needed)].filter((character) => !kept.includes(character)), []);
});
