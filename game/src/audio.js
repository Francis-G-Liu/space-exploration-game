// audio.js — tiny WebAudio synth: scan sweeps, discovery chimes, thrust.
// One job: give the survey a voice. Everything is generated, no files.

let ctx = null;
let master = null;
let muted = false;
let thrustGain = null;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Looping filtered noise for the engine, gain follows thrust level.
  const len = ctx.sampleRate * 1.2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 320;
  thrustGain = ctx.createGain(); thrustGain.gain.value = 0;
  src.connect(filter); filter.connect(thrustGain); thrustGain.connect(master);
  src.start();
}

function tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

export function setThrustLevel(level) {
  if (thrustGain) thrustGain.gain.value = muted ? 0 : level * 0.12;
}
export function setMuted(on) { muted = on; if (master) master.gain.value = on ? 0 : 0.5; }
export function isMuted() { return muted; }
export function playScan() { tone(420, 0.5, 'sine', 0.14, 1250); }
export function playContact() { tone(880, 0.12, 'triangle', 0.16); tone(1320, 0.16, 'triangle', 0.12, null, 0.09); }
export function playSurveyTick(step) { tone(520 + step * 90, 0.09, 'triangle', 0.1); }
export function playDiscovery() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.15, null, i * 0.09)); }
export function playBoon() { tone(392, 0.4, 'sawtooth', 0.05, 784); tone(784, 0.5, 'triangle', 0.12, null, 0.12); }
export function playPickup() { tone(740, 0.14, 'sine', 0.14, 1180); }
export function playHit() { tone(140, 0.22, 'sawtooth', 0.2, 60); }
export function playDock() { tone(330, 0.3, 'triangle', 0.14, 495); }
export function playSling() { tone(300, 0.45, 'sine', 0.12, 900); }
export function playSector() { [440, 554, 659].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, null, i * 0.08)); }
export function playAchievement() { [659, 880, 1174].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, null, i * 0.07)); }
export function playEnd(win) {
  if (win) [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.15, null, i * 0.12));
  else [330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.16));
}
