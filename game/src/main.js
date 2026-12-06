// main.js — Starlight Cartographer: game state, main loop, surveying, chains, events, quests.
// Flow: start screen (attract flight behind) -> launch -> survey 15 sites -> dock home to settle.

import { HOME, SITES, SECTORS, EVENT_TABLE, dist, sectorOf, formatMetres } from './world.js';
import { makeShip, stepShip, shipSpeed, refuel } from './ship.js';
import { makeFx, spawnThrust, burst, surveyRing, floater, kick, stepFx } from './fx.js';
import { makeCamera, drawScene, drawMinimap, drawChart, screenToWorld } from './render.js';
import { updateHud, addLog, clearLog, setPrompt, showBanner, showToast, showSectorStamp, showEventStrip, stepHudTimers, fillEndScreen } from './hud.js';
import { makeInput } from './input.js';
import { initAudio, sndSurvey, sndDiscovery, sndDock, sndEvent, sndPod, sndStranded } from './audio.js';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const chartCanvas = document.getElementById('chart-canvas');

const CHAIN_WINDOW = 30;      // seconds between surveys to keep the chain alive
const SCAN_SECONDS = 1.6;     // hold inside the ring this long to complete a survey
const SCAN_RANGE = 190;       // metres from site centre that count as "inside the ring"
const DOCK_RANGE = 170;

const state = {
  mode: 'start',              // start | playing | ended
  paused: false,
  ship: makeShip(),
  fx: makeFx(),
  cam: makeCamera(),
  surveyed: new Set(),
  target: null,
  questIndex: 0,
  score: 0,
  parts: { scan: 0, chain: 0, sector: 0, event: 0, fuel: 0, time: 0 },
  chain: 1, chainLeft: 0, chainWindow: CHAIN_WINDOW, bestChain: 1,
  elapsed: 0,
  scanProgress: 0,
  nearHome: false, nearTarget: false,
  event: null, eventTimer: 26, wind: null, interference: false, pod: null,
  sectorsDone: new Set(),
  docks: 0, podsTaken: 0, eventsSurvived: 0,
  attractT: 0,
  totalSites: SITES.length,
  playing: false,
};

const input = makeInput(canvas, {
  onCourse(sx, sy) {
    if (state.mode !== 'playing' || state.paused) return;
    const p = screenToWorld(state.cam, canvas.width, canvas.height, sx, sy);
    state.ship.course = p;
  },
  onZoom(f) { state.cam.zoom = Math.max(0.3, Math.min(1.5, state.cam.zoom * f)); },
});

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function pickTarget() {
  // quest chain: nearest unsurveyed site, biased to finish the current sector first
  let best = null, bestScore = Infinity;
  for (const site of SITES) {
    if (state.surveyed.has(site.name)) continue;
    const d = dist(state.ship.x, state.ship.y, site.x, site.y);
    const score = d + site.sector * 500;
    if (score < bestScore) { bestScore = score; best = site; }
  }
  state.target = best;
  state.questIndex = state.surveyed.size;
}

function resetRun() {
  state.ship = makeShip();
  state.fx = makeFx();
  state.surveyed = new Set();
  state.score = 0;
  state.parts = { scan: 0, chain: 0, sector: 0, event: 0, fuel: 0, time: 0 };
  state.chain = 1; state.chainLeft = 0; state.bestChain = 1;
  state.elapsed = 0; state.scanProgress = 0;
  state.event = null; state.eventTimer = 26; state.wind = null; state.interference = false; state.pod = null;
  state.sectorsDone = new Set();
  state.docks = 0; state.podsTaken = 0; state.eventsSurvived = 0;
  state.cam.x = 0; state.cam.y = 0;
  clearLog();
  addLog('Departed <b>Port Meridian</b>. The Drift is uncharted.', 0);
  pickTarget();
}

function launch() {
  initAudio();
  resetRun();
  state.mode = 'playing';
  state.playing = true;
  state.paused = false;
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('end-screen').classList.add('hidden');
  // pre-plot the course to the first ring so the first discovery lands inside a minute
  if (state.target) {
    state.ship.course = { x: state.target.x, y: state.target.y };
    const d = dist(state.ship.x, state.ship.y, state.target.x, state.target.y);
    showBanner('COURSE SET', 'First survey: <b>' + state.target.name + '</b> · ' + formatMetres(d), 4.5);
  }
  addLog('Course plotted to <b>' + (state.target ? state.target.name : 'home') + '</b>.', 0);
}

function stepAttract(dt) {
  // the start screen flies itself: home <-> first site, slow and pretty
  state.attractT += dt;
  const first = SITES[0];
  const leg = Math.floor(state.attractT / 9) % 2 === 0;
  const dest = leg ? first : HOME;
  state.ship.course = { x: dest.x, y: dest.y };
  stepShip(state.ship, { tx: 0, ty: 0, boost: false, brake: false }, dt, null);
  state.ship.fuel = 100;
  state.cam.x += (state.ship.x - state.cam.x) * Math.min(1, dt * 2);
  state.cam.y += (state.ship.y - state.cam.y) * Math.min(1, dt * 2);
  spawnThrust(state.fx, state.ship, dt);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (input.restartPressed) { input.restartPressed = false; if (state.mode !== 'start') launch(); }
  if (input.pausePressed) {
    input.pausePressed = false;
    if (state.mode === 'playing') {
      state.paused = !state.paused;
      document.getElementById('pause-veil').classList.toggle('hidden', !state.paused);
    }
  }
  if (input.chartPressed) {
    input.chartPressed = false;
    const ov = document.getElementById('chart-overlay');
    ov.classList.toggle('hidden');
    if (!ov.classList.contains('hidden')) drawChart(chartCanvas, state);
  }

  if (state.mode === 'start') {
    stepAttract(dt);
    stepFx(state.fx, dt);
  } else if (state.mode === 'playing' && !state.paused) {
    stepPlay(dt);
    stepFx(state.fx, dt);
  }

  drawScene(ctx, state.cam, canvas.width, canvas.height, state, t);
  drawMinimap(minimap, state);
  if (state.mode === 'playing') updateHud(state);
  stepHudTimers(dt);
  input.actionPressed = false;
}
requestAnimationFrame(frame);

document.getElementById('launch-btn').addEventListener('click', launch);
document.getElementById('again-btn').addEventListener('click', launch);
document.getElementById('chart-close').addEventListener('click', () => {
  document.getElementById('chart-overlay').classList.add('hidden');
});

// smoke-test handle: lets automated checks read the run without touching internals
window.__game = state;
window.__launch = launch;

// ---------------- playing ----------------

function stepPlay(dt) {
  const ship = state.ship;
  state.elapsed += dt;

  stepShip(ship, input, dt, state.wind);
  spawnThrust(state.fx, ship, dt);

  // camera follows with a lookahead toward the velocity
  const lookX = ship.x + ship.vx * 0.35, lookY = ship.y + ship.vy * 0.35;
  state.cam.x += (lookX - state.cam.x) * Math.min(1, dt * 3.2);
  state.cam.y += (lookY - state.cam.y) * Math.min(1, dt * 3.2);

  // chain decay
  if (state.chain > 1) {
    state.chainLeft -= dt;
    if (state.chainLeft <= 0) { state.chain = 1; addLog('Chain faded. Survey quickly to rebuild it.', 0); }
  }

  state.nearHome = dist(ship.x, ship.y, HOME.x, HOME.y) < DOCK_RANGE;
  state.nearTarget = !!state.target &&
    dist(ship.x, ship.y, state.target.x, state.target.y) < SCAN_RANGE * (state.interference ? 0.5 : 1);

  stepSurvey(dt);
  stepEvents(dt);
  stepPod(dt);

  // context prompt + E handling
  if (state.nearTarget && state.target && state.scanProgress === 0) {
    setPrompt('Press <b>E</b> to survey ' + state.target.name);
  } else if (state.nearHome) {
    setPrompt(state.surveyed.size === state.totalSites
      ? 'Press <b>E</b> to dock &amp; settle the survey'
      : 'Press <b>E</b> to dock &amp; refuel');
  } else {
    setPrompt(null);
  }

  if (input.actionPressed) {
    if (state.nearTarget && state.scanProgress === 0) startSurvey();
    else if (state.nearHome) dock();
  }

  // stranded: tank empty and barely moving, far from home
  if (ship.fuel <= 0 && shipSpeed(ship) < 14 && !state.nearHome) {
    endRun(false, 'Your tanks ran dry ' + formatMetres(dist(ship.x, ship.y, HOME.x, HOME.y)) +
      ' from Port Meridian. Next time, mind the gold home tick — dock or survey for fuel before it bites.');
  }
}

function startSurvey() {
  state.scanProgress = 0.0001;
  sndSurvey();
}

function stepSurvey(dt) {
  if (state.scanProgress <= 0) return;
  if (!state.nearTarget) { state.scanProgress = 0; return; } // drifted out of the ring
  state.scanProgress += dt / SCAN_SECONDS;
  if (state.scanProgress >= 1) {
    state.scanProgress = 0;
    completeSurvey(state.target);
  }
}

function completeSurvey(site) {
  const sec = sectorOf(site);
  const chainUsed = state.chain;
  const basePts = sec.base;
  const totalPts = basePts * chainUsed;
  state.parts.scan += basePts;
  state.parts.chain += totalPts - basePts;
  state.score += totalPts;
  state.surveyed.add(site.name);

  refuel(state.ship, site.fuel);
  surveyRing(state.fx, site.x, site.y, sec.color);
  burst(state.fx, site.x, site.y, '#ffd75e', 46, 240);
  burst(state.fx, site.x, site.y, sec.color, 30, 160);
  floater(state.fx, site.x, site.y - site.r - 10, '+' + totalPts + (chainUsed > 1 ? ' ×' + chainUsed : ''), '#ffe9a3');
  kick(state.fx, 5);
  sndDiscovery(chainUsed);

  showToast(site.name, '+' + totalPts + ' data' + (chainUsed > 1 ? ' · chain ×' + chainUsed : '') + ' · +' + site.fuel + ' fuel', site.note);
  addLog('<b>' + site.name + '</b> charted (' + sec.name + '). +' + site.fuel + ' fuel.', totalPts);

  // chain grows (or starts) with every survey inside the window
  state.chain = Math.min(5, state.chain + 1);
  state.bestChain = Math.max(state.bestChain, state.chain);
  state.chainLeft = CHAIN_WINDOW;

  // sector completion
  const inSector = SITES.filter(s => s.sector === sec.id);
  if (inSector.every(s => state.surveyed.has(s.name)) && !state.sectorsDone.has(sec.id)) {
    state.sectorsDone.add(sec.id);
    state.parts.sector += sec.bonus;
    state.score += sec.bonus;
    showSectorStamp(sec.name);
    addLog('<b>' + sec.name + '</b> fully charted!', sec.bonus);
    burst(state.fx, state.ship.x, state.ship.y, sec.color, 60, 300);
  }

  pickTarget();
  if (state.target) {
    state.ship.course = { x: state.target.x, y: state.target.y };
    const d = dist(state.ship.x, state.ship.y, state.target.x, state.target.y);
    showBanner('NEXT QUEST ' + (state.questIndex + 1) + '/' + state.totalSites,
      '<b>' + state.target.name + '</b> · ' + formatMetres(d) + ' · pays ' + (sectorOf(state.target).base * state.chain), 3.2);
  } else {
    state.ship.course = { x: HOME.x, y: HOME.y };
    showBanner('CHART COMPLETE', 'All 15 worlds surveyed — <b>bring it home</b>', 4);
  }
}

function dock() {
  const ship = state.ship;
  ship.vx = 0; ship.vy = 0; ship.course = null; ship.docked = true;
  sndDock();
  if (state.surveyed.size === state.totalSites) {
    endRun(true, '');
    return;
  }
  const before = Math.round(ship.fuel);
  ship.fuel = 100;
  state.docks++;
  const hadChain = state.chain > 1;
  state.chain = 1; state.chainLeft = 0;
  burst(state.fx, ship.x, ship.y, '#7dd3fc', 26, 150);
  showToast('Docked at Port Meridian', 'Fuel ' + before + ' → 100' + (hadChain ? ' · chain reset' : ''),
    'Tanks full, chart backed up. The Drift is still out there — ' + (state.totalSites - state.surveyed.size) + ' worlds to go.');
  addLog('Docked &amp; refuelled at <b>Port Meridian</b>.', 0);
  // keep the quest course plotted after undocking
  if (state.target) state.ship.course = { x: state.target.x, y: state.target.y };
}

// ---------------- random events ----------------

function stepEvents(dt) {
  if (state.surveyed.size === 0) return; // let the first minute stay clean
  if (state.event) {
    state.event.left -= dt;
    if (state.event.left <= 0) endEvent();
    return;
  }
  state.eventTimer -= dt;
  if (state.eventTimer <= 0) startEvent();
}

function startEvent() {
  const pick = EVENT_TABLE[Math.floor(Math.random() * EVENT_TABLE.length)];
  state.event = { id: pick.id, left: pick.seconds };
  showEventStrip(pick.label);
  sndEvent();
  if (pick.id === 'solar-wind') {
    const a = Math.random() * Math.PI * 2;
    state.wind = { x: Math.cos(a) * 150, y: Math.sin(a) * 150 };
  } else if (pick.id === 'signal-static') {
    state.interference = true;
  } else if (pick.id === 'drifting-pod') {
    const a = Math.random() * Math.PI * 2;
    const d = 500 + Math.random() * 500;
    state.pod = { x: state.ship.x + Math.cos(a) * d, y: state.ship.y + Math.sin(a) * d };
  }
}

function endEvent() {
  const ev = state.event;
  state.event = null;
  state.eventTimer = 30 + Math.random() * 26;
  state.wind = null;
  state.interference = false;
  if (ev.id === 'drifting-pod' && state.pod) { state.pod = null; showEventStrip(null); return; }
  state.eventsSurvived++;
  state.parts.event += 25;
  state.score += 25;
  showEventStrip(null);
  addLog('Weathered the ' + (ev.id === 'solar-wind' ? 'solar wind' : 'signal interference') + '.', 25);
}

function stepPod(dt) {
  if (!state.pod) return;
  if (dist(state.ship.x, state.ship.y, state.pod.x, state.pod.y) < 70) {
    refuel(state.ship, 18);
    state.parts.event += 50;
    state.score += 50;
    state.podsTaken++;
    burst(state.fx, state.pod.x, state.pod.y, '#4ade80', 30, 180);
    floater(state.fx, state.pod.x, state.pod.y - 20, '+18 FUEL', '#4ade80');
    sndPod();
    addLog('Recovered a <b>drifting pod</b>. +18 fuel.', 50);
    state.pod = null;
    state.event = null;
    state.eventTimer = 30 + Math.random() * 26;
    showEventStrip(null);
  }
}

// ---------------- settlement ----------------

function gradeFor(total, surveyedCount) {
  if (surveyedCount === 15 && total >= 8000) return 'S';
  if (total >= 5500) return 'A';
  if (total >= 3600) return 'B';
  if (total >= 2000) return 'C';
  if (total >= 900) return 'D';
  return 'E';
}

function honoursFor(state, returned) {
  const h = [];
  if (state.surveyed.size === 15) h.push('Complete Chart — all 15 worlds');
  if (state.bestChain >= 5) h.push('Chain ×5 — Streak Runner');
  else if (state.bestChain >= 3) h.push('Chain ×' + state.bestChain + ' — Quick Surveyor');
  if (state.sectorsDone.size === 3) h.push('Three Sectors Mastered');
  if (returned && state.ship.fuel >= 40) h.push('Fuel Miser — home with 40+ to spare');
  if (state.docks === 0 && state.surveyed.size >= 8) h.push('No-Dock Nerve');
  if (state.podsTaken >= 2) h.push('Salvager — ' + state.podsTaken + ' pods recovered');
  if (state.eventsSurvived >= 3) h.push('Storm Weathered ×' + state.eventsSurvived);
  if (returned && state.elapsed < 420 && state.surveyed.size === 15) h.push('Swift Cartographer — under 7:00');
  if (h.length === 0) h.push('First Light — a chart begun');
  return h;
}

function endRun(returned, cause) {
  state.mode = 'ended';
  state.playing = false;
  setPrompt(null);
  showEventStrip(null);
  document.getElementById('banner').classList.add('hidden');
  document.getElementById('toast').classList.add('hidden');

  const parts = { ...state.parts };
  parts.fuel = returned ? Math.round(Math.max(0, state.ship.fuel)) * 4 : 0;
  parts.time = returned ? Math.max(0, Math.round(900 - state.elapsed)) * 2 : 0;
  const total = parts.scan + parts.chain + parts.sector + parts.event + parts.fuel + parts.time;
  state.score = total;
  updateHud(state);

  if (!returned) sndStranded(); else sndDiscovery(5);
  if (returned) burst(state.fx, state.ship.x, state.ship.y, '#ffd75e', 80, 320);

  const names = [...state.surveyed];
  const recap = names.length
    ? 'Charted ' + names.length + '/15 worlds in ' + Math.floor(state.elapsed / 60) + ':' + String(Math.floor(state.elapsed % 60)).padStart(2, '0') +
      ' — ' + names.slice(0, 6).join(', ') + (names.length > 6 ? ' and ' + (names.length - 6) + ' more' : '') + '.'
    : 'No worlds charted this time. The first ring is close — brake inside it and press E.';

  fillEndScreen({
    returned,
    parts,
    total,
    grade: gradeFor(total, state.surveyed.size),
    honours: honoursFor(state, returned),
    recap,
    cause: returned ? '' : cause,
  });
  document.getElementById('end-screen').classList.remove('hidden');
  addLog(returned ? 'Survey settled at <b>Port Meridian</b>.' : 'Survey ended in the Drift.', total);
}

// ---------------- screenshot staging (?shot=start|flight|scan|end) ----------------

function stageShot(kind) {
  if (kind === 'start') return; // start screen is already up, attract flight running
  launch();
  const ship = state.ship;
  if (kind === 'flight') {
    // mid-flight toward Amber Giant with a chain running and a pod in view
    state.surveyed = new Set(['Verdant Hollow', 'Cinder Shoal', 'Pale Meridian Relay', 'The Glass Reef', 'Low Lantern', 'Frost Anvil']);
    state.sectorsDone = new Set([0]);
    state.parts = { scan: 1050, chain: 450, sector: 250, event: 75, fuel: 0, time: 0 };
    state.score = 1825; state.chain = 3; state.chainLeft = 19; state.bestChain = 3;
    state.elapsed = 214;
    const giant = SITES.find(s => s.name === 'Amber Giant');
    ship.x = giant.x - 560; ship.y = giant.y + 110; ship.vx = 220; ship.vy = -40;
    ship.angle = Math.atan2(-120, 240); ship.fuel = 63; ship.thrusting = 0.9; ship.boosting = true;
    state.cam.x = ship.x; state.cam.y = ship.y;
    state.pod = { x: ship.x + 320, y: ship.y - 180 };
    pickTarget(); state.target = giant; state.questIndex = 6;
    ship.course = { x: giant.x, y: giant.y };
    clearLog();
    addLog('<b>Low Lantern</b> charted (Inner Shoals). +12 fuel.', 300);
    addLog('<b>Inner Shoals</b> fully charted!', 250);
    addLog('<b>Frost Anvil</b> charted (Middle Verge). +16 fuel.', 600);
    addLog('Weathered the solar wind.', 25);
    showBanner('NEXT QUEST 7/15', '<b>Amber Giant</b> · 570 m · pays 900', 30);
  } else if (kind === 'scan') {
    state.surveyed = new Set(['Verdant Hollow', 'Cinder Shoal']);
    state.parts = { scan: 300, chain: 150, sector: 0, event: 0, fuel: 0, time: 0 };
    state.score = 450; state.chain = 2; state.chainLeft = 24; state.bestChain = 2;
    state.elapsed = 96;
    const site = SITES.find(s => s.name === 'The Glass Reef');
    ship.x = site.x + 105; ship.y = site.y + 80; ship.vx = 0; ship.vy = 0; ship.fuel = 78; ship.angle = -2.2;
    state.cam.x = ship.x; state.cam.y = ship.y;
    pickTarget(); state.target = site; state.questIndex = 2;
    ship.course = null;
    state.scanProgress = 0.62;
    surveyRing(state.fx, site.x, site.y, '#2dd4bf');
    burst(state.fx, site.x, site.y, '#ffd75e', 30, 170);
    clearLog();
    addLog('<b>Verdant Hollow</b> charted (Inner Shoals). +20 fuel.', 150);
    addLog('<b>Cinder Shoal</b> charted (Inner Shoals). +14 fuel.', 300);
    showBanner('SURVEYING', '<b>The Glass Reef</b> · hold inside the ring', 30);
  } else if (kind === 'end') {
    state.surveyed = new Set(SITES.map(s => s.name));
    state.sectorsDone = new Set([0, 1, 2]);
    state.parts = { scan: 4500, chain: 1350, sector: 1300, event: 175, fuel: 0, time: 0 };
    state.bestChain = 5; state.docks = 1; state.podsTaken = 2; state.eventsSurvived = 3;
    state.elapsed = 512;
    ship.x = 0; ship.y = 60; ship.vx = 0; ship.vy = 0; ship.fuel = 44;
    state.cam.x = 0; state.cam.y = 0;
    state.target = null; state.questIndex = 15;
    clearLog();
    addLog('<b>Aurora Crown</b> charted (Outer Dark). +28 fuel.', 2500);
    addLog('<b>Outer Dark</b> fully charted!', 650);
    endRun(true, '');
  }
}

{
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    // stage after the first frames so the attract sky is alive behind the start screen
    setTimeout(() => stageShot(shot), 60);
  }
}
