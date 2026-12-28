// Keeps two fingers from zooming the page, which left only a part of a game on the screen. The
// viewport line in every page and `touch-action` in the style sheets ask for the same, but Safari
// does not always do as they say.

const isZoomed = () => Boolean(window.visualViewport) && window.visualViewport.scale > 1.01;
const first = { capture: true, passive: false };

// If a page is zoomed all the same, two fingers must be able to bring it back, wherever they are.
function hold(event) {
  if (isZoomed()) event.stopImmediatePropagation(); // the games would hold it as well
  else if (event.cancelable) event.preventDefault();
}

['gesturestart', 'gesturechange'].forEach((name) => window.addEventListener(name, hold, first));
window.addEventListener('touchmove', (event) => { if (event.touches.length > 1) hold(event); }, first);
window.addEventListener('touchstart', (event) => { if (event.touches.length > 1 && isZoomed()) hold(event); }, first);

const mark = () => document.documentElement.classList.toggle('zoomed', isZoomed());
if (window.visualViewport) window.visualViewport.addEventListener('resize', mark);
mark();
