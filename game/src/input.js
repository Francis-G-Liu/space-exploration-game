// input.js — keyboard thrust, boost, click-to-course, wheel zoom, and
// touch flight: drag-stick thrust, tap-to-course, pinch zoom, buttons.
const held = new Set();
let pendingClick = null;
let wheelSteps = 0;
const stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let touchBoost = false;
let pinchDist = 0;
const pointers = new Map();

export function isTouchDevice() {
  return typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
}

function paintStick() {
  const base = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');
  if (!base || !knob) return;
  if (!stick.active) { base.classList.remove('live'); return; }
  base.classList.add('live');
  base.style.left = `${stick.ox}px`;
  base.style.top = `${stick.oy}px`;
  knob.style.transform = `translate(calc(-50% + ${stick.x * 34}px), calc(-50% + ${stick.y * 34}px))`;
}

function wireTouchButtons(onAction) {
  const bind = (id, code) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.add('held');
      onAction(code);
    });
    const release = () => btn.classList.remove('held');
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  };
  bind('touch-scan', 'Space');
  bind('touch-survey', 'KeyE');
  bind('touch-chart', 'KeyM');
  bind('touch-pause', 'KeyP');
  const boostBtn = document.getElementById('touch-boost');
  if (boostBtn) {
    boostBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      touchBoost = true;
      boostBtn.classList.add('held');
    });
    const off = () => { touchBoost = false; boostBtn.classList.remove('held'); };
    boostBtn.addEventListener('pointerup', off);
    boostBtn.addEventListener('pointerleave', off);
    boostBtn.addEventListener('pointercancel', off);
  }
  if (isTouchDevice()) {
    document.body.classList.add('touch');
    const panel = document.getElementById('touch-controls');
    if (panel) panel.classList.remove('hidden');
    const hint = document.getElementById('hint');
    if (hint) hint.textContent = 'Drag left side to thrust · tap to set course · SCAN / SURVEY buttons · pinch to zoom';
  }
}

export function initInput(canvas, onAction) {
  window.addEventListener('keydown', (e) => {
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    onAction(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  canvas.addEventListener('mousedown', (e) => {
    pendingClick = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('wheel', (e) => { wheelSteps += Math.sign(e.deltaY); }, { passive: true });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      stick.active = false;
      paintStick();
      return;
    }
    if (e.clientX < window.innerWidth * 0.55 && !stick.active) {
      stick.active = true;
      stick.id = e.pointerId;
      stick.ox = e.clientX;
      stick.oy = e.clientY;
      stick.x = 0;
      stick.y = 0;
      paintStick();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') return;
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0 && Math.abs(d - pinchDist) > 26) {
        wheelSteps += d > pinchDist ? -1 : 1;
        pinchDist = d;
      }
      return;
    }
    if (stick.active && e.pointerId === stick.id) {
      const dx = e.clientX - stick.ox;
      const dy = e.clientY - stick.oy;
      const len = Math.hypot(dx, dy);
      const mag = Math.min(1, len / 52);
      if (len > 6) { stick.x = (dx / len) * mag; stick.y = (dy / len) * mag; }
      else { stick.x = 0; stick.y = 0; }
      paintStick();
    }
  });
  const endPointer = (e) => {
    if (e.pointerType === 'mouse') return;
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (stick.active && e.pointerId === stick.id) {
      const quick = p && performance.now() - p.t < 260 && Math.hypot(stick.x, stick.y) < 0.18;
      if (quick) pendingClick = { x: e.clientX, y: e.clientY };
      stick.active = false;
      stick.id = null;
      stick.x = 0;
      stick.y = 0;
      paintStick();
      return;
    }
    if (p && performance.now() - p.t < 260) pendingClick = { x: e.clientX, y: e.clientY };
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  wireTouchButtons(onAction);
}

export function thrustVector() {
  let x = 0;
  let y = 0;
  if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
  if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
  if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
  if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len) return { x: x / len, y: y / len };
  if (stick.active && (stick.x !== 0 || stick.y !== 0)) return { x: stick.x, y: stick.y };
  return { x: 0, y: 0 };
}

export function boosting() {
  return held.has('ShiftLeft') || held.has('ShiftRight') || touchBoost;
}

export function takeClick() {
  const c = pendingClick;
  pendingClick = null;
  return c;
}

export function takeWheel() {
  const w = wheelSteps;
  wheelSteps = 0;
  return w;
}
