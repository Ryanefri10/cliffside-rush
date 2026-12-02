// Keyboard and pointer input. Held keys give throttle, brake and steering; one-shot
// presses (start or restart, pause, mute, autopilot) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.
// The mouse steers toward the pointer and holds the throttle while the button is down.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_AUTOPILOT = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const BRAKE_HAND = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const AUTOPILOT = new Set(['KeyT']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let handbrake = false;
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let mouseSeen = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (BRAKE_HAND.has(event.code)) {
      handbrake = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (AUTOPILOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_AUTOPILOT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (BRAKE_HAND.has(event.code)) handbrake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    handbrake = false;
    mouseDown = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 480;
    mouseSeen = true;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 480;
    mouseSeen = true;
    mouseDown = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both (keyboard first, else the mouse). */
    steer(carX) {
      if (left || right) return (right ? 1 : 0) - (left ? 1 : 0);
      if (mouseSeen && mouseDown) return Math.max(-1, Math.min(1, (mouseX - carX) / 160));
      return 0;
    },
    /** 0..1 throttle: a held key, or the held mouse button. */
    throttle() {
      return up || mouseDown ? 1 : 0;
    },
    /** 0..1 brake/reverse. */
    brake() {
      return down ? 1 : 0;
    },
    handbrake() {
      return handbrake;
    },
    mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown, seen: mouseSeen };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
