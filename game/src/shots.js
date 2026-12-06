// Deterministic screenshot states (?shot=cover|map|event|end): each one is a
// real game state reached through the game's own systems, staged for the
// dossier portraits. Also exposes the test hooks the smoke suite drives.

import { siteById } from "./sites.js";
import { addLog, applyDelta } from "./state.js";
import { surveyHaul } from "./survey.js";

function chartSites(state, ids) {
  for (const id of ids) {
    const site = siteById(id);
    if (site && !state.surveyed[id]) surveyHaul(state, site);
  }
}

function scanSites(state, ids) {
  for (const id of ids) state.scanned[id] = true;
}

export function applyShot(state, name, api) {
  if (name === "cover") {
    state.phase = "title";
    scanSites(state, ["vesper", "tidepool", "glassfall", "shoalrest"]);
    addLog(state, "The contract board posts three fresh offers. Every detour can pay for itself.", "quest");
    return;
  }
  if (name === "map") {
    state.phase = "chart";
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall", "emberport", "bell", "cinderflats"]);
    scanSites(state, ["moth", "psalm", "gyre", "pale", "archive", "gyremouth"]);
    state.at = "emberport";
    state.selected = "psalm";
    applyDelta(state, { fuel: -62, sols: -9, samples: 6 });
    api.claimProgress();
    addLog(state, "The drift key turns in its lock. Somewhere beyond the gyre, Psalm Static is already singing.", "quest");
    return;
  }
  if (name === "event") {
    state.phase = "chart";
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall", "emberport", "bell", "cinderflats", "solace"]);
    scanSites(state, ["moth", "psalm", "gyre"]);
    state.at = "psalm";
    state.selected = "psalm";
    applyDelta(state, { fuel: -24, sols: -12, samples: 5, hull: -9 });
    api.claimProgress();
    api.beginAnomaly(true);
    addLog(state, "CONTRACT FULFILLED — survey a derelict. +35 credits, +1 probe. The board draws a fresh offer.", "quest");
    addLog(state, "Psalm Static resolves into a chord. Three clean pulses will pick the cinder cipher out of it.", "find");
    return;
  }
  if (name === "end") {
    state.phase = "chart";
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall", "kettle", "emberport", "cinderflats", "bell", "solace", "forge", "gyre", "psalm", "pale", "archive", "gyremouth", "crownmouth", "ashfall", "vigil", "secondbell", "vault", "heart"]);
    state.at = "heart";
    state.selected = "heart";
    applyDelta(state, { sols: -31, hull: -12 });
    state.soldSamples = 24;
    state.contractsDone = 5;
    state.stats.bestSale = 238;
    state.stats.eventsSeen = 4;
    state.stats.jumps = 19;
    state.stats.hits = 3;
    state.stats.scans = 11;
    api.claimProgress();
    api.finishExpedition();
  }
}
