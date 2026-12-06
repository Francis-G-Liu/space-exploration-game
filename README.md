# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Francis-G-Liu/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Cartographer — The Eighth Survey is a space exploration game: pilot a lone survey ship across the uncharted Aurelian Drift, survey all 15 lost worlds across three colour-coded sectors, and bring the chart home before your fuel runs dry. The start screen teaches the whole game in ten seconds — one-line goal, three control cards (fly / survey / survive), and a first-minute timeline — over a live attract flight. Launch pre-plots your course to the first gold ring and a banner names the target and its distance, so the first discovery lands inside a minute. Every quest is priced before you fly it: the objective card shows distance, ETA, fuel cost and payout, and a gold tick on the fuel gauge marks exactly what flying home costs — so every route is a decision. Survey fast to build a ×5 chain multiplier, but docking for safety resets it. The Drift fights back with random events: solar-wind gusts shove your ship, signal interference halves your survey range, and drifting pods reward a detour with fuel. Five parallax star layers, a galactic band, nebulae, atmosphere-rimmed planets with terminators, a banking ship with a flickering flame, survey shockwaves and screen-shake discoveries carry the flight. The settlement ceremony stamps your S–E grade seal, counts the score up, and breaks it down line by line — survey data, chain bonus, sector bonuses, event bonuses, fuel reserve and time — with honours and a named cause if the Drift kept you. Touch pilots get a drag-stick and thumb buttons; the layout holds down to 390px.

## What's in the flight

- **15 surveyable sites, 3 sectors** — Inner Shoals (+150), Middle Verge (+300), Outer Dark (+500); finishing a sector pays a bonus and slams a stamp on screen
- **Ten-second brief** — goal in one line, pulsing LAUNCH, fly/survey/survive control cards, first-minute timeline, live attract flight behind
- **Priced quests** — objective card with distance / ETA / fuel / payout chips; gold home tick on the fuel gauge; star chart (M) with fuel-range circle and priced next leg
- **Chain surveying** — surveys inside 30 seconds multiply up to ×5; docking resets the chain, so safety has a price
- **Random events** — solar wind, drifting pods, signal interference; surviving them pays
- **Flight model** — thrust & drift with visible banking, boost with speed lines, autopilot courses, brake, zoomable camera, low-fuel vignette warning
- **Look & feel** — five star layers, galactic band, shooting stars, nebulae, terminator planets, survey rings, particle bursts, floating scores, screen shake, WebAudio synth
- **Settlement** — grade seal, animated total, six-line score breakdown, honours, route recap, named cause + tip on a loss
- **Touch flight** — drag-stick thrust, tap-to-course, SURVEY / BOOST / BRAKE / CHART thumb buttons
- **Fully offline** — static files, procedural canvas art, zero network requests; narrow-screen layout down to 390px

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. Controls: WASD thrust, Shift boost, Space brake, E survey/dock, click to plot a course, M star chart, P pause, R restart. On touch screens: drag the stick to thrust, tap the sky to plot a course, and use the SURVEY / BOOST / BRAKE / CHART buttons. The game runs fully offline with no build step.

---

<sub>Entered on [make.fun](https://make.fun/?ref=weyfgvzj&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
