# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Cartographer is a space exploration game: pilot a lone survey ship across the uncharted Meridian Reach, scan for planets and sites, survey all 13 of them across three colour-coded sectors, and bring the chart home before your fuel runs dry. The start screen states the whole contract in ten seconds — win by charting 13/13 and docking, lose if fuel or hull hits zero, one flight runs 8–12 minutes — and previews the three sectors with their bonuses. The launch sweep pins your first discovery inside a minute and a pulsing gold compass flies you to it; from there the objective card prices every leg in distance, ETA, fuel and payout chips, explains why it matters, and a white tick on the fuel gauge shows exactly what flying home costs — so every route is a decision. Ride the solar-wind lanes for a free push, slingshot around gravity giants, detour for salvage beacons and the comet, and chain surveys into a data-multiplying streak — docking for safety resets it. Five sites grant boons (ark plating, a deep-scan tune-up, aurora sails, the Chart Key, the Starlight Drive); finishing a sector slams a SECTOR COMPLETE stamp onto the screen with its chart bonus, chart milestones mark the story beats, and three chart contracts — Surveyor, Streak Runner, Deep Reach — change how the same Reach flies. Thrust and drift, a sweeping survey beam, radiation nebulae, asteroid fields, ice-shard refuelling and a discovery log carry the survey; the end screen grades the flight S to E, shows how every point was earned, awards up to 12 honours, and on a loss names exactly what ended the survey and what to do differently next time.

## What's in the flight

- **13 surveyable sites, 3 sectors** — Inner Shoals (+150), Middle Verge (+300), Outer Dark (+500); each survey triangulates the next hidden contact
- **Priced routes** — objective card with distance / ETA / fuel / payout chips and a reserve verdict; forecast line on the map; home-cost tick on the fuel gauge
- **Guided first minute** — launch sweep, pulsing compass, four-step coach, first-chart fuel top-up
- **High moments** — sector-complete stamp, chart milestones, discovery cards with boons, streak banner
- **Flight model** — thrust & drift, boost, solar-wind lanes, gravity slingshots, autopilot courses, zoomable camera
- **Hazards & detours** — radiation nebulae, asteroid fields, ice shards, salvage beacons, the comet
- **Three contracts** — Surveyor, Streak Runner (no-dock bonus), Deep Reach (double outer data)
- **End screen** — S–E grade, score breakdown, 12 honours, route recap, and a named cause + tip on a loss
- **Fully offline** — static files, procedural canvas art and WebAudio sound, zero network requests; narrow-screen layout down to 390px

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. Controls: WASD thrust, Shift boost, Space scan, E survey/dock, click to set a course, M for the star chart, 1/2/3 to pick a contract, P pause, R restart. The game runs fully offline with no build step.

---

<sub>Entered on [make.fun](https://make.fun/?ref=weyfgvzj&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
