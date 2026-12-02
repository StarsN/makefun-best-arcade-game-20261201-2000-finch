// Keyboard and mouse state, read once a frame. Arrow keys and WASD steer the ship,
// Space or the mouse button fires, P pauses, M mutes, R restarts, Enter confirms.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, movedAt: -1e9 };
  let time = 0;

  const onKeyDown = (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(KEY_ACTIONS[event.code] ?? event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  };
  const onKeyUp = (event) => keys.delete(event.code);
  const rectOf = () => canvas.getBoundingClientRect();
  const onMouseMove = (event) => {
    const rect = rectOf();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
    mouse.movedAt = time;
  };
  const onMouseDown = (event) => {
    onMouseMove(event);
    mouse.down = true;
    pressed.add(ACTION_CONFIRM);
  };
  const onMouseUp = () => { mouse.down = false; };
  const onBlur = () => { keys.clear(); mouse.down = false; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    mouse,
    /** Steering vector for this frame: -1, 0 or 1 on each axis. */
    steer() {
      let x = 0;
      let y = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
      return { x, y };
    },
    firing() {
      return keys.has('Space') || keys.has('KeyZ') || keys.has('KeyJ') || mouse.down;
    },
    /** True once for each key or click since the last frame, then cleared. */
    consume(action) {
      if (!pressed.has(action)) return false;
      pressed.delete(action);
      return true;
    },
    /** Advance the input clock (used for mouse-follow freshness). */
    tick(dt) { time += dt; },
    now() { return time; },
  };
}
