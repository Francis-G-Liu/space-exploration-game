// world.js — charting the Aurelian Drift: map generation for Starlight
// Cartographer (seventh survey). Owns the geography only: sectors, the
// thirteen survey sites, wind lanes, hazards and pickups. No drawing,
// no ship physics — those live in render.js and ship.js.
export const MAP_W = 7400;
export const MAP_H = 5600;

// Three rings around the home port. Colour is the player's compass for
// "how far out am I": teal shallows, gold verge, violet dark.
export const SECTORS = [
  { id: 'inner', name: 'INNER SHOALS', short: 'INNER', innerR: 600, outerR: 1520, bonus: 150, hue: 166, css: '#46e0bd' },
  { id: 'mid', name: 'MIDDLE VERGE', short: 'VERGE', innerR: 1520, outerR: 2480, bonus: 300, hue: 43, css: '#f0bd4a' },
  { id: 'outer', name: 'OUTER DARK', short: 'DARK', innerR: 2480, outerR: 3650, bonus: 500, hue: 272, css: '#c4a2ff' },
];

export function sectorById(id) {
  return SECTORS.find((s) => s.id === id) || SECTORS[0];
}

// Tiny deterministic PRNG so a seed always builds the same Drift.
export function rngFrom(seed) {
  let state = (seed >>> 0) || 97;
  return () => {
    state = (state * 1103515245 + 12345) >>> 0;
    return state / 4294967296;
  };
}

// Site blueprints: kind, ring, palette, payout and the log line a
// survey writes. Five carry boons that bend the rest of the flight.
const BLUEPRINTS = [
  { kind: 'Verdant World', sector: 'inner', hue: 142, radius: 64, data: 14, alloys: 6, fuel: 10, look: 'bands', opener: true,
    log: 'Rain on fern seas, oxygen rising in green waves — and a choir under the canopy answering the ship.' },
  { kind: 'Garden Moon', sector: 'inner', hue: 92, radius: 47, data: 13, alloys: 8, fuel: 10, look: 'plain', moon: true,
    log: 'Terraced gardens with no gardener. The irrigation still runs, clear and cold, keeping someone\'s promise.' },
  { kind: 'Ice Giant', sector: 'inner', hue: 206, radius: 92, data: 16, alloys: 2, fuel: 28, look: 'bands', ringed: true, gravity: true,
    log: 'A banded giant of frozen volatiles. The tanks drink deep here, and its gravity will sling a careful pilot onward.' },
  { kind: 'Crystal Reef', sector: 'inner', hue: 312, radius: 57, data: 12, alloys: 28, fuel: 0, look: 'crystal',
    log: 'Singing crystal, each shard a different note. Together they hold a chord no instrument was ever taught.' },
  { kind: 'Ocean World', sector: 'mid', hue: 193, radius: 73, data: 18, alloys: 4, fuel: 12, look: 'bands', moon: true,
    log: 'One endless ocean under twin moons. Kilometre tides comb the shallows for salts and strange shells.' },
  { kind: 'Ember World', sector: 'mid', hue: 15, radius: 61, data: 15, alloys: 15, fuel: 0, look: 'lava',
    log: 'Lava rivers braid a black crust veined with workable metal. The horizon bends in the heat.' },
  { kind: 'Ancient Ruins', sector: 'mid', hue: 37, radius: 53, data: 30, alloys: 10, fuel: 0, look: 'ruins',
    log: 'Ring-stones older than any chart. Their carvings describe this exact survey, ship and all.' },
  { kind: 'Derelict Ark', sector: 'mid', hue: 260, radius: 46, data: 22, alloys: 24, fuel: 0, look: 'ark',
    boon: { id: 'plating', label: 'ARK PLATING — hull capacity +20, repaired 20' },
    log: 'A generation ark, dark for centuries, holds intact. Her spare plating now rides on the Cartographer\'s ribs.' },
  { kind: 'Silent Beacon', sector: 'mid', hue: 51, radius: 41, data: 26, alloys: 6, fuel: 0, look: 'beacon',
    boon: { id: 'deepscan', label: 'DEEP SCAN — scanner reach +50% for 90s' },
    log: 'A beacon repeating every 41 seconds in a dead language — warning or welcome. Tuned to its carrier, the scanner hears much further.' },
  { kind: 'Shard Planet', sector: 'outer', hue: 227, radius: 67, data: 20, alloys: 16, fuel: 0, look: 'shard', ringed: true, gravity: true,
    log: 'A world cracked like dropped porcelain, its pieces held in a slow dance. The seams glow faint blue.' },
  { kind: 'Aurora World', sector: 'outer', hue: 167, radius: 63, data: 24, alloys: 10, fuel: 8, look: 'aurora',
    boon: { id: 'sails', label: 'AURORA SAILS — wind lanes push twice as hard' },
    log: 'Green fire ripples over polar seas. The magnetosphere hums at the rigging\'s own frequency — and the rigging drinks it in.' },
  { kind: 'Hollow Star', sector: 'outer', hue: 279, radius: 55, data: 32, alloys: 18, fuel: 0, look: 'hollow', gravity: true,
    boon: { id: 'chartkey', label: 'CHART KEY — every remaining contact revealed' },
    log: 'A shell of black glass around a quiet core, older than the Drift. Inside, a key cut for every lock in the dark.' },
  { kind: 'Far Lantern', sector: 'outer', hue: 45, radius: 44, data: 34, alloys: 12, fuel: 18, look: 'lantern',
    boon: { id: 'starlight', label: 'STARLIGHT DRIVE — boost burns half the fuel' },
    log: 'The farthest light in the Drift, still lit. The keeper\'s last entry: "Charted. Come and see." The drive schematics come with the light.' },
];

const NAME_HEADS = ['Vesper', 'Tallow', 'Cinder', 'Marrow', 'Quill', 'Sable', 'Ondine', 'Harlow', 'Fenwick', 'Aurelia', 'Brine', 'Callow', 'Gannet', 'Sorrel', 'Mica', 'Thren'];
const NAME_TAILS = ['Reach', 'Shoal', 'Crown', 'Deep', 'Verge', 'Hollow', 'Spire', 'Drift', 'Gate', 'Field', 'Rest', 'Tide', 'Loom', 'Anvil', 'Psalm', 'Watch'];

function gap2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function buildWorld(seed) {
  const rand = rngFrom(seed);
  const homeX = MAP_W * 0.5;
  const homeY = MAP_H * 0.52;
  const sites = [{
    id: 0, name: 'Port Meridian', kind: 'Survey Port', sector: 'inner', hue: 43, radius: 56,
    x: homeX, y: homeY, data: 0, alloys: 0, fuel: 0, home: true, revealed: true,
    surveyed: true, order: 0, look: 'port', gravity: false, ringed: false, moon: null,
    craters: [], speckle: [], spin: 0, boon: null,
    log: 'Home dock of the Meridian Survey Service. Fuel, repairs and hot tea for returning cartographers.',
  }];
  const takenNames = new Set(['Port Meridian']);

  BLUEPRINTS.forEach((bp, i) => {
    const ring = sectorById(bp.sector);
    let x = homeX;
    let y = homeY;
    let placed = false;
    if (bp.opener) {
      // The first survey sits a short hop north-east of port and starts
      // revealed, so scan → fly → survey lands inside the first minute.
      const ang = -0.85 + rand() * 0.3;
      const hop = 500 + rand() * 70;
      x = homeX + Math.cos(ang) * hop * 1.15;
      y = homeY + Math.sin(ang) * hop * 0.9;
      placed = true;
    }
    for (let attempt = 0; attempt < 90 && !placed; attempt++) {
      const dist = ring.innerR + rand() * (ring.outerR - ring.innerR);
      const ang = (i / BLUEPRINTS.length) * Math.PI * 2 + rand() * 0.75 + attempt * 0.29;
      x = Math.max(360, Math.min(MAP_W - 360, homeX + Math.cos(ang) * dist * 1.18));
      y = Math.max(340, Math.min(MAP_H - 340, homeY + Math.sin(ang) * dist * 0.92));
      placed = sites.every((s) => gap2(x, y, s.x, s.y) > 560 * 560);
    }
    let name = '';
    do {
      name = `${NAME_HEADS[Math.floor(rand() * NAME_HEADS.length)]} ${NAME_TAILS[Math.floor(rand() * NAME_TAILS.length)]}`;
    } while (takenNames.has(name));
    takenNames.add(name);
    sites.push({
      id: i + 1, name, kind: bp.kind, sector: bp.sector, hue: bp.hue, radius: bp.radius,
      x, y, data: bp.data, alloys: bp.alloys, fuel: bp.fuel, home: false,
      revealed: i < 2, surveyed: false, order: 0, log: bp.log, boon: bp.boon || null,
      look: bp.look || 'plain', gravity: !!bp.gravity, ringed: !!bp.ringed,
      craters: Array.from({ length: 6 }, () => ({ dx: (rand() - 0.5) * 1.1, dy: (rand() - 0.5) * 1.1, r: 0.07 + rand() * 0.15 })),
      speckle: Array.from({ length: 18 }, () => ({ dx: (rand() - 0.5) * 1.5, dy: (rand() - 0.5) * 1.5, r: 0.02 + rand() * 0.05 })),
      moon: bp.moon ? { dist: bp.radius * 1.95, r: 10 + rand() * 6, speed: 0.25 + rand() * 0.2, phase: rand() * Math.PI * 2 } : null,
      spin: rand() * Math.PI * 2,
    });
  });

  // Solar-wind lanes: five slow currents crossing the Drift. Riding one
  // is free speed; fighting one is a priced mistake.
  const lanes = Array.from({ length: 5 }, (_, i) => {
    const y0 = 480 + (i * (MAP_H - 960)) / 4 + (rand() - 0.5) * 220;
    return {
      x1: 180, y1: y0, x2: MAP_W - 180, y2: y0 + (rand() - 0.5) * 680,
      width: 150 + rand() * 90, strength: 56 + rand() * 40, phase: rand() * Math.PI * 2,
    };
  });

  const beacons = Array.from({ length: 6 }, (_, i) => ({
    id: i, x: 500 + rand() * (MAP_W - 1000), y: 500 + rand() * (MAP_H - 1000),
    r: 13, taken: false, spin: rand() * Math.PI * 2, alloys: 8 + Math.floor(rand() * 10),
  }));

  const nebulae = Array.from({ length: 4 }, (_, i) => {
    const nx = MAP_W * (0.16 + 0.22 * i) + (rand() - 0.5) * 420;
    const ny = MAP_H * (0.26 + 0.18 * ((i * 7) % 4)) + (rand() - 0.5) * 380;
    const r = 320 + rand() * 200;
    return {
      x: nx, y: ny, r, hue: [274, 191, 329, 151][i],
      wisps: Array.from({ length: 8 }, () => ({
        dx: (rand() - 0.5) * r * 1.1, dy: (rand() - 0.5) * r * 1.1,
        r: r * (0.3 + rand() * 0.35), drift: rand() * Math.PI * 2,
      })),
    };
  });

  const asteroids = [];
  for (let c = 0; c < 8; c++) {
    const ax = 420 + rand() * (MAP_W - 840);
    const ay = 420 + rand() * (MAP_H - 840);
    const n = 5 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      asteroids.push({
        x: ax + (rand() - 0.5) * 260, y: ay + (rand() - 0.5) * 260,
        r: 14 + rand() * 26, spin: rand() * Math.PI * 2, seed: rand() * 10,
      });
    }
  }

  const shards = Array.from({ length: 32 }, () => ({
    x: 240 + rand() * (MAP_W - 480), y: 240 + rand() * (MAP_H - 480),
    r: 11 + rand() * 7, taken: false, spin: rand() * Math.PI * 2,
  })).filter((s) => sites.every((site) => gap2(s.x, s.y, site.x, site.y) > 200 * 200));

  // Five parallax star layers plus a faint galactic band and dust
  // washes: depth the eye can feel while drifting.
  const starLayers = [0.1, 0.22, 0.38, 0.58, 0.82].map((depth) => ({
    depth,
    points: Array.from({ length: 150 }, () => ({
      x: rand() * 4400, y: rand() * 3400, r: 0.6 + rand() * 1.9,
      tw: rand() * Math.PI * 2, warm: rand() < 0.22,
    })),
  }));
  const dust = Array.from({ length: 10 }, (_, i) => ({
    x: rand() * MAP_W, y: rand() * MAP_H, r: 700 + rand() * 900,
    hue: [274, 201, 167, 44, 329][i % 5], alpha: 0.05 + rand() * 0.05,
  }));
  const band = Array.from({ length: 90 }, () => ({
    t: rand(), off: (rand() - 0.5) * 260, r: 0.8 + rand() * 1.6, tw: rand() * Math.PI * 2,
  }));

  const comet = {
    x: 300, y: 600 + rand() * 800, vx: 62 + rand() * 20, vy: 26 + rand() * 14,
    r: 16, caught: false, respawn: 0,
  };

  return { sites, lanes, beacons, nebulae, asteroids, shards, starLayers, dust, band, comet, flare: 0 };
}

export function surveyTotal(world) {
  return world.sites.filter((s) => !s.home).length;
}

export function chartedCount(world) {
  return world.sites.filter((s) => !s.home && s.surveyed).length;
}

export function sectorTally(world, sectorId) {
  const list = world.sites.filter((s) => !s.home && s.sector === sectorId);
  return { done: list.filter((s) => s.surveyed).length, total: list.length };
}

export function closestHidden(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.home || site.revealed) continue;
    const d = gap2(x, y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

export function nextObjective(world, ship) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.home || !site.revealed || site.surveyed) continue;
    const d = gap2(ship.x, ship.y, site.x, site.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

// Push of the strongest lane at a point, with its flow direction —
// shared by ship physics and the route forecaster.
export function lanePushAt(world, x, y) {
  let best = null;
  for (const lane of world.lanes) {
    const dx = lane.x2 - lane.x1;
    const dy = lane.y2 - lane.y1;
    const len2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((x - lane.x1) * dx + (y - lane.y1) * dy) / len2));
    const px = lane.x1 + dx * t;
    const py = lane.y1 + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < lane.width && (!best || d < best.d)) {
      const len = Math.sqrt(len2);
      best = { d, lane, fx: dx / len, fy: dy / len, falloff: 1 - d / lane.width };
    }
  }
  return best;
}
