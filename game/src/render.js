// render.js — drawing the Reach: starfield, nebulae, planets, the ship,
// course marker, minimap and the star chart. One job: paint space.

import { WORLD_W, WORLD_H } from './world.js';
import { scanRadiusOf } from './ship.js';
import { drawFx } from './fx.js';

export function makeCamera() { return { x: 0, y: 0, zoom: 1 }; }

export function followCamera(cam, ship, viewW, viewH, dt) {
  const lookX = ship.x + ship.vx * 0.35, lookY = ship.y + ship.vy * 0.35;
  const k = Math.min(1, dt * 4);
  cam.x += (lookX - cam.x) * k;
  cam.y += (lookY - cam.y) * k;
  cam.x = Math.max(viewW / cam.zoom / 2 - 200, Math.min(WORLD_W - viewW / cam.zoom / 2 + 200, cam.x));
  cam.y = Math.max(viewH / cam.zoom / 2 - 200, Math.min(WORLD_H - viewH / cam.zoom / 2 + 200, cam.y));
}

function hsl(h, s, l, a = 1) { return `hsla(${h}, ${s}%, ${l}%, ${a})`; }

function drawStars(ctx, world, cam, viewW, viewH, time) {
  // Screen-space tiling: each layer drifts at its own depth, stars wrap
  // around the view so the sky is never empty.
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
      if (star.r > 1.9) { // cross sparkle on the brightest stars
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

function drawNebula(ctx, neb, time) {
  // Layered wisps drift slowly inside the hazard boundary.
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

function drawPlanetBody(ctx, site, time) {
  const { x, y, radius: r, hue } = site;
  // Atmosphere glow
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
  glow.addColorStop(0, hsl(hue, 85, 60, 0.3));
  glow.addColorStop(1, hsl(hue, 85, 50, 0));
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();

  // Body with a lit limb
  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r);
  body.addColorStop(0, hsl(hue, 82, 76));
  body.addColorStop(0.55, hsl(hue, 72, 52));
  body.addColorStop(1, hsl(hue, 70, 24));
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  // Surface detail, clipped to the disc: craters, speckle, bands,
  // and a terminator shadow so the world reads as a sphere.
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
  if (site.kind === 'Ice Giant' || site.kind === 'Ocean World' || site.kind === 'Verdant World') {
    ctx.fillStyle = hsl(hue, 80, 40, 0.3);
    ctx.fillRect(x - r, y + r * 0.12, r * 2, r * 0.16);
    ctx.fillRect(x - r, y - r * 0.34, r * 2, r * 0.1);
    ctx.fillStyle = hsl(hue, 90, 84, 0.22);
    ctx.fillRect(x - r, y - r * 0.05, r * 2, r * 0.07);
  }
  if (site.kind === 'Ember World') {
    ctx.strokeStyle = 'rgba(255,120,40,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y + (i - 1) * r * 0.35);
      ctx.bezierCurveTo(x - r * 0.2, y + (i - 1) * r * 0.35 - 12, x + r * 0.25, y + (i - 1) * r * 0.35 + 12, x + r * 0.7, y + (i - 1) * r * 0.3);
      ctx.stroke();
    }
  }
  if (site.kind === 'Crystal Field') {
    ctx.fillStyle = hsl(hue, 90, 85, 0.5);
    for (let i = 0; i < 5; i++) {
      const cx = x + Math.cos(i * 1.7 + site.spin) * r * 0.45;
      const cy = y + Math.sin(i * 2.3 + site.spin) * r * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 9); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 5, cy);
      ctx.closePath(); ctx.fill();
    }
  }
  const shade = ctx.createLinearGradient(x - r, y - r, x + r * 0.9, y + r * 0.9);
  shade.addColorStop(0.55, 'rgba(2,4,12,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  // Atmosphere rim on the lit side
  ctx.strokeStyle = hsl(hue, 90, 82, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r + 1.5, Math.PI * 0.7, Math.PI * 1.65); ctx.stroke();

  // Ring system
  if (site.ringed) {
    ctx.strokeStyle = hsl(hue, 70, 78, 0.65);
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.55, r * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = hsl(hue, 70, 65, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 0.5, -0.25, 0, Math.PI * 2); ctx.stroke();
  }

  // Orbiting moon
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

  // Port Meridian gets a dock ring + beacon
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
    // The ring fills with teal as the survey completes.
    ctx.strokeStyle = '#4fe3c1'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(site.x, site.y, r, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4fe3c1';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SURVEYING ${Math.floor(ship.surveyProgress * 100)}%`, site.x, site.y - r - 14);
  }
}

// Two-pass planet labels: measure every plate, then nudge plates apart
// vertically so neighbouring worlds never print over each other.
function drawPlanetLabels(ctx, world, ship) {
  const plates = [];
  for (const site of world.sites) {
    if (!site.revealed && !site.home) continue;
    const near = ship && Math.hypot(ship.x - site.x, ship.y - site.y) < 900;
    const label = site.home ? site.name : `${site.name}${site.surveyed ? ' ✓' : ''}`;
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    const w = Math.max(ctx.measureText(label).width, near && !site.home ? 150 : 0) + 18;
    plates.push({ site, label, near, w, x: site.x, y: site.y + site.radius + 14, h: near && !site.home ? 44 : 24 });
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
      ctx.fillText(p.site.surveyed ? `${p.site.kind} · charted` : `${p.site.kind} · unsurveyed`, p.x, p.y + 34);
    }
  }
}

function drawObjectiveMarker(ctx, site, ship, time) {
  if (!site) return;
  if (ship.surveying === site) return; // the survey ring already says it
  const d = Math.round(Math.hypot(ship.x - site.x, ship.y - site.y));
  const pulse = 1 + 0.12 * Math.sin(time * 3.2);
  const r = (site.radius + 118) * pulse;
  ctx.strokeStyle = 'rgba(242,193,78,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 9]);
  ctx.beginPath(); ctx.arc(site.x, site.y, r, time * 0.5, time * 0.5 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Diamond + distance above the objective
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

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine glow + flame
  if (ship.thrustLevel > 0) {
    const flick = 0.8 + 0.35 * Math.sin(time * 40);
    const len = (ship.thrustLevel > 0.8 ? 52 : 32) * flick;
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
  // Hull: a brass-nosed survey dart with swept wings and panel lines
  ctx.fillStyle = ship.invuln > 0 && Math.floor(time * 14) % 2 === 0 ? '#ffd9d2' : '#dfe7ff';
  ctx.beginPath();
  ctx.moveTo(27, 0); ctx.lineTo(5, -8); ctx.lineTo(-13, -18); ctx.lineTo(-9, -5);
  ctx.lineTo(-17, 0); ctx.lineTo(-9, 5); ctx.lineTo(-13, 18); ctx.lineTo(5, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(39,64,110,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(12, -5); ctx.lineTo(-6, -3); ctx.moveTo(12, 5); ctx.lineTo(-6, 3); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.moveTo(27, 0); ctx.lineTo(11, -4.5); ctx.lineTo(11, 4.5); ctx.closePath(); ctx.fill();
  const canopy = ctx.createLinearGradient(0, -4, 0, 4);
  canopy.addColorStop(0, '#7fd8ff'); canopy.addColorStop(1, '#27406e');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(7, 0, 7, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  // Blinking navigation lights: teal port, brass starboard
  const blink = Math.sin(time * 4) > 0 ? 1 : 0.25;
  ctx.fillStyle = `rgba(79,227,193,${blink})`;
  ctx.beginPath(); ctx.arc(-12, -15, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(242,193,78,${1.25 - blink})`;
  ctx.beginPath(); ctx.arc(-12, 15, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Survey progress ring around the ship
  if (ship.surveying) {
    ctx.strokeStyle = 'rgba(79,227,193,0.3)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#4fe3c1';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 36, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2); ctx.stroke();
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
  // Point toward the three nearest revealed, unsurveyed sites off-screen,
  // each labelled with its distance — guidance without a label pile-up.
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
  const mw = 200, mh = 152, mx = 14, my = viewH - mh - 76;
  ctx.fillStyle = 'rgba(8,13,32,0.88)';
  ctx.strokeStyle = 'rgba(140,170,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('REACH MAP', mx + 10, my + 16);
  const px = (wx) => mx + 8 + (wx / WORLD_W) * (mw - 16);
  const py = (wy) => my + 22 + (wy / WORLD_H) * (mh - 30);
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
  // Danger vignette: fuel or hull in the red breathes at the edges.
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

export function drawScene(ctx, world, ship, cam, viewW, viewH, time, fx, objective) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, viewW, viewH);
  drawStars(ctx, world, cam, viewW, viewH, time);
  ctx.save();
  ctx.translate(viewW / 2 + (fx ? fx.shakeX : 0), viewH / 2 + (fx ? fx.shakeY : 0));
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  for (const neb of world.nebulae) drawNebula(ctx, neb, time);
  for (const shard of world.shards) if (!shard.taken) drawShard(ctx, shard, time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock);
  for (const site of world.sites) {
    if (site.revealed || site.home) {
      drawOrbitRing(ctx, site, ship, time);
      drawPlanetBody(ctx, site, time);
    } else drawUnrevealed(ctx, site, time);
  }
  drawObjectiveMarker(ctx, objective, ship, time);
  drawCourse(ctx, ship, time);
  drawScanPulse(ctx, ship);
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
  ctx.strokeStyle = 'rgba(140,170,255,0.16)';
  for (let i = 1; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(34 + (W - 68) * i / 6, 30); ctx.lineTo(34 + (W - 68) * i / 6, H - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, 30 + (H - 60) * i / 6); ctx.lineTo(W - 34, 30 + (H - 60) * i / 6); ctx.stroke();
  }
  for (const neb of world.nebulae) {
    ctx.fillStyle = hsl(neb.hue, 75, 55, 0.25);
    ctx.beginPath(); ctx.arc(px(neb.x), py(neb.y), (neb.r / WORLD_W) * W, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hsl(neb.hue, 85, 78, 0.7);
    ctx.font = '600 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('nebula', px(neb.x), py(neb.y) + 3);
  }
  // The route flown so far: surveyed sites in the order they were charted.
  const route = world.sites.filter((s) => s.surveyed).sort((a, b) => a.surveyOrder - b.surveyOrder);
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.setLineDash([5, 5]); ctx.lineWidth = 1.8;
  ctx.beginPath();
  route.forEach((site, i) => {
    if (i === 0) ctx.moveTo(px(site.x), py(site.y));
    else ctx.lineTo(px(site.x), py(site.y));
  });
  ctx.stroke(); ctx.setLineDash([]);
  // Compass rose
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
      // Survey-order number inside the gold ring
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
    // Alternate label sides so neighbouring names never collide, then
    // nudge until the label box clears every label already placed.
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
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(site.name, x, nameY);
    ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = site.surveyed && !site.home ? '#f2c14e' : '#9fb0d8';
    ctx.fillText(sub, x, kindY);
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
