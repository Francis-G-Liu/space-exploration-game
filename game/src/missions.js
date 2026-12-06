// The six-step charter: each step names its goal, its reward, and how it completes.

export const MISSIONS = [
  {
    id: "m1", title: "Chart the Shoals", goal: "Survey 3 Haven Shoals sites",
    reward: { credits: 30 }, rewardText: "+30 credits from the harbour guild",
    progress: (s) => countSurveyed(s, 0), need: 3,
  },
  {
    id: "m2", title: "Ring the Widow's Bell", goal: "Board the Widow's Bell and take the drift key",
    reward: { probes: 2 }, rewardText: "+2 probes, and the Hollow Drift opens",
    progress: (s) => (s.keys.driftKey ? 1 : 0), need: 1,
  },
  {
    id: "m3", title: "Work the Verge", goal: "Survey 2 Ember Verge sites",
    reward: { fuel: 20 }, rewardText: "+20 fuel from Emberport's factor",
    progress: (s) => countSurveyed(s, 1), need: 2,
  },
  {
    id: "m4", title: "Hear the Choir", goal: "Win the anomaly scan at Choir Static",
    reward: { credits: 50 }, rewardText: "+50 credits, and the Crown of Cinders opens",
    progress: (s) => (s.keys.cinderCipher ? 1 : 0), need: 1,
  },
  {
    id: "m5", title: "Ride the Drift", goal: "Survey 2 Hollow Drift sites",
    reward: { hull: 20 }, rewardText: "+20 hull — the gyre wreckers owe us a favour",
    progress: (s) => countSurveyed(s, 2), need: 2,
  },
  {
    id: "m6", title: "Chart the First Ember", goal: "Reach and survey the First Ember",
    reward: { credits: 120 }, rewardText: "+120 credits and the charter complete",
    progress: (s) => (s.surveyed.ember ? 1 : 0), need: 1,
  },
];

function countSurveyed(state, sector) {
  let n = 0;
  for (const id of Object.keys(state.surveyed)) {
    if (state.surveyed[id] && state.siteSector[id] === sector) n += 1;
  }
  return n;
}

export function missionStates(state) {
  return MISSIONS.map((m) => {
    const got = m.progress(state);
    return { ...m, got, done: got >= m.need, active: false };
  });
}

export function activeMission(state) {
  const states = missionStates(state);
  const idx = states.findIndex((m) => !m.done);
  return idx === -1 ? null : { ...states[idx], index: idx };
}
