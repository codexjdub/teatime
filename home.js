// The home page: the greeting, the birthday card, and the hidden way to set the birthday.

import { birthday, isCardDue, keepBirthday, thank } from './festivals/birthday.js';
import { greetingAt } from './greeting.js';
import { isOpen, say } from './shared/dialog.js';
import { LEVEL_NAMES } from './shared/levels.js';
import { highest } from './shared/records.js';
import { VERSION } from './shared/version.js';

const HOLD_MS = 2000;

const $ = (id) => document.getElementById(id);

// For a moment nothing can be pressed, so that tapping twice on the card does not open a game.
function rest() {
  $('app').inert = true;
  setTimeout(() => { $('app').inert = isOpen(); }, 400);
}

function greet() {
  const now = new Date();
  const { sky, words, ask } = greetingAt(now);
  $('sky').dataset.sky = sky;
  const level = highest(Object.keys(LEVEL_NAMES));
  if (level) {
    const rank = document.createElement('b');
    rank.className = 'rank';
    rank.textContent = LEVEL_NAMES[level];
    $('greeting').textContent = `${words}，`;
    $('greeting').append(rank, `！${ask}`);
  } else {
    $('greeting').textContent = `${words}！${ask}`;
  }
  if (isCardDue(now) && !isOpen()) {
    say({
      title: '生日快樂',
      text: '身體健康，笑口常開',
      buttons: [['多謝！', () => { thank(now); rest(); }]],
      hasStars: true,
      look: 'news birthday',
    });
  }
}

/* Setting the birthday */

function askBirthday() {
  const own = birthday();
  const date = document.createElement('div');
  date.className = 'date';
  date.innerHTML = '<select aria-label="月"></select>月<select aria-label="日"></select>日';
  const [month, day] = date.querySelectorAll('select');
  const fill = (select, last, chosen) => {
    select.textContent = '';
    for (let n = 1; n <= last; n++) select.add(new Option(n, n, false, n === chosen));
  };
  const fillDays = (chosen) => {
    const last = new Date(2028, Number(month.value), 0).getDate(); // a year with 29 February
    fill(day, last, Math.min(chosen, last));
  };
  fill(month, 12, own ? own.month : 1);
  fillDays(own ? own.day : 1);
  month.addEventListener('change', () => fillDays(Number(day.value)));

  const keep = () => {
    keepBirthday({ month: Number(month.value), day: Number(day.value) });
    say({ title: '記住咗！', text: `生日係 ${month.value} 月 ${day.value} 日`, buttons: [['好', greet]] });
  };
  const forget = () => {
    keepBirthday(null);
    greet();
  };
  const buttons = [['儲存', keep], ['取消', () => {}]];
  if (own) buttons.push(['刪除生日', forget]);
  say({ title: '生日係幾時？', text: '只會記喺呢部機', extra: date, buttons });
}

function listenForHold(element, action) {
  let timer = 0;
  const stop = () => clearTimeout(timer);
  element.addEventListener('pointerdown', () => {
    stop();
    timer = setTimeout(action, HOLD_MS);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => element.addEventListener(type, stop));
  element.addEventListener('contextmenu', (event) => event.preventDefault()); // a long touch opens it on some devices
}

/* Starting */

$('version').textContent = VERSION;
listenForHold($('version'), askBirthday);
greet();
document.addEventListener('visibilitychange', greet); // the page may stay open all day
window.addEventListener('pageshow', greet); // back from a game, perhaps with a higher rank
