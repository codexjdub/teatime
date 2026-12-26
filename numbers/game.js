import { start } from '../shared/crossword.js';
import { LEVELS, isRight, isValidPuzzle, makePuzzle } from './logic.js';

start({
  name: 'numbers',
  levels: LEVELS,
  makePuzzle,
  isValidPuzzle,
  isRight: (sum, values) => isRight(sum.ops, values),
  howTo: '把下面的數字放進空格，\n令每條算式都正確。\n可以拖過去，也可以點選。',
  honour: '數學大師',
  record: (level) => level,
});
