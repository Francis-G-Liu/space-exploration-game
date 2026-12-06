// Flight: thrust-and-drift physics between two sites, with asteroid hazards
// and a solar-wind lane that pushes the ship sideways.

import { drawBackdrop, drawShip, drawAsteroid, drawSiteGlyph } from "./render.js";

export function startFlight(state, from, to) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const lane = Math.min(2400, 900 + dist * 1.1);
  const rocks = [];
  const n = 4 + to.hazard * 5;
  let seed = (from.x * 31 + to.y * 17 + state.sols * 7) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < n; i++) {
    const verts = [];
    for (let v = 0; v < 7; v++) verts.push(0.65 + rnd() * 0.55);
    rocks.push({
      x: 260 + rnd() * (lane - 320), y: 90 + rnd() * 420,
      r: 12 + rnd() * 20, rot: rnd() * 6.28, spin: (rnd() - 0.5) * 0.7,
      vx: (rnd() - 0.5) * 14, vy: (rnd() - 0.5) * 10, verts,
    });
  }
  return {
    from, to, lane,
    x: 90, y: 300, vx: 0, vy: 0, angle: 0,
    thrust: 0, turn: 0, trail: [], rocks,
    wind: (to.sector >= 2 ? 26 : 12) * (rnd() > 0.5 ? 1 : -1),
    hits: 0, done: false, arrived: false, fuelBurned: 0, time: 0,
  };
}

export function stepFlight(f, dt, input) {
  f.time += dt;
  f.turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  f.thrust = input.thrust ? 1 : 0;
  f.angle += f.turn * 2.5 * dt;
  const ACC = 150;
  if (f.thrust) {
    f.vx += Math.cos(f.angle) * ACC * dt;
    f.vy += Math.sin(f.angle) * ACC * dt;
    f.fuelBurned += dt * 1.1;
  }
  // Solar wind lane: a steady sideways push the pilot must crab against.
  f.vy += f.wind * dt * 0.55;
  // Drift: velocity persists, gently damped so the ship stays controllable.
  const damp = Math.pow(0.42, dt);
  f.vx *= damp; f.vy *= damp;
  f.x += f.vx * dt; f.y += f.vy * dt;
  f.y = Math.max(26, Math.min(574, f.y));
  f.x = Math.max(30, f.x);
  f.trail.push({ x: f.x, y: f.y, a: 0.5 });
  if (f.trail.length > 46) f.trail.shift();
  for (const p of f.trail) p.a *= Math.pow(0.25, dt);

  for (const r of f.rocks) {
    r.x += r.vx * dt; r.y += r.vy * dt;
    if (r.y < 30 || r.y > 570) r.vy *= -1;
    const d = Math.hypot(r.x - f.x, r.y - f.y);
    if (d < r.r + 12) {
      f.hits += 1;
      const push = 90;
      f.vx += ((f.x - r.x) / (d || 1)) * push;
      f.vy += ((f.y - r.y) / (d || 1)) * push;
      r.x += (r.x - f.x) * 0.6; r.y += (r.y - f.y) * 0.6;
      return "hit";
    }
  }
  const ax = f.lane - 70;
  if (Math.hypot(ax - f.x, 300 - f.y) < 46) { f.arrived = true; f.done = true; return "arrived"; }
  if (f.x > f.lane + 40) { f.done = true; return "overshot"; }
  return null;
}

export function drawFlight(ctx, state, f, stars, t) {
  const camX = Math.max(0, Math.min(f.lane - ctx.canvas.width + 120, f.x - 300));
  drawBackdrop(ctx, stars, t, camX, 0, 1);
  ctx.save();
  ctx.translate(-camX, 0);

  // Solar wind lane arrows.
  ctx.strokeStyle = "rgba(87,230,201,0.35)"; ctx.lineWidth = 2;
  for (let wx = 200; wx < f.lane; wx += 190) {
    const wy = 300 + Math.sin(t * 2 + wx * 0.01) * 6;
    ctx.beginPath();
    ctx.moveTo(wx, wy - f.wind * 0.9);
    ctx.lineTo(wx, wy + f.wind * 0.9);
    ctx.lineTo(wx - 6, wy + f.wind * 0.9 - Math.sign(f.wind) * 9);
    ctx.moveTo(wx, wy + f.wind * 0.9);
    ctx.lineTo(wx + 6, wy + f.wind * 0.9 - Math.sign(f.wind) * 9);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(87,230,201,0.75)"; ctx.font = "10px sans-serif";
  ctx.fillText(f.wind > 0 ? "solar wind ↓" : "solar wind ↑", 200, 40);

  // Drift trail.
  for (const p of f.trail) {
    ctx.fillStyle = `rgba(140,170,255,${p.a * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // Departure and arrival sites.
  drawSiteGlyph(ctx, f.from, 90, 300, 16, state);
  const ax = f.lane - 70;
  ctx.strokeStyle = "#57e6c9"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ax, 300, 46 + Math.sin(t * 3) * 3, 0, Math.PI * 2); ctx.stroke();
  drawSiteGlyph(ctx, f.to, ax, 300, 17, state);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(f.to.name, ax, 380);
  ctx.font = "11px sans-serif"; ctx.fillStyle = "#9aa7c7";
  ctx.fillText(f.from.name, 90, 340);
  ctx.textAlign = "left";

  for (const r of f.rocks) drawAsteroid(ctx, r, t);

  drawShip(ctx, f.x, f.y, f.angle, 1.35, f.thrust, t);

  // Off-course arrow toward the arrival ring.
  const dx = ax - f.x, dy = 300 - f.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 120) {
    const a = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(f.x + Math.cos(a) * 44, f.y + Math.sin(a) * 44);
    ctx.rotate(a);
    ctx.fillStyle = "#ffd97a";
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Flight HUD strip.
  const speed = Math.hypot(f.vx, f.vy);
  ctx.fillStyle = "rgba(10,16,40,0.85)";
  ctx.fillRect(12, 12, 330, 52);
  ctx.strokeStyle = "#2c3a66"; ctx.strokeRect(12, 12, 330, 52);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "600 12px sans-serif";
  ctx.fillText(`→ ${f.to.name}`, 22, 32);
  ctx.fillStyle = "#9aa7c7"; ctx.font = "11px sans-serif";
  ctx.fillText(`speed ${speed.toFixed(0)} · drift ${f.thrust ? "burning" : "coasting"} · hull strikes ${f.hits} · ${Math.max(0, Math.round(dist))} to arrival`, 22, 50);
  // Progress bar.
  ctx.fillStyle = "#0a0f22"; ctx.fillRect(12, 576, ctx.canvas.width - 24, 8);
  ctx.fillStyle = "#57e6c9";
  ctx.fillRect(12, 576, (ctx.canvas.width - 24) * Math.min(1, f.x / (f.lane - 70)), 8);
}
