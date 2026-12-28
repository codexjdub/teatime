// The joystick. Pushed aside, it moves the piece one step, and then goes on, faster the further it
// is pushed. The thumb need not find it: wherever in `zone` it touches, the stick comes to it.

const REST = 12; // pixels a thumb may wander without moving anything
const REACH = 46; // the furthest push that counts
const HOLD_MS = 240; // before the second step
const SLOWEST_MS = 230; // from one step to the next
const FASTEST_MS = 75;

const within = (value, low, high) => Math.max(low, Math.min(value, high));

// Calls step('left') or step('right'). Gives a function that lets go of the stick.
export function makeStick(zone, stick, step) {
  const knob = stick.querySelector('.knob');
  let thumb = null; // the touch being followed, and where on the screen it does not push: { id, from }
  let way = '';
  let far = 0; // from 0 to 1
  let timer = 0;

  function goOn() {
    step(way);
    timer = setTimeout(goOn, SLOWEST_MS + (FASTEST_MS - SLOWEST_MS) * far);
  }

  function push(across) {
    const before = way;
    const strength = Math.abs(across);
    way = strength < REST ? '' : across < 0 ? 'left' : 'right';
    far = within((strength - REST) / (REACH - REST), 0, 1);
    const room = (stick.offsetWidth - knob.offsetWidth) / 2 - 3;
    knob.style.transform = `translateX(${(within(across, -REACH, REACH) / REACH) * room}px)`;
    if (way === before) return;
    clearTimeout(timer);
    if (!way) return;
    step(way);
    timer = setTimeout(goOn, HOLD_MS);
  }

  function follow(x) {
    // A thumb that goes too far takes the middle along, so that the way back is always short.
    thumb.from = within(thumb.from, x - REACH, x + REACH);
    push(x - thumb.from);
  }

  function letGo() {
    thumb = null;
    push(0);
    stick.style.transform = '';
    stick.classList.remove('held');
  }

  zone.addEventListener('pointerdown', (event) => {
    if (thumb) return;
    const { clientX: x, clientY: y } = event;
    const area = zone.getBoundingClientRect();
    const { left, top, width, height } = stick.getBoundingClientRect();
    const across = x - left - width / 2;
    const down = y - top - height / 2;
    const isOnStick = Math.abs(across) <= width / 2 && Math.abs(down) <= height / 2;
    if (!isOnStick) {
      const right = within(across, area.left - left, area.right - left - width);
      const below = within(down, area.top - top, area.bottom - top - height);
      stick.style.transform = `translate(${right}px, ${below}px)`;
    }
    // On an arrow it pushes at once, like a button.
    const isOnArrow = isOnStick && Math.abs(across) > knob.offsetWidth / 2;
    thumb = { id: event.pointerId, from: isOnArrow ? left + width / 2 : x };
    zone.setPointerCapture(event.pointerId);
    stick.classList.add('held');
    follow(x);
  });
  zone.addEventListener('pointermove', (event) => { if (thumb && thumb.id === event.pointerId) follow(event.clientX); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => zone.addEventListener(name, (event) => {
    if (thumb && thumb.id === event.pointerId) letGo();
  }));
  // Near the edge of the screen a push to the right would otherwise go back to the page before.
  zone.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  // Keyboards and screen readers send a click without a touch.
  stick.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', (event) => { if (event.detail === 0) step(button.dataset.action); });
  });
  return letGo;
}
