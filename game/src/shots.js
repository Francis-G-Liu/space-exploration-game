// Deterministic screenshot staging (?shot=cover|flight|scan|end).
// Each scene builds a real mid-expedition state through the same survey
// and flight code the player uses, then holds a rich frame: cover shows
// the chart, ship, range ring, mission chain, resources and log at once.

import { siteById } from './sites.js';
import { surveySite, scanSite } from './survey.js';
import { startFlight } from './flight.js';
import { pushLog } from './state.js';
import * as hud from './hud.js';

export function stageShot(name, state, rng, refresh) {
  if (name === 'cover') stageCover(state, refresh);
  else if (name === 'flight') stageFlight(state, rng, refresh);
  else if (name === 'scan') stageScan(state, refresh);
  else if (name === 'end') stageEnd(state, refresh);
}

function stageCover(state, refresh) {
  state.mode = 'chart';
  state.sol = 9;
  state.fuel = 38; state.hull = 84; state.probes = 4; state.credits = 164; state.samples = 3;
  state.hereId = 'vesper';
  state.selectedId = 'glassfall';
  state.plottedId = 'glassfall';
  for (const id of ['vesper', 'hollow', 'pale-anvil']) surveySite(state, siteById(id));
  state.fuel = 38; state.hull = 84; state.samples = 3; state.credits = 164;
  scanSite(state, siteById('glassfall'));
  pushLog(state, 'Course plotted: Vesper Prime → Glassfall. The beacon is the charter.', 'mission');
  hud.showBriefing(state, () => {});
  hud.showSiteCard(state, siteById('glassfall'), noopHandlers);
  refresh();
}

function stageFlight(state, rng, refresh) {
  state.mode = 'chart';
  state.sol = 12;
  state.fuel = 57; state.hull = 76; state.probes = 4; state.credits = 164;
  state.hereId = 'vesper';
  for (const id of ['vesper', 'hollow', 'pale-anvil']) surveySite(state, siteById(id));
  state.fuel = 57; state.hull = 76;
  const target = siteById('glassfall');
  startFlight(state, target, rng);
  const ship = state.flight.ship;
  ship.x = 430; ship.y = 300; ship.vx = 150; ship.vy = -34; ship.angle = -0.22; ship.thrust = 1;
  for (let i = 0; i < 40; i++) state.flight.trail.push({ x: 430 - i * 6, y: 300 + i * 1.4 });
  hud.showFlightBanner(target.name);
  hud.hideBriefing();
  hud.hideSiteCard();
  refresh();
}

function stageScan(state, refresh) {
  state.mode = 'chart';
  state.sol = 14;
  state.fuel = 49; state.hull = 71; state.probes = 3; state.credits = 188; state.samples = 5;
  state.hereId = 'glassfall';
  state.selectedId = 'glassfall';
  for (const id of ['vesper', 'hollow', 'pale-anvil']) surveySite(state, siteById(id));
  state.fuel = 49; state.hull = 71; state.samples = 5; state.credits = 188;
  scanSite(state, siteById('glassfall'));
  surveySite(state, siteById('glassfall'));
  state.fuel = 49; state.hull = 71;
  hud.hideBriefing();
  hud.showSiteCard(state, siteById('glassfall'), noopHandlers);
  hud.showScanMeter(1);
  refresh();
}

function stageEnd(state, refresh) {
  state.mode = 'debrief';
  state.sol = 31;
  state.fuel = 22; state.hull = 58; state.probes = 2; state.credits = 412; state.samples = 0;
  state.hereId = 'heart';
  for (const id of ['vesper', 'hollow', 'pale-anvil', 'glassfall', 'sable', 'orchard', 'ember', 'rest', 'teeth', 'comet', 'listening', 'heart']) {
    surveySite(state, siteById(id));
  }
  state.fuel = 22; state.hull = 58; state.credits = 412; state.samples = 0; state.sol = 31;
  state.outcome = 'win';
  hud.hideBriefing();
  hud.hideSiteCard();
  hud.showDebrief(state, () => {});
  refresh();
}

const noopHandlers = { onPlot: () => {}, onScan: () => {}, onSurvey: () => {} };
