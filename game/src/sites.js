// The Ashen Reach: three sectors, eighteen charted sites.
// Coordinates live on the 1280x720 chart. Each site carries a yield the
// survey can collect once, a hazard rating for the flight in, and the
// discovery text that lands in the expedition log.

export const SECTORS = [
  { id: 'inner', name: 'Inner Reach', gate: null, tint: '#5fe3ff' },
  { id: 'belt', name: 'Shatter Belt', gate: 'chart-fragment', tint: '#ffb454' },
  { id: 'deep', name: 'Ashen Deep', gate: 'deep-key', tint: '#ff8fb3' },
];

export const SITE_CATALOG = [
  // ---- Inner Reach (start sector) ----
  { id: 'cinder', name: 'Cinder Anchorage', sector: 'inner', type: 'station', x: 150, y: 470, r: 17,
    palette: ['#ffd166', '#b07d2b'], hazard: 0, yieldKind: 'depot',
    blurb: 'Home depot. Fuel, hull patches and probe racks, all at honest prices.',
    find: 'Docked at Cinder Anchorage. The harbourmaster stamps your charter.' },
  { id: 'vesper', name: 'Vesper Prime', sector: 'inner', type: 'planet', x: 300, y: 360, r: 24,
    palette: ['#6fd3ff', '#1d6fb8'], hazard: 1, yieldKind: 'samples', yieldAmount: 3,
    blurb: 'A dusk-lit ocean world. Shallows glitter with mineral blooms.',
    find: 'Surveyed Vesper Prime: 3 sample canisters of bloomglass.' },
  { id: 'mothlight', name: 'Mothlight Station', sector: 'inner', type: 'station', x: 430, y: 500, r: 16,
    palette: ['#ffe9a8', '#c9a13b'], hazard: 0, yieldKind: 'depot',
    blurb: 'A lantern depot for belt runners. Sells charts, buys samples.',
    find: 'Mothlight Station refuels the tanks and buys your samples.' },
  { id: 'hollow', name: 'Hollow Choir', sector: 'inner', type: 'derelict', x: 360, y: 210, r: 15,
    palette: ['#c9a7ff', '#5e3fa8'], hazard: 1, yieldKind: 'fuel', yieldAmount: 35,
    blurb: 'A silent ark-ship. Its tanks still hold usable fuel.',
    find: 'Boarded the Hollow Choir: siphoned +35 fuel from its dead tanks.' },
  { id: 'glassfall', name: 'Glassfall', sector: 'inner', type: 'planet', x: 540, y: 300, r: 21,
    palette: ['#aef3e0', '#1f9d7c'], hazard: 2, yieldKind: 'chart-fragment',
    blurb: 'A planet of fused sand seas. An old survey beacon blinks below.',
    find: 'Recovered the survey beacon: CHART FRAGMENT — the Shatter Belt routes open.' },
  { id: 'pale-anvil', name: 'The Pale Anvil', sector: 'inner', type: 'asteroid', x: 262, y: 282, r: 13,
    palette: ['#d8e2ea', '#6b7c8c'], hazard: 1, yieldKind: 'hull', yieldAmount: 25,
    blurb: 'An iron-rich rock with a forgotten repair cradle bolted on.',
    find: 'Used the Anvil cradle: hull patched +25.' },
  // ---- Shatter Belt (needs the chart fragment) ----
  { id: 'sable', name: 'Sable Reef', sector: 'belt', type: 'asteroid', x: 660, y: 430, r: 14,
    palette: ['#f2c48d', '#9a5f2c'], hazard: 2, yieldKind: 'samples', yieldAmount: 4,
    blurb: 'A reef of dark ore shards, rich and sharp in equal measure.',
    find: 'Mined Sable Reef: 4 canisters of night-ore.' },
  { id: 'orchard', name: 'Ion Orchard', sector: 'belt', type: 'anomaly', x: 700, y: 250, r: 18,
    palette: ['#9dffb0', '#2e9d4f'], hazard: 2, yieldKind: 'probes', yieldAmount: 3,
    blurb: 'Charged gas blooms drift here. Probes love it; hulls do not.',
    find: 'Harvested the Ion Orchard: +3 probes tuned to the deep.' },
  { id: 'widow', name: "Widow's Lantern", sector: 'belt', type: 'station', x: 800, y: 500, r: 16,
    palette: ['#ffd166', '#b07d2b'], hazard: 1, yieldKind: 'depot',
    blurb: 'Last depot before the deep. The keeper asks no questions.',
    find: "Widow's Lantern tops up the ship for the crossing." },
  { id: 'ember', name: 'Ember Shoal', sector: 'belt', type: 'planet', x: 820, y: 330, r: 20,
    palette: ['#ff9d7d', '#b83a1d'], hazard: 3, yieldKind: 'engine',
    blurb: 'A young volcanic world. Its ash plumes hide a test range.',
    find: 'Salvaged a tuned drive coil: ENGINE +range. Far jumps cost less fuel.' },
  { id: 'threnody', name: 'Threnody', sector: 'belt', type: 'derelict', x: 640, y: 150, r: 14,
    palette: ['#c9a7ff', '#5e3fa8'], hazard: 2, yieldKind: 'credits', yieldAmount: 90,
    blurb: 'A funeral barge, still broadcasting a slow lament.',
    find: 'Recovered the barge strongbox: +90 credits of mourning silver.' },
  { id: 'rest', name: "Cartographer's Rest", sector: 'belt', type: 'planet', x: 900, y: 180, r: 19,
    palette: ['#a8d8ff', '#2f6fb8'], hazard: 2, yieldKind: 'deep-key',
    blurb: 'Where the first chart-maker retired. Her vault is still sealed.',
    find: 'Opened the vault: DEEP KEY — routes into the Ashen Deep unlock.' },
  // ---- Ashen Deep (needs the deep key) ----
  { id: 'teeth', name: 'Vault of Teeth', sector: 'deep', type: 'asteroid', x: 980, y: 420, r: 15,
    palette: ['#e8e8f0', '#55556e'], hazard: 3, yieldKind: 'samples', yieldAmount: 6,
    blurb: 'A hollow rock lined with crystal fangs. Handle with care.',
    find: 'Cut 6 canisters of fang-crystal from the Vault of Teeth.' },
  { id: 'comet', name: 'Slow Comet', sector: 'deep', type: 'anomaly', x: 1020, y: 260, r: 16,
    palette: ['#bdf3ff', '#3d8fb8'], hazard: 2, yieldKind: 'fuel', yieldAmount: 45,
    blurb: 'A comet on a lazy orbit. Its tail is drinkable, almost.',
    find: 'Scooped the Slow Comet: +45 fuel of sweet ice.' },
  { id: 'wager', name: "Aurelia's Wager", sector: 'deep', type: 'derelict', x: 1100, y: 520, r: 15,
    palette: ['#ffe08a', '#a87c1d'], hazard: 3, yieldKind: 'credits', yieldAmount: 160,
    blurb: 'A gambler\'s yacht that bet on the deep and lost. Mostly.',
    find: "Aurelia's Wager pays out: +160 credits in unmarked chips." },
  { id: 'listening', name: 'The Listening Deep', sector: 'deep', type: 'anomaly', x: 1080, y: 150, r: 20,
    palette: ['#ff8fb3', '#a81d4f'], hazard: 3, yieldKind: 'silence',
    blurb: 'Something out here repeats every signal back, a beat too late.',
    find: 'You answer the echo with silence. The Deep stops listening back.' },
  { id: 'heart', name: 'The Ashen Heart', sector: 'deep', type: 'planet', x: 1180, y: 330, r: 26,
    palette: ['#ffb3c8', '#7c1d3d'], hazard: 3, yieldKind: 'heart',
    blurb: 'The uncharted world at the end of every route. Chart it, and the Reach is yours.',
    find: 'THE ASHEN HEART IS CHARTED. The Reach has a new map — yours.' },
];

export function siteById(id) {
  return SITE_CATALOG.find((s) => s.id === id);
}

export function sectorById(id) {
  return SECTORS.find((s) => s.id === id);
}

export function chartDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Fuel a jump costs: distance scaled, cheaper with the tuned engine. */
export function jumpFuelCost(from, to, hasEngine) {
  const base = chartDistance(from, to) / 9;
  return Math.max(4, Math.round(hasEngine ? base * 0.72 : base));
}

/** The amber ring: how far current fuel can reach from a site. */
export function fuelRangeRadius(fuel, hasEngine) {
  return fuel * 9 * (hasEngine ? 1.38 : 1);
}

export function sectorUnlocked(sectorId, flags) {
  const sector = sectorById(sectorId);
  if (!sector || !sector.gate) return true;
  return Boolean(flags[sector.gate]);
}
