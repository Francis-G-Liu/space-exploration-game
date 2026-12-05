// main.js — Starlight Cartographer: game state, loop, rules of play.
// One job: run the survey.

import { buildWorld, surveyableCount, WORLD_W, WORLD_H } from './world.js';
import { makeShip, updateShip, runScan, dockAtPort, orbitSite, scoreOf, speedOf } from './ship.js';
import { makeCamera, followCamera, drawScene, drawChart } from './render.js';
import * as hud from './hud.js';
import { initInput, thrustVector, boosting, takeClick, takeWheel } from './input.js';
import * as audio from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const chartCanvas = document.getElementById('chart-canvas');
const chartCtx = chartCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const state = {
  mode: 'start', // start | play | paused | end
  world: null, ship: null, cam: makeCamera(),
  elapsed: 0, time: 0, logEntries: [], nebulaWarned: 0, strandedTimer: 0,
  viewW: 1280, viewH: 720,
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  state.viewW = window.innerWidth; state.viewH = window.innerHeight;
  canvas.width = Math.round(state.viewW * dpr);
  canvas.height = Math.round(state.viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function surveyedCount() { return state.world.sites.filter((s) => !s.home && s.surveyed).length; }

function log(html, kind = '') {
  state.logEntries.push(html);
  hud.addLog(html, kind, state.elapsed);
}

function newSurvey() {
  state.world = buildWorld(seed);
  const home = state.world.sites[0];
  state.ship = makeShip(home);
  state.cam = makeCamera();
  state.cam.x = state.ship.x; state.cam.y = state.ship.y;
  state.elapsed = 0; state.logEntries = []; state.nebulaWarned = 0; state.strandedTimer = 0;
  hud.clearLog();
  hud.hideEnd(); hud.hideDiscovery(); hud.hideChart(); hud.showPaused(false);
}

function startGame() {
  audio.initAudio();
  newSurvey();
  state.mode = 'play';
  hud.hideStart(); hud.showHud();
  log('<b>Survey launched.</b> Chart all 11 sites of the Meridian Reach.', 'gold');
  log('Two contacts already on the chart. Press <b>Space</b> to scan for more.');
  hud.setPrompt('Thrust with WASD — or click to set a course');
}

function surveySiteInstant(site) {
  site.revealed = true; site.surveyed = true;
  state.ship.data += site.data;
  state.ship.alloys += site.alloys;
  state.ship.fuel = Math.min(100, state.ship.fuel + site.fuel);
  log(`<b>${site.name}</b> surveyed — ${site.kind}. +${site.data} data${site.alloys ? `, +${site.alloys} alloys` : ''}${site.fuel ? `, +${site.fuel} fuel` : ''}.`, 'gold');
}

function endGame(win, title, text) {
  state.mode = 'end';
  audio.playEnd(win);
  audio.setThrustLevel(0);
  const surveyed = surveyedCount();
  const score = scoreOf(state.ship, surveyed, state.elapsed) + (win ? 500 : 0);
  hud.showEnd({
    win, title, text,
    stats: [
      ['SITES SURVEYED', `${surveyed}/11`],
      ['DATA', state.ship.data],
      ['ALLOYS', state.ship.alloys],
      ['FUEL LEFT', Math.ceil(state.ship.fuel)],
      ['HULL', Math.ceil(state.ship.hull)],
      ['TIME', hud.formatTime(state.elapsed)],
      ['FINAL SCORE', score],
    ],
    logHtml: state.logEntries.map((h) => `<div class="log-entry">${h}</div>`).join(''),
  });
  hud.setPrompt('');
}

function checkEnd() {
  const ship = state.ship;
  if (surveyedCount() >= surveyableCount(state.world)) {
    log('<b>All 11 sites surveyed.</b> The Meridian Reach is charted.', 'gold');
    endGame(true, 'The Reach is charted', 'Every site surveyed, every light named. The Meridian Survey Service stamps your chart COMPLETE — and somewhere out there, the Far Lantern still burns for the next cartographer.');
    return;
  }
  if (ship.hull <= 0) {
    endGame(false, 'The Cartographer is lost', 'Hull failure in the dark. Your partial chart drifts home on an emergency beacon — the Reach keeps its remaining secrets a little longer.');
    return;
  }
  if (ship.fuel <= 0 && speedOf(ship) < 14) {
    state.strandedTimer += 1 / 60;
    if (state.strandedTimer > 1.2) {
      endGame(false, 'Stranded among the stars', 'The tanks are dry and the ship drifts silent. A rescue tug will come — eventually. Next time, mind the ice shards and the long burns home.');
    }
  } else state.strandedTimer = 0;
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'shard') { audio.playPickup(); log('Ice shard harvested: <b>+18 fuel</b>.'); }
    else if (ev.type === 'hit') { audio.playHit(); log('<b>Asteroid impact!</b> Hull damaged.', 'warn'); }
    else if (ev.type === 'nebula') {
      if (state.time - state.nebulaWarned > 5) { state.nebulaWarned = state.time; log('<b>Radiation nebula:</b> hull is degrading. Leave the glow.', 'warn'); }
    } else if (ev.type === 'survey-abort') {
      log(`Survey of <b>${ev.site.name}</b> aborted — hold position in the orbit ring.`, 'warn');
    } else if (ev.type === 'surveyed') {
      audio.playDiscovery();
      log(`<b>${ev.site.name}</b> surveyed — ${ev.site.kind}. +${ev.site.data} data${ev.site.alloys ? `, +${ev.site.alloys} alloys` : ''}${ev.site.fuel ? `, +${ev.site.fuel} fuel` : ''}.`, 'gold');
      hud.showDiscovery(ev.site);
      state.mode = 'discovery';
    }
  }
}

function doScan() {
  const found = runScan(state.ship, state.world);
  if (!found) return;
  audio.playScan();
  if (found.length) log(`Long-range scan: <b>${found.length} new contact${found.length > 1 ? 's' : ''}</b> — ${found.map((s) => s.name).join(', ')}.`);
  else log('Long-range scan: no new contacts in range. Fly further out.');
}

function doInteract() {
  const ship = state.ship;
  const site = orbitSite(ship, state.world);
  if (!site) return;
  if (site.home) {
    dockAtPort(ship);
    audio.playDock();
    log('<b>Docked at Port Meridian.</b> Fuel and hull restored.', 'gold');
    return;
  }
  if (!site.surveyed && !ship.surveying) {
    if (speedOf(ship) > 150) { hud.setPrompt('Too fast to survey — brake inside the orbit ring'); return; }
    ship.surveying = site; ship.surveyProgress = 0;
    log(`Surveying <b>${site.name}</b>… hold position in the ring.`);
  }
}

function onAction(code) {
  if (state.mode === 'start') {
    if (code === 'Enter' || code === 'Space') startGame();
    return;
  }
  if (state.mode === 'end') {
    if (code === 'KeyR' || code === 'Enter') startGame();
    return;
  }
  if (code === 'KeyR') { startGame(); return; }
  if (code === 'Digit0') { audio.setMuted(!audio.isMuted()); return; }
  if (state.mode === 'discovery') {
    if (code === 'KeyE' || code === 'Enter' || code === 'Escape' || code === 'Space') {
      hud.hideDiscovery(); state.mode = 'play'; checkEnd();
    }
    return;
  }
  if (code === 'KeyP') {
    if (state.mode === 'play') { state.mode = 'paused'; hud.showPaused(true); audio.setThrustLevel(0); }
    else if (state.mode === 'paused') { state.mode = 'play'; hud.showPaused(false); }
    return;
  }
  if (state.mode === 'paused') return;
  if (code === 'KeyM' || code === 'Tab') {
    if (hud.chartOpen()) hud.hideChart();
    else { drawChart(chartCtx, state.world, state.ship); hud.showChart(); }
    return;
  }
  if (code === 'Escape') { hud.hideChart(); return; }
  if (hud.chartOpen()) return;
  if (code === 'Space') doScan();
  if (code === 'KeyE') doInteract();
}

initInput(canvas, onAction);
document.getElementById('launch').addEventListener('click', startGame);
document.getElementById('again').addEventListener('click', startGame);
document.getElementById('discovery-close').addEventListener('click', () => {
  hud.hideDiscovery(); if (state.mode === 'discovery') { state.mode = 'play'; checkEnd(); }
});

function screenToWorld(sx, sy) {
  return {
    x: state.cam.x + (sx - state.viewW / 2) / state.cam.zoom,
    y: state.cam.y + (sy - state.viewH / 2) / state.cam.zoom,
  };
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (!state.world) { newSurvey(); state.cam.x = state.ship.x; state.cam.y = state.ship.y; }

  if (state.mode === 'play') {
    state.elapsed += dt;
    const wheel = takeWheel();
    if (wheel) state.cam.zoom = Math.max(0.55, Math.min(1.7, state.cam.zoom * (wheel > 0 ? 0.88 : 1.14)));
    const click = takeClick();
    if (click && !hud.chartOpen()) {
      const w = screenToWorld(click.x, click.y);
      state.ship.course = { x: Math.max(30, Math.min(WORLD_W - 30, w.x)), y: Math.max(30, Math.min(WORLD_H - 30, w.y)) };
      log('Course set. Autopilot engaged — thrust keys take the helm back.');
    }
    const events = [];
    updateShip(state.ship, state.world, thrustVector(), boosting(), dt, events);
    if (state.shotHold) state.shotHold();
    handleEvents(events);
    audio.setThrustLevel(state.ship.thrustLevel);
    followCamera(state.cam, state.ship, state.viewW, state.viewH, dt);

    // Context prompt
    const site = orbitSite(state.ship, state.world);
    if (state.ship.surveying) hud.setPrompt(`Surveying ${state.ship.surveying.name}… ${Math.floor(state.ship.surveyProgress * 100)}%`);
    else if (site && site.home) hud.setPrompt('Press E to dock — refuel & repair');
    else if (site && !site.surveyed) hud.setPrompt(speedOf(state.ship) > 150 ? `Brake to survey ${site.name}` : `Press E to survey ${site.name}`);
    else if (state.ship.fuel < 20) hud.setPrompt('Fuel low — find ice shards or return to Port Meridian');
    else hud.setPrompt('');

    checkEnd();
  }

  drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, state.time);
  if (state.mode === 'play' || state.mode === 'discovery' || state.mode === 'paused') {
    hud.updateHud(state.ship, surveyedCount(), surveyableCount(state.world), state.elapsed, scoreOf(state.ship, surveyedCount(), state.elapsed));
  }
}
requestAnimationFrame(frame);

// Deterministic screenshot scenes (?shot=cover|chart|discovery|end).
if (shot) {
  startGame();
  applyShot(shot, { state, log, surveySiteInstant, endGame, drawChartNow: () => drawChart(chartCtx, state.world, state.ship), hud });
  hud.updateHud(state.ship, surveyedCount(), surveyableCount(state.world), state.elapsed, scoreOf(state.ship, surveyedCount(), state.elapsed));
  drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, 12);
}

// Debug handle for automated smoke tests.
window.__cartographer = { state, startGame, surveyedCount };
