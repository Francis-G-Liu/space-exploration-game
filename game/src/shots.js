// Screenshot staging: deterministic mid-expedition states for the maker's shots.
// Used only with ?shot=cover|flight|scan|end; normal play never touches this.

import { newRun, addLog } from "./state.js";
import { siteById } from "./sites.js";
import { startFlight } from "./flight.js";
import { newAnomalyScan } from "./survey.js";

function midRun() {
  const s = newRun(20261204);
  s.fuel = 64; s.hull = 82; s.probes = 3; s.samples = 7; s.credits = 96; s.morale = 4; s.sols = 31;
  s.at = "vesper";
  s.surveyed = { haven: true, vesper: true, tidepool: true, glassfall: true, cinderflats: true, solace: true };
  s.scanned = { haven: true, vesper: true, tidepool: true, glassfall: true, cinderflats: true, solace: true, bell: true, emberport: true, moth: true };
  s.missionsClaimed = { m1: true };
  s.soldSamples = 6;
  addLog(s, `<b>Charter step complete — Chart the Shoals.</b> Reward: +30 credits from the harbour guild.`, "find");
  addLog(s, `<b>Discovery — Glassfall.</b> Glass rain sings on the hull. Between showers we gather four cases of fallen shards. <b>[+4 samples, +15 credits]</b>`, "find");
  addLog(s, `<b>Scan — Widow's Bell.</b> Yield: 2 sample cases, 25 credits, the DRIFT KEY. Approach: dense rocks.`, "find");
  addLog(s, `<b>Sold 6 sample cases</b> at Emberport for 84 credits (14/case in Ember Verge).`);
  addLog(s, `<b>Arrival at Vesper Prime.</b> Clean approach, no strikes.`);
  return s;
}

export function stageShot(name, api) {
  if (name === "cover") {
    const s = midRun();
    s.selected = "bell";
    api.state = s;
    api.refresh();
  } else if (name === "flight") {
    const s = midRun();
    s.phase = "flight";
    const f = startFlight(s, siteById("vesper"), siteById("bell"));
    f.x = f.lane - 400; f.y = 282; f.vx = 130; f.vy = -14; f.angle = -0.1; f.thrust = 1; f.hits = 1;
    for (let i = 0; i < 22; i++) f.trail.push({ x: f.x - i * 7, y: f.y + i * 1.1, a: 0.5 - i * 0.018 });
    api.state = s;
    api.flight = f;
    api.refresh();
  } else if (name === "scan") {
    const s = midRun();
    s.keys.driftKey = true;
    s.at = "choir"; s.selected = "choir";
    s.surveyed.bell = true; s.scanned.choir = true;
    s.missionsClaimed = { m1: true, m2: true, m3: true };
    addLog(s, `<b>Discovery — Widow's Bell.</b> We board the Bell through a torn chapel. In the nav shrine: the drift key, still warm. <b>[+2 samples, +25 credits]</b>`, "find");
    addLog(s, `<b>The Hollow Drift is open.</b> The drift key turns in a lock that is mostly metaphor, and entirely real.`, "find");
    s.phase = "anomaly";
    const a = newAnomalyScan(siteById("choir"));
    a.hits = 2; a.ring = 0.7; a.speed = 0.9;
    api.state = s;
    api.anomaly = a;
    api.refresh();
  } else if (name === "end") {
    const s = midRun();
    s.keys.driftKey = true; s.keys.cinderCipher = true;
    s.at = "ember"; s.selected = "ember";
    s.surveyed = { haven: true, vesper: true, tidepool: true, glassfall: true, cinderflats: true, solace: true, bell: true, forge: true, choir: true, gyre: true, pale: true, archive: true, ashfall: true, vigil: true, ember: true };
    s.missionsClaimed = { m1: true, m2: true, m3: true, m4: true, m5: true, m6: true };
    s.fuel = 38; s.hull = 64; s.probes = 2; s.samples = 11; s.credits = 214; s.morale = 5; s.sols = 9; s.soldSamples = 18;
    addLog(s, `<b>Discovery — First Ember.</b> The First Ember beats like a slow heart. We chart it, name it, and the whole reach feels smaller — and ours. <b>[+8 samples, +100 credits]</b>`, "find");
    addLog(s, `<b>Charter step complete — Chart the First Ember.</b> Reward: +120 credits and the charter complete.`, "find");
    api.state = s;
    api.refresh();
    api.endIfNeeded();
  }
}
