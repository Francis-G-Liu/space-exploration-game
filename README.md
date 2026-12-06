# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Cartographer is a space exploration game: pilot a lone survey ship across the uncharted Meridian Reach, scan for planets and sites, survey all 13 of them across three colour-coded sectors, and bring the chart home before your fuel runs dry. The start screen states the whole contract in ten seconds — win by charting 13/13 and docking, lose if fuel or hull hits zero, one flight runs 8–12 minutes — then teaches the instruments before launch: a one-sentence brief, a 0s→20s→60s first-minute timeline, and gauge cards that explain the fuel home-tick, chart pips and streak multiplier. The launch sweep pins your first discovery inside a minute under a pulsing gold compass and an OBJECTIVE LOCKED banner; a six-quest chain (scan, fly, survey, chain, finish the Inner Shoals, ride the Reach) with reward previews and one-shot pilot notes carries a first-time pilot from launch to sector mastery. From there the objective card prices every leg in distance, ETA, fuel and payout chips, explains why it matters, and a white tick on the fuel gauge shows exactly what flying home costs — so every route is a decision. Ride the solar-wind lanes for a free push, slingshot around gravity giants, detour for salvage beacons and the comet, and chain surveys into a data-multiplying streak — docking for safety resets it. The late game stirs: at 5/13 a solar flare surges every lane ×1.6 for 35 seconds, at 9/13 a comet shower rains ice on the Outer Dark, at 11/13 a derelict signal marks salvage caches, and the final approach wagers +200 on finishing without docking; surveying the Outer Dark on thin tanks pays a ×1.5 nerve bonus. Five sites grant boons (ark plating, a deep-scan tune-up, aurora sails, the Chart Key, the Starlight Drive); finishing a sector slams a SECTOR COMPLETE stamp onto the screen with its chart bonus, surveys land with shockwave rings, and three chart contracts — Surveyor, Streak Runner, Deep Reach — change how the same Reach flies. The star chart draws your fuel-range circle, the priced next leg, boon stars and sector checkmarks; brake-zone readouts and a low-fuel home beam keep every approach honest. Thrust and drift, boost speed lines, a sweeping survey beam, radiation nebulae, asteroid fields, ice-shard refuelling and a discovery log carry the survey; the end screen grades the flight S to E, shows how every point was earned, awards up to 15 honours, and on a loss names exactly what ended the survey and what to do differently next time. Touch pilots get a drag-stick, tap-to-course, pinch zoom and thumb buttons.

## What's in the flight

- **13 surveyable sites, 3 sectors** — Inner Shoals (+150), Middle Verge (+300), Outer Dark (+500); each survey triangulates the next hidden contact
- **Priced routes** — objective card with distance / ETA / fuel / payout chips and a reserve verdict; forecast line on the map; home-cost tick on the fuel gauge
- **Ten-second briefing** — one-sentence brief, first-minute timeline, gauge cards, sector previews with bonuses
- **Six-quest onboarding** — scan → fly → survey → chain → Inner Shoals → ride the Reach, with reward previews, a progress bar, launch banner and contextual pilot notes
- **Priced routes** — objective card with distance / ETA / fuel / payout chips and a reserve verdict; forecast line on the map; home-cost tick on the fuel gauge; star chart with fuel-range circle, priced next leg, boon stars and sector checkmarks
- **Late-game events** — solar flare lane surge (5/13), comet shower (9/13), derelict signal caches (11/13), final-approach clean-finish wager +200 (12/13), Outer Dark nerve bonus ×1.5 on low fuel
- **High moments** — sector-complete stamp, chart milestones, discovery cards with boons and nerve banners, survey shockwaves, streak banner
- **Flight model** — thrust & drift, boost with speed lines, solar-wind lanes, gravity slingshots, autopilot courses, brake-zone readouts, low-fuel home beam, zoomable camera
- **Hazards & detours** — radiation nebulae, asteroid fields, ice shards, salvage beacons, the comet
- **Three contracts** — Surveyor, Streak Runner (no-dock bonus), Deep Reach (double outer data)
- **End screen** — S–E grade, score breakdown including nerve and clean-finish lines, 15 honours, route recap, and a named cause + tip on a loss
- **Touch flight** — drag-stick thrust, tap-to-course, pinch zoom, SCAN / SURVEY / BOOST / CHART thumb buttons
- **Fully offline** — static files, procedural canvas art and WebAudio sound, zero network requests; narrow-screen layout down to 390px

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. Controls: WASD thrust, Shift boost, Space scan, E survey/dock, click to set a course, M for the star chart, 1/2/3 to pick a contract, P pause, R restart. On touch screens: drag the left side to thrust, tap to set a course, pinch to zoom, and use the SCAN / SURVEY / BOOST / CHART buttons. The game runs fully offline with no build step.

---

<sub>Entered on [make.fun](https://make.fun/?ref=weyfgvzj&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
