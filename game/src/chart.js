// The star chart: sector washes, the amber fuel-range ring, plotted
// routes, site discs with name plates, and the ship marker. This is the
// frame the whole expedition is planned from.

import { SITE_CATALOG, SECTORS, fuelRangeRadius, jumpFuelCost, sectorUnlocked, siteById } from './sites.js';
import { drawSiteDisc, drawShip, PALETTE } from './render.js';

export function drawChart(ctx, state, time) {
  drawSectorWashes(ctx, state);
  drawRouteWeb(ctx, state);
  drawRangeRing(ctx, state, time);
  drawPlottedRoute(ctx, state, time);
  for (const site of SITE_CATALOG) drawChartSite(ctx, state, site, time);
  drawShipMarker(ctx, state, time);
  drawChartTitle(ctx, state);
}

function drawSectorWashes(ctx, state) {
  const zones = [
    { sector: 'inner', x: 40, y: 90, w: 560, h: 540 },
    { sector: 'belt', x: 600, y: 90, w: 350, h: 540 },
    { sector: 'deep', x: 950, y: 90, w: 290, h: 540 },
  ];
  for (const zone of zones) {
    const sector = SECTORS.find((s) => s.id === zone.sector);
    const open = sectorUnlocked(zone.sector, state.flags);
    ctx.fillStyle = open ? hexTint(sector.tint, 0.05) : 'rgba(120,120,140,0.05)';
    ctx.strokeStyle = hexTint(sector.tint, open ? 0.35 : 0.15);
    ctx.lineWidth = 1;
    roundRect(ctx, zone.x, zone.y, zone.w, zone.h, 18);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = open ? sector.tint : PALETTE.dim;
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText(sector.name.toUpperCase(), zone.x + 14, zone.y + 24);
    if (!open) {
      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.fillText(zone.sector === 'belt' ? 'needs chart fragment' : 'needs deep key', zone.x + 14, zone.y + 42);
    }
  }
}

function drawRouteWeb(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(95,227,255,0.13)';
  ctx.lineWidth = 1;
  for (let i = 0; i < SITE_CATALOG.length; i++) {
    for (let j = i + 1; j < SITE_CATALOG.length; j++) {
      const a = SITE_CATALOG[i], b = SITE_CATALOG[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 300) {
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawRangeRing(ctx, state, time) {
  const here = siteById(state.hereId);
  const radius = fuelRangeRadius(state.fuel, Boolean(state.flags.engine));
  ctx.save();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath(); ctx.arc(here.x, here.y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.fillText(`FUEL RANGE ${state.fuel}`, here.x + 10, here.y - radius - 8 > 100 ? here.y - radius - 8 : here.y + radius + 18);
  ctx.restore();
}

function drawPlottedRoute(ctx, state, time) {
  if (!state.plottedId || state.plottedId === state.hereId) return;
  const from = siteById(state.hereId);
  const to = siteById(state.plottedId);
  ctx.save();
  ctx.strokeStyle = PALETTE.good;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 8]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
  const cost = jumpFuelCost(from, to, Boolean(state.flags.engine));
  ctx.fillStyle = 'rgba(4,10,20,0.9)';
  roundRect(ctx, mx - 52, my - 14, 104, 26, 8); ctx.fill();
  ctx.fillStyle = PALETTE.good;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`JUMP · ${cost} FUEL`, mx, my + 4);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawChartSite(ctx, state, site, time) {
  const surveyed = state.surveyed.has(site.id);
  const visited = state.visited.has(site.id);
  const locked = !sectorUnlocked(site.sector, state.flags);
  const selected = state.selectedId === site.id;
  const here = state.hereId === site.id;

  drawSiteDisc(ctx, site, { dim: locked });
  if (surveyed) {
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(site.x, site.y, site.r + 5, 0, Math.PI * 2); ctx.stroke();
  }
  if (selected) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -time * 20;
    ctx.beginPath(); ctx.arc(site.x, site.y, site.r + 11, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (!visited && !locked) {
    ctx.fillStyle = 'rgba(4,10,20,0.75)';
    ctx.beginPath(); ctx.arc(site.x + site.r * 0.7, site.y - site.r * 0.7, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', site.x + site.r * 0.7, site.y - site.r * 0.7 + 4);
    ctx.textAlign = 'left';
  }
  if (here) return; // ship marker draws the label

  ctx.font = '600 13px "Segoe UI", sans-serif';
  const label = site.name;
  const w = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(4,10,20,0.78)';
  roundRect(ctx, site.x - w / 2 - 6, site.y + site.r + 6, w + 12, 20, 6); ctx.fill();
  ctx.fillStyle = locked ? PALETTE.dim : PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(label, site.x, site.y + site.r + 20);
  ctx.textAlign = 'left';
}

function drawShipMarker(ctx, state, time) {
  const here = siteById(state.hereId);
  const bob = Math.sin(time * 2) * 2;
  drawShip(ctx, here.x, here.y - here.r - 16 + bob, -Math.PI / 2, 0.25, 0.9);
  ctx.fillStyle = 'rgba(4,10,20,0.85)';
  roundRect(ctx, here.x - 62, here.y + here.r + 6, 124, 22, 7); ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`YOU · ${here.name}`, here.x, here.y + here.r + 21);
  ctx.textAlign = 'left';
}

function drawChartTitle(ctx, state) {
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('Click a site to inspect · Plot course, then Launch · Survey to collect', 400, 700);
}

export function pickSiteAt(x, y) {
  let best = null, bestDist = 46;
  for (const site of SITE_CATALOG) {
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestDist) { best = site; bestDist = d; }
  }
  return best;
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

function hexTint(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
