// One expedition run: ship resources, chart progress, mission flags, log.
// Everything the HUD and debrief read comes from this object.

import { SITE_CATALOG, siteById } from './sites.js';

export const MAX_SOL = 40;
export const SAMPLE_PRICE = 22;
export const FUEL_PRICE = 1;
export const HULL_PRICE = 2;
export const PROBE_PRICE = 9;

export function createRunState(seed) {
  return {
    seed,
    mode: 'briefing', // briefing | chart | flight | event | debrief
    sol: 1,
    fuel: 100, fuelMax: 100,
    hull: 100, hullMax: 100,
    probes: 6, probesMax: 9,
    credits: 120,
    samples: 0,
    hereId: 'cinder',
    plottedId: null,
    selectedId: 'cinder',
    visited: new Set(['cinder']),
    surveyed: new Set(),
    scanned: new Set(),
    flags: {},
    discoveries: [],
    log: [],
    flight: null,
    pendingEvent: null,
    outcome: null,
    score: 0,
  };
}

export function pushLog(state, text, kind = '') {
  state.log.push({ sol: state.sol, text, kind });
  if (state.log.length > 60) state.log.shift();
}

export function currentSite(state) {
  return siteById(state.hereId);
}

export function chartPercent(state) {
  return Math.round((state.surveyed.size / SITE_CATALOG.length) * 100);
}

export function computeScore(state) {
  const chart = state.surveyed.size * 120;
  const finds = state.discoveries.length * 60;
  const wealth = state.credits + state.samples * SAMPLE_PRICE;
  const timeBonus = Math.max(0, (MAX_SOL - state.sol)) * 15;
  const heartBonus = state.flags.heart ? 800 : 0;
  return chart + finds + wealth + timeBonus + heartBonus;
}

/** Stranded = no fuel to move and no way to buy more where you sit. */
export function isStranded(state) {
  const here = currentSite(state);
  if (here.type === 'station') return false;
  return state.fuel < 4 && state.credits < 20;
}

export function clampResources(state) {
  state.fuel = Math.max(0, Math.min(state.fuelMax, state.fuel));
  state.hull = Math.max(0, Math.min(state.hullMax, state.hull));
  state.probes = Math.max(0, Math.min(state.probesMax, state.probes));
  state.credits = Math.max(0, state.credits);
  state.samples = Math.max(0, state.samples);
}
