// Surveying: the landing sweep, the anomaly pulse scan, and depot trade.

import { applyDelta, addLog } from "./state.js";
import { drawSurfaceScene, drawSiteGlyph, drawStarfield, drawNebula, ring, hudBox, clearSky } from "./scenes.js";
import { SECTORS } from "./sites.js";

// One haul wording for site cards, chart teasers and boarding salvage.
export function haulParts(y, plus = false) {
  const p = plus ? "+" : "";
  const parts = [];
  if (y.samples) parts.push(`${p}${y.samples} samples`);
  if (y.fuel) parts.push(`+${y.fuel} fuel`);
  if (y.probes) parts.push(`+${y.probes} probes`);
  if (y.hull) parts.push(`+${y.hull} hull`);
  if (y.credits) parts.push(`${p}${y.credits} credits`);
  return parts;
}

// ---- Survey sweep: 1.4s landing scan, then the haul lands ----

export function startSurvey(site) {
  return { site, progress: 0, done: false };
}

export function stepSurvey(sv, dt) {
  sv.progress = Math.min(1, sv.progress + dt / 1.4);
  if (sv.progress >= 1 && !sv.done) { sv.done = true; return "done"; }
  return null;
}

export function drawSurvey(ctx, state, sv, t) {
  drawSurfaceScene(ctx, sv.site, t, sv.progress);
  const w = ctx.canvas.width;
  hudBox(ctx, 12, 12, 380, 56);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "700 14px sans-serif";
  ctx.fillText(`SURVEYING ${sv.site.name.toUpperCase()}`, 22, 35);
  ctx.fillStyle = "#9aa7c7"; ctx.font = "11.5px sans-serif";
  ctx.fillText(sv.progress < 1 ? "sweeping the surface…" : "survey complete", 22, 54);
  ctx.fillStyle = "#0a0f22"; ctx.fillRect(12, ctx.canvas.height - 24, w - 24, 10);
  ctx.fillStyle = "#ffd97a"; ctx.fillRect(12, ctx.canvas.height - 24, (w - 24) * sv.progress, 10);
  ctx.strokeStyle = "#2c3a66"; ctx.strokeRect(12, ctx.canvas.height - 24, w - 24, 10);
}

// Applies a site's yield + gate key; `extra` merges boarding salvage.
export function surveyHaul(state, site, extra = null) {
  const lines = [];
  const y = site.yield || {};
  const delta = {};
  if (y.samples) { delta.samples = y.samples; lines.push(`+${y.samples} sample cases`); }
  if (y.fuel) { delta.fuel = y.fuel; lines.push(`+${y.fuel} fuel`); }
  if (y.probes) { delta.probes = y.probes; lines.push(`+${y.probes} probes`); }
  if (y.hull) { delta.hull = y.hull; lines.push(`+${y.hull} hull patched`); }
  if (y.credits) { delta.credits = y.credits; lines.push(`+${y.credits} credits`); }
  if (extra) {
    for (const [k, v] of Object.entries(extra.delta || {})) delta[k] = (delta[k] || 0) + v;
    for (const line of extra.lines || []) lines.push(`boarding salvage: ${line}`);
  }
  // Recorded pre-scan: blind contracts pay for unscanned surveys.
  state.blindSurveyed[site.id] = !state.scanned[site.id];
  applyDelta(state, delta);
  if (site.key === "driftKey" && !state.keys.driftKey) {
    state.keys.driftKey = true;
    lines.push("DRIFT KEY — the Hollow Drift is open");
  }
  if (site.key === "cinderCipher" && !state.keys.cinderCipher) {
    state.keys.cinderCipher = true;
    lines.push("CINDER CIPHER — the Crown of Cinders is open");
  }
  state.surveyed[site.id] = true;
  state.scanned[site.id] = true;
  state.stats.surveys += 1;
  addLog(state, `${site.find} (${lines.join(", ")})`, "find");
  return lines;
}

// ---- Anomaly pulse scan: stop the ring in the gold band ×3 ----

export function startAnomaly(state, site) {
  return {
    site, ring: 0, speed: 0.55, hits: 0, misses: 0,
    bandLo: 0.55, bandHi: state.upgrades.scanner ? 0.88 : 0.8,
    flash: 0, flashKind: "", done: false, failed: false,
  };
}

export function stepAnomaly(a, dt) {
  a.flash = Math.max(0, a.flash - dt * 2);
  a.ring += a.speed * dt;
  if (a.ring > 1.12) {
    a.ring = 0;
    a.misses += 1;
    a.flash = 1; a.flashKind = "miss";
    if (a.misses >= 5) { a.failed = true; a.done = true; return "failed"; }
    return "miss";
  }
  return null;
}

export function pulseAnomaly(a) {
  if (a.ring >= a.bandLo && a.ring <= a.bandHi) {
    a.hits += 1;
    a.flash = 1; a.flashKind = "hit";
    a.ring = 0;
    a.speed += 0.12;
    if (a.hits >= 3) { a.done = true; return "done"; }
    return "hit";
  }
  a.misses += 1;
  a.flash = 1; a.flashKind = "miss";
  a.ring = 0;
  if (a.misses >= 5) { a.failed = true; a.done = true; return "failed"; }
  return "miss";
}

export function drawAnomaly(ctx, state, a, stars, t) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  clearSky(ctx);
  drawStarfield(ctx, stars, t);
  drawNebula(ctx, a.site.sector, w / 2, h / 2, 340, t);
  const cx = w / 2, cy = h / 2 - 10;
  const c = SECTORS[a.site.sector];
  // The anomaly itself, large.
  drawSiteGlyph(ctx, a.site, cx, cy, 92, state, t);
  // Bright band + expanding pulse ring.
  const maxR = 190;
  ring(ctx, cx, cy, maxR * ((a.bandLo + a.bandHi) / 2), "rgba(255,217,122,0.95)", 16);
  ring(ctx, cx, cy, maxR * a.bandLo, "rgba(255,217,122,0.25)");
  ring(ctx, cx, cy, maxR * a.bandHi, "rgba(255,217,122,0.25)");
  const inBand = a.ring >= a.bandLo && a.ring <= a.bandHi;
  ring(ctx, cx, cy, Math.max(4, maxR * a.ring), inBand ? "#57e6c9" : "#e8ecf7", 3.4);
  if (a.flash > 0) {
    ctx.fillStyle = a.flashKind === "hit" ? `rgba(87,230,201,${a.flash * 0.14})` : `rgba(255,84,112,${a.flash * 0.14})`;
    ctx.fillRect(0, 0, w, h);
  }
  // HUD.
  hudBox(ctx, 12, 12, 430, 66);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "700 14px sans-serif";
  ctx.fillText(`ANOMALY SCAN — ${a.site.name.toUpperCase()}`, 22, 36);
  ctx.font = "12px sans-serif"; ctx.fillStyle = "#9aa7c7";
  ctx.fillText(`Press SPACE / click when the ring crosses the gold band`, 22, 56);
  ctx.fillStyle = "#ffd97a"; ctx.font = "800 15px sans-serif";
  ctx.fillText(`PULSE ${a.hits}/3`, 22, 74);
  ctx.fillStyle = "#ff8fa5"; ctx.font = "700 12px sans-serif";
  ctx.fillText(`misses ${a.misses}/5`, 120, 74);
  hudBox(ctx, w - 272, 12, 260, 66);
  ctx.fillStyle = c.color; ctx.font = "700 12px sans-serif";
  ctx.fillText(a.site.key === "cinderCipher" ? "prize: the CINDER CIPHER" : "prize: anomaly samples", w - 260, 36);
  ctx.fillStyle = "#9aa7c7"; ctx.font = "11.5px sans-serif";
  ctx.fillText("three clean pulses resolve the chord", w - 260, 56);
}

// ---- Depot trade: prices, upgrades and sample selling ----

export const TRADE = [
  { id: "fuel", label: "Buy 20 fuel", price: 12, delta: { fuel: 20 } },
  { id: "hull", label: "Patch hull +25", price: 20, delta: { hull: 25 } },
  { id: "probe", label: "Buy 1 probe", price: 8, delta: { probes: 1 } },
];

export const UPGRADES = [
  { id: "engine", label: "Ion engine — jumps cost 30% less fuel", price: 90 },
  { id: "plating", label: "Aegis plating — +40 hull cap, strikes halved", price: 80 },
  { id: "scanner", label: "Deep scanner — scans reveal 2 sites, wider pulse band", price: 70 },
  { id: "tanks", label: "Long tanks — +40 fuel cap", price: 75 },
];

export function sellValue(state, site) {
  return state.samples * SECTORS[site.sector].samplePrice;
}

export function sellSamples(state, site) {
  const price = SECTORS[site.sector].samplePrice;
  const n = state.samples;
  const gain = n * price;
  state.samples = 0;
  state.credits += gain;
  state.soldSamples += n;
  state.stats.bestSale = Math.max(state.stats.bestSale, gain);
  addLog(state, `Sold ${n} sample cases at ${site.name} for ${gain} credits (${price} cr each — further out pays more).`, "find");
  return gain;
}
