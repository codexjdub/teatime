// What the home page says and shows: on the player's birthday or a festival its own words and sky,
// and otherwise those of the time of day. `ask` is the question that follows.

import { isBirthday } from './festivals/birthday.js';
import { festivalOn } from './festivals/festivals.js';

const ASK = '今天玩甚麼？';

export function greetingAt(date) {
  if (isBirthday(date)) return { sky: 'birthday', words: '生日快樂', ask: ASK };
  const festival = festivalOn(date);
  if (festival) return { sky: festival.sky, words: festival.words, ask: festival.isLong ? '' : ASK };
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return { sky: 'morning', words: '早晨', ask: ASK };
  if (hour >= 12 && hour < 18) return { sky: 'afternoon', words: '午安', ask: ASK };
  return { sky: 'evening', words: '晚上好', ask: ASK };
}
