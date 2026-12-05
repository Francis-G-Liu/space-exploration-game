// hud.js — DOM interface: resource readouts, discovery log, prompts,
// discovery cards and end screens. One job: tell the pilot what's true.

const el = (id) => document.getElementById(id);

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function showHud() { el('hud').classList.remove('hidden'); }

export function updateHud(ship, surveyed, total, elapsed, score) {
  const fuel = el('fuel-fill'), hull = el('hull-fill');
  fuel.style.width = `${Math.max(0, ship.fuel)}%`;
  fuel.classList.toggle('low', ship.fuel < 25);
  hull.style.width = `${Math.max(0, ship.hull)}%`;
  hull.classList.toggle('low', ship.hull < 30);
  el('fuel-value').textContent = String(Math.ceil(ship.fuel));
  el('hull-value').textContent = String(Math.ceil(ship.hull));
  el('alloys-value').textContent = String(ship.alloys);
  el('data-value').textContent = String(ship.data);
  el('sites-value').textContent = `${surveyed}/${total}`;
  el('time-value').textContent = formatTime(elapsed);
  el('score-value').textContent = String(score);
  const ready = ship.scanCooldown <= 0;
  el('scan-fill').style.width = `${ready ? 100 : (1 - ship.scanCooldown / 4) * 100}%`;
  el('scan-label').textContent = ready ? 'SCANNER READY' : 'SCANNER CHARGING';
  el('scan-label').style.color = ready ? '#4fe3c1' : '#9fb0d8';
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

export function showDiscovery(site) {
  el('discovery-name').textContent = site.name;
  el('discovery-kind').textContent = site.kind.toUpperCase();
  el('discovery-text').textContent = site.text;
  const yields = [`+${site.data} DATA`];
  if (site.alloys) yields.push(`+${site.alloys} ALLOYS`);
  if (site.fuel) yields.push(`+${site.fuel} FUEL`);
  el('discovery-yield').textContent = yields.join(' · ');
  el('discovery').classList.remove('hidden');
}

export function hideDiscovery() { el('discovery').classList.add('hidden'); }
export function discoveryOpen() { return !el('discovery').classList.contains('hidden'); }

export function showChart() { el('chart').classList.remove('hidden'); }
export function hideChart() { el('chart').classList.add('hidden'); }
export function chartOpen() { return !el('chart').classList.contains('hidden'); }

export function showPaused(on) { el('paused').classList.toggle('hidden', !on); }

export function showEnd({ win, title, text, stats, logHtml }) {
  el('end-kicker').textContent = win ? 'SURVEY COMPLETE' : 'SURVEY ENDED';
  el('end-title').textContent = title;
  el('end-text').textContent = text;
  el('end-stats').innerHTML = stats.map(([label, value]) => `<div class="end-stat"><b>${value}</b>${label}</div>`).join('');
  el('end-log').innerHTML = logHtml;
  el('end').classList.remove('hidden');
}

export function hideEnd() { el('end').classList.add('hidden'); }
export function hideStart() { el('start').classList.add('hidden'); }
export function showStart() { el('start').classList.remove('hidden'); }
