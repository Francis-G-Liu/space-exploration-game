// render.js — drawing the Reach: starfield, nebulae, planets, the ship,
// course marker, minimap and the star chart. One job: paint space.

import { WORLD_W, WORLD_H } from './world.js';
import { SCAN_RADIUS } from './ship.js';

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
  const pulse = 1 + 0.03 * Math.sin(time * 0.4 + neb.hue);
  const g = ctx.createRadialGradient(neb.x, neb.y, 10, neb.x, neb.y, neb.r * pulse);
  g.addColorStop(0, hsl(neb.hue, 80, 55, 0.34));
  g.addColorStop(0.55, hsl(neb.hue, 75, 42, 0.18));
  g.addColorStop(1, hsl(neb.hue, 70, 30, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(neb.x, neb.y, neb.r * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hsl(neb.hue, 85, 70, 0.35);
  ctx.setLineDash([6, 10]); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(neb.x, neb.y, neb.r * 0.92, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = hsl(neb.hue, 90, 80, 0.75);
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RADIATION NEBULA', neb.x, neb.y - neb.r * 0.92 - 8);
}

function drawPlanet(ctx, site, time, ship) {
  const { x, y, radius: r, hue } = site;
  // Orbit ring
  ctx.strokeStyle = site.surveyed ? 'rgba(242,193,78,0.55)' : 'rgba(150,180,255,0.4)';
  ctx.lineWidth = site.surveyed ? 2 : 1.4;
  ctx.setLineDash(site.surveyed ? [] : [7, 7]);
  ctx.beginPath(); ctx.arc(x, y, r + 95, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // Glow
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
  glow.addColorStop(0, hsl(hue, 85, 60, 0.28));
  glow.addColorStop(1, hsl(hue, 85, 50, 0));
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();

  // Body with a lit limb
  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r);
  body.addColorStop(0, hsl(hue, 80, 74));
  body.addColorStop(0.55, hsl(hue, 72, 52));
  body.addColorStop(1, hsl(hue, 70, 26));
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  // Surface detail: craters / bands, clipped to the disc
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = hsl(hue, 65, 34, 0.5);
  for (const c of site.craters || []) {
    ctx.beginPath(); ctx.arc(x + c.dx * r, y + c.dy * r, c.r * r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = hsl(hue, 90, 82, 0.28);
  ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.5, r * 0.7, r * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
  if (site.kind === 'Ice Giant' || site.kind === 'Ocean World') {
    ctx.fillStyle = hsl(hue, 80, 40, 0.35);
    ctx.fillRect(x - r, y + r * 0.12, r * 2, r * 0.16);
    ctx.fillRect(x - r, y - r * 0.34, r * 2, r * 0.1);
  }
  ctx.restore();

  // Ring system
  if (site.ringed) {
    ctx.strokeStyle = hsl(hue, 70, 78, 0.65);
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.55, r * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = hsl(hue, 70, 65, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 0.5, -0.25, 0, Math.PI * 2); ctx.stroke();
  }

  // Port Meridian gets a dock ring + beacon
  if (site.home) {
    ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 26, time * 0.3, time * 0.3 + Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x + Math.cos(time * 0.3) * (r + 26), y + Math.sin(time * 0.3) * (r + 26), 5, 0, Math.PI * 2); ctx.fill();
  }

  // Name plate
  const near = ship && Math.hypot(ship.x - x, ship.y - y) < 900;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,6,15,0.62)';
  const label = site.home ? site.name : `${site.name}${site.surveyed ? ' ✓' : ''}`;
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(label).width + 18;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y + r + 14, w, near ? 44 : 24, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x, y + r + 31);
  if (near && !site.home) {
    ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#9fb0d8';
    ctx.fillText(site.surveyed ? site.kind : `${site.kind} · unsurveyed`, x, y + r + 48);
  }
}

function drawUnrevealed(ctx, site, time) {
  const pulse = 0.5 + 0.3 * Math.sin(time * 2 + site.id);
  ctx.fillStyle = `rgba(160, 190, 255, ${pulse})`;
  ctx.beginPath(); ctx.arc(site.x, site.y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(160, 190, 255, ${pulse * 0.7})`;
  ctx.beginPath(); ctx.arc(site.x, site.y, 12 + 4 * Math.sin(time * 2 + site.id), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(200,215,255,0.8)';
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
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(-rock.r * 0.3, -rock.r * 0.3, rock.r * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShard(ctx, shard, time) {
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(shard.spin + time * 0.6);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, shard.r * 2.2);
  g.addColorStop(0, 'rgba(140,230,255,0.5)');
  g.addColorStop(1, 'rgba(140,230,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, shard.r * 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#bfefff';
  ctx.beginPath();
  ctx.moveTo(0, -shard.r); ctx.lineTo(shard.r * 0.6, 0); ctx.lineTo(0, shard.r); ctx.lineTo(-shard.r * 0.6, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine flame
  if (ship.thrustLevel > 0) {
    const flick = 0.8 + 0.35 * Math.sin(time * 40);
    const len = (ship.thrustLevel > 0.8 ? 46 : 28) * flick;
    const flame = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    flame.addColorStop(0, 'rgba(255,240,180,0.95)');
    flame.addColorStop(0.4, 'rgba(255,160,60,0.8)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(-14 - len, 0); ctx.lineTo(-13, 6);
    ctx.closePath(); ctx.fill();
  }
  // Hull: a brass-nosed survey dart with swept wings
  ctx.fillStyle = ship.invuln > 0 && Math.floor(time * 14) % 2 === 0 ? '#ffd9d2' : '#dfe7ff';
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(4, -7); ctx.lineTo(-12, -16); ctx.lineTo(-8, -4);
  ctx.lineTo(-15, 0); ctx.lineTo(-8, 4); ctx.lineTo(-12, 16); ctx.lineTo(4, 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(10, -4); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#27406e';
  ctx.beginPath(); ctx.ellipse(6, 0, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4fe3c1';
  ctx.beginPath(); ctx.arc(-11, -13, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-11, 13, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Survey progress ring
  if (ship.surveying) {
    ctx.strokeStyle = 'rgba(79,227,193,0.35)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#4fe3c1';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 34, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2); ctx.stroke();
  }
}

function drawScanPulse(ctx, ship) {
  if (!ship.scanPulse) return;
  const { x, y, r } = ship.scanPulse;
  const alpha = Math.max(0, 1 - r / SCAN_RADIUS);
  ctx.strokeStyle = `rgba(79,227,193,${0.75 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(79,227,193,${0.3 * alpha})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.stroke();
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
  // Point toward revealed, unsurveyed sites that are off-screen.
  const hw = viewW / cam.zoom / 2, hh = viewH / cam.zoom / 2;
  let arrowIndex = 0;
  for (const site of world.sites) {
    if (site.home || !site.revealed || site.surveyed) continue;
    const dx = site.x - cam.x, dy = site.y - cam.y;
    if (Math.abs(dx) < hw - 40 && Math.abs(dy) < hh - 40) continue;
    const scale = Math.min((hw - 52) / Math.abs(dx || 1), (hh - 78) / Math.abs(dy || 1));
    const ax = cam.x + dx * scale, ay = cam.y + dy * scale;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = hsl(site.hue, 85, 68, 0.92);
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    // Stagger labels perpendicular to the arrow so neighbours don't collide.
    const stagger = ((arrowIndex % 3) - 1) * 17;
    ctx.fillText(site.name, ax - Math.sin(ang) * stagger, ay + 24 + Math.cos(ang) * stagger);
    arrowIndex++;
  }
}

function drawMinimap(ctx, world, ship, viewW, viewH) {
  const mw = 196, mh = 148, mx = 14, my = viewH - mh - 76;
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
  // Ship marker
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y)); ctx.rotate(ship.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -3.4); ctx.lineTo(-4, 3.4); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (ship.course) {
    ctx.strokeStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(px(ship.course.x), py(ship.course.y), 4, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawScene(ctx, world, ship, cam, viewW, viewH, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, viewW, viewH);
  drawStars(ctx, world, cam, viewW, viewH, time);
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  for (const neb of world.nebulae) drawNebula(ctx, neb, time);
  for (const shard of world.shards) if (!shard.taken) drawShard(ctx, shard, time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock);
  for (const site of world.sites) {
    if (site.revealed || site.home) drawPlanet(ctx, site, time, ship);
    else drawUnrevealed(ctx, site, time);
  }
  drawCourse(ctx, ship, time);
  drawScanPulse(ctx, ship);
  drawEdgeArrows(ctx, world, ship, cam, viewW, viewH);
  drawShip(ctx, ship, time);

  ctx.restore();
  drawMinimap(ctx, world, ship, viewW, viewH);
}

export function drawChart(ctx, world, ship) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = '#060a1c';
  ctx.fillRect(0, 0, W, H);
  const px = (wx) => 30 + (wx / WORLD_W) * (W - 60);
  const py = (wy) => 30 + (wy / WORLD_H) * (H - 60);
  ctx.strokeStyle = 'rgba(140,170,255,0.16)';
  for (let i = 1; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(30 + (W - 60) * i / 6, 30); ctx.lineTo(30 + (W - 60) * i / 6, H - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, 30 + (H - 60) * i / 6); ctx.lineTo(W - 30, 30 + (H - 60) * i / 6); ctx.stroke();
  }
  for (const neb of world.nebulae) {
    ctx.fillStyle = hsl(neb.hue, 75, 55, 0.25);
    ctx.beginPath(); ctx.arc(px(neb.x), py(neb.y), (neb.r / WORLD_W) * W, 0, Math.PI * 2); ctx.fill();
  }
  // Route line through surveyed sites in discovery order is drawn by main via site order.
  ctx.strokeStyle = 'rgba(242,193,78,0.5)';
  ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
  ctx.beginPath();
  let started = false;
  for (const site of world.sites) {
    if (!site.surveyed) continue;
    if (!started) { ctx.moveTo(px(site.x), py(site.y)); started = true; }
    else ctx.lineTo(px(site.x), py(site.y));
  }
  ctx.stroke(); ctx.setLineDash([]);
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
    }
    // Alternate label sides so neighbouring names never collide, then
    // nudge down until the label box clears every label already placed.
    const above = site.id % 2 === 0;
    let nameY = above ? y - 16 : y + 26;
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    const labelW = Math.max(ctx.measureText(site.name).width, 70) + 10;
    for (let tries = 0; tries < 6; tries++) {
      const top = (above ? nameY - 14 : nameY) - 12;
      const clash = placedLabels.some((r) => Math.abs(r.x - x) < (r.w + labelW) / 2 && Math.abs(r.top - top) < 32);
      if (!clash) break;
      nameY += above ? -16 : 16;
    }
    const kindY = above ? nameY - 14 : nameY + 14;
    const boxTop = (above ? kindY : nameY) - 12;
    placedLabels.push({ x, w: labelW, top: boxTop });
    ctx.fillStyle = 'rgba(4,6,15,0.72)';
    ctx.beginPath(); ctx.roundRect(x - labelW / 2, boxTop, labelW, 30, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(site.name, x, nameY);
    ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#9fb0d8';
    ctx.fillText(site.home ? 'home dock' : site.surveyed ? 'surveyed ✓' : site.kind, x, kindY);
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
