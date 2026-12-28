// The home page: the greeting, the games that wait to be finished, the red packets of the New Year,
// the birthday card, and the hidden way to set the birthday.

import { begunLine } from './begun.js';
import { birthday, isCardDue, keepBirthday, thank } from './festivals/birthday.js';
import { showPacket, showWishes } from './festivals/opening.js';
import { WISHES, dayName, keepOpened, packetsOn } from './festivals/packets.js';
import { greetingAt } from './greeting.js';
import { isOpen, say } from './shared/dialog.js';
import { LEVEL_NAMES } from './shared/levels.js';
import { renew } from './shared/offline.js';
import { highest } from './shared/records.js';
import { VERSION } from './shared/version.js';

const HOLD_MS = 2000;

const $ = (id) => document.getElementById(id);

// For a moment nothing can be pressed, so that tapping twice on a card does not open a game.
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
  drawPackets(now);
  drawBegun();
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

/* The games that wait to be finished */

const abouts = new Map([...document.querySelectorAll('.game')].map((link) => [link.getAttribute('href').slice(0, -1), link.querySelector('.about')]));
const usual = new Map([...abouts].map(([game, about]) => [game, about.textContent]));

function drawBegun() {
  abouts.forEach((about, game) => {
    const line = begunLine(game);
    about.textContent = line || usual.get(game);
    about.classList.toggle('begun', Boolean(line));
  });
}

/* The red packets */

function drawPackets(now) {
  const packets = packetsOn(now);
  $('packets').hidden = !packets;
  if (!packets) return;
  const { today, waiting } = packets;
  const isDone = waiting.length === 0;
  const several = waiting.length > 1;
  $('packets').classList.toggle('opened', isDone);
  $('packets-title').textContent = isDone ? WISHES[today - 1][0] : several ? `有 ${waiting.length} 封利是等你開` : '今日嘅利是';
  $('packets-about').textContent = isDone
    ? (today === WISHES.length ? '十五封利是，全部開晒！' : '聽日再嚟開下一封')
    : several ? '撳一下打開' : `${dayName(today)}，撳一下打開`;
  if (document.fonts) document.fonts.load('30px Kai', WISHES[today - 1][0]).catch(() => {}); // ready before the first wish
}

// Opens the oldest packet that waits. When all are open it shows today's again, or every wish on
// the last day.
function openPacket() {
  const now = new Date();
  const thanked = () => {
    greet();
    rest();
  };
  const packets = packetsOn(now);
  if (!packets) { // the page stayed open until it was over
    greet();
    return;
  }
  const showAll = () => showWishes([['多謝！', thanked]]);
  const { today, waiting: [day] } = packets;
  if (!day && today === WISHES.length) {
    showAll();
    return;
  }
  if (day) keepOpened(now, day);
  const { isOpened, waiting } = packetsOn(now);
  const isLast = waiting.length === 0;
  const buttons = isLast ? [['多謝！', today === WISHES.length ? showAll : thanked]] : [['開下一封', openPacket], ['返回主頁', thanked]];
  showPacket(day || today, isOpened, buttons);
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

/* Starting and coming back */

function comeBack() {
  greet();
  if (!document.hidden && !isOpen()) renew();
}

$('version').textContent = VERSION;
listenForHold($('version'), askBirthday);
$('packets').addEventListener('click', openPacket);
greet();
document.addEventListener('visibilitychange', comeBack); // the page may stay open all day
window.addEventListener('pageshow', comeBack); // back from a game, perhaps with a higher rank
