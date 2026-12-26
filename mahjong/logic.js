// Rules and board generation for 麻雀配對. No DOM in here, so it can be tested in Node.
//
// A board is an array with one entry per slot of its layout: a tile kind, or null
// once the tile has been taken.

// Tile kinds: 萬 m1-9, 筒 p1-9, 索 s1-9, winds and dragons z1-7, café treats c1-4.
const suit = (letter, count) => Array.from({ length: count }, (_, i) => letter + (i + 1));
export const TREATS = suit('c', 4);
export const KINDS = [...suit('m', 9), ...suit('p', 9), ...suit('s', 9), ...suit('z', 7), ...TREATS];

// Each row is [layer, y, x, how many tiles], measured in tiles. Halves are allowed.
const rows = (layer, x, count, ys) => ys.map((y) => [layer, y, x, count]);

const DEFINITIONS = {
  // Small boards, at most 7 tiles across, so tiles stay big on a phone.
  tray: {
    size: 'small',
    rows: [...rows(0, 1, 5, [0, 5]), ...rows(0, 0, 7, [1, 2, 3, 4]), ...rows(1, 1.5, 4, [1, 2, 3, 4]), ...rows(2, 2.5, 2, [2, 3])],
  },
  diamond: {
    size: 'small',
    rows: [
      ...rows(0, 2, 3, [0, 5]), ...rows(0, 1, 5, [1, 4]), ...rows(0, 0, 7, [2, 3]),
      ...rows(1, 2, 3, [1, 4]), ...rows(1, 1, 5, [2, 3]), ...rows(2, 2, 3, [2, 3]), ...rows(3, 2.5, 2, [2.5]),
    ],
  },
  window: {
    size: 'small',
    rows: [
      ...rows(0, 0, 7, [0, 1, 4, 5]), ...rows(0, 0, 3, [2, 3]), ...rows(0, 4, 3, [2, 3]),
      ...rows(1, 1, 5, [1, 4]), ...rows(1, 1, 2, [2, 3]), ...rows(1, 4, 2, [2, 3]),
      ...rows(2, 1.5, 1, [1, 4]), ...rows(2, 4.5, 1, [1, 4]),
    ],
  },
  // Large boards, 10 tiles across, for tablets and computers.
  bigTray: {
    size: 'large',
    rows: [
      ...rows(0, 1, 8, [0, 6]), ...rows(0, 0, 10, [1, 2, 3, 4, 5]), ...rows(1, 2, 6, [1, 2, 3, 4, 5]),
      ...rows(2, 3, 4, [2, 3, 4]), ...rows(3, 4, 2, [2.5, 3.5]),
    ],
  },
  bigDiamond: {
    size: 'large',
    rows: [
      ...rows(0, 3, 4, [0, 6]), ...rows(0, 2, 6, [1, 5]), ...rows(0, 1, 8, [2, 4]), ...rows(0, 0, 10, [3]),
      ...rows(1, 3, 4, [1, 5]), ...rows(1, 2, 6, [2, 4]), ...rows(1, 1, 8, [3]),
      ...rows(2, 3, 4, [2, 4]), ...rows(2, 2, 6, [3]), ...rows(3, 4, 2, [2.5, 3.5]),
    ],
  },
  bigWindow: {
    size: 'large',
    rows: [
      ...rows(0, 0, 10, [0, 1, 5, 6]), ...rows(0, 0, 4, [2, 3, 4]), ...rows(0, 6, 4, [2, 3, 4]),
      ...rows(1, 1, 8, [1, 5]), ...rows(1, 1, 3, [2, 3, 4]), ...rows(1, 6, 3, [2, 3, 4]),
      ...rows(2, 1.5, 2, [1, 5]), ...rows(2, 6.5, 2, [1, 5]),
    ],
  },
};

function buildLayout(id, { size, rows: list }) {
  const slots = [];
  for (const [layer, y, x, count] of list) {
    for (let i = 0; i < count; i++) slots.push({ layer, y, x: x + i });
  }
  // Painting order: lower layers first, then top to bottom.
  slots.sort((a, b) => a.layer - b.layer || a.y - b.y || a.x - b.x);

  const near = (a, b) => Math.abs(a - b) < 1;
  const indexes = (test) => slots.map((a) => slots.flatMap((b, j) => (a !== b && test(a, b) ? [j] : [])));
  return {
    id,
    size,
    slots,
    columns: Math.max(...slots.map((s) => s.x)) + 1,
    rows: Math.max(...slots.map((s) => s.y)) + 1,
    above: indexes((a, b) => b.layer > a.layer && near(a.x, b.x) && near(a.y, b.y)),
    left: indexes((a, b) => b.layer === a.layer && b.x === a.x - 1 && near(a.y, b.y)),
    right: indexes((a, b) => b.layer === a.layer && b.x === a.x + 1 && near(a.y, b.y)),
  };
}

export const LAYOUTS = Object.fromEntries(
  Object.entries(DEFINITIONS).map(([id, definition]) => [id, buildLayout(id, definition)]),
);

function shuffled(list, random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A tile can be taken when nothing lies on it and its left or right side is open.
export function isFree(layout, board, i) {
  const taken = (j) => !board[j];
  return Boolean(board[i]) && layout.above[i].every(taken) && (layout.left[i].every(taken) || layout.right[i].every(taken));
}

export function freeSlots(layout, board) {
  return board.map((_, i) => i).filter((i) => isFree(layout, board, i));
}

export function freePairs(layout, board) {
  const free = freeSlots(layout, board);
  return free.flatMap((a, n) => free.slice(n + 1).filter((b) => board[a] === board[b]).map((b) => [a, b]));
}

export const tilesLeft = (board) => board.filter(Boolean).length;

export function take(board, a, b) {
  const next = board.slice();
  next[a] = next[b] = null;
  return next;
}

// Empties the board two free slots at a time, ignoring faces. Giving each pair of slots
// a matching pair of tiles then makes a board that can certainly be cleared.
// Returns null when the slots cannot be emptied, such as two tiles stacked on each other.
function emptyingOrder(layout, board, random, attempts = 200) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    let rest = board;
    const order = [];
    for (;;) {
      const free = shuffled(freeSlots(layout, rest), random);
      if (free.length < 2) break;
      order.push([free[0], free[1]]);
      rest = take(rest, free[0], free[1]);
    }
    if (tilesLeft(rest) === 0) return order;
  }
  return null;
}

function place(layout, order, pairs) {
  const board = layout.slots.map(() => null);
  order.forEach(([a, b], n) => { board[a] = board[b] = pairs[n]; });
  return board;
}

// About a third of the kinds appear four times, which gives more matches to find.
function choosePairs(count, random) {
  const others = shuffled(KINDS.filter((kind) => !TREATS.includes(kind)), random);
  const kinds = [...TREATS, ...others].slice(0, Math.ceil(count * 0.65));
  const repeats = shuffled(kinds, random).slice(0, count - kinds.length);
  return shuffled([...kinds, ...repeats], random);
}

export function deal(layout, random = Math.random) {
  const order = emptyingOrder(layout, layout.slots.map(() => true), random);
  return place(layout, order, choosePairs(order.length, random));
}

// Mixes the remaining tiles into a board that can be cleared again.
export function reshuffle(layout, board, random = Math.random) {
  const faces = board.filter(Boolean).sort();
  const pairs = shuffled(faces.filter((_, i) => i % 2 === 0), random);
  let order = emptyingOrder(layout, board, random);
  if (!order) {
    // The slots themselves are stuck, so move the tiles to the slots that a full board
    // would empty last. Those can always be cleared, and nothing is left floating.
    order = emptyingOrder(layout, layout.slots.map(() => true), random).slice(-pairs.length);
  }
  return place(layout, order, pairs);
}

// Taking a pair can only go wrong when two more of the same tile stay behind, because
// they may need one of the tiles just taken. A pair that is the last of its kind, or
// whose four tiles are all free, is always safe.
function safePair(layout, board, pairs) {
  return pairs.find(([a]) => {
    const same = board.map((kind, i) => (kind === board[a] ? i : -1)).filter((i) => i >= 0);
    return same.length === 2 || same.every((i) => isFree(layout, board, i));
  });
}

// Suggests a pair, preferring one that is known to lead to a cleared board.
export function findHint(layout, board, random = Math.random, attempts = 120) {
  const first = freePairs(layout, board);
  if (first.length === 0) return null;
  const safe = safePair(layout, board, first);
  if (safe) return safe;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let rest = board;
    let opening = null;
    for (let pairs = first; pairs.length > 0; pairs = freePairs(layout, rest)) {
      const pair = safePair(layout, rest, pairs) || pairs[Math.floor(random() * pairs.length)];
      opening = opening || pair;
      rest = take(rest, pair[0], pair[1]);
    }
    if (tilesLeft(rest) === 0) return opening;
  }
  return first[0];
}
