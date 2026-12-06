// audio.js — tiny WebAudio synth: survey sweep, discovery chime, dock clunk, event alarm.
// No audio files; everything is oscillators so the game stays fully offline.

let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function sndSurvey() { tone(420, 0.5, 'sine', 0.12, 1240); }
export function sndDiscovery(chain) {
  const base = 523 * Math.pow(1.122, Math.min(4, chain - 1));
  tone(base, 0.22, 'triangle', 0.16);
  setTimeout(() => tone(base * 1.5, 0.3, 'triangle', 0.14), 90);
  setTimeout(() => tone(base * 2, 0.42, 'sine', 0.12), 180);
}
export function sndDock() { tone(140, 0.25, 'square', 0.08, 90); tone(880, 0.18, 'sine', 0.07); }
export function sndEvent() { tone(233, 0.3, 'sawtooth', 0.07, 196); }
export function sndPod() { tone(660, 0.16, 'triangle', 0.13); setTimeout(() => tone(990, 0.22, 'triangle', 0.12), 80); }
export function sndStranded() { tone(330, 0.9, 'sine', 0.14, 110); }
