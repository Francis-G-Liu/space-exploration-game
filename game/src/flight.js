// Flight between sites: thrust and drift you can see. The ship carries
// momentum, asteroids punish careless lines, and arrival hands over to
// the survey. Fuel for the jump was paid at plot time; thrust is free
// but the rocks are not.

import { drawShip, drawSiteDisc, drawStarfield, PALETTE } from './render.js';

export function startFlight(state, target, rng) {
  const hazard = target.hazard;
  const rocks = [];
  const count = 5 + hazard * 3;
  for (let i = 0; i < count; i++) {
    rocks.push({
      x: 180 + rng() * 920,
      y: 120 + rng() * 480,
      vx: (rng() - 0.5) * 26,
      vy: (rng() - 0.5) * 26,
      r: 12 + rng() * 22,
      spin: rng() * Math.PI * 2,
      verts: makeRockVerts(rng),
    });
  }
  state.flight = {
    targetId: target.id,
    ship: { x: 90, y: 360, vx: 40, vy: 0, angle: 0, thrust: 0 },
    target: { x: 1150, y: 330 },
    rocks,
    trail: [],
    elapsed: 0,
    arrived: false,
    hitCooldown: 0,
  };
  state.mode = 'flight';
}

function makeRockVerts(rng) {
  const verts = [];
  const n = 7 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) verts.push(0.7 + rng() * 0.5);
  return verts;
}

/** Advance physics one tick. Returns 'arrived' | 'hit' | null. */
export function updateFlight(state, input, dt) {
  const f = state.flight;
  if (!f || f.arrived) return null;
  f.elapsed += dt;
  const ship = f.ship;

  const turn = 2.6 * dt;
  if (input.left) ship.angle -= turn;
  if (input.right) ship.angle += turn;
  if (input.pointerThrust) {
    const want = Math.atan2(input.pointerY - ship.y, input.pointerX - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-turn * 1.6, Math.min(turn * 1.6, diff));
  }
  ship.thrust = (input.thrust || input.pointerThrust) ? 1 : Math.max(0, ship.thrust - dt * 3);
  if (ship.thrust > 0) {
    ship.vx += Math.cos(ship.angle) * 190 * dt;
    ship.vy += Math.sin(ship.angle) * 190 * dt;
  }
  // Drift: almost no damping, so a burn keeps carrying you.
  ship.vx *= 0.998; ship.vy *= 0.998;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(1250, ship.x));
  ship.y = Math.max(90, Math.min(690, ship.y));

  f.trail.push({ x: ship.x, y: ship.y });
  if (f.trail.length > 46) f.trail.shift();

  let result = null;
  f.hitCooldown = Math.max(0, f.hitCooldown - dt);
  for (const rock of f.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.spin += dt * 0.4;
    if (rock.x < -40) rock.x = 1320;
    if (rock.x > 1320) rock.x = -40;
    if (rock.y < 60) rock.y = 700;
    if (rock.y > 700) rock.y = 60;
    if (f.hitCooldown === 0 && Math.hypot(rock.x - ship.x, rock.y - ship.y) < rock.r + 12) {
      f.hitCooldown = 1.2;
      ship.vx = -ship.vx * 0.45;
      ship.vy = -ship.vy * 0.45;
      result = 'hit';
    }
  }

  if (Math.hypot(f.target.x - ship.x, f.target.y - ship.y) < 74) {
    f.arrived = true;
    return 'arrived';
  }
  return result;
}

export function drawFlight(ctx, state, stars, time) {
  const f = state.flight;
  if (!f) return;
  drawStarfield(ctx, stars, time, -f.ship.x * 0.06, -f.ship.y * 0.06);

  const targetSite = { ...f.target, r: 52, type: 'planet', palette: ['#aef3e0', '#1f9d7c'] };
  drawSiteDisc(ctx, targetSite);

  ctx.save();
  ctx.strokeStyle = PALETTE.good;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -time * 24;
  ctx.beginPath(); ctx.arc(f.target.x, f.target.y, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.good;
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ARRIVAL RING', f.target.x, f.target.y + 100);
  ctx.textAlign = 'left';
  ctx.restore();

  // Drift trail: the visible memory of every burn.
  ctx.save();
  for (let i = 0; i < f.trail.length; i++) {
    const p = f.trail[i];
    ctx.globalAlpha = (i / f.trail.length) * 0.5;
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  for (const rock of f.rocks) drawRock(ctx, rock);

  const ship = f.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  drawShip(ctx, ship.x, ship.y, ship.angle, ship.thrust, 1.25);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.fillText(`drift ${Math.round(speed)} m/s`, ship.x + 22, ship.y - 18);

  // Off-course arrow toward the target.
  const dx = f.target.x - ship.x, dy = f.target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 150) {
    const a = Math.atan2(dy, dx);
    const ax = ship.x + Math.cos(a) * 58, ay = ship.y + Math.sin(a) * 58;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.spin);
  ctx.fillStyle = '#8b98a8';
  ctx.strokeStyle = '#c7d3e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  rock.verts.forEach((v, i) => {
    const a = (i / rock.verts.length) * Math.PI * 2;
    const x = Math.cos(a) * rock.r * v, y = Math.sin(a) * rock.r * v;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
