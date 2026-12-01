[![best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/avisii1680769-cell/neon-salvage-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/avisii1680769-cell/neon-salvage-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Neon Salvage

A neon space-salvage arcade game for the make.fun
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
bounty. Pilot a salvage ship through escalating waves of drifting wreckage: blast debris,
drones, rocks and mines for salvage, chain kills into a score multiplier, grab shield and
rapid-fire power-ups, and survive as long as you can on 3 ships.

## How to play

- **Move:** WASD / arrow keys, or steer with the mouse (the ship follows the pointer).
- **Fire:** hold Space or the mouse button — shots fly toward the pointer when the mouse
  steers, straight up otherwise.
- **Pause:** P or Esc. **Mute:** M. **Restart:** R (or click on the game-over screen).
- **Score:** debris 10, rocks 15 (they split in two), mines 20, drones 25. Kills chained
  within 2.5 s build a combo; every 5 chained kills raises the multiplier, up to x5.
  Clearing a wave pays a bonus of 100 × the wave number.
- **Lives:** 3 ships. A shield power-up (S) absorbs one hit; rapid fire (R) doubles your
  fire rate for 8 s; a rare +1 ship appears when you are below the 5-ship cap.

## The game

Plain Canvas 2D, no libraries, no network requests, no build step: `game/index.html` opens
in a desktop browser and plays. All art is drawn in code (neon ship, hexagonal debris,
sine-weaving drones, splitting rocks, pulsing mines) over a three-layer parallax starfield
and a pre-rendered nebula; all sound is synthesised with WebAudio (laser, explosions,
pickups, a quiet bass-and-sparkle loop). Screenshots are reproducible:
`?shot=start|play|end&seed=N` stages a deterministic scene driven by the game's own
autopilot.

## Layout

- `game/index.html` — the page; `game/src/` — one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `audio.js` (synth SFX + music),
  `input.js` (keyboard + mouse), `world.js` (rules, waves, collisions, score),
  `render.js` (drawing + HUD), `shots.js` (screenshot scenes), `main.js` (loop + screens).
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `screenshots/` — 3 real renders of the game's own code (title, mid-action, game over).
- `serve.ts` — dev convenience: `node serve.ts`, then open http://localhost:8080.

## License

MIT — see [LICENSE](LICENSE).
