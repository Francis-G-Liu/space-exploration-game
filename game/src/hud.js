// DOM HUD: resource bars, the mission-chain chips, the expedition log,
// the site card, event modal and debrief. The canvas shows the world;
// this shows the expedition.

import { MAX_SOL, chartPercent, computeScore } from './state.js';
import { missionStates } from './missions.js';
import { describeYield } from './survey.js';
import { jumpFuelCost, sectorUnlocked, sectorById, siteById } from './sites.js';

const el = (id) => document.getElementById(id);

export function renderHud(state) {
  setBar('res-fuel', state.fuel, state.fuelMax);
  setBar('res-hull', state.hull, state.hullMax);
  setBar('res-probes', state.probes, state.probesMax);
  el('res-credits').querySelector('b').textContent = state.credits;
  el('res-samples').querySelector('b').textContent = state.samples;
  el('res-sol').querySelector('b').textContent = `${state.sol} / ${MAX_SOL}`;
  renderMissionChain(state);
  renderLog(state);
}

function setBar(id, value, max) {
  const root = el(id);
  const bar = root.querySelector('.bar');
  bar.querySelector('i').style.width = `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
  bar.classList.toggle('low', value / max < 0.28);
  root.querySelector('b').textContent = value;
}

export function renderMissionChain(state) {
  const nav = el('mission-chain');
  nav.innerHTML = '';
  for (const mission of missionStates(state)) {
    const chip = document.createElement('div');
    chip.className = `mission-chip ${mission.status}`;
    const mark = mission.status === 'done' ? '✓ ' : (mission.status === 'active' ? '▶ ' : '· ');
    chip.innerHTML = `${mark}${mission.title}<small>${mission.detail}</small>`;
    nav.appendChild(chip);
  }
}

export function renderLog(state) {
  const list = el('log-list');
  list.innerHTML = '';
  for (const entry of state.log.slice(-7)) {
    const li = document.createElement('li');
    li.className = entry.kind;
    li.textContent = `Sol ${entry.sol} — ${entry.text}`;
    list.appendChild(li);
  }
  list.scrollTop = list.scrollHeight;
}

export function showBriefing(state, onLaunch) {
  el('briefing').classList.remove('hidden');
  el('briefing-body').innerHTML =
    `The Ashen Reach is uncharted beyond the Inner Reach. Your charter: <b>survey sites, recover the chart fragment at Glassfall, cross the Shatter Belt, silence the Listening Deep, and chart the Ashen Heart</b> — within ${MAX_SOL} sols.<br><br>` +
    `Every jump burns fuel; the amber ring shows your range. Scan before you commit, survey to collect, and let each discovery open the next route. Depots refuel and buy samples.`;
  el('btn-launch').onclick = onLaunch;
  el('btn-help').onclick = () => {
    el('briefing-body').innerHTML =
      `<b>Chart:</b> click a site, Plot course, then Launch. The amber ring is your fuel range.<br>` +
      `<b>Flight:</b> W or hold the mouse to thrust, A/D to turn. Momentum carries — dodge the rocks, reach the green ring.<br>` +
      `<b>Survey:</b> scans spend a probe to reveal a yield; surveying collects it and advances the charter.<br>` +
      `<b>Depots</b> sell fuel, hull and probes, and buy samples. Watch hull, fuel and the ${MAX_SOL}-sol clock.`;
  };
}

export function hideBriefing() {
  el('briefing').classList.add('hidden');
}

/** Fill and show the site card; handlers wired by main.js. */
export function showSiteCard(state, site, handlers) {
  const card = el('site-card');
  card.classList.remove('hidden');
  const sector = sectorById(site.sector);
  const locked = !sectorUnlocked(site.sector, state.flags);
  const here = state.hereId === site.id;
  const surveyed = state.surveyed.has(site.id);
  const scanned = state.scanned.has(site.id);
  const from = siteById(state.hereId);
  const cost = here ? 0 : jumpFuelCost(from, site, Boolean(state.flags.engine));
  const inRange = here || cost <= state.fuel;

  el('site-name').textContent = site.name;
  el('site-meta').textContent =
    `${sector.name} · ${site.type} · hazard ${site.hazard}/3` +
    (surveyed ? ' · SURVEYED ✓' : '') + (locked ? ' · SECTOR LOCKED' : '');
  el('site-desc').innerHTML =
    `${site.blurb}<br><b>${scanned || surveyed ? `Yield: ${describeYield(site)}` : 'Yield: unknown — scan to reveal'}</b>` +
    (here ? '<br>You are here.' : `<br>Jump from ${from.name}: ${cost} fuel${inRange ? '' : ' — OUT OF RANGE'}`);

  const plotBtn = el('btn-plot');
  plotBtn.textContent = here ? 'You are here' : (state.plottedId === site.id ? 'Launch jump ▶' : 'Plot course');
  plotBtn.disabled = here || locked || !inRange;
  plotBtn.onclick = () => handlers.onPlot(site);

  const scanBtn = el('btn-scan');
  scanBtn.disabled = scanned || surveyed || state.probes <= 0;
  scanBtn.textContent = scanned ? 'Scanned ✓' : 'Scan (1 probe)';
  scanBtn.onclick = () => handlers.onScan(site);

  const surveyBtn = el('btn-survey');
  const isDepot = site.type === 'station';
  surveyBtn.textContent = isDepot ? 'Use depot services' : (surveyed ? 'Surveyed ✓' : 'Survey site');
  surveyBtn.disabled = !here || (surveyed && !isDepot);
  surveyBtn.onclick = () => handlers.onSurvey(site);

  el('btn-close-card').onclick = () => card.classList.add('hidden');
}

export function hideSiteCard() {
  el('site-card').classList.add('hidden');
}

export function showScanMeter(fraction) {
  const meter = el('scan-meter');
  meter.classList.remove('hidden');
  meter.querySelector('.bar i').style.width = `${Math.round(fraction * 100)}%`;
  if (fraction >= 1) setTimeout(() => meter.classList.add('hidden'), 350);
}

export function showEvent(state, event, onChoice) {
  el('event-card').classList.remove('hidden');
  el('event-title').textContent = `⚠ ${event.title}`;
  el('event-body').textContent = event.body;
  const actions = el('event-actions');
  actions.innerHTML = '';
  event.choices.forEach((choice, i) => {
    const btn = document.createElement('button');
    btn.textContent = choice.label;
    if (i === 0) btn.className = 'primary';
    btn.onclick = () => { el('event-card').classList.add('hidden'); onChoice(i); };
    actions.appendChild(btn);
  });
}

export function showFlightBanner(targetName) {
  el('flight-banner').classList.remove('hidden');
  el('flight-target').textContent = `Flying to ${targetName}`;
  el('touch-controls').classList.remove('hidden');
}

export function hideFlightBanner() {
  el('flight-banner').classList.add('hidden');
  el('touch-controls').classList.add('hidden');
}

export function showDebrief(state, onRestart) {
  const win = state.outcome === 'win';
  el('debrief').classList.remove('hidden');
  el('debrief-title').textContent = win ? '★ THE REACH IS CHARTED' : 'EXPEDITION ENDED';
  const reason = win
    ? 'The Ashen Heart is on the map. Every route home is drawn in your hand.'
    : state.outcome === 'hull' ? 'The hull gave out. The Reach keeps what it catches.'
    : state.outcome === 'stranded' ? 'Stranded with dry tanks. A depot tug eventually finds you.'
    : 'The charter window closed. The Reach remains, partly mapped.';
  const finds = state.discoveries.slice(-6).map((d) => `• ${d}`).join('<br>');
  el('debrief-body').innerHTML =
    `${reason}<br><br>` +
    `<span class="score">SCORE ${computeScore(state)}</span><br>` +
    `Charted ${state.surveyed.size} of 17 sites (${chartPercent(state)}%) · ${state.discoveries.length} discoveries · ${state.credits} credits · finished on sol ${state.sol}<br><br>` +
    `<b>Latest finds</b><br>${finds || '—'}`;
  el('btn-restart').onclick = onRestart;
}

export function hideDebrief() {
  el('debrief').classList.add('hidden');
}

export function announce(text) {
  el('status').textContent = text;
}
