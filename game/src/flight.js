// Flight: thrust-and-drift physics between two sites, with asteroid hazards,
// a solar-wind lane, engine particles and hull-strike feedback.

import { drawStarfield, drawShip, drawAsteroid, drawSiteGlyph, drawNebula } from "./scenes.js";

export function startFlight(state, from, to) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const lane = Math.min(2600, 950 + dist * 1.15);
  const rocks = [];
  const n = 4 + to.hazard * 5;
  let seed = (from.x * 31 + to.y * 17 + state.sols * 7 + state.stats.jumps * 131) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < n; i++) {
    const verts = [];
    for (let v = 0; v < 7; v++) verts.push(0.65 + rnd() * 0.55);
    rocks.push({
      x: 280 + rnd() * (lane - 380), y: 80 + rnd() * 440,
      r: 12 + rnd() * 20, rot: rnd() * 6.28, spin: (rnd() - 0.5) * 0.7,
      vx: (rnd() - 0.5) * 16, vy: (rnd() - 0.5) * 12, verts,
    });
  }
  return {
    from, to, lane,
    x: 90, y: 300, vx: 0, vy: 0, angle: 0,
    thrust: 0, turn: 0, trail: [], particles: [], rocks,
    wind: (to.sector >= 2 ? 30 : 14) * (rnd() > 0.5 ? 1 : -1),
    hits: 0, done: false, arrived: false, time: 0, shake: 0, hitFlash: 0,
  };
}

// Returns "hit" | "arrived" | "overshot" | null for the caller to react to.
export function stepFlight(f, dt, input) {
  f.time += dt;
  f.shake = Math.max(0, f.shake - dt * 3);
  f.hitFlash = Math.max(0, f.hitFlash - dt * 2.4);
  f.turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (input.steer !== null && input.steer !== undefined) {
    let d = input.steer - f.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    f.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, d));
  } else {
    f.angle += f.turn * 2.6 * dt;
  }
  f.thrust = input.thrust ? 1 : 0;
  const ACC = 165;
  if (f.thrust) {
    f.vx += Math.cos(f.angle) * ACC * dt;
    f.vy += Math.sin(f.angle) * ACC * dt;
    for (let i = 0; i < 2; i++) {
      f.particles.push({
        x: f.x - Math.cos(f.angle) * 16, y: f.y - Math.sin(f.angle) * 16,
        vx: -Math.cos(f.angle) * (60 + Math.random() * 40) + (Math.random() - 0.5) * 22,
        vy: -Math.sin(f.angle) * (60 + Math.random() * 40) + (Math.random() - 0.5) * 22,
        life: 0.5,
      });
    }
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
  for (const p of f.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  f.particles = f.particles.filter((p) => p.life > 0);

  for (const r of f.rocks) {
    r.x += r.vx * dt; r.y += r.vy * dt;
    if (r.y < 30 || r.y > 570) r.vy *= -1;
    if (r.x < 60 || r.x > f.lane - 60) r.vx *= -1;
    const d = Math.hypot(r.x - f.x, r.y - f.y);
    if (d < r.r + 12) {
      f.hits += 1;
      f.shake = 1; f.hitFlash = 1;
      const push = 95;
      f.vx += ((f.x - r.x) / (d || 1)) * push;
      f.vy += ((f.y - r.y) / (d || 1)) * push;
      r.x += (r.x - f.x) * 0.6; r.y += (r.y - f.y) * 0.6;
      for (let i = 0; i < 10; i++) {
        f.particles.push({ x: f.x, y: f.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.4, spark: true });
      }
      return "hit";
    }
  }
  const ax = f.lane - 70;
  if (Math.hypot(ax - f.x, 300 - f.y) < 46) { f.arrived = true; f.done = true; return "arrived"; }
  if (f.x > f.lane + 40) { f.done = true; return "overshot"; }
  return null;
}

export function drawFlight(ctx, state, f, stars, t) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.fillStyle = "#05070f"; ctx.fillRect(0, 0, w, h);
  const camX = Math.max(0, Math.min(f.lane - w + 120, f.x - 300));
  // Two parallax sheets in the destination sector's tint: far stars crawl,
  // near stars sweep past, so speed is visible even in empty space.
  drawStarfield(ctx, stars, t, camX, 0, 0.12, f.to.sector, 2);
  drawStarfield(ctx, stars, t, camX, 0, 0.4, f.to.sector, 1);
  drawNebula(ctx, f.to.sector, w * 0.75, h * 0.4, 320, t);

  ctx.save();
  const shx = f.shake ? (Math.random() - 0.5) * 9 * f.shake : 0;
  const shy = f.shake ? (Math.random() - 0.5) * 9 * f.shake : 0;
  ctx.translate(-camX + shx, shy);

  // Solar wind lane arrows.
  ctx.strokeStyle = "rgba(87,230,201,0.35)"; ctx.lineWidth = 2;
  for (let wx = 220; wx < f.lane; wx += 190) {
    const wy = 300 + Math.sin(t * 2 + wx * 0.01) * 6;
    ctx.beginPath();
    ctx.moveTo(wx, wy - f.wind * 0.9);
    ctx.lineTo(wx, wy + f.wind * 0.9);
    ctx.lineTo(wx - 6, wy + f.wind * 0.9 - Math.sign(f.wind) * 9);
    ctx.moveTo(wx, wy + f.wind * 0.9);
    ctx.lineTo(wx + 6, wy + f.wind * 0.9 - Math.sign(f.wind) * 9);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(87,230,201,0.8)"; ctx.font = "600 10.5px sans-serif";
  ctx.fillText(f.wind > 0 ? "solar wind ↓ crab against it" : "solar wind ↑ crab against it", 220, 42);

  // Engine trail: a tapering ribbon of light behind the ship, brighter
  // under thrust, so drift and burn read at a glance.
  if (f.trail.length > 2) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < f.trail.length; i++) {
        const p0 = f.trail[i - 1], p1 = f.trail[i];
        const age = i / f.trail.length;
        ctx.strokeStyle = pass === 0
          ? `rgba(255,170,90,${p1.a * 0.16})`
          : `rgba(170,200,255,${p1.a * 0.55})`;
        ctx.lineWidth = (pass === 0 ? 9 : 3.4) * age + 0.6;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }
  }
  // Speed streaks when the ship is really moving.
  const spd = Math.hypot(f.vx, f.vy);
  if (spd > 130) {
    ctx.strokeStyle = "rgba(210,225,255,0.28)"; ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const sx = f.x - 60 - ((i * 173 + Math.floor(t * 240)) % 260);
      const sy = 60 + ((i * 97) % 480);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 26, sy); ctx.stroke();
    }
  }
  for (const p of f.particles) {
    ctx.fillStyle = p.spark ? `rgba(255,170,90,${p.life * 1.6})` : `rgba(255,200,120,${p.life})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.spark ? 2 : 2.6, 0, Math.PI * 2); ctx.fill();
  }

  // Departure and arrival sites.
  drawSiteGlyph(ctx, f.from, 90, 300, 16, state, t);
  const ax = f.lane - 70;
  // Arrival ring: pulse rings contracting into the gate, chevrons turning.
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.7 + i / 3) % 1;
    ctx.strokeStyle = `rgba(87,230,201,${0.5 * (1 - phase)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ax, 300, 46 + (1 - phase) * 44, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = "#57e6c9"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(ax, 300, 46 + Math.sin(t * 3) * 3, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = t * 0.9 + (i / 4) * Math.PI * 2;
    const cxp = ax + Math.cos(a) * 56, cyp = 300 + Math.sin(a) * 56;
    ctx.save(); ctx.translate(cxp, cyp); ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = "#57e6c9";
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawSiteGlyph(ctx, f.to, ax, 300, 17, state, t);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "bold 12.5px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(f.to.name, ax, 384);
  ctx.font = "11px sans-serif"; ctx.fillStyle = "#9aa7c7";
  ctx.fillText(f.from.name, 90, 342);
  ctx.textAlign = "left";

  for (const r of f.rocks) drawAsteroid(ctx, r, t);
  drawShip(ctx, f.x, f.y, f.angle, 1.4, f.thrust, t);

  // Guidance arrow toward the arrival ring.
  const dx = ax - f.x, dy = 300 - f.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 120) {
    const a = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(f.x + Math.cos(a) * 46, f.y + Math.sin(a) * 46);
    ctx.rotate(a);
    ctx.fillStyle = "#ffd97a";
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-6, 5.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  if (f.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,84,112,${f.hitFlash * 0.16})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Flight HUD strip.
  const speed = Math.hypot(f.vx, f.vy);
  ctx.fillStyle = "rgba(10,16,40,0.88)";
  ctx.fillRect(12, 12, 356, 54);
  ctx.strokeStyle = "#2c3a66"; ctx.strokeRect(12, 12, 356, 54);
  ctx.fillStyle = "#e8ecf7"; ctx.font = "700 13px sans-serif";
  ctx.fillText(`→ ${f.to.name}`, 22, 33);
  ctx.fillStyle = "#9aa7c7"; ctx.font = "11.5px sans-serif";
  ctx.fillText(`speed ${speed.toFixed(0)} · ${f.thrust ? "burning" : "drifting"} · hull strikes ${f.hits} · ${Math.max(0, Math.round(dist))} to arrival`, 22, 52);
  ctx.fillStyle = "rgba(10,16,40,0.88)";
  ctx.fillRect(w - 252, 12, 240, 54);
  ctx.strokeStyle = "#2c3a66"; ctx.strokeRect(w - 252, 12, 240, 54);
  ctx.fillStyle = "#ffd97a"; ctx.font = "700 12px sans-serif";
  ctx.fillText("hold mouse / W — thrust", w - 240, 33);
  ctx.fillStyle = "#9aa7c7"; ctx.font = "11.5px sans-serif";
  ctx.fillText("A/D turn · drift persists · reach the green ring", w - 240, 52);
  // Progress bar.
  ctx.fillStyle = "#0a0f22"; ctx.fillRect(12, h - 22, w - 24, 9);
  ctx.fillStyle = "#57e6c9";
  ctx.fillRect(12, h - 22, (w - 24) * Math.min(1, f.x / (f.lane - 70)), 9);
  ctx.strokeStyle = "#2c3a66"; ctx.strokeRect(12, h - 22, w - 24, 9);
}
