// honours.js — the seals a finished survey can earn. Judges how the
// chart was flown, not just whether it was finished.
export const HONOURS = [
  { id: 'first-light', name: 'FIRST LIGHT', detail: 'First survey inside 60 seconds' },
  { id: 'sector-sweeper', name: 'SECTOR SWEEPER', detail: 'Completed a whole sector' },
  { id: 'triple-crown', name: 'TRIPLE CROWN', detail: 'All three sectors stamped complete' },
  { id: 'streak-master', name: 'STREAK MASTER', detail: 'Chained a survey streak of ×5' },
  { id: 'wind-rider', name: 'WIND RIDER', detail: 'Rode solar wind for 25 seconds' },
  { id: 'slingshot-ace', name: 'SLINGSHOT ACE', detail: 'Two gravity slingshots in one survey' },
  { id: 'comet-chaser', name: 'COMET CHASER', detail: 'Intercepted the comet for fuel' },
  { id: 'salvager', name: 'SALVAGER', detail: 'Recovered three salvage beacons' },
  { id: 'deep-diver', name: 'DEEP DIVER', detail: 'Surveyed the Far Lantern in the Outer Dark' },
  { id: 'no-dock', name: 'NO-DOCK LEGEND', detail: 'Finished the chart without docking' },
  { id: 'speed-chart', name: 'SPEED CHART', detail: 'Full chart in under 12 minutes' },
  { id: 'full-chart', name: 'FULL CHART', detail: 'All 13 sites surveyed' },
  { id: 'storm-rider', name: 'STORM RIDER', detail: 'Surveyed a site while a solar flare raged' },
  { id: 'nerve-of-iron', name: 'NERVE OF IRON', detail: 'Earned a nerve bonus in the Outer Dark on low fuel' },
  { id: 'clean-finish', name: 'CLEAN FINISH', detail: 'Final site surveyed without docking since 10/13' },
];

// ctx: { ship, charted, total, elapsed, win, sectorsDone, lanternDone, cleanFinish }
export function earnedHonours(ctx) {
  const { ship, charted, total, elapsed, win, sectorsDone, lanternDone, cleanFinish } = ctx;
  const rec = ship.record;
  const out = [];
  const take = (id) => out.push(HONOURS.find((h) => h.id === id));
  if (rec.firstSurveyAt !== null && rec.firstSurveyAt <= 60) take('first-light');
  if (sectorsDone >= 1) take('sector-sweeper');
  if (sectorsDone >= 3) take('triple-crown');
  if (ship.bestStreak >= 5) take('streak-master');
  if (rec.laneTime >= 25) take('wind-rider');
  if (rec.slingshots >= 2) take('slingshot-ace');
  if (rec.comets >= 1) take('comet-chaser');
  if (rec.beacons >= 3) take('salvager');
  if (lanternDone) take('deep-diver');
  if (win && ship.dockCount === 0) take('no-dock');
  if (win && elapsed < 720) take('speed-chart');
  if (charted >= total) take('full-chart');
  if (rec.flareSurveys >= 1) take('storm-rider');
  if (rec.nerveSurveys >= 1) take('nerve-of-iron');
  if (win && cleanFinish) take('clean-finish');
  return out;
}
