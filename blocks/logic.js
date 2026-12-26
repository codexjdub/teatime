// Rules of 俄羅斯方塊. No DOM in here, so it can be tested in Node.

export const COLUMNS = 10;
export const ROWS = 20;

export const SHAPES = [
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
];

const LINE_SCORES = [0, 100, 300, 500, 800];
const LANDING_SCORE = 10;

// When a turn does not fit, these shifts are tried in order.
const NUDGES = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];

const emptyRow = () => Array(COLUMNS).fill(0);

// Calls visit(column, row) for each block of a piece.
export function eachBlock({ cells, x, y }, visit) {
  cells.forEach((row, j) => row.forEach((filled, i) => { if (filled) visit(x + i, y + j); }));
}

function fits(game, piece) {
  let ok = true;
  eachBlock(piece, (x, y) => {
    if (x < 0 || x >= COLUMNS || y >= ROWS || (y >= 0 && game.grid[y][x])) ok = false;
  });
  return ok;
}

// Pieces come from a shuffled bag of all seven, so none stays away for long.
function drawKind(game, random) {
  if (game.bag.length === 0) {
    game.bag = SHAPES.map((_, kind) => kind);
    for (let i = game.bag.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [game.bag[i], game.bag[j]] = [game.bag[j], game.bag[i]];
    }
  }
  return game.bag.pop();
}

function addPiece(game, random) {
  const kind = game.next;
  game.next = drawKind(game, random);
  game.piece = { kind, cells: SHAPES[kind], x: kind === 1 ? 4 : 3, y: kind === 0 ? -1 : 0 };
  game.over = !fits(game, game.piece);
}

export function newGame(random = Math.random) {
  const game = { grid: Array.from({ length: ROWS }, emptyRow), bag: [], score: 0, lines: 0, over: false };
  game.next = drawKind(game, random);
  addPiece(game, random);
  return game;
}

function tryPiece(game, change) {
  const piece = { ...game.piece, ...change };
  if (game.over || !fits(game, piece)) return false;
  game.piece = piece;
  return true;
}

export const move = (game, by) => tryPiece(game, { x: game.piece.x + by });
export const lower = (game) => tryPiece(game, { y: game.piece.y + 1 });
export const isResting = (game) => !fits(game, { ...game.piece, y: game.piece.y + 1 });

export function turn(game) {
  const { cells, x, y } = game.piece;
  const turned = cells.map((row, j) => row.map((_, i) => cells[cells.length - 1 - i][j]));
  return NUDGES.some(([dx, dy]) => tryPiece(game, { cells: turned, x: x + dx, y: y + dy }));
}

// Where the piece would land if dropped now.
export function landingPiece(game) {
  const piece = { ...game.piece };
  while (fits(game, { ...piece, y: piece.y + 1 })) piece.y++;
  return piece;
}

// Fixes the piece in place, clears full lines and brings in the next piece.
export function land(game, random = Math.random) {
  // A piece near the top can stick out above the board, so make room for that first.
  const spare = SHAPES[0].length;
  let grid = [...Array.from({ length: spare }, emptyRow), ...game.grid];
  eachBlock(game.piece, (x, y) => { grid[y + spare][x] = game.piece.kind + 1; });
  const kept = grid.filter((row) => row.some((block) => !block));
  const cleared = grid.length - kept.length;
  grid = [...Array.from({ length: cleared }, emptyRow), ...kept];
  game.grid = grid.slice(spare);
  game.lines += cleared;
  game.score += LINE_SCORES[cleared] + LANDING_SCORE;
  addPiece(game, random);
  if (grid.slice(0, spare).some((row) => row.some(Boolean))) game.over = true;
  return cleared;
}

export function drop(game, random = Math.random) {
  if (game.over) return 0;
  game.piece = landingPiece(game);
  return land(game, random);
}

// Checks a saved game before it is used.
export function isValidGame(game) {
  const whole = (n, from, to) => Number.isInteger(n) && n >= from && n <= to;
  const table = (rows, height, width, most) => Array.isArray(rows) && rows.length === height
    && rows.every((row) => Array.isArray(row) && row.length === width && row.every((n) => whole(n, 0, most)));
  if (!game || !table(game.grid, ROWS, COLUMNS, SHAPES.length)) return false;
  if (!whole(game.next, 0, 6) || !whole(game.score, 0, Infinity) || !whole(game.lines, 0, Infinity)) return false;
  if (!Array.isArray(game.bag) || !game.bag.every((kind) => whole(kind, 0, 6))) return false;
  const { piece } = game;
  if (!piece || !whole(piece.kind, 0, 6) || !whole(piece.x, -3, COLUMNS) || !whole(piece.y, -3, ROWS)) return false;
  const side = SHAPES[piece.kind].length;
  return table(piece.cells, side, side, 1) && !game.over && fits(game, piece);
}
