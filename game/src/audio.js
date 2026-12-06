// Tiny WebAudio synth: every sound is an oscillator, no audio files.

let ctx = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click() { tone(660, 0.06, "triangle", 0.08); },
  scan() { tone(420, 0.35, "sine", 0.1, 980); },
  launch() { tone(160, 0.5, "sawtooth", 0.07, 420); },
  hit() { tone(120, 0.18, "square", 0.12, 60); },
  arrive() { tone(523, 0.12, "triangle", 0.1); tone(784, 0.16, "triangle", 0.1, null, 0.09); },
  survey() { tone(587, 0.12, "triangle", 0.1); tone(880, 0.2, "triangle", 0.1, null, 0.1); tone(1175, 0.28, "sine", 0.08, null, 0.2); },
  pulseHit() { tone(990, 0.14, "sine", 0.12, 1320); },
  pulseMiss() { tone(220, 0.16, "square", 0.08, 150); },
  quest() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, "triangle", 0.11, null, i * 0.09)); },
  trade() { tone(880, 0.07, "triangle", 0.09); tone(1319, 0.1, "triangle", 0.09, null, 0.06); },
  event() { tone(330, 0.3, "sine", 0.1, 392); },
  end(win) { if (win) { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, "triangle", 0.11, null, i * 0.13)); } else { tone(392, 0.4, "sine", 0.1, 196); } },
};
