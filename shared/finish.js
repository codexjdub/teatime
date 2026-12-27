// What happens at the end of a game: it is counted, then comes the result with the record, and the
// big show after the hardest level. A new rank is announced before the result.

import { celebrate, prepareSound } from './celebration.js';
import { goHome, say } from './dialog.js';
import { LEVEL_NAMES, TRIUMPH } from './levels.js';
import { countFinished, highest, keepBest, timeText } from './records.js';
import { isSoundOn, playSound } from './sounds.js';

const middleOf = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const text = element instanceof HTMLCanvasElement ? element : element.textContent;
  return { x: left + width / 2, y: top + height / 2, size: width, text };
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
// { title, text, picture }, and `festive` the one after the show, or null for no show. `results`
// tells about the best result; see dialog.js. `rank` is a new rank, or ''. `show` is what the show
// says; see celebration.js. `elements` are the squares on the screen, or canvases. `again` starts
// another game, and `next` is what that button says. `choose` lets the player choose a level, if
// the message should offer it. It waits `wait` seconds. `admire`, if there is one, then shows
// something to enjoy first, to the closing tune, and calls what it is given, while handling a
// touch, to go on with the rest.
export function conclude({ game, admire, wait = 0.7, ...rest }) {
  countFinished(game);
  if (!admire) {
    present({ ...rest, wait });
    return;
  }
  playSound('finish', wait);
  setTimeout(admire, wait * 1000, () => present({ ...rest, wait: 0.4, hasTune: false }));
}

function present({ plain, festive, results, rank, show, elements, again, next = '再玩一局', choose, wait, hasTune = true }) {
  if (!festive || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (hasTune) playSound('finish', Math.max(0, wait - 0.05)); // as the message opens
    setTimeout(tell, wait * 1000, rank, {
      ...plain,
      ...results,
      buttons: [[next, again], ...(choose ? [['換難度', choose]] : []), ['返回主頁', goHome]],
    });
    return;
  }
  if (isSoundOn()) prepareSound();
  setTimeout(() => {
    document.getElementById('app').inert = true;
    const party = celebrate({
      squares: elements.map(middleOf),
      ...show,
      isSilent: !isSoundOn(),
      onEnd: () => tell(rank, {
        ...festive,
        ...results,
        buttons: [[next, () => { party.stop(); again(); }], ['返回主頁', goHome]],
        look: 'festive',
      }),
    });
  }, 400);
}

// For a puzzle that is solved: keeps the time, and tells about it. `record` is the name the
// fastest time is kept under, and `level` is the level's name; the rest is as above.
export function finish({ record, level, seconds, isExpert, title = '全部答對了！', picture = null, ...rest }) {
  const { before, beaten, rank } = keepResult(record, seconds, true);
  const time = `用時 ${timeText(seconds)}`;
  conclude({
    plain: { title, text: `${level}，${time}`, picture },
    festive: isExpert ? { title: TRIUMPH, text: time, picture } : null,
    results: {
      best: before === null ? '' : `${beaten ? '舊紀錄' : '最快'} ${timeText(before)}`,
      record: beaten,
    },
    rank,
    ...rest,
  });
}
