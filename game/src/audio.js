// Tiny WebAudio cues: thrust rumble, scan ping, discovery chime, alarm.
// Created lazily on first user gesture; silent if audio is unavailable.

let ctx = null;
let thrustNode = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
  const ac = ensureCtx();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export function playScanPing() {
  tone(880, 0.35, 'sine', 0.07, 1320);
}

export function playDiscovery() {
  tone(523, 0.18, 'triangle', 0.09);
  setTimeout(() => tone(659, 0.18, 'triangle', 0.09), 110);
  setTimeout(() => tone(784, 0.3, 'triangle', 0.1), 220);
}

export function playAlarm() {
  tone(220, 0.22, 'square', 0.05, 180);
}

export function playClick() {
  tone(440, 0.06, 'sine', 0.04);
}

export function setThrustHum(on) {
  const ac = ensureCtx();
  if (!ac) return;
  if (on && !thrustNode) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    amp.gain.value = 0.025;
    osc.connect(amp).connect(ac.destination);
    osc.start();
    thrustNode = { osc, amp };
  } else if (!on && thrustNode) {
    thrustNode.amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.15);
    const node = thrustNode;
    setTimeout(() => node.osc.stop(), 180);
    thrustNode = null;
  }
}
