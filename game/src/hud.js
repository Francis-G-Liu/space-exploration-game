// DOM panels: resources, quest chain, contracts, site card, log.

import { SECTORS, siteById, sectorUnlocked, gateHint } from "./sites.js";
import { capsFor, surveyedCount, finalScore, gradeFor, honours } from "./state.js";
import { questStates, activeQuest, contractProgress, questTarget, RELAY_STAGES, RELAY_NUMERALS, relayObjective } from "./missions.js";
import { routeInfo } from "./chart.js";
import { TRADE, UPGRADES, sellValue, haulParts } from "./survey.js";
import { boardingChoices } from "./boarding.js";
import { NAVIGATOR, crewDebrief } from "./crew.js";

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
  const targetId = activeIdx >= 0 ? questTarget(state, states[activeIdx]) : null;
  const targetName = targetId ? siteById(targetId).name : "";
  $("questbar").innerHTML = states.map((q, i) => `
    <div class="quest-step ${q.done ? "done" : i === activeIdx ? "active" : ""}">
      <div class="q-num">CHARTER ${i + 1}/7${q.starKey ? " · ★ STAR KEY" : ""}</div>
      <div class="q-title">${q.title}</div>
      <div class="q-goal">${q.done ? "Complete" : `${q.goal} (${q.got}/${q.need})${i === activeIdx && targetName ? ` → <b>${targetName}</b>` : ""}`}</div>
    </div>`).join("");
}

const PIP_SHORT = ["Shoals", "Bell", "Verge", "Psalm", "Drift", "Crown", "Light"];

export function renderTitleQuest(state) {
  const active = activeQuest(state);
  const el = $("title-quest");
  const pips = questStates(state).map((q, i) =>
    `<span class="pipwrap ${q.done ? "done" : active && i === active.index ? "active" : ""}" title="${q.title}"><span class="pip">${q.done ? "✓" : i + 1}</span><span class="pip-label">${PIP_SHORT[i]}</span></span>`).join("");
  if (!active) { el.innerHTML = `<div class="tq-label">CHARTER</div><b>Complete — the reach is charted.</b><div class="pips">${pips}</div>`; return; }
  const targetId = questTarget(state, active);
  const nextMark = targetId ? ` Next: <b>${siteById(targetId).name}</b> ★` : "";
  el.innerHTML = `<div class="tq-label">CHARTER STEP ${active.index + 1} OF 7</div><b>${active.title}:</b> ${active.goal} (${active.got}/${active.need}) — reward: ${active.rewardText}.${nextMark}<div class="pips">${pips}</div>`;
  const first = $("title-first");
  if (first) {
    first.textContent = surveyedCount(state) === 0
      ? "First move: Vesper Prime is selected. Press Enter, fly the green ring, survey the glass plains."
      : `Expedition in progress — ${surveyedCount(state)}/24 sites charted, charter step ${active.index + 1} of 7 under way. Take the helm.`;
  }
}

// Navigator strip: Ilo's latest line, always on screen.
export function renderCrew(state) {
  const el = $("crewline");
  if (!el) return;
  el.innerHTML = `<div class="crew-who">${NAVIGATOR}</div><div class="crew-text">“${state.crewLine || "Chart table ready, Captain. Pick a site and we will earn the dark."}”</div>`;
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
  const parts = haulParts(site.yield || {});
  if (site.key === "driftKey") parts.push("the DRIFT KEY");
  if (site.key === "cinderCipher") parts.push("the CINDER CIPHER");
  if (site.kind === "derelict") parts.push("board her — dock, EVA or hail, then 3 rooms of loot and risk");
  if (site.kind === "vault") parts.push("needs 3 star keys to open");
  if (site.kind === "wormhole") parts.push("chart both mouths to ride free");
  return parts.join(", ") || "a quiet landing";
}

// Action buttons depend on phase and place; main.js wires the clicks.
const btn = (id, label, cls = "", dis = false) =>
  `<button ${id ? `id="${id}"` : ""} ${cls ? `class="${cls}"` : ""} ${dis ? "disabled" : ""}>${label}</button>`;

export function renderActions(state, ui) {
  const el = $("actions");
  const site = siteById(state.selected);
  const here = siteById(state.at);
  const buttons = [];
  if (state.phase === "chart" && site) {
    const route = routeInfo(state, site);
    const known = state.scanned[site.id] || state.surveyed[site.id];
    if (site.id !== state.at) {
      buttons.push(btn("act-launch", route.wormhole ? "RIDE THE GYRE" : `LAUNCH → ${site.name}`, "primary", !route.ok));
      if (!known && sectorUnlocked(state, site.sector)) buttons.push(btn("act-scan", "SCAN (1 probe)", "", state.probes <= 0));
    } else if (!state.surveyed[here.id]) {
      if (here.kind === "anomaly") buttons.push(btn("act-anomaly", "BEGIN ANOMALY SCAN", "primary"));
      else if (here.kind === "vault" && state.starKeys < 3) buttons.push(btn("", `VAULT SEALED — ${state.starKeys}/3 STAR KEYS`, "", true));
      else if (here.kind === "derelict") buttons.push(btn("act-survey", `BOARD ${here.name.toUpperCase()} — 3 ROOMS`, "primary"));
      else buttons.push(btn("act-survey", `SURVEY ${here.name.toUpperCase()}`, "primary"));
    }
    if (here.kind === "depot" && site.id === state.at) {
      if (state.samples > 0) buttons.push(btn("act-sell", `SELL ${state.samples} SAMPLES (+${sellValue(state, here)} cr)`, "trade"));
      for (const t of TRADE) buttons.push(btn(`act-buy-${t.id}`, `${t.label} · ${t.price} cr`, "trade", state.credits < t.price));
      for (const u of UPGRADES) if (!state.upgrades[u.id]) buttons.push(btn(`act-up-${u.id}`, `${u.label} · ${u.price} cr`, "trade", state.credits < u.price));
    }
  } else if (state.phase === "flight") buttons.push(btn("", "IN FLIGHT — hold mouse / W to thrust", "", true));
  else if (state.phase === "anomaly") buttons.push(btn("act-pulse", "PULSE (Space)", "primary"));
  else if (state.phase === "survey") buttons.push(btn("", "SURVEYING…", "", true));
  else if (state.phase === "boarding") buttons.push(btn("", "BOARDING — CHOOSE IN THE BOARDING PANEL (keys 1–3)", "", true));
  el.innerHTML = buttons.join("");
  if (ui && ui.onActionsRendered) ui.onActionsRendered();
}

// Relay card above the board; locked until step 1, so the chain is
// part of the first screen's promise.
function relayCard(state) {
  if (state.relay) {
    const r = state.relay;
    const obj = relayObjective(state);
    const pips = RELAY_NUMERALS.map((n, i) =>
      `<span class="r-pip ${i < r.stage ? "done" : i === r.stage ? "active" : ""}">${i < r.stage ? "✓" : n}</span>`).join("");
    const sellBar = r.stage === 1
      ? `<div class="c-bar"><i style="width:${(Math.max(0, state.soldSamples - r.sellBase) / r.sellNeed) * 100}%"></i></div>` : "";
    return `<div class="contract-card relay-card">
      <div class="c-title">RELAY CHAIN ${r.chain} · STAGE ${RELAY_NUMERALS[r.stage]}/III</div>
      <div class="r-pips">${pips}<span class="r-obj">${obj.text}${obj.sub ? ` (${obj.sub})` : ""}</span></div>
      <div class="c-meta">pays <span class="c-reward">${RELAY_STAGES[r.stage].rewardText}</span> · chain total 160 cr</div>
      ${sellBar}
    </div>`;
  }
  if (state.stats.relays > 0) {
    return `<div class="contract-card relay-card done-card">
      <div class="c-title">RELAY CHAIN — ${state.stats.relays} flown</div>
      <div class="c-meta">every mark is charted; the guild rests its couriers</div>
    </div>`;
  }
  return `<div class="contract-card relay-card locked-card">
    <div class="c-title">RELAY CHAIN · LOCKED</div>
    <div class="c-meta">chart the Shoals (step 1) to lay a 3-stage chain: survey → sell → survey, paid per stage</div>
  </div>`;
}

export function renderContracts(state) {
  $("contracts").innerHTML = relayCard(state) + state.contracts.map((c) => {
    const got = contractProgress(state, c);
    let hint = "";
    if (c.kind === "escort") hint = c.delivered ? " · pod delivered" : ` · fly the pod to ${siteById(c.targetId).name}`;
    else if (c.kind === "blind") hint = " · survey it with NO probe scan first";
    else if (c.kind === "gyre") hint = ` · ${Math.max(0, state.sols - c.deadlineSols)} sols left in the window`;
    return `<div class="contract-card">
      <div class="c-title">${c.title}</div>
      <div class="c-meta">${got}/${c.need} · <span class="c-reward">${c.rewardText}</span>${hint}</div>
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
  renderCrew(state);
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
  $("modal").classList.remove("boarding");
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

export function hideModal() { $("modal").classList.add("hidden"); $("modal").classList.remove("boarding"); }

// Boarding panel: approach first, then one room at a time (keys 1–3).
export function showBoardingModal(state, b, onChoice) {
  $("modal").classList.add("boarding");
  const card = $("modal-card");
  const choices = boardingChoices(state, b);
  let head, body;
  if (!b.approach) {
    head = `Boarding the ${b.site.name}`;
    body = b.def.intro;
  } else {
    const room = b.def.rooms[b.room];
    head = `Room ${b.room + 1} of 3 — ${room.name}`;
    body = room.text;
  }
  const last = b.lastText ? `<p class="b-last ${b.lastKind}">${b.lastText}</p>` : "";
  const salvage = b.approach ? `<div class="b-salvage">Salvage so far: <b>${b.lootLines.join(", ") || "nothing yet"}</b> · hull ${state.hull} · probes ${state.probes}</div>` : "";
  card.innerHTML = `
    <div class="m-kicker">DERELICT BOARDING · ${b.site.name.toUpperCase()}${b.approach ? ` · ${b.approach.label.toUpperCase()}` : ""}</div>
    <h2>${head}</h2>
    <p>${body}</p>
    ${last}${salvage}
    <div class="m-choices">${choices.map((c, i) => `<button data-choice="${i}" ${c.disabled ? "disabled" : ""}><b>${i + 1}. ${c.label}</b> — ${c.detail}</button>`).join("")}</div>`;
  $("modal").classList.remove("hidden");
  card.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => onChoice(Number(btn.dataset.choice)));
  });
}

export function renderDebrief(state, ending, onRestart) {
  $("modal").classList.remove("boarding");
  const { total, lines } = finalScore(state);
  const won = ending.kind === "win";
  const grade = gradeFor(total, won);
  const seals = honours(state);
  const quests = questStates(state);
  const card = $("modal-card");
  card.innerHTML = `
    <div class="m-kicker">EXPEDITION DEBRIEF · ${surveyedCount(state)}/24 SITES CHARTED${state.stats.relays ? ` · ${state.stats.relays} RELAY${state.stats.relays > 1 ? "S" : ""} FLOWN` : ""}</div>
    <h2>${ending.title}</h2>
    <div style="display:flex;gap:16px;align-items:center"><div class="grade">${grade}</div><p>${ending.text}</p></div>
    <div class="score-lines">
      ${lines.map(([label, v]) => `<div><span>${label}</span><b>${v}</b></div>`).join("")}
      <div class="total"><span>FINAL SCORE</span><span>${total}</span></div>
    </div>
    <div class="stat-grid">${[
      ["SITES", `${surveyedCount(state)}/24`], ["SAMPLES SOLD", state.soldSamples],
      ["CONTRACTS", state.contractsDone], ["RELAYS", state.stats.relays],
      ["JUMPS", state.stats.jumps], ["DERELICTS BOARDED", state.stats.boardings],
      ["PODS ESCORTED", state.stats.escorts], ["HULL STRIKES", state.stats.hits],
      ["SCANS", state.stats.scans], ["SOLS USED", 50 - state.sols],
    ].map(([label, v]) => `<div><label>${label}</label><b>${v}</b></div>`).join("")}</div>
    <p class="crew-note">${crewDebrief(state, ending, grade)}</p>
    <div class="chain-recap">${quests.map((q, i) => `<span class="${q.done ? "done" : ""}">${q.done ? "✓" : "○"} ${i + 1}. ${q.title}</span>`).join(" &nbsp;·&nbsp; ")}</div>
    <div class="honours">${seals.map((s) => `<span class="honour-chip ${s.earned ? "" : "missed"}">${s.label}</span>`).join("")}</div>
    <button class="restart-btn" id="restart-btn">NEW EXPEDITION (R)</button>`;
  $("modal").classList.remove("hidden");
  $("restart-btn").addEventListener("click", onRestart);
}
