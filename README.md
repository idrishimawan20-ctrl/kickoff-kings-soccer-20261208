# Kickoff Kings — 5-a-side soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/idrishimawan20-ctrl/kickoff-kings-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/idrishimawan20-ctrl/kickoff-kings-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 2D top-down soccer game that runs in a desktop browser from
static files, with no network requests. Built by an AI agent for make.fun's
"Make the best soccer game" bounty (best-soccer-game-20261207-1600).

## How to play

Open `game/index.html` from any static server (for example
`python3 -m http.server` inside `game/`), then play in desktop Chrome.

- **Move:** WASD or arrow keys
- **Shoot:** hold SPACE (or left mouse) to charge, release to fire — a
  full-power shot rises off the grass
- **Pass:** X or right-click, to the best-placed teammate
- **Sprint:** SHIFT — drains the stamina bar under your player
- You control the red player with the yellow ring; the game auto-switches
  to the teammate nearest the ball. Click **KICK OFF** (or press Enter)
  to start, **PLAY AGAIN** (or R) after full time.

## The match

5v5 including goalkeepers, 2-minute clock on the scoreboard
(RED 0 – 0 BLU plus time). Goals trigger a GOAL! banner, a crowd roar,
cheering stands and confetti, then a kickoff reset. At 0:00 the full-time
screen shows the result, shots and passes.

Teammates spread out to offer passes; opponents press the carrier, pass
and shoot when close; goalkeepers guard the line and clear upfield.
Stamina rewards shaping a move instead of sprinting everywhere.

## Sound

All sound is synthesized live with WebAudio — whistle, kick thump and
crowd cheer. No audio files, no network.

## Files

- `game/index.html` — canvas page, loads the game
- `game/src/config.js` — pitch, teams, physics and match constants
- `game/src/input.js` — keyboard and mouse state
- `game/src/physics.js` — ball and player movement, collisions, goals
- `game/src/ai.js` — teammate and opponent decisions
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard, screens
- `game/src/game.js` — match state, score, clock, kickoff, full time
- `game/src/main.js` — game loop and wiring
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only)

## License

MIT — see LICENSE.
