// The 21 chartable sites of the Starhollow reach, grouped into four sectors.
// Coordinates live on a 1600x1000 chart; yields are what a survey hauls aboard.

export const SECTORS = [
  { id: 0, name: "Haven Shoals", color: "#57e6c9", samplePrice: 8, note: "Home waters. Safe, picked-over, and full of depots." },
  { id: 1, name: "Ember Verge", color: "#ffb454", samplePrice: 14, note: "Warm currents and richer rocks. The Widow's Bell drifts here." },
  { id: 2, name: "The Hollow Drift", color: "#b79cff", samplePrice: 22, note: "A slow gyre of wrecks and singing static. Needs the drift key." },
  { id: 3, name: "Crown of Cinders", color: "#ff7d9c", samplePrice: 30, note: "The burned heart of the reach. Needs the cinder cipher." },
];

// kind: depot | planet | derelict | anomaly | station | heart
// hazard: 0 calm .. 3 brutal (asteroid density in flight)
// yield: hauled on survey; key: gate item granted on survey
export const SITES = [
  { id: "haven", name: "Haven Anchorage", sector: 0, kind: "depot", x: 180, y: 520, hazard: 0, yield: { credits: 20 }, lore: "The last lit dock before the dark. Fuel, patches and probes at honest prices.", find: "Docked at Haven Anchorage. The harbourmaster stamps our charter and wishes us luck." },
  { id: "vesper", name: "Vesper Prime", sector: 0, kind: "planet", x: 330, y: 380, hazard: 0, yield: { samples: 3, credits: 10 }, lore: "A dusk-lit world of glass plains. Easy first landfall for a new charter.", find: "Glass plains glitter under a permanent dusk. We bag three cases of prismatic sand." },
  { id: "tidepool", name: "Tidepool Nine", sector: 0, kind: "planet", x: 420, y: 640, hazard: 1, yield: { samples: 2, fuel: 12 }, lore: "Shallow seas over a methane crust. Skimmers skim fuel-rich foam.", find: "The skimmers come back heavy with methane foam — refined on the spot into fuel." },
  { id: "kettle", name: "Kettle Rock", sector: 0, kind: "station", x: 250, y: 760, hazard: 1, yield: { probes: 2, samples: 1 }, lore: "A prospector's kettle-shaped habitat, still warm, crew long gone.", find: "Someone left the kettle on and two fresh probes in the rack. We take both, and leave a note." },
  { id: "glassfall", name: "Glassfall", sector: 0, kind: "planet", x: 520, y: 470, hazard: 1, yield: { samples: 4, credits: 15 }, lore: "Rain falls as glass here. Beautiful, and hard on hull paint.", find: "Glass rain sings on the hull. Between showers we gather four cases of fallen shards." },
  { id: "emberport", name: "Emberport", sector: 1, kind: "depot", x: 640, y: 300, hazard: 1, yield: { credits: 15 }, lore: "A Verge trading post that pays better for samples than Haven does.", find: "Emberport's factor weighs our samples twice and pays without haggling. Noted." },
  { id: "cinderflats", name: "Cinder Flats", sector: 1, kind: "planet", x: 720, y: 560, hazard: 2, yield: { samples: 5, fuel: 8 }, lore: "Black dunes over buried lava tubes. Rich, hot, and restless.", find: "The dunes shift under the lander. We dig fast and haul five cases of cinder glass." },
  { id: "bell", name: "Widow's Bell", sector: 1, kind: "derelict", x: 800, y: 380, hazard: 2, yield: { samples: 2, credits: 25 }, key: "driftKey", lore: "A colony hulk whose bell still tolls in the solar wind. Her drift key opens the gyre.", find: "We board the Bell through a torn chapel. In the nav shrine: the drift key, still warm." },
  { id: "solace", name: "Solace Reef", sector: 1, kind: "planet", x: 680, y: 760, hazard: 1, yield: { samples: 3, hull: 10 }, lore: "Coral of frozen gas grows in the lee of a dead star. Restful, somehow.", find: "The reef hums at a frequency that loosens shoulders. Crew patches the hull in good spirits." },
  { id: "forge", name: "The Quiet Forge", sector: 1, kind: "station", x: 880, y: 620, hazard: 2, yield: { probes: 3, credits: 20 }, lore: "An automated forge that still finishes orders placed a century ago.", find: "The forge delivers three probes and a century-old invoice. We pay the invoice. It feels right." },
  { id: "moth", name: "Mothlight", sector: 1, kind: "anomaly", x: 940, y: 260, hazard: 2, yield: { samples: 4, credits: 30 }, lore: "A swarm of luminous motes that orbit nothing. They gather around warm hulls.", find: "The motes braid themselves into our wake. For an hour, the ship wears a living lantern." },
  { id: "choir", name: "Choir Static", sector: 2, kind: "anomaly", x: 1080, y: 480, hazard: 2, yield: { samples: 3, credits: 40 }, key: "cinderCipher", lore: "Radio static that harmonises. A patient scan can pick the cinder cipher out of the chord.", find: "Three tones lock, the static resolves into a chord — and inside it, the cinder cipher." },
  { id: "gyre", name: "Gyre Market", sector: 2, kind: "depot", x: 1020, y: 720, hazard: 2, yield: { credits: 20 }, lore: "Wreckers and traders ride the gyre together. Samples fetch Drift prices here.", find: "Gyre Market: everyone is selling, everyone is buying, nobody asks where anything came from." },
  { id: "pale", name: "Pale Meridian", sector: 2, kind: "planet", x: 1180, y: 300, hazard: 3, yield: { samples: 6, fuel: 10 }, lore: "A white world bisected by a canyon that glows at noon. The rocks here bite.", find: "The glowing canyon is a river of slow light. We fill six cases and leave before it notices us." },
  { id: "archive", name: "The Drowned Archive", sector: 2, kind: "derelict", x: 1240, y: 580, hazard: 3, yield: { samples: 4, probes: 2, credits: 35 }, lore: "A library ship, flooded with frozen coolant, shelves still in order.", find: "Frozen shelves, perfect order. We recover star-charts older than the charter itself." },
  { id: "lantern", name: "Lantern Deep", sector: 2, kind: "planet", x: 1120, y: 860, hazard: 2, yield: { samples: 5, hull: 12 }, lore: "Bioluminescent trenches under black ice. The light down there is patient.", find: "Under the ice, something vast turns over in its sleep. We take our samples and whisper goodbye." },
  { id: "ashfall", name: "Ashfall Prime", sector: 3, kind: "planet", x: 1360, y: 420, hazard: 3, yield: { samples: 7, credits: 40 }, lore: "Ash falls upward here, toward a sky that burned long ago.", find: "Ash rises past the viewport like slow snow in reverse. Seven cases of it, and a strange quiet." },
  { id: "vigil", name: "Vigil Station", sector: 3, kind: "station", x: 1330, y: 700, hazard: 3, yield: { fuel: 20, probes: 2 }, lore: "The last station of the Crown watch. Its beacon has burned for ninety years.", find: "The beacon keeper's log ends mid-sentence. We top up fuel, relight the beacon, and sign the log." },
  { id: "widow2", name: "Second Widow", sector: 3, kind: "derelict", x: 1450, y: 240, hazard: 3, yield: { samples: 5, credits: 60 }, lore: "Sister ship to the Bell, broken on the Crown's outer reef. Her bell is silent.", find: "The Second Widow's chapel holds a bell with no clapper. We ring it once with a wrench. For luck." },
  { id: "ember", name: "First Ember", sector: 3, kind: "heart", x: 1490, y: 520, hazard: 3, yield: { samples: 8, credits: 100 }, lore: "The heart of the Crown: a coal of star-stuff that never cooled. Chart it, and the charter is complete.", find: "The First Ember beats like a slow heart. We chart it, name it, and the whole reach feels smaller — and ours." },
  { id: "shoalrest", name: "Shoalrest", sector: 0, kind: "depot", x: 120, y: 300, hazard: 0, yield: { fuel: 10 }, lore: "A sleepy fuel cache on the Shoals' northern lane.", find: "Shoalrest's keeper sells us fuel and a story about the Crown. Both are worth it." },
];

export function siteById(id) { return SITES.find((s) => s.id === id); }

export function sectorUnlocked(state, sectorId) {
  if (sectorId <= 1) return true;
  if (sectorId === 2) return !!state.keys.driftKey;
  if (sectorId === 3) return !!state.keys.cinderCipher;
  return false;
}

export function gateHint(sectorId) {
  if (sectorId === 2) return "Locked — recover the drift key from the Widow's Bell.";
  if (sectorId === 3) return "Locked — win the cinder cipher from Choir Static.";
  return "";
}

export function jumpCost(from, to, state) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const base = Math.round(d / 14);
  return state.upgrades.engine ? Math.max(4, Math.round(base * 0.7)) : base;
}

export function jumpSols(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.max(1, Math.round(d / 260));
}
