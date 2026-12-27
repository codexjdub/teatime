// How a picture is cut into pieces. Pieces are numbered row by row, from the top left.

import { LEVEL_NAMES } from '../shared/levels.js';
import { shuffled } from '../shared/shuffle.js';

// `long` and `short` are how many pieces go along the two sides of the picture. With `isFaint`
// the picture can be seen faintly on the board. `looks` is how often the player may look at the
// whole picture; without it, as often as they like.
export const LEVELS = {
  easy: { name: LEVEL_NAMES.easy, long: 5, short: 4, isFaint: true },
  medium: { name: LEVEL_NAMES.medium, long: 7, short: 5, isFaint: true },
  hard: { name: LEVEL_NAMES.hard, long: 9, short: 7, isFaint: false },
  expert: { name: LEVEL_NAMES.expert, long: 12, short: 9, isFaint: false, looks: 3 },
};

// Goes up when the levels are made harder. The fastest times of each edition are kept apart, and
// a puzzle that was begun in the first one, which had fewer pieces, can still be finished.
export const EDITION = 2;
const FIRST = {
  easy: { long: 4, short: 3 },
  medium: { long: 5, short: 4 },
  hard: { long: 7, short: 5 },
  expert: { long: 8, short: 6 },
};

export const piecesIn = (level) => LEVELS[level].long * LEVELS[level].short;

// How many pieces go across and down, for an upright (`isTall`) or a lying picture.
export function gridOf({ level, isTall, edition }) {
  const { long, short } = (edition === EDITION ? LEVELS : FIRST)[level];
  return isTall ? { across: short, down: long } : { across: long, down: short };
}

// `right` and `down` tell for every cut between two pieces whose knob it is: 1 for the piece on
// the left or above, -1 for the other. `loose` are the pieces still to be placed, in their
// order on the tray. `looks` are those that are left, if they are counted.
export function makePuzzle(level, isTall, random = Math.random) {
  const { across, down } = gridOf({ level, isTall, edition: EDITION });
  const cuts = (count) => Array.from({ length: count }, () => (random() < 0.5 ? 1 : -1));
  return {
    edition: EDITION,
    level,
    isTall,
    looks: LEVELS[level].looks,
    right: cuts((across - 1) * down),
    down: cuts(across * (down - 1)),
    loose: shuffled([...Array(across * down).keys()], random),
  };
}

export function isValidPuzzle(puzzle) {
  if (!puzzle || !LEVELS[puzzle.level] || typeof puzzle.isTall !== 'boolean') return false;
  const { across, down } = gridOf(puzzle);
  const areCuts = (list, count) => Array.isArray(list) && list.length === count && list.every((knob) => knob === 1 || knob === -1);
  const { loose, looks } = puzzle;
  return areCuts(puzzle.right, (across - 1) * down) && areCuts(puzzle.down, across * (down - 1))
    && (looks === undefined || (Number.isInteger(looks) && looks >= 0))
    && Array.isArray(loose) && loose.length > 0 && new Set(loose).size === loose.length
    && loose.every((piece) => Number.isInteger(piece) && piece >= 0 && piece < across * down);
}

// The four sides of a piece: 1 has a knob, -1 a hole, and 0 is straight.
export function sidesOf(puzzle, piece) {
  const { across, down } = gridOf(puzzle);
  const column = piece % across;
  const row = Math.floor(piece / across);
  return {
    top: row > 0 ? -puzzle.down[piece - across] : 0,
    right: column < across - 1 ? puzzle.right[row * (across - 1) + column] : 0,
    bottom: row < down - 1 ? puzzle.down[piece] : 0,
    left: column > 0 ? -puzzle.right[row * (across - 1) + column - 1] : 0,
  };
}

// How many pieces are in their place.
export function placedIn(puzzle) {
  const { across, down } = gridOf(puzzle);
  return across * down - puzzle.loose.length;
}

// Takes a piece off the tray. The last piece fills the gap, so that the others stay put.
export function take(loose, piece) {
  const rest = loose.slice(0, -1);
  const last = loose[loose.length - 1];
  return last === piece ? rest : rest.map((other) => (other === piece ? last : other));
}

// Whether placing this piece has just finished its row or its column.
export function finishesLine(puzzle, piece) {
  const { across } = gridOf(puzzle);
  const isMissing = (isInLine) => puzzle.loose.some(isInLine);
  return !isMissing((other) => other % across === piece % across)
    || !isMissing((other) => Math.floor(other / across) === Math.floor(piece / across));
}

// How far a knob stands out, as a share of the side it is on.
export const KNOB = 0.235;

// One side with its knob: across as a share of the side, and outwards. It is the same from both
// ends, so two neighbours fit exactly.
const CURVES = [
  [[0.45, 0.02], [0.35, 0.1], [0.37, 0.16]],
  [[0.4, 0.26], [0.6, 0.26], [0.63, 0.16]],
  [[0.65, 0.1], [0.55, 0.02], [0.63, 0]],
];

// Draws the outline of a piece with `pen`; its square has the corner (x, y) and this size.
export function trace(pen, { top, right, bottom, left }, x, y, width, height) {
  const side = (x1, y1, x2, y2, knob) => {
    const point = ([along, out]) => [
      x1 + (x2 - x1) * along + (y2 - y1) * out * knob,
      y1 + (y2 - y1) * along - (x2 - x1) * out * knob,
    ];
    if (knob) {
      pen.lineTo(...point([0.37, 0]));
      CURVES.forEach((curve) => pen.bezierCurveTo(...curve.flatMap(point)));
    }
    pen.lineTo(x2, y2);
  };
  pen.moveTo(x, y);
  side(x, y, x + width, y, top);
  side(x + width, y, x + width, y + height, right);
  side(x + width, y + height, x, y + height, bottom);
  side(x, y + height, x, y, left);
  pen.closePath();
}
