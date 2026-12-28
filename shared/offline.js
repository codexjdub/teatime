// Lets every page open at once, also without a connection, after the first visit: sw.js keeps them.
const kept = 'serviceWorker' in navigator
  ? navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => null)
  : Promise.resolve(null);

// Changes to a new version that was fetched in the meantime, or else looks for one. Only for the
// home page: a game must not be interrupted.
export async function renew() {
  const registration = await kept;
  if (!registration) return;
  if (!registration.waiting) {
    registration.update().catch(() => {}); // no connection
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  registration.waiting.postMessage('take over');
}
