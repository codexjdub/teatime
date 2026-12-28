// A message over the game. `buttons` is a list of [name, action], or [name, action, note] for
// a small note on the button; `main` says which stands out. `ways` are more of them, side by side
// below the others, for ways out where the rest are choices. `best` is a line about the best
// result, `record` celebrates a new one, and `rank` announces a new rank in big letters; both have
// stars around them, and `hasStars` adds them to any other message. `picture` is an element to show
// above everything and `extra` one under the text, and `look` can add a class for a different look.

import { VERSION } from './version.js';

// Stars around the message: across and down as a share of it, and the size.
const STARS = [
  [4, 1, 84], [94, 3, 104], [52, -12, 60], [80, -16, 40], [14, -14, 46], [0, 50, 48], [101, 60, 58], [11, 107, 66],
  [70, 109, 44], [-14, 24, 56], [115, 32, 48], [-10, 84, 40], [113, 90, 72], [32, -30, 44], [68, -34, 66], [42, 124, 54],
];

let overlay = null;

export const isOpen = () => overlay !== null;

export function close() {
  if (!overlay) return;
  overlay.remove();
  overlay = null;
  document.getElementById('app').inert = false;
}

export function say({ title, text = '', buttons, ways = [], best = '', record = false, rank = '', hasStars = false, picture = null, extra = null, main = 0, look = '' }) {
  close();
  overlay = document.createElement('div');
  overlay.className = `overlay ${look}`;
  overlay.innerHTML = '<div class="stage"><div class="note" role="dialog" aria-modal="true" aria-labelledby="note-title" tabindex="-1">'
    + '<div class="record">新紀錄！</div><h2 id="note-title"></h2><p></p><strong class="new-rank"></strong><div class="best"></div>'
    + '<div class="note-buttons"></div><div class="note-ways"></div><small class="version"></small></div></div>';
  const note = overlay.querySelector('.note');
  overlay.querySelector('.record').hidden = !record;
  overlay.querySelector('h2').textContent = title;
  overlay.querySelector('p').textContent = text;
  overlay.querySelector('p').hidden = !text;
  overlay.querySelector('.new-rank').textContent = rank;
  overlay.querySelector('.new-rank').hidden = !rank;
  overlay.querySelector('.best').textContent = best;
  overlay.querySelector('.best').hidden = !best;
  if (picture) {
    note.classList.add('pictured');
    note.prepend(picture);
  }
  if (extra) overlay.querySelector('.best').before(extra);
  overlay.querySelector('.version').textContent = VERSION;
  // A touch that began before the message came must not press a button on it.
  const opened = performance.now();
  let touched = false;
  overlay.addEventListener('pointerdown', () => { touched = true; });
  const hasNotes = buttons.some((button) => button[2]);
  const add = (place, [name, action, small], isMain) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    if (isMain) button.className = 'main';
    if (hasNotes && small !== undefined) {
      button.classList.add('noted');
      button.appendChild(document.createElement('small')).textContent = small;
    }
    button.addEventListener('click', (event) => {
      const stray = event.detail !== 0 && !touched && performance.now() - opened < 1000; // 0 is a keyboard
      if (stray) return;
      close();
      action();
    });
    overlay.querySelector(place).appendChild(button);
  };
  buttons.forEach((button, i) => add('.note-buttons', button, i === main));
  ways.forEach((button) => add('.note-ways', button, false));
  if (record || rank || hasStars) {
    STARS.forEach(([across, down, size], i) => {
      const star = document.createElement('i');
      star.className = 'star';
      star.style.cssText = `left:${across}%;top:${down}%;width:${size}px;height:${size}px;margin:${-size / 2}px;animation-delay:${(i * 7) % 16 / 14}s`;
      note.appendChild(star);
    });
  }
  document.body.appendChild(overlay);
  document.getElementById('app').inert = true;
  note.focus({ preventScroll: true }); // it rises from below, and stars may stand outside the screen
}

// Shows a message a moment later, so that tapping twice does not press a button on it.
export function saySoon(message) {
  document.getElementById('app').inert = true;
  setTimeout(say, 400, message);
}

// Asks before a new game takes the place of one that has been begun.
export function askToGiveUp(goOn, begin) {
  saySoon({
    title: '放棄這一局？',
    text: '開始新局後，\n現在這一局就不能繼續。',
    buttons: [['繼續這一局', goOn], ['開始新局', begin]],
  });
}

export const goHome = () => { window.location.href = '../'; };
