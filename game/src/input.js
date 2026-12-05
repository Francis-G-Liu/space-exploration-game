// input.js — keyboard thrust, boost, clicks and wheel zoom.
// One job: turn hands into intent.

const keys = new Set();
let click = null;
let wheelDelta = 0;

export function initInput(canvas, onAction) {
  window.addEventListener('keydown', (e) => {
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    onAction(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousedown', (e) => {
    click = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('wheel', (e) => { wheelDelta += Math.sign(e.deltaY); }, { passive: true });
}

export function thrustVector() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export function boosting() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); }

export function takeClick() { const c = click; click = null; return c; }
export function takeWheel() { const w = wheelDelta; wheelDelta = 0; return w; }
