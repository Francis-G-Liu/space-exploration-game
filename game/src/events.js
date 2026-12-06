// Chart events: small dilemmas that change the next move. Each choice
// applies a delta and returns the log line that records what happened.

import { applyDelta, rng } from "./state.js";
import { SITES, sectorUnlocked } from "./sites.js";

export const EVENTS = [
  {
    id: "flare", kicker: "SOLAR WEATHER", title: "A solar flare rolls toward us",
    body: "The corona coughs out a wall of charged light. Ride it and the sails will drink; shelter behind the nearest rock and we lose a sol to the shadow.",
    choices: [
      { label: "Ride the flare", detail: "+18 fuel, −8 hull", apply(s) { applyDelta(s, { fuel: 18, hull: -8 }); return "We rode the flare on singing sails: +18 fuel, and the hull paint will never be the same (−8 hull)."; } },
      { label: "Shelter in the shadow", detail: "−1 sol, crew rests +6 hull", apply(s) { applyDelta(s, { sols: -1, hull: 6 }); return "We sheltered in a rock's shadow for a sol. The crew patched seams and told stories (+6 hull)."; } },
    ],
  },
  {
    id: "signal", kicker: "DISTRESS SIGNAL", title: "A beacon pulses off the lane",
    body: "A cargo pod, tumbling and cold, still calling for help a century late. Boarding is quick work — if the pod is really empty.",
    choices: [
      { label: "Board the pod", detail: "loot or trouble, coin-flip", apply(s) { if (rng(s) > 0.45) { applyDelta(s, { samples: 3, credits: 25 }); return "The pod held sealed sample cases and a cash box: +3 samples, +25 credits. The beacon finally rests."; } applyDelta(s, { hull: -10, samples: 1 }); return "A micrometeorite nest burst on the hull (−10). We still salvaged +1 sample from the wreckage."; } },
      { label: "Log it and fly on", detail: "+1 probe from the beacon's battery", apply(s) { applyDelta(s, { probes: 1 }); return "We logged the pod for the guild and harvested its beacon battery: +1 probe."; } },
    ],
  },
  {
    id: "stowaway", kicker: "UNEXPECTED PASSENGER", title: "A cartographer was hiding in the hold",
    body: "She charted half the Drift before her ship gave out, and she will trade her notes for passage and a modest fee.",
    choices: [
      { label: "Pay her fee", detail: "−15 credits, reveals 3 sites", apply(s) { applyDelta(s, { credits: -15 }); const hidden = SITES.filter((x) => !s.scanned[x.id] && sectorUnlocked(s, x.sector)).slice(0, 3); for (const x of hidden) s.scanned[x.id] = true; return `Her notes are gold: ${hidden.map((x) => x.name).join(", ") || "nothing new"} revealed on the chart.`; } },
      { label: "Drop her at the next depot", detail: "+20 credits reward", apply(s) { applyDelta(s, { credits: 20 }); return "The harbour guild pays a finder's fee for returned cartographers: +20 credits. She waved. Probably."; } },
    ],
  },
  {
    id: "comet", kicker: "COMET CROSSING", title: "A comet sheds its tail across our lane",
    body: "Pristine ice, glittering with rare salts. Chasing it burns fuel; the harvest could fill the hold.",
    choices: [
      { label: "Chase the comet", detail: "−12 fuel, +4 samples", apply(s) { applyDelta(s, { fuel: -12, samples: 4 }); return "We matched the comet's arc and netted its tail: +4 samples of comet ice."; } },
      { label: "Watch it pass", detail: "the crew breathes easier, +4 hull care", apply(s) { applyDelta(s, { hull: 4 }); return "We watched the comet go. Some sols are for looking. The crew checked every seam twice (+4 hull)."; } },
    ],
  },
  {
    id: "toll", kicker: "GYRE TOLL", title: "Wreckers demand a toll",
    body: "Two patched cutters flank the lane, polite as tax collectors. Their price is small. Their aim, if refused, is not.",
    choices: [
      { label: "Pay the toll", detail: "−20 credits", apply(s) { applyDelta(s, { credits: -20 }); return "We paid the gyre toll and got a receipt, stamped and everything. −20 credits."; } },
      { label: "Run the lane", detail: "−12 hull, keep the credits", apply(s) { applyDelta(s, { hull: -12 }); return "We ran the lane through a hail of warning shots (−12 hull). The toll-keepers applauded. Probably."; } },
    ],
  },
  {
    id: "gardener", kicker: "SEED VAULT DRONE", title: "A gardener tends a drifting vault",
    body: "An ancient drone circles a seed vault, pruning frost from its hull with infinite patience. It offers a trade in blinking semaphore: specimens for charts.",
    choices: [
      { label: "Trade specimens for its charts", detail: "−2 samples, +2 probes, 2 sites revealed", apply(s) { if (s.samples >= 2) { applyDelta(s, { samples: -2, probes: 2 }); const hidden = SITES.filter((x) => !s.scanned[x.id] && sectorUnlocked(s, x.sector)).slice(0, 2); for (const x of hidden) s.scanned[x.id] = true; return `The drone accepts two cases like communion wafers. Its charts resolve ${hidden.map((x) => x.name).join(" and ") || "nothing new"}, and it presses +2 probes into the airlock.`; } applyDelta(s, { probes: 1 }); return "We have no specimens to trade. The drone, after a long pause, gifts us +1 probe anyway. Gardeners are like that."; } },
      { label: "Take its spare fuel cell", detail: "+14 fuel, −1 sol coupling it", apply(s) { applyDelta(s, { fuel: 14, sols: -1 }); return "A sol of careful coupling and the cell is ours: +14 fuel. The drone waves a pruning arm as we leave."; } },
    ],
  },
  {
    id: "echo", kicker: "YOUR OWN VOICE", title: "A transmission in your own voice",
    body: "The comms catch a message in the captain's voice, timestamped next sol: “Mind the quiet between bells. Chart what the static hides.” The log has no record of sending it.",
    choices: [
      { label: "Heed the warning", detail: "−10 fuel detour, 2 sites revealed, +1 probe", apply(s) { applyDelta(s, { fuel: -10, probes: 1 }); const hidden = SITES.filter((x) => !s.scanned[x.id] && sectorUnlocked(s, x.sector)).slice(0, 2); for (const x of hidden) s.scanned[x.id] = true; return `We swing wide of the quiet lane (−10 fuel). The detour's long scan resolves ${hidden.map((x) => x.name).join(" and ") || "nothing new"}, and a derelict buoy yields +1 probe.`; } },
      { label: "Log it as a curiosity", detail: "+15 credits guild anomaly bounty", apply(s) { applyDelta(s, { credits: 15 }); return "The guild pays a standing bounty for time-slip curiosities: +15 credits. Ilo files it under 'bells, quiet between'."; } },
    ],
  },
  {
    id: "nebula", kicker: "QUIET NEBULA", title: "The nebula is calm and warm",
    body: "A pocket of still, sunlit gas. A sol spent drifting here would let the crew do deep repairs — but the charter clock ticks.",
    choices: [
      { label: "Drift and repair", detail: "−1 sol, +14 hull", apply(s) { applyDelta(s, { sols: -1, hull: 14 }); return "A sol of deep repairs in warm stillness: +14 hull. The ship feels young again."; } },
      { label: "Press on", detail: "+8 fuel scooped in passing", apply(s) { applyDelta(s, { fuel: 8 }); return "We skimmed the nebula's edge on the way through: +8 fuel, and no time lost."; } },
    ],
  },
];

export function pickEvent(state) {
  const pool = EVENTS.filter((e) => e.id !== state.lastEventId);
  const ev = pool[Math.floor(rng(state) * pool.length)];
  state.lastEventId = ev.id;
  return ev;
}
