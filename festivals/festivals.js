// The festivals the home page celebrates. Each has its own words for the greeting and its own sky:
// the pictures are in this folder, and the colours in home.css.

// Month and day of 初一, 端午, 中秋 and 冬至, from the calendar tables of the Hong Kong Observatory.
// Browsers know the lunar calendar too, but some have a day wrong, such as 初一 in 2027.
const LUNAR = {
  2027: '2/6 6/9 9/15 12/22',
  2028: '1/26 5/28 10/3 12/21',
  2029: '2/13 6/16 9/22 12/21',
  2030: '2/3 6/5 9/12 12/22',
  2031: '1/23 6/24 10/1 12/22',
  2032: '2/11 6/12 9/19 12/21',
  2033: '1/31 6/1 9/8 12/21',
  2034: '2/19 6/20 9/27 12/22',
  2035: '2/8 6/10 9/16 12/22',
  2036: '1/28 5/30 10/4 12/21',
  2037: '2/15 6/18 9/24 12/21',
  2038: '2/4 6/7 9/13 12/22',
  2039: '1/24 5/27 10/2 12/22',
  2040: '2/12 6/14 9/20 12/21',
  2041: '2/1 6/3 9/10 12/21',
  2042: '1/22 6/22 9/28 12/22',
  2043: '2/10 6/11 9/17 12/22',
  2044: '1/30 5/31 10/5 12/21',
  2045: '2/17 6/19 9/25 12/21',
  2046: '2/6 6/8 9/15 12/22',
  2047: '1/26 5/29 10/4 12/22',
  2048: '2/14 6/15 9/22 12/21',
  2049: '2/2 6/4 9/11 12/21',
  2050: '1/23 6/23 9/30 12/22',
  2051: '2/11 6/13 9/19 12/22',
  2052: '2/1 6/1 9/7 12/21',
  2053: '2/19 6/20 9/26 12/21',
  2054: '2/8 6/10 9/16 12/22',
  2055: '1/28 5/30 10/5 12/22',
  2056: '2/15 6/17 9/24 12/21',
  2057: '2/4 6/6 9/13 12/21',
  2058: '1/24 6/25 10/2 12/21',
  2059: '2/12 6/14 9/21 12/22',
  2060: '2/2 6/3 9/9 12/21',
};

const [NEW_YEAR, DRAGON_BOATS, MOON, SOLSTICE] = [0, 1, 2, 3];

// Days are counted in whole numbers, so that summer time cannot move them.
const dayOf = (year, month, day) => Date.UTC(year, month - 1, day) / 86400000;

// Not a number after the last year of the table, and then no day matches.
const lunar = (year, which) => (LUNAR[year] ? dayOf(year, ...LUNAR[year].split(' ')[which].split('/')) : NaN);

function secondSundayInMay(year) {
  const weekday = new Date(Date.UTC(year, 4, 1)).getUTCDay(); // 0 is Sunday
  return dayOf(year, 5, 8 + (7 - weekday) % 7);
}

// The day of the New Year, from 1 on 初一 to 15 on 十五, or 0 at any other time.
export function newYearDayOn(date) {
  const day = dayOf(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lunar(date.getFullYear(), NEW_YEAR) + 1;
  return day >= 1 && day <= 15 ? day : 0;
}

// `first` gives the first day, and `days` how many there are if it is more than one. A greeting
// that is long already has `isLong`, and goes without the question after it.
const FESTIVALS = [
  { sky: 'new-year', words: '新年快樂', first: (year) => dayOf(year, 1, 1) },
  { sky: 'spring', words: '身體健康', first: (year) => lunar(year, NEW_YEAR), days: 7 },
  { sky: 'lanterns', words: '元宵快樂', first: (year) => lunar(year, NEW_YEAR) + 14 },
  { sky: 'mothers', words: '母親節快樂', first: secondSundayInMay, isLong: true },
  { sky: 'dragon-boats', words: '端午快樂', first: (year) => lunar(year, DRAGON_BOATS) },
  { sky: 'moon', words: '中秋快樂', first: (year) => lunar(year, MOON) },
  { sky: 'solstice', words: '冬至快樂', first: (year) => lunar(year, SOLSTICE) },
  { sky: 'christmas', words: '聖誕快樂', first: (year) => dayOf(year, 12, 24), days: 3 },
];

// The festival on the day of `date`, or null on an ordinary day.
export function festivalOn(date) {
  const year = date.getFullYear();
  const today = dayOf(year, date.getMonth() + 1, date.getDate());
  return FESTIVALS.find(({ first, days = 1 }) => today >= first(year) && today < first(year) + days) || null;
}
