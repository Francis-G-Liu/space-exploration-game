// hud.js — DOM interface: resource readouts, objective tracker, coach
// steps, discovery log, prompts, cards and end screens.
// One job: tell the pilot what's true.

const el = (id) => document.getElementById(id);

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function showHud() { el('hud').classList.remove('hidden'); }

let pipsBuilt = 0;
function buildPips(total) {
  if (pipsBuilt === total) return;
  pipsBuilt = total;
  el('chart-pips').innerHTML = Array.from({ length: total }, () => '<i></i>').join('');
}

export function updateHud(ship, surveyed, total, elapsed, score) {
  const fuel = el('fuel-fill'), hull = el('hull-fill');
  fuel.style.width = `${Math.max(0, ship.fuel)}%`;
  fuel.classList.toggle('low', ship.fuel < 25);
  hull.style.width = `${Math.max(0, (ship.hull / ship.maxHull) * 100)}%`;
  hull.classList.toggle('low', ship.hull < 30);
  el('fuel-value').textContent = String(Math.ceil(ship.fuel));
  el('hull-value').textContent = String(Math.ceil(ship.hull));
  el('alloys-value').textContent = String(ship.alloys);
  el('data-value').textContent = String(ship.data);
  el('sites-value').textContent = `${surveyed}/${total}`;
  buildPips(total);
  const pips = el('chart-pips').children;
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < surveyed);
  el('time-value').textContent = formatTime(elapsed);
  el('score-value').textContent = String(score);
  const ready = ship.scanCooldown <= 0;
  el('scan-fill').style.width = `${ready ? 100 : (1 - ship.scanCooldown / 4) * 100}%`;
  el('scan-label').textContent = ready ? (ship.deepScan > 0 ? 'DEEP SCAN READY' : 'SCANNER READY') : 'SCANNER CHARGING';
  el('scan-label').style.color = ready ? '#4fe3c1' : '#9fb0d8';
  updateStreak(ship);
  updateBuffs(ship);
}

function updateStreak(ship) {
  const box = el('streak');
  if (ship.streak >= 2) {
    box.classList.remove('hidden');
    const mult = 1 + 0.25 * Math.min(4, ship.streak - 1);
    el('streak-value').textContent = `×${ship.streak} · data +${Math.round((mult - 1) * 100)}%`;
  } else box.classList.add('hidden');
}

let lastBuffKey = '';
function updateBuffs(ship) {
  const chips = [];
  if (ship.deepScan > 0) chips.push(`DEEP SCAN ${Math.ceil(ship.deepScan)}s`);
  if (ship.starlight) chips.push('STARLIGHT DRIVE');
  if (ship.maxHull > 100) chips.push(`ARK PLATING ${ship.maxHull}`);
  const key = chips.join('|');
  if (key === lastBuffKey) return;
  lastBuffKey = key;
  el('buffs').innerHTML = chips.map((c) => `<span class="buff-chip">${c}</span>`).join('');
}

// The objective tracker: always one clear next move.
export function updateObjective(objective, ship, surveyed, total, hiddenLeft) {
  const main = el('objective-main'), sub = el('objective-sub');
  if (surveyed >= total) {
    main.textContent = 'Chart complete — well flown';
    sub.textContent = 'Every site of the Meridian Reach is named.';
    return;
  }
  if (ship.surveying) {
    main.textContent = `Surveying ${ship.surveying.name}… ${Math.floor(ship.surveyProgress * 100)}%`;
    sub.textContent = 'Hold position inside the orbit ring until the ring fills.';
    return;
  }
  if (objective) {
    const d = Math.round(Math.hypot(ship.x - objective.x, ship.y - objective.y));
    main.textContent = `Survey ${objective.name} · ${d} away`;
    sub.textContent = `${objective.kind} — brake inside its orbit ring and press E. Chart ${surveyed}/${total}.`;
    return;
  }
  if (hiddenLeft > 0) {
    main.textContent = 'Press Space to scan for contacts';
    sub.textContent = `${hiddenLeft} site${hiddenLeft > 1 ? 's' : ''} still hidden. Fly further out and sweep — chart ${surveyed}/${total}.`;
    return;
  }
  main.textContent = 'All contacts revealed';
  sub.textContent = `Chart ${surveyed}/${total} — pick a site and fly.`;
}

// First-survey coach: three steps that check themselves off.
export function updateCoach(step) {
  for (let i = 1; i <= 3; i++) {
    const node = el(`coach-${i}`);
    node.classList.toggle('done', i < step);
    node.classList.toggle('active', i === step);
  }
  el('coach').classList.toggle('done', step > 3);
}

export function setPrompt(text) { el('prompt').textContent = text; }

export function addLog(html, kind = '', elapsed = 0) {
  const box = el('log-entries');
  const div = document.createElement('div');
  div.className = `log-entry ${kind}`.trim();
  div.innerHTML = `<span class="when">[${formatTime(elapsed)}]</span> ${html}`;
  box.prepend(div);
  while (box.children.length > 14) box.lastChild.remove();
  el('status').textContent = div.textContent;
}

export function clearLog() { el('log-entries').innerHTML = ''; }

export function showDiscovery(site, { surveyed, total, dataGain, boon, nextSite }) {
  el('discovery-name').textContent = site.name;
  el('discovery-kind').textContent = site.kind.toUpperCase();
  el('discovery-progress').textContent = `CHART ${surveyed}/${total} · SITE ${site.surveyOrder} OF ${total}`;
  el('discovery-text').textContent = site.text;
  const yields = [`+${dataGain} DATA`];
  if (site.alloys) yields.push(`+${site.alloys} ALLOYS`);
  if (site.fuel) yields.push(`+${site.fuel} FUEL`);
  el('discovery-yield').textContent = yields.join(' · ');
  const boonEl = el('discovery-boon');
  if (boon) { boonEl.textContent = `BOON — ${boon.label}`; boonEl.classList.remove('hidden'); }
  else boonEl.classList.add('hidden');
  el('discovery-next').textContent = nextSite
    ? `Triangulated: ${nextSite.name} (${nextSite.kind}) now shows on your chart.`
    : surveyed >= total ? 'That was the last site. The Reach is charted.' : 'No new contact triangulated — scan to find the rest.';
  el('discovery').classList.remove('hidden');
}

export function hideDiscovery() { el('discovery').classList.add('hidden'); }
export function discoveryOpen() { return !el('discovery').classList.contains('hidden'); }

export function showChart(surveyed, total, objective) {
  el('chart-progress-fill').style.width = `${(surveyed / total) * 100}%`;
  el('chart-progress-label').textContent = `CHART ${surveyed}/${total}`;
  el('chart-next').textContent = objective ? `next: ${objective.name}` : '';
  el('chart').classList.remove('hidden');
}
export function hideChart() { el('chart').classList.add('hidden'); }
export function chartOpen() { return !el('chart').classList.contains('hidden'); }

export function showPaused(on) { el('paused').classList.toggle('hidden', !on); }

export function showEnd({ win, title, text, stats, logHtml, grade, rank, route }) {
  el('end-kicker').textContent = win ? 'SURVEY COMPLETE' : 'SURVEY ENDED';
  el('end-grade').textContent = grade;
  el('end-rank').textContent = rank.toUpperCase();
  el('end-title').textContent = title;
  el('end-text').textContent = text;
  el('end-stats').innerHTML = stats.map(([label, value]) => `<div class="end-stat"><b>${value}</b>${label}</div>`).join('');
  el('end-route').innerHTML = route.length
    ? route.map((r) => `<span class="route-chip"><b>${r.order}</b> ${r.name} · ${r.when}</span>`).join('')
    : '<span class="route-chip">no sites charted</span>';
  el('end-log').innerHTML = logHtml;
  el('end').classList.remove('hidden');
}

export function hideEnd() { el('end').classList.add('hidden'); }
export function hideStart() { el('start').classList.add('hidden'); }
export function showStart() { el('start').classList.remove('hidden'); }
