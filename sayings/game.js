// Playing 廣東俗語: choosing how a saying ends, or what is missing from it.

import { askToGiveUp, goHome, say } from '../shared/dialog.js';
import { conclude, keepResult } from '../shared/finish.js';
import { TRIUMPH } from '../shared/levels.js';
import { best } from '../shared/records.js';
import { playSound } from '../shared/sounds.js';
import { canRead, onVoices, read, stopReading } from '../shared/speech.js';
import { load, save } from '../shared/storage.js';
import { LEVELS, ROUND, SAYINGS, isValidRound, makeRound } from './logic.js';

const SHOW_FROM = 8; // right answers in an expert round that set off the big show

const $ = (id) => document.getElementById(id);

let level = 'easy';
let round = null; // the questions; see makeRound()
let at = 0; // the question on the screen
let missed = []; // the wrong choices tried for it
let answered = false;
let score = 0; // questions answered right at the first try

/* Saving */

function store() {
  save('sayings', round ? { level, round, at, missed, answered, score } : { level });
}

function restore() {
  const saved = load('sayings');
  if (!saved) return false;
  if (LEVELS[saved.level]) level = saved.level;
  if (!isValidRound(saved.round)) return false;
  const isCount = (value, most) => Number.isInteger(value) && value >= 0 && value <= most;
  if (!isCount(saved.at, ROUND - 1) || !isCount(saved.score, ROUND)) return false;
  if (!Array.isArray(saved.missed) || typeof saved.answered !== 'boolean') return false;
  ({ round, at, missed, answered, score } = saved);
  return true;
}

/* Drawing */

// One element for each character, so that a gap can have its own squares.
function write(parent, text, className) {
  [...text].forEach((character) => {
    const letter = document.createElement('span');
    if (className) letter.className = className;
    letter.textContent = className === 'gap' ? '' : character;
    parent.appendChild(letter);
  });
}

// Before the answer there is only a first half to read; a saying with a gap has to wait.
function drawReader() {
  $('read').hidden = !round || !canRead() || (!answered && SAYINGS[round[at].saying].kind === 'gap');
}

function draw() {
  const { saying, choices } = round[at];
  const { kind, before, answer, after, meaning, picture } = SAYINGS[saying];
  const isGap = kind === 'gap';
  $('level').textContent = LEVELS[level].name;
  $('progress').textContent = `${at + 1} / ${ROUND}`;
  $('scene').textContent = picture;

  const line = $('saying');
  line.textContent = '';
  line.style.setProperty('--letters', isGap ? saying.length + answer.length * 0.14 : Math.max(4, before.length));
  write(line, before);
  if (isGap) write(line, answer, answered ? 'gap filled' : 'gap');
  write(line, after);
  line.setAttribute('aria-label', isGap && !answered ? `${before}……${after}` : before + (isGap ? answer : '') + after);
  $('ask').textContent = isGap ? `意思：${meaning}` : '下半句係乜嘢？';

  const longest = Math.max(...choices.map((choice) => choice.length));
  $('choices').textContent = '';
  $('play').classList.toggle('long', longest > 5);
  $('choices').style.setProperty('--letters', Math.max(4, longest));
  choices.forEach((choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', choice);
    write(button, choice);
    button.classList.toggle('right', answered && choice === answer);
    button.classList.toggle('wrong', missed.includes(choice));
    button.disabled = answered || missed.includes(choice);
    button.addEventListener('click', () => choose(choice));
    $('choices').appendChild(button);
  });

  const isRight = answered && (missed.length === 0 || !LEVELS[level].once);
  $('verdict').textContent = !answered ? '' : missed.length === 0 ? '啱晒！' : isRight ? '係呢個！' : '答案係綠色嗰個';
  $('meaning').textContent = !answered ? '' : isGap ? saying : meaning;
  drawReader();
  $('next').hidden = !answered;
  $('next').textContent = at === ROUND - 1 ? '睇成績' : '下一題';
}

/* Playing */

function readAloud() {
  if (!round) return;
  const { kind, before, answer, after } = SAYINGS[round[at].saying];
  const whole = kind === 'gap' ? before + answer + after : `${before}，${answer}`;
  read(answered ? whole : before, () => $('read').classList.remove('reading'));
  $('read').classList.add('reading');
}

function choose(choice) {
  if (answered) return;
  stopReading();
  const isRight = choice === SAYINGS[round[at].saying].answer;
  if (isRight) {
    answered = true;
    if (missed.length === 0) score++;
  } else {
    missed.push(choice);
    answered = Boolean(LEVELS[level].once);
  }
  playSound(isRight ? 'right' : 'wrong');
  draw();
  store();
  if (answered) $('next').focus({ preventScroll: true });
}

function next() {
  if (!round || !answered) return;
  stopReading();
  if (at === ROUND - 1) {
    end();
    return;
  }
  at++;
  missed = [];
  answered = false;
  playSound('note');
  draw();
  store();
}

function end() {
  const done = level;
  const elements = [...$('saying').children, ...$('choices').querySelectorAll('.right span')];
  const { before, beaten, rank } = keepResult(`sayings-${done}`, score);
  const count = `一次就答中 ${score} 題`;
  round = null;
  store();
  conclude({
    game: 'sayings',
    plain: { title: score === ROUND ? '全部啱晒！' : '十題完成！', text: `${LEVELS[done].name}，${count}` },
    festive: done === 'expert' && score >= SHOW_FROM ? { title: TRIUMPH, text: count } : null,
    results: {
      best: before === null ? '' : `${beaten ? '舊紀錄' : '最佳'} ${before} 題`,
      record: beaten,
    },
    rank,
    show: { honour: '俗語大王', points: (score * 100) / ROUND },
    elements,
    again: () => newRound(done),
    choose: chooseLevel,
    wait: 0,
  });
}

/* Starting and pausing */

// Makes a round of sayings that have not been used lately, and remembers which ones it uses.
function newRound(chosen) {
  const saved = load('sayings-recent');
  const recent = Array.isArray(saved) ? saved.filter((saying) => SAYINGS[saying]) : [];
  level = chosen;
  round = makeRound(level, recent);
  const used = round.map(({ saying }) => saying);
  save('sayings-recent', [...recent.filter((saying) => !used.includes(saying)), ...used]);
  at = 0;
  missed = [];
  answered = false;
  score = 0;
  draw();
  store();
}

function chooseLevel() {
  stopReading();
  const names = Object.keys(LEVELS);
  const highest = (name) => {
    const count = best(`sayings-${name}`);
    return count === null ? '' : `最佳 ${count} 題`;
  };
  const hasBegun = round && (at > 0 || answered || missed.length > 0);
  const buttons = names.map((name) => [LEVELS[name].name, () => (hasBegun ? askToGiveUp(draw, () => newRound(name)) : newRound(name)), highest(name)]);
  say({
    title: '選擇難度',
    text: round ? '選擇後會開始新的一局。' : `揀出啱嘅答案，每局十題。\n${LEVELS.expert.name}級每題只可以揀一次。`,
    buttons,
    ways: [...(round ? [['繼續這一局', draw]] : []), ['返回主頁', goHome]],
    main: names.indexOf(level),
  });
}

function pause() {
  if (!round) return;
  stopReading();
  say({ title: '暫停', text: `第 ${at + 1} 題，答中 ${score} 題`, buttons: [['繼續', draw], ['開始新局', chooseLevel], ['返回主頁', goHome]] });
}

$('next').addEventListener('click', next);
$('read').addEventListener('click', readAloud);
$('level').addEventListener('click', () => round && chooseLevel());
$('pause').addEventListener('click', pause);
onVoices(drawReader);

if (restore()) {
  draw();
  say({ title: '繼續上一局？', text: `${LEVELS[level].name}，第 ${at + 1} 題`, buttons: [['繼續', draw], ['開始新局', chooseLevel], ['返回主頁', goHome]] });
} else {
  $('level').textContent = LEVELS[level].name;
  chooseLevel();
}
