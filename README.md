# STARHOLLOW — a charting expedition

[![make.fun](https://img.shields.io/badge/make.fun-live-57e6c9)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=weyfgvzj)

A complete, original space exploration game that plays offline in a desktop browser from its own files. You command the *Kestrel of Hours*, a charting ship with 45 sols to map the Starhollow reach: **21 sites across 4 sectors**, a six-step charter, and two locked sectors whose keys must be earned.

## How to play

- **Chart** — click a site to plot a route. The amber dashed ring is your fuel range; the route label shows fuel, sols and hazard. **Scan** spends a probe to reveal a site's yield before you commit.
- **Flight** — launch flies the route in real time: thrust with **W/↑** (or hold the mouse / touch THRUST), turn with **A/D**, drift persists, asteroids cost hull, and the solar-wind lane pushes you sideways. Reach the green arrival ring.
- **Survey** — land to haul samples, fuel, probes and gate keys. Discoveries land in the expedition log.
- **Anomaly scan** — anomalies (Mothlight, Choir Static) demand a timing pulse: stop the expanding ring inside the bright band three times.
- **Trade** — samples sell for more the further out you carry them (8 → 14 → 22 → 30 credits per case). Depots sell fuel, hull patches and probes.
- **Charter** — six steps: chart the Shoals, ring the Widow's Bell for the drift key, work the Verge, hear Choir Static for the cinder cipher, ride the Drift, and chart the First Ember. Win, or end becalmed, broken, or out of sols — the debrief scores every expedition.

Keyboard: Tab cycles sites, Enter launches/surveys, S scans, Space pulses. Touch controls appear on small screens; the layout is playable at 390px.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Static files only — no build step, no network requests. Source is split one job per file under `game/src/` (sites, missions, events, state, chart, flight, survey, hud, render, input, audio, shots).

## License

MIT — see [LICENSE](LICENSE).

---
Built for make.fun · owner Francis-G-Liu · ref=weyfgvzj
