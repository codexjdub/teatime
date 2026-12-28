// The finished picture over the whole screen, to be enjoyed for as long as the player likes. A tap or
// the button looks closer and back again, two fingers do so by any amount, and one moves around.

const MOST = 4; // times as large as the whole picture
const NEAR = 2; // the same for the button, or more if that is needed to fill the screen
const GLIDE_MS = 600; // like the transition in jigsaw.css
const LEAVE_MS = 400;
const TAP_MOVE = 10; // pixels a finger may move and still tap
const TAP_AGAIN_MS = 350; // a second tap within this time belongs to the first

// Shows `image`, which glides there from `from`, its place on the screen until now. `words` are its
// name and its painter, if any. `fine` is a promise of the same picture in more detail, which takes
// its place once it is there, or of null. `leave` is what the button says that closes it. `done` is
// called while handling that touch; the picture then takes LEAVE_MS to go.
export function view({ image, from, words, fine, leave = '繼續', done }) {
  const viewer = document.createElement('div');
  viewer.className = 'viewer';
  viewer.tabIndex = -1;
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-label', words.join('，') || '砌好嘅相片');
  viewer.innerHTML = '<div class="sight"></div><div class="bar"><div class="words"></div>'
    + '<div><button type="button" class="closer"></button><button type="button" class="next"></button></div></div>';
  const sight = viewer.querySelector('.sight');
  const closer = viewer.querySelector('.closer');
  viewer.querySelector('.next').textContent = leave;
  words.forEach((word) => {
    viewer.querySelector('.words').appendChild(document.createElement('span')).textContent = word;
  });

  const ratio = image.naturalWidth / image.naturalHeight;
  const images = [];
  const fingers = new Map(); // where each of them is, from the middle of the screen
  let zoom = 1;
  let x = 0; // of the middle of the picture, from the middle of the screen
  let y = 0;
  let start = null; // of what may be a tap: { x, y }
  let lastTap = -Infinity;

  function hang(picture) {
    picture.alt = '';
    picture.draggable = false;
    images.push(picture);
    sight.appendChild(picture);
  }

  function put(width, left, top) {
    images.forEach(({ style }) => {
      style.width = `${width}px`;
      style.height = `${width / ratio}px`;
      style.transform = `translate(${left}px, ${top}px)`;
    });
  }

  const wholeWidth = () => Math.min(sight.clientWidth, sight.clientHeight * ratio);

  // Keeps the picture on the screen: no empty room beside it while there is more of it to see.
  function place() {
    closer.textContent = zoom > 1.01 ? '睇全幅' : '睇近啲'; // first, since the bar takes its height from it
    viewer.classList.toggle('near', zoom > 1.01);
    const { clientWidth, clientHeight } = sight;
    const width = wholeWidth() * zoom;
    const height = width / ratio;
    const mostX = Math.max(0, (width - clientWidth) / 2);
    const mostY = Math.max(0, (height - clientHeight) / 2);
    x = Math.max(-mostX, Math.min(mostX, x));
    y = Math.max(-mostY, Math.min(mostY, y));
    put(width, (clientWidth - width) / 2 + x, (clientHeight - height) / 2 + y);
  }

  // Changes the size, while what is at (atX, atY) stays there.
  function zoomTo(wanted, atX, atY) {
    const next = Math.max(1, Math.min(MOST, wanted));
    x = atX - (atX - x) * next / zoom;
    y = atY - (atY - y) * next / zoom;
    zoom = next;
  }

  function toggle(atX, atY) {
    const width = wholeWidth();
    const filling = Math.max(sight.clientWidth / width, sight.clientHeight * ratio / width);
    sight.classList.add('gliding');
    zoomTo(zoom > 1.01 ? 1 : Math.max(NEAR, filling), atX, atY);
    place();
  }

  const pointOf = (event) => {
    const { left, top, width, height } = sight.getBoundingClientRect();
    return { x: event.clientX - left - width / 2, y: event.clientY - top - height / 2 };
  };

  // The middle of the fingers, and how far apart they are
  function grip() {
    const points = Array.from(fingers.values());
    const last = points[points.length - 1];
    return {
      x: (points[0].x + last.x) / 2,
      y: (points[0].y + last.y) / 2,
      apart: Math.hypot(points[0].x - last.x, points[0].y - last.y),
    };
  }

  sight.addEventListener('pointerdown', (event) => {
    if (fingers.size === 2) return;
    const point = pointOf(event);
    sight.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, point);
    start = fingers.size === 1 ? point : null;
  });

  sight.addEventListener('pointermove', (event) => {
    if (!fingers.has(event.pointerId)) return;
    const point = pointOf(event);
    if (start && Math.hypot(point.x - start.x, point.y - start.y) <= TAP_MOVE) return;
    start = null;
    const before = grip();
    fingers.set(event.pointerId, point);
    const now = grip();
    sight.classList.remove('gliding');
    x += now.x - before.x;
    y += now.y - before.y;
    if (before.apart > 0) zoomTo(zoom * now.apart / before.apart, now.x, now.y);
    place();
  });

  function lift(event) {
    if (!fingers.delete(event.pointerId) || !start) return;
    const isAgain = event.timeStamp - lastTap < TAP_AGAIN_MS;
    if (event.type === 'pointerup' && !isAgain) {
      lastTap = event.timeStamp;
      toggle(start.x, start.y);
    }
    start = null;
  }
  sight.addEventListener('pointerup', lift);
  sight.addEventListener('pointercancel', lift);
  // Without this, the page itself would move or grow under the fingers.
  viewer.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });

  const turned = () => {
    sight.classList.remove('gliding');
    place();
  };
  window.addEventListener('resize', turned);

  closer.addEventListener('click', () => toggle(0, 0));
  viewer.querySelector('.next').addEventListener('click', () => {
    window.removeEventListener('resize', turned);
    viewer.inert = true;
    viewer.classList.add('leaving');
    done();
    setTimeout(() => viewer.remove(), LEAVE_MS); // so that tapping twice does not press what comes next
  }, { once: true });

  hang(image);
  document.getElementById('app').inert = true;
  document.body.appendChild(viewer);
  viewer.focus({ preventScroll: true });
  const { left, top } = sight.getBoundingClientRect();
  put(from.width, from.left - left, from.top - top);
  sight.getBoundingClientRect(); // the browser has to see it there for it to glide away from there
  sight.classList.add('gliding');
  place();

  const glide = new Promise((resolve) => setTimeout(resolve, GLIDE_MS));
  Promise.all([fine, glide]).then(([picture]) => {
    if (!picture) return;
    hang(picture); // above the other, so that nothing flashes
    place();
  }).catch(() => {}); // no connection: this one is good as well
}
