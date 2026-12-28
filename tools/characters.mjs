// Prints every character that the brush font needs, for fonts/characters.txt; see README.md.

import { WISHES } from '../festivals/packets.js';
import { IDIOMS } from '../idioms/list.js';
import { RIDDLES } from '../riddles/logic.js';
import { SAYINGS } from '../sayings/logic.js';

const wishes = WISHES.map(([wish]) => wish);
const sayings = Object.values(SAYINGS).flatMap(({ before, answer, after, wrong = [] }) => [before, answer, after, ...wrong]);
const riddles = Object.entries(RIDDLES).flatMap(([riddle, { answer, others }]) => [riddle, answer, ...others]);
process.stdout.write([...new Set([...wishes, ...Object.keys(IDIOMS), ...sayings, ...riddles].join(''))].sort().join(''));
