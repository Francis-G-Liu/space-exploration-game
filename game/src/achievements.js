// achievements.js — the honours board for a finished survey.
// One job: judge how the chart was flown, not just whether it was —
export const ACHIEVEMENTS = [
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
// ctx: { ship, surveyed, total, elapsed, win, sectorsDone, lanternSurveyed, cleanFinish }
export function evaluateAchievements(ctx) {
  const { ship, surveyed, total, elapsed, win, sectorsDone, lanternSurveyed, cleanFinish } = ctx;
  const earned = [];
  const has = (id) => ACHIEVEMENTS.find((a) => a.id === id);
  if (ship.stats.firstSurveyAt !== null && ship.stats.firstSurveyAt <= 60) earned.push(has('first-light'));
  if (sectorsDone >= 1) earned.push(has('sector-sweeper'));
  if (sectorsDone >= 3) earned.push(has('triple-crown'));
  if (ship.bestStreak >= 5) earned.push(has('streak-master'));
  if (ship.stats.laneTime >= 25) earned.push(has('wind-rider'));
  if (ship.stats.slingshots >= 2) earned.push(has('slingshot-ace'));
  if (ship.stats.comets >= 1) earned.push(has('comet-chaser'));
  if (ship.stats.beacons >= 3) earned.push(has('salvager'));
  if (lanternSurveyed) earned.push(has('deep-diver'));
  if (win && ship.dockCount === 0) earned.push(has('no-dock'));
  if (win && elapsed < 720) earned.push(has('speed-chart'));
  if (surveyed >= total) earned.push(has('full-chart'));
  if ((ship.stats.flareSurveys || 0) >= 1) earned.push(has('storm-rider'));
  if ((ship.stats.nerveSurveys || 0) >= 1) earned.push(has('nerve-of-iron'));
  if (win && cleanFinish) earned.push(has('clean-finish'));
  return earned;
}
