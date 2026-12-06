// VOIDFARER boot and expedition flow: chart planning, plotted jumps,
// thrust-and-drift flight, scans, surveys, events and the debrief.
// The canvas draws the world; hud.js draws the expedition around it.

import { createRunState, pushLog, clampResources, isStranded, MAX_SOL } from './state.js';
import { siteById, jumpFuelCost, sectorUnlocked } from './sites.js';
import { drawChart, pickSiteAt } from './chart.js';
import { startFlight, updateFlight, drawFlight } from './flight.js';
import { scanSite, surveySite, useDepot } from './survey.js';
import { rollEvent, applyEventChoice } from './events.js';
import { createInput } from './input.js';
import { makeStarfield, drawStarfield, drawNebula, drawScanRing } from './render.js';
import { playScanPing, playDiscovery, playAlarm, playClick, setThrustHum } from './audio.js';
import { stageShot } from './shots.js';
import * as hud from './hud.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261204);
const rng = mulberry32(seed);
const stars = makeStarfield(240, rng);

let state = createRunState(seed);
let scanAnim = null; // { site, t }
let lastTime = performance.now();

const input = createInput(canvas);
input.onChartPick = (x, y) => {
  if (state.mode !== 'chart') return;
  const site = pickSiteAt(x, y);
  if (site) selectSite(site);
};

// Keyboard chart navigation: Tab cycles sites, Enter plots/launches.
window.addEventListener('keydown', (e) => {
  if (state.mode !== 'chart') return;
  if (e.key === 'Tab') {
    e.preventDefault();
    const ids = ['cinder', 'vesper', 'mothlight', 'hollow', 'glassfall', 'pale-anvil',
      'sable', 'orchard', 'widow', 'ember', 'threnody', 'rest',
      'teeth', 'comet', 'wager', 'listening', 'heart'];
    const next = ids[(ids.indexOf(state.selectedId) + 1) % ids.length];
    selectSite(siteById(next));
  } else if (e.key === 'Enter' && state.selectedId !== state.hereId) {
    siteHandlers.onPlot(siteById(state.selectedId));
  }
});

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function refresh() {
  hud.renderHud(state);
}

function selectSite(site) {
  state.selectedId = site.id;
  playClick();
  hud.showSiteCard(state, site, siteHandlers);
  refresh();
}

const siteHandlers = {
  onPlot(site) {
    if (state.plottedId === site.id) {
      launchJump(site);
      return;
    }
    state.plottedId = site.id;
    const from = siteById(state.hereId);
    pushLog(state, `Course plotted: ${from.name} → ${site.name} (${jumpFuelCost(from, site, Boolean(state.flags.engine))} fuel).`, '');
    hud.showSiteCard(state, site, siteHandlers);
    refresh();
  },
  onScan(site) {
    if (scanAnim) return;
    scanAnim = { site, t: 0 };
    playScanPing();
  },
  onSurvey(site) {
    if (site.type === 'station') {
      useDepot(state, site);
      if (!state.surveyed.has(site.id)) surveySite(state, site);
      playDiscovery();
    } else {
      const result = surveySite(state, site);
      if (result.ok) {
        playDiscovery();
        hud.announce(result.find);
      } else {
        pushLog(state, result.reason, 'warn');
      }
    }
    hud.showSiteCard(state, site, siteHandlers);
    refresh();
    checkRunEnd();
  },
};

function launchJump(target) {
  const from = siteById(state.hereId);
  const cost = jumpFuelCost(from, target, Boolean(state.flags.engine));
  if (cost > state.fuel) {
    pushLog(state, `Not enough fuel for ${target.name}: needs ${cost}, have ${state.fuel}.`, 'warn');
    refresh();
    return;
  }
  if (!sectorUnlocked(target.sector, state.flags)) {
    pushLog(state, `${target.name} is in a locked sector.`, 'warn');
    refresh();
    return;
  }
  state.fuel -= cost;
  state.sol += 1;
  state.plottedId = null;
  clampResources(state);
  pushLog(state, `Jumped ${from.name} → ${target.name} (−${cost} fuel, sol ${state.sol}).`, '');
  hud.hideSiteCard();
  hud.hideBriefing();
  startFlight(state, target, rng);
  hud.showFlightBanner(target.name);
  refresh();
}

function arriveAtTarget() {
  const target = siteById(state.flight.targetId);
  state.hereId = target.id;
  state.visited.add(target.id);
  state.selectedId = target.id;
  state.flight = null;
  state.mode = 'chart';
  setThrustHum(false);
  hud.hideFlightBanner();
  pushLog(state, `Arrived at ${target.name}.`, '');
  hud.showSiteCard(state, target, siteHandlers);
  refresh();
  if (checkRunEnd()) return;
  const event = rollEvent(rng);
  if (event) {
    state.mode = 'event';
    state.pendingEvent = event;
    playAlarm();
    hud.showEvent(state, event, (choiceIndex) => {
      applyEventChoice(state, event, choiceIndex);
      state.mode = 'chart';
      state.pendingEvent = null;
      hud.showSiteCard(state, target, siteHandlers);
      refresh();
      checkRunEnd();
    });
  }
}

function checkRunEnd() {
  if (state.mode === 'debrief') return true;
  let outcome = null;
  if (state.flags.heart) outcome = 'win';
  else if (state.hull <= 0) outcome = 'hull';
  else if (isStranded(state)) outcome = 'stranded';
  else if (state.sol > MAX_SOL) outcome = 'time';
  if (!outcome) return false;
  state.outcome = outcome;
  state.mode = 'debrief';
  setThrustHum(false);
  hud.hideFlightBanner();
  hud.hideSiteCard();
  hud.hideBriefing();
  hud.showDebrief(state, restartRun);
  refresh();
  return true;
}

function restartRun() {
  state = createRunState(seed + Math.floor(rng() * 100000));
  scanAnim = null;
  hud.hideDebrief();
  pushLog(state, 'Charter signed at Cinder Anchorage. The Reach is open.', 'mission');
  hud.showBriefing(state, beginExpedition);
  refresh();
}

function beginExpedition() {
  state.mode = 'chart';
  hud.hideBriefing();
  pushLog(state, 'Expedition launched. First charter step: survey 3 Inner Reach sites.', 'mission');
  selectSite(siteById('vesper'));
  refresh();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  ctx.fillStyle = '#04070f';
  ctx.fillRect(0, 0, 1280, 720);
  drawNebula(ctx, time);

  if (state.mode === 'flight' && state.flight) {
    const result = updateFlight(state, input, dt);
    setThrustHum(state.flight.ship.thrust > 0.1);
    if (result === 'hit') {
      state.hull -= 9;
      clampResources(state);
      playAlarm();
      pushLog(state, 'Rock strike! Hull −9. Momentum is not your friend today.', 'warn');
      refresh();
      if (checkRunEnd()) { /* debrief shown */ }
    } else if (result === 'arrived') {
      arriveAtTarget();
    }
    if (state.flight) drawFlight(ctx, state, stars, time);
  } else {
    drawStarfield(ctx, stars, time);
    drawChart(ctx, state, time);
  }

  if (scanAnim) {
    scanAnim.t += dt / 1.1;
    const site = scanAnim.site;
    drawScanRing(ctx, site.x, site.y, 14 + scanAnim.t * 90, Math.max(0, 1 - scanAnim.t));
    hud.showScanMeter(Math.min(1, scanAnim.t));
    if (scanAnim.t >= 1) {
      const result = scanSite(state, site);
      if (!result.ok) pushLog(state, result.reason, 'warn');
      scanAnim = null;
      hud.showSiteCard(state, site, siteHandlers);
      refresh();
    }
  }

  requestAnimationFrame(frame);
}

// ---- boot ----
pushLog(state, 'Charter signed at Cinder Anchorage. The Reach is open.', 'mission');
hud.showBriefing(state, beginExpedition);
refresh();

const shotName = params.get('shot');
if (shotName) {
  stageShot(shotName, state, rng, refresh);
  // Hold the staged frame steady for the camera.
  state.mode = shotName === 'flight' ? 'flight' : state.mode;
}

requestAnimationFrame(frame);

// Test hooks: let the playtest drive the real flow.
window.__voidfarer = {
  get state() { return state; },
  selectSite, launchJump, siteHandlers, beginExpedition,
};
