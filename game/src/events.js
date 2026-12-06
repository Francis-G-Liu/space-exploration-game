// Arrival events: rolled when the ship reaches a site. Two priced choices each.

export const EVENTS = [
  {
    id: "flare", title: "Solar flare",
    text: "A flare front rolls over the ship. Shields drink power, or we ride it out on the hull.",
    choices: [
      { label: "Burn fuel to shield (−8 fuel)", apply: { fuel: -8 }, outcome: "The flare breaks over the shields like surf. Fuel gauge dips; crew applauds." },
      { label: "Ride it out (−8 hull)", apply: { hull: -8 }, outcome: "The hull ticks and pings as it cools. A few plates will need attention." },
    ],
  },
  {
    id: "wreck", title: "Drifting wreck",
    text: "A cargo pod tumbles past, beacon still blinking. Grappling it costs time and a little hull paint.",
    choices: [
      { label: "Grapple it (+3 samples, −4 hull)", apply: { samples: 3, hull: -4 }, outcome: "The pod holds sealed sample cases. The grapple scar is cosmetic. Mostly." },
      { label: "Let it drift (+1 morale)", apply: { morale: 1 }, outcome: "We log its position for the next charter and fly on, unhurried." },
    ],
  },
  {
    id: "storm", title: "Ion storm",
    text: "Static crawls over the instruments. Push through on thrusters, or wait it out and lose a sol.",
    choices: [
      { label: "Push through (−10 fuel)", apply: { fuel: -10 }, outcome: "We shoulder through the static. The nav computer swears at us, then forgives us." },
      { label: "Wait it out (−1 sol, +1 morale)", apply: { sols: -1, morale: 1 }, outcome: "Cards, tea, and a storm watched from the warm side of the glass." },
    ],
  },
  {
    id: "beacon", title: "Distress beacon",
    text: "A prospector's beacon, weak but steady. Answering costs fuel; their gratitude might not be empty.",
    choices: [
      { label: "Answer it (−6 fuel, +2 probes)", apply: { fuel: -6, probes: 2 }, outcome: "We tow them clear. They insist on paying in probes. The reach looks after its own." },
      { label: "Log and fly on (−1 morale)", apply: { morale: -1 }, outcome: "We log the beacon and fly on. The mess is quieter than usual tonight." },
    ],
  },
  {
    id: "comet", title: "Comet tail",
    text: "A comet's tail crosses our path, thick with ice and rare dust. Scooping it is slow, lovely work.",
    choices: [
      { label: "Scoop the tail (+2 samples, +8 fuel)", apply: { samples: 2, fuel: 8 }, outcome: "Ice for the tanks, dust for the cases. The viewport sparkles for an hour." },
      { label: "Photograph and pass (+1 morale)", apply: { morale: 1 }, outcome: "The crew crowds the viewport. Some things are worth more than cargo." },
    ],
  },
  {
    id: "engine", title: "A whisper in the engine",
    text: "The chief engineer hears a new note in the drive. She can tune it now, or bank the parts for later.",
    choices: [
      { label: "Tune the drive (−20 credits, cheaper jumps)", apply: { credits: -20 }, upgrade: "engine", outcome: "The drive settles into a lower, thriftier hum. Long jumps will cost less from now on." },
      { label: "Bank the parts (+10 hull)", apply: { hull: 10 }, outcome: "Spare plates go where the hull needed them most. The whisper can wait." },
    ],
  },
];

export function rollEvent(rng) {
  if (rng() > 0.55) return null;
  return EVENTS[Math.floor(rng() * EVENTS.length)];
}
