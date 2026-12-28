import { start } from '../shared/crossword.js';
import { LEVELS, isRight, isValidPuzzle, makePuzzle } from './logic.js';

start({
  name: 'numbers',
  levels: LEVELS,
  makePuzzle,
  isValidPuzzle,
  isRight: (sum, values) => isRight(sum.ops, values),
  howTo: '將下面嘅數字擺入空格，\n令每條算式都啱。\n拖過去得，撳一撳都得。',
  honour: '數學大師',
  record: (level) => level,
});
