# 下午茶 · teatime

Small, unhurried browser games in Traditional Chinese, made for tablets and phones. No ads or accounts, and they work offline after the first visit.

| Game | Folder | What it is |
| --- | --- | --- |
| 俄羅斯方塊 | `blocks/` | Falling blocks. Move them by finger or with the buttons. There are four speeds, from very slow to fast, and the speed never changes by itself. Soft sound effects and the folk song 茉莉花, which can be turned off. |
| 數學填字 | `numbers/` | A crossword of sums. Place the loose numbers so that every sum is right. Four levels, and every puzzle has exactly one answer. Finishing the hardest level sets off a big show. Soft wooden sounds, which can be turned off. |
| 數獨 | `sudoku/` | Sudoku. A wrong number turns red at once. Four levels, and every puzzle has exactly one answer that can be worked out without guessing. The two harder levels have small notes, and the hardest ends with the same big show. The same soft sounds. |
| 成語填字 | `idioms/` | A crossword of four-character idioms. Place the loose characters so that every idiom is right; each finished idiom shows its meaning. Four levels, and every puzzle has exactly one answer. The harder the level, the fewer characters are printed and the more loose ones only seem to fit. Idioms used lately rest for a while. The same show and sounds. |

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

- `index.html`, `home.css`: the home page, with one button per game
- `shared/`: the look, messages, saving and offline support used by every game
- `blocks/logic.js`, `numbers/logic.js`, `sudoku/logic.js`, `idioms/logic.js`: the rules, and the puzzle makers
- `blocks/game.js`, `sudoku/game.js`: drawing, touch and buttons
- `shared/crossword.js`, `shared/crossword.css`: the same for 數學填字 and 成語填字, which play alike; their `game.js` files only say what differs
- `idioms/list.js`: the idioms and their meanings
- `idioms/others.js`: about 5,500 other real idioms, which the game accepts but never asks for; made by `tools/others.mjs`
- `fonts/`: the brush font, cut down to the characters in that list, and its licence
- `shared/records.js`: the best score and the fastest times, kept on the device
- `shared/version.js`: the version shown on the home page and in messages; change it with every update
- `blocks/effects.js`: the gold shine when rows clear, and the sparkles for four at once
- `blocks/sounds.js`: the sound effects and music, made without any sound files
- `shared/puzzle.css`, `shared/finish.js`, `shared/celebration.js`: what the three puzzles share: their squares and tools, the closing message, and the show after an expert puzzle
- `shared/sounds.js`: the wooden sounds of the puzzles, and the button that turns them off
- `sw.js`: keeps everything playable offline

To add a game, give it a folder, add a button to `index.html`, and list its files in `sw.js`.

## Adding idioms

Give each one a line in `idioms/list.js`, among the everyday or the less common ones. One that shares no character with any other still comes up, standing apart from the crossword. Then renew two things.

First the font, so that new characters get the brush look. The font is [LXGW WenKai](https://github.com/lxgw/LxgwWenKai) Medium, under the SIL Open Font License. (Its sister LXGW WenKai TC draws old forms such as 爲 and 眞, so it does not suit this game.) The tool `pyftsubset` comes with `pip install fonttools brotli`:

```bash
node --input-type=module -e "import { IDIOMS } from './idioms/list.js'; process.stdout.write([...new Set(Object.keys(IDIOMS).join(''))].sort().join(''))" > fonts/characters.txt
```

```bash
pyftsubset LXGWWenKai-Medium.ttf --text-file=fonts/characters.txt --flavor=woff2 --layout-features= --output-file=fonts/kai.woff2
```

Then the other real idioms, so that the game accepts those with the new characters too. They come from the dictionary of [chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua), under the MIT License:

```bash
curl -L -o /tmp/idiom.json https://raw.githubusercontent.com/pwxcoo/chinese-xinhua/master/data/idiom.json
```

```bash
npm install --no-save --no-package-lock opencc-js
```

```bash
node tools/others.mjs /tmp/idiom.json
```
