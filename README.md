# Cliffside Rush

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Ryanefri10/cliffside-rush/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Ryanefri10/cliffside-rush/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000): race 3 laps of a coastal cliff circuit against three rivals — VEX, MIRA and JUNO — through a hairpin and a chicane, with rubber-banding that keeps the field close, drifting, skid marks, and credits lost to hard off-track scrapes.

## Play

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

- **↑ / W** accelerate, **↓ / S** brake & reverse, **← → / A D** steer
- **Space** handbrake drift; **mouse** steers toward the pointer, hold to accelerate
- **P** pause, **M** mute, **T** autopilot demo

Score for laps, fastest laps and finishing position. Lose all 3 credits and the race ends early.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/`: config, random, track, input, audio, rivals, physics, render, shots, main)
- `screenshots/` — 4 real renders of the game's own code (start, play, battle, end)
- `main.ts` — the Node 22 program that hands the game in (writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
