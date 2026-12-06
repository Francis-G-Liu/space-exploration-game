// main.js — Starlight Cartographer, seventh survey: game state, the
// frame loop, and the rules that turn flight into a chart. Owns modes
// (start / play / discovery / end), quests, late-game events and the
// win/lose verdicts; physics lives in ship.js, painting in render.js.
import { HONOURS, earnedHonours } from './honours.js';
import {
  buildWorld, surveyTotal, chartedCount, closestHidden, nextObjective,
  sectorTally, sectorById, SECTORS, MAP_W, MAP_H,
} from './world.js';
import {
  freshShip, stepShip, fireScan, dockShip, ringSite, scoreNow,
  scoreLines, gradeFlight, speedOf, grantBoon, SHARD_FUEL, SURVEY_SPEED_CAP,
} from './ship.js';
import { contractById, reserveCheck, fuelHome, payoutFor, nerveLive } from './routes.js';
import { makeCamera, followCamera, drawScene, drawChart } from './render.js';
import { makeFx, burst, celebrate, surveyMote, thrustSpark, floater, ping, addShake, stepFx, shockwave } from './fx.js';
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
  mode: 'start', // start | play | paused | discovery | end
  world: null, ship: null, cam: makeCamera(), fx: makeFx(),
  elapsed: 0, time: 0, logEntries: [], route: [],
  nebulaWarned: 0, strandedTimer: 0, hasFlown: false, wasInRing: false,
  viewW: 1280, viewH: 720, shotHold: null,
  contract: contractById(params.get('contract') || 'surveyor'),
  sectorBonus: 0, sectorsDone: new Set(),
  notesSeen: new Set(), eventsFired: new Set(), questsAnnounced: new Set(),
  reachedFirstRing: false, docksAt10: null, cleanFinish: false,
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  state.viewW = window.innerWidth;
  state.viewH = window.innerHeight;
  canvas.width = Math.round(state.viewW * dpr);
  canvas.height = Math.round(state.viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function objective() { return nextObjective(state.world, state.ship); }

function hiddenLeft() {
  return state.world.sites.filter((s) => !s.home && !s.revealed).length;
}

function liveScore() {
  return scoreNow(state.ship, chartedCount(state.world), state.elapsed, state.sectorBonus, state.contract)
    + (state.cleanFinish ? 200 : 0);
}

// The six-quest chain, read straight off flight state so it can never
// drift from what the pilot actually did.
const QUEST_REWARDS = [
  'Targets pinned on your chart',
  'Survey ring unlocked',
  '+20 fuel — first chart banked',
  'Streak ×2 data — or a safe dock',
  '+150 sector bonus',
  'Free speed, mastered',
];
const QUEST_TITLES = [
  'QUEST 1 COMPLETE — FIRST CONTACTS',
  'QUEST 2 COMPLETE — IN THE RING',
  'QUEST 3 COMPLETE — FIRST CHART',
  'QUEST 4 COMPLETE — CHAINED',
  'QUEST 5 COMPLETE — INNER SHOALS',
  'QUEST 6 COMPLETE — WIND MASTERED',
];

function questState() {
  const ship = state.ship;
  const inner = sectorTally(state.world, 'inner');
  const done = [
    ship.record.scans >= 1,
    state.reachedFirstRing || chartedCount(state.world) >= 1,
    chartedCount(state.world) >= 1,
    ship.bestStreak >= 2 || ship.dockCount >= 1,
    inner.done >= inner.total,
    ship.record.laneTime >= 10 || ship.record.slingshots >= 1,
  ];
  const current = done.findIndex((d) => !d);
  return { done, current: current === -1 ? 7 : current + 1 };
}

function refreshQuests(announce = true) {
  const qs = questState();
  hud.updateQuests(qs.current, qs.done);
  if (!announce) return;
  qs.done.forEach((isDone, i) => {
    if (isDone && !state.questsAnnounced.has(i)) {
      state.questsAnnounced.add(i);
      audio.playQuest();
      hud.showQuestToast(QUEST_TITLES[i], QUEST_REWARDS[i]);
    }
  });
}

function pilotNoteOnce(id, html, priority = 1) {
  if (state.notesSeen.has(id)) return;
  state.notesSeen.add(id);
  hud.showPilotNote(html, 5200, priority);
}

// Late-game events: the Drift stirs as the chart fills. Each fires
// once, changes the next decision, and is logged where pilots look.
function checkLateEvents() {
  const charted = chartedCount(state.world);
  const world = state.world;
  const ship = state.ship;
  const fire = (id) => {
    if (state.eventsFired.has(id)) return false;
    state.eventsFired.add(id);
    return true;
  };
  if (charted >= 5 && fire('flare')) {
    world.flare = 35;
    hud.showMilestone('SOLAR FLARE — WIND LANES SURGE ×1.6 FOR 35s');
    log('<b>Solar flare!</b> Every solar-wind lane surges ×1.6 for 35 seconds — ride one now, or survey inside the storm for the STORM RIDER honour.', 'gold');
    pilotNoteOnce('flare', '<b>Solar flare:</b> lanes push 60% harder for 35s. Survey a site before it fades to earn <b>STORM RIDER</b>.', 2);
  }
  if (charted >= 9 && fire('shower')) {
    let spawned = 0;
    for (const site of world.sites) {
      if (site.home || site.sector !== 'outer') continue;
      world.shards.push({ x: site.x + 260, y: site.y - 180, r: 13, taken: false, spin: site.id });
      spawned += 1;
    }
    hud.showMilestone('COMET SHOWER — ICE SHARDS RAIN ON THE OUTER DARK');
    log(`<b>Comet shower:</b> ${spawned} fresh ice shards glint near the Outer Dark sites — +16 fuel each, if you can reach them.`, 'gold');
  }
  if (charted >= 11 && fire('signal')) {
    const outer = world.sites.filter((s) => !s.home && s.sector === 'outer' && !s.surveyed);
    outer.slice(0, 2).forEach((site, i) => {
      world.beacons.push({ id: 90 + i, x: site.x - 320, y: site.y + 240, r: 13, taken: false, spin: i * 2, alloys: 15 });
      ping(state.fx, site.x - 320, site.y + 240, '240,189,74');
    });
    hud.showMilestone('DERELICT SIGNAL — TWO SALVAGE CACHES MARKED');
    log('<b>Derelict signal:</b> two salvage caches (+15 alloys, +8 fuel) ping near the remaining Outer Dark sites. Worth the detour?', 'gold');
  }
  if (charted >= 10 && state.docksAt10 === null) state.docksAt10 = ship.dockCount;
  if (charted >= 12 && fire('final')) {
    hud.showMilestone('FINAL APPROACH — ONE SITE LEFT · CLEAN FINISH +200');
    log('<b>Final approach:</b> survey the last site without docking and the Service pays a <b>+200 clean-finish bonus</b>. Docking is safe — but it forfeits the wager.', 'gold');
    pilotNoteOnce('final', '<b>One site left.</b> Finish without docking for <b>+200</b> — or dock safe and give the bonus up. Your call, cartographer.', 3);
  }
}

function verdictNow() {
  const target = objective();
  return target ? reserveCheck(state.world, state.ship, target) : null;
}

// Why this leg matters — the objective card's second line.
function whyLine(target) {
  if (!target) return '';
  const sector = sectorById(target.sector);
  const progress = sectorTally(state.world, target.sector);
  const charted = chartedCount(state.world);
  const total = surveyTotal(state.world);
  const yieldBits = [`${target.data} data`];
  if (target.alloys) yieldBits.push(`${target.alloys} alloys`);
  if (target.fuel) yieldBits.push(`+${target.fuel} fuel`);
  const boonBit = target.boon ? ` Boon site: ${target.boon.label.split('—')[0].trim()}.` : '';
  if (charted === total - 1) {
    return `${target.kind} — the last site of the Drift. Survey it without docking for the +200 clean-finish bonus, or dock safe and forfeit it. Pays ${yieldBits.join(', ')}.${boonBit} Chart ${charted}/${total}.`;
  }
  if (nerveLive(state.ship, target)) {
    return `${target.kind} in the ${sector.name} — nerve bonus live: thin tanks pay ×1.5 data here (${yieldBits.join(', ')}). Each survey triangulates the next contact.${boonBit} Chart ${charted}/${total}.`;
  }
  if (progress.done + 1 >= progress.total) {
    return `${target.kind} — last site of the ${sector.name}. Survey it for the +${sector.bonus} sector bonus and ${yieldBits.join(', ')}.${boonBit} Chart ${charted}/${total}.`;
  }
  return `${target.kind} in the ${sector.name} (${progress.done}/${progress.total} charted). Pays ${yieldBits.join(', ')}; each survey triangulates the next contact.${boonBit} Chart ${charted}/${total}.`;
}

function log(html, kind = '') {
  state.logEntries.push(html);
  hud.addLog(html, kind, state.elapsed);
}

function newSurvey() {
  state.world = buildWorld(seed);
  const home = state.world.sites[0];
  state.ship = freshShip(home, state.contract);
  state.cam = makeCamera();
  state.cam.x = state.ship.x;
  state.cam.y = state.ship.y;
  state.fx = makeFx();
  state.elapsed = 0;
  state.logEntries = [];
  state.route = [];
  state.nebulaWarned = 0;
  state.strandedTimer = 0;
  state.hasFlown = false;
  state.wasInRing = false;
  state.sectorBonus = 0;
  state.sectorsDone = new Set();
  state.notesSeen = new Set();
  state.eventsFired = new Set();
  state.questsAnnounced = new Set();
  state.reachedFirstRing = false;
  state.docksAt10 = null;
  state.cleanFinish = false;
  hud.clearLog();
  hud.hideEnd();
  hud.hideDiscovery();
  hud.hideChart();
  hud.showPaused(false);
  hud.hideStamp();
  hud.hideMilestone();
  hud.hidePilotNote();
  hud.hideLaunchBanner();
  hud.hideQuestToast();
  hud.updateQuests(1, [false, false, false, false, false, false]);
}

function startGame() {
  if (!shot) audio.initAudio();
  newSurvey();
  state.mode = 'play';
  hud.hideStart();
  hud.showHud();
  log(`<b>Survey launched — ${state.contract.name}.</b> Chart all 13 sites of the Aurelian Drift.`, 'gold');
  // Launch sweep: the opening scan fires itself, so the first targets
  // are on the chart before the pilot touches a key.
  const found = fireScan(state.ship, state.world);
  state.ship.scanCooldown = 0;
  if (found && found.length) {
    for (const s of found) ping(state.fx, s.x, s.y);
    log(`Launch sweep: <b>${found.length} contact${found.length > 1 ? 's' : ''} pinned</b> — follow the gold compass to your first survey.`);
  } else {
    log('Two contacts already on the chart. Press <b>Space</b> to scan for more.');
  }
  const first = objective();
  if (first) {
    log(`First objective: <b>${first.name}</b> (${first.kind}). Click it or thrust toward the compass — a first chart inside a minute.`);
    const dist = Math.round(Math.hypot(first.x - state.ship.x, first.y - state.ship.y));
    hud.showLaunchBanner(first.name, dist);
    // Pre-plot the course: one click of LAUNCH and the ship is already
    // flying to the first ring — the first minute teaches by doing.
    state.ship.course = { x: first.x, y: first.y };
  }
  hud.setPrompt('Autopilot set — click anywhere to re-plot, WASD to take the helm');
  refreshQuests(false);
  state.questsAnnounced.add(0);
}

function checkSector(site) {
  const progress = sectorTally(state.world, site.sector);
  if (progress.done >= progress.total && !state.sectorsDone.has(site.sector)) {
    state.sectorsDone.add(site.sector);
    const sector = SECTORS.find((s) => s.id === site.sector);
    state.sectorBonus += sector.bonus;
    audio.playSector();
    log(`<b>${sector.name} complete.</b> Sector bonus +${sector.bonus} score.`, 'gold');
    hud.showStamp('SECTOR COMPLETE', `${sector.name} CHARTED · +${sector.bonus}`);
    celebrate(state.fx, site.x, site.y, '240,189,74');
    burst(state.fx, site.x, site.y, 50, '255,233,176', 200, 1.2, 3);
    ping(state.fx, site.x, site.y, '240,189,74');
    return `${sector.name} COMPLETE — SECTOR BONUS +${sector.bonus}`;
  }
  return null;
}

// Instant survey used by the screenshot staging: same bookkeeping as a
// flown survey, without the two-second hold.
function surveySiteInstant(site) {
  const ship = state.ship;
  const payout = payoutFor(state.contract, site, ship.streak + 1, ship);
  site.revealed = true;
  site.surveyed = true;
  site.order = chartedCount(state.world);
  if (ship.record.firstSurveyAt === null) ship.record.firstSurveyAt = state.elapsed;
  ship.streak += 1;
  ship.bestStreak = Math.max(ship.bestStreak, ship.streak);
  if (payout.nerve) {
    ship.record.nerveSurveys += 1;
    ship.record.nerveBonusData += payout.data - payout.base;
  }
  if (state.world.flare > 0) ship.record.flareSurveys += 1;
  ship.data += payout.data;
  ship.alloys += site.alloys;
  ship.fuel = Math.min(ship.maxFuel, ship.fuel + site.fuel);
  grantBoon(ship, site, state.world);
  state.route.push({ order: site.order, name: site.name, when: hud.clockText(state.elapsed) });
  log(`<b>${site.name}</b> surveyed — ${site.kind}. +${payout.data} data${payout.nerve ? ' (nerve ×1.5)' : ''}${site.alloys ? `, +${site.alloys} alloys` : ''}${site.fuel ? `, +${site.fuel} fuel` : ''}.`, 'gold');
  checkSector(site);
  checkLateEvents();
  settleCleanFinish();
  refreshQuests(false);
  return triangulate(site);
}

function settleCleanFinish() {
  if (chartedCount(state.world) >= surveyTotal(state.world) && !state.cleanFinish) {
    if (state.docksAt10 !== null && state.ship.dockCount === state.docksAt10) {
      state.cleanFinish = true;
      log('<b>Clean finish!</b> The final approach was flown without docking — +200 bonus banked.', 'gold');
    }
  }
}

function triangulate(fromSite) {
  const next = closestHidden(state.world, fromSite.x, fromSite.y);
  if (next) {
    next.revealed = true;
    ping(state.fx, next.x, next.y, '240,189,74');
    log(`Triangulation: <b>${next.name}</b> (${next.kind}) pinned on the chart.`);
  }
  return next;
}

function failureCause(kind) {
  const charted = chartedCount(state.world);
  const total = surveyTotal(state.world);
  if (kind === 'stranded') {
    return {
      headline: `STRANDED AT ${charted}/${total} — TANKS DRY, DRIFTING SILENT`,
      tip: 'Next flight: watch the white tick on the fuel gauge — that is the fuel home costs. Ice shards give +16, the comet +20, wind lanes are free, and Port Meridian refills everything (docking only resets your streak).',
    };
  }
  if (kind === 'hull') {
    return {
      headline: `HULL LOST AT ${charted}/${total} — THE DRIFT KEPT THE REST`,
      tip: 'Next flight: radiation nebulae drain hull the whole time you glow inside them — cross fast or go around. Asteroids hit hardest at speed; brake before the fields, and dock at Port Meridian to repair.',
    };
  }
  return null;
}

function endGame(win, title, text, causeKind) {
  state.mode = 'end';
  audio.playEnd(win);
  audio.setThrustLevel(0);
  // The ceremony owns the screen: clear every transient banner so the
  // grade seal and score count-up are never covered.
  hud.hideMilestone();
  hud.hideStamp();
  hud.hideLaunchBanner();
  hud.hideQuestToast();
  hud.hidePilotNote();
  refreshQuests(false);
  const charted = chartedCount(state.world);
  const total = surveyTotal(state.world);
  let score = liveScore() + (win ? 500 : 0);
  if (win && state.contract.noDockBonus && state.ship.dockCount === 0) score += 400;
  const { grade, rank } = gradeFlight(state.ship, charted, total, state.elapsed, win, state.contract);
  if (win) {
    celebrate(state.fx, state.ship.x, state.ship.y, '240,189,74');
    burst(state.fx, state.ship.x, state.ship.y, 70, '255,233,176', 280, 1.6, 3.4);
    shockwave(state.fx, state.ship.x, state.ship.y);
  }
  const lantern = state.world.sites.find((s) => s.kind === 'Far Lantern');
  const honours = earnedHonours({
    ship: state.ship, charted, total, elapsed: state.elapsed, win,
    sectorsDone: state.sectorsDone.size, lanternDone: !!(lantern && lantern.surveyed),
    cleanFinish: state.cleanFinish,
  });
  if (honours.length) audio.playAchievement();
  hud.showEnd({
    win, title, text, grade, rank, contractName: state.contract.name,
    route: state.route,
    cause: win ? null : failureCause(causeKind),
    breakdown: scoreLines(state.ship, charted, state.elapsed, state.sectorBonus, state.contract, win, { cleanFinish: state.cleanFinish, nerveBonusData: state.ship.record.nerveBonusData }),
    honours, totalHonours: HONOURS.length, finalScore: score,
    stats: [
      ['SITES SURVEYED', `${charted}/${total}`],
      ['DATA', state.ship.data],
      ['ALLOYS', state.ship.alloys],
      ['BEST STREAK', `×${Math.max(1, state.ship.bestStreak)}`],
      ['SECTORS DONE', `${state.sectorsDone.size}/3`],
      ['FUEL LEFT', Math.ceil(state.ship.fuel)],
      ['HULL', Math.ceil(state.ship.hull)],
      ['TIME', hud.clockText(state.elapsed)],
      ['FINAL SCORE', score],
    ],
    logHtml: state.logEntries.map((h) => `<div class="log-entry">${h}</div>`).join(''),
  });
  hud.setPrompt('');
}

function checkEnd(dt = 1 / 60) {
  const ship = state.ship;
  if (chartedCount(state.world) >= surveyTotal(state.world)) {
    log('<b>All 13 sites surveyed.</b> The Aurelian Drift is charted.', 'gold');
    endGame(true, 'The Drift is charted', 'Every site surveyed, every light named, all three sectors stamped complete. The Meridian Survey Service files your chart — and somewhere out there, the Far Lantern still burns for the next cartographer.');
    return;
  }
  if (ship.hull <= 0) {
    endGame(false, 'The Cartographer is lost', 'Hull failure in the dark. Your partial chart drifts home on an emergency beacon — the Drift keeps its remaining secrets a little longer.', 'hull');
    return;
  }
  if (ship.fuel <= 0 && speedOf(ship) < 14 && !ship.inLane) {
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
      burst(state.fx, ev.x, ev.y, 22, '240,189,74', 180, 0.8, 3);
      floater(state.fx, ship.x, ship.y - 34, `SALVAGE +${ev.alloys} ALLOYS`, '#ffe9b0');
      log(`Salvage beacon recovered: <b>+${ev.alloys} alloys, +8 fuel</b>.`, 'gold');
    } else if (ev.type === 'comet') {
      audio.playPickup();
      burst(state.fx, ev.x, ev.y, 26, '190,240,255', 200, 0.8, 3);
      floater(state.fx, ship.x, ship.y - 34, 'COMET +20 FUEL', '#bfefff');
      log('Comet intercepted: <b>+20 fuel</b> skimmed from its tail.');
    } else if (ev.type === 'arrived') {
      // Arrival feedback: a soft ring at the marker so a finished leg
      // lands with a visible full stop.
      ping(state.fx, ship.x, ship.y, '240,189,74');
      floater(state.fx, ship.x, ship.y - 40, 'ON STATION', '#ffe9b0');
    } else if (ev.type === 'sling') {
      audio.playSling();
      floater(state.fx, ship.x, ship.y - 38, 'SLINGSHOT!', '#cfc4ff');
      log(`Gravity slingshot around <b>${ev.site.name}</b> — free speed.`);
      pilotNoteOnce('sling', '<b>Slingshot!</b> Skimming a gravity well tangentially leaves you faster than you arrived — free speed, no fuel burned.');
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
      const site = ev.site;
      const firstSurvey = ship.record.firstSurveyAt === null;
      if (firstSurvey) {
        ship.record.firstSurveyAt = state.elapsed;
        // First-chart bonus: the opening discovery tops the tanks so
        // the second leg starts from strength, not anxiety.
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + 20);
        audio.playFirstChart();
        floater(state.fx, ship.x, ship.y - 56, 'FIRST CHART +20 FUEL', '#ffe9b0', true);
        log('<b>First chart banked.</b> The Service tops your tanks +20 — chain the next survey for a streak, or dock safe.', 'gold');
      } else {
        audio.playDiscovery();
      }
      site.order = chartedCount(state.world);
      state.route.push({ order: site.order, name: site.name, when: hud.clockText(state.elapsed) });
      celebrate(state.fx, site.x, site.y, '240,189,74');
      burst(state.fx, ship.x, ship.y, 24, '70,224,189', 170, 0.9, 2.8);
      addShake(state.fx, 2.5);
      floater(state.fx, site.x, site.y - site.radius - 30, `+${ev.dataGain} DATA`, '#46e0bd', true);
      if (ev.nerve) {
        floater(state.fx, site.x, site.y - site.radius - 58, 'NERVE ×1.5', '#ff7a6b');
        log('<b>Nerve bonus:</b> the Outer Dark paid ×1.5 for surveying on thin tanks.', 'gold');
      }
      if (ev.flare) log('<b>Storm survey:</b> charted inside the solar flare — STORM RIDER honour in reach.', 'gold');
      const boon = grantBoon(ship, site, state.world);
      if (boon) { audio.playBoon(); log(`<b>Boon:</b> ${boon.label}.`, 'gold'); }
      log(`<b>${site.name}</b> surveyed — ${site.kind}. +${ev.dataGain} data${site.alloys ? `, +${site.alloys} alloys` : ''}${site.fuel ? `, +${site.fuel} fuel` : ''}${ship.streak > 1 ? ` · streak ×${ship.streak}` : ''}.`, 'gold');
      const sectorDone = checkSector(site);
      checkLateEvents();
      settleCleanFinish();
      const nextSite = triangulate(site);
      if (ship.streak === 3) pilotNoteOnce('streak3', '<b>Streak ×3!</b> Chained surveys multiply data. Docking banks the streak but resets it — the fuel tick says whether you can afford one more leg.', 2);
      const charted = chartedCount(state.world);
      const total = surveyTotal(state.world);
      if (!sectorDone) {
        if (charted === 1) hud.showMilestone('FIRST SITE CHARTED — 12 TO GO');
        else if (charted === 5) hud.showMilestone('CHART 5/13 — THE VERGE OPENS UP');
        else if (charted === 9) hud.showMilestone('CHART 9/13 — ONLY THE OUTER DARK REMAINS');
        else if (charted === total - 1) hud.showMilestone('ONE SITE LEFT — BRING THE CHART HOME');
      }
      refreshQuests();
      hud.showDiscovery(site, { charted, total, dataGain: ev.dataGain, boon, nextSite, sectorDone, firstSurvey, nerve: ev.nerve });
      state.mode = 'discovery';
    }
  }
}

function doScan() {
  const found = fireScan(state.ship, state.world);
  if (!found) return;
  audio.playScan();
  if (found.length) {
    audio.playContact();
    for (const s of found) ping(state.fx, s.x, s.y);
    log(`Long-range scan: <b>${found.length} new contact${found.length > 1 ? 's' : ''}</b> — ${found.map((s) => s.name).join(', ')}.`);
  } else log('Long-range scan: no new contacts in range. Fly further out.');
  refreshQuests();
}

function doInteract() {
  const ship = state.ship;
  const site = ringSite(ship, state.world);
  if (!site) return;
  if (site.home) {
    const banked = dockShip(ship);
    audio.playDock();
    burst(state.fx, ship.x, ship.y, 20, '240,189,74', 140, 0.7, 2.6);
    floater(state.fx, ship.x, ship.y - 34, 'REFUELLED · REPAIRED', '#f0bd4a');
    log(`<b>Docked at Port Meridian.</b> Fuel and hull restored.${banked > 1 ? ` Streak ×${banked} banked and reset.` : ''}`, 'gold');
    refreshQuests();
    return;
  }
  if (!site.surveyed && !ship.surveying) {
    if (speedOf(ship) > SURVEY_SPEED_CAP) {
      hud.setPrompt('Too fast to survey — brake inside the orbit ring');
      return;
    }
    ship.surveying = site;
    ship.surveyProgress = 0;
    ship.surveyTick = 0;
    state.reachedFirstRing = true;
    refreshQuests();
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
      hud.hideDiscovery();
      state.mode = 'play';
      checkEnd();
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
    else {
      drawChart(chartCtx, state.world, state.ship, objective());
      hud.showChart(chartedCount(state.world), surveyTotal(state.world), objective());
    }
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
  hud.hideDiscovery();
  if (state.mode === 'discovery') { state.mode = 'play'; checkEnd(); }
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
  const charted = chartedCount(state.world);
  const total = surveyTotal(state.world);
  const target = objective();
  hud.updateHud(state.ship, charted, total, state.elapsed, liveScore(), state.contract, fuelHome(state.world, state.ship), state.world.flare || 0);
  hud.updateObjective(target, state.ship, charted, total, hiddenLeft(), verdictNow(), whyLine(target), {
    nerve: nerveLive(state.ship, target),
    finalApproach: charted === total - 1,
  });
  hud.updateSectors(SECTORS.map((s) => ({ label: s.name, css: s.css, ...sectorTally(state.world, s.id) })));
}

let last = performance.now();
let frozen = false;

function frame(now) {
  if (frozen) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (!state.world) {
    newSurvey();
    state.cam.x = state.ship.x;
    state.cam.y = state.ship.y;
  }
  if (state.mode === 'start') {
    // Attract camera: a slow orbit between port and the first planet,
    // so the briefing screen already shows the game it promises.
    const home = state.world.sites[0];
    const first = state.world.sites[1];
    const midX = (home.x + first.x) / 2;
    const midY = (home.y + first.y) / 2;
    state.cam.x = midX + Math.cos(state.time * 0.07) * 260;
    state.cam.y = midY + Math.sin(state.time * 0.05) * 170;
    state.cam.zoom = 0.72;
    state.ship.x = home.x + Math.cos(state.time * 0.22) * 150;
    state.ship.y = home.y - 150 + Math.sin(state.time * 0.22) * 60;
    state.ship.angle = state.time * 0.22 + Math.PI / 2;
    state.ship.thrustLevel = 0.55;
    if (Math.random() < 0.5) thrustSpark(state.fx, state.ship);
  }
  if (state.mode === 'play') {
    state.elapsed += dt;
    if (state.world.flare > 0) state.world.flare = Math.max(0, state.world.flare - dt);
    const wheel = takeWheel();
    if (wheel) state.cam.zoom = Math.max(0.5, Math.min(1.7, state.cam.zoom * (wheel > 0 ? 0.88 : 1.14)));
    const click = takeClick();
    if (click && !hud.chartOpen()) {
      const w = screenToWorld(click.x, click.y);
      state.ship.course = {
        x: Math.max(30, Math.min(MAP_W - 30, w.x)),
        y: Math.max(30, Math.min(MAP_H - 30, w.y)),
      };
      if (!state.hasFlown) { state.hasFlown = true; hud.hideLaunchBanner(); }
      ping(state.fx, state.ship.course.x, state.ship.course.y, '240,189,74');
      log('Course set. Autopilot engaged — thrust keys take the helm back.');
    }
    const thrust = thrustVector();
    if ((thrust.x !== 0 || thrust.y !== 0) && !state.hasFlown) {
      state.hasFlown = true;
      hud.hideLaunchBanner();
    }
    const events = [];
    stepShip(state.ship, state.world, thrust, boosting(), dt, events, state.contract);
    if (state.shotHold) state.shotHold();
    handleEvents(events);
    if (state.ship.thrustLevel > 0) thrustSpark(state.fx, state.ship);
    if (state.ship.surveying) surveyMote(state.fx, state.ship.surveying, state.ship);
    audio.setThrustLevel(state.ship.thrustLevel);
    followCamera(state.cam, state.ship, state.viewW, state.viewH, dt);
    const site = ringSite(state.ship, state.world);
    const inRing = !!(site && !site.home && !site.surveyed);
    if (inRing && !state.wasInRing) {
      ping(state.fx, site.x, site.y, '70,224,189');
      if (!state.reachedFirstRing) {
        state.reachedFirstRing = true;
        refreshQuests();
      }
      pilotNoteOnce('ring', '<b>You are in the orbit ring.</b> Brake below survey speed, press <b>E</b> (or SURVEY), and hold position for two seconds.', 2);
    }
    state.wasInRing = inRing;
    if (state.ship.inLane) {
      pilotNoteOnce('lane', '<b>Solar wind caught:</b> the lane pushes you for free — tanks untouched. Ride it, or thrust across it; the forecast already prices both.');
      refreshQuests();
    }
    if (state.ship.fuel < 25 && state.ship.fuel > 0) {
      pilotNoteOnce('lowfuel', '<b>Fuel under 25.</b> The white tick on the gauge is the trip home. Ice shards give +16, the comet +20 — or follow the gold beam back to Port Meridian.', 3);
    }
    if (state.ship.surveying) hud.setPrompt(`Surveying ${state.ship.surveying.name}… ${Math.floor(state.ship.surveyProgress * 100)}%`);
    else if (site && site.home) hud.setPrompt('Press E to dock — refuel & repair');
    else if (site && !site.surveyed) hud.setPrompt(speedOf(state.ship) > SURVEY_SPEED_CAP ? `Brake to survey ${site.name}` : `Press E to survey ${site.name}`);
    else if (state.ship.fuel < 20) hud.setPrompt('Fuel low — find ice shards or return to Port Meridian');
    else hud.setPrompt('');
    if (state.mode === 'play') checkEnd(dt);
  }
  stepFx(state.fx, dt);
  drawScene(
    ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, state.time, state.fx,
    state.mode === 'start' ? state.world.sites[1] : objective(),
    state.mode === 'start' ? null : verdictNow(),
    state.mode === 'start',
  );
  if (state.mode === 'play' || state.mode === 'discovery' || state.mode === 'paused') refreshHud();
}

requestAnimationFrame(frame);

if (shot) {
  startGame();
  applyShot(shot, {
    state, log, surveySiteInstant, endGame,
    drawChartNow: () => drawChart(chartCtx, state.world, state.ship, objective()),
    hud, fx: state.fx, pickContract,
  });
  refreshHud();
  drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, 12, state.fx, objective(), verdictNow());
}

// Test/screenshot hook: lets the harness drive real play and freeze
// deterministic stills of it.
window.__cartographer = {
  state, startGame, objective, pickContract, surveySiteInstant, questState, checkLateEvents,
  charted: () => chartedCount(state.world),
  freezeFrame() {
    drawScene(ctx, state.world, state.ship, state.cam, state.viewW, state.viewH, state.time, state.fx, objective(), verdictNow());
    frozen = true;
  },
};
