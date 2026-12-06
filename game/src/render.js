// render.js — painting the Drift: five star layers and a galactic band,
// baked dust and nebulae, wind lanes, planets with atmosphere rims and
// terminators, the ship with banking and engine glow, forecast lines,
// the minimap and the full star chart. Drawing only — no game rules.
import { MAP_W, MAP_H, SECTORS, sectorById, sectorTally } from './world.js';
import { scanReachOf, speedOf, SURVEY_SPEED_CAP } from './ship.js';
import { tankReach } from './routes.js';
import { drawFx } from './fx.js';

export function makeCamera() { return { x: 0, y: 0, zoom: 1 }; }

export function followCamera(cam, ship, viewW, viewH, dt) {
  const lookX = ship.x + ship.vx * 0.35;
  const lookY = ship.y + ship.vy * 0.35;
  const k = Math.min(1, dt * 4);
  cam.x += (lookX - cam.x) * k;
  cam.y += (lookY - cam.y) * k;
  cam.x = Math.max(viewW / cam.zoom / 2 - 220, Math.min(MAP_W - viewW / cam.zoom / 2 + 220, cam.x));
  cam.y = Math.max(viewH / cam.zoom / 2 - 220, Math.min(MAP_H - viewH / cam.zoom / 2 + 220, cam.y));
}

function hsl(h, s, l, a = 1) { return `hsla(${h}, ${s}%, ${l}%, ${a})`; }

// ---- Baked background: dust washes, sector rings, lane corridors,
// nebula wisps. Painted once per world at quarter scale, then blitted.
const BG_SCALE = 0.25;
function bakeBackground(world) {
  const c = document.createElement('canvas');
  c.width = Math.round(MAP_W * BG_SCALE);
  c.height = Math.round(MAP_H * BG_SCALE);
  const g = c.getContext('2d');
  g.scale(BG_SCALE, BG_SCALE);
  for (const d of world.dust || []) {
    const grad = g.createRadialGradient(d.x, d.y, 10, d.x, d.y, d.r);
    grad.addColorStop(0, hsl(d.hue, 70, 45, d.alpha));
    grad.addColorStop(1, hsl(d.hue, 70, 40, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    g.fill();
  }
  const home = world.sites[0];
  for (const sector of SECTORS) {
    g.strokeStyle = hsl(sector.hue, 70, 60, 0.13);
    g.lineWidth = 2;
    g.setLineDash([4, 14]);
    g.beginPath();
    g.ellipse(home.x, home.y, sector.outerR * 1.18, sector.outerR * 0.92, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }
  for (const lane of world.lanes) {
    const dx = lane.x2 - lane.x1;
    const dy = lane.y2 - lane.y1;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    const corridor = g.createLinearGradient(
      lane.x1 + nx * lane.width, lane.y1 + ny * lane.width,
      lane.x1 - nx * lane.width, lane.y1 - ny * lane.width);
    corridor.addColorStop(0, 'rgba(70,224,189,0)');
    corridor.addColorStop(0.5, 'rgba(70,224,189,0.09)');
    corridor.addColorStop(1, 'rgba(70,224,189,0)');
    g.fillStyle = corridor;
    g.beginPath();
    g.moveTo(lane.x1 + nx * lane.width, lane.y1 + ny * lane.width);
    g.lineTo(lane.x2 + nx * lane.width, lane.y2 + ny * lane.width);
    g.lineTo(lane.x2 - nx * lane.width, lane.y2 - ny * lane.width);
    g.lineTo(lane.x1 - nx * lane.width, lane.y1 - ny * lane.width);
    g.closePath();
    g.fill();
  }
  for (const neb of world.nebulae) {
    for (const wisp of neb.wisps) {
      const wx = neb.x + wisp.dx;
      const wy = neb.y + wisp.dy;
      const grad = g.createRadialGradient(wx, wy, 8, wx, wy, wisp.r);
      grad.addColorStop(0, hsl(neb.hue, 82, 56, 0.3));
      grad.addColorStop(0.6, hsl(neb.hue, 76, 48, 0.16));
      grad.addColorStop(1, hsl(neb.hue, 70, 40, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(wx, wy, wisp.r, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

function drawBackground(ctx, world, cam, viewW, viewH) {
  if (!world._bg) world._bg = bakeBackground(world);
  const halfW = viewW / cam.zoom / 2;
  const halfH = viewH / cam.zoom / 2;
  const x0 = Math.max(0, cam.x - halfW);
  const y0 = Math.max(0, cam.y - halfH);
  const x1 = Math.min(MAP_W, cam.x + halfW);
  const y1 = Math.min(MAP_H, cam.y + halfH);
  if (x1 <= x0 || y1 <= y0) return;
  ctx.drawImage(world._bg,
    x0 * BG_SCALE, y0 * BG_SCALE, (x1 - x0) * BG_SCALE, (y1 - y0) * BG_SCALE,
    x0, y0, x1 - x0, y1 - y0);
}

// Star layers baked to wrap tiles, blitted with parallax; a slow pulse
// keeps the twinkle alive without re-rasterizing every frame.
function starTile(layer, viewW, viewH) {
  const key = `${viewW}x${viewH}`;
  if (layer._tile && layer._tileKey === key) return layer._tile;
  const tw = viewW + 60;
  const th = viewH + 60;
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const g = c.getContext('2d');
  for (const star of layer.points) {
    const sx = star.x % tw;
    const sy = star.y % th;
    g.fillStyle = star.warm
      ? `rgba(255, 226, 170, ${0.5 + 0.5 * layer.depth})`
      : `rgba(205, 225, 255, ${0.45 + 0.55 * layer.depth})`;
    g.beginPath();
    g.arc(sx, sy, star.r * (0.8 + layer.depth * 0.7), 0, Math.PI * 2);
    g.fill();
    if (star.r > 2.0) {
      g.strokeStyle = 'rgba(220,235,255,0.3)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(sx - 6, sy);
      g.lineTo(sx + 6, sy);
      g.moveTo(sx, sy - 6);
      g.lineTo(sx, sy + 6);
      g.stroke();
    }
  }
  layer._tile = c;
  layer._tileKey = key;
  return c;
}

// The galactic band: a diagonal river of faint stars drifting slowest
// of all, so the sky has a horizon even in deep space.
function drawBand(ctx, world, cam, viewW, viewH, time) {
  if (!world.band) return;
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.rotate(-0.42);
  const span = Math.hypot(viewW, viewH);
  const drift = -(cam.x * 0.06 + cam.y * 0.03) % span;
  const wash = ctx.createLinearGradient(0, -190, 0, 190);
  wash.addColorStop(0, 'rgba(140,170,255,0)');
  wash.addColorStop(0.5, 'rgba(140,170,255,0.055)');
  wash.addColorStop(1, 'rgba(140,170,255,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(-span / 2, -190, span, 380);
  for (const s of world.band) {
    const x = ((s.t * span + drift) % span + span) % span - span / 2;
    const tw = 0.5 + 0.5 * Math.sin(time * 1.3 + s.tw);
    ctx.fillStyle = `rgba(215,230,255,${0.25 + 0.45 * tw})`;
    ctx.beginPath();
    ctx.arc(x, s.off, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Shooting stars: a brief streak every few seconds, purely for wonder.
let meteor = null;
let meteorAt = 4;
function drawMeteor(ctx, viewW, viewH, time) {
  if (!meteor && time > meteorAt) {
    meteor = {
      x: Math.random() * viewW * 0.7 + viewW * 0.15,
      y: Math.random() * viewH * 0.3,
      vx: 420 + Math.random() * 200,
      vy: 180 + Math.random() * 90,
      life: 0.9,
    };
    meteorAt = time + 5 + Math.random() * 7;
  }
  if (!meteor) return;
  meteor.x += meteor.vx * 0.016;
  meteor.y += meteor.vy * 0.016;
  meteor.life -= 0.016;
  if (meteor.life <= 0) { meteor = null; return; }
  const a = Math.max(0, meteor.life / 0.9);
  const tail = Math.atan2(-meteor.vy, -meteor.vx);
  ctx.strokeStyle = `rgba(220,238,255,${a * 0.85})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(meteor.x, meteor.y);
  ctx.lineTo(meteor.x + Math.cos(tail) * 90, meteor.y + Math.sin(tail) * 90);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.arc(meteor.x, meteor.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawStars(ctx, world, cam, viewW, viewH, time) {
  drawBand(ctx, world, cam, viewW, viewH, time);
  const tw = viewW + 60;
  const th = viewH + 60;
  for (const layer of world.starLayers) {
    const tile = starTile(layer, viewW, viewH);
    let ox = -(cam.x * layer.depth) % tw;
    if (ox > 0) ox -= tw;
    let oy = -(cam.y * layer.depth) % th;
    if (oy > 0) oy -= th;
    ctx.globalAlpha = 0.86 + 0.14 * Math.sin(time * 1.7 + layer.depth * 9);
    for (const dx of [ox - 30, ox - 30 + tw]) {
      for (const dy of [oy - 30, oy - 30 + th]) ctx.drawImage(tile, dx, dy);
    }
    ctx.globalAlpha = 1;
  }
  drawMeteor(ctx, viewW, viewH, time);
}

// Live lane layer: flowing chevrons and drifting motes over the baked
// corridor, so the push direction is unmistakable at a glance.
function drawLanes(ctx, world, time) {
  const flare = world.flare > 0;
  for (const lane of world.lanes) {
    const dx = lane.x2 - lane.x1;
    const dy = lane.y2 - lane.y1;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    ctx.lineWidth = flare ? 3.4 : 2.4;
    for (let i = 0; i < 30; i++) {
      const t = ((i / 30) + (time * (flare ? 0.09 : 0.05) + lane.phase) % 1) % 1;
      const px = lane.x1 + dx * t;
      const py = lane.y1 + dy * t;
      const fade = Math.sin(t * Math.PI);
      ctx.strokeStyle = flare ? `rgba(255,214,120,${0.3 + 0.65 * fade})` : `rgba(70,224,189,${0.15 + 0.55 * fade})`;
      ctx.beginPath();
      ctx.moveTo(px - ux * 17 + nx * 10, py - uy * 17 + ny * 10);
      ctx.lineTo(px + ux * 11, py + uy * 11);
      ctx.lineTo(px - ux * 17 - nx * 10, py - uy * 17 - ny * 10);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const t = ((i / 14) + (time * 0.09 + lane.phase * 1.7) % 1) % 1;
      const off = Math.sin(i * 2.7 + lane.phase) * lane.width * 0.55;
      const px = lane.x1 + dx * t + nx * off;
      const py = lane.y1 + dy * t + ny * off;
      ctx.fillStyle = `rgba(160,255,230,${0.35 + 0.4 * Math.sin(t * Math.PI)})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = flare ? 'rgba(255,214,120,0.95)' : 'rgba(70,224,189,0.8)';
    ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(flare ? 'SOLAR FLARE — LANES ×1.6 →' : 'SOLAR WIND — FREE PUSH →', lane.x1 + dx * 0.5, lane.y1 + dy * 0.5 - lane.width - 8);
  }
}

function drawNebulaLabel(ctx, neb) {
  ctx.fillStyle = 'rgba(255,180,170,0.85)';
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ RADIATION NEBULA — HULL DRAIN', neb.x, neb.y - neb.r * 0.55);
}

function drawGravityWell(ctx, site, time) {
  const well = site.radius + 240;
  for (let i = 0; i < 3; i++) {
    const rr = site.radius + 70 + i * 70 + Math.sin(time * 1.6 + i) * 5;
    ctx.strokeStyle = `rgba(196,162,255,${0.22 - i * 0.05})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 10]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, rr, time * (0.25 + i * 0.1), time * (0.25 + i * 0.1) + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = 'rgba(220,200,255,0.75)';
  ctx.font = '700 10.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAVITY WELL — SKIM FOR A SLINGSHOT', site.x, site.y - well - 8);
}

// Planet sprite baked once per site: sector halo, atmosphere glow, lit
// body with terminator shading, surface traits and a bright limb rim.
// Moons, aurora curtains and the lantern flicker stay live.
function planetSprite(site) {
  if (site._sprite) return site._sprite;
  const r = site.radius;
  const hue = site.hue;
  const sector = sectorById(site.sector);
  const size = Math.ceil(r * 5.6);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const x = size / 2;
  const y = size / 2;
  if (!site.home) {
    const halo = g.createRadialGradient(x, y, r * 0.9, x, y, r * 2.6);
    halo.addColorStop(0, hsl(sector.hue, 80, 60, 0.16));
    halo.addColorStop(1, hsl(sector.hue, 80, 55, 0));
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y, r * 2.6, 0, Math.PI * 2);
    g.fill();
  }
  const glow = g.createRadialGradient(x, y, r * 0.4, x, y, r * 2.2);
  glow.addColorStop(0, hsl(hue, 85, 60, 0.3));
  glow.addColorStop(1, hsl(hue, 85, 50, 0));
  g.fillStyle = glow;
  g.beginPath();
  g.arc(x, y, r * 2.2, 0, Math.PI * 2);
  g.fill();
  // Atmosphere shell: a soft bright rim just outside the body.
  const atmo = g.createRadialGradient(x, y, r * 0.92, x, y, r * 1.18);
  atmo.addColorStop(0, hsl(hue, 90, 75, 0));
  atmo.addColorStop(0.75, hsl(hue, 90, 78, 0.28));
  atmo.addColorStop(1, hsl(hue, 90, 75, 0));
  g.fillStyle = atmo;
  g.beginPath();
  g.arc(x, y, r * 1.18, 0, Math.PI * 2);
  g.fill();

  const body = g.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r);
  body.addColorStop(0, hsl(hue, 82, 78));
  body.addColorStop(0.55, hsl(hue, 72, 52));
  body.addColorStop(1, hsl(hue, 70, 24));
  g.fillStyle = body;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = hsl(hue, 65, 34, 0.5);
  for (const cr of site.craters || []) {
    g.beginPath();
    g.arc(x + cr.dx * r, y + cr.dy * r, cr.r * r, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = hsl(hue, 60, 30, 0.35);
  for (const s of site.speckle || []) {
    g.beginPath();
    g.arc(x + s.dx * r, y + s.dy * r, s.r * r, 0, Math.PI * 2);
    g.fill();
  }
  if (site.look === 'bands') {
    g.fillStyle = hsl(hue, 80, 40, 0.3);
    g.fillRect(x - r, y + r * 0.12, r * 2, r * 0.16);
    g.fillRect(x - r, y - r * 0.34, r * 2, r * 0.1);
    g.fillStyle = hsl(hue, 90, 84, 0.22);
    g.fillRect(x - r, y - r * 0.05, r * 2, r * 0.07);
  }
  if (site.look === 'lava') {
    g.strokeStyle = 'rgba(255,120,40,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(x - r * 0.7, y + (i - 1) * r * 0.35);
      g.bezierCurveTo(x - r * 0.2, y + (i - 1) * r * 0.35 - 12, x + r * 0.25, y + (i - 1) * r * 0.35 + 12, x + r * 0.7, y + (i - 1) * r * 0.3);
      g.stroke();
    }
  }
  if (site.look === 'crystal') {
    g.fillStyle = hsl(hue, 90, 85, 0.5);
    for (let i = 0; i < 5; i++) {
      const cx = x + Math.cos(i * 1.7 + site.spin) * r * 0.45;
      const cy = y + Math.sin(i * 2.3 + site.spin) * r * 0.4;
      g.beginPath();
      g.moveTo(cx, cy - 9);
      g.lineTo(cx + 5, cy);
      g.lineTo(cx, cy + 9);
      g.lineTo(cx - 5, cy);
      g.closePath();
      g.fill();
    }
  }
  if (site.look === 'ruins') {
    g.strokeStyle = 'rgba(255,226,170,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + site.spin;
      const rx = x + Math.cos(a) * r * 0.5;
      const ry = y + Math.sin(a) * r * 0.42;
      g.strokeRect(rx - 4, ry - 7, 8, 14);
    }
  }
  if (site.look === 'hollow') {
    g.strokeStyle = 'rgba(230,220,255,0.6)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x, y, r * 0.55, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(10,6,20,0.85)';
    g.beginPath();
    g.arc(x, y, r * 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.arc(x, y, 3.5, 0, Math.PI * 2);
    g.fill();
  }
  if (site.look === 'shard') {
    g.strokeStyle = 'rgba(150,210,255,0.5)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(x - r * 0.6, y + (i - 1.5) * r * 0.3);
      g.lineTo(x + r * 0.1, y + (i - 1.2) * r * 0.3);
      g.lineTo(x + r * 0.62, y + (i - 1.6) * r * 0.3);
      g.stroke();
    }
  }
  // Terminator: night falls on the lower-right limb.
  const shade = g.createLinearGradient(x - r, y - r, x + r * 0.9, y + r * 0.9);
  shade.addColorStop(0.55, 'rgba(2,4,12,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.55)');
  g.fillStyle = shade;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
  // Sunlit limb arc.
  g.strokeStyle = hsl(hue, 90, 82, 0.55);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, r + 1.5, Math.PI * 0.7, Math.PI * 1.65);
  g.stroke();
  if (site.ringed) {
    g.strokeStyle = hsl(hue, 70, 78, 0.65);
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x, y, r * 1.55, r * 0.42, -0.25, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = hsl(hue, 70, 65, 0.35);
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y, r * 1.75, r * 0.5, -0.25, 0, Math.PI * 2);
    g.stroke();
  }
  site._sprite = c;
  return c;
}

function drawPlanetBody(ctx, site, time) {
  const { x, y, radius: r } = site;
  const sector = sectorById(site.sector);
  const sprite = planetSprite(site);
  ctx.drawImage(sprite, x - sprite.width / 2, y - sprite.height / 2);
  if (!site.home) {
    ctx.strokeStyle = hsl(sector.hue, 80, 68, site.surveyed ? 0.75 : 0.4);
    ctx.lineWidth = site.surveyed ? 3 : 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (site.look === 'aurora') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(120,255,200,${0.35 - i * 0.08})`;
      ctx.lineWidth = 3 - i * 0.6;
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        const ax = x - r * 0.85 + t * r * 1.7;
        const ay = y - r * 0.45 + i * 9 + Math.sin(t * 9 + time * 1.4 + i) * 7;
        if (k === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
    }
  }
  if (site.look === 'lantern') {
    const flick = 0.7 + 0.3 * Math.sin(time * 2.6);
    ctx.fillStyle = `rgba(255,220,140,${0.28 * flick})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,240,200,${0.5 * flick})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.moon) {
    const ma = site.moon.phase + time * site.moon.speed;
    const mx = x + Math.cos(ma) * site.moon.dist;
    const my = y + Math.sin(ma) * site.moon.dist * 0.62;
    ctx.strokeStyle = 'rgba(180,200,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, site.moon.dist, site.moon.dist * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#aebedd';
    ctx.beginPath();
    ctx.arc(mx, my, site.moon.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(mx - 3, my - 3, site.moon.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.home) {
    ctx.strokeStyle = 'rgba(240,189,74,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 26, time * 0.3, time * 0.3 + Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#f0bd4a';
    ctx.beginPath();
    ctx.arc(x + Math.cos(time * 0.3) * (r + 26), y + Math.sin(time * 0.3) * (r + 26), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOME DOCK — E TO REFUEL', x, y - r - 34);
  }
  // Surveyed sites wear their chart order: the route, written on the map.
  if (site.surveyed && !site.home) {
    const bx = x + r * 0.78;
    const by = y - r * 0.78;
    ctx.fillStyle = '#0c1428';
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0bd4a';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#f0bd4a';
    ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(site.order), bx, by + 4.5);
  }
  if (site.boon && !site.surveyed) {
    ctx.fillStyle = '#8ff5d8';
    ctx.font = '900 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ BOON SITE', x, y - r - 16);
  }
}

function drawOrbitRing(ctx, site, ship, time) {
  const r = site.radius + 95;
  const surveyingHere = ship && ship.surveying === site;
  ctx.strokeStyle = site.surveyed ? 'rgba(240,189,74,0.55)' : 'rgba(150,180,255,0.4)';
  ctx.lineWidth = site.surveyed ? 2 : 1.4;
  ctx.setLineDash(site.surveyed ? [] : [7, 7]);
  ctx.beginPath();
  ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrival pulse: when the ship crosses into the ring the boundary
  // lights up — "you are here, survey is live".
  if (ship && !site.home && !site.surveyed && !surveyingHere) {
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d < r + 220) {
      const fast = speedOf(ship) > SURVEY_SPEED_CAP;
      const inside = d < r;
      if (inside) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.strokeStyle = `rgba(70,224,189,${0.35 + 0.4 * pulse})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = '800 12.5px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      const label = fast ? `BRAKE ZONE — SLOW TO ${Math.round(speedOf(ship))}/${SURVEY_SPEED_CAP}` : inside ? 'SURVEY READY — PRESS E' : `ORBIT RING · ${Math.round(d - r)} TO ENTER`;
      const w = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(4,6,15,0.72)';
      ctx.beginPath();
      ctx.roundRect(site.x - w / 2, site.y + r + 8, w, 21, 6);
      ctx.fill();
      ctx.fillStyle = fast ? '#ff7a6b' : inside ? '#46e0bd' : 'rgba(200,215,255,0.95)';
      ctx.fillText(label, site.x, site.y + r + 23);
    }
  }
  if (surveyingHere) {
    ctx.strokeStyle = '#46e0bd';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(site.x, site.y, r, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#46e0bd';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SURVEYING ${Math.floor(ship.surveyProgress * 100)}%`, site.x, site.y - r - 14);
  }
}

// The survey beam: a sweeping cone from ship to planet while a hold runs.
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
  grad.addColorStop(0, 'rgba(70,224,189,0.4)');
  grad.addColorStop(1, 'rgba(70,224,189,0.05)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(dist, -site.radius * 0.75);
  ctx.lineTo(dist, site.radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,224,189,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.x + Math.cos(base + sweep) * dist, ship.y + Math.sin(base + sweep) * dist);
  ctx.stroke();
}

function yieldText(site) {
  const parts = [`${site.data} DATA`];
  if (site.alloys) parts.push(`${site.alloys} ALLOYS`);
  if (site.fuel) parts.push(`+${site.fuel} FUEL`);
  return parts.join(' · ');
}

function drawPlanetLabels(ctx, world, ship) {
  const plates = [];
  for (const site of world.sites) {
    if (!site.revealed && !site.home) continue;
    const near = ship && Math.hypot(ship.x - site.x, ship.y - site.y) < 1100;
    const label = site.home ? site.name : `${site.name}${site.surveyed ? ' ✓' : ''}`;
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    const w = Math.max(ctx.measureText(label).width, near && !site.home ? 238 : 0) + 18;
    plates.push({ site, label, near, w, x: site.x, y: site.y + site.radius + 16, h: near && !site.home ? 58 : 24 });
  }
  plates.sort((a, b) => a.y - b.y);
  for (let i = 1; i < plates.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = plates[j];
      const b = plates[i];
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && b.y < a.y + a.h + 4) b.y = a.y + a.h + 4;
    }
  }
  for (const p of plates) {
    const sector = sectorById(p.site.sector);
    ctx.fillStyle = 'rgba(4,6,15,0.7)';
    ctx.beginPath();
    ctx.roundRect(p.x - p.w / 2, p.y, p.w, p.h, 7);
    ctx.fill();
    ctx.strokeStyle = p.site.surveyed && !p.site.home ? 'rgba(240,189,74,0.55)' : hsl(sector.hue, 70, 62, 0.4);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(p.x - p.w / 2, p.y, p.w, p.h, 7);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(p.label, p.x, p.y + 17);
    if (p.near && !p.site.home) {
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = p.site.surveyed ? '#f0bd4a' : sector.css;
      const distBit = ship ? ` · ${Math.round(Math.hypot(ship.x - p.site.x, ship.y - p.site.y))} away` : '';
      ctx.fillText(p.site.surveyed ? `${p.site.kind} · charted` : `${p.site.kind} · ${sector.name}${distBit}`, p.x, p.y + 35);
      ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#8ff5d8';
      ctx.fillText(p.site.surveyed ? 'yields banked' : yieldText(p.site), p.x, p.y + 51);
    }
  }
}

function drawObjectiveMarker(ctx, site, ship, time) {
  if (!site || ship.surveying === site) return;
  const d = Math.round(Math.hypot(ship.x - site.x, ship.y - site.y));
  const pulse = 1 + 0.12 * Math.sin(time * 3.2);
  const r = (site.radius + 118) * pulse;
  ctx.strokeStyle = 'rgba(240,189,74,0.8)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.arc(site.x, site.y, r, time * 0.5, time * 0.5 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const dy = site.y - r - 26;
  ctx.fillStyle = '#f0bd4a';
  ctx.beginPath();
  ctx.moveTo(site.x, dy - 10);
  ctx.lineTo(site.x + 8, dy);
  ctx.lineTo(site.x, dy + 10);
  ctx.lineTo(site.x - 8, dy);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(`OBJECTIVE · ${d}`, site.x, dy - 18);
}

// A compass arrow riding beside the ship: the next site is never a
// guessing game, even with the objective off-screen.
function drawCompass(ctx, ship, objective, time) {
  if (!objective || ship.surveying) return;
  const ang = Math.atan2(objective.y - ship.y, objective.x - ship.x);
  const d = Math.round(Math.hypot(objective.x - ship.x, objective.y - ship.y));
  const cx = ship.x + Math.cos(ang) * 64;
  const cy = ship.y + Math.sin(ang) * 64;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
  ctx.save();
  ctx.strokeStyle = `rgba(240,189,74,${0.25 + 0.45 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 20 + 5 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(240,189,74,0.95)';
  ctx.shadowColor = 'rgba(240,189,74,0.8)';
  ctx.shadowBlur = 6 + 8 * pulse;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '800 11.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  const label = `${objective.name} · ${d}`;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(4,6,15,0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy + 14, w, 19, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(label, cx, cy + 28);
}

function drawUnrevealed(ctx, site, time) {
  const pulse = 0.5 + 0.3 * Math.sin(time * 2 + site.id);
  ctx.fillStyle = `rgba(160, 190, 255, ${pulse})`;
  ctx.beginPath();
  ctx.arc(site.x, site.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(160, 190, 255, ${pulse * 0.7})`;
  ctx.beginPath();
  ctx.arc(site.x, site.y, 12 + 4 * Math.sin(time * 2 + site.id), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,215,255,0.85)';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('?', site.x, site.y - 16);
}

function drawComet(ctx, comet) {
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
  ctx.moveTo(0, -7);
  ctx.lineTo(150, -2);
  ctx.lineTo(150, 2);
  ctx.lineTo(0, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(comet.x - 4, comet.y - 4, 1, comet.x, comet.y, comet.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#7fb6d9');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, comet.r, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,22,34,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(-rock.r * 0.3, -rock.r * 0.3, rock.r * 0.28, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.beginPath();
  ctx.arc(0, 0, shard.r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bfefff';
  ctx.beginPath();
  ctx.moveTo(0, -shard.r);
  ctx.lineTo(shard.r * 0.6, 0);
  ctx.lineTo(0, shard.r);
  ctx.lineTo(-shard.r * 0.6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, -shard.r * 0.3, shard.r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, beacon, time) {
  if (beacon.taken) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + beacon.id);
  ctx.save();
  ctx.translate(beacon.x, beacon.y);
  ctx.strokeStyle = `rgba(240,189,74,${0.5 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 22 + 5 * Math.sin(time * 2.4 + beacon.id), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f0bd4a';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 7);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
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
    const a = ship.trail[i - 1];
    const b = ship.trail[i];
    const alpha = Math.max(0, b.life) * 0.38;
    ctx.strokeStyle = `rgba(140,200,255,${alpha})`;
    ctx.lineWidth = 1 + (i / ship.trail.length) * 3.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

// Boost speed lines streaming past the hull, so full thrust reads even
// in a still frame.
function drawBoostLines(ctx, ship, time) {
  if (!ship || ship.thrustLevel < 0.8) return;
  if (speedOf(ship) < 60) return;
  const back = Math.atan2(-ship.vy, -ship.vx);
  ctx.strokeStyle = 'rgba(190,220,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const side = (i - 3) * 13;
    const wob = Math.sin(time * 22 + i * 1.7) * 5;
    const sx = ship.x + Math.cos(back + Math.PI / 2) * side + Math.cos(back) * (26 + (i % 3) * 10);
    const sy = ship.y + Math.sin(back + Math.PI / 2) * side + Math.sin(back) * (26 + (i % 3) * 10);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(back) * (44 + wob), sy + Math.sin(back) * (44 + wob));
    ctx.stroke();
  }
}

// When fuel no longer comfortably covers the trip home, a dashed line
// to Port Meridian appears — the way back, always drawn.
function drawHomeBeam(ctx, world, ship, time) {
  if (!ship) return;
  const home = world.sites[0];
  const dist = Math.hypot(home.x - ship.x, home.y - ship.y);
  const need = dist * 0.011;
  if (ship.fuel >= need + 14 || dist < 240) return;
  const urgent = ship.fuel < need;
  ctx.strokeStyle = urgent ? 'rgba(255,122,107,0.8)' : 'rgba(240,189,74,0.65)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(home.x, home.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = ship.x + (home.x - ship.x) * 0.24;
  const my = ship.y + (home.y - ship.y) * 0.24;
  const label = urgent ? `HOME ${Math.round(dist)} — FUEL SHORT · FIND ICE` : `HOME ${Math.round(dist)} · ≈${Math.ceil(need)} FUEL`;
  ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(4,6,15,0.8)';
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my - 26, w, 22, 7);
  ctx.fill();
  ctx.fillStyle = urgent ? '#ff7a6b' : '#ffe9b0';
  ctx.textAlign = 'center';
  ctx.fillText(label, mx, my - 11);
}

function drawShip(ctx, ship, time) {
  drawTrail(ctx, ship);
  drawBoostLines(ctx, ship, time);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + (ship.bank || 0) * 0.35);
  ctx.scale(1, 1 - Math.abs(ship.bank || 0) * 0.18);
  if (ship.thrustLevel > 0) {
    const flick = 0.8 + 0.35 * Math.sin(time * 40);
    const len = (ship.thrustLevel > 0.8 ? 58 : 35) * flick;
    const glow = ctx.createRadialGradient(-16, 0, 2, -16, 0, 32);
    glow.addColorStop(0, 'rgba(255,200,110,0.55)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-16, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    const flame = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    flame.addColorStop(0, 'rgba(255,244,190,0.98)');
    flame.addColorStop(0.4, 'rgba(255,160,60,0.85)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-13, 7);
    ctx.closePath();
    ctx.fill();
    // Inner core flame for a hotter read at boost.
    if (ship.thrustLevel > 0.8) {
      ctx.fillStyle = 'rgba(190,230,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(-13, -3.5);
      ctx.lineTo(-14 - len * 0.55, 0);
      ctx.lineTo(-13, 3.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = ship.invuln > 0 && Math.floor(time * 14) % 2 === 0 ? '#ffd9d2' : '#dfe7ff';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(5, -8.5);
  ctx.lineTo(-14, -20);
  ctx.lineTo(-9, -5);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-9, 5);
  ctx.lineTo(-14, 20);
  ctx.lineTo(5, 8.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(39,64,110,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(13, -5);
  ctx.lineTo(-6, -3);
  ctx.moveTo(13, 5);
  ctx.lineTo(-6, 3);
  ctx.stroke();
  ctx.fillStyle = '#f0bd4a';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(11, -4.5);
  ctx.lineTo(11, 4.5);
  ctx.closePath();
  ctx.fill();
  const canopy = ctx.createLinearGradient(0, -4, 0, 4);
  canopy.addColorStop(0, '#7fd8ff');
  canopy.addColorStop(1, '#27406e');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(7, 0, 7, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(time * 4) > 0 ? 1 : 0.25;
  ctx.fillStyle = `rgba(70,224,189,${blink})`;
  ctx.beginPath();
  ctx.arc(-12, -17, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(240,189,74,${1.25 - blink})`;
  ctx.beginPath();
  ctx.arc(-12, 17, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (ship.surveying) {
    ctx.strokeStyle = 'rgba(70,224,189,0.3)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#46e0bd';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 38, -Math.PI / 2, -Math.PI / 2 + ship.surveyProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#46e0bd';
    ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.floor(ship.surveyProgress * 100)}%`, ship.x, ship.y - 46);
  }
}

function drawScanPulse(ctx, ship) {
  if (!ship.scanPulse) return;
  const { x, y, r } = ship.scanPulse;
  const alpha = Math.max(0, 1 - r / scanReachOf(ship));
  ctx.strokeStyle = `rgba(70,224,189,${0.8 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(70,224,189,${0.35 * alpha})`;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(70,224,189,${0.18 * alpha})`;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
}

// The forecast line: ship → objective priced in fuel and seconds,
// turning red when the reserve home is gone; objective → home faint.
function drawForecastLine(ctx, world, ship, objective, verdict, time) {
  if (ship.surveying && ship.course) {
    const from = ship.surveying;
    ctx.strokeStyle = 'rgba(240,189,74,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 22;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(ship.course.x, ship.course.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const mx = from.x + (ship.course.x - from.x) * 0.3;
    const my = from.y + (ship.course.y - from.y) * 0.3;
    const label = 'NEXT LEG AFTER THIS SURVEY';
    ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(4,6,15,0.78)';
    ctx.beginPath();
    ctx.roundRect(mx - w / 2, my - 26, w, 22, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,189,74,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx - w / 2, my - 26, w, 22, 7);
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(label, mx, my - 11);
    return;
  }
  if (!objective || !verdict || ship.surveying) return;
  const color = verdict.level === 'safe' ? '70,224,189'
    : verdict.level === 'tight' ? '240,189,74' : '255,122,107';
  const home = world.sites[0];
  ctx.strokeStyle = 'rgba(240,189,74,0.22)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 9]);
  ctx.beginPath();
  ctx.moveTo(objective.x, objective.y);
  ctx.lineTo(home.x, home.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(${color},0.7)`;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(objective.x, objective.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (ship.x + objective.x) / 2;
  const my = (ship.y + objective.y) / 2;
  const label = `≈${verdict.out.fuel} FUEL · ~${verdict.out.eta}s · ${verdict.label}`;
  ctx.font = '800 12.5px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(4,6,15,0.8)';
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my - 26, w, 22, 7);
  ctx.fill();
  ctx.strokeStyle = `rgba(${color},0.75)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my - 26, w, 22, 7);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(label, mx, my - 11);
}

function drawCourse(ctx, ship, time) {
  if (!ship.course) return;
  ctx.strokeStyle = 'rgba(240,189,74,0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.course.x, ship.course.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f0bd4a';
  ctx.lineWidth = 2.5;
  const r = 14 + 3 * Math.sin(time * 4);
  ctx.beginPath();
  ctx.arc(ship.course.x, ship.course.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f0bd4a';
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COURSE', ship.course.x, ship.course.y - r - 6);
}

function drawEdgeArrows(ctx, world, ship, cam, viewW, viewH) {
  const hw = viewW / cam.zoom / 2;
  const hh = viewH / cam.zoom / 2;
  const targets = world.sites
    .filter((s) => !s.home && s.revealed && !s.surveyed)
    .map((s) => ({ s, d: Math.hypot(s.x - ship.x, s.y - ship.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  for (const { s: site, d } of targets) {
    const dx = site.x - cam.x;
    const dy = site.y - cam.y;
    if (Math.abs(dx) < hw - 40 && Math.abs(dy) < hh - 40) continue;
    const scale = Math.min((hw - 56) / Math.abs(dx || 1), (hh - 84) / Math.abs(dy || 1));
    const ax = cam.x + dx * scale;
    const ay = cam.y + dy * scale;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = hsl(site.hue, 85, 68, 0.95);
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -8.5);
    ctx.lineTo(-10, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    const text = `${site.name} · ${Math.round(d)}`;
    const w = ctx.measureText(text).width + 14;
    const lx = Math.max(cam.x - hw + w / 2 + 6, Math.min(cam.x + hw - w / 2 - 6, ax));
    ctx.fillStyle = 'rgba(4,6,15,0.66)';
    ctx.beginPath();
    ctx.roundRect(lx - w / 2, ay + 12, w, 20, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(text, lx, ay + 26);
  }
}

function drawMinimap(ctx, world, ship, viewW, viewH, objective, time) {
  const mw = 218;
  const mh = 166;
  const mx = 14;
  const my = viewH - mh - 76;
  ctx.fillStyle = 'rgba(8,13,32,0.9)';
  ctx.strokeStyle = 'rgba(140,170,255,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f0bd4a';
  ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  const marks = SECTORS.map((s) => {
    const p = sectorTally(world, s.id);
    return `${s.short}${p.done >= p.total ? ' ✓' : ` ${p.done}/${p.total}`}`;
  }).join(' · ');
  ctx.fillText(`DRIFT MAP · ${marks}`, mx + 10, my + 16);
  const px = (wx) => mx + 8 + (wx / MAP_W) * (mw - 16);
  const py = (wy) => my + 22 + (wy / MAP_H) * (mh - 30);
  const home = world.sites[0];
  for (const sector of SECTORS) {
    ctx.strokeStyle = hsl(sector.hue, 70, 62, 0.35);
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.ellipse(px(home.x), py(home.y), sector.outerR * 1.18 * (mw - 16) / MAP_W, sector.outerR * 0.92 * (mh - 30) / MAP_H, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lane of world.lanes) {
    ctx.strokeStyle = 'rgba(70,224,189,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(lane.x1), py(lane.y1));
    ctx.lineTo(px(lane.x2), py(lane.y2));
    ctx.stroke();
  }
  for (const neb of world.nebulae) {
    ctx.fillStyle = hsl(neb.hue, 75, 55, 0.3);
    ctx.beginPath();
    ctx.arc(px(neb.x), py(neb.y), (neb.r / MAP_W) * mw, 0, Math.PI * 2);
    ctx.fill();
  }
  if (ship.course) {
    ctx.strokeStyle = 'rgba(240,189,74,0.5)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(px(ship.x), py(ship.y));
    ctx.lineTo(px(ship.course.x), py(ship.course.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const site of world.sites) {
    if (!site.revealed && !site.home) {
      ctx.fillStyle = 'rgba(160,190,255,0.5)';
      ctx.beginPath();
      ctx.arc(px(site.x), py(site.y), 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = site.home ? '#f0bd4a' : hsl(site.hue, 85, 65);
    ctx.beginPath();
    ctx.arc(px(site.x), py(site.y), site.home ? 4 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (site.surveyed && !site.home) {
      ctx.strokeStyle = '#f0bd4a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px(site.x), py(site.y), 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (objective) {
    const pr = 8 + 2.5 * Math.sin(time * 3.2);
    ctx.strokeStyle = 'rgba(240,189,74,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px(objective.x), py(objective.y), pr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,224,189,0.5)';
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(px(ship.x), py(ship.y), tankReach(ship) * (mw - 16) / MAP_W, tankReach(ship) * (mh - 30) / MAP_H, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.4);
  ctx.lineTo(-4, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Vignettes baked once per viewport; the danger wash pulses by alpha.
let vignetteCache = null;
function vignetteSprites(viewW, viewH) {
  const key = `${viewW}x${viewH}`;
  if (vignetteCache && vignetteCache.key === key) return vignetteCache;
  const make = (inner, outer) => {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(viewW / 2));
    c.height = Math.max(2, Math.round(viewH / 2));
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.42, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.72);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  };
  vignetteCache = {
    key,
    calm: make('rgba(2,4,12,0)', 'rgba(2,4,12,0.42)'),
    danger: make('rgba(224,74,58,0)', 'rgba(224,74,58,0.26)'),
  };
  return vignetteCache;
}

function drawVignette(ctx, ship, viewW, viewH, time) {
  const sprites = vignetteSprites(viewW, viewH);
  ctx.drawImage(sprites.calm, 0, 0, viewW, viewH);
  const danger = ship && (ship.fuel < 20 || ship.hull < 30 || ship.inNebula);
  if (danger) {
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 5);
    ctx.drawImage(sprites.danger, 0, 0, viewW, viewH);
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, world, ship, cam, viewW, viewH, time, fx, objective, verdict, hideMinimap = false) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, viewW, viewH);
  drawStars(ctx, world, cam, viewW, viewH, time);
  ctx.save();
  ctx.translate(viewW / 2 + (fx ? fx.shakeX : 0), viewH / 2 + (fx ? fx.shakeY : 0));
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const halfW = viewW / cam.zoom / 2 + 420;
  const halfH = viewH / cam.zoom / 2 + 420;
  const visible = (x, y, r = 0) => Math.abs(x - cam.x) < halfW + r && Math.abs(y - cam.y) < halfH + r;
  drawBackground(ctx, world, cam, viewW, viewH);
  drawLanes(ctx, world, time);
  if (world.comet && visible(world.comet.x, world.comet.y, 220)) drawComet(ctx, world.comet);
  for (const neb of world.nebulae) if (visible(neb.x, neb.y, neb.r)) drawNebulaLabel(ctx, neb);
  for (const shard of world.shards) if (!shard.taken && visible(shard.x, shard.y, 60)) drawShard(ctx, shard, time);
  for (const beacon of world.beacons) if (visible(beacon.x, beacon.y, 80)) drawBeacon(ctx, beacon, time);
  for (const rock of world.asteroids) if (visible(rock.x, rock.y, 60)) drawAsteroid(ctx, rock);
  for (const site of world.sites) {
    if (!visible(site.x, site.y, site.radius * 2.6 + 260)) continue;
    if (site.revealed || site.home) {
      if (site.gravity) drawGravityWell(ctx, site, time);
      drawOrbitRing(ctx, site, ship, time);
      drawPlanetBody(ctx, site, time);
    } else drawUnrevealed(ctx, site, time);
  }
  drawObjectiveMarker(ctx, objective, ship, time);
  drawForecastLine(ctx, world, ship, objective, verdict, time);
  drawHomeBeam(ctx, world, ship, time);
  drawCourse(ctx, ship, time);
  drawScanPulse(ctx, ship);
  drawSurveyBeam(ctx, ship, time);
  if (fx) drawFx(ctx, fx);
  drawEdgeArrows(ctx, world, ship, cam, viewW, viewH);
  drawPlanetLabels(ctx, world, ship);
  drawShip(ctx, ship, time);
  drawCompass(ctx, ship, objective, time);
  ctx.restore();
  if (!hideMinimap) drawMinimap(ctx, world, ship, viewW, viewH, objective, time);
  drawVignette(ctx, ship, viewW, viewH, time);
}

export function drawChart(ctx, world, ship, objective) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = '#060a1c';
  ctx.fillRect(0, 0, W, H);
  const px = (wx) => 34 + (wx / MAP_W) * (W - 68);
  const py = (wy) => 30 + (wy / MAP_H) * (H - 60);
  const home = world.sites[0];
  const scaleX = (W - 68) / MAP_W;
  const scaleY = (H - 60) / MAP_H;
  for (const sector of SECTORS) {
    ctx.strokeStyle = hsl(sector.hue, 70, 62, 0.4);
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.ellipse(px(home.x), py(home.y), sector.outerR * 1.18 * scaleX, sector.outerR * 0.92 * scaleY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = 'rgba(140,170,255,0.14)';
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(34 + (W - 68) * i / 6, 30);
    ctx.lineTo(34 + (W - 68) * i / 6, H - 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(34, 30 + (H - 60) * i / 6);
    ctx.lineTo(W - 34, 30 + (H - 60) * i / 6);
    ctx.stroke();
  }
  for (const lane of world.lanes) {
    ctx.strokeStyle = 'rgba(70,224,189,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(lane.x1), py(lane.y1));
    ctx.lineTo(px(lane.x2), py(lane.y2));
    ctx.stroke();
  }
  for (const neb of world.nebulae) {
    ctx.fillStyle = hsl(neb.hue, 75, 55, 0.25);
    ctx.beginPath();
    ctx.arc(px(neb.x), py(neb.y), (neb.r / MAP_W) * W, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hsl(neb.hue, 85, 78, 0.7);
    ctx.font = '600 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('nebula', px(neb.x), py(neb.y) + 3);
  }
  for (const sector of SECTORS) {
    ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    const labelX = Math.max(84, px(home.x) - sector.outerR * 1.18 * scaleX * 0.82);
    const labelY = Math.max(48, py(home.y) - sector.outerR * 0.92 * scaleY * 0.45);
    const prog = sectorTally(world, sector.id);
    const labelText = prog.done >= prog.total ? `${sector.name} ✓` : `${sector.name} ${prog.done}/${prog.total}`;
    const labelW = ctx.measureText(labelText).width + 16;
    ctx.fillStyle = 'rgba(4,6,15,0.78)';
    ctx.beginPath();
    ctx.roundRect(labelX - labelW / 2, labelY - 13, labelW, 19, 6);
    ctx.fill();
    ctx.fillStyle = sector.css;
    ctx.fillText(labelText, labelX, labelY);
  }
  // Fuel-range circle: everything inside is reachable on current tanks.
  const range = tankReach(ship);
  ctx.strokeStyle = 'rgba(70,224,189,0.65)';
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(px(ship.x), py(ship.y), range * scaleX, range * scaleY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  const rangeLabel = `FUEL RANGE ≈${range}`;
  const rangeW = ctx.measureText(rangeLabel).width + 14;
  const rangeX = Math.max(70, Math.min(W - 70, px(ship.x)));
  const rangeY = Math.max(40, py(ship.y) - range * scaleY - 8);
  ctx.fillStyle = 'rgba(4,6,15,0.78)';
  ctx.beginPath();
  ctx.roundRect(rangeX - rangeW / 2, rangeY - 13, rangeW, 19, 6);
  ctx.fill();
  ctx.fillStyle = '#46e0bd';
  ctx.fillText(rangeLabel, rangeX, rangeY);
  if (objective) {
    ctx.strokeStyle = 'rgba(240,189,74,0.35)';
    ctx.setLineDash([4, 7]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px(objective.x), py(objective.y));
    ctx.lineTo(px(home.x), py(home.y));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#f0bd4a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px(ship.x), py(ship.y));
    ctx.lineTo(px(objective.x), py(objective.y));
    ctx.stroke();
    const legDist = Math.round(Math.hypot(objective.x - ship.x, objective.y - ship.y));
    const legLabel = `NEXT LEG ${legDist} · ≈${Math.ceil(legDist * 0.011)} FUEL`;
    ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
    const legW = ctx.measureText(legLabel).width + 14;
    const legX = (px(ship.x) + px(objective.x)) / 2;
    const legY = (py(ship.y) + py(objective.y)) / 2;
    ctx.fillStyle = 'rgba(4,6,15,0.8)';
    ctx.beginPath();
    ctx.roundRect(legX - legW / 2, legY - 24, legW, 19, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(legLabel, legX, legY - 11);
  }
  const route = world.sites.filter((s) => s.surveyed).sort((a, b) => a.order - b.order);
  ctx.strokeStyle = 'rgba(240,189,74,0.55)';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  route.forEach((site, i) => {
    if (i === 0) ctx.moveTo(px(site.x), py(site.y));
    else ctx.lineTo(px(site.x), py(site.y));
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(W - 56, 52);
  ctx.strokeStyle = 'rgba(240,189,74,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f0bd4a';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(4, 0);
  ctx.lineTo(0, 18);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -26);
  ctx.restore();
  const placed = [];
  for (const site of world.sites) {
    const x = px(site.x);
    const y = py(site.y);
    if (!site.revealed && !site.home) {
      ctx.fillStyle = 'rgba(160,190,255,0.55)';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200,215,255,0.75)';
      ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y - 8);
      continue;
    }
    ctx.fillStyle = site.home ? '#f0bd4a' : hsl(site.hue, 85, 62);
    ctx.beginPath();
    ctx.arc(x, y, site.home ? 8 : 7, 0, Math.PI * 2);
    ctx.fill();
    if (site.surveyed && !site.home) {
      ctx.strokeStyle = '#f0bd4a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0c1428';
      ctx.beginPath();
      ctx.arc(x + 11, y - 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f0bd4a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#f0bd4a';
      ctx.font = '800 9px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(site.order), x + 11, y - 8);
    }
    if (objective && site === objective) {
      ctx.strokeStyle = 'rgba(70,224,189,0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (site.boon && !site.surveyed && !site.home) {
      ctx.fillStyle = '#8ff5d8';
      ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', x + 12, y - 9);
    }
    ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
    const nameW = ctx.measureText(site.name).width;
    let ly = y + 22;
    for (const p of placed) {
      if (Math.abs(p.x - x) < (p.w + nameW) / 2 + 8 && Math.abs(p.y - ly) < 14) ly = p.y + 14;
    }
    placed.push({ x, y: ly, w: nameW });
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(site.name, x, ly);
  }
  ctx.save();
  ctx.translate(px(ship.x), py(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
