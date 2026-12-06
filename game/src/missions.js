// The seven-step charter and the contract board that pays for detours.

import { SITES, siteById, sectorUnlocked } from "./sites.js";
import { rng, surveyedCount, scannedCount } from "./state.js";

export const QUESTS = [
  {
    id: "q1", title: "Chart the Shoals", goal: "Survey 3 Pale Shoals sites",
    reward: { credits: 30 }, rewardText: "+30 credits from the harbour guild",
    progress: (s) => countSurveyed(s, 0), need: 3,
  },
  {
    id: "q2", title: "Ring the Bellwether", goal: "Board the Bellwether and take the drift key",
    reward: { probes: 2 }, starKey: true, rewardText: "+2 probes, star key I, and the Hollow Drift opens",
    progress: (s) => (s.keys.driftKey ? 1 : 0), need: 1,
  },
  {
    id: "q3", title: "Work the Verge", goal: "Survey 2 Ember Verge sites",
    reward: { fuel: 20 }, rewardText: "+20 fuel from Emberport's factor",
    progress: (s) => countSurveyed(s, 1), need: 2,
  },
  {
    id: "q4", title: "Hear the Psalm", goal: "Win the anomaly scan at Psalm Static",
    reward: { credits: 50 }, starKey: true, rewardText: "+50 credits, star key II, and the Crown of Cinders opens",
    progress: (s) => (s.keys.cinderCipher ? 1 : 0), need: 1,
  },
  {
    id: "q5", title: "Ride the Drift", goal: "Survey 2 Hollow Drift sites",
    reward: { hull: 20 }, rewardText: "+20 hull — the gyre wreckers owe us a favour",
    progress: (s) => countSurveyed(s, 2), need: 2,
  },
  {
    id: "q6", title: "Prove the Crown", goal: "Survey 3 Crown of Cinders sites",
    reward: { credits: 60 }, starKey: true, rewardText: "+60 credits and star key III — the Vault can open",
    progress: (s) => countSurveyed(s, 3), need: 3,
  },
  {
    id: "q7", title: "Chart First Light", goal: "Reach and survey First Light",
    reward: { credits: 120 }, rewardText: "+120 credits and the charter complete",
    progress: (s) => (s.surveyed.heart ? 1 : 0), need: 1,
  },
];

function countSurveyed(state, sector) {
  let n = 0;
  for (const id of Object.keys(state.surveyed)) {
    if (state.surveyed[id] && state.siteSector[id] === sector) n += 1;
  }
  return n;
}

export function questStates(state) {
  return QUESTS.map((q) => {
    const got = q.progress(state);
    return { ...q, got, done: got >= q.need, claimed: !!state.questsClaimed[q.id], active: false };
  });
}

export function activeQuest(state) {
  const states = questStates(state);
  const idx = states.findIndex((q) => !q.done);
  return idx === -1 ? null : { ...states[idx], index: idx };
}

// ---- Contract board: three standing offers, refreshed as they are fulfilled ----

const CONTRACT_KINDS = ["haul", "surveyKind", "scan", "visit", "surveySector", "escort", "blind", "gyre"];

// A blind-survey target must still be unscanned and unsurveyed; anything
// else and the patron's nerve test is already spoiled.
function blindTarget(state) {
  const open = SITES.filter((s) =>
    sectorUnlocked(state, s.sector) && !state.scanned[s.id] && !state.surveyed[s.id] &&
    s.id !== state.at && ["planet", "derelict", "station"].includes(s.kind));
  return open.length ? open[Math.floor(rng(state) * open.length)] : null;
}

function makeContract(state) {
  const kind = CONTRACT_KINDS[Math.floor(rng(state) * CONTRACT_KINDS.length)];
  const seq = ++state.contractSeq;
  if (kind === "haul") {
    const depots = SITES.filter((s) => s.kind === "depot" && sectorUnlocked(state, s.sector));
    const depot = depots[Math.floor(rng(state) * depots.length)];
    const n = 3 + Math.floor(rng(state) * 3);
    return { id: `c${seq}`, kind, title: `Haul ${n} samples to ${depot.name}`, need: n, targetId: depot.id, base: state.soldSamples, reward: { credits: 25 + n * 6 }, rewardText: `+${25 + n * 6} credits` };
  }
  if (kind === "surveyKind") {
    const kinds = ["planet", "derelict", "station", "anomaly"];
    const k = kinds[Math.floor(rng(state) * kinds.length)];
    const label = { planet: "a planet", derelict: "a derelict", station: "a station", anomaly: "an anomaly" }[k];
    return { id: `c${seq}`, kind, title: `Survey ${label}`, need: 1, targetKind: k, base: countKind(state, k), reward: { credits: 35, probes: 1 }, rewardText: "+35 credits, +1 probe" };
  }
  if (kind === "scan") {
    const n = 2 + Math.floor(rng(state) * 2);
    return { id: `c${seq}`, kind, title: `Scan ${n} uncharted sites`, need: n, base: scannedCount(state), reward: { credits: 30 }, rewardText: "+30 credits" };
  }
  if (kind === "visit") {
    const open = SITES.filter((s) => sectorUnlocked(state, s.sector) && !state.surveyed[s.id] && s.id !== state.at);
    const target = open.length ? open[Math.floor(rng(state) * open.length)] : siteById("vesper");
    return { id: `c${seq}`, kind, title: `Chart ${target.name}`, need: 1, targetId: target.id, base: 0, reward: { credits: 40 }, rewardText: "+40 credits" };
  }
  if (kind === "escort") {
    const depots = SITES.filter((s) => s.kind === "depot" && sectorUnlocked(state, s.sector) && s.id !== state.at);
    const depot = depots[Math.floor(rng(state) * depots.length)];
    return { id: `c${seq}`, kind, title: `Escort a cargo pod to ${depot.name}`, need: 1, targetId: depot.id, delivered: false, reward: { credits: 55, fuel: 10 }, rewardText: "+55 credits, +10 fuel" };
  }
  if (kind === "blind") {
    const target = blindTarget(state);
    if (target) {
      return { id: `c${seq}`, kind, title: `Survey ${target.name} sight-unseen`, need: 1, targetId: target.id, reward: { credits: 65, probes: 1 }, rewardText: "+65 credits, +1 probe" };
    }
    const n = 2;
    return { id: `c${seq}`, kind: "scan", title: `Scan ${n} uncharted sites`, need: n, base: scannedCount(state), reward: { credits: 30 }, rewardText: "+30 credits" };
  }
  if (kind === "gyre") {
    // The race needs both mouths reachable: Drift and Crown both open.
    if (!state.keys.driftKey || !state.keys.cinderCipher) {
      const open = SITES.filter((s) => sectorUnlocked(state, s.sector) && !state.surveyed[s.id] && s.id !== state.at);
      const target = open.length ? open[Math.floor(rng(state) * open.length)] : siteById("vesper");
      return { id: `c${seq}`, kind: "visit", title: `Chart ${target.name}`, need: 1, targetId: target.id, base: 0, reward: { credits: 40 }, rewardText: "+40 credits" };
    }
    const mouths = (state.surveyed.gyremouth ? 1 : 0) + (state.surveyed.crownmouth ? 1 : 0);
    if (mouths >= 2) {
      return { id: `c${seq}`, kind: "haul", title: "Haul 4 samples to Gyre Market", need: 4, targetId: "gyre", base: state.soldSamples, reward: { credits: 49 }, rewardText: "+49 credits" };
    }
    return { id: `c${seq}`, kind, title: "Race the gyre: chart both mouths in 9 sols", need: 2 - mouths, base: mouths, deadlineSols: state.sols - 9, reward: { credits: 90, probes: 2 }, rewardText: "+90 credits, +2 probes" };
  }
  const sector = Math.floor(rng(state) * 4);
  const names = ["Pale Shoals", "Ember Verge", "Hollow Drift", "Crown of Cinders"];
  return { id: `c${seq}`, kind: "surveySector", title: `Survey 2 ${names[sector]} sites`, need: 2, targetSector: sector, base: countSurveyed(state, sector), reward: { fuel: 15, credits: 20 }, rewardText: "+15 fuel, +20 credits" };
}

function countKind(state, kind) {
  let n = 0;
  for (const s of SITES) if (s.kind === kind && state.surveyed[s.id]) n += 1;
  return n;
}

export function contractProgress(state, c) {
  let got = 0;
  if (c.kind === "haul") got = state.soldSamples - c.base;
  else if (c.kind === "surveyKind") got = countKind(state, c.targetKind) - c.base;
  else if (c.kind === "scan") got = scannedCount(state) - c.base;
  else if (c.kind === "visit") got = state.surveyed[c.targetId] ? 1 : 0;
  else if (c.kind === "surveySector") got = countSurveyed(state, c.targetSector) - c.base;
  else if (c.kind === "escort") got = c.delivered ? 1 : 0;
  else if (c.kind === "blind") got = state.blindSurveyed[c.targetId] ? 1 : 0;
  else if (c.kind === "gyre") got = ((state.surveyed.gyremouth ? 1 : 0) + (state.surveyed.crownmouth ? 1 : 0)) - c.base;
  return Math.max(0, Math.min(c.need, got));
}

export function fillContracts(state) {
  while (state.contracts.length < 3) state.contracts.push(makeContract(state));
}

// Contracts that can no longer be fulfilled: a blind survey whose target
// got scanned, a gyre race whose window closed. Returns the log line.
export function contractVoid(state, c) {
  if (c.kind === "blind" && state.scanned[c.targetId] && !state.surveyed[c.targetId]) {
    return `CONTRACT VOID — ${siteById(c.targetId).name} was scanned; the patron wanted a sight-unseen survey. The board draws a fresh offer.`;
  }
  if (c.kind === "gyre" && state.sols < c.deadlineSols && contractProgress(state, c) < c.need) {
    return "CONTRACT LAPSED — the gyre race window closed. The board draws a fresh offer.";
  }
  return null;
}

export { surveyedCount };
