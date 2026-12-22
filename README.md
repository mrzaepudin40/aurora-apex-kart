# aurora-apex-kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mrzaepudin40/aurora-apex-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mrzaepudin40/aurora-apex-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Aurora Apex Kart — 12 racers, 6 tracks, 9 items, 4 cups, 6 karts, ghost time trial.** A complete, original, offline kart racer for desktop browsers: a sunset coast with a lighthouse, a neon canyon, sakura switchbacks under a pagoda, a volcanic caldera, a snow-squall glacier with an icefall, and rain-slick harbour docks with cranes and a container ship — each track with its own weather (aurora sparkles, dust, petal fall, ember rain, snow, harbour rain). Drift-boost cornering, item boxes, 11 AI rivals who visibly fire items back (icon pops, seeker orbs, shields, stars), lap/position HUD, a live track map, cup points, podium results and procedural engine/music audio. No network requests, no libraries — plain static files under `game/`.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **Drive:** ↑/W accelerate, ↓/S brake, ←→/A/D steer (or move the mouse; hold click to drive)
- **Drift:** hold SHIFT while steering at speed, release for a blue/orange mini-turbo
- **Items:** drive through glowing item boxes, press SPACE/E (or right-click) to use — Solar Boost, Triple Boost, Aegis Bubble, Thorn Trap, Seeker Orb, Magnet Core, Frost Wave, Aurora Star, Storm Bolt. Rivals use items too: watch the icon pop above their kart.
- **Grand Prix:** 3 laps against 11 rivals across 4 cups (Dawn, Blossom, Tempest, and the 6-track Aurora Grand Prix); start last on the grid and cross the finish first.
- **⏱ Time Trial (T):** solo against the clock on any of the 6 tracks. Your best lap is recorded and replayed as a translucent ghost kart, with a live delta in the HUD. Item boxes hold boosts only.
- **Garage:** 6 karts whose speed/accel/handling/weight stats change real physics.

## Structure

- `game/index.html` + `game/src/` — the playable game (`data.js`, `engine.js`, `render.js`, `audio.js`, `main.js`)
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json` (Node 22)
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — real Chrome renders: glacier cover drift with rival items, harbour starting grid, time-trial ghost chase, volcano finish-first
- `tests/` — engine tests (`node --test tests/game.test.mjs`)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
