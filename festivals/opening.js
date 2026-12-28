// What is seen when a red packet is opened: its wish slides out among gold coins.

import { say } from '../shared/dialog.js';
import { WISHES, dayName, shortName } from './packets.js';

function make(name, ...inside) {
  const element = document.createElement('div');
  element.className = name;
  element.append(...inside);
  return element;
}

// Throws coins from the middle of the screen to places all around, clear of everything to read.
function throwCoins() {
  const overlay = document.querySelector('.overlay');
  const taken = [...overlay.querySelectorAll('h2, .packet, .packet-row, .wishes, button, .version')].map((element) => element.getBoundingClientRect());
  const { innerWidth: width, innerHeight: height } = window;
  const coins = make('coins');
  const most = Math.min(170, Math.round(width * height / 4800));
  for (let i = 0; i < most; i++) {
    const [across, down] = [Math.random() * width, Math.random() * height];
    const size = (width < 600 ? 20 : 27) + Math.random() * 20;
    const near = size / 2 + 5;
    if (taken.some(({ left, right, top, bottom }) => across > left - near && across < right + near && down > top - near && down < bottom + near)) continue;
    const coin = document.createElement('i');
    const turn = Math.round(Math.random() * 68);
    coin.style.cssText = `left:${across / width * 100}%;top:${down / height * 100}%;width:${size}px;height:${size}px;margin:${-size / 2}px;`
      + `--x:${width / 2 - across}px;--y:${height * 0.45 - down}px;--lean:${Math.round(Math.random() * 180)}deg;--turn:${turn}deg;--spin:${turn + 720}deg;`
      + `animation-delay:${0.35 + Math.random() * 0.3}s`;
    coins.appendChild(coin);
  }
  overlay.prepend(coins);
}

// The packet of `day`; `isOpened` tells about all of them. `buttons` are those of a message.
export function showPacket(day, isOpened, buttons) {
  const [wish, line] = WISHES[day - 1];
  const front = new Image();
  front.src = 'festivals/packet-open.svg';
  front.alt = '';
  const row = make('packet-row', ...isOpened.map((open) => make(open ? 'opened' : '')));
  row.setAttribute('aria-hidden', 'true');
  const extra = document.createDocumentFragment();
  extra.append(make('packet', make('wish', make('wish-words', wish), line), front), row);
  say({ title: `${dayName(day)}嘅利是`, extra, buttons, look: 'packets one' });
  throwCoins();
}

// Every wish together, once all the packets are open.
export function showWishes(buttons) {
  const cards = WISHES.map(([wish], i) => make('wish', shortName(i + 1), make('wish-words', wish)));
  say({ title: '十五封利是，全部開晒！', extra: make('wishes', ...cards), buttons, look: 'packets' });
  throwCoins();
}
