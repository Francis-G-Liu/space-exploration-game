# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Cartographer is a space exploration game: pilot a lone survey ship across the uncharted Aurelian Drift, scan for planets and sites, survey all 13 of them across three colour-coded sectors, and bring the chart home before your fuel runs dry. The seventh survey opens on a five-second brief — a huge title, the goal in one line ("survey all 13 lost worlds and bring the chart home"), a pulsing LAUNCH button, and three control cards (fly, survey, survive) — over a live attract flight between Port Meridian and your first planet. Launch pre-plots the autopilot course to the first ring, so the first discovery lands inside a minute: brake, press E, and the first chart pays +20 fuel with a celebration burst and a quest toast. From there the objective card prices every leg in distance, ETA, fuel and payout chips and explains why it matters, while a white tick on the fuel gauge shows exactly what flying home costs — so every route is a decision. Ride solar-wind lanes for a free push, slingshot around gravity giants, detour for salvage beacons and the comet, and chain surveys into a data-multiplying streak — docking for safety resets it. The late game stirs: at 5/13 a solar flare surges every lane ×1.6 for 35 seconds, at 9/13 a comet shower rains ice on the Outer Dark, at 11/13 a derelict signal marks salvage caches, and the final approach wagers +200 on finishing without docking; surveying the Outer Dark on thin tanks pays a ×1.5 nerve bonus. Five sites grant boons (ark plating, a deep-scan tune-up, aurora sails, the Chart Key, the Starlight Drive); finishing a sector slams a SECTOR COMPLETE stamp onto the screen, surveys land with shockwave rings and hanging golden motes, and three chart contracts — Surveyor, Streak Runner, Deep Reach — change how the same Drift flies. Five parallax star layers, a galactic band, shooting stars, atmosphere-rimmed planets with terminators and a banking ship carry the flight; the end ceremony stamps the S–E grade seal in, counts the score up, shows how every point was earned, awards up to 15 honours, and on a loss names exactly what ended the survey and what to do differently next time. Touch pilots get a drag-stick, tap-to-course, pinch zoom and thumb buttons.

## What's in the flight

- **13 surveyable sites, 3 sectors** — Inner Shoals (+150), Middle Verge (+300), Outer Dark (+500); each survey triangulates the next hidden contact
- **Five-second brief** — goal in one line, pulsing LAUNCH, fly/survey/survive control cards, live attract flight behind the hero; full manual (sector previews, gauge cards, first-minute timeline) below
- **First-minute achievement** — autopilot pre-plotted to the first ring, +20 fuel first-chart bonus, celebration bursts, quest toasts with rewards
- **Priced routes** — objective card with distance / ETA / fuel / payout chips and a reserve verdict; forecast line on the map; home-cost tick on the fuel gauge; star chart with fuel-range circle, priced next leg, boon stars and sector checkmarks
- **Late-game events** — solar flare lane surge (5/13), comet shower (9/13), derelict signal caches (11/13), final-approach clean-finish wager +200 (12/13), Outer Dark nerve bonus ×1.5 on low fuel
- **High moments** — sector-complete stamp, quest toasts, chart milestones, discovery cards with boons and nerve banners, survey shockwaves, arrival rings, streak banner
- **Flight model** — thrust & drift with visible banking, boost with speed lines and a blue core flame, solar-wind lanes, gravity slingshots, autopilot courses, brake-zone readouts, low-fuel home beam, zoomable camera
- **Look** — five star layers, galactic band, shooting stars, atmosphere rims and terminators on every planet, sector halos, minimap with fuel-range ellipse
- **Hazards & detours** — radiation nebulae, asteroid fields, ice shards, salvage beacons, the comet
- **Three contracts** — Surveyor, Streak Runner (no-dock bonus), Deep Reach (double outer data)
- **End ceremony** — grade seal stamps in, score counts up, breakdown including nerve and clean-finish lines, 15 honours, route recap, and a named cause + tip on a loss
- **Touch flight** — drag-stick thrust, tap-to-course, pinch zoom, SCAN / SURVEY / BOOST / CHART thumb buttons
- **Fully offline** — static files, procedural canvas art and WebAudio sound, zero network requests; narrow-screen layout down to 390px

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. Controls: WASD thrust, Shift boost, Space scan, E survey/dock, click to set a course, M for the star chart, 1/2/3 to pick a contract, P pause, R restart. On touch screens: drag the left side to thrust, tap to set a course, pinch to zoom, and use the SCAN / SURVEY / BOOST / CHART buttons. The game runs fully offline with no build step.

---

<sub>Entered on [make.fun](https://make.fun/?ref=weyfgvzj&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
