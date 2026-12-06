// The star chart: sector bands, fuel-range ring, plotted route and site picking.

import { SITES, SECTORS, siteById, sectorUnlocked, jumpCost, jumpSols } from "./sites.js";
import { drawBackdrop, drawShip, drawSiteGlyph, WORLD } from "./render.js";

export const CHART_VIEW = { w: 960, h: 600 };

export function chartScale(canvas) {
  return Math.min(canvas.width / WORLD.w, canvas.height / WORLD.h);
}

export function worldToChart(canvas, wx, wy) {
  const s = chartScale(canvas);
  const ox = (canvas.width - WORLD.w * s) / 2;
  const oy = (canvas.height - WORLD.h * s) / 2;
  return { x: ox + wx * s, y: oy + wy * s, s };
}

export function pickSite(canvas, state, px, py) {
  let best = null, bestD = 30;
  for (const site of SITES) {
    const p = worldToChart(canvas, site.x, site.y);
    const d = Math.hypot(p.x - px, p.y - py);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

export function drawChart(ctx, state, stars, t) {
  const canvas = ctx.canvas;
  drawBackdrop(ctx, stars, t, 0, 0, chartScale(canvas));
  const s = chartScale(canvas);
  const ox = (canvas.width - WORLD.w * s) / 2;
  const oy = (canvas.height - WORLD.h * s) / 2;

  // Sector bands with labels.
  const bands = [
    { x0: 0, x1: 560, sector: 0 }, { x0: 560, x1: 990, sector: 1 },
    { x0: 990, x1: 1300, sector: 2 }, { x0: 1300, x1: 1600, sector: 3 },
  ];
  ctx.font = "600 12px sans-serif"; ctx.textAlign = "left";
  for (const b of bands) {
    const sec = SECTORS[b.sector];
    const open = sectorUnlocked(state, b.sector);
    ctx.fillStyle = open ? hexA(sec.color, 0.05) : "rgba(40,48,80,0.18)";
    ctx.fillRect(ox + b.x0 * s, oy, (b.x1 - b.x0) * s, WORLD.h * s);
    ctx.strokeStyle = "rgba(120,140,200,0.25)"; ctx.setLineDash([3, 6]);
    ctx.beginPath(); ctx.moveTo(ox + b.x0 * s, oy); ctx.lineTo(ox + b.x0 * s, oy + WORLD.h * s); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = open ? sec.color : "#7c8ab3";
    ctx.fillText(sec.name.toUpperCase() + (open ? "" : "  🔒"), ox + b.x0 * s + 8, oy + 20);
  }

  const here = siteById(state.at);
  const sel = siteById(state.selected);
  const hp = worldToChart(canvas, here.x, here.y);

  // Fuel-range ring: how far the current tanks can jump.
  const rangePx = state.fuel * 14 * s * (state.upgrades.engine ? 1.42 : 1);
  ctx.strokeStyle = "rgba(255,180,84,0.55)"; ctx.lineWidth = 1.6; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.arc(hp.x, hp.y, rangePx, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,180,84,0.8)"; ctx.font = "10px sans-serif";
  ctx.fillText("fuel range", hp.x + rangePx * 0.72, hp.y - rangePx * 0.72);

  // Plotted route to the selected site.
  if (sel && sel.id !== here.id) {
    const sp = worldToChart(canvas, sel.x, sel.y);
    const cost = jumpCost(here, sel, state);
    const sols = jumpSols(here, sel);
    const afford = cost <= state.fuel && sectorUnlocked(state, sel.sector);
    ctx.strokeStyle = afford ? "#ffd97a" : "#ff7d9c";
    ctx.lineWidth = 2.2; ctx.setLineDash([10, 5]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(sp.x, sp.y); ctx.stroke();
    ctx.setLineDash([]);
    const mx = (hp.x + sp.x) / 2, my = (hp.y + sp.y) / 2;
    ctx.fillStyle = "#0d1430"; ctx.strokeStyle = afford ? "#ffd97a" : "#ff7d9c"; ctx.lineWidth = 1;
    const label = `${cost} fuel · ${sols} sol${sols > 1 ? "s" : ""} · hazard ${"◆".repeat(sel.hazard)}${"◇".repeat(3 - sel.hazard)}`;
    ctx.font = "600 11px sans-serif";
    const w = ctx.measureText(label).width + 14;
    roundRect(ctx, mx - w / 2, my - 24, w, 18, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = afford ? "#ffd97a" : "#ffb3c2"; ctx.textAlign = "center";
    ctx.fillText(label, mx, my - 11);
    ctx.textAlign = "left";
  }

  // Sites.
  for (const site of SITES) {
    const p = worldToChart(canvas, site.x, site.y);
    const r = site.kind === "heart" ? 15 : site.kind === "planet" ? 11 : 9;
    drawSiteGlyph(ctx, site, p.x, p.y, r, state);
    const isSel = sel && site.id === sel.id;
    const isHere = site.id === here.id;
    ctx.font = isSel ? "bold 12px sans-serif" : "11px sans-serif";
    ctx.fillStyle = isSel ? "#ffffff" : isHere ? "#ffd97a" : "#b9c4e4";
    ctx.textAlign = "center";
    ctx.fillText(site.name, p.x, p.y + r + 16);
    if (isSel) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
      const pulse = 3 + Math.sin(t * 4) * 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 9 + pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.textAlign = "left";
  }

  // The ship, nose toward the selection.
  let ang = -Math.PI / 2;
  if (sel && sel.id !== here.id) ang = Math.atan2(sel.y - here.y, sel.x - here.x);
  drawShip(ctx, hp.x, hp.y - 20, ang, 1.15, 0, t);
  ctx.fillStyle = "#ffd97a"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("KESTREL", hp.x, hp.y - 36);
  ctx.textAlign = "left";
}

function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
