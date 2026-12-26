// Sounds for 俄羅斯方塊, made on the spot from tones and noise. The music is the
// folk song 茉莉花, plucked softly.

const MODES = ['music', 'effects', 'silent'];
const SCALE = { 1: 0, 2: 2, 3: 4, 5: 7, 6: 9 }; // the five notes of the song, in semitones
const pitch = (note, octave = 0) => 261.63 * 2 ** (SCALE[note] / 12 + octave);

// Each note is [note, octave, length], with lengths in half beats and eight to a bar.
const HIGH = 1;
const LOW = -1;
const OPENING = [[3, 0, 2], [3, 0, 1], [5, 0, 1], [6, 0, 1], [1, HIGH, 1], [1, HIGH, 1], [6, 0, 1], [5, 0, 2], [5, 0, 1], [6, 0, 1], [5, 0, 4]];
const SONG = [
  ...OPENING,
  ...OPENING,
  [5, 0, 2], [5, 0, 2], [5, 0, 2], [3, 0, 1], [5, 0, 1], [6, 0, 2], [6, 0, 2], [5, 0, 4],
  [3, 0, 2], [2, 0, 1], [3, 0, 1], [5, 0, 2], [3, 0, 1], [2, 0, 1], [1, 0, 2], [1, 0, 1], [2, 0, 1], [1, 0, 4],
  [3, 0, 1], [2, 0, 1], [1, 0, 1], [3, 0, 1], [2, 0, 3], [3, 0, 1], [5, 0, 1], [6, 0, 1], [1, HIGH, 2], [5, 0, 4],
  [2, 0, 2], [3, 0, 1], [5, 0, 1], [2, 0, 1], [3, 0, 1], [1, 0, 1], [6, LOW, 1], [5, LOW, 4], [6, LOW, 2], [1, 0, 2],
  [2, 0, 3], [3, 0, 1], [1, 0, 1], [2, 0, 1], [1, 0, 1], [6, LOW, 1], [5, LOW, 8],
];
const BASS = [[1, -1], [5, -2], [1, -1], [5, -2], [1, -1], [1, -1], [1, -1], [1, -1], [6, -2], [1, -1], [5, -2], [5, -2], [5, -2], [5, -2]]; // one per bar
const HALF_BEAT = 0.33; // seconds
const REST = 16; // half beats of quiet before the song starts again

// The song as a list of [when, frequency, volume], with `when` in half beats.
const score = [];
let songLength = 0;
SONG.forEach(([note, octave, length]) => {
  score.push([songLength, pitch(note, octave + 1), 0.085]);
  songLength += length;
});
BASS.forEach(([note, octave], bar) => {
  const root = pitch(note, octave + 1);
  [[0, root], [3, root * 1.5], [6, root * 2]].forEach(([when, frequency]) => score.push([bar * 8 + when, frequency, 0.05]));
});
score.sort((a, b) => a[0] - b[0]);

let audio = null;
let out;
let hiss;
let mode = 'music';
let musicTimer = 0;
let nextNote = 0;
let songStart = 0;

function setUp(context) {
  audio = context;
  out = audio.createGain();
  out.gain.value = 0.9;
  out.connect(audio.destination);
  hiss = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

// Browsers only let a touch or a key start sound, and may stop it again after a call.
function wake() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || mode === 'silent') return;
  if (!audio) setUp(new Audio());
  if (audio.state !== 'running') audio.resume().catch(() => {});
}

function fade(volume, start, length) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(out);
  return gain;
}

function tone(from, to, length, volume, type = 'sine', start = audio.currentTime) {
  const oscillator = audio.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  oscillator.connect(fade(volume, start, length));
  oscillator.start(start);
  oscillator.stop(start + length);
}

function puff(frequency, length, volume) {
  const start = audio.currentTime;
  const source = audio.createBufferSource();
  source.buffer = hiss;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  source.connect(filter);
  filter.connect(fade(volume, start, length));
  source.start(start);
  source.stop(start + length);
}

function pluck(frequency, volume, start) {
  tone(frequency, frequency, 1.3, volume, 'triangle', start);
  tone(frequency * 2, frequency * 2, 0.5, volume * 0.35, 'sine', start);
}

const EFFECTS = {
  move: () => tone(460, 380, 0.05, 0.12),
  turn: () => tone(560, 760, 0.08, 0.14, 'triangle'),
  land: () => { tone(170, 75, 0.17, 0.4); puff(500, 0.07, 0.22); },
  drop: () => { tone(150, 55, 0.24, 0.55); puff(900, 0.12, 0.3); },
  lines(count) {
    const run = [[1, 1], [3, 1], [5, 1], [1, 2], [3, 2], [5, 2], [1, 3]].slice(0, count < 4 ? count + 2 : 7);
    const now = audio.currentTime + 0.05;
    run.forEach(([note, octave], i) => pluck(pitch(note, octave), 0.2, now + i * 0.085));
    if (count === 4) [[1, 1], [3, 1], [5, 1], [1, 2]].forEach(([note, octave]) => pluck(pitch(note, octave), 0.16, now + 0.68));
  },
  over() {
    const now = audio.currentTime + 0.25;
    [[5, 0], [3, 0], [2, 0], [1, 0]].forEach(([note, octave], i) => pluck(pitch(note, octave + 1), 0.18, now + i * 0.28));
  },
};

export function playSound(name, detail) {
  if (mode !== 'silent' && audio && audio.state === 'running') EFFECTS[name](detail);
}

/* Music: notes are lined up a little ahead of time, so the tune stays steady. */

function lineUp() {
  if (!audio || audio.state !== 'running') return;
  const soon = audio.currentTime + 0.4;
  if (!songStart) songStart = audio.currentTime + 0.3 - score[nextNote][0] * HALF_BEAT;
  for (;;) {
    const [when, frequency, volume] = score[nextNote];
    const start = songStart + when * HALF_BEAT;
    if (start > soon) return;
    if (start > audio.currentTime - 0.05) pluck(frequency, volume, Math.max(start, audio.currentTime));
    nextNote++;
    if (nextNote === score.length) {
      nextNote = 0;
      songStart += (songLength + REST) * HALF_BEAT;
    }
  }
}

export function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = 0;
  songStart = 0; // carries on from the same note next time
}

export function startMusic() {
  if (mode !== 'music' || musicTimer) return;
  musicTimer = setInterval(lineUp, 100);
}

export const soundMode = () => mode;

export function setSoundMode(name) {
  mode = MODES.includes(name) ? name : MODES[0];
  if (mode !== 'music') stopMusic();
}

export const nextSoundMode = () => MODES[(MODES.indexOf(mode) + 1) % MODES.length];

['pointerup', 'touchend', 'click', 'keydown'].forEach((name) => window.addEventListener(name, wake, { passive: true }));
document.addEventListener('visibilitychange', () => { if (document.hidden && audio) audio.suspend().catch(() => {}); });
