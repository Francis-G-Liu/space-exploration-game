// world.js — the Meridian Reach: seeded generation of survey sites,
// hazards, ice shards and the starfield. One job: build the map.

export const WORLD_W = 6400;
export const WORLD_H = 4800;

// Small deterministic PRNG so a seed always builds the same Reach.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const NAME_A = ['Vesper', 'Tallow', 'Cinder', 'Marrow', 'Quill', 'Sable', 'Ondine', 'Harlow', 'Fenwick', 'Aurelia', 'Brine', 'Callow'];
const NAME_B = ['Reach', 'Shoal', 'Crown', 'Deep', 'Verge', 'Hollow', 'Spire', 'Drift', 'Gate', 'Field', 'Rest', 'Tide'];

// Each survey site: a place worth reaching, with a kind, a yield, a story,
// and — for three of them — a boon that changes how the rest of the run flies.
const SITE_PLANS = [
  { kind: 'Verdant World', hue: 145, radius: 64, data: 14, alloys: 6, fuel: 0,
    text: 'Warm rain falls on fern seas. The canopy breathes out oxygen in slow green waves, and something below sings back at the ship.' },
  { kind: 'Ice Giant', hue: 205, radius: 88, data: 16, alloys: 2, fuel: 26, ringed: true,
    text: 'A banded giant turning in silence. Its upper clouds are rich in frozen volatiles — the tanks drink deep here.' },
  { kind: 'Ancient Ruins', hue: 38, radius: 52, data: 30, alloys: 10, fuel: 0,
    text: 'Ring-stones older than any chart. Their alignments match no known star, yet the carvings describe this exact survey.' },
  { kind: 'Derelict Ark', hue: 262, radius: 46, data: 22, alloys: 24, fuel: 0,
    boon: { id: 'plating', label: 'ARK PLATING — max hull +20, repaired 20' },
    text: 'A generation ark, dark for centuries. Her cargo holds are intact — alloy plate and a library of unfiled star-charts. Your engineers bolt her spare plating over the Cartographer\'s ribs.' },
  { kind: 'Crystal Field', hue: 315, radius: 58, data: 12, alloys: 28, fuel: 0,
    text: 'A reef of singing crystal. Each shard hums a different note; together they chord in a key no instrument taught them.' },
  { kind: 'Ember World', hue: 14, radius: 60, data: 15, alloys: 14, fuel: 0,
    text: 'Lava rivers braid a black crust. Heat shimmers bend the horizon, and the crust is veined with workable metal.' },
  { kind: 'Ocean World', hue: 192, radius: 72, data: 18, alloys: 4, fuel: 12, moon: true,
    text: 'One endless ocean under twin moons. Tides a kilometre tall sweep the shallows, stirring up salts and strange shells.' },
  { kind: 'Silent Beacon', hue: 52, radius: 40, data: 26, alloys: 6, fuel: 0,
    boon: { id: 'deepscan', label: 'DEEP SCAN — scanner range +50% for 90s' },
    text: 'A beacon still transmitting in a dead language. The signal repeats every 41 seconds — a warning, or a welcome. Tuned to its carrier, your scanner suddenly hears much further.' },
  { kind: 'Garden Moon', hue: 95, radius: 48, data: 13, alloys: 8, fuel: 10, moon: true,
    text: 'A small moon terraced with gardens no gardener tends. Irrigation channels still run, clear and cold.' },
  { kind: 'Shard Planet', hue: 228, radius: 66, data: 20, alloys: 16, fuel: 0, ringed: true,
    text: 'A world cracked like dropped porcelain, its pieces held in a slow dance by gravity. The seams glow faintly blue.' },
  { kind: 'Far Lantern', hue: 46, radius: 44, data: 34, alloys: 12, fuel: 18,
    boon: { id: 'starlight', label: 'STARLIGHT DRIVE — boost burns half fuel' },
    text: 'The farthest light in the Reach: a station-keeper\'s lantern, still lit. The last log entry reads: "Charted. Come and see." Its keeper\'s drive schematics come with the light.' },
];

function dist2(ax, ay, bx, by) { const dx = ax - bx; const dy = ay - by; return dx * dx + dy * dy; }

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const sites = [];

  // Port Meridian: home dock, start point, refuel + repair.
  sites.push({
    id: 0, name: 'Port Meridian', kind: 'Survey Port', hue: 44, radius: 54,
    x: WORLD_W * 0.5, y: WORLD_H * 0.52, data: 0, alloys: 0, fuel: 0,
    home: true, revealed: true, surveyed: true, surveyOrder: 0,
    text: 'Home dock of the Meridian Survey Service. Fuel, repairs and hot tea for returning cartographers.',
    craters: [], ringed: false, moon: false, spin: 0,
  });

  // Scatter the 11 survey sites on widening rings so going further pays
  // more, with rejection sampling so no two sites crowd each other.
  const usedNames = new Set(['Port Meridian']);
  SITE_PLANS.forEach((plan, i) => {
    let x = 0, y = 0, placed = false;
    for (let attempt = 0; attempt < 60 && !placed; attempt++) {
      const ring = 680 + i * 270 + rng() * 320;
      const angle = (i / SITE_PLANS.length) * Math.PI * 2 + rng() * 0.9 + attempt * 0.37;
      x = Math.max(340, Math.min(WORLD_W - 340, WORLD_W * 0.5 + Math.cos(angle) * ring * 1.22));
      y = Math.max(320, Math.min(WORLD_H - 320, WORLD_H * 0.52 + Math.sin(angle) * ring * 0.95));
      placed = sites.every((s) => dist2(x, y, s.x, s.y) > 560 * 560);
    }
    let name = '';
    do { name = `${NAME_A[Math.floor(rng() * NAME_A.length)]} ${NAME_B[Math.floor(rng() * NAME_B.length)]}`; } while (usedNames.has(name));
    usedNames.add(name);
    sites.push({
      id: i + 1, name, kind: plan.kind, hue: plan.hue, radius: plan.radius,
      x, y, data: plan.data, alloys: plan.alloys, fuel: plan.fuel,
      home: false, revealed: i < 2, surveyed: false, surveyOrder: 0,
      text: plan.text, boon: plan.boon || null,
      craters: Array.from({ length: 6 }, () => ({ dx: (rng() - 0.5) * 1.1, dy: (rng() - 0.5) * 1.1, r: 0.07 + rng() * 0.15 })),
      speckle: Array.from({ length: 14 }, () => ({ dx: (rng() - 0.5) * 1.5, dy: (rng() - 0.5) * 1.5, r: 0.02 + rng() * 0.05 })),
      ringed: !!plan.ringed,
      moon: plan.moon ? { dist: plan.radius * 1.9, r: 10 + rng() * 6, speed: 0.25 + rng() * 0.2, phase: rng() * Math.PI * 2 } : null,
      spin: rng() * Math.PI * 2,
    });
  });

  // Nebula hazards: layered wisps of pretty, hull-chewing radiation.
  const nebulae = Array.from({ length: 3 }, (_, i) => {
    const cx = WORLD_W * (0.22 + 0.28 * i) + (rng() - 0.5) * 500;
    const cy = WORLD_H * (0.3 + 0.2 * ((i * 7) % 3)) + (rng() - 0.5) * 400;
    const r = 330 + rng() * 190;
    return {
      x: cx, y: cy, r, hue: [275, 190, 330][i],
      wisps: Array.from({ length: 7 }, () => ({
        dx: (rng() - 0.5) * r * 1.1, dy: (rng() - 0.5) * r * 1.1,
        r: r * (0.3 + rng() * 0.35), drift: rng() * Math.PI * 2,
      })),
    };
  });

  // Asteroid clusters: solid trouble.
  const asteroids = [];
  for (let c = 0; c < 7; c++) {
    const cx = 400 + rng() * (WORLD_W - 800), cy = 400 + rng() * (WORLD_H - 800);
    const n = 5 + Math.floor(rng() * 5);
    for (let k = 0; k < n; k++) {
      asteroids.push({ x: cx + (rng() - 0.5) * 260, y: cy + (rng() - 0.5) * 260, r: 14 + rng() * 26, spin: rng() * Math.PI * 2, seed: rng() * 10 });
    }
  }

  // Ice shards: floating fuel.
  const shards = Array.from({ length: 26 }, () => ({
    x: 240 + rng() * (WORLD_W - 480), y: 240 + rng() * (WORLD_H - 480),
    r: 11 + rng() * 7, taken: false, spin: rng() * Math.PI * 2,
  })).filter((s) => sites.every((site) => dist2(s.x, s.y, site.x, site.y) > 200 * 200));

  // Parallax star layers.
  const stars = [0.22, 0.45, 0.75].map((depth) => ({
    depth,
    points: Array.from({ length: 170 }, () => ({ x: rng() * 4000, y: rng() * 3000, r: 0.7 + rng() * 1.8, tw: rng() * Math.PI * 2, warm: rng() < 0.22 })),
  }));

  return { sites, nebulae, asteroids, shards, stars };
}

export function surveyableCount(world) {
  return world.sites.filter((s) => !s.home).length;
}

// The nearest still-hidden contact to a point — a finished survey
// triangulates it, so charting one site lights the way to the next.
export function nearestHiddenSite(world, x, y) {
  let best = null, bestD = Infinity;
  for (const site of world.sites) {
    if (site.home || site.revealed) continue;
    const d = dist2(x, y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

// The nearest revealed site still waiting for its survey (the objective).
export function nearestObjective(world, ship) {
  let best = null, bestD = Infinity;
  for (const site of world.sites) {
    if (site.home || !site.revealed || site.surveyed) continue;
    const d = dist2(ship.x, ship.y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}
