// STARLIGHT CARTOGRAPHER — boot, phase machine and every player action.

import { SITES, siteById, sectorUnlocked, WORMHOLE_PAIR } from "./sites.js";
import { newRun, rng, applyDelta, addLog, surveyedCount, checkEnding } from "./state.js";
import { questStates, activeQuest, contractProgress, contractVoid, fillContracts } from "./missions.js";
import { pickEvent } from "./events.js";
import { drawChart, chartHitTest, routeInfo } from "./chart.js";
import { startFlight, stepFlight, drawFlight } from "./flight.js";
import { startSurvey, stepSurvey, drawSurvey, surveyHaul, startAnomaly, stepAnomaly, pulseAnomaly, drawAnomaly, TRADE, UPGRADES, sellSamples } from "./survey.js";
import { isBoardable, startBoarding, chooseBoarding, drawBoarding } from "./boarding.js";
import { crewSay, crewSayOnce, crewSectorLine, crewWarnings } from "./crew.js";
import { renderAll, renderTitleQuest, showBanner, showEventModal, showBoardingModal, hideModal, renderDebrief } from "./hud.js";
import { makeStars } from "./scenes.js";
import { makeInput, bindInput } from "./input.js";
import { sfx } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shotName = params.get("shot");

let state = newRun(seed);
let stars = makeStars(seed * 977 + 13, 240, canvas.width, canvas.height);
let flight = null, survey = null, anomaly = null, boarding = null;
let modalOpen = false, frozen = false, t = 0, lastTs = 0;
const input = makeInput();

const ui = { onActionsRendered: bindActionButtons };

function render() {
  crewWarnings(state);
  renderAll(state, ui);
}

// Claims every finished charter step and contract, paying rewards once.
// Contracts that can no longer be fulfilled (a scanned blind target, a
// closed gyre window) lapse here and the board refills.
function claimProgress() {
  for (const q of questStates(state)) {
    if (q.done && !q.claimed) {
      state.questsClaimed[q.id] = true;
      applyDelta(state, q.reward);
      if (q.starKey) state.starKeys = Math.min(3, state.starKeys + 1);
      addLog(state, `CHARTER STEP COMPLETE — ${q.title}. ${q.rewardText}.`, "quest");
      showBanner(`CHARTER: ${q.title.toUpperCase()}`, q.rewardText);
      crewSay(state, `quest_${q.id}`);
      sfx.quest();
    }
  }
  for (const c of [...state.contracts]) {
    const voidLine = contractVoid(state, c);
    if (voidLine) {
      state.contracts = state.contracts.filter((x) => x.id !== c.id);
      addLog(state, voidLine, "bad");
    }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of [...state.contracts]) {
      if (contractProgress(state, c) >= c.need) {
        state.contracts = state.contracts.filter((x) => x.id !== c.id);
        state.contractsDone += 1;
        applyDelta(state, c.reward);
        if (c.kind === "escort") { state.stats.escorts += 1; crewSay(state, "escortDone"); }
        if (c.kind === "blind") crewSay(state, "blindDone");
        if (c.kind === "gyre") crewSay(state, "gyreRaceDone");
        addLog(state, `CONTRACT FULFILLED — ${c.title}. ${c.rewardText}. The board draws a fresh offer.`, "quest");
        showBanner("CONTRACT FULFILLED", `${c.title} · ${c.rewardText}`);
        sfx.trade();
        changed = true;
      }
    }
  }
  fillContracts(state);
}

// Arrival bookkeeping shared by flight and gyre arrivals: escort pods
// count as delivered, and Ilo marks first entry into each sector.
function onArrived(site) {
  for (const c of state.contracts) {
    if (c.kind === "escort" && c.targetId === site.id) c.delivered = true;
  }
  crewSectorLine(state, site.sector);
}

function endIfNeeded() {
  const ending = checkEnding(state);
  if (ending && !state.over) finishExpedition(ending);
  return !!ending;
}

function finishExpedition(ending) {
  const final = ending || checkEnding(state) || { kind: "win", title: "THE CROWN IS CHARTED", text: "First Light is on the chart and the charter is complete." };
  boarding = null;
  state.over = true;
  state.ending = final;
  state.phase = "end";
  modalOpen = true;
  sfx.end(final.kind === "win");
  render();
  renderDebrief(state, final, newExpedition);
}

function maybeEvent(p) {
  if (state.over || modalOpen || state.phase !== "chart") return;
  if (rng(state) >= p) return;
  const ev = pickEvent(state);
  state.stats.eventsSeen += 1;
  modalOpen = true;
  sfx.event();
  showEventModal(ev, (i) => {
    const text = ev.choices[i].apply(state);
    addLog(state, text, /−|lost|burst|hail/.test(text) ? "bad" : "find");
    modalOpen = false;
    claimProgress();
    if (!endIfNeeded()) render();
  });
}

function selectSite(id) {
  if (!siteById(id)) return;
  state.selected = id;
  sfx.click();
  render();
}

function scanSelected() {
  const site = siteById(state.selected);
  if (!site || state.phase !== "chart" || modalOpen) return;
  if (state.scanned[site.id] || state.surveyed[site.id]) return;
  if (!sectorUnlocked(state, site.sector)) return;
  if (state.probes <= 0) { showBanner("NO PROBES LEFT", "Buy probes at a depot (8 cr) or survey a station."); return; }
  state.probes -= 1;
  state.stats.scans += 1;
  state.scanned[site.id] = true;
  sfx.scan();
  let extra = "";
  if (state.upgrades.scanner) {
    const near = SITES.filter((s) => s.sector === site.sector && !state.scanned[s.id])
      .sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0];
    if (near) { state.scanned[near.id] = true; extra = ` Deep scanner also resolves ${near.name}.`; }
  }
  addLog(state, `Probe away — ${site.name} resolved: ${site.lore}${extra}`, "find");
  showBanner(`${site.name.toUpperCase()} SCANNED`, "Its haul is on the site card.");
  claimProgress();
  render();
}

function launchSelected() {
  const site = siteById(state.selected);
  if (!site || state.phase !== "chart" || modalOpen) return;
  const route = routeInfo(state, site);
  if (!route.ok) { showBanner("ROUTE REFUSED", route.reason); return; }
  const from = siteById(state.at);
  state.stats.jumps += 1;
  if (route.wormhole) {
    state.sols = Math.max(0, state.sols - 1);
    state.at = WORMHOLE_PAIR[from.id];
    state.selected = state.at;
    sfx.launch();
    addLog(state, `We rode the gyre from ${from.name} to ${site.name} — a heartbeat of violet dark, and the reach folded shut behind us.`, "find");
    showBanner(`ARRIVED — ${site.name.toUpperCase()}`, "The gyre carried us free.");
    crewSayOnce(state, "gyreRide");
    onArrived(site);
    claimProgress();
    if (!endIfNeeded()) { render(); maybeEvent(0.25); }
    return;
  }
  state.fuel -= route.fuel;
  state.sols = Math.max(0, state.sols - route.sols);
  flight = startFlight(state, from, site);
  state.phase = "flight";
  sfx.launch();
  addLog(state, `Launched from ${from.name} toward ${site.name} (${route.fuel} fuel, ${route.sols} sol${route.sols > 1 ? "s" : ""}).`, "");
  render();
}

function arriveFlight(overshot) {
  const to = flight.to;
  state.at = to.id;
  state.selected = to.id;
  state.phase = "chart";
  if (overshot) {
    applyDelta(state, { fuel: -4 });
    addLog(state, `Overshot ${to.name} and burned back (−4 fuel). The arrival ring forgives, eventually.`, "bad");
  } else {
    addLog(state, `Arrived at ${to.name}. ${state.surveyed[to.id] ? "Already charted — the log remembers." : "Ready to survey."}`, "");
  }
  sfx.arrive();
  showBanner(`ARRIVED — ${to.name.toUpperCase()}`, state.surveyed[to.id] ? "Already surveyed" : "Survey it, or plot the next jump");
  flight = null;
  onArrived(to);
  claimProgress();
  if (!endIfNeeded()) { render(); maybeEvent(0.3); }
}

function doSurvey() {
  const here = siteById(state.at);
  if (!here || state.phase !== "chart" || modalOpen || state.surveyed[here.id]) return;
  if (here.kind === "anomaly") { beginAnomaly(false); return; }
  if (here.kind === "vault" && state.starKeys < 3) {
    showBanner("THE VAULT IS SEALED", `It opens to three star keys — you hold ${state.starKeys}. Finish charter steps 2, 4 and 6.`);
    return;
  }
  if (isBoardable(here)) { beginBoarding(); return; }
  survey = startSurvey(here);
  state.phase = "survey";
  sfx.scan();
  render();
}

// ---- Derelict boarding: approach, three rooms, salvage or withdrawal ----

function beginBoarding() {
  const here = siteById(state.at);
  if (!here || !isBoardable(here) || state.surveyed[here.id]) return;
  boarding = startBoarding(state, here);
  state.phase = "boarding";
  modalOpen = true;
  sfx.event();
  crewSay(state, `boarding_${here.id}`);
  render();
  showBoardingModal(state, boarding, chooseBoardingChoice);
}

function chooseBoardingChoice(index) {
  if (!boarding || state.phase !== "boarding") return;
  const before = boarding.room;
  const result = chooseBoarding(state, boarding, index);
  if (result === "done" || result === "withdrew") { finishBoarding(); return; }
  if (boarding.lastKind === "bad" && boarding.room > before) crewSay(state, "boardingHurt");
  sfx.click();
  render();
  showBoardingModal(state, boarding, chooseBoardingChoice);
  endIfNeeded();
}

function finishBoarding() {
  const b = boarding;
  const site = b.site;
  boarding = null;
  modalOpen = false;
  hideModal();
  state.phase = "chart";
  if (b.withdrew) {
    applyDelta(state, b.loot);
    addLog(state, `We withdrew from the ${site.name} with ${b.lootLines.join(", ") || "empty hands"}. She keeps the rest — and her secrets — until we board again.`, "bad");
    showBanner(`WITHDREW — ${site.name.toUpperCase()}`, b.lootLines.length ? `Salvage kept: ${b.lootLines.join(", ")}` : "Board again when ready");
    crewSay(state, "boardingWithdraw");
    sfx.pulseMiss();
  } else {
    state.stats.boardings += 1;
    const lines = surveyHaul(state, site, { delta: b.loot, lines: b.lootLines });
    showBanner(`BOARDED & SURVEYED — ${site.name.toUpperCase()}`, lines.join(" · "));
    crewSay(state, "boardingDone");
    sfx.survey();
  }
  claimProgress();
  if (!endIfNeeded()) { render(); maybeEvent(0.3); }
}

function completeSurvey() {
  const site = survey.site;
  const lines = surveyHaul(state, site);
  survey = null;
  state.phase = "chart";
  sfx.survey();
  if (site.kind === "vault") crewSayOnce(state, "vaultOpen");
  showBanner(`SURVEYED — ${site.name.toUpperCase()}`, lines.join(" · "));
  claimProgress();
  if (!endIfNeeded()) { render(); maybeEvent(0.35); }
}

function beginAnomaly(staged) {
  const here = siteById(state.at);
  if (!here) return;
  anomaly = startAnomaly(state, here);
  if (staged) { anomaly.hits = 2; anomaly.ring = 0.67; }
  state.phase = "anomaly";
  sfx.scan();
  crewSayOnce(state, "anomaly");
  render();
}

function pulse() {
  if (state.phase !== "anomaly" || !anomaly) return;
  const r = pulseAnomaly(anomaly);
  if (r === "hit") { sfx.pulseHit(); showBanner(`PULSE ${anomaly.hits}/3 LOCKED`, "The chord is resolving…"); }
  else if (r === "miss") { sfx.pulseMiss(); }
  else if (r === "done") {
    const site = anomaly.site;
    const lines = surveyHaul(state, site);
    anomaly = null;
    state.phase = "chart";
    sfx.survey();
    showBanner(`ANOMALY RESOLVED — ${site.name.toUpperCase()}`, lines.join(" · "));
    claimProgress();
    if (!endIfNeeded()) { render(); maybeEvent(0.3); }
    return;
  } else if (r === "failed") {
    anomaly = null;
    state.phase = "chart";
    applyDelta(state, { hull: -8 });
    addLog(state, "The anomaly scan collapsed in static (−8 hull). The chord is still there, waiting for a steadier hand.", "bad");
    sfx.pulseMiss();
    if (!endIfNeeded()) render();
    return;
  }
  render();
}

function depotSell() {
  const here = siteById(state.at);
  if (!here || here.kind !== "depot" || state.samples <= 0) return;
  const gain = sellSamples(state, here);
  sfx.trade();
  if (gain >= 150) crewSayOnce(state, "sellBig");
  showBanner(`SOLD — +${gain} CREDITS`, "Samples pay more the further out you carry them.");
  claimProgress();
  if (!endIfNeeded()) render();
}

function depotBuy(id) {
  const t = TRADE.find((x) => x.id === id);
  if (!t || state.credits < t.price) return;
  state.credits -= t.price;
  applyDelta(state, t.delta);
  sfx.trade();
  addLog(state, `Depot trade: ${t.label.toLowerCase()} for ${t.price} credits.`, "");
  render();
}

function depotUpgrade(id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || state.upgrades[id] || state.credits < u.price) return;
  state.credits -= u.price;
  state.upgrades[id] = true;
  sfx.quest();
  addLog(state, `Fitted: ${u.label}. The Lumen feels it at once.`, "quest");
  showBanner("UPGRADE FITTED", u.label);
  render();
}

function bindActionButtons() {
  const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
  bind("act-launch", launchSelected);
  bind("act-scan", scanSelected);
  bind("act-survey", doSurvey);
  bind("act-anomaly", () => beginAnomaly(false));
  bind("act-pulse", pulse);
  bind("act-sell", depotSell);
  for (const tr of TRADE) bind(`act-buy-${tr.id}`, () => depotBuy(tr.id));
  for (const u of UPGRADES) bind(`act-up-${u.id}`, () => depotUpgrade(u.id));
}

function begin() {
  if (state.phase !== "title") return;
  state.phase = "chart";
  document.getElementById("title-screen").classList.add("hidden");
  sfx.launch();
  crewSayOnce(state, "start");
  const active = activeQuest(state);
  if (active) showBanner(`CHARTER ${active.index + 1}/7 — ${active.title.toUpperCase()}`, active.goal);
  render();
}

function newExpedition() {
  state = newRun((seed + Math.floor(Math.random() * 9000) + 1) >>> 0);
  flight = null; survey = null; anomaly = null; boarding = null; modalOpen = false;
  hideModal();
  document.getElementById("title-screen").classList.add("hidden");
  state.phase = "chart";
  fillContracts(state);
  addLog(state, "A new charter is sealed: chart 24 sites, complete the 7-step charter, and bring home the First Light.", "quest");
  api.state = state;
  render();
}

function cycleSite() {
  const open = SITES.filter((s) => sectorUnlocked(state, s.sector));
  const idx = open.findIndex((s) => s.id === state.selected);
  selectSite(open[(idx + 1) % open.length].id);
}

function onKey(code) {
  if (code === "KeyR") { newExpedition(); return; }
  if (boarding && state.phase === "boarding") {
    const digit = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[code];
    if (digit !== undefined) { chooseBoardingChoice(digit); return; }
  }
  if (modalOpen) return;
  if (state.phase === "title") {
    if (code === "Enter" || code === "Space") begin();
    return;
  }
  if (code === "Tab") { cycleSite(); return; }
  if (code === "KeyS") { scanSelected(); return; }
  if (code === "Space") {
    if (state.phase === "anomaly") pulse();
    else if (state.phase === "chart" && state.selected === state.at) doSurvey();
    return;
  }
  if (code === "Enter") {
    if (state.phase === "chart") {
      if (state.selected === state.at) doSurvey();
      else launchSelected();
    } else if (state.phase === "anomaly") pulse();
  }
}

function onPointerDown(x, y) {
  if (modalOpen) return;
  if (state.phase === "chart") {
    const hit = chartHitTest(state, x, y);
    if (hit) {
      if (hit.id === state.selected && hit.id !== state.at) launchSelected();
      else if (hit.id === state.at) doSurvey();
      else selectSite(hit.id);
    }
  } else if (state.phase === "anomaly") {
    pulse();
  }
}

function onPointerMove(x, y) {
  if (state.phase === "flight" && flight && input.pointerDown) {
    const camX = Math.max(0, Math.min(flight.lane - canvas.width + 120, flight.x - 300));
    input.steer = Math.atan2(y - flight.y, x - (flight.x - camX));
  }
}

function step(dt) {
  if (modalOpen || state.over) return;
  if (state.phase === "flight" && flight) {
    if (input.pointerDown) onPointerMove(input.pointerX, input.pointerY);
    const r = stepFlight(flight, dt, input);
    if (r === "hit") {
      const dmg = state.upgrades.plating ? 3 : 6;
      applyDelta(state, { hull: -dmg });
      state.stats.hits += 1;
      sfx.hit();
      showBanner("HULL STRIKE", `Asteroid impact −${dmg} hull. Steer clear of the rocks.`);
      render();
      endIfNeeded();
    } else if (r === "arrived") arriveFlight(false);
    else if (r === "overshot") arriveFlight(true);
  } else if (state.phase === "survey" && survey) {
    if (stepSurvey(survey, dt) === "done") completeSurvey();
  } else if (state.phase === "anomaly" && anomaly) {
    const r = stepAnomaly(anomaly, dt);
    if (r === "miss") { sfx.pulseMiss(); render(); }
    else if (r === "failed") {
      anomaly = null;
      state.phase = "chart";
      applyDelta(state, { hull: -8 });
      addLog(state, "The anomaly scan collapsed in static (−8 hull). The chord is still there, waiting for a steadier hand.", "bad");
      sfx.pulseMiss();
      if (!endIfNeeded()) render();
    }
  }
}

function draw() {
  if (state.phase === "flight" && flight) drawFlight(ctx, state, flight, stars, t);
  else if (state.phase === "survey" && survey) drawSurvey(ctx, state, survey, t);
  else if (state.phase === "anomaly" && anomaly) drawAnomaly(ctx, state, anomaly, stars, t);
  else if (state.phase === "boarding" && boarding) drawBoarding(ctx, state, boarding, stars, t);
  else drawChart(ctx, state, stars, t);
}

// Fixed-step simulation: physics advances in 1/60s slices however slow the
// display runs, so flight and timers keep real time even at a few fps.
const STEP = 1 / 60;
let acc = 0;
function loop(ts) {
  const dt = Math.min(0.3, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  if (!frozen) {
    t += dt;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 20) { step(STEP); acc -= STEP; n += 1; }
    if (n >= 20) acc = 0;
  }
  draw();
  requestAnimationFrame(loop);
}

// ---- boot ----
fillContracts(state);
addLog(state, "Charter sealed: chart 24 sites in 50 sols, complete the 7-step charter, and bring home the First Light.", "quest");
addLog(state, "Vesper Prime is plotted. The amber ring is our fuel range; the teal ring still reaches a depot.", "");
crewSayOnce(state, "start");
renderTitleQuest(state);
render();
document.getElementById("begin-btn").addEventListener("click", begin);
bindInput(canvas, input, { onKey, onPointerDown, onPointerMove });

const api = {
  state,
  selectSite, scanSelected, launchSelected, doSurvey, pulse,
  claimProgress, beginAnomaly, finishExpedition, newExpedition, begin,
  beginBoarding, chooseBoardingChoice,
  surveyedCount: () => surveyedCount(state),
  questState: () => {
    const active = activeQuest(state);
    return { current: active ? active.index + 1 : 8, done: Object.keys(state.questsClaimed).length };
  },
  freezeFrame: () => { frozen = true; draw(); },
  // Screenshot staging: a real flight, advanced mid-lane under thrust.
  stageFlightShot: (fromId, toId) => {
    const from = siteById(fromId), to = siteById(toId);
    state.at = fromId; state.selected = toId;
    flight = startFlight(state, from, to);
    flight.x = flight.lane * 0.52; flight.y = 262;
    flight.vx = 168; flight.vy = -26; flight.angle = -0.14; flight.thrust = 1;
    for (let i = 0; i < 30; i++) flight.trail.push({ x: flight.x - i * 7, y: flight.y + i * 1.4, a: 0.5 });
    flight.trail.reverse();
    state.phase = "flight";
    render();
  },
  get flight() { return flight; },
  get anomaly() { return anomaly; },
  get boarding() { return boarding; },
};
window.__cartographer = api;

if (shotName) {
  applyShot(state, shotName, api);
  if (shotName !== "cover") document.getElementById("title-screen").classList.add("hidden");
  renderTitleQuest(state);
  render();
}

requestAnimationFrame(loop);
