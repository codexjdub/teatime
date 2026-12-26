// What happens when a number puzzle is solved: the time, the record, and the big show after
// the hardest level.

import { celebrate, prepareSound } from './celebration.js';
import { goHome, say } from './dialog.js';
import { keepBest, timeText } from './records.js';
import { isSoundOn, playSound } from './sounds.js';

const middleOf = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, size: width, text: element.textContent };
};

// Call this while handling the winning touch. `record` is the name the fastest time is kept
// under, `level` is the level's name, `honour` is what the show calls the player, and
// `elements` are the squares on the screen. `again` starts another puzzle, and `choose` lets
// the player choose a level.
export function finish({ record, level, seconds, isExpert, honour, elements, again, choose }) {
  const { before, beaten } = keepBest(record, seconds, true);
  const time = `用時 ${timeText(seconds)}`;
  const results = {
    best: before === null ? '' : `${beaten ? '舊紀錄' : '最快'} ${timeText(before)}`,
    record: beaten,
  };
  if (!isExpert || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    playSound('finish', 0.65); // as the message opens
    setTimeout(say, 700, {
      title: '全部答對了！',
      text: `${level}，${time}`,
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
      isSilent: !isSoundOn(),
      onEnd: () => say({
        title: '專家級完成！',
        text: time,
        ...results,
        buttons: [['再玩一局', () => { party.stop(); again(); }], ['返回主頁', goHome]],
        look: 'festive',
      }),
    });
  }, 400);
}
