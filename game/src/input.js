// input.js — keyboard and mouse state. One job: turn devices into intent.

export const keys = new Set();
export const mouse = { x: 0, y: 0, clicked: null, wheel: 0 };

export function initInput(canvas, onAction) {
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
    if (!keys.has(code)) onAction(code);
    keys.add(code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('mousedown', (e) => { mouse.clicked = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); mouse.wheel += Math.sign(e.deltaY); }, { passive: false });
}

export function thrustVector() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export function boosting() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); }

export function takeClick() { const c = mouse.clicked; mouse.clicked = null; return c; }
export function takeWheel() { const w = mouse.wheel; mouse.wheel = 0; return w; }
