# 下午茶 · teatime

Small, unhurried browser games in Traditional Chinese, made for phones and tablets. No timers, ads or accounts.

| Game | Folder | What it is |
| --- | --- | --- |
| 麻雀配對 | `mahjong/` | Mahjong solitaire: match pairs of open tiles until the board is clear. |

## Running it

There is nothing to build. Serve the folder and open it:

```bash
python3 -m http.server 8000
```

Run the tests (Node 22 or newer):

```bash
npm test
```

## How it is laid out

- `index.html`, `home.css`, `home.js`: the home page, with one button per game
- `shared/`: colours, buttons, tile styling, font and offline support used by every page
- `mahjong/logic.js`: rules, board shapes, dealing, shuffling and hints
- `mahjong/tiles.js`: tile drawings and names
- `mahjong/game.js`: the screen, taps, messages and saving
- `sw.js`: keeps everything playable offline

To add a game, give it a folder, add a button to `index.html`, and list its files in `sw.js`.

## Fonts

`shared/fonts/tile-serif.woff2` is Noto Serif HK Black cut down to the characters used on tiles and titles, under the [SIL Open Font License](shared/fonts/OFL.txt). A title that uses new characters falls back to the device's own font until they are added to that file.
