// render.js — drawing the Reach: starfield, wind lanes, nebulae, planets,
// gravity wells, the survey beam, minimap and the sector star chart.
// One job: paint space so a single frame reads as a place.

import { WORLD_W, WORLD_H, SECTORS } from './world.js';
import { scanRadiusOf } from './ship.js';
import { drawFx } from './fx.js';

export function makeCamera() { return { x: 0, y: 0, zoom: 1 }; }

export function followCamera(cam, ship, viewW, viewH, dt) {
  const lookX = ship.x + ship.vx * 0.35, lookY = ship.y + ship.vy * 0.35;
  const k = Math.min(1, dt * 4);
  cam.x += (lookX - cam.x) * k;
  cam.y += (lookY - cam.y) * k;
  cam.x = Math.max(viewW / cam.zoom / 2 - 220, Math.min(WORLD_W - viewW / cam.zoom / 2 + 220, cam.x));
  cam.y = Math.max(viewH / cam.zoom / 2 - 220, Math.min(WORLD_H - viewH / cam.zoom / 2 + 220, cam.y));
}

function hsl(h, s, l, a = 1) { return `hsla(${h}, ${s}%, ${l}%, ${a})`; }

function drawStars(ctx, world, cam, viewW, viewH, time) {
  for (const layer of world.stars) {
    const tw = viewW + 60, th = viewH + 60;
    for (const star of layer.points) {
      let sx = (star.x - cam.x * layer.depth) % tw; if (sx < 0) sx += tw;
      let sy = (star.y - cam.y * layer.depth) % th; if (sy < 0) sy += th;
      sx -= 30; sy -= 30;
      const flicker = 0.6 + 0.4 * Math.sin(time * 1.7 + star.tw);
      ctx.fillStyle = star.warm
        ? `rgba(255, 226, 170, ${0.5 + 0.5 * flicker * layer.depth})`
        : `rgba(205, 225, 255, ${0.45 + 0.55 * flicker * layer.depth})`;
      ctx.beginPath(); ctx.arc(sx, sy, star.r * (0.8 + layer.depth * 0.7), 0, Math.PI * 2); ctx.fill();
      if (star.r > 1.9) {
        ctx.strokeStyle = `rgba(220,235,255,${0.35 * flicker})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy); ctx.lineTo(sx + 6, sy);
        ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy + 6);
        ctx.stroke();
      }
    }
  }
}

// Solar-wind lanes: three flowing chevron streams with a soft corridor.
function drawLanes(ctx, world, time) {
  for (const lane of world.lanes) {
    const dx = lane.x2 - lane.x1, dy = lane.y2 - lane.y1;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const corridor = ctx.createLinearGradient(
      lane.x1 + nx * lane.width, lane.y1 + ny * lane.width,
      lane.x1 - nx * lane.width, lane.y1 - ny * lane.width);
    corridor.addColorStop(0, 'rgba(79,227,193,0)');
    corridor.addColorStop(0.5, 'rgba(79,227,193,0.07)');
    corridor.addColorStop(1, 'rgba(79,227,193,0)');
    ctx.fillStyle = corridor;
    ctx.beginPath();
    ctx.moveTo(lane.x1 + nx * lane.width, lane.y1 + ny * lane.width);
    ctx.lineTo(lane.x2 + nx * lane.width, lane.y2 + ny * lane.width);
    ctx.lineTo(lane.x2 - nx * lane.width, lane.y2 - ny * lane.width);
    ctx.lineTo(lane.x1 - nx * lane.width, lane.y1 - ny * lane.width);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(79,227,193,0.5)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 26; i++) {
      const t = ((i / 26) + (time * 0.045 + lane.phase) % 1) % 1;
      const px = lane.x1 + dx * t, py = lane.y1 + dy * t;
      const fade = Math.sin(t * Math.PI);
      ctx.strokeStyle = `rgba(79,227,193,${0.15 + 0.5 * fade})`;
      ctx.beginPath();
      ctx.moveTo(px - ux * 16 + nx * 9, py - uy * 16 + ny * 9);
      ctx.lineTo(px + ux * 10, py + uy * 10);
      ctx.lineTo(px - ux * 16 - nx * 9, py - uy * 16 - ny * 9);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(79,227,193,0.75)';
    ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR WIND — FREE PUSH', lane.x1 + dx * 0.5, lane.y1 + dy * 0.5 - lane.width - 8);
  }
}

function drawNebula(ctx, neb, time) {
  for (const wisp of neb.wisps) {
    const wx = neb.x + wisp.dx + Math.sin(time * 0.12 + wisp.drift) * 18;
    const wy = neb.y + wisp.dy + Math.cos(time * 0.1 + wisp.drift) * 14;
    const g = ctx.createRadialGradient(wx, wy, 8, wx, wy, wisp.r);
    g.addColorStop(0, hsl(neb.hue, 82, 56, 0.3));
    g.addColorStop(0.6, hsl(neb.hue, 76, 42, 0.15));
    g.addColorStop(1, hsl(neb.hue, 70, 30, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(wx, wy, wisp.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = hsl(neb.hue, 85, 70, 0.4);
  ctx.setLineDash([6, 10]); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(neb.x, neb.y, neb.r * 0.95, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = hsl(neb.hue, 90, 82, 0.8);
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RADIATION NEBULA', neb.x, neb.y - neb.r * 0.95 - 9);
}

function drawGravityWell(ctx, site, time) {
  const well = site.radius + 240;
  ctx.strokeStyle = 'rgba(170,160,255,0.3)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 12]);
  ctx.beginPath(); ctx.arc(site.x, site.y, well, time * 0.08, time * 0.08 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(190,180,255,0.75)';
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAVITY WELL — SKIM TO SLINGSHOT', site.x, site.y - well - 8);
}

function drawPlanetBody(ctx, site, time) {
  const { x, y, radius: r, hue } = site;
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
  glow.addColorStop(0, hsl(hue, 85, 60, 0.3));
  glow.addColorStop(1, hsl(hue, 85, 50, 0));
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();

  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r);
  body.addColorStop(0, hsl(hue, 82, 76));
  body.addColorStop(0.55, hsl(hue, 72, 52));
  body.addColorStop(1, hsl(hue, 70, 24));
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = hsl(hue, 65, 34, 0.5);
  for (const c of site.craters || []) {
    ctx.beginPath(); ctx.arc(x + c.dx * r, y + c.dy * r, c.r * r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = hsl(hue, 60, 30, 0.35);
  for (const s of site.speckle || []) {
    ctx.beginPath(); ctx.arc(x + s.dx * r, y + s.dy * r, s.r * r, 0, Math.PI * 2); ctx.fill();
  }
  if (site.trait === 'bands') {
    ctx.fillStyle = hsl(hue, 80, 40, 0.3);
    ctx.fillRect(x - r, y + r * 0.12, r * 2, r * 0.16);
    ctx.fillRect(x - r, y - r * 0.34, r * 2, r * 0.1);
    ctx.fillStyle = hsl(hue, 90, 84, 0.22);
    ctx.fillRect(x - r, y - r * 0.05, r * 2, r * 0.07);
  }
  if (site.trait === 'lava') {
    ctx.strokeStyle = 'rgba(255,120,40,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y + (i - 1) * r * 0.35);
      ctx.bezierCurveTo(x - r * 0.2, y + (i - 1) * r * 0.35 - 12, x + r * 0.25, y + (i - 1) * r * 0.35 + 12, x + r * 0.7, y + (i - 1) * r * 0.3);
      ctx.stroke();
    }
  }
  if (site.trait === 'crystal') {
    ctx.fillStyle = hsl(hue, 90, 85, 0.5);
    for (let i = 0; i < 5; i++) {
      const cx = x + Math.cos(i * 1.7 + site.spin) * r * 0.45;
      const cy = y + Math.sin(i * 2.3 + site.spin) * r * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 9); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 5, cy);
      ctx.closePath(); ctx.fill();
    }
  }
  if (site.trait === 'ruins') {
    ctx.strokeStyle = 'rgba(255,226,170,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + site.spin;
      const rx = x + Math.cos(a) * r * 0.5, ry = y + Math.sin(a) * r * 0.42;
      ctx.strokeRect(rx - 4, ry - 7, 8, 14);
    }
  }
  if (site.trait === 'aurora') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(120,255,200,${0.35 - i * 0.08})`;
      ctx.lineWidth = 3 - i * 0.6;
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        const ax = x - r * 0.85 + t * r * 1.7;
        const ay = y - r * 0.45 + i * 9 + Math.sin(t * 9 + time * 1.4 + i) * 7;
        if (k === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
    }
  }
  if (site.trait === 'hollow') {
    ctx.strokeStyle = 'rgba(230,220,255,0.6)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(10,6,20,0.85)';
    ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  if (site.trait === 'lantern') {
    const flick = 0.7 + 0.3 * Math.sin(time * 2.6);
    const lg = ctx.createRadialGradient(x, y, 2, x, y, r * 1.3);
    lg.addColorStop(0, `rgba(255,220,140,${0.55 * flick})`);
    lg.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, Math.PI * 2); ctx.fill();
  }
  const shade = ctx.createLinearGradient(x - r, y - r, x + r * 0.9, y + r * 0.9);
  shade.addColorStop(0.55, 'rgba(2,4,12,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = hsl(hue, 90, 82, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r + 1.5, Math.PI * 0.7, Math.PI * 1.65); ctx.stroke();

  if (site.ringed) {
    ctx.strokeStyle = hsl(hue, 70, 78, 0.65);
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.55, r * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = hsl(hue, 70, 65, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 0.5, -0.25, 0, Math.PI * 2); ctx.stroke();
  }

  if (site.moon) {
    const ma = site.moon.phase + time * site.moon.speed;
    const mx = x + Math.cos(ma) * site.moon.dist;
    const my = y + Math.sin(ma) * site.moon.dist * 0.62;
    ctx.strokeStyle = 'rgba(180,200,255,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, site.moon.dist, site.moon.dist * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
    const mg = ctx.createRadialGradient(mx - 3, my - 3, 1, mx, my, site.moon.r);
    mg.addColorStop(0, '#e8eeff'); mg.addColorStop(1, '#5a6a96');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, site.moon.r, 0, Math.PI * 2); ctx.fill();
  }

  if (site.home) {
    ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 26, time * 0.3, time * 0.3 + Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x + Math.cos(time * 0.3) * (r + 26), y + Math.sin(time * 0.3) * (r + 26), 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawOrbitRing(ctx, site, ship, time) {
  const r = site.radius + 95;
  const surveyingHere = ship && ship.surveying === site;
  ctx.strokeStyle = site.surveyed ? 'rgba(242,193,78,0.55)' : 'rgba(150,180,255,0.4)';
  ctx.lineWidth = site.surveyed ? 2 : 1.4;
  ctx.setLineDash(site.surveyed ? [] : [7, 7]);
  ctx.beginPath(); ctx.arc(site.x, site.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (surveyingHere) {
    ctx.strokeStyle = '#4fe3c1'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(site.x, site.y, r, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4fe3c1';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SURVEYING ${Math.floor(ship.surveyProgress * 100)}%`, site.x, site.y - r - 14);
  }
}

// The survey beam: a scanning cone from ship to planet while a survey runs.
function drawSurveyBeam(ctx, ship, time) {
  if (!ship || !ship.surveying) return;
  const site = ship.surveying;
  const sweep = Math.sin(time * 2.2) * 0.35;
  const base = Math.atan2(site.y - ship.y, site.x - ship.x);
  const dist = Math.hypot(site.x - ship.x, site.y - ship.y);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(base + sweep);
  const grad = ctx.createLinearGradient(0, 0, dist, 0);
  grad.addColorStop(0, 'rgba(79,227,193,0.4)');
  grad.addColorStop(1, 'rgba(79,227,193,0.05)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(dist, -site.radius * 0.75);
  ctx.lineTo(dist, site.radius * 0.75);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(79,227,193,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.x + Math.cos(base + sweep) * dist, ship.y + Math.sin(base + sweep) * dist);
  ctx.stroke();
}

function drawPlanetLabels(ctx, world, ship) {
  const plates = [];
  for (const site of world.sites) {
    if (!site.revealed && !site.home) continue;
    const near = ship && Math.hypot(ship.x - site.x, ship.y - site.y) < 950;
    const label = site.home ? site.name : `${site.name}${site.surveyed ? ' ✓' : ''}`;
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    const w = Math.max(ctx.measureText(label).width, near && !site.home ? 160 : 0) + 18;
    plates.push({ site, label, near, w, x: site.x, y: site.y + site.radius + 14, h: near && !site.home ? 46 : 24 });
  }
  plates.sort((a, b) => a.y - b.y);
  for (let i = 1; i < plates.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = plates[j], b = plates[i];
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && b.y < a.y + a.h + 4) b.y = a.y + a.h + 4;
    }
  }
  for (const p of plates) {
    ctx.fillStyle = 'rgba(4,6,15,0.66)';
    ctx.beginPath(); ctx.roundRect(p.x - p.w / 2, p.y, p.w, p.h, 7); ctx.fill();
    ctx.strokeStyle = p.site.surveyed && !p.site.home ? 'rgba(242,193,78,0.5)' : 'rgba(140,170,255,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(p.x - p.w / 2, p.y, p.w, p.h, 7); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(p.label, p.x, p.y + 17);
    if (p.near && !p.site.home) {
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = p.site.surveyed ? '#f2c14e' : '#9fb0d8';
      const sector = SECTORS.find((s) => s.id === p.site.sector);
      ctx.fillText(p.site.surveyed ? `${p.site.kind} · charted` : `${p.site.kind} · ${sector ? sector.label : ''}`, p.x, p.y + 35);
    }
  }
}

function drawObjectiveMarker(ctx, site, ship, time) {
  if (!site) return;
  if (ship.surveying === site) return;
  const d = Math.round(Math.hypot(ship.x - site.x, ship.y - site.y));
  const pulse = 1 + 0.12 * Math.sin(time * 3.2);
  const r = (site.radius + 118) * pulse;
  ctx.strokeStyle = 'rgba(242,193,78,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 9]);
  ctx.beginPath(); ctx.arc(site.x, site.y, r, time * 0.5, time * 0.5 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const dy = site.y - r - 26;
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(site.x, dy - 9); ctx.lineTo(site.x + 7, dy); ctx.lineTo(site.x, dy + 9); ctx.lineTo(site.x - 7, dy);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(`OBJECTIVE · ${d}`, site.x, dy - 16);
}

function drawUnrevealed(ctx, site, time) {
  const pulse = 0.5 + 0.3 * Math.sin(time * 2 + site.id);
  ctx.fillStyle = `rgba(160, 190, 255, ${pulse})`;
  ctx.beginPath(); ctx.arc(site.x, site.y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(160, 190, 255, ${pulse * 0.7})`;
  ctx.beginPath(); ctx.arc(site.x, site.y, 12 + 4 * Math.sin(time * 2 + site.id), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(200,215,255,0.85)';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('?', site.x, site.y - 16);
}

function drawComet(ctx, comet, time) {
  if (!comet || comet.caught) return;
  const tail = Math.atan2(-comet.vy, -comet.vx);
  ctx.save();
  ctx.translate(comet.x, comet.y);
  ctx.rotate(tail);
  const grad = ctx.createLinearGradient(0, 0, 150, 0);
  grad.addColorStop(0, 'rgba(190,240,255,0.75)');
  grad.addColorStop(1, 'rgba(190,240,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -7); ctx.lineTo(150, -2); ctx.lineTo(150, 2); ctx.lineTo(0, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(comet.x - 4, comet.y - 4, 1, comet.x, comet.y, comet.r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#7fb6d9');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(comet.x, comet.y, comet.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200,240,255,0.9)';
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMET — CATCH FOR +20 FUEL', comet.x, comet.y - 28);
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.spin);
  ctx.fillStyle = '#6d6a7a';
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rr = rock.r * (0.72 + 0.28 * Math.sin(rock.seed + i * 2.3));
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,22,34,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(-rock.r * 0.3, -rock.r * 0.3, rock.r * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShard(ctx, shard, time) {
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(shard.spin + time * 0.6);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, shard.r * 2.4);
  g.addColorStop(0, 'rgba(140,230,255,0.55)');
  g.addColorStop(1, 'rgba(140,230,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, shard.r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#bfefff';
  ctx.beginPath();
  ctx.moveTo(0, -shard.r); ctx.lineTo(shard.r * 0.6, 0); ctx.lineTo(0, shard.r); ctx.lineTo(-shard.r * 0.6, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(0, -shard.r * 0.3, shard.r * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, beacon, time) {
  if (beacon.taken) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + beacon.id);
  ctx.save();
  ctx.translate(beacon.x, beacon.y);
  ctx.strokeStyle = `rgba(242,193,78,${0.5 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 22 + 5 * Math.sin(time * 2.4 + beacon.id), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, 7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0c1428';
  ctx.font = '900 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', 0, 5);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,233,176,0.9)';
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SALVAGE', beacon.x, beacon.y - 30);
}

function drawTrail(ctx, ship) {
  if (!ship.trail || ship.trail.length < 2) return;
  for (let i = 1; i < ship.trail.length; i++) {
    const a = ship.trail[i - 1], b = ship.trail[i];
    const alpha = Math.max(0, b.life) * 0.35;
    ctx.strokeStyle = `rgba(140,200,255,${alpha})`;
    ctx.lineWidth = 1 + (i / ship.trail.length) * 3;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function drawShip(ctx, ship, time) {
  drawTrail(ctx, ship);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrustLevel > 0) {
    const flick = 0.8 + 0.35 * Math.sin(time * 40);
    const len = (ship.thrustLevel > 0.8 ? 54 : 33) * flick;
    const glow = ctx.createRadialGradient(-16, 0, 2, -16, 0, 30);
    glow.addColorStop(0, 'rgba(255,200,110,0.5)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(-16, 0, 30, 0, Math.PI * 2); ctx.fill();
    const flame = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    flame.addColorStop(0, 'rgba(255,244,190,0.98)');
    flame.addColorStop(0.4, 'rgba(255,160,60,0.85)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -7); ctx.lineTo(-14 - len, 0); ctx.lineTo(-13, 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = ship.invuln > 0 && Math.floor(time * 14) % 2 === 0 ? '#ffd9d2' : '#dfe7ff';
  ctx.beginPath();
  ctx.moveTo(28, 0); ctx.lineTo(5, -8); ctx.lineTo(-13, -19); ctx.lineTo(-9, -5);
  ctx.lineTo(-17, 0); ctx.lineTo(-9, 5); ctx.lineTo(-13, 19); ctx.lineTo(5, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(39,64,110,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(12, -5); ctx.lineTo(-6, -3); ctx.moveTo(12, 5); ctx.lineTo(-6, 3); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(11, -4.5); ctx.lineTo(11, 4.5); ctx.closePath(); ctx.fill();
  const canopy = ctx.createLinearGradient(0, -4, 0, 4);
  canopy.addColorStop(0, '#7fd8ff'); canopy.addColorStop(1, '#27406e');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(7, 0, 7, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  const blink = Math.sin(time * 4) > 0 ? 1 : 0.25;
  ctx.fillStyle = `rgba(79,227,193,${blink})`;
  ctx.beginPath(); ctx.arc(-12, -16, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(242,193,78,${1.25 - blink})`;
  ctx.beginPath(); ctx.arc(-12, 16, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (ship.surveying) {
    ctx.strokeStyle = 'rgba(79,227,193,0.3)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 37, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#4fe3c1';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 37, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2); ctx.stroke();
  }
}

function drawScanPulse(ctx, ship) {
  if (!ship.scanPulse) return;
  const { x, y, r } = ship.scanPulse;
  const alpha = Math.max(0, 1 - r / scanRadiusOf(ship));
  ctx.strokeStyle = `rgba(79,227,193,${0.8 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(79,227,193,${0.35 * alpha})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(79,227,193,${0.18 * alpha})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, Math.PI * 2); ctx.stroke();
}

// The forecast line: a dashed leg from ship to objective labelled with
// its fuel price, turning red when the reserve home is gone. This is
// the route decision, drawn on the map itself.
function drawForecastLine(ctx, ship, objective, verdict, time) {
  // While a survey runs, preview the onward leg to the set course so
  // the frame still shows the next route decision.
  if (ship.surveying && ship.course) {
    const from = ship.surveying;
    ctx.strokeStyle = 'rgba(242,193,78,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 22;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(ship.course.x, ship.course.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const mx = from.x + (ship.course.x - from.x) * 0.3, my = from.y + (ship.course.y - from.y) * 0.3;
    const label = 'NEXT LEG AFTER THIS SURVEY';
    ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(4,6,15,0.78)';
    ctx.beginPath(); ctx.roundRect(mx - w / 2, my - 26, w, 22, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(mx - w / 2, my - 26, w, 22, 7); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(label, mx, my - 11);
    return;
  }
  if (!objective || !verdict || ship.surveying) return;
  const color = verdict.level === 'safe' ? '79,227,193'
    : verdict.level === 'tight' ? '242,193,78' : '255,122,107';
  ctx.strokeStyle = `rgba(${color},0.65)`;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(objective.x, objective.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (ship.x + objective.x) / 2, my = (ship.y + objective.y) / 2;
  const label = `≈${verdict.out.fuel} FUEL · ${verdict.label}`;
  ctx.font = '800 12.5px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(4,6,15,0.78)';
  ctx.beginPath(); ctx.roundRect(mx - w / 2, my - 26, w, 22, 7); ctx.fill();
  ctx.strokeStyle = `rgba(${color},0.7)`;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(mx - w / 2, my - 26, w, 22, 7); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(label, mx, my - 11);
}

function drawCourse(ctx, ship, time) {
  if (!ship.course) return;
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(ship.course.x, ship.course.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5;
  const r = 14 + 3 * Math.sin(time * 4);
  ctx.beginPath(); ctx.arc(ship.course.x, ship.course.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COURSE', ship.course.x, ship.course.y - r - 6);
}

function drawEdgeArrows(ctx, world, ship, cam, viewW, viewH) {
  const hw = viewW / cam.zoom / 2, hh = viewH / cam.zoom / 2;
  const targets = world.sites
    .filter((s) => !s.home && s.revealed && !s.surveyed)
    .map((s) => ({ s, d: Math.hypot(s.x - ship.x, s.y - ship.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  for (const { s: site, d } of targets) {
    const dx = site.x - cam.x, dy = site.y - cam.y;
    if (Math.abs(dx) < hw - 40 && Math.abs(dy) < hh - 40) continue;
    const scale = Math.min((hw - 56) / Math.abs(dx || 1), (hh - 84) / Math.abs(dy || 1));
    const ax = cam.x + dx * scale, ay = cam.y + dy * scale;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = hsl(site.hue, 85, 68, 0.95);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -8); ctx.lineTo(-9, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    const text = `${site.name} · ${Math.round(d)}`;
    const w = ctx.measureText(text).width + 14;
    const lx = Math.max(cam.x - hw + w / 2 + 6, Math.min(cam.x + hw - w / 2 - 6, ax));
    ctx.fillStyle = 'rgba(4,6,15,0.66)';
    ctx.beginPath(); ctx.roundRect(lx - w / 2, ay + 12, w, 20, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(text, lx, ay + 26);
  }
}

function drawMinimap(ctx, world, ship, viewW, viewH, objective, time) {
  const mw = 204, mh = 156, mx = 14, my = viewH - mh - 76;
  ctx.fillStyle = 'rgba(8,13,32,0.88)';
  ctx.strokeStyle = 'rgba(140,170,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('REACH MAP · 3 SECTORS', mx + 10, my + 16);
  const px = (wx) => mx + 8 + (wx / WORLD_W) * (mw - 16);
  const py = (wy) => my + 22 + (wy / WORLD_H) * (mh - 30);
  for (const lane of world.lanes) {
    ctx.strokeStyle = 'rgba(79,227,193,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px(lane.x1), py(lane.y1)); ctx.lineTo(px(lane.x2), py(lane.y2)); ctx.stroke();
  }
  for (const neb of world.nebulae) {
    ctx.fillStyle = hsl(neb.hue, 75, 55, 0.3);
    ctx.beginPath(); ctx.arc(px(neb.x), py(neb.y), (neb.r / WORLD_W) * mw, 0, Math.PI * 2); ctx.fill();
  }
  if (ship.course) {
    ctx.strokeStyle = 'rgba(242,193,78,0.5)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(px(ship.x), py(ship.y)); ctx.lineTo(px(ship.course.x), py(ship.course.y)); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const site of world.sites) {
    if (!site.revealed && !site.home) {
      ctx.fillStyle = 'rgba(160,190,255,0.5)';
      ctx.beginPath(); ctx.arc(px(site.x), py(site.y), 2, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    ctx.fillStyle = site.home ? '#f2c14e' : hsl(site.hue, 85, 65);
    ctx.beginPath(); ctx.arc(px(site.x), py(site.y), site.home ? 4 : 3.4, 0, Math.PI * 2); ctx.fill();
    if (site.surveyed && !site.home) {
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px(site.x), py(site.y), 6, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (objective) {
    const pr = 8 + 2.5 * Math.sin(time * 3.2);
    ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(px(objective.x), py(objective.y), pr, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y)); ctx.rotate(ship.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -3.4); ctx.lineTo(-4, 3.4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawVignette(ctx, ship, viewW, viewH, time) {
  const g = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.42, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72);
  g.addColorStop(0, 'rgba(2,4,12,0)');
  g.addColorStop(1, 'rgba(2,4,12,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, viewW, viewH);
  const danger = ship && (ship.fuel < 20 || ship.hull < 30 || ship.inNebula);
  if (danger) {
    const pulse = 0.16 + 0.1 * Math.sin(time * 5);
    const dg = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.38, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.7);
    dg.addColorStop(0, 'rgba(224,74,58,0)');
    dg.addColorStop(1, `rgba(224,74,58,${pulse.toFixed(3)})`);
    ctx.fillStyle = dg;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

export function drawScene(ctx, world, ship, cam, viewW, viewH, time, fx, objective, verdict) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, viewW, viewH);
  drawStars(ctx, world, cam, viewW, viewH, time);
  ctx.save();
  ctx.translate(viewW / 2 + (fx ? fx.shakeX : 0), viewH / 2 + (fx ? fx.shakeY : 0));
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawLanes(ctx, world, time);
  drawComet(ctx, world.comet, time);
  for (const neb of world.nebulae) drawNebula(ctx, neb, time);
  for (const shard of world.shards) if (!shard.taken) drawShard(ctx, shard, time);
  for (const beacon of world.beacons) drawBeacon(ctx, beacon, time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock);
  for (const site of world.sites) {
    if (site.revealed || site.home) {
      if (site.gravity) drawGravityWell(ctx, site, time);
      drawOrbitRing(ctx, site, ship, time);
      drawPlanetBody(ctx, site, time);
    } else drawUnrevealed(ctx, site, time);
  }
  drawObjectiveMarker(ctx, objective, ship, time);
  drawForecastLine(ctx, ship, objective, verdict, time);
  drawCourse(ctx, ship, time);
  drawScanPulse(ctx, ship);
  drawSurveyBeam(ctx, ship, time);
  if (fx) drawFx(ctx, fx);
  drawEdgeArrows(ctx, world, ship, cam, viewW, viewH);
  drawPlanetLabels(ctx, world, ship);
  drawShip(ctx, ship, time);

  ctx.restore();
  drawMinimap(ctx, world, ship, viewW, viewH, objective, time);
  drawVignette(ctx, ship, viewW, viewH, time);
}

export function drawChart(ctx, world, ship, objective) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = '#060a1c';
  ctx.fillRect(0, 0, W, H);
  const px = (wx) => 34 + (wx / WORLD_W) * (W - 68);
  const py = (wy) => 30 + (wy / WORLD_H) * (H - 60);
  // Sector rings around Port Meridian.
  const home = world.sites[0];
  const scaleX = (W - 68) / WORLD_W;
  for (const sector of SECTORS) {
    ctx.strokeStyle = 'rgba(242,193,78,0.28)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.ellipse(px(home.x), py(home.y), sector.ring[1] * 1.18 * scaleX, sector.ring[1] * 0.92 * ((H - 60) / WORLD_H), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = 'rgba(140,170,255,0.14)';
  for (let i = 1; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(34 + (W - 68) * i / 6, 30); ctx.lineTo(34 + (W - 68) * i / 6, H - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, 30 + (H - 60) * i / 6); ctx.lineTo(W - 34, 30 + (H - 60) * i / 6); ctx.stroke();
  }
  for (const lane of world.lanes) {
    ctx.strokeStyle = 'rgba(79,227,193,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px(lane.x1), py(lane.y1)); ctx.lineTo(px(lane.x2), py(lane.y2)); ctx.stroke();
  }
  for (const neb of world.nebulae) {
    ctx.fillStyle = hsl(neb.hue, 75, 55, 0.25);
    ctx.beginPath(); ctx.arc(px(neb.x), py(neb.y), (neb.r / WORLD_W) * W, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hsl(neb.hue, 85, 78, 0.7);
    ctx.font = '600 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('nebula', px(neb.x), py(neb.y) + 3);
  }
  // Sector labels ride the north-west arc of each ring, drawn over the
  // nebulae so they never stack on the sites along the chart's top.
  for (const sector of SECTORS) {
    ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    const labelX = Math.max(84, px(home.x) - sector.ring[1] * 1.18 * scaleX * 0.82);
    const labelY = Math.max(48, py(home.y) - sector.ring[1] * 0.92 * ((H - 60) / WORLD_H) * 0.45);
    const labelW = ctx.measureText(sector.label).width + 16;
    ctx.fillStyle = 'rgba(4,6,15,0.78)';
    ctx.beginPath(); ctx.roundRect(labelX - labelW / 2, labelY - 13, labelW, 19, 6); ctx.fill();
    ctx.fillStyle = 'rgba(242,193,78,0.95)';
    ctx.fillText(sector.label, labelX, labelY);
  }
  const route = world.sites.filter((s) => s.surveyed).sort((a, b) => a.surveyOrder - b.surveyOrder);
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.setLineDash([5, 5]); ctx.lineWidth = 1.8;
  ctx.beginPath();
  route.forEach((site, i) => {
    if (i === 0) ctx.moveTo(px(site.x), py(site.y));
    else ctx.lineTo(px(site.x), py(site.y));
  });
  ctx.stroke(); ctx.setLineDash([]);
  ctx.save();
  ctx.translate(W - 56, 52);
  ctx.strokeStyle = 'rgba(242,193,78,0.7)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(4, 0); ctx.lineTo(0, 18); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -26);
  ctx.restore();

  const placedLabels = [];
  for (const site of world.sites) {
    const x = px(site.x), y = py(site.y);
    if (!site.revealed && !site.home) {
      ctx.fillStyle = 'rgba(160,190,255,0.55)';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(200,215,255,0.75)';
      ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y - 8);
      continue;
    }
    ctx.fillStyle = site.home ? '#f2c14e' : hsl(site.hue, 85, 62);
    ctx.beginPath(); ctx.arc(x, y, site.home ? 8 : 7, 0, Math.PI * 2); ctx.fill();
    if (site.surveyed && !site.home) {
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#0c1428';
      ctx.beginPath(); ctx.arc(x + 11, y - 11, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#f2c14e';
      ctx.font = '800 9px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(site.surveyOrder), x + 11, y - 8);
    }
    if (objective && site === objective) {
      ctx.strokeStyle = 'rgba(79,227,193,0.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.stroke();
    }
    const above = site.id % 2 === 0;
    let nameY = above ? y - 17 : y + 27;
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    const sub = site.home ? 'home dock' : site.surveyed ? 'surveyed ✓' : site.kind;
    const labelW = Math.max(ctx.measureText(site.name).width, ctx.measureText(sub).width) + 14;
    for (let tries = 0; tries < 9; tries++) {
      const top = (above ? nameY - 14 : nameY) - 12;
      const clash = placedLabels.some((r) => Math.abs(r.x - x) < (r.w + labelW) / 2 && Math.abs(r.top - top) < 40);
      if (!clash) break;
      nameY += above ? -19 : 19;
    }
    const kindY = above ? nameY - 14 : nameY + 14;
    const boxTop = (above ? kindY : nameY) - 12;
    placedLabels.push({ x, w: labelW, top: boxTop });
    ctx.fillStyle = 'rgba(4,6,15,0.74)';
    ctx.beginPath(); ctx.roundRect(x - labelW / 2, boxTop, labelW, 31, 5); ctx.fill();
    // Name always reads first, kind/status second, whichever side the
    // label sits on.
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText(site.name, x, boxTop + 14);
    ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = site.surveyed && !site.home ? '#f2c14e' : '#9fb0d8';
    ctx.fillText(sub, x, boxTop + 27);
  }
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y)); ctx.rotate(ship.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -5); ctx.lineTo(-7, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YOU', px(ship.x), py(ship.y) - 14);
}
