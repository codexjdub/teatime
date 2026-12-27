// Prints every character that the brush font needs, for fonts/characters.txt; see README.md.

import { IDIOMS } from '../idioms/list.js';
import { SAYINGS } from '../sayings/logic.js';

const sayings = Object.values(SAYINGS).flatMap(({ before, answer, after, wrong = [] }) => [before, answer, after, ...wrong]);
process.stdout.write([...new Set([...Object.keys(IDIOMS), ...sayings].join(''))].sort().join(''));
