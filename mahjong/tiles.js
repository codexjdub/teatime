// Tile drawings and names. Every face is drawn on a 48 x 64 canvas.

export const TILE_WIDTH = 48;
export const TILE_HEIGHT = 64;

const RED = '#c2272d';
const GREEN = '#1d7f4c';
const BLUE = '#1f4f94';
const DIGITS = '一二三四五六七八九';
const HONOURS = ['東風', '南風', '西風', '北風', '紅中', '發財', '白板'];
const TREAT_NAMES = ['奶茶', '蛋撻', '菠蘿包', '茶壺'];

const character = (text, y, size, colour) =>
  `<text x="24" y="${y}" font-size="${size}" text-anchor="middle" fill="${colour}">${text}</text>`;

const circle = (x, y, r, colour) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/>` +
  `<circle cx="${x}" cy="${y}" r="${r * 0.58}" fill="#fffdf7"/>` +
  `<circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="${colour}"/>`;

const stick = (x, y, colour, height = 16, turn = 0) =>
  `<g fill="${colour}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}>` +
  `<rect x="${x - 3}" y="${y - height / 2}" width="6" height="${height}" rx="3"/>` +
  `<rect x="${x - 4.2}" y="${y - 1.2}" width="8.4" height="2.4" rx="1.2"/></g>`;

const line = (xs, y, ...rest) => xs.map((x) => [x, y, ...rest]);

const CIRCLES = [
  [[24, 32, 17, RED]],
  [[24, 18, 10.5, GREEN], [24, 46, 10.5, BLUE]],
  [[11, 14, 8, BLUE], [24, 32, 8, RED], [37, 50, 8, GREEN]],
  [[14, 18, 9, BLUE], [34, 18, 9, GREEN], [14, 46, 9, GREEN], [34, 46, 9, BLUE]],
  [[12, 14, 8, BLUE], [36, 14, 8, GREEN], [24, 32, 8, RED], [12, 50, 8, GREEN], [36, 50, 8, BLUE]],
  [...line([14, 34], 13, 7.5, GREEN), ...line([14, 34], 33, 7.5, RED), ...line([14, 34], 51, 7.5, RED)],
  [[10, 10, 6, GREEN], [24, 16, 6, GREEN], [38, 22, 6, GREEN], ...line([15, 33], 38, 6.4, RED), ...line([15, 33], 53, 6.4, RED)],
  [10, 25, 39, 54].flatMap((y) => line([14, 34], y, 6.4, BLUE)),
  [...line([10, 24, 38], 13, 6.2, GREEN), ...line([10, 24, 38], 32, 6.2, RED), ...line([10, 24, 38], 51, 6.2, BLUE)],
];

// 一索 is traditionally a bird.
const BIRD =
  `<path d="M25 38Q41 40 43 57Q30 55 22 45Z" fill="${GREEN}"/><path d="M22 42Q32 48 34 60Q23 56 17 46Z" fill="${BLUE}"/>` +
  `<path d="M12 19Q9 45 24 46Q37 44 31 30Q26 25 25 18Z" fill="${GREEN}"/><circle cx="18" cy="16" r="9" fill="${RED}"/>` +
  `<path d="M10 14L2 18L10 20Z" fill="#e8a020"/><circle cx="16" cy="14" r="2" fill="#fff"/>` +
  `<path d="M18 31Q27 30 29 39Q21 42 18 31Z" fill="#8fd0a8"/><path d="M20 46V56M25 46V54" stroke="#e8a020" stroke-width="2.4"/>`;

const STICKS = [
  null,
  [[24, 18, GREEN, 21], [24, 46, BLUE, 21]],
  [[24, 18, RED, 20], [14, 46, GREEN, 20], [34, 46, BLUE, 20]],
  [[14, 18, GREEN, 20], [34, 18, BLUE, 20], [14, 46, BLUE, 20], [34, 46, GREEN, 20]],
  [[12, 17, GREEN, 18], [36, 17, BLUE, 18], [24, 32, RED, 18], [12, 47, BLUE, 18], [36, 47, GREEN, 18]],
  [...line([11, 24, 37], 18, GREEN, 20), ...line([11, 24, 37], 46, BLUE, 20)],
  [[24, 12, RED, 14], ...line([11, 24, 37], 32, GREEN, 14), ...line([11, 24, 37], 51, BLUE, 14)],
  [
    [8, 18, GREEN, 21], [18.5, 18, GREEN, 19, 28], [29.5, 18, GREEN, 19, -28], [40, 18, GREEN, 21],
    [8, 46, BLUE, 21], [18.5, 46, BLUE, 19, -28], [29.5, 46, BLUE, 19, 28], [40, 46, BLUE, 21],
  ],
  [...line([11], 13, RED, 14), ...line([24], 13, BLUE, 14), ...line([37], 13, GREEN, 14),
    ...line([11], 32, RED, 14), ...line([24], 32, BLUE, 14), ...line([37], 32, GREEN, 14),
    ...line([11], 51, RED, 14), ...line([24], 51, BLUE, 14), ...line([37], 51, GREEN, 14)],
];

const HONOUR_FACES = [
  ...['東', '南', '西', '北'].map((wind) => character(wind, 45, 37, BLUE)),
  character('中', 46, 40, RED),
  character('發', 45, 38, GREEN),
  `<rect x="9" y="11" width="30" height="42" rx="3" fill="none" stroke="${BLUE}" stroke-width="4"/>` +
    `<rect x="15" y="17" width="18" height="30" fill="none" stroke="${BLUE}" stroke-width="1.5"/>`,
];

const TREAT_FACES = [
  // 奶茶
  '<path d="M9 22H33L31 50q-1 4-5 4H16q-4 0-5-4Z" fill="#c98448"/><path d="M8.5 17H33.5L33 24H9Z" fill="#ecd3b0"/>' +
    '<path d="M8 14H34L31.500 50q-1 5-6 5H16.500q-5 0-6-5Z" fill="none" stroke="#7a4a26" stroke-width="2.4"/>' +
    '<path d="M33 24q10-1 9 8q-1 9-10.500 9" fill="none" stroke="#7a4a26" stroke-width="3"/>',
  // 蛋撻
  '<path d="M5 31L11 47q1 3 4 3H33q3 0 4-3L43 31Z" fill="#d99a4e"/>' +
    '<path d="M13 33l3 16M21 34l1 16M28 34l-1 16M36 33l-3 16" stroke="#b27530" stroke-width="2"/>' +
    '<ellipse cx="24" cy="30" rx="20" ry="9" fill="#e8b264"/><ellipse cx="24" cy="29" rx="15.5" ry="6.200" fill="#ffd440"/>' +
    '<ellipse cx="19" cy="27.5" rx="5" ry="1.7" fill="#fff0a8"/>',
  // 菠蘿包
  '<path d="M4 43Q4 17 24 17T44 43Q44 50 36 50H12Q4 50 4 43Z" fill="#d98a3a"/>' +
    '<path d="M6 37Q8 17 24 17T42 37Q24 44 6 37Z" fill="#f4bf4f"/>' +
    '<path d="M12 24L31 40M20 18L39 34M36 24L17 40M28 18L9 34" stroke="#c77f2a" stroke-width="1.8"/>',
  // 茶壺
  '<path d="M35 30q9-4 10-9" stroke="#c8443c" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<path d="M11 27q-9-1-8 8q1 8 11 9" stroke="#c8443c" stroke-width="3.5" fill="none"/>' +
    '<ellipse cx="23" cy="37" rx="16" ry="14" fill="#c8443c"/><path d="M13 25q10-7 20 0z" fill="#8f2b26"/>' +
    '<circle cx="23" cy="19" r="3.2" fill="#8f2b26"/>',
];

export function face(kind) {
  const n = Number(kind[1]) - 1;
  switch (kind[0]) {
    case 'm': return character(DIGITS[n], 28, 25, BLUE) + character('萬', 56, 27, RED);
    case 'p': return CIRCLES[n].map((args) => circle(...args)).join('');
    case 's': return n === 0 ? BIRD : STICKS[n].map((args) => stick(...args)).join('');
    case 'z': return HONOUR_FACES[n];
    default: return TREAT_FACES[n];
  }
}

// The name read out by screen readers.
export function label(kind) {
  const n = Number(kind[1]) - 1;
  switch (kind[0]) {
    case 'm': return `${DIGITS[n]}萬`;
    case 'p': return `${DIGITS[n]}筒`;
    case 's': return `${DIGITS[n]}索`;
    case 'z': return HONOURS[n];
    default: return TREAT_NAMES[n];
  }
}

const body = (name, y) => `<rect class="${name}" y="${y}" width="${TILE_WIDTH}" height="${TILE_HEIGHT}" rx="7"/>`;

export function tileSvg(kind) {
  return `<svg class="tile-art" viewBox="0 0 ${TILE_WIDTH} ${TILE_HEIGHT}" aria-hidden="true">` +
    `<rect class="tile-shadow" x="5" y="8" width="${TILE_WIDTH}" height="${TILE_HEIGHT}" rx="7"/>` +
    `${body('tile-back', 6)}${body('tile-edge', 2.5)}${body('tile-face', 0)}${face(kind)}${body('tile-shade', 0)}</svg>`;
}
