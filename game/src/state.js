// Run state for one expedition: resources, chart knowledge, keys and the log.

import { SITES } from "./sites.js";

export const START = { fuel: 70, hull: 100, probes: 4, samples: 0, credits: 40, morale: 3, sols: 45 };
export const CAPS = { fuel: 120, hull: 100, probes: 12, samples: 40, morale: 6 };

export function newRun(seed) {
  const siteSector = {};
  for (const s of SITES) siteSector[s.id] = s.sector;
  return {
    seed, rngState: seed >>> 0,
    fuel: START.fuel, hull: START.hull, probes: START.probes,
    samples: START.samples, credits: START.credits, morale: START.morale, sols: START.sols,
    at: "haven", selected: "vesper",
    scanned: { haven: true }, surveyed: {}, siteSector,
    keys: { driftKey: false, cinderCipher: false },
    upgrades: { engine: false },
    log: [], missionsClaimed: {}, soldSamples: 0, phase: "chart",
    over: false, ending: null,
  };
}

// Small deterministic RNG so a run replays identically from its seed.
export function rng(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

export function clampResources(state) {
  state.fuel = Math.max(0, Math.min(CAPS.fuel, state.fuel));
  state.hull = Math.max(0, Math.min(CAPS.hull, state.hull));
  state.probes = Math.max(0, Math.min(CAPS.probes, state.probes));
  state.samples = Math.max(0, Math.min(CAPS.samples, state.samples));
  state.morale = Math.max(0, Math.min(CAPS.morale, state.morale));
  state.credits = Math.max(0, state.credits);
  state.sols = Math.max(0, state.sols);
}

export function applyDelta(state, delta) {
  for (const [k, v] of Object.entries(delta || {})) {
    if (k in state) state[k] += v;
  }
  clampResources(state);
}

export function addLog(state, text, kind = "") {
  state.log.unshift({ sol: START.sols - state.sols + 1, text, kind });
  if (state.log.length > 60) state.log.length = 60;
}

export function surveyedCount(state) {
  return Object.values(state.surveyed).filter(Boolean).length;
}

export function finalScore(state) {
  const missions = Object.keys(state.missionsClaimed).length;
  return surveyedCount(state) * 100
    + state.soldSamples * 6
    + missions * 150
    + state.credits
    + state.fuel + state.hull
    + state.morale * 25
    + (state.surveyed.ember ? 500 : 0);
}

export function checkEnding(state) {
  if (state.surveyed.ember) return { kind: "win", title: "THE CROWN IS CHARTED", text: "The First Ember is on the chart, the charter is complete, and the Kestrel of Hours turns for home with a full hold and a fuller log." };
  if (state.hull <= 0) return { kind: "hull", title: "THE HULL GIVES WAY", text: "One strike too many. The crew takes to the pods, and the reach keeps the Kestrel. The log, at least, was transmitted." };
  if (state.sols <= 0) return { kind: "time", title: "THE CHARTER LAPSES", text: "Forty-five sols, spent. The guild recalls the charter, but every site you charted stays charted — the next expedition starts from your map." };
  if (state.fuel <= 0) return { kind: "stranded", title: "BECALMED IN THE DARK", text: "The tanks run dry between lights. A rescue tug will come, eventually, and the log will make fine reading on the way home." };
  if (state.phase === "chart" && isStranded(state)) return { kind: "stranded", title: "BECALMED IN THE DARK", text: "The tanks hold dregs, but no lit dock is within reach and nothing aboard will buy the difference. A rescue tug will come, eventually — and the log will make fine reading on the way home." };
  return null;
}

// Stranded: no affordable jump to any open site, and no depot remedy at hand.
function isStranded(state) {
  const here = SITES.find((s) => s.id === state.at);
  if (!here) return false;
  // An unsurveyed site may still yield the fuel or cargo that saves the run.
  if (!state.surveyed[here.id]) return false;
  if (here.kind === "depot" && (state.samples > 0 || state.credits >= 20)) return false;
  let minCost = Infinity;
  for (const s of SITES) {
    if (s.id === here.id) continue;
    const open = s.sector <= 1 || (s.sector === 2 ? state.keys.driftKey : state.keys.cinderCipher);
    if (!open) continue;
    const d = Math.hypot(s.x - here.x, s.y - here.y);
    const base = Math.round(d / 14);
    const cost = state.upgrades.engine ? Math.max(4, Math.round(base * 0.7)) : base;
    if (cost < minCost) minCost = cost;
  }
  return state.fuel < minCost;
}
