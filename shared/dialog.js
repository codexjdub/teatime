// A message over the game. `buttons` is a list of [name, action]; `main` says which stands out,
// and `look` can add a class for a different look.

import { VERSION } from './version.js';

let overlay = null;

export const isOpen = () => overlay !== null;

export function close() {
  if (!overlay) return;
  overlay.remove();
  overlay = null;
  document.getElementById('app').inert = false;
}

export function say({ title, text = '', buttons, main = 0, look = '' }) {
  close();
  overlay = document.createElement('div');
  overlay.className = `overlay ${look}`;
  overlay.innerHTML = '<div class="note" role="dialog" aria-modal="true" aria-labelledby="note-title" tabindex="-1">'
    + '<h2 id="note-title"></h2><p></p><div class="note-buttons"></div><small class="version"></small></div>';
  overlay.querySelector('h2').textContent = title;
  overlay.querySelector('p').textContent = text;
  overlay.querySelector('p').hidden = !text;
  overlay.querySelector('.version').textContent = VERSION;
  buttons.forEach(([name, action], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    if (i === main) button.className = 'main';
    button.addEventListener('click', () => {
      close();
      action();
    });
    overlay.querySelector('.note-buttons').appendChild(button);
  });
  document.body.appendChild(overlay);
  document.getElementById('app').inert = true;
  overlay.firstChild.focus();
}

export const goHome = () => { window.location.href = '../'; };
