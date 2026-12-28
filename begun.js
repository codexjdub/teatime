// What the home page says under a game that was begun and not finished, or null.

import { placedIn } from './jigsaw/logic.js';
import { unfinished } from './jigsaw/unfinished.js';
import { LEVEL_NAMES } from './shared/levels.js';
import { timeText } from './shared/records.js';
import { load } from './shared/storage.js';

const puzzle = ({ level, puzzle: begun, seconds }) => begun && LEVEL_NAMES[level] && `${LEVEL_NAMES[level]}，${timeText(seconds)}`;
const round = (unit) => ({ level, round: begun, at }) => begun && LEVEL_NAMES[level] && `${LEVEL_NAMES[level]}，第 ${at + 1} ${unit}`;

const PLACES = {
  blocks: ({ game }) => game && `${game.score.toLocaleString('en')} 分`,
  numbers: puzzle,
  sudoku: puzzle,
  idioms: puzzle,
  sayings: round('題'),
  riddles: round('個'),
};

export function begunLine(name) {
  if (name === 'jigsaw') {
    const count = unfinished().filter((one) => placedIn(one.puzzle) > 0).length;
    return count ? `未砌完：${count} 幅相` : null;
  }
  const place = PLACES[name](load(name) || {});
  return place ? `未玩完：${place}` : null;
}
