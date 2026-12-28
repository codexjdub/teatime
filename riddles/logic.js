// The rules of 猜燈謎: which ten riddles make a round, what to choose from, and how a riddle is
// written on the lantern.

import { LEVEL_NAMES } from '../shared/levels.js';
import { shuffled } from '../shared/shuffle.js';
import { EASY, EXPERT, HARD, MEDIUM } from './list.js';

export const ROUND = 10;
const REST = 0.8; // the share of a level's riddles that rest after they were used

// With `spells`, the answer is put together from loose characters; otherwise it is one of four.
// With `once`, a wrong answer ends the riddle; otherwise the player tries again.
export const LEVELS = {
  easy: { name: LEVEL_NAMES.easy },
  medium: { name: LEVEL_NAMES.medium },
  hard: { name: LEVEL_NAMES.hard, spells: true },
  expert: { name: LEVEL_NAMES.expert, spells: true, once: true },
};

// Every riddle by its text: { level, kind, answer, also, why, others }. `also` is another way to
// put the answer, or undefined, and `others` are the wrong choices or characters.
export const RIDDLES = {};
[['easy', EASY], ['medium', MEDIUM], ['hard', HARD], ['expert', EXPERT]].forEach(([level, list]) => {
  list.forEach(([riddle, kind, answers, why, others]) => {
    const [answer, also] = answers.split('/');
    RIDDLES[riddle] = { level, kind, answer, also, why, others: LEVELS[level].spells ? [...others] : others.split(' ') };
  });
});

// What to guess, in words
const HINTS = {
  字: '猜一個字', 四個字: '猜四個字', 身體: '猜身體一部分', 自然: '猜大自然一樣嘢', 事物: '猜一樣嘢', 時間: '猜一個日子',
  交通: '猜一樣同交通有關嘅嘢', 節日: '猜一樣過節嘅嘢',
};
const ONES = ['成語', '數目字', '三國人物', '中國地名', '香港地名', '國家', '城市'];
const KINDS = ['天氣', '水果', '食物', '動物', '昆蟲', '植物', '蔬菜', '海鮮', '飲品', '活動'];
export const hintFor = (kind) => HINTS[kind] || `猜一${ONES.includes(kind) ? '個' : KINDS.includes(kind) ? '種' : '樣'}${kind}`;

export const isRight = (riddle, answer) => [RIDDLES[riddle].answer, RIDDLES[riddle].also].includes(answer);

const choicesFor = ({ level, answer, others }) => [...(LEVELS[level].spells ? answer : [answer]), ...others];

// Ten questions: [{ riddle, choices }]. `recent` lists riddles already used, the latest last. No
// two in a round have the same answer.
export function makeRound(level, recent = [], random = Math.random) {
  const all = Object.keys(RIDDLES).filter((riddle) => RIDDLES[riddle].level === level);
  const resting = recent.filter((riddle) => all.includes(riddle)).slice(-Math.floor(all.length * REST));
  const answers = new Set();
  const chosen = shuffled(all.filter((riddle) => !resting.includes(riddle)), random).filter((riddle) => {
    const { answer } = RIDDLES[riddle];
    if (answers.size === ROUND || answers.has(answer)) return false;
    answers.add(answer);
    return true;
  });
  return chosen.map((riddle) => ({ riddle, choices: shuffled(choicesFor(RIDDLES[riddle]), random) }));
}

// Whether a saved round can still be played, since the list may have changed.
export function isValidRound(round, level) {
  const inOrder = (list) => [...list].sort().join();
  return Array.isArray(round) && round.length === ROUND && round.every((question) => question
    && Object.prototype.hasOwnProperty.call(RIDDLES, question.riddle)
    && RIDDLES[question.riddle].level === level
    && Array.isArray(question.choices)
    && inOrder(question.choices) === inOrder(choicesFor(RIDDLES[question.riddle])));
}

/* Writing on the lantern. All measures are in thousandths of the lantern's width. */

const PAPER = { width: 640, height: 535 }; // what the slip of paper has room for
const LARGEST = 118;
const SMALLEST = 40;
const LINE = 1.28; // the height of a line, in letters
const HANGING = 0.5; // how much of a mark at the end of a line counts; see riddles.css

export const isMark = (character) => /[，、；：。？]/.test(character);
const widthOf = (text) => [...text].reduce((sum, character, i) => {
  if (/[./]/.test(character)) return sum + 0.35;
  if (/[0-9×÷]/.test(character)) return sum + 0.6;
  return sum + (i === text.length - 1 && isMark(character) ? HANGING : 1);
}, 0);

// The largest writing with which `parts` fit on the paper, none of them broken over two lines.
function fill(parts) {
  for (let size = LARGEST; size >= SMALLEST; size--) {
    const lines = [''];
    parts.forEach((part) => {
      const longer = lines[lines.length - 1] + part;
      if (widthOf(longer) * size <= PAPER.width) lines[lines.length - 1] = longer;
      else lines.push(part);
    });
    const fits = lines.every((line) => line && widthOf(line) * size <= PAPER.width);
    if (fits && lines.length * LINE * size <= PAPER.height) return { size, lines };
  }
  return { size: 0, lines: [] };
}

// Breaks a riddle into lines: { size, lines }. The lines end where the sentence pauses, unless a
// long riddle would become too small for that.
export function writeOn(riddle) {
  const poem = fill(riddle.match(/＝?[^，、；：？＝]+[，、；：？]?/g));
  if (poem.size >= 60) return poem;
  const prose = fill(riddle.match(/[^，、；：？][，、；：？]?/g));
  return prose.size > poem.size * 1.1 ? prose : poem;
}
