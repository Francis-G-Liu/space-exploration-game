// hud.js — DOM heads-up display: fuel gauge with home tick, objective card, chain bar,
// survey log, banners, toasts, and the settlement breakdown. Reads state, never owns it.

import { formatClock, formatMetres, fuelForLeg, sectorOf } from './world.js';
import { fuelToHome } from './ship.js';

const $ = id => document.getElementById(id);
let bannerTimer = 0, toastTimer = 0, stampTimer = 0;

export function showBanner(title, subHtml, seconds) {
  $('banner-title').textContent = title;
  $('banner-sub').innerHTML = subHtml;
  $('banner').classList.remove('hidden');
  bannerTimer = seconds || 4;
}

export function showToast(name, pointsLine, text) {
  $('toast').innerHTML =
    '<div class="t-name">✦ ' + name + '</div>' +
    '<div class="t-pts">' + pointsLine + '</div>' +
    '<div class="t-text">' + text + '</div>';
  $('toast').classList.remove('hidden');
  toastTimer = 3.6;
}

export function showSectorStamp(sectorName) {
  $('sector-stamp').textContent = sectorName.toUpperCase() + ' COMPLETE';
  $('sector-stamp').classList.remove('hidden');
  stampTimer = 2.4;
}

export function showEventStrip(text) {
  const el = $('event-strip');
  if (!text) { el.classList.add('hidden'); return; }
  el.textContent = text;
  el.classList.remove('hidden');
}

export function addLog(html, points) {
  const li = document.createElement('li');
  li.innerHTML = html + (points ? '<span class="pts">+' + points + '</span>' : '');
  const list = $('log-list');
  list.prepend(li);
  while (list.children.length > 9) list.removeChild(list.lastChild);
}

export function clearLog() { $('log-list').innerHTML = ''; }

export function setPrompt(text) {
  const el = $('prompt');
  if (!text) { el.classList.add('hidden'); return; }
  el.innerHTML = text;
  el.classList.remove('hidden');
}

export function stepHudTimers(dt) {
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) $('banner').classList.add('hidden'); }
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.add('hidden'); }
  if (stampTimer > 0) { stampTimer -= dt; if (stampTimer <= 0) $('sector-stamp').classList.add('hidden'); }
}

// state: {ship, score, chain, chainLeft, chainWindow, elapsed, surveyed, target, questIndex, totalSites}
export function updateHud(state) {
  const ship = state.ship;
  $('fuel-num').textContent = Math.max(0, Math.round(ship.fuel));
  const fill = $('fuel-fill');
  fill.style.width = Math.max(0, Math.min(100, ship.fuel)) + '%';
  fill.classList.toggle('low', ship.fuel < 25);
  $('fuel-home-tick').style.left = 'calc(' + Math.min(100, fuelToHome(ship)) + '% - 1px)';
  $('fuel-note').textContent = ship.fuel >= fuelToHome(ship)
    ? 'home tick = fuel to return · you can make it'
    : '⚠ BELOW HOME TICK — survey for fuel or drift home';

  $('score-num').textContent = state.score.toLocaleString('en-US');
  $('chain-mult').textContent = 'CHAIN ×' + state.chain;
  $('chain-fill').style.width = (state.chain > 1 ? Math.max(0, state.chainLeft / state.chainWindow * 100) : 0) + '%';
  $('clock').textContent = formatClock(state.elapsed);
  $('found-count').textContent = state.surveyed.size + '/' + state.totalSites + ' charted';

  const target = state.target;
  if (target) {
    const d = Math.hypot(target.x - ship.x, target.y - ship.y);
    const eta = Math.max(2, Math.round(d / 300));
    const sec = sectorOf(target);
    $('objective-quest').textContent = 'QUEST ' + (state.questIndex + 1) + '/' + state.totalSites + ' · ' + sec.name.toUpperCase();
    $('objective-name').textContent = 'Survey ' + target.name;
    $('chip-dist').textContent = formatMetres(d);
    $('chip-eta').textContent = 'ETA ' + eta + 's';
    $('chip-fuel').textContent = 'fuel ≈ ' + Math.ceil(fuelForLeg(d));
    $('chip-pay').textContent = 'pays ' + (sec.base * state.chain) + ' (×' + state.chain + ')';
    $('objective-why').textContent = target.note + ' Survey pays +' + target.fuel + ' fuel.';
  } else {
    $('objective-quest').textContent = 'FINAL LEG';
    $('objective-name').textContent = 'Bring the chart home';
    $('chip-dist').textContent = formatMetres(Math.hypot(ship.x, ship.y));
    $('chip-eta').textContent = 'dock at Port Meridian';
    $('chip-fuel').textContent = 'fuel ≈ ' + Math.ceil(fuelToHome(ship));
    $('chip-pay').textContent = 'settle the survey';
    $('objective-why').textContent = 'All 15 worlds charted. Dock to bank the time and fuel bonuses.';
  }
}

// Fill the settlement screen. result: {returned, stranded, parts, total, grade, honours, recap, cause}
export function fillEndScreen(result) {
  $('end-kicker').textContent = result.returned ? 'SURVEY COMPLETE' : 'SURVEY ENDED';
  $('end-title').textContent = result.returned ? 'The chart comes home' : 'The Drift keeps its secrets';
  $('grade-seal').textContent = result.grade;
  $('bd-scan').textContent = result.parts.scan.toLocaleString('en-US');
  $('bd-chain').textContent = result.parts.chain.toLocaleString('en-US');
  $('bd-sector').textContent = result.parts.sector.toLocaleString('en-US');
  $('bd-event').textContent = result.parts.event.toLocaleString('en-US');
  $('bd-fuel').textContent = result.parts.fuel.toLocaleString('en-US');
  $('bd-time').textContent = result.parts.time.toLocaleString('en-US');
  $('end-cause').textContent = result.cause || '';
  $('end-honours').innerHTML = result.honours.map(h => '<span class="honour">★ ' + h + '</span>').join('');
  $('end-recap').innerHTML = result.recap;
  animateTotal(result.total);
}

function animateTotal(total) {
  const el = $('end-total');
  const start = performance.now();
  const tick = now => {
    const p = Math.min(1, (now - start) / 1100);
    el.textContent = Math.round(total * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US');
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
