// render.js — all canvas drawing: layered starfield, nebulae, planets with terminators,
// the banking survey ship with its flame, gold survey markers, minimap and star chart.

import { HOME, SECTORS, SITES, WORLD_RADIUS, dist } from './world.js';

// deterministic pseudo-random so the sky is the same every visit
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const STAR_LAYERS = [];
{
  const rnd = seeded(20261204);
  for (let layer = 0; layer < 4; layer++) {
    const stars = [];
    for (let i = 0; i < 130; i++) {
      stars.push({ x: rnd() * 2400, y: rnd() * 2400, r: 0.6 + rnd() * (0.7 + layer * 0.55), tw: rnd() * Math.PI * 2 });
    }
    STAR_LAYERS.push({ depth: 0.12 + layer * 0.14, stars });
  }
}

const NEBULAE = [
  { x: -1500, y: -1900, r: 900, color: 'rgba(76,29,149,', depth: 0.25 },
  { x: 2100, y: 1500, r: 780, color: 'rgba(13,84,110,', depth: 0.3 },
  { x: 600, y: -2800, r: 640, color: 'rgba(131,24,67,', depth: 0.22 },
  { x: -2600, y: 900, r: 560, color: 'rgba(20,83,45,', depth: 0.28 },
];

export function makeCamera() { return { x: 0, y: 0, zoom: 0.62 }; }

export function worldToScreen(cam, w, h, x, y) {
  return { x: (x - cam.x) * cam.zoom + w / 2, y: (y - cam.y) * cam.zoom + h / 2 };
}
export function screenToWorld(cam, w, h, x, y) {
  return { x: (x - w / 2) / cam.zoom + cam.x, y: (y - h / 2) / cam.zoom + cam.y };
}

function drawSky(ctx, cam, w, h, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#070b1d'); g.addColorStop(0.55, '#05070f'); g.addColorStop(1, '#0a0d22');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  // galactic band: a soft diagonal river of light
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(-0.42);
  const band = ctx.createLinearGradient(0, -h * 0.55, 0, h * 0.55);
  band.addColorStop(0, 'rgba(125,140,220,0)');
  band.addColorStop(0.5, 'rgba(125,140,220,0.10)');
  band.addColorStop(1, 'rgba(125,140,220,0)');
  ctx.fillStyle = band; ctx.fillRect(-w, -h * 0.55, w * 2, h * 1.1);
  ctx.restore();

  for (const neb of NEBULAE) {
    const p = worldToScreen(cam, w, h, neb.x * neb.depth + cam.x * (1 - neb.depth), neb.y * neb.depth + cam.y * (1 - neb.depth));
    const r = neb.r * cam.zoom * (0.7 + neb.depth);
    if (p.x < -r || p.y < -r || p.x > w + r || p.y > h + r) continue;
    const ng = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    ng.addColorStop(0, neb.color + '0.20)'); ng.addColorStop(1, neb.color + '0)');
    ctx.fillStyle = ng;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }

  for (const layer of STAR_LAYERS) {
    const ox = -cam.x * layer.depth, oy = -cam.y * layer.depth;
    ctx.fillStyle = '#dbeafe';
    for (const s of layer.stars) {
      const x = ((s.x + ox) % 2400 + 2400) % 2400 / 2400 * w;
      const y = ((s.y + oy) % 2400 + 2400) % 2400 / 2400 * h;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.6 + s.tw);
      ctx.globalAlpha = tw * (0.35 + layer.depth);
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // shooting star every ~9 seconds
  const cycle = (t % 9);
  if (cycle < 0.7) {
    const p = cycle / 0.7;
    const sx = w * 0.75 - p * w * 0.3, sy = h * 0.14 + p * h * 0.12;
    const sg = ctx.createLinearGradient(sx, sy, sx + 70, sy - 26);
    sg.addColorStop(0, 'rgba(255,255,255,.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = sg; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 70, sy - 26); ctx.stroke();
  }
}

const KIND_COLORS = {
  garden: ['#4ade80', '#166534'], ember: ['#fb923c', '#7c2d12'], ice: ['#bae6fd', '#0369a1'],
  giant: ['#fbbf24', '#92400e'], crystal: ['#e9d5ff', '#7e22ce'], nebula: ['#f9a8d4', '#831843'],
  relay: ['#cbd5e1', '#475569'], derelict: ['#a8a29e', '#44403c'],
};

function drawPlanet(ctx, site, sx, sy, r, t, surveyed) {
  const [light, dark] = KIND_COLORS[site.kind] || KIND_COLORS.garden;
  // atmosphere rim
  const rim = ctx.createRadialGradient(sx, sy, r * 0.85, sx, sy, r * 1.35);
  rim.addColorStop(0, 'rgba(125,211,252,0)'); rim.addColorStop(0.75, 'rgba(125,211,252,.18)'); rim.addColorStop(1, 'rgba(125,211,252,0)');
  ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(sx, sy, r * 1.35, 0, Math.PI * 2); ctx.fill();

  // body with terminator shading (light from upper-left)
  const body = ctx.createRadialGradient(sx - r * 0.45, sy - r * 0.45, r * 0.1, sx, sy, r * 1.05);
  body.addColorStop(0, light); body.addColorStop(0.65, dark); body.addColorStop(1, '#0b0f1e');
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.clip();
  if (site.kind === 'giant') {
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff7ed';
    for (let i = -2; i <= 2; i++) ctx.fillRect(sx - r, sy + i * r * 0.32 - 3, r * 2, 6);
    ctx.globalAlpha = 1;
  } else if (site.kind === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + t * 0.05;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); ctx.stroke();
    }
  } else if (site.kind === 'nebula') {
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 4; i++) {
      const a = t * 0.07 + i * 1.7;
      const ng = ctx.createRadialGradient(sx + Math.cos(a) * r * 0.4, sy + Math.sin(a) * r * 0.4, 0, sx, sy, r);
      ng.addColorStop(0, 'rgba(255,255,255,.35)'); ng.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = ng; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  } else if (site.kind === 'relay' || site.kind === 'derelict') {
    ctx.strokeStyle = 'rgba(226,232,240,.8)'; ctx.lineWidth = 2;
    ctx.strokeRect(sx - r * 0.5, sy - r * 0.28, r, r * 0.56);
    ctx.beginPath(); ctx.moveTo(sx - r * 0.9, sy); ctx.lineTo(sx + r * 0.9, sy); ctx.stroke();
    const blink = (Math.sin(t * 3) > 0) ? '#f87171' : '#7f1d1d';
    ctx.fillStyle = blink; ctx.beginPath(); ctx.arc(sx, sy - r * 0.4, 3, 0, Math.PI * 2); ctx.fill();
  } else {
    // surface mottling for rocky / garden / ice / ember worlds
    const rnd = seeded(site.x * 7 + site.y * 13);
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(sx + (rnd() - 0.5) * r * 1.3, sy + (rnd() - 0.5) * r * 1.3, 3 + rnd() * r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (surveyed) {
    ctx.strokeStyle = 'rgba(74,222,128,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4ade80'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('✓ charted', sx, sy + r + 22);
  }
}

function drawHome(ctx, cam, w, h, t, dockPrompt) {
  const p = worldToScreen(cam, w, h, HOME.x, HOME.y);
  const r = HOME.r * cam.zoom;
  if (p.x < -r * 2 || p.y < -r * 2 || p.x > w + r * 2 || p.y > h + r * 2) return;
  // docking ring
  ctx.strokeStyle = 'rgba(125,211,252,.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.arc(p.x, p.y, r + 26 * cam.zoom, t * 0.15, t * 0.15 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // station: hub, spokes, solar wings
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 0.05);
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(-r * 1.15, -4, r * 0.7, 8); ctx.fillRect(r * 0.45, -4, r * 0.7, 8);
  ctx.fillStyle = '#1d4ed8';
  for (let i = 0; i < 3; i++) { ctx.fillRect(-r * 1.12 + i * r * 0.23, -3, r * 0.18, 6); ctx.fillRect(r * 0.48 + i * r * 0.23, -3, r * 0.18, 6); }
  ctx.restore();
  const hub = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, 2, p.x, p.y, r * 0.55);
  hub.addColorStop(0, '#e0f2fe'); hub.addColorStop(1, '#0369a1');
  ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PORT MERIDIAN · HOME', p.x, p.y + r + 34);
  if (dockPrompt) {
    ctx.fillStyle = '#ffd75e'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText('E — dock & refuel', p.x, p.y - r - 18);
  }
}

function drawShip(ctx, cam, w, h, ship, t) {
  const p = worldToScreen(cam, w, h, ship.x, ship.y);
  const s = Math.max(0.7, cam.zoom * 1.6);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.scale(s, s * (1 - Math.abs(ship.bank) * 0.18)); // banking squash
  ctx.rotate(ship.bank * 0.22);

  // engine flame: layered teardrops that flicker with thrust
  if (ship.thrusting > 0) {
    const flick = 0.8 + Math.random() * 0.45;
    const len = (ship.boosting ? 34 : 22) * ship.thrusting * flick;
    const flame = ctx.createLinearGradient(-12, 0, -12 - len, 0);
    flame.addColorStop(0, ship.boosting ? '#e0f2fe' : '#fff7ed');
    flame.addColorStop(0.35, ship.boosting ? '#38bdf8' : '#fb923c');
    flame.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-11, -4.5); ctx.quadraticCurveTo(-12 - len, 0, -11, 4.5); ctx.closePath(); ctx.fill();
    if (ship.boosting) {
      ctx.strokeStyle = 'rgba(186,230,253,.5)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        const y = -14 + i * 7;
        ctx.beginPath(); ctx.moveTo(-16, y); ctx.lineTo(-16 - 26 - Math.random() * 20, y); ctx.stroke();
      }
    }
  }

  // hull: a dart silhouette with swept wings and a gold canopy
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(2, -5); ctx.lineTo(-10, -14); ctx.lineTo(-13, -5);
  ctx.lineTo(-13, 5); ctx.lineTo(-10, 14); ctx.lineTo(2, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.moveTo(2, -5); ctx.lineTo(-10, -14); ctx.lineTo(-7, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(-10, 14); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
  const canopy = ctx.createRadialGradient(9, -1.5, 0.5, 8, 0, 5);
  canopy.addColorStop(0, '#fef9c3'); canopy.addColorStop(1, '#b45309');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(8, 0, 5.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = (Math.sin(t * 4) > 0) ? '#4ade80' : '#166534';
  ctx.beginPath(); ctx.arc(-10, -13, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = (Math.sin(t * 4 + 2) > 0) ? '#f87171' : '#7f1d1d';
  ctx.beginPath(); ctx.arc(-10, 13, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMarker(ctx, cam, w, h, site, t, jitter) {
  const jx = jitter ? (Math.random() - 0.5) * 26 : 0;
  const jy = jitter ? (Math.random() - 0.5) * 26 : 0;
  const p = worldToScreen(cam, w, h, site.x + jx, site.y + jy);
  const r = Math.max(26, site.r * cam.zoom + 16);
  const pulse = 1 + Math.sin(t * 3) * 0.07;
  // gold survey ring + rotating dashes
  ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,215,94,.55)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.3, t * 0.7, t * 0.7 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // beacon beam
  const beam = ctx.createLinearGradient(p.x, p.y - r * 3.2, p.x, p.y);
  beam.addColorStop(0, 'rgba(255,215,94,0)'); beam.addColorStop(1, 'rgba(255,215,94,.35)');
  ctx.fillStyle = beam; ctx.fillRect(p.x - 3, p.y - r * 3.2, 6, r * 3.2);
  // name plate
  ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
  const label = '◆ ' + site.name.toUpperCase();
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(20,14,2,.78)';
  ctx.beginPath(); ctx.roundRect(p.x - tw / 2 - 10, p.y - r - 34, tw + 20, 24, 8); ctx.fill();
  ctx.fillStyle = '#ffe9a3'; ctx.fillText(label, p.x, p.y - r - 17);
  return p;
}

function drawOffscreenArrow(ctx, w, h, targetScreen, color, label) {
  const m = 46;
  const cx = w / 2, cy = h / 2;
  const dx = targetScreen.x - cx, dy = targetScreen.y - cy;
  if (Math.abs(dx) < w / 2 - m && Math.abs(dy) < h / 2 - m) return;
  const scale = Math.min((w / 2 - m) / Math.abs(dx || 1), (h / 2 - m) / Math.abs(dy || 1));
  const ax = cx + dx * scale, ay = cy + dy * scale;
  const ang = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = color; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, ax, ay - 16);
}

function drawFx(ctx, cam, w, h, fx) {
  for (const r of fx.rings) {
    if (r.life <= 0) continue;
    const p = worldToScreen(cam, w, h, r.x, r.y);
    ctx.globalAlpha = Math.max(0, 1 - r.life / r.max);
    ctx.strokeStyle = r.color; ctx.lineWidth = r.width;
    ctx.beginPath(); ctx.arc(p.x, p.y, r.r * cam.zoom, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of fx.particles) {
    const s = worldToScreen(cam, w, h, p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '900 19px sans-serif'; ctx.textAlign = 'center';
  for (const f of fx.floaters) {
    const s = worldToScreen(cam, w, h, f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, s.x, s.y); ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;
}

// scene: everything the main canvas shows. state carries ship, target, surveyed set, fx, flags.
export function drawScene(ctx, cam, w, h, state, t) {
  ctx.save();
  ctx.translate(state.fx.shakeX, state.fx.shakeY);
  drawSky(ctx, cam, w, h, t);

  // sector rings around home
  const homeP = worldToScreen(cam, w, h, HOME.x, HOME.y);
  for (const sec of SECTORS) {
    ctx.strokeStyle = sec.color + '33'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 10]);
    ctx.beginPath(); ctx.arc(homeP.x, homeP.y, sec.ring * cam.zoom, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = sec.color + 'aa'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(sec.name.toUpperCase(), homeP.x, homeP.y - sec.ring * cam.zoom - 6);
  }

  // course line to the plotted point
  if (state.ship.course) {
    const c = worldToScreen(cam, w, h, state.ship.course.x, state.ship.course.y);
    const s = worldToScreen(cam, w, h, state.ship.x, state.ship.y);
    ctx.strokeStyle = 'rgba(125,211,252,.6)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 7]);
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#7dd3fc'; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  // planets & sites
  for (const site of SITES) {
    const p = worldToScreen(cam, w, h, site.x, site.y);
    const r = site.r * cam.zoom;
    if (p.x < -r * 2.4 || p.y < -r * 2.4 || p.x > w + r * 2.4 || p.y > h + r * 2.4) continue;
    drawPlanet(ctx, site, p.x, p.y, Math.max(10, r), t, state.surveyed.has(site.name));
    if (!state.surveyed.has(site.name) && site !== state.target) {
      ctx.fillStyle = 'rgba(219,234,254,.75)'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(site.name, p.x, p.y + r + 16);
    }
  }

  drawHome(ctx, cam, w, h, t, state.nearHome);

  // drifting pod pickup
  if (state.pod) {
    const p = worldToScreen(cam, w, h, state.pod.x, state.pod.y);
    const bob = Math.sin(t * 2.4) * 4;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.roundRect(p.x - 10, p.y - 7 + bob, 20, 14, 4); ctx.fill();
    ctx.fillStyle = '#052e16'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('+FUEL', p.x, p.y - 14 + bob);
    ctx.strokeStyle = 'rgba(74,222,128,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 16 + Math.sin(t * 3) * 3, 0, Math.PI * 2); ctx.stroke();
  }

  // survey progress ring around the ship while scanning
  if (state.scanProgress > 0) {
    const s = worldToScreen(cam, w, h, state.ship.x, state.ship.y);
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(s.x, s.y, 34, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,94,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, 34 + state.scanProgress * 60, 0, Math.PI * 2); ctx.stroke();
  }

  drawShip(ctx, cam, w, h, state.ship, t);
  drawFx(ctx, cam, w, h, state.fx);

  // target marker + off-screen arrows
  if (state.target) {
    const tp = drawMarker(ctx, cam, w, h, state.target, t, state.interference);
    const d = Math.round(dist(state.ship.x, state.ship.y, state.target.x, state.target.y));
    drawOffscreenArrow(ctx, w, h, tp, '#ffd75e', d.toLocaleString('en-US') + ' m');
  }
  const homeScreen = worldToScreen(cam, w, h, HOME.x, HOME.y);
  drawOffscreenArrow(ctx, w, h, homeScreen, '#7dd3fc', 'HOME');

  // signal interference static
  if (state.interference) {
    ctx.fillStyle = 'rgba(253,164,175,.06)';
    for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 60, 2);
  }
  // low-fuel vignette warning
  if (state.ship.fuel < 22 && state.playing) {
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(248,113,113,0)'); vg.addColorStop(1, 'rgba(248,113,113,' + (0.16 + 0.08 * Math.sin(t * 5)) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const scale = (w / 2 - 6) / WORLD_RADIUS;
  const cx = w / 2, cy = h / 2;
  for (const sec of SECTORS) {
    ctx.strokeStyle = sec.color + '66'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, sec.ring * scale, 0, Math.PI * 2); ctx.stroke();
  }
  // fuel range from the ship
  const sx = cx + state.ship.x * scale, sy = cy + state.ship.y * scale;
  ctx.strokeStyle = 'rgba(125,211,252,.5)'; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.arc(sx, sy, (state.ship.fuel / 0.0042) * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (const site of SITES) {
    const x = cx + site.x * scale, y = cy + site.y * scale;
    ctx.fillStyle = state.surveyed.has(site.name) ? '#4ade80' : (site === state.target ? '#ffd75e' : '#94a3b8');
    ctx.beginPath(); ctx.arc(x, y, site === state.target ? 3.4 : 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7dd3fc'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(state.ship.angle) * 8, sy + Math.sin(state.ship.angle) * 8); ctx.stroke();
}

export function drawChart(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#060a1a'; ctx.fillRect(0, 0, w, h);
  const scale = (Math.min(w, h) / 2 - 26) / WORLD_RADIUS;
  const cx = w / 2, cy = h / 2;
  for (const sec of SECTORS) {
    ctx.strokeStyle = sec.color + '88'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.arc(cx, cy, sec.ring * scale, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = sec.color; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(sec.name.toUpperCase() + ' · +' + sec.base, cx, cy - sec.ring * scale - 6);
  }
  const sx = cx + state.ship.x * scale, sy = cy + state.ship.y * scale;
  ctx.strokeStyle = 'rgba(125,211,252,.55)'; ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(sx, sy, (state.ship.fuel / 0.0042) * scale, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  if (state.target) {
    ctx.strokeStyle = 'rgba(255,215,94,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(cx + state.target.x * scale, cy + state.target.y * scale); ctx.stroke();
  }
  for (const site of SITES) {
    const x = cx + site.x * scale, y = cy + site.y * scale;
    const done = state.surveyed.has(site.name);
    ctx.fillStyle = done ? '#4ade80' : (site === state.target ? '#ffd75e' : '#cbd5e1');
    ctx.beginPath(); ctx.arc(x, y, site === state.target ? 5 : 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.font = (site === state.target ? 'bold ' : '') + '10.5px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText((done ? '✓ ' : '') + site.name, x + 7, y + 3);
  }
  ctx.fillStyle = '#7dd3fc'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 11px sans-serif'; ctx.fillText('PORT MERIDIAN', cx + 8, cy + 3);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillText('YOU', sx + 7, sy - 6);
}
