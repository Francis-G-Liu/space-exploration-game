// The 24 chartable sites of the reach, grouped into four sectors.
// Coordinates live on a 1600x1000 chart; yields are what a survey hauls aboard.

export const SECTORS = [
  { id: 0, name: "Pale Shoals", color: "#57e6c9", deep: "#0e3a3a", sky: ["#0b2e3d", "#12495c"], samplePrice: 8, note: "Home waters. Safe, picked-over, and full of depots." },
  { id: 1, name: "Ember Verge", color: "#ffb454", deep: "#3a2408", sky: ["#2e1a08", "#57300f"], samplePrice: 15, note: "Warm currents and richer rocks. The Bellwether drifts here." },
  { id: 2, name: "Hollow Drift", color: "#b79cff", deep: "#241448", sky: ["#1a1038", "#33205e"], samplePrice: 24, note: "A slow gyre of wrecks and singing static. Needs the drift key." },
  { id: 3, name: "Crown of Cinders", color: "#ff7d9c", deep: "#3d0f22", sky: ["#2b0a1a", "#571f36"], samplePrice: 34, note: "The burned heart of the reach. Needs the cinder cipher." },
];

// kind: depot | planet | derelict | anomaly | station | wormhole | vault | heart
// art: planet painting style (banded | ringed | crater | ice | lava | ocean)
// hazard: 0 calm .. 3 brutal (asteroid density in flight)
// yield: hauled on survey; key: gate item granted on survey
export const SITES = [
  { id: "haven", name: "Haven Anchorage", sector: 0, kind: "depot", x: 170, y: 520, hazard: 0, yield: { credits: 20 }, lore: "The last lit dock before the dark. Fuel, patches and probes at honest prices.", find: "Docked at Haven Anchorage. The harbourmaster stamps our charter and wishes us luck." },
  { id: "vesper", name: "Vesper Prime", sector: 0, kind: "planet", art: "banded", x: 320, y: 370, hazard: 0, yield: { samples: 3, credits: 10 }, lore: "A dusk-lit world of glass plains. Easy first landfall for a new charter.", find: "Glass plains glitter under a permanent dusk. We bag three cases of prismatic sand." },
  { id: "tidepool", name: "Tidepool Nine", sector: 0, kind: "planet", art: "ocean", x: 430, y: 650, hazard: 1, yield: { samples: 2, fuel: 12 }, lore: "Shallow seas over a methane crust. Skimmers skim fuel-rich foam.", find: "The skimmers come back heavy with methane foam — refined on the spot into fuel." },
  { id: "kettle", name: "Kettle Rock", sector: 0, kind: "station", x: 250, y: 770, hazard: 1, yield: { probes: 2, samples: 1 }, lore: "A prospector's kettle-shaped habitat, still warm, crew long gone.", find: "Someone left the kettle on and two fresh probes in the rack. We take both, and leave a note." },
  { id: "glassfall", name: "Glassfall", sector: 0, kind: "planet", art: "crater", x: 530, y: 460, hazard: 1, yield: { samples: 4, credits: 15 }, lore: "Rain falls as glass here. Beautiful, and hard on hull paint.", find: "Glass rain sings on the hull. Between showers we gather four cases of fallen shards." },
  { id: "shoalrest", name: "Shoalrest Cache", sector: 0, kind: "depot", x: 120, y: 300, hazard: 0, yield: { fuel: 10 }, lore: "A sleepy fuel cache on the Shoals' northern lane.", find: "Shoalrest's keeper sells us fuel and a story about the Crown. Both are worth it." },
  { id: "emberport", name: "Emberport", sector: 1, kind: "depot", x: 650, y: 300, hazard: 1, yield: { credits: 15 }, lore: "A Verge trading post that pays better for samples than Haven does.", find: "Emberport's factor weighs our samples twice and pays without haggling. Noted." },
  { id: "cinderflats", name: "Cinder Flats", sector: 1, kind: "planet", art: "lava", x: 730, y: 570, hazard: 2, yield: { samples: 5, fuel: 8 }, lore: "Black dunes over buried lava tubes. Rich, hot, and restless.", find: "The dunes shift under the lander. We dig fast and haul five cases of cinder glass." },
  { id: "bell", name: "Bellwether", sector: 1, kind: "derelict", x: 810, y: 390, hazard: 2, yield: { samples: 2, credits: 25 }, key: "driftKey", lore: "A colony hulk whose bell still tolls in the solar wind. Her drift key opens the gyre.", find: "We board the Bellwether through a torn chapel. In the nav shrine: the drift key, still warm." },
  { id: "solace", name: "Solace Reef", sector: 1, kind: "planet", art: "ice", x: 690, y: 770, hazard: 1, yield: { samples: 3, hull: 10 }, lore: "Coral of frozen gas grows in the lee of a dead star. Restful, somehow.", find: "The reef hums at a frequency that loosens shoulders. Crew patches the hull in good spirits." },
  { id: "forge", name: "Quiet Forge", sector: 1, kind: "station", x: 890, y: 630, hazard: 2, yield: { probes: 3, credits: 20 }, lore: "An automated forge that still finishes orders placed a century ago.", find: "The forge delivers three probes and a century-old invoice. We pay the invoice. It feels right." },
  { id: "moth", name: "Mothlight", sector: 1, kind: "anomaly", x: 950, y: 250, hazard: 2, yield: { samples: 4, credits: 30 }, lore: "A swarm of luminous motes that orbit nothing. They gather around warm hulls.", find: "The motes braid themselves into our wake. For an hour, the ship wears a living lantern." },
  { id: "gyre", name: "Gyre Market", sector: 2, kind: "depot", x: 1030, y: 730, hazard: 2, yield: { credits: 20 }, lore: "Wreckers and traders ride the gyre together. Samples fetch Drift prices here.", find: "Gyre Market: everyone is selling, everyone is buying, nobody asks where anything came from." },
  { id: "psalm", name: "Psalm Static", sector: 2, kind: "anomaly", x: 1090, y: 480, hazard: 2, yield: { samples: 3, credits: 40 }, key: "cinderCipher", lore: "Radio static that harmonises. A patient scan can pick the cinder cipher out of the chord.", find: "Three tones lock, the static resolves into a chord — and inside it, the cinder cipher." },
  { id: "pale", name: "Pale Meridian", sector: 2, kind: "planet", art: "ice", x: 1190, y: 300, hazard: 3, yield: { samples: 6, fuel: 10 }, lore: "A white world bisected by a canyon that glows at noon. The rocks here bite.", find: "The glowing canyon is a river of slow light. We fill six cases and leave before it notices us." },
  { id: "archive", name: "Drowned Archive", sector: 2, kind: "derelict", x: 1250, y: 590, hazard: 3, yield: { samples: 4, probes: 2, credits: 35 }, lore: "A library ship, flooded with frozen coolant, shelves still in order.", find: "Frozen shelves, perfect order. We recover star-charts older than the charter itself." },
  { id: "lantern", name: "Lantern Deep", sector: 2, kind: "planet", art: "ocean", x: 1130, y: 870, hazard: 2, yield: { samples: 5, hull: 12 }, lore: "Bioluminescent trenches under black ice. The light down there is patient.", find: "Under the ice, something vast turns over in its sleep. We take our samples and whisper goodbye." },
  { id: "gyremouth", name: "Gyre Mouth", sector: 2, kind: "wormhole", x: 940, y: 565, hazard: 2, yield: { credits: 30 }, lore: "A slow whirlpool in spacetime. Its far mouth opens in the Crown — chart both ends to ride it.", find: "We sound the Gyre Mouth and mark its twin. The gyre will carry us across the reach for free." },
  { id: "ashfall", name: "Ashfall Prime", sector: 3, kind: "planet", art: "lava", x: 1370, y: 430, hazard: 3, yield: { samples: 7, credits: 40 }, lore: "Ash falls upward here, toward a sky that burned long ago.", find: "Ash rises past the viewport like slow snow in reverse. Seven cases of it, and a strange quiet." },
  { id: "vigil", name: "Vigil Station", sector: 3, kind: "station", x: 1340, y: 710, hazard: 3, yield: { fuel: 20, probes: 2 }, lore: "The last station of the Crown watch. Its beacon has burned for ninety years.", find: "The beacon keeper's log ends mid-sentence. We top up fuel, relight the beacon, and sign the log." },
  { id: "secondbell", name: "Second Bell", sector: 3, kind: "derelict", x: 1460, y: 240, hazard: 3, yield: { samples: 5, credits: 60 }, lore: "Sister ship to the Bellwether, broken on the Crown's outer reef. Her bell is silent.", find: "The Second Bell's chapel holds a bell with no clapper. We ring it once with a wrench. For luck." },
  { id: "crownmouth", name: "Crown Mouth", sector: 3, kind: "wormhole", x: 1280, y: 120, hazard: 3, yield: { credits: 30 }, lore: "The far mouth of the gyre whirlpool. Step through and the Drift is a heartbeat away.", find: "The Crown Mouth turns above us, patient as a held breath. The way back is charted." },
  { id: "vault", name: "Cartographer's Vault", sector: 3, kind: "vault", x: 1470, y: 820, hazard: 3, yield: { samples: 6, credits: 120 }, lore: "A sealed chart-vault of the first cartographers. It opens only to three star keys.", find: "Three star keys turn together. Inside: the first chart of the reach, and a fortune in sealed samples." },
  { id: "heart", name: "First Light", sector: 3, kind: "heart", x: 1500, y: 520, hazard: 3, yield: { samples: 8, credits: 100 }, lore: "The heart of the Crown: a coal of star-stuff that never cooled. Chart it, and the charter is complete.", find: "First Light beats like a slow heart. We chart it, name it, and the whole reach feels smaller — and ours." },
];

export const WORMHOLE_PAIR = { gyremouth: "crownmouth", crownmouth: "gyremouth" };

export function siteById(id) { return SITES.find((s) => s.id === id); }

export function sectorUnlocked(state, sectorId) {
  if (sectorId <= 1) return true;
  if (sectorId === 2) return !!state.keys.driftKey;
  if (sectorId === 3) return !!state.keys.cinderCipher;
  return false;
}

export function gateHint(sectorId) {
  if (sectorId === 2) return "Locked — recover the drift key from the Bellwether.";
  if (sectorId === 3) return "Locked — win the cinder cipher from Psalm Static.";
  return "";
}

export function jumpCost(from, to, state) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const base = Math.round(d / 13);
  return state.upgrades.engine ? Math.max(4, Math.round(base * 0.7)) : base;
}

export function jumpSols(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.max(1, Math.round(d / 240));
}

// Chart pixels the current tanks can reach in one jump.
export function reachRadius(state) {
  const factor = state.upgrades.engine ? 0.7 : 1;
  return (state.fuel * 13) / factor;
}

// Nearest open depot to a site, for the return-safe ring and stranding checks.
export function nearestDepotCost(state, fromSite) {
  let best = Infinity;
  for (const s of SITES) {
    if (s.kind !== "depot" || s.id === fromSite.id) continue;
    if (!sectorUnlocked(state, s.sector)) continue;
    best = Math.min(best, jumpCost(fromSite, s, state));
  }
  return best;
}

export function wormholeReady(state, site) {
  const twin = WORMHOLE_PAIR[site.id];
  return !!(twin && state.surveyed[site.id] && state.surveyed[twin]);
}
