# Button & Broom — The Lantern Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ravinza-co/button-and-broom-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ravinza-co/button-and-broom-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original curling match built for the
[make.fun curling bounty](https://make.fun/bounty/best-curling-game-20261228-2125).
You skip the Lantern Club against Bruno's Frostbite CC over four ends:
read the house, call the shot, throw from the hack, and sweep the stone
home — while the hammer, the end and the score stay on screen.

![Aim the draw with the hammer in hand — end, score and hammer on screen](screenshots/1-aim-draw-hammer.jpg)
![Sweeping: brush trail down, ice friction dropping](screenshots/2-sweep-brush-trail.jpg)
![Last stone at the house, both teams counting](screenshots/3-house-last-stone.jpg)
![End scored — end-by-end scoreboard, hammer passes](screenshots/4-end-scoreboard.jpg)

## How to play

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. No build step, no
network requests, no assets — the arena, sheet, house, stones, skips and
sweepers are all drawn in code, and the sounds are synthesized.

| Control | Action |
|---|---|
| Mouse | Aim at the house |
| Click / SPACE | Throw the stone |
| Hold SPACE / mouse | Sweep — cuts ice friction, stretches the stone |
| 1 / 2 / 3 | Shot type: Draw / Guard / Takeout (weight preset) |
| ↑ ↓ or W S | Power up / down |
| ← → or A D | Aim left / right |
| Q / E | Curl: in-turn / out-turn |
| T | Mode: 1P vs CPU ⇄ 2P hotseat (share mouse/keys/touch) |
| G | AI difficulty: Rookie / Club / Pro |
| H / P | Help overlay / pause |
| Touch | Tap to throw, hold to sweep |
| Phone (≤820px) | 48px tap bar under the sheet: shot cards, THROW/SWEEP, mode, AI, help — all ≥48 CSS px, 16px labels |
| R | Restart match |
| M | Mute |

## The curling is real

- **Sheet from above** with the house (12/8/4-foot rings and the button),
  hog lines, tee line, back line and the hack, on pebbled ice.
- **Stones from both teams** with elastic takeout collisions, curl that
  bends the path as the stone slows, and a brush trail where your sweepers
  have worked the ice.
- **Sweeping matters**: holding SPACE drops friction from pebble to swept,
  shown live on the ice-friction meter, and stretches the stone metres.
- **Ends and the hammer**: six stones a side per end, four ends; only the
  team closest to the button scores, one per stone inside the opponent's
  best; the hammer 🔨 passes to whoever did not score and stays on a blank.
  Tied after four ends? An **extra end** decides the match, as in a real
  bonspiel — the scoreboard says so before it happens.
- **Hog-line rule**: a stone that never crosses the far hog line is removed.
- **An AI skip** who reads the house and chooses draw, guard or takeout
  with human-sized error, so ends stay winnable but never free — at three
  labelled difficulty tiers (Rookie / Club / Pro) that scale his error and
  appetite for the takeout. Or skip the AI entirely: **2P hotseat** puts
  Player 1 and Player 2 on the same mouse, keyboard or touchscreen.
- End-by-end scoreboard, stones-remaining tracker, shot-type buttons with
  weight presets, a draw-weight tick on the power meter, and a
  "weight stops here" marker so every throw is an informed call.

## Layout

- `main.ts` — Node 22 entrypoint; copies `game/` + `screenshots/` to
  `/output` and writes the judge dossier with `vendor/makefun-game.ts`.
- `game/src/curling-rules.js` — pure rules: ice physics, curl, collisions,
  hog rule, end scoring, hammer, AI shot planning. No DOM.
- `game/src/render-arena-sheet.js` — arena crowd, banners, sheet, house,
  stones, skips and sweepers, all drawn in code.
- `game/src/main-curling-loop.js` — match flow, input, HUD, sound, and the
  staged screenshot scenes (`?shot=aim|sweep|house|score`).
- `test/curling.test.mjs` — Node tests proving the same rules module the
  browser imports: draw weight, sweeping stretch, curl bend, takeout,
  hog rule, scoring, hammer flips, AI legality, a full simulated end.

```sh
node --test test/curling.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE). SPDX-License-Identifier: MIT
