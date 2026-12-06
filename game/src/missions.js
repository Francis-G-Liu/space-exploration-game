// The five-step expedition charter. Each step gates the next stretch of
// the Reach, so a discovery always changes what the next move can be.

export const MISSION_CHAIN = [
  { id: 'survey-inner', title: '1 · Survey the Inner Reach',
    detail: 'Survey any 3 Inner Reach sites.',
    test: (s) => [...s.surveyed].filter((id) => INNER_IDS.includes(id)).length >= 3 },
  { id: 'fragment', title: '2 · Recover the chart fragment',
    detail: 'Survey Glassfall and take its beacon.',
    test: (s) => Boolean(s.flags['chart-fragment']) },
  { id: 'cross-belt', title: '3 · Cross the Shatter Belt',
    detail: 'Survey any 2 Shatter Belt sites.',
    test: (s) => [...s.surveyed].filter((id) => BELT_IDS.includes(id)).length >= 2 },
  { id: 'silence', title: '4 · Silence the Listening Deep',
    detail: 'Survey The Listening Deep anomaly.',
    test: (s) => Boolean(s.flags.silence) },
  { id: 'heart', title: '5 · Chart the Ashen Heart',
    detail: 'Reach and survey the uncharted world.',
    test: (s) => Boolean(s.flags.heart) },
];

const INNER_IDS = ['cinder', 'vesper', 'mothlight', 'hollow', 'glassfall', 'pale-anvil'];
const BELT_IDS = ['sable', 'orchard', 'widow', 'ember', 'threnody', 'rest'];

/** Returns the newly completed mission, or null. Mutates state.flags. */
export function advanceMissions(state) {
  state.flags.missionsDone = state.flags.missionsDone ?? [];
  for (const mission of MISSION_CHAIN) {
    if (state.flags.missionsDone.includes(mission.id)) continue;
    if (mission.test(state)) {
      state.flags.missionsDone.push(mission.id);
      return mission;
    }
    return null; // chain order: later steps wait for the active one
  }
  return null;
}

export function activeMission(state) {
  const done = state.flags.missionsDone ?? [];
  return MISSION_CHAIN.find((m) => !done.includes(m.id)) ?? null;
}

export function missionStates(state) {
  const done = state.flags.missionsDone ?? [];
  const active = activeMission(state);
  return MISSION_CHAIN.map((m) => ({
    ...m,
    status: done.includes(m.id) ? 'done' : (active && m.id === active.id ? 'active' : 'todo'),
  }));
}
