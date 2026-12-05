// audio.js — synthesized ship sounds (no audio files). One job: sound.

let ctx = null;
let muted = false;
let thrustGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // A soft looped thrust hum whose gain follows the throttle.
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    osc.connect(filter).connect(thrustGain).connect(ctx.destination);
    osc.start();
  } catch { ctx = null; }
}

export function setMuted(value) { muted = value; if (thrustGain) thrustGain.gain.value = 0; }
export function isMuted() { return muted; }

export function setThrustLevel(level) {
  if (!ctx || !thrustGain || muted) return;
  thrustGain.gain.setTargetAtTime(Math.min(0.05, level * 0.05), ctx.currentTime, 0.08);
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playScan() { tone(880, 0.5, 'sine', 0.1, 0, 1760); tone(440, 0.35, 'triangle', 0.06, 0.05); }
export function playContact() { tone(1320, 0.18, 'sine', 0.09); tone(1760, 0.22, 'sine', 0.07, 0.09); }
// Survey ticks climb a pentatonic ladder as the ring fills.
export function playSurveyTick(step) { tone([523, 587, 659, 784, 880][Math.min(4, step)], 0.14, 'triangle', 0.09); }
export function playDiscovery() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, i * 0.09)); }
export function playBoon() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.07)); }
export function playPickup() { tone(660, 0.14, 'sine', 0.1, 0, 990); }
export function playHit() { tone(120, 0.22, 'square', 0.1, 0, 60); }
export function playDock() { tone(392, 0.2, 'triangle', 0.1); tone(587, 0.28, 'triangle', 0.1, 0.12); }
export function playEnd(win) {
  if (win) [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, i * 0.13));
  else [330, 262, 196].forEach((f, i) => tone(f, 0.5, 'sine', 0.1, i * 0.18));
}
