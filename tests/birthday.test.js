import assert from 'node:assert/strict';
import test from 'node:test';
import { birthday, isBirthday, isCardDue, keepBirthday, thank } from '../festivals/birthday.js';
import { greetingAt } from '../greeting.js';

const kept = new Map();
globalThis.localStorage = {
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
  setItem: (key, value) => kept.set(key, value),
};

const on = (year, month, day, hour = 9) => new Date(year, month - 1, day, hour);

test('there is no birthday until it is set, and it can be forgotten', () => {
  kept.clear();
  assert.equal(birthday(), null);
  assert.equal(isBirthday(on(2027, 3, 10)), false);
  keepBirthday({ month: 3, day: 10 });
  assert.deepEqual(birthday(), { month: 3, day: 10 });
  assert.equal(greetingAt(on(2027, 3, 10)).words, '生日快樂');
  keepBirthday(null);
  assert.equal(birthday(), null);
  assert.equal(greetingAt(on(2027, 3, 10)).words, '早晨');
});

test('the birthday lasts that one day of every year', () => {
  keepBirthday({ month: 3, day: 10 });
  assert.deepEqual([on(2027, 3, 9, 23), on(2027, 3, 10, 0), on(2030, 3, 10, 23), on(2027, 3, 11, 0), on(2027, 4, 10)].map(isBirthday), [false, true, true, false, false]);
});

test('one born on 29 February celebrates every year', () => {
  keepBirthday({ month: 2, day: 29 });
  assert.deepEqual([on(2027, 2, 28), on(2027, 3, 1), on(2028, 2, 28), on(2028, 2, 29)].map(isBirthday), [true, false, false, true]);
});

test('the birthday comes before a festival', () => {
  keepBirthday({ month: 12, day: 25 });
  assert.equal(greetingAt(on(2027, 12, 25)).sky, 'birthday');
  assert.equal(greetingAt(on(2027, 12, 26)).sky, 'christmas');
});

test('the card comes once a year', () => {
  keepBirthday({ month: 3, day: 10 });
  assert.equal(isCardDue(on(2027, 3, 9)), false);
  assert.equal(isCardDue(on(2027, 3, 10)), true);
  thank(on(2027, 3, 10));
  assert.equal(isCardDue(on(2027, 3, 10, 20)), false);
  assert.equal(isBirthday(on(2027, 3, 10, 20)), true);
  assert.equal(isCardDue(on(2028, 3, 10)), true);
});

test('a damaged birthday is ignored', () => {
  for (const damaged of ['not json', 'null', '7', '{"month":"3","day":10}', '{"month":3}']) {
    kept.set('teatime.birthday', damaged);
    assert.equal(birthday(), null);
    assert.equal(isCardDue(on(2027, 3, 10)), false);
  }
});
