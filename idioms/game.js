import { start } from '../shared/crossword.js';
import { load, save } from '../shared/storage.js';
import { IDIOMS } from './list.js';
import { EDITION, LEVELS, isRight, isValidPuzzle, makePuzzle } from './logic.js';

const name = document.getElementById('idiom');
const meaning = document.getElementById('meaning');

// Makes a puzzle with idioms that have not been used lately, and remembers which ones it uses.
function nextPuzzle(level, size) {
  const saved = load('idioms-recent');
  const recent = Array.isArray(saved) ? saved.filter((idiom) => IDIOMS[idiom]) : [];
  const puzzle = makePuzzle(level, size, recent);
  const used = puzzle.sums.map(({ at }) => at.map((square) => puzzle.numbers[square].value).join(''));
  save('idioms-recent', [...recent.filter((idiom) => !used.includes(idiom)), ...used]);
  return puzzle;
}

start({
  name: 'idioms',
  levels: LEVELS,
  makePuzzle: nextPuzzle,
  isValidPuzzle,
  isRight,
  howTo: '把下面的字放進空格，\n令每個成語都正確。\n拖過去或點選都可以。',
  honour: '成語大師',
  record: (level, puzzle) => (puzzle && puzzle.edition !== EDITION ? `idioms-${level}` : `idioms${EDITION}-${level}`),
  explain(characters) {
    name.textContent = characters ? characters.join('') : '';
    meaning.textContent = characters ? IDIOMS[name.textContent] || '這也是一個成語' : '完成一個成語，這裏就會解釋';
  },
});
