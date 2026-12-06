// ship.js — the survey ship: thrust, drift, fuel, hull, scanning,
// surveying, streaks, boons, solar-wind lanes and gravity slingshots.
import { WORLD_W, WORLD_H, laneInfluence } from './world.js';
import { payoutWithNerve } from './routes.js';
export const SCAN_RADIUS = 1300;
export const SCAN_COOLDOWN = 3;
export const SURVEY_TIME = 2.0;
export const SHARD_FUEL = 16;
export function makeShip(home, contract) {
  return {
    x: home.x, y: home.y - home.radius - 135,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: contract.fuel, maxFuel: 100, hull: 100, maxHull: 100, alloys: 0, data: 0,
    thrustLevel: 0, scanCooldown: 0, scanPulse: null,
    surveying: null, surveyProgress: 0, surveyTick: 0,
    course: null, docked: false, dockCount: 0, invuln: 0,
    streak: 0, bestStreak: 0,
    deepScan: 0, starlight: false, sails: false,
    inNebula: false, inLane: false, sling: 0,
    trail: [],
    // Flight record for achievements and the score breakdown.
    stats: { slingshots: 0, laneTime: 0, shards: 0, beacons: 0, comets: 0, hits: 0, scans: 0, firstSurveyAt: null, nerveSurveys: 0, flareSurveys: 0, nerveBonusData: 0 },
  };
}
export function speedOf(ship) { return Math.hypot(ship.vx, ship.vy); }
export function scanRadiusOf(ship) {
  return ship.deepScan > 0 ? SCAN_RADIUS * 1.5 : SCAN_RADIUS;
}
export function orbitSite(ship, world) {
  for (const site of world.sites) {
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d < site.radius + 95) return site;
  }
  return null;
}
export function updateShip(ship, world, thrust, boost, dt, events, contract) {
  ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);
  ship.invuln = Math.max(0, ship.invuln - dt);
  ship.deepScan = Math.max(0, ship.deepScan - dt);
  ship.sling = Math.max(0, ship.sling - dt);
  if (ship.scanPulse) {
    ship.scanPulse.r += dt * 1050;
    if (ship.scanPulse.r > scanRadiusOf(ship)) ship.scanPulse = null;
  }
  // Autopilot course: steer toward the marker until close, then brake.
  // Cruise is brisk so the opening hop to the first site feels snappy.
  let tx = thrust.x, ty = thrust.y;
  if (ship.course && tx === 0 && ty === 0) {
    const dx = ship.course.x - ship.x, dy = ship.course.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 60) ship.course = null;
    else {
      const want = Math.min(315, d * 0.95);
      const wx = (dx / d) * want - ship.vx, wy = (dy / d) * want - ship.vy;
      const wl = Math.hypot(wx, wy);
      if (wl > 12) { tx = wx / wl; ty = wy / wl; }
    }
  } else if (tx !== 0 || ty !== 0) {
    ship.course = null;
  }
  const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
  ship.thrustLevel = thrusting ? (boost ? 1 : 0.55) : 0;
  if (thrusting) {
    const accel = boost ? 370 : 210;
    ship.vx += tx * accel * dt;
    ship.vy += ty * accel * dt;
    const burn = boost ? (ship.starlight ? 2.3 : 4.6) : 1.7;
    ship.fuel = Math.max(0, ship.fuel - dt * burn);
    ship.angle = Math.atan2(ty, tx);
  } else if (speedOf(ship) > 8) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  // Solar-wind lanes push for free; aurora sails double the push, and a
  // solar flare (world.flare seconds left) surges every lane by 60%.
  const lane = laneInfluence(world, ship.x, ship.y);
  ship.inLane = !!lane;
  if (lane) {
    ship.stats.laneTime += dt;
    const flareMult = world.flare > 0 ? 1.6 : 1;
    const push = lane.lane.strength * lane.falloff * (ship.sails ? 2 : 1) * flareMult;
    ship.vx += lane.fx * push * dt;
    ship.vy += lane.fy * push * dt;
  }
  // Gravity wells: skim a giant's well tangentially and leave faster.
  for (const site of world.sites) {
    if (!site.gravity) continue;
    const dx = site.x - ship.x, dy = site.y - ship.y;
    const d = Math.hypot(dx, dy);
    const well = site.radius + 240;
    if (d > site.radius + 30 && d < well) {
      const pull = 120 * (1 - d / well);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
      const tangential = Math.abs((ship.vx * -dy + ship.vy * dx) / d);
      if (tangential > 150 && ship.sling <= 0) {
        ship.sling = 6;
        ship.stats.slingshots += 1;
        events.push({ type: 'sling', site });
      }
    }
  }
  const damp = Math.pow(0.86, dt);
  ship.vx *= damp; ship.vy *= damp;
  const sp = speedOf(ship), cap = 480;
  if (sp > cap) { ship.vx *= cap / sp; ship.vy *= cap / sp; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(WORLD_W - 30, ship.x));
  ship.y = Math.max(30, Math.min(WORLD_H - 30, ship.y));
  // Engine trail ribbon, sampled for the renderer.
  ship.trail.push({ x: ship.x, y: ship.y, life: 1 });
  if (ship.trail.length > 46) ship.trail.shift();
  for (const p of ship.trail) p.life -= dt * 1.4;
  ship.inNebula = false;
  for (const neb of world.nebulae) {
    if (Math.hypot(ship.x - neb.x, ship.y - neb.y) < neb.r) {
      ship.hull = Math.max(0, ship.hull - dt * 2.4);
      ship.inNebula = true;
      events.push({ type: 'nebula' });
    }
  }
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
        ship.stats.hits += 1;
        events.push({ type: 'hit', x: rock.x, y: rock.y, dmg: Math.round(dmg) });
      }
    }
  }
  for (const shard of world.shards) {
    if (!shard.taken && Math.hypot(ship.x - shard.x, ship.y - shard.y) < shard.r + 20) {
      shard.taken = true;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + SHARD_FUEL);
      ship.stats.shards += 1;
      events.push({ type: 'shard', x: shard.x, y: shard.y });
    }
  }
  for (const beacon of world.beacons) {
    if (!beacon.taken && Math.hypot(ship.x - beacon.x, ship.y - beacon.y) < beacon.r + 22) {
      beacon.taken = true;
      ship.alloys += beacon.alloys;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 8);
      ship.stats.beacons += 1;
      events.push({ type: 'beacon', x: beacon.x, y: beacon.y, alloys: beacon.alloys });
    }
  }
  // The comet drifts across the Reach; intercept it for a fuel top-up.
  const comet = world.comet;
  if (comet) {
    if (comet.caught) {
      comet.respawn -= dt;
      if (comet.respawn <= 0) {
        comet.caught = false;
        comet.x = 200; comet.y = 500 + (ship.y % 1800);
      }
    } else {
      comet.x += comet.vx * dt;
      comet.y += comet.vy * dt;
      if (comet.x > WORLD_W - 120 || comet.y > WORLD_H - 120) {
        comet.x = 200; comet.y = 400 + (comet.y % 1600);
      }
      if (Math.hypot(ship.x - comet.x, ship.y - comet.y) < comet.r + 24) {
        comet.caught = true;
        comet.respawn = 75;
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + 20);
        ship.stats.comets += 1;
        events.push({ type: 'comet', x: comet.x, y: comet.y });
      }
    }
  }
  if (ship.surveying) {
    const site = ship.surveying;
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d > site.radius + 130 || speedOf(ship) > 150) {
      ship.surveying = null; ship.surveyProgress = 0; ship.surveyAnchor = null;
      events.push({ type: 'survey-abort', site });
    } else {
      ship.surveyProgress += dt / SURVEY_TIME;
      // Station-keeping: the survey rig holds the ship on its anchor
      if (!ship.surveyAnchor) ship.surveyAnchor = { x: ship.x, y: ship.y };
      ship.vx += (ship.surveyAnchor.x - ship.x) * 2.4 * dt;
      ship.vy += (ship.surveyAnchor.y - ship.y) * 2.4 * dt;
      ship.vx *= Math.pow(0.12, dt); ship.vy *= Math.pow(0.12, dt);
      const tick = Math.floor(ship.surveyProgress * 5);
      if (tick > ship.surveyTick) { ship.surveyTick = tick; events.push({ type: 'survey-tick', step: tick }); }
      if (ship.surveyProgress >= 1) {
        const payout = payoutWithNerve(contract, site, ship.streak + 1, ship);
        site.surveyed = true;
        ship.streak += 1;
        ship.bestStreak = Math.max(ship.bestStreak, ship.streak);
        const dataGain = payout.data;
        if (payout.nerve) { ship.stats.nerveSurveys += 1; ship.stats.nerveBonusData += dataGain - payout.base; }
        if (world.flare > 0) ship.stats.flareSurveys += 1;
        ship.data += dataGain;
        ship.alloys += site.alloys;
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + site.fuel);
        ship.surveying = null; ship.surveyProgress = 0; ship.surveyTick = 0; ship.surveyAnchor = null;
        events.push({ type: 'surveyed', site, dataGain, nerve: payout.nerve, flare: world.flare > 0 });
      }
    }
  }
}
export function runScan(ship, world) {
  if (ship.scanCooldown > 0) return null;
  ship.scanCooldown = SCAN_COOLDOWN;
  ship.scanPulse = { x: ship.x, y: ship.y, r: 40 };
  ship.stats.scans += 1;
  const found = [];
  for (const site of world.sites) {
    if (!site.revealed && Math.hypot(ship.x - site.x, ship.y - site.y) < scanRadiusOf(ship)) {
      site.revealed = true;
      found.push(site);
    }
  }
  return found;
}
export function applyBoon(ship, site, world) {
  if (!site.boon) return null;
  if (site.boon.id === 'plating') {
    ship.maxHull += 20;
    ship.hull = Math.min(ship.maxHull, ship.hull + 20);
  } else if (site.boon.id === 'deepscan') {
    ship.deepScan = 90;
  } else if (site.boon.id === 'starlight') {
    ship.starlight = true;
  } else if (site.boon.id === 'sails') {
    ship.sails = true;
  } else if (site.boon.id === 'chartkey') {
    for (const s of world.sites) s.revealed = true;
  }
  return site.boon;
}
export function dockAtPort(ship) {
  ship.fuel = ship.maxFuel;
  ship.hull = ship.maxHull;
  ship.vx = 0; ship.vy = 0;
  ship.docked = true;
  ship.dockCount += 1;
  const lostStreak = ship.streak;
  ship.streak = 0;
  return lostStreak;
}
export function scoreOf(ship, surveyed, elapsed, sectorBonus, contract) {
  const base = ship.data * 12 + ship.alloys * 6 + surveyed * 120 + ship.hull + ship.fuel - elapsed * contract.timeBonus;
  return Math.max(0, Math.round(base + sectorBonus));
}
// The end screen shows its working: every point traced to a choice.
// extras carries the late-game bonuses (clean finish, nerve data value).
export function scoreBreakdown(ship, surveyed, elapsed, sectorBonus, contract, win, extras = {}) {
  const nerveData = extras.nerveBonusData || 0;
  const lines = [
    ['SURVEY DATA', (ship.data - nerveData) * 12],
    ['ALLOYS BANKED', ship.alloys * 6],
    ['SITES CHARTED', surveyed * 120],
    ['SECTOR BONUSES', sectorBonus],
    ['SHIP BROUGHT HOME', Math.round(ship.hull + ship.fuel)],
    ['TIME', -Math.round(elapsed * contract.timeBonus)],
  ];
  if (nerveData) lines.push(['NERVE BONUS DATA', nerveData * 12]);
  if (win) lines.push(['CHART COMPLETE', 500]);
  if (win && contract.noDockBonus && ship.dockCount === 0) lines.push(['NO-DOCK FINISH', 400]);
  if (win && extras.cleanFinish) lines.push(['CLEAN FINISH', 200]);
  return lines;
}
export function gradeOf(ship, surveyed, total, elapsed, win, contract) {
  if (!win) {
    if (surveyed >= 10) return { grade: 'C', rank: 'Chartmaker, Second Class' };
    if (surveyed >= 6) return { grade: 'D', rank: 'Apprentice Cartographer' };
    return { grade: 'E', rank: 'Cadet of the Reach' };
  }
  let style = ship.hull + ship.fuel + ship.bestStreak * 12 - elapsed * 0.12;
  if (contract.noDockBonus && ship.dockCount === 0) style += 45;
  if (style >= 155) return { grade: 'S', rank: 'Master Cartographer' };
  if (style >= 108) return { grade: 'A', rank: 'Senior Cartographer' };
  if (style >= 62) return { grade: 'B', rank: 'Cartographer, First Class' };
  return { grade: 'C', rank: 'Chartmaker, Second Class' };
}
