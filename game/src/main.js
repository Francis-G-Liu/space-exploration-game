// main.js — Starlight Cartographer: game state, loop, rules of play.
// One job: run the survey — fast first discovery, a priced route to the
// next site, and an end screen that grades how the chart was flown.

import { buildWorld, surveyableCount, nearestHiddenSite, nearestObjective, sectorProgress, sectorOf, SECTORS, WORLD_W, WORLD_H } from './world.js';
import { makeShip, updateShip, runScan, dockAtPort, orbitSite, scoreOf, scoreBreakdown, speedOf, applyBoon, gradeOf, SHARD_FUEL } from './ship.js';
import { contractById, reserveVerdict, homeReserve, dataPayout } from './routes.js';
import { makeCamera, followCamera, drawScene, drawChart } from './render.js';
import { makeFx, burst, surveyMote, thrustSpark, floater, ping, addShake, updateFx } from './fx.js';
import * as hud from './hud.js';
import { initInput, thrustVector, boosting, takeClick, takeWheel } from './input.js';
import * as audio from './audio.js';
import { applyShot } from './shots.js';
import { ACHIEVEMENTS, evaluateAchievements } from './achievements.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const chartCanvas = document.getElementById('chart-canvas');
const chartCtx = chartCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const state = {
  mode: 'start', // start | play | paused | discovery | end
  world: null, ship: null, cam: makeCamera(), fx: makeFx(),
  elapsed: 0, time: 0, logEntries: [], route: [],
  nebulaWarned: 0, strandedTimer: 0, coachStep: 1, hasFlown: false,
  viewW: 1280, viewH: 720, shotHold: null,
  contract: contractById(params.get('contract') || 'surveyor'),
  sectorBonus: 0, sectorsDone: new Set(),
  lastCause: null,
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
function hiddenLeft() { return state.world.sites.filter((s) => !s.home && !s.revealed).length; }
function objective() { return nearestObjective(state.world, state.ship); }
function scoreNow() {
  return scoreOf(state.ship, surveyedCount(), state.elapsed, state.sectorBonus, state.contract);
}
function verdictNow() {
  const target = objective();
  return target ? reserveVerdict(state.world, state.ship, target) : null;
}

// Why this leg matters — the objective card's second line.
function whyLine(target) {
  if (!target) return '';
  const sector = sectorOf(target);
  const progress = sectorProgress(state.world, target.sector);
  const surveyed = surveyedCount(), total = surveyableCount(state.world);
  const yieldBits = [`${target.data} data`];
  if (target.alloys) yieldBits.push(`${target.alloys} alloys`);
  if (target.fuel) yieldBits.push(`+${target.fuel} fuel`);
  const boonBit = target.boon ? ` Boon site: ${target.boon.label.split('—')[0].trim()}.` : '';
  if (progress.done + 1 >= progress.total) {
    return `${target.kind} — last site of the ${sector.label}. Survey it for the +${sector.bonus} sector bonus and ${yieldBits.join(', ')}.${boonBit} Chart ${surveyed}/${total}.`;
  }
  return `${target.kind} in the ${sector.label} (${progress.done}/${progress.total} charted). Pays ${yieldBits.join(', ')}; each survey triangulates the next contact.${boonBit} Chart ${surveyed}/${total}.`;
}

function log(html, kind = '') {
  state.logEntries.push(html);
  hud.addLog(html, kind, state.elapsed);
}

function newSurvey() {
  state.world = buildWorld(seed);
  const home = state.world.sites[0];
  state.ship = makeShip(home, state.contract);
  state.cam = makeCamera();
  state.cam.x = state.ship.x; state.cam.y = state.ship.y;
  state.fx = makeFx();
  state.elapsed = 0; state.logEntries = []; state.route = [];
  state.nebulaWarned = 0; state.strandedTimer = 0;
  state.coachStep = 1; state.hasFlown = false;
  state.sectorBonus = 0; state.sectorsDone = new Set();
  state.lastCause = null;
  hud.clearLog();
  hud.hideEnd(); hud.hideDiscovery(); hud.hideChart(); hud.showPaused(false);
  hud.hideStamp(); hud.hideMilestone();
  hud.updateCoach(1);
}

function startGame() {
  if (!shot) audio.initAudio();
  newSurvey();
  state.mode = 'play';
  hud.hideStart(); hud.showHud();
  log(`<b>Survey launched — ${state.contract.name}.</b> Chart all 13 sites of the Meridian Reach.`, 'gold');
  // Launch sweep: the opening scan fires itself so the first targets are
  // on the chart before the pilot touches a key.
  const found = runScan(state.ship, state.world);
  state.ship.scanCooldown = 0;
  if (found && found.length) {
    for (const s of found) ping(state.fx, s.x, s.y);
    log(`Launch sweep: <b>${found.length} contact${found.length > 1 ? 's' : ''} pinned</b> — follow the gold compass to your first survey.`);
  } else {
    log('Two contacts already on the chart. Press <b>Space</b> to scan for more.');
  }
  const first = objective();
  if (first) log(`First objective: <b>${first.name}</b> (${first.kind}). Click it or thrust toward the compass — a first chart inside a minute.`);
  hud.setPrompt('Step 1 — fly to the gold objective (click to set course)');
  state.coachStep = 2; hud.updateCoach(2);
}

function checkSector(site) {
  const progress = sectorProgress(state.world, site.sector);
  if (progress.done >= progress.total && !state.sectorsDone.has(site.sector)) {
    state.sectorsDone.add(site.sector);
    const sector = SECTORS.find((s) => s.id === site.sector);
    state.sectorBonus += sector.bonus;
    audio.playSector();
    log(`<b>${sector.label} complete.</b> Sector bonus +${sector.bonus} score.`, 'gold');
    // The flight's loudest moment: stamp the sector onto the screen and
    // ring the site in gold so the finish is felt, not just logged.
    hud.showStamp('SECTOR COMPLETE', `${sector.label.toUpperCase()} CHARTED · +${sector.bonus}`);
    burst(state.fx, site.x, site.y, 90, '242,193,78', 320, 1.6, 3.6);
    burst(state.fx, site.x, site.y, 50, '255,233,176', 200, 1.2, 3);
    ping(state.fx, site.x, site.y, '242,193,78');
    return `${sector.label} COMPLETE — SECTOR BONUS +${sector.bonus}`;
  }
  return null;
}

function surveySiteInstant(site) {
  const ship = state.ship;
  site.revealed = true; site.surveyed = true;
  site.surveyOrder = surveyedCount();
  if (ship.stats.firstSurveyAt === null) ship.stats.firstSurveyAt = state.elapsed;
  ship.streak += 1; ship.bestStreak = Math.max(ship.bestStreak, ship.streak);
  const dataGain = dataPayout(state.contract, site, ship.streak);
  ship.data += dataGain;
  ship.alloys += site.alloys;
  ship.fuel = Math.min(ship.maxFuel, ship.fuel + site.fuel);
  applyBoon(ship, site, state.world);
  state.route.push({ order: site.surveyOrder, name: site.name, when: hud.formatTime(state.elapsed) });
  log(`<b>${site.name}</b> surveyed — ${site.kind}. +${dataGain} data${site.alloys ? `, +${site.alloys} alloys` : ''}${site.fuel ? `, +${site.fuel} fuel` : ''}.`, 'gold');
  checkSector(site);
  return triangulate(site);
}

function triangulate(fromSite) {
  const next = nearestHiddenSite(state.world, fromSite.x, fromSite.y);
  if (next) {
    next.revealed = true;
    ping(state.fx, next.x, next.y, '242,193,78');
    log(`Triangulation: <b>${next.name}</b> (${next.kind}) pinned on the chart.`);
  }
  return next;
}

function failureCause(kind) {
  const surveyed = surveyedCount(), total = surveyableCount(state.world);
  if (kind === 'stranded') {
    return {
      headline: `STRANDED AT ${surveyed}/${total} — TANKS DRY, DRIFTING SILENT`,
      tip: 'Next flight: watch the white tick on the fuel gauge — that is the fuel home costs. Ice shards give +16, the comet +20, wind lanes are free, and Port Meridian refills everything (docking only resets your streak).',
    };
  }
  if (kind === 'hull') {
    return {
      headline: `HULL LOST AT ${surveyed}/${total} — THE REACH KEPT THE REST`,
      tip: 'Next flight: radiation nebulae drain hull the whole time you glow inside them — cross fast or go around. Asteroids hit hardest at speed; brake before the fields, and dock at Port Meridian to repair.',
    };
  }
  return null;
}

function endGame(win, title, text, causeKind) {
  state.mode = 'end';
  audio.playEnd(win);
  audio.setThrustLevel(0);
  hud.updateCoach(5);
  const surveyed = surveyedCount();
  const total = surveyableCount(state.world);
  let score = scoreNow() + (win ? 500 : 0);
  if (win && state.contract.noDockBonus && state.ship.dockCount === 0) score += 400;
  const { grade, rank } = gradeOf(state.ship, surveyed, total, state.elapsed, win, state.contract);
  if (win) burst(state.fx, state.ship.x, state.ship.y, 60, '242,193,78', 240, 1.2, 3.4);
  const lantern = state.world.sites.find((s) => s.kind === 'Far Lantern');
  const achievements = evaluateAchievements({
    ship: state.ship, surveyed, total, elapsed: state.elapsed, win,
    sectorsDone: state.sectorsDone.size, lanternSurveyed: !!(lantern && lantern.surveyed),
  });
  if (achievements.length) audio.playAchievement();
  hud.showEnd({
    win, title, text, grade, rank, contractName: state.contract.name,
    route: state.route,
    cause: win ? null : failureCause(causeKind),
    breakdown: scoreBreakdown(state.ship, surveyed, state.elapsed, state.sectorBonus, state.contract, win),
    achievements, totalAchievements: ACHIEVEMENTS.length,
    stats: [
      ['SITES SURVEYED', `${surveyed}/${total}`],
      ['DATA', state.ship.data],
      ['ALLOYS', state.ship.alloys],
      ['BEST STREAK', `×${Math.max(1, state.ship.bestStreak)}`],
      ['SECTORS DONE', `${state.sectorsDone.size}/3`],
      ['FUEL LEFT', Math.ceil(state.ship.fuel)],
      ['HULL', Math.ceil(state.ship.hull)],
      ['TIME', hud.formatTime(state.elapsed)],
      ['FINAL SCORE', score],
    ],
    logHtml: state.logEntries.map((h) => `<div class="log-entry">${h}</div>`).join(''),
  });
  hud.setPrompt('');
}

function checkEnd(dt = 1 / 60) {
  const ship = state.ship;
  if (surveyedCount() >= surveyableCount(state.world)) {
    log('<b>All 13 sites surveyed.</b> The Meridian Reach is charted.', 'gold');
    endGame(true, 'The Reach is charted', 'Every site surveyed, every light named, all three sectors stamped complete. The Meridian Survey Service files your chart — and somewhere out there, the Far Lantern still burns for the next cartographer.');
    return;
  }
  if (ship.hull <= 0) {
    endGame(false, 'The Cartographer is lost', 'Hull failure in the dark. Your partial chart drifts home on an emergency beacon — the Reach keeps its remaining secrets a little longer.', 'hull');
    return;
  }
  if (ship.fuel <= 0 && speedOf(ship) < 14 && !ship.inLane) {
    // Accumulate real elapsed time so the verdict lands on schedule
    // even on a slow device.
    state.strandedTimer += dt;
    if (state.strandedTimer > 1.2) {
      endGame(false, 'Stranded among the stars', 'The tanks are dry and the ship drifts silent. A rescue tug will come — eventually. Next time, mind the ice shards, the wind lanes and the long burns home.', 'stranded');
    }
  } else state.strandedTimer = 0;
}

function handleEvents(events) {
  const ship = state.ship;
  for (const ev of events) {
    if (ev.type === 'shard') {
      audio.playPickup();
      burst(state.fx, ev.x, ev.y, 16, '140,230,255', 150, 0.6, 2.6);
      floater(state.fx, ship.x, ship.y - 34, `+${SHARD_FUEL} FUEL`, '#8fe9ff');
      log(`Ice shard harvested: <b>+${SHARD_FUEL} fuel</b>.`);
    } else if (ev.type === 'beacon') {
      audio.playContact();
      burst(state.fx, ev.x, ev.y, 22, '242,193,78', 180, 0.8, 3);
      floater(state.fx, ship.x, ship.y - 34, `SALVAGE +${ev.alloys} ALLOYS`, '#ffe9b0');
      log(`Salvage beacon recovered: <b>+${ev.alloys} alloys, +8 fuel</b>.`, 'gold');
    } else if (ev.type === 'comet') {
      audio.playPickup();
      burst(state.fx, ev.x, ev.y, 26, '190,240,255', 200, 0.8, 3);
      floater(state.fx, ship.x, ship.y - 34, 'COMET +20 FUEL', '#bfefff');
      log('Comet intercepted: <b>+20 fuel</b> skimmed from its tail.');
    } else if (ev.type === 'sling') {
      audio.playSling();
      floater(state.fx, ship.x, ship.y - 38, 'SLINGSHOT!', '#cfc4ff');
      log(`Gravity slingshot around <b>${ev.site.name}</b> — free speed.`);
    } else if (ev.type === 'hit') {
      audio.playHit();
      addShake(state.fx, 7);
      burst(state.fx, ev.x, ev.y, 22, '255,150,90', 200, 0.7, 3);
      floater(state.fx, ship.x, ship.y - 34, `HULL −${ev.dmg}`, '#ff7a6b');
      log('<b>Asteroid impact!</b> Hull damaged.', 'warn');
    } else if (ev.type === 'nebula') {
      if (state.time - state.nebulaWarned > 5) {
        state.nebulaWarned = state.time;
        addShake(state.fx, 2);
        log('<b>Radiation nebula:</b> hull is degrading. Leave the glow.', 'warn');
      }
    } else if (ev.type === 'survey-tick') {
      audio.playSurveyTick(ev.step);
    } else if (ev.type === 'survey-abort') {
      log(`Survey of <b>${ev.site.name}</b> aborted — hold position in the orbit ring.`, 'warn');
    } else if (ev.type === 'surveyed') {
      audio.playDiscovery();
      const site = ev.site;
      const firstSurvey = ship.stats.firstSurveyAt === null;
      if (firstSurvey) {
        ship.stats.firstSurveyAt = state.elapsed;
        // First-chart bonus: the opening discovery tops the tanks so the
        // second leg starts from strength, not anxiety.
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + 15);
        floater(state.fx, ship.x, ship.y - 52, 'FIRST CHART +15 FUEL', '#ffe9b0');
        log('<b>First chart banked.</b> The Service tops your tanks +15 — chain the next survey for a streak, or dock safe.', 'gold');
      }
      site.surveyOrder = surveyedCount();
      state.route.push({ order: site.surveyOrder, name: site.name, when: hud.formatTime(state.elapsed) });
      burst(state.fx, site.x, site.y, 46, '242,193,78', 230, 1.1, 3.2);
      burst(state.fx, ship.x, ship.y, 24, '79,227,193', 170, 0.9, 2.8);
      floater(state.fx, site.x, site.y - site.radius - 30, `+${ev.dataGain} DATA`, '#4fe3c1');
      const boon = applyBoon(ship, site, state.world);
      if (boon) { audio.playBoon(); log(`<b>Boon:</b> ${boon.label}.`, 'gold'); }
      log(`<b>${site.name}</b> surveyed — ${site.kind}. +${ev.dataGain} data${site.alloys ? `, +${site.alloys} alloys` : ''}${site.fuel ? `, +${site.fuel} fuel` : ''}${ship.streak > 1 ? ` · streak ×${ship.streak}` : ''}.`, 'gold');
      const sectorDone = checkSector(site);
      const nextSite = triangulate(site);
      // Chart milestones: name the moment so progress feels like a story,
      // not a counter. The sector stamp already covers sector finishes.
      const charted = surveyedCount(), chartTotal = surveyableCount(state.world);
      if (!sectorDone) {
        if (charted === 1) hud.showMilestone('FIRST SITE CHARTED — 12 TO GO');
        else if (charted === 5) hud.showMilestone('CHART 5/13 — THE VERGE OPENS UP');
        else if (charted === 9) hud.showMilestone('CHART 9/13 — ONLY THE OUTER DARK REMAINS');
        else if (charted === chartTotal - 1) hud.showMilestone('ONE SITE LEFT — BRING THE CHART HOME');
      }
      state.coachStep = 4; hud.updateCoach(4);
      hud.showDiscovery(site, { surveyed: surveyedCount(), total: surveyableCount(state.world), dataGain: ev.dataGain, boon, nextSite, sectorDone, firstSurvey });
      state.mode = 'discovery';
    }
  }
}

function doScan() {
  const found = runScan(state.ship, state.world);
  if (!found) return;
  audio.playScan();
  if (found.length) {
    audio.playContact();
    for (const s of found) ping(state.fx, s.x, s.y);
    log(`Long-range scan: <b>${found.length} new contact${found.length > 1 ? 's' : ''}</b> — ${found.map((s) => s.name).join(', ')}.`);
  } else log('Long-range scan: no new contacts in range. Fly further out.');
}

function doInteract() {
  const ship = state.ship;
  const site = orbitSite(ship, state.world);
  if (!site) return;
  if (site.home) {
    const lost = dockAtPort(ship);
    audio.playDock();
    burst(state.fx, ship.x, ship.y, 20, '242,193,78', 140, 0.7, 2.6);
    floater(state.fx, ship.x, ship.y - 34, 'REFUELLED · REPAIRED', '#f2c14e');
    log(`<b>Docked at Port Meridian.</b> Fuel and hull restored.${lost > 1 ? ` Streak ×${lost} banked and reset.` : ''}`, 'gold');
    return;
  }
  if (!site.surveyed && !ship.surveying) {
    if (speedOf(ship) > 150) { hud.setPrompt('Too fast to survey — brake inside the orbit ring'); return; }
    ship.surveying = site; ship.surveyProgress = 0; ship.surveyTick = 0;
    if (state.coachStep < 3) { state.coachStep = 3; hud.updateCoach(3); }
    log(`Surveying <b>${site.name}</b>… hold position in the ring.`);
  }
}

function pickContract(id) {
  state.contract = contractById(id);
  hud.markContract(state.contract.id);
}

function onAction(code) {
  if (state.mode === 'start') {
    if (code === 'Digit1') pickContract('surveyor');
    if (code === 'Digit2') pickContract('streak');
    if (code === 'Digit3') pickContract('deep');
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
    else { drawChart(chartCtx, state.world, state.ship, objective()); hud.showChart(surveyedCount(), surveyableCount(state.world), objective()); }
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
for (const card of document.querySelectorAll('.contract-card')) {
  card.addEventListener('click', () => pickContract(card.dataset.contract));
}
hud.markContract(state.contract.id);

function screenToWorld(sx, sy) {
  return {
    x: state.cam.x + (sx - state.viewW / 2) / state.cam.zoom,
    y: state.cam.y + (sy - state.viewH / 2) / state.cam.zoom,
  };
}

function refreshHud() {
  const surveyed = surveyedCount();
  const target = objective();
  hud.updateHud(state.ship, surveyed, surveyableCount(state.world), state.elapsed, scoreNow(), state.contract, homeReserve(state.world, state.ship));
  hud.updateObjective(target, state.ship, surveyed, surveyableCount(state.world), hiddenLeft(), verdictNow(), whyLine(target));
  hud.updateSectors(SECTORS.map((s) => ({ label: s.label, css: s.css, ...sectorProgress(state.world, s.id) })));
}

let last = performance.now();
let frozen = false;
function frame(now) {
  if (frozen) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (!state.world) { newSurvey(); state.cam.x = state.ship.x; state.cam.y = state.ship.y; }

  if (state.mode === 'start') {
    state.cam.x = WORLD_W * 0.5 + Math.cos(state.time * 0.05) * 760;
    state.cam.y = WORLD_H * 0.5 + Math.sin(state.time * 0.037) * 520;
    state.cam.zoom = 0.6;
  }

  if (state.mode === 'play') {
    state.elapsed += dt;
    const wheel = takeWheel();
    if (wheel) state.cam.zoom = Math.max(0.5, Math.min(1.7, state.cam.zoom * (wheel > 0 ? 0.88 : 1.14)));
    const click = takeClick();
    if (click && !hud.chartOpen()) {
      const w = screenToWorld(click.x, click.y);
      state.ship.course = { x: Math.max(30, Math.min(WORLD_W - 30, w.x)), y: Math.max(30, Math.min(WORLD_H - 30, w.y)) };
      if (!state.hasFlown) { state.hasFlown = true; if (state.coachStep === 2) { state.coachStep = 3; hud.updateCoach(3); } }
      log('Course set. Autopilot engaged — thrust keys take the helm back.');
    }
    const thrust = thrustVector();
    if ((thrust.x !== 0 || thrust.y !== 0) && !state.hasFlown) {
      state.hasFlown = true;
      if (state.coachStep === 2) { state.coachStep = 3; hud.updateCoach(3); }
    }
    const events = [];
    updateShip(state.ship, state.world, thrust, boosting(), dt, events, state.contract);
    if (state.shotHold) state.shotHold();
    handleEvents(events);
    if (state.ship.thrustLevel > 0) thrustSpark(state.fx, state.ship);
    if (state.ship.surveying) surveyMote(state.fx, state.ship.surveying, state.ship);
    audio.setThrustLevel(state.ship.thrustLevel);
    followCamera(state.cam, state.ship, state.viewW, state.viewH, dt);

    const site = orbitSite(state.ship, state.world);
    if (state.ship.surveying) hud.setPrompt(`Surveying ${state.ship.surveying.name}… ${Math.floor(state.ship.surveyProgress * 100)}%`);
    else if (site && site.home) hud.setPrompt('Press E to dock — refuel & repair');
    else if (site && !site.surveyed) hud.setPrompt(speedOf(state.ship) > 150 ? `Brake to survey ${site.name}` : `Press E to survey ${site.name}`);
    else if (state.ship.fuel < 20) hud.setPrompt('Fuel low — find ice shards or return to Port Meridian');
    else hud.setPrompt('');

    if (state.mode === 'play') checkEnd(dt);
  }

  updateFx(state.fx, dt);
  drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, state.time, state.fx, state.mode === 'start' ? null : objective(), state.mode === 'start' ? null : verdictNow());
  if (state.mode === 'play' || state.mode === 'discovery' || state.mode === 'paused') refreshHud();
}
requestAnimationFrame(frame);

if (shot) {
  startGame();
  applyShot(shot, { state, log, surveySiteInstant, endGame, drawChartNow: () => drawChart(chartCtx, state.world, state.ship, objective()), hud, fx: state.fx, pickContract });
  refreshHud();
  drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, 12, state.fx, objective(), verdictNow());
}

window.__cartographer = {
  state, startGame, surveyedCount, objective, pickContract, surveySiteInstant,
  // Freeze the frame loop after one final draw — used by the screenshot
  // harness so captures are deterministic stills of real play.
  freezeFrame() {
    drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, state.time, state.fx, objective(), verdictNow());
    frozen = true;
  },
};
