import { askToGiveUp, goHome, isOpen, say } from '../shared/dialog.js';
import { finish } from '../shared/finish.js';
import { best, timeText } from '../shared/records.js';
import { playMove, playSound } from '../shared/sounds.js';
import { load, save } from '../shared/storage.js';
import { LEVELS, PEERS, UNITS, easiestSquare, isValidPuzzle, makePuzzle } from './logic.js';

const HINTS = 3;
const MOST_UNDO = 200;
const HOW_TO = '每橫行、直行和粗框，\n1 至 9 各出現一次。\n先點空格，再點數字。';
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const $ = (id) => document.getElementById(id);
const play = $('play');
const grid = $('grid');
const nothing = () => Array(81).fill(0);

let level = 'easy';
let puzzle = null;
let values = nothing(); // the player's numbers, and those from hints
let notes = nothing(); // small notes as bits: 1 << digit
let hinted = []; // squares filled by hints, which stay as they are
let history = []; // earlier values and notes, for undo
let hints = HINTS;
let seconds = 0;
let noting = false;
let running = false;

let aimed = null; // the chosen square
let picked = null; // the digit chosen before a square

const valueAt = (i) => (puzzle.given[i] ? puzzle.solution[i] : values[i]);
const isRight = (i) => valueAt(i) === puzzle.solution[i];
// Squares that still need a number, or a better one
const isToDo = (i) => !puzzle.given[i] && !isRight(i);
const isSolved = () => puzzle.solution.every((_, i) => isRight(i));
const isOwn = (i) => !puzzle.given[i] && !hinted.includes(i);
// The levels that are hard to do from memory
const hasNotes = () => LEVELS[level].skill > 1;

/* Saving */

function store() {
  save('sudoku', puzzle ? { level, puzzle, values, notes, hinted, history, hints, seconds, noting } : { level });
}

function restore() {
  const saved = load('sudoku');
  if (!saved) return false;
  if (LEVELS[saved.level]) level = saved.level;
  if (!isValidPuzzle(saved.puzzle) || saved.puzzle.level !== level) return false;
  const { given, solution } = saved.puzzle;
  const areWithin = (list, most) => Array.isArray(list) && list.length === 81
    && list.every((n, i) => Number.isInteger(n) && n >= 0 && n <= most && !(given[i] && n));
  const areValues = (list) => areWithin(list, 9);
  const areNotes = (list) => areWithin(list, 1023);
  if (!areValues(saved.values) || !areNotes(saved.notes)) return false;
  if (saved.values.every((value, i) => given[i] || value === solution[i])) return false;
  if (!Array.isArray(saved.hinted) || !saved.hinted.every((i) => !given[i] && saved.values[i] && saved.values[i] === solution[i])) return false;
  if (!Array.isArray(saved.history) || !saved.history.every((step) => step && areValues(step.values) && areNotes(step.notes))) return false;
  if (!Number.isInteger(saved.hints) || !Number.isInteger(saved.seconds)) return false;
  ({ puzzle, values, notes, hinted, history, hints, seconds } = saved);
  noting = saved.noting === true && hasNotes();
  return true;
}

/* Drawing */

const squares = nothing().map((_, i) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.dataset.square = i;
  element.style.left = `calc(var(--cell) * ${i % 9})`;
  element.style.top = `calc(var(--cell) * ${Math.floor(i / 9)})`;
  return element;
});
grid.append(...squares);
[3, 6].forEach((n) => ['left', 'top'].forEach((side) => {
  const line = document.createElement('i');
  line.className = side === 'top' ? 'line across' : 'line';
  line.style[side] = `calc(var(--cell) * ${n} - 1px)`;
  grid.appendChild(line);
}));

const keys = DIGITS.map((digit) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.dataset.digit = digit;
  element.textContent = digit;
  return element;
});
const clearKey = document.createElement('button');
clearKey.type = 'button';
clearKey.id = 'clear';
clearKey.textContent = '清除';
$('keys').append(...keys, clearKey);

function drawSquare(element, i, shown) {
  const value = puzzle ? valueAt(i) : 0;
  const given = Boolean(puzzle) && puzzle.given[i];
  const isNote = !value && notes[i] > 0;
  const looks = {
    blank: !given,
    filled: value > 0 && !given && !hinted.includes(i),
    fixed: hinted.includes(i),
    wrong: value > 0 && !isRight(i),
    near: aimed !== null && PEERS[aimed].includes(i),
    same: value > 0 && value === shown && i !== aimed,
    aimed: aimed === i,
    notes: isNote,
    hinted: element.classList.contains('hinted'),
  };
  element.className = `square ${Object.keys(looks).filter((look) => looks[look]).join(' ')}`;
  if (isNote) {
    element.innerHTML = DIGITS.map((digit) => `<span>${notes[i] & (1 << digit) ? digit : ''}</span>`).join('');
  } else element.textContent = value || '';
  const place = `第${Math.floor(i / 9) + 1}行第${(i % 9) + 1}格`;
  let inside = value ? String(value) : '空格';
  if (looks.wrong) inside += '，不對';
  if (isNote) inside = `筆記 ${DIGITS.filter((digit) => notes[i] & (1 << digit)).join(' ')}`;
  element.setAttribute('aria-label', `${place}，${inside}`);
}

function draw() {
  let shown = picked;
  if (aimed !== null) shown = valueAt(aimed);
  squares.forEach((element, i) => drawSquare(element, i, shown));
  keys.forEach((key, n) => {
    const digit = n + 1;
    // A digit is done when all nine are in place.
    key.disabled = Boolean(puzzle) && puzzle.solution.every((d, i) => d !== digit || isRight(i));
    key.classList.toggle('picked', picked === digit);
  });
  $('keys').classList.toggle('noting', noting);
  clearKey.disabled = aimed === null || !isOwn(aimed) || !(values[aimed] || notes[aimed]);
  $('level').textContent = LEVELS[level].name;
  $('note').hidden = !hasNotes();
  $('note').setAttribute('aria-pressed', String(noting));
  $('hints').textContent = hints;
  $('hint').disabled = hints === 0;
  $('undo').disabled = history.length === 0;
  $('restart').disabled = !values.some((value, i) => value && !hinted.includes(i)) && !notes.some(Boolean);
  $('clock').textContent = timeText(seconds);
}

// The number keys go below the grid when held upright and beside it when held sideways.
function layOut() {
  const { clientWidth: width, clientHeight: height } = play;
  const beside = window.innerWidth > window.innerHeight;
  const low = beside && height < 420;
  const room = (beside ? $('keys').clientWidth : width) - 16;
  // Square size with two rows of keys. On the smallest phones one row leaves more for the grid.
  const isSmall = !beside && Math.min(width - 14, height - 200) / 9 < 30;
  let perRow = 5;
  if (beside && !low) perRow = 3;
  else if (!beside && (width >= 600 || isSmall)) perRow = 10;
  const gap = low ? 5 : isSmall ? 3 : 7;
  let keyHeight = 52;
  if (beside) keyHeight = low ? 48 : Math.min(82, (height - 250) / 3);
  else if (width >= 600) keyHeight = 70;
  else if (height < 520) keyHeight = 44;
  const { style } = $('keys');
  style.gridGap = `${gap}px`;
  style.setProperty('--per-row', perRow);
  style.setProperty('--key', `${Math.floor(Math.min((room - gap * (perRow - 1)) / perRow, 100))}px`);
  style.setProperty('--key-height', `${Math.floor(keyHeight)}px`);
  $('keys').classList.toggle('beside', beside && !low);
  const area = $('area');
  const space = width >= 600 ? 24 : 14;
  const cell = Math.floor(Math.min((area.clientWidth - space) / 9, (area.clientHeight - space) / 9, 90));
  grid.style.setProperty('--cell', `${cell}px`);
  grid.style.width = grid.style.height = `${cell * 9 + 1}px`;
  grid.style.left = `${Math.round((area.clientWidth - cell * 9 - 7) / 2)}px`;
  grid.style.top = `${Math.round((area.clientHeight - cell * 9 - 7) / 2)}px`;
}

/* Playing */

function remember() {
  history.push({ values: values.slice(), notes: notes.slice() });
  if (history.length > MOST_UNDO) history.shift();
}

// `sound` is the sound of the move, and `square` the one it filled, if any.
function finishMove(sound, square = null) {
  draw();
  if (!isSolved()) {
    playMove(sound, square !== null && UNITS.some((unit) => unit.includes(square) && unit.every(isRight)));
    store();
    return;
  }
  playSound(sound);
  running = false;
  const done = level;
  save('sudoku', { level });
  finish({
    game: 'sudoku',
    record: `sudoku-${done}`,
    level: LEVELS[done].name,
    seconds,
    isExpert: done === 'expert',
    show: { honour: '數獨大師' },
    elements: squares,
    again: () => newPuzzle(done),
    choose: chooseLevel,
  });
}

function fill(square, digit) {
  values[square] = digit;
  if (!isRight(square)) return;
  notes[square] = 0;
  PEERS[square].forEach((peer) => { notes[peer] &= ~(1 << digit); });
}

// Writes a digit or a note. A right number lets go of its square, so that the next tap starts
// afresh; a wrong one stays chosen, ready to be changed.
function write(square, digit) {
  if (!noting && values[square] === digit) return;
  remember();
  if (noting) {
    values[square] = 0;
    notes[square] ^= 1 << digit;
    finishMove('note');
  } else {
    fill(square, digit);
    picked = null;
    aimed = isRight(square) ? null : square;
    finishMove(isRight(square) ? 'place' : 'wrong', square);
  }
}

function tapDigit(digit) {
  if (aimed !== null && isToDo(aimed)) {
    write(aimed, digit);
    return;
  }
  aimed = null;
  picked = picked === digit ? null : digit;
  draw();
}

function tapSquare(square) {
  if (picked !== null && isToDo(square)) {
    write(square, picked);
    return;
  }
  picked = null;
  aimed = aimed === square ? null : square;
  draw();
}

// Takes back the number in the chosen square, or its notes if it has no number.
function clear() {
  if (aimed === null || !isOwn(aimed) || !(values[aimed] || notes[aimed])) return;
  remember();
  if (values[aimed]) values[aimed] = 0;
  else notes[aimed] = 0;
  finishMove('back');
}

function undo() {
  if (!history.length) return;
  ({ values, notes } = history.pop());
  finishMove('back');
}

function restart() {
  remember();
  values = values.map((value, i) => (hinted.includes(i) ? value : 0));
  notes = nothing();
  aimed = picked = null;
  finishMove('back');
}

// Fills in one right number for good: the chosen square, or the easiest one to work out.
function hint() {
  if (hints === 0) return;
  const known = puzzle.solution.map((digit, i) => (isRight(i) ? digit : 0));
  const square = aimed !== null && isToDo(aimed) ? aimed : easiestSquare(known);
  fill(square, puzzle.solution[square]);
  hinted.push(square);
  hints--;
  history = []; // a hint cannot be undone
  aimed = picked = null;
  const element = squares[square];
  element.classList.add('hinted');
  element.addEventListener('animationend', () => element.classList.remove('hinted'), { once: true });
  finishMove('hint', square);
}

/* Tapping. A tap counts when the finger lifts where it came down, however much it slides. */

const touched = new Map(); // by finger, so that a resting hand does not get in the way
const buttonAt = (element) => (element ? element.closest('[data-square], .keys button') : null);

function tap(button) {
  if (!running || button.disabled) return;
  if (button === clearKey) clear();
  else if (button.dataset.digit) tapDigit(Number(button.dataset.digit));
  else tapSquare(Number(button.dataset.square));
}

play.addEventListener('pointerdown', (event) => {
  const button = buttonAt(event.target);
  if (button) touched.set(event.pointerId, button);
});

play.addEventListener('pointerup', (event) => {
  const button = touched.get(event.pointerId);
  touched.delete(event.pointerId);
  if (button && buttonAt(document.elementFromPoint(event.clientX, event.clientY)) === button) tap(button);
});

play.addEventListener('pointercancel', (event) => touched.delete(event.pointerId));
// Without this, the browser may ignore the first tap after a quick swipe.
play.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
// Keyboards and screen readers send a click without a touch.
play.addEventListener('click', (event) => {
  const button = buttonAt(event.target);
  if (event.detail === 0 && button) tap(button);
});

const ARROWS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 };
document.addEventListener('keydown', (event) => {
  if (!running || isOpen()) return;
  if (/^[1-9]$/.test(event.key)) tap(keys[Number(event.key) - 1]);
  else if (event.key === 'Backspace' || event.key === 'Delete') clear();
  else if (ARROWS[event.key]) {
    event.preventDefault();
    aimed = aimed === null ? 40 : (aimed + ARROWS[event.key] + 81) % 81;
    picked = null;
    draw();
  }
});

/* Starting, pausing and the clock */

function resume() {
  running = true;
}

function newPuzzle(chosen) {
  level = chosen;
  puzzle = makePuzzle(level);
  values = nothing();
  notes = nothing();
  hinted = [];
  history = [];
  hints = HINTS;
  seconds = 0;
  noting = false;
  aimed = picked = null;
  draw();
  layOut();
  store();
  resume();
}

function chooseLevel() {
  const isUnfinished = puzzle !== null && !isSolved();
  const hasBegun = isUnfinished && (values.some(Boolean) || notes.some(Boolean));
  running = false;
  const names = Object.keys(LEVELS);
  const fastest = (name) => (best(`sudoku-${name}`) === null ? '' : `最快 ${timeText(best(`sudoku-${name}`))}`);
  const buttons = names.map((name) => [LEVELS[name].name, () => (hasBegun ? askToGiveUp(resume, () => newPuzzle(name)) : newPuzzle(name)), fastest(name)]);
  say({
    title: '選擇難度',
    text: isUnfinished ? '選擇後會開始新的一局。' : HOW_TO,
    buttons,
    ways: [...(isUnfinished ? [['繼續這一局', resume]] : []), ['返回主頁', goHome]],
    main: names.indexOf(level),
  });
}

function pause() {
  if (!running) return;
  running = false;
  store();
  say({ title: '暫停', text: timeText(seconds), buttons: [['繼續', resume], ['開始新局', chooseLevel], ['返回主頁', goHome]] });
}

setInterval(() => {
  if (!running || isOpen()) return;
  seconds++;
  $('clock').textContent = timeText(seconds);
  if (seconds % 5 === 0) store();
}, 1000);

$('undo').addEventListener('click', () => running && undo());
$('restart').addEventListener('click', () => running && restart());
$('hint').addEventListener('click', () => running && hint());
$('note').addEventListener('click', () => {
  if (!running) return;
  noting = !noting;
  draw();
  store();
});
$('level').addEventListener('click', () => running && chooseLevel());
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (running) store(); });
window.addEventListener('resize', layOut);

if (restore()) {
  say({ title: '繼續上一局？', text: `${LEVELS[level].name}，${timeText(seconds)}`, buttons: [['繼續', resume], ['開始新局', chooseLevel], ['返回主頁', goHome]] });
} else {
  puzzle = null;
  chooseLevel();
}
draw();
layOut();
