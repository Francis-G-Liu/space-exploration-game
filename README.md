# STARLIGHT CARTOGRAPHER — chart the reach

[![make.fun](https://img.shields.io/badge/make.fun-live-57e6c9)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=weyfgvzj)

A complete, original space exploration game that plays offline in a desktop browser from its own files. You command the *Lumen of Hours*, a charting ship with 50 sols to map the reach: **24 sites across 4 sectors**, a seven-step charter, two locked sectors whose keys must be earned, a gyre whirlpool shortcut, a sealed vault that opens only to three star keys, three dead ships waiting to be boarded room by room, and a three-stage relay chain that pays at every stage — with navigator Ilo Venn calling the voyage from the chart table. **Win** by charting First Light; **lose** when hull, fuel or sols run out.

## How to play

- **Chart** — click a site to plot a route. The amber dashed ring is your fuel range; the teal ring is the return-safe reach that still gets you to a depot. The route label shows fuel, sols and hazard. **Scan** spends a probe to reveal a site's haul before you commit.
- **Flight** — launch flies the route in real time: hold the mouse or **W/↑** to thrust (the ship steers toward your pointer), turn with **A/D**, drift persists, asteroids cost hull, and the solar-wind lane pushes you sideways. Reach the green arrival ring.
- **Survey** — land to haul samples, fuel, probes and gate keys over a painted surface scene. Discoveries land in the expedition log.
- **Boarding** — the three derelicts (Bellwether, Drowned Archive, Second Bell) are boarded, not landed on: choose an approach — dock steady, EVA for sealed lockers at higher risk, or spend a probe to hail-map the wreck — then work three rooms of loot, lore and hull risk. Withdraw any time and keep the salvage; finish the third room to survey the ship and take its key.
- **Anomaly scan** — anomalies (Mothlight, Psalm Static) demand a timing pulse: stop the expanding ring inside the gold band three times.
- **Trade** — samples sell for more the further out you carry them (8 → 15 → 24 → 34 credits per case). Depots sell fuel, hull patches and probes, and fit four upgrades: ion engine, aegis plating, deep scanner, long tanks.
- **Contracts** — a standing board of three paid offers that refresh as you fulfil them: hauls, surveys and scans, plus pod escorts to a named depot, sight-unseen surveys (survey a site with no probe scan first), and a 9-sol race to chart both gyre mouths.
- **Relay chain** — once the Shoals are charted, the guild lays a three-stage courier chain above the board: survey a near mark, sell a hold of samples, then survey a far mark in another sector. Each stage pays as it lands (30 → 40 cr + fuel → 90 cr + probes); a finished chain re-lays with fresh marks and a heavier sell stage. A teal diamond on the chart marks the current stage.
- **Events** — solar flares, distress pods, a stowaway cartographer, comet crossings, gyre tolls, a seed-vault gardener and a transmission in your own voice interrupt the chart with choices that change the next move.
- **Crew** — navigator Ilo Venn comments from the chart table: first entries into each sector, low fuel/hull/sol warnings, charter milestones, boarding mishaps, and a closing word on the debrief.
- **Charter** — seven steps: chart the Shoals, ring the Bellwether for the drift key, work the Verge, hear Psalm Static for the cinder cipher, ride the Drift, prove the Crown, and chart First Light. A gold star on the chart always marks the current step's next site, and the quest bar names it. Win, or end becalmed, broken, or out of sols — the debrief grades every expedition S–D with a score breakdown and honours.

Keyboard: Tab cycles sites, Enter launches/surveys, S scans, Space pulses, 1–3 choose while boarding, R starts a new expedition. Touch controls appear on small screens; the layout is playable at 390px.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Static files only — no build step, no network requests, no image or audio files (every scene is canvas-drawn, every sound synthesized). Source is split one job per file under `game/src/` (sites, state, missions, events, boarding, crew, scenes, chart, flight, survey, hud, input, audio, shots, main).

## License

MIT — see [LICENSE](LICENSE).

---
Built for make.fun · owner Francis-G-Liu · ref=weyfgvzj
