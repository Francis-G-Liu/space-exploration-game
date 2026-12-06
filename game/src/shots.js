// shots.js — deterministic screenshot scenes (?shot=cover|chart|discovery|end).
// Each scene stages a real moment of play so screenshots show the game itself.
// One job: pose the game for its portraits.

import { burst, ping, surveyMote } from './fx.js';
import { nearestObjective } from './world.js';
import { dataPayout } from './routes.js';

export function applyShot(shot, api) {
  const { state, log, surveySiteInstant, endGame, drawChartNow, hud, fx, pickContract } = api;
  const world = state.world, ship = state.ship;
  const byKind = (kind) => world.sites.find((s) => s.kind === kind);
  const ruins = byKind('Ancient Ruins');
  const verdant = byKind('Verdant World');
  const iceGiant = byKind('Ice Giant');
  const ocean = byKind('Ocean World');
  const garden = byKind('Garden Moon');
  const crystal = byKind('Crystal Field');
  const hollow = byKind('Hollow Star');

  function stageProgress() {
    // A mid-survey pilot on the Streak Runner contract: the whole Inner
    // Shoals charted (sector bonus banked), a streak running, the wind
    // lanes and reserve forecast doing their work. First survey lands at
    // 0:41 — inside the opening minute, as the game promises.
    pickContract('streak');
    if (state.logEntries[0]) state.logEntries[0] = state.logEntries[0].replace('SURVEYOR', 'STREAK RUNNER');
    state.elapsed = 41;
    surveySiteInstant(verdant);
    state.elapsed = 96;
    surveySiteInstant(garden);
    state.elapsed = 168;
    surveySiteInstant(iceGiant);
    state.elapsed = 244;
    surveySiteInstant(crystal);
    state.elapsed = 318;
    surveySiteInstant(ocean);
    for (const s of world.sites.slice(0, 9)) s.revealed = true;
    ship.fuel = 61; ship.hull = 88;
    ship.stats.laneTime = 31; ship.stats.slingshots = 2; ship.stats.shards = 2;
    state.elapsed = 356;
    log('Long-range scan: <b>3 new contacts</b> — the Reach opens up.');
    log('Solar-wind lane caught: <b>free push, tanks untouched</b>.');
    state.coachStep = 5; hud.updateCoach(5);
  }

  if (shot === 'cover') {
    stageProgress();
    // The climax frame: mid-survey at the ruins with the beam sweeping,
    // ring at 74%, motes spiralling in, a scan echo blooming, the next
    // course set and the streak banner lit.
    ship.x = ruins.x - ruins.radius - 60;
    ship.y = ruins.y + 28;
    ship.angle = 0.3; ship.vx = 0; ship.vy = 0;
    ship.surveying = ruins; ship.surveyProgress = 0.74;
    ship.thrustLevel = 0.55;
    ship.scanPulse = { x: ship.x, y: ship.y, r: 560 };
    ship.scanCooldown = 1.2;
    ship.trail = Array.from({ length: 24 }, (_, i) => ({
      x: ship.x - 260 + i * 11, y: ship.y + 90 - i * 3.4, life: 0.25 + i / 32,
    }));
    const next = byKind('Derelict Ark');
    next.revealed = true;
    ship.course = { x: next.x, y: next.y };
    state.cam.x = ship.x + 140; state.cam.y = ship.y - 70;
    state.cam.zoom = 0.92;
    burst(fx, ruins.x, ruins.y, 26, '242,193,78', 190, 1.4, 3);
    ping(fx, next.x, next.y, '242,193,78');
    world.comet.x = ruins.x + 120; world.comet.y = ruins.y + 330;
    world.comet.caught = false;
    const holdX = ship.x, holdY = ship.y;
    // The Inner Shoals stamp from stageProgress is the cover's headline:
    // re-assert it every held frame so the portrait catches the flight's
    // loudest moment — sector banked, beam sweeping, streak lit.
    hud.showStamp('SECTOR COMPLETE', 'INNER SHOALS CHARTED · +150');
    state.shotHold = () => {
      ship.x = holdX; ship.y = holdY; ship.vx = 0; ship.vy = 0;
      ship.surveying = ruins; ship.surveyProgress = 0.74;
      ship.scanPulse = { x: ship.x, y: ship.y, r: 560 };
      ship.scanCooldown = 1.2;
      ship.thrustLevel = 0.55;
      surveyMote(fx, ruins, ship);
      surveyMote(fx, ruins, ship);
      hud.showStamp('SECTOR COMPLETE', 'INNER SHOALS CHARTED · +150');
    };
    hud.setPrompt(`Surveying ${ruins.name}… 74%`);
  } else if (shot === 'chart') {
    stageProgress();
    // Late game: ten of thirteen charted, two sectors complete, the
    // numbered route and sector rings tell the story.
    const order = ['Ancient Ruins', 'Ember World', 'Derelict Ark', 'Silent Beacon', 'Shard Planet'];
    let t = 398;
    for (const kind of order) { state.elapsed = t; t += 66; surveySiteInstant(byKind(kind)); }
    ship.fuel = 47; ship.hull = 79;
    state.elapsed = 812;
    ship.x = ruins.x + 160; ship.y = ruins.y - 95;
    state.cam.x = ship.x; state.cam.y = ship.y;
    drawChartNow();
    const total = world.sites.filter((s) => !s.home).length;
    const surveyed = world.sites.filter((s) => !s.home && s.surveyed).length;
    hud.showChart(surveyed, total, nearestObjective(world, ship));
  } else if (shot === 'discovery') {
    stageProgress();
    // The Hollow Star: the Outer Dark's strangest prize, just surveyed,
    // the Chart Key in hand and the last contacts lit.
    state.elapsed = 470;
    surveySiteInstant(ruins);
    state.elapsed = 588;
    const nextSite = surveySiteInstant(hollow);
    ship.x = hollow.x - hollow.radius - 56;
    ship.y = hollow.y + 20;
    ship.angle = 0.2;
    state.cam.x = ship.x + 430; state.cam.y = ship.y + 30;
    state.cam.zoom = 0.94;
    burst(fx, hollow.x, hollow.y, 52, '200,180,255', 240, 1.6, 3.2);
    burst(fx, ship.x, ship.y, 24, '79,227,193', 170, 1.2, 2.8);
    hud.setPrompt('');
    const total = world.sites.filter((s) => !s.home).length;
    const surveyed = world.sites.filter((s) => !s.home && s.surveyed).length;
    const dataGain = dataPayout(state.contract, hollow, ship.streak);
    hud.showDiscovery(hollow, { surveyed, total, dataGain, boon: hollow.boon, nextSite, sectorDone: null });
    state.mode = 'discovery';
  } else if (shot === 'end') {
    pickContract('streak');
    if (state.logEntries[0]) state.logEntries[0] = state.logEntries[0].replace('SURVEYOR', 'STREAK RUNNER');
    let t = 41;
    for (const s of world.sites) if (!s.home) { state.elapsed = t; t += 52; surveySiteInstant(s); }
    ship.fuel = 43; ship.hull = 85;
    ship.stats.laneTime = 42; ship.stats.slingshots = 3; ship.stats.comets = 1; ship.stats.beacons = 4;
    state.elapsed = 689;
    state.cam.x = ship.x; state.cam.y = ship.y;
    endGame(true, 'The Reach is charted', 'Every site surveyed, every light named, all three sectors stamped complete — flown without docking once. The Meridian Survey Service files your chart under MASTER, and the Far Lantern still burns for the next cartographer.');
  }
}
