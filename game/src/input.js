// Keyboard and pointer input mapped to logical 1280x720 coordinates.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_DASH = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_TRAINING = 32;
export const ACTION_MENU_UP = 64;
export const ACTION_MENU_DOWN = 128;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const DASH = new Set(['ShiftLeft', 'ShiftRight']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false, fire: false };
  const pointer = { active: false, down: false, x: FIELD.width / 2, y: FIELD.height * 0.72, clickX: 0, clickY: 0, hasClick: false };
  let actions = 0;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height) || 1;
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: Math.max(0, Math.min(FIELD.width, (clientX - rect.left - ox) / scale)),
      y: Math.max(0, Math.min(FIELD.height, (clientY - rect.top - oy) / scale)),
    };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (event) => {
      if (LEFT.has(event.code)) held.left = true;
      else if (RIGHT.has(event.code)) held.right = true;
      else if (UP.has(event.code)) {
        held.up = true;
        if (!event.repeat) actions |= ACTION_MENU_UP;
      } else if (DOWN.has(event.code)) {
        held.down = true;
        if (!event.repeat) actions |= ACTION_MENU_DOWN;
      } else if (FIRE.has(event.code)) {
        held.fire = true;
        if (!event.repeat) actions |= ACTION_CONFIRM;
      } else if (event.code === 'Enter') {
        if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_RESTART;
      } else if (DASH.has(event.code)) {
        if (!event.repeat) actions |= ACTION_DASH;
      } else if (PAUSE.has(event.code)) {
        if (!event.repeat) actions |= ACTION_PAUSE;
      } else if (event.code === 'KeyM') {
        if (!event.repeat) actions |= ACTION_MUTE;
      } else if (event.code === 'KeyT') {
        if (!event.repeat) actions |= ACTION_TRAINING;
      } else return;
      event.preventDefault();
    });

    window.addEventListener('keyup', (event) => {
      if (LEFT.has(event.code)) held.left = false;
      else if (RIGHT.has(event.code)) held.right = false;
      else if (UP.has(event.code)) held.up = false;
      else if (DOWN.has(event.code)) held.down = false;
      else if (FIRE.has(event.code)) held.fire = false;
    });

    window.addEventListener('blur', () => {
      held.left = held.right = held.up = held.down = held.fire = false;
      pointer.down = false;
    });
  }

  if (canvas) {
    canvas.addEventListener('pointermove', (event) => {
      const pt = toLogical(event.clientX, event.clientY);
      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.active = true;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const pt = toLogical(event.clientX, event.clientY);
      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.clickX = pt.x;
      pointer.clickY = pt.y;
      pointer.hasClick = true;
      pointer.active = true;
      pointer.down = true;
      actions |= ACTION_CONFIRM;
    });
    window.addEventListener('pointerup', () => {
      pointer.down = false;
    });
  }

  return {
    readStepInput(dashFlag) {
      const dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const keyMove = dx !== 0 || dy !== 0;
      return {
        dx,
        dy,
        fire: held.fire || pointer.down,
        dash: dashFlag,
        pointerX: !keyMove && pointer.active ? pointer.x : null,
        pointerY: !keyMove && pointer.active ? pointer.y : null,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      if (!pointer.hasClick) return null;
      pointer.hasClick = false;
      return { x: pointer.clickX, y: pointer.clickY };
    },
  };
}
