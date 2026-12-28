# 歎吓茶 · teatime

Small, unhurried browser games in Traditional Chinese, made for tablets and phones. No ads or accounts, and they work offline after the first visit.

| Game | Folder | What it is |
| --- | --- | --- |
| 俄羅斯方塊 | `blocks/` | Falling blocks. Move them by finger, or with a joystick for the left thumb and two buttons for the right. There are four speeds, from very slow to fast, and the speed never changes by itself. Soft sound effects and the folk song 茉莉花, which can be turned off. |
| 數學填字 | `numbers/` | A crossword of sums. Place the loose numbers so that every sum is right. Four levels, and every puzzle has exactly one answer. Finishing the hardest level sets off a big show. Soft wooden sounds, which can be turned off. |
| 數獨 | `sudoku/` | Sudoku. A wrong number turns red at once. Four levels, and every puzzle has exactly one answer that can be worked out without guessing. The two harder levels have small notes, and the hardest ends with the same big show. The same soft sounds. |
| 成語填字 | `idioms/` | A crossword of four-character idioms. Place the loose characters so that every idiom is right; each finished idiom shows its meaning. Four levels, and every puzzle has exactly one answer. The harder the level, the fewer characters are printed and the more loose ones only seem to fit. Idioms used lately rest for a while. The same show and sounds. |
| 廣東俗語 | `sayings/` | Cantonese sayings, ten to a round. Choose the second half of a saying, or the characters missing from it; every answer is explained. A button reads the saying aloud in the device's own Cantonese voice. Four levels, from sayings nearly everybody knows to rare ones, and the hardest gives only one try. Sayings used lately rest for a while. A good round at the hardest level ends with the same show. The same sounds. |
| 猜燈謎 | `riddles/` | Riddles on a lantern, ten to a round, out of 490. The lantern lights up when the riddle is guessed, and every answer is explained. Four levels: at the two easier ones the answer is one of four, at the two harder ones it is put together from loose characters, and the hardest gives only one try. A button reads the riddle aloud. Riddles used lately rest for a long while. A good round at the hardest level ends with the same show. The same sounds. |
| 相片拼圖 | `jigsaw/` | A jigsaw of the player's own photos, or of 63 pictures of landscapes, flowers, animals and famous paintings, all free of copyright. Drag the pieces from a tray; near the right place they click in, and they never need turning. Four levels, from 20 to 108 pieces, and the two easier ones show the picture faintly on the board. A button shows the whole picture at any time, but only three times at the hardest level. A puzzle may take many sittings: each picture keeps its own unfinished one. A finished picture gets a seal in the album with the highest level it was done at, gold for the hardest, and can be looked at again or played once more. Photos are kept only on the device and never sent anywhere. The finished picture fills the screen, to look at closely with a tap or two fingers. The hardest level ends with the same show, with a dragon made of the picture. The same sounds. |

A gold button on the home page opens 我嘅成績, `scores/`: the best score and the fastest times, a cup for every level that was finished, and how many games were finished. The home page greets the player by the highest level finished in any puzzle game, and a red notice announces every new one. On eight festivals the home page has a greeting and a sky of its own, and so it has on the player's birthday, with a card. For the first fifteen days of the Chinese New Year it also has a red packet for each day, with a wish inside; those that were missed wait until the fifteenth. To set the birthday, hold the version number on the home page for two seconds; it is kept only on that device.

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

- `index.html`, `home.css`, `home.js`: the home page, with one button per game; each game's picture is its `art.svg`
- `scores/`: the page of scores
- `greeting.js`: the greeting and the sky, for the festival or the time of day
- `begun.js`: what the home page says under a game that waits to be finished
- `festivals/`: the festivals, their dates up to 2060, the birthday, and the pictures in their skies
- `festivals/packets.js`: the wishes in the red packets, and which are open; `festivals/opening.js` and `festivals/packets.css` show one being opened
- `shared/`: the look, messages, saving and offline support used by every game
- `blocks/logic.js`, `numbers/logic.js`, `sudoku/logic.js`, `idioms/logic.js`, `sayings/logic.js`, `riddles/logic.js`, `jigsaw/logic.js`: the rules, and the puzzle makers
- `blocks/game.js`, `sudoku/game.js`, `sayings/game.js`, `riddles/game.js`, `jigsaw/game.js`: drawing, touch and buttons
- `jigsaw/pictures.js`, `jigsaw/pictures/`: the pictures that come with the game, a small, a large and a fine file for each; `CREDITS.md` tells where they come from
- `jigsaw/seals.js`: which pictures are finished, and at what level
- `jigsaw/viewer.js`: the finished picture over the whole screen
- `jigsaw/photos.js`: opens the pictures, and keeps the player's photos in the browser's own database
- `shared/crossword.js`, `shared/crossword.css`: the same for 數學填字 and 成語填字, which play alike; their `game.js` files only say what differs
- `idioms/list.js`: the idioms and their meanings
- `idioms/others.js`: about 5,600 other real idioms, which the game accepts but never asks for; made by `tools/others.mjs`
- `sayings/list.js`: the Cantonese sayings, their meanings and pictures
- `riddles/list.js`: the riddles, their answers, explanations and wrong choices
- `fonts/`, `shared/kai.css`: the brush font, cut down to the characters in the three lists and the wishes, and its licence
- `shared/records.js`: the best score, the fastest times and the number of finished games, kept on the device
- `shared/levels.js`: the names of the levels
- `shared/version.js`: the version shown on the home page and in messages; change it with every update, and then run `node tools/seal.mjs`
- `shared/steady.js`: keeps two fingers from zooming the page
- `blocks/stick.js`: the joystick, which comes to wherever the thumb touches
- `blocks/effects.js`: the gold shine when rows clear, and the sparkles for four at once
- `blocks/sounds.js`: the sound effects and music, made without any sound files
- `shared/puzzle.css`, `shared/finish.js`, `shared/celebration.js`: what the puzzles share: their squares and tools, the closing message, the notice of a new rank, and the show after the hardest level
- `shared/sounds.js`: the wooden sounds of the puzzles, and the button that turns them off
- `shared/speech.js`: reads Cantonese aloud, for 廣東俗語 and 猜燈謎
- `sw.js`, `shared/offline.js`: keep every page on the device, so that it opens at once, also offline. A new version is fetched as a whole while the old one is in use, and takes over when the home page opens again. `tools/seal.mjs` writes its number and a sum of all its files into `sw.js`, which refuses a version with a file that does not belong to it. A new picture for the jigsaw needs a new name, as those that were fetched stay

To add a game, give it a folder with its picture, add a button to `index.html`, a line to `begun.js` and a card to `scores/scores.js`, list its files in `sw.js`, and run `node tools/seal.mjs`.

## Adding idioms

Give each one a line in `idioms/list.js`, among the everyday or the less common ones. One that shares no character with any other still comes up, standing apart from the crossword. Then renew two things.

First the font, so that new characters get the brush look. The font is [LXGW WenKai](https://github.com/lxgw/LxgwWenKai) Medium, under the SIL Open Font License. (Its sister LXGW WenKai TC draws old forms such as 爲 and 眞, so it does not suit this game.) The tool `pyftsubset` comes with `pip install fonttools brotli`:

```bash
node tools/characters.mjs > fonts/characters.txt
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

## Adding sayings

Give each one a line in `sayings/list.js`, which explains the format, and then renew the font as above. Second halves that would also suit another saying belong in `ALIKE`, so that the two are never offered together. The spelling of most sayings was checked against the word list of [rime-cantonese](https://github.com/rime/rime-cantonese).

## Adding riddles

Give each one a line in `riddles/list.js`, which explains the format, and then renew the font as above. The wrong choices, or the loose characters, must not make a second good answer. The writing on the lantern gets smaller by itself for a long riddle.
