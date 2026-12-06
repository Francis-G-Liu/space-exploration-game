// STARHOLLOW — main flow: chart planning, flight, survey, charter and endings.

import { SITES, siteById, sectorUnlocked, jumpCost, jumpSols } from "./sites.js";
import { MISSIONS, activeMission } from "./missions.js";
import { rollEvent } from "./events.js";
import { newRun, rng, applyDelta, addLog, checkEnding, finalScore, surveyedCount } from "./state.js";
import { makeStarfield } from "./render.js";
import { drawChart, pickSite } from "./chart.js";
import { startFlight, stepFlight, drawFlight } from "./flight.js";
import { canScan, doScan, doSurvey, newAnomalyScan, stepAnomaly, pulseAnomaly, drawAnomaly, depotTrade } from "./survey.js";
import { renderResources, renderMissions, renderLog, renderSiteCard, renderActions, showBanner, showModal, hideModal } from "./hud.js";
import { bindInput, input } from "./input.js";
import { sfx } from "./audio.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const stars = makeStarfield();
let state = newRun(20261204);
let flight = null;
let anomaly = null;
let lastTs = 0;
let chartShipAngle = -Math.PI / 2;

function refresh() {
  renderResources(state);
  renderMissions(state);
  renderSiteCard(state);
  renderActions(state, handlers);
  renderLog(state);
}

function claimMissions() {
  for (const m of MISSIONS) {
    if (!state.missionsClaimed[m.id] && m.progress(state) >= m.need) {
      state.missionsClaimed[m.id] = true;
      applyDelta(state, m.reward);
      addLog(state, `<b>Charter step complete — ${m.title}.</b> Reward: ${m.rewardText}.`, "find");
      showBanner(`✦ ${m.title} complete`);
      sfx.mission();
    }
  }
}

function endIfNeeded() {
  const ending = checkEnding(state);
  if (ending && !state.over) {
    state.over = true;
    state.ending = ending;
    state.phase = "over";
    sfx.setThrust(false);
    const score = finalScore(state);
    const finds = state.log.filter((e) => e.kind === "find").slice(0, 4)
      .map((e) => `<li>${e.text}</li>`).join("");
    showModal(`
      <h2>${ending.title}</h2>
      <p>${ending.text}</p>
      <p class="score">${score} pts</p>
      <p>${surveyedCount(state)}/21 sites charted · ${Object.keys(state.missionsClaimed).length}/6 charter steps · ${state.soldSamples} samples sold · ${state.sols} sols to spare</p>
      <ul style="font-size:13px;line-height:1.6">${finds}</ul>
      <div class="choices"><button id="again">▶ New expedition</button></div>`);
    document.getElementById("again").addEventListener("click", () => {
      hideModal();
      state = newRun((Date.now() % 100000) + 7);
      flight = null; anomaly = null;
      brief();
      refresh();
    });
  }
}

function brief() {
  addLog(state, `<b>Charter accepted.</b> Chart the Starhollow reach in 45 sols: survey the Shoals, ring the Widow's Bell for the drift key, hear Choir Static for the cinder cipher, and chart the First Ember. Fuel is range — sell samples further out for better prices.`);
  showModal(`
    <h2>✦ STARHOLLOW</h2>
    <p>You command the <b>Kestrel of Hours</b>, a charting ship with 45 sols, thin tanks and a six-step charter. The reach holds <b>21 sites across 4 sectors</b> — but the Hollow Drift and the Crown of Cinders are locked behind keys you must earn.</p>
    <p><b>Chart:</b> click a site to plot a route (the amber ring is your fuel range). <b>Scan</b> spends a probe to reveal yield and hazard. <b>Launch</b> flies the route — thrust with <b>W</b>, turn with <b>A/D</b>, drift is real, rocks are rude, and the solar wind pushes sideways.</p>
    <p><b>Survey</b> sites to haul samples, fuel and keys. Samples sell for more the further out you carry them. Anomalies demand a timing scan: pulse when the ring crosses the band.</p>
    <div class="choices"><button id="begin">▶ Begin the expedition</button></div>`);
  document.getElementById("begin").addEventListener("click", hideModal);
}

const handlers = {
  launch() {
    if (state.phase !== "chart" || state.over) return;
    const from = siteById(state.at);
    const to = siteById(state.selected);
    if (to.id === from.id || !sectorUnlocked(state, to.sector)) return;
    const cost = jumpCost(from, to, state);
    if (cost > state.fuel) { showBanner("Not enough fuel for that jump"); sfx.alarm(); return; }
    state.fuel -= cost;
    state.sols -= jumpSols(from, to);
    flight = startFlight(state, from, to);
    state.phase = "flight";
    sfx.launch();
    showBanner(`Jump plotted → ${to.name} (−${cost} fuel)`);
    refresh();
  },
  scan() {
    const site = siteById(state.selected);
    if (!canScan(state, site)) { showBanner(state.probes <= 0 ? "No probes left" : "Cannot scan that site"); return; }
    doScan(state, site);
    sfx.scan();
    showBanner(`Scan complete — ${site.name}`);
    refresh();
  },
  survey() {
    const site = siteById(state.at);
    if (state.surveyed[site.id]) return;
    doSurvey(state, site);
    sfx.discover();
    showBanner(`✦ Discovery — ${site.name}`);
    claimMissions();
    refresh();
    endIfNeeded();
  },
  anomaly() {
    const site = siteById(state.at);
    if (site.kind !== "anomaly" || state.surveyed[site.id]) return;
    if (state.probes <= 0) { showBanner("The anomaly scan needs a probe"); return; }
    state.probes -= 1;
    anomaly = newAnomalyScan(site);
    state.phase = "anomaly";
    sfx.scan();
    refresh();
  },
  trade(action) {
    const site = siteById(state.at);
    const r = depotTrade(state, site, action);
    if (r != null) { sfx.trade(); showBanner(action === "sell" ? `Sold for ${r} credits` : "Trade complete"); }
    refresh();
  },
  cycle(dir) {
    if (state.phase !== "chart") return;
    const idx = SITES.findIndex((s) => s.id === state.selected);
    state.selected = SITES[(idx + dir + SITES.length) % SITES.length].id;
    refresh();
  },
  confirm() {
    if (state.phase === "chart") {
      const site = siteById(state.selected);
      if (site.id === state.at) handlers.survey();
      else handlers.launch();
    }
  },
  scanKey() { if (state.phase === "chart") handlers.scan(); },
  pulse() {
    if (state.phase === "anomaly" && anomaly) {
      const r = pulseAnomaly(anomaly);
      sfx.pulse(r === "hit");
      if (anomaly.done) finishAnomaly();
    }
  },
  pointerDown() {},
  tap(p) {
    if (state.phase === "anomaly") { handlers.pulse(); return; }
    if (state.phase !== "chart") return;
    const site = pickSite(canvas, state, p.x, p.y);
    if (site) { state.selected = site.id; refresh(); }
  },
};

function finishAnomaly() {
  if (!anomaly) return;
  const site = anomaly.site;
  const won = anomaly.won;
  anomaly = null;
  state.phase = "chart";
  if (won) {
    doSurvey(state, site, 2);
    sfx.discover();
    showBanner(`✦ Anomaly resolved — ${site.name}`);
    claimMissions();
  } else {
    addLog(state, `<b>The signal slips away.</b> ${site.name} keeps its secret for now. A probe is gone; the static is patient.`, "bad");
    sfx.alarm();
    showBanner("The signal slips away…");
  }
  refresh();
  endIfNeeded();
}

function arrive() {
  const to = flight.to;
  const hits = flight.hits;
  flight = null;
  state.phase = "chart";
  state.at = to.id;
  state.selected = to.id;
  sfx.setThrust(false);
  sfx.arrive();
  if (hits > 0) {
    const dmg = hits * 4;
    applyDelta(state, { hull: -dmg });
    addLog(state, `<b>Arrival at ${to.name}</b> — ${hits} rock strike${hits > 1 ? "s" : ""} on the way in (−${dmg} hull).`, "bad");
  } else {
    addLog(state, `<b>Arrival at ${to.name}.</b> Clean approach, no strikes.`);
  }
  showBanner(`Arrived — ${to.name}`);
  claimMissions();
  refresh();
  endIfNeeded();
  if (!state.over) maybeEvent(to);
}

function maybeEvent(site) {
  const ev = rollEvent(() => rng(state));
  if (!ev) return;
  showModal(`
    <h2>${ev.title}</h2>
    <p>${ev.text}</p>
    <div class="choices">${ev.choices.map((c, i) => `<button data-i="${i}">${c.label}</button>`).join("")}</div>`);
  for (const btn of document.querySelectorAll("#modal-card button")) {
    btn.addEventListener("click", () => {
      const c = ev.choices[Number(btn.dataset.i)];
      applyDelta(state, c.apply);
      if (c.upgrade) state.upgrades[c.upgrade] = true;
      addLog(state, `<b>${ev.title}.</b> ${c.outcome}`);
      hideModal();
      claimMissions();
      refresh();
      endIfNeeded();
    });
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  const t = ts / 1000;
  if (state.phase === "flight" && flight) {
    const ev = stepFlight(flight, dt, input);
    sfx.setThrust(!!input.thrust);
    if (ev === "hit") { sfx.hit(); showBanner("⚠ Hull strike!", 900); }
    if (ev === "arrived") arrive();
    else if (ev === "overshot") {
      flight = null; state.phase = "chart"; sfx.setThrust(false);
      addLog(state, `<b>Overshot the arrival ring.</b> The Kestrel loops back, tanks lighter and pride dented (−6 fuel).`, "bad");
      applyDelta(state, { fuel: -6 });
      refresh(); endIfNeeded();
    }
    if (flight) drawFlight(ctx, state, flight, stars, t);
  } else if (state.phase === "anomaly" && anomaly) {
    stepAnomaly(anomaly, dt);
    drawAnomaly(ctx, state, anomaly, t);
    if (anomaly.done && !anomaly.finishing) {
      anomaly.finishing = true;
      setTimeout(finishAnomaly, 650);
    }
  } else {
    drawChart(ctx, state, stars, t);
  }
}

// Touch action button label follows the phase.
setInterval(() => {
  const b = document.getElementById("tp-action");
  if (b) b.textContent = state.phase === "anomaly" ? "PULSE" : state.phase === "flight" ? "·" : "SCAN";
}, 400);

bindInput(canvas, handlers);
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  stageShot(shot, { get state() { return state; }, set state(v) { state = v; },
    get flight() { return flight; }, set flight(v) { flight = v; },
    get anomaly() { return anomaly; }, set anomaly(v) { anomaly = v; },
    refresh, claimMissions, endIfNeeded });
} else {
  brief();
}
refresh();
requestAnimationFrame(frame);

// Test hooks for the screenshot/verification harness.
window.__starhollow = {
  get state() { return state; },
  get flight() { return flight; },
  get anomaly() { return anomaly; },
  handlers, siteById,
};
