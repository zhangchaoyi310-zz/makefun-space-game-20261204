// Keyboard and mouse, read as state the simulation polls each step, plus a small
// queue of one-shot presses (confirm, pause, mute) and clicks in logical screen
// coordinates. Nothing here knows the rules; it only reports the player's hands.

/**
 * Create the input reader on a canvas. `toLogical` turns client pixels into the
 * game's 1280x720 screen coordinates, which the renderer owns.
 */
export function createInput(canvas, toLogical) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];
  let mouse = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    mouse = toLogical(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    mouse = point;
    clicks.push(point);
  });

  return {
    /** Held thrust: W or Up. */
    get thrust() { return held.has('KeyW') || held.has('ArrowUp'); },
    /** Held retro brake: S or Down. */
    get brake() { return held.has('KeyS') || held.has('ArrowDown'); },
    /** Held survey key: E or Space. */
    get scan() { return held.has('KeyE') || held.has('Space'); },
    /** -1 turning left (A / Left), +1 right (D / Right), 0 straight. */
    get turn() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True once per physical press of a code; the press is spent by asking. */
    wasPressed(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    /** Any of the confirm keys (Enter, Space, E) pressed since the last ask. */
    confirmPressed() {
      for (const code of ['Enter', 'Space', 'KeyE']) {
        if (pressed.has(code)) {
          pressed.clear();
          return true;
        }
      }
      return false;
    },
    /** Clicks since the last ask, oldest first, in logical screen coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    get mouse() { return mouse; },
    /** Drop every queued press and click (used when a screen changes under the hands). */
    flush() {
      pressed.clear();
      clicks.length = 0;
    },
  };
}
