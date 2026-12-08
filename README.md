# Monsoon Derby — 5v5 Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bardah26/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bardah26/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete original top-down 2D soccer game that runs offline in a desktop
browser from static files — no network requests, no build step. **Garuda
Merah** (red) take on **Komodo Biru** (blue) in a 5v5 derby: 4 outfield
players plus a goalkeeper each side, a 2:00 match clock, and a full-time
result screen. Made for the Make.fun "Make the best soccer game" bounty.

## How to play

Open `game/index.html` in desktop Chrome (or serve the `game/` folder with
any static server, e.g. `python3 -m http.server` inside `game/`).

- **WASD / arrow keys** — move the highlighted Garuda Merah player (the
  nearest outfield player to the ball takes control automatically)
- **Space** — shoot at goal (aim with the mouse)
- **Mouse click** — pass to the furthest-forward teammate, or shoot when
  close to goal
- **Shift** — sprint (drains stamina, shown under the player)
- **R** — restart after full time
- **M** — mute

Before your first input the game plays itself in demo mode (AI vs AI), so
it is alive the moment it loads.

## What is inside

- A striped pitch with marked boxes, centre circle and corner arcs, goals
  with nets, and a crowd in the stands that jumps when a goal goes in
- Ball physics: friction, post bounces, trapping, dribbling, steals,
  passes that travel and shots that lift
- AI teammates that hold shape and offer passes, pressing defenders, and
  goalkeepers that track the ball and rush out on close shots
- Synthesized WebAudio sounds only — kick thump, referee whistle, goal
  cheer — no audio files
- Scoreboard bar with team names, score and countdown clock; kickoff,
  goal and full-time screens

## Screenshot scenes

`game/index.html` accepts `?scene=` to force a state (used for the
screenshots in `screenshots/`):

- `?scene=kickoff` — kickoff formation and banner
- `?scene=play` — mid-match action, Garuda leading 1-0 at 1:23
- `?scene=goal` — goal celebration, 2-1
- `?scene=end` — full-time result screen

## Files

- `main.ts` — entrypoint: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` (deterministic, run it twice
  and compare)
- `game/` — the game itself: `index.html` plus one module per job
  (`config`, `audio`, `input`, `physics`, `ai`, `render`, `main`)
- `screenshots/` — three real renders of the game
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
