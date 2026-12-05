// ship.js — the survey ship: thrust, drift, fuel, hull, scanning,
// surveying, streaks and boons. One job: fly the Cartographer.

import { WORLD_W, WORLD_H } from './world.js';

export const SCAN_RADIUS = 1150;
export const SCAN_COOLDOWN = 4;
export const SURVEY_TIME = 2.6;
export const SHARD_FUEL = 16;

export function makeShip(home) {
  return {
    x: home.x, y: home.y - home.radius - 90,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, hull: 100, maxHull: 100, alloys: 0, data: 0,
    thrustLevel: 0, scanCooldown: 0, scanPulse: null,
    surveying: null, surveyProgress: 0, surveyTick: 0,
    course: null, docked: false, invuln: 0,
    streak: 0, bestStreak: 0,
    deepScan: 0, starlight: false,
    inNebula: false,
  };
}

export function speedOf(ship) { return Math.hypot(ship.vx, ship.vy); }

export function scanRadiusOf(ship) {
  return ship.deepScan > 0 ? SCAN_RADIUS * 1.5 : SCAN_RADIUS;
}

// Data multiplier from the current streak: the 1st survey of a run pays
// face value, each chained survey after it pays 25% more (cap ×2).
export function streakMultiplier(ship) {
  return 1 + 0.25 * Math.min(4, Math.max(0, ship.streak - 1));
}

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
  ship.deepScan = Math.max(0, ship.deepScan - dt);
  if (ship.scanPulse) {
    ship.scanPulse.r += dt * 900;
    if (ship.scanPulse.r > scanRadiusOf(ship)) ship.scanPulse = null;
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
    const burn = boost ? (ship.starlight ? 2.3 : 4.6) : 1.7;
    ship.fuel = Math.max(0, ship.fuel - dt * burn);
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
  ship.inNebula = false;
  for (const neb of world.nebulae) {
    if (Math.hypot(ship.x - neb.x, ship.y - neb.y) < neb.r) {
      ship.hull = Math.max(0, ship.hull - dt * 2.4);
      ship.inNebula = true;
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
        const dmg = Math.min(16, 4 + impact * 0.05);
        ship.hull = Math.max(0, ship.hull - dmg);
        ship.invuln = 1.2;
        events.push({ type: 'hit', x: rock.x, y: rock.y, dmg: Math.round(dmg) });
      }
    }
  }

  // Ice shards refuel.
  for (const shard of world.shards) {
    if (!shard.taken && Math.hypot(ship.x - shard.x, ship.y - shard.y) < shard.r + 20) {
      shard.taken = true;
      ship.fuel = Math.min(100, ship.fuel + SHARD_FUEL);
      events.push({ type: 'shard', x: shard.x, y: shard.y });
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
      const tick = Math.floor(ship.surveyProgress * 5);
      if (tick > ship.surveyTick) { ship.surveyTick = tick; events.push({ type: 'survey-tick', step: tick }); }
      if (ship.surveyProgress >= 1) {
        site.surveyed = true;
        ship.streak += 1;
        ship.bestStreak = Math.max(ship.bestStreak, ship.streak);
        const dataGain = Math.round(site.data * streakMultiplier(ship));
        ship.data += dataGain;
        ship.alloys += site.alloys;
        ship.fuel = Math.min(100, ship.fuel + site.fuel);
        ship.surveying = null; ship.surveyProgress = 0; ship.surveyTick = 0;
        events.push({ type: 'surveyed', site, dataGain });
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
    if (!site.revealed && Math.hypot(ship.x - site.x, ship.y - site.y) < scanRadiusOf(ship)) {
      site.revealed = true;
      found.push(site);
    }
  }
  return found;
}

// Apply a site's boon the moment its survey completes.
export function applyBoon(ship, site) {
  if (!site.boon) return null;
  if (site.boon.id === 'plating') {
    ship.maxHull += 20;
    ship.hull = Math.min(ship.maxHull, ship.hull + 20);
  } else if (site.boon.id === 'deepscan') {
    ship.deepScan = 90;
  } else if (site.boon.id === 'starlight') {
    ship.starlight = true;
  }
  return site.boon;
}

export function dockAtPort(ship) {
  ship.fuel = 100;
  ship.hull = ship.maxHull;
  ship.vx = 0; ship.vy = 0;
  ship.docked = true;
  const lostStreak = ship.streak;
  ship.streak = 0; // safety costs the streak — the route trade-off
  return lostStreak;
}

export function scoreOf(ship, surveyed, elapsed) {
  return Math.max(0, Math.round(ship.data * 12 + ship.alloys * 6 + surveyed * 120 + ship.hull + ship.fuel - elapsed * 0.4));
}

// End-of-run grade: chart completeness first, then style.
export function gradeOf(ship, surveyed, total, elapsed, win) {
  if (!win) {
    if (surveyed >= 8) return { grade: 'C', rank: 'Chartmaker, Second Class' };
    if (surveyed >= 5) return { grade: 'D', rank: 'Apprentice Cartographer' };
    return { grade: 'E', rank: 'Cadet of the Reach' };
  }
  const style = ship.hull + ship.fuel + ship.bestStreak * 12 - elapsed * 0.12;
  if (style >= 150) return { grade: 'S', rank: 'Master Cartographer' };
  if (style >= 105) return { grade: 'A', rank: 'Senior Cartographer' };
  if (style >= 60) return { grade: 'B', rank: 'Cartographer, First Class' };
  return { grade: 'C', rank: 'Chartmaker, Second Class' };
}
