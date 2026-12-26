import { tileSvg } from './mahjong/tiles.js';

document.querySelectorAll('[data-tiles]').forEach((row) => {
  row.innerHTML = row.dataset.tiles.split(' ').map((kind) => `<span class="tile">${tileSvg(kind)}</span>`).join('');
});
