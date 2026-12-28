// The joystick. Pushed aside, it moves the piece one step, and then goes on, faster the further it
// is pushed; pushed down, it lowers the piece in the same way. The thumb need not find it: wherever
// in `zone` it touches, the stick comes to it.

const REST = 12; // pixels a thumb may wander aside without moving anything
const REST_DOWN = 18; // and down
const REACH = 46; // the furthest push that counts
const HOLD_MS = 240; // before the second step
const SLOWEST_MS = 230; // from one step to the next
const FASTEST_MS = 75;

const within = (value, low, high) => Math.max(low, Math.min(value, high));

// Calls step('left'), step('right') or step('lower').
export function makeStick(zone, stick, step) {
  const knob = stick.querySelector('.knob');
  let thumb = null; // the touch being followed, and where on the screen it does not push: { id, x, y }
  let way = '';
  let far = 0; // from 0 to 1
  let timer = 0;

  function goOn() {
    timer = setTimeout(goOn, SLOWEST_MS + (FASTEST_MS - SLOWEST_MS) * far);
    step(way);
  }

  // A thumb that pushes aside easily slips down a little, so a push down must be a clear one.
  function wayOf(across, down) {
    if (down >= REST_DOWN && down > Math.abs(across) * (way === 'lower' ? 1 : 1.5)) return 'lower';
    if (Math.abs(across) < REST) return '';
    return across < 0 ? 'left' : 'right';
  }

  function push(across, down) {
    const before = way;
    way = wayOf(across, down);
    const isDown = way === 'lower';
    far = isDown ? (down - REST_DOWN) / (REACH - REST_DOWN) : within((Math.abs(across) - REST) / (REACH - REST), 0, 1);
    const room = (size) => (size - knob.offsetWidth) / 2 - 3;
    const right = isDown ? 0 : (across / REACH) * room(stick.offsetWidth);
    const below = isDown ? (down / REACH) * room(stick.offsetHeight) : 0;
    knob.style.transform = `translate(${right}px, ${below}px)`;
    if (way === before) return;
    clearTimeout(timer);
    if (!way) return;
    timer = setTimeout(goOn, HOLD_MS);
    step(way);
  }

  function follow({ clientX: x, clientY: y }) {
    // A thumb that goes too far takes the middle along, so that the way back is always short.
    thumb.x = within(thumb.x, x - REACH, x + REACH);
    thumb.y = Math.max(thumb.y, y - REACH);
    push(x - thumb.x, y - thumb.y);
  }

  function letGo() {
    thumb = null;
    push(0, 0);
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
    const isOnArrow = isOnStick && Math.max(Math.abs(across), down) > knob.offsetWidth / 2;
    thumb = isOnArrow ? { id: event.pointerId, x: x - across, y: y - down } : { id: event.pointerId, x, y };
    zone.setPointerCapture(event.pointerId);
    stick.classList.add('held');
    follow(event);
  });
  zone.addEventListener('pointermove', (event) => { if (thumb && thumb.id === event.pointerId) follow(event); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => zone.addEventListener(name, (event) => {
    if (thumb && thumb.id === event.pointerId) letGo();
  }));
  // Near the edge of the screen a push to the right would otherwise go back to the page before.
  zone.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  // Keyboards and screen readers send a click without a touch.
  stick.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', (event) => { if (event.detail === 0) step(button.dataset.action); });
  });
  return {
    letGo,
    // A new piece must not rush down as well: that needs a new push.
    newPiece() { if (way === 'lower') clearTimeout(timer); },
  };
}
