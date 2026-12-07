// STARLIGHT CARTOGRAPHER — boot, phase machine and every player action.

import { SITES, siteById, sectorUnlocked, WORMHOLE_PAIR } from "./sites.js";
import { newRun, rng, applyDelta, addLog, surveyedCount, checkEnding } from "./state.js";
import { questStates, activeQuest, contractProgress, contractVoid, fillContracts, RELAY_STAGES, RELAY_NUMERALS, startRelay, relayMet, relayObjective } from "./missions.js";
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

// Claims finished charter steps, contracts and relay stages, paying
// each reward once; void contracts lapse and the board refills.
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
  advanceRelay();
}

// The relay chain: laid when charter step 1 lands, paid stage by stage,
// re-laid with fresh marks when a chain completes. A stage surveyed
// early still counts — the guild pays for the chart, not the order.
function advanceRelay() {
  if (!state.relay && state.questsClaimed.q1) {
    if (startRelay(state)) {
      const r = state.relay;
      addLog(state, `RELAY CHAIN ${r.chain} LAID — survey ${siteById(r.nearId).name}, sell ${r.sellNeed} samples, survey ${siteById(r.farId).name}. Paid at every stage.`, "quest");
      crewSay(state, "relayStart");
    }
  }
  let guard = 0;
  while (state.relay && relayMet(state) && guard++ < 4) {
    const r = state.relay;
    const stageDef = RELAY_STAGES[r.stage];
    applyDelta(state, stageDef.reward);
    if (r.stage === 2) {
      state.stats.relays += 1;
      state.relay = null;
      addLog(state, `RELAY COMPLETE — chain ${r.chain} flown: ${siteById(r.nearId).name}, ${r.sellNeed} samples sold, ${siteById(r.farId).name}. ${stageDef.rewardText}.`, "quest");
      showBanner("RELAY COMPLETE", `${stageDef.rewardText} · chain ${r.chain} flown`);
      crewSay(state, "relayDone");
      sfx.quest();
      if (startRelay(state)) {
        const n = state.relay;
        addLog(state, `A fresh relay is laid: survey ${siteById(n.nearId).name}, sell ${n.sellNeed} samples, survey ${siteById(n.farId).name}.`, "quest");
      }
    } else {
      const doneNumeral = RELAY_NUMERALS[r.stage];
      r.stage += 1;
      if (r.stage === 1) r.sellBase = state.soldSamples;
      const next = relayObjective(state);
      addLog(state, `RELAY ${doneNumeral} COMPLETE — ${stageDef.rewardText}. Next: ${next.text}.`, "quest");
      showBanner(`RELAY ${doneNumeral} COMPLETE`, `${stageDef.rewardText} · next: ${next.text}`);
      crewSay(state, "relayStage");
      sfx.trade();
    }
  }
}

// Arrival bookkeeping: escort pods delivered, Ilo marks new sectors.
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

// After an action: end the run if it ended, else repaint (and maybe
// interrupt with a chart event at the given odds).
function settle(eventP) {
  if (!endIfNeeded()) { render(); if (eventP) maybeEvent(eventP); }
}

// Log + banner in one breath, for arrivals, surveys and sales.
function report(banner, sub, logText, kind = "find") {
  if (logText) addLog(state, logText, kind);
  showBanner(banner, sub);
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
    settle();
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
  report(`${site.name.toUpperCase()} SCANNED`, "Its haul is on the site card.", `Probe away — ${site.name} resolved: ${site.lore}${extra}`);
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
    report(`ARRIVED — ${site.name.toUpperCase()}`, "The gyre carried us free.", `We rode the gyre from ${from.name} to ${site.name} — a heartbeat of violet dark.`);
    crewSayOnce(state, "gyreRide");
    onArrived(site);
    claimProgress();
    settle(0.25);
    return;
  }
  state.fuel -= route.fuel;
  state.sols = Math.max(0, state.sols - route.sols);
  flight = startFlight(state, from, site);
  state.phase = "flight";
  sfx.launch();
  addLog(state, `Launched ${from.name} → ${site.name} (${route.fuel} fuel, ${route.sols} sol${route.sols > 1 ? "s" : ""}).`, "");
  render();
}

function arriveFlight(overshot) {
  const to = flight.to;
  state.at = to.id;
  state.selected = to.id;
  state.phase = "chart";
  if (overshot) applyDelta(state, { fuel: -4 });
  sfx.arrive();
  report(`ARRIVED — ${to.name.toUpperCase()}`, state.surveyed[to.id] ? "Already surveyed" : "Survey it, or plot the next jump",
    overshot ? `Overshot ${to.name}, burned back (−4 fuel). The ring forgives.` : `Arrived at ${to.name}. ${state.surveyed[to.id] ? "Already charted — the log remembers." : "Ready to survey."}`,
    overshot ? "bad" : "");
  flight = null;
  onArrived(to);
  claimProgress();
  settle(0.3);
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

// ---- Derelict boarding ----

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
    report(`WITHDREW — ${site.name.toUpperCase()}`, b.lootLines.length ? `Salvage kept: ${b.lootLines.join(", ")}` : "Board again when ready", `We withdrew from the ${site.name} with ${b.lootLines.join(", ") || "empty hands"}. She keeps the rest until we board again.`, "bad");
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
  settle(0.3);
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
  settle(0.35);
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
    settle(0.3);
    return;
  } else if (r === "failed") {
    anomaly = null;
    state.phase = "chart";
    applyDelta(state, { hull: -8 });
    addLog(state, "The anomaly scan collapsed in static (−8 hull). The chord is still there, waiting for a steadier hand.", "bad");
    sfx.pulseMiss();
    settle();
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
  settle();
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
  report("UPGRADE FITTED", u.label, `Fitted: ${u.label}. The Lumen feels it at once.`, "quest");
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

function hideTitle() { document.getElementById("title-screen").classList.add("hidden"); }

function begin() {
  if (state.phase !== "title") return;
  state.phase = "chart";
  hideTitle();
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
  hideTitle();
  state.phase = "chart";
  fillContracts(state);
  addLog(state, "A new charter is sealed: chart 24 sites, finish the 7 steps, bring home the First Light.", "quest");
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
      settle();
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

// Fixed-step simulation (1/60s slices), so flight keeps real time.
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
addLog(state, "Charter sealed: chart 24 sites in 50 sols, finish the 7 steps, bring home the First Light.", "quest");
addLog(state, "Vesper Prime is plotted. Amber ring: fuel range. Teal ring: still reaches a depot.", "");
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
  // Screenshot staging: a real flight, mid-lane under thrust.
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
  if (shotName !== "cover") hideTitle();
  renderTitleQuest(state);
  render();
}

requestAnimationFrame(loop);
