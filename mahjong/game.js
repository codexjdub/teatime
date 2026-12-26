import { KINDS, LAYOUTS, deal, findHint, freePairs, isFree, reshuffle, take, tilesLeft } from './logic.js';
import { TILE_HEIGHT, TILE_WIDTH, label, tileSvg } from './tiles.js';

const SAVE_KEY = 'teatime.mahjong';
const GAP = 1.5; // space between tiles, in tile units
const LIFT = { x: 4, y: 6 }; // how far each layer shifts up and left
const DEPTH = { x: 5, y: 8 }; // room for the tile's thickness and shadow
const LEAVE_MS = 350;

const $ = (id) => document.getElementById(id);
const table = $('table');
const boardElement = $('board');
const overlay = $('overlay');

let layout;
let board;
let history;
let seenHelp = false;
let selected = null;
let hinted = [];
let tiles = []; // one button per slot
let message = null; // timer for the next message

/* Saving */

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ layout: layout.id, board, history, seenHelp }));
  } catch (error) {
    // Private browsing or full storage: the game still works, it just will not be remembered.
  }
}

function load() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  } catch (error) {
    // Unreadable save: start afresh.
  }
  if (!saved) return false;
  seenHelp = Boolean(saved.seenHelp);
  const found = LAYOUTS[saved.layout];
  const valid = (b) => Array.isArray(b) && b.length === found.slots.length && b.every((k) => k === null || KINDS.includes(k));
  if (!found || !valid(saved.board) || !Array.isArray(saved.history) || !saved.history.every(valid)) return false;
  if (tilesLeft(saved.board) === 0) return false;
  layout = found;
  board = saved.board;
  history = saved.history;
  return true;
}

/* Drawing */

function buildTiles() {
  boardElement.textContent = '';
  tiles = layout.slots.map((slot, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    button.addEventListener('click', () => tap(i));
    boardElement.appendChild(button);
    return button;
  });
  fit();
}

function fit() {
  const width = layout.columns * (TILE_WIDTH + GAP) + DEPTH.x;
  const height = layout.rows * (TILE_HEIGHT + GAP) + DEPTH.y;
  const scale = Math.min((table.clientWidth - 14) / width, (table.clientHeight - 16) / height, 2);
  boardElement.style.left = `${(table.clientWidth - width * scale) / 2}px`;
  boardElement.style.top = `${(table.clientHeight - height * scale) / 2}px`;
  boardElement.style.width = `${width * scale}px`;
  boardElement.style.height = `${height * scale}px`;
  layout.slots.forEach((slot, i) => {
    const { style } = tiles[i];
    style.left = `${(slot.x * (TILE_WIDTH + GAP) - slot.layer * LIFT.x) * scale}px`;
    style.top = `${(slot.y * (TILE_HEIGHT + GAP) - slot.layer * LIFT.y) * scale}px`;
    style.width = `${TILE_WIDTH * scale}px`;
    style.height = `${TILE_HEIGHT * scale}px`;
  });
}

function draw() {
  tiles.forEach((button, i) => {
    const kind = board[i];
    button.hidden = !kind;
    if (!kind) return;
    if (button.dataset.kind !== kind) {
      button.dataset.kind = kind;
      button.innerHTML = tileSvg(kind);
      button.setAttribute('aria-label', label(kind));
    }
    const free = isFree(layout, board, i);
    button.classList.toggle('blocked', !free);
    button.classList.toggle('selected', i === selected);
    button.classList.toggle('hinted', hinted.includes(i));
    button.setAttribute('aria-disabled', String(!free));
    button.setAttribute('aria-pressed', String(i === selected));
  });
  $('count').textContent = tilesLeft(board);
  $('undo').disabled = history.length === 0;
}

function animateLeaving(i) {
  const ghost = tiles[i].cloneNode(true);
  ghost.className = 'tile leaving';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.tabIndex = -1;
  boardElement.appendChild(ghost);
  setTimeout(() => ghost.remove(), LEAVE_MS);
}

/* Messages */

function say({ title, text = '', art = [], buttons }) {
  $('note-title').textContent = title;
  $('note-text').textContent = text;
  $('note-tiles').innerHTML = art.map((kind) => `<span>${tileSvg(kind)}</span>`).join('');
  const box = $('note-buttons');
  box.textContent = '';
  buttons.forEach(([name, action], n) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = n === 0 ? 'button' : 'button quiet';
    button.textContent = name;
    button.addEventListener('click', () => {
      overlay.hidden = true;
      $('app').inert = false;
      if (action) action();
    });
    box.appendChild(button);
  });
  $('app').inert = true;
  overlay.hidden = false;
  $('note').focus();
}

function showHelp() {
  say({
    title: '玩法',
    text: '點選兩隻一樣的牌，\n就可以拿走。\n左邊或右邊沒有牌擋住的，\n才可以拿。\n灰色的牌暫時不能拿。',
    art: ['c2', 'c2'],
    buttons: [['明白了', () => { seenHelp = true; save(); }]],
  });
}

function showWin() {
  say({
    title: '全部配對好了！',
    text: '飲杯茶，休息一下吧。',
    art: ['c4', 'c1', 'c2', 'c3'],
    buttons: [['再玩一局', newGame], ['返回主頁', () => { location.href = '../'; }]],
  });
}

function showStuck() {
  const buttons = [['洗牌', shuffle]];
  if (history.length) buttons.push(['復原上一步', undo]);
  say({ title: '暫時沒有可以拿的牌', text: '洗一洗牌，就可以繼續玩。', buttons });
}

/* Playing */

function newGame() {
  const size = Math.min(window.innerWidth, window.innerHeight) >= 700 ? 'large' : 'small';
  const previous = layout;
  const choices = Object.values(LAYOUTS).filter((l) => l.size === size && l !== previous);
  layout = choices[Math.floor(Math.random() * choices.length)];
  board = deal(layout);
  history = [];
  buildTiles();
  update();
}

// Redraws and saves after any change to the board.
function update() {
  clearTimeout(message);
  selected = null;
  hinted = [];
  draw();
  save();
  if (tilesLeft(board) === 0) message = setTimeout(showWin, LEAVE_MS + 150);
  else if (freePairs(layout, board).length === 0) message = setTimeout(showStuck, LEAVE_MS + 150);
}

function change(next) {
  history.push(board);
  board = next;
  update();
}

function tap(i) {
  if (!board[i]) return;
  hinted = [];
  if (!isFree(layout, board, i)) {
    tiles[i].classList.remove('stuck');
    void tiles[i].offsetWidth; // restarts the wobble when the same tile is tapped again
    tiles[i].classList.add('stuck');
  } else if (selected === i) {
    selected = null;
  } else if (selected !== null && board[selected] === board[i]) {
    const other = selected;
    animateLeaving(other);
    animateLeaving(i);
    change(take(board, other, i));
    return;
  } else {
    selected = i;
  }
  draw();
}

function hint() {
  const pair = findHint(layout, board);
  if (!pair) {
    if (tilesLeft(board)) showStuck();
    return;
  }
  selected = null;
  hinted = pair;
  draw();
}

function undo() {
  if (!history.length) return;
  board = history.pop();
  update();
}

function shuffle() {
  if (tilesLeft(board)) change(reshuffle(layout, board));
}

function askNewGame() {
  if (!history.length) {
    newGame();
    return;
  }
  say({ title: '開始新的一局？', text: '現在這一局不會保留。', buttons: [['開始新局', newGame], ['繼續玩', null]] });
}

$('hint').addEventListener('click', hint);
$('undo').addEventListener('click', undo);
$('shuffle').addEventListener('click', shuffle);
$('new').addEventListener('click', askNewGame);
$('help').addEventListener('click', showHelp);
window.addEventListener('resize', fit);

if (load()) {
  buildTiles();
  update();
} else {
  newGame();
}
if (!seenHelp) showHelp();
