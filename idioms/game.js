import { start } from '../shared/crossword.js';
import { IDIOMS } from './list.js';
import { LEVELS, isRight, isValidPuzzle, makePuzzle } from './logic.js';

const name = document.getElementById('idiom');
const meaning = document.getElementById('meaning');

start({
  name: 'idioms',
  levels: LEVELS,
  makePuzzle,
  isValidPuzzle,
  isRight,
  howTo: '把下面的字放進空格，\n令每個成語都正確。\n拖過去或點選都可以。',
  honour: '成語大師',
  record: (level) => `idioms-${level}`,
  explain(characters) {
    name.textContent = characters ? characters.join('') : '';
    meaning.textContent = characters ? IDIOMS[name.textContent] : '完成一個成語，這裏就會解釋';
  },
});
