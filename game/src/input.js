// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start,
// restart, pause, mute) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. The mouse steers the ship toward the
// pointer (in playfield coordinates, converted by the callback) and fires while held.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(target, toField) {
  const keys = { left: false, right: false, up: false, down: false, fire: false };
  let actions = 0;
  let pointerDown = false;
  let pointerActive = false;
  let pointerSeenAt = -10;
  let aimX = 640;
  let aimY = 360;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (FIRE.has(event.code)) {
      keys.fire = true;
      // Space fires and also starts/restarts: it is in CONFIRM too, so queue the confirm.
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
    else if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (FIRE.has(event.code)) keys.fire = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
    keys.fire = false;
    pointerDown = false;
  });

  target.addEventListener('pointermove', (event) => {
    const point = toField(event.clientX, event.clientY);
    aimX = point.x;
    aimY = point.y;
    pointerActive = true;
    pointerSeenAt = performance.now() / 1000;
  });
  target.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    aimX = point.x;
    aimY = point.y;
    pointerActive = true;
    pointerSeenAt = performance.now() / 1000;
    pointerDown = true;
    if (!event.repeat) actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  return {
    /** Steering direction from the keys: { x: -1..1, y: -1..1 }. */
    keyDirection() {
      return { x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0) };
    },
    /** True while Space or the mouse button is held. */
    firing() {
      return keys.fire || pointerDown;
    },
    /** The pointer's aim point in playfield coordinates. */
    aim() {
      return { x: aimX, y: aimY };
    },
    /** True while the pointer has moved recently enough to steer by. */
    mouseActive(now) {
      return pointerActive && now - pointerSeenAt < 2.5;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
