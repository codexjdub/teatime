// Playing a crossword by putting loose tiles into its empty squares: 數學填字 with numbers and
// 成語填字 with characters. In a puzzle, `numbers` are the squares that hold a number or a
// character, and `sums` are the sums or idioms that go through them.

import { askToGiveUp, goHome, isOpen, say } from './dialog.js';
import { finish } from './finish.js';
import { best, timeText } from './records.js';
import { shuffled } from './shuffle.js';
import { playMove, playSound } from './sounds.js';
import { load, save } from './storage.js';

const HINTS = 3;
const DRAG_START = 8; // pixels a finger moves before a tap becomes a drag

const $ = (id) => document.getElementById(id);
const play = $('play');
const grid = $('grid');

let game; // what makes this game different from the other; see start()
let level = 'easy';
let puzzle = null;
let tiles = []; // loose tiles: { value, at, locked }; at is the square it fills, or null
let order = []; // tile indexes in the order they are shown
let history = []; // earlier positions of every tile, for undo
let hints = HINTS;
let seconds = 0;
let running = false;

let picked = null; // tile chosen by tapping
let aimed = null; // empty square chosen by tapping
let drag = null;
let squares = []; // elements for puzzle.numbers
let signs = []; // elements for puzzle.signs
let cell = 40;

const tileAt = (square) => tiles.find((tile) => tile.at === square);
const valueAt = (square) => {
  const number = puzzle.numbers[square];
  if (number.given) return number.value;
  const tile = tileAt(square);
  return tile ? tile.value : 0;
};
const isOpenSquare = (square) => {
  const tile = tileAt(square);
  return !puzzle.numbers[square].given && !(tile && tile.locked);
};
const clockText = () => timeText(seconds);
// The values of all loose tiles. Some may belong nowhere.
const looseValues = ({ numbers, extras = [] }) => [...numbers.filter((n) => !n.given).map((n) => n.value), ...extras];

/* Saving */

function store() {
  save(game.name, puzzle ? { level, puzzle, tiles, order, history, hints, seconds } : { level });
}

function restore() {
  const saved = load(game.name);
  if (!saved) return false;
  if (game.levels[saved.level]) level = saved.level;
  if (!game.isValidPuzzle(saved.puzzle)) return false;
  const { numbers } = saved.puzzle;
  const loose = looseValues(saved.puzzle);
  const inOrder = (list) => list.slice().sort().join();
  const fits = (places) => Array.isArray(places) && places.length === loose.length
    && places.every((at) => at === null || (numbers[at] && !numbers[at].given))
    && new Set(places.filter((at) => at !== null)).size === places.filter((at) => at !== null).length;
  if (!Array.isArray(saved.tiles) || !saved.tiles.every(Boolean) || !fits(saved.tiles.map((t) => t.at))) return false;
  if (inOrder(saved.tiles.map((t) => t.value)) !== inOrder(loose)) return false;
  if (!Array.isArray(saved.order) || inOrder(saved.order) !== inOrder(loose.map((_, i) => i))) return false;
  if (!Array.isArray(saved.history) || !saved.history.every(fits)) return false;
  if (!Number.isInteger(saved.hints) || !Number.isInteger(saved.seconds)) return false;
  ({ puzzle, tiles, order, history, hints, seconds } = saved);
  return true;
}

/* Drawing */

function buildGrid() {
  grid.textContent = '';
  const add = (tag, { x, y }, className, text) => {
    const element = document.createElement(tag);
    element.className = `square ${className}`;
    element.style.left = `calc(var(--cell) * ${x})`;
    element.style.top = `calc(var(--cell) * ${y})`;
    element.textContent = text;
    grid.appendChild(element);
    return element;
  };
  signs = puzzle.signs.map((sign) => add('div', sign, 'sign', sign.text));
  squares = puzzle.numbers.map((number, i) => {
    if (number.given) return add('div', number, number.value > 99 ? 'long' : '', number.value);
    const element = add('button', number, 'blank', '');
    element.type = 'button';
    element.dataset.square = i;
    return element;
  });
}

function buildTiles() {
  $('loose').textContent = '';
  order.forEach((t) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'tile';
    element.dataset.tile = t;
    element.textContent = tiles[t].value;
    element.classList.toggle('long', tiles[t].value > 99);
    $('loose').appendChild(element);
  });
}

function layOut() {
  if (!puzzle) return;
  const sideways = window.innerWidth > window.innerHeight;
  const loose = $('loose');
  const large = Math.min(window.innerWidth, window.innerHeight) >= 600;
  const many = tiles.length > (large ? 25 : 16);
  document.body.classList.toggle('many', many);
  const gap = large ? 9 : (window.innerHeight < 420 ? 4 : 6);

  // Sets the size of the loose tiles, and gives how large the smallest thing to read then is: a
  // tile, or a square of the grid, which gets the room that is left.
  const fit = (perRow) => {
    const tile = Math.floor(Math.min((loose.clientWidth - 14 - gap * (perRow - 1)) / perRow, 60));
    loose.style.setProperty('--per-row', perRow);
    loose.style.setProperty('--tile', `${tile}px`);
    const { clientWidth, clientHeight } = $('area');
    cell = Math.floor(Math.min((clientWidth - 14) / puzzle.width, (clientHeight - 14) / puzzle.height, 64));
    return Math.min(tile, cell);
  };
  if (sideways) fit(large ? (many ? 7 : 5) : (many ? 9 : 6));
  else if (large) fit(10);
  else { // an upright phone has the least room
    const choices = many ? [7, 8, 9] : [7, 8];
    const sizes = choices.map(fit);
    fit(choices[sizes.indexOf(Math.max(...sizes))]);
  }

  const { clientWidth: width, clientHeight: height } = $('area');
  grid.style.setProperty('--cell', `${cell}px`);
  grid.style.left = `${Math.round((width - cell * puzzle.width) / 2)}px`;
  grid.style.top = `${Math.round((height - cell * puzzle.height) / 2)}px`;
}

const rightSums = () => puzzle.sums.filter((sum) => {
  const values = sum.at.map(valueAt);
  return values.every(Boolean) && game.isRight(sum, values);
});
const isSolved = () => rightSums().length === puzzle.sums.length;

function draw() {
  const right = rightSums();
  const rightSquares = new Set(right.flatMap((sum) => sum.at));
  const rightSigns = new Set(right.flatMap((sum) => sum.signs));
  signs.forEach((element, i) => element.classList.toggle('right', rightSigns.has(i)));
  squares.forEach((element, i) => {
    element.classList.toggle('right', rightSquares.has(i));
    if (puzzle.numbers[i].given) return;
    const value = valueAt(i);
    element.textContent = value || '';
    element.classList.toggle('filled', Boolean(value));
    element.classList.toggle('fixed', !isOpenSquare(i));
    element.classList.toggle('long', value > 99);
    element.classList.toggle('aimed', aimed === i);
    element.classList.toggle('target', Boolean(drag) && drag.target === i);
    element.setAttribute('aria-label', value ? String(value) : '空格');
  });
  $('loose').querySelectorAll('[data-tile]').forEach((element) => {
    const t = Number(element.dataset.tile);
    element.classList.toggle('placed', tiles[t].at !== null);
    element.classList.toggle('lifted', Boolean(drag) && drag.tile === t);
    element.classList.toggle('picked', picked === t);
  });
  $('level').textContent = game.levels[level].name;
  $('hints').textContent = hints;
  $('hint').disabled = hints === 0;
  $('undo').disabled = history.length === 0;
  $('restart').disabled = !tiles.some((tile) => tile.at !== null && !tile.locked);
  $('clock').textContent = clockText();
}

/* Explaining: some games have a line that tells more about a sum or idiom that is right. */

let explained = null;

function explain(sum) {
  explained = sum;
  if (game.explain) game.explain(sum && sum.at.map(valueAt));
}

// Tapping a square that cannot be changed explains it, and the other way through it next time.
function explainAt(square) {
  const choices = rightSums().filter((sum) => sum.at.includes(square));
  if (choices.length) explain(choices[(choices.indexOf(explained) + 1) % choices.length]);
}

/* Playing */

// `sound` is the sound of the move, and `before` the sums that were right before it.
function finishMove(sound, before = null) {
  picked = null;
  aimed = null;
  draw();
  const right = rightSums();
  const finished = before === null ? undefined : right.find((sum) => !before.includes(sum));
  if (finished) explain(finished);
  else if (explained && !right.includes(explained)) explain(null);
  if (!isSolved()) {
    playMove(sound, Boolean(finished));
    store();
    return;
  }
  playSound(sound);
  running = false;
  const done = level;
  save(game.name, { level });
  finish({
    game: game.name,
    record: game.record(done, puzzle),
    level: game.levels[done].name,
    seconds,
    isExpert: done === 'expert',
    show: { honour: game.honour },
    elements: [...signs, ...squares],
    again: () => newPuzzle(done),
    choose: chooseLevel,
  });
}

// Moves a tile to a square, or back under the grid when `square` is null.
function moveTile(t, square) {
  const tile = tiles[t];
  if (tile.at === square) return;
  const before = rightSums();
  history.push(tiles.map(({ at }) => at));
  const other = square === null ? null : tileAt(square);
  if (other) other.at = tile.at; // swaps places, or goes back under the grid
  tile.at = square;
  if (square === null) finishMove('back');
  else finishMove('place', before);
}

function tapTile(t) {
  if (aimed !== null) {
    moveTile(t, aimed);
    return;
  }
  picked = picked === t ? null : t;
  draw();
}

function tapSquare(square) {
  if (!isOpenSquare(square)) {
    explainAt(square);
    return;
  }
  const tile = tileAt(square);
  if (picked !== null) {
    moveTile(picked, square);
  } else if (tile) {
    moveTile(tiles.indexOf(tile), null);
  } else {
    aimed = aimed === square ? null : square;
    draw();
  }
}

function undo() {
  if (!history.length) return;
  history.pop().forEach((at, t) => { tiles[t].at = at; });
  finishMove('back');
}

function restart() {
  history.push(tiles.map(({ at }) => at));
  tiles.forEach((tile) => { if (!tile.locked) tile.at = null; });
  finishMove('back');
}

function sort() {
  const isLoose = (t) => tiles[t].at === null;
  const byValue = (a, b) => tiles[a].value - tiles[b].value;
  order = [...order.filter(isLoose).sort(byValue), ...order.filter((t) => !isLoose(t)).sort(byValue)];
  buildTiles();
  draw();
  store();
}

// Fills in one right tile for good: the chosen square, or the one closest to finishing a sum.
function hint() {
  if (hints === 0) return;
  const isWrong = (i) => !puzzle.numbers[i].given && valueAt(i) !== puzzle.numbers[i].value;
  const toGo = (i) => Math.min(...puzzle.sums.filter((sum) => sum.at.includes(i)).map((sum) => sum.at.filter(isWrong).length));
  const wrong = puzzle.numbers.map((_, i) => i).filter(isWrong);
  if (!wrong.length) return;
  const square = aimed !== null ? aimed : wrong.reduce((best, i) => (toGo(i) < toGo(best) ? i : best));
  const { value } = puzzle.numbers[square];
  const before = rightSums();
  const fitting = tiles.filter((tile) => tile.value === value);
  const tile = fitting.find(({ at }) => at === null) || fitting.find(({ at }) => puzzle.numbers[at].value !== value);
  const other = tileAt(square);
  if (other) other.at = null;
  tile.at = square;
  tile.locked = true;
  hints--;
  history = []; // a hint cannot be undone
  finishMove('hint', before);
  const element = squares[square];
  element.classList.add('hinted');
  element.addEventListener('animationend', () => element.classList.remove('hinted'), { once: true });
}

/* Dragging and tapping */

function nearestSquare(x, y) {
  let best = null;
  let closest = cell * 1.1;
  squares.forEach((element, i) => {
    if (!isOpenSquare(i)) return;
    const box = element.getBoundingClientRect();
    const distance = Math.hypot(box.left + box.width / 2 - x, box.top + box.height / 2 - y);
    if (distance < closest) {
      closest = distance;
      best = i;
    }
  });
  return best;
}

play.addEventListener('pointerdown', (event) => {
  if (drag || !running) return;
  const element = event.target.closest('[data-tile], [data-square]');
  if (!element) return;
  const square = element.dataset.square === undefined ? null : Number(element.dataset.square);
  const placed = square === null ? null : tileAt(square);
  let tile = null;
  if (square === null) tile = Number(element.dataset.tile);
  else if (placed && !placed.locked) tile = tiles.indexOf(placed);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, square, tile, ghost: null, target: null };
  play.setPointerCapture(event.pointerId);
});

play.addEventListener('pointermove', (event) => {
  if (!drag || drag.id !== event.pointerId || drag.tile === null) return;
  if (!drag.ghost) {
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_START) return;
    picked = null;
    aimed = null;
    drag.ghost = document.createElement('div');
    drag.ghost.className = `tile ghost${tiles[drag.tile].value > 99 ? ' long' : ''}`;
    drag.ghost.style.display = 'flex';
    drag.ghost.style.alignItems = 'center';
    drag.ghost.style.justifyContent = 'center';
    drag.ghost.textContent = tiles[drag.tile].value;
    $('loose').appendChild(drag.ghost);
  }
  // Show the number just above the finger, so it is not hidden.
  const size = drag.ghost.offsetWidth;
  const x = event.clientX;
  const y = event.clientY - (event.pointerType === 'mouse' ? 0 : size * 0.8);
  drag.ghost.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px)`;
  drag.target = nearestSquare(x, y);
  draw();
});

function endDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  const { ghost, tile, square, target } = drag;
  drag = null;
  if (ghost) ghost.remove();
  if (event.type === 'pointercancel') draw();
  else if (ghost) {
    if (tiles[tile].at === target) draw();
    else moveTile(tile, target);
  } else if (square !== null) tapSquare(square);
  else tapTile(tile);
}

play.addEventListener('pointerup', endDrag);
play.addEventListener('pointercancel', endDrag);
// Without this, the browser may ignore the first tap after a quick swipe.
play.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
grid.addEventListener('click', (event) => {
  const square = squares.indexOf(event.target);
  if (running && square >= 0 && puzzle.numbers[square].given) explainAt(square);
});
// Keyboards and screen readers send a click without a touch.
play.addEventListener('click', (event) => {
  const element = event.target.closest('[data-tile], [data-square]');
  if (event.detail !== 0 || !element || !running) return;
  if (element.dataset.tile !== undefined) tapTile(Number(element.dataset.tile));
  else tapSquare(Number(element.dataset.square));
});

/* Starting, pausing and the clock */

function show() {
  explain(null);
  buildGrid();
  buildTiles();
  draw();
  layOut();
}

function resume() {
  running = true;
}

function newPuzzle(chosen) {
  level = chosen;
  puzzle = game.makePuzzle(level, Math.min(window.innerWidth, window.innerHeight) >= 700 ? 'large' : 'small');
  tiles = shuffled(looseValues(puzzle)).map((value) => ({ value, at: null, locked: false }));
  order = tiles.map((_, i) => i);
  history = [];
  hints = HINTS;
  seconds = 0;
  picked = aimed = drag = null;
  show();
  store();
  resume();
}

function chooseLevel() {
  const isUnfinished = puzzle !== null && !isSolved();
  const hasBegun = isUnfinished && tiles.some((tile) => tile.at !== null);
  running = false;
  const names = Object.keys(game.levels);
  const fastest = (name) => {
    const time = best(game.record(name));
    return time === null ? '' : `最快 ${timeText(time)}`;
  };
  const buttons = names.map((name) => [game.levels[name].name, () => (hasBegun ? askToGiveUp(resume, () => newPuzzle(name)) : newPuzzle(name)), fastest(name)]);
  say({
    title: '揀難度',
    text: isUnfinished ? '揀咗就會開新一局。' : game.howTo,
    buttons,
    ways: [...(isUnfinished ? [['繼續呢局', resume]] : []), ['返回主頁', goHome]],
    main: names.indexOf(level),
  });
}

function pause() {
  if (!running) return;
  running = false;
  store();
  say({ title: '暫停', text: clockText(), buttons: [['繼續', resume], ['開新一局', chooseLevel], ['返回主頁', goHome]] });
}

setInterval(() => {
  if (!running || isOpen()) return;
  seconds++;
  $('clock').textContent = clockText();
  if (seconds % 5 === 0) store();
}, 1000);

if ($('sort')) $('sort').addEventListener('click', () => running && sort());
$('undo').addEventListener('click', () => running && undo());
$('restart').addEventListener('click', () => running && restart());
$('hint').addEventListener('click', () => running && hint());
$('level').addEventListener('click', () => running && chooseLevel());
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (running) store(); });
window.addEventListener('resize', layOut);

// Starts a game. `chosen` is:
//   name           what the unfinished game is saved under
//   levels, makePuzzle, isValidPuzzle, isRight   from the game's logic.js
//   howTo          the instructions, shown before the first puzzle
//   honour         what the show after an expert puzzle calls the player
//   record(level, puzzle)  the name the fastest time is kept under; without a puzzle, for new ones
//   explain(values)  optional: tells about a sum or idiom that is right; null clears it
export function start(chosen) {
  game = chosen;
  if (restore()) {
    show();
    say({ title: '繼續上一局？', text: `${game.levels[level].name}，${clockText()}`, buttons: [['繼續', resume], ['開新一局', chooseLevel], ['返回主頁', goHome]] });
  } else {
    puzzle = null;
    $('level').textContent = game.levels[level].name;
    chooseLevel();
  }
}
