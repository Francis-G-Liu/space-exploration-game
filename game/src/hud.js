// DOM panels: resource figures, quest chain, contract board, site card, log.

import { SECTORS, siteById, sectorUnlocked, gateHint } from "./sites.js";
import { capsFor, surveyedCount, finalScore, gradeFor, honours } from "./state.js";
import { questStates, activeQuest, contractProgress } from "./missions.js";
import { routeInfo } from "./chart.js";
import { TRADE, UPGRADES, sellValue } from "./survey.js";

const $ = (id) => document.getElementById(id);
const HAZARD_WORDS = ["calm", "light rocks", "rocky", "brutal rocks"];
const KIND_WORDS = { depot: "Depot", planet: "Planet", derelict: "Derelict", anomaly: "Anomaly", station: "Station", wormhole: "Gyre whirlpool", vault: "Sealed vault", heart: "The heart" };

export function renderResources(state) {
  const caps = capsFor(state);
  setBar("res-fuel", state.fuel, caps.fuel);
  setBar("res-hull", state.hull, caps.hull);
  setNum("res-probes", state.probes);
  setNum("res-samples", `${state.samples}/${caps.samples}`);
  setNum("res-credits", state.credits);
  setNum("res-keys", `${"★".repeat(state.starKeys)}${"☆".repeat(3 - state.starKeys)}`);
  setNum("res-sols", state.sols);
  $("res-fuel").classList.toggle("low", state.fuel <= 22);
  $("res-hull").classList.toggle("low", state.hull <= 30);
  $("res-sols").classList.toggle("low", state.sols <= 8);
}

function setBar(id, value, cap) {
  const el = $(id);
  el.querySelector("b").textContent = `${value}/${cap}`;
  el.querySelector(".bar i").style.width = `${Math.max(0, Math.min(100, (value / cap) * 100))}%`;
}

function setNum(id, value) { $(id).querySelector("b").textContent = value; }

export function renderQuestBar(state) {
  const states = questStates(state);
  const activeIdx = states.findIndex((q) => !q.done);
  $("questbar").innerHTML = states.map((q, i) => `
    <div class="quest-step ${q.done ? "done" : i === activeIdx ? "active" : ""}">
      <div class="q-num">CHARTER ${i + 1}/7${q.starKey ? " · ★ STAR KEY" : ""}</div>
      <div class="q-title">${q.title}</div>
      <div class="q-goal">${q.done ? "Complete" : `${q.goal} (${q.got}/${q.need})`}</div>
    </div>`).join("");
}

export function renderTitleQuest(state) {
  const active = activeQuest(state);
  const el = $("title-quest");
  if (!active) { el.innerHTML = `<div class="tq-label">CHARTER</div><b>Complete — the reach is charted.</b>`; return; }
  el.innerHTML = `<div class="tq-label">CHARTER STEP ${active.index + 1} OF 7</div><b>${active.title}:</b> ${active.goal} (${active.got}/${active.need}) — reward: ${active.rewardText}.`;
}

export function renderSiteCard(state) {
  const site = siteById(state.selected);
  const here = siteById(state.at);
  const card = $("sitecard");
  if (!site) { card.innerHTML = ""; return; }
  const known = state.scanned[site.id] || state.surveyed[site.id];
  const locked = !sectorUnlocked(state, site.sector);
  const route = routeInfo(state, site);
  const sector = SECTORS[site.sector];
  let routeLine;
  if (site.id === state.at) routeLine = `<div class="site-route">You are here — ${here.name}.</div>`;
  else if (locked) routeLine = `<div class="site-route bad">${gateHint(site.sector)}</div>`;
  else if (route.ok) routeLine = `<div class="site-route">${route.wormhole ? "Ride the gyre: free · 1 sol" : `Route: ${route.fuel} fuel · ${route.sols} sol${route.sols > 1 ? "s" : ""} · ${HAZARD_WORDS[site.hazard]}`}</div>`;
  else routeLine = `<div class="site-route bad">${route.reason}</div>`;
  const yieldLine = known ? `<div class="yield-line">Survey haul: ${yieldText(site)}</div>` : `<div class="yield-line">Unscanned — spend a probe (S) to reveal its haul.</div>`;
  const surveyedTag = state.surveyed[site.id] ? " · ✓ surveyed" : "";
  card.innerHTML = `
    <div class="site-name" style="color:${sector.color}">${known || locked ? site.name : "Uncharted site"}</div>
    <div class="site-meta">${KIND_WORDS[site.kind]} · ${sector.name} · hazard: ${HAZARD_WORDS[site.hazard]}${surveyedTag}</div>
    <div class="site-lore">${known || locked ? site.lore : "A blip on the long scan. Something is out there, worth reaching."}</div>
    ${yieldLine}${routeLine}`;
}

function yieldText(site) {
  const y = site.yield || {};
  const parts = [];
  if (y.samples) parts.push(`${y.samples} samples`);
  if (y.fuel) parts.push(`+${y.fuel} fuel`);
  if (y.probes) parts.push(`+${y.probes} probes`);
  if (y.hull) parts.push(`+${y.hull} hull`);
  if (y.credits) parts.push(`${y.credits} credits`);
  if (site.key === "driftKey") parts.push("the DRIFT KEY");
  if (site.key === "cinderCipher") parts.push("the CINDER CIPHER");
  if (site.kind === "vault") parts.push("needs 3 star keys to open");
  if (site.kind === "wormhole") parts.push("chart both mouths to ride free");
  return parts.join(", ") || "a quiet landing";
}

// Action buttons depend on phase and place; main.js wires the clicks.
export function renderActions(state, ui) {
  const el = $("actions");
  const site = siteById(state.selected);
  const here = siteById(state.at);
  const buttons = [];
  if (state.phase === "chart" && site) {
    const route = routeInfo(state, site);
    const known = state.scanned[site.id] || state.surveyed[site.id];
    if (site.id !== state.at) {
      buttons.push(`<button id="act-launch" class="primary" ${route.ok ? "" : "disabled"}>${route.wormhole ? "RIDE THE GYRE" : `LAUNCH → ${site.name}`}</button>`);
      if (!known && sectorUnlocked(state, site.sector)) {
        buttons.push(`<button id="act-scan" ${state.probes > 0 ? "" : "disabled"}>SCAN (1 probe)</button>`);
      }
    } else if (!state.surveyed[here.id]) {
      if (here.kind === "anomaly") buttons.push(`<button id="act-anomaly" class="primary">BEGIN ANOMALY SCAN</button>`);
      else if (here.kind === "vault" && state.starKeys < 3) buttons.push(`<button disabled>VAULT SEALED — ${state.starKeys}/3 STAR KEYS</button>`);
      else buttons.push(`<button id="act-survey" class="primary">SURVEY ${here.name.toUpperCase()}</button>`);
    }
    if (here.kind === "depot" && site.id === state.at) {
      if (state.samples > 0) buttons.push(`<button id="act-sell" class="trade">SELL ${state.samples} SAMPLES (+${sellValue(state, here)} cr)</button>`);
      for (const t of TRADE) {
        buttons.push(`<button id="act-buy-${t.id}" class="trade" ${state.credits >= t.price ? "" : "disabled"}>${t.label} · ${t.price} cr</button>`);
      }
      for (const u of UPGRADES) {
        if (!state.upgrades[u.id]) buttons.push(`<button id="act-up-${u.id}" class="trade" ${state.credits >= u.price ? "" : "disabled"}>${u.label} · ${u.price} cr</button>`);
      }
    }
  } else if (state.phase === "flight") {
    buttons.push(`<button disabled>IN FLIGHT — hold mouse / W to thrust</button>`);
  } else if (state.phase === "anomaly") {
    buttons.push(`<button id="act-pulse" class="primary">PULSE (Space)</button>`);
  } else if (state.phase === "survey") {
    buttons.push(`<button disabled>SURVEYING…</button>`);
  }
  el.innerHTML = buttons.join("");
  if (ui && ui.onActionsRendered) ui.onActionsRendered();
}

export function renderContracts(state) {
  $("contracts").innerHTML = state.contracts.map((c) => {
    const got = contractProgress(state, c);
    return `<div class="contract-card">
      <div class="c-title">${c.title}</div>
      <div class="c-meta">${got}/${c.need} · <span class="c-reward">${c.rewardText}</span></div>
      <div class="c-bar"><i style="width:${(got / c.need) * 100}%"></i></div>
    </div>`;
  }).join("");
}

export function renderLog(state) {
  $("log").innerHTML = state.log.map((e) => `<li class="${e.kind}"><span class="sol">SOL ${e.sol}</span> ${e.text}</li>`).join("");
}

export function renderAll(state, ui) {
  renderResources(state);
  renderQuestBar(state);
  renderSiteCard(state);
  renderActions(state, ui);
  renderContracts(state);
  renderLog(state);
}

let bannerTimer = null;
export function showBanner(text, sub = "") {
  const b = $("banner");
  b.innerHTML = sub ? `${text}<small>${sub}</small>` : text;
  b.classList.remove("hidden");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add("hidden"), 3200);
}

export function showEventModal(ev, onChoice) {
  const card = $("modal-card");
  card.innerHTML = `
    <div class="m-kicker">${ev.kicker}</div>
    <h2>${ev.title}</h2>
    <p>${ev.body}</p>
    <div class="m-choices">${ev.choices.map((c, i) => `<button data-choice="${i}"><b>${c.label}</b> — ${c.detail}</button>`).join("")}</div>`;
  $("modal").classList.remove("hidden");
  card.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => { hideModal(); onChoice(Number(btn.dataset.choice)); });
  });
}

export function hideModal() { $("modal").classList.add("hidden"); }

export function renderDebrief(state, ending, onRestart) {
  const { total, lines } = finalScore(state);
  const won = ending.kind === "win";
  const grade = gradeFor(total, won);
  const seals = honours(state);
  const quests = questStates(state);
  const card = $("modal-card");
  card.innerHTML = `
    <div class="m-kicker">EXPEDITION DEBRIEF · ${surveyedCount(state)}/24 SITES CHARTED</div>
    <h2>${ending.title}</h2>
    <div style="display:flex;gap:16px;align-items:center">
      <div class="grade">${grade}</div>
      <p>${ending.text}</p>
    </div>
    <div class="score-lines">
      ${lines.map(([label, v]) => `<div><span>${label}</span><b>${v}</b></div>`).join("")}
      <div class="total"><span>FINAL SCORE</span><span>${total}</span></div>
    </div>
    <div class="stat-grid">
      <div><label>SITES</label><b>${surveyedCount(state)}/24</b></div>
      <div><label>SAMPLES SOLD</label><b>${state.soldSamples}</b></div>
      <div><label>CONTRACTS</label><b>${state.contractsDone}</b></div>
      <div><label>JUMPS</label><b>${state.stats.jumps}</b></div>
      <div><label>HULL STRIKES</label><b>${state.stats.hits}</b></div>
      <div><label>SCANS</label><b>${state.stats.scans}</b></div>
      <div><label>EVENTS MET</label><b>${state.stats.eventsSeen}</b></div>
      <div><label>SOLS USED</label><b>${50 - state.sols}</b></div>
    </div>
    <div class="chain-recap">${quests.map((q, i) => `<span class="${q.done ? "done" : ""}">${q.done ? "✓" : "○"} ${i + 1}. ${q.title}</span>`).join(" &nbsp;·&nbsp; ")}</div>
    <div class="honours">${seals.map((s) => `<span class="honour-chip ${s.earned ? "" : "missed"}">${s.label}</span>`).join("")}</div>
    <button class="restart-btn" id="restart-btn">NEW EXPEDITION (R)</button>`;
  $("modal").classList.remove("hidden");
  $("restart-btn").addEventListener("click", onRestart);
}
