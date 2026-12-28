import { goHome, isOpen, say, saySoon } from '../shared/dialog.js';
import { finish } from '../shared/finish.js';
import { best, timeText } from '../shared/records.js';
import { shuffled } from '../shared/shuffle.js';
import { playMove, playSound } from '../shared/sounds.js';
import { load, save } from '../shared/storage.js';
import { EDITION, KNOB, LEVELS, finishesLine, gridOf, makePuzzle, piecesIn, placedIn, sidesOf, take, trace } from './logic.js';
import { addPhoto, inTime, isTall, keepPictures, loadFine, loadPicture, ownPhotos, removePhoto } from './photos.js';
import { NATURE, PAINTINGS, VIEWS } from './pictures.js';
import { seal, sealOf, unseal } from './seals.js';
import { adopt, begunWith, forget, keep, unfinished } from './unfinished.js';
import { view } from './viewer.js';

const HOW_TO = '將拼圖塊拖到板上，\n放啱位就會自己黐實。';
const DRAG_START = 8; // pixels a finger moves before a tap becomes a drag
const NEAR = 0.65; // how far from its place a piece still fits, as a share of its size
const REACH = 16; // and at least this far, since a finger cannot aim better on a small phone
const ENOUGH = 6; // pieces the tray should show at once, if need be a little smaller
const SMALLEST = 0.6;
const EDGE = KNOB + 0.07; // room around a piece for its knobs and its shadow, as a share of its size
const SPACE = 1 + 2 * KNOB + 0.1; // the same on the tray, for a piece and a gap
const SETTLE_MS = 500;

const $ = (id) => document.getElementById(id);
const play = $('play');
const board = $('board');
const tray = $('tray');

let level = 'easy';
let puzzle = null;
let picture = null; // the name or number of its picture, see photos.js
let image = null; // and the picture itself
let fine = null; // a promise of it in more detail, for the end
let seconds = 0;
let running = false;

let whole = null; // the picture at the size of the board
let size = null; // of a piece on the board, and how the tray is divided
let elements = []; // a canvas for each piece
const tiles = []; // the solved picture in squares, for the show
let settling = []; // pieces on their way to their place
let page = 0; // the part of the tray that can be seen
let peeking = false; // whether the whole picture is shown
let picked = null; // the piece chosen by a tap
let drag = null;

function refill(element, ...children) {
  element.textContent = '';
  element.append(...children);
}

/* Saving */

function store() {
  save('jigsaw', { level });
  if (puzzle) keep({ picture, puzzle, seconds });
}

// Gets an unfinished puzzle back with its picture.
function takeUp(one, photo) {
  ({ picture, puzzle, seconds } = one);
  ({ level } = puzzle);
  image = photo;
  fine = null;
  page = 0;
  peeking = false;
  picked = null;
  tiles.length = 0;
}

// The latest one, unless its picture cannot be had. Says whether there is one.
async function restore() {
  adopt();
  const saved = load('jigsaw');
  if (saved && LEVELS[saved.level]) level = saved.level;
  const [last] = unfinished();
  if (!last) return false;
  try {
    const photo = await inTime(loadPicture(last.picture));
    if (isTall(photo) !== last.puzzle.isTall) return false;
    takeUp(last, photo);
    return true;
  } catch (error) {
    return false;
  }
}

/* The album */

const BIN = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const PLUS = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>';

const COMES_WITH = { ...VIEWS, ...NATURE, ...PAINTINGS };
let own = []; // the player's photos: [number, small picture]
let removing = false;

function pictureButton(name, address, label, isMarked) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'picture';
  button.dataset.picture = name;
  button.dataset.label = label;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<img alt="">${isMarked ? `<b>${BIN}</b>` : ''}`;
  button.firstChild.src = address;
  button.addEventListener('click', () => (isMarked ? askToRemove(name, address) : choose(name, button)));
  return button;
}

// Marks a picture with the seal of the level it was finished at, or null, and with how far its
// unfinished puzzle is, if there is `one`.
function mark(button, sealed, one) {
  button.querySelectorAll('.seal, i').forEach((old) => old.remove());
  let label = button.dataset.label;
  if (sealed) {
    const stamp = button.appendChild(document.createElement('strong'));
    stamp.className = `seal ${sealed}`;
    stamp.textContent = LEVELS[sealed].name;
    label += `，${LEVELS[sealed].name}印`;
  }
  if (one) {
    const placed = placedIn(one.puzzle);
    const all = placed + one.puzzle.loose.length;
    button.appendChild(document.createElement('i')).textContent = `${placed}/${all}`;
    label += `，已經砌好 ${placed} 塊，共 ${all} 塊`;
  }
  button.setAttribute('aria-label', label);
}

// The address of the small picture, or undefined if the picture is gone
const smallOf = (name) => (name in COMES_WITH ? `pictures/${name}-small.jpg` : (own.find(([number]) => number === name) || [])[1]);

const nameOf = (name) => (name in COMES_WITH ? COMES_WITH[name][0] : `自己嘅相片 ${own.findIndex(([number]) => number === name) + 1}`);

// A picture with words under it: its name and its painter, or the level.
function hang(name, words, label = words.join('，')) {
  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.innerHTML = words.map((word) => `<span>${word}</span>`).join('');
  figure.append(pictureButton(name, smallOf(name), label, false), caption);
  return figure;
}

function addButton() {
  const label = document.createElement('label');
  label.className = 'picture add';
  label.innerHTML = `<input type="file" accept="image/*" multiple aria-label="加相片"><span>${PLUS}加相片</span>`;
  label.firstChild.addEventListener('change', (event) => addAll([...event.target.files]));
  return label;
}

function drawAlbum() {
  if (!own.length) removing = false;
  const mine = own.map(([number, small]) => pictureButton(number, small, nameOf(number), removing));
  refill($('pictures'), ...mine, ...(removing ? [] : [addButton()]));
  const begun = removing ? [] : unfinished().filter((one) => placedIn(one.puzzle) > 0 && smallOf(one.picture));
  refill($('begun'), ...begun.map((one) => {
    const { name } = LEVELS[one.puzzle.level];
    return hang(one.picture, [name], `${nameOf(one.picture)}，${name}`);
  }));
  $('unfinished').hidden = !begun.length;
  $('gallery').hidden = removing;
  $('jumps').hidden = removing;
  $('ask').textContent = removing ? '刪除邊幅相？' : '揀一幅相';
  $('back').hidden = !puzzle || removing;
  $('remove').hidden = !own.length;
  $('remove').textContent = removing ? '唔刪除喇' : '刪除相片';
  $('album').querySelectorAll('[data-picture]').forEach((button) => {
    const { picture: name } = button.dataset;
    const isAbove = $('begun').contains(button); // with another level under it
    mark(button, isAbove || removing ? null : sealOf(name), begun.find((one) => String(one.picture) === name));
  });
  const all = [...own.map(([number]) => number), ...Object.keys(COMES_WITH)];
  const done = all.filter(sealOf).length;
  $('count').hidden = !done || removing;
  $('count').textContent = done < all.length ? `已砌好 ${done} 幅，共 ${all.length} 幅` : `${done} 幅全部砌好喇！`;
  $('album').classList.remove('drawing');
}

const showPlay = (isPlaying) => {
  $('album').hidden = isPlaying;
  ['play', 'level', 'clock', 'pause'].forEach((id) => { $(id).hidden = !isPlaying; });
};

async function showAlbum() {
  running = false;
  removing = false;
  own = await ownPhotos();
  drawAlbum();
  showPlay(false);
}

async function addAll(files) {
  if (!files.length) return;
  const words = $('pictures').querySelector('.add span');
  words.textContent = '等一等…';
  $('pictures').querySelector('.add input').disabled = true;
  let failed = 0;
  for (const file of files) {
    try {
      await addPhoto(file); // one after another, as photos take a lot of memory
    } catch (error) {
      failed++;
    }
  }
  own = await ownPhotos();
  drawAlbum();
  $('album').scrollTop = 0;
  if (failed) say({ title: '有相片加唔到', text: `${failed} 幅相片加唔到，請試吓另一幅。`, buttons: [['知道喇', () => {}]] });
}

function smallCopy(address) {
  const small = new Image();
  small.className = 'whole';
  small.alt = '';
  small.src = address;
  return small;
}

function askToRemove(number, address) {
  const remove = async () => {
    await removePhoto(number).catch(() => {});
    forget(number);
    unseal(number);
    if (picture === number) puzzle = null;
    own = await ownPhotos();
    drawAlbum();
  };
  const one = begunWith(number);
  const loss = one ? `砌好嘅 ${placedIn(one.puzzle)} 塊都會冇埋，\n` : '';
  say({ title: '刪除呢幅相？', text: `遊戲入面會冇咗，\n${loss}原本嘅相片唔受影響。`, picture: smallCopy(address), buttons: [['保留', () => {}], ['刪除', remove]] });
}

// Shows a finished picture over the whole screen again. It comes from the album, where the upright
// ones stand in the middle of their place.
function enjoy(name, photo, button) {
  const { left, top, width, height } = button.querySelector('img').getBoundingClientRect();
  const wide = Math.min(width, height * photo.naturalWidth / photo.naturalHeight);
  view({
    image: photo,
    from: { left: left + (width - wide) / 2, top, width: wide },
    words: COMES_WITH[name] || [],
    fine: loadFine(name),
    leave: '返回',
    done: () => setTimeout(() => { $('app').inert = false; }, 400), // tapping twice must not press a picture
  });
}

// Offers what can be done with a finished picture. `goOn` leads back to the unfinished puzzle, if
// it has one again.
function offer(name, photo, button, goOn) {
  const look = ['睇大圖', () => enjoy(name, photo, button)];
  say({
    title: nameOf(name),
    text: `最高難度：${LEVELS[sealOf(name)].name}`,
    picture: smallCopy(smallOf(name)),
    buttons: goOn ? [['繼續砌', goOn], look] : [look, ['再砌一次', () => chooseLevel(name, photo, saySoon)]],
    ways: [['揀另一幅相', () => {}]],
    look: 'finished',
  });
}

async function choose(name, button) {
  const waiting = setTimeout(() => $('album').classList.add('busy'), 300); // when it has to come from afar
  try {
    const photo = await loadPicture(name);
    const one = begunWith(name);
    const goOn = one && one.puzzle.isTall === isTall(photo) && (() => {
      takeUp(one, photo);
      store(); // it is the latest now
      resume();
    });
    if (sealOf(name) && !$('begun').contains(button)) offer(name, photo, button, goOn);
    else if (goOn) goOn();
    else chooseLevel(name, photo);
  } catch (error) {
    say({ title: '開唔到呢幅相', text: typeof name === 'number' ? '請揀另一幅。' : '請駁返上網再試。', buttons: [['知道喇', () => {}]] });
  }
  clearTimeout(waiting);
  $('album').classList.remove('busy');
}

/* Drawing */

const placeOf = (piece) => {
  const { across } = gridOf(puzzle);
  return [(piece % across) * size.width, Math.floor(piece / across) * size.height];
};

function makeCanvas(width, height, className = '') {
  const canvas = document.createElement('canvas');
  const density = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.className = className;
  const pen = canvas.getContext('2d');
  pen.scale(density, density);
  pen.imageSmoothingQuality = 'high';
  return [canvas, pen, density];
}

// Draws one piece of the picture where `x` and `y` say its square is.
function drawPiece(pen, piece, x, y) {
  const [left, top] = placeOf(piece);
  pen.save();
  pen.beginPath();
  trace(pen, sidesOf(puzzle, piece), x, y, size.width, size.height);
  pen.clip();
  pen.drawImage(whole, x - left, y - top, size.boardWidth, size.boardHeight);
  pen.restore();
}

function cutPiece(piece) {
  const { width, height } = size;
  const [canvas, pen, density] = makeCanvas(width * (1 + 2 * EDGE), height * (1 + 2 * EDGE), 'piece');
  const outline = () => {
    pen.beginPath();
    trace(pen, sidesOf(puzzle, piece), width * EDGE, height * EDGE, width, height);
  };
  outline();
  pen.shadowColor = 'rgba(0, 0, 0, 0.45)';
  pen.shadowOffsetY = 2 * density;
  pen.shadowBlur = 3 * density;
  pen.fillStyle = '#fff';
  pen.fill();
  pen.shadowColor = 'transparent';
  drawPiece(pen, piece, width * EDGE, height * EDGE);
  outline();
  pen.lineWidth = 1.5;
  pen.strokeStyle = '#fff';
  pen.stroke();
  return canvas;
}

function drawBoard() {
  const pen = board.getContext('2d');
  const { boardWidth, boardHeight, width, height } = size;
  const isWhole = peeking || !puzzle.loose.length;
  pen.clearRect(0, 0, boardWidth, boardHeight);
  if (isWhole || LEVELS[level].isFaint) {
    pen.globalAlpha = isWhole ? 1 : 0.2;
    pen.drawImage(whole, 0, 0, boardWidth, boardHeight);
    pen.globalAlpha = 1;
  }
  if (isWhole) return;
  const placed = elements.map((_, piece) => piece).filter((piece) => !puzzle.loose.includes(piece) && !settling.includes(piece));
  placed.forEach((piece) => drawPiece(pen, piece, ...placeOf(piece)));
  pen.beginPath();
  placed.forEach((piece) => trace(pen, sidesOf(puzzle, piece), ...placeOf(piece), width, height));
  pen.lineWidth = 1;
  pen.strokeStyle = 'rgba(70, 52, 28, 0.5)';
  pen.stroke();
}

// Puts a piece with its middle at (x, y) in the playing area.
function put(piece, x, y, scale) {
  const canvas = elements[piece];
  const { width, height } = size;
  canvas.style.transform = `translate(${x - width * (0.5 + EDGE) * scale}px, ${y - height * (0.5 + EDGE) * scale}px) scale(${scale})`;
}

const pages = () => Math.max(1, Math.ceil(puzzle.loose.length / size.count));

// The middle of a place on the tray
function middleOf(place) {
  const { columns, rows, trayLeft, trayTop, trayWidth, trayHeight } = size;
  return [
    trayLeft + ((place % columns) + 0.5) * trayWidth / columns,
    trayTop + (Math.floor(place / columns) + 0.5) * trayHeight / rows,
  ];
}

function draw() {
  if (!puzzle || !size) return;
  page = Math.min(page, pages() - 1);
  elements.forEach((canvas, piece) => {
    const place = puzzle.loose.indexOf(piece) - page * size.count;
    const isShown = puzzle.loose.includes(piece) && place >= 0 && place < size.count;
    canvas.classList.toggle('picked', picked === piece);
    if (settling.includes(piece) || (drag && drag.piece === piece && drag.isMoving)) return;
    canvas.hidden = !isShown;
    if (isShown) put(piece, ...middleOf(place), size.scale);
  });
  const count = elements.length;
  board.setAttribute('aria-label', `已經砌好 ${count - puzzle.loose.length} 塊，共 ${count} 塊`);
  $('page').textContent = `第 ${page + 1}/${pages()} 盤`;
  $('controls').classList.toggle('single', pages() === 1);
  $('peek').setAttribute('aria-pressed', String(peeking));
  const { looks } = puzzle;
  $('peek').lastChild.textContent = peeking ? '繼續砌' : `睇原圖${looks === undefined ? '' : ` ${looks}`}`;
  $('peek').disabled = looks === 0 && !peeking;
  $('level').textContent = LEVELS[level].name;
  $('clock').textContent = timeText(seconds);
}

// Gives the board as much room as leaves a useful tray, and cuts the pieces to that size.
function layOut() {
  if (play.hidden || !puzzle) return;
  const { across, down } = gridOf(puzzle);
  const style = getComputedStyle(play);
  const room = parseFloat(style.paddingTop);
  const fullWidth = play.clientWidth - room * 2 - 8; // less the frame
  const fullHeight = play.clientHeight - room * 2 - 8;
  const ratio = puzzle.isTall ? 3 / 4 : 4 / 3;
  const isBeside = window.innerWidth > window.innerHeight;
  const boardWidth = isBeside
    ? Math.min(fullHeight * ratio, fullWidth - Math.max(236, fullWidth * 0.34))
    : Math.min(fullWidth, (fullHeight - $('controls').offsetHeight - room) * 0.67 * ratio);
  size = { width: Math.floor(boardWidth / across), height: Math.floor(boardWidth / ratio / down) };
  size.boardWidth = size.width * across;
  size.boardHeight = size.height * down;

  const [sheet, pen, density] = makeCanvas(size.boardWidth, size.boardHeight);
  pen.drawImage(image, 0, 0, size.boardWidth, size.boardHeight);
  whole = sheet;
  board.width = sheet.width;
  board.height = sheet.height;
  board.style.width = sheet.style.width;
  board.style.height = sheet.style.height;
  board.getContext('2d').scale(density, density);

  const origin = play.getBoundingClientRect();
  const box = tray.getBoundingClientRect();
  Object.assign(size, { trayLeft: box.left - origin.left, trayTop: box.top - origin.top, trayWidth: box.width, trayHeight: box.height });
  size.count = 0;
  for (let scale = 1; scale >= SMALLEST - 0.01 && size.count < ENOUGH; scale -= 0.05) {
    const columns = Math.floor(box.width / (size.width * SPACE * scale));
    const rows = Math.floor(box.height / (size.height * SPACE * scale));
    if (columns * rows > size.count) Object.assign(size, { columns, rows, scale, count: columns * rows });
  }
  if (!size.count) {
    const scale = Math.min(box.width / size.width, box.height / size.height) / SPACE;
    Object.assign(size, { columns: 1, rows: 1, scale, count: 1 });
  }

  settling = [];
  drag = null;
  elements = Array.from({ length: across * down }, (_, piece) => cutPiece(piece));
  refill($('pieces'), ...elements);
  drawBoard();
  draw();
}

/* Playing */

// Where the middle of a piece belongs in the playing area
function homeOf(piece) {
  const origin = play.getBoundingClientRect();
  const box = board.getBoundingClientRect();
  const [left, top] = placeOf(piece);
  return [box.left - origin.left + board.clientLeft + left + size.width / 2, box.top - origin.top + board.clientTop + top + size.height / 2];
}

// The solved picture in squares, laid exactly over the board. The show turns them over one by
// one, beginning with the last of them, and makes its dragon of them.
function layTiles(last) {
  const others = shuffled(elements.map((_, piece) => piece).filter((piece) => piece !== last));
  tiles.push(...[...others, last].map((piece) => {
    const [tile, pen] = makeCanvas(size.width, size.height, 'tile');
    const [left, top] = placeOf(piece);
    const [x, y] = homeOf(piece);
    pen.drawImage(whole, -left, -top, size.boardWidth, size.boardHeight);
    tile.style.left = `${x - size.width / 2}px`;
    tile.style.top = `${y - size.height / 2}px`;
    return tile;
  }));
  $('pieces').prepend(...tiles);
}

// A copy of the picture for the closing message
function keepsake() {
  const canvas = document.createElement('canvas');
  const scale = 720 / Math.max(whole.width, whole.height);
  canvas.width = whole.width * scale;
  canvas.height = whole.height * scale;
  canvas.className = 'whole';
  const pen = canvas.getContext('2d');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(whole, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Fetches the picture in more detail while it is being put together, so that it is there at the end.
function prepareFine() {
  if (!fine) {
    const wanted = loadFine(picture);
    fine = wanted;
    wanted.catch(() => { if (fine === wanted) fine = null; }); // no connection: it is tried again
  }
  return fine;
}

// Shows the finished picture over the whole screen until the player goes on.
function admire(last, goOn) {
  const { left, top } = board.getBoundingClientRect();
  view({
    image,
    from: { left: left + board.clientLeft, top: top + board.clientTop, width: board.clientWidth },
    words: COMES_WITH[picture] || [],
    fine: prepareFine(),
    done: () => {
      if (level === 'expert') layTiles(last); // only now: the screen may have been turned
      puzzle = null;
      goOn();
    },
  });
}

// The name the fastest time is kept under
const recordOf = (key, edition = EDITION) => `jigsaw${edition === EDITION ? EDITION : ''}-${key}`;

function complete(last) {
  running = false;
  const done = level;
  seal(picture, done);
  forget(picture); // the puzzle itself stays until the picture has been admired
  finish({
    game: 'jigsaw',
    record: recordOf(done, puzzle.edition || 1),
    level: LEVELS[done].name,
    seconds,
    isExpert: done === 'expert',
    title: '砌好喇！',
    picture: keepsake(),
    show: { title: '大功告成！', honour: '拼圖大師', wish: '恭喜恭喜' },
    elements: tiles,
    again: showAlbum,
    next: '砌另一幅',
    admire: (goOn) => admire(last, goOn),
    wait: 0.9, // time to see the last piece fall into place
  });
}

function settle(piece) {
  const canvas = elements[piece];
  puzzle.loose = take(puzzle.loose, piece);
  picked = null;
  settling.push(piece);
  canvas.classList.add('gliding', 'home');
  put(piece, ...homeOf(piece), 1);
  const isLast = !puzzle.loose.length;
  setTimeout(() => {
    settling = settling.filter((other) => other !== piece);
    canvas.hidden = true;
    if (puzzle) drawBoard();
  }, SETTLE_MS);
  draw();
  if (isLast) {
    playSound('place');
    drawBoard();
    complete(piece);
    return;
  }
  playMove('place', finishesLine(puzzle, piece));
  store();
}

const isOnBoard = (x, y) => {
  const box = board.getBoundingClientRect();
  const origin = play.getBoundingClientRect();
  return x > box.left - origin.left && x < box.right - origin.left && y > box.top - origin.top && y < box.bottom - origin.top;
};

// Tries a piece with its middle at (x, y). Away from its place it goes back to the tray.
function tryAt(piece, x, y) {
  const [homeX, homeY] = homeOf(piece);
  if (Math.hypot(x - homeX, y - homeY) <= Math.max(REACH, NEAR * (size.width + size.height) / 2)) {
    settle(piece);
    return;
  }
  playSound(isOnBoard(x, y) ? 'wrong' : 'back');
  const canvas = elements[piece];
  canvas.classList.add('gliding');
  setTimeout(() => canvas.classList.remove('gliding'), 200);
  draw();
}

function peek(isPeeking) {
  peeking = isPeeking;
  if (peeking && puzzle.looks !== undefined) {
    puzzle.looks--;
    store();
  }
  drawBoard();
  draw();
}

function turn(step) {
  page = (page + step + pages()) % pages();
  picked = null;
  playSound('note');
  draw();
}

/* Dragging and tapping */

const LIFT = 58; // the piece floats above the finger, so that it is not hidden

const pointOf = (event) => {
  const origin = play.getBoundingClientRect();
  return [event.clientX - origin.left, event.clientY - origin.top];
};

// The place on the tray at this point, or null
function trayPlaceAt(x, y) {
  const { columns, rows, trayLeft, trayTop, trayWidth, trayHeight } = size;
  const column = Math.floor((x - trayLeft) / trayWidth * columns);
  const row = Math.floor((y - trayTop) / trayHeight * rows);
  return column >= 0 && column < columns && row >= 0 && row < rows ? row * columns + column : null;
}

play.addEventListener('pointerdown', (event) => {
  if (drag || !running || event.target.closest('button')) return;
  const [x, y] = pointOf(event);
  const place = trayPlaceAt(x, y);
  const piece = place === null ? undefined : puzzle.loose[page * size.count + place];
  drag = { id: event.pointerId, x, y, piece: piece === undefined ? null : piece, isMoving: false };
  if (drag.piece !== null) {
    // Where the finger holds the piece, once that has its full size
    const [middleX, middleY] = middleOf(place);
    drag.holdX = Math.max(-0.5, Math.min(0.5, (middleX - x) / size.scale / size.width)) * size.width;
    drag.holdY = Math.max(-0.5, Math.min(0.5, (middleY - y) / size.scale / size.height)) * size.height;
  }
  play.setPointerCapture(event.pointerId);
});

function pieceUnder(event) {
  const [x, y] = pointOf(event);
  const lift = event.pointerType === 'mouse' ? 0 : Math.min(LIFT, 20 + size.height / 2);
  return [x + drag.holdX, y + drag.holdY - lift];
}

play.addEventListener('pointermove', (event) => {
  if (!drag || drag.id !== event.pointerId || drag.piece === null) return;
  if (!drag.isMoving) {
    const [x, y] = pointOf(event);
    if (Math.hypot(x - drag.x, y - drag.y) < DRAG_START) return;
    drag.isMoving = true;
    picked = null;
    elements[drag.piece].classList.remove('gliding');
    elements[drag.piece].classList.add('held');
    if (peeking) peek(false);
    else draw();
  }
  put(drag.piece, ...pieceUnder(event), 1);
});

// Chooses a piece, or puts the chosen one where the board was tapped.
function tap(piece, x, y) {
  if (piece !== null) {
    picked = picked === piece ? null : piece;
    playSound('note');
    if (peeking) peek(false);
    else draw();
  } else if (picked !== null && !peeking && isOnBoard(x, y)) tryAt(picked, x, y);
}

function endDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  const { piece, isMoving, x, y } = drag;
  const at = isMoving ? pieceUnder(event) : null;
  drag = null;
  if (piece !== null) elements[piece].classList.remove('held');
  if (event.type === 'pointercancel' || !running) draw();
  else if (isMoving) tryAt(piece, ...at);
  else tap(piece, x, y);
}

play.addEventListener('pointerup', endDrag);
play.addEventListener('pointercancel', endDrag);
// Without this, the browser may ignore the first tap after a quick swipe.
play.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });

/* Starting, pausing and the clock */

function resume() {
  showPlay(true);
  layOut();
  running = true;
  prepareFine();
}

function newPuzzle(chosen, name, photo) {
  takeUp({ picture: name, puzzle: makePuzzle(chosen, isTall(photo)), seconds: 0 }, photo);
  store();
  resume();
}

// The level can be changed on the way, but not without a warning when there is something to lose.
function askToRestart(chosen) {
  saySoon({
    title: '由頭砌過？',
    text: `而家砌好嘅 ${placedIn(puzzle)} 塊會冇咗。`,
    buttons: [['繼續砌', resume], ['由頭砌過', () => newPuzzle(chosen, picture, image)]],
  });
}

function chooseLevel(name, photo, tell = say) {
  const playing = running;
  running = false;
  const names = Object.keys(LEVELS);
  const about = (key) => {
    const fastest = best(recordOf(key));
    return `${piecesIn(key)} 塊${fastest === null ? '' : `，最快 ${timeText(fastest)}`}`;
  };
  const buttons = names.map((key) => [LEVELS[key].name, () => (playing && placedIn(puzzle) > 0 ? askToRestart(key) : newPuzzle(key, name, photo)), about(key)]);
  tell({ title: '揀難度', text: playing ? '揀咗就會開新一局。' : HOW_TO, buttons, ways: [playing ? ['繼續呢局', resume] : ['揀另一幅相', () => {}]], main: names.indexOf(level) });
}

function pause() {
  if (!running) return;
  running = false;
  store();
  say({ title: '暫停', text: timeText(seconds), buttons: [['繼續', resume], ['揀另一幅相', showAlbum], ['返回主頁', goHome]] });
}

setInterval(() => {
  if (!running || isOpen()) return;
  seconds++;
  $('clock').textContent = timeText(seconds);
  if (seconds % 5 === 0) store();
}, 1000);

$('before').addEventListener('click', () => running && turn(-1));
$('after').addEventListener('click', () => running && turn(1));
$('peek').addEventListener('click', () => running && peek(!peeking));
$('level').addEventListener('click', () => running && chooseLevel(picture, image));
$('pause').addEventListener('click', pause);
$('back').addEventListener('click', resume);
$('remove').addEventListener('click', () => {
  removing = !removing;
  drawAlbum();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (running) store(); });
window.addEventListener('resize', layOut);

for (const [id, pictures] of [['views', VIEWS], ['nature', NATURE], ['paintings', PAINTINGS]]) {
  refill($(id), ...Object.keys(pictures).map((name) => hang(name, pictures[name])));
  const heading = $(id).previousElementSibling;
  const jump = document.createElement('button');
  jump.type = 'button';
  jump.textContent = heading.textContent;
  jump.addEventListener('click', () => heading.scrollIntoView({ behavior: 'smooth' }));
  $('jumps').append(jump);
}
window.addEventListener('load', () => { // once the album is drawn, so as not to hold it up
  keepPictures().catch(() => {}); // no connection: at the next visit
});

restore().then(async (isUnfinished) => {
  await showAlbum();
  if (isUnfinished) {
    say({ title: '繼續上一局？', text: `${LEVELS[level].name}，${timeText(seconds)}`, picture: smallCopy(smallOf(picture)), buttons: [['繼續', resume], ['揀另一幅相', () => {}]] });
  }
});
