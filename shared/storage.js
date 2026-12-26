// Remembers games on this device. Other projects share the web address, hence the prefix.

const PREFIX = 'teatime.';

export function save(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch (error) {
    // Private browsing or full storage: the game still works, it just is not remembered.
  }
}

export function load(name) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name));
  } catch (error) {
    return null;
  }
}
