// shots.js — deterministic screenshot scenes (?shot=cover|chart|discovery|end).
// Each scene stages a real moment of play so screenshots show the game itself.
// One job: pose the game for its portraits.

import { burst, ping, surveyMote } from './fx.js';
import { nearestObjective } from './world.js';

export function applyShot(shot, api) {
  const { state, log, surveySiteInstant, endGame, drawChartNow, hud, fx } = api;
  const world = state.world, ship = state.ship;
  const byKind = (kind) => world.sites.find((s) => s.kind === kind);
  const ruins = byKind('Ancient Ruins');
  const verdant = byKind('Verdant World');
  const iceGiant = byKind('Ice Giant');
  const ocean = byKind('Ocean World');
  const lantern = byKind('Far Lantern');

  function stageProgress() {
    // A mid-survey pilot: three sites charted, a streak running,
    // more contacts revealed by triangulation.
    state.elapsed = 96;
    surveySiteInstant(verdant);
    state.elapsed = 151;
    surveySiteInstant(iceGiant);
    state.elapsed = 214;
    surveySiteInstant(ocean);
    for (const s of world.sites.slice(0, 8)) s.revealed = true;
    ship.fuel = 58; ship.hull = 86;
    state.elapsed = 247;
    log('Long-range scan: <b>3 new contacts</b> — the Reach opens up.');
    log('Ice shard harvested: <b>+16 fuel</b>.');
    state.coachStep = 4; hud.updateCoach(4);
  }

  if (shot === 'cover') {
    stageProgress();
    // The climax frame: mid-survey at the ruins, ring at 72%, motes
    // spiralling in, a scan echo still blooming, course set onward.
    ship.x = ruins.x - ruins.radius - 58;
    ship.y = ruins.y + 26;
    ship.angle = 0.3; ship.vx = 0; ship.vy = 0;
    ship.surveying = ruins; ship.surveyProgress = 0.72;
    ship.thrustLevel = 0.55;
    ship.scanPulse = { x: ship.x, y: ship.y, r: 540 };
    ship.scanCooldown = 1.8;
    const next = byKind('Derelict Ark');
    next.revealed = true;
    ship.course = { x: next.x, y: next.y };
    state.cam.x = ship.x + 130; state.cam.y = ship.y - 10;
    state.cam.zoom = 0.94;
    burst(fx, ruins.x, ruins.y, 26, '242,193,78', 190, 1.4, 3);
    ping(fx, next.x, next.y, '242,193,78');
    const holdX = ship.x, holdY = ship.y;
    state.shotHold = () => {
      ship.x = holdX; ship.y = holdY; ship.vx = 0; ship.vy = 0;
      ship.surveying = ruins; ship.surveyProgress = 0.72;
      ship.scanPulse = { x: ship.x, y: ship.y, r: 540 };
      ship.scanCooldown = 1.8;
      ship.thrustLevel = 0.55;
      surveyMote(fx, ruins, ship);
      surveyMote(fx, ruins, ship);
    };
    hud.setPrompt(`Surveying ${ruins.name}… 72%`);
  } else if (shot === 'chart') {
    stageProgress();
    // Late game: nine of eleven charted, the numbered route tells the story.
    const order = ['Ancient Ruins', 'Crystal Field', 'Ember World', 'Silent Beacon', 'Garden Moon', 'Shard Planet'];
    let t = 290;
    for (const kind of order) { state.elapsed = t; t += 64; surveySiteInstant(byKind(kind)); }
    ship.fuel = 44; ship.hull = 78;
    state.elapsed = 688;
    ship.x = ruins.x + 150; ship.y = ruins.y - 90;
    state.cam.x = ship.x; state.cam.y = ship.y;
    drawChartNow();
    const total = world.sites.filter((s) => !s.home).length;
    const surveyed = world.sites.filter((s) => !s.home && s.surveyed).length;
    hud.showChart(surveyed, total, nearestObjective(world, ship));
  } else if (shot === 'discovery') {
    stageProgress();
    // The Far Lantern: the farthest light, just surveyed, boon in hand.
    state.elapsed = 402;
    surveySiteInstant(ruins);
    state.elapsed = 519;
    const nextSite = surveySiteInstant(lantern);
    ship.x = lantern.x - lantern.radius - 52;
    ship.y = lantern.y + 18;
    ship.angle = 0.2;
    // Frame the lantern planet left of the discovery card.
    state.cam.x = ship.x + 420; state.cam.y = ship.y + 30;
    state.cam.zoom = 0.96;
    burst(fx, lantern.x, lantern.y, 50, '242,193,78', 240, 1.6, 3.2);
    burst(fx, ship.x, ship.y, 24, '79,227,193', 170, 1.2, 2.8);
    hud.setPrompt('');
    const total = world.sites.filter((s) => !s.home).length;
    const surveyed = world.sites.filter((s) => !s.home && s.surveyed).length;
    const dataGain = Math.round(lantern.data * (1 + 0.25 * Math.min(4, ship.streak - 1)));
    hud.showDiscovery(lantern, { surveyed, total, dataGain, boon: lantern.boon, nextSite });
    state.mode = 'discovery';
  } else if (shot === 'end') {
    let t = 84;
    for (const s of world.sites) if (!s.home) { state.elapsed = t; t += 62; surveySiteInstant(s); }
    ship.fuel = 41; ship.hull = 84;
    state.elapsed = 706;
    state.cam.x = ship.x; state.cam.y = ship.y;
    endGame(true, 'The Reach is charted', 'Every site surveyed, every light named. The Meridian Survey Service stamps your chart COMPLETE — and somewhere out there, the Far Lantern still burns for the next cartographer.');
  }
}
