// routes.js — contracts and the fuel forecaster. One job: price every
// leg before the pilot burns it, so route choice is a readable decision.
import { lanePushAt } from './world.js';

// Three ways to fly the same Drift, picked on the briefing screen.
export const CONTRACTS = [
  {
    id: 'surveyor', name: 'SURVEYOR', tagline: 'The full chart, flown clean.',
    detail: 'Survey all 13 sites. Balanced pay, standard tanks.',
    pace: 'STEADY · dock freely',
    fuel: 100, streakBonus: 0.25, timeRate: 0.4,
  },
  {
    id: 'streak', name: 'STREAK RUNNER', tagline: 'Never dock. Chain everything.',
    detail: 'Survey all 13 without docking. Streaks pay +40% a link, and a no-dock finish adds +400.',
    pace: 'FAST · no-dock bonus',
    fuel: 92, streakBonus: 0.4, timeRate: 0.4, noDockBonus: true,
  },
  {
    id: 'deep', name: 'DEEP REACH', tagline: 'The outer dark pays double.',
    detail: 'Outer Dark sites pay double data. Thinner tanks — lanes and giants carry you.',
    pace: 'RISKY · outer ×2 data',
    fuel: 84, streakBonus: 0.25, timeRate: 0.55, outerDouble: true,
  },
];

export function contractById(id) {
  return CONTRACTS.find((c) => c.id === id) || CONTRACTS[0];
}

const BURN_PER_UNIT = 0.011;
const CRUISE = 290;

// Price a straight leg from a point to a target. A lane blowing with
// the leg cuts the bill; a headwind lane raises it.
export function priceLeg(world, from, tx, ty) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const dist = Math.hypot(dx, dy);
  let factor = 1;
  const mid = lanePushAt(world, from.x + dx * 0.5, from.y + dy * 0.5);
  if (mid && dist > 0) {
    const along = (mid.fx * dx + mid.fy * dy) / dist;
    factor = 1 - 0.45 * along * mid.falloff;
  }
  return {
    dist: Math.round(dist),
    fuel: Math.ceil(dist * BURN_PER_UNIT * factor),
    eta: Math.max(3, Math.round(dist / CRUISE + 4)),
    windHelps: factor < 0.9,
    windFights: factor > 1.1,
  };
}

// Can the ship fly to the target and still get home? SAFE, TIGHT, a
// one-way gamble, or simply not enough fuel — said in plain words.
export function reserveCheck(world, ship, target) {
  const home = world.sites[0];
  const out = priceLeg(world, ship, target.x, target.y);
  const back = priceLeg(world, target, home.x, home.y);
  const need = out.fuel + back.fuel;
  if (ship.fuel >= need + 14) return { level: 'safe', label: 'RESERVE SAFE', out, back };
  if (ship.fuel >= need) return { level: 'tight', label: 'RESERVE TIGHT', out, back };
  if (ship.fuel >= out.fuel) return { level: 'risk', label: 'ONE-WAY LEG — FIND FUEL', out, back };
  return { level: 'short', label: 'NOT ENOUGH FUEL FOR THIS LEG', out, back };
}

// Fuel needed to fly straight home from here — the white tick drawn on
// the fuel gauge, so "can I still get home?" is one glance.
export function fuelHome(world, ship) {
  return priceLeg(world, ship, world.sites[0].x, world.sites[0].y).fuel;
}

// Straight-line reach on current tanks: the dashed circle on the chart.
export function tankReach(ship) {
  return Math.round(ship.fuel / BURN_PER_UNIT);
}

export function basePayout(contract, site, streak) {
  let base = site.data;
  if (contract.outerDouble && site.sector === 'outer') base *= 2;
  const mult = 1 + contract.streakBonus * Math.min(4, Math.max(0, streak - 1));
  return Math.round(base * mult);
}

// Nerve: surveying the Outer Dark on thin tanks pays half again. The
// Drift rewards the pilot who stays out when home is calling.
export const NERVE_LINE = 30;
export const NERVE_MULT = 1.5;

export function nerveLive(ship, site) {
  return !!site && site.sector === 'outer' && !site.surveyed && ship.fuel < NERVE_LINE;
}

export function payoutFor(contract, site, streak, ship) {
  const base = basePayout(contract, site, streak);
  if (nerveLive(ship, site)) return { data: Math.round(base * NERVE_MULT), nerve: true, base };
  return { data: base, nerve: false, base };
}
