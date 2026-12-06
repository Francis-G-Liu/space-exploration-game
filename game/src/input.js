// Keyboard, mouse and touch input, normalised to one input object the
// flight physics reads. Chart clicks are reported in chart coordinates.

export function createInput(canvas) {
  const input = {
    left: false, right: false, thrust: false,
    pointerThrust: false, pointerX: 0, pointerY: 0,
    onChartPick: null,
  };
  const keys = new Set();

  window.addEventListener('keydown', (e) => {
    keys.add(e.key.toLowerCase());
    syncKeys();
    if (['arrowup', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    syncKeys();
  });

  function syncKeys() {
    input.left = keys.has('a') || keys.has('arrowleft');
    input.right = keys.has('d') || keys.has('arrowright');
    input.thrust = keys.has('w') || keys.has('arrowup') || keys.has(' ');
  }

  function toChartCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = toChartCoords(e);
    input.pointerX = p.x; input.pointerY = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toChartCoords(e);
    input.pointerX = p.x; input.pointerY = p.y;
    input.pointerThrust = true;
    if (input.onChartPick) input.onChartPick(p.x, p.y);
  });
  window.addEventListener('pointerup', () => { input.pointerThrust = false; });

  bindHoldButton('touch-left', (down) => { input.left = down; });
  bindHoldButton('touch-right', (down) => { input.right = down; });
  bindHoldButton('touch-thrust', (down) => { input.thrust = down; });

  return input;
}

function bindHoldButton(id, set) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); set(true); });
  btn.addEventListener('pointerup', () => set(false));
  btn.addEventListener('pointerleave', () => set(false));
}
