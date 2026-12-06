// ship.js — the survey ship: thrust and drift, tanks and hull, the
// scanner, the two-second survey hold, streaks, boons, wind lanes and
// gravity slingshots. Physics only; main.js owns the rules around it.
import { MAP_W, MAP_H, lanePushAt } from './world.js';
import { payoutFor } from './routes.js';

export const SCAN_REACH = 1350;
export const SCAN_RECHARGE = 3;
export const SURVEY_HOLD = 2.0;
export const SURVEY_SPEED_CAP = 150;
export const SHARD_FUEL = 16;

export function freshShip(home, contract) {
  return {
    x: home.x, y: home.y - home.radius - 130,
    vx: 0, vy: 0, angle: -Math.PI / 2, bank: 0,
    fuel: contract.fuel, maxFuel: 100, hull: 100, maxHull: 100,
    alloys: 0, data: 0,
    thrustLevel: 0, scanCooldown: 0, scanPulse: null,
    surveying: null, surveyProgress: 0, surveyTick: 0, surveyAnchor: null,
    course: null, dockCount: 0, invuln: 0,
    streak: 0, bestStreak: 0,
    deepScan: 0, starlight: false, sails: false,
    inNebula: false, inLane: false, slingCooldown: 0,
    trail: [],
    record: {
      slingshots: 0, laneTime: 0, shards: 0, beacons: 0, comets: 0,
      hits: 0, scans: 0, firstSurveyAt: null, nerveSurveys: 0,
      flareSurveys: 0, nerveBonusData: 0, arrivals: 0,
    },
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function scanReachOf(ship) {
  return ship.deepScan > 0 ? SCAN_REACH * 1.5 : SCAN_REACH;
}

// The site whose orbit ring the ship currently sits inside, if any.
export function ringSite(ship, world) {
  for (const site of world.sites) {
    if (Math.hypot(ship.x - site.x, ship.y - site.y) < site.radius + 95) return site;
  }
  return null;
}

export function stepShip(ship, world, thrust, boost, dt, events, contract) {
  ship.scanCooldown = Math.max(0, ship.scanCooldown - dt);
  ship.invuln = Math.max(0, ship.invuln - dt);
  ship.deepScan = Math.max(0, ship.deepScan - dt);
  ship.slingCooldown = Math.max(0, ship.slingCooldown - dt);
  if (ship.scanPulse) {
    ship.scanPulse.r += dt * 1100;
    if (ship.scanPulse.r > scanReachOf(ship)) ship.scanPulse = null;
  }

  // Autopilot: steer for the clicked marker, easing off as it nears.
  // Any manual thrust takes the helm back instantly.
  let tx = thrust.x;
  let ty = thrust.y;
  if (ship.course && tx === 0 && ty === 0) {
    const dx = ship.course.x - ship.x;
    const dy = ship.course.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 60) {
      ship.course = null;
      ship.record.arrivals += 1;
      events.push({ type: 'arrived' });
    } else {
      const want = Math.min(320, d * 0.95);
      const wx = (dx / d) * want - ship.vx;
      const wy = (dy / d) * want - ship.vy;
      const wl = Math.hypot(wx, wy);
      if (wl > 12) { tx = wx / wl; ty = wy / wl; }
    }
  } else if (tx !== 0 || ty !== 0) {
    ship.course = null;
  }

  const burning = (tx !== 0 || ty !== 0) && ship.fuel > 0;
  ship.thrustLevel = burning ? (boost ? 1 : 0.55) : 0;
  if (burning) {
    const accel = boost ? 380 : 215;
    ship.vx += tx * accel * dt;
    ship.vy += ty * accel * dt;
    const burn = boost ? (ship.starlight ? 2.3 : 4.6) : 1.7;
    ship.fuel = Math.max(0, ship.fuel - dt * burn);
    ship.angle = Math.atan2(ty, tx);
  } else if (speedOf(ship) > 8) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  // Banking: the hull leans into a turn so drift reads on screen.
  const heading = Math.atan2(ship.vy, ship.vx);
  let lean = Math.sin(heading - ship.angle) * Math.min(1, speedOf(ship) / 260);
  if (!Number.isFinite(lean)) lean = 0;
  ship.bank += (lean * 0.5 - ship.bank) * Math.min(1, dt * 6);

  // Wind lanes push for free; aurora sails double it, a solar flare
  // surges every lane by 60% while it lasts.
  const lane = lanePushAt(world, ship.x, ship.y);
  ship.inLane = !!lane;
  if (lane) {
    ship.record.laneTime += dt;
    const flareMult = world.flare > 0 ? 1.6 : 1;
    const push = lane.lane.strength * lane.falloff * (ship.sails ? 2 : 1) * flareMult;
    ship.vx += lane.fx * push * dt;
    ship.vy += lane.fy * push * dt;
  }

  // Gravity wells: skim a giant tangentially, leave faster than you came.
  for (const site of world.sites) {
    if (!site.gravity) continue;
    const dx = site.x - ship.x;
    const dy = site.y - ship.y;
    const d = Math.hypot(dx, dy);
    const well = site.radius + 240;
    if (d > site.radius + 30 && d < well) {
      const pull = 120 * (1 - d / well);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
      const tangential = Math.abs((ship.vx * -dy + ship.vy * dx) / d);
      if (tangential > 150 && ship.slingCooldown <= 0) {
        ship.slingCooldown = 6;
        ship.record.slingshots += 1;
        events.push({ type: 'sling', site });
      }
    }
  }

  const damp = Math.pow(0.86, dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const sp = speedOf(ship);
  if (sp > 480) { ship.vx *= 480 / sp; ship.vy *= 480 / sp; }
  ship.x = Math.max(30, Math.min(MAP_W - 30, ship.x + ship.vx * dt));
  ship.y = Math.max(30, Math.min(MAP_H - 30, ship.y + ship.vy * dt));

  ship.trail.push({ x: ship.x, y: ship.y, life: 1 });
  if (ship.trail.length > 48) ship.trail.shift();
  for (const p of ship.trail) p.life -= dt * 1.35;

  // Radiation nebulae chew the hull for as long as you glow inside one.
  ship.inNebula = false;
  for (const neb of world.nebulae) {
    if (Math.hypot(ship.x - neb.x, ship.y - neb.y) < neb.r) {
      ship.hull = Math.max(0, ship.hull - dt * 2.4);
      ship.inNebula = true;
      events.push({ type: 'nebula' });
    }
  }

  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.r + 16;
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
        ship.record.hits += 1;
        events.push({ type: 'hit', x: rock.x, y: rock.y, dmg: Math.round(dmg) });
      }
    }
  }

  for (const shard of world.shards) {
    if (!shard.taken && Math.hypot(ship.x - shard.x, ship.y - shard.y) < shard.r + 20) {
      shard.taken = true;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + SHARD_FUEL);
      ship.record.shards += 1;
      events.push({ type: 'shard', x: shard.x, y: shard.y });
    }
  }

  for (const beacon of world.beacons) {
    if (!beacon.taken && Math.hypot(ship.x - beacon.x, ship.y - beacon.y) < beacon.r + 22) {
      beacon.taken = true;
      ship.alloys += beacon.alloys;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 8);
      ship.record.beacons += 1;
      events.push({ type: 'beacon', x: beacon.x, y: beacon.y, alloys: beacon.alloys });
    }
  }

  const comet = world.comet;
  if (comet) {
    if (comet.caught) {
      comet.respawn -= dt;
      if (comet.respawn <= 0) {
        comet.caught = false;
        comet.x = 200;
        comet.y = 500 + (ship.y % 1800);
      }
    } else {
      comet.x += comet.vx * dt;
      comet.y += comet.vy * dt;
      if (comet.x > MAP_W - 120 || comet.y > MAP_H - 120) {
        comet.x = 200;
        comet.y = 400 + (comet.y % 1600);
      }
      if (Math.hypot(ship.x - comet.x, ship.y - comet.y) < comet.r + 24) {
        comet.caught = true;
        comet.respawn = 75;
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + 20);
        ship.record.comets += 1;
        events.push({ type: 'comet', x: comet.x, y: comet.y });
      }
    }
  }

  // The survey hold: stay in the ring, slow, for two seconds. The rig
  // station-keeps so the hold feels deliberate, not fiddly.
  if (ship.surveying) {
    const site = ship.surveying;
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d > site.radius + 130 || speedOf(ship) > SURVEY_SPEED_CAP) {
      ship.surveying = null;
      ship.surveyProgress = 0;
      ship.surveyAnchor = null;
      events.push({ type: 'survey-abort', site });
    } else {
      ship.surveyProgress += dt / SURVEY_HOLD;
      if (!ship.surveyAnchor) ship.surveyAnchor = { x: ship.x, y: ship.y };
      ship.vx += (ship.surveyAnchor.x - ship.x) * 2.4 * dt;
      ship.vy += (ship.surveyAnchor.y - ship.y) * 2.4 * dt;
      ship.vx *= Math.pow(0.12, dt);
      ship.vy *= Math.pow(0.12, dt);
      const tick = Math.floor(ship.surveyProgress * 5);
      if (tick > ship.surveyTick) {
        ship.surveyTick = tick;
        events.push({ type: 'survey-tick', step: tick });
      }
      if (ship.surveyProgress >= 1) {
        const payout = payoutFor(contract, site, ship.streak + 1, ship);
        site.surveyed = true;
        ship.streak += 1;
        ship.bestStreak = Math.max(ship.bestStreak, ship.streak);
        if (payout.nerve) {
          ship.record.nerveSurveys += 1;
          ship.record.nerveBonusData += payout.data - payout.base;
        }
        if (world.flare > 0) ship.record.flareSurveys += 1;
        ship.data += payout.data;
        ship.alloys += site.alloys;
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + site.fuel);
        ship.surveying = null;
        ship.surveyProgress = 0;
        ship.surveyTick = 0;
        ship.surveyAnchor = null;
        events.push({ type: 'surveyed', site, dataGain: payout.data, nerve: payout.nerve, flare: world.flare > 0 });
      }
    }
  }
}

export function fireScan(ship, world) {
  if (ship.scanCooldown > 0) return null;
  ship.scanCooldown = SCAN_RECHARGE;
  ship.scanPulse = { x: ship.x, y: ship.y, r: 40 };
  ship.record.scans += 1;
  const found = [];
  for (const site of world.sites) {
    if (!site.revealed && Math.hypot(ship.x - site.x, ship.y - site.y) < scanReachOf(ship)) {
      site.revealed = true;
      found.push(site);
    }
  }
  return found;
}

export function grantBoon(ship, site, world) {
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

export function dockShip(ship) {
  ship.fuel = ship.maxFuel;
  ship.hull = ship.maxHull;
  ship.vx = 0;
  ship.vy = 0;
  ship.dockCount += 1;
  const banked = ship.streak;
  ship.streak = 0;
  return banked;
}

export function scoreNow(ship, charted, elapsed, sectorBonus, contract) {
  const base = ship.data * 12 + ship.alloys * 6 + charted * 120 + ship.hull + ship.fuel - elapsed * contract.timeRate;
  return Math.max(0, Math.round(base + sectorBonus));
}

// Every point on the end screen traces to a choice the pilot made.
export function scoreLines(ship, charted, elapsed, sectorBonus, contract, win, extras = {}) {
  const nerveData = extras.nerveBonusData || 0;
  const lines = [
    ['SURVEY DATA', (ship.data - nerveData) * 12],
    ['ALLOYS BANKED', ship.alloys * 6],
    ['SITES CHARTED', charted * 120],
    ['SECTOR BONUSES', sectorBonus],
    ['SHIP BROUGHT HOME', Math.round(ship.hull + ship.fuel)],
    ['TIME', -Math.round(elapsed * contract.timeRate)],
  ];
  if (nerveData) lines.push(['NERVE BONUS DATA', nerveData * 12]);
  if (win) lines.push(['CHART COMPLETE', 500]);
  if (win && contract.noDockBonus && ship.dockCount === 0) lines.push(['NO-DOCK FINISH', 400]);
  if (win && extras.cleanFinish) lines.push(['CLEAN FINISH', 200]);
  return lines;
}

export function gradeFlight(ship, charted, total, elapsed, win, contract) {
  if (!win) {
    if (charted >= 10) return { grade: 'C', rank: 'Chartmaker, Second Class' };
    if (charted >= 6) return { grade: 'D', rank: 'Apprentice Cartographer' };
    return { grade: 'E', rank: 'Cadet of the Drift' };
  }
  let style = ship.hull + ship.fuel + ship.bestStreak * 12 - elapsed * 0.12;
  if (contract.noDockBonus && ship.dockCount === 0) style += 45;
  if (style >= 155) return { grade: 'S', rank: 'Master Cartographer' };
  if (style >= 108) return { grade: 'A', rank: 'Senior Cartographer' };
  if (style >= 62) return { grade: 'B', rank: 'Cartographer, First Class' };
  return { grade: 'C', rank: 'Chartmaker, Second Class' };
}
