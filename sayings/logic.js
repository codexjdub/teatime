// The rules of 廣東俗語: which ten sayings make a round, and the answers to choose from.

import { LEVEL_NAMES } from '../shared/levels.js';
import { shuffled } from '../shared/shuffle.js';
import { ALIKE, COUPLETS, GAPS, RIDDLES } from './list.js';

export const ROUND = 10;
const CHOICES = 4;
const REST = 0.6; // the share of the sayings that rest after they were used

// `mix` is how many sayings of each rarity a round has. With `once`, a wrong choice ends the
// question; otherwise the player tries again.
export const LEVELS = {
  easy: { name: LEVEL_NAMES.easy, mix: { 1: 10 } },
  medium: { name: LEVEL_NAMES.medium, mix: { 1: 5, 2: 5 } },
  hard: { name: LEVEL_NAMES.hard, mix: { 2: 7, 3: 3 } },
  expert: { name: LEVEL_NAMES.expert, mix: { 2: 5, 3: 5 }, once: true },
};

// Every saying by its first words: { rarity, before, answer, after, wrong, kind, meaning, picture }.
// For a gap, `before` and `after` are what stands around it, and `wrong` the other choices. For
// the rest, `before` is the first half and `answer` the second.
export const SAYINGS = {};
[['riddle', RIDDLES], ['couplet', COUPLETS]].forEach(([kind, list]) => list.forEach(([rarity, before, answer, meaning, picture]) => {
  SAYINGS[before] = { kind, rarity, before, answer, after: '', meaning, picture };
}));
GAPS.forEach(([rarity, text, wrong, meaning, picture]) => {
  const [before, answer, after] = text.split(/[[\]]/);
  SAYINGS[before + answer + after] = { kind: 'gap', rarity, before, answer, after, wrong: wrong.split(' '), meaning, picture };
});

const suitsBoth = (a, b) => a === b || ALIKE.some((group) => group.includes(a) && group.includes(b));

// Wrong choices for a saying: the second halves of others of its kind, as long as the right one.
function wrongFor({ kind, answer, wrong }, random) {
  if (wrong) return wrong;
  const others = Object.values(SAYINGS).filter((other) => other.kind === kind && !suitsBoth(other.answer, answer)).map((other) => other.answer);
  const difference = (text) => Math.abs(text.length - answer.length);
  return shuffled([...new Set(others)], random).sort((a, b) => difference(a) - difference(b)).slice(0, CHOICES - 1);
}

// Ten questions: [{ saying, choices }]. `recent` lists sayings already used, the latest last.
export function makeRound(level, recent = [], random = Math.random) {
  const chosen = Object.entries(LEVELS[level].mix).flatMap(([rarity, count]) => {
    const all = Object.keys(SAYINGS).filter((saying) => SAYINGS[saying].rarity === Number(rarity));
    const resting = recent.filter((saying) => all.includes(saying)).slice(-Math.floor(all.length * REST));
    return shuffled(all.filter((saying) => !resting.includes(saying)), random).slice(0, count);
  });
  return shuffled(chosen, random).map((saying) => {
    const { answer } = SAYINGS[saying];
    return { saying, choices: shuffled([answer, ...wrongFor(SAYINGS[saying], random)], random) };
  });
}

// Whether a saved round can still be played, since the list may have changed.
export function isValidRound(round) {
  return Array.isArray(round) && round.length === ROUND && round.every((question) => question
    && Object.prototype.hasOwnProperty.call(SAYINGS, question.saying)
    && Array.isArray(question.choices) && new Set(question.choices).size === CHOICES
    && question.choices.every((choice) => typeof choice === 'string')
    && question.choices.includes(SAYINGS[question.saying].answer));
}
