// Playing 猜燈謎: a riddle hangs on a lantern, and its answer is chosen or spelled below. The
// lantern lights up when it is guessed.

import { askToGiveUp, goHome, say } from '../shared/dialog.js';
import { conclude, keepResult } from '../shared/finish.js';
import { TRIUMPH } from '../shared/levels.js';
import { best } from '../shared/records.js';
import { playSound } from '../shared/sounds.js';
import { canRead, onVoices, read, stopReading } from '../shared/speech.js';
import { load, save } from '../shared/storage.js';
import { LEVELS, RIDDLES, ROUND, hintFor, isMark, isRight, isValidRound, makeRound, writeOn } from './logic.js';

const SHOW_FROM = 8; // riddles guessed in an expert round that set off the big show
const SHAPE = 0.88; // the lantern's height as a share of its width
const WIDEST = 600;

const $ = (id) => document.getElementById(id);

let level = 'easy';
let round = null; // the riddles; see makeRound()
let at = 0; // the riddle on the screen
let missed = []; // the wrong answers tried for it
let placed = []; // when spelling, which of the loose characters is in each box, or null
let answered = false;
let gaveUp = false; // the player asked for the answer
let score = 0; // riddles guessed at the first try

const spells = () => Boolean(LEVELS[level].spells);
const emptyBoxes = () => (spells() ? [...RIDDLES[round[at].riddle].answer].map(() => null) : []);

/* Saving */

function store() {
  save('riddles', round ? { level, round, at, missed, placed, answered, gaveUp, score } : { level });
}

function restore() {
  const saved = load('riddles');
  if (!saved) return false;
  if (LEVELS[saved.level]) level = saved.level;
  if (!isValidRound(saved.round, level)) return false;
  const isCount = (value, most) => Number.isInteger(value) && value >= 0 && value <= most;
  if (!isCount(saved.at, ROUND - 1) || !isCount(saved.score, ROUND)) return false;
  if (!Array.isArray(saved.missed) || !Array.isArray(saved.placed)) return false;
  if (typeof saved.answered !== 'boolean' || typeof saved.gaveUp !== 'boolean') return false;
  ({ round, at, missed, placed, answered, gaveUp, score } = saved);
  const boxes = emptyBoxes();
  const { choices } = round[at];
  const fits = placed.length === boxes.length && placed.every((tile) => tile === null || isCount(tile, choices.length - 1));
  if (!fits) placed = boxes;
  return true;
}

/* Drawing */

// One element for each character, for the big show to throw into the air.
function write(parent, text) {
  [...text].forEach((character) => {
    const letter = document.createElement('span');
    letter.textContent = character;
    parent.appendChild(letter);
  });
}

function addButton(parent, text, isOff, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.disabled = isOff;
  button.addEventListener('click', action);
  parent.appendChild(button);
  return button;
}

// The lantern takes all the room that the rest leaves.
function fit() {
  const { clientWidth, clientHeight } = $('area');
  $('lantern').style.setProperty('--w', `${Math.floor(Math.min(clientWidth, clientHeight / SHAPE, WIDEST))}px`);
}

function drawRiddle(riddle) {
  const { size, lines } = writeOn(riddle);
  const paper = document.createElement('p');
  lines.forEach((line, i) => {
    if (i > 0) paper.appendChild(document.createElement('br'));
    write(paper, line);
    if (isMark(line.slice(-1))) paper.lastChild.className = 'mark';
  });
  $('riddle').textContent = '';
  $('riddle').appendChild(paper);
  $('riddle').style.setProperty('--size', size / 1000);
  $('riddle').setAttribute('aria-label', riddle);
}

function drawChoices({ choices, riddle }) {
  $('choices').textContent = '';
  $('choices').style.setProperty('--letters', Math.max(3, ...choices.map((choice) => choice.length)));
  choices.forEach((choice) => {
    const button = addButton($('choices'), choice, answered || missed.includes(choice), () => answer(choice));
    button.classList.toggle('right', answered && isRight(riddle, choice));
    button.classList.toggle('wrong', missed.includes(choice));
  });
}

function drawSpelling({ choices, riddle }) {
  const { answer: whole } = RIDDLES[riddle];
  const spelled = placed.map((tile) => (tile === null ? '' : choices[tile]));
  const shown = answered && !isRight(riddle, spelled.join('')) ? [...whole] : spelled;
  $('boxes').textContent = '';
  shown.forEach((character, i) => {
    const button = addButton($('boxes'), character, answered || !character, () => takeBack(i));
    if (!character) button.setAttribute('aria-label', '空格');
    button.classList.toggle('right', answered);
  });
  $('loose').textContent = '';
  $('loose').style.setProperty('--per-row', Math.ceil(choices.length / 2));
  choices.forEach((character, i) => {
    const isWrong = missed.includes(character);
    const button = addButton($('loose'), character, isWrong, () => place(i));
    button.classList.toggle('wrong', isWrong);
    button.classList.toggle('placed', placed.includes(i));
  });
}

function drawReader() {
  $('read').hidden = !round || !canRead() || /\d/.test(round[at].riddle); // sums sound odd
}

function draw() {
  const question = round[at];
  const { kind, answer: whole, why } = RIDDLES[question.riddle];
  $('level').textContent = LEVELS[level].name;
  $('progress').textContent = `${at + 1} / ${ROUND}`;
  drawRiddle(question.riddle);
  $('hint').textContent = hintFor(kind);
  $('play').classList.toggle('spelling', spells());
  $('play').classList.toggle('answered', answered);
  $('choices').hidden = spells();
  $('boxes').hidden = !spells();
  $('loose').hidden = !spells() || answered;
  if (spells()) drawSpelling(question);
  else drawChoices(question);

  const isGuessed = answered && !gaveUp && (missed.length === 0 || !LEVELS[level].once);
  $('lantern').classList.toggle('lit', isGuessed);
  $('tell').hidden = spells() && !answered;
  $('verdict').textContent = !answered ? '' : isGuessed ? '猜中喇！' : '答案係：';
  if (answered) $('verdict').textContent += isGuessed && spells() ? placed.map((tile) => question.choices[tile]).join('') : whole;
  $('verdict').classList.toggle('told', !isGuessed);
  $('why').textContent = answered ? why : '';
  drawReader();
  $('show').hidden = !spells() || answered;
  $('next').hidden = !answered;
  $('next').textContent = at === ROUND - 1 ? '睇成績' : '下一題';
  fit();
}

/* Playing */

function readAloud() {
  if (!round) return;
  const { riddle } = round[at];
  read(answered ? `${riddle}。${RIDDLES[riddle].answer}` : riddle, () => $('read').classList.remove('reading'));
  $('read').classList.add('reading');
}

function answer(given) {
  if (answered) return;
  stopReading();
  const isGuessed = isRight(round[at].riddle, given);
  if (isGuessed) {
    answered = true;
    if (missed.length === 0) score++;
  } else {
    missed.push(given);
    answered = Boolean(LEVELS[level].once);
    if (!answered) placed = emptyBoxes();
  }
  playSound(isGuessed ? 'right' : 'wrong');
  draw();
  store();
  if (answered) $('next').focus({ preventScroll: true });
}

// Puts a loose character in the first empty box; the last one gives the answer.
function place(tile) {
  const box = placed.indexOf(null);
  if (answered || box < 0 || placed.includes(tile)) return;
  placed[box] = tile;
  if (!placed.includes(null)) {
    answer(placed.map((each) => round[at].choices[each]).join(''));
    return;
  }
  playSound('place');
  draw();
  store();
}

function takeBack(box) {
  if (answered || placed[box] === null) return;
  placed[box] = null;
  playSound('back');
  draw();
  store();
}

function show() {
  if (!round || answered) return;
  stopReading();
  answered = true;
  gaveUp = true;
  playSound('note');
  draw();
  store();
  $('next').focus({ preventScroll: true });
}

function begin() {
  missed = [];
  placed = emptyBoxes();
  answered = false;
  gaveUp = false;
  draw();
  store();
}

function next() {
  if (!round || !answered) return;
  stopReading();
  if (at === ROUND - 1) {
    end();
    return;
  }
  at++;
  playSound('note');
  begin();
}

function end() {
  const done = level;
  const elements = [...$('riddle').querySelectorAll('span'), ...$('boxes').children];
  const { before, beaten, rank } = keepResult(`riddles-${done}`, score);
  const count = `一次就猜中 ${score} 個`;
  round = null;
  store();
  conclude({
    game: 'riddles',
    plain: { title: score === ROUND ? '全部猜中！' : '十個燈謎猜完！', text: `${LEVELS[done].name}，${count}` },
    festive: done === 'expert' && score >= SHOW_FROM ? { title: TRIUMPH, text: count } : null,
    results: {
      best: before === null ? '' : `${beaten ? '舊紀錄' : '最佳'} ${before} 個`,
      record: beaten,
    },
    rank,
    show: { honour: '燈謎大王', points: (score * 100) / ROUND },
    elements,
    again: () => newRound(done),
    choose: chooseLevel,
    wait: 0,
  });
}

/* Starting and pausing */

// Makes a round of riddles that have not been used lately, and remembers which ones it uses.
function newRound(chosen) {
  const saved = load('riddles-recent');
  const recent = Array.isArray(saved) ? saved.filter((riddle) => RIDDLES[riddle]) : [];
  level = chosen;
  round = makeRound(level, recent);
  const used = round.map(({ riddle }) => riddle);
  save('riddles-recent', [...recent.filter((riddle) => !used.includes(riddle)), ...used]);
  at = 0;
  score = 0;
  begin();
}

function chooseLevel() {
  stopReading();
  const names = Object.keys(LEVELS);
  const highest = (name) => {
    const count = best(`riddles-${name}`);
    return count === null ? '' : `最佳 ${count} 個`;
  };
  const hasBegun = round && (at > 0 || answered || missed.length > 0 || placed.some((tile) => tile !== null));
  const buttons = names.map((name) => [LEVELS[name].name, () => (hasBegun ? askToGiveUp(draw, () => newRound(name)) : newRound(name)), highest(name)]);
  say({
    title: '選擇難度',
    text: round ? '選擇後會開始新的一局。' : `每局十個燈謎。\n${LEVELS.easy.name}、${LEVELS.medium.name}四揀一，\n${LEVELS.hard.name}、${LEVELS.expert.name}自己砌字。`,
    buttons,
    ways: [...(round ? [['繼續這一局', draw]] : []), ['返回主頁', goHome]],
    main: names.indexOf(level),
  });
}

function pause() {
  if (!round) return;
  stopReading();
  say({ title: '暫停', text: `第 ${at + 1} 個，猜中 ${score} 個`, buttons: [['繼續', draw], ['開始新局', chooseLevel], ['返回主頁', goHome]] });
}

$('next').addEventListener('click', next);
$('show').addEventListener('click', show);
$('read').addEventListener('click', readAloud);
$('level').addEventListener('click', () => round && chooseLevel());
$('pause').addEventListener('click', pause);
window.addEventListener('resize', fit);
onVoices(drawReader);

if (restore()) {
  draw();
  say({ title: '繼續上一局？', text: `${LEVELS[level].name}，第 ${at + 1} 個`, buttons: [['繼續', draw], ['開始新局', chooseLevel], ['返回主頁', goHome]] });
} else {
  $('level').textContent = LEVELS[level].name;
  fit();
  chooseLevel();
}
