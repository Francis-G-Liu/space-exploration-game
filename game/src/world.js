// world.js — the Meridian Reach, fourth survey edition.
// One job: build the map — 13 survey sites in three colour-coded sectors,
// solar-wind lanes, gravity wells, hazards, salvage beacons, a layered
// starfield with dust washes, and a guaranteed close first survey so the
// opening minute always pays off.

export const WORLD_W = 7200;
export const WORLD_H = 5400;

// Sectors ring Port Meridian. Each carries a colour used everywhere —
// planet halo, chart ring, minimap and HUD chip — so "where am I in the
// chart" reads at a glance in any frame.
export const SECTORS = [
  { id: 'inner', label: 'INNER SHOALS', short: 'INNER', ring: [620, 1500], bonus: 60, hue: 168, css: '#4fe3c1' },
  { id: 'mid', label: 'MIDDLE VERGE', short: 'MIDDLE', ring: [1500, 2450], bonus: 120, hue: 44, css: '#f2c14e' },
  { id: 'outer', label: 'OUTER DARK', short: 'OUTER', ring: [2450, 3600], bonus: 220, hue: 275, css: '#c9a7ff' },
];

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const NAME_A = ['Vesper', 'Tallow', 'Cinder', 'Marrow', 'Quill', 'Sable', 'Ondine', 'Harlow', 'Fenwick', 'Aurelia', 'Brine', 'Callow', 'Pellucid', 'Gannet', 'Sorrel'];
const NAME_B = ['Reach', 'Shoal', 'Crown', 'Deep', 'Verge', 'Hollow', 'Spire', 'Drift', 'Gate', 'Field', 'Rest', 'Tide', 'Loom', 'Anvil', 'Psalm'];

// Thirteen places worth reaching. Each carries a kind, a yield, a short
// story, and a sector; five carry boons that reshape the rest of the run.
// The first plan is the tutorial anchor: it is placed close to port so a
// new pilot banks a first discovery inside the opening minute.
const SITE_PLANS = [
  { kind: 'Verdant World', sector: 'inner', hue: 145, radius: 66, data: 14, alloys: 6, fuel: 8, trait: 'bands', anchor: true,
    text: 'Warm rain falls on fern seas. The canopy breathes out oxygen in slow green waves, and something below sings back at the ship.' },
  { kind: 'Garden Moon', sector: 'inner', hue: 95, radius: 48, data: 13, alloys: 8, fuel: 10, moon: true,
    text: 'A small moon terraced with gardens no gardener tends. Irrigation channels still run, clear and cold.' },
  { kind: 'Ice Giant', sector: 'inner', hue: 205, radius: 90, data: 16, alloys: 2, fuel: 26, ringed: true, trait: 'bands', gravity: true,
    text: 'A banded giant turning in silence. Its upper clouds are rich in frozen volatiles — the tanks drink deep here, and its gravity can sling a careful pilot onward.' },
  { kind: 'Crystal Field', sector: 'inner', hue: 315, radius: 58, data: 12, alloys: 28, fuel: 0, trait: 'crystal',
    text: 'A reef of singing crystal. Each shard hums a different note; together they chord in a key no instrument taught them.' },
  { kind: 'Ocean World', sector: 'mid', hue: 192, radius: 74, data: 18, alloys: 4, fuel: 12, moon: true, trait: 'bands',
    text: 'One endless ocean under twin moons. Tides a kilometre tall sweep the shallows, stirring up salts and strange shells.' },
  { kind: 'Ember World', sector: 'mid', hue: 14, radius: 62, data: 15, alloys: 14, fuel: 0, trait: 'lava',
    text: 'Lava rivers braid a black crust. Heat shimmers bend the horizon, and the crust is veined with workable metal.' },
  { kind: 'Ancient Ruins', sector: 'mid', hue: 38, radius: 52, data: 30, alloys: 10, fuel: 0, trait: 'ruins',
    text: 'Ring-stones older than any chart. Their alignments match no known star, yet the carvings describe this exact survey.' },
  { kind: 'Derelict Ark', sector: 'mid', hue: 262, radius: 46, data: 22, alloys: 24, fuel: 0, trait: 'ark',
    boon: { id: 'plating', label: 'ARK PLATING — max hull +20, repaired 20' },
    text: 'A generation ark, dark for centuries. Her cargo holds are intact — alloy plate and a library of unfiled star-charts. Your engineers bolt her spare plating over the Cartographer\'s ribs.' },
  { kind: 'Silent Beacon', sector: 'mid', hue: 52, radius: 40, data: 26, alloys: 6, fuel: 0, trait: 'beacon',
    boon: { id: 'deepscan', label: 'DEEP SCAN — scanner range +50% for 90s' },
    text: 'A beacon still transmitting in a dead language. The signal repeats every 41 seconds — a warning, or a welcome. Tuned to its carrier, your scanner suddenly hears much further.' },
  { kind: 'Shard Planet', sector: 'outer', hue: 228, radius: 68, data: 20, alloys: 16, fuel: 0, ringed: true, trait: 'shard', gravity: true,
    text: 'A world cracked like dropped porcelain, its pieces held in a slow dance by gravity. The seams glow faintly blue.' },
  { kind: 'Aurora World', sector: 'outer', hue: 168, radius: 64, data: 24, alloys: 10, fuel: 8, trait: 'aurora',
    boon: { id: 'sails', label: 'AURORA SAILS — solar-wind lanes push twice as hard' },
    text: 'Curtains of green fire ripple over polar seas. The magnetosphere hums at exactly the frequency of your sail rigging — and the rigging drinks it in.' },
  { kind: 'Hollow Star', sector: 'outer', hue: 280, radius: 56, data: 32, alloys: 18, fuel: 0, trait: 'hollow', gravity: true,
    boon: { id: 'chartkey', label: 'CHART KEY — every remaining contact triangulated' },
    text: 'A star that is not a star: a shell of black glass around a quiet core, older than the Reach itself. Inside the shell, someone left a key cut for every lock in the dark.' },
  { kind: 'Far Lantern', sector: 'outer', hue: 46, radius: 44, data: 34, alloys: 12, fuel: 18, trait: 'lantern',
    boon: { id: 'starlight', label: 'STARLIGHT DRIVE — boost burns half fuel' },
    text: 'The farthest light in the Reach: a station-keeper\'s lantern, still lit. The last log entry reads: "Charted. Come and see." Its keeper\'s drive schematics come with the light.' },
];

function dist2(ax, ay, bx, by) { const dx = ax - bx; const dy = ay - by; return dx * dx + dy * dy; }

export function sectorOf(site) { return SECTORS.find((s) => s.id === site.sector) || SECTORS[0]; }

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const cx = WORLD_W * 0.5, cy = WORLD_H * 0.52;
  const sites = [];

  sites.push({
    id: 0, name: 'Port Meridian', kind: 'Survey Port', sector: 'inner', hue: 44, radius: 56,
    x: cx, y: cy, data: 0, alloys: 0, fuel: 0,
    home: true, revealed: true, surveyed: true, surveyOrder: 0,
    text: 'Home dock of the Meridian Survey Service. Fuel, repairs and hot tea for returning cartographers.',
    craters: [], speckle: [], ringed: false, moon: null, spin: 0, trait: 'port', gravity: false,
  });

  const usedNames = new Set(['Port Meridian']);
  SITE_PLANS.forEach((plan, i) => {
    const sector = SECTORS.find((s) => s.id === plan.sector);
    let x = cx, y = cy, placed = false;
    if (plan.anchor) {
      // The opening survey: a short hop north-east of port, revealed at
      // launch, so scan → fly → survey completes inside a minute.
      const a = -0.9 + rng() * 0.35;
      const d = 640 + rng() * 90;
      x = cx + Math.cos(a) * d * 1.15;
      y = cy + Math.sin(a) * d * 0.9;
      placed = true;
    }
    for (let attempt = 0; attempt < 80 && !placed; attempt++) {
      const ring = sector.ring[0] + rng() * (sector.ring[1] - sector.ring[0]);
      const angle = (i / SITE_PLANS.length) * Math.PI * 2 + rng() * 0.8 + attempt * 0.31;
      x = Math.max(360, Math.min(WORLD_W - 360, cx + Math.cos(angle) * ring * 1.18));
      y = Math.max(340, Math.min(WORLD_H - 340, cy + Math.sin(angle) * ring * 0.92));
      placed = sites.every((s) => dist2(x, y, s.x, s.y) > 580 * 580);
    }
    let name = '';
    do { name = `${NAME_A[Math.floor(rng() * NAME_A.length)]} ${NAME_B[Math.floor(rng() * NAME_B.length)]} `; name = name.trim(); } while (usedNames.has(name));
    usedNames.add(name);
    sites.push({
      id: i + 1, name, kind: plan.kind, sector: plan.sector, hue: plan.hue, radius: plan.radius,
      x, y, data: plan.data, alloys: plan.alloys, fuel: plan.fuel,
      home: false, revealed: i < 2, surveyed: false, surveyOrder: 0,
      text: plan.text, boon: plan.boon || null, trait: plan.trait || 'plain', gravity: !!plan.gravity,
      anchor: !!plan.anchor,
      craters: Array.from({ length: 6 }, () => ({ dx: (rng() - 0.5) * 1.1, dy: (rng() - 0.5) * 1.1, r: 0.07 + rng() * 0.15 })),
      speckle: Array.from({ length: 16 }, () => ({ dx: (rng() - 0.5) * 1.5, dy: (rng() - 0.5) * 1.5, r: 0.02 + rng() * 0.05 })),
      ringed: !!plan.ringed,
      moon: plan.moon ? { dist: plan.radius * 1.9, r: 10 + rng() * 6, speed: 0.25 + rng() * 0.2, phase: rng() * Math.PI * 2 } : null,
      spin: rng() * Math.PI * 2,
    });
  });

  // Solar-wind lanes: visible currents that push the ship for free.
  const lanes = Array.from({ length: 5 }, (_, i) => {
    const y0 = 500 + i * (WORLD_H - 1000) / 4 + (rng() - 0.5) * 220;
    return {
      x1: 200, y1: y0, x2: WORLD_W - 200, y2: y0 + (rng() - 0.5) * 700,
      width: 150 + rng() * 90, strength: 55 + rng() * 40, phase: rng() * Math.PI * 2,
    };
  });

  // Salvage beacons: timed bonus caches that drift in the dark.
  const beacons = Array.from({ length: 6 }, (_, i) => ({
    id: i, x: 500 + rng() * (WORLD_W - 1000), y: 500 + rng() * (WORLD_H - 1000),
    r: 13, taken: false, spin: rng() * Math.PI * 2, alloys: 8 + Math.floor(rng() * 10),
  }));

  const nebulae = Array.from({ length: 4 }, (_, i) => {
    const nx = WORLD_W * (0.16 + 0.22 * i) + (rng() - 0.5) * 420;
    const ny = WORLD_H * (0.26 + 0.18 * ((i * 7) % 4)) + (rng() - 0.5) * 380;
    const r = 320 + rng() * 200;
    return {
      x: nx, y: ny, r, hue: [275, 190, 330, 150][i],
      wisps: Array.from({ length: 7 }, () => ({
        dx: (rng() - 0.5) * r * 1.1, dy: (rng() - 0.5) * r * 1.1,
        r: r * (0.3 + rng() * 0.35), drift: rng() * Math.PI * 2,
      })),
    };
  });

  const asteroids = [];
  for (let c = 0; c < 8; c++) {
    const ax = 420 + rng() * (WORLD_W - 840), ay = 420 + rng() * (WORLD_H - 840);
    const n = 5 + Math.floor(rng() * 5);
    for (let k = 0; k < n; k++) {
      asteroids.push({ x: ax + (rng() - 0.5) * 260, y: ay + (rng() - 0.5) * 260, r: 14 + rng() * 26, spin: rng() * Math.PI * 2, seed: rng() * 10 });
    }
  }

  const shards = Array.from({ length: 30 }, () => ({
    x: 240 + rng() * (WORLD_W - 480), y: 240 + rng() * (WORLD_H - 480),
    r: 11 + rng() * 7, taken: false, spin: rng() * Math.PI * 2,
  })).filter((s) => sites.every((site) => dist2(s.x, s.y, site.x, site.y) > 200 * 200));

  // Four parallax star layers plus slow dust washes: depth you can feel
  // while drifting, and sector-tinted glows that make each ring of the
  // Reach read as its own place.
  const stars = [0.14, 0.3, 0.5, 0.78].map((depth) => ({
    depth,
    points: Array.from({ length: 170 }, () => ({ x: rng() * 4200, y: rng() * 3200, r: 0.6 + rng() * 1.9, tw: rng() * Math.PI * 2, warm: rng() < 0.22 })),
  }));
  const dust = Array.from({ length: 9 }, (_, i) => ({
    x: rng() * WORLD_W, y: rng() * WORLD_H, r: 700 + rng() * 900,
    hue: [275, 200, 168, 44, 330][i % 5], alpha: 0.05 + rng() * 0.05,
  }));

  // A comet crosses the Reach on a slow diagonal: catch it for fuel.
  const comet = {
    x: 300, y: 600 + rng() * 800, vx: 62 + rng() * 20, vy: 26 + rng() * 14,
    r: 16, caught: false, respawn: 0,
  };

  return { sites, lanes, beacons, nebulae, asteroids, shards, stars, dust, comet };
}

export function surveyableCount(world) {
  return world.sites.filter((s) => !s.home).length;
}

export function sectorProgress(world, sectorId) {
  const list = world.sites.filter((s) => !s.home && s.sector === sectorId);
  return { done: list.filter((s) => s.surveyed).length, total: list.length };
}

export function nearestHiddenSite(world, x, y) {
  let best = null, bestD = Infinity;
  for (const site of world.sites) {
    if (site.home || site.revealed) continue;
    const d = dist2(x, y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

export function nearestObjective(world, ship) {
  let best = null, bestD = Infinity;
  for (const site of world.sites) {
    if (site.home || !site.revealed || site.surveyed) continue;
    const d = dist2(ship.x, ship.y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

// Distance from a point to a solar-wind lane segment, plus the lane's
// flow direction — used by the ship physics and the route forecaster.
export function laneInfluence(world, x, y) {
  let best = null;
  for (const lane of world.lanes) {
    const dx = lane.x2 - lane.x1, dy = lane.y2 - lane.y1;
    const len2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((x - lane.x1) * dx + (y - lane.y1) * dy) / len2));
    const px = lane.x1 + dx * t, py = lane.y1 + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < lane.width && (!best || d < best.d)) {
      const len = Math.sqrt(len2);
      best = { d, lane, fx: dx / len, fy: dy / len, falloff: 1 - d / lane.width };
    }
  }
  return best;
}
