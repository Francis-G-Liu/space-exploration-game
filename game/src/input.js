// Keyboard, mouse and touch input. Chart: click/Tab/Enter/S. Flight: W/A/D + hold.

export const input = { thrust: false, left: false, right: false, pulse: false };

export function bindInput(canvas, handlers) {
  const keys = new Set();
  const sync = () => {
    input.thrust = keys.has("KeyW") || keys.has("ArrowUp") || touch.thrust;
    input.left = keys.has("KeyA") || keys.has("ArrowLeft") || touch.left;
    input.right = keys.has("KeyD") || keys.has("ArrowRight") || touch.right;
  };
  window.addEventListener("keydown", (e) => {
    if (e.code === "Tab") { e.preventDefault(); handlers.cycle(e.shiftKey ? -1 : 1); return; }
    if (e.code === "Space") { e.preventDefault(); if (!e.repeat) handlers.pulse(); return; }
    if (e.code === "Enter") { handlers.confirm(); return; }
    if (e.code === "KeyS") { handlers.scanKey(); return; }
    keys.add(e.code); sync();
  });
  window.addEventListener("keyup", (e) => { keys.delete(e.code); sync(); });

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  };
  let downAt = 0;
  canvas.addEventListener("pointerdown", (e) => {
    downAt = performance.now();
    touch.pointerThrust = true; sync();
    handlers.pointerDown(toCanvas(e));
  });
  canvas.addEventListener("pointerup", (e) => {
    touch.pointerThrust = false; sync();
    if (performance.now() - downAt < 260) handlers.tap(toCanvas(e));
  });
  canvas.addEventListener("pointerleave", () => { touch.pointerThrust = false; sync(); });

  const touch = { thrust: false, left: false, right: false, pointerThrust: false };
  const hold = (id, prop) => {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => { e.preventDefault(); touch[prop] = true; sync(); };
    const off = (e) => { e.preventDefault(); touch[prop] = false; sync(); };
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointerleave", off);
    el.addEventListener("pointercancel", off);
  };
  hold("tp-thrust", "thrust");
  hold("tp-left", "left");
  hold("tp-right", "right");
  const act = document.getElementById("tp-action");
  if (act) act.addEventListener("click", () => handlers.pulse());
  // Pointer hold on the canvas also thrusts during flight.
  const origSync = sync;
  setInterval(() => { input.thrust = input.thrust || touch.pointerThrust; }, 50);
  return { sync: origSync };
}
