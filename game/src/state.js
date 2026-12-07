// Run state: resources, chart knowledge, keys, log.

import { SITES, sectorUnlocked, jumpCost, wormholeReady } from "./sites.js";

export const START = { fuel: 80, hull: 100, probes: 5, samples: 0, credits: 50, sols: 50 };
export const BASE_CAPS = { fuel: 140, hull: 100, probes: 12, samples: 40 };

export function capsFor(state) {
  return {
    fuel: BASE_CAPS.fuel + (state.upgrades.tanks ? 40 : 0),
    hull: BASE_CAPS.hull + (state.upgrades.plating ? 40 : 0),
    probes: BASE_CAPS.probes,
    samples: BASE_CAPS.samples,
  };
}

export function newRun(seed) {
  const siteSector = {};
  for (const s of SITES) siteSector[s.id] = s.sector;
  return {
    seed, rngState: seed >>> 0,
    fuel: START.fuel, hull: START.hull, probes: START.probes,
    samples: START.samples, credits: START.credits, sols: START.sols,
    at: "haven", selected: "vesper",
    scanned: { haven: true }, surveyed: {}, siteSector,
    keys: { driftKey: false, cinderCipher: false },
    starKeys: 0,
    upgrades: { engine: false, plating: false, scanner: false, tanks: false },
    contracts: [], contractsDone: 0, contractSeq: 0,
    relay: null,
    log: [], questsClaimed: {}, soldSamples: 0,
    blindSurveyed: {}, crewSeen: {}, crewLine: "",
    stats: { jumps: 0, scans: 0, hits: 0, eventsSeen: 0, surveys: 0, bestSale: 0, boardings: 0, escorts: 0, relays: 0 },
    phase: "title", over: false, ending: null, lastEventId: "",
  };
}

// Deterministic RNG: a run replays identically from its seed.
export function rng(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

export function clampResources(state) {
  const caps = capsFor(state);
  state.fuel = Math.max(0, Math.min(caps.fuel, state.fuel));
  state.hull = Math.max(0, Math.min(caps.hull, state.hull));
  state.probes = Math.max(0, Math.min(caps.probes, state.probes));
  state.samples = Math.max(0, Math.min(caps.samples, state.samples));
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

export function scannedCount(state) {
  return Object.values(state.scanned).filter(Boolean).length;
}

// Sites surveyed with no probe scan first (blind contracts pay for it).
export function blindSurveyCount(state) {
  return Object.values(state.blindSurveyed).filter(Boolean).length;
}

// Score with a readable debrief breakdown.
export function finalScore(state) {
  const quests = Object.keys(state.questsClaimed).length;
  const lines = [
    ["Sites surveyed ×100", surveyedCount(state) * 100],
    ["Charter steps ×150", quests * 150],
    ["Samples sold ×6", state.soldSamples * 6],
    ["Contracts fulfilled ×40", state.contractsDone * 40],
    ["Credits in hand", state.credits],
    ["Fuel + hull remaining", state.fuel + state.hull],
    ["Star keys ×75", state.starKeys * 75],
    ["Derelicts boarded ×50", state.stats.boardings * 50],
    ["Blind surveys ×30", blindSurveyCount(state) * 30],
    ["Relays completed ×60", state.stats.relays * 60],
    ["Vault opened", state.surveyed.vault ? 300 : 0],
    ["First Light charted", state.surveyed.heart ? 500 : 0],
  ];
  const total = lines.reduce((a, [, v]) => a + v, 0);
  return { total, lines };
}

export function gradeFor(score, won) {
  if (won && score >= 2600) return "S";
  if (score >= 2100) return "A";
  if (score >= 1500) return "B";
  if (score >= 900) return "C";
  return "D";
}

// Honours: seals for different ways of flying the reach.
export function honours(state) {
  const surveyed = surveyedCount(state);
  return [
    { id: "first", label: "FIRST CHART", earned: surveyed >= 1 },
    { id: "keys", label: "KEYBEARER", earned: state.keys.driftKey && state.keys.cinderCipher },
    { id: "vault", label: "VAULT OPENER", earned: !!state.surveyed.vault },
    { id: "gyre", label: "GYRE RIDER", earned: !!state.surveyed.gyremouth && !!state.surveyed.crownmouth },
    { id: "hold", label: "FULL HOLD", earned: state.soldSamples >= 20 },
    { id: "trader", label: "FAR TRADER", earned: state.stats.bestSale >= 200 },
    { id: "untouched", label: "UNTOUCHED", earned: !!state.surveyed.heart && state.hull >= 90 },
    { id: "carto", label: "CARTOGRAPHER", earned: surveyed >= 18 },
    { id: "contract", label: "CONTRACT KEEPER", earned: state.contractsDone >= 4 },
    { id: "storm", label: "STORM RIDER", earned: state.stats.eventsSeen >= 3 },
    { id: "wreckdiver", label: "WRECK DIVER", earned: state.stats.boardings >= 3 },
    { id: "shepherd", label: "POD SHEPHERD", earned: state.stats.escorts >= 1 },
    { id: "blind", label: "SIGHT-UNSEEN", earned: blindSurveyCount(state) >= 2 },
    { id: "relay", label: "RELAY RUNNER", earned: state.stats.relays >= 1 },
  ];
}

export function checkEnding(state) {
  if (state.surveyed.heart) return { kind: "win", title: "THE CROWN IS CHARTED", text: "First Light is on the chart, the charter is complete, and the Lumen of Hours turns for home with a full hold and a fuller log." };
  if (state.hull <= 0) return { kind: "hull", title: "THE HULL GIVES WAY", text: "One strike too many. The crew takes to the pods, and the reach keeps the Lumen. The log, at least, was transmitted." };
  if (state.sols <= 0) return { kind: "time", title: "THE CHARTER LAPSES", text: "Fifty sols, spent. The guild recalls the charter, but every site you charted stays charted — the next expedition starts from your map." };
  if (state.fuel <= 0) return { kind: "stranded", title: "BECALMED IN THE DARK", text: "The tanks run dry between lights. A rescue tug will come, eventually, and the log will make fine reading on the way home." };
  if (state.phase === "chart" && isStranded(state)) return { kind: "stranded", title: "BECALMED IN THE DARK", text: "The tanks hold dregs, but no lit dock is within reach and nothing aboard will buy the difference. A rescue tug will come, eventually — and the log will make fine reading on the way home." };
  return null;
}

// Stranded: no affordable jump out, and no remedy at hand.
function isStranded(state) {
  const here = SITES.find((s) => s.id === state.at);
  if (!here) return false;
  // An unsurveyed site may still yield saving fuel or cargo.
  if (!state.surveyed[here.id]) return false;
  if (here.kind === "depot" && (state.samples > 0 || state.credits >= 12)) return false;
  // A charted gyre mouth is a free way out, whatever the tanks say.
  if (wormholeReady(state, here)) return false;
  let minCost = Infinity;
  for (const s of SITES) {
    if (s.id === here.id) continue;
    if (!sectorUnlocked(state, s.sector)) continue;
    minCost = Math.min(minCost, jumpCost(here, s, state));
  }
  return state.fuel < minCost;
}
