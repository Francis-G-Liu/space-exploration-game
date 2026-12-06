// STARHOLLOW verification: real UI driving in Chromium + staged screenshots.
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/shot-tools/package.json');
const { chromium } = require('playwright');

const BASE = 'http://localhost:8099';
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(BASE + '/');
await page.waitForTimeout(600);
check('briefing modal shows', await page.locator('#modal-card h2').textContent().then(t => t.includes('STARHOLLOW')));
await page.click('#begin');
await page.waitForTimeout(200);
check('modal dismissed', await page.locator('#modal.hidden').count() === 1);
check('resources render', (await page.locator('#res-fuel b').textContent()).includes('/120'));
check('6 mission chips', await page.locator('#missions .chip').count() === 6);
check('site card shows Vesper Prime', (await page.locator('#sitecard h2').textContent()) === 'Vesper Prime');

// Scan Vesper (selected by default).
const probes0 = await page.evaluate(() => window.__starhollow.state.probes);
await page.keyboard.press('KeyS');
await page.waitForTimeout(250);
const probes1 = await page.evaluate(() => window.__starhollow.state.probes);
check('scan spends a probe', probes1 === probes0 - 1);
check('scan reveals yield in card', (await page.locator('#sitecard').textContent()).includes('Yield:'));

// Launch flight to Vesper.
const fuel0 = await page.evaluate(() => window.__starhollow.state.fuel);
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('flight phase entered', await page.evaluate(() => window.__starhollow.state.phase) === 'flight');
const fuel1 = await page.evaluate(() => window.__starhollow.state.fuel);
check('jump fuel paid', fuel1 < fuel0, `${fuel0}->${fuel1}`);

// Steer to arrival: hold thrust, correct vertical drift toward y=300.
await page.keyboard.down('KeyW');
let arrived = false;
for (let i = 0; i < 90; i++) {
  const f = await page.evaluate(() => {
    const fl = window.__starhollow.flight;
    return fl ? { x: fl.x, y: fl.y, vy: fl.vy, angle: fl.angle, lane: fl.lane } : null;
  });
  if (!f) { arrived = true; break; }
  const targetY = 300;
  const want = Math.atan2(targetY - f.y, (f.lane - 70) - f.x);
  let diff = want - f.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  if (diff > 0.08) { await page.keyboard.down('KeyD'); await page.waitForTimeout(60); await page.keyboard.up('KeyD'); }
  else if (diff < -0.08) { await page.keyboard.down('KeyA'); await page.waitForTimeout(60); await page.keyboard.up('KeyA'); }
  await page.waitForTimeout(90);
  const ph = await page.evaluate(() => window.__starhollow.state.phase);
  if (ph === 'chart') { arrived = true; break; }
}
await page.keyboard.up('KeyW');
check('flight arrives at Vesper', arrived && await page.evaluate(() => window.__starhollow.state.at) === 'vesper');

// Survey Vesper.
await page.keyboard.press('Enter');
await page.waitForTimeout(250);
const samples = await page.evaluate(() => window.__starhollow.state.samples);
check('survey hauls samples', samples >= 3, `samples=${samples}`);
check('log records discovery', (await page.locator('#log').textContent()).includes('Discovery — Vesper Prime'));

// Anomaly: teleport-free path is long; drive via state for the minigame test.
await page.evaluate(() => {
  const s = window.__starhollow.state;
  s.at = 'moth'; s.selected = 'moth'; s.probes = 3;
});
await page.evaluate(() => window.__starhollow.handlers.anomaly());
await page.waitForTimeout(200);
check('anomaly phase entered', await page.evaluate(() => window.__starhollow.state.phase) === 'anomaly');
let won = false;
for (let i = 0; i < 240; i++) {
  const a = await page.evaluate(() => {
    const an = window.__starhollow.anomaly;
    return an ? { ring: an.ring, band: an.band, done: an.done, won: an.won } : null;
  });
  if (!a) { won = await page.evaluate(() => !!window.__starhollow.state.surveyed.moth); break; }
  if (a.done) { won = a.won; break; }
  if (a.ring >= a.band[0] + 0.015 && a.ring <= a.band[1] - 0.015) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
  } else {
    await page.waitForTimeout(18);
  }
}
await page.waitForTimeout(900);
check('anomaly scan can be won', won === true);
check('anomaly survey recorded', await page.evaluate(() => !!window.__starhollow.state.surveyed.moth));

// Depot trade: sell samples at Haven.
await page.evaluate(() => {
  const s = window.__starhollow.state;
  s.at = 'haven'; s.selected = 'haven'; s.samples = 5;
  const c0 = s.credits;
  window.__starhollow.handlers.trade('sell');
  window.__c0 = c0;
});
const trade = await page.evaluate(() => ({ credits: window.__starhollow.state.credits, c0: window.__c0, samples: window.__starhollow.state.samples }));
check('depot sale pays sector price', trade.samples === 0 && trade.credits === trade.c0 + 40, JSON.stringify(trade));

// Mobile layout smoke (390px).
await page.setViewportSize({ width: 390, height: 700 });
await page.waitForTimeout(300);
check('touchpad visible at 390px', await page.locator('#touchpad').isVisible());
await page.setViewportSize({ width: 1280, height: 800 });

// Staged screenshots (real browser renders of the game's own code).
const shots = [
  ['cover', 'screenshots/1-cover.jpg'],
  ['flight', 'screenshots/2-flight.jpg'],
  ['scan', 'screenshots/3-scan.jpg'],
  ['end', 'screenshots/4-end.jpg'],
];
for (const [name, path] of shots) {
  await page.goto(`${BASE}/?shot=${name}`);
  await page.waitForTimeout(900);
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
  check(`screenshot ${path} taken`, true);
}

check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
const passed = results.filter(r => r.ok).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
