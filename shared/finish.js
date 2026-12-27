// What happens at the end of a game: it is counted, then comes the result with the record, and the
// big show after the hardest level. A new rank is announced before the result.

import { celebrate, prepareSound } from './celebration.js';
import { goHome, say } from './dialog.js';
import { LEVEL_NAMES, TRIUMPH } from './levels.js';
import { countFinished, highest, keepBest, timeText } from './records.js';
import { isSoundOn, playSound } from './sounds.js';

const middleOf = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, size: width, text: element.textContent };
};

// Keeps the result of a puzzle like keepBest, and also gives the player's new rank, or '' if it
// stays as it was.
export function keepResult(...result) {
  const levels = Object.keys(LEVEL_NAMES);
  const before = highest(levels);
  const kept = keepBest(...result);
  const now = highest(levels);
  return { ...kept, rank: now === before ? '' : LEVEL_NAMES[now] };
}

// Shows the closing message. A new rank comes first, on a red notice like the one that brought
// the news of a passed exam to the family.
function tell(rank, message) {
  if (!rank) {
    say(message);
    return;
  }
  const thank = () => {
    document.getElementById('app').inert = true;
    setTimeout(say, 400, message); // so that tapping twice does not press a button on it
  };
  say({ title: '捷報', text: '恭喜高升', rank, buttons: [['多謝！', thank]], look: `${message.look || ''} news` });
}

// The closing message, after the big show if there is one. Call this once, while handling the
// touch that ends the game. `game` is the name to count it under. `plain` is the message's
// { title, text }, and `festive` the one after the show, or null for no show. `results` tells
// about the best result; see dialog.js. `rank` is a new rank, or ''. `honour` is what the show calls the player, `points` the
// score out of 100, and `elements` are the squares on the screen. `again` starts another game,
// and `choose` lets the player choose a level. The message waits `wait` seconds.
export function conclude({ game, plain, festive, results, rank, honour, points, elements, again, choose, wait = 0.7 }) {
  countFinished(game);
  if (!festive || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    playSound('finish', Math.max(0, wait - 0.05)); // as the message opens
    setTimeout(tell, wait * 1000, rank, {
      ...plain,
      ...results,
      buttons: [['再玩一局', again], ['換難度', choose], ['返回主頁', goHome]],
    });
    return;
  }
  if (isSoundOn()) prepareSound();
  setTimeout(() => {
    document.getElementById('app').inert = true;
    const party = celebrate({
      squares: elements.map(middleOf),
      honour,
      points,
      isSilent: !isSoundOn(),
      onEnd: () => tell(rank, {
        ...festive,
        ...results,
        buttons: [['再玩一局', () => { party.stop(); again(); }], ['返回主頁', goHome]],
        look: 'festive',
      }),
    });
  }, 400);
}

// For a number puzzle or crossword that is solved: keeps the time, and tells about it. `record`
// is the name the fastest time is kept under, and `level` is the level's name; the rest is as above.
export function finish({ record, level, seconds, isExpert, ...rest }) {
  const { before, beaten, rank } = keepResult(record, seconds, true);
  const time = `用時 ${timeText(seconds)}`;
  conclude({
    plain: { title: '全部答對了！', text: `${level}，${time}` },
    festive: isExpert ? { title: TRIUMPH, text: time } : null,
    results: {
      best: before === null ? '' : `${beaten ? '舊紀錄' : '最快'} ${timeText(before)}`,
      record: beaten,
    },
    rank,
    ...rest,
  });
}
