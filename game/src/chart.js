// The star chart: sector nebulae, fuel range rings, routes and site glyphs.

import { SITES, SECTORS, siteById, sectorUnlocked, gateHint, jumpCost, jumpSols, reachRadius, nearestDepotCost, wormholeReady, WORMHOLE_PAIR } from "./sites.js";
import { drawStarfield, drawNebula, drawSiteGlyph, drawShip, ring, hudBox, clearSky } from "./scenes.js";
import { activeQuest, questTarget, relayObjective, RELAY_NUMERALS } from "./missions.js";
import { haulParts } from "./survey.js";

export const WORLD = { w: 1600, h: 1000 };
export const SCALE = 0.6; // 1600x1000 world -> 960x600 canvas

export function toCanvas(x, y) { return [x * SCALE, y * SCALE]; }

export function routeInfo(state, site) {
  const from = siteById(state.at);
  if (!site || site.id === state.at) return { ok: false, here: true, fuel: 0, sols: 0, hazard: site ? site.hazard : 0, reason: "You are here." };
  if (!sectorUnlocked(state, site.sector)) return { ok: false, fuel: 0, sols: 0, hazard: site.hazard, reason: gateHint(site.sector) };
  if (WORMHOLE_PAIR[state.at] === site.id && wormholeReady(state, from)) {
    return { ok: true, wormhole: true, fuel: 0, sols: 1, hazard: 1, reason: "Ride the gyre — free, 1 sol." };
  }
  const fuel = jumpCost(from, site, state);
  const sols = jumpSols(from, site);
  if (fuel > state.fuel) return { ok: false, fuel, sols, hazard: site.hazard, reason: `Needs ${fuel} fuel — tanks hold ${state.fuel}. Refuel at a depot.` };
  if (sols > state.sols) return { ok: false, fuel, sols, hazard: site.hazard, reason: `Needs ${sols} sols — only ${state.sols} left on the charter.` };
  return { ok: true, fuel, sols, hazard: site.hazard, reason: "" };
}

export function chartHitTest(state, px, py) {
  let best = null, bestD = 30;
  for (const s of SITES) {
    const [cx, cy] = toCanvas(s.x, s.y);
    const d = Math.hypot(cx - px, cy - py);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

const HAZARD_WORDS = ["calm", "light rocks", "rocky", "brutal rocks"];

export function drawChart(ctx, state, stars, t) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  clearSky(ctx);
  drawStarfield(ctx, stars, t);

  // Sector nebulae + labels.
  const sectorCentres = [[300, 520], [800, 500], [1120, 560], [1400, 480]];
  for (const sec of SECTORS) {
    const [cx, cy] = toCanvas(sectorCentres[sec.id][0], sectorCentres[sec.id][1]);
    drawNebula(ctx, sec.id, cx, cy, 300, t);
  }
  ctx.font = "800 13px sans-serif";
  for (const sec of SECTORS) {
    const [cx, cy] = toCanvas(sectorCentres[sec.id][0], sectorCentres[sec.id][1] - 330);
    ctx.fillStyle = sectorUnlocked(state, sec.id) ? sec.color : "rgba(154,167,199,0.55)";
    ctx.textAlign = "center";
    ctx.fillText(sec.name.toUpperCase(), cx, Math.max(20, cy));
    ctx.font = "600 10px sans-serif";
    ctx.fillStyle = "rgba(232,236,247,0.6)";
    ctx.fillText(sectorUnlocked(state, sec.id) ? `samples ${sec.samplePrice} cr` : "LOCKED", cx, Math.max(34, cy + 14));
    ctx.font = "800 13px sans-serif";
  }
  ctx.textAlign = "left";

  const here = siteById(state.at);
  const [hx, hy] = toCanvas(here.x, here.y);

  // Fuel rings: amber = reach, teal = return-safe.
  const reach = reachRadius(state) * SCALE;
  const depotCost = nearestDepotCost(state, here);
  const factor = state.upgrades.engine ? 0.7 : 1;
  const safe = Math.max(0, ((state.fuel - depotCost) * 13) / factor) * SCALE;
  ctx.strokeStyle = "rgba(255,217,122,0.75)"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.arc(hx, hy, reach, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,217,122,0.9)"; ctx.font = "700 10.5px sans-serif";
  ctx.fillText(`FUEL RANGE · ${state.fuel}`, hx + reach * 0.71, hy - reach * 0.71);
  if (safe > 24) {
    ctx.strokeStyle = "rgba(87,230,201,0.55)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.arc(hx, hy, safe, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(87,230,201,0.85)";
    ctx.fillText("RETURN-SAFE", hx - safe * 0.71 - 30, hy - safe * 0.71 - 6);
  }

  // Solar-wind lane.
  ctx.strokeStyle = "rgba(183,156,255,0.3)"; ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(...toCanvas(880, 880));
  ctx.quadraticCurveTo(...toCanvas(1150, 620), ...toCanvas(1420, 760));
  ctx.stroke();
  ctx.fillStyle = "rgba(183,156,255,0.8)"; ctx.font = "600 10px sans-serif";
  ctx.fillText("solar-wind lane →", ...toCanvas(1120, 700));

  // Gyre link once charted.
  if (state.surveyed.gyremouth || state.surveyed.crownmouth) {
    const a = siteById("gyremouth"), b = siteById("crownmouth");
    ctx.strokeStyle = "rgba(255,125,156,0.5)"; ctx.lineWidth = 1.6; ctx.setLineDash([2, 6]);
    ctx.beginPath(); ctx.moveTo(...toCanvas(a.x, a.y)); ctx.lineTo(...toCanvas(b.x, b.y)); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Route to the selected site.
  const sel = siteById(state.selected);
  if (sel && sel.id !== state.at) {
    const [sx, sy] = toCanvas(sel.x, sel.y);
    const route = routeInfo(state, sel);
    ctx.strokeStyle = route.ok ? "#ffd97a" : "rgba(255,84,112,0.8)";
    ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.setLineDash([]);
    const mx = (hx + sx) / 2, my = (hy + sy) / 2;
    const label = route.wormhole ? "GYRE · free · 1 sol" : `${route.fuel} fuel · ${route.sols} sol${route.sols > 1 ? "s" : ""} · ${HAZARD_WORDS[sel.hazard]}`;
    ctx.font = "700 11.5px sans-serif";
    const tw = ctx.measureText(label).width + 16;
    hudBox(ctx, mx - tw / 2, my - 44, tw, 20);
    ctx.strokeStyle = route.ok ? "#ffd97a" : "#ff5470";
    ctx.strokeRect(mx - tw / 2, my - 44, tw, 20);
    ctx.fillStyle = route.ok ? "#ffd97a" : "#ff8fa5";
    ctx.textAlign = "center"; ctx.fillText(label, mx, my - 30); ctx.textAlign = "left";
  }

  // Sites.
  for (const s of SITES) {
    const [cx, cy] = toCanvas(s.x, s.y);
    const locked = !sectorUnlocked(state, s.sector);
    const known = state.scanned[s.id] || state.surveyed[s.id];
    const r = s.kind === "heart" ? 20 : s.kind === "planet" ? 15 : 13;
    if (locked) {
      ctx.fillStyle = "rgba(10,15,34,0.55)";
      ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    if (locked) ctx.globalAlpha = 0.45;
    drawSiteGlyph(ctx, s, cx, cy, r, state, t);
    ctx.restore();
    if (s.id === state.selected) ring(ctx, cx, cy, r + 9 + Math.sin(t * 3) * 1.6, "#ffd97a", 2.2);
    ctx.font = known ? "700 11px sans-serif" : "600 10.5px sans-serif";
    ctx.fillStyle = locked ? "rgba(154,167,199,0.7)" : known ? "#e8ecf7" : "rgba(207,216,242,0.75)";
    ctx.textAlign = "center";
    ctx.fillText(known || locked ? s.name : "· uncharted ·", cx, cy + r + 16);
    if (known && !state.surveyed[s.id] && !locked) {
      ctx.font = "600 9.5px sans-serif"; ctx.fillStyle = "rgba(87,230,201,0.85)";
      ctx.fillText(yieldTeaser(s), cx, cy + r + 28);
    }
    ctx.textAlign = "left";
  }

  // Objective markers: gold star = charter, teal diamond = relay stage.
  const active = activeQuest(state);
  const charterId = active ? questTarget(state, active) : null;
  if (charterId) {
    const s = siteById(charterId);
    const [cx, cy] = toCanvas(s.x, s.y);
    const r = s.kind === "heart" ? 20 : s.kind === "planet" ? 15 : 13;
    drawStar(ctx, cx + r + 12, cy - r - 12, 8 + Math.sin(t * 3) * 1.4, "#ffd97a");
    drawTag(ctx, cx, cy - r - 30, `★ CHARTER ${active.index + 1}/7`, "#ffd97a");
  }
  const relayObj = relayObjective(state);
  if (relayObj) {
    let target = relayObj.targetId ? siteById(relayObj.targetId) : null;
    if (!target) {
      // Sell stage: point at the nearest open depot — that is where the
      // stage is completed.
      let best = Infinity;
      for (const s of SITES) {
        if (s.kind !== "depot" || !sectorUnlocked(state, s.sector)) continue;
        const c = jumpCost(here, s, state);
        if (c < best) { best = c; target = s; }
      }
    }
    if (target) {
      const [cx, cy] = toCanvas(target.x, target.y);
      const r = target.kind === "heart" ? 20 : target.kind === "planet" ? 15 : 13;
      const lift = charterId === target.id ? 52 : 30;
      drawDiamond(ctx, cx - r - 12, cy - r - 12, 7 + Math.sin(t * 3 + 1.5) * 1.2, "#57e6c9");
      drawTag(ctx, cx, cy - r - lift, `RELAY ${RELAY_NUMERALS[state.relay.stage]}${relayObj.targetId ? "" : " · SELL HERE"}`, "#57e6c9");
    }
  }

  // Arrival echo: slow rings breathing out from the ship's berth.
  for (let i = 0; i < 2; i++) {
    const phase = (t * 0.45 + i * 0.5) % 1;
    ring(ctx, hx, hy, 16 + phase * 34, `rgba(87,230,201,${0.35 * (1 - phase)})`, 1.6);
  }
  // The ship, riding at its current site.
  drawShip(ctx, hx + 22, hy - 22, -0.5 + Math.sin(t * 0.8) * 0.08, 1.35, false, t);
  ctx.fillStyle = "#ffd97a"; ctx.font = "700 10px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("LUMEN OF HOURS", hx + 22, hy - 40);
  ctx.textAlign = "left";

  // Chart legend, bottom-left: teaches the rings at a glance.
  hudBox(ctx, 10, h - 58, 252, 48);
  ctx.font = "600 10.5px sans-serif";
  ctx.strokeStyle = "#ffd97a"; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(18, h - 42); ctx.lineTo(46, h - 42); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "#e8ecf7"; ctx.fillText("amber ring = fuel range", 52, h - 38);
  ctx.strokeStyle = "#57e6c9"; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(18, h - 24); ctx.lineTo(46, h - 24); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillText("teal ring = can still reach a depot", 52, h - 20);
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawDiamond(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.7, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Pill label centred on (cx, cy) for objective tags.
function drawTag(ctx, cx, cy, text, color) {
  ctx.font = "800 9.5px sans-serif";
  const tw = ctx.measureText(text).width + 12;
  ctx.fillStyle = "rgba(8,12,30,0.92)";
  ctx.fillRect(cx - tw / 2, cy - 8, tw, 16);
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.strokeRect(cx - tw / 2, cy - 8, tw, 16);
  ctx.fillStyle = color; ctx.textAlign = "center";
  ctx.fillText(text, cx, cy + 3.5);
  ctx.textAlign = "left";
}

function yieldTeaser(site) {
  const parts = haulParts(site.yield || {});
  if (site.key === "driftKey") parts.push("DRIFT KEY");
  if (site.key === "cinderCipher") parts.push("CINDER CIPHER");
  if (site.kind === "derelict") parts.push("BOARD HER — 3 rooms");
  if (site.kind === "vault") parts.push("needs 3 star keys");
  if (site.kind === "wormhole") parts.push("gyre shortcut");
  return parts.join(" · ");
}
