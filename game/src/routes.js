// routes.js — chart contracts and the fuel forecaster.
// One job: make every route a decision you can read before you burn —
import { laneInfluence } from './world.js';
// Three ways to fly the same Reach. Chosen on the briefing screen; the
// cards show fuel, streak pay and pace so the pick is informed in seconds.
export const CONTRACTS = [
  {
    id: 'surveyor', name: 'SURVEYOR', tagline: 'The full chart, flown clean.',
    detail: 'Survey all 13 sites. Balanced pay, standard tanks.',
    pace: 'STEADY · dock freely',
    fuel: 100, dataScale: 1, streakBonus: 0.25, timeBonus: 0.4,
  },
  {
    id: 'streak', name: 'STREAK RUNNER', tagline: 'Never dock. Chain everything.',
    detail: 'Survey all 13 without docking for a ×2 data finish. Streaks pay +40% a link.',
    pace: 'FAST · no-dock bonus',
    fuel: 92, dataScale: 1, streakBonus: 0.4, timeBonus: 0.4, noDockBonus: true,
  },
  {
    id: 'deep', name: 'DEEP REACH', tagline: 'The outer dark pays double.',
    detail: 'Outer Dark sites pay double data. Thinner tanks — the lanes and giants carry you.',
    pace: 'RISKY · outer ×2 data',
    fuel: 84, dataScale: 1, streakBonus: 0.25, timeBonus: 0.55, outerDouble: true,
  },
];
export function contractById(id) {
  return CONTRACTS.find((c) => c.id === id) || CONTRACTS[0];
}
// Rough fuel to fly a straight leg: cruise burn per unit, eased when a
const BURN_PER_UNIT = 0.011;
const CRUISE_SPEED = 285;
export function forecastLeg(world, ship, tx, ty) {
  const dx = tx - ship.x, dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  let factor = 1;
  const mid = laneInfluence(world, ship.x + dx * 0.5, ship.y + dy * 0.5);
  if (mid && dist > 0) {
    const along = (mid.fx * dx + mid.fy * dy) / dist;
    factor = 1 - 0.45 * along * mid.falloff;
  }
  const fuel = dist * BURN_PER_UNIT * factor;
  const eta = Math.max(3, Math.round(dist / CRUISE_SPEED + 4));
  return { dist: Math.round(dist), fuel: Math.ceil(fuel), eta, laneHelps: factor < 0.9, laneFights: factor > 1.1 };
}
// Can the ship reach the target and still get home? The reserve verdict
// the objective card shows: SAFE, TIGHT or STRANDING RISK.
export function reserveVerdict(world, ship, target) {
  const home = world.sites[0];
  const out = forecastLeg(world, ship, target.x, target.y);
  const back = forecastLeg(world, { x: target.x, y: target.y }, home.x, home.y);
  const need = out.fuel + back.fuel;
  if (ship.fuel >= need + 14) return { level: 'safe', label: 'RESERVE SAFE', out, back };
  if (ship.fuel >= need) return { level: 'tight', label: 'RESERVE TIGHT', out, back };
  if (ship.fuel >= out.fuel) return { level: 'risk', label: 'ONE-WAY LEG — FIND FUEL', out, back };
  return { level: 'short', label: 'NOT ENOUGH FUEL FOR THIS LEG', out, back };
}
// Fuel the ship must keep to fly straight home from where it is — the
// tick drawn on the fuel gauge so "can I still get home?" is one glance.
export function homeReserve(world, ship) {
  const home = world.sites[0];
  return forecastLeg(world, ship, home.x, home.y).fuel;
}
export function dataPayout(contract, site, streak) {
  let base = site.data;
  if (contract.outerDouble && site.sector === 'outer') base *= 2;
  const mult = 1 + contract.streakBonus * Math.min(4, Math.max(0, streak - 1));
  return Math.round(base * mult * contract.dataScale);
}
// Nerve bonus: surveying the Outer Dark on thin tanks pays half again.
// The Reach rewards the pilot who stays out when home is calling.
export const NERVE_FUEL_LINE = 30;
export const NERVE_MULT = 1.5;
export function nerveReady(ship, site) {
  return !!site && site.sector === 'outer' && !site.surveyed && ship.fuel < NERVE_FUEL_LINE;
}
export function payoutWithNerve(contract, site, streak, ship) {
  const base = dataPayout(contract, site, streak);
  if (nerveReady(ship, site)) return { data: Math.round(base * NERVE_MULT), nerve: true, base };
  return { data: base, nerve: false, base };
}
// Straight-line reach on current fuel — the circle drawn on the star
// chart so "how far can I still go?" is one glance, not arithmetic.
export function fuelRange(ship) {
  return Math.round(ship.fuel / BURN_PER_UNIT);
}
