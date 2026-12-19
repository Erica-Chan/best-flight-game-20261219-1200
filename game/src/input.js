// Keyboard and mouse: W/S throttle, arrows pitch and bank, mouse position
// steers gently toward the cursor, wheel trims throttle, Space brakes.

export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false, wheel: 0 };
  const pressed = []; // discrete key presses, drained by the main loop

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); mouse.wheel += -Math.sign(e.deltaY); }, { passive: false });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    pressed.push(`click:${((e.clientX - r.left) / r.width).toFixed(3)},${((e.clientY - r.top) / r.height).toFixed(3)}`);
  });

  return {
    /** Continuous flight input for this frame. */
    flight() {
      let throttleDelta = 0, pitchInput = 0, rollInput = 0;
      if (keys.has('KeyW') || keys.has('ShiftLeft')) throttleDelta += 1;
      if (keys.has('KeyS') || keys.has('ControlLeft')) throttleDelta -= 1;
      if (mouse.wheel) { throttleDelta += mouse.wheel * 2.2; mouse.wheel = 0; }
      if (keys.has('ArrowUp')) pitchInput += 1;
      if (keys.has('ArrowDown')) pitchInput -= 1;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) rollInput -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) rollInput += 1;
      if (mouse.active && !pitchInput && !rollInput) {
        // Mouse steer: cursor above centre climbs, left/right banks.
        pitchInput = clampInput((0.5 - mouse.y) * 2.4);
        rollInput = clampInput((mouse.x - 0.5) * 2.6);
        if (Math.abs(pitchInput) < 0.08) pitchInput = 0;
        if (Math.abs(rollInput) < 0.08) rollInput = 0;
      }
      return { throttleDelta, pitchInput, rollInput, brake: keys.has('Space') };
    },
    drainPressed() { return pressed.splice(0); },
  };
}

function clampInput(v) { return Math.max(-1, Math.min(1, v)); }
