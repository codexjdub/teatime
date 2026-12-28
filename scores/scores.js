// 我的成績: the best results of every game, with a cup for each level that was finished.

import { LEVEL_NAMES } from '../shared/levels.js';
import { PREFIXES, best, finished, timeText } from '../shared/records.js';

const PUZZLES = [
  { game: 'numbers', title: '數學填字', label: '最快', show: timeText },
  { game: 'sudoku', title: '數獨', label: '最快', show: timeText },
  { game: 'idioms', title: '成語填字', label: '最快', show: timeText },
  { game: 'sayings', title: '廣東俗語', label: '最佳', show: (count) => `${count} 題` },
  { game: 'riddles', title: '猜燈謎', label: '最佳', show: (count) => `${count} 個` },
  { game: 'jigsaw', title: '相片拼圖', label: '最快', show: timeText },
];

const STAR = '<path class="badge" d="M24 10.5l2.3 4.9 5.3.6-3.9 3.7 1 5.3-4.7-2.6-4.7 2.6 1-5.3-3.9-3.7 5.3-.6z"/>';

const cup = (level, isWon) => `<svg class="cup ${isWon ? level : 'missing'}" viewBox="0 0 48 48" aria-hidden="true">`
  + '<path fill="none" d="M13 12H6q0 11 9 13M35 12h7q0 11-9 13"/><path d="M12 7h24v11q0 13-12 13T12 18zM22 31h4v7h-4zM15 38h18v5H15z"/>'
  + `${isWon && level === 'expert' ? STAR : ''}</svg>`;

const heading = (game, title) => `<img class="art" src="../${game}/art.svg" alt=""><h2>${title}</h2>`;

const result = (value, show) => (value === null ? '<strong class="none">–</strong>' : `<strong>${show(value)}</strong>`);

function blocksCard() {
  const score = result(best('blocks'), (value) => value.toLocaleString('en'));
  return `<section class="card"><div class="top">${heading('blocks', '俄羅斯方塊')}<span class="label">最高分</span>${score}</div></section>`;
}

function puzzleCard({ game, title, label, show }) {
  const count = finished(game);
  const levels = Object.keys(LEVEL_NAMES).map((level) => {
    const value = best(PREFIXES[game] + level);
    return `<li>${cup(level, value !== null)}<span>${LEVEL_NAMES[level]}</span>${result(value, show)}</li>`;
  });
  return `<section class="card"><div class="top">${heading(game, title)}<span class="label">${label}</span>`
    + `${count ? `<span class="label">完成 ${count} 局</span>` : ''}</div><ul class="shelf">${levels.join('')}</ul></section>`;
}

function draw() {
  document.getElementById('cards').innerHTML = blocksCard() + PUZZLES.map(puzzleCard).join('');
}

draw();
window.addEventListener('pageshow', (event) => event.persisted && draw()); // back from a game
