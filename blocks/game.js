import { askToGiveUp, goHome, isOpen, say } from '../shared/dialog.js';
import { best, keepBest } from '../shared/records.js';
import { load, save } from '../shared/storage.js';
import { COLUMNS, ROWS, SHAPES, drop, eachBlock, isResting, isValidGame, land, landingPiece, lower, move, newGame, turn } from './logic.js';
import { makeEffects } from './effects.js';
import { makeStick } from './stick.js';
import { nextSoundMode, playSound, setSoundMode, soundMode, startMusic, stopMusic } from './sounds.js';

const COLOURS = ['#5aa777', '#f0b955', '#8f7bb8', '#d9826b', '#63b0b8', '#6d8fc7', '#c9a26a'];
// In milliseconds. fall: time per row; settle: how long a resting piece can still be moved.
const SPEEDS = {
  slowest: { fall: 2000, settle: 1500 },
  slow: { fall: 1000, settle: 650 },
  medium: { fall: 600, settle: 650 },
  fast: { fall: 320, settle: 650 },
};
const OVER_MS = 700; // before the message at the end of a game
const THUMB = 118; // from the edge of the screen to where a thumb rests, about 22 mm
const HOW_TO = '推搖桿，或左右拖：移動\n搖桿推向下：跌快啲\n撳一下，或撳「轉」：轉方向\n向下掃，或撳「落地」：落到底';

const $ = (id) => document.getElementById(id);
const play = $('play');
const pads = document.querySelectorAll('.pad');
const sound = $('sound');
const effects = makeEffects($('effects'));
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

let game;
let speed = 'slow';
let running = false;
let toBeat = null; // the best score of earlier games
let cleared = 0; // rows cleared so far, to notice new ones
let fallen = 0; // time since the piece last moved down
let rested = 0; // time since the piece touched down
let finger = null; // the touch being followed
let cell = 24;
let nextCell = 18;
let boardPen;
let nextPen;

const within = (value, low, high) => Math.max(low, Math.min(value, high));
const withCommas = (score) => score.toLocaleString('en');
const topScore = () => Math.max(toBeat, game.score);

/* Drawing */

function drawBlock(pen, x, y, size, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  if (pen.roundRect) pen.roundRect(x + 1, y + 1, size - 2, size - 2, size * 0.2);
  else pen.rect(x + 1, y + 1, size - 2, size - 2);
  pen.fill();
  pen.fillStyle = 'rgba(255, 255, 255, 0.4)';
  pen.fillRect(x + size * 0.2, y + size * 0.14, size * 0.6, size * 0.16);
}

function draw() {
  const pen = boardPen;
  pen.fillStyle = '#fbf4ea';
  pen.fillRect(0, 0, COLUMNS * cell, ROWS * cell);
  pen.strokeStyle = '#e9dcc8';
  pen.lineWidth = 1;
  pen.beginPath();
  for (let i = 1; i < COLUMNS; i++) { pen.moveTo(i * cell, 0); pen.lineTo(i * cell, ROWS * cell); }
  for (let j = 1; j < ROWS; j++) { pen.moveTo(0, j * cell); pen.lineTo(COLUMNS * cell, j * cell); }
  pen.stroke();
  game.grid.forEach((row, y) => row.forEach((block, x) => {
    if (block) drawBlock(pen, x * cell, (y - effects.lift(y)) * cell, cell, COLOURS[block - 1]);
  }));

  const colour = COLOURS[game.piece.kind];
  if (!game.over) {
    pen.strokeStyle = colour;
    pen.lineWidth = 2.5;
    pen.setLineDash([5, 4]);
    eachBlock(landingPiece(game), (x, y) => pen.strokeRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6));
    pen.setLineDash([]);
  }
  eachBlock(game.piece, (x, y) => drawBlock(pen, x * cell, y * cell, cell, colour));

  const shape = SHAPES[game.next].filter((row) => row.some(Boolean));
  nextPen.clearRect(0, 0, nextCell * 4, nextCell * 2);
  eachBlock({ cells: shape, x: (4 - shape[0].length) / 2, y: (2 - shape.length) / 2 },
    (x, y) => drawBlock(nextPen, x * nextCell, y * nextCell, nextCell, COLOURS[game.next]));
  $('score').textContent = withCommas(game.score);
  $('best-score').textContent = withCommas(topScore());
  $('lines').textContent = game.lines;
}

function sizeCanvas(canvas, width, height) {
  const density = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = width * density;
  canvas.height = height * density;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const pen = canvas.getContext('2d');
  pen.scale(density, density);
  return pen;
}

function put(element, place) {
  for (const side of ['left', 'right', 'top', 'bottom', 'width', 'height']) {
    element.style[side] = side in place ? `${place[side]}px` : 'auto';
  }
}

// The left thumb has the joystick and the right thumb the buttons, where the thumbs of two hands
// that hold the device come to rest: a little in from the edge and up from the corner, beside the
// board on a tablet or a phone held sideways, and below it on an upright phone. The button to turn
// is the larger one and the first to reach; the one to drop is further down.
function layOut() {
  const width = play.clientWidth;
  const height = play.clientHeight;
  const border = 10;
  const wide = width >= 560;
  const bottomOf = (element) => element.offsetTop + element.offsetHeight;
  // Puts something round or oval with its middle at this distance from an edge and from below.
  const centre = (element, edge, across, up, w, h = w) => {
    put(element, { [edge]: across - w / 2, bottom: up - h / 2, width: w, height: h });
    element.style.setProperty('--size', `${h}px`);
  };
  let left;
  let top;
  $('best').hidden = toBeat === null;
  $('score-box').classList.toggle('long', !wide && topScore() >= 10000);
  if (wide) {
    // On a phone held sideways the header lies over the two sides, so the board has all the height.
    const header = document.querySelector('header');
    const isOver = getComputedStyle(header).position === 'absolute';
    const roomForSides = width >= 700 ? 374 : 300;
    cell = Math.floor(Math.min((height - (isOver ? 14 : 22)) / ROWS, (width - roomForSides) / COLUMNS));
    left = (width - cell * COLUMNS - border) / 2;
    top = (height - cell * ROWS - border) / 2;
    $('pause').before(sound);
    sound.style.cssText = '';
    const beside = isOver ? sound.offsetLeft + sound.offsetWidth : 0; // two buttons, left of the score
    const box = Math.min(150, left - 24 - beside);
    const boxGap = (left - beside - box) / 2;
    nextCell = Math.min(isOver ? 20 : 26, Math.floor((box - 16) / 4));
    put($('score-box'), { left: beside + boxGap, top, width: box });
    put($('next-box'), { right: (left - box) / 2, top: isOver ? header.offsetHeight + 2 : top, width: box });

    const base = Math.min(168, left - 20, height * 0.38);
    const turnSize = base * 0.8;
    const dropSize = base * 0.6;
    const between = (turnSize + dropSize) / 2 + 16;
    const across = within(THUMB - play.getBoundingClientRect().left, base / 2 + 8, left - base / 2 - 8);
    // The buttons stand aslant, or one above the other if there is no room for that.
    const nearest = left - dropSize / 2 - between * 0.82 - 6; // to the board
    const isAslant = nearest > turnSize / 2 + 8;
    const acrossRight = isAslant ? Math.min(across, nearest) : across;
    const apart = between * (isAslant ? 0.57 : 1); // how much lower the one to drop is
    const under = bottomOf($('score-box'));
    const up = Math.min(height * 0.36, height - under - base / 2 - 8);
    const upRight = within(height * 0.36, apart + dropSize / 2 + 8, height - bottomOf($('next-box')) - turnSize / 2 - 8);
    put($('reach'), { left: 0, top: under + 4, bottom: 0, width: left - 4 });
    centre($('stick'), 'left', across, up, base);
    centre($('turn'), 'right', acrossRight, upRight, turnSize);
    centre($('drop'), 'right', acrossRight + (isAslant ? between * 0.82 : 0), upRight - apart, dropSize);

    $('tips').hidden = false;
    put($('tips'), { left: 6, top: 0, width: left - 12 });
    const spare = height - up - base / 2 - under - $('tips').offsetHeight;
    $('tips').style.top = `${under + spare / 2}px`;
    $('tips').hidden = spare < 24;
  } else {
    const below = within(height * 0.16, 78, 110);
    const side = 86;
    cell = Math.floor(Math.min((height - below - 24) / ROWS, (width - side - 34) / COLUMNS));
    left = (width - (cell * COLUMNS + border + 10 + side)) / 2;
    top = 7;
    nextCell = 18;
    put($('next-box'), { left: left + cell * COLUMNS + 20, top, width: side });
    put($('score-box'), { left: left + cell * COLUMNS + 20, top: top + 92, width: side });
    $('tips').hidden = true;

    const bottom = top + cell * ROWS + border;
    const free = height - bottom;
    const up = Math.min(free / 2, 110);
    const turnSize = Math.min(98, free - 10, width * 0.26);
    const dropSize = turnSize * 0.76;
    const aslant = Math.min(12, up - dropSize / 2 - 5, free - up - turnSize / 2 - 5);
    const base = Math.min(176, width - turnSize - dropSize - 46);
    put($('reach'), { left: 0, top: bottom, bottom: 0, width: base + 17 });
    centre($('stick'), 'left', 10 + base / 2, up, base, Math.min(free - 10, 104));
    centre($('turn'), 'right', 10 + turnSize / 2, up + aslant, turnSize);
    centre($('drop'), 'right', 22 + turnSize + dropSize / 2, up - aslant, dropSize);

    // The header is full on a phone, so the sound button goes under the score.
    play.appendChild(sound);
    const under = bottomOf($('score-box')) + 10;
    const size = within(bottom - under, 34, 60);
    put(sound, { left: left + cell * COLUMNS + 20 + (side - size) / 2, top: under, width: size });
    sound.style.height = `${size}px`;
  }
  sound.classList.toggle('boxed', !wide);
  put($('board'), { left, top });
  boardPen = sizeCanvas($('board'), cell * COLUMNS, cell * ROWS);
  nextPen = sizeCanvas($('next'), nextCell * 4, nextCell * 2);
  effects.layOut(width, height, { left: left + border / 2, top: top + border / 2, cell, columns: COLUMNS, rows: ROWS });
  draw();
}

/* Playing */

const store = () => save('blocks', { speed, sound: soundMode(), game: game.over ? null : game });

function begin(fresh) {
  if (fresh) {
    if (game.score) keepBest('blocks', game.score); // a game given up halfway counts too
    game = newGame();
  }
  toBeat = best('blocks');
  fallen = rested = 0;
  finger = null;
  stick.letGo();
  cleared = game.lines;
  if (fresh) effects.stop();
  running = true;
  startMusic();
  store();
  layOut(); // the best score may be new
}

function afterLanding() {
  fallen = rested = 0;
  finger = null; // a new piece needs a new touch
  stick.newPiece();
  store();
  draw();
  if (game.lines > cleared) playSound('lines', game.lines - cleared);
  cleared = game.lines;
  if (game.over) {
    running = false;
    stopMusic();
    playSound('over');
    const { before: old, beaten } = keepBest('blocks', game.score);
    // Wait a moment, as the player may still be tapping.
    setTimeout(say, OVER_MS, {
      title: '呢局玩完喇',
      text: `分數 ${withCommas(game.score)}，消咗 ${game.lines} 行`,
      best: old === null ? '' : `${beaten ? '舊紀錄' : '最高分'} ${withCommas(old)}`,
      record: beaten,
      buttons: [['再玩一局', () => begin(true)], ['返回主頁', goHome]],
    });
  }
}

// Lands the piece with `land` or `drop`, and makes the rows it fills shine.
function landWith(landing) {
  const grid = game.grid.map((row) => row.slice());
  eachBlock(landingPiece(game), (x, y) => { if (grid[y]) grid[y][x] = 1; });
  const full = grid.map((_, y) => y).filter((y) => grid[y].every(Boolean));
  const { score } = game;
  landing(game);
  if (withCommas(score).length !== withCommas(game.score).length) layOut(); // the score got wider
  if (full.length && !calm.matches) effects.start(full, game.score - score);
}

const ACTIONS = {
  left: () => { if (move(game, -1)) { rested = 0; playSound('move'); } },
  right: () => { if (move(game, 1)) { rested = 0; playSound('move'); } },
  turn: () => { if (turn(game)) { rested = 0; playSound('turn'); } },
  lower: () => { if (lower(game)) fallen = 0; },
  drop: () => { landWith(drop); playSound('drop'); afterLanding(); },
};

function act(name) {
  if (!running) return;
  ACTIONS[name]();
  draw();
}

// Every piece that has landed gave some points.
function beginAnew() {
  if (game.score) askToGiveUp(() => begin(false), () => begin(true));
  else begin(true);
}

function pause() {
  if (!running) return;
  running = false;
  stopMusic();
  store();
  say({
    title: '暫停',
    buttons: [['繼續', () => begin(false)], ['開新一局', beginAnew], ['返回主頁', goHome]],
  });
}

let before = 0;
function tick(now) {
  const passed = Math.min(60, now - before);
  before = now;
  if (effects.active()) {
    effects.frame(passed / 1000);
    draw();
  }
  if (running && !effects.holds()) {
    if (isResting(game)) {
      rested += passed;
      if (rested > SPEEDS[speed].settle) {
        landWith(land);
        playSound('land');
        afterLanding();
      }
    } else {
      rested = 0;
      fallen += passed;
      if (fallen >= SPEEDS[speed].fall) act('lower');
    }
  }
  requestAnimationFrame(tick);
}

/* Fingers: drag sideways to move, tap to turn, drag down to lower, swipe down to drop. */

play.addEventListener('pointerdown', (event) => {
  if (finger || !running || event.target.closest('button, #reach')) return;
  finger = { id: event.pointerId, x: event.clientX, y: event.clientY, start: event.timeStamp, way: '', steps: 0, trail: [event] };
  play.setPointerCapture(event.pointerId);
});

play.addEventListener('pointermove', (event) => {
  if (!finger || finger.id !== event.pointerId) return;
  const across = event.clientX - finger.x;
  const down = event.clientY - finger.y;
  const step = Math.max(22, Math.min(cell, 38));
  finger.trail.push(event);
  while (finger.trail.length > 2 && event.timeStamp - finger.trail[0].timeStamp > 90) finger.trail.shift();
  if (!finger.way && Math.max(Math.abs(across), Math.abs(down)) > 11) {
    finger.way = Math.abs(across) >= Math.abs(down) ? 'across' : 'down';
  }
  if (finger.way === 'across') {
    const wanted = Math.trunc((across / step) * 1.05);
    for (; finger.steps < wanted; finger.steps++) act('right');
    for (; finger.steps > wanted; finger.steps--) act('left');
  } else if (finger.way === 'down') {
    for (const wanted = Math.trunc(down / step); finger.steps < wanted; finger.steps++) act('lower');
  }
});

play.addEventListener('pointerup', (event) => {
  if (!finger || finger.id !== event.pointerId) return;
  const { way, start, trail, y } = finger;
  finger = null;
  if (!way && event.timeStamp - start < 350) act('turn');
  if (way === 'down') {
    const speedDown = (event.clientY - trail[0].clientY) / Math.max(1, event.timeStamp - trail[0].timeStamp);
    if (speedDown > 0.45 && event.clientY - y > 45) act('drop');
  }
});

play.addEventListener('pointercancel', () => { finger = null; });
// Without this, the browser may ignore the first tap after a quick swipe.
play.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });

/* Buttons act as soon as they are touched. */

pads.forEach((button) => {
  const { action } = button.dataset;
  button.addEventListener('pointerdown', () => {
    button.classList.add('pressed');
    act(action);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => button.addEventListener(name, () => button.classList.remove('pressed')));
  // Keyboards and screen readers send a click without a touch.
  button.addEventListener('click', (event) => { if (event.detail === 0) act(action); });
});

const stick = makeStick($('reach'), $('stick'), act);

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'turn', ArrowDown: 'lower', ' ': 'drop' };
document.addEventListener('keydown', (event) => {
  if (isOpen() || !KEYS[event.key] || (event.key === ' ' && event.target.closest('button, a'))) return;
  event.preventDefault();
  act(KEYS[event.key]);
});

function chooseSpeed(name) {
  speed = name;
  $('speeds').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.speed === name)));
}

$('speeds').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  chooseSpeed(button.dataset.speed);
  store();
});
const SOUND_NAMES = { music: '聲音：音樂同音效', effects: '聲音：只有音效', silent: '聲音：靜音' };

function chooseSound(name) {
  setSoundMode(name);
  if (running) startMusic();
  sound.dataset.mode = soundMode();
  sound.setAttribute('aria-label', SOUND_NAMES[soundMode()]);
}

sound.addEventListener('click', () => {
  chooseSound(nextSoundMode());
  playSound('turn');
  store();
});
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (running) store(); });
window.addEventListener('resize', layOut);

const saved = load('blocks') || {};
toBeat = best('blocks');
chooseSound(saved.sound);
chooseSpeed(SPEEDS[saved.speed] ? saved.speed : 'slow');
if (isValidGame(saved.game)) {
  game = saved.game;
  say({ title: '繼續上一局？', text: HOW_TO, buttons: [['繼續', () => begin(false)], ['開新一局', beginAnew], ['返回主頁', goHome]] });
} else {
  game = newGame();
  say({ title: '俄羅斯方塊', text: HOW_TO, buttons: [['開始', () => begin(false)], ['返回主頁', goHome]] });
}
layOut();
requestAnimationFrame(tick);
