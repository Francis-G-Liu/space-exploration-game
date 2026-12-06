// DOM HUD: resource readouts, charter chips, site card, actions and the log.

import { SECTORS, siteById, sectorUnlocked, gateHint, jumpCost, jumpSols } from "./sites.js";
import { missionStates, activeMission } from "./missions.js";
import { scanReport, DEPOT_PRICES } from "./survey.js";

const $ = (id) => document.getElementById(id);

export function renderResources(state) {
  setBar("res-fuel", state.fuel, 120);
  setBar("res-hull", state.hull, 100);
  setNum("res-probes", state.probes);
  setNum("res-samples", state.samples);
  setNum("res-credits", state.credits);
  setNum("res-morale", state.morale);
  setNum("res-sols", state.sols);
}

function setBar(id, v, max) {
  const el = $(id);
  el.querySelector("b").textContent = `${v}/${max}`;
  el.querySelector(".bar i").style.width = `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  el.classList.toggle("low", v <= max * 0.22);
}

function setNum(id, v) {
  const el = $(id);
  el.querySelector("b").textContent = String(v);
  el.classList.toggle("low", v <= 1 && id !== "res-samples" && id !== "res-credits");
}

export function renderMissions(state) {
  const wrap = $("missions");
  const active = activeMission(state);
  wrap.innerHTML = missionStates(state).map((m, i) => {
    const cls = m.done ? "chip done" : active && active.index === i ? "chip active" : "chip";
    const prog = m.need > 1 ? ` (${Math.min(m.got, m.need)}/${m.need})` : "";
    return `<span class="${cls}" title="${m.goal} — reward: ${m.rewardText}">${i + 1}. ${m.title}${prog}</span>`;
  }).join("");
}

export function renderLog(state) {
  $("log").innerHTML = state.log.map((e) =>
    `<li class="${e.kind}"><span class="sol">sol ${e.sol}</span> ${e.text}</li>`).join("");
}

export function renderSiteCard(state) {
  const site = siteById(state.selected);
  const here = siteById(state.at);
  const sec = SECTORS[site.sector];
  const open = sectorUnlocked(state, site.sector);
  const scanned = !!state.scanned[site.id];
  const surveyed = !!state.surveyed[site.id];
  const cost = jumpCost(here, site, state);
  const sols = jumpSols(here, site);
  const facts = [];
  facts.push(`<span class="fact">kind <b>${site.kind}</b></span>`);
  facts.push(`<span class="fact">hazard <b>${"◆".repeat(site.hazard)}${"◇".repeat(3 - site.hazard)}</b></span>`);
  if (site.id !== here.id) facts.push(`<span class="fact${cost > state.fuel ? " warn" : ""}">jump <b>${cost} fuel · ${sols} sol${sols > 1 ? "s" : ""}</b></span>`);
  if (site.kind === "depot") facts.push(`<span class="fact">samples sell <b>${sec.samplePrice} cr/case</b></span>`);
  if (surveyed) facts.push(`<span class="fact"><b>✓ charted</b></span>`);
  else if (scanned) facts.push(`<span class="fact"><b>scanned</b></span>`);
  $("sitecard").innerHTML = `
    <div class="sector">${sec.name.toUpperCase()}${open ? "" : " · LOCKED"}</div>
    <h2>${site.name}</h2>
    <p>${open ? site.lore : gateHint(site.sector)}</p>
    <div class="facts">${facts.join("")}</div>
    ${scanned && !surveyed ? `<p style="color:#ffd97a">${scanReport(site)}</p>` : ""}
    ${surveyed ? `<p style="color:#57e6c9">${site.find}</p>` : ""}
  `;
  return site;
}

export function renderActions(state, handlers) {
  const site = siteById(state.selected);
  const here = siteById(state.at);
  const open = sectorUnlocked(state, site.sector);
  const atSite = site.id === here.id;
  const scanned = !!state.scanned[site.id];
  const surveyed = !!state.surveyed[site.id];
  const cost = jumpCost(here, site, state);
  const wrap = $("actions");
  wrap.innerHTML = "";
  const add = (label, fn, opts = {}) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (opts.primary) b.className = "primary";
    b.disabled = !!opts.disabled;
    b.addEventListener("click", fn);
    wrap.appendChild(b);
    return b;
  };
  if (state.phase !== "chart") return;
  if (!atSite) {
    add(`▶ Launch to ${site.name}`, handlers.launch, { primary: true, disabled: !open || cost > state.fuel });
    if (!scanned) add(`Scan (−1 probe)`, handlers.scan, { disabled: !open || state.probes <= 0 });
    else add(`Scanned ✓`, () => {}, { disabled: true });
  } else {
    if (!surveyed) {
      if (site.kind === "anomaly") add(`◉ Anomaly scan`, handlers.anomaly, { primary: true, disabled: state.probes <= 0 });
      else add(`Survey ${site.name}`, handlers.survey, { primary: true });
      if (!scanned) add(`Scan (−1 probe)`, handlers.scan, { disabled: state.probes <= 0 });
    } else {
      add(`✓ Charted`, () => {}, { disabled: true });
    }
    if (site.kind === "depot") {
      const price = SECTORS[site.sector].samplePrice;
      add(`Sell samples (${price}/case)`, () => handlers.trade("sell"), { disabled: state.samples <= 0 });
      add(`Fuel +10 (${DEPOT_PRICES.fuel * 10} cr)`, () => handlers.trade("fuel"), { disabled: state.credits < DEPOT_PRICES.fuel * 10 });
      add(`Hull +10 (${DEPOT_PRICES.hull * 10} cr)`, () => handlers.trade("hull"), { disabled: state.credits < DEPOT_PRICES.hull * 10 });
      add(`Probe +1 (${DEPOT_PRICES.probe} cr)`, () => handlers.trade("probe"), { disabled: state.credits < DEPOT_PRICES.probe });
    }
  }
}

export function showBanner(text, ms = 2600) {
  const b = $("banner");
  b.textContent = text;
  b.classList.remove("hidden");
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => b.classList.add("hidden"), ms);
}

export function showModal(html) {
  $("modal-card").innerHTML = html;
  $("modal").classList.remove("hidden");
}

export function hideModal() {
  $("modal").classList.add("hidden");
}
