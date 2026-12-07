// Crew voice: navigator Ilo Venn comments from the chart table. Every
// line also lands in the log, so the voyage reads like a voyage.

import { addLog } from "./state.js";

export const NAVIGATOR = "ILO VENN · NAVIGATOR";

const LINES = {
  start: "Vesper Prime first, Captain. Easy glass, easy money — then we earn the dark.",
  sector1: "Ember Verge. The Bellwether is out here somewhere, still ringing. Listen for it.",
  sector2: "The Hollow Drift. Psalm Static is already in my teeth. Mind the gyre tolls.",
  sector3: "The Crown of Cinders. Ash falls upward here. So do we, if we are careful.",
  lowFuel: "Tanks are whispering, Captain. Next depot soon, or we drift on stories.",
  lowHull: "The hull is singing in the wrong key. Patch her before the rocks finish the verse.",
  lowSols: "The charter clock is loud now. Spend sols like they are sample cases.",
  holdFull: "Hold is nearly full. A depot further out would pay a fortune for this load.",
  quest_q1: "Shoals charted. The guild pays, and the Verge stops looking so far away.",
  quest_q2: "Drift key in hand. Somewhere past the gyre, Psalm Static just got louder.",
  quest_q3: "The Verge is worked. Emberport's factor owes us a drink and twenty fuel.",
  quest_q4: "Cinder cipher decoded. The Crown is open, Captain. No more excuses.",
  quest_q5: "Drift ridden, wreckers paid in favours. The Crown will not chart itself.",
  quest_q6: "Three star keys. The Vault waited a century; it can wait one jump.",
  quest_q7: "First Light. I have charted a hundred coasts, Captain. None of them beat like that.",
  anomaly: "That is not static. That is a chord with something locked inside it. Steady pulses.",
  gyreRide: "Hold your tea. The gyre folds the reach like a chart, and we are the crease.",
  vaultOpen: "Three keys, one door, a century of dust. The first cartographers had taste.",
  sellBig: "That sale just paid for the expedition twice over. Far water, far prices.",
  boarding_bell: "The Bellwether. Her bell tolls once a minute and nobody winds it. Dock gentle.",
  boarding_archive: "A library ship, frozen mid-sentence. Mind the coolant — it bites.",
  boarding_secondbell: "The Second Bell. Her sister rang; this one keeps the silence. Careful in there.",
  boardingHurt: "That deck was older than my caution. Patch up and press on, or pull back.",
  boardingDone: "Back aboard with the haul. The dead keep good stores, Captain.",
  boardingWithdraw: "Pulling back with what we can carry. The wreck keeps the rest — for now.",
  escortDone: "Pod delivered, beacon green. Shepherding pays better than it sounds.",
  blindDone: "Sight-unseen and surveyed. The patron pays for nerve, and we have it.",
  gyreRaceDone: "Both mouths charted against the clock. The gyre itself looks impressed.",
  relayStart: "A relay chain from the guild: near mark, a sold hold, far mark. Steady money.",
  relayStage: "Relay stage logged and paid. The chain rewards momentum.",
  relayDone: "Chain complete, Captain. The guild will lay another before the ink dries.",
};

export function crewSay(state, key) {
  const text = LINES[key];
  if (!text) return;
  state.crewLine = text;
  addLog(state, `Ilo, navigator: “${text}”`, "crew");
}

// One-shot lines: say once per run (sector first visits, milestones).
export function crewSayOnce(state, key) {
  if (state.crewSeen[key]) return;
  state.crewSeen[key] = true;
  crewSay(state, key);
}

export function crewSectorLine(state, sectorId) {
  if (sectorId >= 1 && sectorId <= 3) crewSayOnce(state, `sector${sectorId}`);
}

// Threshold warnings: fire on entering danger, re-arm on recovery.
export function crewWarnings(state) {
  warn(state, "lowFuel", state.fuel <= 22);
  warn(state, "lowHull", state.hull <= 30);
  warn(state, "lowSols", state.sols <= 8);
  warn(state, "holdFull", state.samples >= 34);
}

function warn(state, key, danger) {
  const flag = `warn_${key}`;
  if (danger && !state.crewSeen[flag]) {
    state.crewSeen[flag] = true;
    crewSay(state, key);
  } else if (!danger) {
    state.crewSeen[flag] = false;
  }
}

// The navigator's closing word on the debrief, by how the voyage ended.
export function crewDebrief(state, ending, grade) {
  if (ending.kind === "win") {
    if (grade === "S") return "Ilo's debrief note: “Textbook, Captain. The guild will teach this route.”";
    if (grade === "A") return "Ilo's debrief note: “A fine chart and a full hold. I would sail it again.”";
    return "Ilo's debrief note: “We brought the light home. The dents only prove we went.”";
  }
  if (ending.kind === "hull") return "Ilo's debrief note: “The Lumen rests where the rocks put her. Her chart sails on.”";
  if (ending.kind === "stranded") return "Ilo's debrief note: “Becalmed, not beaten. The tug crew will hear the whole story.”";
  return "Ilo's debrief note: “Fifty sols well spent. The next charter starts from our map.”";
}
