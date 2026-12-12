# Tidechart Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/dai-lizhi/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/dai-lizhi/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![Referral](https://make.fun/badge/referral/x88ww8ma)](https://make.fun/r/x88ww8ma)

A complete original maze game for the make.fun bounty
**best-maze-game-20261212-1200** ("Make the best maze game"). Vanilla
JavaScript + canvas, no libraries, no network — every file the page loads
lives under `game/`.

You are a cartographer charting a flooded hedge labyrinth. The maze starts
hidden in fog; the **atlas map fills in as you explore**, inking every
corridor you walk. Find every **brass key**, gather tide gems, dodge the
**tide wisps** (a catch sends you back to the start, +10s), and escape
through the **Moon Gate** — the gold arch marked **EXIT**. Every run is
**timed and counted**: clock, steps, keys, gems, map % and score are always
on screen.

## Play it

Open `game/index.html` in a desktop browser (or serve the folder, e.g.
`python3 -m http.server` inside `game/`). No network requests are made.

| Control | What it does |
| --- | --- |
| Arrow keys / WASD | Move through the maze |
| Mouse click | Step toward the clicked cell; buttons for hint/pause/restart/sound |
| Swipe / on-screen D-pad | Touch movement |
| H | Compass hint: dotted route to the key or EXIT (−25, charts the route) |
| P / Esc | Pause / resume |
| R | Restart the level |
| M | Mute / unmute |
| Space / Enter | Start, next level, play again |

Five levels grow from a 15×11 hedge to a 31×19 deep: more keys, more gems,
more wisps. Clearing a level pays a clear bonus plus time, map-coverage and
route-efficiency bonuses; finishing all five shows your total time, steps
and final score. Sounds are synthesized with WebAudio — no audio files.

## Screenshots

Real renders of the game's own code, staged through `?shot=` with seed 7
(see `shots.json` for the exact URLs); each scene is reached by really
playing the maze with the in-game BFS solver:

| Shot | Scene |
| --- | --- |
| `1-title.jpg` | Title screen over the half-charted hedge |
| `2-play.jpg` | Level 1 — fog, hint route to the key, atlas map at 73% |
| `3-deep.jpg` | Level 3 — both keys found, heading for the EXIT |
| `4-win.jpg` | All five mazes charted — Moon Gate open, final score |

## How it is built

```
game/
  index.html        the page (canvas + status line)
  src/config.js     board geometry, five level specs, palette
  src/rng.js        seeded random (mulberry32) for repeatable mazes
  src/maze.js       recursive-backtracker generation + braiding, BFS solver
  src/world.js      rules: movement, exploration, keys/gems/wisps, scoring
  src/render.js     hedge maze, fog, atlas map, HUD, screens, buttons
  src/input.js      keyboard + mouse + swipe
  src/sounds.js     synthesized WebAudio chimes, bumps and fanfares
  src/shots.js      the staged ?shot= scenes (played, not composited)
  src/main.js       boot, fixed-step loop, scaling
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
(the kit's library, copied unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
