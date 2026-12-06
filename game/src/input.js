// input.js — keyboard, mouse course-plotting, and touch drag-stick + thumb buttons.
// Exposes one input object the main loop polls each frame, plus one-shot action flags.

export function makeInput(canvas, hooks) {
  const input = {
    tx: 0, ty: 0, boost: false, brake: false,
    actionPressed: false,   // E / SURVEY button, consumed by main
    pausePressed: false, chartPressed: false, restartPressed: false,
    keys: new Set(),
  };
  const stick = { active: false, id: null, dx: 0, dy: 0 };

  function recompute() {
    let tx = 0, ty = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) tx -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) tx += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) ty -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) ty += 1;
    if (stick.active) { tx = stick.dx; ty = stick.dy; }
    input.tx = tx; input.ty = ty;
    input.boost = input.keys.has('shift') || touchBoost;
    input.brake = input.keys.has(' ') || touchBrake;
  }

  let touchBoost = false, touchBrake = false;

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === 'e' || k === 'enter') input.actionPressed = true;
    if (k === 'p') input.pausePressed = true;
    if (k === 'm') input.chartPressed = true;
    if (k === 'r') input.restartPressed = true;
    input.keys.add(k);
    recompute();
  });
  window.addEventListener('keyup', e => { input.keys.delete(e.key.toLowerCase()); recompute(); });

  // mouse: click the sky to plot an autopilot course; wheel zooms
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') return;
    hooks.onCourse(e.clientX, e.clientY);
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); hooks.onZoom(e.deltaY < 0 ? 1.12 : 0.9); }, { passive: false });

  // touch detection switches the layout to thumb controls
  if (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) {
    document.body.classList.add('touch');
  }

  const zone = document.getElementById('stick-zone');
  const knob = document.getElementById('stick-knob');
  function stickMove(e) {
    const r = zone.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    stick.dx = dx; stick.dy = dy;
    knob.style.transform = 'translate(' + dx * 34 + 'px,' + dy * 34 + 'px)';
    recompute();
  }
  zone.addEventListener('pointerdown', e => { stick.active = true; stick.id = e.pointerId; zone.setPointerCapture(e.pointerId); stickMove(e); });
  zone.addEventListener('pointermove', e => { if (stick.active && e.pointerId === stick.id) stickMove(e); });
  const stickEnd = e => {
    if (e.pointerId !== stick.id) return;
    stick.active = false; stick.dx = 0; stick.dy = 0;
    knob.style.transform = '';
    recompute();
  };
  zone.addEventListener('pointerup', stickEnd);
  zone.addEventListener('pointercancel', stickEnd);

  const bindHold = (id, set) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); set(true); recompute(); });
    el.addEventListener('pointerup', () => { set(false); recompute(); });
    el.addEventListener('pointerleave', () => { set(false); recompute(); });
  };
  bindHold('btn-boost', v => { touchBoost = v; });
  bindHold('btn-brake', v => { touchBrake = v; });
  document.getElementById('btn-scan').addEventListener('pointerdown', e => { e.preventDefault(); input.actionPressed = true; });
  document.getElementById('btn-chart').addEventListener('pointerdown', e => { e.preventDefault(); input.chartPressed = true; });

  // tap on the sky (touch) also plots a course
  canvas.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    if (t) hooks.onCourse(t.clientX, t.clientY);
  }, { passive: true });

  return input;
}
