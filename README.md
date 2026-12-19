# best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Erica-Chan/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Erica-Chan/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Lantern Skies — Night Mail Run.** You are the dusk mail pilot of a lantern-lit
coast: take off from the harbour strip, thread every glowing mail ring over the
islands, then land back on the lit runway before the fuel — and the light —
runs out. Three sorties (calm dusk, storm crosswind, full night), a real flight
model with throttle discipline, stall, crosswind drift, fuel and hull damage,
huge ALT/SPD/HDG instruments with a lit cockpit gauge strip, procedural engine
and wind sound, and a chase camera over a projected heightfield coast with a
harbour town, lighthouse and snow-capped peaks. Keyboard and mouse, no network,
no libraries — plain canvas and ES modules under `game/`.

Controls: `W`/`S` throttle · `↑`/`↓` pitch · `←`/`→` or `A`/`D` bank · mouse
steers · wheel trims throttle · `Space` brake · `P` pause · `R` restart ·
`M` mission board. Rotate at 38 m/s, mind the stall below 30 m/s, and grease
the landing under 58 m/s for the best grade.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

Hand-in (what the grader runs): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

Source layout: `game/src/config.js` missions and palette, `world.js` the coast
heightfield, `flight.js` the flight model and landing judgement, `render.js`
the chase-view scene, `hud.js` instruments and screens, `input.js` keyboard and
mouse, `audio.js` procedural sound, `main.js` the loop.

---

<sub>Entered on [make.fun](https://make.fun/?ref=96p1ekwa&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
