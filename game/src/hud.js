// hud.js — the DOM interface: resource gauges with a home-reserve tick,
// the priced objective card, the quest chain, discovery cards, the star
// chart overlay and the end-of-survey ceremony.
const el = (id) => document.getElementById(id);

export function clockText(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function showHud() { el('hud').classList.remove('hidden'); }

let pipsFor = 0;
function buildPips(total) {
  if (pipsFor === total) return;
  pipsFor = total;
  el('chart-pips').innerHTML = Array.from({ length: total }, () => '<i></i>').join('');
}

// homeFuel: fuel needed to fly straight home — drawn as a tick on the
// fuel bar so the reserve reads without arithmetic.
export function updateHud(ship, charted, total, elapsed, score, contract, homeFuel, flare = 0) {
  const fuel = el('fuel-fill');
  const hull = el('hull-fill');
  fuel.style.width = `${Math.max(0, ship.fuel)}%`;
  fuel.classList.toggle('low', ship.fuel < 25);
  hull.style.width = `${Math.max(0, (ship.hull / ship.maxHull) * 100)}%`;
  hull.classList.toggle('low', ship.hull < 30);
  el('fuel-value').textContent = String(Math.ceil(ship.fuel));
  el('hull-value').textContent = String(Math.ceil(ship.hull));
  const tick = el('fuel-home-tick');
  if (tick && typeof homeFuel === 'number') {
    tick.style.left = `${Math.min(100, homeFuel)}%`;
    tick.classList.toggle('danger', ship.fuel < homeFuel);
  }
  el('alloys-value').textContent = String(ship.alloys);
  el('data-value').textContent = String(ship.data);
  el('sites-value').textContent = `${charted}/${total}`;
  buildPips(total);
  const pips = el('chart-pips').children;
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < charted);
  el('time-value').textContent = clockText(elapsed);
  el('score-value').textContent = String(score);
  el('contract-value').textContent = contract.name;
  const ready = ship.scanCooldown <= 0;
  el('scan-fill').style.width = `${ready ? 100 : (1 - ship.scanCooldown / 3) * 100}%`;
  el('scan-label').textContent = ready ? (ship.deepScan > 0 ? 'DEEP SCAN READY' : 'SCANNER READY') : 'SCANNER CHARGING';
  el('scan-label').style.color = ready ? '#46e0bd' : '#9fb0d8';
  updateStreak(ship, contract);
  updateBuffs(ship, flare);
}

let streakShown = 0;
function updateStreak(ship, contract) {
  const box = el('streak');
  if (ship.streak >= 2) {
    box.classList.remove('hidden');
    const mult = 1 + contract.streakBonus * Math.min(4, ship.streak - 1);
    el('streak-value').textContent = `×${ship.streak} · data +${Math.round((mult - 1) * 100)}%`;
    if (ship.streak !== streakShown) {
      box.classList.remove('bump');
      void box.offsetWidth;
      box.classList.add('bump');
    }
  } else box.classList.add('hidden');
  streakShown = ship.streak;
}

let buffKey = '';
function updateBuffs(ship, flare = 0) {
  const chips = [];
  if (flare > 0) chips.push(`SOLAR FLARE ${Math.ceil(flare)}s — LANES ×1.6`);
  if (ship.deepScan > 0) chips.push(`DEEP SCAN ${Math.ceil(ship.deepScan)}s`);
  if (ship.starlight) chips.push('STARLIGHT DRIVE');
  if (ship.sails) chips.push('AURORA SAILS');
  if (ship.maxHull > 100) chips.push(`ARK PLATING ${ship.maxHull}`);
  if (ship.inLane) chips.push('IN SOLAR WIND — FREE PUSH');
  const key = chips.join('|');
  if (key === buffKey) return;
  buffKey = key;
  el('buffs').innerHTML = chips.map((c) => `<span class="buff-chip">${c}</span>`).join('');
}

export function updateSectors(sectors) {
  el('sector-strip').innerHTML = sectors.map((s) =>
    `<span class="sector-chip ${s.done >= s.total ? 'complete' : ''}" style="--sector:${s.css}">${s.label} ${s.done}/${s.total}${s.done >= s.total ? ' ✓' : ''}</span>`).join('');
}

// The objective card: next move, its price in fuel and time, the payout,
// and one sentence on why this leg matters.
export function updateObjective(objective, ship, charted, total, hiddenLeft, verdict, why, extras = {}) {
  const main = el('objective-main');
  const sub = el('objective-sub');
  const reserve = el('objective-reserve');
  const chips = el('objective-chips');
  if (charted >= total) {
    main.textContent = 'Chart complete — well flown';
    sub.textContent = 'Every site of the Aurelian Drift is named.';
    reserve.textContent = '';
    chips.innerHTML = '';
    return;
  }
  if (ship.surveying) {
    main.textContent = `Surveying ${ship.surveying.name}… ${Math.floor(ship.surveyProgress * 100)}%`;
    sub.textContent = 'Hold position inside the orbit ring until the ring fills.';
    reserve.textContent = `FUEL ${Math.ceil(ship.fuel)} · HULL ${Math.ceil(ship.hull)}`;
    reserve.className = 'reserve safe';
    chips.innerHTML = `<span class="obj-chip">PAYS <b>${ship.surveying.data} DATA</b>${ship.surveying.alloys ? ` · <b>${ship.surveying.alloys} ALLOYS</b>` : ''}</span><span class="obj-chip">CHART <b>${charted}/${total}</b></span>`;
    return;
  }
  if (objective && verdict) {
    main.textContent = `Survey ${objective.name} · ${verdict.out.dist} away · ~${verdict.out.eta}s`;
    sub.textContent = why || `${objective.kind} — brake inside its orbit ring and press E. Chart ${charted}/${total}.`;
    reserve.textContent = `LEG ≈${verdict.out.fuel} FUEL · HOME ≈${verdict.back.fuel} · ${verdict.label}${verdict.out.windHelps ? ' · WIND WITH YOU' : ''}${verdict.out.windFights ? ' · WIND AGAINST YOU' : ''}`;
    reserve.className = `reserve ${verdict.level}`;
    const sectorCss = { inner: '#46e0bd', mid: '#f0bd4a', outer: '#c4a2ff' }[objective.sector] || '#f0bd4a';
    el('objective').style.setProperty('--sector-accent', sectorCss);
    let chipHtml = `<span class="obj-chip">DIST <b>${verdict.out.dist}</b></span><span class="obj-chip">ETA <b>~${verdict.out.eta}s</b></span><span class="obj-chip fuel">LEG <b>≈${verdict.out.fuel} FUEL</b></span><span class="obj-chip">PAYS <b>${objective.data} DATA</b>${objective.alloys ? ` · <b>${objective.alloys} ALLOYS</b>` : ''}${objective.fuel ? ` · <b>+${objective.fuel} FUEL</b>` : ''}</span>`;
    if (extras.nerve) chipHtml += `<span class="obj-chip fuel">NERVE ×1.5 READY — LOW FUEL PAYS</span>`;
    if (extras.finalApproach) chipHtml += `<span class="obj-chip fuel">FINAL APPROACH — CLEAN FINISH +200 IF NO DOCK</span>`;
    chips.innerHTML = chipHtml;
    return;
  }
  if (hiddenLeft > 0) {
    main.textContent = 'Press Space to scan for contacts';
    sub.textContent = `${hiddenLeft} site${hiddenLeft > 1 ? 's' : ''} still hidden. Fly further out and sweep — chart ${charted}/${total}.`;
    reserve.textContent = '';
    chips.innerHTML = `<span class="obj-chip">HIDDEN <b>${hiddenLeft}</b></span><span class="obj-chip">CHART <b>${charted}/${total}</b></span>`;
    return;
  }
  main.textContent = 'All contacts revealed';
  sub.textContent = `Chart ${charted}/${total} — pick a site and fly.`;
  reserve.textContent = '';
  chips.innerHTML = '';
}

// The sector stamp: the flight's loudest moment, slammed on screen.
let stampTimer = null;
export function showStamp(big, sub) {
  el('stamp-big').textContent = big;
  el('stamp-sub').textContent = sub;
  const node = el('stamp');
  node.classList.remove('hidden');
  node.style.animation = 'none';
  void node.offsetWidth;
  node.style.animation = '';
  clearTimeout(stampTimer);
  stampTimer = setTimeout(() => node.classList.add('hidden'), 2600);
}

export function hideStamp() { el('stamp').classList.add('hidden'); }

let milestoneTimer = null;
export function showMilestone(text) {
  const node = el('milestone');
  node.textContent = text;
  node.classList.remove('hidden');
  node.style.animation = 'none';
  void node.offsetWidth;
  node.style.animation = '';
  clearTimeout(milestoneTimer);
  milestoneTimer = setTimeout(() => node.classList.add('hidden'), 3200);
}

export function hideMilestone() { el('milestone').classList.add('hidden'); }

// The six-quest chain: checks render from real flight state, one quest
// live at a time, with a progress bar and a completion toast.
export function updateQuests(current, doneFlags = null) {
  const done = doneFlags || Array.from({ length: 6 }, (_, i) => i + 1 < current);
  const allDone = done.every(Boolean);
  for (let i = 1; i <= 6; i++) {
    const node = el(`coach-${i}`);
    if (!node) continue;
    node.classList.toggle('done', !!done[i - 1]);
    node.classList.toggle('active', !allDone && i === current);
  }
  const doneCount = done.filter(Boolean).length;
  el('quest-progress').textContent = allDone ? 'ALL 6 COMPLETE' : `QUEST ${Math.min(6, current)}/6`;
  el('quest-bar-fill').style.width = `${(doneCount / 6) * 100}%`;
  el('quest-done').classList.toggle('hidden', !allDone);
  el('coach').classList.toggle('quests-done', allDone);
}

// Quest toast: the reward moment when a quest flips to done.
let toastTimer = null;
export function showQuestToast(title, reward) {
  el('quest-toast-title').textContent = title;
  el('quest-toast-reward').textContent = reward;
  const node = el('quest-toast');
  node.classList.remove('hidden');
  node.style.animation = 'none';
  void node.offsetWidth;
  node.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.add('hidden'), 3400);
}

export function hideQuestToast() { el('quest-toast').classList.add('hidden'); }

// Contextual pilot notes: one short lesson the moment it first matters.
let noteTimer = null;
let notePriority = 0;
let noteUntil = 0;
export function showPilotNote(html, ms = 5200, priority = 1) {
  const now = performance.now();
  if (now < noteUntil && priority < notePriority) return;
  notePriority = priority;
  noteUntil = now + ms;
  el('pilot-note-text').innerHTML = html;
  el('pilot-note').classList.remove('hidden');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    el('pilot-note').classList.add('hidden');
    notePriority = 0;
  }, ms);
}

export function hidePilotNote() {
  el('pilot-note').classList.add('hidden');
  notePriority = 0;
  noteUntil = 0;
}

// The launch banner: the first objective, huge, for the opening seconds.
let bannerTimer = null;
export function showLaunchBanner(siteName, dist) {
  el('launch-banner-main').innerHTML = `Survey <b>${siteName}</b> · ${dist} away`;
  el('launch-banner').classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el('launch-banner').classList.add('hidden'), 6500);
}

export function hideLaunchBanner() { el('launch-banner').classList.add('hidden'); }

export function setPrompt(text) { el('prompt').textContent = text; }

export function addLog(html, kind = '', elapsed = 0) {
  const box = el('log-entries');
  const div = document.createElement('div');
  div.className = `log-entry ${kind}`.trim();
  div.innerHTML = `<span class="when">[${clockText(elapsed)}]</span> ${html}`;
  box.prepend(div);
  while (box.children.length > 14) box.lastChild.remove();
  el('status').textContent = div.textContent;
}

export function clearLog() { el('log-entries').innerHTML = ''; }

export function showDiscovery(site, { charted, total, dataGain, boon, nextSite, sectorDone, firstSurvey, nerve }) {
  el('discovery-name').textContent = site.name;
  el('discovery-kind').textContent = site.kind.toUpperCase();
  el('discovery-progress').textContent = firstSurvey
    ? `FIRST DISCOVERY · CHART ${charted}/${total} · SITE ${site.order} OF ${total}`
    : `CHART ${charted}/${total} · SITE ${site.order} OF ${total}`;
  el('discovery-text').textContent = site.log;
  const yields = [`+${dataGain} DATA`];
  if (site.alloys) yields.push(`+${site.alloys} ALLOYS`);
  if (site.fuel) yields.push(`+${site.fuel} FUEL`);
  el('discovery-yield').textContent = yields.join(' · ');
  const nerveEl = el('discovery-nerve');
  if (nerve) {
    nerveEl.textContent = 'NERVE BONUS ×1.5 — the Outer Dark paid extra for thin tanks';
    nerveEl.classList.remove('hidden');
  } else nerveEl.classList.add('hidden');
  const boonEl = el('discovery-boon');
  if (boon) {
    boonEl.textContent = `BOON — ${boon.label}`;
    boonEl.classList.remove('hidden');
  } else boonEl.classList.add('hidden');
  const sectorEl = el('discovery-sector');
  if (sectorDone) {
    sectorEl.textContent = sectorDone;
    sectorEl.classList.remove('hidden');
  } else sectorEl.classList.add('hidden');
  el('discovery-next').textContent = boon && boon.id === 'chartkey'
    ? 'The Chart Key turns: every remaining contact now shows on your chart.'
    : nextSite
      ? `Triangulated: ${nextSite.name} (${nextSite.kind}) now shows on your chart. Follow the gold objective marker.`
      : charted >= total ? 'That was the last site. The Drift is charted.' : 'No new contact triangulated — scan to find the rest.';
  const panel = el('discovery');
  panel.classList.remove('hidden');
  const card = panel.querySelector('.discovery-panel');
  if (card) {
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
  }
}

export function hideDiscovery() { el('discovery').classList.add('hidden'); }
export function discoveryOpen() { return !el('discovery').classList.contains('hidden'); }

export function showChart(charted, total, objective) {
  el('chart-progress-fill').style.width = `${(charted / total) * 100}%`;
  el('chart-progress-label').textContent = `CHART ${charted}/${total}`;
  el('chart-next').textContent = objective ? `next: ${objective.name}` : '';
  el('chart').classList.remove('hidden');
}

export function hideChart() { el('chart').classList.add('hidden'); }
export function chartOpen() { return !el('chart').classList.contains('hidden'); }
export function showPaused(on) { el('paused').classList.toggle('hidden', !on); }

// End ceremony: grade seal stamps in, the score counts up, honours and
// the route recap follow — a finish that feels like a finish.
let countRaf = 0;
export function showEnd({ win, title, text, stats, logHtml, grade, rank, route, contractName, breakdown, honours, totalHonours, cause, finalScore }) {
  el('end-kicker').textContent = win ? `SURVEY COMPLETE · ${contractName}` : `SURVEY ENDED · ${contractName}`;
  const gradeEl = el('end-grade');
  gradeEl.textContent = grade;
  gradeEl.classList.remove('stamp-in');
  void gradeEl.offsetWidth;
  gradeEl.classList.add('stamp-in');
  el('end-rank').textContent = rank.toUpperCase();
  el('end-title').textContent = title;
  el('end-text').textContent = text;
  const causeEl = el('end-cause');
  if (cause) {
    causeEl.innerHTML = `<b>${cause.headline}</b><span>${cause.tip}</span>`;
    causeEl.classList.remove('hidden');
  } else causeEl.classList.add('hidden');
  el('end-stats').innerHTML = stats.map(([label, value]) => `<div class="end-stat"><b>${value}</b>${label}</div>`).join('');
  el('end-breakdown').innerHTML = (breakdown || []).map(([label, value]) =>
    `<span class="break-chip ${value < 0 ? 'neg' : ''}">${label} <b>${value > 0 ? '+' : ''}${value}</b></span>`).join('');
  const honEl = el('end-achievements');
  if (honours && honours.length) {
    honEl.innerHTML = `<div class="ach-head">HONOURS EARNED ${honours.length}/${totalHonours}</div>` +
      honours.map((a) => `<span class="ach-chip" title="${a.detail}">${a.name}</span>`).join('');
  } else {
    honEl.innerHTML = `<div class="ach-head">HONOURS 0/${totalHonours} — streaks, wind and slingshots earn seals</div>`;
  }
  el('end-route').innerHTML = route.length
    ? route.map((r) => `<span class="route-chip"><b>${r.order}</b> ${r.name} · ${r.when}</span>`).join('')
    : '<span class="route-chip">no sites charted</span>';
  el('end-log').innerHTML = logHtml;
  const scoreEl = el('end-score-count');
  if (scoreEl && typeof finalScore === 'number') {
    cancelAnimationFrame(countRaf);
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 1400);
      const eased = 1 - Math.pow(1 - k, 3);
      scoreEl.textContent = String(Math.round(finalScore * eased));
      if (k < 1) countRaf = requestAnimationFrame(tick);
    };
    countRaf = requestAnimationFrame(tick);
  }
  el('end').classList.remove('hidden');
}

export function hideEnd() { el('end').classList.add('hidden'); }
export function hideStart() { el('start').classList.add('hidden'); }
export function showStart() { el('start').classList.remove('hidden'); }

export function markContract(id) {
  for (const card of document.querySelectorAll('.contract-card')) {
    card.classList.toggle('selected', card.dataset.contract === id);
  }
}
