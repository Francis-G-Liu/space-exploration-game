// world.js — the Aurelian Drift: three sectors, fifteen survey sites, home port, event table.
// Pure data plus small helpers; no rendering, no game state.

export const HOME = { name: 'Port Meridian', x: 0, y: 0, r: 90 };

export const SECTORS = [
  { id: 0, name: 'Inner Shoals', color: '#2dd4bf', ring: 1500, base: 150, bonus: 250 },
  { id: 1, name: 'Middle Verge', color: '#fbbf24', ring: 2900, base: 300, bonus: 400 },
  { id: 2, name: 'Outer Dark', color: '#c084fc', ring: 4400, base: 500, bonus: 650 },
];

// kind drives the planet art in render.js; note is the discovery line the log prints.
export const SITES = [
  // Inner Shoals — a gentle first hour
  { name: 'Verdant Hollow', sector: 0, kind: 'garden', x: 980, y: -520, r: 64, fuel: 20, note: 'Photosynthetic oceans under a green sky.' },
  { name: 'Cinder Shoal', sector: 0, kind: 'ember', x: -860, y: 640, r: 52, fuel: 14, note: 'Volcanic islets drifting in warm dust.' },
  { name: 'Pale Meridian Relay', sector: 0, kind: 'relay', x: 240, y: 1180, r: 40, fuel: 16, note: 'A dead relay still repeating its last weather report.' },
  { name: 'The Glass Reef', sector: 0, kind: 'crystal', x: -1240, y: -380, r: 58, fuel: 14, note: 'Silica spires that ring like bells in the wind.' },
  { name: 'Low Lantern', sector: 0, kind: 'garden', x: 620, y: 1020, r: 48, fuel: 12, note: 'Bioluminescent shallows, bright enough to read by.' },
  // Middle Verge — routes start to matter
  { name: 'Amber Giant', sector: 1, kind: 'giant', x: 2280, y: -1240, r: 96, fuel: 18, note: 'A banded gas giant; its shadow is a place of its own.' },
  { name: 'The Broken Choir', sector: 1, kind: 'derelict', x: -1960, y: 1580, r: 46, fuel: 22, note: 'A choir ship, silent for ninety years. Logbooks intact.' },
  { name: 'Frost Anvil', sector: 1, kind: 'ice', x: 860, y: 2560, r: 70, fuel: 16, note: 'An ice moon hammered flat by ancient impacts.' },
  { name: 'Sable Nebula Core', sector: 1, kind: 'nebula', x: -2620, y: -760, r: 110, fuel: 18, note: 'Star-forming gas, dark as ink, warm as breath.' },
  { name: 'Twin Suns Anchorage', sector: 1, kind: 'relay', x: 1760, y: 1960, r: 44, fuel: 20, note: 'An anchorage that never sees night.' },
  // Outer Dark — thin tanks, rich charts
  { name: 'The Ninth Lantern', sector: 2, kind: 'crystal', x: 3560, y: -2380, r: 62, fuel: 24, note: 'A crystal world lit from inside by slow lightning.' },
  { name: 'Vesper Deep', sector: 2, kind: 'giant', x: -3300, y: 2680, r: 104, fuel: 22, note: 'A violet giant wearing rings of black ice.' },
  { name: 'Old Cartographer', sector: 2, kind: 'derelict', x: 1180, y: 3980, r: 50, fuel: 26, note: 'The first survey ship. Her charts match yours — almost.' },
  { name: 'The Quiet Furnace', sector: 2, kind: 'ember', x: -3980, y: -1420, r: 74, fuel: 20, note: 'A furnace star burning without a sound.' },
  { name: 'Aurora Crown', sector: 2, kind: 'nebula', x: 2980, y: 3200, r: 118, fuel: 28, note: 'Aurorae a continent wide. The last page of the chart.' },
];

export const EVENT_TABLE = [
  { id: 'solar-wind', label: '☀ SOLAR WIND — a gust is pushing your ship', seconds: 8 },
  { id: 'drifting-pod', label: '✦ DRIFTING POD sighted — fly over it for fuel', seconds: 45 },
  { id: 'signal-static', label: '≋ SIGNAL INTERFERENCE — survey range halved', seconds: 10 },
];

export const WORLD_RADIUS = 5200;

export function dist(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  return Math.hypot(dx, dy);
}

export function sectorOf(site) { return SECTORS[site.sector]; }

// Rough fuel to fly a straight leg at cruise thrust; the HUD prices routes with this.
export function fuelForLeg(metres) { return metres * 0.0042; }

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function formatMetres(m) {
  return Math.round(m).toLocaleString('en-US') + ' m';
}
