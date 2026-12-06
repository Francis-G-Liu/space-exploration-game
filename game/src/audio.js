// WebAudio sound: thrust hum, scan ping, discovery chime, hull alarm. No files.

let ctx = null;
let hum = null;

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, slide = 0, delay = 0) {
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

export const sfx = {
  launch() { tone(180, 0.5, "sawtooth", 0.05, 260); tone(90, 0.6, "sine", 0.07, 120); },
  scan() { tone(880, 0.22, "sine", 0.07, 440); tone(1320, 0.3, "sine", 0.05, 0, 0.09); },
  discover() { tone(523, 0.18, "triangle", 0.08); tone(784, 0.22, "triangle", 0.08, 0, 0.1); tone(1046, 0.34, "triangle", 0.09, 0, 0.2); },
  mission() { tone(392, 0.16, "square", 0.05); tone(587, 0.16, "square", 0.05, 0, 0.09); tone(880, 0.3, "square", 0.06, 0, 0.18); },
  hit() { tone(120, 0.2, "sawtooth", 0.1, -70); tone(60, 0.28, "sine", 0.1, -20); },
  arrive() { tone(660, 0.2, "sine", 0.07); tone(990, 0.32, "sine", 0.07, 0, 0.12); },
  trade() { tone(740, 0.1, "triangle", 0.06); tone(1108, 0.16, "triangle", 0.06, 0, 0.07); },
  pulse(ok) { ok ? tone(1175, 0.14, "sine", 0.08, 200) : tone(240, 0.18, "sawtooth", 0.06, -80); },
  alarm() { tone(440, 0.16, "square", 0.06); tone(440, 0.16, "square", 0.06, 0, 0.22); },
  setThrust(on) {
    const a = ac(); if (!a) return;
    if (on && !hum) {
      const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.value = 55;
      f.type = "lowpass"; f.frequency.value = 240;
      g.gain.value = 0.035;
      o.connect(f).connect(g).connect(a.destination);
      o.start();
      hum = { o, g };
    } else if (!on && hum) {
      hum.g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.12);
      const old = hum; hum = null;
      setTimeout(() => { try { old.o.stop(); } catch {} }, 160);
    }
  },
};
