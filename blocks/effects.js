// The sparkles when rows clear. This only draws: the game itself has already moved on, and
// the piece in play can still be moved meanwhile.

const GLOW = 0.36; // seconds the full rows shine like gold before they turn into sparkles
const FALL = 0.26; // seconds the rows above then take to come down
const DARK = [0, 0.38, 0.44, 0.5, 0.56]; // how dark the board gets for each number of rows, so that the sparkles gleam
const POINTS = 1.1; // seconds the points float up

const rand = (from, to) => from + Math.random() * (to - from);
const clamp = (n) => Math.max(0, Math.min(1, n));

// One glint, drawn once and then stamped: a soft halo, long thin rays and a white heart.
function makeGlint(halo, ray) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d');
  pen.translate(64, 64);
  const glow = pen.createRadialGradient(0, 0, 0, 0, 0, 46);
  glow.addColorStop(0, `rgba(${halo}, 0.85)`);
  glow.addColorStop(0.3, `rgba(${halo}, 0.32)`);
  glow.addColorStop(1, `rgba(${halo}, 0)`);
  pen.fillStyle = glow;
  pen.fillRect(-64, -64, 128, 128);
  const star = (reach, waist, colour) => {
    pen.fillStyle = colour;
    pen.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const length = i % 2 ? waist : reach;
      pen.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
    }
    pen.closePath();
    pen.fill();
  };
  star(60, 7, ray);
  star(42, 5, '#fff');
  pen.rotate(Math.PI / 4);
  star(24, 4, '#fff');
  return canvas;
}

// `canvas` lies over the whole play area.
export function makeEffects(canvas) {
  const glints = [makeGlint('255, 196, 40', '#ffd84d'), makeGlint('255, 224, 130', '#fff3b0'), makeGlint('150, 205, 255', '#cfe6ff')];
  let pen;
  let width = 0;
  let height = 0;
  let place = { left: 0, top: 0, cell: 24, columns: 10, rows: 20 };
  let show = null; // { rows, points, age, burst }
  let sparkles = [];

  const sparkle = (x, y, reach, size, wait = 0) => {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(0.15, 1) * reach;
    sparkles.push({
      x, y, size, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - reach * 0.25,
      glint: glints[Math.floor(rand(0, glints.length))], age: -wait, life: rand(0.55, 1.15), phase: rand(0, 6), turn: rand(-0.5, 0.5),
    });
  };

  function burst() {
    const { left, top, cell, columns } = place;
    const count = show.rows.length;
    show.rows.forEach((y) => {
      for (let x = 0; x < columns; x++) {
        for (let i = 0; i < 3; i++) {
          sparkle(left + (x + rand(0, 1)) * cell, top + (y + rand(0, 1)) * cell, cell * 5, cell * rand(0.6, 1.7));
        }
      }
    });
    // More rows leave more and bigger glints twinkling across the board.
    for (let i = 0; i < count * count * 3; i++) {
      sparkle(left + rand(0, columns) * cell, top + rand(place.rows * 0.25, place.rows) * cell, cell * 0.6, cell * rand(1.2, 1.8 + count * 0.45), rand(0, 0.25 * count));
    }
  }

  function drawDark() {
    const { left, top, cell, columns, rows } = place;
    const end = 1.05 + show.rows.length * 0.2;
    const dark = Math.min(clamp(show.age / 0.14), clamp((end - show.age) / 0.5)) * DARK[show.rows.length];
    if (dark <= 0) return;
    pen.fillStyle = `rgba(22, 18, 72, ${dark})`;
    pen.fillRect(left, top, columns * cell, rows * cell);
  }

  // The full rows as bars of polished gold, with a light running across them.
  function drawGold() {
    const { left, top, cell, columns } = place;
    const wide = columns * cell;
    const come = clamp(show.age / 0.1);
    const light = left - cell * 3 + (wide + cell * 6) * clamp((show.age - 0.04) / (GLOW - 0.06));
    show.rows.forEach((row) => {
      const y = top + row * cell;
      pen.globalAlpha = come;
      const gold = pen.createLinearGradient(0, y, 0, y + cell);
      gold.addColorStop(0, '#fff2b8');
      gold.addColorStop(0.32, '#ffd24a');
      gold.addColorStop(0.55, '#e79a14');
      gold.addColorStop(1, '#ffdf7a');
      pen.fillStyle = gold;
      pen.fillRect(left, y, wide, cell);
      const shine = pen.createLinearGradient(light - cell * 2.4, 0, light + cell * 2.4, cell * 1.6);
      shine.addColorStop(0, 'rgba(255, 255, 255, 0)');
      shine.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = shine;
      pen.fillRect(left, y, wide, cell);
      const size = cell * 3.2;
      if (light > left && light < left + wide) pen.drawImage(glints[1], light - size / 2, y + cell / 2 - size / 2, size, size);
    });
    pen.globalAlpha = 1;
  }

  function drawSparkles(passed) {
    sparkles.forEach((s) => { s.age += passed; });
    sparkles = sparkles.filter((s) => s.age < s.life);
    pen.globalCompositeOperation = 'lighter';
    sparkles.forEach((s) => {
      if (s.age < 0) return;
      const n = s.age / s.life;
      const far = 1 - (1 - n) ** 3; // quick at first, then drifting
      const twinkle = 0.55 + 0.45 * Math.sin(s.phase + s.age * 17);
      const size = s.size * 2 * twinkle * Math.min(1, n * 8, (1 - n) * 2.5);
      if (size < 1) return;
      pen.save();
      pen.translate(s.x + s.dx * far, s.y + s.dy * far + 26 * n * n);
      pen.rotate(s.turn);
      pen.drawImage(s.glint, -size / 2, -size / 2, size, size);
      pen.restore();
    });
    pen.globalCompositeOperation = 'source-over';
  }

  function drawPoints() {
    const { left, top, cell, columns } = place;
    const age = show.age - GLOW;
    if (age < 0 || age > POINTS) return;
    const y = Math.max(top + cell * 3, top + (show.rows[0] - 1.2) * cell) - age * cell * 1.6;
    pen.globalAlpha = clamp((POINTS - age) / 0.3);
    pen.font = `800 ${cell * 1.35}px Arial, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    pen.lineWidth = cell * 0.32;
    pen.strokeStyle = '#7a3d00';
    pen.strokeText(`+${show.points}`, left + (columns * cell) / 2, y);
    pen.fillStyle = '#ffe27a';
    pen.fillText(`+${show.points}`, left + (columns * cell) / 2, y);
    pen.globalAlpha = 1;
  }

  return {
    // `where` is the board inside the play area: { left, top, cell, columns, rows }.
    layOut(playWidth, playHeight, where) {
      width = playWidth;
      height = playHeight;
      place = where;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * density;
      canvas.height = height * density;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      pen = canvas.getContext('2d');
      pen.scale(density, density);
    },
    // `rows` are the full rows, from the top, as they were before they cleared.
    start(rows, points) {
      show = { rows, points, age: 0, burst: false };
    },
    stop() {
      show = null;
      sparkles = [];
      pen.clearRect(0, 0, width, height);
    },
    // How many rows above its real place row `y` is still shown, while the rows come down.
    lift(y) {
      if (!show || show.age > GLOW + FALL) return 0;
      let before = y;
      for (let i = show.rows.length - 1; i >= 0; i--) if (before <= show.rows[i]) before--;
      return (y - before) * (1 - clamp((show.age - GLOW) / FALL) ** 2);
    },
    // True until the rows have come down, so that the next piece waits for them.
    holds: () => show !== null && show.age < GLOW + FALL,
    active: () => show !== null || sparkles.length > 0,
    frame(passed) {
      pen.clearRect(0, 0, width, height);
      if (show) {
        show.age += passed;
        drawDark();
        if (show.age < GLOW) drawGold();
        else if (!show.burst) {
          show.burst = true;
          burst();
        }
      }
      drawSparkles(passed);
      if (show) drawPoints();
      if (show && show.age > 2) show = null;
    },
  };
}
