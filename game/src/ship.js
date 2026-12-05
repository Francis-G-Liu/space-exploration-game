// ship.js — the survey ship: thrust, drift, fuel, hull, scanning,
// surveying and docking. One job: fly the Cartographer.

import { WORLD_W, WORLD_H } from './world.js';

export const SCAN_RADIUS = 1150;
export const SCAN_COOLDOWN = 4;
export const SURVEY_TIME = 2.6;

export function makeShip(home) {
  return {
    x: home.x, y: home.y - home.radius - 90,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, hull: 100, alloys: 0, data: 0,
    thrustLevel: 0, scanCooldown: 0, scanPulse: null,
    surveying: null, surveyProgress: 0,
    course: null, docked: false, invuln: 0,
  };
}

export function speedOf(ship) { return Math.hypot(ship.vx, ship.vy); }

export function orbitSite(ship, world) {
  for (const site of world.sites) {
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d < site.radius + 95) return site;
  }
  return null;
}

export function updateShip(ship, world, thrust, boost, dt, events) {
  ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);
  ship.invuln = Math.max(0, ship.invuln - dt);
  if (ship.scanPulse) {
    ship.scanPulse.r += dt * 900;
    if (ship.scanPulse.r > SCAN_RADIUS) ship.scanPulse = null;
  }

  // Autopilot course: steer toward the marker until close, then brake.
  let tx = thrust.x, ty = thrust.y;
  if (ship.course && tx === 0 && ty === 0) {
    const dx = ship.course.x - ship.x, dy = ship.course.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 60) ship.course = null;
    else {
      const want = Math.min(260, d * 0.9);
      const wx = (dx / d) * want - ship.vx, wy = (dy / d) * want - ship.vy;
      const wl = Math.hypot(wx, wy);
      if (wl > 12) { tx = wx / wl; ty = wy / wl; }
    }
  } else if (tx !== 0 || ty !== 0) {
    ship.course = null; // manual thrust takes the helm back
  }

  const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
  ship.thrustLevel = thrusting ? (boost ? 1 : 0.55) : 0;
  if (thrusting) {
    const accel = boost ? 340 : 190;
    ship.vx += tx * accel * dt;
    ship.vy += ty * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - dt * (boost ? 4.6 : 1.7));
    ship.angle = Math.atan2(ty, tx);
  } else if (speedOf(ship) > 8) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }

  // Space drift: barely any friction, a gentle speed cap.
  const damp = Math.pow(0.86, dt);
  ship.vx *= damp; ship.vy *= damp;
  const sp = speedOf(ship), cap = 430;
  if (sp > cap) { ship.vx *= cap / sp; ship.vy *= cap / sp; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(WORLD_W - 30, ship.x));
  ship.y = Math.max(30, Math.min(WORLD_H - 30, ship.y));

  // Nebula radiation chews the hull.
  for (const neb of world.nebulae) {
    if (Math.hypot(ship.x - neb.x, ship.y - neb.y) < neb.r) {
      ship.hull = Math.max(0, ship.hull - dt * 2.4);
      events.push({ type: 'nebula' });
    }
  }

  // Asteroid collisions: bounce and damage (brief grace after a hit).
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x, dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy), min = rock.r + 16;
    if (d > 0 && d < min) {
      ship.x = rock.x + (dx / d) * min;
      ship.y = rock.y + (dy / d) * min;
      const impact = Math.abs((ship.vx * dx + ship.vy * dy) / d);
      ship.vx = (dx / d) * Math.max(60, impact * 0.6);
      ship.vy = (dy / d) * Math.max(60, impact * 0.6);
      if (ship.invuln <= 0) {
        ship.hull = Math.max(0, ship.hull - Math.min(16, 4 + impact * 0.05));
        ship.invuln = 1.2;
        events.push({ type: 'hit' });
      }
    }
  }

  // Ice shards refuel.
  for (const shard of world.shards) {
    if (!shard.taken && Math.hypot(ship.x - shard.x, ship.y - shard.y) < shard.r + 20) {
      shard.taken = true;
      ship.fuel = Math.min(100, ship.fuel + 18);
      events.push({ type: 'shard' });
    }
  }

  // Surveying: hold position inside the orbit ring.
  if (ship.surveying) {
    const site = ship.surveying;
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d > site.radius + 130 || speedOf(ship) > 150) {
      ship.surveying = null; ship.surveyProgress = 0;
      events.push({ type: 'survey-abort', site });
    } else {
      ship.surveyProgress += dt / SURVEY_TIME;
      ship.vx *= Math.pow(0.4, dt); ship.vy *= Math.pow(0.4, dt);
      if (ship.surveyProgress >= 1) {
        site.surveyed = true;
        ship.data += site.data;
        ship.alloys += site.alloys;
        ship.fuel = Math.min(100, ship.fuel + site.fuel);
        ship.surveying = null; ship.surveyProgress = 0;
        events.push({ type: 'surveyed', site });
      }
    }
  }
}

export function runScan(ship, world) {
  if (ship.scanCooldown > 0) return null;
  ship.scanCooldown = SCAN_COOLDOWN;
  ship.scanPulse = { x: ship.x, y: ship.y, r: 40 };
  const found = [];
  for (const site of world.sites) {
    if (!site.revealed && Math.hypot(ship.x - site.x, ship.y - site.y) < SCAN_RADIUS) {
      site.revealed = true;
      found.push(site);
    }
  }
  return found;
}

export function dockAtPort(ship) {
  ship.fuel = 100;
  ship.hull = 100;
  ship.vx = 0; ship.vy = 0;
  ship.docked = true;
}

export function scoreOf(ship, surveyed, elapsed) {
  return Math.max(0, Math.round(ship.data * 12 + ship.alloys * 6 + surveyed * 120 + ship.hull + ship.fuel - elapsed * 0.4));
}
