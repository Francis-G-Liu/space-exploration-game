// Random expedition events: a choice with a price on both sides, rolled
// on arrival. Events make a route a decision, not just a line on a chart.

import { clampResources, pushLog } from './state.js';

export const EVENT_TABLE = [
  { id: 'flare', title: 'SOLAR FLARE',
    body: 'A flare front is rolling over your berth. Burn fuel to shield, or ride it out on the hull?',
    choices: [
      { label: 'Shield burn (−12 fuel)', apply: (s) => { s.fuel -= 12; return 'Shields held. The flare breaks around the ship.'; } },
      { label: 'Ride it out (−14 hull)', apply: (s) => { s.hull -= 14; return 'The hull sings, then holds. Scorch marks for the log.'; } },
    ] },
  { id: 'wreck', title: 'DRIFTING WRECK',
    body: 'A cold wreck tumbles nearby, cargo lights still blinking. Board it, or mark and move on?',
    choices: [
      { label: 'Board the wreck (+2 samples, −8 hull)', apply: (s) => { s.samples += 2; s.hull -= 8; return 'Two sample canisters pried from a buckled hold.'; } },
      { label: 'Mark and move on (+15 credits)', apply: (s) => { s.credits += 15; return 'You sell the wreck coordinates to a salvor.'; } },
    ] },
  { id: 'storm', title: 'ION STORM',
    body: 'Static crawls over every instrument. Push through, or wait it out and lose a sol?',
    choices: [
      { label: 'Push through (−10 fuel)', apply: (s) => { s.fuel -= 10; return 'You thread the storm on dead reckoning.'; } },
      { label: 'Wait it out (+1 sol, +1 probe)', apply: (s) => { s.sol += 1; s.probes += 1; return 'A quiet sol calibrating probes while the storm spends itself.'; } },
    ] },
  { id: 'beacon', title: 'DISTRESS BEACON',
    body: 'A weak beacon pulses from the dark: a belt runner, out of fuel. Tow them in?',
    choices: [
      { label: 'Tow them in (−8 fuel, +70 credits)', apply: (s) => { s.fuel -= 8; s.credits += 70; return 'The runner pays in full and spreads your name at every depot.'; } },
      { label: 'Answer and move on', apply: () => 'You log their position for the next ship. The beacon fades.' },
    ] },
  { id: 'comet', title: 'COMET TAIL',
    body: 'A bright tail crosses your course, rich with volatiles. Scoop it, or keep the schedule?',
    choices: [
      { label: 'Scoop the tail (+18 fuel)', apply: (s) => { s.fuel += 18; return 'Tanks topped with comet ice. Sweet and free.'; } },
      { label: 'Keep the schedule (+1 sol saved)', apply: (s) => { s.sol = Math.max(1, s.sol - 1); return 'A clean burn. The schedule thanks you.'; } },
    ] },
];

export function rollEvent(rng) {
  if (rng() > 0.42) return null;
  return EVENT_TABLE[Math.floor(rng() * EVENT_TABLE.length)];
}

export function applyEventChoice(state, event, choiceIndex) {
  const choice = event.choices[choiceIndex];
  const result = choice.apply(state);
  clampResources(state);
  pushLog(state, `${event.title}: ${result}`, 'mission');
  return result;
}
