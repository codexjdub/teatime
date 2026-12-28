// The red packets of the New Year, one a day from 初一 to 十五, each with a wish inside. One that
// was missed waits until 十五. Which are open is kept only on this device.

import { load, save } from '../shared/storage.js';
import { newYearDayOn } from './festivals.js';

// The wish of each day, and the line under it.
export const WISHES = [
  ['身體健康', '精神爽利，百病不侵'],
  ['雙喜臨門', '開年大吉，好事成雙'],
  ['三陽開泰', '好運一齊嚟'],
  ['四季平安', '春夏秋冬，出入平安'],
  ['五福臨門', '福氣滿屋'],
  ['六六大順', '事事順順利利'],
  ['人日快樂', '年初七，人人生日'],
  ['八方來財', '財源滾滾嚟'],
  ['長長久久', '平安又長壽'],
  ['十全十美', '樣樣都咁好'],
  ['龍馬精神', '身壯力健'],
  ['年年有餘', '豐衣足食'],
  ['步步高升', '日日有進步'],
  ['心想事成', '諗乜就有乜'],
  ['福壽康寧', '有福有壽，健康平安'],
];

const NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];

export const shortName = (day) => (day <= 10 ? `初${NUMBERS[day - 1]}` : NUMBERS[day - 1]);

export const dayName = (day) => (day <= 10 ? `年${shortName(day)}` : `正月${shortName(day)}`);

let known = null; // for a browser that keeps nothing

// `today` is the day of `date`, from 1 to 15, and `waiting` the days whose packets can be opened,
// the oldest first. Null when it is not the New Year.
export function packetsOn(date) {
  const today = newYearDayOn(date);
  if (!today) return null;
  const { year, opened } = load('packets') || known || {};
  const isOpened = WISHES.map((wish, i) => year === date.getFullYear() && Array.isArray(opened) && opened.includes(i + 1));
  const waiting = [];
  for (let day = 1; day <= today; day++) if (!isOpened[day - 1]) waiting.push(day);
  return { today, isOpened, waiting };
}

export function keepOpened(date, day) {
  const { isOpened } = packetsOn(date);
  isOpened[day - 1] = true;
  known = { year: date.getFullYear(), opened: WISHES.map((wish, i) => i + 1).filter((other) => isOpened[other - 1]) };
  save('packets', known);
}
