# aurora-apex-kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mrzaepudin40/aurora-apex-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mrzaepudin40/aurora-apex-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Aurora Apex Kart — 12 racers, 8 tracks, 12 items, 5 cups, 6 karts, balloon battle, mirror mode, ghost time trial.** A complete, original, offline kart racer for desktop browsers: a sunset coast with a lighthouse, a neon canyon, sakura switchbacks under a pagoda, a volcanic caldera, a snow-squall glacier with an icefall, rain-slick harbour docks with cranes and a container ship, an underground crystal cavern of glowing geodes, and a floating-island sky circuit above a sea of clouds — each track with its own weather (aurora sparkles, dust, petal fall, ember rain, snow, harbour rain, glowspores, cloud wisps), landmark, textured ground and dense roadside (crowd stands, banners, balloons, lanterns, torches, signs, a start/finish gantry). Drift-boost cornering with smoke and sparks, item boxes, 11 AI rivals who visibly fire items back (icon pops, seeker orbs, shields, stars, oil slicks, shockwaves, warp gates), lap/position HUD, a live track map, cup points, podium results, finish confetti and procedural engine/music audio. No network requests, no libraries — plain static files under `game/`.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **Drive:** ↑/W accelerate, ↓/S brake, ←→/A/D steer (or move the mouse; hold click to drive)
- **Drift:** hold SHIFT while steering at speed, release for a blue/orange mini-turbo
- **Items:** drive through glowing item boxes, press SPACE/E (or right-click) to use — Solar Boost, Triple Boost, Aegis Bubble, Thorn Trap, Seeker Orb, Magnet Core, Frost Wave, Aurora Star, Storm Bolt, Oil Slick Trio, Shockwave Horn, Warp Gate. Rivals use items too: watch the icon pop above their kart.
- **Grand Prix:** 3 laps against 11 rivals across 5 cups (Dawn, Blossom, Tempest, Skyfall, and the 8-track Aurora Grand Prix); start last on the grid and cross the finish first.
- **🎈 Balloon Battle (B):** 12 karts, 3 balloons each, 2 minutes on the clock, on any of the 8 tracks. Item hits pop balloons — seeker orbs, shockwaves, oil, traps and star rams all count, shield/star block — and the last kart floating wins.
- **🪞 Mirror mode:** toggle on the title screen to flip every circuit left-right (curves and roadside swap sides) in Grand Prix, Time Trial and Battle.
- **⏱ Time Trial (T):** solo against the clock on any of the 8 tracks. Your best lap is recorded and replayed as a translucent ghost kart, with a live delta in the HUD. Item boxes hold boosts only.
- **Garage:** 6 karts whose speed/accel/handling/weight stats change real physics.

## Structure

- `game/index.html` + `game/src/` — the playable game (`data.js`, `engine.js`, `render.js`, `audio.js`, `main.js`)
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json` (Node 22)
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — real Chrome renders: sky-circuit cover drift through the full field, crystal-cavern starting grid under the gantry, balloon battle shockwave, sky-circuit finish-first confetti
- `tests/` — engine tests (`node --test tests/game.test.mjs`)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
