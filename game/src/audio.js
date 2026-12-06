// audio.js — procedural WebAudio: engine hum, scanner sweep, survey
// ticks, discovery chimes. No audio files; everything is synthesized.
let ctx = null;
let master = null;
let thrustGain = null;
let thrustOsc = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    thrustOsc = ctx.createOscillator();
    thrustOsc.type = 'sawtooth';
    thrustOsc.frequency.value = 62;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    thrustOsc.connect(lp);
    lp.connect(thrustGain);
    thrustGain.connect(master);
    thrustOsc.start();
  } catch { ctx = null; }
}

export function setMuted(on) {
  muted = on;
  if (master) master.gain.value = on ? 0 : 0.5;
}

export function isMuted() { return muted; }

export function setThrustLevel(level) {
  if (!ctx || !thrustGain) return;
  const t = ctx.currentTime;
  thrustGain.gain.setTargetAtTime(level * 0.055, t, 0.08);
  thrustOsc.frequency.setTargetAtTime(58 + level * 46, t, 0.1);
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playScan() {
  tone(620, 0.5, { type: 'sine', gain: 0.1, slide: 520 });
}

export function playContact() {
  tone(880, 0.18, { gain: 0.12 });
  tone(1174, 0.24, { gain: 0.1, delay: 0.09 });
}

export function playSurveyTick(step) {
  tone(440 + step * 90, 0.12, { type: 'triangle', gain: 0.12 });
}

export function playDiscovery() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.14, delay: i * 0.07 }));
  tone(1568, 0.7, { gain: 0.07, delay: 0.3 });
}

export function playFirstChart() {
  [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.15, delay: i * 0.06 }));
}

export function playPickup() {
  tone(740, 0.16, { gain: 0.12, slide: 300 });
}

export function playDock() {
  tone(330, 0.3, { type: 'triangle', gain: 0.14 });
  tone(495, 0.4, { type: 'triangle', gain: 0.12, delay: 0.12 });
}

export function playHit() {
  tone(140, 0.25, { type: 'square', gain: 0.14, slide: -70 });
}

export function playSling() {
  tone(300, 0.45, { gain: 0.1, slide: 640 });
}

export function playBoon() {
  [659, 880, 1108].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.12, delay: i * 0.06 }));
}

export function playSector() {
  [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.15, delay: i * 0.08 }));
}

export function playQuest() {
  tone(784, 0.2, { type: 'triangle', gain: 0.12 });
  tone(1046, 0.3, { type: 'triangle', gain: 0.12, delay: 0.08 });
}

export function playAchievement() {
  [880, 1108, 1318].forEach((f, i) => tone(f, 0.35, { gain: 0.09, delay: i * 0.07 }));
}

export function playEnd(win) {
  if (win) {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.7, { type: 'triangle', gain: 0.15, delay: i * 0.1 }));
  } else {
    [392, 330, 262].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.12, delay: i * 0.14 }));
  }
}
