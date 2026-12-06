// Scanning and surveying: a scan spends a probe to reveal a site's
// yield before you commit; a survey collects it, lands the discovery
// in the log, and advances the mission chain.

import { clampResources, pushLog, SAMPLE_PRICE } from './state.js';
import { advanceMissions } from './missions.js';

export function scanSite(state, site) {
  if (state.probes <= 0) return { ok: false, reason: 'No probes left. Depots sell more.' };
  if (state.scanned.has(site.id)) return { ok: false, reason: 'Already scanned.' };
  state.probes -= 1;
  state.scanned.add(site.id);
  const yieldText = describeYield(site);
  pushLog(state, `Scan of ${site.name}: ${yieldText}. Hazard ${site.hazard}/3.`, '');
  return { ok: true, yieldText };
}

export function describeYield(site) {
  switch (site.yieldKind) {
    case 'depot': return 'depot services (fuel, hull, probes; buys samples)';
    case 'samples': return `${site.yieldAmount} sample canisters`;
    case 'fuel': return `+${site.yieldAmount} fuel`;
    case 'hull': return `hull +${site.yieldAmount}`;
    case 'probes': return `+${site.yieldAmount} probes`;
    case 'credits': return `+${site.yieldAmount} credits`;
    case 'chart-fragment': return 'CHART FRAGMENT (opens the Shatter Belt)';
    case 'engine': return 'tuned engine (cheaper far jumps)';
    case 'deep-key': return 'DEEP KEY (opens the Ashen Deep)';
    case 'silence': return 'the echo, silenced (mission)';
    case 'heart': return 'the final charting (mission)';
    default: return 'unknown';
  }
}

/** Collect a site's yield. Returns { ok, find, mission } for the UI. */
export function surveySite(state, site) {
  if (state.surveyed.has(site.id)) return { ok: false, reason: 'Already surveyed.' };
  state.surveyed.add(site.id);
  state.visited.add(site.id);
  state.discoveries.push(site.find);

  switch (site.yieldKind) {
    case 'samples': state.samples += site.yieldAmount; break;
    case 'fuel': state.fuel += site.yieldAmount; break;
    case 'hull': state.hull += site.yieldAmount; break;
    case 'probes': state.probes += site.yieldAmount; break;
    case 'credits': state.credits += site.yieldAmount; break;
    case 'chart-fragment': state.flags['chart-fragment'] = true; break;
    case 'engine': state.flags.engine = true; break;
    case 'deep-key': state.flags['deep-key'] = true; break;
    case 'silence': state.flags.silence = true; break;
    case 'heart': state.flags.heart = true; break;
    case 'depot': break;
  }
  clampResources(state);
  pushLog(state, site.find, 'find');
  const mission = advanceMissions(state);
  if (mission) pushLog(state, `Charter step complete: ${mission.title}`, 'mission');
  return { ok: true, find: site.find, mission };
}

/** Depot services: sell samples, buy fuel/hull/probes. Returns a summary. */
export function useDepot(state, site) {
  const notes = [];
  if (state.samples > 0) {
    const earned = state.samples * SAMPLE_PRICE;
    state.credits += earned;
    notes.push(`sold ${state.samples} samples (+${earned} credits)`);
    state.samples = 0;
  }
  const fuelNeed = state.fuelMax - state.fuel;
  const fuelBuy = Math.min(fuelNeed, state.credits);
  if (fuelBuy > 0) { state.fuel += fuelBuy; state.credits -= fuelBuy; notes.push(`+${fuelBuy} fuel`); }
  const hullNeed = state.hullMax - state.hull;
  const hullBuy = Math.min(hullNeed, Math.floor(state.credits / 2));
  if (hullBuy > 0) { state.hull += hullBuy; state.credits -= hullBuy * 2; notes.push(`hull +${hullBuy}`); }
  const probeNeed = state.probesMax - state.probes;
  const probeBuy = Math.min(probeNeed, Math.floor(state.credits / 9));
  if (probeBuy > 0) { state.probes += probeBuy; state.credits -= probeBuy * 9; notes.push(`+${probeBuy} probes`); }
  clampResources(state);
  const summary = notes.length ? notes.join(' · ') : 'tanks already full';
  pushLog(state, `${site.name} depot: ${summary}.`, '');
  return summary;
}
