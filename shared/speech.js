// Reads Cantonese aloud with the device's own voice, a little slower than people talk.

const SPEED = 0.8;
const synth = window.speechSynthesis;

let current = null; // what is being read; some browsers stop half-way if nothing holds on to it
let whenDone = null;

const isCantonese = ({ lang }) => /^(zh[-_]HK|yue)/i.test(lang);

function findVoice() {
  const voices = synth.getVoices().filter(isCantonese);
  return voices.find(({ localService }) => localService) || voices[0];
}

// False when none of the device's voices speaks Cantonese. An empty list proves nothing, as
// some devices only fill it later.
export const canRead = () => Boolean(synth) && (synth.getVoices().length === 0 || Boolean(findVoice()));

export function onVoices(changed) {
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', changed);
}

function finish() {
  const done = whenDone;
  current = null;
  whenDone = null;
  if (done) done();
}

export function stopReading() {
  if (!current) return;
  finish();
  synth.cancel();
}

// Reads `text`, and calls `done` when it ends or is cut short.
export function read(text, done) {
  stopReading();
  const words = new SpeechSynthesisUtterance(text);
  const voice = findVoice();
  words.lang = 'zh-HK';
  if (voice) words.voice = voice;
  words.rate = SPEED;
  words.onend = words.onerror = () => { if (current === words) finish(); };
  current = words;
  whenDone = done;
  synth.speak(words);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) stopReading(); });
window.addEventListener('pagehide', stopReading);
