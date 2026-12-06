// Canvas drawing helpers shared by the chart and flight scenes:
// starfields, planet discs, the ship silhouette, scan rings.

export const PALETTE = {
  ink: '#eaf6ff', dim: '#9db8cc', cyan: '#5fe3ff', amber: '#ffb454',
  good: '#7dffb0', bad: '#ff7d7d', deep: '#04070f',
};

export function makeStarfield(count, rng) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: rng() * 1280, y: rng() * 720, r: 0.6 + rng() * 1.7, tw: rng() * Math.PI * 2 });
  }
  return stars;
}

export function drawStarfield(ctx, stars, time, driftX = 0, driftY = 0) {
  for (const star of stars) {
    const x = ((star.x + driftX) % 1280 + 1280) % 1280;
    const y = ((star.y + driftY) % 720 + 720) % 720;
    const a = 0.45 + 0.4 * Math.sin(time * 1.6 + star.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe9ff';
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawNebula(ctx, time) {
  const blobs = [
    { x: 300, y: 180, r: 260, c: 'rgba(46,90,160,0.20)' },
    { x: 900, y: 520, r: 320, c: 'rgba(120,40,90,0.16)' },
    { x: 1050, y: 140, r: 200, c: 'rgba(200,120,40,0.10)' },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(time * 0.05) * 6, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A planet/station disc with a lit limb, banding and a soft halo. */
export function drawSiteDisc(ctx, site, opts = {}) {
  const { x, y, r, palette } = site;
  const [light, dark] = palette;
  ctx.save();
  const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1);
  halo.addColorStop(0, hexA(light, 0.35));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();

  const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r);
  body.addColorStop(0, light);
  body.addColorStop(1, dark);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  if (site.type === 'planet') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.15, r * 1.35, r * 0.32, -0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y + r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.3, r * 0.15, 0, Math.PI * 2); ctx.fill();
  } else if (site.type === 'station') {
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 1.2, y); ctx.lineTo(x + r * 1.2, y); ctx.stroke();
  } else if (site.type === 'derelict') {
    ctx.strokeStyle = 'rgba(234,246,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - r * 0.8, y + r * 0.5); ctx.lineTo(x + r * 0.8, y - r * 0.5); ctx.stroke();
  } else if (site.type === 'anomaly') {
    ctx.strokeStyle = hexA(light, 0.85);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(x + r * 0.2, y - r * 0.1, r * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - r * 0.35, y + r * 0.3, r * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  if (opts.dim) { ctx.fillStyle = 'rgba(4,7,15,0.55)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** The Voidfarer silhouette: swept dart hull, canopy, engine glow. */
export function drawShip(ctx, x, y, angle, thrust, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (thrust > 0.05) {
    const flame = 16 + thrust * 26 + Math.random() * 6;
    const g = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    g.addColorStop(0, 'rgba(255,220,150,0.95)');
    g.addColorStop(0.5, 'rgba(255,150,60,0.7)');
    g.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-13, -4); ctx.lineTo(-14 - flame, 0); ctx.lineTo(-13, 4);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#dfeaf2';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-6, -6); ctx.lineTo(-14, -13); ctx.lineTo(-10, 0);
  ctx.lineTo(-14, 13); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5fe3ff';
  ctx.beginPath(); ctx.ellipse(6, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-13, -2, 3, 4);
  ctx.restore();
}

export function drawScanRing(ctx, x, y, radius, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = alpha * 0.4;
  ctx.beginPath(); ctx.arc(x, y, radius * 0.65, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
