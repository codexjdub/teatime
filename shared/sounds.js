// Soft wooden sounds for the number games, made on the spot from tones and noise, and the
// button that turns them on and off. One setting covers these games and the expert show.

import { load, save } from './storage.js';

const Audio = window.AudioContext || window.webkitAudioContext;
const button = document.getElementById('sound');

let isOn = load('sound') !== false;
let audio = null;
let out;
let hiss;

export const isSoundOn = () => isOn;

function setUp() {
  audio = new Audio();
  out = audio.createGain();
  out.gain.value = 0.9;
  out.connect(audio.destination);
  hiss = audio.createBuffer(1, audio.sampleRate / 10, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

// Browsers only let a touch or a key start sound, and may stop it again after a call.
function wake() {
  if (!Audio || !isOn) return Promise.resolve();
  if (!audio) setUp();
  return audio.state === 'running' ? Promise.resolve() : audio.resume().catch(() => {});
}

function fade(volume, start, length) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(out);
  return gain;
}

function tone(from, to, length, volume, start) {
  const oscillator = audio.createOscillator();
  oscillator.frequency.setValueAtTime(from, start);
  if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  oscillator.connect(fade(volume, start, length));
  oscillator.start(start);
  oscillator.stop(start + length);
}

function puff(type, frequency, length, volume, start) {
  const source = audio.createBufferSource();
  source.buffer = hiss;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = 1.2;
  source.connect(filter);
  filter.connect(fade(volume, start, length));
  source.start(start);
  source.stop(start + length);
}

// Tuned wood, for the chimes. The five notes of 茉莉花 from C, going up; `list` is [note, when].
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19];
function chime(list, volume, start) {
  list.forEach(([note, when]) => {
    const frequency = 523.26 * 2 ** (STEPS[note] / 12);
    tone(frequency, frequency, 0.42, volume * 1.5, start + when);
    tone(frequency * 3.9, frequency * 3.9, 0.07, volume * 0.35, start + when);
    puff('bandpass', 1400, 0.025, volume * 0.8, start + when);
  });
}

const SOUNDS = {
  place(start) {
    tone(820, 640, 0.07, 0.34, start);
    tone(2050, 1700, 0.03, 0.08, start);
    puff('bandpass', 1300, 0.03, 0.35, start);
  },
  wrong(start) {
    tone(210, 150, 0.16, 0.5, start);
    puff('lowpass', 420, 0.06, 0.3, start);
  },
  back(start) {
    tone(520, 400, 0.07, 0.24, start);
    puff('bandpass', 800, 0.03, 0.18, start);
  },
  note(start) {
    tone(1150, 1000, 0.035, 0.16, start);
    puff('bandpass', 2000, 0.015, 0.12, start);
  },
  right: (start) => chime([[2, 0], [3, 0.09], [5, 0.18]], 0.17, start),
  hint: (start) => chime([[0, 0], [1, 0.07], [2, 0.14], [3, 0.21], [4, 0.28], [5, 0.35]], 0.13, start),
  finish: (start) => chime([[0, 0], [2, 0.13], [3, 0.26], [5, 0.39], [3, 0.6], [5, 0.73], [7, 0.86], [8, 1.05], [0, 1.4], [3, 1.4], [5, 1.4], [7, 1.4]], 0.16, start),
};

// Plays one of SOUNDS, `wait` seconds from now.
export function playSound(name, wait = 0) {
  if (isOn && audio && audio.state === 'running') SOUNDS[name](audio.currentTime + 0.01 + wait);
}

// The sound of a move, and a chime after it if the move finished a sum, row, column or box.
export function playMove(name, hasFinished) {
  playSound(name);
  if (hasFinished) playSound('right', name === 'hint' ? 0.55 : 0.12);
}

function drawButton() {
  button.dataset.mode = isOn ? 'on' : 'off';
  button.setAttribute('aria-label', isOn ? '聲音：開' : '聲音：關');
}

button.addEventListener('click', () => {
  isOn = !isOn;
  save('sound', isOn);
  drawButton();
  if (isOn) wake().then(() => playSound('place'));
  else if (audio) audio.suspend().catch(() => {}); // cuts short anything still ringing
});
drawButton();

['pointerup', 'touchend', 'click', 'keydown'].forEach((name) => window.addEventListener(name, wake, { passive: true }));
document.addEventListener('visibilitychange', () => { if (document.hidden && audio) audio.suspend().catch(() => {}); });
