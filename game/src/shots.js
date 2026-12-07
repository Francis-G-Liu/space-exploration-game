// Deterministic screenshot states (?shot=cover|flight|boarding|end):
// real game states staged for the dossier portraits. The cover keeps
// the title over a live mid-expedition chart: goal, ship, route, site
// detail, charter progress, relay chain and objective markers at once.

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
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall"]);
    scanSites(state, ["bell", "emberport", "moth", "shoalrest"]);
    state.at = "vesper";
    state.selected = "bell";
    applyDelta(state, { sols: -4, samples: 5 });
    api.claimProgress(); // claims step 1, lays relay chain 1; Ilo's lines land in the log
    addLog(state, "The Bellwether is plotted: a derelict with the drift key in her nav shrine. We board her next — dock, EVA or hail, then three rooms of loot and risk.", "find");
    if (state.relay) {
      addLog(state, `Relay chain ${state.relay.chain} is laid: survey ${siteById(state.relay.nearId).name}, sell ${state.relay.sellNeed} samples, then survey ${siteById(state.relay.farId).name} — paid at every stage. The teal diamond marks the near mark; the gold star marks the charter.`, "quest");
    }
    return;
  }
  if (name === "flight") {
    state.phase = "chart";
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall"]);
    scanSites(state, ["bell", "emberport", "cinderflats"]);
    api.claimProgress();
    applyDelta(state, { sols: -5, samples: 6 });
    api.stageFlightShot("glassfall", "bell");
    addLog(state, "Launched from Glassfall toward Bellwether (22 fuel, 2 sols).", "");
    return;
  }
  if (name === "boarding") {
    state.phase = "chart";
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall"]);
    scanSites(state, ["bell", "emberport"]);
    state.at = "bell";
    state.selected = "bell";
    applyDelta(state, { sols: -6, samples: 5, hull: -6 });
    api.claimProgress();
    api.beginBoarding();
    api.chooseBoardingChoice(2); // hail with a probe: risks priced in the open
    api.chooseBoardingChoice(0); // search the pews -> room 2 panel
    return;
  }
  if (name === "end") {
    state.phase = "chart";
    chartSites(state, ["haven", "vesper", "tidepool", "glassfall", "kettle", "emberport", "cinderflats", "bell", "solace", "forge", "gyre", "psalm", "pale", "archive", "gyremouth", "crownmouth", "ashfall", "vigil", "secondbell", "vault", "heart"]);
    state.at = "heart";
    state.selected = "heart";
    applyDelta(state, { sols: -31, hull: -12 });
    state.soldSamples = 24;
    state.contractsDone = 6;
    state.stats.bestSale = 238;
    state.stats.eventsSeen = 5;
    state.stats.jumps = 19;
    state.stats.hits = 3;
    state.stats.scans = 11;
    state.stats.boardings = 3;
    state.stats.escorts = 1;
    state.stats.relays = 1;
    api.claimProgress();
    api.finishExpedition();
  }
}
