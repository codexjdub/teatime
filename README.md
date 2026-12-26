# 下午茶 · teatime

Small, unhurried browser games in Traditional Chinese, made for tablets and phones. No ads or accounts, and they work offline after the first visit.

| Game | Folder | What it is |
| --- | --- | --- |
| 俄羅斯方塊 | `blocks/` | Falling blocks. Move them by finger or with the buttons. There are four speeds, from very slow to fast, and the speed never changes by itself. Soft sound effects and the folk song 茉莉花, which can be turned off. |
| 數學填字 | `numbers/` | A crossword of sums. Place the loose numbers so that every sum is right. Four levels, and every puzzle has exactly one answer. Finishing the hardest level sets off a big show. Soft wooden sounds, which can be turned off. |
| 數獨 | `sudoku/` | Sudoku. A wrong number turns red at once. Four levels, and every puzzle has exactly one answer that can be worked out without guessing. The two harder levels have small notes, and the hardest ends with the same big show. The same soft sounds. |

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
- `blocks/logic.js`, `numbers/logic.js`, `sudoku/logic.js`: the rules, and the puzzle makers
- `blocks/game.js`, `numbers/game.js`, `sudoku/game.js`: drawing, touch and buttons
- `shared/records.js`: the best score and the fastest times, kept on the device
- `shared/version.js`: the version shown on the home page and in messages; change it with every update
- `blocks/effects.js`: the gold shine when rows clear, and the sparkles for four at once
- `blocks/sounds.js`: the sound effects and music, made without any sound files
- `shared/puzzle.css`, `shared/finish.js`, `shared/celebration.js`: what the two number games share: their squares and tools, the closing message, and the show after an expert puzzle
- `shared/sounds.js`: the wooden sounds of the two number games, and the button that turns them off
- `sw.js`: keeps everything playable offline

To add a game, give it a folder, add a button to `index.html`, and list its files in `sw.js`.
