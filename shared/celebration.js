// The show after an expert puzzle: gold squares, fireworks, lanterns and a dragon made of
// the solved numbers. Everything is drawn on one canvas, and the sound is made on the spot.

const FESTIVE = ['#ffd84d', '#ff5a4d', '#ff8fc7', '#7ee0ff', '#9dff8a', '#c79bff', '#ffffff'];
const GOLDS = ['#fff3b0', '#ffd84d', '#f7a928'];
const FONT = '"PingFang HK", "PingFang TC", "Noto Sans HK", "Noto Sans CJK HK", "Microsoft JhengHei", sans-serif';
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Numbers, characters and pieces of a picture fly about as gold tiles; signs do not.
const isTile = (text) => typeof text !== 'string' || /[\d\u4e00-\u9fff]/.test(text);
const clamp = (n) => Math.max(0, Math.min(1, n));
const easeIn = (n) => n * n * n;
const bounce = (n) => {
  const s = 1.9;
  const m = n - 1;
  return 1 + (s + 1) * m * m * m + s * m * m;
};

/* Sound: a small festival band made from tones and noise. */
function makeBand(context) {
  const out = context.createGain();
  out.gain.value = 0.85;
  const limit = context.createDynamicsCompressor();
  out.connect(limit);
  limit.connect(context.destination);
  const hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
  hiss.getChannelData(0).forEach((_, i, data) => {
    data[i] = Math.random() * 2 - 1;
  });
  const fade = (volume, start, length) => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(out);
    return gain;
  };
  const tone = (from, to, length, volume, type = 'sine', wait = 0) => {
    const start = context.currentTime + wait;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    osc.connect(fade(volume, start, length));
    osc.start(start);
    osc.stop(start + length);
  };
  const noise = (pitch, length, volume, wait = 0, kind = 'bandpass') => {
    const start = context.currentTime + wait;
    const source = context.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = kind;
    filter.frequency.value = pitch;
    source.connect(filter);
    filter.connect(fade(volume, start, length));
    source.start(start);
    source.stop(start + length);
  };
  return {
    out,
    chime: (step) =>
      tone(
        [523, 587, 659, 784, 880][step % 5] * 2 ** Math.floor(step / 5),
        [523, 587, 659, 784, 880][step % 5] * 2 ** Math.floor(step / 5),
        0.5,
        0.16,
        'triangle',
      ),
    rise: () => {
      tone(160, 1300, 1.5, 0.12, 'sawtooth');
      noise(1800, 1.5, 0.12);
    },
    gong: () => {
      [98, 147, 233, 311, 415, 587].forEach((f, i) => tone(f, f * 0.985, 3.4 - i * 0.35, 0.3 / (i + 1), 'sine'));
      noise(3500, 1.2, 0.14);
      tone(120, 40, 0.7, 0.8);
    },
    boom: () => {
      tone(130, 38, 0.5, 0.42);
      noise(700, 0.35, 0.3, 0, 'lowpass');
      for (let i = 0; i < 7; i++) noise(rand(3000, 6500), 0.05, 0.09, 0.25 + Math.random() * 0.6);
    },
    whistle: () => tone(500, 1700, 0.75, 0.035),
    drum: (strong, wait) => {
      tone(strong ? 150 : 190, strong ? 52 : 90, strong ? 0.32 : 0.16, strong ? 0.6 : 0.3, 'sine', wait);
      noise(400, 0.06, 0.18, wait, 'lowpass');
    },
    cymbal: (wait) => {
      noise(7200, 0.32, 0.13, wait, 'highpass');
      [2093, 2960].forEach((f) => tone(f, f, 0.22, 0.022, 'square', wait));
    },
    fanfare: () =>
      [
        [523, 0],
        [659, 0.16],
        [784, 0.32],
        [1047, 0.48],
        [880, 0.8],
        [1047, 0.96],
        [1319, 1.12],
      ].forEach(([f, t], i, all) => {
        const length = i === all.length - 1 ? 1.5 : 0.34;
        tone(f, f, length, 0.13, 'sawtooth', t);
        tone(f / 2, f / 2, length, 0.13, 'triangle', t);
      }),
  };
}

let audio = null;

// Call this while handling the winning touch: browsers only let a touch start sound.
export function prepareSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audio = audio || new Audio();
  const wake = () => {
    if (audio.state !== 'running') audio.resume().catch(() => {});
  };
  wake();
  window.addEventListener('touchend', wake, { once: true }); // for browsers that ignore pointerup
}

// `squares` is where the solved puzzle is on the screen: [{ x, y, size, text }], from the middle
// of each square; instead of a text it can have a canvas with a piece of a picture. `points` is
// the score out of 100. `title` stands in big letters, with `honour`, what the player is called,
// under it, and the four characters of `wish` hang on the lanterns. `onEnd` is called once, when the show is over or skipped; the lights go on behind
// the closing message until `stop` is called.
export function celebrate({
  squares, points = 100, title = points === 100 ? '全部答對！' : '真係犀利！', honour,
  wish = points === 100 ? '恭喜全對' : '恭喜恭喜', isSilent, onEnd,
}) {
  const stage = document.createElement('div');
  stage.className = 'party';
  const canvas = document.createElement('canvas');
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.textContent = '跳過';
  stage.append(canvas, skip);
  document.body.appendChild(stage);
  skip.focus();
  const pen = canvas.getContext('2d');
  const band = audio && !isSilent ? makeBand(audio) : null;
  const play = (name, ...rest) => {
    if (band && audio.state === 'running') band[name](...rest);
  };
  let W;
  let H;
  let sharpness = 2; // lowered when the device cannot keep up
  const measure = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    const density = Math.min(window.devicePixelRatio || 1, W * H > 600000 ? 1.5 : 2, sharpness);
    canvas.width = W * density;
    canvas.height = H * density;
    pen.setTransform(density, 0, 0, density, 0, 0);
  };
  measure();
  window.addEventListener('resize', measure);

  const sparks = [];
  const rockets = [];
  const papers = [];
  const rings = [];
  const lanterns = [];
  const middle = () => ({ x: W / 2, y: H * 0.36 });
  const titleSize = () => Math.min(W * 0.165, H * 0.17, 140);
  let time = 0;
  let last = performance.now();
  let frame = 0;
  let over = false;
  let endedAt = Infinity;
  let slowness = 0;
  let titleAt = Infinity;
  let dragon = null;
  let rain = 0;
  let shake = 0;

  /* Sparks: with drag, a spark travels exactly speed ÷ drag, so shapes can be aimed. */
  const spark = (x, y, dx, dy, colour, { drag = 2.6, life = 1.6, size = 3.4, fall = 60, hold = 0 } = {}) => {
    if (sparks.length < 1700)
      sparks.push({ x, y, vx: dx * drag, vy: dy * drag, drag, life, age: 0, colour, size, fall, hold });
  };
  const SHAPES = {
    ball: (n) => {
      const a = Math.random() * 6.283;
      const r = Math.sqrt(Math.random());
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
    ring: (n, all) => {
      const a = (n / all) * 6.283;
      const r = n % 3 ? 1 : 0.55;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
    heart: (n, all) => {
      const a = (n / all) * 6.283;
      return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
    },
    star: (n, all) => {
      const p = (n / all) * 10;
      const k = Math.floor(p);
      const f = p - k;
      const at = (i) => {
        const r = i % 2 ? 0.42 : 1;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
      };
      const [a, b] = [at(k), at(k + 1)];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    },
    willow: () => {
      const a = Math.random() * 6.283;
      const r = 0.5 + Math.random() * 0.5;
      return [Math.cos(a) * r, Math.sin(a) * r - 0.2];
    },
  };
  const burst = (x, y, shape = pick(Object.keys(SHAPES)), reach = Math.min(W, H) * rand(0.2, 0.32)) => {
    const willow = shape === 'willow';
    const count = shape === 'ball' ? 110 : 84;
    const colours = willow ? GOLDS : [pick(FESTIVE), pick(FESTIVE)];
    for (let n = 0; n < count; n++) {
      const [dx, dy] = SHAPES[shape](n, count);
      spark(
        x,
        y,
        dx * reach,
        dy * reach,
        colours[n % colours.length],
        willow
          ? { life: 2.6, fall: 95, drag: 1.9, size: 2.8 }
          : { life: rand(1.2, 1.9), hold: shape === 'ball' ? 0 : 0.7 },
      );
    }
    rings.push({ x, y, age: 0, reach: reach * 0.8, colour: colours[0], life: 0.5 });
    play('boom');
  };
  const launch = (x = rand(0.12, 0.88) * W, y = rand(0.1, 0.5) * H, shape) => {
    rockets.push({
      x: x + rand(-40, 40),
      y: H + 10,
      tx: x,
      ty: y,
      age: 0,
      life: rand(0.7, 0.95),
      shape,
      colour: pick(GOLDS),
    });
    play('whistle');
  };
  // Fireworks that spell something.
  const write = (text, x, y, width, colours) => {
    const sheet = document.createElement('canvas');
    sheet.width = 44 * text.length;
    sheet.height = 48;
    const ink = sheet.getContext('2d', { willReadFrequently: true });
    ink.font = `900 42px ${FONT}`;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillText(text, sheet.width / 2, 25);
    const { data } = ink.getImageData(0, 0, sheet.width, sheet.height);
    for (let j = 0; j < sheet.height; j += 2)
      for (let i = 0; i < sheet.width; i += 2) {
        if (data[(j * sheet.width + i) * 4 + 3] > 120) {
          spark(x, y, (i / sheet.width - 0.5) * width, ((j - 24) / sheet.width) * width, pick(colours), {
            drag: 5,
            life: rand(2.5, 3.1),
            hold: 1.9,
            size: Math.max(2.2, width / 190),
            fall: 130,
          });
        }
      }
    play('boom');
  };
  const paper = (x, y, vx, vy, kind = Math.random() < 0.22 ? 'coin' : 'paper', text) => {
    if (papers.length < 260)
      papers.push({
        x,
        y,
        vx,
        vy,
        kind,
        text,
        turn: rand(0, 6),
        spin: rand(3, 9),
        lean: rand(-3, 3),
        colour: pick(FESTIVE),
        size: kind === 'number' ? rand(24, 38) : rand(9, 16),
      });
  };
  const cannon = (side) => {
    for (let i = 0; i < 38; i++) paper(side < 0 ? 0 : W, H * 0.86, -side * rand(150, 640), -rand(380, 960));
    play('boom');
  };

  /* Drawing pieces */
  const box = (x, y, w, h, r) => {
    pen.beginPath();
    if (pen.roundRect) pen.roundRect(x, y, w, h, r);
    else pen.rect(x, y, w, h);
  };
  function goldTile(x, y, size, text, angle = 0, squash = 1, shine = 0) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.scale(squash, 1);
    const fill = pen.createLinearGradient(0, -size / 2, 0, size / 2);
    fill.addColorStop(0, '#fff6c4');
    fill.addColorStop(0.45, shine ? '#fff0a0' : '#ffd451');
    fill.addColorStop(1, '#ee9b1c');
    pen.fillStyle = fill;
    box(-size / 2, -size / 2, size, size, size * 0.16);
    pen.fill();
    pen.strokeStyle = '#b8640f';
    pen.lineWidth = Math.max(1, size * 0.04);
    pen.stroke();
    if (typeof text === 'string') {
      pen.fillStyle = '#9c1f12';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.font = `700 ${size * (text.length > 2 ? 0.42 : 0.56)}px ${/\d/.test(text) ? 'Arial, sans-serif' : FONT}`;
      pen.fillText(text, 0, size * 0.04);
    } else pen.drawImage(text, -size * 0.42, -size * 0.42, size * 0.84, size * 0.84);
    pen.restore();
  }
  function drawHead(x, y, angle, s, beat) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.scale(s, Math.abs(angle) > Math.PI / 2 ? -s : s);
    pen.lineJoin = pen.lineCap = 'round';
    // mane
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.62 + i * 0.095);
      const reach = 74 + (i % 2) * 17 + Math.sin(beat * 7 + i) * 6;
      pen.fillStyle = i % 2 ? '#ff8a1f' : '#e3261b';
      pen.beginPath();
      pen.moveTo(Math.cos(a - 0.17) * 34 - 8, Math.sin(a - 0.17) * 34);
      pen.quadraticCurveTo(Math.cos(a) * 52 - 8, Math.sin(a) * 52 - 9, Math.cos(a) * reach - 8, Math.sin(a) * reach);
      pen.quadraticCurveTo(
        Math.cos(a) * 42 - 8,
        Math.sin(a) * 42 + 9,
        Math.cos(a + 0.17) * 34 - 8,
        Math.sin(a + 0.17) * 34,
      );
      pen.fill();
    }
    const jaw = 0.2 + Math.abs(Math.sin(beat * 4)) * 0.24;
    // lower jaw, with tongue and beard
    pen.save();
    pen.rotate(jaw);
    pen.fillStyle = '#c21f16';
    pen.beginPath();
    pen.moveTo(4, 10);
    pen.quadraticCurveTo(44, 12, 72, 17);
    pen.quadraticCurveTo(50, 40, 6, 33);
    pen.fill();
    pen.fillStyle = '#ffb52e';
    pen.beginPath();
    pen.moveTo(0, 18);
    pen.quadraticCurveTo(46, 25, 73, 17);
    pen.quadraticCurveTo(54, 46, 0, 38);
    pen.fill();
    pen.fillStyle = '#ff7d9a';
    pen.beginPath();
    pen.moveTo(14, 15);
    pen.quadraticCurveTo(48, 10, 64, 18);
    pen.quadraticCurveTo(44, 24, 14, 22);
    pen.fill();
    pen.fillStyle = '#fff8e0';
    for (const i of [24, 36, 48, 60]) {
      pen.beginPath();
      pen.moveTo(i - 4, 18);
      pen.lineTo(i, 8);
      pen.lineTo(i + 4, 18);
      pen.fill();
    }
    pen.strokeStyle = '#e3261b';
    pen.lineWidth = 5;
    for (const i of [16, 28, 40]) {
      pen.beginPath();
      pen.moveTo(i, 38);
      pen.quadraticCurveTo(i - 8, 54, i - 16 + Math.sin(beat * 6 + i) * 6, 66);
      pen.stroke();
    }
    pen.restore();
    // head
    const skin = pen.createLinearGradient(0, -40, 0, 26);
    skin.addColorStop(0, '#fff0a0');
    skin.addColorStop(0.5, '#ffc83a');
    skin.addColorStop(1, '#ee8f16');
    pen.fillStyle = skin;
    pen.strokeStyle = '#a84a0c';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(-34, 24);
    pen.quadraticCurveTo(-46, -24, -8, -38);
    pen.quadraticCurveTo(20, -44, 34, -20);
    pen.quadraticCurveTo(58, -24, 82, -15);
    pen.quadraticCurveTo(98, -4, 86, 9);
    pen.quadraticCurveTo(46, 14, 10, 17);
    pen.quadraticCurveTo(-8, 34, -34, 24);
    pen.closePath();
    pen.fill();
    pen.stroke();
    pen.fillStyle = '#fff8e0';
    for (const i of [30, 44, 58, 74]) {
      pen.beginPath();
      pen.moveTo(i - 5, 11);
      pen.lineTo(i, 23);
      pen.lineTo(i + 5, 10);
      pen.fill();
    }
    pen.fillStyle = '#e3261b';
    pen.beginPath();
    pen.ellipse(82, -9, 9, 7, 0.3, 0, 6.3);
    pen.fill();
    pen.fillStyle = '#5c0d08';
    pen.beginPath();
    pen.ellipse(84, -8, 4, 3, 0.3, 0, 6.3);
    pen.fill();
    // horns
    pen.strokeStyle = '#a84a0c';
    pen.lineWidth = 11;
    const horn = () => {
      pen.beginPath();
      pen.moveTo(-6, -34);
      pen.quadraticCurveTo(-16, -62, -46, -74);
      pen.moveTo(-18, -57);
      pen.quadraticCurveTo(-14, -72, -20, -84);
      pen.stroke();
    };
    horn();
    pen.strokeStyle = '#fff3c9';
    pen.lineWidth = 6;
    horn();
    // eye and brow
    pen.fillStyle = '#fff';
    pen.strokeStyle = '#a84a0c';
    pen.lineWidth = 2.5;
    pen.beginPath();
    pen.arc(14, -20, 13, 0, 6.3);
    pen.fill();
    pen.stroke();
    pen.fillStyle = '#1b1b1b';
    pen.beginPath();
    pen.arc(18, -19, 7, 0, 6.3);
    pen.fill();
    pen.fillStyle = '#fff';
    pen.beginPath();
    pen.arc(20.5, -22, 2.6, 0, 6.3);
    pen.fill();
    pen.strokeStyle = '#e3261b';
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(-4, -33);
    pen.quadraticCurveTo(14, -45, 31, -31);
    pen.stroke();
    // whiskers
    pen.strokeStyle = '#ffde6b';
    pen.lineWidth = 4;
    for (const d of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(80, -4);
      pen.bezierCurveTo(
        112,
        -14 * d,
        96,
        32 * d + Math.sin(beat * 5) * 9,
        58 - d * 8,
        46 * d + Math.sin(beat * 5 + d) * 12,
      );
      pen.stroke();
    }
    pen.restore();
  }

  /* The dragon chases a pearl along a looping path. Its body is the solved numbers. */
  function startDragon() {
    const body = squares
      .filter(({ text }) => isTile(text))
      .slice(0, 24)
      .map(({ text }) => text);
    dragon = { age: 0, body, trail: [], size: Math.max(27, Math.min(W * 0.075, H * 0.06, 54)) };
    play('cymbal', 0);
  }
  const path = (t) => {
    const p = t * 0.92 - 0.42;
    const enter = Math.max(0, 1 - t / 1.6) ** 2; // comes in from beyond the left edge
    const leave = Math.max(0, t - 9.4) ** 2; // and flies out past the right one
    return {
      x: W / 2 - Math.cos(p) * (W * 0.39 + enter * (W * 0.14 + 200)) + leave * 260,
      y: H * 0.47 + Math.sin(p * 2.1) * H * 0.27,
    };
  };
  function moveDragon(dt) {
    dragon.age += dt;
    const head = path(dragon.age);
    const before = dragon.trail[0];
    if (!before || Math.hypot(head.x - before.x, head.y - before.y) > 2) dragon.trail.unshift(head);
    if (dragon.trail.length > 1400) dragon.trail.pop();
    if (Math.random() < 0.7)
      spark(head.x + rand(-20, 20), head.y + rand(-20, 20), rand(-30, 30), rand(-10, 50), pick(GOLDS), {
        life: 0.9,
        size: 3,
      });
    if (dragon.age > 14.5) dragon = null;
  }
  function drawDragon() {
    const { trail, body, size, age } = dragon;
    if (trail.length < 3) return;
    const ahead = path(age + 0.42);
    const glow = pen.createRadialGradient(ahead.x, ahead.y, 2, ahead.x, ahead.y, size * 1.7);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.3, '#ffe37a');
    glow.addColorStop(1, 'rgba(255,150,30,0)');
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(ahead.x, ahead.y, size * 1.7, 0, 6.3);
    pen.fill();
    pen.fillStyle = '#d2261c';
    pen.font = `900 ${size * 0.62}px Arial`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(String(points), ahead.x, ahead.y);
    const spots = [];
    let walked = 0;
    let need = size * 1.15;
    for (let i = 1; i < trail.length && spots.length < body.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      walked += Math.hypot(a.x - b.x, a.y - b.y);
      if (walked >= need) {
        spots.push({ x: b.x, y: b.y, angle: Math.atan2(a.y - b.y, a.x - b.x) });
        need += size * 0.93;
      }
    }
    for (let i = spots.length - 1; i >= 0; i--) {
      const { x, y, angle } = spots[i];
      const s = size * (1 - (i / body.length) * 0.42);
      const up = Math.abs(angle) > Math.PI / 2 ? 1 : -1;
      pen.save();
      pen.translate(x, y);
      pen.rotate(angle);
      pen.fillStyle = i % 2 ? '#e3261b' : '#ff8a1f';
      pen.beginPath();
      pen.moveTo(-s * 0.42, up * s * 0.44);
      pen.quadraticCurveTo(-s * 0.5, up * s * 0.95, -s * 0.72, up * s * 1.02);
      pen.quadraticCurveTo(s * 0.2, up * s * 0.9, s * 0.42, up * s * 0.44);
      pen.fill();
      if (i % 6 === 3) {
        pen.strokeStyle = '#ee9b1c';
        pen.lineWidth = s * 0.2;
        pen.lineCap = 'round';
        const k = Math.sin(age * 9 + i) * s * 0.25;
        pen.beginPath();
        pen.moveTo(0, -up * s * 0.4);
        pen.lineTo(-s * 0.2 + k, -up * s * 0.95);
        pen.lineTo(s * 0.18 + k, -up * s * 1.08);
        pen.stroke();
      }
      pen.restore();
      if (i === body.length - 1) {
        pen.save();
        pen.translate(x, y);
        pen.rotate(angle);
        ['#e3261b', '#ffb52e', '#ff6a1f'].forEach((c, n) => {
          pen.fillStyle = c;
          pen.beginPath();
          pen.moveTo(0, -s * 0.4);
          pen.quadraticCurveTo(
            -s * 1.2,
            (n - 1) * s * 1.1,
            -s * 2.1,
            (n - 1) * s * 1.2 + Math.sin(age * 8 + n) * s * 0.3,
          );
          pen.quadraticCurveTo(-s, (n - 1) * s * 0.5 + s * 0.3, 0, s * 0.4);
          pen.fill();
        });
        pen.restore();
      }
      goldTile(x, y, s, body[i], up === 1 ? angle + Math.PI : angle);
    }
    const head = trail[0];
    const behind = trail[Math.min(6, trail.length - 1)];
    drawHead(head.x, head.y, Math.atan2(head.y - behind.y, head.x - behind.x), size / 36, age);
  }

  function drawTitle(t) {
    const size = titleSize();
    const { x, y } = middle();
    pen.save();
    pen.font = `900 ${size}px ${FONT}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    // slow rays of light behind the title
    pen.globalAlpha = clamp(t) * 0.17;
    pen.fillStyle = '#ffd84d';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283 + t * 0.16;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(a) * W * 1.3, y + Math.sin(a) * W * 1.3);
      pen.lineTo(x + Math.cos(a + 0.2) * W * 1.3, y + Math.sin(a + 0.2) * W * 1.3);
      pen.fill();
    }
    pen.globalAlpha = 1;
    [...title].forEach((letter, i) => {
      const n = clamp((t - i * 0.11) / 0.5);
      if (n <= 0) return;
      const grow = bounce(n) * (1 + Math.sin(t * 3 - i * 0.7) * 0.025);
      pen.save();
      pen.translate(
        x + (i - (title.length - 1) / 2) * size * 1.02,
        y + (1 - n) * -H * 0.3 + Math.sin(t * 2.4 - i * 0.6) * size * 0.05,
      );
      pen.scale(grow, grow);
      pen.lineJoin = 'round';
      pen.strokeStyle = '#7d0f0a';
      pen.lineWidth = size * 0.2;
      pen.strokeText(letter, 0, size * 0.05);
      pen.strokeStyle = '#e3261b';
      pen.lineWidth = size * 0.13;
      pen.strokeText(letter, 0, 0);
      const gold = pen.createLinearGradient(0, -size / 2, 0, size / 2);
      const sweep = (t * 0.45 + i * 0.12) % 1;
      gold.addColorStop(0, '#fff6c4');
      gold.addColorStop(0.5, '#ffc93a');
      gold.addColorStop(1, '#f08c12');
      pen.fillStyle = gold;
      pen.fillText(letter, 0, 0);
      pen.globalAlpha = Math.max(0, 1 - Math.abs(sweep - 0.2) * 9) * 0.8;
      pen.fillStyle = '#fff';
      pen.fillText(letter, 0, 0);
      pen.restore();
    });
    const sub = clamp((t - 0.9) / 0.4);
    if (sub > 0) {
      const s = size * 0.42;
      pen.globalAlpha = sub;
      pen.fillStyle = '#d2261c';
      box(x - s * 2.9, y + size * 0.82, s * 5.8, s * 1.55, s * 0.78);
      pen.fill();
      pen.strokeStyle = '#ffd84d';
      pen.lineWidth = 3;
      pen.stroke();
      pen.fillStyle = '#fff3b0';
      pen.font = `900 ${s}px ${FONT}`;
      pen.fillText(honour, x, y + size * 0.82 + s * 0.8);
    }
    pen.restore();
  }

  function drawLantern(l) {
    const s = l.size;
    const sway = Math.sin(time * 1.3 + l.phase) * 0.09;
    pen.save();
    pen.translate(W * l.across, l.y);
    pen.rotate(sway);
    const glow = pen.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 1.8);
    glow.addColorStop(0, 'rgba(255,140,50,.55)');
    glow.addColorStop(1, 'rgba(255,90,30,0)');
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(0, 0, s * 1.8, 0, 6.3);
    pen.fill();
    const skin = pen.createRadialGradient(0, 0, s * 0.1, 0, 0, s);
    skin.addColorStop(0, '#ff8a4a');
    skin.addColorStop(1, '#cf1d14');
    pen.fillStyle = skin;
    pen.beginPath();
    pen.ellipse(0, 0, s, s * 0.82, 0, 0, 6.3);
    pen.fill();
    pen.strokeStyle = 'rgba(255,216,77,.55)';
    pen.lineWidth = 2;
    for (const k of [0.35, 0.72]) {
      pen.beginPath();
      pen.ellipse(0, 0, s * k, s * 0.82, 0, 0, 6.3);
      pen.stroke();
    }
    pen.fillStyle = '#ffd84d';
    pen.fillRect(-s * 0.42, -s * 0.94, s * 0.84, s * 0.17);
    pen.fillRect(-s * 0.42, s * 0.77, s * 0.84, s * 0.17);
    pen.fillRect(-2, s * 0.94, 4, s * 0.6);
    pen.fillStyle = '#fff3b0';
    pen.font = `900 ${s * 0.95}px ${FONT}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(l.text, 0, s * 0.03);
    pen.restore();
  }

  /* The opening: the grid turns gold, then its squares spiral into the middle. */
  const from = squares[squares.length - 1];
  const furthest = Math.max(...squares.map((q) => Math.hypot(q.x - from.x, q.y - from.y))) || 1;
  const GATHER = 1.7;
  const BANG = 3.1;
  let chimed = 0;
  function drawOpening() {
    const goal = middle();
    squares.forEach((q, i) => {
      const flip = clamp((time - (Math.hypot(q.x - from.x, q.y - from.y) / furthest) * 0.95) / 0.32);
      if (flip <= 0) return;
      const pull = clamp((time - GATHER - (i % 7) * 0.05) / (BANG - GATHER - 0.32));
      const k = easeIn(pull);
      const dx = q.x - goal.x;
      const dy = q.y - goal.y;
      const reach = Math.hypot(dx, dy) * (1 - k);
      const a = Math.atan2(dy, dx) + k * 6.5;
      const hop = Math.sin(flip * Math.PI) * q.size * 0.35;
      goldTile(
        goal.x + Math.cos(a) * reach,
        goal.y + Math.sin(a) * reach - hop,
        q.size * (1 - k * 0.55) * (1 + Math.sin(flip * Math.PI) * 0.25),
        q.text,
        k * 9,
        Math.max(0.06, Math.cos(((1 - flip) * Math.PI) / 2)),
        flip < 1,
      );
      if (pull > 0 && pull < 1 && Math.random() < 0.16)
        spark(goal.x + Math.cos(a) * reach, goal.y + Math.sin(a) * reach, rand(-14, 14), rand(-14, 14), pick(GOLDS), {
          life: 0.6,
          size: 2.6,
        });
    });
    if (time > GATHER) {
      const n = clamp((time - GATHER) / (BANG - GATHER));
      const r = 20 + n * n * Math.min(W, H) * 0.2;
      const orb = pen.createRadialGradient(goal.x, goal.y, 1, goal.x, goal.y, r);
      orb.addColorStop(0, `rgba(255,255,235,${n})`);
      orb.addColorStop(0.35, `rgba(255,216,77,${n * 0.8})`);
      orb.addColorStop(1, 'rgba(255,140,20,0)');
      pen.fillStyle = orb;
      pen.beginPath();
      pen.arc(goal.x, goal.y, r, 0, 6.3);
      pen.fill();
    }
    while (chimed < 10 && time > chimed * 0.115) play('chime', chimed++);
  }

  const events = [];
  const at = (when, run) => events.push({ when, run });
  at(GATHER, () => play('rise'));
  at(BANG, () => {
    const { x, y } = middle();
    const reach = Math.max(W, H) * 0.55;
    shake = 1;
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * 6.283;
      const r = Math.sqrt(Math.random()) * reach;
      spark(x, y, Math.cos(a) * r, Math.sin(a) * r, pick(i % 3 ? GOLDS : FESTIVE), {
        life: rand(1.2, 2.4),
        size: 3.2,
        drag: 3,
      });
    }
    for (let i = 0; i < 3; i++) rings.push({ x, y, age: -i * 0.13, reach, colour: GOLDS[i], life: 1 });
    squares.forEach((q) => {
      if (isTile(q.text)) paper(x, y, rand(-520, 520), rand(-760, 120), 'number', q.text);
    });
    titleAt = time + 0.12;
    rain = 1;
    play('gong');
  });
  at(BANG + 0.26, () => play('fanfare'));
  const cannons = (when) =>
    at(when, () => {
      cannon(-1);
      cannon(1);
    });
  cannons(BANG + 1);
  const END = 16.5;
  for (let t = BANG + 1.2; t < END - 0.6; t += 0.52) at(t, () => launch());
  at(5.6, () => write(`${points}分`, W / 2, H * 0.68, Math.min(W * 0.72, 560), GOLDS));
  at(END - 3.4, () => write('叻叻叻', W / 2, H * 0.68, Math.min(W * 0.8, 620), ['#ff5a4d', '#ff8fc7', '#ffd84d']));
  ['heart', 'star', 'ring', 'heart', 'willow', 'ball', 'star'].forEach((shape, i) => {
    at(END - 1.5 + i * 0.09, () => launch(W * (0.1 + i * 0.133), H * (0.16 + (i % 2) * 0.14), shape));
  });
  const DRAGON = 5.2;
  at(DRAGON, startDragon);
  for (let bar = 0; bar < 10; bar++) {
    at(DRAGON + bar * 1.04, () => {
      [0, 0.26, 0.39, 0.52, 0.78].forEach((wait, i) => play('drum', i === 0 || i === 3, wait));
      play('cymbal', 0.26);
      play('cymbal', 0.78);
    });
  }
  at(DRAGON + 1.5, () => {
    const size = Math.min(W * 0.075, 52);
    [...wish].forEach((text, i) => {
      lanterns.push({
        text,
        size,
        across: [0.12, 0.37, 0.63, 0.88][i],
        y: H + 80 + i * 45,
        phase: i * 1.7,
        lower: i % 3 ? 0 : size * 0.7,
      });
    });
  });
  cannons(END - 0.9);
  events.sort((a, b) => a.when - b.when);
  const finish = () => {
    if (endedAt < Infinity) return;
    endedAt = time;
    skip.remove();
    onEnd();
  };

  function tick(now) {
    if (over) return;
    const passed = (now - last) / 1000;
    const dt = Math.min(0.05, passed);
    last = now;
    time += dt;
    slowness += (Math.min(passed, 0.1) - slowness) * 0.03;
    if (slowness > 0.03 && sharpness > 1) {
      sharpness = 1;
      measure();
    }
    while (events.length && events[0].when <= time) events.shift().run();
    if (time > END) finish();
    const encore = time > endedAt && time < Math.max(endedAt, END) + 10;
    if (encore && Math.random() < dt * 0.8) launch(undefined, rand(0.06, 0.32) * H);
    pen.clearRect(0, 0, W, H);
    const night = clamp((time - 1) / 1.6);
    const sky = pen.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `rgba(10,12,44,${night * 0.97})`);
    sky.addColorStop(1, `rgba(70,16,52,${night * 0.95})`);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, W, H);
    pen.save();
    if (shake > 0) {
      pen.translate(rand(-9, 9) * shake, rand(-9, 9) * shake);
      shake -= dt * 1.7;
    }
    if (time < BANG) drawOpening();
    if (time > titleAt) drawTitle(time - titleAt);
    lanterns.forEach((l) => {
      const stop = H * (W > 560 ? 0.12 : 0.1) + l.lower;
      l.y += (stop - l.y) * Math.min(1, dt * 0.75);
      drawLantern(l);
    });
    pen.globalCompositeOperation = 'lighter';
    pen.lineCap = 'round';
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      const n = clamp(r.age / r.life);
      if (n >= 1) {
        rings.splice(i, 1);
        continue;
      }
      if (r.age > 0) {
        pen.globalAlpha = (1 - n) * 0.6;
        pen.strokeStyle = r.colour;
        pen.lineWidth = 9 * (1 - n) + 1;
        pen.beginPath();
        pen.arc(r.x, r.y, r.reach * (1 - (1 - n) ** 3), 0, 6.3);
        pen.stroke();
      }
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.age += dt;
      const n = clamp(r.age / r.life);
      const k = 1 - (1 - n) ** 2;
      r.x += (r.tx - r.x) * dt * 2;
      const y = H + 10 + (r.ty - H - 10) * k;
      pen.globalAlpha = 1;
      pen.strokeStyle = r.colour;
      pen.lineWidth = 3.5;
      pen.beginPath();
      pen.moveTo(r.x, y);
      pen.lineTo(r.x, y + 26 * (1 - n) + 6);
      pen.stroke();
      spark(r.x, y, rand(-9, 9), rand(6, 34), '#f7a928', { life: 0.5, size: 1.8 });
      if (n >= 1) {
        rockets.splice(i, 1);
        burst(r.x, r.ty, r.shape);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age >= s.life) {
        sparks[i] = sparks[sparks.length - 1];
        sparks.pop();
        continue;
      }
      const slow = Math.exp(-s.drag * dt);
      s.vx *= slow;
      s.vy *= slow;
      if (s.age > s.hold) s.vy += s.fall * dt * s.drag * 0.5;
      const ox = s.x;
      const oy = s.y;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const left = 1 - s.age / s.life;
      pen.globalAlpha = Math.min(1, left * 1.9) * (left < 0.35 ? rand(0.5, 1) : 1);
      pen.strokeStyle = s.colour;
      pen.lineWidth = s.size;
      pen.beginPath();
      pen.moveTo(ox - s.vx * 0.022, oy - s.vy * 0.022);
      pen.lineTo(s.x + 0.1, s.y);
      pen.stroke();
    }
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = 'source-over';
    if (dragon) {
      moveDragon(dt);
      if (dragon) drawDragon();
    }
    if (rain && Math.random() < dt * (time > endedAt ? 9 : 24)) paper(rand(0, W), -20, rand(-40, 40), rand(40, 140));
    for (let i = papers.length - 1; i >= 0; i--) {
      const p = papers[i];
      p.vy += 520 * dt;
      const cap = p.kind === 'paper' ? 150 : 300;
      if (p.vy > cap) p.vy += (cap - p.vy) * Math.min(1, dt * 5);
      p.vx *= 1 - dt * 0.9;
      p.x += (p.vx + Math.sin(time * 2 + p.turn) * 22) * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      if (p.y > H + 50) {
        papers.splice(i, 1);
        continue;
      }
      if (p.kind === 'number') {
        goldTile(p.x, p.y, p.size, p.text, p.turn * 0.4 * Math.sign(p.lean));
        continue;
      }
      pen.save();
      pen.translate(p.x, p.y);
      pen.rotate(p.lean + p.turn * 0.2);
      if (p.kind === 'coin') {
        pen.scale(Math.cos(p.turn) || 0.05, 1);
        pen.fillStyle = '#ffc93a';
        pen.beginPath();
        pen.arc(0, 0, p.size, 0, 6.3);
        pen.fill();
        pen.strokeStyle = '#b8640f';
        pen.lineWidth = 2;
        pen.stroke();
        pen.fillStyle = '#7a2a0a';
        pen.fillRect(-p.size * 0.28, -p.size * 0.28, p.size * 0.56, p.size * 0.56);
      } else {
        pen.scale(1, Math.cos(p.turn));
        pen.fillStyle = p.colour;
        pen.fillRect(-p.size * 0.4, -p.size * 0.7, p.size * 0.8, p.size * 1.4);
      }
      pen.restore();
    }
    pen.restore();
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  skip.addEventListener('click', finish);
  // Ignore the first second, so a stray tap after the last number does not skip the show.
  // It has to be a finished tap (a click), or the same tap would also press the closing message.
  const began = performance.now();
  canvas.addEventListener('click', () => {
    if (performance.now() - began > 1000) finish();
  });
  // Drawing stops by itself while the page is hidden; the sound has to be told.
  const hush = () => {
    if (band) (document.hidden ? audio.suspend() : audio.resume()).catch(() => {});
  };
  document.addEventListener('visibilitychange', hush);
  return {
    stop() {
      over = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      document.removeEventListener('visibilitychange', hush);
      stage.remove();
      if (band) band.out.disconnect();
      if (audio) audio.suspend().catch(() => {});
    },
  };
}
