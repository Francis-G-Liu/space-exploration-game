// Scan, survey, anomaly minigame and depot trade.

import { SECTORS } from "./sites.js";
import { applyDelta, addLog } from "./state.js";

export const DEPOT_PRICES = { fuel: 2, hull: 3, probe: 12 };

export function canScan(state, site) {
  return !state.scanned[site.id] && state.probes > 0 && sectorOpen(state, site);
}

export function sectorOpen(state, site) {
  if (site.sector <= 1) return true;
  if (site.sector === 2) return state.keys.driftKey;
  return state.keys.cinderCipher;
}

export function doScan(state, site) {
  state.probes -= 1;
  state.scanned[site.id] = true;
  addLog(state, `<b>Scan — ${site.name}.</b> ${scanReport(site)}`, "find");
  return scanReport(site);
}

export function scanReport(site) {
  const parts = [];
  const y = site.yield || {};
  if (y.samples) parts.push(`${y.samples} sample cases`);
  if (y.fuel) parts.push(`${y.fuel} fuel`);
  if (y.probes) parts.push(`${y.probes} probes`);
  if (y.credits) parts.push(`${y.credits} credits`);
  if (y.hull) parts.push(`hull material (+${y.hull})`);
  if (site.key === "driftKey") parts.push("the DRIFT KEY");
  if (site.key === "cinderCipher") parts.push("the CINDER CIPHER (win the anomaly scan)");
  const hazardWord = ["calm approach", "light rocks", "dense rocks", "brutal rocks"][site.hazard];
  return `Yield: ${parts.join(", ") || "a quiet harbour"}. Approach: ${hazardWord}.`;
}

export function doSurvey(state, site, bonus = 0) {
  state.surveyed[site.id] = true;
  state.scanned[site.id] = true;
  const y = { ...(site.yield || {}) };
  if (bonus > 0 && y.samples) y.samples += bonus;
  // A crew in high spirits works fast: morale 5+ hauls one extra sample case.
  let moraleNote = "";
  if (state.morale >= 5 && y.samples) {
    y.samples += 1;
    moraleNote = " The crew, in high spirits, packs one extra case for luck.";
  }
  applyDelta(state, y);
  if (site.key === "driftKey") state.keys.driftKey = true;
  if (site.key === "cinderCipher") state.keys.cinderCipher = true;
  const gains = Object.entries(y).map(([k, v]) => `+${v} ${k}`).join(", ");
  addLog(state, `<b>Discovery — ${site.name}.</b> ${site.find}${moraleNote}${gains ? ` <b>[${gains}]</b>` : ""}`, "find");
  if (site.key === "driftKey") addLog(state, `<b>The Hollow Drift is open.</b> The drift key turns in a lock that is mostly metaphor, and entirely real.`, "find");
  if (site.key === "cinderCipher") addLog(state, `<b>The Crown of Cinders is open.</b> The cipher sings the gate awake.`, "find");
  return y;
}

// Anomaly scan minigame: a ring expands; stop it inside the target band.
// Three good stops resolve the anomaly; each miss costs nothing but nerve.
export function newAnomalyScan(site) {
  return { site, ring: 0, speed: 0.55, hits: 0, misses: 0, band: [0.62, 0.8], done: false, won: false, flash: 0 };
}

export function stepAnomaly(scan, dt) {
  if (scan.done) return;
  scan.ring += scan.speed * dt;
  scan.flash = Math.max(0, scan.flash - dt * 2);
  if (scan.ring > 1.05) {
    scan.ring = 0;
    scan.misses += 1;
    scan.flash = 1;
    if (scan.misses >= 3) { scan.done = true; scan.won = false; }
  }
}

export function pulseAnomaly(scan) {
  if (scan.done) return null;
  const inBand = scan.ring >= scan.band[0] && scan.ring <= scan.band[1];
  if (inBand) {
    scan.hits += 1;
    scan.flash = 1;
    scan.ring = 0;
    scan.speed += 0.16;
    scan.band = [0.6 + scan.hits * 0.03, 0.78 + scan.hits * 0.02];
    if (scan.hits >= 3) { scan.done = true; scan.won = true; }
    return "hit";
  }
  scan.misses += 1;
  scan.flash = 1;
  scan.ring = 0;
  if (scan.misses >= 3) { scan.done = true; scan.won = false; }
  return "miss";
}

export function drawAnomaly(ctx, state, scan, t) {
  const cx = ctx.canvas.width / 2, cy = ctx.canvas.height / 2 - 20;
  ctx.fillStyle = "rgba(5,8,26,0.92)";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff7d9c"; ctx.font = "bold 20px sans-serif";
  ctx.fillText(`ANOMALY SCAN — ${scan.site.name}`, cx, 74);
  ctx.fillStyle = "#cdd6f2"; ctx.font = "13px sans-serif";
  ctx.fillText("Press SPACE / tap PULSE when the ring crosses the bright band. Three locks resolve the anomaly.", cx, 98);
  // Target band.
  const R = 190;
  ctx.strokeStyle = "rgba(255,125,156,0.25)"; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.arc(cx, cy, R * ((scan.band[0] + scan.band[1]) / 2), 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ff7d9c"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R * scan.band[0], 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R * scan.band[1], 0, Math.PI * 2); ctx.stroke();
  // Expanding ring.
  const rr = R * scan.ring;
  ctx.strokeStyle = scan.flash > 0.4 ? "#ffffff" : "#57e6c9"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  // Pips.
  ctx.font = "bold 15px sans-serif";
  ctx.fillStyle = "#57e6c9";
  ctx.fillText(`locks ${"●".repeat(scan.hits)}${"○".repeat(3 - scan.hits)}`, cx - 90, cy + R + 46);
  ctx.fillStyle = "#ff7d9c";
  ctx.fillText(`misses ${"●".repeat(scan.misses)}${"○".repeat(Math.max(0, 3 - scan.misses))}`, cx + 90, cy + R + 46);
  if (scan.done) {
    ctx.fillStyle = scan.won ? "#57e6c9" : "#ffb3c2";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(scan.won ? "ANOMALY RESOLVED" : "THE SIGNAL SLIPS AWAY", cx, cy + R + 86);
  }
  ctx.textAlign = "left";
}

export function depotTrade(state, site, action) {
  const price = SECTORS[site.sector].samplePrice;
  if (action === "sell") {
    if (state.samples <= 0) return null;
    const gain = state.samples * price;
    state.soldSamples += state.samples;
    addLog(state, `<b>Sold ${state.samples} sample cases</b> at ${site.name} for ${gain} credits (${price}/case in ${SECTORS[site.sector].name}).`);
    state.credits += gain;
    state.samples = 0;
    return gain;
  }
  if (action === "fuel" && state.credits >= DEPOT_PRICES.fuel * 10) {
    state.credits -= DEPOT_PRICES.fuel * 10; state.fuel = Math.min(120, state.fuel + 10);
    addLog(state, `Bought 10 fuel at ${site.name}.`);
    return 10;
  }
  if (action === "hull" && state.credits >= DEPOT_PRICES.hull * 10) {
    state.credits -= DEPOT_PRICES.hull * 10; state.hull = Math.min(100, state.hull + 10);
    addLog(state, `Hull patched +10 at ${site.name}.`);
    return 10;
  }
  if (action === "probe" && state.credits >= DEPOT_PRICES.probe) {
    state.credits -= DEPOT_PRICES.probe; state.probes = Math.min(12, state.probes + 1);
    addLog(state, `Bought 1 probe at ${site.name}.`);
    return 1;
  }
  return null;
}
