// Keyboard, mouse and touch input, normalised into one input object.

export function makeInput() {
  return {
    thrust: false, left: false, right: false,
    steer: null, pointerDown: false, pointerX: 0, pointerY: 0,
  };
}

export function bindInput(canvas, input, hooks) {
  const keys = {};
  const syncKeys = () => {
    input.thrust = !!(keys.KeyW || keys.ArrowUp || input.pointerDown || input.touchThrust);
    input.left = !!(keys.KeyA || keys.ArrowLeft || input.touchLeft);
    input.right = !!(keys.KeyD || keys.ArrowRight || input.touchRight);
  };

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    keys[e.code] = true;
    syncKeys();
    if (["Space", "ArrowUp", "ArrowDown", "Tab"].includes(e.code)) e.preventDefault();
    hooks.onKey(e.code);
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; syncKeys(); });

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height];
  };

  canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = toCanvas(e);
    input.pointerDown = true; input.pointerX = x; input.pointerY = y;
    // Capture the pointer so steering keeps working when it slides off the
    // canvas edge mid-flight; release happens on pointerup, not on leave.
    try { canvas.setPointerCapture(e.pointerId); } catch { /* older engines */ }
    syncKeys();
    hooks.onPointerDown(x, y);
  });
  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = toCanvas(e);
    input.pointerX = x; input.pointerY = y;
    hooks.onPointerMove(x, y);
  });
  const release = () => { input.pointerDown = false; input.steer = null; syncKeys(); };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  const bindHold = (id, prop) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); input[prop] = true; syncKeys(); });
    el.addEventListener("pointerup", () => { input[prop] = false; syncKeys(); });
    el.addEventListener("pointerleave", () => { input[prop] = false; syncKeys(); });
  };
  bindHold("tp-thrust", "touchThrust");
  bindHold("tp-left", "touchLeft");
  bindHold("tp-right", "touchRight");
  const action = document.getElementById("tp-action");
  if (action) action.addEventListener("click", () => hooks.onKey("Space"));

  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
    document.body.classList.add("touch");
  }
  return input;
}
